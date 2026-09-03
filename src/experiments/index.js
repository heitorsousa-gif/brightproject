/**
 * Experimentos.
 *
 * Um experimento configura a cena (objetos, Sol, construções) e descreve o
 * que o painel matemático deve exibir. Nenhum valor é escrito à mão: o método
 * `compute` lê as medidas já calculadas pelo estado a partir das coordenadas.
 *
 * Contrato:
 *   id, title, summary, statement
 *   setup(store) → { refs, focus }
 *   compute(store, refs) → { rows, formula, computed, trueValue, unit, target }
 *   hidden: chaves de parâmetros escondidas no modo desafio
 */

import * as G from '../core/geometry.js';
import * as F from '../core/format.js';
import { toRadians } from '../core/vec3.js';

const randomBetween = (min, max, step = 0.5) => {
  const n = Math.round((min + Math.random() * (max - min)) / step) * step;
  return Number(n.toFixed(2));
};

/** Tira de cena o objeto que não participa do experimento. */
const park = (store, objectId) => {
  store.setObjectParam(objectId, 'hidden', true);
  store.setObjectParam(objectId === 'pyramid' ? 'building' : 'pyramid', 'hidden', false);
};

/** Enquadramento proporcional ao tamanho característico da cena. */
const frame = (size) => ({ x: 0, y: size * 0.4, z: 0, distance: Math.max(45, size * 3.2) });

const findConstruction = (store, id) => store.state.constructions.find((c) => c.id === id);

/* ------------------------------------------------------------------ */
/* 1. Altura do prédio pela sombra                                     */
/* ------------------------------------------------------------------ */

const shadowHeight = {
  id: 'shadow-height',
  title: 'Altura do prédio pela sombra',
  summary: 'O Sol projeta a sombra do prédio no chão. Meça a sombra e o ângulo solar.',
  statement:
    'A sombra do prédio começa na base e termina no ponto onde o raio solar que passa pelo topo atinge o chão. Com o comprimento da sombra e o ângulo de elevação do Sol, a altura sai de h = d × tan(θ).',
  hidden: ['building.height'],
  target: { key: 'altura do prédio', unit: 'm' },

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('building', 'rotation', 0);
    store.setObjectParam('building', 'width', 10);
    store.setObjectParam('building', 'depth', 8);
    store.setObjectParam('building', 'height', challenge ? randomBetween(12, 32) : 18);
    store.setSun({ elevation: challenge ? randomBetween(22, 58, 0.5) : 38, azimuth: 315 });
    store.moveObject('observer', { x: 22, y: 0, z: 22 });
    park(store, 'pyramid');

    const shadow = store.addConstruction('shadow', ['building:v4']);
    const angle = store.addConstruction('angle', ['building:v4', `${shadow.id}:tip`, 'building:v0']);
    return {
      refs: { shadow: shadow.id, angle: angle.id },
      focus: frame(store.state.objects.building.height),
    };
  },

  compute(store, refs) {
    const shadow = findConstruction(store, refs.shadow);
    const angle = findConstruction(store, refs.angle);
    if (!shadow?.measure || !angle?.measure) return null;

    const d = shadow.measure.shadowLength;
    const theta = angle.measure.angleDeg; // medido na cena, entre o chão e o raio
    const computed = G.heightFromAngle(d, theta);
    const trueValue = store.state.objects.building.height;

    return {
      rows: [
        { label: 'Comprimento da sombra (d)', value: F.meters(d) },
        { label: 'Ângulo de elevação do Sol (θ)', value: F.degrees(theta) },
        { label: 'Azimute do Sol', value: F.degrees(store.state.sun.azimuth, 1) },
        {
          label: 'Raio solar do topo até o chão',
          value: F.meters(shadow.measure.rayLength),
          secret: true,
        },
        { label: 'Área da sombra do prédio', value: F.squareMeters(store.shadow('building').area) },
        { label: 'Altura real do prédio (h)', value: F.meters(trueValue), secret: true },
      ],
      formula: { text: 'h = d × tan(θ)', detail: `h = ${F.num(d)} × tan(${F.num(theta)}°)` },
      computed,
      trueValue,
      unit: 'm',
    };
  },
};

/* ------------------------------------------------------------------ */
/* 2. Altura pelo ângulo de elevação                                   */
/* ------------------------------------------------------------------ */

const elevationHeight = {
  id: 'elevation-height',
  title: 'Altura pelo ângulo de elevação',
  summary: 'Um observador mira o topo do prédio. O ângulo de visada revela a altura.',
  statement:
    'Do olho do observador até o topo do prédio existe um triângulo retângulo: cateto horizontal d, cateto vertical h − altura do olho. Assim h = d × tan(θ) + altura do olho, e o problema inverso é θ = arctan((h − olho)/d).',
  hidden: ['building.height'],
  target: { key: 'altura do prédio', unit: 'm' },

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('building', 'rotation', 0);
    store.setObjectParam('building', 'width', 12);
    store.setObjectParam('building', 'depth', 10);
    store.setObjectParam('building', 'height', challenge ? randomBetween(14, 34) : 22);
    store.moveObject('observer', { x: 0, y: 0, z: challenge ? randomBetween(20, 45, 1) : 30 });
    store.setSun({ elevation: 50, azimuth: 200 });
    park(store, 'pyramid');

    const sight = store.addConstruction('sight', ['observer:eye', 'building:centerTop']);
    return {
      refs: { sight: sight.id },
      focus: {
        x: 0,
        y: store.state.objects.building.height / 2,
        z: store.state.objects.observer.position.z / 2,
        distance: Math.max(60, store.state.objects.observer.position.z * 2.2),
      },
    };
  },

  compute(store, refs) {
    const sight = findConstruction(store, refs.sight);
    if (!sight?.measure) return null;
    const m = sight.measure;
    const eye = store.state.objects.observer.eyeHeight;
    const computed = G.heightFromAngle(m.horizontal, m.elevationDeg) + eye;
    const trueValue = store.state.objects.building.height;

    return {
      rows: [
        { label: 'Distância horizontal (d)', value: F.meters(m.horizontal) },
        { label: 'Ângulo de elevação (θ)', value: F.degrees(m.elevationDeg) },
        { label: 'Altura do olho', value: F.meters(eye) },
        { label: 'Comprimento da visada', value: F.meters(m.distance3D), secret: true },
        {
          label: 'Problema inverso θ = arctan((h − olho)/d)',
          value: F.degrees(G.angleFromHeight(trueValue - eye, m.horizontal)),
          secret: true,
        },
        { label: 'Altura real do prédio (h)', value: F.meters(trueValue), secret: true },
      ],
      formula: {
        text: 'h = d × tan(θ) + altura do olho',
        detail: `h = ${F.num(m.horizontal)} × tan(${F.num(m.elevationDeg)}°) + ${F.num(eye)}`,
      },
      computed,
      trueValue,
      unit: 'm',
    };
  },
};

/* ------------------------------------------------------------------ */
/* 3. Estudo da pirâmide                                               */
/* ------------------------------------------------------------------ */

const pyramidStudy = {
  id: 'pyramid-study',
  title: 'Pirâmide: seção e apótema',
  summary: 'Plano vertical pelo centro revela o triângulo altura × apótema da base.',
  statement:
    'O plano vertical que passa pelo centro da base e pelo ponto médio de uma aresta corta a pirâmide num triângulo retângulo: cateto horizontal a/2, cateto vertical h, hipotenusa igual à apótema lateral.',
  hidden: [],
  target: { key: 'apótema lateral', unit: 'm' },

  setup(store) {
    store.clearAll();
    store.setObjectParam('pyramid', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('pyramid', 'rotation', 0);
    store.setObjectParam('pyramid', 'base', 20);
    store.setObjectParam('pyramid', 'height', 15);
    store.setSun({ elevation: 55, azimuth: 300 });
    store.moveObject('observer', { x: 24, y: 0, z: 24 });
    park(store, 'building');

    const plane = store.addConstruction('plane', ['pyramid:center', 'pyramid:mid0']);
    const triangle = store.addConstruction('triangle', [
      'pyramid:center',
      'pyramid:mid0',
      'pyramid:apex',
    ]);
    const edge = store.addConstruction('segment', ['pyramid:v0', 'pyramid:apex']);
    const faceAngle = store.addConstruction('angle', [
      'pyramid:center',
      'pyramid:mid0',
      'pyramid:apex',
    ]);
    return {
      refs: {
        plane: plane.id,
        triangle: triangle.id,
        edge: edge.id,
        faceAngle: faceAngle.id,
      },
      focus: frame(store.state.objects.pyramid.base),
    };
  },

  compute(store, refs) {
    const tri = findConstruction(store, refs.triangle);
    const edge = findConstruction(store, refs.edge);
    const faceAngle = findConstruction(store, refs.faceAngle);
    if (!tri?.measure || !edge?.measure) return null;

    const g = store.geometry('pyramid');
    const apothemBase = tri.measure.sides.AB; // centro → ponto médio da aresta
    const height = tri.measure.sides.CA; // ápice → centro
    const apothemLateral = tri.measure.sides.BC; // ponto médio → ápice

    return {
      rows: [
        { label: 'Lado da base (a)', value: F.meters(g.metrics['lado da base']) },
        { label: 'Altura (h)', value: F.meters(height) },
        { label: 'Apótema da base (a/2)', value: F.meters(apothemBase) },
        { label: 'Apótema lateral (g)', value: F.meters(apothemLateral) },
        { label: 'Aresta lateral', value: F.meters(edge.measure.distance3D) },
        { label: 'Ângulo da face com o chão', value: F.degrees(faceAngle?.measure?.angleDeg ?? NaN) },
        { label: 'Ângulo no centro (deve ser 90°)', value: F.degrees(tri.measure.angles.A) },
        { label: 'Área da seção', value: F.squareMeters(tri.measure.area) },
        { label: 'Área lateral total', value: F.squareMeters(g.metrics['área lateral']) },
        { label: 'Volume', value: F.cubicMeters(g.metrics.volume) },
      ],
      formula: {
        text: 'g = √(h² + (a/2)²)',
        detail: `g = √(${F.num(height)}² + ${F.num(apothemBase)}²)`,
      },
      computed: Math.hypot(height, apothemBase),
      trueValue: apothemLateral,
      unit: 'm',
    };
  },
};

/* ------------------------------------------------------------------ */
/* 4. Pirâmide e sombra                                                */
/* ------------------------------------------------------------------ */

const pyramidShadow = {
  id: 'pyramid-shadow',
  title: 'Pirâmide: altura pela sombra',
  summary: 'O raio solar que passa pelo ápice atinge o chão. Use a sombra como régua.',
  statement:
    'A sombra do ápice cai no chão a uma distância d do centro da base. Como o ápice está exatamente sobre o centro, o triângulo formado é retângulo e h = d × tan(θ).',
  hidden: ['pyramid.height'],
  target: { key: 'altura da pirâmide', unit: 'm' },

  setup(store, { challenge } = {}) {
    store.clearAll();
    store.setObjectParam('pyramid', 'position', { x: 0, y: 0, z: 0 });
    store.setObjectParam('pyramid', 'rotation', 0);
    store.setObjectParam('pyramid', 'base', challenge ? randomBetween(14, 26, 1) : 20);
    store.setObjectParam('pyramid', 'height', challenge ? randomBetween(9, 26) : 15);
    store.setSun({ elevation: challenge ? randomBetween(25, 60, 0.5) : 40, azimuth: 300 });
    store.moveObject('observer', { x: -20, y: 0, z: 24 });
    park(store, 'building');

    const shadow = store.addConstruction('shadow', ['pyramid:apex']);
    const angle = store.addConstruction('angle', [
      'pyramid:apex',
      `${shadow.id}:tip`,
      'pyramid:center',
    ]);
    return {
      refs: { shadow: shadow.id, angle: angle.id },
      focus: frame(Math.max(store.state.objects.pyramid.base, store.state.objects.pyramid.height)),
    };
  },

  compute(store, refs) {
    const shadow = findConstruction(store, refs.shadow);
    const angle = findConstruction(store, refs.angle);
    if (!shadow?.measure || !angle?.measure) return null;

    const d = shadow.measure.shadowLength;
    const theta = angle.measure.angleDeg;
    const g = store.geometry('pyramid');
    const computed = G.heightFromAngle(d, theta);
    const trueValue = store.state.objects.pyramid.height;

    return {
      rows: [
        { label: 'Sombra do ápice a partir do centro (d)', value: F.meters(d) },
        { label: 'Ângulo de elevação do Sol (θ)', value: F.degrees(theta) },
        { label: 'Lado da base (a)', value: F.meters(g.metrics['lado da base']) },
        { label: 'Área da sombra da pirâmide', value: F.squareMeters(store.shadow('pyramid').area) },
        {
          label: 'Sombra prevista h/tan(θ)',
          value: F.meters(trueValue / Math.tan(toRadians(theta))),
          secret: true,
        },
        { label: 'Altura real (h)', value: F.meters(trueValue), secret: true },
      ],
      formula: { text: 'h = d × tan(θ)', detail: `h = ${F.num(d)} × tan(${F.num(theta)}°)` },
      computed,
      trueValue,
      unit: 'm',
    };
  },
};

export const EXPERIMENTS = [shadowHeight, elevationHeight, pyramidStudy, pyramidShadow];

export const experimentById = (id) => EXPERIMENTS.find((e) => e.id === id) || null;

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
