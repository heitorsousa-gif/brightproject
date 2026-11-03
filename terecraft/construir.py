#!/usr/bin/env python3
"""Gera o mapa TereCraft: a R. Almir Fonseca (Teresina) a partir do nº 2040.

Escala: 1 bloco = 1 metro. Mundo plano, chão de grama em y = -61.
A rua corre no eixo Z (norte = -Z). O nº 2040 fica do lado leste (+X), de frente para a rua.

Uso (com um servidor do mod rodando e RCON ligado):
    python construir.py            # constrói tudo via RCON
    python construir.py --listar   # só mostra quantos comandos seriam enviados

Para expandir o bairro, acrescente lotes nas listas LADO_LESTE / LADO_OESTE.
"""

import random
import socket
import struct
import sys
import time

Y0 = -61                  # bloco do chão (grama)
RUA_X = 4                 # asfalto de x=-4 a x=4
CALCADA = (5, 7)          # calçada de x=5 a x=7 (e o espelho no outro lado)
LOTE_X0 = 8               # frente dos lotes
PROF = 26                 # profundidade dos lotes
Z_INI, Z_FIM = -44, 44    # trecho do quarteirão
TRANSVERSAIS = ((-53, -45), (45, 53))   # ruas transversais (asfalto)

# ----------------------------------------------------------------------------
# Construtor de comandos
# ----------------------------------------------------------------------------


class Obra:
    def __init__(self):
        self.cmds = []

    def fill(self, x1, y1, z1, x2, y2, z2, bloco, modo=""):
        x1, x2 = sorted((x1, x2)); y1, y2 = sorted((y1, y2)); z1, z2 = sorted((z1, z2))
        # /fill aceita até 32768 blocos por comando: divide se precisar
        vol = (x2 - x1 + 1) * (y2 - y1 + 1) * (z2 - z1 + 1)
        if vol > 32000:
            meio = (x1 + x2) // 2 if x2 > x1 else None
            if meio is not None:
                self.fill(x1, y1, z1, meio, y2, z2, bloco, modo)
                self.fill(meio + 1, y1, z1, x2, y2, z2, bloco, modo)
                return
            meio = (z1 + z2) // 2
            self.fill(x1, y1, z1, x2, y2, meio, bloco, modo)
            self.fill(x1, y1, meio + 1, x2, y2, z2, bloco, modo)
            return
        self.cmds.append(f"fill {x1} {y1} {z1} {x2} {y2} {z2} {bloco} {modo}".strip())

    def set(self, x, y, z, bloco):
        self.cmds.append(f"setblock {x} {y} {z} {bloco}")


# ----------------------------------------------------------------------------
# Lote em coordenadas locais: u = distância da rua para dentro, v = ao longo da rua
# ----------------------------------------------------------------------------

DIRECOES = {
    "leste": {"rua": "west", "fundo": "east", "mais": "south", "menos": "north"},
    "oeste": {"rua": "east", "fundo": "west", "mais": "south", "menos": "north"},
}


class Lote:
    def __init__(self, obra, lado, z0, largura):
        self.o, self.lado, self.z0, self.w = obra, lado, z0, largura
        self.dir = DIRECOES[lado]

    def xz(self, u, v):
        x = LOTE_X0 + u if self.lado == "leste" else -LOTE_X0 - u
        return x, self.z0 + v

    def set(self, u, y, v, bloco):
        x, z = self.xz(u, v)
        self.o.set(x, Y0 + y, z, self.estado(bloco))

    def fill(self, u1, y1, v1, u2, y2, v2, bloco, modo=""):
        x1, z1 = self.xz(u1, v1)
        x2, z2 = self.xz(u2, v2)
        self.o.fill(x1, Y0 + y1, z1, x2, Y0 + y2, z2, self.estado(bloco), modo)

    def estado(self, bloco):
        # troca direções locais {rua}/{fundo}/{mais}/{menos} pelas reais
        for k, v in self.dir.items():
            bloco = bloco.replace("{" + k + "}", v)
        return bloco


# ----------------------------------------------------------------------------
# Peças reutilizáveis
# ----------------------------------------------------------------------------

def folhas(tipo="oak"):
    return f"{tipo}_leaves[persistent=true]"


def arvore(o, x, y, z, altura=4, raio=2, tronco="oak_log", folha="oak", rnd=None):
    """Árvore de copa arredondada (folhas persistentes para não sumirem)."""
    rnd = rnd or random.Random(x * 31 + z)
    topo = y + altura
    for dy in range(-1, raio + 1):
        r = raio if dy <= 0 else raio - dy + 1
        for dx in range(-r, r + 1):
            for dz in range(-r, r + 1):
                if dx * dx + dz * dz <= r * r + 1 and rnd.random() > 0.12:
                    o.set(x + dx, topo + dy, z + dz, folhas(folha))
    o.fill(x, y, z, x, topo, z, tronco)


def carro(o, x, z, cor, comprido=4, eixo="z"):
    """Carro simples estacionado: carroceria, vidros e rodas."""
    y = Y0 + 1
    if eixo == "z":
        o.fill(x, y, z, x + 1, y, z + comprido - 1, f"{cor}_concrete")
        o.fill(x, y + 1, z + 1, x + 1, y + 1, z + comprido - 2, "black_stained_glass")
        o.fill(x, y + 1, z, x + 1, y + 1, z, f"{cor}_concrete")
        o.fill(x, y + 1, z + comprido - 1, x + 1, y + 1, z + comprido - 1, f"{cor}_concrete")
        o.set(x, y, z, "black_concrete"); o.set(x + 1, y, z, "black_concrete")
        o.set(x, y, z + comprido - 1, "black_concrete"); o.set(x + 1, y, z + comprido - 1, "black_concrete")


def poste(o, x, z, altura=9):
    o.fill(x, Y0 + 1, z, x, Y0 + altura, z, "andesite_wall")
    o.set(x, Y0 + altura + 1, z, "lightning_rod")


def fiacao(o, x, z1, z2, y):
    """Fios elétricos entre postes (correntes esticadas)."""
    o.fill(x, y, z1, x, y, z2, "iron_chain[axis=z]")


def lixeira(o, x, z):
    o.set(x, Y0 + 1, z, "iron_bars")
    o.set(x, Y0 + 2, z, "cauldron")


# ----------------------------------------------------------------------------
# Rua, calçadas e transversais
# ----------------------------------------------------------------------------

def rua(o):
    rnd = random.Random(2040)
    zi, zf = TRANSVERSAIS[0][0] - 3, TRANSVERSAIS[1][1] + 3
    # asfalto com desgaste e poças
    o.fill(-RUA_X, Y0, zi, RUA_X, Y0, zf, "gray_concrete")
    for _ in range(140):
        x, z = rnd.randint(-RUA_X, RUA_X), rnd.randint(zi, zf)
        o.set(x, Y0, z, rnd.choice(["gray_concrete_powder", "tuff", "andesite"]))
    for _ in range(10):
        x, z = rnd.randint(-RUA_X + 1, RUA_X - 1), rnd.randint(zi, zf)
        o.fill(x, Y0, z, x + 1, Y0, z + rnd.randint(0, 2), "black_concrete")
    # faixa amarela tracejada no meio
    for z in range(zi, zf + 1):
        if z % 6 < 3 and not any(a <= z <= b for a, b in TRANSVERSAIS):
            o.set(0, Y0, z, "yellow_concrete")
    # transversais
    for a, b in TRANSVERSAIS:
        o.fill(-60, Y0, a, 60, Y0, b, "gray_concrete")
        for x in range(-60, 61):
            if x % 6 < 3 and abs(x) > RUA_X + 3:
                o.set(x, Y0, (a + b) // 2, "yellow_concrete")
    # calçadas (meia altura acima do asfalto) com meio-fio
    for lado in (1, -1):
        c0, c1 = CALCADA
        for (a, b) in ((zi, TRANSVERSAIS[0][0] - 1), (TRANSVERSAIS[0][1] + 1, TRANSVERSAIS[1][0] - 1),
                       (TRANSVERSAIS[1][1] + 1, zf)):
            o.fill(lado * c0, Y0 + 1, a, lado * c1, Y0 + 1, b, "smooth_stone_slab[type=bottom]")
            o.fill(lado * c0, Y0 + 1, a, lado * c0, Y0 + 1, b, "stone_slab[type=bottom]")
        # calçada rachada com tufos de grama perto do meio-fio
        for _ in range(60):
            z = rnd.randint(Z_INI, Z_FIM)
            x = lado * rnd.randint(c0 + 1, c1)
            o.set(x, Y0 + 1, z, rnd.choice(["andesite_slab[type=bottom]", "air"]))
            if rnd.random() < 0.5:
                o.set(x, Y0 + 1, z, "short_grass")
    # calçadas das transversais
    for a, b in TRANSVERSAIS:
        o.fill(-60, Y0 + 1, a - 3, 60, Y0 + 1, a - 1, "smooth_stone_slab[type=bottom]")
        o.fill(-60, Y0 + 1, b + 1, 60, Y0 + 1, b + 3, "smooth_stone_slab[type=bottom]")
        o.fill(-RUA_X, Y0 + 1, a - 3, RUA_X, Y0 + 1, a - 1, "air")
        o.fill(-RUA_X, Y0 + 1, b + 1, RUA_X, Y0 + 1, b + 3, "air")
    # postes com fiação dos dois lados
    for lado in (1, -1):
        x = lado * (CALCADA[0] + 1)
        zs = list(range(Z_INI + 2, Z_FIM, 30))
        for z in zs:
            poste(o, x, z)
        for z1, z2 in zip(zs, zs[1:]):
            fiacao(o, x, z1 + 1, z2 - 1, Y0 + 8)
            fiacao(o, x, z1 + 1, z2 - 1, Y0 + 9)


# ----------------------------------------------------------------------------
# Casa genérica (térrea, telhado de cerâmica em 4 águas, interior mobiliado)
# ----------------------------------------------------------------------------

def telhado(l, u0, u1, v0, v1, y, telha="brick"):
    """Telhado de 4 águas de pouca inclinação (meio bloco por anel), com beiral de 1 bloco."""
    u0, u1, v0, v1 = u0 - 1, u1 + 1, v0 - 1, v1 + 1
    anel = 0
    while u0 <= u1 and v0 <= v1:
        yy = y + anel // 2
        if u1 - u0 <= 1 or v1 - v0 <= 1:
            tipo = "bottom" if anel % 2 == 0 else "top"
            l.fill(u0, yy, v0, u1, yy, v1, f"{telha}_slab[type={tipo}]")
            break
        if anel % 2 == 0:
            l.fill(u0, yy, v0, u1, yy, v0, f"{telha}_stairs[facing={{mais}}]")
            l.fill(u0, yy, v1, u1, yy, v1, f"{telha}_stairs[facing={{menos}}]")
            l.fill(u0, yy, v0 + 1, u0, yy, v1 - 1, f"{telha}_stairs[facing={{fundo}}]")
            l.fill(u1, yy, v0 + 1, u1, yy, v1 - 1, f"{telha}_stairs[facing={{rua}}]")
        else:
            l.fill(u0, yy, v0, u1, yy, v0, f"{telha}_slab[type=top]")
            l.fill(u0, yy, v1, u1, yy, v1, f"{telha}_slab[type=top]")
            l.fill(u0, yy, v0 + 1, u0, yy, v1 - 1, f"{telha}_slab[type=top]")
            l.fill(u1, yy, v0 + 1, u1, yy, v1 - 1, f"{telha}_slab[type=top]")
        u0, u1, v0, v1 = u0 + 1, u1 - 1, v0 + 1, v1 - 1
        anel += 1
    return anel


def porta(l, u, v, madeira="oak", abre="{rua}"):
    l.set(u, 1, v, f"{madeira}_door[half=lower,facing={abre},hinge=left]")
    l.set(u, 2, v, f"{madeira}_door[half=upper,facing={abre},hinge=left]")


def casa(l, u0, u1, v0, v1, parede, piso="polished_diorite", telha="brick", rnd=None,
         janela="glass_pane", porta_v=None, andares=1):
    """Casa térrea (ou com 1 andar extra) com cômodos e móveis simples."""
    rnd = rnd or random.Random(l.z0)
    h = 3 * andares
    l.fill(u0, 0, v0, u1, 0, v1, piso)                     # piso
    l.fill(u0, 1, v0, u1, h, v1, parede)                   # paredes (caixa)
    l.fill(u0 + 1, 1, v0 + 1, u1 - 1, h, v1 - 1, "air")    # esvazia o interior
    if andares == 2:
        l.fill(u0 + 1, 3, v0 + 1, u1 - 1, 3, v1 - 1, "white_concrete")   # laje
        l.fill(u0 + 1, 3, v0 + 1, u0 + 2, 3, v0 + 2, "air")              # vão da escada
        for i in range(2):
            l.set(u0 + 1 + i, 1 + i, v0 + 1, "oak_stairs[facing={fundo}]")
    l.fill(u0 + 1, h + 1, v0 + 1, u1 - 1, h + 1, v1 - 1, "white_concrete")   # forro/laje
    l.fill(u0, h + 1, v0, u1, h + 1, v1, parede)
    l.fill(u0 + 1, h + 1, v0 + 1, u1 - 1, h + 1, v1 - 1, "smooth_quartz")
    telhado(l, u0, u1, v0, v1, h + 2, telha)

    meio_u = (u0 + u1) // 2
    # divisória: frente (sala + cozinha) / fundo (quartos + banheiro)
    l.fill(meio_u, 1, v0 + 1, meio_u, 3, v1 - 1, parede)
    pv = (v0 + v1) // 2
    porta(l, meio_u, pv, "oak", "{fundo}")
    # quartos separados por uma parede no meio do fundo
    if v1 - v0 >= 8:
        l.fill(meio_u + 1, 1, pv + 1, u1 - 1, 3, pv + 1, parede)
        l.set(meio_u + 1, 1, pv + 1, "air"); l.set(meio_u + 1, 2, pv + 1, "air")

    # porta da frente e janelas
    pv_porta = porta_v if porta_v is not None else v0 + 2
    porta(l, u0, pv_porta, rnd.choice(["oak", "spruce", "dark_oak"]), "{rua}")
    for v in range(v0 + 2, v1 - 1, 3):
        if abs(v - pv_porta) > 1:
            l.fill(u0, 2, v, u0, 2, v + 1, janela)
    for u in range(u0 + 2, u1 - 1, 4):
        l.set(u, 2, v0, janela); l.set(u, 2, v1, janela)
    for v in range(v0 + 2, v1 - 1, 3):
        l.set(u1, 2, v, janela)
    if andares == 2:
        for v in range(v0 + 2, v1 - 1, 3):
            l.fill(u0, 5, v, u0, 5, v + 1, janela)

    # móveis: sala (sofá e TV), cozinha (fogão, pia, geladeira, mesa)
    l.fill(u0 + 1, 1, v1 - 3, u0 + 1, 1, v1 - 1, "red_wool")                       # tapete/sofá
    l.fill(u0 + 2, 1, v1 - 3, u0 + 2, 1, v1 - 1, "oak_stairs[facing={fundo}]")
    l.set(meio_u - 1, 2, v1 - 2, "black_concrete")                                 # TV
    l.set(meio_u - 1, 1, v1 - 2, "dark_oak_slab[type=bottom]")
    l.set(meio_u - 1, 1, v0 + 1, "furnace[facing={mais}]")                         # fogão
    l.set(meio_u - 2, 1, v0 + 1, "cauldron")                                       # pia
    l.set(meio_u - 3, 1, v0 + 1, "iron_block"); l.set(meio_u - 3, 2, v0 + 1, "iron_block")   # geladeira
    l.set(u0 + 3, 1, v0 + 3, "oak_fence"); l.set(u0 + 3, 2, v0 + 3, "oak_pressure_plate")    # mesa
    l.set(u0 + 3, 1, v0 + 2, "oak_stairs[facing={mais}]")
    # quartos: cama, guarda-roupa; banheiro no canto
    cama_cor = rnd.choice(["red", "blue", "light_blue", "lime", "pink", "yellow"])
    l.set(u1 - 2, 1, v1 - 1, f"{cama_cor}_bed[part=foot,facing={{fundo}}]")
    l.set(u1 - 1, 1, v1 - 1, f"{cama_cor}_bed[part=head,facing={{fundo}}]")
    l.fill(meio_u + 1, 1, v1 - 1, meio_u + 1, 2, v1 - 1, "spruce_planks")         # guarda-roupa
    if v1 - v0 >= 8:
        cor2 = rnd.choice(["white", "orange", "purple", "green"])
        l.set(u1 - 2, 1, v0 + 1, f"{cor2}_bed[part=foot,facing={{fundo}}]")
        l.set(u1 - 1, 1, v0 + 1, f"{cor2}_bed[part=head,facing={{fundo}}]")
        l.set(meio_u + 1, 1, v0 + 1, "chest[facing={fundo}]")
    l.set(u1 - 1, 1, pv, "quartz_stairs[facing={rua}]")                           # vaso
    # luz
    l.set(meio_u - 2, 3, (v0 + v1) // 2, "lantern[hanging=true]")
    l.set(meio_u + 2, 3, (v0 + v1) // 2, "lantern[hanging=true]")


# ----------------------------------------------------------------------------
# Muros e portões
# ----------------------------------------------------------------------------

def muro(l, bloco, altura=3, rnd=None, manchas=None, divisa="smooth_sandstone"):
    """Muro da frente (no material da casa) e divisas/fundo em reboco."""
    w = l.w
    l.fill(0, 1, 0, PROF - 1, altura, 0, divisa)          # lateral (divisa)
    l.fill(PROF - 1, 1, 0, PROF - 1, altura, w - 1, divisa)  # fundo
    l.fill(0, 1, 0, 0, altura, w - 1, bloco)              # frente
    if manchas and rnd:
        for _ in range(w):
            l.set(0, rnd.randint(1, altura), rnd.randint(0, w - 1), rnd.choice(manchas))


def portao(l, v0, largura, altura, bloco, desenho=None):
    l.fill(0, 1, v0, 0, altura, v0 + largura - 1, bloco)
    if desenho:
        for (dv, dy, b) in desenho:
            l.set(0, dy, v0 + dv, b)


def quintal(l, u0, u1, piso, rnd=None, falhas=None):
    l.fill(1, 0, 1, u1, 0, l.w - 1, piso)
    if rnd and falhas:
        for _ in range(l.w * 2):
            l.set(rnd.randint(1, u1), 0, rnd.randint(1, l.w - 1), rnd.choice(falhas))


def placa(l, u, y, v, texto, madeira="dark_oak"):
    l.set(u, y, v, f'{madeira}_wall_sign[facing={{rua}}]{{front_text:{{messages:["{texto}","","",""]}}}}')


# ----------------------------------------------------------------------------
# Casas reais (pelo Street View) e genéricas
# ----------------------------------------------------------------------------

def casa_2040(l):
    """Nº 2040: muro bege manchado, portão verde-escuro com desenho em X, cerca viva alta."""
    rnd = random.Random(2040)
    quintal(l, 1, PROF - 2, "smooth_stone", rnd, ["andesite", "cobblestone", "gravel"])
    l.fill(1, 0, l.w - 5, 6, 0, l.w - 2, "grass_block")                  # canteiro
    muro(l, "smooth_sandstone", 3, rnd, ["sandstone", "sandstone", "smooth_sandstone"])
    for v in range(5, l.w):                                              # sujeira na base do muro
        if rnd.random() < 0.45:
            l.set(0, 1, v, "light_gray_terracotta")
    # portão verde-escuro de chapa (4 x 3) com desenho em X
    v0 = 1
    desenho = []
    for i in range(4):
        desenho.append((i, 1 + i % 3, "lime_terracotta"))
        desenho.append((3 - i, 1 + i % 3, "lime_terracotta"))
    portao(l, v0, 4, 3, "green_terracotta", desenho)
    l.fill(0, 1, v0 + 4, 0, 3, v0 + 4, "cut_sandstone")                  # pilar
    placa(l, -1, 3, v0 + 6, "2040")
    l.set(-1, 2, v0 + 7, "iron_trapdoor[facing={rua},open=true,half=top]")  # caixa de luz
    # cerca viva grande atrás do muro e árvore no canto
    for u in range(1, 8):
        for v in range(5, l.w - 1):
            for y in range(1, 7):
                d = ((u - 4) / 3.6) ** 2 + ((v - (l.w + 3) / 2) / ((l.w - 5) / 2 + 0.4)) ** 2 + ((y - 3.5) / 3.4) ** 2
                if d <= 1 and rnd.random() > 0.05:
                    l.set(u, y, v, folhas("oak"))
    l.fill(4, 1, (l.w + 3) // 2, 4, 3, (l.w + 3) // 2, "oak_log")
    casa(l, 9, PROF - 3, 1, l.w - 2, "white_terracotta", "smooth_sandstone", rnd=rnd, porta_v=3)


def casa_branca_velha(l):
    """Vizinha ao norte: muro branco descascado, portão de garagem cinza, árvore grande na calçada."""
    rnd = random.Random(2039)
    quintal(l, 1, PROF - 2, "andesite", rnd, ["gravel", "coarse_dirt"])
    muro(l, "white_concrete", 3, rnd, ["calcite", "diorite", "white_terracotta", "light_gray_concrete"])
    portao(l, 1, 3, 3, "light_gray_concrete")
    l.set(-1, 1, 6, "iron_trapdoor[facing={rua},open=true,half=top]")
    casa(l, 6, PROF - 4, 1, l.w - 2, "white_concrete", rnd=rnd, porta_v=4)


def casa_portao_cinza(l):
    """Vizinha ao sul: portão duplo de chapa cinza-azulado, pilar de tijolinho bege, sobrado branco atrás."""
    rnd = random.Random(2050)
    quintal(l, 1, PROF - 2, "stone", rnd, ["andesite", "cobblestone"])
    muro(l, "cut_sandstone", 3)
    portao(l, 1, 5, 3, "cyan_terracotta", [(2, y, "gray_terracotta") for y in (1, 2, 3)])
    l.fill(0, 4, 1, 0, 4, 5, "cut_sandstone")                            # verga do portão
    l.set(-1, 2, 8, "iron_trapdoor[facing={rua},open=true,half=top]")
    # parte da frente térrea e sobrado branco no fundo
    casa(l, 5, 12, 1, l.w - 2, "smooth_sandstone", rnd=rnd, porta_v=6)
    casa(l, 13, PROF - 3, 1, l.w - 2, "white_concrete", rnd=rnd, porta_v=3, andares=2)
    l.set(12, 5, l.w - 3, "light_gray_concrete")                         # ar-condicionado
    l.set(12, 5, l.w - 4, "light_gray_concrete")


def casa_pastilha(l):
    """Casa de pastilha bege junto à calçada, portinha cinza e caixas de correio."""
    rnd = random.Random(2060)
    quintal(l, 1, PROF - 2, "grass_block")
    casa(l, 0, 13, 0, l.w - 1, "cut_sandstone", rnd=rnd, porta_v=l.w - 3)
    l.fill(0, 1, l.w - 2, 0, 3, l.w - 2, "iron_block")                   # portão de chapa
    l.set(0, 1, l.w - 3, "iron_door[half=lower,facing={rua},hinge=right]")
    l.set(0, 2, l.w - 3, "iron_door[half=upper,facing={rua},hinge=right]")
    l.fill(-1, 1, 3, -1, 1, 4, "barrel[facing={rua}]")                    # caixas de correio
    l.fill(14, 1, 0, PROF - 1, 3, 0, "cut_sandstone")
    l.fill(PROF - 1, 1, 0, PROF - 1, 3, l.w - 1, "cut_sandstone")
    x, z = l.xz(20, l.w // 2)
    arvore(l.o, x, Y0 + 1, z, 3, 2, rnd=rnd)


def casa_tijolinho(l):
    """Tijolinho embaixo, parede branca em cima, dois portões brancos de garagem."""
    rnd = random.Random(2070)
    quintal(l, 1, PROF - 2, "smooth_stone")
    muro(l, "bricks", 2)
    l.fill(0, 3, 0, 0, 4, l.w - 1, "white_concrete")
    portao(l, 1, 3, 3, "white_concrete", [(i, 2, "smooth_quartz") for i in range(3)])
    portao(l, 6, 3, 3, "white_concrete", [(i, 2, "smooth_quartz") for i in range(3)])
    casa(l, 7, PROF - 3, 1, l.w - 2, "white_concrete", rnd=rnd, porta_v=4)


def casa_2045(l):
    """Nº 2045 (em frente): piso de placas, muro bege, portão de garagem branco, telhado de cerâmica."""
    rnd = random.Random(2045)
    quintal(l, 1, PROF - 2, "smooth_stone")
    for u in range(1, 6):
        for v in range(1, l.w - 1):
            if u % 3 == 0 or v % 3 == 0:
                l.set(u, 0, v, "andesite")                              # rejunte das placas
    l.fill(-3, 0, 0, -1, 0, l.w - 1, "smooth_stone")                    # calçada em placas
    muro(l, "smooth_sandstone", 3)
    portao(l, 4, 4, 3, "white_concrete", [(i, y, "smooth_quartz") for i in range(4) for y in (1, 3)])
    l.fill(0, 4, 3, 0, 4, 8, "white_concrete")                          # marquise
    placa(l, -1, 2, 2, "2045")
    casa(l, 7, PROF - 3, 1, l.w - 2, "white_concrete", rnd=rnd, porta_v=5)


def casa_amarela(l, seed):
    """Muro amarelo texturizado (como as casas vizinhas do 2045) e portão marrom."""
    rnd = random.Random(seed)
    quintal(l, 1, PROF - 2, "smooth_stone", rnd, ["andesite"])
    muro(l, "honeycomb_block", 3)
    portao(l, 2, 3, 3, "dark_oak_planks")
    casa(l, 6, PROF - 3, 1, l.w - 2, rnd.choice(["white_concrete", "smooth_sandstone"]), rnd=rnd)


def obra_esquina(l):
    """Prédio de 3 andares em construção na esquina (pilares de concreto e tijolo baiano)."""
    rnd = random.Random(1999)
    quintal(l, 1, PROF - 2, "dirt", rnd, ["coarse_dirt", "gravel"])
    for andar in range(3):
        y = andar * 4
        l.fill(2, y, 1, PROF - 3, y, l.w - 2, "smooth_stone")                    # laje
        for u in range(2, PROF - 2, 5):
            for v in (1, l.w - 2):
                l.fill(u, y + 1, v, u, y + 3, v, "light_gray_concrete")          # pilares
        for u in range(2, PROF - 2):
            for v in (1, l.w - 2):
                if rnd.random() < 0.7 - andar * 0.2:
                    l.fill(u, y + 1, v, u, y + 3, v, "bricks")                   # tijolo
    l.fill(2, 12, 1, PROF - 3, 12, l.w - 2, "smooth_stone")
    for v in range(2, l.w - 2, 4):
        l.fill(1, 1, v, 1, 8, v, "scaffolding")
    l.fill(1, 1, l.w - 4, 2, 1, l.w - 3, "bricks")                              # pilha de tijolos
    portao(l, 0, l.w, 2, "oak_fence")


def casa_generica(l, seed):
    rnd = random.Random(seed)
    parede = rnd.choice(["smooth_sandstone", "white_concrete", "white_terracotta", "light_gray_concrete",
                         "pink_terracotta", "yellow_terracotta"])
    muro_b = rnd.choice(["smooth_sandstone", "white_concrete", "cut_sandstone", "light_gray_concrete",
                         "honeycomb_block", "bricks"])
    portao_b = rnd.choice(["iron_bars", "light_gray_concrete", "dark_oak_planks", "green_terracotta",
                           "cyan_terracotta", "white_concrete"])
    quintal(l, 1, PROF - 2, rnd.choice(["smooth_stone", "andesite", "stone_bricks"]), rnd, ["gravel", "andesite"])
    muro(l, muro_b, 3)
    gv = rnd.randint(1, max(1, l.w - 5))
    portao(l, gv, 3, 3, portao_b)
    casa(l, rnd.randint(5, 8), PROF - 3, 1, l.w - 2, parede, rnd=rnd, telha="brick")
    if rnd.random() < 0.6:
        x, z = l.xz(PROF - 2 - 2, l.w // 2)
        arvore(l.o, x, Y0 + 1, z, 3, 2, folha=rnd.choice(["oak", "jungle"]), rnd=rnd)


# Lotes do norte para o sul: (largura, construtor)
LADO_LESTE = [
    (11, lambda l: casa_generica(l, 11)),
    (11, lambda l: casa_generica(l, 12)),
    (11, casa_branca_velha),
    (12, casa_2040),
    (12, casa_portao_cinza),
    (11, casa_pastilha),
    (11, casa_tijolinho),
    (10, lambda l: casa_generica(l, 18)),
]
LADO_OESTE = [
    (14, obra_esquina),
    (11, lambda l: casa_amarela(l, 31)),
    (11, lambda l: casa_amarela(l, 32)),
    (12, casa_2045),
    (11, lambda l: casa_generica(l, 35)),
    (11, lambda l: casa_generica(l, 36)),
    (10, lambda l: casa_generica(l, 37)),
    (9, lambda l: casa_generica(l, 38)),
]


def bairro():
    o = Obra()
    # limpa a área e refaz o chão de grama
    o.fill(-70, Y0 + 1, -70, 70, Y0 + 16, 70, "air")
    o.fill(-70, Y0, -70, 70, Y0, 70, "grass_block")
    rua(o)
    for lado, lotes in (("leste", LADO_LESTE), ("oeste", LADO_OESTE)):
        z = Z_INI
        for largura, construtor in lotes:
            construtor(Lote(o, lado, z, largura))
            z += largura
    # árvores e carros na rua, como nas fotos
    rnd = random.Random(7)
    arvore(o, 6, Y0 + 1, -15, 5, 3, rnd=rnd)          # árvore grande em frente à casa branca
    arvore(o, -6, Y0 + 1, -6, 4, 2, folha="jungle", rnd=rnd)   # em frente ao 2045
    arvore(o, -6, Y0 + 1, 2, 4, 2, rnd=rnd)
    arvore(o, 6, Y0 + 1, 20, 4, 2, rnd=rnd)
    lixeira(o, 6, -8)
    lixeira(o, 6, 9)
    carro(o, -3, -4, "light_gray")                     # carros estacionados
    carro(o, -3, 4, "black")
    carro(o, 2, 14, "black")
    carro(o, -3, 22, "white")
    carro(o, 2, -30, "gray")
    return o


# ----------------------------------------------------------------------------
# Envio via RCON
# ----------------------------------------------------------------------------

class Rcon:
    def __init__(self, porta=25575, senha="teste"):
        for _ in range(60):
            try:
                self.s = socket.create_connection(("127.0.0.1", porta))
                break
            except OSError:
                time.sleep(3)
        self._env(3, senha)

    def _ler(self, n):
        d = b""
        while len(d) < n:
            c = self.s.recv(n - len(d))
            if not c:
                raise IOError("conexão fechada")
            d += c
        return d

    def _env(self, tipo, texto):
        b = struct.pack("<ii", 1, tipo) + texto.encode() + b"\x00\x00"
        self.s.sendall(struct.pack("<i", len(b)) + b)
        n = struct.unpack("<i", self._ler(4))[0]
        return self._ler(n)[8:-2].decode(errors="replace")

    def cmd(self, texto):
        return self._env(2, texto)


def main():
    o = bairro()
    print(f"{len(o.cmds)} comandos")
    if "--listar" in sys.argv:
        return
    r = Rcon()
    r.cmd("forceload add -80 -80 79 79")
    erros = 0
    for i, c in enumerate(o.cmds):
        resp = r.cmd(c)
        if any(p in resp for p in ("Unknown", "Incorrect", "Invalid", "Expected", "not loaded", "Malformed")):
            erros += 1
            if erros <= 15:
                print("ERRO:", c, "->", resp)
        if i % 2000 == 0:
            print(f"  {i}/{len(o.cmds)}")
    for c in ("gamerule respawn_radius 0", "gamerule advance_time false", "gamerule advance_weather false", "gamerule spawn_mobs false",
              "time set 6000", "weather clear", "setworldspawn 2 -60 -6", "kill @e[type=!player]",
              "save-all flush"):
        print(c, "->", r.cmd(c))
    print("erros:", erros)


if __name__ == "__main__":
    main()
