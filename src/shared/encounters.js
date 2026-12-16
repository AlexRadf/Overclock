// Boss encounters, as data. The instance controller (instance.js) runs them.
//
// Archetypes:
//   single  - single target: hits only its threat target (the tank), with telegraphed tank busters and marks.
//   cleave  - its swing hits everyone in melee reach, plus whirls the melee must step out of.
//   adds    - summons waves of adds and is shielded (takes reduced damage) while any are alive: kill the adds.
//   phases  - multi-phase: at each health threshold it leaps to another section of its arena and adds mechanics.
//   final   - the raid's final boss: phases across three platforms joined by bridges. Each platform the raid
//             leaves collapses into the void; the second platform splits the raid in two; the last platform's
//             floor cracks under the raid.
//
// Every boss: swing { dmg, every, reach, cleave } on its threat target (the nearest living Juggernaut, else
// the nearest contractor); when nobody is in reach it fires a bolt at the target instead, so it cannot be kited.
// phaseAt: health fractions where phase 2, 3, ... begin. haste: attack-interval multiplier per phase.
// mechs: timed mechanics, each enabled from phase `from` (default 1) until phase `until` (default last):
//   buster { dmg, windup }       telegraphed heavy hit on the threat target
//   mark   { dmg, r, secs }      marks a random non-tank; the mark follows them and bursts on everyone within r
//   whirl  { dmg, r, windup }    spin centred on the boss; leave the circle
//   slam   { dmg, r }            telegraphed slam on the nearest contractor
//   spill  { dmg, r }            coolant spill under a random contractor
//   adds   { archetype, count, shield } wave of adds at the arena's add points; boss takes `shield` x damage meanwhile
// enrage: seconds after the pull when every hit does 3x damage (a soft fight timer).
// Fight lengths are tuned against bot squads (tests/encounters): dungeon bosses 1.5 to 3 minutes with four,
// raid bosses about 8 minutes with ten, the final boss about 12.

const RAID_ENRAGE = 720;

export const BOSSES = {
  // ---- Dungeon: Vault Chamber ----
  dock_warden: {
    id: 'dock_warden', name: 'Dock Warden', archetype: 'cleave', hp: 38000, enrage: 300,
    swing: { dmg: 156, every: 2.6, reach: 4.5, cleave: true },
    mechs: [{ type: 'whirl', every: 16, dmg: 260, r: 7, windup: 2.5 }, { type: 'spill', every: 12, dmg: 300, r: 3 }],
  },
  quartermaster_ilse: {
    id: 'quartermaster_ilse', name: 'Quartermaster Ilse', archetype: 'adds', hp: 36000, enrage: 300,
    swing: { dmg: 169, every: 2.6, reach: 4.5 },
    mechs: [{ type: 'adds', every: 30, archetype: 'intern', count: 3, shield: 0.25 }, { type: 'spill', every: 14, dmg: 300, r: 3 }],
  },
  foreman_vex: {
    id: 'foreman_vex', name: 'Foreman Vex', archetype: 'phases', hp: 49000, enrage: 360, phaseAt: [0.66, 0.33], haste: { 3: 0.75 }, sections: true,
    swing: { dmg: 195, every: 2.5, reach: 4.5 },
    mechs: [
      { type: 'spill', every: 10, dmg: 320, r: 3 },
      { type: 'slam', every: 9, dmg: 260, r: 4, from: 2 },
      { type: 'whirl', every: 18, dmg: 280, r: 7, windup: 2.5, from: 3 },
    ],
  },
  // ---- Dungeon: Coolant Works ----
  pump_golem: {
    id: 'pump_golem', name: 'Pump Golem', archetype: 'single', hp: 36000, enrage: 300,
    swing: { dmg: 195, every: 2.4, reach: 4.5 },
    mechs: [{ type: 'buster', every: 20, dmg: 520, windup: 2.5 }, { type: 'mark', every: 18, dmg: 320, r: 6, secs: 5 }],
  },
  brood_matron: {
    id: 'brood_matron', name: 'Brood Matron', archetype: 'adds', hp: 38000, enrage: 300,
    swing: { dmg: 156, every: 2.6, reach: 4.5 },
    mechs: [{ type: 'adds', every: 28, archetype: 'hound', count: 2, shield: 0.25 }, { type: 'spill', every: 13, dmg: 300, r: 3 }],
  },
  chief_engineer_rusk: {
    id: 'chief_engineer_rusk', name: 'Chief Engineer Rusk', archetype: 'phases', hp: 49000, enrage: 360, phaseAt: [0.66, 0.33], haste: { 3: 0.8 }, sections: true,
    swing: { dmg: 182, every: 2.5, reach: 4.5 },
    mechs: [
      { type: 'mark', every: 16, dmg: 300, r: 6, secs: 5 },
      { type: 'adds', every: 35, archetype: 'hound', count: 2, shield: 0.4, from: 2 },
      { type: 'slam', every: 9, dmg: 260, r: 4, from: 3 },
    ],
  },

  // ---- Raid: Helix Spire ----
  lobby_sentinel: {
    id: 'lobby_sentinel', name: 'Lobby Sentinel', archetype: 'single', hp: 429000, enrage: RAID_ENRAGE,
    swing: { dmg: 210, every: 2.4, reach: 4.5 },
    mechs: [{ type: 'buster', every: 24, dmg: 700, windup: 2.5 }, { type: 'mark', every: 20, dmg: 420, r: 6, secs: 5 }, { type: 'spill', every: 15, dmg: 350, r: 3 }],
  },
  compliance_officer: {
    id: 'compliance_officer', name: 'Compliance Officer Hale', archetype: 'cleave', hp: 409000, enrage: RAID_ENRAGE,
    swing: { dmg: 170, every: 2.6, reach: 5, cleave: true },
    mechs: [{ type: 'whirl', every: 18, dmg: 380, r: 8, windup: 2.5 }, { type: 'spill', every: 11, dmg: 350, r: 3 }],
  },
  recruiter_vane: {
    id: 'recruiter_vane', name: 'Recruiter Vane', archetype: 'adds', hp: 344000, enrage: RAID_ENRAGE,
    swing: { dmg: 200, every: 2.6, reach: 4.5 },
    mechs: [{ type: 'adds', every: 40, archetype: 'intern', count: 5, shield: 0.25 }, { type: 'spill', every: 14, dmg: 350, r: 3 }],
  },
  freight_master: {
    id: 'freight_master', name: 'Freight Master Okoro', archetype: 'phases', hp: 390000, enrage: RAID_ENRAGE, phaseAt: [0.66, 0.33], haste: { 3: 0.8 }, sections: true,
    swing: { dmg: 210, every: 2.5, reach: 4.5 },
    mechs: [
      { type: 'slam', every: 10, dmg: 380, r: 4 },
      { type: 'spill', every: 11, dmg: 350, r: 3, from: 2 },
      { type: 'whirl', every: 20, dmg: 380, r: 8, windup: 2.5, from: 3 },
    ],
  },
  auditor_prime: {
    id: 'auditor_prime', name: 'Auditor Prime', archetype: 'single', hp: 392000, enrage: RAID_ENRAGE, phaseAt: [0.5],
    swing: { dmg: 220, every: 2.4, reach: 4.5 },
    mechs: [
      { type: 'buster', every: 20, dmg: 750, windup: 2.5 },
      { type: 'mark', every: 18, dmg: 420, r: 6, secs: 5 },
      { type: 'mark', every: 18, dmg: 420, r: 6, secs: 5, from: 2 },
    ],
  },
  liquidator: {
    id: 'liquidator', name: 'The Liquidator', archetype: 'cleave', hp: 339000, enrage: RAID_ENRAGE,
    swing: { dmg: 180, every: 2.5, reach: 5, cleave: true },
    mechs: [{ type: 'whirl', every: 20, dmg: 400, r: 8, windup: 2.5 }, { type: 'slam', every: 9, dmg: 380, r: 4 }, { type: 'spill', every: 13, dmg: 350, r: 3 }],
  },
  synergy_collective: {
    id: 'synergy_collective', name: 'The Synergy Collective', archetype: 'adds', hp: 320000, enrage: RAID_ENRAGE,
    swing: { dmg: 200, every: 2.6, reach: 4.5 },
    mechs: [
      { type: 'adds', every: 45, archetype: 'hound', count: 3, shield: 0.25 },
      { type: 'adds', every: 45, archetype: 'intern', count: 3, shield: 0.25, offset: 22 },
      { type: 'mark', every: 22, dmg: 400, r: 6, secs: 5 },
    ],
  },
  coo_voss: {
    id: 'coo_voss', name: 'COO Mara Voss', archetype: 'phases', hp: 370000, enrage: RAID_ENRAGE, phaseAt: [0.66, 0.33], haste: { 3: 0.8 }, sections: true,
    swing: { dmg: 220, every: 2.5, reach: 4.5 },
    mechs: [
      { type: 'buster', every: 22, dmg: 700, windup: 2.5 },
      { type: 'mark', every: 20, dmg: 420, r: 6, secs: 5, from: 2 },
      { type: 'adds', every: 40, archetype: 'intern', count: 4, shield: 0.4, from: 3 },
      { type: 'spill', every: 12, dmg: 350, r: 3, from: 3 },
    ],
  },
  chairman: {
    id: 'chairman', name: 'The Chairman', archetype: 'final', hp: 494000, enrage: 1080, phaseAt: [0.7, 0.4], haste: { 3: 0.8 }, radius: 2,
    swing: { dmg: 230, every: 2.5, reach: 5 },
    mechs: [
      { type: 'buster', every: 24, dmg: 750, windup: 2.5 },
      { type: 'spill', every: 12, dmg: 350, r: 3 },
      { type: 'adds', every: 50, archetype: 'intern', count: 4, shield: 0.4, until: 1 },
      { type: 'mark', every: 20, dmg: 420, r: 6, secs: 5, from: 2 },
      { type: 'whirl', every: 22, dmg: 420, r: 8, windup: 2.5, from: 3 },
    ],
    final: {
      // Leaving a platform: it shakes for `warn` seconds, then falls into the void (lethal).
      collapse: { warn: 8, voidDps: 4000 },
      // On platform 2 the Chairman goes untouchable and raises two Board Proxies at the two ends of the platform.
      // The raid splits in half, one group per proxy; both proxies must fall within `window` seconds of each
      // other or the fallen one stands back up at half health. Then the Chairman is exposed for a while.
      split: { at: 0.55, archetype: 'proxy', window: 12, exposed: 20, exposedMult: 1.5 },
      // Platform 3's floor breaks under the raid: cracks open where contractors stand.
      cracks: { every: 9, count: 2, r: 3.5, warn: 3, secs: 18, dps: 300 },
    },
  },
};

export const ARCHETYPE_LABEL = { single: 'Single target', cleave: 'Cleave', adds: 'Add focus', phases: 'Multi-phase', final: 'Final boss' };
