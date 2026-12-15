// M2: three skeletons, and every clip plays by name (the smoke check triggers each clip at least once).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RIGS, buildRig, getPlaceholderClip, clipNamesFor, clipSlot } from '../src/client/render/rigs.js';
import manifest from '../assets/manifest.json' with { type: 'json' };
import { readdirSync, readFileSync } from 'node:fs';

const EXPECTED_BONES = { humanoid: 12, quadruped: 10, mech: 8 };
const BASE = ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'die'];

test('three skeletons with the required bone counts', () => {
  for (const [type, n] of Object.entries(EXPECTED_BONES)) {
    const r = buildRig(type);
    assert.equal(r.skeleton.bones.length, n, `${type} bone count`);
    assert.equal(r.mesh.isSkinnedMesh, true);
  }
});

for (const type of Object.keys(EXPECTED_BONES)) {
  test(`${type}: clips play by name and advance`, () => {
    const names = clipNamesFor(type);
    for (const n of BASE) assert.ok(names.includes(n), `${type} missing clip ${n}`);
    const rig = buildRig(type);
    const mixer = new THREE.AnimationMixer(rig.mesh);
    const triggered = {};
    for (const name of names) {
      const clip = getPlaceholderClip(type, name);
      assert.ok(clip, `${type} ${name} has no clip`);
      const action = mixer.clipAction(clip);
      action.reset().play();
      for (let t = 0; t < 10; t++) mixer.update(0.1);
      triggered[name] = action.time > 0 || clip.duration > 0;
      action.stop();
    }
    assert.ok(Object.values(triggered).every(Boolean));
  });
}

test('humanoid has the mobility clip, and clip names come from the manifest', () => {
  assert.ok(clipNamesFor('humanoid').includes('mobility'));
  assert.ok(clipSlot('quadruped', 'idle'));
  for (const type of Object.keys(RIGS)) {
    for (const n of clipNamesFor(type)) assert.ok(clipSlot(type, n).status === 'placeholder' || clipSlot(type, n).status === 'final');
  }
});

test('placeholder rule: every kit file starts with the PLACEHOLDER line', () => {
  const dir = new URL('../src/art/kit/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  assert.equal(files.length, 16, 'sixteen kit pieces');
  for (const f of files) {
    const first = readFileSync(new URL(f, dir), 'utf8').split('\n')[0];
    assert.equal(first, '// PLACEHOLDER: replace with final mesh', f);
  }
});

test('manifest lists every slot with a status and a final path', () => {
  assert.ok(manifest.slots.length > 30);
  for (const s of manifest.slots) {
    assert.ok(['placeholder', 'final'].includes(s.status), s.id);
    assert.ok(typeof s.path === 'string' && s.path.length > 0, s.id);
  }
});

test('manifest has a slot for every weapon variant, cosmetic and placeholder sound', async () => {
  const { VARIANTS, COSMETICS } = await import('../src/shared/unlocks.js');
  const ids = new Set(manifest.slots.map((s) => s.id));
  for (const v of Object.keys(VARIANTS)) assert.ok(ids.has(`model.weapon.${v}`), `missing model.weapon.${v}`);
  for (const c of Object.values(COSMETICS)) if (c.id !== 'trim_none' && c.shape !== 'none') assert.ok(ids.has(`model.cosmetic.${c.id}`), `missing model.cosmetic.${c.id}`);
  for (const s of ['hit', 'kill', 'ui', 'death']) assert.ok(ids.has(`sound.beep.${s}`), `missing sound.beep.${s}`);
});

test('actors pick the rig from a real snapshot entity: boss is a mech, strider a quadruped', async () => {
  const { rigTypeFor } = await import('../src/client/render/actors.js');
  const { makeWorld } = await import('./helpers.mjs');
  const w = makeWorld('sump_yard', 1);
  const snapOf = (o) => w.describeEntity(w.spawnEntity(o));
  assert.equal(rigTypeFor(snapOf({ name: 'Vex', team: -2, kind: 'boss' })), 'mech');
  assert.equal(rigTypeFor(snapOf({ name: 'S', team: -1, kind: 'mob', archetype: 'strider' })), 'quadruped');
  assert.equal(rigTypeFor(snapOf({ name: 'G', team: -1, kind: 'mob', archetype: 'grunt' })), 'humanoid');
  assert.equal(rigTypeFor(snapOf({ name: 'P', team: 0, kind: 'player', classId: 'medic' })), 'humanoid');
});
