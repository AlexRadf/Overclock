// The 3D scene reads its colours from theme.css, the single theme file, so UI and scene stay in step.
// Values are read once from the CSS custom properties and cached as Three.js colour numbers.
const cache = new Map();

export function themeColor(name) {
  if (cache.has(name)) return cache.get(name);
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--oc-${name}`).trim();
  // Accepts #rrggbb and #rgb (the CSS minifier shortens colours such as #ffffff to #fff).
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (!m) throw new Error(`theme.css: --oc-${name} must be a hex colour, got "${raw}"`);
  const hex = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const value = parseInt(hex, 16);
  cache.set(name, value);
  return value;
}

// Team colours: 0 Helix Dynamics, 1 Vantage Ordnance, 2 and 3 the dungeon squads. Map data keys teams as strings.
export function teamColor(team) {
  const t = team === null || team === undefined || team === '' ? NaN : Number(team);
  return t === 0 || t === 1 || t === 2 || t === 3 ? themeColor(`team${t}`) : null;
}

// The raw CSS value of a theme variable, for canvas drawing (screens and signs in the scene).
export function themeCss(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--oc-${name}`).trim();
}

// A biome's colour part (sky, fog, floor, accent, prop, prop2, light, particle) from theme.css.
export function biomeColor(id, part) {
  return themeColor(`biome-${id}-${part}`);
}
