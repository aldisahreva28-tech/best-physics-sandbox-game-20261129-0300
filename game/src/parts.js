// Tumbleforge — part definitions: what each spawnable piece is, and how its material
// is painted on canvas (wood grain, steel rivets, stone speckle, wheel spokes).

import { MATERIALS } from './config.js';
import { makeBody } from './physics.js';

// Build a body for a toolbar tool. `tool` comes from TOOLS in config.js.
export function spawnPart(tool, x, y, angle, rng) {
  const matName = tool.shape === 'wheel' ? 'rubber' : tool.shape;
  const mat = MATERIALS[matName];
  const seed = rng ? rng() : Math.random();
  if (tool.kind === 'ball') {
    const body = makeBody({
      shape: 'circle', r: tool.r, x, y, angle,
      material: mat, materialName: tool.shape, seed,
    });
    body.isWheel = tool.shape === 'wheel';
    return body;
  }
  if (tool.kind === 'box') {
    const body = makeBody({
      shape: 'box', w: tool.w, h: tool.h, x, y, angle,
      material: mat, materialName: tool.shape, seed,
    });
    body.isCrate = tool.shape === 'crate';
    return body;
  }
  if (tool.kind === 'bomb') {
    const body = makeBody({
      shape: 'circle', r: 20, x, y, angle,
      material: MATERIALS.crate, materialName: 'bomb', seed,
    });
    body.kind = 'bomb';
    body.fuse = 0; // 0 = armed, counts down once lit
    return body;
  }
  return null;
}

// ---- material painting: every body is drawn by render.js through these helpers ----

// Deterministic pseudo-random from a seed, so a body's grain never flickers.
export function grain(seed, i) {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function paintBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const mat = MATERIALS[b.material] || MATERIALS.wood;
  if (b.shape === 'circle') {
    paintCircle(ctx, b, mat);
  } else {
    paintBox(ctx, b, mat);
  }
  // Damage cracks when hp is low.
  if (b.hp < b.maxHp * 0.55) {
    ctx.strokeStyle = 'rgba(30,20,10,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = b.shape === 'circle' ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const a = grain(b.seed, i + 40) * Math.PI * 2;
      const r0 = (b.shape === 'circle' ? b.r : Math.min(b.w, b.h) / 2) * 0.25;
      const r1 = (b.shape === 'circle' ? b.r : Math.min(b.w, b.h) / 2) * 0.95;
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a + 0.4) * r1, Math.sin(a + 0.4) * r1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function paintBox(ctx, b, mat) {
  const hw = b.w / 2, hh = b.h / 2;
  ctx.fillStyle = mat.fill;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  // Edge shading: light top, dark bottom.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-hw, -hh, b.w, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-hw, hh - 4, b.w, 4);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw + 1, -hh + 1, b.w - 2, b.h - 2);

  if (b.material === 'wood') {
    // Grain lines along the length.
    ctx.strokeStyle = 'rgba(90,55,15,0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const y = -hh + (i + 0.7) * (b.h / 3.4) + (grain(b.seed, i) - 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, y);
      ctx.bezierCurveTo(-hw + b.w * 0.3, y + (grain(b.seed, i + 9) - 0.5) * 5,
        hw - b.w * 0.3, y + (grain(b.seed, i + 17) - 0.5) * 5, hw - 4, y);
      ctx.stroke();
    }
    // End caps.
    ctx.fillStyle = mat.dark;
    ctx.fillRect(-hw, -hh, 5, b.h);
    ctx.fillRect(hw - 5, -hh, 5, b.h);
  } else if (b.material === 'steel') {
    // Brushed sheen + rivets.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-hw, -hh + 2, b.w, 3);
    ctx.fillStyle = mat.light;
    const nx = Math.max(2, Math.floor(b.w / 36));
    for (let i = 0; i < nx; i++) {
      const x = -hw + (i + 0.5) * (b.w / nx);
      ctx.beginPath(); ctx.arc(x, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mat.dark;
      ctx.beginPath(); ctx.arc(x, 0, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mat.light;
    }
  } else if (b.material === 'stone') {
    // Speckle.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 10; i++) {
      const x = (grain(b.seed, i) - 0.5) * (b.w - 10);
      const y = (grain(b.seed, i + 20) - 0.5) * (b.h - 10);
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-hw + 4, -hh + 4, b.w - 8, b.h - 8);
  } else if (b.material === 'crate') {
    // Cross braces.
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, -hh + 3); ctx.lineTo(hw - 3, hh - 3);
    ctx.moveTo(hw - 3, -hh + 3); ctx.lineTo(-hw + 3, hh - 3);
    ctx.stroke();
    ctx.fillStyle = mat.light;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▲', 0, -1);
  } else if (b.material === 'bomb') {
    // Powder keg: handled as a circle; boxes never use this.
  }
  // Target marking.
  if (b.isTarget) {
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-hw - 3, -hh - 3, b.w + 6, b.h + 6);
    ctx.setLineDash([]);
  }
}

function paintCircle(ctx, b, mat) {
  if (b.material === 'bomb') {
    // Powder keg: dark barrel with a sparking fuse.
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5c4326';
    ctx.beginPath(); ctx.arc(0, 0, b.r - 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1d10';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r - 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(0, -b.r + 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd66b';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✹', 0, 1);
    return;
  }
  ctx.fillStyle = mat.fill;
  ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, b.r - 1.2, 0, Math.PI * 2); ctx.stroke();
  // Highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(-b.r * 0.35, -b.r * 0.35, b.r * 0.45, 0, Math.PI * 2); ctx.fill();

  if (b.isWheel) {
    // Tyre + hub + spokes.
    ctx.fillStyle = '#1d222c';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a94a3';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2e3440';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * b.r * 0.52, Math.sin(a) * b.r * 0.52);
      ctx.stroke();
    }
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else {
    // Rubber ball: seam.
    ctx.strokeStyle = mat.light;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, 0.3, Math.PI - 0.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, Math.PI + 0.3, Math.PI * 2 - 0.4); ctx.stroke();
  }
}
