// Per-boss team leaderboard (clear times). Kept in memory on the server; the spectator leaderboard view reads it.
import { round2 } from './geometry.js';

export class Leaderboard {
  constructor() { this.entries = new Map(); }

  // Records a time for a team. Keeps only each team's best time per key.
  record({ key, team, members = [], time }) {
    if (!this.entries.has(key)) this.entries.set(key, []);
    const list = this.entries.get(key);
    const existing = list.find((e) => e.team === team);
    const entry = { team, members: [...members], time: round2(time), at: Date.now() };
    if (existing) {
      if (entry.time < existing.time) Object.assign(existing, entry);
    } else {
      list.push(entry);
    }
    list.sort((a, b) => a.time - b.time);
    if (list.length > 20) list.length = 20;
    return list.findIndex((e) => e.team === team);
  }

  top(key, n = 5) { return (this.entries.get(key) || []).slice(0, n); }
  keys() { return [...this.entries.keys()]; }
}
