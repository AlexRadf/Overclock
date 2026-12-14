# Overclock v0.1.0 (Helix Vertical Slice)

A playable vertical slice: third-person combat with a hotbar, four classes, PvP modes with bots, a co-op raid, an open-world zone and spectator tools. Placeholder art and audio throughout.

## Run

```bash
npm install
npm run build      # client bundle to dist/
npm run server     # game server on PORT (default 2567), serves dist/
# or for development with hot reload:
npm run dev
npm run verify     # build, unit tests, headless smoke test, document check
```

Open http://localhost:2567 (or the Vite dev URL).

## Play

- Hub: pick a class and talent, choose a queue (PvP modes, raid, open world), then deploy.
- Hotbar: keys 1, 2, 3, 6 and Q are abilities (class-dependent); keys 4 and 5 are empty by design.
- Move with WASD (camera-relative). Right-drag orbits, wheel zooms, Tab cycles targets, click to move.
- Keybinds are rebindable in Settings and persist in localStorage.
- Spectators: free camera, follow, cycle players, and the raid leaderboard cut.

## Tests

`npm test` runs unit tests in `tests/`. `npm run smoke` runs server-side and browser checks and writes screenshots to `screenshots/`.
