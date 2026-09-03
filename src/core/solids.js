/**
 * Geração de vértices e pontos notáveis dos sólidos, em coordenadas de mundo.
 *
 * Camada GEOMETRIA. Cada sólido devolve uma lista de pontos ancorados
 * (`anchors`) com id estável, além das arestas para desenho e das medidas
 * derivadas apenas das dimensões reais.
 *
 * A base de todos os sólidos assenta em y = position.y (chão local).
 */

import { add, rotateY, toRadians, v3 } from './vec3.js';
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

/** Distância entre dois âncoras, utilitário para checagens. */
export const anchorDistance = (g, idA, idB) => {
  const a = g.anchors.find((x) => x.id === idA);
  const b = g.anchors.find((x) => x.id === idB);
  return a && b ? distance3D(a.pos, b.pos) : NaN;
};
