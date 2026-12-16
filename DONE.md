# Done

Every check in the brief, ticked only after it was run. Last full run: `npm run verify` on 2026-12-15
(build PASS, 72/72 unit and integration tests, 33/33 smoke checks, required documents present, AUDIT.md has no FAIL).

- [x] G0: engine decision scored and recorded in DECISIONS.md
- [x] M0: `npm run verify` exits 0, and the version label shows v0.1.0
- [x] M1: the camera does not clip through walls and the player cannot pass them (tests/camera-collision)
- [x] M2: the smoke test triggers each clip at least once (22/22 clips across the three skeletons)
- [x] M3: a dummy takes damage from each class's abilities (tests/combat, every damaging ability of every class)
- [x] M4: two headless clients see each other within 150 ms under 30 ms one-way simulated latency (tests/netcode)
- [x] M4: a dropped client reconnects and keeps its entity; the client Net layer reconnects on its own (tests/netcode)
- [x] M5: a TDM match runs to completion with bots and no player input (smoke, two idle clients connected)
- [x] M6: King of the Hill completes in the smoke test with a winner declared
- [x] M6: Capture the Flag completes in the smoke test with a winner declared, with flag captures
- [x] M6: Conquest completes in the smoke test with a winner declared
- [x] M7: each phase transition fires exactly once per attempt (smoke dungeon run and tests/instances)
- [x] M7: a clear is recorded per team on the leaderboard (tests/instances)
- [x] M7: race mode, the Dungeon Race: two squads in one instance, the first full clear wins (tests/instances, tests/dungeon-server)
- [x] M8: a monster aggros, dies and respawns; leash returns it home (tests/open-world)
- [x] M9: a spectator follows each live player in a match (8/8) and in a raid (3/3)
- [x] M9: the leaderboard view cuts to the top team on the current boss
- [x] M10: the full hub loop runs in the smoke test (match, dungeon, dungeon race and open world each deploy from the walkable concourse and return)
- [x] M11: an unlock changes a talent or variant, adds a cosmetic, and changes no stat value (tests/unlocks, smoke cosmetic check)
- [x] M12: a keybind change persists after reload (smoke)
- [x] M12: colours and fonts live in one theme file (tests/theme)
- [x] M13: README with how to play, DESIGN.md, ARCHITECTURE.md and ASSETS.md exist (verify document check)
- [x] AUDIT.md lists every requirement with no FAIL entries (verify audit check)

## Feedback pass (2026-12-15)
- [x] Walkable concourse hub with stations (E to interact) and a gate to the open world (smoke: concourse checks)
- [x] Sump Yard landmarks and a transit back to the concourse
- [x] Bot squads clear the dungeon on their own (tests/instances)
- [x] Dungeon (PvE) and Dungeon Race are separate modes (tests/dungeon-server)
- [x] Always-on bot runs and on-demand bot runs for spectators (tests/dungeon-server, smoke)
- [x] Spectate list and broadcast HUD show which boss each squad is on (smoke)

## Playtest and observer pass (2026-12-15)
- [x] `npm run playtest` reports findings with history and trend (run with 6 seeds: 0 bug, 0 balance, 0 AI findings)
- [x] Fixes: unstoppable bosses, shield cap, CTF recovery, bot ranged/melee tactics (tests/instances, tests/modes)
- [x] Bot PvP and bot open-world rooms always running; bots report intents (tests/dungeon-server)
- [x] Director camera, intent nameplates and the `/observe` page (smoke)

## Dungeons and raid pass (2026-12-15)
- [x] Two dungeons of trash hallways and three boss arenas each (tests/instances layouts, smoke dungeon clear)
- [x] Helix Spire raid: ten players, nine bosses in four archetypes (tests/instances, tests/dungeon-server raid join and bot raid)
- [x] Raid bosses about 8 minutes, the final boss about 12, with bot groups (tests/instances, playtest)
- [x] Final boss: platform collapses, split raid, cracking floor (tests/instances final boss)
- [x] Queue, Watch a bot raid, progress text for hallways and bosses (smoke)

## Holodeck biomes pass (2026-12-15)
- [x] Each instance room runs a biome simulation; the final boss crosses three (tests/biomes)
- [x] Rooms assemble under a gantry crane with piston arms; sky, fog, light and particles follow the room (smoke holodeck check)
- [x] Robot arms slot floor panels in from feed lines, a factory runs behind the walls, crowds in stands and sky boxes react to fights, a stadium around the PvP arena (smoke holodeck check; screenshots)
- [x] PvP: class locked in PvP and races, one-life Arena (3v3 rounds, first to three), Conquest as a three-lane MOBA-style war (minion waves, turrets, shielded cores, empowered waves), Assault (plant/defuse, destroy, hold; moving spawns; swap; beat their result), team respawn waves, PvP taunt, alternating update order (t:arena; t:lanes; t:assault; t:pvp-fairness; t:pvp-server; t:modes; smoke)
- [x] Loot tuning: pacing model and report, PvP paid by time played, raid pays most per hour, duplicate protection, fewer drops, Chairman legendary odds, scrip lowered (t:pacing; t:progression; t:rewards-server)
- [x] Loot and progression: rank XP and scrip from every activity, 17 cosmetics and weapon finishes in four rarities from boss loot tables and crates, salvage for duplicates, rank rewards, server-side seeded rolls, loot toast and drop beam, results with rewards, priced and rank-gated Requisitions with a crate and the collection, rank strip on the concourse; nothing changes a stat (t:progression; t:rewards-server; t:hud; smoke)
- [x] HUD look (Unreal Tournament and Ratchet & Clank references): vitals with portrait, big number and health segments, icon ability bar, bevelled scanlined plates, pop animations, kill callouts; placeholder icons and portraits with reference sheets (t:hud; smoke)
- [x] Esports HUD: scorebug, team cards with class tags, unit frame with cooldown sweeps, team-coloured killfeed, two-team scoreboard, segmented nameplates, death screen with the killer, menus in the same style, overlays above nameplates, observer sees the followed contractor's frame (t:hud; smoke)
- [x] Class identity: Resolve, Nanites and Triage, Focus, Fury drive meters with passives and empowered abilities, real taunt, drive HUD and class terminal text, boss health retuned (t:drive; smoke)
- [x] Readable boss mechanics: filling telegraphs with labels, danger vignette and callouts, boss frame with phases, cast, shield and enrage, shield bubble and KILL FIRST tags; floor panels land flush (t:boss-ui; smoke)
- [x] Combat tuning: Tab targeting fixed for players, soft-targeting, target ring, range hints, facing, aimed charges, Miss, local cooldown prediction, feel settings (t:combat; t:combat-fx; smoke)
- [x] Combat feedback: numbers, flash, hit-pause, sparks, tracers, shockwaves, shake, sounds, input buffer (t:combat-fx; smoke)
- [x] Grandstands far out, eight new simulations with vistas, solid painted walls and floors (t:biomes; smoke; screenshots)
- [x] Close third-person camera, 70° FOV, smooth follow (t:camera-collision; smoke)
- [x] Tournament dressing: crowd stands, broadcast screen, LIVE bug, simulation call-outs (smoke)
- [x] Open world with a classic look: sky dome, paths, trees, fence (smoke)

- [x] Music player: beds, loops, stems by intensity, bar-synced changes, stingers, results (t:music; smoke)
- [x] MUSIC_BRIEFS.md and the music test bench, music.html (t:music; smoke)
- [x] Model loader: GLB files replace placeholders (t:assets; smoke)
- [x] ART_BRIEFS.md and the model test bench, models.html (t:assets; smoke)
