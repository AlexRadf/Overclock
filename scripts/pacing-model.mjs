// Loot and progression pacing model. Plays fresh profiles through each activity, and through a mixed week of
// play, using the real reward code (makeReward, applyReward, rollLoot, buy) and the real loot tables, and
// measures how fast rank, scrip and the collection come in per hour of real play.
//
// Activity lengths come from the bot playtest (playtest/report.md): match and clear times, plus a minute
// per run for the queue, loading and the results screen. Kills per player are the playtest's kills per
// match shared over 8 players. A player wins half their PvP matches and half their races.
import { createRng } from '../src/shared/rng.js';
import { INSTANCES, bossesOf } from '../src/shared/instances.js';
import { VARIANTS, COSMETICS, GEAR } from '../src/shared/unlocks.js';
import { makeReward, applyReward, rollLoot, buy, rankFor, lootItem, CRATES, OFFERS, RARITIES } from '../src/shared/progression.js';

const OVERHEAD = 1; // minutes between runs: queue, loading, results
const bosses = (id) => bossesOf(INSTANCES[id]).map((b) => b.id);
// The server's roll: a chance gate, then the table (whose own chance applies too).
const roll = (rng, table, chance = 1, owned = []) => (rng() < chance ? rollLoot(table, rng, owned) : null);

function pvp(minutes, kills) {
  return {
    minutes: minutes + OVERHEAD,
    run(rng, owned) {
      const won = rng() < 0.5;
      const k = Math.round(kills * (0.5 + rng()));
      const crate = CRATES[won ? 'pvp_win' : 'pvp_loss'];
      return [makeReward('pvp_match', 'PvP', { kills: k, won, minutes, loot: [roll(rng, crate.table, crate.chance, owned)] })];
    },
  };
}

function dungeonRun(rng, owned, id, count = 3, clear = true) {
  const out = bosses(id).slice(0, count).map((b) => makeReward('dungeon_boss', b, { loot: [roll(rng, b, 1, owned)] }));
  if (clear) out.push(makeReward('dungeon_clear', id));
  return out;
}

export const ACTIVITIES = {
  tdm: { name: 'PvP: Team Deathmatch', ...pvp(3.4, 6) },
  koth: { name: 'PvP: King of the Hill', ...pvp(6.0, 11) },
  ctf: { name: 'PvP: Capture the Flag', ...pvp(3.4, 6) },
  conquest: { name: 'PvP: Conquest (lanes)', ...pvp(10.9, 13) },
  assault: { name: 'PvP: Assault', ...pvp(8.2, 13) },
  arena: { name: 'PvP: Arena', ...pvp(3.6, 2) },
  vault: { name: 'Dungeon: Vault Chamber', minutes: 7.9 + OVERHEAD, run: (rng, owned) => dungeonRun(rng, owned, 'vault') },
  coolant: { name: 'Dungeon: Coolant Works', minutes: 8.5 + OVERHEAD, run: (rng, owned) => dungeonRun(rng, owned, 'coolant_works') },
  race: {
    name: 'Dungeon Race',
    minutes: 7.5 + OVERHEAD,
    run(rng, owned) {
      const id = rng() < 0.5 ? 'vault' : 'coolant_works';
      if (rng() >= 0.5) return dungeonRun(rng, owned, id, 2, false); // lost: two bosses down when the rival clears
      return [...dungeonRun(rng, owned, id), makeReward('race_win', 'Race', { loot: [roll(rng, CRATES.race_win.table, CRATES.race_win.chance, owned)] })];
    },
  },
  raid: {
    name: 'Raid: Helix Spire',
    minutes: 79 + 2 * OVERHEAD,
    run: (rng, owned) => [...bosses('helix_spire').map((b) => makeReward('raid_boss', b, { loot: [roll(rng, b, 1, owned)] })), makeReward('raid_clear', 'Helix Spire')],
  },
  world: {
    name: 'Open world contracts',
    minutes: 2.0, // one contract cycle (7 kills) solo, walking between the two spawns
    run: (rng, owned) => [makeReward('contract', 'Sump Yard', { loot: [roll(rng, CRATES.contract.table, CRATES.contract.chance, owned)] })],
  },
};

// A mixed player's share of play time by activity.
export const MIX = { tdm: 0.08, koth: 0.07, ctf: 0.07, conquest: 0.07, assault: 0.06, arena: 0.05, vault: 0.12, coolant: 0.12, race: 0.1, raid: 0.16, world: 0.1 };

export const LOOT_IDS = [...Object.keys(VARIANTS).filter((id) => VARIANTS[id].loot), ...Object.keys(COSMETICS).filter((id) => COSMETICS[id].rarity)];
const GEAR_IDS = Object.keys(GEAR);

// Spends scrip the way a player would: gear as soon as its rank gate and price allow, then crates.
function shop(p, rng) {
  for (const id of GEAR_IDS) {
    if (p.unlocked.includes(id)) continue;
    const r = buy(p, id, rng);
    if (r.ok) p = r.profile;
  }
  if (GEAR_IDS.every((id) => p.unlocked.includes(id))) {
    while ((p.scrip || 0) >= OFFERS.vendor_crate.price && !LOOT_IDS.every((id) => p.unlocked.includes(id))) p = buy(p, 'vendor_crate', rng).profile;
  }
  return p;
}

// One player from a fresh profile. pick(rng) chooses the next activity. Returns when each milestone was reached
// (hours of play), and totals over the first `measure` hours.
export function playOne(pick, seed, { maxHours = 200, measure = 10 } = {}) {
  const rng = createRng(seed);
  let p = { unlocked: [], xp: 0, scrip: 0 };
  let t = 0;
  const at = { rank2: null, rank5: null, rank10: null, rank20: null, rank30: null, gear: null, collection: null, common: null, rare: null, epic: null, legendary: null };
  const per = { xp: 0, scrip: 0, drops: 0, newItems: 0, minutes: 0 };
  const rarityDone = (r) => LOOT_IDS.filter((id) => lootItem(id).rarity === r).every((id) => p.unlocked.includes(id));
  while (t < maxHours * 60) {
    const act = ACTIVITIES[pick(rng)];
    const scrip0 = p.scrip, xp0 = p.xp;
    let drops = 0, fresh = 0;
    for (const reward of act.run(rng, p.unlocked)) {
      drops += reward.loot.length;
      const r = applyReward(p, reward);
      fresh += r.summary.items.filter((it) => it.new && it.via === 'drop').length;
      p = r.profile;
    }
    t += act.minutes;
    if (t <= measure * 60 || per.minutes === 0) { per.minutes += act.minutes; per.xp += p.xp - xp0; per.scrip += p.scrip - scrip0; per.drops += drops; per.newItems += fresh; }
    p = shop(p, rng);
    const h = t / 60;
    const rank = rankFor(p.xp).rank;
    for (const r of [2, 5, 10, 20, 30]) if (at[`rank${r}`] === null && rank >= r) at[`rank${r}`] = h;
    if (at.gear === null && GEAR_IDS.every((id) => p.unlocked.includes(id))) at.gear = h;
    for (const r of RARITIES) if (at[r] === null && rarityDone(r)) at[r] = h;
    if (at.collection === null && LOOT_IDS.every((id) => p.unlocked.includes(id))) at.collection = h;
    if (at.collection !== null && at.rank30 !== null) break;
  }
  const hours = per.minutes / 60;
  return { at, perHour: { xp: per.xp / hours, scrip: per.scrip / hours, drops: per.drops / hours, newItems: per.newItems / hours } };
}

const quantile = (xs, q) => {
  const v = xs.filter((x) => x !== null).sort((a, b) => a - b);
  if (v.length < xs.length * q) return null; // not reached by enough players
  return v[Math.min(v.length - 1, Math.floor(q * xs.length))];
};

// Many players. Returns medians and 90th percentiles of each milestone, and mean rates per hour.
export function playMany(pick, { players = 200, seed = 1, ...opt } = {}) {
  const runs = Array.from({ length: players }, (_, i) => playOne(pick, seed * 7919 + i, opt));
  const keys = Object.keys(runs[0].at);
  const median = Object.fromEntries(keys.map((k) => [k, quantile(runs.map((r) => r.at[k]), 0.5)]));
  const p90 = Object.fromEntries(keys.map((k) => [k, quantile(runs.map((r) => r.at[k]), 0.9)]));
  const rate = Object.fromEntries(['xp', 'scrip', 'drops', 'newItems'].map((k) => [k, runs.reduce((a, r) => a + r.perHour[k], 0) / runs.length]));
  return { median, p90, rate };
}

export const only = (id) => () => id;
export function mixed(mix = MIX) {
  // Picks by share of time: an activity's chance is its share divided by its length.
  const w = Object.entries(mix).map(([id, s]) => [id, s / ACTIVITIES[id].minutes]);
  const total = w.reduce((a, [, x]) => a + x, 0);
  return (rng) => { let r = rng() * total; for (const [id, x] of w) { r -= x; if (r < 0) return id; } return w[w.length - 1][0]; };
}
