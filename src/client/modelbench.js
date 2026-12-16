// Model test bench (models.html): every model the game can use, the placeholder or the delivered .glb on a 1 m
// grid next to a 1.8 m person, in team colours, with its clips and a list of checks from ART_BRIEFS.md.
import './theme.css';
import './bench.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { modelSlots } from './render/modelslots.js';
import { preloadModels, modelKeys, hasModel, instance, buildCharacter, buildStatic, kit, modelErrors } from './render/models.js';
import { buildRig } from './render/rigs.js';
import { themeColor, teamColor } from './theme.js';
import * as KIT from './benchkit.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slots = modelSlots();
const report = await preloadModels();
const present = new Set(modelKeys());

// ---------- Scene ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(themeColor('scene-bg'));
scene.add(new THREE.HemisphereLight(themeColor('scene-sky'), themeColor('scene-ground-light'), 1.0));
const sun = new THREE.DirectionalLight(themeColor('scene-sun'), 1.1);
sun.position.set(6, 10, 8);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 2000);
const controls = new OrbitControls(camera, canvas);
const grid = new THREE.GridHelper(40, 40, themeColor('scene-ring'), themeColor('scene-wall'));
scene.add(grid);
// The 1.8 m person, a ghost beside the model.
const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.3, 4, 12), new THREE.MeshStandardMaterial({ color: themeColor('scene-neutral'), transparent: true, opacity: 0.35 }));
ghost.position.y = 0.9;
scene.add(ghost);
// The front: an arrow along +Z.
const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.02, 0), 1.5, themeColor('accent'), 0.3, 0.2);
scene.add(arrow);

let current = null; // { slot, root, mixer, actions }
let team = 0;
const clock = new THREE.Clock();

function resize() {
  const r = canvas.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / Math.max(1, r.height);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// Kit pieces shown through the game's own wrapper (stretched to the default size, centred as the game places them).
const WRAPPED = new Set(['wall_straight', 'pillar', 'dungeon_gate', 'terminal', 'arena_ring', 'control_point', 'flag_base', 'spawn_pad', 'portal', 'sign_panel', 'jumbotron', 'robot_arm']);
const colorFor = (slot) => (team === 'n' ? themeColor(slot.group === 'Bosses' ? 'scene-boss' : slot.group === 'Monsters' ? 'scene-mob' : 'scene-neutral') : teamColor(team));

// The placeholder the game would draw for a slot, when there is no file.
function placeholder(slot) {
  const color = colorFor(slot);
  if (slot.kind === 'character') {
    const type = slot.group === 'Bosses' ? 'mech' : /strider|drone|hound/.test(slot.key) ? 'quadruped' : 'humanoid';
    return buildRig(type, color).mesh;
  }
  const id = slot.key.replace(/^kit\//, '');
  if (slot.key.startsWith('kit/biome_prop/')) return KIT.biome_prop(THREE, { kind: id.split('/')[1], color, color2: themeColor('scene-wall'), accent: themeColor('accent') });
  if (KIT[id]) { const g = KIT[id](THREE, { color, accent: themeColor('accent') }); if (['wall_straight', 'pillar', 'dungeon_gate', 'terminal'].includes(id)) g.position.y = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).y / 2; return g; }
  return null;
}

function show(slot) {
  if (current) { scene.remove(current.holder); current.mixer && current.mixer.stopAllAction(); }
  const holder = new THREE.Group();
  let root = null, clips = [], mixer = null, info = null;
  const file = hasModel(slot.key);
  if (file) {
    if (slot.kind === 'character') { info = buildCharacter(slot.key, colorFor(slot)); root = info.mesh; clips = Object.values(info.clips); }
    else if (slot.kind === 'static') { info = buildStatic(slot.key, colorFor(slot)); root = info.root; }
    else if (WRAPPED.has(slot.key.slice(4))) {
      // Through the game's own kit wrapper, at the piece's default size.
      root = kit(slot.key.slice(4), KIT[slot.key.slice(4)])(THREE, { color: colorFor(slot), accent: themeColor('accent') });
      if (slot.pivot === 'bottom centre') root.position.y = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y / 2;
    } else {
      const inst = instance(slot.key, { color: colorFor(slot), accent: themeColor('accent'), finish: themeColor('rarity-legendary'), color2: themeColor('scene-wall') });
      root = inst.root; clips = inst.animations;
    }
  } else {
    root = placeholder(slot);
  }
  if (root) holder.add(root);
  scene.add(holder);
  if (clips.length) {
    mixer = new THREE.AnimationMixer(root);
  }
  current = { slot, holder, root, mixer, clips };
  $('title').textContent = `${slot.title} - ${file ? slot.file : `${slot.file} (missing: ${root ? 'placeholder shown' : 'no placeholder'})`}`;
  $('clips').innerHTML = clips.length ? `Clips: ${clips.map((c) => `<button data-clip="${esc(c.name)}">${esc(c.name)} ${c.duration.toFixed(2)}s</button>`).join('')}` : '';
  if (clips.length) playClip(clips.find((c) => c.name.toLowerCase() === 'idle') ? 'idle' : clips[0].name);
  frame(holder, slot);
  $('checks').innerHTML = checks(slot, root, info, clips, file);
  for (const el of document.querySelectorAll('[data-key]')) el.classList.toggle('on', el.dataset.key === slot.key);
  location.hash = slot.key;
}

function playClip(name) {
  if (!current || !current.mixer) return;
  current.mixer.stopAllAction();
  const clip = current.clips.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (clip) current.mixer.clipAction(clip).play();
  for (const b of document.querySelectorAll('[data-clip]')) b.classList.toggle('on', b.dataset.clip.toLowerCase() === name.toLowerCase());
}

function frame(holder, slot) {
  const box = new THREE.Box3().setFromObject(holder);
  const size = box.isEmpty() ? new THREE.Vector3(2, 2, 2) : box.getSize(new THREE.Vector3());
  const r = Math.max(3.5, size.length() * 1.5);
  ghost.position.x = -(Math.max(size.x, 0.6) / 2 + 0.6);
  controls.target.set(0, Math.min(size.y / 2, 30), 0);
  camera.position.set(r * 0.9, r * 0.55 + size.y * 0.3, r * 1.1);
  camera.far = Math.max(200, r * 10);
  camera.updateProjectionMatrix();
  grid.scale.setScalar(Math.max(1, Math.ceil(r / 20)));
}

const budget = (tris) => { const m = /([\d.]+)k?\s*(?:\(|$|;)/.exec(String(tris).replace(/^.*-/, '').replace('under ', '')); if (!m) return null; return Number(m[1]) * (/k/.test(String(tris).replace(/^.*-/, '')) ? 1000 : 1); };

function checks(slot, root, info, clips, file) {
  const out = [];
  const ok = (t) => out.push(`<li class="ok">${t}</li>`), warn = (t) => out.push(`<li class="warn">${t}</li>`), bad = (t) => out.push(`<li class="bad">${t}</li>`), note = (t) => out.push(`<li class="muted">${t}</li>`);
  if (!file) {
    note(`No file yet. Save it as <code>${esc(slot.file)}</code>${slot.optional ? ' (optional)' : ''}.`);
    if (modelErrors()[slot.key]) bad(`The file is there but failed to load: ${esc(modelErrors()[slot.key])}`);
    return `<h3>Checks</h3><ul>${out.join('')}</ul>${brief(slot)}`;
  }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  let tris = 0; const mats = new Set();
  root.traverse((o) => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; for (const m of [].concat(o.material)) mats.add(m.name || '(unnamed)'); } });
  if (slot.height) {
    const off = size.y / slot.height - 1;
    (Math.abs(off) <= 0.15 ? ok : warn)(`Height ${size.y.toFixed(2)} m (aim ${slot.height} m)`);
  } else note(`Size ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m (aim: ${esc(slot.size || 'see brief')})`);
  if ((slot.kind === 'character' || slot.pivot === 'bottom centre') && !WRAPPED.has(slot.key.slice(4))) {
    const minY = box.min.y;
    (Math.abs(minY) < 0.05 ? ok : bad)(`Lowest point y = ${minY.toFixed(2)} (should be 0: standing on the floor)`);
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    (Math.hypot(cx, cz) < Math.max(0.25, size.x * 0.25) ? ok : warn)(`Centre at x ${cx.toFixed(2)}, z ${cz.toFixed(2)} (should be near 0)`);
  }
  const max = budget(slot.tris);
  (max === null || tris <= max ? ok : warn)(`${Math.round(tris).toLocaleString()} triangles (budget ${esc(slot.tris)})`);
  const names = [...mats];
  const tinted = names.filter((n) => /^(team|trim|accent|finish|prop)/i.test(n));
  (tinted.length || slot.group === 'Concourse' ? ok : warn)(`Materials: ${names.map(esc).join(', ')}${tinted.length ? '' : ' (none named team..., accent..., so nothing takes the team colour)'}`);
  if (slot.sockets) for (const s of slot.sockets) (root.getObjectByName(s) ? ok : bad)(`Socket <code>${s}</code> ${root.getObjectByName(s) ? 'found' : 'missing'}`);
  if (slot.kind === 'character') {
    let skinned = false; root.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
    (skinned ? ok : bad)(skinned ? 'Skinned mesh found' : 'No skinned mesh: the character cannot animate');
  }
  for (const n of slot.nodes || []) {
    const names2 = n.split(/[ (,;]/)[0] === 'intact' ? [] : [n.split(/[ (,;]/)[0]];
    for (const nn of names2) (root.getObjectByName(nn) ? ok : bad)(`Node <code>${esc(nn)}</code> ${root.getObjectByName(nn) ? 'found' : 'missing'}`);
  }
  if (slot.clips) {
    const have = new Set(clips.map((c) => c.name.toLowerCase()));
    for (const c of slot.clips) (have.has(c) ? ok : (['run', 'cast', 'mobility'].includes(c) ? warn : bad))(`Clip <code>${c}</code> ${have.has(c) ? 'found' : 'missing'}${have.has(c) ? '' : c === 'run' ? ' (walk plays instead)' : ['cast', 'mobility'].includes(c) ? ' (attack plays instead)' : ''}`);
    for (const c of slot.optionalClips || []) if (have.has(c)) ok(`Optional clip <code>${c}</code> found`);
    const extra = [...have].filter((c) => !slot.clips.includes(c) && !(slot.optionalClips || []).includes(c));
    if (extra.length) note(`Clips the game does not use: ${extra.map(esc).join(', ')}`);
  }
  note('Front: the model should face along the orange arrow (+Z).');
  return `<h3>Checks</h3><ul>${out.join('')}</ul>${brief(slot)}`;
}

function brief(slot) {
  return `<h3>Brief</h3><p>${esc(slot.design)}</p><p class="muted">Used in: ${esc(slot.usedIn)}</p>`;
}

// ---------- List ----------
function renderList() {
  const groups = [];
  for (const s of slots) { let g = groups.find((x) => x.name === s.group); if (!g) groups.push((g = { name: s.group, items: [] })); g.items.push(s); }
  const done = slots.filter((s) => present.has(s.key)).length;
  $('list').innerHTML = `<div class="muted">${done} of ${slots.filter((s) => !s.optional).length} files delivered${report.failed && Object.keys(report.failed).length ? `, <span class="bad">${Object.keys(report.failed).length} failed to load</span>` : ''}</div>`
    + groups.map((g) => `<h2>${esc(g.name)}</h2>${g.items.map((s) => `<div class="mb-item" data-key="${esc(s.key)}"><i class="${present.has(s.key) ? (modelErrors()[s.key] ? 'bad' : 'ok') : s.optional ? 'muted' : 'warn'}">&#9679;</i> ${esc(s.title)}</div>`).join('')}`).join('');
}

document.addEventListener('click', (e) => {
  const item = e.target.closest('[data-key]');
  if (item) show(slots.find((s) => s.key === item.dataset.key));
  if (e.target.dataset.clip) playClip(e.target.dataset.clip);
  if (e.target.dataset.team) { team = e.target.dataset.team === 'n' ? 'n' : Number(e.target.dataset.team); if (current) show(current.slot); }
});

renderList();
resize();
show(slots.find((s) => s.key === decodeURIComponent(location.hash.slice(1))) || slots.find((s) => present.has(s.key)) || slots[0]);
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (current && current.mixer) current.mixer.update(dt);
  controls.update();
  renderer.render(scene, camera);
});
window.__bench = { slots, present: [...present], show, report };
