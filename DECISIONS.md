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
- Raid: 2 bosses in the chain (Foreman Vex with 3 phases, then Dock Warden with 1 phase). Each raid room is one squad's instance.
- Dungeon and race are separate modes (user feedback, 2026-12-15). The Dungeon is plain PvE: one squad against the boss chain. The Dungeon Race puts two squads in one instance (map `vault_race`: two vault wings split by a sealed bulkhead), each with its own copy of the boss chain run by its own `RaidController`, scoped by team (2 and 3) and boss position. A `DungeonRace` controller counts down 5 seconds, starts both runs together, and ends the match on the first full clear. This replaces the earlier cross-instance race rounds (`RaceTracker`, `/api/race`), which could not show both squads to one spectator. Clear times still go to the leaderboard.
- PvE squads (teams 2 and up) are never enemies of each other, so racing squads cannot fight. Bosses target every member of their own squad, bots included.
- Bots fill dungeon squads to four (`RAID_FILL`); players take a bot's place, preferring a bot of their own class, and a bot returns when a player leaves. The run starts as soon as one player is in, rather than waiting for three. The brief's "3 to 5 players" is met by the squad size, with bots counting. Bot squads clear both bosses in about 70 s simulated (seeds 1 to 4, no wipes), so boss health was left unchanged.
- Bot raid tactics: melee bots close to just outside the boss's body, ranged bots hold at 10 m (outside cleave reach), the medic heals, and every bot steps straight out of a boss slam or coolant telegraph. PvP bots do not dodge, so PvP behaviour (and the CTF checks) is unchanged.
- Bot runs for spectators: bot-only rooms are private (matchmaking never puts a player in one) and refuse player joins; spectators join by id. The server keeps one bot dungeon run and one bot race going at all times (`Showcase`, off with `OVERCLOCK_SHOWCASE=0`) and starts more on request (`POST /api/botrun`, capped at 8 concurrent).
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
