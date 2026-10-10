"""Exportação para jogo (Unreal): junta as peças num único mesh esquelético,
assa as cores dos materiais procedurais em cores de vértice e salva FBX."""
import os

import bpy


def _children(ob):
    out = []
    for c in ob.children:
        out.append(c)
        out.extend(_children(c))
    return out


def _bake_object(o, coll):
    """Malha final (modificadores aplicados, sem deformação do esqueleto)."""
    arm_mods = [m for m in getattr(o, 'modifiers', []) if m.type == 'ARMATURE']
    vis = [m.show_viewport for m in arm_mods]
    for m in arm_mods:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    for m, v in zip(arm_mods, vis):
        m.show_viewport = v
    new = bpy.data.objects.new(o.name + '_GAME', me)
    coll.objects.link(new)
    new.matrix_world = o.matrix_world.copy()
    if o.type == 'MESH':
        for vg in o.vertex_groups:
            new.vertex_groups.new(name=vg.name)
    else:
        # curvas/textos presos a um osso viram malha com peso total nesse osso
        bone = o.parent_bone or 'spine_03'
        vg = new.vertex_groups.new(name=bone)
        vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    for p in me.polygons:
        p.use_smooth = False
    return new


def bake_vertex_colors(ob, samples=4):
    """Assa a cor difusa dos materiais em cores de vértice por canto (cor por face)."""
    scene = bpy.context.scene
    attr = ob.data.color_attributes.new(name='Cor', type='BYTE_COLOR', domain='CORNER')
    ob.data.color_attributes.active_color = attr
    prev_samples = scene.cycles.samples
    scene.cycles.samples = samples
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, target='VERTEX_COLORS')
    scene.cycles.samples = prev_samples
    return attr


def _ue_bone_map():
    """Nomes do esqueleto MakeHuman -> padrão do Manny (UE5), para retarget fácil."""
    m = {'root': 'pelvis', 'spine05': 'spine_01', 'spine04': 'spine_02', 'spine03': 'spine_03',
         'spine02': 'spine_04', 'spine01': 'spine_05', 'neck01': 'neck_01', 'neck02': 'neck_02',
         'neck03': 'neck_03', 'head': 'head'}
    fingers = {1: 'thumb', 2: 'index', 3: 'middle', 4: 'ring', 5: 'pinky'}
    for side, s in (('L', 'l'), ('R', 'r')):
        m.update({
            f'clavicle.{side}': f'clavicle_{s}', f'shoulder01.{side}': f'shoulder_{s}',
            f'upperarm01.{side}': f'upperarm_{s}', f'upperarm02.{side}': f'upperarm_twist_01_{s}',
            f'lowerarm01.{side}': f'lowerarm_{s}', f'lowerarm02.{side}': f'lowerarm_twist_01_{s}',
            f'wrist.{side}': f'hand_{s}',
            f'pelvis.{side}': f'hip_{s}', f'upperleg01.{side}': f'thigh_{s}', f'upperleg02.{side}': f'thigh_twist_01_{s}',
            f'lowerleg01.{side}': f'calf_{s}', f'lowerleg02.{side}': f'calf_twist_01_{s}',
            f'foot.{side}': f'foot_{s}', f'toe1-1.{side}': f'ball_{s}',
        })
        for f, name in fingers.items():
            for seg in (1, 2, 3):
                m[f'finger{f}-{seg}.{side}'] = f'{name}_0{seg}_{s}'
        for k in (1, 2, 3, 4):
            m[f'metacarpal{k}.{side}'] = f'{fingers[k + 1]}_metacarpal_{s}'
    return m


def to_ue_skeleton(rig):
    """Renomeia ossos para o padrão do Manny e cria um 'root' na origem."""
    names = _ue_bone_map()
    kids = _children(rig)
    for o in kids:
        if o.type == 'MESH':
            for vg in o.vertex_groups:
                if vg.name in names:
                    vg.name = names[vg.name]
        if o.parent_type == 'BONE' and o.parent_bone in names:
            o.parent_bone = names[o.parent_bone]
    for b in rig.data.bones:
        if b.name in names:
            b.name = names[b.name]
    bpy.context.view_layer.objects.active = rig
    with bpy.context.temp_override(active_object=rig, object=rig):
        bpy.ops.object.mode_set(mode='EDIT')
        eb = rig.data.edit_bones
        root = eb.new('root')
        root.head = (0.0, 0.0, 0.0)
        root.tail = (0.0, 0.0, 0.15)
        eb['pelvis'].parent = root
        bpy.ops.object.mode_set(mode='OBJECT')


def export_character_fbx(rig, path, exclude=('Cajado',), bake_colors=True, ue_names=True, mesh_name=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    coll = bpy.context.scene.collection
    rig.rotation_euler = (0, 0, 0)
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    if ue_names:
        to_ue_skeleton(rig)
        bpy.context.view_layer.update()

    parts = [o for o in _children(rig)
             if o.type in ('MESH', 'CURVE', 'FONT') and not any(o.name.startswith(e) for e in exclude)
             and not o.hide_render]
    baked = [_bake_object(o, coll) for o in parts]
    for o in parts:
        o.hide_render = True
        o.hide_set(True)

    # junta tudo num só objeto
    main = baked[0]
    with bpy.context.temp_override(active_object=main, object=main, selected_objects=baked, selected_editable_objects=baked):
        bpy.ops.object.join()
    main.name = mesh_name or os.path.splitext(os.path.basename(path))[0]
    main.parent = None
    with bpy.context.temp_override(active_object=main, object=main, selected_objects=[main], selected_editable_objects=[main]):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    if bake_colors:
        bake_vertex_colors(main)

    main.parent = rig
    mod = main.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig

    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    rig.select_set(True)
    main.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.fbx(
        filepath=path, use_selection=True, object_types={'ARMATURE', 'MESH'},
        add_leaf_bones=False, bake_anim=False, mesh_smooth_type='FACE',
        apply_scale_options='FBX_SCALE_ALL', use_armature_deform_only=True,
        primary_bone_axis='Y', secondary_bone_axis='X', colors_type='LINEAR',
    )
    print(f'[export] {path}  ({len(main.data.polygons)} faces, {len(main.vertex_groups)} grupos)')
    return main


def export_prop_fbx(ob, path, bake_colors=True):
    """Exporta um objeto solto (ex.: o cajado) como malha estática."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    coll = bpy.context.scene.collection
    baked = _bake_object(ob, coll)
    baked.name = os.path.splitext(os.path.basename(path))[0]
    baked.parent = None
    baked.matrix_world = ob.matrix_world.copy()
    with bpy.context.temp_override(active_object=baked, object=baked, selected_objects=[baked], selected_editable_objects=[baked]):
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    baked.location = (0, 0, 0)
    if bake_colors:
        bake_vertex_colors(baked)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    baked.select_set(True)
    bpy.context.view_layer.objects.active = baked
    bpy.ops.export_scene.fbx(filepath=path, use_selection=True, object_types={'MESH'}, mesh_smooth_type='FACE',
                             apply_scale_options='FBX_SCALE_ALL', colors_type='LINEAR')
    print(f'[export] {path}')
    return baked
