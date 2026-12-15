// M3: a dummy takes damage from each class's abilities (and heals and mobility do their job).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps } from './helpers.mjs';
import { CLASSES, CLASS_IDS, buildAbilities } from '../src/shared/classes.js';
import { TEAM_DUMMY } from '../src/shared/teams.js';

// Where to put the dummy for each ability, relative to a caster at (0,0) facing +z.
function placement(def) {
  if (def.kind === 'charge' || def.kind === 'dash') return { x: 0, z: def.dist - 0.5 };
  if (def.kind === 'blink') return { x: 0, z: 2.5 };
  if (def.kind === 'ground') return { x: 0, z: Math.min(def.range, 8) };
  if (def.kind === 'aoe' || def.kind === 'single') return { x: 0, z: 2.5 };
  return { x: 0, z: 2.5 };
}

for (const cls of CLASS_IDS) {
  test(`${cls}: every ability produces an effect`, () => {
    const abilities = buildAbilities(cls, null);
    for (const [key, def] of Object.entries(abilities)) {
      const w = makeWorld('arena', 11);
      const p = w.spawnEntity({ name: 'Caster', team: 0, kind: 'player', classId: cls, x: 0, z: 0 });
      const pos = placement(def);
      const d = w.spawnEntity({ name: 'Dummy', team: TEAM_DUMMY, kind: 'dummy', x: pos.x, z: pos.z, hp: 5000 });
      if (def.kind === 'single' && def.target === 'ally') d.team = 0; // healing is tested on an ally below
      const startHp = d.hp;
      let target = d.id;
      if (def.target === 'ally' || def.kind === 'self' || def.kind === 'aoe' && def.hits === 'ally') {
        p.hp = Math.round(p.maxHp * 0.4);
        target = p.id;
      }
      const hpBefore = p.hp;
      const opts = { targetId: target, gx: pos.x, gz: pos.z };
      const before = { x: p.x, z: p.z, buff: p.buffMult, shield: p.shield };
      const res = w.useAbility(p.id, key, opts);
      assert.ok(res.ok, `${cls} ${key} rejected: ${res.reason}`);
      steps(w, 60);
      const hits = w.log.items.filter((e) => e.type === 'hit' && e.weapon === def.id);
      const heals = w.log.items.filter((e) => e.type === 'heal' && e.weapon === def.id);
      const moved = Math.hypot(p.x - before.x, p.z - before.z) > 0.5;
      const effect =
        (def.damage && (hits.length > 0 || d.hp < startHp)) ||
        (def.heal && (heals.length > 0 || p.hp > hpBefore || d.hp > 0 && false)) ||
        (def.shield && p.shield > before.shield) ||
        (def.buff && p.buffMult > before.buff) ||
        (def.kind === 'charge' || def.kind === 'dash' || def.kind === 'blink') && moved ||
        (!def.damage && !def.heal && !def.shield && !def.buff && !moved && def.kind === 'single' && hits.length > 0);
      assert.ok(effect, `${cls} ${key} (${def.name}) had no observable effect: hits=${hits.length} heals=${heals.length} moved=${moved} dummyHp=${d.hp}/${startHp} p.hp=${p.hp}`);
    }
  });
}

test('M3 check: a dummy takes damage from every damaging ability of every class', () => {
  for (const cls of CLASS_IDS) {
    const abilities = buildAbilities(cls, null);
    const damaging = Object.entries(abilities).filter(([, def]) => def.damage > 0);
    assert.ok(damaging.length >= 1, `${cls} has a damaging ability`);
    for (const [key, def] of damaging) {
      const w = makeWorld('arena', 11);
      const p = w.spawnEntity({ name: 'Caster', team: 0, kind: 'player', classId: cls, x: 0, z: 0 });
      const pos = placement(def);
      const d = w.spawnEntity({ name: 'Dummy', team: TEAM_DUMMY, kind: 'dummy', x: pos.x, z: pos.z, hp: 5000 });
      const res = w.useAbility(p.id, key, { targetId: d.id, gx: pos.x, gz: pos.z });
      assert.ok(res.ok, `${cls} ${key} rejected: ${res.reason}`);
      steps(w, 60);
      const dealt = w.log.items.filter((e) => e.type === 'hit' && e.weapon === def.id && e.dst === d.id).reduce((n, e) => n + e.amount, 0);
      assert.ok(dealt > 0, `${cls} ${key} (${def.name}) dealt no damage to the dummy`);
    }
  }
});

test('abilities respect cooldowns, range and a target requirement', () => {
  const w = makeWorld('arena', 4);
  const j = w.spawnEntity({ name: 'J', team: 0, kind: 'player', classId: 'juggernaut', x: 0, z: 0 });
  const d = w.spawnEntity({ name: 'D', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: 2, hp: 5000 });
  assert.equal(w.useAbility(j.id, '1', {}).reason, 'no target');
  assert.equal(w.useAbility(j.id, '1', { targetId: d.id }).ok, true);
  assert.equal(w.useAbility(j.id, '1', { targetId: d.id }).reason, 'cooldown', 'cooldown starts on cast, so a second press is rejected');
  steps(w, 20);
  assert.equal(w.useAbility(j.id, '1', { targetId: d.id }).reason, 'cooldown');
  const far = w.spawnEntity({ name: 'Far', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: 25, hp: 5000 });
  steps(w, 100);
  assert.equal(w.useAbility(j.id, '1', { targetId: far.id }).reason, 'out of range');
});

test('the cast resolves and the hit is logged with the weapon id', () => {
  const w = makeWorld('arena', 5);
  const b = w.spawnEntity({ name: 'B', team: 0, kind: 'player', classId: 'breacher', x: 0, z: 0 });
  const d = w.spawnEntity({ name: 'D', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: 2, hp: 5000 });
  w.useAbility(b.id, '1', { targetId: d.id });
  steps(w, 10);
  const hit = w.log.items.find((e) => e.type === 'hit' && e.weapon === 'plasma_cutter');
  assert.ok(hit && hit.dst === d.id && hit.amount > 0);
});

test('classes expose their damage and speed for the record', () => {
  for (const c of Object.values(CLASSES)) assert.ok(c.hp > 0 && c.speed > 0);
});

// Combat feel: attackers face what they hit, charges go at the target, and a whiff is reported.
test('casting at a target turns the caster to face it', () => {
  const w = makeWorld('arena', 3);
  const p = w.spawnEntity({ name: 'Gunner', team: 0, kind: 'player', classId: 'gunner', x: 0, z: 0, yaw: 0 });
  const d = w.spawnEntity({ name: 'Dummy', team: TEAM_DUMMY, kind: 'dummy', x: 6, z: 0, hp: 5000 });
  assert.ok(w.useAbility(p.id, '1', { targetId: d.id }).ok);
  assert.ok(Math.abs(p.yaw - Math.PI / 2) < 1e-6, `yaw ${p.yaw}`);
});

test('a charge with an enemy targeted goes at it and stops in front of it, even facing away', () => {
  const w = makeWorld('arena', 3);
  const p = w.spawnEntity({ name: 'Jug', team: 0, kind: 'player', classId: 'juggernaut', x: 0, z: 0, yaw: Math.PI });
  const d = w.spawnEntity({ name: 'Dummy', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: 5, hp: 5000 });
  assert.ok(w.useAbility(p.id, 'Q', { targetId: d.id }).ok);
  // It stops short of the dummy (which the charge then knocks back), not 9 m on through it.
  assert.ok(p.z > 2.5 && p.z < 5 - d.radius - p.radius + 0.01 && Math.abs(p.x) < 1e-6, `ended at z=${p.z.toFixed(2)}`);
  assert.ok(w.log.items.some((e) => e.type === 'hit' && e.weapon === 'charge'), 'the charge connects');
});

test('a melee blow whose target walks out of reach during the wind-up is reported as a miss', () => {
  const w = makeWorld('arena', 3);
  const p = w.spawnEntity({ name: 'Breacher', team: 0, kind: 'player', classId: 'breacher', x: 0, z: 0 });
  const d = w.spawnEntity({ name: 'Dummy', team: TEAM_DUMMY, kind: 'dummy', x: 0, z: 2.5, hp: 5000 });
  assert.ok(w.useAbility(p.id, '1', { targetId: d.id }).ok);
  d.z = 12;
  steps(w, 20);
  assert.equal(d.hp, 5000);
  assert.ok(w.log.items.some((e) => e.type === 'miss' && e.src === p.id && e.dst === d.id));
});
