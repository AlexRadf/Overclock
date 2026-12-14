// Actor views: one per entity. Owns the rig, the animation mixer and the clip state machine.
import * as THREE from 'three';
import { buildRig, getPlaceholderClip, clipNamesFor } from './rigs.js';

export const TEAM_COLORS = { 0: 0x4aa3ff, 1: 0xff6b4a, 2: 0x5cffc0 };
export const KIND_COLORS = { mob: 0x9b6bff, boss: 0xff3b3b, dummy: 0x888888 };

const ONE_SHOT = new Set(['attack', 'cast', 'hit', 'die', 'mobility']);

export function rigTypeFor(e) {
  if (e.kind === 'boss') return 'mech';
  if (e.kind === 'mob') return e.ar === 'strider' ? 'quadruped' : 'humanoid';
  return 'humanoid';
}

export function colorFor(e) {
  if (e.kind === 'mob') return KIND_COLORS.mob;
  if (e.kind === 'boss') return KIND_COLORS.boss;
  if (e.kind === 'dummy') return KIND_COLORS.dummy;
  return TEAM_COLORS[e.tm] ?? 0xcccccc;
}

export class ActorView {
  constructor(scene, e) {
    this.id = e.id;
    this.rigType = rigTypeFor(e);
    this.root = new THREE.Group();
    this.rig = buildRig(this.rigType, colorFor(e));
    this.root.add(this.rig.mesh);
    scene.add(this.root);
    this.mixer = new THREE.AnimationMixer(this.rig.mesh);
    this.actions = {};
    for (const name of clipNamesFor(this.rigType)) {
      const clip = getPlaceholderClip(this.rigType, name);
      if (clip) this.actions[name] = this.mixer.clipAction(clip);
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
  }

  play(name, force = false) {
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
    if (e.a === 0) {
      if (!this.dead) { this.dead = true; this.play('die', true); }
    } else if (this.dead) {
      this.dead = false;
      this.play('idle', true);
    }
    const moving = Math.hypot(x - this.x, z - this.z) / Math.max(dt, 1e-3);
    this.locomotion = e.a === 0 ? 'die' : moving > 6 ? 'run' : moving > 0.4 ? 'walk' : 'idle';
    if (!this.dead && this.current !== 'die' && !(this.current && ONE_SHOT.has(this.current) && this.mixer.time < this.actions[this.current].getClip().duration)) {
      if (this.current !== this.locomotion && !(this.current && ONE_SHOT.has(this.current))) this.play(this.locomotion);
    }
    if (e.hp < this.lastHp - 0.5 && !this.dead) this.play('hit', true);
    this.lastHp = e.hp;
    this.x = x; this.z = z; this.yaw = yaw;
    this.root.position.set(x, y, z);
    this.rig.mesh.rotation.y = yaw;
    this.mixer.update(dt);
  }

  setCasting(active) {
    if (active && this.actions.cast && !this.dead) this.play('cast', true);
  }

  playOnce(name) {
    if (this.dead) return;
    if (this.actions[name]) this.play(name, true);
  }

  dispose(scene) {
    scene.remove(this.root);
    this.rig.mesh.geometry.dispose();
    this.rig.mesh.material.dispose();
  }
}
