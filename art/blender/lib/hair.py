"""Cabelo liso low-poly: mechas em fita que seguem o crânio.

Cada mecha é um tubo achatado (seção em losango) que corre por cima da pele da
cabeça e pode continuar caindo reto. Muitas mechas sobrepostas leem como cabelo liso
no estilo facetado do jogo.
"""
import math

import bmesh
import numpy as np
from mathutils import Vector

import outfit


class Scalp:
    """Superfície da cabeça vista do centro: surf(direção) -> ponto da pele."""

    def __init__(self, verts, center, radius=0.2):
        self.c = Vector(center)
        rel = verts - np.array(self.c)
        dist = np.linalg.norm(rel, axis=1)
        keep = (dist < radius) & (dist > 1e-6)
        self.dist = dist[keep]
        self.unit = rel[keep] / self.dist[:, None]

    def surf(self, d):
        d = Vector(d).normalized()
        cos = self.unit @ np.array(d)
        for lim in (0.99, 0.975, 0.95, 0.9):
            sel = cos > lim
            if sel.any():
                return self.c + d * float((self.dist[sel] * cos[sel]).max())
        return self.c + d * 0.1

    def path(self, dirs, lift, steps=6):
        """Pontos sobre a pele passando pelas direções dadas (interpolação esférica)."""
        pts, nrm = [], []
        dirs = [Vector(d).normalized() for d in dirs]
        for k in range(len(dirs) - 1):
            a, b = dirs[k], dirs[k + 1]
            for i in range(steps):
                t = i / steps
                d = a.slerp(b, t) if a.angle(b) > 1e-4 else a
                pts.append(self.surf(d) + d * lift)
                nrm.append(d)
        d = dirs[-1]
        pts.append(self.surf(d) + d * lift)
        nrm.append(d)
        return pts, nrm


def lock(name, pts, normals, widths, thick, mat, coll, taper_tip=True):
    """Mecha: seção em losango (borda, crista, borda, barriga) ao longo dos pontos."""
    n = len(pts)
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        t = t.normalized() if t.length > 1e-6 else Vector((0, 0, -1))
        nr = Vector(normals[i])
        nr = (nr - t * nr.dot(t)).normalized()
        side = nr.cross(t).normalized()
        w = widths[i]
        th = thick * (0.35 if (taper_tip and i == n - 1) else 1.0)
        rings.append([
            bm.verts.new(p + side * w / 2),
            bm.verts.new(p + nr * th),
            bm.verts.new(p - side * w / 2),
            bm.verts.new(p - nr * th * 0.3),
        ])
    for i in range(n - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bm.normal_update()
    ob = outfit._mesh_object(name, bm, mat, coll)
    for poly in ob.data.polygons:
        poly.use_smooth = False
    return ob


def hanging(start, start_normal, end_z, back_y_fn, gap, steps=6, sway=(0.0, 0.0)):
    """Continuação que cai reto a partir de start, encostando nas costas (back_y_fn(z))."""
    pts, nrm = [], []
    for i in range(1, steps + 1):
        t = i / steps
        z = start.z + (end_z - start.z) * t
        y = max(start.y + 0.004 * t, back_y_fn(z) + gap)
        x = start.x + sway[0] * t
        pts.append(Vector((x, y, z)))
        nrm.append(Vector((sway[1] * t, 1.0, 0.0)).normalized())
    return pts, nrm


def az(phi_deg, up=0.0):
    """Direção horizontal a partir da frente (-Y), girando para +X, com componente vertical."""
    a = math.radians(phi_deg)
    return Vector((math.sin(a), -math.cos(a), up))
