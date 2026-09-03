/**
 * INTERFACE.
 *
 * Constrói a barra de ferramentas (esquerda), o painel de propriedades e
 * medidas (direita) e a barra de contexto (inferior). Lê o estado e dispara
 * mutações; nenhum cálculo geométrico acontece aqui.
 */

import { clear, el, row, section, slider } from './dom.js';
import * as F from '../core/format.js';
import { TOOLS, toolById } from '../tools/index.js';
import { EXPERIMENTS, experimentById, verifyAnswer } from '../experiments/index.js';

/* ------------------------------------------------------------------ */
/* Barra de ferramentas                                                */
/* ------------------------------------------------------------------ */

export function createToolbar(container, store) {
  function render() {
    clear(container);
    container.appendChild(
      el('div', { class: 'panel-head' }, [el('h2', { text: 'Ferramentas' })]),
    );
    const list = el('div', { class: 'tool-list' });
    for (const tool of TOOLS) {
      const active = store.state.activeTool === tool.id;
      list.appendChild(
        el(
          'button',
          {
            class: `tool-button${active ? ' active' : ''}`,
            title: tool.hint,
            onClick: () => store.setTool(tool.id),
          },
          [
            el('span', { class: 'tool-icon', text: tool.icon }),
            el('span', { class: 'tool-label', text: tool.label }),
          ],
        ),
      );
    }
    container.appendChild(list);

    container.appendChild(
      el('div', { class: 'tool-actions' }, [
        el('button', {
          class: 'ghost',
          text: 'Limpar construções',
          onClick: () => store.clearConstructions(),
        }),
        el('button', {
          class: 'ghost',
          text: 'Limpar tudo',
          onClick: () => store.clearAll(),
        }),
      ]),
    );
  }

  store.on('change', render);
  render();
  return { render };
}

/* ------------------------------------------------------------------ */
/* Barra de contexto inferior                                          */
/* ------------------------------------------------------------------ */

export function createStatusBar(container, store) {
  let hovered = null;

  function render() {
    const tool = toolById(store.state.activeTool);
    const picked = store.state.selection.length;
    const step =
      tool.picks && tool.stepHint
        ? tool.stepHint(Math.min(picked, tool.picks - 1))
        : tool.hint;

    clear(container);
    container.appendChild(
      el('div', { class: 'status-left' }, [
        el('span', { class: 'status-tool', text: `${tool.icon} ${tool.label}` }),
        el('span', { class: 'status-step', text: step }),
        tool.picks
          ? el('span', { class: 'status-progress', text: `${picked}/${tool.picks}` })
          : null,
      ]),
    );

    const names = store.state.selection
      .map((id) => store.getPoint(id))
      .filter(Boolean)
      .map((p) => p.name);

    container.appendChild(
      el('div', { class: 'status-right' }, [
        hovered ? el('span', { text: `${hovered.name} ${F.coords(hovered.pos)}` }) : null,
        names.length ? el('span', { text: `Seleção: ${names.join(' → ')}` }) : null,
        el('span', {
          class: 'status-hint',
          text: 'Girar: arrastar · Zoom: roda · Pan: botão direito · Shift+arrastar ponto: altura',
        }),
      ]),
    );
  }

  store.on('change', render);
  store.on('hover', (point) => {
    hovered = point;
    render();
  });
  render();
  return { render };
}

/* ------------------------------------------------------------------ */
/* Painel direito: seleção, experimento, objetos, construções          */
/* ------------------------------------------------------------------ */

export function createInspector(container, store, viewport) {
  let challengeAnswer = '';
  let challengeResult = null;
  let revealed = false;

  function experimentSection() {
    const exp = store.state.experiment;
    if (!exp) return null;
    const def = experimentById(exp.id);
    const data = def.compute(store, exp.refs);
    if (!data) return section('Experimento', [el('p', { class: 'muted', text: 'Cena incompleta.' })]);

    const challenge = exp.mode === 'desafio';
    const showSecret = !challenge || revealed;

    const rows = data.rows
      .filter((r) => showSecret || !r.secret)
      .map((r) => row(r.label, r.value, r.secret ? 'secret' : ''));

    if (challenge && !revealed) {
      rows.push(row(`${def.target.key} (procurado)`, '?', 'unknown'));
    }

    const formulaBlock = el('div', { class: 'formula' }, [
      el('div', { class: 'formula-text', text: data.formula.text }),
      el('div', { class: 'formula-detail', text: data.formula.detail }),
      el('div', {
        class: 'formula-result',
        text: `= ${F.num(data.computed)} ${data.unit}`,
      }),
    ]);

    const children = [
      el('p', { class: 'experiment-statement', text: def.statement }),
      el('div', { class: 'mode-switch' }, [
        el('button', {
          class: `chip${exp.mode === 'verificacao' ? ' active' : ''}`,
          text: 'Verificação',
          onClick: () => startExperiment(def.id, 'verificacao'),
        }),
        el('button', {
          class: `chip${exp.mode === 'desafio' ? ' active' : ''}`,
          text: 'Desafio',
          onClick: () => startExperiment(def.id, 'desafio'),
        }),
      ]),
      ...rows,
      formulaBlock,
    ];

    if (challenge) {
      const input = el('input', {
        type: 'text',
        class: 'answer-input',
        placeholder: `Sua resposta em ${def.target.unit}`,
        value: challengeAnswer,
      });
      input.addEventListener('input', () => {
        challengeAnswer = input.value;
      });

      children.push(
        el('div', { class: 'challenge' }, [
          el('div', { class: 'challenge-question', text: `Qual é a ${def.target.key}?` }),
          input,
          el('div', { class: 'challenge-actions' }, [
            el('button', {
              class: 'primary',
              text: 'Verificar',
              onClick: () => {
                const value = F.parseNumber(challengeAnswer);
                if (!Number.isFinite(value)) {
                  challengeResult = { error: 'Digite um número válido.' };
                } else {
                  challengeResult = verifyAnswer(value, data.trueValue);
                }
                render();
              },
            }),
            el('button', {
              class: 'ghost',
              text: revealed ? 'Ocultar resposta' : 'Revelar resposta',
              onClick: () => {
                revealed = !revealed;
                applyHidden();
                render();
              },
            }),
            el('button', {
              class: 'ghost',
              text: 'Novo sorteio',
              onClick: () => startExperiment(def.id, 'desafio'),
            }),
          ]),
        ]),
      );

      if (challengeResult) {
        if (challengeResult.error) {
          children.push(el('div', { class: 'result error', text: challengeResult.error }));
        } else {
          children.push(
            el('div', { class: 'result' }, [
              row('Resposta do usuário', `${F.num(challengeResult.answer)} ${data.unit}`),
              row('Resposta correta', `${F.num(challengeResult.trueValue)} ${data.unit}`),
              row('Erro absoluto', `${F.num(challengeResult.absolute)} ${data.unit}`),
              row('Erro percentual', F.percent(challengeResult.percent)),
              row(
                'Medida obtida da cena',
                `${F.num(data.computed)} ${data.unit}`,
                'muted-row',
              ),
            ]),
          );
        }
      }
    } else {
      children.push(
        el('div', { class: 'result' }, [
          row('Valor calculado', `${F.num(data.computed)} ${data.unit}`),
          row('Valor verdadeiro', `${F.num(data.trueValue)} ${data.unit}`),
          row('Diferença', `${F.num(Math.abs(data.computed - data.trueValue), 4)} ${data.unit}`),
        ]),
      );
    }

    return section(def.title, children, 'experiment');
  }

  function selectionSection() {
    const ids = store.state.selection;
    const points = ids.map((id) => store.getPoint(id)).filter(Boolean);
    const children = [];

    if (!points.length) {
      children.push(el('p', { class: 'muted', text: 'Nenhum ponto selecionado.' }));
    }
    for (const p of points) {
      children.push(
        el('div', { class: 'selected-point' }, [
          el('div', { class: 'point-title' }, [
            el('span', { class: `dot ${p.kind}` }),
            el('strong', { text: p.name }),
            el('span', { class: 'muted', text: p.role || (p.kind === 'free' ? 'ponto livre' : '') }),
          ]),
          row('X', F.meters(p.pos.x)),
          row('Y (altura)', F.meters(p.pos.y)),
          row('Z', F.meters(p.pos.z)),
        ]),
      );
    }

    if (points.length === 2) {
      const [a, b] = points;
      children.push(
        el('div', { class: 'quick-measure' }, [
          row(
            `${a.name}${b.name} (3D)`,
            F.meters(Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z)),
          ),
          row('Horizontal', F.meters(Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z))),
          row('Desnível', F.meters(b.pos.y - a.pos.y)),
        ]),
      );
    }

    return section('Seleção', children);
  }

  function constructionsSection() {
    const list = store.state.constructions;
    if (!list.length) {
      return section('Construções', [
        el('p', { class: 'muted', text: 'Use as ferramentas à esquerda para construir.' }),
      ]);
    }
    const children = list.map((c) => {
      const m = c.measure;
      let resume = '—';
      if (m) {
        if (c.type === 'segment') resume = `${m.names.join('')} = ${F.meters(m.distance3D)}`;
        else if (c.type === 'distance') {
          resume = `3D ${F.meters(m.distance3D)} · h ${F.meters(m.horizontal)} · Δy ${F.meters(m.vertical)}`;
        } else if (c.type === 'angle') resume = `${m.names.join('')} = ${F.degrees(m.angleDeg)}`;
        else if (c.type === 'projection') resume = `${m.names[0]} → chão: ${F.meters(m.height)}`;
        else if (c.type === 'shadow') {
          resume = `sombra ${F.meters(m.shadowLength)} · θ ${F.degrees(m.elevationDeg)}`;
        } else if (c.type === 'sight') {
          resume = `θ ${F.degrees(m.elevationDeg)} · d ${F.meters(m.horizontal)}`;
        } else if (c.type === 'perpendicular') resume = `d = ${F.meters(m.distance)}`;
        else if (c.type === 'parallel') resume = `∥ ${m.names[1]}${m.names[2]}`;
        else if (c.type === 'triangle') {
          resume = `área ${F.squareMeters(m.area)} · ∠ ${F.degrees(m.angles.A, 1)}/${F.degrees(
            m.angles.B,
            1,
          )}/${F.degrees(m.angles.C, 1)}`;
        } else if (c.type === 'plane') resume = `largura ${F.meters(m.width)}`;
      }
      return el('div', { class: 'construction' }, [
        el('div', { class: 'construction-head' }, [
          el('span', { class: 'construction-type', text: c.type }),
          el('button', {
            class: 'icon-button',
            title: 'Remover',
            text: '✕',
            onClick: () => store.removeConstruction(c.id),
          }),
        ]),
        el('div', { class: 'construction-body', text: resume }),
      ]);
    });
    return section('Construções', children);
  }

  function objectsSection() {
    const { building: b, pyramid: p, observer: o } = store.state.objects;
    const hidden = store.state.hiddenValues;
    const isHidden = (key) => hidden.has(key) && !revealed;

    const buildingControls = [
      slider({
        label: 'Largura',
        value: b.width,
        min: 1,
        max: 40,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.setObjectParam('building', 'width', v),
      }),
      slider({
        label: 'Profundidade',
        value: b.depth,
        min: 1,
        max: 40,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.setObjectParam('building', 'depth', v),
      }),
      slider({
        label: 'Altura',
        value: b.height,
        min: 1,
        max: 60,
        step: 0.5,
        unit: 'm',
        disabled: isHidden('building.height'),
        onInput: (v) => store.setObjectParam('building', 'height', v),
      }),
      slider({
        label: 'Rotação',
        value: b.rotation,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        onInput: (v) => store.setObjectParam('building', 'rotation', v),
      }),
      slider({
        label: 'Posição X',
        value: b.position.x,
        min: -60,
        max: 60,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('building', { x: v }),
      }),
      slider({
        label: 'Posição Z',
        value: b.position.z,
        min: -60,
        max: 60,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('building', { z: v }),
      }),
    ];

    const pyramidControls = [
      slider({
        label: 'Lado da base',
        value: p.base,
        min: 1,
        max: 50,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.setObjectParam('pyramid', 'base', v),
      }),
      slider({
        label: 'Altura',
        value: p.height,
        min: 1,
        max: 50,
        step: 0.5,
        unit: 'm',
        disabled: isHidden('pyramid.height'),
        onInput: (v) => store.setObjectParam('pyramid', 'height', v),
      }),
      slider({
        label: 'Rotação',
        value: p.rotation,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        onInput: (v) => store.setObjectParam('pyramid', 'rotation', v),
      }),
      slider({
        label: 'Posição X',
        value: p.position.x,
        min: -60,
        max: 60,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('pyramid', { x: v }),
      }),
      slider({
        label: 'Posição Z',
        value: p.position.z,
        min: -60,
        max: 60,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('pyramid', { z: v }),
      }),
    ];

    const observerControls = [
      slider({
        label: 'Posição X',
        value: o.position.x,
        min: -80,
        max: 80,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('observer', { x: v }),
      }),
      slider({
        label: 'Posição Z',
        value: o.position.z,
        min: -80,
        max: 80,
        step: 0.5,
        unit: 'm',
        onInput: (v) => store.moveObject('observer', { z: v }),
      }),
      slider({
        label: 'Altura do olho',
        value: o.eyeHeight,
        min: 0.5,
        max: 2.5,
        step: 0.05,
        unit: 'm',
        onInput: (v) => store.setObjectParam('observer', 'eyeHeight', v),
      }),
    ];

    const sun = store.state.sun;
    const sunControls = [
      slider({
        label: 'Elevação solar',
        value: sun.elevation,
        min: 1,
        max: 89,
        step: 0.5,
        unit: '°',
        onInput: (v) => store.setSun({ elevation: v }),
      }),
      slider({
        label: 'Azimute solar',
        value: sun.azimuth,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        onInput: (v) => store.setSun({ azimuth: v }),
      }),
      row('Direção do Sol', vectorText(store.sunVector())),
      row('Sombra do prédio (área)', F.squareMeters(store.shadow('building').area)),
      row('Sombra da pirâmide (área)', F.squareMeters(store.shadow('pyramid').area)),
    ];

    return el('div', {}, [
      section('Prédio', buildingControls, 'object'),
      section('Pirâmide', pyramidControls, 'object'),
      section('Observador', observerControls, 'object'),
      section('Sol', sunControls, 'object'),
      section('Medidas dos sólidos', [
        ...Object.entries(store.geometry('building').metrics).map(([k, v]) =>
          row(`Prédio · ${k}`, formatMetric(k, v, store.state.hiddenValues, revealed, 'building')),
        ),
        ...Object.entries(store.geometry('pyramid').metrics).map(([k, v]) =>
          row(`Pirâmide · ${k}`, formatMetric(k, v, store.state.hiddenValues, revealed, 'pyramid')),
        ),
      ]),
    ]);
  }

  function render() {
    clear(container);
    const exp = experimentSection();
    if (exp) container.appendChild(exp);
    container.appendChild(selectionSection());
    container.appendChild(constructionsSection());
    container.appendChild(objectsSection());
  }

  function applyHidden() {
    const exp = store.state.experiment;
    store.state.hiddenValues = new Set(
      exp && exp.mode === 'desafio' && !revealed ? experimentById(exp.id).hidden : [],
    );
  }

  function startExperiment(id, mode) {
    const def = experimentById(id);
    if (!def) return;
    challengeAnswer = '';
    challengeResult = null;
    revealed = false;
    const { refs, focus } = def.setup(store, { challenge: mode === 'desafio' });
    store.setExperiment({ id, mode, refs });
    applyHidden();
    store.setMode(id);
    if (viewport && focus) viewport.focusOn(focus);
    render();
  }

  function freeMode() {
    challengeAnswer = '';
    challengeResult = null;
    revealed = false;
    store.setExperiment(null);
    store.state.hiddenValues = new Set();
    store.clearAll();
    store.setMode('free');
    render();
  }

  store.on('change', render);
  render();

  return { render, startExperiment, freeMode };
}

function vectorText(v) {
  if (!v) return '—';
  return `(${F.num(v.x, 3)}; ${F.num(v.y, 3)}; ${F.num(v.z, 3)})`;
}

function formatMetric(key, value, hiddenValues, revealed, objectId) {
  const hiddenKey = `${objectId}.height`;
  if (!revealed && hiddenValues.has(hiddenKey) && isHeightDependent(key)) return '?';
  if (key.includes('°')) return F.degrees(value);
  if (key.includes('área')) return F.squareMeters(value);
  if (key === 'volume') return F.cubicMeters(value);
  return F.meters(value);
}

/** Medidas que revelariam a altura escondida em um desafio. */
const isHeightDependent = (key) =>
  ['altura', 'volume', 'apótema lateral', 'aresta lateral', 'diagonal espacial', 'área lateral']
    .some((k) => key.includes(k)) || key.includes('inclinação');

/* ------------------------------------------------------------------ */
/* Barra superior                                                      */
/* ------------------------------------------------------------------ */

export function createTopBar(container, store, viewport, inspector) {
  function render() {
    clear(container);
    container.appendChild(
      el('div', { class: 'brand' }, [
        el('strong', { text: 'Laboratório de Geometria 3D' }),
        el('span', { class: 'muted', text: 'medidas reais, calculadas a partir das coordenadas' }),
      ]),
    );

    const modes = el('div', { class: 'mode-list' }, [
      el('button', {
        class: `chip${store.state.mode === 'free' ? ' active' : ''}`,
        text: 'Modo livre',
        onClick: () => inspector.freeMode(),
      }),
      ...EXPERIMENTS.map((e) =>
        el('button', {
          class: `chip${store.state.mode === e.id ? ' active' : ''}`,
          title: e.summary,
          text: e.title,
          onClick: () => inspector.startExperiment(e.id, 'verificacao'),
        }),
      ),
    ]);
    container.appendChild(modes);

    const views = el('div', { class: 'view-list' }, [
      ...['frente', 'lado', 'topo', 'isometrica'].map((v) =>
        el('button', { class: 'chip small', text: v, onClick: () => viewport.setView(v) }),
      ),
      toggle('Rótulos', true, (on) => viewport.setLabelsVisible(on)),
      toggle('Vértices', true, (on) => viewport.setAnchorsVisible(on)),
      toggle('Sombra geométrica', true, (on) => viewport.setGeometricShadowVisible(on)),
    ]);
    container.appendChild(views);
  }

  store.on('change', (payload) => {
    if (payload.reason === 'mode' || payload.reason === 'experiment') render();
  });
  render();
  return { render };
}

function toggle(label, initial, onChange) {
  const input = el('input', { type: 'checkbox', checked: initial });
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'toggle' }, [input, el('span', { text: label })]);
}
