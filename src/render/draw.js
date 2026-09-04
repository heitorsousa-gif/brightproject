/**
 * Auxiliares de RENDERIZAÇÃO: conversão de geometria pura em objetos Three.js.
 * Este módulo não calcula medidas — apenas desenha o que a camada geométrica
 * já resolveu.
 *
 * As construções usam Line2 (linha com espessura em pixels): a espessura de
 * `THREE.Line` é sempre 1 px na maioria das placas de vídeo, o que deixava as
 * medidas quase invisíveis sobre a cena.
 */

import * as THREE from 'three';
import { Line2 } from 'three/addons/Line2.js';
import { LineGeometry } from 'three/addons/LineGeometry.js';
import { LineMaterial } from 'three/addons/LineMaterial.js';
import { add, angleBetween, cross, normalize, scale, sub, v3 } from '../core/vec3.js';

export const toVector3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

/* Resolução compartilhada por todos os materiais de linha (px). */
const resolution = new THREE.Vector2(1, 1);
export const setLineResolution = (width, height) => resolution.set(width, height);

/**
 * Material de linha espessa.
 * `onTop` mantém a construção visível mesmo dentro de um sólido, o que é o que
 * permite ver a seção da pirâmide ou o raio solar atravessando o prédio.
 */
export function lineMaterial(
  color,
  { dashed = false, width = 3, opacity = 1, onTop = true } = {},
) {
  const material = new LineMaterial({
    color,
    linewidth: width,
    worldUnits: false,
    dashed,
    dashSize: 0.8,
    gapSize: 0.5,
    transparent: opacity < 1,
    opacity,
    alphaToCoverage: false,
  });
  material.resolution = resolution;
  material.depthTest = !onTop;
  material.depthWrite = !onTop;
  return material;
}

/** Polilinha espessa a partir de pontos {x,y,z}. */
export function makeLine(points, material) {
  const flat = [];
  for (const p of points) flat.push(p.x, p.y, p.z);
  const geometry = new LineGeometry();
  geometry.setPositions(flat);
  const line = new Line2(geometry, material);
  line.computeLineDistances();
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
 * Usa rotação de Rodrigues entre as direções reais, sem aproximações visuais.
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

/** Setor preenchido do ângulo, para o arco não passar despercebido. */
export function angleSector(vertex, arcPoints, color, opacity = 0.28) {
  if (arcPoints.length < 2) return null;
  const positions = [];
  for (let i = 0; i < arcPoints.length - 1; i++) {
    positions.push(vertex.x, vertex.y, vertex.z);
    positions.push(arcPoints[i].x, arcPoints[i].y, arcPoints[i].z);
    positions.push(arcPoints[i + 1].x, arcPoints[i + 1].y, arcPoints[i + 1].z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    }),
  );
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Preenchimento translúcido de um polígono qualquer no espaço (leque de
 * triângulos a partir do primeiro vértice), usado pela ferramenta de área.
 */
export function areaPatch(points, color, opacity = 0.22) {
  if (points.length < 3) return null;
  const positions = [];
  for (let i = 1; i < points.length - 1; i++) {
    for (const p of [points[0], points[i], points[i + 1]]) positions.push(p.x, p.y, p.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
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
  return mesh;
}

/** Polígono horizontal preenchido (sombras, planos do chão). */
export function makeGroundPolygon(points, color, opacity = 0.35, y = 0.02) {
  if (points.length < 3) return null;
  /* O contorno vem em (x, z); a forma é construída no plano XY e girada 90° em
     torno de X, o que leva (x, z, 0) para (x, 0, z). Um espelhamento extra em Z
     colocava o preenchimento do outro lado do eixo, aparecendo como uma segunda
     sombra ao lado da sombra verdadeira. */
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.z)));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(Math.PI / 2);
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
  const corners = [v3(a.x, 0, a.z), v3(b.x, 0, b.z), v3(b.x, height, b.z), v3(a.x, height, a.z)];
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

/** Marca de ângulo reto (quadradinho) no vértice entre as direções dadas. */
export function rightAngleMark(vertex, dirA, dirC, size) {
  const a = scale(normalize(dirA), size);
  const c = scale(normalize(dirC), size);
  return [add(vertex, a), add(vertex, add(a, c)), add(vertex, c)];
}

/**
 * Cota de régua: linha de medida deslocada para o lado, com as marcas nas
 * pontas e as linhas de chamada até os pontos medidos.
 *
 * O deslocamento é perpendicular ao segmento e afastado da câmera, para a cota
 * não ficar em cima do próprio objeto.
 */
export function rulerDimension(a, b, cameraPosition, offset) {
  const dir = sub(b, a);
  const len = Math.hypot(dir.x, dir.y, dir.z);
  if (len < 1e-6) return null;
  const u = scale(dir, 1 / len);

  // Direção perpendicular ao segmento, no plano que contém a câmera.
  const toCamera = normalize(sub(cameraPosition, a));
  let side = cross(cross(u, toCamera), u);
  if (Math.hypot(side.x, side.y, side.z) < 1e-6) side = v3(0, 1, 0);
  side = normalize(side);

  const off = scale(side, offset);
  const a2 = add(a, off);
  const b2 = add(b, off);
  const tick = scale(side, offset * 0.22);

  return {
    line: [a2, b2],
    ticks: [
      [sub(a2, tick), add(a2, tick)],
      [sub(b2, tick), add(b2, tick)],
    ],
    leaders: [
      [a, add(a2, scale(side, offset * 0.12))],
      [b, add(b2, scale(side, offset * 0.12))],
    ],
    mid: { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2, z: (a2.z + b2.z) / 2 },
  };
}
