// Colyseus room. One class per kind: pvp, dungeon (a squad of four or five), race (two squads race a dungeon),
// raid (ten contractors, nine bosses), world (the open world) and hub (the walkable concourse). The room owns the
// authoritative World and ticks it at TICK_RATE. Dungeon, race and raid groups are topped up with bots; a bot-only
// run takes spectators and no players.
import { Room } from '@colyseus/core';
import { World } from '../shared/world.js';
import { MAPS } from '../shared/maps.js';
import { createRng } from '../shared/rng.js';
import { EventLog } from '../shared/events.js';
import { ModeController, MODES, arenaComp } from '../shared/modes.js';
import { InstanceRun } from '../shared/instance.js';
import { INSTANCES, DUNGEON_IDS, RAID_IDS } from '../shared/instances.js';
import { DungeonRace } from '../shared/race.js';
import { CLASSES, CLASS_IDS } from '../shared/classes.js';
import { TICK_DT, TICK_RATE, PVP_SLOTS, PVP_MIN_SLOTS, DUNGEON_FILL, DUNGEON_MAX, RAID_SIZE, WORLD_MAX, HUB_MAX, DUNGEON_COMBAT_RESPAWN, RAID_COMBAT_RESPAWN, EVENT_LOG_CAP, RAID_COMP } from '../shared/constants.js';
import { resolveLoadout, VARIANTS } from '../shared/unlocks.js';
import { makeReward, rollLoot, seedFrom, CRATES } from '../shared/progression.js';
import { BOSSES } from '../shared/encounters.js';
import { botClassFor } from '../shared/ai.js';
import { ZoneContracts } from '../shared/contracts.js';
import { leaderboard, rooms, records, roomEvents, keepRecord } from './registry.js';

// A raid group: two tanks, three healers, five damage dealers.
export { RAID_COMP };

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
      this.log = new EventLog({ cap: EVENT_LOG_CAP });
      this.entityBySession = new Map();
      this.owned = new Map(); // entity id -> loot ids the contractor has (from their profile, plus drops here)
      this.joinedAt = new Map(); // entity id -> world time they joined (PvP pays by time played)
      this.stepsPerTick = fastForward ? Math.max(1, Math.min(400, Number(options.stepsPerTick) || 1)) : 1;
      this.endTimer = null;
      this.ended = false;
      this.modeId = null;
      this.slots = null;
      this.squadTeams = [];
      this.botOnly = !!options.botOnly;
      this.showcase = options.showcase ? String(options.showcase) : null;
      this.started = false;

      if (kind === 'pvp') this.setupPvp(options);
      else if (kind === 'dungeon') this.setupDungeon(options);
      else if (kind === 'race') this.setupRace(options);
      else if (kind === 'raid') this.setupRaid(options);
      else if (kind === 'hub') this.setupHub(options);
      else this.setupWorld(options);

      if (this.botOnly) {
        // Nobody plays in a bot run, so matchmaking never offers it; spectators join it by id.
        this.setPrivate(true);
        this.autoDispose = false;
      }
      keepRecord(this.roomId, { roomId: this.roomId, kind, mode: this.modeId, startedAt: Date.now(), endedAt: null, winner: null, events: this.log.items });
      rooms.set(this.roomId, this);
      this.setSimulationInterval(() => this.tickRoom(), 1000 / TICK_RATE);
      this.registerHandlers();
    }

    setupPvp(options) {
      this.modeId = MODES[options.mode] ? options.mode : 'tdm';
      this.map = MAPS[MODES[this.modeId].map || 'arena'];
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.world.addController(new ModeController(this.modeId));
      this.slots = Math.max(PVP_MIN_SLOTS, Math.min(8, Number(options.slots) || MODES[this.modeId].slots || PVP_SLOTS));
      this.maxClients = this.slots + 8; // humans are capped by onAuth; the rest is spectator headroom
      // Arena teams are small, so bots play a mirrored composition drawn per room: both sides field the same classes.
      const comp = this.modeId === 'arena' ? arenaComp(this.rng, this.slots / 2) : null;
      for (let i = 0; i < this.slots; i++) this.addBot(i % 2, comp ? comp[Math.floor(i / 2) % comp.length] : undefined);
    }

    // Dungeon (PvE): one squad through a dungeon's hallways and three bosses. Bots fill the squad to
    // DUNGEON_FILL; a player who joins takes a bot's place. The run starts when the first player is in, or at
    // once for a bot run.
    setupDungeon(options) {
      this.instance = INSTANCES[DUNGEON_IDS.includes(options.instance) ? options.instance : DUNGEON_IDS[0]];
      this.setupInstance(options, { max: DUNGEON_MAX, fill: squadFill(options, DUNGEON_FILL, DUNGEON_MAX), combatRespawn: DUNGEON_COMBAT_RESPAWN, defaultName: 'Squad Alpha' });
    }

    // Raid: ten contractors through nine bosses. Bots fill the group to ten in a fixed mix of roles.
    setupRaid(options) {
      this.instance = INSTANCES[RAID_IDS.includes(options.instance) ? options.instance : RAID_IDS[0]];
      this.setupInstance(options, { max: RAID_SIZE, fill: squadFill(options, RAID_SIZE, RAID_SIZE), combatRespawn: RAID_COMBAT_RESPAWN, defaultName: 'Raid Group' });
    }

    setupInstance(options, { max, fill, combatRespawn, defaultName }) {
      this.map = MAPS[this.instance.id];
      this.slots = max;
      this.fill = fill;
      this.teamName = String(options.teamName || defaultName).slice(0, 24);
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.world.teamNames[2] = this.teamName;
      this.raid = new InstanceRun({ instance: this.instance, stages: this.map.wings[0].stages, team: 2, teamName: this.teamName, leaderboard, combatRespawn });
      this.world.addController(this.raid);
      this.world.matchState = 'waiting';
      this.squadTeams = [2];
      this.maxClients = max + 12;
      for (let i = 0; i < this.fill; i++) this.addBot(2, this.squadClass(2, i));
      if (this.botOnly) this.startRaid();
    }

    // The class for the i-th member of a squad: a raid group follows RAID_COMP, a dungeon squad cycles the classes.
    squadClass(team, i) {
      return this.kind === 'raid' ? RAID_COMP[i % RAID_COMP.length] : botClassFor(this.world, team);
    }

    // Dungeon Race: two squads, one wing each, same dungeon. After a countdown the first full clear wins.
    setupRace(options) {
      this.instance = INSTANCES[DUNGEON_IDS.includes(options.instance) ? options.instance : DUNGEON_IDS[0]];
      this.map = MAPS[`${this.instance.id}_race`];
      this.slots = DUNGEON_MAX * 2;
      this.fill = squadFill(options, DUNGEON_FILL, DUNGEON_MAX);
      const a = String(options.teamName || 'Contract Party').slice(0, 24);
      let b = String(options.rivalName || 'Rival Crew').slice(0, 24);
      if (b === a) b = `${b} II`;
      this.teamName = a;
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.race = new DungeonRace({ instance: this.instance, leaderboard, combatRespawn: DUNGEON_COMBAT_RESPAWN, squads: this.map.wings.map((wg, i) => ({ team: wg.team, teamName: i ? b : a, stages: wg.stages })) });
      this.world.addController(this.race);
      this.squadTeams = this.map.wings.map((wg) => wg.team);
      this.maxClients = DUNGEON_MAX * 2 + 12;
      for (const team of this.squadTeams) for (let i = 0; i < this.fill; i++) this.addBot(team);
      if (this.botOnly) this.race.arm();
    }

    // Hub: the walkable concourse. No bots, no combat, no end.
    setupHub() {
      this.map = MAPS.hub;
      this.slots = HUB_MAX;
      this.world = new World({ map: this.map, rng: this.rng, log: this.log });
      this.maxClients = HUB_MAX + 4;
    }

    startRaid() {
      if (this.started) return;
      this.started = true;
      this.world.matchState = 'live';
      this.raid.start(this.world);
      this.log.add('raid_start', this.world.time, { team: this.teamName, players: this.humanCount(), bots: this.botCount() });
    }

    setupWorld(options = {}) {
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
      // A bot-run zone gets bot contractors hunting the monster camps, so there is something to watch.
      if (this.botOnly) for (let i = 0; i < Math.max(1, Math.min(6, Number(options.bots) || 3)); i++) this.addBot(2);
    }

    registerHandlers() {
      this.onMessage('input', (client, m) => {
        const id = this.entityBySession.get(client.sessionId);
        if (id) this.world.setInput(id, m || {});
      });
      this.onMessage('ability', (client, m = {}) => {
        const id = this.entityBySession.get(client.sessionId);
        if (!id) return;
        if (this.map.safe) { client.send('ability_result', { key: m.key, ok: false, reason: 'No combat on the concourse' }); return; }
        const r = this.world.useAbility(id, String(m.key), m);
        client.send('ability_result', { key: m.key, ok: r.ok, reason: r.reason || null });
      });
      this.onMessage('class', (client, m = {}) => {
        const e = this.world.getEntity(this.entityBySession.get(client.sessionId));
        if (!e || !CLASSES[m.classId]) return;
        // Competitive matches lock the class you deployed with: no swapping mid-match.
        if (this.classLocked()) { client.send('class_result', { ok: false, reason: 'Class is locked for this match' }); return; }
        const pending = { classId: m.classId, talentId: m.talentId || null, variant: VARIANTS[m.variant] ? m.variant : 'standard' };
        if (this.map.safe && e.alive) {
          // Nobody dies on the concourse, so a class change there applies at once.
          this.world.setClass(e, pending.classId, pending.talentId);
          e.variant = pending.variant;
          e.hp = e.maxHp;
          client.send('class_result', { ok: true, applied: 'now' });
          return;
        }
        e.pendingClass = pending;
        client.send('class_result', { ok: true, applied: 'respawn' });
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

    botCount() {
      return this.world ? this.world.players().filter((e) => e.kind === 'bot').length : 0;
    }

    addBot(team, classId) {
      classId = classId || botClassFor(this.world, team);
      const n = this.world.entities.size;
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

    // Dungeon squads: the player goes to the squad with fewer players and takes the place of a bot, preferring
    // a bot of the player's own class so the squad keeps its mix. Returns the team, or null if both are full.
    takeSquadSlot(classId) {
      let best = null;
      for (const team of this.squadTeams) {
        const members = this.world.players().filter((e) => e.team === team);
        const humans = members.filter((e) => e.kind === 'player').length;
        if (humans >= this.squadMax()) continue;
        if (best === null || humans < best.humans) best = { team, humans, members };
      }
      if (!best) return null;
      const bots = best.members.filter((e) => e.kind === 'bot');
      const bot = bots.find((b) => b.classId === classId) || bots[bots.length - 1];
      if (bot) this.world.entities.delete(bot.id);
      return best.team;
    }

    onAuth(client, options = {}) {
      if (options.spectator) return true;
      if (this.botOnly) throw new Error('bot run: spectate only');
      if (this.ended) throw new Error('match ended');
      const humans = this.humanCount();
      const cap = this.kind === 'pvp' ? this.slots : this.kind === 'race' ? DUNGEON_MAX * 2 : this.squadTeams.length ? this.squadMax() : this.kind === 'hub' ? HUB_MAX : WORLD_MAX;
      if (humans >= cap) throw new Error('room full');
      return true;
    }

    classLocked() { return this.kind === 'pvp' || this.kind === 'race'; }

    squadMax() { return this.kind === 'raid' ? RAID_SIZE : DUNGEON_MAX; }

    onJoin(client, options = {}) {
      if (options.spectator) {
        client.spectator = true;
        client.send('role', { role: 'spectator', room: this.roomId, kind: this.kind, mode: this.modeId, map: this.map.id });
        return;
      }
      const loadout = resolveLoadout(options.profile || {}, CLASS_IDS.includes(options.classId) ? options.classId : 'gunner');
      const name = String(options.name || 'Contractor').slice(0, 20);
      let team = 2;
      if (this.kind === 'pvp') {
        team = this.takeBotSlot();
        if (team === null) { client.leave(4000, 'room full'); return; }
      } else if (this.squadTeams.length) {
        team = this.takeSquadSlot(loadout.classId);
        if (team === null) { client.leave(4000, 'room full'); return; }
      }
      const e = this.world.spawnEntity({ name, team, kind: 'player', classId: loadout.classId, talentId: loadout.talent, variant: loadout.variant, cosmetics: loadout.cosmetics });
      e.connected = true;
      this.entityBySession.set(client.sessionId, e.id);
      const had = options.profile && Array.isArray(options.profile.unlocked) ? options.profile.unlocked : [];
      this.owned.set(e.id, new Set(had.filter((id) => typeof id === 'string').slice(0, 500)));
      this.joinedAt.set(e.id, this.world.time);
      this.world.respawn(e);
      this.log.add('join', this.world.time, { id: e.id, name, team });
      if (this.kind === 'dungeon' || this.kind === 'raid') this.startRaid();
      if (this.kind === 'race') this.race.arm();
      client.send('role', { role: 'player', entityId: e.id, team, teamName: this.world.teamNames[team] || null, room: this.roomId, kind: this.kind, mode: this.modeId, map: this.map.id });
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
      if (this.squadTeams.includes(e.team) && !this.ended) {
        const size = this.world.players().filter((p) => p.team === e.team).length;
        if (size < this.fill) this.addBot(e.team, e.classId);
      }
    }

    tickRoom() {
      if (!this.world) return;
      for (let i = 0; i < this.stepsPerTick; i++) this.world.step(TICK_DT);
      const events = this.log.drain();
      const snap = this.world.snapshot();
      snap.ev = events;
      snap.room = { id: this.roomId, kind: this.kind, map: this.map.id, humans: this.humanCount(), slots: this.slots, title: this.title(), botOnly: this.botOnly };
      this.broadcast('snap', snap);
      for (const ev of events) this.rewardFor(ev);
      if (!this.ended && this.world.matchState !== 'live' && this.world.matchState !== 'waiting') this.finish();
    }

    // Progression: what a human contractor earns when something happens. Bots earn nothing. Each roll has its own
    // RNG seeded from the room, the contractor and the event, so the simulation's RNG is never touched.
    humansOn(team) { return this.world.players().filter((p) => p.kind === 'player' && (team === undefined || p.team === team)); }

    sendReward(e, reward) {
      const own = this.owned.get(e.id);
      if (own) for (const id of reward.loot) own.add(id);
      for (const c of this.clients) if (this.entityBySession.get(c.sessionId) === e.id) c.send('reward', reward);
    }

    roll(e, table, chance, ...key) {
      const rng = createRng(seedFrom(this.roomId, e.name, e.id, ...key));
      return rng() < chance ? rollLoot(table, rng, [...(this.owned.get(e.id) || [])]) : null;
    }

    rewardFor(ev) {
      if (this.botOnly) return;
      const raidKind = this.instance && this.instance.kind === 'raid';
      if (ev.type === 'boss_down') {
        const name = BOSSES[ev.boss] ? BOSSES[ev.boss].name : ev.boss;
        for (const e of this.humansOn(ev.squad)) {
          this.sendReward(e, makeReward(raidKind ? 'raid_boss' : 'dungeon_boss', name, { loot: [this.roll(e, ev.boss, 1, ev.boss, ev.attempt)] }));
        }
      } else if (ev.type === 'instance_clear') {
        for (const e of this.humansOn(ev.squad)) this.sendReward(e, makeReward(raidKind ? 'raid_clear' : 'dungeon_clear', `${this.instance.name} cleared`));
      } else if (ev.type === 'race_won') {
        for (const e of this.humansOn(ev.squad)) this.sendReward(e, makeReward('race_win', 'Race won', { loot: [this.roll(e, CRATES.race_win.table, CRATES.race_win.chance, 'race')] }));
      } else if (ev.type === 'contract_complete') {
        for (const e of this.humansOn()) this.sendReward(e, makeReward('contract', `Contracts: ${ev.zone}`, { loot: [this.roll(e, CRATES.contract.table, CRATES.contract.chance, 'contract', ev.cycle)] }));
      }
    }

    finish() {
      this.ended = true;
      if (this.kind === 'pvp' && !this.botOnly) {
        const w = this.world;
        for (const e of this.humansOn()) {
          const won = w.winner === e.team;
          this.sendReward(e, makeReward('pvp_match', won ? 'Victory' : w.winner === null || w.winner === undefined ? 'Draw' : 'Defeat', { kills: e.kills, won, minutes: (w.time - (this.joinedAt.get(e.id) ?? 0)) / 60, loot: [this.roll(e, CRATES[won ? 'pvp_win' : 'pvp_loss'].table, CRATES[won ? 'pvp_win' : 'pvp_loss'].chance, 'match')] }));
        }
      }
      this.lock(); // matchmaking skips a finished room; new players get a fresh one
      const rec = records.get(this.roomId);
      if (rec) { rec.endedAt = Date.now(); rec.winner = this.world.winner; }
      const w = this.world;
      this.broadcast('match_end', {
        state: w.matchState, winner: w.winner, winnerName: w.winner === null || w.winner === undefined ? null : w.teamNames[w.winner],
        scores: w.mode ? w.mode.teamScore : null,
        raid: this.raid ? this.raid.describe(w) : null,
        race: this.race ? { ...this.race.describe(), raids: this.race.raids.map((r) => r.describe(w)) } : null,
      });
      this.endTimer = setTimeout(() => this.disconnect(), END_HOLD_MS);
    }

    onDispose() {
      if (this.endTimer) clearTimeout(this.endTimer);
      const rec = records.get(this.roomId);
      if (rec && !rec.endedAt) rec.endedAt = Date.now();
      rooms.delete(this.roomId);
      roomEvents.emit('disposed', this);
    }

    // Progress of every squad in a dungeon or race, for the spectate list and the broadcast HUD.
    progress() {
      if (this.raid) return [this.raid.describe(this.world)];
      if (this.race) return this.race.raids.map((r) => r.describe(this.world));
      return [];
    }

    title() {
      if (this.kind === 'pvp') return `${MODES[this.modeId].name}${this.botOnly ? ': bot match' : ''}`;
      if (this.kind === 'dungeon') return `Dungeon: ${this.instance.name} · ${this.teamName}`;
      if (this.kind === 'raid') return `Raid: ${this.instance.name} · ${this.teamName}`;
      if (this.kind === 'race') return `Dungeon Race: ${this.instance.name} · ${this.race.raids.map((r) => r.teamName).join(' vs ')}`;
      if (this.kind === 'hub') return this.map.name;
      return `Open World: ${this.map.name}${this.botOnly ? ' (bot contractors)' : ''}`;
    }
  };
}

function squadFill(options, fill, max) {
  const n = options.fill === undefined ? fill : Number(options.fill) | 0;
  return Math.max(0, Math.min(max, n));
}
