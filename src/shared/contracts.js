// Open-world zone contracts: the quest tracker for Sump Yard. Contractors in the zone share one
// repeatable contract per monster spawn. Kills by players count; when every contract is met the
// cycle completes, is logged, and a new cycle starts.
import { MOBS } from './archetypes.js';

export const ZONE_CONTRACTS = [
  { id: 'cull_strider', archetype: 'strider', goal: 3 },
  { id: 'cull_grunt', archetype: 'grunt', goal: 4 },
];

export class ZoneContracts {
  constructor({ zoneName = 'Sump Yard', contracts = ZONE_CONTRACTS } = {}) {
    this.zoneName = zoneName;
    this.contracts = contracts.map((c) => ({ ...c, name: `Cull ${MOBS[c.archetype].name}s`, done: 0 }));
    this.cycles = 0;
  }

  onKill(w, src, v) {
    if (v.kind !== 'mob' || !src || src.kind !== 'player') return;
    const c = this.contracts.find((k) => k.archetype === v.archetype);
    if (!c || c.done >= c.goal) return;
    c.done++;
    w.log.add('contract_progress', w.time, { contract: c.id, done: c.done, goal: c.goal, by: src.id });
    if (this.contracts.every((k) => k.done >= k.goal)) {
      this.cycles++;
      w.log.add('contract_complete', w.time, { zone: this.zoneName, cycle: this.cycles });
      for (const k of this.contracts) k.done = 0;
    }
  }

  objectiveFor() { return null; }

  describe() {
    return { kind: 'zone', zone: this.zoneName, cycles: this.cycles, contracts: this.contracts.map((c) => ({ id: c.id, name: c.name, done: c.done, goal: c.goal })) };
  }
}
