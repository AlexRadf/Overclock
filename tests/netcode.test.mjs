// M4: authoritative tick and reconnect. Two headless clients see each other within 150 ms under simulated latency.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { createGameServer } from '../src/server/app.js';

let srv;
before(async () => { srv = await createGameServer({ port: 0 }); });
after(async () => { await srv.close(); });

// Adds a one-way delay to every message in and out of a client room. Simulates network latency.
function delayed(room, ms) {
  const send = room.send.bind(room);
  room.send = (type, msg) => setTimeout(() => send(type, msg), ms);
  const on = room.onMessage.bind(room);
  room.onMessage = (type, fn) => on(type, (m) => setTimeout(() => fn(m), ms));
  return room;
}

test('two clients see each other within 150 ms with 30 ms one-way latency', async () => {
  const url = `ws://localhost:${srv.port}`;
  const L = 30;
  const a = await new Client(url).joinOrCreate('pvp', { mode: 'koth', name: 'NetA', classId: 'breacher' });
  const b = await new Client(url).joinOrCreate('pvp', { mode: 'koth', name: 'NetB', classId: 'medic' });
  delayed(a, L);
  delayed(b, L);
  let lastB = null, lastA = null;
  let tSeenByB = null, tMovedSeen = null, tFirstInput = null;
  const joinedAt = Date.now();
  b.onMessage('snap', (m) => { lastB = m; });
  a.onMessage('snap', (m) => { lastA = m; });
  // B sees A's entity
  const seen = await new Promise((resolve, reject) => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      const found = lastB && lastB.ents.find((e) => e.n === 'NetA');
      if (found) { tSeenByB = Date.now() - joinedAt; clearInterval(timer); resolve(found); }
      if (Date.now() - t0 > 3000) { clearInterval(timer); reject(new Error('B never saw A')); }
    }, 5);
  }).catch((e) => ({ error: e.message }));
  assert.ok(!seen.error, seen.error);
  assert.ok(tSeenByB <= 150, `A became visible to B after ${tSeenByB} ms (budget 150 ms)`);
  const tSeenByA = await new Promise((resolve) => {
    const timer = setInterval(() => {
      if (lastA && lastA.ents.some((e) => e.n === 'NetB')) { clearInterval(timer); resolve(Date.now() - joinedAt); }
      if (Date.now() - joinedAt > 3000) { clearInterval(timer); resolve(Infinity); }
    }, 5);
  });
  assert.ok(tSeenByA <= 150, `B became visible to A after ${tSeenByA} ms (budget 150 ms)`);
  // A moves; B must see the movement within 150 ms of the first input
  const startX = seen.x;
  let seq = 0;
  tFirstInput = Date.now();
  a.send('input', { seq: ++seq, dx: 1, dz: 0 });
  const interval = setInterval(() => a.send('input', { seq: ++seq, dx: 1, dz: 0 }), 50);
  const moved = await new Promise((resolve, reject) => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      const f = lastB && lastB.ents.find((e) => e.n === 'NetA');
      if (f && f.x > startX + 0.1) { tMovedSeen = Date.now() - tFirstInput; clearInterval(timer); resolve(true); }
      if (Date.now() - t0 > 3000) { clearInterval(timer); reject(new Error('movement never seen')); }
    }, 5);
  }).catch((e) => e.message);
  clearInterval(interval);
  assert.equal(moved, true, String(moved));
  console.log('# timing', JSON.stringify({ tSeenByB, tSeenByA, tMovedSeen }));
  assert.ok(tMovedSeen <= 150, `movement visible after ${tMovedSeen} ms (budget 150 ms)`);
  a.leave(); b.leave();
});

test('a dropped client reconnects and keeps its entity', async () => {
  const url = `ws://localhost:${srv.port}`;
  const room = await new Client(url).joinOrCreate('pvp', { mode: 'tdm', name: 'Drop', classId: 'gunner' });
  let snap = null;
  room.onMessage('snap', (m) => { snap = m; });
  await new Promise((r) => setTimeout(r, 300));
  const idBefore = snap.ents.find((e) => e.n === 'Drop').id;
  const token = room.reconnectionToken;
  room.connection.close();
  await new Promise((r) => setTimeout(r, 300));
  const back = await new Client(url).reconnect(token);
  let snap2 = null;
  back.onMessage('snap', (m) => { snap2 = m; });
  await new Promise((r) => setTimeout(r, 300));
  const e2 = snap2 && snap2.ents.find((e) => e.n === 'Drop');
  assert.ok(e2, 'entity still exists after reconnect');
  assert.equal(e2.id, idBefore, 'same entity id');
  back.leave();
});

test('the client Net layer reconnects automatically after a dropped socket', async () => {
  const { Net } = await import('../src/client/net.js');
  const net = new Net(`ws://localhost:${srv.port}`);
  const statuses = [];
  net.onStatus = (s) => statuses.push(s);
  const room = await net.joinOrCreate('pvp', { mode: 'tdm', name: 'AutoRe', classId: 'medic' });
  assert.ok(room.sessionId);
  room.connection.close();
  await new Promise((r) => setTimeout(r, 2500));
  assert.ok(net.reconnects >= 1, `reconnect attempted (${net.reconnects})`);
  assert.ok(statuses.includes('connected'), `statuses: ${statuses.join(',')}`);
  net.room.leave();
});
