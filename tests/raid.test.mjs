// M7: co-op raid with chained bosses. Phases fire exactly once per attempt. A wipe resets the instance.
// Clears are recorded per team. Hazard, proc, crit and variable damage are checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps, countEvents } from './helpers.mjs';
import { RaidController, RAID_RULES } from '../src/shared/raid.js';
import { Leaderboard } from '../src/shared/leaderboard.js';
import { DungeonRace } from '../src/shared/race.js';
import { MAPS } from '../src/shared/maps.js';
import { botClassFor } from '../src/shared/ai.js';
import { World } from '../src/shared/world.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';

function raidWorld({ rules = {}, seed = 13, hp = 100000, teamName = 'Test Squad', lb = new Leaderboard() } = {}) {
  const w = makeWorld('vault', seed);
  const raid = new RaidController({ teamName, leaderboard: lb, rules: { ...RAID_RULES, ...rules } });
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

test('a slam or coolant spill still winding up when the last boss dies fizzles instead of crashing the tick', () => {
  const { w, raid, party } = raidWorld();
  for (const p of party) p.invulnerable = true;
  steps(w, 40);
  w.damage(party[0], raid.boss, 1e9, { id: 'test', name: 'test' });
  steps(w, 40);
  const boss = raid.boss;
  raid.hazard(w, boss);
  boss.phase = 3; boss.attacks = 2; raid.attack(w, boss, raid.bossDef);
  assert.ok(w.telegraphs.some((t) => t.owner === boss.id), 'a telegraph is winding up');
  w.damage(party[0], boss, 1e9, { id: 'test', name: 'test' });
  assert.equal(w.matchState, 'cleared');
  const hazards = countEvents(w, 'hazard');
  assert.doesNotThrow(() => steps(w, 60));
  assert.equal(countEvents(w, 'hazard'), hazards, 'the dead boss\'s spill does not land');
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

function botWorld(mapId, seed) {
  return new World({ map: MAPS[mapId], rng: createRng(seed), log: new EventLog() });
}

function addBots(w, team, n) {
  for (let i = 0; i < n; i++) {
    const b = w.spawnEntity({ name: `Bot-${team}-${i}`, team, kind: 'bot', classId: botClassFor(w, team) });
    w.respawn(b);
  }
}

test('bosses target bots: a squad of four bots clears the whole chain on its own', () => {
  for (const seed of [1, 2, 3]) {
    const w = botWorld('vault', seed);
    const raid = new RaidController({ team: 2, teamName: 'Bot Squad' });
    w.addController(raid);
    addBots(w, 2, 4);
    raid.start(w);
    for (let i = 0; i < 20 * 300 && w.matchState === 'live'; i++) w.step();
    assert.equal(w.matchState, 'cleared', `seed ${seed}: bot squad cleared`);
    const log = w.log.items;
    assert.ok(log.some((e) => e.type === 'hit' && e.weapon === 'cleave' && w.entities.get(e.dst)?.kind === 'bot'), 'the boss hits bots');
    assert.equal(log.filter((e) => e.type === 'phase' && e.attempt === raid.attempt).length >= 2, true, 'phases fire against bots');
    assert.ok(raid.clearTime < 240, `seed ${seed}: clear in under four minutes (${raid.clearTime.toFixed(0)}s)`);
    const d = raid.describe(w);
    assert.equal(d.bots, 4);
    assert.equal(d.bossesDown, 2);
  }
});

test('bosses cannot be shoved or stunned, so they stay put on their spot', () => {
  const w = botWorld('vault', 6);
  const raid = new RaidController({ team: 2 });
  w.addController(raid);
  const jug = w.spawnEntity({ name: 'J', team: 2, kind: 'player', classId: 'juggernaut', x: 0, z: -3 });
  const { x, z } = raid.boss;
  w.shove(raid.boss, jug.x, jug.z, 4);
  w.stunEnt(raid.boss, 2);
  assert.deepEqual([raid.boss.x, raid.boss.z], [x, z], 'not moved');
  assert.equal(raid.boss.stun, 0, 'not stunned');
  const mob = w.spawnEntity({ name: 'm', team: -1, kind: 'mob', archetype: 'grunt', x: 5, z: 5 });
  w.shove(mob, 5, 3, 2);
  assert.ok(mob.z > 5, 'ordinary enemies are still shoved');
});

test('ranged and healer bots stay out of the boss cleave', () => {
  let cleaved = 0;
  for (const seed of [1, 2, 3]) {
    const w = botWorld('vault', seed);
    const raid = new RaidController({ team: 2 });
    w.addController(raid);
    addBots(w, 2, 4);
    raid.start(w);
    for (let i = 0; i < 20 * 300 && !raid.cleared; i++) w.step();
    cleaved += w.log.items.filter((e) => e.type === 'hit' && e.weapon === 'cleave' && ['medic', 'gunner'].includes(w.entities.get(e.dst)?.classId)).length;
  }
  assert.ok(cleaved <= 2, `ranged bots cleaved ${cleaved} times over three runs`);
});

test('a squad of dead bots is a wipe', () => {
  const w = botWorld('vault', 4);
  const raid = new RaidController({ team: 2 });
  w.addController(raid);
  addBots(w, 2, 3);
  w.step();
  for (const b of w.players()) w.kill(null, b, { id: 'test', name: 'test' });
  w.step();
  assert.equal(raid.wipes, 1);
  assert.ok(w.players().every((b) => b.alive), 'bots redeployed');
});

test('bots step out of boss telegraphs', () => {
  const w = botWorld('vault', 5);
  const raid = new RaidController({ team: 2, rules: { ...RAID_RULES } });
  w.addController(raid);
  addBots(w, 2, 4);
  raid.start(w);
  for (let i = 0; i < 20 * 60; i++) w.step();
  const spills = w.log.items.filter((e) => e.type === 'hazard');
  assert.ok(spills.length >= 3, 'several coolant spills resolved');
  const hit = spills.reduce((a, e) => a + e.hit, 0);
  assert.ok(hit <= 1, `bots dodge coolant spills (${hit} hits over ${spills.length} spills)`);
});

test('dungeon race: two bot squads in one instance; the first full clear wins and ends the match', () => {
  const winners = new Set();
  for (const seed of [1, 2]) {
    const w = botWorld('vault_race', seed);
    const map = MAPS.vault_race;
    const lb = new Leaderboard();
    const race = new DungeonRace({ leaderboard: lb, squads: [{ team: 2, teamName: 'Red Crew', bossAt: map.bosses[2] }, { team: 3, teamName: 'Blue Crew', bossAt: map.bosses[3] }] });
    w.addController(race);
    addBots(w, 2, 4);
    addBots(w, 3, 4);
    assert.equal(w.matchState, 'waiting');
    race.arm();
    for (let i = 0; i < 20 * 4; i++) w.step();
    assert.equal(w.matchState, 'waiting', 'still counting down');
    assert.ok(w.players().every((b) => Math.hypot(b.x - map.spawns[b.team][0].x, b.z - map.spawns[b.team][0].z) < 15), 'bots hold at their spawn during the countdown');
    for (let i = 0; i < 20 * 300 && w.matchState !== 'ended'; i++) w.step();
    const d = race.describe();
    assert.equal(w.matchState, 'ended');
    assert.equal(d.state, 'won');
    assert.ok(['Red Crew', 'Blue Crew'].includes(d.winner));
    assert.equal(w.snapshot().winnerName, d.winner, 'the snapshot names the winning squad');
    const won = w.log.items.filter((e) => e.type === 'race_won');
    assert.equal(won.length, 1, 'exactly one race win');
    const loser = race.raids.find((r) => r.teamName !== d.winner);
    assert.equal(loser.cleared, false, 'the other squad had not finished');
    assert.ok(!w.log.items.some((e) => e.type === 'hit' && w.entities.get(e.src)?.team >= 2 && w.entities.get(e.dst)?.team >= 2), 'squads never hit each other');
    assert.equal(lb.top('raid_clear')[0].team, d.winner, 'the winning clear goes on the leaderboard');
    winners.add(d.winner);
  }
  assert.ok(winners.size >= 1);
});
