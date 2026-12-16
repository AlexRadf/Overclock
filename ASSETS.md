# Assets

All assets are placeholders generated in code. `assets/manifest.json` lists every final slot (rigs, animations, kit models, textures, sounds) with `"status": "placeholder"`.

## Swapping an asset

1. Put the final file under `assets/` at the path given in the manifest.
2. Set that entry's `status` to `"final"`.
3. Rig and animation names must match `src/client/render/rigs.js` (`clipNamesFor`). Placeholder clips are used whenever a manifest entry is not final.
4. Kit pieces in `src/art/kit/` each start with `// PLACEHOLDER: replace with final mesh` and export `build(THREE, opts)`. Replace the body and keep the export.

Kit pieces added for the holodeck and the open world: `holo_wall`, `biome_prop` (all biome scenery), `crowd_stand`, `jumbotron` and `robot_arm` (a jointed ceiling arm with two-bone reach; it replaced `piston_arm`). `biome_prop` also builds the vista landmarks (mountains, ring fortress, cave, hangar, ziggurats, pyramids, castle, refinery, hills, spire, city, volcano). Wall and floor materials are painted on canvas at runtime from theme colours, so they need no image files. Biome colours are in `src/client/theme.css` (`--oc-biome-*`).

Logos and audio are placeholders (see BLOCKERS.md).

## Art and music direction

- **Art:** ART_DIRECTION.md sets the look (Unreal meets stylised Overwatch and Ratchet & Clank): references and what to take from each, shape language per class, palette rules, the stylised-PBR material recipe, lighting, guidance per asset type and technical budgets for glTF in Three.js. `assets/refs/art-style.png` puts it on one sheet (`node scripts/art-refs.mjs` redraws it from the doc's rules and the live theme.css palette); mood-board images go beside it.
- **Music:** MUSIC_DIRECTION.md sets the score (Michael McCann's Splinter Cell: Double Agent multiplayer score, the Deus Ex games, Anarchy Online): sound palette, themes, the adaptive layer plan mapped to the game's events, a cue list and delivery specs. Every cue has a `music.*` (looping, with stems) or `sting.*` slot in the manifest. There is no music player in v0.1.

## Loot pieces

The 17 loot pieces (10 armour trims, 4 helmet crests, 3 weapon finishes) are built from primitives in `src/client/render/actors.js`: a trim recolours the armour, a crest is a few cones or a torus on the helmet bone (horns, halo, mohawk, crown), a finish recolours the weapon. Epic and legendary pieces get an emissive glow. Each has a manifest slot (`model.cosmetic.<id>`, `model.weapon.<id>`) for a final model; rarity colours are `--oc-rarity-*` in theme.css.

## HUD art

The HUD shows an icon per ability and a portrait per class. Both start as generated placeholder SVGs:

- `assets/hud/icons/<ability id>.svg` (19): 128 x 128, one colour on transparent. The HUD uses the icon as a mask and tints it by state (white ready, grey cooling, red out of reach, gold for the ultimate and when empowered), so final icons need only one colour.
- `assets/hud/portraits/<class id>.svg` (4): 256 x 256, full colour, head and shoulders, shown at 76 px in a team-coloured frame.
- Reference sheets: `assets/hud/refs/ability-icons.png` and `assets/hud/refs/class-portraits.png` show where each piece goes, the size, the style to aim for (Unreal Tournament and Ratchet & Clank as the look; original art only) and a motif per item. Put mood-board images beside them.

To swap one: replace the SVG, or add a PNG or WebP with the same name beside it (it wins over the SVG), then set its `hud.icon.*` or `hud.portrait.*` slot in the manifest to `"final"`. `node scripts/hud-placeholders.mjs` adds placeholders for new abilities or classes and never overwrites a final slot; `node scripts/hud-refs.mjs` redraws the reference sheets.

