// Class drive: each class has one meter (0-100) that it builds its own way. The meter gives a passive while it
// is full, and one signature ability spends it for a stronger version. This is what makes the four classes
// play differently:
//   Juggernaut  Resolve  builds as it takes hits and lands Slam or Charge; cuts damage taken by up to 15%;
//                        Iron Guard at 50+ spends it for a shield up to twice as strong.
//   Medic       Nanites  builds from healing and Shock Dart hits; at 100 the next Repair Beam or Nanite Cloud
//                        heals 60% more and shields for 40% of the heal. Triage (always): heals +40% on allies
//                        under 35% health.
//   Gunner      Focus    builds from hits landed while planted (not moving), drains while moving; up to +20%
//                        damage; Overcharged Shot at 60+ spends it for a guaranteed critical hit.
//   Breacher    Fury     builds from melee hits, fades out of combat; up to +20% damage; Stim Strike at 50+
//                        spends it to hit and heal harder. Berserk Protocol fills it.
// Pure rules on entity fields (drive, driveIdle, planted); the world calls these hooks.

export const DRIVE_MAX = 100;

export const DRIVES = {
  juggernaut: {
    id: 'resolve', name: 'Resolve', spend: ['3'], min: 50,
    desc: 'Builds as you take hits and land Bulwark Slam or Charge. Cuts the damage you take by up to 15%. Iron Guard at 50+ Resolve spends it for a shield up to twice as strong.',
  },
  medic: {
    id: 'nanites', name: 'Nanites', spend: ['1', '2'], min: 100,
    desc: 'Builds from healing and Shock Dart hits. At 100 the next Repair Beam or Nanite Cloud heals 60% more and shields. Triage: heals are 40% stronger on allies under 35% health.',
  },
  gunner: {
    id: 'focus', name: 'Focus', spend: ['3'], min: 60,
    desc: 'Builds from hits landed while standing still and drains while you move. Up to +20% damage. Overcharged Shot at 60+ Focus spends it for a guaranteed critical hit.',
  },
  breacher: {
    id: 'fury', name: 'Fury', spend: ['3'], min: 50,
    desc: 'Builds from melee hits and fades out of combat. Up to +20% damage. Stim Strike at 50+ Fury spends it to hit and heal harder. Berserk Protocol fills it.',
  },
};

const RULES = {
  resolvePerDamage: 1 / 8, resolveOnHit: 12, resolveCut: 0.15,
  nanitesPerHeal: 1 / 6, nanitesOnDart: 15, overHeal: 0.6, overShield: 0.4, triageBelow: 0.35, triage: 0.4,
  focusOnHit: 10, focusDrain: 30, plantedAfter: 0.4, focusBonus: 0.2,
  furyOnHit: 8, furyBonus: 0.2,
  idleAfter: 4, idleDecay: 8, // out of combat this long, the meter fades this much per second (not Nanites)
};
export const DRIVE_RULES = RULES;

const isClassed = (e) => !!(e && e.classId && DRIVES[e.classId]);
const add = (e, n) => { e.drive = Math.max(0, Math.min(DRIVE_MAX, (e.drive || 0) + n)); };
const MELEE_HITS = new Set(['plasma_cutter', 'ripper_spin', 'stim_strike', 'assault_dash']);

export function driveOf(e) { return isClassed(e) ? DRIVES[e.classId] : null; }

// Whether the ability on key is the empowered version right now.
export function empowered(e, key) {
  const d = driveOf(e);
  return !!d && d.spend.includes(key) && (e.drive || 0) >= d.min;
}

// Damage multiplier for what src deals.
export function outgoingMult(src) {
  if (!isClassed(src)) return 1;
  const k = (src.drive || 0) / DRIVE_MAX;
  if (src.classId === 'gunner') return 1 + RULES.focusBonus * k;
  if (src.classId === 'breacher') return 1 + RULES.furyBonus * k;
  return 1;
}

// Damage multiplier for what t takes.
export function incomingMult(t) {
  if (!isClassed(t) || t.classId !== 'juggernaut') return 1;
  return 1 - RULES.resolveCut * (t.drive || 0) / DRIVE_MAX;
}

// Heal multiplier: Triage on badly hurt allies.
export function healMult(src, t) {
  if (!isClassed(src) || src.classId !== 'medic' || !t || !t.maxHp) return 1;
  return t.hp / t.maxHp < RULES.triageBelow ? 1 + RULES.triage : 1;
}

// Hooks after a blow or heal lands. amount is before shields (what was swung), so a tank on a big shield still
// builds Resolve.
export function onDealt(src, t, amount, def) {
  if (!isClassed(src) || amount <= 0) return;
  src.driveIdle = 0;
  const id = def && def.id;
  if (src.classId === 'juggernaut' && (id === 'bulwark_slam' || id === 'charge')) add(src, RULES.resolveOnHit);
  else if (src.classId === 'medic' && id === 'shock_dart') add(src, RULES.nanitesOnDart);
  else if (src.classId === 'gunner' && (src.planted || 0) >= RULES.plantedAfter) add(src, RULES.focusOnHit);
  else if (src.classId === 'breacher' && MELEE_HITS.has(id)) add(src, RULES.furyOnHit);
}

export function onTaken(t, amount) {
  if (!isClassed(t) || amount <= 0) return;
  t.driveIdle = 0;
  if (t.classId === 'juggernaut') add(t, amount * RULES.resolvePerDamage);
}

export function onHealed(src, used) {
  if (!isClassed(src) || src.classId !== 'medic' || used <= 0) return;
  add(src, used * RULES.nanitesPerHeal);
}

// Called when an ability resolves. Returns what the empowered version changes, and spends the meter, or null.
//   { k: fraction of the meter spent (0-1), dmg, heal, shield (multipliers), healShield (fraction), crit }
export function spend(e, key, def) {
  if (!empowered(e, key)) return null;
  const k = (e.drive || 0) / DRIVE_MAX;
  e.drive = 0;
  if (e.classId === 'juggernaut') return { k, shield: 1 + k };
  if (e.classId === 'medic') return { k, heal: 1 + RULES.overHeal, healShield: RULES.overShield };
  if (e.classId === 'gunner') return { k, dmg: 1.5, crit: true };
  if (e.classId === 'breacher') return { k, dmg: 1 + k, heal: 1 + 2 * k };
  return null;
}

// Per tick: whether the entity is planted (Focus), the idle fade, and Focus draining while moving.
export function stepDrive(e, moved, dt) {
  if (!isClassed(e)) return;
  e.planted = moved ? 0 : (e.planted || 0) + dt;
  e.driveIdle = (e.driveIdle || 0) + dt;
  if (e.classId === 'gunner' && moved) add(e, -RULES.focusDrain * dt);
  if (e.classId !== 'medic' && e.driveIdle > RULES.idleAfter) add(e, -RULES.idleDecay * dt);
}

// Berserk Protocol fills Fury.
export function onSelfBuff(e, def) {
  if (isClassed(e) && e.classId === 'breacher' && def.id === 'berserk') e.drive = DRIVE_MAX;
}
