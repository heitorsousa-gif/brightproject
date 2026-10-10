"""Kit de cenário de Teresina em low-poly soturno (linha Hurtworld).

Gera os objetos, monta uma vitrine renderizada e exporta cada um como FBX
(com cores de vértice) para unreal/LODO/SourceArt/Props.

Uso:
  python art/blender/props/kit_teresina.py -- <pasta_render> [--export] [--samples N]
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))

import bpy  # noqa: E402  (precisa vir antes do bmesh no módulo bpy)
import bmesh  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

import materials as M  # noqa: E402
import render as R  # noqa: E402

args = R.cli_args()
out_dir = args[0] if args else os.path.join(HERE, '..', '..', 'renders', 'tmp')
do_export = '--export' in args
samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 64
EXPORT_DIR = os.path.normpath(os.path.join(HERE, '..', '..', '..', 'unreal', 'LODO', 'SourceArt', 'Props'))

R.reset_scene()
R.setup_cycles(samples=samples, resolution=(1800, 900), denoise=True, look='AgX - Medium High Contrast')
coll = bpy.context.scene.collection
rnd = random.Random(1852)


def mat(name, color, rough=0.85, var=0.25, speck_color=None, speck=0.0, scale=30.0):
    return M.get('flat', color=color, name=name, rough=rough, var=var, speck_color=speck_color, speck=speck, scale=scale)


# paleta sóbria
AZUL_CAIXA = mat('KitAzulCaixa', (0.02, 0.07, 0.2), rough=0.5)
AZUL_TAMPA = mat('KitAzulTampa', (0.03, 0.1, 0.27), rough=0.5)
LARANJA = mat('KitLaranjaOrelhao', (0.36, 0.1, 0.02), rough=0.55, speck_color=(0.08, 0.06, 0.04), speck=0.15)
BRANCO_SUJO = mat('KitBrancoSujo', (0.42, 0.41, 0.38), rough=0.6, speck_color=(0.12, 0.11, 0.08), speck=0.18)
CONCRETO = mat('KitConcreto', (0.17, 0.165, 0.15), rough=0.95, speck_color=(0.08, 0.08, 0.07), speck=0.2)
FERRUGEM = mat('KitFerrugem', (0.12, 0.05, 0.02), rough=0.9)
METAL = mat('KitMetal', (0.06, 0.06, 0.065), rough=0.55)
MADEIRA = mat('KitMadeira', (0.11, 0.065, 0.035), rough=0.9, var=0.35)
MADEIRA_CLARA = mat('KitMadeiraClara', (0.2, 0.14, 0.08), rough=0.9, var=0.3)
SALMAO = mat('KitParedeSalmao', (0.36, 0.15, 0.09), rough=0.95, var=0.2)
VERDE_AGUA = mat('KitParedeVerdeAgua', (0.13, 0.22, 0.17), rough=0.95, var=0.2)
OCRE = mat('KitParedeOcre', (0.4, 0.26, 0.08), rough=0.95, var=0.2)
LODO = mat('KitMarcaCheia', (0.04, 0.045, 0.025), rough=0.8, var=0.3)
GRADE = mat('KitGrade', (0.03, 0.03, 0.03), rough=0.6)
VIDRO = mat('KitVidroEscuro', (0.01, 0.012, 0.012), rough=0.2)
FOLHA = mat('KitFolha', (0.02, 0.05, 0.015), rough=0.8, var=0.4)
FOLHA_CLARA = mat('KitFolhaClara', (0.05, 0.08, 0.025), rough=0.8, var=0.4)
TRONCO = mat('KitTronco', (0.08, 0.06, 0.04), rough=0.95, var=0.3)
LILAS = mat('KitLilas', (0.22, 0.12, 0.35), rough=0.6)
REDE = mat('KitRedeVermelha', (0.3, 0.04, 0.03), rough=0.9, var=0.3)
AGUA = M.get('floodwater')


# ---------------------------------------------------------------------------
# primitivas

def new_obj(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    me.materials.append(material)
    return ob


def box(name, size, loc, material, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if any(rot):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, vec=loc, verts=bm.verts)
    ob = new_obj(name, bm, material)
    if bevel:
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = 1
    return ob


def cyl(name, r1, r2, h, loc, material, seg=10, rot=None, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r1, radius2=r2, depth=h)
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    bmesh.ops.translate(bm, vec=loc, verts=bm.verts)
    return new_obj(name, bm, material)


def ico(name, r, loc, material, scale=(1, 1, 1), sub=1):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * r * 0.12
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.translate(bm, vec=loc, verts=bm.verts)
    return new_obj(name, bm, material)


def group(name, parts, origin=(0, 0, 0)):
    """Junta as peças num único objeto (multi-material) com origem no chão."""
    dg = bpy.context.evaluated_depsgraph_get()
    baked = []
    for p in parts:
        ev = p.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
        o = bpy.data.objects.new(p.name + '_b', me)
        coll.objects.link(o)
        o.matrix_world = p.matrix_world.copy()
        baked.append(o)
    for p in parts:
        bpy.data.objects.remove(p)
    main = baked[0]
    with bpy.context.temp_override(active_object=main, object=main, selected_objects=baked, selected_editable_objects=baked):
        bpy.ops.object.join()
    main.name = name
    main.data.name = name
    for p in main.data.polygons:
        p.use_smooth = False
    # origem no pé do objeto
    me = main.data
    for v in me.vertices:
        v.co -= Vector(origin)
    main.location = (0, 0, 0)
    return main


# ---------------------------------------------------------------------------
# objetos do kit (todos montados na origem, apoiados em z = 0)

def caixa_dagua():
    parts = []
    for ox, oy in ((-0.62, -0.62), (0.62, -0.62), (-0.62, 0.62), (0.62, 0.62)):
        parts.append(box('perna', (0.08, 0.08, 0.95), (ox, oy, 0.475), FERRUGEM))
    for oy in (-0.62, 0.62):
        parts.append(box('trava', (1.32, 0.05, 0.05), (0, oy, 0.35), FERRUGEM, rot=(0, 0.6, 0)))
    parts.append(box('estrado', (1.5, 1.5, 0.07), (0, 0, 0.98), MADEIRA, bevel=0.01))
    parts.append(cyl('tanque', 0.62, 0.72, 0.85, (0, 0, 1.44), AZUL_CAIXA, seg=12))
    parts.append(cyl('tampa', 0.76, 0.74, 0.08, (0, 0, 1.9), AZUL_TAMPA, seg=12))
    parts.append(cyl('tampa_centro', 0.3, 0.26, 0.07, (0, 0, 1.97), AZUL_TAMPA, seg=10))
    for k in range(3):
        parts.append(cyl('anel', 0.64 + k * 0.035, 0.645 + k * 0.035, 0.04, (0, 0, 1.1 + k * 0.25), AZUL_TAMPA, seg=12, caps=False))
    parts.append(cyl('cano', 0.025, 0.025, 1.0, (0.5, 0.0, 0.55), GRADE, seg=6))
    return group('SM_CaixaDagua', parts)


def orelhao():
    parts = []
    parts.append(cyl('poste', 0.06, 0.07, 2.25, (0, 0.38, 1.125), METAL, seg=8))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=0.62)
    # abre a frente (-Y) e corta a parte de baixo
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -0.25 and f.calc_center_median().z < 0.35], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < -0.32], context='FACES')
    bmesh.ops.scale(bm, vec=(1.0, 1.0, 1.35), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0.05, 1.5), verts=bm.verts)
    shell = new_obj('casca', bm, LARANJA)
    shell.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.03
    parts.append(shell)
    parts.append(box('aparelho', (0.26, 0.13, 0.42), (0, 0.42, 1.45), BRANCO_SUJO, bevel=0.02))
    parts.append(box('fone', (0.07, 0.06, 0.2), (-0.08, 0.34, 1.5), GRADE, bevel=0.015))
    parts.append(cyl('fio', 0.008, 0.008, 0.55, (0.06, 0.36, 1.12), GRADE, seg=5))
    parts.append(box('fone_pendurado', (0.06, 0.05, 0.18), (0.06, 0.35, 0.8), GRADE, bevel=0.015))
    parts.append(cyl('base', 0.18, 0.22, 0.08, (0, 0.38, 0.04), CONCRETO, seg=8))
    return group('SM_Orelhao', parts)


def cadeira():
    parts = []
    parts.append(box('assento', (0.46, 0.44, 0.05), (0, 0, 0.44), BRANCO_SUJO, bevel=0.02))
    for k in range(4):
        x = -0.15 + k * 0.1
        parts.append(box('ripa', (0.06, 0.035, 0.42), (x, 0.24, 0.72), BRANCO_SUJO, rot=(-0.18, 0, 0), bevel=0.01))
    parts.append(box('encosto_topo', (0.46, 0.05, 0.07), (0, 0.27, 0.92), BRANCO_SUJO, rot=(-0.18, 0, 0), bevel=0.02))
    for sx in (-1, 1):
        parts.append(box('braco', (0.05, 0.42, 0.04), (sx * 0.22, 0.04, 0.62), BRANCO_SUJO, bevel=0.01))
        for sy in (-1, 1):
            parts.append(box('perna', (0.05, 0.05, 0.46), (sx * 0.2, sy * 0.19, 0.22), BRANCO_SUJO, rot=(sy * 0.08, -sx * 0.08, 0)))
    return group('SM_CadeiraPlastico', parts)


def poste():
    parts = []
    parts.append(cyl('poste', 0.16, 0.1, 9.0, (0, 0, 4.5), CONCRETO, seg=8))
    parts.append(box('cruzeta', (1.6, 0.1, 0.12), (0, 0, 8.6), MADEIRA))
    for x in (-0.7, -0.25, 0.25, 0.7):
        parts.append(cyl('isolador', 0.035, 0.05, 0.12, (x, 0, 8.72), BRANCO_SUJO, seg=6))
    parts.append(cyl('transformador', 0.32, 0.32, 0.8, (0, -0.35, 7.6), METAL, seg=10))
    parts.append(box('suporte', (0.08, 0.35, 0.08), (0, -0.18, 7.6), FERRUGEM))
    parts.append(box('placa', (0.25, 0.02, 0.35), (0, -0.17, 2.2), OCRE))
    return group('SM_Poste', parts)


def casa_platibanda(cor=SALMAO, name='SM_CasaPlatibanda'):
    """Casa térrea típica: 6 x 5 m, platibanda, porta e duas janelas com grade,
    faixa escura da cheia e marca de lodo na base."""
    W, D, H, P = 6.0, 5.0, 3.0, 0.6
    t = 0.15
    parts = []

    def wall_with_openings(axis, pos, length, openings, material):
        """Parede ao longo de X (axis='x') em y=pos, com aberturas [(centro, largura, base, topo)]."""
        segs = sorted(openings)
        x0 = -length / 2
        for (c, w, zb, zt) in segs:
            if c - w / 2 > x0:
                parts.append(box('parede', (c - w / 2 - x0, t, H), ((x0 + c - w / 2) / 2, pos, H / 2), material))
            if zb > 0:
                parts.append(box('peitoril', (w, t, zb), (c, pos, zb / 2), material))
            parts.append(box('verga', (w, t, H - zt), (c, pos, (zt + H) / 2), material))
            x0 = c + w / 2
        if x0 < length / 2:
            parts.append(box('parede', (length / 2 - x0, t, H), ((x0 + length / 2) / 2, pos, H / 2), material))

    # fachada (frente = -Y) com porta e janela
    wall_with_openings('x', -D / 2, W, [(-1.4, 0.9, 0.0, 2.1), (1.2, 1.2, 1.0, 2.1)], cor)
    # fundos e laterais
    parts.append(box('fundos', (W, t, H), (0, D / 2, H / 2), cor))
    for sx in (-1, 1):
        parts.append(box('lateral', (t, D, H), (sx * W / 2, 0, H / 2), cor))
    # laje e platibanda
    parts.append(box('laje', (W + 0.1, D + 0.1, 0.15), (0, 0, H + 0.075), CONCRETO))
    parts.append(box('platibanda_frente', (W + 0.2, 0.18, P), (0, -D / 2 - 0.02, H + P / 2), cor, bevel=0.01))
    parts.append(box('platibanda_frisos', (W + 0.24, 0.22, 0.08), (0, -D / 2 - 0.02, H + P - 0.12), BRANCO_SUJO))
    for sx in (-1, 1):
        parts.append(box('platibanda_lado', (0.15, D, P * 0.6), (sx * W / 2, 0, H + P * 0.3), cor))
    parts.append(box('platibanda_fundos', (W, 0.15, P * 0.6), (0, D / 2, H + P * 0.3), cor))
    # porta de madeira entreaberta e janela com grade
    parts.append(box('porta', (0.85, 0.05, 2.05), (-1.4 + 0.25, -D / 2 + 0.25, 1.03), MADEIRA, rot=(0, 0, -0.6)))
    parts.append(box('vidro', (1.18, 0.02, 1.08), (1.2, -D / 2 + 0.05, 1.55), VIDRO))
    for k in range(7):
        parts.append(box('grade_v', (0.025, 0.025, 1.1), (0.65 + k * 0.183, -D / 2 - 0.08, 1.55), GRADE))
    for z in (1.15, 1.55, 1.95):
        parts.append(box('grade_h', (1.2, 0.025, 0.025), (1.2, -D / 2 - 0.08, z), GRADE))
    # marcas da cheia: faixa de lodo na base e linha escura da água
    parts.append(box('lodo_base', (W + 0.04, D + 0.04, 0.5), (0, 0, 0.25), LODO))
    parts.append(box('linha_cheia', (W + 0.03, D + 0.03, 0.06), (0, 0, 1.0), LODO))
    # ar-condicionado e caixa d'água pequena na laje
    parts.append(box('ar_cond', (0.8, 0.5, 0.55), (W / 2 - 0.2, D / 2 - 0.9, 1.9), BRANCO_SUJO, bevel=0.02))
    parts.append(cyl('caixinha', 0.4, 0.45, 0.6, (-1.8, 1.4, H + 0.45), AZUL_CAIXA, seg=10))
    return group(name, parts)


def barril():
    parts = [cyl('corpo', 0.3, 0.3, 0.9, (0, 0, 0.45), mat('KitBarrilAzul', (0.03, 0.06, 0.13), rough=0.6), seg=10)]
    for z in (0.2, 0.7):
        parts.append(cyl('aro', 0.315, 0.315, 0.05, (0, 0, z), FERRUGEM, seg=10, caps=False))
    return group('SM_Barril', parts)


def caixote():
    parts = []
    for z in (0.08, 0.3, 0.52):
        for sy in (-1, 1):
            parts.append(box('tabua', (0.9, 0.03, 0.15), (0, sy * 0.3, z), MADEIRA_CLARA))
            parts.append(box('tabua', (0.03, 0.6, 0.15), (sy * 0.45, 0, z), MADEIRA_CLARA))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(box('quina', (0.06, 0.06, 0.62), (sx * 0.43, sy * 0.28, 0.31), MADEIRA))
    parts.append(box('fundo', (0.9, 0.6, 0.03), (0, 0, 0.015), MADEIRA))
    return group('SM_Caixote', parts)


def rede():
    parts = []
    for sx in (-1, 1):
        parts.append(box('estaca', (0.1, 0.1, 1.9), (sx * 1.4, 0, 0.95), MADEIRA))
    bm = bmesh.new()
    rows = []
    for i in range(9):
        t = i / 8
        x = -1.25 + 2.5 * t
        sag = 0.55 * math.sin(math.pi * t)
        row = []
        for j in range(5):
            u = j / 4
            yy = (u - 0.5) * (0.25 + 0.6 * math.sin(math.pi * t))
            zz = 1.45 - sag - 0.12 * math.sin(math.pi * u) * math.sin(math.pi * t)
            row.append(bm.verts.new((x, yy, zz)))
        rows.append(row)
    for i in range(8):
        for j in range(4):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
    pano = new_obj('pano', bm, REDE)
    pano.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.02
    parts.append(pano)
    for sx in (-1, 1):
        parts.append(cyl('corda', 0.01, 0.01, 0.2, (sx * 1.32, 0, 1.47), MADEIRA_CLARA, seg=4, rot=Matrix.Rotation(math.pi / 2, 3, 'Y')))
    return group('SM_Rede', parts)


def carnauba(h=8.0):
    parts = [cyl('tronco', 0.18, 0.13, h, (0, 0, h / 2), TRONCO, seg=7)]
    for k in range(int(h / 0.6)):
        parts.append(cyl('anel', 0.19 - k * 0.004, 0.19 - k * 0.004, 0.06, (0, 0, 0.4 + k * 0.6), TRONCO, seg=7, caps=False))
    # leque de folhas (carnaúba tem folhas em leque)
    for i in range(11):
        a = i / 11 * math.pi * 2
        tilt = rnd.uniform(0.15, 0.9)
        bm = bmesh.new()
        c = bm.verts.new((0, 0, 0))
        ring = []
        for k in range(7):
            ang = -0.7 + 1.4 * k / 6
            ring.append(bm.verts.new((math.sin(ang) * 1.3, math.cos(ang) * 1.5, (k % 2) * 0.08)))
        for k in range(6):
            bm.faces.new((c, ring[k], ring[k + 1]))
        rot = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(-tilt, 3, 'X')
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
        bmesh.ops.translate(bm, vec=(0, 0, h - 0.1), verts=bm.verts)
        leaf = new_obj('folha', bm, FOLHA_CLARA if i % 3 else FOLHA)
        leaf.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.02
        parts.append(leaf)
    return group('SM_Carnauba', parts)


def mangueira():
    parts = [cyl('tronco', 0.35, 0.22, 3.2, (0, 0, 1.6), TRONCO, seg=7)]
    for a in (0.6, 2.4, 4.3):
        parts.append(cyl('galho', 0.14, 0.08, 2.2, (math.cos(a) * 0.6, math.sin(a) * 0.6, 3.6), TRONCO, seg=6,
                         rot=Matrix.Rotation(0.6, 3, Vector((-math.sin(a), math.cos(a), 0)))))
    for k in range(7):
        a = k / 7 * math.pi * 2
        r = rnd.uniform(1.4, 2.0)
        parts.append(ico('copa', r, (math.cos(a) * 1.5, math.sin(a) * 1.5, 4.8 + rnd.uniform(-0.4, 0.6)),
                         FOLHA if k % 2 else FOLHA_CLARA, scale=(1, 1, 0.75)))
    parts.append(ico('copa', 2.3, (0, 0, 5.6), FOLHA, scale=(1, 1, 0.7)))
    return group('SM_Mangueira', parts)


def aguape():
    parts = []
    for k in range(14):
        a = rnd.uniform(0, math.pi * 2)
        d = rnd.uniform(0, 0.9)
        cx, cy = math.cos(a) * d * 1.4, math.sin(a) * d
        for j in range(5):
            b = j / 5 * math.pi * 2 + rnd.uniform(-0.2, 0.2)
            bm = bmesh.new()
            bmesh.ops.create_circle(bm, cap_ends=True, segments=6, radius=0.12)
            bmesh.ops.scale(bm, vec=(1.0, 1.4, 1.0), verts=bm.verts)
            bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(0.6, 3, 'X'))
            bmesh.ops.translate(bm, vec=(0, 0.13, 0.08), verts=bm.verts)
            bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(b, 3, 'Z'))
            bmesh.ops.translate(bm, vec=(cx, cy, 0.02), verts=bm.verts)
            parts.append(new_obj('folha', bm, FOLHA_CLARA if j % 2 else FOLHA))
        if rnd.random() < 0.35:
            parts.append(cyl('flor', 0.05, 0.0, 0.25, (cx, cy, 0.22), LILAS, seg=5))
    return group('SM_Aguape', parts)


def prancha(length=3.0):
    parts = []
    n = int(length / 0.3)
    for i in range(n):
        y = -length / 2 + (i + 0.5) * length / n
        parts.append(box('tabua', (1.2 + rnd.uniform(-0.1, 0.1), 0.26, 0.05), (rnd.uniform(-0.04, 0.04), y, 0.025),
                         MADEIRA_CLARA, rot=(0, 0, rnd.uniform(-0.04, 0.04))))
    for sx in (-1, 1):
        parts.append(box('viga', (0.1, length, 0.1), (sx * 0.5, 0, -0.05), MADEIRA))
    return group('SM_Prancha', parts)


BUILDERS = [caixa_dagua, orelhao, cadeira, poste, casa_platibanda, barril, caixote, rede, carnauba, mangueira, aguape, prancha]
objs = [b() for b in BUILDERS]
objs.append(casa_platibanda(VERDE_AGUA, 'SM_CasaPlatibanda_VerdeAgua'))
objs.append(casa_platibanda(OCRE, 'SM_CasaPlatibanda_Ocre'))
by_name = {o.name: o for o in objs}

# ---------------------------------------------------------------------------
# exportação (antes de posicionar na vitrine)
if do_export:
    import export
    os.makedirs(EXPORT_DIR, exist_ok=True)
    for o in objs:
        export.export_prop_fbx(o, os.path.join(EXPORT_DIR, f'{o.name}.fbx'))
        # remove a cópia assada criada pela exportação
        for extra in [x for x in bpy.data.objects if x.name.startswith(o.name + '_GAME') or (x.name == o.name + '.001')]:
            bpy.data.objects.remove(extra)

# ---------------------------------------------------------------------------
# vitrine: um canto de Teresina alagada ao entardecer
def place(name, loc, rz=0.0):
    o = by_name[name]
    o.location = loc
    o.rotation_euler = (0, 0, rz)
    return o


WATER_Z = 0.0
LAJE = 1.2
# laje principal (piso da vitrine)
laje = box('VitrineLaje', (14, 9, 0.3), (0, 0, LAJE - 0.15), CONCRETO)
box('VitrineLajeBase', (14, 9, 6), (0, 0, LAJE - 3.3), SALMAO)
place('SM_CasaPlatibanda', (-9.5, 6, -1.6), 0.0)
place('SM_CasaPlatibanda_VerdeAgua', (-2.5, 9.5, -1.4), 0.0)
place('SM_CasaPlatibanda_Ocre', (5.5, 10.5, -1.0), 0.15)
place('SM_CaixaDagua', (-4.5, 2.5, LAJE), 0.3)
place('SM_Orelhao', (4.6, 1.8, LAJE), 3.4)
place('SM_CadeiraPlastico', (1.0, -1.5, LAJE), 0.6)
place('SM_Rede', (-1.5, 2.6, LAJE), 0.05)
place('SM_Barril', (5.8, -2.6, LAJE), 0.0)
place('SM_Caixote', (4.6, -2.8, LAJE), 0.4)
place('SM_Poste', (7.6, 5.5, -5.0), 0.2)
place('SM_Carnauba', (-11.0, -4.0, -3.0), 0.0)
place('SM_Mangueira', (11.5, 4.0, -4.0), 0.0)
place('SM_Aguape', (-3.0, -6.8, WATER_Z), 0.0)
place('SM_Prancha', (7.0, -4.2, LAJE - 0.02), 1.2)
water = box('VitrineAgua', (200, 200, 0.02), (0, 0, WATER_Z - 0.01), AGUA)

R.sky_world(strength=1.0, sun_elevation=9, sun_rotation=215, turbidity=5.0, volume_density=0.0012, volume_color=(0.75, 0.75, 0.7))
R.add_sun(elevation=9, rotation=215, strength=4.0, color=(1.0, 0.7, 0.42))
R.add_area((0, -14, 10), (0, 0, 1.5), energy=2500, size=14, color=(0.6, 0.7, 0.85), name='Ceu')
bpy.context.scene.view_settings.exposure = 0.8
R.add_camera((10.5, -17.0, 6.5), (0.0, 1.5, 1.6), lens=30)
R.render_to(os.path.join(out_dir, 'kit_teresina_vitrine.png'))
