// PvP rooms on the real server: Arena is 3v3 with a mirrored bot composition, and a PvP match locks the class.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { createGameServer } from '../src/server/app.js';

let srv, url;
before(async () => {
  srv = await createGameServer({ port: 0 });
  url = `ws://localhost:${srv.port}`;
});
after(async () => { await srv.close(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return; await wait(50); }
  throw new Error(`timed out: ${what}`);
}

test('arena room: 3v3 with the player in a bot slot, both sides field the same classes, class locked', async () => {
  const results = [];
  const c = await new Client(url).joinOrCreate('pvp', { mode: 'arena', name: 'Duelist', classId: 'breacher' });
  c.onMessage('*', () => {});
  c.onMessage('class_result', (m) => results.push(m));
  const room = matchMaker.getLocalRoomById(c.roomId);
  await until(() => room.humansOn().length === 1, 2000, 'player');
  const fighters = room.world.players();
  assert.equal(fighters.length, 6);
  for (const t of [0, 1]) assert.equal(fighters.filter((e) => e.team === t).length, 3);
  const bots = (t) => fighters.filter((e) => e.team === t && e.kind === 'bot').map((e) => e.classId).sort();
  const me = room.humansOn()[0];
  const other = 1 - me.team;
  // The player's side swapped one bot for the player; the rest of the mirror holds.
  for (const cls of bots(me.team)) assert.ok(bots(other).includes(cls));
  c.send('class', { classId: 'medic' });
  await until(() => results.length === 1, 2000, 'class result');
  assert.equal(results[0].ok, false);
  assert.match(results[0].reason, /locked/);
  assert.equal(me.pendingClass || null, null);
  assert.equal(me.classId, 'breacher');
  await c.leave();
});
