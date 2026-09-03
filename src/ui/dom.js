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

/**
 * Linha "rótulo → valor".
 * Com `bind`, o valor é atualizado no lugar, sem recriar o elemento — é o que
 * mantém a interface fluida enquanto um deslizante está sendo arrastado.
 */
export function row(label, value, { cls = '', bind } = {}) {
  const valueNode = el('span', { class: 'row-value' });
  if (typeof value === 'function' && bind) {
    bind(valueNode, value);
    valueNode.textContent = value();
  } else {
    valueNode.textContent = typeof value === 'function' ? value() : value;
  }
  return el('div', { class: `row ${cls}` }, [
    el('span', { class: 'row-label', text: label }),
    valueNode,
  ]);
}

/** Bloco de seção com título. */
export const section = (title, children, cls = '') =>
  el('section', { class: `card ${cls}` }, [
    title ? el('h3', { class: 'card-title', text: title }) : null,
    ...[].concat(children).filter(Boolean),
  ]);

/**
 * Bloco recolhível. O estado aberto/fechado sobrevive às reconstruções da
 * interface através do mapa `openState`.
 */
export function disclosure(id, title, children, { openState, defaultOpen = false } = {}) {
  const open = openState ? openState.get(id) ?? defaultOpen : defaultOpen;
  const node = el('details', { class: 'card disclosure', open: open || undefined }, [
    el('summary', { class: 'card-title', text: title }),
    el('div', { class: 'disclosure-body' }, [].concat(children).filter(Boolean)),
  ]);
  if (openState) {
    node.addEventListener('toggle', () => openState.set(id, node.open));
  }
  return node;
}

/**
 * Controle numérico: deslizante + caixa de texto sincronizados.
 * `get` fornece o valor atual para as atualizações em tempo real; enquanto o
 * usuário está mexendo no controle, ele não é sobrescrito.
 */
export function slider({
  label,
  get,
  min,
  max,
  step,
  unit = '',
  disabled = false,
  onInput,
  bind,
}) {
  const value = get();
  const range = el('input', { type: 'range', min, max, step, class: 'slider', disabled });
  const number = el('input', { type: 'number', min, max, step, class: 'number', disabled });
  range.value = value;
  number.value = Number(value.toFixed(2));

  const apply = (v) => {
    const clamped = Math.min(max, Math.max(min, v));
    if (document.activeElement !== range) range.value = clamped;
    if (document.activeElement !== number) number.value = Number(clamped.toFixed(2));
    onInput(clamped);
  };
  range.addEventListener('input', () => apply(Number(range.value)));
  number.addEventListener('change', () => apply(Number(number.value)));

  if (bind) {
    bind(range, get, 'value');
    bind(number, get, 'number');
  }

  return el('label', { class: 'control' }, [
    el('span', { class: 'control-label' }, [
      el('span', { text: label }),
      el('span', { class: 'control-unit', text: disabled ? '?' : unit }),
    ]),
    el('div', { class: 'control-inputs' }, [range, number]),
  ]);
}
