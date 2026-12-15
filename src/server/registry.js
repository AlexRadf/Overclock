// In-memory registry of live rooms, match records (esports event logs) and the leaderboard.
import { EventEmitter } from 'node:events';
import { Leaderboard } from '../shared/leaderboard.js';

export const leaderboard = new Leaderboard();
export const rooms = new Map();   // roomId -> live room
export const records = new Map(); // roomId -> { roomId, kind, mode, startedAt, endedAt, winner, events }
export const roomEvents = new EventEmitter(); // 'disposed' (room)

// What the spectate list shows for a room, computed live: for dungeons and races, which boss each squad is on.
export function summary(room) {
  const progress = room.progress ? room.progress().map((p) => ({
    squad: p.squad, team: p.team, bossNumber: p.bossNumber, totalBosses: p.totalBosses, boss: p.boss,
    phase: p.phase, hpFraction: p.hpFraction, wipes: p.wipes, cleared: p.cleared, raidTime: p.raidTime,
    members: p.members, alive: p.alive, bots: p.bots,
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
