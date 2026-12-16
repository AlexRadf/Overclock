// M5 and M6: each PvP mode runs to completion with bots and no player input, and declares a winner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, countEvents } from './helpers.mjs';
import { ModeController, MODES } from '../src/shared/modes.js';
import { botClassFor } from '../src/shared/ai.js';

function botMatch(modeId, seed = 21) {
  const w = makeWorld(MODES[modeId].map || 'arena', seed);
  w.addController(new ModeController(modeId));
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const team = i % 2;
    const b = w.spawnEntity({ name: `Bot-${i}`, team, kind: 'bot', classId: botClassFor(w, team) });
    w.respawn(b);
  }
  while (w.matchState !== 'ended' && n < 60000) { w.step(); n++; }
  return { w, steps: n };
}

for (const mode of ['tdm', 'koth', 'ctf', 'conquest', 'assault']) {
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

test('ctf: bots capture flags and every match ends on the capture limit', () => {
  // Seeds 1 to 6, none hand-picked. Before the stalemate fixes (attackers join the recovery once their
  // carrier waits at home, recovery bots push through the midfield, shields capped) about half of all
  // CTF matches ran to the time limit with both carriers sitting at home.
  let capLimitEnds = 0, captures = 0, returns = 0;
  const seeds = [1, 2, 3, 4, 5, 6];
  for (const seed of seeds) {
    const { w } = botMatch('ctf', seed);
    captures += countEvents(w, 'capture');
    returns += countEvents(w, 'flag_return');
    const ctl = w.controllers.find((c) => c.modeId === 'ctf');
    if (Math.max(ctl.teamScore[0], ctl.teamScore[1]) >= ctl.def.capLimit && w.time < ctl.def.timeLimit) capLimitEnds++;
  }
  assert.ok(captures >= 3 * seeds.length, `expected at least ${3 * seeds.length} captures, got ${captures}`);
  assert.ok(returns > 0, 'defenders returned a dropped flag at least once');
  assert.equal(capLimitEnds, seeds.length, 'every seed ended on the capture limit, not the timer');
});

test('shields refresh instead of stacking, capped at half of max health', () => {
  const w = makeWorld('arena', 3);
  const j = w.spawnEntity({ name: 'J', team: 0, kind: 'bot', classId: 'juggernaut' });
  for (let i = 0; i < 6; i++) { j.cooldowns = {}; w.useAbility(j.id, '3'); }
  assert.equal(j.shield, j.abilities['3'].shield, 'Iron Guard refreshes to its own value, it does not stack');
  const m = w.spawnEntity({ name: 'M', team: 0, kind: 'bot', classId: 'medic', talentId: 'overheal_shield' });
  j.shield = 600;
  w.heal(m, j, 400, { id: 'repair_beam', overhealShield: 1 });
  assert.equal(j.shield, j.maxHp * 0.5, 'overheal shield stops at the cap');
});
