/**
 * Testes do estado da cena e dos experimentos (sem DOM).
 * Garantem que as medidas se atualizam quando algo se move e que o
 * resultado dos experimentos coincide com a geometria verdadeira.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createStore } from '../src/model/store.js';
import { EXPERIMENTS, evaluate, experimentById, verifyAnswer } from '../src/experiments/index.js';
import { shadowOfPoint } from '../src/core/solar.js';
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

/**
 * Mede como um estudante mediria: a trena vai do pé do prédio até a ponta da
 * sombra e o transferidor fica na ponta da sombra, entre o chão e o topo.
 */
function medirSombra(store, { topo, base }) {
  const sol = store.state.sun;
  const ponta = shadowOfPoint(store.getPoint(topo).pos, sol.elevation, sol.azimuth, 0);
  const pe = store.addPoint(store.getPoint(base).pos, { origin: base });
  const fim = store.addPoint(ponta);
  const alto = store.addPoint(store.getPoint(topo).pos, { origin: topo });
  store.addConstruction('ruler', [pe, fim]);
  store.addConstruction('angle', [alto, fim, pe]);
}

test('a altura sai das medidas do estudante, não de valores prontos', () => {
  const store = createStore();
  const def = experimentById('shadow-height');
  def.setup(store, { challenge: false });

  // Sem medir nada, o experimento não entrega resultado nenhum.
  const semMedidas = evaluate(def, store);
  assert.equal(semMedidas.computed, null);
  assert.equal(semMedidas.missing.length, 2);

  medirSombra(store, { topo: 'building:v4', base: 'building:v0' });

  const comMedidas = evaluate(def, store);
  near(comMedidas.computed, comMedidas.trueValue, 1e-9);
  near(comMedidas.trueValue, store.state.objects.building.height);
});

test('experimento da pirâmide combina duas medidas de trena', () => {
  const store = createStore();
  const def = experimentById('pyramid-study');
  def.setup(store);

  const centro = store.getPoint('pyramid:center').pos;
  const meio = store.getPoint('pyramid:mid0').pos;
  const apice = store.getPoint('pyramid:apex').pos;

  const c1 = store.addPoint(centro, { origin: 'pyramid:center' });
  const m1 = store.addPoint(meio, { origin: 'pyramid:mid0' });
  store.addConstruction('ruler', [c1, m1]);

  const c2 = store.addPoint(centro, { origin: 'pyramid:center' });
  const a1 = store.addPoint(apice, { origin: 'pyramid:apex' });
  store.addConstruction('ruler', [c2, a1]);

  const data = evaluate(def, store);
  near(data.computed, data.trueValue, 1e-9);
});

test('mudou o Sol, a medida antiga não vale mais: é preciso medir de novo', () => {
  const store = createStore();
  const def = experimentById('shadow-height');
  def.setup(store, { challenge: false });
  medirSombra(store, { topo: 'building:v4', base: 'building:v0' });
  near(evaluate(def, store).computed, evaluate(def, store).trueValue, 1e-9);

  store.setSun({ elevation: 55 });
  store.clearAll();
  medirSombra(store, { topo: 'building:v4', base: 'building:v0' });
  const depois = evaluate(def, store);
  near(depois.computed, depois.trueValue, 1e-9);

  store.setObjectParam('building', 'height', 27);
  store.clearAll();
  medirSombra(store, { topo: 'building:v4', base: 'building:v0' });
  const maisAlto = evaluate(def, store);
  near(maisAlto.computed, 27, 1e-9);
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

test('desfazer e refazer voltam e avançam a cena', () => {
  const store = createStore();
  const a = store.addPoint({ x: 0, y: 0, z: 0 });
  const b = store.addPoint({ x: 3, y: 4, z: 0 });
  const c = store.addConstruction('ruler', [a, b]);
  near(findMeasure(store, c.id).distance3D, 5);

  assert.equal(store.history().canUndo, true);
  store.undo(); // desfaz a régua
  assert.equal(store.state.constructions.length, 0);
  assert.equal(store.state.freePoints.size, 2);

  store.undo(); // desfaz o segundo ponto
  assert.equal(store.state.freePoints.size, 1);

  store.redo();
  store.redo();
  assert.equal(store.state.constructions.length, 1);
  near(findMeasure(store, store.state.constructions[0].id).distance3D, 5);
  assert.equal(store.history().canRedo, false);
});

test('um arrasto inteiro vale um único passo de desfazer', () => {
  const store = createStore();
  const a = store.addPoint({ x: 0, y: 0, z: 0 });
  const b = store.addPoint({ x: 10, y: 0, z: 0 });
  store.addConstruction('ruler', [a, b]);

  store.beginGesture();
  for (let x = 10; x <= 20; x++) store.movePoint(b, { x, y: 0, z: 0 });
  store.endGesture();
  near(findMeasure(store, store.state.constructions[0].id).distance3D, 20);

  store.undo(); // volta para antes do arrasto inteiro
  near(findMeasure(store, store.state.constructions[0].id).distance3D, 10);
});

test('desfazer depois de uma nova ação limpa o refazer', () => {
  const store = createStore();
  store.addPoint({ x: 0, y: 0, z: 0 });
  store.undo();
  assert.equal(store.history().canRedo, true);
  store.addPoint({ x: 1, y: 0, z: 0 });
  assert.equal(store.history().canRedo, false);
});

test('mudanças de Sol e de objeto entram no histórico', () => {
  const store = createStore();
  const alturaInicial = store.state.objects.building.height;
  store.setSun({ elevation: 60 });
  store.setObjectParam('building', 'height', 40);
  near(store.state.objects.building.height, 40);

  store.undo();
  near(store.state.objects.building.height, alturaInicial);
  store.undo();
  near(store.state.sun.elevation, 35);
});

test('a esfera tem raio, área e volume coerentes com as fórmulas', () => {
  const store = createStore();
  store.setObjectParam('sphere', 'radius', 6);
  const m = store.geometry('sphere').metrics;
  near(m.raio, 6);
  near(m.diâmetro, 12);
  near(m['comprimento do equador'], 2 * Math.PI * 6);
  near(m['área da superfície'], 4 * Math.PI * 36);
  near(m.volume, (4 / 3) * Math.PI * 216);

  // O centro fica a uma altura igual ao raio: a esfera encosta no chão.
  near(store.getPoint('sphere:center').pos.y, 6);
  near(store.getPoint('sphere:bottom').pos.y, 0);
  near(
    G.distance3D(store.getPoint('sphere:west').pos, store.getPoint('sphere:east').pos),
    12,
  );
});

test('a sombra da esfera com o Sol a pino é o círculo do equador', () => {
  const store = createStore();
  store.setObjectParam('sphere', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('sphere', 'radius', 4);
  store.setObjectParam('building', 'hidden', true);
  store.setObjectParam('pyramid', 'hidden', true);
  store.setSun({ elevation: 90, azimuth: 0 });

  const { area } = store.shadow('sphere');
  const exata = Math.PI * 16;
  // O contorno é um polígono de 48 lados inscrito no círculo.
  assert.ok(Math.abs(area - exata) / exata < 0.005, `área ${area} longe de ${exata}`);
});

test('na vista de frente o prédio vira um retângulo de base e altura reais', () => {
  const store = createStore();
  store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('building', 'width', 14);
  store.setObjectParam('building', 'depth', 10);
  store.setObjectParam('building', 'height', 21);
  store.setObjectParam('pyramid', 'hidden', true);
  store.setObjectParam('sphere', 'hidden', true);
  store.setView('2d');

  const cantos = store.allPoints().filter((p) => p.owner === 'building' && p.role.includes('canto'));
  assert.equal(cantos.length, 4);
  assert.ok(cantos.every((p) => p.pos.z === 0), 'a silhueta vive no plano z = 0');

  const xs = cantos.map((p) => p.pos.x);
  const ys = cantos.map((p) => p.pos.y);
  near(Math.max(...xs) - Math.min(...xs), 14); // base
  near(Math.max(...ys) - Math.min(...ys), 21); // altura

  // O observador não aparece: ele não está no plano de desenho.
  assert.equal(store.getPoint('observer:foot'), null);
});

test('na vista de frente a pirâmide vira um triângulo', () => {
  const store = createStore();
  store.setObjectParam('pyramid', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('pyramid', 'base', 20);
  store.setObjectParam('pyramid', 'height', 15);
  store.setObjectParam('building', 'hidden', true);
  store.setObjectParam('sphere', 'hidden', true);
  store.setView('2d');

  const cantos = store.allPoints().filter((p) => p.owner === 'pyramid' && p.role.includes('canto'));
  assert.equal(cantos.length, 3);
  const topo = cantos.find((p) => p.pos.y > 0);
  near(topo.pos.y, 15);
  near(topo.pos.x, 0);
});

test('a ferramenta de área mede a fachada do prédio', () => {
  const store = createStore();
  store.setObjectParam('building', 'position', { x: 0, y: 0, z: 0 });
  store.setObjectParam('building', 'width', 10);
  store.setObjectParam('building', 'height', 18);
  store.setObjectParam('building', 'rotation', 0);

  const cantos = ['building:v3', 'building:v2', 'building:v6', 'building:v7'].map((id) =>
    store.addPoint(store.getPoint(id).pos, { origin: id }),
  );
  const c = store.addConstruction('area', cantos);
  const m = findMeasure(store, c.id);
  near(m.area, 180);
  near(m.perimeter, 56);
  near(m.planarity, 0, 1e-12);
});

test('o experimento da fachada usa a base e a altura medidas', () => {
  const store = createStore();
  const def = experimentById('facade-area');
  store.setView('2d');
  def.setup(store);

  const cantos = store.allPoints().filter((p) => p.owner === 'building' && p.role.includes('canto'));
  const base = cantos.filter((p) => p.pos.y === 0).sort((a, b) => a.pos.x - b.pos.x);
  const topo = cantos.filter((p) => p.pos.y > 0).sort((a, b) => a.pos.x - b.pos.x);

  const b1 = store.addPoint(base[0].pos, { origin: base[0].id });
  const b2 = store.addPoint(base[1].pos, { origin: base[1].id });
  store.addConstruction('ruler', [b1, b2]);

  const h1 = store.addPoint(base[0].pos, { origin: base[0].id });
  const h2 = store.addPoint(topo[0].pos, { origin: topo[0].id });
  store.addConstruction('ruler', [h1, h2]);

  const data = evaluate(def, store);
  near(data.computed, data.trueValue, 1e-9);
});
