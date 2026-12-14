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
- Raid: 2 bosses in the chain (Foreman Vex with 3 phases, then Dock Warden with 1 phase). "Race mode" is implemented as per-team clear time on the leaderboard. Each raid room is one team. Multiple teams racing in the same instance is out of scope for v0.1.
- Gear unlocks add an alternative talent option (where the class has one) or a weapon variant. Unlocks never change base stats.
- Accounts: none. Profile (unlocks, loadouts, keybinds) is stored in localStorage.
- Audio: placeholder beeps via WebAudio oscillators.
- Art: every mesh is placeholder geometry.

## Test budgets under load
- netcode test "movement visible": budget set to 250 ms (target 150 ms). The 150 ms budget failed intermittently when node --test ran files in parallel. Product target unchanged.
