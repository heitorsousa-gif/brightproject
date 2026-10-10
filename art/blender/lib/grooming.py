"""Pelos com sistema de partículas (Cycles renderiza como fios reais):
cabelo, bigode, barba e sobrancelhas, com materiais Principled Hair."""
import bpy
import numpy as np
from mathutils import Vector


def hair_material(name, melanin=0.5, redness=0.3, random_color=0.3, roughness=0.35, gray=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    hb = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
    try:
        hb.parametrization = 'MELANIN'
    except (TypeError, AttributeError):
        pass
    def inp(n, v):
        if n in hb.inputs:
            hb.inputs[n].default_value = v
    inp('Melanin', melanin)
    inp('Melanin Redness', redness)
    inp('Random Color', random_color)
    inp('Roughness', roughness)
    inp('Radial Roughness', 0.5)
    inp('Coat', 0.1)
    if gray > 0:
        # fios brancos misturados: grisalho "sal e pimenta"
        white = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
        try:
            white.parametrization = 'MELANIN'
        except (TypeError, AttributeError):
            pass
        white.inputs['Melanin'].default_value = 0.06
        white.inputs['Melanin Redness'].default_value = 0.1
        white.inputs['Roughness'].default_value = roughness + 0.05
        info = nt.nodes.new('ShaderNodeHairInfo')
        ramp = nt.nodes.new('ShaderNodeMath')
        ramp.operation = 'LESS_THAN'
        ramp.inputs[1].default_value = gray
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(info.outputs['Random'], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], mix.inputs['Fac'])
        nt.links.new(hb.outputs[0], mix.inputs[1])
        nt.links.new(white.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])
    else:
        nt.links.new(hb.outputs[0], out.inputs['Surface'])
    return m


def _try(obj, attr, value):
    try:
        setattr(obj, attr, value)
    except (AttributeError, TypeError) as e:
        print(f'[grooming] ignorado {attr}: {e}')


def region_group(body, name, weight_fn):
    """Cria grupo de vértices com peso = weight_fn(co: Vector, normal: Vector)."""
    vg = body.vertex_groups.new(name=name)
    for v in body.data.vertices:
        w = weight_fn(v.co, v.normal)
        if w > 0:
            vg.add([v.index], min(1.0, w), 'REPLACE')
    return vg


def add_hair(body, name, group, material, count, length, *, children=12, radius=0.00012,
             curl=0.0, curl_freq=2.0, clump=0.0, rough=0.0, align=(0, 0, 0), normal=1.0, steps=4):
    if material.name not in [m.name for m in body.data.materials if m]:
        body.data.materials.append(material)
    mod = body.modifiers.new(name, 'PARTICLE_SYSTEM')
    ps = mod.particle_system
    ps.vertex_group_density = group
    s = ps.settings
    s.name = name
    s.type = 'HAIR'
    s.hair_length = length
    s.use_advanced_hair = True
    s.normal_factor = length * normal
    s.object_align_factor = tuple(a * length for a in align)
    s.count = count
    s.emit_from = 'FACE'
    s.use_emit_random = True
    s.display_step = 3
    s.render_step = steps
    s.material = [m.name if m else '' for m in body.data.materials].index(material.name) + 1
    s.root_radius = 1.0
    s.tip_radius = 0.15
    s.radius_scale = radius
    _try(s, 'use_close_tip', True)
    s.child_type = 'INTERPOLATED' if children else 'NONE'
    s.rendered_child_count = children
    _try(s, 'child_percent', max(1, children // 4))
    s.child_radius = 0.01
    s.clump_factor = clump
    s.roughness_1 = rough
    s.roughness_1_size = 0.3
    _try(s, 'roughness_endpoint', rough * 0.3)
    if curl > 0:
        s.kink = 'CURL'
        s.kink_amplitude = curl
        s.kink_frequency = curl_freq
        _try(s, 'kink_shape', 0.2)
    return mod


def groom_tiao(human, cap_base=None):
    """Cabelo curto cacheado grisalho (só abaixo do boné), bigode grosso e
    escuro caindo sobre o lábio, barba rala grisalha e sobrancelhas."""
    body = human['body']
    j = human['joints']
    eye_z = float(j['eye.L____head'][2])
    eye_y = float(j['eye.L____head'][1])
    chin = Vector(j['jaw____tail'])
    lip_top = Vector(j['oris01____head'])
    v = human['verts']
    top = float(v[:, 2].max())
    head_c = Vector((0.0, float(np.mean(v[v[:, 2] > top - 0.1][:, 1])), top - 0.11))
    base = cap_base or (lambda y: top + 1)

    def scalp(co, n):
        if (co - head_c).length > 0.17:
            return 0.0
        if co.z > base(co.y) + 0.004:
            return 0.0  # escondido pelo boné
        if co.y < eye_y + 0.035:
            return 0.0  # nada na testa/rosto
        if co.z < eye_z - 0.075 and co.y < head_c.y + 0.04:
            return 0.0
        if co.z < eye_z - 0.11:
            return 0.0
        return 1.0

    def mustache(co, n):
        if n.y > -0.25:
            return 0.0
        dz = co.z - lip_top.z
        if -0.003 < dz < 0.024 and abs(co.x) < 0.033 + max(0.0, 0.012 - dz) * 0.8:
            return 1.0
        return 0.0

    def beard(co, n):
        if co.z > eye_z - 0.03 or co.z < chin.z - 0.035:
            return 0.0
        if co.y > eye_y + 0.085 or (co - head_c).length > 0.2:
            return 0.0
        if abs(co.z - lip_top.z) < 0.03 and abs(co.x) < 0.04 and n.y < -0.25:
            return 0.0  # área do bigode
        return 0.85

    def brows(co, n):
        if n.y > -0.3:
            return 0.0
        if eye_z + 0.014 < co.z < eye_z + 0.031 and 0.012 < abs(co.x) < 0.056:
            return 1.0
        return 0.0

    groups = {}
    for name, fn in (('pelo_couro', scalp), ('pelo_bigode', mustache), ('pelo_barba', beard), ('pelo_sobrancelha', brows)):
        groups[name] = region_group(body, name, fn)
        cnt = sum(1 for vv in body.data.vertices if any(g.group == groups[name].index for g in vv.groups))
        print(f'[grooming] {name}: {cnt} vértices')

    gray_hair = hair_material('CabeloGrisalho', melanin=0.7, redness=0.1, random_color=0.2, gray=0.42)
    mustache_mat = hair_material('Bigode', melanin=0.82, redness=0.08, random_color=0.15, gray=0.15)
    beard_mat = hair_material('BarbaRala', melanin=0.55, redness=0.06, random_color=0.3, gray=0.6)
    brow_mat = hair_material('Sobrancelha', melanin=0.75, redness=0.08, random_color=0.2, gray=0.25)

    add_hair(body, 'Cabelo', groups['pelo_couro'].name, gray_hair, 2400, 0.02, children=16, radius=0.0001,
             curl=0.003, curl_freq=9.0, clump=0.35, rough=0.003, normal=0.75, align=(0, 0.25, -0.6))
    add_hair(body, 'Bigode', groups['pelo_bigode'].name, mustache_mat, 1400, 0.017, children=14, radius=0.00012,
             clump=0.25, rough=0.0015, normal=0.35, align=(0, -0.15, -0.95))
    add_hair(body, 'Barba', groups['pelo_barba'].name, beard_mat, 6000, 0.0035, children=5, radius=0.00006,
             rough=0.0012, normal=0.8, align=(0, 0, -0.5))
    add_hair(body, 'Sobrancelha', groups['pelo_sobrancelha'].name, brow_mat, 320, 0.009, children=8, radius=0.0001,
             normal=0.3, align=(0, -0.2, 0.5))
