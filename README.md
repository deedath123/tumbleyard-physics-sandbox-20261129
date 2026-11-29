# Tumbleyard — build it, break it

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/deedath123/tumbleyard-physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/deedath123/tumbleyard-physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Tumbleyard** is an original 2D physics sandbox: build rickety structures from beams, planks, boxes, springs and rope, then knock them down with a wrecking ball, a bomb, or a good fling. The physics engine is written from scratch for this game — circles and rectangles, stacking, restitution and friction, breakable pin/spring/rope joints, sleeping bodies — no vendored engine, no libraries, no network.

The hook is **three demolition contracts with stars**: topple the Gold Tower with at most three wrecking balls, bridge the gap so the cart rolls across, and drop the golden crate into the target zone without (or with few) bombs. Free Play is always there when you just want to build something tall and watch it fall. Beams flash red and creak before they snap; impacts kick up dust and shake the screen.

## Play

Serve `game/` from any static server — e.g. `python3 -m http.server` inside `game/` — then open http://localhost:8000. No libraries, no network, no audio files: all sound is synthesised with WebAudio.

- **Mouse** — drag a tool from the toolbar to place it; **Shift** snaps to the grid; drag a body with Grab to fling it
- **1–0** — pick a tool · **Space** — pause · **F** — flip gravity · **W** — wind gust · **C** — clear
- **Showcase menu** — four staged scenes: Gold Tower under the wrecking ball, Cart crossing the bridge, The crane comes down, Half-built crane (`?scene=tower|bridge|collapse|build`)

## Files

- `game/index.html` + `game/src/` — the game, split by job: `config.js` (tuning + tools), `physics.js` (own engine), `world.js` (spawning, scoring, blasts), `materials.js` (canvas-gradient textures), `tools.js` (toolbar + placement), `challenges.js` (3 contracts + free play), `input.js` (pointer + keyboard), `render.js` (sky, ground, bodies, particles), `audio.js` (synth sound), `demo.js` (deterministic showcase scenes), `main.js` (loop + HUD)
- `screenshots/` — four real renders of the game: tower mid-swing, cart mid-crossing, crane mid-collapse, half-built crane
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to the output dir and writes `dossier.json` (deterministic; two runs write byte-identical output)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged
