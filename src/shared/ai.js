// Bot and open-world mob decision making. Pure functions of world state. They request actions through the world API.
// Each think also sets e.intent, a short label of what the bot or mob is trying to do, for spectators and playtests.
import { dist, segmentWallT } from './geometry.js';
import { CLASSES, CLASS_IDS } from './classes.js';
import { isEnemy, isSquadTeam } from './teams.js';
import { steerTo, navFor } from './nav.js';

const MELEE = new Set(['juggernaut', 'breacher']);
const isPlayer = (e) => e.kind === 'player' || e.kind === 'bot';

export function botThink(w, e) {
  const out = { dx: 0, dz: 0, jump: false };
  if (!w.live || !e.alive) return out;
  const cls = CLASSES[e.classId];

  if (cls.role === 'Healer') {
    let ally = null;
    for (const a of w.entities.values()) {
      if (!a.alive || !isPlayer(a) || a.team !== e.team || a.hp >= a.maxHp * 0.7) continue;
      if (dist(e.x, e.z, a.x, a.z) > 20) continue;
      if (!ally || a.hp / a.maxHp < ally.hp / ally.maxHp) ally = a;
    }
    if (ally && w.canUse(e, '1') && w.useAbility(e.id, '1', { targetId: ally.id }).ok) e.healing = ally.name;
  }

  // In an instance the squad's priority (adds, a split proxy, the boss) comes first; else the nearest enemy.
  const focus = w.focusFor(e);
  const picked = focus ? undefined : w.targetFor(e, 30);
  const enemy = focus && dist(e.x, e.z, focus.x, focus.z) <= 30 ? focus : picked !== undefined ? picked : w.nearestEnemy(e, 30);
  // A Juggernaut about to take a tank buster raises Iron Guard.
  if (e.classId === 'juggernaut' && w.canUse(e, '3') && w.telegraphs.some((t) => t.kind === 'buster' && t.follow === e.id)) w.useAbility(e.id, '3', {});
  if (enemy) {
    const d = dist(e.x, e.z, enemy.x, enemy.z);
    const keys = w.rng() < 0.5 ? ['1', '2', '3', '6'] : ['6', '3', '2', '1'];
    for (const key of keys) {
      const def = e.abilities[key];
      if (!def || !w.canUse(e, key)) continue;
      let ok = false;
      if (def.kind === 'single' && d <= def.range + enemy.radius) ok = w.useAbility(e.id, key, { targetId: enemy.id }).ok;
      else if (def.kind === 'aoe' && def.hits === 'enemy' && d <= def.radius + 1) ok = w.useAbility(e.id, key, {}).ok;
      else if (def.kind === 'aoe' && def.hits === 'ally' && w.hurtAllyNear(e, def.radius + 2)) ok = w.useAbility(e.id, key, {}).ok;
      else if (def.kind === 'ground' && d <= def.range) ok = w.useAbility(e.id, key, { gx: enemy.x, gz: enemy.z }).ok;
      else if (def.kind === 'self' && key === '6' && d <= 10) ok = w.useAbility(e.id, key, {}).ok;
      else if (def.kind === 'self' && key === '3' && d <= 8) ok = w.useAbility(e.id, key, {}).ok;
      if (ok) break;
    }
    // Mobility: melee bots use it to close in. Ranged bots never dive; the medic blinks away when caught.
    if (e.abilities.Q && w.canUse(e, 'Q')) {
      if (MELEE.has(e.classId) && d > 6 && d < 12 && w.rng() < 0.05 && !mobilityIntoVoid(w, e)) w.useAbility(e.id, 'Q', {});
      else if (!MELEE.has(e.classId) && d < 3.5 && e.hp < e.maxHp * 0.6) {
        e.yaw = Math.atan2(e.x - enemy.x, e.z - enemy.z);
        if (!mobilityIntoVoid(w, e)) w.useAbility(e.id, 'Q', {});
      }
    }
  }

  // Off broken floor first, then out of any hostile telegraph (boss slams, whirls, coolant spills, marks).
  const floor = leaveVoid(w, e);
  if (floor) return floor;
  const mark = carryMark(w, e);
  if (mark) return mark;
  const away = dodgeTelegraphs(w, e);
  if (away) { e.intent = 'Dodging a telegraph'; return guardFloor(w, e, away); }

  // Modes decide how far a bot strays from its objective to fight (CTF carriers barely do).
  const engageRange = w.engageRangeFor(e);
  let dest = enemy && dist(e.x, e.z, enemy.x, enemy.z) < engageRange ? enemy : w.objectiveFor(e);
  if (!dest) dest = enemy || w.nearestEnemy(e, Infinity);
  if (!dest) { e.intent = 'Idle: nothing to do'; return out; }
  e.intent = intentFor(e, dest, enemy, w.labelFor(e));
  // Melee bots close to just outside a boss's body; ranged bots hold at 10m, out of cleave reach.
  const foe = dest === enemy ? enemy : dest.id && dest.hp !== undefined && isEnemy(e, dest) ? dest : null;
  const meleeReach = foe && foe.kind === 'boss' ? 1 + foe.radius : 1.4 + (foe ? foe.radius : 0.5);
  const stopAt = foe ? (MELEE.has(e.classId) ? meleeReach : foe.kind === 'boss' ? 10 : 8) : 0.8;
  const dd = dist(e.x, e.z, dest.x, dest.z);
  // Melee damage dealers (not the tank) pull back from a boss when low and return once healed.
  if (e.classId !== 'juggernaut' && MELEE.has(e.classId)) {
    if (e.hp < e.maxHp * 0.35) e.retreating = true;
    else if (e.hp > e.maxHp * 0.75) e.retreating = false;
  }
  const pullBack = foe && foe.kind === 'boss' && e.retreating;
  if (pullBack && dd >= 9) { e.intent = `Waiting for heals, out of ${foe.name}'s reach`; return out; }
  // Ranged bots back out of a boss's cleave reach rather than standing in it.
  if (foe && foe.kind === 'boss' && ((!MELEE.has(e.classId) && dd < 7) || (pullBack && dd < 10))) {
    e.intent = pullBack ? `Pulling back from ${foe.name} to heal` : `Backing off ${foe.name}`;
    // Path to an open spot 10m out on the bot's side of the boss, so it never backs into a wall.
    const ux = (e.x - foe.x) / (dd || 1), uz = (e.z - foe.z) / (dd || 1);
    const b = w.bounds - 1;
    const spot = { x: Math.max(-b, Math.min(b, foe.x + ux * 10)), z: Math.max(-b, Math.min(b, foe.z + uz * 10)) };
    return guardFloor(w, e, steerTo(w, e, spot));
  }
  if (dd > stopAt) return guardFloor(w, e, steerTo(w, e, dest));
  return out;
}

// Whether the bot's mobility (a charge, dash or blink along its facing) would cross broken floor.
function mobilityIntoVoid(w, e) {
  if (!w.zones.length) return false;
  const reach = (e.abilities.Q && e.abilities.Q.dist) || 6;
  const to = { x: e.x + Math.sin(e.yaw) * reach, z: e.z + Math.cos(e.yaw) * reach };
  const d = dist(e.x, e.z, to.x, to.z);
  for (let k = 1; k <= Math.ceil(d / 0.5); k++) {
    const f = Math.min(1, (k * 0.5) / d);
    const zn = w.zoneAt(e.x + (to.x - e.x) * f, e.z + (to.z - e.z) * f, ['void']);
    if (zn && (zn.squad === null || zn.squad === e.team)) return true;
  }
  return false;
}

// A bot never walks onto broken floor: if the next step lands in a crack, it turns along the crack's edge
// (the nearer side to its heading) or waits. Collapsing platforms are left to leaveVoid, which runs first.
function guardFloor(w, e, mv) {
  if (!mv || (!mv.dx && !mv.dz) || !w.zones.length) return mv;
  const hot = (x, z) => { const zn = w.zoneAt(x, z, ['void']); return zn && !zn.big && (zn.squad === null || zn.squad === e.team); };
  const ahead = 1.2 + e.radius;
  // Sampled along the step, so a diagonal heading cannot clip a crack's corner.
  const blocked = (dx, dz) => [0.4, 0.8, ahead].some((d) => hot(e.x + dx * d, e.z + dz * d));
  if (!blocked(mv.dx, mv.dz)) return mv;
  for (const a of [Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2]) {
    const c = Math.cos(a), s = Math.sin(a);
    const dx = mv.dx * c - mv.dz * s, dz = mv.dx * s + mv.dz * c;
    if (!blocked(dx, dz)) { e.nav = null; return { ...mv, dx, dz }; }
  }
  e.intent = 'Waiting at the edge of broken floor';
  return { ...mv, dx: 0, dz: 0 };
}

// A bot standing on a collapsing platform or a crack walks off it: to the squad's checkpoint when the whole
// platform is going, else straight out of the crack.
function leaveVoid(w, e) {
  if (!w.zones.length) return null;
  const zn = w.zoneAt(e.x, e.z, ['warn', 'void']);
  if (!zn || (zn.squad !== null && zn.squad !== e.team)) return null;
  if (zn.big) {
    const safe = w.objectiveFor(e) || w.safePointFor(e);
    if (safe && !w.zoneAt(safe.x, safe.z, ['warn', 'void'])) { e.intent = `Running off ${zn.label || 'the collapsing floor'}`; return steerTo(w, e, safe); }
  }
  // Out by the nearest edge that is not walled off.
  const exits = [{ x: zn.minX - 1, z: e.z }, { x: zn.maxX + 1, z: e.z }, { x: e.x, z: zn.minZ - 1 }, { x: e.x, z: zn.maxZ + 1 }]
    .filter((p) => segmentWallT(e.x, e.z, p.x, p.z, w.walls) >= 1)
    .sort((a, b) => dist(e.x, e.z, a.x, a.z) - dist(e.x, e.z, b.x, b.z));
  const to = exits[0] || w.safePointFor(e);
  e.intent = 'Stepping off broken floor';
  if (!to) return null;
  e.nav = null;
  const vx = to.x - e.x, vz = to.z - e.z;
  const len = Math.hypot(vx, vz) || 1;
  return { dx: vx / len, dz: vz / len, jump: false };
}

// A marked bot carries the mark away from the rest of the squad before it bursts.
function carryMark(w, e) {
  const t = w.telegraphs.find((x) => x.kind === 'mark' && x.follow === e.id);
  if (!t) return null;
  let sx = 0, sz = 0, n = 0;
  for (const a of w.entities.values()) {
    if (a === e || !a.alive || !isPlayer(a) || a.team !== e.team) continue;
    if (dist(a.x, a.z, e.x, e.z) > t.r + 6) continue;
    sx += a.x; sz += a.z; n++;
  }
  if (!n) { e.intent = 'Holding a mark clear of the squad'; return { dx: 0, dz: 0, jump: false }; }
  const ux = e.x - sx / n, uz = e.z - sz / n;
  const len = Math.hypot(ux, uz) || 1;
  // Straight away from the squad if that way is open, else the nearest open heading to it.
  let spot = null;
  for (const a of [0, Math.PI / 3, -Math.PI / 3, (2 * Math.PI) / 3, (-2 * Math.PI) / 3]) {
    const c = Math.cos(a), sn = Math.sin(a);
    const p = { x: e.x + ((ux * c - uz * sn) / len) * 8, z: e.z + ((ux * sn + uz * c) / len) * 8 };
    if (segmentWallT(e.x, e.z, p.x, p.z, w.walls) >= 1 && navFor(w.map).open(p.x, p.z)) { spot = p; break; }
  }
  if (!spot) { e.intent = 'Holding a mark clear of the squad'; return { dx: 0, dz: 0, jump: false }; }
  e.intent = 'Carrying a mark away from the squad';
  return steerTo(w, e, spot);
}

// Boss mechanics (slams, whirls, coolant spills, someone else's mark) are telegraphed; a bot standing in
// one walks straight out. PvP casts are not dodged, so PvP bots trade blows as before. Returns the move, or null.
export function dodgeTelegraphs(w, e) {
  let worst = null, depth = 0;
  for (const t of w.telegraphs) {
    if (t.kind !== 'boss' && t.kind !== 'hazard' && t.kind !== 'mark') continue;
    if (t.follow === e.id) continue;
    if (t.squad !== null && t.squad !== undefined && t.squad !== e.team) continue;
    if (t.team === e.team || (isSquadTeam(t.team) && isSquadTeam(e.team))) continue;
    const d = dist(e.x, e.z, t.x, t.z);
    const margin = t.r + e.radius + 0.6 - d;
    if (margin > depth) { worst = t; depth = margin; }
  }
  if (!worst) return null;
  let vx = e.x - worst.x, vz = e.z - worst.z;
  const len = Math.hypot(vx, vz);
  if (len < 0.05) { vx = Math.cos(e.yaw); vz = -Math.sin(e.yaw); } else { vx /= len; vz /= len; }
  e.nav = null;
  return { dx: vx, dz: vz, jump: false };
}

// What a bot is doing, in words. dest is where it is going (an entity, a capture point or a position).
function intentFor(e, dest, enemy, label) {
  let what;
  // An instance's label ("Killing add ...", "Clearing Hallway 2: ...") wins when the bot is on that target.
  if (label && (dest !== enemy || (dest.name && label.includes(dest.name)))) what = label;
  else if (dest === enemy || (dest.kind && dest.kind !== 'bot' && dest.kind !== 'player' && dest.id)) what = `Fighting ${dest.name || dest.archetypeName || 'enemy'}`;
  else if (dest.label) what = dest.label;
  else if (dest.id && dest.r) what = `Taking point ${dest.id}`;
  else if (dest.kind === 'bot' || dest.kind === 'player') what = dest.team === e.team ? `Escorting ${dest.name}` : `Hunting ${dest.name}`;
  else what = 'Moving to objective';
  if (e.healing) { what = `Healing ${e.healing}; ${what}`; e.healing = null; }
  return what;
}

export function mobThink(w, e, dt) {
  const out = { dx: 0, dz: 0, jump: false };
  e.attackCd = Math.max(0, e.attackCd - dt);
  e.intent = e.returning ? 'Leashing home' : 'Idle at camp';
  if (e.returning) {
    if (dist(e.x, e.z, e.home.x, e.home.z) < 0.8) {
      e.returning = false;
      e.hp = e.maxHp;
      e.target = null;
      return out;
    }
    return steerTo(w, e, e.home);
  }
  let t = e.target ? w.entities.get(e.target) : null;
  if (t && !t.alive) t = null;
  if (!t) {
    let best = null, bd = Infinity;
    for (const p of w.entities.values()) {
      if (!p.alive || !isPlayer(p) || !isEnemy(e, p)) continue;
      if (e.squad !== undefined && e.squad !== null && p.team !== e.squad) continue; // instance monsters fight their own squad only
      const d = dist(e.x, e.z, p.x, p.z);
      if (d <= e.aggro && d < bd) { best = p; bd = d; }
    }
    if (best) { t = best; e.target = best.id; }
  }
  if (!t) return out;
  e.intent = `Chasing ${t.name}`;
  if (dist(e.home.x, e.home.z, t.x, t.z) > e.leash) {
    e.target = null;
    e.returning = true;
    return out;
  }
  const d = dist(e.x, e.z, t.x, t.z);
  if (d <= e.attackRange + t.radius) {
    e.intent = `Attacking ${t.name}`;
    if (e.attackCd <= 0) {
      e.attackCd = e.attackInterval;
      w.damage(e, t, e.attack, { id: 'claw', name: e.archetypeName });
    }
    return out;
  }
  return steerTo(w, e, t);
}

// Class for the next bot on a team: cycles through every class within that team, so a
// full team of four bots fields one of each.
export function botClassFor(w, team) {
  let n = 0;
  for (const e of w.entities.values()) if ((e.kind === 'bot' || e.kind === 'player') && e.team === team) n++;
  return CLASS_IDS[n % CLASS_IDS.length];
}
