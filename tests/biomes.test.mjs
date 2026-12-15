// Biomes: dungeons and raids are a holodeck where each room runs a simulation; the open world is real ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BIOMES, BIOME_PARTS } from '../src/shared/biomes.js';
import { INSTANCES } from '../src/shared/instances.js';
import { MAPS } from '../src/shared/maps.js';
import { World } from '../src/shared/world.js';
import { InstanceRun } from '../src/shared/instance.js';
import { createRng } from '../src/shared/rng.js';
import { EventLog } from '../src/shared/events.js';

const root = new URL('..', import.meta.url).pathname;

test('every instance room runs a known simulation; hallways share the next arena\'s, the entrance is the staging deck', () => {
  for (const inst of Object.values(INSTANCES)) {
    for (const id of [inst.id, `${inst.id}_race`]) {
      const map = MAPS[id];
      if (!map) continue;
      assert.equal(map.vibe, 'holo', id);
      for (const r of map.regions) assert.ok(BIOMES[r.biome] && BIOMES[r.biome].holo, `${id}: ${r.biome}`);
      const regions = map.regions.filter((r) => Math.abs((r.minX + r.maxX) / 2 - map.wings[0].cx) < 1);
      assert.equal(regions[0].biome, 'staging');
      regions.forEach((r, i) => {
        if (r.seg === 'hall' || r.seg === 'bridge') assert.equal(r.biome, regions[i + 1].biome, `${id}: room ${i} leads into its own simulation`);
        if (r.seg === 'arena' || r.seg === 'platform') assert.notEqual(r.biome, 'staging');
      });
      for (const st of map.wings[0].stages) assert.ok(BIOMES[st.biome], `${id}: stage ${st.name || st.bossId} has a simulation`);
    }
  }
});

test('the final boss is fought across three different simulations; each dungeon runs three', () => {
  const fin = MAPS.helix_spire.wings[0].stages.find((s) => s.platforms);
  assert.equal(new Set(fin.platforms.map((p) => p.biome)).size, 3);
  for (const id of ['vault', 'coolant_works']) {
    assert.equal(new Set(MAPS[id].wings[0].stages.filter((s) => s.type === 'boss').map((s) => s.biome)).size, 3, id);
  }
});

test('the open world is real ground with a classic look, not a simulation', () => {
  assert.equal(MAPS.sump_yard.vibe, 'world');
  assert.equal(BIOMES[MAPS.sump_yard.biome].holo, false);
  assert.ok(!MAPS.arena.vibe && !MAPS.hub.vibe, 'PvP and the concourse keep their own look');
});

test('every biome colour part is defined in theme.css', () => {
  const theme = readFileSync(join(root, 'src/client/theme.css'), 'utf8');
  for (const id of Object.keys(BIOMES)) for (const part of BIOME_PARTS) assert.ok(theme.includes(`--oc-biome-${id}-${part}:`), `--oc-biome-${id}-${part}`);
});

test('the squad\'s progress names the simulation it is in', () => {
  const map = MAPS.vault;
  const w = new World({ map, rng: createRng(1), log: new EventLog() });
  const run = new InstanceRun({ instance: INSTANCES.vault, stages: map.wings[0].stages, team: 2, teamName: 'T' });
  w.addController(run);
  run.start(w);
  assert.equal(run.describe(w).sim, BIOMES.neon_city.name);
  run.stageIndex = run.stages.findIndex((s) => s.bossId === 'foreman_vex');
  assert.equal(run.describe(w).sim, BIOMES.magma.name);
});
