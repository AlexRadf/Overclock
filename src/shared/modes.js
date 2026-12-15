// PvP mode controllers: Team Deathmatch, King of the Hill, Capture the Flag, Conquest.
// Each is a world controller with step, onKill, objectiveFor and describe hooks.
import { dist, round2 } from './geometry.js';
import { TEAM_NAMES } from './teams.js';

export const MODES = {
  tdm: { id: 'tdm', name: 'Team Deathmatch', killLimit: 25, timeLimit: 600, slots: 8 },
  koth: { id: 'koth', name: 'King of the Hill', scoreLimit: 100, timeLimit: 600, slots: 8 },
  ctf: { id: 'ctf', name: 'Capture the Flag', capLimit: 3, timeLimit: 900, slots: 8 },
  conquest: { id: 'conquest', name: 'Conquest', scoreLimit: 200, timeLimit: 900, slots: 8 },
};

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
  }

  onAttach(w) {
    this.w = w;
    w.mode = this;
    if (this.modeId === 'koth' || this.modeId === 'conquest') {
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
    if (w.matchState !== 'live') return;
    this.matchTime += dt;
    if (this.modeId === 'koth') this.stepKoth(w, dt);
    else if (this.modeId === 'conquest') this.stepConquest(w, dt);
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

  stepConquest(w, dt) {
    for (const p of this.points) {
      const c = this.presence(w, p);
      if (c[0] > 0 && c[1] === 0 && p.owner !== 0) this.progress(w, p, 0, dt);
      else if (c[1] > 0 && c[0] === 0 && p.owner !== 1) this.progress(w, p, 1, dt);
      else p.prog = Math.max(0, p.prog - dt);
      if (p.owner !== null) this.teamScore[p.owner] += dt;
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

  onKill(w, src, v) {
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
    if (this.modeId === 'conquest') {
      let best = null, bd = Infinity;
      for (const p of this.points) {
        if (p.owner === e.team) continue;
        const d = dist(e.x, e.z, p.x, p.z);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }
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
    if (this.modeId !== 'ctf') return 16;
    if (e.carrying !== null && e.carrying !== undefined) return 3;
    // While an enemy carries our flag, bots going after him push through the midfield instead of brawling there.
    const own = w.flags[e.team];
    if (own && own.carrier) return 6;
    return isDefender(w, e) ? 16 : 6;
  }

  checkWin(w) {
    const limitKey = this.def.killLimit !== undefined ? 'killLimit' : this.def.capLimit !== undefined ? 'capLimit' : 'scoreLimit';
    const limit = this.def[limitKey];
    for (const team of [0, 1]) {
      if (this.teamScore[team] >= limit) return team;
    }
    return undefined;
  }

  timeWinner(w) {
    if (this.teamScore[0] !== this.teamScore[1]) return this.teamScore[0] > this.teamScore[1] ? 0 : 1;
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
      limit: this.def.killLimit ?? this.def.capLimit ?? this.def.scoreLimit,
      points: this.points.map((p) => ({ id: p.id, x: p.x, z: p.z, r: p.r, owner: p.owner, prog: round2(p.prog) })),
    };
  }
}
