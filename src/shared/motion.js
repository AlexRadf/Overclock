// Shared movement step. The server applies it to real entities and the client applies it
// to predicted state, so both produce identical results for the same input.
import { clamp, resolveWalls } from './geometry.js';
import { GRAVITY, JUMP_SPEED } from './constants.js';

export function stepMotion(s, input, dt, map) {
  let dx = clamp(input.dx || 0, -1, 1);
  let dz = clamp(input.dz || 0, -1, 1);
  const len = Math.hypot(dx, dz);
  if (len > 1) { dx /= len; dz /= len; }
  if (s.stun > 0) { dx = 0; dz = 0; }
  if (dx || dz) {
    s.yaw = Math.atan2(dx, dz);
    const step = s.speed * dt;
    const nx = clamp(s.x + dx * step, -map.bounds, map.bounds);
    const nz = clamp(s.z + dz * step, -map.bounds, map.bounds);
    const p = resolveWalls(nx, nz, s.radius, map.walls);
    s.x = p.x;
    s.z = p.z;
  }
  if (input.jump && s.stun <= 0 && s.y <= 0.0001) s.vy = JUMP_SPEED;
  s.vy -= GRAVITY * dt;
  s.y += s.vy * dt;
  if (s.y <= 0) { s.y = 0; s.vy = 0; }
  return s;
}
