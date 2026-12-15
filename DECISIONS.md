# DECISIONS

## G0 Engine decision (recorded once, not to be revisited)

Scores 1 (poor) to 5 (strong). Criteria: headless server tests, multiplayer support, command-line build and run, placeholder rig support, spectator camera control, maintainability by one agent.

| Criterion | Unreal Engine 5 | Godot 4 | Three.js + Colyseus |
|---|---|---|---|
| Headless server tests | 3 (dedicated server works but needs heavy engine build) | 4 | 5 (plain Node, node:test) |
| Multiplayer support | 5 | 4 | 4 (Colyseus rooms, reconnect, transport) |
| Command-line build and run | 2 | 4 | 4 (npm scripts, vite build) |
| Placeholder rig support | 4 | 4 | 3 (SkinnedMesh built in code) |
| Spectator camera control | 4 | 4 | 4 (same client code path) |
| Maintainability by one agent | 1 | 3 | 4 (text files, one language end to end) |
| **Total** | **19** | **23** | **24** |

**Winner: Three.js + Colyseus** (highest total; no tie-break needed).

## Scope decisions (v0.1)

- Client: Three.js rendering, vanilla JS, Vite for dev and build.
- Server: Colyseus 0.16 on Node 22, one room class with kinds `pvp`, `raid`, `world`.
- Simulation lives in `src/shared/` as pure JavaScript shared by the server and the client prediction.
- Snapshots are sent as plain JSON messages at the tick rate (no Colyseus schema). Simpler to test headlessly.
- Hotbar keys 1 to 6 and Q are bound by default. Keys 4 and 5 have no ability in v0.1 and show empty slots.
- Team IDs: 0 = Helix Dynamics, 1 = Vantage Ordnance (PvP), 2 = contract party (raid and open world).
- PvP ties on time limit are broken by total kills, then team 0.
- Bots fill empty PvP slots to 8 total. A human joining takes a bot slot on their team.
- Instances (user request, 2026-12-15: raids of 8-13 bosses, dungeons of trash, hallways and arenas with about 3 bosses, four raid boss archetypes around 8 minutes, a 12-minute climactic final boss). Two dungeons of 3 bosses each and one raid, Helix Spire, of 9 bosses (8 plus the final boss), two of each archetype. Layouts are generated from data in `instances.js` as a straight run from the entrance: hallway, arena, hallway, arena. The raid is ten players (`RAID_SIZE`) with bots filling as 2 tanks, 3 healers and 5 damage dealers (`RAID_COMP`).
- Final boss: three platforms joined by bridges. Phases at 70% and 40% collapse the platform the raid is on (8 s warning, then a void that kills); the boss leaps to the next platform. At 55% the raid splits to kill two Board Proxies within 12 s of each other or they revive; the boss is shielded until both die, then takes 1.5x damage for 20 s. On the last platform the floor cracks under random raiders every 9 s, leaving 18 s of broken floor.
- Tuning targets, checked with bot squads (`npm run playtest`, tests/instances): a dungeon boss fight 1.5-3.5 minutes for four bots, a raid boss 6.5-10 minutes for ten, the final boss 10-14 minutes. Results over 4 seeds: dungeon bosses 2:04-3:25 on average, raid bosses 7:28-8:52, the Chairman 11:43; clears about 8 minutes (dungeon) and 78-80 minutes (raid). Enrage timers (5-6 minutes in dungeons, 12 in the raid, 18 for the final boss) sit above the targets so bots never hit them.
- A wipe resets only the current encounter, not the instance: dead trash stays dead and the squad returns at the arena door. During a boss fight the fallen come back after 15 s (dungeon) or 25 s (raid) at the encounter's checkpoint, which moves with the final boss's platforms. Bosses beyond the current stage are sealed (invulnerable, passive) so a squad cannot skip a hallway.
- Each `InstanceRun` copies its stage list. Before, two rooms of the same dungeon shared the stage objects from the map and one room overwrote the other's trash (found by a server test that stalled in Hallway 1).
- Navigation on instance maps treats everything outside the rooms (`map.walkable`) as solid, and shoves stop at walls. Before, a knockback could push a monster through a 1 m wall into the empty space around the instance, and each failed path search then flooded the whole grid; the raid simulated about 6x slower.
- Server event logs keep the most recent 20,000 events (`EVENT_LOG_CAP`); an 80-minute raid would otherwise hold over a million.
- Dungeon and race are separate modes (user feedback, 2026-12-15). The Dungeon is plain PvE: one squad against the boss chain. The Dungeon Race puts two squads in one instance (map `vault_race`: two vault wings split by a sealed bulkhead), each with its own copy of the dungeon run by its own `InstanceRun`, scoped by team (2 and 3). A `DungeonRace` controller counts down 5 seconds, starts both runs together, and ends the match on the first full clear. This replaces the earlier cross-instance race rounds (`RaceTracker`, `/api/race`), which could not show both squads to one spectator. Clear times still go to the leaderboard.
- PvE squads (teams 2 and up) are never enemies of each other, so racing squads cannot fight. Bosses target every member of their own squad, bots included.
- Bots fill dungeon squads to four (`DUNGEON_FILL`); players take a bot's place, preferring a bot of their own class, and a bot returns when a player leaves. The run starts as soon as one player is in, rather than waiting for three. The brief's "3 to 5 players" is met by the squad size, with bots counting. Bot squads clear both bosses in about 70 s simulated (seeds 1 to 4, no wipes), so boss health was left unchanged.
- Bot raid tactics: melee bots close to just outside the boss's body, ranged bots hold at 10 m (outside cleave reach), the medic heals, and every bot steps straight out of a boss slam or coolant telegraph. PvP bots do not dodge, so PvP behaviour (and the CTF checks) is unchanged.
- Bot runs for spectators: bot-only rooms are private (matchmaking never puts a player in one) and refuse player joins; spectators join by id. The server keeps a bot dungeon run (alternating dungeons), a bot race and a bot raid going at all times (`Showcase`, off with `OVERCLOCK_SHOWCASE=0`) and starts more on request (`POST /api/botrun`, capped at 12 concurrent).
- The hub is a walkable room (`hub` kind, map `hub`), not a menu screen, because players asked to explore it. Stations are map data; pressing E within 3 m opens the existing terminal panel as an overlay. The concourse is a safe zone (abilities refused, no bots), and class changes there apply at once.
- Gear unlocks: each gear item adds one gameplay option (an alternative talent where the class has one, otherwise a weapon variant) and one cosmetic. Unlocks never change base stats or ability values; talents remain the only thing that changes ability values.
- Cosmetic slots: two account-wide slots, armour trim and helmet crest, each with a free default. Weapon variants and cosmetics render as placeholder meshes attached to the humanoid rig's bones.
- Vendor: requisitions are free (no economy in v0.1).
- Open-world quest tracker: one repeatable zone contract per monster spawn (cull 3 striders, cull 4 grunts), shared by everyone in the zone; only player kills count.
- Bot navigation: grid A* (1 m cells, walls inflated 0.8 m) with string-pulling, shared by bots and mobs. In CTF, bots alternate attacker and defender roles within each team.
- Bot classes: each team's bots cycle through the four classes, so a full team of four bots fields one of each.
- Playtest feedback (2026-12-15): a repeatable bot playtest (`scripts/playtest.mjs`) with a history file was chosen over one-off manual checks, so balance and AI changes can be compared run to run. Findings use a significance test (`|wins - n/2| > sqrt(n)` over at least 6 matches) before calling a mode lopsided; a 5-of-6 Conquest result was checked over 20 seeds with spawns swapped and showed no bias.
- Shields cap at half of the target's maximum health (`shieldCap`). Before, Iron Guard and Medic overheal stacked without limit; a CTF carrier reached 1,877 shield and took no damage, causing stalemates.
- Bosses are unstoppable: shoves and stuns do not move or stop them. Before, bot knockbacks pushed bosses into the backline, so ranged bots and the medic got cleaved (44 cleaves over 6 seeds; 0 after).
- CTF recovery: when our carrier is waiting at home for our flag, attackers join the recovery, and bots recovering a flag push past midfield fights (engage range 6 m). This removed the time-limit endings (33% of CTF matches before, 0% after over 6 seeds).
- Bot tactics: only melee bots use mobility to close in; ranged bots back off bosses and blink away when low. Melee DPS bots pull back to heal below 35% health and return above 75%, waiting outside the boss's reach. Dungeon bot clears take about 94 s (from 69 s) because bots now fight more safely; boss health is unchanged and recorded as a pacing note.
- Stuck detection: a bot or monster that is trying to move but has gone less than 0.75 m in 3 seconds is flagged stuck, once per episode, in the event log, the snapshot and the observer.
- Every bot, monster and boss carries a short intent string, sent in snapshots, so spectators and the observer can see why a bot does what it does.
- Accounts: none. Profile (unlocks, loadouts, keybinds) is stored in localStorage.
- Audio: placeholder beeps via WebAudio oscillators.
- Art: every mesh is placeholder geometry.
- Theme: every UI and 3D scene colour, and both font stacks, live in src/client/theme.css. The 3D code reads scene colours from those CSS variables through src/client/theme.js. Placeholder kit pieces (src/art/kit) keep default colours inside their own files because they stand in for final art; item colours for variants and cosmetics are part of the item data in src/shared/unlocks.js.
- Server dependency: `@colyseus/core` and `@colyseus/ws-transport`, not the `colyseus` umbrella package. The umbrella package lists `@colyseus/uwebsockets-transport` as a peer, which npm installs automatically and which fetches `uWebSockets.js` from GitHub; newer npm versions refuse git dependencies (EALLOWGIT). Overclock only uses the WebSocket transport.
- Bots and broken floor: a bot never steps, charges or blinks onto broken floor; it turns along the edge or waits. Before, bots died to the final boss's cracks 44 times over 2 raid runs by walking back in while chasing the boss.
- A marked bot carries the mark toward open, walkable ground (straight away from the group, else the nearest open heading), so it cannot pin itself against a wall.
- Biomes (user request, 2026-12-15: holodeck areas with different biomes; dungeons and raids as an esports tournament, the open world as a classic MMO; a Smash TV and Unreal Tournament feel with piston arms over platforms and biomes generated as you move). Each arena or final-boss platform names a simulation (`sim`); the hallway or bridge before it runs the same one, and entrances are the bare staging deck. The layout emits `map.regions` (each room with its biome) and `map.vibe` ('holo' for instances, 'world' for Sump Yard; PvP arenas and the concourse keep the plain look). A room assembles when the camera's subject comes within 14 m: the gantry crane sweeps it in 3.4 s, and earlier rooms in that wing assemble too, so a skipped hallway never stays grey. Assembly is client-side and per viewer, so two spectators can see different rooms built; the simulation the squad is in (`describe().sim`) comes from the server.
- Dressing is decoration only: no collision, no change to map walls, walkable rooms or navigation, so the fight lengths tuned with bots are unchanged. Scenery stands beyond the walls (inside a room it would clip through players). The gantry sits at 28 m so parked arms stay clear of the spectator camera; fully extended, the claws reach 2 m above the deck.
- Biome colours live in theme.css as `--oc-biome-<id>-<part>` (tests/biomes checks every part exists); biome names and dressing in `src/shared/biomes.js`.
- Room assembly (user request, 2026-12-15: build rooms the way industrial arms assemble a fake town in a factory level, and add crowds). The gantry crane became ceiling-hung robot arms that carry floor panels from feed lines outside the walls (two-bone IK in the kit piece); a room goes live 0.4 s after its last panel. A background factory (monorails, conveyors, portal-frame arms) and crowds are InstancedMesh and only animate near the camera, to keep the frame cost flat in the 23-room raid. Crowds react to server events (boss engage, phases, kills, clears; a groan on a wipe). It borrows the mechanic only, no art or layouts from any game.
- Camera (user request, 2026-12-15: perspective, size and camera felt off; wanted a Ratchet & Clank or Neverwinter feel). The orbit camera went from 14 m at 29° looking at the chest to 8 m at about 21°, aimed 2 m past the character at 1.6 m, so the character fills more of the frame and the horizon shows; default FOV 60 to 70. The follow point and zoom are smoothed and snap after a jump of more than 8 m (respawn, spectator switch). Saved profiles still on the old 60° default move to 70° once (`settings.camera: 2`); a FOV chosen by the player is kept. Level scale was left alone: with the closer camera, 1.85 m characters read correctly in 8-10 m halls.
