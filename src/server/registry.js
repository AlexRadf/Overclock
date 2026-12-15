// In-memory registry of live rooms, match records (esports event logs) and the leaderboard.
import { Leaderboard } from '../shared/leaderboard.js';
import { RaceTracker } from '../shared/race.js';

export const leaderboard = new Leaderboard();
export const race = new RaceTracker();
export const rooms = new Map();   // roomId -> summary
export const records = new Map(); // roomId -> { roomId, kind, mode, startedAt, endedAt, winner, events }

export function summary(room) {
  return { roomId: room.roomId, kind: room.kind, mode: room.modeId || null, humans: room.humanCount(), slots: room.slots || null, state: room.world ? room.world.matchState : 'none' };
}

export function publicRooms() {
  return [...rooms.values()].map((r) => ({ ...r }));
}
