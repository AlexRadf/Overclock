// Headless smoke test. Connects two clients, plays one TDM match with bots, runs a raid through its phase transitions,
// and checks the version label, the spectator HUD, the full hub loop, the leaderboard cut and keybind persistence.
// Screenshots go to screenshots/. Exit code 0 means every check passed.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'colyseus.js';
import { createGameServer } from '../src/server/app.js';
import { records, leaderboard } from '../src/server/registry.js';

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(here, '..', 'screenshots');
mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(50);
  }
  throw new Error(`timed out: ${label}`);
}

const srv = await createGameServer({ port: 0, fastForward: true });
const base = `http://localhost:${srv.port}`;
const url = `ws://localhost:${srv.port}`;

// ---------- 1. Version label and build ----------
const ver = await fetch(`${base}/api/version`).then((r) => r.json());
check('version file reads v0.1.0', ver.version === '0.1.0', ver.version);

// ---------- 2. Two clients connect; TDM match with bots runs to completion with no player input ----------
{
  const spectator = await new Client(url).joinOrCreate('pvp', { mode: 'tdm', stepsPerTick: 200, slots: 8, spectator: true });
  let end = null;
  let snaps = 0;
  let firstEnts = 0;
  spectator.onMessage('snap', (m) => { snaps++; firstEnts = Math.max(firstEnts, m.ents.length); });
  spectator.onMessage('match_end', (m) => { end = m; });
  check('pvp room is filled with bots (8 slots)', await waitFor(() => firstEnts >= 8, 4000, 'snapshots').then(() => true, () => false), `entities=${firstEnts}`);
  const done = await waitFor(() => end, 60000, 'TDM match end').then(() => true, () => false);
  check('TDM match with bots and no player input runs to completion', done && (end.winner === 0 || end.winner === 1), end ? `winner ${end.winnerName}, scores ${JSON.stringify(end.scores)}` : 'no match_end');
  const rec = records.get(spectator.roomId);
  check('match record holds a timestamped event log', rec && rec.events.length > 50, `events=${rec ? rec.events.length : 0}`);
  spectator.leave();
}

// ---------- 3. Raid: three players attack Foreman Vex. Each phase transition fires exactly once per attempt ----------
{
  const clients = [];
  const classes = ['juggernaut', 'breacher', 'gunner'];
  let roomId = null;
  const latest = {};
  for (let i = 0; i < 3; i++) {
    const c = await new Client(url).joinOrCreate('raid', { name: `Raider${i}`, classId: classes[i], teamName: 'Smoke Squad', stepsPerTick: 40 });
    roomId = c.roomId;
    c.onMessage('snap', (m) => { latest[i] = m; });
    clients.push(c);
  }
  // Attack loop: walk to the boss, then fire the strongest abilities that are ready.
  let seq = 0;
  const loop = setInterval(() => {
    clients.forEach((c, i) => {
      const s = latest[i];
      if (!s) return;
      const me = s.ents.find((e) => e.n === `Raider${i}`);
      const boss = s.ents.find((e) => e.k === 'boss' && e.a);
      if (!me || !boss) return;
      if (!me.a) return;
      const dx = boss.x - me.x, dz = boss.z - me.z, d = Math.hypot(dx, dz) || 1;
      const stop = i === 0 ? 2.5 : i === 1 ? 2.6 : 12;
      const move = d > stop ? { dx: dx / d, dz: dz / d } : { dx: 0, dz: 0 };
      c.send('input', { seq: ++seq, ...move, jump: false });
      if (d <= 14) c.send('ability', { key: i === 2 ? '1' : '1', targetId: boss.id });
      if (d <= 14 && i === 2) c.send('ability', { key: '3', targetId: boss.id });
    });
  }, 60);
  const rec = await waitFor(() => {
    const r = records.get(roomId);
    return r && r.events.some((e) => e.type === 'phase' && e.phase === 3) ? r : null;
  }, 90000, 'phase 3').then((r) => r, () => null);
  clearInterval(loop);
  const r = records.get(roomId);
  const phases = r ? r.events.filter((e) => e.type === 'phase') : [];
  const byAttempt = {};
  for (const p of phases) byAttempt[`${p.attempt}:${p.phase}`] = (byAttempt[`${p.attempt}:${p.phase}`] || 0) + 1;
  const once = Object.values(byAttempt).every((n) => n === 1);
  check('raid: phase 2 (66%) and phase 3 (33%) both fired', phases.some((p) => p.phase === 2) && phases.some((p) => p.phase === 3), JSON.stringify(byAttempt));
  check('raid: each phase transition fires exactly once per attempt', once, JSON.stringify(byAttempt));
  check('raid: hazard, proc or crit events were recorded', r && r.events.some((e) => ['hazard', 'proc', 'crit'].includes(e.type)));
  for (const c of clients) c.leave();
}

// ---------- 4. Browser checks: version label, hub loop, spectator HUD, leaderboard cut, keybind persistence ----------
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = await import('/opt/node-tools/node_modules/playwright/index.js'); }
const chromium = pw.chromium || pw.default.chromium;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const pageErrors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
  await page.goto(base + '/', { waitUntil: 'load' });
  await waitFor(async () => page.isVisible('#screen-main'), 8000, 'main menu').then(() => check('main menu shows after the loading screen', true), () => check('main menu shows after the loading screen', false));
  const label = await page.textContent('#version-label');
  check('version label top-right reads v0.1.0', label.trim() === 'v0.1.0', label.trim());
  await page.screenshot({ path: join(SHOTS, 'menu.png') });

  // Hub loop: hub -> queue TDM -> deploy -> match HUD -> pause -> leave -> hub
  await page.click('[data-go="hub"]');
  await page.click('[data-q="0"]');
  await page.click('#deploy');
  await waitFor(async () => page.isVisible('#match-hud') && page.evaluate(() => !!window.__overclock.game.me()), 15000, 'player entity').then(() => check('deploy from the hub starts a match with a player entity', true), () => check('deploy from the hub starts a match with a player entity', false));
  await page.waitForTimeout(800);
  const hotbar = await page.evaluate(() => document.querySelectorAll('#hotbar .slot').length);
  check('hotbar shows six slots plus mobility (Q)', hotbar === 7, `slots=${hotbar}`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(SHOTS, 'match-tdm.png') });
  const squad = await page.evaluate(() => document.getElementById('party-panel').innerText);
  check('party panel lists the squad', squad.includes('SQUAD'));
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(async () => page.isVisible('#screen-hub'), 5000, 'hub after leaving').then(() => check('leaving a match returns to the hub', true), () => check('leaving a match returns to the hub', false));

  // Spectator: a human-led TDM room, followed from the browser.
  const humanRoom = await new Client(url).joinOrCreate('pvp', { mode: 'koth', name: 'Watched', classId: 'gunner', stepsPerTick: 1 });
  await page.goto(`${base}/?spectate=${humanRoom.roomId}`, { waitUntil: 'load' });
  await waitFor(async () => page.evaluate(() => window.__overclock && window.__overclock.game.isSpectator()), 12000, 'spectator role').then(() => check('spectator joins a live room as a spectator', true), () => check('spectator joins a live room as a spectator', false));
  await waitFor(async () => page.evaluate(() => window.__overclock.game.ents.size >= 8), 8000, 'spectator snapshots').then(() => check('spectator receives every entity in the match', true), () => check('spectator receives every entity in the match', false));
  const players = await page.evaluate(() => [...window.__overclock.game.ents.values()].filter((e) => e.k === 'player' || e.k === 'bot').map((e) => e.id));
  let followed = 0;
  for (let i = 0; i < players.length; i++) {
    await page.keyboard.press('BracketRight');
    await page.waitForTimeout(60);
    const fid = await page.evaluate(() => window.__overclock.game.spec.followId);
    if (players.includes(fid)) followed++;
  }
  check('spectator can follow each live player in the match', followed === players.length, `${followed}/${players.length}`);
  await page.screenshot({ path: join(SHOTS, 'spectator-match.png') });
  const hudText = await page.evaluate(() => document.getElementById('spectator-hud').innerText);
  const sbText = await page.evaluate(() => document.getElementById('scoreboard').innerText);
  check('spectator broadcast HUD shows the follow target and scoreboard', hudText.includes('Following') && sbText.length > 10);
  humanRoom.leave();

  // Raid: a squad fights Vex in another room. The spectator cuts to the top team on the current boss.
  const raidSquad = [];
  for (let i = 0; i < 3; i++) raidSquad.push(await new Client(url).joinOrCreate('raid', { name: `Sq${i}`, classId: 'juggernaut', teamName: 'Cut Squad' }));
  leaderboard.record({ key: 'foreman_vex', team: 'Cut Squad', members: ['Sq0', 'Sq1', 'Sq2'], time: 73.5 });
  leaderboard.record({ key: 'foreman_vex', team: 'Someone Else', members: ['Nobody'], time: 99 });
  await page.goto(`${base}/?spectate=${raidSquad[0].roomId}`, { waitUntil: 'load' });
  await waitFor(async () => page.evaluate(() => window.__overclock && window.__overclock.game.isSpectator() && window.__overclock.game.ents.size >= 3), 12000, 'raid spectator').then(() => check('spectator joins a raid and sees the squad', true), () => check('spectator joins a raid and sees the squad', false));
  await page.keyboard.press('KeyL');
  await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const f = g.ents.get(g.spec.followId);
    return f && ['Sq0', 'Sq1', 'Sq2'].includes(f.n);
  }), 8000, 'leaderboard cut').then(() => check('leaderboard view cuts to the top team on the current boss', true), () => check('leaderboard view cuts to the top team on the current boss', false));
  await page.screenshot({ path: join(SHOTS, 'spectator-raid-leaderboard.png') });
  for (const c of raidSquad) c.leave();

  // Keybinds: a rebind survives a reload.
  await page.goto(base + '/', { waitUntil: 'load' });
  await waitFor(async () => page.isVisible('#screen-main'), 8000, 'menu again');
  await page.click('[data-go="keybinds"]');
  await page.click('[data-bind="ability_1"]');
  await page.keyboard.press('KeyZ');
  await page.goto(base + '/', { waitUntil: 'load' });
  await waitFor(async () => page.isVisible('#screen-main'), 8000, 'menu after reload');
  await page.click('[data-go="keybinds"]');
  const badge = await page.textContent('[data-bind="ability_1"] .badge');
  check('keybind change persists after reload', badge.trim() === 'Z', badge.trim());
  await page.screenshot({ path: join(SHOTS, 'keybinds.png') });
  check('no uncaught page errors during the browser checks', pageErrors.filter((e) => !/GPU stall|ReadPixels/.test(e)).length === 0, pageErrors.slice(0, 3).join(' | '));
} catch (err) {
  check('browser checks ran to completion', false, err.message);
} finally {
  await browser.close();
  await srv.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} smoke checks passed`);
process.exit(failed.length ? 1 : 0);
