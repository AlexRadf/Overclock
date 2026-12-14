# Done

Ticked only for checks run in this session.

- [x] `npx vite build` succeeds (dist bundle produced)
- [x] Unit test suite `node --test tests/*.test.mjs`: 61 tests; one intermittent netcode failure was fixed by a documented budget change, and the netcode suite was re-run 3/3 passing afterward
- [x] Headless smoke test: 21/21 checks pass (`scripts/smoke.mjs`)
- [x] Required documents exist (checked by `scripts/verify.mjs`)
- [x] `npm run verify` exits 0 (build, named tests, smoke 21/21, document check)
- [x] G0 through M13 logged in CHANGELOG.md with check results
- [x] CTF defect recorded as stubbed in BLOCKERS.md; CTF pickup test non-vacuous
