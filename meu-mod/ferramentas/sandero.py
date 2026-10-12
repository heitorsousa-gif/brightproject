#!/usr/bin/env python3
"""Gera o modelo 3D e a textura do Sandero vermelho.

    python ferramentas/sandero.py

Escreve:
  src/client/java/br/com/brightbee/meumod/client/carro/SanderoModel.java
  src/main/resources/assets/meumod/textures/entity/sandero.png

O carro é montado com caixas, como todo modelo do Minecraft. A textura é pintada pela posição
3D de cada pixel (farol fica na frente, lanterna atrás, vidro nas laterais...), então dá para
mexer no formato das peças sem refazer a pintura à mão. Precisa do Pillow (pip install pillow).

Unidade: 1/32 de bloco (o renderizador reduz pela metade). Frente do carro em -Z, chão em y=48,
lado esquerdo do carro (motorista) em +X.
"""

import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
JAVA = RAIZ / "src/client/java/br/com/brightbee/meumod/client/carro/SanderoModel.java"
PNG = RAIZ / "src/main/resources/assets/meumod/textures/entity/sandero.png"

# ---------------------------------------------------------------- cores (paleta da referência)
VERMELHO = ["#c71b20", "#cc1f24", "#bf171c", "#d2242a", "#c41a1f", "#b51418"]
VERMELHO_LUZ = ["#d9292f", "#de3036", "#d2242a", "#e2363b"]
VERMELHO_SOMBRA = ["#a91318", "#9e1015", "#b01519"]
VINCO = "#7c0b0f"
PRETO = ["#1d1d1f", "#222225", "#19191b", "#26262a"]
PRETO_FOSCO = ["#141416", "#18181a", "#111113"]
VIDRO = ["#26303a", "#2a343f", "#232b34", "#2d3844"]
VIDRO_REFLEXO = ["#7f95a8", "#9fb3c4", "#c3d1dc"]
FAROL = ["#eef2f4", "#dde4e8", "#cfd7dd", "#f8fafb", "#bfc9d0"]
FAROL_BORDA = "#8e979e"
CROMO = ["#c3c8cc", "#dfe3e6", "#a6acb2"]
LANTERNA = ["#d9252b", "#c01a20", "#e43b40"]
LANTERNA_ESCURA = ["#8a0c11", "#760a0e"]
PNEU = ["#141414", "#191919", "#101010", "#1d1d1d"]
ARO = "#2c2c30"
RAIO = "#4b4b52"
RAIO_LUZ = "#6c6c74"
CUBO = "#9a9aa1"
PLACA = "#f1f2f3"
TEXTO = "#1b1d22"
TRANSPARENTE = (0, 0, 0, 0)

_rnd = random.Random(5016)


def ruido(paleta, u, v, salt=0):
    h = (u * 73856093) ^ (v * 19349663) ^ (salt * 83492791)
    return paleta[(h >> 3) % len(paleta)]


# ---------------------------------------------------------------- peças
class Peca:
    def __init__(self, nome, grupo, x, y, z, w, h, d, mat, faces=None, escala=None):
        self.nome, self.grupo, self.mat = nome, grupo, mat
        self.x, self.y, self.z, self.w, self.h, self.d = x, y, z, w, h, d
        self.faces = faces            # None = todas
        self.escala = escala          # peça com mais pixels (placa)
        self.u = self.v = 0

    @property
    def tam_uv(self):
        return 2 * self.d + 2 * self.w, self.d + self.h


P = []


def peca(*a, **k):
    P.append(Peca(*a, **k))


def espelha(nome, grupo, x, y, z, w, h, d, mat, **k):
    """Peça dos dois lados do carro (x e -x)."""
    peca(nome + "_e", grupo, x, y, z, w, h, d, mat, **k)
    peca(nome + "_d", grupo, -x - w, y, z, w, h, d, mat, **k)


C = "carroceria"
# parte de baixo e capô
peca("capo_cintura", C, -28, 16, -60, 56, 8, 124, "lataria")
peca("nariz", C, -28, 18, -64, 56, 6, 4, "lataria")
peca("saia_meio", C, -28, 24, -28, 56, 18, 56, "lataria")
peca("saia_frente", C, -28, 24, -64, 56, 18, 12, "lataria")
peca("saia_tras", C, -28, 24, 52, 56, 18, 12, "lataria")
peca("caixa_roda_f", C, -20, 24, -52, 40, 16, 24, "forro")
peca("caixa_roda_t", C, -20, 24, 28, 40, 16, 24, "forro")
peca("labio_frente", C, -28, 38, -65, 56, 4, 1, "preto")
peca("labio_tras", C, -28, 38, 64, 56, 4, 1, "preto")
espelha("friso", C, 28, 32, -26, 1, 2, 52, "preto")
# cantos de cima das caixas de roda (deixam o arco arredondado)
for z in (-52, -31, 28, 49):
    espelha(f"canto_arco{z}", C, 24, 24, z, 4, 3, 3, "lisa")
for z in (-52, -30, 28, 50):
    espelha(f"canto_arco_b{z}", C, 24, 27, z, 4, 2, 2, "lisa")
espelha("retrovisor", C, 28, 13, -30, 5, 4, 4, "preto")
peca("escapamento", C, -20, 41, 63, 4, 2, 3, "escape")
peca("antena", C, -0.5, -6, 50, 1, 6, 2, "preto")
peca("aerofolio", C, -24, -1, 55, 48, 2, 5, "preto")
# cabine: teto, colunas e tampa traseira
peca("teto", C, -26, 0, -21, 52, 2, 79, "teto")
for i, (y, h, z0, z1) in enumerate([(12, 4, -36, -32), (8, 4, -32, -27), (4, 4, -27, -23), (2, 2, -23, -21)]):
    espelha(f"coluna_a{i}", C, 25, y, z0, 1, h, z1 - z0, "lataria")
espelha("coluna_b", C, 25, 2, 2, 1, 14, 4, "preto")
espelha("coluna_c", C, 25, 2, 28, 1, 14, 4, "lataria")
espelha("coluna_d", C, 25, 2, 50, 1, 14, 8, "lataria")
espelha("moldura_tras", C, 20, 2, 57, 6, 14, 1, "lataria")
peca("tampa_tras", C, -26, 12, 58, 52, 4, 4, "tampa")
# vidros (somem para quem está dirigindo em primeira pessoa)
V = "vidros"
peca("vidro_lateral", V, -25, 2, -19, 50, 14, 76, "vidro")
peca("parabrisa_1", V, -25, 12, -36, 50, 4, 17, "vidro")
peca("parabrisa_2", V, -25, 8, -32, 50, 4, 13, "vidro")
peca("parabrisa_3", V, -25, 4, -27, 50, 4, 8, "vidro")
peca("parabrisa_4", V, -25, 2, -23, 50, 2, 4, "vidro")
peca("vigia_tras", V, -20, 2, 57, 40, 14, 1, "vidro")
# placas (peças com 4x mais pixels)
peca("placa_frente", C, -32, 120, -261, 64, 20, 2, "placa", escala=0.25)
peca("placa_tras", C, -32, 112, 256, 64, 20, 2, "placa", escala=0.25)

RODAS = {"roda_de": (24, 37, -40), "roda_dd": (-24, 37, -40), "roda_te": (24, 37, 40), "roda_td": (-24, 37, 40)}
for nome, (cx, cy, cz) in RODAS.items():
    lado = 1 if cx > 0 else -1
    x0 = 20 if lado > 0 else -28
    peca(nome + "_pneu1", nome, x0, cy - 7, cz - 11, 8, 14, 22, "pneu")
    peca(nome + "_pneu2", nome, x0, cy - 11, cz - 7, 8, 22, 14, "pneu")
    peca(nome + "_pneu3", nome, x0, cy - 8, cz - 8, 8, 16, 16, "pneu")
    peca(nome + "_aro", nome, 28 if lado > 0 else -29, cy - 11, cz - 11, 1, 22, 22, "aro",
         faces="EnumSet.of(Direction.EAST, Direction.WEST)")


# ---------------------------------------------------------------- pintura
def pinta_lataria(face, x, y, z, u, v):
    ax = abs(x)
    lateral = face in ("EAST", "WEST")
    if face == "DOWN":   # visto de cima
        if y <= 0.5 and abs(ax - 18) < 0.6:
            return ruido(VERMELHO_SOMBRA, u, v)
        if y >= 15 and z < -36 and abs(ax - 13) < 0.6:   # vinco do capô
            return ruido(VERMELHO_SOMBRA, u, v)
        return ruido(VERMELHO_LUZ, u, v)
    if face == "UP":
        return ruido(PRETO_FOSCO, u, v)
    if lateral:
        # lanternas que dobram a lateral
        if z > 60 and 16 <= y < 24:
            return ruido(LANTERNA, u, v)
        if z < -60 and 17 <= y < 23:
            return ruido(FAROL, u, v)
        # contorno preto das caixas de roda
        if y >= 24 and any(abs(z - c) <= 12.5 for c in (-40, 40)) and abs(abs(z) - 40) >= 11.5:
            return ruido(PRETO, u, v)
        if 23 < y < 24.5 and any(abs(z - c) < 12.5 for c in (-40, 40)):
            return ruido(PRETO, u, v)
        if y >= 39:   # soleira e para-choques
            return ruido(PRETO, u, v)
        # portas: frestas e maçanetas
        if -26 <= z <= 52 and y >= 16:
            if min(abs(z + 26), abs(z - 4), abs(z - 30)) < 0.6:
                return VINCO
            if 18 <= y < 20 and (-6 <= z < 0 or 21 <= z < 27):
                return ruido(PRETO, u, v)
        return ruido(VERMELHO, u, v)
    if face == "NORTH":   # frente
        if y < 16:
            return ruido(VERMELHO, u, v)
        if y < 24:
            if 13 <= ax < 27 and 17 <= y < 23:      # faróis
                borda = ax < 14 or ax >= 26 or y < 18 or y >= 22
                return FAROL_BORDA if borda else ruido(FAROL, u, v, 1)
            if ax < 13 and 18 <= y < 23:             # grade com o emblema
                if abs(x) + abs(y - 20.5) * 0.8 < 2.8:
                    return ruido(CROMO, u, v) if abs(x) + abs(y - 20.5) * 0.8 > 1.2 else "#2a2a2e"
                if y in (19.5, 21.5):
                    return ruido(CROMO, u, v)
                return ruido(PRETO, u, v)
            return ruido(VERMELHO, u, v)
        if y < 28:
            return ruido(VERMELHO, u, v)
        if 16 <= ax < 26 and 30 <= y < 37:           # faróis de neblina
            d = ((ax - 21) ** 2 + (y - 33.5) ** 2) ** 0.5
            if d < 2.2:
                return ruido(FAROL, u, v, 2)
            if d < 3.2:
                return ruido(CROMO, u, v)
            return ruido(PRETO, u, v)
        if ax < 16 and 29 <= y < 38:                 # grade de baixo
            return ruido(PRETO_FOSCO if (int(y) % 3) else PRETO, u, v)
        if y >= 38:
            return ruido(PRETO, u, v)
        return ruido(VERMELHO, u, v)
    if face == "SOUTH":   # traseira
        if y < 12:
            return ruido(VERMELHO, u, v)
        if y < 24:
            if ax >= 17 and y >= 12:                  # lanternas verticais
                if ax >= 26.5 or y >= 23.5 or ax < 17.6:
                    return ruido(LANTERNA_ESCURA, u, v)
                if 16.5 <= y < 18 and ax < 21:
                    return "#e9e9e9"                  # luz de ré
                return ruido(LANTERNA, u, v)
            if y >= 16 and abs(x) + abs(y - 19.5) * 0.8 < 2.8:   # emblema
                return ruido(CROMO, u, v) if abs(x) + abs(y - 19.5) * 0.8 > 1.2 else "#2a2a2e"
            return ruido(VERMELHO, u, v)
        if y >= 37:
            if ax > 22 and 38 <= y < 40:
                return ruido(LANTERNA_ESCURA, u, v)  # refletores
            return ruido(PRETO, u, v)
        return ruido(VERMELHO, u, v)
    return ruido(VERMELHO, u, v)


def pinta_tampa(face, x, y, z, u, v):
    if face == "SOUTH" and abs(x) >= 17:
        return ruido(LANTERNA_ESCURA if abs(x) < 17.6 or abs(x) >= 25.5 else LANTERNA, u, v)
    if face in ("EAST", "WEST") and z > 60:
        return ruido(LANTERNA, u, v)
    return pinta_lataria(face, x, y, z, u, v)


def pinta_teto(face, x, y, z, u, v):
    if face == "DOWN":
        if abs(x) > 24.5 or z < -20 or z > 57:
            return ruido(VERMELHO, u, v)
        return ruido(VERMELHO_LUZ, u, v)
    if face == "UP":
        return ruido(PRETO_FOSCO, u, v)
    if face == "SOUTH" and abs(x) < 4:
        return ruido(LANTERNA, u, v)      # brake light
    return ruido(VERMELHO, u, v)


def pinta_vidro(face, x, y, z, u, v):
    if face == "UP":
        return ruido(PRETO_FOSCO, u, v)
    # reflexos diagonais como na referência
    k = (u + v) % 23
    if k in (3, 4) and (u * 7 + v) % 5 != 0:
        return ruido(VIDRO_REFLEXO, u, v)
    if k == 11 and (u + 2 * v) % 3 == 0:
        return VIDRO_REFLEXO[0]
    if face in ("EAST", "WEST") and y >= 14.5:
        return "#1b2128"   # borracha de baixo da janela
    return ruido(VIDRO, u, v)


def pinta_pneu(face, x, y, z, u, v):
    if face in ("EAST", "WEST"):
        return ruido(PNEU, u, v)
    return PNEU[(u // 2 + v) % 2]   # banda de rodagem


def pinta_aro(face, x, y, z, u, v, cy, cz):
    import math
    dy, dz = y - cy, z - cz
    d = math.hypot(dy, dz)
    if d > 11:
        return TRANSPARENTE
    if d > 8.2:
        return ruido(PNEU, u, v) if d > 9.0 else "#262626"
    if d < 1.2:
        return "#d6d6d8"
    if d < 2.4:
        return CUBO
    ang = math.degrees(math.atan2(dy, dz)) % 45
    if ang < 9 or ang > 36:
        return RAIO_LUZ if d < 5 else RAIO
    return ARO if d > 7.2 else "#18181a"


def pinta_placa(face, x, y, z, u, v):
    return None   # desenhada à parte (texto)


PINTURA = {"lataria": pinta_lataria, "tampa": pinta_tampa, "lisa": lambda *a: ruido(VERMELHO, a[4], a[5]), "teto": pinta_teto, "vidro": pinta_vidro, "pneu": pinta_pneu,
           "forro": lambda *a: ruido(PRETO_FOSCO, a[4], a[5]), "preto": lambda *a: ruido(PRETO, a[4], a[5]),
           "escape": lambda *a: ruido(["#4d4f53", "#3d3f43", "#5c5f63"], a[4], a[5])}

# fonte 3x5 só com o que a placa usa
FONTE = {
    "A": ["010", "101", "111", "101", "101"], "B": ["110", "101", "110", "101", "110"],
    "T": ["111", "010", "010", "010", "010"], "-": ["000", "000", "111", "000", "000"],
    "5": ["111", "100", "110", "001", "110"], "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"], "6": ["011", "100", "111", "101", "111"],
}


def desenha_placa(img, x0, y0, w, h, texto="ATB-5016"):
    dr = ImageDraw.Draw(img)
    dr.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], fill=PLACA)
    dr.rectangle([x0, y0, x0 + w - 1, y0 + h - 1], outline="#2a2d33")
    dr.rectangle([x0 + 1, y0 + 1, x0 + w - 2, y0 + 3], fill="#1f4fa3")   # faixa azul do Mercosul
    escala = 2
    largura = len(texto) * 4 * escala - escala
    cx = x0 + (w - largura) // 2
    cy = y0 + 6
    for ch in texto:
        for r, linha in enumerate(FONTE[ch]):
            for c, bit in enumerate(linha):
                if bit == "1":
                    dr.rectangle([cx + c * escala, cy + r * escala, cx + c * escala + escala - 1,
                                  cy + r * escala + escala - 1], fill=TEXTO)
        cx += 4 * escala


def faces_uv(p):
    """Retângulos de cada face na textura (mesma ordem do ModelPart.Cube do 26.3)."""
    u, v, w, h, d = p.u, p.v, p.w, p.h, p.d
    return {
        "DOWN": (u + d, v, w, d), "UP": (u + d + w, v, w, d),
        "WEST": (u, v + d, d, h), "NORTH": (u + d, v + d, w, h),
        "EAST": (u + d + w, v + d, d, h), "SOUTH": (u + d + w + d, v + d, w, h),
    }


def ponto(p, face, i, j):
    """Centro 3D (unidades do modelo) do pixel (i, j) de uma face."""
    x0, y0, z0 = p.x, p.y, p.z
    x1, y1, z1 = x0 + p.w, y0 + p.h, z0 + p.d
    if face == "NORTH":
        return x0 + i + .5, y0 + j + .5, z0
    if face == "SOUTH":
        return x1 - i - .5, y0 + j + .5, z1
    if face == "WEST":
        return x0, y0 + j + .5, z1 - i - .5
    if face == "EAST":
        return x1, y0 + j + .5, z0 + i + .5
    if face == "DOWN":
        return x0 + i + .5, y0, z1 - j - .5
    return x0 + i + .5, y1, z1 - j - .5   # UP


def empacota(pecas, largura):
    x = y = alt = 0
    for p in sorted(pecas, key=lambda p: -p.tam_uv[1]):
        w, h = p.tam_uv
        if x + w > largura:
            x, y, alt = 0, y + alt + 1, 0
        p.u, p.v = x, y
        x += w + 1
        alt = max(alt, h)
    return y + alt + 1


def main():
    largura = 1024
    altura = empacota(P, largura)
    altura = 1 << (altura - 1).bit_length()
    img = Image.new("RGBA", (largura, altura), TRANSPARENTE)
    px = img.load()
    for p in P:
        for face, (fu, fv, fw, fh) in faces_uv(p).items():
            if p.mat == "placa":
                if face in ("NORTH", "SOUTH"):
                    desenha_placa(img, fu, fv, fw, fh)
                else:
                    ImageDraw.Draw(img).rectangle([fu, fv, fu + fw - 1, fv + fh - 1], fill="#9aa0a6")
                continue
            for i in range(fw):
                for j in range(fh):
                    x, y, z = ponto(p, face, i, j)
                    if p.mat == "aro":
                        cy, cz = RODAS[p.grupo][1], RODAS[p.grupo][2]
                        cor = pinta_aro(face, x, y, z, fu + i, fv + j, cy, cz)
                    else:
                        cor = PINTURA[p.mat](face, x, y, z, fu + i, fv + j)
                    px[fu + i, fv + j] = cor if isinstance(cor, tuple) else Image.new("RGB", (1, 1), cor).getpixel((0, 0)) + (255,)
    PNG.parent.mkdir(parents=True, exist_ok=True)
    img.save(PNG, optimize=True)

    linhas = []
    grupos = {}
    for p in P:
        grupos.setdefault(p.grupo, []).append(p)
    for grupo, pecas in grupos.items():
        piv = RODAS.get(grupo, (0, 0, 0))
        linhas.append(f'\t\tPartDefinition {grupo} = root.addOrReplaceChild("{grupo}", CubeListBuilder.create(), '
                      f'PartPose.offset({piv[0]}F, {piv[1]}F, {piv[2]}F));')
        for p in pecas:
            faces = f", {p.faces}" if p.faces else ""
            if p.escala:
                sx, sy, sz = p.x * p.escala, p.y * p.escala, p.z * p.escala
                linhas.append(f'\t\t{grupo}.addOrReplaceChild("{p.nome}", CubeListBuilder.create().texOffs({p.u}, {p.v})'
                              f'.addBox(0F, 0F, 0F, {p.w}F, {p.h}F, {p.d}F{faces}), '
                              f'PartPose.offset({sx - piv[0]}F, {sy - piv[1]}F, {sz - piv[2]}F).withScale({p.escala}F));')
            else:
                linhas.append(f'\t\t{grupo}.addOrReplaceChild("{p.nome}", CubeListBuilder.create().texOffs({p.u}, {p.v})'
                              f'.addBox({p.x - piv[0]}F, {p.y - piv[1]}F, {p.z - piv[2]}F, {p.w}F, {p.h}F, {p.d}F{faces}), '
                              f'PartPose.ZERO);')
    corpo = "\n".join(linhas)
    JAVA.parent.mkdir(parents=True, exist_ok=True)
    JAVA.write_text(f'''package br.com.brightbee.meumod.client.carro;

import java.util.EnumSet;

import net.minecraft.client.model.EntityModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.core.Direction;

/**
 * Modelo do Sandero. GERADO por ferramentas/sandero.py (mude lá e rode de novo).
 * Unidade: 1/32 de bloco; frente em -Z, chão em y=48.
 */
public class SanderoModel extends EntityModel<SanderoRenderState> {{
	private final ModelPart vidros;
	private final ModelPart[] dianteiras;
	private final ModelPart[] rodas;

	public SanderoModel(ModelPart root) {{
		super(root);
		this.vidros = root.getChild("vidros");
		this.dianteiras = new ModelPart[] {{root.getChild("roda_de"), root.getChild("roda_dd")}};
		this.rodas = new ModelPart[] {{root.getChild("roda_de"), root.getChild("roda_dd"), root.getChild("roda_te"),
				root.getChild("roda_td")}};
	}}

	@Override
	public void setupAnim(SanderoRenderState state) {{
		super.setupAnim(state);
		this.vidros.visible = !state.motoristaDentro;
		for (ModelPart roda : this.rodas) {{
			roda.xRot = state.giroRodas;
		}}
		for (ModelPart roda : this.dianteiras) {{
			roda.yRot = state.esterco;
		}}
	}}

	public static LayerDefinition createBodyLayer() {{
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
{corpo}
		return LayerDefinition.create(mesh, {largura}, {altura});
	}}
}}
''', encoding="utf-8")
    print(f"{len(P)} peças, textura {largura}x{altura}: {PNG}")
    print(f"modelo: {JAVA}")


if __name__ == "__main__":
    sys.exit(main())
