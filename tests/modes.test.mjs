// M5 and M6: each PvP mode runs to completion with bots and no player input, and declares a winner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, countEvents } from './helpers.mjs';
import { ModeController } from '../src/shared/modes.js';
import { botClassFor } from '../src/shared/ai.js';

function botMatch(modeId, seed = 21) {
  const w = makeWorld('arena', seed);
  w.addController(new ModeController(modeId));
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const team = i % 2;
    const b = w.spawnEntity({ name: `Bot-${i}`, team, kind: 'bot', classId: botClassFor(w, team) });
    w.respawn(b);
  }
  while (w.matchState === 'live' && n < 60000) { w.step(); n++; }
  return { w, steps: n };
}

for (const mode of ['tdm', 'koth', 'ctf', 'conquest']) {
  test(`${mode}: a match runs to completion with bots and declares a winner`, () => {
    const { w, steps: n } = botMatch(mode);
    assert.equal(w.matchState, 'ended', `${mode} did not end after ${n} steps (time ${w.time.toFixed(1)}s)`);
    const end = w.log.items.find((e) => e.type === 'match_end');
    assert.ok(end, 'match_end event recorded');
    assert.ok(end.winner === 0 || end.winner === 1, `winner is a team id, got ${end.winner}`);
    assert.ok(countEvents(w, 'kill') > 0, 'kills happened');
  });
}

test('tdm: the kill limit ends the match before the time limit', () => {
  const { w } = botMatch('tdm', 5);
  const end = w.log.items.find((e) => e.type === 'match_end');
  assert.ok(w.time < 600, `ended before the time limit (t=${w.time.toFixed(0)}s)`);
  assert.equal(end.scores[end.winner], 25, 'the winner reached the 25-kill limit');
});

test('ctf: bots capture flags and a match ends on the capture limit', () => {
  // Seeded and deterministic: seeds 4, 5 and 7 all reach the 3-capture limit before the time limit.
  let capLimitEnds = 0, captures = 0, returns = 0;
  for (const seed of [4, 5, 7]) {
    const { w } = botMatch('ctf', seed);
    captures += countEvents(w, 'capture');
    returns += countEvents(w, 'flag_return');
    const ctl = w.controllers.find((c) => c.modeId === 'ctf');
    if (Math.max(ctl.teamScore[0], ctl.teamScore[1]) >= ctl.def.capLimit && w.time < ctl.def.timeLimit) capLimitEnds++;
  }
  assert.ok(captures >= 9, `expected at least 9 captures over three seeds, got ${captures}`);
  assert.ok(returns > 0, 'defenders returned a dropped flag at least once');
  assert.equal(capLimitEnds, 3, 'every seed ended on the capture limit, not the timer');
});
