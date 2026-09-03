/**
 * Registro de ferramentas geométricas.
 *
 * Cada ferramenta é independente dos objetos da cena: opera sobre pontos
 * genéricos, o que permite acrescentar novos experimentos sem tocar aqui.
 *
 * Contrato:
 *   id, label, icon, hint  → identificação e texto de contexto
 *   picks                  → quantos pontos a ferramenta consome (0 = livre)
 *   surfaceClick           → true se um clique no chão/objeto cria um ponto
 *   createsPoints          → clicar no chão ou num objeto já vale como escolha
 *                            (o ponto é criado ali, ou encaixado no vértice
 *                            mais próximo), para a ferramenta não depender de
 *                            pontos previamente criados
 *   onComplete(store, ids) → executado quando `picks` pontos foram escolhidos
 *   stepHint(i)            → texto do passo atual
 */

export const TOOLS = [
  {
    id: 'select',
    primary: true,
    label: 'Selecionar',
    icon: '⬚',
    picks: 0,
    hint: 'Clique em um ponto para ver suas coordenadas. Arraste pontos livres e o observador.',
  },
  {
    id: 'point',
    primary: true,
    label: 'Ponto',
    icon: '•',
    picks: 0,
    surfaceClick: true,
    hint: 'Clique no chão ou sobre um objeto para criar um ponto. Shift+arrastar move na vertical.',
  },
  {
    id: 'segment',
    label: 'Segmento',
    icon: '╱',
    picks: 2,
    createsPoints: true,
    hint: 'Escolha dois pontos: A → B.',
    stepHint: (i) => (i === 0 ? 'Escolha o ponto A' : 'Escolha o ponto B'),
    onComplete: (store, ids) => store.addConstruction('segment', ids),
  },
  {
    id: 'ruler',
    createsPoints: true,
    primary: true,
    label: 'Régua',
    icon: '📏',
    picks: 2,
    hint: 'Clique em dois lugares da cena: a cota mostra a distância, e o painel abre em distância 3D, horizontal e desnível.',
    stepHint: (i) => (i === 0 ? 'Clique no início da medida' : 'Clique no fim da medida'),
    onComplete: (store, ids) => store.addConstruction('ruler', ids),
  },
  {
    id: 'distance',
    createsPoints: true,
    label: 'Triângulo de distância',
    icon: '↔',
    picks: 2,
    hint: 'Como a régua, mas desenhando o triângulo retângulo entre os dois pontos.',
    stepHint: (i) => (i === 0 ? 'Escolha o primeiro ponto' : 'Escolha o segundo ponto'),
    onComplete: (store, ids) => store.addConstruction('distance', ids),
  },
  {
    id: 'angle',
    createsPoints: true,
    primary: true,
    label: 'Ângulo',
    icon: '∠',
    picks: 3,
    hint: 'Escolha A → B → C, sendo B o vértice do ângulo.',
    stepHint: (i) => ['Escolha o ponto A', 'Escolha o vértice B', 'Escolha o ponto C'][i],
    onComplete: (store, ids) => store.addConstruction('angle', ids),
  },
  {
    id: 'projection',
    createsPoints: true,
    label: 'Projeção',
    icon: '↓',
    picks: 1,
    hint: 'Projeta um ponto verticalmente sobre o plano do chão.',
    stepHint: () => 'Escolha o ponto a projetar',
    onComplete: (store, ids) => store.addConstruction('projection', ids),
  },
  {
    id: 'sight',
    createsPoints: true,
    label: 'Visada',
    icon: '👁',
    picks: 2,
    hint: 'Linha de visão do observador até um ponto, com ângulo de elevação e triângulo retângulo.',
    stepHint: (i) => (i === 0 ? 'Ponto de observação' : 'Ponto observado'),
    onComplete: (store, ids) => store.addConstruction('sight', ids),
  },
  {
    id: 'shadow',
    createsPoints: true,
    primary: true,
    label: 'Sombra',
    icon: '☀',
    picks: 1,
    hint: 'Traça o raio solar a partir do ponto até o chão e mede a sombra.',
    stepHint: () => 'Escolha o ponto que projeta sombra',
    onComplete: (store, ids) => store.addConstruction('shadow', ids),
  },
  {
    id: 'perpendicular',
    createsPoints: true,
    label: 'Perpendicular',
    icon: '⊥',
    picks: 3,
    hint: 'Escolha P e depois a reta A → B: traça a perpendicular de P até AB.',
    stepHint: (i) => ['Escolha o ponto P', 'Reta: ponto A', 'Reta: ponto B'][i],
    onComplete: (store, ids) => store.addConstruction('perpendicular', ids),
  },
  {
    id: 'parallel',
    createsPoints: true,
    label: 'Paralela',
    icon: '∥',
    picks: 3,
    hint: 'Escolha P e a reta A → B: traça por P a paralela a AB.',
    stepHint: (i) => ['Escolha o ponto P', 'Reta: ponto A', 'Reta: ponto B'][i],
    onComplete: (store, ids) => store.addConstruction('parallel', ids),
  },
  {
    id: 'triangle',
    createsPoints: true,
    label: 'Triângulo',
    icon: '△',
    picks: 3,
    hint: 'Escolha três pontos: lados, ângulos internos e área são calculados.',
    stepHint: (i) => `Escolha o vértice ${['A', 'B', 'C'][i]}`,
    onComplete: (store, ids) => store.addConstruction('triangle', ids),
  },
  {
    id: 'plane',
    createsPoints: true,
    label: 'Plano vertical',
    icon: '▯',
    picks: 2,
    hint: 'Cria um plano vertical de construção passando por dois pontos.',
    stepHint: (i) => (i === 0 ? 'Primeiro ponto do plano' : 'Segundo ponto do plano'),
    onComplete: (store, ids) => store.addConstruction('plane', ids),
  },
  {
    id: 'erase',
    label: 'Apagar',
    icon: '⌫',
    picks: 1,
    hint: 'Clique em um ponto livre para removê-lo (junto das construções que dependem dele).',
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
