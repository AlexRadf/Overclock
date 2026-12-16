// Scene setup: renderer, lights, arena geometry built from the map data, and kit placement.
import * as THREE from 'three';
import { segmentWallT } from '../../shared/geometry.js';
import { build as buildWallCode } from '../../art/kit/wall_straight.js';
import { build as buildFloorCode } from '../../art/kit/floor_tile.js';
import { build as buildRingCode } from '../../art/kit/arena_ring.js';
import { build as buildPointCode } from '../../art/kit/control_point.js';
import { build as buildFlagCode } from '../../art/kit/flag_base.js';
import { build as buildSpawnCode } from '../../art/kit/spawn_pad.js';
import { build as buildGateCode } from '../../art/kit/dungeon_gate.js';
import { build as buildPillarCode } from '../../art/kit/pillar.js';
import { build as buildPortalCode } from '../../art/kit/portal.js';
import { build as buildTerminalCode } from '../../art/kit/terminal.js';
import { build as buildSignCode } from '../../art/kit/sign_panel.js';
import { kit, buildStatic } from './models.js';
// A final .glb replaces a kit piece when it exists (models.js); otherwise the code-built placeholder is used.
const buildWall = kit('wall_straight', buildWallCode);
const buildFloor = kit('floor_tile', buildFloorCode);
const buildRing = kit('arena_ring', buildRingCode);
const buildPoint = kit('control_point', buildPointCode);
const buildFlag = kit('flag_base', buildFlagCode);
const buildSpawn = kit('spawn_pad', buildSpawnCode);
const buildGate = kit('dungeon_gate', buildGateCode);
const buildPillar = kit('pillar', buildPillarCode);
const buildPortal = kit('portal', buildPortalCode);
const buildTerminal = kit('terminal', buildTerminalCode);
const buildSign = kit('sign_panel', buildSignCode);
import { themeColor, teamColor } from '../theme.js';
import { dressMap } from './biomes.js';
export { Atmosphere } from './biomes.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = false;
  return renderer;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(themeColor('scene-bg'));
  scene.fog = new THREE.Fog(themeColor('scene-bg'), 60, 160);
  const hemi = new THREE.HemisphereLight(themeColor('scene-sky'), themeColor('scene-ground-light'), 0.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(themeColor('scene-sun'), 0.9);
  key.position.set(20, 40, 10);
  scene.add(key);
  scene.userData.hemi = hemi; // the atmosphere eases these toward each biome's light
  scene.userData.sun = key;
  return scene;
}

// Builds the arena for a map. Returns a handle with the groups so the caller can update owners and telegraphs.
export function buildArena(scene, map) {
  const group = new THREE.Group();
  group.name = `map:${map.id}`;
  // Instances are a holodeck and the open world is real ground: their floors, walls and scenery come from
  // the biome dressing. PvP arenas and the concourse keep the plain look.
  const dressing = dressMap(map);
  group.add(dressing.group);
  if (!map.vibe) {
    const floor = buildFloor(THREE, { size: map.bounds * 2, color: themeColor('scene-floor') });
    floor.position.y = 0;
    group.add(floor);
    const ring = buildRing(THREE, { radius: map.bounds, color: themeColor('scene-ring') });
    ring.position.y = 0.05;
    group.add(ring);
  }
  const world = map.vibe === 'world';
  for (const w of map.vibe === 'holo' ? [] : map.walls) {
    const len = Math.max(w.maxX - w.minX, w.maxZ - w.minZ);
    const thick = Math.min(w.maxX - w.minX, w.maxZ - w.minZ);
    const h = w.h || 3;
    // Tall pieces are landmarks (coolant towers, bulkheads) and get their own colour so they read from afar.
    const m = buildWall(THREE, { length: len, thickness: thick, height: h, color: themeColor(world ? (h > 5 ? 'scene-world-landmark' : 'scene-world-wall') : h > 5 ? 'scene-landmark' : 'scene-wall') });
    if (w.maxX - w.minX >= w.maxZ - w.minZ) m.rotation.y = 0; else m.rotation.y = Math.PI / 2;
    m.position.set((w.minX + w.maxX) / 2, h / 2, (w.minZ + w.maxZ) / 2);
    m.castShadow = false;
    group.add(m);
  }
  // Conquest lanes: a darker strip along each lane's path, so the three lanes read from above.
  for (const pts of Object.values(map.lanes || {})) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, len + 6), new THREE.MeshStandardMaterial({ color: themeColor('scene-lane'), roughness: 0.9 }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.atan2(b.x - a.x, b.z - a.z);
      m.position.set((a.x + b.x) / 2, 0.03, (a.z + b.z) / 2);
      m.name = 'lane';
      group.add(m);
    }
  }
  const points = new Map();
  for (const p of map.points || []) {
    const m = buildPoint(THREE, { radius: p.r, color: themeColor('scene-point') });
    m.position.set(p.x, 0.08, p.z);
    group.add(m);
    points.set(p.id, m);
  }
  const flags = {};
  for (const [team, f] of Object.entries(map.flags || {})) {
    const m = buildFlag(THREE, { color: teamColor(team) });
    m.position.set(f.x, 0.15, f.z);
    group.add(m);
    flags[team] = m;
  }
  for (const [team, pts] of Object.entries(map.spawns || {})) {
    for (const p of pts) {
      const m = buildSpawn(THREE, { color: teamColor(team) ?? themeColor('scene-spawn') });
      m.position.set(p.x, 0.05, p.z);
      group.add(m);
    }
  }
  for (const p of map.pickups || []) {
    const g = new THREE.BoxGeometry(0.6, 0.6, 0.6);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: themeColor('scene-pickup'), emissive: themeColor('scene-pickup-glow') }));
    m.position.set(p.x, 0.5, p.z);
    group.add(m);
  }
  const bossSpots = map.bosses ? Object.values(map.bosses) : map.boss ? [map.boss] : [];
  for (const b of bossSpots) {
    const gate = buildGate(THREE, { width: 6, height: 4, color: themeColor('scene-gate') });
    gate.position.set(b.x, 2, Math.max(-map.bounds + 1, b.z - 16));
    group.add(gate);
  }
  // Instances: a gate over each boss arena's door.
  for (const wing of map.wings || []) {
    for (const st of wing.stages) {
      if (st.type !== 'boss') continue;
      const gate = buildGate(THREE, { width: 6, height: 4, color: themeColor('scene-gate') });
      gate.position.set(st.checkpoint.x, 2, st.rect.maxZ);
      group.add(gate);
    }
  }
  if (!map.stations && !map.instance && !map.lanes) {
    for (const p of [[-8, -10], [8, 10]]) {
      const pillar = buildPillar(THREE, { radius: 0.5, height: 4 });
      pillar.position.set(p[0], 2, p[1]);
      group.add(pillar);
    }
  }
  for (const st of map.stations || []) group.add(buildStation(st));
  scene.add(group);
  return { group, points, flags, dressing };
}

// A hub station: what stands there depends on what it does. Every station also gets a floor ring.
function buildStation(st) {
  const g = new THREE.Group();
  g.name = `station:${st.id}`;
  g.position.set(st.x, 0, st.z);
  let piece;
  if (st.id === 'class') { piece = buildTerminal(THREE, {}); piece.position.y = 0.7; }
  else if (st.id === 'queue') { piece = buildSign(THREE, { width: 5, height: 2.2 }); piece.position.y = 2.4; }
  else if (st.id === 'vendor') { piece = vendorPiece(); }
  else if (st.id === 'spectate') { piece = buildSign(THREE, { width: 3, height: 1.8 }); piece.position.y = 2; }
  else { piece = buildPortal(THREE, { color: themeColor(st.id === 'portal' ? 'scene-station' : 'scene-gate-portal') }); piece.position.y = 1.8; }
  g.add(piece);
  const ring = buildPoint(THREE, { radius: 3, color: themeColor('scene-station') });
  ring.position.y = 0.06;
  g.add(ring);
  return g;
}

// The requisitions vendor: assets/characters/npcs/vendor.glb (standing on y = 0) or a placeholder capsule.
function vendorPiece() {
  const m = buildStatic('characters/npcs/vendor', themeColor('scene-vendor'));
  if (m) return m.root;
  const piece = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.9, 4, 8), new THREE.MeshStandardMaterial({ color: themeColor('scene-vendor') }));
  piece.position.y = 1;
  return piece;
}

// Hub district: the class terminal, the queue board, a vendor placeholder and the deploy portal.
export function buildHub(scene) {
  const group = new THREE.Group();
  group.name = 'hub';
  const floor = buildFloor(THREE, { size: 60, color: themeColor('scene-hub-floor') });
  group.add(floor);
  const terminal = buildTerminal(THREE, {});
  terminal.position.set(-8, 0.7, -6);
  group.add(terminal);
  const board = buildSign(THREE, { width: 5, height: 2.2 });
  board.position.set(0, 2.4, -12);
  group.add(board);
  const vendor = vendorPiece();
  vendor.position.set(8, vendor.position.y, -6);
  group.add(vendor);
  const portal = buildPortal(THREE, {});
  portal.position.set(0, 1.8, 8);
  group.add(portal);
  scene.add(group);
  return { group, terminal, board, vendor, portal };
}

// Shows the orbit camera and wall-aware positioning. Wall occlusion pulls the camera toward the target.
// Third-person action camera: close behind and a little above the character, looking slightly
// down past them so the character sits in the lower third and the horizon stays in view.
export class OrbitCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.36;
    this.dist = 8;
    this.minDist = 3;
    this.maxDist = 16;
    this.target = new THREE.Vector3();
    this.walls = [];
    this.focusHeight = 1.6;
    this.lookAhead = 2; // aim this far past the character, away from the camera
    this.follow = 14; // how fast the camera catches up with the character (per second)
    this.focus = null; // smoothed follow point
    this.shownDist = null; // smoothed zoom
  }

  setWalls(walls) { this.walls = walls; this.focus = null; }

  update(targetX, targetZ, dt) {
    const h = this.focusHeight;
    // Smooth follow; snap on the first frame or after a teleport (respawn, a new room).
    if (!this.focus || Math.hypot(targetX - this.focus.x, targetZ - this.focus.z) > 8 || !(dt > 0)) {
      this.focus = { x: targetX, z: targetZ };
      this.shownDist = this.dist;
    } else {
      const k = 1 - Math.exp(-this.follow * dt);
      this.focus.x += (targetX - this.focus.x) * k;
      this.focus.z += (targetZ - this.focus.z) * k;
      this.shownDist += (this.dist - this.shownDist) * (1 - Math.exp(-10 * dt));
    }
    const fx = this.focus.x, fz = this.focus.z, dist = this.shownDist;
    this.target.set(fx, h, fz);
    const horiz = Math.cos(this.pitch) * dist;
    const vert = Math.sin(this.pitch) * dist;
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    const t = segmentWallT(fx, fz, fx + sx * horiz, fz + sz * horiz, this.walls);
    const pulled = Math.max(0.6, t * horiz);
    this.camera.position.set(fx + sx * pulled, Math.max(0.5, h + vert * (pulled / horiz)), fz + sz * pulled);
    const ahead = this.lookAhead * Math.min(1, pulled / horiz);
    this.camera.lookAt(fx - sx * ahead, h, fz - sz * ahead);
  }
}
