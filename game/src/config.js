// Tumbleyard configuration: world size, physics tuning, palette and tool list.
// One clear job: every number the rest of the game shares lives here.
export const WORLD = {
  width: 1280,
  height: 860,
  groundY: 780,
  gravity: 980,
  maxBodies: 220,
  substeps: 2,
  constraintIterations: 6,
};

export const GRID = 10;

export const SCORE = {
  goldBlockToppled: 150,
  structureBroken: 25,
  bombUsed: -10,
  wreckingBallUsed: -25,
};

export const COLORS = {
  skyTop: '#7ec8f7',
  skyMid: '#bfe6fb',
  skyBottom: '#fdeec8',
  ground: '#8a6b46',
  groundTop: '#a8875e',
  wood: '#b07a3f',
  woodDark: '#7d5426',
  steel: '#9aa7b5',
  steelDark: '#5d6b7a',
  stone: '#8d8d94',
  gold: '#f5b81e',
  rope: '#d8c49a',
  ballRed: '#e05252',
  ballBlue: '#4a90d9',
  ballGreen: '#58b368',
  wheel: '#333a44',
  bomb: '#22242a',
};

// Deterministic random: same seed, same scene, every load.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TOOL_DEFS = [
  { id: 'beam', label: 'Beam', hint: 'Drag to span a beam (pins to what it touches)' },
  { id: 'plank', label: 'Plank', hint: 'Drag to place a wooden plank' },
  { id: 'box', label: 'Box', hint: 'Drag to place a wooden crate' },
  { id: 'ball', label: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', hint: 'Click to drop a rolling wheel' },
  { id: 'spring', label: 'Spring', hint: 'Drag between two bodies to spring them' },
  { id: 'rope', label: 'Rope', hint: 'Drag between two points to tie a rope' },
  { id: 'bomb', label: 'Bomb', hint: 'Click to detonate a small blast' },
  { id: 'wreck', label: 'Wrecking ball', hint: 'Click to drop a wrecking ball from a chain' },
  { id: 'eraser', label: 'Eraser', hint: 'Click a part to remove it' },
  { id: 'grab', label: 'Grab', hint: 'Drag any part — fling it to throw' },
];
