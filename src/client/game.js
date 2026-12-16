// Game controller: owns the Three.js scene, runs the fixed tick (input send and prediction), applies snapshots,
// and drives the HUD. Also runs the spectator cameras (free, follow-any-player, cycle, leaderboard cut).
import * as THREE from 'three';
import { createRenderer, createScene, buildArena, buildHub, OrbitCamera, Atmosphere } from './render/scene.js';
import { BIOMES } from '../shared/biomes.js';
import { ActorView, StructureView } from './render/actors.js';
import { characterKey } from './render/models.js';
import { CombatFx } from './render/fx.js';
import { rankTargets, hostile } from './targeting.js';
import { telegraphLabel, worstDanger, zoneDanger, bossFrame, pickBoss } from './bossui.js';
import { empowered } from '../shared/drive.js';
import { Hud, fmtTime, killCallout } from './hud.js';
import { Input } from './input.js';
import { Predictor } from './predict.js';
import { sfx, setVolume } from './audio.js';
import { music } from './music.js';
import { stingFor, isFinalMinute } from './musiccues.js';
import { TICK_DT } from '../shared/constants.js';
import { MAPS, stationNear } from '../shared/maps.js';
import { CLASSES } from '../shared/classes.js';
import { TEAM_NAMES, isEnemy } from '../shared/teams.js';
import { progressText } from '../shared/progress.js';
import { DEFAULT_BINDS } from './profile.js';
import { themeColor, teamColor } from './theme.js';

// Floor decals (telegraphs, zones, the target ring) sit just above the ground; floor panels are flush with it.
const DECAL_Y = 0.04;

const $ = (id) => document.getElementById(id);

export class Game {
  constructor({ canvas, getProfile, onAction, onMatchEnd }) {
    this.canvas = canvas;
    this.getProfile = getProfile;
    this.onAction = onAction;
    this.onMatchEnd = onMatchEnd;
    this.renderer = createRenderer(canvas);
    this.scene = createScene();
    this.atmo = new Atmosphere(this.scene);
    this.sim = null; // the simulation (biome) the camera is in
    this.camera = new THREE.PerspectiveCamera(this.getProfile().settings.fov, window.innerWidth / window.innerHeight, 0.1, 400);
    this.orbit = new OrbitCamera(this.camera);
    this.hub = buildHub(this.scene);
    this.hud = new Hud();
    this.input = new Input(canvas, () => this.getProfile().binds);
    this.actors = new Map();
    this.telegraphMeshes = new Map();
    const fxLayer = document.createElement('div');
    fxLayer.id = 'fx-layer';
    document.body.appendChild(fxLayer);
    // Where effects attach: an actor's chest (a boss mech stands taller).
    this.fx = new CombatFx(this.scene, this.camera, fxLayer, (id) => {
      const v = id && this.actors.get(id);
      return v ? { x: v.x, y: v.root.position.y + (v.rigType === 'mech' ? 2.4 : v.rigType === 'structure' ? 4 : 1.25), z: v.z } : null;
    });
    this.buffered = null; // an ability press waiting to fire
    this.sentAt = {}; // when each ability was last sent, so its cooldown and cast show before the snapshot confirms
    this.busyUntil = 0;
    // The selection ring under the current target: red for an enemy, green for an ally.
    const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.targetRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: themeColor('scene-target-enemy'), transparent: true, opacity: 0.9, depthWrite: false }));
    this.targetRing.visible = false;
    this.scene.add(this.targetRing);
    this.zoneMeshes = new Map();
    // A shield bubble around a boss while its adds protect it (or while it is untouchable).
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color: themeColor('scene-shield'), transparent: true, opacity: 0.18, depthWrite: false }));
    this.bubble.visible = false;
    this.scene.add(this.bubble);
    this.danger = null; // the most urgent telegraph the player is in (or a personal callout)
    this.dangerTick = 0;
    this.alerted = new Set(); // telegraphs already announced to the player
    this.nameplates = new Map();
    this.inMatch = false;
    this.role = null;
    this.snap = null;
    this.snapAt = 0;
    this.ents = new Map();
    this.predictor = null;
    this.acc = 0;
    this.last = performance.now();
    this.moveTarget = null;
    this.target = null;
    this.hover = { x: 0, z: 0 };
    this.jumpQueued = false;
    this.cdLocal = {};
    this.chatLines = [];
    this.arena = null;
    this.map = null;
    this.spec = { mode: 'follow', followId: null, free: { x: 0, z: 0, y: 14, yaw: 0, pitch: 0.9 }, lbView: false, lbTop: null, lastCycle: 0, director: true, cutAt: 0, intents: true };
    this.heat = new Map(); // entity id -> recent action score, for the auto-director
    this.scoreboardHeld = false;
    this.uiBlocking = false; // a terminal overlay is open: movement keys do nothing
    this.stationTags = new Map();
    this.net = null;
    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  bindInput() {
    this.input.on('action', (action) => this.handleAction(action));
    this.input.on('click', (m) => this.handleClick(m));
    this.input.on('hover', (m) => this.updateHover(m));
    this.input.on('orbit', (dx, dy) => {
      if (this.spec.mode === 'free' && this.isSpectator()) {
        this.spec.free.yaw -= dx * 0.005;
        this.spec.free.pitch = Math.max(0.1, Math.min(1.5, this.spec.free.pitch + dy * 0.005));
      } else {
        this.orbit.yaw -= dx * 0.006;
        this.orbit.pitch = Math.max(0.12, Math.min(1.0, this.orbit.pitch + dy * 0.004));
      }
    });
    this.input.on('zoom', (d) => {
      if (this.spec.mode === 'free' && this.isSpectator()) this.spec.free.y = Math.max(3, Math.min(60, this.spec.free.y + d * 2));
      else this.orbit.dist = Math.max(this.orbit.minDist, Math.min(this.orbit.maxDist, this.orbit.dist + d));
    });
  }

  isSpectator() { return !!this.role && this.role.role === 'spectator'; }

  handleAction(action, e) {
    if (action === 'pause' && this.inMatch) return this.onAction('pause');
    if (action === 'chat' && this.inMatch) { $('chat-input').classList.remove('hidden'); $('chat-input').focus(); e && e.preventDefault(); return; }
    if (!this.inMatch || this.uiBlocking) return;
    if (action === 'interact') {
      const st = this.nearStation();
      if (st) this.onAction(`station:${st.id}`);
      return;
    }
    if (action === 'target_next') return this.cycleTarget();
    if (action === 'target_clear') { this.target = null; this.moveTarget = null; return; }
    if (action === 'jump') { this.jumpQueued = true; return; }
    if (action === 'nameplates') { const p = this.getProfile(); p.settings.nameplates = !p.settings.nameplates; this.onAction('settings-changed'); return; }
    if (action === 'scoreboard') { this.scoreboardHeld = !this.scoreboardHeld; return; }
    if (action.startsWith('ability_')) {
      const key = action === 'ability_mobility' ? 'Q' : action.slice(8);
      return this.useAbility(key);
    }
    if (this.isSpectator()) return this.handleSpectatorAction(action);
  }

  handleSpectatorAction(action) {
    const s = this.spec;
    if (action === 'cam_director') { s.director = !s.director; if (s.director) { s.mode = 'follow'; s.cutAt = 0; } return; }
    if (action === 'debug_overlay') { s.intents = !s.intents; return; }
    // Taking the camera by hand turns the director off.
    if (['cam_free', 'cam_follow_next', 'cam_cycle_next', 'cam_cycle_prev', 'leaderboard_view'].includes(action)) s.director = false;
    if (action === 'cam_free') { s.mode = s.mode === 'free' ? 'follow' : 'free'; if (s.mode === 'free') { s.free.x = this.camera.position.x; s.free.z = this.camera.position.z; s.free.y = this.camera.position.y + 2; s.lbView = false; } }
    if (action === 'cam_follow_next') { s.mode = 'follow'; s.lbView = false; this.cycleFollow(1); }
    if (action === 'cam_cycle_next') { s.mode = 'follow'; s.lbView = false; this.cycleFollow(1); }
    if (action === 'cam_cycle_prev') { s.mode = 'follow'; s.lbView = false; this.cycleFollow(-1); }
    if (action === 'leaderboard_view') { s.lbView = !s.lbView; if (s.lbView) this.cutToTopTeam(); }
  }

  // The station the local player stands at, if any (hub terminals, the open-world transit).
  nearStation() {
    const me = this.me();
    const s = this.predictor && this.predictor.state;
    if (!me || !me.a || !s || !this.map || !this.map.stations) return null;
    return stationNear(this.map, s.x, s.z);
  }

  // The team whose progress the HUD shows: the player's squad, or the followed entity's.
  focusTeam() {
    const me = this.me();
    if (me) return me.tm;
    const f = this.spec.followId ? this.ents.get(this.spec.followId) : null;
    return f ? f.tm : null;
  }

  // Controllers in the latest snapshot: the main one for this viewer, the race (if any) and every squad's raid.
  controllers() {
    const all = (this.snap && this.snap.ctl) || [];
    const raids = all.filter((c) => c.kind === 'instance');
    const race = all.find((c) => c.kind === 'race') || null;
    const team = this.focusTeam();
    const ctl = raids.find((c) => c.squad === team) || raids[0] || all.find((c) => c.kind !== 'race') || race || null;
    const me = this.me();
    return { ctl, race, raids, team, myGroup: me && me.sg ? me.sg : null };
  }

  playerList() {
    return [...this.ents.values()].filter((e) => e.k === 'player' || e.k === 'bot').sort((a, b) => a.id.localeCompare(b.id));
  }

  cycleFollow(dir) {
    const list = this.playerList();
    if (!list.length) return;
    const idx = Math.max(0, list.findIndex((e) => e.id === this.spec.followId));
    const next = list[(idx + dir + list.length) % list.length];
    this.spec.followId = next.id;
  }

  async cutToTopTeam() {
    const { ctl } = this.controllers();
    const key = ctl && ctl.instance ? `${ctl.instance}:${ctl.bossId && !ctl.cleared ? ctl.bossId : 'clear'}` : 'vault:clear';
    try {
      const res = await fetch(`/api/leaderboard?key=${encodeURIComponent(key)}`).then((r) => r.json());
      this.spec.lbTop = { key, top: res.top || [] };
      const team = res.top && res.top[0];
      if (team) {
        const member = [...this.ents.values()].find((e) => team.members.includes(e.n) && e.a);
        if (member) { this.spec.followId = member.id; this.spec.mode = 'follow'; }
      }
    } catch (e) {
      this.spec.lbTop = { key, top: [] };
    }
  }

  handleClick(m) {
    if (!this.inMatch) return;
    const hit = this.pickActor(m);
    if (hit) {
      if (this.isSpectator()) { this.spec.followId = hit; this.spec.mode = 'follow'; this.spec.director = false; return; }
      const e = this.ents.get(hit);
      if (e && hit !== this.role.entityId) this.target = hit;
      return;
    }
    if (this.isSpectator()) return;
    const g = this.groundAt(m);
    if (g) this.moveTarget = { x: g.x, z: g.z };
  }

  pickActor(m) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(m.ndcX ?? (m.x / window.innerWidth) * 2 - 1, m.ndcY ?? -(m.y / window.innerHeight) * 2 + 1), this.camera);
    const meshes = [];
    for (const v of this.actors.values()) meshes.push(v.rig.mesh);
    const hits = ray.intersectObjects(meshes, false);
    if (!hits.length) return null;
    const mesh = hits[0].object;
    for (const [id, v] of this.actors) if (v.rig.mesh === mesh) return id;
    return null;
  }

  groundAt(m) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(m.ndcX ?? (m.x / window.innerWidth) * 2 - 1, m.ndcY ?? -(m.y / window.innerHeight) * 2 + 1), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, p)) return null;
    return { x: p.x, z: p.z };
  }

  updateHover(m) {
    const g = this.groundAt(m);
    if (g) this.hover = g;
  }

  me() { return this.role && this.role.role === 'player' ? this.ents.get(this.role.entityId) : null; }

  cycleTarget() {
    const me = this.me();
    if (!me) return;
    const enemies = rankTargets(me, [...this.ents.values()].filter((e) => e.a && hostile(me, e)), this.orbit.yaw);
    if (!enemies.length) { this.target = null; return; }
    const idx = enemies.findIndex((e) => e.id === this.target);
    this.target = enemies[(idx + 1) % enemies.length].id;
  }

  // How far the target is beyond an ability's reach, in metres (0 when in reach or when range does not apply).
  rangeGap(def, me, t) {
    if (!def || def.target !== 'enemy' || !t || !me) return 0;
    return Math.max(0, Math.hypot(t.x - me.x, t.z - me.z) - def.range - (t.rd || 0.5));
  }

  useAbility(key, fromBuffer = false) {
    const me = this.me();
    if (!me || !me.a) return;
    const def = this.hud.abilities[key];
    if (!def) { this.toast(`No ability on ${key}`); return; }
    let t = this.target ? this.ents.get(this.target) : null;
    // Soft-targeting: an attack pressed with no live enemy targeted takes the best one in view.
    if (def.target === 'enemy' && (!t || !t.a || !hostile(me, t))) {
      const best = rankTargets(me, [...this.ents.values()].filter((e) => e.a && hostile(me, e)), this.orbit.yaw)[0];
      if (best) { this.target = best.id; t = best; }
    }
    // Input buffer: pressed just before the ability is ready, while another cast finishes, or a few steps out of
    // reach, it fires the moment it can instead of being dropped.
    const rem = this.cdLocal[key] || 0;
    const gap = this.rangeGap(def, me, t);
    const busy = me.cast || me.st || performance.now() < this.busyUntil;
    if (!fromBuffer && (rem > 0.02 || busy || gap > 0)) {
      const soon = rem <= 0.4 && (!me.cast || me.cast.r <= 0.5) && performance.now() > this.busyUntil - 500;
      if (soon && gap <= 3) { this.buffered = { key, until: performance.now() + (gap > 0 ? 900 : 500) }; this.hud.markBuffered(key); }
      else if (gap > 0 && rem <= 0.02) this.toast(`Out of range: ${(gap + def.range).toFixed(0)} m away, reach ${def.range} m`);
      else this.hud.flashSlot(key);
      return;
    }
    this.hud.flashSlot(key);
    const o = { key };
    // Charge and dash go at the targeted enemy.
    if ((def.kind === 'charge' || def.kind === 'dash') && t && t.a && hostile(me, t)) o.targetId = t.id;
    if (def.target === 'enemy') {
      if (!t) return this.toast('Select an enemy target (Tab)');
      o.targetId = t.id;
    } else if (def.target === 'ally') {
      o.targetId = t && t.tm === me.tm && t.a ? t.id : me.id;
    } else if (def.kind === 'ground') {
      const g = this.hover;
      o.gx = g.x; o.gz = g.z;
    }
    this.net.send('ability', o);
    this.sentAt[key] = performance.now();
    this.busyUntil = performance.now() + (def.windup || 0) * 1000 + 40;
    // Turn to face the target at once (the server does the same; this saves waiting for the snapshot).
    const aim = def.target && t ? t : def.kind === 'ground' ? this.hover : null;
    if (aim && this.predictor && this.predictor.state && Math.hypot(aim.x - me.x, aim.z - me.z) > 0.1) this.predictor.state.yaw = Math.atan2(aim.x - me.x, aim.z - me.z);
  }

  flushBuffered() {
    const b = this.buffered;
    if (!b) return;
    const me = this.me();
    if (performance.now() > b.until || !me || !me.a) { this.buffered = null; this.hud.markBuffered(null); return; }
    const t = this.target ? this.ents.get(this.target) : null;
    if ((this.cdLocal[b.key] || 0) <= 0.02 && !me.cast && !me.st && performance.now() >= this.busyUntil && this.rangeGap(this.hud.abilities[b.key], me, t) <= 0) { this.buffered = null; this.hud.markBuffered(null); this.useAbility(b.key, true); }
  }

  // A reward from the server (already applied to the profile): the loot toast, a rank-up call, and a beam of
  // light in the best item's rarity colour where the boss fell (or at the player's feet for a crate).
  showLoot(summary) {
    this.hud.showLoot(summary);
    const top = summary.ranks && summary.ranks.length ? summary.ranks[summary.ranks.length - 1].rank : 0;
    if (top) this.hud.announce(`Rank ${top}`, 'big streak gold');
    const order = ['common', 'rare', 'epic', 'legendary'];
    const drops = (summary.items || []).filter((it) => it.via === 'drop');
    if (!drops.length || !this.fx) return;
    const best = drops.reduce((b, it) => (order.indexOf(it.rarity) > order.indexOf(b) ? it.rarity : b), 'common');
    const me = this.me();
    const spot = this.dropSpot && performance.now() - this.dropSpot.at < 5000 ? this.dropSpot : me;
    if (spot) this.fx.beam(spot.x, spot.z, themeColor(`rarity-${best}`));
    if (order.indexOf(best) >= 2) sfx.crit();
  }

  toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  // The Arena mode controller in the latest snapshot, or null outside Arena.
  arenaCtl() {
    const c = this.snap && (this.snap.ctl || []).find((x) => x.kind === 'mode');
    return c && c.arena ? c : null;
  }

  // In an Arena round, the living teammate a dead player watches (the one with the most health).
  arenaMate(me) {
    if (!me || !this.arenaCtl()) return null;
    let best = null;
    for (const e of this.ents.values()) if (e.a && e.tm === me.tm && e.id !== me.id && (e.k === 'player' || e.k === 'bot') && (!best || e.hp > best.hp)) best = e;
    return best;
  }

  // Starts a match or spectate session. Builds the arena from the map and creates the actors on the first snapshot.
  startSession({ net, role, mapId }) {
    this.endSession();
    this.net = net;
    this.role = role;
    this.inMatch = true;
    this.map = MAPS[mapId] || MAPS.arena;
    this.arena = buildArena(this.scene, this.map);
    this.orbit.yaw = 0;
    this.faceCenter = true; // on the first predicted position the camera turns to look into the map
    $('match-hud').classList.toggle('safe-zone', !!this.map.safe);
    this.hub.group.visible = false;
    this.orbit.setWalls(this.map.walls);
    this.predictor = new Predictor(this.map);
    this.spec.mode = 'follow';
    this.spec.followId = null;
    this.spec.lbView = false;
    this.spec.director = true;
    this.spec.cutAt = 0;
    this.heat.clear();
    this.hud.show(true);
    $('spectator-hud').classList.toggle('hidden', !this.isSpectator());
    $('death-overlay').classList.add('hidden');
    // The hint line is for the first moments of a match only; it fades once play is under way.
    $('hud-hint').classList.toggle('hidden', this.isSpectator());
    $('match-hud').classList.toggle('observer', this.isSpectator());
    $('hud-hint').classList.remove('faded');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => $('hud-hint').classList.add('faded'), 12000);
    this.hud.announce(this.map.safe ? this.map.name : 'Overclock', 'big');
    sfx.ui();
    this.lastCombatAt = -Infinity;
    music.setScreen('match');
    if (!this.map.safe && role.role === 'player') music.sting('sting_deploy');
  }

  endSession() {
    this.fx.trauma = 0;
    this.dropSpot = null;
    const feed = $('loot-feed');
    if (feed) feed.innerHTML = ''; // loot toasts belong to the session they came from
    this.buffered = null;
    this.sentAt = {};
    this.busyUntil = 0;
    for (const v of this.actors.values()) v.dispose(this.scene);
    this.actors.clear();
    for (const m of this.telegraphMeshes.values()) this.dropTelegraph(m);
    this.telegraphMeshes.clear();
    this.alerted.clear();
    this.danger = null;
    this.bubble.visible = false;
    this.hud.setDanger(null);
    this.hud.renderBoss(null);
    for (const m of this.zoneMeshes.values()) { this.scene.remove(m); if (m.userData.label) m.userData.label.remove(); }
    this.zoneMeshes.clear();
    for (const el of this.nameplates.values()) el.remove();
    this.nameplates.clear();
    for (const el of this.stationTags.values()) el.remove();
    this.stationTags.clear();
    $('station-prompt').classList.add('hidden');
    $('match-hud').classList.remove('safe-zone');
    this.uiBlocking = false;
    if (this.arena) this.scene.remove(this.arena.group);
    this.arena = null;
    this.sim = null;
    this.atmo.set(null, false);
    this.inMatch = false;
    this.ents = new Map();
    this.snap = null;
    this.target = null;
    this.moveTarget = null;
    this.hub.group.visible = true;
    this.hud.show(false);
    $('chat-log').innerHTML = '';
    this.chatLines = [];
  }

  handleSnap(snap) {
    this.snap = snap;
    this.snapAt = performance.now();
    this.ents = new Map(snap.ents.map((e) => [e.id, e]));
    for (const e of snap.ents) {
      const v = this.actors.get(e.id);
      // A class swap (on respawn, outside PvP) can change the character model: rebuild the actor.
      if (v && v.charKey !== undefined && v.charKey !== characterKey(e)) { v.dispose(this.scene); this.actors.delete(e.id); }
      if (!this.actors.has(e.id)) this.actors.set(e.id, e.k === 'turret' || e.k === 'core' ? new StructureView(this.scene, e) : new ActorView(this.scene, e));
    }
    for (const [id, v] of this.actors) {
      if (!this.ents.has(id)) { v.dispose(this.scene); this.actors.delete(id); }
    }
    const me = this.me();
    if (me && this.predictor) this.predictor.reconcile(me);
    this.syncTelegraphs(snap.tel);
    this.syncZones(snap.zones);
    for (const [id, h] of this.heat) { const n = h * 0.97; if (n < 0.05 || !this.ents.has(id)) this.heat.delete(id); else this.heat.set(id, n); }
    for (const ev of snap.ev || []) this.onEvent(ev);
    if (me) {
      if (this.target && !this.ents.has(this.target)) this.target = null;
    }
    // The killfeed marks lines the player (or the followed contractor) is in.
    const who = me || (this.spec && this.spec.followId ? this.ents.get(this.spec.followId) : null);
    this.hud.renderKillfeed((snap.feed || []).map((k) => (who && (k.killer === who.n || k.victim === who.n) ? { ...k, me: true } : k)));
  }

  // Auto-director: every hit, kill, cast and flag event warms up the entities involved; the heat decays.
  warm(ev) {
    const add = (id, n) => { if (id) this.heat.set(id, (this.heat.get(id) || 0) + n); };
    if (ev.type === 'hit') { add(ev.src, 1 + ev.amount / 100); add(ev.dst, 0.5 + ev.amount / 150); }
    else if (ev.type === 'kill') { add(ev.killer, 8); }
    else if (ev.type === 'cast') add(ev.src, 0.5);
    else if (ev.type === 'flag_pickup' || ev.type === 'capture') add(ev.src || ev.id || ev.carrier, 10);
    else if (ev.type === 'heal') add(ev.src, ev.amount / 150);
  }

  // Picks who the director camera should be on: the hottest living contractor. It holds a shot for at least
  // 6 seconds, and cuts early only when the followed contractor dies.
  direct(now) {
    const s = this.spec;
    if (!s.director || s.mode !== 'follow') return;
    const cur = s.followId ? this.ents.get(s.followId) : null;
    if (cur && cur.a && now - s.cutAt < 6000) return;
    let best = null, bh = -1;
    for (const e of this.playerList()) {
      if (!e.a) continue;
      const h = this.heat.get(e.id) || 0;
      if (h > bh) { best = e; bh = h; }
    }
    if (best && best.id !== s.followId) s.followId = best.id;
    s.cutAt = now;
  }

  onEvent(ev) {
    this.warm(ev);
    music.sting(stingFor(ev, this.focusTeam()));
    const me = this.me();
    const myId = me ? me.id : null;
    this.combatFeedback(ev, myId);
    // Dungeon events carry the squad they belong to; in a race the rival squad's are reported quietly.
    const team = this.focusTeam();
    const mine = ev.squad === undefined || team === null || ev.squad === team;
    // The audience reacts to the big moments, and groans at a wipe.
    const CHEER = { objective_done: 0.9, charge_planted: 0.6, charge_defused: 0.8, boss_engage: 0.6, phase: 0.7, split: 0.7, split_done: 0.8, boss_down: 1, instance_clear: 1, race_start: 0.8, race_won: 1, capture: 0.8, enrage: 0.6, collapse: 0.7 };
    const crowd = this.arena && this.arena.dressing;
    if (crowd) {
      if (ev.type === 'wipe') crowd.cheer(-1);
      else if (CHEER[ev.type]) crowd.cheer(CHEER[ev.type]);
      else if (ev.type === 'kill' && !this.map.vibe && ev.victimKind !== 'minion') crowd.cheer(0.3);
      else if (ev.type === 'structure_down') crowd.cheer(ev.kind === 'core' ? 1 : 0.8);
    }
    if (ev.type === 'empowered' && ev.src === myId) { this.hud.flashDrive(); sfx.crit(); }
    if (ev.type === 'kill') {
      if (ev.killer === myId) sfx.kill();
      if (ev.victim === myId) sfx.death();
      // Unreal Tournament-style callouts for the player, or the contractor an observer follows: quick kills
      // chain into multi-kill calls, kills without dying into streak calls. Only contractors count.
      const subject = myId || (this.isSpectator() && this.spec.followId) || null;
      if (subject && ev.victim === subject) this.streak = { n: 0, times: [] };
      if (subject && ev.killer === subject) {
        const st = this.streak && this.streak.id === subject ? this.streak : (this.streak = { id: subject, n: 0, times: [] });
        st.id = subject;
        const contractor = ev.victimKind === 'player' || ev.victimKind === 'bot';
        const now = performance.now();
        if (contractor) { st.n += 1; st.times = st.times.filter((t) => now - t < 4000); st.times.push(now); }
        const call = contractor ? killCallout(st.times.length, st.n) : null;
        // Lane minions are routine: no callout for a last hit.
        if (ev.victimKind !== 'minion') this.hud.announce(call ? call.text : 'Terminated', call ? `big streak ${call.tier}` : 'big');
      }
    } else if (ev.type === 'structure_down') {
      const ours = me && ev.team === me.tm;
      const what = ev.kind === 'core' ? 'Core' : `${{ top: 'Top', mid: 'Mid', bot: 'Bottom' }[ev.lane] || ''} Turret`;
      this.hud.announce(me ? (ours ? `Our ${what} Destroyed` : `Enemy ${what} Destroyed`) : `${ev.name} Destroyed`, 'big');
    } else if (ev.type === 'assault_round') {
      const attacking = me && me.tm === ev.attacker;
      this.hud.announce(me ? (attacking ? 'Attack!' : 'Defend!') : `${ev.attackerName} attack`, 'big streak gold');
      sfx.crit();
    } else if (ev.type === 'assault_stage') {
      this.hud.announce(`Objective: ${ev.name}`, '');
    } else if (ev.type === 'charge_planted') {
      this.hud.announce(me && me.tm !== ev.attacker ? 'Charge planted: defuse it!' : 'Charge planted', 'big');
    } else if (ev.type === 'charge_defused') {
      this.hud.announce('Charge defused', 'big');
    } else if (ev.type === 'objective_done') {
      this.hud.announce(me ? (me.tm === ev.attacker ? 'Objective taken' : 'Objective lost') : `${ev.name}: done`, 'big');
    } else if (ev.type === 'assault_end') {
      if (ev.round === 1) this.hud.announce(`Attack over: ${ev.result.stages} objective${ev.result.stages === 1 ? '' : 's'}. Swap sides`, 'big');
    } else if (ev.type === 'core_exposed') {
      this.hud.announce(me && ev.team === me.tm ? 'Our Core Is Exposed' : `${ev.teamName} Core Exposed`, 'big');
    } else if (ev.type === 'capture') {
      if (ev.team !== undefined && me && ev.team !== me.tm) this.hud.announce('Control Lost', 'big');
    }
    // Boss models: optional clips for a phase change, calling adds and enraging.
    if (ev.boss && (ev.type === 'phase' || ev.type === 'adds' || ev.type === 'enrage')) {
      for (const [id, e] of this.ents) if (e.k === 'boss' && e.b === ev.boss) { const v = this.actors.get(id); if (v && v.isModel) v.playOnce({ phase: 'phase', adds: 'summon', enrage: 'enrage' }[ev.type]); }
    }
    if (ev.type === 'phase') {
      if (mine) this.hud.announce(`Phase ${ev.phase}`, 'big');
    } else if (ev.type === 'boss_down') {
      this.hud.announce(mine ? 'Boss Down' : `${ev.team}: Boss Down`, mine ? 'big' : '');
      // Where the loot beam rises when the server's reward arrives: the fallen boss nearest the player.
      if (mine && me) {
        const bosses = [...this.ents.values()].filter((e) => e.k === 'boss');
        bosses.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
        if (bosses[0]) this.dropSpot = { x: bosses[0].x, z: bosses[0].z, at: performance.now() };
      }
    } else if (ev.type === 'wipe') {
      this.hud.announce(mine ? 'Control Lost' : `${ev.team} Wiped`, mine ? 'big' : '');
    } else if (ev.type === 'instance_clear') {
      if (mine) this.hud.announce('Sector Cleared', 'big');
    } else if (ev.type === 'collapse') {
      if (mine) this.hud.announce(`Platform ${ev.platform} is collapsing: move!`, 'big');
    } else if (ev.type === 'split') {
      if (mine) this.hud.announce(me && me.sg ? `Split! Your group: ${me.sg}` : 'The raid splits', 'big');
    } else if (ev.type === 'split_revive') {
      if (mine) this.hud.announce(`The ${ev.side} proxy stood back up`, '');
    } else if (ev.type === 'split_done') {
      if (mine) this.hud.announce('The Chairman is exposed', 'big');
    } else if (ev.type === 'adds') {
      if (mine) this.hud.announce('Adds incoming: the boss is shielded', '');
    } else if (ev.type === 'enrage') {
      if (mine) this.hud.announce('ENRAGE', 'big');
    } else if (ev.type === 'race_countdown') {
      this.hud.announce(`Race starts in ${ev.seconds}`, 'big');
    } else if (ev.type === 'race_start') {
      this.hud.announce('Go!', 'big');
    } else if (ev.type === 'contract_complete') {
      this.hud.announce('Contract Fulfilled', 'big');
    } else if (ev.type === 'round_prep') {
      this.hud.announce(`Round ${ev.round}`, 'big');
    } else if (ev.type === 'round_fight') {
      this.hud.announce('Fight!', 'big streak gold');
      sfx.crit();
    } else if (ev.type === 'round_end') {
      const mineWon = me && ev.winner === me.tm;
      this.hud.announce(ev.winner === null ? 'Round drawn' : me ? (mineWon ? 'Round won' : 'Round lost') : `${ev.winnerName} take the round`, 'big');
    } else if (ev.type === 'race_won') {
      this.hud.announce(me && ev.squad === me.tm ? 'Race Won' : `${ev.team} Wins the Race`, 'big');
    }
  }

  // Numbers, flashes, sparks, shake and sound for hits and heals. A spectator gets them for the contractor followed.
  combatFeedback(ev, myId) {
    if (ev.type !== 'hit' && ev.type !== 'heal' && ev.type !== 'kill' && ev.type !== 'miss') return;
    this.fx.settings = this.getProfile().settings;
    const focus = this.isSpectator() ? this.spec.followId : null;
    this.fx.onEvent(ev, myId, focus, this.actors);
    const subject = myId || focus;
    if (ev.type === 'hit' && subject && (ev.src === subject || ev.dst === subject)) this.lastCombatAt = performance.now();
    if (ev.type === 'kill') return;
    if (ev.type === 'miss') { if (ev.src === subject) sfx.whiff(); return; }
    const a = this.actors.get(ev.src), b = this.actors.get(ev.dst);
    if (!b || !(ev.amount > 0)) return;
    const melee = a ? Math.hypot(a.x - b.x, a.z - b.z) < 4.5 : true;
    if (ev.type === 'heal') { if (ev.src === subject || ev.dst === subject) sfx.heal(); return; }
    if (ev.dst === subject) { sfx.hurt(); return; }
    // Hits the player deals are full volume; other fights nearby are quieter with distance.
    const p = this.orbit.target;
    const d = ev.src === subject ? 0 : Math.hypot(b.x - p.x, b.z - p.z);
    if (d > 24) return;
    const k = ev.src === subject ? 1 : 0.35 * (1 - d / 24);
    if (melee) sfx.melee(k); else sfx.zap(k);
    if (ev.crit && ev.src === subject) sfx.crit();
  }

  // Area abilities and boss attacks landing: a shockwave on the floor, a thump, a shake if the player is caught.
  telegraphLanded(m) {
    const u = m.userData;
    if (!(u.k > 0.85)) return;
    const p = this.orbit.target;
    const me = this.me();
    const near = !!me && Math.hypot(me.x - m.position.x, me.z - m.position.z) <= u.r + 0.5;
    const hostile = u.kind !== 'cast';
    this.fx.shockwave(m.position.x, m.position.z, u.r, m.material.color.getHex(), near && hostile);
    const d = Math.hypot(m.position.x - p.x, m.position.z - p.z);
    if (d < 32 && u.r >= 2.5) sfx.boom(Math.max(0.2, 1 - d / 32) * (u.r >= 5 ? 1 : 0.6));
  }

  // A telegraph is an outline at its full size plus a disc that fills from the centre to the edge as the wind-up
  // runs out: when the fill reaches the outline, it lands. Boss telegraphs carry a floating label saying what it
  // is and what to do ("Whirl · Get out").
  syncTelegraphs(list) {
    const seen = new Set();
    for (const t of list || []) {
      seen.add(t.id);
      let m = this.telegraphMeshes.get(t.id);
      if (!m) {
        // A boss's final model can have a clip per mechanic (Whirl -> whirl, Tank Buster -> buster); see bossClip.
        if (t.o && t.n) { const v = this.actors.get(t.o); if (v && v.isModel) v.playOnce(bossClip(t.n)); }
        const color = t.kind === 'cast' ? (teamColor(t.team) ?? themeColor('scene-telegraph')) : t.kind === 'hazard' ? themeColor('scene-hazard') : t.kind === 'boss' ? themeColor('scene-boss-telegraph') : t.kind === 'mark' ? themeColor('scene-mark') : t.kind === 'buster' ? themeColor('scene-buster') : themeColor('scene-telegraph');
        const geo = new THREE.RingGeometry(Math.max(0.1, t.r - 0.25), t.r, 48);
        geo.rotateX(-Math.PI / 2);
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
        const discGeo = new THREE.CircleGeometry(t.r, 48);
        discGeo.rotateX(-Math.PI / 2);
        const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
        disc.position.y = -0.01;
        m.add(disc);
        // A faint floor under the whole area so its size reads before the fill gets there.
        const baseGeo = new THREE.CircleGeometry(t.r, 48);
        baseGeo.rotateX(-Math.PI / 2);
        const base = new THREE.Mesh(baseGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
        base.position.y = -0.02;
        m.add(base);
        m.position.set(t.x, DECAL_Y + 0.02, t.z);
        const text = t.kind === 'cast' ? '' : telegraphLabel(t);
        if (text) {
          const el = document.createElement('div');
          el.className = `tel-label k-${t.kind}`;
          el.textContent = text;
          $('nameplates').appendChild(el);
          m.userData.label = el;
        }
        m.userData.disc = disc;
        this.scene.add(m);
        this.telegraphMeshes.set(t.id, m);
      }
      m.position.set(t.x, DECAL_Y + 0.02, t.z); // marks and tank busters follow their target
      const k = 1 - Math.max(0, t.rem) / Math.max(0.001, t.total);
      m.material.opacity = 0.45 + 0.5 * k;
      m.userData.k = k; m.userData.r = t.r; m.userData.kind = t.kind;
      m.userData.disc.scale.set(Math.max(0.02, k), 1, Math.max(0.02, k));
      m.userData.disc.material.opacity = 0.22 + 0.28 * k;
      if (m.userData.label) m.userData.label.classList.toggle('soon', k > 0.7);
    }
    for (const [id, m] of this.telegraphMeshes) {
      if (!seen.has(id)) { this.telegraphLanded(m); this.dropTelegraph(m); this.telegraphMeshes.delete(id); this.alerted.delete(id); }
    }
  }

  dropTelegraph(m) {
    this.scene.remove(m);
    m.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    if (m.userData.label) m.userData.label.remove();
  }

  // Telegraph labels sit over the area's centre; the screen-space position updates every frame.
  updateTelegraphLabels() {
    const w = window.innerWidth, h = window.innerHeight;
    const v = new THREE.Vector3();
    for (const m of [...this.telegraphMeshes.values(), ...this.zoneMeshes.values()]) {
      const el = m.userData.label;
      if (!el) continue;
      v.set(m.position.x, 1.2, m.position.z).project(this.camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      el.style.display = on ? 'block' : 'none';
      el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
    }
  }

  // Boss readability each frame: the danger cue and callouts for the player, the boss frame, and the shield
  // bubble. Telegraph and zone timers count down locally between snapshots.
  updateBossUi(now) {
    const snap = this.snap;
    const me = this.me();
    const elapsed = (now - this.snapAt) / 1000;
    const tels = (snap && snap.tel || []).map((t) => ({ ...t, rem: t.rem - elapsed }));
    const live = me ? { ...me, ...(this.predictor && this.predictor.state ? { x: this.predictor.state.x, z: this.predictor.state.z } : {}) } : null;
    const d = live ? (worstDanger(live, tels) || zoneDanger(live, snap && snap.zones)) : null;
    this.danger = d;
    this.hud.setDanger(d);
    if (d) {
      // Ticks speed up as the hit gets closer: every 0.5 s, down to every 0.15 s.
      const gap = d.kind === 'out' ? Math.max(150, Math.min(500, d.rem * 250)) : 700;
      if (now - this.dangerTick > gap) { this.dangerTick = now; sfx.tick(d.kind === 'out' ? 1 : 0.6); }
    }
    // A personal callout rings an alarm once per telegraph.
    if (live) for (const t of tels) {
      if (t.f === live.id && (t.kind === 'mark' || t.kind === 'buster') && !this.alerted.has(t.id)) { this.alerted.add(t.id); sfx.alert(); }
    }
    const focus = me || (this.isSpectator() && this.spec.followId ? this.ents.get(this.spec.followId) : null) || this.orbit.target;
    const ents = [...this.ents.values()];
    const boss = pickBoss(ents, focus);
    const frame = boss ? bossFrame(boss, tels, ents) : null;
    this.hud.renderBoss(frame);
    const v = boss && this.actors.get(boss.id);
    const shielded = !!(frame && frame.state && frame.state.key !== 'exposed');
    this.bubble.visible = !!v && shielded;
    if (this.bubble.visible) {
      const r = (boss.rd || 1.6) * 2.1 + 0.6;
      this.bubble.position.set(v.x, v.root.position.y + r * 0.55, v.z);
      this.bubble.scale.setScalar(r * (1 + Math.sin(now / 220) * 0.025));
      this.bubble.material.opacity = frame.state.key === 'immune' ? 0.26 : 0.16;
    }
  }

  // Floor zones: a platform about to collapse pulses orange; a void (fallen floor, crack) is dark red.
  syncZones(list) {
    const seen = new Set();
    for (const z of list || []) {
      seen.add(z.id);
      let m = this.zoneMeshes.get(z.id);
      if (!m) {
        const geo = new THREE.PlaneGeometry(z.x1 - z.x0, z.z1 - z.z0);
        geo.rotateX(-Math.PI / 2);
        m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: themeColor('scene-zone-warn'), transparent: true, opacity: 0.35, depthWrite: false }));
        m.position.set((z.x0 + z.x1) / 2, DECAL_Y, (z.z0 + z.z1) / 2);
        this.scene.add(m);
        this.zoneMeshes.set(z.id, m);
      }
      if (z.s === 'void') { m.material.color.set(themeColor('scene-void')); m.material.opacity = 0.85; }
      else m.material.opacity = 0.2 + 0.3 * Math.abs(Math.sin(performance.now() / 150));
      // A collapsing platform says so, with a countdown.
      if (z.s !== 'void' && z.l) {
        if (!m.userData.label) {
          const el = document.createElement('div');
          el.className = 'tel-label k-zone';
          $('nameplates').appendChild(el);
          m.userData.label = el;
        }
        m.userData.label.textContent = `${z.l} collapsing · ${Math.max(0, z.rem).toFixed(0)}s`;
      } else if (m.userData.label) { m.userData.label.remove(); m.userData.label = null; }
    }
    for (const [id, m] of this.zoneMeshes) {
      if (!seen.has(id)) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); if (m.userData.label) m.userData.label.remove(); this.zoneMeshes.delete(id); }
    }
  }

  fixedTick() {
    const me = this.me();
    if (!me || !this.predictor || !this.predictor.state || !this.net) return;
    let dx = 0, dz = 0;
    const intent = this.uiBlocking ? { dx: 0, dz: 0, keyboard: false } : this.input.moveIntent(this.orbit.yaw);
    if (intent.keyboard) { dx = intent.dx; dz = intent.dz; this.moveTarget = null; }
    else if (this.moveTarget) {
      const s = this.predictor.state;
      const d = Math.hypot(this.moveTarget.x - s.x, this.moveTarget.z - s.z);
      if (d < 0.4) this.moveTarget = null;
      else { dx = (this.moveTarget.x - s.x) / d; dz = (this.moveTarget.z - s.z) / d; }
    }
    const jump = this.jumpQueued;
    this.jumpQueued = false;
    if (!me.a) { dx = 0; dz = 0; }
    const inp = this.predictor.tick(dx, dz, jump);
    this.net.send('input', inp);
  }

  // Interpolated transform for an entity. Local player uses prediction. Others ease toward the latest snapshot.
  transformFor(e, view, dt) {
    const me = this.me();
    if (me && e.id === me.id && this.predictor.state) {
      return { x: this.predictor.state.x, z: this.predictor.state.z, y: this.predictor.state.y, yaw: this.predictor.state.yaw };
    }
    const k = Math.min(1, dt * 14);
    view.tx = view.tx ?? e.x; view.tz = view.tz ?? e.z; view.ty = e.y; view.tyaw = e.yaw;
    view.tx = view.tx + (e.x - view.tx) * (Math.hypot(e.x - view.tx, e.z - view.tz) > 6 ? 1 : k);
    view.tz = view.tz + (e.z - view.tz) * (Math.hypot(e.x - view.tx, e.z - view.tz) > 6 ? 1 : k);
    view.tyaw = view.tyaw + (e.yaw - view.tyaw) * k;
    return { x: view.tx, z: view.tz, y: e.y, yaw: view.tyaw };
  }

  updateTargetRing(now) {
    const me = this.me();
    const t = this.target ? this.ents.get(this.target) : null;
    const v = t && t.a ? this.actors.get(t.id) : null;
    this.targetRing.visible = !!v;
    if (!v) return;
    this.targetRing.material.color.setHex(themeColor(me && hostile(me, t) ? 'scene-target-enemy' : 'scene-target-ally'));
    this.targetRing.position.set(v.x, DECAL_Y + 0.03, v.z);
    this.targetRing.scale.setScalar(((t.rd || 0.5) + 0.45) * (1 + Math.sin(now / 160) * 0.06));
  }

  updateActors(dt) {
    for (const e of this.ents.values()) {
      const v = this.actors.get(e.id);
      if (!v) continue;
      const t = this.transformFor(e, v, dt);
      v.sync(e, t.x, t.z, t.y, t.yaw, dt);
      if (e.cast && !v.castKey) { v.castKey = e.cast.k; v.setCasting(true); }
      if (!e.cast) v.castKey = null;
    }
  }

  updateCamera(dt) {
    if (this.isSpectator()) {
      const s = this.spec;
      this.direct(performance.now());
      if (s.mode === 'free') {
        const f = s.free;
        const sp = 18 * dt;
        const fwdX = -Math.sin(f.yaw), fwdZ = -Math.cos(f.yaw);
        const rightX = Math.cos(f.yaw), rightZ = -Math.sin(f.yaw);
        if (this.input.isDown('forward')) { f.x += fwdX * sp; f.z += fwdZ * sp; }
        if (this.input.isDown('back')) { f.x -= fwdX * sp; f.z -= fwdZ * sp; }
        if (this.input.isDown('right')) { f.x += rightX * sp; f.z += rightZ * sp; }
        if (this.input.isDown('left')) { f.x -= rightX * sp; f.z -= rightZ * sp; }
        const dist = f.y;
        this.camera.position.set(f.x + Math.sin(f.yaw) * 0.01, f.y, f.z);
        this.camera.lookAt(f.x - Math.sin(f.yaw) * 0.1, 0, f.z - Math.cos(f.yaw) * 0.1);
        this.camera.position.y = Math.max(2, dist);
        this.camera.rotation.x = -f.pitch * 0.4;
        return;
      }
      let target = s.followId ? this.ents.get(s.followId) : null;
      if (!target) {
        // Nothing followed yet: pick the first contractor, so a spectator always lands on the action.
        const first = this.playerList().find((e) => e.a) || this.playerList()[0];
        if (first) { s.followId = first.id; target = first; }
      }
      this.camSubject = !!target;
      if (target) {
        const v = this.actors.get(target.id);
        const pos = v ? { x: v.x, z: v.z } : { x: target.x, z: target.z };
        this.orbit.update(pos.x, pos.z, dt);
      } else if (this.map) {
        this.orbit.update(0, 0, dt);
      }
      return;
    }
    // Arena: out for the round, the camera watches a living teammate.
    const me = this.me();
    const mate = me && !me.a ? this.arenaMate(me) : null;
    if (mate) {
      const v = this.actors.get(mate.id);
      this.camSubject = true;
      this.orbit.update(v ? v.x : mate.x, v ? v.z : mate.z, dt);
      return;
    }
    const pred = this.predictor && this.predictor.state;
    if (pred && this.faceCenter) {
      // Stand behind the player, looking toward the middle of the map (the yard, the arena, the concourse).
      if (Math.hypot(pred.x, pred.z) > 1) this.orbit.yaw = Math.atan2(pred.x, pred.z);
      this.faceCenter = false;
    }
    this.camSubject = !!pred;
    if (pred) this.orbit.update(pred.x, pred.z, dt);
  }

  updateNameplates() {
    const show = this.getProfile().settings.nameplates || this.spectatorShowNameplates;
    const w = window.innerWidth, h = window.innerHeight;
    const seen = new Set();
    // Who carries a mark or a tank buster, and whether a boss is shielded (its adds are then the priority).
    const marks = new Map();
    for (const t of (this.snap && this.snap.tel) || []) if (t.f && (t.kind === 'mark' || t.kind === 'buster')) marks.set(t.f, t.kind);
    let shielded = false;
    for (const e of this.ents.values()) if (e.k === 'boss' && e.a && e.dt !== undefined && e.dt < 1) shielded = true;
    // Lane units are many and spread over a big map: only the ones near the action get a plate.
    const near = this.me() || (this.spec && this.spec.followId ? this.ents.get(this.spec.followId) : null);
    for (const e of this.ents.values()) {
      if (!e.a || e.k === 'dummy') continue;
      if ((e.k === 'minion' || e.k === 'turret' || e.k === 'core') && near && Math.hypot(e.x - near.x, e.z - near.z) > (e.k === 'minion' ? 22 : 30)) continue;
      seen.add(e.id);
      let el = this.nameplates.get(e.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'nameplate';
        $('nameplates').appendChild(el);
        this.nameplates.set(e.id, el);
      }
      const v = this.actors.get(e.id);
      const lift = e.k === 'minion' ? 1.4 : e.k === 'turret' ? 5 : e.k === 'core' ? 5.8 : 2.1;
      const p = new THREE.Vector3(v ? v.x : e.x, (e.y || 0) + lift, v ? v.z : e.z).project(this.camera);
      const onScreen = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      // Callout tags show even with nameplates off: a marked player, a tank buster target, an add to kill first.
      const mk = marks.get(e.id);
      const tag = e.tt ? '<div class="np-tag taunted">TAUNTED</div>' : mk === 'mark' ? '<div class="np-tag mark">MARKED</div>' : mk === 'buster' ? '<div class="np-tag buster">TANK BUSTER</div>' : e.ad && shielded ? '<div class="np-tag add">KILL FIRST</div>' : '';
      el.style.display = (show || tag) && onScreen ? 'block' : 'none';
      el.style.transform = `translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px)`;
      const pct = Math.max(0, (e.hp / e.mhp) * 100);
      el.className = `nameplate t${e.tm} ${e.id === (this.role && this.role.entityId) ? 'me' : ''} ${tag && !show ? 'tag-only' : ''}`;
      // Spectators see what each bot and monster is trying to do; a stuck one is flagged.
      const intent = this.isSpectator() && this.spec.intents && e.in ? `<div class="np-intent ${e.sk ? 'stuck' : ''}">${e.sk ? 'STUCK: ' : ''}${esc(e.in)}</div>` : '';
      // Esports nameplate: team-coloured name, a health bar cut into 250-point segments (bigger pools read as
      // more segments at a glance), shield over it.
      const seg = Math.max(2, Math.min(50, (25000 / e.mhp))).toFixed(2);
      const sh = e.sh ? `<b style="width:${Math.min(100, (e.sh / e.mhp) * 100).toFixed(0)}%"></b>` : '';
      // Lane minions get a bare health bar; a shielded core says so.
      if (e.k === 'minion') { el.className = `nameplate minion t${e.tm}`; el.style.display = onScreen ? 'block' : 'none'; el.innerHTML = `<div class="np-bar"><i style="width:${pct.toFixed(0)}%"></i></div>`; continue; }
      const shield = e.k === 'core' && e.iv ? '<div class="np-tag shielded">SHIELDED</div>' : '';
      el.innerHTML = `${tag}${shield}<span>${esc(e.n)}</span><div class="np-bar" style="--seg:${seg}%"><i style="width:${pct.toFixed(0)}%"></i>${sh}</div>${intent}`;
    }
    for (const [id, el] of this.nameplates) if (!seen.has(id)) { el.remove(); this.nameplates.delete(id); }
    for (const st of (this.map && this.map.stations) || []) {
      let el = this.stationTags.get(st.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'nameplate station-tag';
        el.textContent = st.label;
        $('nameplates').appendChild(el);
        this.stationTags.set(st.id, el);
      }
      const p = new THREE.Vector3(st.x, 3.6, st.z).project(this.camera);
      const onScreen = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      el.style.display = onScreen ? 'block' : 'none';
      el.style.transform = `translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px)`;
    }
  }

  updateHud() {
    const me = this.me();
    const elapsed = (performance.now() - this.snapAt) / 1000;
    if (this.snap) {
      const cd = {};
      if (me) for (const [k, v] of Object.entries(me.cd || {})) cd[k] = Math.max(0, v - elapsed);
      // An ability just sent is on cooldown at once, before the server's snapshot says so.
      const now = performance.now();
      for (const [k, at] of Object.entries(this.sentAt)) {
        const def = this.hud.abilities && this.hud.abilities[k];
        if (def && now - at < 400 && !(cd[k] > 0)) cd[k] = Math.max(0, def.cooldown - (now - at) / 1000);
      }
      this.cdLocal = cd;
      const prof = this.getProfile();
      const loadout = this.loadout || { classId: me ? me.c : 'gunner', talent: null };
      // The unit frame shows the player, or for an observer the contractor the camera follows.
      const follow = this.isSpectator() && this.spec.followId && this.spec.mode !== 'free' ? this.ents.get(this.spec.followId) : null;
      const unit = me || (follow && follow.c ? follow : null);
      if (!me && unit) {
        this.cdLocal = {};
        for (const [k, v] of Object.entries(unit.cd || {})) this.cdLocal[k] = Math.max(0, v - elapsed);
      }
      if (unit) this.hud.setHotbar(unit.c, me ? loadout.talent || null : null, prof.binds);
      $('unit-frame').classList.toggle('hidden', !unit);
      $('match-hud').classList.toggle('no-unit', !unit);
      const tgt = me && this.target ? this.ents.get(this.target) : null;
      const far = new Set(me ? Object.entries(this.hud.abilities || {}).filter(([, def]) => this.rangeGap(def, me, tgt) > 0).map(([k]) => k) : []);
      // Slots the class drive empowers right now (drive.js reads classId and drive off the entity).
      const emp = new Set(unit ? Object.keys(this.hud.abilities || {}).filter((k) => empowered({ classId: unit.c, drive: unit.dr }, k)) : []);
      this.hud.updateHotbar(this.cdLocal, far, emp);
      this.hud.renderDrive(unit && unit.a ? unit.c : null, unit ? unit.dr : undefined);
      this.hud.renderUnit(unit);
      const view = this.controllers();
      const { ctl, race } = view;
      this.hud.renderObjective(this.snap, view, this.map);
      this.hud.renderScorebug(this.map, ctl, race);
      const st = this.nearStation();
      $('station-prompt').classList.toggle('hidden', !st || this.uiBlocking);
      if (st) $('station-prompt').textContent = `Press ${keyLabelOf(prof.binds.interact)}: ${st.label}`;
      // Team cards. PvP: the player's team on the left, the other team on the right (no enemy health for a
      // player); an observer sees both teams in full, team one always on the left. PvE: the squad on the left.
      const fighters = [...this.ents.values()].filter((e) => e.k === 'player' || e.k === 'bot');
      const pvp = ctl && ctl.kind === 'mode';
      if (pvp && ctl.arena) this.hud.arenaSize = Math.max(...[0, 1].map((t) => fighters.filter((e) => e.tm === t).length), 1);
      const names = (ctl && ctl.teams) || TEAM_NAMES;
      const leftTeam = me ? me.tm : pvp ? 0 : unit ? unit.tm : null;
      const left = leftTeam === null || this.map.safe ? [] : fighters.filter((e) => e.tm === leftTeam);
      this.hud.renderCards('party-panel', left, { title: pvp ? names[leftTeam] : ctl && ctl.kind === 'instance' && ctl.team ? ctl.team : 'Squad', team: leftTeam, meId: me ? me.id : unit ? unit.id : null });
      const rightTeam = pvp ? 1 - leftTeam : null;
      this.hud.renderCards('enemy-panel', pvp ? fighters.filter((e) => e.tm === rightTeam) : [], { title: pvp ? names[rightTeam] : '', team: rightTeam, meId: unit ? unit.id : null, hideHp: !!me });
      if (me) {
        this.hud.setCast(me.cast && me.a ? me.cast : null);
        this.hud.renderTarget(tgt, me.tm, tgt ? Math.hypot(tgt.x - me.x, tgt.z - me.z) : 0);
        $('death-overlay').classList.toggle('hidden', !!me.a);
        if (!me.a) {
          // Who took the player out: the latest killfeed line with the player as the victim.
          const kf = [...(this.snap.feed || [])].reverse().find((f) => f.victim === me.n);
          const ke = kf ? fighters.find((e) => e.n === kf.killer) || [...this.ents.values()].find((e) => e.n === kf.killer) : null;
          const mate = this.arenaMate(me);
          this.hud.setDeath(me.rs, true, kf ? { n: kf.killer, tm: kf.killerTeam, c: ke && ke.c, k: ke && ke.k, weapon: kf.weapon, hp: ke && ke.a ? ke.hp : null, mhp: ke && ke.mhp } : null, !!this.arenaCtl(), mate ? mate.n : null);
        }
      }
      $('scoreboard').innerHTML = this.hud.renderScoreboard(fighters, ctl, names);
      $('scoreboard').classList.toggle('hidden', !(this.scoreboardHeld || this.isSpectator() && this.spectatorBoard));
      if (this.isSpectator()) this.updateSpectatorHud(view);
    }
  }

  // The observer strip at the top left: the broadcast, every squad's run (PvE), who the camera follows and
  // the observer keys. Score, teams, health and kills are on the scorebug, cards and killfeed like a player's.
  updateSpectatorHud({ race, raids, team }) {
    const s = this.spec;
    const follow = s.followId ? this.ents.get(s.followId) : null;
    const sb = $('spectator-hud');
    const squads = raids.map((r) => `<div class="sb-squad ${r.squad === team ? 'focus' : ''}">${squadLine(r)}</div>`).join('');
    const raceLine = race ? `<div class="sb-race">${raceStatus(race)}</div>` : '';
    const lb = s.lbView && s.lbTop
      ? `<div class="lb"><div class="sp-title">Top teams &middot; ${esc(s.lbTop.key)}</div>${s.lbTop.top.map((t, i) => `<div>${i + 1}. ${esc(t.team)} &middot; ${fmtTime(t.time)}</div>`).join('') || '<div>No clears yet</div>'}</div>`
      : '';
    const title = this.snap.room && this.snap.room.title ? `<div class="sp-title"><span class="sp-obs">Observer</span>${esc(this.snap.room.title)}${this.snap.room.botOnly ? ' &middot; bot run' : ''}</div>` : '<div class="sp-title"><span class="sp-obs">Observer</span></div>';
    const followLine = s.mode === 'free' ? 'Free camera' : follow ? `${s.director ? 'Director' : 'Following'}: <b class="kt-${follow.tm}">${esc(follow.n)}</b>` : 'No target';
    const intent = follow && s.mode !== 'free' && follow.in ? `<div class="sb-who">${follow.sk ? '<b class="stuck">STUCK</b> ' : ''}${esc(follow.in)}</div>` : '';
    const key = (k, label, on) => `<span class="${on ? 'on' : ''}"><kbd>${k}</kbd>${label}</span>`;
    const html = `${title}${raceLine}${squads}<div class="sb-follow">${followLine}</div>${intent}
      <div class="sb-keys">${key('C', 'Director', s.director)}${key('B', 'Intents', s.intents)}${key('F', 'Next')}${key('~', 'Free cam', s.mode === 'free')}${key('L', 'Leaders', s.lbView)}${key('V', 'Board', this.spectatorBoard)}</div>${lb}`;
    if (html !== this.specHtml) { this.specHtml = html; sb.innerHTML = html; }
  }

  // The holodeck around the camera's subject: rooms assemble as it comes near, and sky, fog, light and
  // particles follow the simulation it is in. Entering a new simulation is announced like a broadcast cut.
  updateBiome(dt, t) {
    if (!this.arena || !this.arena.dressing || !this.camSubject) return;
    const p = this.orbit.target;
    this.arena.dressing.update(dt, t, p.x, p.z);
    const id = this.arena.dressing.biomeAt(p.x, p.z);
    this.atmo.set(id, this.map.vibe === 'holo');
    this.atmo.update(dt, p.x, p.z);
    if (id !== this.sim) {
      const first = this.sim === null;
      this.sim = id;
      if (!first && id && BIOMES[id] && BIOMES[id].holo && id !== 'staging') this.hud.announce(`Simulation loaded: ${BIOMES[id].name}`, 'big sim');
    }
  }

  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.inMatch) {
      this.acc += dt;
      while (this.acc >= TICK_DT) { this.fixedTick(); this.acc -= TICK_DT; }
      this.updateActors(dt);
      this.updateCamera(dt);
      this.updateTargetRing(now);
      const shake = this.fx.update(dt, now / 1000);
      this.camera.position.x += shake.x; this.camera.position.y += shake.y; this.camera.position.z += shake.z;
      this.updateBiome(dt, now / 1000);
      this.flushBuffered();
      this.updateHud();
      this.updateNameplates();
      this.updateTelegraphLabels();
      this.updateBossUi(now);
      if (!(now - (this.musicAt || 0) < 250)) { this.musicAt = now; music.setGame(this.musicState(now)); music.tick(now / 1000); }
    } else {
      this.hub.group.rotation.y += dt * 0.02;
      this.camera.position.set(Math.sin(now * 0.00005) * 16, 9, Math.cos(now * 0.00005) * 16);
      this.camera.lookAt(0, 1, 0);
    }
    this.camera.fov = this.getProfile().settings.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.frame(t));
  }

  // What the music needs to know (music.js, musiccues.pickTrack and intensityFor): where the session is, the
  // biome under the camera, the boss fight, the closing stretch of a PvP match and how close the fighting is.
  musicState(now = performance.now()) {
    const kind = this.role ? this.role.kind : null;
    const place = this.map && this.map.safe ? 'hub' : kind === 'pvp' ? 'pvp' : kind === 'world' ? 'world' : kind ? 'instance' : null;
    const { ctl } = this.controllers();
    const mode = this.snap && (this.snap.ctl || []).find((c) => c.kind === 'mode');
    const engaged = ctl && ctl.kind === 'instance' && ctl.engaged;
    const boss = engaged ? { id: ctl.bossId, phase: ctl.phase || 1 } : null;
    const finalMinute = place === 'pvp' && isFinalMinute(mode);
    const planted = !!(mode && mode.assault && mode.assault.planted);
    const climax = finalMinute || planted || !!(engaged && ctl.enraged);
    const subject = this.me() || (this.spec && this.spec.followId ? this.ents.get(this.spec.followId) : null);
    let enemyNear = false;
    if (subject && subject.a) {
      for (const e of this.ents.values()) {
        if (!e.a || e.k === 'turret' || e.k === 'core' || !isEnemy({ id: subject.id, team: subject.tm }, { id: e.id, team: e.tm })) continue;
        if (Math.hypot(e.x - subject.x, e.z - subject.z) < 22) { enemyNear = true; break; }
      }
    }
    return { place, biome: this.sim, boss, finalMinute, climax, bossEngaged: !!engaged, enemyNear, combatAgo: (now - (this.lastCombatAt ?? -Infinity)) / 1000 };
  }

  appendChat(msg) {
    this.chatLines.push(msg);
    this.hud.renderChat(this.chatLines);
  }

  setLoadout(l) { this.loadout = l; }
  setSpectatorBoard(v) { this.spectatorBoard = v; }
  setSpectatorShowNameplates(v) { this.spectatorShowNameplates = v; }
}

// The clip a boss model plays when a mechanic starts, from the telegraph's name (ART_BRIEFS.md lists them).
const BOSS_CLIPS = { 'tank buster': 'buster', 'detonating mark': 'mark', 'piston slam': 'slam', 'floor crack': 'slam', 'coolant spill': 'spill', whirl: 'whirl', leap: 'leap' };
export function bossClip(name) { return BOSS_CLIPS[String(name).toLowerCase()] || 'cast'; }

// One line of a squad's run: where it is, the boss, phase, section, health, adds, split and wipes.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function squadLine(r) { return esc(progressText(r)); }

export function raceStatus(race) {
  if (race.state === 'countdown') return `Race starts in ${Math.ceil(race.countdown)}`;
  if (race.state === 'won') return `${esc(race.winner)} wins the race (${fmtTime(race.clearTime)})`;
  if (race.state === 'running') return 'Race on: first full clear wins';
  return 'Waiting for contractors';
}

function keyLabelOf(code) {
  if (!code) return '?';
  return code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code;
}

export { DEFAULT_BINDS };
