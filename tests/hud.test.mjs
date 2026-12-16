// The esports HUD names every contractor by a two-letter class tag (cards, scoreboard, target and unit frames).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_TAG } from '../src/client/hud.js';
import { CLASSES } from '../src/shared/classes.js';

test('every class has a unique two-letter HUD tag', () => {
  const ids = Object.keys(CLASSES);
  for (const id of ids) assert.match(CLASS_TAG[id] || '', /^[A-Z]{2}$/, `${id} has no tag`);
  assert.equal(new Set(ids.map((id) => CLASS_TAG[id])).size, ids.length);
});
