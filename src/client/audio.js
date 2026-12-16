// Placeholder sound effects: short WebAudio tones and noise bursts. Real sounds replace these via assets/manifest.json.
// Music is music.js.
let ctx = null;
let volume = 0.4;

export function setVolume(v) { volume = v; }

// One AudioContext for effects and music (music.js). Browsers start it suspended until the first click or key
// press, so the first gesture resumes it.
export function getCtx() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const resume = () => { if (ctx.state === 'suspended') ctx.resume(); };
    for (const ev of ['pointerdown', 'keydown']) globalThis.addEventListener?.(ev, resume, { capture: true });
  }
  return ctx;
}

export function beep(freq = 440, dur = 0.08, type = 'square') {
  const c = getCtx();
  if (!c || volume <= 0) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = volume * 0.15;
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

// Shaped sounds built from oscillators and filtered noise. gain scales with distance from the camera subject.
let noiseBuf = null;
let lastAt = 0, burst = 0;
function noise(c) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
// Too many sounds in one instant turn to mush: at most 6 per 60 ms.
function allow(c) {
  if (c.currentTime - lastAt > 0.06) { lastAt = c.currentTime; burst = 0; }
  return ++burst <= 6;
}
function env(c, g, peak, attack, decay) {
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function tone(freq, freq2, dur, type, peak) {
  const c = getCtx();
  if (!c || volume <= 0 || !allow(c)) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), c.currentTime + dur);
  env(c, g, volume * peak, 0.005, dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur + 0.05);
}
function hiss(filterType, freq, q, dur, peak) {
  const c = getCtx();
  if (!c || volume <= 0 || !allow(c)) return;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noise(c);
  f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  env(c, g, volume * peak, 0.004, dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(); src.stop(c.currentTime + dur + 0.05);
}

export const sfx = {
  hit: (k = 1) => { hiss('lowpass', 900, 1, 0.12, 0.5 * k); tone(160, 70, 0.12, 'sine', 0.35 * k); },
  melee: (k = 1) => { hiss('bandpass', 1400, 1.2, 0.09, 0.45 * k); tone(110, 55, 0.14, 'triangle', 0.4 * k); },
  zap: (k = 1) => { tone(1400, 380, 0.09, 'sawtooth', 0.12 * k); hiss('highpass', 3000, 0.7, 0.05, 0.12 * k); },
  boom: (k = 1) => { hiss('lowpass', 420, 0.8, 0.45, 0.8 * k); tone(90, 32, 0.4, 'sine', 0.5 * k); },
  crit: (k = 1) => { tone(1500, 2100, 0.1, 'square', 0.1 * k); tone(2200, 2600, 0.14, 'sine', 0.12 * k); },
  heal: (k = 1) => { tone(520, 880, 0.22, 'sine', 0.14 * k); },
  hurt: () => { tone(220, 90, 0.18, 'sawtooth', 0.16); hiss('lowpass', 600, 1, 0.15, 0.35); },
  kill: () => { tone(660, 990, 0.12, 'square', 0.12); tone(990, 1320, 0.18, 'sine', 0.12); },
  ui: () => beep(520, 0.03, 'sine'),
  death: () => beep(120, 0.3, 'sawtooth'),
  whiff: () => hiss('highpass', 2500, 0.6, 0.12, 0.25),
  ready: () => tone(900, 1200, 0.06, 'sine', 0.06),
  // Standing in a telegraph: a short tick that the game repeats faster as the hit gets closer.
  tick: (k = 1) => { tone(1800, 1700, 0.035, 'square', 0.07 * k); },
  // A personal callout (marked, tank buster on you): a two-note alarm.
  alert: () => { tone(740, 740, 0.09, 'square', 0.1); setTimeout(() => tone(990, 990, 0.12, 'square', 0.1), 110); },
};
