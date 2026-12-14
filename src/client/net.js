// Networking: joins Colyseus rooms, sends inputs, and reconnects after a dropped socket.
import { Client } from 'colyseus.js';

export function serverUrl() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}`;
}

export class Net {
  constructor(url = serverUrl()) {
    this.client = new Client(url);
    this.room = null;
    this.handlers = {};
    this.reconnects = 0;
    this.lastPing = null;
    this.latencyMs = 0;
    this.onStatus = () => {};
  }

  on(type, fn) { this.handlers[type] = fn; return this; }

  attach(room) {
    this.room = room;
    for (const [type, fn] of Object.entries(this.handlers)) room.onMessage(type, fn);
    room.onMessage('pong', (m) => { this.latencyMs = Date.now() - m.t; });
    room.onLeave((code) => this.handleLeave(code));
    return room;
  }

  async joinOrCreate(name, options) {
    return this.attach(await this.client.joinOrCreate(name, options));
  }

  async joinById(id, options) {
    return this.attach(await this.client.joinById(id, options));
  }

  send(type, msg) {
    if (this.room) this.room.send(type, msg);
  }

  ping() {
    if (this.room) this.room.send('ping', { t: Date.now() });
  }

  // Codes 1000 (consented) and 4000 (room full or closed) do not reconnect.
  async handleLeave(code) {
    if (code === 1000 || code === 4000 || !this.room) { this.onStatus('left'); return; }
    const token = this.room.reconnectionToken;
    if (!token) { this.onStatus('left'); return; }
    for (let i = 0; i < 6; i++) {
      this.onStatus(`reconnecting (${i + 1}/6)`);
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      try {
        this.reconnects++;
        const room = await this.client.reconnect(token);
        this.attach(room);
        this.onStatus('connected');
        return;
      } catch (e) {
        // try again
      }
    }
    this.onStatus('left');
  }
}
