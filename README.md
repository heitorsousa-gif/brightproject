# Ribossomo 3D — simulador interativo da tradução do mRNA

Ambiente virtual 3D em que o usuário **monta a tradução passo a passo**, arrastando blocos
(estruturas, enzimas e fatores) para os sítios corretos do ribossomo — desde escolher o sentido
de leitura da fita até cortar e ejetar o polipeptídeo.

Arquivo único (`index.html`), **sem nenhuma dependência externa**: o renderizador 3D (WebGL) é
escrito à mão no próprio arquivo. Basta abrir no navegador — funciona offline.

## Como rodar

```bash
# opção 1: abrir direto
xdg-open index.html          # macOS: open index.html

# opção 2: servidor local
python3 -m http.server 8000  # http://localhost:8000
```

Requer apenas um navegador com WebGL. Funciona em desktop e em toque (pinça = zoom).

## Como se joga

1. Um **alvo ✦ pulsante** aparece na cena 3D exatamente onde falta alguma coisa.
2. Clicar no alvo abre uma caixa com opções — só **uma** está correta.
3. O usuário **arrasta o bloco** até o alvo e encaixa (clicar no bloco também funciona).
4. Acerto: a estrutura entra em cena com animação e o passo seguinte é liberado.
   Erro: o bloco é descartado com a **explicação do porquê** e o passo continua aberto.

Câmera: arrastar gira · scroll dá zoom · `shift`+arrastar move. Botões de **Dica**,
**Como jogar** e **Reiniciar** no painel lateral.

## Sequência didática implementada

| Fase | Passo | O que o usuário decide |
|---|---|---|
| Iniciação | Sentido de leitura | 5′→3′ vs. 3′→5′ vs. livre |
| | Reconhecimento do cap 5′ | subunidade menor 40S vs. 60S vs. RNA pol II |
| | Complexo de pré-iniciação | eIF2·GTP·Met-tRNAi vs. eEF2 / eRF1 / sintetase |
| | Códon de início | `AUG` vs. `UAG` / `GUA` / `AGU` (fase de leitura) |
| | tRNA iniciador no sítio P | anticódon complementar de `AUG` (3′-UAC-5′) |
| | Montagem do 80S | 60S vs. 40S extra vs. 50S procariótica → surgem os sítios **A / P / E** |
| Alongamento (por códon) | Sítio A | anticódon complementar do códon da vez |
| | Ligação peptídica | peptidil transferase (rRNA, ribozima) vs. ligase / helicase / sintetase |
| | Translocação | eEF2·GTP (EF-G) → tRNA vazio vai ao sítio **E** e é ejetado |
| Terminação | Códon de parada | eRF1 vs. um "tRNA para UAA" (armadilha: ele não existe) |
| | Corte e ejeção | hidrólise da ligação éster peptidil-tRNA vs. protease |
| | Reciclagem | dissociação 40S + 60S |

O primeiro ciclo de alongamento é feito manualmente em três etapas (sítio A → ligação peptídica →
translocação); nos ciclos seguintes o usuário decide o anticódon e a catálise/translocação
rodam em animação narrada, para o jogo não ficar repetitivo.

mRNA da partida: `5'-GGCAAC · AUG GCU UUC AAG GGU UAA · CUAGG-3'`
→ proteína **Met-Ala-Phe-Lys-Gly**, montada esfera a esfera no túnel de saída da 60S.

## Estrutura do código (`index.html`)

O script é dividido em blocos numerados:

| Bloco | Conteúdo |
|---|---|
| 1. Matemática | `M4`/`V` — mat4, mat3 normal, perspectiva, lookAt, base ortonormal para segmentos |
| 2. Renderizador | shaders, geometrias (esfera, cilindro, cubo), fila de desenho com opacos + transparentes ordenados |
| 3. Câmera | órbita, zoom suavizado, `project()` mundo→pixel (usado para posicionar alvo e rótulos HTML) |
| 4. Biologia | sequência, código genético, cores das bases, `anticodon()` |
| 5. Estado | `freshState()`, tRNAs, sítios, cadeia peptídica |
| 6. Fluxo | `buildFlow()` — **a lista de passos, um objeto por passo** |
| 7. Interface | painel, bandeja de blocos, arrastar-e-soltar, toasts, modal |
| 8. Cena | `buildScene()` reconstrói o 3D a cada quadro a partir do estado |
| 9. Loop | `start()` + `frame()` |

### Editar o conteúdo

- **Trocar o mRNA:** altere `ORF`, `LEADER` e `TRAILER` (bloco 4) e acrescente os códons novos em
  `CODE` (`sigla`, `nome`, `cor`). Os passos de alongamento e os distratores de anticódon são
  gerados automaticamente a partir de `ORF`.
- **Novo passo:** insira um objeto em `buildFlow()`:

```js
F.push({
  phase:'Alongamento', title:'…', brief:'texto do painel', hint:'dica',
  q:'pergunta da bandeja',
  slot:()=>[x,y,z],           // onde o alvo ✦ aparece no mundo 3D
  cap:'rótulo do alvo',
  opts:()=>[{l:'rótulo', s:'subtítulo', ok:true, why:'explicação'}, …],
  apply:()=>{ /* muda o estado / dispara animação */ }
});
```

  Um passo com `{auto:true, run:()=>{…}}` roda sozinho, sem pergunta.

> Cuidado ao escrever `opts`: mantenha os **subtítulos homogêneos** entre as alternativas — se só a
> correta trouxer detalhe a mais, ela se denuncia sem o aluno raciocinar.

## Precisão biológica

Modelo eucariótico (40S + 60S = 80S), com os equivalentes bacterianos citados nas explicações
(EF-G, 50S/70S). São simplificações deliberadas de escala e forma: as subunidades são elipsoides,
o tRNA é um "L" esquemático e o pareamento é mostrado base a base para tornar visível a
complementaridade antiparalela.
