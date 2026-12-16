// Map data. Walls are axis-aligned boxes on the XZ plane. Placeholder geometry only.
// Dungeon and raid maps are generated from their routes (instances.js); each dungeon also has a race map
// with two mirrored wings.
import { INSTANCES, layoutInstance } from './instances.js';
export const MAPS = {
  arena: {
    id: 'arena',
    name: 'Foundry Floor',
    bounds: 30,
    walls: [
      { minX: -16, maxX: -14, minZ: -4, maxZ: 4 },
      { minX: 14, maxX: 16, minZ: -4, maxZ: 4 },
      { minX: -4, maxX: 4, minZ: -18, maxZ: -16 },
      { minX: -4, maxX: 4, minZ: 16, maxZ: 18 },
      { minX: -8, maxX: -6, minZ: -8, maxZ: -6 },
      { minX: 6, maxX: 8, minZ: 6, maxZ: 8 },
    ],
    spawns: {
      0: [{ x: -24, z: -10 }, { x: -24, z: -4 }, { x: -24, z: 4 }, { x: -24, z: 10 }],
      1: [{ x: 24, z: -10 }, { x: 24, z: -4 }, { x: 24, z: 4 }, { x: 24, z: 10 }],
    },
    points: [
      { id: 'A', x: -12, z: -12, r: 4.5 },
      { id: 'B', x: 0, z: 0, r: 4.5 },
      { id: 'C', x: 12, z: 12, r: 4.5 },
    ],
    flags: { 0: { x: -24, z: 0 }, 1: { x: 24, z: 0 } },
    pickups: [{ x: -18, z: 0 }, { x: 18, z: 0 }, { x: 0, z: -10 }, { x: 0, z: 10 }, { x: -10, z: 14 }, { x: 10, z: -14 }],
  },
  // Conquest: three lanes between two bases, MOBA style. Each lane is a path from team 0's base (west) to
  // team 1's (east); team 1 walks it in reverse. One turret per lane per team, a core in each base.
  lanes: {
    id: 'lanes',
    name: 'Tri-Spire Lanes',
    bounds: 50,
    walls: [
      // Jungle blocks between the lanes, with an open crossing through the middle and behind each base line.
      { minX: -28, maxX: -7, minZ: -25, maxZ: -9, h: 3 },
      { minX: 7, maxX: 28, minZ: -25, maxZ: -9, h: 3 },
      { minX: -28, maxX: -7, minZ: 9, maxZ: 25, h: 3 },
      { minX: 7, maxX: 28, minZ: 9, maxZ: 25, h: 3 },
      // Cover pillars in the river crossing.
      { minX: -2, maxX: 2, minZ: -18, maxZ: -14 },
      { minX: -2, maxX: 2, minZ: 14, maxZ: 18 },
    ],
    spawns: {
      0: [{ x: -46, z: -6 }, { x: -46, z: -2 }, { x: -46, z: 2 }, { x: -46, z: 6 }],
      1: [{ x: 46, z: -6 }, { x: 46, z: -2 }, { x: 46, z: 2 }, { x: 46, z: 6 }],
    },
    lanes: {
      top: [{ x: -37, z: -4 }, { x: -34, z: -34 }, { x: 34, z: -34 }, { x: 37, z: -4 }],
      mid: [{ x: -37, z: 0 }, { x: 37, z: 0 }],
      bot: [{ x: -37, z: 4 }, { x: -34, z: 34 }, { x: 34, z: 34 }, { x: 37, z: 4 }],
    },
    turrets: [
      { team: 0, lane: 'top', x: -24, z: -34 }, { team: 0, lane: 'mid', x: -20, z: 0 }, { team: 0, lane: 'bot', x: -24, z: 34 },
      { team: 1, lane: 'top', x: 24, z: -34 }, { team: 1, lane: 'mid', x: 20, z: 0 }, { team: 1, lane: 'bot', x: 24, z: 34 },
    ],
    cores: { 0: { x: -40, z: 0 }, 1: { x: 40, z: 0 } },
    points: [],
    flags: {},
    pickups: [{ x: 0, z: -24 }, { x: 0, z: 24 }, { x: -32, z: -18 }, { x: 32, z: -18 }, { x: -32, z: 18 }, { x: 32, z: 18 }],
  },
  // Assault: one side attacks a chain of objectives from the south while the other defends from the north.
  // The outer gate (a breach charge), the courtyard's power core, then the vault terminal. Spawns move up
  // as objectives fall (assault.js). Flank passages keep every wall line open for both sides.
  assault: {
    id: 'assault',
    name: 'Kappa Gatehouse',
    bounds: 50,
    walls: [
      // The outer wall, open at the gate and at both flanks.
      { minX: -40, maxX: -6, minZ: 18, maxZ: 21, h: 5 },
      { minX: 6, maxX: 40, minZ: 18, maxZ: 21, h: 5 },
      // Gate posts.
      { minX: -7, maxX: -5, minZ: 16, maxZ: 23, h: 6 },
      { minX: 5, maxX: 7, minZ: 16, maxZ: 23, h: 6 },
      // Courtyard cover.
      { minX: -22, maxX: -16, minZ: 6, maxZ: 9 },
      { minX: 16, maxX: 22, minZ: 6, maxZ: 9 },
      { minX: -4, maxX: 4, minZ: 2, maxZ: 4 },
      { minX: 10, maxX: 13, minZ: -8, maxZ: -2 },
      // The inner wall before the vault, open in the middle and at both flanks.
      { minX: -40, maxX: -8, minZ: -16, maxZ: -13, h: 5 },
      { minX: 8, maxX: 40, minZ: -16, maxZ: -13, h: 5 },
      // Vault pillars.
      { minX: -12, maxX: -9, minZ: -34, maxZ: -31 },
      { minX: 9, maxX: 12, minZ: -34, maxZ: -31 },
    ],
    // Team spawns at the far ends; the mode moves them up per stage.
    spawns: {
      0: [{ x: -6, z: 44 }, { x: -2, z: 44 }, { x: 2, z: 44 }, { x: 6, z: 44 }],
      1: [{ x: -6, z: -44 }, { x: -2, z: -44 }, { x: 2, z: -44 }, { x: 6, z: -44 }],
    },
    assault: {
      stages: [
        { id: 'gate', kind: 'plant', name: 'Breach the outer gate', x: 0, z: 19.5, r: 3.5 },
        { id: 'power', kind: 'destroy', name: 'Destroy the power core', x: 24, z: -6 },
        { id: 'vault', kind: 'hold', name: 'Upload at the vault terminal', x: 0, z: -30, r: 4 },
      ],
      // Spawn lines per stage (index = the stage being fought over).
      attack: [
        [{ x: -6, z: 44 }, { x: -2, z: 44 }, { x: 2, z: 44 }, { x: 6, z: 44 }],
        [{ x: -6, z: 26 }, { x: -2, z: 26 }, { x: 2, z: 26 }, { x: 6, z: 26 }],
        [{ x: -28, z: 10 }, { x: -24, z: 12 }, { x: -28, z: 2 }, { x: -24, z: 4 }],
      ],
      defend: [
        [{ x: -10, z: 0 }, { x: -6, z: -4 }, { x: 6, z: -4 }, { x: 10, z: 0 }],
        [{ x: -6, z: -24 }, { x: -2, z: -24 }, { x: 2, z: -24 }, { x: 6, z: -24 }],
        [{ x: -6, z: -44 }, { x: -2, z: -44 }, { x: 2, z: -44 }, { x: 6, z: -44 }],
      ],
    },
    points: [{ id: 'gate', x: 0, z: 19.5, r: 3.5 }, { id: 'vault', x: 0, z: -30, r: 4 }],
    flags: {},
    pickups: [{ x: -30, z: 30 }, { x: 30, z: 30 }, { x: -30, z: -4 }, { x: 0, z: -8 }, { x: -24, z: -24 }, { x: 24, z: -24 }],
  },
  // Hub district: a walkable concourse. Stations open the terminals; the portal deploys and the gate
  // leads out to the open world. No combat here.
  hub: {
    id: 'hub',
    name: 'Concourse 7',
    bounds: 28,
    safe: true,
    walls: [
      { minX: -20, maxX: -16, minZ: -20, maxZ: -16, h: 5 },
      { minX: 16, maxX: 20, minZ: -20, maxZ: -16, h: 5 },
      { minX: -5, maxX: -3, minZ: 2, maxZ: 4 },
      { minX: 3, maxX: 5, minZ: 2, maxZ: 4 },
      { minX: -20, maxX: -16, minZ: 16, maxZ: 20, h: 5 },
      { minX: 6, maxX: 14, minZ: 18, maxZ: 20 },
    ],
    spawns: { 2: [{ x: 0, z: 12 }, { x: -2, z: 12 }, { x: 2, z: 12 }, { x: -1, z: 14 }, { x: 1, z: 14 }] },
    points: [],
    flags: {},
    pickups: [],
    stations: [
      { id: 'class', label: 'Class Terminal', x: -10, z: 0 },
      { id: 'vendor', label: 'Requisitions', x: 10, z: 0 },
      { id: 'queue', label: 'Queue Board', x: 0, z: -8 },
      { id: 'portal', label: 'Deploy Portal', x: 0, z: -18 },
      { id: 'spectate', label: 'Broadcast Booth', x: -14, z: 10 },
      { id: 'gate', label: 'Gate: Sump Yard', x: 24, z: 8 },
    ],
  },
  sump_yard: {
    id: 'sump_yard',
    name: 'Sump Yard',
    vibe: 'world', // real ground with a classic look, not a simulation
    biome: 'meadow',
    bounds: 40,
    walls: [
      { minX: -20, maxX: -14, minZ: 10, maxZ: 16 },
      { minX: 18, maxX: 24, minZ: -12, maxZ: -6 },
      { minX: -6, maxX: -2, minZ: -24, maxZ: -20 },
      { minX: 26, maxX: 32, minZ: 20, maxZ: 26 },
      // Landmarks: coolant towers, a pipe run and a crate stack.
      { minX: -32, maxX: -28, minZ: 26, maxZ: 30, h: 9 },
      { minX: 30, maxX: 34, minZ: -32, maxZ: -28, h: 9 },
      { minX: -2, maxX: 2, minZ: 28, maxZ: 32, h: 12 },
      { minX: -24, maxX: -8, minZ: -2, maxZ: -1, h: 1.5 },
      { minX: 4, maxX: 6, minZ: -34, maxZ: -26, h: 2 },
      { minX: 34, maxX: 36, minZ: 2, maxZ: 10, h: 4 },
    ],
    spawns: { 2: [{ x: -30, z: -30 }, { x: -28, z: -28 }, { x: -26, z: -30 }, { x: -30, z: -26 }] },
    points: [],
    flags: {},
    pickups: [{ x: -28, z: -10 }, { x: 20, z: 20 }],
    stations: [{ id: 'hub', label: 'Transit: Concourse 7', x: -35, z: -35 }],
    mobSpawns: [
      { archetype: 'strider', x: 12, z: 10, count: 3 },
      { archetype: 'grunt', x: -12, z: -8, count: 4 },
    ],
  },
};

for (const inst of Object.values(INSTANCES)) {
  MAPS[inst.id] = layoutInstance(inst, 1);
  if (inst.kind === 'dungeon') MAPS[`${inst.id}_race`] = layoutInstance(inst, 2);
}

export const STATION_RADIUS = 3;

// The station a position is in reach of, if any.
export function stationNear(map, x, z, radius = STATION_RADIUS) {
  let best = null, bd = radius;
  for (const s of map.stations || []) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d <= bd) { best = s; bd = d; }
  }
  return best;
}
