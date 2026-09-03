/** Utilitários mínimos de DOM para a construção da interface. */

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value !== undefined && value !== null && value !== false) {
      node.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/** Linha "rótulo → valor" usada nos painéis de medidas. */
export const row = (label, value, cls = '') =>
  el('div', { class: `row ${cls}` }, [
    el('span', { class: 'row-label', text: label }),
    el('span', { class: 'row-value', text: value }),
  ]);

/** Bloco de seção com título. */
export const section = (title, children, cls = '') =>
  el('section', { class: `panel-section ${cls}` }, [
    el('h3', { class: 'section-title', text: title }),
    ...[].concat(children).filter(Boolean),
  ]);

/**
 * Controle numérico com deslizante e caixa de texto sincronizados.
 */
export function slider({ label, value, min, max, step, unit = '', disabled = false, onInput }) {
  const range = el('input', {
    type: 'range',
    min,
    max,
    step,
    value,
    class: 'slider',
    disabled,
  });
  const number = el('input', {
    type: 'number',
    min,
    max,
    step,
    value: Number(value.toFixed(2)),
    class: 'number',
    disabled,
  });
  const apply = (v) => {
    const clamped = Math.min(max, Math.max(min, v));
    range.value = clamped;
    number.value = Number(clamped.toFixed(2));
    onInput(clamped);
  };
  range.addEventListener('input', () => apply(Number(range.value)));
  number.addEventListener('change', () => apply(Number(number.value)));

  return el('label', { class: 'control' }, [
    el('span', { class: 'control-label' }, [
      el('span', { text: label }),
      el('span', { class: 'control-unit', text: disabled ? '?' : unit }),
    ]),
    el('div', { class: 'control-inputs' }, [range, number]),
  ]);
}
