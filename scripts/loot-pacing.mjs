// Loot pacing report: `npm run pacing`. Runs the pacing model (scripts/pacing-model.mjs) for each activity on
// its own and for a mixed player, and writes playtest/loot-pacing.md. Fixed seeds: a rerun on the same code
// gives the same numbers.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVITIES, MIX, playMany, only, mixed } from './pacing-model.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const players = Number((process.argv.find((a) => a.startsWith('--players=')) || '').split('=')[1]) || 200;
const fmtH = (h) => (h === null ? 'not reached' : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`);
const row = (cells) => `| ${cells.join(' | ')} |`;

const lines = [];
lines.push('# Loot pacing', '');
lines.push(`Produced by \`npm run pacing\` (scripts/loot-pacing.mjs): ${players} fresh profiles per line, fixed seeds, the real reward code and loot tables. Hours are real play time, including a minute per run for the queue, loading and results. Players buy gear as soon as rank and scrip allow, then spend spare scrip on requisition crates. "Median / 90%" is when half and nine in ten players got there; "not reached" means not within 200 hours. Milestones are checked when a run ends, so a raid's first ranks show at the end of the first raid although its boss rewards arrive during it.`, '');

const results = {};
for (const id of Object.keys(ACTIVITIES)) results[id] = playMany(only(id), { players });
results.mixed = playMany(mixed(), { players });
const name = (id) => (id === 'mixed' ? '**Mixed play**' : ACTIVITIES[id].name);

lines.push('## Rates (first 10 hours)', '');
lines.push(row(['Activity', 'Run length', 'XP / hour', 'Scrip / hour', 'Drops / hour', 'New items / hour']));
lines.push(row(['---', '---:', '---:', '---:', '---:', '---:']));
for (const [id, r] of Object.entries(results)) {
  const len = id === 'mixed' ? '' : `${ACTIVITIES[id].minutes.toFixed(1)} min`;
  lines.push(row([name(id), len, Math.round(r.rate.xp), Math.round(r.rate.scrip), r.rate.drops.toFixed(1), r.rate.newItems.toFixed(1)]));
}
lines.push('', 'Scrip counts everything earned: rewards, salvage and rank payouts.', '');

lines.push('## Milestones (median / 90%)', '');
const keys = ['rank2', 'rank5', 'gear', 'rank10', 'rank30', 'common', 'rare', 'epic', 'legendary', 'collection'];
const label = { rank2: 'Rank 2', rank5: 'Rank 5', gear: 'All gear', rank10: 'Rank 10', rank30: 'Rank 30', common: 'All common', rare: 'All rare', epic: 'All epic', legendary: 'All legendary', collection: 'Full collection' };
lines.push(row(['Activity', ...keys.map((k) => label[k])]));
lines.push(row(['---', ...keys.map(() => '---:')]));
for (const [id, r] of Object.entries(results)) lines.push(row([name(id), ...keys.map((k) => `${fmtH(r.median[k])} / ${fmtH(r.p90[k])}`)]));
lines.push('', `Mixed play splits time as: ${Object.entries(MIX).map(([id, s]) => `${ACTIVITIES[id].name} ${Math.round(s * 100)}%`).join(', ')}.`, '');

const md = lines.join('\n') + '\n';
mkdirSync(join(here, '..', 'playtest'), { recursive: true });
writeFileSync(join(here, '..', 'playtest', 'loot-pacing.md'), md);
console.log(md);
