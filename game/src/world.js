// Tumbleyard world: owns the engine, the yard (ground, walls, sky props),
// particles, screen shake and score. One clear job: the state the game plays in.
import { Body, Constraint, Engine } from './physics.js';
import { WORLD, SCORE, COLORS } from './config.js';

export class World {
  constructor() {
    this.engine = new Engine();
    this.particles = [];
    this.shake = 0;
    this.score = 0;
    this.brokenCount = 0;
    this.toppledGold = 0;
    this.ballsUsed = 0;
    this.bombsUsed = 0;
    this.partsPlaced = 0;
    this.mode = 'free'; // 'free' | 'contract'
    this.buildStatic();
    this.engine.onImpact = (strength, x, y) => this.impact(strength, x, y);
    this.engine.onBreak = (c, x, y) => this.jointBroke(c, x, y);
  }
  buildStatic() {
    const g = new Body({ shape: 'rect', x: WORLD.width / 2, y: WORLD.groundY + 40, w: WORLD.width + 400, h: 80, isStatic: true, material: 'stone' });
    this.engine.addBody(g);
    const left = new Body({ shape: 'rect', x: -20, y: WORLD.height / 2, w: 40, h: WORLD.height * 2, isStatic: true, material: 'stone' });
    const right = new Body({ shape: 'rect', x: WORLD.width + 20, y: WORLD.height / 2, w: 40, h: WORLD.height * 2, isStatic: true, material: 'stone' });
    this.engine.addBody(left); this.engine.addBody(right);
  }
  reset() {
    this.engine.clearDynamic();
    this.particles = [];
    this.shake = 0; this.score = 0; this.brokenCount = 0;
    this.toppledGold = 0; this.ballsUsed = 0; this.bombsUsed = 0; this.partsPlaced = 0;
  }
  step(dt) {
    this.engine.step(dt);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt;
      p.life -= dt; p.rot += p.spin * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake = Math.max(0, this.shake - dt * 26);
  }
  impact(strength, x, y) {
    const s = Math.min(1, strength / 500);
    this.shake = Math.min(14, this.shake + s * 7);
    const n = Math.min(14, 3 + Math.floor(s * 10));
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 260 * s, vy: -Math.random() * 220 * s - 40,
        life: 0.4 + Math.random() * 0.5, maxLife: 0.9, size: 2 + Math.random() * 4,
        color: Math.random() < 0.5 ? '#d8c49a' : '#b9a06a', rot: Math.random() * 6, spin: (Math.random() - 0.5) * 10,
      });
    }
  }
  jointBroke(c, x, y) {
    this.brokenCount++;
    this.score += SCORE.structureBroken;
    this.shake = Math.min(14, this.shake + 5);
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 200,
        life: 0.5 + Math.random() * 0.5, maxLife: 1, size: 2 + Math.random() * 5,
        color: i % 3 === 0 ? '#ff5a3c' : '#8a6b46', rot: Math.random() * 6, spin: (Math.random() - 0.5) * 12,
      });
    }
  }
  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 320 - 30,
        life: 0.5 + Math.random() * 0.6, maxLife: 1.1, size: 2 + Math.random() * 5,
        color, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 12,
      });
    }
  }
  // ---- spawners (every part the player can place) ----
  addPlank(x, y, w, h, angle = 0, material = 'wood', isStatic = false) {
    const b = new Body({ shape: 'rect', x, y, w, h, angle, material, restitution: 0.1, friction: 0.55, isStatic });
    this.engine.addBody(b); this.partsPlaced++;
    return b;
  }
  addBox(x, y, size, material = 'wood', gold = false, isStatic = false) {
    const b = new Body({ shape: 'rect', x, y, w: size, h: size, material: gold ? 'gold' : material, isGold: gold, restitution: 0.12, friction: 0.5, isStatic });
    this.engine.addBody(b); this.partsPlaced++;
    return b;
  }
  addBall(x, y, r, color = COLORS.ballRed) {
    const b = new Body({ shape: 'circle', x, y, r, material: 'ball', restitution: 0.72, friction: 0.25, density: 0.0009 });
    b.color = color;
    this.engine.addBody(b); this.partsPlaced++;
    return b;
  }
  addWheel(x, y, r) {
    const b = new Body({ shape: 'circle', x, y, r, material: 'wheel', restitution: 0.25, friction: 0.12, density: 0.0011 });
    this.engine.addBody(b); this.partsPlaced++;
    return b;
  }
  addBeam(x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.max(30, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const beam = this.addPlank(cx, cy, len, 14, angle, 'wood');
    // pin each end to every solid body it overlaps, so beams join structures
    // (and two beams sharing one mast point join each other, not collide)
    for (const [ex, ey, lx] of [[x1, y1, -len / 2], [x2, y2, len / 2]]) {
      for (const other of this.engine.bodies) {
        if (other === beam || other.broken) continue;
        if (!this.overlaps(other, ex, ey, 16)) continue;
        const lp = other.localPoint(ex, ey);
        this.engine.addConstraint(new Constraint({
          type: 'pin', a: beam, b: other, ax: lx, ay: 0, bx: lp.x, by: lp.y, breakAt: 12,
        }));
      }
    }
    return beam;
  }
  overlaps(b, x, y, pad) {
    if (b.shape === 'circle') return Math.hypot(x - b.x, y - b.y) <= b.r + pad;
    const l = b.localPoint(x, y);
    return Math.abs(l.x) <= b.w / 2 + pad && Math.abs(l.y) <= b.h / 2 + pad;
  }
  addSpring(b1, p1, b2, p2) {
    const c = new Constraint({
      type: 'spring', a: b1, b: b2,
      ax: b1.localPoint(p1.x, p1.y).x, ay: b1.localPoint(p1.x, p1.y).y,
      bx: b2.localPoint(p2.x, p2.y).x, by: b2.localPoint(p2.x, p2.y).y,
      stiffness: 1, breakAt: 0,
    });
    this.engine.addConstraint(c); this.partsPlaced++;
    return c;
  }
  addRope(b1, p1, b2, p2) {
    const c = new Constraint({
      type: 'rope', a: b1, b: b2,
      ax: b1.localPoint(p1.x, p1.y).x, ay: b1.localPoint(p1.x, p1.y).y,
      bx: b2.localPoint(p2.x, p2.y).x, by: b2.localPoint(p2.x, p2.y).y,
      slack: 6, breakAt: 0.8,
    });
    this.engine.addConstraint(c); this.partsPlaced++;
    return c;
  }
  addWreckingBall(x, y) {
    const anchorY = 40;
    const ball = new Body({ shape: 'circle', x, y: Math.max(y, anchorY + 60), r: 34, material: 'steel', restitution: 0.2, friction: 0.4, density: 0.004 });
    ball.color = '#5d6b7a';
    this.engine.addBody(ball);
    const c = new Constraint({
      type: 'rope', a: ball, b: null, ax: 0, ay: -34, anchorX: x, anchorY, slack: 0, breakAt: 0,
    });
    c.restLength = Math.max(40, ball.y - anchorY);
    this.engine.addConstraint(c);
    this.ballsUsed++;
    this.score += SCORE.wreckingBallUsed;
    return ball;
  }
  detonate(x, y) {
    this.bombsUsed++;
    this.score += SCORE.bombUsed;
    this.engine.blast(x, y, 190, 1800);
    this.shake = Math.min(16, this.shake + 10);
    this.burst(x, y, '#ff7a3c', 26);
    this.burst(x, y, '#3c3c46', 14);
    this.burst(x, y, '#ffd23c', 10);
  }
  removeAt(x, y) {
    const b = this.engine.bodyAt(x, y);
    if (b) { this.engine.removeBody(b); return true; }
    return false;
  }
  goldOnGround() {
    // gold blocks that have toppled off their perch onto the actual ground
    // (a box still on the tower platform sits higher than this line)
    let n = 0;
    for (const b of this.engine.bodies) {
      if (b.isGold && !b.broken && b.y > WORLD.groundY - 35) n++;
    }
    return n;
  }
  countGold() {
    return this.engine.bodies.filter((b) => b.isGold && !b.broken).length;
  }
}
