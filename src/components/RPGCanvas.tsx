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

function makeFloor() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;
      const seed = hash(c, r);
      rect(ctx, ['#12262c', '#13282d', '#14292e', '#12252b'][seed % 4], x, y, 48, 48);
      rect(ctx, '#0b1b22', x, y, 48, 1);
      rect(ctx, '#0b1b22', x, y, 1, 48);
      rect(ctx, '#1b3236', x + 1, y + 1, 46, 1);
      rect(ctx, '#182e33', x + 1, y + 1, 1, 46);
      rect(ctx, '#233a3d', x + 4, y + 4, 2, 2);
      rect(ctx, '#091c22', x + 42, y + 42, 2, 2);
      if (seed % 7 === 0) {
        rect(ctx, '#1b3035', x + 12, y + 16, 17, 1);
        rect(ctx, '#102128', x + 20, y + 28, 16, 1);
      }
      if (c === 12 || c === 17) {
        rect(ctx, '#213a3c', x + 22, y, 4, 48);
        rect(ctx, '#0a1c23', x + 23, y, 2, 48);
        if (r % 3 === 0) rect(ctx, '#476257', x + 22, y + 22, 4, 5);
      }
      if (r === 12 || r === 21) {
        rect(ctx, '#203638', x, y + 22, 48, 4);
        rect(ctx, '#0a1c23', x, y + 23, 48, 2);
      }
      if (MAP_TILES[r][c] === 1) {
        rect(ctx, '#060f16', x, y, 48, 48);
        rect(ctx, '#263b3e', x + 2, y + 2, 44, 36);
        rect(ctx, '#1b3035', x + 4, y + 5, 40, 30);
        rect(ctx, '#314749', x + 4, y + 4, 40, 3);
        rect(ctx, '#0c1c23', x + 2, y + 38, 44, 8);
        rect(ctx, '#102127', x + 23, y + 7, 2, 28);
        rect(ctx, '#4b6258', x + 6, y + 11, 2, 2);
        rect(ctx, '#4b6258', x + 39, y + 29, 2, 2);
        if (c % 4 === 0 || r % 5 === 0) rect(ctx, '#66b8a2', x + 8, y + 39, 29, 2);
      }
    }
  }
  return canvas;
}

function drawDesk(ctx: Ctx, x: number, y: number, time: number) {
  light(ctx, x + 72, y + 5, 155, 'rgba(49,183,160,0.14)');
  rect(ctx, '#07141a', x + 5, y + 21, 140, 32);
  rect(ctx, '#172d31', x + 10, y + 26, 9, 23);
  rect(ctx, '#172d31', x + 125, y + 26, 9, 23);
  rect(ctx, '#263b3a', x, y + 8, 144, 29);
  rect(ctx, '#596454', x, y + 7, 144, 3);
  rect(ctx, '#3c5148', x + 2, y + 11, 140, 20);
  rect(ctx, '#1b3031', x, y + 33, 144, 5);
  rect(ctx, '#71806a', x + 3, y + 11, 138, 1);
  for (let i = 0; i < 3; i++) {
    const mx = x + i * 48 + 7;
    rect(ctx, '#08151b', mx + 1, y - 22, 34, 32);
    rect(ctx, '#536660', mx + 2, y - 22, 32, 2);
    rect(ctx, '#203e42', mx + 4, y - 19, 28, 23);
    rect(ctx, '#23625f', mx + 6, y - 17, 24, 18);
    rect(ctx, '#3e9c85', mx + 7, y - 16, 22, 1);
    for (let line = 0; line < 5; line++) {
      const width = 5 + ((line * 7 + i * 3) % 14);
      rect(ctx, line === 0 ? '#95c59a' : '#4c9b7f', mx + 9, y - 12 + line * 3, width, 1);
    }
    rect(ctx, '#6bafa0', mx + 8 + (Math.floor(time / 700) % 3) * 5, y + 1, 3, 1);
    rect(ctx, '#11252b', mx + 15, y + 10, 8, 5);
    rect(ctx, '#203438', mx + 11, y + 14, 17, 3);
    rect(ctx, '#152a2d', mx + 3, y + 21, 29, 8);
    for (let key = 0; key < 6; key++) rect(ctx, '#4f6960', mx + 5 + key * 4, y + 23, 2, 2);
    rect(ctx, '#526d5e', mx + 36, y + 21, 4, 7);
  }
}

function drawShelf(ctx: Ctx, x: number, y: number, seed: number) {
  const colors = ['#76846a', '#8d7352', '#365e59', '#a18a5f', '#58766e', '#54646a', '#846450'];
  rect(ctx, '#07151a', x + 4, y - 13, 143, 65);
  rect(ctx, '#1c3034', x, y - 19, 144, 63);
  rect(ctx, '#4a5c51', x, y - 20, 144, 5);
  for (let tier = 0; tier < 2; tier++) {
    const by = y + tier * 27;
    for (let i = 0; i < 19; i++) {
      const h = 15 + ((i * 13 + seed) % 9);
      rect(ctx, colors[(i + seed) % colors.length], x + 6 + i * 7, by + 7 - h, 5, h);
      rect(ctx, '#263b36', x + 7 + i * 7, by + 2, 3, 1);
      if (i % 3 === 0) rect(ctx, '#b4a479', x + 7 + i * 7, by + 5 - h, 3, 1);
    }
    rect(ctx, '#546253', x + 3, by + 8, 138, 4);
    rect(ctx, '#111f25', x + 3, by + 12, 138, 3);
  }
  rect(ctx, '#536252', x, y - 15, 4, 59);
  rect(ctx, '#536252', x + 140, y - 15, 4, 59);
  rect(ctx, '#14262c', x + 7, y + 44, 5, 5);
  rect(ctx, '#14262c', x + 132, y + 44, 5, 5);
}

function drawPlant(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = '#081a1d';
  ctx.beginPath(); ctx.ellipse(x + 24, y + 34, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  rect(ctx, '#61584a', x + 13, y + 16, 23, 19);
  rect(ctx, '#8f7d5d', x + 10, y + 13, 29, 6);
  rect(ctx, '#2b3c32', x + 14, y + 13, 21, 3);
  rect(ctx, '#6e7853', x + 23, y - 13, 3, 28);
  rect(ctx, '#2e6350', x + 9, y - 7, 16, 7);
  rect(ctx, '#4b8062', x + 12, y - 11, 10, 6);
  rect(ctx, '#497655', x + 26, y - 18, 12, 9);
  rect(ctx, '#6a9367', x + 28, y - 21, 7, 5);
  rect(ctx, '#35694c', x + 15, y + 2, 10, 8);
  rect(ctx, '#669065', x + 27, y - 4, 13, 8);
  rect(ctx, '#2d5845', x + 30, y + 3, 8, 4);
}

function drawWindow(ctx: Ctx, x: number, y: number, time: number) {
  light(ctx, x + 24, y + 40, 100, 'rgba(63,132,167,0.12)');
  rect(ctx, '#08121c', x + 2, y - 18, 44, 66);
  rect(ctx, '#456367', x + 4, y - 16, 40, 61);
  rect(ctx, '#122a3a', x + 7, y - 13, 34, 54);
  rect(ctx, '#24515c', x + 9, y - 10, 30, 46);
  rect(ctx, '#3c6d70', x + 10, y - 9, 2, 44);
  rect(ctx, '#62857c', x + 23, y - 13, 3, 54);
  rect(ctx, '#62857c', x + 7, y + 12, 34, 3);
  rect(ctx, '#779786', x + 1, y + 42, 46, 4);
  for (let j = 0; j < 3; j++) {
    rect(ctx, '#528b8d', x + 11 + j * 10, y + ((time / 65 + j * 17) % 44) - 9, 1, 5);
  }
}

function drawPortal(ctx: Ctx, allOpened: boolean, time: number) {
  const x = 14 * TILE_SIZE;
  const y = TILE_SIZE;
  const pulse = 0.65 + Math.sin(time / 650) * 0.2;
  light(ctx, x + 48, y + 26, 165, allOpened ? 'rgba(101,235,170,0.22)' : 'rgba(55,145,151,0.1)');
  rect(ctx, '#06141c', x + 8, y - 29, 80, 74);
  rect(ctx, '#3b5758', x + 4, y - 24, 8, 71);
  rect(ctx, '#3b5758', x + 84, y - 24, 8, 71);
  rect(ctx, '#526f68', x + 12, y - 31, 72, 8);
  rect(ctx, '#162e34', x + 15, y - 20, 66, 61);
  ctx.globalAlpha = pulse;
  rect(ctx, allOpened ? '#92dfac' : '#4f8d89', x + 15, y - 20, 3, 62);
  rect(ctx, allOpened ? '#92dfac' : '#4f8d89', x + 78, y - 20, 3, 62);
  rect(ctx, allOpened ? '#92dfac' : '#4f8d89', x + 18, y - 20, 60, 3);
  for (let i = 0; i < 7; i++) {
    rect(ctx, allOpened ? '#366953' : '#1d4144', x + 22, y - 14 + i * 7, 52, 2);
  }
  ctx.globalAlpha = 1;
  rect(ctx, '#283f3f', x, y + 43, 96, 7);
  rect(ctx, allOpened ? '#96d5a4' : '#8b8862', x + 30, y + 45, 36, 2);
}

function drawChest(ctx: Ctx, chest: ChestData, next: boolean, time: number, preview: boolean, active: boolean) {
  const x = chest.col * TILE_SIZE + 24;
  const y = chest.row * TILE_SIZE + 24;
  if (next || active) {
    light(ctx, x, y + 5, 83 + Math.sin(time / 550) * 7, 'rgba(72,221,174,0.17)');
    if (!preview) {
      ctx.strokeStyle = 'rgba(116,209,170,0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 23, y - 23, 46, 46);
      for (let i = 0; i < 4; i++) {
        const drift = (time / 70 + i * 19) % 55;
        ctx.globalAlpha = (1 - drift / 55) * 0.7;
        rect(ctx, '#b7e2a9', x - 20 + i * 13, y - drift, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.translate(x, y);
  rect(ctx, '#071419', -19, 16, 40, 6);
  rect(ctx, chest.opened ? '#3e4e43' : '#9b784a', -18, -6, 36, 25);
  rect(ctx, chest.opened ? '#5f7157' : '#c19b5b', -18, -7, 36, 3);
  rect(ctx, chest.opened ? '#293c36' : '#765333', -16, 5, 32, 2);
  rect(ctx, '#1e2b28', -18, 17, 36, 4);
  rect(ctx, chest.opened ? '#6f7d5d' : '#ccb578', -12, -7, 4, 26);
  rect(ctx, chest.opened ? '#6f7d5d' : '#ccb578', 8, -7, 4, 26);
  if (chest.opened) {
    rect(ctx, '#758164', -18, -23, 36, 12);
    rect(ctx, '#243831', -15, -20, 30, 6);
    rect(ctx, '#091e22', -15, -6, 30, 8);
    rect(ctx, '#5a9e7a', -11, -4, 22, 2);
  } else {
    rect(ctx, '#9e7e4c', -18, -15, 36, 10);
    rect(ctx, '#d0b477', -15, -18, 30, 4);
    rect(ctx, '#d0b477', -12, -15, 4, 10);
    rect(ctx, '#d0b477', 8, -15, 4, 10);
    rect(ctx, '#263e35', -5, -7, 10, 13);
    rect(ctx, next ? '#bcf0b5' : '#95ac8b', -3, -5, 6, 7);
    rect(ctx, '#45654e', -1, -3, 2, 4);
  }
  if (!preview) {
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = chest.opened ? '#729484' : next ? '#ccdfb7' : '#84988b';
    ctx.fillText(String(chest.id + 1).padStart(2, '0'), 0, -30);
    if (next) {
      const dy = Math.round(Math.sin(time / 260) * 3);
      rect(ctx, '#b8e3ab', -7, -53 + dy, 14, 3);
      rect(ctx, '#b8e3ab', -5, -50 + dy, 10, 3);
      rect(ctx, '#b8e3ab', -3, -47 + dy, 6, 3);
      rect(ctx, '#b8e3ab', -1, -44 + dy, 2, 3);
    }
  }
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
// Stylish agent in a charcoal suit and burgundy tie, sunglasses and medium
// light-brown hair with spring follow-through. Every view shows a real gait:
// legs stride in profile, alternate foot-lifts face forward and to the back,
// and the arms pump against the legs, trailing half a beat behind. Shading is
// 16-bit style: upper-left key light, occlusion under overlaps, no flat fills.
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
  const hairTop = Math.round(motion.hair * 0.25);
  const hairMid = Math.round(motion.hair * 0.6);
  const hairTip = Math.round(motion.hair);
  const hairWhip = Math.round(motion.hair * 1.3);

  // Palette: light chestnut hair, charcoal suit, white shirt, burgundy tie,
  // dark leather shoes and slim black sunglasses.
  const HAIR = '#8a5c34';
  const HAIR_DEEP = '#5e3c22';
  const HAIR_MID = '#a9754a';
  const HAIR_SHEEN = '#c99a6a';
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

  // Front nape: a dark underlayer sits behind the swaying strands so the
  // motion never opens a hole down to the background.
  if (!side && !back) {
    rect(ctx, HAIR_DEEP, -9, -21, 18, 4);
    rect(ctx, HAIR, -5 + hairTip, -21, 10, 4);
    rect(ctx, HAIR_MID, -2 + hairWhip, -20, 3, 2);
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
    // Medium hair: rounded crown, full mass to the nape, tapered swaying tips
    // over a dark underlayer.
    rect(ctx, HAIR_DEEP, -5 + hairTop, -35, 10, 1);
    rect(ctx, HAIR, -6 + hairTop, -34, 12, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 16, 4);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -34, 5, 1);
    rect(ctx, HAIR_SHEEN, -5 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_DEEP, -9, -21, 18, 3);
    rect(ctx, HAIR, -9 + hairMid, -28, 18, 6);
    rect(ctx, HAIR_MID, -5 + hairMid, -27, 1, 4);
    rect(ctx, HAIR_MID, 3 + hairMid, -26, 1, 4);
    rect(ctx, HAIR_SHEEN, -2 + hairMid, -26, 1, 4);
    rect(ctx, HAIR_DEEP, -9 + hairMid, -28, 1, 6);
    rect(ctx, HAIR_DEEP, 8 + hairMid, -28, 1, 6);
    rect(ctx, HAIR, -8 + hairTip, -23, 16, 5);
    rect(ctx, HAIR, -6 + hairTip, -21, 5, 4);
    rect(ctx, HAIR, -1 + hairWhip, -21, 5, 4);
    rect(ctx, HAIR, 3 + hairTip, -21, 5, 3);
    rect(ctx, HAIR_DEEP, -1 + hairTip, -21, 1, 3);
    rect(ctx, HAIR_DEEP, 3 + hairWhip, -21, 1, 3);
    rect(ctx, HAIR_MID, -4 + hairTip, -20, 1, 2);
    rect(ctx, HAIR_MID, 1 + hairWhip, -20, 1, 2);
  }

  if (!side && !back) {
    // Face: rounded skull, tapered jaw and a defined chin under the glasses.
    rect(ctx, SKIN_SHAD, -7, -28, 14, 9);
    rect(ctx, SKIN_SHAD, -6, -19, 12, 2);
    rect(ctx, SKIN_SHAD, -4, -17, 8, 1);
    rect(ctx, SKIN, -6, -27, 12, 8);
    rect(ctx, SKIN, -5, -19, 10, 2);
    rect(ctx, SKIN, -3, -17, 6, 1);
    rect(ctx, SKIN_LIGHT, -4, -26, 6, 3);
    rect(ctx, SKIN_LIGHT, -1, -19, 2, 2);
    rect(ctx, SKIN_AO, -6, -26, 12, 1);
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
    // Rounded crown in three steps, thin curved sheen streaks.
    rect(ctx, HAIR_DEEP, -5 + hairTop, -35, 10, 1);
    rect(ctx, HAIR, -6 + hairTop, -34, 12, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 16, 4);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -34, 5, 1);
    rect(ctx, HAIR_SHEEN, -5 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_SHEEN, -1 + hairTop, -32, 3, 1);
    rect(ctx, HAIR_MID, 3 + hairTop, -33, 3, 2);
    rect(ctx, HAIR_MID, -7 + hairTop, -31, 1, 3);
    // Fringe with a side part at x = 2; the left sweep dips one pixel lower.
    rect(ctx, HAIR, -8 + hairTop, -28, 16, 2);
    rect(ctx, HAIR, -8 + hairTop, -26, 10, 1);
    rect(ctx, HAIR_DEEP, 4 + hairTop, -27, 4, 1);
    rect(ctx, HAIR_MID, -6 + hairTop, -27, 4, 1);
    // Short sides over the ears and sideburns down the jaw — medium length.
    rect(ctx, HAIR_DEEP, -8, -23, 2, 6);
    rect(ctx, HAIR_DEEP, 6, -23, 2, 6);
    rect(ctx, HAIR, -9 + hairMid, -28, 3, 9);
    rect(ctx, HAIR_MID, -8 + hairMid, -27, 1, 3);
    rect(ctx, HAIR, -8 + hairTip, -23, 2, 6);
    rect(ctx, HAIR, 6 + hairMid, -28, 3, 9);
    rect(ctx, HAIR_MID, 7 + hairMid, -26, 1, 3);
    rect(ctx, HAIR, 6 + hairTip, -23, 2, 6);
    rect(ctx, HAIR_DEEP, -8 + hairTip, -19, 2, 1);
    rect(ctx, HAIR_DEEP, 6 + hairTip, -19, 2, 1);
  }

  if (side) {
    // Profile: tapered jaw, nose forward, sunglasses wrapping the face edge.
    rect(ctx, SKIN_SHAD, -4, -28, 11, 9);
    rect(ctx, SKIN_SHAD, -3, -19, 10, 2);
    rect(ctx, SKIN_SHAD, 0, -17, 7, 1);
    rect(ctx, SKIN, -3, -27, 9, 8);
    rect(ctx, SKIN, -2, -19, 8, 2);
    rect(ctx, SKIN, 1, -17, 5, 1);
    rect(ctx, SKIN_LIGHT, 0, -26, 5, 3);
    rect(ctx, SKIN_AO, -3, -26, 9, 1);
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
    // Rounded crown shifted forward, thin sheen following the curve.
    rect(ctx, HAIR_DEEP, -3 + hairTop, -35, 9, 1);
    rect(ctx, HAIR, -5 + hairTop, -34, 13, 2);
    rect(ctx, HAIR, -8 + hairTop, -32, 15, 5);
    rect(ctx, HAIR_SHEEN, -1 + hairTop, -34, 4, 1);
    rect(ctx, HAIR_SHEEN, -3 + hairTop, -33, 2, 1);
    rect(ctx, HAIR_MID, 3 + hairTop, -33, 3, 2);
    rect(ctx, HAIR_MID, -6 + hairTop, -31, 1, 3);
    // Fringe sweeps toward the face; the sideburn stays beside the ear.
    rect(ctx, HAIR, -2 + hairTop, -28, 9, 2);
    rect(ctx, HAIR, -4 + hairTop, -27, 5, 1);
    rect(ctx, HAIR_DEEP, 3 + hairTop, -27, 4, 1);
    rect(ctx, HAIR_DEEP, -1, -24, 3, 5);
    rect(ctx, HAIR, -1 + hairMid, -28, 3, 5);
    rect(ctx, HAIR_DEEP, 1 + hairMid, -27, 1, 3);
    // Mass over the back of the head tapering into the nape, over a dark
    // underlayer so the follow-through never reveals the background.
    rect(ctx, HAIR_DEEP, -10, -20, 8, 3);
    rect(ctx, HAIR, -10 + hairMid, -28, 8, 7);
    rect(ctx, HAIR_MID, -8 + hairMid, -26, 1, 4);
    rect(ctx, HAIR_SHEEN, -7 + hairMid, -25, 1, 2);
    rect(ctx, HAIR, -9 + hairTip, -22, 6, 4);
    rect(ctx, HAIR, -8 + hairWhip, -19, 4, 3);
    rect(ctx, HAIR_DEEP, -10 + hairTip, -22, 1, 4);
    rect(ctx, HAIR_DEEP, -5 + hairWhip, -19, 1, 3);
    rect(ctx, HAIR_MID, -7 + hairTip, -20, 1, 2);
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
    const floor = makeFloor();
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
      dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      const zoom = preview ? (width < 700 ? 1.65 : Math.min(3.1, width / 480)) : width < 640 ? 1.2 : 1.4;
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
      const cx = viewW >= WORLD_WIDTH ? WORLD_WIDTH / 2 : clamp(position.x, viewW / 2 - 20, WORLD_WIDTH - viewW / 2 + 20);
      const cy = viewH >= WORLD_HEIGHT ? WORLD_HEIGHT / 2 : clamp(position.y, viewH / 2 - 50, WORLD_HEIGHT - viewH / 2 + 18);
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
      rect(ctx, '#060e16', 0, 0, width, height);
      ctx.save();
      ctx.translate(Math.round(offsetX), Math.round(offsetY));
      ctx.scale(zoom, zoom);
      ctx.drawImage(originalBackground || floor, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      const firstClosed = current.chests.find(c => !c.opened)?.id;
      const allOpened = firstClosed === undefined;
      drawPortal(ctx, allOpened, time);

      const layers: { depth: number; draw: () => void }[] = [];
      if (!originalBackground) {
        for (const item of furniture) {
          const x = item.c * TILE_SIZE;
          const y = item.r * TILE_SIZE;
          if (x * zoom + offsetX < -220 || x * zoom + offsetX > width + 100 || y * zoom + offsetY < -150 || y * zoom + offsetY > height + 100) continue;
          layers.push({ depth: item.depth, draw: () => {
            if (item.tile === 2) drawDesk(ctx, x, y, time);
            if (item.tile === 3) drawShelf(ctx, x, y, item.r);
            if (item.tile === 4) drawWindow(ctx, x, y, time);
            if (item.tile === 5) drawPlant(ctx, x, y);
          } });
        }
      }
      for (const chest of current.chests) {
        layers.push({ depth: chest.row * TILE_SIZE + 43, draw: () => drawChest(ctx, chest, chest.id === firstClosed, time, preview, chest.id === current.openChestId) });
      }
      layers.push({ depth: position.y + 19, draw: () => {
        ctx.save();
        // World coordinates are applied once; drawPlayer never receives col/row.
        ctx.translate(Math.round(position.x), Math.round(position.y));
        drawPlayer(ctx, current.player.dir, walkPhase, walkAmount, time, motion);
        ctx.restore();
      } });
      layers.sort((a, b) => a.depth - b.depth).forEach(layer => layer.draw());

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

      const vignette = ctx.createRadialGradient(width * 0.55, height * 0.5, height * 0.1, width * 0.5, height * 0.5, Math.max(width, height) * 0.77);
      vignette.addColorStop(0, 'transparent');
      vignette.addColorStop(1, 'rgba(2,9,16,0.72)');
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 20; i++) {
        const x = (hash(i, 3) % Math.max(1, width) + Math.sin(time / 5000 + i) * 13);
        const y = (hash(i, 5) % Math.max(1, height) - time * 0.005 * (1 + i % 3) + height * 10) % height;
        ctx.globalAlpha = 0.1 + Math.sin(time / 1200 + i) * 0.08;
        rect(ctx, '#b9dac5', x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      const screenX = position.x * zoom + offsetX;
      const screenY = position.y * zoom + offsetY;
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