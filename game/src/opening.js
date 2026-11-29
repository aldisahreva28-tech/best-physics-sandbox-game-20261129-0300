// Tumbleforge — the opening yard: the little scene a fresh free-play game starts
// with, so the first screen already shows the game working (a tower, a ramp, a
// ball ready to roll). The player can clear it with C or build on top of it.

import { MATERIALS } from './config.js';
import { makeBody } from './physics.js';
import { addBody } from './world.js';

export function buildOpeningYard(world) {
  const rng = world.rng;
  const crate = (x, y) => addBody(world, makeBody({
    shape: 'box', w: 48, h: 48, x, y,
    material: MATERIALS.crate, materialName: 'crate', seed: rng(),
  }));
  const plank = (x, y, angle, w = 120) => addBody(world, makeBody({
    shape: 'box', w, h: 16, x, y, angle,
    material: MATERIALS.wood, materialName: 'wood', seed: rng(),
  }));
  const ball = (x, y, r = 22) => addBody(world, makeBody({
    shape: 'circle', r, x, y,
    material: MATERIALS.rubber, materialName: 'rubber', seed: rng(),
  }));

  // A small crate pyramid on the left.
  crate(240, 596); crate(292, 596); crate(266, 548);
  // A leaning plank ramp above it.
  plank(300, 520, -0.5, 140);
  // A ball resting on the ramp, ready to roll.
  ball(330, 480);
  // A couple of planks and a ball on the right, mid-yard.
  plank(900, 612, 0.15);
  plank(980, 612, -0.1);
  ball(1050, 560, 26);
  // A wheel, because wheels are fun.
  const wheel = makeBody({
    shape: 'circle', r: 30, x: 620, y: 590,
    material: MATERIALS.rubber, materialName: 'wheel', seed: rng(),
  });
  wheel.isWheel = true;
  addBody(world, wheel);
}
