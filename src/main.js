/**
 * Ponto de entrada: liga ESTADO → RENDERIZAÇÃO → INTERFACE.
 */

import { createStore } from './model/store.js';
import { initTheme } from './ui/theme.js';
import { createViewport } from './render/viewport.js';
import { createInspector, createStatusBar, createToolbar, createTopBar } from './ui/panels.js';
import { TOOLS } from './tools/index.js';

initTheme(); // tema claro por padrão, alternável na barra superior

const store = createStore();

const viewport = createViewport(document.getElementById('viewport'), store);
createToolbar(document.getElementById('toolbar'), store);
const inspector = createInspector(document.getElementById('inspector'), store, viewport);
createTopBar(document.getElementById('topbar'), store, viewport, inspector);
createStatusBar(document.getElementById('statusbar'), store);

/* Atalhos de teclado: número/letra inicial das ferramentas e Esc. */
window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement) return;
  if (event.key === 'Escape') {
    store.setTool('select');
    return;
  }
  const index = Number(event.key);
  if (Number.isInteger(index) && index >= 1 && index <= TOOLS.length) {
    store.setTool(TOOLS[index - 1].id);
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    for (const id of [...store.state.selection]) store.removePoint(id);
  }
});

/* Disponível no console para inspeção manual das medidas. */
window.lab = { store, viewport };
