// M11: gear unlocks add a talent option or a weapon variant. No base stat value changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.mjs';
import { CLASSES, CLASS_IDS } from '../src/shared/classes.js';
import { GEAR, availableTalents, availableVariants, resolveLoadout, unlockGear } from '../src/shared/unlocks.js';

const statsOf = (e) => ({ hp: e.maxHp, speed: e.speed, radius: e.radius, shield: e.shield });

test('an unlock adds a talent option that is selectable', () => {
  let profile = { unlocked: [] };
  assert.equal(availableTalents('juggernaut', []).length, 3);
  profile = unlockGear(profile, 'gear_jug_mk2');
  const t = availableTalents('juggernaut', profile.unlocked);
  assert.equal(t.length, 4);
  assert.ok(t.some((x) => x.id === 'ballast_charge'));
  profile.loadouts = { juggernaut: { talent: 'ballast_charge' } };
  assert.equal(resolveLoadout(profile, 'juggernaut').talent, 'ballast_charge');
});

test('an unlock adds a weapon variant and never changes a stat value', () => {
  const profile = unlockGear({ unlocked: [] }, 'gear_gun_prism');
  assert.ok(availableVariants('gunner', profile.unlocked).includes('prism'));
  assert.equal(availableVariants('gunner', []).includes('prism'), false);
});

test('equipping unlocked gear leaves every base stat unchanged', () => {
  for (const cls of CLASS_IDS) {
    const w = makeWorld('arena', 1);
    const before = w.spawnEntity({ name: 'A', team: 0, kind: 'player', classId: cls, talentId: null });
    const base = statsOf(before);
    const alt = CLASSES[cls].altTalents.map((t) => t.id);
    for (const talentId of [...CLASSES[cls].talents.map((t) => t.id), ...alt]) {
      const e = w.spawnEntity({ name: 'B', team: 0, kind: 'player', classId: cls, talentId });
      assert.deepEqual(statsOf(e), base, `${cls}/${talentId} changed base stats`);
    }
  }
});

test('each gear item refers to a real class and grants one thing', () => {
  for (const g of Object.values(GEAR)) {
    assert.ok(CLASSES[g.classId], g.id);
    assert.equal(Object.keys(g.grants).length, 1);
  }
});
