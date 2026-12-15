# Overclock v0.1.0 (Helix Vertical Slice)

A playable vertical slice of a sci-fi megacorp action game: Neverwinter-style third-person combat with a hotbar and tab-target, four classes, four PvP modes with bots, a co-op raid with a race for the first clear, a small open-world zone, and spectator tools. All art is placeholder geometry and all audio is placeholder beeps.

## Run

Requires Node 22.

```bash
npm install
npm run build      # client bundle to dist/
npm run server     # game server on PORT (default 2567); serves dist/
```

Open http://localhost:2567.

For development with hot reload, run the server and Vite together (Vite proxies `/api` and the game socket to port 2567):

```bash
npm run server
npm run dev
```

Checks:

```bash
npm test           # unit and integration tests (tests/*.test.mjs)
npm run smoke      # headless server and browser smoke test; screenshots to screenshots/
npm run verify     # build + tests + smoke + required documents; exits 0 only if all pass
```

## How to play

**Hub.** From the main menu choose Hub. At the class terminal pick a class (Juggernaut, Medic, Gunner, Breacher), a talent, a weapon variant and cosmetics. The vendor hands out gear for free: each item unlocks a talent option or weapon variant plus a cosmetic, never a stat. Pick a queue on the queue board (Team Deathmatch, King of the Hill, Capture the Flag, Conquest, the raid, or the open world) and press Deploy. You can also swap class from the death screen; it applies on respawn.

**Controls** (all rebindable under Keybinds; saved in your browser):

| Action | Default |
|---|---|
| Move | W A S D (camera-relative) |
| Jump | Space |
| Abilities | 1, 2, 3 (core), 6 (ultimate), Q (mobility). 4 and 5 are empty by design. |
| Next target / clear target | Tab / Esc |
| Click | Move to a point, or target an entity |
| Camera | Right-drag to orbit, wheel to zoom |
| Scoreboard | V |
| Nameplates | N |
| Chat | Enter |
| Pause menu (leave match) | P |

**PvP.** Matches hold up to 8 players; bots fill empty slots. Respawn takes 3 seconds. TDM: first team to 25 kills. KOTH: hold the centre point to 100. CTF: bring the enemy flag to your own flag while yours is home; 3 captures win. Conquest: hold points A, B and C to tick to 200. Health pickups sit around the arena.

**Raid.** A squad of 3 to 5 fights Foreman Vex (phases at 66% and 33%, piston slam, coolant hazard, arc proc, crits) and then Dock Warden. A wipe resets the instance. Squads queueing at the same time race: the first full clear wins the round. Clear times go on the leaderboard.

**Open world.** Sump Yard has a strider pack and a grunt camp. Monsters aggro when you come close, leash home if you drag them too far, and respawn after 20 seconds. The tracker on the right shows the zone contracts.

**Spectating.** From the main menu choose Spectate and pick a live room. ` toggles the free camera, F follows the next player, [ and ] cycle players, L cuts to the top team on the current boss, N toggles nameplates. The broadcast HUD shows team names, the scoreboard and the kill feed.

## Documents

DESIGN.md (pillars), ARCHITECTURE.md, ASSETS.md (swapping in real assets), DECISIONS.md, CHANGELOG.md, DONE.md, AUDIT.md (requirement-by-requirement check), BLOCKERS.md, IDEAS.md.
