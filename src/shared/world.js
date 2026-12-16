// Authoritative simulation. Used by the server room and by headless tests.
// Holds entities, ability resolution, damage/heal, respawn, pickups, telegraphs and controllers (modes, raids).
import { TICK_DT, RESPAWN_SECONDS, PICKUP_HEAL, PICKUP_RESPAWN, PICKUP_RADIUS, MAX_INPUT_QUEUE } from './constants.js';
import { CLASSES, buildAbilities } from './classes.js';
import { MOBS } from './archetypes.js';
import { stepMotion } from './motion.js';
import { clamp, dist, resolveWalls, segmentWallT, round2 } from './geometry.js';
import { isEnemy, TEAM_NAMES } from './teams.js';
import { botThink, mobThink } from './ai.js';
import { outgoingMult, incomingMult, healMult, onDealt, onTaken, onHealed, spend, stepDrive, onSelfBuff } from './drive.js';

// Most shield an entity can hold. Without a cap, Iron Guard stacked every 12s and a Juggernaut holding
// still (a CTF carrier at home) became unkillable.
export const shieldCap = (e) => Math.round(e.maxHp * 0.5);

const STUCK_WINDOW = 3;
// PvP taunt: how long a contractor stays goaded, and how much less damage it deals to anyone else meanwhile.
export const TAUNT = { seconds: 3, ultSeconds: 4, cut: 0.3 };
const STUCK_DIST = 0.75;

export class World {
  constructor({ map, rng, log }) {
    this.map = map;
    this.bounds = map.bounds;
    this.walls = map.walls;
    this.rng = rng;
    this.log = log;
    this.time = 0;
    this.tick = 0;
    this.nextId = 1;
    this.nextTelegraph = 1;
    this.entities = new Map();
    this.telegraphs = [];
    this.zones = []; // floor zones: collapsing platforms and cracks (warn, then void)
    this.nextZone = 1;
    this.controllers = [];
    this.killFeed = [];
    this.matchState = 'live';
    this.winner = null;
    this.teamNames = { ...TEAM_NAMES }; // controllers may rename squads (dungeon races name both squads)
    this.spawnCursor = {};
    this.flags = {};
    this.pickups = (map.pickups || []).map((p, i) => ({ id: `pk${i}`, x: p.x, z: p.z, active: true, timer: 0 }));
  }

  get live() { return this.matchState === 'live'; }

  addController(c) {
    this.controllers.push(c);
    if (c.onAttach) c.onAttach(this);
    return c;
  }

  spawnEntity(o) {
    const id = `e${this.nextId++}`;
    const e = {
      id, name: o.name, team: o.team, kind: o.kind, classId: null, talentId: null, variant: o.variant || 'standard', cosmetics: o.cosmetics || null,
      x: o.x || 0, z: o.z || 0, y: 0, vy: 0, yaw: o.yaw || 0, radius: 0.5, speed: 5,
      hp: 100, maxHp: 100, shield: 0, alive: true, respawnTimer: 0, respawnTime: RESPAWN_SECONDS,
      cooldowns: {}, casting: null, stun: 0, buffMult: 1, buffTimer: 0, drive: 0, driveIdle: 0, planted: 0,
      kills: 0, deaths: 0, score: 0, queue: [], lastDx: 0, lastDz: 0, ackSeq: 0,
      connected: true, target: null, home: o.home || null, returning: false, attackCd: 0,
      archetype: o.archetype || null, archetypeName: null, carrying: null, abilities: {}, pendingClass: null,
      dummy: !!o.dummy, invulnerable: !!o.invulnerable,
    };
    if (o.kind === 'player' || o.kind === 'bot') {
      this.setClass(e, o.classId || 'gunner', o.talentId || null);
    } else if (o.kind === 'mob') {
      const a = MOBS[o.archetype];
      Object.assign(e, {
        radius: a.radius, speed: a.speed, hp: a.hp, maxHp: a.hp, attack: a.damage, attackRange: a.attackRange,
        attackInterval: a.attackInterval, aggro: a.aggro, leash: a.leash, respawnTime: a.respawn,
        home: { x: o.x, z: o.z }, archetypeName: a.name,
      });
    } else {
      const hp = o.hp || 1000;
      Object.assign(e, { radius: o.radius || 0.6, speed: o.speed || 0, hp, maxHp: hp, ai: false });
      if (o.kind === 'minion' || o.kind === 'turret' || o.kind === 'core') e.respawnTime = 0;
    }
    this.entities.set(id, e);
    return e;
  }

  setClass(e, classId, talentId = null) {
    const cls = CLASSES[classId];
    if (!cls) throw new Error(`unknown class ${classId}`);
    const ratio = e.maxHp ? e.hp / e.maxHp : 1;
    e.classId = classId;
    e.talentId = talentId || cls.talents[0].id;
    e.abilities = buildAbilities(classId, e.talentId);
    e.speed = cls.speed;
    e.radius = cls.radius;
    e.maxHp = cls.hp;
    e.hp = Math.round(cls.hp * ratio);
    e.drive = 0;
  }

  getEntity(id) { return this.entities.get(id) || null; }
  players() { return [...this.entities.values()].filter((e) => e.kind === 'player' || e.kind === 'bot'); }

  // Input from a human client. One input is consumed per tick.
  setInput(id, m) {
    const e = this.entities.get(id);
    if (!e) return;
    e.queue.push({ seq: m.seq | 0, dx: +m.dx || 0, dz: +m.dz || 0, jump: !!m.jump });
    if (e.queue.length > MAX_INPUT_QUEUE) e.queue.splice(0, e.queue.length - MAX_INPUT_QUEUE);
  }

  canUse(e, key) {
    const def = e.abilities[key];
    return !!def && e.alive && !e.casting && e.stun <= 0 && !(e.cooldowns[key] > 0);
  }

  // Returns { ok, reason }. Abilities resolve after windup. Cooldown starts on cast.
  useAbility(id, key, o = {}) {
    const fail = (reason) => ({ ok: false, reason });
    const e = this.entities.get(id);
    if (!e) return fail('no entity');
    if (!e.alive) return fail('dead');
    if (e.stun > 0) return fail('stunned');
    const def = e.abilities[key];
    if (!def) return fail(`no ability on ${key}`);
    if (e.cooldowns[key] > 0) return fail('cooldown');
    if (e.casting) return fail('busy');

    if (def.kind === 'charge' || def.kind === 'dash' || def.kind === 'blink') {
      e.cooldowns[key] = def.cooldown;
      this.log.add('cast', this.time, { src: e.id, ability: def.id, key });
      // A charge or dash with an enemy targeted goes at that enemy and stops in front of it; blink stays an
      // escape along the facing.
      const tgt = def.kind !== 'blink' && o.targetId ? this.entities.get(o.targetId) : null;
      let stop = null;
      if (tgt && tgt.alive && isEnemy(e, tgt) && dist(e.x, e.z, tgt.x, tgt.z) <= (def.dist || 6) + 6) {
        e.yaw = Math.atan2(tgt.x - e.x, tgt.z - e.z);
        stop = Math.max(0, dist(e.x, e.z, tgt.x, tgt.z) - tgt.radius - e.radius - 0.3);
      }
      this.performMobility(e, def, stop);
      return { ok: true };
    }
    let tgt = null;
    let cx = e.x, cz = e.z;
    if (def.target === 'enemy' || def.target === 'ally') {
      tgt = this.entities.get(o.targetId);
      if (!tgt || !tgt.alive) return fail('no target');
      if (def.target === 'enemy' && !isEnemy(e, tgt)) return fail('invalid target');
      if (def.target === 'ally' && tgt.team !== e.team) return fail('invalid target');
      if (dist(e.x, e.z, tgt.x, tgt.z) > def.range + tgt.radius) return fail('out of range');
      cx = tgt.x; cz = tgt.z;
    } else if (def.kind === 'ground') {
      const gx = +o.gx, gz = +o.gz;
      const dd = dist(e.x, e.z, gx, gz);
      cx = gx; cz = gz;
      if (dd > def.range && dd > 0) {
        const s = def.range / dd;
        cx = e.x + (gx - e.x) * s;
        cz = e.z + (gz - e.z) * s;
      }
    }
    e.cooldowns[key] = def.cooldown;
    // Turn to face what the ability is aimed at.
    if (Math.abs(cx - e.x) + Math.abs(cz - e.z) > 0.01) e.yaw = Math.atan2(cx - e.x, cz - e.z);
    this.log.add('cast', this.time, { src: e.id, ability: def.id, key });
    const windup = def.windup || 0;
    const targetId = tgt ? tgt.id : null;
    if (windup > 0) {
      e.casting = { key, def, rem: windup, total: windup, cx, cz, targetId };
      if (def.radius && (def.kind === 'aoe' || def.kind === 'ground')) {
        this.addTelegraph({ x: cx, z: cz, r: def.radius, rem: windup, total: windup, kind: 'cast', team: e.team, owner: e.id });
      }
    } else {
      this.resolveAbility(e, def, cx, cz, targetId);
    }
    return { ok: true };
  }

  resolveAbility(c, def, cx, cz, targetId) {
    if (!c.alive) return;
    // The class drive: a full enough meter makes this the empowered version, and spends it (see drive.js).
    const emp = spend(c, def.key, def);
    if (emp) this.log.add('empowered', this.time, { src: c.id, ability: def.id, key: def.key, k: round2(emp.k) });
    const dmgK = emp && emp.dmg ? emp.dmg : 1, healK = emp && emp.heal ? emp.heal : 1;
    const crit = !!(emp && emp.crit);
    const healed = (t, amount) => {
      const used = this.heal(c, t, amount * healK, def);
      if (emp && emp.healShield && used > 0) t.shield = Math.min(shieldCap(t), t.shield + Math.round(used * emp.healShield));
    };
    if (def.kind === 'single') {
      const t = this.entities.get(targetId);
      if (!t || !t.alive) return;
      if (def.target === 'enemy') {
        if (!isEnemy(c, t)) return;
        // The target slipped out of reach during the wind-up: a whiff, reported so the attacker can see it.
        if (dist(c.x, c.z, t.x, t.z) > def.range + t.radius + 1) { this.log.add('miss', this.time, { src: c.id, dst: t.id, weapon: def.id }); return; }
        c.yaw = Math.atan2(t.x - c.x, t.z - c.z);
        this.damage(c, t, (def.damage || 0) * dmgK, def, { crit });
        if (def.splash) {
          for (const o of this.entities.values()) {
            if (o.id === t.id || !o.alive || !isEnemy(c, o)) continue;
            if (dist(o.x, o.z, t.x, t.z) <= def.splash) this.damage(c, o, (def.damage || 0) * 0.5, def);
          }
        }
        if (def.shove) this.shove(t, c.x, c.z, def.shove);
        if (def.stun) this.stunEnt(t, def.stun);
      } else if (t.team === c.team) {
        healed(t, def.heal || 0);
      }
    } else if (def.kind === 'self') {
      if (def.heal) this.heal(c, c, def.heal, def);
      // Shields refresh rather than stack, and never exceed half of max health (see shieldCap).
      if (def.shield) c.shield = Math.min(shieldCap(c), Math.max(c.shield, Math.round(def.shield * (emp && emp.shield ? emp.shield : 1))));
      if (def.buff) { c.buffMult = def.buff.mult; c.buffTimer = def.buff.duration; onSelfBuff(c, def); }
    } else if (def.kind === 'aoe' || def.kind === 'ground') {
      for (const o of [...this.entities.values()]) {
        if (!o.alive || dist(o.x, o.z, cx, cz) > def.radius + o.radius) continue;
        if (def.hits === 'enemy' && isEnemy(c, o)) {
          this.damage(c, o, (def.damage || 0) * dmgK, def);
          if (def.shove) this.shove(o, cx, cz, def.shove);
          if (def.stun) this.stunEnt(o, def.stun);
          // A taunt turns monsters on the caster (bosses already go for the tank).
          if (def.taunt && o.kind === 'mob' && o.alive && !o.returning) o.target = c.id;
          // In PvP a taunted contractor is goaded: for a few seconds it deals less damage to anyone but the
          // taunter (and bots turn on the taunter).
          if (def.taunt && (o.kind === 'player' || o.kind === 'bot') && o.alive) { o.tauntedBy = c.id; o.tauntUntil = this.time + (def.id === 'bastion' ? TAUNT.ultSeconds : TAUNT.seconds); }
        } else if (def.hits === 'ally' && o.team === c.team) {
          healed(o, def.heal || 0);
        }
      }
    }
    if (def.selfHeal && c.alive && def.kind === 'single') this.heal(c, c, def.selfHeal * healK, def);
  }

  performMobility(e, def, stop = null) {
    const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
    const want = stop === null ? def.dist || 6 : Math.min(def.dist || 6, stop);
    const tEnd = segmentWallT(e.x, e.z, e.x + dx * want, e.z + dz * want, this.walls);
    const d = want * Math.max(0, tEnd - 0.1);
    const nx = clamp(e.x + dx * d, -this.bounds, this.bounds);
    const nz = clamp(e.z + dz * d, -this.bounds, this.bounds);
    const p = resolveWalls(nx, nz, e.radius, this.walls);
    e.x = p.x; e.z = p.z;
    this.log.add('mobility', this.time, { src: e.id, ability: def.id });
    if (def.kind === 'blink') return;
    for (const o of [...this.entities.values()]) {
      if (!o.alive || !isEnemy(e, o)) continue;
      if (dist(o.x, o.z, e.x, e.z) > 1.8 + o.radius) continue;
      this.damage(e, o, def.damage || 0, def);
      if (def.shove) this.shove(o, e.x, e.z, def.shove);
      if (def.stun) this.stunEnt(o, def.stun);
    }
  }

  // Bosses are unstoppable: they cannot be knocked back or stunned (they would otherwise be shoved into the backline).
  shove(t, fx, fz, amount) {
    if (t.unstoppable || t.anchored) return;
    let vx = t.x - fx, vz = t.z - fz;
    const d = Math.hypot(vx, vz) || 1;
    vx /= d; vz /= d;
    // Stop short of the first wall: a long shove used to tunnel through thin walls (instance hallways).
    const tEnd = segmentWallT(t.x, t.z, t.x + vx * amount, t.z + vz * amount, this.walls);
    const len = amount * Math.max(0, tEnd - 0.1);
    const nx = clamp(t.x + vx * len, -this.bounds, this.bounds);
    const nz = clamp(t.z + vz * len, -this.bounds, this.bounds);
    const p = resolveWalls(nx, nz, t.radius, this.walls);
    t.x = p.x; t.z = p.z;
  }

  stunEnt(t, seconds) { if (!t.unstoppable) t.stun = Math.max(t.stun, seconds); }

  damage(src, t, amount, def = { id: 'hit', name: 'Hit' }, extra = {}) {
    if (!t || !t.alive || t.invulnerable || t.returning) return 0;
    let amt = amount;
    if (src && src.buffMult) amt *= src.buffMult;
    if (src && src.tauntUntil > this.time && t.id !== src.tauntedBy) amt *= 1 - TAUNT.cut;
    amt *= outgoingMult(src) * incomingMult(t);
    // Shielded bosses take less (adds alive), exposed ones take more.
    if (t.damageTaken !== undefined && t.damageTaken !== 1) amt *= t.damageTaken;
    amt = Math.round(amt);
    let absorbed = 0;
    if (t.shield > 0) {
      absorbed = Math.min(t.shield, amt);
      t.shield -= absorbed;
      amt -= absorbed;
    }
    t.hp -= amt;
    for (const c of this.controllers) if (c.onDamage) c.onDamage(this, src, t, amt + absorbed);
    onDealt(src, t, amt + absorbed, def);
    onTaken(t, amt + absorbed);
    this.log.add('hit', this.time, { src: src ? src.id : null, dst: t.id, amount: amt, absorbed, weapon: def.id, crit: !!extra.crit });
    if (t.hp <= 0) {
      if (t.dummy) t.hp = t.maxHp;
      else this.kill(src, t, def);
    }
    return amt;
  }

  heal(src, t, amount, def = {}) {
    if (!t || !t.alive || amount <= 0) return 0;
    amount = Math.round(amount * healMult(src, t));
    const room = t.maxHp - t.hp;
    const used = Math.min(room, amount);
    t.hp += used;
    const over = amount - used;
    if (over > 0 && def.overhealShield) t.shield = Math.max(t.shield, Math.min(shieldCap(t), t.shield + over * def.overhealShield));
    onHealed(src, used);
    if (used > 0 || over > 0) this.log.add('heal', this.time, { src: src ? src.id : null, dst: t.id, amount: used, weapon: def.id || 'heal' });
    return used;
  }

  kill(src, v, def) {
    v.alive = false;
    v.hp = 0;
    v.deaths++;
    v.casting = null;
    v.stun = 0;
    v.queue.length = 0;
    v.shield = 0;
    v.buffMult = 1;
    v.buffTimer = 0;
    v.drive = 0;
    if (v.kind === 'mob') v.respawnTimer = v.respawnTime;
    else if (v.kind === 'player' || v.kind === 'bot') v.respawnTimer = this.respawnTimeFor(v);
    else v.respawnTimer = 0;
    // Lane minions and structures give no kill credit; minions stay out of the killfeed.
    if (src && src.id !== v.id && src.team !== v.team && !v.noCredit) src.kills++;
    const entry = { t: round2(this.time), killer: src ? src.name : 'Environment', victim: v.name, weapon: def ? def.name || def.id : '?', killerTeam: src ? src.team : null, victimTeam: v.team };
    if (!v.quiet) {
      this.killFeed.push(entry);
      if (this.killFeed.length > 12) this.killFeed.shift();
    }
    this.log.add('kill', this.time, { killer: src ? src.id : null, victim: v.id, weapon: entry.weapon, killerTeam: entry.killerTeam, victimTeam: v.team, victimKind: v.kind });
    for (const c of this.controllers) if (c.onKill) c.onKill(this, src, v);
  }

  respawn(e) {
    e.alive = true;
    e.hp = e.maxHp;
    e.shield = 0;
    e.respawnTimer = 0;
    e.casting = null;
    e.stun = 0;
    e.cooldowns = {};
    e.buffMult = 1;
    e.buffTimer = 0;
    e.returning = false;
    e.target = null;
    e.nav = null;
    e.stuckFrom = null;
    e.stuck = false;
    e.retreating = false;
    e.queue.length = 0;
    if (e.kind === 'mob') { e.x = e.home.x; e.z = e.home.z; return; }
    if (e.pendingClass) {
      const pc = e.pendingClass;
      this.setClass(e, pc.classId, pc.talentId || null);
      e.variant = pc.variant || e.variant;
      e.pendingClass = null;
      e.hp = e.maxHp;
    }
    const c = (this.spawnCursor[e.team] = (this.spawnCursor[e.team] || 0) + 1);
    const at = this.spawnPointFor(e, c);
    if (at) { e.x = at.x; e.z = at.z; } else {
      const pts = this.map.spawns[e.team] || this.map.spawns[Object.keys(this.map.spawns)[0]];
      const p = pts[c % pts.length];
      e.x = p.x; e.z = p.z;
    }
    this.log.add('spawn', this.time, { id: e.id });
  }

  // Projects a telegraph (visual warning). Optional onResolve runs when it expires.
  addTelegraph(t) {
    const tel = { id: this.nextTelegraph++, x: t.x, z: t.z, r: t.r, rem: t.rem, total: t.total || t.rem, kind: t.kind || 'cast', name: t.name || null, hint: t.hint || null, team: t.team, owner: t.owner || null, follow: t.follow || null, squad: t.squad ?? null, onResolve: t.onResolve || null };
    this.telegraphs.push(tel);
    return tel;
  }

  // A floor zone (rectangle). state 'warn' turns 'void' after rem seconds; a void hurts whoever stands in it
  // (dps per second) and lasts `secs` seconds, or for good when secs is not given.
  addZone(z) {
    const zone = { id: this.nextZone++, minX: z.minX, maxX: z.maxX, minZ: z.minZ, maxZ: z.maxZ, state: z.state || 'warn', rem: z.rem ?? 0, secs: z.secs ?? null, dps: z.dps || 0, big: !!z.big, squad: z.squad ?? null, owner: z.owner || null, label: z.label || null };
    this.zones.push(zone);
    return zone;
  }

  zoneAt(x, z, states = ['void']) {
    for (const zn of this.zones) if (states.includes(zn.state) && x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn;
    return null;
  }

  stepZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zn = this.zones[i];
      if (zn.state === 'warn') {
        zn.rem -= dt;
        if (zn.rem <= 0) { zn.state = 'void'; this.log.add('zone_void', this.time, { id: zn.id, label: zn.label }); }
        continue;
      }
      if (zn.secs !== null) {
        zn.secs -= dt;
        if (zn.secs <= 0) { this.zones.splice(i, 1); continue; }
      }
    }
    for (const e of this.entities.values()) {
      if (!e.alive || (e.kind !== 'player' && e.kind !== 'bot')) continue;
      const zn = this.zoneAt(e.x, e.z);
      if (zn && (zn.squad === null || zn.squad === e.team)) this.damage(null, e, zn.dps * dt, { id: 'void', name: zn.big ? 'The Fall' : 'Broken Floor' });
    }
  }

  // Controller hooks. Instances keep the dead down longer during a boss fight and respawn them at the
  // encounter's checkpoint; bots ask for a focus target (adds first) and a safe spot to retreat to.
  respawnTimeFor(e) {
    for (const c of this.controllers) if (c.respawnTimeFor) { const t = c.respawnTimeFor(this, e); if (t !== null && t !== undefined) return t; }
    return RESPAWN_SECONDS;
  }

  spawnPointFor(e, n) {
    for (const c of this.controllers) if (c.spawnPointFor) { const p = c.spawnPointFor(this, e, n); if (p) return p; }
    return null;
  }

  thinkFor(e, dt) {
    for (const c of this.controllers) if (c.think) return c.think(this, e, dt);
    return null;
  }

  // Who a bot fights, when a controller picks it (Conquest keeps bots out of turret range). undefined: no opinion.
  targetFor(e, range) {
    for (const c of this.controllers) if (c.targetFor) { const t = c.targetFor(this, e, range); if (t !== undefined) return t; }
    return undefined;
  }

  focusFor(e) {
    if (e.tauntUntil > this.time) { const t = this.entities.get(e.tauntedBy); if (t && t.alive) return t; }
    for (const c of this.controllers) if (c.focusFor) { const f = c.focusFor(this, e); if (f) return f; }
    return null;
  }

  labelFor(e) {
    for (const c of this.controllers) if (c.labelFor) { const l = c.labelFor(this, e); if (l) return l; }
    return null;
  }

  safePointFor(e) {
    for (const c of this.controllers) if (c.safePointFor) { const p = c.safePointFor(this, e); if (p) return p; }
    return null;
  }

  // Nearest enemy worth fighting: never a sealed or untouchable boss, nor another squad's monsters.
  nearestEnemy(e, range) {
    let best = null, bd = range;
    for (const o of this.entities.values()) {
      if (!o.alive || !isEnemy(e, o) || o.invulnerable) continue;
      if (o.squad !== undefined && o.squad !== null && o.squad !== e.team) continue;
      const d = dist(e.x, e.z, o.x, o.z);
      if (d <= bd) { best = o; bd = d; }
    }
    return best;
  }

  hurtAllyNear(e, range) {
    for (const a of this.entities.values()) {
      if (a.alive && a.team === e.team && (a.kind === 'player' || a.kind === 'bot') && a.hp < a.maxHp * 0.6 && dist(e.x, e.z, a.x, a.z) <= range) return true;
    }
    return false;
  }

  objectiveFor(e) {
    for (const c of this.controllers) {
      if (c.objectiveFor) {
        const o = c.objectiveFor(this, e);
        if (o) return o;
      }
    }
    return null;
  }

  // Stuck detection for bots and mobs: one that has tried to move for STUCK_WINDOW seconds but travelled
  // less than STUCK_DIST metres in all (summed tick by tick, so turning back is not "stuck") is flagged
  // (e.stuck) and a 'stuck' event is logged once per episode.
  trackStuck(e, inp, dt) {
    if ((!inp.dx && !inp.dz) || !e.speed) { e.stuckFrom = null; e.stuck = false; return; }
    const sf = e.stuckFrom;
    if (!sf) { e.stuckFrom = { x: e.x, z: e.z, t: 0, travel: 0 }; return; }
    sf.travel += dist(e.x, e.z, sf.x, sf.z);
    sf.x = e.x; sf.z = e.z;
    sf.t += dt;
    if (sf.t < STUCK_WINDOW) return;
    if (sf.travel < STUCK_DIST) {
      if (!e.stuck) this.log.add('stuck', this.time, { id: e.id, kind: e.kind, name: e.name, x: round2(e.x), z: round2(e.z), intent: e.intent || null });
      e.stuck = true;
    } else {
      e.stuck = false;
    }
    e.stuckFrom = { x: e.x, z: e.z, t: 0, travel: 0 };
  }

  // How far a bot will divert from its objective to fight. Modes may narrow it (CTF runners).
  engageRangeFor(e) {
    for (const c of this.controllers) if (c.engageRangeFor) return c.engageRangeFor(this, e);
    return 16;
  }

  step(dt = TICK_DT) {
    this.time += dt;
    this.tick++;
    const live = this.live;
    // Entities act in insertion order on even ticks and in reverse on odd ones, so in a mirrored fight
    // neither side always gets the first shot (bots are added team by team, alternating).
    const order = [...this.entities.values()];
    if (this.tick % 2) order.reverse();
    for (const e of order) {
      if (!this.entities.has(e.id)) continue;
      for (const k of Object.keys(e.cooldowns)) e.cooldowns[k] = Math.max(0, e.cooldowns[k] - dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      if (e.buffTimer > 0) {
        e.buffTimer -= dt;
        if (e.buffTimer <= 0) { e.buffTimer = 0; e.buffMult = 1; }
      }
      if (!e.alive) {
        if (e.respawnTimer > 0) {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) this.respawn(e);
        }
        continue;
      }
      const px = e.x, pz = e.z;
      if (e.kind === 'bot') {
        if (live) { const inp = botThink(this, e); stepMotion(e, inp, dt, this.map); this.trackStuck(e, inp, dt); }
      } else if (e.kind === 'mob') {
        if (live) { const inp = mobThink(this, e, dt); stepMotion(e, inp, dt, this.map); this.trackStuck(e, inp, dt); }
      } else if (e.kind === 'minion' || e.kind === 'turret' || e.kind === 'core') {
        // Lane units (Conquest) are driven by the mode controller.
        if (live) { const inp = this.thinkFor(e, dt); if (inp && e.speed) stepMotion(e, inp, dt, this.map); }
      } else if (e.kind === 'player') {
        let inp = { dx: 0, dz: 0, jump: false };
        if (e.connected) {
          if (e.queue.length) {
            inp = e.queue.shift();
            e.ackSeq = inp.seq;
            e.lastDx = inp.dx;
            e.lastDz = inp.dz;
          } else {
            inp = { dx: e.lastDx, dz: e.lastDz, jump: false };
          }
        }
        stepMotion(e, inp, dt, this.map);
      }
      if (e.classId) stepDrive(e, Math.abs(e.x - px) + Math.abs(e.z - pz) > 0.01, dt);
      if (e.casting) {
        e.casting.rem -= dt;
        if (e.casting.rem <= 0) {
          const c = e.casting;
          e.casting = null;
          if (live) this.resolveAbility(e, c.def, c.cx, c.cz, c.targetId);
        }
      }
    }
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      if (t.follow) {
        const f = this.entities.get(t.follow);
        if (f && f.alive) { t.x = f.x; t.z = f.z; }
      }
      t.rem -= dt;
      if (t.rem <= 0) {
        this.telegraphs.splice(i, 1);
        if (t.onResolve) t.onResolve();
      }
    }
    if (this.zones.length) this.stepZones(dt);
    for (const p of this.pickups) {
      if (!p.active) {
        p.timer -= dt;
        if (p.timer <= 0) p.active = true;
        continue;
      }
      for (const e of this.entities.values()) {
        if ((e.kind === 'player' || e.kind === 'bot') && e.alive && e.hp < e.maxHp && dist(e.x, e.z, p.x, p.z) < PICKUP_RADIUS) {
          this.heal(null, e, PICKUP_HEAL, { id: 'medpack' });
          p.active = false;
          p.timer = PICKUP_RESPAWN;
          this.log.add('pickup', this.time, { id: p.id, dst: e.id });
          break;
        }
      }
    }
    for (const c of this.controllers) if (c.step) c.step(this, dt);
  }

  describeEntity(e) {
    // Lane minions are numerous: a short record keeps the snapshot small.
    if (e.kind === 'minion') return { id: e.id, n: e.name, k: 'minion', tm: e.team, ar: e.minion, x: round2(e.x), z: round2(e.z), y: 0, yaw: round2(e.yaw), sp: e.speed, rd: e.radius, hp: Math.round(e.hp), mhp: e.maxHp, sh: 0, a: e.alive ? 1 : 0, cd: {}, rs: 0, kills: 0, deaths: 0, score: 0 };
    const cd = {};
    for (const k of Object.keys(e.cooldowns)) if (e.cooldowns[k] > 0) cd[k] = round2(e.cooldowns[k]);
    return {
      id: e.id, n: e.name, k: e.kind, tm: e.team, c: e.classId, v: e.variant,
      x: round2(e.x), z: round2(e.z), y: round2(e.y), yaw: round2(e.yaw), sp: round2(e.speed), rd: e.radius,
      hp: Math.round(e.hp), mhp: e.maxHp, sh: Math.round(e.shield),
      a: e.alive ? 1 : 0, st: e.stun > 0 ? 1 : 0, ar: e.archetype, cd,
      cast: e.casting ? { k: e.casting.key, n: e.casting.def.name, r: round2(e.casting.rem), t: round2(e.casting.total) } : null,
      kills: e.kills, deaths: e.deaths, score: Math.round(e.score), ack: e.ackSeq, rs: round2(e.respawnTimer),
      cr: e.carrying, bf: e.buffMult > 1 ? 1 : 0, ct: e.connected ? 1 : 0,
      cos: e.cosmetics,
      in: e.kind === 'bot' || e.kind === 'mob' || e.kind === 'boss' ? e.intent || null : undefined,
      sk: e.stuck ? 1 : 0,
      iv: e.invulnerable ? 1 : undefined,
      tt: e.tauntUntil > this.time ? 1 : undefined, // taunted (PvP): deals less damage to anyone but the taunter
      ln: e.lane || undefined,
      dr: e.classId ? Math.round(e.drive || 0) : undefined, // class drive meter (drive.js)
      sg: e.splitGroup || undefined,
      ad: e.add ? 1 : undefined, // a boss add (kill it first: it shields the boss)
      // Bosses: which one, its phase, the damage it takes (below 1 shielded by adds, 0 untouchable, above 1
      // exposed), whether it is sealed (a later stage) and whether it has enraged, for the boss frame.
      ...(e.kind === 'boss' ? { b: e.bossId, ph: e.phase || 1, dt: e.invulnerable ? 0 : round2(e.damageTaken ?? 1), sl: e.sealed ? 1 : 0, en: e.enraged ? 1 : 0 } : {}),
    };
  }

  snapshot() {
    const ents = [];
    for (const e of this.entities.values()) ents.push(this.describeEntity(e));
    const ctl = [];
    for (const c of this.controllers) if (c.describe) ctl.push(c.describe(this));
    return {
      t: this.tick,
      time: round2(this.time),
      state: this.matchState,
      winner: this.winner,
      winnerName: this.winner === null || this.winner === undefined ? null : this.teamNames[this.winner],
      ents,
      tel: this.telegraphs.map((t) => ({ id: t.id, x: round2(t.x), z: round2(t.z), r: t.r, rem: round2(t.rem), total: round2(t.total), kind: t.kind, team: t.team, f: t.follow || undefined, n: t.name || undefined, h: t.hint || undefined, o: t.owner || undefined })),
      zones: this.zones.map((z) => ({ id: z.id, x0: z.minX, x1: z.maxX, z0: z.minZ, z1: z.maxZ, s: z.state, rem: round2(z.rem), big: z.big ? 1 : 0, l: z.label || undefined })),
      pk: this.pickups.map((p) => ({ id: p.id, x: p.x, z: p.z, a: p.active ? 1 : 0 })),
      flags: Object.fromEntries(Object.entries(this.flags).map(([k, f]) => [k, { x: round2(f.x), z: round2(f.z), c: f.carrier, h: f.atHome ? 1 : 0, d: f.dropped ? 1 : 0 }])),
      feed: this.killFeed.slice(-6),
      ctl,
    };
  }
}
