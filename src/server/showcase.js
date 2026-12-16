// Bot runs for spectators. A showcase keeps a bot-only dungeon run (alternating dungeons), a bot dungeon race,
// a bot raid (about 80 minutes for nine bosses), a bot PvP match (rotating through the four modes) and a
// bot-populated open world going at all times, starting the next as soon as
// one ends, so there is always something to watch. The API can also start a bot run on demand (capped, so
// it cannot flood the server).
import { matchMaker } from '@colyseus/core';
import { rooms, roomEvents } from './registry.js';
import { DUNGEON_IDS } from '../shared/instances.js';

export const MAX_BOT_RUNS = 12;
const SQUAD_NAMES = ['Night Shift', 'Overtime', 'Audit Team', 'Severance', 'Quarterly', 'Synergy', 'Downsizers', 'Middle Mgmt'];

let counter = 0;
const nameFor = () => `${SQUAD_NAMES[counter++ % SQUAD_NAMES.length]} Bots`;

export function botRunCount() {
  let n = 0;
  for (const r of rooms.values()) if (r.botOnly && !r.ended) n++;
  return n;
}

export const BOT_RUN_KINDS = ['dungeon', 'race', 'raid', 'pvp', 'world'];
const PVP_ROTATION = ['tdm', 'koth', 'ctf', 'conquest', 'assault', 'arena'];
let pvpTurn = 0;
let dungeonTurn = 0;

// Starts a bot-only dungeon ('dungeon', optional instance), race ('race', optional instance), raid ('raid'),
// PvP match ('pvp', optional mode) or open world ('world'). Returns the new room id. stepsPerTick only takes
// effect on a fast-forward (test) server.
export async function startBotRun(kind, { showcase = null, stepsPerTick, mode, instance } = {}) {
  if (!BOT_RUN_KINDS.includes(kind)) throw new Error(`kind must be one of ${BOT_RUN_KINDS.join(', ')}`);
  if (botRunCount() >= MAX_BOT_RUNS) throw new Error('too many bot runs');
  let options;
  const dungeon = DUNGEON_IDS.includes(instance) ? instance : DUNGEON_IDS[dungeonTurn++ % DUNGEON_IDS.length];
  if (kind === 'dungeon') options = { botOnly: true, showcase, teamName: nameFor(), instance: dungeon };
  else if (kind === 'race') options = { botOnly: true, showcase, teamName: nameFor(), rivalName: nameFor(), instance: dungeon };
  else if (kind === 'raid') options = { botOnly: true, showcase, teamName: nameFor().replace('Bots', 'Raid Bots') };
  else if (kind === 'pvp') options = { botOnly: true, showcase, mode: PVP_ROTATION.includes(mode) ? mode : PVP_ROTATION[pvpTurn++ % PVP_ROTATION.length], slots: 8 };
  else options = { botOnly: true, showcase, bots: 3 };
  if (stepsPerTick) options.stepsPerTick = stepsPerTick;
  const room = await matchMaker.createRoom(kind, options);
  return room.roomId;
}

export class Showcase {
  constructor({ kinds = BOT_RUN_KINDS, gapMs = 3000 } = {}) {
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
