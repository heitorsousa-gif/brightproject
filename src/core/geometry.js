/**
 * Núcleo geométrico: medidas, projeções, interseções e trigonometria.
 *
 * Camada GEOMETRIA / CÁLCULOS. Todas as funções são puras e recebem apenas
 * pontos e vetores ({x,y,z}). Nenhum valor é pré-programado: tudo deriva das
 * coordenadas reais recebidas.
 *
 * Convenção da cena: Y é o eixo vertical, o plano do chão é y = 0,
 * X e Z formam o plano horizontal.
 */

import {
  add,
  angleBetween,
  cross,
  dot,
  distance as dist3,
  length,
  lengthSq,
  normalize,
  scale,
  sub,
  toDegrees,
  toRadians,
  v3,
} from './vec3.js';

export const EPS = 1e-10;

/* ------------------------------------------------------------------ */
/* Distâncias                                                          */
/* ------------------------------------------------------------------ */

/** Distância euclidiana 3D entre dois pontos. */
export const distance3D = (a, b) => dist3(a, b);

/** Distância medida apenas no plano horizontal XZ. */
export const horizontalDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Diferença de altura (b.y - a.y). */
export const verticalDelta = (a, b) => b.y - a.y;

/** Conjunto completo de medidas entre dois pontos. */
export function measureBetween(a, b) {
  return {
    distance3D: distance3D(a, b),
    horizontal: horizontalDistance(a, b),
    vertical: verticalDelta(a, b),
    direction: normalize(sub(b, a)),
    elevationDeg: elevationAngleDeg(a, b),
    azimuthDeg: azimuthDeg(sub(b, a)),
  };
}

/* ------------------------------------------------------------------ */
/* Ângulos                                                             */
/* ------------------------------------------------------------------ */

/** Ângulo entre dois vetores em graus. */
export const angleBetweenDeg = (u, v) => toDegrees(angleBetween(u, v));

/**
 * Ângulo ABC (vértice em B), em graus.
 * u = A - B, v = C - B, ângulo = atan2(|u×v|, u·v).
 */
export function angleAtVertexDeg(a, b, c) {
  return angleBetweenDeg(sub(a, b), sub(c, b));
}

/**
 * Ângulo de elevação da direção from → to, em graus.
 * Positivo quando `to` está acima de `from`. Vertical puro retorna ±90.
 */
export function elevationAngleDeg(from, to) {
  const d = sub(to, from);
  const horiz = Math.hypot(d.x, d.z);
  return toDegrees(Math.atan2(d.y, horiz));
}

/**
 * Azimute da componente horizontal de um vetor, em graus.
 * Convenção de bússola: 0° = Norte (-Z), 90° = Leste (+X), sentido horário.
 */
export function azimuthDeg(dir) {
  const a = toDegrees(Math.atan2(dir.x, -dir.z));
  return (a + 360) % 360;
}

/* ------------------------------------------------------------------ */
/* Projeções                                                           */
/* ------------------------------------------------------------------ */

/** Projeção vertical de um ponto sobre o plano do chão (y = groundY). */
export const projectToGround = (p, groundY = 0) => v3(p.x, groundY, p.z);

/**
 * Projeção ortogonal de um ponto sobre a reta AB.
 * Retorna { point, t, distance }, onde t é o parâmetro em A + t·(B-A).
 */
export function projectPointOnLine(p, a, b) {
  const ab = sub(b, a);
  const denom = lengthSq(ab);
  if (denom < EPS) return { point: { ...a }, t: 0, distance: dist3(p, a) };
  const t = dot(sub(p, a), ab) / denom;
  const point = add(a, scale(ab, t));
  return { point, t, distance: dist3(p, point) };
}

/** Distância de um ponto à reta AB. */
export const distancePointLine = (p, a, b) => projectPointOnLine(p, a, b).distance;

/**
 * Distância de um ponto ao segmento AB (t limitado a [0,1]).
 */
export function distancePointSegment(p, a, b) {
  const { t } = projectPointOnLine(p, a, b);
  const tc = Math.min(1, Math.max(0, t));
  return dist3(p, add(a, scale(sub(b, a), tc)));
}

/** Plano definido por um ponto e uma normal (normalizada na criação). */
export function makePlane(point, normal) {
  return { point: { ...point }, normal: normalize(normal) };
}

/** Plano do chão y = groundY. */
export const groundPlane = (groundY = 0) => makePlane(v3(0, groundY, 0), v3(0, 1, 0));

/**
 * Plano vertical que contém a reta AB (normal horizontal perpendicular a AB).
 * Retorna null quando A e B têm a mesma projeção horizontal.
 */
export function verticalPlaneThrough(a, b) {
  const horiz = v3(b.x - a.x, 0, b.z - a.z);
  if (length(horiz) < EPS) return null;
  const normal = cross(horiz, v3(0, 1, 0));
  return makePlane(a, normal);
}

/** Distância com sinal de um ponto ao plano. */
export const signedDistanceToPlane = (p, plane) => dot(sub(p, plane.point), plane.normal);

/** Projeção ortogonal de um ponto sobre um plano. */
export function projectPointOnPlane(p, plane) {
  return sub(p, scale(plane.normal, signedDistanceToPlane(p, plane)));
}

/**
 * Interseção de um raio (origem + t·direção, t ≥ 0) com um plano.
 * Retorna { point, t } ou null se o raio for paralelo ou apontar para longe.
 */
export function rayPlaneIntersection(origin, direction, plane) {
  const denom = dot(direction, plane.normal);
  if (Math.abs(denom) < EPS) return null;
  const t = dot(sub(plane.point, origin), plane.normal) / denom;
  if (t < 0) return null;
  return { point: add(origin, scale(direction, t)), t };
}

/**
 * Vetor unitário perpendicular a `dir` contido no plano horizontal.
 * Base para a ferramenta "perpendicular".
 */
export function horizontalPerpendicular(dir) {
  const h = v3(dir.x, 0, dir.z);
  if (length(h) < EPS) return v3(1, 0, 0);
  return normalize(v3(-h.z, 0, h.x));
}

/**
 * Reta paralela a AB passando por P: retorna dois pontos que definem o
 * segmento paralelo com o mesmo comprimento de AB.
 */
export function parallelThrough(p, a, b) {
  const ab = sub(b, a);
  return { start: { ...p }, end: add(p, ab) };
}

/**
 * Reta perpendicular a AB passando por P, no plano definido por A, B e P.
 * Retorna { foot, start, end } onde foot é o pé da perpendicular.
 */
export function perpendicularThrough(p, a, b) {
  const { point: foot } = projectPointOnLine(p, a, b);
  return { foot, start: { ...p }, end: foot };
}

/* ------------------------------------------------------------------ */
/* Triângulos                                                          */
/* ------------------------------------------------------------------ */

export function triangleMetrics(a, b, c) {
  const ab = dist3(a, b);
  const bc = dist3(b, c);
  const ca = dist3(c, a);
  const areaVec = cross(sub(b, a), sub(c, a));
  return {
    sides: { AB: ab, BC: bc, CA: ca },
    perimeter: ab + bc + ca,
    area: length(areaVec) / 2,
    angles: {
      A: angleAtVertexDeg(b, a, c),
      B: angleAtVertexDeg(a, b, c),
      C: angleAtVertexDeg(a, c, b),
    },
    normal: length(areaVec) < EPS ? v3(0, 1, 0) : normalize(areaVec),
  };
}

/* ------------------------------------------------------------------ */
/* Trigonometria aplicada                                              */
/* ------------------------------------------------------------------ */

/** h = d · tan(θ) — altura a partir da distância horizontal e do ângulo. */
export const heightFromAngle = (horizontal, elevationDeg) =>
  horizontal * Math.tan(toRadians(elevationDeg));

/** θ = arctan(h / d) — ângulo de elevação a partir de altura e distância. */
export const angleFromHeight = (height, horizontal) =>
  toDegrees(Math.atan2(height, horizontal));

/** d = h / tan(θ) — distância horizontal (ex.: comprimento de sombra). */
export function horizontalFromHeight(height, elevationDeg) {
  const t = Math.tan(toRadians(elevationDeg));
  if (Math.abs(t) < EPS) return Infinity;
  return height / t;
}

/* ------------------------------------------------------------------ */
/* Erro                                                                */
/* ------------------------------------------------------------------ */

export const absoluteError = (computed, actual) => Math.abs(computed - actual);

export function percentError(computed, actual) {
  if (actual === 0) return computed === 0 ? 0 : Infinity;
  return (Math.abs(computed - actual) / Math.abs(actual)) * 100;
}

/* ------------------------------------------------------------------ */
/* Utilidades planares                                                 */
/* ------------------------------------------------------------------ */

/**
 * Fecho convexo (monotone chain) em um plano coordenado.
 * `axes` diz quais componentes formam o plano: ['x','z'] para o chão,
 * ['x','y'] para a vista de frente. Os pontos devolvidos são os originais,
 * com todas as coordenadas preservadas.
 */
export function convexHull2D(points, axes = ['x', 'z']) {
  const [u, v] = axes;
  if (points.length < 3) return points.map((p) => ({ ...p }));
  const pts = points
    .map((p) => ({ ...p }))
    .sort((p, q) => (p[u] === q[u] ? p[v] - q[v] : p[u] - q[u]));
  const cross2 = (o, a, b) => (a[u] - o[u]) * (b[v] - o[v]) - (a[v] - o[v]) * (b[u] - o[u]);

  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Fecho convexo no plano do chão (XZ), usado pelas sombras. */
export const convexHullXZ = (points) => convexHull2D(points, ['x', 'z']);

/** Fecho convexo na vista de frente (XY), usado pela silhueta do modo 2D. */
export const convexHullXY = (points) => convexHull2D(points, ['x', 'y']);

/**
 * Área de um polígono qualquer no espaço, pela fórmula de Newell.
 * Vale para polígonos planos; `planarityDeviation` mede o quanto o contorno
 * foge de um plano, para a interface avisar quando a conta não se aplica.
 */
export function polygonArea3D(points) {
  if (points.length < 3) return 0;
  let normal = v3(0, 0, 0);
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    normal = add(normal, cross(a, b));
  }
  return length(normal) / 2;
}

/** Perímetro de um polígono fechado. */
export function polygonPerimeter(points) {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    total += dist3(points[i], points[(i + 1) % points.length]);
  }
  return total;
}

/**
 * Maior distância dos vértices ao plano médio do polígono.
 * Zero significa que os pontos são coplanares.
 */
export function planarityDeviation(points) {
  if (points.length < 4) return 0;
  const [a, b, c] = points;
  const normal = cross(sub(b, a), sub(c, a));
  if (length(normal) < EPS) return Infinity;
  const plane = makePlane(a, normal);
  return Math.max(...points.map((p) => Math.abs(signedDistanceToPlane(p, plane))));
}

/** Área de um polígono no plano XZ (valor absoluto, fórmula do shoelace). */
export function polygonAreaXZ(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) / 2;
}
