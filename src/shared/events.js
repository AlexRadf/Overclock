// Timestamped match event log. Every match and raid records one, for spectating and esports replay.
export class EventLog {
  constructor() {
    this.items = [];
    this.pending = [];
    this.seq = 0;
  }
  add(type, time, data = {}) {
    const ev = { seq: ++this.seq, t: Math.round(time * 100) / 100, type, ...data };
    this.items.push(ev);
    this.pending.push(ev);
    return ev;
  }
  // Events added since the last drain (used for per-tick broadcast).
  drain() {
    const p = this.pending;
    this.pending = [];
    return p;
  }
}
