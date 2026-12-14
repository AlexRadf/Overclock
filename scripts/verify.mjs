// npm run verify: build, unit and integration tests, headless smoke test, and the required documents.
// Exits 0 only when every step passes.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const steps = [
  { name: 'build', cmd: ['npx', ['vite', 'build']] },
  { name: 'unit and integration tests', cmd: ['node', ['--test', 'tests/camera-collision.test.mjs', 'tests/classes.test.mjs', 'tests/combat.test.mjs', 'tests/rigs.test.mjs', 'tests/modes.test.mjs', 'tests/raid.test.mjs', 'tests/open-world.test.mjs', 'tests/unlocks.test.mjs', 'tests/profile.test.mjs', 'tests/netcode.test.mjs']] },
  { name: 'headless smoke test', cmd: ['node', ['scripts/smoke.mjs']] },
];
const docs = ['README.md', 'DESIGN.md', 'ARCHITECTURE.md', 'ASSETS.md', 'CHANGELOG.md', 'DONE.md', 'DECISIONS.md', 'BLOCKERS.md', 'IDEAS.md', 'version.json', 'assets/manifest.json'];

let failed = false;
for (const s of steps) {
  process.stdout.write(`\n== ${s.name} ==\n`);
  const r = spawnSync(s.cmd[0], s.cmd[1], { cwd: root, stdio: 'inherit', env: { ...process.env, FORCE_COLOR: '0' } });
  const ok = r.status === 0;
  console.log(`-> ${s.name}: ${ok ? 'PASS' : 'FAIL (exit ' + r.status + ')'}`);
  if (!ok) { failed = true; break; }
}

process.stdout.write('\n== required documents ==\n');
const missing = docs.filter((d) => !existsSync(join(root, d)));
if (missing.length) { failed = true; console.log('missing: ' + missing.join(', ')); } else console.log('all present');

console.log(failed ? '\nVERIFY FAILED' : '\nVERIFY PASSED');
process.exit(failed ? 1 : 0);
