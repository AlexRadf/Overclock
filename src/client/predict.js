// Client-side prediction for the local player. Uses the same stepMotion as the server.
// Inputs are sent once per tick. Each snapshot acknowledges inputs, and the unacked ones are replayed on top of the server state.
import { stepMotion } from '../shared/motion.js';
import { TICK_DT } from '../shared/constants.js';

export class Predictor {
  constructor(map) {
    this.map = map;
    this.seq = 0;
    this.pending = [];
    this.state = null;
    this.corrections = 0;
    this.lastError = 0;
  }

  // Called when a snapshot arrives with the server's view of the local entity.
  reconcile(serverEnt) {
    if (!this.state) {
      this.state = { x: serverEnt.x, z: serverEnt.z, y: serverEnt.y, vy: 0, yaw: serverEnt.yaw, speed: serverEnt.sp, radius: serverEnt.rd, stun: serverEnt.st ? 1 : 0 };
      return;
    }
    const before = { x: this.state.x, z: this.state.z };
    this.pending = this.pending.filter((p) => p.seq > serverEnt.ack);
    const s = { ...this.state, x: serverEnt.x, z: serverEnt.z, y: serverEnt.y, yaw: serverEnt.yaw, stun: serverEnt.st ? 1 : 0, speed: serverEnt.sp, radius: serverEnt.rd };
    for (const p of this.pending) stepMotion(s, p, TICK_DT, this.map);
    this.lastError = Math.hypot(before.x - s.x, before.z - s.z);
    if (this.lastError > 0.05) this.corrections++;
    this.state = s;
  }

  // Advances one fixed tick with the given intent. Returns the input to send.
  tick(dx, dz, jump) {
    const input = { seq: ++this.seq, dx, dz, jump: !!jump };
    this.pending.push(input);
    if (this.pending.length > 64) this.pending.shift();
    if (this.state) stepMotion(this.state, input, TICK_DT, this.map);
    return input;
  }
}
