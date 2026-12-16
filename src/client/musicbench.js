// Music test bench (music.html): lists every track, checks the files the composer delivered and plays them
// through the game's own player (music.js), so loops, bar-synced changes, stems and ducking sound as in the game.
import './theme.css';
import './bench.css';
import { MusicPlayer, musicFiles, trackMeta } from './music.js';
import { LOOPS, SECTIONS, STINGS, STEMS, resolveFile } from './musiccues.js';
import { measure } from './loudness.js';

const WHERE = {
  menu: 'Title screen and menus', hub: 'Concourse 7 (the social hub)', pvp: 'Every PvP match',
  pvp_final_minute: 'Last minute of a PvP match, a close score, Arena match point, an exposed core',
  dungeon_tech: 'Dungeons: tech holodecks', dungeon_wild: 'Dungeons: nature holodecks', dungeon_dark: 'Dungeons: dark holodecks',
  boss: 'Boss fight, phase 1', boss_phase2: 'Boss fight, phase 2', boss_phase3: 'Boss fight, phase 3',
  raid_chairman: 'The Chairman, The Penthouse', raid_chairman_phase2: 'The Chairman, Caldera', raid_chairman_phase3: 'The Chairman, Low Orbit',
  world: 'Open world (Sump Yard)', results: 'Results screen, after the victory or defeat stinger',
  sting_deploy: 'Loading into a match or dungeon', sting_round_start: '"Fight!", "Attack!", "Defend!", race start',
  sting_objective_won: 'Your side takes a point, turret, objective or round', sting_objective_lost: 'Your side loses one',
  sting_boss_down: 'A boss dies', sting_wipe: 'Your whole squad dies', sting_victory: 'Match, race or raid won', sting_defeat: 'Match lost',
};
const TARGET = { loop: -18, sting: -14 };

const ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: 48000 });
const edits = {}; // name -> settings changed on this page
const meta = (name) => ({ ...trackMeta(name), ...(edits[name] || {}) });
const files = musicFiles();
const player = new MusicPlayer(ctx, files, meta);
player.setVolume(0.7);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The sample rate and channels written in an OGG Vorbis or WAV header (decoding resamples, so read the header).
function headerInfo(bytes) {
  const u8 = new Uint8Array(bytes);
  const dv = new DataView(bytes);
  for (let i = 0; i < Math.min(u8.length - 16, 4096); i++) {
    if (u8[i] === 1 && String.fromCharCode(...u8.slice(i + 1, i + 7)) === 'vorbis') return { channels: u8[i + 11], rate: dv.getUint32(i + 12, true), codec: 'Vorbis' };
    if (String.fromCharCode(...u8.slice(i, i + 4)) === 'fmt ' && i > 8) return { channels: dv.getUint16(i + 10, true), rate: dv.getUint32(i + 12, true), codec: 'WAV', bits: dv.getUint16(i + 22, true) };
  }
  return null;
}

async function inspect(url) {
  const bytes = await (await fetch(url)).arrayBuffer();
  const head = headerInfo(bytes);
  const buf = await ctx.decodeAudioData(bytes.slice(0));
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  return { head, duration: buf.duration, ...measure(chans, buf.sampleRate) };
}

const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '-');

function row(name, kind) {
  const has = player.index.tracks[name];
  const stems = player.stemsOf(name);
  const stand = has || stems.length ? null : resolveFile(name, (n) => player.has(n));
  const status = has || stems.length
    ? `<span class="ok">found</span> ${esc((has ? has[0] : '').replace(/^.*\//, '').replace(/-[\w-]{8}(\.\w+)$/, '$1'))}`
    : stand ? `<span class="warn">missing</span>: the game plays <b>${esc(stand)}</b> instead` : '<span class="bad">missing</span>: silence';
  const m = meta(name);
  const num = (k, step, w) => `<input class="num" data-name="${name}" data-k="${k}" type="number" step="${step}" value="${m[k] || 0}" style="width:${w}em" />`;
  const loopCols = kind === 'loop'
    ? `<td>${num('loopStart', 0.001, 6)}</td><td>${num('loopEnd', 0.001, 6)}</td><td>${num('bpm', 0.01, 5)}</td><td>${num('beatsPerBar', 1, 3)}</td>`
    : '';
  const buttons = kind === 'loop'
    ? `<button data-play="${name}" ${has || stems.length || stand ? '' : 'disabled'}>Play</button> <button data-seam="${name}" ${has || stems.length ? '' : 'disabled'}>Loop seam</button>`
    : `<button data-sting="${name}" ${has ? '' : 'disabled'}>Play</button>`;
  return `<tr data-row="${name}"><td><code>${name}.ogg</code><div class="where">${esc(WHERE[name] || '')}</div></td><td>${status}${stems.length ? `<div class="where">stems: ${stems.join(', ')}</div>` : ''}</td>`
    + `<td class="info" data-info="${name}">${has || stems.length ? 'checking...' : ''}</td>${loopCols}<td>${num('gainDb', 0.5, 4)}</td><td>${buttons}</td></tr>`;
}

function render() {
  const head = '<tr><th>File</th><th>Status</th><th>Checks</th>';
  $('loops').innerHTML = `${head}<th>loopStart (s)</th><th>loopEnd (s)</th><th>bpm</th><th>beats/bar</th><th>gainDb</th><th></th></tr>`
    + [...LOOPS, ...SECTIONS].map((n) => row(n, 'loop')).join('');
  $('stings').innerHTML = `${head}<th>gainDb</th><th></th></tr>` + STINGS.map((n) => row(n, 'sting')).join('');
}

// Checks every delivered file in turn: format, length, loop points, loudness, stems.
async function checkAll() {
  for (const name of [...LOOPS, ...SECTIONS, ...STINGS]) await checkOne(name);
}

const inspected = new Map(); // url -> inspect() result
const inspectOnce = (url) => { if (!inspected.has(url)) inspected.set(url, inspect(url)); return inspected.get(url); };

async function checkOne(name) {
  {
    const cell = document.querySelector(`[data-info="${name}"]`);
    const urls = player.index.tracks[name];
    const stems = player.stemsOf(name);
    if (!cell || (!urls && !stems.length)) return;
    const notes = [];
    const kind = STINGS.includes(name) ? 'sting' : 'loop';
    try {
      const main = urls ? await inspectOnce(urls[0]) : null;
      const stemInfo = [];
      for (const s of stems) stemInfo.push({ s, ...(await inspectOnce(player.index.stems[name][s][0])) });
      const ref = main || stemInfo[0];
      const h = ref.head;
      notes.push(`${fmt(ref.duration, 2)} s${h ? `, ${h.codec} ${h.rate / 1000} kHz ${h.channels === 2 ? 'stereo' : `${h.channels} ch`}` : ''}`);
      if (h && h.rate !== 48000) notes.push(`<span class="warn">deliver 48 kHz (this is ${h.rate / 1000} kHz)</span>`);
      if (h && h.channels !== 2) notes.push('<span class="warn">deliver stereo</span>');
      if (main) {
        const target = TARGET[kind];
        const off = main.lufs - target;
        notes.push(`<span class="${Math.abs(off) <= 2 ? 'ok' : 'warn'}">${fmt(main.lufs)} LUFS</span> (aim ${target})`);
        notes.push(`<span class="${main.peakDb <= -1 ? 'ok' : 'bad'}">peak ${fmt(main.peakDb)} dBFS</span>`);
      }
      for (const st of stemInfo) {
        if (Math.abs(st.duration - ref.duration) > 0.001) notes.push(`<span class="bad">stem ${st.s} is ${fmt(st.duration, 3)} s; every stem must match ${fmt(ref.duration, 3)} s</span>`);
      }
      if (stemInfo.length && !stems.includes('ambient') && !/boss|chairman/.test(name)) notes.push('<span class="warn">no ambient stem: the quietest moments are silent</span>');
      if (kind === 'loop') {
        const m = meta(name);
        const end = m.loopEnd || ref.duration;
        if (m.loopEnd && m.loopEnd > ref.duration + 0.001) notes.push('<span class="bad">loopEnd is past the end of the file</span>');
        if (end <= m.loopStart) notes.push('<span class="bad">loopEnd must be after loopStart</span>');
        if (m.bpm) {
          const bars = (end - m.loopStart) / ((60 / m.bpm) * (m.beatsPerBar || 4));
          notes.push(Math.abs(bars - Math.round(bars)) < 0.01 ? `<span class="ok">${Math.round(bars)} bars</span>` : `<span class="warn">loop is ${fmt(bars, 2)} bars: check bpm and loop points</span>`);
        } else notes.push('<span class="muted">no bpm: changes will not wait for a bar line</span>');
      }
    } catch (err) {
      notes.push(`<span class="bad">cannot decode: ${esc(err.message || err)}</span>`);
    }
    cell.innerHTML = notes.join('<br>');
  }
}

function showJson() {
  const lines = Object.entries(edits).map(([name, e]) => {
    const slot = { ...e };
    return `${name}: ${JSON.stringify(slot)}`;
  });
  $('json').textContent = lines.length
    ? `In assets/manifest.json, find the slot whose path ends in the file name and set these fields:\n\n${lines.join('\n')}`
    : 'Change a number above and its line appears here.';
}

function tickNow() {
  const s = player.status();
  $('now').textContent = s.file
    ? `Playing ${s.file}${s.asked !== s.file ? ` (for ${s.asked})` : ''} at ${s.position.toFixed(2)} s, intensity ${s.intensity}${s.stems.length ? ` (stems: ${s.stems.join(', ')})` : ''}${s.sting ? `, stinger ${s.sting}` : ''}`
    : s.sting ? `Stinger ${s.sting}` : 'Nothing playing';
  for (const b of document.querySelectorAll('[data-int]')) b.classList.toggle('on', Number(b.dataset.int) === s.intensity);
}

document.addEventListener('click', async (e) => {
  const t = e.target;
  if (ctx.state === 'suspended') await ctx.resume();
  if (t.dataset.play) { await player.play(t.dataset.play); }
  if (t.dataset.seam) {
    // Start a few seconds before the loop end: the wrap is what to listen for.
    const name = t.dataset.seam;
    player.stop(0.05);
    await player.play(name);
    const cur = player.current;
    if (cur) {
      const m = meta(name);
      const end = m.loopEnd || cur.duration;
      const from = Math.max(0, end - 4);
      for (const l of cur.layers) { l.src.stop(); }
      const at = ctx.currentTime + 0.05;
      cur.layers = cur.layers.map((l) => {
        const src = ctx.createBufferSource();
        src.buffer = l.src.buffer; src.loop = true; src.loopStart = m.loopStart; src.loopEnd = end;
        src.connect(l.gain);
        src.start(at, from);
        return { ...l, src };
      });
      cur.startAt = at - from;
    }
  }
  if (t.dataset.sting) player.playSting(t.dataset.sting);
  if (t.dataset.int !== undefined) player.setIntensity(Number(t.dataset.int));
  if (t.id === 'stop') player.stop(1);
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset.k) return;
  const name = t.dataset.name;
  edits[name] = { ...(edits[name] || {}), [t.dataset.k]: Number(t.value) };
  showJson();
  checkOne(name);
  // Loop and level changes apply the next time the track starts.
  if (player.current && player.current.file === name) { player.stop(0.05); player.play(name); }
});

$('vol').addEventListener('input', (e) => player.setVolume(Number(e.target.value)));
render();
setInterval(tickNow, 200);
checkAll();
window.__bench = { player, edits, STEMS };
