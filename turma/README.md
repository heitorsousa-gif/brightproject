# CajuCraft da Turma

Minecraft no navegador para a turma jogar junta no mesmo mundo, pensado para Chromebook: abre no
Chrome, sem instalar nada e sem conta. Cada um entra com o nome e o código da sala.

## Testar no seu PC

Abra `dist/index.html` com dois cliques (Chrome ou Edge). Clique em **CRIAR SALA**. Para testar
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
2. Os alunos abrem o link, escrevem o nome, escolhem o uniforme e entram com o código.
3. Comandos do professor no chat (T): `/aviso texto`, `/combate`, `/criativo`, `/sobrevivencia`, `/travar`,
   `/destravar`, `/expulsar nome` e `/encerrar` (apaga a sala no fim).

O jogo começa no modo sobrevivência: segure o clique para minerar, os blocos vão para o inventário
(E), que também tem as receitas (tronco vira tábuas, areia com carvão vira vidro...). Queda de lugar
alto tira corações; quem morre volta para a praça sem perder nada. A água escorre como no Minecraft:
cave ao lado de um lago e ela desce e se espalha.

**Combate (opcional):** o professor libera com `/combate`; cada aluno entra no modo batalha com **B**
(fica com ⚔ no nome). Só quem está em modo batalha acerta e é acertado. Clique esquerdo num jogador
dá um soco; com o **balão d'água** selecionado, o clique direito joga um balão que estoura com
respingos e empurra (são 16 e enchem sozinhos). Os corações voltam aos poucos. Um dia dura 12 minutos, então a
aula de 40 minutos passa por três dias e três noites (os vaga-lumes brilham mais à noite).

## Como funciona

- O mundo (192 x 192 blocos, 64 de altura, só os pedaços perto de cada jogador são desenhados) é gerado a partir do código da sala, igual em todos os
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
| `js/efeitos.js` | dia e noite, abelhas e vaga-lumes |
| `js/combate.js` | modo batalha, soco e balões d'água |
| `js/blocos.js` | blocos e texturas (desenhadas em código) |
| `empacotar.py` | gera `dist/index.html` (precisa do Node) |

Depois de mudar o código, rode `python turma/empacotar.py` para atualizar `dist/index.html`. Para
testar a parte de rede sem internet, use `?broker=ws://localhost:8888` com um broker MQTT local.
