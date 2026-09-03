/**
 * Geometria solar: direção do Sol, raios e projeção de sombras.
 *
 * Camada GEOMETRIA / CÁLCULOS — sem qualquer dependência de renderização.
 * Toda sombra é obtida pela interseção do raio de luz com o plano do chão.
 *
 * Convenções:
 *   elevação (θ): 0° no horizonte, 90° no zênite;
 *   azimute (α): 0° = Norte (-Z), 90° = Leste (+X), sentido horário.
 */

import { convexHullXZ, groundPlane, rayPlaneIntersection } from './geometry.js';
import { neg, normalize, toRadians, v3 } from './vec3.js';

/**
 * Vetor unitário que aponta da cena PARA o Sol.
 */
export function sunVector(elevationDeg, azimuthDeg) {
  const e = toRadians(elevationDeg);
  const a = toRadians(azimuthDeg);
  const cosE = Math.cos(e);
  return normalize(v3(cosE * Math.sin(a), Math.sin(e), -cosE * Math.cos(a)));
}

/**
 * Direção de propagação da luz (do Sol para a cena) — oposta a sunVector.
 */
export const lightDirection = (elevationDeg, azimuthDeg) =>
  neg(sunVector(elevationDeg, azimuthDeg));

/**
 * Posição do "Sol" a uma distância dada do centro informado.
 * Serve apenas para posicionar a luz direcional e o marcador visual.
 */
export function sunPosition(elevationDeg, azimuthDeg, distance, center = v3(0, 0, 0)) {
  const dir = sunVector(elevationDeg, azimuthDeg);
  return {
    x: center.x + dir.x * distance,
    y: center.y + dir.y * distance,
    z: center.z + dir.z * distance,
  };
}

/**
 * Sombra de um ponto no plano do chão.
 * Traça o raio p + t·(-sunVector) e intersecta com y = groundY.
 * Retorna null quando o Sol está no horizonte ou abaixo dele.
 */
export function shadowOfPoint(p, elevationDeg, azimuthDeg, groundY = 0) {
  if (elevationDeg <= 0) return null;
  const dir = lightDirection(elevationDeg, azimuthDeg);
  const hit = rayPlaneIntersection(p, dir, groundPlane(groundY));
  return hit ? hit.point : null;
}

/** Sombras de um conjunto de pontos (mantém a ordem; ignora os inválidos). */
export function shadowOfPoints(points, elevationDeg, azimuthDeg, groundY = 0) {
  return points
    .map((p) => shadowOfPoint(p, elevationDeg, azimuthDeg, groundY))
    .filter(Boolean);
}

/**
 * Contorno da sombra de um sólido: fecho convexo das sombras dos vértices.
 * Retorna { polygon, source } onde `source` são as sombras individuais.
 */
export function shadowPolygon(vertices, elevationDeg, azimuthDeg, groundY = 0) {
  const source = shadowOfPoints(vertices, elevationDeg, azimuthDeg, groundY);
  if (source.length === 0) return { polygon: [], source: [] };
  return { polygon: convexHullXZ(source), source };
}

/**
 * Comprimento da sombra de um objeto vertical de altura h:
 *   L = h / tan(θ).
 */
export function shadowLength(height, elevationDeg) {
  if (elevationDeg <= 0) return Infinity;
  return height / Math.tan(toRadians(elevationDeg));
}

/**
 * Altura obtida a partir do comprimento da sombra:
 *   h = L · tan(θ).
 */
export const heightFromShadow = (shadowLen, elevationDeg) =>
  shadowLen * Math.tan(toRadians(elevationDeg));

/**
 * Ponto do raio solar que passa por `p`, a uma distância `d` em direção ao Sol.
 * Usado para desenhar o raio incidente.
 */
export function raySample(p, elevationDeg, azimuthDeg, d) {
  const dir = sunVector(elevationDeg, azimuthDeg);
  return {
    x: p.x + dir.x * d,
    y: p.y + dir.y * d,
    z: p.z + dir.z * d,
  };
}

/** Vetor do ponto até sua sombra (direção e comprimento do raio incidente). */
export function shadowRay(p, elevationDeg, azimuthDeg, groundY = 0) {
  const s = shadowOfPoint(p, elevationDeg, azimuthDeg, groundY);
  if (!s) return null;
  return { from: { ...p }, to: s, length: Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) };
}
