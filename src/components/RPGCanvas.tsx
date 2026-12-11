import { useEffect, useRef } from 'react';
import { MAP_COLS, MAP_ROWS, MAP_TILES, TILE_SIZE } from '../data/mapData';
import type { ChestData } from '../data/mapData';
import { ORIGINAL_BACKGROUND_AVAILABLE, ORIGINAL_BACKGROUND_PATH } from '../data/restoration';

export type Direction = 'up' | 'down' | 'left' | 'right';

interface Props {
  player: { col: number; row: number; dir: Direction; frame: number; moving: boolean };
  chests: ChestData[];
  onAction: () => void;
  openChestId: number | null;
  preview?: boolean;
}

type Ctx = CanvasRenderingContext2D;
const WORLD_WIDTH = MAP_COLS * TILE_SIZE;
const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE;
const hash = (c: number, r: number) => ((c * 73856093) ^ (r * 19349663)) >>> 0;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function light(ctx: Ctx, x: number, y: number, radius: number, color: string) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Deterministic pseudo-random source for the baked planet textures.
const noise = (a: number, b: number) => hash(a, b);

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Crater bowl with a lit upper-left rim and a shaded lower-right wall.
function drawCrater(ctx: Ctx, cx: number, cy: number, r: number, seed: number) {
  const ry = Math.round(r * 0.62);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.02 + i * 0.1);
    ctx.strokeStyle = 'rgba(74,101,128,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (ry + 2));
    ctx.lineTo(cx + Math.cos(a) * (r + 13 + (seed % 9)), cy + Math.sin(a) * (ry + 8 + (seed % 5)));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8,12,18,0.55)';
  ctx.beginPath(); ctx.ellipse(cx + 5, cy + 5, r + 3, ry + 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b121b';
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI * 2); ctx.fill();
  const floorGrad = ctx.createRadialGradient(cx - r * 0.35, cy - ry * 0.55, r * 0.1, cx, cy, r);
  floorGrad.addColorStop(0, '#22303e');
  floorGrad.addColorStop(1, '#0e1620');
  ctx.fillStyle = floorGrad;
  ctx.beginPath(); ctx.ellipse(cx, cy, r - 3, ry - 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a6580'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * 1.06, Math.PI * 1.72); ctx.stroke();
  ctx.strokeStyle = '#6b93b4'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, r - 1, ry - 1, 0, Math.PI * 1.12, Math.PI * 1.62); ctx.stroke();
  ctx.strokeStyle = '#070c12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * -0.02, Math.PI * 0.98); ctx.stroke();
  for (let i = 0; i < 3 + (seed % 3); i++) {
    const a = (noise(seed + i, 5) % 360) * (Math.PI / 180);
    const d = (r - 6) * (0.25 + (noise(seed, i) % 50) / 100);
    const rx = cx + Math.cos(a) * d;
    const ry2 = cy + Math.sin(a) * d * 0.6;
    rect(ctx, '#22303e', rx, ry2, 3, 2);
    rect(ctx, '#4a6580', rx, ry2, 3, 1);
  }
}

// The planet: deep space, stars, cratered terrain, rocky rim and the
// atmosphere halo. Baked once into an offscreen canvas.
function makePlanet() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  rect(ctx, '#05070e', 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  for (let i = 0; i < 430; i++) {
    const sx = noise(i, 11) % WORLD_WIDTH;
    const sy = noise(7, i) % WORLD_HEIGHT;
    const t = noise(i, 3) % 10;
    if (t === 0) rect(ctx, '#e8eef7', sx, sy, 2, 2);
    else if (t < 4) rect(ctx, '#9fb4c8', sx, sy, 1, 1);
    else rect(ctx, '#5c7286', sx, sy, 1, 1);
  }
  for (let i = 0; i < 14; i++) {
    const sx = noise(i, 97) % WORLD_WIDTH;
    const sy = noise(41, i) % WORLD_HEIGHT;
    rect(ctx, '#8fa8bf', sx - 2, sy, 5, 1);
    rect(ctx, '#8fa8bf', sx, sy - 2, 1, 5);
    rect(ctx, '#f2f7fc', sx, sy, 1, 1);
  }

  // Planet body: layered regolith — plains, dust, slabs, gravel, grain.
  ctx.save();
  roundRectPath(ctx, 18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36, 170);
  ctx.clip();
  rect(ctx, '#22303c', 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  const patches = ['#233040', '#273443', '#202c39', '#2b3743', '#243544', '#1a232d'];
  for (let i = 0; i < 150; i++) {
    const x = noise(i, 13) % WORLD_WIDTH;
    const y = noise(17, i) % WORLD_HEIGHT;
    const rx = 60 + (noise(i, 19) % 150);
    ctx.fillStyle = patches[noise(i, 23) % 6];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * (0.3 + (noise(i, 29) % 30) / 100), (noise(i, 31) % 6) / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = noise(i, 79) % WORLD_WIDTH;
    const y = noise(83, i) % WORLD_HEIGHT;
    const rx = 40 + (noise(i, 89) % 80);
    ctx.fillStyle = i % 2 ? 'rgba(104,134,162,0.10)' : 'rgba(6,10,16,0.16)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.12, (noise(i, 91) % 6) / 2, 0, Math.PI * 2); ctx.fill();
  }
  // Warm mineral dust so the cold palette gains range.
  for (let i = 0; i < 90; i++) {
    const x = noise(i, 37) % WORLD_WIDTH;
    const y = noise(41, i) % WORLD_HEIGHT;
    const rx = 16 + (noise(i, 43) % 44);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(146,112,68,0.13)' : i % 3 === 1 ? 'rgba(104,100,58,0.11)' : 'rgba(58,110,112,0.10)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * (0.35 + (noise(i, 47) % 30) / 100), (noise(i, 49) % 6) / 2, 0, Math.PI * 2); ctx.fill();
  }
  // Wind-blown dust streaks: thin, faint, mostly diagonal.
  for (let i = 0; i < 260; i++) {
    const x = noise(i, 47) % WORLD_WIDTH;
    const y = noise(53, i) % WORLD_HEIGHT;
    const len = 18 + (noise(i, 59) % 46);
    ctx.strokeStyle = i % 3 ? 'rgba(122,152,180,0.10)' : 'rgba(8,13,20,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - Math.round(len / 6));
    ctx.stroke();
  }
  // Rock slabs: irregular polygons with a cast shadow and a lit upper edge.
  const slab = (cx: number, cy: number, w: number, h: number, s: number) => {
    const n = 5 + (s % 3);
    const pts: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = 0.5 + ((s >> (k * 2)) % 56) / 100;
      pts.push([Math.cos(a) * w * rr, Math.sin(a) * h * rr]);
    }
    const trace = (dx: number, dy: number) => {
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy)));
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((((s % 90) - 45) / 45) * 0.5);
    ctx.fillStyle = 'rgba(4,8,13,0.55)';
    trace(2, 3); ctx.fill();
    ctx.fillStyle = s % 5 === 0 ? '#3d5470' : s % 5 === 1 ? '#33475d' : s % 5 === 2 ? '#2a3b4c' : s % 5 === 3 ? '#4f4838' : '#26333f';
    trace(0, 0); ctx.fill();
    ctx.strokeStyle = s % 4 === 3 ? 'rgba(122,108,80,0.55)' : 'rgba(116,150,178,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.slice(0, Math.ceil(n / 2)).forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
    ctx.restore();
  };
  for (let i = 0; i < 120; i++) {
    const x = noise(i, 101) % WORLD_WIDTH;
    const y = noise(103, i) % WORLD_HEIGHT;
    slab(x, y, 8 + (noise(i, 107) % 16), 4 + (noise(i, 109) % 8), noise(i, 113) % 97);
  }
  // Boulder clusters.
  for (let i = 0; i < 26; i++) {
    const bx = 130 + (noise(i, 149) % (WORLD_WIDTH - 260));
    const by = 130 + (noise(151, i) % (WORLD_HEIGHT - 260));
    const count = 3 + (noise(i, 153) % 4);
    for (let k = 0; k < count; k++) {
      slab(bx + ((noise(i, k + 157) % 34) - 17), by + ((noise(k, i + 163) % 26) - 13), 9 + (noise(k, i) % 11), 6 + (noise(i, k) % 6), noise(i, k) % 89);
    }
  }
  // Gravel field with soft contact shadows.
  for (let i = 0; i < 900; i++) {
    const x = noise(i, 131) % WORLD_WIDTH;
    const y = noise(137, i) % WORLD_HEIGHT;
    const w = 3 + (noise(i, 139) % 5);
    const h = 2 + (noise(i, 141) % 4);
    ctx.fillStyle = 'rgba(4,8,13,0.4)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + h, w * 0.6, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    const tone = noise(i, 143) % 5;
    rect(ctx, tone === 0 ? '#4a6379' : tone === 1 ? '#3a4e63' : tone === 2 ? '#2b3c4e' : tone === 3 ? '#5e5442' : '#22303c', x - w / 2, y - h / 2, w, h);
    rect(ctx, '#7c9cb6', x - w / 2 + 1, y - h / 2, Math.max(1, w - 2), 1);
  }
  // Fine regolith grain.
  for (let i = 0; i < 4600; i++) {
    const x = noise(i, 167) % WORLD_WIDTH;
    const y = noise(173, i) % WORLD_HEIGHT;
    const t = noise(i, 179) % 6;
    rect(ctx, t === 0 ? 'rgba(140,168,192,0.34)' : t === 1 ? 'rgba(102,130,154,0.24)' : t === 2 ? 'rgba(6,10,16,0.4)' : t === 3 ? 'rgba(168,146,104,0.18)' : t === 4 ? 'rgba(70,104,120,0.24)' : 'rgba(22,32,44,0.32)', x, y, 1, 1);
  }
  // Atmospheric colour grade: cool ionised blue up top, dusty teal below.
  const grade = ctx.createLinearGradient(0, 0, WORLD_WIDTH * 0.3, WORLD_HEIGHT);
  grade.addColorStop(0, 'rgba(38,96,140,0.16)');
  grade.addColorStop(0.55, 'rgba(40,86,104,0.08)');
  grade.addColorStop(1, 'rgba(120,96,60,0.10)');
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Soft ionised pools catching the planet's aurora.
  const pools: [number, number, number][] = [[300, 300, 260], [1180, 220, 220], [200, 1180, 240], [1240, 1160, 260], [720, 300, 200], [720, 1140, 230], [72, 720, 180], [1368, 720, 180]];
  for (const [px, py, pr] of pools) {
    const g = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    g.addColorStop(0, 'rgba(70,170,200,0.10)');
    g.addColorStop(1, 'rgba(70,170,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // Fissures snaking across the surface.
  for (let i = 0; i < 22; i++) {
    let cx = noise(i, 109) % WORLD_WIDTH;
    let cy = noise(i, 113) % WORLD_HEIGHT;
    for (let s = 0; s < 8; s++) {
      rect(ctx, 'rgba(7,11,17,0.55)', cx, cy, 9, 2);
      rect(ctx, 'rgba(86,114,142,0.3)', cx, cy - 1, 9, 1);
      cx += (noise(i, s) % 3 - 1) * 8 + 7;
      cy += (noise(s, i) % 3 - 1) * 5;
    }
  }
  const craters: [number, number, number][] = [
    [576, 1056, 74], [984, 984, 56], [168, 816, 62], [840, 648, 46],
    [432, 528, 40], [1272, 336, 60], [312, 216, 50], [1056, 1272, 66],
    [648, 1248, 34], [1224, 744, 44], [216, 1224, 46], [1320, 1032, 38],
  ];
  craters.forEach(([cx, cy, r], i) => drawCrater(ctx, cx, cy, r, i * 31 + 7));
  const glow = ctx.createRadialGradient(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 120, WORLD_WIDTH / 2, WORLD_HEIGHT / 2, WORLD_WIDTH * 0.62);
  glow.addColorStop(0, 'rgba(72,112,146,0.14)');
  glow.addColorStop(1, 'rgba(72,112,146,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  const edge = (x: number, y: number, w: number, h: number, gx: number, gy: number) => {
    const g = ctx.createLinearGradient(x, y, x + gx, y + gy);
    g.addColorStop(0, 'rgba(5,8,13,0.5)');
    g.addColorStop(1, 'rgba(5,8,13,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  edge(18, 18, WORLD_WIDTH - 36, 90, 0, 90);
  edge(18, WORLD_HEIGHT - 108, WORLD_WIDTH - 36, 90, 0, -90);
  edge(18, 18, 90, WORLD_HEIGHT - 36, 90, 0);
  edge(WORLD_WIDTH - 108, 18, 90, WORLD_HEIGHT - 36, -90, 0);
  ctx.restore();

  // Rocky rim ridge along the collision ring, with sparse crystal glints.
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (MAP_TILES[r][c] !== 1) continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const s = noise(c + 3, r + 7);
      const n = 2 + (s % 2);
      for (let i = 0; i < n; i++) {
        const rx = x + 3 + ((s >> (i * 3)) % 26);
        const ry = y + 5 + ((s >> (i * 5)) % 22);
        const w = 15 + ((s >> (i * 2)) % 15);
        const h = 11 + ((s >> (i * 4)) % 10);
        rect(ctx, '#0c1219', rx, ry + 3, w, h);
        rect(ctx, '#2c3d4e', rx, ry, w, h);
        rect(ctx, '#445c74', rx + 1, ry, w - 2, 3);
        rect(ctx, '#1e2a36', rx + 2, ry + h - 3, w - 4, 3);
        if ((s + i) % 9 === 0) rect(ctx, '#4fc4e8', rx + (w >> 1), ry + 2, 2, 2);
      }
    }
  }

  // Atmosphere halo hugging the planet edge.
  roundRectPath(ctx, 18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36, 170);
  ctx.strokeStyle = 'rgba(64,140,180,0.12)'; ctx.lineWidth = 30; ctx.stroke();
  ctx.strokeStyle = 'rgba(80,170,205,0.2)'; ctx.lineWidth = 12; ctx.stroke();
  ctx.strokeStyle = 'rgba(130,215,242,0.32)'; ctx.lineWidth = 4; ctx.stroke();
  return canvas;
}

// A crashed cargo pod — was the desk of the old room.
function drawWreck(ctx: Ctx, x: number, y: number, time: number) {
  ctx.fillStyle = 'rgba(4,8,14,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 72, y + 32, 78, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Broken solar wing lying on the ground (left).
  rect(ctx, '#0d1620', x - 28, y + 18, 38, 4);
  rect(ctx, '#1d3a52', x - 26, y + 6, 32, 14);
  for (let i = 0; i < 3; i++) rect(ctx, '#2d6a94', x - 24 + i * 11, y + 8, 8, 10);
  rect(ctx, '#354452', x - 12, y - 2, 16, 12);
  // Hull.
  rect(ctx, '#101720', x + 6, y + 24, 132, 8);
  rect(ctx, '#374552', x + 4, y - 12, 136, 36);
  rect(ctx, '#59687a', x + 6, y - 14, 132, 6);
  rect(ctx, '#242f3a', x + 10, y + 16, 124, 8);
  rect(ctx, '#1a232c', x + 38, y - 12, 3, 36);
  rect(ctx, '#1a232c', x + 82, y - 12, 3, 36);
  rect(ctx, '#54667a', x + 42, y - 8, 38, 3);
  rect(ctx, '#54667a', x + 86, y - 2, 34, 2);
  rect(ctx, '#1a232c', x + 86, y + 2, 34, 6);
  for (let i = 0; i < 6; i++) rect(ctx, '#7c8ea2', x + 12 + i * 22, y - 11, 2, 2);
  // Tilted solar wing (right).
  rect(ctx, '#0d1620', x + 138, y - 27, 4, 30);
  rect(ctx, '#1d3a52', x + 122, y - 30, 22, 24);
  rect(ctx, '#2d6a94', x + 124, y - 28, 8, 20);
  rect(ctx, '#2d6a94', x + 134, y - 27, 8, 19);
  rect(ctx, '#354452', x + 116, y - 8, 12, 12);
  // Status lights with a soft glow.
  const blink = Math.floor(time / 620) % 2;
  light(ctx, x + 23, y - 6, 18, blink ? 'rgba(232,87,79,0.28)' : 'rgba(232,87,79,0.08)');
  rect(ctx, blink ? '#ff6a60' : '#6e2c26', x + 22, y - 8, 3, 3);
  light(ctx, x + 28, y - 6, 16, 'rgba(79,210,196,0.22)');
  rect(ctx, '#5ff0dd', x + 27, y - 8, 2, 2);
  // Debris.
  rect(ctx, '#2c3d4e', x + 48, y + 30, 6, 3);
  rect(ctx, '#445c74', x + 108, y + 29, 5, 3);
  rect(ctx, '#1e2a36', x + 20, y + 32, 4, 2);
}

// A wrecked comms mast with dishes — was the shelf of the old room.
function drawAntenna(ctx: Ctx, x: number, y: number, seed: number) {
  ctx.fillStyle = 'rgba(4,8,14,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 72, y + 34, 74, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Rocky plinth.
  rect(ctx, '#101720', x + 26, y + 26, 92, 10);
  rect(ctx, '#2c3d4e', x + 30, y + 12, 84, 22);
  rect(ctx, '#445c74', x + 32, y + 12, 80, 4);
  rect(ctx, '#1e2a36', x + 34, y + 28, 76, 6);
  // Masts: two upright, one snapped at an angle.
  rect(ctx, '#222c36', x + 42, y - 52, 7, 66);
  rect(ctx, '#59687a', x + 43, y - 52, 2, 66);
  rect(ctx, '#374552', x + 42, y - 52, 7, 3);
  rect(ctx, '#222c36', x + 76, y - 74, 8, 88);
  rect(ctx, '#59687a', x + 77, y - 74, 2, 88);
  rect(ctx, '#374552', x + 76, y - 74, 8, 3);
  for (let i = 0; i < 6; i++) rect(ctx, '#374552', x + 76, y - 62 + i * 12, 8, 2);
  for (let i = 0; i < 8; i++) rect(ctx, '#222c36', x + 102 + Math.floor(i * 1.6), y - 40 + i * 6, 6, 7);
  // Dishes.
  rect(ctx, '#374552', x + 30, y - 60, 30, 4);
  rect(ctx, '#54667a', x + 32, y - 66, 26, 7);
  rect(ctx, '#7c8ea2', x + 36, y - 68, 18, 3);
  rect(ctx, '#374552', x + 66, y - 82, 30, 4);
  rect(ctx, '#54667a', x + 68, y - 88, 26, 7);
  rect(ctx, '#7c8ea2', x + 72, y - 90, 18, 3);
  rect(ctx, '#374552', x + 46, y - 63, 3, 8);
  rect(ctx, '#374552', x + 80, y - 85, 3, 8);
  // Cables drooping to the ground.
  for (let i = 0; i < 4; i++) rect(ctx, '#16202a', x + 52 + i * 12, y - 20 + i * 7, 2, 22 - i * 3);
  // Beacon on the tallest mast.
  const blink = Math.floor(seed + 900) % 2;
  light(ctx, x + 80, y - 92, 30, blink ? 'rgba(79,210,196,0.25)' : 'rgba(79,210,196,0.1)');
  rect(ctx, blink ? '#5ff0dd' : '#2b6a66', x + 79, y - 94, 3, 3);
}

// A glowing atmosphere vent cracked into the rim — was the window of the
// old room. The planet's own light leaks out here.
function drawVent(ctx: Ctx, x: number, y: number, time: number) {
  light(ctx, x + 24, y + 30, 104, 'rgba(64,170,200,0.2)');
  rect(ctx, '#0c1219', x + 2, y + 36, 44, 8);
  rect(ctx, '#2c3d4e', x + 4, y - 8, 40, 46);
  rect(ctx, '#445c74', x + 6, y - 10, 36, 5);
  rect(ctx, '#1e2a36', x + 8, y + 30, 32, 8);
  const pulse = 0.72 + Math.sin(time / 700 + x * 0.02) * 0.18;
  ctx.globalAlpha = pulse;
  rect(ctx, '#2b6f86', x + 18, y - 4, 5, 10);
  rect(ctx, '#2b6f86', x + 15, y + 4, 8, 6);
  rect(ctx, '#2b6f86', x + 18, y + 10, 6, 8);
  rect(ctx, '#2b6f86', x + 16, y + 18, 8, 7);
  rect(ctx, '#8fe6fa', x + 20, y - 2, 2, 8);
  rect(ctx, '#8fe6fa', x + 18, y + 6, 3, 4);
  rect(ctx, '#8fe6fa', x + 20, y + 12, 2, 6);
  rect(ctx, '#8fe6fa', x + 19, y + 20, 3, 4);
  ctx.globalAlpha = 1;
  rect(ctx, '#222c36', x + 28, y + 2, 12, 3);
  rect(ctx, '#222c36', x + 8, y + 12, 8, 3);
  for (let i = 0; i < 3; i++) rect(ctx, '#445c74', x + 8 + i * 13, y + 38, 4, 3);
}

// A cluster of glowing crystals — was the plant of the old room.
function drawCrystal(ctx: Ctx, x: number, y: number, time: number) {
  const shimmer = 0.82 + Math.sin(time / 900 + x * 0.04) * 0.18;
  light(ctx, x + 24, y + 12, 76, 'rgba(90,205,225,0.2)');
  const shaft = ctx.createLinearGradient(x + 24, y - 20, x + 24, y + 26);
  shaft.addColorStop(0, 'rgba(127,224,242,0)');
  shaft.addColorStop(1, 'rgba(127,224,242,0.12)');
  ctx.fillStyle = shaft;
  ctx.fillRect(x + 10, y - 20, 28, 46);
  ctx.fillStyle = 'rgba(4,8,14,0.4)';
  ctx.beginPath(); ctx.ellipse(x + 24, y + 32, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  rect(ctx, '#1e2a36', x + 8, y + 24, 34, 8);
  rect(ctx, '#2c3d4e', x + 10, y + 26, 30, 4);
  const shard = (sx: number, sy: number, h: number, w: number) => {
    for (let i = 0; i < h; i++) {
      const ww = Math.max(1, w - i * ((w - 1) / h));
      const ox = Math.round((w - ww) / 2);
      rect(ctx, '#22455e', sx + ox, sy - i, Math.round(ww), 1);
      if (i < h - 1) rect(ctx, '#2d7a96', sx + ox + 1, sy - i, Math.max(1, Math.round(ww) - 2), 1);
    }
    ctx.globalAlpha = shimmer;
    rect(ctx, '#7fe0f2', sx + Math.round(w / 2) - 1, sy - h + 1, 1, h - 2);
    rect(ctx, '#d4f6fc', sx + Math.round(w / 2) - 1, sy - h, 1, 2);
    ctx.globalAlpha = 1;
  };
  shard(x + 12, y + 24, 22, 9);
  shard(x + 22, y + 26, 30, 11);
  shard(x + 33, y + 25, 17, 7);
  rect(ctx, '#2c3d4e', x + 6, y + 22, 5, 4);
  rect(ctx, '#445c74', x + 38, y + 21, 6, 5);
}

// The exit beacon: a teleport pad powered by the planet's atmosphere.
function drawPortal(ctx: Ctx, allOpened: boolean, time: number) {
  const cx = 14 * TILE_SIZE + 48;
  const cy = TILE_SIZE + 20;
  const pulse = 0.65 + Math.sin(time / 650) * 0.2;
  light(ctx, cx, cy, 185, allOpened ? 'rgba(101,235,170,0.3)' : 'rgba(55,165,171,0.16)');
  ctx.fillStyle = 'rgba(4,8,14,0.45)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 60, 16, 0, 0, Math.PI * 2); ctx.fill();
  // Pad platform.
  rect(ctx, '#141c25', cx - 52, cy + 4, 104, 22);
  rect(ctx, '#374552', cx - 48, cy + 2, 96, 20);
  rect(ctx, '#59687a', cx - 44, cy + 2, 88, 3);
  rect(ctx, '#101720', cx - 42, cy + 17, 84, 5);
  // Pylons.
  rect(ctx, '#374552', cx - 58, cy - 36, 11, 46);
  rect(ctx, '#59687a', cx - 58, cy - 38, 11, 4);
  rect(ctx, '#374552', cx + 47, cy - 36, 11, 46);
  rect(ctx, '#59687a', cx + 47, cy - 38, 11, 4);
  rect(ctx, allOpened ? '#92dfac' : '#63c4d8', cx - 56, cy - 30, 3, 8);
  rect(ctx, allOpened ? '#92dfac' : '#63c4d8', cx + 53, cy - 30, 3, 8);
  // Energy column.
  const beamAlpha = allOpened ? 0.18 + Math.sin(time / 500) * 0.06 : 0.08;
  const beam = ctx.createLinearGradient(0, cy - 96, 0, cy + 14);
  beam.addColorStop(0, 'rgba(146,223,172,0)');
  beam.addColorStop(1, allOpened ? `rgba(146,223,172,${beamAlpha})` : `rgba(99,196,216,${beamAlpha})`);
  ctx.fillStyle = beam;
  ctx.fillRect(cx - 26, cy - 96, 52, 110);
  // Pad ring.
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = allOpened ? '#b2efc2' : '#63c4d8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 11, 36, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  rect(ctx, allOpened ? '#b2efc2' : '#a2d8e2', cx - 18, cy + 9, 36, 2);
  if (allOpened) {
    for (let i = 0; i < 7; i++) {
      const drift = (time / 9 + i * 43) % 130;
      ctx.globalAlpha = (1 - drift / 130) * 0.75;
      rect(ctx, '#c8f0d8', cx - 34 + i * 11, cy + 8 - drift, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

// Small broken satellites scattered on the planet — they hold the mission
// data that used to sit inside the chests.
function drawSatellite(ctx: Ctx, chest: ChestData, next: boolean, time: number, preview: boolean, active: boolean) {
  const x = chest.col * TILE_SIZE + 24;
  const y = chest.row * TILE_SIZE + 24;
  const open = chest.opened;
  light(ctx, x, y + 12, 50, open ? 'rgba(120,190,170,0.10)' : 'rgba(120,205,228,0.13)');
  if (next || active) {
    light(ctx, x, y + 5, 83 + Math.sin(time / 550) * 7, 'rgba(72,221,174,0.24)');
    const pulse = ((time / 1400) % 1);
    ctx.globalAlpha = (1 - pulse) * (next ? 0.5 : 0.3);
    ctx.strokeStyle = '#7fe3c0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y + 14, 14 + pulse * 22, 5 + pulse * 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    if (!preview) {
      ctx.strokeStyle = 'rgba(116,209,170,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 23, y - 23, 46, 46);
      for (let i = 0; i < 4; i++) {
        const drift = (time / 70 + i * 19) % 55;
        ctx.globalAlpha = (1 - drift / 55) * 0.75;
        rect(ctx, '#c8f0d8', x - 20 + i * 13, y - drift, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.fillStyle = 'rgba(4,8,14,0.42)';
  ctx.beginPath(); ctx.ellipse(x, y + 15, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  const HI = open ? '#7c8692' : '#b4c2d0';
  const M = open ? '#5c656f' : '#7c8894';
  const DK = open ? '#424b55' : '#525c68';
  const DK2 = '#2a3038';
  const PANEL = open ? '#1a2f42' : '#22455e';
  const CELL = open ? '#2a4f6c' : '#37719c';
  // Broken wing lying on the ground (left).
  rect(ctx, '#0d1620', -31, 17, 24, 3);
  rect(ctx, PANEL, -29, 6, 21, 12);
  rect(ctx, CELL, -27, 8, 7, 8);
  rect(ctx, CELL, -18, 8, 7, 8);
  // Body: layered metal panels with a slight tilt.
  rect(ctx, DK2, -15, -1, 32, 16);
  rect(ctx, M, -16, -4, 32, 16);
  rect(ctx, HI, -15, -5, 30, 3);
  rect(ctx, DK, -14, 8, 28, 4);
  rect(ctx, DK2, -6, -4, 2, 16);
  rect(ctx, DK2, 6, -4, 2, 16);
  rect(ctx, HI, -13, -1, 2, 2);
  rect(ctx, HI, 11, -1, 2, 2);
  rect(ctx, DK2, -12, 3, 22, 3);
  // Top module, mast and dish (the dish droops once the data is taken).
  const droop = open ? 2 : 0;
  rect(ctx, DK, -8, -10, 18, 7);
  rect(ctx, M, -7, -11, 16, 5);
  rect(ctx, DK, 8, -18 + droop, 3, 10);
  rect(ctx, HI, 3, -22 + droop, 13, 4);
  rect(ctx, M, 5, -24 + droop, 9, 3);
  rect(ctx, HI, 7, -25 + droop, 5, 2);
  // Attached wing, cracked upward (right).
  rect(ctx, '#0d1620', 16, -1, 16, 3);
  rect(ctx, PANEL, 17, -14, 13, 14);
  rect(ctx, CELL, 19, -12, 9, 10);
  rect(ctx, DK, 14, -6, 6, 8);
  // Lights.
  if (!open) {
    const blink = Math.floor(time / 500) % 2;
    light(ctx, -2, -6, 15, blink ? 'rgba(232,87,79,0.3)' : 'rgba(232,87,79,0.1)');
    rect(ctx, blink ? '#ff6a60' : '#6e2c26', -4, -8, 3, 3);
    light(ctx, 3, -6, 13, 'rgba(79,210,196,0.26)');
    rect(ctx, '#5ff0dd', 1, -8, 2, 2);
  } else {
    rect(ctx, '#3a424c', -4, -8, 3, 3);
    rect(ctx, '#2f5f5c', 1, -8, 2, 2);
  }
  if (!preview) {
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = open ? '#729484' : next ? '#ccdfb7' : '#84988b';
    ctx.fillText(String(chest.id + 1).padStart(2, '0'), 0, -31);
    if (next) {
      const dy = Math.round(Math.sin(time / 300) * 3);
      const ty = -53 + dy;
      light(ctx, 0, ty + 2, 20, 'rgba(184,227,171,0.16)');
      ctx.beginPath();
      ctx.moveTo(-6, ty);
      ctx.lineTo(6, ty);
      ctx.lineTo(0, ty + 9);
      ctx.closePath();
      ctx.fillStyle = '#b8e3ab';
      ctx.fill();
      ctx.strokeStyle = '#06141b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Armed astronaut guard protecting one of the satellites. Purely visual.
function drawGuard(ctx: Ctx, x: number, y: number, facing: number, walk: number, time: number, id: number) {
  ctx.fillStyle = 'rgba(3,7,12,0.32)';
  ctx.beginPath(); ctx.ellipse(x + 1, y + 1, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  const bob = walk > 0 ? -Math.abs(Math.sin(walk * Math.PI * 2)) * 1.6 : Math.sin(time / 760 + id * 2.1) * 0.7;
  light(ctx, x + facing * 15, y - 24, 26, 'rgba(255,214,150,0.07)');
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + bob));
  ctx.scale(facing, 1);
  const step = walk > 0 ? Math.round(Math.sin(walk * Math.PI * 2) * 2) : 0;
  // Legs with a clear gap; boots and knee pads.
  rect(ctx, '#5b6774', -7 - step, -17, 5, 13);
  rect(ctx, '#8f9ba9', -7 - step, -17, 2, 13);
  rect(ctx, '#232b33', -8 - step, -4, 6, 4);
  rect(ctx, '#39434c', -8 - step, -4, 6, 1);
  rect(ctx, '#6d7a88', 2 + step, -17, 4, 13);
  rect(ctx, '#a8b4c2', 2 + step, -17, 2, 13);
  rect(ctx, '#2a323b', 2 + step, -4, 5, 5);
  rect(ctx, '#4a555f', 2 + step, -4, 5, 1);
  rect(ctx, '#465160', -7 - step, -11, 5, 2);
  rect(ctx, '#465160', 2 + step, -12, 4, 2);
  rect(ctx, 'rgba(8,14,20,0.5)', -1, -17, 2, 13);
  // Hips.
  rect(ctx, '#7b8894', -8, -19, 15, 5);
  rect(ctx, '#59656f', -8, -17, 15, 3);
  // Life-support backpack and antenna.
  rect(ctx, '#4c565e', -14, -35, 7, 17);
  rect(ctx, '#66727c', -14, -35, 7, 2);
  rect(ctx, '#2a323b', -13, -25, 5, 4);
  rect(ctx, '#e8743f', -13, -21, 5, 2);
  rect(ctx, '#465160', -12, -43, 2, 8);
  rect(ctx, '#ff6a60', -12, -44, 2, 2);
  // Torso with lit left edge and shaded side.
  rect(ctx, '#a8b4c2', -8, -34, 16, 16);
  rect(ctx, '#dce6ee', -8, -34, 4, 16);
  rect(ctx, '#8592a0', 5, -34, 3, 16);
  rect(ctx, '#7b8894', -8, -20, 16, 2);
  rect(ctx, '#c3cfdb', -4, -33, 8, 8);
  rect(ctx, '#465160', -2, -32, 5, 6);
  rect(ctx, '#5ff0dd', -1, -31, 2, 2);
  rect(ctx, '#e8743f', -1, -28, 2, 1);
  rect(ctx, '#e8743f', 6, -34, 3, 3);
  // Rounded shoulder caps.
  rect(ctx, '#b8c4d0', -11, -34, 4, 5);
  rect(ctx, '#e2ebf2', -11, -34, 2, 5);
  rect(ctx, '#b8c4d0', 8, -33, 4, 5);
  // Arms reaching to the rifle.
  rect(ctx, '#a8b4c2', -10, -32, 4, 8);
  rect(ctx, '#dce6ee', -10, -32, 2, 8);
  rect(ctx, '#8f9ba9', -8, -26, 6, 5);
  rect(ctx, '#a8b4c2', 9, -31, 4, 8);
  rect(ctx, '#8f9ba9', 6, -25, 6, 4);
  // Compact carbine held at low ready: stock, receiver, barrel, magazine.
  rect(ctx, '#20262c', -13, -25, 5, 5);
  rect(ctx, '#39434c', -13, -25, 5, 1);
  rect(ctx, '#10161c', -9, -26, 17, 6);
  rect(ctx, '#2c3742', -9, -26, 17, 1);
  rect(ctx, '#39434c', -9, -23, 17, 1);
  rect(ctx, '#0e1318', 8, -25, 7, 3);
  rect(ctx, '#3c4854', 8, -25, 7, 1);
  rect(ctx, '#202b34', 15, -25, 3, 4);
  rect(ctx, '#1c232a', -2, -21, 4, 6);
  rect(ctx, '#39434c', -2, -21, 4, 1);
  rect(ctx, '#2a323b', 4, -20, 3, 4);
  rect(ctx, '#465160', 0, -28, 6, 3);
  rect(ctx, '#7c8ea2', 0, -28, 6, 1);
  rect(ctx, '#5fb8d0', 4, -27, 1, 1);
  rect(ctx, '#39434c', -7, -29, 2, 3);
  // Gloved hands on the grip and the fore-end.
  rect(ctx, '#e8743f', -6, -23, 3, 4);
  rect(ctx, '#c25b2c', -6, -20, 3, 1);
  rect(ctx, '#e8743f', 5, -24, 3, 4);
  rect(ctx, '#c25b2c', 5, -21, 3, 1);
  // Neck ring and helmet.
  rect(ctx, '#8592a0', -4, -37, 9, 3);
  rect(ctx, '#a8b4c2', -7, -52, 15, 13);
  rect(ctx, '#eef6fb', -7, -52, 4, 13);
  rect(ctx, '#eef6fb', -8, -49, 17, 10);
  rect(ctx, '#c3cfdb', 6, -51, 3, 11);
  rect(ctx, '#b0bcc8', -8, -41, 17, 2);
  rect(ctx, '#e8743f', -7, -52, 12, 2);
  rect(ctx, '#4a5560', -4, -50, 11, 8);
  rect(ctx, '#0e171f', -4, -50, 11, 7);
  rect(ctx, '#243440', 1, -50, 3, 2);
  const glint = 0.5 + Math.sin(time / 520 + id * 1.7) * 0.35;
  ctx.globalAlpha = glint;
  rect(ctx, '#8fe6fa', -2, -49, 3, 2);
  rect(ctx, '#5fb8d0', 1, -47, 2, 1);
  ctx.globalAlpha = 1;
  rect(ctx, '#39434c', -7, -45, 2, 4);
  ctx.restore();
}

// Motion cues computed each frame by the render loop: hair follow-through,
// forward lean with speed, turn settle and a small head nod.
export interface PlayerMotion {
  hair: number;
  lean: number;
  turn: number;
  nod: number;
  blink: boolean;
}

// All sprite coordinates are local. Its world position is applied only by the caller.
// Stylish spy in a charcoal suit and burgundy tie, sunglasses and a short
// gentleman's cut in golden blonde — neat tapered sides, side part with a
// slicked sweep on top. The hair keeps its spring follow-through, scaled down
// to what short hair actually does. Every view shows a real gait: legs stride
// in profile, alternate foot-lifts face forward and to the back, and the arms
// pump against the legs, trailing half a beat behind. Shading is 16-bit style:
// upper-left key light, occlusion under overlaps, no flat fills.
export function drawPlayer(ctx: Ctx, dir: Direction, phase: number, walk: number, time: number, motion: PlayerMotion) {
  const side = dir === 'left' || dir === 'right';
  const back = dir === 'up';

  const legSwing = Math.round(Math.sin(phase) * 3.5 * walk);
  const leftLift = Math.round(Math.max(0, Math.sin(phase)) * 3 * walk);
  const rightLift = Math.round(Math.max(0, -Math.sin(phase)) * 3 * walk);
  // Arms trail the legs by half a beat — the classic lag that reads as life.
  const armPhase = phase - 0.5;
  const armSwing = Math.round(Math.sin(armPhase) * 4 * walk);
  const armLift = (p: number) => Math.round(Math.max(0, Math.sin(armPhase + p)) * 1.5 * walk);
  const sway = Math.round(Math.sin(phase) * 1.2 * walk);
  const breath = walk < 0.15 && Math.sin(time / 650) > 0.5 ? -1 : 0;
  const bodyBob = Math.round(-Math.abs(Math.sin(phase)) * 1.3 * walk) + breath;

  const leanX = Math.round(motion.lean);
  const turnX = Math.round(motion.turn * 1.5);
  // Short hair still follows through, just with less travel than long hair.
  const hairTop = Math.round(motion.hair * 0.15);
  const hairMid = Math.round(motion.hair * 0.35);
  const hairTip = Math.round(motion.hair * 0.55);
  const hairWhip = Math.round(motion.hair * 0.7);

  // Palette: golden blonde hair, charcoal suit, white shirt, burgundy tie,
  // dark leather shoes and slim black sunglasses.
  const HAIR = '#c19a55';
  const HAIR_DEEP = '#8a6530';
  const HAIR_MID = '#d9b872';
  const HAIR_SHEEN = '#f0daa0';
  const SUIT = '#2f3038';
  const SUIT_LIGHT = '#43444e';
  const SUIT_SHAD = '#20212a';
  const SUIT_DEEP = '#161720';
  const SHIRT = '#f2efe6';
  const SHIRT_SHAD = '#d9d5c8';
  const TIE = '#8e3030';
  const TIE_DARK = '#67201f';
  const TIE_LIGHT = '#a94240';
  const SHOE = '#26262e';
  const SHOE_SHINE = '#4a4b56';
  const SHOE_SOLE = '#12121a';
  const SHADE = '#081218';
  const GLASS = '#141419';
  const GLASS_GLINT = '#46586a';
  const SKIN = '#e3c39a';
  const SKIN_LIGHT = '#f0d3ac';
  const SKIN_SHAD = '#c39c74';
  const SKIN_AO = '#c99a72';
  const CHIN_AO = '#b0805f';
  const MOUTH = '#b07c60';
  const PACK = '#1c1c24';
  const PACK_LIGHT = '#2c2d36';
  const PACK_SHAD = '#121218';
  const BUCKLE = '#8f8a7c';

  ctx.save();
  if (dir === 'left') ctx.scale(-1, 1);

  // Suit trousers and leather dress shoes. In profile the legs stride along x;
  // facing forward or away they step in place with alternating foot-lifts, and
  // a lifted foot keeps a contact shadow on the ground line.
  const leg = (x: number, offset: number, lift: number, far: boolean) => {
    const dx = side ? offset : Math.round(offset / 2);
    const px = x + dx;
    const tuck = !side && lift > 0 ? (x < 0 ? 1 : -1) : 0;
    rect(ctx, far ? SUIT_SHAD : SUIT, px, 5, 7, 7 - lift);
    rect(ctx, far ? '#26272f' : SUIT_LIGHT, px + 1, 6, 2, 5 - lift);
    rect(ctx, far ? SUIT_DEEP : SUIT_SHAD, px + 4, 5, 3, 7 - lift);
    rect(ctx, SUIT_DEEP, px, 11 - lift, 7, 1);
    // Leather shoe: upper with a shine streak, thin sole and heel.
    rect(ctx, far ? '#181820' : SHOE, px + tuck, 12 - lift, 7, 4);
    if (!far) rect(ctx, SHOE_SHINE, px + 1 + tuck, 12 - lift, 2, 1);
    if (!far && side) rect(ctx, SHOE_SHINE, px + 5 + tuck, 13 - lift, 2, 1);
    rect(ctx, far ? '#0e0e15' : SHOE_SOLE, px - 1 + tuck, 16 - lift, 9, 3);
    if (!far) rect(ctx, '#2e2f38', px + tuck, 16 - lift, 3, 1);
    if (lift > 1) rect(ctx, SHADE, px - 1, 18, 9, 1);
  };
  if (side) {
    leg(-4, -legSwing, rightLift, true);
    leg(-3, legSwing, leftLift, false);
  } else {
    leg(-8, legSwing, leftLift, false);
    leg(1, -legSwing, rightLift, true);
  }

  ctx.save();
  ctx.translate(sway + turnX, bodyBob);

  // Slim black leather backpack — one sleek volume behind the profile.
  if (side) {
    rect(ctx, PACK_SHAD, -14, -11, 8, 12);
    rect(ctx, PACK, -13, -10, 7, 10);
    rect(ctx, PACK_SHAD, -13, -12, 7, 2);
    rect(ctx, PACK_LIGHT, -12, -9, 3, 2);
    rect(ctx, PACK_SHAD, -12, -5, 5, 1);
    rect(ctx, BUCKLE, -11, -5, 1, 1);
    rect(ctx, PACK_LIGHT, -10, -2, 1, 2);
  }

  // Charcoal suit jacket: minimal lapels, white shirt V and a burgundy tie.
  rect(ctx, SUIT_SHAD, -9, -14, 18, 18);
  rect(ctx, SUIT, -8, -13, 16, 17);
  rect(ctx, SUIT_LIGHT, -8, -12, 1, 10);
  rect(ctx, SUIT_LIGHT, 7, -12, 1, 10);
  rect(ctx, SUIT_SHAD, 5, -11, 3, 12);
  rect(ctx, SUIT_DEEP, -5, -6, 3, 1);
  rect(ctx, SUIT_DEEP, 2, -2, 3, 1);
  rect(ctx, SUIT_LIGHT, -6, -1, 3, 1);
  if (!side) {
    // The hanging arms cast a soft shadow column onto the jacket edges.
    rect(ctx, SUIT_DEEP, -8, -11, 1, 12);
    rect(ctx, SUIT_DEEP, 7, -11, 1, 12);
  }
  if (!back) {
    // Shirt V narrowing under the knot, tie blade running down the middle.
    rect(ctx, SHIRT, -3, -13, 6, 3);
    rect(ctx, SHIRT, -2, -10, 4, 2);
    rect(ctx, SHIRT_SHAD, -2, -8, 4, 1);
    rect(ctx, TIE, -1, -11, 2, 5);
    rect(ctx, TIE_DARK, 1, -11, 1, 5);
    rect(ctx, TIE_LIGHT, -1, -11, 1, 3);
    // Shirt recedes behind the lapels; the lapel edges catch the key light.
    rect(ctx, SHIRT_SHAD, -3, -13, 1, 4);
    rect(ctx, SHIRT_SHAD, 2, -13, 1, 4);
    rect(ctx, SUIT_LIGHT, -4, -13, 1, 5);
    rect(ctx, SUIT_LIGHT, 3, -13, 1, 5);
    rect(ctx, SUIT_LIGHT, -3, -8, 1, 2);
    rect(ctx, SUIT_LIGHT, 2, -8, 1, 2);
    rect(ctx, SUIT_LIGHT, 0, -5, 1, 1);
    rect(ctx, SUIT_LIGHT, 0, -3, 1, 1);
  } else {
    // Back of the jacket: center seam and shoulder seams.
    rect(ctx, SUIT_SHAD, -1, -13, 2, 16);
    rect(ctx, SUIT_DEEP, -8, -11, 5, 1);
    rect(ctx, SUIT_DEEP, 3, -11, 5, 1);
    rect(ctx, SUIT_DEEP, -1, 1, 2, 2);
  }
  if (side) {
    // Shirt sliver and tie edge peeking at the front of the jacket.
    rect(ctx, SUIT_LIGHT, 4, -13, 1, 5);
    rect(ctx, SHIRT, 5, -13, 2, 3);
    rect(ctx, TIE, 5, -11, 1, 4);
    rect(ctx, TIE_DARK, 6, -11, 1, 4);
  }
  // Jacket hem and trouser waist.
  rect(ctx, SUIT_DEEP, -8, 2, 16, 2);
  rect(ctx, SUIT_SHAD, -8, 4, 16, 2);
  rect(ctx, SUIT_DEEP, -8, 4, 16, 1);
  rect(ctx, SUIT_LIGHT, -8, 6, 16, 1);

  // Arms pump against the legs: in profile they stride along x; facing the
  // camera they swing forward and back, foreshortening at the shoulder.
  const arm = (x: number, offset: number, lift: number, far: boolean) => {
    const inward = x < 0 ? 1 : -1;
    const dx = side ? offset : Math.round(offset / 3) + (offset > 1 ? inward : offset < -1 ? -inward : 0);
    const dy = side ? 0 : -offset;
    const h = 11 + dy - lift;
    rect(ctx, far ? SUIT_DEEP : SUIT_SHAD, x + dx, -11, 5, h);
    rect(ctx, far ? SUIT_SHAD : SUIT, x + dx + 1, -11, 4, h);
    if (!far) rect(ctx, SUIT_LIGHT, x + dx + 1, -10, 1, 3);
    rect(ctx, far ? SUIT_DEEP : SUIT_SHAD, x + dx + 4, -11, 1, h);
    rect(ctx, far ? SHIRT_SHAD : SHIRT, x + dx, dy - lift, 5, 1);
    rect(ctx, CHIN_AO, x + dx + 1, dy + 1 - lift, 3, 1);
    rect(ctx, SKIN_SHAD, x + dx + 1, dy + 1 - lift, 3, 3);
    rect(ctx, SKIN, x + dx + 1, dy + 2 - lift, 3, 2);
    if (!far) rect(ctx, SKIN_LIGHT, x + dx + 1, dy + 2 - lift, 2, 1);
  };
  if (side) {
    arm(-5, armSwing, armLift(0), true);
    arm(3, -armSwing, armLift(Math.PI), false);
  } else {
    arm(-13, -armSwing, armLift(Math.PI), false);
    arm(8, armSwing, armLift(0), true);
  }

  // In back view the pack sits on the jacket.
  if (back) {
    rect(ctx, PACK_SHAD, -7, -11, 14, 12);
    rect(ctx, PACK, -6, -10, 12, 10);
    rect(ctx, PACK_SHAD, -6, -12, 12, 2);
    rect(ctx, PACK_LIGHT, -5, -9, 3, 2);
    rect(ctx, PACK_SHAD, -6, -4, 12, 1);
    rect(ctx, BUCKLE, -1, -4, 2, 1);
  }

  // Head group: leans into the stride in profile and nods at twice the step rate.
  ctx.save();
  ctx.translate(side ? leanX : 0, motion.nod);

  // Neck and raised collar sides rise from the shoulders to the hairline, so
  // no view can ever see through the sprite between hair and jacket.
  rect(ctx, SKIN_SHAD, -3, -18, 6, 6);
  rect(ctx, SKIN, -2, -16, 4, 2);
  rect(ctx, CHIN_AO, -3, -17, 6, 1);
  rect(ctx, SUIT_SHAD, -8, -18, 5, 6);
  rect(ctx, SUIT_SHAD, 4, -18, 5, 6);
  rect(ctx, SUIT, -8, -17, 2, 4);
  rect(ctx, SUIT_LIGHT, -8, -17, 1, 4);
  rect(ctx, SUIT_SHAD, 7, -17, 2, 4);
  // Shirt collar and tie knot sit with the head; the band casts a soft shadow.
  rect(ctx, SUIT_SHAD, -5, -14, 10, 3);
  rect(ctx, SHIRT, -3, -14, 6, 2);
  rect(ctx, SHIRT_SHAD, -3, -12, 6, 1);
  rect(ctx, TIE_DARK, -1, -14, 2, 3);
  rect(ctx, TIE_LIGHT, -1, -14, 1, 1);
  rect(ctx, SUIT_DEEP, -5, -11, 10, 1);

  if (back) {
    // Short gentleman's cut from behind: rounded crown, close-cut back and a
    // neat tapered nape edge over a dark underlayer.
    rect(ctx, HAIR_DEEP, -5 + hairTop, -35, 10, 1);
    rect(ctx, HAIR, -6 + hairTop, -34, 12, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 16, 4);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -34, 5, 1);
    rect(ctx, HAIR_SHEEN, -5 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_MID, -1 + hairTop, -32, 4, 1);
    rect(ctx, HAIR_DEEP, -8, -21, 16, 3);
    rect(ctx, HAIR, -9 + hairMid, -28, 18, 5);
    rect(ctx, HAIR_MID, -5 + hairMid, -27, 1, 3);
    rect(ctx, HAIR_MID, 3 + hairMid, -27, 1, 2);
    rect(ctx, HAIR_SHEEN, -2 + hairMid, -26, 1, 4);
    rect(ctx, HAIR_DEEP, -9 + hairMid, -28, 1, 5);
    rect(ctx, HAIR_DEEP, 8 + hairMid, -28, 1, 5);
    rect(ctx, HAIR, -8 + hairTip, -23, 16, 2);
    rect(ctx, HAIR, -6 + hairTip, -21, 5, 2);
    rect(ctx, HAIR, -1 + hairWhip, -21, 5, 2);
    rect(ctx, HAIR, 3 + hairTip, -21, 5, 2);
    rect(ctx, HAIR_DEEP, -1 + hairTip, -21, 1, 2);
    rect(ctx, HAIR_DEEP, 3 + hairWhip, -21, 1, 2);
  }

  if (!side && !back) {
    // Face: rounded skull, tapered jaw and a defined chin under the glasses.
    rect(ctx, SKIN_SHAD, -7, -28, 14, 9);
    rect(ctx, SKIN_SHAD, -6, -19, 12, 2);
    rect(ctx, SKIN_SHAD, -4, -17, 8, 1);
    rect(ctx, SKIN, -6, -27, 12, 8);
    rect(ctx, SKIN, -5, -19, 10, 2);
    rect(ctx, SKIN, -3, -17, 6, 1);
    rect(ctx, SKIN_LIGHT, -3, -26, 3, 2);
    rect(ctx, SKIN_LIGHT, -1, -19, 2, 2);
    rect(ctx, SKIN_AO, -6, -27, 12, 1);
    rect(ctx, SKIN_SHAD, -7, -21, 1, 4);
    rect(ctx, SKIN_SHAD, 5, -21, 1, 4);
    rect(ctx, SKIN_AO, -5, -19, 1, 2);
    rect(ctx, SKIN_AO, 4, -19, 1, 2);
    rect(ctx, SKIN_SHAD, -1, -21, 2, 1);
    rect(ctx, MOUTH, -1, -19, 2, 1);
    // Slim black sunglasses with cool glints.
    rect(ctx, GLASS, -6, -24, 5, 3);
    rect(ctx, GLASS, 2, -24, 5, 3);
    rect(ctx, GLASS, -1, -23, 2, 1);
    rect(ctx, GLASS_GLINT, -5, -24, 2, 1);
    rect(ctx, GLASS_GLINT, 3, -24, 2, 1);
    rect(ctx, GLASS, -8, -23, 2, 1);
    rect(ctx, GLASS, 6, -23, 2, 1);
    // Short gentleman's cut: rounded crown, slicked sweep, side part at x = 2.
    rect(ctx, HAIR_DEEP, -5 + hairTop, -35, 10, 1);
    rect(ctx, HAIR, -6 + hairTop, -34, 12, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 16, 4);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -34, 5, 1);
    rect(ctx, HAIR_SHEEN, -5 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_MID, -6 + hairTop, -33, 5, 1);
    rect(ctx, HAIR_DEEP, 2 + hairTop, -33, 1, 2);
    rect(ctx, HAIR_MID, 3 + hairTop, -32, 3, 1);
    // Hairline: the sweep drops lower left of the part, flat above the right.
    rect(ctx, HAIR, -8 + hairTop, -29, 16, 2);
    rect(ctx, HAIR, -8 + hairTop, -27, 10, 1);
    rect(ctx, HAIR_MID, -6 + hairTop, -28, 4, 1);
    // Short sides tapering right above the ear, with neat sideburns.
    rect(ctx, HAIR, -8 + hairMid, -27, 3, 3);
    rect(ctx, HAIR, 5 + hairMid, -27, 3, 3);
    rect(ctx, HAIR_MID, -7 + hairMid, -27, 1, 2);
    rect(ctx, HAIR_DEEP, -8 + hairTip, -25, 2, 1);
    rect(ctx, HAIR_DEEP, 6 + hairTip, -25, 2, 1);
  }

  if (side) {
    // Profile: tapered jaw, nose forward, sunglasses wrapping the face edge.
    rect(ctx, SKIN_SHAD, -4, -28, 11, 9);
    rect(ctx, SKIN_SHAD, -3, -19, 10, 2);
    rect(ctx, SKIN_SHAD, 0, -17, 7, 1);
    rect(ctx, SKIN, -3, -27, 9, 8);
    rect(ctx, SKIN, -2, -19, 8, 2);
    rect(ctx, SKIN, 1, -17, 5, 1);
    rect(ctx, SKIN_LIGHT, 1, -26, 3, 2);
    rect(ctx, SKIN_AO, -3, -27, 9, 1);
    rect(ctx, SKIN_SHAD, -4, -22, 2, 4);
    rect(ctx, SKIN_AO, 3, -19, 3, 1);
    rect(ctx, SKIN, 6, -22, 2, 1);
    rect(ctx, SKIN, 7, -21, 2, 2);
    rect(ctx, SKIN_SHAD, 7, -19, 1, 1);
    rect(ctx, MOUTH, 5, -19, 2, 1);
    // Slim black sunglasses: lens at the face edge, temple arm to the ear.
    rect(ctx, GLASS, 1, -24, 5, 3);
    rect(ctx, GLASS_GLINT, 2, -24, 1, 1);
    rect(ctx, GLASS, -3, -23, 4, 1);
    // Short gentleman's cut in profile: slicked top sweep, close sides and a
    // clean taper down to the nape point.
    rect(ctx, HAIR_DEEP, -3 + hairTop, -35, 9, 1);
    rect(ctx, HAIR, -5 + hairTop, -34, 13, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 15, 3);
    rect(ctx, HAIR, -9 + hairMid, -30, 17, 3);
    rect(ctx, HAIR_SHEEN, -1 + hairTop, -34, 4, 1);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_MID, -2 + hairTop, -33, 5, 1);
    rect(ctx, HAIR_DEEP, 3 + hairTop, -32, 1, 2);
    // Slicked fringe volume sweeping toward the face.
    rect(ctx, HAIR, -2 + hairTop, -29, 9, 2);
    rect(ctx, HAIR_MID, -1 + hairTop, -29, 5, 1);
    rect(ctx, HAIR_DEEP, 3 + hairTop, -28, 4, 1);
    // Tiny sideburn beside the ear — trimmed close.
    rect(ctx, HAIR, -1 + hairMid, -27, 3, 2);
    rect(ctx, HAIR_DEEP, 1 + hairMid, -26, 1, 1);
    rect(ctx, HAIR_DEEP, -1 + hairTip, -25, 3, 1);
    // Close-cut back with a clean taper into the nape, over a hidden underlayer.
    rect(ctx, HAIR_DEEP, -7, -24, 4, 5);
    rect(ctx, HAIR, -9 + hairMid, -28, 8, 5);
    rect(ctx, HAIR_MID, -7 + hairMid, -27, 1, 3);
    rect(ctx, HAIR_SHEEN, -6 + hairMid, -26, 1, 2);
    rect(ctx, HAIR, -8 + hairTip, -24, 6, 2);
    rect(ctx, HAIR, -7 + hairWhip, -22, 5, 3);
    rect(ctx, HAIR, -6 + hairWhip, -20, 4, 2);
    rect(ctx, HAIR_DEEP, -9 + hairTip, -24, 1, 2);
    rect(ctx, HAIR_DEEP, -3 + hairWhip, -21, 1, 2);
  }

  ctx.restore();
  ctx.restore();
  ctx.restore();
}

const furniture = MAP_TILES.flatMap((row, r) => row.flatMap((tile, c) => {
  if (![2, 3, 4, 5].includes(tile)) return [];
  if ((tile === 2 || tile === 3) && row[c - 1] === tile) return [];
  return [{ tile, c, r, depth: r * TILE_SIZE + 43 }];
}));

export default function RPGCanvas({ player, chests, onAction, openChestId, preview = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ player, chests, onAction, openChestId });
  const transformRef = useRef({ x: 0, y: 0, zoom: 1 });
  useEffect(() => { propsRef.current = { player, chests, onAction, openChestId }; }, [player, chests, onAction, openChestId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const planet = makePlanet();
    let originalBackground: HTMLImageElement | null = null;
    let disposed = false;
    if (ORIGINAL_BACKGROUND_AVAILABLE) {
      const image = new Image();
      image.onload = () => { if (!disposed) originalBackground = image; };
      image.src = ORIGINAL_BACKGROUND_PATH;
    }
    let width = 1;
    let height = 1;
    let dpr = 1;
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width; height = bounds.height;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    let animationId = 0;
    let lastTime = 0;
    const initial = propsRef.current.player;
    const position = { x: (initial.col + 0.5) * TILE_SIZE, y: (initial.row + 0.5) * TILE_SIZE };
    const camera = { x: position.x, y: position.y };
    let initialized = false;
    let walkPhase = 0;
    let walkAmount = 0;
    // Secondary motion state: hair follow-through, lean, turn settle, speed.
    let hairX = 0;
    let hairV = 0;
    let leanSmooth = 0;
    let speedSmooth = 0;
    let turnImpulse = 0;
    let lastDir: Direction = initial.dir;

    const render = (time: number) => {
      if (disposed) return;
      const dt = Math.min(time - lastTime || 16, 50);
      lastTime = time;
      const current = propsRef.current;
      const zoom = preview ? (width < 700 ? 1.65 : Math.min(3.1, width / 480)) : width < 640 ? 1.02 : 1.12;
      const targetX = (current.player.col + 0.5) * TILE_SIZE;
      const targetY = (current.player.row + 0.5) * TILE_SIZE;
      const lerp = 1 - Math.exp(-dt / 36);
      const previousX = position.x;
      const previousY = position.y;
      position.x += (targetX - position.x) * lerp;
      position.y += (targetY - position.y) * lerp;
      const distance = Math.hypot(position.x - previousX, position.y - previousY);
      const speed = distance / dt;
      speedSmooth += (speed - speedSmooth) * (1 - Math.exp(-dt / 140));
      walkPhase += distance / 5;
      const walking = speed > 0.025 ? 1 : 0;
      walkAmount += (walking - walkAmount) * (1 - Math.exp(-dt / 90));

      // A quick turn kicks the upper body sideways; the impulse settles slowly.
      const dirNow = current.player.dir;
      if (dirNow !== lastDir) {
        const dirX: Record<Direction, number> = { left: -1, right: 1, up: 0, down: 0 };
        turnImpulse = dirX[dirNow] - dirX[lastDir];
        lastDir = dirNow;
      }
      turnImpulse *= Math.exp(-dt / 200);
      const sideFacing = dirNow === 'left' || dirNow === 'right';
      const turnDraw = turnImpulse * (dirNow === 'left' ? -1 : 1);

      // Hair trails the stride on a lightly underdamped spring, so it whips
      // a little when stopping and drifts gently while idle.
      const drift = (1 - walkAmount) * Math.sin(time / 900) * 0.55;
      const hairTarget = (sideFacing ? -clamp(speedSmooth * 9, 0, 3) : 0)
        + Math.sin(walkPhase) * 1.8 * walkAmount + turnDraw * 1.4 + drift;
      hairV += ((hairTarget - hairX) * 90 - hairV * 13) * (dt / 1000);
      hairX = clamp(hairX + hairV * (dt / 1000), -4.5, 4.5);

      // The body leans into the stride in profile, and the head nods at
      // twice the step rate — small cues that read as natural motion.
      const leanTarget = sideFacing ? clamp(speedSmooth * 5, 0, 2) : 0;
      leanSmooth += (leanTarget - leanSmooth) * (1 - Math.exp(-dt / 160));
      const motion: PlayerMotion = {
        hair: hairX,
        lean: leanSmooth,
        turn: turnDraw,
        nod: walkAmount > 0.25 && Math.sin(walkPhase * 2) > 0.3 ? -1 : 0,
        blink: time % 4700 < 130 || time % 8300 < 110,
      };
      const viewW = width / zoom;
      const viewH = height / zoom;
      // Camera: pulled back and looking from above — the clamp slack opens
      // the frame to the space around the planet near the map edges.
      const cx = viewW >= WORLD_WIDTH ? WORLD_WIDTH / 2 : clamp(position.x, viewW / 2 - 96, WORLD_WIDTH - viewW / 2 + 96);
      const cy = viewH >= WORLD_HEIGHT ? WORLD_HEIGHT / 2 : clamp(position.y - 40, viewH / 2 - 64, WORLD_HEIGHT - viewH / 2 + 40);
      if (!initialized) { camera.x = cx; camera.y = cy; initialized = true; }
      // The camera trails a little harder while walking: the player pulls
      // slightly ahead of the frame, which reads as dynamic framing.
      const camTau = 100 + walkAmount * 55;
      camera.x += (cx - camera.x) * (1 - Math.exp(-dt / camTau));
      camera.y += (cy - camera.y) * (1 - Math.exp(-dt / camTau));
      const offsetX = preview ? width * (width < 700 ? 0.8 : 0.765) - 7.5 * TILE_SIZE * zoom : width / 2 - camera.x * zoom;
      const offsetY = preview ? height * 0.565 - 26 * TILE_SIZE * zoom : height / 2 - camera.y * zoom;
      transformRef.current = { x: offsetX, y: offsetY, zoom };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      rect(ctx, '#04060c', 0, 0, width, height);
      // Minimal parallax starfield in screen space — it only peeks through
      // around the planet, where the world canvas ends.
      for (let i = 0; i < 70; i++) {
        const par = 0.1 + (i % 3) * 0.09;
        const sx = (((hash(i, 71) % 1000) / 1000 * width - camera.x * par * 0.35) % width + width) % width;
        const sy = (((hash(i, 73) % 1000) / 1000 * height - camera.y * par * 0.35) % height + height) % height;
        const tw = 0.35 + 0.3 * Math.sin(time / 1400 + i * 1.7);
        ctx.globalAlpha = tw;
        rect(ctx, i % 7 === 0 ? '#dfe8f2' : '#8fa8bf', sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(Math.round(offsetX), Math.round(offsetY));
      ctx.scale(zoom, zoom);
      ctx.drawImage(originalBackground || planet, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      const firstClosed = current.chests.find(c => !c.opened)?.id;
      const allOpened = firstClosed === undefined;
      // Ground haze: a slow, subtle smoke drifting over the surface.
      if (!preview) {
        for (let i = 0; i < 3; i++) {
          const hx = 340 + i * 420 + Math.sin(time / 9000 + i * 2.1) * 60;
          const hy = 420 + i * 300 + Math.cos(time / 11000 + i * 1.7) * 44;
          const g = ctx.createRadialGradient(hx, hy, 10, hx, hy, 300);
          g.addColorStop(0, 'rgba(143,180,200,0.065)');
          g.addColorStop(1, 'rgba(143,180,200,0)');
          ctx.fillStyle = g;
          ctx.fillRect(hx - 300, hy - 300, 600, 600);
        }
      }
      drawPortal(ctx, allOpened, time);

      const layers: { depth: number; draw: () => void }[] = [];
      if (!originalBackground) {
        for (const item of furniture) {
          const x = item.c * TILE_SIZE;
          const y = item.r * TILE_SIZE;
          if (x * zoom + offsetX < -220 || x * zoom + offsetX > width + 100 || y * zoom + offsetY < -150 || y * zoom + offsetY > height + 100) continue;
          layers.push({ depth: item.depth, draw: () => {
            if (item.tile === 2) drawWreck(ctx, x, y, time);
            if (item.tile === 3) drawAntenna(ctx, x, y, item.r);
            if (item.tile === 4) drawVent(ctx, x, y, time);
            if (item.tile === 5) drawCrystal(ctx, x, y, time);
          } });
        }
      }
      for (const chest of current.chests) {
        layers.push({ depth: chest.row * TILE_SIZE + 43, draw: () => drawSatellite(ctx, chest, chest.id === firstClosed, time, preview, chest.id === current.openChestId) });
      }
      // Armed astronaut guards protecting satellite 5 — purely visual.
      const guarded = current.chests[4];
      if (guarded) {
        const gx = guarded.col * TILE_SIZE + 24;
        const gy = guarded.row * TILE_SIZE + 24;
        const t = (time / 3400) % 2;
        const u = t < 1 ? t : 2 - t;
        const pacerX = Math.round(gx - 36 + u * 76);
        layers.push({ depth: gy + 30, draw: () => drawGuard(ctx, gx - 62, gy + 26, 1, 0, time, 0) });
        layers.push({ depth: gy + 34, draw: () => drawGuard(ctx, gx + 66, gy + 34, -1, 0, time, 1) });
        layers.push({ depth: gy + 86, draw: () => drawGuard(ctx, pacerX, gy + 84, t < 1 ? 1 : -1, (time / 420) % 1, time, 2) });
      }
      layers.push({ depth: position.y + 19, draw: () => {
        ctx.save();
        // World coordinates are applied once; drawPlayer never receives col/row.
        ctx.translate(Math.round(position.x), Math.round(position.y));
        // Soft contact shadow anchoring the sprite to the planet surface.
        ctx.fillStyle = 'rgba(4,8,14,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 16, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        drawPlayer(ctx, current.player.dir, walkPhase, walkAmount, time, motion);
        ctx.restore();
      } });
      layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());
      // Thin wisps of smoke rising from the ground — kept subtle on purpose.
      if (!preview) {
        const wisps: [number, number][] = [[288, 1128], [816, 744], [1224, 1176], [528, 384], [1032, 456], [360, 888]];
        for (let i = 0; i < wisps.length; i++) {
          const wx = wisps[i][0];
          const rise = (time / 60 + i * 137) % 190;
          const wy = wisps[i][1] - rise;
          const alpha = 0.11 * (1 - rise / 190);
          const g = ctx.createRadialGradient(wx, wy, 2, wx, wy, 34);
          g.addColorStop(0, `rgba(168,200,216,${alpha.toFixed(3)})`);
          g.addColorStop(1, 'rgba(168,200,216,0)');
          ctx.fillStyle = g;
          ctx.fillRect(wx - 34, wy - 34, 68, 68);
        }
        // Dust motes drifting over the surface, catching the planet light.
        for (let i = 0; i < 14; i++) {
          const wx = (hash(i, 81) % 1200) + Math.sin(time / 7000 + i * 1.3) * 42 + 120;
          const wy = (hash(i, 83) % 1200) + Math.cos(time / 8200 + i * 1.1) * 32 + 120;
          ctx.globalAlpha = 0.2 + 0.12 * Math.sin(time / 900 + i * 2);
          rect(ctx, i % 3 ? '#8fb4c8' : '#c8d8e4', wx, wy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      // Seta guia: orbita o jogador e aponta para o próximo baú (ou o portal, no fim).
      // É desenhada em coordenadas do mundo, separada do sprite do personagem.
      let guideVisible = false;
      let guideX = 0;
      let guideY = 0;
      if (!preview && current.openChestId === null) {
        const nextChest = current.chests.find(c => !c.opened);
        const tx = nextChest ? (nextChest.col + 0.5) * TILE_SIZE : 15 * TILE_SIZE;
        const ty = nextChest ? (nextChest.row + 0.5) * TILE_SIZE : 1.5 * TILE_SIZE;
        const dx = tx - position.x;
        const dy = ty - position.y;
        if (Math.hypot(dx, dy) > TILE_SIZE * 1.6) {
          const angle = Math.atan2(dy, dx);
          const radius = 64 + Math.sin(time / 240) * 3;
          guideX = Math.round(position.x + Math.cos(angle) * radius);
          guideY = Math.round(position.y - 4 + Math.sin(angle) * radius);
          guideVisible = true;
          ctx.save();
          ctx.translate(guideX, guideY);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(15, 0); ctx.lineTo(-2, -12); ctx.lineTo(-2, -5); ctx.lineTo(-15, -5);
          ctx.lineTo(-15, 5); ctx.lineTo(-2, 5); ctx.lineTo(-2, 12); ctx.closePath();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#06141b';
          ctx.stroke();
          ctx.fillStyle = nextChest ? '#bfe8a8' : '#8fe3b0';
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();

      const screenX = position.x * zoom + offsetX;
      const screenY = position.y * zoom + offsetY;
      // Planet-light: a soft halo of the atmosphere around the player.
      const halo = ctx.createRadialGradient(screenX, screenY, height * 0.12, screenX, screenY, Math.max(width, height) * 0.72);
      halo.addColorStop(0, 'rgba(80,160,200,0.09)');
      halo.addColorStop(1, 'rgba(80,160,200,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      const vignette = ctx.createRadialGradient(width * 0.55, height * 0.5, height * 0.1, width * 0.5, height * 0.5, Math.max(width, height) * 0.77);
      vignette.addColorStop(0, 'transparent');
      vignette.addColorStop(1, 'rgba(2,4,10,0.58)');
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 20; i++) {
        const x = (hash(i, 3) % Math.max(1, width) + Math.sin(time / 5000 + i) * 13);
        const y = (hash(i, 5) % Math.max(1, height) - time * 0.005 * (1 + i % 3) + height * 10) % height;
        ctx.globalAlpha = 0.08 + Math.sin(time / 1200 + i) * 0.06;
        rect(ctx, '#7fa8bd', x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      canvas.dataset.playerScreenX = String(Math.round(screenX));
      canvas.dataset.playerScreenY = String(Math.round(screenY));
      canvas.dataset.playerVisible = String(screenX > 15 && screenX < width - 15 && screenY > 40 && screenY < height - 25);
      canvas.dataset.guideVisible = String(guideVisible);
      canvas.dataset.guideScreenX = String(Math.round(guideX * zoom + offsetX));
      canvas.dataset.guideScreenY = String(Math.round(guideY * zoom + offsetY));
      animationId = requestAnimationFrame(render);
    };
    animationId = requestAnimationFrame(render);
    return () => { disposed = true; cancelAnimationFrame(animationId); observer.disconnect(); };
  }, [preview]);

  return (
    <canvas
      ref={canvasRef}
      className="rpg-canvas"
      data-testid={preview ? 'world-preview' : 'game-canvas'}
      data-player-col={player.col}
      data-player-row={player.row}
      aria-label={preview ? 'Vista do mapa de CRIPTOGRAFICAMENTE!' : 'Mapa do jogo. Use as setas ou WASD para mover e E ou espaço para interagir.'}
      role="img"
      tabIndex={preview ? -1 : 0}
      data-modal-open={openChestId !== null ? 'true' : 'false'}
      onPointerUp={e => {
        // Com um baú aberto o foco pertence ao diálogo; o fim do toque no botão de ação
        // (que some ao abrir) não pode devolvê-lo ao canvas.
        if (preview || propsRef.current.openChestId !== null) return;
        e.currentTarget.focus({ preventScroll: true });
        const bounds = e.currentTarget.getBoundingClientRect();
        const { x, y, zoom } = transformRef.current;
        const col = Math.floor((e.clientX - bounds.left - x) / zoom / TILE_SIZE);
        const row = Math.floor((e.clientY - bounds.top - y) / zoom / TILE_SIZE);
        const current = propsRef.current;
        const chest = current.chests.find(c => c.col === col && c.row === row);
        if (chest && Math.abs(current.player.col - col) + Math.abs(current.player.row - row) <= 1) current.onAction();
      }}
    />
  );
}