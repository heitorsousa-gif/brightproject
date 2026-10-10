"""Importa os personagens low-poly do Blender (Tião e Jaci) para /Game/LODO/Characters.

No editor: Tools > Execute Python Script... e escolha este arquivo.

As cores dos personagens vêm como cores de vértice (assadas no Blender). O script
cria o material M_LODO_CorDeVertice, que lê essas cores, e aplica em todas as
seções dos modelos e dos objetos de mão.
"""
import os

import unreal

SRC = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), 'SourceArt', 'Characters')
DEST = '/Game/LODO/Characters'
# pasta: [(arquivo, é esqueletal)]
CHARACTERS = {
    'Tiao': [('SK_Tiao.fbx', True), ('SM_Cajado.fbx', False)],
    'Jaci': [('SK_Jaci.fbx', True)],
}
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


def import_fbx(folder, filename, skeletal):
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', os.path.join(SRC, folder, filename))
    task.set_editor_property('destination_path', f'{DEST}/{folder}')
    task.set_editor_property('automated', True)
    task.set_editor_property('save', True)
    task.set_editor_property('replace_existing', True)
    # opções do importador FBX clássico (ignoradas se o Interchange estiver ativo;
    # nesse caso os padrões do Interchange já importam as cores de vértice)
    ui = unreal.FbxImportUI()
    ui.set_editor_property('import_mesh', True)
    ui.set_editor_property('import_as_skeletal', skeletal)
    ui.set_editor_property('import_materials', False)
    ui.set_editor_property('import_textures', False)
    ui.set_editor_property('import_animations', False)
    if skeletal:
        ui.set_editor_property('mesh_type_to_import', unreal.FBXImportType.FBXIT_SKELETAL_MESH)
        data = ui.get_editor_property('skeletal_mesh_import_data')
    else:
        ui.set_editor_property('mesh_type_to_import', unreal.FBXImportType.FBXIT_STATIC_MESH)
        data = ui.get_editor_property('static_mesh_import_data')
    data.set_editor_property('vertex_color_import_option', unreal.VertexColorImportOption.REPLACE)
    task.set_editor_property('options', ui)
    asset_tools.import_asset_tasks([task])
    paths = list(task.get_editor_property('imported_object_paths'))
    unreal.log(f'LODO: importado {filename} -> {paths}')
    return paths


def apply_material(paths, mat):
    for p in paths:
        asset = unreal.load_asset(p)
        if isinstance(asset, unreal.SkeletalMesh):
            mats = asset.get_editor_property('materials')
            new = []
            for m in mats:
                m.set_editor_property('material_interface', mat)
                new.append(m)
            asset.set_editor_property('materials', new)
            unreal.EditorAssetLibrary.save_loaded_asset(asset)
        elif isinstance(asset, unreal.StaticMesh):
            n = len(asset.get_editor_property('static_materials'))
            for i in range(max(1, n)):
                asset.set_material(i, mat)
            unreal.EditorAssetLibrary.save_loaded_asset(asset)


def run():
    mat = vertex_color_material()
    for folder, files in CHARACTERS.items():
        for filename, skeletal in files:
            if not os.path.exists(os.path.join(SRC, folder, filename)):
                unreal.log_warning(f'LODO: {folder}/{filename} não encontrado, pulando')
                continue
            apply_material(import_fbx(folder, filename, skeletal), mat)
    unreal.log('LODO: personagens importados em ' + DEST)


run()
