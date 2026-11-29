// Tumbleforge — rendering. Canvas 2D: sky, sun, drifting clouds, hills, the ground
// (with the challenge gap), every body with its material texture, ropes, particles,
// the toolbar, the HUD score panel and the big result banners.

import { WORLD, PALETTE, TOOLS } from './config.js';
import { paintBody } from './parts.js';
import { computeScore } from './world.js';

const TOOLBAR_Y = 8;
const TOOLBAR_H = 64;
const TOOL_SIZE = 52;

export function toolRects() {
  return TOOLS.map((t, i) => ({
    tool: t,
    x: 10 + i * (TOOL_SIZE + 6),
    y: TOOLBAR_Y,
    w: TOOL_SIZE,
    h: TOOLBAR_H,
  }));
}

export function render(ctx, world, ui, time) {
  ctx.save();
  // Screen shake.
  if (world.shake > 0.2) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    world.shake *= 0.86;
    if (world.shake < 0.2) world.shake = 0;
  }
  drawSky(ctx, world, time);
  drawGround(ctx, world);
  drawLaunchZone(ctx, world);
  // Ropes under the bodies they tie.
  for (const rope of world.ropes) drawRope(ctx, world, rope);
  // Bodies, sorted so static scenery draws first.
  const sorted = [...world.bodies].sort((a, b) => (a.static ? -1 : 1) - (b.static ? -1 : 1));
  for (const b of sorted) {
    if (b.removed) continue;
    paintBody(ctx, b);
  }
  drawParticles(ctx, world);
  drawGhost(ctx, world, ui);
  ctx.restore();

  // Screen-space UI on top.
  drawToolbar(ctx, world, ui);
  drawHud(ctx, world, ui);
  drawChallengePanel(ctx, world);
  drawBanner(ctx, world);
  drawHelp(ctx, ui);
  if (world.paused) drawPaused(ctx);
}

function drawSky(ctx, world, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, WORLD.width + 40, WORLD.groundY + 20);
  // Sun.
  const sunX = 890, sunY = 88;
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,107,0.35)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, Math.PI * 2); ctx.fill();
  // Clouds drift slowly.
  ctx.fillStyle = PALETTE.cloud;
  for (let i = 0; i < 5; i++) {
    const speed = 6 + i * 2;
    const cx = ((i * 263 + time * speed) % (WORLD.width + 320)) - 160;
    const cy = 56 + i * 34;
    cloud(ctx, cx, cy, 1 + (i % 3) * 0.25);
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(-20, WORLD.groundY);
  for (let x = -20; x <= WORLD.width + 20; x += 40) {
    ctx.lineTo(x, WORLD.groundY - 46 - Math.sin(x * 0.006 + 1.2) * 26);
  }
  ctx.lineTo(WORLD.width + 20, WORLD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(-20, WORLD.groundY);
  for (let x = -20; x <= WORLD.width + 20; x += 40) {
    ctx.lineTo(x, WORLD.groundY - 18 - Math.sin(x * 0.011 + 4.0) * 12);
  }
  ctx.lineTo(WORLD.width + 20, WORLD.groundY);
  ctx.closePath(); ctx.fill();
}

function cloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.arc(x, y, 22 * scale, 0, Math.PI * 2);
  ctx.arc(x + 24 * scale, y + 4 * scale, 18 * scale, 0, Math.PI * 2);
  ctx.arc(x - 26 * scale, y + 6 * scale, 16 * scale, 0, Math.PI * 2);
  ctx.arc(x + 4 * scale, y - 12 * scale, 17 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  const g = WORLD.groundY;
  ctx.fillStyle = PALETTE.groundFill;
  if (world.gap) {
    // Ground in two slabs with a pit between them.
    ctx.fillRect(0, g, world.gap.x0, WORLD.height - g);
    ctx.fillRect(world.gap.x1, g, WORLD.width - world.gap.x1, WORLD.height - g);
    // Pit walls.
    ctx.fillStyle = PALETTE.groundDeep;
    ctx.fillRect(world.gap.x0 - 6, g, 6, WORLD.height - g);
    ctx.fillRect(world.gap.x1, g, 6, WORLD.height - g);
    // Warning chevrons on the cliff edges.
    ctx.fillStyle = '#e8b13c';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(world.gap.x0 - 14 - i * 0, g + 6 + i * 12, 10, 6);
      ctx.fillRect(world.gap.x1 + 4, g + 6 + i * 12, 10, 6);
    }
  } else {
    ctx.fillRect(0, g, WORLD.width, WORLD.height - g);
  }
  // Grass top.
  ctx.fillStyle = '#6fae56';
  if (world.gap) {
    ctx.fillRect(0, g, world.gap.x0, 10);
    ctx.fillRect(world.gap.x1, g, WORLD.width - world.gap.x1, 10);
  } else {
    ctx.fillRect(0, g, WORLD.width, 10);
  }
  ctx.fillStyle = PALETTE.groundTop;
  if (world.gap) {
    ctx.fillRect(0, g + 10, world.gap.x0, 4);
    ctx.fillRect(world.gap.x1, g + 10, WORLD.width - world.gap.x1, 4);
  } else {
    ctx.fillRect(0, g + 10, WORLD.width, 4);
  }
  // Dirt speckle.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 0; i < 60; i++) {
    const x = ((i * 197.3) % WORLD.width);
    const y = g + 22 + ((i * 89.1) % 70);
    if (world.gap && x > world.gap.x0 - 10 && x < world.gap.x1 + 10) continue;
    ctx.fillRect(x, y, 5, 3);
  }
}

function drawLaunchZone(ctx, world) {
  if (world.challenge !== 'launch' || !world.challengeState) return;
  const z = world.challengeState.zone;
  ctx.save();
  ctx.fillStyle = 'rgba(232,177,60,0.35)';
  ctx.fillRect(z.x0, WORLD.groundY - 4, z.x1 - z.x0, 8);
  ctx.strokeStyle = '#e8b13c';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(z.x0, WORLD.groundY - 46, z.x1 - z.x0, 50);
  ctx.setLineDash([]);
  ctx.fillStyle = '#7a5a10';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ TARGET ZONE ★', (z.x0 + z.x1) / 2, WORLD.groundY - 54);
  ctx.restore();
}

function drawRope(ctx, world, rope) {
  const a = rope.bodyA, b = rope.bodyB;
  if (!a || !b || a.removed || b.removed) return;
  const pa = ropePoint(a, rope.localA);
  const pb = ropePoint(b, rope.localB);
  // Sagging curve between the two anchor points.
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const sag = Math.max(0, rope.length - dist) * 0.45 + 6;
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.quadraticCurveTo(mx, my + sag, pb.x, pb.y);
  ctx.stroke();
  ctx.fillStyle = '#8a6b3a';
  ctx.beginPath(); ctx.arc(pa.x, pa.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(pb.x, pb.y, 4, 0, Math.PI * 2); ctx.fill();
}

function ropePoint(body, local) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return {
    x: body.x + local.x * c - local.y * s,
    y: body.y + local.x * s + local.y * c,
  };
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, world, ui) {
  if (!ui.ghost || ui.mouse.y < TOOLBAR_Y + TOOLBAR_H + 8) return;
  const g = ui.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle);
  if (g.shape === 'circle') {
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = g.color;
    ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  if (g.shape === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h);
  }
  ctx.setLineDash([]);
  ctx.restore();
  // Grid snap marker.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(g.x, g.y, 3, 0, Math.PI * 2); ctx.fill();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawToolbar(ctx, world, ui) {
  panel(ctx, 4, TOOLBAR_Y - 4, 10 + TOOLS.length * (TOOL_SIZE + 6), TOOLBAR_H + 12);
  for (const r of toolRects()) {
    const active = ui.tool.id === r.tool.id;
    ctx.fillStyle = active ? '#2c3e55' : '#1c2733';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = active ? PALETTE.accent : '#46586c';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    drawToolIcon(ctx, r.tool, r.x + r.w / 2, r.y + 22);
    ctx.fillStyle = active ? '#ffd66b' : PALETTE.textDim;
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.tool.name.split(' ')[0].toUpperCase(), r.x + r.w / 2, r.y + 40);
    ctx.fillStyle = '#7e8b9a';
    ctx.font = '9px sans-serif';
    ctx.fillText(`[${r.tool.key}]`, r.x + r.w / 2, r.y + 50);
  }
  // Title + mode on the right of the toolbar.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('TUMBLEFORGE', WORLD.width - 14, 32);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(world.challenge ? `CHALLENGE: ${world.challenge.toUpperCase()}` : 'FREE PLAY SANDBOX', WORLD.width - 14, 52);
  ctx.textAlign = 'left';
}

function drawToolIcon(ctx, tool, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (tool.kind === 'box') {
    const mat = { wood: '#b07a3e', steel: '#7d8b9a', stone: '#9a938a', crate: '#c98f2e' }[tool.shape];
    ctx.fillStyle = mat;
    ctx.fillRect(-16, -6, 32, 12);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-16, -6, 32, 12);
    if (tool.shape === 'crate') {
      ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(16, 6); ctx.moveTo(16, -6); ctx.lineTo(-16, 6); ctx.stroke();
    }
  } else if (tool.kind === 'ball') {
    ctx.fillStyle = tool.shape === 'wheel' ? '#2e3440' : '#e4572e';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
    if (tool.shape === 'wheel') {
      ctx.fillStyle = '#8a94a3';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (tool.kind === 'rope') {
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, 10); ctx.quadraticCurveTo(0, -12, 14, 8); ctx.stroke();
    ctx.fillStyle = '#d8c49a';
    ctx.beginPath(); ctx.arc(-14, 10, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, 8, 3, 0, Math.PI * 2); ctx.fill();
  } else if (tool.kind === 'bomb') {
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✹', 0, 0);
  } else if (tool.kind === 'grab') {
    ctx.fillStyle = '#f4f1e6';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✋', 0, 0);
  } else if (tool.kind === 'erase') {
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, world, ui) {
  const s = computeScore(world);
  const x = 10, y = WORLD.height - 92, w = 300, h = 82;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${s.total}`, x + 12, y + 22);
  ctx.fillStyle = PALETTE.accent2;
  ctx.font = '12px sans-serif';
  ctx.fillText(`Build ${s.buildScore}  •  Challenge ${world.score}`, x + 12, y + 40);
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(`Parts ${s.parts}  •  Height ${s.height}px  •  Standing ${s.stability}%`, x + 12, y + 58);
  // Stability bar.
  ctx.fillStyle = '#2c3e55';
  ctx.fillRect(x + 12, y + 66, 150, 6);
  ctx.fillStyle = s.stability > 70 ? PALETTE.accent2 : s.stability > 40 ? PALETTE.accent : PALETTE.danger;
  ctx.fillRect(x + 12, y + 66, 150 * (s.stability / 100), 6);

  // Status line bottom-right: keys.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244,241,230,0.85)';
  ctx.font = '12px sans-serif';
  const status = [
    world.paused ? '⏸ PAUSED (Space)' : 'Space pause',
    `R rotate`,
    `V gravity ${world.gravityDir === 1 ? '↓' : '↑'}`,
    `W wind gust`,
    `M ${ui.audio.muted ? 'muted' : 'sound'}`,
    'H help',
  ].join('   •   ');
  ctx.fillText(status, WORLD.width - 12, WORLD.height - 12);
  ctx.textAlign = 'left';
}

function drawChallengePanel(ctx, world) {
  if (!world.challenge || !world.challengeState) return;
  const st = world.challengeState;
  const x = WORLD.width - 330, y = 92, w = 320, h = 86;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 14px sans-serif';
  const name = { bridge: 'BRIDGE THE GAP', tower: 'TOWER TAKEDOWN', launch: 'LAUNCH THE CRATE' }[world.challenge];
  ctx.fillText(name, x + 12, y + 20);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '12px sans-serif';
  wrapText(ctx, st.hint, x + 12, y + 38, w - 24, 15);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px sans-serif';
  let result = '';
  if (world.challenge === 'bridge') {
    result = st.phase === 'won' ? '✓ COMPLETE — +500' : st.phase === 'rolling' ? '… ball rolling …' : 'Press T to roll the ball';
  } else if (world.challenge === 'tower') {
    result = st.phase === 'won' ? '✓ COMPLETE — +500' : `Blocks knocked off: ${st.knocked || 0} / ${st.targets.length}`;
  } else if (world.challenge === 'launch') {
    result = st.phase === 'won' ? `✓ COMPLETE — +500` : `Best throw: ${st.best || 0}px  (target 680px+)`;
  }
  ctx.fillText(result, x + 12, y + 74);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b || world.time > b.until) return;
  const cx = WORLD.width / 2;
  const y = 200;
  ctx.save();
  ctx.textAlign = 'center';
  const colors = { win: '#58c98a', fail: '#e4572e', info: '#ffb02e' };
  ctx.fillStyle = colors[b.kind] || colors.info;
  ctx.font = 'bold 44px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.fillText(b.title, cx, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(b.sub, cx, y + 32);
  ctx.restore();
}

function drawHelp(ctx, ui) {
  if (!ui.showHelp) return;
  const w = 520, h = 330;
  const x = (WORLD.width - w) / 2, y = (WORLD.height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('HOW TO PLAY — TUMBLEFORGE', x + 20, y + 34);
  const lines = [
    'Build with the toolbar (keys 1–8), then watch physics do its thing.',
    '• Click to place a part. R / Q rotate it, drag to aim a plank.',
    '• Grab (G) drags parts around — fling them!',
    '• Rope (7): drag from one part to another to tie them together.',
    '• Powder keg (8): place it, click it again to light the fuse.',
    '• Space pauses. V flips gravity. W blows a wind gust.',
    '• C clears the yard. Z undoes your last placement.',
    '',
    'CHALLENGES (top-right buttons or keys B / T / L):',
    '• Bridge the Gap — span the gap, press T to roll the test ball.',
    '• Tower Takedown — knock every red block off the platform.',
    '• Launch the Crate — fling the crate into the gold zone.',
    '',
    'Score = build mass + height + stability, plus 500 per challenge.',
    'Press H to close this panel.',
  ];
  ctx.font = '13px sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  lines.forEach((line, i) => ctx.fillText(line, x + 20, y + 62 + i * 17));
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,28,38,0.45)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⏸ PAUSED', WORLD.width / 2, WORLD.height / 2);
  ctx.font = '16px sans-serif';
  ctx.fillText('Press Space to resume', WORLD.width / 2, WORLD.height / 2 + 32);
  ctx.restore();
}
