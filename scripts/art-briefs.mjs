// Writes ART_BRIEFS.md, the 3D artist's guide (one brief per model, plus the rules every file follows), from
// the model list in src/client/render/modelslots.js, and adds or updates the matching slots in
// assets/manifest.json (never touching a slot's status). Run it after adding a class, boss, mob or prop:
//   node scripts/art-briefs.mjs          write both
//   node scripts/art-briefs.mjs --check  exit 1 if either is out of date (the tests run this)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { modelSlots, CONTRACTOR_CLIPS, LOCO } from '../src/client/render/modelslots.js';

const root = new URL('..', import.meta.url).pathname;
const check = process.argv.includes('--check');

// Manifest id for a slot.
export function manifestId(s) {
  const k = s.key;
  if (/^characters\/(juggernaut|medic|gunner|breacher)$/.test(k)) return `model.character.${k.split('/')[1]}`;
  if (k.startsWith('characters/mobs/')) return `model.mob.${k.split('/')[2]}`;
  if (k.startsWith('characters/bosses/')) return `model.boss.${k.split('/')[2]}`;
  if (k.startsWith('characters/minions/')) return `model.lane.minion_${k.split('/')[2]}`;
  if (k.startsWith('characters/npcs/')) return `model.npc.${k.split('/')[2]}`;
  if (k.startsWith('weapons/{class}_')) return `model.weapon.${k.slice('weapons/{class}_'.length)}`;
  if (k.startsWith('weapons/')) return `model.weapon.class.${k.split('/')[1]}`;
  if (k.startsWith('cosmetics/')) return `model.cosmetic.${k.split('/')[1]}`;
  if (k.startsWith('kit/biome_prop/')) return `model.prop.${k.split('/')[2]}`;
  if (k.startsWith('kit/')) return `model.kit.${k.split('/')[1]}`;
  if (k.startsWith('lanes/')) return `model.lane.${k.split('/')[1]}`;
  return `model.${k.replace(/\//g, '.')}`;
}

const slots = modelSlots();

// ---------- Manifest ----------
const manifestPath = join(root, 'assets/manifest.json');
const manifestText = readFileSync(manifestPath, 'utf8');
const manifest = JSON.parse(manifestText);
const byId = new Map(manifest.slots.map((s) => [s.id, s]));
for (const s of slots) {
  const id = manifestId(s);
  const old = byId.get(id);
  const brief = `${s.title}: see ART_BRIEFS.md`;
  if (old) { old.path = s.file; old.brief = brief; old.reference = 'ART_BRIEFS.md'; if (s.optional) old.optional = true; continue; }
  const slot = { id, type: 'model', status: 'placeholder', path: s.file, brief, reference: 'ART_BRIEFS.md' };
  if (s.optional) slot.optional = true;
  manifest.slots.push(slot);
  byId.set(id, slot);
}
// Placeholder skeletons and clips: final characters carry their own skeleton and clips inside one .glb.
for (const s of manifest.slots) {
  if (s.type === 'rig' || s.type === 'anim') s.brief = 'Placeholder only: a final character .glb carries its own skeleton and clips (ART_BRIEFS.md)';
  if (s.id === 'model.kit.floor_tile' || s.id === 'model.kit.holo_wall') s.brief = 'Not a model: drawn in code and recoloured per biome (ART_BRIEFS.md, Surfaces)';
}
const newManifest = JSON.stringify(manifest, null, 2) + '\n';

// ---------- ART_BRIEFS.md ----------
const groups = [];
for (const s of slots) { let g = groups.find((x) => x.name === s.group); if (!g) groups.push((g = { name: s.group, items: [] })); g.items.push(s); }
const anchor = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function brief(s) {
  const L = [];
  L.push(`### ${s.title}`, '');
  L.push(`- **File:** \`${s.file}\`${s.optional ? ' (optional)' : ''}`);
  if (s.height) L.push(`- **Height:** ${s.height} m, feet on y = 0, facing +Z`);
  if (s.size) L.push(`- **Size:** ${s.size}${s.stretch ? '; stretched to fit, so keep detail even' : ''}`);
  if (s.pivot) L.push(`- **Pivot:** ${s.pivot}`);
  L.push(`- **Triangles:** ${s.tris}${s.textures ? `; textures ${s.textures}` : ''}`);
  if (s.socket) L.push(`- **Hangs from:** ${s.socket}`);
  if (s.sockets) L.push(`- **Sockets:** ${s.sockets.map((x) => `\`${x}\``).join(', ')}`);
  if (s.nodes) L.push(`- **Named nodes:** ${s.nodes.join('; ')}`);
  if (s.materials) L.push(`- **Materials:** ${s.materials.join('; ')}`);
  if (s.clips) L.push(`- **Clips:** ${s.clips.map((x) => `\`${x}\``).join(', ')}${s.optionalClips && s.optionalClips.length ? `; optional ${s.optionalClips.map((x) => `\`${x}\``).join(', ')}` : ''}`);
  if (s.speed) L.push(`- **Moves at:** ${s.speed} m/s`);
  L.push(`- **Used in:** ${s.usedIn}`);
  L.push('', s.design, '');
  return L.join('\n');
}

const count = (g) => slots.filter((s) => s.group === g && !s.optional).length;
const doc = `# Art briefs: every 3D model

<!-- Written by scripts/art-briefs.mjs from src/client/render/modelslots.js. Edit those, then run the script. -->

This is the 3D artist's guide: what each model is, where its file goes and the rules that make it work in the game. The look is in ART_DIRECTION.md (Unreal meets stylised Overwatch and Ratchet & Clank) and on the reference sheet \`assets/refs/art-style.png\`.

**How it works.** Every model has a file name. Save the \`.glb\` there and the game uses it the next time it starts; anything without a file keeps its code-built placeholder, so models can arrive one at a time. Nothing else needs changing (the manifest's \`status\` field is only for bookkeeping).

**Check your model before you play.** With \`npm run dev\` running, open http://localhost:5173/models.html (the model test bench). It lists every file below, shows the placeholder or your model next to a 1.8 m person and a 1 m grid, plays its clips in team colours, and checks height, pivot, facing, triangles, sockets, node names and clip names. Then deploy into the game to see it in place.

## Rules for every file

**Format**
- glTF 2.0 binary (\`.glb\`), one file per model, textures embedded.
- Metallic-roughness PBR materials. Textures as PNG, JPG or WebP. Meshopt compression is supported (\`gltfpack -cc\`); Draco and KTX2 are not yet.
- Blender: File > Export > glTF 2.0, Format "glTF Binary", Include "Selected Objects", Transform "+Y Up", Animation on with "Group by NLA Track" off.

**Scale and axes**
- 1 unit = 1 metre. Apply all transforms before export (scale 1, rotation 0).
- Up is +Y. The model faces **+Z** (glTF's forward; in Blender that is -Y before export).
- Characters and standing props: feet or base on y = 0, centred on x = 0, z = 0.

**Material names do the team colours.** The game recolours materials by the start of their name, so one model serves both teams and every biome:
- \`team...\` (for example \`team_armour\`): takes the team colour (blue Helix Dynamics or orange-red Vantage Ordnance), the monster or boss colour, or the piece's colour. Paint these white to light grey so the colour comes through.
- \`trim...\`: takes the equipped armour trim colour (characters only).
- \`accent...\`: takes the accent colour and glows (team strips, weapon cores, biome lights).
- \`finish...\`: takes the weapon variant's colour (weapons only).
- \`prop...\` / \`prop2...\`: take a biome's two prop colours (scenery only).
- Anything else keeps the colours in the file.

**Characters** (contractors, monsters, bosses, minions)
- One skinned mesh with any skeleton you like; bone names are free. Up to 4 bone influences per vertex.
- **Sockets** are empty objects (or bones) parented in the skeleton, named exactly \`socket_weapon\` (in the right hand, +Z along the weapon), \`socket_head\` (the top of the helmet) and \`socket_chest\` (the centre of the chest plate). Weapons, crests and trims hang from them.
- **Clips** live in the same \`.glb\`, named in lower case: ${CONTRACTOR_CLIPS.map((c) => `\`${c}\``).join(', ')} for contractors. Names are not case-sensitive in the game, but keep them lower case.
- \`idle\`, \`walk\`, \`run\` loop. \`walk\` is authored at **${LOCO.walk} m/s** and \`run\` at **${LOCO.run} m/s**, in place (no root motion). The game switches from walk to run at ${LOCO.switchAt} m/s and speeds each cycle up or down to the actual speed, so feet do not slide.
- \`attack\` (0.4-0.6 s), \`cast\` (about 0.8 s), \`hit\` (0.3-0.4 s), \`mobility\` (about 0.5 s, the class's Q move: charge, blink, dash) play once and return to walking or idle. \`die\` plays once and holds its last frame.
- A missing clip falls back: \`run\` to \`walk\`, \`walk\` to \`idle\`, \`cast\` and \`mobility\` to \`attack\`.
- Bosses can add a clip per mechanic (\`whirl\`, \`slam\`, \`spill\`, \`buster\`, \`mark\`, \`summon\`, \`leap\`, \`phase\`, \`enrage\`); each boss's brief lists the ones it uses. Missing ones play \`cast\`.
- Cartoon timing: anticipation, a fast hit, a short overshoot and settle.
- Hit flash: the game lights every material's emissive white for a moment on a hit, so do not rely on emissive for base colour.

**Budgets** (starting points, to adjust after profiling)
- Contractor 15-25k triangles, boss 30-50k, monster 3-10k, minion 3-5k, weapon 3-6k, kit piece 0.5-5k, horizon landmark under 10k.
- Textures: contractors and bosses 2048 px, weapons and monsters 1024 px, small props 512 px. Up to 4 materials per character.

**Naming**
- File names are lower case with underscores, exactly as listed. A wrong name is simply not found (the test bench shows it as missing).

## Checklist before you send a file

1. Saved at the path below, as \`.glb\`.
2. Faces +Z, stands on y = 0, real size in metres, transforms applied.
3. Materials named for team colour, trim, accent or finish where they should change.
4. Characters: the three sockets and every required clip; walk and run in place at ${LOCO.walk} and ${LOCO.run} m/s.
5. Opens in models.html with no red checks.
6. Looks right in the game next to the other models and the HUD.

## Contents

${groups.map((g) => `- [${g.name}](#${anchor(g.name)}) (${g.items.length})`).join('\n')}
- [Surfaces](#surfaces)
- [2D designs](#2d-designs)

${groups.map((g) => `## ${g.name}\n\n${g.items.map(brief).join('\n')}`).join('\n')}
## Surfaces

Floors, holodeck walls and the solid walls of each simulation (stone, ice, rock, plate) are painted in code from the theme colours and change colour live as rooms load, so they are not models. Final versions will be tiling texture sets (base colour, normal, ORM at 1024 px, 4 m per repeat) per surface type; that needs a texture loader the game does not have yet (IDEAS.md).

## 2D designs

These are not models, but are part of the same set:
- **Ability icons** (19) and **class portraits** (4): \`assets/hud/icons/<ability>.svg\` and \`assets/hud/portraits/<class>.svg\`; sizes, style and how to swap them are in ASSETS.md (HUD art), with reference sheets in \`assets/hud/refs/\`. Portraits should be renders of the final contractor models.
- **Corporation logos**: \`assets/textures/logo_helix.png\` (Helix Dynamics, team blue) and \`assets/textures/logo_vantage.png\` (Vantage Ordnance, team orange-red). 512 x 512 PNG on transparent, readable at 48 px; they replace the "[LOGO PLACEHOLDER]" labels on the main menu as soon as the files exist.

Totals: ${count('Contractors')} contractors, ${count('Weapons')} class weapons, ${count('Helmet crests')} crests, ${count('Monsters')} monsters, ${count('Bosses')} bosses, ${count('Conquest lanes')} lane models, ${count('Concourse')} concourse models, ${count('Kit pieces')} kit pieces, ${count('Biome scenery')} scenery props and ${count('Horizon landmarks')} horizon landmarks (${slots.filter((s) => !s.optional).length} files), plus optional variant weapons and trim pieces.
`;

const docPath = join(root, 'ART_BRIEFS.md');
let old = '';
try { old = readFileSync(docPath, 'utf8'); } catch { /* first run */ }
if (check) {
  const stale = [];
  if (old !== doc) stale.push('ART_BRIEFS.md');
  if (manifestText !== newManifest) stale.push('assets/manifest.json');
  if (stale.length) { console.error(`out of date: ${stale.join(', ')} (run node scripts/art-briefs.mjs)`); process.exit(1); }
  console.log('art briefs and manifest are up to date');
} else {
  writeFileSync(docPath, doc);
  writeFileSync(manifestPath, newManifest);
  console.log(`wrote ART_BRIEFS.md (${slots.length} models) and updated assets/manifest.json`);
}
