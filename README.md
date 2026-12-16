# Overclock v0.1.0 (Helix Vertical Slice)

A playable vertical slice of a sci-fi megacorp action game: Neverwinter-style third-person combat with a hotbar and tab-target, four classes, six PvP modes with bots (including a MOBA-style lane mode, Assault and a one-life Arena), a walkable hub concourse, two PvE dungeons, a dungeon race against a rival squad, a ten-player raid of nine bosses (bots fill every squad), a small open-world zone, and spectator tools with always-on bot runs to watch. All art is placeholder geometry and all audio is placeholder beeps.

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

**Loot pacing.** `npm run pacing` plays fresh profiles through every activity with the real reward code and loot tables and writes playtest/loot-pacing.md: XP, scrip and drops per hour, and when a player reaches each rank, owns all gear and finishes the collection.

**Playtest.** `npm run playtest` plays bot matches headlessly: all four PvP modes (8 bots), both dungeons, the Dungeon Race, the Helix Spire raid (10 bots, about 80 minutes of game time, a few seconds of real time) and the open world, over several seeds (`--seeds N`, default 4; `--quick` for one; `--label "text"` names the run). It reports what works and what does not, including each boss's average fight length against its target (1:30-3:30 for a dungeon boss, about 8 minutes for a raid boss, about 12 for the final boss), graded bug, balance, pacing, ai and note, with per-class damage, healing, deaths and ability use, and where bots got stuck. Each run is appended to `playtest/history.jsonl`, and the report compares it with the previous run, so you can see whether a change made things better or worse (`--no-history` skips this).

## How to play

**Concourse (hub).** From the main menu choose Enter the Concourse. You walk the concourse with WASD alongside other players; there is no combat there. Walk up to a station and press E:
- **Class Terminal:** pick a class (Juggernaut, Medic, Gunner, Breacher), a talent, a weapon variant and cosmetics. The change shows at once.
- **Requisitions:** spend scrip on gear (each unlocks an alternate talent or weapon variant plus a cosmetic, never a stat; gated by rank) or on a requisition crate, and see your collection of loot and where each piece drops.

**Rank and loot.** Matches, bosses, clears, race wins and contracts give rank XP and scrip; bosses and crates drop cosmetics and weapon finishes in four rarities (a duplicate turns into scrip). The rank strip on the concourse shows your rank, scrip and collection. Progress is saved in the browser (no accounts in v0.1).
- **Queue Board:** pick Team Deathmatch, King of the Hill, Capture the Flag, Conquest, Assault, Arena, a dungeon (Vault Chamber or Coolant Works), a Dungeon Race, the Helix Spire raid or the open world (the list scrolls), then press Deploy, or walk to the Deploy Portal and press E.
- **Gate: Sump Yard:** walk straight out into the open world.
- **Broadcast Booth:** spectate live rooms or start a bot run to watch.

Esc closes a terminal. In dungeons, raids and the open world you can swap class from the death screen; it applies on respawn. PvP matches and Dungeon Races lock the class you deployed with. P, then Leave, returns you to the concourse from any match.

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

**PvP.** Matches hold up to 8 players (Arena 6); bots fill empty slots. The class you deploy with is locked for the match. The fallen come back in team waves: you join your team's next wave if it is at least 2 seconds off, otherwise you start a new one 5 seconds out, so a team regroups instead of trickling back one at a time. A Juggernaut's taunt goads enemy contractors for 3 seconds (4 for the ultimate): they deal 30% less damage to anyone but the Juggernaut, and bots turn on the Juggernaut. TDM: first team to 25 kills. KOTH: hold the centre point to 100. CTF: bring the enemy flag to your own flag while yours is home; 3 captures win. Health pickups sit around each map.

**Conquest (lanes).** Played on Tri-Spire Lanes, in the style of a MOBA. Three lanes (top, mid, bottom) run between the two bases, with jungle blocks between them and an open river crossing in the middle. Every 30 seconds each side sends a minion wave down every lane (three Lancers and a Spotter); minions fight minions first, then structures, then contractors. Each lane has a turret per side (it shoots minions first, but turns on any enemy contractor who hits one of its team's contractors nearby), and each base has a core that is shielded until one of its turrets falls. A lane whose enemy turret is down sends empowered waves (an extra Lancer, 40% more health and damage). Destroy the enemy core to win; at 20 minutes the side that destroyed more structures wins, then the one with more structure health left. Minion last hits score but are not kills, and respawns grow by a second a minute (3 to 15). The scorebug shows each side's core health, its three turrets and the next wave.

**Assault.** Played on Kappa Gatehouse. One side attacks from the south while the other defends; then they swap. The attack is a chain of three objectives against a 5-minute clock: plant a breach charge at the outer gate (stand on it 5 seconds uncontested; it blows after 15 unless defenders stand on it for 4 to defuse), destroy the power core in the courtyard, then hold the vault terminal for 15 seconds to upload. Both sides' spawns move up as objectives fall. The second attacker must take more objectives, or as many in less time; if the first attack took all three, its time is the clock to beat. The scorebug numbers the objectives and shows the current one's progress and the result to beat.

**Arena.** 3v3 rounds with one life each on Foundry Floor; both sides field the same classes. Five seconds of prep at your start, then fight: the last team standing takes the round, and a round that reaches 90 seconds goes to the side with more health left. First to three rounds wins. Everyone is reset between rounds; while you are down you watch a teammate.

**Dungeons (PvE).** Two dungeons, Vault Chamber and Coolant Works. Each is a run of trash hallways (enforcers, patrol drones, turret sentries) and three boss arenas behind gates; the squad clears a hallway, steps through the arena door to pull the boss, and moves on. Each dungeon has one boss of each kind: a single-target or cleave boss, an adds boss (it is shielded while its adds live) and a multi-phase boss whose arena changes sections at 66% and 33%. A boss fight takes a four-bot squad about 1.5-3.5 minutes and a clear about 8. Bots fill the squad to four (up to five players); a player who joins takes a bot's place. Bot squad members tank, heal, fight at range, kill adds first and step out of telegraphs. A wipe resets only the current boss; the dead come back at the last checkpoint, and during a fight the fallen return after 15 seconds. Boss kills and clear times go on the leaderboard. Squads with the same squad name share an instance.

**The holodeck.** Dungeons, races and the raid are events in the Overclock Invitational, fought on a tournament holodeck, so a single instance can cross several biomes. Each hallway and the arena after it run one simulation: Reactor Deck (white bulkhead halls under steel ribs), Highland Peaks (flagstones below snowy mountains and a ring fortress), Deep Cavern (rock and crystals under a cave roof), Sun Temple (stepped temples in jungle haze), Valley of Kings (sandstone, obelisks and pyramids), Frost Citadel (a gothic keep with burning red windows), Chem Works (catwalks over glowing vats under arcing pipes), Blight Moor (dead hills and an alien spire beaming red into the sky), Neon Alley, Caldera, Low Orbit or the Chairman's Penthouse. Rooms start as the bare staging deck. As you come near, jointed robot arms hanging from the ceiling grab floor panels off the feed lines and slot them into the deck, entrance first: scenery rises from below as the room fills and the hard-light walls take on the simulation's colours, then the sky, fog, light and particles (rain, spores, snow, sand, embers, bubbles, stars) switch over and the broadcast announces "Simulation loaded". Behind the walls a factory keeps running: monorails and conveyors carry slabs and building chunks past arms on portal frames. During boss fights an arm swings a slab over the arena now and then, the crowds in the stadium stands and the sky-box galleries along the hallways cheer, groan at a wipe and flash cameras, the PvP arena has a stadium of its own, and a screen over the far wall shows the boss. A LIVE bug at the top of the screen and the tracker name the simulation. The Chairman's three platforms are three simulations: the Penthouse, the Caldera and Low Orbit. When a room is built its hard light gives way to solid walls and floors painted in the simulation's materials (stone blocks, flagstones, riveted plate, rock, sand, moss, ice, cracked basalt), the ground spreads out to grandstands far across the scenery, and a horizon of huge landmarks rises out of the deck while you are in that simulation, under a sky dome fading into its fog. All of this is scenery: it never blocks movement or changes a fight.

**HUD.** Laid out like an esports broadcast, the same for players and observers, with a look taken from Unreal Tournament and Ratchet & Clank. Top centre is the scorebug: team names and scores, the clock, the mode, and control points or flags under it (in a dungeon or raid: the instance, clock, wipes and bosses down). The killfeed is top right. Team cards run down the sides: class tag (JG, MD, GN, BR), name, health, drive, a gold diamond when the ultimate is ready, and the respawn count when down. Your portrait, health (a big number and segments of 100) and shield are bottom left; your drive and abilities bottom centre; chat bottom right. Quick kills and streaks get called out. Hold V for the scoreboard. Observers see the same frames for the contractor they follow.

**Classes.** Each class has a drive meter above the hotbar that it builds its own way and spends on one ability (the slot glows gold when it is ready). Juggernaut Resolve builds as you take hits and land Slam or Charge, cuts damage taken by up to 15%, and makes Iron Guard's shield up to twice as strong; Taunt Pulse turns monsters on you. Medic Nanites build from healing and Shock Dart hits; at 100 the next heal is 60% stronger and shields; Triage makes heals 40% stronger on allies under 35% health. Gunner Focus builds from hits landed while standing still and drains while you move, adds up to 20% damage, and makes Overcharged Shot a guaranteed crit at 60+. Breacher Fury builds from melee hits, adds up to 20% damage, and makes Stim Strike hit and heal harder at 50+; Berserk Protocol fills it.

**Boss mechanics.** A boss attack's telegraph fills from its centre to its edge as the wind-up runs out, and lands when the fill reaches the outline. Boss attacks are labelled with what to do (Whirl · Get out, Detonating Mark · Spread, Tank Buster · Tank). Stand in one and the screen edges turn red, a callout tells you what to do with the time left, and a tick speeds up as the hit gets closer. A mark or tank buster on you gets its own callout and alarm. The boss frame at the top shows health with a tick at each phase threshold, the phase, the attack being cast with a countdown bar, whether the boss is shielded (and how many adds are left), untouchable or exposed, and ENRAGED. A shielded boss wears a bubble and its adds are tagged KILL FIRST.

**Combat feedback.** Every hit you deal or take shows a floating number (yellow dealt, orange and larger with ! for a crit, red taken, green heals, blue absorbed by a shield), and the target flashes white. Melee blows and crits freeze attacker and target for a few frames, sparks fly from the impact, ranged hits and beams draw a tracer, and area abilities and boss attacks send a shockwave across the floor when they land. The camera shakes when you are hit, when you hit hard and when a boss attack catches you, and each kind of blow has its own sound. Abilities pressed up to 0.4 s before they are ready, or as another cast finishes, are buffered and fire the moment they can (the slot is outlined while waiting), and a slot pulses when it comes off cooldown. Spectators see all of this for the contractor they follow.

**Targeting.** Tab picks the enemy you are looking at first (then the nearest, out to 50 m), and pressing an attack with nothing targeted picks one for you. The target has a ring under it (red enemy, green ally) and the target frame shows its distance; abilities it is out of reach for show red on the hotbar. Pressed a few steps out of reach, a melee ability fires as soon as you close in. Attackers turn to face what they hit, Charge and Assault Dash go at your target and stop in front of it, and a blow that whiffs because the target stepped away shows Miss. Screen shake, hit-pause and damage numbers can be adjusted or turned off in Settings.

**Camera.** A close third-person action camera in the style of Ratchet & Clank or Neverwinter: about 8 m behind and a little above the character, looking slightly down past them so they sit in the lower third with the horizon in view, with a 70° field of view and a smooth follow. Right-drag orbits, the wheel zooms (3-16 m), and the camera pulls in front of walls.

**Raid: Helix Spire.** Ten contractors (bots fill the group as two tanks, three healers and five damage dealers) climb a tower of trash hallways and nine bosses. The first eight are about 8-minute fights, two of each kind: single target (tank busters, detonating marks the target must carry away from the group), cleave (a frontal cleave that punishes anyone in front, whirls), add focus (waves of interns and hounds that shield the boss until they die) and multi-phase (the boss leaps between sections of its arena, gaining new attacks each phase). The final boss, The Chairman, is a 12-minute fight across three platforms joined by bridges: at 70% the first platform collapses and the raid must cross before it falls; at 55% the raid splits in two to kill a pair of Board Proxies within 12 seconds of each other (or they revive) while the Chairman is shielded, then he is exposed; at 40% the second platform collapses and on the last one the floor cracks open under random raiders, leaving broken floor for 18 seconds. A wipe resets only the current boss; the fallen return after 25 seconds during a fight. Enrage timers sit well above the target lengths (12 minutes for raid bosses, 18 for the Chairman).

**Dungeon Race.** Two squads race the same dungeon (hallways and all three bosses) in mirrored wings, sealed off from each other. Players are split between the two squads and bots fill both. After a 5-second countdown the first squad to clear every boss wins and the match ends. Your tracker shows which boss the rival squad is on.

**Open world.** Sump Yard, through the concourse gate or the queue board, has a strider pack and a grunt camp among coolant towers, a pipe run and crate stacks. The transit ring by the spawn takes you back to the concourse (E). Monsters aggro when you come close, leash home if you drag them too far, and respawn after 20 seconds. The tracker on the right shows the zone contracts.

**Open world.** Sump Yard is real ground rather than a simulation, with a classic MMO look: daylight under a sky dome, grass, dirt paths between the camp, the monster spawns and the transit, a fenced edge, a tree line, rocks and flowers, and stone instead of hard light.

**Spectating.** From the main menu choose Spectate, or use the Broadcast Booth on the concourse. The server always keeps a bot dungeon run, a bot race and a bot raid going, and starts the next when one ends; Watch a bot dungeon run, Watch a bot race and Watch a bot raid start a fresh one for you. The room list shows, for every dungeon squad, which hallway or boss it is on (boss 2/3, boss 7/9), the boss's kind, phase, section, health, adds, the split and wipes. Once in, the camera follows a contractor; ` toggles the free camera, F follows the next player, [ and ] cycle players, L cuts to the top team on the current boss, N toggles nameplates, V shows the scoreboard. The broadcast HUD shows every squad's progress (the followed squad is marked), the race status and the kill feed.

**Watching how the bots think.** The server keeps a bot dungeon run, a bot race, a bot raid, a bot PvP match (rotating TDM, KOTH, CTF, Conquest, Assault and Arena) and a bot open-world zone going at all times; the Broadcast Booth has a Watch button for each. While spectating, the director camera (C) cuts on its own to wherever the action is, holding each shot for at least 6 seconds; any manual camera key turns it off. B toggles bot intents: each bot, monster and boss shows what it is doing under its nameplate ("Healing Rook", "Backing off Foreman Vex", "Carrying the flag home", "Phase 2 · cleave in 1.2s"), and a bot that has not moved for 3 seconds while trying to shows STUCK in red. The card under the HUD shows the followed contractor's class, health, K/D and intent.

**Live observer.** http://localhost:2567/observe is a plain page, refreshed every 2 seconds, listing every room on the server with every contractor's team, class, health, K/D, position and current intent, plus the recent stuck log. The same data is JSON at `/api/observe`.

Set `OVERCLOCK_SHOWCASE=0` to run the server without the always-on bot runs.

## Documents

DESIGN.md (pillars), ART_DIRECTION.md and MUSIC_DIRECTION.md (the look and the score, with references), MUSIC_BRIEFS.md (every music file: name, brief, how the game plays it; test bench at `/music.html` under `npm run dev`), ART_BRIEFS.md (every model and design file: name, size, rig, clips, brief; test bench at `/models.html`), ARCHITECTURE.md, ASSETS.md (swapping in real assets), DECISIONS.md, CHANGELOG.md, DONE.md, AUDIT.md (requirement-by-requirement check), BLOCKERS.md, IDEAS.md.
