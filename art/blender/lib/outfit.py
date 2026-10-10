"""Figurino: roupas recortadas do próprio corpo (herdam os pesos do esqueleto),
chapéu de couro, mochila, alças, cinto e acessórios.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector


def _link(ob, like):
    for c in like.users_collection:
        c.objects.link(ob)


def garment(human, name, keep, offset, thickness, mat, subdiv=1, wrinkle=0.004, wrinkle_size=0.06, smooth_iter=2):
    """Recorta faces do corpo que satisfazem keep(center) e infla como tecido."""
    body = human['body']
    ob = body.copy()
    ob.data = body.data.copy()
    ob.name = ob.data.name = name
    _link(ob, body)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    dels = [f for f in bm.faces if not keep(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=dels, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * offset
    # suaviza a borda recortada (barra da roupa)
    boundary = [v for v in bm.verts if v.is_boundary]
    for _ in range(smooth_iter):
        bmesh.ops.smooth_vert(bm, verts=boundary, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    sol = ob.modifiers.new('Espessura', 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 1.0
    if wrinkle > 0:
        tex = bpy.data.textures.new(name + '_dobras', 'CLOUDS')
        tex.noise_scale = wrinkle_size
        tex.noise_depth = 2
        d = ob.modifiers.new('Dobras', 'DISPLACE')
        d.texture = tex
        d.strength = wrinkle
        d.mid_level = 0.5
        d.texture_coords = 'LOCAL'
    if subdiv:
        s = ob.modifiers.new('Subdiv', 'SUBSURF')
        s.levels = subdiv
        s.render_levels = subdiv
    return ob


def _bind_to_bone(ob, rig, bone):
    ob.parent = rig
    vg = ob.vertex_groups.new(name=bone)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
    mod = ob.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig
    # armature primeiro na pilha
    while ob.modifiers.find('Armature') > 0:
        bpy.ops.object.modifier_move_up({'object': ob}, modifier='Armature') if False else None
        break
    return ob


def _mesh_object(name, bm, mat, coll):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def head_info(human):
    v = human['verts']
    top = v[:, 2].max()
    sel = v[v[:, 2] > top - 0.12]
    center = sel.mean(axis=0)
    ring = v[(v[:, 2] > top - 0.08) & (v[:, 2] < top - 0.06)]
    radius = float(np.mean(np.hypot(ring[:, 0] - center[0], ring[:, 1] - center[1]))) if len(ring) else 0.09
    return Vector((float(center[0]), float(center[1]), float(top))), radius


def chapeu_de_couro(human, mat, stud_mat, coll):
    """Chapéu de couro do vaqueiro nordestino: copa arredondada, aba larga
    levantada na frente em meia-lua, costura e tachas decorativas."""
    c, r = head_info(human)
    z0 = c.z - 0.075
    prof = [  # (raio, altura relativa a z0), de fora para dentro
        (0.235, 0.012), (0.228, 0.004), (0.2, 0.0), (0.15, 0.004), (r + 0.02, 0.012),
        (r + 0.016, 0.05), (r + 0.006, 0.1), (r - 0.012, 0.128), (r - 0.04, 0.142), (0.0, 0.146),
    ]
    bm = bmesh.new()
    rows = []
    segs = 48
    for i in range(segs):
        a = 2 * math.pi * i / segs
        row = []
        for (pr, pz) in prof:
            x, y = math.cos(a) * pr, math.sin(a) * pr
            z = pz
            if pr > r + 0.03:
                # aba: levanta forte na frente (-Y) e um pouco atrás
                t = (pr - (r + 0.03)) / (0.235 - (r + 0.03))
                front = max(0.0, -math.sin(a)) ** 1.6
                back = max(0.0, math.sin(a)) ** 3
                z += (0.085 * front + 0.03 * back) * t ** 1.3
            row.append(bm.verts.new((c.x + x, c.y + y, z0 + z)))
        rows.append(row)
    for i in range(segs):
        a, b = rows[i], rows[(i + 1) % segs]
        for k in range(len(prof) - 1):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hat = _mesh_object('Chapeu', bm, mat, coll)
    sol = hat.modifiers.new('Espessura', 'SOLIDIFY')
    sol.thickness = 0.005
    sub = hat.modifiers.new('Subdiv', 'SUBSURF')
    sub.levels = sub.render_levels = 2
    # faixa costurada na base da copa
    band = bpy.data.objects.new('ChapeuFaixa', bpy.data.meshes.new('ChapeuFaixa'))
    bmb = bmesh.new()
    bmesh.ops.create_cone(bmb, cap_ends=False, segments=48, radius1=r + 0.021, radius2=r + 0.018, depth=0.02)
    bmesh.ops.translate(bmb, verts=bmb.verts, vec=(c.x, c.y, z0 + 0.024))
    bmb.to_mesh(band.data)
    bmb.free()
    coll.objects.link(band)
    band.data.materials.append(mat)
    band.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.003
    # tachas na aba frontal
    studs = []
    for i in range(11):
        a = math.radians(225 + i * 9)
        pr = 0.175
        t = (pr - (r + 0.03)) / (0.235 - (r + 0.03))
        front = max(0.0, -math.sin(a)) ** 1.6
        z = 0.085 * front * t ** 1.3 + 0.006
        bms = bmesh.new()
        bmesh.ops.create_uvsphere(bms, u_segments=8, v_segments=6, radius=0.0045)
        bmesh.ops.translate(bms, verts=bms.verts, vec=(c.x + math.cos(a) * pr, c.y + math.sin(a) * pr, z0 + z + 0.004))
        studs.append(_mesh_object(f'Tacha{i}', bms, stud_mat, coll))
    parts = [hat, band] + studs
    for p in parts:
        _bind_to_bone(p, human['rig'], 'head')
    return parts


def mochila(human, canvas_mat, leather_mat, metal_mat, coll):
    v = human['verts']
    reg = _regions(human)
    chest = reg['chest']
    back_sel = v[(v[:, 2] > chest - 0.05) & (v[:, 2] < chest + 0.05) & (np.abs(v[:, 0]) < 0.1)]
    back_y = float(back_sel[:, 1].max())
    front_y = float(back_sel[:, 1].min())
    parts = []

    def box(name, size, loc, mat, bevel=0.03, sub=1):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        bmesh.ops.translate(bm, vec=loc, verts=bm.verts)
        ob = _mesh_object(name, bm, mat, coll)
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = 3
        if sub:
            s = ob.modifiers.new('Subdiv', 'SUBSURF')
            s.levels = s.render_levels = sub
        tex = bpy.data.textures.new(name + '_amassado', 'CLOUDS')
        tex.noise_scale = 0.05
        d = ob.modifiers.new('Amassado', 'DISPLACE')
        d.texture = tex
        d.strength = 0.006
        parts.append(ob)
        return ob

    cy = back_y + 0.1
    cz = chest - 0.06
    box('MochilaCorpo', (0.33, 0.17, 0.44), (0, cy, cz), canvas_mat, 0.05)
    box('MochilaTampa', (0.34, 0.18, 0.12), (0, cy + 0.005, cz + 0.2), canvas_mat, 0.035)
    box('MochilaBolso', (0.24, 0.06, 0.16), (0, cy + 0.1, cz - 0.1), canvas_mat, 0.02)
    for s in (-1, 1):
        box(f'MochilaLateral{s}', (0.06, 0.1, 0.2), (s * 0.19, cy, cz - 0.06), canvas_mat, 0.02)
    # rolo de corda no topo
    for i in range(5):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=0.055 - i * 0.002, radius2=0.055 - i * 0.002, depth=0.016)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(-0.12 + i * 0.06, cy - 0.01, cz + 0.29))
        ob = _mesh_object(f'Corda{i}', bm, bpy.data.materials.get('Corda') or _rope_mat(), coll)
        ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.02
        parts.append(ob)
    # alças: curvas achatadas por cima dos ombros
    neck = reg['neck']
    for s in (-1, 1):
        cu = bpy.data.curves.new(f'Alca{s}', 'CURVE')
        cu.dimensions = '3D'
        cu.extrude = 0.022
        cu.bevel_depth = 0.002
        sp = cu.splines.new('BEZIER')
        pts = [
            (s * 0.13, cy - 0.06, cz - 0.2),
            (s * 0.16, back_y + 0.02, chest + 0.05),
            (s * 0.14, (back_y + front_y) / 2, neck - 0.03),
            (s * 0.13, front_y - 0.02, chest + 0.02),
            (s * 0.12, front_y - 0.01, chest - 0.15),
        ]
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
            bp.tilt = math.pi / 2
        ob = bpy.data.objects.new(f'Alca{s}', cu)
        coll.objects.link(ob)
        cu.materials.append(leather_mat)
        parts.append(ob)
        # argola em D
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, segments=16, radius=0.016)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(s * 0.128, front_y - 0.025, chest - 0.04))
        ring = _mesh_object(f'ArgolaD{s}', bm, metal_mat, coll)
        sk = ring.modifiers.new('Skin', 'SKIN')
        for sv in ring.data.skin_vertices[0].data:
            sv.radius = (0.0025, 0.0025)
        parts.append(ring)
    # lanterna presa na alça esquerda
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.018, radius2=0.022, depth=0.12)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-0.4, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0.135, front_y - 0.05, chest + 0.06))
    parts.append(_mesh_object('Lanterna', bm, metal_mat, coll))
    for p in parts:
        if p.type == 'MESH':
            _bind_to_bone(p, human['rig'], 'spine03')
        else:
            p.parent = human['rig']
            p.parent_type = 'BONE'
            p.parent_bone = 'spine03'
            p.matrix_parent_inverse = (human['rig'].matrix_world @ Matrix.Translation(human['rig'].pose.bones['spine03'].tail)).inverted()
    return parts


def _rope_mat():
    from materials import fabric
    return fabric((0.42, 0.34, 0.2), 'Corda', 0.4, 120)


def _regions(human):
    from mhuman import body_regions
    return body_regions(human)


def rolled_cuff(human, side, mat, coll, radius_extra=0.012):
    j = human['joints']
    elbow = Vector(j[f'lowerarm01.{side}____head'])
    wrist = Vector(j[f'wrist.{side}____head'])
    axis = (wrist - elbow).normalized()
    pos = elbow + axis * 0.03
    v = human['verts']
    d = np.linalg.norm(v - np.array(pos), axis=1)
    near = v[d < 0.06]
    rad = float(np.mean(np.linalg.norm(near - np.array(pos), axis=1))) if len(near) else 0.045
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=rad + radius_extra, radius2=rad + radius_extra * 0.8, depth=0.05)
    rot = Vector((0, 0, 1)).rotation_difference(axis).to_matrix()
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=pos)
    ob = _mesh_object(f'Punho{side}', bm, mat, coll)
    ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.008
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 1
    _bind_to_bone(ob, human['rig'], f'lowerarm01.{side}')
    return ob


def collar(human, mat, coll):
    reg = _regions(human)
    v = human['verts']
    nz = reg['neck']
    ring = v[(v[:, 2] > nz - 0.01) & (v[:, 2] < nz + 0.01)]
    cx, cy = float(ring[:, 0].mean()), float(ring[:, 1].mean())
    rad = float(np.mean(np.hypot(ring[:, 0] - cx, ring[:, 1] - cy))) + 0.012
    bm = bmesh.new()
    rows = []
    segs = 32
    for i in range(segs + 1):
        a = -math.pi / 2 + 0.35 + (2 * math.pi - 0.7) * i / segs  # aberto na frente
        rows.append([
            bm.verts.new((cx + math.cos(a) * rad, cy + math.sin(a) * rad, nz - 0.015)),
            bm.verts.new((cx + math.cos(a) * (rad + 0.035), cy + math.sin(a) * (rad + 0.035), nz + 0.025)),
        ])
    for i in range(segs):
        a, b = rows[i], rows[i + 1]
        bm.faces.new((a[0], b[0], b[1], a[1]))
    ob = _mesh_object('Gola', bm, mat, coll)
    ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.004
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 2
    _bind_to_bone(ob, human['rig'], 'neck01')
    return ob


def rope_belt(human, mat, coll):
    reg = _regions(human)
    v = human['verts']
    z = reg['waist'] - 0.04
    ring = v[(v[:, 2] > z - 0.01) & (v[:, 2] < z + 0.01) & (np.abs(v[:, 0]) < 0.25)]
    cx, cy = float(ring[:, 0].mean()), float(ring[:, 1].mean())
    rx = float(np.abs(ring[:, 0] - cx).max()) + 0.016
    ry = float(np.abs(ring[:, 1] - cy).max()) + 0.016
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, segments=48, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, ry, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, z), verts=bm.verts)
    ob = _mesh_object('Cinto', bm, mat, coll)
    sk = ob.modifiers.new('Skin', 'SKIN')
    for sv in ob.data.skin_vertices[0].data:
        sv.radius = (0.008, 0.008)
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 1
    _bind_to_bone(ob, human['rig'], 'pelvis.L')
    return ob


def cano(mat_metal, mat_tape, coll, length=0.78):
    """Cano de ferro com fita isolante no cabo."""
    parts = []
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=16, radius1=0.016, radius2=0.016, depth=length)
    parts.append(_mesh_object('Cano', bm, mat_metal, coll))
    parts[-1].modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.003
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=16, radius1=0.019, radius2=0.019, depth=0.16)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -length / 2 + 0.1))
    parts.append(_mesh_object('CanoFita', bm, mat_tape, coll))
    # cotovelo de encanamento na ponta
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.024, radius2=0.024, depth=0.05)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, length / 2))
    parts.append(_mesh_object('CanoConexao', bm, mat_metal, coll))
    root = bpy.data.objects.new('CanoArma', None)
    coll.objects.link(root)
    for p in parts:
        p.parent = root
    return root
