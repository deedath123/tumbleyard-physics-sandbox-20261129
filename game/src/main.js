// Tumbleyard main: boot, game loop, HUD wiring, modes and contracts.
// One clear job: own the loop and connect every module to the page.
import { WORLD, TOOL_DEFS } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Tools } from './tools.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { CONTRACTS, runContract, freePlay } from './challenges.js';
import { buildScene, SCENES } from './demo.js';

const params = new URLSearchParams(location.search);
if (params.get('shot') === '1') document.body.classList.add('shot');
const canvas = document.getElementById('yard');
const world = new World();
const renderer = new Renderer(canvas, world);
const audio = new AudioSys();
const tools = new Tools(world, audio);

let paused = false;
let gravityFlipped = false;
let windOn = false;
let sceneLabel = '';
let contractResult = null;
let lastTick = performance.now();
let acc = 0;

// ---- HUD ----
const scoreEl = document.getElementById('score');
const starsEl = document.getElementById('stars');
const statusEl = document.getElementById('status');
const contractEl = document.getElementById('contract-panel');
const contractNameEl = document.getElementById('contract-name');
const contractBriefEl = document.getElementById('contract-brief');
const contractProgressEl = document.getElementById('contract-progress');
const modeLabelEl = document.getElementById('mode-label');

function updateHud() {
  scoreEl.textContent = String(world.score);
  const stars = contractResult ? contractResult.stars : 0;
  starsEl.textContent = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆';
  statusEl.textContent = paused ? 'Paused — Space to resume'
    : gravityFlipped ? 'Gravity flipped — F to restore'
    : windOn ? 'Wind gusting — W to calm'
    : 'Drag to build · Grab to fling · Shift = snap to grid';
  if (world.activeContract) {
    contractEl.hidden = false;
    contractNameEl.textContent = world.activeContract.name;
    contractBriefEl.textContent = world.activeContract.brief;
    const res = world.activeContract.check(world);
    contractProgressEl.textContent = res.progress;
    if (res.done && !contractResult) {
      contractResult = res;
      contractProgressEl.textContent = `${res.progress} — CONTRACT COMPLETE! ${'★'.repeat(res.stars)}`;
      audio.win();
    } else if (!res.done) {
      contractResult = null;
    }
    modeLabelEl.textContent = 'Contract mode';
  } else {
    contractEl.hidden = true;
    modeLabelEl.textContent = 'Free Play';
  }
}

function setModeFree() {
  contractResult = null;
  freePlay(world);
  sceneLabel = '';
  updateHud();
}

function setContract(id) {
  contractResult = null;
  const c = runContract(world, id);
  sceneLabel = c ? c.name : '';
  updateHud();
}

function togglePause() { paused = !paused; updateHud(); }
function flipGravity() {
  gravityFlipped = !gravityFlipped;
  world.engine.gravity.y = gravityFlipped ? -WORLD.gravity : WORLD.gravity;
  for (const b of world.engine.bodies) b.wake();
  updateHud();
}
function gustWind() {
  windOn = true;
  world.engine.wind = 420;
  setTimeout(() => { world.engine.wind = 0; windOn = false; updateHud(); }, 1600);
  updateHud();
}
function clearYard() {
  if (world.activeContract) setContract(world.activeContract.id);
  else setModeFree();
}

// ---- toolbar ----
const toolbar = document.getElementById('toolbar');
for (const def of TOOL_DEFS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tool';
  btn.dataset.tool = def.id;
  btn.textContent = def.label;
  btn.title = def.hint;
  btn.addEventListener('click', () => {
    audio.ensure();
    tools.select(def.id);
    markActiveTool();
  });
  toolbar.appendChild(btn);
}
function markActiveTool() {
  for (const btn of toolbar.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === tools.active);
  }
}
markActiveTool();

// ---- action buttons ----
document.getElementById('btn-play').addEventListener('click', () => { audio.ensure(); togglePause(); });
document.getElementById('btn-gravity').addEventListener('click', () => { audio.ensure(); flipGravity(); });
document.getElementById('btn-wind').addEventListener('click', () => { audio.ensure(); gustWind(); });
document.getElementById('btn-clear').addEventListener('click', () => { audio.ensure(); clearYard(); });
document.getElementById('btn-sound').addEventListener('click', (e) => {
  audio.ensure();
  const muted = audio.toggleMute();
  e.currentTarget.textContent = muted ? 'Sound: off' : 'Sound: on';
});
document.getElementById('btn-free').addEventListener('click', () => { audio.ensure(); setModeFree(); });

// ---- contract buttons ----
const contractList = document.getElementById('contract-list');
for (const c of CONTRACTS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'contract-btn';
  btn.textContent = c.name;
  btn.addEventListener('click', () => { audio.ensure(); setContract(c.id); });
  contractList.appendChild(btn);
}

// ---- showcase menu ----
const showcase = document.getElementById('showcase');
for (const name of Object.keys(SCENES)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'showcase-btn';
  btn.textContent = `Showcase: ${name}`;
  btn.addEventListener('click', () => {
    audio.ensure();
    const info = buildScene(name, world);
    if (info) { sceneLabel = info.label; contractResult = null; updateHud(); }
  });
  showcase.appendChild(btn);
}

// ---- input ----
new Input(canvas, tools, {
  onPause: togglePause,
  onGravityFlip: flipGravity,
  onWind: gustWind,
  onClear: clearYard,
  onTool: () => markActiveTool(),
});
canvas.addEventListener('pointerdown', () => audio.ensure(), { once: true });

// ---- boot scene ----
const sceneParam = params.get('scene');
if (sceneParam) {
  const info = buildScene(sceneParam, world);
  if (info) sceneLabel = info.label;
} else {
  freePlay(world);
}
updateHud();

// ---- debug hook (?debug=1): world state in the title for headless checks ----
if (params.get('debug') === '1') {
  setTimeout(() => {
    const rows = world.engine.bodies.map((b) => `${b.shape}/${b.material}@${Math.round(b.x)},${Math.round(b.y)} ${b.w}x${b.h} r${b.r} a${b.angle.toFixed(2)}${b.isStatic ? ' S' : ''}`).join(' | ');
    document.title = `DEBUG bodies=${world.engine.bodies.length} :: ${rows}`;
  }, 1500);
}

// ---- self-test hook (?selftest=1): scripted drag + throw, result in the title ----
if (params.get('selftest') === '1') {
  setTimeout(() => {
    try {
      const before = world.engine.bodies.length;
      tools.pointerDown(200, 300, false);
      tools.pointerMove(420, 300, false);
      tools.pointerUp(420, 300, false);
      const placed = world.engine.bodies.length > before;
      const ball = world.addBall(640, 200, 22);
      const bx0 = ball.x;
      tools.select('grab');
      tools.pointerDown(ball.x, ball.y, false);
      tools.grabTarget = { x: 900, y: 300 };
      for (let i = 0; i < 30; i++) { tools.updateGrab(1 / 60); world.step(1 / 60); }
      tools.pointerUp(900, 300, false);
      const moved = Math.abs(ball.x - bx0) > 20;
      const scenesOk = ['tower', 'bridge', 'collapse', 'build'].every((s) => {
        const w2 = new World();
        const info = buildScene(s, w2);
        return !!info && w2.engine.bodies.length > 5;
      });
      document.title = `SELFTEST placed=${placed} thrown=${moved} scenes=${scenesOk} bodies=${world.engine.bodies.length}`;
    } catch (err) {
      document.title = `SELFTEST ERROR ${err.message}`;
    }
  }, 400);
}

// ---- game loop ----
function frame(now) {
  const dt = Math.min(0.05, (now - lastTick) / 1000);
  lastTick = now;
  if (!paused) {
    acc += dt;
    const step = 1 / 60;
    let n = 0;
    while (acc >= step && n < 4) {
      tools.updateGrab(step);
      world.step(step);
      acc -= step;
      n++;
    }
    if (n === 4) acc = 0;
  }
  renderer.draw(dt, sceneLabel);
  // ghost draws over the scene, after the world is painted
  if (tools.drag) tools.drawGhost(renderer.ctx);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
