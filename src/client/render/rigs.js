// Placeholder rigs: three SkinnedMesh skeletons built from capsules and boxes, plus procedurally generated clips.
// Clip lookup goes through assets/manifest.json. A slot with status "placeholder" uses the generated clip.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import manifest from '../../../assets/manifest.json' with { type: 'json' };

// Absolute rest positions of each bone. parent = index into bones (null for root).
export const RIGS = {
  humanoid: {
    bones: [
      { n: 'hips', p: null, at: [0, 0.95, 0] },
      { n: 'spine', p: 0, at: [0, 1.15, 0] },
      { n: 'chest', p: 1, at: [0, 1.35, 0] },
      { n: 'head', p: 2, at: [0, 1.7, 0] },
      { n: 'lUpperArm', p: 2, at: [0.42, 1.45, 0] },
      { n: 'lLowerArm', p: 4, at: [0.42, 1.1, 0] },
      { n: 'rUpperArm', p: 2, at: [-0.42, 1.45, 0] },
      { n: 'rLowerArm', p: 6, at: [-0.42, 1.1, 0] },
      { n: 'lUpperLeg', p: 0, at: [0.15, 0.9, 0] },
      { n: 'lLowerLeg', p: 8, at: [0.15, 0.45, 0] },
      { n: 'rUpperLeg', p: 0, at: [-0.15, 0.9, 0] },
      { n: 'rLowerLeg', p: 10, at: [-0.15, 0.45, 0] },
    ],
    parts: [
      { b: 'hips', geo: 'box', size: [0.42, 0.2, 0.28], off: [0, 0, 0] },
      { b: 'chest', geo: 'box', size: [0.5, 0.6, 0.3], off: [0, 0.1, 0] },
      { b: 'head', geo: 'box', size: [0.3, 0.3, 0.3], off: [0, 0.1, 0] },
      { b: 'lUpperArm', geo: 'capsule', r: 0.09, len: 0.4, off: [0, -0.1, 0] },
      { b: 'lLowerArm', geo: 'capsule', r: 0.08, len: 0.4, off: [0, -0.1, 0] },
      { b: 'rUpperArm', geo: 'capsule', r: 0.09, len: 0.4, off: [0, -0.1, 0] },
      { b: 'rLowerArm', geo: 'capsule', r: 0.08, len: 0.4, off: [0, -0.1, 0] },
      { b: 'lUpperLeg', geo: 'capsule', r: 0.12, len: 0.5, off: [0, -0.1, 0] },
      { b: 'lLowerLeg', geo: 'capsule', r: 0.11, len: 0.5, off: [0, -0.1, 0] },
      { b: 'rUpperLeg', geo: 'capsule', r: 0.12, len: 0.5, off: [0, -0.1, 0] },
      { b: 'rLowerLeg', geo: 'capsule', r: 0.11, len: 0.5, off: [0, -0.1, 0] },
    ],
    clips: {
      idle: { dur: 2, loop: true, pose: (t) => ({ chest: [Math.sin(t * Math.PI) * 0.03, 0, 0] }) },
      walk: { dur: 0.8, loop: true, pose: (t) => legs(t, 0.6, 0.5) },
      run: { dur: 0.5, loop: true, pose: (t) => legs(t, 1.0, 0.9) },
      attack: { dur: 0.6, loop: false, pose: (t) => ({ rUpperArm: [-1.3 * bump(t), 0, 0], chest: [-0.2 * bump(t), 0, 0] }) },
      cast: { dur: 0.8, loop: false, pose: (t) => ({ lUpperArm: [-1.0, 0, 0.3], rUpperArm: [-1.0, 0, -0.3], chest: [-0.1, 0, 0] }) },
      hit: { dur: 0.4, loop: false, pose: (t) => ({ chest: [-0.3 * (1 - t), 0, 0], head: [-0.2 * (1 - t), 0, 0] }) },
      die: { dur: 1.2, loop: false, pose: (t) => ({ hips: [-Math.PI / 2 * Math.min(1, t), 0, 0] }) },
      mobility: { dur: 0.5, loop: false, pose: (t) => ({ hips: [-0.5 * bump(t), 0, 0], chest: [-0.4 * bump(t), 0, 0] }) },
    },
  },
  quadruped: {
    bones: [
      { n: 'root', p: null, at: [0, 0.8, 0] },
      { n: 'chest', p: 0, at: [0, 0.9, 0.5] },
      { n: 'neck', p: 1, at: [0, 1.1, 0.9] },
      { n: 'head', p: 2, at: [0, 1.2, 1.2] },
      { n: 'tail', p: 0, at: [0, 0.9, -0.7] },
      { n: 'tailTip', p: 4, at: [0, 0.9, -1.2] },
      { n: 'frontL', p: 1, at: [0.3, 0.5, 0.6] },
      { n: 'frontR', p: 1, at: [-0.3, 0.5, 0.6] },
      { n: 'backL', p: 0, at: [0.3, 0.5, -0.4] },
      { n: 'backR', p: 0, at: [-0.3, 0.5, -0.4] },
    ],
    parts: [
      { b: 'chest', geo: 'box', size: [0.7, 0.5, 1.4], off: [0, 0, 0] },
      { b: 'head', geo: 'box', size: [0.4, 0.4, 0.5], off: [0, 0, 0.1] },
      { b: 'neck', geo: 'capsule', r: 0.14, len: 0.4, off: [0, 0, 0] },
      { b: 'tail', geo: 'capsule', r: 0.08, len: 0.6, off: [0, 0, -0.2] },
      { b: 'frontL', geo: 'capsule', r: 0.08, len: 0.5, off: [0, -0.1, 0] },
      { b: 'frontR', geo: 'capsule', r: 0.08, len: 0.5, off: [0, -0.1, 0] },
      { b: 'backL', geo: 'capsule', r: 0.08, len: 0.5, off: [0, -0.1, 0] },
      { b: 'backR', geo: 'capsule', r: 0.08, len: 0.5, off: [0, -0.1, 0] },
      { b: 'tailTip', geo: 'box', size: [0.1, 0.1, 0.4], off: [0, 0, 0] },
    ],
    clips: {
      idle: { dur: 2, loop: true, pose: (t) => ({ chest: [Math.sin(t * Math.PI) * 0.02, 0, 0], tail: [0, Math.sin(t * Math.PI * 2) * 0.3, 0] }) },
      walk: { dur: 0.9, loop: true, pose: (t) => trot(t, 0.4) },
      run: { dur: 0.45, loop: true, pose: (t) => trot(t, 0.9) },
      attack: { dur: 0.6, loop: false, pose: (t) => ({ head: [0.6 * bump(t), 0, 0], neck: [0.4 * bump(t), 0, 0] }) },
      cast: { dur: 0.8, loop: false, pose: (t) => ({ head: [-0.3, 0, 0] }) },
      hit: { dur: 0.4, loop: false, pose: (t) => ({ neck: [-0.4 * (1 - t), 0, 0] }) },
      die: { dur: 1.2, loop: false, pose: (t) => ({ chest: [0, 0, Math.PI / 2 * Math.min(1, t)] }) },
    },
  },
  mech: {
    bones: [
      { n: 'root', p: null, at: [0, 0.9, 0] },
      { n: 'torso', p: 0, at: [0, 1.4, 0] },
      { n: 'head', p: 1, at: [0, 2.0, 0] },
      { n: 'lArm', p: 1, at: [0.9, 1.5, 0] },
      { n: 'rArm', p: 1, at: [-0.9, 1.5, 0] },
      { n: 'lLeg', p: 0, at: [0.4, 0.5, 0] },
      { n: 'rLeg', p: 0, at: [-0.4, 0.5, 0] },
      { n: 'cannon', p: 4, at: [-0.9, 1.1, 0.4] },
    ],
    parts: [
      { b: 'torso', geo: 'box', size: [1.2, 1.0, 0.9], off: [0, 0, 0] },
      { b: 'head', geo: 'box', size: [0.5, 0.5, 0.5], off: [0, 0, 0] },
      { b: 'lArm', geo: 'box', size: [0.35, 0.9, 0.35], off: [0, -0.2, 0] },
      { b: 'rArm', geo: 'box', size: [0.35, 0.9, 0.35], off: [0, -0.2, 0] },
      { b: 'lLeg', geo: 'box', size: [0.45, 1.0, 0.5], off: [0, -0.3, 0] },
      { b: 'rLeg', geo: 'box', size: [0.45, 1.0, 0.5], off: [0, -0.3, 0] },
      { b: 'cannon', geo: 'box', size: [0.25, 0.25, 1.0], off: [0, 0, 0.4] },
    ],
    clips: {
      idle: { dur: 2, loop: true, pose: (t) => ({ head: [0, Math.sin(t * Math.PI * 2) * 0.1, 0] }) },
      walk: { dur: 1.0, loop: true, pose: (t) => ({ lLeg: [Math.sin(t * Math.PI * 2) * 0.3, 0, 0], rLeg: [-Math.sin(t * Math.PI * 2) * 0.3, 0, 0] }) },
      run: { dur: 0.6, loop: true, pose: (t) => ({ lLeg: [Math.sin(t * Math.PI * 2) * 0.6, 0, 0], rLeg: [-Math.sin(t * Math.PI * 2) * 0.6, 0, 0] }) },
      attack: { dur: 0.7, loop: false, pose: (t) => ({ rArm: [-1.2 * bump(t), 0, 0], cannon: [0, 0, 0.3 * bump(t)] }) },
      cast: { dur: 0.8, loop: false, pose: (t) => ({ lArm: [-0.9, 0, 0], rArm: [-0.9, 0, 0] }) },
      hit: { dur: 0.4, loop: false, pose: (t) => ({ torso: [-0.2 * (1 - t), 0, 0] }) },
      die: { dur: 1.2, loop: false, pose: (t) => ({ torso: [-Math.PI / 2 * Math.min(1, t), 0, 0] }) },
    },
  },
};

const bump = (t) => Math.sin(Math.PI * Math.min(1, t));
function legs(t, amp, armAmp) {
  const s = Math.sin(t * Math.PI * 2);
  return {
    lUpperLeg: [s * amp, 0, 0], rUpperLeg: [-s * amp, 0, 0],
    lUpperArm: [-s * armAmp, 0, 0], rUpperArm: [s * armAmp, 0, 0],
  };
}
function trot(t, amp) {
  const s = Math.sin(t * Math.PI * 2);
  return { frontL: [s * amp, 0, 0], backR: [s * amp, 0, 0], frontR: [-s * amp, 0, 0], backL: [-s * amp, 0, 0] };
}

// Builds a SkinnedMesh rig. Every vertex is bound to one bone with weight 1, so the rest pose is the geometry.
export function buildRig(type, color = 0x9fb4c7) {
  const def = RIGS[type];
  if (!def) throw new Error(`unknown rig ${type}`);
  const bones = def.bones.map((b) => { const bone = new THREE.Bone(); bone.name = b.n; return bone; });
  def.bones.forEach((b, i) => {
    const parentAt = b.p === null ? [0, 0, 0] : def.bones[b.p].at;
    bones[i].position.set(b.at[0] - parentAt[0], b.at[1] - parentAt[1], b.at[2] - parentAt[2]);
    if (b.p !== null) bones[b.p].add(bones[i]);
  });
  const geos = def.parts.map((p) => {
    const bi = def.bones.findIndex((b) => b.n === p.b);
    const at = def.bones[bi].at;
    let g;
    if (p.geo === 'box') g = new THREE.BoxGeometry(...p.size);
    else g = new THREE.CapsuleGeometry(p.r, p.len, 3, 8);
    g.translate(at[0] + p.off[0], at[1] + p.off[1], at[2] + p.off[2]);
    // Keep only the attributes every part shares, so the parts can merge.
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count;
    const skinIndex = new Uint16Array(n * 4);
    const skinWeight = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) { skinIndex[v * 4] = bi; skinWeight[v * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.1 });
  const mesh = new THREE.SkinnedMesh(merged, mat);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true); // bind inverses come from world matrices, so the hierarchy must be current
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  mesh.castShadow = false;
  return { mesh, skeleton, boneCount: bones.length, type };
}

// Generated placeholder clip, built from the rig definition. Looked up through the manifest by name.
function buildGeneratedClip(type, name) {
  const spec = RIGS[type].clips[name];
  if (!spec) return null;
  const steps = 12;
  const times = [];
  const perBone = {};
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    times.push(t * spec.dur);
    const pose = spec.pose(t) || {};
    for (const bone of Object.keys(pose)) {
      if (!perBone[bone]) perBone[bone] = [];
      perBone[bone].push(pose[bone]);
    }
  }
  const tracks = [];
  for (const [bone, samples] of Object.entries(perBone)) {
    const values = [];
    for (const [x, y, z] of samples) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
      values.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }
  return new THREE.AnimationClip(name, spec.dur, tracks);
}

// Looks up a clip for a rig by name. Placeholder slots use generated clips. Final slots load the GLB path.
export function clipSlot(type, name) {
  return manifest.slots.find((s) => s.type === 'anim' && s.rig === type && s.clip === name) || null;
}

export function getPlaceholderClip(type, name) {
  const slot = clipSlot(type, name);
  if (!slot) return null;
  if (slot.status !== 'placeholder') return null; // real clips load asynchronously, see ASSETS.md
  return buildGeneratedClip(type, name);
}

export function clipNamesFor(type) {
  return Object.keys(RIGS[type].clips).filter((n) => clipSlot(type, n));
}
