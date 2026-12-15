// Combat feedback: which hits and heals get a number, how hard the camera shakes, when a blow pauses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeNumber, shakeFor, hitstopFor, AREA } from '../src/client/render/fx.js';

const hit = (o) => ({ type: 'hit', src: 'p1', dst: 'm1', amount: 120, absorbed: 0, crit: false, weapon: 'plasma_cutter', ...o });

test('the player sees numbers for hits they deal and take, and for heals; other fights stay quiet', () => {
  assert.equal(describeNumber(hit(), 'p1').cls, 'dmg');
  assert.equal(describeNumber(hit(), 'p1').text, '120');
  assert.equal(describeNumber(hit({ crit: true }), 'p1').cls, 'crit');
  assert.ok(describeNumber(hit({ crit: true }), 'p1').scale > describeNumber(hit(), 'p1').scale, 'crits are bigger');
  assert.equal(describeNumber(hit({ src: 'm1', dst: 'p1' }), 'p1').cls, 'taken');
  assert.equal(describeNumber(hit({ amount: 0, absorbed: 80 }), 'p1').cls, 'absorb');
  assert.equal(describeNumber({ type: 'heal', src: 'p1', dst: 'p2', amount: 140 }, 'p1').text, '+140');
  assert.equal(describeNumber(hit({ src: 'b7', dst: 'm2' }), 'p1'), null);
  assert.equal(describeNumber(hit({ src: 'b7' }), null, 'b7').cls, 'dmg', 'a spectator sees the followed contractor\'s numbers');
});

test('taking a hit shakes harder than dealing one; bigger hits shake harder; nothing for others', () => {
  assert.ok(shakeFor(hit({ src: 'm1', dst: 'p1' }), 'p1') > shakeFor(hit(), 'p1'));
  assert.ok(shakeFor(hit({ amount: 300 }), 'p1') > shakeFor(hit({ amount: 50 }), 'p1'));
  assert.equal(shakeFor(hit({ src: 'b7', dst: 'm2' }), 'p1'), 0);
  assert.ok(shakeFor(hit({ src: 'm1', dst: 'p1', amount: 5000 }), 'p1') <= 0.6, 'capped');
  assert.equal(shakeFor(hit({ src: 'm1', dst: 'p1', amount: 30 }), 'p1'), 0, 'chip damage does not shake');
  assert.equal(shakeFor(hit({ amount: 55 }), 'p1'), 0, 'a light rifle shot of your own does not shake');
});

test('melee blows and crits from the player pause briefly; plain ranged hits do not', () => {
  assert.ok(hitstopFor(hit(), 'p1', 2) > 0);
  assert.equal(hitstopFor(hit(), 'p1', 15), 0);
  assert.ok(hitstopFor(hit({ crit: true }), 'p1', 15) > 0);
  assert.equal(hitstopFor(hit({ src: 'm1', dst: 'p1' }), 'p1', 2), 0);
  assert.ok(hitstopFor(hit({ amount: 9999 }), 'p1', 2) <= 0.12, 'never long enough to feel like lag');
});

test('area abilities are known, so they get a shockwave rather than tracers', () => {
  for (const id of ['frag_grenade', 'orbital_strike', 'ripper_spin', 'pulse_taunt', 'bastion', 'nanite_cloud']) assert.ok(AREA.has(id), id);
  assert.ok(!AREA.has('pulse_rifle'));
});

test('tab-targeting prefers the enemy in front of the camera over a nearer one behind, within 50 m', async () => {
  const { rankTargets } = await import('../src/client/targeting.js');
  const me = { x: 0, z: 0 };
  // Camera yaw 0 looks toward -z.
  const ahead = { id: 'ahead', x: 0, z: -14 }, behind = { id: 'behind', x: 0, z: 9 }, far = { id: 'far', x: 0, z: -60 };
  assert.deepEqual(rankTargets(me, [behind, ahead, far], 0).map((e) => e.id), ['ahead', 'behind']);
  assert.equal(rankTargets(me, [behind], 0)[0].id, 'behind', 'still finds an enemy behind when it is the only one');
  assert.equal(rankTargets(me, [{ id: 'mid', x: 0, z: -40 }], 0)[0].id, 'mid', 'reaches 40 m (it used to stop at 35)');
});

test('the client tells enemies apart on snapshot entities, whose team field is tm', async () => {
  const { hostile } = await import('../src/client/targeting.js');
  assert.equal(hostile({ id: 'a', tm: 0 }, { id: 'b', tm: 1 }), true);
  assert.equal(hostile({ id: 'a', tm: 0 }, { id: 'c', tm: 0 }), false);
  assert.equal(hostile({ id: 'a', tm: 2 }, { id: 'm', tm: -1 }), true, 'a squad and a monster');
  assert.equal(hostile({ id: 'a', tm: 2 }, { id: 's', tm: 3 }), false, 'racing squads do not fight');
});
