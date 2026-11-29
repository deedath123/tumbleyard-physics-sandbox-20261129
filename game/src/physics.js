// Tumbleyard physics engine, written from scratch for this game.
// One clear job: rigid bodies (circles + rectangles), collisions, constraints,
// breakable joints, mouse springs, sleeping. No library, no vendored engine.
import { WORLD } from './config.js';

// Velocity-solve passes per substep: 12 is what it takes for a two-point
// face contact to agree it is at rest, so stacks stop creeping.
const VELOCITY_ITERATIONS = 12;

export function vec(x = 0, y = 0) { return { x, y }; }
export function vAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vScale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vDot(a, b) { return a.x * b.x + a.y * b.y; }
export function vLen(a) { return Math.hypot(a.x, a.y); }
export function vNorm(a) {
  const l = vLen(a);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
}
export function vCross(a, b) { return a.x * b.y - a.y * b.x; }
export function pairKey(a, b) {
  return a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
}
export function vRotate(a, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

let nextBodyId = 1;

export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.shape = opts.shape; // 'circle' | 'rect'
    this.x = opts.x; this.y = opts.y;
    this.angle = opts.angle || 0;
    this.vx = 0; this.vy = 0; this.angVel = 0;
    this.w = opts.w || 0; this.h = opts.h || 0;
    this.r = opts.r || 0;
    this.material = opts.material || 'wood';
    this.restitution = opts.restitution ?? 0.15;
    this.friction = opts.friction ?? 0.45;
    this.isStatic = !!opts.isStatic;
    this.isGold = !!opts.isGold;
    this.label = opts.label || '';
    this.sleeping = false;
    this.sleepTimer = 0;
    this.broken = false;
    this.stress = 0; // 0..1, how close a joint on this body is to snapping
    const area = this.shape === 'circle'
      ? Math.PI * this.r * this.r
      : this.w * this.h;
    const density = opts.density ?? 0.0012;
    this.mass = this.isStatic ? Infinity : Math.max(0.5, area * density);
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    if (this.shape === 'circle') {
      this.inertia = this.isStatic ? Infinity : 0.5 * this.mass * this.r * this.r;
    } else {
      this.inertia = this.isStatic ? Infinity : (this.mass * (this.w * this.w + this.h * this.h)) / 12;
    }
    this.invInertia = this.isStatic ? 0 : 1 / this.inertia;
  }
  localPoint(wx, wy) {
    const d = vRotate({ x: wx - this.x, y: wy - this.y }, -this.angle);
    return d;
  }
  worldPoint(lx, ly) {
    const d = vRotate({ x: lx, y: ly }, this.angle);
    return { x: this.x + d.x, y: this.y + d.y };
  }
  corners() {
    const hw = this.w / 2, hh = this.h / 2;
    return [
      this.worldPoint(-hw, -hh), this.worldPoint(hw, -hh),
      this.worldPoint(hw, hh), this.worldPoint(-hw, hh),
    ];
  }
  pointVelocity(px, py) {
    const r = { x: px - this.x, y: py - this.y };
    return { x: this.vx - this.angVel * r.y, y: this.vy + this.angVel * r.x };
  }
  applyImpulse(ix, iy, px, py) {
    if (this.isStatic) return;
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
    const r = { x: px - this.x, y: py - this.y };
    this.angVel += vCross(r, { x: ix, y: iy }) * this.invInertia;
  }
  wake() { this.sleeping = false; this.sleepTimer = 0; }
}

export class Constraint {
  // A pin / spring / rope between a local point on body a and one on body b.
  // b may be null for a world anchor.
  constructor(opts) {
    this.type = opts.type || 'pin'; // pin | spring | rope
    this.a = opts.a; this.b = opts.b || null;
    this.ax = opts.ax || 0; this.ay = opts.ay || 0;
    this.bx = opts.bx || 0; this.by = opts.by || 0;
    this.anchorX = opts.anchorX ?? null; this.anchorY = opts.anchorY ?? null;
    const pa = this.a.worldPoint(this.ax, this.ay);
    const pb = this.b ? this.b.worldPoint(this.bx, this.by) : { x: this.anchorX, y: this.anchorY };
    this.restLength = opts.restLength ?? vLen(vSub(pb, pa));
    this.breakAt = opts.breakAt ?? 0; // stretch ratio that snaps it (0 = unbreakable)
    this.stiffness = opts.stiffness ?? 1;
    this.broken = false;
    this.stress = 0;
    this.slack = opts.slack ?? 0; // rope: only pulls when longer than rest + slack
  }
  worldA() { return this.a.worldPoint(this.ax, this.ay); }
  worldB() {
    return this.b ? this.b.worldPoint(this.bx, this.by) : { x: this.anchorX, y: this.anchorY };
  }
}

export class Engine {
  constructor() {
    this.bodies = [];
    this.constraints = [];
    this.noCollide = new Set();
    this.gravity = { x: 0, y: WORLD.gravity };
    this.wind = 0;
    this.time = 0;
    this.onImpact = null; // (strength, x, y) => void
    this.onBreak = null; // (constraint, x, y) => void
  }
  addBody(b) { this.bodies.push(b); return b; }
  removeBody(b) {
    this.bodies = this.bodies.filter((x) => x !== b);
    this.constraints = this.constraints.filter((c) => c.a !== b && c.b !== b);
  }
  addConstraint(c) {
    this.constraints.push(c);
    // bodies joined by a joint never collide with each other: the joint, not
    // the collision solver, decides where they sit relative to one another
    if (c.b) {
      this.noCollide.add(pairKey(c.a, c.b));
    }
    return c;
  }
  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.isStatic);
    this.constraints = [];
    this.noCollide.clear();
  }
  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.isStatic || b.broken) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
      } else {
        const l = b.localPoint(x, y);
        if (Math.abs(l.x) <= b.w / 2 + 4 && Math.abs(l.y) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }
  blast(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const d = vSub({ x: b.x, y: b.y }, { x, y });
      const dist = vLen(d);
      if (dist > radius + (b.r || Math.max(b.w, b.h) / 2)) continue;
      const dir = dist < 1 ? { x: 0, y: -1 } : vNorm(d);
      const fall = 1 - Math.min(1, dist / radius);
      const imp = power * fall;
      b.wake();
      b.applyImpulse(dir.x * imp, dir.y * imp - imp * 0.35, b.x, b.y);
      b.angVel += (Math.random() - 0.5) * 6 * fall;
    }
  }
  step(dt) {
    const sub = WORLD.substeps;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
    this.time += dt;
  }
  substep(h) {
    for (const b of this.bodies) {
      if (b.isStatic || b.sleeping) continue;
      b.vy += this.gravity.y * h;
      b.vx += (this.gravity.x + this.wind) * h;
      b.vx *= 0.999; b.vy *= 0.999; b.angVel *= 0.999;
    }
    for (let i = 0; i < WORLD.constraintIterations; i++) {
      for (const c of this.constraints) this.solveConstraint(c);
    }
    for (const b of this.bodies) {
      if (b.isStatic || b.sleeping) continue;
      b.x += b.vx * h; b.y += b.vy * h; b.angle += b.angVel * h;
    }
    this.collide();
    this.updateSleep(h);
    // breakable joints: measure stretch after the solve. Pins join coincident
    // points (restLength ~ 0), so their stretch is the separation in pixels;
    // longer joints measure stretch as a ratio of their rest length.
    for (const c of this.constraints) {
      if (c.broken || !c.breakAt) { c.stress = 0; continue; }
      const pa = c.worldA(), pb = c.worldB();
      const dist = vLen(vSub(pb, pa));
      const stretch = c.restLength > 1
        ? Math.abs(dist - c.restLength) / c.restLength
        : dist;
      c.stress = Math.min(1, stretch / c.breakAt);
      if (stretch > c.breakAt) {
        c.broken = true;
        if (this.onBreak) this.onBreak(c, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
      }
    }
    this.constraints = this.constraints.filter((c) => !c.broken);
  }
  solveConstraint(c) {
    if (c.broken || c.a.broken || (c.b && c.b.broken)) return;
    const pa = c.worldA(), pb = c.worldB();
    const delta = vSub(pb, pa);
    const dist = vLen(delta);
    if (dist < 1e-6) return;
    const n = vScale(delta, 1 / dist);
    let err = dist - c.restLength;
    if (c.type === 'rope') {
      if (dist <= c.restLength + c.slack) return;
      err = dist - (c.restLength + c.slack);
    }
    const k = c.type === 'spring' ? 0.25 * c.stiffness : 0.9 * c.stiffness;
    const a = c.a, b = c.b;
    const wA = a.invMass, wB = b ? b.invMass : 0;
    const wSum = wA + wB;
    if (wSum === 0) return;
    const corr = vScale(n, (err * k) / wSum);
    if (!a.isStatic) { a.x += corr.x * wA; a.y += corr.y * wA; }
    if (b && !b.isStatic) { b.x -= corr.x * wB; b.y -= corr.y * wB; }
  }
  collide() {
    const bs = this.bodies;
    const hits = [];
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      if (a.broken) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j];
        if (b.broken) continue;
        if (a.isStatic && b.isStatic) continue;
        if (this.noCollide.has(pairKey(a, b))) continue;
        const hit = this.pair(a, b);
        if (hit) {
          hits.push({ a, b, hit });
          this.positionalCorrect(a, b, hit);
        }
      }
    }
    // velocity solve, iterated: one pass leaves a residual torque on a
    // two-point face contact (the first point's impulse moves the second
    // point), so the passes repeat until both points agree the contact is
    // at rest — that is what keeps a stack standing instead of spinning up
    for (let iter = 0; iter < VELOCITY_ITERATIONS; iter++) {
      for (const { a, b, hit } of hits) this.velocitySolve(a, b, hit, iter === 0);
    }
  }
  pair(a, b) {
    if (a.shape === 'circle' && b.shape === 'circle') return this.circleCircle(a, b);
    // circleRect returns the normal from the rect toward the circle; the hit
    // normal must point from a toward b, so negate in the circle-first case.
    if (a.shape === 'circle' && b.shape === 'rect') {
      const h = this.circleRect(a, b);
      if (h) return { nx: -h.nx, ny: -h.ny, depth: h.depth, points: h.points };
      return null;
    }
    if (a.shape === 'rect' && b.shape === 'circle') return this.circleRect(b, a);
    return this.rectRect(a, b);
  }
  circleCircle(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist < 1e-9) return null;
    return { nx: dx / dist, ny: dy / dist, depth: min - dist, points: [{ px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 }] };
  }
  circleRect(c, r) {
    const l = r.localPoint(c.x, c.y);
    const cx = Math.max(-r.w / 2, Math.min(r.w / 2, l.x));
    const cy = Math.max(-r.h / 2, Math.min(r.h / 2, l.y));
    const closest = r.worldPoint(cx, cy);
    const dx = c.x - closest.x, dy = c.y - closest.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= c.r) {
      // circle centre inside the rect: push out along the smallest penetration axis
      const inside = Math.abs(l.x) < r.w / 2 && Math.abs(l.y) < r.h / 2;
      if (!inside) return null;
      const px = r.w / 2 - Math.abs(l.x), py = r.h / 2 - Math.abs(l.y);
      if (px < py) {
        const s = l.x >= 0 ? 1 : -1;
        const n = vRotate({ x: s, y: 0 }, r.angle);
        return { nx: n.x, ny: n.y, depth: px + c.r, points: [{ px: c.x, py: c.y }] };
      }
      const s = l.y >= 0 ? 1 : -1;
      const n = vRotate({ x: 0, y: s }, r.angle);
      return { nx: n.x, ny: n.y, depth: py + c.r, points: [{ px: c.x, py: c.y }] };
    }
    if (dist < 1e-9) return { nx: 0, ny: -1, depth: c.r, points: [{ px: c.x, py: c.y }] };
    return { nx: dx / dist, ny: dy / dist, depth: c.r - dist, points: [{ px: closest.x, py: closest.y }] };
  }
  rectRect(a, b) {
    const axes = [];
    for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
      axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
    }
    const ca = a.corners(), cb = b.corners();
    let minOverlap = Infinity, minAxis = null;
    for (const ax of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of ca) { const d = vDot(p, ax); minA = Math.min(minA, d); maxA = Math.max(maxA, d); }
      for (const p of cb) { const d = vDot(p, ax); minB = Math.min(minB, d); maxB = Math.max(maxB, d); }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return null;
      if (overlap < minOverlap) { minOverlap = overlap; minAxis = ax; }
    }
    const toB = vSub({ x: b.x, y: b.y }, { x: a.x, y: a.y });
    if (vDot(toB, minAxis) < 0) minAxis = vScale(minAxis, -1);
    // two contact points, at the ends of the overlap interval along the
    // contact tangent: a face resting on a face gets a counter-torque at
    // each end, so a stack stands instead of spinning off one point
    const tangent = { x: -minAxis.y, y: minAxis.x };
    // interval where the two faces actually overlap, from the corners
    let lo = -Infinity, hi = Infinity;
    for (const corners of [ca, cb]) {
      let cMin = Infinity, cMax = -Infinity;
      for (const p of corners) { const t = vDot(p, tangent); cMin = Math.min(cMin, t); cMax = Math.max(cMax, t); }
      lo = Math.max(lo, cMin); hi = Math.min(hi, cMax);
    }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const midT = vDot(mid, tangent);
    const points = [];
    if (hi - lo < 4) {
      points.push({ px: mid.x, py: mid.y });
    } else {
      for (const t of [lo + 2, hi - 2]) {
        points.push({
          px: mid.x + tangent.x * (t - midT),
          py: mid.y + tangent.y * (t - midT),
        });
      }
    }
    return { nx: minAxis.x, ny: minAxis.y, depth: minOverlap, points };
  }
  positionalCorrect(a, b, hit) {
    const { nx, ny, depth } = hit;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) return;
    // only past a small slop, and not all at once, so a resting stack
    // settles instead of jittering itself apart
    const corrDepth = Math.max(0, depth - 0.5) * 0.8;
    const corr = corrDepth / wSum;
    if (!a.isStatic) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
    if (!b.isStatic) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }
  }
  velocitySolve(a, b, hit, report) {
    const { nx, ny, points } = hit;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) return;
    let maxImpact = 0;
    for (const pt of points) {
      const { px, py } = pt;
      // relative velocity at contact, fresh each point and each iteration
      const va = a.pointVelocity(px, py), vb = b.pointVelocity(px, py);
      const rv = vSub(vb, va);
      const vn = vDot(rv, { x: nx, y: ny });
      const impact = -vn;
      if (impact > maxImpact) maxImpact = impact;
      if (vn < 0) {
        // restitution only for a real hit: a resting contact is inelastic,
        // or every substep's gravity tap bounces the stack apart
        const e = impact > 60 ? Math.min(a.restitution, b.restitution) : 0;
        const ra = { x: px - a.x, y: py - a.y }, rb = { x: px - b.x, y: py - b.y };
        const raCn = vCross(ra, { x: nx, y: ny }), rbCn = vCross(rb, { x: nx, y: ny });
        const denom = wSum + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
        const jn = (-(1 + e) * vn) / denom;
        const imp = { x: nx * jn, y: ny * jn };
        a.applyImpulse(-imp.x, -imp.y, px, py);
        b.applyImpulse(imp.x, imp.y, px, py);
        // friction, against the velocity as it stands after the normal hit
        const va2 = a.pointVelocity(px, py), vb2 = b.pointVelocity(px, py);
        const rv2 = vSub(vb2, va2);
        const tx = -ny, ty = nx;
        const vt = vDot(rv2, { x: tx, y: ty });
        const mu = Math.sqrt(a.friction * b.friction);
        const jt = Math.max(-mu * jn, Math.min(mu * jn, -vt / denom));
        a.applyImpulse(-tx * jt, -ty * jt, px, py);
        b.applyImpulse(tx * jt, ty * jt, px, py);
      }
    }
    if (report) {
      if (maxImpact > 90 && this.onImpact) {
        const c = points[0];
        this.onImpact(maxImpact, c.px, c.py);
      }
      if (maxImpact > 30) { a.wake(); b.wake(); }
    }
  }
  updateSleep(h) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 3 && Math.abs(b.angVel) < 0.3 && b.y < WORLD.groundY + 40) {
        b.sleepTimer += h;
        if (b.sleepTimer > 0.8) {
          b.sleeping = true; b.vx = 0; b.vy = 0; b.angVel = 0;
        }
      } else {
        b.sleepTimer = 0;
      }
    }
  }
}
