# LODO na Unreal Engine 5

Projeto em `unreal/LODO/`. O código das mecânicas está em C++ (`Source/LODO/`) e o
mapa de testes é montado por um script Python do editor (`Content/Python/`).

## 1. Instalar a Unreal Engine (Windows)

1. **Conta e launcher:** crie uma conta Epic Games e instale o **Epic Games Launcher**
   (https://www.epicgames.com/download).
2. **Engine:** no launcher, aba **Unreal Engine** → **Biblioteca** → botão **+** ao lado
   de "Versões do Motor" → escolha a **5.8** → **Instalar**. O projeto já aponta para a 5.8.
   Ocupa uns 40 a 60 GB. Pode desmarcar plataformas que não vai usar (Android, iOS, Linux).
3. **Visual Studio Community** (https://visualstudio.microsoft.com), necessário para
   compilar o C++. A UE 5.8 pede o compilador **MSVC 14.38 ou mais novo** (o preferido é o
   **v14.50**, que vem no Visual Studio 2026; o 2022 atualizado também serve). No instalador marque:
   - **Desenvolvimento de jogos com C++** (e, nos detalhes à direita, **Unreal Engine installer**
     e **IDE support for Unreal Engine** se aparecerem);
   - **Desenvolvimento para desktop com C++**;
   - na aba **Componentes individuais**: **MSVC Build Tools v14.50 para x64/x86** (ou o MSVC
     mais recente da lista), **Windows 11 SDK 10.0.22621** ou mais novo e **.NET Framework 4.8 SDK**.
   - Se a Unreal disser "No valid Visual C++ toolchain was found" ou "Unable to find valid SDK(s)
     for Win64", falta um desses componentes.

Requisitos práticos: placa de vídeo com DirectX 12 (GTX 1070 / RX 5700 para cima),
32 GB de RAM recomendados, SSD com uns 100 GB livres.

No Mac funciona também: troque o Visual Studio pelo **Xcode** da App Store.

## 2. Abrir o projeto

1. Baixe o repositório e vá para a branch `claude/post-apocalyptic-piaui-game-xzy9r3`.
   Deixe o projeto num **caminho curto e sem espaços nem parênteses**, por exemplo
   `C:\LODO\unreal\LODO\LODO.uproject`: a compilação gera arquivos com nomes longos e o
   Windows falha acima de 260 caracteres.
2. Se um dia usar outra versão: clique com o botão direito em
   `unreal/LODO/LODO.uproject` → **Switch Unreal Engine version** → escolha a sua.
3. Dê dois cliques em `LODO.uproject`. A Unreal vai perguntar se quer **compilar os
   módulos que faltam** → **Sim**. A primeira compilação demora alguns minutos.
   - Se der erro, abra `unreal/LODO/Saved/Logs/` (ou clique com o botão direito no
     `.uproject` → **Generate Visual Studio project files**, abra o `LODO.sln` e compile
     em **Development Editor / Win64**) e me mande o log do erro.

## 3. (Opcional) Boneco animado

Sem modelo, o Tião aparece como um boneco provisório (cilindro com boné). Para ver
um personagem animado enquanto o modelo do Tião não fica pronto:
**Content Drawer** → **Add** → **Add Feature or Content Pack** → **Third Person** →
**Add to Project**. O código detecta o Manny sozinho.

## 4. Montar o campo de testes

No editor: **Tools** → **Execute Python Script...** → escolha
`unreal/LODO/Content/Python/lodo_campo_de_testes.py`.

Isso cria o mapa `/Game/LODO/Maps/CampoDeTestes` com sol, céu, neblina volumétrica,
água e as 7 estações. Se o kit de objetos de Teresina ainda não foi importado, o script
importa sozinho e usa caixa d'água, orelhão, cadeiras, rede, casas meio submersas,
carnaúbas e aguapé no cenário. Depois aperte **Play** (Alt+P). Rodar o script de novo
reconstrói o mapa.

## 5. Importar os personagens (Tião e Jaci)

Os modelos low-poly saem do Blender em `unreal/LODO/SourceArt/Characters/`:
`Tiao/SK_Tiao.fbx` (com `SM_Cajado.fbx`) e `Jaci/SK_Jaci.fbx` (remo, bolsa e baladeira
já presos ao corpo). Os dois usam o mesmo esqueleto. Cada um tem uma **textura pintada**
(`T_Tiao.png`, `T_Jaci.png`: pele com poros, rugas, olheiras, tecido e lama) assada no Blender;
as cores de vértice continuam no FBX como reserva.

No editor: **Tools** → **Execute Python Script...** →
`unreal/LODO/Content/Python/lodo_importar_personagens.py`. Ele importa tudo para
`/Game/LODO/Characters/<Nome>`, cria o material `M_LODO_Personagem` e uma instância
`MI_<Nome>` com a textura de cada um. O cajado usa `M_LODO_CorDeVertice`.

O esqueleto já sai **com os nomes do Manny** (`root`, `pelvis`, `spine_01`…`spine_05`,
`clavicle_l`, `upperarm_l`, `hand_l`, `thigh_l`, `calf_l`, `foot_l`, dedos…), o que deixa o
redirecionamento das animações quase automático: com o pacote Third Person no projeto,
clique com o botão direito numa animação do Manny → **Retarget Animations** → escolha
`SK_Tiao` ou `SK_Jaci` como alvo. Enquanto isso, o jogo usa o boneco provisório ou o Manny.

Para regenerar o modelo depois de mudanças no Blender:
`python art/blender/characters/tiao_lowpoly.py -- art/renders/tmp --part corpo --fbx unreal/LODO/SourceArt/Characters/Tiao/SK_Tiao.fbx`
(para a Jaci, `jaci_lowpoly.py` com `--fbx .../Jaci/SK_Jaci.fbx`)
(precisa do módulo `bpy` 4.2 e dos dados do MakeHuman: `art/blender/fetch_assets.sh`).

## 6. Importar o kit de cenário de Teresina

Objetos low-poly com cores de vértice em `unreal/LODO/SourceArt/Props/`: caixa d'água,
orelhão, cadeira de plástico, poste com transformador, casa com platibanda (salmão,
verde-água e ocre), barril, caixote, rede, carnaúba, mangueira, aguapé e prancha.

No editor: **Tools** → **Execute Python Script...** →
`unreal/LODO/Content/Python/lodo_importar_props.py`. Vão para `/Game/LODO/Props`
com colisão automática. Para regenerar: `python art/blender/props/kit_teresina.py -- art/renders/tmp --export`.

## Controles

| Tecla | Ação |
|---|---|
| WASD / mouse | mover / câmera por cima do ombro |
| Shift | correr |
| C (ou segurar Ctrl) | agachar |
| Botão direito | mirar (câmera aproxima) |
| V | trocar de ombro |
| Espaço | ação de travessia, só quando aparece o prompt |
| E / segurar E | pegar item / vasculhar contêiner, ler bilhetes |
| Tab (+ 1, 2, 3) | mochila e criação em tempo real |
| Backspace | voltar ao início |
| H | mostrar/esconder ajuda |

## Mecânicas implementadas

- **Câmera por cima do ombro** (`ALodoCharacter`): spring arm com deslocamento lateral,
  aproximação ao mirar, troca de ombro, colisão de câmera.
- **Agachar**: cápsula menor (110 cm) passa por vãos baixos e levanta sozinho quando há espaço.
- **Sem pulo livre**: Espaço só age quando o mundo permite:
  - **Subir/Escalar** bordas de 45 a 235 cm (da água, até 195 cm);
  - **Pular por cima** de obstáculos baixos e finos (até 115 cm);
  - **Descer**: quedas até 120 cm acontecem andando; acima disso o personagem para na
    borda e Espaço pendura e solta (até 4,6 m, ou 8 m caindo na água);
  - **Saltar** vãos apenas onde houver marca de giz (`ALodoJumpMarker` com par ligado).
- **Água** (`ALodoWaterBody`): raso reduz a velocidade, fundo vira nado lento.
- **Coleta** (`ALodoPickup`, `ALodoContainer`, `ALodoReadable`): pegar com E, vasculhar
  segurando E, ler bilhetes e orelhões.
- **Inventário com limite por item e criação em tempo real** (`ULodoInventoryComponent`):
  kit médico e molotov disputam pano e cachaça.
- **HUD** (`ALodoHUD`): prompts contextuais, barra de "segurar E", itens recebidos,
  mochila, criação e ajuda de controles.

Todos os valores (alturas, velocidades, câmera) são editáveis num Blueprint filho de
`LodoCharacter`, na categoria **LODO**. As travessias disparam o evento
`OnTraversalStarted` e aceitam montages de animação por tipo.

## Estado

O código foi escrito sem acesso a uma instalação da Unreal, então **ainda não foi
compilado**. Erros de compilação na primeira abertura são esperados: mande o log e eu
corrijo.
