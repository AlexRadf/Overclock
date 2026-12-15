// Dungeons, the Dungeon Race, the raid, bot runs and the hub on the real server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { createGameServer } from '../src/server/app.js';

let srv, url, http;
before(async () => {
  srv = await createGameServer({ port: 0, fastForward: true });
  url = `ws://localhost:${srv.port}`;
  http = `http://localhost:${srv.port}`;
});
after(async () => { await srv.close(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return; await wait(50); }
  throw new Error(`timed out: ${what}`);
}
const quiet = (room) => { room.onMessage('*', () => {}); return room; };
const botRun = (kind, extra = {}) => fetch(`${http}/api/botrun`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, ...extra }) }).then((r) => r.json());
const roomsApi = () => fetch(`${http}/api/rooms`).then((r) => r.json()).then((j) => j.rooms);

test('dungeon: one player is topped up with bots and the run starts at once', async () => {
  let role = null;
  const c = quiet(await new Client(url).joinOrCreate('dungeon', { name: 'Solo', classId: 'gunner', teamName: 'Solo Squad', instance: 'coolant_works' }));
  c.onMessage('role', (m) => { role = m; });
  const room = matchMaker.getLocalRoomById(c.roomId);
  assert.equal(room.instance.id, 'coolant_works', 'the chosen dungeon');
  await until(() => role, 2000, 'role');
  assert.equal(role.map, 'coolant_works', 'the client is told which map to build');
  const squad = room.world.players();
  assert.equal(squad.filter((e) => e.kind === 'player').length, 1);
  assert.equal(squad.filter((e) => e.kind === 'bot').length, 3, 'three bots fill the squad of four');
  assert.ok(!squad.some((e) => e.kind === 'bot' && e.classId === 'gunner'), 'the player took the gunner bot\'s place');
  assert.equal(room.world.matchState, 'live');
  await c.leave();
  await wait(100);
  assert.equal(room.world.players().filter((e) => e.kind === 'bot').length, 4, 'a bot takes the leaving player\'s place');
});

test('bot run: spectate-only, hidden from matchmaking, and the room list shows which boss it is on', async () => {
  const { roomId } = await botRun('dungeon', { stepsPerTick: 40, instance: 'vault' });
  assert.ok(roomId);
  const room = matchMaker.getLocalRoomById(roomId);
  assert.equal(room.world.matchState, 'live', 'a bot run starts by itself');
  await assert.rejects(new Client(url).joinById(roomId, { name: 'Gatecrasher' }), 'players cannot join a bot run');
  const c = quiet(await new Client(url).joinOrCreate('dungeon', { name: 'Other', teamName: room.teamName, instance: 'vault' }));
  assert.notEqual(c.roomId, roomId, 'matchmaking never puts a player in a bot run');
  await c.leave();
  const spec = quiet(await new Client(url).joinById(roomId, { spectator: true }));
  let snap = null;
  spec.onMessage('snap', (s) => { snap = s; });
  await until(() => snap && snap.ctl.length, 3000, 'spectator snapshot');
  assert.equal(snap.room.botOnly, true);
  assert.equal(snap.ctl[0].bots, 4);
  const listed = (await roomsApi()).find((r) => r.roomId === roomId);
  assert.ok(listed, 'bot run listed');
  assert.equal(listed.botOnly, true);
  assert.equal(listed.progress.length, 1);
  assert.equal(listed.progress[0].totalBosses, 3);
  assert.equal(listed.progress[0].boss, 'Dock Warden', 'first up: Dock Warden, after the first hallway');
  assert.match(listed.progress[0].stage, /Hallway 1|boss/);
  await until(() => room.raid.bossTimes.length >= 1 || room.raid.cleared, 30000, 'bots kill the first boss');
  const later = (await roomsApi()).find((r) => r.roomId === roomId);
  if (later) assert.ok(later.progress[0].bossNumber >= 2 || later.progress[0].cleared, 'progress moves on to the next boss');
  await spec.leave();
});

test('dungeon race: players split across the two squads, bots fill both, the countdown starts the race', async () => {
  const a = quiet(await new Client(url).joinOrCreate('race', { name: 'Racer A', classId: 'breacher', teamName: 'Team Rocket' }));
  const b = quiet(await new Client(url).joinOrCreate('race', { name: 'Racer B', classId: 'medic' }));
  assert.equal(a.roomId, b.roomId, 'both players land in the same race');
  const room = matchMaker.getLocalRoomById(a.roomId);
  const players = room.world.players().filter((e) => e.kind === 'player');
  assert.deepEqual(players.map((p) => p.team).sort(), [2, 3], 'one player per squad');
  for (const team of [2, 3]) assert.equal(room.world.players().filter((e) => e.team === team).length, 4);
  assert.equal(room.map.id, 'vault_race', 'two wings of the default dungeon');
  assert.equal(room.race.describe().state, 'countdown');
  await until(() => room.world.matchState === 'live', 8000, 'race starts');
  const listed = (await roomsApi()).find((r) => r.roomId === room.roomId);
  assert.equal(listed.progress.length, 2, 'both squads\' progress is listed');
  assert.ok(listed.title.includes('Team Rocket'));
  await a.leave();
  await b.leave();
});

test('bot race: runs to a winner and ends the match', async () => {
  const { roomId } = await botRun('race', { stepsPerTick: 40 });
  const spec = quiet(await new Client(url).joinById(roomId, { spectator: true }));
  let end = null;
  spec.onMessage('match_end', (m) => { end = m; });
  await until(() => end, 60000, 'race end');
  assert.equal(end.state, 'ended');
  assert.ok(end.race && end.race.winner, 'the winner is named');
  assert.equal(end.winnerName, end.race.winner);
  assert.equal(end.race.raids.length, 2);
  await spec.leave();
});

test('raid: a player joins a group of ten and the raid starts; the spectate list shows the floor and boss', async () => {
  const c = quiet(await new Client(url).joinOrCreate('raid', { name: 'Raider', classId: 'medic', teamName: 'Night Raid' }));
  const room = matchMaker.getLocalRoomById(c.roomId);
  const group = room.world.players();
  assert.equal(group.length, 10, 'bots fill the group to ten');
  assert.equal(group.filter((e) => e.kind === 'player').length, 1);
  assert.equal(group.filter((e) => e.classId === 'juggernaut').length, 2, 'two tanks');
  assert.equal(group.filter((e) => e.classId === 'medic').length, 3, 'three healers, the player among them');
  assert.equal(room.world.matchState, 'live');
  const listed = (await roomsApi()).find((r) => r.roomId === room.roomId);
  assert.equal(listed.kind, 'raid');
  assert.equal(listed.progress[0].totalBosses, 9);
  assert.match(listed.title, /Raid: Helix Spire/);
  await c.leave();
});

test('bot raid: spectate-only, and the bots make progress through the spire', async () => {
  const { roomId } = await botRun('raid', { stepsPerTick: 200 });
  const room = matchMaker.getLocalRoomById(roomId);
  assert.equal(room.botCount(), 10);
  await assert.rejects(new Client(url).joinById(roomId, { name: 'Gatecrasher' }), 'players cannot join a bot raid');
  await until(() => room.raid.bossTimes.length >= 1, 60000, 'the bot raid kills its first boss');
});

test('hub: players walk the concourse and abilities are refused', async () => {
  const c = quiet(await new Client(url).joinOrCreate('hub', { name: 'Walker', classId: 'gunner' }));
  let role = null, result = null, snap = null;
  c.onMessage('role', (m) => { role = m; });
  c.onMessage('ability_result', (m) => { result = m; });
  c.onMessage('snap', (s) => { snap = s; });
  await until(() => role && snap, 3000, 'hub role');
  const start = snap.ents.find((e) => e.id === role.entityId);
  for (let i = 1; i <= 20; i++) { c.send('input', { seq: i, dx: 0, dz: -1 }); await wait(15); }
  await until(() => { const me = snap.ents.find((e) => e.id === role.entityId); return me && me.z < start.z - 2; }, 3000, 'walked forward');
  c.send('ability', { key: '1' });
  await until(() => result, 2000, 'ability result');
  assert.equal(result.ok, false);
  assert.match(result.reason, /concourse/);
  await c.leave();
});

test('bot PvP match and bot open world: private, populated, and on the live observer', async () => {
  const pvpRun = await botRun('pvp', { mode: 'ctf' });
  const worldRun = await botRun('world');
  const pvpRoom = matchMaker.getLocalRoomById(pvpRun.roomId);
  const worldRoom = matchMaker.getLocalRoomById(worldRun.roomId);
  assert.equal(pvpRoom.modeId, 'ctf');
  assert.equal(pvpRoom.botCount(), 8);
  assert.equal(worldRoom.botCount(), 3, 'bot contractors in the open world');
  const c = quiet(await new Client(url).joinOrCreate('world', { name: 'Explorer' }));
  assert.notEqual(c.roomId, worldRun.roomId, 'players never land in a bot-run zone');
  await c.leave();
  await wait(1500);
  const obs = await fetch(`${http}/api/observe`).then((r) => r.json());
  const w = obs.rooms.find((r) => r.roomId === worldRun.roomId);
  assert.ok(w, 'bot world on the observer');
  const bots = w.entities.filter((e) => e.kind === 'bot');
  assert.equal(bots.length, 3);
  assert.ok(bots.every((b) => typeof b.intent === 'string' && b.intent.length > 3), `every bot says what it is doing: ${bots.map((b) => b.intent).join(' | ')}`);
  assert.ok(w.entities.some((e) => e.kind === 'mob' && e.intent), 'monsters say what they are doing too');
  const page = await fetch(`${http}/observe`).then((r) => r.text());
  assert.match(page, /Overclock live observer/);
  assert.ok(page.includes('bot contractors'));
});

test('showcase keeps a bot dungeon run, a bot race, a bot raid, a bot PvP match and a bot open world going', async () => {
  const s2 = await createGameServer({ port: 0, fastForward: true, showcase: true });
  try {
    const api = () => fetch(`http://localhost:${s2.port}/api/rooms`).then((r) => r.json()).then((j) => j.rooms);
    await until(async () => { const r = await api(); return ['dungeon', 'race', 'raid', 'pvp', 'world'].every((k) => r.some((x) => x.showcase === k)); }, 5000, 'showcase rooms');
  } finally {
    await s2.close();
  }
});
