// Instance controller: one squad's run through a dungeon or raid. The run is an ordered list of stages
// (instances.js): trash packs in the hallways and bosses in their arenas. Bots clear them in order; bosses
// further along stay sealed (untouchable and passive) until every stage before them is done.
//
// A boss engages when a squad member steps into its arena. During the fight the dead stay down longer
// (combatRespawn) and come back at the arena's entrance. If the whole squad is down at once it is a wipe:
// the encounter resets (boss to full, adds gone, collapsed floors restored) and the squad respawns at the
// checkpoint. Cleared stages stay cleared. Boss mechanics come from encounters.js.
import { biomeName } from './biomes.js';
import { TEAM_BOSS } from './teams.js';
import { dist, round2 } from './geometry.js';
import { BOSSES, ARCHETYPE_LABEL } from './encounters.js';
import { MOBS } from './archetypes.js';

export const INSTANCE_RULES = {
  critChance: 0.1,
  varMin: 0.85,
  varMax: 1.15,
  leapTime: 2,
  leapDamage: 220,
  leapRadius: 5,
  slamWindup: 2,
  spillWindup: 2,
  enrageMult: 3,
};

const isMember = (e) => e.kind === 'player' || e.kind === 'bot';
const inside = (r, x, z, pad = 0) => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;

export class InstanceRun {
  // stages: one wing's stages from the map (layoutInstance). combatRespawn: seconds the dead stay down in a boss fight.
  constructor({ instance, stages, team = 2, teamName = 'Contract Party', leaderboard = null, ownsMatch = true, combatRespawn = 15, rules = INSTANCE_RULES, bosses = BOSSES }) {
    this.instance = instance;
    // Each run keeps its own copy: the stages come from the shared map, and the run hangs its monsters and
    // bosses on them (two rooms on the same dungeon once shared one copy and stalled each other).
    this.stages = stages.map((st) => ({ ...st }));
    this.team = team;
    this.teamName = teamName;
    this.leaderboard = leaderboard;
    this.ownsMatch = ownsMatch;
    this.combatRespawn = combatRespawn;
    this.rules = rules;
    this.bossDefs = bosses;
    this.stageIndex = 0;
    this.started = false;
    this.startTime = 0;
    this.cleared = false;
    this.clearTime = null;
    this.wipes = 0;
    this.attempts = {}; // bossId -> pulls
    this.bossTimes = []; // [{ bossId, name, killTime, fightTime }]
    this.onClear = null;
    this.w = null;
    this.fight = null; // the engaged encounter, if any
  }

  get stage() { return this.stages[this.stageIndex] || null; }
  get bossStages() { return this.stages.filter((s) => s.type === 'boss'); }

  onAttach(w) {
    this.w = w;
    for (const st of this.stages) {
      if (st.type === 'trash') {
        st.ents = st.mobs.map((m) => this.spawnMob(w, m.archetype, m.x, m.z, st.scale, st));
      } else {
        st.boss = this.spawnBoss(w, st);
      }
    }
    this.seal();
  }

  start(w) {
    this.started = true;
    this.startTime = w.time;
  }

  spawnMob(w, archetype, x, z, scale = { hp: 1, dmg: 1 }, stage = null) {
    const m = w.spawnEntity({ name: MOBS[archetype].name, team: -1, kind: 'mob', archetype, x, z });
    m.hp = m.maxHp = Math.round(m.maxHp * (scale.hp || 1));
    m.attack = Math.round(m.attack * (scale.dmg || 1));
    m.respawnTime = 0; // instance monsters stay dead
    m.squad = this.team;
    m.stage = stage;
    return m;
  }

  spawnBoss(w, st) {
    const def = this.bossDefs[st.bossId];
    const e = w.spawnEntity({ name: def.name, team: TEAM_BOSS, kind: 'boss', x: st.spot.x, z: st.spot.z, hp: def.hp, radius: def.radius || 1.6 });
    e.bossId = def.id;
    e.unstoppable = true;
    e.squad = this.team;
    e.respawnTime = 0;
    this.resetBoss(e, st);
    return e;
  }

  resetBoss(e, st) {
    const def = this.bossDefs[st.bossId];
    e.alive = true;
    e.hp = e.maxHp;
    e.x = st.spot.x; e.z = st.spot.z;
    e.phase = 1;
    e.section = 0;
    e.platform = 0;
    e.engagedAt = null;
    e.enraged = false;
    e.leap = null;
    e.damageTaken = 1;
    e.exposedFor = 0;
    e.swingTimer = def.swing.every;
    e.timers = def.mechs.map((m, i) => m.offset ?? m.every * (0.45 + 0.15 * i));
    e.split = null;
    e.splitDone = false;
    e.crackTimer = def.final ? def.final.cracks.every : 0;
    e.attacks = 0;
  }

  // Bosses beyond the current stage are sealed: untouchable, and they ignore the squad.
  seal() {
    for (const st of this.stages) {
      if (st.type !== 'boss' || !st.boss || !st.boss.alive) continue;
      const current = st === this.stage;
      st.boss.invulnerable = !current;
      st.boss.sealed = !current;
      if (!current) st.boss.intent = 'Sealed: the way here is not clear yet';
      else if (!this.fight) st.boss.intent = `Waiting for ${this.teamName}`;
    }
  }

  members(w) { return w.players().filter((p) => p.team === this.team); }
  alive(w) { return this.members(w).filter((p) => p.alive); }

  variance(base) {
    const r = this.rules;
    return Math.round(base * (r.varMin + this.w.rng() * (r.varMax - r.varMin)));
  }

  // ---- the run ----

  step(w, dt) {
    if (w.matchState !== 'live' || this.cleared) return;
    const members = this.members(w);
    if (members.length && members.every((p) => !p.alive)) return this.wipe(w);
    const st = this.stage;
    if (!st) return;
    if (st.type === 'trash') return this.stepTrash(w, st);
    this.stepBoss(w, st, dt);
  }

  stepTrash(w, st) {
    // A pack fights together: once one of them has a target, the rest join in.
    const pulled = st.ents.find((m) => m.alive && m.target && !m.returning);
    if (pulled) for (const m of st.ents) if (m.alive && !m.target && !m.returning) m.target = pulled.target;
    if (st.ents.every((m) => !m.alive)) this.advance(w, { stage: st.name });
  }

  advance(w, info = {}) {
    w.log.add('stage_clear', w.time, { squad: this.team, ...info, stageIndex: this.stageIndex });
    this.stageIndex++;
    if (this.stageIndex >= this.stages.length) return this.clear(w);
    this.seal();
  }

  stepBoss(w, st, dt) {
    const boss = st.boss;
    const def = this.bossDefs[st.bossId];
    if (!this.fight) {
      // The doorway strip (where the checkpoint is) does not pull: a squad can regroup there after a wipe.
      const r = st.platforms ? st.platforms[0] : st.rect;
      const pullRect = { ...r, maxZ: r.maxZ - 5 };
      if (this.alive(w).some((p) => inside(pullRect, p.x, p.z))) this.engage(w, st);
      else return;
    }
    if (!boss.alive) return;
    const f = this.fight;
    f.time += dt;
    if (!boss.enraged && def.enrage && f.time >= def.enrage) {
      boss.enraged = true;
      w.log.add('enrage', w.time, { squad: this.team, boss: def.id, after: round2(f.time) });
    }
    if (boss.exposedFor > 0) {
      boss.exposedFor -= dt;
      if (boss.exposedFor <= 0) boss.damageTaken = 1;
    }
    // Phases by health.
    const frac = boss.hp / boss.maxHp;
    const at = def.phaseAt || [];
    while (boss.phase <= at.length && frac <= at[boss.phase - 1]) this.nextPhase(w, st, boss, def, frac);
    // Shielded while its adds live.
    const adds = f.adds.filter((a) => a.alive);
    if (!boss.split && boss.exposedFor <= 0) boss.damageTaken = adds.length ? f.addShield : 1;
    if (boss.leap) {
      boss.leap.rem -= dt;
      boss.intent = `Leaping to the ${boss.leap.to.name}`;
      if (boss.leap.rem <= 0) this.land(w, st, boss);
      return;
    }
    if (def.final) this.stepFinal(w, st, boss, def, dt, frac);
    if (boss.split) { this.stepSplit(w, st, boss, def, dt); return; }

    const haste = (def.haste && def.haste[boss.phase]) || 1;
    boss.swingTimer -= dt;
    if (boss.swingTimer <= 0) {
      boss.swingTimer = def.swing.every * haste;
      this.swing(w, boss, def);
    }
    def.mechs.forEach((m, i) => {
      if (boss.phase < (m.from || 1) || boss.phase > (m.until || 99)) return;
      boss.timers[i] -= dt;
      if (boss.timers[i] > 0) return;
      boss.timers[i] = m.every * haste;
      this.mech(w, st, boss, m);
    });
    const next = def.mechs.map((m, i) => ({ m, t: boss.timers[i] })).filter(({ m }) => boss.phase >= (m.from || 1) && boss.phase <= (m.until || 99)).sort((a, b) => a.t - b.t)[0];
    const shielded = boss.damageTaken < 1 ? ' · shielded by adds' : boss.damageTaken > 1 ? ' · exposed' : '';
    boss.intent = `${ARCHETYPE_LABEL[def.archetype]} · phase ${boss.phase}${next ? ` · ${next.m.type} in ${Math.max(0, next.t).toFixed(1)}s` : ''}${shielded}${boss.enraged ? ' · ENRAGED' : ''}`;
  }

  engage(w, st) {
    const boss = st.boss;
    boss.engagedAt = w.time;
    boss.invulnerable = false;
    this.attempts[st.bossId] = (this.attempts[st.bossId] || 0) + 1;
    this.fight = { stage: st, time: 0, adds: [], addShield: 1, checkpoint: st.checkpoint, zones: [] };
    w.log.add('boss_engage', w.time, { squad: this.team, boss: st.bossId, attempt: this.attempts[st.bossId] });
  }

  // The boss's threat target: the nearest living Juggernaut within 20 m, else the nearest squad member.
  threat(w, boss) {
    const alive = this.alive(w);
    let tank = null, near = null, td = 20, nd = Infinity;
    for (const p of alive) {
      const d = dist(boss.x, boss.z, p.x, p.z);
      if (p.classId === 'juggernaut' && d < td) { tank = p; td = d; }
      if (d < nd) { near = p; nd = d; }
    }
    return tank || near;
  }

  hit(w, boss, p, base, name) {
    let dmg = base;
    let crit = false;
    if (w.rng() < this.rules.critChance) { dmg *= 1.5; crit = true; }
    if (boss.enraged) dmg *= this.rules.enrageMult;
    w.damage(boss, p, dmg, { id: name.toLowerCase().replace(/\s+/g, '_'), name }, { crit });
  }

  swing(w, boss, def) {
    const t = this.threat(w, boss);
    if (!t) return;
    boss.attacks++;
    boss.target = t.id;
    const reach = def.swing.reach + boss.radius * 0.25;
    if (dist(boss.x, boss.z, t.x, t.z) > reach + t.radius) {
      // Nobody in reach: a bolt at range, so the boss cannot be kited.
      this.hit(w, boss, t, this.variance(def.swing.dmg * 0.6), 'Suppressing Bolt');
      return;
    }
    if (def.swing.cleave) {
      for (const p of this.alive(w)) if (dist(boss.x, boss.z, p.x, p.z) <= reach + p.radius) this.hit(w, boss, p, this.variance(def.swing.dmg), 'Cleave');
    } else {
      this.hit(w, boss, t, this.variance(def.swing.dmg), 'Strike');
    }
  }

  live(boss) { return boss && boss.alive && !boss.leap; }

  mech(w, st, boss, m) {
    const alive = this.alive(w);
    if (!alive.length) return;
    const tel = (o) => w.addTelegraph({ team: TEAM_BOSS, owner: boss.id, squad: this.team, ...o });
    w.log.add('mech', w.time, { squad: this.team, boss: boss.bossId, mech: m.type });
    if (m.type === 'buster') {
      const t = this.threat(w, boss);
      if (!t) return;
      tel({ x: t.x, z: t.z, r: 1.6, rem: m.windup, total: m.windup, kind: 'buster', name: 'Tank Buster', hint: 'tank', follow: t.id, onResolve: () => {
        if (this.live(boss) && t.alive && t.team === this.team) this.hit(w, boss, t, this.variance(m.dmg), 'Tank Buster');
      } });
    } else if (m.type === 'mark') {
      const pool = alive.filter((p) => p.classId !== 'juggernaut');
      const t = (pool.length ? pool : alive)[Math.floor(w.rng() * (pool.length || alive.length))];
      tel({ x: t.x, z: t.z, r: m.r, rem: m.secs, total: m.secs, kind: 'mark', name: 'Detonating Mark', hint: 'spread', follow: t.id, onResolve: () => {
        if (!this.live(boss)) return;
        let hit = 0;
        for (const p of this.alive(w)) if (dist(p.x, p.z, t.x, t.z) <= m.r + p.radius) { hit++; this.hit(w, boss, p, this.variance(m.dmg), 'Detonating Mark'); }
        w.log.add('mark', w.time, { squad: this.team, boss: boss.bossId, on: t.id, hit });
      } });
    } else if (m.type === 'whirl') {
      tel({ x: boss.x, z: boss.z, r: m.r, rem: m.windup, total: m.windup, kind: 'boss', name: 'Whirl', hint: 'out', onResolve: () => {
        if (!this.live(boss)) return;
        let hit = 0;
        for (const p of this.alive(w)) if (dist(p.x, p.z, boss.x, boss.z) <= m.r + p.radius) { hit++; this.hit(w, boss, p, this.variance(m.dmg), 'Whirl'); }
        w.log.add('whirl', w.time, { squad: this.team, boss: boss.bossId, hit });
      } });
    } else if (m.type === 'slam' || m.type === 'spill') {
      const t = m.type === 'slam'
        ? alive.slice().sort((a, b) => dist(boss.x, boss.z, a.x, a.z) - dist(boss.x, boss.z, b.x, b.z))[0]
        : alive[Math.floor(w.rng() * alive.length)];
      const x = t.x, z = t.z;
      const windup = m.type === 'slam' ? this.rules.slamWindup : this.rules.spillWindup;
      const name = m.type === 'slam' ? 'Piston Slam' : 'Coolant Spill';
      tel({ x, z, r: m.r, rem: windup, total: windup, kind: m.type === 'slam' ? 'boss' : 'hazard', name, hint: 'out', onResolve: () => {
        if (!this.live(boss)) return;
        let hit = 0;
        for (const p of this.alive(w)) if (dist(p.x, p.z, x, z) <= m.r + p.radius) { hit++; this.hit(w, boss, p, this.variance(m.dmg), name); }
        w.log.add(m.type === 'slam' ? 'slam' : 'hazard', w.time, { squad: this.team, boss: boss.bossId, hit });
      } });
    } else if (m.type === 'adds') {
      const pts = st.platforms ? this.platformAddPoints(st, boss.platform) : st.addPoints;
      for (let k = 0; k < m.count; k++) {
        const p = pts[k % pts.length];
        const a = this.spawnMob(w, m.archetype, p.x + (k >= pts.length ? 1.5 : 0), p.z, { hp: this.instance.trashScale ? this.instance.trashScale.hp : 1, dmg: 1 }, null);
        a.add = true;
        a.aggro = 80; a.leash = 120;
        this.fight.adds.push(a);
      }
      this.fight.addShield = m.shield ?? 1;
      boss.damageTaken = this.fight.addShield;
      w.log.add('adds', w.time, { squad: this.team, boss: boss.bossId, archetype: m.archetype, count: m.count });
    }
  }

  platformAddPoints(st, k) {
    const r = st.platforms[k];
    return [{ x: r.minX + 4, z: r.minZ + 4 }, { x: r.maxX - 4, z: r.minZ + 4 }, { x: r.minX + 4, z: r.maxZ - 5 }, { x: r.maxX - 4, z: r.maxZ - 5 }];
  }

  nextPhase(w, st, boss, def, frac) {
    boss.phase++;
    w.log.add('phase', w.time, { squad: this.team, boss: def.id, phase: boss.phase, hpFraction: round2(frac) });
    if (def.final) {
      // Leave the platform: it collapses behind the raid, and the Chairman leaps to the next one.
      const from = st.platforms[boss.platform];
      const k = Math.min(st.platforms.length - 1, boss.platform + 1);
      if (k !== boss.platform) {
        const zn = w.addZone({ ...from, state: 'warn', rem: def.final.collapse.warn, dps: def.final.collapse.voidDps, big: true, squad: this.team, owner: boss.id, label: `Platform ${boss.platform + 1}` });
        this.fight.zones.push(zn);
        w.log.add('collapse', w.time, { squad: this.team, boss: def.id, platform: boss.platform + 1 });
        boss.platform = k;
        this.fight.checkpoint = st.platforms[k].checkpoint;
        this.startLeap(w, boss, st.platforms[k].spot);
      }
      return;
    }
    if (def.sections && st.sections.length > 1) {
      boss.section = (boss.phase - 1) % st.sections.length;
      this.startLeap(w, boss, st.sections[boss.section]);
    }
  }

  startLeap(w, boss, to) {
    boss.leap = { rem: this.rules.leapTime, to };
    boss.invulnerable = true;
    w.addTelegraph({ x: to.x, z: to.z, r: this.rules.leapRadius, rem: this.rules.leapTime, total: this.rules.leapTime, kind: 'boss', name: 'Leap', hint: 'out', team: TEAM_BOSS, owner: boss.id, squad: this.team });
    w.log.add('leap', w.time, { squad: this.team, boss: boss.bossId, to: to.name });
  }

  land(w, st, boss) {
    const to = boss.leap.to;
    boss.leap = null;
    boss.x = to.x; boss.z = to.z;
    boss.invulnerable = !!boss.split;
    for (const p of this.alive(w)) if (dist(p.x, p.z, to.x, to.z) <= this.rules.leapRadius + p.radius) this.hit(w, boss, p, this.variance(this.rules.leapDamage), 'Crashing Landing');
  }

  // ---- the final boss ----

  stepFinal(w, st, boss, def, dt, frac) {
    const fin = def.final;
    // The split, once, on platform 2.
    if (!boss.split && !boss.splitDone && boss.platform === 1 && frac <= fin.split.at && !boss.leap) this.startSplit(w, st, boss, def);
    // Cracks on the last platform.
    if (boss.platform === st.platforms.length - 1 && !boss.leap) {
      boss.crackTimer -= dt;
      if (boss.crackTimer <= 0) {
        boss.crackTimer = fin.cracks.every;
        const alive = this.alive(w);
        for (let k = 0; k < fin.cracks.count && alive.length; k++) {
          const t = alive.splice(Math.floor(w.rng() * alive.length), 1)[0];
          const x = t.x, z = t.z, c = fin.cracks;
          w.addTelegraph({ x, z, r: c.r, rem: c.warn, total: c.warn, kind: 'boss', name: 'Floor Crack', hint: 'out', team: TEAM_BOSS, owner: boss.id, squad: this.team, onResolve: () => {
            if (!this.live(boss)) return;
            const zn = w.addZone({ minX: x - c.r, maxX: x + c.r, minZ: z - c.r, maxZ: z + c.r, state: 'void', secs: c.secs, dps: c.dps, squad: this.team, owner: boss.id, label: 'Crack' });
            this.fight.zones.push(zn);
            w.log.add('crack', w.time, { squad: this.team, boss: def.id });
          } });
        }
      }
    }
  }

  startSplit(w, st, boss, def) {
    const sp = def.final.split;
    boss.split = { proxies: [], deadAt: {}, window: sp.window };
    boss.invulnerable = true;
    // Two even groups: tanks, healers and damage dealers are dealt out alternately.
    const order = { juggernaut: 0, medic: 1, gunner: 2, breacher: 3 };
    const ms = this.alive(w).sort((a, b) => order[a.classId] - order[b.classId] || (a.id < b.id ? -1 : 1));
    const sides = ['west', 'east'];
    ms.forEach((p, i) => { p.splitGroup = sides[i % 2]; });
    for (const pt of st.proxyPoints) {
      const pr = this.spawnMob(w, sp.archetype, pt.x, pt.z, { hp: 1, dmg: 1 }, null);
      pr.name = `Board Proxy (${pt.side})`;
      pr.side = pt.side;
      pr.aggro = 30; pr.leash = 200;
      pr.unstoppable = true; // proxies hold their ground: no shoves, no stuns
      boss.split.proxies.push(pr);
      this.fight.adds.push(pr);
    }
    w.log.add('split', w.time, { squad: this.team, boss: def.id, west: ms.filter((p) => p.splitGroup === 'west').length, east: ms.filter((p) => p.splitGroup === 'east').length });
  }

  stepSplit(w, st, boss, def, dt) {
    const sp = boss.split;
    const fin = def.final.split;
    const [a, b] = sp.proxies;
    for (const pr of sp.proxies) if (!pr.alive && sp.deadAt[pr.id] === undefined) sp.deadAt[pr.id] = w.time;
    for (const pr of sp.proxies) {
      if (pr.alive || sp.deadAt[pr.id] === undefined) continue;
      const other = pr === a ? b : a;
      if (other.alive && w.time - sp.deadAt[pr.id] > sp.window) {
        pr.alive = true;
        pr.hp = Math.round(pr.maxHp * 0.5);
        delete sp.deadAt[pr.id];
        w.log.add('split_revive', w.time, { squad: this.team, boss: def.id, side: pr.side });
      }
    }
    if (!a.alive && !b.alive) {
      boss.split = null;
      boss.splitDone = true;
      boss.invulnerable = false;
      boss.damageTaken = fin.exposedMult;
      boss.exposedFor = fin.exposed;
      for (const p of this.members(w)) p.splitGroup = null;
      w.log.add('split_done', w.time, { squad: this.team, boss: def.id });
      return;
    }
    const left = sp.proxies.filter((p) => p.alive).map((p) => `${p.side} ${Math.round((p.hp / p.maxHp) * 100)}%`).join(', ');
    const fallen = Object.keys(sp.deadAt).length ? ` · revive in ${Math.max(0, sp.window - (w.time - Math.min(...Object.values(sp.deadAt)))).toFixed(1)}s` : '';
    boss.intent = `Untouchable · split the raid: Board Proxies ${left}${fallen}`;
    // Coolant keeps falling during the split.
    def.mechs.forEach((m, i) => {
      if (m.type !== 'spill') return;
      boss.timers[i] -= dt;
      if (boss.timers[i] <= 0) { boss.timers[i] = m.every; this.mech(w, st, boss, m); }
    });
  }

  // ---- outcomes ----

  onKill(w, src, v) {
    if (v.kind !== 'boss' || v.squad !== this.team) return;
    const st = this.stage;
    if (!st || st.boss !== v) return;
    const fightTime = this.fight ? this.fight.time : 0;
    const killTime = w.time - this.startTime;
    this.bossTimes.push({ bossId: st.bossId, name: v.name, killTime: round2(killTime), fightTime: round2(fightTime), attempts: this.attempts[st.bossId] || 1 });
    w.log.add('boss_down', w.time, { squad: this.team, team: this.teamName, boss: st.bossId, attempt: this.attempts[st.bossId] || 1, fightTime: round2(fightTime), sinceStart: round2(killTime) });
    this.record(`${this.instance.id}:${st.bossId}`, fightTime, w);
    this.endFight(w, false);
    this.advance(w, { boss: st.bossId });
  }

  // Ends the current fight. On a wipe the encounter resets; on a kill its leftovers are cleaned up.
  endFight(w, reset) {
    const f = this.fight;
    if (!f) return;
    for (const a of f.adds) w.entities.delete(a.id);
    const owner = f.stage.boss.id;
    for (let i = w.telegraphs.length - 1; i >= 0; i--) if (w.telegraphs[i].owner === owner) w.telegraphs.splice(i, 1);
    w.zones = w.zones.filter((z) => z.owner !== owner);
    for (const p of this.members(w)) p.splitGroup = null;
    if (reset) this.resetBoss(f.stage.boss, f.stage);
    this.fight = null;
  }

  wipe(w) {
    this.wipes++;
    const st = this.stage;
    w.log.add('wipe', w.time, { squad: this.team, team: this.teamName, stage: st ? (st.bossId || st.name) : null, wipes: this.wipes, fightTime: this.fight ? round2(this.fight.time) : null });
    if (this.fight) this.endFight(w, true);
    if (st && st.type === 'trash') {
      for (const m of st.ents) if (m.alive) { m.hp = m.maxHp; m.x = m.home.x; m.z = m.home.z; m.target = null; m.returning = false; }
    }
    this.seal();
    for (const p of this.members(w)) if (!p.alive) w.respawn(p);
  }

  clear(w) {
    this.cleared = true;
    this.clearTime = w.time - this.startTime;
    this.record(`${this.instance.id}:clear`, this.clearTime, w);
    w.log.add('instance_clear', w.time, { squad: this.team, team: this.teamName, instance: this.instance.id, clearTime: round2(this.clearTime), wipes: this.wipes });
    if (this.ownsMatch) w.matchState = 'cleared';
    if (this.onClear) this.onClear(this);
  }

  record(key, time, w) {
    if (!this.leaderboard) return;
    this.leaderboard.record({ key, team: this.teamName, members: this.members(w).map((p) => p.name), time });
  }

  // ---- hooks for the world and the bots ----

  respawnTimeFor(w, e) {
    if (e.team !== this.team) return null;
    return this.fight ? this.combatRespawn : null;
  }

  // Where the squad comes back: the arena door during (or before) a boss fight, else the last place reached.
  checkpoint() {
    if (this.fight) return this.fight.checkpoint;
    const st = this.stage;
    if (!st) return null;
    if (st.type === 'boss') return st.checkpoint;
    const prev = this.stages[this.stageIndex - 1];
    return prev ? prev.checkpoint : null;
  }

  spawnPointFor(w, e, n) {
    if (e.team !== this.team) return null;
    const c = this.checkpoint();
    if (!c) return null;
    return { x: c.x + ((n % 5) - 2) * 1.2, z: c.z - Math.floor((n % 10) / 5) * 1.5 };
  }

  safePointFor(w, e) {
    if (e.team !== this.team) return null;
    return this.checkpoint();
  }

  // What a squad bot should be attacking or heading for, with a label for spectators.
  priority(w, e) {
    if (e.team !== this.team || !this.started || this.cleared) return null;
    const st = this.stage;
    if (!st) return null;
    const near = (list) => list.filter((m) => m.alive).sort((a, b) => dist(e.x, e.z, a.x, a.z) - dist(e.x, e.z, b.x, b.z))[0] || null;
    if (st.type === 'trash') {
      const m = near(st.ents);
      return m ? { ent: m, label: `Clearing ${st.name}: ${m.name}` } : null;
    }
    const boss = st.boss;
    if (boss.split) {
      const mine = boss.split.proxies.find((p) => p.alive && p.side === e.splitGroup) || near(boss.split.proxies);
      return mine ? { ent: mine, label: `Split ${e.splitGroup || ''}: ${mine.name}` } : null;
    }
    if (this.fight) {
      const add = near(this.fight.adds);
      if (add) return { ent: add, label: `Killing add ${add.name} (boss shielded)` };
    }
    if (boss.leap) return { ent: null, pos: { x: boss.leap.to.x, z: boss.leap.to.z, label: `Following ${boss.name} to the ${boss.leap.to.name}` } };
    return { ent: boss, label: this.fight ? `Fighting ${boss.name}` : `Pulling ${boss.name}` };
  }

  objectiveFor(w, e) {
    const p = this.priority(w, e);
    if (!p) return null;
    return p.ent || p.pos;
  }

  focusFor(w, e) {
    const p = this.priority(w, e);
    return p && p.ent && p.ent.alive && !p.ent.invulnerable ? p.ent : null;
  }

  // Bots stay on the priority target in a boss fight instead of brawling with whatever is nearest.
  engageRangeFor(w, e) {
    if (e.team !== this.team) return 16;
    return this.fight ? 0 : 14;
  }

  labelFor(w, e) {
    const p = this.priority(w, e);
    return p ? (p.ent ? p.label : p.pos.label) : null;
  }

  describe(w) {
    const st = this.stage;
    const bossStages = this.bossStages;
    const down = this.bossTimes.length;
    const cur = st && st.type === 'boss' ? st : this.stages.slice(this.stageIndex).find((s) => s.type === 'boss') || null;
    const boss = cur ? cur.boss : null;
    const def = cur ? this.bossDefs[cur.bossId] : null;
    const members = this.members(w);
    const engaged = !!(this.fight && boss && this.fight.stage === cur);
    const trashLeft = st && st.type === 'trash' ? st.ents.filter((m) => m.alive).length : 0;
    const split = boss && boss.split ? boss.split.proxies.map((p) => ({ side: p.side, hp: round2(p.hp / p.maxHp), alive: p.alive })) : null;
    // The simulation running where the squad is: the stage's, or on the final boss the platform he is on.
    const simId = st ? (engaged && cur.platforms && cur.platforms[boss.platform] ? cur.platforms[boss.platform].biome : st.biome) : null;
    return {
      kind: 'instance',
      sim: biomeName(simId),
      instance: this.instance.id, instanceName: this.instance.name, instanceKind: this.instance.kind,
      squad: this.team, team: this.teamName,
      stage: this.cleared ? 'cleared' : st ? (st.type === 'trash' ? st.name : 'boss') : null,
      trashLeft,
      boss: def ? def.name : null, bossId: def ? def.id : null, archetype: def ? def.archetype : null,
      bossNumber: Math.min(down + 1, bossStages.length), bossesDown: down, totalBosses: bossStages.length,
      engaged,
      phase: engaged ? boss.phase : 0,
      section: engaged && cur.sections ? (def.final ? cur.sections[boss.platform].name : cur.sections[boss.section] ? cur.sections[boss.section].name : null) : null,
      hpFraction: boss && !this.cleared ? round2(boss.hp / boss.maxHp) : 0,
      enraged: !!(boss && boss.enraged && engaged),
      shielded: !!(engaged && boss.damageTaken < 1),
      adds: engaged ? this.fight.adds.filter((a) => a.alive).length : 0,
      split,
      fightTime: engaged ? round2(this.fight.time) : 0,
      enrageAt: def ? def.enrage || null : null,
      attempt: cur ? (this.attempts[cur.bossId] || 0) : 0,
      wipes: this.wipes,
      cleared: this.cleared, clearTime: this.clearTime === null ? null : round2(this.clearTime),
      raidTime: round2((this.cleared ? this.clearTime : this.started ? w.time - this.startTime : 0)),
      bossTimes: this.bossTimes,
      members: members.length, alive: members.filter((p) => p.alive).length, bots: members.filter((p) => p.kind === 'bot').length,
    };
  }
}
