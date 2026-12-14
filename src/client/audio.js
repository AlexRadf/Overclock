// Placeholder audio: short WebAudio beeps only. Real sound replaces these via assets/manifest.json.
let ctx = null;
let volume = 0.4;

export function setVolume(v) { volume = v; }

function getCtx() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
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

export const sfx = {
  hit: () => beep(300, 0.05),
  kill: () => beep(660, 0.12),
  ui: () => beep(520, 0.03, 'sine'),
  death: () => beep(120, 0.3, 'sawtooth'),
};
