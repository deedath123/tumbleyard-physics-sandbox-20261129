// Tumbleyard input: mouse + keyboard. One clear job: turn raw events into
// tool calls, grabs with a throw, and the game's hotkeys.
export class Input {
  constructor(canvas, tools, hooks) {
    this.canvas = canvas;
    this.tools = tools;
    this.hooks = hooks; // {onPause, onGravityFlip, onWind, onClear, onTool}
    this.lastX = 0; this.lastY = 0;
    this.velX = 0; this.velY = 0;
    this.down = false;
    canvas.addEventListener('pointerdown', (e) => this.downAt(e));
    canvas.addEventListener('pointermove', (e) => this.moveTo(e));
    canvas.addEventListener('pointerup', (e) => this.upAt(e));
    canvas.addEventListener('pointerleave', () => { if (this.down) this.upAt({ clientX: this.lastX, clientY: this.lastY, shiftKey: false }); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.key(e));
  }
  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width / r.width;
    const sy = this.canvas.height / r.height;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }
  downAt(e) {
    const p = this.pos(e);
    this.down = true;
    this.lastX = e.clientX; this.lastY = e.clientY;
    this.velX = 0; this.velY = 0;
    this.canvas.setPointerCapture(e.pointerId);
    this.tools.pointerDown(p.x, p.y, e.shiftKey);
  }
  moveTo(e) {
    const p = this.pos(e);
    if (this.down) {
      this.velX = (e.clientX - this.lastX) * 0.9 + this.velX * 0.1;
      this.velY = (e.clientY - this.lastY) * 0.9 + this.velY * 0.1;
      this.lastX = e.clientX; this.lastY = e.clientY;
    }
    this.tools.pointerMove(p.x, p.y, e.shiftKey);
  }
  upAt(e) {
    const p = this.pos(e);
    this.down = false;
    // fling: hand the grabbed body the pointer's velocity before release
    const g = this.tools.grabbed;
    if (g) {
      const s = this.canvas.width / this.canvas.getBoundingClientRect().width;
      g.vx += this.velX * s * 0.9;
      g.vy += this.velY * s * 0.9;
      g.angVel += (Math.random() - 0.5) * 2;
    }
    this.tools.pointerUp(p.x, p.y, e.shiftKey);
  }
  key(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) return;
    const k = e.key.toLowerCase();
    const toolKeys = { 1: 'beam', 2: 'plank', 3: 'box', 4: 'ball', 5: 'wheel', 6: 'spring', 7: 'rope', 8: 'bomb', 9: 'wreck', 0: 'eraser', g: 'grab' };
    if (toolKeys[k] || toolKeys[e.key]) {
      const t = toolKeys[k] || toolKeys[e.key];
      this.tools.select(t);
      if (this.hooks.onTool) this.hooks.onTool(t);
      return;
    }
    if (k === ' ') { e.preventDefault(); if (this.hooks.onPause) this.hooks.onPause(); }
    else if (k === 'f') { if (this.hooks.onGravityFlip) this.hooks.onGravityFlip(); }
    else if (k === 'w') { if (this.hooks.onWind) this.hooks.onWind(); }
    else if (k === 'c') { if (this.hooks.onClear) this.hooks.onClear(); }
  }
}
