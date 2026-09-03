/**
 * Texturas procedurais desenhadas em canvas.
 *
 * Só aparência: a geometria continua sendo o prisma e a pirâmide exatos, então
 * nenhuma medida ou sombra é afetada por estas texturas. Um módulo da fachada
 * corresponde a um pavimento de 3 m por uma janela de 3 m, e o texture.repeat
 * é ajustado às dimensões reais do objeto.
 */

import * as THREE from 'three';

const canvas2d = (size) => {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return { c, ctx: c.getContext('2d') };
};

const finish = (canvas, repeatX = 1, repeatY = 1) => {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const noise = (ctx, size, amount, alpha) => {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2 + 0.4;
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
};

/**
 * Fachada completa de uma face: `floors` pavimentos por `bays` janelas, com
 * térreo diferenciado e, na face da frente, a porta de entrada.
 *
 * A textura cobre a face inteira (repeat 1×1) em vez de repetir um módulo:
 * é isso que permite desenhar a porta uma única vez, no térreo.
 */
export function facadeTexture({
  floors = 6,
  bays = 3,
  door = false,
  glass = '#4d7fa8',
  wall = '#c9cfd8',
  trim = '#eef2f7',
} = {}) {
  const width = 512;
  const height = 512;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, height);
  noise(ctx, width, 1400, 0.05);

  const floorH = height / floors;
  const bayW = width / bays;

  const drawWindow = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, glass);
    grad.addColorStop(0.45, '#8fb8d6');
    grad.addColorStop(0.46, glass);
    grad.addColorStop(1, '#2f5a7d');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(x - 4, y + h + 2, w + 8, 5);
  };

  // A textura é percorrida de cima para baixo; o térreo é a última faixa.
  for (let f = 0; f < floors; f++) {
    const top = f * floorH;
    const groundFloor = f === floors - 1;

    // Laje entre pavimentos.
    ctx.fillStyle = trim;
    ctx.fillRect(0, top, width, Math.max(4, floorH * 0.1));
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, top + Math.max(4, floorH * 0.1), width, 3);

    for (let b = 0; b < bays; b++) {
      const left = b * bayW;
      const w = bayW * 0.62;
      const h = floorH * 0.58;
      const x = left + (bayW - w) / 2;
      const y = top + floorH * 0.26;

      const middleBay = door && groundFloor && b === Math.floor(bays / 2);
      if (middleBay) continue; // o vão do meio no térreo recebe a porta
      drawWindow(x, y, w, h);
    }

    if (groundFloor) {
      // Faixa do térreo em tom mais escuro (embasamento).
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, top + floorH * 0.1, width, floorH * 0.9);
    }
  }

  if (door) {
    const top = (floors - 1) * floorH;
    const b = Math.floor(bays / 2);
    const doorW = bayW * 0.54;
    const doorH = floorH * 0.82;
    const x = b * bayW + (bayW - doorW) / 2;
    const y = height - doorH;

    // Marquise sobre a entrada.
    ctx.fillStyle = trim;
    ctx.fillRect(x - doorW * 0.35, y - 12, doorW * 1.7, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x - doorW * 0.35, y, doorW * 1.7, 5);

    // Batente e folhas de vidro.
    ctx.fillStyle = '#3f4a58';
    ctx.fillRect(x - 8, y - 6, doorW + 16, doorH + 6);
    const dg = ctx.createLinearGradient(x, y, x, y + doorH);
    dg.addColorStop(0, '#6f97b5');
    dg.addColorStop(1, '#38566f');
    ctx.fillStyle = dg;
    ctx.fillRect(x, y, doorW, doorH);

    ctx.strokeStyle = '#e7edf3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + doorW / 2, y);
    ctx.lineTo(x + doorW / 2, y + doorH);
    ctx.stroke();

    // Puxadores.
    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(x + doorW / 2 - 9, y + doorH * 0.45, 4, doorH * 0.16);
    ctx.fillRect(x + doorW / 2 + 5, y + doorH * 0.45, 4, doorH * 0.16);

    // Degrau de acesso.
    ctx.fillStyle = '#b9c0c9';
    ctx.fillRect(x - doorW * 0.25, height - 8, doorW * 1.5, 8);
  }

  return finish(c);
}

/** Cobertura: laje impermeabilizada com caixa d'água e casa de máquinas. */
export function roofTexture({ base = '#8b93a1' } = {}) {
  const size = 256;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  noise(ctx, size, 1600, 0.12);

  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 32; i < size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.fillStyle = '#6f7787';
  ctx.fillRect(150, 40, 62, 52);
  ctx.fillStyle = '#5c6474';
  ctx.fillRect(150, 40, 62, 10);
  ctx.fillStyle = '#7d8593';
  ctx.beginPath();
  ctx.arc(70, 180, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Parapeito desenhado na borda (sem alterar a geometria real).
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  return finish(c);
}

/** Alvenaria de pedra em fiadas, para a pirâmide. */
export function stoneTexture({ base = '#d8c08c', mortar = '#b9a071' } = {}) {
  const size = 256;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (size / 12);
    const cols = 6;
    const w = size / cols;
    for (let col = -1; col <= cols; col++) {
      const x = col * w + offset;
      const y = r * h;
      const tone = 0.86 + Math.random() * 0.22;
      const tint = new THREE.Color(base).multiplyScalar(tone);
      ctx.fillStyle = `#${tint.getHexString()}`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 2, y + 2, w - 4, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
    }
  }
  noise(ctx, size, 2200, 0.10);
  return finish(c);
}

/** Piso do terreno: leve granulação para o plano não ficar chapado. */
export function groundTexture({ base = '#ffffff' } = {}) {
  const size = 256;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  noise(ctx, size, 2600, 0.07);
  return finish(c, 40, 40);
}

/** Disco luminoso do Sol (sprite com brilho radial). */
export function sunGlowTexture() {
  const size = 128;
  const { c, ctx } = canvas2d(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,246,214,1)');
  grad.addColorStop(0.25, 'rgba(255,224,138,0.85)');
  grad.addColorStop(1, 'rgba(255,208,102,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
