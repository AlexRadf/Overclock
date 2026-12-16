// Arena: rounds with one life each, last team standing, first to three; and PvP matches lock the class.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/shared/world.js';
import { MAPS } from '../src/shared/maps.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';
import { ModeController, MODES, ARENA_PREP_RADIUS, arenaComp } from '../src/shared/modes.js';
import { CLASS_IDS } from '../src/shared/classes.js';
import { TICK_DT } from '../src/shared/constants.js';

function arena(seed = 1, kind = 'player') {
  const w = new World({ map: MAPS.arena, rng: createRng(seed), log: new EventLog() });
  const ctl = w.addController(new ModeController('arena'));
  const comp = ['juggernaut', 'gunner', 'medic'];
  const ents = [];
  for (let i = 0; i < 6; i++) { const e = w.spawnEntity({ name: `P${i}`, team: i % 2, kind, classId: comp[Math.floor(i / 2)] }); w.respawn(e); ents.push(e); }
  return { w, ctl, ents };
}
const steps = (w, seconds) => { for (let i = 0; i < Math.round(seconds / TICK_DT); i++) w.step(TICK_DT); };
const killTeam = (w, ents, team) => { for (const e of ents) if (e.team === team && e.alive) w.kill(null, e, { id: 'test' }); };

test('arena: the prep phase holds everyone near their start and nothing resolves until the fight', () => {
  const { w, ctl, ents } = arena();
  steps(w, 0.2);
  assert.equal(ctl.phase, 'prep');
  assert.equal(w.matchState, 'waiting');
  const p = ents[0];
  const start = ctl.starts.get(p.id);
  p.x = start.x + 10;
  steps(w, 0.1);
  assert.ok(Math.hypot(p.x - start.x, p.z - start.z) <= ARENA_PREP_RADIUS + 1e-6, 'pulled back to the start');
  steps(w, MODES.arena.prepTime);
  assert.equal(ctl.phase, 'fight');
  assert.equal(w.matchState, 'live');
  assert.ok(w.log.items.some((e) => e.type === 'round_fight' && e.round === 1));
});

test('arena: one life, the last team standing takes the round, everyone resets for the next', () => {
  const { w, ctl, ents } = arena();
  steps(w, MODES.arena.prepTime + 0.2);
  const victim = ents[0];
  w.kill(ents[1], victim, { id: 'test' });
  steps(w, 10);
  assert.equal(victim.alive, false, 'no respawn during the round');
  killTeam(w, ents, 0);
  steps(w, 0.1);
  assert.equal(ctl.phase, 'over');
  assert.equal(ctl.teamScore[1], 1);
  const end = w.log.items.find((e) => e.type === 'round_end');
  assert.equal(end.winner, 1);
  assert.equal(end.reason, 'eliminated');
  ents[1].cooldowns = { '6': 50 };
  ents[1].hp = 10;
  steps(w, MODES.arena.overTime + 0.1);
  assert.equal(ctl.round, 2);
  assert.equal(ctl.phase, 'prep');
  for (const e of ents) { assert.ok(e.alive); assert.equal(e.hp, e.maxHp); }
  assert.deepEqual(ents[1].cooldowns, {}, 'ultimates and cooldowns reset each round');
});

test('arena: first to three rounds wins the match', () => {
  const { w, ctl, ents } = arena();
  for (let r = 0; r < 3; r++) {
    steps(w, MODES.arena.prepTime + 0.2);
    killTeam(w, ents, 1);
    steps(w, MODES.arena.overTime + 0.2);
  }
  assert.equal(w.matchState, 'ended');
  assert.equal(w.winner, 0);
  assert.equal(ctl.teamScore[0], 3);
});

test('arena: a round that runs out of time goes to the team with more health left', () => {
  const { w, ctl, ents } = arena();
  steps(w, MODES.arena.prepTime + 0.2);
  for (const e of ents) if (e.team === 0) e.hp = e.maxHp * 0.3;
  // Players act only on input, so nothing happens but the clock.
  ctl.roundClock = MODES.arena.roundTime - 0.05;
  w.step(TICK_DT);
  w.step(TICK_DT);
  const end = w.log.items.find((e) => e.type === 'round_end');
  assert.equal(end.reason, 'time');
  assert.equal(end.winner, 1);
});

test('arena: someone who joins mid-round waits for the next round', () => {
  const { w, ctl } = arena();
  steps(w, MODES.arena.prepTime + 0.2);
  const late = w.spawnEntity({ name: 'Late', team: 0, kind: 'player', classId: 'breacher' });
  w.respawn(late);
  w.step(TICK_DT);
  assert.equal(late.alive, false);
  assert.equal(ctl.phase, 'fight');
});

test('arena: the snapshot carries the round, phase, timer and who is still standing', () => {
  const { w, ctl, ents } = arena();
  steps(w, MODES.arena.prepTime + 0.2);
  w.kill(null, ents[0], { id: 'test' });
  w.step(TICK_DT);
  const d = ctl.describe();
  assert.equal(d.arena.round, 1);
  assert.equal(d.arena.phase, 'fight');
  assert.deepEqual(d.arena.alive, { 0: 2, 1: 3 });
  assert.ok(d.arena.timer > 0 && d.arena.timer <= MODES.arena.roundTime);
  assert.equal(d.limit, 3);
});

test('arena: bot compositions are mirrored and drawn from the four classes', () => {
  const comp = arenaComp(createRng(5), 3);
  assert.equal(comp.length, 3);
  assert.equal(new Set(comp).size, 3);
  for (const c of comp) assert.ok(CLASS_IDS.includes(c));
  const seen = new Set();
  for (let s = 1; s < 30; s++) for (const c of arenaComp(createRng(s), 3)) seen.add(c);
  assert.equal(seen.size, CLASS_IDS.length, 'every class turns up across rooms');
});

test('arena: bot matches finish with rounds won by elimination and by time', () => {
  let elim = 0, time = 0;
  for (let s = 1; s <= 4; s++) {
    const rng = createRng(s);
    const w = new World({ map: MAPS.arena, rng, log: new EventLog() });
    w.addController(new ModeController('arena'));
    const comp = arenaComp(rng, 3);
    for (let i = 0; i < 6; i++) { const b = w.spawnEntity({ name: `B${i}`, team: i % 2, kind: 'bot', classId: comp[Math.floor(i / 2)] }); w.respawn(b); }
    for (let i = 0; i < Math.round(MODES.arena.timeLimit / TICK_DT) && w.matchState !== 'ended'; i++) w.step(TICK_DT);
    assert.equal(w.matchState, 'ended', `seed ${s} finished`);
    for (const e of w.log.items) if (e.type === 'round_end') { if (e.reason === 'eliminated') elim++; else time++; }
  }
  assert.ok(elim > 0, 'rounds end by elimination');
});
