// Tumbleforge — input: mouse on the canvas, keyboard shortcuts, and the challenge
// buttons in the page chrome. Everything is wired up here, so main.js stays a loop.

import { TOOLS, KEYS } from './config.js';
import {
  onMouseDown, onMouseMove, onMouseUp, selectTool, rotateTool,
  undoLast, clearYard, windGust, flipGravity,
} from './tools.js';
import { rollTestBall, resetChallenge, freePlay, setupChallenge } from './challenges.js';
import { toggleMute, unlockAudio } from './audio.js';

export function bindInput(canvas, world, tools, audio, ui) {
  const rectOf = () => canvas.getBoundingClientRect();
  const toWorld = (e) => {
    const r = rectOf();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousedown', (e) => {
    unlockAudio(audio);
    const p = toWorld(e);
    if (p.y < 76) return; // the toolbar handles its own clicks
    onMouseDown(world, tools, p.x, p.y, audio);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toWorld(e);
    onMouseMove(world, tools, p.x, p.y);
  });
  window.addEventListener('mouseup', (e) => {
    const p = toWorld(e);
    onMouseUp(world, tools, p.x, p.y, audio);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    unlockAudio(audio);
    // Tool shortcuts 1-8.
    const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
    if (tool) { selectTool(tools, tool.id, audio); return; }
    if (key === KEYS.pause) { world.paused = !world.paused; e.preventDefault(); }
    else if (key === KEYS.rotate) rotateTool(tools, 1);
    else if (key === KEYS.rotateBack) rotateTool(tools, -1);
    else if (key === KEYS.gravityFlip) flipGravity(world, audio);
    else if (key === KEYS.wind) windGust(world, audio);
    else if (key === KEYS.clear) clearYard(world, tools, audio);
    else if (key === KEYS.undo) undoLast(world, tools, audio);
    else if (key === KEYS.sound) toggleMute(audio);
    else if (key === KEYS.help) ui.showHelp = !ui.showHelp;
    else if (key === 't') rollTestBall(world);
    else if (key === 'b') setupChallenge(world, 'bridge');
    else if (key === 'l') setupChallenge(world, 'launch');
    else if (key === 'k') setupChallenge(world, 'tower');
    else if (key === 'f') freePlay(world);
    else if (key === 'r' && e.shiftKey) resetChallenge(world);
  });

  // Toolbar clicks: the canvas listens for clicks in the toolbar strip.
  canvas.addEventListener('click', (e) => {
    const p = toWorld(e);
    if (p.y >= 76) return;
    const { toolRects } = ui;
    if (!toolRects) return;
    for (const r of toolRects) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        selectTool(tools, r.tool.id, audio);
        return;
      }
    }
  });

  // Challenge buttons in the page chrome (below the canvas).
  for (const btn of document.querySelectorAll('[data-challenge]')) {
    btn.addEventListener('click', () => {
      unlockAudio(audio);
      setupChallenge(world, btn.dataset.challenge);
    });
  }
  const freeBtn = document.querySelector('[data-freeplay]');
  if (freeBtn) freeBtn.addEventListener('click', () => freePlay(world));
  const resetBtn = document.querySelector('[data-reset]');
  if (resetBtn) resetBtn.addEventListener('click', () => resetChallenge(world));
}
