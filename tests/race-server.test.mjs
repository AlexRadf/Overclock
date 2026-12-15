// M7 race mode on the real server: two squads in two raid instances; the first full clear wins,
// both rooms log the win, and /api/race reports it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { createGameServer } from '../src/server/app.js';

let srv;
before(async () => { srv = await createGameServer({ port: 0, fastForward: true }); });
after(async () => { await srv.close(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function squad(url, teamName) {
  const clients = [];
  for (let i = 0; i < 3; i++) {
    const c = await new Client(url).joinOrCreate('raid', { name: `${teamName}-${i}`, classId: 'juggernaut', teamName });
    c.onMessage('snap', () => {});
    c.onMessage('match_end', () => {});
    clients.push(c);
  }
  return clients;
}

// Server-side kill of every boss in the chain, standing in for a squad that plays the raid through.
async function clearRaid(roomId) {
  const room = matchMaker.getLocalRoomById(roomId);
  const party = room.world.players().filter((p) => p.kind === 'player');
  while (room.world.matchState === 'live') {
    room.world.damage(party[0], room.raid.boss, 1e9, { id: 'test', name: 'test' });
    await wait(80);
  }
  return room;
}

test('race mode: the first squad to clear wins, and every squad in the round is told', async () => {
  const url = `ws://localhost:${srv.port}`;
  const a = await squad(url, 'Alpha Race');
  const b = await squad(url, 'Bravo Race');
  assert.notEqual(a[0].roomId, b[0].roomId, 'each squad gets its own instance');
  await wait(200);
  const roomA = await clearRaid(a[0].roomId);
  await wait(150);
  const roomB = matchMaker.getLocalRoomById(b[0].roomId);
  assert.equal(roomB.world.matchState, 'live', 'the other squad is still fighting');
  const wonInB = roomB.log.items.find((e) => e.type === 'race_won');
  assert.ok(wonInB, 'the race win is logged in the other squad\'s room');
  assert.equal(wonInB.team, 'Alpha Race');
  assert.ok(roomA.log.items.some((e) => e.type === 'race_finish' && e.place === 1));
  const api = await fetch(`http://localhost:${srv.port}/api/race`).then((r) => r.json());
  assert.equal(api.winner, 'Alpha Race');
  assert.ok(api.teams.includes('Bravo Race'));
  await clearRaid(b[0].roomId);
  const finB = roomB.log.items.find((e) => e.type === 'race_finish');
  assert.equal(finB.place, 2, 'the second squad places second');
  for (const c of [...a, ...b]) c.leave();
});
