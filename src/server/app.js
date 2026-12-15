// HTTP and realtime server. Serves the built client, the matchmaking API, the leaderboard and match records.
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { createRoomClass } from './room.js';
import { leaderboard, rooms, records, publicRooms } from './registry.js';
import { Showcase, startBotRun } from './showcase.js';
import { observeRooms, observePage } from './observe.js';
import { INSTANCES, bossesOf } from '../shared/instances.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..', '..');
const versionInfo = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'));

export async function createGameServer({ port = 2567, distDir = join(ROOT, 'dist'), fastForward = false, quiet = true, showcase = false } = {}) {
  const app = express();
  app.use(express.json());
  app.get('/api/version', (_req, res) => res.json(versionInfo));
  app.get('/api/leaderboard', (req, res) => {
    const key = req.query.key ? String(req.query.key) : null;
    if (key) return res.json({ key, top: leaderboard.top(key, 10) });
    res.json({ keys: leaderboard.keys(), instances: Object.values(INSTANCES).map((i) => ({ id: i.id, kind: i.kind, name: i.name, bosses: bossesOf(i).map((b) => b.id) })) });
  });
  app.get('/api/rooms', (_req, res) => res.json({ rooms: publicRooms() }));
  // Live observer: every bot, mob and player in every room, with what each is doing and whether it is stuck.
  app.get('/api/observe', (_req, res) => res.json({ rooms: observeRooms() }));
  app.get('/observe', (_req, res) => res.type('html').send(observePage(observeRooms())));
  // Starts a bot-only run for spectators: POST /api/botrun { kind: 'dungeon' | 'race' | 'raid' | 'pvp' | 'world', mode?, instance? }.
  app.post('/api/botrun', async (req, res) => {
    try {
      const body = req.body || {};
      const roomId = await startBotRun(String(body.kind || 'dungeon'), { mode: body.mode ? String(body.mode) : undefined, instance: body.instance ? String(body.instance) : undefined, stepsPerTick: fastForward ? Number(body.stepsPerTick) || undefined : undefined });
      res.json({ roomId });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
  app.get('/api/records', (_req, res) => res.json({
    records: [...records.values()].map((r) => ({ roomId: r.roomId, kind: r.kind, mode: r.mode, startedAt: r.startedAt, endedAt: r.endedAt, winner: r.winner, events: r.events.length })),
  }));
  app.get('/api/records/:roomId', (req, res) => {
    const r = records.get(req.params.roomId);
    if (!r) return res.status(404).json({ error: 'not found' });
    res.json({ roomId: r.roomId, kind: r.kind, mode: r.mode, winner: r.winner, events: r.events });
  });
  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api|colyseus).*/, (_req, res) => res.sendFile(join(distDir, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.type('text/plain').send('Client not built. Run npm run build.'));
  }

  const httpServer = http.createServer(app);
  const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }), greet: false });
  gameServer.define('pvp', createRoomClass('pvp', { fastForward })).filterBy(['mode']);
  gameServer.define('dungeon', createRoomClass('dungeon', { fastForward })).filterBy(['teamName', 'instance']);
  gameServer.define('raid', createRoomClass('raid', { fastForward })).filterBy(['teamName']);
  gameServer.define('race', createRoomClass('race', { fastForward })).filterBy(['instance']);
  gameServer.define('world', createRoomClass('world', { fastForward }));
  gameServer.define('hub', createRoomClass('hub', { fastForward }));

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, '0.0.0.0', resolve);
  });
  if (!quiet) console.log(`Overclock ${versionInfo.version} listening on :${port}`);
  const show = showcase ? new Showcase().start() : null;

  return {
    port: httpServer.address().port,
    httpServer,
    gameServer,
    rooms,
    async close() {
      if (show) show.stop();
      await gameServer.gracefullyShutdown(false).catch(() => {});
      await new Promise((r) => httpServer.close(() => r()));
    },
  };
}
