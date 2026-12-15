// M12: colours and fonts live in one theme file. Every scene colour the 3D code asks for exists there,
// and no other client stylesheet or render module hard-codes a colour or a font family.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const theme = readFileSync(join(root, 'src/client/theme.css'), 'utf8');
const defined = new Set([...theme.matchAll(/--oc-([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const clientFiles = [
  ...readdirSync(join(root, 'src/client')).filter((f) => f.endsWith('.js')).map((f) => join(root, 'src/client', f)),
  ...readdirSync(join(root, 'src/client/render')).filter((f) => f.endsWith('.js')).map((f) => join(root, 'src/client/render', f)),
];

test('every themeColor() name used by the client is defined in theme.css', () => {
  for (const f of clientFiles) {
    for (const m of readFileSync(f, 'utf8').matchAll(/themeColor\('([a-z0-9-]+)'\)/g)) {
      assert.ok(defined.has(m[1]), `${f} uses --oc-${m[1]}, which theme.css does not define`);
    }
  }
  for (const t of [0, 1, 2]) assert.ok(defined.has(`team${t}`));
});

test('no hard-coded colours or font stacks outside theme.css', () => {
  const ui = readFileSync(join(root, 'src/client/ui.css'), 'utf8');
  assert.deepEqual(ui.match(/#[0-9a-f]{3,6}\b|rgba?\(/gi), null, 'ui.css uses only theme variables for colour');
  assert.ok(!/font-family:(?!\s*var\()/.test(ui), 'ui.css uses only theme font variables');
  for (const f of clientFiles) {
    if (f.endsWith('theme.js')) continue;
    assert.deepEqual(readFileSync(f, 'utf8').match(/0x[0-9a-f]{6}\b/gi), null, `${f} hard-codes a colour`);
  }
});
