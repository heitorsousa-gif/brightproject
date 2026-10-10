"""Construção de humanos realistas a partir dos dados CC0 do MakeHuman.

Carrega o corpo-base (base.obj) mantendo a ordem original dos vértices,
aplica targets (idade, gênero, peso, músculo, etnia, rosto), cria o
esqueleto padrão com os pesos de pele e devolve objetos prontos para
vestir, posar, renderizar e exportar para o Unity.
"""
import json
import os
from functools import lru_cache

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, '..', 'vendor', 'makehuman', 'makehuman', 'data'))
SCALE = 0.1  # MakeHuman usa decímetros


def mh_to_blender(arr):
    """(x, y, z) MakeHuman (Y para cima) -> Blender (Z para cima), em metros."""
    out = np.empty_like(arr)
    out[:, 0] = arr[:, 0] * SCALE
    out[:, 1] = -arr[:, 2] * SCALE
    out[:, 2] = arr[:, 1] * SCALE
    return out


@lru_cache(maxsize=1)
def load_base():
    verts, uvs, groups = [], [], {}
    current = None
    with open(os.path.join(DATA, '3dobjs', 'base.obj')) as f:
        for line in f:
            if line.startswith('v '):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                uvs.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                current = line.split()[1]
                groups.setdefault(current, [])
            elif line.startswith('f '):
                face = []
                for tok in line.split()[1:]:
                    p = tok.split('/')
                    face.append((int(p[0]) - 1, int(p[1]) - 1 if len(p) > 1 and p[1] else 0))
                groups[current].append(face)
    return np.array(verts, dtype=np.float64), np.array(uvs, dtype=np.float64), groups


@lru_cache(maxsize=4096)
def load_target(rel):
    path = os.path.join(DATA, 'targets', rel)
    if not os.path.exists(path):
        return None
    idx, delta = [], []
    with open(path) as f:
        for line in f:
            if not line.strip() or line.startswith('#'):
                continue
            p = line.split()
            idx.append(int(p[0]))
            delta.append([float(p[1]), float(p[2]), float(p[3])])
    return np.array(idx, dtype=np.int64), np.array(delta, dtype=np.float64).reshape(-1, 3)


def _interp3(v, names):
    """Peso de 3 categorias (min/average/max) para v em [0,1], 0.5 = média."""
    if v < 0.5:
        return {names[0]: 1 - v / 0.5, names[1]: v / 0.5}
    return {names[1]: 1 - (v - 0.5) / 0.5, names[2]: (v - 0.5) / 0.5}


def _age_weights(age_years):
    if age_years <= 25:
        a = 0.1875 + (age_years - 11) / (25 - 11) * (0.5 - 0.1875) if age_years > 11 else age_years / 11 * 0.1875
    else:
        a = 0.5 + (min(age_years, 90) - 25) / (90 - 25) * 0.5
    if a < 0.1875:
        return {'baby': 1 - a / 0.1875, 'child': a / 0.1875}
    if a < 0.5:
        t = (a - 0.1875) / (0.5 - 0.1875)
        return {'child': 1 - t, 'young': t}
    t = (a - 0.5) / 0.5
    return {'young': 1 - t, 'old': t}


def macro_targets(gender=1.0, age=30, muscle=0.5, weight=0.5, height=0.5, race=None):
    """Replica o sistema de macros do MakeHuman: lista de (target, peso)."""
    race = race or {'african': 1 / 3, 'asian': 1 / 3, 'caucasian': 1 / 3}
    gw = {'female': 1 - gender, 'male': gender}
    aw = _age_weights(age)
    mw = _interp3(muscle, ['minmuscle', 'averagemuscle', 'maxmuscle'])
    ww = _interp3(weight, ['minweight', 'averageweight', 'maxweight'])
    out = []
    for g, gv in gw.items():
        for a, av in aw.items():
            if gv * av < 1e-4:
                continue
            for r, rv in race.items():
                out.append((f'macrodetails/{r}-{g}-{a}.target', gv * av * rv))
            for m, mv in mw.items():
                for w, wv in ww.items():
                    k = gv * av * mv * wv
                    if k < 1e-4:
                        continue
                    out.append((f'macrodetails/universal-{g}-{a}-{m}-{w}.target', k))
                    if height != 0.5:
                        hname = 'maxheight' if height > 0.5 else 'minheight'
                        hk = abs(height - 0.5) * 2
                        out.append((f'macrodetails/height/{g}-{a}-{m}-{w}-{hname}.target', k * hk))
    return out


def shaped_vertices(targets):
    base, _, _ = load_base()
    v = base.copy()
    for rel, w in targets:
        if abs(w) < 1e-5:
            continue
        t = load_target(rel)
        if t is None:
            print(f'[mhuman] target ausente: {rel}')
            continue
        idx, delta = t
        if len(idx):
            v[idx] += delta * w
    return v


def _detail_targets(details):
    """details: {'nose/nose-hump-incr': 0.5, 'nose/nose-hump-decr|incr': -0.3 ...}
    Aceita pares 'decr|incr' com valor -1..1."""
    out = []
    for key, val in details.items():
        if '|' in key:
            base, pair = key.rsplit('-', 1)
            neg, pos = pair.split('|')
            out.append((f'{base}-{pos if val > 0 else neg}.target', abs(val)))
        else:
            out.append((f'{key}.target', val))
    return out


def _expression_targets(expression, race):
    """expression: {'eyebrows-left-down': 0.4, 'eye-right-slit': 0.3 ...}
    Unidades de expressão do MakeHuman (targets/expression/units/<raça>/), misturadas pela raça.
    A expressão fica esculpida na malha: é a cara de repouso do personagem."""
    race = race or {'african': 1 / 3, 'asian': 1 / 3, 'caucasian': 1 / 3}
    out = []
    for unit, val in expression.items():
        for r, rv in race.items():
            out.append((f'expression/units/{r}/{unit}.target', val * rv))
    return out


def build_human(name, gender=1.0, age=30, muscle=0.5, weight=0.5, height=0.5, race=None, details=None,
                expression=None, with_eyes=True, collection=None):
    """Cria corpo + olhos + esqueleto. Retorna dict com objetos e dados úteis."""
    targets = macro_targets(gender, age, muscle, weight, height, race)
    if details:
        targets += _detail_targets(details)
    if expression:
        targets += _expression_targets(expression, race)
    raw = shaped_vertices(targets)
    verts = mh_to_blender(raw)
    _, uvs, groups = load_base()
    # pés no chão (z = 0)
    body_idx = sorted({vi for face in groups['body'] for vi, _ in face})
    verts[:, 2] -= verts[body_idx, 2].min()

    coll = collection or bpy.context.scene.collection

    def make_mesh(objname, group_names):
        faces, face_uvs = [], []
        for g in group_names:
            for face in groups.get(g, []):
                faces.append([vi for vi, _ in face])
                face_uvs.append([ti for _, ti in face])
        used = sorted({vi for f in faces for vi in f})
        remap = {old: new for new, old in enumerate(used)}
        me = bpy.data.meshes.new(objname)
        me.from_pydata([tuple(verts[i]) for i in used], [], [[remap[i] for i in f] for f in faces])
        uvl = me.uv_layers.new(name='UVMap')
        li = 0
        for fu in face_uvs:
            for ti in fu:
                uvl.data[li].uv = uvs[ti]
                li += 1
        for p in me.polygons:
            p.use_smooth = True
        me.update()
        ob = bpy.data.objects.new(objname, me)
        coll.objects.link(ob)
        return ob, used, remap

    body, used, remap = make_mesh(name, ['body'])
    eyes = None
    if with_eyes:
        eyes, _, _ = make_mesh(name + '_Olhos', ['helper-l-eye', 'helper-r-eye'])
    teeth, _, _ = make_mesh(name + '_Dentes', ['helper-upper-teeth', 'helper-lower-teeth'])

    # esqueleto
    skel = json.load(open(os.path.join(DATA, 'rigs', 'default.mhskel')))
    joints = {k: verts[v].mean(axis=0) for k, v in skel['joints'].items()}
    arm_data = bpy.data.armatures.new(name + '_Rig')
    arm = bpy.data.objects.new(name + '_Rig', arm_data)
    coll.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    ebones = {}
    for bname, b in skel['bones'].items():
        eb = arm_data.edit_bones.new(bname)
        eb.head = Vector(joints[b['head']])
        eb.tail = Vector(joints[b['tail']])
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + Vector((0, 0, 0.01))
        ebones[bname] = eb
    for bname, b in skel['bones'].items():
        if b['parent']:
            ebones[bname].parent = ebones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')

    # pesos de pele
    weights = json.load(open(os.path.join(DATA, 'rigs', 'default_weights.mhw')))['weights']
    for bname, pairs in weights.items():
        vg = body.vertex_groups.new(name=bname)
        for vi, w in pairs:
            if vi in remap:
                vg.add([remap[vi]], w, 'REPLACE')
    for ob in (body, eyes, teeth):
        if ob is None:
            continue
        ob.parent = arm
        mod = ob.modifiers.new('Armature', 'ARMATURE')
        mod.object = arm
        if ob is not body:
            # olhos e dentes seguem a cabeça
            vg = ob.vertex_groups.new(name='head')
            vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')

    return {'body': body, 'eyes': eyes, 'teeth': teeth, 'rig': arm, 'joints': joints, 'verts': verts, 'remap': remap}


def body_regions(human):
    """Altura de referência das juntas (em metros) para recortar roupas."""
    j = human['joints']

    def z(name):
        return float(j[name][2])
    return {
        'neck': z('neck01____head'), 'chest': z('spine02____head'), 'waist': z('spine04____head'),
        'hip': z('pelvis.L____head'), 'knee': z('lowerleg01.L____head'), 'ankle': z('foot.L____head'),
        'shoulder_x': abs(float(j['upperarm01.L____head'][0])), 'elbow_x': abs(float(j['lowerarm01.L____head'][0])),
        'wrist_x': abs(float(j['wrist.L____head'][0])), 'head': z('head____head'), 'top': float(human['verts'][:, 2].max()),
    }
