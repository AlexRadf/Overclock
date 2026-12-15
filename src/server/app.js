// HTTP and realtime server. Serves the built client, the matchmaking API, the leaderboard and match records.
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { createRoomClass } from './room.js';
import { leaderboard, race, rooms, records, publicRooms } from './registry.js';
import { RAID_BOSSES } from '../shared/raid.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..', '..');
const versionInfo = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'));

export async function createGameServer({ port = 2567, distDir = join(ROOT, 'dist'), fastForward = false, quiet = true } = {}) {
  const app = express();
  app.use(express.json());
  app.get('/api/version', (_req, res) => res.json(versionInfo));
  app.get('/api/leaderboard', (req, res) => {
    const key = req.query.key ? String(req.query.key) : null;
    if (key) return res.json({ key, top: leaderboard.top(key, 10) });
    res.json({ keys: leaderboard.keys(), bosses: RAID_BOSSES.map((b) => b.id) });
  });
  // Race mode: the current (or a given) race round, its squads and its winner.
  app.get('/api/race', (req, res) => res.json(race.describe(req.query.round ? Number(req.query.round) : undefined)));
  app.get('/api/rooms', (_req, res) => res.json({ rooms: publicRooms() }));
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
  gameServer.define('raid', createRoomClass('raid', { fastForward })).filterBy(['teamName']);
  gameServer.define('world', createRoomClass('world', { fastForward }));

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, '0.0.0.0', resolve);
  });
  if (!quiet) console.log(`Overclock ${versionInfo.version} listening on :${port}`);

  return {
    port: httpServer.address().port,
    httpServer,
    gameServer,
    rooms,
    async close() {
      await gameServer.gracefullyShutdown(false).catch(() => {});
      await new Promise((r) => httpServer.close(() => r()));
    },
  };
}
