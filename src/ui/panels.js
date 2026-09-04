/**
 * INTERFACE.
 *
 * Barra superior, ferramentas à esquerda, medidas à direita e contexto embaixo.
 * Lê o estado e dispara mutações; nenhum cálculo geométrico acontece aqui.
 *
 * Duas decisões sustentam a fluidez: a estrutura do painel só é reconstruída
 * quando ela realmente muda (nova construção, nova seleção, outro experimento),
 * e os números são atualizados no lugar por vínculos registrados no desenho.
 */

import { clear, disclosure, el, row, section, slider } from './dom.js';
import * as F from '../core/format.js';
import { TOOLS, toolById } from '../tools/index.js';
import { EXPERIMENTS, evaluate, experimentById, verifyAnswer } from '../experiments/index.js';
import { getTheme, toggleTheme } from './theme.js';

/* ------------------------------------------------------------------ */
/* Ferramentas (esquerda)                                              */
/* ------------------------------------------------------------------ */

export function createToolbar(container, store) {
  const openState = new Map();

  const button = (tool) =>
    el(
      'button',
      {
        class: `tool${store.state.activeTool === tool.id ? ' active' : ''}`,
        title: tool.hint,
        onClick: () => store.setTool(tool.id),
      },
      [
        el('span', { class: 'tool-icon', text: tool.icon }),
        el('span', { class: 'tool-label', text: tool.label }),
        tool.key ? el('kbd', { class: 'tool-key', text: tool.key.toUpperCase() }) : null,
      ],
    );

  function render() {
    clear(container);
    container.appendChild(
      el('div', { class: 'tool-grid' }, TOOLS.filter((t) => t.primary).map(button)),
    );
    container.appendChild(
      disclosure(
        'mais-ferramentas',
        'Mais ferramentas',
        el('div', { class: 'tool-grid' }, TOOLS.filter((t) => !t.primary).map(button)),
        { openState },
      ),
    );
    container.appendChild(
      el('button', {
        class: 'ghost block',
        text: 'Limpar construções',
        onClick: () => store.clearAll(),
      }),
    );
  }

  // Só a troca de ferramenta muda esta barra.
  store.on('change', (p) => {
    if (p.reason === 'tool' || p.reason === 'mode') render();
  });
  render();
  return { render };
}

/* ------------------------------------------------------------------ */
/* Contexto (rodapé)                                                   */
/* ------------------------------------------------------------------ */

export function createStatusBar(container, store) {
  const step = el('span', { class: 'status-step' });
  const toolName = el('span', { class: 'status-tool' });
  const detail = el('span', { class: 'status-detail' });

  container.appendChild(el('div', { class: 'status-left' }, [toolName, step]));
  container.appendChild(
    el('div', { class: 'status-right' }, [
      detail,
      el('span', {
        class: 'status-hint',
        text: 'R régua · T transferidor · S mover cena · Ctrl+Z desfaz · girar: arrastar',
      }),
    ]),
  );

  let hovered = null;

  function update() {
    const tool = toolById(store.state.activeTool);
    const picked = store.state.selection.length;
    toolName.textContent = `${tool.icon} ${tool.label}`;
    step.textContent =
      tool.picks && tool.stepHint
        ? `${tool.stepHint(Math.min(picked, tool.picks - 1))} (${picked}/${tool.picks})`
        : tool.hint;
    const names = store.state.selection
      .map((id) => store.getPoint(id))
      .filter(Boolean)
      .map((p) => p.name);
    detail.textContent = hovered
      ? `${hovered.name} ${store.isPointSecret(hovered) ? '(altura escondida)' : F.coords(hovered.pos)}`
      : names.length
        ? `Selecionado: ${names.join(' → ')}`
        : '';
  }

  store.on('change', update);
  store.on('hover', (point) => {
    hovered = point;
    update();
  });
  update();
  return { update };
}

/* ------------------------------------------------------------------ */
/* Medidas e propriedades (direita)                                    */
/* ------------------------------------------------------------------ */

export function createInspector(container, store, viewport) {
  const openState = new Map();
  let bindings = [];
  let structureKey = null;
  let interacting = false;

  let challengeAnswer = '';
  let challengeResult = null;
  let revealed = false;

  // Enquanto o usuário mexe em um controle, nada o sobrescreve.
  container.addEventListener('pointerdown', () => {
    interacting = true;
    store.beginGesture(); // puxar um deslizante conta como um passo só
  });
  window.addEventListener('pointerup', () => {
    interacting = false;
    store.endGesture();
  });

  const bind = (node, getter, kind = 'text') => bindings.push({ node, getter, kind });

  function updateValues() {
    for (const b of bindings) {
      if (b.kind === 'text') {
        const value = b.getter();
        if (b.node.textContent !== value) b.node.textContent = value;
        continue;
      }
      if (interacting && document.activeElement === b.node) continue;
      const value = b.getter();
      const next = b.kind === 'number' ? Number(value.toFixed(2)) : value;
      if (Number(b.node.value) !== Number(next)) b.node.value = next;
    }
  }

  /* --------------------------- experimento --------------------------- */

  function experimentCard() {
    const exp = store.state.experiment;
    if (!exp) {
      return section('Modo livre', [
        el('p', {
          class: 'help',
          text: 'Régua (R) mede distâncias, transferidor (T) mede ângulos, área (A) mede superfícies e S volta a mover a cena. O botão 2D deixa a cena de frente, para trabalhar só com base e altura.',
        }),
      ]);
    }

    const def = experimentById(exp.id);
    const challenge = exp.mode === 'desafio';
    const live = () => evaluate(def, store);
    const data = live();

    /* As medidas vêm do que o estudante mediu; enquanto faltar alguma, a
       fórmula fica sem resultado. */
    const measureRows = def.needs.map((need, i) =>
      row(need.label, () => live().rows[i].value, { bind, cls: 'measured' }),
    );

    const pendingNote = el('p', { class: 'help pending' });
    const pendingText = () => {
      const missing = live().missing;
      if (!missing.length) return '';
      return `Falta medir: ${missing.map((n) => n.label.toLowerCase()).join(' e ')}.`;
    };
    bind(pendingNote, pendingText);
    pendingNote.textContent = pendingText();

    const resultText = () => {
      const current = live();
      if (current.computed === null) return '= —';
      if (challenge && !revealed) return `= ${F.num(current.computed)} ${current.unit}`;
      return `= ${F.num(current.computed)} ${current.unit}`;
    };

    const formula = el('div', { class: 'formula' }, [
      el('div', { class: 'formula-text', text: data.formula.text }),
      (() => {
        const n = el('div', { class: 'formula-detail' });
        bind(n, () => live().formula.detail);
        n.textContent = data.formula.detail;
        return n;
      })(),
      (() => {
        const n = el('div', { class: 'formula-result' });
        bind(n, resultText);
        n.textContent = resultText();
        return n;
      })(),
    ]);

    const children = [
      el('p', { class: 'help', text: def.statement }),
      el('div', { class: 'switch' }, [
        el('button', {
          class: `chip${!challenge ? ' active' : ''}`,
          text: 'Conferir',
          onClick: () => startExperiment(def.id, 'verificacao'),
        }),
        el('button', {
          class: `chip${challenge ? ' active' : ''}`,
          text: 'Desafio',
          onClick: () => startExperiment(def.id, 'desafio'),
        }),
      ]),
      ...measureRows,
      pendingNote,
      formula,
    ];

    if (challenge) {
      const input = el('input', {
        type: 'text',
        class: 'answer',
        inputmode: 'decimal',
        placeholder: `resposta em ${def.target.unit}`,
        value: challengeAnswer,
      });
      input.addEventListener('input', () => {
        challengeAnswer = input.value;
      });
      const verify = () => {
        const value = F.parseNumber(challengeAnswer);
        challengeResult = Number.isFinite(value)
          ? verifyAnswer(value, live().trueValue)
          : { error: 'Escreva um número, por exemplo 17,5' };
        render();
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') verify();
      });

      children.push(
        el('div', { class: 'challenge' }, [
          el('div', { class: 'challenge-question', text: `Qual é a ${def.target.key}?` }),
          el('div', { class: 'challenge-row' }, [
            input,
            el('button', { class: 'primary', text: 'Verificar', onClick: verify }),
          ]),
          el('div', { class: 'challenge-actions' }, [
            el('button', {
              class: 'ghost',
              disabled: !revealed && !challengeResult,
              title: challengeResult
                ? 'Mostra o valor verdadeiro'
                : 'Responda uma vez antes de ver a resposta',
              text: revealed ? 'Esconder resposta' : 'Ver resposta',
              onClick: () => {
                if (!revealed && !challengeResult) return;
                revealed = !revealed;
                applyHidden();
                render();
              },
            }),
            el('button', {
              class: 'ghost',
              text: 'Outro problema',
              onClick: () => startExperiment(def.id, 'desafio'),
            }),
          ]),
        ]),
      );

      if (challengeResult?.error) {
        children.push(el('div', { class: 'result error', text: challengeResult.error }));
      } else if (challengeResult) {
        children.push(
          el('div', { class: 'result' }, [
            row('Sua resposta', `${F.num(challengeResult.answer)} ${data.unit}`),
            row('Resposta certa', `${F.num(challengeResult.trueValue)} ${data.unit}`),
            row('Diferença', `${F.num(challengeResult.absolute)} ${data.unit}`),
            row('Erro', F.percent(challengeResult.percent)),
          ]),
        );
      }
    } else {
      children.push(
        el('div', { class: 'result' }, [
          row('Valor verdadeiro', () => `${F.num(live().trueValue)} ${data.unit}`, { bind }),
        ]),
      );
    }

    return section(def.title, children, 'experiment');
  }

  /* ------------------------------ Sol ------------------------------- */

  function sunCard() {
    const sun = store.state.sun;
    return section('Sol', [
      slider({
        label: 'Altura do Sol no céu',
        get: () => store.state.sun.elevation,
        min: 5,
        max: 85,
        step: 0.5,
        unit: '°',
        bind,
        onInput: (v) => store.setSun({ elevation: v }),
      }),
      slider({
        label: 'Direção (azimute)',
        get: () => store.state.sun.azimuth,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        bind,
        onInput: (v) => store.setSun({ azimuth: v }),
      }),
    ]);
  }

  /* --------------------------- seleção ------------------------------ */

  function selectionCard() {
    const points = store.state.selection.map((id) => store.getPoint(id)).filter(Boolean);
    if (!points.length) return null;

    const children = [];
    for (const p of points) {
      const id = p.id;
      children.push(
        el('div', { class: 'point' }, [
          el('div', { class: 'point-title' }, [
            el('span', { class: `dot ${p.kind}` }),
            el('strong', { text: p.name }),
            el('span', { class: 'help inline', text: p.role || 'ponto livre' }),
          ]),
          row('X', () => F.meters(store.getPoint(id)?.pos.x ?? NaN), { bind }),
          row(
            'Altura (Y)',
            () => {
              const cur = store.getPoint(id);
              return store.isPointSecret(cur) ? '?' : F.meters(cur?.pos.y ?? NaN);
            },
            { bind },
          ),
          row('Z', () => F.meters(store.getPoint(id)?.pos.z ?? NaN), { bind }),
        ]),
      );
    }

    if (points.length === 2) {
      const [a, b] = points.map((p) => p.id);
      const pair = () => [store.getPoint(a), store.getPoint(b)];
      children.push(
        el('div', { class: 'quick' }, [
          row(
            'Distância',
            () => {
              const [x, y] = pair();
              if (!x || !y) return '—';
              if (store.isPointSecret(x) || store.isPointSecret(y)) return '?';
              return F.meters(Math.hypot(y.pos.x - x.pos.x, y.pos.y - x.pos.y, y.pos.z - x.pos.z));
            },
            { bind },
          ),
          row(
            'No chão',
            () => {
              const [x, y] = pair();
              return x && y ? F.meters(Math.hypot(y.pos.x - x.pos.x, y.pos.z - x.pos.z)) : '—';
            },
            { bind },
          ),
          row(
            'Desnível',
            () => {
              const [x, y] = pair();
              if (!x || !y) return '—';
              if (store.isPointSecret(x) || store.isPointSecret(y)) return '?';
              return F.meters(y.pos.y - x.pos.y);
            },
            { bind },
          ),
        ]),
      );
    }

    return section('Ponto selecionado', children);
  }

  /* ------------------------- construções ---------------------------- */

  function constructionResume(c) {
    const m = c.measure;
    if (!m) return '—';
    const hide = store.measureRevealsSecret(c);
    switch (c.type) {
      case 'ruler':
        return hide
          ? `régua = ? · no chão ${F.meters(m.horizontal)}`
          : `régua = ${F.meters(m.distance3D)} · no chão ${F.meters(
              m.horizontal,
            )} · desnível ${F.meters(m.vertical)}`;
      case 'segment':
        return hide ? `${m.names.join('')} = ?` : `${m.names.join('')} = ${F.meters(m.distance3D)}`;
      case 'distance':
        return hide
          ? `3D ? · chão ${F.meters(m.horizontal)}`
          : `3D ${F.meters(m.distance3D)} · chão ${F.meters(m.horizontal)} · Δy ${F.meters(
              m.vertical,
            )}`;
      case 'angle':
        return `ângulo = ${F.degrees(m.angleDeg)}`;
      case 'projection':
        return hide ? `${m.names[0]} até o chão: ?` : `${m.names[0]} até o chão: ${F.meters(m.height)}`;
      case 'shadow':
        return `sombra ${F.meters(m.shadowLength)} · Sol a ${F.degrees(m.elevationDeg)}`;
      case 'sight':
        return `θ ${F.degrees(m.elevationDeg)} · distância ${F.meters(m.horizontal)}${
          hide ? '' : ` · desnível ${F.meters(m.vertical)}`
        }`;
      case 'perpendicular':
        return `distância ${F.meters(m.distance)}`;
      case 'parallel':
        return `paralela a ${m.names[1]}${m.names[2]}`;
      case 'area':
        return `área ${F.squareMeters(m.area)} · perímetro ${F.meters(m.perimeter)}${
          m.planarity > 0.05 ? ' · pontos fora de um plano' : ''
        }`;
      case 'triangle':
        return `área ${F.squareMeters(m.area)} · ângulos ${F.degrees(m.angles.A, 1)} / ${F.degrees(
          m.angles.B,
          1,
        )} / ${F.degrees(m.angles.C, 1)}`;
      case 'plane':
        return `largura ${F.meters(m.width)}`;
      default:
        return '—';
    }
  }

  const TYPE_LABEL = {
    ruler: 'régua',
    area: 'área',
    angle: 'transferidor',
    segment: 'segmento',
    distance: 'distância',
    projection: 'projeção',
    shadow: 'raio de sol',
    sight: 'visada',
    perpendicular: 'perpendicular',
    parallel: 'paralela',
    triangle: 'triângulo',
    plane: 'plano vertical',
  };

  function constructionsCard() {
    const list = store.state.constructions;
    if (!list.length) return null;
    const items = list.map((c) => {
      const id = c.id;
      const value = el('div', { class: 'item-value' });
      bind(value, () => {
        const cur = store.state.constructions.find((x) => x.id === id);
        return cur ? constructionResume(cur) : '—';
      });
      value.textContent = constructionResume(c);
      return el('div', { class: 'item' }, [
        el('div', { class: 'item-head' }, [
          el('span', { class: 'item-type', text: TYPE_LABEL[c.type] || c.type }),
          el('button', {
            class: 'icon',
            title: 'Remover',
            text: '✕',
            onClick: () => store.removeConstruction(id),
          }),
        ]),
        value,
      ]);
    });
    return disclosure('construcoes', `Minhas medidas (${list.length})`, items, {
      openState,
      defaultOpen: true,
    });
  }

  /* ---------------------------- objetos ----------------------------- */

  function objectsCard() {
    const hidden = (key) => store.state.hiddenValues.has(key) && !revealed;
    const o = store.state.objects;

    const buildingControls = [
      slider({
        label: 'Altura',
        get: () => store.state.objects.building.height,
        min: 3,
        max: 60,
        step: 0.5,
        unit: 'm',
        disabled: hidden('building.height'),
        bind,
        onInput: (v) => store.setObjectParam('building', 'height', v),
      }),
      slider({
        label: 'Largura',
        get: () => store.state.objects.building.width,
        min: 2,
        max: 40,
        step: 0.5,
        unit: 'm',
        bind,
        onInput: (v) => store.setObjectParam('building', 'width', v),
      }),
      slider({
        label: 'Profundidade',
        get: () => store.state.objects.building.depth,
        min: 2,
        max: 40,
        step: 0.5,
        unit: 'm',
        bind,
        onInput: (v) => store.setObjectParam('building', 'depth', v),
      }),
      slider({
        label: 'Giro',
        get: () => store.state.objects.building.rotation,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        bind,
        onInput: (v) => store.setObjectParam('building', 'rotation', v),
      }),
    ];

    const pyramidControls = [
      slider({
        label: 'Altura',
        get: () => store.state.objects.pyramid.height,
        min: 2,
        max: 50,
        step: 0.5,
        unit: 'm',
        disabled: hidden('pyramid.height'),
        bind,
        onInput: (v) => store.setObjectParam('pyramid', 'height', v),
      }),
      slider({
        label: 'Lado da base',
        get: () => store.state.objects.pyramid.base,
        min: 2,
        max: 50,
        step: 0.5,
        unit: 'm',
        bind,
        onInput: (v) => store.setObjectParam('pyramid', 'base', v),
      }),
      slider({
        label: 'Giro',
        get: () => store.state.objects.pyramid.rotation,
        min: 0,
        max: 360,
        step: 1,
        unit: '°',
        bind,
        onInput: (v) => store.setObjectParam('pyramid', 'rotation', v),
      }),
    ];

    const sphereControls = [
      slider({
        label: 'Raio',
        get: () => store.state.objects.sphere.radius,
        min: 1,
        max: 20,
        step: 0.5,
        unit: 'm',
        disabled: hidden('sphere.radius'),
        bind,
        onInput: (v) => store.setObjectParam('sphere', 'radius', v),
      }),
    ];

    const observerControls = [
      slider({
        label: 'Distância X',
        get: () => store.state.objects.observer.position.x,
        min: -80,
        max: 80,
        step: 0.5,
        unit: 'm',
        bind,
        onInput: (v) => store.moveObject('observer', { x: v }),
      }),
      slider({
        label: 'Distância Z',
        get: () => store.state.objects.observer.position.z,
        min: -80,
        max: 80,
        step: 0.5,
        unit: 'm',
        bind,
        onInput: (v) => store.moveObject('observer', { z: v }),
      }),
      slider({
        label: 'Altura dos olhos',
        get: () => store.state.objects.observer.eyeHeight,
        min: 0.5,
        max: 2.5,
        step: 0.05,
        unit: 'm',
        bind,
        onInput: (v) => store.setObjectParam('observer', 'eyeHeight', v),
      }),
    ];

    const metrics = () => [
      row('Prédio · volume', () => F.cubicMeters(store.geometry('building').metrics.volume), {
        bind,
      }),
      row(
        'Prédio · área da base',
        () => F.squareMeters(store.geometry('building').metrics['área da base']),
        { bind },
      ),
      row(
        'Pirâmide · apótema lateral',
        () =>
          hidden('pyramid.height')
            ? '?'
            : F.meters(store.geometry('pyramid').metrics['apótema lateral']),
        { bind },
      ),
      row(
        'Esfera · área da superfície',
        () =>
          hidden('sphere.radius')
            ? '?'
            : F.squareMeters(store.geometry('sphere').metrics['área da superfície']),
        { bind },
      ),
      row(
        'Esfera · volume',
        () =>
          hidden('sphere.radius') ? '?' : F.cubicMeters(store.geometry('sphere').metrics.volume),
        { bind },
      ),
      row(
        'Pirâmide · volume',
        () => (hidden('pyramid.height') ? '?' : F.cubicMeters(store.geometry('pyramid').metrics.volume)),
        { bind },
      ),
    ];

    return disclosure(
      'objetos',
      'Tamanhos dos objetos',
      [
        el('h4', { class: 'group', text: `Prédio (${o.building.label ? 'prisma' : ''})` }),
        ...buildingControls,
        el('h4', { class: 'group', text: 'Pirâmide' }),
        ...pyramidControls,
        el('h4', { class: 'group', text: 'Esfera' }),
        ...sphereControls,
        el('h4', { class: 'group', text: 'Observador' }),
        ...observerControls,
        disclosure('formulas-solidos', 'Cálculos dos sólidos', metrics(), { openState }),
      ],
      { openState },
    );
  }

  /* --------------------------- renderização -------------------------- */

  function currentKey() {
    const exp = store.state.experiment;
    return [
      store.state.mode,
      exp ? `${exp.id}:${exp.mode}` : 'livre',
      revealed,
      challengeResult ? (challengeResult.error ? 'erro' : 'ok') : 'sem',
      store.state.selection.join(','),
      store.state.constructions.map((c) => `${c.id}${c.type}`).join(','),
      [...store.state.hiddenValues].join(','),
    ].join('|');
  }

  function render() {
    bindings = [];
    clear(container);
    const cards = [
      experimentCard(),
      sunCard(),
      selectionCard(),
      constructionsCard(),
      objectsCard(),
    ];
    for (const card of cards) if (card) container.appendChild(card);
    structureKey = currentKey();
  }

  store.on('change', () => {
    if (currentKey() !== structureKey) render();
    else updateValues();
  });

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
    store.setView(def.view === '2d' ? '2d' : '3d');
    const { focus } = def.setup(store, { challenge: mode === 'desafio' });
    store.setExperiment({ id, mode });
    applyHidden();
    store.setMode(id);
    store.resetHistory();
    if (viewport && focus) viewport.focusOn(focus);
    render();
  }

  function freeMode() {
    challengeAnswer = '';
    challengeResult = null;
    revealed = false;
    // Um experimento pode ter deixado objetos fora de cena; no modo livre todos
    // voltam.
    for (const id of ['building', 'pyramid', 'sphere']) {
      store.setObjectParam(id, 'hidden', false);
    }
    store.setExperiment(null);
    store.state.hiddenValues = new Set();
    store.clearAll();
    store.setMode('free');
    render();
  }

  render();
  return { render, startExperiment, freeMode };
}

/* ------------------------------------------------------------------ */
/* Barra superior                                                      */
/* ------------------------------------------------------------------ */

const SHORT_TITLES = {
  'shadow-height': 'Sombra do prédio',
  'elevation-height': 'Ângulo de visada',
  'pyramid-study': 'Dentro da pirâmide',
  'pyramid-shadow': 'Sombra da pirâmide',
  'facade-area': 'Fachada 2D',
  'sphere-volume': 'Esfera',
};

export function createTopBar(container, store, viewport, inspector) {
  function render() {
    clear(container);

    container.appendChild(el('div', { class: 'brand', text: 'Geometria 3D' }));

    container.appendChild(
      el('nav', { class: 'modes' }, [
        el('button', {
          class: `chip${store.state.mode === 'free' ? ' active' : ''}`,
          text: 'Explorar',
          onClick: () => inspector.freeMode(),
        }),
        ...EXPERIMENTS.map((e) =>
          el('button', {
            class: `chip${store.state.mode === e.id ? ' active' : ''}`,
            title: e.summary,
            text: SHORT_TITLES[e.id] || e.title,
            onClick: () => inspector.startExperiment(e.id, 'verificacao'),
          }),
        ),
      ]),
    );

    const viewMenu = el('details', { class: 'menu' }, [
      el('summary', { class: 'chip', text: 'Vista' }),
      el('div', { class: 'menu-body' }, [
        el(
          'div',
          { class: 'menu-row' },
          ['frente', 'lado', 'topo', 'isometrica'].map((v) =>
            el('button', {
              class: 'chip small',
              text: v === 'isometrica' ? 'diagonal' : v,
              onClick: () => viewport.setView(v),
            }),
          ),
        ),
        toggle('Mostrar medidas', true, (on) => viewport.setLabelsVisible(on)),
        toggle('Mostrar vértices', true, (on) => viewport.setAnchorsVisible(on)),
        toggle('Contorno da sombra', true, (on) => viewport.setGeometricShadowVisible(on)),
      ]),
    ]);

    const flat = store.state.view === '2d';
    const viewToggle = el('div', { class: 'switch view-switch' }, [
      el('button', {
        class: `chip${!flat ? ' active' : ''}`,
        text: '3D',
        title: 'Espaço: áreas, volumes e sombras',
        onClick: () => store.setView('3d'),
      }),
      el('button', {
        class: `chip${flat ? ' active' : ''}`,
        text: '2D',
        title: 'Vista de frente: base e altura no plano',
        onClick: () => store.setView('2d'),
      }),
    ]);

    const history = store.history();
    const undoButton = el('button', {
      class: 'chip icon-chip',
      title: 'Desfazer (Ctrl+Z)',
      text: '↶',
      disabled: !history.canUndo,
      onClick: () => store.undo(),
    });
    const redoButton = el('button', {
      class: 'chip icon-chip',
      title: 'Refazer (Ctrl+Shift+Z)',
      text: '↷',
      disabled: !history.canRedo,
      onClick: () => store.redo(),
    });
    // Só o estado dos botões muda a cada passo; a barra não é refeita.
    store.on('history', (h) => {
      undoButton.disabled = !h.canUndo;
      redoButton.disabled = !h.canRedo;
    });

    const themeButton = el('button', {
      class: 'chip icon-chip',
      title: 'Alternar tema claro e escuro',
      text: getTheme() === 'claro' ? '🌙' : '☀️',
      onClick: () => {
        toggleTheme();
        render();
      },
    });

    container.appendChild(
      el('div', { class: 'top-actions' }, [
        viewToggle,
        el('div', { class: 'history-group' }, [undoButton, redoButton]),
        viewMenu,
        themeButton,
      ]),
    );
  }

  store.on('change', (payload) => {
    if (['mode', 'experiment', 'view'].includes(payload.reason)) render();
  });
  render();
  return { render };
}

function toggle(label, initial, onChange) {
  const input = el('input', { type: 'checkbox', checked: initial });
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'toggle' }, [input, el('span', { text: label })]);
}
