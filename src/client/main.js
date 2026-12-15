// Client entry. Boot, menu flow (loading, main, hub, spectate, settings, keybinds), queueing and match or spectate sessions.
import './theme.css';
import './ui.css';
import versionInfo from '../../version.json' with { type: 'json' };
import { Game } from './game.js';
import { Net } from './net.js';
import { loadProfile, saveProfile, rebind, resetBinds, BIND_LABELS } from './profile.js';
import { CLASSES, CLASS_IDS } from '../shared/classes.js';
import { availableTalents, availableVariants, availableCosmetics, resolveLoadout, GEAR, VARIANTS, COSMETICS, unlockGear } from '../shared/unlocks.js';
import { setVolume } from './audio.js';
import { keyLabel } from './hud.js';
import { RAID_BOSSES } from '../shared/raid.js';
import { MODES } from '../shared/modes.js';
import { exerciseClips } from './render/actors.js';

const $ = (id) => document.getElementById(id);
const PROPAGANDA = [
  'Helix Dynamics: every second of your contract is a second of profit.',
  'Vantage Ordnance thanks you for your service. Your insurance is active.',
  'Remember: a terminated competitor is a market opportunity.',
  'Overclock is a registered trademark of a company that does not exist.',
  'Clear the Vault. The Vault is clear. Your bonus is pending.',
  'Work-life balance is a team building exercise. Deploy now.',
];

let profile = loadProfile();
let game = null;
let net = null;
let lastQueue = { kind: 'pvp', mode: 'tdm' };
let selectedClass = profile.lastClass || 'juggernaut';
let resultsTimer = null;

function showScreen(id) {
  for (const el of document.querySelectorAll('#ui > .screen')) el.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
}

function setStatus(text) { $('conn-status').textContent = text || ''; }

function persist() { profile = saveProfile(profile); }

// ---------- Hub ----------
function renderClassList() {
  $('class-list').innerHTML = CLASS_IDS.map((id) => {
    const c = CLASSES[id];
    const mob = c.abilities.Q ? c.abilities.Q.name : 'none';
    return `<div class="item ${id === selectedClass ? 'selected' : ''}" data-class="${id}"><div>${c.name}<small>${c.role} &middot; HP ${c.hp} &middot; Mobility: ${mob}</small></div><span class="badge">${id === selectedClass ? 'Equipped' : ''}</span></div>`;
  }).join('');
}

function renderLoadoutSelects() {
  const r = resolveLoadout(profile, selectedClass);
  const talents = availableTalents(selectedClass, profile.unlocked);
  $('talent-select').innerHTML = talents.map((t) => `<option value="${t.id}" ${t.id === r.talent ? 'selected' : ''}>${t.name}</option>`).join('');
  const variants = availableVariants(selectedClass, profile.unlocked);
  $('variant-select').innerHTML = variants.map((v) => `<option value="${v}" ${v === r.variant ? 'selected' : ''}>${VARIANTS[v].name}</option>`).join('');
  const talentDesc = talents.find((t) => t.id === r.talent);
  $('talent-select').title = talentDesc ? talentDesc.desc : '';
  for (const slot of ['trim', 'crest']) {
    const opts = availableCosmetics(slot, profile.unlocked);
    $(`${slot}-select`).innerHTML = opts.map((id) => `<option value="${id}" ${id === r.cosmetics[slot] ? 'selected' : ''}>${COSMETICS[id].name}</option>`).join('');
  }
}

function renderQueues() {
  const items = [
    ...Object.values(MODES).map((m) => ({ kind: 'pvp', mode: m.id, title: m.name, sub: `PvP &middot; 2&ndash;8 players, bots fill slots &middot; respawn 3s` })),
    { kind: 'raid', title: 'Raid: Vault Chamber', sub: `Co-op &middot; 3&ndash;5 players &middot; ${RAID_BOSSES.length} bosses &middot; race for clear time` },
    { kind: 'world', title: 'Open World: Sump Yard', sub: 'PvE zone &middot; 2 monster spawns &middot; aggro, leash, respawn' },
  ];
  $('queue-list').innerHTML = items.map((it, i) => `<div class="item ${lastQueue.kind === it.kind && lastQueue.mode === it.mode ? 'selected' : ''}" data-q="${i}"><div>${it.title}<small>${it.sub}</small></div><span class="badge">Queue</span></div>`).join('');
  $('queue-list').dataset.items = JSON.stringify(items);
}

function renderVendor() {
  const gear = Object.values(GEAR).map((g) => {
    const owned = profile.unlocked.includes(g.id);
    const cos = g.grants.cosmetic ? ` + cosmetic: ${COSMETICS[g.grants.cosmetic].name}` : '';
    return `<div class="item"><div>${g.name}<small>${CLASSES[g.classId].name} &middot; ${g.grants.talent ? 'adds talent option' : 'adds weapon variant'}${cos} &middot; no stat change</small></div><button data-unlock="${g.id}" ${owned ? 'disabled' : ''}>${owned ? 'Owned' : 'Requisition'}</button></div>`;
  }).join('');
  $('vendor-list').innerHTML = `<small>Placeholder vendor. No economy in v0.1, so requisitions are free.</small>${gear}`;
}

function renderHub() {
  renderClassList();
  renderLoadoutSelects();
  renderQueues();
  renderVendor();
}

function playLoadoutChange() {
  const r = { classId: selectedClass, talent: $('talent-select').value, variant: $('variant-select').value };
  profile.loadouts[selectedClass] = { talent: r.talent, variant: r.variant };
  profile.cosmetics = { trim: $('trim-select').value || 'trim_none', crest: $('crest-select').value || 'crest_none' };
  profile.lastClass = selectedClass;
  persist();
  return r;
}

async function deploy() {
  const { kind, mode, teamName } = lastQueue;
  $('hub-msg').textContent = 'Deploying...';
  const loadout = playLoadoutChange();
  const common = { name: profile.settings.name || 'Contractor', classId: loadout.classId, talentId: loadout.talent, variant: loadout.variant, profile: { unlocked: profile.unlocked, loadouts: profile.loadouts, cosmetics: profile.cosmetics } };
  try {
    await enterSession(async (n) => {
      if (kind === 'pvp') return n.joinOrCreate('pvp', { ...common, mode });
      if (kind === 'raid') return n.joinOrCreate('raid', { ...common, teamName: $('squad-name').value || 'Squad Alpha' });
      return n.joinOrCreate('world', common);
    }, { role: 'player', mapKind: kind });
  } catch (err) {
    $('hub-msg').textContent = `Deploy failed: ${err.message || err}`;
  }
}

// ---------- Sessions ----------
async function enterSession(join, { role }) {
  showScreen(null);
  $('loading').classList.remove('hidden');
  setStatus('Connecting...');
  if (net) net.leave();
  net = new Net();
  net.onStatus = (s) => setStatus(s === 'left' ? 'Disconnected' : s === 'connected' ? '' : s);
  net.on('snap', (s) => game.handleSnap(s))
    .on('role', (m) => onRole(m))
    .on('match_end', (m) => onMatchEnd(m))
    .on('chat', (m) => game.appendChat(m))
    .on('ability_result', (m) => { if (!m.ok && m.reason && !['cooldown', 'busy'].includes(m.reason)) game.toast(m.reason); })
    .on('class_result', () => {});
  pendingRole = role;
  await join(net);
  $('loading').classList.add('hidden');
}

let pendingRole = null;
let pendingMap = null;

function onRole(m) {
  if (m.role === 'player') {
    game.startSession({ net, role: m, mapId: m.kind === 'raid' ? 'vault' : m.kind === 'world' ? 'sump_yard' : 'arena' });
    game.setSpectatorBoard(false);
    game.setLoadout({ classId: selectedClass, talent: (profile.loadouts[selectedClass] || {}).talent || null });
  } else {
    game.startSession({ net, role: m, mapId: m.kind === 'raid' ? 'vault' : m.kind === 'world' ? 'sump_yard' : 'arena' });
    game.setSpectatorBoard(true);
  }
  setStatus('');
  $('hub-msg').textContent = '';
}

function onMatchEnd(m) {
  const body = $('results-body');
  const scores = m.scores ? `${m.scores[0] ?? ''} &ndash; ${m.scores[1] ?? ''}` : '';
  let text = '';
  if (m.raid) {
    text = `<div>${m.raid.team}: ${m.raid.clearTime != null ? `cleared in ${m.raid.clearTime.toFixed(1)}s` : 'instance ended'}</div><div>Wipes: ${m.raid.wipes} &middot; Attempts: ${m.raid.attempt}</div>`;
  } else {
    text = `<div>Winner: ${m.winnerName || 'Draw'}</div><div>Score ${scores}</div>`;
  }
  body.innerHTML = text;
  showScreen('screen-results');
  clearTimeout(resultsTimer);
  resultsTimer = setTimeout(returnToHub, 12000);
}

function returnToHub() {
  clearTimeout(resultsTimer);
  if (net) net.leave();
  if (game) game.endSession();
  showScreen('screen-hub');
  renderHub();
  setStatus('');
}

// ---------- Spectate ----------
async function refreshRooms() {
  const list = $('room-list');
  list.innerHTML = '<div class="tag">Loading...</div>';
  try {
    const { rooms } = await fetch('/api/rooms').then((r) => r.json());
    if (!rooms.length) { list.innerHTML = '<div class="tag">No live rooms. Deploy first.</div>'; return; }
    list.innerHTML = rooms.map((r) => `<div class="item"><div>${r.kind.toUpperCase()} ${r.mode ? '&middot; ' + (MODES[r.mode] ? MODES[r.mode].name : r.mode) : ''}<small>${r.humans} human(s) &middot; ${r.state}</small></div><button data-spectate="${r.roomId}">Spectate</button></div>`).join('');
  } catch (e) {
    list.innerHTML = '<div class="tag">Could not reach the server.</div>';
  }
}

async function spectateRoom(roomId) {
  await enterSession(async (n) => n.joinById(roomId, { spectator: true }), { role: 'spectator' });
}

// ---------- Keybinds ----------
let capturing = null;
function renderBinds() {
  $('bind-list').innerHTML = Object.keys(BIND_LABELS).map((a) => `<div class="item" data-bind="${a}"><div>${BIND_LABELS[a]}</div><span class="badge">${keyLabel(profile.binds[a]) || '-'}</span></div>`).join('');
}

// ---------- Settings ----------
function renderSettings() {
  $('set-name').value = profile.settings.name;
  $('set-volume').value = profile.settings.volume;
  $('set-fov').value = profile.settings.fov;
  $('set-nameplates').checked = profile.settings.nameplates;
  setVolume(profile.settings.volume);
}

// ---------- Boot ----------
function boot() {
  $('version-label').textContent = `v${versionInfo.version}`;
  document.title = `Overclock v${versionInfo.version}`;
  let i = 0;
  $('propaganda').textContent = PROPAGANDA[0];
  const rot = setInterval(() => { i = (i + 1) % PROPAGANDA.length; $('propaganda').textContent = PROPAGANDA[i]; }, 2500);
  game = new Game({
    canvas: $('gl'),
    getProfile: () => profile,
    onAction: (a) => {
      if (a === 'pause') { if (game.inMatch) $('pause-menu').classList.remove('hidden'); }
      if (a === 'settings-changed') persist();
    },
  });
  renderSettings();
  renderHub();
  setTimeout(() => {
    clearInterval(rot);
    showScreen('screen-main');
  }, 1500);

  document.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-go]');
    if (go) {
      const dest = go.dataset.go;
      if (dest === 'hub') { showScreen('screen-hub'); renderHub(); }
      else if (dest === 'spectate') { showScreen('screen-spectate'); refreshRooms(); }
      else if (dest === 'settings') { showScreen('screen-settings'); renderSettings(); }
      else if (dest === 'keybinds') { showScreen('screen-keybinds'); renderBinds(); }
      else if (dest === 'main') showScreen('screen-main');
      return;
    }
    const back = ev.target.closest('[data-back]');
    if (back) { showScreen('screen-main'); return; }
    const cls = ev.target.closest('[data-class]');
    if (cls) { selectedClass = cls.dataset.class; profile.lastClass = selectedClass; persist(); renderHub(); return; }
    const q = ev.target.closest('[data-q]');
    if (q) {
      const items = JSON.parse($('queue-list').dataset.items);
      const it = items[Number(q.dataset.q)];
      lastQueue = { kind: it.kind, mode: it.mode || null };
      profile.lastMode = it.mode || it.kind;
      persist();
      renderQueues();
      $('hub-msg').textContent = `Queued: ${it.title}. Press Deploy.`;
      return;
    }
    const un = ev.target.closest('[data-unlock]');
    if (un) { profile = unlockGear(profile, un.dataset.unlock); persist(); renderHub(); return; }
    const sp = ev.target.closest('[data-spectate]');
    if (sp) { spectateRoom(sp.dataset.spectate); return; }
    const b = ev.target.closest('[data-bind]');
    if (b) { capturing = b.dataset.bind; $('bind-list').querySelector(`[data-bind="${capturing}"] .badge`).textContent = 'press a key'; return; }
  });

  $('deploy').addEventListener('click', deploy);
  $('rooms-refresh').addEventListener('click', refreshRooms);
  $('talent-select').addEventListener('change', playLoadoutChange);
  $('variant-select').addEventListener('change', playLoadoutChange);
  $('trim-select').addEventListener('change', playLoadoutChange);
  $('crest-select').addEventListener('change', playLoadoutChange);
  $('results-hub').addEventListener('click', returnToHub);
  $('death-hub').addEventListener('click', returnToHub);
  $('pause-resume').addEventListener('click', () => $('pause-menu').classList.add('hidden'));
  $('pause-leave').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); returnToHub(); });
  $('pause-keybinds').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); showScreen('screen-keybinds'); renderBinds(); });
  $('pause-settings').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); showScreen('screen-settings'); renderSettings(); });
  $('bind-reset').addEventListener('click', () => { profile = resetBinds(profile); persist(); renderBinds(); });
  $('set-name').addEventListener('change', (e) => { profile.settings.name = e.target.value.slice(0, 20) || 'Contractor'; persist(); });
  $('set-volume').addEventListener('input', (e) => { profile.settings.volume = Number(e.target.value); setVolume(profile.settings.volume); persist(); });
  $('set-fov').addEventListener('input', (e) => { profile.settings.fov = Number(e.target.value); persist(); });
  $('set-nameplates').addEventListener('change', (e) => { profile.settings.nameplates = e.target.checked; persist(); });

  // Swap class on death: buttons send a class change that applies on respawn.
  $('swap-buttons').innerHTML = CLASS_IDS.map((id) => `<button data-swap="${id}">${CLASSES[id].name}</button>`).join('');
  $('swap-buttons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-swap]');
    if (!b || !net || !net.room) return;
    const id = b.dataset.swap;
    selectedClass = id;
    const r = resolveLoadout(profile, id);
    net.send('class', { classId: id, talentId: r.talent, variant: r.variant });
    game.toast(`Respawn as ${CLASSES[id].name}`);
  });

  window.addEventListener('keydown', (e) => {
    if (capturing) {
      e.preventDefault();
      if (e.code !== 'Escape') { profile = rebind(profile, capturing, e.code); persist(); }
      capturing = null;
      renderBinds();
      return;
    }
    if (e.target && e.target.id === 'chat-input') {
      if (e.code === 'Enter') {
        const text = e.target.value.trim();
        if (text && net) net.send('chat', { text });
        e.target.value = '';
        e.target.classList.add('hidden');
        e.target.blur();
      } else if (e.code === 'Escape') {
        e.target.value = '';
        e.target.classList.add('hidden');
        e.target.blur();
      }
    }
  });

  // Chat from the room.
  if (window.location.search.includes('spectate=')) {
    const id = new URLSearchParams(window.location.search).get('spectate');
    setTimeout(() => spectateRoom(id), 1600);
  }
}

boot();
// Debug hook used by the smoke test (read-only handles into the running client).
window.__overclock = { get game() { return game; }, get net() { return net; }, get profile() { return profile; }, clips: () => exerciseClips() };
