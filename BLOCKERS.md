# Blockers and stubs

## Stubbed (by design of the v0.1 brief)
- **Art (stubbed).** All rigs, kit pieces, weapons, cosmetics, textures and logos are procedural placeholder geometry. Every slot is listed in assets/manifest.json with status "placeholder" and a final path; ASSETS.md explains how to swap one in.
- **Audio (stubbed).** Hit, kill, UI and death sounds are WebAudio beeps, as the brief requires (no real audio in v0.1). Each has a manifest slot. Music has a player but no files yet: MUSIC_BRIEFS.md lists every file, and the game is silent where one is missing.

## Resolved in the completion pass (2026-12-15)
- **CTF bot play.** Previously stubbed: bots stalled on walls and rarely captured. Fixed with grid A* pathfinding (src/shared/nav.js) and CTF attacker/defender roles. Seeded matches now end on the capture limit; the test asserts captures, flag returns and capture-limit finishes.
- **Race mode.** Previously only per-team clear times. Now the Dungeon Race: two squads in one instance, and the first to clear every boss wins (src/shared/race.js).
- **Netcode budget.** The test budget had been widened to 250 ms. It is back to the brief's 150 ms; measured sight is about 65 ms and movement about 90 ms with 30 ms one-way latency.

## Open
None.
