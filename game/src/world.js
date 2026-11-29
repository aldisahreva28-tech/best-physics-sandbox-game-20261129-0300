// Tumbleforge — world state: the bodies, ropes, particles and score that make up a
// scene, plus the helpers that build, clear and measure it.

import { WORLD } from './config.js';
import { mulberry32 } from './random.js';
import { explode } from './physics.js';

export function createWorld(seed = 1) {
  return {
    bodies: [],
    ropes: [],
    particles: [],
    gravity: WORLD.gravity,
    gravityDir: 1,
    wind: 0,
    windTimer: 0,
    time: 0,
    stepCount: 0,
    paused: false,
    shake: 0,
    gap: null,            // {x0, x1} — a hole in the ground for the bridge challenge
    mouseJoint: null,
    onImpact: null,       // set by main.js: (contact, impulse) => sound + particles
    onExplode: null,
    score: 0,
    partsPlaced: 0,
    challenge: null,      // 'bridge' | 'tower' | 'launch' | null (free play)
    challengeState: null, // per-challenge runtime data, owned by challenges.js
    banner: null,         // {title, sub, kind, until}
    rng: mulberry32(seed),
    seed,
  };
}

export function addBody(world, body) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  body.bornAt = world.time;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.removed = true;
  world.ropes = world.ropes.filter((r) => r.bodyA !== body && r.bodyB !== body);
  if (world.mouseJoint && world.mouseJoint.body === body) world.mouseJoint = null;
}

export function sweepRemoved(world) {
  world.bodies = world.bodies.filter((b) => !b.removed);
}

export function clearWorld(world, keepStatics = false) {
  world.bodies = keepStatics ? world.bodies.filter((b) => b.static) : [];
  world.ropes = [];
  world.particles = [];
  world.mouseJoint = null;
  world.score = 0;
  world.partsPlaced = 0;
  world.gap = null;
  world.challengeState = null;
}

// ---- particles: dust, splinters, sparks, smoke ----
export function spawnParticles(world, x, y, opts = {}) {
  const count = opts.count || 12;
  const speed = opts.speed || 160;
  const life = opts.life || 0.7;
  const colors = opts.colors || ['#d8c49a', '#b09a72', '#8a7a5c'];
  const gravity = opts.gravity ?? 500;
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= WORLD.maxParticles) return;
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.9);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s + (opts.vx || 0),
      vy: Math.sin(a) * s + (opts.vy || 0),
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
      size: 2 + Math.random() * (opts.size || 4),
      color: colors[Math.floor(Math.random() * colors.length)],
      gravity,
      spin: (Math.random() - 0.5) * 10,
      angle: Math.random() * Math.PI * 2,
    });
  }
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.angle += p.spin * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0 && p.y < WORLD.height + 20);
}

// ---- scoring: what the player's construction is worth, right now ----
export function computeScore(world) {
  const parts = world.bodies.filter((b) => !b.static && !b.removed && b.kind === 'part');
  let mass = 0;
  let top = WORLD.groundY;
  let standing = 0;
  for (const b of parts) {
    mass += b.mass;
    const topEdge = b.y - (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2);
    if (topEdge < top) top = topEdge;
    if (b.sleeping || Math.hypot(b.vx, b.vy) < 30) standing++;
  }
  const height = Math.max(0, WORLD.groundY - top);
  const stability = parts.length === 0 ? 100 : Math.round((standing / parts.length) * 100);
  const buildScore = Math.round(mass * 0.9 + height * 1.2 + parts.length * 25);
  return {
    parts: parts.length,
    mass: Math.round(mass),
    height: Math.round(height),
    stability,
    buildScore,
    total: buildScore + world.score,
  };
}

// ---- bombs: light the fuse, then boom ----
export function detonateBomb(world, bomb) {
  if (bomb.removed || bomb.fuse > 0) return;
  bomb.fuse = 0.001; // lit: the fuse burns in world update
}

export function updateBombs(world, dt) {
  for (const b of [...world.bodies]) {
    if (b.kind !== 'bomb' || b.removed) continue;
    if (b.fuse > 0) {
      b.fuse += dt;
      // Sparks while the fuse burns.
      if (Math.random() < 0.5) {
        spawnParticles(world, b.x, b.y - b.r, {
          count: 2, speed: 90, life: 0.3, size: 2,
          colors: ['#ffd66b', '#ff9a3d', '#fff3c4'], gravity: -60,
        });
      }
      if (b.fuse >= 0.9) {
        const hit = explode(world, b.x, b.y, 190, 2200);
        spawnParticles(world, b.x, b.y, {
          count: 46, speed: 420, life: 0.9, size: 6,
          colors: ['#ff9a3d', '#ffd66b', '#e4572e', '#5c4326', '#fff3c4'],
        });
        world.shake = Math.max(world.shake, 16);
        if (world.onExplode) world.onExplode(b, hit);
        // Broken parts fall apart; the keg itself is gone.
        for (const h of hit) {
          if (h.hp <= 0 && h !== b) {
            spawnParticles(world, h.x, h.y, {
              count: 14, speed: 200, life: 0.8, size: 5,
              colors: ['#b07a3e', '#8a5c28', '#d09a55'],
            });
            removeBody(world, h);
          }
        }
        removeBody(world, b);
      }
    }
  }
}

// ---- banners: the big result text over the scene ----
export function showBanner(world, title, sub, kind = 'info', seconds = 3.5) {
  world.banner = { title, sub, kind, until: world.time + seconds };
}
