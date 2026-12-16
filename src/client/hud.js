// In-match HUD. Neverwinter layout: hotbar at the bottom, target frame at the top centre, party on the left,
// objective and quest tracker on the right, chat at the bottom. UT-style scoreboard and announcer.
import { CLASSES, buildAbilities } from '../shared/classes.js';
import { TEAM_NAMES } from '../shared/teams.js';
import { ARCHETYPE_LABEL } from '../shared/encounters.js';
import { progressText } from '../shared/progress.js';
import { DRIVES, DRIVE_MAX } from '../shared/drive.js';

const $ = (id) => document.getElementById(id);
export const HOTBAR_KEYS = ['1', '2', '3', '4', '5', '6', 'Q'];

export function keyLabel(code) {
  if (!code) return '';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  return code.replace('Bracket', '[').replace(']', ']').replace('Backquote', '`');
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Hud {
  constructor() {
    this.hotbarKey = '';
    this.abilities = {};
    this.announceTimer = 0;
    this.feedSeen = new Set();
  }

  show(visible) { $('match-hud').classList.toggle('hidden', !visible); }

  setHotbar(classId, talentId, binds) {
    const key = `${classId}|${talentId}|${HOTBAR_KEYS.map((k) => binds[k] || '').join(',')}`;
    if (key === this.hotbarKey) return;
    this.hotbarKey = key;
    this.abilities = buildAbilities(classId, talentId);
    const slots = HOTBAR_KEYS.map((k) => {
      const def = this.abilities[k];
      const bind = keyLabel(binds[`ability_${k === 'Q' ? 'mobility' : k}`]);
      if (!def) return `<div class="slot empty" data-slot="${k}"><span class="key">${bind}</span><span class="name">&mdash;</span></div>`;
      return `<div class="slot" data-slot="${k}"><span class="key">${bind}</span><span class="name">${esc(def.name)}</span><span class="cd"></span></div>`;
    });
    $('hotbar').innerHTML = slots.join('');
  }

  updateHotbar(cdLocal, far = new Set(), empowered = new Set()) {
    for (const el of document.querySelectorAll('#hotbar .slot')) {
      const k = el.dataset.slot;
      const rem = cdLocal[k] || 0;
      const def = this.abilities[k];
      const cdEl = el.querySelector('.cd');
      if (cdEl) cdEl.textContent = rem > 0 ? rem.toFixed(1) : '';
      // A pulse when an ability comes off cooldown.
      const was = this.prevCd ? this.prevCd[k] || 0 : 0;
      if (was > 0.05 && rem <= 0) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready'); }
      el.classList.toggle('cooling', rem > 0);
      el.classList.toggle('far', far.has(k));
      el.classList.toggle('empowered', empowered.has(k));
      el.classList.toggle('ult', !!def && k === '6');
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

  renderTarget(t, meTeam, dist = 0) {
    const el = $('target-frame');
    if (!t) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const pct = Math.max(0, Math.round((t.hp / t.mhp) * 100));
    const rel = t.tm === meTeam ? 'friendly' : 'hostile';
    el.className = `panel target ${rel}`;
    el.innerHTML = `<div class="t-name">${esc(t.n)}</div><div class="bar"><i style="width:${pct}%"></i></div><div class="t-sub">${esc(t.c ? CLASSES[t.c].name : t.k)} &middot; ${t.hp}/${t.mhp} &middot; ${dist.toFixed(0)} m</div>`;
  }

  renderParty(players, meId) {
    $('party-panel').innerHTML = `<div class="panel-title">Squad</div>` + players.map((p) => {
      const pct = Math.max(0, Math.round((p.hp / p.mhp) * 100));
      return `<div class="member ${p.id === meId ? 'me' : ''} ${p.a ? '' : 'down'}"><div class="m-name">${esc(p.n)}</div><div class="bar small"><i style="width:${pct}%"></i></div></div>`;
    }).join('');
  }

  // view: { ctl, race, raids, team } from Game.controllers(). map: the current map (for the hub's stations).
  renderObjective(snap, view = {}, map = null) {
    const ctl = view.ctl || {};
    const race = view.race || null;
    let lines = [];
    if (map && map.safe) {
      lines.push(`<b>${esc(map.name)}</b>`);
      lines.push('<span class="muted">Walk up to a station and press E</span>');
      for (const st of map.stations || []) lines.push(esc(st.label));
    } else if (ctl.kind === 'mode') {
      lines.push(`<b>${esc(ctl.modeName)}</b>`);
      lines.push(`${esc(TEAM_NAMES[0])} ${Math.floor(ctl.scores[0])} &ndash; ${Math.floor(ctl.scores[1])} ${esc(TEAM_NAMES[1])}`);
      if (ctl.points && ctl.points.length) lines.push(ctl.points.map((p) => `${p.id}: ${p.owner === null ? 'neutral' : TEAM_NAMES[p.owner]}`).join(' | '));
      if (snap.flags && Object.keys(snap.flags).length) lines.push(Object.entries(snap.flags).map(([t, f]) => `Flag ${TEAM_NAMES[t]}: ${f.c ? 'carried' : f.d ? 'dropped' : 'home'}`).join(' | '));
      lines.push(`Time ${fmtTime(ctl.matchTime)} / ${fmtTime(ctl.timeLimit)}`);
    } else if (ctl.kind === 'instance') {
      lines.push(`<b>${race ? 'Dungeon Race' : ctl.instanceKind === 'raid' ? 'Raid' : 'Dungeon'}: ${esc(ctl.instanceName)}</b>`);
      lines.push(esc(ctl.team));
      if (ctl.sim && !ctl.cleared) lines.push(`<span class="muted">Simulation: ${esc(ctl.sim)}</span>`);
      if (ctl.cleared) lines.push(`Cleared in ${fmtTime(ctl.clearTime)}`);
      else if (!ctl.engaged) {
        lines.push(ctl.stage && ctl.stage !== 'boss' ? `Clear ${esc(ctl.stage)}: ${ctl.trashLeft} left` : `Move up to ${esc(ctl.boss)}`);
        lines.push(`<span class="muted">Next: boss ${ctl.bossNumber}/${ctl.totalBosses} ${esc(ctl.boss)} (${esc(ARCHETYPE_LABEL[ctl.archetype] || '')})</span>`);
      } else {
        lines.push(`Boss ${ctl.bossNumber}/${ctl.totalBosses}: ${esc(ctl.boss)} &middot; ${esc(ARCHETYPE_LABEL[ctl.archetype] || '')}`);
        lines.push(`Phase ${ctl.phase}${ctl.section ? ` &middot; ${esc(ctl.section)}` : ''} &middot; HP ${Math.round((ctl.hpFraction || 0) * 100)}%${ctl.shielded ? ' &middot; shielded' : ''}${ctl.enraged ? ' &middot; <b>ENRAGED</b>' : ''}`);
        lines.push(`Fight ${fmtTime(ctl.fightTime)}${ctl.enrageAt ? ` / enrage ${fmtTime(ctl.enrageAt)}` : ''}${ctl.adds ? ` &middot; adds ${ctl.adds}` : ''}`);
        if (ctl.split) lines.push(`Split: ${ctl.split.map((x) => `${x.side} ${x.alive ? `${Math.round(x.hp * 100)}%` : 'down'}`).join(' / ')}${view.myGroup ? ` &middot; <b>you: ${esc(view.myGroup)}</b>` : ''}`);
      }
      lines.push(`Bosses down ${ctl.bossesDown}/${ctl.totalBosses} &middot; Wipes ${ctl.wipes} &middot; ${fmtTime(ctl.raidTime)}`);
      if (race) {
        lines.push(`<span class="muted">${esc(raceText(race))}</span>`);
        for (const r of view.raids || []) {
          if (r.squad === ctl.squad) continue;
          lines.push(`vs ${esc(progressText(r))}`);
        }
      }
    } else if (ctl.kind === 'zone') {
      lines.push(`<b>${esc(ctl.zone)}</b>`);
      lines.push('<span class="muted">Contracts</span>');
      for (const c of ctl.contracts) lines.push(`<span class="${c.done >= c.goal ? 'done' : ''}">${esc(c.name)} ${c.done}/${c.goal}</span>`);
      if (ctl.cycles) lines.push(`Contracts completed: ${ctl.cycles}`);
    } else {
      lines.push('<b>Open world</b>');
    }
    $('objective-panel').innerHTML = `<div class="panel-title">Objective</div>` + lines.map((l) => `<div>${l}</div>`).join('');
    // Dungeons, races and the raid are broadcast tournament events: a LIVE bug at the top of the screen.
    const bug = ctl.kind === 'instance' && !(map && map.safe);
    $('broadcast-bug').classList.toggle('hidden', !bug);
    if (bug) $('bug-text').textContent = `Overclock Invitational · ${race ? 'Dungeon Race' : ctl.instanceKind === 'raid' ? 'Raid' : 'Dungeon'}: ${ctl.instanceName}${ctl.sim ? ` · ${ctl.sim}` : ''}`;
  }

  renderKillfeed(feed) {
    const html = feed.slice(-6).map((k) => `<div class="kf"><span class="kt-${k.killerTeam ?? 'x'}">${esc(k.killer)}</span> <span class="kw">[${esc(k.weapon)}]</span> <span class="kt-${k.victimTeam}">${esc(k.victim)}</span></div>`).join('');
    $('killfeed').innerHTML = html;
  }

  announce(text, cls = '') {
    const el = $('announcer');
    el.className = `announce ${cls}`;
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => { el.style.opacity = '0'; }, 1600);
  }

  renderScoreboard(ents, ctl, teams) {
    const rows = ents.filter((e) => e.k === 'player' || e.k === 'bot').sort((a, b) => b.score - a.score);
    const header = ctl && ctl.kind === 'mode' ? `<div class="sb-score">${esc(teams[0])} ${Math.floor(ctl.scores[0])} &ndash; ${Math.floor(ctl.scores[1])} ${esc(teams[1])}</div>` : '';
    const body = rows.map((e) => `<tr class="t${e.tm}"><td>${esc(e.n)}</td><td>${esc(e.c ? CLASSES[e.c].name : '')}</td><td>${e.kills}</td><td>${e.deaths}</td><td>${e.score}</td></tr>`).join('');
    return `${header}<table><thead><tr><th>Name</th><th>Class</th><th>K</th><th>D</th><th>Score</th></tr></thead><tbody>${body}</tbody></table>`;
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

  setDeath(seconds, visible) {
    const el = $('death-overlay');
    el.classList.toggle('hidden', !visible);
    if (visible) el.querySelector('.respawn').textContent = `Redeploying in ${Math.max(0, seconds).toFixed(1)}s`;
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
