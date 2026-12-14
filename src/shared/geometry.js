// 2D (XZ plane) geometry helpers: circle vs AABB walls, segment tests.
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const round2 = (v) => Math.round(v * 100) / 100;

// Push a circle (x, z, r) out of every AABB wall. Returns the corrected position.
export function resolveWalls(x, z, r, walls) {
  for (let pass = 0; pass < 2; pass++) {
    for (const w of walls) {
      const cx = clamp(x, w.minX, w.maxX);
      const cz = clamp(z, w.minZ, w.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-12) {
        const d = Math.sqrt(d2);
        const push = (r - d) / d;
        x += dx * push;
        z += dz * push;
      } else {
        // Centre is inside the box: push out along the shortest axis.
        const left = x - w.minX, right = w.maxX - x, top = z - w.minZ, bottom = w.maxZ - z;
        const m = Math.min(left, right, top, bottom);
        if (m === left) x = w.minX - r;
        else if (m === right) x = w.maxX + r;
        else if (m === top) z = w.minZ - r;
        else z = w.maxZ + r;
      }
    }
  }
  return { x, z };
}

// Fraction t in [0,1] along segment A->B where it first enters a wall (1 = no hit).
export function segmentWallT(ax, az, bx, bz, walls) {
  let best = 1;
  const dx = bx - ax, dz = bz - az;
  for (const w of walls) {
    let t0 = 0, t1 = 1, hit = true;
    const axes = [[ax, dx, w.minX, w.maxX], [az, dz, w.minZ, w.maxZ]];
    for (const [p, d, lo, hi] of axes) {
      if (Math.abs(d) < 1e-12) {
        if (p < lo || p > hi) { hit = false; break; }
        continue;
      }
      let ta = (lo - p) / d, tb = (hi - p) / d;
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) { hit = false; break; }
    }
    if (hit && t0 < best) best = Math.max(0, t0);
  }
  return best;
}
