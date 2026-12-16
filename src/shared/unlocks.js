// Gear unlocks. Gear adds an alternative talent option or a weapon variant. It never changes base stats.
import { CLASSES, findTalent } from './classes.js';

// Each gear item grants one gameplay option (an alternative talent or a weapon variant) and one cosmetic.
export const GEAR = {
  gear_jug_mk2: { id: 'gear_jug_mk2', name: 'Plating Mk II schematic', classId: 'juggernaut', grants: { talent: 'ballast_charge', cosmetic: 'crest_fin' } },
  gear_med_surge: { id: 'gear_med_surge', name: 'Surge Dart module', classId: 'medic', grants: { talent: 'surge_dart', cosmetic: 'trim_triage' } },
  gear_gun_prism: { id: 'gear_gun_prism', name: 'Prism barrel', classId: 'gunner', grants: { variant: 'prism', cosmetic: 'trim_prism' } },
  gear_brc_saw: { id: 'gear_brc_saw', name: 'Sawblade grip', classId: 'breacher', grants: { variant: 'sawblade', cosmetic: 'crest_antenna' } },
};

// Weapon variants change only the weapon's look. They never change an ability value. Gear variants belong to
// one class; loot variants (loot: true) drop from bosses and fit any class.
export const VARIANTS = {
  standard: { id: 'standard', name: 'Standard', color: '#9fb4c7' },
  prism: { id: 'prism', name: 'Prism barrel', color: '#c79bff', rarity: 'rare' },
  sawblade: { id: 'sawblade', name: 'Sawblade grip', color: '#ffd166', rarity: 'rare' },
  ion: { id: 'ion', name: 'Ion coil finish', color: '#5ce1ff', rarity: 'rare', loot: true },
  cryo: { id: 'cryo', name: 'Cryo shell finish', color: '#bff4ff', rarity: 'epic', loot: true },
  gilded: { id: 'gilded', name: 'Gilded finish', color: '#ffcc33', rarity: 'legendary', loot: true },
};

// Cosmetic slots are account-wide and purely visual. Each slot has a free default.
export const COSMETIC_SLOTS = {
  trim: { id: 'trim', name: 'Armour trim', default: 'trim_none' },
  crest: { id: 'crest', name: 'Helmet crest', default: 'crest_none' },
};

export const COSMETICS = {
  trim_none: { id: 'trim_none', slot: 'trim', name: 'Corporate grey', color: '#5b6773' },
  trim_triage: { id: 'trim_triage', slot: 'trim', name: 'Triage white', color: '#f2f5f7' },
  trim_prism: { id: 'trim_prism', slot: 'trim', name: 'Prism violet', color: '#b56cff' },
  crest_none: { id: 'crest_none', slot: 'crest', name: 'No crest', shape: 'none' },
  crest_fin: { id: 'crest_fin', slot: 'crest', name: 'Plating fin', shape: 'fin', color: '#ffb35c' },
  crest_antenna: { id: 'crest_antenna', slot: 'crest', name: 'Breach antenna', shape: 'antenna', color: '#ff5c7a' },
  // Loot: drops from bosses, crates and contracts (see progression.js), or rank rewards.
  trim_dockside: { id: 'trim_dockside', slot: 'trim', name: 'Dockside orange', color: '#ff8a3d', rarity: 'common' },
  trim_vault_steel: { id: 'trim_vault_steel', slot: 'trim', name: 'Vault steel', color: '#a9b8c6', rarity: 'rare' },
  trim_coolant: { id: 'trim_coolant', slot: 'trim', name: 'Coolant teal', color: '#2fd6c3', rarity: 'common' },
  trim_hazard: { id: 'trim_hazard', slot: 'trim', name: 'Hazard yellow', color: '#ffd23f', rarity: 'rare' },
  trim_arena_red: { id: 'trim_arena_red', slot: 'trim', name: 'Arena red', color: '#e8443a', rarity: 'common' },
  trim_arena_blue: { id: 'trim_arena_blue', slot: 'trim', name: 'Arena blue', color: '#3a8be8', rarity: 'common' },
  trim_moss: { id: 'trim_moss', slot: 'trim', name: 'Sump moss', color: '#7fa34a', rarity: 'common' },
  trim_boardroom: { id: 'trim_boardroom', slot: 'trim', name: 'Boardroom navy', color: '#24345c', rarity: 'epic' },
  trim_veteran: { id: 'trim_veteran', slot: 'trim', name: 'Veteran bronze', color: '#b07a45', rarity: 'rare' },
  trim_gilt: { id: 'trim_gilt', slot: 'trim', name: "Chairman's gilt", color: '#f5c542', rarity: 'legendary' },
  crest_horns: { id: 'crest_horns', slot: 'crest', name: 'Hostile horns', shape: 'horns', color: '#e8e0d0', rarity: 'rare' },
  crest_halo: { id: 'crest_halo', slot: 'crest', name: 'Compliance halo', shape: 'halo', color: '#9ff0ff', rarity: 'epic' },
  crest_mohawk: { id: 'crest_mohawk', slot: 'crest', name: 'Breakroom mohawk', shape: 'mohawk', color: '#ff4fa3', rarity: 'rare' },
  crest_crown: { id: 'crest_crown', slot: 'crest', name: 'Boardroom crown', shape: 'crown', color: '#ffcc33', rarity: 'legendary' },
};

export function availableTalents(classId, unlocked = []) {
  const cls = CLASSES[classId];
  const alt = cls.altTalents.filter((t) => unlocked.includes(t.gear));
  return [...cls.talents, ...alt];
}

// `unlocked` holds gear ids and owned loot ids (cosmetics and loot variants) alike.
export function availableVariants(classId, unlocked = []) {
  const granted = Object.values(GEAR)
    .filter((g) => g.classId === classId && g.grants.variant && unlocked.includes(g.id))
    .map((g) => g.grants.variant);
  const loot = Object.values(VARIANTS).filter((v) => v.loot && unlocked.includes(v.id)).map((v) => v.id);
  return ['standard', ...granted, ...loot];
}

export function availableCosmetics(slot, unlocked = []) {
  const granted = Object.values(GEAR)
    .filter((g) => g.grants.cosmetic && unlocked.includes(g.id) && COSMETICS[g.grants.cosmetic].slot === slot)
    .map((g) => g.grants.cosmetic);
  const loot = Object.values(COSMETICS).filter((c) => c.slot === slot && c.rarity && unlocked.includes(c.id)).map((c) => c.id);
  return [...new Set([COSMETIC_SLOTS[slot].default, ...granted, ...loot])];
}

// Validates saved cosmetics against what is unlocked. Unknown or locked choices fall back to the default.
export function resolveCosmetics(profile) {
  const unlocked = (profile && profile.unlocked) || [];
  const saved = (profile && profile.cosmetics) || {};
  const out = {};
  for (const slot of Object.keys(COSMETIC_SLOTS)) {
    out[slot] = availableCosmetics(slot, unlocked).includes(saved[slot]) ? saved[slot] : COSMETIC_SLOTS[slot].default;
  }
  return out;
}

// Resolves a player's saved choices against what they have unlocked. Falls back to defaults.
export function resolveLoadout(profile, classId) {
  const unlocked = (profile && profile.unlocked) || [];
  const saved = (profile && profile.loadouts && profile.loadouts[classId]) || {};
  const talents = availableTalents(classId, unlocked);
  const variants = availableVariants(classId, unlocked);
  const talent = talents.some((t) => t.id === saved.talent) ? saved.talent : talents[0].id;
  const variant = variants.includes(saved.variant) ? saved.variant : 'standard';
  return { classId, talent, variant, cosmetics: resolveCosmetics(profile) };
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
