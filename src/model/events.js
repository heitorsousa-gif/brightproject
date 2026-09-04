/** Emissor de eventos mínimo, usado para ligar ESTADO → INTERFACE/RENDERIZAÇÃO. */
export function createEmitter() {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event).delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (set) for (const fn of [...set]) fn(payload);
    },
  };
}
