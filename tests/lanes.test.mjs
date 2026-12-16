// Conquest as a lane war: minion waves, turrets, cores, the push reward and the bots' turret sense.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps, countEvents } from './helpers.mjs';
import { ModeController } from '../src/shared/modes.js';
import { LANE_RULES, WAVE } from '../src/shared/lanes.js';

function setup(seed = 3) {
  const w = makeWorld('lanes', seed);
  const m = w.addController(new ModeController('conquest'));
  return { w, m, L: m.lanes };
}
const minions = (w, team) => [...w.entities.values()].filter((e) => e.kind === 'minion' && e.alive && (team === undefined || e.team === team));
const contractor = (w, team, x, z, classId = 'gunner') => { const e = w.spawnEntity({ name: `C${team}`, team, kind: 'bot', classId }); e.x = x; e.z = z; return e; };

test('the lanes map has a turret per lane per side and a core per base, cores shielded', () => {
  const { w, L } = setup();
  assert.equal(L.turrets.length, 6);
  for (const t of [0, 1]) {
    assert.deepEqual(L.turrets.filter((x) => x.team === t).map((x) => x.lane).sort(), ['bot', 'mid', 'top']);
    assert.equal(L.cores[t].invulnerable, true);
    w.damage(null, L.cores[t], 99999);
    assert.equal(L.cores[t].alive, true, 'a shielded core takes no damage');
  }
});

test('waves spawn on time down all three lanes and march toward the enemy', () => {
  const { w } = setup();
  steps(w, Math.ceil(LANE_RULES.firstWave * 20) + 1);
  assert.equal(minions(w, 0).length, 3 * WAVE.length);
  assert.equal(minions(w, 1).length, 3 * WAVE.length);
  const mid0 = minions(w, 0).filter((e) => e.lane === 'mid');
  const x0 = mid0.map((e) => e.x);
  steps(w, 100); // 5 s
  mid0.forEach((e, i) => assert.ok(e.x > x0[i] + 10, `team 0 mid minion moved east (${x0[i].toFixed(1)} -> ${e.x.toFixed(1)})`));
  assert.equal(countEvents(w, 'wave'), 1);
});

test('waves meet and fight; a minion last hit scores but is no kill and stays out of the killfeed', () => {
  const { w } = setup();
  const g = contractor(w, 0, 0, 0);
  steps(w, 20 * 30);
  assert.ok(countEvents(w, 'kill', (e) => e.victimKind === 'minion') > 0, 'minions died fighting each other');
  const m = minions(w, 1)[0] || [...w.entities.values()].find((e) => e.kind === 'minion' && e.team === 1);
  const feed = w.killFeed.length, score = g.score, kills = g.kills;
  m.alive = true; m.hp = 1;
  w.damage(g, m, 50);
  assert.equal(m.alive, false);
  assert.equal(g.kills, kills, 'no kill credit');
  assert.equal(g.score, score + 10, 'a last hit is worth 10');
  assert.equal(w.killFeed.length, feed, 'not in the killfeed');
});

test('dead minions are cleared from the world', () => {
  const { w } = setup();
  steps(w, Math.ceil(LANE_RULES.firstWave * 20) + 1);
  const m = minions(w, 0)[0];
  w.damage(null, m, 9999);
  steps(w, 40);
  assert.equal(w.entities.has(m.id), false);
});

test('a turret shoots minions first, but turns on a contractor who hits one of its team near it', () => {
  const { w, L } = setup();
  const tur = L.turrets.find((t) => t.team === 0 && t.lane === 'mid');
  steps(w, 1);
  const enemyMinion = w.spawnEntity({ name: 'm', team: 1, kind: 'minion', x: tur.x + 4, z: 0.5, hp: 450, radius: 0.45, speed: 0 });
  Object.assign(enemyMinion, { minion: 'lancer', lane: 'mid', wp: 1, slot: 0, attack: 0, attackRange: 1, attackInterval: 1, attackCd: 0, noCredit: true, quiet: true });
  const diver = contractor(w, 1, tur.x + 5, -1);
  const ally = contractor(w, 0, tur.x + 3, -1);
  w.step();
  assert.equal(tur.target, enemyMinion.id, 'the minion is the first target');
  w.damage(diver, ally, 10);
  w.step();
  assert.equal(tur.target, diver.id, 'the turret switched to the diver');
  const hp = diver.hp;
  steps(w, 25);
  assert.ok(diver.hp < hp, 'and shot him');
});

test('a fallen turret exposes its core and empowers the enemy waves in that lane; the core falling ends the match', () => {
  const { w, m, L } = setup();
  const g = contractor(w, 1, 0, 0);
  w.step();
  const top = L.turrets.find((t) => t.team === 0 && t.lane === 'top');
  w.damage(g, top, 99999);
  assert.equal(top.alive, false);
  assert.equal(countEvents(w, 'structure_down'), 1);
  assert.equal(countEvents(w, 'core_exposed'), 1);
  assert.equal(L.cores[0].invulnerable, false);
  assert.equal(m.teamScore[1], 1);
  assert.equal(g.score, 150);
  steps(w, Math.ceil(LANE_RULES.firstWave * 20) + 1);
  const topWave = minions(w, 1).filter((e) => e.lane === 'top');
  assert.equal(topWave.length, WAVE.length + LANE_RULES.empowered.extra, 'an extra lancer in the broken lane');
  assert.ok(topWave.every((e) => e.empowered), 'all empowered');
  assert.ok(minions(w, 1).filter((e) => e.lane === 'mid').every((e) => !e.empowered), 'other lanes are not');
  w.damage(g, L.cores[0], 99999);
  assert.equal(w.matchState, 'ended');
  assert.equal(w.winner, 1);
});

test('respawn time grows with the match and caps', () => {
  const { L } = setup();
  assert.equal(L.respawnTime(), LANE_RULES.respawnBase);
  L.matchTime = 300;
  assert.equal(L.respawnTime(), LANE_RULES.respawnBase + 5);
  L.matchTime = 3600;
  assert.equal(L.respawnTime(), LANE_RULES.respawnCap);
});

test('bots do not chase a contractor under an enemy turret that no minion is tanking', () => {
  const { w, L } = setup();
  const tur = L.turrets.find((t) => t.team === 1 && t.lane === 'mid');
  const bot = contractor(w, 0, tur.x - 14, 0);
  const hiding = contractor(w, 1, tur.x - 3, 0);
  assert.equal(w.targetFor(bot, 30), null, 'no safe target');
  const m = w.spawnEntity({ name: 'm', team: 0, kind: 'minion', x: tur.x - 5, z: 1, hp: 450, radius: 0.45, speed: 0 });
  Object.assign(m, { minion: 'lancer', lane: 'mid', wp: 1, slot: 0 });
  assert.equal(w.targetFor(bot, 30), hiding, 'with a minion soaking the turret, the hiding contractor is fair game');
});

test('at the time limit, more structures destroyed wins, then structure health', () => {
  const { w, m, L } = setup();
  L.cores[1].hp -= 500;
  m.matchTime = m.def.timeLimit;
  w.step();
  assert.equal(w.matchState, 'ended');
  assert.equal(w.winner, 0, 'team 0 kept more structure health');
});
