// M7: co-op raid with chained bosses. Phases fire exactly once per attempt. A wipe resets the instance.
// Clears are recorded per team. Hazard, proc, crit and variable damage are checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps, countEvents } from './helpers.mjs';
import { RaidController, RAID_RULES } from '../src/shared/raid.js';
import { Leaderboard } from '../src/shared/leaderboard.js';
import { RaceTracker } from '../src/shared/race.js';

function raidWorld({ rules = {}, seed = 13, hp = 100000, teamName = 'Test Squad', race = null, lb = new Leaderboard() } = {}) {
  const w = makeWorld('vault', seed);
  const raid = new RaidController({ teamName, leaderboard: lb, rules: { ...RAID_RULES, ...rules }, race });
  w.addController(raid);
  const party = [];
  for (let i = 0; i < 3; i++) {
    // Party starts in melee reach of the boss (cleave range 4.5m from (0,-6)) so boss attacks can land.
    const p = w.spawnEntity({ name: `P${i}`, team: 2, kind: 'player', classId: ['juggernaut', 'medic', 'breacher'][i], x: -2 + i * 2, z: -2 });
    p.hp = p.maxHp = hp;
    p.invulnerable = false;
    party.push(p);
  }
  w.matchState = 'live';
  return { w, raid, lb, party };
}

test('phase transitions fire exactly once each (66% and 33%)', () => {
  const { w, raid, party } = raidWorld();
  for (const p of party) p.invulnerable = true;
  steps(w, 5);
  assert.equal(countEvents(w, 'phase'), 0, 'no phase at full health');
  raid.boss.hp = raid.boss.maxHp * 0.6;
  steps(w, 2);
  assert.equal(countEvents(w, 'phase', (e) => e.phase === 2), 1, 'phase 2 fired once');
  steps(w, 200);
  assert.equal(countEvents(w, 'phase', (e) => e.phase === 2), 1, 'phase 2 still fired once after 10s');
  raid.boss.hp = raid.boss.maxHp * 0.3;
  steps(w, 2);
  steps(w, 200);
  assert.equal(countEvents(w, 'phase', (e) => e.phase === 3), 1, 'phase 3 fired once');
  assert.equal(countEvents(w, 'phase'), 2, 'exactly two phase events');
});

test('the boss casts a hazard, a crit and a proc, and damage varies', () => {
  const { w, party } = raidWorld({ rules: { critChance: 0.5, procChance: 0.5, hazardInterval: 3 } });
  steps(w, 800);
  assert.ok(countEvents(w, 'hazard_warn') > 0, 'hazard warned');
  assert.ok(countEvents(w, 'hazard') > 0, 'hazard resolved');
  assert.ok(countEvents(w, 'crit') > 0, 'crit fired');
  assert.ok(countEvents(w, 'proc') > 0, 'proc fired');
  const amounts = new Set(w.log.items.filter((e) => e.type === 'hit' && e.weapon === 'cleave').map((e) => e.amount));
  assert.ok(amounts.size > 3, `cleave damage varies (${amounts.size} distinct values)`);
});

test('a wipe resets the instance: boss full, attempt increments, phases fire again once', () => {
  const { w, raid, party } = raidWorld({ hp: 800 });
  raid.boss.hp = raid.boss.maxHp * 0.5;
  steps(w, 2);
  for (const p of party) w.kill(null, p, { id: 'test', name: 'test' });
  steps(w, 2);
  assert.equal(countEvents(w, 'wipe'), 1, 'wipe recorded');
  assert.equal(raid.attempt, 2);
  assert.equal(raid.boss.hp, raid.boss.maxHp, 'boss healed to full on reset');
  assert.ok(party.every((p) => p.alive), 'party redeployed');
  for (const p of party) p.invulnerable = true;
  raid.boss.hp = raid.boss.maxHp * 0.6;
  steps(w, 2);
  assert.equal(countEvents(w, 'phase', (e) => e.phase === 2 && e.attempt === 2), 1, 'phase 2 fires once in the new attempt');
});

test('clearing every boss records a clear time for the team', () => {
  const { w, raid, lb, party } = raidWorld();
  for (const p of party) p.invulnerable = true;
  steps(w, 40);
  w.damage(party[0], raid.boss, 1e9, { id: 'test', name: 'test' });
  assert.equal(countEvents(w, 'boss_down'), 1, 'first boss down');
  assert.equal(raid.boss.bossId, 'dock_warden', 'second boss spawned');
  steps(w, 40);
  w.damage(party[0], raid.boss, 1e9, { id: 'test', name: 'test' });
  assert.equal(countEvents(w, 'raid_clear'), 1, 'raid cleared');
  assert.equal(w.matchState, 'cleared');
  const top = lb.top('raid_clear');
  assert.equal(top.length, 1);
  assert.equal(top[0].team, 'Test Squad');
  assert.ok(top[0].time > 0);
  assert.equal(top[0].members.length, 3);
});

test('the leaderboard keeps the best time per team and sorts by time', () => {
  const lb = new Leaderboard();
  lb.record({ key: 'k', team: 'A', time: 50 });
  lb.record({ key: 'k', team: 'B', time: 40 });
  lb.record({ key: 'k', team: 'A', time: 30 });
  lb.record({ key: 'k', team: 'A', time: 99 });
  const top = lb.top('k');
  assert.deepEqual(top.map((t) => [t.team, t.time]), [['A', 30], ['B', 40]]);
});

// Kills every boss in the chain, spacing the kills so each squad has a distinct clear time.
function clearAll(w, raid, party, ticksPerBoss) {
  for (const p of party) p.invulnerable = true;
  while (w.matchState === 'live') {
    steps(w, ticksPerBoss);
    w.damage(party[0], raid.boss, 1e9, { id: 'test', name: 'test' });
  }
}

test('race mode: the first squad to clear every boss wins; later squads place behind it', () => {
  let clock = 0;
  const race = new RaceTracker({ now: () => clock });
  const lb = new Leaderboard();
  const fast = raidWorld({ teamName: 'Fast Squad', race, lb });
  const slow = raidWorld({ teamName: 'Slow Squad', race, lb });
  assert.equal(fast.raid.raceRound, slow.raid.raceRound, 'both squads race in the same round');
  const wins = [];
  race.onWin((r) => wins.push(r));
  clock = 100; clearAll(fast.w, fast.raid, fast.party, 40);
  clock = 200; clearAll(slow.w, slow.raid, slow.party, 60);
  assert.equal(wins.length, 1, 'exactly one race win is announced');
  assert.equal(wins[0].team, 'Fast Squad');
  assert.equal(race.winnerOf(fast.raid.raceRound), 'Fast Squad');
  const fin = (w) => w.log.items.find((e) => e.type === 'race_finish');
  assert.equal(fin(fast.w).place, 1);
  assert.equal(fin(slow.w).place, 2);
  assert.equal(fin(slow.w).winner, 'Fast Squad');
  assert.deepEqual(lb.top('raid_clear').map((t) => t.team), ['Fast Squad', 'Slow Squad'], 'clear times are recorded per team');
  // The round is won and closed, so the next squad to queue opens a new round.
  const next = raidWorld({ teamName: 'Late Squad', race, lb });
  assert.equal(next.raid.raceRound, fast.raid.raceRound + 1);
  assert.equal(race.describe().open, true);
});
