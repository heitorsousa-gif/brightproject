// Fases do jogo. Cada fase usa o gerador procedural para o "miolo" urbano
// (quarteirões, telhados, canais) dentro de limites fixos, e recebe
// pontos posicionados à mão: orelhões, objetivos, marcos e saída.

export const LEVELS = [
  {
    id: 'fase1',
    number: 1,
    title: 'A Laje',
    subtitle: 'Centro de Teresina · Praça da Bandeira',
    intro: 'Quinze anos depois da Cheia. Tião desce da laje pela primeira vez em semanas: alguém viu uma luz na torre da Catedral.',
    chunks: { x0: -6, x1: -4, z0: -2, z1: 1 }, // inclusivo (12 quarteirões, ~190 x 250 m)
    hour: 17.2, // fim de tarde
    rain: 0.55,
    points: [
      {
        type: 'orelhao', id: 'orelhao_camp', x: -281.2, z: 24.9, ry: Math.PI / 2, message: [], seed: 3,
        title: 'Orelhão do acampamento',
        text: `O fone ainda está pendurado pelo fio. Sem linha desde 2032.

Rabiscos de caneta por todo lado: telefones com DDD 86, "Jesus te ama", um adesivo de "compro ouro".

Alguém escreveu bem pequeno, perto do aparelho:
"liga pra mim mãe, eu decorei o número"`,
      },
      {
        type: 'orelhao', id: 'orelhao_mc', x: -289.5, z: -49.6, ry: Math.PI,
        message: ['TIÃO', 'TÔ VIVA', 'ENCONTRO', 'DOS RIOS', 'M.C.'], seed: 11,
        title: 'Orelhão pichado',
        text: `Spray vermelho, ainda fresco. A tinta escorreu com a chuva.

TIÃO
TÔ VIVA
ENCONTRO DOS RIOS
M.C.

Maria Clara. Só ela assinava assim, desde pequena.
Quinze anos. O Encontro dos Rios fica no Poti Velho, território dos Filhos da Cheia.`,
        completesLevel: true,
      },
    ],
    objectives: [
      { id: 'mochila', text: 'Pegue a mochila do acampamento', done: { interact: 'L:start' } },
      { id: 'catedral', text: 'Vá até a Catedral (a luz na torre)', done: { reach: { x: -300, z: -40, r: 26 } } },
      { id: 'orelhao', text: 'Suba no andaime da Catedral', done: { interact: 'orelhao_mc' } },
    ],
    next: { title: 'Canais do Frei Serafim', teaser: 'Para chegar ao Poti Velho, Tião vai precisar de alguém que conheça a água.' },
  },
];

export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}
