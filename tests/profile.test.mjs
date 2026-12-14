// M12 (unit part): keybinds persist through storage and reset cleanly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProfile, saveProfile, rebind, resetBinds, DEFAULT_BINDS } from '../src/client/profile.js';

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('a rebind is saved and reloads', () => {
  const store = memStore();
  let p = loadProfile(store);
  p = rebind(p, 'ability_1', 'KeyZ');
  saveProfile(p, store);
  const again = loadProfile(store);
  assert.equal(again.binds.ability_1, 'KeyZ');
});

test('rebinding a key already in use swaps the two actions', () => {
  let p = loadProfile(memStore());
  p = rebind(p, 'ability_2', 'Digit1');
  assert.equal(p.binds.ability_2, 'Digit1');
  assert.equal(p.binds.ability_1, DEFAULT_BINDS.ability_2);
});

test('reset returns to the defaults', () => {
  let p = rebind(loadProfile(memStore()), 'jump', 'KeyX');
  p = resetBinds(p);
  assert.deepEqual(p.binds, DEFAULT_BINDS);
});

test('a corrupt profile falls back to defaults', () => {
  const store = memStore();
  store.setItem('overclock.profile.v1', '{not json');
  assert.deepEqual(loadProfile(store).binds, DEFAULT_BINDS);
});

test('hotbar 1 to 6 and Q are bound by default', () => {
  for (const k of ['ability_1', 'ability_2', 'ability_3', 'ability_4', 'ability_5', 'ability_6', 'ability_mobility']) {
    assert.ok(DEFAULT_BINDS[k], k);
  }
});
