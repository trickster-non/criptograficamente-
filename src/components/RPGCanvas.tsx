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

// Deterministic pseudo-random source for the baked asteroid textures.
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

// The asteroid silhouette: a broad plateau with room for space around it.
const RIM_INSET = 34;
const RIM_RADIUS = 208;
function asteroidPath(ctx: Ctx) {
  roundRectPath(ctx, RIM_INSET, RIM_INSET, WORLD_WIDTH - RIM_INSET * 2, WORLD_HEIGHT - RIM_INSET * 2, RIM_RADIUS);
}

// Crater bowl with a lit upper-left rim and a shaded lower-right wall.
function drawCrater(ctx: Ctx, cx: number, cy: number, r: number, seed: number) {
  const ry = Math.round(r * 0.62);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.02 + i * 0.1);
    ctx.strokeStyle = 'rgba(146,124,120,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (ry + 2));
    ctx.lineTo(cx + Math.cos(a) * (r + 13 + (seed % 9)), cy + Math.sin(a) * (ry + 8 + (seed % 5)));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8,6,10,0.6)';
  ctx.beginPath(); ctx.ellipse(cx + 5, cy + 5, r + 3, ry + 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#100d13';
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI * 2); ctx.fill();
  const floorGrad = ctx.createRadialGradient(cx - r * 0.35, cy - ry * 0.55, r * 0.1, cx, cy, r);
  floorGrad.addColorStop(0, '#3a3038');
  floorGrad.addColorStop(1, '#191419');
  ctx.fillStyle = floorGrad;
  ctx.beginPath(); ctx.ellipse(cx, cy, r - 3, ry - 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7d6a63'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * 1.06, Math.PI * 1.72); ctx.stroke();
  ctx.strokeStyle = '#a4907f'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(cx, cy, r - 1, ry - 1, 0, Math.PI * 1.12, Math.PI * 1.62); ctx.stroke();
  ctx.strokeStyle = '#08060b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * -0.02, Math.PI * 0.98); ctx.stroke();
  for (let i = 0; i < 3 + (seed % 3); i++) {
    const a = (noise(seed + i, 5) % 360) * (Math.PI / 180);
    const d = (r - 6) * (0.25 + (noise(seed, i) % 50) / 100);
    const rx = cx + Math.cos(a) * d;
    const ry2 = cy + Math.sin(a) * d * 0.6;
    rect(ctx, '#2a2229', rx, ry2, 3, 2);
    rect(ctx, '#7d6a63', rx, ry2, 3, 1);
  }
}

// A chunk of drifted rock: dark body, lit upper-left, rubble under it.
function floatRock(ctx: Ctx, cx: number, cy: number, w: number, h: number, seed: number) {
  const pts: [number, number][] = [];
  const n = 6 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = 0.62 + ((seed >> (k * 2)) % 44) / 100;
    pts.push([Math.cos(a) * w * rr, Math.sin(a) * h * rr]);
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((((seed % 70) - 35) / 35) * 0.5);
  ctx.beginPath();
  pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = '#171219';
  ctx.fill();
  ctx.beginPath();
  pts.slice(0, Math.ceil(n / 2)).forEach(([px, py], k) => (k ? ctx.lineTo(px * 0.86, py * 0.86) : ctx.moveTo(px * 0.86, py * 0.86)));
  ctx.strokeStyle = '#6d5a54';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(126,110,120,0.25)';
  ctx.beginPath(); ctx.ellipse(-w * 0.2, -h * 0.25, w * 0.32, h * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The outpost asteroid: nebula, stars, rock plateau, painted landing bay and
// a cliff edge with rubble drifting into space. Baked once.
function makePlanet() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  // ── Deep space ───────────────────────────────────────────────
  const space = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  space.addColorStop(0, '#080b1c');
  space.addColorStop(0.45, '#151033');
  space.addColorStop(1, '#1a0f28');
  ctx.fillStyle = space;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  const nebulaColors = [
    'rgba(120,60,170,0.22)', 'rgba(186,72,150,0.18)', 'rgba(58,106,190,0.20)',
    'rgba(224,96,158,0.12)', 'rgba(70,180,190,0.10)', 'rgba(96,70,200,0.16)',
  ];
  for (let i = 0; i < 30; i++) {
    const x = noise(i, 211) % WORLD_WIDTH;
    const y = noise(223, i) % WORLD_HEIGHT;
    light(ctx, x, y, 120 + (noise(i, 227) % 260), nebulaColors[i % nebulaColors.length]);
  }
  for (let i = 0; i < 44; i++) {
    const x0 = noise(i, 233) % WORLD_WIDTH;
    const y0 = noise(239, i) % WORLD_HEIGHT;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(206,124,192,0.10)' : i % 3 === 1 ? 'rgba(122,112,214,0.10)' : 'rgba(90,182,200,0.08)';
    ctx.lineWidth = 2 + (noise(i, 241) % 7);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + 120, y0 - 90, x0 + 210, y0 + 70, x0 + 340, y0 - 40);
    ctx.stroke();
  }
  for (let i = 0; i < 760; i++) {
    const x = noise(i, 251) % WORLD_WIDTH;
    const y = noise(257, i) % WORLD_HEIGHT;
    const t = noise(i, 263) % 14;
    if (t === 0) {
      rect(ctx, '#ffffff', x, y, 2, 2);
      ctx.globalAlpha = 0.55;
      rect(ctx, '#cfe6ff', x - 3, y, 8, 1);
      rect(ctx, '#cfe6ff', x, y - 3, 1, 8);
      ctx.globalAlpha = 1;
    } else if (t < 4) rect(ctx, '#dbe8ff', x, y, 1, 1);
    else rect(ctx, '#8fa3c8', x, y, 1, 1);
  }
  // Drifting rubble and a stray solar array out in the void.
  for (let e = 0; e < 4; e++) {
    const horizontal = e < 2;
    for (let i = 0; i < 9; i++) {
      const t = (0.08 + i * 0.105) * (horizontal ? WORLD_WIDTH : WORLD_HEIGHT);
      const off = 6 + (noise(i, e + 271) % 24);
      const x = horizontal ? t : e % 2 ? WORLD_WIDTH - off : off;
      const y = horizontal ? (e % 2 ? WORLD_HEIGHT - off : off) : t;
      floatRock(ctx, x, y, 8 + (noise(i, e) % 14), 6 + (noise(e, i) % 10), noise(i, e + 277) % 97);
    }
  }
  for (let i = 0; i < 26; i++) {
    const edge = i % 4;
    const t = (0.06 + ((noise(i, 401) % 880) / 1000) * 0.88);
    const depth = 8 + (noise(i, 409) % 26);
    const x = edge < 2 ? t * WORLD_WIDTH : edge === 2 ? depth : WORLD_WIDTH - depth;
    const y = edge < 2 ? (edge === 0 ? depth : WORLD_HEIGHT - depth) : t * WORLD_HEIGHT;
    light(ctx, x, y, 90 + (noise(i, 419) % 120), i % 2 ? 'rgba(198,88,170,0.22)' : 'rgba(96,86,214,0.2)');
  }
  for (let i = 0; i < 5; i++) {
    const x = i % 2 ? WORLD_WIDTH - 22 - (noise(i, 283) % 14) : 20 + (noise(i, 283) % 14);
    const y = 40 + i * 320 + (noise(287, i) % 90);
    const panel = i % 2 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(panel * 0.5);
    rect(ctx, '#0e2236', -9, -6, 19, 12);
    for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 3; cx++) rect(ctx, '#2f6da8', -8 + cx * 6, -5 + cy * 6, 5, 5);
    rect(ctx, '#8fa3c8', -9, -6, 19, 1);
    ctx.restore();
  }

  // ── Asteroid surface ─────────────────────────────────────────
  ctx.save();
  asteroidPath(ctx);
  ctx.clip();
  rect(ctx, '#241f26', 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  const patches = ['#2a2430', '#2f2833', '#231e28', '#332a2f', '#2b2426', '#1e1a24'];
  for (let i = 0; i < 170; i++) {
    const x = noise(i, 13) % WORLD_WIDTH;
    const y = noise(17, i) % WORLD_HEIGHT;
    const rx = 60 + (noise(i, 19) % 150);
    ctx.fillStyle = patches[noise(i, 23) % 6];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * (0.3 + (noise(i, 29) % 30) / 100), (noise(i, 31) % 6) / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warm ore dust and cold purple shadow drifts.
  for (let i = 0; i < 110; i++) {
    const x = noise(i, 37) % WORLD_WIDTH;
    const y = noise(41, i) % WORLD_HEIGHT;
    const rx = 16 + (noise(i, 43) % 54);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(176,124,74,0.12)' : i % 3 === 1 ? 'rgba(120,72,140,0.11)' : 'rgba(86,140,150,0.08)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * (0.35 + (noise(i, 47) % 30) / 100), (noise(i, 49) % 6) / 2, 0, Math.PI * 2); ctx.fill();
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
    ctx.fillStyle = 'rgba(6,4,9,0.6)';
    trace(2, 3); ctx.fill();
    ctx.fillStyle = s % 5 === 0 ? '#4d4038' : s % 5 === 1 ? '#3c3236' : s % 5 === 2 ? '#312a33' : s % 5 === 3 ? '#56473c' : '#2a2430';
    trace(0, 0); ctx.fill();
    ctx.strokeStyle = s % 4 === 3 ? 'rgba(160,124,96,0.55)' : 'rgba(146,138,150,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.slice(0, Math.ceil(n / 2)).forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
    ctx.restore();
  };
  for (let i = 0; i < 150; i++) {
    slab(noise(i, 101) % WORLD_WIDTH, noise(103, i) % WORLD_HEIGHT, 8 + (noise(i, 107) % 18), 4 + (noise(i, 109) % 9), noise(i, 113) % 97);
  }
  for (let i = 0; i < 26; i++) {
    const bx = 130 + (noise(i, 149) % (WORLD_WIDTH - 260));
    const by = 130 + (noise(151, i) % (WORLD_HEIGHT - 260));
    const count = 3 + (noise(i, 153) % 4);
    for (let k = 0; k < count; k++) {
      slab(bx + ((noise(i, k + 157) % 34) - 17), by + ((noise(k, i + 163) % 26) - 13), 9 + (noise(k, i) % 11), 6 + (noise(i, k) % 6), noise(i, k) % 89);
    }
  }
  // Gravel with soft contact shadows.
  for (let i = 0; i < 1000; i++) {
    const x = noise(i, 131) % WORLD_WIDTH;
    const y = noise(137, i) % WORLD_HEIGHT;
    const w = 3 + (noise(i, 139) % 5);
    const h = 2 + (noise(i, 141) % 4);
    ctx.fillStyle = 'rgba(6,4,9,0.45)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + h, w * 0.6, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    const tone = noise(i, 143) % 5;
    rect(ctx, tone === 0 ? '#5a4a44' : tone === 1 ? '#463a3c' : tone === 2 ? '#332b34' : tone === 3 ? '#6a5646' : '#272130', x - w / 2, y - h / 2, w, h);
    rect(ctx, '#8a7466', x - w / 2 + 1, y - h / 2, Math.max(1, w - 2), 1);
  }
  // Fine grain.
  for (let i = 0; i < 4600; i++) {
    const x = noise(i, 167) % WORLD_WIDTH;
    const y = noise(173, i) % WORLD_HEIGHT;
    const t = noise(i, 179) % 6;
    rect(ctx, t === 0 ? 'rgba(168,144,128,0.32)' : t === 1 ? 'rgba(126,110,124,0.24)' : t === 2 ? 'rgba(6,4,9,0.42)' : t === 3 ? 'rgba(196,150,104,0.18)' : t === 4 ? 'rgba(92,120,136,0.18)' : 'rgba(28,22,34,0.34)', x, y, 1, 1);
  }
  // Fissures.
  for (let i = 0; i < 24; i++) {
    let cx = noise(i, 109) % WORLD_WIDTH;
    let cy = noise(i, 113) % WORLD_HEIGHT;
    for (let s = 0; s < 8; s++) {
      rect(ctx, 'rgba(6,4,9,0.6)', cx, cy, 9, 2);
      rect(ctx, 'rgba(146,124,116,0.26)', cx, cy - 1, 9, 1);
      cx += (noise(i, s) % 3 - 1) * 8 + 7;
      cy += (noise(s, i) % 3 - 1) * 5;
    }
  }
  // Painted landing bay — the outpost's docking apron.
  const padX = 15 * TILE_SIZE + 24;
  const padY = 19 * TILE_SIZE + 24;
  const padW = 5 * TILE_SIZE;
  ctx.save();
  light(ctx, padX + padW / 2, padY + padW / 2, padW * 0.9, 'rgba(84,182,206,0.07)');
  ctx.strokeStyle = 'rgba(214,170,74,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(padX + 10, padY + 10, padW - 20, padW - 20);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(214,170,74,0.34)';
  ctx.lineWidth = 1;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]) {
    const bx = padX + 10 + sx * (padW - 20) - sx * 26;
    const by = padY + 10 + sy * (padW - 20) - sy * 26;
    rect(ctx, 'rgba(214,170,74,0.5)', bx, by, 26, 2);
    rect(ctx, 'rgba(214,170,74,0.5)', bx, by, 2, 26);
  }
  for (let i = 0; i < 7; i++) {
    const hx = padX + 46 + i * 14;
    rect(ctx, 'rgba(226,190,96,0.42)', hx, padY + padW / 2 - 16, 7, 32);
  }
  for (let i = 0; i < 9; i++) {
    rect(ctx, 'rgba(120,182,206,0.3)', padX + padW / 2 - 22, padY + 30 + i * 22, 44, 2);
  }
  for (let i = 0; i < 4; i++) {
    const cx = padX + 18 + (i % 2) * (padW - 36);
    const cy = padY + 18 + Math.floor(i / 2) * (padW - 36);
    rect(ctx, '#1c1820', cx - 4, cy - 4, 9, 9);
    rect(ctx, i % 2 ? '#ff5a4e' : '#6ff08a', cx - 2, cy - 2, 5, 5);
  }
  // A shuttle parked on the apron.
  const shx = padX + padW / 2;
  const shy = padY + padW / 2 + 12;
  light(ctx, shx, shy + 10, 92, 'rgba(88,214,230,0.10)');
  ctx.save();
  ctx.translate(shx, shy);
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 10, 44, 12, 0, 0, Math.PI * 2); ctx.fill();
  rect(ctx, '#20262c', -40, 2, 80, 8);
  rect(ctx, '#59656f', -38, -12, 76, 16);
  rect(ctx, '#8794a2', -36, -16, 72, 6);
  rect(ctx, '#c3cfdb', -32, -18, 60, 5);
  rect(ctx, '#3f4a56', -26, -8, 52, 6);
  rect(ctx, '#1a2a36', -22, -14, 16, 7);
  rect(ctx, '#58d6e6', -20, -13, 12, 5);
  rect(ctx, '#a8e8f2', -19, -13, 4, 2);
  for (const side of [-1, 1]) {
    rect(ctx, '#2b333c', side > 0 ? 26 : -50, -10, 24, 12);
    rect(ctx, '#59656f', side > 0 ? 28 : -48, -12, 20, 10);
    rect(ctx, '#8794a2', side > 0 ? 30 : -46, -12, 16, 2);
    rect(ctx, '#c8a24a', side > 0 ? 34 : -42, -4, 8, 2);
  }
  rect(ctx, '#463a3a', -8, -6, 6, 8);
  rect(ctx, '#6d5a52', -8, -6, 6, 2);
  rect(ctx, '#58d6e6', -34, 4, 6, 4);
  rect(ctx, '#58d6e6', 28, 4, 6, 4);
  light(ctx, -31, 6, 16, 'rgba(88,214,230,0.3)');
  light(ctx, 31, 6, 16, 'rgba(88,214,230,0.3)');
  ctx.restore();
  ctx.restore();
  // Crater field.
  const craters: [number, number, number][] = [
    [576, 1056, 70], [984, 984, 54], [168, 816, 60], [840, 648, 44],
    [432, 528, 38], [1272, 336, 58], [312, 216, 48], [1056, 1296, 62],
    [648, 1272, 32], [1248, 744, 42], [216, 1224, 44], [1320, 1056, 36],
    [1152, 144, 34], [240, 480, 30], [720, 240, 32], [1008, 480, 28],
  ];
  craters.forEach(([cx, cy, r], i) => drawCrater(ctx, cx, cy, r, i * 31 + 7));
  // Outpost clutter: crates, drums, floodlights, conduits and ore piles.
  const crate = (cx: number, cy: number, seed: number) => {
    const w = 20 + (seed % 8);
    const h = 16 + ((seed >> 3) % 7);
    ctx.fillStyle = 'rgba(6,4,10,0.55)';
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + h * 0.55 + 2, w * 0.6, h * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    rect(ctx, '#2b333c', cx - w / 2, cy - h / 2, w, h);
    rect(ctx, '#3f4a56', cx - w / 2 + 1, cy - h / 2 - 2, w - 2, h - 1);
    rect(ctx, '#5a6875', cx - w / 2 + 2, cy - h / 2 - 2, w - 5, 3);
    rect(ctx, '#20262c', cx - w / 2 + 3, cy - h / 2 + 4, w - 6, 2);
    rect(ctx, '#20262c', cx - 2, cy - h / 2 - 2, 3, h);
    if (seed % 3 === 0) rect(ctx, '#c8a24a', cx + w / 2 - 7, cy + 2, 4, 3);
    if (seed % 4 === 0) rect(ctx, '#e8743f', cx - w / 2 + 3, cy + 4, 3, 2);
  };
  const drums = (cx: number, cy: number, seed: number) => {
    for (let i = 0; i < 2; i++) {
      const dx = cx + i * 13 - 6;
      const dy = cy + (i % 2) * 6;
      ctx.fillStyle = 'rgba(6,4,10,0.55)';
      ctx.beginPath(); ctx.ellipse(dx, dy + 6, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      rect(ctx, '#7c3f2c', dx - 7, dy - 5, 14, 12);
      rect(ctx, '#a8563c', dx - 7, dy - 5, 14, 3);
      rect(ctx, '#5c2c20', dx - 7, dy + 1, 14, 2);
      rect(ctx, '#c9764f', dx - 5, dy - 4, 3, 9);
      ctx.fillStyle = '#2b333c';
      ctx.beginPath(); ctx.ellipse(dx, dy - 5, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = seed % 2 ? '#8a5a3c' : '#6d4436';
      ctx.beginPath(); ctx.ellipse(dx, dy - 5, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
  };
  const floodlight = (cx: number, cy: number) => {
    light(ctx, cx, cy - 34, 76, 'rgba(255,196,120,0.14)');
    light(ctx, cx, cy + 14, 54, 'rgba(255,196,120,0.10)');
    rect(ctx, 'rgba(6,4,10,0.5)', cx - 9, cy + 10, 20, 5);
    rect(ctx, '#20262c', cx - 2, cy - 34, 4, 46);
    rect(ctx, '#3f4a56', cx - 1, cy - 34, 2, 46);
    rect(ctx, '#2b333c', cx - 8, cy + 8, 16, 4);
    rect(ctx, '#2b333c', cx - 7, cy - 40, 14, 8);
    rect(ctx, '#5a6875', cx - 7, cy - 42, 14, 3);
    rect(ctx, '#ffe6b4', cx - 5, cy - 38, 10, 4);
    rect(ctx, '#fff6dc', cx - 3, cy - 38, 5, 2);
    rect(ctx, '#e8743f', cx + 4, cy - 26, 3, 3);
  };
  const conduit = (cx: number, cy: number, len: number, seed: number) => {
    rect(ctx, 'rgba(6,4,10,0.45)', cx, cy + 5, len, 4);
    rect(ctx, '#2b333c', cx, cy, len, 5);
    rect(ctx, '#4c5866', cx, cy, len, 2);
    rect(ctx, '#7c3f2c', cx + 6, cy + 1, len - 12, 2);
    for (let i = 0; i < Math.floor(len / 26); i++) rect(ctx, '#161119', cx + 12 + i * 26, cy - 2, 3, 9);
    if (seed % 2) rect(ctx, '#e8743f', cx + len - 8, cy - 1, 5, 4);
  };
  const props: [number, number, number][] = [
    [3.5, 10.5, 1], [6.5, 4.5, 2], [12.5, 5.5, 3], [16.5, 3.5, 4], [23.5, 8.5, 5],
    [26.5, 13.5, 6], [3.5, 17.5, 7], [9.5, 22.5, 8], [19.5, 27.5, 9], [26.5, 21.5, 10],
    [11.5, 26.5, 11], [21.5, 12.5, 12], [17.5, 28.5, 13], [6.5, 7.5, 14], [27.5, 26.5, 15],
    [2.5, 22.5, 16], [12.5, 29.5, 17], [18.5, 24.5, 18], [28.5, 16.5, 19], [4.5, 29.5, 20],
  ];
  props.forEach(([tc, tr, seed]) => {
    const px = tc * TILE_SIZE + 12;
    const py = tr * TILE_SIZE + 16;
    const kind = seed % 4;
    if (kind === 0) crate(px, py, seed * 7 + 3);
    else if (kind === 1) drums(px, py, seed);
    else if (kind === 2) floodlight(px, py);
    else conduit(px, py, 40 + (seed % 3) * 22, seed);
  });
  // Colour grade: cold violet at the rim, warm ore towards the middle.
  const grade = ctx.createLinearGradient(0, 0, WORLD_WIDTH * 0.35, WORLD_HEIGHT);
  grade.addColorStop(0, 'rgba(70,44,120,0.16)');
  grade.addColorStop(0.55, 'rgba(44,32,64,0.06)');
  grade.addColorStop(1, 'rgba(150,96,60,0.10)');
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Cliff shading: the surface falls away towards the void.
  const edge = (x: number, y: number, w: number, h: number, gx: number, gy: number) => {
    const g = ctx.createLinearGradient(x, y, x + gx, y + gy);
    g.addColorStop(0, 'rgba(6,4,10,0.55)');
    g.addColorStop(0.62, 'rgba(6,4,10,0.16)');
    g.addColorStop(1, 'rgba(6,4,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  edge(RIM_INSET, RIM_INSET, WORLD_WIDTH - RIM_INSET * 2, 74, 0, 74);
  edge(RIM_INSET, WORLD_HEIGHT - RIM_INSET - 74, WORLD_WIDTH - RIM_INSET * 2, 74, 0, -74);
  edge(RIM_INSET, RIM_INSET, 74, WORLD_HEIGHT - RIM_INSET * 2, 74, 0);
  edge(WORLD_WIDTH - RIM_INSET - 74, RIM_INSET, 74, WORLD_HEIGHT - RIM_INSET * 2, -74, 0);
  // Rim ridge where the collision ring sits: rugged stones, lit on the
  // inner face.
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (MAP_TILES[r][c] !== 1) continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const s = noise(c + 3, r + 7);
      for (let i = 0; i < 3; i++) {
        const cx = x + 10 + ((s >> (i * 3)) % 26);
        const cy = y + 12 + ((s >> (i * 5)) % 24);
        const w = 11 + ((s >> (i * 2)) % 9);
        const h = 8 + ((s >> (i * 4)) % 7);
        const pts: [number, number][] = [];
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const rr = 0.6 + ((s >> (k * 2)) % 46) / 100;
          pts.push([Math.cos(a) * w * rr, Math.sin(a) * h * rr]);
        }
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = 'rgba(5,3,8,0.6)';
        ctx.fill();
        ctx.translate(-1, -2);
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#332a33' : '#3d3238';
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,128,118,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        pts.slice(0, 3).forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.stroke();
        ctx.restore();
      }
      if ((s >> 3) % 9 === 0) {
        const lx = x + 12 + (s % 22);
        const ly = y + 16 + ((s >> 6) % 16);
        light(ctx, lx, ly, 16, 'rgba(255,90,78,0.22)');
        rect(ctx, '#ff5a4e', lx, ly, 2, 2);
      }
    }
  }
  ctx.restore();

  // Cliff teeth: loose rock biting into the void so the silhouette is ragged.
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 30; i++) {
      if ((i + side) % 3 === 0) continue;
      const t = (i + 0.5) / 30;
      const jitter = 4 + (noise(i, side + 293) % 20);
      const seed = noise(i, side + 299) % 97;
      const w = 12 + (seed % 13);
      const h = 9 + ((seed >> 3) % 10);
      let x = 0;
      let y = 0;
      if (side === 0) { x = RIM_INSET + t * (WORLD_WIDTH - RIM_INSET * 2); y = RIM_INSET - jitter + 6; }
      if (side === 1) { x = RIM_INSET + t * (WORLD_WIDTH - RIM_INSET * 2); y = WORLD_HEIGHT - RIM_INSET + jitter - 6; }
      if (side === 2) { x = RIM_INSET - jitter + 6; y = RIM_INSET + t * (WORLD_HEIGHT - RIM_INSET * 2); }
      if (side === 3) { x = WORLD_WIDTH - RIM_INSET + jitter - 6; y = RIM_INSET + t * (WORLD_HEIGHT - RIM_INSET * 2); }
      floatRock(ctx, x, y, w, h, seed);
    }
  }
  // Rubble shelf just under the cliff, catching a little starlight.
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 90; i++) {
    const side = i % 4;
    const t = (i + 0.5) / 90;
    const out = RIM_INSET - 8 - (noise(i, 347) % 12);
    const x = side < 2 ? t * WORLD_WIDTH : side === 2 ? out : WORLD_WIDTH - out;
    const y = side < 2 ? (side === 0 ? out : WORLD_HEIGHT - out) : t * WORLD_HEIGHT;
    rect(ctx, '#8a7466', x, y, 2, 1);
  }
  ctx.globalAlpha = 1;
  // Outcrops breaking the silhouette, and a rock shelf under the cliff.
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12;
      const seed = noise(i, side + 331) % 97;
      const push = 6 + (noise(i, side + 337) % 20);
      let x = 0;
      let y = 0;
      if (side === 0) { x = RIM_INSET + 30 + t * (WORLD_WIDTH - RIM_INSET * 2 - 60); y = RIM_INSET - push; }
      if (side === 1) { x = RIM_INSET + 30 + t * (WORLD_WIDTH - RIM_INSET * 2 - 60); y = WORLD_HEIGHT - RIM_INSET + push; }
      if (side === 2) { x = RIM_INSET - push; y = RIM_INSET + 30 + t * (WORLD_HEIGHT - RIM_INSET * 2 - 60); }
      if (side === 3) { x = WORLD_WIDTH - RIM_INSET + push; y = RIM_INSET + 30 + t * (WORLD_HEIGHT - RIM_INSET * 2 - 60); }
      floatRock(ctx, x, y, 10 + (seed % 12), 8 + (seed % 9), seed);
    }
  }
  // Satellite-far: a distant outpost glinting on the horizon.
  ctx.globalAlpha = 0.5;
  rect(ctx, '#2a2f42', 92, 96, 26, 8);
  rect(ctx, '#3d455c', 92, 94, 26, 3);
  rect(ctx, '#ffb45e', 96, 99, 2, 2);
  rect(ctx, '#ffb45e', 104, 99, 2, 2);
  rect(ctx, '#6ff08a', 112, 99, 2, 2);
  rect(ctx, '#2a2f42', 112, 86, 3, 10);
  ctx.globalAlpha = 1;
  return canvas;
}

// An outpost module: metal hull, warm lit windows and a blinking beacon.
// (Stands in for the old desk.)
function drawModule(ctx: Ctx, x: number, y: number, time: number, seed: number) {
  const w = 132;
  light(ctx, x + 72, y + 44, 128, 'rgba(255,180,94,0.10)');
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 72, y + 46, 74, 15, 0, 0, Math.PI * 2); ctx.fill();
  // Service conduits running to the ground.
  rect(ctx, '#3a2a2a', x + 10, y + 36, 26, 5);
  rect(ctx, '#54403a', x + 10, y + 36, 26, 2);
  rect(ctx, '#3a2a2a', x + 104, y + 38, 22, 5);
  rect(ctx, '#54403a', x + 104, y + 38, 22, 2);
  // Hull base slab.
  rect(ctx, '#141019', x + 2, y + 30, w + 4, 10);
  rect(ctx, '#2b2a36', x + 4, y + 6, w, 28);
  rect(ctx, '#3c3d4c', x + 6, y - 2, w - 4, 30);
  rect(ctx, '#525466', x + 8, y - 4, w - 8, 6);
  rect(ctx, '#2a2b38', x + 8, y + 22, w - 8, 6);
  for (let i = 0; i < 5; i++) rect(ctx, '#22232e', x + 18 + i * 24, y - 4, 2, 30);
  // Warm lit windows on the south wall.
  const wins = 3 + (seed % 2);
  for (let i = 0; i < wins; i++) {
    const wx = x + 18 + i * 30;
    light(ctx, wx + 8, y + 17, 26, 'rgba(255,186,104,0.16)');
    rect(ctx, '#1a1a24', wx - 1, y + 12, 18, 11);
    rect(ctx, '#ffb45e', wx + 1, y + 14, 14, 7);
    rect(ctx, '#ffe0a8', wx + 2, y + 15, 5, 4);
    rect(ctx, '#c8843c', wx + 9, y + 18, 5, 2);
  }
  // Cyan screen and hatch.
  rect(ctx, '#14202c', x + 118, y + 10, 10, 9);
  rect(ctx, '#58d6e6', x + 120, y + 12, 6, 5);
  rect(ctx, '#2a3a44', x + 6, y + 8, 6, 12);
  // Roof gear: vents, dish, mast with a beacon.
  rect(ctx, '#3c3d4c', x + 26, y - 16, 20, 12);
  rect(ctx, '#525466', x + 28, y - 18, 16, 4);
  for (let i = 0; i < 3; i++) rect(ctx, '#22232e', x + 28 + i * 6, y - 12, 3, 8);
  rect(ctx, '#3d4152', x + 58, y - 14, 22, 10);
  rect(ctx, '#565a6e', x + 60, y - 16, 18, 4);
  rect(ctx, '#8a90a6', x + 74, y - 24, 4, 10);
  rect(ctx, '#5a6076', x + 66, y - 28, 20, 5);
  rect(ctx, '#8f97ae', x + 68, y - 30, 16, 3);
  rect(ctx, '#e8743f', x + 96, y + 2, 22, 4);
  rect(ctx, '#ffa860', x + 96, y + 2, 22, 1);
  rect(ctx, '#54403a', x + 104, y - 10, 4, 12);
  const blink = Math.floor(time / 560) % 2;
  const warm = seed % 3 !== 0;
  light(ctx, x + 106, y - 12, 20, warm ? (blink ? 'rgba(255,90,78,0.32)' : 'rgba(255,90,78,0.1)') : (blink ? 'rgba(111,240,138,0.3)' : 'rgba(111,240,138,0.1)'));
  rect(ctx, warm ? (blink ? '#ff5a4e' : '#5c2620') : (blink ? '#6ff08a' : '#2e5c3c'), x + 104, y - 14, 4, 4);
  if (seed % 3 === 1) {
    rect(ctx, '#2a2b38', x + 8, y - 26, 4, 24);
    rect(ctx, '#525466', x + 6, y - 30, 8, 5);
    rect(ctx, '#8fa3c8', x + 7, y - 32, 6, 2);
  }
  if (seed % 4 === 2) {
    rect(ctx, '#332a33', x - 14, y + 20, 14, 9);
    rect(ctx, '#4a3c3c', x - 13, y + 19, 12, 4);
  }
  light(ctx, x + 122, y + 16, 16, 'rgba(88,214,230,0.28)');
  rect(ctx, '#6ff08a', x + 120, y + 26, 3, 3);
  // Hazard stripes at the corner.
  for (let i = 0; i < 3; i++) {
    rect(ctx, '#c8a24a', x + 104 + i * 5, y + 26, 3, 6);
    rect(ctx, '#2a2b38', x + 106 + i * 5, y + 26, 3, 6);
  }
}

// Comms station: dish, mast and a bank of solar cells. (Was the shelf.)
function drawComms(ctx: Ctx, x: number, y: number, seed: number) {
  light(ctx, x + 72, y + 34, 92, 'rgba(96,170,210,0.08)');
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 72, y + 36, 74, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Rock plinth.
  rect(ctx, '#120f17', x + 26, y + 28, 92, 10);
  rect(ctx, '#332a33', x + 28, y + 14, 88, 20);
  rect(ctx, '#5c4a44', x + 30, y + 14, 84, 4);
  rect(ctx, '#241e28', x + 32, y + 28, 80, 6);
  // Solar bank leaning into the light.
  ctx.save();
  ctx.translate(x + 34, y - 6);
  ctx.rotate(-0.16);
  rect(ctx, '#0c1a2a', -4, -8, 44, 30);
  for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) {
    rect(ctx, '#2f6da8', cx * 13, cy * 9, 12, 8);
    rect(ctx, '#4f9ad8', cx * 13, cy * 9, 12, 1);
  }
  rect(ctx, '#8fa3c8', -4, -8, 44, 2);
  rect(ctx, '#3d4152', -4, -8, 3, 30);
  ctx.restore();
  // Mast with dish and beacon.
  rect(ctx, '#2a2b38', x + 84, y - 46, 8, 62);
  rect(ctx, '#525466', x + 85, y - 46, 2, 62);
  for (let i = 0; i < 5; i++) rect(ctx, '#3c3d4c', x + 84, y - 36 + i * 12, 8, 2);
  ctx.save();
  ctx.translate(x + 94, y - 54);
  ctx.rotate(0.5);
  rect(ctx, '#8f97ae', 0, -9, 26, 5);
  rect(ctx, '#c3ccdb', 0, -12, 26, 5);
  rect(ctx, '#5a6076', 4, -4, 18, 3);
  rect(ctx, '#58d6e6', 22, -9, 3, 3);
  ctx.restore();
  ctx.save();
  ctx.translate(x + 70, y - 30);
  ctx.rotate(-0.35);
  rect(ctx, '#5a6076', 0, -8, 20, 4);
  rect(ctx, '#8f97ae', 0, -11, 20, 4);
  ctx.restore();
  rect(ctx, '#e8743f', x + 66, y - 24, 16, 3);
  // Cables down to the ground.
  for (let i = 0; i < 4; i++) rect(ctx, '#161119', x + 60 + i * 10, y - 12 + i * 6, 2, 24 - i * 3);
  const on = Math.floor(seed * 1.7 + 400) % 2;
  light(ctx, x + 88, y - 50, 26, on ? 'rgba(255,90,78,0.28)' : 'rgba(255,90,78,0.08)');
  rect(ctx, on ? '#ff5a4e' : '#5c2620', x + 86, y - 52, 4, 4);
  rect(ctx, '#6ff08a', x + 30, y + 8, 3, 3);
}

// A solar wing at the rim of the plateau. (Was the window.)
function drawSolarWing(ctx: Ctx, x: number, y: number, time: number) {
  light(ctx, x + 24, y + 26, 76, 'rgba(84,160,210,0.12)');
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 24, y + 40, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Anchor foot.
  rect(ctx, '#161119', x + 6, y + 30, 36, 10);
  rect(ctx, '#332a33', x + 8, y + 26, 32, 8);
  rect(ctx, '#5c4a44', x + 8, y + 26, 32, 2);
  // Panel, tilted towards the star.
  ctx.save();
  ctx.translate(x + 24, y + 8);
  ctx.rotate(-0.22);
  rect(ctx, '#0c1a2a', -20, -18, 41, 34);
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    rect(ctx, '#2f6da8', -18 + cx * 10, -16 + cy * 8, 9, 7);
    rect(ctx, '#5aa6e2', -18 + cx * 10, -16 + cy * 8, 9, 1);
  }
  rect(ctx, '#a8b4c6', -20, -18, 41, 2);
  rect(ctx, '#4a4f62', -20, -18, 2, 34);
  rect(ctx, '#4a4f62', 19, -18, 2, 34);
  ctx.restore();
  // Mast with a status beacon.
  rect(ctx, '#2a2b38', x + 34, y - 6, 4, 18);
  const on = Math.floor(time / 700) % 2;
  light(ctx, x + 36, y - 8, 18, on ? 'rgba(111,240,138,0.3)' : 'rgba(111,240,138,0.08)');
  rect(ctx, on ? '#6ff08a' : '#2e5c3c', x + 35, y - 9, 3, 3);
}

// Reactor pod: metal shell, glowing core and steam. (Was the plant.)
function drawReactor(ctx: Ctx, x: number, y: number, time: number) {
  const pulse = 0.68 + Math.sin(time / 780 + x * 0.02) * 0.26;
  light(ctx, x + 48, y + 44, 92, 'rgba(88,214,230,0.16)');
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 48, y + 52, 46, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Support arms.
  rect(ctx, '#161119', x + 4, y + 42, 88, 10);
  rect(ctx, '#332a33', x + 8, y + 38, 80, 8);
  rect(ctx, '#5c4a44', x + 8, y + 38, 80, 2);
  // Pod shell.
  rect(ctx, '#1a1620', x + 16, y + 8, 64, 32);
  rect(ctx, '#3c3d4c', x + 18, y + 2, 60, 34);
  rect(ctx, '#525466', x + 20, y, 56, 6);
  rect(ctx, '#2a2b38', x + 20, y + 28, 56, 6);
  for (let i = 0; i < 3; i++) rect(ctx, '#22232e', x + 22 + i * 18, y, 2, 32);
  // Glowing core window.
  rect(ctx, '#0d1a22', x + 34, y + 6, 28, 24);
  ctx.globalAlpha = pulse;
  rect(ctx, '#1f6070', x + 38, y + 10, 20, 16);
  rect(ctx, '#7fe6f6', x + 40, y + 12, 8, 12);
  rect(ctx, '#d4f6fc', x + 44, y + 14, 3, 8);
  ctx.globalAlpha = 1;
  // Coils and pipes.
  for (let i = 0; i < 3; i++) {
    rect(ctx, '#e8743f', x + 20 + i * 6, y - 6, 4, 8);
    rect(ctx, '#ffa860', x + 20 + i * 6, y - 6, 4, 1);
  }
  rect(ctx, '#3a2a2a', x + 62, y - 2, 20, 5);
  rect(ctx, '#54403a', x + 62, y - 2, 20, 2);
  rect(ctx, '#3a2a2a', x + 2, y + 24, 18, 5);
  rect(ctx, '#54403a', x + 2, y + 24, 18, 2);
  const on = Math.floor(time / 640 + x) % 2;
  light(ctx, x + 74, y + 6, 16, on ? 'rgba(255,90,78,0.3)' : 'rgba(255,90,78,0.08)');
  rect(ctx, on ? '#ff5a4e' : '#5c2620', x + 72, y + 4, 3, 3);
  // Steam venting off the pod.
  for (let i = 0; i < 3; i++) {
    const rise = (time / 90 + i * 46) % 70;
    ctx.globalAlpha = (1 - rise / 70) * 0.2;
    const g = ctx.createRadialGradient(x + 48, y - rise, 1, x + 48, y - rise, 16);
    g.addColorStop(0, 'rgba(200,226,236,0.9)');
    g.addColorStop(1, 'rgba(200,226,236,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x + 32, y - rise - 16, 32, 32);
  }
  ctx.globalAlpha = 1;
}

// The exit: a docking gate with a lit bay floor.
function drawPortal(ctx: Ctx, allOpened: boolean, time: number) {
  const cx = 14 * TILE_SIZE + 48;
  const cy = TILE_SIZE + 20;
  const pulse = 0.65 + Math.sin(time / 650) * 0.2;
  light(ctx, cx, cy, 190, allOpened ? 'rgba(101,235,170,0.3)' : 'rgba(88,214,230,0.16)');
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
  // Bay platform with hazard markings.
  rect(ctx, '#120f17', cx - 54, cy + 6, 108, 22);
  rect(ctx, '#2b2a36', cx - 50, cy + 2, 100, 22);
  rect(ctx, '#3c3d4c', cx - 46, cy + 2, 92, 3);
  rect(ctx, '#1a1a24', cx - 44, cy + 18, 88, 6);
  for (let i = 0; i < 6; i++) {
    rect(ctx, '#c8a24a', cx - 42 + i * 14, cy + 6, 6, 4);
    rect(ctx, '#2a2b38', cx - 36 + i * 14, cy + 6, 6, 4);
  }
  // Pylons with status lights.
  for (const side of [-1, 1]) {
    const px = cx + side * 58;
    rect(ctx, '#120f17', px - 6, cy - 34, 13, 46);
    rect(ctx, '#3c3d4c', px - 7, cy - 40, 13, 46);
    rect(ctx, '#525466', px - 7, cy - 42, 13, 4);
    rect(ctx, '#2a2b38', px - 5, cy - 30, 9, 6);
    rect(ctx, allOpened ? '#92dfac' : '#63c4d8', px - 3, cy - 28, 5, 2);
    light(ctx, px, cy - 26, 18, allOpened ? 'rgba(146,223,172,0.24)' : 'rgba(99,196,216,0.2)');
  }
  // Energy column and pad ring.
  const beamAlpha = allOpened ? 0.18 + Math.sin(time / 500) * 0.06 : 0.08;
  const beam = ctx.createLinearGradient(0, cy - 100, 0, cy + 16);
  beam.addColorStop(0, 'rgba(146,223,172,0)');
  beam.addColorStop(1, allOpened ? `rgba(146,223,172,${beamAlpha})` : `rgba(99,196,216,${beamAlpha})`);
  ctx.fillStyle = beam;
  ctx.fillRect(cx - 28, cy - 100, 56, 116);
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = allOpened ? '#b2efc2' : '#63c4d8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 12, 38, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  rect(ctx, allOpened ? '#b2efc2' : '#a2d8e2', cx - 20, cy + 10, 40, 2);
  rect(ctx, '#58d6e6', cx - 12, cy + 2, 24, 3);
  if (allOpened) {
    for (let i = 0; i < 8; i++) {
      const drift = (time / 9 + i * 41) % 130;
      ctx.globalAlpha = (1 - drift / 130) * 0.75;
      rect(ctx, '#c8f0d8', cx - 36 + i * 10, cy + 8 - drift, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

// Crashed surveillance satellites holding the mission data.
function drawSatellite(ctx: Ctx, chest: ChestData, next: boolean, time: number, preview: boolean, active: boolean) {
  const x = chest.col * TILE_SIZE + 24;
  const y = chest.row * TILE_SIZE + 24;
  const open = chest.opened;
  light(ctx, x, y + 13, 52, open ? 'rgba(160,140,120,0.08)' : 'rgba(96,190,220,0.12)');
  if (next || active) {
    light(ctx, x, y + 5, 86 + Math.sin(time / 550) * 7, 'rgba(72,221,174,0.24)');
    const pulse = (time / 1400) % 1;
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
  ctx.fillStyle = 'rgba(4,4,9,0.5)';
  ctx.beginPath(); ctx.ellipse(x, y + 15, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  const HI = open ? '#7f8794' : '#b8c2ce';
  const M = open ? '#5d656f' : '#7d8794';
  const DK = open ? '#414952' : '#525c68';
  const DK2 = '#242a32';
  const CELL = open ? '#24506e' : '#2f6da8';
  const CELL_HI = open ? '#3d7394' : '#5aa6e2';
  const GOLD = open ? '#7c6a44' : '#b99a5c';
  // Broken wing on the ground (left).
  rect(ctx, '#0d1016', -32, 17, 25, 3);
  rect(ctx, '#0c1a2a', -30, 6, 22, 12);
  rect(ctx, CELL, -28, 8, 8, 8);
  rect(ctx, CELL, -19, 8, 8, 8);
  rect(ctx, '#4a4f62', -30, 6, 22, 1);
  // Hull: foil-wrapped body with panel seams.
  rect(ctx, DK2, -15, -1, 32, 16);
  rect(ctx, M, -16, -4, 32, 16);
  rect(ctx, HI, -15, -5, 30, 3);
  rect(ctx, GOLD, -14, 8, 12, 4);
  rect(ctx, DK, 0, 8, 14, 4);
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
  rect(ctx, '#0d1016', 16, -1, 16, 3);
  rect(ctx, '#0c1a2a', 17, -15, 15, 16);
  for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
    rect(ctx, CELL, 18 + cx * 7, -13 + cy * 7, 6, 6);
    rect(ctx, CELL_HI, 18 + cx * 7, -13 + cy * 7, 6, 1);
  }
  rect(ctx, '#4a4f62', 17, -15, 15, 1);
  rect(ctx, DK, 14, -6, 6, 8);
  // Hatch glow and status lights.
  if (!open) {
    light(ctx, 0, -6, 18, 'rgba(255,180,94,0.22)');
    rect(ctx, '#ffb45e', -3, -8, 5, 3);
    const blink = Math.floor(time / 500) % 2;
    light(ctx, 12, -22, 14, blink ? 'rgba(255,90,78,0.3)' : 'rgba(255,90,78,0.1)');
    rect(ctx, blink ? '#ff5a4e' : '#6e2c26', 10, -24, 3, 3);
    light(ctx, -12, 2, 12, 'rgba(111,240,138,0.24)');
    rect(ctx, '#6ff08a', -13, 1, 2, 2);
  } else {
    rect(ctx, '#4a4f62', -3, -8, 5, 3);
    rect(ctx, '#2f5f5c', 10, -24, 3, 3);
    rect(ctx, '#2c4a38', -13, 1, 2, 2);
  }
  if (!preview) {
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = open ? '#7d9488' : next ? '#ccdfb7' : '#8b9a8f';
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

// Human guard in a light suit: open helmet, face visible, rifle at the ready.
// Purely visual — never touches the collision grid.
function drawGuard(ctx: Ctx, x: number, y: number, facing: number, walk: number, time: number, id: number) {
  ctx.fillStyle = 'rgba(3,3,8,0.34)';
  ctx.beginPath(); ctx.ellipse(x + 1, y + 1, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  const breathe = Math.sin(time / 900 + id * 1.9) * 0.6;
  const bob = walk > 0 ? -Math.abs(Math.sin(walk * Math.PI * 2)) * 1.8 : breathe;
  light(ctx, x + facing * 16, y - 26, 24, 'rgba(255,206,150,0.06)');
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + bob));
  ctx.scale(facing, 1);
  const step = walk > 0 ? Math.round(Math.sin(walk * Math.PI * 2) * 2) : 0;
  // Legs: slim, clearly separated, with boots and knee pads.
  rect(ctx, '#3f4a56', -6 - step, -18, 4, 13);
  rect(ctx, '#6d7a88', -5 - step, -18, 2, 13);
  rect(ctx, '#1c222a', -7 - step, -5, 6, 5);
  rect(ctx, '#2b333c', -6 - step, -5, 4, 1);
  rect(ctx, '#46525f', 2 + step, -19, 4, 14);
  rect(ctx, '#8794a2', 2 + step, -19, 2, 14);
  rect(ctx, '#232b34', 2 + step, -5, 5, 5);
  rect(ctx, '#38424c', 2 + step, -5, 4, 1);
  rect(ctx, '#525f6d', -6 - step, -11, 4, 2);
  rect(ctx, '#525f6d', 2 + step, -12, 4, 2);
  // Utility belt with pouches.
  rect(ctx, '#2b333c', -7, -22, 14, 4);
  rect(ctx, '#c8a24a', -2, -22, 3, 4);
  rect(ctx, '#3f4a56', -8, -21, 2, 3);
  rect(ctx, '#3f4a56', 6, -21, 2, 3);
  // Compact backpack.
  rect(ctx, '#39434c', -12, -38, 6, 16);
  rect(ctx, '#55616c', -12, -38, 6, 2);
  rect(ctx, '#e8743f', -11, -26, 4, 2);
  // Torso: light suit with a darker chest rig.
  rect(ctx, '#aab6c2', -8, -38, 15, 17);
  rect(ctx, '#dbe4ec', -8, -38, 4, 17);
  rect(ctx, '#8794a2', 5, -38, 2, 17);
  rect(ctx, '#46525f', -5, -35, 10, 9);
  rect(ctx, '#2b333c', -3, -34, 6, 5);
  rect(ctx, '#6ff08a', -2, -33, 2, 2);
  rect(ctx, '#e8743f', -5, -30, 10, 1);
  rect(ctx, '#e8743f', 6, -38, 2, 3);
  // Shoulders and arms holding the carbine.
  rect(ctx, '#c3cfdb', -10, -38, 3, 4);
  rect(ctx, '#c3cfdb', 8, -38, 3, 4);
  rect(ctx, '#aab6c2', -10, -35, 4, 8);
  rect(ctx, '#dbe4ec', -10, -35, 2, 8);
  rect(ctx, '#8794a2', -8, -29, 6, 5);
  rect(ctx, '#aab6c2', 8, -35, 4, 8);
  rect(ctx, '#8794a2', 5, -29, 6, 4);
  // Carbine at low ready.
  rect(ctx, '#20262c', -12, -28, 5, 5);
  rect(ctx, '#39434c', -12, -28, 5, 1);
  rect(ctx, '#10161c', -8, -29, 17, 6);
  rect(ctx, '#2c3742', -8, -29, 17, 1);
  rect(ctx, '#39434c', -8, -26, 17, 1);
  rect(ctx, '#0e1318', 9, -28, 7, 3);
  rect(ctx, '#3c4854', 9, -28, 7, 1);
  rect(ctx, '#202b34', 16, -28, 3, 4);
  rect(ctx, '#1c232a', -2, -24, 4, 6);
  rect(ctx, '#39434c', -2, -24, 4, 1);
  rect(ctx, '#2a323b', 4, -23, 3, 4);
  rect(ctx, '#465160', 0, -31, 6, 3);
  rect(ctx, '#7c8ea2', 0, -31, 6, 1);
  rect(ctx, '#5fb8d0', 4, -30, 1, 1);
  // Bare gloved hands on grip and fore-end.
  rect(ctx, '#e8743f', -6, -26, 3, 4);
  rect(ctx, '#c25b2c', -6, -23, 3, 1);
  rect(ctx, '#e8743f', 5, -27, 3, 4);
  rect(ctx, '#c25b2c', 5, -24, 3, 1);
  // Neck and head: the helmet is open, so the face reads.
  rect(ctx, '#8f7a6c', -3, -41, 7, 4);
  const look = Math.sin(time / 2100 + id * 2.3) > 0.55 ? 1 : 0;
  rect(ctx, '#c98f6a', -4, -52, 10, 12);
  rect(ctx, '#e0ae86', -3, -51, 6, 11);
  rect(ctx, '#eabf9a', -3, -51, 4, 9);
  rect(ctx, '#b07a58', 4, -49, 2, 8);
  rect(ctx, '#2b1e1c', -5, -53, 11, 4);
  rect(ctx, '#241916', -5, -50, 3, 5);
  rect(ctx, '#241916', 4, -51, 3, 6);
  rect(ctx, '#1d1512', -3, -50, 2, 2);
  if (look) rect(ctx, '#1d1512', 2, -46, 1, 2);
  else rect(ctx, '#1d1512', 1, -46, 1, 2);
  rect(ctx, '#a87454', -1, -44, 3, 1);
  rect(ctx, '#2b1e1c', -3, -48, 3, 1);
  rect(ctx, '#8f7a6c', 5, -47, 2, 3);
  // Open helmet shell: side panels and a rim over the crown.
  rect(ctx, '#59656f', -7, -50, 2, 9);
  rect(ctx, '#7f8b96', -7, -50, 1, 9);
  rect(ctx, '#59656f', 5, -50, 2, 9);
  rect(ctx, '#7f8b96', 6, -50, 1, 9);
  rect(ctx, '#46525f', -6, -54, 12, 2);
  rect(ctx, '#6b7883', -5, -55, 10, 2);
  rect(ctx, '#e8743f', -5, -55, 10, 1);
  // Headset mic.
  rect(ctx, '#2b333c', -7, -47, 2, 2);
  rect(ctx, '#2b333c', -5, -44, 3, 1);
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
  if (tile === 5 && (row[c - 1] === 5 || (r > 0 && MAP_TILES[r - 1][c] === 5))) return [];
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
          g.addColorStop(0, 'rgba(152,124,182,0.06)');
          g.addColorStop(1, 'rgba(152,124,182,0)');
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
            if (item.tile === 2) drawModule(ctx, x, y, time, item.r * 31 + item.c);
            if (item.tile === 3) drawComms(ctx, x, y, item.r);
            if (item.tile === 4) drawSolarWing(ctx, x, y, time);
            if (item.tile === 5) drawReactor(ctx, x, y, time);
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
          g.addColorStop(0, `rgba(206,182,198,${alpha.toFixed(3)})`);
          g.addColorStop(1, 'rgba(206,182,198,0)');
          ctx.fillStyle = g;
          ctx.fillRect(wx - 34, wy - 34, 68, 68);
        }
        // Dust motes drifting over the surface, catching the planet light.
        for (let i = 0; i < 14; i++) {
          const wx = (hash(i, 81) % 1200) + Math.sin(time / 7000 + i * 1.3) * 42 + 120;
          const wy = (hash(i, 83) % 1200) + Math.cos(time / 8200 + i * 1.1) * 32 + 120;
          ctx.globalAlpha = 0.2 + 0.12 * Math.sin(time / 900 + i * 2);
          rect(ctx, i % 3 ? '#d8b48c' : '#c9d6e6', wx, wy, 2, 2);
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
      halo.addColorStop(0, 'rgba(120,96,186,0.09)');
      halo.addColorStop(1, 'rgba(120,96,186,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      const vignette = ctx.createRadialGradient(width * 0.55, height * 0.5, height * 0.1, width * 0.5, height * 0.5, Math.max(width, height) * 0.77);
      vignette.addColorStop(0, 'transparent');
      vignette.addColorStop(1, 'rgba(5,3,12,0.6)');
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 20; i++) {
        const x = (hash(i, 3) % Math.max(1, width) + Math.sin(time / 5000 + i) * 13);
        const y = (hash(i, 5) % Math.max(1, height) - time * 0.005 * (1 + i % 3) + height * 10) % height;
        ctx.globalAlpha = 0.08 + Math.sin(time / 1200 + i) * 0.06;
        rect(ctx, '#b9a8c9', x, y, 2, 2);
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