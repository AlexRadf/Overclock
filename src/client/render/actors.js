// Actor views: one per entity. Owns the rig, the animation mixer and the clip state machine.
import { MOBS } from '../../shared/archetypes.js';
import * as THREE from 'three';
import { buildRig, getPlaceholderClip, clipNamesFor } from './rigs.js';
import { buildCharacter, characterKey, buildStatic, instance as modelInstance } from './models.js';
import { LOCO } from './modelslots.js';
import { VARIANTS, COSMETICS } from '../../shared/unlocks.js';
import { themeColor, teamColor } from '../theme.js';

// Visible loadout: the weapon (coloured by variant) and the two cosmetic slots, attached to rig bones.
// Purely visual; nothing here reads or changes a stat.
export function loadoutKey(e) {
  if (kindOf(e) !== 'player' && kindOf(e) !== 'bot') return '';
  const c = e.cos || {};
  return `${e.v || 'standard'}|${c.trim || 'trim_none'}|${c.crest || 'crest_none'}`;
}

export function buildAttachments(rig, e) {
  const group = [];
  if (kindOf(e) !== 'player' && kindOf(e) !== 'bot') return group;
  const model = rig.type === 'model';
  if (!model && rig.type !== 'humanoid') return group;
  // Where each piece hangs: the placeholder's bones, or a final character's sockets (models.js). Offsets below are
  // tuned to the placeholder bones; SHIFT moves them onto a socket (hand, top of head, chest centre).
  const bone = (n) => rig.skeleton.getBoneByName(n);
  const at = model ? rig.sockets : { weapon: bone('rLowerArm'), chest: bone('chest'), head: bone('head') };
  const SHIFT = model ? { weapon: [0, 0.3, -0.2], chest: [0, -0.12, 0], head: [0, -0.3, 0] } : { weapon: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0] };
  // Epic and legendary loot glows a little, so it reads across the arena.
  const glow = (item) => (item && (item.rarity === 'epic' || item.rarity === 'legendary') ? (item.rarity === 'legendary' ? 0.55 : 0.3) : 0);
  const add = (slot, geo, color, pos, name, emissive = 0, rot = null) => {
    if (!at[slot]) return;
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3, emissive: emissive ? color : 0, emissiveIntensity: emissive }));
    m.position.set(pos[0] + SHIFT[slot][0], pos[1] + SHIFT[slot][1], pos[2] + SHIFT[slot][2]);
    if (rot) m.rotation.set(...rot);
    m.name = name;
    at[slot].add(m);
    group.push(m);
  };
  // A final model for the piece (assets/models/weapons/<id>.glb, assets/models/cosmetics/<id>.glb) hangs at the
  // socket as authored. Returns true when it was used.
  const addModel = (slot, keys, name, item, tint = { color: item.color, accent: item.color }) => {
    if (!at[slot]) return false;
    let inst = null;
    for (const key of [].concat(keys)) if ((inst = modelInstance(key, tint))) break;
    if (!inst) return false;
    if (!model) inst.root.position.set(...{ weapon: [0, -0.35, 0], chest: [0, 0.12, 0], head: [0, 0.25, 0] }[slot]);
    if (glow(item)) for (const m of inst.materials) if (m.emissive) { m.emissive.set(item.color); m.emissiveIntensity = Math.max(m.emissiveIntensity, glow(item)); }
    inst.root.name = name;
    at[slot].add(inst.root);
    group.push(inst.root);
    return true;
  };
  const variant = VARIANTS[e.v] || VARIANTS.standard;
  // The class's weapon: a unique model for this variant, else the class weapon with its "finish" in the variant's
  // colour, else a generic variant model, else the placeholder bar.
  const weaponKeys = e.c ? [`weapons/${e.c}_${variant.id}`, `weapons/${e.c}`, `weapons/${variant.id}`] : [`weapons/${variant.id}`];
  if (!addModel('weapon', weaponKeys, `weapon:${variant.id}`, variant, { finish: variant.color, accent: variant.color })) add('weapon', new THREE.BoxGeometry(0.1, 0.12, 0.55), variant.color, [0, -0.3, 0.2], `weapon:${variant.id}`, glow(variant));
  const c = e.cos || {};
  const trim = COSMETICS[c.trim] || COSMETICS.trim_none;
  if (model) recolourTrim(rig, trim, glow(trim));
  if (!addModel('chest', `cosmetics/${trim.id}`, `trim:${trim.id}`, trim) && !model) add('chest', new THREE.BoxGeometry(0.54, 0.08, 0.34), trim.color, [0, 0.12, 0], `trim:${trim.id}`, glow(trim));
  const crest = COSMETICS[c.crest] || COSMETICS.crest_none;
  const cn = `crest:${crest.id}`, g = glow(crest);
  if (crest.id !== 'crest_none' && addModel('head', `cosmetics/${crest.id}`, cn, crest)) return group;
  if (crest.shape === 'fin') add('head', new THREE.BoxGeometry(0.05, 0.22, 0.34), crest.color, [0, 0.36, 0], cn);
  if (crest.shape === 'antenna') add('head', new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), crest.color, [0.1, 0.45, 0], cn);
  if (crest.shape === 'horns') {
    for (const sx of [-1, 1]) add('head', new THREE.ConeGeometry(0.05, 0.26, 8), crest.color, [sx * 0.15, 0.3, 0.02], cn, g, [0, 0, -sx * 0.5]);
  }
  if (crest.shape === 'halo') add('head', new THREE.TorusGeometry(0.2, 0.025, 8, 24), crest.color, [0, 0.52, 0], cn, Math.max(g, 0.5), [Math.PI / 2, 0, 0]);
  if (crest.shape === 'mohawk') {
    for (let i = 0; i < 4; i++) add('head', new THREE.ConeGeometry(0.04, 0.16 + (i === 1 || i === 2 ? 0.05 : 0), 6), crest.color, [0, 0.32, 0.15 - i * 0.1], cn, g);
  }
  if (crest.shape === 'crown') {
    add('head', new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16, 1, true), crest.color, [0, 0.33, 0], cn, g);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add('head', new THREE.ConeGeometry(0.035, 0.1, 6), crest.color, [Math.cos(a) * 0.17, 0.41, Math.sin(a) * 0.17], cn, g); }
  }
  return group;
}

// A final character's armour trim is its materials named "trim...": the equipped trim recolours them, and no
// trim puts back the colour the file was authored with.
function recolourTrim(rig, trim, glowK) {
  for (const m of rig.materials) {
    if (!(m.name || '').toLowerCase().startsWith('trim')) continue;
    if (!m.userData.authored) m.userData.authored = { color: m.color.clone(), emissive: m.emissive ? m.emissive.clone() : null, k: m.emissiveIntensity };
    const a = m.userData.authored;
    if (trim.id === 'trim_none') { m.color.copy(a.color); if (a.emissive) { m.emissive.copy(a.emissive); m.emissiveIntensity = a.k; } continue; }
    m.color.set(trim.color);
    if (m.emissive) { if (glowK) { m.emissive.set(trim.color); m.emissiveIntensity = glowK; } else if (a.emissive) { m.emissive.copy(a.emissive); m.emissiveIntensity = a.k; } }
  }
}

function disposeObject(o) {
  o.parent && o.parent.remove(o);
  if (o.isMesh && !o.name.startsWith('model:')) { o.geometry.dispose(); o.material.dispose(); return; }
  // A model's geometry is shared with its other copies; only its own materials go.
  o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) m.dispose(); });
}


// Snapshot entities carry their kind as `k` (see World.describeEntity).
const kindOf = (e) => e.k;

const ONE_SHOT = new Set(['attack', 'cast', 'hit', 'die', 'mobility']);

export function rigTypeFor(e) {
  if (kindOf(e) === 'boss') return 'mech';
  if (kindOf(e) === 'mob') return MOBS[e.ar] && MOBS[e.ar].kind === 'quadruped' ? 'quadruped' : 'humanoid';
  return 'humanoid';
}

export function colorFor(e) {
  if (kindOf(e) === 'mob') return themeColor('scene-mob');
  if (kindOf(e) === 'boss') return themeColor('scene-boss');
  if (kindOf(e) === 'dummy') return themeColor('scene-dummy');
  return teamColor(e.tm) ?? themeColor('scene-neutral');
}

export class ActorView {
  constructor(scene, e) {
    this.id = e.id;
    this.rigType = rigTypeFor(e);
    this.root = new THREE.Group();
    // A final character file (assets/characters/, see models.js) replaces the placeholder rig when it exists.
    const key = characterKey(e);
    const model = key ? buildCharacter(key, colorFor(e)) : null;
    this.rig = model || buildRig(this.rigType, colorFor(e));
    this.isModel = !!model;
    this.charKey = key; // a class swap changes it, and the game rebuilds the actor
    this.root.add(this.rig.mesh);
    scene.add(this.root);
    this.mixer = new THREE.AnimationMixer(this.rig.mesh);
    this.actions = {};
    if (model) {
      for (const [name, clip] of Object.entries(model.clips)) this.actions[name] = this.mixer.clipAction(clip);
    } else {
      for (const name of clipNamesFor(this.rigType)) {
        const clip = getPlaceholderClip(this.rigType, name);
        if (clip) this.actions[name] = this.mixer.clipAction(clip);
      }
    }
    for (const name of ONE_SHOT) {
      if (this.actions[name]) { this.actions[name].setLoop(THREE.LoopOnce, 1); this.actions[name].clampWhenFinished = name === 'die'; }
    }
    this.current = null;
    this.locomotion = 'idle';
    this.mixer.addEventListener('finished', (ev) => {
      if (ev.action && ev.action !== this.current) return;
      if (this.current && ONE_SHOT.has(this.current) && this.current !== 'die') this.play(this.locomotion, true);
    });
    this.x = e.x; this.z = e.z; this.yaw = e.yaw;
    this.root.position.set(e.x, e.y, e.z);
    this.rig.mesh.rotation.y = e.yaw;
    this.dead = false;
    this.play('idle', true);
    this.lastHp = e.hp;
    this.hitFlash = 0;
    this.frozen = 0;
    this.flashMats = (model ? model.materials : [this.rig.mesh.material]).filter((m) => m.emissive);
    this.baseEmissive = this.flashMats.map((m) => m.emissive.clone());
    this.flashColor = new THREE.Color(themeColor('fx-flash'));
    this.loadout = loadoutKey(e);
    this.attachments = buildAttachments(this.rig, e);
    // Lane minions are small troopers, so contractors stand out among a wave.
    if (kindOf(e) === 'minion' && !model) this.root.scale.setScalar(e.ar === 'spotter' ? 0.6 : 0.68);
  }

  // Rebuilds weapon and cosmetic attachments when the loadout changes (for example a class swap on respawn).
  refreshLoadout(e) {
    const key = loadoutKey(e);
    if (key === this.loadout) return;
    this.disposeAttachments();
    this.loadout = key;
    this.attachments = buildAttachments(this.rig, e);
  }

  disposeAttachments() {
    for (const m of this.attachments || []) disposeObject(m);
    this.attachments = [];
  }

  play(name, force = false) {
    // A final character may leave out a clip: run falls back to walk, mobility and cast to attack.
    if (!this.actions[name]) name = { run: 'walk', walk: 'idle', mobility: 'attack', cast: 'attack' }[name] || name;
    const action = this.actions[name];
    if (!action) return;
    if (name === this.current && !force) return;
    if (this.current && this.actions[this.current] && this.current !== name) {
      this.actions[this.current].fadeOut(0.15);
    }
    action.reset().fadeIn(0.15).play();
    this.current = name;
  }

  // Call once per frame with the latest server state and the interpolated transform.
  sync(e, x, z, y, yaw, dt) {
    this.refreshLoadout(e);
    if (e.a === 0) {
      if (!this.dead) { this.dead = true; this.play('die', true); }
    } else if (this.dead) {
      this.dead = false;
      this.play('idle', true);
    }
    const moving = Math.hypot(x - this.x, z - this.z) / Math.max(dt, 1e-3);
    // Final characters: walk is authored at 3 m/s and run at 6 m/s (ART_BRIEFS.md); the game switches at 4.5 m/s
    // and speeds the cycle up or down to the actual speed, so feet do not slide.
    const runAt = this.isModel ? LOCO.switchAt : 6;
    this.locomotion = e.a === 0 ? 'die' : moving > runAt ? 'run' : moving > 0.4 ? 'walk' : 'idle';
    if (this.isModel) {
      this.speedAvg = (this.speedAvg ?? moving) * 0.8 + moving * 0.2;
      for (const n of ['walk', 'run']) {
        const a = this.actions[n];
        if (a) a.timeScale = Math.max(0.6, Math.min(1.6, this.speedAvg / LOCO[n]));
      }
    }
    if (!this.dead && this.current !== 'die' && !(this.current && ONE_SHOT.has(this.current) && this.mixer.time < this.actions[this.current].getClip().duration)) {
      if (this.current !== this.locomotion && !(this.current && ONE_SHOT.has(this.current))) this.play(this.locomotion);
    }
    if (e.hp < this.lastHp - 0.5 && !this.dead) this.play('hit', true);
    this.lastHp = e.hp;
    this.x = x; this.z = z; this.yaw = yaw;
    this.root.position.set(x, y, z);
    this.rig.mesh.rotation.y = yaw;
    // Hit-pause: the pose holds for a few frames on a heavy blow.
    if (this.frozen > 0) this.frozen -= dt; else this.mixer.update(dt);
    // Hit flash: the body flares white and fades.
    if (this.flashMats.length && (this.hitFlash > 0 || this.flashing)) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 7);
      this.flashMats.forEach((m, i) => m.emissive.copy(this.baseEmissive[i]).lerp(this.flashColor, this.hitFlash));
      this.flashing = this.hitFlash > 0;
    }
  }

  // A hit landed on this actor (k 0-1: how hard it flashes).
  flash(k) { if (!this.dead) this.hitFlash = Math.max(this.hitFlash, k); }

  // Holds the current pose for a moment (hit-pause).
  freeze(seconds) { this.frozen = Math.max(this.frozen, seconds); }

  // A melee blow landed: swing, unless a longer cast animation is already playing.
  swing() { if (!this.dead && this.current !== 'cast') this.playOnce('attack'); }

  setCasting(active) {
    if (active && this.actions.cast && !this.dead) this.play('cast', true);
  }

  playOnce(name) {
    if (this.dead) return;
    if (this.actions[name]) this.play(name, true);
  }

  dispose(scene) {
    scene.remove(this.root);
    this.disposeAttachments();
    this.mixer.stopAllAction();
    if (this.isModel) { for (const m of this.rig.materials) m.dispose(); return; }
    this.rig.mesh.geometry.dispose();
    this.rig.mesh.material.dispose();
  }
}

// Smoke-test hook: builds one actor per rig and plays every clip by name (resolved through the manifest).
// Returns { rig: { clip: true if the clip ran and advanced } }.
export function exerciseClips() {
  const scene = new THREE.Scene();
  const out = {};
  const samples = {
    humanoid: { k: 'player', tm: 0 },
    quadruped: { k: 'mob', ar: 'strider' },
    mech: { k: 'boss' },
  };
  for (const [type, s] of Object.entries(samples)) {
    const view = new ActorView(scene, { id: `clip-${type}`, x: 0, z: 0, y: 0, yaw: 0, hp: 1, ...s });
    out[type] = {};
    for (const name of clipNamesFor(type)) {
      view.play(name, true);
      view.mixer.update(0.1);
      const action = view.actions[name];
      out[type][name] = !!action && action.time > 0;
    }
    view.dispose(scene);
  }
  return out;
}

// Lane structures (Conquest turrets and cores): a static placeholder in the team's colour, no rig. The same
// interface as ActorView so the game loop treats them alike. A fallen structure sinks into rubble.
export class StructureView {
  constructor(scene, e) {
    this.id = e.id;
    this.rigType = 'structure';
    this.root = new THREE.Group();
    const color = teamColor(e.tm) ?? themeColor('scene-neutral');
    const core = e.k === 'core';
    // A final model (assets/models/lanes/turret.glb or core.glb) replaces the placeholder when it exists.
    const model = buildStatic(`lanes/${e.k}`, color);
    if (model) {
      this.root.add(model.root);
      this.model = model;
      this.head = model.head || null;
      this.rig = { mesh: model.root, type: 'structure' };
      this.mats = model.materials.filter((m) => m.emissive);
    } else {
      const body = core ? new THREE.CylinderGeometry(1.6, 2.2, 3.2, 8) : new THREE.CylinderGeometry(0.9, 1.3, 3.6, 6);
      const mesh = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.4, emissive: color, emissiveIntensity: 0.12 }));
      mesh.position.y = core ? 1.6 : 1.8;
      mesh.name = `structure:${e.k}`;
      this.root.add(mesh);
      // The turret's head turns to its target; the core's crystal turns slowly.
      const headGeo = core ? new THREE.OctahedronGeometry(1.1) : new THREE.BoxGeometry(1.1, 0.7, 1.6);
      this.head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: core ? 0.6 : 0.3 }));
      this.head.position.y = core ? 4.4 : 4;
      this.root.add(this.head);
      this.rig = { mesh, type: 'structure' };
      this.mats = [mesh.material];
    }
    this.root.position.set(e.x, 0, e.z);
    scene.add(this.root);
    this.x = e.x; this.z = e.z; this.yaw = e.yaw || 0;
    this.core = core;
    this.dead = false;
    this.hitFlash = 0;
    this.baseEmissive = this.mats.map((m) => m.emissive.clone());
    this.baseK = this.mats.map((m) => m.emissiveIntensity);
    this.flashColor = new THREE.Color(themeColor('fx-flash'));
    this.shieldColor = new THREE.Color(themeColor('scene-core-shield'));
  }

  refreshLoadout() {}

  sync(e, x, z, y, yaw, dt) {
    if (!e.a && !this.dead) {
      this.dead = true;
      // A model shows its "destroyed" node in place of "intact" when it has them; otherwise it sinks into rubble.
      if (this.model && this.model.destroyed && this.model.intact) { this.model.intact.visible = false; this.model.destroyed.visible = true; }
      else {
        if (this.head) this.head.visible = false;
        this.rig.mesh.scale.set(1.2, 0.25, 1.2);
        this.rig.mesh.position.y = this.model ? 0 : 0.4;
      }
    }
    if (this.model && !this.dead && this.model.destroyed && this.model.intact) { this.model.intact.visible = true; this.model.destroyed.visible = false; }
    if (this.head) {
      if (this.core) this.head.rotation.y += dt * 0.6;
      else if (!this.dead) this.head.rotation.y = yaw;
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt * 7);
    // An invulnerable core glows with its shield colour.
    this.mats.forEach((m, i) => {
      const base = e.iv ? this.shieldColor : this.baseEmissive[i];
      m.emissive.copy(base).lerp(this.flashColor, this.hitFlash);
      if (!this.model) m.emissiveIntensity = e.iv ? 0.45 : 0.12;
      else m.emissiveIntensity = e.iv ? Math.max(0.45, this.baseK[i]) : this.baseK[i];
    });
  }

  flash(k) { if (!this.dead) this.hitFlash = Math.max(this.hitFlash, k * 0.6); }
  freeze() {}
  swing() {}
  setCasting() {}
  playOnce() {}

  dispose(scene) {
    scene.remove(this.root);
    if (this.model) { for (const m of this.model.materials) m.dispose(); return; }
    for (const o of [this.rig.mesh, this.head]) { o.geometry.dispose(); o.material.dispose(); }
  }
}
