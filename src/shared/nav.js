// Grid pathfinding for bots and mobs. Walls are inflated by an agent radius and rasterised onto a
// 1 m grid; A* finds a path, then string-pulling removes waypoints that are in direct line of sight.
import { segmentWallT } from './geometry.js';

const CELL = 1;
const INFLATE = 0.8;
const cache = new Map();

function inflate(walls, r) {
  return walls.map((w) => ({ minX: w.minX - r, maxX: w.maxX + r, minZ: w.minZ - r, maxZ: w.maxZ + r }));
}

export class NavGrid {
  constructor(map) {
    this.bounds = map.bounds;
    this.walls = inflate(map.walls || [], INFLATE);
    this.n = Math.ceil((this.bounds * 2) / CELL);
    this.blocked = new Uint8Array(this.n * this.n);
    for (let i = 0; i < this.n; i++) {
      for (let j = 0; j < this.n; j++) {
        const { x, z } = this.center(i, j);
        const edge = this.bounds - INFLATE;
        let b = Math.abs(x) > edge || Math.abs(z) > edge;
        for (const w of this.walls) if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) { b = true; break; }
        this.blocked[i * this.n + j] = b ? 1 : 0;
      }
    }
  }

  center(i, j) { return { x: -this.bounds + (i + 0.5) * CELL, z: -this.bounds + (j + 0.5) * CELL }; }

  cellOf(x, z) {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor((x + this.bounds) / CELL)));
    const j = Math.min(this.n - 1, Math.max(0, Math.floor((z + this.bounds) / CELL)));
    return [i, j];
  }

  // The nearest open cell to (x, z), searching outward in rings.
  openCellNear(x, z) {
    const [ci, cj] = this.cellOf(x, z);
    if (!this.blocked[ci * this.n + cj]) return [ci, cj];
    for (let r = 1; r < this.n; r++) {
      let best = null, bd = Infinity;
      for (let i = ci - r; i <= ci + r; i++) {
        for (let j = cj - r; j <= cj + r; j++) {
          if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || this.blocked[i * this.n + j]) continue;
          const d = (i - ci) ** 2 + (j - cj) ** 2;
          if (d < bd) { bd = d; best = [i, j]; }
        }
      }
      if (best) return best;
    }
    return [ci, cj];
  }

  clear(ax, az, bx, bz) { return segmentWallT(ax, az, bx, bz, this.walls) >= 1; }

  // Returns a list of waypoints from (ax, az) to (bx, bz), excluding the start. Empty if unreachable.
  path(ax, az, bx, bz) {
    if (this.clear(ax, az, bx, bz)) return [{ x: bx, z: bz }];
    const n = this.n;
    const [si, sj] = this.openCellNear(ax, az);
    const [gi, gj] = this.openCellNear(bx, bz);
    const start = si * n + sj, goal = gi * n + gj;
    const g = new Float32Array(n * n).fill(Infinity);
    const from = new Int32Array(n * n).fill(-1);
    const closed = new Uint8Array(n * n);
    const open = [start];
    const f = new Float32Array(n * n).fill(Infinity);
    g[start] = 0;
    f[start] = Math.hypot(gi - si, gj - sj);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open[bi];
      open[bi] = open[open.length - 1];
      open.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = Math.floor(cur / n), cj = cur % n;
      for (const [di, dj, cost] of dirs) {
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nk = ni * n + nj;
        if (this.blocked[nk] || closed[nk]) continue;
        // No corner cutting past a blocked cell.
        if (di && dj && (this.blocked[ci * n + nj] || this.blocked[ni * n + cj])) continue;
        const ng = g[cur] + cost;
        if (ng < g[nk]) {
          g[nk] = ng;
          f[nk] = ng + Math.hypot(gi - ni, gj - nj);
          from[nk] = cur;
          open.push(nk);
        }
      }
    }
    if (from[goal] === -1 && goal !== start) return [];
    const cells = [];
    for (let k = goal; k !== -1 && k !== start; k = from[k]) cells.push(k);
    cells.reverse();
    const pts = cells.map((k) => this.center(Math.floor(k / n), k % n));
    pts.push({ x: bx, z: bz });
    // String-pull: skip any waypoint the previous kept point can see past.
    const out = [];
    let ox = ax, oz = az, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let m = pts.length - 1; m > k; m--) if (this.clear(ox, oz, pts[m].x, pts[m].z)) { far = m; break; }
      out.push(pts[far]);
      ox = pts[far].x; oz = pts[far].z;
      k = far + 1;
    }
    return out;
  }
}

export function navFor(map) {
  let g = cache.get(map);
  if (!g) { g = new NavGrid(map); cache.set(map, g); }
  return g;
}

// Steering helper: returns a unit move toward dest, following a cached path that is
// recomputed when the destination moves more than 1.5 m or every 1.5 s.
export function steerTo(w, e, dest) {
  const grid = navFor(w.map);
  const st = e.nav || (e.nav = { path: [], gx: NaN, gz: NaN, age: 0 });
  st.age += 0.05;
  if (!st.path.length || Math.hypot(dest.x - st.gx, dest.z - st.gz) > 1.5 || st.age > 1.5) {
    st.path = grid.path(e.x, e.z, dest.x, dest.z);
    st.gx = dest.x; st.gz = dest.z; st.age = 0;
  }
  while (st.path.length > 1 && Math.hypot(st.path[0].x - e.x, st.path[0].z - e.z) < 0.6) st.path.shift();
  const next = st.path[0] || dest;
  const dx = next.x - e.x, dz = next.z - e.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { dx: 0, dz: 0, jump: false };
  return { dx: dx / d, dz: dz / d, jump: false };
}
