// Renders the art-direction reference sheet (assets/refs/art-style.png): the look from ART_DIRECTION.md on one
// page. It shows the palette (read live from src/client/theme.css), the shape language per class, the
// stylised-PBR material recipe, the lighting setup, a value check on a current screenshot, and the references.
//   node scripts/art-refs.mjs [screenshot.png]
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES } from '../src/shared/classes.js';

const root = new URL('..', import.meta.url).pathname;
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = await import('/opt/node-tools/node_modules/playwright/index.js'); }
const chromium = pw.chromium || pw.default.chromium;
const shot = process.argv[2] || join(root, 'screenshots/pvp-conquest.png');
const outDir = join(root, 'assets/refs');
mkdirSync(outDir, { recursive: true });
const dataUrl = (p, type) => `data:${type};base64,${readFileSync(p).toString('base64')}`;
const shotUrl = existsSync(shot) ? dataUrl(shot, 'image/png') : null;

// The palette, straight from theme.css, so the sheet never drifts from the game.
const css = readFileSync(join(root, 'src/client/theme.css'), 'utf8');
const vars = Object.fromEntries([...css.matchAll(/--oc-([a-z0-9_-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const sw = (name, label = name) => vars[name] ? `<div class="sw"><i style="background:${vars[name]}"></i><b>${label}</b><small>--oc-${name}</small></div>` : '';
const BIOMES = ['staging', 'facility', 'neon_city', 'jungle', 'temple', 'tombs', 'glacier', 'magma', 'citadel', 'orbital', 'boardroom', 'meadow'];
const biomeRow = (id) => `<div class="brow"><span>${id.replace('_', ' ')}</span>${['sky', 'fog', 'floor', 'prop', 'prop2', 'accent', 'light'].map((k) => `<i title="${k}" style="background:${vars[`biome-${id}-${k}`] || 'transparent'}"></i>`).join('')}</div>`;

// Shape language: one silhouette per class, built from its main shape (ART_DIRECTION.md, pillar 2).
const T0 = vars.team0, T1 = vars.team1, BASE = '#3a4350';
const SHAPES = {
  juggernaut: { shape: 'Squares and slabs', note: 'Wide, low, stable. Huge pauldrons, slab helmet, tower shield.', svg: `<rect x="40" y="40" width="80" height="34" rx="4" fill="${BASE}"/><rect x="28" y="72" width="104" height="58" rx="6" fill="${T0}"/><rect x="52" y="22" width="56" height="34" rx="5" fill="${BASE}"/><rect x="60" y="34" width="40" height="7" fill="#9fe2ff"/><rect x="44" y="130" width="28" height="46" rx="4" fill="${BASE}"/><rect x="88" y="130" width="28" height="46" rx="4" fill="${BASE}"/><rect x="128" y="64" width="22" height="78" rx="3" fill="${T0}"/>` },
  medic: { shape: 'Circles and capsules', note: 'Soft, rounded, approachable. Round helmet, canister backpack.', svg: `<circle cx="80" cy="40" r="20" fill="${BASE}"/><rect x="70" y="36" width="20" height="6" rx="3" fill="#9fe2ff"/><rect x="52" y="62" width="56" height="64" rx="26" fill="${T0}"/><circle cx="112" cy="80" r="12" fill="${BASE}"/><circle cx="112" cy="104" r="10" fill="${BASE}"/><rect x="58" y="124" width="18" height="52" rx="9" fill="${BASE}"/><rect x="84" y="124" width="18" height="52" rx="9" fill="${BASE}"/>` },
  gunner: { shape: 'Long verticals and rectangles', note: 'Upright, braced. A long rifle line, a monocle, ammo belts.', svg: `<rect x="66" y="16" width="28" height="34" rx="4" fill="${BASE}"/><rect x="78" y="28" width="12" height="6" fill="#9fe2ff"/><rect x="60" y="52" width="40" height="76" rx="4" fill="${T0}"/><rect x="62" y="128" width="14" height="50" fill="${BASE}"/><rect x="84" y="128" width="14" height="50" fill="${BASE}"/><rect x="96" y="20" width="8" height="120" fill="${BASE}" transform="rotate(18 100 80)"/>` },
  breacher: { shape: 'Triangles and wedges', note: 'Forward lean, sharp, dangerous. Angular plates, an arm blade.', svg: `<polygon points="64,20 104,26 92,54 62,50" fill="${BASE}"/><polygon points="74,34 98,36 96,42 74,40" fill="#9fe2ff"/><polygon points="50,58 112,52 98,124 62,128" fill="${T0}"/><polygon points="112,60 150,96 140,100 106,74" fill="#ffb35c"/><polygon points="62,128 78,128 70,178 54,178" fill="${BASE}"/><polygon points="86,126 100,124 108,178 92,178" fill="${BASE}"/>` },
};

const STYLE = `
  body { margin: 0; background: #0b1016; color: #e6eef7; font: 15px system-ui, sans-serif; width: 1600px; }
  .wrap { padding: 36px 44px; }
  h1 { font: italic 900 38px system-ui; letter-spacing: 2px; margin: 0 0 4px; text-transform: uppercase; color: #ffb35c; }
  .sub { color: #8aa0b5; margin-bottom: 22px; max-width: 1400px; }
  h2 { margin: 0 0 10px; font: 800 14px system-ui; letter-spacing: 2px; text-transform: uppercase; color: #8aa0b5; }
  .row { display: grid; gap: 24px; margin-bottom: 24px; }
  .box { background: #121b26; padding: 16px 20px; border-left: 4px solid #ffb35c; }
  .box li { margin: 4px 0; }
  .refs { grid-template-columns: repeat(3, 1fr); }
  .refs .box b { color: #ffb35c; font-size: 17px; }
  .sws { display: flex; flex-wrap: wrap; gap: 10px; }
  .sw { width: 118px; } .sw i { display: block; height: 46px; border-radius: 4px; } .sw b { display: block; font-size: 13px; margin-top: 4px; } .sw small { color: #8aa0b5; font-size: 11px; }
  .brow { display: flex; align-items: center; gap: 4px; margin: 3px 0; } .brow span { width: 90px; font-size: 12px; color: #8aa0b5; text-transform: capitalize; } .brow i { width: 34px; height: 18px; border-radius: 2px; }
  .shapes { grid-template-columns: repeat(4, 1fr); }
  .shape { background: #121b26; padding: 12px; text-align: center; } .shape svg { background: #0e151e; } .shape b { display: block; font-size: 17px; margin-top: 6px; } .shape em { display: block; color: #ffb35c; font-style: normal; font-weight: 700; } .shape small { color: #8aa0b5; }
  .mat { grid-template-columns: repeat(5, 1fr); }
  .ball { width: 150px; height: 150px; border-radius: 50%; margin: 0 auto 8px; }
  .step { text-align: center; } .step b { display: block; } .step small { color: #8aa0b5; }
  .two { grid-template-columns: 1fr 1fr; }
  .shot { width: 100%; display: block; } .grey { filter: grayscale(1) contrast(1.1); }
  .note { color: #8aa0b5; margin-top: 10px; font-size: 13px; }
`;
const team = vars.team0;
const balls = [
  ['Base colour', 'Flat, mid-value; no baked noise.', `background:${team}`],
  ['+ Gradient', 'Lighter on top, darker toward the ground.', `background: linear-gradient(180deg, #8fc8ff 0%, ${team} 45%, #1d4c80 100%)`],
  ['+ Form light', 'Big soft highlight; PBR roughness about 0.45.', `background: radial-gradient(circle at 35% 30%, #d7ecff 0%, ${team} 35%, #1a3d66 85%)`],
  ['+ Edge and rim', 'Bevel highlight on edges, cool rim from behind.', `background: radial-gradient(circle at 35% 30%, #d7ecff 0%, ${team} 35%, #1a3d66 80%); box-shadow: inset -10px -8px 0 -2px #9fe2ff, 0 0 0 3px #0b1016, 0 0 0 5px #e6eef7`],
  ['+ Emissive accent', 'Team strip or core that blooms.', `background: radial-gradient(circle at 35% 30%, #d7ecff 0%, ${team} 35%, #1a3d66 80%); box-shadow: inset -10px -8px 0 -2px #9fe2ff, 0 0 28px 6px ${team}`],
];

const html = `
  <h1>Art direction: Unreal meets stylised Overwatch and Ratchet & Clank</h1>
  <div class="sub">The look from ART_DIRECTION.md on one sheet. Chunky industrial sci-fi arenas and dramatic light (Unreal Tournament), readable shapes and clean, painted stylised-PBR surfaces (Overwatch), oversized toy-like gadgets, dense props and bright skies (Ratchet & Clank). Reference look only: every design is original.</div>
  <div class="row refs">
    <div class="box"><b>Unreal (Unreal Tournament)</b><ul><li>Industrial-gothic arenas: riveted panels, pipes, trusses</li><li>Chunky power armour with glowing team strips</li><li>Strong light against deep shadow, huge scale</li><li><i>Leave:</i> photoreal grime, brown-grey palettes</li></ul></div>
    <div class="box"><b>Overwatch</b><ul><li>Silhouette first: each class reads as a black shape</li><li>Exaggerated proportions, clean bevelled hard surfaces</li><li>Painted gradients, saturated but controlled colour</li><li><i>Leave:</i> any hero's design, outfit or weapon</li></ul></div>
    <div class="box"><b>Ratchet & Clank</b><ul><li>Oversized gadget weapons with glowing cores and moving parts</li><li>Dense props, big bright skies and vistas</li><li>Generous, bouncy effects; cartoon timing</li><li><i>Leave:</i> cuddly cartoon faces (ours wear helmets)</li></ul></div>
  </div>
  <div class="row two">
    <div class="box"><h2>Palette (live from theme.css)</h2><div class="sws">
      ${sw('team0', 'Helix Dynamics')}${sw('team1', 'Vantage Ordnance')}${sw('team2', 'PvE squad')}${sw('team3', 'Rival squad')}
      ${sw('scene-hazard', 'Danger only')}${sw('scene-boss-telegraph', 'Boss telegraph')}${sw('scene-core-shield', 'Shields')}${sw('scene-pickup', 'Pickups')}
      ${sw('rarity-common', 'Common')}${sw('rarity-rare', 'Rare')}${sw('rarity-epic', 'Epic')}${sw('rarity-legendary', 'Legendary')}
    </div><div class="note">Team colour covers 20-30% of a contractor. Reds and oranges on the floor are reserved for things that hurt.</div></div>
    <div class="box"><h2>Biome palettes: sky, fog, floor, props, accent, light</h2>${BIOMES.map(biomeRow).join('')}<div class="note">One accent per biome; keep each room within two or three hues.</div></div>
  </div>
  <h2>Shape language per class</h2>
  <div class="row shapes">
    ${Object.entries(SHAPES).map(([id, s]) => `<div class="shape"><svg width="180" height="190" viewBox="0 0 180 190">${s.svg}</svg><b>${CLASSES[id].name}</b><em>${s.shape}</em><small>${s.note}</small></div>`).join('')}
  </div>
  <h2>Material recipe: stylised PBR</h2>
  <div class="row mat">${balls.map(([b, s, st]) => `<div class="step"><div class="ball" style="${st}"></div><b>${b}</b><small>${s}</small></div>`).join('')}</div>
  <div class="row two">
    <div class="box"><h2>Lighting</h2><ul>
      <li><b>Warm key</b> from high front-side, <b>cool rim</b> from behind: characters pop off the floor.</li>
      <li>Strong contrast; deep but not black shadows; fog per biome for depth.</li>
      <li>Bloom on emissives only: team strips, weapon cores, objectives, loot.</li>
      <li>ACES Filmic tone mapping; soft directional shadows; subtle ambient occlusion. No ink outlines.</li>
      <li>Value order: floor darker than characters, sky lighter than walls.</li>
    </ul></div>
    <div class="box"><h2>Value check on a current screenshot (placeholder art)</h2>${shotUrl ? `<div class="row two" style="gap:8px;margin:0"><img class="shot" src="${shotUrl}"><img class="shot grey" src="${shotUrl}"></div><div class="note">In greyscale every contractor must still stand out from the floor. Final art should pass this test better than the placeholders do.</div>` : '<div class="note">No screenshot found.</div>'}</div>
  </div>
  <div class="note">Source: ART_DIRECTION.md. Redraw with: node scripts/art-refs.mjs. Add your own mood-board images to assets/refs/ beside this sheet.</div>`;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(`<!doctype html><style>${STYLE}</style><div class="wrap">${html}</div>`);
await page.screenshot({ path: join(outDir, 'art-style.png'), fullPage: true });
await browser.close();
writeFileSync(join(outDir, 'README.md'), '# Art references\n\n`art-style.png` is generated from ART_DIRECTION.md and theme.css by `node scripts/art-refs.mjs`. Put mood-board images here beside it (reference only: final art is original).\n');
console.log('art reference sheet written to assets/refs/art-style.png');
