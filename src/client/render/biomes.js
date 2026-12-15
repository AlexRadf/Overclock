// Biome dressing. Dungeons and raids are a tournament holodeck: every room runs a simulation (map.regions),
// built panel by panel by giant arms, so its floor, hard-light walls, scenery beyond the walls, sky, light and
// drifting particles follow the biome; boss arenas get stadium stands and a broadcast screen, hallways sky
// boxes, and a factory keeps running around it all. PvP arenas get stadium stands on every side. The open world (map.vibe 'world') is real
// ground with a classic look: a sky dome, grass, dirt paths, a tree line, fences, flowers and rocks.
// Everything here is decoration: it never collides and never changes the map data the simulation uses.
import * as THREE from 'three';
import { BIOMES } from '../../shared/biomes.js';
import { BOSSES } from '../../shared/encounters.js';
import { createRng } from '../../shared/rng.js';
import { build as buildFloor } from '../../art/kit/floor_tile.js';
import { build as buildProp } from '../../art/kit/biome_prop.js';
import { build as buildStand } from '../../art/kit/crowd_stand.js';
import { build as buildScreen } from '../../art/kit/jumbotron.js';
import { build as buildArm } from '../../art/kit/robot_arm.js';
import { build as buildHoloWall } from '../../art/kit/holo_wall.js';
import { themeColor, themeCss, biomeColor } from '../theme.js';

const WALL = 1;
const inRect = (r, x, z, pad = 0) => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;

// The region (room) a point is in, or the nearest one within a few metres (so walls take their room's look).
export function regionAt(map, x, z, pad = 0) {
  for (const r of map.regions || []) if (inRect(r, x, z, pad)) return r;
  return null;
}

// ---------- Holodeck ----------
// Each room starts as the bare staging deck. When the camera's subject comes near, the room is built like a
// factory set: giant arms hanging from the ceiling girders grab floor panels off the overhead feed lines,
// swing them across and slot them into the deck, from the entrance inwards. Scenery rises as the room fills
// and the hard-light walls take the simulation's colour; when the last panel is down the simulation is live.
// Around the instance a factory keeps running (monorails and conveyors carrying prefab slabs and building
// chunks, arms on portal frames working the line), and an audience watches from stands and sky boxes.
const CEIL = 30; // ceiling girders; arms hang from here
const ARM = 20; // upper arm and forearm length: enough to reach the far side of the widest arena
const TRIGGER = 14; // metres from a room at which it starts to build
const PANEL = 8; // floor panels are about this size
const REACH_T = 0.35, CARRY_T = 0.9, SET_T = 0.15; // seconds per panel: reach the feed, carry it, set it down
const ease = (k) => k * k * (3 - 2 * k);
const lerp = (a, b, k) => a + (b - a) * k;

function holoDressing(map, group, crowds) {
  const rng = createRng(7);
  const rooms = [];
  const walkable = map.walkable || [];
  const clear = (x, z, pad) => !walkable.some((r) => inRect(r, x, z, pad));
  const base = buildFloor(THREE, { size: map.bounds * 2, color: biomeColor('staging', 'floor') });
  base.position.y = -0.01;
  group.add(base);
  const regions = map.regions || [];
  const stagingAccent = new THREE.Color(biomeColor('staging', 'accent'));
  const stagingWall = new THREE.Color(biomeColor('staging', 'prop'));
  const girderMat = new THREE.MeshStandardMaterial({ color: themeColor('scene-gantry'), metalness: 0.5, roughness: 0.5 });
  // How far out from a wall there is room before the other race wing (feed lines and galleries stay in it).
  const outside = (x0, side, z, want) => { for (let k = want; k >= 2; k -= 1) if (clear(x0 + side * k, z, 0.5)) return k; return 0; };

  for (const r of regions) {
    const b = BIOMES[r.biome] || BIOMES.staging;
    const w = r.maxX - r.minX, d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
    const room = { r, b, w, d, cx, cz, state: b.id === 'staging' ? 'live' : 'dormant', placed: 0, panels: [], arms: [], props: [], wallMats: [], edgeMats: [], idleAt: 12 + rng() * 10, done: 0 };
    rooms.push(room);
    // Everything that belongs to this room hangs off one group, so far rooms can be hidden in one go.
    const rg = new THREE.Group();
    group.add(rg);
    room.group = rg;
    room.accent = new THREE.Color(biomeColor(b.id, 'accent'));
    room.wallColor = new THREE.Color(biomeColor(b.id, 'prop'));
    const pts = [];
    for (let x = r.minX; x <= r.maxX + 0.01; x += 2) pts.push(x, 0.03, r.minZ, x, 0.03, r.maxZ);
    for (let z = r.minZ; z <= r.maxZ + 0.01; z += 2) pts.push(r.minX, 0.03, z, r.maxX, 0.03, z);
    room.grid = new THREE.LineBasicMaterial({ color: stagingAccent.clone(), transparent: true, opacity: 0.35 });
    rg.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), room.grid));
    // Ceiling girders over both side walls.
    for (const x of [r.minX - WALL / 2, r.maxX + WALL / 2]) {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, d), girderMat);
      girder.position.set(x, CEIL + 0.6, cz);
      rg.add(girder);
    }
    if (b.id === 'staging') continue;
    const arena = !!r.boss;

    // Floor panels, in rows from the entrance (+z) inwards. Each waits on the overhead feed until an arm takes it.
    const nx = Math.max(1, Math.round(w / PANEL)), nz = Math.max(1, Math.round(d / PANEL));
    const pw = w / nx, pd = d / nz;
    const panelGeo = new THREE.BoxGeometry(pw - 0.12, 0.12, pd - 0.12);
    const panelMat = new THREE.MeshStandardMaterial({ color: biomeColor(b.id, 'floor'), roughness: 0.9 });
    const seamMat = new THREE.LineBasicMaterial({ color: biomeColor(b.id, 'accent'), transparent: true, opacity: 0.5 });
    const edges = new THREE.EdgesGeometry(panelGeo);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const mesh = new THREE.Mesh(panelGeo, panelMat);
        mesh.add(new THREE.LineSegments(edges, seamMat));
        mesh.visible = false;
        rg.add(mesh);
        room.panels.push({ mesh, x: r.minX + pw * (i + 0.5), z: r.maxZ - pd * (j + 0.5) });
      }
    }
    // Arms on both girders, spread along the room; each serves the panels on its side.
    const perSide = Math.max(1, Math.round(d / 14));
    for (const side of [-1, 1]) {
      const wallX = side > 0 ? r.maxX + WALL / 2 : r.minX - WALL / 2;
      for (let k = 0; k < perSide; k++) {
        const az = r.maxZ - (d * (k + 0.5)) / perSide;
        const arm = buildArm(THREE, { upper: ARM, fore: ARM, color: themeColor('scene-piston'), accent: biomeColor(b.id, 'accent') });
        arm.position.set(wallX, CEIL, az);
        rg.add(arm);
        const feedOut = outside(wallX, side, az, 7) || 2;
        const a = { mesh: arm, side, x: wallX, z: az, feed: { x: wallX + side * feedOut, y: 13, z: az }, park: { x: wallX + side * 5, y: CEIL - 14, z: az }, queue: [], job: null, grip: null };
        a.grip = { ...a.park };
        arm.userData.reach(a.park.x - a.x, a.park.y - CEIL, a.park.z - a.z);
        room.arms.push(a);
      }
    }
    for (const p of room.panels) {
      const near = room.arms.filter((a) => (p.x >= cx) === (a.side > 0)).sort((m, n) => Math.abs(m.z - p.z) - Math.abs(n.z - p.z))[0] || room.arms[0];
      near.queue.push(p);
    }

    // Audience: stadium stands along both sides of a boss arena, sky-box galleries along a hallway.
    if (arena) {
      for (const side of [-1, 1]) {
        const off = outside(side > 0 ? r.maxX + WALL : r.minX - WALL, side, cz, 14);
        if (off < 6) continue;
        const stand = buildStand(THREE, { length: d - 4, tiers: Math.min(8, Math.floor((off - 1) / 1.6)), color: themeColor('scene-stand'), crowd: crowds.colors });
        stand.rotation.y = side * Math.PI / 2;
        stand.position.set(side > 0 ? r.maxX + WALL + 1.2 : r.minX - WALL - 1.2, 0, cz);
        rg.add(stand);
        crowds.add(stand);
      }
      const screen = buildScreen(THREE, { width: 12, height: 4, frame: themeColor('scene-stand'), texture: screenTexture(r) });
      screen.position.set(cx, 10, r.minZ - 0.5);
      rg.add(screen);
    } else {
      for (let z = r.maxZ - 6, k = 0; z > r.minZ + 3; z -= 12, k++) {
        const side = k % 2 ? 1 : -1;
        const wallX = side > 0 ? r.maxX + WALL : r.minX - WALL;
        if (outside(wallX, side, z, 6) < 6) continue;
        const box = new THREE.Group();
        const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 5), new THREE.MeshStandardMaterial({ color: themeColor('scene-stand'), emissive: biomeColor(b.id, 'accent'), emissiveIntensity: 0.08, transparent: true, opacity: 0.35, depthWrite: false }));
        glass.add(new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: biomeColor(b.id, 'accent') })));
        box.add(glass);
        const seats = buildStand(THREE, { length: 4.4, tiers: 2, color: themeColor('scene-stand'), crowd: crowds.colors });
        seats.scale.set(1, 0.7, 0.7);
        seats.position.set(0, -1.5, -0.8);
        box.add(seats);
        box.rotation.y = side * Math.PI / 2;
        box.position.set(wallX + side * 3, 8, z);
        rg.add(box);
        crowds.add(seats);
      }
    }
    // Scenery beyond the walls (and beyond the stands), lowered below the deck until the room is built.
    const start = arena ? 16 : 2.5;
    const kind = b.props;
    for (const side of [-1, 1]) {
      for (let z = r.maxZ - 2; z > r.minZ; z -= 4 + rng() * 3) {
        const off = start + rng() * 14 + (kind === 'skyline' ? 14 : 0);
        const x = side > 0 ? r.maxX + WALL + off : r.minX - WALL - off;
        if (!clear(x, z, 3)) continue;
        const p = buildProp(THREE, { kind, color: biomeColor(b.id, 'prop'), color2: biomeColor(b.id, 'prop2'), size: 0.8 + rng() * 0.7 });
        const y0 = kind === 'planet' ? -1 - rng() * 2 : 0;
        p.position.set(x, y0 - 8, z);
        p.rotation.y = rng() * Math.PI * 2;
        p.visible = false;
        rg.add(p);
        room.props.push({ mesh: p, y0, z, rise: -1 });
      }
    }
    if (kind === 'planet') {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.MeshStandardMaterial({ color: biomeColor(b.id, 'prop'), emissive: biomeColor(b.id, 'prop2'), emissiveIntensity: 0.15, fog: false }));
      planet.position.set(cx + 110, -70, cz);
      planet.visible = false;
      rg.add(planet);
      room.props.push({ mesh: planet, y0: -70, z: r.minZ, rise: -1 });
    }
    room.props.sort((m, n) => n.z - m.z);
  }
  // Hard-light walls, each tied to the room it bounds so it changes colour with it.
  for (const wl of map.walls || []) {
    const cxw = (wl.minX + wl.maxX) / 2, czw = (wl.minZ + wl.maxZ) / 2;
    const room = rooms.find((o) => inRect(o.r, cxw, czw, 1.6)) || null;
    const len = Math.max(wl.maxX - wl.minX, wl.maxZ - wl.minZ), thick = Math.min(wl.maxX - wl.minX, wl.maxZ - wl.minZ), h = wl.h || 3;
    const live = !room || room.state === 'live';
    const m = buildHoloWall(THREE, { length: len, thickness: thick, height: h, color: live && room ? room.wallColor.getHex() : stagingWall.getHex(), accent: live && room ? room.accent.getHex() : stagingAccent.getHex() });
    if (wl.maxX - wl.minX < wl.maxZ - wl.minZ) m.rotation.y = Math.PI / 2;
    m.position.set(cxw, h / 2, czw);
    group.add(m);
    if (room) { room.wallMats.push(m.material); room.edgeMats.push(m.children[0].material); }
  }
  for (const room of rooms) if (room.state === 'live') { room.grid.color.copy(room.accent); room.grid.opacity = room.b.id === 'staging' ? 0.35 : 0.16; }
  const factory = buildFactory(map, group, rng, clear);

  // Moves an arm's gripper (and the panel it holds) one step through its current job.
  const slabGeo = new THREE.BoxGeometry(4, 0.5, 6);
  const slabMat = new THREE.MeshStandardMaterial({ color: themeColor('scene-piston'), roughness: 0.7 });
  function stepArm(room, a, dt, building) {
    if (!a.job && building && a.queue.length) {
      const p = a.queue.shift();
      a.job = { kind: 'panel', p, t: 0, from: { ...a.grip }, to: { x: p.x, y: 0.06, z: p.z }, held: p.mesh };
    }
    if (!a.job) {
      // Back to the parked pose.
      a.grip.x = lerp(a.grip.x, a.park.x, Math.min(1, dt * 2)); a.grip.y = lerp(a.grip.y, a.park.y, Math.min(1, dt * 2)); a.grip.z = lerp(a.grip.z, a.park.z, Math.min(1, dt * 2));
    } else {
      const j = a.job;
      j.t += dt;
      const feed = a.feed;
      if (j.t < REACH_T) {
        const k = ease(j.t / REACH_T);
        a.grip = { x: lerp(j.from.x, feed.x, k), y: lerp(j.from.y, feed.y + 0.6, k), z: lerp(j.from.z, feed.z, k) };
      } else if (j.t < REACH_T + CARRY_T) {
        const k = ease((j.t - REACH_T) / CARRY_T);
        const lift = j.kind === 'panel' ? Math.sin(Math.PI * k) * 5 : Math.sin(Math.PI * k) * 2;
        a.grip = { x: lerp(feed.x, j.to.x, k), y: lerp(feed.y + 0.6, j.to.y + 0.6, k) + lift, z: lerp(feed.z, j.to.z, k) };
        j.held.visible = true;
      } else if (j.t >= REACH_T + CARRY_T + SET_T) {
        if (j.kind === 'panel') room.placed++;
        else j.held.visible = false;
        a.job = null;
      }
      if (j.held.visible) j.held.position.set(a.grip.x, a.grip.y - 0.6, a.grip.z);
    }
    a.mesh.userData.reach(a.grip.x - a.x, a.grip.y - CEIL, a.grip.z - a.z);
  }

  function stepRoom(room, dt, x, z) {
    room.group.visible = Math.abs(room.cz - z) < 240 + room.d / 2;
    if (room.state === 'dormant') {
      if (!inRect(room.r, x, z, TRIGGER)) return;
      // This room and every room before it in the same wing (the camera may have skipped past them).
      for (const o of rooms) if (o.state === 'dormant' && Math.abs(o.cx - room.cx) <= 1 && o.r.minZ >= room.r.minZ) o.state = 'building';
    }
    const near = inRect(room.r, x, z, 60);
    if (room.state === 'building') {
      for (const a of room.arms) stepArm(room, a, dt, true);
      const f = room.panels.length ? room.placed / room.panels.length : 1;
      room.grid.color.copy(stagingAccent).lerp(room.accent, f);
      room.grid.opacity = 0.35 - 0.19 * f;
      for (const m of room.wallMats) { m.color.copy(stagingWall).lerp(room.wallColor, f); m.emissive.copy(stagingAccent).lerp(room.accent, f); }
      for (const m of room.edgeMats) m.color.copy(stagingAccent).lerp(room.accent, f);
      room.props.forEach((pr, i) => { if (pr.rise < 0 && f >= i / room.props.length) { pr.rise = 0; pr.mesh.visible = true; } });
      if (room.placed >= room.panels.length) { room.done += dt; if (room.done > 0.4) room.state = 'live'; }
    } else if (room.arms.length && near) {
      // Live boss arenas: now and then an arm swings a prefab slab high over the fight to the other side.
      room.idleAt -= dt;
      if (room.r.boss && room.idleAt <= 0 && !room.arms.some((a) => a.job)) {
        room.idleAt = 14 + rng() * 12;
        const a = room.arms[Math.floor(rng() * room.arms.length)];
        const other = room.arms.find((o) => o.side !== a.side) || a;
        let slab = room.slab;
        if (!slab) { slab = room.slab = new THREE.Mesh(slabGeo, slabMat); slab.visible = false; group.add(slab); }
        a.job = { kind: 'slab', t: 0, from: { ...a.grip }, to: { x: other.feed.x, y: 14, z: a.z }, held: slab };
      }
      for (const a of room.arms) stepArm(room, a, dt, false);
    }
    for (const pr of room.props) if (pr.rise >= 0 && pr.rise < 1) { pr.rise = Math.min(1, pr.rise + dt / 0.7); pr.mesh.position.y = pr.y0 - 8 * (1 - ease(pr.rise)); }
  }
  return {
    rooms,
    step(dt, t, x, z) { for (const room of rooms) stepRoom(room, dt, x, z); factory.step(dt, t, x, z); },
  };
}

// The factory around the instance: on each side, an overhead monorail of hanging prefab slabs feeding the
// rooms, and farther out a ground conveyor of building chunks with arms on portal frames working it.
function buildFactory(map, group, rng, clear) {
  const lines = [];
  const arms = [];
  const metal = new THREE.MeshStandardMaterial({ color: themeColor('scene-gantry'), metalness: 0.5, roughness: 0.5 });
  const slabMat = new THREE.MeshStandardMaterial({ color: themeColor('scene-piston'), roughness: 0.7 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const wings = map.wings || [];
  for (const wing of wings) {
    const rs = (map.regions || []).filter((r) => Math.abs((r.minX + r.maxX) / 2 - wing.cx) < 1);
    if (!rs.length) continue;
    const z0 = Math.min(...rs.map((r) => r.minZ)) - 20, z1 = Math.max(...rs.map((r) => r.maxZ)) + 20;
    const half = Math.max(...rs.map((r) => (r.maxX - r.minX) / 2)) + WALL;
    const len = z1 - z0;
    for (const side of [-1, 1]) {
      for (const [out, y, speed, size, kind] of [[8, 15, -3, [4, 0.5, 6], 'monorail'], [52, 0.9, 4, [6, 5, 7], 'conveyor']]) {
        const x = wing.cx + side * (half + out);
        if (!clear(x, (z0 + z1) / 2, 3) || (wings.length > 1 && Math.abs(x) < Math.abs(wing.cx))) continue;
        const track = new THREE.Mesh(new THREE.BoxGeometry(kind === 'monorail' ? 0.8 : 8, 0.6, len), metal);
        track.position.set(x, kind === 'monorail' ? y + 1.6 : 0.3, (z0 + z1) / 2);
        group.add(track);
        const n = Math.floor(len / (kind === 'monorail' ? 10 : 14));
        const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), slabMat, n);
        const items = [];
        for (let k = 0; k < n; k++) items.push({ z: z0 + (k / n) * len, sx: size[0] * (0.7 + rng() * 0.5), sy: size[1] * (0.6 + rng() * 0.8), sz: size[2] * (0.7 + rng() * 0.5) });
        group.add(inst);
        lines.push({ inst, items, x, y: kind === 'monorail' ? y : 0.6, speed, z0, len });
        if (kind === 'conveyor') {
          for (let z = z0 + 30; z < z1 - 20; z += 70) {
            const frame = new THREE.Group();
            for (const dx of [-7, 7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1, CEIL, 1), metal); leg.position.set(dx, CEIL / 2, 0); frame.add(leg); }
            const top = new THREE.Mesh(new THREE.BoxGeometry(15, 1.2, 1.2), metal);
            top.position.y = CEIL;
            frame.add(top);
            frame.position.set(x, 0, z);
            group.add(frame);
            const arm = buildArm(THREE, { upper: 16, fore: 16, color: themeColor('scene-piston'), accent: themeColor('scene-crowd-c') });
            arm.position.set(x, CEIL, z);
            group.add(arm);
            arms.push({ mesh: arm, phase: rng() * 6, x, z });
          }
        }
      }
    }
  }
  return {
    step(dt, t, cx, cz) {
      for (const L of lines) {
        for (let k = 0; k < L.items.length; k++) {
          const it = L.items[k];
          it.z += L.speed * dt;
          if (it.z < L.z0) it.z += L.len; else if (it.z > L.z0 + L.len) it.z -= L.len;
          p3.set(L.x, L.y + it.sy / 2 * (L.y < 2 ? 1 : -1), it.z); s3.set(it.sx, it.sy, it.sz);
          L.inst.setMatrixAt(k, m4.compose(p3, q, s3));
        }
        L.inst.instanceMatrix.needsUpdate = true;
      }
      for (const a of arms) {
        if (Math.abs(a.z - cz) > 160) continue;
        const k = t * 0.5 + a.phase;
        a.mesh.userData.reach(Math.sin(k) * 6, -CEIL + 7 + Math.sin(k * 2) * 3, Math.cos(k) * 6);
      }
    },
  };
}

// The audience: every stand's crowd bobs, faster and higher when something happens (cheer), and sits still
// after a wipe; camera flashes twinkle over the seats.
function createCrowds() {
  const stands = [];
  const seats = [];
  let excite = 0;
  let flashes = null;
  const colors = [themeColor('scene-crowd-a'), themeColor('scene-crowd-b'), themeColor('scene-crowd-c')];
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  return {
    colors,
    add(stand) { stands.push(stand); },
    // Call once the stands are placed in the scene graph: picks seats for camera flashes.
    finish(group, rng) {
      group.updateMatrixWorld(true);
      for (const s of stands) for (const b of s.userData.base) if (rng() < 0.12) seats.push(v.set(b.x, b.y + 0.6, b.z).applyMatrix4(s.matrixWorld).clone());
      if (!seats.length) return;
      const pos = new Float32Array(seats.length * 3), col = new Float32Array(seats.length * 3);
      seats.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      flashes = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.6, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      flashes.frustumCulled = false;
      group.add(flashes);
    },
    cheer(level) { excite = level < 0 ? -1 : Math.max(excite, level); },
    get excite() { return excite; },
    step(dt, t, x, z) {
      excite = excite < 0 ? Math.min(0, excite + dt / 4) : Math.max(0, excite - dt / 3.5);
      const amp = excite < 0 ? 0.03 : 0.14 + excite * 0.55, speed = 3 + excite * 5;
      for (const s of stands) {
        const p = s.getWorldPosition(v);
        if (Math.abs(p.x - x) > 110 || Math.abs(p.z - z) > 110) continue;
        const crowd = s.userData.crowd;
        s.userData.base.forEach((b, i) => {
          m4.makeTranslation(b.x, b.y + Math.max(0, Math.sin(t * speed + b.phase)) * amp, b.z);
          crowd.setMatrixAt(i, m4);
        });
        crowd.instanceMatrix.needsUpdate = true;
      }
      if (flashes) {
        const c = flashes.geometry.getAttribute('color');
        const rate = excite < 0 ? 0 : 0.004 + Math.max(0, excite) * 0.04;
        for (let i = 0; i < c.count; i++) {
          const k = c.array[i * 3] > 0.02 ? c.array[i * 3] * Math.max(0, 1 - dt * 9) : Math.random() < rate ? 1 : 0;
          c.array[i * 3] = c.array[i * 3 + 1] = c.array[i * 3 + 2] = k;
        }
        c.needsUpdate = true;
      }
    },
  };
}

// PvP arenas are tournament matches too: stands on all four sides, outside the edge of the floor.
function stadiumDressing(map, group, crowds) {
  const B = map.bounds;
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 3; k++) {
      const len = (2 * B) / 3 - 1;
      const along = -B + (2 * B * (k + 0.5)) / 3;
      const stand = buildStand(THREE, { length: len, tiers: 9, color: themeColor('scene-stand'), crowd: crowds.colors });
      const rot = side * Math.PI / 2; // local +z (the rising tiers) points away from the arena
      stand.rotation.y = rot;
      const ox = Math.sin(rot), oz = Math.cos(rot);
      stand.position.set(ox * (B + 1.5) + oz * along, 0, oz * (B + 1.5) - ox * along);
      group.add(stand);
      crowds.add(stand);
    }
  }
  return {};
}

// The broadcast screen over an arena: LIVE, the tournament, the boss and the simulation.
function screenTexture(r) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = themeCss('scene-screen'); g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = themeCss('scene-screen-live');
  g.beginPath(); g.arc(44, 46, 14, 0, Math.PI * 2); g.fill();
  g.font = `800 30px ${themeCss('font')}`;
  g.fillText('LIVE', 68, 57);
  g.fillStyle = themeCss('scene-screen-text');
  g.font = `600 26px ${themeCss('font')}`;
  g.fillText('OVERCLOCK INVITATIONAL', 170, 57);
  const boss = BOSSES[r.boss];
  g.font = `800 64px ${themeCss('font')}`;
  g.fillText(boss ? boss.name.toUpperCase() : 'BOSS', 30, 150);
  g.fillStyle = themeCss(`biome-${r.biome}-accent`);
  g.font = `600 30px ${themeCss('font')}`;
  g.fillText(`SIMULATION: ${(BIOMES[r.biome] || BIOMES.staging).name.toUpperCase()}`, 30, 212);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Open world ----------
function worldDressing(map, group) {
  const id = map.biome || 'meadow';
  const rng = createRng(11);
  const B = map.bounds;
  const grass = buildFloor(THREE, { size: B * 2 + 160, color: biomeColor(id, 'floor') });
  grass.position.y = -0.01;
  group.add(grass);
  // Sky dome: horizon haze fading up into blue.
  const dome = new THREE.SphereGeometry(420, 24, 12);
  const top = new THREE.Color(biomeColor(id, 'sky')), horizon = new THREE.Color(themeColor('scene-world-horizon'));
  const cols = [];
  const pos = dome.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, pos.getY(i) / 220));
    const c = horizon.clone().lerp(top, Math.sqrt(t));
    cols.push(c.r, c.g, c.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  group.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  // Dirt paths from the camp to each monster spawn, between the spawns and back to the transit.
  const camp = Object.values(map.spawns || {})[0]?.[0] || { x: 0, z: 0 };
  const stops = [camp, ...(map.mobSpawns || []), ...(map.stations || [])];
  const pathMat = new THREE.MeshStandardMaterial({ color: themeColor('scene-world-path'), roughness: 1 });
  const path = (a, b) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, len), pathMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    m.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
    group.add(m);
  };
  for (const s of stops.slice(1)) path(camp, s);
  for (let k = 1; k < (map.mobSpawns || []).length; k++) path(map.mobSpawns[k - 1], map.mobSpawns[k]);
  // A tree line and boulders beyond the edge of the map.
  for (let k = 0; k < 150; k++) {
    const a = rng() * Math.PI * 2, rr = B + 4 + rng() * 30;
    const x = Math.cos(a) * rr * 1.1, z = Math.sin(a) * rr * 1.1;
    const p = buildProp(THREE, { kind: rng() < 0.82 ? 'forest' : 'rock', color: rng() < 0.82 ? biomeColor(id, 'prop') : themeColor('scene-world-rock'), color2: themeColor('scene-world-trunk'), size: 0.9 + rng() * 0.9 });
    p.position.set(x, 0, z);
    p.rotation.y = rng() * Math.PI * 2;
    group.add(p);
  }
  // A timber fence along the edge, where the holodeck would have a glowing ring.
  const post = new THREE.CylinderGeometry(0.12, 0.14, 1.3, 6);
  const wood = new THREE.MeshStandardMaterial({ color: themeColor('scene-world-trunk'), roughness: 1 });
  for (const [ax, az, bx, bz] of [[-B, -B, B, -B], [B, -B, B, B], [B, B, -B, B], [-B, B, -B, -B]]) {
    const len = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t <= len; t += 4) {
      const m = new THREE.Mesh(post, wood);
      m.position.set(ax + ((bx - ax) * t) / len, 0.65, az + ((bz - az) * t) / len);
      group.add(m);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.08), wood);
    rail.position.set((ax + bx) / 2, 1, (az + bz) / 2);
    rail.rotation.y = -Math.atan2(bz - az, bx - ax);
    group.add(rail);
  }
  // Flowers and grass tufts: flat, low and out of the way of walls.
  const walls = map.walls || [];
  const freeSpot = (x, z) => !walls.some((w) => inRect(w, x, z, 1.5));
  const flowerGeo = new THREE.SphereGeometry(0.12, 5, 4);
  const tuftGeo = new THREE.ConeGeometry(0.12, 0.45, 4);
  const flowers = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1) } /* white: instance colours tint it */), 260);
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: biomeColor(id, 'prop') }), 420);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  let nf = 0, nt = 0;
  while (nf < 260 || nt < 420) {
    const x = (rng() * 2 - 1) * (B - 1), z = (rng() * 2 - 1) * (B - 1);
    if (!freeSpot(x, z)) continue;
    if (nf < 260 && rng() < 0.4) {
      m4.makeTranslation(x, 0.12, z); flowers.setMatrixAt(nf, m4);
      flowers.setColorAt(nf, col.setHex(themeColor(rng() < 0.5 ? 'scene-world-flower' : 'scene-world-flower-2')));
      nf++;
    } else if (nt < 420) {
      m4.makeTranslation(x, 0.22, z); tufts.setMatrixAt(nt, m4); nt++;
    }
  }
  group.add(flowers, tufts);
  return { stands: [] };
}

// Dresses a map for its vibe. update(dt, t, x, z) builds rooms near (x, z) and animates the factory and the
// crowds; biomeAt(x, z) is the simulation running there now (the staging deck until its room is built);
// cheer(level) makes the audience react (1 a big moment, -1 a groan).
export function dressMap(map) {
  const group = new THREE.Group();
  group.name = `dressing:${map.id}`;
  const crowds = createCrowds();
  const pvp = !map.vibe && !map.safe;
  const out = map.vibe === 'holo' ? holoDressing(map, group, crowds) : map.vibe === 'world' ? worldDressing(map, group) : pvp ? stadiumDressing(map, group, crowds) : {};
  crowds.finish(group, createRng(5));
  return {
    group,
    rooms: out.rooms || [],
    crowds,
    update(dt, t, x, z) {
      if (out.step) out.step(dt, t, x, z);
      crowds.step(dt, t, x, z);
    },
    cheer(level) { crowds.cheer(level); },
    biomeAt(x, z) {
      if (map.vibe === 'world') return map.biome || null;
      if (map.vibe !== 'holo') return null;
      const room = (out.rooms || []).find((o) => inRect(o.r, x, z, 2));
      return room && room.state === 'live' ? room.b.id : 'staging';
    },
  };
}

// ---------- Atmosphere ----------
// Sky, fog, light and particles ease towards the biome the camera is in. null returns to the default look.
const FOG = { default: [60, 160], holo: [40, 150], glacier: [18, 95], storm: [25, 110], orbital: [90, 320], magma: [30, 120], reef: [20, 90], meadow: [70, 260] };
const MOTION = {
  rain: { vy: -22, drift: 1, size: 0.09 }, snow: { vy: -1.6, drift: 1.2, size: 0.16 }, embers: { vy: 2.2, drift: 1, size: 0.13 },
  spores: { vy: 0.4, drift: 0.8, size: 0.12 }, bubbles: { vy: 1.8, drift: 0.5, size: 0.14 }, sand: { vy: -0.2, drift: 9, size: 0.08 },
  stars: { vy: 0, drift: 0, size: 0.12 }, motes: { vy: 0.15, drift: 0.4, size: 0.08 },
};

export class Atmosphere {
  constructor(scene) {
    this.scene = scene;
    this.hemi = scene.userData.hemi;
    this.sun = scene.userData.sun;
    this.biome = undefined;
    this.target = null;
    this.flash = 0;
    const n = 900;
    this.n = n;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, transparent: true, opacity: 0.8, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.seed = createRng(3);
    for (let i = 0; i < n * 3; i++) pos[i] = (this.seed() * 2 - 1) * 20;
    scene.add(this.points);
    this.motion = MOTION.motes;
  }

  // Picks the target look for a biome id (or null for the default arena and hub look).
  set(id, holo) {
    if (id === this.biome) return;
    this.biome = id;
    const d = id ? null : { sky: themeColor('scene-bg'), fog: themeColor('scene-bg'), light: themeColor('scene-sun'), hemi: themeColor('scene-sky') };
    const fog = FOG[id] || (holo ? FOG.holo : FOG.default);
    this.target = id
      ? { sky: new THREE.Color(biomeColor(id, 'sky')), fog: new THREE.Color(biomeColor(id, 'fog')), light: new THREE.Color(biomeColor(id, 'light')), hemi: new THREE.Color(biomeColor(id, 'light')), near: fog[0], far: fog[1] }
      : { sky: new THREE.Color(d.sky), fog: new THREE.Color(d.fog), light: new THREE.Color(d.light), hemi: new THREE.Color(d.hemi), near: fog[0], far: fog[1] };
    if (!id) {
      // Back to the menu or a plain map: snap rather than ease, since nothing eases outside a match.
      this.scene.background = this.target.sky.clone();
      this.scene.fog.color.copy(this.target.fog);
      this.scene.fog.near = fog[0]; this.scene.fog.far = fog[1];
      if (this.sun) this.sun.color.copy(this.target.light);
      if (this.hemi) { this.hemi.color.copy(this.target.hemi); this.hemi.intensity = 0.9; }
    }
    const b = id ? BIOMES[id] : null;
    this.points.visible = !!b && b.particles !== 'none';
    if (b) {
      this.motion = MOTION[b.particles] || MOTION.motes;
      this.points.material.color.setHex(biomeColor(id, 'particle'));
      this.points.material.size = this.motion.size;
    }
  }

  // Eases the look toward the target and moves the particles around (x, z).
  update(dt, x, z) {
    const t = this.target;
    if (!t) return;
    const k = Math.min(1, dt * 1.8);
    if (!(this.scene.background instanceof THREE.Color)) this.scene.background = new THREE.Color();
    this.scene.background.lerp(t.sky, k);
    this.scene.fog.color.lerp(t.fog, k);
    this.scene.fog.near += (t.near - this.scene.fog.near) * k;
    this.scene.fog.far += (t.far - this.scene.fog.far) * k;
    if (this.sun) this.sun.color.lerp(t.light, k);
    if (this.hemi) this.hemi.color.lerp(t.hemi, k);
    // Storm Deck: lightning.
    if (this.biome === 'storm' && this.seed() < dt * 0.25) this.flash = 1;
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.hemi) this.hemi.intensity = 0.9 + this.flash * 2.2;
    if (!this.points.visible) return;
    const p = this.points.geometry.getAttribute('position');
    const a = p.array;
    const mv = this.motion;
    this.points.position.set(x, 0, z);
    for (let i = 0; i < this.n; i++) {
      const j = i * 3;
      a[j] += (mv.drift * Math.sin(i * 12.9 + a[j + 1] * 0.3)) * dt;
      a[j + 1] += mv.vy * dt;
      a[j + 2] += (mv.drift * 0.5 * Math.cos(i * 7.3)) * dt;
      if (a[j + 1] < 0) a[j + 1] += 18; else if (a[j + 1] > 18) a[j + 1] -= 18;
      if (a[j] < -20) a[j] += 40; else if (a[j] > 20) a[j] -= 40;
      if (a[j + 2] < -20) a[j + 2] += 40; else if (a[j + 2] > 20) a[j + 2] -= 40;
    }
    p.needsUpdate = true;
  }
}
