// Tumbleforge — the three built-in challenges. Each one sets up a scene, watches the
// world while the player builds, and calls out a visible result when it is won (or lost).

import { WORLD, MATERIALS } from './config.js';
import { makeBody } from './physics.js';
import { addBody, clearWorld, showBanner } from './world.js';
import { playChime, playFail } from './audio.js';

export const CHALLENGE_IDS = ['bridge', 'tower', 'launch'];

function staticBox(world, x, y, w, h, materialName = 'stone') {
  const mat = MATERIALS[materialName];
  const b = makeBody({
    shape: 'box', w, h, x, y, material: mat, materialName, static: true,
  });
  return addBody(world, b);
}

function staticCircle(world, x, y, r, materialName = 'stone') {
  const mat = MATERIALS[materialName];
  const b = makeBody({
    shape: 'circle', r, x, y, material: mat, materialName, static: true,
  });
  return addBody(world, b);
}

// ---- setup: build the fixed part of each challenge scene ----
export function setupChallenge(world, id) {
  clearWorld(world);
  world.challenge = id;
  world.score = 0;
  if (id === 'bridge') {
    // A gap in the ground; two cliffs; the player must span it. The test ball
    // waits on a launch pad at deck height and is lobbed across on press of T.
    world.gap = { x0: 560, x1: 720 };
    staticBox(world, 470, 588, 90, 16, 'steel'); // launch pad
    const ball = makeBody({
      shape: 'circle', r: 20, x: 470, y: 545,
      material: MATERIALS.rubber, materialName: 'rubber', isTestBall: true,
    });
    addBody(world, ball);
    world.challengeState = {
      phase: 'build', ball, crossed: false, timer: 0,
      hint: 'Build across the gap, then press T to roll the test ball.',
    };
    showBanner(world, 'BRIDGE THE GAP', 'Span the gap — then press T to roll the test ball', 'info', 4);
  } else if (id === 'tower') {
    // A platform with a tower of red-marked blocks; knock them all off.
    staticBox(world, 640, WORLD.groundY + 30, 340, 60, 'stone'); // platform
    const targets = [];
    const rows = [
      { y: 560, n: 3, w: 54 },
      { y: 504, n: 2, w: 54 },
      { y: 448, n: 1, w: 54 },
    ];
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        const x = 640 + (i - (row.n - 1) / 2) * 58;
        const b = makeBody({
          shape: 'box', w: row.w, h: 52, x, y: row.y,
          material: MATERIALS.crate, materialName: 'crate', isTarget: true,
        });
        addBody(world, b);
        targets.push(b);
      }
    }
    world.challengeState = {
      phase: 'build', targets, timer: 0,
      hint: 'Build a wrecking ball, a ramp, or use powder kegs — knock every red block off the platform!',
    };
    showBanner(world, 'TOWER TAKEDOWN', 'Knock every red block off the stone platform', 'info', 4);
  } else if (id === 'launch') {
    // A crate on a launch pad; a target zone painted on the ground to the right.
    const pad = staticBox(world, 300, WORLD.groundY - 10, 160, 20, 'steel');
    pad.kind = 'pad';
    const crate = makeBody({
      shape: 'box', w: 48, h: 48, x: 300, y: WORLD.groundY - 60,
      material: MATERIALS.crate, materialName: 'crate', isCrate: true,
    });
    addBody(world, crate);
    // A springboard wedge (static, angled) the player can use — or ignore.
    staticBox(world, 180, WORLD.groundY - 30, 120, 16, 'wood').angle = -0.5;
    world.challengeState = {
      phase: 'build', crate, zone: { x0: 980, x1: 1180 }, timer: 0, best: 0,
      hint: 'Build a launcher — a ramp, a catapult, a keg — and land the crate in the gold zone!',
    };
    showBanner(world, 'LAUNCH THE CRATE', 'Land the crate in the gold zone on the right', 'info', 4);
  }
}

// ---- per-frame watch: returns nothing; writes banners and score on the world ----
export function updateChallenge(world, dt, audio) {
  const st = world.challengeState;
  if (!st || world.challenge === null) return;
  st.timer += dt;

  if (world.challenge === 'bridge') {
    if (st.phase === 'won') return; // the +500 is awarded once, on the roll
    if (st.phase === 'build') return;
    // The test ball is rolling: did it cross?
    if (!st.ball || st.ball.removed) { st.phase = 'build'; return; }
    if (st.ball.x > world.gap.x1 + 40 && st.ball.y < WORLD.groundY - 10) {
      st.phase = 'won';
      world.score += 500;
      showBanner(world, 'BRIDGE COMPLETE!', 'The test ball rolled across — +500 points', 'win', 5);
      playChime(audio);
    } else if (st.ball.y > WORLD.groundY + 40 || st.timer > 14) {
      // Fell in the pit, or the roll timed out.
      st.phase = 'build';
      showBanner(world, 'THE BALL FELL IN', 'Strengthen the bridge and press T to try again', 'fail', 3.5);
      playFail(audio);
      st.timer = 0;
    }
  } else if (world.challenge === 'tower') {
    if (st.phase !== 'build') return;
    const remaining = st.targets.filter((t) => !t.removed && t.y < WORLD.groundY - 20 && Math.abs(t.x - 640) < 190);
    const knocked = st.targets.length - remaining.length;
    st.knocked = knocked;
    if (remaining.length === 0 && st.timer > 1) {
      st.phase = 'won';
      world.score += 500;
      showBanner(world, 'TOWER TAKEDOWN!', 'Every red block is off the platform — +500 points', 'win', 5);
      playChime(audio);
    }
  } else if (world.challenge === 'launch') {
    if (st.phase !== 'build') return;
    const c = st.crate;
    if (!c || c.removed) return;
    const dist = Math.max(0, Math.round(c.x - 300));
    if (dist > st.best) st.best = dist;
    const inZone = c.x > st.zone.x0 && c.x < st.zone.x1 && c.y > WORLD.groundY - 90;
    const settled = Math.hypot(c.vx, c.vy) < 25 && c.y > WORLD.groundY - 90;
    if (inZone && settled) {
      st.phase = 'won';
      world.score += 500;
      showBanner(world, 'BULLSEYE!', `The crate landed in the gold zone — ${dist}px flung — +500 points`, 'win', 5);
      playChime(audio);
    } else if (st.timer > 20 && settled && c.x < st.zone.x0) {
      showBanner(world, `SO CLOSE — ${dist}px`, 'Best throw so far. Rebuild and fling it further!', 'fail', 3);
      st.timer = 0;
    }
  }
}

// Start the bridge test ball rolling.
export function rollTestBall(world) {
  if (world.challenge !== 'bridge') return false;
  const st = world.challengeState;
  if (!st || st.phase !== 'build') return false;
  st.phase = 'rolling';
  st.timer = 0;
  const ball = st.ball;
  if (ball && !ball.removed) {
    // A lobbed launch: up over the deck, down onto the bridge, rolling on.
    ball.vx = 300;
    ball.vy = -280;
    ball.sleeping = false;
  }
  showBanner(world, 'ROLLING…', 'The test ball is on its way!', 'info', 2);
  return true;
}

// Reset the current challenge to its starting scene.
export function resetChallenge(world) {
  if (world.challenge) setupChallenge(world, world.challenge);
}

// Leave challenge mode for free play.
export function freePlay(world) {
  clearWorld(world);
  world.challenge = null;
  world.challengeState = null;
  showBanner(world, 'FREE PLAY', 'Build anything. Gravity, wind and kegs are yours.', 'info', 3);
}
