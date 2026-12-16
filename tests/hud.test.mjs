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

test('kill callouts: quick kills chain into multi-kills, kills without dying into streaks', async () => {
  const { killCallout } = await import('../src/client/hud.js');
  assert.equal(killCallout(1, 1), null);
  assert.equal(killCallout(2, 2).text, 'Double Termination');
  assert.equal(killCallout(3, 3).text, 'Triple Termination');
  assert.equal(killCallout(6, 6).text, 'Quad Termination');
  assert.equal(killCallout(1, 5).text, 'Hostile Takeover');
  assert.equal(killCallout(1, 10).text, 'Monopoly');
  assert.equal(killCallout(1, 6), null, 'a streak is called once, when it is reached');
  assert.equal(killCallout(2, 5).text, 'Double Termination', 'a multi-kill outranks a streak');
});

test('every ability has an icon slot and every class a portrait slot, with the file in place', async () => {
  const { existsSync } = await import('node:fs');
  const { default: manifest } = await import('../assets/manifest.json', { with: { type: 'json' } });
  const { buildAbilities } = await import('../src/shared/classes.js');
  const slots = new Map(manifest.slots.map((s) => [s.id, s]));
  const root = new URL('..', import.meta.url).pathname;
  for (const [cid, c] of Object.entries(CLASSES)) {
    const p = slots.get(`hud.portrait.${cid}`);
    assert.ok(p && existsSync(root + p.path), `portrait for ${cid}`);
    for (const t of [null, ...(c.talents || []).map((x) => x.id || x)]) {
      for (const def of Object.values(buildAbilities(cid, t))) {
        const s = slots.get(`hud.icon.${def.id}`);
        assert.ok(s && existsSync(root + s.path), `icon for ${def.id}`);
        assert.ok(s.reference && existsSync(root + s.reference), `reference image for ${def.id}`);
      }
    }
  }
});
