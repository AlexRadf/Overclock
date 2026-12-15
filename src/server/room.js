// Colyseus room. One class per kind (pvp, raid, world). The room owns the authoritative World and ticks it at TICK_RATE.
import { Room } from '@colyseus/core';
import { World } from '../shared/world.js';
import { MAPS } from '../shared/maps.js';
import { createRng } from '../shared/rng.js';
import { EventLog } from '../shared/events.js';
import { ModeController, MODES } from '../shared/modes.js';
import { RaidController } from '../shared/raid.js';
import { CLASSES, CLASS_IDS } from '../shared/classes.js';
import { TICK_DT, TICK_RATE, PVP_SLOTS, PVP_MIN_SLOTS, RAID_MIN, RAID_MAX, WORLD_MAX } from '../shared/constants.js';
import { TEAM_NAMES } from '../shared/teams.js';
import { resolveLoadout, VARIANTS } from '../shared/unlocks.js';
import { botClassFor } from '../shared/ai.js';
import { ZoneContracts } from '../shared/contracts.js';
import { leaderboard, race, rooms, records, summary } from './registry.js';

const BOT_PREFIX = 'Bot';
const END_HOLD_MS = 10000;

export function createRoomClass(kind, { fastForward = false } = {}) {
  return class OverclockRoom extends Room {
    static kind = kind;

    onCreate(options = {}) {
      this.kind = kind;
      this.setPatchRate(null);
      this.seed = (options.seed ?? Math.floor(Math.random() * 1e9)) | 0;
      this.rng = createRng(this.seed);
      this.log = new EventLog();
      this.entityBySession = new Map();
      this.stepsPerTick = fastForward ? Math.max(1, Math.min(400, Number(options.stepsPerTick) || 1)) : 1;
      this.endTimer = null;
      this.ended = false;
      this.modeId = null;
      this.slots = null;

      if (kind === 'pvp') this.setupPvp(options);
      else if (kind === 'raid') this.setupRaid(options);
      else this.setupWorld(options);

      records.set(this.roomId, { roomId: this.roomId, kind, mode: this.modeId, startedAt: Date.now(), endedAt: null, winner: null, events: this.log.items });
      rooms.set(this.roomId, summary(this));
      this.setSimulationInterval(() => this.tickRoom(), 1000 / TICK_RATE);
      this.registerHandlers();
    }

    setupPvp(options) {
      this.modeId = MODES[options.mode] ? options.mode : 'tdm';
      this.map = MAPS.arena;
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.world.addController(new ModeController(this.modeId));
      this.slots = Math.max(PVP_MIN_SLOTS, Math.min(8, Number(options.slots) || PVP_SLOTS));
      this.maxClients = this.slots + 8; // humans are capped by onAuth; the rest is spectator headroom
      for (let i = 0; i < this.slots; i++) this.addBot(i % 2);
    }

    setupRaid(options) {
      this.map = MAPS.vault;
      this.slots = RAID_MAX;
      this.teamName = String(options.teamName || 'Squad Alpha').slice(0, 24);
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.raid = new RaidController({ teamName: this.teamName, leaderboard, race });
      // Every squad in the round hears who won the race, including squads still fighting.
      this.offRace = race.onWin((r) => {
        if (r.round !== this.raid.raceRound) return;
        this.log.add('race_won', this.world.time, { round: r.round, team: r.team, clearTime: Math.round(r.clearTime * 100) / 100 });
      });
      this.world.addController(this.raid);
      this.world.matchState = 'waiting';
      this.maxClients = RAID_MAX + 4;
      this.started = false;
    }

    setupWorld() {
      this.map = MAPS.sump_yard;
      this.slots = WORLD_MAX;
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.world.addController(new ZoneContracts({ zoneName: this.map.name }));
      this.maxClients = WORLD_MAX + 8;
      for (const s of this.map.mobSpawns) {
        for (let i = 0; i < s.count; i++) {
          const a = (i / s.count) * Math.PI * 2;
          this.world.spawnEntity({ name: s.archetype, team: -1, kind: 'mob', archetype: s.archetype, x: s.x + Math.cos(a) * 2.5, z: s.z + Math.sin(a) * 2.5 });
        }
      }
    }

    registerHandlers() {
      this.onMessage('input', (client, m) => {
        const id = this.entityBySession.get(client.sessionId);
        if (id) this.world.setInput(id, m || {});
      });
      this.onMessage('ability', (client, m = {}) => {
        const id = this.entityBySession.get(client.sessionId);
        if (!id) return;
        const r = this.world.useAbility(id, String(m.key), m);
        client.send('ability_result', { key: m.key, ok: r.ok, reason: r.reason || null });
      });
      this.onMessage('class', (client, m = {}) => {
        const e = this.world.getEntity(this.entityBySession.get(client.sessionId));
        if (!e || !CLASSES[m.classId]) return;
        const pending = { classId: m.classId, talentId: m.talentId || null, variant: VARIANTS[m.variant] ? m.variant : 'standard' };
        if (!e.alive) {
          e.pendingClass = pending;
          client.send('class_result', { ok: true, applied: 'respawn' });
        } else {
          e.pendingClass = pending;
          client.send('class_result', { ok: true, applied: 'respawn' });
        }
      });
      this.onMessage('ping', (client, m = {}) => client.send('pong', { t: m.t }));
      this.onMessage('chat', (client, m = {}) => {
        const e = this.world.getEntity(this.entityBySession.get(client.sessionId));
        const text = String(m.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 140);
        if (!e || !text) return;
        this.broadcast('chat', { from: e.name, team: e.team, text });
      });
    }

    humanCount() {
      return this.world ? this.world.players().filter((e) => e.kind === 'player').length : 0;
    }

    addBot(team) {
      const n = this.world.entities.size;
      const classId = botClassFor(this.world, team);
      const bot = this.world.spawnEntity({ name: `${BOT_PREFIX}-${n}`, team, kind: 'bot', classId });
      this.world.respawn(bot);
      return bot;
    }

    // Pick the PvP team with fewer humans. Remove one bot from it to make room.
    takeBotSlot() {
      const counts = { 0: 0, 1: 0 };
      const bots = { 0: [], 1: [] };
      for (const e of this.world.players()) {
        if (e.team !== 0 && e.team !== 1) continue;
        if (e.kind === 'player') counts[e.team]++;
        else bots[e.team].push(e);
      }
      const order = counts[0] <= counts[1] ? [0, 1] : [1, 0];
      for (const t of order) {
        if (bots[t].length) {
          this.world.entities.delete(bots[t][0].id);
          return t;
        }
      }
      return null;
    }

    onAuth(client, options = {}) {
      if (options.spectator) return true;
      if (this.ended) throw new Error('match ended');
      const humans = this.humanCount();
      const cap = this.kind === 'pvp' ? this.slots : this.kind === 'raid' ? RAID_MAX : WORLD_MAX;
      if (humans >= cap) throw new Error('room full');
      return true;
    }

    onJoin(client, options = {}) {
      if (options.spectator) {
        client.spectator = true;
        client.send('role', { role: 'spectator', room: this.roomId, kind: this.kind, mode: this.modeId });
        return;
      }
      const loadout = resolveLoadout(options.profile || {}, CLASS_IDS.includes(options.classId) ? options.classId : 'gunner');
      const name = String(options.name || 'Contractor').slice(0, 20);
      let team = 2;
      if (this.kind === 'pvp') {
        team = this.takeBotSlot();
        if (team === null) { client.leave(4000, 'room full'); return; }
      }
      const e = this.world.spawnEntity({ name, team, kind: 'player', classId: loadout.classId, talentId: loadout.talent, variant: loadout.variant, cosmetics: loadout.cosmetics });
      e.connected = true;
      this.entityBySession.set(client.sessionId, e.id);
      this.world.respawn(e);
      this.log.add('join', this.world.time, { id: e.id, name, team });
      if (this.kind === 'raid') this.maybeStartRaid();
      rooms.set(this.roomId, summary(this));
      client.send('role', { role: 'player', entityId: e.id, team, teamName: TEAM_NAMES[team] || null, room: this.roomId, kind: this.kind, mode: this.modeId });
    }

    maybeStartRaid() {
      if (this.started || this.humanCount() < RAID_MIN) return;
      this.started = true;
      this.world.matchState = 'live';
      this.log.add('raid_start', this.world.time, { team: this.teamName, players: this.humanCount() });
    }

    async onLeave(client, consented) {
      if (client.spectator) return;
      const id = this.entityBySession.get(client.sessionId);
      if (!id) return;
      this.entityBySession.delete(client.sessionId);
      const e = this.world.getEntity(id);
      if (!e) return;
      if (!consented) {
        e.connected = false;
        try {
          const back = await this.allowReconnection(client, 20);
          e.connected = true;
          this.entityBySession.set(back.sessionId, id);
          this.log.add('reconnect', this.world.time, { id });
          return;
        } catch (err) {
          // grace period expired
        }
      }
      this.removeHuman(e);
    }

    removeHuman(e) {
      this.world.entities.delete(e.id);
      this.log.add('leave', this.world.time, { id: e.id });
      if (this.kind === 'pvp' && !this.ended) this.addBot(e.team);
      rooms.set(this.roomId, summary(this));
    }

    tickRoom() {
      if (!this.world) return;
      for (let i = 0; i < this.stepsPerTick; i++) this.world.step(TICK_DT);
      const events = this.log.drain();
      const snap = this.world.snapshot();
      snap.ev = events;
      snap.room = { id: this.roomId, kind: this.kind, humans: this.humanCount(), slots: this.slots };
      this.broadcast('snap', snap);
      if (!this.ended && this.world.matchState !== 'live' && this.world.matchState !== 'waiting') this.finish();
    }

    finish() {
      this.ended = true;
      this.lock(); // matchmaking skips a finished room; new players get a fresh one
      const rec = records.get(this.roomId);
      if (rec) { rec.endedAt = Date.now(); rec.winner = this.world.winner; }
      this.broadcast('match_end', { state: this.world.matchState, winner: this.world.winner, winnerName: this.world.winner === null || this.world.winner === undefined ? null : TEAM_NAMES[this.world.winner], scores: this.world.mode ? this.world.mode.teamScore : null, raid: this.raid ? this.raid.describe(this.world) : null });
      this.endTimer = setTimeout(() => this.disconnect(), END_HOLD_MS);
    }

    onDispose() {
      if (this.endTimer) clearTimeout(this.endTimer);
      if (this.offRace) this.offRace();
      const rec = records.get(this.roomId);
      if (rec && !rec.endedAt) rec.endedAt = Date.now();
      rooms.delete(this.roomId);
    }
  };
}
