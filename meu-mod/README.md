# Meu Mod: ambiente de desenvolvimento

Projeto Fabric para Minecraft 26.3. O comando `testar` abre o Minecraft de verdade, com o
seu mod carregado e sem login, para testes locais. O que funciona aqui funciona no jogo.

## Primeira vez

1. Instale o Python 3 (python.org).
2. Dê dois cliques em `testar.bat` (ou rode `python dev.py testar`).

Na primeira execução ele baixa sozinho um JDK 25 (Eclipse Temurin, ~140 MB, fica em `.jdk/`),
o Gradle e os arquivos do Minecraft. Isso leva alguns minutos. Depois, abre em segundos.

## Testando o mod no jogo

Crie um mundo no modo **Criativo** e:

- Abra o inventário (E) e procure a aba **Meu Mod**.
- Ou digite `/meumod kit` para receber a Varinha do Trovão, 16 Blocos Brilhantes e o Sandero Vermelho.
- `/meumod ola` responde no chat.
- Varinha do Trovão: segure e clique com o botão direito olhando para um bloco. Cai um raio lá.
- Bloco Brilhante: emite luz máxima e quebra com picareta.
- Receitas: varinha = cobre + graveto; bloco = ametista + pó de glowstone (4 unidades).

O console mostra `Meu Mod carregado!` e, ao abrir um mundo, `Mundo carregando (mixin do Meu
Mod funcionando)`. Logs ficam em `run/logs/latest.log`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `python dev.py testar` | abre o Minecraft com o mod (`testar.bat`) |
| `python dev.py servidor` | servidor local com o mod (aceite o EULA em `run/eula.txt`) |
| `python dev.py build` | gera `build/libs/meumod-1.0.0.jar` |
| `python dev.py instalar [instância]` | gera o jar e copia para uma instância do CajuCraft (`instalar-no-launcher.bat`) |
| `python dev.py fontes` | gera o código-fonte do Minecraft para consultar na IDE |
| `python dev.py limpar` | apaga `build/` |

O nome do jogador no teste fica em `gradle.properties` (`dev_username`).

## Onde mexer

| Arquivo | Conteúdo |
| --- | --- |
| `src/main/java/.../MeuMod.java` | ponto de entrada |
| `src/main/java/.../ModItems.java` | registro de itens |
| `src/main/java/.../ModBlocks.java` | registro de blocos |
| `src/main/java/.../item/VarinhaDoTrovaoItem.java` | comportamento da varinha |
| `src/main/java/.../ModCommands.java` | comando `/meumod` |
| `src/main/java/.../ModCreativeTab.java` | aba no criativo |
| `src/main/java/.../mixin/MinecraftServerMixin.java` | exemplo de mixin |
| `src/client/java/.../MeuModClient.java` | código só do cliente |
| `src/main/resources/assets/meumod/` | texturas, modelos e traduções |
| `src/main/resources/data/meumod/` | receitas e loot tables |

Para um item novo: registre em `ModItems`, crie `assets/meumod/items/<id>.json`,
`models/item/<id>.json`, a textura 16x16 em `textures/item/` e o nome em `lang/pt_br.json`.

## IDE

IntelliJ IDEA Community: *File > Open* nesta pasta. Ele importa o Gradle e cria a configuração
"Minecraft Client" para rodar e depurar com breakpoints. Em *Settings > Build Tools > Gradle*,
aponte o Gradle JVM para a pasta `.jdk/` criada pelo `dev.py`.

## Skins da turma

No menu principal e na tela **Criar novo mundo** aparece o botão **Skin: NOME**. Ele abre uma tela
com as skins CHINCHIN, UMUSHU, GARROTH, CHAPATDM, RACNELA e LESIONARDO e uma prévia 3D (arraste o boneco para
girar). A escolha fica salva em `run/config/meumod-skin.txt` e vale só na sua tela.

- As imagens ficam em `src/main/resources/assets/meumod/textures/entity/player/<nome>.png`
  (PNG 64x64 no padrão de skin do Minecraft; dá para editar no Blockbench ou num editor online).
- A lista, os nomes e o tipo de braço (`WIDE` = Steve, `SLIM` = Alex) ficam em
  `src/client/java/.../client/Skins.java`.

## Sandero Vermelho

Um carro dirigível em tamanho real (4 blocos), com a placa ATB-5016. Pegue o item **Sandero
Vermelho** na aba Meu Mod (ou no `/meumod kit`) e clique com o botão direito no chão: ele fica de
frente para onde você está olhando. Também dá para usar `/summon meumod:sandero`.

| Tecla | O que faz |
| --- | --- |
| botão direito no carro | entra (cabem 4: motorista na esquerda e mais 3) |
| W / S | acelera / freia e dá ré |
| A / D | vira (o volante pega mais conforme a velocidade) |
| espaço | freio de mão |
| shift | sai do carro |

Chega a 54 km/h, mostra o velocímetro em cima da barra de itens e sobe meio-fio e degraus de 1
bloco. Para guardar o carro, bata nele (no criativo some com um soco; no sobrevivência volta como
item). Em primeira pessoa os vidros somem para não atrapalhar a visão.

O modelo e a textura são gerados por `ferramentas/sandero.py`: o formato de cada peça e as cores
ficam lá (`python ferramentas/sandero.py` refaz o `SanderoModel.java` e a `sandero.png`; precisa do
Pillow). O comportamento do carro fica em `src/main/java/.../entity/SanderoEntity.java`.
