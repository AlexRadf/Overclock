// Combat feedback: what makes a hit feel like a hit. Floating damage and heal numbers, a white flash and a
// short hit-pause on the actors involved, impact sparks, tracers for ranged hits, shockwaves when an area
// ability or a boss attack lands, and camera shake. Everything here is visual and client-side: it reads the
// server's events and never changes a fight.
import * as THREE from 'three';
import { CLASSES } from '../../shared/classes.js';
import { themeColor } from '../theme.js';

// Abilities that hit an area: they get a shockwave, not a tracer to every target.
export const AREA = new Set(Object.values(CLASSES).flatMap((c) => Object.values(c.abilities)).filter((a) => a.kind === 'aoe' || a.kind === 'ground').map((a) => a.id));
const RANGED_AT = 4.5; // metres between attacker and target from which a hit draws a tracer

// How a hit or heal is shown as a floating number, or null when it is not worth one.
// me is the player's id; focus the contractor a spectator follows (their numbers show as if they were yours).
export function describeNumber(ev, me, focus = null) {
  const isMe = (id) => id !== null && id !== undefined && (id === me || id === focus);
  if (ev.type === 'hit') {
    const dealt = isMe(ev.src), taken = isMe(ev.dst);
    if (!dealt && !taken) return null;
    const amt = Math.round(ev.amount || 0);
    if (amt <= 0) return ev.absorbed > 0 ? { text: `(${Math.round(ev.absorbed)})`, cls: 'absorb', scale: 0.8, at: ev.dst } : null;
    if (taken && !dealt) return { text: `-${amt}`, cls: 'taken', scale: Math.min(1.4, 0.85 + amt / 500), at: ev.dst };
    const scale = Math.min(1.9, (ev.crit ? 1.35 : 1) * (0.85 + amt / 400));
    return { text: ev.crit ? `${amt}!` : `${amt}`, cls: ev.crit ? 'crit' : 'dmg', scale, at: ev.dst };
  }
  if (ev.type === 'miss') return isMe(ev.src) ? { text: 'Miss', cls: 'miss', scale: 0.9, at: ev.dst } : null;
  if (ev.type === 'heal') {
    if (!isMe(ev.src) && !isMe(ev.dst)) return null;
    const amt = Math.round(ev.amount || 0);
    return amt > 0 ? { text: `+${amt}`, cls: 'heal', scale: Math.min(1.5, 0.85 + amt / 500), at: ev.dst } : null;
  }
  return null;
}

// Camera shake (trauma, 0-1) an event adds for the player.
export function shakeFor(ev, me) {
  if (!me) return 0;
  if (ev.type === 'hit') {
    // Chip damage barely moves the camera; a big blow kicks it. Dealing damage only shakes on heavy hits and crits.
    if (ev.dst === me && ev.amount > 0) return Math.min(0.55, Math.max(0, ev.amount - 40) / 380);
    if (ev.src === me && (ev.crit || ev.amount >= 120)) return Math.min(0.3, ev.amount / 900 + (ev.crit ? 0.12 : 0));
  }
  if (ev.type === 'kill' && (ev.killer === me || ev.victim === me)) return 0.35;
  return 0;
}

// Hit-pause: the attacker and target freeze for a few frames on a heavy blow from the player.
export function hitstopFor(ev, me, dist) {
  if (ev.type !== 'hit' || ev.src !== me || !(ev.amount > 0)) return 0;
  const melee = dist < RANGED_AT;
  if (!melee && !ev.crit) return 0;
  return Math.min(0.12, 0.045 + ev.amount / 3000 + (ev.crit ? 0.03 : 0));
}

const SPARKS = 500;

export class CombatFx {
  // posOf(id) -> {x, y, z} (chest height) or null; layer: a DOM element for the numbers.
  constructor(scene, camera, layer, posOf) {
    this.scene = scene;
    this.camera = camera;
    this.layer = layer;
    this.posOf = posOf;
    this.trauma = 0;
    this.stats = { numbers: 0, sparks: 0, tracers: 0, shocks: 0, shakes: 0, hitstops: 0 };
    this.numbers = [];
    this.v = new THREE.Vector3();
    // Sparks: one additive point cloud, recycled.
    const geo = new THREE.BufferGeometry();
    this.sp = { pos: new Float32Array(SPARKS * 3), col: new Float32Array(SPARKS * 3), vel: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS), next: 0 };
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sp.col, 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.tracers = [];
    this.shocks = [];
    this.tracerGeo = new THREE.BoxGeometry(1, 1, 1);
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 48);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.c = new THREE.Color();
  }

  // Reacts to one server event. views: id -> ActorView (for flash and hit-pause). focus: followed contractor.
  onEvent(ev, me, focus, views) {
    const subject = me || focus;
    const opt = this.settings || {};
    const n = opt.numbers === false ? null : describeNumber(ev, me, focus);
    if (n) this.number(n);
    if (ev.type === 'hit' && ev.amount > 0) {
      const a = this.posOf(ev.src), b = this.posOf(ev.dst);
      const dist = a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 0;
      const dv = views.get(ev.dst);
      if (dv) dv.flash(ev.crit ? 1 : 0.7);
      const stop = opt.hitpause === false ? 0 : hitstopFor(ev, subject, dist);
      if (stop > 0) { this.stats.hitstops++; if (dv) dv.freeze(stop); const sv = views.get(ev.src); if (sv) sv.freeze(stop); }
      if (b) {
        const melee = dist < RANGED_AT;
        const color = themeColor(ev.crit ? 'fx-crit' : melee ? 'fx-melee' : 'fx-energy');
        this.burst(b, color, Math.min(18, 5 + Math.round(ev.amount / 16)) * (ev.crit ? 1.6 : 1), melee ? 5 : 3.5);
        if (!melee && a && !AREA.has(ev.weapon)) this.tracer(a, b, color);
      }
      const sv = views.get(ev.src);
      if (sv && dist < RANGED_AT && !AREA.has(ev.weapon)) sv.swing();
    }
    if (ev.type === 'heal' && ev.amount > 0) {
      const b = this.posOf(ev.dst);
      if (b) this.burst(b, themeColor('fx-heal'), 8, 1.5, 2.5);
      const a = this.posOf(ev.src);
      if (a && b && ev.src !== ev.dst && Math.hypot(a.x - b.x, a.z - b.z) > RANGED_AT) this.tracer(a, b, themeColor('fx-heal'));
    }
    this.shake(shakeFor(ev, subject));
  }

  // A shockwave on the floor: an area ability or a boss attack landing. near: the player is inside it.
  shockwave(x, z, r, color, near = false) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 0.08, z); // above the telegraphs
    m.scale.setScalar(0.3);
    this.scene.add(m);
    this.shocks.push({ m, r: Math.max(1, r), t: 0, life: 0.38 });
    this.burst({ x, y: 0.3, z }, color, Math.min(40, 8 + r * 3), 2 + r * 0.6, 3);
    this.stats.shocks++;
    if (near) this.shake(Math.min(0.55, 0.15 + r * 0.04));
  }

  // A loot drop: a tall column of light where the boss fell, in the best item's rarity colour, fading over 4 s.
  beam(x, z, color) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 7, z);
    this.scene.add(m);
    this.tracers.push({ m, t: 0, life: 4, own: true, peak: 0.45 });
    this.burst({ x, y: 0.4, z }, color, 40, 3, 9);
    this.stats.beams = (this.stats.beams || 0) + 1;
  }

  shake(amount) {
    const k = this.settings && typeof this.settings.shake === 'number' ? this.settings.shake : 1;
    if (!(amount * k > 0)) return;
    this.trauma = Math.min(1, this.trauma + amount * k);
    this.stats.shakes++;
  }

  number(n) {
    const p = this.posOf(n.at);
    if (!p || !this.layer) return;
    let el = this.numbers.find((o) => o.t >= o.life);
    if (!el) {
      if (this.numbers.length >= 48) return;
      const d = document.createElement('div');
      this.layer.appendChild(d);
      el = { el: d };
      this.numbers.push(el);
    }
    el.el.className = `fx-num ${n.cls}`;
    el.el.textContent = n.text;
    el.x = p.x + (Math.random() - 0.5) * 0.8; el.y = p.y + 0.6; el.z = p.z + (Math.random() - 0.5) * 0.8;
    el.scale = n.scale; el.t = 0; el.life = n.cls === 'crit' ? 1.1 : 0.85;
    el.drift = (Math.random() - 0.5) * 30;
    this.stats.numbers++;
  }

  burst(p, color, count, speed, up = 4) {
    const s = this.sp;
    this.c.setHex(color);
    for (let k = 0; k < count; k++) {
      const i = s.next; s.next = (s.next + 1) % SPARKS;
      s.pos[i * 3] = p.x; s.pos[i * 3 + 1] = p.y; s.pos[i * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      s.vel[i * 3] = Math.cos(a) * v; s.vel[i * 3 + 1] = up * (0.3 + Math.random()); s.vel[i * 3 + 2] = Math.sin(a) * v;
      s.col[i * 3] = this.c.r; s.col[i * 3 + 1] = this.c.g; s.col[i * 3 + 2] = this.c.b;
      s.life[i] = 0.25 + Math.random() * 0.3;
    }
    this.stats.sparks += count;
  }

  tracer(a, b, color) {
    const m = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.lookAt(b.x, b.y, b.z);
    m.scale.set(0.07, 0.07, len);
    this.scene.add(m);
    this.tracers.push({ m, t: 0, life: 0.13 });
    this.stats.tracers++;
  }

  // Camera offset from shake: trauma squared, so small knocks stay subtle and big ones kick.
  shakeOffset(t) {
    const k = this.trauma * this.trauma * 0.4;
    return { x: Math.sin(t * 47.3) * k, y: Math.sin(t * 59.1 + 1.3) * k * 0.7, z: Math.sin(t * 41.7 + 2.1) * k };
  }

  update(dt, t) {
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    const s = this.sp;
    for (let i = 0; i < SPARKS; i++) {
      if (s.life[i] <= 0) { s.pos[i * 3 + 1] = -100; continue; }
      s.life[i] -= dt;
      s.vel[i * 3 + 1] -= 14 * dt;
      s.pos[i * 3] += s.vel[i * 3] * dt; s.pos[i * 3 + 1] = Math.max(0.05, s.pos[i * 3 + 1] + s.vel[i * 3 + 1] * dt); s.pos[i * 3 + 2] += s.vel[i * 3 + 2] * dt;
      if (s.life[i] <= 0) s.pos[i * 3 + 1] = -100;
    }
    this.sparks.geometry.getAttribute('position').needsUpdate = true;
    this.sparks.geometry.getAttribute('color').needsUpdate = true;
    for (const list of [this.tracers, this.shocks]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        o.t += dt;
        const k = o.t / o.life;
        if (k >= 1) { this.scene.remove(o.m); o.m.material.dispose(); if (o.own) o.m.geometry.dispose(); list.splice(i, 1); continue; }
        o.m.material.opacity = (o.peak || 1) * (1 - k);
        if (o.r) o.m.scale.setScalar(0.3 + (o.r - 0.3) * (1 - (1 - k) * (1 - k)));
      }
    }
    const w = window.innerWidth, h = window.innerHeight;
    for (const n of this.numbers) {
      if (n.t >= n.life) { if (n.el.style.display !== 'none') n.el.style.display = 'none'; continue; }
      n.t += dt;
      const k = n.t / n.life;
      this.v.set(n.x, n.y + k * 1.4, n.z).project(this.camera);
      if (this.v.z > 1) { n.el.style.display = 'none'; continue; }
      const pop = k < 0.12 ? 1 + (1 - k / 0.12) * 0.6 : 1;
      n.el.style.display = '';
      n.el.style.opacity = String(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
      n.el.style.transform = `translate(${(this.v.x * 0.5 + 0.5) * w + n.drift * k}px, ${(-this.v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) scale(${n.scale * pop})`;
    }
    return this.shakeOffset(t);
  }
}
