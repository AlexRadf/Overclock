// Loot pacing targets (DECISIONS.md, loot tuning). Runs the pacing model (scripts/pacing-model.mjs), which plays
// fresh profiles through each activity with the real reward code and loot tables, and checks the tuned pacing
// holds: activities earn at fair rates, ranks and gear come at the intended times, and the collection finishes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, playMany, only, mixed } from '../scripts/pacing-model.mjs';

const players = 60;
const rate = {};
for (const id of Object.keys(ACTIVITIES)) rate[id] = playMany(only(id), { players, measure: 5 }).rate;
const pvpIds = ['tdm', 'koth', 'ctf', 'conquest', 'assault', 'arena'];
const pvp = pvpIds.reduce((a, id) => a + rate[id].xp, 0) / pvpIds.length;

test('pacing: every PvP mode earns XP at the same rate per hour, whatever its match length', () => {
  for (const id of pvpIds) assert.ok(Math.abs(rate[id].xp / pvp - 1) < 0.1, `${id} ${Math.round(rate[id].xp)} vs ${Math.round(pvp)}`);
});

test('pacing: harder content pays more per hour (open world < PvP < dungeons and races < raid)', () => {
  assert.ok(rate.world.xp / pvp > 0.7 && rate.world.xp / pvp < 0.9, `open world ${(rate.world.xp / pvp).toFixed(2)}`);
  for (const id of ['vault', 'coolant', 'race']) assert.ok(rate[id].xp / pvp > 1.02 && rate[id].xp / pvp < 1.2, `${id} ${(rate[id].xp / pvp).toFixed(2)}`);
  assert.ok(rate.raid.xp / pvp > 1.15 && rate.raid.xp / pvp < 1.35, `raid ${(rate.raid.xp / pvp).toFixed(2)}`);
  for (const id of Object.keys(ACTIVITIES)) assert.ok(rate[id].scrip / (rate.tdm.scrip) < 1.7, `${id} scrip ${Math.round(rate[id].scrip)}`);
});

test('pacing: a mixed player ranks up in the first run, owns all gear in 1-2 hours, rank 30 in about a day of play, and finishes the collection', () => {
  const m = playMany(mixed(), { players: 120 });
  assert.ok(m.median.rank2 <= 0.25, `rank 2 at ${m.median.rank2} h`);
  assert.ok(m.median.gear >= 0.75 && m.median.gear <= 2, `all gear at ${m.median.gear} h`);
  assert.ok(m.median.rank30 >= 15 && m.median.rank30 <= 30, `rank 30 at ${m.median.rank30} h`);
  assert.ok(m.median.common <= 4, `all commons at ${m.median.common} h`);
  assert.ok(m.median.collection !== null && m.median.collection <= 40, `collection median ${m.median.collection} h`);
  assert.ok(m.p90.collection !== null && m.p90.collection <= 75, `collection 90% ${m.p90.collection} h`);
  assert.ok(m.rate.drops >= 3 && m.rate.drops <= 7, `drops per hour ${m.rate.drops.toFixed(1)}`);
});

test('pacing: a raider gets the Chairman\'s legendaries within about ten raids', () => {
  const r = playMany(only('raid'), { players: 120 });
  const raids = (h) => h / (ACTIVITIES.raid.minutes / 60);
  assert.ok(raids(r.median.legendary) <= 6, `median ${raids(r.median.legendary).toFixed(1)} raids`);
  assert.ok(raids(r.p90.legendary) <= 10, `90% ${raids(r.p90.legendary).toFixed(1)} raids`);
});
