/**
 * ESTADO DA CENA.
 *
 * Guarda objetos, pontos, construções, Sol, seleção e experimento ativo.
 * Toda medida exibida na interface nasce aqui, sempre recalculada a partir
 * das coordenadas reais (nenhum valor é armazenado "pronto").
 *
 * Fluxo: mutação → rebuild() → emit('change') → interface e renderização.
 */

import { createEmitter } from './events.js';
import { buildingGeometry, pyramidGeometry, sphereGeometry } from '../core/solids.js';
import * as G from '../core/geometry.js';
import * as S from '../core/solar.js';
import { sub, normalize, add, scale, length } from '../core/vec3.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function createStore() {
  const emitter = createEmitter();
  let pointSeq = 0;
  let constructionSeq = 0;

  const state = {
    objects: {
      building: {
        id: 'building',
        label: 'Prédio',
        kind: 'box',
        width: 10,
        depth: 8,
        height: 18,
        position: { x: -12, y: 0, z: 0 },
        rotation: 0,
        hidden: false,
      },
      pyramid: {
        id: 'pyramid',
        label: 'Pirâmide',
        kind: 'pyramid',
        base: 16,
        height: 12,
        position: { x: 14, y: 0, z: 4 },
        rotation: 0,
        hidden: false,
      },
      sphere: {
        id: 'sphere',
        label: 'Esfera',
        kind: 'sphere',
        radius: 5,
        position: { x: 30, y: 0, z: -6 },
        hidden: false,
      },
      observer: {
        id: 'observer',
        label: 'Observador',
        kind: 'observer',
        position: { x: -12, y: 0, z: 26 },
        eyeHeight: 1.7,
      },
    },
    sun: { elevation: 35, azimuth: 135, distance: 120 },
    freePoints: new Map(), // id -> { id, name, pos }
    constructions: [], // { id, type, refs, options }
    selection: [], // ids de pontos, na ordem em que foram clicados
    activeTool: 'ruler',
    view: '3d', // '3d' completo ou '2d' (vista de frente, plano z = 0)
    mode: 'free',
    experiment: null,
    hiddenValues: new Set(), // chaves ocultadas pelo modo desafio
    // Resultados do rebuild (somente leitura para o restante da aplicação):
    runtime: {
      points: new Map(),
      geometries: {},
      shadows: {},
      sunVector: null,
    },
  };

  /* ---------------------------------------------------------------- */
  /* Reconstrução                                                      */
  /* ---------------------------------------------------------------- */

  function nextPointName() {
    const used = new Set([...state.freePoints.values()].map((p) => p.name));
    for (let i = 0; i < 1000; i++) {
      const name = i < 26 ? LETTERS[i] : `${LETTERS[i % 26]}${Math.floor(i / 26)}`;
      if (!used.has(name)) return name;
    }
    return `P${++pointSeq}`;
  }

  function addRuntimePoint(points, p) {
    points.set(p.id, p);
    return p;
  }

  /**
   * Pontos da silhueta de um sólido vista de frente (projeção em z = 0).
   * Para prisma e pirâmide, o contorno é o fecho convexo dos vértices
   * projetados; a esfera recebe seus pontos notáveis diretamente.
   */
  function silhouetteAnchors(g, object) {
    if (g.kind === 'sphere') {
      const r = g.radius;
      const c = { x: g.center.x, y: g.center.y, z: 0 };
      return [
        { id: 'sphere:center', name: 'O', pos: c, role: 'centro' },
        { id: 'sphere:top', name: 'T', pos: { x: c.x, y: c.y + r, z: 0 }, role: 'topo' },
        { id: 'sphere:bottom', name: 'P', pos: { x: c.x, y: c.y - r, z: 0 }, role: 'base' },
        { id: 'sphere:west', name: 'W', pos: { x: c.x - r, y: c.y, z: 0 }, role: 'esquerda' },
        { id: 'sphere:east', name: 'E', pos: { x: c.x + r, y: c.y, z: 0 }, role: 'direita' },
      ];
    }

    const projected = g.vertices.map((p) => ({ x: p.x, y: p.y, z: 0 }));
    const hull = G.convexHullXY(projected);
    const round = (v) => Math.round(v * 1e6) / 1e6;
    const unique = [];
    for (const p of hull) {
      if (!unique.some((q) => round(q.x) === round(p.x) && round(q.y) === round(p.y))) {
        unique.push(p);
      }
    }
    const minY = Math.min(...unique.map((p) => p.y));
    const anchors = unique.map((p, i) => ({
      id: `${g.id}:s${i}`,
      name: `${g.id === 'building' ? 'B' : 'P'}${i + 1}`,
      pos: p,
      role: Math.abs(p.y - minY) < 1e-6 ? 'canto da base' : 'canto do topo',
    }));
    anchors.push({
      id: `${g.id}:sbase`,
      name: 'M',
      pos: { x: object.position.x, y: minY, z: 0 },
      role: 'meio da base',
    });
    return anchors;
  }

  /** Recalcula geometrias, pontos derivados, sombras e medidas. */
  function rebuild() {
    const points = new Map();
    const o = state.objects;

    const geometries = {
      building: buildingGeometry(o.building),
      pyramid: pyramidGeometry(o.pyramid),
      sphere: sphereGeometry(o.sphere),
    };

    // 1. Pontos ancorados nos objetos presentes na cena.
    //    No modo 2D o que existe é a silhueta vista de frente: o prédio vira um
    //    retângulo, a pirâmide um triângulo e a esfera um círculo. Os cantos
    //    saem da projeção dos vértices reais, então medir base e altura ali dá
    //    exatamente as dimensões do sólido.
    const flat = state.view === '2d';
    for (const g of Object.values(geometries)) {
      if (o[g.id]?.hidden) continue;
      const anchors = flat ? silhouetteAnchors(g, o[g.id]) : g.anchors;
      for (const a of anchors) {
        addRuntimePoint(points, {
          id: a.id,
          name: a.name,
          pos: a.pos,
          kind: 'anchor',
          owner: g.id,
          role: a.role,
          draggable: false,
        });
      }
    }

    // Observador: ponto de pé e ponto do olho. Ele vive fora do plano de
    // desenho, então não aparece na vista de frente.
    const obs = o.observer;
    if (!flat) {
      addRuntimePoint(points, {
        id: 'observer:foot',
        name: 'Obs',
        pos: { ...obs.position },
        kind: 'anchor',
        owner: 'observer',
        role: 'observador (pé)',
        draggable: true,
      });
      addRuntimePoint(points, {
        id: 'observer:eye',
        name: 'Olho',
        pos: { x: obs.position.x, y: obs.position.y + obs.eyeHeight, z: obs.position.z },
        kind: 'anchor',
        owner: 'observer',
        role: 'observador (olho)',
        draggable: false,
      });
    }

    // 2. Pontos livres criados pelo usuário.
    //    `origin` guarda o vértice em que a ponta foi encaixada; herdar dali o
    //    dono mantém o sigilo do modo desafio mesmo medindo com a trena.
    for (const p of state.freePoints.values()) {
      addRuntimePoint(points, {
        id: p.id,
        name: p.name,
        pos: { ...p.pos },
        kind: 'free',
        owner: p.origin ? points.get(p.origin)?.owner : undefined,
        origin: p.origin,
        draggable: true,
      });
    }

    // 3. Pontos derivados por construções (na ordem de criação).
    for (const c of state.constructions) {
      const refs = c.refs.map((id) => points.get(id));
      c.valid = refs.every(Boolean);
      if (!c.valid) continue;

      if (c.type === 'projection') {
        const src = refs[0];
        const pos = G.projectToGround(src.pos, 0);
        addRuntimePoint(points, {
          id: `${c.id}:foot`,
          name: `${src.name}'`,
          pos,
          kind: 'derived',
          owner: c.id,
          role: 'projeção no chão',
          draggable: false,
        });
      }

      if (c.type === 'perpendicular') {
        const [p, a, b] = refs;
        const { foot } = G.perpendicularThrough(p.pos, a.pos, b.pos);
        addRuntimePoint(points, {
          id: `${c.id}:foot`,
          name: `${p.name}⊥`,
          pos: foot,
          kind: 'derived',
          owner: c.id,
          role: 'pé da perpendicular',
          draggable: false,
        });
      }

      if (c.type === 'sight') {
        const [from, to] = refs;
        addRuntimePoint(points, {
          id: `${c.id}:level`,
          name: `${from.name}ₕ`,
          pos: { x: to.pos.x, y: from.pos.y, z: to.pos.z },
          kind: 'derived',
          owner: c.id,
          role: 'referência horizontal',
          draggable: false,
        });
      }

      if (c.type === 'shadow') {
        const src = refs[0];
        const tip = S.shadowOfPoint(src.pos, state.sun.elevation, state.sun.azimuth, 0);
        if (tip) {
          addRuntimePoint(points, {
            id: `${c.id}:tip`,
            name: `${src.name}ₛ`,
            pos: tip,
            kind: 'derived',
            owner: c.id,
            role: 'sombra do ponto',
            draggable: false,
          });
        } else {
          c.valid = false;
        }
      }

      if (c.type === 'parallel') {
        const [p, a, b] = refs;
        const { end } = G.parallelThrough(p.pos, a.pos, b.pos);
        addRuntimePoint(points, {
          id: `${c.id}:end`,
          name: `${p.name}∥`,
          pos: end,
          kind: 'derived',
          owner: c.id,
          role: 'extremo da paralela',
          draggable: false,
        });
      }
    }

    // 4. Sol e sombras geométricas.
    const sunVec = S.sunVector(state.sun.elevation, state.sun.azimuth);
    const shadows = {};
    for (const g of Object.values(geometries)) {
      if (o[g.id]?.hidden || flat) {
        // Na vista de frente a sombra não é desenhada: ela depende do azimute,
        // que só faz sentido no espaço.
        shadows[g.id] = { polygon: [], source: [], area: 0 };
        continue;
      }
      // A esfera não tem vértices: quem projeta sombra é o círculo máximo
      // perpendicular ao raio de luz.
      const casters = g.silhouette ? g.silhouette(sunVec) : g.vertices;
      const { polygon, source } = S.shadowPolygon(
        casters,
        state.sun.elevation,
        state.sun.azimuth,
      );
      shadows[g.id] = {
        polygon,
        source,
        area: polygon.length >= 3 ? G.polygonAreaXZ(polygon) : 0,
      };
    }

    state.runtime = { points, geometries, shadows, sunVector: sunVec };

    // 5. Medidas de cada construção (derivadas das coordenadas atuais).
    for (const c of state.constructions) {
      c.measure = c.valid ? computeMeasure(c, points) : null;
    }
  }

  /** Calcula as medidas de uma construção a partir dos pontos atuais. */
  function computeMeasure(c, points) {
    const P = c.refs.map((id) => points.get(id));
    switch (c.type) {
      case 'segment':
      case 'distance':
      case 'ruler': {
        const [a, b] = P;
        return { ...G.measureBetween(a.pos, b.pos), names: [a.name, b.name] };
      }
      case 'angle': {
        const [a, b, cc] = P;
        const u = sub(a.pos, b.pos);
        const v = sub(cc.pos, b.pos);
        return {
          angleDeg: G.angleBetweenDeg(u, v),
          armA: length(u),
          armC: length(v),
          names: [a.name, b.name, cc.name],
          vertex: b.pos,
          dirA: normalize(u),
          dirC: normalize(v),
        };
      }
      case 'projection': {
        const src = P[0];
        const foot = points.get(`${c.id}:foot`);
        return {
          height: src.pos.y,
          names: [src.name, foot.name],
          foot: foot.pos,
        };
      }
      case 'sight': {
        const [from, to] = P;
        const level = points.get(`${c.id}:level`);
        return {
          names: [from.name, to.name],
          horizontal: G.horizontalDistance(from.pos, to.pos),
          vertical: G.verticalDelta(from.pos, to.pos),
          distance3D: G.distance3D(from.pos, to.pos),
          elevationDeg: G.elevationAngleDeg(from.pos, to.pos),
          azimuthDeg: G.azimuthDeg(sub(to.pos, from.pos)),
          level: level.pos,
        };
      }
      case 'shadow': {
        const src = P[0];
        const tip = points.get(`${c.id}:tip`);
        if (!tip) return null;
        const shadowLength = G.horizontalDistance(G.projectToGround(src.pos), tip.pos);
        return {
          names: [src.name, tip.name],
          height: src.pos.y,
          shadowLength,
          rayLength: G.distance3D(src.pos, tip.pos),
          elevationDeg: state.sun.elevation,
          azimuthDeg: state.sun.azimuth,
          tip: tip.pos,
          foot: G.projectToGround(src.pos),
        };
      }
      case 'perpendicular': {
        const [p, a, b] = P;
        const res = G.perpendicularThrough(p.pos, a.pos, b.pos);
        return {
          distance: G.distance3D(p.pos, res.foot),
          names: [p.name, a.name, b.name],
          foot: res.foot,
        };
      }
      case 'parallel': {
        const [p, a, b] = P;
        return {
          length: G.distance3D(a.pos, b.pos),
          names: [p.name, a.name, b.name],
          direction: normalize(sub(b.pos, a.pos)),
        };
      }
      case 'area': {
        const pts = P.map((p) => p.pos);
        return {
          names: P.map((p) => p.name),
          area: G.polygonArea3D(pts),
          perimeter: G.polygonPerimeter(pts),
          planarity: G.planarityDeviation(pts),
          points: pts,
        };
      }
      case 'triangle': {
        const [a, b, cc] = P;
        return {
          ...G.triangleMetrics(a.pos, b.pos, cc.pos),
          names: [a.name, b.name, cc.name],
        };
      }
      case 'plane': {
        const [a, b] = P;
        const plane = G.verticalPlaneThrough(a.pos, b.pos);
        return {
          plane,
          names: [a.name, b.name],
          width: G.horizontalDistance(a.pos, b.pos),
        };
      }
      default:
        return null;
    }
  }

  function changed(reason = 'update') {
    rebuild();
    emitter.emit('change', { state, reason });
  }

  /* ---------------------------------------------------------------- */
  /* Histórico (desfazer e refazer)                                    */
  /* ---------------------------------------------------------------- */

  /*
   * O histórico guarda instantâneos do estado editável: objetos, Sol, pontos,
   * construções, seleção e experimento. Medidas e pontos derivados ficam de
   * fora porque são recalculados pelo rebuild.
   *
   * Um gesto (arrastar uma ponta, puxar um deslizante) gera muitas mutações
   * seguidas: `beginGesture` faz o conjunto todo valer um único passo de
   * desfazer, que é o que se espera de um Ctrl+Z.
   */
  const HISTORY_LIMIT = 60;
  const past = [];
  const future = [];
  let gesture = null;
  let restoring = false;

  function snapshot() {
    return {
      objects: structuredClone(state.objects),
      sun: { ...state.sun },
      freePoints: [...state.freePoints.values()].map((p) => ({ ...p, pos: { ...p.pos } })),
      constructions: state.constructions.map((c) => ({
        id: c.id,
        type: c.type,
        refs: [...c.refs],
        options: { ...c.options },
      })),
      selection: [...state.selection],
      experiment: state.experiment ? { ...state.experiment } : null,
      mode: state.mode,
      view: state.view,
      hiddenValues: [...state.hiddenValues],
      pointSeq,
      constructionSeq,
    };
  }

  function restore(snap) {
    restoring = true;
    state.objects = structuredClone(snap.objects);
    state.sun = { ...snap.sun };
    state.freePoints = new Map(snap.freePoints.map((p) => [p.id, { ...p, pos: { ...p.pos } }]));
    state.constructions = snap.constructions.map((c) => ({
      ...c,
      refs: [...c.refs],
      valid: true,
      measure: null,
    }));
    state.selection = [...snap.selection];
    state.experiment = snap.experiment ? { ...snap.experiment } : null;
    state.mode = snap.mode;
    state.view = snap.view ?? '3d';
    state.hiddenValues = new Set(snap.hiddenValues);
    // Os contadores voltam junto para novos ids não colidirem com os antigos.
    pointSeq = snap.pointSeq;
    constructionSeq = snap.constructionSeq;
    restoring = false;
    changed('history');
    emitter.emit('history', historyState());
  }

  /** Registra o estado anterior à mutação. */
  function record() {
    if (restoring) return;
    if (gesture) {
      if (gesture.recorded) return;
      gesture.recorded = true;
    }
    past.push(snapshot());
    if (past.length > HISTORY_LIMIT) past.shift();
    future.length = 0;
    emitter.emit('history', historyState());
  }

  const historyState = () => ({ canUndo: past.length > 0, canRedo: future.length > 0 });

  /* ---------------------------------------------------------------- */
  /* API pública                                                       */
  /* ---------------------------------------------------------------- */

  const api = {
    state,
    on: emitter.on,
    emit: emitter.emit,
    rebuild,
    changed,

    getPoint: (id) => state.runtime.points.get(id) || null,
    allPoints: () => [...state.runtime.points.values()],

    setObjectParam(objectId, key, value) {
      const obj = state.objects[objectId];
      if (!obj) return;
      record();
      if (key === 'position') obj.position = { ...obj.position, ...value };
      else obj[key] = value;
      changed(`object:${objectId}`);
    },

    moveObject(objectId, position) {
      const obj = state.objects[objectId];
      if (!obj) return;
      record();
      obj.position = { ...obj.position, ...position };
      changed(`object:${objectId}`);
    },

    setSun(patch) {
      record();
      Object.assign(state.sun, patch);
      changed('sun');
    },

    addPoint(pos, { name, origin } = {}) {
      record();
      const id = `p${++pointSeq}`;
      const place = state.view === '2d' ? { x: pos.x, y: pos.y, z: 0 } : { ...pos };
      const point = { id, name: name || nextPointName(), pos: place, origin };
      state.freePoints.set(id, point);
      changed('point:add');
      return id;
    },

    movePoint(id, pos) {
      const free = state.freePoints.get(id);
      if (free) {
        record();
        // Na vista de frente tudo vive no plano z = 0.
        free.pos = state.view === '2d' ? { x: pos.x, y: pos.y, z: 0 } : { ...pos };
        changed('point:move');
        return true;
      }
      if (id === 'observer:foot') {
        record();
        state.objects.observer.position = { x: pos.x, y: 0, z: pos.z };
        changed('object:observer');
        return true;
      }
      return false;
    },

    removePoint(id) {
      if (!state.freePoints.has(id)) return false;
      record();
      state.freePoints.delete(id);
      state.constructions = state.constructions.filter((c) => !c.refs.includes(id));
      state.selection = state.selection.filter((s) => s !== id);
      changed('point:remove');
      return true;
    },

    addConstruction(type, refs, options = {}) {
      record();
      const id = `c${++constructionSeq}`;
      const c = { id, type, refs: [...refs], options, valid: true, measure: null };
      state.constructions.push(c);
      changed('construction:add');
      return c;
    },

    removeConstruction(id) {
      const before = state.constructions.length;
      record();
      state.constructions = state.constructions.filter(
        (c) => c.id !== id && !c.refs.some((r) => r.startsWith(`${id}:`)),
      );
      if (state.constructions.length !== before) changed('construction:remove');
    },

    clearConstructions() {
      record();
      state.constructions = [];
      changed('construction:clear');
    },

    clearAll() {
      record();
      state.constructions = [];
      state.freePoints.clear();
      state.selection = [];
      changed('clear');
    },

    setTool(toolId) {
      state.activeTool = toolId;
      state.selection = [];
      emitter.emit('tool', toolId);
      changed('tool');
    },

    select(id, additive = false) {
      if (!id) {
        state.selection = [];
      } else if (additive) {
        state.selection = state.selection.includes(id)
          ? state.selection.filter((s) => s !== id)
          : [...state.selection, id];
      } else {
        state.selection = [id];
      }
      changed('selection');
    },

    pushSelection(id) {
      state.selection = [...state.selection, id];
      changed('selection');
    },

    setSelection(ids) {
      state.selection = [...ids];
      changed('selection');
    },

    setMode(mode) {
      state.mode = mode;
      changed('mode');
    },

    setExperiment(experiment) {
      state.experiment = experiment;
      changed('experiment');
    },

    /**
     * Alterna entre a vista 3D e a vista de frente (2D).
     * As construções são limpas na troca: uma medida tomada no espaço não tem
     * o mesmo significado no plano, e o contrário também vale.
     */
    setView(view) {
      if (state.view === view) return;
      record();
      state.view = view === '2d' ? '2d' : '3d';
      state.constructions = [];
      state.freePoints.clear();
      state.selection = [];
      changed('view');
      emitter.emit('view', state.view);
    },

    /* Desfazer e refazer. */
    undo() {
      if (!past.length) return false;
      future.push(snapshot());
      restore(past.pop());
      return true;
    },

    redo() {
      if (!future.length) return false;
      past.push(snapshot());
      restore(future.pop());
      return true;
    },

    /** Agrupa as mutações de um arrasto num único passo de desfazer. */
    beginGesture() {
      gesture = { recorded: false };
    },

    endGesture() {
      gesture = null;
    },

    /** Marca um ponto de partida: um experimento novo zera o histórico. */
    resetHistory() {
      past.length = 0;
      future.length = 0;
      emitter.emit('history', historyState());
    },

    history: historyState,

    /*
     * Sigilo do modo desafio.
     *
     * Esconder o valor no painel não basta: a altura procurada também aparece
     * na cota de uma régua entre base e topo, no rótulo "altura" da sombra e
     * nas coordenadas do ponto selecionado. Estes predicados são a fonte única
     * dessa decisão, usada tanto pela interface quanto pela renderização.
     */
    isHeightSecret: (ownerId) => !!ownerId && state.hiddenValues.has(`${ownerId}.height`),

    /** O ponto revela a altura escondida de um objeto? */
    isPointSecret(point) {
      return !!point && api.isHeightSecret(point.owner) && point.pos.y > 0.01;
    },

    /**
     * A medida da construção revela a altura escondida?
     * Vale para régua/segmento entre dois pontos do mesmo objeto com desnível,
     * e para sombra, projeção e visada que partem de um ponto elevado dele.
     */
    measureRevealsSecret(c) {
      if (!state.hiddenValues.size || !c?.refs?.length) return false;
      const pts = c.refs.map((id) => state.runtime.points.get(id));
      if (pts.some((p) => !p)) return false;
      if (['segment', 'distance', 'ruler'].includes(c.type)) {
        const [a, b] = pts;
        return (
          api.isHeightSecret(a.owner) &&
          a.owner === b.owner &&
          Math.abs(a.pos.y - b.pos.y) > 0.01
        );
      }
      if (c.type === 'shadow' || c.type === 'projection') return api.isPointSecret(pts[0]);
      if (c.type === 'sight') return api.isPointSecret(pts[1]);
      return false;
    },

    /* Consultas geométricas usadas por experimentos e interface. */
    geometry: (id) => state.runtime.geometries[id],
    shadow: (id) => state.runtime.shadows[id],
    sunVector: () => state.runtime.sunVector,
  };

  rebuild();
  return api;
}

/* Reexporta utilitários vetoriais usados por consumidores do estado. */
export { add, scale, sub, normalize };
