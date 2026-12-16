// Music player. Plays the tracks in assets/music/ (see MUSIC_BRIEFS.md): looping beds with optional stems and
// phase sections, bar-synced changes, and stingers that duck the bed. A missing file is silence, or the next
// file in its fallback list (musiccues.js), so the score can arrive one track at a time.
//
// The files are found at build time: any .ogg (or .m4a, .mp3, .wav) in assets/music/ is bundled, and
// assets/music/stems/<track>/<stem>.ogg adds stems to <track>. Loop points, tempo and level come from the
// track's slot in assets/manifest.json (loopStart, loopEnd, bpm, beatsPerBar, gainDb).
import manifest from '../../assets/manifest.json' with { type: 'json' };
import { STEMS, INTENSITY, STING_PRIORITY, resolveFile, toNextBar, pickTrack, intensityFor, IntensityFollower } from './musiccues.js';
import { getCtx } from './audio.js';

const EXT_ORDER = ['ogg', 'm4a', 'mp3', 'wav'];

// name -> [url, ...] in EXT_ORDER, and track -> { stem: [url, ...] }.
function indexFiles(urls) {
  const tracks = {}, stems = {};
  for (const [path, url] of Object.entries(urls)) {
    const m = /assets\/music\/(?:stems\/([^/]+)\/)?([^/]+)\.(ogg|m4a|mp3|wav)$/.exec(path);
    if (!m) continue;
    const [, owner, name, ext] = m;
    const list = owner ? ((stems[owner] ||= {})[name] ||= []) : (tracks[name] ||= []);
    list.push({ url, ext });
  }
  const sort = (l) => l.sort((a, b) => EXT_ORDER.indexOf(a.ext) - EXT_ORDER.indexOf(b.ext)).map((x) => x.url);
  for (const k of Object.keys(tracks)) tracks[k] = sort(tracks[k]);
  for (const t of Object.values(stems)) for (const k of Object.keys(t)) t[k] = sort(t[k]);
  return { tracks, stems };
}

// Manifest settings per file name (the slot's path without folder and extension).
export function trackMeta(name) {
  const slot = manifest.slots.find((s) => s.type === 'music' && s.path && s.path.replace(/^.*\//, '').replace(/\.\w+$/, '') === name);
  return {
    loopStart: slot && slot.loopStart ? slot.loopStart : 0,
    loopEnd: slot && slot.loopEnd ? slot.loopEnd : 0, // 0: the end of the file
    bpm: slot && slot.bpm ? slot.bpm : 0,
    beatsPerBar: slot && slot.beatsPerBar ? slot.beatsPerBar : 4,
    gainDb: slot && slot.gainDb ? slot.gainDb : 0,
    kind: slot ? slot.kind : null,
  };
}

const dbToGain = (db) => Math.pow(10, db / 20);
const DUCK = dbToGain(-6); // stingers lower the bed by 6 dB
const MAX_BAR_WAIT = 4; // never wait longer than this for a bar line

export class MusicPlayer {
  // ctx: an AudioContext. files: { path: url } (import.meta.glob output); meta: name -> settings.
  constructor(ctx, files, meta = trackMeta) {
    this.ctx = ctx;
    this.meta = meta;
    this.index = indexFiles(files);
    this.buffers = new Map(); // url-list key -> AudioBuffer, most recent last
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.bed = ctx.createGain(); // ducked by stingers
    this.bed.connect(this.master);
    this.stingBus = ctx.createGain();
    this.stingBus.connect(this.master);
    this.current = null; // { name, file, startAt, meta, fader, layers: [{ stem, gain, src }] }
    this.wanted = null;
    this.intensity = 0;
    this.sting = null; // { name, src, endsAt, priority }
    this.token = 0;
    this.volume = 0.5;
    this.master.gain.value = this.volume;
    this.listeners = new Set();
  }

  has(name) { return !!this.index.tracks[name] || !!this.index.stems[name]; }
  available() { return Object.keys(this.index.tracks).sort(); }
  stemsOf(name) { return this.index.stems[name] ? Object.keys(this.index.stems[name]).filter((s) => STEMS.includes(s)) : []; }

  setVolume(v) {
    this.volume = v;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this.status()); }

  // Decodes the first URL that the browser can play. Keeps up to 8 decoded loops (stingers stay).
  async load(urls) {
    const key = urls.join('|');
    if (this.buffers.has(key)) {
      const b = this.buffers.get(key);
      this.buffers.delete(key); this.buffers.set(key, b);
      return b;
    }
    let lastErr = null;
    for (const url of urls) {
      try {
        const res = await fetch(url);
        const data = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(data);
        this.buffers.set(key, buf);
        this.trim();
        return buf;
      } catch (err) { lastErr = err; }
    }
    throw lastErr || new Error('no playable file');
  }

  trim() {
    const loops = [...this.buffers.keys()].filter((k) => !/sting_/.test(k));
    while (loops.length > 8) this.buffers.delete(loops.shift());
  }

  // Seconds into the file for a playing track, folded into its loop.
  position(track = this.current, at = this.ctx.currentTime) {
    if (!track) return 0;
    let pos = at - track.startAt;
    const { loopStart } = track.meta;
    const loopEnd = track.meta.loopEnd || track.duration;
    if (pos > loopEnd && loopEnd > loopStart) pos = loopStart + ((pos - loopStart) % (loopEnd - loopStart));
    return Math.max(0, pos);
  }

  // Asks for a track by name (before fallbacks). Changing to a section of the same piece (boss -> boss_phase2)
  // happens on the next bar line with a short crossfade; changing piece waits for the bar line too (when bpm is
  // set) and crossfades over two seconds. delay holds the start, for example until a stinger finishes.
  async play(name, { delay = 0 } = {}) {
    const file = name ? resolveFile(name, (n) => this.has(n)) : null;
    if (this.wanted === file) return;
    this.wanted = file;
    const token = ++this.token;
    if (!file) { this.fadeOut(this.current, 2); this.current = null; this.emit(); return; }
    const stemNames = this.stemsOf(file);
    const parts = stemNames.length ? stemNames.map((s) => ({ stem: s, urls: this.index.stems[file][s] })) : [{ stem: null, urls: this.index.tracks[file] }];
    let buffers;
    try { buffers = await Promise.all(parts.map((p) => this.load(p.urls))); } catch (err) {
      console.warn(`[music] cannot play ${file}:`, err && err.message ? err.message : err);
      return;
    }
    if (token !== this.token) return; // a newer request won while this one loaded
    const old = this.current;
    const sameFamily = old && family(old.file) === family(file);
    const now = this.ctx.currentTime;
    let at = now + 0.05 + delay;
    if (old) at = Math.max(at, now + Math.min(MAX_BAR_WAIT, toNextBar(this.position(old, now), old.meta)));
    const meta = this.meta(file);
    const fader = this.ctx.createGain();
    fader.gain.value = dbToGain(meta.gainDb);
    fader.connect(this.bed);
    const layers = parts.map((p, i) => {
      const src = this.ctx.createBufferSource();
      src.buffer = buffers[i];
      src.loop = true;
      src.loopStart = meta.loopStart;
      src.loopEnd = meta.loopEnd || buffers[i].duration;
      const gain = this.ctx.createGain();
      gain.gain.value = this.layerLevel(p.stem);
      src.connect(gain).connect(fader);
      src.start(at);
      return { stem: p.stem, src, gain };
    });
    this.current = { name, file, startAt: at, meta, fader, layers, duration: buffers[0].duration };
    if (old) this.fadeOut(old, sameFamily ? 0.15 : 2, at);
    this.emit();
  }

  layerLevel(stem) {
    if (!stem) return 1;
    return this.intensity >= INTENSITY[stem] ? 1 : 0;
  }

  // 0-3. Stem layers fade in or out over a bar (at least a second), starting on the next bar line.
  setIntensity(level) {
    if (level === this.intensity) return;
    this.intensity = level;
    const t = this.current;
    if (!t) return;
    const now = this.ctx.currentTime;
    const at = now + Math.min(MAX_BAR_WAIT, toNextBar(this.position(t, now), t.meta));
    const bar = t.meta.bpm ? (60 / t.meta.bpm) * t.meta.beatsPerBar : 1.5;
    for (const l of t.layers) {
      if (!l.stem) continue;
      const g = l.gain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, at);
      g.linearRampToValueAtTime(this.layerLevel(l.stem), at + Math.max(1, bar));
    }
    this.emit();
  }

  fadeOut(track, seconds, from = this.ctx.currentTime) {
    if (!track) return;
    const g = track.fader.gain;
    g.cancelScheduledValues(from);
    g.setValueAtTime(g.value, from);
    g.linearRampToValueAtTime(0, from + seconds);
    for (const l of track.layers) { try { l.src.stop(from + seconds + 0.05); } catch { /* already stopped */ } }
  }

  stop(seconds = 1.5) { this.wanted = null; this.token++; this.fadeOut(this.current, seconds); this.current = null; this.emit(); }

  // Plays a stinger over the bed. A playing stinger is only cut by one at least as important.
  async playSting(name) {
    const urls = this.index.tracks[name];
    if (!urls) return false;
    const priority = STING_PRIORITY[name] ?? 0;
    const now = this.ctx.currentTime;
    if (this.sting && this.sting.endsAt > now && this.sting.priority > priority) return false;
    let buf;
    try { buf = await this.load(urls); } catch { return false; }
    const t = this.ctx.currentTime;
    if (this.sting && this.sting.endsAt > t) {
      if (this.sting.priority > priority) return false;
      this.sting.gain.gain.setTargetAtTime(0, t, 0.03);
      try { this.sting.src.stop(t + 0.15); } catch { /* done */ }
    }
    const meta = this.meta(name);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = dbToGain(meta.gainDb);
    src.connect(gain).connect(this.stingBus);
    src.start(t);
    const endsAt = t + buf.duration;
    this.sting = { name, src, gain, endsAt, priority };
    // Duck the bed for the stinger, then bring it back over a second.
    const b = this.bed.gain;
    b.cancelScheduledValues(t);
    b.setValueAtTime(b.value, t);
    b.linearRampToValueAtTime(DUCK, t + 0.08);
    b.setValueAtTime(DUCK, Math.max(t + 0.08, endsAt - 0.3));
    b.linearRampToValueAtTime(1, endsAt + 0.9);
    this.emit();
    return true;
  }

  // Seconds left on a playing stinger (0 if none).
  stingLeft() { return this.sting ? Math.max(0, this.sting.endsAt - this.ctx.currentTime) : 0; }

  status() {
    const t = this.current;
    return {
      wanted: this.wanted, file: t ? t.file : null, asked: t ? t.name : null,
      position: t ? Math.round(this.position(t) * 100) / 100 : 0,
      intensity: this.intensity,
      stems: t ? t.layers.filter((l) => l.stem).map((l) => l.stem) : [],
      sting: this.sting && this.stingLeft() > 0 ? this.sting.name : null,
      available: this.available(),
      state: this.ctx.state,
    };
  }
}

// boss_phase2 and boss are one piece; raid_chairman_phase3 and raid_chairman too.
function family(file) { return file.replace(/_phase\d$/, ''); }

// ---------- The game's player ----------
// Created on first use, so pages that never play music never decode anything.
let player = null;
let files = {};
try {
  files = import.meta.glob('../../assets/music/**/*.{ogg,m4a,mp3,wav}', { eager: true, query: '?url', import: 'default' });
} catch { files = {}; } // outside Vite (Node tests) there are no files

export function musicFiles() { return files; }

export function getMusic() {
  if (player) return player;
  const ctx = getCtx();
  if (!ctx) return null;
  player = new MusicPlayer(ctx, files);
  return player;
}

// Decides what plays: main.js reports the screen, game.js the state of the match (see Game.musicState).
export class MusicDirector {
  constructor(getPlayer = getMusic) {
    this.getPlayer = getPlayer;
    this.screen = null; // set by main.js on the first screen
    this.game = null;
    this.follower = new IntensityFollower(4);
    this.holding = false; // a victory or defeat stinger is playing before the results track
    this.volume = 0.5;
  }

  get player() {
    const p = this.getPlayer();
    if (p && p.volume !== this.volume) p.setVolume(this.volume);
    return p;
  }

  setVolume(v) { this.volume = v; const p = this.getPlayer(); if (p) p.setVolume(v); }

  setScreen(screen) {
    if (screen === this.screen) return;
    this.screen = screen;
    if (screen !== 'match') this.game = null;
    this.tick();
  }

  setGame(state) { this.game = state; }

  // A one-off stinger for a match event (musiccues.stingFor).
  sting(name) { const p = this.player; if (p && name) p.playSting(name); }

  // The match is over: the bed fades, the victory or defeat stinger plays, then the results track.
  async result(stingName) {
    this.screen = 'results';
    this.game = null;
    const p = this.player;
    if (!p) return;
    this.holding = true;
    p.stop(1.2);
    if (stingName) await p.playSting(stingName);
    this.holding = false;
    if (this.screen === 'results') p.play('results', { delay: Math.max(0, p.stingLeft() - 0.4) });
  }

  // Called a few times a second.
  tick(now = performance.now() / 1000) {
    const p = this.player;
    if (!p || this.holding) return;
    const g = this.screen === 'match' && this.game ? this.game : {};
    const name = pickTrack({ screen: this.screen, ...g });
    if (name) p.play(name);
    p.setIntensity(this.screen === 'match' ? this.follower.update(intensityFor(g), now) : 0);
  }

  status() { const p = this.getPlayer(); return p ? { screen: this.screen, ...p.status() } : { screen: this.screen, state: 'no audio' }; }
}

export const music = new MusicDirector();
if (typeof window !== 'undefined') window.__ocMusic = music;
