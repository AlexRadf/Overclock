// Headless smoke test. Connects two clients, plays one TDM match with bots, completes KOTH, CTF and Conquest,
// runs a bot squad through a dungeon (trash, three bosses, phase transitions), joins the ten-player raid, triggers every animation clip, and checks the version label,
// the walkable concourse (walk to a station, press E), the full hub loop (match, dungeon, dungeon race, open
// world through the gate), cosmetics, the spectator HUD (match, dungeon, bot run with boss progress),
// the leaderboard cut and keybind persistence.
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
  const roomId = spectator.roomId;
  // Two player clients join the same match and send no input; bots fill the other six slots.
  const p1 = await new Client(url).joinById(roomId, { name: 'SmokeA', classId: 'gunner' });
  const p2 = await new Client(url).joinById(roomId, { name: 'SmokeB', classId: 'medic' });
  const seen = { a: null, b: null };
  p1.onMessage('snap', (m) => { seen.a = m; });
  p2.onMessage('snap', (m) => { seen.b = m; });
  p1.onMessage('match_end', () => {});
  p2.onMessage('match_end', () => {});
  let end = null;
  let firstEnts = 0;
  spectator.onMessage('snap', (m) => { firstEnts = Math.max(firstEnts, m.ents.length); });
  spectator.onMessage('match_end', (m) => { end = m; });
  const both = await waitFor(() => seen.a && seen.b && seen.a.ents.some((e) => e.n === 'SmokeB') && seen.b.ents.some((e) => e.n === 'SmokeA'), 4000, 'clients see each other').then(() => true, () => false);
  check('two clients connect to one match and see each other', both);
  check('pvp room is filled with bots (8 slots)', await waitFor(() => firstEnts >= 8, 4000, 'snapshots').then(() => true, () => false), `entities=${firstEnts}`);
  const done = await waitFor(() => end, 60000, 'TDM match end').then(() => true, () => false);
  check('TDM match with bots and no player input runs to completion', done && (end.winner === 0 || end.winner === 1), end ? `winner ${end.winnerName}, scores ${JSON.stringify(end.scores)}` : 'no match_end');
  const rec = records.get(roomId);
  check('match record holds a timestamped event log', rec && rec.events.length > 50 && rec.events.every((e) => typeof e.t === 'number'), `events=${rec ? rec.events.length : 0}`);
  spectator.leave(); p1.leave(); p2.leave();
}

// ---------- 2b. King of the Hill, Capture the Flag and Conquest each complete with a winner declared ----------
for (const mode of ['koth', 'ctf', 'conquest', 'assault', 'arena']) {
  const spectator = await new Client(url).joinOrCreate('pvp', { mode, stepsPerTick: 400, slots: 8, spectator: true, seed: 5 });
  let end = null;
  spectator.onMessage('snap', () => {});
  spectator.onMessage('match_end', (m) => { end = m; });
  const done = await waitFor(() => end, 90000, `${mode} match end`).then(() => true, () => false);
  const ev = records.get(spectator.roomId)?.events || [];
  const extra = mode === 'ctf' ? `, captures ${ev.filter((e) => e.type === 'capture').length}` : '';
  check(`${mode.toUpperCase()} match with bots completes and declares a winner`, done && (end.winner === 0 || end.winner === 1), end ? `winner ${end.winnerName}, scores ${JSON.stringify(end.scores)}${extra}` : 'no match_end');
  if (mode === 'ctf') check('CTF bots capture flags during the match', ev.some((e) => e.type === 'capture'));
  if (mode === 'conquest') check('Conquest: minion waves march and lane structures fall', ev.some((e) => e.type === 'wave') && ev.some((e) => e.type === 'structure_down'), `structures down ${ev.filter((e) => e.type === 'structure_down').length}`);
  if (mode === 'assault') check('Assault: both sides attack in turn and objectives fall', ev.filter((e) => e.type === 'assault_round').length === 2 && ev.some((e) => e.type === 'objective_done'), `objectives ${ev.filter((e) => e.type === 'objective_done').length}`);
  if (mode === 'arena') check('Arena: rounds are played to three', ev.filter((e) => e.type === 'round_end').length >= 3, `rounds ${ev.filter((e) => e.type === 'round_end').length}`);
  spectator.leave();
}

// ---------- 3. Dungeon: a bot squad clears Vault Chamber (trash hallways, three bosses). Foreman Vex's phase
// transitions each fire exactly once per attempt. ----------
{
  const { roomId } = await fetch(`${base}/api/botrun`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'dungeon', instance: 'vault', stepsPerTick: 300 }) }).then((r) => r.json());
  const r = await waitFor(() => {
    const rec = records.get(roomId);
    return rec && rec.events.some((e) => e.type === 'instance_clear') ? rec : null;
  }, 90000, 'dungeon clear').then((v) => v, () => records.get(roomId));
  const ev = r ? r.events : [];
  const downs = ev.filter((e) => e.type === 'boss_down');
  check('dungeon: a bot squad clears the trash hallways and all three bosses', ev.some((e) => e.type === 'instance_clear') && downs.length === 3 && ev.some((e) => e.type === 'stage_clear'), `${downs.length} bosses down`);
  // An attempt is everything between two wipes of the squad.
  let attempt = 1;
  const byAttempt = {};
  for (const e of ev) {
    if (e.type === 'wipe') attempt++;
    if (e.type === 'phase' && e.boss === 'foreman_vex') byAttempt[`${attempt}:${e.phase}`] = (byAttempt[`${attempt}:${e.phase}`] || 0) + 1;
  }
  const keys = Object.keys(byAttempt);
  check('dungeon: Foreman Vex phase 2 (66%) and phase 3 (33%) both fired', keys.some((k) => k.endsWith(':2')) && keys.some((k) => k.endsWith(':3')), JSON.stringify(byAttempt));
  check('dungeon: each phase transition fires exactly once per attempt', keys.length && Object.values(byAttempt).every((n) => n === 1), JSON.stringify(byAttempt));
  check('dungeon: boss mechanics, procs or crits were recorded', ev.some((e) => ['mech', 'hazard', 'proc', 'crit'].includes(e.type)));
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

  // Music and models: the director follows the screen; asset files load (none are required to exist).
  const mus0 = await page.evaluate(() => window.__overclock.music());
  check('the music director follows the menu screen', mus0.screen === 'menu', JSON.stringify(mus0));
  const models = await page.evaluate(() => window.__overclock.models());
  check('every model file in assets/ loads', models && Object.keys(models.failed).length === 0, models ? `${models.loaded.length} loaded, ${Object.keys(models.failed).length} failed` : 'no report');

  // M2: every clip of every skeleton is triggered by name (looked up through assets/manifest.json).
  const clips = await page.evaluate(() => window.__overclock.clips());
  const clipList = Object.entries(clips).flatMap(([rig, c]) => Object.entries(c).map(([n, ok]) => ({ rig, n, ok })));
  const expected = { humanoid: 8, quadruped: 7, mech: 7 };
  const countsOk = Object.entries(expected).every(([rig, n]) => Object.keys(clips[rig] || {}).length === n);
  check('smoke triggers each clip of each skeleton at least once', countsOk && clipList.every((c) => c.ok), `${clipList.filter((c) => c.ok).length}/${clipList.length} clips ran: ${clipList.filter((c) => !c.ok).map((c) => c.rig + '.' + c.n).join(',') || 'all'}`);

  // The concourse: walk with W from the spawn up to the queue board, the prompt appears, E opens its terminal.
  const onConcourse = () => page.evaluate(() => { const g = window.__overclock.game; return !!g.me() && g.map && g.map.id === 'hub'; });
  await page.click('[data-go="hub"]');
  await waitFor(onConcourse, 10000, 'concourse').then(() => check('Enter the Concourse joins the walkable hub', true), () => check('Enter the Concourse joins the walkable hub', false));
  const z0 = await page.evaluate(() => window.__overclock.game.predictor.state.z);
  await page.keyboard.down('KeyW');
  const prompt = await waitFor(async () => page.evaluate(() => { const el = document.getElementById('station-prompt'); return el.classList.contains('hidden') ? null : el.textContent; }), 10000, 'station prompt').then((v) => v, () => null);
  await page.keyboard.up('KeyW');
  const z1 = await page.evaluate(() => window.__overclock.game.predictor.state.z);
  check('WASD walks the concourse up to a station and shows its prompt', prompt && prompt.includes('Queue Board') && z0 - z1 > 10, `${prompt} after ${(z0 - z1).toFixed(1)}m`);
  await page.screenshot({ path: join(SHOTS, 'concourse.png') });
  await page.keyboard.press('KeyE');
  const station = await waitFor(async () => page.evaluate(() => { const el = document.getElementById('screen-hub'); return !el.classList.contains('hidden') && el.dataset.station; }), 4000, 'terminal').then((v) => v, () => null);
  check('E at a station opens its terminal', station === 'queue', station);
  await page.keyboard.press('Escape');

  // Progression: a fresh profile is rank 1 with no scrip, so gear is rank-gated and priced. A reward (the same
  // handler the server's 'reward' message runs) adds XP, scrip and an item; then the gear is bought with scrip.
  await page.evaluate(() => window.__overclock.openStation('vendor'));
  const gate = await page.evaluate(() => { const b = document.querySelector('[data-buy="gear_jug_mk2"]'); return { disabled: b.disabled, text: b.textContent, crate: !!document.querySelector('[data-buy="vendor_crate"]'), coll: document.querySelectorAll('#vendor-list .coll').length }; });
  check('Requisitions: gear is rank-gated and priced, with a crate and the loot collection listed', gate.disabled && /Rank 2/.test(gate.text) && gate.crate && gate.coll >= 17, JSON.stringify(gate));
  await page.evaluate(() => window.__overclock.reward({ kind: 'dungeon_clear', label: 'Smoke contract', xp: 500, scrip: 400, loot: ['ion'] }));
  await page.click('[data-buy="gear_jug_mk2"]');
  const bought = await page.evaluate(() => { const p = window.__overclock.profile; return { xp: p.xp, scrip: p.scrip, ion: p.unlocked.includes('ion'), gear: p.unlocked.includes('gear_jug_mk2'), rank: document.getElementById('hub-rank').textContent }; });
  check('a reward adds XP, scrip and loot, ranks up, and scrip buys gear', bought.gear && bought.ion && bought.xp === 500 && bought.scrip === 400 + 100 - 300 && /Rank 2/.test(bought.rank), JSON.stringify(bought));
  await page.evaluate(() => window.__overclock.openStation('class'));
  await page.click('[data-class="juggernaut"]');
  await page.selectOption('#crest-select', 'crest_fin');

  // Queue board entries are found by what they are, not by position (the list grows as modes are added).
  const pickQueue = async (match) => {
    await page.evaluate(() => window.__overclock.openStation('queue'));
    const i = await page.evaluate((m) => JSON.parse(document.getElementById('queue-list').dataset.items).findIndex((it) => Object.entries(m).every(([k, v]) => it[k] === v)), match);
    await page.click(`[data-q="${i}"]`);
  };
  // Hub loop: concourse -> queue TDM -> deploy -> match HUD -> pause -> leave -> concourse
  await pickQueue({ kind: 'pvp', mode: 'tdm' });
  await page.click('#deploy');
  await waitFor(async () => page.isVisible('#match-hud') && page.evaluate(() => !!window.__overclock.game.me()), 15000, 'player entity').then(() => check('deploy from the hub starts a match with a player entity', true), () => check('deploy from the hub starts a match with a player entity', false));
  const mus1 = await page.evaluate(() => window.__overclock.music());
  check('the music director switches to the match', mus1.screen === 'match', JSON.stringify(mus1));
  await page.waitForTimeout(800);
  const look = await page.evaluate(() => {
    const g = window.__overclock.game;
    const me = g.me();
    const view = g.actors.get(me.id);
    return { cos: me.cos, parts: view ? view.attachments.map((m) => m.name) : [] };
  });
  check('an unlocked cosmetic is equipped and visible on the character', look.cos && look.cos.crest === 'crest_fin' && look.parts.includes('crest:crest_fin') && look.parts.includes('weapon:standard'), JSON.stringify(look.parts));
  // The hotbar holds exactly the class's abilities (1-3, the ultimate on 6, Q when it has a mobility): no empty slots.
  const hotbar = await page.evaluate(() => ({ slots: [...document.querySelectorAll('#hotbar .slot')].map((e) => e.dataset.slot), abilities: Object.keys(window.__overclock.game.hud.abilities) }));
  check('hotbar shows the class abilities: 1-3, ultimate on 6, mobility on Q, no empty slots', ['1', '2', '3', '6'].every((k) => hotbar.slots.includes(k)) && hotbar.slots.length === hotbar.abilities.length, `slots=${hotbar.slots.join(',')}`);
  await page.keyboard.press('Tab');
  const picked = await page.evaluate(() => { const g = window.__overclock.game; const t = g.target && g.ents.get(g.target); return t ? { tm: t.tm, me: g.me().tm, ring: g.targetRing.visible } : null; });
  check('Tab targets an enemy and marks it with a ring', !!picked && picked.tm !== picked.me && picked.ring, JSON.stringify(picked));
  const drive = await page.evaluate(() => { const el = document.getElementById('drive-bar'); const me = window.__overclock.game.me(); return { shown: !el.classList.contains('hidden'), text: el.innerText.replace(/\s+/g, ' '), dr: me && me.dr }; });
  check('the class drive meter shows above the hotbar', drive.shown && /RESOLVE|NANITES|FOCUS|FURY/i.test(drive.text) && drive.dr !== undefined, JSON.stringify(drive));
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(SHOTS, 'match-tdm.png') });
  // Esports HUD: the scorebug names both teams with their scores and the clock; a card for every contractor,
  // the player's team on the left and the other on the right.
  const cards = await page.evaluate(() => {
    const g = window.__overclock.game;
    const me = g.me();
    const fighters = [...g.ents.values()].filter((e) => e.k === 'player' || e.k === 'bot');
    return {
      left: document.querySelectorAll('#party-panel .card').length, mine: fighters.filter((e) => e.tm === me.tm).length,
      right: document.querySelectorAll('#enemy-panel .card').length, theirs: fighters.filter((e) => e.tm !== me.tm).length,
      bug: document.getElementById('match-info').textContent,
    };
  });
  check('esports HUD: scorebug with both teams and the clock, a card per contractor on each side', cards.left === cards.mine && cards.right === cards.theirs && cards.mine > 0 && /Helix Dynamics/.test(cards.bug) && /Vantage Ordnance/.test(cards.bug) && /\d+:\d\d/.test(cards.bug), `${cards.left}+${cards.right} cards | ${cards.bug}`);
  // End the match on the server with the player's team ahead: the server's reward reaches the client, and the
  // results screen lists XP, scrip and the arena crate's item in its rarity colour.
  const tdm = [...srv.rooms.values()].find((r) => r.kind === 'pvp' && !r.ended && !r.botOnly && r.humansOn().length);
  if (tdm) { const myTeam = tdm.humansOn()[0].team; tdm.world.winner = myTeam; tdm.world.matchState = 'ended'; }
  const report = await waitFor(async () => page.evaluate(() => {
    const el = document.getElementById('results-rewards');
    return !document.getElementById('screen-results').classList.contains('hidden') && /Victory/.test(el.textContent) ? el.innerText.replace(/\s+/g, ' ') : null;
  }), 8000, 'results rewards').then((v) => v, () => null);
  check('match end: the results screen shows the reward (XP, scrip, any crate item)', !!report && /\+\d+ XP/.test(report), report || '');
  if (report) await page.screenshot({ path: join(SHOTS, 'results-rewards.png') });
  await page.click('#results-hub');
  await waitFor(onConcourse, 8000, 'hub after leaving').then(() => check('leaving a match returns to the concourse', true), () => check('leaving a match returns to the concourse', false));

  // PvP modes with their own HUD: Arena (one life, rounds), Conquest (lanes) and Assault (objectives). The
  // class is locked in each: the swap buttons are gone and a class change is refused.
  for (const [mode, strip, map] of [['arena', '.sb-strip.arena', 'arena'], ['conquest', '.sb-strip.lanes', 'lanes'], ['assault', '.sb-strip.assault', 'assault']]) {
    await pickQueue({ kind: 'pvp', mode });
    await page.click('#deploy');
    const ok = await waitFor(async () => page.evaluate(({ strip, map }) => {
      const g = window.__overclock.game;
      return g.me() && g.map.id === map && !!document.querySelector(`#match-info ${strip}`) ? document.getElementById('match-info').textContent : null;
    }, { strip, map }), 15000, `${mode} HUD`).then((v) => v, () => null);
    const locked = await page.evaluate(() => document.getElementById('swap-buttons').classList.contains('hidden'));
    check(`${mode}: deploy shows its scorebug strip and locks the class`, !!ok && locked, (ok || '').replace(/\s+/g, ' ').slice(0, 120));
    if (ok) { await page.waitForTimeout(mode === 'arena' ? 6500 : 4000); await page.screenshot({ path: join(SHOTS, `pvp-${mode}.png`) }); }
    await page.keyboard.press('KeyP');
    await page.click('#pause-leave');
    await waitFor(onConcourse, 8000, `hub after ${mode}`);
  }

  // Hub loop, dungeon: queue the PvE dungeon -> deploy -> bots fill the squad -> leave -> concourse
  await pickQueue({ kind: 'dungeon' });
  await page.fill('#squad-name', 'Browser Squad');
  await page.click('#deploy');
  const inRaid = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const me = g.me();
    const text = document.getElementById('match-info').textContent + ' | ' + document.getElementById('party-panel').textContent;
    if (!me || g.map.id !== 'vault' || !text.includes('Dungeon') || !text.includes('Vault Chamber') || !text.includes('Browser Squad')) return null;
    return [...g.ents.values()].filter((e) => e.k === 'bot' && e.tm === me.tm).length;
  }), 15000, 'dungeon entry').then((v) => v, () => null);
  check('deploy from the concourse enters the dungeon, with bots filling the squad', inRaid === 3, `bots=${inRaid}`);
  await page.screenshot({ path: join(SHOTS, 'dungeon.png') });

  // Boss readability: skip the squad to the first boss (on the server) and stand next to it. Its telegraphs are
  // labelled with what to do, the boss frame shows, and standing in one turns the screen edges red with a callout.
  const room = [...srv.rooms.values()].find((r) => r.raid && r.map && r.map.id === 'vault' && !r.ended);
  if (room) {
    const run = room.raid, w = room.world;
    const idx = run.stages.findIndex((x) => x.bossId === 'dock_warden');
    for (let i = 0; i < idx; i++) { const st = run.stages[i]; for (const m of st.ents || []) { m.alive = false; m.hp = 0; } if (st.boss) { st.boss.alive = false; st.boss.hp = 0; } }
    run.stageIndex = idx; run.seal();
    const st = run.stages[idx];
    for (const [i, p] of w.players().filter((q) => q.team === run.team).entries()) {
      if (p.kind === 'player') { p.x = st.spot.x + 2; p.z = st.spot.z + 3; p.maxHp = 1e6; p.hp = 1e6; } else { p.x = st.spot.x + (i - 1) * 1.5; p.z = st.spot.z + 9; }
      p.nav = null;
    }
  }
  const readable = await waitFor(async () => page.evaluate(() => {
    const labels = [...document.querySelectorAll('.tel-label')].filter((e) => e.style.display !== 'none').map((e) => e.textContent);
    const frame = document.getElementById('boss-frame');
    const callout = document.getElementById('callout').textContent;
    const red = document.getElementById('danger-vignette').classList.contains('on');
    return labels.some((l) => /Get out/.test(l)) && !frame.classList.contains('hidden') && /Dock Warden/i.test(frame.innerText) && red && /get out/i.test(callout)
      ? `${labels.join(', ')} | ${frame.innerText.replace(/\s+/g, ' ')} | ${callout}` : null;
  }), 40000, 'boss telegraph').then((v) => v, () => null);
  check('boss fights: telegraphs say what to do, the boss frame shows, and standing in one warns', !!readable, readable || '');
  if (readable) await page.screenshot({ path: join(SHOTS, 'boss-telegraph.png') });
  // Loot: the boss goes down on the server, the reward reaches the player as a toast, and the profile gains XP.
  const xpBefore = await page.evaluate(() => window.__overclock.profile.xp);
  if (room) {
    const st = room.raid.stages[room.raid.stageIndex];
    const me = room.world.players().find((p) => p.kind === 'player' && p.team === room.raid.team);
    if (st.boss && me) { room.world.damage(me, st.boss, 1e9); if (st.boss.alive) { st.boss.hp = 0; st.boss.alive = false; } }
  }
  const loot = await waitFor(async () => page.evaluate((x0) => {
    const card = document.querySelector('#loot-feed .loot-card');
    const g = window.__overclock.game;
    return card && /Dock Warden/i.test(card.textContent) && window.__overclock.profile.xp > x0 ? { text: card.innerText.replace(/\s+/g, ' '), items: card.querySelectorAll('.lc-item').length, beams: g.fx.stats.beams || 0 } : null;
  }, xpBefore), 10000, 'boss loot').then((v) => v, () => null);
  check('boss loot: the boss reward reaches the player as a loot toast, a drop raises a beam', !!loot && (loot.items === 0 || loot.beams > 0), JSON.stringify(loot));
  if (loot) await page.screenshot({ path: join(SHOTS, 'boss-loot.png') });
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(onConcourse, 8000, 'hub after dungeon').then(() => check('leaving the dungeon returns to the concourse', true), () => check('leaving the dungeon returns to the concourse', false));

  // Hub loop, dungeon race: two squads, the player's and a rival, both topped up with bots.
  await pickQueue({ kind: 'race' });
  await page.click('#deploy');
  const inRace = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const text = document.getElementById('match-info').textContent + ' | ' + document.getElementById('objective-panel').textContent;
    return g.me() && g.map.id === 'vault_race' && text.includes('Dungeon Race') && text.includes('vs Rival Crew') ? text : null;
  }), 15000, 'race entry').then((v) => v, () => null);
  check('deploy from the concourse enters a dungeon race against a rival squad', !!inRace, inRace ? inRace.replace(/\n/g, ' | ') : '');
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(onConcourse, 8000, 'hub after race');

  // Hub loop, raid: a ten-contractor group on Helix Spire, bots filling the other nine places.
  await pickQueue({ kind: 'raid' });
  await page.click('#deploy');
  const inRaidGroup = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const me = g.me();
    const text = document.getElementById('match-info').textContent + ' | ' + document.getElementById('objective-panel').textContent;
    if (!me || g.map.id !== 'helix_spire' || !text.includes('Helix Spire')) return null;
    const bots = [...g.ents.values()].filter((e) => e.k === 'bot' && e.tm === me.tm).length;
    return bots === 9 ? text : null;
  }), 15000, 'raid entry').then((v) => v, () => null);
  check('deploy from the concourse enters the Helix Spire raid, with nine bots filling the group', !!inRaidGroup, inRaidGroup ? inRaidGroup.split('\n').slice(0, 3).join(' | ') : '');
  await page.screenshot({ path: join(SHOTS, 'raid.png') });
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(onConcourse, 8000, 'hub after raid');

  // Hub loop, open world through the concourse gate: both monster spawns render, the tracker shows contracts.
  await page.evaluate(() => window.__overclock.openStation('gate'));
  const zone = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    if (!g.me()) return null;
    const rigs = new Set([...g.actors.values()].map((v) => v.rigType));
    const tracker = document.getElementById('objective-panel').textContent;
    return rigs.has('quadruped') && rigs.has('humanoid') && tracker.includes('Contracts') ? { tracker } : null;
  }), 15000, 'open world').then((v) => v, () => null);
  check('open world shows both monster spawns and the contract tracker', !!zone, zone ? zone.tracker.replace(/\n/g, ' | ') : '');
  const meadow = await page.evaluate(() => {
    const g = window.__overclock.game;
    return { vibe: g.map.vibe, sim: g.sim, bug: !document.getElementById('broadcast-bug').classList.contains('hidden'), parts: g.arena.dressing.group.children.length };
  });
  check('the open world has the classic look (meadow, trees, sky), not a simulation or a broadcast', meadow.vibe === 'world' && meadow.sim === 'meadow' && !meadow.bug && meadow.parts > 100, JSON.stringify(meadow));
  await page.screenshot({ path: join(SHOTS, 'open-world.png') });
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(onConcourse, 8000, 'hub after open world').then(() => check('leaving the open world returns to the concourse', true), () => check('leaving the open world returns to the concourse', false));

  // Broadcast booth: start a bot dungeon run and watch it; the list and the HUD show which boss the squad is on.
  await page.evaluate(() => window.__overclock.openStation('spectate'));
  await waitFor(async () => page.isVisible('#screen-spectate'), 5000, 'booth');
  await page.click('#watch-bot-dungeon');
  const botHud = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const text = document.getElementById('spectator-hud').innerText;
    return g.isSpectator() && g.snap && g.snap.room.botOnly && /boss \d\/3/.test(text) && g.spec.followId ? text : null;
  }), 15000, 'bot run spectate').then((v) => v, () => null);
  check('spectator watches a bot dungeon run and sees which boss the squad is on', !!botHud, botHud ? botHud.split('\n').slice(0, 3).join(' | ') : '');
  const watch = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const labels = [...document.querySelectorAll('.np-intent')].filter((el) => el.offsetParent !== null && el.textContent.length > 3).length;
    return g.spec.director && labels >= 2 ? labels : null;
  }), 8000, 'intent labels').then((v) => v, () => null);
  check('spectating bots shows what each bot is doing, with the auto-director camera on', !!watch, `${watch} intent labels`);
  // Combat feedback: the followed contractor's hits show numbers, sparks, tracers or shockwaves.
  const fx = await waitFor(async () => page.evaluate(() => {
    const st = window.__overclock.game.fx.stats;
    return st.numbers >= 3 && st.sparks > 0 && st.tracers + st.shocks + st.hitstops > 0 ? st : null;
  }), 25000, 'combat feedback').then((v) => v, () => null);
  check('hits show damage numbers, flashes, sparks and impact effects', !!fx, fx ? `${fx.numbers} numbers, ${fx.tracers} tracers, ${fx.shocks} shockwaves, ${fx.hitstops} hit-pauses` : '');
  // The holodeck: rooms near the action assemble into their simulation, the sky follows it, and the
  // broadcast bug and the tracker name it.
  const holo = await waitFor(async () => page.evaluate(() => {
    const g = window.__overclock.game;
    const rooms = g.arena && g.arena.dressing ? g.arena.dressing.rooms : [];
    const live = rooms.filter((r) => r.state === 'live' && r.b.id !== 'staging').length;
    const bug = document.getElementById('broadcast-bug');
    const text = document.getElementById('objective-panel').innerText;
    return g.map.vibe === 'holo' && live > 0 && g.sim && g.sim !== 'staging' && !bug.classList.contains('hidden') && /LIVE/.test(bug.innerText) && /Simulation: /.test(text)
      ? `${live}/${rooms.length} rooms live, sim ${g.sim}, ${bug.innerText.replace(/\s+/g, ' ')}` : null;
  }), 15000, 'holodeck').then((v) => v, () => null);
  check('dungeon rooms assemble into their simulations, with the LIVE broadcast bug and the simulation named', !!holo, holo || '');
  await page.screenshot({ path: join(SHOTS, 'holodeck.png') });
  await page.screenshot({ path: join(SHOTS, 'spectator-bot-run.png') });
  await page.keyboard.press('KeyP');
  await page.click('#pause-leave');
  await waitFor(onConcourse, 8000, 'hub after bot run');
  await page.evaluate(() => window.__overclock.openStation('spectate'));
  const listed = await waitFor(async () => page.evaluate(() => { const t = document.getElementById('room-list').innerText; return /bot run/.test(t) && /boss \d\/3/.test(t) ? t : null; }), 6000, 'room list progress').then((v) => v, () => null);
  check('the spectate list shows each dungeon squad\'s current boss', !!listed);
  const observer = await fetch(`${base}/observe`).then((r) => r.text());
  const obsJson = await fetch(`${base}/api/observe`).then((r) => r.json());
  const observed = obsJson.rooms.flatMap((r) => r.entities).filter((e) => e.kind === 'bot');
  check('the live observer lists every room with what each bot is doing', observer.includes('Overclock live observer') && observed.length > 0 && observed.every((e) => e.intent), `${obsJson.rooms.length} rooms, ${observed.length} bots`);
  await page.click('[data-go="main"]');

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

  // Raid: a squad of three (bots fill the group of ten) in Helix Spire. The spectator cuts to the top team on the current boss.
  const raidSquad = [];
  for (let i = 0; i < 3; i++) raidSquad.push(await new Client(url).joinOrCreate('raid', { name: `Sq${i}`, classId: 'juggernaut', teamName: 'Cut Squad' }));
  leaderboard.record({ key: 'helix_spire:lobby_sentinel', team: 'Cut Squad', members: ['Sq0', 'Sq1', 'Sq2'], time: 473.5 });
  leaderboard.record({ key: 'helix_spire:lobby_sentinel', team: 'Someone Else', members: ['Nobody'], time: 499 });
  await page.goto(`${base}/?spectate=${raidSquad[0].roomId}`, { waitUntil: 'load' });
  await waitFor(async () => page.evaluate(() => window.__overclock && window.__overclock.game.isSpectator() && window.__overclock.game.ents.size >= 3), 12000, 'raid spectator').then(() => check('spectator joins a raid and sees the squad', true), () => check('spectator joins a raid and sees the squad', false));
  const raiders = await page.evaluate(() => [...window.__overclock.game.ents.values()].filter((e) => e.k === 'player').map((e) => e.id));
  const squadSize = await page.evaluate(() => window.__overclock.game.playerList().length);
  const raidFollowed = new Set();
  for (let i = 0; i < squadSize; i++) {
    await page.keyboard.press('BracketRight');
    await page.waitForTimeout(60);
    raidFollowed.add(await page.evaluate(() => window.__overclock.game.spec.followId));
  }
  check('spectator can follow each live player in the raid', raiders.length === 3 && raiders.every((id) => raidFollowed.has(id)), `${raiders.filter((id) => raidFollowed.has(id)).length}/${raiders.length}`);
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
  // The composer's and the artist's test benches load and list every slot.
  await page.goto(base + '/music.html', { waitUntil: 'load' });
  const mb = await waitFor(async () => page.evaluate(() => { const t = document.body.innerText; return window.__bench && /pvp\.ogg/.test(t) && /sting_victory\.ogg/.test(t) ? true : null; }), 8000, 'music bench').then(() => true, () => false);
  check('the music test bench (music.html) lists every track', mb);
  await page.goto(base + '/models.html', { waitUntil: 'load' });
  const ab = await waitFor(async () => page.evaluate(() => window.__bench && window.__bench.slots.length >= 100 ? window.__bench.slots.length : null), 8000, 'model bench').then((v) => v, () => 0);
  check('the model test bench (models.html) lists every model slot', ab >= 100, `${ab} slots`);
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
