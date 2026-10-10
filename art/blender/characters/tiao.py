"""Tião (Sebastião Ferreira), 52 anos. Referência: docs/concept/approved/char_tiao.webp

Uso (Blender 4.2 como módulo Python ou blender -b):
  python art/blender/characters/tiao.py -- <pasta_saida> [--part corpo|rosto|tronco|pernas]
         [--samples N] [--views frente,perfil,costas,tres_quartos] [--blend]

Trabalho por partes: cada --part monta só o necessário e enquadra um close,
para refinar os detalhes de uma região de cada vez.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'lib'))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import grooming  # noqa: E402
import materials as M  # noqa: E402
import mhuman  # noqa: E402
import outfit  # noqa: E402
import pose  # noqa: E402
import render as R  # noqa: E402

args = R.cli_args()
out_dir = args[0] if args else os.path.join(HERE, '..', '..', 'renders', 'tmp')
samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 64
views = (args[args.index('--views') + 1] if '--views' in args else 'frente,perfil,costas').split(',')
save_blend = '--blend' in args
part = args[args.index('--part') + 1] if '--part' in args else 'corpo'

# o que cada parte precisa montar
BUILD = {
    'rosto': {'cabelo', 'bone', 'camisa'},
    'tronco': {'cabelo', 'bone', 'camisa', 'calca', 'mochila', 'acessorios'},
    'pernas': {'camisa', 'calca', 'botas', 'acessorios'},
    'corpo': {'cabelo', 'bone', 'camisa', 'calca', 'botas', 'mochila', 'acessorios', 'cajado'},
}[part]
RES = {'rosto': (1000, 1000), 'tronco': (1000, 1250), 'pernas': (1000, 1250), 'corpo': (900, 1500)}[part]

R.reset_scene()
R.setup_cycles(samples=samples, resolution=RES, denoise=True, look='AgX - Base Contrast')
coll = bpy.context.scene.collection

# --- corpo ---------------------------------------------------------------
human = mhuman.build_human(
    'Tiao', gender=1.0, age=52, muscle=0.62, weight=0.52, height=0.5,
    race={'african': 0.3, 'caucasian': 0.5, 'asian': 0.2},
    details={
        'head/head-square': 0.4,
        'head/head-age-decr|incr': 0.5,
        'nose/nose-hump-decr|incr': 0.35,
        'nose/nose-flaring-decr|incr': 0.3,
        'neck/neck-scale-horiz-decr|incr': 0.3,
        'cheek/l-cheek-bones-decr|incr': 0.3,
        'cheek/r-cheek-bones-decr|incr': 0.3,
    },
)
body, rig = human['body'], human['rig']
body.data.materials.append(M.get('skin', tone=(0.14, 0.078, 0.048), name='PeleTiao', weathered=0.9))
human['eyes'].data.materials.append(M.get('eye'))
human['teeth'].data.materials.append(M.get('plastic', color=(0.6, 0.55, 0.45), name='Dentes', dirt=0.1))
reg = mhuman.body_regions(human)
J = human['joints']

# --- materiais do figurino -------------------------------------------------
xadrez = M.get('plaid', colors=((0.24, 0.16, 0.085), (0.065, 0.04, 0.022), (0.42, 0.19, 0.06)), scale=24.0, name='XadrezTiao', dirt=0.55)
calca = M.get('fabric', color=(0.05, 0.048, 0.026), name='CalcaCargo', dirt=0.75, scale=260)
remendo = M.get('fabric', color=(0.07, 0.035, 0.018), name='Remendo', dirt=0.4, scale=200)
lona = M.get('fabric', color=(0.045, 0.05, 0.022), name='LonaMochila', dirt=0.6, scale=180)
couro = M.get('leather', color=(0.16, 0.07, 0.03), name='CouroMarrom', wear=0.8)
couro_preto = M.get('leather', color=(0.02, 0.02, 0.02), name='CouroPreto', wear=0.3)
borracha = M.get('rubber', color=(0.02, 0.02, 0.02), name='BotaBorracha', mud_height=0.12)
metal = M.get('metal', color=(0.25, 0.25, 0.26), name='MetalEscuro', rust=0.2)
arma = M.get('metal', color=(0.08, 0.08, 0.085), name='ArmaAco', rust=0.1)
bone_tecido = M.get('fabric', color=(0.26, 0.22, 0.15), name='BoneTecido', dirt=0.5, scale=240)
estampa = M.get('plastic', color=(0.03, 0.05, 0.12), name='BoneEstampa', dirt=0.3)
madeira = M.get('wood', name='MadeiraCajado', color=(0.32, 0.2, 0.1), weathered=0.4)
vidro = M.get('glass_dirty')

# --- roupas recortadas do corpo -------------------------------------------
sleeve_x = reg['shoulder_x'] + (reg['elbow_x'] - reg['shoulder_x']) * 0.42
chest_y = float(J['spine02____head'][1])


def shirt_keep(c):
    if c.z > reg['neck'] - 0.005 or c.z < reg['hip'] + 0.01:
        return False
    if abs(c.x) > sleeve_x:
        return False
    # decote em V aberto (camisa desabotoada no peito)
    v0 = reg['chest'] + 0.1
    if c.y < chest_y - 0.03 and c.z > v0 and abs(c.x) < 0.01 + (c.z - v0) * 0.55:
        return False
    return True


if 'camisa' in BUILD:
    camisa = outfit.garment(human, 'Camisa', shirt_keep, offset=0.016, thickness=0.004, mat=xadrez, subdiv=1, wrinkle=0.007, wrinkle_size=0.07,
                            hem=(reg['hip'] + 0.04, 0.09, 0.02), relax=3)
    outfit.collar(human, xadrez, coll)

if 'calca' in BUILD:
    outfit.garment(human, 'Calca', lambda c: (reg['ankle'] + 0.07 < c.z < reg['waist'] + 0.02) and abs(c.x) < 0.25,
                   offset=0.016, thickness=0.004, mat=calca, subdiv=1, wrinkle=0.012, wrinkle_size=0.07, relax=4)
    knee_r = Vector(J['lowerleg01.R____head'])
    outfit.garment(human, 'RemendoJoelho', lambda c: (c - knee_r).length < 0.07 and c.y < knee_r.y,
                   offset=0.02, thickness=0.003, mat=remendo, subdiv=1, wrinkle=0.002, smooth_iter=4)
    outfit.cargo_pockets(human, calca, coll)
if 'botas' in BUILD:
    outfit.garment(human, 'Botas', lambda c: c.z < reg['ankle'] + 0.3, offset=0.022, thickness=0.006, mat=borracha,
                   subdiv=2, wrinkle=0.003, wrinkle_size=0.05, relax=25)

# --- acessórios -----------------------------------------------------------
if 'bone' in BUILD:
    outfit.bone_cap(human, bone_tecido, estampa, coll)
if 'mochila' in BUILD:
    outfit.mochila(human, lona, couro, metal, coll, rope=False)
if 'acessorios' in BUILD:
    outfit.holster(human, couro, arma, coll)
    outfit.wrist_watch(human, couro_preto, arma, vidro, coll, side='L')

# --- pelos ----------------------------------------------------------------
if 'cabelo' in BUILD:
    grooming.groom_tiao(human, cap_base=outfit.cap_base_z(human) if 'bone' in BUILD else None)

# --- pose -----------------------------------------------------------------
pose.relaxed_stance(rig, arm_out_deg=10, elbow_bend_deg=14)
pose.rotate_global(rig, 'head', (0, 0, 1), -4)
pose.rotate_global(rig, 'neck01', (1, 0, 0), 3)
# braço direito um pouco à frente segurando o cajado
pose.rotate_global(rig, 'upperarm01.R', (1, 0, 0), -10)
pose.curl_fingers(rig, 'R', degrees=-55, thumb=25)
if 'cajado' in BUILD:
    hand = pose.hand_point(rig, 'R')
    base = Vector((hand.x - 0.07, hand.y - 0.06, 0.0))
    direction = (hand - base).normalized()
    staff = outfit.cajado(madeira, coll, base, base + direction * 1.32)
    staff.parent = rig

# --- estúdio --------------------------------------------------------------
world = bpy.data.worlds.new('Estudio')
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.11, 0.11, 0.115, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
floor = bpy.context.active_object
floor.data.materials.append(M.get('plastic', color=(0.13, 0.13, 0.135), name='Fundo', dirt=0.0))
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 6, 15), rotation=(math.radians(90), 0, 0))
wall = bpy.context.active_object
wall.data.materials.append(bpy.data.materials['Fundo'])

R.add_area((-2.2, -3.0, 3.2), (0, 0, 1.1), energy=650, size=2.5, color=(1.0, 0.95, 0.88), name='Key')
R.add_area((2.6, -2.0, 1.6), (0, 0, 1.0), energy=180, size=3.0, color=(0.85, 0.9, 1.0), name='Fill')
R.add_area((1.6, 2.8, 2.6), (0, 0, 1.3), energy=520, size=1.5, color=(0.9, 0.95, 1.0), name='Rim')

# enquadramento por parte
bpy.context.view_layer.update()
head_c = rig.matrix_world @ rig.pose.bones['head'].head
FRAMES = {
    'rosto': ((0, -1.45, head_c.z + 0.07), (0, 0, head_c.z + 0.03), 85),
    'tronco': ((0, -2.4, reg['chest'] + 0.05), (0, 0, reg['chest'] - 0.02), 70),
    'pernas': ((0, -2.6, reg['knee'] + 0.05), (0, 0, reg['knee'] - 0.05), 70),
    'corpo': ((0, -6.4, 0.95), (0, 0, 0.9), 70),
}
cam_pos, cam_tgt, lens = FRAMES[part]
cam = R.add_camera(cam_pos, cam_tgt, lens=lens)
cam.data.sensor_fit = 'VERTICAL'
cam.data.sensor_height = 24

os.makedirs(out_dir, exist_ok=True)
angles = {'frente': 0, 'tres_quartos': -35, 'perfil': -90, 'costas': 180}
for name in views:
    rig.rotation_euler = (0, 0, math.radians(angles[name]))
    bpy.context.view_layer.update()
    R.render_to(os.path.join(out_dir, f'tiao_{part}_{name}.png'))

if save_blend:
    rig.rotation_euler = (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'tiao.blend'))
