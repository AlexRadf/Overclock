// Writes the placeholder HUD art (ability icons and class portraits) under assets/hud/ and lists each piece in
// assets/manifest.json as a placeholder slot. Run it again after adding an ability or a class:
//   node scripts/hud-placeholders.mjs
// A placeholder is never overwritten once its slot is marked "final".
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES, buildAbilities } from '../src/shared/classes.js';

const root = new URL('..', import.meta.url).pathname;
const manifestPath = join(root, 'assets/manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

// Glyph family per ability, so even the placeholders read differently at a glance.
const GLYPH = {
  bulwark_slam: 'rings', pulse_taunt: 'rings', iron_guard: 'shield', bastion: 'star', charge: 'dash',
  repair_beam: 'plus', nanite_cloud: 'rings', shock_dart: 'reticle', mass_triage: 'star', blink: 'dash',
  pulse_rifle: 'reticle', frag_grenade: 'burst', overcharged_shot: 'reticle', orbital_strike: 'star',
  plasma_cutter: 'blade', ripper_spin: 'blade', stim_strike: 'blade', berserk: 'star', assault_dash: 'dash',
};
const SHAPES = {
  rings: '<circle cx="64" cy="58" r="14" fill="none" stroke="#fff" stroke-width="7"/><circle cx="64" cy="58" r="30" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="10 7"/>',
  shield: '<path d="M64 24 L94 36 L90 72 Q84 90 64 98 Q44 90 38 72 L34 36 Z" fill="none" stroke="#fff" stroke-width="8"/>',
  star: '<path d="M64 20 L74 48 L104 48 L80 66 L89 96 L64 78 L39 96 L48 66 L24 48 L54 48 Z" fill="#fff"/>',
  dash: '<path d="M30 34 L58 60 L30 86 M56 34 L84 60 L56 86" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>',
  plus: '<path d="M54 26 H74 V50 H98 V70 H74 V94 H54 V70 H30 V50 H54 Z" fill="#fff"/>',
  reticle: '<circle cx="64" cy="60" r="24" fill="none" stroke="#fff" stroke-width="7"/><path d="M64 22 V42 M64 78 V98 M26 60 H46 M82 60 H102" stroke="#fff" stroke-width="7"/>',
  burst: '<circle cx="64" cy="64" r="16" fill="#fff"/><path d="M64 22 V38 M64 90 V106 M22 64 H38 M90 64 H106 M35 35 L46 46 M82 82 L93 93 M93 35 L82 46 M46 82 L35 93" stroke="#fff" stroke-width="7"/>',
  blade: '<path d="M32 96 L88 28 L98 30 L100 40 L44 104 Z" fill="#fff"/><path d="M28 86 L46 104" stroke="#fff" stroke-width="8"/>',
};
const initials = (name) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

// Ability icon: a single-colour glyph on transparent. The HUD uses it as a mask and tints it, so final art
// must be one colour (any) with alpha.
function iconSvg(id, name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <!-- PLACEHOLDER: ability icon "${name}" (${id}). Replace with final art; see ASSETS.md. -->
  ${SHAPES[GLYPH[id] || 'star']}
  <text x="6" y="122" font-family="sans-serif" font-size="18" font-weight="900" fill="#fff">${initials(name)}</text>
  <text x="122" y="122" text-anchor="end" font-family="sans-serif" font-size="12" font-weight="700" fill="#fff" opacity="0.7">PH</text>
</svg>
`;
}

// Class portrait: a framed bust. Full colour in the final art; the placeholder is grey with the class name.
function portraitSvg(id, name, role) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <!-- PLACEHOLDER: class portrait "${name}". Replace with final art; see ASSETS.md. -->
  <rect width="256" height="256" fill="#20262e"/>
  <path d="M0 0 H256 V256 H0 Z" fill="none" stroke="#3a4450" stroke-width="12"/>
  <circle cx="128" cy="104" r="50" fill="#5a6572"/>
  <path d="M40 256 Q46 170 128 162 Q210 170 216 256 Z" fill="#4a5462"/>
  <rect x="0" y="188" width="256" height="40" fill="#000" opacity="0.55"/>
  <text x="128" y="215" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="900" fill="#fff" letter-spacing="2">${name.toUpperCase()}</text>
  <text x="128" y="36" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#fff" opacity="0.65" letter-spacing="3">PLACEHOLDER</text>
  <text x="128" y="246" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#fff" opacity="0.6">${role}</text>
</svg>
`;
}

const slots = new Map(manifest.slots.map((s) => [s.id, s]));
function put(slot, file, body) {
  const old = slots.get(slot.id);
  if (old && old.status === 'final') return;
  mkdirSync(join(root, slot.path, '..'), { recursive: true });
  writeFileSync(join(root, slot.path), body);
  if (old) Object.assign(old, slot); else { manifest.slots.push(slot); slots.set(slot.id, slot); }
}

const seen = new Set();
for (const [cid, c] of Object.entries(CLASSES)) {
  const talents = [null, ...(c.talents || []).map((t) => t.id || t), ...(c.altTalents || []).map((t) => t.id || t)];
  for (const t of talents) {
    for (const def of Object.values(buildAbilities(cid, t))) {
      if (seen.has(def.id)) continue;
      seen.add(def.id);
      put({ id: `hud.icon.${def.id}`, type: 'hud-icon', status: 'placeholder', path: `assets/hud/icons/${def.id}.svg`, size: '128x128', reference: 'assets/hud/refs/ability-icons.png' }, def.id, iconSvg(def.id, def.name));
    }
  }
  put({ id: `hud.portrait.${cid}`, type: 'hud-portrait', status: 'placeholder', path: `assets/hud/portraits/${cid}.svg`, size: '256x256', reference: 'assets/hud/refs/class-portraits.png' }, cid, portraitSvg(cid, c.name, c.role || ''));
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`hud placeholders: ${seen.size} ability icons, ${Object.keys(CLASSES).length} portraits`);
