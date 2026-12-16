// HUD art: ability icons and class portraits from assets/hud/ (see ASSETS.md). Every piece starts as a generated
// placeholder SVG (scripts/hud-placeholders.mjs). A final file with the same name as PNG or WebP beside it wins
// over the SVG, so swapping art needs no code change.
let files = {};
try {
  // Vite replaces this call with the bundled file URLs. Outside Vite (node tests) it throws and no art loads.
  files = import.meta.glob('../../assets/hud/{icons,portraits}/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' });
} catch { files = {}; }

const byName = {};
for (const [path, url] of Object.entries(files)) {
  const m = path.match(/hud\/(icons|portraits)\/([a-z0-9_]+)\.(svg|png|webp)$/);
  if (!m) continue;
  const key = `${m[1]}/${m[2]}`;
  if (!byName[key] || m[3] !== 'svg') byName[key] = url;
}

export const iconUrl = (abilityId) => byName[`icons/${abilityId}`] || null;
export const portraitUrl = (classId) => byName[`portraits/${classId}`] || null;
