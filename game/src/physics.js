// Tumbleforge — the physics engine. A small rigid-body engine written from scratch:
// circles and boxes, gravity, SAT collision for box/box, circle/box and circle/circle,
// sequential impulses with positional correction, rope distance constraints, and
// explosion impulses. No library, no external code.

import { WORLD } from './config.js';

let nextBodyId = 1;

// ---- vectors (plain {x, y} objects, tiny helpers) ----
export function v(x, y) { return { x, y }; }
export function vAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vScale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vDot(a, b) { return a.x * b.x + a.y * b.y; }
export function vCross(a, b) { return a.x * b.y - a.y * b.x; }
export function vLen(a) { return Math.hypot(a.x, a.y); }
export function vNorm(a) {
  const l = vLen(a);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
}
export function vRotate(a, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

// ---- bodies ----
export function makeBody(opts) {
  const shape = opts.shape; // 'circle' | 'box'
  const mat = opts.material;
  const area = shape === 'circle'
    ? Math.PI * opts.r * opts.r
    : opts.w * opts.h;
  const mass = opts.static ? 0 : Math.max(0.05, area * mat.density);
  const inertia = shape === 'circle'
    ? 0.5 * mass * opts.r * opts.r
    : (mass * (opts.w * opts.w + opts.h * opts.h)) / 12;
  return {
    id: nextBodyId++,
    shape,
    kind: opts.kind || 'part',       // part | bomb | anchor | testball | target
    material: opts.materialName,
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle || 0,
    angVel: 0,
    r: opts.r || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    mass, invMass: mass === 0 ? 0 : 1 / mass,
    inertia, invInertia: mass === 0 ? 0 : 1 / inertia,
    restitution: mat.restitution,
    friction: mat.friction,
    hp: mat.hp,
    maxHp: mat.hp,
    static: !!opts.static,
    sleeping: false,
    asleepFor: 0,
    color: opts.color,
    seed: opts.seed || 0,
    removed: false,
    // challenge bookkeeping
    isTarget: !!opts.isTarget,
    isTestBall: !!opts.isTestBall,
    isCrate: !!opts.isCrate,
    bornAt: 0,
  };
}

export function bodyVertices(b) {
  const hw = b.w / 2, hh = b.h / 2;
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const corners = [
    { x: -hw, y: -hh }, { x: hw, y: -hh },
    { x: hw, y: hh }, { x: -hw, y: hh },
  ];
  return corners.map((p) => ({
    x: b.x + p.x * c - p.y * s,
    y: b.y + p.x * s + p.y * c,
  }));
}

export function bodyAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function projectOnto(points, axis) {
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function closestPointOnSegment(p, a, b) {
  const ab = vSub(b, a);
  const t = Math.max(0, Math.min(1, vDot(vSub(p, a), ab) / Math.max(1e-9, vDot(ab, ab))));
  return { x: a.x + ab.x * t, y: a.y + ab.y * t };
}

// ---- collision detection: returns null or {nx, ny, pen, px, py} ----
export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return collideCircleBox(a, b);
  if (a.shape === 'box' && b.shape === 'circle') {
    const c = collideCircleBox(b, a);
    if (c) { c.nx = -c.nx; c.ny = -c.ny; }
    return c;
  }
  return collideBoxBox(a, b);
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist < 1e-9) return null;
  return {
    nx: dx / dist, ny: dy / dist,
    pen: minDist - dist,
    px: a.x + (dx / dist) * a.r, py: a.y + (dy / dist) * a.r,
  };
}

function collideCircleBox(circle, box) {
  // Transform circle centre into the box's local frame.
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const inside = lx >= -hw && lx <= hw && ly >= -hh && ly <= hh;
  let localNx, localNy, pen, px, py;
  if (inside) {
    // Push out along the shallowest axis. The normal points from the circle
    // toward the box (the impulse convention), so it is the opposite of the
    // direction the circle must travel to escape.
    const pxd = hw - Math.abs(lx), pyd = hh - Math.abs(ly);
    if (pxd < pyd) {
      localNx = lx >= 0 ? -1 : 1; localNy = 0; pen = pxd + circle.r;
    } else {
      localNx = 0; localNy = ly >= 0 ? -1 : 1; pen = pyd + circle.r;
    }
    px = circle.x; py = circle.y;
  } else {
    const ddx = lx - cx, ddy = ly - cy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return null;
    // Normal from the circle toward the box: the closest point minus the centre.
    localNx = -ddx / dist; localNy = -ddy / dist; pen = circle.r - dist;
    // Back to world space for the contact point.
    const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
    px = box.x + cx * wc - cy * ws;
    py = box.y + cx * ws + cy * wc;
  }
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  return {
    nx: localNx * wc - localNy * ws,
    ny: localNx * ws + localNy * wc,
    pen, px, py,
  };
}

function collideBoxBox(a, b) {
  const vertsA = bodyVertices(a);
  const vertsB = bodyVertices(b);
  const axes = [...bodyAxes(a), ...bodyAxes(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOnto(vertsA, axis);
    const pb = projectOnto(vertsB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Normal points from A to B.
  const toB = { x: b.x - a.x, y: b.y - a.y };
  if (vDot(bestAxis, toB) < 0) bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  // Contact point: average of the vertices of each box inside the other.
  const inside = [];
  const pointInBox = (p, box) => {
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const dx = p.x - box.x, dy = p.y - box.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return Math.abs(lx) <= box.w / 2 + 1 && Math.abs(ly) <= box.h / 2 + 1;
  };
  for (const p of vertsA) if (pointInBox(p, b)) inside.push(p);
  for (const p of vertsB) if (pointInBox(p, a)) inside.push(p);
  let px, py;
  if (inside.length > 0) {
    px = inside.reduce((s, p) => s + p.x, 0) / inside.length;
    py = inside.reduce((s, p) => s + p.y, 0) / inside.length;
  } else {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  }
  return { nx: bestAxis.x, ny: bestAxis.y, pen: minOverlap, px, py };
}

// ---- impulse solver ----
function applyImpulse(a, b, contact, restitution) {
  const nx = contact.nx, ny = contact.ny;
  const ra = { x: contact.px - a.x, y: contact.py - a.y };
  const rb = { x: contact.px - b.x, y: contact.py - b.y };
  const va = { x: a.vx - a.angVel * ra.y, y: a.vy + a.angVel * ra.x };
  const vb = { x: b.vx - b.angVel * rb.y, y: b.vy + b.angVel * rb.x };
  const rv = { x: vb.x - va.x, y: vb.y - va.y };
  const velAlong = rv.x * nx + rv.y * ny;
  if (velAlong > 0) return 0;
  // Restitution only for real impacts: a resting contact must not bounce.
  const e = velAlong < -60 ? restitution : 0;
  const raCross = vCross(ra, { x: nx, y: ny });
  const rbCross = vCross(rb, { x: nx, y: ny });
  const invMassSum = a.invMass + b.invMass
    + (raCross * raCross) * a.invInertia + (rbCross * rbCross) * b.invInertia;
  if (invMassSum < 1e-9) return 0;
  let j = -(1 + e) * velAlong / invMassSum;
  const ix = j * nx, iy = j * ny;
  a.vx -= ix * a.invMass; a.vy -= iy * a.invMass;
  a.angVel -= a.invInertia * vCross(ra, { x: ix, y: iy });
  b.vx += ix * b.invMass; b.vy += iy * b.invMass;
  b.angVel += b.invInertia * vCross(rb, { x: ix, y: iy });

  // Friction (Coulomb, tangent impulse clamped by the normal impulse).
  const tx = -ny, ty = nx;
  const va2 = { x: a.vx - a.angVel * ra.y, y: a.vy + a.angVel * ra.x };
  const vb2 = { x: b.vx - b.angVel * rb.y, y: b.vy + b.angVel * rb.x };
  const rv2 = { x: vb2.x - va2.x, y: vb2.y - va2.y };
  const velTan = rv2.x * tx + rv2.y * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -velTan / invMassSum;
  const maxFriction = j * mu;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  const fx = jt * tx, fy = jt * ty;
  a.vx -= fx * a.invMass; a.vy -= fy * a.invMass;
  a.angVel -= a.invInertia * vCross(ra, { x: fx, y: fy });
  b.vx += fx * b.invMass; b.vy += fy * b.invMass;
  b.angVel += b.invInertia * vCross(rb, { x: fx, y: fy });
  return Math.abs(j);
}

// ---- the world step ----
export function stepWorld(world, dt) {
  const bodies = world.bodies;
  const g = world.gravity * world.gravityDir; // gravityDir is +1 or -1
  // Integrate forces. Sleeping bodies stay put: they feel no gravity until
  // something wakes them, so a stack's weight never eats its own impulses.
  for (const b of bodies) {
    if (b.static || b.removed || b.sleeping) continue;
    b.vy += g * dt;
    if (world.wind !== 0) b.vx += world.wind * dt;
    // Damping.
    const damp = Math.max(0, 1 - WORLD.airDrag * dt);
    b.vx *= damp; b.vy *= damp;
    b.angVel *= Math.max(0, 1 - WORLD.angularDrag * dt);
    // Clamp wild speeds so chaos stays fair.
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 2400) { b.vx *= 2400 / sp; b.vy *= 2400 / sp; }
    if (Math.abs(b.angVel) > 18) b.angVel = Math.sign(b.angVel) * 18;
  }
  // Mouse joint spring (grab tool).
  if (world.mouseJoint) {
    const mj = world.mouseJoint;
    const b = mj.body;
    if (!b.removed && !b.static) {
      const target = mj.point;
      const k = 9000; // spring stiffness, scaled by mass below
      const fx = (target.x - b.x) * k * b.mass * dt;
      const fy = (target.y - b.y) * k * b.mass * dt;
      b.vx += fx * b.invMass;
      b.vy += fy * b.invMass;
      b.vx *= 0.92; b.vy *= 0.92;
    }
  }
  // Integrate positions.
  for (const b of bodies) {
    if (b.static || b.removed || b.sleeping) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
  }
  // Collisions: brute-force pairs, a few solver iterations. A sleeping body is
  // treated as static unless the impact is hard enough to wake it.
  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.removed) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.removed) continue;
      if (a.static && b.static) continue;
      if (a.sleeping && b.sleeping) continue;
      if (!aabbOverlap(a, b)) continue;
      const c = collide(a, b);
      if (!c) continue;
      // Wake a sleeping body on a hard hit; a gentle touch leaves it asleep.
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const approach = -(rvx * c.nx + rvy * c.ny);
      if (approach > 40) {
        if (a.sleeping) { a.sleeping = false; a.asleepFor = 0; }
        if (b.sleeping) { b.sleeping = false; b.asleepFor = 0; }
      }
      contacts.push({ a, b, ...c });
    }
  }
  // Solve with sleeping bodies as static: stash their inverse masses, zero them,
  // solve, then restore.
  const stashed = [];
  for (const c of contacts) {
    for (const b of [c.a, c.b]) {
      if (b.sleeping && b.invMass !== 0) {
        stashed.push([b, b.invMass, b.invInertia]);
        b.invMass = 0;
        b.invInertia = 0;
      }
    }
  }
  for (let iter = 0; iter < 4; iter++) {
    for (const c of contacts) {
      const rest = Math.min(c.a.restitution, c.b.restitution);
      const impulse = applyImpulse(c.a, c.b, c, rest);
      if (impulse > 6 && world.onImpact) world.onImpact(c, impulse);
    }
  }
  // Positional correction (split the overlap apart).
  for (const c of contacts) {
    const totalInv = c.a.invMass + c.b.invMass;
    if (totalInv < 1e-9) continue;
    const correction = Math.max(0, c.pen - 0.5) * 0.8 / totalInv;
    c.a.x -= c.nx * correction * c.a.invMass;
    c.a.y -= c.ny * correction * c.a.invMass;
    c.b.x += c.nx * correction * c.b.invMass;
    c.b.y += c.ny * correction * c.b.invMass;
  }
  for (const [b, invMass, invInertia] of stashed) {
    b.invMass = invMass;
    b.invInertia = invInertia;
  }
  // Rope constraints: keep the distance between two anchor points.
  for (const rope of world.ropes) {
    solveRope(world, rope);
  }
  // Ground + walls: the world is a walled yard.
  for (const b of bodies) {
    if (b.static || b.removed || b.sleeping) continue;
    collideWithBounds(b, world, dt);
  }
  // Sleep: bodies that barely move for a while stop being simulated.
  for (const b of bodies) {
    if (b.static || b.removed || b.sleeping) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 4 && Math.abs(b.angVel) < 0.05) {
      b.asleepFor += dt;
      if (b.asleepFor > 0.6) b.sleeping = true;
    } else {
      b.asleepFor = 0;
      b.sleeping = false;
    }
  }
  return contacts.length;
}

function aabbOverlap(a, b) {
  const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
  const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
  return Math.abs(a.x - b.x) < ra + rb && Math.abs(a.y - b.y) < ra + rb;
}

function collideWithBounds(b, world, dt) {
  const groundTop = WORLD.groundY;
  // Real extents: vertices for boxes, radius for circles.
  let minX, maxX, minY, maxY;
  if (b.shape === 'circle') {
    minX = b.x - b.r; maxX = b.x + b.r; minY = b.y - b.r; maxY = b.y + b.r;
  } else {
    const verts = bodyVertices(b);
    minX = Math.min(...verts.map((p) => p.x));
    maxX = Math.max(...verts.map((p) => p.x));
    minY = Math.min(...verts.map((p) => p.y));
    maxY = Math.max(...verts.map((p) => p.y));
  }
  // A body is "over the gap" only when its whole span sits inside it — a plank
  // spanning the gap still rests on the cliffs at either end.
  const overGap = world.gap && minX >= world.gap.x0 && maxX <= world.gap.x1;
  // Floor (the challenge gap leaves a hole; the pit floor is the bottom of the world).
  if (!overGap && maxY > groundTop) {
    const pen = maxY - groundTop;
    b.y -= pen;
    if (b.vy > 0) {
      const impact = b.vy;
      b.vy = -b.vy * (impact > 60 ? b.restitution : 0);
      if (Math.abs(b.vy) < 12) b.vy = 0;
      if (impact > 220 && world.onImpact) {
        world.onImpact({ a: b, b: null, px: b.x, py: groundTop, nx: 0, ny: -1, pen }, impact * 0.05);
      }
    }
    // Ground friction: boxes sliding stop, balls keep rolling a while.
    const grip = b.shape === 'circle' ? 0.35 : 2.2;
    b.vx *= Math.max(0, 1 - grip * dt);
    b.angVel *= Math.max(0, 1 - (b.shape === 'circle' ? 0.4 : 2.5) * dt);
  }
  // Ceiling.
  if (minY < 8) { b.y += 8 - minY; if (b.vy < 0) b.vy = -b.vy * b.restitution; }
  // Side walls.
  if (minX < 8) { b.x += 8 - minX; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
  if (maxX > WORLD.width - 8) { b.x -= maxX - (WORLD.width - 8); if (b.vx > 0) b.vx = -b.vx * b.restitution; }
  // Fell into the gap: rest on the pit floor instead of falling forever.
  if (world.gap && b.y > WORLD.height + 80) {
    b.y = WORLD.height + 80;
    b.vy = 0; b.vx = 0;
  }
}

function solveRope(world, rope) {
  const a = rope.bodyA, b = rope.bodyB;
  if (!a || !b || a.removed || b.removed) return;
  const pa = worldPoint(a, rope.localA);
  const pb = worldPoint(b, rope.localB);
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return;
  // Rope only pulls: it can go slack, never push.
  const slack = dist - rope.length;
  if (slack <= 0) return;
  const nx = dx / dist, ny = dy / dist;
  // A sleeping body holds its end like an anchor unless the pull is strong.
  if (a.sleeping && slack > 8) { a.sleeping = false; a.asleepFor = 0; }
  if (b.sleeping && slack > 8) { b.sleeping = false; b.asleepFor = 0; }
  const invA = a.sleeping ? 0 : a.invMass;
  const invB = b.sleeping ? 0 : b.invMass;
  const totalInv = invA + invB;
  if (totalInv < 1e-9) return;
  const correction = slack * 0.5;
  a.x += nx * correction * (invA / totalInv) * 2;
  a.y += ny * correction * (invA / totalInv) * 2;
  b.x -= nx * correction * (invB / totalInv) * 2;
  b.y -= ny * correction * (invB / totalInv) * 2;
}

export function worldPoint(body, local) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return {
    x: body.x + local.x * c - local.y * s,
    y: body.y + local.x * s + local.y * c,
  };
}

export function localPoint(body, worldPt) {
  const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
  const dx = worldPt.x - body.x, dy = worldPt.y - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

// Explosion: radial impulse + damage falloff. Returns the bodies it hit.
export function explode(world, x, y, radius, power) {
  const hit = [];
  for (const b of world.bodies) {
    if (b.static || b.removed) continue;
    const dx = b.x - x, dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    const reach = radius + (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2);
    if (dist > reach) continue;
    const falloff = 1 - Math.min(1, dist / reach);
    const dir = dist < 1e-6 ? { x: 0, y: -1 } : { x: dx / dist, y: dy / dist };
    // A straight impulse: Δv = J / m. At close range a crate leaves at roughly
    // 900 px/s — far enough to matter, slow enough to stay in the yard.
    const impulse = power * (0.35 + 0.65 * falloff);
    b.vx += dir.x * impulse * b.invMass;
    b.vy += dir.y * impulse * b.invMass - 220 * falloff;
    b.angVel += (Math.random() - 0.5) * 14 * falloff;
    b.sleeping = false;
    b.asleepFor = 0;
    const dmg = Math.round(120 * falloff);
    b.hp -= dmg;
    hit.push(b);
  }
  return hit;
}

export { closestPointOnSegment };
