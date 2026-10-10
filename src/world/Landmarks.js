// Marcos de Teresina reconstruídos à mão dentro da geração procedural.
import * as THREE from 'three';
import { OLD_GROUND } from '../core/constants.js';
import { range, irange } from '../core/rng.js';
import { NOTES } from '../data/lore.js';

export function buildLandmark(lm, layout, mb, out, col, rng) {
  if (lm.id === 'catedral') catedral(lm, mb, out, col, rng);
  else if (lm.id === 'estaiada') estaiada(lm, mb, out, col, rng);
  else if (lm.id === 'encontro') encontro(lm, mb, out, col, rng);
}

function solid(mb, col, mat, x0, y0, z0, x1, y1, z1, color, collide = true) {
  mb.boxMinMax(mat, x0, y0, z0, x1, y1, z1, color);
  if (collide) col({ minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1 });
}

function note(mb, out, x, y, z, idx) {
  mb.box('plain', x, y + 0.01, z, 0.22, 0.01, 0.3, 0xe8e0c8);
  out.interactables.push({ id: `N:${idx}`, kind: 'note', note: idx, label: `Ler: ${NOTES[idx].title}`, x, y: y + 0.2, z, radius: 1.4, duration: 0 });
}

function loot(mb, out, id, x, y, z, items, label = 'Vasculhar baú') {
  mb.box('wood', x, y + 0.3, z, 0.9, 0.6, 0.55, 0x9a7a50);
  out.interactables.push({ id, kind: 'loot', label, x, y: y + 0.5, z, radius: 1.6, duration: 1.5, loot: items });
}

function roof(out, x0, z0, x1, z1, top) {
  out._roofs = out._roofs || [];
  out._roofs.push({ x0, z0, x1, z1, top, free: () => true, occupied: [] });
}

// ---------------------------------------------------------------------------
// Catedral de Nossa Senhora das Dores (Praça Saraiva/Centro)
function catedral(lm, mb, out, col, rng) {
  const cx = lm.x, cz = lm.z;
  const white = 0xe9e4d6, ochre = 0xd8b25a;
  const B = OLD_GROUND - 1;
  const navTop = 7;
  // nave
  solid(mb, col, 'wall', cx - 9, B, cz - 24, cx + 9, navTop, cz + 8, white);
  mb.boxMinMax('roof', cx - 9.2, navTop - 0.2, cz - 24.2, cx + 9.2, navTop, cz + 8.2, 0xb0a898);
  // telhado de duas águas apenas na metade de trás (a frente desabou)
  const shape = new THREE.Shape([new THREE.Vector2(-9.4, 0), new THREE.Vector2(9.4, 0), new THREE.Vector2(0, 4)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false });
  mb.add('tile', g, { x: cx, y: navTop, z: cz - 24.2 });
  col({ minX: cx - 7, maxX: cx + 7, minZ: cz - 24, maxZ: cz - 10.5, minY: navTop, maxY: navTop + 2.2 });
  // torres
  for (const sx of [-1, 1]) {
    const tx = cx + sx * 6.5;
    solid(mb, col, 'wall', tx - 2.6, B, cz + 8, tx + 2.6, 19, cz + 13.2, white);
    // faixas ocre
    for (const y of [3, 9, 15]) mb.boxMinMax('wall', tx - 2.7, y, cz + 7.9, tx + 2.7, y + 0.4, cz + 13.3, ochre);
    // janelas do campanário
    mb.boxMinMax('plain', tx - 0.8, 15.8, cz + 13.21, tx + 0.8, 18, cz + 13.3, 0x15130f);
    mb.add('tile', new THREE.ConeGeometry(2.9, 4.2, 4), { x: tx, y: 21.1, z: cz + 10.6, ry: Math.PI / 4, color: 0x9a6a4a });
    mb.box('metal', tx, 23.9, cz + 10.6, 0.12, 1.6, 0.12, 0x3a3a3a);
    mb.box('metal', tx, 24.2, cz + 10.6, 0.8, 0.12, 0.12, 0x3a3a3a);
  }
  // fachada central com frontão
  solid(mb, col, 'wall', cx - 3.9, B, cz + 8, cx + 3.9, 11, cz + 9.5, white);
  const ped = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 2.6)]);
  mb.add('wall', new THREE.ExtrudeGeometry(ped, { depth: 1.5, bevelEnabled: false }), { x: cx, y: 11, z: cz + 8, color: white });
  mb.boxMinMax('plain', cx - 1.4, 0, cz + 9.51, cx + 1.4, 4.2, cz + 9.6, 0x1a1712); // portal (parte acima d'água)
  mb.add('plain', new THREE.CircleGeometry(1.1, 16), { x: cx, y: 7.5, z: cz + 9.52, color: 0x2a3a4a }); // rosácea
  // vela acesa na torre (a carta para Maria Clara)
  out.lights.push({ x: cx + 6.5, y: 17, z: cz + 13.6, color: 0xffb060, intensity: 6, distance: 12, flicker: true });
  // andaimes para subir na nave pela lateral leste
  const ax = cx + 9;
  solid(mb, col, 'wood', ax, B, cz - 6, ax + 3, 2.4, cz - 2, 0x9a8a70);
  col({ minX: ax + 3, maxX: ax + 9, minZ: cz - 5.2, maxZ: cz - 2.8, minY: OLD_GROUND, maxY: 2.4, ramp: { axis: 'x', h0: 2.4, h1: -1.5 } });
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8;
    mb.box('wood', ax + 3 + 6 * t, 2.4 + (-1.5 - 2.4) * t - 0.05, cz - 4, 0.8, 0.08, 2.4, 0xc8b898, { rz: 0.57 });
  }
  solid(mb, col, 'wood', ax, B, cz - 11, ax + 3, 5.2, cz - 7, 0x8a7a60);
  // estacas do andaime
  for (const z of [-11, -7, -6, -2]) mb.box('wood', ax + 1.5, 5, cz + z, 3.2, 0.1, 0.1, 0x6a5a40);
  roof(out, cx - 8, cz - 10, cx + 8, cz + 7, navTop);
  note(mb, out, cx + 4, navTop, cz + 6, 9);
  loot(mb, out, 'L:catedral', cx - 6, navTop, cz + 5, [['municao', 6], ['kit', 1], ['filtro', 1]], 'Vasculhar baú da sacristia');
  // praça submersa com árvores
  for (let i = 0; i < 4; i++) {
    const tx = cx + range(rng, -25, 25), tz = cz + range(rng, 14, 22);
    mb.add('wood', new THREE.CylinderGeometry(0.25, 0.4, 9, 7), { x: tx, y: OLD_GROUND + 4.5, z: tz, color: 0x6a5a48 });
    for (let k = 0; k < 4; k++) {
      const r = range(rng, 1.5, 2.6);
      mb.add('plant', new THREE.IcosahedronGeometry(1, 1), { x: tx + range(rng, -1.5, 1.5), y: OLD_GROUND + 9 + range(rng, -1, 1), z: tz + range(rng, -1.5, 1.5), sx: r, sy: r * 0.7, sz: r, color: 0x2f4a25 });
    }
  }
}

// ---------------------------------------------------------------------------
// Ponte Estaiada João Isidoro França, sobre o Poti
function estaiada(lm, mb, out, col, rng) {
  const cx = lm.x, cz = lm.z;
  const deckY = 5;
  const x0 = cx - 90, x1 = cx + 90;
  const zw = 5;
  const gap = [cx + 22, cx + 28]; // trecho desabado
  // tabuleiro em dois trechos
  for (const [a, b] of [[x0, gap[0]], [gap[1], x1]]) {
    mb.boxMinMax('wall', a, deckY - 0.8, cz - zw, b, deckY, cz + zw, 0xb8b4aa);
    col({ minX: a, maxX: b, minZ: cz - zw, maxZ: cz + zw, minY: deckY - 0.8, maxY: deckY });
    // guarda-corpos
    for (const s of [-1, 1]) {
      mb.boxMinMax('wall', a, deckY, cz + s * zw - (s > 0 ? 0.3 : 0), b, deckY + 1, cz + s * zw + (s < 0 ? 0.3 : 0), 0xa8a49a);
      col({ minX: a, maxX: b, minZ: s > 0 ? cz + zw - 0.3 : cz - zw, maxZ: s > 0 ? cz + zw : cz - zw + 0.3, minY: deckY, maxY: deckY + 1 });
    }
    // faixa central
    for (let x = a + 2; x < b - 2; x += 6) mb.box('plain', x, deckY + 0.01, cz, 3, 0.01, 0.15, 0xd8c860);
  }
  // pedaço caído na água e prancha improvisada atravessando o vão
  mb.box('wall', (gap[0] + gap[1]) / 2, 0.4, cz + 1, 7, 0.8, 9, 0x9a968c, { rz: 0.4, rx: 0.15 });
  col({ minX: gap[0] - 0.2, maxX: gap[1] + 0.2, minZ: cz - 0.6, maxZ: cz + 0.6, minY: deckY - 0.3, maxY: deckY, ramp: { axis: 'x', h0: deckY, h1: deckY } });
  for (let x = gap[0]; x < gap[1]; x += 0.32) mb.box('wood', x + 0.16, deckY - 0.05, cz, 0.28, 0.06, 1.2, 0xc8b898, { ry: range(rng, -0.04, 0.04) });
  // pilares
  for (let x = x0 + 15; x < x1; x += 30) {
    mb.add('wall', new THREE.CylinderGeometry(1.4, 1.6, deckY - OLD_GROUND - 3, 10), { x, y: (deckY - 0.8 + OLD_GROUND - 3) / 2, z: cz, color: 0x8a8678 });
  }
  // mastro: torre esbelta inclinada com mirante
  const H = 62;
  const towerX = cx;
  mb.add('wall', new THREE.CylinderGeometry(1.4, 2.6, H, 12), { x: towerX, y: OLD_GROUND + H / 2, z: cz, color: 0xd8d4ca });
  col({ minX: towerX - 2.4, maxX: towerX + 2.4, minZ: cz - 2.4, maxZ: cz + 2.4, minY: OLD_GROUND, maxY: OLD_GROUND + H });
  mb.add('wall', new THREE.CylinderGeometry(4.2, 3.4, 3.2, 16), { x: towerX, y: OLD_GROUND + H - 8, z: cz, color: 0xe8e4da });
  mb.add('plain', new THREE.CylinderGeometry(4.25, 4.25, 1.2, 16, 1, true), { x: towerX, y: OLD_GROUND + H - 7.6, z: cz, color: 0x223038 });
  // estais (cabos) como finas caixas
  const topY = OLD_GROUND + H - 12;
  for (let i = 1; i <= 7; i++) {
    for (const dir of [-1, 1]) {
      const dx = dir * i * 10;
      const ax = towerX, ay = topY - i * 2.2, bx = towerX + dx, by = deckY + 0.2;
      for (const s of [-1, 1]) {
        const bz = cz + s * (zw - 0.6);
        const len = Math.hypot(bx - ax, by - ay, bz - cz);
        const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (cz + bz) / 2;
        const geo = new THREE.CylinderGeometry(0.05, 0.05, len, 4);
        const dirV = new THREE.Vector3(bx - ax, by - ay, bz - cz).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
        const e = new THREE.Euler().setFromQuaternion(q);
        mb.add('metal', geo, { x: mx, y: my, z: mz, rx: e.x, ry: e.y, rz: e.z, color: 0xdddddd });
      }
    }
  }
  // carros abandonados sobre a ponte (cobertura para furtividade)
  for (let i = 0; i < 9; i++) {
    const x = range(rng, x0 + 6, x1 - 6);
    if (x > gap[0] - 3 && x < gap[1] + 3) continue;
    if (Math.abs(x - towerX) < 4) continue;
    const z = cz + range(rng, -3, 3);
    const c = [0x6a2a2a, 0x2a3a5a, 0x8a8a8a, 0xd0d0c8, 0x3a4a3a][irange(rng, 0, 4)];
    const ry = range(rng, -0.4, 0.4);
    mb.box('metal', x, deckY + 0.5, z, 4.2, 0.8, 1.8, c, { ry });
    mb.box('metal', x, deckY + 1.15, z, 2.2, 0.55, 1.6, c, { ry });
    mb.box('plain', x, deckY + 1.15, z, 2.25, 0.4, 1.62, 0x1a2228, { ry });
    col({ minX: x - 2, maxX: x + 2, minZ: z - 1, maxZ: z + 1, minY: deckY, maxY: deckY + 1.4 });
  }
  // rampas nas cabeceiras descendo até a água
  for (const [a, b, h0, h1] of [[x0 - 9, x0, -1.5, deckY], [x1, x1 + 9, deckY, -1.5]]) {
    col({ minX: a, maxX: b, minZ: cz - 2, maxZ: cz + 2, minY: OLD_GROUND, maxY: deckY, ramp: { axis: 'x', h0, h1 } });
    const n = 10;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      mb.box('wall', a + (b - a) * t, h0 + (h1 - h0) * t - 0.4, cz, (b - a) / n + 0.4, 0.8, 4, 0x8a8478);
    }
  }
  roof(out, x0 + 5, cz - 3, gap[0] - 2, cz + 3, deckY);
  roof(out, gap[1] + 2, cz - 3, x1 - 5, cz + 3, deckY);
  loot(mb, out, 'L:estaiada1', cx - 30, deckY, cz + 3.5, [['municao', 5], ['fita', 1], ['lamina', 1]], 'Vasculhar porta-malas');
  loot(mb, out, 'L:estaiada2', cx + 50, deckY, cz - 3.5, [['polvora', 1], ['agua', 1], ['cachaca', 1]], 'Vasculhar porta-malas');
  note(mb, out, cx - 10, deckY, cz + 2, 7);
}

// ---------------------------------------------------------------------------
// Encontro dos Rios: ilhota com a estátua do Cabeça de Cuia
function encontro(lm, mb, out, col, rng) {
  const cx = lm.x, cz = lm.z;
  const top = 0.9;
  mb.add('wall', new THREE.CylinderGeometry(11, 14, top - OLD_GROUND + 1, 14), { x: cx, y: (top + OLD_GROUND - 1) / 2, z: cz, color: 0x6a6252 });
  col({ minX: cx - 9, maxX: cx + 9, minZ: cz - 9, maxZ: cz + 9, minY: OLD_GROUND, maxY: top });
  // pedras
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, r = range(rng, 8, 12);
    mb.add('wall', new THREE.IcosahedronGeometry(1, 0), { x: cx + Math.cos(a) * r, y: top - 0.2, z: cz + Math.sin(a) * r, sx: range(rng, 0.6, 1.6), sy: range(rng, 0.4, 1), sz: range(rng, 0.6, 1.6), color: 0x5a5448 });
  }
  // pedestal e estátua do Cabeça de Cuia (lenda do Crispim)
  solid(mb, col, 'wall', cx - 1.6, top, cz - 1.6, cx + 1.6, top + 2.4, cz + 1.6, 0x8a8478);
  const bronze = 0x5a4a32;
  const sy = top + 2.4;
  mb.add('metal', new THREE.CylinderGeometry(0.55, 0.7, 2.6, 10), { x: cx, y: sy + 1.3, z: cz, color: bronze });
  for (const s of [-1, 1]) mb.add('metal', new THREE.CylinderGeometry(0.16, 0.14, 1.9, 6), { x: cx + s * 0.75, y: sy + 1.8, z: cz + 0.2, rz: s * 0.35, rx: -0.3, color: bronze });
  mb.add('metal', new THREE.SphereGeometry(1.5, 16, 12), { x: cx, y: sy + 3.9, z: cz, sy: 1.1, color: bronze });
  mb.add('fungus', new THREE.IcosahedronGeometry(1, 1), { x: cx + 0.9, y: sy + 4.2, z: cz + 0.6, sx: 0.7, sy: 0.4, sz: 0.6, color: 0x8a8a5a });
  // santuário dos Filhos da Cheia: velas e oferendas
  for (let i = 0; i < 24; i++) {
    const a = rng() * Math.PI * 2, r = range(rng, 2.2, 4.5);
    const h = range(rng, 0.1, 0.35);
    mb.add('plain', new THREE.CylinderGeometry(0.04, 0.04, h, 5), { x: cx + Math.cos(a) * r, y: top + h / 2, z: cz + Math.sin(a) * r, color: 0xf0e8d0 });
  }
  out.lights.push({ x: cx, y: top + 1, z: cz + 3, color: 0xffa040, intensity: 10, distance: 16, flicker: true });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    mb.box('wood', cx + Math.cos(a) * 6, top + 1.2, cz + Math.sin(a) * 6, 0.12, 2.4, 0.12, 0x6a5a40);
    mb.box('plain', cx + Math.cos(a) * 6, top + 2.2, cz + Math.sin(a) * 6, 0.6, 0.5, 0.05, 0xd8d0b0, { ry: -a });
  }
  roof(out, cx - 7, cz - 7, cx + 7, cz + 7, top);
  note(mb, out, cx + 2.5, top, cz - 2, 6);
  loot(mb, out, 'L:encontro', cx - 3, top, cz + 2.5, [['municao', 8], ['polvora', 2], ['kit', 1], ['filtro', 2]], 'Vasculhar oferendas');
}
