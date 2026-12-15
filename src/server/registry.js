// In-memory registry of live rooms, match records (esports event logs) and the leaderboard.
import { EventEmitter } from 'node:events';
import { Leaderboard } from '../shared/leaderboard.js';

export const leaderboard = new Leaderboard();
export const rooms = new Map();   // roomId -> live room
export const records = new Map(); // roomId -> { roomId, kind, mode, startedAt, endedAt, winner, events }
export const roomEvents = new EventEmitter(); // 'disposed' (room)
export const MAX_RECORDS = 200;

// Adds a match record, dropping the oldest finished ones past MAX_RECORDS (the server runs bot matches forever).
export function keepRecord(roomId, rec) {
  records.set(roomId, rec);
  if (records.size <= MAX_RECORDS) return;
  for (const [id, r] of records) {
    if (records.size <= MAX_RECORDS) break;
    if (r.endedAt) records.delete(id);
  }
}

// What the spectate list shows for a room, computed live: for dungeons, races and raids, where each squad is
// (which hallway or boss, the phase and section, adds, the split) and how it is going.
export function summary(room) {
  const progress = room.progress ? room.progress().map((p) => ({
    squad: p.squad, team: p.team, instance: p.instance, instanceName: p.instanceName, instanceKind: p.instanceKind,
    stage: p.stage, trashLeft: p.trashLeft, bossNumber: p.bossNumber, totalBosses: p.totalBosses, bossesDown: p.bossesDown,
    boss: p.boss, archetype: p.archetype, engaged: p.engaged, phase: p.phase, section: p.section, hpFraction: p.hpFraction,
    enraged: p.enraged, adds: p.adds, split: p.split, fightTime: p.fightTime, wipes: p.wipes, cleared: p.cleared,
    raidTime: p.raidTime, members: p.members, alive: p.alive, bots: p.bots,
  })) : [];
  return {
    roomId: room.roomId, kind: room.kind, mode: room.modeId || null, title: room.title ? room.title() : room.kind,
    humans: room.humanCount(), bots: room.botCount ? room.botCount() : 0, slots: room.slots || null,
    state: room.world ? room.world.matchState : 'none', ended: !!room.ended,
    botOnly: !!room.botOnly, showcase: room.showcase || null, progress,
    race: room.race ? room.race.describe() : null,
    stuckNow: room.world ? [...room.world.entities.values()].filter((e) => e.stuck && e.alive).length : 0,
  };
}

export function publicRooms() {
  return [...rooms.values()].filter((r) => !r.ended).map(summary);
}
