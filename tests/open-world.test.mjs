// M8: a monster aggros, dies, and respawns. Leash returns it home and it ignores damage while returning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, steps } from './helpers.mjs';
import { MAPS } from '../src/shared/maps.js';
import { MOBS } from '../src/shared/archetypes.js';

function zone() {
  const w = makeWorld('sump_yard', 17);
  for (const s of MAPS.sump_yard.mobSpawns) {
    for (let i = 0; i < s.count; i++) {
      w.spawnEntity({ name: MOBS[s.archetype].name, team: -1, kind: 'mob', archetype: s.archetype, x: s.x + i * 1.5, z: s.z });
    }
  }
  return w;
}

test('two spawns exist: one quadruped and one humanoid', () => {
  const w = zone();
  const mobs = [...w.entities.values()].filter((e) => e.kind === 'mob');
  assert.equal(mobs.filter((m) => m.ar === 'strider').length + mobs.filter((m) => m.archetype === 'strider').length, 3);
  assert.ok(mobs.some((m) => m.archetype === 'grunt'));
  assert.equal(MOBS.strider.kind, 'quadruped');
  assert.equal(MOBS.grunt.kind, 'humanoid');
});

test('a monster aggros on a nearby player, dies, and respawns at home after its timer', () => {
  const w = zone();
  const mob = [...w.entities.values()].find((e) => e.archetype === 'strider');
  const p = w.spawnEntity({ name: 'Hunter', team: 2, kind: 'player', classId: 'breacher', x: mob.x + 5, z: mob.z });
  steps(w, 10);
  assert.equal(mob.target, p.id, 'aggro acquired');
  w.damage(p, mob, 99999, { id: 'test', name: 'test' });
  assert.equal(mob.alive, false, 'mob died');
  assert.ok(mob.respawnTimer > 19 && mob.respawnTimer <= 20, `respawn timer ${mob.respawnTimer}`);
  steps(w, 20 * 20 + 5);
  assert.equal(mob.alive, true, 'mob respawned');
  assert.ok(Math.hypot(mob.x - mob.home.x, mob.z - mob.home.z) < 0.01, 'at home');
  assert.equal(mob.hp, mob.maxHp);
});

test('leash: a monster returns home when the player is too far, and ignores damage on the way', () => {
  const w = zone();
  const mob = [...w.entities.values()].find((e) => e.archetype === 'grunt');
  mob.x = mob.home.x + 15; // pull it well away from home so the leash is the only thing that matters
  const p = w.spawnEntity({ name: 'Runner', team: 2, kind: 'player', classId: 'gunner', x: mob.x + 4, z: mob.z });
  steps(w, 5);
  assert.equal(mob.target, p.id);
  p.x = mob.home.x + 30; p.z = mob.home.z;
  steps(w, 3);
  assert.equal(mob.returning, true, 'mob is returning');
  const hp = mob.hp;
  w.damage(p, mob, 100, { id: 'test', name: 'test' });
  assert.equal(mob.hp, hp, 'no damage while returning');
  steps(w, 400);
  assert.equal(mob.returning, false, 'returned and reset');
  assert.equal(mob.hp, mob.maxHp, 'healed on arrival');
});

test('quest tracker: zone contracts count player kills per spawn and complete a cycle', async () => {
  const { ZoneContracts } = await import('../src/shared/contracts.js');
  const w = zone();
  const zc = new ZoneContracts();
  w.addController(zc);
  const p = w.spawnEntity({ name: 'Hunter', team: 2, kind: 'player', classId: 'gunner', x: 0, z: 0 });
  const mobs = [...w.entities.values()].filter((e) => e.kind === 'mob');
  const bot = w.spawnEntity({ name: 'NotAPlayer', team: 0, kind: 'bot', classId: 'gunner', x: 0, z: 0 });
  w.damage(bot, mobs.find((m) => m.archetype === 'grunt'), 1e9, { id: 't', name: 't' });
  assert.equal(zc.describe().contracts.find((c) => c.id === 'cull_grunt').done, 0, 'non-player kills do not count');
  for (const m of mobs) w.damage(p, m, 1e9, { id: 't', name: 't' });
  // 3 striders and 3 remaining grunts died to the player: striders met (3/3), grunts 3/4.
  const d = zc.describe();
  assert.equal(d.contracts.find((c) => c.id === 'cull_strider').done, 3);
  assert.equal(d.contracts.find((c) => c.id === 'cull_grunt').done, 3);
  assert.equal(d.cycles, 0);
  steps(w, 20 * 21); // mobs respawn after 20 s
  const grunt = [...w.entities.values()].find((e) => e.kind === 'mob' && e.archetype === 'grunt' && e.alive);
  w.damage(p, grunt, 1e9, { id: 't', name: 't' });
  assert.equal(zc.describe().cycles, 1, 'all contracts met completes a cycle');
  assert.equal(w.log.items.filter((e) => e.type === 'contract_complete').length, 1);
  assert.ok(zc.describe().contracts.every((c) => c.done === 0), 'a new cycle starts from zero');
});
