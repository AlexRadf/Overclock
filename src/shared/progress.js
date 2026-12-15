// One line on where a squad is in a dungeon or raid, shared by the spectate list, the broadcast HUD and the
// live observer. p is an InstanceRun.describe() (or the registry's copy of it).
import { ARCHETYPE_LABEL } from './encounters.js';

export const fmtTime = (s) => {
  if (s === null || s === undefined || Number.isNaN(s)) return '--:--';
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export function progressText(p) {
  if (!p) return '';
  const where = `boss ${p.bossNumber}/${p.totalBosses}`;
  if (p.cleared) return `${p.team}: cleared ${p.instanceName || ''} in ${fmtTime(p.clearTime ?? p.raidTime)}${p.wipes ? ` · ${p.wipes} wipes` : ''}`;
  if (!p.engaged) {
    const what = p.stage && p.stage !== 'boss' ? `clearing ${p.stage} (${p.trashLeft} left)` : 'moving up';
    return `${p.team}: ${what} · next ${where}: ${p.boss}${p.wipes ? ` · wipes ${p.wipes}` : ''}`;
  }
  const bits = [`${p.team}: ${where} ${p.boss}`, ARCHETYPE_LABEL[p.archetype] || p.archetype, `phase ${p.phase}`];
  if (p.section) bits.push(p.section);
  bits.push(`${Math.round((p.hpFraction || 0) * 100)}%`);
  bits.push(fmtTime(p.fightTime));
  if (p.adds) bits.push(`${p.adds} adds`);
  if (p.split) bits.push(`split ${p.split.map((s) => `${s.side} ${s.alive ? `${Math.round(s.hp * 100)}%` : 'down'}`).join(' / ')}`);
  if (p.enraged) bits.push('ENRAGED');
  bits.push(`alive ${p.alive}/${p.members}`);
  if (p.wipes) bits.push(`wipes ${p.wipes}`);
  return bits.join(' · ');
}
