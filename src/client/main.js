// Client entry. Boot, menu flow (loading, main, settings, keybinds), the walkable concourse (hub) with its
// station terminals, queueing, and match or spectate sessions.
import './theme.css';
import './ui.css';
import versionInfo from '../../version.json' with { type: 'json' };
import { Game } from './game.js';
import { Net } from './net.js';
import { loadProfile, saveProfile, rebind, resetBinds, BIND_LABELS } from './profile.js';
import { CLASSES, CLASS_IDS } from '../shared/classes.js';
import { DRIVES } from '../shared/drive.js';
import { availableTalents, availableVariants, availableCosmetics, resolveLoadout, GEAR, VARIANTS, COSMETICS } from '../shared/unlocks.js';
import { applyReward, buy, OFFERS, rankFor, lootItem, lootSources, RANK_REWARDS, RARITIES, RARITY_NAME, MAX_RANK } from '../shared/progression.js';
import { BOSSES } from '../shared/encounters.js';
import { setVolume } from './audio.js';
import { music } from './music.js';
import { resultSting } from './musiccues.js';
import { keyLabel, rewardRows } from './hud.js';
import { INSTANCES, bossesOf } from '../shared/instances.js';
import { ARCHETYPE_LABEL } from '../shared/encounters.js';
import { progressText, fmtTime } from '../shared/progress.js';
import { MODES } from '../shared/modes.js';
import { exerciseClips } from './render/actors.js';
import { preloadModels } from './render/models.js';
let modelReport = null;

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
let sessionRewards = []; // reward summaries from this session, for the results screen
let inHub = false;
let roomsTimer = null;

function showScreen(id) {
  for (const el of document.querySelectorAll('#ui > .screen')) el.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
  if (id !== 'screen-hub') { $('screen-hub').classList.remove('overlay'); delete $('screen-hub').dataset.station; }
  if (id !== 'screen-spectate') { clearInterval(roomsTimer); roomsTimer = null; }
  if (game) game.uiBlocking = id === 'screen-hub';
  music.setScreen(musicScreen());
}

// The music follows the screen: results, a match (the concourse counts), or the menus.
function musicScreen() {
  if (!$('screen-results').classList.contains('hidden')) return 'results';
  return game && game.inMatch ? 'match' : 'menu';
}

function setStatus(text) { $('conn-status').textContent = text || ''; }

function persist() { profile = saveProfile(profile); }

// ---------- Hub ----------
function renderClassList() {
  $('class-list').innerHTML = CLASS_IDS.map((id) => {
    const c = CLASSES[id];
    const mob = c.abilities.Q ? c.abilities.Q.name : 'none';
    return `<div class="item ${id === selectedClass ? 'selected' : ''}" data-class="${id}"><div>${c.name}<small>${c.role} &middot; HP ${c.hp} &middot; Mobility: ${mob}</small><small class="drive-desc"><b>${DRIVES[id].name}:</b> ${DRIVES[id].desc}</small></div><span class="badge">${id === selectedClass ? 'Equipped' : ''}</span></div>`;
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

const PVP_SUB = {
  conquest: 'PvP &middot; 4v4, bots fill slots &middot; three lanes, minion waves, a turret per lane &middot; break a turret to expose their core, destroy it to win &middot; class locked',
  assault: 'PvP &middot; 4v4, bots fill slots &middot; attack a chain of objectives (plant a charge, destroy the power core, hold the vault terminal), then defend &middot; beat their result to win &middot; class locked',
  arena: 'PvP &middot; 3v3, bots fill slots &middot; one life per round, last team standing &middot; first to 3 rounds &middot; class locked',
};

function renderQueues() {
  const items = [
    ...Object.values(MODES).map((m) => ({ kind: 'pvp', mode: m.id, title: m.name, sub: PVP_SUB[m.id] || 'PvP &middot; 2&ndash;8 players, bots fill slots &middot; respawn 3s' })),
    ...Object.values(INSTANCES).filter((d) => d.kind === 'dungeon').map((d) => ({ kind: 'dungeon', instance: d.id, title: `Dungeon: ${d.name}`, sub: `PvE &middot; squad of up to ${d.max}, bots fill to ${d.size} &middot; hallways of trash, ${bossesOf(d).length} bosses (${bossesOf(d).map((b) => ARCHETYPE_LABEL[b.archetype].toLowerCase()).join(', ')})` })),
    ...Object.values(INSTANCES).filter((d) => d.kind === 'dungeon').map((d) => ({ kind: 'race', instance: d.id, title: `Dungeon Race: ${d.name}`, sub: 'Two squads race the same dungeon in mirrored wings &middot; bots fill both &middot; first full clear wins' })),
    ...Object.values(INSTANCES).filter((d) => d.kind === 'raid').map((d) => ({ kind: 'raid', instance: d.id, title: `Raid: ${d.name}`, sub: `${d.size} contractors, bots fill the group &middot; ${bossesOf(d).length} bosses, about 8 minutes each, a 12-minute final boss &middot; ${esc(d.blurb)}` })),
    { kind: 'world', title: 'Open World: Sump Yard', sub: 'PvE zone &middot; 2 monster spawns &middot; aggro, leash, respawn &middot; also through the concourse gate' },
  ];
  $('queue-list').innerHTML = items.map((it, i) => `<div class="item ${lastQueue.kind === it.kind && lastQueue.mode === it.mode && lastQueue.instance === it.instance ? 'selected' : ''}" data-q="${i}"><div>${it.title}<small>${it.sub}</small></div><span class="badge">Queue</span></div>`).join('');
  $('queue-list').dataset.items = JSON.stringify(items);
}

// ---------- Progression: rank strip, Requisitions, collection ----------
const SOURCE_NAME = { arena_crate: 'PvP match crate', zone_crate: 'Sump Yard contract crate', vendor_crate: 'Requisition crate' };
const sourceName = (t) => SOURCE_NAME[t] || (BOSSES[t] ? BOSSES[t].name : t);
const LOOT_IDS = [
  ...Object.keys(VARIANTS).filter((id) => VARIANTS[id].loot),
  ...Object.keys(COSMETICS).filter((id) => COSMETICS[id].rarity),
].sort((a, b) => RARITIES.indexOf(lootItem(a).rarity) - RARITIES.indexOf(lootItem(b).rarity) || lootItem(a).name.localeCompare(lootItem(b).name));

function whereFrom(id) {
  const out = lootSources(id).map(sourceName);
  for (const [r, rr] of Object.entries(RANK_REWARDS)) if (rr.item === id) out.unshift(`Rank ${r}`);
  return out;
}

function rankStrip() {
  const r = rankFor(profile.xp || 0);
  const pct = r.next ? Math.round((r.into / r.next) * 100) : 100;
  const owned = LOOT_IDS.filter((id) => profile.unlocked.includes(id)).length;
  return `<span class="rk-badge">${r.rank}</span><span class="rk-name">Rank ${r.rank}${r.rank >= MAX_RANK ? ' (max)' : ''}</span>`
    + `<span class="rk-bar"><i style="width:${pct}%"></i></span><span class="rk-xp">${r.next ? `${r.into} / ${r.next} XP` : 'Max rank'}</span>`
    + `<span class="rk-scrip">${profile.scrip || 0} scrip</span><span class="rk-coll">Collection ${owned}/${LOOT_IDS.length}</span>`;
}

function renderRank() { $('hub-rank').innerHTML = rankStrip(); }

function renderVendor(msg = '') {
  const rank = rankFor(profile.xp || 0).rank;
  const offer = (o, title, sub) => {
    const owned = o.kind === 'gear' && profile.unlocked.includes(o.id);
    const locked = rank < o.rank;
    const label = owned ? 'Owned' : locked ? `Rank ${o.rank}` : `${o.price} scrip`;
    const can = !owned && !locked && (profile.scrip || 0) >= o.price;
    return `<div class="item offer ${locked ? 'locked' : ''}"><div>${title}<small>${sub}</small></div><button data-buy="${o.id}" ${can ? '' : 'disabled'}>${label}</button></div>`;
  };
  const crate = offer(OFFERS.vendor_crate, 'Requisition crate', `One random cosmetic or variant from the stores. A duplicate is salvaged for scrip.`);
  const gear = Object.values(GEAR).map((g) => {
    const cos = g.grants.cosmetic ? ` + ${COSMETICS[g.grants.cosmetic].name}` : '';
    return offer(OFFERS[g.id], g.name, `${CLASSES[g.classId].name} &middot; ${g.grants.talent ? 'alternate talent' : 'weapon variant'}${cos} &middot; no stat change`);
  }).join('');
  const coll = LOOT_IDS.map((id) => {
    const it = lootItem(id);
    const have = profile.unlocked.includes(id);
    const kind = it.kind === 'variant' ? 'Weapon finish (any class)' : it.slot === 'crest' ? 'Helmet crest' : 'Armour trim';
    return `<div class="item coll r-${it.rarity} ${have ? 'have' : 'missing'}" data-loot="${id}"><div><span class="rname">${esc(it.name)}</span><small>${RARITY_NAME[it.rarity]} ${kind.toLowerCase()} &middot; ${esc(whereFrom(id).join(', '))}</small></div><span class="badge">${have ? 'Owned' : ''}</span></div>`;
  }).join('');
  $('vendor-list').innerHTML = `<div id="vendor-msg">${msg}</div>`
    + `<div class="sub-title">For sale</div>${crate}${gear}`
    + `<div class="sub-title">Collection</div><small>Cosmetics and variants only: nothing here changes a number. Earn them from bosses, crates and ranks.</small>${coll}`;
}

// A reward from the server: added to the profile and saved, shown as a toast, kept for the results screen.
function onReward(m) {
  const r = applyReward(profile, m);
  profile = r.profile;
  persist();
  sessionRewards.push(r.summary);
  renderHub(); // rank strip, vendor prices and the loadout lists pick up the new XP, scrip and items
  if (game) game.showLoot(r.summary);
  if (!$('screen-results').classList.contains('hidden')) renderResultsRewards();
}

function renderResultsRewards() {
  const el = $('results-rewards');
  if (!sessionRewards.length) { el.innerHTML = ''; return; }
  const r = rankFor(profile.xp || 0);
  const pct = r.next ? Math.round((r.into / r.next) * 100) : 100;
  const xp = sessionRewards.reduce((a, x) => a + x.xp, 0);
  const scrip = sessionRewards.reduce((a, x) => a + x.scrip + x.items.reduce((b, it) => b + (it.salvage || 0), 0) + x.ranks.reduce((b, rk) => b + rk.scrip, 0), 0);
  const rows = sessionRewards.map((x) => {
    const w = rewardRows(x);
    return `<div class="rw"><div class="rw-head"><span>${esc(w.head)}</span><b>${esc(w.gain)}</b></div>`
      + w.items.map((it) => `<div class="rw-item r-${it.rarity}${it.new ? ' new' : ''}"><span class="rname">${esc(it.name)}</span><small>${esc(it.sub)}</small></div>`).join('')
      + w.ranks.map((k) => `<div class="rw-rank">Rank ${k.rank}<small>${esc(k.sub)}</small></div>`).join('') + '</div>';
  }).join('');
  el.innerHTML = `<div class="rw-total"><span>+${xp} XP</span><span>+${scrip} scrip</span><span>Rank ${r.rank}</span><span class="rk-bar"><i style="width:${pct}%"></i></span></div>${rows}`;
}

function renderHub() {
  renderRank();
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

function commonJoin() {
  const loadout = playLoadoutChange();
  return { name: profile.settings.name || 'Contractor', classId: loadout.classId, talentId: loadout.talent, variant: loadout.variant, profile: { unlocked: profile.unlocked, loadouts: profile.loadouts, cosmetics: profile.cosmetics } };
}

async function deploy(override = null) {
  const { kind, mode, instance } = override || lastQueue;
  $('hub-msg').textContent = 'Deploying...';
  const common = commonJoin();
  inHub = false;
  try {
    await enterSession(async (n) => {
      if (kind === 'pvp') return n.joinOrCreate('pvp', { ...common, mode });
      if (kind === 'dungeon') return n.joinOrCreate('dungeon', { ...common, instance, teamName: $('squad-name').value || 'Squad Alpha' });
      if (kind === 'race') return n.joinOrCreate('race', { ...common, instance, teamName: $('squad-name').value || 'Contract Party' });
      if (kind === 'raid') return n.joinOrCreate('raid', { ...common, instance, teamName: $('squad-name').value || 'Raid Group' });
      return n.joinOrCreate('world', common);
    }, { role: 'player', mapKind: kind });
  } catch (err) {
    $('hub-msg').textContent = `Deploy failed: ${err.message || err}`;
    enterHub();
  }
}

// ---------- Concourse (walkable hub) ----------
async function enterHub() {
  inHub = true;
  try {
    await enterSession((n) => n.joinOrCreate('hub', commonJoin()), { role: 'player' });
  } catch (err) {
    // No hub room (server too old or unreachable): fall back to the terminal screen.
    inHub = false;
    $('loading').classList.add('hidden');
    showScreen('screen-hub');
    $('hub-msg').textContent = `Concourse offline: ${err.message || err}`;
  }
}

// A station terminal opens its panel over the concourse; the portal and the gate deploy.
function openStation(id) {
  if (id === 'portal') {
    if (!lastQueue || !lastQueue.kind) return openStation('queue');
    return deploy();
  }
  if (id === 'gate') return deploy({ kind: 'world' });
  if (id === 'hub') return returnToHub();
  if (id === 'spectate') {
    if (net) net.leave();
    if (game) game.endSession();
    inHub = false;
    showScreen('screen-spectate');
    refreshRooms();
    return;
  }
  renderHub();
  showScreen('screen-hub');
  $('screen-hub').classList.add('overlay');
  $('screen-hub').dataset.station = id;
  if (id === 'queue') $('hub-msg').textContent = 'Pick a queue, then Deploy here or walk to the Deploy Portal.';
}

function closeStation() {
  if ($('screen-hub').classList.contains('hidden')) return false;
  if (!$('screen-hub').classList.contains('overlay')) return false;
  showScreen(null);
  return true;
}

// ---------- Sessions ----------
async function enterSession(join, { role }) {
  showScreen(null);
  $('loading').classList.remove('hidden');
  setStatus('Connecting...');
  if (net) net.leave();
  net = new Net();
  net.onStatus = (s) => setStatus(s === 'left' ? 'Disconnected' : s === 'connected' ? '' : s);
  sessionRewards = [];
  net.on('snap', (s) => game.handleSnap(s))
    .on('reward', (m) => onReward(m))
    .on('role', (m) => onRole(m))
    .on('match_end', (m) => onMatchEnd(m))
    .on('chat', (m) => game.appendChat(m))
    .on('ability_result', (m) => {
      // Rejections worth telling the player about, in plain words; cooldown and busy are covered by the buffer.
      const REASON = { stunned: 'Stunned!', 'out of range': 'Out of range', 'no target': 'No target', 'invalid target': 'That is not a valid target' };
      if (!m.ok && m.reason && !['cooldown', 'busy', 'dead'].includes(m.reason)) game.toast(REASON[m.reason] || m.reason);
    })
    .on('class_result', (m) => { if (m && m.ok === false && m.reason && game) game.toast(m.reason); });
  pendingRole = role;
  await join(net);
  $('loading').classList.add('hidden');
}

let pendingRole = null;
let pendingMap = null;

const MAP_FOR_KIND = { dungeon: 'vault', race: 'vault_race', raid: 'helix_spire', world: 'sump_yard', hub: 'hub', pvp: 'arena' };

// PvP matches and races lock the class you deployed with; the death screen only offers a swap elsewhere.
const CLASS_LOCKED = new Set(['pvp', 'race']);

function onRole(m) {
  $('swap-buttons').classList.toggle('hidden', CLASS_LOCKED.has(m.kind));
  const mapId = m.map || MAP_FOR_KIND[m.kind] || 'arena';
  if (m.role === 'player') {
    game.startSession({ net, role: m, mapId });
    game.setSpectatorBoard(false);
    game.setLoadout({ classId: selectedClass, talent: (profile.loadouts[selectedClass] || {}).talent || null });
  } else {
    game.startSession({ net, role: m, mapId });
    // PvP broadcasts lead with the scoreboard; in a dungeon it would hide the fight (V still shows it).
    game.setSpectatorBoard(m.kind === 'pvp');
  }
  $('pause-leave').textContent = m.kind === 'hub' ? 'Leave to main menu' : 'Leave to concourse';
  setStatus('');
  $('hub-msg').textContent = '';
}

function onMatchEnd(m) {
  const body = $('results-body');
  const scores = m.scores ? `${m.scores[0] ?? ''} &ndash; ${m.scores[1] ?? ''}` : '';
  let text = '';
  if (m.race) {
    const r = m.race;
    text = `<div>${esc(r.winner ? `${r.winner} won the race in ${r.clearTime.toFixed(1)}s` : 'Race ended')}</div>`
      + r.raids.map((x) => `<div>${esc(progressText(x))}</div>`).join('');
  } else if (m.raid) {
    const x = m.raid;
    text = `<div>${esc(x.team)}: ${x.cleared ? `cleared ${esc(x.instanceName)} in ${fmtTime(x.clearTime)}` : 'instance ended'} &middot; wipes ${x.wipes}</div>`
      + (x.bossTimes || []).map((b) => `<div>${esc(b.name)}: ${fmtTime(b.fightTime)}${b.attempts > 1 ? ` (${b.attempts} pulls)` : ''}</div>`).join('');
  } else {
    text = `<div>Winner: ${m.winnerName || 'Draw'}</div><div>Score ${scores}</div>`;
  }
  body.innerHTML = text;
  renderResultsRewards();
  music.result(resultSting(m, game ? game.focusTeam() : null));
  showScreen('screen-results');
  clearTimeout(resultsTimer);
  resultsTimer = setTimeout(returnToHub, 12000);
}

function returnToHub() {
  clearTimeout(resultsTimer);
  if (net) net.leave();
  if (game) game.endSession();
  setStatus('');
  enterHub();
}

function leaveToMenu() {
  clearTimeout(resultsTimer);
  inHub = false;
  if (net) net.leave();
  if (game) game.endSession();
  showScreen('screen-main');
}

// ---------- Spectate ----------
const KIND_LABEL = { pvp: 'PvP', dungeon: 'Dungeon', race: 'Dungeon Race', raid: 'Raid', world: 'Open World' };

const progressLine = (p) => esc(progressText(p));

async function refreshRooms() {
  const list = $('room-list');
  if (!list.children.length) list.innerHTML = '<div class="tag">Loading...</div>';
  if (!roomsTimer) roomsTimer = setInterval(() => { if (!$('screen-spectate').classList.contains('hidden')) refreshRooms(); }, 2000);
  try {
    const { rooms } = await fetch('/api/rooms').then((r) => r.json());
    const shown = rooms.filter((r) => r.kind !== 'hub');
    if (!shown.length) { list.innerHTML = '<div class="tag">No live rooms. Start a bot run above, or deploy first.</div>'; return; }
    list.innerHTML = shown.map((r) => {
      const who = r.botOnly ? `bot run &middot; ${r.bots} bots` : `${r.humans} human(s) &middot; ${r.bots} bot(s)`;
      const race = r.race ? `<span class="progress">${esc(r.race.state === 'countdown' ? 'Countdown' : r.race.state === 'won' ? `${r.race.winner} won` : 'Race on')}</span>` : '';
      const prog = (r.progress || []).map((p) => `<span class="progress">${progressLine(p)}</span>`).join('');
      const stuck = r.stuckNow ? `<span class="progress stuck">${r.stuckNow} stuck right now</span>` : '';
      return `<div class="item" data-room-kind="${r.kind}"><div>${KIND_LABEL[r.kind] || r.kind} &middot; ${esc(r.title)}<small>${who} &middot; ${r.state}</small>${race}${prog}${stuck}</div><button data-spectate="${r.roomId}">Spectate</button></div>`;
    }).join('');
  } catch (e) {
    list.innerHTML = '<div class="tag">Could not reach the server.</div>';
  }
}

async function watchBotRun(kind) {
  try {
    const res = await fetch('/api/botrun', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind }) }).then((r) => r.json());
    if (!res.roomId) throw new Error(res.error || 'no room');
    await spectateRoom(res.roomId);
  } catch (e) {
    $('room-list').insertAdjacentHTML('afterbegin', `<div class="tag">Could not start a bot run: ${esc(e.message)}</div>`);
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
  $('set-music').value = profile.settings.music;
  $('set-fov').value = profile.settings.fov;
  $('set-nameplates').checked = profile.settings.nameplates;
  $('set-shake').value = profile.settings.shake;
  $('set-hitpause').checked = profile.settings.hitpause;
  $('set-numbers').checked = profile.settings.numbers;
  setVolume(profile.settings.volume);
  music.setVolume(profile.settings.music);
}

// ---------- Boot ----------
// Corporation logos: assets/textures/logo_helix.png and logo_vantage.png replace the menu's placeholder labels.
const LOGO_FILES = import.meta.glob('../../assets/textures/logo_*.{png,webp,svg}', { eager: true, query: '?url', import: 'default' });
function showLogos() {
  const spans = document.querySelectorAll('.logos .logo-ph');
  ['helix', 'vantage'].forEach((id, i) => {
    const url = Object.entries(LOGO_FILES).find(([p]) => p.includes(`logo_${id}.`));
    if (!url || !spans[i]) return;
    const img = document.createElement('img');
    img.className = 'logo-img';
    img.src = url[1];
    img.alt = spans[i].textContent.replace(/^\[LOGO PLACEHOLDER: |\]$/g, '');
    spans[i].replaceWith(img);
  });
}

async function boot() {
  showLogos();
  $('version-label').textContent = `v${versionInfo.version}`;
  document.title = `Overclock v${versionInfo.version}`;
  let i = 0;
  $('propaganda').textContent = PROPAGANDA[0];
  const rot = setInterval(() => { i = (i + 1) % PROPAGANDA.length; $('propaganda').textContent = PROPAGANDA[i]; }, 2500);
  // Final models (any .glb in assets/models/ or assets/characters/) load before the first scene is built.
  modelReport = await preloadModels();
  game = new Game({
    canvas: $('gl'),
    getProfile: () => profile,
    onAction: (a) => {
      if (a === 'pause') { if (game.inMatch) $('pause-menu').classList.remove('hidden'); }
      if (a === 'settings-changed') persist();
      if (a.startsWith('station:')) openStation(a.slice(8));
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
      if (dest === 'hub') returnToHub();
      else if (dest === 'spectate') { showScreen('screen-spectate'); refreshRooms(); }
      else if (dest === 'settings') { showScreen('screen-settings'); renderSettings(); }
      else if (dest === 'keybinds') { showScreen('screen-keybinds'); renderBinds(); }
      else if (dest === 'main') showScreen('screen-main');
      return;
    }
    const back = ev.target.closest('[data-back]');
    if (back) { showScreen('screen-main'); return; }
    const cls = ev.target.closest('[data-class]');
    if (cls) {
      selectedClass = cls.dataset.class;
      profile.lastClass = selectedClass;
      persist();
      renderHub();
      // On the concourse the new class shows at once.
      if (inHub && net && net.room) { const r = resolveLoadout(profile, selectedClass); net.send('class', { classId: selectedClass, talentId: r.talent, variant: r.variant }); game.setLoadout({ classId: selectedClass, talent: r.talent }); }
      return;
    }
    const q = ev.target.closest('[data-q]');
    if (q) {
      const items = JSON.parse($('queue-list').dataset.items);
      const it = items[Number(q.dataset.q)];
      lastQueue = { kind: it.kind, mode: it.mode || null, instance: it.instance || null };
      profile.lastMode = it.mode || it.kind;
      persist();
      renderQueues();
      $('hub-msg').textContent = `Queued: ${it.title}. Press Deploy.`;
      return;
    }
    const by = ev.target.closest('[data-buy]');
    if (by) {
      const res = buy(profile, by.dataset.buy);
      if (!res.ok) { renderVendor(`<span class="warn">${esc(res.reason)}</span>`); return; }
      profile = res.profile;
      persist();
      let msg = `Requisitioned: ${esc(OFFERS[by.dataset.buy].name)}`;
      if (res.summary) {
        const it = rewardRows(res.summary).items[0];
        msg = `<span class="r-${it.rarity} rname">${esc(it.name)}</span> <small>${esc(it.sub)}</small>`;
      }
      renderHub();
      renderVendor(msg);
      return;
    }
    const sp = ev.target.closest('[data-spectate]');
    if (sp) { spectateRoom(sp.dataset.spectate); return; }
    const b = ev.target.closest('[data-bind]');
    if (b) { capturing = b.dataset.bind; $('bind-list').querySelector(`[data-bind="${capturing}"] .badge`).textContent = 'press a key'; return; }
  });

  $('deploy').addEventListener('click', () => deploy());
  $('hub-close').addEventListener('click', () => { if (!closeStation()) showScreen('screen-main'); });
  $('rooms-refresh').addEventListener('click', refreshRooms);
  $('watch-bot-dungeon').addEventListener('click', () => watchBotRun('dungeon'));
  $('watch-bot-raid').addEventListener('click', () => watchBotRun('raid'));
  $('watch-bot-race').addEventListener('click', () => watchBotRun('race'));
  $('watch-bot-pvp').addEventListener('click', () => watchBotRun('pvp'));
  $('watch-bot-world').addEventListener('click', () => watchBotRun('world'));
  $('talent-select').addEventListener('change', playLoadoutChange);
  $('variant-select').addEventListener('change', playLoadoutChange);
  $('trim-select').addEventListener('change', playLoadoutChange);
  $('crest-select').addEventListener('change', playLoadoutChange);
  $('results-hub').addEventListener('click', returnToHub);
  $('death-hub').addEventListener('click', returnToHub);
  $('pause-resume').addEventListener('click', () => $('pause-menu').classList.add('hidden'));
  $('pause-leave').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); if (inHub) leaveToMenu(); else returnToHub(); });
  $('pause-keybinds').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); showScreen('screen-keybinds'); renderBinds(); });
  $('pause-settings').addEventListener('click', () => { $('pause-menu').classList.add('hidden'); showScreen('screen-settings'); renderSettings(); });
  $('bind-reset').addEventListener('click', () => { profile = resetBinds(profile); persist(); renderBinds(); });
  $('set-name').addEventListener('change', (e) => { profile.settings.name = e.target.value.slice(0, 20) || 'Contractor'; persist(); });
  $('set-volume').addEventListener('input', (e) => { profile.settings.volume = Number(e.target.value); setVolume(profile.settings.volume); persist(); });
  $('set-music').addEventListener('input', (e) => { profile.settings.music = Number(e.target.value); music.setVolume(profile.settings.music); persist(); });
  $('set-fov').addEventListener('input', (e) => { profile.settings.fov = Number(e.target.value); persist(); });
  $('set-nameplates').addEventListener('change', (e) => { profile.settings.nameplates = e.target.checked; persist(); });
  $('set-shake').addEventListener('input', (e) => { profile.settings.shake = Number(e.target.value); persist(); });
  $('set-hitpause').addEventListener('change', (e) => { profile.settings.hitpause = e.target.checked; persist(); });
  $('set-numbers').addEventListener('change', (e) => { profile.settings.numbers = e.target.checked; persist(); });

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
    if (e.code === 'Escape' && closeStation()) return;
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
window.__overclock = { get game() { return game; }, get net() { return net; }, get profile() { return profile; }, get inHub() { return inHub; }, clips: () => exerciseClips(), models: () => modelReport, music: () => music.status(), openStation, reward: (m) => onReward(m) };
