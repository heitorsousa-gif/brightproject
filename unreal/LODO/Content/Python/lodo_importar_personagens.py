"""Importa os personagens low-poly do Blender (Tião e Jaci) para /Game/LODO/Characters.

No editor: Tools > Execute Python Script... e escolha este arquivo.

Cada personagem tem uma textura pintada T_<Nome>.png (pele, rugas, tecido, lama) assada
no Blender. O script cria o material M_LODO_Personagem (parâmetro de textura "Cor") e uma
instância MI_<Nome> por personagem. Objetos sem textura (o cajado) usam
M_LODO_CorDeVertice, que lê as cores de vértice.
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
CHAR_MAT_PATH = '/Game/LODO/Materials/M_LODO_Personagem'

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


def character_material():
    if unreal.EditorAssetLibrary.does_asset_exist(CHAR_MAT_PATH):
        return unreal.load_asset(CHAR_MAT_PATH)
    folder, name = CHAR_MAT_PATH.rsplit('/', 1)
    mat = asset_tools.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())
    tex = mel.create_material_expression(mat, unreal.MaterialExpressionTextureSampleParameter2D, -500, 0)
    tex.set_editor_property('parameter_name', 'Cor')
    mel.connect_material_property(tex, 'RGB', unreal.MaterialProperty.MP_BASE_COLOR)
    rough = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -400, 260)
    rough.set_editor_property('r', 0.8)
    mel.connect_material_property(rough, '', unreal.MaterialProperty.MP_ROUGHNESS)
    spec = mel.create_material_expression(mat, unreal.MaterialExpressionConstant, -400, 360)
    spec.set_editor_property('r', 0.3)
    mel.connect_material_property(spec, '', unreal.MaterialProperty.MP_SPECULAR)
    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)
    return mat


def textured_instance(folder):
    """Importa T_<pasta>.png e cria MI_<pasta> com ela; None se não houver textura."""
    png = os.path.join(SRC, folder, f'T_{folder}.png')
    if not os.path.exists(png):
        return None
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', png)
    task.set_editor_property('destination_path', f'{DEST}/{folder}')
    task.set_editor_property('automated', True)
    task.set_editor_property('save', True)
    task.set_editor_property('replace_existing', True)
    asset_tools.import_asset_tasks([task])
    tex = unreal.load_asset(f'{DEST}/{folder}/T_{folder}')
    mi_path = f'{DEST}/{folder}/MI_{folder}'
    if unreal.EditorAssetLibrary.does_asset_exist(mi_path):
        mi = unreal.load_asset(mi_path)
    else:
        mi = asset_tools.create_asset(f'MI_{folder}', f'{DEST}/{folder}', unreal.MaterialInstanceConstant,
                                      unreal.MaterialInstanceConstantFactoryNew())
    mi.set_editor_property('parent', character_material())
    mel.set_material_instance_texture_parameter_value(mi, 'Cor', tex)
    unreal.EditorAssetLibrary.save_loaded_asset(mi)
    return mi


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
        skin = textured_instance(folder)
        for filename, skeletal in files:
            if not os.path.exists(os.path.join(SRC, folder, filename)):
                unreal.log_warning(f'LODO: {folder}/{filename} não encontrado, pulando')
                continue
            apply_material(import_fbx(folder, filename, skeletal), skin if (skeletal and skin) else mat)
    unreal.log('LODO: personagens importados em ' + DEST)


run()
