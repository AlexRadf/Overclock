// Music rules: which track plays where, fallbacks, stingers, intensity, bar timing, loudness, manifest slots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickTrack, resolveFile, fallbacks, stingFor, resultSting, intensityFor, IntensityFollower, isFinalMinute, toNextBar, LOOPS, SECTIONS, STINGS, BIOME_TRACK } from '../src/client/musiccues.js';
import { measure } from '../src/client/loudness.js';
import { BIOMES } from '../src/shared/biomes.js';

const manifest = JSON.parse(readFileSync(new URL('../assets/manifest.json', import.meta.url)));

test('every place in the game picks its track', () => {
  assert.equal(pickTrack({ screen: 'menu' }), 'menu');
  assert.equal(pickTrack({ screen: null }), 'menu');
  assert.equal(pickTrack({ screen: 'results' }), 'results');
  assert.equal(pickTrack({ screen: 'match' }), null, 'no change before the match reports');
  assert.equal(pickTrack({ screen: 'match', place: 'hub' }), 'hub');
  assert.equal(pickTrack({ screen: 'match', place: 'pvp' }), 'pvp');
  assert.equal(pickTrack({ screen: 'match', place: 'pvp', finalMinute: true }), 'pvp_final_minute');
  assert.equal(pickTrack({ screen: 'match', place: 'world', biome: 'meadow' }), 'world');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', biome: 'jungle' }), 'dungeon_wild');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', biome: 'magma' }), 'dungeon_dark');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', biome: 'facility' }), 'dungeon_tech');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', boss: { id: 'dock_warden', phase: 1 } }), 'boss');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', boss: { id: 'dock_warden', phase: 3 } }), 'boss_phase3');
  assert.equal(pickTrack({ screen: 'match', place: 'instance', boss: { id: 'chairman', phase: 2 } }), 'raid_chairman_phase2');
});

test('every holodeck biome has a track', () => {
  for (const id of Object.keys(BIOMES)) assert.ok(BIOME_TRACK[id], `biome ${id} has no track`);
});

test('missing files fall back so the score can arrive a track at a time', () => {
  const has = (set) => (n) => set.includes(n);
  assert.equal(resolveFile('boss_phase3', has(['boss'])), 'boss');
  assert.equal(resolveFile('boss_phase3', has(['boss', 'boss_phase2'])), 'boss_phase2');
  assert.equal(resolveFile('raid_chairman_phase2', has(['boss_phase2', 'boss'])), 'boss_phase2');
  assert.equal(resolveFile('pvp_final_minute', has(['pvp'])), 'pvp');
  assert.equal(resolveFile('dungeon_dark', has(['dungeon_wild'])), 'dungeon_wild');
  assert.equal(resolveFile('world', has(['menu'])), null, 'the open world has no stand-in');
  assert.equal(resolveFile('menu', has([])), null);
  assert.deepEqual(fallbacks('sting_wipe'), ['sting_wipe']);
});

test('stingers follow the viewer\'s side', () => {
  assert.equal(stingFor({ type: 'capture', team: 0 }, 0), 'sting_objective_won');
  assert.equal(stingFor({ type: 'capture', team: 1 }, 0), 'sting_objective_lost');
  assert.equal(stingFor({ type: 'structure_down', team: 1 }, 0), 'sting_objective_won', 'their turret fell');
  assert.equal(stingFor({ type: 'structure_down', team: 0 }, 0), 'sting_objective_lost');
  assert.equal(stingFor({ type: 'objective_done', attacker: 1 }, 1), 'sting_objective_won');
  assert.equal(stingFor({ type: 'charge_defused', defender: 1 }, 0), 'sting_objective_lost');
  assert.equal(stingFor({ type: 'round_end', winner: null }, 0), null);
  assert.equal(stingFor({ type: 'round_fight' }, 0), 'sting_round_start');
  assert.equal(stingFor({ type: 'boss_down', squad: 2 }, 3), null, 'a rival squad\'s boss');
  assert.equal(stingFor({ type: 'boss_down', squad: 2 }, 2), 'sting_boss_down');
  assert.equal(stingFor({ type: 'wipe', squad: 2 }, 2), 'sting_wipe');
  assert.equal(stingFor({ type: 'capture', team: 1 }, null), 'sting_objective_won', 'an observer hears the major version');
  assert.equal(stingFor({ type: 'hit' }, 0), null);
  assert.equal(resultSting({ winner: 0 }, 0), 'sting_victory');
  assert.equal(resultSting({ winner: 0 }, 1), 'sting_defeat');
  assert.equal(resultSting({ winner: null }, 1), null);
  assert.equal(resultSting({ raid: { cleared: true } }, 2), 'sting_victory');
  assert.equal(resultSting({ race: { winnerSquad: 3 } }, 2), 'sting_defeat');
});

test('intensity rises at once and falls a step at a time', () => {
  assert.equal(intensityFor({}), 0);
  assert.equal(intensityFor({ enemyNear: true }), 1);
  assert.equal(intensityFor({ combatAgo: 2 }), 2);
  assert.equal(intensityFor({ bossEngaged: true }), 2);
  assert.equal(intensityFor({ climax: true, combatAgo: 50 }), 3);
  const f = new IntensityFollower(4);
  assert.equal(f.update(3, 0), 3);
  assert.equal(f.update(0, 1), 3);
  assert.equal(f.update(0, 5), 2);
  assert.equal(f.update(0, 6), 2);
  assert.equal(f.update(0, 9), 1);
  assert.equal(f.update(2, 9.5), 2);
});

test('the closing stretch of each PvP mode', () => {
  const base = { kind: 'mode', scores: { 0: 0, 1: 0 }, matchTime: 10, timeLimit: 600, limit: 30 };
  assert.equal(isFinalMinute(base), false);
  assert.equal(isFinalMinute({ ...base, matchTime: 545 }), true);
  assert.equal(isFinalMinute({ ...base, scores: { 0: 27, 1: 3 } }), true);
  assert.equal(isFinalMinute({ ...base, arena: { phase: 'fight', roundsToWin: 3 }, scores: { 0: 2, 1: 0 } }), true);
  assert.equal(isFinalMinute({ ...base, arena: { phase: 'prep', roundsToWin: 3 }, scores: { 0: 2, 1: 0 } }), false);
  assert.equal(isFinalMinute({ ...base, assault: { phase: 'attack', timer: 40 } }), true);
  const cores = (iv) => ({ 0: { a: 1, iv }, 1: { a: 1, iv: 1 } });
  assert.equal(isFinalMinute({ ...base, limit: 4, lanes: { cores: cores(1) } }), false);
  assert.equal(isFinalMinute({ ...base, limit: 4, lanes: { cores: cores(0) } }), true, 'an exposed core');
  assert.equal(isFinalMinute(null), false);
});

test('changes wait for the next bar line', () => {
  assert.equal(toNextBar(3, {}), 0, 'no tempo: no wait');
  // 120 BPM in 4/4: a bar is 2 s.
  assert.ok(Math.abs(toNextBar(0.5, { bpm: 120 }) - 1.5) < 1e-9);
  assert.ok(Math.abs(toNextBar(5.0, { bpm: 120, loopStart: 0.5 }) - 1.5) < 1e-9);
  assert.ok(Math.abs(toNextBar(1.0, { bpm: 90, beatsPerBar: 3 }) - 1.0) < 1e-9);
});

test('loudness meter reads a known tone', () => {
  const rate = 48000, n = rate * 3;
  const sine = (amp) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = amp * Math.sin((2 * Math.PI * 997 * i) / rate); return a; };
  // A 997 Hz sine peaking at -20 dBFS in both channels reads -20 LUFS.
  const r = measure([sine(0.1), sine(0.1)], rate);
  assert.ok(Math.abs(r.lufs - -20) < 0.3, `read ${r.lufs}`);
  assert.ok(Math.abs(r.peakDb - -20) < 0.01);
  assert.equal(measure([new Float32Array(n)], rate).lufs, -Infinity);
});

test('manifest has a slot for every music file the game asks for', () => {
  const names = new Set(manifest.slots.filter((s) => s.type === 'music').map((s) => s.path.replace(/^.*\//, '').replace(/\.\w+$/, '')));
  for (const n of [...LOOPS, ...SECTIONS, ...STINGS]) assert.ok(names.has(n), `no manifest slot for ${n}`);
  for (const s of manifest.slots.filter((x) => x.type === 'music')) assert.ok(s.path.startsWith('assets/music/') && s.path.endsWith('.ogg'), s.id);
});
