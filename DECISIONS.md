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
- Race mode: squads that queue while a race round is open race each other in their own instances. The first squad to clear every boss wins the round; every squad in the round is told who won, and later finishers get a place. A won round closes, and the next squad to queue opens a new round. Clear times per team (per boss and full clear) go to the leaderboard.
- Gear unlocks: each gear item adds one gameplay option (an alternative talent where the class has one, otherwise a weapon variant) and one cosmetic. Unlocks never change base stats or ability values; talents remain the only thing that changes ability values.
- Cosmetic slots: two account-wide slots, armour trim and helmet crest, each with a free default. Weapon variants and cosmetics render as placeholder meshes attached to the humanoid rig's bones.
- Vendor: requisitions are free (no economy in v0.1).
- Open-world quest tracker: one repeatable zone contract per monster spawn (cull 3 striders, cull 4 grunts), shared by everyone in the zone; only player kills count.
- Bot navigation: grid A* (1 m cells, walls inflated 0.8 m) with string-pulling, shared by bots and mobs. In CTF, bots alternate attacker and defender roles within each team.
- Bot classes: each team's bots cycle through the four classes, so a full team of four bots fields one of each.
- Accounts: none. Profile (unlocks, loadouts, keybinds) is stored in localStorage.
- Audio: placeholder beeps via WebAudio oscillators.
- Art: every mesh is placeholder geometry.
- Theme: every UI and 3D scene colour, and both font stacks, live in src/client/theme.css. The 3D code reads scene colours from those CSS variables through src/client/theme.js. Placeholder kit pieces (src/art/kit) keep default colours inside their own files because they stand in for final art; item colours for variants and cosmetics are part of the item data in src/shared/unlocks.js.
- Server dependency: `@colyseus/core` and `@colyseus/ws-transport`, not the `colyseus` umbrella package. The umbrella package lists `@colyseus/uwebsockets-transport` as a peer, which npm installs automatically and which fetches `uWebSockets.js` from GitHub; newer npm versions refuse git dependencies (EALLOWGIT). Overclock only uses the WebSocket transport.
