// Shared helpers for headless tests. Builds a world with a seeded RNG and an event log.
import { World } from '../src/shared/world.js';
import { MAPS } from '../src/shared/maps.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';

export function makeWorld(mapId = 'arena', seed = 7) {
  const log = new EventLog();
  const w = new World({ map: MAPS[mapId], rng: createRng(seed), log });
  return w;
}

export function steps(w, n) {
  for (let i = 0; i < n; i++) w.step();
}

export const countEvents = (w, type, pred = () => true) => w.log.items.filter((e) => e.type === type && pred(e)).length;
