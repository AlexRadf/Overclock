// Renders the HUD art reference sheets (assets/hud/refs/*.png): one per kind of art the HUD is waiting for.
// Each sheet shows where the piece sits on the HUD, its size and format, the style to aim for, and a motif
// per item next to the current placeholder.
//   node scripts/hud-refs.mjs [hud-screenshot.png]
// The screenshot (default screenshots/esports-player-tdm.png) supplies the "where it goes" crops.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES } from '../src/shared/classes.js';

const root = new URL('..', import.meta.url).pathname;
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = await import('/opt/node-tools/node_modules/playwright/index.js'); }
const chromium = pw.chromium || pw.default.chromium;
const shot = process.argv[2] || join(root, 'screenshots/esports-player-tdm.png');
const outDir = join(root, 'assets/hud/refs');
mkdirSync(outDir, { recursive: true });
const dataUrl = (p, type) => `data:${type};base64,${readFileSync(p).toString('base64')}`;
const shotUrl = dataUrl(shot, 'image/png');

// What each ability does, and a motif to draw it from. Original designs; the references are for the look.
const MOTIF = {
  bulwark_slam: 'shield rim slamming down, shock ring', pulse_taunt: 'shouting visor, radiating rings', iron_guard: 'riveted tower shield',
  bastion: 'shield wall with a glowing core (ultimate)', charge: 'shoulder-first rush, speed lines',
  repair_beam: 'beam with a cross at the end', nanite_cloud: 'swarm of dots in a ring', shock_dart: 'dart with a lightning tail',
  mass_triage: 'cross bursting outward (ultimate)', blink: 'figure splitting into an afterimage',
  pulse_rifle: 'rifle muzzle with a pulse ring', frag_grenade: 'grenade with shrapnel lines', overcharged_shot: 'crackling heavy round',
  orbital_strike: 'beam from the sky onto a target ring (ultimate)',
  plasma_cutter: 'glowing blade edge', ripper_spin: 'spinning blades in a circle', stim_strike: 'fist with a syringe spike',
  berserk: 'snarling visor with heat lines (ultimate)', assault_dash: 'double chevron with a blade',
};
const LOOK = {
  juggernaut: 'Heavy plated tank. Huge pauldrons, slab helmet with a narrow visor, riveted shield on the back.',
  medic: 'Field medic. Lighter armour, backpack nanite canisters, a lit visor, a cross marking on the shoulder.',
  gunner: 'Ranged specialist. Long rifle over the shoulder, targeting monocle, ammo belts, braced stance.',
  breacher: 'Close-quarters assault. Angular armour, plasma blade on one arm, aggressive forward lean.',
};

const STYLE = `
  body { margin: 0; background: #0b1016; color: #e6eef7; font: 15px system-ui, sans-serif; width: 1600px; }
  .wrap { padding: 36px 44px; }
  h1 { font: italic 900 38px system-ui; letter-spacing: 2px; margin: 0 0 4px; text-transform: uppercase; color: #ffb35c; }
  .sub { color: #8aa0b5; margin-bottom: 22px; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
  .box { background: #121b26; padding: 16px 20px; border-left: 4px solid #ffb35c; }
  .box h2 { margin: 0 0 8px; font: 800 14px system-ui; letter-spacing: 2px; text-transform: uppercase; color: #8aa0b5; }
  .box li { margin: 4px 0; }
  .crop { width: 100%; height: 190px; background-repeat: no-repeat; border: 2px dashed #ffb35c; }
  .grid { display: grid; gap: 14px; margin-top: 24px; }
  .cell { background: #121b26; padding: 12px; display: flex; gap: 14px; align-items: center; }
  .ph { background: #2a3442; flex: none; display: flex; align-items: center; justify-content: center; }
  .ph img { display: block; }
  .cell b { display: block; font-size: 16px; }
  .cell small { color: #8aa0b5; display: block; margin-top: 3px; }
  .tag { display: inline-block; font: 800 11px system-ui; padding: 2px 6px; background: #ffb35c; color: #0b1016; margin-right: 6px; }
  .note { color: #8aa0b5; margin-top: 22px; font-size: 13px; }
`;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
async function render(name, html) {
  await page.setContent(`<!doctype html><style>${STYLE}</style><div class="wrap">${html}</div>`);
  await page.screenshot({ path: join(outDir, name), fullPage: true });
}

// Ability icons
const abilities = [];
for (const [cid, c] of Object.entries(CLASSES)) {
  for (const [key, def] of Object.entries(c.abilities)) abilities.push({ cid, cls: c.name, key, def });
}
await render('ability-icons.png', `
  <h1>Art request: ability icons (${abilities.length})</h1>
  <div class="sub">Placeholder art is in place (assets/hud/icons/*.svg). Replace each file, or drop a PNG or WebP with the same name beside it, then set the manifest slot to "final".</div>
  <div class="cols">
    <div class="box"><h2>Where it goes: the ability bar, bottom centre</h2><div class="crop" style="background-image:url(${shotUrl}); background-position: -420px -590px; background-size: 1280px 720px;"></div></div>
    <div class="box"><h2>Spec and look</h2><ul>
      <li><b>128 x 128</b>, one colour on transparent (SVG, PNG or WebP). The HUD tints it: white when ready, grey on cooldown, red when out of reach, gold for the ultimate and when the class drive empowers it.</li>
      <li>Shown at <b>40 px</b> (52 px for the ultimate): a bold silhouette with strokes at least 8 px at full size. No text.</li>
      <li><b>Unreal Tournament</b>: the clean, chunky weapon-bar glyphs, readable from across the room.</li>
      <li><b>Ratchet & Clank</b>: playful, exaggerated shapes with weight; a little overshoot and bevel is welcome.</li>
      <li>One idea per icon, centred, inside a 112 px safe area. Ultimates can be busier.</li>
    </ul></div>
  </div>
  <div class="grid" style="grid-template-columns: repeat(4, 1fr);">
    ${abilities.map(({ cls, key, def }) => `<div class="cell"><div class="ph"><img src="${dataUrl(join(root, `assets/hud/icons/${def.id}.svg`), 'image/svg+xml')}" width="64" height="64" style="filter: invert(0)"></div><div><span class="tag">${cls} ${key}</span><b>${def.name}</b><small>${MOTIF[def.id] || ''}</small><small>${def.kind || ''}${def.range ? ` · ${def.range} m` : ''}${def.radius ? ` · ${def.radius} m radius` : ''} · ${def.cooldown}s cooldown</small></div></div>`).join('')}
  </div>
  <div class="note">Reference look only: Unreal Tournament and Ratchet & Clank are the inspiration for style. Draw original icons; do not trace or copy either game's art. Add your own mood-board images to assets/hud/refs/ next to this sheet.</div>`);

// Class portraits
await render('class-portraits.png', `
  <h1>Art request: class portraits (${Object.keys(CLASSES).length})</h1>
  <div class="sub">Placeholder art is in place (assets/hud/portraits/*.svg). Replace each file, or drop a PNG or WebP with the same name beside it, then set the manifest slot to "final".</div>
  <div class="cols">
    <div class="box"><h2>Where it goes: the vitals panel, bottom left</h2><div class="crop" style="background-image:url(${shotUrl}); background-position: -4px -600px; background-size: 1280px 720px;"></div></div>
    <div class="box"><h2>Spec and look</h2><ul>
      <li><b>256 x 256</b>, full colour, square, head and shoulders in three-quarter view. Shown at <b>76 px</b> inside a frame in the team colour, so keep the art team-neutral.</li>
      <li>The bottom-left corner is covered by the class tag: keep the face clear of it.</li>
      <li><b>Ratchet & Clank</b>: chunky, characterful proportions, a big readable silhouette, warm rim light, expressive helmet or visor.</li>
      <li><b>Unreal Tournament</b>: armoured arena-fighter swagger, hard-surface detail, a dark backdrop with a coloured edge light.</li>
      <li>Must read at 76 px: one strong shape per class.</li>
    </ul></div>
  </div>
  <div class="grid" style="grid-template-columns: repeat(2, 1fr);">
    ${Object.entries(CLASSES).map(([cid, c]) => `<div class="cell"><div class="ph"><img src="${dataUrl(join(root, `assets/hud/portraits/${cid}.svg`), 'image/svg+xml')}" width="128" height="128"></div><div><span class="tag">${c.role || ''}</span><b>${c.name}</b><small>${LOOK[cid] || ''}</small><small>HP ${c.hp}</small></div></div>`).join('')}
  </div>
  <div class="note">Reference look only: Unreal Tournament and Ratchet & Clank are the inspiration for style. Draw original characters; do not trace or copy either game's art. Add your own mood-board images to assets/hud/refs/ next to this sheet.</div>`);

await browser.close();
console.log('hud reference sheets written to assets/hud/refs/');
