# BRIGHT (jogo da turma)

Minecraft no navegador para a turma jogar junta no mesmo mundo, pensado para Chromebook: abre no
Chrome, sem instalar nada e sem conta. Cada um entra com o nome e o código da sala.

## Testar no seu PC

Abra `dist/index.html` com dois cliques (Chrome ou Edge). Abra **Sou o professor**, digite a senha e clique em **Criar mundo da turma**. Para testar
com mais gente, abra o mesmo arquivo em outra janela (ou em outro PC) e entre com o código.
Precisa de internet: é ela que liga os jogadores.

## Colocar no ar (Netlify)

Jeito rápido: entre em https://app.netlify.com/drop e arraste a pasta `dist` para a página. O
Netlify devolve um link (dá para trocar o nome em *Site configuration*). Mande o link para a turma.

Jeito automático: no Netlify, *Add new site > Import an existing project*, escolha este repositório
no GitHub e a branch. O `netlify.toml` na raiz já diz para publicar `turma/dist`, e cada push
atualiza o site.

## Na aula

1. O professor abre o site, escreve o nome, abre **Sou o professor**, digita a senha de criação de
   mundo e clica em **Criar mundo da turma** (só quem sabe a senha cria salas). Aparece um código como
   `KQZR1`. Deixe essa aba aberta (ela guarda o mundo; se fechar, outro aluno assume sozinho).
   Antes de criar, escolha a turma (G7M1, G7M2 ou as duas): só entram alunos cujo **primeiro nome**
   está na lista (`js/turmas.js`). Nome repetido pode, e acento não importa (Joao = João). O
   professor entra com qualquer nome; se precisar entrar de novo pelo código, deixe a senha
   preenchida. Dá para acrescentar nomes extras na caixa abaixo das turmas.
2. Os alunos abrem o link, escrevem o primeiro nome, escolhem o uniforme e entram com o código. Ao
   apertar Esc, o professor vê sempre o código da sala em destaque para falar para a turma.
3. Comandos do professor no chat (T): `/aviso texto`, `/combate`, `/criativo`, `/sobrevivencia`, `/travar`,
   `/destravar`, `/expulsar nome`, `/foto` e `/encerrar` (apaga a sala no fim).
4. **`/foto`**: leva todos os alunos para a frente da placa BOAS FÉRIAS, em fileiras, virados para
   você e dançando por 40 segundos (cada um troca o emote no G, e ele fica repetindo). Eles não
   conseguem sair do lugar. Você fica voando de frente para a turma, sem barra nem braço na tela,
   para tirar o print. `/foto fim` encerra antes.

O jogo começa no modo sobrevivência: segure o clique para minerar, os blocos vão para o inventário
(E), que também tem as receitas (tronco vira tábuas, areia com carvão vira vidro...). Queda de lugar
alto tira corações. A água escorre como no Minecraft: cave ao lado de um lago e ela desce e se espalha.
Para sair da água, nade até a beirada segurando espaço (ou W).

Controles parecidos com os do Minecraft: W duas vezes corre, Shift agacha (e não deixa cair da
beirada), espaço duas vezes voa no criativo, V mostra o boneco de fora. **Esc** abre o menu com
mostrar FPS, gráficos (Leve/Normal/Longe), sensibilidade do mouse, som, emotes, ajuda e sair.

**A placa BOAS FÉRIAS não quebra**, e a faixa em volta dela fica livre de morros e árvores para
nada tampar as letras; as árvores enfeitam a praça por fora.

**O mundo é uma ilha flutuante.** Quem cai pela borda volta para a praça, sem perder vida.

**Baús:** os 4 baús da praça têm todos os blocos de construção (clique direito, pega 16 de cada
quantas vezes quiser). Há também 40 baús do tesouro escondidos pela ilha; cada aluno pega o tesouro
de cada um uma vez.

**Balões d'água (todo mundo tem):** o 9 da barra é sempre o balão. Começa com 32; com ele na mão, o
clique direito joga (um a cada 0,7 segundo, e o espaço 9 fica apagado enquanto recarrega). Acertar um colega empurra uns 2 ou 3 blocos e molha a tela dele, **sem tirar
vida**. Para encher de novo, é só encostar em qualquer água: enchem na hora. O clique esquerdo dá um
soquinho (no ar também), e num colega empurra de leve.

**Crafting:** com 4 tábuas se faz a **bancada de trabalho**. Perto dela (ou clicando nela com o botão
direito) liberam as receitas de picareta (madeira, pedra e ferro), machado, pá, porta, pedra lisa,
tijolo de pedra, tábuas escuras, terracota, quartzo e blocos de ouro e diamante. As ferramentas quebram
o tipo certo de bloco 2 a 6 vezes mais rápido. A porta tem dois blocos de altura e abre com o clique
direito. Embaixo da ilha há uma camada de rocha-mãe que não quebra.

**Balões e socos no Esc:** quem só quer construir desliga "Balões e socos" no menu Esc. Aí essa
pessoa não joga balão nem bate em ninguém, e ninguém consegue molhar nem empurrar ela (os balões
passam direto). Os outros veem um 🔨 no nome dela. O modo batalha também liga e desliga por ali.

**Fornalha e minérios:** a fornalha sai de 8 pedregulhos na bancada. Clique direito nela: derrete
minério de ferro e de ouro em barras (cada um gasta 1 carvão, que sai do minério de carvão), areia em
vidro, pedregulho em pedra, terra em terracota e tronco em carvão. Ela fica acesa enquanto trabalha,
e todo mundo vê. Os minérios vêm em veios: carvão e ferro nas cavernas, ouro e diamante mais fundo.
Com as barras saem picareta, machado e pá de ferro e o bloco de ferro; com 3 diamantes, a picareta de
diamante.

**Modo Voo escondido (só um ganha):** no fim do caminho de pedra da praça há um **totem
misterioso**. Clique direito nele: ele pede os emotes dançar, 67, dançar, tchau e palmas, nessa
ordem, pertinho dele. Aí acorda e manda seguir a trilha de pedras marcadas com a abelha. No fim da
trilha tem outro totem, que diz que o tesouro está 8 blocos embaixo dele. Lá fica uma sala
secreta com o baú das asas: o primeiro da sala que abrir ganha o voo (F ou espaço duas vezes, igual
no criativo) e aparece com asas nas costas. Quem chegar depois vê quem ganhou. O baú fica trancado
para quem não fez a dança. O professor também pode voar no modo sobrevivência.

**Emotes (G):** 6-7 (mexe os braços para cima e para baixo), tchau, dança, palmas e passinho do Jamal. Todo mundo vê.

**Modo batalha (opcional):** o professor libera com `/combate`; cada aluno liga com **B** (fica com ⚔
no nome). Só aí o soco tira vida, e só entre quem ligou. Os corações voltam aos poucos.

Um dia dura 12 minutos, então a aula de 40 minutos passa por três dias e três noites, com sol, lua,
estrelas e nuvens (os vaga-lumes brilham mais à noite).

## Como funciona

- O mundo (240 x 240 blocos, 64 de altura, só os pedaços perto de cada jogador são desenhados) é gerado a partir do código da sala, igual em todos os
  computadores: morros, florestas, lagos, praias, cavernas e minérios. No centro fica a praça
  **BOAS FÉRIAS** com colmeias, abelhas e vaga-lumes.
- Os jogadores conversam por um servidor público e gratuito de mensagens (MQTT por WebSocket:
  `broker.emqx.io`, com `broker.hivemq.com` de reserva; o número no fim do código diz qual). Quem
  criou a sala junta a posição de todos e reenvia 10 vezes por segundo, e publica um retrato das
  construções a cada 3 s para quem chega depois.
- O código da sala é a única "senha": quem tiver o código entra. Não coloque dados pessoais no chat.
- Otimizado para Chromebook: opção de gráficos Leve/Normal/Longe (distância de visão), 1 pixel de tela por pixel, mundo desenhado por pedaços só com as faces
  visíveis, luz pré-calculada e no máximo 2 pedaços redesenhados por quadro.

## Código

| Arquivo | O que tem |
| --- | --- |
| `index.html` | telas (entrada com o uniforme, jogo, ajuda) |
| `js/jogo.js` | controles, física, sobrevivência, receitas, chat e comandos |
| `js/mundo.js` | geração do mapa, praça BOAS FÉRIAS, malhas e mira |
| `js/aluno.js` | uniforme (camisa branca ou polo preta; calça, bermuda ou saia amarela; "bright" e abelha) e o boneco |
| `js/rede.js` | sala, anfitrião, sincronização e troca de anfitrião |
| `js/efeitos.js` | dia e noite, céu (sol, lua, estrelas, nuvens), abelhas e vaga-lumes |
| `js/som.js` | sons feitos na hora pelo navegador (sem arquivos de áudio) |
| `js/combate.js` | balões d'água, soco e modo batalha |
| `js/blocos.js` | blocos e texturas (desenhadas em código) |
| `empacotar.py` | gera `dist/index.html` (precisa do Node) |

Depois de mudar o código, rode `python turma/empacotar.py` para atualizar `dist/index.html`. Para
testar a parte de rede sem internet, use `?broker=ws://localhost:8888` com um broker MQTT local.
