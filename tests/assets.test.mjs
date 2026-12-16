// Art asset slots: every character the game shows has a brief and a manifest slot, the briefs are current,
// and the game asks for the file names the briefs give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { modelSlots } from '../src/client/render/modelslots.js';
import { characterKey } from '../src/client/render/models.js';
import { CLASSES } from '../src/shared/classes.js';
import { BOSSES } from '../src/shared/encounters.js';

const manifest = JSON.parse(readFileSync(new URL('../assets/manifest.json', import.meta.url)));
const slots = modelSlots();
const keys = new Set(slots.map((s) => s.key));

test('ART_BRIEFS.md and the manifest model slots match the slot list', () => {
  const r = spawnSync(process.execPath, ['scripts/art-briefs.mjs', '--check'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('every model slot has a manifest entry with its path', () => {
  const paths = new Set((manifest.slots || manifest.assets || []).map((s) => s.path));
  for (const s of slots) assert.ok(paths.has(s.file), `no manifest slot for ${s.file}`);
});

test('the game asks for the character files the briefs name', () => {
  for (const c of Object.keys(CLASSES)) assert.ok(keys.has(characterKey({ k: 'player', c })), c);
  for (const id of Object.keys(BOSSES)) assert.ok(keys.has(characterKey({ k: 'boss', b: id })), id);
  assert.ok(keys.has(characterKey({ k: 'dummy' })));
  assert.equal(characterKey({ k: 'player' }), null);
  for (const s of slots.filter((x) => x.group === 'Monsters')) assert.equal(characterKey({ k: 'mob', ar: s.key.split('/').pop() }), s.key);
});
