// In-match HUD, laid out like an esports broadcast so a player and an observer read the same screen: a scorebug
// at the top centre (teams, score, clock, objective state), the killfeed top right, team cards down the sides
// (class tag, name, health, drive, ultimate ready, respawn timer), and the unit frame at the bottom centre
// (health, drive, abilities with cooldown sweeps). The objective tracker (PvE, open world) sits on the right.
import { CLASSES, buildAbilities } from '../shared/classes.js';
import { TEAM_NAMES } from '../shared/teams.js';
import { ARCHETYPE_LABEL } from '../shared/encounters.js';
import { progressText } from '../shared/progress.js';
import { DRIVES, DRIVE_MAX } from '../shared/drive.js';
import { iconUrl, portraitUrl } from './hudart.js';
import { RARITY_NAME, lootItem } from '../shared/progression.js';

const $ = (id) => document.getElementById(id);
export const HOTBAR_KEYS = ['1', '2', '3', '4', '5', '6', 'Q'];

export function keyLabel(code) {
  if (!code) return '';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  return code.replace('Bracket', '[').replace(']', ']').replace('Backquote', '`');
}

// Two-letter class tags, as esports HUDs use hero icons: the same tag on cards, scoreboard and target frame.
export const CLASS_TAG = { juggernaut: 'JG', medic: 'MD', gunner: 'GN', breacher: 'BR' };
const tag = (e) => (e && e.c ? CLASS_TAG[e.c] || '' : e && e.k === 'boss' ? 'BS' : e && e.k === 'mob' ? 'MB' : '');

// Kill callouts: multi-kills (kills within 4 s of each other) outrank streaks (kills without dying).
export function killCallout(multi, streak) {
  const MULTI = { 2: 'Double Termination', 3: 'Triple Termination', 4: 'Quad Termination' };
  if (multi >= 2) return { text: MULTI[Math.min(4, multi)], tier: multi >= 3 ? 'gold' : 'silver' };
  const STREAK = { 5: 'Hostile Takeover', 10: 'Monopoly', 15: 'Market Crash' };
  if (STREAK[streak]) return { text: STREAK[streak], tier: 'gold' };
  return null;
}

// One reward, as lines for the loot toast and the results screen: the gain, each item (new or salvaged, in its
// rarity colour) and each rank reached.
export function rewardRows(summary) {
  const gain = [summary.xp ? `+${summary.xp} XP` : '', summary.scrip ? `+${summary.scrip} scrip` : ''].filter(Boolean).join(' \u00b7 ');
  const kindName = (it) => (it.kind === 'variant' ? 'weapon finish' : it.slot === 'crest' ? 'helmet crest' : 'armour trim');
  const items = (summary.items || []).map((it) => ({
    rarity: it.rarity,
    name: it.name,
    sub: it.new ? `New ${RARITY_NAME[it.rarity].toLowerCase()} ${kindName(it)}` : `Owned: salvaged for ${it.salvage} scrip`,
    via: it.via,
    new: it.new,
  }));
  const ranks = (summary.ranks || []).map((r) => {
    const it = r.item ? lootItem(r.item) : null;
    return { rank: r.rank, sub: [r.scrip ? `+${r.scrip} scrip` : '', it ? it.name : ''].filter(Boolean).join(' \u00b7 ') };
  });
  return { head: summary.label || 'Reward', gain, items, ranks };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Hud {
  constructor() {
    this.hotbarKey = '';
    this.abilities = {};
    this.announceTimer = 0;
    this.feedSeen = new Set();
    this.sbVals = {};
  }

  show(visible) { $('match-hud').classList.toggle('hidden', !visible); }

  setHotbar(classId, talentId, binds) {
    const key = `${classId}|${talentId}|${HOTBAR_KEYS.map((k) => binds[k] || '').join(',')}`;
    if (key === this.hotbarKey) return;
    this.hotbarKey = key;
    this.abilities = buildAbilities(classId, talentId);
    // Only the abilities the class has: no empty slots.
    const slots = HOTBAR_KEYS.filter((k) => this.abilities[k]).map((k) => {
      const def = this.abilities[k];
      const bind = keyLabel(binds[`ability_${k === 'Q' ? 'mobility' : k}`]);
      const icon = iconUrl(def.id);
      return `<div class="slot ${k === '6' ? 'ult' : k === 'Q' ? 'mob' : ''}" data-slot="${k}">${icon ? `<i class="icon" style="--icon:url('${icon}')"></i>` : ''}<i class="sweep"></i><span class="key">${bind}</span><span class="name">${esc(def.name)}</span><span class="cd"></span></div>`;
    });
    $('hotbar').innerHTML = slots.join('');
  }

  updateHotbar(cdLocal, far = new Set(), empowered = new Set()) {
    for (const el of document.querySelectorAll('#hotbar .slot')) {
      const k = el.dataset.slot;
      const rem = cdLocal[k] || 0;
      const def = this.abilities[k];
      const cdEl = el.querySelector('.cd');
      if (cdEl) cdEl.textContent = rem > 0.05 ? (rem >= 10 ? Math.ceil(rem) : rem.toFixed(1)) : '';
      // A cooldown sweep: the dark part shrinks as the ability comes back.
      el.style.setProperty('--cd', def && def.cooldown ? Math.min(1, rem / def.cooldown).toFixed(3) : 0);
      // A pulse when an ability comes off cooldown.
      const was = this.prevCd ? this.prevCd[k] || 0 : 0;
      if (was > 0.05 && rem <= 0) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready'); }
      el.classList.toggle('cooling', rem > 0);
      el.classList.toggle('far', far.has(k));
      el.classList.toggle('empowered', empowered.has(k));
    }
    this.prevCd = { ...cdLocal };
  }

  // The class drive meter above the hotbar: its name, the fill, a tick where spending starts, READY once it does.
  renderDrive(classId, value) {
    const el = $('drive-bar');
    const d = DRIVES[classId];
    if (!d || value === undefined) { el.classList.add('hidden'); this.driveKey = ''; return; }
    const v = Math.max(0, Math.min(DRIVE_MAX, value));
    const key = `${classId}|${Math.round(v)}`;
    if (key === this.driveKey) return;
    this.driveKey = key;
    el.className = `drive-${d.id} ${v >= d.min ? 'ready' : ''}`;
    const ready = v >= d.min ? 'READY' : '';
    el.innerHTML = `<span class="drive-name">${esc(d.name)}</span><div class="bar"><i style="width:${v}%"></i>${d.min < DRIVE_MAX ? `<b class="mark" style="left:${d.min}%"></b>` : ''}</div><span class="drive-val">${Math.round(v)} ${ready}</span>`;
  }

  // A burst on the drive bar when the meter is spent.
  flashDrive() {
    const el = $('drive-bar');
    el.classList.remove('spent'); void el.offsetWidth; el.classList.add('spent');
  }

  // The slot waiting in the input buffer (null clears it).
  markBuffered(key) {
    for (const el of document.querySelectorAll('#hotbar .slot')) el.classList.toggle('buffered', el.dataset.slot === key);
  }

  flashSlot(key) {
    const el = document.querySelector(`#hotbar .slot[data-slot="${key}"]`);
    if (!el) return;
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 120);
  }

  // The selected target: class tag, name, health with numbers, distance. Red edge for an enemy, green for an ally.
  renderTarget(t, meTeam, dist = 0) {
    const el = $('target-frame');
    if (!t || !t.a) { el.classList.add('hidden'); return; }
    const pct = Math.max(0, (t.hp / t.mhp) * 100);
    const rel = t.tm === meTeam ? 'friendly' : 'hostile';
    el.className = `target ${rel}`;
    const kind = t.c ? CLASSES[t.c].name : t.k === 'mob' ? 'Monster' : t.k === 'boss' ? 'Boss' : t.k;
    el.innerHTML = `<span class="ctag t${t.tm}">${tag(t)}</span><div class="t-body"><div class="t-name">${esc(t.n)}<em>${esc(kind)} &middot; ${dist.toFixed(0)} m</em></div>`
      + `<div class="hpbar"><i style="width:${pct.toFixed(1)}%"></i>${t.sh ? `<b class="shield" style="width:${Math.min(100, (t.sh / t.mhp) * 100).toFixed(1)}%"></b>` : ''}<span>${Math.max(0, t.hp)} / ${t.mhp}</span></div></div>`;
  }

  // Team cards down one side. opts: { title, team, meId, hideHp (an enemy team seen by a player) }.
  renderCards(id, players, opts = {}) {
    const el = $(id);
    if (!players || !players.length) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    const rows = players.map((p) => {
      const pct = Math.max(0, (p.hp / p.mhp) * 100);
      const ult = p.a && p.c && !(p.cd && p.cd['6'] > 0);
      const hp = opts.hideHp ? '' : `<div class="hpbar thin"><i style="width:${pct.toFixed(0)}%"></i>${p.sh ? `<b class="shield" style="width:${Math.min(100, (p.sh / p.mhp) * 100).toFixed(0)}%"></b>` : ''}</div>`
        + (p.dr !== undefined ? `<div class="drv c-${p.c}"><i style="width:${p.dr}%"></i></div>` : '');
      return `<div class="card t${p.tm} ${p.id === opts.meId ? 'me' : ''} ${p.a ? '' : 'down'}"><span class="ctag t${p.tm}">${tag(p)}</span>`
        + `<div class="c-body"><div class="c-name"><span>${esc(p.n)}</span>${p.a ? (ult && !opts.hideHp ? '<b class="ult" title="Ultimate ready"></b>' : '') : `<em>${Math.ceil(Math.max(0, p.rs || 0))}</em>`}</div>${hp}</div></div>`;
    }).join('');
    el.classList.toggle('many', players.length > 5);
    el.innerHTML = `${opts.title ? `<div class="cards-title t${opts.team}">${esc(opts.title)}</div>` : ''}${rows}`;
  }

  renderParty(players, meId, title = 'Squad', team = null) { this.renderCards('party-panel', players, { title, team, meId }); }

  // Vitals, bottom left (Unreal Tournament's big health number, Ratchet & Clank's portrait and segmented
  // health): portrait in team colour, name and class, health as a large number and as pips of 100, shield on top.
  // Built once per contractor and updated in place, so hits can flash and the number can bump.
  renderUnit(e) {
    const el = $('vitals');
    if (!e) { el.classList.add('hidden'); this.vitalsKey = ''; return; }
    el.classList.remove('hidden');
    const per = e.mhp > 2000 ? e.mhp / 20 : 100;
    const n = Math.ceil(e.mhp / per);
    const key = `${e.id}|${e.c}|${e.mhp}|${e.tm}`;
    if (key !== this.vitalsKey) {
      this.vitalsKey = key;
      this.vitalsHp = null;
      const pic = e.c ? portraitUrl(e.c) : null;
      el.className = `t${e.tm}`;
      el.innerHTML = `<div class="v-portrait">${pic ? `<img src="${pic}" alt="">` : ''}<span class="ctag t${e.tm}">${tag(e)}</span></div>`
        + `<div class="v-body"><div class="v-name">${esc(e.n)}<em>${esc(e.c ? CLASSES[e.c].name : '')}</em></div>`
        + `<div class="v-hp"><b class="v-num"></b><span class="v-max">/ ${e.mhp}</span><span class="v-sh"></span></div>`
        + `<div class="pips">${'<span><i></i></span>'.repeat(n)}</div><div class="v-shield"><i></i></div></div>`;
    }
    const hp = Math.max(0, e.hp);
    el.querySelector('.v-num').textContent = hp;
    el.querySelector('.v-sh').textContent = e.sh ? `+${e.sh}` : '';
    el.querySelector('.v-shield i').style.width = `${Math.min(100, ((e.sh || 0) / e.mhp) * 100).toFixed(1)}%`;
    const pips = el.querySelectorAll('.pips i');
    pips.forEach((p, i) => { p.style.width = `${(Math.max(0, Math.min(1, (hp - i * per) / per)) * 100).toFixed(0)}%`; });
    el.classList.toggle('low', e.a && hp / e.mhp < 0.3);
    el.classList.toggle('down', !e.a);
    // A hit flashes the frame red and shakes it; a heal flashes it green.
    if (this.vitalsHp !== null && hp !== this.vitalsHp) {
      const cls = hp < this.vitalsHp ? 'hit' : 'heal';
      el.classList.remove('hit', 'heal'); void el.offsetWidth; el.classList.add(cls);
    }
    this.vitalsHp = hp;
  }

  // The scorebug at the top centre. PvP: team names and scores in team colours around a countdown clock, with
  // the objective state (control points, flags) underneath. PvE: the instance, the clock and bosses down.
  renderScorebug(map, ctl, race) {
    const el = $('match-info');
    let html;
    let dyn = {};
    let late = false;
    if (map && map.safe) html = `<div class="sb-row solo"><span class="sb-title">${esc(map.name)}</span><span class="sb-tag">Safe zone</span></div>`;
    else if (ctl && ctl.kind === 'mode') {
      const s0 = Math.floor(ctl.scores[0]), s1 = Math.floor(ctl.scores[1]);
      const names = ctl.teams || TEAM_NAMES;
      const ar = ctl.arena;
      // Arena: the clock is the round's (or the prep countdown), the label names the round.
      const as = ctl.assault;
      const left = ar ? ar.timer : as ? as.timer : Math.max(0, (ctl.timeLimit || 0) - (ctl.matchTime || 0));
      dyn = { s0, s1, clock: ar && ar.phase !== 'fight' ? `0:0${Math.ceil(ar.timer)}` : fmtTime(left) };
      late = ar ? ar.phase === 'fight' && left < 15 : left < 30;
      html = `<div class="sb-row">`
        + `<div class="sb-team t0 ${s0 > s1 ? 'lead' : ''}"><span class="sb-name">${esc(names[0])}</span><span class="sb-score" data-f="s0"></span></div>`
        + `<div class="sb-mid"><span class="sb-clock" data-f="clock"></span><span class="sb-mode">${ctl.arena ? `Round ${ctl.arena.round} &middot; first to ${ctl.arena.roundsToWin}` : ctl.lanes ? 'Conquest &middot; lanes' : as ? (as.phase === 'attack' ? `Assault &middot; ${esc((ctl.teams || TEAM_NAMES)[as.attacker].split(' ')[0])} attack` : `Assault &middot; ${as.round === 0 ? 'starts' : 'swap'} in ${Math.ceil(as.timer)}`) : `${esc(ctl.modeName)}${ctl.limit ? ` &middot; ${ctl.limit}` : ''}`}</span></div>`
        + `<div class="sb-team t1 ${s1 > s0 ? 'lead' : ''}"><span class="sb-score" data-f="s1"></span><span class="sb-name">${esc(names[1])}</span></div></div>`
        + this.modeStrip(ctl);
      for (const p of ctl.points || []) dyn[`p:${p.id}`] = Math.min(100, (p.prog / 2) * 100);
      if (as) {
        dyn.objective = as.round === 0 ? 'Get ready' : as.phase !== 'attack' ? 'Swap sides' : as.current ? (as.planted ? `Charge planted \u00b7 ${Math.ceil(as.fuse)}s` : as.current) : 'Attack over';
        const cur = as.stages[as.stage];
        dyn['p:obj'] = cur && cur.kind === 'destroy' && as.power ? (1 - as.power.hp / as.power.mhp) * 100 : Math.min(100, ((as.planted ? as.defuse : as.prog) / (as.need || 1)) * 100);
      }
      if (ctl.lanes) {
        for (const t of [0, 1]) { const c = ctl.lanes.cores[t]; dyn[`core${t}`] = `${Math.round((c.hp / c.mhp) * 100)}%`; }
        dyn.wave = `Wave in ${Math.ceil(ctl.lanes.wave)}`;
      }
    } else if (ctl && ctl.kind === 'instance') {
      const kind = race ? 'Dungeon Race' : ctl.instanceKind === 'raid' ? 'Raid' : 'Dungeon';
      const clock = race && race.state === 'countdown' ? `0:0${Math.ceil(race.countdown)}` : fmtTime(ctl.raidTime);
      dyn = { clock, wipes: `Wipes ${ctl.wipes}`, bosses: `${ctl.bossesDown}/${ctl.totalBosses}` };
      html = `<div class="sb-row pve"><div class="sb-block"><span class="sb-kicker">${kind}</span><span class="sb-title">${esc(ctl.instanceName)}</span></div>`
        + `<div class="sb-mid"><span class="sb-clock" data-f="clock"></span><span class="sb-mode" data-f="wipes"></span></div>`
        + `<div class="sb-block"><span class="sb-kicker">Bosses</span><span class="sb-title sb-big" data-f="bosses"></span></div></div>`;
    } else if (ctl && ctl.kind === 'zone') html = `<div class="sb-row solo"><span class="sb-title">${esc(ctl.zone)}</span><span class="sb-tag">Open world</span></div>`;
    else html = `<div class="sb-row solo"><span class="sb-title">${esc(map ? map.name : '')}</span></div>`;
    if (html !== this.bugHtml) { this.bugHtml = html; el.innerHTML = html; }
    // Scores, clock and capture progress change in place; a changed score or boss count bumps.
    for (const [k, v] of Object.entries(dyn)) {
      if (k.startsWith('p:')) { const i = el.querySelector(`[data-p="${k.slice(2)}"] i`); if (i) i.style[i.parentElement.classList.contains('sb-objbar') ? 'width' : 'height'] = `${v.toFixed(0)}%`; continue; }
      const f = el.querySelector(`[data-f="${k}"]`);
      if (!f) continue;
      const text = String(v);
      if (f.textContent !== text) {
        const was = this.sbVals[k];
        f.textContent = text;
        if (k !== 'clock' && was !== undefined && was !== text) { f.classList.remove('bump'); void f.offsetWidth; f.classList.add('bump'); }
        this.sbVals[k] = text;
      }
    }
    const clockEl = el.querySelector('[data-f="clock"]');
    if (clockEl) clockEl.classList.toggle('late', late);
    // A scorebug with an objective strip is taller: the frames under it move down.
    $('match-hud').classList.toggle('sb-tall', html.includes('sb-strip'));
  }

  // Control points as pips in the owner's colour, filling while being captured; CTF flags at home, carried or dropped.
  modeStrip(ctl) {
    const flags = this.flags || {};
    const pts = (ctl.points || []).map((p) => `<span class="sb-pt o${p.owner === null ? 'n' : p.owner}" data-p="${esc(p.id)}"><i></i><b>${esc(p.id)}</b></span>`).join('');
    const fl = Object.entries(flags).map(([t, f]) => `<span class="sb-flag t${t} ${f.c ? 'carried' : f.d ? 'dropped' : 'home'}">&#9873;<em>${f.c ? 'Taken' : f.d ? 'Dropped' : 'Home'}</em></span>`).join('');
    // Arena: who is still standing on each side, and the round's phase between them.
    if (ctl.arena) {
      const a = ctl.arena;
      const size = this.arenaSize || Math.max(a.alive[0], a.alive[1], 1);
      const pips = (t) => Array.from({ length: size }, (_, i) => `<i class="sb-life t${t} ${i < a.alive[t] ? 'up' : 'down'}"></i>`).join('');
      const phase = a.phase === 'prep' ? `Round ${a.round} in ${Math.ceil(a.timer)}` : a.phase === 'fight' ? 'Fight' : a.last && a.last.winner !== null ? `${esc((ctl.teams || TEAM_NAMES)[a.last.winner])} take the round` : 'Round drawn';
      return `<div class="sb-strip arena"><span class="sb-lives">${pips(0)}</span><span class="sb-phase ${a.phase}">${phase}</span><span class="sb-lives">${pips(1)}</span></div>`;
    }
    // Assault: the attack's objectives in order (done, current, to come), the current one's progress, and in
    // the second round the result to beat.
    if (ctl.assault) {
      const A = ctl.assault;
      const pips = A.stages.map((x, i) => `<i class="sb-obj ${x.done ? 'done' : i === A.stage && A.phase === 'attack' ? 'now' : ''} t${A.attacker}">${i + 1}</i>`).join('');
      const beat = A.toBeat ? `<span class="sb-beat">To beat: ${A.toBeat.stages}/${A.stages.length}${A.toBeat.stages >= A.stages.length ? ` in ${fmtTime(A.toBeat.time)}` : ''}</span>` : '';
      return `<div class="sb-strip assault"><span class="sb-objs">${pips}</span><span class="sb-objbar" data-p="obj"><i></i></span><span class="sb-phase" data-f="objective"></span>${beat}</div>`;
    }
    // Conquest: each side's lane turrets (standing or down) and its core, shielded until a turret falls.
    if (ctl.lanes) {
      const L = ctl.lanes;
      const towers = (t) => ['top', 'mid', 'bot'].map((ln) => { const x = L.turrets.find((q) => q.team === t && q.lane === ln); return `<i class="sb-tower t${t} ${x && x.a ? 'up' : 'down'}" title="${ln}">${ln[0].toUpperCase()}</i>`; }).join('');
      const core = (t) => `<span class="sb-core t${t} ${L.cores[t].iv ? 'shielded' : 'exposed'} ${L.cores[t].a ? '' : 'down'}"><b data-f="core${t}"></b></span>`;
      return `<div class="sb-strip lanes"><span class="sb-towers">${core(0)}${towers(0)}</span><span class="sb-phase" data-f="wave"></span><span class="sb-towers">${towers(1)}${core(1)}</span></div>`;
    }
    return pts || fl ? `<div class="sb-strip">${pts}${fl}</div>` : '';
  }

  // The objective tracker on the right (PvE, open world, hub). PvP needs none: the scorebug carries it.
  // view: { ctl, race, raids, team } from Game.controllers(). map: the current map (for the hub's stations).
  renderObjective(snap, view = {}, map = null) {
    const ctl = view.ctl || {};
    const race = view.race || null;
    this.flags = snap.flags || {};
    let lines = [];
    let title = 'Objective';
    if (map && map.safe) {
      title = 'Stations';
      lines.push('<span class="muted">Walk up to a station and press E</span>');
      for (const st of map.stations || []) lines.push(esc(st.label));
    } else if (ctl.kind === 'mode') {
      $('objective-panel').classList.add('hidden');
      $('broadcast-bug').classList.add('hidden');
      return;
    } else if (ctl.kind === 'instance') {
      // The boss frame shows the fight itself (health, phase, casts); the tracker says what to do next.
      if (ctl.cleared) lines.push(`<b>Cleared in ${fmtTime(ctl.clearTime)}</b>`);
      else if (!ctl.engaged) {
        lines.push(`<b>${ctl.stage && ctl.stage !== 'boss' ? `Clear ${esc(ctl.stage)}: ${ctl.trashLeft} left` : `Move up to ${esc(ctl.boss)}`}</b>`);
        lines.push(`<span class="muted">Next: boss ${ctl.bossNumber}/${ctl.totalBosses} ${esc(ctl.boss)} &middot; ${esc(ARCHETYPE_LABEL[ctl.archetype] || '')}</span>`);
      } else {
        lines.push(`<b>Defeat ${esc(ctl.boss)}</b> <span class="muted">boss ${ctl.bossNumber}/${ctl.totalBosses}</span>`);
        lines.push(`<span class="muted">${esc(ARCHETYPE_LABEL[ctl.archetype] || '')}${ctl.section ? ` &middot; ${esc(ctl.section)}` : ''}${ctl.enrageAt ? ` &middot; enrage in ${fmtTime(Math.max(0, ctl.enrageAt - ctl.fightTime))}` : ''}</span>`);
        if (ctl.split) lines.push(`Split: ${ctl.split.map((x) => `${x.side} ${x.alive ? `${Math.round(x.hp * 100)}%` : 'down'}`).join(' / ')}${view.myGroup ? ` &middot; <b>you: ${esc(view.myGroup)}</b>` : ''}`);
      }
      if (ctl.sim && !ctl.cleared) lines.push(`<span class="muted">Simulation: ${esc(ctl.sim)}</span>`);
      if (race) {
        lines.push(`<span class="muted">${esc(raceText(race))}</span>`);
        for (const r of view.raids || []) {
          if (r.squad === ctl.squad) continue;
          lines.push(`vs ${esc(progressText(r))}`);
        }
      }
    } else if (ctl.kind === 'zone') {
      title = 'Contracts';
      for (const c of ctl.contracts) lines.push(`<span class="${c.done >= c.goal ? 'done' : ''}">${esc(c.name)} ${c.done}/${c.goal}</span>`);
      if (ctl.cycles) lines.push(`Contracts completed: ${ctl.cycles}`);
    }
    $('objective-panel').classList.toggle('hidden', !lines.length);
    $('objective-panel').innerHTML = `<div class="tr-title">${esc(title)}</div>` + lines.map((l) => `<div>${l}</div>`).join('');
    // Dungeons, races and the raid are broadcast tournament events: a LIVE bug at the top of the screen.
    const bug = ctl.kind === 'instance' && !(map && map.safe);
    $('broadcast-bug').classList.toggle('hidden', !bug);
    if (bug) $('bug-text').textContent = 'Overclock Invitational';
  }

  renderKillfeed(feed) {
    // Esports killfeed: killer and victim in their team colours either side of what did it.
    const html = feed.slice(-5).map((k) => `<div class="kf ${k.me ? 'mine' : ''}"><span class="kt-${k.killerTeam ?? 'x'}">${esc(k.killer)}</span><span class="kw">${esc(k.weapon)}</span><span class="kt-${k.victimTeam}">${esc(k.victim)}</span></div>`).join('');
    $('killfeed').innerHTML = html;
  }

  announce(text, cls = '') {
    const el = $('announcer');
    el.className = `announce ${cls}`;
    void el.offsetWidth;
    el.classList.add('pop');
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => { el.style.opacity = '0'; }, 1600);
  }

  // Loot toast, right of centre: what a reward gave, items in rarity colour. Stays 7 s; at most three stack.
  showLoot(summary) {
    const box = $('loot-feed');
    if (!box) return;
    const r = rewardRows(summary);
    const card = document.createElement('div');
    const best = r.items.reduce((b, it) => (['common', 'rare', 'epic', 'legendary'].indexOf(it.rarity) > ['common', 'rare', 'epic', 'legendary'].indexOf(b) ? it.rarity : b), 'common');
    card.className = `loot-card r-${r.items.length ? best : 'none'}`;
    card.innerHTML = `<div class="lc-head"><span>${esc(r.head)}</span><b>${esc(r.gain)}</b></div>`
      + r.items.map((it) => `<div class="lc-item r-${it.rarity}${it.new ? ' new' : ''}"><span class="lc-name">${esc(it.name)}</span><small>${esc(it.sub)}</small></div>`).join('')
      + r.ranks.map((x) => `<div class="lc-rank"><span>Rank ${x.rank}</span><small>${esc(x.sub)}</small></div>`).join('');
    box.appendChild(card);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => card.classList.add('out'), 6400);
    setTimeout(() => card.remove(), 7000);
  }

  // Scoreboard: one table per team side by side in PvP (team colour header with its score), one table in PvE.
  renderScoreboard(ents, ctl, teams) {
    const all = ents.filter((e) => e.k === 'player' || e.k === 'bot');
    const table = (rows) => `<table><thead><tr><th></th><th>Name</th><th>K</th><th>D</th><th>Score</th></tr></thead><tbody>${rows.sort((a, b) => b.score - a.score).map((e) => `<tr class="t${e.tm} ${e.a ? '' : 'down'}"><td><span class="ctag t${e.tm}">${tag(e)}</span></td><td>${esc(e.n)}</td><td>${e.kills}</td><td>${e.deaths}</td><td>${e.score}</td></tr>`).join('')}</tbody></table>`;
    if (ctl && ctl.kind === 'mode') {
      const side = (t) => `<div class="sb-side"><div class="sb-head t${t}"><span>${esc(teams[t])}</span><b>${Math.floor(ctl.scores[t])}</b></div>${table(all.filter((e) => e.tm === t))}</div>`;
      return `<div class="sb-sides">${side(0)}${side(1)}</div>`;
    }
    return table(all);
  }

  renderChat(lines) {
    $('chat-log').innerHTML = lines.slice(-8).map((l) => `<div><b class="t${l.team}">${esc(l.from)}</b>: ${esc(l.text)}</div>`).join('');
    $('chat-log').scrollTop = $('chat-log').scrollHeight;
  }

  setCast(c) {
    const el = $('cast-bar');
    if (!c) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<div class="cast-name">${esc(c.n)}</div><div class="bar cast"><i style="width:${Math.min(100, (1 - c.r / c.t) * 100)}%"></i></div>`;
  }

  // The boss frame at the top centre: name, health with a tick at each phase threshold, the phase, what it is
  // casting (a bar that fills as the wind-up runs out), shield or exposed state with the adds left, and enrage.
  renderBoss(f) {
    const el = $('boss-frame');
    $('match-hud').classList.toggle('has-boss', !!f);
    if (!f) { if (this.bossHtml) { el.classList.add('hidden'); el.innerHTML = ''; this.bossHtml = ''; } return; }
    const ticks = f.ticks.map((t) => `<b class="tick" style="left:${(t * 100).toFixed(1)}%"></b>`).join('');
    const state = f.state ? `<span class="boss-state ${f.state.key}">${esc(f.state.text)}${f.state.key === 'shielded' && f.adds ? ` · ${f.adds} left` : ''}</span>` : '';
    const cast = f.cast
      ? `<div class="boss-cast"><div class="bar"><i style="width:${(f.cast.frac * 100).toFixed(0)}%"></i></div><span>${esc(f.cast.name)}${f.cast.hint ? ` · ${esc(f.cast.hint)}` : ''}</span><em>${f.cast.rem.toFixed(1)}s</em></div>`
      : '';
    const html = `<div class="boss-head"><span class="boss-name">${esc(f.name)}</span>`
      + `${f.phases > 1 ? `<span class="boss-phase">Phase ${f.phase}/${f.phases}</span>` : ''}`
      + `${f.enraged ? '<span class="boss-enrage">ENRAGED</span>' : ''}</div>`
      + `<div class="bar boss-hp ${f.state ? f.state.key : ''}"><i style="width:${(f.hp * 100).toFixed(1)}%"></i>${ticks}<em>${Math.ceil(f.hp * 100)}%</em></div>`
      + state + cast;
    if (html === this.bossHtml) return;
    this.bossHtml = html;
    el.innerHTML = html;
    el.classList.remove('hidden');
  }

  // Standing in a telegraph: red screen edges and a callout saying what to do. A personal callout (marked, tank
  // buster) shows in its own colour with a countdown.
  setDanger(d) {
    const v = $('danger-vignette'), c = $('callout');
    const key = d ? `${d.kind}|${d.text}|${d.rem.toFixed(1)}` : '';
    if (key === this.dangerKey) return;
    this.dangerKey = key;
    v.className = d ? `on ${d.kind}` : '';
    c.className = d ? d.kind : 'hidden';
    c.textContent = d ? (d.rem > 0.05 ? `${d.text} · ${d.rem.toFixed(1)}s` : d.text) : '';
  }

  // Death screen, esports style: ELIMINATED, who did it and with what (class tag, name, their health left),
  // and a large redeploy countdown. killer: { n, tm, c, k, weapon, hp, mhp } or null.
  // watching: in a one-life round, the teammate the camera follows (null when nobody is left).
  setDeath(seconds, visible, killer = null, oneLife = false, watching = null) {
    const el = $('death-overlay');
    el.classList.toggle('hidden', !visible);
    if (!visible) return;
    el.classList.toggle('one-life', oneLife);
    el.querySelector('.respawn').innerHTML = oneLife
      ? `<span>Out for this round</span><b class="watch">${watching ? `Watching ${esc(watching)}` : 'Next round soon'}</b>`
      : `<span>Redeploying in</span><b>${Math.max(0, seconds).toFixed(1)}</b>`;
    const k = killer
      ? `<div class="by">Eliminated by</div><div class="killer"><span class="ctag t${killer.tm}">${tag(killer) || '??'}</span><b class="kt-${killer.tm ?? 'x'}">${esc(killer.n)}</b><span class="kw">${esc(killer.weapon)}</span>${killer.hp !== null && killer.hp !== undefined ? `<div class="hpbar thin"><i style="width:${Math.max(0, (killer.hp / killer.mhp) * 100).toFixed(0)}%"></i></div>` : ''}</div>`
      : '';
    const html = `<div class="elim-title">Eliminated</div>${k}`;
    if (html !== this.deathHtml) { this.deathHtml = html; el.querySelector('.elim').innerHTML = html; }
  }
}

function raceText(race) {
  if (race.state === 'countdown') return `Race starts in ${Math.ceil(race.countdown)}`;
  if (race.state === 'won') return `${race.winner} won the race`;
  if (race.state === 'running') return 'First full clear wins';
  return 'Waiting for contractors';
}

export function fmtTime(s) {
  s = Math.max(0, Math.floor(s || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
