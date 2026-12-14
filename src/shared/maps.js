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
  sump_yard: {
    id: 'sump_yard',
    name: 'Sump Yard',
    bounds: 40,
    walls: [
      { minX: -20, maxX: -14, minZ: 10, maxZ: 16 },
      { minX: 18, maxX: 24, minZ: -12, maxZ: -6 },
      { minX: -6, maxX: -2, minZ: -24, maxZ: -20 },
      { minX: 26, maxX: 32, minZ: 20, maxZ: 26 },
    ],
    spawns: { 2: [{ x: -30, z: -30 }, { x: -28, z: -28 }, { x: -26, z: -30 }, { x: -30, z: -26 }] },
    points: [],
    flags: {},
    pickups: [{ x: -28, z: -10 }, { x: 20, z: 20 }],
    mobSpawns: [
      { archetype: 'strider', x: 12, z: 10, count: 3 },
      { archetype: 'grunt', x: -12, z: -8, count: 4 },
    ],
  },
};
