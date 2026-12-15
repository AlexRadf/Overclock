// Tab-targeting. Enemies in front of the camera come first, then the nearest: what you are looking at is what
// you meant. Pure functions, so they can be tested headless.
import { isEnemy } from '../shared/teams.js';

export const TARGET_RANGE = 50;

// Snapshot entities carry their team as `tm`; the shared rule reads `team`.
export const hostile = (a, b) => !!a && !!b && isEnemy({ id: a.id, team: a.tm }, { id: b.id, team: b.tm });

// Lower is better: distance, plus a penalty that grows as the enemy leaves the middle of the view.
export function targetScore(me, e, camYaw) {
  const dx = e.x - me.x, dz = e.z - me.z;
  const d = Math.hypot(dx, dz);
  // The camera looks along (-sin yaw, -cos yaw).
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const cos = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
  return d + (1 - cos) * 14;
}

// Enemies within range, best first.
export function rankTargets(me, enemies, camYaw, range = TARGET_RANGE) {
  return enemies.filter((e) => Math.hypot(e.x - me.x, e.z - me.z) <= range)
    .map((e) => ({ e, s: targetScore(me, e, camYaw) }))
    .sort((a, b) => a.s - b.s)
    .map((o) => o.e);
}
