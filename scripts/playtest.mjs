// Gameplay playtest. Plays every mode headless with bots across several seeds, reads the event logs and
// reports how the game actually plays: match pacing, team and class balance, which abilities bots use,
// stuck bots and mobs, dungeon and raid clears, boss fight lengths against their targets, wipes and what kills
// the squad, how often bots stand in avoidable mechanics, race fairness, and the open world.
// Findings are graded (bug, balance, pacing, ai, note). Each run is appended to playtest/history.jsonl and
// the report compares it with the previous run, so you can see where things are going.
//
//   npm run playtest                 # 4 seeds per mode
//   npm run playtest -- --seeds 8    # more seeds, steadier numbers
//   npm run playtest -- --quick      # 2 seeds, for a fast look
//   npm run playtest -- --no-history # do not append to the history
import { mkdirSync, writeFileSync, appendFileSync, readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { World } from '../src/shared/world.js';
import { MAPS } from '../src/shared/maps.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';
import { ModeController, MODES, arenaComp } from '../src/shared/modes.js';
import { InstanceRun } from '../src/shared/instance.js';
import { INSTANCES, DUNGEON_IDS, RAID_IDS } from '../src/shared/instances.js';
import { BOSSES } from '../src/shared/encounters.js';
import { DungeonRace } from '../src/shared/race.js';
import { ZoneContracts } from '../src/shared/contracts.js';
import { CLASSES, CLASS_IDS } from '../src/shared/classes.js';
import { botClassFor } from '../src/shared/ai.js';
import { TICK_DT, RAID_COMP, DUNGEON_COMBAT_RESPAWN, RAID_COMBAT_RESPAWN } from '../src/shared/constants.js';
import { TEAM_NAMES as TEAMS } from '../src/shared/teams.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'playtest');
const args = process.argv.slice(2);
const SEEDS = args.includes('--quick') ? 2 : Number(args[args.indexOf('--seeds') + 1]) || 4;
const HISTORY = !args.includes('--no-history');
const LABEL = args.includes('--label') ? args[args.indexOf('--label') + 1] : null;

// ---------- Scenarios ----------
function world(mapId, seed) {
  return new World({ map: MAPS[mapId], rng: createRng(seed), log: new EventLog() });
}

function addBots(w, team, n, prefix = 'Bot') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const b = w.spawnEntity({ name: `${prefix}-${team}-${i}`, team, kind: 'bot', classId: botClassFor(w, team) });
    w.respawn(b);
    out.push(b);
  }
  return out;
}

function run_(w, maxSeconds, done) {
  const ticks = Math.round(maxSeconds / TICK_DT);
  for (let i = 0; i < ticks && !done(); i++) w.step(TICK_DT);
  return w;
}

function pvp(mode, seed) {
  const w = world(MODES[mode].map || 'arena', seed);
  const ctl = w.addController(new ModeController(mode));
  const slots = MODES[mode].slots || 8;
  // Arena: a mirrored composition, as the server fields it.
  const comp = mode === 'arena' ? arenaComp(createRng(seed * 31), slots / 2) : null;
  for (let i = 0; i < slots; i++) {
    if (!comp) { addBots(w, i % 2, 1, `Bot${i}`); continue; }
    const b = w.spawnEntity({ name: `Bot${i}-${i % 2}`, team: i % 2, kind: 'bot', classId: comp[Math.floor(i / 2)] });
    w.respawn(b);
  }
  run_(w, MODES[mode].timeLimit + 5, () => w.matchState === 'ended');
  return { w, ctl };
}

// One squad of bots through an instance (a dungeon or the raid), from the entrance to the last boss.
function instanceRun(id, seed, maxMinutes) {
  const inst = INSTANCES[id];
  const map = MAPS[id];
  const w = world(id, seed);
  const raid = inst.kind === 'raid';
  const run = w.addController(new InstanceRun({ instance: inst, stages: map.wings[0].stages, team: 2, teamName: 'Squad', combatRespawn: raid ? RAID_COMBAT_RESPAWN : DUNGEON_COMBAT_RESPAWN }));
  for (let i = 0; i < inst.size; i++) {
    const b = w.spawnEntity({ name: `Bot-2-${i}`, team: 2, kind: 'bot', classId: raid ? RAID_COMP[i % RAID_COMP.length] : botClassFor(w, 2) });
    w.respawn(b);
  }
  run.start(w);
  run_(w, maxMinutes * 60, () => run.cleared);
  return { w, run };
}

function race(seed) {
  const id = 'vault';
  const map = MAPS[`${id}_race`];
  const w = world(`${id}_race`, seed);
  const r = w.addController(new DungeonRace({ instance: INSTANCES[id], countdown: 0.1, combatRespawn: DUNGEON_COMBAT_RESPAWN,
    squads: map.wings.map((wg, i) => ({ team: wg.team, teamName: i ? 'East wing' : 'West wing', stages: wg.stages })) }));
  for (const wg of map.wings) addBots(w, wg.team, INSTANCES[id].size);
  r.arm();
  run_(w, 40 * 60, () => w.matchState === 'ended');
  return { w, race: r };
}

function openWorld(seed, seconds = 240) {
  const w = world('sump_yard', seed);
  const zone = w.addController(new ZoneContracts({ zoneName: 'Sump Yard' }));
  for (const s of MAPS.sump_yard.mobSpawns) {
    for (let i = 0; i < s.count; i++) {
      const a = (i / s.count) * Math.PI * 2;
      w.spawnEntity({ name: s.archetype, team: -1, kind: 'mob', archetype: s.archetype, x: s.x + Math.cos(a) * 2.5, z: s.z + Math.sin(a) * 2.5 });
    }
  }
  addBots(w, 2, 3);
  run_(w, seconds, () => false);
  return { w, zone };
}

// ---------- Event-log analysis ----------
function analyse(w) {
  const ents = w.entities;
  const who = (id) => ents.get(id) || null;
  const ev = w.log.items;
  const byType = (t) => ev.filter((e) => e.type === t);
  const perClass = {};
  const cls = (e) => {
    if (!e || !e.classId) return null;
    perClass[e.classId] = perClass[e.classId] || { dmg: 0, taken: 0, heal: 0, kills: 0, deaths: 0, casts: {}, n: 0 };
    return perClass[e.classId];
  };
  for (const e of ents.values()) { const c = cls(e); if (c) c.n++; }
  for (const h of byType('hit')) {
    const c = cls(who(h.src)); if (c) c.dmg += h.amount + (h.absorbed || 0);
    const v = cls(who(h.dst)); if (v) v.taken += h.amount + (h.absorbed || 0);
  }
  for (const h of byType('heal')) { const c = cls(who(h.src)); if (c) c.heal += h.amount; }
  for (const k of byType('kill')) {
    const a = cls(who(k.killer)); const v = cls(who(k.victim));
    if (a && k.killer !== k.victim) a.kills++;
    if (v) v.deaths++;
  }
  for (const c of byType('cast')) { const p = cls(who(c.src)); if (p) p.casts[c.ability] = (p.casts[c.ability] || 0) + 1; }
  const stuck = byType('stuck').map((s) => ({ ...s, t: s.t }));
  return { ev, byType, perClass, stuck };
}

function mergeClass(into, from) {
  for (const [id, c] of Object.entries(from)) {
    const t = (into[id] = into[id] || { dmg: 0, taken: 0, heal: 0, kills: 0, deaths: 0, casts: {}, n: 0 });
    t.dmg += c.dmg; t.taken += c.taken; t.heal += c.heal; t.kills += c.kills; t.deaths += c.deaths; t.n += c.n;
    for (const [a, n] of Object.entries(c.casts)) t.casts[a] = (t.casts[a] || 0) + n;
  }
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r1 = (x) => Math.round(x * 10) / 10;
const pct = (x) => `${Math.round(x * 100)}%`;
const findings = [];
const find = (grade, area, text) => findings.push({ grade, area, text });
const stuckAll = [];

// Every ability a class has, so the report can name the ones bots never use.
function abilityIds(classId) {
  return Object.values(CLASSES[classId].abilities).map((a) => a.id);
}

function classFindings(area, perClass, { damage = true } = {}) {
  for (const id of CLASS_IDS) {
    const c = perClass[id];
    if (!c) continue;
    const unused = abilityIds(id).filter((a) => !c.casts[a]);
    const mobility = CLASSES[id].abilities.Q ? CLASSES[id].abilities.Q.id : null;
    const core = unused.filter((a) => a !== mobility);
    if (core.length) find('ai', area, `${CLASSES[id].name} bots never used: ${core.join(', ')}.`);
    else if (unused.length) find('note', area, `${CLASSES[id].name} bots never needed their mobility (${mobility}).`);
  }
  // Deaths: one class dying far more than the rest is a balance or bot-behaviour problem.
  const present = CLASS_IDS.filter((id) => perClass[id]);
  const dpb = present.map((id) => perClass[id].deaths / perClass[id].n);
  const davg = mean(dpb);
  present.forEach((id, i) => { if (davg > 0.5 && dpb[i] > davg * 1.6) find('balance', area, `${CLASSES[id].name} bots die ${r1(dpb[i] / davg)}x as often as the average class.`); });
  if (!damage) return;
  // Damage is compared between damage dealers only: tanks and healers are expected to deal less.
  const dealers = CLASS_IDS.filter((id) => perClass[id] && !['Healer', 'Tank'].includes(CLASSES[id].role));
  const per = dealers.map((id) => perClass[id].dmg / Math.max(1, perClass[id].n));
  const avg = mean(per);
  dealers.forEach((id, i) => {
    if (per[i] > avg * 1.8) find('balance', area, `${CLASSES[id].name} deals ${r1(per[i] / avg)}x the average damage per bot.`);
    if (per[i] < avg * 0.45) find('balance', area, `${CLASSES[id].name} deals only ${r1(per[i] / avg)}x the average damage per bot.`);
  });
}

// ---------- PvP ----------
const summary = { at: new Date().toISOString(), seeds: SEEDS, commit: gitCommit(), label: LABEL, pvp: {}, instances: {}, race: {}, world: {} };
const sections = [];
const pvpClass = {};

for (const mode of Object.keys(MODES)) {
  const rows = [];
  const modeClass = {};
  for (let s = 1; s <= SEEDS; s++) {
    const { w, ctl } = pvp(mode, s);
    const a = analyse(w);
    mergeClass(modeClass, a.perClass);
    stuckAll.push(...a.stuck.map((x) => ({ ...x, where: `${MODES[mode].name} seed ${s}` })));
    const timeout = ctl.matchTime >= MODES[mode].timeLimit - 0.01;
    rows.push({
      seed: s, winner: w.winner, time: ctl.matchTime, timeout, score: { ...ctl.teamScore },
      kills: a.byType('kill').filter((k) => k.victimKind === 'player' || k.victimKind === 'bot').length, captures: a.byType('capture').length, returns: a.byType('flag_return').length,
      stuck: a.stuck.length, firstKill: (a.byType('kill')[0] || {}).t ?? null,
      rounds: a.byType('round_end').length, timeRounds: a.byType('round_end').filter((e) => e.reason === 'time').length,
    });
  }
  mergeClass(pvpClass, modeClass);
  const wins0 = rows.filter((r) => r.winner === 0).length;
  const timeouts = rows.filter((r) => r.timeout).length;
  const name = MODES[mode].name;
  summary.pvp[mode] = { avgTime: r1(mean(rows.map((r) => r.time))), team0WinRate: wins0 / rows.length, timeoutRate: timeouts / rows.length, stuck: rows.reduce((a, r) => a + r.stuck, 0), kills: r1(mean(rows.map((r) => r.kills))) };
  if (timeouts / rows.length > 0.5) find('pacing', name, `${timeouts}/${rows.length} matches ran to the ${MODES[mode].timeLimit / 60}-minute time limit instead of reaching the score limit.`);
  if (lopsided(wins0, rows.length)) find('balance', name, `${TEAMS[0]} won ${wins0}/${rows.length}: one side is favoured (spawns or map).`);
  const avgTime = mean(rows.map((r) => r.time));
  if (avgTime < 90) find('pacing', name, `Matches average ${r1(avgTime)}s, which is very short.`);
  if (mode === 'ctf' && rows.every((r) => r.returns === 0)) find('ai', name, 'No dropped flag was ever returned.');
  const dry = rows.filter((r) => mode === 'ctf' ? r.captures === 0 : false);
  if (dry.length) find('ai', name, `${dry.length} match(es) had no capture at all (seeds ${dry.map((r) => r.seed).join(', ')}).`);
  if (timeouts && timeouts / rows.length <= 0.5) find('note', name, `${timeouts}/${rows.length} matches ran to the time limit (seeds ${rows.filter((r) => r.timeout).map((r) => r.seed).join(', ')}).`);
  const extra = mode === 'ctf' ? 'Captures / returns' : mode === 'arena' ? 'Rounds (by time)' : null;
  const extraCell = (r) => (mode === 'ctf' ? `${r.captures} / ${r.returns} | ` : mode === 'arena' ? `${r.rounds} (${r.timeRounds}) | ` : '');
  sections.push(`### ${name}\n\n| Seed | Winner | Length | Score | Kills | ${extra ? `${extra} | ` : ''}Stuck | First kill |\n|---|---|---|---|---|${extra ? '---|' : ''}---|---|\n` +
    rows.map((r) => `| ${r.seed} | ${r.winner === null || r.winner === undefined ? 'draw' : TEAMS[r.winner]} | ${fmt(r.time)}${r.timeout ? ' (time limit)' : ''} | ${Math.floor(r.score[0])}-${Math.floor(r.score[1])} | ${r.kills} | ${extraCell(r)}${r.stuck} | ${r.firstKill === null ? '-' : fmt(r.firstKill)} |`).join('\n'));
}
classFindings('PvP', pvpClass);
sections.push(classTable('PvP classes (all modes)', pvpClass));

// ---------- Dungeons and the raid ----------
// Fight-length targets: a dungeon boss is a 1.5-3.5 minute fight for four bots; a raid boss is about 8 minutes
// for ten (6.5-10 is on target) and the raid's final boss about 12 (10-14).
function fightTarget(inst, bossId) {
  if (inst.kind !== 'raid') return { lo: 90, hi: 210, label: '1:30-3:30' };
  return BOSSES[bossId].final ? { lo: 600, hi: 840, label: '10:00-14:00' } : { lo: 390, hi: 600, label: '6:30-10:00' };
}
const AVOIDABLE = ['whirl', 'slam', 'hazard'];

function instanceSection(id) {
  const inst = INSTANCES[id];
  const raid = inst.kind === 'raid';
  const area = inst.name;
  const capMin = raid ? 150 : 30;
  const rows = [];
  const iClass = {};
  const deathCause = {};
  const fights = {}; // bossId -> [fightTime]
  let rangedCleaved = 0;
  const avoid = { casts: 0, hits: 0 };
  const marks = { casts: 0, extra: 0 };
  for (let s = 1; s <= SEEDS; s++) {
    const { w, run } = instanceRun(id, s, capMin);
    const a = analyse(w);
    mergeClass(iClass, a.perClass);
    stuckAll.push(...a.stuck.map((x) => ({ ...x, where: `${area} seed ${s}` })));
    const botKills = a.byType('kill').filter((k) => w.entities.get(k.victim)?.kind === 'bot');
    for (const k of botKills) deathCause[k.weapon] = (deathCause[k.weapon] || 0) + 1;
    for (const h of a.byType('hit')) { const v = w.entities.get(h.dst); if (h.weapon === 'cleave' && v && !['juggernaut', 'breacher'].includes(v.classId)) rangedCleaved++; }
    for (const t of AVOIDABLE) for (const e of a.byType(t)) { avoid.casts++; avoid.hits += e.hit; }
    for (const e of a.byType('mark')) { marks.casts++; marks.extra += Math.max(0, e.hit - 1); }
    for (const b of run.bossTimes) (fights[b.bossId] = fights[b.bossId] || []).push(b.fightTime);
    rows.push({ seed: s, cleared: run.cleared, time: run.cleared ? run.clearTime : null, wipes: run.wipes, deaths: botKills.length,
      bosses: run.bossTimes.length, total: run.bossStages.length, stage: run.stage ? (run.stage.bossId ? BOSSES[run.stage.bossId].name : run.stage.name) : '-',
      fights: run.bossTimes.map((b) => b.fightTime), stuck: a.stuck.length, collapses: a.byType('collapse').length, splits: a.byType('split').length, cracks: a.byType('crack').length });
  }
  const clears = rows.filter((r) => r.cleared);
  const avgClear = mean(clears.map((r) => r.time));
  const offTarget = [];
  const bossRows = run0Bosses(id).map((bossId) => {
    const xs = fights[bossId] || [];
    const tg = fightTarget(inst, bossId);
    const avg = mean(xs);
    if (xs.length && (avg < tg.lo || avg > tg.hi)) offTarget.push(`${BOSSES[bossId].name} ${fmt(avg)}`);
    return `| ${BOSSES[bossId].name} | ${BOSSES[bossId].archetype} | ${xs.length}/${rows.length} | ${xs.length ? fmt(avg) : '-'} | ${xs.length ? `${fmt(Math.min(...xs))}-${fmt(Math.max(...xs))}` : '-'} | ${tg.label} |`;
  });
  summary.instances[id] = { kind: inst.kind, clearRate: clears.length / rows.length, avgClear: r1(avgClear), wipes: rows.reduce((x, r) => x + r.wipes, 0), deaths: r1(mean(rows.map((r) => r.deaths))),
    avoidHitRate: r1(avoid.hits / Math.max(1, avoid.casts)), markExtra: r1(marks.extra / Math.max(1, marks.casts)), rangedCleaved, stuck: rows.reduce((x, r) => x + r.stuck, 0),
    fights: Object.fromEntries(Object.entries(fights).map(([k, v]) => [k, r1(mean(v))])) };
  if (clears.length < rows.length) find('bug', area, `Bot squads cleared ${clears.length}/${rows.length} runs within ${capMin} minutes.`);
  if (offTarget.length) find('pacing', area, `Boss fights off their target length: ${offTarget.join(', ')}.`);
  if (avoid.casts && avoid.hits / avoid.casts > 1) find('ai', area, `Avoidable attacks (whirl, slam, spill) hit ${r1(avoid.hits / avoid.casts)} bots per cast: bots are slow to step out.`);
  if (marks.casts && marks.extra / marks.casts > 0.5) find('ai', area, `Detonating marks caught ${r1(marks.extra / marks.casts)} allies per mark besides the marked bot.`);
  if (rangedCleaved > 0) find('ai', area, `Ranged and healer bots took ${rangedCleaved} cleaves: they stand inside the boss's melee reach.`);
  if (!rows.some((r) => r.wipes)) find('note', area, 'No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.');
  classFindings(area, iClass);
  sections.push(`### ${area} (${inst.size}-bot ${raid ? 'raid group' : 'squad'}, ${inst.kind})\n\n| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | ${raid ? 'Collapses / splits / cracks | ' : ''}Stuck |\n|---|---|---|---|---|---|${raid ? '---|' : ''}---|\n` +
    rows.map((r) => `| ${r.seed} | ${r.cleared ? 'cleared' : `stopped at ${r.stage} (${r.bosses}/${r.total} bosses down)`} | ${r.time ? fmt(r.time) : '-'} | ${r.fights.map((x) => fmt(x)).join(', ')} | ${r.wipes} | ${r.deaths} | ${raid ? `${r.collapses} / ${r.splits} / ${r.cracks} | ` : ''}${r.stuck} |`).join('\n') +
    `\n\n| Boss | Archetype | Killed | Average fight | Range | Target |\n|---|---|---|---|---|---|\n${bossRows.join('\n')}` +
    `\n\nAvoidable attacks: ${avoid.hits} hits from ${avoid.casts} casts. Marks: ${marks.extra} extra allies caught by ${marks.casts} marks. What killed bots: ${Object.entries(deathCause).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'nothing'}.`);
  sections.push(classTable(`${area} classes`, iClass));
}
function run0Bosses(id) { return MAPS[id].wings[0].stages.filter((st) => st.type === 'boss').map((st) => st.bossId); }

for (const id of [...DUNGEON_IDS, ...RAID_IDS]) instanceSection(id);

// ---------- Dungeon Race ----------
{
  const rows = [];
  for (let s = 1; s <= SEEDS; s++) {
    const { w, race: r } = race(s);
    const a = analyse(w);
    stuckAll.push(...a.stuck.map((x) => ({ ...x, where: `Race seed ${s}` })));
    const won = a.byType('race_won')[0];
    const crossHits = a.byType('hit').filter((h) => (w.entities.get(h.src)?.team ?? -9) >= 2 && (w.entities.get(h.dst)?.team ?? -9) >= 2).length;
    const loser = r.raids.find((x) => x.team !== r.winner?.team);
    const ls = loser && loser.stage;
    rows.push({ seed: s, winner: won ? won.team : null, time: won ? won.clearTime : null, loserAt: ls ? `${ls.bossId ? BOSSES[ls.bossId].name : ls.name} (${loser.bossTimes.length}/${loser.bossStages.length} bosses down)` : '-', crossHits, stuck: a.stuck.length });
  }
  const west = rows.filter((r) => r.winner === 'West wing').length;
  summary.race = { westWinRate: west / rows.length, avgWin: r1(mean(rows.filter((r) => r.time).map((r) => r.time))), crossHits: rows.reduce((a, r) => a + r.crossHits, 0) };
  if (rows.some((r) => !r.winner)) find('bug', 'Dungeon Race', 'A race ended without a winner within 40 minutes.');
  if (rows.some((r) => r.crossHits)) find('bug', 'Dungeon Race', 'The two squads damaged each other.');
  if (lopsided(west, rows.length)) find('balance', 'Dungeon Race', `The west wing won ${west}/${rows.length}: the wings may not be mirror-fair.`);
  sections.push(`### Dungeon Race: Vault Chamber (4 bots per squad)\n\n| Seed | Winner | Winning time | Loser was on | Squad-vs-squad hits | Stuck |\n|---|---|---|---|---|---|\n` +
    rows.map((r) => `| ${r.seed} | ${r.winner || 'none'} | ${r.time ? fmt(r.time) : '-'} | ${r.loserAt} | ${r.crossHits} | ${r.stuck} |`).join('\n'));
}

// ---------- Open world ----------
{
  const rows = [];
  for (let s = 1; s <= SEEDS; s++) {
    const { w, zone } = openWorld(s);
    const a = analyse(w);
    stuckAll.push(...a.stuck.map((x) => ({ ...x, where: `Open world seed ${s}` })));
    const kills = a.byType('kill');
    const mobKills = kills.filter((k) => k.victimKind === 'mob');
    const byArch = {};
    for (const k of mobKills) { const v = w.entities.get(k.victim); byArch[v.archetype] = (byArch[v.archetype] || 0) + 1; }
    rows.push({ seed: s, mobKills: mobKills.length, byArch, botDeaths: kills.filter((k) => k.victimKind === 'bot').length, contracts: zone.cycles, progress: a.byType('contract_progress').length, stuck: a.stuck.length, stuckMobs: a.stuck.filter((x) => x.kind === 'mob').length });
  }
  summary.world = { mobKills: r1(mean(rows.map((r) => r.mobKills))), botDeaths: r1(mean(rows.map((r) => r.botDeaths))), stuck: rows.reduce((a, r) => a + r.stuck, 0) };
  if (rows.every((r) => r.mobKills === 0)) find('ai', 'Open world', 'Bot contractors never killed a monster in 4 minutes.');
  if (rows.every((r) => r.progress === 0) && rows.some((r) => r.mobKills)) find('note', 'Open world', 'Bot kills do not count toward zone contracts (only players do), so bot-only zones never complete a contract.');
  sections.push(`### Open world (3 bot contractors, 4 minutes)\n\n| Seed | Monsters killed | By type | Bot deaths | Contract progress | Stuck (mobs) |\n|---|---|---|---|---|---|\n` +
    rows.map((r) => `| ${r.seed} | ${r.mobKills} | ${Object.entries(r.byArch).map(([k, n]) => `${k} ${n}`).join(', ') || '-'} | ${r.botDeaths} | ${r.progress} | ${r.stuck} (${r.stuckMobs}) |`).join('\n'));
}

// ---------- Stuck bots and mobs ----------
if (stuckAll.length) {
  const cells = {};
  for (const s of stuckAll) { const k = `${s.where.split(' seed')[0]} @ (${Math.round(s.x / 4) * 4}, ${Math.round(s.z / 4) * 4})`; (cells[k] = cells[k] || []).push(s); }
  const top = Object.entries(cells).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  find(stuckAll.length > SEEDS * 2 ? 'bug' : 'note', 'Navigation', `${stuckAll.length} stuck episodes (tried to move for 3s, moved under 0.75m). Hot spots: ${top.slice(0, 3).map(([k, v]) => `${k} x${v.length}`).join('; ')}.`);
  sections.push(`### Stuck episodes\n\n| Where (4m cell) | Count | Example intent |\n|---|---|---|\n` + top.map(([k, v]) => `| ${k} | ${v.length} | ${v[0].kind} ${v[0].name}: ${v[0].intent || '-'} |`).join('\n'));
}
summary.findings = findings.map((f) => `${f.grade}:${f.area}:${f.text}`);
summary.counts = Object.fromEntries(['bug', 'balance', 'pacing', 'ai', 'note'].map((g) => [g, findings.filter((f) => f.grade === g).length]));

// ---------- Report ----------
const prev = readHistory().at(-1) || null;
const report = [
  `# Playtest report`,
  ``,
  `Run ${summary.at.slice(0, 19).replace('T', ' ')} UTC on commit ${summary.commit}${LABEL ? ` ("${LABEL}")` : ''}, ${SEEDS} seeds per mode. Produced by \`npm run playtest\` (scripts/playtest.mjs); every match is bots only, headless, with fixed seeds, so a rerun on the same code gives the same numbers.`,
  ``,
  `## Findings`,
  ``,
  findings.length ? findings.map((f) => `- **${f.grade}** (${f.area}): ${f.text}`).join('\n') : '- None.',
  ``,
  `Grades: **bug** something is broken; **balance** one side, class or wing is favoured; **pacing** matches too long or too short; **ai** a bot behaviour gap; **note** worth knowing.`,
  ``,
  `## Trend`,
  ``,
  prev ? trendTable(prev, summary) : 'First recorded run: no earlier run to compare with.',
  ``,
  `## Results`,
  ``,
  sections.join('\n\n'),
  ``,
].join('\n');

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'report.md'), report);
writeFileSync(join(OUT, 'latest.json'), JSON.stringify(summary, null, 2));
if (HISTORY) appendFileSync(join(OUT, 'history.jsonl'), JSON.stringify(summary) + '\n');
console.log(findings.map((f) => `[${f.grade}] ${f.area}: ${f.text}`).join('\n') || 'No findings.');
console.log(`\nReport: playtest/report.md (${Object.entries(summary.counts).map(([g, n]) => `${n} ${g}`).join(', ')})`);

// ---------- Helpers ----------
function classTable(title, perClass) {
  const rows = CLASS_IDS.filter((id) => perClass[id]).map((id) => {
    const c = perClass[id];
    const casts = abilityIds(id).map((a) => `${a} ${c.casts[a] || 0}`).join(', ');
    return `| ${CLASSES[id].name} | ${c.n} | ${Math.round(c.dmg / c.n)} | ${Math.round(c.taken / c.n)} | ${Math.round(c.heal / c.n)} | ${c.kills} / ${c.deaths} | ${casts} |`;
  });
  return `### ${title}\n\n| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}`;
}

function trendTable(a, b) {
  const lines = [];
  const row = (label, x, y, unit = '', better = 'none') => {
    if (x === undefined || y === undefined || x === null || y === null) return;
    const d = y - x;
    const arrow = Math.abs(d) < 1e-9 ? '=' : d > 0 ? '↑' : '↓';
    lines.push(`| ${label} | ${fmtV(x, unit)} | ${fmtV(y, unit)} | ${arrow}${better !== 'none' && Math.abs(d) > 1e-9 ? ((d > 0) === (better === 'up') ? ' better' : ' worse') : ''} |`);
  };
  for (const m of Object.keys(MODES)) {
    row(`${MODES[m].name}: average length`, a.pvp?.[m]?.avgTime, b.pvp[m].avgTime, 's');
    row(`${MODES[m].name}: time-limit endings`, a.pvp?.[m]?.timeoutRate, b.pvp[m].timeoutRate, '%', 'down');
    row(`${MODES[m].name}: stuck episodes`, a.pvp?.[m]?.stuck, b.pvp[m].stuck, '', 'down');
  }
  for (const [id, x] of Object.entries(b.instances)) {
    const p = a.instances?.[id];
    const n = INSTANCES[id].name;
    row(`${n}: clear rate`, p?.clearRate, x.clearRate, '%', 'up');
    row(`${n}: average clear`, p?.avgClear, x.avgClear, 's');
    row(`${n}: avoidable hits per cast`, p?.avoidHitRate, x.avoidHitRate, '', 'down');
    row(`${n}: bot deaths per run`, p?.deaths, x.deaths, '', 'down');
    row(`${n}: stuck episodes`, p?.stuck, x.stuck, '', 'down');
  }
  row('Race: west wing win rate', a.race?.westWinRate, b.race.westWinRate, '%');
  row('Open world: monsters killed', a.world?.mobKills, b.world.mobKills, '');
  row('Open world: stuck episodes', a.world?.stuck, b.world.stuck, '', 'down');
  for (const g of ['bug', 'balance', 'pacing', 'ai']) row(`Findings: ${g}`, a.counts?.[g], b.counts[g], '', 'down');
  return `Compared with the previous run (${a.at.slice(0, 16).replace('T', ' ')}, commit ${a.commit}${a.label ? `, "${a.label}"` : ''}, ${a.seeds} seeds):\n\n| Measure | Before | Now | Change |\n|---|---|---|---|\n${lines.join('\n')}`;
}

// A win split counts as lopsided only if it is more than two standard deviations from 50/50
// (with 6 seeds that means 6-0; 5-1 happens by chance about one run in ten).
function lopsided(wins, n) { return n >= 6 && Math.abs(wins - n / 2) > Math.sqrt(n); }

function fmtV(v, unit) { return unit === '%' ? pct(v) : `${v}${unit}`; }
function fmt(s) { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function readHistory() {
  const p = join(OUT, 'history.jsonl');
  if (!existsSync(p)) return [];
  return readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
function gitCommit() {
  try { return execSync('git rev-parse --short HEAD', { cwd: join(here, '..'), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return 'unknown'; }
}
