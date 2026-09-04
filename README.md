# Laboratório Interativo de Geometria 3D

Ambiente de experimentação matemática em geometria espacial: o usuário manipula
objetos, cria pontos e segmentos, mede ângulos e distâncias, posiciona o Sol e
usa as sombras como instrumento de medição. Todas as medidas exibidas derivam
das coordenadas reais da cena, calculadas por uma camada geométrica isolada.

## Como executar

Requisito: Node 18+ (usado apenas como servidor estático e para os testes).
Nenhuma dependência precisa ser instalada; o Three.js está versionado em
`vendor/three`.

```bash
npm start          # http://localhost:5173
npm test           # 33 testes do núcleo geométrico e do estado da cena
```

Qualquer servidor estático serve (`python3 -m http.server`, por exemplo). Abrir
`index.html` diretamente pelo `file://` não funciona por causa dos módulos ES.

## Escolha da stack

A aplicação é uma página local com módulos ES nativos e Three.js (WebGL):

- interação 3D fluida, câmera orbital, iluminação e sombras em tempo real vêm
  prontas do WebGL, sem custo de implementação;
- execução local imediata, sem build, sem bundler e sem `node_modules`;
- o núcleo matemático é JavaScript puro, testável fora do navegador com
  `node --test`;
- a arquitetura em camadas mantém a matemática independente do desenho, o que
  facilita acrescentar novos objetos e experimentos.

## Arquitetura

```
GEOMETRIA  → src/core/     matemática pura (vetores, medidas, sombras, sólidos)
CÁLCULOS   → src/core/geometry.js, solar.js, solids.js
ESTADO     → src/model/    objetos, pontos, construções, Sol, seleção
FERRAMENTAS→ src/tools/    ponto, segmento, ângulo, projeção, plano, ...
EXPERIMENTOS→src/experiments/
INTERFACE  → src/ui/       barra de ferramentas, painel matemático, contexto
RENDERIZAÇÃO→src/render/   Three.js, rótulos, desenho das construções
```

Regras seguidas em todo o código:

- nenhum valor é pré-programado para "parecer certo": ângulos saem de
  `atan2(|u×v|, u·v)`, sombras saem da interseção do raio solar com o plano do
  chão, alturas saem de `h = d·tan(θ)` aplicado a medidas da cena;
- a camada de renderização não calcula medidas, apenas desenha o que o estado
  já resolveu;
- mover um ponto, girar um objeto ou mudar o Sol dispara `rebuild()`, que
  recalcula pontos derivados, sombras e todas as construções dependentes.

### Fluxo de atualização

```
mutação no estado → rebuild() → pontos ancorados
                              → pontos derivados (projeção, sombra, visada…)
                              → sombras geométricas
                              → medidas das construções
                              → emit('change') → interface + renderização
```

## Cena

- eixos X, Y, Z, grade métrica de 1 m e 10 m, plano do chão em y = 0;
- câmera orbital com rotação, zoom e pan, mais vistas frente/lado/topo/isométrica;
- iluminação com sombras projetadas, controladas por elevação e azimute solar
  (azimute 0° = Norte, 90° = Leste, sentido horário);
- objetos: prédio (prisma retangular com fachada de pavimentos e janelas),
  pirâmide de base quadrada em alvenaria de pedra, esfera apoiada no chão,
  observador e Sol; o detalhamento é textura procedural, então a geometria
  continua exata;
- os vértices, o centro da base, o centro do topo, o ápice e os pontos médios das
  arestas são pontos selecionáveis.

## Duas vistas

O botão **3D / 2D** na barra superior troca o tipo de trabalho.

No **3D** a câmera é perspectiva e a cena tem Sol, sombras e volume: é onde
fazem sentido área de faces, volume e os problemas de sombra.

No **2D** a câmera vira ortográfica de frente e trava a rotação. O que aparece é
a silhueta no plano z = 0: o prédio é um retângulo, a pirâmide um triângulo e a
esfera um círculo. Os cantos saem da projeção dos vértices reais, então medir
ali dá exatamente a base e a altura do sólido. Sol, sombra e observador saem de
cena, porque dependem da terceira dimensão, e todo ponto criado fica preso ao
plano de desenho. Trocar de vista limpa as construções: uma medida tomada no
espaço não significa o mesmo no plano.

A esfera não tem vértices para projetar, então sua sombra vem do círculo máximo
perpendicular ao raio de luz — a matemática exata, não uma aproximação visual.

## Interface

Pensada para estudantes a partir do 7º ano: tema claro por padrão (o botão da
barra superior alterna para o escuro e a escolha fica salva no navegador), cinco
ferramentas principais sempre à vista e as demais em "Mais ferramentas". No
painel da direita ficam o experimento, o Sol e as medidas criadas; tamanhos dos
objetos e cálculos dos sólidos ficam recolhidos até serem chamados.

Duas decisões mantêm a interação fluida: o painel só é reconstruído quando sua
estrutura muda (os números são atualizados no lugar, sem recriar controles) e a
cena 3D redesenha no máximo uma vez por quadro, só quando algo mudou.

## Ferramentas

À vista ficam quatro: **régua** (`R`), que funciona como trena, **transferidor**
(`T`), **área** (`A`), que fecha quatro cantos de uma face ou de um terreno e
devolve área e perímetro (avisando quando os pontos não são coplanares), e
**mover cena** (`S`), esta última para girar e aproximar sem risco de
criar medidas sem querer. Ponto, segmento, projeção, raio de sol,
perpendicular, paralela, triângulo, plano vertical e apagar ficam em "Mais
ferramentas", nas teclas numéricas. Todas operam sobre pontos genéricos, sem
conhecer os objetos específicos.

Os dois instrumentos funcionam por clique direto na cena. A ponta da régua encaixa no
vértice, ponto ou canto de sombra mais próximo (26 px) e, se não houver nada
perto, fica onde o raio encontrou o chão ou o objeto. Entre um clique e o
seguinte a linha acompanha o cursor com a medida ao vivo, e depois de pronta as
pontas continuam arrastáveis para remedir. Durante o arrasto a direção trava na
horizontal ou na vertical quando chega a menos de 6° delas, que é o que permite
medir altura e largura sem esforço.

As pontas dos instrumentos são cópias: guardam o vértice de origem (para o
sigilo do desafio continuar valendo) mas não seguem o objeto, então mudar a
cena exige medir de novo — como aconteceria com uma trena de verdade.

Setas ↶ ↷ na barra superior desfazem e refazem. O histórico guarda
instantâneos do estado editável (objetos, Sol, pontos, construções, seleção e
experimento) e um gesto inteiro — arrastar uma ponta, puxar um deslizante —
conta como um único passo, que é o que se espera de um Ctrl+Z. Começar um
experimento zera o histórico.

Atalhos: `Ctrl+Z` desfaz, `Ctrl+Shift+Z` ou `Ctrl+Y` refaz, `R` régua,
`T` transferidor, `S` mover cena, teclas `1`–`9` para as
demais ferramentas na ordem da lista, `Esc` volta para mover cena,
`Delete` remove os pontos selecionados. Arrastar move pontos livres e o
observador no plano horizontal; `Shift`+arrastar move na vertical.

## Experimentos

1. **Altura do prédio pela sombra** — `h = d × tan(θ)` com a sombra real do topo.
2. **Altura pelo ângulo de elevação** — visada do observador, com o problema
   inverso `θ = arctan((h − olho)/d)`.
3. **Pirâmide: seção e apótema** — plano vertical pelo centro revelando o
   triângulo retângulo `g = √(h² + (a/2)²)`.
4. **Pirâmide: altura pela sombra** — sombra do ápice como régua.
5. **Fachada: base e altura** — na vista 2D, `A = b × h`.
6. **Esfera: raio e volume** — do diâmetro medido a `V = (4/3)·π·r³`.

Os experimentos não entregam medidas prontas: eles preparam a cena, dizem o que
precisa ser medido e ficam esperando. A fórmula só produz resultado quando a
trena e o transferidor forneceram os valores; até lá o painel mostra o que falta
medir. Na cena aparece no máximo um número por medida tomada.

Cada experimento tem modo **Conferir** (valor real visível) e **Desafio**
(valor sorteado e escondido; o usuário responde e recebe erro absoluto e
percentual). O **Modo livre** deixa a cena vazia para construções próprias.

No desafio o sigilo é tratado no estado, não só no painel: `measureRevealsSecret`
e `isPointSecret` marcam toda medida que entregaria a resposta — régua entre base
e topo, rótulo de altura da sombra, desnível da visada, hipotenusas e a
coordenada Y do ponto selecionado — e interface e cena mostram `?` no lugar. O
resultado da fórmula fica em branco e "Ver resposta" só habilita depois de uma
tentativa.

## Sombra

A sombra desenhada é a calculada: o contorno vem do fecho convexo das
interseções dos raios solares que passam pelos vértices com o plano do chão. O
mapa de sombras do WebGL fica desligado justamente para não existir uma segunda
mancha, ligeiramente diferente da matemática, ao lado da sombra verdadeira.

## Testes

`tests/geometry.test.js` cobre vetores, distâncias, ângulos, projeções,
interseção raio-plano, trigonometria, sombras e os sólidos.
`tests/store.test.js` cobre o estado: pontos derivados, recálculo ao mover
pontos e objetos, remoção em cascata e a coincidência entre o valor calculado
pelo experimento e a geometria verdadeira.

## Como expandir

- **Novo sólido**: acrescente uma função em `src/core/solids.js` devolvendo
  `{ vertices, edges, anchors, metrics }` e registre o objeto no estado.
  Sombras, pontos ancorados e medidas passam a funcionar sem mais nada.
- **Nova ferramenta**: acrescente uma entrada em `src/tools/index.js` com
  `picks` e `onComplete`, e o desenho correspondente em
  `src/render/viewport.js`.
- **Nova construção derivada** (círculo, esfera, interseção de planos, produto
  vetorial): trate o tipo em `rebuild()` e em `computeMeasure()` no
  `src/model/store.js`.
- **Novo experimento**: acrescente um objeto em `src/experiments/index.js` com
  `setup` e `compute`; o painel matemático, o modo desafio e a verificação de
  resposta funcionam automaticamente.
