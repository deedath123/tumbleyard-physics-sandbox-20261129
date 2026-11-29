// Tumbleyard materials: every texture is drawn with canvas gradients and
// grain lines — no image files. One clear job: make each material read by eye.
import { COLORS } from './config.js';

export function woodPaint(ctx, b) {
  const g = ctx.createLinearGradient(-b.w / 2, -b.h / 2, b.w / 2, b.h / 2);
  g.addColorStop(0, '#c08a4e');
  g.addColorStop(0.5, COLORS.wood);
  g.addColorStop(1, COLORS.woodDark);
  ctx.fillStyle = g;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeStyle = 'rgba(90,55,20,0.55)';
  ctx.lineWidth = 1;
  const lines = Math.max(1, Math.floor(b.w / 26));
  for (let i = 1; i <= lines; i++) {
    const y = -b.h / 2 + (b.h * i) / (lines + 1);
    ctx.beginPath();
    ctx.moveTo(-b.w / 2 + 3, y);
    ctx.bezierCurveTo(-b.w / 6, y + 2, b.w / 6, y - 2, b.w / 2 - 3, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60,35,10,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
}

export function steelPaint(ctx, b) {
  const g = ctx.createLinearGradient(-b.w / 2, -b.h / 2, b.w / 2, b.h / 2);
  g.addColorStop(0, '#c3cedb');
  g.addColorStop(0.5, COLORS.steel);
  g.addColorStop(1, COLORS.steelDark);
  ctx.fillStyle = g;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeStyle = 'rgba(40,50,62,0.7)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    const x = -b.w / 2 + (b.w * i) / 3;
    ctx.beginPath(); ctx.moveTo(x, -b.h / 2); ctx.lineTo(x, b.h / 2); ctx.stroke();
  }
  ctx.strokeStyle = '#3d4753';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
  // rivets
  ctx.fillStyle = '#e8eef4';
  for (const [rx, ry] of [[-b.w / 2 + 6, -b.h / 2 + 6], [b.w / 2 - 6, -b.h / 2 + 6], [-b.w / 2 + 6, b.h / 2 - 6], [b.w / 2 - 6, b.h / 2 - 6]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

export function stonePaint(ctx, b) {
  const g = ctx.createLinearGradient(-b.w / 2, -b.h / 2, b.w / 2, b.h / 2);
  g.addColorStop(0, '#a9a9b0');
  g.addColorStop(1, '#6f6f78');
  ctx.fillStyle = g;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeStyle = 'rgba(50,50,58,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-b.w / 2, 0); ctx.lineTo(b.w / 2, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -b.h / 2); ctx.lineTo(0, b.h / 2); ctx.stroke();
  ctx.strokeStyle = '#4a4a52';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
}

export function goldPaint(ctx, b) {
  const g = ctx.createLinearGradient(-b.w / 2, -b.h / 2, b.w / 2, b.h / 2);
  g.addColorStop(0, '#ffe27a');
  g.addColorStop(0.45, COLORS.gold);
  g.addColorStop(1, '#b97d06');
  ctx.fillStyle = g;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.strokeStyle = '#8a5c00';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
  // star emblem
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cx = 0, cy = 0, R = Math.min(b.w, b.h) * 0.26, r = R * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
}

export function ballPaint(ctx, b, color) {
  const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, shade(color));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function wheelPaint(ctx, b) {
  ctx.fillStyle = '#20242b';
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.arc(0, 0, b.r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#20242b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.85);
    ctx.stroke();
  }
}

export function bombPaint(ctx, b) {
  ctx.fillStyle = '#22242a';
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(-b.r * 0.3, -b.r * 0.3, b.r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8c49a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -b.r); ctx.quadraticCurveTo(b.r * 0.5, -b.r * 1.4, b.r * 0.7, -b.r * 1.1); ctx.stroke();
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 70);
  const g = Math.max(0, ((n >> 8) & 255) - 70);
  const b = Math.max(0, (n & 255) - 70);
  return `rgb(${r},${g},${b})`;
}
