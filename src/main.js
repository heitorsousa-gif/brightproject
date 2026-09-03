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

/*
 * Atalhos de teclado.
 * R régua, T transferidor, S mover cena; as demais ferramentas seguem nos
 * números, na ordem da lista. Esc volta para mover a cena.
 */
window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement) return;

  // Desfazer e refazer, nas combinações usuais.
  if (event.metaKey || event.ctrlKey) {
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      store.undo();
    } else if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault();
      store.redo();
    }
    return;
  }
  if (event.altKey) return;

  if (event.key === 'Escape') {
    store.setTool('select');
    return;
  }

  const byKey = TOOLS.find((t) => t.key && t.key === event.key.toLowerCase());
  if (byKey) {
    store.setTool(byKey.id);
    return;
  }

  const index = Number(event.key);
  if (Number.isInteger(index) && index >= 1 && index <= TOOLS.length) {
    store.setTool(TOOLS[index - 1].id);
    return;
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    for (const id of [...store.state.selection]) store.removePoint(id);
  }
});

/* Disponível no console para inspeção manual das medidas. */
window.lab = { store, viewport };
