"""Diagnóstico de personagem: pele atravessando roupa, peças enterradas e poses de teste.

Mede, em repouso e em poses de jogo (andar, agachar, braços à frente, braços para cima),
quantos vértices de uma malha estão do lado errado de outra:
  - pele do corpo saindo por fora de uma roupa;
  - roupa de baixo saindo por fora da de cima (calça x camisa);
  - acessório rígido (bolsa, bolso, alça) entrando no corpo ou afundado na roupa.
E renderiza as poses para conferir a olho.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import pose
import render as R

HAIR_PREFIXES = ('Franja', 'Mecha', 'Rabo', 'Sobrancelha', 'Cabelo', 'Bigode', 'Touca')


def _eval(ob, disable=('SOLIDIFY', 'DISPLACE')):
    """Malha avaliada em coordenadas do mundo, sem espessura (folha com normais para fora)."""
    off = [m for m in ob.modifiers if m.type in disable and m.show_viewport]
    for m in off:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    mw = ob.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    ev.to_mesh_clear()
    for m in off:
        m.show_viewport = True
    return verts, polys


def _side(points, surf_verts, surf_polys, max_dist, perp_tol=0.004):
    """Distância com sinal (positivo = do lado de fora da superfície) dos pontos cobertos por ela.
    Só conta pontos cuja projeção cai dentro de uma face (longe de bordas abertas)."""
    if not surf_polys:
        return np.zeros(0), np.zeros((0, 3))
    bvh = BVHTree.FromPolygons(surf_verts, surf_polys)
    ds, ps = [], []
    for v in points:
        loc, nrm, _, dist = bvh.find_nearest(v, max_dist)
        if loc is None:
            continue
        d = v - loc
        s = d.dot(nrm)
        if (d - nrm * s).length > perp_tol:
            continue
        ds.append(s)
        ps.append(tuple(v))
    return np.array(ds), np.array(ps)


def _nearest_bone(rig, p):
    best, name = 1e9, ''
    for pb in rig.pose.bones:
        h = rig.matrix_world @ pb.head
        d = (h - Vector(p)).length
        if d < best:
            best, name = d, pb.name
    return name


def classify(rig, body):
    garments, rigid = [], []
    for ob in rig.children:
        if ob.type != 'MESH' or ob is body or ob.hide_render or ob.name.endswith(('_Olhos', '_Dentes')):
            continue
        if ob.name.startswith(HAIR_PREFIXES):
            continue
        if len(ob.vertex_groups) > 8 and any(m.type == 'SOLIDIFY' for m in ob.modifiers):
            garments.append(ob)
        else:
            rigid.append(ob)
    return garments, rigid


def check(rig, body, label, tol=0.0015):
    """Roda as medições na pose atual."""
    garments, rigid = classify(rig, body)
    bv, bp = _eval(body, disable=())
    rows = []
    sheets = {g.name: _eval(g) for g in garments}
    # 1. pele por fora da roupa
    for g in garments:
        sv, sp = sheets[g.name]
        d, pts = _side(bv, sv, sp, 0.05)
        bad = pts[d > tol] if len(d) else pts
        rows.append((label, 'pele atravessa', g.name, len(bad), bad))
    # 1b. normais invertidas: face da roupa virada para dentro do corpo
    bvh_body = BVHTree.FromPolygons(bv, bp)
    for g in garments:
        sv, sp = sheets[g.name]
        flipped = []
        for poly in sp:
            c = sum((sv[i] for i in poly), Vector()) / len(poly)
            n = (sv[poly[1]] - sv[poly[0]]).cross(sv[poly[2]] - sv[poly[0]])
            if n.length < 1e-9:
                continue
            loc, bn, _, dist = bvh_body.find_nearest(c, 0.06)
            if loc is not None and n.normalized().dot(bn) < -0.5:
                flipped.append(tuple(c))
        rows.append((label, 'normais invertidas', g.name, len(flipped), np.array(flipped)))
    # 2. roupa de baixo por fora da de cima (onde uma cobre a outra)
    for a in garments:
        for b in garments:
            if a is b:
                continue
            av = sheets[a.name][0]
            sv, sp = sheets[b.name]
            # só vale se b estiver, em média, por fora de a
            d, pts = _side(av, sv, sp, 0.03)
            if len(d) < 30 or np.median(d) > 0:
                continue
            bad = pts[d > tol]
            rows.append((label, f'{a.name} vaza por', b.name, len(bad), bad))
    # 3. acessórios rígidos dentro do corpo ou afundados na roupa
    for r in rigid:
        rv, _ = _eval(r, disable=())
        d, pts = _side(rv, bv, bp, 0.04)
        bad = pts[d < -0.004] if len(d) else pts
        rows.append((label, 'dentro do corpo', r.name, len(bad), bad))
        for g in garments:
            sv, sp = sheets[g.name]
            d, pts = _side(rv, sv, sp, 0.03)
            bad = pts[d < -0.006] if len(d) else pts
            if len(bad):
                rows.append((label, f'afundado em {g.name}', r.name, len(bad), bad))
    return rows


def _groups(rig, pts, top=3):
    """Agrupa pontos pelo osso mais próximo (a média de pontos espalhados engana)."""
    by = {}
    for p in pts:
        by.setdefault(_nearest_bone(rig, p), []).append(p)
    out = sorted(by.items(), key=lambda kv: -len(kv[1]))[:top]
    return [(name, len(ps), np.mean(ps, axis=0)) for name, ps in out]


def report(rows, rig, path, min_count=3):
    lines = []
    for label, kind, what, n, pts in rows:
        if n < min_count:
            continue
        where = '; '.join(f'{b} {k} ({c[0]:+.2f},{c[1]:+.2f},{c[2]:.2f})' for b, k, c in _groups(rig, pts))
        lines.append(f'{label:10s} {kind:22s} {what:16s} {n:4d}  {where}')
    text = '\n'.join(lines) if lines else 'nenhum problema acima do limite'
    with open(path, 'w') as f:
        f.write(text + '\n')
    print(text)
    return lines


# --- poses de teste (esqueleto MakeHuman, personagem olhando para -Y) ---------------

def reset(rig):
    for pb in rig.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.view_layer.update()


def p_repouso(rig):
    pose.relaxed_stance(rig, arm_out_deg=9, elbow_bend_deg=14)


def p_andando(rig):
    pose.relaxed_stance(rig, arm_out_deg=8, elbow_bend_deg=20)
    pose.rotate_global(rig, 'upperleg01.L', (1, 0, 0), -32)
    pose.rotate_global(rig, 'lowerleg01.L', (1, 0, 0), 25)
    pose.rotate_global(rig, 'upperleg01.R', (1, 0, 0), 22)
    pose.rotate_global(rig, 'lowerleg01.R', (1, 0, 0), 30)
    pose.rotate_global(rig, 'upperarm01.L', (1, 0, 0), 25)
    pose.rotate_global(rig, 'upperarm01.R', (1, 0, 0), -30)
    pose.rotate_global(rig, 'spine03', (0, 0, 1), 6)


def p_agachado(rig):
    pose.relaxed_stance(rig, arm_out_deg=12, elbow_bend_deg=35)
    for s in ('L', 'R'):
        pose.rotate_global(rig, f'upperleg01.{s}', (1, 0, 0), -85)
        pose.rotate_global(rig, f'lowerleg01.{s}', (1, 0, 0), 110)
        pose.rotate_global(rig, f'foot.{s}', (1, 0, 0), -25)
    pose.rotate_global(rig, 'spine04', (1, 0, 0), 28)
    pose.rotate_global(rig, 'head', (1, 0, 0), -20)


def p_bracos_frente(rig):
    pose.relaxed_stance(rig, arm_out_deg=6, elbow_bend_deg=25)
    for s in ('L', 'R'):
        pose.rotate_global(rig, f'upperarm01.{s}', (1, 0, 0), -80)
    pose.rotate_global(rig, 'head', (0, 0, 1), 35)


def p_bracos_cima(rig):
    # escalando: braços para cima, tronco esticado
    for s, sg in (('L', 1), ('R', -1)):
        pose.aim_bone_chain(rig, f'upperarm01.{s}', f'lowerarm01.{s}', (sg * 0.25, -0.15, 1.0))
        pose.aim_bone_chain(rig, f'lowerarm01.{s}', f'wrist.{s}', (sg * 0.1, -0.2, 1.0))


POSES = [('repouso', p_repouso), ('andando', p_andando), ('agachado', p_agachado),
         ('bracos_frente', p_bracos_frente), ('bracos_cima', p_bracos_cima)]


def run(rig, body, out_dir, prefix, samples=16, views=(('frente', 0), ('perfil', -90), ('tres_quartos', -35)),
        render=True, after_pose=None, poses=None):
    """Mede e renderiza cada pose. after_pose(rig) reaplica detalhes (dedos etc.)."""
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = 700, 1000
    rows = []
    for name, fn in POSES:
        if poses is not None and name not in poses:
            continue
        reset(rig)
        fn(rig)
        if after_pose:
            after_pose(rig)
        bpy.context.view_layer.update()
        rows += check(rig, body, name)
        if render:
            for vname, ang in views:
                rig.rotation_euler = (0, 0, math.radians(ang))
                bpy.context.view_layer.update()
                R.render_to(os.path.join(out_dir, f'{prefix}_diag_{name}_{vname}.png'))
            rig.rotation_euler = (0, 0, 0)
    lines = report(rows, rig, os.path.join(out_dir, f'{prefix}_diag.txt'))
    reset(rig)
    p_repouso(rig)
    if after_pose:
        after_pose(rig)
    if render:
        closeups(rig, out_dir, prefix)
    return lines


CLOSEUPS = [
    # nome, osso alvo, deslocamento da câmera (m), lente
    ('gola', 'neck01', (0.0, -0.75, 0.05), 70),
    ('cintura', 'spine05', (0.25, -0.85, 0.05), 60),
    ('axila', 'upperarm01.R', (-0.75, -0.25, -0.05), 60),
    ('quadril_lado', 'pelvis.R', (-0.9, 0.0, 0.0), 55),
    ('pes', 'lowerleg02.L', (0.25, -1.0, -0.1), 50),
    ('costas', 'spine03', (0.0, 1.1, 0.1), 45),
]


def closeups(rig, out_dir, prefix, samples=24):
    """Closes de regiões onde costuma haver problema (pose de repouso)."""
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = 800, 800
    cam = scene.camera
    old = (cam.location.copy(), cam.rotation_euler.copy(), cam.data.lens, cam.data.sensor_fit)
    cam.data.sensor_fit = 'AUTO'
    for name, bone, off, lens in CLOSEUPS:
        if bone not in rig.pose.bones:
            continue
        t = rig.matrix_world @ rig.pose.bones[bone].head
        cam.location = t + Vector(off)
        cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        R.render_to(os.path.join(out_dir, f'{prefix}_close_{name}.png'))
    cam.location, cam.rotation_euler, cam.data.lens, cam.data.sensor_fit = old
