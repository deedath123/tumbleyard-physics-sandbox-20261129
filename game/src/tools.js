// Tumbleyard tools: the build/spawn toolbar. One clear job: turn a drag or
// click on the canvas into the part the selected tool makes.
import { GRID, COLORS } from './config.js';

export class Tools {
  constructor(world, audio) {
    this.world = world;
    this.audio = audio;
    this.active = 'beam';
    this.drag = null; // {tool, x0, y0, x1, y1, body, anchorBody, anchorPoint}
    this.mouseConstraint = null;
    this.grabbed = null;
    this.grabLocal = { x: 0, y: 0 };
    this.grabTarget = { x: 0, y: 0 };
  }
  select(id) { this.active = id; this.cancelDrag(); }
  snap(v, shift) { return shift ? Math.round(v / GRID) * GRID : v; }
  pointerDown(x, y, shift) {
    const w = this.world;
    const tool = this.active;
    if (tool === 'grab') {
      const b = w.engine.bodyAt(x, y);
      if (b) {
        this.grabbed = b;
        this.grabLocal = b.localPoint(x, y);
        this.grabTarget = { x, y };
        b.wake();
      }
      return;
    }
    if (tool === 'bomb') { w.detonate(x, y); this.audio.boom(); return; }
    if (tool === 'eraser') { if (w.removeAt(x, y)) this.audio.pop(); return; }
    if (tool === 'ball') { w.addBall(x, y, 24, COLORS.ballRed); this.audio.pop(); return; }
    if (tool === 'wheel') { w.addWheel(x, y, 26); this.audio.pop(); return; }
    if (tool === 'wreck') { w.addWreckingBall(x, y); this.audio.creak(); return; }
    // drag tools
    const sx = this.snap(x, shift), sy = this.snap(y, shift);
    this.drag = { tool, x0: sx, y0: sy, x1: sx, y1: sy, shift };
  }
  pointerMove(x, y, shift) {
    if (this.grabbed) { this.grabTarget = { x, y }; return; }
    if (!this.drag) return;
    this.drag.x1 = this.snap(x, shift);
    this.drag.y1 = this.snap(y, shift);
  }
  pointerUp(x, y, shift) {
    if (this.grabbed) {
      // fling: throw velocity from the last mouse motion is applied by input.js
      this.grabbed = null;
      return;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const x1 = this.snap(x, shift), y1 = this.snap(y, shift);
    const w = this.world;
    const dx = x1 - d.x0, dy = y1 - d.y0;
    if (d.tool === 'beam' || d.tool === 'plank') {
      if (Math.hypot(dx, dy) < 24) return;
      if (d.tool === 'beam') w.addBeam(d.x0, d.y0, x1, y1);
      else {
        const len = Math.hypot(dx, dy);
        w.addPlank((d.x0 + x1) / 2, (d.y0 + y1) / 2, len, 16, Math.atan2(dy, dx), 'wood');
      }
      this.audio.thud(0.4);
    } else if (d.tool === 'box') {
      const size = Math.max(24, Math.min(120, Math.max(Math.abs(dx), Math.abs(dy))));
      w.addBox((d.x0 + x1) / 2, (d.y0 + y1) / 2, size, 'wood', false);
      this.audio.thud(0.5);
    } else if (d.tool === 'spring' || d.tool === 'rope') {
      const b1 = w.engine.bodyAt(d.x0, d.y0);
      const b2 = w.engine.bodyAt(x1, y1);
      if (b1 && b2 && b1 !== b2) {
        if (d.tool === 'spring') w.addSpring(b1, { x: d.x0, y: d.y0 }, b2, { x: x1, y: y1 });
        else w.addRope(b1, { x: d.x0, y: d.y0 }, b2, { x: x1, y: y1 });
        this.audio.pop();
      }
    }
  }
  cancelDrag() { this.drag = null; this.grabbed = null; }
  // called every frame: steer the grabbed body toward the pointer, fast
  // enough to feel like holding it, soft enough to keep the throw honest
  updateGrab(dt) {
    const b = this.grabbed;
    if (!b) return;
    const p = b.worldPoint(this.grabLocal.x, this.grabLocal.y);
    const dx = this.grabTarget.x - p.x, dy = this.grabTarget.y - p.y;
    const clamp = (v) => Math.max(-900, Math.min(900, v));
    const tx = clamp(dx * 10), ty = clamp(dy * 10);
    const s = Math.min(1, dt * 12);
    b.vx += (tx - b.vx) * s;
    b.vy += (ty - b.vy) * s;
    b.angVel *= 0.9;
  }
  drawGhost(ctx) {
    const d = this.drag;
    if (!d) return;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(20,40,60,0.85)';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    if (d.tool === 'beam' || d.tool === 'plank' || d.tool === 'spring' || d.tool === 'rope') {
      ctx.beginPath(); ctx.moveTo(d.x0, d.y0); ctx.lineTo(d.x1, d.y1); ctx.stroke();
      const len = Math.round(Math.hypot(d.x1 - d.x0, d.y1 - d.y0));
      ctx.setLineDash([]);
      ctx.fillStyle = '#14324a';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${len}px`, (d.x0 + d.x1) / 2 + 8, (d.y0 + d.y1) / 2 - 8);
    } else if (d.tool === 'box') {
      const size = Math.max(24, Math.min(120, Math.max(Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0))));
      ctx.strokeRect((d.x0 + d.x1) / 2 - size / 2, (d.y0 + d.y1) / 2 - size / 2, size, size);
    }
    ctx.restore();
  }
}
