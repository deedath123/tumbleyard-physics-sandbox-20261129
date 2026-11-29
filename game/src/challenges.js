// Tumbleyard demolition contracts: goals beyond free play, with stars.
// One clear job: set each contract up, and judge when it is done.
import { WORLD } from './config.js';

export const CONTRACTS = [
  {
    id: 'tower',
    name: 'Contract 1 — Topple the Gold Tower',
    brief: 'Knock every gold block off the tower platform. 3 stars: 1 wrecking ball. 2 stars: 2 balls. 1 star: 3 balls.',
    setup(world) {
      world.reset();
      // stone platform + gold tower (platform is fixed to the yard).
      // A wide pyramid, gold across the top row: no single-column stack,
      // so it stands until the player knocks it down.
      world.addPlank(320, WORLD.groundY - 14, 260, 28, 0, 'stone', true);
      let y = WORLD.groundY - 28;
      for (const row of [0, 1, 2, 3]) {
        const n = row < 2 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const x = 320 + (i - (n - 1) / 2) * 46;
          world.addBox(x, y - 23, 44, 'wood', row === 3);
        }
        y -= 46;
      }
      world.contractState = { goldStart: world.countGold(), ballsAtStart: world.ballsUsed };
    },
    check(world) {
      const total = world.contractState.goldStart;
      const toppled = world.goldOnGround();
      const balls = world.ballsUsed - world.contractState.ballsAtStart;
      const done = toppled >= total;
      const stars = done ? (balls <= 1 ? 3 : balls <= 2 ? 2 : 1) : 0;
      return {
        done, stars,
        progress: `Gold toppled: ${toppled}/${total} · Wrecking balls: ${balls}`,
      };
    },
  },
  {
    id: 'bridge',
    name: 'Contract 2 — Bridge the Gap',
    brief: 'Build a bridge over the gap so the cart rolls to the far side. 3 stars: bridge holds with ≤4 parts. 2 stars: ≤8 parts.',
    setup(world) {
      world.reset();
      // two fixed cliffs with a gap between x=560 and x=760
      world.addPlank(280, WORLD.groundY - 14, 560, 28, 0, 'stone', true);
      world.addPlank(1020, WORLD.groundY - 14, 520, 28, 0, 'stone', true);
      // the cart: one steel body that glides on near-frictionless skids,
      // with wheels painted on (see render.js) that spin as it rolls
      const cart = world.addBox(180, WORLD.groundY - 51, 46, 'steel');
      cart.label = 'cart';
      cart.friction = 0.0005; // near-frictionless skids: friction at the
      // bottom face torques the cart nose-down, and a dug-in corner catches
      // on any seam — near-zero friction keeps it level and gliding
      // give the cart a gentle push once the player builds
      world.contractState = { partsAtStart: world.partsPlaced, cart, pushed: false, startX: 180 };
    },
    check(world) {
      const s = world.contractState;
      if (!s.pushed && world.partsPlaced > s.partsAtStart) {
        s.pushed = true;
        s.cart.vx = 280; s.cart.wake(); // a firm shove: air drag eats ~11%/s,
        // so 220 barely cleared x=900 — 280 crosses with margin
      }
      const done = s.cart.x > 900 && s.cart.y < WORLD.groundY + 10;
      const parts = world.partsPlaced - s.partsAtStart;
      const stars = done ? (parts <= 4 ? 3 : parts <= 8 ? 2 : 1) : 0;
      return {
        done, stars,
        progress: `Cart at x=${Math.round(s.cart.x)} · Parts used: ${parts}`,
      };
    },
  },
  {
    id: 'crate',
    name: 'Contract 3 — Drop the Golden Crate',
    brief: 'Drop the golden crate into the glowing target zone. 3 stars: first try, no bombs. 2 stars: ≤1 bomb.',
    setup(world) {
      world.reset();
      // a fixed shelf high on the left, a target zone on the ground right
      world.addPlank(220, 300, 220, 20, 0, 'steel', true);
      world.addPlank(150, 470, 16, 340, 0, 'steel', true);
      world.addBox(220, 300 - 34, 56, 'wood', true);
      world.addBox(220, 300 - 90, 44, 'wood', false);
      world.targetZone = { x: 880, y: WORLD.groundY - 8, w: 220, h: 16 };
      world.contractState = { bombsAtStart: world.bombsUsed };
    },
    check(world) {
      const z = world.targetZone;
      let inside = false;
      for (const b of world.engine.bodies) {
        if (b.isGold && !b.broken && Math.abs(b.x - z.x) < z.w / 2 && b.y > z.y - 70 && b.y < WORLD.groundY + 5) {
          inside = true;
        }
      }
      const bombs = world.bombsUsed - world.contractState.bombsAtStart;
      const done = inside;
      const stars = done ? (bombs === 0 ? 3 : bombs <= 1 ? 2 : 1) : 0;
      return {
        done, stars,
        progress: `Bombs used: ${bombs} · Crate ${inside ? 'IN THE ZONE' : 'not in the zone yet'}`,
      };
    },
  },
];

export function runContract(world, id) {
  const c = CONTRACTS.find((x) => x.id === id);
  if (!c) return null;
  world.mode = 'contract';
  world.activeContract = c;
  c.setup(world);
  return c;
}

export function freePlay(world) {
  world.mode = 'free';
  world.activeContract = null;
  world.targetZone = null;
  world.reset();
  // a starter yard: a small tower, a seesaw, some balls — something to break at once
  world.addPlank(300, WORLD.groundY - 14, 200, 24, 0, 'stone', true);
  for (let i = 0; i < 3; i++) world.addBox(300, WORLD.groundY - 50 - i * 46, 44, 'wood', i === 2);
  world.addPlank(560, WORLD.groundY - 40, 180, 16, 0.12, 'wood');
  world.addBox(560, WORLD.groundY - 90, 40, 'wood', false);
  world.addBall(760, 300, 26);
  world.addBall(830, 220, 20);
  world.addWheel(980, WORLD.groundY - 30, 28);
}
