# Architecture

- **Engine:** Three.js (client rendering) and Colyseus 0.16 (server rooms), chosen at G0 (see DECISIONS.md).
- **src/shared/**: pure JavaScript simulation used by both server and client. `World` (entities, abilities, damage), `motion.js` (movement, used by client prediction too), `modes.js` (PvP modes), `raid.js` (raid bosses and rules), `ai.js` (bot and mob behaviour), `classes.js`, `archetypes.js`, `maps.js`, `unlocks.js`, `leaderboard.js`, `rng.js` (seeded mulberry32).
- **src/server/**: `room.js` (Colyseus room kinds pvp, raid, world; 20 Hz tick; snapshots broadcast as `snap`), `app.js` (express API and static serving), `registry.js` (rooms and match records).
- **src/client/**: `game.js` (loop, interpolation, prediction, spectator), `net.js` (Colyseus client with reconnect), `predict.js`, `input.js`, `hud.js`, `main.js` (menus, hub), `render/` (rigs, actors, scene, camera).
- **Tests:** `tests/*.test.mjs` run with `node --test`. `scripts/smoke.mjs` runs headless Playwright and server checks. `scripts/verify.mjs` is the gate.
