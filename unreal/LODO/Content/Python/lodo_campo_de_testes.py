"""Monta o mapa /Game/LODO/Maps/CampoDeTestes (greybox das mecânicas).

No editor da Unreal: Tools > Execute Python Script... e escolha este arquivo.
Ou no console Python do editor:  exec(open(r'<caminho>/lodo_campo_de_testes.py').read())

O layout é descrito em metros no sistema do protótipo web (x direita, y cima,
z para trás) e convertido para a Unreal (cm, X frente, Y direita, Z cima).
"""
import unreal

MAP_PATH = '/Game/LODO/Maps/CampoDeTestes'
MAT_DIR = '/Game/LODO/Greybox/Materiais'

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
CUBE = unreal.load_asset('/Engine/BasicShapes/Cube.Cube')
BASE_MAT = unreal.load_asset('/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial')

OLD_GROUND = -5.0
BASE = OLD_GROUND - 1.0


def to_ue(x, y, z):
    """metros (web) -> centímetros (Unreal)."""
    return unreal.Vector(-z * 100.0, x * 100.0, y * 100.0)


_mats = {}


def material(name, rgb):
    if name in _mats:
        return _mats[name]
    path = f'{MAT_DIR}/MI_{name}'
    mi = unreal.load_asset(path) if unreal.EditorAssetLibrary.does_asset_exist(path) else None
    if mi is None:
        mi = asset_tools.create_asset(f'MI_{name}', MAT_DIR, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
        unreal.MaterialEditingLibrary.set_material_instance_parent(mi, BASE_MAT)
    unreal.MaterialEditingLibrary.set_material_instance_vector_parameter_value(mi, 'Color', unreal.LinearColor(rgb[0], rgb[1], rgb[2], 1.0))
    unreal.EditorAssetLibrary.save_loaded_asset(mi)
    _mats[name] = mi
    return mi


def hex_rgb(h):
    r, g, b = (h >> 16) & 255, (h >> 8) & 255, h & 255
    # sRGB -> linear aproximado para o parâmetro de cor
    return tuple((c / 255.0) ** 2.2 for c in (r, g, b))


def box(x0, y0, z0, x1, y1, z1, color=0xbdb5a4, label='Bloco', folder='Greybox', collision=True):
    center = to_ue((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    actor = eas.spawn_actor_from_class(unreal.StaticMeshActor, center, unreal.Rotator())
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    comp = actor.static_mesh_component
    comp.set_static_mesh(CUBE)
    actor.set_actor_scale3d(unreal.Vector(abs(z1 - z0), abs(x1 - x0), abs(y1 - y0)))  # cubo da engine = 1 m
    comp.set_material(0, material(f'{color:06x}', hex_rgb(color)))
    if not collision:
        comp.set_collision_profile_name('NoCollision')
    return actor


def roof(x0, z0, x1, z1, top, color=0xc9b48a, label='Laje'):
    box(x0, BASE, z0, x1, top - 0.25, z1, color, label + '_Parede')
    box(x0 - 0.05, top - 0.25, z0 - 0.05, x1 + 0.05, top, z1 + 0.05, 0xa8a294, label)


def sign(x, y, z, title, lines):
    pos = to_ue(x, y + 2.3, z)
    actor = eas.spawn_actor_from_class(unreal.TextRenderActor, pos, unreal.Rotator(roll=0, pitch=0, yaw=180))
    actor.set_actor_label(f'Placa_{title}')
    actor.set_folder_path('Placas')
    tr = actor.get_editor_property('text_render')
    tr.set_text(unreal.Text(title + '<br>' + '<br>'.join(lines)))
    tr.set_editor_property('world_size', 16.0)
    tr.set_editor_property('text_render_color', unreal.Color(r=240, g=232, b=210, a=255))
    try:
        tr.set_editor_property('horizontal_alignment', unreal.HorizTextAligment.EHTA_CENTER)
    except Exception:  # nome do enum varia entre versões
        pass
    box(x - 0.05, y, z - 0.05, x + 0.05, y + 2.1, z + 0.05, 0x7a6a50, 'Placa_Poste', 'Placas')
    return actor


PROPS = '/Game/LODO/Props'


def ensure_props():
    """Importa o kit de Teresina se ainda não estiver no projeto."""
    if not unreal.EditorAssetLibrary.does_asset_exist(f'{PROPS}/SM_CaixaDagua'):
        try:
            import lodo_importar_props  # noqa: F401  (importar executa a importação)
        except Exception as e:  # sem os FBX, o mapa usa blocos simples
            unreal.log_warning(f'LODO: kit de objetos indisponível ({e})')
    return unreal.EditorAssetLibrary.does_asset_exist(f'{PROPS}/SM_CaixaDagua')


def prop(name, x, y, z, yaw=0.0, folder='Cenario', scale=1.0, collision=True):
    """Coloca um objeto do kit (coordenadas em metros do layout)."""
    path = f'{PROPS}/{name}'
    if not unreal.EditorAssetLibrary.does_asset_exist(path):
        return None
    actor = eas.spawn_actor_from_class(unreal.StaticMeshActor, to_ue(x, y, z), unreal.Rotator(roll=0, pitch=0, yaw=yaw))
    actor.set_actor_label(name.replace('SM_', ''))
    actor.set_folder_path(folder)
    actor.static_mesh_component.set_static_mesh(unreal.load_asset(path))
    actor.set_actor_scale3d(unreal.Vector(scale, scale, scale))
    if not collision:
        actor.static_mesh_component.set_collision_profile_name('NoCollision')
    return actor


def pickup(item, qty, x, y, z):
    a = eas.spawn_actor_from_class(unreal.LodoPickup, to_ue(x, y + 0.06, z), unreal.Rotator())
    a.set_actor_label(f'Item_{item}')
    a.set_folder_path('Coleta')
    a.set_editor_property('item', item)
    a.set_editor_property('qty', qty)
    return a


def container(label, x, y, z, loot, hold, size, color):
    sx, sy, sz = size
    a = eas.spawn_actor_from_class(unreal.LodoContainer, to_ue(x, y + sz / 2, z), unreal.Rotator())
    a.set_actor_label(f'Conteiner_{label}')
    a.set_folder_path('Coleta')
    a.set_editor_property('label', label)
    a.set_editor_property('hold_time', hold)
    entries = []
    for item, qty in loot:
        e = unreal.LodoLoot()
        e.set_editor_property('item', item)
        e.set_editor_property('qty', qty)
        entries.append(e)
    a.set_editor_property('loot', entries)
    # malha base 90 x 60 x 70 cm (X frente = profundidade, Y = largura)
    a.set_actor_scale3d(unreal.Vector(sy / 0.9, sx / 0.6, sz / 0.7))
    comp = a.get_component_by_class(unreal.StaticMeshComponent)
    if comp:
        comp.set_material(0, material(f'{color:06x}', hex_rgb(color)))
    return a


def readable(title, body, x, y, z, verb='Ler', radius=180.0):
    a = eas.spawn_actor_from_class(unreal.LodoReadable, to_ue(x, y, z), unreal.Rotator())
    a.set_actor_label(f'Leitura_{title}')
    a.set_folder_path('Leitura')
    a.set_editor_property('title', title)
    a.set_editor_property('body', body)
    a.set_editor_property('verb', verb)
    a.set_editor_property('radius', radius)
    return a


def build():
    if unreal.EditorAssetLibrary.does_asset_exist(MAP_PATH):
        # reconstrução: abre o mapa existente e limpa os atores
        les.load_level(MAP_PATH)
        keep = (unreal.WorldSettings, unreal.Brush)
        eas.destroy_actors([a for a in eas.get_all_level_actors() if not isinstance(a, keep)])
    else:
        les.new_level(MAP_PATH)

    has_props = ensure_props()

    # ---- ambiente: sol, céu, luz do céu, neblina volumétrica ----------------
    sun = eas.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2000), unreal.Rotator(roll=0, pitch=-18, yaw=-35))
    sun.set_actor_label('Sol')
    lc = sun.get_editor_property('light_component')
    lc.set_editor_property('intensity', 8.0)
    lc.set_editor_property('light_color', unreal.Color(r=255, g=214, b=168, a=255))
    lc.set_editor_property('atmosphere_sun_light', True)
    eas.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
    sky = eas.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 1500), unreal.Rotator())
    sky.get_editor_property('light_component').set_editor_property('real_time_capture', True)
    fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator())
    fc = fog.get_editor_property('component')
    fc.set_editor_property('fog_density', 0.03)
    fc.set_editor_property('volumetric_fog', True)
    eas.spawn_actor_from_class(unreal.PlayerStart, to_ue(0, 3.0 + 1.0, 2.0), unreal.Rotator()).set_actor_label('Inicio')

    # ---- água: superfície visual + volume de nado -------------------------
    box(-200, -0.06, -200, 200, 0.0, 120, 0x1d2416, 'Agua_Superficie', 'Agua', collision=False)
    water = eas.spawn_actor_from_class(unreal.LodoWaterBody, to_ue(-7, -3.0, -30), unreal.Rotator())
    water.set_actor_label('Agua_Volume')
    water.set_folder_path('Agua')
    water.get_editor_property('volume').set_box_extent(unreal.Vector(5000, 4000, 300))

    # ---- 1 · início + agachar -------------------------------------------
    roof(-7, -14, 7, 4, 3, 0xd6b25e, 'A_Inicio')
    box(-5, 3, -4.3, -2, 4.0, -4, 0x9a968c, 'Cobertura_Baixa_1')
    box(2, 3, -4.3, 5, 4.0, -4, 0x9a968c, 'Cobertura_Baixa_2')
    box(-7, 3, -6.8, -1.8, 6.2, -6.5, 0xb7a58a, 'Muro_Tunel_E')
    box(1.8, 3, -6.8, 7, 6.2, -6.5, 0xb7a58a, 'Muro_Tunel_D')
    box(-1.8, 3, -9.2, -1.5, 6.2, -6.5, 0x8a8478, 'Tunel_Lado_E')
    box(1.5, 3, -9.2, 1.8, 6.2, -6.5, 0x8a8478, 'Tunel_Lado_D')
    box(-1.5, 4.15, -9.2, 1.5, 6.2, -6.5, 0x9a8a70, 'Tunel_Teto')
    sign(-3.5, 3, -1.2, '1 - AGACHAR', ['C alterna agachado (Ctrl segura)', 'Passe pelo vão baixo'])
    if has_props:
        prop('SM_CaixaDagua', 5.2, 3.0, 2.2, 20)
        prop('SM_Rede', 1.5, 3.0, 1.5, 0)
        prop('SM_CadeiraPlastico', -1.2, 3.0, -1.5, 140)
        prop('SM_CadeiraPlastico', 4.6, 3.0, -2.2, 200)
    else:
        box(4.5, 3, 1.5, 5.9, 4.4, 2.9, 0x2f6fb0, 'Caixa_Dagua')

    # ---- 2 · obstáculo baixo / 3 · escalar --------------------------------
    roof(-7, -32, 7, -14, 3, 0xc98f6b, 'B_Patio')
    box(-7, 3, -17.3, 7, 3.9, -17.0, 0x9fb7a4, 'Muro_Baixo')
    sign(4.5, 3, -15.2, '2 - OBSTACULO', ['Muro baixo e fino:', 'Espaço pula por cima'])
    roof(-7, -26, 0, -22, 4.1, 0xb7c4cf, 'Degrau_1m')
    roof(-7, -32, 0, -26, 5.9, 0xd4a373, 'Degrau_1m80')
    roof(0.5, -32, 7, -26, 7.2, 0x8fa88a, 'Parede_Alta_Demais')
    sign(2.5, 3, -20.5, '3 - ESCALAR', ['Bordas até ~2,3 m: Espaço', 'A verde é alta demais'])

    # ---- 4 · descer -------------------------------------------------------
    roof(-7, -46, 0, -32, 5.9, 0xd9c9a3, 'C_Alto')
    roof(0, -40, 7, -36, 4.9, 0xc77b6e, 'Desce_Andando_1m')
    roof(0, -46, 7, -41, 3.0, 0xa9a39a, 'Pendura_e_Solta_3m')
    sign(-3.5, 5.9, -33.2, '4 - DESCER', ['Borda baixa: só andar', 'Borda alta: Espaço pendura e solta'])

    # ---- 5 · saltar vão marcado -----------------------------------------
    roof(0, -56, 7, -48.5, 3.0, 0xe0d8c8, 'D_Outro_Lado')
    ma = eas.spawn_actor_from_class(unreal.LodoJumpMarker, to_ue(3.5, 3.0, -45.7), unreal.Rotator())
    mb = eas.spawn_actor_from_class(unreal.LodoJumpMarker, to_ue(3.5, 3.0, -48.9), unreal.Rotator(roll=0, pitch=0, yaw=180))
    for m, lbl in ((ma, 'Giz_A'), (mb, 'Giz_B')):
        m.set_actor_label(lbl)
        m.set_folder_path('Saltos')
    ma.set_editor_property('partner', mb)
    mb.set_editor_property('partner', ma)
    sign(6.0, 3.0, -42, '5 - SALTAR', ['Só onde tem marca de giz', 'Aproxime-se e aperte Espaço'])

    # ---- 6 · coleta -------------------------------------------------------
    roof(-7, -56, 0, -48.5, 3.0, 0xd6b25e, 'E_Coleta')
    sign(-3.5, 3.0, -49.2, '6 - COLETA', ['E pega itens soltos', 'Segure E para vasculhar', 'Tab: mochila e criação'])
    for item, qty, x, z in [
        ('pano', 1, -5.5, -51), ('cachaca', 1, -4.2, -52.5), ('lamina', 1, -2.5, -51.2), ('fita', 1, -1.2, -53),
        ('garrafa', 1, 1.5, -51), ('municao', 4, 3.0, -52.5), ('rapadura', 1, 5.0, -51.5), ('agua', 1, 5.6, -54.5),
        ('pano', 1, -6.0, -55), ('cachaca', 1, 2.0, -55.2),
    ]:
        pickup(item, qty, x, 3.0, z)
    box(-4.4, 3.8, -55.05, -2.6, 3.9, -54.15, 0xc0a070, 'Mesa')
    for ox, oz in ((-0.8, -0.35), (0.8, -0.35), (-0.8, 0.35), (0.8, 0.35)):
        box(-3.5 + ox - 0.035, 3, -54.6 + oz - 0.035, -3.5 + ox + 0.035, 3.8, -54.6 + oz + 0.035, 0x8a7656, 'Mesa_Perna')
    pickup('fita', 1, -3.9, 3.9, -54.6)
    pickup('lamina', 1, -3.1, 3.9, -54.5)
    container('caixote', -6.0, 3.0, -53, [('pano', 1), ('garrafa', 1)], 1.2, (0.9, 0.6, 0.7), 0xd0c0a0)
    container('armário', 0.6, 3.0, -55.5, [('municao', 3), ('cachaca', 1)], 1.6, (0.9, 0.5, 1.4), 0x8a6a4a)
    container('mochila', 4.0, 3.0, -55.0, [('kit', 1), ('farinha', 1)], 1.0, (0.4, 0.25, 0.4), 0x4a5a3a)

    # ---- 7 · água ---------------------------------------------------------
    # rampa de entulho em degraus descendo para a água
    steps = 12  # 37 cm por degrau: abaixo do limite de passo (45 cm), sobe andando
    for i in range(steps):
        t0, t1 = i / steps, (i + 1) / steps
        h = -1.5 + 4.5 * (t0 + t1) / 2
        box(-12 + 5 * t0, OLD_GROUND, -55.5, -12 + 5 * t1, h, -52.5, 0x9a8a78, f'Rampa_{i}')
    roof(-21, -62, -15, -50, 0.6, 0x8fa88a, 'F_Borda_Baixa')
    sign(-18, 0.6, -50.8, '7 - AGUA', ['Nadar é lento e barulhento', 'Suba em bordas baixas com Espaço'])

    # ---- orelhão e cenário em volta ------------------------------------
    if has_props:
        prop('SM_Orelhao', -5.6, 3.0, 2.6, 90)
        prop('SM_Barril', 5.6, 3.0, -50.2, 0)
        prop('SM_Barril', 6.2, 3.0, -50.6, 30)
        prop('SM_Caixote', -6.2, 3.0, -50.0, 15)
        # casas meio submersas e árvores em volta do percurso (só cenário)
        for i, (x, z, yaw, cor) in enumerate([(-16, -8, 90, ''), (-15, -26, 90, '_VerdeAgua'), (14, -10, -90, '_Ocre'),
                                              (14, -30, -90, ''), (-14, -40, 90, '_Ocre'), (15, -62, 180, '_VerdeAgua')]):
            prop('SM_CasaPlatibanda' + cor, x, -1.4, z, yaw, folder='Cenario/Casas')
        for x, z in ((-11, 6), (10, -18), (-12, -34), (11, -44), (-24, -48)):
            prop('SM_Carnauba', x, -4.0, z, x * 7, folder='Cenario/Arvores')
        prop('SM_Mangueira', 12, -4.0, 4, 0, folder='Cenario/Arvores')
        prop('SM_Mangueira', -26, -4.0, -60, 40, folder='Cenario/Arvores')
        prop('SM_Poste', 8.5, -5.0, -12, 0, folder='Cenario')
        prop('SM_Poste', -8.5, -5.0, -30, 0, folder='Cenario')
        for x, z, yaw in ((-9, -12, 0), (9, -24, 50), (-10, -58, 120), (2, -47.3, 0), (-13, -51, 80)):
            prop('SM_Aguape', x, 0.0, z, yaw, folder='Cenario/Aguape', collision=False)
    else:
        box(-6.1, 3, 2.1, -5.1, 5.2, 3.1, 0xe2782c, 'Orelhao')
    readable('Orelhão', 'Sem linha desde 2032.\nAlguém deixou um recado a caneta:\n"testando, testando, 1 2 3".', -5.6, 4.4, 1.7, verb='Examinar')

    les.save_current_level()
    unreal.log('LODO: Campo de testes montado em ' + MAP_PATH)


build()
