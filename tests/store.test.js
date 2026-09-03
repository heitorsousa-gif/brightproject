/**
 * Testes do estado da cena e dos experimentos (sem DOM).
 * Garantem que as medidas se atualizam quando algo se move e que o
 * resultado dos experimentos coincide com a geometria verdadeira.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createStore } from '../src/model/store.js';
import { EXPERIMENTS, experimentById, verifyAnswer } from '../src/experiments/index.js';
import * as G from '../src/core/geometry.js';

const near = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) <= eps, `esperado ${b}, obtido ${a} (tolerância ${eps})`);

const findMeasure = (store, id) =>
  store.state.constructions.find((c) => c.id === id).measure;

test('pontos ancorados aparecem para prédio, pirâmide e observador', () => {
  const store = createStore();
  const ids = store.allPoints().map((p) => p.id);
  for (const id of [
    'building:v0',
    'building:v4',
    'building:centerTop',
    'pyramid:apex',
    'pyramid:center',
    'pyramid:mid0',
    'observer:foot',
    'observer:eye',
  ]) {
    assert.ok(ids.includes(id), `ponto ${id} ausente`);
  }
});

test('segmento entre topo e base mede a altura do prédio', () => {
  const store = createStore();
  const c = store.addConstruction('segment', ['building:v0', 'building:v4']);
  near(findMeasure(store, c.id).distance3D, store.state.objects.building.height);

  store.setObjectParam('building', 'height', 27.5);
  near(findMeasure(store, c.id).distance3D, 27.5);
});

test('ângulo é recalculado quando um ponto livre se move', () => {
  const store = createStore();
  const a = store.addPoint({ x: 10, y: 0, z: 0 });
  const b = store.addPoint({ x: 0, y: 0, z: 0 });
  const c = store.addPoint({ x: 0, y: 0, z: 10 });
  const ang = store.addConstruction('angle', [a, b, c]);
  near(findMeasure(store, ang.id).angleDeg, 90, 1e-9);

  store.movePoint(c, { x: 10, y: 0, z: 10 });
  near(findMeasure(store, ang.id).angleDeg, 45, 1e-9);
});

test('projeção no chão gera ponto derivado e mede a altura', () => {
  const store = createStore();
  const p = store.addPoint({ x: 3, y: 12, z: -4 });
  const c = store.addConstruction('projection', [p]);
  const foot = store.getPoint(`${c.id}:foot`);
  assert.deepEqual(foot.pos, { x: 3, y: 0, z: -4 });
  near(findMeasure(store, c.id).height, 12);
});

test('sombra do ponto acompanha o Sol em tempo real', () => {
  const store = createStore();
  const p = store.addPoint({ x: 0, y: 10, z: 0 });
  store.setSun({ elevation: 45, azimuth: 90 });
  const c = store.addConstruction('shadow', [p]);
  near(findMeasure(store, c.id).shadowLength, 10, 1e-9);

  store.setSun({ elevation: 26.565051177077994 }); // tan θ = 0,5
  near(findMeasure(store, c.id).shadowLength, 20, 1e-6);
});

test('visada devolve ângulo de elevação e triângulo retângulo', () => {
  const store = createStore();
  store.moveObject('observer', { x: 0, y: 0, z: 30 });
  store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('building', 'height', 20);
  const c = store.addConstruction('sight', ['observer:eye', 'building:centerTop']);
  const m = findMeasure(store, c.id);
  near(m.horizontal, 30);
  near(m.vertical, 20 - store.state.objects.observer.eyeHeight);
  near(m.elevationDeg, G.angleFromHeight(m.vertical, m.horizontal));
});

test('remover um ponto remove as construções que dependem dele', () => {
  const store = createStore();
  const a = store.addPoint({ x: 0, y: 0, z: 0 });
  const b = store.addPoint({ x: 5, y: 0, z: 0 });
  store.addConstruction('segment', [a, b]);
  assert.equal(store.state.constructions.length, 1);
  store.removePoint(b);
  assert.equal(store.state.constructions.length, 0);
});

test('cada experimento reproduz o valor verdadeiro a partir da cena', () => {
  for (const def of EXPERIMENTS) {
    const store = createStore();
    const { refs } = def.setup(store, { challenge: true });
    const data = def.compute(store, refs);
    assert.ok(data, `${def.id} não produziu medidas`);
    assert.ok(
      Math.abs(data.computed - data.trueValue) < 1e-6,
      `${def.id}: calculado ${data.computed} ≠ verdadeiro ${data.trueValue}`,
    );
  }
});

test('experimento da sombra acompanha mudanças do Sol e do prédio', () => {
  const store = createStore();
  const def = experimentById('shadow-height');
  const { refs } = def.setup(store);

  store.setSun({ elevation: 27 });
  store.setObjectParam('building', 'height', 24);
  const data = def.compute(store, refs);
  near(data.computed, 24, 1e-6);
  near(data.trueValue, 24);

  store.setObjectParam('building', 'rotation', 43);
  near(def.compute(store, refs).computed, 24, 1e-6);
});

test('verificação de resposta calcula erro absoluto e percentual', () => {
  const r = verifyAnswer(15.75, 15.74);
  near(r.absolute, 0.01, 1e-9);
  near(r.percent, (0.01 / 15.74) * 100, 1e-9);
});

test('a sombra do topo cai onde a trigonometria manda', () => {
  const store = createStore();
  store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('building', 'rotation', 0);
  store.setObjectParam('building', 'width', 10);
  store.setObjectParam('building', 'depth', 8);
  store.setObjectParam('building', 'height', 20);
  // Sol a leste (azimute 90°): a sombra aponta para oeste (−X).
  store.setSun({ elevation: 45, azimuth: 90 });

  const c = store.addConstruction('shadow', ['building:v4']);
  const topo = store.getPoint('building:v4');
  const ponta = store.getPoint(`${c.id}:tip`);

  near(ponta.pos.y, 0, 1e-12);
  near(ponta.pos.z, topo.pos.z, 1e-12); // sem desvio lateral
  near(ponta.pos.x, topo.pos.x - 20, 1e-9); // h/tan(45°) = h, para −X
  near(findMeasure(store, c.id).shadowLength, 20, 1e-9);
});

test('o contorno da sombra do prédio cobre a base e a projeção do topo', () => {
  const store = createStore();
  store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('building', 'rotation', 0);
  store.setObjectParam('building', 'width', 10);
  store.setObjectParam('building', 'depth', 8);
  store.setObjectParam('building', 'height', 20);
  store.setSun({ elevation: 45, azimuth: 90 });

  const { polygon } = store.shadow('building');
  const xs = polygon.map((p) => p.x);
  const zs = polygon.map((p) => p.z);
  // Base entre −5 e 5 em X; o topo projeta 20 m para −X.
  near(Math.max(...xs), 5, 1e-9);
  near(Math.min(...xs), -25, 1e-9);
  near(Math.max(...zs), 4, 1e-9);
  near(Math.min(...zs), -4, 1e-9);
  // Área do paralelogramo: 8 m de profundidade × 30 m de extensão.
  near(store.shadow('building').area, 8 * 30, 1e-6);
});

test('a régua mede o mesmo que a geometria pura', () => {
  const store = createStore();
  const a = store.addPoint({ x: 0, y: 0, z: 0 });
  const b = store.addPoint({ x: 3, y: 4, z: 12 });
  const c = store.addConstruction('ruler', [a, b]);
  const m = findMeasure(store, c.id);
  near(m.distance3D, 13);
  near(m.horizontal, Math.hypot(3, 12));
  near(m.vertical, 4);
});

test('no modo desafio nada que revele a altura escapa', () => {
  const store = createStore();
  store.state.hiddenValues = new Set(['building.height']);

  const regua = store.addConstruction('ruler', ['building:v0', 'building:v4']);
  const sombra = store.addConstruction('shadow', ['building:v4']);
  const visada = store.addConstruction('sight', ['observer:eye', 'building:centerTop']);
  const chao = store.addConstruction('ruler', ['building:v0', 'building:v1']);

  assert.ok(store.measureRevealsSecret(regua), 'régua vertical no prédio revela a altura');
  assert.ok(store.measureRevealsSecret(sombra), 'sombra do topo revela a altura');
  assert.ok(store.measureRevealsSecret(visada), 'visada até o topo revela a altura');
  assert.ok(!store.measureRevealsSecret(chao), 'medida no chão pode aparecer');
  assert.ok(store.isPointSecret(store.getPoint('building:v4')));
  assert.ok(!store.isPointSecret(store.getPoint('building:v0')));
});
