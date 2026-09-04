/**
 * Tema visual (claro por padrão) com alternância manual e memória local.
 * O tema é aplicado no elemento raiz e reemitido para a cena 3D, que precisa
 * trocar céu, chão e grade junto com a interface.
 */

const STORAGE_KEY = 'geo3d:tema';
const listeners = new Set();
let current = 'claro';

const read = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const write = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* modo privativo: seguimos apenas em memória */
  }
};

export function initTheme() {
  const saved = read();
  apply(saved === 'escuro' || saved === 'claro' ? saved : 'claro');
  return current;
}

export function apply(theme) {
  current = theme === 'escuro' ? 'escuro' : 'claro';
  document.documentElement.setAttribute('data-theme', current === 'escuro' ? 'dark' : 'light');
  write(current);
  for (const fn of listeners) fn(current);
}

export const toggleTheme = () => apply(current === 'claro' ? 'escuro' : 'claro');

export const getTheme = () => current;

export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
