# Done

Every check in the brief, ticked only after it was run. Last full run: `npm run verify` on 2026-12-15
(build PASS, 72/72 unit and integration tests, 33/33 smoke checks, required documents present, AUDIT.md has no FAIL).

- [x] G0: engine decision scored and recorded in DECISIONS.md
- [x] M0: `npm run verify` exits 0, and the version label shows v0.1.0
- [x] M1: the camera does not clip through walls and the player cannot pass them (tests/camera-collision)
- [x] M2: the smoke test triggers each clip at least once (22/22 clips across the three skeletons)
- [x] M3: a dummy takes damage from each class's abilities (tests/combat, every damaging ability of every class)
- [x] M4: two headless clients see each other within 150 ms under 30 ms one-way simulated latency (tests/netcode)
- [x] M4: a dropped client reconnects and keeps its entity; the client Net layer reconnects on its own (tests/netcode)
- [x] M5: a TDM match runs to completion with bots and no player input (smoke, two idle clients connected)
- [x] M6: King of the Hill completes in the smoke test with a winner declared
- [x] M6: Capture the Flag completes in the smoke test with a winner declared, with flag captures
- [x] M6: Conquest completes in the smoke test with a winner declared
- [x] M7: each phase transition fires exactly once per attempt (smoke raid run and tests/raid)
- [x] M7: a clear is recorded per team on the leaderboard (tests/raid)
- [x] M7: race mode, the first squad to clear every boss wins and the other squads are told (tests/raid, tests/race-server)
- [x] M8: a monster aggros, dies and respawns; leash returns it home (tests/open-world)
- [x] M9: a spectator follows each live player in a match (8/8) and in a raid (3/3)
- [x] M9: the leaderboard view cuts to the top team on the current boss
- [x] M10: the full hub loop runs in the smoke test (match, raid and open world each deploy and return)
- [x] M11: an unlock changes a talent or variant, adds a cosmetic, and changes no stat value (tests/unlocks, smoke cosmetic check)
- [x] M12: a keybind change persists after reload (smoke)
- [x] M12: colours and fonts live in one theme file (tests/theme)
- [x] M13: README with how to play, DESIGN.md, ARCHITECTURE.md and ASSETS.md exist (verify document check)
- [x] AUDIT.md lists every requirement with no FAIL entries (verify audit check)
