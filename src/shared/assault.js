// Assault: attack and defend. One side attacks a chain of objectives in order against a clock while the
// other defends; then they swap. The second attacker must get further, or as far in less time. The second
// round ends as soon as it has beaten the first.
//
// Objective kinds: 'plant' (stand in the zone uncontested to plant a charge; it detonates after a fuse
// unless defenders stand on it uncontested long enough to defuse), 'destroy' (a power core the defenders
// own, which takes damage only while it is the current objective), 'hold' (attackers fill an upload bar
// by standing in the zone uncontested; contested, it pauses).
import { dist, round2 } from './geometry.js';
import { TEAM_NAMES } from './teams.js';

export const ASSAULT_RULES = {
  attackTime: 300, // seconds per attack
  plantTime: 5, fuse: 15, defuseTime: 4,
  holdTime: 15,
  powerHp: 5000,
  intermission: 6,
  respawn: { attack: 4, defend: 6 },
};

const isPlayer = (e) => e.kind === 'player' || e.kind === 'bot';

// Whether result a beats result b. A result is { stages, progress, time } where time is when its last
// stage fell (or the full attack time when none did).
export function beats(a, b) {
  if (a.stages !== b.stages) return a.stages > b.stages;
  if (a.stages < 3 && Math.abs(a.progress - b.progress) > 1e-6) return a.progress > b.progress;
  return a.time < b.time - 1e-6;
}

export class AssaultWar {
  constructor(w, mode) {
    if (!w.map.assault) throw new Error(`map ${w.map.id} has no assault layout`);
    this.w = w;
    this.mode = mode;
    this.def = w.map.assault;
    this.round = 0;
    this.phase = 'intermission';
    this.timer = 3; // a short lead-in before the first attack
    this.results = {}; // team -> result of its attack
    this.power = null;
  }

  get attacker() { return this.round === 2 ? 1 : 0; }
  get defender() { return this.attacker === 0 ? 1 : 0; }
  get current() { return this.def.stages[this.stage] || null; }

  startRound(w) {
    this.round += 1;
    this.phase = 'attack';
    this.stage = 0;
    this.clock = 0;
    this.lastStageAt = null;
    this.prog = 0; // plant or upload progress, seconds
    this.planted = false;
    this.fuse = 0;
    this.defuse = 0;
    // The power core belongs to whoever defends this round.
    if (this.power) w.entities.delete(this.power.id);
    const p = this.def.stages.find((s) => s.kind === 'destroy');
    if (p) {
      this.power = w.spawnEntity({ name: `${TEAM_NAMES[this.defender].split(' ')[0]} Power Core`, team: this.defender, kind: 'core', x: p.x, z: p.z, hp: ASSAULT_RULES.powerHp, radius: 1.8, invulnerable: true });
      Object.assign(this.power, { anchored: true, noCredit: true, assault: true });
    }
    w.telegraphs.length = 0;
    for (const pk of w.pickups) { pk.active = true; pk.timer = 0; }
    for (const e of w.entities.values()) {
      if (!isPlayer(e) || (e.team !== 0 && e.team !== 1)) continue;
      w.respawn(e);
      e.drive = 0;
    }
    w.matchState = 'live';
    // In the second round the clock is the time to beat when the first attack took everything.
    const first = this.results[0];
    this.limit = this.round === 2 && first && first.stages >= this.def.stages.length ? first.time : ASSAULT_RULES.attackTime;
    w.log.add('assault_round', w.time, { round: this.round, attacker: this.attacker, attackerName: TEAM_NAMES[this.attacker], limit: this.limit, toBeat: this.round === 2 ? first : null });
    this.announceStage(w);
  }

  announceStage(w) {
    const s = this.current;
    if (!s) return;
    if (s.kind === 'destroy' && this.power) this.power.invulnerable = false;
    w.log.add('assault_stage', w.time, { stage: this.stage, id: s.id, name: s.name, attacker: this.attacker });
  }

  step(w, dt) {
    if (this.mode.ended) return;
    if (this.phase === 'intermission') {
      this.timer -= dt;
      if (this.timer <= 0) this.startRound(w);
      return;
    }
    this.clock += dt;
    const s = this.current;
    if (s && s.kind === 'plant') this.stepPlant(w, s, dt);
    else if (s && s.kind === 'hold') this.stepHold(w, s, dt);
    // Round 2 ends the moment the second attacker has taken more objectives than the first.
    if (this.round === 2 && this.results[0] && this.stage > this.results[0].stages) return this.finishRound(w, 'beaten');
    if (this.stage >= this.def.stages.length) return this.finishRound(w, 'complete');
    if (this.clock >= this.limit) return this.finishRound(w, 'time');
  }

  presence(w, s) {
    const c = { a: [], d: [] };
    for (const e of w.entities.values()) {
      if (!e.alive || !isPlayer(e) || dist(e.x, e.z, s.x, s.z) > s.r) continue;
      if (e.team === this.attacker) c.a.push(e); else if (e.team === this.defender) c.d.push(e);
    }
    return c;
  }

  stepPlant(w, s, dt) {
    const c = this.presence(w, s);
    if (!this.planted) {
      if (c.a.length && !c.d.length) this.prog += dt;
      else if (!c.a.length) this.prog = Math.max(0, this.prog - dt);
      if (this.prog >= ASSAULT_RULES.plantTime) {
        this.planted = true;
        this.fuse = ASSAULT_RULES.fuse;
        this.defuse = 0;
        for (const e of c.a) e.score += 150;
        w.log.add('charge_planted', w.time, { stage: this.stage, by: c.a[0] ? c.a[0].id : null, fuse: this.fuse, attacker: this.attacker });
      }
      return;
    }
    this.fuse -= dt;
    if (c.d.length && !c.a.length) this.defuse += dt;
    else if (!c.d.length) this.defuse = Math.max(0, this.defuse - dt);
    if (this.defuse >= ASSAULT_RULES.defuseTime) {
      this.planted = false;
      this.prog = 0;
      this.defuse = 0;
      for (const e of c.d) e.score += 150;
      w.log.add('charge_defused', w.time, { stage: this.stage, by: c.d[0] ? c.d[0].id : null, defender: this.defender });
      return;
    }
    if (this.fuse <= 0) {
      w.log.add('charge_detonated', w.time, { stage: this.stage });
      this.completeStage(w);
    }
  }

  stepHold(w, s, dt) {
    const c = this.presence(w, s);
    if (c.a.length && !c.d.length) {
      this.prog += dt;
      for (const e of c.a) e.score += dt * 10;
    }
    if (this.prog >= ASSAULT_RULES.holdTime) this.completeStage(w);
  }

  completeStage(w) {
    const s = this.current;
    this.lastStageAt = this.clock;
    w.log.add('objective_done', w.time, { stage: this.stage, id: s.id, name: s.name, attacker: this.attacker, clock: round2(this.clock) });
    this.stage += 1;
    this.prog = 0;
    this.planted = false;
    this.fuse = 0;
    this.defuse = 0;
    this.announceStage(w);
  }

  onKill(w, src, v) {
    if (v === this.power && this.current && this.current.kind === 'destroy') {
      if (src && isPlayer(src)) src.score += 200;
      this.completeStage(w);
    }
  }

  // The attack so far: stages taken, progress on the current one (0..1), and when the last stage fell.
  result() {
    const n = this.def.stages.length;
    const s = this.current;
    let progress = 0;
    if (s && s.kind === 'plant') progress = this.planted ? 0.5 + 0.5 * (1 - this.fuse / ASSAULT_RULES.fuse) : 0.5 * Math.min(1, this.prog / ASSAULT_RULES.plantTime);
    else if (s && s.kind === 'hold') progress = Math.min(1, this.prog / ASSAULT_RULES.holdTime);
    else if (s && s.kind === 'destroy' && this.power) progress = 1 - Math.max(0, this.power.hp) / this.power.maxHp;
    const done = this.stage >= n;
    return { stages: Math.min(n, this.stage), progress: done ? 0 : round2(progress), time: round2(done ? this.clock : this.lastStageAt ?? this.clock) };
  }

  finishRound(w, reason) {
    const r = this.result();
    this.results[this.attacker] = r;
    this.mode.teamScore[this.attacker] = r.stages;
    w.log.add('assault_end', w.time, { round: this.round, attacker: this.attacker, attackerName: TEAM_NAMES[this.attacker], reason, result: r });
    if (this.round === 1) {
      this.phase = 'intermission';
      this.timer = ASSAULT_RULES.intermission;
      w.matchState = 'waiting';
      if (this.power) this.power.invulnerable = true;
      return;
    }
    const a = this.results[0], b = this.results[1];
    const winner = beats(b, a) ? 1 : beats(a, b) ? 0 : this.mode.timeWinner(w);
    this.mode.end(w, winner);
  }

  respawnTime(e) { return e.team === this.attacker ? ASSAULT_RULES.respawn.attack : ASSAULT_RULES.respawn.defend; }

  spawnPointFor(w, e, n) {
    if (e.team !== 0 && e.team !== 1) return null;
    const stage = Math.min(this.stage || 0, this.def.stages.length - 1);
    const set = e.team === this.attacker ? this.def.attack[stage] : this.def.defend[stage];
    if (!set) return null;
    // Team 1 attacking in round 2 still comes from the south: spawns belong to the role, not the team.
    return set[n % set.length];
  }

  // Bots: attackers go for the current objective, defenders guard it (and rush a planted charge).
  objectiveFor(w, e) {
    const s = this.current;
    if (!s || this.phase !== 'attack') return null;
    const attacking = e.team === this.attacker;
    if (s.kind === 'destroy' && this.power) {
      // Defenders hold in front of their core; attackers go at it.
      return attacking ? { x: this.power.x, z: this.power.z, label: `Attacking the ${this.power.name}` } : { x: this.power.x - 4, z: this.power.z + 4, label: `Guarding the ${this.power.name}` };
    }
    const verb = s.kind === 'plant' ? (attacking ? (this.planted ? 'Guarding the charge' : 'Planting the charge') : (this.planted ? 'Defusing the charge' : 'Holding the gate')) : attacking ? 'Uploading at the terminal' : 'Holding the vault';
    return { x: s.x, z: s.z, label: verb };
  }

  engageRange(w, e) { return e.team === this.attacker ? 10 : 18; }

  describe() {
    const s = this.current;
    return {
      round: this.round, phase: this.phase, attacker: this.attacker, defender: this.defender,
      stage: this.stage || 0,
      stages: this.def.stages.map((x, i) => ({ id: x.id, name: x.name, kind: x.kind, x: x.x, z: x.z, r: x.r || null, done: i < (this.stage || 0) ? 1 : 0 })),
      current: s ? s.name : null,
      planted: this.planted ? 1 : 0,
      fuse: round2(Math.max(0, this.fuse || 0)), defuse: round2(this.defuse || 0),
      prog: round2(this.prog || 0), need: s ? (s.kind === 'plant' ? (this.planted ? ASSAULT_RULES.defuseTime : ASSAULT_RULES.plantTime) : s.kind === 'hold' ? ASSAULT_RULES.holdTime : 1) : 1,
      power: this.power ? { hp: Math.round(this.power.hp), mhp: this.power.maxHp, iv: this.power.invulnerable ? 1 : 0 } : null,
      timer: round2(this.phase === 'attack' ? Math.max(0, this.limit - this.clock) : Math.max(0, this.timer)),
      results: { ...this.results },
      toBeat: this.round === 2 ? this.results[0] || null : null,
    };
  }
}
