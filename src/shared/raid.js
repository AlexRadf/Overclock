// Raid controller: a chain of bosses for one squad. Foreman Vex has three phases (66% and 33% thresholds),
// a coolant hazard, a proc, a crit and variable damage. Wipe resets the squad's run. Clear times are recorded per team.
// The controller is scoped to one squad (a team id and a boss position), so a race instance runs two of them.
// Bosses target every squad member, bots included.
import { TEAM_BOSS } from './teams.js';
import { dist } from './geometry.js';

export const RAID_BOSSES = [
  { id: 'foreman_vex', name: 'Foreman Vex', hp: 12000, cleave: 180, slam: 260, interval: 2.5, hazardInterval: 9 },
  { id: 'dock_warden', name: 'Dock Warden', hp: 9000, cleave: 150, slam: 0, interval: 3.0, hazardInterval: 12 },
];

export const RAID_RULES = {
  critChance: 0.1,
  procChance: 0.15,
  procDamage: 220,
  hazardDamage: 400,
  hazardRadius: 3,
  hazardWindup: 2,
  varMin: 0.8,
  varMax: 1.2,
};

export class RaidController {
  constructor({ bosses = RAID_BOSSES, team = 2, teamName = 'Contract Party', leaderboard = null, rules = RAID_RULES, bossAt = null, ownsMatch = true } = {}) {
    this.bosses = bosses;
    this.team = team;
    this.teamName = teamName;
    this.leaderboard = leaderboard;
    this.rules = rules;
    this.bossAt = bossAt;
    // A solo dungeon ends the match on a clear. In a race the race controller decides when the match ends.
    this.ownsMatch = ownsMatch;
    this.boss = null;
    this.bossIndex = 0;
    this.attempt = 1;
    this.wipes = 0;
    this.attemptStart = 0;
    this.clearTime = null;
    this.cleared = false;
    this.onClear = null;
    this.w = null;
    this.phaseLog = [];
  }

  get bossDef() { return this.bosses[this.bossIndex]; }

  onAttach(w) {
    this.w = w;
    this.spawnBoss(w);
  }

  spawnBoss(w) {
    if (this.boss) w.entities.delete(this.boss.id);
    const def = this.bossDef;
    const map = this.bossAt || w.map.boss || { x: 0, z: -6 };
    const e = w.spawnEntity({ name: def.name, team: TEAM_BOSS, kind: 'boss', x: map.x, z: map.z, hp: def.hp, radius: 1.6 });
    e.bossId = def.id;
    e.unstoppable = true;
    e.phase = 1;
    e.phaseFired = { 2: false, 3: false };
    e.attackTimer = def.interval;
    e.hazardTimer = def.hazardInterval;
    e.attacks = 0;
    this.boss = e;
    e.squad = this.team;
    w.log.add('boss_spawn', w.time, { boss: def.id, attempt: this.attempt, squad: this.team });
  }

  // Every member of this squad, humans and bots alike.
  players(w) { return w.players().filter((p) => p.team === this.team); }

  // Starts the run clock (called when the instance goes live).
  start(w) { this.attemptStart = w.time; }

  variance(base) {
    const r = this.rules;
    return Math.round(base * (r.varMin + this.w.rng() * (r.varMax - r.varMin)));
  }

  step(w, dt) {
    if (w.matchState !== 'live' || !this.boss || this.cleared) return;
    const boss = this.boss;
    const players = this.players(w);
    if (players.length > 0 && players.every((p) => !p.alive)) {
      return this.wipe(w);
    }
    if (!boss.alive) return;
    const def = this.bossDef;
    const frac = boss.hp / boss.maxHp;
    if (frac <= 0.66 && !boss.phaseFired[2]) this.setPhase(w, 2, frac);
    if (frac <= 0.33 && !boss.phaseFired[3]) this.setPhase(w, 3, frac);

    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      const speedup = boss.phase === 3 ? 0.7 : 1;
      boss.attackTimer = def.interval * speedup;
      this.attack(w, boss, def);
    }
    boss.hazardTimer -= dt;
    if (boss.hazardTimer <= 0) {
      boss.hazardTimer = def.hazardInterval * (boss.phase === 3 ? 0.75 : 1);
      this.hazard(w, boss);
    }
    const slamNext = def.slam && boss.phase >= 2 ? ` · slam on attack ${3 - (boss.attacks % 3)}` : '';
    boss.intent = `Phase ${boss.phase} · cleave in ${Math.max(0, boss.attackTimer).toFixed(1)}s · coolant in ${Math.max(0, boss.hazardTimer).toFixed(1)}s${slamNext}`;
  }

  setPhase(w, phase, frac) {
    this.boss.phase = phase;
    this.boss.phaseFired[phase] = true;
    this.phaseLog.push({ attempt: this.attempt, phase });
    w.log.add('phase', w.time, { squad: this.team, boss: this.bossDef.id, phase, hpFraction: Math.round(frac * 100) / 100, attempt: this.attempt });
  }

  attack(w, boss, def) {
    boss.attacks++;
    const targets = this.players(w).filter((p) => p.alive && dist(boss.x, boss.z, p.x, p.z) <= 4.5);
    for (const p of targets) this.hit(w, boss, p, this.variance(def.cleave), 'Cleave');
    if (def.slam && boss.phase >= 2 && boss.attacks % 3 === 0) {
      const near = this.players(w).filter((p) => p.alive).sort((a, b) => dist(boss.x, boss.z, a.x, a.z) - dist(boss.x, boss.z, b.x, b.z))[0];
      if (near) {
        const dmg = this.variance(def.slam);
        w.addTelegraph({
          x: near.x, z: near.z, r: 4, rem: 2, total: 2, kind: 'boss', team: TEAM_BOSS, owner: boss.id,
          onResolve: () => {
            if (!this.casterLive(boss)) return;
            for (const p of this.players(w)) {
              if (p.alive && dist(p.x, p.z, near.x, near.z) <= 4 + p.radius) this.hit(w, boss, p, dmg, 'Piston Slam');
            }
          },
        });
      }
    }
  }

  // A telegraph lands only if the boss that cast it is still the live boss: one that died
  // (possibly the last boss of the chain) or was replaced by a wipe reset leaves it to fizzle.
  casterLive(boss) { return !!boss && boss.alive && boss === this.boss && !!this.bossDef; }

  hit(w, boss, p, base, weapon) {
    let dmg = base;
    let crit = false;
    if (this.w.rng() < this.rules.critChance) { dmg *= 2; crit = true; }
    w.damage(boss, p, dmg, { id: weapon.toLowerCase().replace(/\s+/g, '_'), name: weapon }, { crit });
    if (crit) w.log.add('crit', w.time, { boss: this.bossDef.id, dst: p.id, amount: dmg });
    if (this.w.rng() < this.rules.procChance) {
      const others = this.players(w).filter((o) => o.alive);
      if (others.length) {
        const target = others[Math.floor(this.w.rng() * others.length)];
        w.log.add('proc', w.time, { boss: this.bossDef.id, dst: target.id });
        w.damage(boss, target, this.rules.procDamage, { id: 'arc_proc', name: 'Arc Proc' });
      }
    }
  }

  hazard(w, boss) {
    const alive = this.players(w).filter((p) => p.alive);
    if (!alive.length) return;
    const spot = alive[Math.floor(this.w.rng() * alive.length)];
    const { x, z } = spot;
    w.log.add('hazard_warn', w.time, { boss: this.bossDef.id, x, z });
    w.addTelegraph({
      x, z, r: this.rules.hazardRadius, rem: this.rules.hazardWindup, total: this.rules.hazardWindup, kind: 'hazard', team: TEAM_BOSS, owner: boss.id,
      onResolve: () => {
        if (!this.casterLive(boss)) return;
        let hit = 0;
        for (const p of this.players(w)) {
          if (p.alive && dist(p.x, p.z, x, z) <= this.rules.hazardRadius + p.radius) {
            hit++;
            w.damage(boss, p, this.rules.hazardDamage, { id: 'coolant_spill', name: 'Coolant Spill' });
          }
        }
        w.log.add('hazard', w.time, { boss: this.bossDef.id, hit });
      },
    });
  }

  onKill(w, src, v) {
    if (v !== this.boss || !this.boss) return;
    const def = this.bossDef;
    const t = w.time - this.attemptStart;
    w.log.add('boss_down', w.time, { squad: this.team, team: this.teamName, boss: def.id, attempt: this.attempt, sinceStart: Math.round(t * 100) / 100 });
    this.recordTime(def.id, t, w);
    this.bossIndex++;
    if (this.bossIndex < this.bosses.length) {
      this.spawnBoss(w);
      return;
    }
    this.clearTime = w.time - this.attemptStart;
    this.cleared = true;
    this.recordTime('raid_clear', this.clearTime, w);
    w.log.add('raid_clear', w.time, { squad: this.team, attempt: this.attempt, clearTime: Math.round(this.clearTime * 100) / 100, team: this.teamName });
    if (this.ownsMatch) w.matchState = 'cleared';
    if (this.onClear) this.onClear(this);
  }

  recordTime(key, time, w) {
    if (!this.leaderboard) return;
    const members = this.players(w).map((p) => p.name);
    this.leaderboard.record({ key, team: this.teamName, members, time });
  }

  wipe(w) {
    this.wipes++;
    w.log.add('wipe', w.time, { squad: this.team, team: this.teamName, attempt: this.attempt, boss: this.bossDef.id });
    this.attempt++;
    this.bossIndex = 0;
    // Only this squad's boss telegraphs go; a rival squad's fight carries on.
    const bossId = this.boss ? this.boss.id : null;
    for (let i = w.telegraphs.length - 1; i >= 0; i--) if (w.telegraphs[i].owner === bossId) w.telegraphs.splice(i, 1);
    this.spawnBoss(w);
    this.attemptStart = w.time;
    for (const p of this.players(w)) if (!p.alive) w.respawn(p);
  }

  // Squad bots head for their boss.
  objectiveFor(w, e) {
    if (e.team !== this.team || !this.boss || !this.boss.alive || this.cleared) return null;
    return this.boss;
  }

  describe(w) {
    const def = this.bossDef;
    const members = this.players(w);
    return {
      kind: 'raid', squad: this.team, team: this.teamName, boss: def ? def.name : null, bossId: def ? def.id : null,
      bossNumber: Math.min(this.bossIndex + 1, this.bosses.length),
      bossesDown: this.bossIndex, totalBosses: this.bosses.length,
      phase: this.boss && !this.cleared ? this.boss.phase : 0,
      hpFraction: this.boss && this.boss.maxHp && !this.cleared ? Math.round((this.boss.hp / this.boss.maxHp) * 100) / 100 : 0,
      attempt: this.attempt, wipes: this.wipes,
      cleared: this.cleared, clearTime: this.clearTime,
      raidTime: Math.round(((this.cleared ? this.clearTime + this.attemptStart : w.time) - this.attemptStart) * 100) / 100,
      members: members.length, alive: members.filter((p) => p.alive).length, bots: members.filter((p) => p.kind === 'bot').length,
    };
  }
}
