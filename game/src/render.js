// Tumbleyard render: everything the player sees on the canvas.
// One clear job: draw the sky, the yard, the bodies, the joints and the dust.
import { WORLD, COLORS } from './config.js';
import { woodPaint, steelPaint, stonePaint, goldPaint, ballPaint, wheelPaint, bombPaint } from './materials.js';

export class Renderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: (i * 197) % 1280, y: 40 + (i * 53) % 160, s: 0.7 + ((i * 37) % 10) / 14, v: 4 + (i % 3) * 2 });
    }
  }
  draw(dt, sceneLabel) {
    const ctx = this.ctx;
    const w = this.world;
    ctx.save();
    if (w.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
    }
    this.drawSky(ctx, dt);
    this.drawGround(ctx);
    if (w.targetZone) this.drawTargetZone(ctx, w.targetZone);
    this.drawConstraints(ctx);
    this.drawBodies(ctx);
    this.drawParticles(ctx);
    ctx.restore();
    if (sceneLabel) this.drawSceneLabel(ctx, sceneLabel);
  }
  drawSky(ctx, dt) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(0.55, COLORS.skyMid);
    g.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, WORLD.width + 40, WORLD.height + 40);
    // sun
    const sg = ctx.createRadialGradient(1120, 90, 10, 1120, 90, 90);
    sg.addColorStop(0, 'rgba(255,244,180,0.95)');
    sg.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(1010, -20, 220, 220);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath(); ctx.arc(1120, 90, 34, 0, Math.PI * 2); ctx.fill();
    // drifting clouds
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > WORLD.width + 90) c.x = -90;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 36 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 36 * c.s, c.y + 7, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // distant hills
    ctx.fillStyle = 'rgba(120,170,110,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD.groundY);
    ctx.quadraticCurveTo(220, WORLD.groundY - 130, 480, WORLD.groundY);
    ctx.quadraticCurveTo(760, WORLD.groundY - 90, 1040, WORLD.groundY);
    ctx.quadraticCurveTo(1180, WORLD.groundY - 60, 1280, WORLD.groundY);
    ctx.lineTo(1280, WORLD.groundY);
    ctx.lineTo(0, WORLD.groundY);
    ctx.fill();
  }
  drawGround(ctx) {
    const g = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.height);
    g.addColorStop(0, COLORS.groundTop);
    g.addColorStop(1, COLORS.ground);
    ctx.fillStyle = g;
    ctx.fillRect(-20, WORLD.groundY, WORLD.width + 40, WORLD.height - WORLD.groundY + 20);
    ctx.fillStyle = '#6d5433';
    ctx.fillRect(-20, WORLD.groundY, WORLD.width + 40, 5);
    // grass tufts
    ctx.strokeStyle = '#5d7a3a';
    ctx.lineWidth = 2;
    for (let x = 14; x < WORLD.width; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, WORLD.groundY + 2);
      ctx.lineTo(x - 4, WORLD.groundY - 9);
      ctx.moveTo(x + 6, WORLD.groundY + 2);
      ctx.lineTo(x + 9, WORLD.groundY - 8);
      ctx.stroke();
    }
  }
  drawTargetZone(ctx, z) {
    const pulse = 0.5 + 0.3 * Math.sin(performance.now() / 300);
    ctx.save();
    ctx.fillStyle = `rgba(245,184,30,${0.25 + pulse * 0.2})`;
    ctx.fillRect(z.x - z.w / 2, z.y - 46, z.w, 46);
    ctx.strokeStyle = '#f5b81e';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(z.x - z.w / 2, z.y - 46, z.w, 46);
    ctx.setLineDash([]);
    ctx.fillStyle = '#7a5200';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET ZONE', z.x, z.y - 18);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  drawConstraints(ctx) {
    for (const c of this.world.engine.constraints) {
      const a = c.worldA(), b = c.worldB();
      ctx.save();
      if (c.type === 'spring') {
        ctx.strokeStyle = '#3d4753';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 12;
        const dx = (b.x - a.x) / segs, dy = (b.y - a.y) / segs;
        const nx = -dy, ny = dx;
        const nl = Math.hypot(nx, ny) || 1;
        ctx.moveTo(a.x, a.y);
        for (let i = 1; i < segs; i++) {
          const off = (i % 2 === 0 ? 7 : -7);
          ctx.lineTo(a.x + dx * i + (nx / nl) * off, a.y + dy * i + (ny / nl) * off);
        }
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (c.type === 'rope') {
        ctx.strokeStyle = '#8a6f3f';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y);
        const sag = Math.max(0, (Math.hypot(b.x - a.x, b.y - a.y) - c.restLength) * 0 + 8);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y);
        ctx.stroke();
      } else if (c.type === 'pin') {
        // pins are drawn as small bolts at the joint
        ctx.fillStyle = '#2c3440';
        ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // stress creak: joints near snapping flash red
    for (const c of this.world.engine.constraints) {
      if (c.stress > 0.45) {
        const a = c.worldA(), b = c.worldB();
        ctx.save();
        ctx.strokeStyle = `rgba(255,40,20,${0.35 + c.stress * 0.6})`;
        ctx.lineWidth = 2 + c.stress * 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.restore();
      }
    }
  }
  drawBodies(ctx) {
    for (const b of this.world.engine.bodies) {
      if (b.broken) continue;
      // the ground slab is drawn by drawGround, not here — and this skip
      // must come before ctx.save(), or its transform leaks onto every
      // body drawn after it
      if (b.isStatic && b.y > WORLD.groundY) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.isStatic) {
        stonePaint(ctx, b);
      } else if (b.shape === 'circle') {
        if (b.material === 'wheel') wheelPaint(ctx, b);
        else if (b.material === 'steel') { ballPaint(ctx, b, '#7d8a99'); }
        else ballPaint(ctx, b, b.color || COLORS.ballRed);
      } else if (b.material === 'gold') goldPaint(ctx, b);
      else if (b.material === 'steel') steelPaint(ctx, b);
      else if (b.material === 'stone') stonePaint(ctx, b);
      else woodPaint(ctx, b);
      // the cart's wheels: painted on its lower corners, spinning as it rolls
      if (b.label === 'cart') {
        const spin = b.x / 11;
        for (const wx of [-18, 18]) {
          ctx.save();
          ctx.translate(wx, 12);
          ctx.fillStyle = '#20242b';
          ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#c8ccd2';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(Math.cos(spin) * 9, Math.sin(spin) * 9);
          ctx.lineTo(-Math.cos(spin) * 9, -Math.sin(spin) * 9);
          ctx.moveTo(Math.cos(spin + Math.PI / 2) * 9, Math.sin(spin + Math.PI / 2) * 9);
          ctx.lineTo(-Math.cos(spin + Math.PI / 2) * 9, -Math.sin(spin + Math.PI / 2) * 9);
          ctx.stroke();
          ctx.restore();
        }
      }
      // stress flash on bodies whose joints are about to snap
      if (b.stress > 0.5) {
        ctx.globalAlpha = (b.stress - 0.5) * 0.9;
        ctx.fillStyle = '#ff2814';
        if (b.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }
  drawParticles(ctx) {
    for (const p of this.world.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }
  drawSceneLabel(ctx, label) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,30,50,0.72)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 24;
    ctx.beginPath();
    ctx.roundRect(14, 14, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.fillText(label, 26, 34);
    ctx.restore();
  }
}
