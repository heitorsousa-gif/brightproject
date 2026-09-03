/**
 * Auxiliares de RENDERIZAÇÃO: conversão de geometria pura em objetos Three.js.
 * Este módulo não calcula medidas — apenas desenha o que a camada geométrica
 * já resolveu.
 */

import * as THREE from 'three';
import { add, cross, normalize, scale, sub, toRadians, v3 } from '../core/vec3.js';
import { angleBetween } from '../core/vec3.js';

export const toVector3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

/**
 * Materiais das construções. `depthTest: false` mantém segmentos, arcos e raios
 * visíveis mesmo quando passam por dentro de um sólido — é o que permite ver a
 * seção da pirâmide e o raio solar atravessando o prédio.
 */
export function lineMaterial(color, { dashed = false, width = 1, opacity = 1, onTop = true } = {}) {
  const common = {
    color,
    transparent: opacity < 1,
    opacity,
    depthTest: !onTop,
    depthWrite: !onTop,
  };
  return dashed
    ? new THREE.LineDashedMaterial({ ...common, dashSize: 0.6, gapSize: 0.35 })
    : new THREE.LineBasicMaterial({ ...common, linewidth: width });
}

/** Polilinha a partir de pontos {x,y,z}. */
export function makeLine(points, material) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(toVector3));
  const line = new THREE.Line(geometry, material);
  if (material.isLineDashedMaterial) line.computeLineDistances();
  line.renderOrder = 3;
  return line;
}

/** Polilinha fechada. */
export function makeLoop(points, material) {
  if (points.length < 2) return null;
  return makeLine([...points, points[0]], material);
}

/**
 * Arco do ângulo ABC desenhado no plano definido pelos dois braços.
 * Usa interpolação esférica real entre as direções, sem aproximações visuais.
 */
export function angleArcPoints(vertex, dirA, dirC, radius, segments = 48) {
  const n = cross(dirA, dirC);
  if (Math.hypot(n.x, n.y, n.z) < 1e-9) return [];
  const axis = normalize(n);
  const total = angleBetween(dirA, dirC);
  const pts = [];
  const a = normalize(dirA);
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * total;
    // Rotação de Rodrigues do vetor `a` em torno de `axis` pelo ângulo t.
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    const term1 = scale(a, cosT);
    const term2 = scale(cross(axis, a), sinT);
    const term3 = scale(axis, (axis.x * a.x + axis.y * a.y + axis.z * a.z) * (1 - cosT));
    const dir = add(add(term1, term2), term3);
    pts.push(add(vertex, scale(dir, radius)));
  }
  return pts;
}

/** Polígono horizontal preenchido (sombras, planos do chão). */
export function makeGroundPolygon(points, color, opacity = 0.35, y = 0.02) {
  if (points.length < 3) return null;
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.z)));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(Math.PI / 2);
  geometry.scale(1, 1, -1);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Retângulo vertical (plano de construção) contendo os pontos A e B,
 * do chão até a altura informada.
 */
export function makeVerticalPlane(a, b, height, color, opacity = 0.16) {
  const corners = [
    v3(a.x, 0, a.z),
    v3(b.x, 0, b.z),
    v3(b.x, height, b.z),
    v3(a.x, height, a.z),
  ];
  const geometry = new THREE.BufferGeometry();
  const verts = new Float32Array([
    corners[0].x, corners[0].y, corners[0].z,
    corners[1].x, corners[1].y, corners[1].z,
    corners[2].x, corners[2].y, corners[2].z,
    corners[0].x, corners[0].y, corners[0].z,
    corners[2].x, corners[2].y, corners[2].z,
    corners[3].x, corners[3].y, corners[3].z,
  ]);
  geometry.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.renderOrder = 2;
  return { mesh, corners };
}

/** Marca de ângulo reto (quadradinho) no vértice B entre as direções dadas. */
export function rightAngleMark(vertex, dirA, dirC, size) {
  const a = scale(normalize(dirA), size);
  const c = scale(normalize(dirC), size);
  return [add(vertex, a), add(vertex, add(a, c)), add(vertex, c)];
}

/** Linha de cota deslocada lateralmente, com marcas nas extremidades. */
export function dimensionLine(a, b, offsetDir, offset, tick = 0.4) {
  const off = scale(normalize(offsetDir), offset);
  const a2 = add(a, off);
  const b2 = add(b, off);
  const t = scale(normalize(offsetDir), tick);
  return {
    main: [a2, b2],
    ticks: [
      [sub(a2, t), add(a2, t)],
      [sub(b2, t), add(b2, t)],
    ],
    extensions: [
      [a, a2],
      [b, b2],
    ],
    mid: { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2, z: (a2.z + b2.z) / 2 },
  };
}

export { toRadians };
