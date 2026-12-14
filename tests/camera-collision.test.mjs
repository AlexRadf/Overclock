// M1: camera does not clip through walls, and the player cannot pass them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { resolveWalls, segmentWallT } from '../src/shared/geometry.js';
import { stepMotion } from '../src/shared/motion.js';
import { MAPS } from '../src/shared/maps.js';
import { OrbitCamera } from '../src/client/render/scene.js';

const wall = [{ minX: -1, maxX: 1, minZ: 5, maxZ: 6 }];

// Distance from a point to an axis-aligned box (0 when inside).
const distToBox = (x, z, w) => Math.hypot(Math.max(w.minX - x, 0, x - w.maxX), Math.max(w.minZ - z, 0, z - w.maxZ));

test('resolveWalls pushes a circle out of a wall so it no longer overlaps', () => {
  const p = resolveWalls(0, 5.8, 0.5, wall);
  assert.ok(distToBox(p.x, p.z, wall[0]) >= 0.5 - 1e-6, `still overlapping: ${JSON.stringify(p)}`);
  const free = resolveWalls(3, 0, 0.5, wall);
  assert.deepEqual(free, { x: 3, z: 0 }, 'a free point is not moved');
});

test('segmentWallT reports the first wall hit along a segment', () => {
  const t = segmentWallT(0, 0, 0, 10, wall);
  assert.ok(Math.abs(t - 0.5) < 1e-9, `expected hit at 0.5, got ${t}`);
  assert.equal(segmentWallT(5, 0, 5, 10, wall), 1);
});

test('the player cannot walk through a wall', () => {
  const map = MAPS.arena;
  const s = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, speed: 6, radius: 0.5, stun: 0 };
  for (let i = 0; i < 400; i++) stepMotion(s, { dx: 0, dz: 1, jump: false }, 0.05, map);
  // Wall at x in [-4,4], z in [-18,-16] is far. The central pillar at z=6..8 x=6..8 is not on this path, so check the x=-16..-14 wall.
  const s2 = { x: -20, z: 0, y: 0, vy: 0, yaw: 0, speed: 6, radius: 0.5, stun: 0 };
  for (let i = 0; i < 200; i++) stepMotion(s2, { dx: 1, dz: 0, jump: false }, 0.05, map);
  // The wall occupies x in [-16,-14]. The player comes from the west, so the centre stops at x = -16 - radius(0.5) = -16.5.
  assert.ok(s2.x <= -16.5 + 1e-6, `entered the wall from the west: x=${s2.x}`);
  assert.ok(s2.x > -16.6, `stopped at the west face, not early: x=${s2.x}`);
});

test('the orbit camera is pulled in front of a wall', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
  const orbit = new OrbitCamera(cam);
  orbit.dist = 12;
  orbit.yaw = 0; // camera sits on +z side of the target
  orbit.setWalls([{ minX: -5, maxX: 5, minZ: 4, maxZ: 5 }]);
  orbit.update(0, 0, 0.016);
  const camToTarget = Math.hypot(cam.position.x, cam.position.z);
  assert.ok(camToTarget < 4.01, `camera pulled in, distance ${camToTarget}`);
  assert.ok(cam.position.z <= 4 + 1e-6, `camera stays on target side of wall, z=${cam.position.z}`);
});

test('the orbit camera is not moved when nothing is in the way', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
  const orbit = new OrbitCamera(cam);
  orbit.dist = 12;
  orbit.setWalls([]);
  orbit.update(0, 0, 0.016);
  const d = Math.hypot(cam.position.x, cam.position.z);
  assert.ok(Math.abs(d - Math.cos(orbit.pitch) * 12) < 0.01, `distance ${d}`);
});
