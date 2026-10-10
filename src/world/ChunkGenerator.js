// Geração procedural de chunks: cada chunk = um quarteirão de Teresina
// cercado por canais (as antigas ruas). Dividido em duas fases:
//  1) layoutChunk: dados puros (lotes, alturas). Barato e cacheável,
//     usado também para consultar vizinhos (pontes entre quarteirões).
//  2) buildChunk: gera meshes, colliders, loot, spawns.
import * as THREE from 'three';
import { chunkRng, fbm, pick, range, irange, weighted, hash2 } from '../core/rng.js';
import { CHUNK_SIZE as CS, BLOCK_MARGIN as BM, OLD_GROUND, FLOOR_HEIGHT, WORLD_SEED } from '../core/constants.js';
import { riverFactor, urbanDensity, LANDMARKS, dangerAt } from './Geography.js';
import { MeshBuilder } from './MeshBuilder.js';
import { WALL_COLORS } from './Materials.js';
import { buildLandmark } from './Landmarks.js';
import { rollLoot, CONTAINER_TYPES } from '../items/Items.js';
import { NOTES } from '../data/lore.js';

const layoutCache = new Map();

const ALGAE = new THREE.Color(0x3b4630);
const STAIN = new THREE.Color(0x5e4e38);
const tmpC = new THREE.Color();
const tmpD = new THREE.Color();

function mixColor(a, b, t) {
  tmpC.set(a).lerp(b.isColor ? b : tmpD.set(b), t);
  return tmpC.getHex();
}

function splitLots(r, rng, maxSize, out, depth = 0) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  if ((w <= maxSize && d <= maxSize) || depth > 8) { out.push(r); return; }
  const t = 0.35 + rng() * 0.3;
  if (w >= d) {
    const s = r.x0 + w * t;
    splitLots({ ...r, x1: s }, rng, maxSize, out, depth + 1);
    splitLots({ ...r, x0: s }, rng, maxSize, out, depth + 1);
  } else {
    const s = r.z0 + d * t;
    splitLots({ ...r, z1: s }, rng, maxSize, out, depth + 1);
    splitLots({ ...r, z0: s }, rng, maxSize, out, depth + 1);
  }
}

export function landmarkFor(cx, cz) {
  return LANDMARKS.find((l) => Math.floor(l.x / CS) === cx && Math.floor(l.z / CS) === cz) || null;
}

export function layoutChunk(cx, cz) {
  const key = `${cx},${cz}`;
  if (layoutCache.has(key)) return layoutCache.get(key);

  const x0 = cx * CS, z0 = cz * CS;
  const mx = x0 + CS / 2, mz = z0 + CS / 2;
  const rng = chunkRng(cx, cz, WORLD_SEED, 1);
  const rf = riverFactor(mx, mz);
  const landmark = landmarkFor(cx, cz);
  const density = urbanDensity(mx, mz);

  let kind = 'city';
  if (landmark && landmark.id !== 'refugio') kind = 'landmark';
  else if (landmark && landmark.id === 'refugio') kind = 'refugio';
  else if (rf > 0.55) kind = 'river';
  else if (rf > 0.08) kind = 'bank';
  else if (rng() < 0.07) kind = 'plaza';

  const block = { x0: x0 + BM, z0: z0 + BM, x1: x0 + CS - BM, z1: z0 + CS - BM };
  const lots = [];

  if (kind === 'city' || kind === 'bank' || kind === 'refugio') {
    const raw = [];
    const maxSize = 9 + density * 13;
    splitLots(block, rng, maxSize, raw);
    for (const r of raw) {
      const lx = (r.x0 + r.x1) / 2, lz = (r.z0 + r.z1) / 2;
      const lrf = riverFactor(lx, lz);
      if (kind === 'bank' && (lrf > 0.35 || rng() < 0.3)) continue;
      if (kind === 'city' && rng() < 0.07) continue; // terreno baldio: só água
      const groundOff = (fbm(lx * 0.015, lz * 0.015, WORLD_SEED + 5) - 0.5) * 3.2;
      let style = 'house';
      let floors;
      if (kind !== 'bank' && density > 0.55 && rng() < (density - 0.4) * 0.9) {
        style = 'apt';
        floors = irange(rng, 4, 4 + Math.floor(density * 9));
      } else {
        floors = weighted(rng, [[1, 0.2], [2, 0.45], [3, 0.35]]);
        if (kind === 'bank') floors = Math.min(floors, 2);
      }
      const top = Math.round((OLD_GROUND + groundOff + floors * FLOOR_HEIGHT + rng() * 0.3) * 20) / 20;
      const tileRoof = style === 'house' && top < 0.6 && rng() < 0.55;
      lots.push({
        ...r, style, floors, top, tileRoof,
        color: pick(rng, WALL_COLORS),
        edges: {
          w: Math.abs(r.x0 - block.x0) < 0.01, e: Math.abs(r.x1 - block.x1) < 0.01,
          n: Math.abs(r.z0 - block.z0) < 0.01, s: Math.abs(r.z1 - block.z1) < 0.01,
        },
      });
    }
    if (kind === 'refugio') {
      // força um prédio central seguro com laje a +4m para o acampamento
      const cxm = (block.x0 + block.x1) / 2, czm = (block.z0 + block.z1) / 2;
      for (let i = lots.length - 1; i >= 0; i--) {
        const l = lots[i];
        if (l.x1 > cxm - 8.5 && l.x0 < cxm + 8.5 && l.z1 > czm - 8.5 && l.z0 < czm + 8.5) lots.splice(i, 1);
      }
      lots.push({ x0: cxm - 8, z0: czm - 8, x1: cxm + 8, z1: czm + 8, style: 'house', floors: 3, top: 4, tileRoof: false, color: 0xd6b25e, edges: {}, camp: true });
    }
  }

  const layout = { cx, cz, x0, z0, kind, lots, block, rf, density, landmark };
  layoutCache.set(key, layout);
  if (layoutCache.size > 600) layoutCache.delete(layoutCache.keys().next().value);
  return layout;
}

export function roofHeightAt(layout, x, z) {
  let best = null;
  for (const l of layout.lots) {
    if (l.tileRoof) continue;
    if (x >= l.x0 + 0.3 && x <= l.x1 - 0.3 && z >= l.z0 + 0.3 && z <= l.z1 - 0.3) {
      if (best === null || l.top > best) best = l.top;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------

export function buildChunk(cx, cz, materials, persist) {
  const layout = layoutChunk(cx, cz);
  const rng = chunkRng(cx, cz, WORLD_SEED, 2);
  const mb = new MeshBuilder();
  const out = {
    key: `${cx},${cz}`, cx, cz, layout,
    colliders: [], interactables: [], spawns: [], floaters: [], lights: [], wires: [], spores: [],
    veg: { lots: [], hyacinth: [] },
  };
  const col = (c) => { out.colliders.push(c); return c; };

  if (layout.kind === 'landmark') {
    buildLandmark(layout.landmark, layout, mb, out, col, rng);
  }

  for (let i = 0; i < layout.lots.length; i++) {
    buildLot(layout, layout.lots[i], i, mb, out, col, rng, persist);
  }

  if (layout.kind === 'plaza' || layout.kind === 'city' || layout.kind === 'bank' || layout.kind === 'refugio') {
    buildStreets(layout, mb, out, col, rng);
    buildBridges(layout, mb, out, col, rng);
  }
  if (layout.kind === 'plaza') buildPlaza(layout, mb, out, col, rng);
  if (layout.kind === 'river' || layout.kind === 'bank') buildRiverStuff(layout, mb, out, col, rng);

  buildSpawns(layout, out, rng, persist);

  out.group = mb.build(materials);
  return out;
}

// ---------------------------------------------------------------------------

function buildLot(layout, lot, index, mb, out, col, rng, persist) {
  const inset = 0.05;
  const x0 = lot.x0 + inset, x1 = lot.x1 - inset, z0 = lot.z0 + inset, z1 = lot.z1 - inset;
  const w = x1 - x0, d = z1 - z0;
  const top = lot.top;
  const base = lot.color;
  const wallMat = lot.style === 'apt' ? 'facade' : 'wall';
  const bottom = OLD_GROUND - 1;

  // paredes em faixas: lodo submerso, marca da cheia, pintura desbotada
  const segs = [
    [bottom, Math.min(top, 0.15), mixColor(base, ALGAE, 0.7)],
    [0.15, Math.min(top, 0.9), mixColor(base, STAIN, 0.5)],
    [0.9, top, base],
  ];
  for (const [a, b, c] of segs) {
    if (b - a > 0.01) mb.boxMinMax(wallMat, x0, a, z0, x1, b - 0.02, z1, c);
  }

  if (lot.tileRoof) {
    // telhado de telha colonial aparecendo acima/abaixo d'água
    const pitch = Math.min(w, d) * 0.28;
    const ridgeAlongX = w > d;
    const span = (ridgeAlongX ? d : w) + 0.4, len = (ridgeAlongX ? w : d) + 0.4;
    const shape = new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, pitch)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len / 2);
    mb.add('tile', geo, { x: (x0 + x1) / 2, y: top, z: (z0 + z1) / 2, ry: ridgeAlongX ? Math.PI / 2 : 0, color: 0xffffff });
    col({ minX: x0 + 0.6, minZ: z0 + 0.6, maxX: x1 - 0.6, maxZ: z1 - 0.6, minY: bottom, maxY: top + pitch * 0.45 });
    col({ minX: x0, minZ: z0, maxX: x1, maxZ: z1, minY: bottom, maxY: top });
    return;
  }

  // laje
  mb.boxMinMax('roof', x0 - 0.05, top - 0.25, z0 - 0.05, x1 + 0.05, top, z1 + 0.05, mixColor(0xa8a294, base, 0.15));
  col({ minX: x0, minZ: z0, maxX: x1, maxZ: z1, minY: bottom, maxY: top, tag: 'roof' });

  if (top < -0.3) return; // submerso: sem objetos em cima
  out.veg.lots.push({ x0, z0, x1, z1, top, camp: !!lot.camp, apt: lot.style === 'apt' });

  // platibanda baixa (não bloqueia, é só visual)
  if (lot.style === 'apt' || rng() < 0.5) {
    const ph = 0.32, pt = 0.18;
    const pc = mixColor(base, 0x777777, 0.2);
    mb.boxMinMax(wallMat, x0, top, z0, x1, top + ph, z0 + pt, pc);
    mb.boxMinMax(wallMat, x0, top, z1 - pt, x1, top + ph, z1, pc);
    mb.boxMinMax(wallMat, x0, top, z0 + pt, x0 + pt, top + ph, z1 - pt, pc);
    mb.boxMinMax(wallMat, x1 - pt, top, z0 + pt, x1, top + ph, z1 - pt, pc);
  }

  const occupied = []; // retângulos ocupados por props sólidos
  const free = (px, pz, r) => {
    if (px - r < x0 + 0.4 || px + r > x1 - 0.4 || pz - r < z0 + 0.4 || pz + r > z1 - 0.4) return false;
    for (const o of occupied) if (Math.abs(px - o[0]) < r + o[2] && Math.abs(pz - o[1]) < r + o[2]) return false;
    return true;
  };
  const randomSpot = (r, tries = 8) => {
    for (let t = 0; t < tries; t++) {
      const px = range(rng, x0 + r + 0.5, x1 - r - 0.5);
      const pz = range(rng, z0 + r + 0.5, z1 - r - 0.5);
      if (free(px, pz, r)) { occupied.push([px, pz, r]); return [px, pz]; }
    }
    return null;
  };

  if (lot.camp) {
    buildCamp(lot, mb, out, col, occupied);
  }

  // casa de máquinas + antena em prédios
  if (lot.style === 'apt' && w > 6 && d > 6) {
    const s = randomSpot(1.8);
    if (s) {
      const [px, pz] = s;
      mb.box('wall', px, top + 1.3, pz, 3, 2.6, 3, mixColor(base, 0x888888, 0.3));
      col({ minX: px - 1.5, maxX: px + 1.5, minZ: pz - 1.5, maxZ: pz + 1.5, minY: top, maxY: top + 2.6 });
      // caixa d'água sobre a casa de máquinas
      mb.add('plain', new THREE.CylinderGeometry(0.9, 0.85, 1.1, 12), { x: px, y: top + 3.15, z: pz, color: 0x2f6fb0 });
      mb.add('plain', new THREE.CylinderGeometry(0.95, 0.95, 0.12, 12), { x: px, y: top + 3.75, z: pz, color: 0x2a62a0 });
      mb.add('metal', new THREE.CylinderGeometry(0.04, 0.06, 6, 5), { x: px + 1.2, y: top + 5.6, z: pz + 1.2, color: 0x999999 });
    }
  }

  // caixa d'água azul sobre estrutura (casas)
  if (lot.style === 'house' && rng() < 0.55) {
    const s = randomSpot(0.9);
    if (s) {
      const [px, pz] = s;
      const legH = 0.9;
      for (const [ox, oz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
        mb.box('metal', px + ox, top + legH / 2, pz + oz, 0.1, legH, 0.1, 0x777777);
      }
      mb.box('wood', px, top + legH + 0.05, pz, 1.5, 0.1, 1.5, 0xaaaaaa);
      mb.add('plain', new THREE.CylinderGeometry(0.7, 0.62, 0.95, 12), { x: px, y: top + legH + 0.57, z: pz, color: 0x2f6fb0 });
      mb.add('plain', new THREE.CylinderGeometry(0.74, 0.74, 0.1, 12), { x: px, y: top + legH + 1.08, z: pz, color: 0x2a62a0 });
      col({ minX: px - 0.75, maxX: px + 0.75, minZ: pz - 0.75, maxZ: pz + 0.75, minY: top, maxY: top + legH + 1.1 });
    }
  }

  // ar-condicionado / entulho / cadeira de plástico / rede
  const props = irange(rng, 0, 3);
  for (let p = 0; p < props; p++) {
    const kind = weighted(rng, [['ac', 3], ['rubble', 3], ['chair', 2], ['tarp', 1.5], ['hammock', 1], ['barrel', 2], ['crates', 2], ['shrub', lot.camp ? 0 : 4], ['roofTree', lot.camp ? 0 : 1.2]]);
    if (kind === 'ac') {
      const s = randomSpot(0.5); if (!s) continue;
      mb.box('metal', s[0], top + 0.35, s[1], 0.9, 0.7, 0.6, 0xc8c4bc, { ry: rng() * Math.PI });
      col({ minX: s[0] - 0.45, maxX: s[0] + 0.45, minZ: s[1] - 0.45, maxZ: s[1] + 0.45, minY: top, maxY: top + 0.7 });
    } else if (kind === 'rubble') {
      const s = randomSpot(0.8); if (!s) continue;
      for (let k = 0; k < 6; k++) {
        mb.box('wall', s[0] + range(rng, -0.6, 0.6), top + range(rng, 0.05, 0.25), s[1] + range(rng, -0.6, 0.6),
          range(rng, 0.2, 0.6), range(rng, 0.1, 0.35), range(rng, 0.2, 0.6), mixColor(base, 0x666666, 0.5), { ry: rng() * 3, rx: rng() * 0.4 });
      }
    } else if (kind === 'chair') {
      const s = randomSpot(0.4); if (!s) continue;
      // cadeira de plástico branca: o trono do Nordeste
      const ry = rng() * Math.PI * 2;
      const fallen = rng() < 0.3;
      mb.box('plain', s[0], top + (fallen ? 0.25 : 0.42), s[1], 0.45, 0.05, 0.45, 0xe8e8e2, { ry, rz: fallen ? 1.4 : 0 });
      if (!fallen) {
        mb.box('plain', s[0] + Math.sin(ry) * -0.22, top + 0.7, s[1] + Math.cos(ry) * -0.22, 0.45, 0.5, 0.05, 0xe8e8e2, { ry });
        for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
          mb.box('plain', s[0] + ox, top + 0.2, s[1] + oz, 0.05, 0.42, 0.05, 0xe0e0da);
        }
      }
    } else if (kind === 'tarp') {
      const s = randomSpot(1.4); if (!s) continue;
      // lona azul sobre estacas
      mb.box('plain', s[0], top + 1.9, s[1], 2.8, 0.04, 2.4, 0x2d5f9a, { rx: 0.15, ry: rng() * 3 });
      for (const [ox, oz] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) {
        mb.box('wood', s[0] + ox, top + 0.95, s[1] + oz, 0.08, 1.9, 0.08, 0x9a8a70);
      }
    } else if (kind === 'hammock') {
      const s = randomSpot(1.4); if (!s) continue;
      const ry = rng() < 0.5 ? 0 : Math.PI / 2;
      const dx = Math.cos(ry), dz = Math.sin(ry);
      for (const sgn of [-1, 1]) {
        mb.box('wood', s[0] + dx * 1.3 * sgn, top + 0.8, s[1] + dz * 1.3 * sgn, 0.12, 1.6, 0.12, 0x8a7656);
      }
      const hc = pick(rng, [0xb33a3a, 0x3a7ab3, 0xd9a43a, 0x5aa36b]);
      mb.add('plain', new THREE.CylinderGeometry(0.35, 0.35, 2.2, 8, 1, true, 0, Math.PI), {
        x: s[0], y: top + 0.95, z: s[1], rz: Math.PI / 2, ry: -ry, rx: Math.PI, color: hc,
      });
    } else if (kind === 'barrel') {
      const s = randomSpot(0.4); if (!s) continue;
      const tipped = rng() < 0.25;
      mb.add('metal', new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), {
        x: s[0], y: top + (tipped ? 0.3 : 0.45), z: s[1], rz: tipped ? Math.PI / 2 : 0, ry: rng() * 3,
        color: pick(rng, [0x4a6a8a, 0x8a3a2a, 0x5a7a4a, 0x999999]),
      });
      if (!tipped) col({ minX: s[0] - 0.3, maxX: s[0] + 0.3, minZ: s[1] - 0.3, maxZ: s[1] + 0.3, minY: top, maxY: top + 0.9 });
    } else if (kind === 'shrub') {
      const s = randomSpot(0.9); if (!s) continue;
      const n = irange(rng, 3, 7);
      for (let k = 0; k < n; k++) {
        const r = range(rng, 0.35, 0.8);
        mb.add('plant', new THREE.IcosahedronGeometry(1, 1), {
          x: s[0] + range(rng, -0.6, 0.6), y: top + r * 0.6, z: s[1] + range(rng, -0.6, 0.6),
          sx: r, sy: r * range(rng, 0.7, 1.1), sz: r, color: pick(rng, [0x3a5a2a, 0x4a6a30, 0x2f4a22, 0x5a6a35]),
        });
      }
    } else if (kind === 'roofTree') {
      // árvore que brotou na laje rachada
      const s = randomSpot(1.4); if (!s) continue;
      tree(mb, col, rng, s[0], s[1], rng() < 0.7 ? 'mangueira' : 'carnauba', top, 0.45 + rng() * 0.25);
    } else if (kind === 'crates') {
      const s = randomSpot(0.6); if (!s) continue;
      mb.box('wood', s[0], top + 0.35, s[1], 0.7, 0.7, 0.7, 0xbbbbbb, { ry: rng() });
      if (rng() < 0.5) mb.box('wood', s[0] + 0.1, top + 0.95, s[1], 0.5, 0.5, 0.5, 0xcccccc, { ry: rng() });
      col({ minX: s[0] - 0.4, maxX: s[0] + 0.4, minZ: s[1] - 0.4, maxZ: s[1] + 0.4, minY: top, maxY: top + 0.7 });
    }
  }

  // lodo (o fungo) crescendo nas lajes mais baixas e úmidas
  const fungusChance = lot.camp ? 0 : top < 2 ? 0.55 : top < 6 ? 0.25 : 0.08;
  if (rng() < fungusChance) {
    const s = randomSpot(0.8);
    if (s) fungusPatch(mb, rng, s[0], top, s[1], range(rng, 0.6, 1.6));
  }
  // lodo escalando paredes perto da linha d'água
  if (top > 0.5 && rng() < 0.6) {
    const side = irange(rng, 0, 3);
    const t = rng();
    const px = side === 0 ? x0 : side === 1 ? x1 : x0 + w * t;
    const pz = side === 2 ? z0 : side === 3 ? z1 : z0 + d * t;
    wallFungus(mb, rng, px, range(rng, 0.1, Math.min(top - 0.2, 2.5)), pz, side);
  }

  // rampa de entulho saindo do canal até a laje (conecta água e telhado)
  if (top > 0.4 && top < 4.6 && lot.style === 'house' && rng() < 0.28) {
    const e = lot.edges;
    const opts = [];
    if (e.w) opts.push('w'); if (e.e) opts.push('e'); if (e.n) opts.push('n'); if (e.s) opts.push('s');
    if (opts.length) rubbleRamp(mb, col, rng, lot, pick(rng, opts), top);
  }

  // contêineres de loot
  const lootRolls = lot.camp ? 0 : (rng() < 0.42 ? 1 : 0) + (w * d > 140 && rng() < 0.3 ? 1 : 0);
  for (let k = 0; k < lootRolls; k++) {
    const s = randomSpot(0.5);
    if (!s) continue;
    const id = `L:${layout.cx},${layout.cz},${index},${k}`;
    const type = weighted(rng, [['caixote', 3], ['mochila', 2], ['isopor', 2], ['geladeira', 1], ['armario', 1.5]]);
    placeContainer(mb, col, out, rng, id, type, s[0], top, s[1], layout);
  }

  // bilhetes (coletáveis de lore)
  if (rng() < 0.06) {
    const s = randomSpot(0.3);
    if (s) {
      const noteIndex = hash2(layout.cx, layout.cz, index) % NOTES.length;
      placeNote(mb, out, s[0], top, s[1], noteIndex);
    }
  }

  // anotar lajes para spawn de infectados
  if (!lot.camp && top > -0.3) {
    out._roofs = out._roofs || [];
    out._roofs.push({ x0, z0, x1, z1, top, free, occupied });
  }
}

export function fungusPatch(mb, rng, x, y, z, size) {
  const n = irange(rng, 5, 11);
  for (let i = 0; i < n; i++) {
    const r = size * range(rng, 0.15, 0.45);
    const a = rng() * Math.PI * 2, dist = rng() * size * 0.7;
    const c = weighted(rng, [[0x8a8a5a, 3], [0xb88a4a, 2], [0x6a6a3a, 2], [0xd0a868, 1]]);
    mb.add('fungus', new THREE.IcosahedronGeometry(1, 1), {
      x: x + Math.cos(a) * dist, y: y + r * 0.2, z: z + Math.sin(a) * dist,
      sx: r, sy: r * range(rng, 0.35, 0.8), sz: r * range(rng, 0.8, 1.2), ry: rng() * 3, color: c,
    });
  }
  // cogumelos/corpos de frutificação
  for (let i = 0; i < irange(rng, 2, 6); i++) {
    const a = rng() * Math.PI * 2, dist = rng() * size * 0.6;
    const h = range(rng, 0.15, 0.5);
    const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
    mb.add('fungus', new THREE.CylinderGeometry(0.03, 0.05, h, 5), { x: px, y: y + h / 2, z: pz, color: 0xcfc29a, rz: range(rng, -0.3, 0.3) });
    mb.add('fungus', new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), {
      x: px, y: y + h, z: pz, sx: 0.12, sy: 0.08, sz: 0.12, color: 0xc07a3a,
    });
  }
}

function wallFungus(mb, rng, x, y, z, side) {
  const n = irange(rng, 6, 14);
  for (let i = 0; i < n; i++) {
    const r = range(rng, 0.12, 0.45);
    const along = range(rng, -1.2, 1.2), up = range(rng, -0.8, 1.6);
    const px = side <= 1 ? x : x + along;
    const pz = side <= 1 ? z + along : z;
    const flat = side <= 1 ? { sx: r * 0.35, sz: r } : { sx: r, sz: r * 0.35 };
    mb.add('fungus', new THREE.IcosahedronGeometry(1, 1), {
      x: px, y: y + up, z: pz, sy: r * range(rng, 0.7, 1.3), ...flat, color: weighted(rng, [[0x7a7a4a, 3], [0xa87a40, 2], [0x5a5a35, 2]]),
    });
  }
}

function rubbleRamp(mb, col, rng, lot, edge, top) {
  const len = Math.min(6.6, 2.5 + (top + 1.4) * 1.1);
  const width = 2.4;
  const low = -1.5;
  let c;
  if (edge === 'w' || edge === 'e') {
    const zc = range(rng, lot.z0 + width, lot.z1 - width);
    if (lot.z1 - lot.z0 < width * 2 + 0.2) return;
    if (edge === 'w') c = { minX: lot.x0 - len, maxX: lot.x0 + 0.3, ramp: { axis: 'x', h0: low, h1: top } };
    else c = { minX: lot.x1 - 0.3, maxX: lot.x1 + len, ramp: { axis: 'x', h0: top, h1: low } };
    c.minZ = zc - width / 2; c.maxZ = zc + width / 2;
  } else {
    const xc = range(rng, lot.x0 + width, lot.x1 - width);
    if (lot.x1 - lot.x0 < width * 2 + 0.2) return;
    if (edge === 'n') c = { minZ: lot.z0 - len, maxZ: lot.z0 + 0.3, ramp: { axis: 'z', h0: low, h1: top } };
    else c = { minZ: lot.z1 - 0.3, maxZ: lot.z1 + len, ramp: { axis: 'z', h0: top, h1: low } };
    c.minX = xc - width / 2; c.maxX = xc + width / 2;
  }
  c.minY = OLD_GROUND; c.maxY = top;
  col(c);
  // visual: tábuas e destroços em degrau ao longo da rampa
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const h = c.ramp.h0 + (c.ramp.h1 - c.ramp.h0) * t;
    let px, pz, sw, sd;
    if (c.ramp.axis === 'x') {
      px = c.minX + (c.maxX - c.minX) * t; pz = (c.minZ + c.maxZ) / 2; sw = (c.maxX - c.minX) / steps + 0.3; sd = width;
    } else {
      pz = c.minZ + (c.maxZ - c.minZ) * t; px = (c.minX + c.maxX) / 2; sd = (c.maxZ - c.minZ) / steps + 0.3; sw = width;
    }
    const mat = rng() < 0.5 ? 'wood' : 'wall';
    mb.box(mat, px, h - 0.35, pz, sw, 0.7, sd, mat === 'wood' ? 0xa09080 : 0x8a8478, { ry: range(rng, -0.12, 0.12), rx: range(rng, -0.08, 0.08) });
  }
  // pilar de destroços sustentando
  const tx = (c.minX + c.maxX) / 2, tz = (c.minZ + c.maxZ) / 2;
  mb.box('wall', tx, (OLD_GROUND + Math.min(c.ramp.h0, c.ramp.h1)) / 2, tz, c.maxX - c.minX - 0.5, Math.abs(Math.min(c.ramp.h0, c.ramp.h1) - OLD_GROUND), c.maxZ - c.minZ - 0.5, 0x5a5a4a);
}

function placeContainer(mb, col, out, rng, id, type, x, y, z, layout) {
  const def = CONTAINER_TYPES[type];
  const ry = rng() * Math.PI * 2;
  if (type === 'caixote') {
    mb.box('wood', x, y + 0.35, z, 0.9, 0.7, 0.6, 0xd0c0a0, { ry });
  } else if (type === 'mochila') {
    mb.box('plain', x, y + 0.2, z, 0.4, 0.4, 0.25, pick(rng, [0x4a5a3a, 0x6a3a2a, 0x2a3a5a]), { ry, rx: 0.3 });
  } else if (type === 'isopor') {
    mb.box('plain', x, y + 0.22, z, 0.7, 0.44, 0.45, 0xf0f0ea, { ry });
    mb.box('plain', x, y + 0.46, z, 0.72, 0.05, 0.47, 0x3a6ab0, { ry });
  } else if (type === 'geladeira') {
    // geladeira tombada, trazida pela correnteza
    mb.box('plain', x, y + 0.36, z, 1.6, 0.7, 0.7, 0xd8d4c8, { ry });
    mb.box('metal', x, y + 0.72, z, 1.2, 0.04, 0.05, 0x888888, { ry });
  } else {
    mb.box('wood', x, y + 0.7, z, 0.9, 1.4, 0.5, 0x8a6a4a, { ry });
  }
  if (type === 'geladeira' || type === 'armario' || type === 'caixote') {
    col({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, minY: y, maxY: y + (type === 'armario' ? 1.4 : 0.7) });
  }
  const lootRng = chunkRng(layout.cx * 31 + id.length, layout.cz, WORLD_SEED, hash2(x * 10, z * 10, 7) % 1000);
  out.interactables.push({
    id, kind: 'loot', label: `Vasculhar ${def.label}`, x, y: y + 0.5, z, radius: 1.6,
    duration: def.searchTime, loot: rollLoot(lootRng, def.table, dangerAt(x, z)),
  });
}

function placeNote(mb, out, x, y, z, noteIndex) {
  mb.box('plain', x, y + 0.01, z, 0.22, 0.01, 0.3, 0xe8e0c8, { ry: x });
  out.interactables.push({
    id: `N:${noteIndex}`, kind: 'note', note: noteIndex, label: `Ler: ${NOTES[noteIndex].title}`,
    x, y: y + 0.2, z, radius: 1.4, duration: 0,
  });
}

function buildCamp(lot, mb, out, col, occupied) {
  const cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2, top = lot.top;
  // barraca de lona
  mb.box('plain', cx + 3, top + 2.1, cz - 3, 4.5, 0.05, 3.5, 0x2d5f9a, { rx: 0.12 });
  for (const [ox, oz] of [[-2, -1.6], [2, -1.6], [-2, 1.6], [2, 1.6]]) mb.box('wood', cx + 3 + ox, top + 1, cz - 3 + oz, 0.1, 2.1, 0.1, 0x8a7656);
  // rede
  mb.box('wood', cx + 1.2, top + 0.9, cz - 3, 0.12, 1.8, 0.12, 0x8a7656);
  mb.box('wood', cx + 4.8, top + 0.9, cz - 3, 0.12, 1.8, 0.12, 0x8a7656);
  mb.add('plain', new THREE.CylinderGeometry(0.38, 0.38, 3.0, 10, 1, true, 0, Math.PI), { x: cx + 3, y: top + 1.0, z: cz - 3, rz: Math.PI / 2, rx: Math.PI, color: 0xb33a3a });
  // tambor com fogueira
  mb.add('metal', new THREE.CylinderGeometry(0.32, 0.3, 0.9, 12, 1, true), { x: cx - 2, y: top + 0.45, z: cz + 1, color: 0x6a5a4a });
  for (let i = 0; i < 5; i++) mb.box('wood', cx - 2, top + 0.85, cz + 1, 0.5, 0.06, 0.06, 0x3a2a1a, { ry: i * 0.6, rz: 0.2 });
  col({ minX: cx - 2.32, maxX: cx - 1.68, minZ: cz + 0.68, maxZ: cz + 1.32, minY: top, maxY: top + 0.9 });
  out.lights.push({ x: cx - 2, y: top + 1.2, z: cz + 1, color: 0xff8a3a, intensity: 18, distance: 14, flicker: true, fire: true });
  // bancada de trabalho
  mb.box('wood', cx + 2, top + 0.85, cz + 3, 2, 0.1, 0.9, 0xc0a070);
  for (const [ox, oz] of [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]]) mb.box('wood', cx + 2 + ox, top + 0.42, cz + 3 + oz, 0.08, 0.84, 0.08, 0x8a7656);
  mb.box('metal', cx + 1.6, top + 0.98, cz + 3, 0.4, 0.15, 0.25, 0x888888);
  col({ minX: cx + 1, maxX: cx + 3, minZ: cz + 2.55, maxZ: cz + 3.45, minY: top, maxY: top + 0.9 });
  out.interactables.push({ id: 'workbench', kind: 'workbench', label: 'Bancada: salvar o jogo', x: cx + 2, y: top + 1, z: cz + 3, radius: 1.8, duration: 0 });
  // kit inicial
  out.interactables.push({
    id: 'L:start', kind: 'loot', label: 'Vasculhar mochila do acampamento', x: cx - 3, y: top + 0.4, z: cz - 2, radius: 1.6, duration: 1,
    loot: [['pano', 2], ['cachaca', 1], ['municao', 6], ['garrafa', 2], ['farinha', 1], ['agua', 1]],
  });
  mb.box('plain', cx - 3, top + 0.2, cz - 2, 0.4, 0.4, 0.25, 0x5a4a2a, { rx: 0.3 });
  placeNote(mb, out, cx + 2.4, top + 0.91, cz + 3.1, 0);
  occupied.push([cx + 3, cz - 3, 2.5], [cx - 2, cz + 1, 1], [cx + 2, cz + 3, 1.2], [cx - 3, cz - 2, 0.6]);
  out.safeZone = { x: cx, z: cz, r: 10 };
}

// Canais: postes com fiação, carros submersos, destroços boiando
function buildStreets(layout, mb, out, col, rng) {
  const { x0, z0 } = layout;
  // postes ao longo da borda norte e oeste do chunk (cada chunk cuida de duas bordas)
  const poles = [];
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.5) / 3;
    poles.push([x0 + BM * 0.35, z0 + CS * t + range(rng, -3, 3)]);
    poles.push([x0 + CS * t + range(rng, -3, 3), z0 + BM * 0.35]);
  }
  for (const [px, pz] of poles) {
    if (rng() < 0.25) continue;
    const lean = range(rng, -0.12, 0.12);
    const h = 10.5;
    mb.add('wall', new THREE.CylinderGeometry(0.12, 0.18, h, 6), { x: px, y: OLD_GROUND + h / 2, z: pz, rz: lean, rx: range(rng, -0.08, 0.08), color: 0x9a968c });
    const topY = OLD_GROUND + h - 0.4;
    mb.box('wood', px, topY, pz, 1.4, 0.12, 0.12, 0x5a4a3a, { ry: rng() * 3 });
    col({ minX: px - 0.18, maxX: px + 0.18, minZ: pz - 0.18, maxZ: pz + 0.18, minY: OLD_GROUND, maxY: topY });
    out.wires.push([px - lean * 5, topY, pz]);
  }
  // carros submersos (vistos através da água turva)
  for (let i = 0; i < irange(rng, 0, 2); i++) {
    const alongX = rng() < 0.5;
    const px = alongX ? x0 + range(rng, 8, CS - 8) : x0 + range(rng, 1.5, BM * 2 - 1.5);
    const pz = alongX ? z0 + range(rng, 1.5, BM * 2 - 1.5) : z0 + range(rng, 8, CS - 8);
    const c = pick(rng, [0x6a2a2a, 0x2a3a5a, 0x8a8a8a, 0xd0d0c8, 0x2a2a2a]);
    const ry = (alongX ? 0 : Math.PI / 2) + range(rng, -0.3, 0.3);
    mb.box('metal', px, OLD_GROUND + 0.55, pz, 4.2, 0.8, 1.8, c, { ry });
    mb.box('metal', px, OLD_GROUND + 1.2, pz, 2.2, 0.6, 1.6, c, { ry });
  }
  // destroços boiando (animados no World)
  for (let i = 0; i < irange(rng, 1, 4); i++) {
    const alongX = rng() < 0.5;
    const px = alongX ? x0 + range(rng, 0, CS) : x0 + range(rng, 1, BM * 2 - 1);
    const pz = alongX ? z0 + range(rng, 1, BM * 2 - 1) : z0 + range(rng, 0, CS);
    out.floaters.push({ type: weighted(rng, [['plank', 3], ['barrel', 2], ['tire', 1], ['bottle', 2], ['chair', 1]]), x: px, z: pz, ry: rng() * 6, phase: rng() * 6 });
  }
  // aguapé acumulado junto às paredes e nos cantos dos canais
  for (let i = 0; i < irange(rng, 2, 5); i++) {
    const alongX = rng() < 0.5;
    const px = alongX ? x0 + range(rng, 0, CS) : x0 + pick(rng, [1.5, BM * 2 - 1.5]) + range(rng, -1, 1);
    const pz = alongX ? z0 + pick(rng, [1.5, BM * 2 - 1.5]) + range(rng, -1, 1) : z0 + range(rng, 0, CS);
    out.veg.hyacinth.push([px, pz, range(rng, 1.2, 3.5)]);
  }
  // árvores em terrenos baldios / calçadas
  const vacantTree = rng() < 0.35;
  if (vacantTree) {
    const px = x0 + range(rng, 2, BM * 2 - 2);
    const pz = z0 + range(rng, 10, CS - 10);
    tree(mb, col, rng, px, pz);
  }
}

function buildBridges(layout, mb, out, col, rng) {
  // pranchas entre este quarteirão e os vizinhos leste e sul
  const dirs = [[1, 0], [0, 1]];
  for (const [dx, dz] of dirs) {
    if (rng() > 0.6) continue;
    const nb = layoutChunk(layout.cx + dx, layout.cz + dz);
    if (nb.kind === 'river' || nb.kind === 'landmark') continue;
    for (let attempt = 0; attempt < 4; attempt++) {
      const t = range(rng, 0.15, 0.85);
      let ax, az, bx, bz;
      if (dx) {
        az = bz = layout.z0 + BM + (CS - 2 * BM) * t;
        ax = layout.block.x1 - 0.8; bx = nb.block.x0 + 0.8;
      } else {
        ax = bx = layout.x0 + BM + (CS - 2 * BM) * t;
        az = layout.block.z1 - 0.8; bz = nb.block.z0 + 0.8;
      }
      const ha = roofHeightAt(layout, ax, az);
      const hb = roofHeightAt(nb, bx, bz);
      if (ha === null || hb === null || ha < 0.3 || hb < 0.3 || Math.abs(ha - hb) > 3.5) continue;
      plankBridge(mb, col, rng, ax, az, ha, bx, bz, hb, dx ? 'x' : 'z');
      break;
    }
  }
}

function plankBridge(mb, col, rng, ax, az, ha, bx, bz, hb, axis) {
  const width = 1.3;
  const len = axis === 'x' ? bx - ax : bz - az;
  const c = axis === 'x'
    ? { minX: ax, maxX: bx, minZ: az - width / 2, maxZ: az + width / 2, ramp: { axis: 'x', h0: ha, h1: hb } }
    : { minZ: az, maxZ: bz, minX: ax - width / 2, maxX: ax + width / 2, ramp: { axis: 'z', h0: ha, h1: hb } };
  c.minY = Math.min(ha, hb) - 0.2; c.maxY = Math.max(ha, hb);
  col(c);
  const slope = Math.atan2(hb - ha, len);
  const n = Math.ceil(len / 0.32);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const h = ha + (hb - ha) * t - 0.05;
    const plankW = width + range(rng, -0.15, 0.1);
    if (axis === 'x') mb.box('wood', ax + len * t, h, az + range(rng, -0.05, 0.05), 0.28, 0.06, plankW, 0xc8b898, { rz: slope, ry: range(rng, -0.05, 0.05) });
    else mb.box('wood', ax + range(rng, -0.05, 0.05), h, az + len * t, plankW, 0.06, 0.28, 0xc8b898, { rx: -slope, ry: range(rng, -0.05, 0.05) });
  }
  // vigas laterais
  const mid = [(ax + bx) / 2, (ha + hb) / 2 - 0.12, (az + bz) / 2];
  const realLen = Math.hypot(len, hb - ha);
  for (const s of [-1, 1]) {
    if (axis === 'x') mb.box('wood', mid[0], mid[1], mid[2] + s * width * 0.45, realLen, 0.12, 0.12, 0x8a7656, { rz: slope });
    else mb.box('wood', mid[0] + s * width * 0.45, mid[1], mid[2], 0.12, 0.12, realLen, 0x8a7656, { rx: -slope });
  }
  // corda de corrimão num dos lados
  if (rng() < 0.6) {
    const s = rng() < 0.5 ? -1 : 1;
    if (axis === 'x') mb.box('plain', mid[0], mid[1] + 0.95, mid[2] + s * width * 0.5, realLen, 0.03, 0.03, 0xb8a888, { rz: slope });
    else mb.box('plain', mid[0] + s * width * 0.5, mid[1] + 0.95, mid[2], 0.03, 0.03, realLen, 0xb8a888, { rx: -slope });
  }
}

export function tree(mb, col, rng, px, pz, kind, baseY = OLD_GROUND, scale = 1) {
  kind = kind || weighted(rng, [['mangueira', 3], ['carnauba', 2], ['dead', 1]]);
  const G = baseY;
  const range2 = (r, a, b) => range(r, a, b) * scale;
  if (kind === 'mangueira') {
    // mangueira: Teresina, a "Cidade Verde"
    const h = range2(rng, 8, 12);
    mb.add('wood', new THREE.CylinderGeometry(0.25 * scale, 0.45 * scale, h, 7), { x: px, y: G + h / 2, z: pz, color: 0x6a5a48 });
    col({ minX: px - 0.4, maxX: px + 0.4, minZ: pz - 0.4, maxZ: pz + 0.4, minY: G, maxY: G + h - 2 });
    for (let i = 0; i < 6; i++) {
      const r = range2(rng, 1.6, 3);
      mb.add('plant', new THREE.IcosahedronGeometry(1, 1), {
        x: px + range2(rng, -2, 2), y: G + h + range2(rng, -1.5, 1), z: pz + range2(rng, -2, 2),
        sx: r, sy: r * 0.75, sz: r, color: pick(rng, [0x2f4a25, 0x3a5a2a, 0x2a3f20, 0x4a5a2a]),
      });
    }
  } else if (kind === 'carnauba') {
    // carnaúba: a árvore símbolo do Piauí
    const h = range2(rng, 10, 15);
    mb.add('wood', new THREE.CylinderGeometry(0.16, 0.22, h, 6), { x: px, y: G + h / 2, z: pz, color: 0x7a6a58, rz: range(rng, -0.05, 0.05) });
    col({ minX: px - 0.22, maxX: px + 0.22, minZ: pz - 0.22, maxZ: pz + 0.22, minY: G, maxY: G + h });
    const n = irange(rng, 9, 14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.3;
      const tilt = range(rng, 0.3, 1.1);
      mb.add('plant', new THREE.CircleGeometry(1.4 * scale, 9, -0.8, 1.6), {
        x: px + Math.cos(a) * scale, y: G + h + 0.3 - tilt * 0.5, z: pz + Math.sin(a) * scale,
        ry: -a + Math.PI / 2, rx: -Math.PI / 2 + tilt, color: pick(rng, [0x5a7a4a, 0x6a8a55, 0x4a6a3a]),
      });
    }
  } else {
    const h = range(rng, 6, 9);
    mb.add('wood', new THREE.CylinderGeometry(0.12, 0.3, h, 6), { x: px, y: G + h / 2, z: pz, color: 0x4a4038 });
    for (let i = 0; i < 4; i++) {
      mb.add('wood', new THREE.CylinderGeometry(0.04, 0.1, range(rng, 1.5, 3), 4), {
        x: px, y: G + h * range(rng, 0.6, 0.95), z: pz, rz: range(rng, -1.2, 1.2), rx: range(rng, -1.2, 1.2), color: 0x4a4038,
      });
    }
  }
}

function buildPlaza(layout, mb, out, col, rng) {
  // praça alagada: árvores, coreto, bancos submersos
  const { block } = layout;
  for (let i = 0; i < irange(rng, 4, 8); i++) {
    tree(mb, col, rng, range(rng, block.x0, block.x1), range(rng, block.z0, block.z1));
  }
  if (rng() < 0.6) {
    // coreto: plataforma acima da água
    const cx = (block.x0 + block.x1) / 2, cz = (block.z0 + block.z1) / 2;
    const top = 0.8;
    mb.add('wall', new THREE.CylinderGeometry(4, 4, top - OLD_GROUND, 8), { x: cx, y: (top + OLD_GROUND) / 2, z: cz, color: 0xd8d0c0 });
    col({ minX: cx - 3.6, maxX: cx + 3.6, minZ: cz - 3.6, maxZ: cz + 3.6, minY: OLD_GROUND, maxY: top });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      mb.add('wall', new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), { x: cx + Math.cos(a) * 3.5, y: top + 1.3, z: cz + Math.sin(a) * 3.5, color: 0xe8e0d0 });
    }
    mb.add('tile', new THREE.ConeGeometry(4.6, 1.8, 8), { x: cx, y: top + 3.5, z: cz, color: 0xffffff });
    out._roofs = out._roofs || [];
    out._roofs.push({ x0: cx - 3, z0: cz - 3, x1: cx + 3, z1: cz + 3, top, free: () => true, occupied: [] });
    const id = `L:${layout.cx},${layout.cz},coreto`;
    placeContainer(mb, col, out, rng, id, 'mochila', cx + 1, top, cz, layout);
  }
}

function buildRiverStuff(layout, mb, out, col, rng) {
  const { x0, z0 } = layout;
  for (let i = 0; i < irange(rng, 2, 6); i++) out.veg.hyacinth.push([x0 + range(rng, 0, CS), z0 + range(rng, 0, CS), range(rng, 2, 6)]);
  // copas de árvores, cercas e telhados do que um dia foi a margem
  for (let i = 0; i < irange(rng, 0, 3); i++) {
    const px = x0 + range(rng, 4, CS - 4), pz = z0 + range(rng, 4, CS - 4);
    if (riverFactor(px, pz) > 0.8) continue;
    tree(mb, col, rng, px, pz, rng() < 0.6 ? 'carnauba' : 'dead');
  }
  for (let i = 0; i < irange(rng, 0, 3); i++) {
    out.floaters.push({ type: weighted(rng, [['plank', 3], ['barrel', 2], ['tire', 1], ['log', 3]]), x: x0 + range(rng, 0, CS), z: z0 + range(rng, 0, CS), ry: rng() * 6, phase: rng() * 6 });
  }
}

function buildSpawns(layout, out, rng, persist) {
  if (layout.kind === 'refugio') return;
  const mx = layout.x0 + CS / 2, mz = layout.z0 + CS / 2;
  const danger = dangerAt(mx, mz);
  const killed = persist?.killedIn(out.key) || 0;
  const roofs = out._roofs || [];
  let count = Math.round(danger * range(rng, 1, 4)) - killed;
  for (let i = 0; i < count && roofs.length; i++) {
    const r = pick(rng, roofs);
    if (r.x1 - r.x0 < 3 || r.z1 - r.z0 < 3) continue;
    const x = range(rng, r.x0 + 1, r.x1 - 1), z = range(rng, r.z0 + 1, r.z1 - 1);
    const type = rng() < 0.22 + danger * 0.15 ? 'matraca' : 'febril';
    out.spawns.push({ type, x, y: r.top, z });
  }
  // afogados nos canais e rios
  const water = layout.kind === 'river' ? 2 : 1;
  if (rng() < 0.35 * danger * water) {
    const alongX = rng() < 0.5;
    const x = alongX ? layout.x0 + range(rng, 0, CS) : layout.x0 + range(rng, 2, BM * 2 - 2);
    const z = alongX ? layout.z0 + range(rng, 2, BM * 2 - 2) : layout.z0 + range(rng, 0, CS);
    out.spawns.push({ type: 'afogado', x, y: -1.6, z });
  }
  delete out._roofs;
}
