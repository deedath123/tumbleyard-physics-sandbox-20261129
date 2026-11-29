// Tumbleyard demo scenes: deterministic staged scenes for the Showcase menu
// and for screenshots. One clear job: build a scene, pre-step it, name it.
// Scenes are part of the game — the Showcase menu lists them all.
import { WORLD, COLORS, mulberry32 } from './config.js';
import { runContract } from './challenges.js';

export const SCENES = {
  tower: {
    label: 'SHOWCASE — Gold Tower under the wrecking ball',
    build(world) {
      const c = runContract(world, 'tower');
      // wrecking ball already swinging: drop it high and give it a push
      const ball = world.addWreckingBall(560, 300);
      ball.vx = -260;
      world.engine.constraints.forEach((con) => {
        if (con.a === ball) con.restLength = 320;
      });
      // a few loose balls mid-air for motion
      world.addBall(700, 200, 22, COLORS.ballBlue);
      world.addBall(760, 140, 18, COLORS.ballGreen);
      return { preSteps: 75, label: c.name };
    },
  },
  bridge: {
    label: 'SHOWCASE — Cart crossing the bridge',
    build(world) {
      const c = runContract(world, 'bridge');
      // a proper bridge, staged: one seamless beam fixed flush with the
      // cliff tops, so the cart rolls on with no step to climb and no seam
      // to catch on (the showcase pre-builds it; a player's own bridge is
      // dynamic)
      world.addPlank(660, WORLD.groundY - 21, 240, 14, 0, 'wood', true);
      const s = world.contractState;
      s.pushed = true;
      s.cart.vx = 220; s.cart.wake();
      return { preSteps: 170, label: c.name };
    },
  },
  collapse: {
    label: 'SHOWCASE — The crane comes down',
    build(world) {
      world.reset();
      const rng = mulberry32(20261129);
      // a tall rickety crane of beams, then a bomb already going off
      let x = 420, y = WORLD.groundY - 30;
      for (let level = 0; level < 4; level++) {
        world.addPlank(x, y - 14, 240, 16, 0, 'wood');
        world.addPlank(x - 100, y - 60, 16, 110, 0.12, 'wood');
        world.addPlank(x + 100, y - 60, 16, 110, -0.12, 'wood');
        world.addBox(x - 60 + rng() * 120, y - 60, 40, 'wood', level === 3);
        y -= 118;
      }
      world.addBox(x, y - 30, 54, 'wood', true);
      world.addBall(x + 200, 200, 24, COLORS.ballBlue);
      world.addBall(x - 220, 160, 20, COLORS.ballRed);
      world.detonate(x - 40, WORLD.groundY - 120);
      return { preSteps: 55, label: 'Free Play — mid-collapse' };
    },
  },
  build: {
    label: 'SHOWCASE — Half-built crane, toolbar ready',
    build(world) {
      world.reset();
      // a half-built crane: mast + jib + counterweight, one beam short
      world.addPlank(300, WORLD.groundY - 14, 220, 24, 0, 'stone', true);
      world.addPlank(300, WORLD.groundY - 200, 26, 360, 0, 'steel', true);
      world.addPlank(300, WORLD.groundY - 380, 26, 60, 0, 'steel', true);
      world.addBeam(300, WORLD.groundY - 380, 520, WORLD.groundY - 330);
      world.addBeam(300, WORLD.groundY - 380, 160, WORLD.groundY - 330);
      // tie bars from the masthead to the jib tips hold the jib up
      world.addBeam(300, WORLD.groundY - 408, 520, WORLD.groundY - 330);
      world.addBeam(300, WORLD.groundY - 408, 160, WORLD.groundY - 330);
      world.addBox(230, WORLD.groundY - 52, 52, 'stone', false);
      const hook = world.addBox(470, WORLD.groundY - 260, 40, 'wood', true);
      // tie the rope to a point on the jib's centreline, not below its edge
      const jib = world.engine.bodyAt(470, WORLD.groundY - 342);
      if (jib) world.addRope(jib, { x: 470, y: WORLD.groundY - 342 }, hook, { x: 470, y: WORLD.groundY - 280 });
      world.addBall(760, 300, 22, COLORS.ballGreen);
      world.addWheel(920, WORLD.groundY - 28, 26);
      world.addPlank(700, WORLD.groundY - 60, 150, 14, -0.15, 'wood');
      return { preSteps: 40, label: 'Free Play — build the crane' };
    },
  },
};

export function buildScene(name, world) {
  const scene = SCENES[name];
  if (!scene) return null;
  const info = scene.build(world);
  // pre-step so the first paint already shows motion, not a still life
  for (let i = 0; i < info.preSteps; i++) world.step(1 / 60);
  return { label: scene.label, contract: info.label };
}
