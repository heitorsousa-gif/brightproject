# LODO · Documento de Design

Survival horror em terceira pessoa, por fases. Teresina, Piauí, 2047.
Mecânicas e câmera na linha de *The Last of Us*; mundo e lore com a densidade de
*Project Zomboid*; visual low-poly soturno na linha de *Hurtworld*.

## 1. Premissa

Depois de anos de calor extremo, o inverno nordestino de 2031 não terminou: foram
14 meses de chuva. Em 2032 a barragem de Boa Esperança rompeu e o Parnaíba e o Poti
viraram um mar só sobre Teresina. Na umidade e no calor, um fungo que sobrevive à
temperatura do corpo humano (o *Hydromyces parnaibensis*, que o povo chama de
**Lodo**) se espalhou pelo ar e pela água e tomou a maior parte da população.

Quinze anos depois, a regra de quem sobrou é uma só: **a água é deles, o alto é nosso.**

## 2. Protagonista e elenco

| Personagem | Quem é | Papel |
|---|---|---|
| **Tião** (Sebastião Ferreira), 54 | Ex-oleiro e canoeiro do Poti Velho. Perdeu a filha na Cheia. Personalidade inspirada no Belchior e no Domingos Montagner. | Protagonista jogável. |
| **Jaci**, 15 | Nasceu durante a Cheia, criada pelos barqueiros. Nada sem medo, conhece os canais, usa baladeira e remo. | Companheira a partir da fase 2. |
| **Maria Clara**, 24 | Filha do Tião, dada como morta. Deixou a pichação no orelhão. Esconde marcas do fungo: tem uma imunidade estranha. | Motivação e virada da história. |
| **Pastor Crispim** | Líder dos Filhos da Cheia. Acredita ser a volta do Crispim da lenda do Cabeça de Cuia. | Antagonista. |
| **Major Lúcio Brandão** | Comandante do Comando de Reconstrução, no Palácio de Karnak. Controla água e remédio com mão de ferro. | Antagonista/ambíguo. |
| **Dra. Lúcia Veloso** | Micologista da UFPI que batizou o fungo. Paradeiro incerto. | Chave da possível cura. |
| **Seu Raimundo Barqueiro** | Comerciante do mercado flutuante sob a Ponte Estaiada. Toca o sino quando chega. | Comércio e informação. |
| **Dona Socorro** | Rezadeira e curandeira, conhece as plantas do sertão. | Cura e lore. |

Fichas aprovadas: `docs/concept/approved/`. Modelos 3D low-poly (Tião e Jaci): `docs/concept/models/`.

## 3. Infectados

| Estágio | Como é | Comportamento | Como lidar |
|---|---|---|---|
| **Febril** (1) | Ainda parece gente; febre, olhos com névoa, fungo no pescoço. | Enxerga e corre. Grita e chama outros. | Furtividade, abate silencioso, cano. |
| **Matraca** (3) | Cabeça aberta em placas de fungo, cega. Faz um estalo seco como matraca de procissão. | Caça pelo som. Agarrão mata sem faca. | Andar agachado, distrair com garrafa, faca improvisada. |
| **Afogado** | Inchado e pálido, fungo pendurado como alga, vive submerso. | Embosca quem nada; não sai da água funda. | Evitar nadar, atravessar por pranchas e lajes. |
| **Cabeça de Cuia** (chefe) | Gigante com a cabeça de fungo como uma cuia rachada. A lenda virou carne. | Encontro final no Encontro dos Rios. | Fase 6. |

**Clima como sistema:** chuva aumenta a umidade e deixa os infectados mais ativos e
numerosos. A seca deixa a exploração mais segura. À noite, os esporos brilham laranja
sobre a água.

## 4. Facções

- **Telhadeiros**: sobreviventes comuns que vivem nas lajes, com pranchas e cordas.
- **Barqueiros do Parnaíba**: comerciantes de canoa; neutros, vendem informação.
- **Comando de Reconstrução**: restos do exército no Karnak; ordem à força, racionamento.
- **Filhos da Cheia**: culto que vê a enchente como purificação e entrega gente ao rio.

## 5. O mundo

A cidade **não está toda submersa**. Quatro níveis de cheia, conforme o terreno e a
distância dos rios (detalhes em `docs/ART_DIRECTION.md`):

0. **Seco**: bairros altos da Zona Leste; lama rachada, marca d'água antiga.
1. **Raso**: água no tornozelo ou joelho; andar faz barulho.
2. **Médio**: água no primeiro andar; rota alta pelas varandas, rota molhada pela rua.
3. **Profundo**: Centro baixo e beira dos rios; ruas viram canais, só lajes e telhados.

Marcas de Teresina usadas com parcimônia: caixa d'água azul, orelhão, cadeira de
plástico, rede, platibanda colorida, carnaúba, mangueira, poste com fiação, aguapé.

## 6. Fases

| # | Fase | Lugar | Objetivo | Novidade de jogo |
|---|---|---|---|---|
| 1 | **A Laje** | Centro, Praça da Bandeira, Catedral | Seguir a luz na torre da Catedral; achar o orelhão pichado "TIÃO / TÔ VIVA / ENCONTRO DOS RIOS / M.C." | Movimento, travessia, coleta, criação, furtividade básica |
| 2 | **Canais do Frei Serafim** | Av. Frei Serafim | Encontrar Jaci e um barco | Nado, Afogados, companheira |
| 3 | **Ponte Estaiada** | Poti, mercado flutuante | Conseguir passagem com Seu Raimundo | Comércio, ninho de Matracas |
| 4 | **Karnak** | Palácio de Karnak | Entrar no Comando atrás de pistas da Dra. Lúcia | Inimigos humanos, chuva forte |
| 5 | **Poti Velho** | Olarias, casa do Tião | Voltar para casa; descobrir o que houve na Cheia | Memória, exploração sem combate |
| 6 | **Encontro dos Rios** | Ilhota do Cabeça de Cuia | Encontrar Maria Clara entre os Filhos da Cheia | Chefe, escolha final |

## 7. Mecânicas

### Já implementadas (Unreal, `unreal/LODO/Source`)
- **Câmera por cima do ombro** com mira (aproxima e reduz o campo de visão) e troca de ombro.
- **Correr, andar agachado** (passa por vãos baixos e levanta sozinho quando há espaço).
- **Travessia contextual, sem pulo livre**: Espaço só age quando aparece o prompt.
  - Subir e escalar bordas de 45 a 235 cm (da água, até 195 cm).
  - Pular por cima de obstáculos baixos e finos.
  - Descer bordas: até 1,2 m andando; acima disso, pendurar e soltar.
  - Saltar vãos apenas onde há **marca de giz**.
- **Água**: rasa deixa lento; funda vira nado lento e barulhento.
- **Coleta**: itens soltos com E, contêineres segurando E, bilhetes e orelhões para ler.
- **Inventário com limite por item e criação em tempo real** (o mundo não pausa).

### Próximas
- **Furtividade e ruído**: cada ação gera ruído com raio; Matracas caçam pelo som.
- **Modo escuta**: segurar uma tecla mostra silhuetas pelo som (custa tempo parado).
- **Abate silencioso** pelas costas; faca para Matracas e para escapar de agarrão.
- **Combate de recurso escasso**: cano (quebra), revólver .38, garrafa e molotov.
- **IA dos infectados**: patrulha, investigar som, perseguir, perder o rastro.
- **Bilhetes e orelhões** contando a história aos poucos.

### Criação
| Receita | Custo | Efeito |
|---|---|---|
| Kit médico | pano + cachaça | cura |
| Molotov | pano + cachaça | área de fogo (inútil na água) |
| Faca improvisada | lâmina + fita | abate silencioso de Matraca, escapa de agarrão |
| Cano reforçado | lâmina + fita | mais dano e durabilidade |

Kit médico e molotov disputam os mesmos materiais: cada escolha pesa.

## 8. Direção de arte

`docs/ART_DIRECTION.md`. Resumo: low-poly estilizado e soturno; a luz, a neblina e a
água escura dão o peso dramático; concept art realista serve de guia de composição e clima.

## 9. Tecnologia e pipeline

- **Jogo**: Unreal Engine 5.8, C++ (`unreal/LODO`). Mapas montados por scripts Python do editor.
- **Personagens e objetos**: Blender por script (`art/blender`), base humana MakeHuman (CC0),
  exportação FBX com textura pintada assada (pele, rugas, tecido, lama), cores de vértice de reserva
  e esqueleto no padrão do Manny. Expressão de repouso esculpida com as unidades de expressão do MakeHuman.
- **Arte conceitual**: roteiro de prompts para o ChatGPT em `docs/concept/PROMPTS_CHATGPT.md`.
- **Protótipo web** (`src/`, Three.js): pré-visualização de layout, luz e clima.
