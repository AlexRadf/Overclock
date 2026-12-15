// Map data. Walls are axis-aligned boxes on the XZ plane. Placeholder geometry only.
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
  vault: {
    id: 'vault',
    name: 'Vault Chamber',
    bounds: 22,
    walls: [
      { minX: -12, maxX: -10, minZ: -6, maxZ: -4 },
      { minX: 10, maxX: 12, minZ: -6, maxZ: -4 },
    ],
    spawns: { 2: [{ x: -6, z: 16 }, { x: -2, z: 16 }, { x: 2, z: 16 }, { x: 6, z: 16 }, { x: 0, z: 18 }] },
    boss: { x: 0, z: -6 },
    points: [],
    flags: {},
    pickups: [{ x: -8, z: 10 }, { x: 8, z: 10 }],
  },
  // Dungeon Race: two copies of the vault, one wing per squad (x -28 and x +28), split by a sealed bulkhead.
  vault_race: {
    id: 'vault_race',
    name: 'Vault Chamber: Race Wings',
    bounds: 52,
    walls: [
      { minX: -1, maxX: 1, minZ: -52, maxZ: 52, h: 6 },
      ...[-28, 28].flatMap((ox) => [
        { minX: ox - 12, maxX: ox - 10, minZ: -6, maxZ: -4 },
        { minX: ox + 10, maxX: ox + 12, minZ: -6, maxZ: -4 },
      ]),
    ],
    spawns: {
      2: [{ x: -34, z: 16 }, { x: -30, z: 16 }, { x: -26, z: 16 }, { x: -22, z: 16 }, { x: -28, z: 18 }],
      3: [{ x: 22, z: 16 }, { x: 26, z: 16 }, { x: 30, z: 16 }, { x: 34, z: 16 }, { x: 28, z: 18 }],
    },
    bosses: { 2: { x: -28, z: -6 }, 3: { x: 28, z: -6 } },
    points: [],
    flags: {},
    pickups: [{ x: -36, z: 10 }, { x: -20, z: 10 }, { x: 20, z: 10 }, { x: 36, z: 10 }],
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
