# Assets

All assets are placeholders generated in code. `assets/manifest.json` lists every final slot (rigs, animations, kit models, textures, sounds) with `"status": "placeholder"`.

## Swapping an asset

1. Put the final file under `assets/` at the path given in the manifest.
2. Set that entry's `status` to `"final"`.
3. Rig and animation names must match `src/client/render/rigs.js` (`clipNamesFor`). Placeholder clips are used whenever a manifest entry is not final.
4. Kit pieces in `src/art/kit/` each start with `// PLACEHOLDER: replace with final mesh` and export `build(THREE, opts)`. Replace the body and keep the export.

Logos and audio are placeholders (see BLOCKERS.md).
