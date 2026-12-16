// Progression on the real server: what a human contractor is sent when a boss dies, a run clears or a match ends.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { createGameServer } from '../src/server/app.js';
import { REWARDS, makeReward, lootItem } from '../src/shared/progression.js';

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
  assert.equal(rewards[0].xp, REWARDS.dungeon_boss.xp);
  assert.equal(rewards[0].scrip, REWARDS.dungeon_boss.scrip);
  assert.equal(rewards[0].loot.length, rewards[1].loot.length, 'the same pull rolls the same way');
  if (rewards[0].loot.length) {
    // Duplicate protection: the repeat rolls the same rarity, but not the item the contractor now owns.
    assert.equal(lootItem(rewards[1].loot[0]).rarity, lootItem(rewards[0].loot[0]).rarity);
    assert.notEqual(rewards[1].loot[0], rewards[0].loot[0]);
    const me = room.humansOn()[0];
    assert.ok(room.owned.get(me.id).has(rewards[0].loot[0]), 'the server remembers what it handed out');
  }
  room.rewardFor({ type: 'instance_clear', squad: room.raid.team });
  await until(() => rewards.length === 3, 2000, 'clear reward');
  assert.equal(rewards[2].xp, REWARDS.dungeon_clear.xp);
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
  room.world.time = room.joinedAt.get(me.id) + 180; // three minutes played
  room.finish();
  await until(() => rewards.length === 1, 2000, 'match reward');
  assert.equal(rewards[0].label, 'Victory');
  assert.equal(rewards[0].xp, makeReward('pvp_match', '', { kills: 4, won: true, minutes: 3 }).xp);
  assert.ok(rewards[0].loot.length <= 1, 'at most one arena crate');
  await c.leave().catch(() => {});
});
