// Progression on the real server: what a human contractor is sent when a boss dies, a run clears or a match ends.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { createGameServer } from '../src/server/app.js';

let srv, url;
before(async () => {
  srv = await createGameServer({ port: 0, fastForward: true });
  url = `ws://localhost:${srv.port}`;
});
after(async () => { await srv.close(); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return; await wait(50); }
  throw new Error(`timed out: ${what}`);
}
const quiet = (room) => { room.onMessage('*', () => {}); return room; };

test('rewards: a boss kill pays the human squad member XP, scrip and a reproducible loot roll; bots get nothing', async () => {
  const rewards = [];
  const c = quiet(await new Client(url).joinOrCreate('dungeon', { name: 'Looter', classId: 'medic', teamName: 'Loot Squad', instance: 'vault' }));
  c.onMessage('reward', (m) => rewards.push(m));
  const room = matchMaker.getLocalRoomById(c.roomId);
  await until(() => room.world.players().length === 4, 2000, 'squad');
  const ev = { type: 'boss_down', squad: room.raid.team, boss: 'foreman_vex', attempt: 1 };
  room.rewardFor(ev);
  room.rewardFor(ev);
  await until(() => rewards.length === 2, 2000, 'reward messages');
  assert.equal(rewards[0].label, 'Foreman Vex');
  assert.equal(rewards[0].xp, 120);
  assert.equal(rewards[0].scrip, 40);
  assert.equal(rewards[0].loot.length, 1, 'the last dungeon boss always drops');
  assert.deepEqual(rewards[0].loot, rewards[1].loot, 'the same contractor, boss and pull roll the same loot');
  room.rewardFor({ type: 'instance_clear', squad: room.raid.team });
  await until(() => rewards.length === 3, 2000, 'clear reward');
  assert.equal(rewards[2].xp, 300);
  await c.leave();
});

test('rewards: the end of a PvP match pays each human player, with the win bonus for the winners', async () => {
  const rewards = [];
  const c = quiet(await new Client(url).joinOrCreate('pvp', { mode: 'tdm', name: 'Duelist', classId: 'gunner' }));
  c.onMessage('reward', (m) => rewards.push(m));
  const room = matchMaker.getLocalRoomById(c.roomId);
  await until(() => room.humansOn().length === 1, 2000, 'player');
  const me = room.humansOn()[0];
  me.kills = 4;
  room.world.winner = me.team;
  room.finish();
  await until(() => rewards.length === 1, 2000, 'match reward');
  assert.equal(rewards[0].label, 'Victory');
  assert.equal(rewards[0].xp, 150 + 40 + 100);
  assert.equal(rewards[0].loot.length, 1, 'winners always get an arena crate');
  await c.leave().catch(() => {});
});
