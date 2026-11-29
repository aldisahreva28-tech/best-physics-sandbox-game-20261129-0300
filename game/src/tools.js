// Tumbleforge — tools: the build toolbar's behaviour. Placement with grid snap and
// rotation, rope tying, grab-drag with a spring joint, demolish, undo and the wind gust.

import { WORLD, TOOLS } from './config.js';
import { spawnPart } from './parts.js';
import { addBody, removeBody, spawnParticles } from './world.js';
import { localPoint } from './physics.js';
import { playClick, playPop } from './audio.js';

export function createToolsState() {
  return {
    tool: TOOLS[0],
    angle: 0,
    mouse: { x: 0, y: 0, down: false },
    ghost: null,
    dragStart: null,      // for aiming planks / rope start
    ropeStart: null,      // {body, local}
    grabBody: null,
    undoStack: [],
    aimAngle: null,
  };
}

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

export function selectTool(state, id, audio) {
  state.tool = toolById(id);
  state.ropeStart = null;
  state.dragStart = null;
  state.aimAngle = null;
  updateGhost(state);
  if (audio) playClick(audio);
}

export function rotateTool(state, dir) {
  state.angle += dir * (Math.PI / 12); // 15° steps
  updateGhost(state);
}

export function snap(v) {
  return Math.round(v / WORLD.grid) * WORLD.grid;
}

export function updateGhost(state) {
  const t = state.tool;
  const m = state.mouse;
  if (t.kind === 'box' || t.kind === 'ball' || t.kind === 'bomb') {
    const w = t.w || t.r * 2;
    const h = t.h || t.r * 2;
    state.ghost = {
      x: snap(m.x), y: snap(m.y),
      w, h, r: t.r || 0,
      shape: t.kind === 'ball' || t.kind === 'bomb' ? 'circle' : 'box',
      angle: t.kind === 'box' ? state.angle : 0,
      color: t.shape === 'steel' ? '#7d8b9a' : t.shape === 'stone' ? '#9a938a'
        : t.shape === 'crate' ? '#c98f2e' : t.shape === 'wheel' ? '#2e3440'
        : t.kind === 'bomb' ? '#3a2a1c' : '#b07a3e',
    };
  } else {
    state.ghost = null;
  }
}

// Find the topmost dynamic body under a point.
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.removed || b.static) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

export function onMouseDown(world, state, x, y, audio) {
  state.mouse.down = true;
  state.mouse.x = x; state.mouse.y = y;
  const t = state.tool;
  if (t.kind === 'grab') {
    const b = bodyAt(world, x, y);
    if (b) {
      state.grabBody = b;
      world.mouseJoint = { body: b, point: { x, y } };
      b.sleeping = false;
      playClick(audio);
    }
    return;
  }
  if (t.kind === 'erase') {
    const b = bodyAt(world, x, y);
    if (b) {
      spawnParticles(world, b.x, b.y, { count: 16, speed: 180, life: 0.6, colors: ['#d8c49a', '#8a7a5c'] });
      removeBody(world, b);
      playPop(audio);
    }
    return;
  }
  if (t.kind === 'rope') {
    const b = bodyAt(world, x, y);
    if (b) {
      state.ropeStart = { body: b, local: localPoint(b, { x, y }) };
      playClick(audio);
    }
    return;
  }
  if (t.kind === 'bomb') {
    // Click an existing keg to light it; otherwise place a new one.
    const b = bodyAt(world, x, y);
    if (b && b.kind === 'bomb') {
      if (b.fuse === 0) {
        b.fuse = 0.001;
        playPop(audio);
      }
      return;
    }
    placePart(world, state, x, y, audio);
    return;
  }
  if (t.kind === 'box' || t.kind === 'ball') {
    state.dragStart = { x: snap(x), y: snap(y) };
    return;
  }
}

export function onMouseMove(world, state, x, y) {
  state.mouse.x = x; state.mouse.y = y;
  if (world.mouseJoint) {
    world.mouseJoint.point = { x, y };
  }
  if (state.dragStart && (state.tool.kind === 'box')) {
    // Aiming a plank: angle follows the drag direction.
    const dx = x - state.dragStart.x, dy = y - state.dragStart.y;
    if (Math.hypot(dx, dy) > 12) state.aimAngle = Math.atan2(dy, dx);
  }
  updateGhost(state);
}

export function onMouseUp(world, state, x, y, audio) {
  state.mouse.down = false;
  if (state.grabBody) {
    state.grabBody = null;
    world.mouseJoint = null;
    return;
  }
  if (state.ropeStart) {
    const b = bodyAt(world, x, y);
    if (b && b !== state.ropeStart.body) {
      const a = state.ropeStart.body;
      const pa = { x: a.x, y: a.y };
      const pb = { x: b.x, y: b.y };
      // Rope length: the distance between the two anchor points, plus a little slack.
      const localB = localPoint(b, { x, y });
      const worldA = {
        x: a.x + state.ropeStart.local.x * Math.cos(a.angle) - state.ropeStart.local.y * Math.sin(a.angle),
        y: a.y + state.ropeStart.local.x * Math.sin(a.angle) + state.ropeStart.local.y * Math.cos(a.angle),
      };
      const len = Math.hypot(pb.x - worldA.x, pb.y - worldA.y) + 24;
      world.ropes.push({ bodyA: a, localA: state.ropeStart.local, bodyB: b, localB, length: len });
      playClick(audio);
    }
    state.ropeStart = null;
    return;
  }
  if (state.dragStart) {
    const t = state.tool;
    if (t.kind === 'box' || t.kind === 'ball') {
      const angle = t.kind === 'box'
        ? (state.aimAngle !== null ? state.aimAngle : state.angle)
        : 0;
      placePart(world, state, state.dragStart.x, state.dragStart.y, audio, angle);
    }
    state.dragStart = null;
    state.aimAngle = null;
    return;
  }
}

function placePart(world, state, x, y, audio, angleOverride) {
  const t = state.tool;
  const angle = angleOverride !== undefined ? angleOverride : (t.kind === 'box' ? state.angle : 0);
  const body = spawnPart(t, snap(x), snap(y), angle, world.rng);
  if (!body) return;
  // Keep the spawn inside the yard and above the ground.
  const r = body.shape === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2;
  body.x = Math.max(20 + r, Math.min(WORLD.width - 20 - r, body.x));
  body.y = Math.max(90 + r, Math.min(WORLD.groundY - r - 2, body.y));
  addBody(world, body);
  world.partsPlaced++;
  state.undoStack.push(body);
  if (state.undoStack.length > 40) state.undoStack.shift();
  spawnParticles(world, body.x, body.y, { count: 6, speed: 70, life: 0.4, size: 3, colors: ['#ffffff', '#d8c49a'] });
  playClick(audio);
}

export function undoLast(world, state, audio) {
  const b = state.undoStack.pop();
  if (b && !b.removed) {
    removeBody(world, b);
    playPop(audio);
  }
}

export function clearYard(world, state, audio) {
  // Remove everything the player placed, keep the challenge scenery.
  const keep = world.bodies.filter((b) => b.static || b.isTarget || b.isTestBall || b.isCrate);
  for (const b of world.bodies) {
    if (!keep.includes(b)) b.removed = true;
  }
  world.ropes = [];
  world.mouseJoint = null;
  state.undoStack = [];
  playPop(audio);
}

export function windGust(world, audio) {
  world.wind = 900;
  world.windTimer = 0.9;
  spawnParticles(world, 60, 300, {
    count: 40, speed: 500, life: 0.8, size: 3, vx: 400,
    colors: ['#ffffff', '#bfe3f7'], gravity: 0,
  });
  playPop(audio);
}

export function flipGravity(world, audio) {
  world.gravityDir *= -1;
  for (const b of world.bodies) {
    if (!b.static && !b.removed) { b.sleeping = false; b.asleepFor = 0; }
  }
  playPop(audio);
}
