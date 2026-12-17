import * as THREE from 'three';
import { COLOR_GROUP_HEX } from '../../../shared/boardData';
import { BoardTile } from '../../../shared/types';

const textureCache = new Map<number, THREE.CanvasTexture>();
let grassTextureCache: THREE.CanvasTexture | null = null;

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillColor = '#0B1120',
  haloColor = 'rgba(255, 255, 255, 0.96)',
  haloWidth = 14
) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = haloColor;
  ctx.lineWidth = haloWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, x, y);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getTileIcon(tile: BoardTile): string {
  switch (tile.type) {
    case 'go':
      return '🏁';
    case 'jail':
      return '🏝️';
    case 'go_to_jail':
      return '⛓️';
    case 'travel':
      return '✈️';
    case 'chance':
      return '🎡';
    case 'community':
      return '🎁';
    case 'station':
      return tile.id === 35 ? '✈️' : '🚆';
    case 'utility':
      return tile.id === 12 ? '⚡' : '💧';
    case 'tax':
      return '📄';
    default:
      return '';
  }
}

export function getVintageGrassTexture(): THREE.CanvasTexture {
  if (grassTextureCache) return grassTextureCache;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#BCE668');
  grad.addColorStop(1, '#8CC842');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 5;
  const step = size / 6;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 36);
    ctx.lineTo(i * step, size - 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(36, i * step);
    ctx.lineTo(size - 36, i * step);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  grassTextureCache = tex;
  return tex;
}

export function getTileTexture(tile: BoardTile): THREE.CanvasTexture {
  const cached = textureCache.get(tile.id);
  if (cached) return cached;

  const isCorner =
    tile.type === 'go' ||
    tile.type === 'jail' ||
    tile.type === 'go_to_jail' ||
    tile.type === 'travel';

  // High-resolution textures for ultra-crisp text even at far diamond edges
  const w = isCorner ? 1024 : 800;
  const h = isCorner ? 1024 : 1300;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (tile.type === 'go') {
    grad.addColorStop(0, '#ECFCCB');
    grad.addColorStop(1, '#D9F99D');
  } else if (tile.type === 'go_to_jail') {
    grad.addColorStop(0, '#FFE4E6');
    grad.addColorStop(1, '#FECDD3');
  } else if (tile.type === 'travel') {
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(1, '#BAE6FD');
  } else if (tile.type === 'tax') {
    grad.addColorStop(0, '#FFE4E6');
    grad.addColorStop(1, '#FECDD3');
  } else if (tile.type === 'chance') {
    grad.addColorStop(0, '#FEF3C7');
    grad.addColorStop(1, '#FDE68A');
  } else if (tile.type === 'community') {
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(1, '#BAE6FD');
  } else {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#F1EFEA');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp outer frame
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  if (isCorner) {
    const cornerAngles: Record<number, number> = {
      0: -Math.PI / 4,
      10: (-3 * Math.PI) / 4,
      20: (3 * Math.PI) / 4,
      30: Math.PI / 4,
    };
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(cornerAngles[tile.id] ?? 0);
    ctx.translate(-w / 2, -h / 2);

    ctx.font = '210px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getTileIcon(tile), w / 2, 320);

    ctx.font = '900 120px "Be Vietnam Pro", system-ui, sans-serif';
    const lines = wrapLines(ctx, tile.shortName, w - 150);
    lines.forEach((line, idx) => {
      drawCrispText(ctx, line, w / 2, 575 + idx * 124, '#0B1120');
    });

    if (tile.subtitle) {
      drawRoundedRect(ctx, w / 2 - 320, h - 220, 640, 120, 60);
      ctx.fillStyle =
        tile.type === 'go'
          ? '#16A34A'
          : tile.type === 'travel'
          ? '#0284C7'
          : tile.type === 'go_to_jail'
          ? '#DC2626'
          : '#334155';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 60px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(tile.subtitle, w / 2, h - 158);
    }

    ctx.restore();
  } else if (tile.type === 'property' && tile.colorGroup) {
    const baseColor = COLOR_GROUP_HEX[tile.colorGroup];
    const barH = 260;

    ctx.fillStyle = baseColor;
    ctx.fillRect(14, 14, w - 28, barH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(14, 14, w - 28, 56);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(14, 14 + barH, w - 28, 10);

    const flipText = tile.id > 10 && tile.id < 30;
    const bodyTop = 14 + barH + 10;
    const bodyH = h - bodyTop - 14;

    ctx.save();
    if (flipText) {
      ctx.translate(w / 2, bodyTop + bodyH / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-w / 2, -(bodyTop + bodyH / 2));
    }

    // Much bigger, bolder name for crisp readability on far diamond edges
    ctx.font = '900 122px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, tile.shortName, w - 64);
    if (lines.length >= 2) ctx.font = '900 108px "Be Vietnam Pro", system-ui, sans-serif';
    if (lines.length >= 3) ctx.font = '900 94px "Be Vietnam Pro", system-ui, sans-serif';
    const lineGap = lines.length >= 3 ? 108 : 124;
    const nameY = bodyTop + bodyH * 0.39;
    const startY = nameY - ((lines.length - 1) * lineGap) / 2;
    lines.forEach((line, idx) => {
      drawCrispText(ctx, line, w / 2, startY + idx * lineGap, '#0B1120');
    });

    if (tile.price) {
      const pillW = 540;
      const pillH = 148;
      const pillY = bodyTop + bodyH - pillH - 36;
      drawRoundedRect(ctx, w / 2 - pillW / 2, pillY, pillW, pillH, 74);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.font = '900 94px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(`${tile.price}M`, w / 2, pillY + pillH / 2 + 4);
    }

    ctx.restore();
  } else {
    const flipText = tile.id > 10 && tile.id < 30;
    ctx.save();
    if (flipText) {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-w / 2, -h / 2);
    }

    ctx.font = '900 108px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, tile.shortName, w - 64);
    const lineGap = 114;
    const startY = lines.length > 1 ? 150 : 195;
    lines.forEach((line, idx) => {
      drawCrispText(ctx, line, w / 2, startY + idx * lineGap, '#0B1120');
    });

    ctx.beginPath();
    ctx.arc(w / 2, h / 2 + 28, 175, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.font = '210px system-ui, sans-serif';
    ctx.fillText(getTileIcon(tile), w / 2, h / 2 + 34);

    const footer = tile.price ? `${tile.price}M` : tile.subtitle ?? '';
    if (footer) {
      const pillW = 580;
      const pillH = 148;
      const pillY = h - pillH - 46;
      drawRoundedRect(ctx, w / 2 - pillW / 2, pillY, pillW, pillH, 74);
      ctx.fillStyle = tile.type === 'tax' ? '#DC2626' : '#0F172A';
      ctx.fill();
      ctx.fillStyle = tile.type === 'tax' ? '#FFFFFF' : '#FDE047';
      ctx.font = '900 78px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(footer, w / 2, pillY + pillH / 2 + 4);
    }

    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  textureCache.set(tile.id, texture);
  return texture;
}
