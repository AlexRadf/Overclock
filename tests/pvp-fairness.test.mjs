// PvP fairness: team respawn waves and the PvP meaning of taunt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps } from './helpers.mjs';
import { ModeController, RESPAWN_WAVE } from '../src/shared/modes.js';
import { TAUNT } from '../src/shared/world.js';

function tdm() {
  const w = makeWorld('arena', 4);
  w.addController(new ModeController('tdm'));
  const p = (team, name, classId = 'gunner') => { const e = w.spawnEntity({ name, team, kind: 'player', classId }); w.respawn(e); return e; };
  return { w, p };
}

test('the fallen come back in team waves, not one by one', () => {
  const { w, p } = tdm();
  const killer = p(1, 'K');
  const a = p(0, 'A'), b = p(0, 'B'), c = p(0, 'C');
  const first = RESPAWN_WAVE.base + RESPAWN_WAVE.extra;
  w.damage(killer, a, 99999);
  assert.equal(a.respawnTimer, first, 'the first death starts a wave');
  steps(w, 20); // 1 s later
  w.damage(killer, b, 99999);
  assert.ok(Math.abs(b.respawnTimer - (first - 1)) < 0.06, `B joins A's wave (${b.respawnTimer})`);
  steps(w, Math.round((first - 1 - RESPAWN_WAVE.min + 0.5) * 20)); // the wave is now under min seconds off
  w.damage(killer, c, 99999);
  assert.equal(c.respawnTimer, first, 'C is too late for it and starts the next wave');
  steps(w, Math.round(RESPAWN_WAVE.min * 20));
  assert.ok(a.alive && b.alive, 'A and B came back together');
  assert.ok(!c.alive);
  // The other team's waves are its own.
  w.damage(a, killer, 99999);
  assert.equal(killer.respawnTimer, first);
});

test('a taunted contractor deals less damage to anyone but the taunter, for a few seconds', () => {
  const { w, p } = tdm();
  const jug = p(0, 'J', 'juggernaut');
  const mate = p(0, 'M', 'gunner');
  const foe = p(1, 'F', 'gunner');
  for (const e of [jug, mate, foe]) { e.x = 0; e.z = 0; e.drive = 0; }
  w.useAbility(jug.id, '2', {});
  steps(w, 12); // the pulse's windup
  assert.equal(foe.tauntedBy, jug.id);
  assert.ok(w.snapshot().ents.find((e) => e.id === foe.id).tt, 'the snapshot shows the taunt');
  const hpM = mate.hp, hpJ = jug.hp;
  foe.drive = 0; // the Gunner's drive adds damage; keep it out of the comparison
  w.damage(foe, mate, 100);
  w.damage(foe, jug, 100);
  assert.equal(hpM - mate.hp, Math.round(100 * (1 - TAUNT.cut)), 'less damage to the teammate');
  assert.ok(hpJ - jug.hp > hpM - mate.hp, 'full damage to the Juggernaut (before its own resistances)');
  assert.equal(w.focusFor(foe), jug, 'bots turn on the taunter');
  steps(w, (TAUNT.seconds + 0.5) * 20);
  const hp2 = mate.hp;
  foe.drive = 0;
  w.damage(foe, mate, 100);
  assert.equal(hp2 - mate.hp, 100, 'the taunt wears off');
});
