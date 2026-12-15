// M11: gear unlocks add a talent option or a weapon variant, plus a cosmetic. No stat value changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.mjs';
import { CLASSES, CLASS_IDS } from '../src/shared/classes.js';
import { GEAR, COSMETICS, COSMETIC_SLOTS, availableTalents, availableVariants, availableCosmetics, resolveLoadout, unlockGear } from '../src/shared/unlocks.js';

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
  // Same class and talent, standard vs prism: base stats and the whole ability table are identical.
  const w = makeWorld('arena', 1);
  const std = w.spawnEntity({ name: 'S', team: 0, kind: 'player', classId: 'gunner', talentId: null, variant: 'standard' });
  const pri = w.spawnEntity({ name: 'P', team: 0, kind: 'player', classId: 'gunner', talentId: null, variant: 'prism' });
  assert.equal(pri.variant, 'prism');
  assert.deepEqual(statsOf(pri), statsOf(std));
  assert.deepEqual(pri.abilities, std.abilities);
});

test('an unlock adds a cosmetic to its slot; cosmetics are visible in snapshots and change no stat', () => {
  assert.deepEqual(availableCosmetics('crest', []), ['crest_none']);
  const profile = { ...unlockGear({ unlocked: [] }, 'gear_jug_mk2'), cosmetics: { crest: 'crest_fin', trim: 'trim_prism' } };
  assert.deepEqual(availableCosmetics('crest', profile.unlocked), ['crest_none', 'crest_fin']);
  const r = resolveLoadout(profile, 'juggernaut');
  assert.equal(r.cosmetics.crest, 'crest_fin', 'an unlocked cosmetic is equipped');
  assert.equal(r.cosmetics.trim, 'trim_none', 'a locked cosmetic falls back to the default');
  const w = makeWorld('arena', 1);
  const plain = w.spawnEntity({ name: 'A', team: 0, kind: 'player', classId: 'juggernaut', talentId: null });
  const dressed = w.spawnEntity({ name: 'B', team: 0, kind: 'player', classId: 'juggernaut', talentId: null, cosmetics: r.cosmetics });
  assert.deepEqual(statsOf(dressed), statsOf(plain));
  assert.deepEqual(dressed.abilities, plain.abilities);
  assert.deepEqual(w.describeEntity(dressed).cos, { trim: 'trim_none', crest: 'crest_fin' });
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

test('each gear item refers to a real class, grants one gameplay option and one real cosmetic', () => {
  for (const g of Object.values(GEAR)) {
    assert.ok(CLASSES[g.classId], g.id);
    const gameplay = ['talent', 'variant'].filter((k) => g.grants[k]);
    assert.equal(gameplay.length, 1, `${g.id} grants exactly one talent or variant`);
    assert.ok(COSMETICS[g.grants.cosmetic], `${g.id} grants a real cosmetic`);
    assert.ok(COSMETIC_SLOTS[COSMETICS[g.grants.cosmetic].slot], `${g.id} cosmetic fits a slot`);
  }
});
