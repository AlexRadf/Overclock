// Bot runs for spectators. A showcase keeps one bot-only dungeon run and one bot-only race going at all times,
// starting the next as soon as the last one ends, so there is always a group to watch. The API can also
// start a bot run on demand (capped, so it cannot flood the server).
import { matchMaker } from '@colyseus/core';
import { rooms, roomEvents } from './registry.js';

export const MAX_BOT_RUNS = 8;
const SQUAD_NAMES = ['Night Shift', 'Overtime', 'Audit Team', 'Severance', 'Quarterly', 'Synergy', 'Downsizers', 'Middle Mgmt'];

let counter = 0;
const nameFor = () => `${SQUAD_NAMES[counter++ % SQUAD_NAMES.length]} Bots`;

export function botRunCount() {
  let n = 0;
  for (const r of rooms.values()) if (r.botOnly && !r.ended) n++;
  return n;
}

// Starts a bot-only dungeon ('raid') or race ('race'). Returns the new room id.
// stepsPerTick only takes effect on a fast-forward (test) server.
export async function startBotRun(kind, { showcase = null, stepsPerTick } = {}) {
  if (kind !== 'raid' && kind !== 'race') throw new Error('kind must be raid or race');
  if (botRunCount() >= MAX_BOT_RUNS) throw new Error('too many bot runs');
  const options = kind === 'raid'
    ? { botOnly: true, showcase, teamName: nameFor() }
    : { botOnly: true, showcase, teamName: nameFor(), rivalName: nameFor() };
  if (stepsPerTick) options.stepsPerTick = stepsPerTick;
  const room = await matchMaker.createRoom(kind, options);
  return room.roomId;
}

export class Showcase {
  constructor({ kinds = ['raid', 'race'], gapMs = 3000 } = {}) {
    this.kinds = kinds;
    this.gapMs = gapMs;
    this.timers = new Set();
    this.stopped = false;
    this.onDisposed = (room) => {
      if (this.stopped || !room.showcase || !this.kinds.includes(room.kind)) return;
      this.later(room.kind);
    };
  }

  start() {
    roomEvents.on('disposed', this.onDisposed);
    for (const kind of this.kinds) this.launch(kind);
    return this;
  }

  later(kind) {
    const t = setTimeout(() => { this.timers.delete(t); this.launch(kind); }, this.gapMs);
    this.timers.add(t);
  }

  async launch(kind) {
    if (this.stopped) return;
    try {
      await startBotRun(kind, { showcase: kind });
    } catch (err) {
      this.later(kind);
    }
  }

  stop() {
    this.stopped = true;
    roomEvents.off('disposed', this.onDisposed);
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }
}
