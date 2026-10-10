"""Tião estilizado (low-poly soturno, linha Hurtworld), pronto para jogo.

Inspiração: Belchior (bigode grosso e caído, cabelo cheio e cacheado) +
Domingos Montagner (rosto rústico, queixo forte, barba grisalha, olhar pesado),
com o figurino da ficha aprovada (docs/concept/approved/char_tiao.webp).

Uso:
  python art/blender/characters/tiao_lowpoly.py -- <saida> [--part rosto|corpo]
         [--views frente,tres_quartos,perfil,costas] [--samples N] [--blend] [--fbx caminho.fbx]
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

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
save_blend = '--blend' in args

R.reset_scene()
RES = {'rosto': (1000, 1000), 'corpo': (900, 1500), 'mao': (800, 800)}[part]
R.setup_cycles(samples=samples, resolution=RES, denoise=True, look='AgX - Medium High Contrast')
coll = bpy.context.scene.collection

# --- corpo com personalidade ----------------------------------------------
human = mhuman.build_human(
    'Tiao', gender=1.0, age=54, muscle=0.66, weight=0.5, height=0.55,
    race={'african': 0.3, 'caucasian': 0.5, 'asian': 0.2},
    details={
        # olhar pesado: sobrancelha baixa, olhos fundos, olheiras
        'eyebrows/eyebrows-trans-down': 0.5,
        'eyebrows/eyebrows-angle-down': 0.3,
        'forehead/forehead-nubian-decr|incr': 0.4,
        'eyes/l-eye-push1-in': 0.4, 'eyes/r-eye-push1-in': 0.4,
        'eyes/l-eye-bag-incr': 0.6, 'eyes/r-eye-bag-incr': 0.6,
        'eyes/l-eye-scale-decr': 0.15, 'eyes/r-eye-scale-decr': 0.15,
        # nariz grande e marcado
        'nose/nose-scale-horiz-decr|incr': 0.35,
        'nose/nose-volume-decr|incr': 0.55,
        'nose/nose-hump-decr|incr': 0.5,
        'nose/nose-point-width-decr|incr': 0.3,
        'nose/nose-flaring-decr|incr': 0.3,
        # rosto longo, queixo forte e largo
        'head/head-scale-vert-decr|incr': 0.25,
        'head/head-square': 0.5,
        'chin/chin-prominent-decr|incr': 0.5,
        'chin/chin-width-decr|incr': 0.45,
        'chin/chin-height-decr|incr': 0.25,
        'cheek/l-cheek-bones-decr|incr': 0.5, 'cheek/r-cheek-bones-decr|incr': 0.5,
        'cheek/l-cheek-volume-decr|incr': -0.35, 'cheek/r-cheek-volume-decr|incr': -0.35,
        # boca cansada
        'mouth/mouth-angles-down': 0.35,
        'mouth/mouth-laugh-lines-out': 0.5,
        'mouth/mouth-lowerlip-volume-decr|incr': 0.2,
        # orelhas e mãos/pés grandes (proporção estilizada)
        'ears/l-ear-scale-decr|incr': 0.3, 'ears/r-ear-scale-decr|incr': 0.3,
        'armslegs/l-hand-scale-decr|incr': 0.45, 'armslegs/r-hand-scale-decr|incr': 0.45,
        'armslegs/l-hand-fingers-diameter-decr|incr': 0.4, 'armslegs/r-hand-fingers-diameter-decr|incr': 0.4,
        'armslegs/l-foot-scale-decr|incr': 0.25, 'armslegs/r-foot-scale-decr|incr': 0.25,
        'armslegs/l-lowerarm-muscle-decr|incr': 0.5, 'armslegs/r-lowerarm-muscle-decr|incr': 0.5,
        'armslegs/l-upperarm-muscle-decr|incr': 0.4, 'armslegs/r-upperarm-muscle-decr|incr': 0.4,
        'neck/neck-scale-horiz-decr|incr': 0.4,
    },
    # cara de repouso: olhar apertado de sol, testa um pouco franzida, boca firme
    expression={
        'eye-left-slit': 0.3, 'eye-right-slit': 0.3,
        'eyebrows-left-down': 0.25, 'eyebrows-right-down': 0.25,
        'eyebrows-left-inner-up': 0.2, 'eyebrows-right-inner-up': 0.15,
        'mouth-compression': 0.2, 'mouth-depression': 0.12,
        'nose-left-elevation': 0.08,
    },
)
body, rig = human['body'], human['rig']
J = human['joints']
V = human['verts'][sorted(human['remap'].keys())]  # só a pele do corpo
reg = mhuman.body_regions(human)
eye_z = float(J['eye.L____head'][2])
eye_y = float(J['eye.L____head'][1])
lower_lip = Vector(J['oris01____head'])      # lábio de baixo
upper_lip_z = float(J['oris05____head'][2])  # lábio de cima
nose_base_z = float(J['oris06____head'][2])  # base do nariz
mouth_z = (upper_lip_z + lower_lip.z) / 2 + 0.004
chin = Vector(J['jaw____tail'])
top = float(V[:, 2].max())
head_c = Vector((0.0, float(V[V[:, 2] > top - 0.1][:, 1].mean()), top - 0.11))

S.store_rest(body)
body.data.materials.append(M.skin_lp(color=(0.13, 0.066, 0.038), name='PeleTiaoLP', lm=S.face_landmarks(J, V), age=1.0))
human['eyes'].data.materials.append(M.get('eye'))
human['teeth'].data.materials.append(M.get('plastic', color=(0.5, 0.45, 0.36), name='DentesLP', dirt=0.1))

# --- materiais pintados (baixa frequência) -------------------------------
xadrez = M.get('plaid', colors=((0.15, 0.1, 0.062), (0.055, 0.036, 0.024), (0.32, 0.12, 0.045)), scale=13.0, name='XadrezLP', dirt=0.35, fade=0.06, sheen=0.0)
calca = M.get('flat', color=(0.032, 0.03, 0.017), name='CalcaLP', rough=0.9, var=0.25, mud=(0.06, 0.042, 0.026), mud_z=0.62)
remendo = M.get('flat', color=(0.075, 0.037, 0.018), name='RemendoLP', rough=0.9, var=0.3)
lona = M.get('flat', color=(0.024, 0.027, 0.012), name='LonaLP', rough=0.9, var=0.25)
couro = M.get('leather', color=(0.14, 0.06, 0.025), name='CouroLP', wear=0.5)
couro_preto = M.get('leather', color=(0.02, 0.02, 0.02), name='CouroPretoLP', wear=0.2)
borracha = M.get('flat', color=(0.018, 0.018, 0.017), name='BotaLP', rough=0.45, var=0.2, speck_color=(0.06, 0.045, 0.03), speck=0.25, scale=25.0,
                 mud=(0.07, 0.05, 0.03), mud_z=0.075)
sola = M.get('flat', color=(0.045, 0.032, 0.02), name='SolaLamaLP', rough=0.95, var=0.3)
metal = M.get('flat', color=(0.03, 0.03, 0.032), name='MetalLP', rough=0.5, var=0.2)
arma = M.get('metal', color=(0.06, 0.06, 0.065), name='ArmaLP', rust=0.1)
bone_tecido = M.get('flat', color=(0.26, 0.22, 0.145), name='BoneLP', rough=0.9, var=0.3)
estampa = M.get('plastic', color=(0.04, 0.06, 0.13), name='EstampaLP', dirt=0.2)
madeira = M.get('flat', color=(0.11, 0.065, 0.035), name='CajadoLP', rough=0.85, var=0.3)
cabelo = M.get('flat', color=(0.022, 0.02, 0.019), name='CabeloLP', rough=0.75, speck_color=(0.2, 0.19, 0.18), speck=0.22, scale=40.0)
cabelo_gris = M.get('flat', color=(0.04, 0.037, 0.034), name='BarbaLP', rough=0.85, var=0.4, speck_color=(0.15, 0.145, 0.14), speck=0.42, scale=350.0)
bigode = M.get('flat', color=(0.016, 0.015, 0.014), name='BigodeLP', rough=0.7, speck_color=(0.16, 0.15, 0.14), speck=0.1, scale=60.0)


def flatten(ob, ratio=None):
    if ob.type != 'MESH':
        return ob
    if ratio:
        S.facet(ob, ratio=ratio, first=False)
    else:
        for m in list(ob.modifiers):
            if m.type == 'SUBSURF':
                ob.modifiers.remove(m)
        for p in ob.data.polygons:
            p.use_smooth = False
    return ob


# --- roupas -----------------------------------------------------------------
sleeve_x = reg['shoulder_x'] + (reg['elbow_x'] - reg['shoulder_x']) * 0.42
chest_y = float(J['spine02____head'][1])


def shirt_keep(c):
    if c.z > reg['neck'] - 0.005 or c.z < reg['hip'] + 0.01 or abs(c.x) > sleeve_x:
        return False
    v0 = reg['chest'] + 0.2
    return not (c.y < chest_y - 0.03 and c.z > v0 and abs(c.x) < 0.01 + (c.z - v0) * 0.55)


# camisa por fora da calça: folga maior que a da calça (0.02) para não brigarem na cintura
camisa = outfit.garment(human, 'Camisa', shirt_keep, offset=0.027, thickness=0.006, mat=xadrez, subdiv=0,
                        wrinkle=0.004, wrinkle_size=0.12, hem=(reg['hip'] + 0.04, 0.09, 0.025), relax=3)
S.facet(camisa, ratio=0.3)
if part == 'corpo':
    calca_ob = outfit.garment(human, 'Calca', lambda c: (reg['ankle'] + 0.2 < c.z < reg['waist'] + 0.02) and abs(c.x) < 0.25,
                              offset=0.02, thickness=0.006, mat=calca, subdiv=0, wrinkle=0.008, wrinkle_size=0.12, relax=4)
    S.facet(calca_ob, ratio=0.3)
    knee_r = Vector(J['lowerleg01.R____head'])
    patch = outfit.garment(human, 'RemendoJoelho', lambda c: (c - knee_r).length < 0.07 and c.y < knee_r.y,
                           offset=0.026, thickness=0.004, mat=remendo, subdiv=0, wrinkle=0.0, smooth_iter=4)
    S.facet(patch, ratio=0.4)
    for side in ('L', 'R'):
        for ob in outfit.galocha(human, side, borracha, sola, coll):
            ob.data.update()
    outfit.hide_body_region(body, 'pes', lambda co: co.z < reg['ankle'] + 0.24)
    for ob in outfit.cargo_pockets(human, calca, coll):
        flatten(ob)
    for ob in outfit.mochila(human, lona, couro, metal, coll, rope=False):
        flatten(ob)
    for ob in outfit.holster(human, couro, arma, coll):
        flatten(ob)
    for ob in outfit.wrist_watch(human, couro_preto, arma, M.get('glass_dirty'), coll, side='L'):
        flatten(ob)

for ob in outfit.bone_cap(human, bone_tecido, estampa, coll):
    if ob.name.startswith('BoneCopa'):
        S.facet(ob, ratio=0.35, first=False)
    else:
        flatten(ob)
cap_base = outfit.cap_base_z(human)

# --- pelos esculpidos -------------------------------------------------------
rnd = random.Random(1852)

# cabelo cheio e cacheado saindo por baixo do boné (laterais e nuca)
hair_blobs = []
for v in body.data.vertices:
    co, n = v.co, v.normal
    if (co - head_c).length > 0.16 or co.y < eye_y + 0.035:
        continue
    back = co.y > head_c.y + 0.03
    if co.z > cap_base(co.y) + 0.02 or co.z < eye_z - (0.11 if back else 0.07):
        continue
    if co.z < eye_z - 0.03 and co.y < head_c.y + 0.02:
        continue  # deixa o rosto livre
    if rnd.random() > 0.38:
        continue
    lower = max(0.0, min(1.0, (cap_base(co.y) - co.z) / 0.1))
    r = 0.009 + 0.008 * rnd.random() + 0.004 * lower
    c = co + n * (0.004 + 0.008 * lower) + Vector((0, 0.003, -0.003 * lower))
    hair_blobs.append((c, r, (1.0, 1.0, 0.85)))
hair = S.blob_mesh('Cabelo', hair_blobs, cabelo, coll, voxel=0.0055, smooth=2, ratio=0.3, seed=3)
S.bind_rigid(hair, rig, 'head')

# bigode à Belchior: grosso, da base do nariz até a linha da boca, caindo além dos cantos
must_blobs = []
for row, (dz, k) in enumerate(((0.0, 1.0), (0.0065, 0.85), (-0.004, 0.7))):
    for t in np.linspace(-1, 1, 19):
        t = float(t)
        x = t * 0.036
        droop = 0.03 * max(0.0, abs(t) - 0.45) / 0.55
        z = upper_lip_z + 0.001 + dz - droop
        p = S.surface_point(V, x, z)
        if p is None:
            continue
        r = 0.0095 * k * (1 - 0.25 * abs(t))
        must_blobs.append((p + Vector((0, -0.0055 - 0.002 * (1 - abs(t)), 0)), r, (1.3, 0.8, 0.95)))
mustache = S.blob_mesh('Bigode', must_blobs, bigode, coll, voxel=0.0026, smooth=3, ratio=0.45, seed=5)
S.bind_rigid(mustache, rig, 'head')

# sobrancelhas grossas
brow_blobs = []
for side in (-1, 1):
    for t in np.linspace(0, 1, 8):
        x = side * (0.012 + float(t) * 0.042)
        z = eye_z + 0.021 + 0.005 * math.sin(math.pi * t) - 0.005 * t
        p = S.surface_point(V, x, z)
        if p is not None:
            brow_blobs.append((p + Vector((0, -0.0045, 0)), 0.0078 * (1 - 0.3 * t), (1.4, 0.8, 0.75)))
brows = S.blob_mesh('Sobrancelhas', brow_blobs, bigode, coll, voxel=0.0022, smooth=2, ratio=0.5, seed=7)
S.bind_rigid(brows, rig, 'head')


# barba rala grisalha: casca fina no maxilar e no queixo
def beard_keep(c):
    if c.y > eye_y + 0.08 or (c - head_c).length > 0.19 or c.z < chin.z - 0.012:
        return False
    edge = 0.004 * math.sin(c.x * 150) + 0.003 * math.sin(c.y * 210)  # borda irregular, barba por fazer
    if abs(c.x) < 0.04:
        return c.z < lower_lip.z - 0.006 + edge  # queixo, abaixo do lábio inferior
    return c.z < eye_z - 0.065 + edge  # maxilar e bochecha baixa


barba = outfit.garment(human, 'Barba', beard_keep, offset=0.0012, thickness=0.0015, mat=cabelo_gris, subdiv=0,
                       wrinkle=0.001, wrinkle_size=0.01, smooth_iter=4)
S.facet(barba, ratio=0.35)

# o corpo só é facetado depois de recortar roupas e barba dele
S.facet(body, ratio=0.3)

# --- pose -------------------------------------------------------------------
pose.relaxed_stance(rig, arm_out_deg=10, elbow_bend_deg=14)
pose.rotate_global(rig, 'head', (0, 0, 1), -4)
pose.rotate_global(rig, 'neck01', (1, 0, 0), 4)
pose.rotate_global(rig, 'upperarm01.R', (1, 0, 0), -10)
pose.curl_fingers(rig, 'R', degrees=60, thumb=30)
pose.curl_fingers(rig, 'L', degrees=28, thumb=10)
if part in ('corpo', 'mao'):
    hand = pose.hand_point(rig, 'R')
    base = Vector((hand.x - 0.07, hand.y - 0.06, 0.0))
    staff = outfit.cajado(madeira, coll, base, base + (hand - base).normalized() * 1.32)
    flatten(staff)
    staff.parent = rig

# --- estúdio soturno --------------------------------------------------------
world = bpy.data.worlds.new('Estudio')
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.07, 0.075, 0.075, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
bpy.context.active_object.data.materials.append(M.get('plastic', color=(0.09, 0.095, 0.09), name='FundoLP', dirt=0.0))
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 6, 15), rotation=(math.radians(90), 0, 0))
bpy.context.active_object.data.materials.append(bpy.data.materials['FundoLP'])
R.add_area((-2.2, -3.0, 3.0), (0, 0, 1.2), energy=450, size=2.0, color=(1.0, 0.9, 0.78), name='Key')
R.add_area((2.6, -2.0, 1.4), (0, 0, 1.0), energy=110, size=3.0, color=(0.75, 0.85, 1.0), name='Fill')
R.add_area((1.4, 2.8, 2.6), (0, 0, 1.4), energy=480, size=1.2, color=(0.8, 0.9, 1.0), name='Rim')

bpy.context.view_layer.update()
hc = rig.matrix_world @ rig.pose.bones['head'].head
FRAMES = {
    'rosto': ((0, -1.5, hc.z + 0.06), (0, 0, hc.z + 0.02), 85),
    'corpo': ((0, -6.6, 0.98), (0, 0, 0.92), 70),
    'mao': None,
}
if part == 'mao':
    hp = pose.hand_point(rig, 'R')
    FRAMES['mao'] = ((hp.x - 0.35, hp.y - 0.9, hp.z + 0.15), (hp.x, hp.y, hp.z), 85)
cp, ct, lens = FRAMES[part]
cam = R.add_camera(cp, ct, lens=lens)
cam.data.sensor_fit = 'VERTICAL'
cam.data.sensor_height = 24

os.makedirs(out_dir, exist_ok=True)
if '--diag' in args:
    # verificação: pele atravessando roupa, peças afundadas, poses de jogo
    import diagnostics as D

    def fingers(r):
        pose.curl_fingers(r, 'R', degrees=60, thumb=30)
        pose.curl_fingers(r, 'L', degrees=28, thumb=10)
    if part in ('corpo', 'mao'):
        staff.hide_render = True
    D.run(rig, body, out_dir, 'tiao', after_pose=fingers,
          poses=args[args.index('--poses') + 1].split(',') if '--poses' in args else None)
    sys.exit(0)
angles = {'frente': 0, 'tres_quartos': -35, 'perfil': -90, 'costas': 180}
for name in views:
    rig.rotation_euler = (0, 0, math.radians(angles[name]))
    bpy.context.view_layer.update()
    R.render_to(os.path.join(out_dir, f'tiao_lp_{part}_{name}.png'))
rig.rotation_euler = (0, 0, 0)

if save_blend:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'tiao_lowpoly.blend'))
if fbx_path:
    import export
    if part == 'corpo':
        export.export_prop_fbx(staff, os.path.join(os.path.dirname(fbx_path), 'SM_Cajado.fbx'))
    export.export_character_fbx(rig, fbx_path)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.splitext(fbx_path)[0] + '_export.blend')
