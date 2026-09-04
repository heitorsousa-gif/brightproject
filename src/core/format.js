/**
 * Formatação numérica em português (vírgula decimal) e unidades métricas.
 * Camada de apresentação de números — não realiza cálculo geométrico.
 */

const nf = (digits) =>
  new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const cache = new Map();
function formatter(digits) {
  if (!cache.has(digits)) cache.set(digits, nf(digits));
  return cache.get(digits);
}

export function num(value, digits = 2) {
  if (value === null || value === undefined) return '—';
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '−∞';
  return formatter(digits).format(value);
}

/** Comprimento em metros. */
export const meters = (value, digits = 2) => `${num(value, digits)} m`;

/** Ângulo em graus. */
export const degrees = (value, digits = 2) => `${num(value, digits)}°`;

/** Área em metros quadrados. */
export const squareMeters = (value, digits = 2) => `${num(value, digits)} m²`;

/** Volume em metros cúbicos. */
export const cubicMeters = (value, digits = 2) => `${num(value, digits)} m³`;

/** Percentual. */
export const percent = (value, digits = 2) => `${num(value, digits)} %`;

/** Coordenadas de um ponto. */
export const coords = (p, digits = 2) =>
  `(${num(p.x, digits)}; ${num(p.y, digits)}; ${num(p.z, digits)})`;

/**
 * Converte texto digitado pelo usuário em número, aceitando vírgula ou ponto.
 * Retorna NaN quando o texto não representa um número.
 */
export function parseNumber(text) {
  if (typeof text === 'number') return text;
  if (!text) return NaN;
  const clean = String(text).trim().replace(/\s/g, '').replace(',', '.');
  return clean === '' ? NaN : Number(clean);
}
