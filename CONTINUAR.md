# CONTINUAR: passagem de bastão do LODO

Este arquivo existe para uma sessão nova do Claude continuar o trabalho exatamente de onde a
conversa anterior parou. **Claude: leia este arquivo inteiro antes de qualquer coisa**, depois
leia `docs/GDD.md`, `docs/ART_DIRECTION.md` e `unreal/README.md`.

Repositório: `heitorsousa-gif/brightproject`, branch `claude/post-apocalyptic-piaui-game-xzy9r3`.

---

## 1. Como atender o Heitor (dono do projeto)

- Sempre em **português**.
- **Sem travessões** e **sem antíteses típicas de texto de IA** ("não é X, é Y").
- Ele se declara **leigo** em Unreal e programação. Instruções de tela devem ser **passo a passo,
  bem devagar**: nome exato do botão, onde fica, o que vai aparecer depois, um passo por linha.
  Quando houver dúvida sobre o que ele está vendo, peça um print.
- Ele gosta de ver progresso visual (renders, fichas, prints) enquanto o trabalho anda.
- Autorizou trabalho autônomo quando sai ("pode executar aí tuas coisas enquanto eu vou trabalhar").
- **Nunca** salvar chaves de API em arquivos ou no repositório. Ele já colou chaves no chat antes
  (Groq, Google, Pollinations) e revogou todas; não usar nenhuma delas.
- Arte conceitual nova ele gera no **ChatGPT Pro** com os prompts de `docs/concept/PROMPTS_CHATGPT.md`.

## 2. O jogo em uma frase

Survival horror em terceira pessoa, **por fases** (não é mundo aberto), mecânicas e câmera na
linha de *The Last of Us*, densidade de mundo de *Project Zomboid*, numa **Teresina (PI) alagada**
entre o Parnaíba e o Poti em 2047. Um fungo (o **Lodo**) tomou a humanidade; os telhados viraram
o chão. Visual **low-poly soturno na linha de Hurtworld**. Detalhes em `docs/GDD.md`.

Personagens canônicos (fichas em `docs/concept/approved/`):
- **Tião**, 54: protagonista. Inspirado no **Belchior** (bigode grosso caído) e no **Domingos
  Montagner** (rosto rústico, barba grisalha). Boné "Piauí sem Fome", camisa xadrez manga curta,
  mochila militar, galochas, cajado, revólver .38.
- **Jaci**, 15: companheira. **Indígena, cabelo preto liso com franja reta**, preso na nuca com
  pano vermelho (vale sobre a ficha antiga, que mostra coque), **olhos um pouco puxados**,
  camisa listrada vinho e bege, bermuda cargo, descalça, remo nas costas, baladeira, bolsa.
- **Maria Clara**, 24: filha do Tião (modelo 3D ainda não feito).

## 3. Onde estamos agora (último estado)

### Unreal Engine 5.8 (`unreal/LODO`)
- Na máquina do Heitor: Windows, UE 5.8 em `D:\UNREAL\UE_5.8`, **Visual Studio Community 2026**
  com C++ para jogos, MSVC v14.50, Windows 11 SDK e .NET 4.8 SDK instalados.
- Projeto extraído em **`C:\LODO\jogo\unreal\LODO\LODO.uproject`** (caminho curto de propósito).
- **O C++ compilou de primeira, sem erros**, e o editor abriu (mapa vazio "Sem Título").
- Apareceu o aviso de Shader Model 6 para sombras virtuais. Já corrigido em
  `Config/DefaultEngine.ini` (D3D12 SM6) no repositório; a cópia local do Heitor pode ainda não ter.
- **Próximo passo que o Heitor ia fazer:** Ferramentas → Executar script Python... →
  `Content/Python/lodo_campo_de_testes.py` (monta o mapa `/Game/LODO/Maps/CampoDeTestes`
  e importa o kit de cenário sozinho), depois **Play** e testar os controles.
- Depois disso, na ordem:
  1. Gaveta de Conteúdo → Adicionar → Adicionar recurso ou pacote de conteúdo → **Third Person**
     (traz o Manny e as animações; o código usa o Manny sozinho se existir).
  2. Rodar `lodo_importar_personagens.py` (importa Tião e Jaci com textura e material).
  3. Redirecionar animações do Manny para `SK_Tiao` (mesmo esqueleto com nomes do Manny) e
     ligar o Tião no `ALodoCharacter` no lugar do boneco provisório.

### Mecânicas já escritas em C++ (`Source/LODO`)
Câmera por cima do ombro (mira, troca de ombro), correr, agachar, travessia contextual sem pulo
livre (escalar 45 a 235 cm, pular obstáculo baixo, descer borda pendurando, saltar só em marca de
giz), água rasa/funda com nado, coleta (E / segurar E), bilhetes e orelhões legíveis, inventário
com limite e criação em tempo real, HUD em Canvas. Ainda **não testadas em jogo** pelo Heitor.

Próximas mecânicas (GDD): furtividade e ruído, modo escuta, abate silencioso, combate de recurso
escasso, IA dos infectados (patrulha, investigar som, perseguir).

### Personagens no Blender (`art/blender`)
Pipeline: MakeHuman (CC0) + scripts Python do Blender (`bpy` 4.2 como módulo). Roupas recortadas
do próprio corpo, acessórios presos a ossos, cabelo em mechas (`lib/hair.py`), expressão de
repouso com as unidades de expressão do MakeHuman, pele pintada procedural (`materials.skin_lp`)
assada numa **textura 2048** (`T_Tiao.png`, `T_Jaci.png`) e exportada em FBX com esqueleto de
nomes do Manny.

Trabalho em andamento quando a conversa parou (**verificação de encaixe roupa/corpo**):
- Ferramenta nova: `--diag` nos scripts de personagem (`lib/diagnostics.py`) mede pele
  atravessando roupa, peças afundadas e normais invertidas em poses de jogo (repouso, andando,
  agachado, braços à frente, braços para cima) e renderiza closes de gola, cintura, axila,
  quadril, pés e costas.
- Já corrigido: medidas de superfície usavam também as malhas auxiliares invisíveis do MakeHuman
  (agora `outfit.skin_verts`); coldre do Tião foi para a frente do quadril; alças da mochila
  coladas no peito contornando a lateral; camisa do Tião com folga maior que a calça; gola da
  Jaci com recorte limpo; bolsa da Jaci atrás do quadril; remo mais curto; galocha afinada no bico.
- **Falta fazer:**
  1. Rodar de novo o diagnóstico da Jaci depois da troca para `skin_verts` (bolsos, tornozeleiras
     e alça mudaram de lugar) e conferir os closes.
  2. Opcional: estreitar o pé da galocha (`foot_w = ptp + 0.016` em `outfit.galocha`); o Heitor
     interrompeu essa edição para tratar da instalação, não foi aplicada.
  3. **Reexportar os dois FBX** (os do repositório são de antes das correções de encaixe) e refazer
     as fichas `docs/concept/models/*_ficha_lowpoly.png`.
- Falsos positivos conhecidos do diagnóstico: "pele atravessa Camisa" perto do braço/axila
  (o braço fica por fora do tronco) e a barra estendida da camisa. Agachamento fundo amassa a
  virilha (limite do skinning linear), aceitável por enquanto.

Comandos (Linux/macOS; no Windows troque o caminho do Python):
```
art/blender/fetch_assets.sh                    # baixa o MakeHuman (só a primeira vez)
python art/blender/characters/tiao_lowpoly.py -- saida/ --part corpo --fbx unreal/LODO/SourceArt/Characters/Tiao/SK_Tiao.fbx
python art/blender/characters/jaci_lowpoly.py -- saida/ --part corpo --fbx unreal/LODO/SourceArt/Characters/Jaci/SK_Jaci.fbx
python art/blender/characters/jaci_lowpoly.py -- saida/ --part corpo --diag --poses repouso,andando
python art/blender/characters/tiao_lowpoly.py -- saida/ --part rosto --views frente,tres_quartos
python art/blender/props/kit_teresina.py -- saida/ --export
```
Precisa de Python 3.11 com `pip install bpy==4.2.0 numpy` (o módulo `bpy` 4.2 traz o Cycles e o
denoiser). Sem placa de vídeo dedicada um render de corpo leva uns 4 minutos.

## 4. Mapa do repositório

| Caminho | O quê |
|---|---|
| `docs/GDD.md` | premissa, elenco, infectados, facções, fases, mecânicas, criação |
| `docs/ART_DIRECTION.md` | estilo, paleta, níveis de cheia 0 a 3, cânone visual dos personagens |
| `docs/concept/PROMPTS_CHATGPT.md` | roteiro de prompts para o Heitor gerar concept no ChatGPT |
| `docs/concept/approved/` | fichas aprovadas (Tião, Jaci, Maria Clara) |
| `docs/concept/models/` | fichas dos modelos 3D e vitrine do kit de cenário |
| `unreal/README.md` | instalação, compilação, scripts do editor, controles |
| `unreal/LODO/Source/LODO/` | C++: `LodoCharacter`, `LodoInteractables`, `LodoInventoryComponent`, `LodoHUD`, `LodoGameMode` |
| `unreal/LODO/Content/Python/` | `lodo_campo_de_testes.py`, `lodo_importar_personagens.py`, `lodo_importar_props.py` |
| `unreal/LODO/SourceArt/` | FBX e texturas dos personagens e do kit de Teresina |
| `art/blender/lib/` | `mhuman`, `outfit`, `materials`, `stylize`, `hair`, `pose`, `export`, `diagnostics`, `render` |
| `art/blender/characters/` | `tiao_lowpoly.py`, `jaci_lowpoly.py` |
| `art/blender/props/kit_teresina.py` | 14 objetos de cenário (caixa d'água, orelhão, cadeira, poste, casas...) |
| `src/` | protótipo web antigo (Three.js), só para pré-visualizar layout |

## 5. Como a nova sessão deve começar

1. Ler este arquivo, `docs/GDD.md`, `docs/ART_DIRECTION.md` e `unreal/README.md`.
2. Perguntar ao Heitor em que ponto ele está na Unreal (provavelmente: rodou ou vai rodar o
   `lodo_campo_de_testes.py` e apertar Play) e pedir um print.
3. Se a sessão tiver **uso do computador** (controle da tela), pedir acesso à Unreal Engine e
   ajudar a testar o campo de testes ao vivo; se não tiver, seguir guiando passo a passo.
   A cópia em `C:\LODO\jogo` veio de um ZIP, **sem git**. Se for trabalhar nela direto, ligue
   a pasta ao GitHub antes de editar (`git init`, `git remote add origin
   https://github.com/heitorsousa-gif/brightproject.git`, `git fetch origin
   claude/post-apocalyptic-piaui-game-xzy9r3`, `git checkout -f -B
   claude/post-apocalyptic-piaui-game-xzy9r3 origin/claude/post-apocalyptic-piaui-game-xzy9r3`),
   sem apagar as pastas `Binaries`, `Intermediate`, `Saved` e `DerivedDataCache` que a Unreal
   gerou (estão no `.gitignore`).
4. Em paralelo, terminar a seção "Falta fazer" dos personagens.
