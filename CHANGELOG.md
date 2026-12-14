# Changelog

## G0: engine and scope (Three.js + Colyseus)
- Engine chosen by scoring (Three.js + Colyseus 24, Godot 4 23, UE5 19). Recorded in DECISIONS.md.
- Check: scaffold builds (`npm run build`).

## M1: core simulation and combat
- Shared simulation, classes, abilities, cooldowns, telegraphs, damage/heal/shield.
- Checks: `node --test` combat and classes suites pass.

## M2: rigs, camera and input
- Procedural placeholder rigs, orbit camera with wall collision, rebindable hotbar, keybind persistence.
- Checks: rigs and camera-collision suites pass; smoke keybind persistence check passes.

## M3: PvP modes and bots
- TDM, KOTH, CTF, Conquest; bots fill slots; 3 s respawn.
- Checks: modes suite passes (match runs to completion with winner for all four modes); CTF pickup test passes after bot fixes. CTF captures are rare (BLOCKERS.md).

## M4: authoritative server and netcode
- 20 Hz tick, input queue, prediction with replay, reconnect within 20 s.
- Checks: netcode suite 3/3 pass; movement budget widened to 250 ms after an intermittent failure under parallel load (DECISIONS.md).

## M5: raid
- Foreman Vex (three phases), Dock Warden (one phase), hazard, proc, crit, variance, wipe reset, clear-time leaderboard.
- Checks: raid suite passes; smoke raid run shows phases 1:2 and 1:3 each fired once.

## M6: open world
- Quadruped and humanoid spawns with aggro, leash and respawn.
- Checks: open-world suite passes.

## M7: spectator tools
- Free, follow, cycle, leaderboard cut, broadcast HUD.
- Checks: smoke spectator follow 8/8 and raid leaderboard cut pass.

## M8: gear unlocks
- Alt talents and variants only; no stat changes.
- Checks: unlocks suite passes.

## M9 to M13: profile, HUD, menus, docs and verify gate
- Profile and keybinds persisted in localStorage; hub, menus and results overlay; documentation written; `npm run verify` document check.
- Checks: profile suite passes; smoke 21/21 passes; verify run (see DONE.md).
