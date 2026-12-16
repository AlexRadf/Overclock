// Loot and progression: horizontal only, deterministic rolls, duplicates salvage, ranks grant rewards, the vendor
// charges scrip and respects rank gates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/shared/rng.js';
import {
  LOOT_TABLES, RARITIES, lootItem, rollLoot, rankFor, xpToNext, MAX_RANK, applyReward, makeReward, buy, OFFERS,
  RANK_REWARDS, SALVAGE, seedFrom, lootSources,
} from '../src/shared/progression.js';
import { COSMETICS, VARIANTS, availableCosmetics, availableVariants, resolveLoadout } from '../src/shared/unlocks.js';
import { BOSSES } from '../src/shared/encounters.js';
import manifest from '../assets/manifest.json' with { type: 'json' };

test('every boss has a loot table, and every table holds only real loot items', () => {
  for (const id of Object.keys(BOSSES)) assert.ok(LOOT_TABLES[id], `no loot table for ${id}`);
  for (const [k, t] of Object.entries(LOOT_TABLES)) {
    assert.ok(t.items.length > 0, k);
    for (const id of t.items) assert.ok(lootItem(id), `${k}: ${id} is not loot`);
  }
});

test('loot is looks only: cosmetics and weapon finishes carry no stats', () => {
  const statKeys = ['hp', 'damage', 'dmg', 'speed', 'heal', 'armor', 'cooldown', 'mult'];
  for (const c of Object.values(COSMETICS)) for (const k of statKeys) assert.ok(!(k in c), `${c.id} has ${k}`);
  for (const v of Object.values(VARIANTS)) for (const k of statKeys) assert.ok(!(k in v), `${v.id} has ${k}`);
});

test('every loot item drops somewhere or is a rank reward, and has a model slot in the manifest', () => {
  const rankItems = new Set(Object.values(RANK_REWARDS).map((r) => r.item).filter(Boolean));
  const slots = new Set(manifest.slots.map((s) => s.id));
  const all = [...Object.values(COSMETICS).filter((c) => c.rarity).map((c) => c.id), ...Object.values(VARIANTS).filter((v) => v.loot).map((v) => v.id)];
  for (const id of all) {
    assert.ok(lootSources(id).length || rankItems.has(id), `${id} has no source`);
    const slot = COSMETICS[id] ? `model.cosmetic.${id}` : `model.weapon.${id}`;
    assert.ok(slots.has(slot), `missing manifest slot ${slot}`);
  }
});

test('rolls are reproducible from a seed, respect the drop chance and the rarity floor', () => {
  const a = createRng(seedFrom('room', 'Contractor', 'dock_warden'));
  const b = createRng(seedFrom('room', 'Contractor', 'dock_warden'));
  for (let i = 0; i < 50; i++) assert.equal(rollLoot('dock_warden', a), rollLoot('dock_warden', b));
  const rng = createRng(7);
  let drops = 0;
  const counts = {};
  for (let i = 0; i < 4000; i++) { const id = rollLoot('dock_warden', rng); if (id) { drops++; counts[lootItem(id).rarity] = (counts[lootItem(id).rarity] || 0) + 1; } }
  assert.ok(Math.abs(drops / 4000 - 0.6) < 0.04, `drop rate ${drops / 4000}`);
  assert.ok(counts.common > counts.rare, 'commons are more common than rares');
  const r2 = createRng(3);
  for (let i = 0; i < 500; i++) {
    const id = rollLoot('chairman', r2);
    assert.ok(RARITIES.indexOf(lootItem(id).rarity) >= RARITIES.indexOf('epic'), `${id} under the Chairman's floor`);
  }
});

test('rank: the XP curve rises and caps at rank 30', () => {
  assert.equal(rankFor(0).rank, 1);
  assert.equal(rankFor(xpToNext(1) - 1).rank, 1);
  assert.equal(rankFor(xpToNext(1)).rank, 2);
  for (let r = 1; r < MAX_RANK - 1; r++) assert.ok(xpToNext(r + 1) > xpToNext(r));
  assert.equal(rankFor(1e9).rank, MAX_RANK);
});

test('applying a reward adds XP, scrip and new loot; a duplicate is salvaged; rank ups pay out', () => {
  const p0 = { unlocked: [], xp: 0, scrip: 0 };
  const { profile: p1, summary: s1 } = applyReward(p0, makeReward('dungeon_boss', 'Dock Warden', { loot: ['trim_dockside'] }));
  assert.equal(p1.xp, 120);
  assert.equal(p1.scrip, 40);
  assert.ok(p1.unlocked.includes('trim_dockside'));
  assert.equal(s1.items[0].new, true);
  const { profile: p2, summary: s2 } = applyReward(p1, makeReward('dungeon_boss', 'Dock Warden', { loot: ['trim_dockside'] }));
  assert.equal(s2.items[0].new, false);
  assert.equal(p2.scrip, 40 + 40 + SALVAGE.common);
  assert.equal(p2.unlocked.filter((x) => x === 'trim_dockside').length, 1);
  // Enough XP for ranks 2 and 3: 100 scrip and the Veteran bronze trim.
  const { profile: p3, summary: s3 } = applyReward(p0, { kind: 'test', label: 't', xp: xpToNext(1) + xpToNext(2), scrip: 0, loot: [] });
  assert.deepEqual(s3.ranks.map((r) => r.rank), [2, 3]);
  assert.equal(p3.scrip, RANK_REWARDS[2].scrip);
  assert.ok(p3.unlocked.includes('trim_veteran'));
});

test('PvP rewards count kills (capped) and the win bonus', () => {
  const loss = makeReward('pvp_match', 'TDM', { kills: 3 });
  const win = makeReward('pvp_match', 'TDM', { kills: 40, won: true });
  assert.equal(loss.xp, 150 + 30);
  assert.equal(win.xp, 150 + 150 + 100);
  assert.equal(win.scrip, 100);
});

test('owned loot shows up in the class terminal options and resolves in a loadout', () => {
  const unlocked = ['trim_gilt', 'crest_crown', 'gilded'];
  assert.ok(availableCosmetics('trim', unlocked).includes('trim_gilt'));
  assert.ok(availableCosmetics('crest', unlocked).includes('crest_crown'));
  assert.ok(availableVariants('medic', unlocked).includes('gilded'));
  const l = resolveLoadout({ unlocked, loadouts: { medic: { variant: 'gilded' } }, cosmetics: { trim: 'trim_gilt', crest: 'crest_crown' } }, 'medic');
  assert.equal(l.variant, 'gilded');
  assert.deepEqual(l.cosmetics, { trim: 'trim_gilt', crest: 'crest_crown' });
  assert.ok(!availableCosmetics('trim', []).includes('trim_gilt'), 'unowned loot is not offered');
});

test('the vendor charges scrip, respects rank gates, refuses owned gear, and crates roll loot', () => {
  const gear = Object.values(OFFERS).find((o) => o.kind === 'gear' && o.rank === 2);
  const poor = { unlocked: [], xp: xpToNext(1), scrip: 10 };
  assert.equal(buy(poor, gear.id).ok, false);
  const lowRank = { unlocked: [], xp: 0, scrip: 5000 };
  assert.match(buy(lowRank, gear.id).reason, /rank/);
  const rich = { unlocked: [], xp: xpToNext(1), scrip: 1000 };
  const r = buy(rich, gear.id);
  assert.ok(r.ok);
  assert.equal(r.profile.scrip, 1000 - gear.price);
  assert.ok(r.profile.unlocked.includes(gear.id));
  assert.equal(buy(r.profile, gear.id).reason, 'Owned');
  const c = buy({ unlocked: [], xp: 0, scrip: 150 }, 'vendor_crate', createRng(1));
  assert.ok(c.ok);
  assert.equal(c.summary.items.length, 1);
  assert.ok(c.profile.unlocked.includes(c.summary.items[0].id));
});
