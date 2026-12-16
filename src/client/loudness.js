// Loudness check for the music test bench: integrated loudness in LUFS (ITU-R BS.1770: K-weighting, 400 ms
// blocks, absolute gate at -70 LUFS and relative gate at -10 LU) and the sample peak in dBFS. Pure functions on
// Float32Array channels, so tests can run them in Node. Good to about half a LU; a mastering meter has the final say.

function biquad(b0, b1, b2, a0, a1, a2) { return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }; }

// The two K-weighting stages for a sample rate: a +4 dB high shelf near 1.5 kHz and a high-pass near 38 Hz.
export function kWeighting(rate) {
  const shelf = (() => {
    const G = 4.0, Q = Math.SQRT1_2, fc = 1500;
    const A = Math.pow(10, G / 40), w = (2 * Math.PI * fc) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * Q), sA = Math.sqrt(A);
    return biquad(A * ((A + 1) + (A - 1) * c + 2 * sA * al), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - 2 * sA * al),
      (A + 1) - (A - 1) * c + 2 * sA * al, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - 2 * sA * al);
  })();
  const hp = (() => {
    const Q = 0.5, fc = 38, w = (2 * Math.PI * fc) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * Q);
    return biquad((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  })();
  return [shelf, hp];
}

function filter(x, f) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

// channels: Float32Array per channel (left and right weigh 1). Returns { lufs, peakDb }.
export function measure(channels, rate) {
  let peak = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a; }
  const [shelf, hp] = kWeighting(rate);
  const weighted = channels.map((ch) => filter(filter(ch, shelf), hp));
  const block = Math.round(rate * 0.4), step = Math.round(rate * 0.1);
  const powers = [];
  const n = weighted[0] ? weighted[0].length : 0;
  for (let start = 0; start + block <= n; start += step) {
    let z = 0;
    for (const ch of weighted) {
      let sum = 0;
      for (let i = start; i < start + block; i++) sum += ch[i] * ch[i];
      z += sum / block;
    }
    powers.push(z);
  }
  const L = (p) => -0.691 + 10 * Math.log10(p);
  const abs = powers.filter((p) => L(p) > -70);
  if (!abs.length) return { lufs: -Infinity, peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity };
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((p) => L(p) > rel);
  const lufs = L(gated.reduce((a, b) => a + b, 0) / gated.length);
  return { lufs, peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity };
}
