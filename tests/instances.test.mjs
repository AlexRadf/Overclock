// Dungeons and raids: layouts (hallways, trash, arenas), the encounter engine (sealed bosses, pulls, the four
// raid boss archetypes, the final boss's platforms and split), wipes, checkpoints, the race, and fight
// lengths with bot squads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/shared/world.js';
import { MAPS } from '../src/shared/maps.js';
import { INSTANCES, DUNGEON_IDS, RAID_IDS, bossesOf } from '../src/shared/instances.js';
import { BOSSES } from '../src/shared/encounters.js';
import { InstanceRun } from '../src/shared/instance.js';
import { DungeonRace } from '../src/shared/race.js';
import { Leaderboard } from '../src/shared/leaderboard.js';
import { navFor } from '../src/shared/nav.js';
import { botClassFor } from '../src/shared/ai.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';
import { RAID_COMP } from '../src/shared/constants.js';

const COMBAT_RESPAWN = { dungeon: 15, raid: 25 };

function setup(id, { seed = 1, bots = null, lb = null, start = true } = {}) {
  const inst = INSTANCES[id];
  const map = MAPS[id];
  const w = new World({ map, rng: createRng(seed), log: new EventLog() });
  const run = new InstanceRun({ instance: inst, stages: map.wings[0].stages, team: 2, teamName: 'Test Squad', leaderboard: lb, combatRespawn: COMBAT_RESPAWN[inst.kind] });
  w.addController(run);
  const n = bots ?? inst.size;
  for (let i = 0; i < n; i++) {
    const b = w.spawnEntity({ name: `B${i}`, team: 2, kind: 'bot', classId: inst.kind === 'raid' ? RAID_COMP[i % RAID_COMP.length] : botClassFor(w, 2) });
    w.respawn(b);
  }
  if (start) run.start(w);
  return { w, run, inst, map };
}

// Steps until pred() or the time runs out. Drops the event log as it goes unless keep is set.
function until(w, pred, seconds, keep = true) {
  const end = w.time + seconds;
  while (w.time < end && !pred()) w.step();
  return pred();
}

const events = (w, type) => w.log.items.filter((e) => e.type === type);
const squad = (w) => w.players().filter((p) => p.team === 2);
const bossStage = (run, id) => run.stages.find((s) => s.bossId === id);

// Puts the squad next to a stage's boss with every stage before it cleared.
function skipTo(w, run, bossId) {
  const idx = run.stages.findIndex((s) => s.bossId === bossId);
  for (let i = 0; i < idx; i++) {
    const st = run.stages[i];
    for (const m of st.ents || []) { m.alive = false; m.hp = 0; }
    if (st.boss) { st.boss.alive = false; st.boss.hp = 0; }
  }
  run.stageIndex = idx;
  run.seal();
  const st = run.stages[idx];
  for (const [i, p] of squad(w).entries()) { p.x = st.spot.x + (i % 5 - 2) * 1.5; p.z = st.spot.z + 9 + Math.floor(i / 5); p.nav = null; }
  return st;
}

test('layouts: dungeons average three bosses with trash hallways; the raid has 8 to 13 bosses ending in the final boss', () => {
  const counts = DUNGEON_IDS.map((id) => bossesOf(INSTANCES[id]).length);
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(avg >= 2.5 && avg <= 3.5, `dungeons average ${avg} bosses`);
  for (const id of DUNGEON_IDS) {
    const stages = MAPS[id].wings[0].stages;
    assert.ok(stages.filter((s) => s.type === 'trash').length >= 3, `${id} has trash in its hallways`);
    assert.equal(stages[0].type, 'trash', `${id} opens with a hallway of trash`);
  }
  for (const id of RAID_IDS) {
    const bosses = bossesOf(INSTANCES[id]);
    assert.ok(bosses.length >= 8 && bosses.length <= 13, `${id} has ${bosses.length} bosses`);
    for (const a of ['single', 'cleave', 'adds', 'phases']) assert.ok(bosses.some((b) => b.archetype === a), `${id} has a ${a} boss`);
    assert.equal(bosses[bosses.length - 1].archetype, 'final', 'the last boss is the final boss');
    const fin = MAPS[id].wings[0].stages.at(-1);
    assert.equal(fin.platforms.length, 3, 'the final boss has three platforms');
    assert.equal(fin.bridges.length, 2, 'joined by two bridges');
    assert.ok(fin.proxyPoints && fin.proxyPoints.length === 2, 'the split platform has two proxy points');
  }
});

test('layouts: every spawn, trash pack, boss spot, section, add point and checkpoint is reachable from the entrance', () => {
  for (const map of Object.values(MAPS).filter((m) => m.wings)) {
    const nav = navFor(map);
    for (const wing of map.wings) {
      const from = map.spawns[wing.team][0];
      const pts = [];
      for (const st of wing.stages) {
        pts.push(st.checkpoint);
        for (const m of st.mobs || []) pts.push(m);
        for (const p of [st.spot, ...(st.sections || []), ...(st.addPoints || []), ...(st.proxyPoints || [])]) if (p) pts.push(p);
      }
      for (const p of pts) {
        const path = nav.path(from.x, from.z, p.x, p.z);
        assert.ok(path.length > 0, `${map.id}: (${p.x}, ${p.z}) is reachable`);
        const end = path[path.length - 1];
        assert.ok(Math.hypot(end.x - p.x, end.z - p.z) < 1.5, `${map.id}: path ends at (${p.x}, ${p.z})`);
      }
    }
  }
});

test('bosses ahead stay sealed until the stages before them are cleared', () => {
  const { w, run } = setup('vault', { start: false });
  const later = bossStage(run, 'foreman_vex').boss;
  assert.equal(later.invulnerable, true);
  assert.equal(w.damage(squad(w)[0], later, 500), 0, 'a sealed boss takes no damage');
  assert.equal(w.nearestEnemy(squad(w)[0], Infinity) === later, false, 'bots never pick a sealed boss');
  skipTo(w, run, 'foreman_vex');
  assert.equal(later.invulnerable, false, 'unsealed once it is the current stage');
});

test('a boss engages when the squad steps into its arena, not from the doorway', () => {
  const { w, run } = setup('vault', { start: false });
  const st = skipTo(w, run, 'dock_warden');
  w.matchState = 'live';
  run.started = true;
  for (const p of squad(w)) { p.x = st.checkpoint.x; p.z = st.checkpoint.z; }
  for (const p of squad(w)) p.kind = 'player'; // hold still
  w.step();
  assert.equal(run.fight, null, 'standing in the doorway does not pull');
  squad(w)[0].z = st.spot.z + 4;
  w.step();
  assert.ok(run.fight, 'stepping into the arena pulls the boss');
  assert.equal(events(w, 'boss_engage').length, 1);
});

test('add-focus bosses are shielded while their adds live, and bots kill the adds first', () => {
  const { w, run } = setup('vault', { seed: 3 });
  const st = skipTo(w, run, 'quartermaster_ilse');
  until(w, () => events(w, 'adds').length > 0, 120);
  assert.ok(events(w, 'adds').length > 0, 'adds arrive');
  w.step(); // the bots see the adds on their next think
  const boss = st.boss;
  assert.ok(boss.damageTaken < 1, 'the boss is shielded while adds live');
  const adds = run.fight.adds.slice();
  const bot = squad(w).find((p) => p.classId === 'gunner');
  assert.ok(adds.includes(w.focusFor(bot)), 'a bot focuses an add');
  assert.match(bot.intent || '', /add|Dodging/i);
  until(w, () => adds.every((a) => !a.alive), 60);
  assert.ok(adds.every((a) => !a.alive), 'the bots kill the adds');
  w.step();
  assert.equal(boss.damageTaken, 1, 'the shield drops with the last add');
});

test('multi-phase bosses leap to a new section of the arena at each phase', () => {
  const { w, run } = setup('vault', { seed: 2 });
  const st = skipTo(w, run, 'foreman_vex');
  until(w, () => !st.boss.alive, 400);
  const leaps = events(w, 'leap').filter((e) => e.boss === 'foreman_vex');
  assert.deepEqual(leaps.map((e) => e.to), ['west bay', 'east bay'], 'phase 2 in the west bay, phase 3 in the east bay');
  assert.deepEqual(events(w, 'phase').filter((e) => e.boss === 'foreman_vex').map((e) => e.phase), [2, 3]);
});

test('single-target bosses hit only the tank with their swing; cleave bosses hit everyone in reach', () => {
  const swingVictims = (id, bossId) => {
    const { w, run } = setup(id, { seed: 4 });
    const st = skipTo(w, run, bossId);
    until(w, () => run.fight && run.fight.time > 60, 120);
    const names = new Set(w.log.items.filter((e) => e.type === 'hit' && e.src === st.boss.id && (e.weapon === 'strike' || e.weapon === 'cleave')).map((e) => w.entities.get(e.dst).classId));
    return names;
  };
  assert.deepEqual([...swingVictims('helix_spire', 'lobby_sentinel')], ['juggernaut'], 'Lobby Sentinel strikes the tank only');
  const cleaved = swingVictims('helix_spire', 'compliance_officer');
  assert.ok(cleaved.has('juggernaut') && cleaved.has('breacher'), 'Compliance Officer cleaves the tank and the melee');
});

test('a mark follows its target and the marked bot carries it away from the squad', () => {
  const { w, run } = setup('coolant_works', { seed: 5 });
  skipTo(w, run, 'pump_golem');
  until(w, () => events(w, 'mark').length >= 4, 200);
  const marks = events(w, 'mark');
  assert.ok(marks.length >= 4, 'marks burst');
  const avg = marks.reduce((a, e) => a + e.hit, 0) / marks.length;
  assert.ok(avg <= 1.5, `marks catch few besides the marked bot (${avg.toFixed(2)} per burst)`);
});

test('a wipe resets only the current encounter; the squad comes back at the arena door', () => {
  const { w, run } = setup('vault', { seed: 6 });
  const st = skipTo(w, run, 'quartermaster_ilse');
  until(w, () => run.fight && run.fight.time > 5, 60);
  st.boss.hp = st.boss.maxHp * 0.5;
  for (const p of squad(w)) w.damage(null, p, 1e9);
  w.step();
  assert.equal(run.wipes, 1);
  assert.equal(st.boss.hp, st.boss.maxHp, 'boss back to full');
  assert.equal(run.fight, null, 'out of combat');
  assert.equal(bossStage(run, 'dock_warden').boss.alive, false, 'the earlier boss stays dead');
  assert.equal(run.stage, st, 'still on the same boss');
  for (const p of squad(w)) assert.ok(p.alive && Math.hypot(p.x - st.checkpoint.x, p.z - st.checkpoint.z) < 5, 'respawned at the arena door');
});

test('during a boss fight the dead stay down longer and return at the checkpoint', () => {
  const { w, run } = setup('vault', { seed: 7 });
  const st = skipTo(w, run, 'dock_warden');
  until(w, () => !!run.fight, 30);
  const victim = squad(w)[1];
  w.damage(null, victim, 1e9);
  assert.equal(victim.respawnTimer, COMBAT_RESPAWN.dungeon);
  until(w, () => victim.alive, 20);
  assert.ok(Math.hypot(victim.x - st.checkpoint.x, victim.z - st.checkpoint.z) < 5, 'back at the arena door');
});

test('final boss: each platform the raid leaves collapses, the void kills, and the raid splits to kill two proxies together', () => {
  const { w, run } = setup('helix_spire', { seed: 1 });
  const st = skipTo(w, run, 'chairman');
  const boss = st.boss;
  until(w, () => !!run.fight, 30);
  boss.hp = boss.maxHp * 0.69;
  until(w, () => events(w, 'collapse').length === 1, 5);
  const zone = w.zones.find((z) => z.big);
  assert.ok(zone && zone.state === 'warn', 'platform 1 shakes first');
  assert.equal(run.fight.checkpoint, st.platforms[1].checkpoint, 'the checkpoint moves to platform 2');
  until(w, () => zone.state === 'void', 10);
  const straggler = squad(w)[0];
  straggler.x = (zone.minX + zone.maxX) / 2; straggler.z = (zone.minZ + zone.maxZ) / 2; straggler.kind = 'player';
  until(w, () => !straggler.alive, 2);
  assert.equal(straggler.alive, false, 'the void is lethal');
  until(w, () => !boss.leap, 5);
  assert.ok(Math.hypot(boss.x - st.platforms[1].spot.x, boss.z - st.platforms[1].spot.z) < 0.1, 'the Chairman is on platform 2');
  // The split.
  boss.hp = boss.maxHp * 0.54;
  until(w, () => !!boss.split, 5);
  assert.equal(boss.invulnerable, true, 'untouchable during the split');
  const groups = squad(w).filter((p) => p.alive && p.splitGroup);
  assert.ok(groups.some((p) => p.splitGroup === 'west') && groups.some((p) => p.splitGroup === 'east'), 'two groups');
  const [a, b] = boss.split.proxies;
  // One proxy down alone stands back up after the window.
  w.damage(null, a, 1e9);
  until(w, () => a.alive, boss.split.window + 2);
  assert.equal(a.alive, true, 'a lone proxy kill is undone');
  assert.equal(events(w, 'split_revive').length, 1);
  // Both together.
  w.damage(null, a, 1e9);
  w.damage(null, b, 1e9);
  w.step();
  assert.equal(boss.split, null);
  assert.equal(boss.invulnerable, false);
  assert.ok(boss.damageTaken > 1, 'the Chairman is exposed after the split');
  boss.hp = boss.maxHp * 0.39;
  until(w, () => events(w, 'collapse').length === 2, 5);
  until(w, () => events(w, 'crack').length > 0, 40);
  assert.ok(events(w, 'crack').length > 0, 'platform 3 cracks under the raid');
});

test('bots walk around broken floor instead of through it', () => {
  const { w, run } = setup('vault', { seed: 3 });
  const st = skipTo(w, run, 'dock_warden');
  // A crack across the squad's way to the boss, wide enough that walking straight in would cross it.
  w.addZone({ minX: st.spot.x - 6, maxX: st.spot.x + 6, minZ: st.spot.z + 3, maxZ: st.spot.z + 6, state: 'void', secs: 60, dps: 300, squad: 2, label: 'Crack' });
  until(w, () => false, 20);
  const burnt = w.log.items.filter((e) => e.type === 'hit' && e.weapon === 'void');
  assert.equal(burnt.length, 0, `${burnt.length} ticks of broken-floor damage`);
  assert.ok(w.log.items.some((e) => e.type === 'hit' && e.dst === st.boss.id), 'the squad still reached and hit the boss');
});

test('boss fights roll crits and damage variance, and fire their mechanics', () => {
  const { w, run } = setup('vault', { seed: 2 });
  skipTo(w, run, 'foreman_vex');
  // Enough boss hits that a 10% crit chance shows up (no crit in 80 hits is a 1-in-4000 chance).
  const hitsOf = () => w.log.items.filter((e) => e.type === 'hit' && e.src === bossStage(run, 'foreman_vex').boss.id);
  until(w, () => hitsOf().length >= 80, 240);
  const bossHits = hitsOf();
  assert.ok(bossHits.some((h) => h.crit), `a boss hit crit (${bossHits.length} hits)`);
  assert.ok(new Set(bossHits.map((h) => Math.round(h.amount + (h.absorbed || 0)))).size > 3, 'boss damage varies');
  assert.ok(events(w, 'mech').length > 0 && events(w, 'phase').length > 0, 'mechanics and a phase change fired');
});

test('a boss telegraph still winding up when its boss dies fizzles instead of crashing the tick', () => {
  const { w, run } = setup('vault', { seed: 8 });
  const st = skipTo(w, run, 'foreman_vex');
  until(w, () => w.telegraphs.some((t) => t.owner === st.boss.id), 60);
  const before = events(w, 'hazard').length + events(w, 'slam').length;
  w.damage(squad(w)[0], st.boss, 1e9);
  assert.equal(run.cleared, true);
  assert.doesNotThrow(() => { for (let i = 0; i < 80; i++) w.step(); });
  assert.equal(events(w, 'hazard').length + events(w, 'slam').length, before, 'nothing lands after the kill');
});

test('bosses and proxies cannot be shoved or stunned', () => {
  const { w, run } = setup('vault', { seed: 1 });
  const st = skipTo(w, run, 'dock_warden');
  const boss = st.boss;
  const x = boss.x, z = boss.z;
  w.shove(boss, x + 1, z, 5);
  w.stunEnt(boss, 2);
  assert.equal(boss.x, x);
  assert.equal(boss.stun, 0);
});

test('a shove stops at a wall instead of tunnelling through it', () => {
  const { w, run } = setup('vault', { start: false });
  const st = run.stages[0];
  const m = st.ents[0];
  const hallHalf = 4;
  m.x = st.checkpoint.x - hallHalf + 1; m.z = st.mobs[0].z;
  w.shove(m, m.x + 3, m.z, 6);
  assert.ok(m.x > st.checkpoint.x - hallHalf - 0.01, `still inside the hallway (x ${m.x.toFixed(2)})`);
});

test('a bot squad clears each dungeon: every boss fight runs 1.5 to 3.5 minutes', () => {
  for (const id of DUNGEON_IDS) {
    const lb = new Leaderboard();
    const { w, run } = setup(id, { seed: 1, lb });
    until(w, () => run.cleared, 30 * 60);
    assert.ok(run.cleared, `${id} cleared`);
    assert.equal(run.bossTimes.length, 3);
    for (const b of run.bossTimes) assert.ok(b.fightTime >= 90 && b.fightTime <= 210, `${id}: ${b.name} took ${b.fightTime}s`);
    assert.equal(events(w, 'stuck').filter((e) => e.kind === 'bot').length, 0, `${id}: no bot got stuck`);
    assert.ok(lb.top(`${id}:clear`).length === 1, 'the clear goes on the leaderboard');
    assert.ok(lb.top(`${id}:${run.bossTimes[0].bossId}`).length === 1, 'and each boss kill');
  }
});

test('a bot raid clears Helix Spire: bosses about 8 minutes each, the final boss about 12', () => {
  const { w, run } = setup('helix_spire', { seed: 1 });
  until(w, () => run.cleared, 120 * 60);
  assert.ok(run.cleared, 'raid cleared');
  assert.equal(run.bossTimes.length, bossesOf(INSTANCES.helix_spire).length);
  for (const b of run.bossTimes.slice(0, -1)) assert.ok(b.fightTime >= 6.5 * 60 && b.fightTime <= 10 * 60, `${b.name} took ${(b.fightTime / 60).toFixed(1)} min`);
  const fin = run.bossTimes.at(-1);
  assert.ok(fin.fightTime >= 10 * 60 && fin.fightTime <= 14 * 60, `the Chairman took ${(fin.fightTime / 60).toFixed(1)} min`);
  for (const t of ['collapse', 'split', 'split_done', 'crack', 'adds', 'mark', 'whirl', 'leap']) assert.ok(events(w, t).length > 0, `${t} happened`);
  for (const b of Object.values(BOSSES).filter((x) => x.enrage && bossesOf(INSTANCES.helix_spire).includes(x))) {
    const t = run.bossTimes.find((r) => r.bossId === b.id);
    assert.ok(t.fightTime < b.enrage, `${b.name} dies before its enrage`);
  }
});

test('dungeon race: two bot squads in mirrored wings; the first full clear wins; squads never meet', () => {
  const map = MAPS.vault_race;
  const lb = new Leaderboard();
  const w = new World({ map, rng: createRng(1), log: new EventLog() });
  const race = new DungeonRace({ instance: INSTANCES.vault, leaderboard: lb, squads: map.wings.map((wg, i) => ({ team: wg.team, teamName: i ? 'Blue Crew' : 'Red Crew', stages: wg.stages })) });
  w.addController(race);
  for (const team of [2, 3]) for (let i = 0; i < 4; i++) { const b = w.spawnEntity({ name: `T${team}-${i}`, team, kind: 'bot', classId: botClassFor(w, team) }); w.respawn(b); }
  assert.equal(w.matchState, 'waiting');
  race.arm();
  until(w, () => w.matchState === 'ended', 40 * 60);
  const d = race.describe();
  assert.equal(d.state, 'won');
  assert.ok(['Red Crew', 'Blue Crew'].includes(d.winner));
  assert.equal(events(w, 'race_won').length, 1);
  const loser = race.raids.find((r) => r.teamName !== d.winner);
  assert.equal(loser.cleared, false, 'the other squad had not finished');
  const pairs = w.log.items.filter((e) => e.type === 'hit').map((e) => [w.entities.get(e.src), w.entities.get(e.dst)]).filter(([s, t]) => s && t);
  assert.ok(!pairs.some(([s, t]) => s.team >= 2 && t.team >= 2 && s.team !== t.team), 'squads never hit each other');
  assert.ok(!pairs.some(([s, t]) => s.squad != null && t.team >= 2 && s.squad !== t.team), 'monsters only fight their own wing\'s squad');
  assert.equal(lb.top('vault:clear')[0].team, d.winner, 'the winning clear goes on the leaderboard');
});

test('two runs of the same dungeon do not share state', () => {
  const a = setup('vault', { seed: 1 });
  const b = setup('vault', { seed: 2 });
  assert.notEqual(a.run.stages[0].ents[0], b.run.stages[0].ents[0], 'each run has its own monsters');
  for (const m of b.run.stages[0].ents) b.w.damage(null, m, 1e9);
  b.w.step();
  assert.equal(b.run.stageIndex, 1, 'the second run moved on');
  assert.ok(a.run.stages[0].ents.every((m) => m.alive), 'the first run\'s hallway is untouched');
});

test('the event log can be capped (server rooms keep only recent events)', () => {
  const log = new EventLog({ cap: 100 });
  for (let i = 0; i < 1000; i++) log.add('x', i);
  assert.ok(log.items.length <= 125 && log.items.length >= 100);
  assert.equal(log.items.at(-1).t, 999);
});
