// Final 3D models. Any .glb under assets/models/ or assets/characters/ is bundled and loaded once at start;
// a piece whose file exists is drawn from it, and every other piece keeps its code-built placeholder. The rules a
// file must follow (scale, pivot, facing, material names, sockets, clip names) are in ART_BRIEFS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

let FILES = {};
try {
  FILES = import.meta.glob('../../../assets/{models,characters}/**/*.glb', { eager: true, query: '?url', import: 'default' });
} catch { FILES = {}; } // outside Vite (Node tests)

// 'kit/pillar' -> url, 'characters/gunner' -> url, ...
const URLS = {};
for (const [path, url] of Object.entries(FILES)) {
  const m = /assets\/(models|characters)\/(.+)\.glb$/.exec(path);
  if (m) URLS[m[1] === 'models' ? m[2] : `characters/${m[2]}`] = url;
}

const loaded = new Map(); // key -> { scene, animations }
const failed = new Map(); // key -> error message

export function modelKeys() { return Object.keys(URLS).sort(); }
export function hasModel(key) { return loaded.has(key); }
export function modelErrors() { return Object.fromEntries(failed); }

// Loads every bundled model. Call once before building scenes; a file that fails to load keeps its placeholder.
export async function preloadModels(urls = URLS) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(Object.entries(urls).map(async ([key, url]) => {
    try {
      const gltf = await loader.loadAsync(url);
      loaded.set(key, { scene: gltf.scene, animations: gltf.animations || [] });
    } catch (err) {
      failed.set(key, String(err && err.message ? err.message : err));
      console.warn(`[models] ${key} failed to load, keeping the placeholder:`, err);
    }
  }));
  return { loaded: [...loaded.keys()], failed: modelErrors() };
}

// Registers an already-parsed model (the model bench and tests use this).
export function registerModel(key, scene, animations = []) { loaded.set(key, { scene, animations }); failed.delete(key); }

// Material naming: a material whose name starts with "team" takes the piece's colour (team colour, biome colour or
// theme colour, whatever the placeholder would have used); "accent" takes the accent colour as a glow; "trim" takes
// the equipped armour trim (actors.js); "prop2" takes the biome's second prop colour; "finish" takes a weapon
// variant's colour. Everything else keeps its own look.
function tintMaterials(root, { color, accent, color2, finish } = {}) {
  const mats = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const out = list.map((m) => {
      const c = m.clone();
      const n = (m.name || '').toLowerCase();
      if (color !== undefined && color !== null && (n.startsWith('team') || n.startsWith('prop1') || n === 'prop')) c.color = new THREE.Color(color);
      if (color2 !== undefined && color2 !== null && n.startsWith('prop2')) c.color = new THREE.Color(color2);
      if (finish !== undefined && finish !== null && n.startsWith('finish')) c.color = new THREE.Color(finish);
      if (accent !== undefined && accent !== null && n.startsWith('accent')) { c.color = new THREE.Color(accent); c.emissive = new THREE.Color(accent); c.emissiveIntensity = Math.max(c.emissiveIntensity || 0, 0.9); }
      mats.push(c);
      return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  return mats;
}

// A fresh copy of a model (skinned meshes get their own skeleton), or null when the file is not there.
export function instance(key, tint) {
  const m = loaded.get(key);
  if (!m) return null;
  const root = cloneSkinned(m.scene);
  root.name = `model:${key}`;
  const materials = tintMaterials(root, tint);
  return { root, animations: m.animations, materials };
}

// ---------- Kit pieces ----------
// Each piece is authored at a reference size (the placeholder's default) and stretched to the size the map asks
// for. "bottom" pieces stand on y = 0 in the file; the game places them by their centre, as it does the placeholders.
// Not listed, so always code-built: floor_tile and holo_wall (painted and recoloured live per biome; see
// ART_BRIEFS.md for the textures that will replace the paint).
const KIT_FIT = {
  wall_straight: { ref: (o) => [o.length ?? 4, o.height ?? 3, o.thickness ?? 0.6], size: [4, 3, 0.6], bottom: true },
  pillar: { ref: (o) => [(o.radius ?? 0.5) * 2, o.height ?? 4, (o.radius ?? 0.5) * 2], size: [1, 4, 1], bottom: true },
  dungeon_gate: { ref: (o) => [o.width ?? 6, o.height ?? 4, 0.5], size: [6, 4, 0.5], bottom: true },
  terminal: { ref: () => [1, 1.4, 0.6], size: [1, 1.4, 0.6], bottom: true },
  arena_ring: { ref: (o) => [(o.radius ?? 30) * 2, 1, (o.radius ?? 30) * 2], size: [60, 1, 60] },
  control_point: { ref: (o) => [(o.radius ?? 4.5) * 2, 1, (o.radius ?? 4.5) * 2], size: [9, 1, 9] },
  flag_base: { ref: () => [1, 1, 1], size: [1, 1, 1] },
  spawn_pad: { ref: () => [1, 1, 1], size: [1, 1, 1] },
  portal: { ref: () => [1, 1, 1], size: [1, 1, 1] },
  sign_panel: { ref: (o) => [o.width ?? 3, o.height ?? 1.6, 1], size: [3, 1.6, 1] },
  jumbotron: { ref: (o) => [o.width ?? 12, o.height ?? 4, 1], size: [12, 4, 1] },
};

// Wraps a kit piece's code builder: the .glb wins when it exists, else the placeholder is built.
export function kit(id, build) {
  return (three, opts = {}) => {
    if (id === 'robot_arm' && hasModel('kit/robot_arm')) return robotArm(opts) || build(three, opts);
    if (id === 'crowd_stand') return build(three, hasModel('kit/crowd_figure') ? { ...opts, figure: crowdFigure() } : opts);
    if (id === 'biome_prop') return biomeProp(opts) || build(three, opts);
    const fit = KIT_FIT[id];
    const inst = fit ? instance(`kit/${id}`, { color: opts.color ?? opts.frame, accent: opts.accent }) : null;
    if (!inst) return build(three, opts);
    const want = fit.ref(opts);
    const s = want.map((v, i) => v / fit.size[i]);
    const g = new THREE.Group();
    g.name = `kit:${id}`;
    inst.root.scale.set(s[0], s[1], s[2]);
    if (fit.bottom) inst.root.position.y = -want[1] / 2;
    g.add(inst.root);
    // A mesh named "screen" shows the jumbotron's broadcast or the sign's texture.
    if (opts.texture) {
      const screen = inst.root.getObjectByName('screen');
      if (screen && screen.isMesh) screen.material = new THREE.MeshBasicMaterial({ map: opts.texture });
    }
    return g;
  };
}

// Scenery: assets/models/kit/biome_prop/<kind>.glb, authored at size 1, standing on y = 0.
function biomeProp(opts) {
  const inst = instance(`kit/biome_prop/${opts.kind ?? 'trees'}`, { color: opts.color, color2: opts.color2, accent: opts.accent });
  if (!inst) return null;
  const g = new THREE.Group();
  g.name = `kit:biome_prop:${opts.kind}`;
  inst.root.scale.setScalar(opts.size ?? 1);
  g.add(inst.root);
  return g;
}

// The crowd: one figure's geometry, drawn many times by the stand (one instanced mesh, coloured per seat).
function crowdFigure() {
  const inst = instance('kit/crowd_figure');
  let geo = null;
  inst.root.updateMatrixWorld(true);
  inst.root.traverse((o) => { if (!geo && o.isMesh) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
  return geo;
}

// The ceiling arm: nodes named turret, shoulder, elbow and wrist, each with its pivot at the joint. The upper arm
// runs from shoulder to elbow and the forearm from elbow to wrist, along +Z; the game bends them to reach.
function robotArm(opts) {
  const inst = instance('kit/robot_arm', { color: opts.color, accent: opts.accent });
  const n = (name) => inst.root.getObjectByName(name);
  const turret = n('turret'), shoulder = n('shoulder'), elbow = n('elbow'), wrist = n('wrist');
  if (!turret || !shoulder || !elbow || !wrist) { console.warn('[models] robot_arm needs nodes turret, shoulder, elbow, wrist'); return null; }
  const l1File = elbow.position.length(), l2File = wrist.position.length();
  const scale = (opts.upper ?? 20) / Math.max(0.01, l1File);
  inst.root.scale.setScalar(scale);
  const L1 = l1File * scale, L2 = l2File * scale;
  inst.root.updateMatrixWorld(true);
  const shoulderDrop = -new THREE.Vector3().setFromMatrixPosition(shoulder.matrixWorld).y;
  const g = new THREE.Group();
  g.name = 'kit:robot_arm';
  g.add(inst.root);
  g.userData.reach = (x, y, z) => {
    turret.rotation.y = Math.atan2(x, z);
    const r = Math.hypot(x, z);
    const h = y + shoulderDrop;
    const d = Math.max(0.5, Math.min(L1 + L2 - 0.01, Math.hypot(r, h)));
    const a = Math.atan2(h, r) + Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    shoulder.rotation.x = -a;
    elbow.rotation.x = Math.PI - b;
    wrist.rotation.x = -(shoulder.rotation.x + elbow.rotation.x);
  };
  g.userData.reach(4, -10, 0);
  return g;
}

// ---------- Characters ----------
// Which character file an entity uses: assets/characters/<class>.glb for contractors, mobs/<archetype>,
// bosses/<boss id>, minions/<type>, npcs/training_dummy.
export function characterKey(e) {
  if (e.k === 'player' || e.k === 'bot') return e.c ? `characters/${e.c}` : null;
  if (e.k === 'mob') return e.ar ? `characters/mobs/${e.ar}` : null;
  if (e.k === 'boss') return e.b ? `characters/bosses/${e.b}` : null;
  if (e.k === 'minion') return e.ar ? `characters/minions/${e.ar}` : null;
  if (e.k === 'dummy') return 'characters/npcs/training_dummy';
  return null;
}

// A character from its file: { mesh, skeleton, type: 'model', clips, materials, sockets }, or null.
// Sockets are empty nodes (or bones) named socket_weapon, socket_head and socket_chest.
export function buildCharacter(key, color) {
  const inst = instance(key, { color });
  if (!inst) return null;
  let skeleton = null;
  inst.root.traverse((o) => { if (!skeleton && o.isSkinnedMesh) skeleton = o.skeleton; });
  const clips = {};
  for (const c of inst.animations) clips[c.name.toLowerCase()] = c;
  const sockets = {};
  for (const s of ['weapon', 'head', 'chest']) sockets[s] = inst.root.getObjectByName(`socket_${s}`) || null;
  return { mesh: inst.root, skeleton, type: 'model', key, clips, materials: inst.materials, sockets };
}

// A static model (lane turret and core, hub vendor): { root, materials } or null. A node named "head" turns.
export function buildStatic(key, color) {
  const inst = instance(key, { color, accent: color });
  return inst ? { root: inst.root, materials: inst.materials, head: inst.root.getObjectByName('head'), intact: inst.root.getObjectByName('intact'), destroyed: inst.root.getObjectByName('destroyed') } : null;
}
