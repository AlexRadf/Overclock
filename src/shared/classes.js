// The four v0.1 classes. Each has three abilities on 1-3, one ultimate on 6, and at most one mobility ability on Q.
// Talents change existing abilities only. They never add buttons. Base stats never change from gear.
// Each class also has a drive meter that it builds its own way and spends on one ability (see drive.js).

const A = (def) => def;

export const CLASSES = {
  juggernaut: {
    id: 'juggernaut', name: 'Juggernaut', role: 'Tank', hp: 1400, speed: 5.2, radius: 0.6,
    abilities: {
      '1': A({ id: 'bulwark_slam', name: 'Bulwark Slam', kind: 'single', target: 'enemy', range: 3.2, windup: 0.35, cooldown: 4, damage: 140, shove: 3.5 }),
      '2': A({ id: 'pulse_taunt', name: 'Taunt Pulse', kind: 'aoe', hits: 'enemy', radius: 6, windup: 0.5, cooldown: 9, damage: 55, stun: 0.8, taunt: true }),
      '3': A({ id: 'iron_guard', name: 'Iron Guard', kind: 'self', windup: 0, cooldown: 12, shield: 320 }),
      '6': A({ id: 'bastion', name: 'Overclock Bastion', kind: 'aoe', hits: 'enemy', radius: 9, windup: 1.2, cooldown: 90, damage: 260, stun: 1.5, shove: 2, taunt: true }),
      Q: A({ id: 'charge', name: 'Charge', kind: 'charge', dist: 9, cooldown: 10, damage: 90, shove: 4 }),
    },
    talents: [
      { id: 'heavy_plating', name: 'Heavy Plating', desc: 'Iron Guard shield +35%.', mod: { iron_guard: { mult: { shield: 1.35 } } } },
      { id: 'fragment_slam', name: 'Fragmenting Slam', desc: 'Bulwark Slam splashes 2m for half damage.', mod: { bulwark_slam: { add: { splash: 2 } } } },
      { id: 'rebar_sweep', name: 'Rebar Sweep', desc: 'Taunt Pulse radius +2m, cooldown -2s.', mod: { pulse_taunt: { add: { radius: 2, cooldown: -2 } } } },
    ],
    altTalents: [
      { id: 'ballast_charge', name: 'Ballast Charge', desc: 'Charge stuns for 0.6s on contact.', gear: 'gear_jug_mk2', mod: { charge: { add: { stun: 0.6 } } } },
    ],
  },
  medic: {
    id: 'medic', name: 'Medic', role: 'Healer', hp: 900, speed: 5.8, radius: 0.5,
    abilities: {
      '1': A({ id: 'repair_beam', name: 'Repair Beam', kind: 'single', target: 'ally', range: 20, windup: 0.3, cooldown: 2.5, heal: 140 }),
      '2': A({ id: 'nanite_cloud', name: 'Nanite Cloud', kind: 'aoe', hits: 'ally', radius: 6, windup: 0.6, cooldown: 9, heal: 85 }),
      '3': A({ id: 'shock_dart', name: 'Shock Dart', kind: 'single', target: 'enemy', range: 20, windup: 0.4, cooldown: 4, damage: 70 }),
      '6': A({ id: 'mass_triage', name: 'Mass Triage', kind: 'aoe', hits: 'ally', radius: 14, windup: 1.5, cooldown: 80, heal: 320 }),
      Q: A({ id: 'blink', name: 'Blink', kind: 'blink', dist: 8, cooldown: 6 }),
    },
    talents: [
      { id: 'overheal_shield', name: 'Overheal Shield', desc: 'Repair Beam overheal becomes a shield.', mod: { repair_beam: { add: { overhealShield: 1 } } } },
      { id: 'wide_cloud', name: 'Wide Cloud', desc: 'Nanite Cloud radius +2m.', mod: { nanite_cloud: { add: { radius: 2 } } } },
      { id: 'stunning_dart', name: 'Stunning Dart', desc: 'Shock Dart stuns for 1s.', mod: { shock_dart: { add: { stun: 1 } } } },
    ],
    altTalents: [
      { id: 'surge_dart', name: 'Surge Dart', desc: 'Shock Dart damage +20.', gear: 'gear_med_surge', mod: { shock_dart: { add: { damage: 20 } } } },
    ],
  },
  gunner: {
    id: 'gunner', name: 'Gunner', role: 'Ranged DPS', hp: 950, speed: 5.6, radius: 0.5,
    abilities: {
      '1': A({ id: 'pulse_rifle', name: 'Pulse Rifle', kind: 'single', target: 'enemy', range: 18, windup: 0.15, cooldown: 1.0, damage: 55 }),
      '2': A({ id: 'frag_grenade', name: 'Frag Grenade', kind: 'ground', hits: 'enemy', range: 16, radius: 3, windup: 0.6, cooldown: 7, damage: 110 }),
      '3': A({ id: 'overcharged_shot', name: 'Overcharged Shot', kind: 'single', target: 'enemy', range: 24, windup: 0.8, cooldown: 6, damage: 170 }),
      '6': A({ id: 'orbital_strike', name: 'Orbital Strike', kind: 'ground', hits: 'enemy', range: 22, radius: 5, windup: 2.0, cooldown: 100, damage: 340 }),
    },
    talents: [
      { id: 'hair_trigger', name: 'Hair Trigger', desc: 'Pulse Rifle cooldown -0.3s.', mod: { pulse_rifle: { add: { cooldown: -0.3 } } } },
      { id: 'frag_cluster', name: 'Frag Cluster', desc: 'Frag Grenade radius +1.5m.', mod: { frag_grenade: { add: { radius: 1.5 } } } },
      { id: 'piercing_shot', name: 'Piercing Shot', desc: 'Overcharged Shot damage +25%.', mod: { overcharged_shot: { mult: { damage: 1.25 } } } },
    ],
    altTalents: [],
  },
  breacher: {
    id: 'breacher', name: 'Breacher', role: 'Melee Assault', hp: 1100, speed: 6.2, radius: 0.6,
    abilities: {
      '1': A({ id: 'plasma_cutter', name: 'Plasma Cutter', kind: 'single', target: 'enemy', range: 3.2, windup: 0.2, cooldown: 1.5, damage: 115 }),
      '2': A({ id: 'ripper_spin', name: 'Ripper Spin', kind: 'aoe', hits: 'enemy', radius: 3.5, windup: 0.45, cooldown: 6, damage: 85, shove: 2 }),
      '3': A({ id: 'stim_strike', name: 'Stim Strike', kind: 'single', target: 'enemy', range: 3.5, windup: 0.3, cooldown: 5, damage: 95, selfHeal: 30 }),
      '6': A({ id: 'berserk', name: 'Berserk Protocol', kind: 'self', windup: 0, cooldown: 90, buff: { mult: 1.5, duration: 8 } }),
      Q: A({ id: 'assault_dash', name: 'Assault Dash', kind: 'dash', dist: 6, cooldown: 6, damage: 40, shove: 1 }),
    },
    talents: [
      { id: 'edge_renewal', name: 'Edge Renewal', desc: 'Plasma Cutter cooldown -0.5s.', mod: { plasma_cutter: { add: { cooldown: -0.5 } } } },
      { id: 'wide_ripper', name: 'Wide Ripper', desc: 'Ripper Spin radius +1m.', mod: { ripper_spin: { add: { radius: 1 } } } },
      { id: 'leech_stim', name: 'Leech Stim', desc: 'Stim Strike heals 60 instead of 30.', mod: { stim_strike: { add: { selfHeal: 30 } } } },
    ],
    altTalents: [],
  },
};

export const CLASS_IDS = Object.keys(CLASSES);

// Returns the effective ability table for a class and talent. Talent mods are applied on top of base values.
export function buildAbilities(classId, talentId) {
  const cls = CLASSES[classId];
  if (!cls) throw new Error(`unknown class ${classId}`);
  const talent = [...cls.talents, ...cls.altTalents].find((t) => t.id === talentId) || cls.talents[0];
  const out = {};
  for (const [key, base] of Object.entries(cls.abilities)) {
    const def = { ...base, key };
    const mod = talent.mod && talent.mod[base.id];
    if (mod) {
      for (const [k, v] of Object.entries(mod.add || {})) def[k] = (def[k] || 0) + v;
      for (const [k, v] of Object.entries(mod.mult || {})) if (typeof def[k] === 'number') def[k] *= v;
    }
    if (def.cooldown !== undefined) def.cooldown = Math.max(0.3, def.cooldown);
    out[key] = def;
  }
  return out;
}

export function findTalent(classId, talentId) {
  const cls = CLASSES[classId];
  return cls && [...cls.talents, ...cls.altTalents].find((t) => t.id === talentId);
}
