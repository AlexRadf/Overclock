// Class identity: each class builds its drive meter its own way, gets a passive from it, and spends it on one
// empowered ability. Juggernaut Resolve, Medic Nanites, Gunner Focus, Breacher Fury; the tank's taunt turns
// monsters on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps } from './helpers.mjs';
import { TEAM_DUMMY, TEAM_MOB } from '../src/shared/teams.js';
import { DRIVES, DRIVE_MAX, empowered, incomingMult, outgoingMult, healMult } from '../src/shared/drive.js';
import { CLASS_IDS } from '../src/shared/classes.js';

const hits = (w, src, weapon) => w.log.items.filter((e) => e.type === 'hit' && e.src === src && (!weapon || e.weapon === weapon));
const heals = (w, src, weapon) => w.log.items.filter((e) => e.type === 'heal' && e.src === src && (!weapon || e.weapon === weapon));

function duel(classId, { dummyZ = 2.5, hp = 50000, talentId = null } = {}) {
  const w = makeWorld('arena', 3);
  const p = w.spawnEntity({ name: 'P', team: 0, kind: 'player', classId, talentId, x: 0, z: 0 });
  const d = w.spawnEntity({ name: 'D', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: dummyZ, hp });
  return { w, p, d };
}

test('every class has a drive with a name, a description and an ability that spends it', () => {
  for (const id of CLASS_IDS) {
    const d = DRIVES[id];
    assert.ok(d && d.name && d.desc.length > 40, id);
    assert.ok(d.spend.length >= 1 && d.min > 0 && d.min <= DRIVE_MAX, id);
  }
});

test('Juggernaut: Resolve builds from hits taken and Slam, cuts damage taken, and Iron Guard spends it for a bigger shield', () => {
  const { w, p, d } = duel('juggernaut', { talentId: 'fragment_slam' }); // plain 320 Iron Guard
  w.damage(d, p, 400);
  assert.equal(Math.round(p.drive), 50, '400 damage taken gives 50 Resolve');
  assert.equal(incomingMult(p), 1 - 0.15 * 0.5);
  const before = p.drive;
  w.useAbility(p.id, '1', { targetId: d.id });
  steps(w, 10);
  assert.ok(p.drive >= before + 11, 'Bulwark Slam landing adds Resolve');
  p.hp = p.maxHp; p.shield = 0;
  p.drive = 100;
  assert.ok(empowered(p, '3'));
  assert.ok(w.useAbility(p.id, '3', {}).ok);
  assert.equal(p.shield, 640, 'a full meter doubles the 320 shield');
  assert.equal(p.drive, 0, 'spent');
  assert.equal(w.log.items.filter((e) => e.type === 'empowered' && e.src === p.id).length, 1);
  // Below 50 Iron Guard is the plain version and keeps the meter.
  p.shield = 0; p.drive = 30; p.cooldowns['3'] = 0;
  w.useAbility(p.id, '3', {});
  assert.equal(p.shield, 320);
  assert.equal(p.drive, 30);
});

test('Gunner: Focus builds only from hits while planted, drains while moving, adds damage, and Overcharged Shot spends it for a crit', () => {
  const { w, p, d } = duel('gunner', { dummyZ: 10 });
  w.useAbility(p.id, '1', { targetId: d.id });
  steps(w, 6);
  assert.equal(p.drive, 0, 'not planted long enough yet');
  for (let i = 0; i < 6; i++) { steps(w, 22); w.useAbility(p.id, '1', { targetId: d.id }); }
  steps(w, 6);
  assert.ok(p.drive >= 50, `standing still and hitting builds Focus (${p.drive})`);
  assert.ok(outgoingMult(p) > 1.09);
  // Moving drains it.
  const f = p.drive;
  p.lastDx = 1;
  steps(w, 10);
  p.lastDx = 0;
  assert.ok(p.drive < f - 10, 'moving drains Focus');
  // A full meter: Overcharged Shot crits for 1.5x and spends it (so the shot itself gets no Focus bonus).
  p.drive = 100; p.cooldowns['3'] = 0;
  const n = hits(w, p.id, 'overcharged_shot').length;
  assert.ok(w.useAbility(p.id, '3', { targetId: d.id }).ok);
  steps(w, 20);
  const shot = hits(w, p.id, 'overcharged_shot')[n];
  assert.equal(shot.crit, true);
  assert.equal(shot.amount, Math.round(170 * 1.5));
  assert.equal(p.drive < 15, true, 'spent');
});

test('Breacher: Fury builds from melee hits, Berserk fills it, and Stim Strike spends it to hit and heal harder', () => {
  const { w, p, d } = duel('breacher');
  w.useAbility(p.id, '1', { targetId: d.id });
  steps(w, 8);
  assert.equal(p.drive, 8, 'a Plasma Cutter hit gives 8 Fury');
  w.useAbility(p.id, '6', {});
  assert.equal(p.drive, DRIVE_MAX, 'Berserk Protocol fills Fury');
  p.hp = 500;
  p.buffMult = 1; p.buffTimer = 0;
  const hp0 = p.hp;
  assert.ok(empowered(p, '3'));
  w.useAbility(p.id, '3', { targetId: d.id });
  steps(w, 10);
  const stim = hits(w, p.id, 'stim_strike')[0];
  assert.equal(stim.amount, 95 * 2, 'double damage at full Fury (spent before the blow, so no Fury bonus on it)');
  assert.equal(p.hp - hp0, 90, 'triple self-heal (30 x 3)');
  assert.ok(p.drive <= 8.01, 'spent (the hit itself adds a little back)');
});

test('Breacher Fury fades out of combat', () => {
  const { w, p } = duel('breacher');
  p.drive = 60;
  steps(w, 20 * 6);
  assert.ok(p.drive < 60 && p.drive > 30, `fades after 4 s idle (${p.drive})`);
});

test('Medic: Nanites build from healing, Triage boosts heals on badly hurt allies, and a full meter overcharges the next heal', () => {
  const w = makeWorld('arena', 3);
  const m = w.spawnEntity({ name: 'M', team: 0, kind: 'player', classId: 'medic', x: 0, z: 0 });
  const a = w.spawnEntity({ name: 'A', team: 0, kind: 'player', classId: 'juggernaut', x: 0, z: 4 });
  a.hp = 1000;
  w.useAbility(m.id, '1', { targetId: a.id });
  steps(w, 8);
  assert.equal(heals(w, m.id, 'repair_beam')[0].amount, 140);
  assert.ok(Math.abs(m.drive - 140 / 6) < 0.01, 'Nanites from healing');
  a.hp = 300; // under 35%
  assert.equal(healMult(m, a), 1.4);
  m.cooldowns['1'] = 0;
  w.useAbility(m.id, '1', { targetId: a.id });
  steps(w, 8);
  assert.equal(heals(w, m.id, 'repair_beam')[1].amount, 196, 'Triage: +40%');
  a.hp = 600; a.shield = 0; m.drive = 100; m.cooldowns['1'] = 0;
  w.useAbility(m.id, '1', { targetId: a.id });
  steps(w, 8);
  assert.equal(heals(w, m.id, 'repair_beam')[2].amount, 224, 'overcharged: +60%');
  assert.equal(a.shield, Math.round(224 * 0.4), 'and a shield of 40% of the heal');
  assert.ok(m.drive < 40);
});

test('Juggernaut Taunt Pulse turns monsters on the tank', () => {
  const w = makeWorld('arena', 3);
  const j = w.spawnEntity({ name: 'J', team: 0, kind: 'player', classId: 'juggernaut', x: 0, z: 0 });
  const m = w.spawnEntity({ name: 'M', team: 0, kind: 'player', classId: 'medic', x: 0, z: 8 });
  const mob = w.spawnEntity({ name: 'Mob', team: TEAM_MOB, kind: 'mob', archetype: 'grunt', x: 0, z: 3 });
  mob.hp = mob.maxHp = 50000;
  mob.target = m.id;
  w.useAbility(j.id, '2', {});
  steps(w, 12);
  assert.equal(mob.target, j.id);
});

test('the snapshot carries the drive meter for classed entities only', () => {
  const { w, p } = duel('breacher');
  p.drive = 42.4;
  const snap = w.snapshot();
  assert.equal(snap.ents.find((e) => e.id === p.id).dr, 42);
  assert.equal(snap.ents.find((e) => e.k === 'dummy').dr, undefined);
});
