// Texturas procedurais geradas em canvas + materiais compartilhados.
// Tudo usa UV em metros (ver geometry.js), então a escala é coerente.
import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function toTexture(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noiseFill(ctx, size, rng, base, variance, count = 4000, maxR = 3) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i++) {
    const v = Math.floor((rng() - 0.5) * variance);
    ctx.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.08)`;
    const r = rng() * maxR + 0.5;
    ctx.fillRect(rng() * size, rng() * size, r, r);
  }
}

// Escorrimentos de umidade e marca d'água da Cheia
function stains(ctx, size, rng, n = 20) {
  for (let i = 0; i < n; i++) {
    const x = rng() * size;
    const w = 2 + rng() * 10;
    const h = size * (0.2 + rng() * 0.8);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(40,45,30,0.0)');
    g.addColorStop(0.2, 'rgba(40,45,30,0.25)');
    g.addColorStop(1, 'rgba(40,45,30,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, rng() * size * 0.3, w, h);
  }
}

function concreteTexture() {
  const rng = mulberry32(11);
  const [c, ctx] = canvas(256);
  noiseFill(ctx, 256, rng, '#b9b4a8', 120, 6000);
  stains(ctx, 256, rng, 26);
  // rachaduras
  ctx.strokeStyle = 'rgba(30,30,25,0.35)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    let x = rng() * 256, y = rng() * 256;
    ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (rng() - 0.5) * 30; y += (rng() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = 0.6 + rng();
    ctx.stroke();
  }
  return toTexture(c);
}

function facadeTexture() {
  // 1 tile = 4m x 3m (um andar): janela + reboco
  const rng = mulberry32(21);
  const [c, ctx] = canvas(256);
  noiseFill(ctx, 256, rng, '#d8d2c4', 90, 5000);
  stains(ctx, 256, rng, 14);
  // faixa de laje entre andares
  ctx.fillStyle = 'rgba(80,75,65,0.35)';
  ctx.fillRect(0, 240, 256, 16);
  // janela
  const wx = 70, wy = 70, ww = 116, wh = 110;
  ctx.fillStyle = '#1b1d1c';
  ctx.fillRect(wx, wy, ww, wh);
  // vidros quebrados / reflexo
  ctx.fillStyle = 'rgba(90,110,110,0.55)';
  ctx.beginPath();
  ctx.moveTo(wx + 4, wy + 4);
  ctx.lineTo(wx + ww * 0.6, wy + 4);
  ctx.lineTo(wx + 4, wy + wh * 0.7);
  ctx.fill();
  ctx.strokeStyle = '#3a3a36';
  ctx.lineWidth = 5;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.stroke();
  // peitoril
  ctx.fillStyle = 'rgba(60,55,50,0.6)';
  ctx.fillRect(wx - 8, wy + wh, ww + 16, 8);
  const t = toTexture(c);
  return t;
}

function woodTexture() {
  const rng = mulberry32(31);
  const [c, ctx] = canvas(256);
  ctx.fillStyle = '#6b5236';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = Math.sin(y * 0.15 + rng() * 2) * 18 + (rng() - 0.5) * 16;
    ctx.fillStyle = `rgba(${90 + v},${70 + v},${45 + v},0.5)`;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = 'rgba(20,15,10,0.6)';
  for (let x = 0; x < 256; x += 64) ctx.fillRect(x, 0, 3, 256);
  stains(ctx, 256, rng, 10);
  return toTexture(c);
}

function rustTexture() {
  const rng = mulberry32(41);
  const [c, ctx] = canvas(128);
  noiseFill(ctx, 128, rng, '#7a6a5a', 80, 2000);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(${120 + rng() * 60},${50 + rng() * 30},20,${0.2 + rng() * 0.4})`;
    const r = 2 + rng() * 10;
    ctx.beginPath();
    ctx.arc(rng() * 128, rng() * 128, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(c);
}

function tileRoofTexture() {
  // telha colonial (cerâmica), comum nas casas de Teresina
  const rng = mulberry32(51);
  const [c, ctx] = canvas(128);
  ctx.fillStyle = '#8a4a2e';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      const v = (rng() - 0.5) * 40;
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, `rgb(${110 + v},${55 + v * 0.5},${35})`);
      g.addColorStop(0.5, `rgb(${170 + v},${90 + v * 0.5},${55})`);
      g.addColorStop(1, `rgb(${100 + v},${50 + v * 0.5},${30})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, 14, 15);
    }
  }
  stains(ctx, 128, rng, 12);
  return toTexture(c);
}

function fungusTexture() {
  const rng = mulberry32(61);
  const [c, ctx] = canvas(128);
  noiseFill(ctx, 128, rng, '#5b5a3a', 120, 3000, 4);
  for (let i = 0; i < 90; i++) {
    const r = 1 + rng() * 6;
    ctx.fillStyle = rng() < 0.3 ? `rgba(200,140,70,${0.4 + rng() * 0.4})` : `rgba(140,150,90,${0.3 + rng() * 0.4})`;
    ctx.beginPath();
    ctx.arc(rng() * 128, rng() * 128, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(c);
}

function grimeNormal() {
  // normal map leve de ruído para dar textura ao concreto
  const rng = mulberry32(71);
  const [c, ctx] = canvas(128);
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    img.data[i * 4] = 128 + (rng() - 0.5) * 40;
    img.data[i * 4 + 1] = 128 + (rng() - 0.5) * 40;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, 1, false);
}

let cache = null;

export function getMaterials() {
  if (cache) return cache;
  const concrete = concreteTexture();
  const facade = facadeTexture();
  const normal = grimeNormal();
  cache = {
    // paredes de prédios/casas: cor da pintura via vertex color
    facade: new THREE.MeshStandardMaterial({ map: facade, vertexColors: true, roughness: 0.92, normalMap: normal, normalScale: new THREE.Vector2(0.4, 0.4) }),
    wall: new THREE.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 0.95, normalMap: normal, normalScale: new THREE.Vector2(0.5, 0.5) }),
    roof: new THREE.MeshStandardMaterial({ map: concrete, vertexColors: true, roughness: 0.85 }),
    tile: new THREE.MeshStandardMaterial({ map: tileRoofTexture(), vertexColors: true, roughness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTexture(), vertexColors: true, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ map: rustTexture(), vertexColors: true, roughness: 0.7, metalness: 0.4 }),
    fungus: new THREE.MeshStandardMaterial({ map: fungusTexture(), vertexColors: true, roughness: 0.45, emissive: new THREE.Color(0x2a1a05), emissiveIntensity: 0.6 }),
    plant: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  };
  return cache;
}

// Paleta das fachadas: cores desbotadas típicas das casas do Piauí
export const WALL_COLORS = [
  0xd9c9a3, 0xc98f6b, 0x9fb7a4, 0xd6b25e, 0xb7c4cf, 0xe0d8c8, 0xc77b6e, 0x8fa88a, 0xd4a373, 0xa9a39a,
];
