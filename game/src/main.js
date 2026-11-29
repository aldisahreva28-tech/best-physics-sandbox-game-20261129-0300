// Tumbleforge — the game loop and wiring. Owns the canvas, the world, the tools and
// the audio; steps the physics on a fixed timestep, renders every frame, and runs the
// deterministic `?shot=` scenes for screenshots instead of the live loop.

import { WORLD } from './config.js';
import {
  createWorld, updateParticles, updateBombs, sweepRemoved, spawnParticles,
} from './world.js';
import { stepWorld } from './physics.js';
import { render, toolRects } from './render.js';
import { createToolsState, updateGhost } from './tools.js';
import { bindInput } from './input.js';
import { createAudio, unlockAudio, playThud, playBoom, playCreak } from './audio.js';
import { updateChallenge, freePlay } from './challenges.js';
import { buildShotScene, parseShotParams } from './shots.js';
import { buildOpeningYard } from './opening.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const world = createWorld(1);
const tools = createToolsState();
const audio = createAudio();
const ui = {
  showHelp: false,
  audio,
  toolRects: toolRects(),
  get tool() { return tools.tool; },
  get mouse() { return tools.mouse; },
  get ghost() { return tools.ghost; },
};

// Impact feedback: sound, dust and shake, throttled so chaos stays pleasant.
let lastThudAt = 0;
world.onImpact = (contact, impulse) => {
  const now = performance.now();
  const strength = Math.min(1, impulse / 40);
  if (strength > 0.25 && now - lastThudAt > 90) {
    lastThudAt = now;
    playThud(audio, strength);
    if (strength > 0.6) world.shake = Math.max(world.shake, strength * 6);
  }
  if (strength > 0.35) {
    spawnParticles(world, contact.px, contact.py, {
      count: Math.round(strength * 8), speed: 90 * strength, life: 0.5, size: 3,
      colors: ['#d8c49a', '#b09a72'],
    });
  }
  if (strength > 0.85) playCreak(audio);
};
world.onExplode = () => playBoom(audio);

bindInput(canvas, world, tools, audio, ui);
updateGhost(tools);

const shot = parseShotParams(window.location.search);
const FIXED_DT = 1 / 60;
let lastTime = performance.now();
let accumulator = 0;

function stepOnce(dt) {
  world.time += dt;
  world.stepCount++;
  if (world.windTimer > 0) {
    world.windTimer -= dt;
    if (world.windTimer <= 0) world.wind = 0;
  }
  // Two physics substeps per frame step: fast bodies (a ball dropped from a
  // height) would otherwise tunnel a dozen pixels into a crate in one step.
  stepWorld(world, dt / 2);
  stepWorld(world, dt / 2);
  updateBombs(world, dt);
  updateParticles(world, dt);
  updateChallenge(world, dt, audio);
  sweepRemoved(world);
}

function frame(now) {
  const dtMs = Math.min(100, now - lastTime);
  lastTime = now;
  if (!world.paused) {
    accumulator += dtMs / 1000;
    while (accumulator >= FIXED_DT) {
      stepOnce(FIXED_DT);
      accumulator -= FIXED_DT;
    }
  }
  render(ctx, world, ui, world.time);
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot mode: build the fixed scene, step it a fixed number of times,
  // render once, and hold the frame. No loop, no input — the same seed always
  // renders the same shot.
  const scene = buildShotScene(world, shot.shot, shot.seed);
  for (let i = 0; i < scene.steps; i++) {
    if (scene.onStep) scene.onStep(i, world);
    stepOnce(FIXED_DT);
  }
  if (world.banner) world.banner.until = world.time + 60;
  render(ctx, world, ui, world.time);
  document.title = `Tumbleforge — shot ${shot.shot}`;
} else {
  // Live play: a friendly starting yard so the first screen is never empty.
  freePlay(world);
  buildOpeningYard(world);
  unlockAudio(audio);
  requestAnimationFrame(frame);
}

// A small debug surface for the curious (and for play-testing).
window.TUMBLEFORGE = { world, tools, ui };
