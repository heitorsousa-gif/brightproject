/**
 * Registro de ferramentas geométricas.
 *
 * Cada ferramenta é independente dos objetos da cena: opera sobre pontos
 * genéricos, o que permite acrescentar novos experimentos sem tocar aqui.
 *
 * Contrato:
 *   id, label, icon, hint  → identificação e texto de contexto
 *   key                    → tecla de atalho (R régua, T transferidor, A área,
 *                            S mover cena)
 *   picks                  → quantos pontos a ferramenta consome (0 = livre)
 *   surfaceClick           → true se um clique no chão/objeto cria um ponto
 *   ownPoints              → a ferramenta cria pontas próprias (cópias) mesmo ao
 *                            encaixar num vértice, para poderem ser arrastadas
 *                            como as pontas de uma trena
 *   createsPoints          → clicar no chão ou num objeto já vale como escolha
 *                            (o ponto é criado ali, ou encaixado no vértice
 *                            mais próximo), para a ferramenta não depender de
 *                            pontos previamente criados
 *   onComplete(store, ids) → executado quando `picks` pontos foram escolhidos
 *   stepHint(i)            → texto do passo atual
 */

export const TOOLS = [
  {
    id: 'ruler',
    primary: true,
    key: 'r',
    label: 'Régua',
    icon: '📏',
    picks: 2,
    createsPoints: true,
    ownPoints: true,
    hint: 'Funciona como trena: fixe a ponta em um canto e estique até o outro. Depois arraste as pontas para medir outra coisa.',
    stepHint: (i) => (i === 0 ? 'Fixe a ponta da régua' : 'Estique até o outro ponto'),
    onComplete: (store, ids) => store.addConstruction('ruler', ids),
  },
  {
    id: 'protractor',
    primary: true,
    key: 't',
    label: 'Transferidor',
    icon: '∠',
    picks: 3,
    createsPoints: true,
    ownPoints: true,
    hint: 'Clique no vértice do ângulo e depois nos dois lados. Arraste as pontas para ajustar.',
    stepHint: (i) => ['Clique no vértice do ângulo', 'Primeiro lado', 'Segundo lado'][i],
    // O estado guarda o ângulo como A → B → C, com B no vértice.
    onComplete: (store, [vertex, a, b]) => store.addConstruction('angle', [a, vertex, b]),
  },
  {
    id: 'area',
    primary: true,
    key: 'a',
    label: 'Área',
    icon: '▦',
    picks: 4,
    createsPoints: true,
    ownPoints: true,
    hint: 'Quatro cantos de uma face ou de um terreno: sai a área e o perímetro.',
    stepHint: (i) => `Canto ${i + 1} de 4`,
    onComplete: (store, ids) => store.addConstruction('area', ids),
  },
  {
    id: 'select',
    primary: true,
    key: 's',
    label: 'Mover cena',
    icon: '✋',
    picks: 0,
    hint: 'Gire, aproxime e desloque a cena sem criar medidas. Arraste pontos para ajustá-los.',
  },
  {
    id: 'point',
    label: 'Ponto',
    icon: '•',
    picks: 0,
    surfaceClick: true,
    hint: 'Clique no chão ou sobre um objeto para criar um ponto solto.',
  },
  {
    id: 'segment',
    label: 'Segmento',
    icon: '╱',
    picks: 2,
    createsPoints: true,
    hint: 'Liga dois pontos com um segmento.',
    stepHint: (i) => (i === 0 ? 'Escolha o ponto A' : 'Escolha o ponto B'),
    onComplete: (store, ids) => store.addConstruction('segment', ids),
  },
  {
    id: 'projection',
    label: 'Projeção',
    icon: '↓',
    picks: 1,
    createsPoints: true,
    hint: 'Projeta um ponto verticalmente sobre o chão.',
    stepHint: () => 'Escolha o ponto a projetar',
    onComplete: (store, ids) => store.addConstruction('projection', ids),
  },
  {
    id: 'shadow',
    label: 'Raio de sol',
    icon: '☀',
    picks: 1,
    createsPoints: true,
    hint: 'Traça o raio solar que passa pelo ponto até o chão.',
    stepHint: () => 'Escolha o ponto que projeta sombra',
    onComplete: (store, ids) => store.addConstruction('shadow', ids),
  },
  {
    id: 'perpendicular',
    label: 'Perpendicular',
    icon: '⊥',
    picks: 3,
    createsPoints: true,
    hint: 'Perpendicular de P até a reta A → B.',
    stepHint: (i) => ['Escolha o ponto P', 'Reta: ponto A', 'Reta: ponto B'][i],
    onComplete: (store, ids) => store.addConstruction('perpendicular', ids),
  },
  {
    id: 'parallel',
    label: 'Paralela',
    icon: '∥',
    picks: 3,
    createsPoints: true,
    hint: 'Paralela a A → B passando por P.',
    stepHint: (i) => ['Escolha o ponto P', 'Reta: ponto A', 'Reta: ponto B'][i],
    onComplete: (store, ids) => store.addConstruction('parallel', ids),
  },
  {
    id: 'triangle',
    label: 'Triângulo',
    icon: '△',
    picks: 3,
    createsPoints: true,
    hint: 'Três pontos: lados, ângulos internos e área.',
    stepHint: (i) => `Escolha o vértice ${['A', 'B', 'C'][i]}`,
    onComplete: (store, ids) => store.addConstruction('triangle', ids),
  },
  {
    id: 'plane',
    label: 'Plano vertical',
    icon: '▯',
    picks: 2,
    createsPoints: true,
    hint: 'Plano vertical de construção por dois pontos.',
    stepHint: (i) => (i === 0 ? 'Primeiro ponto do plano' : 'Segundo ponto do plano'),
    onComplete: (store, ids) => store.addConstruction('plane', ids),
  },
  {
    id: 'erase',
    label: 'Apagar',
    icon: '⌫',
    picks: 1,
    hint: 'Clique em um ponto solto para removê-lo, junto do que depende dele.',
    stepHint: () => 'Escolha o ponto a apagar',
    onComplete: (store, ids) => {
      const removed = store.removePoint(ids[0]);
      if (!removed) store.changed('erase:blocked');
    },
  },
];

export const toolById = (id) => TOOLS.find((t) => t.id === id) || TOOLS[0];

/**
 * Aplica um clique em ponto à ferramenta ativa.
 * Devolve o texto de contexto atualizado.
 */
export function handlePointPick(store, pointId) {
  const tool = toolById(store.state.activeTool);
  if (!tool.picks) {
    store.select(pointId);
    return;
  }
  const selection = [...store.state.selection, pointId];
  if (selection.length >= tool.picks) {
    const ids = selection.slice(0, tool.picks);
    store.setSelection(ids);
    tool.onComplete(store, ids);
    store.setSelection([]);
  } else {
    store.setSelection(selection);
  }
}
