// Loot and progression. Horizontal only: rank, scrip and loot unlock options and looks, never power. Gear grants
// a talent option or a weapon variant (unlocks.js); loot is cosmetics and weapon finishes. Nothing here changes
// a stat, so PvP stays fair whatever anyone has unlocked.
//
// The server decides what a contractor earned (XP, scrip, loot rolls) when something happens in a match and
// sends it as a reward; the client applies it to the local profile (applyReward), which turns loot already owned
// into scrip. Rolls use their own seeded RNG, never the simulation's, so fights replay the same.
import { COSMETICS, VARIANTS, GEAR } from './unlocks.js';

export const RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
// Scrip for salvaging a duplicate drop.
export const SALVAGE = { common: 25, rare: 60, epic: 150, legendary: 400 };
// Chance of each rarity when a table holds items of it (renormalised over the rarities present).
export const RARITY_WEIGHT = { common: 60, rare: 30, epic: 9, legendary: 1 };

// Every loot item: cosmetics and loot weapon finishes, with its rarity and where it comes from.
export function lootItem(id) {
  const c = COSMETICS[id];
  if (c && c.rarity) return { id, kind: 'cosmetic', slot: c.slot, name: c.name, rarity: c.rarity };
  const v = VARIANTS[id];
  if (v && v.loot) return { id, kind: 'variant', name: v.name, rarity: v.rarity };
  return null;
}

// Loot tables by source. A boss table drops for each contractor in the squad (personal loot).
// chance: odds of a drop at all; min: the lowest rarity it can roll.
export const LOOT_TABLES = {
  // Vault Chamber
  dock_warden: { chance: 0.25, items: ['trim_dockside', 'trim_vault_steel', 'ion'] },
  quartermaster_ilse: { chance: 0.25, items: ['trim_dockside', 'trim_vault_steel', 'crest_mohawk'] },
  foreman_vex: { chance: 0.5, items: ['trim_vault_steel', 'crest_horns', 'ion', 'cryo'] },
  // Coolant Works
  pump_golem: { chance: 0.25, items: ['trim_coolant', 'trim_hazard', 'ion'] },
  brood_matron: { chance: 0.25, items: ['trim_coolant', 'trim_hazard', 'crest_mohawk'] },
  chief_engineer_rusk: { chance: 0.5, items: ['trim_hazard', 'crest_horns', 'cryo', 'ion'] },
  // Helix Spire: every boss drops, rarer things deeper in.
  lobby_sentinel: { chance: 1, items: ['trim_vault_steel', 'trim_hazard', 'crest_horns', 'ion'] },
  compliance_officer: { chance: 1, items: ['crest_halo', 'trim_vault_steel', 'ion', 'crest_horns'] },
  recruiter_vane: { chance: 1, items: ['crest_mohawk', 'trim_hazard', 'trim_boardroom', 'ion'] },
  freight_master: { chance: 1, items: ['trim_boardroom', 'cryo', 'crest_horns', 'trim_vault_steel'] },
  auditor_prime: { chance: 1, items: ['crest_halo', 'cryo', 'trim_boardroom', 'ion'] },
  liquidator: { chance: 1, items: ['cryo', 'crest_halo', 'trim_boardroom', 'crest_horns'] },
  synergy_collective: { chance: 1, items: ['trim_boardroom', 'crest_halo', 'cryo', 'crest_mohawk'] },
  coo_voss: { chance: 1, items: ['crest_halo', 'trim_boardroom', 'cryo', 'gilded'] },
  chairman: { chance: 1, min: 'epic', weights: { epic: 1, legendary: 1 }, items: ['crest_crown', 'trim_gilt', 'gilded', 'crest_halo', 'trim_boardroom'] },
  // Crates: PvP matches, the open world, the vendor's requisition crate.
  arena_crate: { chance: 1, items: ['trim_arena_red', 'trim_arena_blue', 'trim_veteran', 'crest_mohawk', 'ion'] },
  zone_crate: { chance: 1, items: ['trim_moss', 'trim_dockside', 'trim_coolant', 'crest_horns', 'ion'] },
  vendor_crate: { chance: 1, items: ['trim_arena_red', 'trim_arena_blue', 'trim_moss', 'trim_dockside', 'trim_coolant', 'crest_mohawk', 'crest_horns', 'ion'] },
};

// Rolls one drop from a table, or null. rng() returns [0, 1).
// owned: ids the contractor already has. Duplicate protection: once the rarity is rolled, an item of that rarity
// they do not own is picked if the table has one, so a drop is only a duplicate when that rarity is complete.
// A table can set its own rarity weights (weights) on top of RARITY_WEIGHT.
export function rollLoot(tableId, rng, owned = []) {
  const t = LOOT_TABLES[tableId];
  if (!t || rng() >= t.chance) return null;
  const floor = t.min ? RARITIES.indexOf(t.min) : 0;
  const byRarity = {};
  for (const id of t.items) {
    const it = lootItem(id);
    if (!it || RARITIES.indexOf(it.rarity) < floor) continue;
    (byRarity[it.rarity] = byRarity[it.rarity] || []).push(id);
  }
  const present = RARITIES.filter((r) => byRarity[r]);
  if (!present.length) return null;
  const weight = (r) => (t.weights && t.weights[r] !== undefined ? t.weights[r] : RARITY_WEIGHT[r]);
  const total = present.reduce((n, r) => n + weight(r), 0);
  let pick = rng() * total;
  let rarity = present[present.length - 1];
  for (const r of present) { pick -= weight(r); if (pick < 0) { rarity = r; break; } }
  const fresh = byRarity[rarity].filter((id) => !owned.includes(id));
  const pool = fresh.length ? fresh : byRarity[rarity];
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Where each loot item can drop, for the collection list.
export function lootSources(id) {
  return Object.entries(LOOT_TABLES).filter(([, t]) => t.items.includes(id)).map(([k]) => k);
}

// Contractor rank: XP needed to go from rank r to r + 1 grows by 150 a rank. Rank 30 is the cap.
export const MAX_RANK = 30;
export const xpToNext = (rank) => 400 + (rank - 1) * 150;
export function rankFor(xp) {
  let rank = 1, left = Math.max(0, xp || 0);
  while (rank < MAX_RANK && left >= xpToNext(rank)) { left -= xpToNext(rank); rank += 1; }
  return { rank, into: left, next: rank < MAX_RANK ? xpToNext(rank) : 0 };
}

// What each rank grants on reaching it.
export const RANK_REWARDS = {
  2: { scrip: 100 }, 3: { item: 'trim_veteran' }, 4: { scrip: 150 }, 5: { item: 'crest_horns' },
  6: { scrip: 200 }, 8: { item: 'ion' }, 10: { scrip: 400 }, 12: { item: 'crest_mohawk' },
  15: { scrip: 600 }, 20: { item: 'cryo' }, 25: { scrip: 1000 }, 30: { item: 'trim_gilt' },
};

// XP and scrip for each kind of result. Loot is rolled separately from LOOT_TABLES.
export const REWARDS = {
  // PvP pays by the match's length (per minute, plus one minute for the queue), so short and long modes earn
  // at the same rate; a win adds a share on top.
  pvp_match: { xp: 40, scrip: 7, perMinute: true },
  pvp_win: { share: 0.3 },
  pvp_kill: { xp: 5 }, // per kill, up to 15 kills
  dungeon_boss: { xp: 100, scrip: 15 },
  raid_boss: { xp: 470, scrip: 65 },
  dungeon_clear: { xp: 250, scrip: 55 },
  raid_clear: { xp: 1400, scrip: 250 },
  race_win: { xp: 250, scrip: 55 },
  contract: { xp: 85, scrip: 12 },
};

// Crates handed out with a result: which loot table and the chance of getting one.
export const CRATES = {
  pvp_win: { table: 'arena_crate', chance: 0.5 },
  pvp_loss: { table: 'arena_crate', chance: 0.2 },
  race_win: { table: 'arena_crate', chance: 0.5 },
  contract: { table: 'zone_crate', chance: 0.1 },
};

// Builds a reward for one contractor. extra: { kills, won, minutes (PvP match length), loot: [ids] }.
export function makeReward(kind, label, extra = {}) {
  const base = REWARDS[kind] || {};
  let xp = base.xp || 0;
  let scrip = base.scrip || 0;
  if (kind === 'pvp_match') {
    const minutes = Math.min(15, Math.max(1, extra.minutes || 3)) + 1;
    xp = Math.round(xp * minutes);
    scrip = Math.round(scrip * minutes);
    if (extra.won) { xp += Math.round(xp * REWARDS.pvp_win.share); scrip += Math.round(scrip * REWARDS.pvp_win.share); }
    xp += Math.min(15, extra.kills || 0) * REWARDS.pvp_kill.xp;
  }
  return { kind, label, xp, scrip, loot: (extra.loot || []).filter(Boolean) };
}

// Applies a reward to a profile. Returns the new profile and what happened: XP, scrip, ranks reached with what
// they granted, and each drop (new, or salvaged into scrip as a duplicate).
export function applyReward(profile, reward) {
  const p = { ...profile, unlocked: [...(profile.unlocked || [])], xp: profile.xp || 0, scrip: profile.scrip || 0 };
  const before = rankFor(p.xp).rank;
  const summary = { label: reward.label, kind: reward.kind, xp: reward.xp || 0, scrip: reward.scrip || 0, items: [], ranks: [] };
  p.xp += summary.xp;
  p.scrip += summary.scrip;
  const grant = (id, via) => {
    const it = lootItem(id);
    if (!it) return;
    if (p.unlocked.includes(id)) {
      const s = SALVAGE[it.rarity];
      p.scrip += s;
      summary.items.push({ ...it, new: false, salvage: s, via });
    } else {
      p.unlocked.push(id);
      summary.items.push({ ...it, new: true, via });
    }
  };
  for (const id of reward.loot || []) grant(id, 'drop');
  const after = rankFor(p.xp).rank;
  for (let r = before + 1; r <= after; r++) {
    const rr = RANK_REWARDS[r] || {};
    if (rr.scrip) p.scrip += rr.scrip;
    if (rr.item) grant(rr.item, 'rank');
    summary.ranks.push({ rank: r, scrip: rr.scrip || 0, item: rr.item || null });
  }
  return { profile: p, summary };
}

// The Requisitions vendor: gear for scrip (some gated by rank) and a requisition crate.
export const OFFERS = {
  ...Object.fromEntries(Object.values(GEAR).map((g, i) => [g.id, { id: g.id, kind: 'gear', name: g.name, price: 300, rank: 2 + i }])),
  vendor_crate: { id: 'vendor_crate', kind: 'crate', name: 'Requisition crate', price: 150, rank: 1, table: 'vendor_crate' },
};

// Buys an offer. Returns { ok, reason, profile, summary }. A crate rolls with rng and applies like a drop.
export function buy(profile, offerId, rng = Math.random) {
  const o = OFFERS[offerId];
  if (!o) return { ok: false, reason: 'unknown offer', profile };
  const scrip = profile.scrip || 0;
  const rank = rankFor(profile.xp || 0).rank;
  if (rank < o.rank) return { ok: false, reason: `Needs rank ${o.rank}`, profile };
  if (o.kind === 'gear' && (profile.unlocked || []).includes(o.id)) return { ok: false, reason: 'Owned', profile };
  if (scrip < o.price) return { ok: false, reason: `Needs ${o.price} scrip`, profile };
  const paid = { ...profile, scrip: scrip - o.price, unlocked: [...(profile.unlocked || [])] };
  if (o.kind === 'gear') { paid.unlocked.push(o.id); return { ok: true, profile: paid, summary: null }; }
  const { profile: next, summary } = applyReward(paid, { kind: 'crate', label: o.name, xp: 0, scrip: 0, loot: [rollLoot(o.table, rng)] });
  return { ok: true, profile: next, summary };
}

// Seeds a roll from text (room, contractor, event), so a roll is reproducible and independent per contractor.
export function seedFrom(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
