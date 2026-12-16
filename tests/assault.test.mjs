// Assault: staged objectives, plant and defuse, spawns that move up, the swap and the result to beat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps, countEvents } from './helpers.mjs';
import { ModeController } from '../src/shared/modes.js';
import { ASSAULT_RULES, beats } from '../src/shared/assault.js';

const TICK = 20;
function setup() {
  const w = makeWorld('assault', 5);
  const m = w.addController(new ModeController('assault'));
  // Human-style contractors that stand where they are put (no AI).
  const a = w.spawnEntity({ name: 'A', team: 0, kind: 'player', classId: 'juggernaut' });
  const d = w.spawnEntity({ name: 'D', team: 1, kind: 'player', classId: 'juggernaut' });
  for (const e of [a, d]) w.respawn(e);
  return { w, m, A: m.assault, a, d };
}
const begin = (w) => { while (w.mode.assault.phase !== 'attack') w.step(); };
const put = (e, p) => { e.x = p.x; e.z = p.z; e.lastDx = 0; e.lastDz = 0; };

test('a lead-in, then team 0 attacks from the south and team 1 defends', () => {
  const { w, A, a, d } = setup();
  assert.equal(w.matchState, 'waiting');
  begin(w);
  assert.equal(w.matchState, 'live');
  assert.equal(A.attacker, 0);
  assert.ok(a.z > 40, `attacker spawned at the south end (z=${a.z})`);
  assert.ok(d.z < 5 && d.z > -10, `defender spawned in the courtyard (z=${d.z})`);
  assert.equal(countEvents(w, 'assault_round'), 1);
  assert.equal(A.power.invulnerable, true, 'the power core is untouchable until it is the objective');
});

test('attackers plant uncontested; a contested zone does not progress; defenders can defuse', () => {
  const { w, A, a, d } = setup();
  begin(w);
  const gate = A.current;
  put(a, gate); put(d, gate);
  steps(w, TICK * (ASSAULT_RULES.plantTime + 1));
  assert.equal(A.planted, false, 'contested: no plant');
  put(d, { x: 0, z: -40 });
  steps(w, TICK * ASSAULT_RULES.plantTime + 2);
  assert.equal(A.planted, true);
  assert.equal(countEvents(w, 'charge_planted'), 1);
  put(a, { x: 0, z: 40 }); put(d, gate);
  steps(w, TICK * ASSAULT_RULES.defuseTime + 2);
  assert.equal(A.planted, false, 'defused');
  assert.equal(countEvents(w, 'charge_defused'), 1);
  assert.equal(A.stage, 0);
});

test('a detonation takes the stage, moves both spawn lines up and exposes the power core', () => {
  const { w, A, a, d } = setup();
  begin(w);
  put(a, A.current); put(d, { x: 0, z: -40 });
  steps(w, TICK * (ASSAULT_RULES.plantTime + ASSAULT_RULES.fuse) + 4);
  assert.equal(A.stage, 1);
  assert.equal(countEvents(w, 'charge_detonated'), 1);
  assert.equal(A.power.invulnerable, false);
  w.damage(d, a, 99999);
  w.damage(a, d, 99999);
  steps(w, TICK * 7);
  assert.ok(a.z < 30 && a.z > 20, `attacker respawned at the forward line (z=${a.z})`);
  assert.ok(d.z < -20, `defender fell back to the vault (z=${d.z})`);
});

test('a full attack ends the round; after the swap the time to beat is the first attack\'s time', () => {
  const { w, A, a, d } = setup();
  begin(w);
  put(a, A.current); put(d, { x: 0, z: -45 });
  steps(w, TICK * (ASSAULT_RULES.plantTime + ASSAULT_RULES.fuse) + 4);
  w.damage(a, A.power, 99999);
  assert.equal(A.stage, 2);
  put(a, A.current);
  steps(w, TICK * ASSAULT_RULES.holdTime + 4);
  assert.equal(A.results[0].stages, 3);
  assert.equal(A.phase, 'intermission');
  assert.equal(w.matchState, 'waiting');
  const t = A.results[0].time;
  begin(w);
  assert.equal(A.attacker, 1);
  assert.equal(A.limit, t);
  assert.ok(d.z > 40, 'team 1 now attacks from the south');
  assert.equal(A.power.team, 0, 'and team 0 owns the power core');
  // Team 1 runs out of time: team 0 wins.
  steps(w, Math.ceil(t * TICK) + 4);
  assert.equal(w.matchState, 'ended');
  assert.equal(w.winner, 0);
});

test('round two ends as soon as the second attacker has gone further', () => {
  const { w, A, a, d } = setup();
  begin(w);
  put(a, { x: 0, z: 45 }); put(d, { x: 0, z: 0 });
  // Team 0 takes nothing: let its clock run out.
  A.clock = A.limit - 0.01;
  steps(w, 2);
  assert.equal(A.results[0].stages, 0);
  begin(w);
  put(d, A.current); put(a, { x: 0, z: -45 });
  steps(w, TICK * (ASSAULT_RULES.plantTime + ASSAULT_RULES.fuse) + 4);
  assert.equal(w.matchState, 'ended');
  assert.equal(w.winner, 1);
  const end = w.log.items.find((e) => e.type === 'assault_end' && e.round === 2);
  assert.equal(end.reason, 'beaten');
});

test('results compare by objectives, then progress, then time', () => {
  assert.equal(beats({ stages: 2, progress: 0, time: 280 }, { stages: 1, progress: 0.9, time: 10 }), true);
  assert.equal(beats({ stages: 1, progress: 0.6, time: 100 }, { stages: 1, progress: 0.4, time: 50 }), true);
  assert.equal(beats({ stages: 3, progress: 0, time: 200 }, { stages: 3, progress: 0, time: 210 }), true);
  assert.equal(beats({ stages: 3, progress: 0, time: 210 }, { stages: 3, progress: 0, time: 200 }), false);
});
