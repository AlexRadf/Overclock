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
