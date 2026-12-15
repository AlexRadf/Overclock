// Boss readability: the snapshot carries what each telegraph is called and what to do about it, and the boss's
// phase, shield and enrage; the client helpers turn that into the danger cue, personal callouts and the boss frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/shared/world.js';
import { MAPS } from '../src/shared/maps.js';
import { INSTANCES } from '../src/shared/instances.js';
import { InstanceRun } from '../src/shared/instance.js';
import { botClassFor } from '../src/shared/ai.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';
import { telegraphLabel, dangerFor, worstDanger, zoneDanger, bossState, bossFrame, pickBoss } from '../src/client/bossui.js';

function setup(id, seed) {
  const inst = INSTANCES[id];
  const map = MAPS[id];
  const w = new World({ map, rng: createRng(seed), log: new EventLog() });
  const run = new InstanceRun({ instance: inst, stages: map.wings[0].stages, team: 2, teamName: 'Test Squad', combatRespawn: 15 });
  w.addController(run);
  for (let i = 0; i < inst.size; i++) {
    const b = w.spawnEntity({ name: `B${i}`, team: 2, kind: 'bot', classId: botClassFor(w, 2) });
    w.respawn(b);
  }
  run.start(w);
  return { w, run };
}

function skipTo(w, run, bossId) {
  const idx = run.stages.findIndex((s) => s.bossId === bossId);
  for (let i = 0; i < idx; i++) {
    const st = run.stages[i];
    for (const m of st.ents || []) { m.alive = false; m.hp = 0; }
    if (st.boss) { st.boss.alive = false; st.boss.hp = 0; }
  }
  run.stageIndex = idx;
  run.seal();
  const st = run.stages[idx];
  for (const [i, p] of w.players().filter((q) => q.team === 2).entries()) { p.x = st.spot.x + (i % 5 - 2) * 1.5; p.z = st.spot.z + 9; p.nav = null; }
  return st;
}

function until(w, pred, seconds) {
  const end = w.time + seconds;
  while (w.time < end && !pred()) w.step();
  return pred();
}

test('snapshot: boss telegraphs carry their name, what to do and their boss; the boss carries phase, shield, seal and enrage', () => {
  const { w, run } = setup('coolant_works', 5);
  const st = skipTo(w, run, 'pump_golem');
  assert.ok(until(w, () => w.telegraphs.some((t) => t.kind === 'mark'), 200), 'a mark goes out');
  const snap = w.snapshot();
  const mark = snap.tel.find((t) => t.kind === 'mark');
  assert.equal(mark.n, 'Detonating Mark');
  assert.equal(mark.h, 'spread');
  assert.equal(mark.o, st.boss.id);
  assert.ok(mark.f, 'the mark names who carries it');
  const boss = snap.ents.find((e) => e.id === st.boss.id);
  assert.equal(boss.b, 'pump_golem');
  assert.equal(boss.ph, 1);
  assert.equal(boss.sl, 0);
  assert.equal(boss.en, 0);
  assert.ok(boss.dt > 0);
  // Bosses further in are sealed and untouchable.
  const later = snap.ents.filter((e) => e.k === 'boss' && e.id !== st.boss.id && e.a);
  assert.ok(later.length > 0 && later.every((e) => e.sl === 1 && e.dt === 0), 'later bosses are sealed');
  // Players' own area casts carry no name.
  for (const t of snap.tel.filter((x) => x.kind === 'cast')) assert.equal(t.n, undefined);
});

test('snapshot: while adds live the boss reads shielded, the adds are flagged, and the frame counts them', () => {
  const { w, run } = setup('vault', 3);
  const st = skipTo(w, run, 'quartermaster_ilse');
  assert.ok(until(w, () => run.fight && run.fight.adds.some((a) => a.alive), 120), 'adds arrive');
  w.step();
  const snap = w.snapshot();
  const boss = snap.ents.find((e) => e.id === st.boss.id);
  assert.ok(boss.dt > 0 && boss.dt < 1, 'shielded');
  const adds = snap.ents.filter((e) => e.ad && e.a);
  assert.ok(adds.length > 0, 'adds are flagged');
  const me = snap.ents.find((e) => e.tm === 2 && e.a);
  assert.equal(pickBoss(snap.ents, me).id, boss.id, 'the frame shows the boss being fought, not a sealed one');
  const f = bossFrame(boss, snap.tel, snap.ents);
  assert.equal(f.state.key, 'shielded');
  assert.equal(f.adds, adds.length);
});

test('labels say what a telegraph is and what to do', () => {
  assert.equal(telegraphLabel({ n: 'Whirl', h: 'out' }), 'Whirl · Get out');
  assert.equal(telegraphLabel({ n: 'Detonating Mark', h: 'spread' }), 'Detonating Mark · Spread');
  assert.equal(telegraphLabel({ n: 'Tank Buster', h: 'tank' }), 'Tank Buster · Tank');
  assert.equal(telegraphLabel({ kind: 'cast' }), '');
});

test('danger: inside a hostile area warns; friendly casts, other players\' tank busters and areas you are outside do not', () => {
  const me = { id: 7, tm: 2, a: 1, x: 0, z: 0, rd: 0.5 };
  const whirl = { id: 1, kind: 'boss', team: -2, x: 1, z: 0, r: 5, rem: 1.2, total: 2, n: 'Whirl', h: 'out' };
  assert.deepEqual(dangerFor(me, whirl), { kind: 'out', text: 'Whirl: get out!', rem: 1.2 });
  assert.equal(dangerFor(me, { ...whirl, x: 9 }), null, 'outside the area');
  assert.equal(dangerFor({ ...me, a: 0 }, whirl), null, 'the dead are not warned');
  assert.equal(dangerFor(me, { id: 2, kind: 'cast', team: 2, x: 0, z: 0, r: 4, rem: 1, total: 1 }), null, 'own team cast');
  assert.equal(dangerFor(me, { id: 3, kind: 'cast', team: 1, x: 0, z: 0, r: 4, rem: 1, total: 1 }).kind, 'out', 'an enemy area cast');
  assert.equal(dangerFor(me, { id: 4, kind: 'buster', team: -2, x: 0, z: 0, r: 1.6, rem: 1, total: 2.5, f: 9, h: 'tank' }), null, 'someone else\'s tank buster');
  assert.equal(dangerFor(me, { id: 5, kind: 'mark', team: -2, x: 0.5, z: 0, r: 6, rem: 2, total: 5, f: 9, h: 'spread' }).text, 'Away from the marked player!');
});

test('callouts: a mark or tank buster on you outranks standing in an area, and the soonest area wins', () => {
  const me = { id: 7, tm: 2, a: 1, x: 0, z: 0, rd: 0.5 };
  const mark = { id: 1, kind: 'mark', team: -2, x: 0, z: 0, r: 6, rem: 4, total: 5, f: 7, h: 'spread' };
  const buster = { id: 2, kind: 'buster', team: -2, x: 0, z: 0, r: 1.6, rem: 1, total: 2.5, f: 7, h: 'tank' };
  const slow = { id: 3, kind: 'boss', team: -2, x: 0, z: 0, r: 4, rem: 2, total: 2, n: 'Leap', h: 'out' };
  const fast = { id: 4, kind: 'boss', team: -2, x: 0, z: 0, r: 4, rem: 0.5, total: 2, n: 'Whirl', h: 'out' };
  assert.equal(dangerFor(me, mark).kind, 'marked');
  assert.equal(dangerFor(me, buster).kind, 'buster');
  assert.equal(worstDanger(me, [slow, fast, buster, mark]).kind, 'marked');
  assert.equal(worstDanger(me, [slow, fast]).text, 'Whirl: get out!');
  assert.equal(worstDanger(me, []), null);
});

test('floor zones: standing on a collapsing platform or a void warns', () => {
  const me = { id: 7, a: 1, x: 2, z: 2 };
  const warn = { x0: 0, x1: 4, z0: 0, z1: 4, s: 'warn', rem: 3.2, l: 'Platform 1' };
  assert.equal(zoneDanger(me, [warn]).text, 'Platform 1 is collapsing: move!');
  assert.equal(zoneDanger(me, [{ ...warn, s: 'void' }]).text, 'Off the broken floor!');
  assert.equal(zoneDanger({ ...me, x: 9 }, [warn]), null);
});

test('boss frame: phase ticks from the boss data, the cast in progress, shield, exposed and enrage', () => {
  assert.equal(bossState(1), null);
  assert.equal(bossState(0).key, 'immune');
  assert.equal(bossState(0.25).key, 'shielded');
  assert.equal(bossState(1.5).key, 'exposed');
  const boss = { id: 50, n: 'Foreman Vex', k: 'boss', a: 1, hp: 22000, mhp: 44000, b: 'foreman_vex', ph: 2, dt: 1, en: 1 };
  const tels = [
    { id: 1, o: 50, n: 'Coolant Spill', h: 'out', rem: 1, total: 2, kind: 'hazard' },
    { id: 2, o: 99, n: 'Whirl', h: 'out', rem: 0.2, total: 2, kind: 'boss' },
  ];
  const f = bossFrame(boss, tels, []);
  assert.equal(f.hp, 0.5);
  assert.deepEqual(f.ticks, [0.66, 0.33]);
  assert.equal(f.phases, 3);
  assert.equal(f.phase, 2);
  assert.equal(f.enraged, true);
  assert.equal(f.state, null);
  assert.equal(f.cast.name, 'Coolant Spill', 'only this boss\'s casts');
  assert.equal(f.cast.hint, 'Get out');
  assert.equal(f.cast.frac, 0.5);
});
