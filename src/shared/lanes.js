// Lane war for Conquest (MOBA style). Minion waves walk three lanes and fight whatever they meet; a turret
// guards each lane and a core sits in each base. The core cannot be hurt until one of its team's turrets
// has fallen. Destroying the enemy core wins. Bots hold a lane: they follow their minion wave, fight
// enemies near it, and hit structures only while minions are taking the turret's fire.
import { dist, round2 } from './geometry.js';
import { TEAM_NAMES } from './teams.js';

export const LANES = ['top', 'mid', 'bot'];
export const LANE_NAMES = { top: 'Top', mid: 'Mid', bot: 'Bottom' };
export const MINIONS = {
  lancer: { id: 'lancer', name: 'Lancer', hp: 450, damage: 30, range: 1.6, interval: 1, speed: 4, radius: 0.45 },
  spotter: { id: 'spotter', name: 'Spotter', hp: 300, damage: 36, range: 7, interval: 1.5, speed: 4, radius: 0.4 },
};
export const WAVE = ['lancer', 'lancer', 'lancer', 'spotter'];
export const LANE_RULES = {
  firstWave: 3, // seconds into the match
  waveEvery: 30,
  minionCap: 48, // per team, alive at once
  aggro: 7, // a minion picks up targets this close
  leash: 10, // and lets them go beyond this
  turret: { hp: 3000, range: 9, damage: 160, interval: 1, radius: 1.4 },
  core: { hp: 5000, range: 10, damage: 130, interval: 1, radius: 2 },
  // Once a lane's enemy turret is down, the waves pushing that lane come out empowered: the reward that
  // turns a broken lane into pressure on the core.
  empowered: { hp: 1.4, damage: 1.4, extra: 1 },
  diveMemory: 2, // seconds a turret remembers who hit one of its team's contractors
  respawnBase: 3, respawnPerMinute: 1, respawnCap: 15,
};
const SLOT = [-1.2, 0, 1.2, 0]; // a minion's sideways offset from the lane line, by its place in the wave

const isPlayer = (e) => e.kind === 'player' || e.kind === 'bot';
const isStructure = (e) => e.kind === 'turret' || e.kind === 'core';
const other = (t) => (t === 0 ? 1 : 0);

export class LaneWar {
  constructor(w) {
    if (!w.map.lanes) throw new Error(`map ${w.map.id} has no lanes`);
    this.w = w;
    this.waveTimer = LANE_RULES.firstWave;
    this.waves = 0;
    this.winner = null;
    this.destroyed = { 0: 0, 1: 0 }; // structures each team has destroyed
    this.paths = {};
    for (const lane of LANES) this.paths[lane] = { 0: walkPath(w.map.lanes[lane]), 1: walkPath([...w.map.lanes[lane]].reverse()) };
    this.turrets = [];
    for (const t of w.map.turrets) {
      const e = w.spawnEntity({ name: `${TEAM_NAMES[t.team].split(' ')[0]} ${LANE_NAMES[t.lane]} Turret`, team: t.team, kind: 'turret', x: t.x, z: t.z, hp: LANE_RULES.turret.hp, radius: LANE_RULES.turret.radius });
      Object.assign(e, { lane: t.lane, anchored: true, noCredit: true, attackCd: 0, ...pick(LANE_RULES.turret) });
      this.turrets.push(e);
    }
    this.cores = {};
    for (const team of [0, 1]) {
      const c = w.map.cores[team];
      const e = w.spawnEntity({ name: `${TEAM_NAMES[team]} Core`, team, kind: 'core', x: c.x, z: c.z, hp: LANE_RULES.core.hp, radius: LANE_RULES.core.radius, invulnerable: true });
      Object.assign(e, { anchored: true, noCredit: true, attackCd: 0, ...pick(LANE_RULES.core) });
      this.cores[team] = e;
    }
  }

  step(w, dt, matchTime) {
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) { this.waveTimer += LANE_RULES.waveEvery; this.spawnWave(w); }
    // The fallen are cleared away once the client has had a moment to show them dropping.
    for (const e of [...w.entities.values()]) if (e.kind === 'minion' && !e.alive && w.time - e.diedAt > 1.5) w.entities.delete(e.id);
    this.matchTime = matchTime;
  }

  spawnWave(w) {
    this.waves++;
    for (const team of [0, 1]) {
      let alive = 0;
      for (const e of w.entities.values()) if (e.kind === 'minion' && e.alive && e.team === team) alive++;
      if (alive + LANES.length * WAVE.length > LANE_RULES.minionCap) continue;
      for (const lane of LANES) {
        const path = this.paths[lane][team];
        const broken = !this.turrets.some((t) => t.team !== team && t.lane === lane && t.alive);
        const boost = broken ? LANE_RULES.empowered : null;
        const wave = boost ? [...WAVE, ...Array(boost.extra).fill('lancer')] : WAVE;
        wave.forEach((type, i) => {
          const m = MINIONS[type];
          const back = i * 1.4; // the wave spawns in a short column
          const p = path.pts[0], q = path.pts[1];
          const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
          const e = w.spawnEntity({ name: `${TEAM_NAMES[team].split(' ')[0]} ${boost ? 'Empowered ' : ''}${m.name}`, team, kind: 'minion', x: p.x - ((q.x - p.x) / len) * back, z: p.z - ((q.z - p.z) / len) * back, hp: Math.round(m.hp * (boost ? boost.hp : 1)), radius: m.radius * (boost ? 1.15 : 1), speed: m.speed });
          Object.assign(e, { minion: type, empowered: !!boost, lane, wp: 1, slot: SLOT[i % SLOT.length], attack: Math.round(m.damage * (boost ? boost.damage : 1)), attackRange: m.range, attackInterval: m.interval, attackCd: 0, noCredit: true, quiet: true });
        });
      }
    }
    w.log.add('wave', w.time, { n: this.waves });
  }

  // Minions walk and fight; turrets and cores shoot. Returns the movement input for a minion.
  think(w, e, dt) {
    e.attackCd = Math.max(0, (e.attackCd || 0) - dt);
    if (isStructure(e)) { this.structureThink(w, e); return null; }
    if (e.kind === 'minion') return this.minionThink(w, e);
    return null;
  }

  minionThink(w, e) {
    const out = { dx: 0, dz: 0, jump: false };
    let t = e.target ? w.entities.get(e.target) : null;
    if (t && (!t.alive || t.invulnerable || dist(e.x, e.z, t.x, t.z) > LANE_RULES.leash)) t = null;
    // Minions prefer minions, then structures, then contractors; they re-pick when their target is a contractor.
    if (!t || isPlayer(t)) {
      const best = { m: null, s: null, p: null }, bd = { m: LANE_RULES.aggro, s: LANE_RULES.aggro + 2, p: LANE_RULES.aggro };
      for (const o of w.entities.values()) {
        if (!o.alive || o.team === e.team || (o.team !== 0 && o.team !== 1) || o.invulnerable) continue;
        const cls = o.kind === 'minion' ? 'm' : isStructure(o) ? 's' : isPlayer(o) ? 'p' : null;
        if (!cls) continue;
        const d = dist(e.x, e.z, o.x, o.z) - o.radius;
        if (d <= bd[cls]) { best[cls] = o; bd[cls] = d; }
      }
      const pick2 = best.m || best.s || (t && t.alive ? t : best.p);
      if (pick2) { t = pick2; e.target = t.id; } else e.target = null;
    }
    if (t) {
      const d = dist(e.x, e.z, t.x, t.z);
      e.yaw = Math.atan2(t.x - e.x, t.z - e.z);
      if (d <= e.attackRange + t.radius + e.radius) {
        e.intent = `Attacking ${t.name}`;
        if (e.attackCd <= 0) { e.attackCd = e.attackInterval; w.damage(e, t, e.attack, { id: e.minion, name: MINIONS[e.minion].name }); }
        return out;
      }
      e.intent = `Closing on ${t.name}`;
      return { dx: (t.x - e.x) / d, dz: (t.z - e.z) / d, jump: false };
    }
    // Walk the lane, held a little to one side so a wave reads as a group rather than a single file.
    const path = this.paths[e.lane][e.team];
    const pts = path.pts;
    if (e.wp >= pts.length) { e.intent = 'At the enemy core'; return out; }
    const p = pts[e.wp], prev = pts[e.wp - 1];
    const len = Math.hypot(p.x - prev.x, p.z - prev.z) || 1;
    const nx = -(p.z - prev.z) / len, nz = (p.x - prev.x) / len;
    const gx = p.x + nx * e.slot, gz = p.z + nz * e.slot;
    const d = dist(e.x, e.z, gx, gz);
    if (d < 1.5 && e.wp < pts.length - 1) e.wp++;
    e.intent = `Marching ${LANE_NAMES[e.lane].toLowerCase()} lane`;
    if (d < 0.3) return out;
    return { dx: (gx - e.x) / d, dz: (gz - e.z) / d, jump: false };
  }

  // A turret (or core) keeps its target while it is in range, but switches at once to an enemy contractor who
  // has just hit one of its team's contractors nearby. Otherwise minions come first, then contractors.
  structureThink(w, e) {
    const inRange = (o) => o && o.alive && o.team !== e.team && (o.team === 0 || o.team === 1) && !o.invulnerable && dist(e.x, e.z, o.x, o.z) <= e.range + o.radius;
    let t = e.target ? w.entities.get(e.target) : null;
    if (!inRange(t)) t = null;
    let diver = null, minion = null, player = null, dm = Infinity, dp = Infinity;
    for (const o of w.entities.values()) {
      if (!inRange(o) || isStructure(o)) continue;
      const d = dist(e.x, e.z, o.x, o.z);
      if (isPlayer(o)) {
        if (o.dove && o.dove.team === e.team && o.dove.until >= w.time) diver = diver || o;
        if (d < dp) { dp = d; player = o; }
      } else if (o.kind === 'minion' && d < dm) { dm = d; minion = o; }
    }
    if (diver) t = diver;
    else if (!t) t = minion || player;
    e.target = t ? t.id : null;
    e.intent = t ? `Firing on ${t.name}` : 'Watching the lane';
    if (t) {
      e.yaw = Math.atan2(t.x - e.x, t.z - e.z);
      if (e.attackCd <= 0) { e.attackCd = e.interval; w.damage(e, t, e.damage, { id: e.kind === 'core' ? 'core_beam' : 'turret_bolt', name: e.kind === 'core' ? 'Core Beam' : 'Turret' }); }
    }
  }

  // An enemy contractor hitting one of our contractors near our structure draws its fire.
  onDamage(w, src, t) {
    if (!src || !t || !isPlayer(src) || !isPlayer(t) || src.team === t.team) return;
    for (const s of [...this.turrets, this.cores[t.team]]) {
      if (s.alive && s.team === t.team && dist(s.x, s.z, t.x, t.z) <= s.range + 2) { src.dove = { team: t.team, until: w.time + LANE_RULES.diveMemory }; return; }
    }
  }

  onKill(w, src, v) {
    if (v.kind === 'minion') {
      v.diedAt = w.time;
      if (src && isPlayer(src) && src.team !== v.team) src.score += 10; // a last hit
      return;
    }
    if (!isStructure(v)) return;
    const by = other(v.team);
    this.destroyed[by] += 1;
    if (src && isPlayer(src)) src.score += v.kind === 'core' ? 300 : 150;
    // Every contractor on the side that took it down shares in a structure.
    for (const e of w.entities.values()) if (isPlayer(e) && e.team === by && e !== src) e.score += 50;
    w.log.add('structure_down', w.time, { id: v.id, kind: v.kind, lane: v.lane || null, team: v.team, by, name: v.name, killer: src ? src.id : null });
    if (v.kind === 'turret' && this.cores[v.team].invulnerable) {
      this.cores[v.team].invulnerable = false;
      w.log.add('core_exposed', w.time, { team: v.team, teamName: TEAM_NAMES[v.team] });
    }
    if (v.kind === 'core') this.winner = by;
  }

  // Health left in a team's structures, as a share of full (a time-limit tiebreak).
  standing(team) {
    let hp = 0, max = 0;
    for (const s of [...this.turrets.filter((t) => t.team === team), this.cores[team]]) { hp += Math.max(0, s.hp); max += s.maxHp; }
    return max ? hp / max : 0;
  }

  // Respawn time grows as the match goes on, so late fights matter more.
  respawnTime() {
    const r = LANE_RULES;
    return Math.min(r.respawnCap, r.respawnBase + Math.floor((this.matchTime || 0) / 60) * r.respawnPerMinute);
  }

  // Bot lane assignment: each team's contractors, in id order, take mid, top, bottom, mid...
  laneOf(w, e) {
    if (e.laneAssign) return e.laneAssign;
    const order = ['mid', 'top', 'bot'];
    let rank = 0;
    const n = (x) => Number(String(x.id).replace(/\D/g, ''));
    for (const o of w.entities.values()) if (o !== e && isPlayer(o) && o.team === e.team && n(o) < n(e)) rank++;
    return order[rank % order.length];
  }

  // A bot's objective: the front of its lane's minion wave, or its own turret (core if the turret is down)
  // when no wave is out.
  objectiveFor(w, e) {
    const lane = this.laneOf(w, e);
    let front = null, best = -1;
    for (const o of w.entities.values()) {
      if (o.kind !== 'minion' || !o.alive || o.team !== e.team || o.lane !== lane) continue;
      const pts = this.paths[lane][e.team].pts, p = pts[Math.min(o.wp, pts.length - 1)];
      const prog = o.wp * 1000 - dist(o.x, o.z, p.x, p.z);
      if (prog > best) { best = prog; front = o; }
    }
    if (front) {
      // Stay just behind the wave.
      const back = 2.5, yaw = front.yaw || 0;
      return { x: front.x - Math.sin(yaw) * back, z: front.z - Math.cos(yaw) * back, label: `Pushing ${LANE_NAMES[lane].toLowerCase()} lane with the wave` };
    }
    const own = this.turrets.find((t) => t.team === e.team && t.lane === lane && t.alive);
    const at = own || this.cores[e.team];
    const toward = this.cores[other(e.team)];
    const d = dist(at.x, at.z, toward.x, toward.z) || 1;
    return { x: at.x + ((toward.x - at.x) / d) * 3, z: at.z + ((toward.z - at.z) / d) * 3, label: `Holding ${LANE_NAMES[lane].toLowerCase()} lane at ${own ? 'our turret' : 'our core'}` };
  }

  // Who a bot fights. It stays out of an enemy structure's reach unless its minions are soaking the fire.
  targetFor(w, e, range) {
    const threats = [...this.turrets, this.cores[0], this.cores[1]].filter((s) => s.alive && s.team !== e.team);
    const tanked = (s) => {
      for (const o of w.entities.values()) if (o.kind === 'minion' && o.alive && o.team === e.team && dist(o.x, o.z, s.x, s.z) <= s.range) return true;
      return false;
    };
    const unsafe = (x, z) => threats.some((s) => dist(x, z, s.x, s.z) <= s.range + 2 && !tanked(s));
    let player = null, minion = null, structure = null, dp = range, dm = 16, ds = range;
    for (const o of w.entities.values()) {
      if (!o.alive || o.team === e.team || (o.team !== 0 && o.team !== 1) || o.invulnerable) continue;
      const d = dist(e.x, e.z, o.x, o.z);
      if (isStructure(o)) { if (d < ds && tanked(o)) { ds = d; structure = o; } continue; }
      if (unsafe(o.x, o.z)) continue;
      if (isPlayer(o) && d < dp) { dp = d; player = o; }
      else if (o.kind === 'minion' && d < dm) { dm = d; minion = o; }
    }
    if (player && dp <= 12) return player;
    return structure || minion || player || null;
  }

  describe() {
    const s = (e) => ({ id: e.id, team: e.team, lane: e.lane || null, hp: Math.round(e.hp), mhp: e.maxHp, a: e.alive ? 1 : 0, iv: e.invulnerable ? 1 : 0 });
    return {
      turrets: this.turrets.map(s),
      cores: { 0: s(this.cores[0]), 1: s(this.cores[1]) },
      wave: round2(Math.max(0, this.waveTimer)), waves: this.waves,
      destroyed: { ...this.destroyed },
    };
  }
}

function pick(r) { return { range: r.range, damage: r.damage, interval: r.interval }; }

function walkPath(pts) { return { pts: pts.map((p) => ({ x: p.x, z: p.z })) }; }
