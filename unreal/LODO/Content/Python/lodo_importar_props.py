"""Importa o kit de cenário de Teresina (SourceArt/Props/*.fbx) para /Game/LODO/Props.

No editor: Tools > Execute Python Script... e escolha este arquivo.
Cada objeto usa o material M_LODO_CorDeVertice (as cores vêm assadas nos vértices)
e ganha colisão simples gerada automaticamente.
"""
import glob
import os

import unreal

SRC = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), 'SourceArt', 'Props')
DEST = '/Game/LODO/Props'
MAT_PATH = '/Game/LODO/Materials/M_LODO_CorDeVertice'

asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
mel = unreal.MaterialEditingLibrary


def vertex_color_material():
    if unreal.EditorAssetLibrary.does_asset_exist(MAT_PATH):
        return unreal.load_asset(MAT_PATH)
    folder, name = MAT_PATH.rsplit('/', 1)
    mat = asset_tools.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())
    vc = mel.create_material_expression(mat, unreal.MaterialExpressionVertexColor, -400, 0)
    mel.connect_material_property(vc, '', unreal.MaterialProperty.MP_BASE_COLOR)
    rough = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -400, 220)
    rough.set_editor_property('r', 0.85)
    mel.connect_material_property(rough, '', unreal.MaterialProperty.MP_ROUGHNESS)
    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)
    return mat


def import_static(path):
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', path)
    task.set_editor_property('destination_path', DEST)
    task.set_editor_property('automated', True)
    task.set_editor_property('save', True)
    task.set_editor_property('replace_existing', True)
    ui = unreal.FbxImportUI()
    ui.set_editor_property('import_mesh', True)
    ui.set_editor_property('import_as_skeletal', False)
    ui.set_editor_property('import_materials', False)
    ui.set_editor_property('import_textures', False)
    ui.set_editor_property('mesh_type_to_import', unreal.FBXImportType.FBXIT_STATIC_MESH)
    data = ui.get_editor_property('static_mesh_import_data')
    data.set_editor_property('vertex_color_import_option', unreal.VertexColorImportOption.REPLACE)
    data.set_editor_property('auto_generate_collision', True)
    data.set_editor_property('combine_meshes', True)
    task.set_editor_property('options', ui)
    asset_tools.import_asset_tasks([task])
    return list(task.get_editor_property('imported_object_paths'))


def run():
    mat = vertex_color_material()
    files = sorted(glob.glob(os.path.join(SRC, '*.fbx')))
    for f in files:
        for p in import_static(f):
            asset = unreal.load_asset(p)
            if isinstance(asset, unreal.StaticMesh):
                n = len(asset.get_editor_property('static_materials'))
                for i in range(max(1, n)):
                    asset.set_material(i, mat)
                unreal.EditorAssetLibrary.save_loaded_asset(asset)
    unreal.log(f'LODO: {len(files)} objetos importados em {DEST}')


run()
