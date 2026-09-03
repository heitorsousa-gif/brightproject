/**
 * Testes do núcleo geométrico (node --test, sem dependências).
 * Verificam que as medidas vêm da matemática vetorial real.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import * as V from '../src/core/vec3.js';
import * as G from '../src/core/geometry.js';
import * as S from '../src/core/solar.js';
import { buildingGeometry, pyramidGeometry } from '../src/core/solids.js';

const near = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) <= eps, `esperado ${b}, obtido ${a} (tolerância ${eps})`);

/* ------------------------- vetores ------------------------- */

test('produto escalar e vetorial', () => {
  const u = V.v3(1, 2, 3);
  const w = V.v3(-4, 5, 6);
  near(V.dot(u, w), 24);
  assert.deepEqual(V.cross(u, w), { x: -3, y: -18, z: 13 });
});

test('ângulo entre vetores é estável em casos extremos', () => {
  near(V.toDegrees(V.angleBetween(V.v3(1, 0, 0), V.v3(0, 1, 0))), 90);
  near(V.toDegrees(V.angleBetween(V.v3(1, 0, 0), V.v3(-1, 0, 0))), 180);
  near(V.toDegrees(V.angleBetween(V.v3(1, 0, 0), V.v3(1, 1e-12, 0))), 0, 1e-6);
});

test('rotação em torno de Y preserva norma', () => {
  const p = V.v3(3, 5, -2);
  const r = V.rotateY(p, V.toRadians(37));
  near(V.length(r), V.length(p), 1e-12);
  near(r.y, p.y);
});

/* ------------------------- distâncias ------------------------- */

test('distância 3D, horizontal e desnível', () => {
  const a = V.v3(0, 0, 0);
  const b = V.v3(3, 4, 4);
  near(G.horizontalDistance(a, b), 5);
  near(G.verticalDelta(a, b), 4);
  near(G.distance3D(a, b), Math.sqrt(41));
});

test('triângulo 3-4-5 fecha com ângulo reto', () => {
  const a = V.v3(0, 0, 0);
  const b = V.v3(3, 0, 0);
  const c = V.v3(3, 4, 0);
  near(G.distance3D(a, c), 5);
  near(G.angleAtVertexDeg(a, b, c), 90);
  const t = G.triangleMetrics(a, b, c);
  near(t.area, 6);
  near(t.angles.A + t.angles.B + t.angles.C, 180, 1e-9);
});

/* ------------------------- ângulos ------------------------- */

test('ângulo de elevação e azimute', () => {
  near(G.elevationAngleDeg(V.v3(0, 0, 0), V.v3(10, 10, 0)), 45);
  near(G.elevationAngleDeg(V.v3(0, 0, 0), V.v3(0, 5, 0)), 90);
  near(G.azimuthDeg(V.v3(0, 0, -1)), 0); // norte
  near(G.azimuthDeg(V.v3(1, 0, 0)), 90); // leste
  near(G.azimuthDeg(V.v3(0, 0, 1)), 180); // sul
});

/* ------------------------- projeções ------------------------- */

test('projeção no chão preserva X e Z', () => {
  const p = G.projectToGround(V.v3(2, 17, -5));
  assert.deepEqual(p, { x: 2, y: 0, z: -5 });
});

test('projeção sobre reta e distância ponto-reta', () => {
  const r = G.projectPointOnLine(V.v3(0, 3, 0), V.v3(-5, 0, 0), V.v3(5, 0, 0));
  near(r.point.x, 0);
  near(r.point.y, 0);
  near(r.distance, 3);
  near(G.distancePointLine(V.v3(4, 0, 3), V.v3(0, 0, 0), V.v3(1, 0, 0)), 3);
});

test('interseção raio-plano', () => {
  const hit = G.rayPlaneIntersection(V.v3(0, 10, 0), V.v3(0, -1, 0), G.groundPlane());
  near(hit.t, 10);
  near(hit.point.y, 0);
  assert.equal(G.rayPlaneIntersection(V.v3(0, 10, 0), V.v3(0, 1, 0), G.groundPlane()), null);
  assert.equal(G.rayPlaneIntersection(V.v3(0, 10, 0), V.v3(1, 0, 0), G.groundPlane()), null);
});

test('plano vertical contém os dois pontos e tem normal horizontal', () => {
  const plane = G.verticalPlaneThrough(V.v3(0, 0, 0), V.v3(10, 0, 10));
  near(plane.normal.y, 0);
  near(G.signedDistanceToPlane(V.v3(10, 25, 10), plane), 0, 1e-12);
});

test('perpendicular e paralela', () => {
  const perp = G.perpendicularThrough(V.v3(3, 4, 0), V.v3(0, 0, 0), V.v3(10, 0, 0));
  near(perp.foot.x, 3);
  near(perp.foot.y, 0);
  const par = G.parallelThrough(V.v3(0, 5, 0), V.v3(0, 0, 0), V.v3(4, 0, 3));
  near(G.distance3D(par.start, par.end), 5);
  near(V.angleBetween(V.sub(par.end, par.start), V.v3(4, 0, 3)), 0, 1e-12);
});

/* ------------------------- trigonometria ------------------------- */

test('h = d·tan(θ) e o inverso θ = arctan(h/d)', () => {
  const d = 18;
  const theta = 34.8;
  const h = G.heightFromAngle(d, theta);
  near(G.angleFromHeight(h, d), theta, 1e-9);
  near(G.horizontalFromHeight(h, theta), d, 1e-9);
});

test('erro absoluto e percentual', () => {
  near(G.absoluteError(15.75, 15.74), 0.01, 1e-9);
  near(G.percentError(90, 100), 10);
  assert.equal(G.percentError(0, 0), 0);
});

/* ------------------------- sombras ------------------------- */

test('direção do Sol respeita elevação e azimute', () => {
  const s = S.sunVector(90, 0);
  near(s.y, 1, 1e-12);
  const leste = S.sunVector(0, 90);
  near(leste.x, 1, 1e-12);
  near(leste.y, 0, 1e-12);
  near(V.length(S.sunVector(37, 214)), 1, 1e-12);
});

test('sombra de um ponto: comprimento igual a h/tan(θ)', () => {
  const theta = 35;
  const top = V.v3(0, 20, 0);
  const tip = S.shadowOfPoint(top, theta, 135);
  near(tip.y, 0, 1e-12);
  const d = G.horizontalDistance(G.projectToGround(top), tip);
  near(d, S.shadowLength(20, theta), 1e-9);
  near(S.heightFromShadow(d, theta), 20, 1e-9);
});

test('sombra some quando o Sol está no horizonte ou abaixo', () => {
  assert.equal(S.shadowOfPoint(V.v3(0, 10, 0), 0, 90), null);
  assert.equal(S.shadowOfPoint(V.v3(0, 10, 0), -5, 90), null);
});

test('a sombra aponta para o lado oposto ao Sol', () => {
  const tip = S.shadowOfPoint(V.v3(0, 10, 0), 45, 90); // Sol a leste
  assert.ok(tip.x < 0, 'sombra deve cair para oeste');
  near(tip.x, -10, 1e-9);
});

test('polígono de sombra do prédio tem a área esperada com Sol a pino', () => {
  const b = buildingGeometry({
    width: 10,
    depth: 8,
    height: 20,
    position: V.v3(0, 0, 0),
    rotation: 0,
  });
  const { polygon } = S.shadowPolygon(b.vertices, 89.999999, 0);
  near(G.polygonAreaXZ(polygon), 80, 1e-3);
});

test('sombra do prédio cresce quando o Sol baixa', () => {
  const b = buildingGeometry({
    width: 10,
    depth: 8,
    height: 20,
    position: V.v3(0, 0, 0),
    rotation: 0,
  });
  const alta = S.shadowPolygon(b.vertices, 60, 135);
  const baixa = S.shadowPolygon(b.vertices, 20, 135);
  assert.ok(G.polygonAreaXZ(baixa.polygon) > G.polygonAreaXZ(alta.polygon));
});

/* ------------------------- sólidos ------------------------- */

test('prédio: vértices, altura e diagonais reais', () => {
  const b = buildingGeometry({
    width: 10,
    depth: 8,
    height: 18,
    position: V.v3(4, 0, -3),
    rotation: 0,
  });
  assert.equal(b.vertices.length, 8);
  near(G.distance3D(b.vertices[0], b.vertices[4]), 18);
  near(b.metrics.volume, 10 * 8 * 18);
  near(b.metrics['diagonal espacial'], Math.hypot(10, 8, 18));
  const topo = b.anchors.find((a) => a.id === 'building:centerTop');
  near(topo.pos.x, 4);
  near(topo.pos.y, 18);
});

test('prédio rotacionado mantém dimensões', () => {
  const params = { width: 10, depth: 8, height: 18, position: V.v3(0, 0, 0), rotation: 37 };
  const b = buildingGeometry(params);
  near(G.distance3D(b.vertices[0], b.vertices[1]), 10, 1e-12);
  near(G.distance3D(b.vertices[1], b.vertices[2]), 8, 1e-12);
  near(G.distance3D(b.vertices[0], b.vertices[4]), 18, 1e-12);
});

test('pirâmide: apótema, aresta lateral e volume', () => {
  const a = 20;
  const h = 15;
  const p = pyramidGeometry({ base: a, height: h, position: V.v3(0, 0, 0), rotation: 0 });
  const apex = p.anchors.find((x) => x.id === 'pyramid:apex').pos;
  const mid = p.anchors.find((x) => x.id === 'pyramid:mid0').pos;
  const center = p.anchors.find((x) => x.id === 'pyramid:center').pos;

  near(G.distance3D(center, apex), h, 1e-12);
  near(G.distance3D(center, mid), a / 2, 1e-12);
  near(G.distance3D(mid, apex), Math.hypot(h, a / 2), 1e-12);
  near(G.angleAtVertexDeg(apex, center, mid), 90, 1e-9);
  near(p.metrics.volume, (a * a * h) / 3, 1e-9);
  near(G.distance3D(p.vertices[0], apex), Math.hypot(h, (a * Math.SQRT2) / 2), 1e-12);
});

test('altura da pirâmide recuperada pela sombra do ápice', () => {
  const p = pyramidGeometry({ base: 18, height: 13.5, position: V.v3(-6, 0, 9), rotation: 21 });
  const theta = 41.3;
  const tip = S.shadowOfPoint(p.apex, theta, 118);
  const d = G.horizontalDistance(p.centerBase, tip);
  near(G.heightFromAngle(d, theta), 13.5, 1e-9);
});
