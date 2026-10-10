"""Pose de personagens no esqueleto MakeHuman, com rotações em espaço global
(independe do 'roll' dos ossos)."""
import math

import bpy
from mathutils import Matrix, Vector


def _update():
    bpy.context.view_layer.update()


def rotate_global(rig, bone, axis, degrees, pivot='head'):
    """Gira o osso (e filhos) em torno de um eixo global, pivotando na cabeça do osso."""
    _update()
    pb = rig.pose.bones[bone]
    m = pb.matrix.copy()
    p = m.translation.copy() if pivot == 'head' else (rig.matrix_world.inverted() @ (rig.matrix_world @ pb.tail))
    ax = Vector(axis).normalized()
    r = Matrix.Rotation(math.radians(degrees), 4, ax)
    pb.matrix = Matrix.Translation(p) @ r @ Matrix.Translation(-p) @ m
    _update()


def bone_vector(rig, a, b):
    """Vetor (mundo) da cabeça do osso a até a cabeça do osso b, na pose atual."""
    _update()
    pa = rig.matrix_world @ rig.pose.bones[a].head
    pb = rig.matrix_world @ rig.pose.bones[b].head
    return pb - pa


def aim_bone_chain(rig, bone, end_bone, target_dir, amount=1.0):
    """Gira 'bone' para que o vetor bone->end_bone aponte para target_dir."""
    cur = bone_vector(rig, bone, end_bone).normalized()
    tgt = Vector(target_dir).normalized()
    q = cur.rotation_difference(tgt)
    axis, angle = q.to_axis_angle()
    if angle < 1e-4:
        return
    rotate_global(rig, bone, axis, math.degrees(angle) * amount)


def relaxed_stance(rig, arm_out_deg=9, elbow_bend_deg=12):
    """Do A-pose do MakeHuman para braços relaxados ao lado do corpo."""
    for side, sgn in (('L', 1), ('R', -1)):
        down = Vector((sgn * math.sin(math.radians(arm_out_deg)), 0.03, -math.cos(math.radians(arm_out_deg))))
        aim_bone_chain(rig, f'upperarm01.{side}', f'lowerarm01.{side}', down)
        fore = bone_vector(rig, f'lowerarm01.{side}', f'wrist.{side}').normalized()
        # dobra leve do cotovelo para a frente
        side_axis = fore.cross(Vector((0, -1, 0))).normalized()
        rotate_global(rig, f'lowerarm01.{side}', side_axis, -elbow_bend_deg)


def curl_fingers(rig, side, degrees=55, thumb=25):
    """Fecha os dedos em torno de um eixo perpendicular à mão (segurar algo)."""
    _update()
    wrist = rig.pose.bones[f'wrist.{side}']
    hand_dir = (wrist.tail - wrist.head).normalized()
    across = (rig.pose.bones[f'finger2-1.{side}'].head - rig.pose.bones[f'finger5-1.{side}'].head).normalized()
    axis = hand_dir.cross(across).normalized()
    # sinal escolhido para fechar em direção à palma
    # no esqueleto do MakeHuman o dedo fecha girando em torno da normal calculada
    for f in range(2, 6):
        for seg in range(1, 4):
            rotate_global(rig, f'finger{f}-{seg}.{side}', axis, degrees * (1 if side == 'L' else -1))
    for seg in range(1, 4):
        rotate_global(rig, f'finger1-{seg}.{side}', across, thumb * (1 if side == 'L' else -1))


def hand_point(rig, side):
    """Ponto aproximado do centro da palma (mundo)."""
    _update()
    w = rig.pose.bones[f'wrist.{side}']
    m = rig.pose.bones[f'finger3-1.{side}']
    return rig.matrix_world @ ((w.head + m.head) / 2)
