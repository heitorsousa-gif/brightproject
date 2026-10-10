# LODO · Roteiro de prompts para o ChatGPT

Use tudo **na mesma conversa**, na ordem abaixo. A mensagem 0 define as regras e
as seguintes se apoiam nela e nas imagens anteriores (principalmente os personagens).
Mande um prompt por vez e só avance quando a imagem estiver aprovada.

Dicas de uso:
- Se uma imagem vier carregada demais, responda: **"Simplifique: metade dos elementos, mais espaço vazio, mantenha só o ponto focal."**
- Para corrigir sem perder o resto: **"Mantenha tudo igual, mude apenas X."**
- Para consistência de personagem: **"Use exatamente o Tião da ficha aprovada."**

---

## 0 · Mensagem de abertura (não gera imagem)

```
Vou criar a arte conceitual de um jogo. Leia as regras abaixo, guarde e responda só "Entendido". Não gere imagem ainda.

PROJETO: LODO, survival horror em terceira pessoa. Teresina, capital do Piauí (Nordeste do Brasil), em 2047. Quinze anos atrás, depois de anos de calor extremo, as chuvas não pararam por 14 meses, a barragem de Boa Esperança rompeu e os rios Parnaíba e Poti invadiram a cidade. Um fungo que sobrevive à temperatura do corpo humano, chamado "Lodo", se espalhou com a umidade e infectou a maior parte da população.

NÍVEIS DE CHEIA (importante, a cidade NÃO está toda submersa):
- Nível 0, seco: bairros mais altos. Ruas secas com lama rachada, marca de água antiga nas paredes, mato alto.
- Nível 1, raso: água parada até o tornozelo ou o joelho, ruas ainda reconhecíveis.
- Nível 2, médio: água na altura do primeiro andar, portas e garagens submersas, gente circula pelas varandas e lajes.
- Nível 3, profundo: só no Centro baixo e na beira dos rios. Ruas viraram canais, só os andares de cima aparecem.

ESTILO: arte conceitual de jogo AAA narrativo, realismo pictórico (matte painting), no nível dos concepts de The Last of Us Part II. Luz natural suave, atmosfera úmida, cor contida.

REGRAS DE COMPOSIÇÃO:
- Um único ponto focal por imagem. Hierarquia clara: primeiro plano, plano médio, fundo.
- Poucos elementos bem escolhidos. Deixe áreas de respiro (céu, água lisa, parede vazia).
- Vegetação presente mas controlada: não cubra tudo de verde.
- Detalhe concentrado no ponto focal. O resto pode ser mais simples e mais desfocado pela atmosfera.
- Personagens pequenos no quadro nos planos abertos.

IDENTIDADE DE TERESINA (use no máximo 2 ou 3 por imagem, nunca todos juntos): caixa d'água azul de plástico, orelhão laranja, cadeira de plástico branca, rede de dormir, telha colonial, casas baixas com platibanda colorida, prédios residenciais de 4 a 10 andares, carnaúba, mangueira, poste de concreto com fiação, aguapé na água.

PALETA: verdes profundos, concreto envelhecido, pastéis desbotados (ocre, salmão, verde-água), água escura oliva com reflexo. Azul saturado só na caixa d'água e na lona. Laranja só no fungo e nas telhas.

EVITAR: excesso de detalhe espalhado pelo quadro, cidade inteira submersa, cores saturadas, aparência de videogame antigo, texto, logotipos, marca d'água, estilo cartoon.
```

---

## Bloco A · Personagens (ficha de personagem)

**A1, A2 e A3 já estão aprovados** (`docs/concept/approved/`). O Tião aprovado usa boné
"Piauí sem Fome" e cajado de madeira no lugar do chapéu de couro e do cano. Se o
ChatGPT perder a consistência numa cena, cole a descrição canônica abaixo junto com o prompt:

```
Tião (use exatamente a ficha aprovada): homem de 52 anos, cabelo curto cacheado grisalho, bigode grosso com barba rala grisalha, boné bege desbotado escrito "Piauí sem Fome", camisa xadrez de manga curta em bege, marrom e laranja desbotados, mochila militar verde-oliva, lanterna preta na alça esquerda, revólver em coldre de couro marrom, calça cargo verde-oliva rasgada, botas de borracha pretas enlameadas, cajado de madeira.
```
```
Jaci (use exatamente a ficha aprovada): menina indígena de 15 anos, magra, pele morena queimada de sol, olhos um pouco puxados, cabelo preto liso com franja reta, preso na nuca com pano vermelho, camisa de futebol listrada vermelha e bege grande demais, bermuda cargo verde-oliva desfiada, descalça com tornozeleiras de contas, lama seca nas pernas, bolsa de lona a tiracolo, remo de madeira nas costas, baladeira na cintura.
```
```
Maria Clara (use exatamente a ficha aprovada): mulher de 24 anos, cabelo preto longo ondulado e molhado com tranças finas, sardas, bata de linho cru rasgada e molhada, pontas dos dedos sujas de tinta vermelha, olhar desconfiado.
```

### A1 · Tião (aprovado, prompt original)

```
Ficha de personagem, fundo cinza neutro liso, três vistas lado a lado do mesmo homem: frente, perfil e costas. Corpo inteiro, iluminação de estúdio suave.

Sebastião "Tião" Ferreira, 52 anos, ex-oleiro e canoeiro do Poti Velho, Teresina. Pele morena, barba grisalha curta, rosto marcado de sol, olhar cansado e firme. Corpo forte mas não musculoso.

Figurino (realista e gasto, tecido com textura visível): chapéu de couro de vaqueiro nordestino com a aba da frente levantada em meia-lua; camisa xadrez de flanela vermelha e marrom desbotada, mangas dobradas até o cotovelo, por cima de uma camiseta escura; calça cargo verde-oliva remendada; botas de borracha pretas com lama seca até a canela; mochila de lona verde com alças de couro e argolas de metal, um rolo de corda amarrado em cima; lanterna presa na alça esquerda; revólver no coldre da cintura; cano de ferro com fita isolante no cabo.

Sem pose heroica. Postura natural, levemente curvada.
```

### A2 · Jaci (aprovada)

```
Mesma composição de ficha (frente, perfil, costas), mesmo fundo e luz da ficha do Tião.

Jaci, 15 anos, nasceu durante a Cheia e cresceu com os barqueiros. Baixa, magra e ágil. Traços indígenas, pele morena queimada de sol, olhos um pouco puxados. Cabelo preto e liso, franja reta acima das sobrancelhas, o resto preso na nuca com uma tira de pano vermelho. Expressão atenta e destemida.

Figurino: camisa de time de futebol grande demais e desbotada, calça cortada na altura do joelho, descalça com pulseiras de corda nos tornozelos, lama do rio nas pernas. Um remo curto preso nas costas e uma baladeira (estilingue de madeira) na cintura. Pequena bolsa de pano a tiracolo.
```

### A3 · Maria Clara (aprovada)

```
Retrato de meio corpo, fundo neutro escuro, luz lateral suave.

Maria Clara, 24 anos, filha do Tião, desaparecida desde a Cheia. Cabelo preto longo com algumas tranças finas. Traços parecidos com os do Tião. No pescoço e no pulso, finas marcas claras do fungo como veios, sem deformar a pele (sugere uma imunidade estranha). Veste uma túnica branca simples de culto, molhada na barra, por cima de roupa prática. Pontas dos dedos sujas de tinta spray vermelha. Olhar sério e distante.
```

### A4 · Pastor Crispim

```
Ficha de personagem, frente e perfil, fundo neutro.

Pastor Crispim, líder do culto Filhos da Cheia, que acredita que a enchente purificou o mundo. Homem alto e magro de uns 45 anos, cabeça raspada pintada com argila branca do rio. Túnica branca longa e encharcada, colar de pequenas cuias e ossos de peixe. Segura um cajado de madeira com uma figura entalhada de cabeça enorme no topo. Expressão calma, sorriso leve, inquietante.
```

### A5 · Major Brandão

```
Ficha de personagem, frente e perfil, fundo neutro.

Major Lúcio Brandão, comandante do Comando de Reconstrução, o que sobrou do exército, baseado no Palácio de Karnak. Homem robusto de uns 55 anos, cabelo grisalho raspado. Farda camuflada do Exército Brasileiro desbotada e remendada com peças civis, capa de chuva aberta, máscara de gás pendurada no peito, fuzil a tiracolo. Rosto duro e autoritário.
```

---

## Bloco B · Infectados

Use para todos: **"Ficha de criatura, corpo inteiro, fundo neutro escuro, luz lateral dura. Horror realista e contido: anatomia humana reconhecível, nada de monstro exagerado."**

### B1 · Febril (estágio 1)

```
Ficha de criatura, corpo inteiro, fundo neutro escuro, luz lateral dura. Horror realista e contido.

Febril: pessoa infectada há poucos dias. Ainda parece humana, com roupa comum encharcada (bermuda e camiseta). Pele suada e febril, olhos com névoa esverdeada, pequenos aglomerados de fungo verde-oliva e laranja saindo do pescoço e de um ombro. Postura torta, cabeça caída para um lado, boca aberta no meio de um grito.
```

### B2 · Matraca (estágio 3)

```
Ficha de criatura, corpo inteiro, fundo neutro escuro, luz lateral dura. Horror realista e contido.

Matraca: infectado antigo e cego. A cabeça está aberta em placas sobrepostas de fungo verde-oliva e ferrugem, como uma flor ou uma concha, cobrindo totalmente o rosto. Corpo magro e curvado, roupa reduzida a trapos. Superfície úmida e brilhante. Ela se orienta por um estalo seco que faz com a garganta, como uma matraca de procissão.
```

### B3 · Afogado

```
Ficha de criatura, fundo neutro escuro, luz de cima como se viesse da superfície da água.

Afogado: infectado que vive submerso nos canais. Corpo inchado e pálido, pele encharcada com algas, fios longos de fungo pendurados como alga, pequenos sacos de esporos alaranjados nas costas. Mostrar só da cintura para cima, emergindo de água escura e parada.
```

### B4 · Cabeça de Cuia (chefe)

```
Arte conceitual 16:9, noite de lua cheia.

O Cabeça de Cuia, criatura chefe inspirada na lenda piauiense: uma figura humana gigantesca e magra, com uns 4 metros, saindo do rio no Encontro dos Rios. A cabeça é desproporcional, redonda como uma cuia rachada, feita de camadas de fungo. Esporos laranja flutuando ao redor da cabeça. Composição simples: a criatura no centro, água escura e lisa, uma pequena canoa no primeiro plano para dar escala. Céu escuro, lua atrás da cabeça.
```

---

## Bloco C · Ambientes por nível de cheia

### C1 · Nível 0, bairro seco (Zona Leste, Jockey)

```
Arte conceitual 16:9, plano médio na altura dos olhos, manhã clara com céu levemente nublado.

Uma rua de bairro residencial em Teresina que ficou acima da cheia. Rua SECA, com lama rachada e poças pequenas. Casas baixas com muro e platibanda colorida, uma marca de água antiga e escura a 1 metro de altura em todas as paredes. Mato alto nas calçadas, uma mangueira grande fazendo sombra. Ponto focal: um portão de ferro entreaberto com uma cruz pintada em branco. Rua vazia, silêncio, nenhum personagem.
```

### C2 · Nível 1, raso (Vermelha)

```
Arte conceitual 16:9, câmera baixa, perto do nível da água, final de tarde.

Rua de bairro com água parada até o joelho, superfície lisa espelhando o céu. Casas de um e dois andares, carros parcialmente na água, uma bicicleta encostada num poste. Ponto focal: o Tião, pequeno no plano médio, andando devagar pela água com a lanterna apagada. Pouca vegetação, só algumas plantas nas frestas. Ar parado, luz dourada baixa.
```

### C3 · Nível 2, médio (Av. Frei Serafim)

```
Arte conceitual 16:9, plano aberto do meio da avenida, céu encoberto.

A Av. Frei Serafim com água na altura do primeiro andar. Prédios comerciais de 3 a 6 andares dos dois lados, portas e lojas submersas, varandas do segundo andar acima da água. Ponto focal: uma passarela de pedestres de ferro, inclinada e meio desabada, atravessando a avenida. Palmeiras imperiais do antigo canteiro central saindo da água. Algumas trepadeiras nos prédios, sem cobrir tudo. Uma canoa pequena parada no fundo.
```

### C4 · Nível 3, profundo (Centro e Catedral)

```
Arte conceitual 16:9, plano aberto de um telhado mais alto, fim de tarde com chuva fina.

O Centro de Teresina na parte mais baixa da cidade: as ruas viraram canais largos, só o segundo andar e os telhados aparecem. Ponto focal: a Catedral de Nossa Senhora das Dores (fachada branca e ocre, duas torres) no meio da água, com uma vela acesa numa janela da torre. Primeiro plano: a beira de uma laje com uma caixa d'água azul. Fundo simples, desfocado pela chuva.
```

### C5 · O refúgio na laje

```
Arte conceitual 16:9, plano médio, anoitecer.

Acampamento de sobreviventes numa laje de concreto, três andares acima da água. Elementos, e só estes: uma lona azul esticada, uma rede vermelha, um tambor de metal com fogueira, uma bancada de madeira e um orelhão laranja que foi arrastado até ali. Ponto focal: a fogueira iluminando o orelhão. Atrás, outras lajes vazias e as torres da Catedral bem ao longe, na névoa. Composição organizada e acolhedora em contraste com o fundo frio.
```

### C6 · O orelhão pichado (close)

```
Close de objeto, proporção 3:4, chuva fina, luz do fim de tarde.

Um orelhão laranja antigo (cabine telefônica brasileira em forma de ovo), em cima de um andaime de madeira. A casca tem rabiscos antigos discretos de caneta e um adesivo "COMPRO OURO" desbotado. Por cima, uma pichação nova em spray vermelho, escorrendo com a chuva, com o texto exato em quatro linhas:
TIÃO
TÔ VIVA
ENCONTRO DOS RIOS
M.C.
O fone pendurado pelo fio. Fundo totalmente desfocado.
```

### C7 · Ponte Estaiada

```
Arte conceitual 16:9, plano aberto ao nível da água do rio Poti, entardecer encoberto.

A Ponte Estaiada de Teresina: um único mastro alto, branco e fino, com cabos em leque segurando o tabuleiro. O trecho central do tabuleiro desabou e foi remendado com tábuas. Ponto focal: o mastro contra o céu. Primeiro plano: água escura com algumas ilhas de aguapé. Uma canoa pequena embaixo da ponte. Margens com vegetação baixa.
```

### C8 · Poti Velho e as olarias

```
Arte conceitual 16:9, amanhecer com névoa sobre a água.

O Poti Velho, bairro dos artesãos ceramistas, com água pela metade das construções. Fornos de olaria em forma de cúpula, de tijolo, saindo da água. Potes de barro empilhados numa laje seca. Duas canoas amarradas num poste. Ponto focal: um forno com uma fumaça fina subindo (alguém mora ali). Carnaúbas no fundo. Muito espaço de névoa.
```

### C9 · Palácio de Karnak

```
Arte conceitual 16:9, anoitecer com chuva forte.

O Palácio de Karnak, sede do governo do Piauí, de arquitetura neoclássica branca, transformado em posto militar. Jardins alagados em nível médio. Muro de sacos de areia, holofotes, arame farpado entre as colunas, dois barcos militares atracados. Ponto focal: a fachada com colunas iluminada por um holofote. Figuras pequenas de soldados com máscara de gás na varanda.
```

### C10 · Mercado flutuante dos Barqueiros

```
Arte conceitual 16:9, entardecer quente.

Mercado de troca flutuante embaixo da Ponte Estaiada: jangadas feitas de tambores e portas amarradas, quatro ou cinco canoas, lonas coloridas, uma fileira de lâmpadas ligadas numa bateria de carro. Poucas pessoas trocando peixe, cachaça e ferramentas. Ponto focal: um sino pendurado num cabo da ponte. Atmosfera de vida, não de ruína.
```

### C11 · Noite das Matracas

```
Arte conceitual 16:9, noite com chuva forte.

Lajes no nível profundo à noite. Um relâmpago ilumina por um instante três silhuetas de Matracas paradas numa laje distante. Primeiro plano: o Tião escondido atrás de uma caixa d'água azul, lanterna apagada, só o contorno visível. Esporos laranja fracos brilhando sobre a água entre os prédios. Quase tudo no escuro, alto contraste.
```

### C12 · Interior do sobrado

```
Arte conceitual 16:9, interior, tarde.

Segundo andar de um sobrado colonial no Centro. A escada desce e some na água escura do térreo. Luz dourada entra por duas janelas altas de madeira com venezianas, com poeira e esporos visíveis no feixe de luz. Uma rede velha ainda pendurada e um pequeno altar com velas apagadas na parede. Paredes de pintura azul descascando. Ponto focal: a silhueta do Tião na porta, contra a luz. Poucos objetos no chão.
```

---

## Bloco D · Sequência narrativa da Fase 1 "A Laje" (storyboard)

Peça antes: **"Agora vamos fazer uma sequência de 6 quadros da mesma história. Mantenha o Tião da ficha aprovada (boné, bigode, camisa xadrez, cajado), a luz e o lugar consistentes entre os quadros. Proporção 16:9, estilo de storyboard pintado."**

```
Quadro 1: Fim de tarde. Tião acorda na rede do refúgio na laje, a fogueira quase apagada, e olha para as torres da Catedral ao longe, onde uma vela acaba de acender numa janela.
```
```
Quadro 2: Tião pega a mochila na bancada, confere as 3 balas do revólver e ajeita o boné. Plano fechado nas mãos.
```
```
Quadro 3: Tião atravessa uma prancha de madeira estreita entre duas lajes, água escura três andares abaixo. Câmera de baixo para cima.
```
```
Quadro 4: Tião agachado atrás de uma platibanda observa um Febril parado numa laje vizinha, de costas para ele. Silêncio, tensão.
```
```
Quadro 5: Tião sobe por um andaime improvisado na lateral da Catedral, a chuva aumentando.
```
```
Quadro 6: No topo do andaime, a lanterna ilumina o orelhão laranja com a pichação em vermelho "TIÃO / TÔ VIVA / ENCONTRO DOS RIOS / M.C.". Tião de costas, imóvel.
```
