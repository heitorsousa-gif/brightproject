/**
 * Camada de rótulos HTML posicionados sobre a cena 3D.
 * Recebe posições de mundo já calculadas e apenas as projeta na tela.
 */

import * as THREE from 'three';

export function createOverlay(container) {
  const layer = document.createElement('div');
  layer.className = 'overlay-layer';
  container.appendChild(layer);

  let labels = [];
  const pool = [];
  const projected = new THREE.Vector3();

  function acquire(i) {
    if (!pool[i]) {
      const el = document.createElement('div');
      el.className = 'scene-label';
      layer.appendChild(el);
      pool[i] = el;
    }
    return pool[i];
  }

  return {
    /** Define a lista de rótulos: [{ pos, text, cls, offset:[dx,dy] }]. */
    set(next) {
      labels = next;
    },
    /** Projeta os rótulos para a tela; chamado a cada quadro. */
    update(camera, width, height) {
      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        const el = acquire(i);
        projected.set(l.pos.x, l.pos.y, l.pos.z).project(camera);
        const visible = projected.z < 1;
        if (!visible) {
          el.style.display = 'none';
          continue;
        }
        const x = (projected.x * 0.5 + 0.5) * width + (l.offset ? l.offset[0] : 0);
        const y = (-projected.y * 0.5 + 0.5) * height + (l.offset ? l.offset[1] : 0);
        el.style.display = '';
        el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        if (el._text !== l.text) {
          el.textContent = l.text;
          el._text = l.text;
        }
        const cls = `scene-label ${l.cls || ''}`;
        if (el.className !== cls) el.className = cls;
      }
      for (let i = labels.length; i < pool.length; i++) pool[i].style.display = 'none';
    },
    dispose() {
      layer.remove();
    },
  };
}
