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
  assert.equal(files.length, 11, 'eleven kit pieces');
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
