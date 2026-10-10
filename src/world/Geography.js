// Macro-geografia de Teresina pós-Cheia.
// Eixo X: oeste -> leste. Eixo Z: norte -> sul (z negativo = norte).
// O Parnaíba corre a oeste (divisa com Timon/MA) e o Poti a leste,
// curvando para o norte até o Encontro dos Rios, no Poti Velho.
import { fbm } from '../core/rng.js';
import { WORLD_SEED } from '../core/constants.js';

const PARNAIBA = [
  [-430, 2400], [-470, 1400], [-400, 700], [-440, 150], [-420, -400], [-400, -1000], [-360, -1700], [-330, -2400],
];
const POTI = [
  [560, 2400], [470, 1500], [540, 800], [430, 250], [380, -150], [300, -500], [160, -800], [-60, -980], [-380, -1040],
];

export const RIVERS = [
  { name: 'Rio Parnaíba', points: PARNAIBA, halfWidth: 75 },
  { name: 'Rio Poti', points: POTI, halfWidth: 38 },
];

function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < best) best = d;
  }
  return best;
}

/** Retorna 0 fora de rio, 1 no leito profundo, intermediário nas margens. */
export function riverFactor(x, z) {
  let f = 0;
  for (const r of RIVERS) {
    const wobble = (fbm(x * 0.006, z * 0.006, WORLD_SEED + 9) - 0.5) * 40;
    const d = distToPolyline(x, z, r.points) + wobble;
    const v = 1 - (d - r.halfWidth) / 30;
    f = Math.max(f, Math.min(1, Math.max(0, v)));
  }
  return f;
}

export function riverNameAt(x, z) {
  let best = null, bd = Infinity;
  for (const r of RIVERS) {
    const d = distToPolyline(x, z, r.points);
    if (d < bd) { bd = d; best = r; }
  }
  return bd < best.halfWidth + 20 ? best.name : null;
}

// Bairros reais de Teresina, posicionados de forma aproximada
export const DISTRICTS = [
  { name: 'Centro', x: -250, z: 0, density: 1.0, danger: 0.6 },
  { name: 'Marquês', x: -220, z: -320, density: 0.7, danger: 0.6 },
  { name: 'Poti Velho', x: -200, z: -820, density: 0.45, danger: 0.9 },
  { name: 'Mafuá', x: -60, z: -500, density: 0.6, danger: 0.7 },
  { name: 'Ilhotas', x: 150, z: 120, density: 0.75, danger: 0.5 },
  { name: 'Frei Serafim', x: 0, z: -40, density: 0.9, danger: 0.55 },
  { name: 'Vermelha', x: -150, z: 520, density: 0.6, danger: 0.6 },
  { name: 'Piçarra', x: 120, z: 480, density: 0.55, danger: 0.65 },
  { name: 'Cabral', x: -40, z: 280, density: 0.65, danger: 0.55 },
  { name: 'Monte Castelo', x: 0, z: 900, density: 0.5, danger: 0.75 },
  { name: 'Jockey', x: 760, z: 50, density: 0.6, danger: 0.6 },
  { name: 'Fátima', x: 700, z: -350, density: 0.55, danger: 0.6 },
  { name: 'São Cristóvão', x: 800, z: 450, density: 0.5, danger: 0.7 },
  { name: 'Timon (MA)', x: -800, z: 0, density: 0.35, danger: 0.85 },
];

export function districtAt(x, z) {
  let best = DISTRICTS[0], bd = Infinity;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}

/** Densidade urbana 0..1 (quantos andares, quão cheio o quarteirão). */
export function urbanDensity(x, z) {
  // média ponderada pela distância dos bairros próximos
  let sum = 0, wsum = 0;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    const w = 1 / (1 + (dist / 250) ** 2);
    sum += d.density * w;
    wsum += w;
  }
  const n = fbm(x * 0.01, z * 0.01, WORLD_SEED + 3);
  return Math.min(1, Math.max(0, (sum / wsum) * (0.6 + n * 0.8)));
}

export function dangerAt(x, z) {
  return districtAt(x, z).danger;
}

// Marcos especiais (landmarks) que substituem a geração normal do chunk.
export const LANDMARKS = [
  { id: 'refugio', name: 'Refúgio da Praça da Bandeira', x: -268, z: 20 },
  { id: 'catedral', name: 'Catedral de N. S. das Dores', x: -300, z: -40 },
  { id: 'estaiada', name: 'Ponte Estaiada', x: 380, z: -130 },
  { id: 'encontro', name: 'Encontro dos Rios', x: -330, z: -990 },
];

export const PLAYER_START = { x: -270, z: 20 };
