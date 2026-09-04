/**
 * Álgebra vetorial 3D pura.
 *
 * Camada GEOMETRIA: nenhuma dependência de renderização, DOM ou estado.
 * Todos os vetores são objetos simples { x, y, z } e todas as funções são
 * puras (não modificam os argumentos).
 */

export const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });

export const clone = (a) => ({ x: a.x, y: a.y, z: a.z });

export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

export const scale = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });

export const neg = (a) => scale(a, -1);

export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

export const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export const lengthSq = (a) => dot(a, a);

export const length = (a) => Math.hypot(a.x, a.y, a.z);

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const distanceSq = (a, b) => lengthSq(sub(a, b));

export function normalize(a) {
  const len = length(a);
  if (len === 0) return v3(0, 0, 0);
  return scale(a, 1 / len);
}

export const lerp = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

export const midpoint = (a, b) => lerp(a, b, 0.5);

export const equalsApprox = (a, b, eps = 1e-9) =>
  Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps && Math.abs(a.z - b.z) <= eps;

export const isZero = (a, eps = 1e-12) => lengthSq(a) <= eps * eps;

/** Rotação em torno do eixo Y (vertical), ângulo em radianos. */
export function rotateY(a, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: a.x * c + a.z * s, y: a.y, z: -a.x * s + a.z * c };
}

/**
 * Ângulo entre dois vetores, em radianos.
 *
 * Usa a forma atan2(|u×v|, u·v), numericamente estável também para ângulos
 * próximos de 0° e 180°, onde arccos(u·v/(|u||v|)) perde precisão.
 */
export function angleBetween(u, v) {
  const lu = length(u);
  const lv = length(v);
  if (lu === 0 || lv === 0) return NaN;
  return Math.atan2(length(cross(u, v)), dot(u, v));
}

export const toDegrees = (rad) => (rad * 180) / Math.PI;
export const toRadians = (deg) => (deg * Math.PI) / 180;

/** Componente horizontal (plano XZ) de um vetor. */
export const horizontal = (a) => v3(a.x, 0, a.z);

/** Norma horizontal (distância no plano do chão). */
export const horizontalLength = (a) => Math.hypot(a.x, a.z);
