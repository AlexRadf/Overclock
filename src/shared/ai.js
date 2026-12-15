// Bot and open-world mob decision making. Pure functions of world state. They request actions through the world API.
import { dist } from './geometry.js';
import { CLASSES, CLASS_IDS } from './classes.js';
import { isEnemy, isSquadTeam } from './teams.js';
import { steerTo } from './nav.js';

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
    if (ally && w.canUse(e, '1')) w.useAbility(e.id, '1', { targetId: ally.id });
  }

  const enemy = w.nearestEnemy(e, 30);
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
    if (e.abilities.Q && d > 6 && d < 12 && w.canUse(e, 'Q') && w.rng() < 0.05) w.useAbility(e.id, 'Q', {});
  }

  // Step out of any hostile telegraph first (boss slams, coolant spills, enemy ground casts).
  const away = dodgeTelegraphs(w, e);
  if (away) return away;

  // Modes decide how far a bot strays from its objective to fight (CTF carriers barely do).
  const engageRange = w.engageRangeFor(e);
  let dest = enemy && dist(e.x, e.z, enemy.x, enemy.z) < engageRange ? enemy : w.objectiveFor(e);
  if (!dest) dest = enemy || w.nearestEnemy(e, Infinity);
  if (!dest) return out;
  // Melee bots close to just outside a boss's body; ranged bots hold at 10m, out of cleave reach.
  const foe = dest === enemy ? enemy : dest.kind === 'boss' ? dest : null;
  const meleeReach = foe && foe.kind === 'boss' ? 1 + foe.radius : 2.2;
  const stopAt = foe ? (MELEE.has(e.classId) ? meleeReach : 10) : dest === w.nearestEnemy(e, Infinity) ? 4 : 0.8;
  if (dist(e.x, e.z, dest.x, dest.z) > stopAt) return steerTo(w, e, dest);
  return out;
}

// Boss mechanics (slams and coolant spills) are telegraphed; a bot standing in one walks straight out.
// PvP casts are not dodged, so PvP bots trade blows as before. Returns the move, or null.
export function dodgeTelegraphs(w, e) {
  let worst = null, depth = 0;
  for (const t of w.telegraphs) {
    if (t.kind !== 'boss' && t.kind !== 'hazard') continue;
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

export function mobThink(w, e, dt) {
  const out = { dx: 0, dz: 0, jump: false };
  e.attackCd = Math.max(0, e.attackCd - dt);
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
      const d = dist(e.x, e.z, p.x, p.z);
      if (d <= e.aggro && d < bd) { best = p; bd = d; }
    }
    if (best) { t = best; e.target = best.id; }
  }
  if (!t) return out;
  if (dist(e.home.x, e.home.z, t.x, t.z) > e.leash) {
    e.target = null;
    e.returning = true;
    return out;
  }
  const d = dist(e.x, e.z, t.x, t.z);
  if (d <= e.attackRange + t.radius) {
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
