// Minimal buttons: abilities on 1,2,3,6 (ultimate on 6) and at most one mobility ability on Q.
// Talents change existing abilities and never add buttons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, CLASS_IDS, buildAbilities } from '../src/shared/classes.js';

test('there are exactly four classes', () => {
  assert.deepEqual(CLASS_IDS.sort(), ['breacher', 'gunner', 'juggernaut', 'medic']);
});

for (const id of CLASS_IDS) {
  test(`${id}: keys are 1,2,3,6 and at most Q`, () => {
    const keys = Object.keys(CLASSES[id].abilities);
    for (const k of keys) assert.ok(['1', '2', '3', '6', 'Q'].includes(k), `unexpected key ${k}`);
    assert.ok(keys.includes('1') && keys.includes('2') && keys.includes('3') && keys.includes('6'), `${id} missing a core key`);
    assert.ok(keys.filter((k) => k === 'Q').length <= 1);
  });
  test(`${id}: has exactly three talents`, () => {
    assert.equal(CLASSES[id].talents.length, 3);
  });
  test(`${id}: talents never add a key`, () => {
    const base = Object.keys(buildAbilities(id, null)).sort();
    for (const t of [...CLASSES[id].talents, ...CLASSES[id].altTalents]) {
      assert.deepEqual(Object.keys(buildAbilities(id, t.id)).sort(), base, `talent ${t.id} changed the key set`);
    }
  });
}

test('mobility: juggernaut charge, medic blink, breacher dash, gunner has none', () => {
  assert.equal(CLASSES.juggernaut.abilities.Q.kind, 'charge');
  assert.equal(CLASSES.medic.abilities.Q.kind, 'blink');
  assert.equal(CLASSES.breacher.abilities.Q.kind, 'dash');
  assert.equal(CLASSES.gunner.abilities.Q, undefined);
});

test('a talent changes an existing ability value', () => {
  const base = buildAbilities('juggernaut', 'rebar_sweep');
  const plain = buildAbilities('juggernaut', 'heavy_plating');
  assert.equal(base['2'].radius, 8);
  assert.equal(plain['2'].radius, 6);
  assert.equal(base['2'].cooldown, 7);
});
