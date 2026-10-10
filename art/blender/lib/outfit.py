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


def garment(human, name, keep, offset, thickness, mat, subdiv=1, wrinkle=0.004, wrinkle_size=0.06, smooth_iter=2,
            hem=None, relax=0, snap=None):
    """Recorta faces do corpo que satisfazem keep(center) e infla como tecido.
    snap(co) -> z ou None: alinha a borda recortada numa curva limpa (gola, barra), em vez da
    escadinha que sobra do recorte por faces."""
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
    if snap:
        for v in boundary:
            z = snap(v.co)
            if z is not None:
                v.co.z = z
    for _ in range(smooth_iter):
        bmesh.ops.smooth_vert(bm, verts=boundary, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    if hem:
        # estende a barra para baixo (camisa por fora da calça)
        zmax, drop, flare = hem
        edges = [e for e in bm.edges if e.is_boundary and all(v.co.z < zmax for v in e.verts)]
        ext = bmesh.ops.extrude_edge_only(bm, edges=edges)
        new_verts = [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in new_verts:
            out = Vector((v.co.x, v.co.y - 0.02, 0))
            if out.length > 1e-6:
                out.normalize()
            v.co.z -= drop
            v.co += out * flare
        bm.normal_update()
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    if relax:
        sm = ob.modifiers.new('Relaxar', 'SMOOTH')
        sm.factor = 1.0
        sm.iterations = relax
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


def skin_verts(human):
    """Só os vértices da pele. A malha base do MakeHuman traz auxiliares (meia-calça, saia,
    cabelo) que envolvem o corpo e estragam qualquer medida de superfície."""
    return human['verts'][sorted(human['remap'].keys())]


def _bind_to_bone(ob, rig, bone):
    """Acessório rígido: 100% de peso num osso, segue a pose pelo modificador Armature."""
    ob.parent = rig
    vg = ob.vertex_groups.new(name=bone)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
    mod = ob.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig
    return ob


def parent_to_bone(ob, rig, bone):
    """Parenta um objeto (ex.: curva) a um osso mantendo a posição no mundo."""
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = rig
    ob.parent_type = 'BONE'
    ob.parent_bone = bone
    bpy.context.view_layer.update()
    ob.matrix_world = mw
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
    v = skin_verts(human)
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


def mochila(human, canvas_mat, leather_mat, metal_mat, coll, rope=True):
    v = skin_verts(human)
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

    cy = back_y + 0.125  # frente da mochila encostada na camisa, sem entrar
    cz = chest - 0.06
    box('MochilaCorpo', (0.33, 0.17, 0.44), (0, cy, cz), canvas_mat, 0.05)
    box('MochilaTampa', (0.34, 0.18, 0.12), (0, cy + 0.005, cz + 0.2), canvas_mat, 0.035)
    box('MochilaBolso', (0.24, 0.06, 0.16), (0, cy + 0.1, cz - 0.1), canvas_mat, 0.02)
    for s in (-1, 1):
        box(f'MochilaLateral{s}', (0.06, 0.1, 0.2), (s * 0.19, cy, cz - 0.06), canvas_mat, 0.02)
    # rolo de corda no topo
    for i in range(5 if rope else 0):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=0.055 - i * 0.002, radius2=0.055 - i * 0.002, depth=0.016)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(-0.12 + i * 0.06, cy - 0.01, cz + 0.29))
        ob = _mesh_object(f'Corda{i}', bm, bpy.data.materials.get('Corda') or _rope_mat(), coll)
        ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.02
        parts.append(ob)
    # alças: por cima do ombro, coladas no peito e voltando pela lateral até o fundo da mochila
    neck = reg['neck']
    mid_y = (back_y + front_y) / 2
    torso = v[np.abs(v[:, 0]) < 0.24]

    def front_at(x, z):
        sel = torso[(np.abs(torso[:, 0] - x) < 0.025) & (np.abs(torso[:, 2] - z) < 0.025) & (torso[:, 1] < mid_y)]
        return float(sel[:, 1].min()) if len(sel) else front_y

    def side_at(z, s):
        sel = torso[(np.abs(torso[:, 2] - z) < 0.02) & (np.abs(torso[:, 1] - mid_y) < 0.06) & (torso[:, 0] * s > 0)]
        return float(np.abs(sel[:, 0]).max()) if len(sel) else 0.17

    def shoulder_top(x):
        sel = torso[(np.abs(torso[:, 0] - x) < 0.02) & (np.abs(torso[:, 1] - mid_y) < 0.05) & (torso[:, 2] < neck + 0.02)]
        return float(sel[:, 2].max()) if len(sel) else neck - 0.03

    ring_pos = {}
    for s in (-1, 1):
        cu = bpy.data.curves.new(f'Alca{s}', 'CURVE')
        cu.dimensions = '3D'
        cu.extrude = 0.022
        cu.bevel_depth = 0.002
        sp = cu.splines.new('BEZIER')
        gap = 0.042  # por fora da camisa
        z_low = chest - 0.13
        sx = side_at(z_low, s)
        pts = [
            (s * 0.13, cy - 0.06, cz + 0.12),
            (s * 0.14, back_y + gap, chest + 0.06),
            (s * 0.13, mid_y, shoulder_top(s * 0.13) + gap),
            (s * 0.13, front_at(s * 0.13, chest + 0.03) - gap, chest + 0.03),
            (s * 0.14, front_at(s * 0.14, chest - 0.07) - gap, chest - 0.07),
            (s * (sx + 0.025), mid_y - 0.03, z_low),
            (s * (sx + 0.02), cy - 0.08, cz - 0.17),
        ]
        ring_pos[s] = Vector((s * 0.14, front_at(s * 0.14, chest - 0.07) - gap - 0.006, chest - 0.07))
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
            bp.tilt = math.pi / 2
        ob = bpy.data.objects.new(f'Alca{s}', cu)
        coll.objects.link(ob)
        cu.materials.append(leather_mat)
        parts.append(ob)
        # argola em D na fivela do peito
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, segments=16, radius=0.016)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=ring_pos[s])
        ring = _mesh_object(f'ArgolaD{s}', bm, metal_mat, coll)
        sk = ring.modifiers.new('Skin', 'SKIN')
        for sv in ring.data.skin_vertices[0].data:
            sv.radius = (0.0025, 0.0025)
        parts.append(ring)
    # lanterna presa na alça esquerda
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.018, radius2=0.022, depth=0.12)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-0.4, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0.135, front_at(0.135, chest + 0.06) - 0.07, chest + 0.06))
    parts.append(_mesh_object('Lanterna', bm, metal_mat, coll))
    for p in parts:
        if p.type == 'MESH':
            _bind_to_bone(p, human['rig'], 'spine03')
        else:
            parent_to_bone(p, human['rig'], 'spine03')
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
    v = skin_verts(human)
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
    """Gola de camisa: pé subindo e aba dobrada para fora, aberta na frente."""
    reg = _regions(human)
    v = skin_verts(human)
    nz = reg['neck']
    ring = v[(v[:, 2] > nz - 0.012) & (v[:, 2] < nz + 0.012)]
    cx, cy = float(ring[:, 0].mean()), float(ring[:, 1].mean())
    rx = float(np.abs(ring[:, 0] - cx).max()) + 0.008
    ry = float(np.abs(ring[:, 1] - cy).max()) + 0.008
    prof = [(0.0, -0.01), (0.003, 0.016), (0.009, 0.022), (0.024, 0.004), (0.032, -0.014)]  # (expansão, altura)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    rows = []
    segs = 40
    gap = 0.6
    for i in range(segs + 1):
        a = -math.pi / 2 + gap + (2 * math.pi - 2 * gap) * i / segs
        row = []
        for (e, h) in prof:
            row.append(bm.verts.new((cx + math.cos(a) * (rx + e), cy + math.sin(a) * (ry + e), nz + h)))
        rows.append(row)
    for i in range(segs):
        for k in range(len(prof) - 1):
            f = bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]))
            for loop, (ii, kk) in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))):
                loop[uvl].uv = (ii / segs * 1.2, kk / len(prof) * 0.15)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = _mesh_object('Gola', bm, mat, coll)
    ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.003
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 2
    _bind_to_bone(ob, human['rig'], 'neck01')
    return ob


def rope_belt(human, mat, coll):
    reg = _regions(human)
    v = skin_verts(human)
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


# ---------------------------------------------------------------------------
# Peças do Tião aprovado (ficha docs/concept/approved/char_tiao.webp)

def cap_base_z(human):
    """Linha da base do boné: acima das sobrancelhas na frente, mais baixa na nuca."""
    j = human['joints']
    eye_z = float(j['eye.L____head'][2])
    eye_y = float(j['eye.L____head'][1])

    def base(y):
        return eye_z + 0.048 - max(0.0, y - eye_y) * 0.32
    return base


def bone_cap(human, cloth_mat, text_mat, coll, text=('Piauí', 'sem Fome')):
    """Boné de algodão desbotado. A copa é recortada da própria cabeça
    (encaixa perfeitamente), com painel frontal estruturado, aba curva e estampa."""
    j = human['joints']
    eye_y = float(j['eye.L____head'][1])
    base = cap_base_z(human)
    v = skin_verts(human)
    top = float(v[:, 2].max())
    hc = v[v[:, 2] > top - 0.12].mean(axis=0)

    def keep(c):
        return c.z > base(c.y) and (Vector((c.x, c.y)) - Vector((hc[0], hc[1]))).length < 0.14

    crown = garment(human, 'BoneCopa', keep, offset=0.011, thickness=0.003, mat=cloth_mat, subdiv=2,
                    wrinkle=0.0008, wrinkle_size=0.04, smooth_iter=3, relax=2)
    # painel da frente estruturado: empurra para a frente e para cima
    for vert in crown.data.vertices:
        co = vert.co
        if co.y < hc[1] - 0.02:
            k = min(1.0, (hc[1] - 0.02 - co.y) / 0.08) * max(0.0, 1 - abs(co.x) / 0.09)
            co.y -= 0.006 * k
            co.z += 0.008 * k
    crown.data.update()
    # base da copa (para a aba e a estampa)
    cv = np.array([vv.co[:] for vv in crown.data.vertices])
    front = cv[np.abs(cv[:, 0]) < 0.012]
    front_y = float(front[:, 1].min())
    base_front = base(front_y)
    parts = [crown]

    # botão no topo
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.008)
    bmesh.ops.scale(bm, vec=(1, 1, 0.5), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(float(hc[0]), float(cv[np.argmax(cv[:, 2]), 1]), float(cv[:, 2].max()) + 0.003), verts=bm.verts)
    parts.append(_mesh_object('BoneBotao', bm, cloth_mat, coll))

    # aba: leque curvo que nasce na base frontal da copa
    ring = cv[np.abs(cv[:, 2] - base_front) < 0.012]
    half_w = float(np.abs(ring[ring[:, 1] < front_y + 0.05][:, 0]).max()) if len(ring) else 0.08
    bm = bmesh.new()
    rows = []
    n_a, n_r = 28, 6
    cy = front_y + half_w * 0.95
    for i in range(n_a + 1):
        a = math.radians(-58 + 116 * i / n_a)
        row = []
        for k in range(n_r + 1):
            t = k / n_r
            r0 = half_w * 0.97
            reach = 0.068 * t * (1 - 0.45 * abs(math.sin(a)) ** 1.5)
            x = float(hc[0]) + math.sin(a) * (r0 + reach * 0.5)
            y = cy - math.cos(a) * (r0 + reach)
            z = base_front + 0.002 - 0.012 * t - 0.03 * (math.sin(a) ** 2) * (0.4 + t)
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for i in range(n_a):
        for k in range(n_r):
            bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]))
    visor = _mesh_object('BoneAba', bm, cloth_mat, coll)
    sol = visor.modifiers.new('Espessura', 'SOLIDIFY')
    sol.thickness = 0.005
    b2 = visor.modifiers.new('Bevel', 'BEVEL')
    b2.width = 0.0015
    b2.segments = 2
    s = visor.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 1
    parts.append(visor)

    # estampa "Piauí sem Fome" pequena, no painel frontal
    for li, line in enumerate(text):
        zz = base_front + 0.046 - li * 0.014
        near = cv[(np.abs(cv[:, 0]) < 0.01) & (np.abs(cv[:, 2] - zz) < 0.006)]
        sy = float(near[:, 1].min()) if len(near) else front_y
        cu = bpy.data.curves.new(f'BoneTexto{li}', 'FONT')
        cu.body = line
        cu.size = 0.0125 if li == 0 else 0.0105
        cu.align_x = 'CENTER'
        cu.extrude = 0.0003
        ob = bpy.data.objects.new(f'BoneTexto{li}', cu)
        coll.objects.link(ob)
        cu.materials.append(text_mat)
        ob.location = (float(hc[0]), sy - 0.0045, zz)
        ob.rotation_euler = (math.radians(90 - 14), 0, 0)
        parts.append(ob)
    for p in parts[1:]:
        if p.type == 'MESH':
            _bind_to_bone(p, human['rig'], 'head')
        else:
            parent_to_bone(p, human['rig'], 'head')
    return parts


def body_band(human, name, joint_a, joint_b, t, extra, depth, mat, coll, bone):
    """Faixa em volta de um membro (relógio, punho, tornozeleira)."""
    j = human['joints']
    a, b = Vector(j[joint_a]), Vector(j[joint_b])
    axis = (b - a).normalized()
    pos = a + (b - a) * t
    v = skin_verts(human)
    d = np.linalg.norm(v - np.array(pos), axis=1)
    near = v[d < 0.045]
    rad = float(np.percentile(np.linalg.norm(near - np.array(pos), axis=1), 35)) if len(near) else 0.03
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=rad + extra, radius2=rad + extra, depth=depth)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Vector((0, 0, 1)).rotation_difference(axis).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=pos)
    ob = _mesh_object(name, bm, mat, coll)
    ob.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.004
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 1
    _bind_to_bone(ob, human['rig'], bone)
    return ob, pos, axis, rad


def wrist_watch(human, strap_mat, case_mat, glass_mat, coll, side='L'):
    band, pos, axis, rad = body_band(human, 'RelogioPulseira', f'lowerarm02.{side}____head', f'wrist.{side}____head',
                                     0.82, 0.006, 0.02, strap_mat, coll, f'lowerarm02.{side}')
    # mostrador voltado para fora (para cima no A-pose)
    out = Vector((0, 0, 1)) - axis * axis.z
    out.normalize()
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.013, radius2=0.013, depth=0.007)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Vector((0, 0, 1)).rotation_difference(out).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=pos + out * (rad + 0.008))
    case = _mesh_object('RelogioCaixa', bm, case_mat, coll)
    _bind_to_bone(case, human['rig'], f'lowerarm02.{side}')
    return [band, case]


def holster(human, leather_mat, gun_mat, coll):
    """Coldre de couro com o revólver na frente do quadril direito (-X), fora do caminho da mão
    que cai ao lado do corpo."""
    reg = _regions(human)
    v = skin_verts(human)
    z = reg['waist'] + 0.03
    ring = v[(np.abs(v[:, 2] - (z - 0.07)) < 0.02) & (np.abs(v[:, 0]) < 0.25)]
    cx, cy = float(ring[:, 0].mean()), float(ring[:, 1].mean())
    # direção a 40° da frente para o lado direito
    a = math.radians(40)
    d = Vector((-math.sin(a), -math.cos(a), 0))
    rel = ring[:, :2] - np.array((cx, cy))
    along = rel @ np.array((d.x, d.y))
    side = np.abs(rel @ np.array((-d.y, d.x)))
    reach = float(along[side < 0.03].max()) if (side < 0.03).any() else 0.17
    base = Vector((cx, cy, z)) + d * (reach + 0.047)  # 2 cm de calça + meia largura + folga
    rot = Matrix.Rotation(-a, 3, 'Z')  # largura tangente ao quadril
    tilt = Matrix.Rotation(math.radians(-10), 3, d.cross(Vector((0, 0, 1))))
    parts = []

    def piece(name, size, off, mat, bevel):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        bmesh.ops.translate(bm, vec=off, verts=bm.verts)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=tilt @ rot)
        bmesh.ops.translate(bm, vec=base, verts=bm.verts)
        ob = _mesh_object(name, bm, mat, coll)
        bv = ob.modifiers.new('Bevel', 'BEVEL')
        bv.width = bevel
        bv.segments = 3
        parts.append(ob)
        return ob

    # x local = ao longo do quadril, y local = para fora, z = para cima
    piece('Coldre', (0.06, 0.045, 0.17), (0, 0, -0.07), leather_mat, 0.01)
    piece('RevolverCabo', (0.035, 0.028, 0.08), (0, -0.004, 0.035), gun_mat, 0.008)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.02, radius2=0.02, depth=0.04)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, vec=(0, 0, 0.005), verts=bm.verts)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=tilt @ rot)
    bmesh.ops.translate(bm, vec=base, verts=bm.verts)
    parts.append(_mesh_object('RevolverTambor', bm, gun_mat, coll))
    for p in parts:
        _bind_to_bone(p, human['rig'], 'spine05')
    return parts


def cargo_pockets(human, mat, coll):
    j = human['joints']
    parts = []
    v = skin_verts(human)
    for side, sgn in (('L', 1), ('R', -1)):
        hip = Vector(j[f'upperleg02.{side}____head'])
        knee = Vector(j[f'lowerleg01.{side}____head'])
        p = hip.lerp(knee, 0.55)
        sel = v[(np.abs(v[:, 2] - p.z) < 0.03) & (np.sign(v[:, 0]) == sgn)]
        outer = float(np.abs(sel[:, 0]).max()) if len(sel) else abs(p.x) + 0.08
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.03, 0.15, 0.17), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(sgn * (outer + 0.036), p.y + 0.005, p.z), verts=bm.verts)  # sobre a calça
        ob = _mesh_object(f'BolsoCargo{side}', bm, mat, coll)
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = 0.012
        b.segments = 3
        _bind_to_bone(ob, human['rig'], f'upperleg02.{side}')
        parts.append(ob)
        # aba do bolso
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.034, 0.155, 0.045), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(sgn * (outer + 0.038), p.y + 0.005, p.z + 0.07), verts=bm.verts)
        ob = _mesh_object(f'BolsoAba{side}', bm, mat, coll)
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = 0.01
        _bind_to_bone(ob, human['rig'], f'upperleg02.{side}')
        parts.append(ob)
    return parts


def cajado(wood_mat, coll, base, top):
    """Cajado de madeira de base (chão) até top (acima da mão)."""
    base, top = Vector(base), Vector(top)
    axis = top - base
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.021, radius2=0.02, depth=axis.length)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Vector((0, 0, 1)).rotation_difference(axis.normalized()).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=(base + top) / 2)
    ob = _mesh_object('Cajado', bm, wood_mat, coll)
    s = ob.modifiers.new('Subdiv', 'SUBSURF')
    s.levels = s.render_levels = 1
    return ob


def galocha(human, side, rubber_mat, sole_mat, coll):
    """Bota de borracha robusta (estilo low-poly): cano cilíndrico levemente
    aberto no topo + pé arredondado com solado grosso."""
    j = human['joints']
    v = skin_verts(human)
    ankle = Vector(j[f'foot.{side}____head'])
    toe = Vector(j[f'toe3-1.{side}____head']) if f'toe3-1.{side}____head' in j else ankle + Vector((0, -0.16, 0))
    top_z = ankle.z + 0.3
    # raio da canela na altura do topo do cano
    ring = v[(np.abs(v[:, 2] - top_z) < 0.012) & (np.abs(v[:, 0] - ankle.x) < 0.09)]
    leg_r = float(np.mean(np.hypot(ring[:, 0] - ring[:, 0].mean(), ring[:, 1] - ring[:, 1].mean()))) if len(ring) else 0.05
    cx, cy = (float(ring[:, 0].mean()), float(ring[:, 1].mean())) if len(ring) else (ankle.x, ankle.y)
    parts = []
    # cano
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=leg_r + 0.018, radius2=leg_r + 0.03, depth=top_z - 0.03)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(cx, cy, (top_z + 0.03) / 2 + 0.0))
    shaft = _mesh_object(f'BotaCano{side}', bm, rubber_mat, coll)
    shaft.modifiers.new('Espessura', 'SOLIDIFY').thickness = 0.008
    # pé: caixa chanfrada do calcanhar até a ponta do pé do corpo
    foot_v = v[(v[:, 2] < ankle.z + 0.02) & (np.abs(v[:, 0] - ankle.x) < 0.09)]
    heel_y = float(foot_v[:, 1].max()) + 0.015 if len(foot_v) else cy + leg_r
    toe_y = float(foot_v[:, 1].min()) - 0.02 if len(foot_v) else toe.y - 0.05
    foot_cx = float(foot_v[:, 0].mean()) if len(foot_v) else cx
    foot_w = float(np.ptp(foot_v[:, 0])) + 0.016 if len(foot_v) else leg_r * 2.1 + 0.016
    length = heel_y - toe_y
    # pé afinando para a ponta: mais baixo e mais estreito no bico, como galocha de verdade
    foot_top = ankle.z + 0.035
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).y) > 0.5], cuts=3)
    for vert in bm.verts:
        t = 0.5 - vert.co.y  # 0 no calcanhar, 1 na ponta
        w = foot_w * (1.0 - 0.22 * t * t)
        h_top = foot_top - (foot_top - 0.075) * t ** 1.4
        vert.co.x = foot_cx + vert.co.x * w
        vert.co.z = 0.02 + (vert.co.z + 0.5) * (h_top - 0.02)
        vert.co.y = heel_y - t * length
    foot = _mesh_object(f'BotaPe{side}', bm, rubber_mat, coll)
    b = foot.modifiers.new('Bevel', 'BEVEL')
    b.width = 0.02
    b.segments = 2
    # solado
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).y) > 0.5], cuts=3)
    for vert in bm.verts:
        t = 0.5 - vert.co.y
        vert.co.x = foot_cx + vert.co.x * (foot_w + 0.008) * (1.0 - 0.22 * t * t)
        vert.co.y = heel_y + 0.006 - t * (length + 0.012)
        vert.co.z = 0.012 + vert.co.z * 0.024
    sole = _mesh_object(f'BotaSola{side}', bm, sole_mat, coll)
    b = sole.modifiers.new('Bevel', 'BEVEL')
    b.width = 0.008
    for p in (shaft, foot, sole):
        for poly in p.data.polygons:
            poly.use_smooth = False
    _bind_to_bone(shaft, human['rig'], f'lowerleg02.{side}')
    _bind_to_bone(foot, human['rig'], f'foot.{side}')
    _bind_to_bone(sole, human['rig'], f'foot.{side}')
    return [shaft, foot, sole]


def hide_body_region(body, name, keep_fn):
    """Esconde partes do corpo cobertas por peças sólidas (ex.: pés dentro das botas)."""
    vg = body.vertex_groups.new(name=name)
    vg.add([v.index for v in body.data.vertices if keep_fn(v.co)], 1.0, 'REPLACE')
    m = body.modifiers.new('Ocultar_' + name, 'MASK')
    m.vertex_group = name
    m.invert_vertex_group = True
    return m
