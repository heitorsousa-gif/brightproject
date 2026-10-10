"""Estilização low-poly (linha Hurtworld): malhas facetadas com sombreamento
chapado e pelos como blocos esculpidos de malha (game-ready, sem partículas)."""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector


def _move_modifier_first(ob, name):
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_move_to_index(modifier=name, index=0)


def facet(ob, ratio=0.2, symmetry=True, first=True):
    """Reduz polígonos e deixa o sombreamento chapado (facetas visíveis)."""
    for p in ob.data.polygons:
        p.use_smooth = False
    d = ob.modifiers.new('LowPoly', 'DECIMATE')
    d.decimate_type = 'COLLAPSE'
    d.ratio = ratio
    d.use_symmetry = symmetry
    d.symmetry_axis = 'X'
    d.use_collapse_triangulate = False
    if first:
        _move_modifier_first(ob, 'LowPoly')
    # subdivisão anula a faceta: remove se houver
    for m in list(ob.modifiers):
        if m.type == 'SUBSURF':
            ob.modifiers.remove(m)
    return d


def bake_mesh(ob, keep_types=('ARMATURE',)):
    """Aplica os modificadores (menos os de keep_types) na malha, em pose de repouso."""
    hidden = []
    for m in ob.modifiers:
        if m.type in keep_types:
            hidden.append((m, m.show_viewport))
            m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.data = me
    for m in list(ob.modifiers):
        if m.type not in keep_types:
            ob.modifiers.remove(m)
    for m, vis in hidden:
        m.show_viewport = vis
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return ob


def blob_mesh(name, blobs, mat, coll, voxel=0.006, smooth=4, ratio=0.35, seed=1):
    """Funde esferas (centro, raio[, escala_xyz]) num bloco único esculpido e facetado."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    for b in blobs:
        c, r = b[0], b[1]
        sc = b[2] if len(b) > 2 else (1, 1, 1)
        geom = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        vs = geom['verts']
        bmesh.ops.scale(bm, vec=sc, verts=vs)
        bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Vector((rnd.random(), rnd.random(), rnd.random())).to_track_quat().to_matrix())
        bmesh.ops.translate(bm, vec=c, verts=vs)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    me.materials.append(mat)
    rm = ob.modifiers.new('Fundir', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = voxel
    rm.use_smooth_shade = False
    if smooth:
        sm = ob.modifiers.new('Suavizar', 'SMOOTH')
        sm.factor = 0.8
        sm.iterations = smooth
    d = ob.modifiers.new('LowPoly', 'DECIMATE')
    d.ratio = ratio
    bake_mesh(ob, keep_types=())
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def surface_point(verts, x, z, front=True):
    """Ponto da pele mais à frente (menor y) perto de (x, z)."""
    sel = verts[(np.abs(verts[:, 0] - x) < 0.006) & (np.abs(verts[:, 2] - z) < 0.006)]
    if len(sel) == 0:
        sel = verts[(np.abs(verts[:, 0] - x) < 0.015) & (np.abs(verts[:, 2] - z) < 0.015)]
    if len(sel) == 0:
        return None
    return Vector(sel[np.argmin(sel[:, 1])] if front else sel[np.argmax(sel[:, 1])])


def paint_mask(body, name, weight_fn):
    """Atributo de cor por vértice (0..1) usado pelo material (ex.: barba rala)."""
    attr = body.data.color_attributes.new(name=name, type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(body.data.vertices):
        w = max(0.0, min(1.0, weight_fn(v.co, v.normal)))
        attr.data[i].color = (w, w, w, 1.0)
    return attr


def bind_rigid(ob, rig, bone):
    ob.parent = rig
    vg = ob.vertex_groups.new(name=bone)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
    m = ob.modifiers.new('Armature', 'ARMATURE')
    m.object = rig
    return ob
