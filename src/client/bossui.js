// Boss readability: pure helpers that turn snapshot telegraphs and the boss entity into what the player needs
// to read at a glance. What a telegraph is called and what to do about it, whether the player is standing in
// one, personal callouts (marked, tank buster) and the data for the boss frame. No DOM or Three.js here, so
// the tests can run it.
import { BOSSES } from '../shared/encounters.js';

export const HINT_TEXT = { out: 'Get out', spread: 'Spread', tank: 'Tank' };

// The label floated over a named telegraph, e.g. "WHIRL · GET OUT".
export function telegraphLabel(t) {
  if (!t || !t.n) return '';
  const h = HINT_TEXT[t.h];
  return h ? `${t.n} · ${h}` : t.n;
}

const inside = (me, t, pad = 0) => Math.hypot(me.x - t.x, me.z - t.z) <= t.r + (me.rd || 0.5) + pad;

// What a telegraph means for the player standing at me. null when it does not concern them.
//   { kind: 'marked',  text, rem }  the mark follows me: move away from the squad
//   { kind: 'buster',  text, rem }  the tank buster lands on me: use a defensive
//   { kind: 'out',     text, rem }  I am standing in something hostile that will hurt me
// A friendly cast is never danger. Another player's tank buster only hits them, so it is not danger either.
export function dangerFor(me, t) {
  if (!me || !t || !me.a) return null;
  const rem = Math.max(0, t.rem);
  if (t.f === me.id) {
    if (t.h === 'spread' || t.kind === 'mark') return { kind: 'marked', text: 'You are marked! Move away from your squad', rem };
    if (t.h === 'tank' || t.kind === 'buster') return { kind: 'buster', text: 'Tank Buster on you: use a defensive', rem };
  }
  if (t.kind === 'cast' && t.team === me.tm) return null;
  if (t.h === 'tank' || t.kind === 'buster') return null;
  if (!inside(me, t)) return null;
  if (t.h === 'spread' || t.kind === 'mark') return { kind: 'out', text: 'Away from the marked player!', rem };
  return { kind: 'out', text: t.n ? `${t.n}: get out!` : 'Get out!', rem };
}

// The most urgent danger across all telegraphs: personal callouts first, then the one landing soonest.
const RANK = { marked: 0, buster: 1, out: 2 };
export function worstDanger(me, tels) {
  let best = null;
  for (const t of tels || []) {
    const d = dangerFor(me, t);
    if (!d) continue;
    if (!best || RANK[d.kind] < RANK[best.kind] || (RANK[d.kind] === RANK[best.kind] && d.rem < best.rem)) best = d;
  }
  return best;
}

// A floor zone under the player: a platform about to collapse, or a void that hurts.
export function zoneDanger(me, zones) {
  if (!me || !me.a) return null;
  for (const z of zones || []) {
    if (me.x < z.x0 || me.x > z.x1 || me.z < z.z0 || me.z > z.z1) continue;
    if (z.s === 'void') return { kind: 'out', text: 'Off the broken floor!', rem: 0 };
    return { kind: 'out', text: `${z.l || 'This floor'} is collapsing: move!`, rem: Math.max(0, z.rem) };
  }
  return null;
}

// The boss state as words: shielded by adds, untouchable, exposed, or nothing special.
export function bossState(dt) {
  if (dt === undefined || dt === 1) return null;
  if (dt <= 0) return { key: 'immune', text: 'Untouchable' };
  if (dt < 1) return { key: 'shielded', text: `Shielded: kill the adds (takes ${Math.round(dt * 100)}%)` };
  return { key: 'exposed', text: `Exposed: takes ${Math.round(dt * 100)}% damage` };
}

// Everything the boss frame shows. boss is a snapshot entity (k 'boss'); tels the snapshot telegraphs; ents all
// entities (for counting adds).
export function bossFrame(boss, tels, ents = []) {
  if (!boss) return null;
  const def = BOSSES[boss.b] || null;
  const phaseAt = (def && def.phaseAt) || [];
  const cast = (tels || []).filter((t) => t.o === boss.id && t.n).sort((a, b) => a.rem - b.rem)[0] || null;
  const adds = ents.filter((e) => e.ad && e.a).length;
  return {
    id: boss.id,
    name: boss.n,
    hp: Math.max(0, boss.hp / Math.max(1, boss.mhp)),
    phase: boss.ph || 1,
    phases: phaseAt.length + 1,
    ticks: phaseAt.slice(),
    state: bossState(boss.dt),
    adds,
    enraged: !!boss.en,
    cast: cast ? { name: cast.n, hint: HINT_TEXT[cast.h] || '', frac: Math.min(1, 1 - Math.max(0, cast.rem) / Math.max(0.001, cast.total)), rem: Math.max(0, cast.rem) } : null,
  };
}

// The boss to show: the one the squad is fighting (alive, not sealed) nearest the player.
export function pickBoss(ents, me) {
  let best = null, bd = Infinity;
  for (const e of ents) {
    if (e.k !== 'boss' || !e.a || e.sl) continue;
    const d = me ? Math.hypot(e.x - me.x, e.z - me.z) : 0;
    if (d < bd && d < 70) { best = e; bd = d; }
  }
  return best;
}
