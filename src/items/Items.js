// Definição de itens, tabelas de loot e receitas.
import { weighted, irange } from '../core/rng.js';

export const ITEMS = {
  // materiais de crafting
  pano: { name: 'Pano', type: 'material', max: 3, icon: '🧶', desc: 'Retalho de rede velha. Serve para curativo ou pavio.' },
  cachaca: { name: 'Cachaça', type: 'material', max: 3, icon: '🍶', desc: 'Álcool de alambique. Desinfeta ou incendeia.' },
  lamina: { name: 'Lâmina', type: 'material', max: 3, icon: '🔪', desc: 'Pedaço de serra, faca quebrada, tesoura.' },
  fita: { name: 'Fita', type: 'material', max: 3, icon: '🩹', desc: 'Fita isolante. Conserta quase tudo.' },
  polvora: { name: 'Pólvora', type: 'material', max: 3, icon: '🧨', desc: 'Restos de fogos de São João.' },
  // munição e arremessáveis
  municao: { name: 'Munição .38', type: 'ammo', max: 24, icon: '•', desc: 'Balas para o revólver.' },
  garrafa: { name: 'Garrafa', type: 'throwable', max: 3, icon: '🍾', desc: 'Arremesse para distrair (G).' },
  molotov: { name: 'Molotov', type: 'throwable', max: 3, icon: '🔥', desc: 'Fogo. Não funciona dentro d\'água.' },
  // consumíveis
  kit: { name: 'Kit Médico', type: 'consumable', max: 3, icon: '✚', desc: 'Segure H para se curar.' },
  faca: { name: 'Faca Improvisada', type: 'tool', max: 3, icon: '🗡', desc: 'Abate silencioso de Matracas e escapa de agarrões.' },
  farinha: { name: 'Farinha de Mandioca', type: 'food', max: 4, icon: '🌾', food: 30, desc: 'Mata a fome. Seca a boca.', thirst: -5 },
  rapadura: { name: 'Rapadura', type: 'food', max: 4, icon: '🟫', food: 20, desc: 'Doce e duradoura.' },
  caju: { name: 'Caju em calda', type: 'food', max: 4, icon: '🥫', food: 18, thirst: 10, desc: 'Lata enferrujada, conteúdo intacto.' },
  agua: { name: 'Água Filtrada', type: 'drink', max: 4, icon: '💧', thirst: 40, desc: 'Rara. A água da cheia mata.' },
  filtro: { name: 'Filtro de Máscara', type: 'consumable', max: 4, icon: '⚙', desc: 'Respira em nuvens de esporos.' },
};

export const RECIPES = [
  { id: 'kit', result: 'kit', cost: { pano: 1, cachaca: 1 }, time: 2.0, desc: 'Cura 50 de vida.' },
  { id: 'molotov', result: 'molotov', cost: { pano: 1, cachaca: 1 }, time: 2.0, desc: 'Área de fogo. Afogados não pegam fogo.' },
  { id: 'faca', result: 'faca', cost: { lamina: 1, fita: 1 }, time: 2.0, desc: 'Abate silencioso de Matracas.' },
  { id: 'cano', result: null, upgrade: 'cano', cost: { lamina: 1, fita: 1 }, time: 3.0, desc: 'Reforça o cano: mais dano e durabilidade restaurada.' },
];

export const CONTAINER_TYPES = {
  caixote: { label: 'caixote', searchTime: 1.4, table: 'geral' },
  mochila: { label: 'mochila', searchTime: 1.0, table: 'sobrevivente' },
  isopor: { label: 'isopor', searchTime: 1.0, table: 'comida' },
  geladeira: { label: 'geladeira tombada', searchTime: 1.8, table: 'comida' },
  armario: { label: 'armário', searchTime: 1.6, table: 'geral' },
};

const TABLES = {
  geral: [['pano', 3], ['cachaca', 2], ['lamina', 2], ['fita', 2], ['garrafa', 3], ['municao', 1.2], ['polvora', 0.6], ['filtro', 0.6]],
  sobrevivente: [['municao', 3], ['pano', 2], ['cachaca', 1.5], ['agua', 1.5], ['rapadura', 1.5], ['faca', 0.6], ['kit', 0.5], ['filtro', 1]],
  comida: [['farinha', 2], ['rapadura', 2], ['caju', 2], ['agua', 1.5], ['cachaca', 1.5], ['garrafa', 1]],
};

export function rollLoot(rng, table, danger = 0.5) {
  const entries = TABLES[table] || TABLES.geral;
  const n = irange(rng, 1, 2 + (danger > 0.7 ? 1 : 0));
  const loot = [];
  for (let i = 0; i < n; i++) {
    const id = weighted(rng, entries);
    const qty = id === 'municao' ? irange(rng, 2, 5) : 1;
    const existing = loot.find((l) => l[0] === id);
    if (existing) existing[1] += qty;
    else loot.push([id, qty]);
  }
  return loot;
}
