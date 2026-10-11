# Fire Red Zumbi

Jogo inspirado em Pokémon Fire Red com zumbis, câmera isométrica e combate em tempo real, feito em Godot 4.

## Como rodar

1. Instale o [Godot 4.3](https://godotengine.org/download) ou mais novo.
2. Abra o Godot, clique em **Importar** e escolha o arquivo `project.godot` desta pasta.
3. Aperte F5.

Controles: setas para andar, Espaço ou J para atacar.

## Estrutura

- `scenes/main.tscn`: cena inicial.
- `scripts/main.gd`: monta o mapa, o jogador, os zumbis e o HUD.
- `scripts/iso.gd`: conversão entre grade e tela isométrica.
- `scripts/iso_ground.gd`: chão desenhado com losangos (placeholder).
- `scripts/player.gd` e `scripts/zombie.gd`: personagens.

A arte atual é toda desenhada por código, só para testar. Ela será trocada por tiles e sprites originais.
