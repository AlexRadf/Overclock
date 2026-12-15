// Biome dressing. Dungeons and raids are a tournament holodeck: every room runs a simulation (map.regions),
// so its floor, hard-light walls, scenery beyond the walls, sky, light and drifting particles follow the
// biome, and boss arenas get crowd stands and a broadcast screen. The open world (map.vibe 'world') is real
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
import { build as buildArm } from '../../art/kit/piston_arm.js';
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
// Each room starts as the bare staging deck. When the camera's subject comes near, the room assembles: a
// gantry crane on the ceiling rails sweeps across it with its piston arms down, the biome's floor fills in
// behind it, scenery rises from below the deck and the hard-light walls take the simulation's colour.
const BUILD = 3.4; // seconds for a room to assemble
const GANTRY_Y = 28; // high enough that parked arms clear the camera; fully extended, the claws reach 2 m above the deck
const ARM_REACH = 24;
const TRIGGER = 14; // metres from a room at which it starts to build

function holoDressing(map, group) {
  const rng = createRng(7);
  const stands = [];
  const rooms = [];
  const walkable = map.walkable || [];
  const clear = (x, z, pad) => !walkable.some((r) => inRect(r, x, z, pad));
  const base = buildFloor(THREE, { size: map.bounds * 2, color: biomeColor('staging', 'floor') });
  base.position.y = -0.01;
  group.add(base);
  const regions = map.regions || [];
  const stagingAccent = new THREE.Color(biomeColor('staging', 'accent'));
  const stagingWall = new THREE.Color(biomeColor('staging', 'prop'));
  for (const r of regions) {
    const b = BIOMES[r.biome] || BIOMES.staging;
    const w = r.maxX - r.minX, d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
    const room = { r, b, w, d, cx, cz, state: b.id === 'staging' ? 'live' : 'dormant', t: 0, props: [], wallMats: [], edgeMats: [], idleAt: 20 + rng() * 15, idle: -1 };
    rooms.push(room);
    room.accent = new THREE.Color(biomeColor(b.id, 'accent'));
    room.wallColor = new THREE.Color(biomeColor(b.id, 'prop'));
    // The biome floor, filled in from the entrance side as the crane passes.
    const floor = buildFloor(THREE, { size: 1, color: biomeColor(b.id, 'floor') });
    floor.position.set(cx, 0.01, cz);
    floor.scale.set(w, 1, d);
    floor.visible = room.state === 'live';
    group.add(floor);
    room.floor = floor;
    const pts = [];
    for (let x = r.minX; x <= r.maxX + 0.01; x += 2) pts.push(x, 0.03, r.minZ, x, 0.03, r.maxZ);
    for (let z = r.minZ; z <= r.maxZ + 0.01; z += 2) pts.push(r.minX, 0.03, z, r.maxX, 0.03, z);
    room.grid = new THREE.LineBasicMaterial({ color: stagingAccent.clone(), transparent: true, opacity: 0.35 });
    group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), room.grid));
    // Ceiling rails over both side walls, and the crane with its piston arms parked over the doorway.
    const railMat = new THREE.MeshStandardMaterial({ color: themeColor('scene-gantry'), metalness: 0.5, roughness: 0.5 });
    for (const x of [r.minX - WALL / 2, r.maxX + WALL / 2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, d), railMat);
      rail.position.set(x, GANTRY_Y + 0.7, cz);
      group.add(rail);
    }
    if (b.id === 'staging') continue;
    const crane = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + WALL * 2, 0.7, 1), railMat);
    crane.add(beam);
    room.arms = [-1, 0, 1].filter((k) => k === 0 || w > 12).map((k) => {
      const arm = buildArm(THREE, { length: ARM_REACH, color: themeColor('scene-piston'), accent: biomeColor(b.id, 'accent') });
      arm.position.set(k * w / 4, -0.6, 0);
      crane.add(arm);
      return arm;
    });
    crane.position.set(cx, GANTRY_Y, r.maxZ - 1);
    group.add(crane);
    room.crane = crane;
    // Tournament seating along both sides of a boss arena, and a broadcast screen over its far wall.
    const arena = !!r.boss;
    if (arena) {
      for (const side of [-1, 1]) {
        const stand = buildStand(THREE, { length: d - 4, tiers: 3, color: themeColor('scene-stand'), crowd: [themeColor('scene-crowd-a'), themeColor('scene-crowd-b'), themeColor('scene-crowd-c')] });
        stand.rotation.y = side * Math.PI / 2;
        stand.position.set(side > 0 ? r.maxX + WALL + 1.2 : r.minX - WALL - 1.2, 0, cz);
        group.add(stand);
        stands.push(stand);
      }
      const screen = buildScreen(THREE, { width: 12, height: 4, frame: themeColor('scene-stand'), texture: screenTexture(r) });
      screen.position.set(cx, 10, r.minZ - 0.5);
      group.add(screen);
    }
    // Scenery beyond the walls, hidden below the deck until the room assembles.
    const start = arena ? 9 : 2.5;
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
        group.add(p);
        room.props.push({ mesh: p, y0, z, rise: -1 });
      }
    }
    if (kind === 'planet') {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.MeshStandardMaterial({ color: biomeColor(b.id, 'prop'), emissive: biomeColor(b.id, 'prop2'), emissiveIntensity: 0.15, fog: false }));
      planet.position.set(cx + 110, -70, cz);
      planet.visible = false;
      group.add(planet);
      room.props.push({ mesh: planet, y0: -70, z: r.maxZ, rise: -1, still: true });
    }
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

  const ease = (k) => k * k * (3 - 2 * k);
  function stepRoom(room, dt, x, z) {
    if (room.state === 'dormant') {
      if (!inRect(room.r, x, z, TRIGGER)) return;
      // This room and every room before it in the same wing (the camera may have skipped past them).
      for (const o of rooms) {
        if (o.state !== 'dormant' || Math.abs(o.cx - room.cx) > 1 || o.r.minZ < room.r.minZ) continue;
        o.state = 'building'; o.t = 0; o.floor.visible = true;
      }
    }
    if (room.state === 'building') {
      room.t += dt;
      const p = room.t;
      const sweep = Math.max(0, Math.min(1, (p - 0.5) / 2.4));
      const ext = p < 0.5 ? p / 0.5 : p > 2.9 ? Math.max(0, 1 - (p - 2.9) / 0.5) : 1;
      for (const arm of room.arms) arm.userData.extend(ease(ext));
      const cz = room.r.maxZ - 1 - sweep * (room.d - 2);
      room.crane.position.z = cz;
      // Floor fills in behind the crane, from the entrance side.
      const f = Math.max(0.001, sweep);
      room.floor.scale.z = room.d * f;
      room.floor.position.z = room.r.maxZ - (room.d * f) / 2;
      for (const pr of room.props) {
        if (pr.rise < 0 && (pr.still ? sweep >= 1 : pr.z >= cz)) { pr.rise = 0; pr.mesh.visible = true; }
        if (pr.rise >= 0 && pr.rise < 1) { pr.rise = Math.min(1, pr.rise + dt / 0.7); pr.mesh.position.y = pr.y0 - 8 * (1 - ease(pr.rise)); }
      }
      room.grid.color.copy(stagingAccent).lerp(room.accent, sweep);
      room.grid.opacity = 0.35 - 0.19 * sweep;
      for (const m of room.wallMats) { m.color.copy(stagingWall).lerp(room.wallColor, sweep); m.emissive.copy(stagingAccent).lerp(room.accent, sweep); }
      for (const m of room.edgeMats) m.color.copy(stagingAccent).lerp(room.accent, sweep);
      if (p >= BUILD) {
        room.state = 'live';
        for (const pr of room.props) { pr.mesh.visible = true; pr.mesh.position.y = pr.y0; pr.rise = 1; }
        room.floor.scale.z = room.d; room.floor.position.z = room.cz;
        room.crane.position.z = room.r.minZ + 1;
      }
      return;
    }
    // Live arenas: now and then the crane sweeps back over the fight with its arms half down.
    if (!room.crane || !room.r.boss) return;
    room.idleAt -= dt;
    if (room.idle < 0 && room.idleAt <= 0 && inRect(room.r, x, z, 30)) room.idle = 0;
    if (room.idle >= 0) {
      room.idle += dt;
      const k = room.idle / 7;
      room.crane.position.z = room.r.minZ + 1 + Math.sin(Math.min(1, k) * Math.PI) * (room.d - 2);
      for (const arm of room.arms) arm.userData.extend(0.35 * Math.sin(Math.min(1, k) * Math.PI));
      if (k >= 1) { room.idle = -1; room.idleAt = 18 + rng() * 14; }
    }
  }
  return {
    stands,
    rooms,
    step(dt, x, z) { for (const room of rooms) stepRoom(room, dt, x, z); },
  };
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

// Dresses a map for its vibe. update(dt, t, x, z) assembles rooms near (x, z) and animates crowds and cranes;
// biomeAt(x, z) is the simulation running there now (the staging deck until the room has assembled).
export function dressMap(map) {
  const group = new THREE.Group();
  group.name = `dressing:${map.id}`;
  const out = map.vibe === 'holo' ? holoDressing(map, group) : map.vibe === 'world' ? worldDressing(map, group) : { stands: [] };
  const m4 = new THREE.Matrix4();
  return {
    group,
    rooms: out.rooms || [],
    update(dt, t, x, z) {
      if (out.step) out.step(dt, x, z);
      for (const s of out.stands) {
        const crowd = s.userData.crowd;
        s.userData.base.forEach((b, i) => {
          m4.makeTranslation(b.x, b.y + Math.max(0, Math.sin(t * 3 + b.phase)) * 0.18, b.z);
          crowd.setMatrixAt(i, m4);
        });
        crowd.instanceMatrix.needsUpdate = true;
      }
    },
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
