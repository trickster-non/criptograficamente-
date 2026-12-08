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

// All sprite coordinates are local. Its world position is applied only by the caller.
function drawPlayer(ctx: Ctx, dir: Direction, phase: number, walk: number, time: number) {
  const side = dir === 'left' || dir === 'right';
  const back = dir === 'up';
  const swing = Math.round(Math.sin(phase) * 3 * walk);
  const leftLift = Math.round(Math.max(0, Math.sin(phase)) * 2 * walk);
  const rightLift = Math.round(Math.max(0, -Math.sin(phase)) * 2 * walk);
  const sway = Math.round(Math.sin(phase) * walk);
  const breath = walk < 0.15 && Math.sin(time / 650) > 0.5 ? -1 : 0;
  const bodyBob = Math.round(-Math.abs(Math.sin(phase)) * walk) + breath;

  ctx.save();
  if (dir === 'left') ctx.scale(-1, 1);

  // Boots remain at the same ground line when planted; their stride is driven
  // by distance travelled, rather than a timer unrelated to movement.
  const leg = (x: number, offset: number, lift: number, far: boolean) => {
    const dx = side ? offset : Math.round(offset / 3);
    const px = x + dx;
    // Tapered trousers, turned cuff and a stepped leather boot silhouette.
    rect(ctx, '#102329', px, 6, 7, 9 - lift);
    rect(ctx, far ? '#30474b' : '#496561', px + 1, 7, 5, 7 - lift);
    rect(ctx, far ? '#405653' : '#718477', px + 1, 8, 2, 4 - lift);
    rect(ctx, '#283d3c', px + 4, 10, 1, 3 - lift);
    rect(ctx, '#768070', px + 1, 12 - lift, 4, 1);
    rect(ctx, '#162a29', px, 14 - lift, 7, 3);
    rect(ctx, '#172422', px - (side ? 0 : 1), 16 - lift, side ? 9 : 8, 3);
    rect(ctx, '#4e5240', px + 1, 14 - lift, 5, 3);
    rect(ctx, '#796e50', px + 1, 15 - lift, side ? 7 : 5, 2);
    rect(ctx, '#b09a6b', px + 2, 15 - lift, 3, 1);
    rect(ctx, '#24312b', px - (side ? 0 : 1), 18 - lift, side ? 9 : 8, 1);
  };
  if (side) {
    leg(-4, -swing, rightLift, true);
    leg(-3, swing, leftLift, false);
  } else {
    leg(-8, swing, leftLift, false);
    leg(1, -swing, rightLift, true);
  }

  ctx.save();
  ctx.translate(sway, bodyBob);

  // A layered leather-and-canvas backpack, behind the silhouette in profile.
  const pack = (x: number, y: number, narrow: boolean) => {
    const w = narrow ? 8 : 16;
    // Stepped outline and offset planes suggest a rounded canvas pack.
    rect(ctx, '#172a28', x + 2, y - 2, w - 4, 2);
    rect(ctx, '#172a28', x + 1, y, w - 2, 1);
    rect(ctx, '#172a28', x, y + 1, w, 14);
    rect(ctx, '#172a28', x + 1, y + 15, w - 2, 2);
    rect(ctx, '#625d45', x + 1, y + 2, w - 2, 13);
    rect(ctx, '#8d7954', x + 2, y + 1, w - 4, 14);
    rect(ctx, '#b49b6b', x + 2, y + 2, w - 5, 9);
    rect(ctx, '#d0b884', x + 3, y + 2, w - 6, 2);
    rect(ctx, '#746448', x + w - 3, y + 4, 1, 9);
    rect(ctx, '#6b5d42', x + 1, y + 5, w - 2, 2);
    rect(ctx, '#a68f63', x + 2, y + 5, w - 4, 1);
    rect(ctx, '#e0c994', x + Math.floor(w / 2) - 1, y + 5, 2, 3);
    rect(ctx, '#514c39', x + 2, y + 10, w - 4, 5);
    rect(ctx, '#99835b', x + 3, y + 10, w - 6, 3);
    rect(ctx, '#c3a978', x + 3, y + 10, w - 6, 1);
    rect(ctx, '#d0bb8d', x + 2, y - 2, w - 4, 2);
    rect(ctx, '#766849', x + 3, y - 2, 1, 2);
    rect(ctx, '#766849', x + w - 4, y - 2, 1, 2);
  };
  if (side) pack(-13 - Math.round(sway / 2), -12, true);

  // Tunic, scarf and belt: dark outline, midtone and lit pixel edges.
  rect(ctx, '#102b2e', -7, -14, 14, 1);
  rect(ctx, '#102b2e', -9, -13, 18, 18);
  rect(ctx, '#102b2e', -8, 5, 16, 4);
  rect(ctx, '#326c64', -8, -12, 16, 17);
  rect(ctx, '#559c8e', -7, -11, 13, 14);
  rect(ctx, '#82bda4', -6, -11, 6, 2);
  rect(ctx, '#76b4a0', -7, -9, 2, 7);
  rect(ctx, '#3a7d71', 4, -9, 3, 13);
  // Short broken strokes describe fabric folds, rather than flat panels.
  rect(ctx, '#3b7a70', -6, -3, 2, 1);
  rect(ctx, '#3b7a70', -5, -2, 3, 1);
  rect(ctx, '#78b19b', 2, -5, 2, 1);
  rect(ctx, '#2d655d', 3, 1, 3, 1);
  rect(ctx, '#79aa91', -6, 2, 3, 1);
  rect(ctx, '#204b49', -8, 4, 16, 3);
  rect(ctx, '#a18b5e', -7, 4, 14, 2);
  rect(ctx, '#e0cb94', -1, 4, 3, 2);
  rect(ctx, '#1c4542', -8, 7, 16, 2);
  rect(ctx, '#a9946b', -5, -13, 10, 3);
  rect(ctx, '#dfc998', -4, -13, 8, 2);
  if (!back) {
    rect(ctx, '#c0aa7b', -7, -10, 2, 12);
    rect(ctx, '#786d4c', -5, -7, 2, 3);
    rect(ctx, '#d6bb87', -4, -6, 2, 1);
    rect(ctx, '#c0aa7b', 5, -10, 2, 10);
    rect(ctx, '#d6c599', -1, -8, 2, 2);
    rect(ctx, '#b3c5a5', 0, -3, 1, 2);
    rect(ctx, '#b3c5a5', 0, 1, 1, 1);
  }

  // Arms counter-swing with the corresponding legs. All coordinates are
  // quantized to whole canvas pixels to preserve the hand-drawn pixel style.
  const arm = (x: number, offset: number, far: boolean) => {
    const dx = side ? offset : Math.round(offset / 3);
    const dy = side ? 0 : -offset;
    rect(ctx, '#173735', x + dx, -11, 5, 12 + dy);
    rect(ctx, far ? '#39776c' : '#68a894', x + dx + 1, -10, 3, 8 + dy);
    rect(ctx, far ? '#4c8879' : '#8dc1a8', x + dx + 1, -9, 2, 2);
    rect(ctx, '#3a766a', x + dx + 2, -4 + Math.round(dy / 2), 2, 1);
    rect(ctx, '#2d5c52', x + dx, 0 + dy, 5, 3);
    rect(ctx, '#b89a73', x + dx + 1, 3 + dy, 4, 4);
    rect(ctx, '#e1c399', x + dx + 1, 3 + dy, 3, 2);
    rect(ctx, '#91785e', x + dx + 2, 6 + dy, 3, 1);
  };
  if (side) {
    arm(-5, swing, true);
    arm(3, -swing, false);
  } else {
    arm(-13, -swing, false);
    arm(8, swing, true);
  }
  if (back) pack(-8 + Math.round(-sway / 2), -11, false);

  // Neck and expressive face, framed by a swept, multi-tone hairstyle.
  rect(ctx, '#20302c', -7, -15, 14, 3);
  rect(ctx, '#bd9e78', -3, -16, 6, 4);
  rect(ctx, '#e0c398', -2, -16, 4, 2);
  // Stepped silhouette avoids a square head and gives the hair a crown.
  rect(ctx, '#202c29', -7, -30, 14, 15);
  rect(ctx, '#202c29', -8, -28, 16, 11);
  rect(ctx, '#202c29', -6, -15, 12, 2);
  rect(ctx, '#b99a75', -9, -23, 2, 5);
  rect(ctx, '#b99a75', 7, -23, 2, 5);
  rect(ctx, '#d8bc91', -7, -27, 14, 12);
  rect(ctx, '#e7cda1', -6, -25, 11, 7);
  rect(ctx, '#bc9d78', -6, -16, 12, 2);
  rect(ctx, '#25312d', -8, -29, 16, 4);
  rect(ctx, '#25312d', -7, -31, 14, 3);
  rect(ctx, '#25312d', -5, -33, 10, 3);
  rect(ctx, '#414a3b', -7, -30, 14, 4);
  rect(ctx, '#59604a', -5, -32, 9, 3);
  rect(ctx, '#7a795b', -4, -31, 5, 1);
  rect(ctx, '#687058', -7, -29, 3, 1);
  rect(ctx, '#30392f', 5, -29, 2, 3);
  rect(ctx, '#3b4236', -9, -27, 4, 4);
  rect(ctx, '#3b4236', 5, -27, 4, 4);
  if (back) {
    rect(ctx, '#343e34', -8, -27, 16, 11);
    rect(ctx, '#4d5743', -7, -27, 4, 8);
    rect(ctx, '#5f654c', -5, -28, 7, 2);
    rect(ctx, '#26352e', 5, -26, 3, 9);
    rect(ctx, '#58634b', -3, -19, 5, 2);
  } else if (side) {
    rect(ctx, '#394337', -7, -26, 5, 7);
    rect(ctx, '#53604a', -6, -27, 4, 4);
    rect(ctx, '#705b49', 3, -23, 3, 1);
    rect(ctx, '#1d302e', 4, -22, 2, 3);
    rect(ctx, '#e8e0c3', 5, -22, 1, 1);
    rect(ctx, '#e2c69b', 7, -21, 2, 3);
    rect(ctx, '#a47f65', 5, -16, 3, 1);
  } else {
    rect(ctx, '#41483a', -7, -27, 5, 3);
    rect(ctx, '#41483a', 1, -27, 6, 2);
    rect(ctx, '#725b4b', -5, -23, 3, 1);
    rect(ctx, '#725b4b', 2, -23, 3, 1);
    rect(ctx, '#1d302e', -5, -22, 3, 3);
    rect(ctx, '#1d302e', 2, -22, 3, 3);
    rect(ctx, '#e8e0c3', -4, -22, 1, 1);
    rect(ctx, '#e8e0c3', 3, -22, 1, 1);
    rect(ctx, '#c4a37d', -1, -20, 2, 2);
    rect(ctx, '#a47f65', -2, -16, 4, 1);
    rect(ctx, '#e1b99a', -5, -18, 2, 1);
    rect(ctx, '#e1b99a', 3, -18, 2, 1);
  }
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
      walkPhase += distance / 5;
      const walking = distance / dt > 0.025 ? 1 : 0;
      walkAmount += (walking - walkAmount) * (1 - Math.exp(-dt / 70));
      const viewW = width / zoom;
      const viewH = height / zoom;
      const cx = viewW >= WORLD_WIDTH ? WORLD_WIDTH / 2 : clamp(position.x, viewW / 2 - 20, WORLD_WIDTH - viewW / 2 + 20);
      const cy = viewH >= WORLD_HEIGHT ? WORLD_HEIGHT / 2 : clamp(position.y, viewH / 2 - 50, WORLD_HEIGHT - viewH / 2 + 18);
      if (!initialized) { camera.x = cx; camera.y = cy; initialized = true; }
      camera.x += (cx - camera.x) * (1 - Math.exp(-dt / 100));
      camera.y += (cy - camera.y) * (1 - Math.exp(-dt / 100));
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
        drawPlayer(ctx, current.player.dir, walkPhase, walkAmount, time);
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