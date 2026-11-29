// Tumbleforge — deterministic screenshot scenes. `?shot=start|play|end&seed=1` builds
// a fixed scene with a seeded RNG, steps the physics a fixed number of times, and
// freezes it for the screenshot. These are real renders of the game's own code.

import { WORLD, MATERIALS } from './config.js';
import { mulberry32, range } from './random.js';
import { makeBody } from './physics.js';
import { addBody, showBanner, spawnParticles } from './world.js';
import { setupChallenge } from './challenges.js';

function plank(world, x, y, angle, w = 120) {
  const b = makeBody({
    shape: 'box', w, h: 16, x, y, angle,
    material: MATERIALS.wood, materialName: 'wood', seed: world.rng(),
  });
  return addBody(world, b);
}

function steelBeam(world, x, y, angle, w = 180) {
  const b = makeBody({
    shape: 'box', w, h: 14, x, y, angle,
    material: MATERIALS.steel, materialName: 'steel', seed: world.rng(),
  });
  return addBody(world, b);
}

function crateAt(world, x, y, size = 48) {
  const b = makeBody({
    shape: 'box', w: size, h: size, x, y, angle: 0,
    material: MATERIALS.crate, materialName: 'crate', seed: world.rng(),
  });
  b.isCrate = true;
  return addBody(world, b);
}

function ballAt(world, x, y, r = 22) {
  const b = makeBody({
    shape: 'circle', r, x, y,
    material: MATERIALS.rubber, materialName: 'rubber', seed: world.rng(),
  });
  return addBody(world, b);
}

function wheelAt(world, x, y, r = 30) {
  const b = makeBody({
    shape: 'circle', r, x, y,
    material: MATERIALS.rubber, materialName: 'wheel', seed: world.rng(),
  });
  b.isWheel = true;
  return addBody(world, b);
}

function stoneBlock(world, x, y, w = 56, h = 56) {
  const b = makeBody({
    shape: 'box', w, h, x, y, angle: 0,
    material: MATERIALS.stone, materialName: 'stone', seed: world.rng(),
  });
  return addBody(world, b);
}

// The scene builders. Each returns { steps, onStep(step) } — onStep runs once at a
// given step index (e.g. to light a fuse mid-scene).
export function buildShotScene(world, shot, seed) {
  world.rng = mulberry32(seed);
  const rng = world.rng;

  if (shot === 'start') {
    // A busy built scene: a bridge across the gap, a crate tower, a wheel cart
    // rolling in, balls in the air — the sandbox mid-play, toolbar on top.
    setupChallenge(world, 'bridge');
    // Bridge: a single long steel beam on the cliff tops, planks laid over it.
    // One beam, not a stack: two beams on top of each other creep and tip.
    // The scene beam is 220 long for a 30px bearing on each cliff.
    steelBeam(world, 640, 613, 0, 220);
    plank(world, 600, 597, 0.02);
    plank(world, 680, 597, -0.02);
    // (No loose planks near the tower: one overlapping the beam shoves it.)
    // The left cliff, laid out with clear gaps: cart, then tower, then the
    // launch pad — nothing overlaps anything else.
    // A crate tower on the left cliff — a stable 2x2 stack.
    crateAt(world, 330, 596);
    crateAt(world, 330, 548);
    crateAt(world, 378, 596);
    crateAt(world, 378, 548);
    // A little cart: two wheels + a plank bed, tied together with ropes so it
    // stays a cart instead of falling apart — and the ropes show off the tool.
    const w1 = wheelAt(world, 180, 590);
    const w2 = wheelAt(world, 250, 590);
    const bed = plank(world, 215, 552, 0, 110);
    const tie = (wheel, dx) => {
      const pa = { x: dx, y: 8 };
      const pb = { x: 0, y: 0 };
      const ax = bed.x + pa.x, ay = bed.y + pa.y;
      const bx = wheel.x + pb.x, by = wheel.y + pb.y;
      world.ropes.push({
        bodyA: bed, localA: pa, bodyB: wheel, localB: pb,
        length: Math.hypot(bx - ax, by - ay) + 2,
      });
    };
    tie(w1, -35);
    tie(w2, 35);
    void w1; void w2; void bed;
    // Balls in the air over the right cliff — they land and roll there, never
    // on the deck: a ball dropping on the bridge tips it, slowly but surely.
    const b1 = ballAt(world, 980, 280); b1.vx = -40; b1.vy = 120;
    const b2 = ballAt(world, 1100, 420); b2.vx = -100;
    const b3 = ballAt(world, 900, 260); b3.vx = -80; b3.vy = 100;
    // A stone anchor block and a keg waiting on the right.
    stoneBlock(world, 1080, 592);
    const keg = makeBody({
      shape: 'circle', r: 20, x: 1150, y: 600,
      material: MATERIALS.crate, materialName: 'bomb', seed: rng(),
    });
    keg.kind = 'bomb';
    addBody(world, keg);
    spawnParticles(world, 640, 560, { count: 8, speed: 60, life: 0.5, colors: ['#d8c49a'] });
    return { steps: 78, onStep: null };
  }

  if (shot === 'play') {
    // A structure mid-collapse: a tall tower on the platform, a keg going off
    // at its base, blocks already flying.
    setupChallenge(world, 'tower');
    // Extra height: a second tower beside the target stack.
    const rows = [3, 3, 2, 2, 1];
    let y = 596;
    for (const n of rows) {
      for (let i = 0; i < n; i++) {
        crateAt(world, 880 + (i - (n - 1) / 2) * 52, y - 24);
      }
      y -= 50;
    }
    stoneBlock(world, 880, 596, 60, 40);
    // The keg at the foot of the tower, lit at step 10 — it blows at ~step 64,
    // leaving the rest of the shot for the debris to fly.
    const keg = makeBody({
      shape: 'circle', r: 20, x: 640, y: 560,
      material: MATERIALS.crate, materialName: 'bomb', seed: rng(),
    });
    keg.kind = 'bomb';
    addBody(world, keg);
    // A ball already rolling in from the left, onto the platform, at the tower.
    const b = ballAt(world, 200, 380, 26); b.vx = 480; b.vy = -60;
    void b;
    return {
      steps: 72,
      onStep: (step, w) => {
        if (step === 10) {
          keg.fuse = 0.001;
          spawnParticles(w, keg.x, keg.y, { count: 10, speed: 120, life: 0.4, colors: ['#ffd66b', '#ff9a3d'] });
        }
      },
    };
  }

  // 'end' — a challenge result: the bridge is complete, the test ball made it
  // across, the banner and the score panel show the visible result.
  setupChallenge(world, 'bridge');
  steelBeam(world, 640, 613, 0, 220);
  plank(world, 600, 597, 0.02);
  plank(world, 680, 597, -0.02);
  crateAt(world, 330, 596);
  crateAt(world, 330, 548);
  crateAt(world, 378, 596);
  const ball = world.challengeState.ball;
  ball.x = 800; ball.y = 560; ball.vx = 120;
  world.challengeState.phase = 'won';
  world.score = 500;
  // A small celebration burst near the ball.
  spawnParticles(world, 800, 540, {
    count: 30, speed: 200, life: 1.0, size: 4,
    colors: ['#ffd66b', '#58c98a', '#ffffff'],
  });
  showBanner(world, 'BRIDGE COMPLETE!', 'The test ball rolled across — +500 points', 'win', 999);
  return { steps: 40, onStep: null };
}

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot || !['start', 'play', 'end'].includes(shot)) return null;
  const seed = Number(params.get('seed') || '1') || 1;
  return { shot, seed };
}
