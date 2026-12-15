// npm run verify: build, unit and integration tests, headless smoke test, and the required documents.
// Exits 0 only when every step passes.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const steps = [
  { name: 'build', cmd: ['npx', ['vite', 'build']] },
  { name: 'unit and integration tests', cmd: ['node', ['--test', '--test-concurrency=1', 'tests/*.test.mjs']] },
  { name: 'headless smoke test', cmd: ['node', ['scripts/smoke.mjs']] },
];
const docs = ['README.md', 'DESIGN.md', 'ARCHITECTURE.md', 'ASSETS.md', 'CHANGELOG.md', 'DONE.md', 'DECISIONS.md', 'BLOCKERS.md', 'IDEAS.md', 'AUDIT.md', 'version.json', 'assets/manifest.json'];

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

// Definition of done: AUDIT.md has no FAIL entries.
process.stdout.write('\n== audit ==\n');
if (existsSync(join(root, 'AUDIT.md'))) {
  const fails = readFileSync(join(root, 'AUDIT.md'), 'utf8').split('\n').filter((l) => /\|\s*FAIL\s*\|/.test(l));
  if (fails.length) { failed = true; console.log(`AUDIT.md has ${fails.length} FAIL entries:\n` + fails.join('\n')); } else console.log('no FAIL entries');
}

console.log(failed ? '\nVERIFY FAILED' : '\nVERIFY PASSED');
process.exit(failed ? 1 : 0);
