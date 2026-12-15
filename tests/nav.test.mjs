// Bot and mob pathfinding: paths route around walls instead of into them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/shared/maps.js';
import { NavGrid, steerTo } from '../src/shared/nav.js';
import { stepMotion } from '../src/shared/motion.js';
import { TICK_DT } from '../src/shared/constants.js';
import { segmentWallT } from '../src/shared/geometry.js';
import { makeWorld } from './helpers.mjs';

const arena = MAPS.arena;

test('a clear line of sight gives a single direct waypoint', () => {
  const g = new NavGrid(arena);
  const p = g.path(-24, -10, -24, 10);
  assert.deepEqual(p, [{ x: -24, z: 10 }]);
});

test('a path from the centre to the team 0 flag goes around the wall in between', () => {
  const g = new NavGrid(arena);
  const p = g.path(-8, 0, -24, 0); // the wall x in [-16,-14], z in [-4,4] is directly in the way
  assert.ok(p.length >= 2, `expected a detour, got ${JSON.stringify(p)}`);
  let x = -8, z = 0;
  for (const wp of p) {
    assert.equal(segmentWallT(x, z, wp.x, wp.z, arena.walls), 1, `leg (${x},${z})->(${wp.x},${wp.z}) crosses a wall`);
    x = wp.x; z = wp.z;
  }
  assert.deepEqual(p[p.length - 1], { x: -24, z: 0 });
});

test('an agent steering home from behind a wall arrives instead of stalling', () => {
  const w = makeWorld('arena', 1);
  const b = w.spawnEntity({ name: 'Runner', team: 0, kind: 'bot', classId: 'breacher', x: -8, z: 0 });
  for (let i = 0; i < 20 * 15 && Math.hypot(b.x + 24, b.z) >= 1; i++) {
    stepMotion(b, steerTo(w, b, { x: -24, z: 0 }), TICK_DT, w.map);
  }
  assert.ok(Math.hypot(b.x + 24, b.z) < 1, `agent ended at (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`);
});
