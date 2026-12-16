# Art briefs: every 3D model

<!-- Written by scripts/art-briefs.mjs from src/client/render/modelslots.js. Edit those, then run the script. -->

This is the 3D artist's guide: what each model is, where its file goes and the rules that make it work in the game. The look is in ART_DIRECTION.md (Unreal meets stylised Overwatch and Ratchet & Clank) and on the reference sheet `assets/refs/art-style.png`.

**How it works.** Every model has a file name. Save the `.glb` there and the game uses it the next time it starts; anything without a file keeps its code-built placeholder, so models can arrive one at a time. Nothing else needs changing (the manifest's `status` field is only for bookkeeping).

**Check your model before you play.** With `npm run dev` running, open http://localhost:5173/models.html (the model test bench). It lists every file below, shows the placeholder or your model next to a 1.8 m person and a 1 m grid, plays its clips in team colours, and checks height, pivot, facing, triangles, sockets, node names and clip names. Then deploy into the game to see it in place.

## Rules for every file

**Format**
- glTF 2.0 binary (`.glb`), one file per model, textures embedded.
- Metallic-roughness PBR materials. Textures as PNG, JPG or WebP. Meshopt compression is supported (`gltfpack -cc`); Draco and KTX2 are not yet.
- Blender: File > Export > glTF 2.0, Format "glTF Binary", Include "Selected Objects", Transform "+Y Up", Animation on with "Group by NLA Track" off.

**Scale and axes**
- 1 unit = 1 metre. Apply all transforms before export (scale 1, rotation 0).
- Up is +Y. The model faces **+Z** (glTF's forward; in Blender that is -Y before export).
- Characters and standing props: feet or base on y = 0, centred on x = 0, z = 0.

**Material names do the team colours.** The game recolours materials by the start of their name, so one model serves both teams and every biome:
- `team...` (for example `team_armour`): takes the team colour (blue Helix Dynamics or orange-red Vantage Ordnance), the monster or boss colour, or the piece's colour. Paint these white to light grey so the colour comes through.
- `trim...`: takes the equipped armour trim colour (characters only).
- `accent...`: takes the accent colour and glows (team strips, weapon cores, biome lights).
- `finish...`: takes the weapon variant's colour (weapons only).
- `prop...` / `prop2...`: take a biome's two prop colours (scenery only).
- Anything else keeps the colours in the file.

**Characters** (contractors, monsters, bosses, minions)
- One skinned mesh with any skeleton you like; bone names are free. Up to 4 bone influences per vertex.
- **Sockets** are empty objects (or bones) parented in the skeleton, named exactly `socket_weapon` (in the right hand, +Z along the weapon), `socket_head` (the top of the helmet) and `socket_chest` (the centre of the chest plate). Weapons, crests and trims hang from them.
- **Clips** live in the same `.glb`, named in lower case: `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`, `mobility` for contractors. Names are not case-sensitive in the game, but keep them lower case.
- `idle`, `walk`, `run` loop. `walk` is authored at **3 m/s** and `run` at **6 m/s**, in place (no root motion). The game switches from walk to run at 4.5 m/s and speeds each cycle up or down to the actual speed, so feet do not slide.
- `attack` (0.4-0.6 s), `cast` (about 0.8 s), `hit` (0.3-0.4 s), `mobility` (about 0.5 s, the class's Q move: charge, blink, dash) play once and return to walking or idle. `die` plays once and holds its last frame.
- A missing clip falls back: `run` to `walk`, `walk` to `idle`, `cast` and `mobility` to `attack`.
- Bosses can add a clip per mechanic (`whirl`, `slam`, `spill`, `buster`, `mark`, `summon`, `leap`, `phase`, `enrage`); each boss's brief lists the ones it uses. Missing ones play `cast`.
- Cartoon timing: anticipation, a fast hit, a short overshoot and settle.
- Hit flash: the game lights every material's emissive white for a moment on a hit, so do not rely on emissive for base colour.

**Budgets** (starting points, to adjust after profiling)
- Contractor 15-25k triangles, boss 30-50k, monster 3-10k, minion 3-5k, weapon 3-6k, kit piece 0.5-5k, horizon landmark under 10k.
- Textures: contractors and bosses 2048 px, weapons and monsters 1024 px, small props 512 px. Up to 4 materials per character.

**Naming**
- File names are lower case with underscores, exactly as listed. A wrong name is simply not found (the test bench shows it as missing).

## Checklist before you send a file

1. Saved at the path below, as `.glb`.
2. Faces +Z, stands on y = 0, real size in metres, transforms applied.
3. Materials named for team colour, trim, accent or finish where they should change.
4. Characters: the three sockets and every required clip; walk and run in place at 3 and 6 m/s.
5. Opens in models.html with no red checks.
6. Looks right in the game next to the other models and the HUD.

## Contents

- [Contractors](#contractors) (4)
- [Weapons](#weapons) (10)
- [Armour trims](#armour-trims) (12)
- [Helmet crests](#helmet-crests) (6)
- [Monsters](#monsters) (8)
- [Bosses](#bosses) (15)
- [Conquest lanes](#conquest-lanes) (4)
- [Concourse](#concourse) (2)
- [Kit pieces](#kit-pieces) (13)
- [Biome scenery](#biome-scenery) (19)
- [Horizon landmarks](#horizon-landmarks) (12)
- [Surfaces](#surfaces)
- [2D designs](#2d-designs)

## Contractors

### Juggernaut

- **File:** `assets/characters/juggernaut.glb`
- **Height:** 2.05 m, feet on y = 0, facing +Z
- **Triangles:** 15-25k; textures 2048 px: base colour, ORM, normal, emissive
- **Sockets:** `socket_weapon`, `socket_head`, `socket_chest`
- **Materials:** team... (team colour panels, about 20-30% of the body); trim... (the armour trim loot recolours); anything else keeps its own colours
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`, `mobility`
- **Moves at:** 5.2 m/s
- **Used in:** Players and bots of this class everywhere.

The tank. A walking bulkhead in heavy plate, shoulders as wide as a doorway, a tower shield or shield-gauntlet on one arm. Reads as "stand behind me". Big squared helmet with a slot visor. Shape: Squares and slabs: wide, low, stable. Abilities to pose for: Bulwark Slam, Taunt Pulse, Iron Guard, Overclock Bastion, Charge.

### Medic

- **File:** `assets/characters/medic.glb`
- **Height:** 1.8 m, feet on y = 0, facing +Z
- **Triangles:** 15-25k; textures 2048 px: base colour, ORM, normal, emissive
- **Sockets:** `socket_weapon`, `socket_head`, `socket_chest`
- **Materials:** team... (team colour panels, about 20-30% of the body); trim... (the armour trim loot recolours); anything else keeps its own colours
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`, `mobility`
- **Moves at:** 5.8 m/s
- **Used in:** Players and bots of this class everywhere.

The healer. Lighter, rounded armour with medical canisters and a backpack nanite tank that glows. A beam projector on one forearm. Approachable, never frail: still a mercenary. Shape: Circles and capsules: soft and rounded. Abilities to pose for: Repair Beam, Nanite Cloud, Shock Dart, Mass Triage, Blink.

### Gunner

- **File:** `assets/characters/gunner.glb`
- **Height:** 1.85 m, feet on y = 0, facing +Z
- **Triangles:** 15-25k; textures 2048 px: base colour, ORM, normal, emissive
- **Sockets:** `socket_weapon`, `socket_head`, `socket_chest`
- **Materials:** team... (team colour panels, about 20-30% of the body); trim... (the armour trim loot recolours); anything else keeps its own colours
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`, `mobility`
- **Moves at:** 5.6 m/s
- **Used in:** Players and bots of this class everywhere.

Ranged damage. Tall and straight-backed with a long rifle that reads at any distance, an ammo drum or coil on the back, a targeting monocle in the helmet. Shape: Long verticals and rectangles: rifle lines, upright stance. Abilities to pose for: Pulse Rifle, Frag Grenade, Overcharged Shot, Orbital Strike.

### Breacher

- **File:** `assets/characters/breacher.glb`
- **Height:** 1.85 m, feet on y = 0, facing +Z
- **Triangles:** 15-25k; textures 2048 px: base colour, ORM, normal, emissive
- **Sockets:** `socket_weapon`, `socket_head`, `socket_chest`
- **Materials:** team... (team colour panels, about 20-30% of the body); trim... (the armour trim loot recolours); anything else keeps its own colours
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`, `mobility`
- **Moves at:** 6.2 m/s
- **Used in:** Players and bots of this class everywhere.

Melee assault. Leaning forward like a sprinter, angular pauldrons, a plasma cutter blade on the arm, a jump pack for the dash. The most aggressive silhouette in the game. Shape: Triangles and wedges: forward lean, sharp, dangerous. Abilities to pose for: Plasma Cutter, Ripper Spin, Stim Strike, Berserk Protocol, Assault Dash.

## Weapons

### Juggernaut weapon

- **File:** `assets/models/weapons/juggernaut.glb`
- **Triangles:** 3-6k; textures 1024 px
- **Hangs from:** socket_weapon (held in the right hand; the grip at the origin, the barrel along +Z)
- **Materials:** finish... (recoloured by the equipped variant: Standard, Prism barrel, Sawblade grip, Ion coil finish, Cryo shell finish, Gilded finish); accent... (the glowing core)
- **Used in:** In the hands of every contractor of this class.

The Juggernaut's signature weapon, oversized in the Ratchet & Clank way, with a glowing core and one moving part. A shield-gauntlet and slam hammer.

### Medic weapon

- **File:** `assets/models/weapons/medic.glb`
- **Triangles:** 3-6k; textures 1024 px
- **Hangs from:** socket_weapon (held in the right hand; the grip at the origin, the barrel along +Z)
- **Materials:** finish... (recoloured by the equipped variant: Standard, Prism barrel, Sawblade grip, Ion coil finish, Cryo shell finish, Gilded finish); accent... (the glowing core)
- **Used in:** In the hands of every contractor of this class.

The Medic's signature weapon, oversized in the Ratchet & Clank way, with a glowing core and one moving part. A beam projector on the forearm.

### Gunner weapon

- **File:** `assets/models/weapons/gunner.glb`
- **Triangles:** 3-6k; textures 1024 px
- **Hangs from:** socket_weapon (held in the right hand; the grip at the origin, the barrel along +Z)
- **Materials:** finish... (recoloured by the equipped variant: Standard, Prism barrel, Sawblade grip, Ion coil finish, Cryo shell finish, Gilded finish); accent... (the glowing core)
- **Used in:** In the hands of every contractor of this class.

The Gunner's signature weapon, oversized in the Ratchet & Clank way, with a glowing core and one moving part. A long pulse rifle.

### Breacher weapon

- **File:** `assets/models/weapons/breacher.glb`
- **Triangles:** 3-6k; textures 1024 px
- **Hangs from:** socket_weapon (held in the right hand; the grip at the origin, the barrel along +Z)
- **Materials:** finish... (recoloured by the equipped variant: Standard, Prism barrel, Sawblade grip, Ion coil finish, Cryo shell finish, Gilded finish); accent... (the glowing core)
- **Used in:** In the hands of every contractor of this class.

The Breacher's signature weapon, oversized in the Ratchet & Clank way, with a glowing core and one moving part. A plasma cutter blade.

### Standard (optional unique model)

- **File:** `assets/models/weapons/<class>_standard.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Standard colour (#9fb4c7). Make one only when the variant should change the shape (for example gunner_sawblade.glb).

### Prism barrel (optional unique model)

- **File:** `assets/models/weapons/<class>_prism.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Prism barrel colour (#c79bff), rare. Make one only when the variant should change the shape (for example gunner_sawblade.glb).

### Sawblade grip (optional unique model)

- **File:** `assets/models/weapons/<class>_sawblade.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Sawblade grip colour (#ffd166), rare. Make one only when the variant should change the shape (for example gunner_sawblade.glb).

### Ion coil finish (optional unique model)

- **File:** `assets/models/weapons/<class>_ion.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Ion coil finish colour (#5ce1ff), rare. Make one only when the variant should change the shape (for example gunner_sawblade.glb).

### Cryo shell finish (optional unique model)

- **File:** `assets/models/weapons/<class>_cryo.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Cryo shell finish colour (#bff4ff), epic and glows. Make one only when the variant should change the shape (for example gunner_sawblade.glb).

### Gilded finish (optional unique model)

- **File:** `assets/models/weapons/<class>_gilded.glb` (optional)
- **Triangles:** 3-6k
- **Hangs from:** socket_weapon
- **Used in:** Contractors with this variant equipped.

Optional. Without it, the class weapon's "finish" material takes the Gilded finish colour (#ffcc33), legendary and glows. Make one only when the variant should change the shape (for example gunner_sawblade.glb).

## Armour trims

### Triage white

- **File:** `assets/models/cosmetics/trim_triage.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #f2f5f7. A model here is an extra shaped piece on the chest.

### Prism violet

- **File:** `assets/models/cosmetics/trim_prism.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #b56cff. A model here is an extra shaped piece on the chest.

### Dockside orange

- **File:** `assets/models/cosmetics/trim_dockside.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #ff8a3d (common). A model here is an extra shaped piece on the chest.

### Vault steel

- **File:** `assets/models/cosmetics/trim_vault_steel.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #a9b8c6 (rare). A model here is an extra shaped piece on the chest.

### Coolant teal

- **File:** `assets/models/cosmetics/trim_coolant.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #2fd6c3 (common). A model here is an extra shaped piece on the chest.

### Hazard yellow

- **File:** `assets/models/cosmetics/trim_hazard.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #ffd23f (rare). A model here is an extra shaped piece on the chest.

### Arena red

- **File:** `assets/models/cosmetics/trim_arena_red.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #e8443a (common). A model here is an extra shaped piece on the chest.

### Arena blue

- **File:** `assets/models/cosmetics/trim_arena_blue.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #3a8be8 (common). A model here is an extra shaped piece on the chest.

### Sump moss

- **File:** `assets/models/cosmetics/trim_moss.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #7fa34a (common). A model here is an extra shaped piece on the chest.

### Boardroom navy

- **File:** `assets/models/cosmetics/trim_boardroom.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #24345c (epic). A model here is an extra shaped piece on the chest.

### Veteran bronze

- **File:** `assets/models/cosmetics/trim_veteran.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #b07a45 (rare). A model here is an extra shaped piece on the chest.

### Chairman's gilt

- **File:** `assets/models/cosmetics/trim_gilt.glb` (optional)
- **Triangles:** under 2k
- **Hangs from:** socket_chest
- **Used in:** Contractors wearing it.

Usually no model: this trim recolours every character's "trim" material to #f5c542 (legendary). A model here is an extra shaped piece on the chest.

## Helmet crests

### Plating fin

- **File:** `assets/models/cosmetics/crest_fin.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A fin on the helmet, #ffb35c. Must fit all four classes' helmets.

### Breach antenna

- **File:** `assets/models/cosmetics/crest_antenna.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A antenna on the helmet, #ff5c7a. Must fit all four classes' helmets.

### Hostile horns

- **File:** `assets/models/cosmetics/crest_horns.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A horns on the helmet, #e8e0d0, rare. Must fit all four classes' helmets.

### Compliance halo

- **File:** `assets/models/cosmetics/crest_halo.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A halo on the helmet, #9ff0ff, epic, glowing. Must fit all four classes' helmets.

### Breakroom mohawk

- **File:** `assets/models/cosmetics/crest_mohawk.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A mohawk on the helmet, #ff4fa3, rare. Must fit all four classes' helmets.

### Boardroom crown

- **File:** `assets/models/cosmetics/crest_crown.glb`
- **Triangles:** 300-2k
- **Hangs from:** socket_head (the top of the helmet; the crest sits on y = 0)
- **Used in:** Contractors wearing it.

A crown on the helmet, #ffcc33, legendary, glowing. Must fit all four classes' helmets.

## Monsters

### Strider

- **File:** `assets/characters/mobs/strider.glb`
- **Height:** 1.4 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 4.2 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

A long-legged hard-light hunter on four legs, 2.4 m nose to tail; fast and skittish. Four-legged. Attacks from 2 m, moves at 4.2 m/s.

### Grunt

- **File:** `assets/characters/mobs/grunt.glb`
- **Height:** 1.8 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 3.4 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

The basic holodeck soldier: a faceless hard-light trooper with glowing seams. Cheap and many. Two-legged. Attacks from 1.8 m, moves at 3.4 m/s.

### Security Enforcer

- **File:** `assets/characters/mobs/enforcer.glb`
- **Height:** 2.2 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 3.2 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

Corporate security in riot armour with a shock baton and a shield; a mini-tank. Two-legged. Attacks from 2 m, moves at 3.2 m/s.

### Patrol Drone

- **File:** `assets/characters/mobs/drone.glb`
- **Height:** 1 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 5 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

A low patrol drone on four short legs (or hover pads) with a scanning eye. Four-legged. Attacks from 2.2 m, moves at 5 m/s.

### Turret Sentry

- **File:** `assets/characters/mobs/sentry.glb`
- **Height:** 1.9 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 2.2 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

A walking gun turret: a cannon body on two short legs. Shoots from 9 m. Two-legged. Attacks from 9 m, moves at 2.2 m/s.

### Expendable Intern

- **File:** `assets/characters/mobs/intern.glb`
- **Height:** 1.75 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 4 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

Corporate satire: a hard-light office worker in a lanyard and safety vest, called in by bosses as adds. Comic but readable. Two-legged. Attacks from 1.8 m, moves at 4 m/s.

### Coolant Hound

- **File:** `assets/characters/mobs/hound.glb`
- **Height:** 1.1 m, feet on y = 0, facing +Z
- **Triangles:** 3-10k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Moves at:** 5.2 m/s
- **Used in:** Dungeon trash, boss adds and the open world.

A dog-shaped coolant machine with glowing tanks along its back; the Brood Matron and Chief Engineer call them. Four-legged. Attacks from 2 m, moves at 5.2 m/s.

### Board Proxy

- **File:** `assets/characters/mobs/proxy.glb`
- **Height:** 2.4 m, feet on y = 0, facing +Z
- **Triangles:** 5-15k; textures 1024 px
- **Materials:** team... (takes the monster colour; hard-light seams glow)
- **Clips:** `idle`, `attack`, `hit`, `die`
- **Used in:** Dungeon trash, boss adds and the open world.

A board member as a towering hologram on a plinth, standing still. Appears during the Chairman fight; it does not move. Two-legged. Attacks from 3.5 m, never moves.

## Bosses

### Dock Warden

- **File:** `assets/characters/bosses/dock_warden.glb`
- **Height:** 3.4 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `whirl`, `spill`, `enrage`
- **Used in:** Vault Chamber (dungeon)

A cargo-dock foreman fused to a loader frame, swinging a huge container hook. Feature: the hook. Fights in Vault Chamber (dungeon). Mechanics: Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Coolant Spill: throws or vents a pool of coolant under a random player.

### Quartermaster Ilse

- **File:** `assets/characters/bosses/quartermaster_ilse.glb`
- **Height:** 3.2 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `summon`, `spill`, `enrage`
- **Used in:** Vault Chamber (dungeon)

A quartermaster on a stilted supply mech with drawers and racks for arms, shouting for interns. Feature: the requisition racks. Fights in Vault Chamber (dungeon). Mechanics: Calls adds that shield it until they die. Coolant Spill: throws or vents a pool of coolant under a random player.

### Foreman Vex

- **File:** `assets/characters/bosses/foreman_vex.glb`
- **Height:** 3.6 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `spill`, `slam`, `whirl`, `leap`, `phase`, `enrage`
- **Used in:** Vault Chamber (dungeon)

A construction foreman in a hydraulic exo-frame with pistons for legs; gets angrier and faster in phase 3. Feature: the piston legs. Fights in Vault Chamber (dungeon). Mechanics: Coolant Spill: throws or vents a pool of coolant under a random player. Piston Slam: smashes the ground at the nearest player. Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Changes phase at 66% and 33% health.

### Pump Golem

- **File:** `assets/characters/bosses/pump_golem.glb`
- **Height:** 3.8 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `buster`, `mark`, `enrage`
- **Used in:** Coolant Works (dungeon)

A walking pump station: a round tank body with pipe arms and a pressure gauge face. Feature: the glowing tank. Fights in Coolant Works (dungeon). Mechanics: Tank Buster: a huge single blow at its current target (2.5 s wind-up). Detonating Mark: brands a player, who must run away from the squad before it blows (5 s).

### Brood Matron

- **File:** `assets/characters/bosses/brood_matron.glb`
- **Height:** 3 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `summon`, `spill`, `enrage`
- **Used in:** Coolant Works (dungeon)

A huge quadruped coolant beast with tanks for a back, the mother of the Coolant Hounds. Feature: the brood tanks. Fights in Coolant Works (dungeon). Mechanics: Calls adds that shield it until they die. Coolant Spill: throws or vents a pool of coolant under a random player.

### Chief Engineer Rusk

- **File:** `assets/characters/bosses/chief_engineer_rusk.glb`
- **Height:** 3.5 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `mark`, `summon`, `slam`, `leap`, `phase`, `enrage`
- **Used in:** Coolant Works (dungeon)

An engineer in a heavy hazard suit riding a tracked rig with a wrench-arm and a reactor backpack. Feature: the reactor pack. Fights in Coolant Works (dungeon). Mechanics: Detonating Mark: brands a player, who must run away from the squad before it blows (5 s). Calls adds that shield it until they die. Piston Slam: smashes the ground at the nearest player. Changes phase at 66% and 33% health.

### Lobby Sentinel

- **File:** `assets/characters/bosses/lobby_sentinel.glb`
- **Height:** 4.2 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `buster`, `mark`, `spill`, `enrage`
- **Used in:** Helix Spire (raid)

The Helix Spire's lobby guardian: a marble-and-chrome security statue that walks. Feature: the shield halo. Fights in Helix Spire (raid). Mechanics: Tank Buster: a huge single blow at its current target (2.5 s wind-up). Detonating Mark: brands a player, who must run away from the squad before it blows (5 s). Coolant Spill: throws or vents a pool of coolant under a random player.

### Compliance Officer Hale

- **File:** `assets/characters/bosses/compliance_officer.glb`
- **Height:** 3.6 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `whirl`, `spill`, `enrage`
- **Used in:** Helix Spire (raid)

Compliance Officer Hale: a tall, thin enforcer of rules with a scythe-like rule-blade and a clipboard drone. Feature: the blade. Fights in Helix Spire (raid). Mechanics: Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Coolant Spill: throws or vents a pool of coolant under a random player.

### Recruiter Vane

- **File:** `assets/characters/bosses/recruiter_vane.glb`
- **Height:** 3.3 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `summon`, `spill`, `enrage`
- **Used in:** Helix Spire (raid)

A smiling recruiter in a sharp suit over a mech chassis, with a megaphone and a cloud of hologram job adverts. Feature: the megaphone. Fights in Helix Spire (raid). Mechanics: Calls adds that shield it until they die. Coolant Spill: throws or vents a pool of coolant under a random player.

### Freight Master Okoro

- **File:** `assets/characters/bosses/freight_master.glb`
- **Height:** 4 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `slam`, `spill`, `whirl`, `leap`, `phase`, `enrage`
- **Used in:** Helix Spire (raid)

Freight Master Okoro: a crane-armed giant in hi-vis plate; slams with a container, spills coolant later. Feature: the crane arm. Fights in Helix Spire (raid). Mechanics: Piston Slam: smashes the ground at the nearest player. Coolant Spill: throws or vents a pool of coolant under a random player. Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Changes phase at 66% and 33% health.

### Auditor Prime

- **File:** `assets/characters/bosses/auditor_prime.glb`
- **Height:** 3.8 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `buster`, `mark`, `phase`, `enrage`
- **Used in:** Helix Spire (raid)

A floating auditor AI: a ring of ledgers and lenses around a bright eye. Feature: the eye. Fights in Helix Spire (raid). Mechanics: Tank Buster: a huge single blow at its current target (2.5 s wind-up). Detonating Mark: brands a player, who must run away from the squad before it blows (5 s). Changes phase at 50% health.

### The Liquidator

- **File:** `assets/characters/bosses/liquidator.glb`
- **Height:** 3.7 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `whirl`, `slam`, `spill`, `enrage`
- **Used in:** Helix Spire (raid)

The company's demolition specialist: a wrecking-ball arm and a furnace chest. Feature: the wrecking ball. Fights in Helix Spire (raid). Mechanics: Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Piston Slam: smashes the ground at the nearest player. Coolant Spill: throws or vents a pool of coolant under a random player.

### The Synergy Collective

- **File:** `assets/characters/bosses/synergy_collective.glb`
- **Height:** 3.4 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `summon`, `mark`, `enrage`
- **Used in:** Helix Spire (raid)

Three middle managers merged into one hologram body with three heads and many arms. Feature: the three heads. Fights in Helix Spire (raid). Mechanics: Calls adds that shield it until they die. Detonating Mark: brands a player, who must run away from the squad before it blows (5 s).

### COO Mara Voss

- **File:** `assets/characters/bosses/coo_voss.glb`
- **Height:** 3.6 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `buster`, `mark`, `summon`, `spill`, `leap`, `phase`, `enrage`
- **Used in:** Helix Spire (raid)

COO Mara Voss: a sleek executive power suit, gold trim, a cane that becomes a lance. Feature: the lance. Fights in Helix Spire (raid). Mechanics: Tank Buster: a huge single blow at its current target (2.5 s wind-up). Detonating Mark: brands a player, who must run away from the squad before it blows (5 s). Calls adds that shield it until they die. Coolant Spill: throws or vents a pool of coolant under a random player. Changes phase at 66% and 33% health.

### The Chairman

- **File:** `assets/characters/bosses/chairman.glb`
- **Height:** 4.4 m, feet on y = 0, facing +Z
- **Triangles:** 30-50k; textures 2048 px
- **Materials:** team... (the boss colour); accent... (its glowing feature)
- **Clips:** `idle`, `walk`, `run`, `attack`, `cast`, `hit`, `die`; optional `buster`, `spill`, `summon`, `mark`, `whirl`, `leap`, `slam`, `phase`, `enrage`
- **Used in:** Helix Spire (raid)

The final boss on three platforms (The Penthouse, the Caldera, Low Orbit): an old magnate in a throne-mech that unfolds into a war machine, gold and black. Feature: the throne that becomes armour. Gold leaf, a long coat, a glowing gilt crown. Fights in Helix Spire (raid). Mechanics: Tank Buster: a huge single blow at its current target (2.5 s wind-up). Coolant Spill: throws or vents a pool of coolant under a random player. Calls adds that shield it until they die. Detonating Mark: brands a player, who must run away from the squad before it blows (5 s). Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up). Changes phase at 70% and 40% health.

## Conquest lanes

### Lancer minion

- **File:** `assets/characters/minions/lancer.glb`
- **Height:** 1.25 m, feet on y = 0, facing +Z
- **Triangles:** 3-5k (up to 48 on screen); textures 512 px
- **Materials:** team... (team colour)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Used in:** Conquest lane waves.

A small drone-soldier with a lance, in team colour; 3 per wave. Plainly less important than a contractor.

### Spotter minion

- **File:** `assets/characters/minions/spotter.glb`
- **Height:** 1.1 m, feet on y = 0, facing +Z
- **Triangles:** 3-5k (up to 48 on screen); textures 512 px
- **Materials:** team... (team colour)
- **Clips:** `idle`, `walk`, `run`, `attack`, `hit`, `die`
- **Used in:** Conquest lane waves.

A smaller drone with a long-range eye-gun; 1 per wave, stays behind the lancers. Plainly less important than a contractor.

### Lane turret

- **File:** `assets/models/lanes/turret.glb`
- **Height:** 5 m, feet on y = 0, facing +Z
- **Triangles:** 5-10k; textures 1024 px
- **Named nodes:** head (turns to aim; its pivot on the turning axis, aiming along +Z); intact and destroyed (optional: the game shows "destroyed" when it falls)
- **Materials:** team... (team colour); accent... (glows; turns shield-blue while it cannot be damaged)
- **Used in:** Conquest: three per team per lane line.

A team-coloured monument with a turning gun head at about 4 m. Must read as "do not stand here" from across the lane.

### Team core (also the Assault power core)

- **File:** `assets/models/lanes/core.glb`
- **Height:** 5.5 m, feet on y = 0, facing +Z
- **Triangles:** 5-10k; textures 1024 px
- **Named nodes:** head (the crystal; turns slowly); intact and destroyed (optional)
- **Materials:** team... (team colour); accent... (glows shield-blue while shielded)
- **Used in:** Conquest cores and the Assault power core.

The heart of a team's base: a reactor pedestal with a floating crystal at about 4.4 m. Its shield is a bright shell while its turrets stand.

## Concourse

### Requisitions vendor

- **File:** `assets/characters/npcs/vendor.glb`
- **Height:** 1.9 m, feet on y = 0, facing +Z
- **Triangles:** 5-15k; textures 1024 px
- **Materials:** any
- **Used in:** The concourse.

The quartermaster behind the Requisitions counter: a cheerful corporate android in a branded apron. Static pose for now.

### Training dummy

- **File:** `assets/characters/npcs/training_dummy.glb`
- **Height:** 1.8 m, feet on y = 0, facing +Z
- **Triangles:** 1-4k; textures 512 px
- **Materials:** team...
- **Clips:** `idle`, `hit`, `die`
- **Used in:** Training targets.

A target dummy on a spring base, covered in hazard stripes.

## Kit pieces

### Arena wall

- **File:** `assets/models/kit/wall_straight.glb`
- **Size:** 4 x 3 x 0.6 m (length x height x thickness); stretched to fit, so keep detail even
- **Pivot:** bottom centre
- **Triangles:** 500-3k
- **Materials:** team (tinted with the wall colour)
- **Used in:** PvP arenas, the concourse and the open world. Stretched to every wall's length, height and thickness.

An Unreal Tournament-style riveted panel with a trim band at the top and bottom. Keep detail even along its length (it stretches): trims and panels that repeat, no single centred feature.

### Pillar

- **File:** `assets/models/kit/pillar.glb`
- **Size:** 1 x 4 x 1 m (radius 0.5); stretched to fit, so keep detail even
- **Pivot:** bottom centre
- **Triangles:** 300-2k
- **Materials:** team (tinted)
- **Used in:** Cover pillars in the plain PvP arena.

A chunky tech-gothic column with a glowing ring near the top.

### Boss gate

- **File:** `assets/models/kit/dungeon_gate.glb`
- **Size:** 6 x 4 x 0.5 m; stretched to fit, so keep detail even
- **Pivot:** bottom centre
- **Triangles:** 1-4k
- **Materials:** team (tinted with the gate colour); accent (glow)
- **Used in:** Over each boss arena's door in dungeons and the raid.

A heavy blast door frame with warning chevrons and a lit header.

### Class terminal

- **File:** `assets/models/kit/terminal.glb`
- **Size:** 1 x 1.4 x 0.6 m
- **Pivot:** bottom centre
- **Triangles:** 500-2k
- **Materials:** accent (screen glow)
- **Used in:** The Class station on the concourse.

A kiosk with an angled screen and a hand scanner.

### Arena boundary ring

- **File:** `assets/models/kit/arena_ring.glb`
- **Size:** 60 m across (radius 30), flat
- **Pivot:** centre, on the floor
- **Triangles:** 500-3k
- **Materials:** team (tinted); accent (glow)
- **Used in:** The edge of PvP arenas; scaled to the arena radius.

A low glowing curb in segments.

### Control point

- **File:** `assets/models/kit/control_point.glb`
- **Size:** 9 m across (radius 4.5), flat
- **Pivot:** centre, on the floor
- **Triangles:** 500-2k
- **Materials:** team (tinted with the owner's colour)
- **Used in:** King of the Hill and capture points; scaled to the point radius.

A floor platform with segmented rings that will light up as it is captured.

### Flag base

- **File:** `assets/models/kit/flag_base.glb`
- **Size:** about 3 m across
- **Pivot:** centre, on the floor
- **Triangles:** 500-2k
- **Materials:** team (tinted with the team colour)
- **Used in:** Capture the Flag home bases.

A pedestal with a holo-emitter for the flag.

### Spawn pad

- **File:** `assets/models/kit/spawn_pad.glb`
- **Size:** about 2.2 m across
- **Pivot:** centre, on the floor
- **Triangles:** 300-1k
- **Materials:** team (tinted)
- **Used in:** Team spawn points.

A teleport pad with a ring of lights.

### Deploy portal

- **File:** `assets/models/kit/portal.glb`
- **Size:** about 3.5 m across, standing
- **Pivot:** centre
- **Triangles:** 1-3k
- **Materials:** team (tinted); accent (glow)
- **Used in:** The Deploy Portal and the Open World gate on the concourse.

A standing ring gate with a swirling energy face.

### Sign panel

- **File:** `assets/models/kit/sign_panel.glb`
- **Size:** 3 x 1.6 m; stretched to fit, so keep detail even
- **Pivot:** centre
- **Triangles:** 100-1k
- **Materials:** a mesh named "screen" (gets the sign's picture when the game has one)
- **Used in:** The Queue Board and the Spectate sign on the concourse.

A thin screen in a bevelled frame.

### Jumbotron

- **File:** `assets/models/kit/jumbotron.glb`
- **Size:** 12 x 4 m; stretched to fit, so keep detail even
- **Pivot:** centre
- **Triangles:** 1-3k
- **Materials:** a mesh named "screen" (shows the live broadcast picture); team (tinted with the frame colour)
- **Used in:** Above the stands in holodeck rooms and arenas.

A floating broadcast screen with a chunky frame and lights.

### Ceiling robot arm

- **File:** `assets/models/kit/robot_arm.glb`
- **Size:** upper arm and forearm 20 m each (the game scales it)
- **Pivot:** the mount, at the top
- **Triangles:** 3-8k
- **Named nodes:** turret (turns around Y); shoulder (bends around X); elbow (bends around X); wrist (the gripper)
- **Materials:** team (metal, tinted); accent (glow)
- **Used in:** Giant arms that build and strike in the holodeck and the arena.

An industrial arm hanging from a girder, with hydraulic lines and a three-finger gripper. Each node's pivot is at its joint; the arm points along +Z at rest.

### Crowd figure

- **File:** `assets/models/kit/crowd_figure.glb`
- **Size:** about 0.8 m tall, standing on y = 0
- **Pivot:** bottom centre
- **Triangles:** under 300
- **Materials:** one material; the game colours each copy
- **Used in:** Every spectator in the stands (thousands, drawn as copies).

A very simple seated or standing spectator: a body and head, maybe raised arms. Only the shape matters.

## Biome scenery

### towers

- **File:** `assets/models/kit/biome_prop/towers.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Neon Alley (scenery)

Neon office towers with lit floor bands. Hero scenery placed around rooms; must not look like cover (it is not solid).

### skyline

- **File:** `assets/models/kit/biome_prop/skyline.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** The Penthouse (scenery)

Tall city blocks seen from the penthouse. Hero scenery placed around rooms; must not look like cover (it is not solid).

### trees

- **File:** `assets/models/kit/biome_prop/trees.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Overgrowth (scenery)

Broad jungle trees. Hero scenery placed around rooms; must not look like cover (it is not solid).

### forest

- **File:** `assets/models/kit/biome_prop/forest.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sump Yard Meadows (scenery), Sump Yard (open world)

Pine trees for the open world. Hero scenery placed around rooms; must not look like cover (it is not solid).

### spires

- **File:** `assets/models/kit/biome_prop/spires.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Frozen Reach (scenery)

Ice spires. Hero scenery placed around rooms; must not look like cover (it is not solid).

### dunes

- **File:** `assets/models/kit/biome_prop/dunes.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Glass Dunes (scenery)

Sand dunes with a glass shard. Hero scenery placed around rooms; must not look like cover (it is not solid).

### columns

- **File:** `assets/models/kit/biome_prop/columns.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Caldera (scenery)

Basalt columns over lava. Hero scenery placed around rooms; must not look like cover (it is not solid).

### coral

- **File:** `assets/models/kit/biome_prop/coral.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sunken Reef (scenery)

Coral stems with glowing tips. Hero scenery placed around rooms; must not look like cover (it is not solid).

### masts

- **File:** `assets/models/kit/biome_prop/masts.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Storm Deck (scenery)

Storm masts with a beacon. Hero scenery placed around rooms; must not look like cover (it is not solid).

### planet

- **File:** `assets/models/kit/biome_prop/planet.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Low Orbit (scenery)

Floating rock chunks. Hero scenery placed around rooms; must not look like cover (it is not solid).

### machinery

- **File:** `assets/models/kit/biome_prop/machinery.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Reactor Deck (scenery)

Reactor machinery blocks with lit bands. Hero scenery placed around rooms; must not look like cover (it is not solid).

### boulders

- **File:** `assets/models/kit/biome_prop/boulders.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Highland Peaks (scenery)

Snowy boulders. Hero scenery placed around rooms; must not look like cover (it is not solid).

### stalagmites

- **File:** `assets/models/kit/biome_prop/stalagmites.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Deep Cavern (scenery)

Stalagmites with crystals. Hero scenery placed around rooms; must not look like cover (it is not solid).

### temple ruins

- **File:** `assets/models/kit/biome_prop/temple_ruins.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sun Temple (scenery)

Broken stepped temple ruins. Hero scenery placed around rooms; must not look like cover (it is not solid).

### obelisks

- **File:** `assets/models/kit/biome_prop/obelisks.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Valley of Kings (scenery)

Obelisks. Hero scenery placed around rooms; must not look like cover (it is not solid).

### arches

- **File:** `assets/models/kit/biome_prop/arches.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Frost Citadel (scenery)

Gothic arches. Hero scenery placed around rooms; must not look like cover (it is not solid).

### vats

- **File:** `assets/models/kit/biome_prop/vats.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Chem Works (scenery)

Chemical vats with glowing coolant. Hero scenery placed around rooms; must not look like cover (it is not solid).

### deadtrees

- **File:** `assets/models/kit/biome_prop/deadtrees.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Blight Moor (scenery)

Dead trees. Hero scenery placed around rooms; must not look like cover (it is not solid).

### rock

- **File:** `assets/models/kit/biome_prop/rock.glb`
- **Size:** size 1 is 3-10 m tall (the game scales it 0.9-1.8x)
- **Pivot:** bottom centre
- **Triangles:** 500-5k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sump Yard (open world)

Rocks for the open world. Hero scenery placed around rooms; must not look like cover (it is not solid).

## Horizon landmarks

### mountains

- **File:** `assets/models/kit/biome_prop/mountains.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Overgrowth (horizon), Frozen Reach (horizon), Highland Peaks (horizon)

A mountain range. A big, simple silhouette against the sky, seen from far away.

### cave

- **File:** `assets/models/kit/biome_prop/cave.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sunken Reef (horizon), Deep Cavern (horizon)

Cave walls around the room. A big, simple silhouette against the sky, seen from far away.

### hangar

- **File:** `assets/models/kit/biome_prop/hangar.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Reactor Deck (horizon)

Hangar towers. A big, simple silhouette against the sky, seen from far away.

### ziggurats

- **File:** `assets/models/kit/biome_prop/ziggurats.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Sun Temple (horizon)

Ziggurats in the haze. A big, simple silhouette against the sky, seen from far away.

### pyramids

- **File:** `assets/models/kit/biome_prop/pyramids.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Glass Dunes (horizon), Valley of Kings (horizon)

Pyramids. A big, simple silhouette against the sky, seen from far away.

### castle

- **File:** `assets/models/kit/biome_prop/castle.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Frost Citadel (horizon)

A castle keep. A big, simple silhouette against the sky, seen from far away.

### city

- **File:** `assets/models/kit/biome_prop/city.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Neon Alley (horizon), The Penthouse (horizon)

A city skyline. A big, simple silhouette against the sky, seen from far away.

### volcano

- **File:** `assets/models/kit/biome_prop/volcano.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Caldera (horizon)

A volcano. A big, simple silhouette against the sky, seen from far away.

### refinery

- **File:** `assets/models/kit/biome_prop/refinery.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Chem Works (horizon)

A refinery with stacks. A big, simple silhouette against the sky, seen from far away.

### hills

- **File:** `assets/models/kit/biome_prop/hills.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Blight Moor (horizon)

Dark rolling hills. A big, simple silhouette against the sky, seen from far away.

### spire

- **File:** `assets/models/kit/biome_prop/spire.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Blight Moor (horizon)

An alien spire beaming into the sky. A big, simple silhouette against the sky, seen from far away.

### fortress

- **File:** `assets/models/kit/biome_prop/fortress.glb`
- **Size:** size 1 is 40-60 m tall (the game scales it 0.8-1.6x)
- **Pivot:** bottom centre
- **Triangles:** under 10k
- **Materials:** prop... (the biome's prop colour); prop2... (its second colour); accent... (its glow)
- **Used in:** Overgrowth (horizon), Frozen Reach (horizon), Highland Peaks (horizon)

A ring fortress on a mountain. A big, simple silhouette against the sky, seen from far away.

## Surfaces

Floors, holodeck walls and the solid walls of each simulation (stone, ice, rock, plate) are painted in code from the theme colours and change colour live as rooms load, so they are not models. Final versions will be tiling texture sets (base colour, normal, ORM at 1024 px, 4 m per repeat) per surface type; that needs a texture loader the game does not have yet (IDEAS.md).

## 2D designs

These are not models, but are part of the same set:
- **Ability icons** (19) and **class portraits** (4): `assets/hud/icons/<ability>.svg` and `assets/hud/portraits/<class>.svg`; sizes, style and how to swap them are in ASSETS.md (HUD art), with reference sheets in `assets/hud/refs/`. Portraits should be renders of the final contractor models.
- **Corporation logos**: `assets/textures/logo_helix.png` (Helix Dynamics, team blue) and `assets/textures/logo_vantage.png` (Vantage Ordnance, team orange-red). 512 x 512 PNG on transparent, readable at 48 px; they replace the "[LOGO PLACEHOLDER]" labels on the main menu as soon as the files exist.

Totals: 4 contractors, 4 class weapons, 6 crests, 8 monsters, 15 bosses, 4 lane models, 2 concourse models, 13 kit pieces, 19 scenery props and 12 horizon landmarks (87 files), plus optional variant weapons and trim pieces.
