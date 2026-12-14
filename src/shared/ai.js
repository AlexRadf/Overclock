// Bot and open-world mob decision making. Pure functions of world state. They request actions through the world API.
import { dist } from './geometry.js';
import { CLASSES } from './classes.js';
import { isEnemy } from './teams.js';

const MELEE = new Set(['juggernaut', 'breacher']);
const isPlayer = (e) => e.kind === 'player' || e.kind === 'bot';

function dirTo(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { dx: 0, dz: 0, jump: false };
  return { dx: dx / d, dz: dz / d, jump: false };
}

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

  // A flag carrier runs for home; it only fights enemies that are already close.
  const carrying = e.carrying !== null && e.carrying !== undefined;
  const engageRange = carrying ? 3 : 16;
  let dest = enemy && dist(e.x, e.z, enemy.x, enemy.z) < engageRange ? enemy : w.objectiveFor(e);
  if (!dest) dest = enemy || w.nearestEnemy(e, Infinity);
  if (!dest) return out;
  const stopAt = dest === enemy ? (MELEE.has(e.classId) ? 2.2 : 10) : dest === w.nearestEnemy(e, Infinity) ? 4 : 0.8;
  if (dist(e.x, e.z, dest.x, dest.z) > stopAt) {
    // Bots steer straight with no pathfinding. If they make no progress for a
    // second, sidestep perpendicular to the goal for a short burst.
    const p = e.botProbe || (e.botProbe = { x: e.x, z: e.z, t: 0, side: 1, sideT: 0 });
    p.t += 0.05;
    if (p.sideT > 0) {
      p.sideT -= 0.05;
      const d = dist(e.x, e.z, dest.x, dest.z) || 1;
      const px = -(dest.z - e.z) / d * p.side, pz = (dest.x - e.x) / d * p.side;
      return { dx: px, dz: pz, jump: false };
    }
    if (p.t >= 1) {
      if (dist(e.x, e.z, p.x, p.z) < 0.5) { p.sideT = 0.8; p.side = -p.side; }
      p.x = e.x; p.z = e.z; p.t = 0;
    }
    return dirTo(e, dest);
  }
  return out;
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
    return dirTo(e, e.home);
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
  return dirTo(e, t);
}
