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
    const n = this.n;
    this.blocked = new Uint8Array(n * n);
    // Edge of the world, then each wall rasterised over just the cells it covers (fast on raid-sized maps).
    const edge = this.bounds - INFLATE;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const { x, z } = this.center(i, j);
        if (Math.abs(x) > edge || Math.abs(z) > edge) this.blocked[i * n + j] = 1;
      }
    }
    // Instance maps list their rooms; everything outside them is solid, so a failed search cannot flood
    // the empty space around the instance.
    if (map.walkable) {
      const open = new Uint8Array(n * n);
      for (const r of map.walkable) {
        const i0 = Math.max(0, Math.ceil((r.minX + this.bounds) / CELL - 0.5)), i1 = Math.min(n - 1, Math.floor((r.maxX + this.bounds) / CELL - 0.5));
        const j0 = Math.max(0, Math.ceil((r.minZ + this.bounds) / CELL - 0.5)), j1 = Math.min(n - 1, Math.floor((r.maxZ + this.bounds) / CELL - 0.5));
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) open[i * n + j] = 1;
      }
      for (let k = 0; k < n * n; k++) if (!open[k]) this.blocked[k] = 1;
    }
    for (const w of this.walls) {
      const i0 = Math.max(0, Math.ceil((w.minX + this.bounds) / CELL - 0.5)), i1 = Math.min(n - 1, Math.floor((w.maxX + this.bounds) / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((w.minZ + this.bounds) / CELL - 0.5)), j1 = Math.min(n - 1, Math.floor((w.maxZ + this.bounds) / CELL - 0.5));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.blocked[i * n + j] = 1;
    }
    // Search buffers, reused by every path query; `stamp` marks which entries belong to the current search.
    this.g = new Float32Array(n * n);
    this.from = new Int32Array(n * n);
    this.seen = new Uint32Array(n * n);
    this.done = new Uint32Array(n * n);
    this.stamp = 0;
  }

  center(i, j) { return { x: -this.bounds + (i + 0.5) * CELL, z: -this.bounds + (j + 0.5) * CELL }; }

  cellOf(x, z) {
    const i = Math.min(this.n - 1, Math.max(0, Math.floor((x + this.bounds) / CELL)));
    const j = Math.min(this.n - 1, Math.max(0, Math.floor((z + this.bounds) / CELL)));
    return [i, j];
  }

  // Whether (x, z) is on open, walkable ground.
  open(x, z) { const [i, j] = this.cellOf(x, z); return !this.blocked[i * this.n + j]; }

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
    const stamp = ++this.stamp;
    const { g, from, seen, done } = this;
    const heap = new MinHeap();
    seen[start] = stamp; g[start] = 0; from[start] = -1;
    heap.push(start, Math.hypot(gi - si, gj - sj));
    const dirs = DIRS;
    let found = start === goal;
    while (heap.size && !found) {
      const cur = heap.pop();
      if (done[cur] === stamp) continue;
      done[cur] = stamp;
      if (cur === goal) { found = true; break; }
      const ci = Math.floor(cur / n), cj = cur % n;
      for (const [di, dj, cost] of dirs) {
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nk = ni * n + nj;
        if (this.blocked[nk] || done[nk] === stamp) continue;
        // No corner cutting past a blocked cell.
        if (di && dj && (this.blocked[ci * n + nj] || this.blocked[ni * n + cj])) continue;
        const ng = g[cur] + cost;
        if (seen[nk] !== stamp || ng < g[nk]) {
          seen[nk] = stamp;
          g[nk] = ng;
          from[nk] = cur;
          heap.push(nk, ng + Math.hypot(gi - ni, gj - nj));
        }
      }
    }
    if (!found) return [];
    const cells = [];
    for (let k = goal; k !== start && k !== -1; k = from[k]) cells.push(k);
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

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

// Binary min-heap of (cell, priority).
class MinHeap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const k = this.k, p = this.p;
    let i = k.length;
    k.push(key); p.push(pri);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (p[up] <= pri) break;
      k[i] = k[up]; p[i] = p[up]; i = up;
    }
    k[i] = key; p[i] = pri;
  }
  pop() {
    const k = this.k, p = this.p;
    const top = k[0];
    const lk = k.pop(), lp = p.pop();
    if (k.length) {
      let i = 0;
      const n = k.length;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mp = lp;
        if (l < n && p[l] < mp) { m = l; mp = p[l]; }
        if (r < n && p[r] < mp) { m = r; mp = p[r]; }
        if (m === i) break;
        k[i] = k[m]; p[i] = p[m]; i = m;
      }
      k[i] = lk; p[i] = lp;
    }
    return top;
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
