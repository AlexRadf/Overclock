# Changelog

Milestones follow the brief (G0, M0 to M13). Check results are from `npm run verify` on 2026-12-15 unless noted.

## Art and music direction (2026-12-16)
From user feedback: references for the music (Michael McCann's Splinter Cell: Double Agent multiplayer score, Deus Ex, Anarchy Online) and the art style (Unreal meets stylised Overwatch and Ratchet & Clank).
- **ART_DIRECTION.md:**
  - What to take and what to leave from each reference.
  - Five pillars: readability, a shape per class, two-tone team identity, stylised PBR, light.
  - Palette rules tied to theme.css, and guidance for contractors, weapons, monsters, lane units, environments and effects.
  - glTF and Three.js budgets, and the order to build the first assets in.
- **assets/refs/art-style.png** (`node scripts/art-refs.mjs`): the references, the live palette and biome palettes, class silhouettes in their shape language, the material recipe in five steps, the lighting setup, and a greyscale value check on a current screenshot.
- **MUSIC_DIRECTION.md:**
  - What to take from each reference.
  - The sound palette and three motifs (the game, each corporation, the Chairman).
  - Adaptive music: stems faded by intensity, section changes on the bar, driven by events the game already logs.
  - A cue list of 11 loops and 8 stingers, plus delivery specs (format, loop points, loudness, rights).
- **Manifest:** 19 music slots (`music.*` loops with their stems, `sting.*`), each with a short brief.

## PvP: class lock, Arena, Conquest lanes, Assault, fairness (2026-12-16)
From user feedback: no class swapping mid-match, a one-life Arena mode, Conquest that feels like League of Legends or Dota, and an Assault mode like Wolfenstein, Unreal Tournament or Jedi Academy.
- **Class lock:** PvP matches and Dungeon Races lock the class you deployed with (the swap buttons are hidden and the server refuses a change). Dungeons, raids and the open world still allow a swap on respawn.
- **Arena (new):** 3v3, one life per round, mirrored class picks, 5 seconds of prep pinned near your start, a 90-second round with a health-share tiebreak, first to three. Everyone is reset between rounds; the dead watch a teammate. Scorebug pips show who is still standing.
- **Conquest is now a lane war** on a new map, Tri-Spire Lanes: three lanes, jungle blocks, minion waves every 30 seconds, a turret per lane per side (minions first, but it turns on a contractor who hits its team's contractors nearby), a core per base shielded until a turret falls, empowered waves down a broken lane, respawns growing with match time. Destroy the core to win. Bots hold lanes behind their wave and stay out of turret range unless their minions are soaking it. The point-capture Conquest is gone.
- **Assault (new)** on a new map, Kappa Gatehouse: plant a breach charge at the gate (defenders can defuse), destroy the power core, hold the vault terminal; spawns move up; swap sides; beat the first attack's result.
- **Respawn waves:** the fallen join their team's next wave instead of trickling back one by one.
- **PvP taunt:** taunted enemy contractors deal 30% less damage to anyone but the Juggernaut for 3 seconds (4 for the ultimate), and bots turn on the Juggernaut.
- **Fair update order:** entities act in alternating order each tick. A fixed order gave the side whose bots were added first the first shot in every mirrored exchange.
- **What the measurements showed** (bot probe, 8 seeds, before and after; playtest 6 seeds): KOTH stomps (a gap over 50 points) fell from 6 of 8 matches to 3, and four now end within 12 points; every CTF match ends on captures (3 of 8 timed out before); Medic deaths fell from 617 to 166; Conquest matches run 9 to 13.5 minutes, Assault 4.5 to 10, Arena 1.5 to 6. The side added first now wins 33 of 64 sims (CTF, Assault, TDM, KOTH). Not fixed: Breachers die within 8 seconds of respawning more often (44 to 69), because the fastest melee class reaches the fight ahead of its wave.
- **Loot pacing** updated for the new modes and lengths: every PvP mode still earns within 10% of the others per hour.
- **Checks:** tests/arena (8), tests/lanes (9), tests/assault (6), tests/pvp-fairness (2), tests/pvp-server (1), tests/modes (Conquest and Assault bot matches finish), tests/pacing (all six PvP modes); smoke 61/61 (Arena, Conquest and Assault matches finish with their own events; deploying into each shows its scorebug strip and locks the class; queue entries are looked up by mode, not position).

## Loot tuning (2026-12-16)
From user feedback: tune loot before moving on to the open world. A pacing model now plays fresh profiles through every activity with the real reward code and loot tables (`npm run pacing`, report in playtest/loot-pacing.md), and the numbers were tuned against it.
- **What the model found:** Conquest paid 1.7 times what King of the Hill and Capture the Flag did per hour (a match paid the same whatever its length); the raid, the hardest content, paid the least XP per hour; drops came at about 10 an hour for a 17-piece collection, so commons were done in about an hour and most drops after that were duplicates; a mixed player never finished the collection in 200 hours, and a raider needed a median of 51 hours for the three legendaries.
- **PvP pays by time played** (40 XP and 7 scrip a minute, plus a minute for the queue; a win adds 30%; 5 XP a kill, up to 15). All four modes now earn within 3% of each other.
- **Harder content pays more per hour:** open world about 80% of PvP, dungeons and races 5-15% more, the raid about 28% more (raid boss 470 XP, clear 1400). Rank 30 takes about 21 hours of mixed play, all gear about 1.4 hours.
- **Duplicate protection:** a drop picks an item you do not own of the rolled rarity, so a duplicate only comes once that rarity is complete in that table. The server knows what you own from your profile and what it handed out.
- **Fewer, better drops:** dungeon bosses 25% (the last boss 50%), arena crates 50% on a win and 20% on a loss, a race win 50%, contracts 10%. Mixed play gets about 5 drops an hour.
- **Legendaries:** the Chairman rolls epic or legendary evenly, and Chairman's gilt is now the rank 30 reward (Boardroom black stays a raid drop). A raider gets all three in a median of 5 raids (90%: 9); a mixed player finishes the collection in a median of 31 hours (90%: 66).
- **Scrip** lowered by about 40%, so gear is bought over the first hour or two rather than in 45 minutes.
- **Checks:** tests/pacing (4: PvP modes earn alike, harder content pays more, mixed-player milestones, raider legendaries), tests/progression (11: plus time-played PvP pay, duplicate protection, table weights), tests/rewards-server (duplicate protection and time played on the real server).

## Loot and progression (2026-12-16)
From the gameplay priority list (combat feel, bosses and class identity are done): loot and progression. It stays horizontal, as DESIGN.md requires: nothing you earn changes a number.
- **Rank and scrip:** every match, boss, clear, race win and open-world contract gives rank XP and scrip (the vendor's currency). 30 ranks; each needs 150 XP more than the last (400 for rank 2). Some ranks pay scrip, others an item (Veteran bronze at 3, Hostile horns at 5, Ion coil finish at 8, Cryo shell finish at 20, Boardroom black at 30).
- **Loot:** 17 new cosmetics and weapon finishes in four rarities (common, rare, epic, legendary): 10 armour trims, 4 helmet crests (horns, halo, mohawk, crown) and 3 finishes for any class's weapon (ion, cryo, gilded). Epic and legendary pieces glow. Every boss has a loot table: dungeon bosses drop 60% of the time and the last boss always, raid bosses always, and the Chairman never drops less than epic. PvP matches give an arena crate (always on a win, 35% otherwise), a race win gives one, open-world contracts a 30% chance of a zone crate. A duplicate is salvaged for scrip (25, 60, 150, 400 by rarity).
- **Server-side rolls:** the room rolls each player's loot with its own seed (room, player, boss, attempt), so a drop is fair and repeatable and the shared simulation is untouched. Bot-only rooms give nothing.
- **Reveal:** a loot toast on the right lists the reward (XP, scrip, items in their rarity colour, NEW or salvaged, ranks reached), a beam of light in the best item's rarity colour rises where the boss fell, and a rank-up is called out.
- **Results screen:** totals for the session (XP, scrip with salvage and rank payouts, rank and progress) and each reward.
- **Requisitions** (was the free placeholder vendor): gear costs 300 scrip and unlocks at ranks 2 to 5; a requisition crate (150 scrip) gives a random cosmetic or finish. The collection lists all 17 loot pieces with rarity and where each comes from (bosses, crates, ranks).
- **Concourse:** a rank strip shows rank, XP to the next rank, scrip and the collection count. New pieces appear in the Class Terminal lists as soon as they are earned.
- **Checks:** tests/progression (9: tables, no stats, sources and manifest slots, reproducible rolls, drop rates, the Chairman's floor, the rank curve, rewards and salvage, rank payouts, PvP math, loadouts, vendor and crates), tests/rewards-server (a boss reward and a PvP finish reach the human), tests/hud (reward rows); smoke 53/53 (rank-gated priced vendor, reward then purchase, boss loot toast and beam from a real server reward, match results with rewards).

## HUD look: Unreal Tournament and Ratchet & Clank (2026-12-16)
From user feedback: more HUD tweaks, using Unreal Tournament and Ratchet & Clank as the visual references; missing art gets a placeholder and a reference image. The esports layout stays.
- **Vitals** moved to the bottom left: a class portrait in a team-coloured frame, name and class, health as a big slanted number and as slanted segments of 100, shield as a number and a bar. The panel shakes and flashes red when you are hit, green when healed, and the number beats when health is low.
- **Ability bar** as a weapon bar: an icon in every slot (tinted white, grey on cooldown, red out of reach, gold for the ultimate and when empowered), a larger ultimate slot that glows when ready, icons pop when an ability comes back.
- **Look:** bevelled glass plates with faint scanlines, team tint on cards and vitals, chunky italic numbers with a hard shadow on the scorebug, vitals and cooldowns. Scores and bosses down bump when they change (the scorebug now updates in place).
- **Kill callouts:** quick kills call Double, Triple and Quad Termination; kills without dying call Hostile Takeover (5), Monopoly (10) and Market Crash (15). Observers get them for the contractor they follow.
- **Chat** moved to the bottom right; the observer box takes that corner when watching.
- **Art placeholders:** 19 ability icons and 4 class portraits under assets/hud/, listed in assets/manifest.json, with reference sheets in assets/hud/refs/ (where each piece goes, size, format, style, a motif per item). `scripts/hud-placeholders.mjs` and `scripts/hud-refs.mjs` regenerate them.
- **Checks:** tests/hud (callouts; every ability and class has art and a reference); smoke 49/49.

## Esports HUD (2026-12-16)
From user feedback: a cleaner UI that takes its lead from esports games and reads the same for a player and an observer.
- **Scorebug** at the top centre: both teams in their colours with their scores, a countdown clock, the mode and score limit, and the objective state under it (control points filling in the owner's colour, flags home, taken or dropped). PvE shows the instance, its clock, wipes and bosses down; the hub and open world show their name.
- **Team cards** down the sides: two-letter class tag in team colour, name, health with shield, drive meter, a gold diamond when the ultimate is ready, greyed with the respawn count when down. In PvP a player sees their team on the left and the other team on the right (no enemy health); an observer sees both teams in full.
- **Unit frame** at the bottom centre: class tag, name, a large health bar with numbers and shield, the drive meter, and square ability slots with keybind, a cooldown sweep and a large countdown. Only the abilities the class has; the ultimate is gold.
- **Killfeed** in the top right as team-coloured plates; lines with you in them are outlined. **Target frame** is a compact plate under the scorebug. **Objective tracker** on the right only says what to do next (PvE, open world, hub stations); PvP needs none.
- **Observers** get the same HUD for the contractor the camera follows (unit frame, abilities and cooldowns), plus a small strip at the bottom left: room, every squad's run, who is followed and the observer keys.
- **Also:** nameplates in team colour with health cut into 250-point segments; the scoreboard as two team columns with class tags; a smaller banner announcer; the LIVE bug as a tag in the top left; the hint line fades after 12 s; smaller chat; the version label moved to the bottom right.
- **Death screen:** ELIMINATED, who took you out (class tag, name, what did it, their health left) and a large redeploy countdown over a greyed view.
- **Menus** match the HUD: square dark plates with an accent edge, uppercase condensed buttons, selected rows marked with a bar. Fixed: nameplates, station tags, the hint line and damage numbers drew on top of open menus and the death screen. The class terminal scrolls instead of running off the screen. The "Out of range" toast sits above your abilities instead of over your character.
- **Checks:** tests/hud (class tags); smoke checks updated for the new layout and a new scorebug and team-card check (49/49).

## Class identity (2026-12-15)
From the next gameplay step: make the four classes play differently.
- **Drive meters:** each class builds one meter its own way, gets a passive from it and spends it on one ability. Juggernaut **Resolve** (taking hits, Slam, Charge; up to 15% less damage taken; Iron Guard at 50+ makes a shield up to twice as strong). Medic **Nanites** (healing, Shock Dart; at 100 the next heal is 60% stronger and shields) and **Triage** (+40% healing on allies under 35%). Gunner **Focus** (hits while standing still, drains while moving; up to +20% damage; Overcharged Shot at 60+ is a guaranteed crit). Breacher **Fury** (melee hits, fades out of combat; up to +20% damage; Stim Strike at 50+ hits and heals harder; Berserk fills it).
- **Taunt:** Taunt Pulse and Overclock Bastion turn monsters on the Juggernaut.
- **HUD:** the meter above the hotbar with a READY state and a tick where spending starts; the empowered slot is outlined gold; the class terminal explains each drive.
- **Tuning:** boss health raised (raid 15%, dungeons 12%) to keep fights at about 8 minutes (raid) and 1.5-3.5 minutes (dungeons) with the stronger squads.
- **Checks:** tests/drive (8 tests); smoke check for the drive meter.

## Readable boss mechanics (2026-12-15)
From the next gameplay step: boss mechanics you can read and react to.
- **Telegraphs:** each fills from the centre to its edge as its wind-up runs out (it lands when the fill reaches the outline), over a faint floor showing its full size. Boss attacks carry a floating label saying what they are and what to do: Whirl · Get out, Detonating Mark · Spread, Tank Buster · Tank. Collapsing platforms show a countdown.
- **Danger cue:** standing in something hostile turns the screen edges red, with a callout ("Whirl: get out! · 1.2s") and a tick that speeds up as the hit gets closer. A mark or tank buster on you gets its own colour, callout and alarm.
- **Boss frame:** name, health with a tick at each phase threshold, phase, the attack being cast with a countdown bar, shielded (with adds left), untouchable, exposed and ENRAGED.
- **On the field:** a shield bubble on a shielded or untouchable boss, KILL FIRST over its adds, MARKED and TANK BUSTER over whoever carries one.
- **Fixed:** floor panels set down by the assembly arms could stop up to 0.8 m short of the ground at low frame rates, which hid telegraphs, zones and the target ring under the floor. Panels now land flush.
- **Checks:** tests/boss-ui (7 tests); smoke check for boss readability (48/48).

## Combat tuning (2026-12-15)
From playing as a player and tuning what felt off.
- **Fixed:** Tab targeting never selected anything for a player (the client compared teams under the wrong field name). Now it picks the enemy in view first, out to 50 m, and attacks pick a target for you when none is selected.
- **Reading the fight:** a ring under the target, its distance on the target frame, out-of-reach abilities in red on the hotbar, friendly messages for stuns and range, Miss when a blow whiffs.
- **Responsiveness:** attackers face what they hit; Charge and Assault Dash go at your target and stop in front of it; melee abilities pressed a few steps out of reach fire when you close in; the client shows its own cooldown and wind-up at once, so far fewer presses bounce off the server.
- **Tuning:** shake only for real blows (none for chip damage), smaller sparks; Settings for screen shake, hit-pause and damage numbers.
- **Checks:** 110 tests; smoke 47/47 with a Tab-targeting check.

## Combat feel (2026-12-15)
From a request to work on gameplay first, starting with how combat feels.
- **Hits read:** floating numbers for damage dealt, crits, damage taken, heals and shield absorbs; the target flashes white; melee blows and crits get a short hit-pause; sparks at the impact; tracers for ranged hits and heal beams; a swing animation when a melee blow lands.
- **Weight:** area abilities and boss attacks send a shockwave across the floor when they land, with a thump; camera shake when you are hit, hit hard, or are caught in a boss attack.
- **Sound:** separate procedural sounds for melee, energy, explosions, crits, heals, taking damage and kills, quieter with distance.
- **Responsiveness:** a 0.4 s input buffer for abilities, an outline on the waiting slot, and a pulse when an ability comes off cooldown.
- **Checks:** tests/combat-fx (4 tests); smoke check for combat feedback (46/46).

## Grand arenas and new simulations (2026-12-15)
From requests for a grander space with the crowd further away, Unreal Tournament-style simulations, and walls and floors that stop looking holographic.
- **Space:** grandstands 34 m out (16 tiers) with scenery in between; hallway sky boxes 14 m out; a bigger PvP stadium on an apron; a sky dome per simulation.
- **Simulations:** Reactor Deck, Highland Peaks, Deep Cavern, Sun Temple, Valley of Kings, Frost Citadel, Chem Works and Blight Moor; dungeons and the raid now run mostly these. Each has scenery, an overhead (bulkhead ribs, stalactites, pipes) and a horizon (mountains with a ring fortress, cave roof, hangar towers, ziggurats, pyramids, castle, refinery, moor with a beaming spire) that rises when you enter.
- **Materials:** built rooms get solid painted walls and textured floors, and the ground spreads out to the stands.
- **Checks:** full tests 101/101, smoke 45/45; future mood boards in IDEAS.md.

## Assembly arms, crowds and camera (2026-12-15)
From requests to build rooms the way industrial arms assemble a fake town, to add crowds, and to make the camera feel like Ratchet & Clank or Neverwinter.
- **Assembly:** ceiling-hung robot arms replace the gantry crane; they pick floor panels off feed lines and slot them into the deck, entrance first; scenery rises as the room fills and walls recolour; in live boss rooms an arm swings slabs overhead.
- **Factory:** monorails and ground conveyors carry slabs and building chunks behind the walls, worked by arms on portal frames.
- **Crowds:** stadium stands beside every arena, sky-box galleries along hallways, a full stadium around the PvP arena, camera flashes, cheers on boss pulls, phases, kills and clears, a groan on a wipe.
- **Camera:** 8 m behind at about 21° (was 14 m at 29°), aimed past the character so the horizon shows, 70° FOV (was 60°), smooth follow and zoom, zoom 3-16 m; old default FOV profiles migrate once.
- **Checks:** full tests 101/101, smoke 45/45; `robot_arm` replaces `piston_arm` in the asset manifest.

## Holodeck biomes and the classic open world (2026-12-15)
From a request for holodeck biomes, a tournament feel for dungeons and raids and a classic MMO feel for the open world, with piston arms that move over platforms and generate biomes as you move.
- **Holodeck:** nine biome simulations (Neon Alley, Overgrowth, Frozen Reach, Glass Dunes, Caldera, Sunken Reef, Storm Deck, Low Orbit, the Penthouse). Each hallway and arena runs one; rooms assemble under a gantry crane with piston arms as you arrive; sky, fog, light and particles follow the room; storms flash with lightning.
- **Tournament:** crowd stands beside every boss arena, a broadcast screen with the boss and simulation, a LIVE "Overclock Invitational" bug, "Simulation loaded" call-outs, and crane sweeps over boss fights.
- **Open world:** Sump Yard gets daylight, a sky dome, grass, dirt paths, a fence, a tree line, rocks and flowers.
- **Checks:** tests/biomes (5 tests); smoke checks for assembled rooms with the LIVE bug, and the open world's look; five new placeholder kit pieces in the asset manifest.

## Dungeons and raid (2026-12-15)
From a request for raids of 8-13 bosses, dungeons of trash, hallways and arenas with about 3 bosses, raid bosses in four archetypes around 8 minutes, and a 12-minute climactic final boss.
- **Dungeons:** Vault Chamber and Coolant Works replace the two-boss vault. Each is hallways of trash (enforcers, patrol drones, turret sentries) and three gated boss arenas: one single-target or cleave boss, one adds boss, one multi-phase boss that leaps between arena sections. Bot squads clear one in about 8 minutes with 2-3.5 minute boss fights.
- **Raid: Helix Spire.** Ten contractors (bots fill as 2 tanks, 3 healers, 5 damage dealers), nine bosses: two each of single target, cleave, add focus and multi-phase, each about 8 minutes, then The Chairman, about 12 minutes across three platforms that collapse behind the raid, with a split to kill two Board Proxies together and cracking floor. A bot raid clears in about 78 minutes.
- **Encounter engine:** `InstanceRun` (trash, sealed bosses, pulls from inside the arena, tank busters, marks, whirls, slams, adds, phases and leaps, enrage, zones), shared by dungeons, the race and the raid. Wipes reset the current boss; the fallen return at the encounter's checkpoint during a fight.
- **Bots:** kill adds and proxies first, carry marks away from the group, use Iron Guard against tank busters, leave collapsing platforms, and never step, charge or blink onto broken floor.
- **Watching:** Watch a bot raid in the Broadcast Booth, a bot raid always running, progress lines that show the hallway or boss, its kind, phase, section, adds and the split.
- **Fixes along the way:** knockbacks pushed monsters through walls and stalled pathfinding (shoves now stop at walls; nav knows the walkable rooms); two rooms of the same dungeon shared trash; a mechanic event's field overwrote its type; false stuck flags on bots that turned back; the queue list pushed Deploy off-screen.
- **Checks:** tests/instances (21 tests) replaces tests/raid; tests/dungeon-server gains raid tests; the playtest covers each dungeon and the raid against fight-length targets; smoke checks a bot dungeon clear with Vex's phases and the raid queue.

## Playtest and observer pass (2026-12-15)
From feedback asking for gameplay tests that show what works and what does not, and for things to watch running.
- **Playtest:** `npm run playtest` plays bot matches in every mode over several seeds and reports bugs, balance, pacing and AI findings, with a history and a trend table. Baseline (before fixes): 2 AI and 1 balance finding, CTF matches ending on the time limit 33% of the time, 44 boss cleaves on ranged bots, 7 stuck episodes. After: 0 bug, 0 balance, 0 AI findings; 1 pacing note.
- **Fixes found by the playtest:** bosses could be shoved into the backline (now unstoppable); shields stacked without limit (capped at half max health); CTF stalemates with both carriers waiting at home (attackers now join the recovery); ranged bots and the medic used blink to close in and got cleaved; Breachers died 2x as often as other classes (melee bots now pull back to heal); mobility casts were not logged; a boss telegraph still winding up when the last boss died crashed the server tick (found by an intermittent test failure; such telegraphs now fizzle).
- **Watching:** always-on bot PvP and bot open-world rooms join the bot dungeon and race; Booth buttons for each. Director camera (C), bot intents on nameplates (B), stuck markers, a followed-contractor card, and the live observer page `/observe` (`/api/observe`).
- **Checks:** new tests for unstoppable bosses, cleaves on ranged bots, shield caps, stricter CTF (seeds 1 to 6 all end on the capture limit), private bot PvP and world rooms with intents on `/api/observe`; smoke checks for intent labels, the director and the observer.

## Feedback pass (2026-12-15)
From playtest feedback: no explorable lobby or open world, movement snapping to the centre, no bots to watch, dungeon and race mixed together, no way to see a group's progress.
- **Walkable concourse:** the hub is now a room you walk around with other players. Stations (Class Terminal, Requisitions, Queue Board, Deploy Portal, Broadcast Booth, Gate: Sump Yard) open with E. Every session returns here. This also fixes the "snaps to centre" report: the old hub was a menu whose camera circled the centre.
- **Open world:** Sump Yard gains coolant towers, a pipe run and crate stacks, and a transit ring back to the concourse. The spawn camera faces into the yard.
- **Dungeon (PvE):** bots fill the squad to four and the run starts with one player. Bosses now target bots; bots tank, heal, keep range and step out of slams and coolant spills. A bot squad clears both bosses in about 70 s.
- **Dungeon Race:** a separate mode. Two squads race in mirrored wings of one instance; after a countdown the first full clear wins. It replaces the cross-instance race rounds and `/api/race`.
- **Bot runs to watch:** the server keeps a bot dungeon run and a bot race going (`OVERCLOCK_SHOWCASE=0` turns this off); the Broadcast Booth can start more (`POST /api/botrun`).
- **Snooping:** the spectate list and the broadcast HUD show which boss each squad is on, the phase, the boss's health and wipes; spectators follow a contractor straight away; the PvP scoreboard no longer covers dungeon broadcasts.
- **Checks:** tests/dungeon-server (6 tests), new tests in tests/raid (bot squad, wipe, telegraph dodging, dungeon race); smoke grows to 39 checks.

## Completion pass (2026-12-15)
An audit against the brief (AUDIT.md) found gaps and defects; all are fixed and covered by checks.
- **Bots and mobs:** grid A* pathfinding (`src/shared/nav.js`) replaces straight-line steering, which stalled on walls. CTF bots take attacker and defender roles. Bot squads now get one of each class per team (before, team 0 always had Juggernauts and Gunners and team 1 Medics and Breachers).
- **CTF:** previously stubbed (captures were rare). Seeded matches now end on the capture limit.
- **Race mode:** the first squad to clear every boss wins the race round; every squad in the round is told; `/api/race`.
- **Cosmetic slots (M11):** armour trim and helmet crest, unlocked by gear, saved in the profile, drawn on the rig. Weapon variants are now visible too.
- **Quest tracker:** open-world zone contracts in the right-hand tracker.
- **Rendering fix:** the renderer read `kind` but snapshots send `k`, so bosses and striders had been drawn as team-coloured humanoids. They now use the mech and quadruped rigs.
- **Client fix:** leaving a session no longer sends on the closed socket (console errors in the browser).
- **Server fix:** finished rooms lock, so matchmaking no longer offers a room that rejects joins with "match ended".
- **Theme:** every UI and scene colour now lives in `theme.css`.
- **Checks:** netcode budget back to the brief's 150 ms (it had been widened to 250 ms); the smoke test now covers every milestone check the brief places in it; several vacuous tests were made strict; verify fails on any FAIL in AUDIT.md.

## G0 Engine decision
- Unreal Engine 5, Godot 4 and Three.js + Colyseus scored on the six criteria. Three.js + Colyseus wins with 24 (Godot 23, UE5 19). Recorded in DECISIONS.md.
- Check: decision table present. PASS.

## M0 Scaffold
- Vite client, Colyseus server, verify script, version label read from `version.json`.
- Check: `npm run verify` exits 0. PASS.

## M1 Camera and movement
- Neverwinter-style orbit camera with wall pull-in, WASD, jump, click-to-move, circle-vs-wall collision.
- Check: the camera does not clip through walls and the player cannot pass them. PASS (tests/camera-collision, 5 tests).

## M2 Rigs and animation
- Humanoid (12 bones), quadruped (10) and mech (8) placeholder SkinnedMeshes; clips by name through the manifest.
- Check: the smoke test triggers each clip at least once. PASS (22/22 clips).

## M3 Combat core
- Hotbar, tab-target, cooldowns, damage, heal, shields, four classes with mobility, three talents each.
- Check: a dummy takes damage from each class's abilities. PASS (every damaging ability of every class).

## M4 Netcode
- Authoritative 20 Hz tick, input queue, client prediction with replay, reconnect within 20 s.
- Check: two headless clients see each other within 150 ms with 30 ms one-way latency. PASS (about 65 ms to see each other, about 90 ms to see movement).

## M5 Team Deathmatch
- Timer, scoreboard, kill feed, 3 s respawn, bots, health pickups.
- Check: a match runs to completion with bots and no player input. PASS (smoke, with two idle clients connected).

## M6 King of the Hill, Capture the Flag, Conquest
- Built in that order, each with its own check.
- Check: each mode completes a match in the smoke test with a winner declared. PASS (KOTH, CTF with captures, Conquest).

## M7 Raid
- Foreman Vex (phases at 66% and 33%, piston slam, coolant hazard, arc proc, crits, damage variance), then Dock Warden. Wipe resets the instance. Race mode and per-team clear times.
- Check: each phase transition fires exactly once, and a clear is recorded. PASS (smoke phases; tests/raid clear and race tests; tests/race-server).

## M8 Open world
- Sump Yard with strider (quadruped) and grunt (humanoid) spawns, aggro, leash, respawn timers, zone contracts.
- Check: a monster aggros, dies and respawns. PASS (tests/open-world).

## M9 Spectator
- Free camera, follow any player, cycle hotkeys, leaderboard cut, broadcast HUD, nameplate toggle.
- Check: a spectator can follow each live player in a match and in a raid, and the leaderboard cuts to the top team. PASS (8/8 match, 3/3 raid, cut).

## M10 Hub and flow
- Class terminal, loadout and cosmetics, queue board, vendor, deploy, results, return to hub.
- Check: the full loop runs in the smoke test. PASS (match, raid and open world each deploy and return).

## M11 Gear unlocks
- Gear adds an alternative talent or a weapon variant plus a cosmetic; no stat changes; two cosmetic slots.
- Check: an unlock changes a talent or variant and does not change any stat value. PASS (tests/unlocks).

## M12 UI, menus, keybinds, loading screen, theme
- Main, pause, keybind, settings and loading screens; one theme file.
- Check: a keybind change persists after reload. PASS (smoke).

## M13 Docs
- README (with how to play), DESIGN.md, ARCHITECTURE.md, ASSETS.md, plus DECISIONS, DONE, AUDIT, BLOCKERS, IDEAS.
- Check: documents present. PASS (verify document check).
