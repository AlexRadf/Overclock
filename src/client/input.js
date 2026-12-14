// Input: rebindable keys (from the profile), mouse click-to-move and target picking, right-drag orbit, wheel zoom.
export class Input {
  constructor(canvas, getBinds) {
    this.canvas = canvas;
    this.getBinds = getBinds;
    this.down = new Set();
    this.actionDown = (a) => this.down.has(this.getBinds()[a]);
    this.handlers = { action: () => {}, click: () => {}, ground: () => {}, orbit: () => {}, zoom: () => {}, hover: () => {} };
    this.mouse = { x: 0, y: 0, ndcX: 0, ndcY: 0 };
    this.dragging = false;
    this.captureKeys = true;
    this.bindEvents();
  }

  on(name, fn) { this.handlers[name] = fn; return this; }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.captureKeys) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code === 'BracketLeft' || e.code === 'BracketRight' || e.code === 'Backquote') e.preventDefault();
      this.down.add(e.code);
      if (e.repeat) return;
      const binds = this.getBinds();
      for (const [action, code] of Object.entries(binds)) {
        if (code === e.code) this.handlers.action(action, e);
      }
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (e.button === 2) { this.dragging = true; this.dragX = e.clientX; this.dragY = e.clientY; }
      if (e.button === 0) this.handlers.click(this.mouse, e);
    });
    window.addEventListener('pointerup', (e) => { if (e.button === 2) this.dragging = false; });
    window.addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.mouse.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
      if (this.dragging) {
        this.handlers.orbit(e.clientX - this.dragX, e.clientY - this.dragY);
        this.dragX = e.clientX; this.dragY = e.clientY;
      }
      this.handlers.hover(this.mouse);
    });
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.handlers.zoom(Math.sign(e.deltaY)); }, { passive: false });
  }

  // Movement intent in world space. forward/right come from the camera yaw.
  moveIntent(camYaw) {
    const f = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
    const r = { x: Math.cos(camYaw), z: -Math.sin(camYaw) };
    let dx = 0, dz = 0;
    if (this.actionDown('forward')) { dx += f.x; dz += f.z; }
    if (this.actionDown('back')) { dx -= f.x; dz -= f.z; }
    if (this.actionDown('right')) { dx += r.x; dz += r.z; }
    if (this.actionDown('left')) { dx -= r.x; dz -= r.z; }
    return { dx, dz, keyboard: dx !== 0 || dz !== 0 };
  }

  isDown(action) { return this.actionDown(action); }
}
