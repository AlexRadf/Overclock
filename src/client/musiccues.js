// Music cue rules: which track plays where, which stinger an event fires, and how intense the moment is.
// Pure functions with no browser APIs, so tests can run them in Node. The player that acts on them is music.js;
// the composer's guide is MUSIC_BRIEFS.md. File names here are the names in assets/music/ without the extension.

// Holodeck biomes grouped by the dungeon track they use.
export const BIOME_TRACK = {
  staging: 'dungeon_tech', facility: 'dungeon_tech', neon_city: 'dungeon_tech', orbital: 'dungeon_tech', boardroom: 'dungeon_tech',
  jungle: 'dungeon_wild', temple: 'dungeon_wild', tombs: 'dungeon_wild', peaks: 'dungeon_wild', glacier: 'dungeon_wild', dunes: 'dungeon_wild', reef: 'dungeon_wild',
  cavern: 'dungeon_dark', magma: 'dungeon_dark', citadel: 'dungeon_dark', toxic: 'dungeon_dark', moor: 'dungeon_dark', storm: 'dungeon_dark',
  meadow: 'world',
};

// Every looping track the game asks for, in brief order. Sections are extra files for boss phases.
export const LOOPS = ['menu', 'hub', 'pvp', 'pvp_final_minute', 'dungeon_tech', 'dungeon_wild', 'dungeon_dark', 'boss', 'raid_chairman', 'world', 'results'];
export const SECTIONS = ['boss_phase2', 'boss_phase3', 'raid_chairman_phase2', 'raid_chairman_phase3'];
export const STINGS = ['sting_deploy', 'sting_round_start', 'sting_objective_won', 'sting_objective_lost', 'sting_boss_down', 'sting_wipe', 'sting_victory', 'sting_defeat'];
// Stem layers, quietest first. A stem plays when the intensity reaches its level.
export const STEMS = ['ambient', 'tension', 'combat', 'climax'];
export const INTENSITY = { ambient: 0, tension: 1, combat: 2, climax: 3 };

// When a file is missing the game tries the next name in its list, so a score can arrive a track at a time.
// An empty list means silence until that file exists.
export function fallbacks(name) {
  const m = /^(boss|raid_chairman)_phase(\d)$/.exec(name);
  if (m) {
    const out = [];
    for (let p = Number(m[2]); p >= 2; p--) out.push(`${m[1]}_phase${p}`);
    out.push(m[1]);
    if (m[1] === 'raid_chairman') out.push(...fallbacks(`boss_phase${m[2]}`));
    return [...new Set(out)];
  }
  const chains = {
    raid_chairman: ['raid_chairman', 'boss'],
    pvp_final_minute: ['pvp_final_minute', 'pvp'],
    hub: ['hub', 'menu'],
    results: ['results', 'menu'],
    dungeon_tech: ['dungeon_tech', 'dungeon_wild', 'dungeon_dark'],
    dungeon_wild: ['dungeon_wild', 'dungeon_tech', 'dungeon_dark'],
    dungeon_dark: ['dungeon_dark', 'dungeon_tech', 'dungeon_wild'],
  };
  return chains[name] || [name];
}

// The first file in name's fallback list that exists (has(name) says whether it does), or null.
export function resolveFile(name, has) {
  for (const n of fallbacks(name)) if (has(n)) return n;
  return null;
}

// Which track should play. s:
//   screen: 'menu' | 'match' | 'results' (anything else keeps the menu track)
//   place: 'hub' | 'pvp' | 'instance' | 'world' (in a match)
//   biome: holodeck biome id under the camera (instances and the open world)
//   boss: { id, phase } while a boss fight is engaged, else null
//   finalMinute: true in the closing stretch of a PvP match
// Returns the track name (before fallbacks), or null for no change.
export function pickTrack(s) {
  if (s.screen === 'results') return 'results';
  if (s.screen !== 'match') return 'menu';
  if (!s.place) return null; // the match has not reported yet: keep what is playing
  if (s.place === 'hub') return 'hub';
  if (s.place === 'pvp') return s.finalMinute ? 'pvp_final_minute' : 'pvp';
  if (s.boss) {
    const base = s.boss.id === 'chairman' ? 'raid_chairman' : 'boss';
    const phase = Math.max(1, Math.min(3, s.boss.phase || 1));
    return phase > 1 ? `${base}_phase${phase}` : base;
  }
  if (s.place === 'world') return 'world';
  return BIOME_TRACK[s.biome] || 'dungeon_tech';
}

// How intense the moment is, 0-3 (ambient, tension, combat, climax). Only tracks with stems change with it.
//   combatAgo: seconds since the player (or the contractor the camera follows) last hit or was hit
//   enemyNear: a hostile is within 22 m
//   bossEngaged, climax: see game.js musicState()
export function intensityFor({ combatAgo = Infinity, enemyNear = false, bossEngaged = false, climax = false } = {}) {
  if (climax) return INTENSITY.climax;
  if (bossEngaged || combatAgo < 6) return INTENSITY.combat;
  if (enemyNear) return INTENSITY.tension;
  return INTENSITY.ambient;
}

// Rises at once; falls one step at a time after it has held for holdSeconds, so the score does not flicker.
export class IntensityFollower {
  constructor(holdSeconds = 4) { this.hold = holdSeconds; this.level = 0; this.lowSince = null; }
  update(target, now) {
    if (target >= this.level) { this.level = target; this.lowSince = null; return this.level; }
    if (this.lowSince === null) this.lowSince = now;
    if (now - this.lowSince >= this.hold) { this.level -= 1; this.lowSince = this.level > target ? now : null; }
    return this.level;
  }
}

// Priority: a stinger interrupts a playing one only if it is at least as important.
export const STING_PRIORITY = {
  sting_deploy: 0, sting_round_start: 1, sting_objective_won: 1, sting_objective_lost: 1,
  sting_boss_down: 2, sting_wipe: 2, sting_victory: 3, sting_defeat: 3,
};

// The stinger a match event fires for a viewer on `team` (null: a neutral observer, who hears the "won" version).
// Match results are not events; see resultSting.
export function stingFor(ev, team) {
  const ours = (t) => team === null || team === undefined || t === team;
  const wonIf = (cond) => (cond ? 'sting_objective_won' : 'sting_objective_lost');
  switch (ev.type) {
    case 'round_fight': case 'assault_round': case 'race_start': return 'sting_round_start';
    case 'capture': return wonIf(ours(ev.team));
    case 'structure_down': return wonIf(team === null || team === undefined || ev.team !== team);
    case 'objective_done': return wonIf(ours(ev.attacker));
    case 'charge_defused': return wonIf(ours(ev.defender));
    case 'round_end': return ev.winner === null || ev.winner === undefined ? null : wonIf(ours(ev.winner));
    case 'boss_down': return ev.squad === undefined || ours(ev.squad) ? 'sting_boss_down' : null;
    case 'wipe': return ev.squad === undefined || ours(ev.squad) ? 'sting_wipe' : null;
    default: return null;
  }
}

// Victory or defeat for the match_end message (null for a draw).
export function resultSting(m, team) {
  if (m.race) return m.race.winnerSquad === team || (team === null && m.race.winnerSquad !== null) ? 'sting_victory' : 'sting_defeat';
  if (m.raid) return m.raid.cleared ? 'sting_victory' : 'sting_defeat';
  if (m.winner === null || m.winner === undefined) return null;
  return team === null || team === undefined || m.winner === team ? 'sting_victory' : 'sting_defeat';
}

// The closing stretch of a PvP match, from the mode controller in the snapshot: the last 60 seconds, a team one
// step from the score limit, an Arena match point, or the last minute of an Assault attack.
export function isFinalMinute(ctl) {
  if (!ctl || ctl.kind !== 'mode') return false;
  if (ctl.arena) {
    const a = ctl.arena;
    const best = Math.max(ctl.scores[0] || 0, ctl.scores[1] || 0);
    return a.phase === 'fight' && best >= a.roundsToWin - 1;
  }
  if (ctl.assault) return ctl.assault.phase === 'attack' && ctl.assault.timer <= 60;
  if (ctl.lanes) {
    const exposed = [0, 1].some((t) => ctl.lanes.cores[t] && ctl.lanes.cores[t].a && !ctl.lanes.cores[t].iv);
    return exposed || (ctl.timeLimit && ctl.timeLimit - ctl.matchTime <= 60);
  }
  if (ctl.timeLimit && ctl.timeLimit - ctl.matchTime <= 60) return true;
  if (ctl.limit) {
    const best = Math.max(ctl.scores[0] || 0, ctl.scores[1] || 0);
    return best >= ctl.limit - Math.max(1, Math.ceil(ctl.limit * 0.1));
  }
  return false;
}

// Time to the next bar line, in seconds, for a track position `pos` (seconds from the file's start).
// Bars count from loopStart (the first downbeat of the loop) at bpm with beatsPerBar beats.
export function toNextBar(pos, { bpm, beatsPerBar = 4, loopStart = 0 } = {}) {
  if (!bpm) return 0;
  const bar = (60 / bpm) * beatsPerBar;
  const into = (((pos - loopStart) % bar) + bar) % bar;
  const left = bar - into;
  return left < 0.02 ? 0 : left;
}
