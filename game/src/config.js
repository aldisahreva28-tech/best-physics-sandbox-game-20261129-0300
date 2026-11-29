// Tumbleforge — configuration: world size, palette, materials, tools and challenges.
// One place for every tunable number so the rest of the game reads like a recipe.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 620,          // top edge of the ground band
  gravity: 1500,         // px / s^2, earth-like for this scale
  maxBodies: 220,
  maxParticles: 600,
  grid: 10,              // placement grid snap, px
  airDrag: 0.12,         // linear damping per second
  angularDrag: 0.25,
};

export const PALETTE = {
  skyTop: '#7ec3ee',
  skyMid: '#bfe3f7',
  skyBottom: '#fde9c8',
  sun: '#ffd66b',
  cloud: 'rgba(255,255,255,0.92)',
  hillFar: '#9cc184',
  hillNear: '#7ba85e',
  groundTop: '#8a6b4a',
  groundFill: '#6e5238',
  groundDeep: '#543d29',
  panel: 'rgba(20,28,38,0.88)',
  panelEdge: '#3b4a5c',
  text: '#f4f1e6',
  textDim: '#b9c4cf',
  accent: '#ffb02e',
  accent2: '#58c98a',
  danger: '#e4572e',
  wood: '#b07a3e',
  woodDark: '#8a5c28',
  woodLight: '#d09a55',
  steel: '#7d8b9a',
  steelDark: '#556270',
  steelLight: '#a7b4c2',
  stone: '#9a938a',
  stoneDark: '#6f6862',
  rubber: '#2e3440',
  rope: '#d8c49a',
  crate: '#c98f2e',
  glass: 'rgba(170,220,255,0.55)',
};

// Material presets: density (mass per area, scaled), bounce, grip, colour set.
export const MATERIALS = {
  wood:  { density: 0.0016, restitution: 0.15, friction: 0.55, fill: PALETTE.wood, dark: PALETTE.woodDark, light: PALETTE.woodLight, hp: 60 },
  steel: { density: 0.0042, restitution: 0.08, friction: 0.35, fill: PALETTE.steel, dark: PALETTE.steelDark, light: PALETTE.steelLight, hp: 160 },
  stone: { density: 0.0034, restitution: 0.05, friction: 0.8, fill: PALETTE.stone, dark: PALETTE.stoneDark, light: '#b5ada3', hp: 220 },
  rubber:{ density: 0.0012, restitution: 0.62, friction: 0.9, fill: PALETTE.rubber, dark: '#1d222c', light: '#4a5468', hp: 80 },
  crate: { density: 0.0011, restitution: 0.2, friction: 0.6, fill: PALETTE.crate, dark: '#8a6118', light: '#e0aa4a', hp: 50 },
  glass: { density: 0.0010, restitution: 0.3, friction: 0.2, fill: PALETTE.glass, dark: '#8fb8d8', light: '#e8f6ff', hp: 25 },
};

// Every build tool the toolbar offers. `kind` tells tools.js what to spawn.
export const TOOLS = [
  { id: 'plank',   name: 'Wood Plank',   key: '1', kind: 'box',   shape: 'wood',  w: 120, h: 16,  hint: 'Click to place, R rotates, drag to aim' },
  { id: 'beam',    name: 'Steel Beam',   key: '2', kind: 'box',   shape: 'steel', w: 180, h: 14,  hint: 'Heavy and strong — spans the whole gap' },
  { id: 'block',   name: 'Stone Block',  key: '3', kind: 'box',   shape: 'stone', w: 56,  h: 56,  hint: 'Heavy anchor block' },
  { id: 'ball',    name: 'Rubber Ball',  key: '4', kind: 'ball',  shape: 'rubber', r: 22,         hint: 'Bouncy — drop it and watch it go' },
  { id: 'wheel',   name: 'Wheel',        key: '5', kind: 'ball',  shape: 'wheel', r: 30,         hint: 'Rolls! Build a cart around it' },
  { id: 'crate',   name: 'Crate',        key: '6', kind: 'box',   shape: 'crate', w: 48,  h: 48,  hint: 'Light box — good cargo' },
  { id: 'rope',    name: 'Rope',         key: '7', kind: 'rope',  hint: 'Drag from one part to another to tie them' },
  { id: 'bomb',    name: 'Powder Keg',   key: '8', kind: 'bomb',  hint: 'Click to place, click again to detonate' },
  { id: 'grab',    name: 'Grab / Drag',  key: 'G', kind: 'grab',  hint: 'Drag parts around, fling them' },
  { id: 'erase',   name: 'Demolish',     key: 'X', kind: 'erase', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  { id: 'bridge', name: 'Bridge the Gap', short: 'Bridge', desc: 'Span the gap so the test ball rolls across.' },
  { id: 'tower',  name: 'Tower Takedown', short: 'Tower',  desc: 'Topple the tower — knock every red block off the platform.' },
  { id: 'launch', name: 'Launch the Crate', short: 'Launch', desc: 'Fling the crate into the target zone.' },
];

export const KEYS = {
  pause: ' ',
  rotate: 'r',
  rotateBack: 'q',
  gravityFlip: 'v',
  wind: 'w',
  clear: 'c',
  undo: 'z',
  sound: 'm',
  help: 'h',
};
