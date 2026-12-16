# Audit against the v0.1 brief

Each requirement from the brief, its status, and the evidence. PASS means the item is built and a check that
was run on 2026-12-15 covers it. STUB means the brief itself asks for a placeholder. There are no FAIL entries.

Evidence keys: `t:file` is a test in `tests/`, `smoke:` is a check in `scripts/smoke.mjs`, both run by `npm run verify`.

## Pitch, tone and pillars

| Requirement | Status | Evidence |
|---|---|---|
| Corporate-propaganda loading screens, menus and announcer lines | PASS | `src/client/main.js` loading rotation; announcer "Overclock", "Terminated", "Control Lost", "Race Won" in `src/client/game.js`; smoke: main menu shows after the loading screen |
| All art is placeholder geometry | STUB (by brief) | `assets/manifest.json` every slot `placeholder`; t:rigs manifest tests |
| Third-person camera, hotbar 1-6 rebindable, tab-target, cooldowns; same rules PvE and PvP | PASS | t:camera-collision; t:profile "hotbar 1 to 6 and Q are bound by default"; t:combat cooldown test; smoke: hotbar shows six slots plus Q |
| Readable telegraphs and hit feedback | PASS | telegraph rings in `game.js syncTelegraphs`; hit beeps and hit clip; t:instances telegraph fizzle and broken-floor tests; smoke: boss mechanics recorded |
| Every match and raid recorded as a timestamped event log | PASS | `src/server/registry.js` records, `/api/records`; smoke: match record holds a timestamped event log |
| Any player can be spectated; leaderboard shows top teams on their current boss | PASS | smoke: follow each player in match (8/8) and in the raid (3/3); smoke: leaderboard view cuts to the top team |
| Gear unlocks talent options and weapon variants, never raw stats; cosmetics are the visible reward | PASS | t:unlocks (variant and cosmetic leave stats and ability tables identical); smoke: cosmetic visible on character |
| Three abilities on 1-3, ultimate on 6, at most one mobility on Q; talents never add buttons | PASS | t:classes keys and talents tests |

## Scope

| Requirement | Status | Evidence |
|---|---|---|
| Hub: class and loadout terminal, queue board, vendor placeholder, deploy portal | PASS | walkable concourse: `hub` room, map `hub` stations in `src/shared/maps.js`, `buildStation` in `src/client/render/scene.js`; t:dungeon-server hub; smoke: walk to a station, E opens it, hub loop checks |
| Class swap in the hub or on respawn | PASS | hub class list; `class` message sets `pendingClass` applied in `World.respawn` |
| Four classes with roles and mobility (charge, blink, none, dash), three talents each | PASS | t:classes "there are exactly four classes", "mobility ..." and "has exactly three talents" |
| TDM, KOTH, CTF, Conquest, built in that order, each with its own check | PASS | t:modes per-mode completion; smoke: TDM, KOTH, CTF, CONQUEST each complete with a winner |
| 2-8 players, bots fill slots, 3 s respawn | PASS | `PVP_MIN_SLOTS`/`PVP_SLOTS`, `RESPAWN_SECONDS = 3`; smoke: room filled with bots (8 slots) |
| Match timer, kill feed, scoreboard, placeholder health pickups | PASS | HUD in `hud.js`; pickups in `maps.js` and `World`; spectator broadcast HUD smoke check |
| Raid co-op instance for 3-5 players with a chain of bosses | PASS | Dungeon squads of up to `DUNGEON_MAX = 5` players, filled with bots to `DUNGEON_FILL = 4`, through three bosses (Vault Chamber, Coolant Works); the ten-player Helix Spire raid adds a nine-boss chain; t:instances bot clears; t:dungeon-server dungeon and raid |
| First boss: three phases at 66% and 33%, one hazard, one proc, one crit, variable damage | PASS | Foreman Vex (and every multi-phase boss) phases at 66% and 33%; t:instances phase/leap and crit/variance tests; smoke: Vex's phases fire exactly once per attempt, mechanics and crits recorded |
| Wipe resets the instance | PASS | a wipe resets the current encounter (user request, see DECISIONS.md); t:instances wipe test |
| Race mode: first team to clear every boss wins; clear times per team on the leaderboard | PASS | Dungeon Race: `src/shared/race.js` `DungeonRace`, room kind `race`; t:instances dungeon race test; t:dungeon-server race and bot race; smoke: race entry shows the rival squad |
| Open world: one zone, two spawns (quadruped and humanoid), aggro, leash, respawn timers | PASS | t:open-world; smoke: open world shows both monster spawns |
| Spectator: free camera, follow any player (matches and raids), cycle hotkeys, leaderboard cut, broadcast HUD with team names, scoreboard, kill feed, nameplate toggle | PASS | smoke spectator checks; binds `cam_free`, `cam_follow_next`, `cam_cycle_*`, `leaderboard_view`, `nameplates` |
| Authoritative server, fixed tick, client prediction, reconnect | PASS | t:netcode three tests (150 ms visibility, reconnect, client auto-reconnect) |
| Do NOT build: accounts, persistence beyond localStorage, economy, >4 classes, >1 dungeon, >1 zone, real audio, ranked | PASS | none built; vendor is free; profile is localStorage only |

## Rigs and assets

| Requirement | Status | Evidence |
|---|---|---|
| Humanoid 12 bones, quadruped 10, mech 8; SkinnedMesh from capsules and boxes | PASS | t:rigs "three skeletons with the required bone counts" |
| Clips idle, walk, run, attack, cast, hit, die (+ mobility for humanoid), looked up by name through the manifest | PASS | t:rigs clip tests; smoke: 22/22 clips triggered by name |
| Bosses render on the mech rig and striders on the quadruped rig | PASS | t:rigs "actors pick the rig from a real snapshot entity" (fixed in the completion pass) |
| Kit pieces, each starting with "PLACEHOLDER: replace with final mesh" | PASS | t:rigs placeholder rule test |
| Manifest lists every slot with status and final path; ASSETS.md explains swapping | PASS | t:rigs manifest tests (incl. weapons, cosmetics, all four sounds); ASSETS.md |

## UI

| Requirement | Status | Evidence |
|---|---|---|
| Bottom hotbar, target frame, party panel left, objective and quest tracker right, chat bottom | PASS | `index.html`; smoke: party panel, open-world contract tracker |
| UT flavour: angular panels, UT99 scoreboard, announcer centre text, megacorp logo placeholders | PASS | `ui.css` clip-path panels; `.scoreboard`; `.announce`; `.logo-ph` |
| Menus: main, pause, keybinds (saved to localStorage), loading screen with rotating propaganda, settings | PASS | `index.html` screens; smoke: keybind change persists after reload |
| Colours and fonts in one theme file; system font stack | PASS | `src/client/theme.css`; t:theme (no colours or fonts elsewhere; every scene colour defined) |
| Version label top-right from a version file, v0.1.0 | PASS | `version.json`; smoke: version label reads v0.1.0 |

## Milestone checks

| Milestone | Check in the brief | Status | Evidence |
|---|---|---|---|
| G0 | Engine scored and recorded | PASS | DECISIONS.md table (Three.js + Colyseus 24) |
| M0 | `npm run verify` exits 0 | PASS | final verify run, see DONE.md |
| M1 | Camera does not clip through walls; player cannot pass them | PASS | t:camera-collision |
| M2 | Smoke test triggers each clip at least once | PASS | smoke clip check |
| M3 | A dummy takes damage from each class's abilities | PASS | t:combat "M3 check" (every damaging ability of every class) |
| M4 | Two headless clients see each other within 150 ms under simulated latency | PASS | t:netcode (30 ms one-way; ~65 ms sight, ~90 ms movement) |
| M5 | TDM runs to completion with bots and no player input | PASS | smoke TDM check with two idle clients; t:modes |
| M6 | KOTH, CTF, Conquest each complete in the smoke test with a winner | PASS | smoke per-mode checks |
| M7 | Each phase transition fires exactly once; a clear is recorded | PASS | smoke dungeon phase checks; t:instances clear (leaderboard) and dungeon race tests |
| M8 | A monster aggros, dies and respawns | PASS | t:open-world |
| M9 | Spectator follows each live player in a match and a raid; leaderboard cuts to the top team | PASS | smoke spectator checks |
| M10 | Full hub loop in the smoke test | PASS | smoke: match, dungeon, dungeon race and open world (through the gate) each deploy from the concourse and return |
| M11 | An unlock changes a talent or variant and no stat value | PASS | t:unlocks |
| M12 | A keybind change persists after reload | PASS | smoke keybind check |
| M13 | README, DESIGN.md, ARCHITECTURE.md, ASSETS.md, how-to-play | PASS | files present (verify document check); README "How to play" |

## User feedback, 2026-12-15

| Request | Result | Evidence |
|---|---|---|
| An open world and a lobby you can explore | PASS | walkable concourse (`hub` room) with a gate to Sump Yard; Sump Yard gains landmarks and a transit back; smoke: concourse walk, gate to the open world |
| Movement snaps to the centre | PASS | the hub was a menu whose camera circled the centre; it is now a walkable room. Spectators with no target follow a contractor instead of the map centre. The spawn camera faces into the map |
| Bots to test with, and watching them do runs | PASS | bot squads clear the dungeons and the raid (t:instances); always-on bot runs and Watch buttons (t:dungeon-server showcase and bot run; smoke: watch a bot dungeon run) |
| Dungeon as PvE, and a separate race against another group | PASS | Dungeon and Dungeon Race queues; t:dungeon-server dungeon and race |
| Spectator shows which boss each group is on | PASS | `/api/rooms` progress; spectate list and broadcast HUD squad lines; smoke: list and HUD show the boss |

## User feedback, 2026-12-15 (playtest and observing)

| Request | Result | Evidence |
|---|---|---|
| Gameplay tests showing what works, what does not, and bugs | PASS | `npm run playtest`; playtest/report.md (6 seeds: 0 bug, 0 balance, 0 AI findings; fixes covered by t:instances and t:modes) |
| See where things are going over time | PASS | playtest/history.jsonl and the trend table in playtest/report.md |
| Constantly observe NPCs and players and how they work | PASS | intents and stuck flags in snapshots; `/observe` and `/api/observe` (t:dungeon-server; smoke observer check) |
| Things running to spectate | PASS | showcase keeps bot dungeon, race, PvP and open-world rooms going (t:dungeon-server showcase); director camera and intent nameplates (smoke) |

## User feedback, 2026-12-15 (dungeons and raid)

| Request | Result | Evidence |
|---|---|---|
| Raid bosses: 8-13 per raid | PASS | Helix Spire has 9 bosses; t:instances layouts |
| Dungeons: trash, hallways and boss arenas, about 3 bosses each | PASS | Vault Chamber and Coolant Works: hallways of trash, gated arenas, 3 bosses each; t:instances layouts, reachability, sealing and pull tests; smoke: a bot squad clears the trash and all three bosses |
| Raid bosses are single target, cleave, add focus or multi-phase with sections | PASS | two of each in `encounters.js`; t:instances single vs cleave, adds shield, phase leap, mark tests |
| Raid bosses around 8 minutes | PASS | playtest (4 seeds): averages 7:28-8:52; t:instances raid test asserts 6.5-10 minutes |
| Final boss: climactic, about 12 minutes, traversal, floor breaking, phases, split raid | PASS | The Chairman: three platforms, two collapses, a split to kill two proxies together, cracking floor; playtest average 11:43; t:instances final boss and raid tests |

## User feedback, 2026-12-15 (holodeck biomes)

| Request | Result | Evidence |
|---|---|---|
| Hologram areas with different biomes, which makes sense because it is a holodeck | PASS | nine biome simulations, one per hallway and arena; t:biomes room and stage tests; smoke: rooms assemble into simulations |
| Dungeons and raids feel like an esports tournament | PASS | crowd stands, broadcast screens, LIVE "Overclock Invitational" bug, simulation call-outs; smoke: LIVE bug and tracker name the simulation |
| The open world feels like a classic MMO | PASS | Sump Yard: sky dome, grass, paths, fence, tree line, flowers; t:biomes open world test; smoke: open world look |
| Piston arms moving over platforms, a skybox above, biomes generated after moving around | PASS | gantry crane on ceiling rails with piston arms assembles each room as the camera arrives; the biome's sky, fog and light replace the deck; screenshots/holodeck.png |

## User feedback, 2026-12-15 (assembly, crowds and camera)

| Request | Result | Evidence |
|---|---|---|
| Rooms assembled by industrial arms, as in a factory level | PASS | robot arms carry floor panels from feed lines and slot them in, scenery rises as the room fills; background factory of monorails, conveyors and arms; smoke holodeck check; screenshots |
| Audiences and crowds in the background | PASS | stadium stands by every arena, sky-box galleries along hallways, a stadium around the PvP arena, camera flashes, cheers and groans on fight events; screenshots |
| Perspective, size and camera like Ratchet & Clank or Neverwinter | PASS | close third-person camera (8 m, about 21°, aimed past the character), 70° FOV, smooth follow; t:camera-collision; smoke |

## User feedback, 2026-12-15 (grand arenas and simulations)

| Request | Result | Evidence |
|---|---|---|
| Crowds further away, so it feels grander and the space larger | PASS | grandstands 34 m out across the scenery, sky boxes 14 m out, PvP stadium 16 m out; screenshots/arena-reactor-deck.png, screenshots/camera-pvp.png |
| Simulations like mountains, caves, sci-fi rooms, Aztec and Egyptian temples | PASS | Highland Peaks, Deep Cavern, Reactor Deck, Sun Temple, Valley of Kings, Frost Citadel, Chem Works, Blight Moor, with vistas that rise as you arrive; t:biomes; screenshots |
| Walls and floors no longer holographic | PASS | built rooms get solid painted walls and textured floors and ground; hard light only on unbuilt rooms; screenshots/arena-*.png |
| Further mood boards for the future | PASS | IDEAS.md "Future simulations" |

## User feedback, 2026-12-15 (combat feel)

| Request | Result | Evidence |
|---|---|---|
| Combat feel first, gameplay before art | PASS | damage and heal numbers, crits, hit flash, hit-pause, sparks, tracers, shockwaves, camera shake, distinct sounds, input buffer, cooldown-ready pulse; t:combat-fx (4 tests); smoke: hits show numbers and impact effects; screenshots/combat-pvp.png, screenshots/combat-dungeon.png |

## User feedback, 2026-12-15 (tune combat feel)

| Request | Result | Evidence |
|---|---|---|
| Tune how combat feels | PASS | played as Breacher and Gunner through the browser; fixed Tab targeting for players (it never selected anything), soft-targeting, view-aware Tab to 50 m, target ring and distance, out-of-range hotbar hints, range-aware input buffer, facing on cast, charges aimed at the target, Miss on whiffs, local cooldown and cast prediction, gentler shake, Settings for shake, hit-pause and numbers; t:combat (3 new tests), t:combat-fx (8 tests); smoke: Tab targets an enemy and marks it (47/47); screenshots/combat-player.png |

## User feedback, 2026-12-15 (boss mechanics)

| Request | Result | Evidence |
|---|---|---|
| Readable boss mechanics | PASS | telegraphs fill to their edge over the wind-up and carry labels saying what to do; red screen edges, callout and tick when standing in one; personal callouts and alarm for a mark or tank buster on you; boss frame with phase ticks, cast bar, shield, untouchable, exposed and enrage; shield bubble, KILL FIRST, MARKED and TANK BUSTER tags; collapse countdowns; floor panels land flush so floor markings show; t:boss-ui (7 tests); smoke: boss telegraphs say what to do and warn (48/48); screenshots/boss-danger.png, boss-adds.png, boss-mark.png, boss-phase.png |

## User feedback, 2026-12-15 (class identity)

| Request | Result | Evidence |
|---|---|---|
| Class identity | PASS | a drive meter per class with its own way to build, a passive and an empowered ability (Resolve, Nanites with Triage, Focus, Fury); Taunt turns monsters on the tank; drive bar and empowered slot on the HUD; class terminal explains each; boss health retuned to keep fight lengths; t:drive (8 tests); t:instances fight lengths; smoke: drive meter shows; screenshots/class-drives.png |

## User feedback, 2026-12-16 (esports UI)

| Request | Result | Evidence |
|---|---|---|
| A cleaner UI led by what esports games do well, readable and recognisable for an observer and a player | PASS | scorebug (teams, scores, clock, mode, control points and flags), team cards with class tags, health, shield, drive, ultimate ready and respawn count, unit frame with cooldown sweeps and only real abilities, team-coloured killfeed, compact target frame, two-team scoreboard, segmented nameplates; observers get the followed contractor's unit frame and a compact strip; t:hud (1 test); smoke: scorebug and team cards (49/49); screenshots/esports-death.png, esports-queue-board.png, esports-main-menu.png, esports-player-tdm.png, esports-player-koth.png, esports-player-dungeon.png, esports-scoreboard.png, esports-observer-pvp.png, esports-observer-raid.png |

## User feedback, 2026-12-16 (HUD look: Unreal Tournament, Ratchet & Clank)

| Request | Result | Evidence |
|---|---|---|
| More HUD tweaks using Unreal Tournament and Ratchet & Clank as visual references | PASS | vitals bottom left (portrait, big slanted number, health segments, shield, hit and heal flashes, low-health beat); icon ability bar with a glowing ultimate; bevelled scanlined plates and chunky numbers; score bumps; kill callouts; t:hud (3 tests); smoke 49/49; screenshots/esports-player-tdm.png, esports-player-dungeon.png, esports-observer-pvp.png, esports-observer-raid.png, esports-death.png |
| Placeholder and reference image for anything that needs creating | PASS | 19 ability icons and 4 class portraits as placeholders in assets/hud/ with manifest slots; reference sheets assets/hud/refs/ability-icons.png and class-portraits.png; t:hud checks every ability and class has art and a reference |

## User feedback, 2026-12-16 (loot and progression)

| Request | Result | Evidence |
|---|---|---|
| Start loot progression (step 4 of the agreed gameplay list) | PASS | rank XP and scrip for PvP matches (win and kill bonus, kills capped), dungeon and raid bosses and clears, race wins and contracts; 30 ranks with payouts; boss loot tables (60% dungeon, 100% raid, epic floor for the Chairman) and crates; salvage; t:progression (9 tests), t:rewards-server (2 tests); smoke: boss loot toast and beam from a real server reward, results with rewards (53/53); screenshots/boss-loot.png, results-rewards.png, loot-toast.png |
| Progression stays horizontal (DESIGN.md: never a stat change) | PASS | t:progression checks no loot item carries a stat field and owned loot only adds loadout options |
| Requisitions use the economy | PASS | gear priced 300 scrip and rank-gated, requisition crate 150 scrip, collection with sources; t:progression (vendor and crates); smoke: Requisitions gated, reward then purchase; screenshots/loot-requisitions.png |
| Missing art has a placeholder | PASS | 17 manifest slots (`model.weapon.*`, `model.cosmetic.*`) for the new pieces, built from primitives in actors.js until final models exist; t:progression checks every loot item has a slot |

## User feedback, 2026-12-16 (loot tuning)

| Request | Result | Evidence |
|---|---|---|
| Tune loot before moving on | PASS | pacing model and report (`npm run pacing`, playtest/loot-pacing.md); PvP pays by time played (modes within 3%), raid pays most per hour, duplicate protection, fewer drops, Chairman legendary odds, legendary trim at rank 30, scrip lowered; mixed play: rank 30 about 21 h, all gear about 1.4 h, collection median 31 h (90%: 66 h); t:pacing (4 tests), t:progression (11 tests), t:rewards-server (2 tests) |

## User feedback, 2026-12-16 (PvP)

| Request | Result | Evidence |
|---|---|---|
| No class swapping mid-game | PASS | PvP and Dungeon Races lock the class (server refuses, swap buttons hidden); t:pvp-server (class change refused in Arena); smoke (each new mode deploys with the class locked) |
| An Arena mode with one life | PASS | 3v3 rounds, one life, prep, health-share tiebreak, first to three, reset between rounds, watch a teammate; t:arena (8 tests); smoke (bot Arena match plays at least three rounds; deploy shows the round strip); playtest (Arena 1:17 to 5:49) |
| Conquest should feel like LoL or Dota | PASS | three-lane map, minion waves, turrets with dive aggro, shielded cores, empowered waves down a broken lane, growing respawns, bots that lane and respect turrets; t:lanes (9 tests), t:modes (bot match finishes); smoke (waves march, structures fall; deploy shows the lane strip); playtest (9:02 to 13:26, no time-outs, no stuck bots) |
| An Assault mode (Wolfenstein, Unreal Tournament, Jedi Academy) | PASS | plant/defuse, destroy and hold objectives in order, moving spawns, swap sides, result to beat; t:assault (6 tests), t:modes (bot match finishes); smoke (both sides attack, objectives fall; deploy shows the objective strip); playtest (4:28 to 10:09) |
| PvP fairness (from the analysis) | PASS | team respawn waves and a PvP taunt (t:pvp-fairness, 2 tests); alternating update order removes the first-added side's edge (33 of 64 sims won by the side added first); KOTH stomps 6 of 8 down to 3, CTF time-outs 3 of 8 down to 0. Known gap, not a failure: Breachers die soon after respawning more often (CHANGELOG) |


## User feedback, 2026-12-16 (music player and asset briefs)

| Request | Result | Evidence |
|---|---|---|
| Build the music player | PASS | t:music (9 tests: track per place and biome, fallbacks, stingers by side, intensity, final minute, bar timing, loudness meter, manifest slots); smoke (the director follows the menu and the match); a browser probe with test OGG files heard menu, hub, the deploy stinger, PvP stems, victory then results, with no errors (test files removed) |
| Instructions for every music file, for a composer | PASS | MUSIC_BRIEFS.md (every loop, section, stem and stinger, with file names, timing, loudness and manifest fields); t:music (every track in the brief has a manifest slot); smoke (the music bench lists every track) |
| The same for 3D models and designs | PASS | ART_BRIEFS.md (105 model slots, 2D designs); t:assets (3 tests: briefs and manifest current, every slot in the manifest, the game asks for the files the briefs name); smoke (the model bench lists 105 slots, model files load); a browser probe with test GLB files showed a contractor, weapon, pillars and turrets replacing placeholders in TDM and Conquest (test files removed) |
