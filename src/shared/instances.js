// Instances: dungeons (a squad of four or five, three bosses) and raids (ten contractors, nine bosses).
// Each is a route laid out in a straight line from the entrance (+z) towards -z:
//   entrance  - where the squad starts
//   hall      - a hallway with a trash pack to clear
//   arena     - a boss arena; `bays` splits it into three bays (west, centre, east) for multi-phase bosses
//   final     - the final boss's three platforms joined by narrow bridges; the second has a divider for the split
// Every arena and platform names its simulation (`sim`, a biome from biomes.js); the hallway before an arena,
// or the bridge before a platform, runs the same simulation, and the entrance is the bare staging deck.
// layoutInstance turns a route into walls, spawns, pickups and an ordered list of stages (trash packs and
// bosses) for the instance controller. A race lays out two copies side by side, one wing per squad.
import { BOSSES } from './encounters.js';

export const INSTANCES = {
  vault: {
    id: 'vault', kind: 'dungeon', name: 'Vault Chamber', size: 4, max: 5, trashScale: { hp: 1.8, dmg: 1.2 },
    blurb: 'Security wing under the Helix vault: Dock Warden, Quartermaster Ilse, Foreman Vex.',
    route: [
      { seg: 'entrance', w: 18, d: 12 },
      { seg: 'hall', w: 8, d: 24, trash: [['grunt', 3], ['drone', 1]] },
      { seg: 'arena', w: 32, d: 32, boss: 'dock_warden', sim: 'neon_city' },
      { seg: 'hall', w: 8, d: 24, trash: [['enforcer', 1], ['grunt', 2], ['sentry', 1]] },
      { seg: 'arena', w: 32, d: 32, boss: 'quartermaster_ilse', sim: 'dunes' },
      { seg: 'hall', w: 8, d: 22, trash: [['enforcer', 2], ['drone', 2]] },
      { seg: 'arena', w: 42, d: 36, boss: 'foreman_vex', sim: 'magma', bays: true },
    ],
  },
  coolant_works: {
    id: 'coolant_works', kind: 'dungeon', name: 'Coolant Works', size: 4, max: 5, trashScale: { hp: 1.8, dmg: 1.2 },
    blurb: 'Flooded pump halls: Pump Golem, Brood Matron, Chief Engineer Rusk.',
    route: [
      { seg: 'entrance', w: 18, d: 12 },
      { seg: 'hall', w: 8, d: 24, trash: [['drone', 3]] },
      { seg: 'arena', w: 32, d: 32, boss: 'pump_golem', sim: 'reef' },
      { seg: 'hall', w: 8, d: 24, trash: [['enforcer', 1], ['sentry', 2]] },
      { seg: 'arena', w: 32, d: 32, boss: 'brood_matron', sim: 'jungle' },
      { seg: 'hall', w: 8, d: 22, trash: [['drone', 2], ['enforcer', 1], ['grunt', 2]] },
      { seg: 'arena', w: 42, d: 36, boss: 'chief_engineer_rusk', sim: 'glacier', bays: true },
    ],
  },
  helix_spire: {
    id: 'helix_spire', kind: 'raid', name: 'Helix Spire', size: 10, max: 10,
    blurb: 'Nine floors of Helix Dynamics headquarters, up to the Chairman\'s penthouse.',
    trashScale: { hp: 2.5, dmg: 1.3 },
    route: [
      { seg: 'entrance', w: 24, d: 14 },
      { seg: 'hall', w: 10, d: 26, trash: [['enforcer', 2], ['drone', 3]] },
      { seg: 'arena', w: 40, d: 36, boss: 'lobby_sentinel', sim: 'neon_city' },
      { seg: 'hall', w: 10, d: 22, trash: [['sentry', 2], ['enforcer', 2]] },
      { seg: 'arena', w: 40, d: 36, boss: 'compliance_officer', sim: 'glacier' },
      { seg: 'hall', w: 10, d: 22, trash: [['drone', 4], ['grunt', 3]] },
      { seg: 'arena', w: 40, d: 36, boss: 'recruiter_vane', sim: 'jungle' },
      { seg: 'hall', w: 10, d: 22, trash: [['enforcer', 3], ['sentry', 1]] },
      { seg: 'arena', w: 48, d: 40, boss: 'freight_master', sim: 'dunes', bays: true },
      { seg: 'hall', w: 10, d: 22, trash: [['drone', 3], ['enforcer', 2]] },
      { seg: 'arena', w: 40, d: 36, boss: 'auditor_prime', sim: 'reef' },
      { seg: 'hall', w: 10, d: 22, trash: [['sentry', 3], ['grunt', 3]] },
      { seg: 'arena', w: 40, d: 36, boss: 'liquidator', sim: 'magma' },
      { seg: 'hall', w: 10, d: 22, trash: [['enforcer', 3], ['drone', 2]] },
      { seg: 'arena', w: 40, d: 36, boss: 'synergy_collective', sim: 'storm' },
      { seg: 'hall', w: 10, d: 22, trash: [['enforcer', 2], ['sentry', 2], ['drone', 2]] },
      { seg: 'arena', w: 48, d: 40, boss: 'coo_voss', sim: 'orbital', bays: true },
      { seg: 'hall', w: 10, d: 20, trash: [['enforcer', 4]] },
      { seg: 'final', boss: 'chairman', platforms: [{ w: 34, d: 30, sim: 'boardroom' }, { w: 44, d: 34, divider: true, sim: 'magma' }, { w: 28, d: 28, sim: 'orbital' }], bridge: { w: 6, d: 14 } },
    ],
  },
};

export const DUNGEON_IDS = Object.keys(INSTANCES).filter((k) => INSTANCES[k].kind === 'dungeon');
export const RAID_IDS = Object.keys(INSTANCES).filter((k) => INSTANCES[k].kind === 'raid');
export const bossesOf = (inst) => inst.route.filter((r) => r.boss).map((r) => BOSSES[r.boss]);

const WALL = 1;

// Expands the route into straight segments (the final boss becomes platform, bridge, platform, ...).
function segmentsOf(route) {
  const segs = [];
  route.forEach((r, i) => {
    if (r.seg !== 'final') { segs.push({ ...r, route: i }); return; }
    r.platforms.forEach((p, k) => {
      if (k > 0) segs.push({ seg: 'bridge', w: r.bridge.w, d: r.bridge.d, route: i });
      segs.push({ seg: 'platform', w: p.w, d: p.d, divider: !!p.divider, platform: k, route: i, boss: r.boss, sim: p.sim });
    });
  });
  // A hallway or bridge runs the simulation of the arena or platform it leads to.
  let next = 'staging';
  for (let k = segs.length - 1; k >= 0; k--) {
    const sg = segs[k];
    if (sg.seg === 'entrance') sg.sim = 'staging';
    else if (sg.sim) next = sg.sim;
    else sg.sim = next;
  }
  return segs;
}

const rect = (cx, w, z0, z1) => ({ minX: cx - w / 2, maxX: cx + w / 2, minZ: z0, maxZ: z1 });
const mid = (r) => ({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 });

// Lays out one wing at x = cx. Returns walls, spawn points, pickups and stages.
function layoutWing(inst, cx, zTop) {
  const segs = segmentsOf(inst.route);
  let z = zTop;
  for (const s of segs) { s.z1 = z; s.z0 = z - s.d; z = s.z0; }
  const walls = [];
  const h = (s) => (s.seg === 'arena' || s.seg === 'platform' ? 5 : 4);
  segs.forEach((s, i) => {
    walls.push({ minX: cx - s.w / 2 - WALL, maxX: cx - s.w / 2, minZ: s.z0, maxZ: s.z1, h: h(s) });
    walls.push({ minX: cx + s.w / 2, maxX: cx + s.w / 2 + WALL, minZ: s.z0, maxZ: s.z1, h: h(s) });
    if (i === 0) walls.push({ minX: cx - s.w / 2 - WALL, maxX: cx + s.w / 2 + WALL, minZ: s.z1, maxZ: s.z1 + WALL, h: h(s) });
    if (i === segs.length - 1) walls.push({ minX: cx - s.w / 2 - WALL, maxX: cx + s.w / 2 + WALL, minZ: s.z0 - WALL, maxZ: s.z0, h: h(s) });
    const next = segs[i + 1];
    if (next && next.w !== s.w) {
      const W = Math.max(s.w, next.w), n = Math.min(s.w, next.w);
      const b = s.z0, hh = Math.max(h(s), h(next));
      walls.push({ minX: cx - W / 2 - WALL, maxX: cx - n / 2, minZ: b - 0.5, maxZ: b + 0.5, h: hh });
      walls.push({ minX: cx + n / 2, maxX: cx + W / 2 + WALL, minZ: b - 0.5, maxZ: b + 0.5, h: hh });
    }
    // Bays: two dividers open towards the entrance, so the raid walks round them to reach the side bays.
    if (s.bays) for (const side of [-1, 1]) {
      const x = cx + side * s.w / 6;
      walls.push({ minX: x - 0.5, maxX: x + 0.5, minZ: s.z0, maxZ: s.z1 - 10, h: 4 });
    }
    // The split platform: a divider down the middle, open at both ends, sends half the raid each way.
    if (s.divider) walls.push({ minX: cx - 0.75, maxX: cx + 0.75, minZ: s.z0 + 8, maxZ: s.z1 - 6, h: 5 });
  });

  const entrance = segs[0];
  const spawns = [];
  for (let k = 0; k < 10; k++) {
    const row = Math.floor(k / 5), col = k % 5;
    spawns.push({ x: cx + (col - 2) * Math.min(3, entrance.w / 6), z: entrance.z1 - 3 - row * 2.5 });
  }
  const pickups = [];
  const stages = [];
  const scale = inst.trashScale || { hp: 1, dmg: 1 };
  let hallNo = 0;
  for (const s of segs) {
    const r = rect(cx, s.w, s.z0, s.z1);
    const checkpoint = { x: cx, z: s.z1 - 2.5 };
    if (s.seg === 'hall') {
      hallNo++;
      pickups.push({ x: cx + s.w / 2 - 1.5, z: s.z1 - 3 });
      if (!s.trash || !s.trash.length) continue;
      const mobs = [];
      const all = s.trash.flatMap(([a, n]) => Array.from({ length: n }, () => a));
      all.forEach((a, k) => {
        const along = all.length > 1 ? k / (all.length - 1) : 0.5;
        mobs.push({ archetype: a, x: cx + (k % 2 ? 1.6 : -1.6), z: s.z0 + s.d * 0.3 + along * s.d * 0.35 });
      });
      stages.push({ type: 'trash', name: `Hallway ${hallNo}`, mobs, rect: r, checkpoint, scale, biome: s.sim });
    } else if (s.seg === 'arena') {
      const c = mid(r);
      const sections = s.bays
        ? [{ x: cx, z: c.z - 4, name: 'centre bay' }, { x: cx - s.w / 3, z: c.z - 4, name: 'west bay' }, { x: cx + s.w / 3, z: c.z - 4, name: 'east bay' }]
        : [{ x: cx, z: c.z - s.d * 0.12, name: 'arena' }];
      stages.push({
        type: 'boss', bossId: s.boss, rect: r, checkpoint, spot: sections[0], sections, biome: s.sim,
        addPoints: [{ x: r.minX + 4, z: r.minZ + 4 }, { x: r.maxX - 4, z: r.minZ + 4 }, { x: r.minX + 4, z: r.maxZ - 8 }, { x: r.maxX - 4, z: r.maxZ - 8 }],
      });
    } else if (s.seg === 'platform') {
      let st = stages.find((x) => x.type === 'boss' && x.bossId === s.boss && x.platforms);
      if (!st) {
        st = { type: 'boss', bossId: s.boss, rect: r, checkpoint, platforms: [], sections: [], addPoints: [], bridges: [], biome: s.sim };
        stages.push(st);
      }
      const c = mid(r);
      const spot = s.divider ? { x: cx, z: s.z0 + 4, name: `platform ${s.platform + 1}` } : { x: cx, z: c.z - 2, name: `platform ${s.platform + 1}` };
      st.platforms.push({ ...r, checkpoint, spot, divider: s.divider, biome: s.sim });
      st.sections.push(spot);
      if (s.platform === 0) { st.spot = spot; st.addPoints = [{ x: r.minX + 4, z: r.minZ + 4 }, { x: r.maxX - 4, z: r.minZ + 4 }, { x: r.minX + 4, z: r.maxZ - 6 }, { x: r.maxX - 4, z: r.maxZ - 6 }]; }
      if (s.divider) st.proxyPoints = [{ x: cx - s.w / 4 - 2, z: c.z + 2, side: 'west' }, { x: cx + s.w / 4 + 2, z: c.z + 2, side: 'east' }];
    } else if (s.seg === 'bridge') {
      const st = stages[stages.length - 1];
      if (st && st.bridges) st.bridges.push(r);
    }
  }
  const length = zTop - z;
  const width = Math.max(...segs.map((s) => s.w)) + 2 * WALL;
  const walkable = segs.map((s) => rect(cx, s.w, s.z0, s.z1));
  // Each room with its simulation and kind, for the renderer (dressing, sky and particles follow the room you are in).
  const regions = segs.map((s) => ({ ...rect(cx, s.w, s.z0, s.z1), biome: s.sim, seg: s.seg, boss: s.seg === 'arena' || (s.seg === 'platform' && s.platform === 0) ? s.boss : null }));
  return { walls, spawns, pickups, stages, length, width, walkable, regions };
}

// Builds the map for an instance. wings: number of mirrored wings (1, or 2 for a race). Squads are teams 2, 3, ...
export function layoutInstance(inst, wings = 1) {
  const probe = layoutWing(inst, 0, 0);
  const gap = 6;
  const pitch = probe.width + gap;
  const zTop = probe.length / 2;
  const out = { walls: [], spawns: {}, pickups: [], wings: [], walkable: [], regions: [] };
  for (let k = 0; k < wings; k++) {
    const cx = (k - (wings - 1) / 2) * pitch;
    const w = layoutWing(inst, cx, zTop);
    out.walls.push(...w.walls);
    out.pickups.push(...w.pickups);
    out.walkable.push(...w.walkable);
    out.regions.push(...w.regions);
    out.spawns[2 + k] = w.spawns;
    out.wings.push({ team: 2 + k, cx, stages: w.stages });
  }
  const bounds = Math.ceil(Math.max(probe.length / 2, (wings * pitch) / 2) + 3);
  return {
    id: wings > 1 ? `${inst.id}_race` : inst.id,
    name: wings > 1 ? `${inst.name}: Race Wings` : inst.name,
    instance: inst.id,
    bounds,
    walls: out.walls,
    spawns: out.spawns,
    points: [],
    flags: {},
    pickups: out.pickups,
    wings: out.wings,
    walkable: out.walkable, // the rooms themselves; pathfinding treats everything else as solid
    vibe: 'holo', // a tournament holodeck: each room is a simulation (regions)
    regions: out.regions,
  };
}
