// Live observer: a plain page (/observe) and JSON (/api/observe) listing every room on the server with every
// bot, monster, boss and player in it: health, kills and deaths, and what each bot or monster is trying to do,
// with stuck ones flagged. The page refreshes itself every two seconds.
import { rooms, summary } from './registry.js';
import { CLASSES } from '../shared/classes.js';

const STUCK_HISTORY = 5;

export function observeRooms() {
  return [...rooms.values()].filter((r) => !r.ended && r.world).map((r) => {
    const w = r.world;
    const ents = [...w.entities.values()].filter((e) => e.kind !== 'dummy').map((e) => ({
      id: e.id, name: e.name, kind: e.kind, team: e.team, teamName: w.teamNames[e.team] || { '-1': 'Monsters', '-2': 'Bosses', '-3': 'Dummies' }[e.team] || null,
      class: e.classId ? CLASSES[e.classId].name : e.archetypeName || null,
      hp: Math.round(e.hp), maxHp: e.maxHp, alive: e.alive, kills: e.kills, deaths: e.deaths,
      x: Math.round(e.x * 10) / 10, z: Math.round(e.z * 10) / 10,
      intent: e.alive ? e.intent || null : `Respawning in ${Math.max(0, e.respawnTimer).toFixed(1)}s`,
      stuck: !!(e.stuck && e.alive),
    }));
    const stuckLog = w.log.items.filter((ev) => ev.type === 'stuck').slice(-STUCK_HISTORY);
    return { ...summary(r), time: Math.round(w.time), entities: ents, recentStuck: stuckLog };
  });
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function observePage(list) {
  const body = list.map((r) => {
    const prog = (r.progress || []).map((p) => `<div class="prog">${esc(p.team)}: ${p.cleared ? 'cleared' : `boss ${p.bossNumber}/${p.totalBosses} ${esc(p.boss)}, phase ${p.phase}, ${Math.round(p.hpFraction * 100)}%, wipes ${p.wipes}`}</div>`).join('');
    const rows = r.entities.sort((a, b) => (a.team - b.team) || a.name.localeCompare(b.name)).map((e) => `<tr class="${e.stuck ? 'stuck' : ''} ${e.alive ? '' : 'dead'}"><td>${esc(e.name)}</td><td>${esc(e.kind)}</td><td>${esc(e.teamName ?? e.team)}</td><td>${esc(e.class)}</td><td>${e.hp}/${e.maxHp}</td><td>${e.kills}/${e.deaths}</td><td>${e.x}, ${e.z}</td><td>${e.stuck ? '<b>STUCK</b> ' : ''}${esc(e.intent)}</td></tr>`).join('');
    const stuck = r.recentStuck.length ? `<div class="warn">Recent stuck episodes: ${r.recentStuck.map((s) => `${esc(s.name)} at (${s.x}, ${s.z}) "${esc(s.intent)}" t=${Math.round(s.t)}s`).join('; ')}</div>` : '';
    return `<section><h2>${esc(r.title)} <small>${esc(r.kind)} &middot; ${esc(r.state)} &middot; ${r.time}s &middot; ${r.humans} human(s), ${r.bots} bot(s)${r.botOnly ? ' &middot; bot run' : ''} &middot; room ${esc(r.roomId)}</small></h2>${prog}${stuck}
      <table><thead><tr><th>Name</th><th>Kind</th><th>Team</th><th>Class</th><th>HP</th><th>K/D</th><th>Position</th><th>Doing</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }).join('') || '<p>No live rooms.</p>';
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"><title>Overclock observer</title>
<style>body{font:13px system-ui,sans-serif;background:#0b1016;color:#e6eef7;margin:16px}h1{font-size:18px}h2{font-size:15px;margin:18px 0 4px}small{color:#8aa0b5;font-weight:400}
table{border-collapse:collapse;width:100%}td,th{padding:2px 8px;border-bottom:1px solid #1d2630;text-align:left}th{color:#8aa0b5}
tr.stuck td{color:#ff7a7a}tr.dead td{opacity:.45}.prog{color:#ffb35c}.warn{color:#ff7a7a;margin:4px 0}a{color:#00d1ff}</style></head>
<body><h1>Overclock live observer</h1><p><small>Every room on this server, refreshed every 2 seconds. JSON at <a href="/api/observe">/api/observe</a>. Spectate any room from the game's Broadcast Booth.</small></p>${body}</body></html>`;
}
