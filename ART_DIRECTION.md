# Art direction

The brief for Overclock's final art, for modelling the assets together (see ASSETS.md for the swap mechanics). Everything in the game today is placeholder geometry. The reference sheet `assets/refs/art-style.png` (`node scripts/art-refs.mjs`) shows the palette, shape language, material recipe and lighting from this page in one image.

**In one line:** *Unreal meets stylised Overwatch and Ratchet & Clank.* Unreal Tournament's chunky industrial sci-fi arenas and dramatic light, built with Overwatch's readable shapes and clean stylised surfaces, and dressed with Ratchet & Clank's playful, oversized gadgets, dense props and bright skies.

## References (user, 2026-12-16)

These are references for the look only. Every character, weapon, logo and building in Overclock is an original design: no traced silhouettes, recognisable hero outfits, logos, or textures from these games.

| Reference | What to take | What to leave |
|---|---|---|
| **Unreal (Unreal Tournament)** | Industrial-gothic arena architecture: big riveted panels, pipes, trusses, tech-temple shapes. Chunky power armour, glowing accent strips in the team colour, strong light against deep shadow, a sense of scale (huge halls, distant structures). The tournament-as-spectacle framing. | Photoreal grime, noisy high-frequency detail, desaturated brown-grey palettes. |
| **Overwatch** | Readable silhouettes first: each class recognisable as a black shape at 30 m. Exaggerated proportions (big hands, boots and weapons, heads a little large), clean bevelled hard surfaces, painted-looking materials with soft gradients, a saturated but controlled palette, a clear shape language per role. | Specific heroes, their outfits or weapons; the pastel optimism everywhere (our megacorps are glossier and meaner). |
| **Ratchet & Clank** | Weapons and gadgets that are toys: oversized, chunky, with glowing cores, moving parts and satisfying reload flourishes. Dense, lived-in environments with lots of props, big bright skies and vistas, generous particle effects (sparks, bolts, energy). Cartoon timing in animation (anticipation, overshoot). | The cuddly cartoon faces; our contractors are helmeted mercenaries. |

## Pillars

1. **Readability beats detail.** The game is watched as well as played (esports HUD, spectator director). Shapes and colours must read at broadcast distance. Detail lives in big, clean forms and in the edges, not in surface noise.
2. **Shape language per class.** Each class gets a main shape:
   - **Juggernaut:** squares and slabs. Wide, low, stable.
   - **Medic:** circles and capsules. Soft, rounded, approachable.
   - **Gunner:** long verticals and rectangles. Rifle lines, upright stance.
   - **Breacher:** triangles and wedges. Forward lean, sharp, dangerous.

   Monsters lean organic and asymmetric; bosses are oversized versions of their archetype with a single huge feature.
3. **Two-tone team identity.** Armour is a neutral base (gunmetal, off-white, carbon) plus the team colour on big panels and emissive strips: Helix Dynamics blue (`--oc-team0`), Vantage Ordnance orange-red (`--oc-team1`). Team colour must cover about 20-30% of a character's visible surface so the team reads before the class does. PvE squads use `--oc-team2` and `--oc-team3`.
4. **Stylised PBR.** Physically based materials (metal and roughness) so they sit in Three.js lighting, but painted: large-scale gradients (lighter on top, darker toward the ground), bevel highlights on edges, low-frequency wear only on corners, almost no micro-normal noise. Think "plastic toy painted by a car-paint shop".
5. **Light tells the story.** A warm key light, a cool rim, strong contrast, and emissives that glow (bloom) for everything important: team strips, weapon cores, objectives, loot.

## Colour

The palette lives in `src/client/theme.css` and stays the source of truth: textures should be painted to sit with those values, and code reads colours only from there.
- **Teams:** `--oc-team0` (blue), `--oc-team1` (orange-red); never use these hues for neutral props.
- **Danger and telegraphs:** `--oc-scene-hazard`, `--oc-scene-boss-telegraph`, `--oc-scene-zone-warn`. Reserved for things that hurt; no decorative reds or oranges on the floor.
- **Loot rarity:** `--oc-rarity-*` (common grey, rare blue, epic purple, legendary gold) on trims, crests and weapon finishes; epic and legendary glow.
- **Biomes:** `--oc-biome-<id>-*` (sky, fog, floor, accent, props, light, particles) per holodeck simulation. Each biome has one accent colour; keep the rest of that room's palette within two or three hues.
- **Values:** characters are mid-value with bright accents; floors are darker than characters, skies are lighter than walls. Squint test: in a greyscale screenshot, every contractor must still stand out from the floor.

## Asset guidance

**Contractors (four classes, `rig.humanoid`).**
- Armoured mercenaries with full helmets and lit visors; no faces needed.
- Heroic proportions: about 7.5 heads tall, broad shoulders, big gloves and boots.
- Any skeleton and bone names; the game finds the weapon, helmet and chest by socket empties (`socket_weapon`, `socket_head`, `socket_chest`; see ART_BRIEFS.md).
- Loot attaches to sockets: trims recolour the chest band, crests sit on the head socket, finishes recolour the weapon. Leave room for them: a clean chest panel, a helmet top that can take a fin, horns or a halo.

**Weapons and gadgets.**
- Oversized in the Ratchet & Clank way: chunky receivers and a glowing core that shows the variant (standard, ion, cryo, gilded) in its emissive.
- A visible moving part (a spinning drum, sliding vents, a charging coil) for animation to show off.

**Monsters, bosses and lane units.**
- Holodeck monsters are hard-light constructs: solid bodies with glowing seams, so they read as "simulation" next to real contractors.
- Bosses are huge, with one dominant feature (a giant claw, a reactor chest) to read their mechanic.
- Conquest minions are small drone-soldiers in team colour, plainly less important than contractors. Turrets and cores are team-coloured monuments, with the core's shield as a bright `--oc-scene-core-shield` shell.
- The Assault power core is the same family as the Conquest core.

**Environments.**
- *PvP arenas:* Unreal Tournament-style tech-gothic halls in grand stadiums (crowds stay far out).
- *Concourse:* a glossy corporate atrium with screens and team banners.
- *Holodeck dungeons:* modular kit pieces (`src/art/kit/`) that change material per biome. Build from a trim sheet plus a few hero props per biome. Vistas and landmarks are big, simple silhouettes against the sky, R&C-style.
- *Sump Yard (open world):* a brighter, classic-game look (sky dome, paths, trees).

**Effects.**
- Chunky, stylised and short: bright cores with soft falloff, sparks and bolts that bounce.
- Shockwave rings for slams, team-coloured tracers for shots.
- Effects must never hide telegraphs: telegraphs draw on the floor and win every clash.

**UI tie-in.** The HUD already follows Unreal Tournament and Ratchet & Clank (bevelled plates, slanted numbers, icon weapon bar; see ASSETS.md, HUD art). Class portraits should be renders of the final character models in the same lighting.

## Technical targets (Three.js, glTF)

These are starting budgets, to adjust after profiling on mid-range laptops.
- **Format:** glTF 2.0 binary (`.glb`), metallic-roughness PBR, textures in PNG, JPG or WebP, meshes compressed with meshopt if at all (KTX2 and Draco are not loaded yet).
- **Triangles:** contractor 15-25k (LOD at about 40%), weapon 3-6k, boss 30-50k, minion 3-5k, turret or core 5-10k, kit piece 0.5-5k, vista landmark under 10k.
- **Textures:** contractors 2048² (base colour, ORM, normal, emissive); weapons 1024²; environment trim sheets 2048² shared across a biome; props 512²-1024².
- **Rendering:** ACES Filmic tone mapping, bloom on emissives only (threshold so lit surfaces do not bloom), soft shadows from one directional light, subtle ambient occlusion, fog per biome (already driven by theme colours). No cel or ink outline shader: the look comes from edge highlights, rim light and value contrast, as in the references.
- **Animation:** clip names are fixed per asset (ART_BRIEFS.md lists them). Aim for cartoon timing: clear anticipation, fast action, a short overshoot and settle.

## Next steps

Work on the assets together, in this order, so each one shows up big in screenshots: one contractor (Juggernaut), its weapon, an arena kit set (wall, floor, pillar, trim sheet), then the other three classes, then turrets, cores and minions, then bosses. Each asset goes in at the file name ART_BRIEFS.md gives it and replaces the placeholder as soon as it is there (check it first on the model test bench, models.html), and a new screenshot goes next to the reference sheet for comparison.
