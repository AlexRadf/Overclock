# Overclock v0.1.0 (Helix Vertical Slice)

A playable vertical slice of a sci-fi megacorp action game: Neverwinter-style third-person combat with a hotbar and tab-target, four classes, four PvP modes with bots, a walkable hub concourse, a PvE dungeon and a dungeon race against a rival squad (bots fill every squad), a small open-world zone, and spectator tools with always-on bot runs to watch. All art is placeholder geometry and all audio is placeholder beeps.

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
npm run playtest   # gameplay playtest with bots across seeds; report to playtest/report.md
```

**Playtest.** `npm run playtest` plays bot matches headlessly: all four PvP modes (8 bots), the Dungeon, the Dungeon Race and the open world, over several seeds (`--seeds N`, default 4; `--quick` for one; `--label "text"` names the run). It reports what works and what does not, graded bug, balance, pacing, ai and note, with per-class damage, healing, deaths and ability use, and where bots got stuck. Each run is appended to `playtest/history.jsonl`, and the report compares it with the previous run, so you can see whether a change made things better or worse (`--no-history` skips this).

## How to play

**Concourse (hub).** From the main menu choose Enter the Concourse. You walk the concourse with WASD alongside other players; there is no combat there. Walk up to a station and press E:
- **Class Terminal:** pick a class (Juggernaut, Medic, Gunner, Breacher), a talent, a weapon variant and cosmetics. The change shows at once.
- **Requisitions:** the vendor hands out gear for free. Each item unlocks a talent option or weapon variant plus a cosmetic, never a stat.
- **Queue Board:** pick Team Deathmatch, King of the Hill, Capture the Flag, Conquest, Dungeon, Dungeon Race or the open world, then press Deploy, or walk to the Deploy Portal and press E.
- **Gate: Sump Yard:** walk straight out into the open world.
- **Broadcast Booth:** spectate live rooms or start a bot run to watch.

Esc closes a terminal. You can also swap class from the death screen; it applies on respawn. P, then Leave, returns you to the concourse from any match.

**Controls** (all rebindable under Keybinds; saved in your browser):

| Action | Default |
|---|---|
| Move | W A S D (camera-relative) |
| Jump | Space |
| Abilities | 1, 2, 3 (core), 6 (ultimate), Q (mobility). 4 and 5 are empty by design. |
| Next target / clear target | Tab / Esc |
| Click | Move to a point, or target an entity |
| Interact (stations, gates) | E |
| Camera | Right-drag to orbit, wheel to zoom |
| Scoreboard | V |
| Nameplates | N |
| Chat | Enter |
| Pause menu (leave match) | P |

**PvP.** Matches hold up to 8 players; bots fill empty slots. Respawn takes 3 seconds. TDM: first team to 25 kills. KOTH: hold the centre point to 100. CTF: bring the enemy flag to your own flag while yours is home; 3 captures win. Conquest: hold points A, B and C to tick to 200. Health pickups sit around the arena.

**Dungeon (PvE).** Your squad fights Foreman Vex (phases at 66% and 33%, piston slam, coolant hazard, arc proc, crits) and then Dock Warden. Bots fill the squad to four (up to five players); a player who joins takes a bot's place. Bot squad members tank, heal, fight at range and step out of slam and coolant telegraphs. A wipe resets the run. Clear times go on the leaderboard. Squads with the same squad name share an instance.

**Dungeon Race.** Two squads race the same boss chain in mirrored wings of the vault, sealed off from each other. Players are split between the two squads and bots fill both. After a 5-second countdown the first squad to clear every boss wins and the match ends. Your tracker shows which boss the rival squad is on.

**Open world.** Sump Yard, through the concourse gate or the queue board, has a strider pack and a grunt camp among coolant towers, a pipe run and crate stacks. The transit ring by the spawn takes you back to the concourse (E). Monsters aggro when you come close, leash home if you drag them too far, and respawn after 20 seconds. The tracker on the right shows the zone contracts.

**Spectating.** From the main menu choose Spectate, or use the Broadcast Booth on the concourse. The server always keeps one bot dungeon run and one bot race going, and starts the next when one ends; Watch a bot dungeon run and Watch a bot race start a fresh one for you. The room list shows, for every dungeon squad, which boss it is on, the phase, the boss's health and wipes. Once in, the camera follows a contractor; ` toggles the free camera, F follows the next player, [ and ] cycle players, L cuts to the top team on the current boss, N toggles nameplates, V shows the scoreboard. The broadcast HUD shows every squad's progress (the followed squad is marked), the race status and the kill feed.

**Watching how the bots think.** The server keeps a bot dungeon run, a bot race, a bot PvP match (rotating TDM, KOTH, CTF and Conquest) and a bot open-world zone going at all times; the Broadcast Booth has a Watch button for each. While spectating, the director camera (C) cuts on its own to wherever the action is, holding each shot for at least 6 seconds; any manual camera key turns it off. B toggles bot intents: each bot, monster and boss shows what it is doing under its nameplate ("Healing Rook", "Backing off Foreman Vex", "Carrying the flag home", "Phase 2 · cleave in 1.2s"), and a bot that has not moved for 3 seconds while trying to shows STUCK in red. The card under the HUD shows the followed contractor's class, health, K/D and intent.

**Live observer.** http://localhost:2567/observe is a plain page, refreshed every 2 seconds, listing every room on the server with every contractor's team, class, health, K/D, position and current intent, plus the recent stuck log. The same data is JSON at `/api/observe`.

Set `OVERCLOCK_SHOWCASE=0` to run the server without the always-on bot runs.

## Documents

DESIGN.md (pillars), ARCHITECTURE.md, ASSETS.md (swapping in real assets), DECISIONS.md, CHANGELOG.md, DONE.md, AUDIT.md (requirement-by-requirement check), BLOCKERS.md, IDEAS.md.
