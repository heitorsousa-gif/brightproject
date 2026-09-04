/**
 * Geração de vértices e pontos notáveis dos sólidos, em coordenadas de mundo.
 *
 * Camada GEOMETRIA. Cada sólido devolve uma lista de pontos ancorados
 * (`anchors`) com id estável, além das arestas para desenho e das medidas
 * derivadas apenas das dimensões reais.
 *
 * A base de todos os sólidos assenta em y = position.y (chão local).
 */

import { add, cross as crossVec, normalize as normalizeVec, rotateY, toRadians, v3 } from './vec3.js';
import { distance3D } from './geometry.js';

const place = (local, position, rotationDeg) =>
  add(rotateY(local, toRadians(rotationDeg)), position);

/**
 * Prisma retangular ("prédio").
 * params: { width, depth, height, position:{x,y,z}, rotation (graus) }
 */
export function buildingGeometry(params) {
  const { width: w, depth: d, height: h, position, rotation } = params;
  const hw = w / 2;
  const hd = d / 2;
  const local = [
    v3(-hw, 0, -hd),
    v3(hw, 0, -hd),
    v3(hw, 0, hd),
    v3(-hw, 0, hd),
    v3(-hw, h, -hd),
    v3(hw, h, -hd),
    v3(hw, h, hd),
    v3(-hw, h, hd),
  ];
  const world = local.map((p) => place(p, position, rotation));
  const names = ['B1', 'B2', 'B3', 'B4', 'T1', 'T2', 'T3', 'T4'];

  const anchors = world.map((p, i) => ({
    id: `building:v${i}`,
    name: names[i],
    pos: p,
    role: i < 4 ? 'base' : 'topo',
  }));
  anchors.push({
    id: 'building:centerBase',
    name: 'Cb',
    pos: place(v3(0, 0, 0), position, rotation),
    role: 'centro da base',
  });
  anchors.push({
    id: 'building:centerTop',
    name: 'Ct',
    pos: place(v3(0, h, 0), position, rotation),
    role: 'centro do topo',
  });

  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  return {
    id: 'building',
    kind: 'box',
    vertices: world,
    edges,
    anchors,
    metrics: {
      largura: w,
      profundidade: d,
      altura: h,
      'área da base': w * d,
      volume: w * d * h,
      'diagonal do topo': Math.hypot(w, d),
      'diagonal espacial': Math.hypot(w, d, h),
    },
  };
}

/**
 * Pirâmide de base quadrada.
 * params: { base, height, position, rotation }
 */
export function pyramidGeometry(params) {
  const { base: a, height: h, position, rotation } = params;
  const ha = a / 2;
  const localBase = [v3(-ha, 0, -ha), v3(ha, 0, -ha), v3(ha, 0, ha), v3(-ha, 0, ha)];
  const localApex = v3(0, h, 0);
  const world = localBase.map((p) => place(p, position, rotation));
  const apex = place(localApex, position, rotation);
  const centerBase = place(v3(0, 0, 0), position, rotation);
  const names = ['P1', 'P2', 'P3', 'P4'];

  const anchors = world.map((p, i) => ({
    id: `pyramid:v${i}`,
    name: names[i],
    pos: p,
    role: 'vértice da base',
  }));
  anchors.push({ id: 'pyramid:apex', name: 'V', pos: apex, role: 'ápice' });
  anchors.push({ id: 'pyramid:center', name: 'O', pos: centerBase, role: 'centro da base' });
  for (let i = 0; i < 4; i++) {
    const p = world[i];
    const q = world[(i + 1) % 4];
    anchors.push({
      id: `pyramid:mid${i}`,
      name: `M${i + 1}`,
      pos: v3((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2),
      role: 'ponto médio de aresta da base',
    });
  }

  const vertices = [...world, apex];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [0, 4], [1, 4], [2, 4], [3, 4],
  ];

  const apothem = Math.hypot(h, a / 2); // apótema da face lateral
  const lateralEdge = Math.hypot(h, (a * Math.SQRT2) / 2);

  return {
    id: 'pyramid',
    kind: 'pyramid',
    vertices,
    edges,
    anchors,
    apex,
    centerBase,
    metrics: {
      'lado da base': a,
      altura: h,
      'apótema da base': a / 2,
      'apótema lateral': apothem,
      'aresta lateral': lateralEdge,
      'diagonal da base': a * Math.SQRT2,
      'inclinação da face (°)': (Math.atan2(h, a / 2) * 180) / Math.PI,
      'inclinação da aresta (°)': (Math.atan2(h, (a * Math.SQRT2) / 2) * 180) / Math.PI,
      'área da base': a * a,
      'área lateral': 2 * a * apothem,
      volume: (a * a * h) / 3,
    },
  };
}

/**
 * Esfera apoiada no chão: o centro fica a uma altura igual ao raio.
 * params: { radius, position, rotation (ignorado) }
 *
 * `silhouette(direction)` devolve o círculo máximo perpendicular a uma
 * direção — é ele que gera a sombra exata da esfera, já que uma esfera não
 * tem vértices para projetar.
 */
export function sphereGeometry(params) {
  const { radius: r, position } = params;
  const center = v3(position.x, position.y + r, position.z);

  const anchors = [
    { id: 'sphere:center', name: 'O', pos: center, role: 'centro' },
    { id: 'sphere:top', name: 'T', pos: v3(center.x, center.y + r, center.z), role: 'topo' },
    { id: 'sphere:bottom', name: 'P', pos: v3(center.x, position.y, center.z), role: 'apoio no chão' },
    { id: 'sphere:east', name: 'E', pos: v3(center.x + r, center.y, center.z), role: 'equador (leste)' },
    { id: 'sphere:west', name: 'W', pos: v3(center.x - r, center.y, center.z), role: 'equador (oeste)' },
    { id: 'sphere:north', name: 'N', pos: v3(center.x, center.y, center.z - r), role: 'equador (norte)' },
    { id: 'sphere:south', name: 'S', pos: v3(center.x, center.y, center.z + r), role: 'equador (sul)' },
  ];

  // Amostras do equador servem de "vértices" para o contorno em vista 2D.
  const vertices = [];
  const SAMPLES = 48;
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / SAMPLES) * Math.PI * 2;
    vertices.push(v3(center.x + r * Math.cos(t), center.y + r * Math.sin(t), center.z));
  }

  return {
    id: 'sphere',
    kind: 'sphere',
    center,
    radius: r,
    vertices,
    edges: [],
    anchors,
    /** Círculo máximo perpendicular a `direction`, amostrado. */
    silhouette(direction, samples = 48) {
      const d = direction;
      const len = Math.hypot(d.x, d.y, d.z);
      if (len < 1e-12) return vertices;
      const n = { x: d.x / len, y: d.y / len, z: d.z / len };
      // Duas direções perpendiculares a n.
      const helper = Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
      const u = normalizeVec(crossVec(n, helper));
      const w = normalizeVec(crossVec(n, u));
      const pts = [];
      for (let i = 0; i < samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        pts.push(
          v3(
            center.x + r * (u.x * Math.cos(t) + w.x * Math.sin(t)),
            center.y + r * (u.y * Math.cos(t) + w.y * Math.sin(t)),
            center.z + r * (u.z * Math.cos(t) + w.z * Math.sin(t)),
          ),
        );
      }
      return pts;
    },
    metrics: {
      raio: r,
      diâmetro: 2 * r,
      'comprimento do equador': 2 * Math.PI * r,
      'área da superfície': 4 * Math.PI * r * r,
      'área do círculo máximo': Math.PI * r * r,
      volume: (4 / 3) * Math.PI * r ** 3,
    },
  };
}

/** Distância entre dois âncoras, utilitário para checagens. */
export const anchorDistance = (g, idA, idB) => {
  const a = g.anchors.find((x) => x.id === idA);
  const b = g.anchors.find((x) => x.id === idB);
  return a && b ? distance3D(a.pos, b.pos) : NaN;
};
