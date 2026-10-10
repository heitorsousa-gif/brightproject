"""Jaci, 15 anos, criada pelos barqueiros. Low-poly soturno (linha Hurtworld).
Referência: docs/concept/approved/char_jaci.webp

Uso:
  python art/blender/characters/jaci_lowpoly.py -- <saida> [--part rosto|corpo]
         [--views frente,tres_quartos,perfil,costas] [--samples N] [--fbx caminho.fbx]
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))

import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import materials as M  # noqa: E402
import mhuman  # noqa: E402
import outfit  # noqa: E402
import pose  # noqa: E402
import render as R  # noqa: E402
import stylize as S  # noqa: E402

args = R.cli_args()
out_dir = args[0] if args else os.path.join(HERE, '..', '..', 'renders', 'tmp')
samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 64
part = args[args.index('--part') + 1] if '--part' in args else 'corpo'
views = (args[args.index('--views') + 1] if '--views' in args else 'frente,tres_quartos,perfil,costas').split(',')
fbx_path = args[args.index('--fbx') + 1] if '--fbx' in args else None

R.reset_scene()
RES = {'rosto': (1000, 1000), 'corpo': (900, 1500)}[part]
R.setup_cycles(samples=samples, resolution=RES, denoise=True, look='AgX - Medium High Contrast')
coll = bpy.context.scene.collection
rnd = random.Random(2032)

human = mhuman.build_human(
    'Jaci', gender=0.0, age=15, muscle=0.58, weight=0.38, height=0.72,
    race={'african': 0.2, 'asian': 0.6, 'caucasian': 0.2},
    details={
        'eyebrows/eyebrows-angle-up': 0.2,
        'nose/nose-scale-horiz-decr|incr': 0.25,
        'nose/nose-point-width-decr|incr': 0.3,
        'mouth/mouth-lowerlip-volume-decr|incr': 0.25,
        'chin/chin-prominent-decr|incr': 0.15,
        'cheek/l-cheek-bones-decr|incr': 0.3, 'cheek/r-cheek-bones-decr|incr': 0.3,
        'eyes/l-eye-scale-decr|incr': -0.05, 'eyes/r-eye-scale-decr|incr': -0.05,
        # olhos um pouco puxados: canto de fora mais alto, pálpebra mais baixa
        'eyes/l-eye-corner2-up': 0.7, 'eyes/r-eye-corner2-up': 0.7,
        'eyes/l-eye-height2-decr': 0.6, 'eyes/r-eye-height2-decr': 0.6,
        'eyes/l-eye-eyefold-down': 0.3, 'eyes/r-eye-eyefold-down': 0.3,
        'eyes/l-eye-epicanthus-in': 0.5, 'eyes/r-eye-epicanthus-in': 0.5,
        'armslegs/l-hand-scale-decr|incr': 0.3, 'armslegs/r-hand-scale-decr|incr': 0.3,
        'armslegs/l-foot-scale-decr|incr': 0.3, 'armslegs/r-foot-scale-decr|incr': 0.3,
        'armslegs/l-lowerleg-muscle-decr|incr': 0.4, 'armslegs/r-lowerleg-muscle-decr|incr': 0.4,
    },
    # cara de repouso: atenta e desconfiada
    expression={
        'eye-left-slit': 0.3, 'eye-right-slit': 0.3,
        'eyebrows-left-down': 0.18, 'eyebrows-right-down': 0.12,
        'mouth-compression': 0.12,
    },
)
body, rig = human['body'], human['rig']
J = human['joints']
V = human['verts'][sorted(human['remap'].keys())]
reg = mhuman.body_regions(human)
eye_z = float(J['eye.L____head'][2])
eye_y = float(J['eye.L____head'][1])
top = float(V[:, 2].max())
head_c = Vector((0.0, float(V[V[:, 2] > top - 0.1][:, 1].mean()), top - 0.11))

S.store_rest(body)
body.data.materials.append(M.skin_lp(color=(0.12, 0.058, 0.03), name='PeleJaci', lm=S.face_landmarks(J, V), age=0.0))
human['eyes'].data.materials.append(M.get('eye'))
human['teeth'].data.materials.append(M.get('plastic', color=(0.5, 0.45, 0.36), name='DentesLP', dirt=0.1))

camisa_m = M.get('stripes', colors=((0.105, 0.016, 0.013), (0.2, 0.16, 0.105)), width=0.045, name='CamisaTime', dirt=0.5)
gola_m = M.get('flat', color=(0.022, 0.022, 0.024), name='GolaPreta', rough=0.8)
bermuda_m = M.get('flat', color=(0.05, 0.047, 0.027), name='BermudaJaci', rough=0.9, var=0.3)
lama_m = M.get('flat', color=(0.07, 0.045, 0.025), name='LamaPernas', rough=0.95, var=0.4, speck_color=(0.03, 0.02, 0.012), speck=0.3, scale=20.0)
lona_m = M.get('flat', color=(0.06, 0.055, 0.035), name='BolsaLona', rough=0.9, var=0.3)
madeira_m = M.get('flat', color=(0.065, 0.042, 0.024), name='RemoMadeira', rough=0.9, var=0.35)
cordao_m = M.get('flat', color=(0.045, 0.032, 0.02), name='CordaoEscuro', rough=0.95, var=0.25)
borracha_m = M.get('flat', color=(0.02, 0.018, 0.016), name='BorrachaBaladeira', rough=0.6)
corda_m = M.get('flat', color=(0.25, 0.19, 0.11), name='CordaClara', rough=0.95, var=0.2)
pano_m = M.get('flat', color=(0.3, 0.035, 0.03), name='PanoVermelho', rough=0.9, var=0.25)
cabelo_m = M.get('flat', color=(0.011, 0.01, 0.011), name='CabeloJaci', rough=0.55, var=0.55)
conta_m = M.get('flat', color=(0.38, 0.33, 0.25), name='Contas', rough=0.5)


def flatten(ob):
    if ob.type != 'MESH':
        return ob
    for m in list(ob.modifiers):
        if m.type == 'SUBSURF':
            ob.modifiers.remove(m)
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


# --- camisa de time grande demais -------------------------------------------
sleeve_x = reg['shoulder_x'] + (reg['elbow_x'] - reg['shoulder_x']) * 0.55
chest_y = float(J['spine02____head'][1])


def neck_line(co):
    """Altura da gola: anel na base do pescoço com um V raso na frente."""
    z = reg['neck'] - 0.012
    if co.y < chest_y - 0.02:
        z -= max(0.0, 0.05 - abs(co.x) * 1.1)
    return z


def jersey_keep(c):
    if c.z < reg['hip'] - 0.02 or abs(c.x) > sleeve_x:
        return False
    return c.z < neck_line(c)


def jersey_snap(co):
    # só a borda da gola (as mangas e a barra ficam como estão)
    if co.z > reg['chest'] + 0.04 and abs(co.x) < 0.11:
        return neck_line(co)
    return None


def trim(src, name, select, radius, mat, bone):
    """Debrum: tubo facetado seguindo as bordas abertas da roupa (gola, mangas)."""
    # borda como fica depois do relaxamento (sem espessura, dobras nem armadura)
    off = [m for m in src.modifiers if m.type in ('SOLIDIFY', 'DISPLACE', 'ARMATURE') and m.show_viewport]
    for m in off:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_mesh(src.evaluated_get(dg).to_mesh())
    src.evaluated_get(dg).to_mesh_clear()
    for m in off:
        m.show_viewport = True
    bm.normal_update()
    edges = [e for e in bm.edges if e.is_boundary and all(select(v.co) for v in e.verts)]
    out = bmesh.new()
    vmap = {}
    for e in edges:
        vs = []
        for v in e.verts:
            if v.index not in vmap:
                vmap[v.index] = out.verts.new(v.co + v.normal * 0.0035)
            vs.append(vmap[v.index])
        out.edges.new(vs)
    bm.free()
    # suaviza o laço (a borda recortada é serrilhada)
    for _ in range(8):
        new = {}
        for v in out.verts:
            nb = [e.other_vert(v) for e in v.link_edges]
            if len(nb) == 2:
                new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
        for v, co in new.items():
            v.co = co
    ob = outfit._mesh_object(name, out, mat, coll)
    ob.modifiers.new('Tubo', 'SKIN')
    for sv in ob.data.skin_vertices[0].data:
        sv.radius = (radius, radius)
    S.bake_mesh(ob, keep_types=())
    return S.bind_rigid(flatten(ob), rig, bone)


camisa = outfit.garment(human, 'Camisa', jersey_keep, offset=0.03, thickness=0.006, mat=camisa_m, subdiv=0,
                        wrinkle=0.006, wrinkle_size=0.12, hem=(reg['hip'] + 0.02, 0.12, 0.03), relax=4,
                        snap=jersey_snap)
S.facet(camisa, ratio=0.3)
trim(camisa, 'Gola', lambda co: co.z > reg['neck'] - 0.12 and abs(co.x) < 0.12, 0.0055, gola_m, 'spine01')
for side in ('L', 'R'):
    sx_ = float(J[f'upperarm01.{side}____head'][0])
    trim(camisa, f'Punho{side}', lambda co, s=sx_: co.x * s > 0 and abs(co.x) > sleeve_x - 0.06 and co.z > reg['chest'] - 0.15,
         0.0055, gola_m, f'upperarm02.{side}')

if part == 'corpo':
    knee_z = reg['knee']
    bermuda = outfit.garment(human, 'Bermuda', lambda c: (knee_z - 0.02 < c.z < reg['waist'] + 0.02) and abs(c.x) < 0.25,
                             offset=0.022, thickness=0.006, mat=bermuda_m, subdiv=0, wrinkle=0.01, wrinkle_size=0.1, relax=4)
    S.facet(bermuda, ratio=0.3)
    for ob in outfit.cargo_pockets(human, bermuda_m, coll):
        flatten(ob)
    # lama seca nas canelas e pés (casca fina, borda irregular)
    lama = outfit.garment(human, 'Lama',
                          lambda c: c.z < reg['ankle'] + 0.18 + 0.06 * math.sin(c.x * 90) + 0.04 * math.sin(c.y * 70),
                          offset=0.0015, thickness=0.001, mat=lama_m, subdiv=0, wrinkle=0.0, smooth_iter=1)
    S.facet(lama, ratio=0.4)
    # tornozeleiras de contas
    for side in ('L', 'R'):
        band, pos, axis, rad = outfit.body_band(human, f'Tornozeleira{side}', f'lowerleg02.{side}____head', f'foot.{side}____head',
                                                0.85, 0.004, 0.012, corda_m, coll, f'lowerleg02.{side}')
        flatten(band)
        for k in range(7):
            a = k / 7 * math.pi * 2
            ortho = axis.orthogonal().normalized()
            d = Matrix.Rotation(a, 3, axis) @ ortho
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.007)
            bmesh.ops.translate(bm, vec=pos + d * (rad + 0.006), verts=bm.verts)
            S.bind_rigid(outfit._mesh_object(f'Conta{side}{k}', bm, conta_m, coll), rig, f'lowerleg02.{side}')

    # lados do corpo: sinal de x do lado esquerdo e do direito
    sgn_l = 1.0 if J['upperarm01.L____head'][0] > 0 else -1.0
    sgn_r = -sgn_l
    torso = V[(np.abs(V[:, 0]) < 0.05)]

    def front_back(z):
        ring = torso[np.abs(torso[:, 2] - z) < 0.02]
        return float(ring[:, 1].min()), float(ring[:, 1].max())

    front_y, back_y = front_back(reg['chest'])

    # cordão por cima da camisa, na altura do quadril
    belt_z = reg['hip'] + 0.04
    ring = V[(np.abs(V[:, 2] - belt_z) < 0.012) & (np.abs(V[:, 0]) < 0.22)]
    cx, cy = float(ring[:, 0].mean()), float(ring[:, 1].mean())
    rx = float(np.abs(ring[:, 0] - cx).max()) + 0.05
    ry = float(np.abs(ring[:, 1] - cy).max()) + 0.05
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, segments=14, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, ry, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, belt_z), verts=bm.verts)
    cinto = outfit._mesh_object('Cordao', bm, cordao_m, coll)
    cinto.modifiers.new('Tubo', 'SKIN')
    for sv in cinto.data.skin_vertices[0].data:
        sv.radius = (0.007, 0.007)
    S.bake_mesh(cinto, keep_types=())
    S.bind_rigid(flatten(cinto), rig, 'spine05')

    # bolsa de lona a tiracolo: alça do ombro esquerdo até o quadril direito
    bag_c = Vector((cx + sgn_r * (rx + 0.02), cy + ry * 0.55, belt_z - 0.11))  # atrás do quadril, fora do braço
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.055, 0.2, 0.17), verts=bm.verts)
    bmesh.ops.translate(bm, vec=bag_c, verts=bm.verts)
    flap = bmesh.ops.create_cube(bm, size=1.0)['verts']
    bmesh.ops.scale(bm, vec=(0.066, 0.21, 0.08), verts=flap)
    bmesh.ops.translate(bm, vec=bag_c + Vector((sgn_r * 0.006, 0, 0.065)), verts=flap)
    bag = outfit._mesh_object('Bolsa', bm, lona_m, coll)
    b = bag.modifiers.new('Bevel', 'BEVEL')
    b.width = 0.03
    b.segments = 2
    S.bake_mesh(bag, keep_types=())
    S.bind_rigid(flatten(bag), rig, 'spine05')

    sh_l = Vector(J['upperarm01.L____head'])
    sx_top = sh_l.x * 0.7
    near = V[(np.abs(V[:, 0] - sx_top) < 0.02)]
    sh_top = float(near[near[:, 2] < reg['neck'] + 0.02][:, 2].max())
    mid_y = (front_y + back_y) / 2

    def surf_y(x, z, front):
        x = max(-0.12, min(0.12, x))  # fora do tronco, usa a borda do tronco
        sel = V[(np.abs(V[:, 0] - x) < 0.03) & (np.abs(V[:, 2] - z) < 0.03)]
        sel = sel[sel[:, 1] < mid_y] if front else sel[sel[:, 1] > mid_y]
        return float(sel[:, 1].min()) if front else float(sel[:, 1].max())

    bag_top = bag_c + Vector((0, 0, 0.1))
    sh_pt = Vector((sx_top, mid_y, sh_top + 0.04))
    # a alça cruza o peito, contorna a cintura rente ao corpo (por dentro do braço) e chega na bolsa
    side_x = cx + sgn_r * (rx - 0.035)
    front_pts, back_pts = [], []
    for t in (0.2, 0.42, 0.64):
        q = sh_pt.lerp(Vector((side_x, 0, belt_z + 0.06)), t)
        front_pts.append(Vector((q.x, surf_y(q.x, q.z, True) - (0.045 + 0.02 * t), q.z)))
        back_pts.append(Vector((q.x, surf_y(q.x, q.z, False) + (0.06 + 0.02 * t), q.z)))
    front_pts.append(Vector((side_x, cy - ry * 0.45, belt_z + 0.05)))
    front_pts.append(bag_top + Vector((0, -0.05, 0)))
    back_pts.append(bag_top + Vector((0, 0.05, 0)))
    pts = list(reversed(front_pts)) + [sh_pt] + back_pts
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    for k in range(len(vs) - 1):
        bm.edges.new((vs[k], vs[k + 1]))
    strap = outfit._mesh_object('AlcaBolsa', bm, lona_m, coll)
    strap.modifiers.new('Tubo', 'SKIN')
    for sv in strap.data.skin_vertices[0].data:
        sv.radius = (0.015, 0.005)
    sub = strap.modifiers.new('Suave', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    S.bake_mesh(strap, keep_types=())
    S.bind_rigid(flatten(strap), rig, 'spine03')

    # remo nas costas: pá para cima atrás do ombro direito, cabo descendo ao quadril esquerdo
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.017, radius2=0.017, depth=0.6)
    bmesh.ops.translate(bm, vec=(0, 0, -0.05), verts=bm.verts)
    knob = bmesh.ops.create_cube(bm, size=1.0)['verts']
    bmesh.ops.scale(bm, vec=(0.07, 0.03, 0.03), verts=knob)
    bmesh.ops.translate(bm, vec=(0, 0, -0.36), verts=knob)
    blade = bmesh.ops.create_cube(bm, size=1.0)['verts']
    bmesh.ops.scale(bm, vec=(0.12, 0.024, 0.36), verts=blade)
    bmesh.ops.translate(bm, vec=(0, 0, 0.42), verts=blade)
    tip = [v for v in blade if v.co.z > 0.5]
    bmesh.ops.scale(bm, vec=(0.8, 1, 1), verts=tip, space=Matrix.Translation((0, 0, -0.6)))
    neck_b = [v for v in blade if v.co.z < 0.3]
    bmesh.ops.scale(bm, vec=(0.45, 1, 1), verts=neck_b, space=Matrix.Translation((0, 0, -0.24)))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(sgn_r * math.radians(20), 3, 'Y'))
    bmesh.ops.translate(bm, vec=(0.0, back_y + 0.085, reg['chest'] - 0.06), verts=bm.verts)
    remo = outfit._mesh_object('Remo', bm, madeira_m, coll)
    flatten(remo)
    S.bind_rigid(remo, rig, 'spine03')
    # amarração do remo na alça
    for k, t in enumerate((0.0, 0.32)):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.026, radius2=0.026, depth=0.03)
        bmesh.ops.translate(bm, vec=(0, 0, -0.1 + t), verts=bm.verts)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(sgn_r * math.radians(20), 3, 'Y'))
        bmesh.ops.translate(bm, vec=(0.0, back_y + 0.085, reg['chest'] - 0.06), verts=bm.verts)
        S.bind_rigid(flatten(outfit._mesh_object(f'Amarra{k}', bm, cordao_m, coll)), rig, 'spine03')

    # baladeira enfiada no cordão, na frente do quadril esquerdo
    bx = cx + sgn_l * 0.1
    by = cy - ry - 0.012
    bm = bmesh.new()
    for (dx, dz, rot, ln) in ((0, -0.045, 0, 0.09), (-0.026, 0.03, -0.5, 0.08), (0.026, 0.03, 0.5, 0.08)):
        piece = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.012, radius2=0.01, depth=ln)['verts']
        bmesh.ops.rotate(bm, verts=piece, cent=(0, 0, 0), matrix=Matrix.Rotation(rot, 3, 'Y'))
        bmesh.ops.translate(bm, vec=(bx + dx, by, belt_z + dz), verts=piece)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(bx, by, belt_z), matrix=Matrix.Rotation(sgn_l * math.radians(-12), 3, 'Y'))
    sling = flatten(outfit._mesh_object('Baladeira', bm, madeira_m, coll))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.1, 0.005, 0.005), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(bx, by - 0.006, belt_z + 0.064), verts=bm.verts)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(bx, by, belt_z), matrix=Matrix.Rotation(sgn_l * math.radians(-12), 3, 'Y'))
    S.bind_rigid(flatten(outfit._mesh_object('BaladeiraElastico', bm, borracha_m, coll)), rig, 'spine05')
    S.bind_rigid(sling, rig, 'spine05')

# --- cabelo liso, preto, franja reta; preso na nuca com o pano vermelho ----------
import hair as H  # noqa: E402

ring = V[(np.abs(V[:, 2] - eye_z - 0.02) < 0.01) & (np.abs(V[:, 0]) < 0.02)]
hair_c = Vector((0.0, float(ring[:, 1].min() + ring[:, 1].max()) / 2, eye_z + 0.015))
scalp = H.Scalp(V[V[:, 2] > eye_z - 0.1], hair_c, radius=0.17)
fringe_z = eye_z + 0.04
nape_z = eye_z - 0.085


def back_y(z):
    sel = V[(np.abs(V[:, 0]) < 0.04) & (np.abs(V[:, 2] - z) < 0.015)]
    return float(sel[:, 1].max()) if len(sel) else head_c.y


nape = Vector((0.0, back_y(nape_z) + 0.018, nape_z))
locks = []
# franja: corte reto um dedo acima das sobrancelhas, caindo um pouco nas laterais
for k, x in enumerate(np.linspace(-0.066, 0.066, 13)):
    x = float(x)
    zc = fringe_z - 0.012 * (abs(x) / 0.066) ** 2
    tip = S.surface_point(V, x, zc) or Vector((x, eye_y - 0.02, zc))
    start = Vector((x * 0.25, 0.02, 1.0))
    mid = Vector((x * 4, -1.0, 1.1))
    pts, nrm = scalp.path([start, mid, tip - hair_c], lift=0.004 + 0.0015 * (k % 2), steps=5)
    locks.append(H.lock(f'Franja{k}', pts, nrm, [0.017] * len(pts), 0.004, cabelo_m, coll, taper_tip=False))
# laterais e trás: do topo, por cima da orelha, até o nó na nuca
for side in (-1, 1):
    for k, phi in enumerate(np.linspace(62, 174, 12)):
        phi = float(phi)
        start = H.az(side * phi, 3.2) + Vector((0, 0.15, 0))
        mid = H.az(side * phi, 0.25 if phi < 110 else -0.2)
        end = nape + Vector((side * 0.012, 0, 0)) - hair_c
        pts, nrm = scalp.path([start, mid, end], lift=0.004 + 0.002 * (k % 3), steps=5)
        w = [0.026 - 0.01 * (i / (len(pts) - 1)) for i in range(len(pts))]
        locks.append(H.lock(f'Mecha{side}_{k}', pts, nrm, w, 0.0045, cabelo_m, coll))
# rabo: cai reto pelas costas até a altura das escápulas
tail_end = reg['chest'] - 0.06
for k, dx in enumerate(np.linspace(-0.018, 0.018, 5)):
    st = nape + Vector((float(dx), 0.004 * (k % 2), 0.0))
    # abaixo do pescoço o rabo passa por fora da camisa
    gap = lambda z, k=k: back_y(z) + (0.014 if z > reg['neck'] else 0.048) + 0.004 * (k % 2)
    pts, nrm = H.hanging(st, Vector((0, 1, 0)), tail_end - 0.02 * (k % 2), gap, 0.0, steps=9,
                         sway=(float(dx) * 0.6, float(dx) * 4))
    pts, nrm = [st] + pts, [Vector((0, 1, 0))] + nrm
    w = [0.026 - 0.012 * (i / (len(pts) - 1)) for i in range(len(pts))]
    locks.append(H.lock(f'Rabo{k}', pts, nrm, w, 0.006, cabelo_m, coll))
# touca rente ao couro cabeludo (tapa a pele entre as mechas)
touca = outfit.garment(human, 'ToucaCabelo',
                       lambda c: (c - head_c).length < 0.16 and c.z > nape_z - 0.01
                       and not (c.y < eye_y + 0.075 and c.z < fringe_z + 0.012),
                       offset=0.004, thickness=0.002, mat=cabelo_m, subdiv=0, wrinkle=0.0, smooth_iter=3)
S.facet(touca, ratio=0.35)

# mechas: peso na cabeça, o rabo passa para a parte alta das costas abaixo da nuca
for ob in locks:
    ob.parent = rig
    vh = ob.vertex_groups.new(name='head')
    vs = ob.vertex_groups.new(name='spine01')
    for v in ob.data.vertices:
        t = max(0.0, min(1.0, (nape.z - v.co.z) / 0.08))
        vh.add([v.index], 1.0 - t, 'REPLACE')
        vs.add([v.index], t, 'REPLACE')
    ob.modifiers.new('Armature', 'ARMATURE').object = rig

# pano vermelho amarrando o rabo
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=8, radius1=0.024, radius2=0.022, depth=0.03)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-15), 3, 'X'))
bmesh.ops.translate(bm, vec=nape + Vector((0, 0.006, -0.025)), verts=bm.verts)
band = outfit._mesh_object('PanoRabo', bm, pano_m, coll)
band.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.008
S.bake_mesh(band, keep_types=())
S.bind_rigid(flatten(band), rig, 'head')
for k, (dx, ry) in enumerate(((0.02, 0.35), (0.032, 0.8))):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.022, 0.005, 0.075), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, -0.035), verts=bm.verts)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ry, 3, 'Y'))
    bmesh.ops.translate(bm, vec=nape + Vector((dx, 0.03, -0.03)), verts=bm.verts)
    S.bind_rigid(flatten(outfit._mesh_object(f'PontaPano{k}', bm, pano_m, coll)), rig, 'spine01')

# sobrancelhas: fita fina e contínua, mais grossa perto do nariz
for side in (-1, 1):
    pts, nrm = [], []
    for t in np.linspace(0, 1, 9):
        t = float(t)
        x = side * (0.012 + t * 0.04)
        z = eye_z + 0.021 + 0.003 * math.sin(math.pi * t) - 0.003 * t
        p = S.surface_point(V, x, z)
        if p is not None:
            pts.append(p + Vector((0, -0.0012, 0)))
            nrm.append((p - hair_c).normalized())
    w = [0.0062 - 0.003 * (i / (len(pts) - 1)) for i in range(len(pts))]
    S.bind_rigid(H.lock(f'Sobrancelha{side}', pts, nrm, w, 0.0012, cabelo_m, coll), rig, 'head')

S.facet(body, ratio=0.3)

# --- pose: atenta, peso numa perna ----------------------------------------------
pose.relaxed_stance(rig, arm_out_deg=9, elbow_bend_deg=18)
pose.rotate_global(rig, 'head', (0, 0, 1), 6)
pose.rotate_global(rig, 'neck01', (1, 0, 0), -3)
pose.curl_fingers(rig, 'R', degrees=30, thumb=10)
pose.curl_fingers(rig, 'L', degrees=30, thumb=10)

# --- estúdio --------------------------------------------------------------------
world = bpy.data.worlds.new('Estudio')
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.07, 0.075, 0.075, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
bpy.context.active_object.data.materials.append(M.get('plastic', color=(0.09, 0.095, 0.09), name='FundoLP', dirt=0.0))
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 6, 15), rotation=(math.radians(90), 0, 0))
bpy.context.active_object.data.materials.append(bpy.data.materials['FundoLP'])
R.add_area((-2.2, -3.0, 3.0), (0, 0, 1.1), energy=420, size=2.0, color=(1.0, 0.9, 0.78), name='Key')
R.add_area((2.6, -2.0, 1.4), (0, 0, 0.9), energy=110, size=3.0, color=(0.75, 0.85, 1.0), name='Fill')
R.add_area((1.4, 2.8, 2.6), (0, 0, 1.3), energy=450, size=1.2, color=(0.8, 0.9, 1.0), name='Rim')

bpy.context.view_layer.update()
hc = rig.matrix_world @ rig.pose.bones['head'].head
FRAMES = {
    'rosto': ((0, -1.45, hc.z + 0.05), (0, 0, hc.z + 0.02), 85),
    'corpo': ((0, -6.6, 0.98), (0, 0, 0.82), 70),
}
cp, ct, lens = FRAMES[part]
cam = R.add_camera(cp, ct, lens=lens)
cam.data.sensor_fit = 'VERTICAL'
cam.data.sensor_height = 24

os.makedirs(out_dir, exist_ok=True)
if '--diag' in args:
    # verificação: pele atravessando roupa, peças afundadas, poses de jogo
    import diagnostics as D

    def fingers(r):
        pose.curl_fingers(r, 'R', degrees=30, thumb=10)
        pose.curl_fingers(r, 'L', degrees=30, thumb=10)
    D.run(rig, body, out_dir, 'jaci', after_pose=fingers,
          poses=args[args.index('--poses') + 1].split(',') if '--poses' in args else None)
    sys.exit(0)
angles = {'frente': 0, 'tres_quartos': -35, 'perfil': -90, 'costas': 180}
for name in views:
    rig.rotation_euler = (0, 0, math.radians(angles[name]))
    bpy.context.view_layer.update()
    R.render_to(os.path.join(out_dir, f'jaci_lp_{part}_{name}.png'))
rig.rotation_euler = (0, 0, 0)

if fbx_path:
    import export
    export.export_character_fbx(rig, fbx_path, mesh_name='SK_Jaci')
