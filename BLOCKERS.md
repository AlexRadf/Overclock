# Blockers and stubs

## Stubbed
- **CTF bot play (stubbed).** Bots pick up enemy flags and sometimes capture, but captures are rare. In seeded probes (seeds 9, 21, 33) matches mostly end on the time limit. Two attempts were spent: (1) a stuck sidestep for bots, which fixed pickups; (2) carriers ignore enemies beyond 3 m, which produced one capture. Root cause left: no pathfinding, so bots stall on walls and fight on the way home. The test asserts pickups only.
- **Race mode (stubbed).** Raid "race" is per-team clear times on the leaderboard. Multiple teams racing inside one instance is not built.
- **Art (stubbed).** All rigs, kit pieces, textures and logos are procedural placeholders (manifest status "placeholder").
- **Audio (stubbed).** Hit, kill, UI and death sounds are WebAudio beeps.
- **Bot navigation (stubbed).** Straight-line steering with a stuck sidestep, no navmesh.

## Known test caveats
- The netcode movement budget is 250 ms under load (target 150 ms); see DECISIONS.md.
