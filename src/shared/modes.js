// PvP mode controllers: Team Deathmatch, King of the Hill, Capture the Flag, Conquest, Arena.
// Each is a world controller with step, onKill, objectiveFor and describe hooks.
import { dist, round2 } from './geometry.js';
import { TEAM_NAMES } from './teams.js';
import { CLASS_IDS } from './classes.js';
import { LaneWar } from './lanes.js';
import { AssaultWar } from './assault.js';

export const MODES = {
  tdm: { id: 'tdm', name: 'Team Deathmatch', killLimit: 25, timeLimit: 600, slots: 8 },
  koth: { id: 'koth', name: 'King of the Hill', scoreLimit: 100, timeLimit: 600, slots: 8 },
  ctf: { id: 'ctf', name: 'Capture the Flag', capLimit: 3, timeLimit: 900, slots: 8 },
  // Conquest: MOBA-style lanes. Minion waves, a turret per lane, a core per base; destroy the enemy core.
  // At the time limit the side that has destroyed more structures wins.
  conquest: { id: 'conquest', name: 'Conquest', map: 'lanes', timeLimit: 1200, slots: 8, lanes: true },
  // Assault: each side attacks a chain of objectives once; the second attacker must go further or be faster.
  assault: { id: 'assault', name: 'Assault', map: 'assault', timeLimit: 900, slots: 8, assault: true },
  // Arena: rounds with one life each. Last team standing takes the round; first to three wins. A round that
  // reaches its time limit goes to the team with more health left. Everyone is reset between rounds.
  arena: { id: 'arena', name: 'Arena', roundsToWin: 3, roundTime: 90, prepTime: 5, overTime: 3, timeLimit: 900, slots: 6, oneLife: true },
};
// A mirrored Arena composition: `size` different classes drawn with the room's RNG.
export function arenaComp(rng, size) {
  const ids = [...CLASS_IDS];
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, Math.max(1, Math.min(ids.length, size)));
}
export const ARENA_PREP_RADIUS = 4;
export const RESPAWN_WAVE = { base: 3, extra: 2, min: 2 }; // seconds (see respawnTimeFor) // metres a contractor may move from their start during the prep phase

const isPlayer = (e) => e.kind === 'player' || e.kind === 'bot';
const idNum = (e) => Number(String(e.id).replace(/\D/g, ''));
// CTF role: within each team, ordered by id, alternate attacker, defender, attacker, defender...
function isDefender(w, e) {
  let rank = 0;
  for (const o of w.entities.values()) if (o !== e && o.team === e.team && isPlayer(o) && idNum(o) < idNum(e)) rank++;
  return rank % 2 === 1;
}

export class ModeController {
  constructor(modeId) {
    if (!MODES[modeId]) throw new Error(`unknown mode ${modeId}`);
    this.modeId = modeId;
    this.def = MODES[modeId];
    this.teamScore = { 0: 0, 1: 0 };
    this.matchTime = 0;
    this.ended = false;
    this.points = [];
    this.w = null;
    if (this.def.oneLife) {
      this.round = 0;
      this.phase = 'prep';
      this.phaseTimer = this.def.prepTime;
      this.roundClock = 0;
      this.roster = new Set();
      this.starts = new Map();
      this.alive = { 0: 0, 1: 0 };
      this.lastRound = null;
    }
  }

  onAttach(w) {
    this.w = w;
    w.mode = this;
    if (this.def.oneLife) w.matchState = 'waiting';
    if (this.def.lanes) this.lanes = new LaneWar(w);
    if (this.def.assault) { this.assault = new AssaultWar(w, this); w.matchState = 'waiting'; }
    if (this.modeId === 'koth') {
      const src = w.map.points || [];
      this.points = src.map((p) => ({ ...p, owner: null, prog: 0 }));
      if (this.modeId === 'koth') this.points = this.points.filter((p) => p.id === 'B');
    }
    if (this.modeId === 'ctf') {
      for (const team of [0, 1]) {
        const home = w.map.flags[team];
        w.flags[team] = { team, homeX: home.x, homeZ: home.z, x: home.x, z: home.z, carrier: null, atHome: true, dropped: false, dropTimer: 0 };
      }
    }
  }

  step(w, dt) {
    if (this.def.oneLife) return this.stepArena(w, dt);
    if (this.assault) { this.matchTime += dt; return this.assault.step(w, dt); }
    if (w.matchState !== 'live') return;
    this.matchTime += dt;
    if (this.modeId === 'koth') this.stepKoth(w, dt);
    else if (this.lanes) { this.lanes.step(w, dt, this.matchTime); this.teamScore = { ...this.lanes.destroyed }; }
    else if (this.modeId === 'ctf') this.stepCtf(w, dt);
    const win = this.checkWin(w);
    if (win !== undefined) return this.end(w, win);
    if (this.matchTime >= this.def.timeLimit) this.end(w, this.timeWinner(w));
  }

  presence(w, p) {
    const count = { 0: 0, 1: 0 };
    for (const e of w.entities.values()) {
      if (!e.alive || !isPlayer(e) || (e.team !== 0 && e.team !== 1)) continue;
      if (dist(e.x, e.z, p.x, p.z) <= p.r) count[e.team]++;
    }
    return count;
  }

  stepKoth(w, dt) {
    const p = this.points[0];
    if (!p) return;
    const c = this.presence(w, p);
    if (c[0] > 0 && c[1] === 0) this.addTeamScore(w, 0, dt, p);
    else if (c[1] > 0 && c[0] === 0) this.addTeamScore(w, 1, dt, p);
  }

  addTeamScore(w, team, dt, p) {
    this.teamScore[team] += dt;
    for (const e of w.entities.values()) {
      if (e.alive && isPlayer(e) && e.team === team && dist(e.x, e.z, p.x, p.z) <= p.r) e.score += dt * 10;
    }
  }

  progress(w, p, team, dt) {
    p.prog += dt;
    if (p.prog >= 2) {
      p.owner = team;
      p.prog = 0;
      w.log.add('capture', w.time, { point: p.id, team });
    }
  }

  stepCtf(w, dt) {
    for (const team of [0, 1]) {
      const f = w.flags[team];
      if (!f) continue;
      if (f.carrier) {
        const c = w.entities.get(f.carrier);
        if (!c || !c.alive) { this.dropFlag(w, team, c ? c.x : f.x, c ? c.z : f.z); continue; }
        f.x = c.x; f.z = c.z;
        const own = w.flags[c.team];
        if (own && own.atHome && dist(c.x, c.z, own.homeX, own.homeZ) < 3) {
          this.teamScore[c.team] += 1;
          c.score += 250;
          w.log.add('capture', w.time, { team: c.team, carrier: c.id, flag: team });
          c.carrying = null;
          f.carrier = null;
          this.resetFlag(w, team);
        }
        continue;
      }
      if (f.dropped) {
        f.dropTimer -= dt;
        if (f.dropTimer <= 0) { this.resetFlag(w, team); continue; }
        for (const e of w.entities.values()) {
          if (e.alive && isPlayer(e) && e.team === team && dist(e.x, e.z, f.x, f.z) < 1.5) {
            this.resetFlag(w, team);
            w.log.add('flag_return', w.time, { flag: team, by: e.id });
            break;
          }
        }
        if (!f.dropped) continue;
      }
      for (const e of w.entities.values()) {
        if (e.alive && isPlayer(e) && e.team !== team && e.carrying === null && dist(e.x, e.z, f.x, f.z) < 1.5) {
          f.carrier = e.id;
          f.atHome = false;
          f.dropped = false;
          e.carrying = team;
          w.log.add('flag_pickup', w.time, { flag: team, by: e.id });
          break;
        }
      }
    }
  }

  resetFlag(w, team) {
    const f = w.flags[team];
    f.x = f.homeX; f.z = f.homeZ; f.carrier = null; f.atHome = true; f.dropped = false; f.dropTimer = 0;
  }

  dropFlag(w, team, x, z) {
    const f = w.flags[team];
    const carrier = f.carrier ? w.entities.get(f.carrier) : null;
    if (carrier) carrier.carrying = null;
    f.carrier = null;
    f.dropped = true;
    f.atHome = false;
    f.dropTimer = 15;
    f.x = x; f.z = z;
    w.log.add('flag_drop', w.time, { flag: team });
  }

  // ---------- Arena ----------
  stepArena(w, dt) {
    if (this.ended) return;
    this.matchTime += dt;
    if (this.round === 0) this.startRound(w);
    const fighters = [...w.entities.values()].filter((e) => isPlayer(e) && (e.team === 0 || e.team === 1));
    this.alive = { 0: 0, 1: 0 };
    for (const e of fighters) if (e.alive) this.alive[e.team]++;
    if (this.phase === 'prep') {
      // Hold everyone near their start: they can move and turn, abilities do not resolve until the fight.
      for (const e of fighters) {
        const s = this.starts.get(e.id);
        if (!s || !e.alive) continue;
        const d = dist(e.x, e.z, s.x, s.z);
        if (d > ARENA_PREP_RADIUS) { e.x = s.x + ((e.x - s.x) / d) * ARENA_PREP_RADIUS; e.z = s.z + ((e.z - s.z) / d) * ARENA_PREP_RADIUS; }
      }
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.roundClock = 0;
        w.matchState = 'live';
        w.log.add('round_fight', w.time, { round: this.round });
      }
    } else if (this.phase === 'fight') {
      this.roundClock += dt;
      // One life: someone who joins mid-round (taking a bot's place) waits for the next round.
      for (const e of fighters) if (e.alive && !this.roster.has(e.id)) { e.alive = false; e.hp = 0; e.respawnTimer = 0; }
      if (this.alive[0] === 0 || this.alive[1] === 0) {
        const winner = this.alive[0] === this.alive[1] ? null : this.alive[0] > 0 ? 0 : 1;
        this.endRound(w, winner, 'eliminated');
      } else if (this.roundClock >= this.def.roundTime) {
        // Time: the team with more health left (as a share of its full health) takes the round.
        const share = { 0: 0, 1: 0 };
        for (const e of fighters) if (e.alive) share[e.team] += e.hp / e.maxHp;
        const winner = Math.abs(share[0] - share[1]) < 1e-6 ? null : share[0] > share[1] ? 0 : 1;
        this.endRound(w, winner, 'time');
      }
    } else if (this.phase === 'over') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const win = this.checkWin(w);
        if (win !== undefined) return this.end(w, win);
        this.startRound(w);
      }
    }
    if (!this.ended && this.matchTime >= this.def.timeLimit) this.end(w, this.timeWinner(w));
  }

  // Resets everyone for a new round: alive, full health, no cooldowns or drive, at their team's spawn.
  startRound(w) {
    this.round += 1;
    this.phase = 'prep';
    this.phaseTimer = this.round === 1 ? this.def.prepTime : Math.max(3, this.def.prepTime - 1);
    this.roundClock = 0;
    this.roster = new Set();
    this.starts = new Map();
    w.matchState = 'waiting';
    w.telegraphs.length = 0;
    for (const p of w.pickups) { p.active = true; p.timer = 0; }
    for (const e of w.entities.values()) {
      if (!isPlayer(e) || (e.team !== 0 && e.team !== 1)) continue;
      w.respawn(e);
      e.drive = 0;
      this.roster.add(e.id);
      this.starts.set(e.id, { x: e.x, z: e.z });
    }
    w.log.add('round_prep', w.time, { round: this.round, seconds: this.phaseTimer, scores: { ...this.teamScore } });
  }

  endRound(w, winner, reason) {
    if (winner === 0 || winner === 1) this.teamScore[winner] += 1;
    this.phase = 'over';
    this.phaseTimer = this.def.overTime;
    w.matchState = 'waiting';
    this.lastRound = { round: this.round, winner, reason };
    w.log.add('round_end', w.time, { round: this.round, winner, winnerName: winner === null ? null : TEAM_NAMES[winner], reason, scores: { ...this.teamScore } });
  }

  // No respawn timer in a one-life mode: the dead come back when the next round starts.
  // PvP respawns come in team waves: the fallen join their team's next wave if it is at least
  // RESPAWN_WAVE.min seconds off, else start a new one RESPAWN_WAVE.extra seconds longer than the mode's base
  // time. Teammates come back together instead of trickling one by one into a fight they are losing.
  respawnTimeFor(w, e) {
    if (!isPlayer(e) || (e.team !== 0 && e.team !== 1)) return null;
    if (this.def.oneLife) return 0;
    const base = this.lanes ? this.lanes.respawnTime() : this.assault ? this.assault.respawnTime(e) : RESPAWN_WAVE.base;
    this.waves = this.waves || { 0: -Infinity, 1: -Infinity };
    const left = this.waves[e.team] - w.time;
    if (left >= RESPAWN_WAVE.min && left <= base + RESPAWN_WAVE.extra) return left;
    this.waves[e.team] = w.time + base + RESPAWN_WAVE.extra;
    return base + RESPAWN_WAVE.extra;
  }

  // Conquest: lane units are driven here, damage near a turret draws its fire, and bots pick safe targets.
  think(w, e, dt) { return this.lanes ? this.lanes.think(w, e, dt) : null; }
  onDamage(w, src, t) { if (this.lanes) this.lanes.onDamage(w, src, t); }
  targetFor(w, e, range) { return this.lanes ? this.lanes.targetFor(w, e, range) : undefined; }

  spawnPointFor(w, e, n) { return this.assault ? this.assault.spawnPointFor(w, e, n) : null; }

  onKill(w, src, v) {
    if (this.assault) this.assault.onKill(w, src, v);
    if (this.lanes) {
      this.lanes.onKill(w, src, v);
      this.teamScore = { ...this.lanes.destroyed };
      if (this.lanes.winner !== null && w.matchState === 'live') this.end(w, this.lanes.winner);
    }
    if (v.carrying !== null && v.carrying !== undefined && w.flags[v.carrying]) {
      this.dropFlag(w, v.carrying, v.x, v.z);
      v.carrying = null;
    }
    if (src && isPlayer(src) && src.team !== v.team && isPlayer(v)) {
      src.score += 100;
      if (this.modeId === 'tdm' && (src.team === 0 || src.team === 1)) this.teamScore[src.team] += 1;
    }
  }

  objectiveFor(w, e) {
    if (this.modeId === 'koth') return this.points[0] || null;
    if (this.lanes) return this.lanes.objectiveFor(w, e);
    if (this.assault) return this.assault.objectiveFor(w, e);
    if (this.modeId === 'ctf') {
      const own = w.flags[e.team];
      const enemyFlag = w.flags[e.team === 0 ? 1 : 0];
      const home = { x: w.map.flags[e.team].x, z: w.map.flags[e.team].z };
      if (e.carrying !== null && e.carrying !== undefined) return { ...home, label: 'Carrying the flag home' };
      // Defenders recover their own flag: chase its carrier or touch it where it was dropped. Once our own
      // carrier is home and waiting (a capture needs our flag home), attackers join the recovery too;
      // otherwise both carriers sit at home and the match stalls until the time limit.
      const ourCarrier = enemyFlag && enemyFlag.carrier ? w.entities.get(enemyFlag.carrier) : null;
      const carrierWaiting = ourCarrier && dist(ourCarrier.x, ourCarrier.z, home.x, home.z) < 6;
      if (own && !own.atHome && (isDefender(w, e) || carrierWaiting)) {
        const c = own.carrier && w.entities.get(own.carrier);
        return c ? { x: c.x, z: c.z, label: `Chasing flag carrier ${c.name}` } : { x: own.x, z: own.z, label: 'Returning our dropped flag' };
      }
      // Attackers go for the enemy flag, or escort the teammate who carries it.
      if (enemyFlag && enemyFlag.carrier) {
        const c = w.entities.get(enemyFlag.carrier);
        if (c) return { x: c.x, z: c.z, label: `Escorting carrier ${c.name}` };
      }
      return enemyFlag ? { x: enemyFlag.x, z: enemyFlag.z, label: 'Going for the enemy flag' } : null;
    }
    return null;
  }

  // CTF: carriers barely fight and attackers stay on task; everyone else engages normally.
  engageRangeFor(w, e) {
    if (this.assault) return this.assault.engageRange(w, e);
    if (this.modeId !== 'ctf') return 16;
    if (e.carrying !== null && e.carrying !== undefined) return 3;
    // While an enemy carries our flag, bots going after him push through the midfield instead of brawling there.
    const own = w.flags[e.team];
    if (own && own.carrier) return 6;
    return isDefender(w, e) ? 16 : 6;
  }

  checkWin(w) {
    if (this.lanes) return this.lanes.winner === null ? undefined : this.lanes.winner;
    const limitKey = this.def.killLimit !== undefined ? 'killLimit' : this.def.capLimit !== undefined ? 'capLimit' : this.def.roundsToWin !== undefined ? 'roundsToWin' : 'scoreLimit';
    const limit = this.def[limitKey];
    for (const team of [0, 1]) {
      if (this.teamScore[team] >= limit) return team;
    }
    return undefined;
  }

  timeWinner(w) {
    if (this.teamScore[0] !== this.teamScore[1]) return this.teamScore[0] > this.teamScore[1] ? 0 : 1;
    if (this.lanes) { const a = this.lanes.standing(0), b = this.lanes.standing(1); if (Math.abs(a - b) > 1e-6) return a > b ? 0 : 1; }
    const kills = { 0: 0, 1: 0 };
    for (const e of w.entities.values()) if (isPlayer(e) && (e.team === 0 || e.team === 1)) kills[e.team] += e.kills;
    if (kills[0] !== kills[1]) return kills[0] > kills[1] ? 0 : 1;
    return 0;
  }

  end(w, winner) {
    if (this.ended) return;
    this.ended = true;
    w.matchState = 'ended';
    w.winner = winner;
    w.log.add('match_end', w.time, { winner, winnerName: TEAM_NAMES[winner], scores: { ...this.teamScore }, mode: this.modeId });
  }

  describe() {
    return {
      kind: 'mode', mode: this.modeId, modeName: this.def.name,
      scores: { 0: round2(this.teamScore[0]), 1: round2(this.teamScore[1]) },
      teams: { 0: TEAM_NAMES[0], 1: TEAM_NAMES[1] },
      matchTime: round2(this.matchTime), timeLimit: this.def.timeLimit,
      limit: this.def.killLimit ?? this.def.capLimit ?? this.def.scoreLimit ?? this.def.roundsToWin ?? (this.lanes ? this.lanes.turrets.length / 2 + 1 : undefined),
      lanes: this.lanes ? this.lanes.describe() : undefined,
      assault: this.assault ? this.assault.describe() : undefined,
      arena: this.def.oneLife ? {
        round: this.round, phase: this.phase, roundsToWin: this.def.roundsToWin,
        timer: round2(this.phase === 'fight' ? Math.max(0, this.def.roundTime - this.roundClock) : Math.max(0, this.phaseTimer)),
        alive: { ...this.alive }, last: this.lastRound,
      } : undefined,
      points: this.points.map((p) => ({ id: p.id, x: p.x, z: p.z, r: p.r, owner: p.owner, prog: round2(p.prog) })),
    };
  }
}
