# TereCraft

Réplica, em mundo plano, da R. Almir Fonseca (Teresina) a partir do nº 2040, na escala de
1 bloco = 1 metro. O mapa vai dentro do mod: na primeira vez que o menu abre, ele aparece na
lista de mundos como **TereCraft** (modo criativo, comandos liberados, nascendo na rua em frente
ao 2040). Quando sai uma versão nova, a anterior fica guardada como "TereCraft (antigo ...)".

## O que tem nesta versão

- O quarteirão da Almir Fonseca entre as duas transversais (~90 m), com asfalto, faixa amarela,
  calçadas, meio-fio, postes com fiação, árvores, lixeiras de calçada e carros estacionados.
- Lado leste, do norte para o sul: duas casas genéricas, a casa de muro branco descascado, o
  **nº 2040** (muro bege, portão verde-escuro, cerca viva), a casa do portão de chapa cinza-azulado
  com sobrado branco, a casa de pastilha bege, a de tijolinho e mais uma genérica.
- Lado oeste: o prédio em obra na esquina, as duas casas de muro amarelo texturizado, o
  **nº 2045** (portão de garagem branco) e quatro casas genéricas.
- Todas as casas têm interior com sala, cozinha, quartos, banheiro e móveis simples.

As casas reais foram feitas a partir das fotos do Street View; o traçado das ruas veio do
OpenStreetMap. O OSM não tem os lotes dessa região, então as larguras são estimadas (10 a 14 m).

## Como expandir

1. Edite `construir.py`: acrescente lotes em `LADO_LESTE` / `LADO_OESTE` (largura e função que
   constrói a casa) ou crie funções novas a partir de `casa_generica`.
2. Suba um servidor do mod com RCON (senha `teste`, porta 25575) e um mundo plano chamado
   `TereCraft`, e rode `python construir.py`.
3. Pare o servidor e rode `python exportar.py <pasta do mundo>` (precisa de `pip install nbtlib`).
   Isso atualiza `meu-mod/src/client/resources/terecraft/TereCraft.zip`.
