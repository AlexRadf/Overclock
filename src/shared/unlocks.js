// Gear unlocks. Gear adds an alternative talent option or a weapon variant. It never changes base stats.
import { CLASSES, findTalent } from './classes.js';

export const GEAR = {
  gear_jug_mk2: { id: 'gear_jug_mk2', name: 'Plating Mk II schematic', classId: 'juggernaut', grants: { talent: 'ballast_charge' } },
  gear_med_surge: { id: 'gear_med_surge', name: 'Surge Dart module', classId: 'medic', grants: { talent: 'surge_dart' } },
  gear_gun_prism: { id: 'gear_gun_prism', name: 'Prism barrel', classId: 'gunner', grants: { variant: 'prism' } },
  gear_brc_saw: { id: 'gear_brc_saw', name: 'Sawblade grip', classId: 'breacher', grants: { variant: 'sawblade' } },
};

export const VARIANTS = {
  standard: { id: 'standard', name: 'Standard', color: '#9fb4c7' },
  prism: { id: 'prism', name: 'Prism barrel', color: '#c79bff' },
  sawblade: { id: 'sawblade', name: 'Sawblade grip', color: '#ffd166' },
};

export function availableTalents(classId, unlocked = []) {
  const cls = CLASSES[classId];
  const alt = cls.altTalents.filter((t) => unlocked.includes(t.gear));
  return [...cls.talents, ...alt];
}

export function availableVariants(classId, unlocked = []) {
  const granted = Object.values(GEAR)
    .filter((g) => g.classId === classId && g.grants.variant && unlocked.includes(g.id))
    .map((g) => g.grants.variant);
  return ['standard', ...granted];
}

// Resolves a player's saved choices against what they have unlocked. Falls back to defaults.
export function resolveLoadout(profile, classId) {
  const unlocked = (profile && profile.unlocked) || [];
  const saved = (profile && profile.loadouts && profile.loadouts[classId]) || {};
  const talents = availableTalents(classId, unlocked);
  const variants = availableVariants(classId, unlocked);
  const talent = talents.some((t) => t.id === saved.talent) ? saved.talent : talents[0].id;
  const variant = variants.includes(saved.variant) ? saved.variant : 'standard';
  return { classId, talent, variant };
}

export function unlockGear(profile, gearId) {
  const g = GEAR[gearId];
  if (!g) throw new Error(`unknown gear ${gearId}`);
  const unlocked = [...new Set([...(profile.unlocked || []), gearId])];
  return { ...profile, unlocked };
}

export function talentExists(classId, talentId) {
  return !!findTalent(classId, talentId);
}
