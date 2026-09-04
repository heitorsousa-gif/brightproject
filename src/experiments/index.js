/**
 * Experimentos.
 *
 * Um experimento prepara a cena e diz o que precisa ser medido. Ele não
 * desenha as medidas prontas: os valores que alimentam a fórmula saem das
 * medições que o estudante toma com a régua e o transferidor.
 *
 * Contrato:
 *   id, title, summary, statement
 *   view: '3d' (padrão) ou '2d' para os experimentos de vista de frente
 *   needs: [{ kind: 'ruler' | 'angle', key, label, unit }]
 *   setup(store, { challenge }) → { focus }
 *   solve(values, store) → { computed, formula } a partir das medidas
 *   trueValue(store) → valor verdadeiro, para conferência
 *   hidden: chaves de parâmetros escondidas no modo desafio
 */

import * as G from '../core/geometry.js';
import * as F from '../core/format.js';

const randomBetween = (min, max, step = 0.5) => {
  const n = Math.round((min + Math.random() * (max - min)) / step) * step;
  return Number(n.toFixed(2));
};

/** Deixa em cena apenas o objeto estudado. */
const park = (store, keep) => {
  for (const id of ['building', 'pyramid', 'sphere']) {
    store.setObjectParam(id, 'hidden', id !== keep);
  }
};

/** Enquadramento proporcional ao tamanho característico da cena. */
const frame = (size) => ({ x: 0, y: size * 0.4, z: 0, distance: Math.max(45, size * 3.2) });

/**
 * Lê as medições do estudante e preenche as vagas pedidas pelo experimento.
 *
 * As vagas de cada tipo são preenchidas pelas medições mais recentes daquele
 * tipo, na ordem em que foram tomadas: remedir substitui a medida antiga.
 */
export function collectMeasurements(store, needs) {
  const byKind = { ruler: [], angle: [] };
  for (const c of store.state.constructions) {
    if (!c.measure) continue;
    if (c.type === 'ruler') byKind.ruler.push(c.measure.distance3D);
    if (c.type === 'angle') byKind.angle.push(c.measure.angleDeg);
  }
  const values = {};
  for (const kind of ['ruler', 'angle']) {
    const slots = needs.filter((n) => n.kind === kind);
    const taken = byKind[kind].slice(Math.max(0, byKind[kind].length - slots.length));
    slots.forEach((slot, i) => {
      values[slot.key] = taken[i] ?? null;
    });
  }
  return values;
}

const formatNeed = (need, value) =>
  value === null || value === undefined
    ? '—'
    : need.unit === '°'
      ? F.degrees(value)
      : F.meters(value);

/* ------------------------------------------------------------------ */
/* 1. Altura do prédio pela sombra                                     */
/* ------------------------------------------------------------------ */

const shadowHeight = {
  id: 'shadow-height',
  title: 'Altura do prédio pela sombra',
  summary: 'Meça a sombra no chão e o ângulo do Sol.',
  statement:
    'Meça com a régua a sombra, do pé do prédio até a ponta dela. Depois use o transferidor no fim da sombra, entre o chão e o topo do prédio, para achar o ângulo do Sol.',
  hidden: ['building.height'],
  target: { key: 'altura do prédio', unit: 'm' },
  needs: [
    { kind: 'ruler', key: 'd', label: 'Sombra medida (d)', unit: 'm' },
    { kind: 'angle', key: 'theta', label: 'Ângulo do Sol medido (θ)', unit: '°' },
  ],

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('building', 'rotation', 0);
    store.setObjectParam('building', 'width', 10);
    store.setObjectParam('building', 'depth', 8);
    store.setObjectParam('building', 'height', challenge ? randomBetween(12, 32) : 18);
    store.setSun({ elevation: challenge ? randomBetween(22, 58, 0.5) : 38, azimuth: 315 });
    store.moveObject('observer', { x: 22, y: 0, z: 22 });
    park(store, 'building');
    return { focus: frame(store.state.objects.building.height) };
  },

  solve({ d, theta }) {
    if (d === null || theta === null) return { computed: null, detail: 'h = d × tan(θ)' };
    return {
      computed: G.heightFromAngle(d, theta),
      detail: `h = ${F.num(d)} × tan(${F.num(theta)}°)`,
    };
  },

  formulaText: 'h = d × tan(θ)',
  trueValue: (store) => store.state.objects.building.height,
};

/* ------------------------------------------------------------------ */
/* 2. Altura pelo ângulo de elevação                                   */
/* ------------------------------------------------------------------ */

const elevationHeight = {
  id: 'elevation-height',
  title: 'Altura pelo ângulo de elevação',
  summary: 'Do observador até o topo: distância e ângulo de visada.',
  statement:
    'Meça com a régua a distância no chão entre o observador e o prédio. Depois ponha o transferidor no observador, entre o horizonte e o topo do prédio. A altura do olho entra somada no fim.',
  hidden: ['building.height'],
  target: { key: 'altura do prédio', unit: 'm' },
  needs: [
    { kind: 'ruler', key: 'd', label: 'Distância medida no chão (d)', unit: 'm' },
    { kind: 'angle', key: 'theta', label: 'Ângulo de visada medido (θ)', unit: '°' },
  ],

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('building', 'rotation', 0);
    store.setObjectParam('building', 'width', 12);
    store.setObjectParam('building', 'depth', 10);
    store.setObjectParam('building', 'height', challenge ? randomBetween(14, 34) : 22);
    store.moveObject('observer', { x: 0, y: 0, z: challenge ? randomBetween(20, 45, 1) : 30 });
    store.setSun({ elevation: 50, azimuth: 200 });
    park(store, 'building');
    return {
      focus: {
        x: 0,
        y: store.state.objects.building.height / 2,
        z: store.state.objects.observer.position.z / 2,
        distance: Math.max(60, store.state.objects.observer.position.z * 2.2),
      },
    };
  },

  solve({ d, theta }, store) {
    const eye = store.state.objects.observer.eyeHeight;
    if (d === null || theta === null) {
      return { computed: null, detail: `h = d × tan(θ) + ${F.num(eye)}` };
    }
    return {
      computed: G.heightFromAngle(d, theta) + eye,
      detail: `h = ${F.num(d)} × tan(${F.num(theta)}°) + ${F.num(eye)}`,
    };
  },

  formulaText: 'h = d × tan(θ) + altura do olho',
  trueValue: (store) => store.state.objects.building.height,
};

/* ------------------------------------------------------------------ */
/* 3. Pirâmide: seção e apótema                                        */
/* ------------------------------------------------------------------ */

const pyramidStudy = {
  id: 'pyramid-study',
  title: 'Pirâmide: apótema',
  summary: 'Meça a metade da base e a altura; a apótema sai de Pitágoras.',
  statement:
    'Meça com a régua do centro da base até o meio de uma aresta da base, e depois do centro até o ápice. A apótema lateral é a hipotenusa desse triângulo retângulo: confira medindo do meio da aresta até o ápice.',
  hidden: [],
  target: { key: 'apótema lateral', unit: 'm' },
  needs: [
    { kind: 'ruler', key: 'meia', label: 'Centro até o meio da aresta (a/2)', unit: 'm' },
    { kind: 'ruler', key: 'altura', label: 'Centro até o ápice (h)', unit: 'm' },
  ],

  setup(store) {
    store.clearAll();
    store.setObjectParam('pyramid', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('pyramid', 'rotation', 0);
    store.setObjectParam('pyramid', 'base', 20);
    store.setObjectParam('pyramid', 'height', 15);
    store.setSun({ elevation: 55, azimuth: 300 });
    store.moveObject('observer', { x: 24, y: 0, z: 24 });
    park(store, 'pyramid');
    // O plano de corte é um apoio visual, sem número nenhum na cena.
    store.addConstruction('plane', ['pyramid:center', 'pyramid:mid0']);
    return { focus: frame(store.state.objects.pyramid.base) };
  },

  solve({ meia, altura }) {
    if (meia === null || altura === null) {
      return { computed: null, detail: 'g = √(h² + (a/2)²)' };
    }
    return {
      computed: Math.hypot(altura, meia),
      detail: `g = √(${F.num(altura)}² + ${F.num(meia)}²)`,
    };
  },

  formulaText: 'g = √(h² + (a/2)²)',
  trueValue: (store) => store.geometry('pyramid').metrics['apótema lateral'],
};

/* ------------------------------------------------------------------ */
/* 4. Pirâmide e sombra                                                */
/* ------------------------------------------------------------------ */

const pyramidShadow = {
  id: 'pyramid-shadow',
  title: 'Pirâmide: altura pela sombra',
  summary: 'A sombra do ápice serve de régua para a altura.',
  statement:
    'Meça com a régua do centro da base até a ponta da sombra. O transferidor, na ponta da sombra, dá o ângulo do Sol entre o chão e o ápice.',
  hidden: ['pyramid.height'],
  target: { key: 'altura da pirâmide', unit: 'm' },
  needs: [
    { kind: 'ruler', key: 'd', label: 'Sombra medida do centro (d)', unit: 'm' },
    { kind: 'angle', key: 'theta', label: 'Ângulo do Sol medido (θ)', unit: '°' },
  ],

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('pyramid', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('pyramid', 'rotation', 0);
    store.setObjectParam('pyramid', 'base', challenge ? randomBetween(14, 26, 1) : 20);
    store.setObjectParam('pyramid', 'height', challenge ? randomBetween(9, 26) : 15);
    store.setSun({ elevation: challenge ? randomBetween(25, 60, 0.5) : 40, azimuth: 300 });
    store.moveObject('observer', { x: -20, y: 0, z: 24 });
    park(store, 'pyramid');
    return {
      focus: frame(Math.max(store.state.objects.pyramid.base, store.state.objects.pyramid.height)),
    };
  },

  solve({ d, theta }) {
    if (d === null || theta === null) return { computed: null, detail: 'h = d × tan(θ)' };
    return {
      computed: G.heightFromAngle(d, theta),
      detail: `h = ${F.num(d)} × tan(${F.num(theta)}°)`,
    };
  },

  formulaText: 'h = d × tan(θ)',
  trueValue: (store) => store.state.objects.pyramid.height,
};

/* ------------------------------------------------------------------ */
/* 5. Fachada em vista de frente (modo 2D)                             */
/* ------------------------------------------------------------------ */

const facadeArea = {
  id: 'facade-area',
  view: '2d',
  title: 'Fachada: base e altura',
  summary: 'Vista de frente: meça a base e a altura e calcule a área.',
  statement:
    'Nesta vista o prédio é um retângulo. Meça a base com a régua, de um canto do chão ao outro, e depois a altura, do chão ao topo. A área da fachada é base × altura.',
  hidden: [],
  target: { key: 'área da fachada', unit: 'm²' },
  needs: [
    { kind: 'ruler', key: 'base', label: 'Base medida (b)', unit: 'm' },
    { kind: 'ruler', key: 'altura', label: 'Altura medida (h)', unit: 'm' },
  ],

  setup(store) {
    store.clearAll();
    store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('building', 'rotation', 0);
    store.setObjectParam('building', 'width', 14);
    store.setObjectParam('building', 'depth', 10);
    store.setObjectParam('building', 'height', 21);
    park(store, 'building');
    return { focus: frame(store.state.objects.building.height) };
  },

  solve({ base, altura }) {
    if (base === null || altura === null) return { computed: null, detail: 'A = b × h' };
    return {
      computed: base * altura,
      detail: `A = ${F.num(base)} × ${F.num(altura)}`,
    };
  },

  formulaText: 'A = b × h',
  trueValue: (store) =>
    store.state.objects.building.width * store.state.objects.building.height,
};

/* ------------------------------------------------------------------ */
/* 6. Esfera: do raio ao volume                                        */
/* ------------------------------------------------------------------ */

const sphereVolume = {
  id: 'sphere-volume',
  title: 'Esfera: raio e volume',
  summary: 'Meça o diâmetro no equador e chegue ao volume.',
  statement:
    'Meça com a régua o diâmetro da esfera, de um lado ao outro passando pelo centro. O raio é metade disso, e o volume da esfera é (4/3)·π·r³.',
  hidden: ['sphere.radius'],
  target: { key: 'volume da esfera', unit: 'm³' },
  needs: [{ kind: 'ruler', key: 'diametro', label: 'Diâmetro medido (d)', unit: 'm' }],

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('sphere', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('sphere', 'radius', challenge ? randomBetween(3, 9, 0.5) : 5);
    park(store, 'sphere');
    store.setSun({ elevation: 45, azimuth: 300 });
    store.moveObject('observer', { x: 16, y: 0, z: 16 });
    return { focus: frame(store.state.objects.sphere.radius * 2) };
  },

  solve({ diametro }) {
    if (diametro === null) return { computed: null, detail: 'V = (4/3)·π·r³' };
    const r = diametro / 2;
    return {
      computed: (4 / 3) * Math.PI * r ** 3,
      detail: `V = (4/3)·π·(${F.num(diametro)}/2)³`,
    };
  },

  formulaText: 'V = (4/3)·π·r³',
  trueValue: (store) => (4 / 3) * Math.PI * store.state.objects.sphere.radius ** 3,
};

export const EXPERIMENTS = [
  shadowHeight,
  elevationHeight,
  pyramidStudy,
  pyramidShadow,
  facadeArea,
  sphereVolume,
];

export const experimentById = (id) => EXPERIMENTS.find((e) => e.id === id) || null;

/**
 * Estado atual de um experimento: o que já foi medido, o que a fórmula produz
 * com essas medidas e qual é o valor verdadeiro para conferência.
 */
export function evaluate(def, store) {
  const values = collectMeasurements(store, def.needs);
  const { computed, detail } = def.solve(values, store);
  return {
    values,
    rows: def.needs.map((need) => ({
      label: need.label,
      value: formatNeed(need, values[need.key]),
      pending: values[need.key] === null,
    })),
    missing: def.needs.filter((need) => values[need.key] === null),
    formula: { text: def.formulaText, detail },
    computed,
    trueValue: def.trueValue(store),
    unit: def.target.unit,
  };
}

/**
 * Compara a resposta do usuário com o valor verdadeiro.
 */
export function verifyAnswer(answer, trueValue) {
  return {
    answer,
    trueValue,
    absolute: G.absoluteError(answer, trueValue),
    percent: G.percentError(answer, trueValue),
  };
}
