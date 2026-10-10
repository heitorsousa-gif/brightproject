"""Biblioteca de materiais PBR procedurais (Cycles/EEVEE) para o LODO.

Tudo é gerado por nós, sem texturas externas, e pode ser "assado" para
mapas de textura antes de exportar para o Unity (ver bake.py).
"""
import bpy
from mathutils import Vector

_cache = {}


class N:
    """Ajudante para montar node trees com menos verbosidade."""

    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.nodes = self.nt.nodes
        self.links = self.nt.links
        self.x = 0

    def add(self, kind, **props):
        n = self.nodes.new(kind)
        n.location = (self.x, 0)
        self.x -= 200
        inputs = props.pop('inputs', {})
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in inputs.items():
            self.set(n, k, v)
        return n

    def set(self, node, socket, value):
        s = node.inputs[socket]
        if hasattr(value, 'bl_idname') or isinstance(value, bpy.types.NodeSocket):
            self.link(value, s)
        else:
            if isinstance(value, (tuple, list)) and hasattr(s.default_value, '__len__') and len(value) == 3 and len(s.default_value) == 4:
                value = (*value, 1.0)
            s.default_value = value

    def link(self, out, inp):
        if isinstance(out, bpy.types.Node):
            out = out.outputs[0]
        self.links.new(out, inp)

    # atalhos -------------------------------------------------------------
    def coord(self, kind='Object'):
        tc = self.add('ShaderNodeTexCoord')
        return tc.outputs[kind]

    def mapping(self, vec, scale=(1, 1, 1), rot=(0, 0, 0)):
        m = self.add('ShaderNodeMapping', inputs={'Scale': scale, 'Rotation': rot})
        self.link(vec, m.inputs['Vector'])
        return m.outputs['Vector']

    def noise(self, vec, scale=5, detail=6, rough=0.55, out='Fac'):
        n = self.add('ShaderNodeTexNoise', inputs={'Scale': scale, 'Detail': detail, 'Roughness': rough})
        self.link(vec, n.inputs['Vector'])
        return n.outputs[out]

    def voronoi(self, vec, scale=5, feature='F1', out='Distance', randomness=1.0):
        n = self.add('ShaderNodeTexVoronoi', feature=feature, inputs={'Scale': scale, 'Randomness': randomness})
        self.link(vec, n.inputs['Vector'])
        return n.outputs[out]

    def wave(self, vec, scale=5, kind='BANDS', direction='X', profile='SIN', distortion=0.0, detail=2):
        n = self.add('ShaderNodeTexWave', wave_type=kind, bands_direction=direction, wave_profile=profile,
                     inputs={'Scale': scale, 'Distortion': distortion, 'Detail': detail})
        self.link(vec, n.inputs['Vector'])
        return n.outputs['Fac']

    def ramp(self, fac, stops, interp='LINEAR'):
        r = self.add('ShaderNodeValToRGB')
        r.color_ramp.interpolation = interp
        els = r.color_ramp.elements
        while len(els) > 1:
            els.remove(els[-1])
        for i, (pos, col) in enumerate(stops):
            e = els[0] if i == 0 else els.new(pos)
            e.position = pos
            e.color = col if len(col) == 4 else (*col, 1.0)
        self.link(fac, r.inputs['Fac'])
        return r.outputs['Color']

    def mix(self, a, b, fac, blend='MIX'):
        m = self.add('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self.set(m, 6, a) if not isinstance(a, tuple) else setattr(m.inputs[6], 'default_value', (*a, 1) if len(a) == 3 else a)
        self.set(m, 7, b) if not isinstance(b, tuple) else setattr(m.inputs[7], 'default_value', (*b, 1) if len(b) == 3 else b)
        self.set(m, 0, fac)
        return m.outputs[2]

    def math(self, op, a, b=0.5, clamp=False):
        m = self.add('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.set(m, 0, a)
        self.set(m, 1, b)
        return m.outputs[0]

    def sep(self, vec):
        s = self.add('ShaderNodeSeparateXYZ')
        self.link(vec, s.inputs[0])
        return s.outputs

    def bump(self, height, strength=0.3, distance=0.02, normal=None):
        b = self.add('ShaderNodeBump', inputs={'Strength': strength, 'Distance': distance})
        self.link(height, b.inputs['Height'])
        if normal is not None:
            self.link(normal, b.inputs['Normal'])
        return b.outputs['Normal']

    def vmath(self, op, a, b=None):
        m = self.add('ShaderNodeVectorMath', operation=op)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (tuple, list)):
                m.inputs[i].default_value = v
            else:
                self.link(v, m.inputs[i])
        return m.outputs['Value' if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else 'Vector']

    def smooth(self, value, lo, hi, invert=False):
        """0 abaixo de lo, 1 acima de hi (suave); invert troca os lados."""
        m = self.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.set(m, 'Value', value)
        m.inputs['From Min'].default_value = lo
        m.inputs['From Max'].default_value = hi
        m.inputs['To Min'].default_value = 1.0 if invert else 0.0
        m.inputs['To Max'].default_value = 0.0 if invert else 1.0
        return m.outputs['Result']

    def attr(self, name):
        a = self.add('ShaderNodeAttribute', attribute_name=name)
        return a.outputs['Vector']

    def principled(self, **inputs):
        p = self.nodes.get('Principled BSDF')
        for k, v in inputs.items():
            self.set(p, k, v)
        return p


def new_material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name], None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, N(m)


def get(kind, **kw):
    key = (kind, tuple(sorted(kw.items())))
    if key in _cache and _cache[key].name in bpy.data.materials:
        return _cache[key]
    fn = LIB[kind]
    mat = fn(**kw)
    _cache[key] = mat
    return mat


# ---------------------------------------------------------------------------
# Pele / personagens

def skin(tone=(0.42, 0.25, 0.16), name='Pele', weathered=0.6):
    m, n = new_material(f'{name}')
    if n is None:
        return m
    co = n.coord('Object')
    var = n.noise(co, scale=8, detail=4)
    blot = n.noise(co, scale=35, detail=2)
    base = n.mix(tone, tuple(c * 0.75 for c in tone), var)
    base = n.mix(base, (tone[0] * 1.15, tone[1] * 0.85, tone[2] * 0.8), n.math('MULTIPLY', blot, 0.35))
    pores = n.noise(co, scale=900, detail=1)
    wrink = n.voronoi(co, scale=120, feature='DISTANCE_TO_EDGE')
    lumps = n.noise(co, scale=60, detail=6, rough=0.7)
    h = n.math('ADD', n.math('MULTIPLY', pores, 0.5), n.math('MULTIPLY', wrink, 0.6 * weathered))
    h = n.math('ADD', h, n.math('MULTIPLY', lumps, 0.35 * weathered))
    rough = n.ramp(n.noise(co, scale=20), [(0, (0.38, 0.38, 0.38)), (1, (0.6, 0.6, 0.6))])
    n.principled(**{'Base Color': base, 'Roughness': rough, 'Subsurface Weight': 0.25,
                    'Subsurface Radius': (1.0, 0.35, 0.2), 'Subsurface Scale': 0.012,
                    'Normal': n.bump(h, 0.12 + 0.2 * weathered, 0.002), 'Sheen Weight': 0.05})
    return m


def eye(name='Olho'):
    """Íris/pupila pela direção da normal (frente = -Y), independente do UV."""
    m, n = new_material(name)
    if n is None:
        return m
    nrm = n.coord('Normal')
    front = n.math('MULTIPLY', n.sep(nrm)[1], -1.0)
    col = n.ramp(front, [(0.0, (0.75, 0.72, 0.66)), (0.88, (0.72, 0.68, 0.62)), (0.9, (0.09, 0.045, 0.015)),
                         (0.965, (0.05, 0.025, 0.01)), (0.975, (0.005, 0.005, 0.005))], 'LINEAR')
    n.principled(**{'Base Color': col, 'Roughness': 0.05, 'Coat Weight': 1.0, 'Coat Roughness': 0.02})
    return m


def plaid(colors=((0.32, 0.07, 0.05), (0.12, 0.05, 0.04), (0.72, 0.62, 0.5)), scale=14.0, name='Xadrez', dirt=0.5, fade=0.35,
          sheen=0.4):
    """Flanela xadrez desbotada (inspirada no figurino de referência)."""
    m, n = new_material(name)
    if n is None:
        return m
    uv = n.mapping(n.coord('UV'), (scale, scale, 1))
    sx = n.wave(uv, 1, 'BANDS', 'X', 'SAW')
    sy = n.wave(uv, 1, 'BANDS', 'Y', 'SAW')
    bx = n.ramp(sx, [(0, (0, 0, 0)), (0.45, (0, 0, 0)), (0.46, (1, 1, 1))], 'CONSTANT')
    by = n.ramp(sy, [(0, (0, 0, 0)), (0.45, (0, 0, 0)), (0.46, (1, 1, 1))], 'CONSTANT')
    lx = n.ramp(sx, [(0, (0, 0, 0)), (0.2, (0, 0, 0)), (0.21, (1, 1, 1)), (0.24, (0, 0, 0))], 'CONSTANT')
    ly = n.ramp(sy, [(0, (0, 0, 0)), (0.2, (0, 0, 0)), (0.21, (1, 1, 1)), (0.24, (0, 0, 0))], 'CONSTANT')
    dark = n.math('ADD', n.math('MULTIPLY', bx, 0.5), n.math('MULTIPLY', by, 0.5))
    col = n.mix(colors[0], colors[1], dark)
    lines = n.math('MAXIMUM', lx, ly)
    col = n.mix(col, colors[2], n.math('MULTIPLY', lines, 0.6))
    # trama do tecido + desbotado + sujeira
    co = n.coord('Object')
    weave = n.wave(n.mapping(n.coord('UV'), (420, 420, 1)), 1, 'BANDS', 'X', 'SIN')
    fade_n = n.noise(co, scale=3, detail=3)
    col = n.mix(col, (0.55, 0.5, 0.42), n.math('MULTIPLY', fade_n, fade))
    grime = n.ramp(n.noise(co, scale=6, detail=8), [(0.45, (0, 0, 0)), (0.75, (1, 1, 1))])
    col = n.mix(col, (0.12, 0.1, 0.07), n.math('MULTIPLY', grime, dirt))
    n.principled(**{'Base Color': col, 'Roughness': 0.9, 'Sheen Weight': sheen, 'Sheen Roughness': 0.6,
                    'Normal': n.bump(weave, 0.15, 0.001)})
    return m


def fabric(color=(0.15, 0.17, 0.19), name='Tecido', dirt=0.5, scale=300):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    weave = n.wave(n.mapping(n.coord('UV'), (scale, scale, 1)), 1, 'BANDS', 'X', 'SIN')
    var = n.noise(co, scale=4, detail=4)
    col = n.mix(color, tuple(c * 1.35 for c in color), var)
    mud = n.ramp(n.noise(co, scale=5, detail=10), [(0.5, (0, 0, 0)), (0.72, (1, 1, 1))])
    col = n.mix(col, (0.16, 0.12, 0.07), n.math('MULTIPLY', mud, dirt))
    n.principled(**{'Base Color': col, 'Roughness': 0.92, 'Sheen Weight': 0.3, 'Normal': n.bump(weave, 0.2, 0.001)})
    return m


def leather(color=(0.23, 0.12, 0.05), name='Couro', wear=0.7):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    grain = n.voronoi(co, scale=220, feature='DISTANCE_TO_EDGE')
    cracks = n.voronoi(co, scale=40, feature='DISTANCE_TO_EDGE')
    edgewear = n.noise(co, scale=12, detail=6)
    col = n.mix(color, tuple(min(1, c * 1.5 + 0.02) for c in color), n.math('MULTIPLY', edgewear, wear * 0.6))
    col = n.mix(col, tuple(c * 0.5 for c in color), n.ramp(cracks, [(0.0, (1, 1, 1)), (0.04, (0, 0, 0))]))
    rough = n.ramp(edgewear, [(0, (0.35, 0.35, 0.35)), (1, (0.75, 0.75, 0.75))])
    h = n.math('ADD', grain, n.math('MULTIPLY', cracks, 0.5))
    n.principled(**{'Base Color': col, 'Roughness': rough, 'Normal': n.bump(h, 0.35, 0.002)})
    return m


def rubber(color=(0.03, 0.03, 0.03), name='Borracha', mud_height=0.35):
    """Bota de borracha com lama acumulada de baixo para cima."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    z = n.sep(co)[2]
    mudmask = n.math('LESS_THAN', n.math('ADD', z, n.math('MULTIPLY', n.noise(co, 8, 6), 0.12)), mud_height)
    col = n.mix(color, (0.2, 0.15, 0.09), mudmask)
    rough = n.mix((0.35, 0.35, 0.35), (0.85, 0.85, 0.85), mudmask)
    n.principled(**{'Base Color': col, 'Roughness': rough, 'Normal': n.bump(n.noise(co, 60, 4), 0.25, 0.003)})
    return m


def metal(color=(0.35, 0.35, 0.36), name='Metal', rust=0.4, paint=None):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    r = n.ramp(n.noise(co, scale=6, detail=10, rough=0.7), [(0.45, (0, 0, 0)), (0.62, (1, 1, 1))])
    rmask = n.math('MULTIPLY', r, rust)
    base = paint or color
    rustcol = n.mix((0.35, 0.12, 0.04), (0.18, 0.07, 0.03), n.noise(co, 40, 3))
    col = n.mix(base, rustcol, rmask)
    metallic = 0.0 if paint else 0.9
    n.principled(**{'Base Color': col, 'Metallic': n.math('MULTIPLY', n.math('SUBTRACT', 1, rmask), metallic),
                    'Roughness': n.mix((0.35, 0.35, 0.35), (0.9, 0.9, 0.9), rmask),
                    'Normal': n.bump(n.noise(co, 50, 6), n.math('MULTIPLY', rmask, 0.6), 0.004)})
    return m


def canvas(color=(0.25, 0.26, 0.17), name='Lona', dirt=0.6):
    return fabric(color, name, dirt, 180)


# ---------------------------------------------------------------------------
# Ambiente

def plaster(color=(0.78, 0.66, 0.48), name='Reboco', waterline=0.0, algae_height=0.4, peel=0.5):
    """Reboco pintado descascando, com marca d'água da cheia e lodo na base.
    waterline: altura do mundo (z) onde a água fica."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    world = n.add('ShaderNodeNewGeometry').outputs['Position']
    z = n.sep(world)[2]
    big = n.noise(co, scale=1.2, detail=8, rough=0.6)
    peelmask = n.ramp(n.noise(co, scale=2.2, detail=12, rough=0.65), [(0.6 - peel * 0.15, (0, 0, 0)), (0.62 - peel * 0.15, (1, 1, 1))], 'LINEAR')
    paint = n.mix(color, tuple(c * 0.7 for c in color), big)
    concrete = n.mix((0.42, 0.4, 0.36), (0.3, 0.29, 0.26), n.noise(co, 14, 6))
    col = n.mix(paint, concrete, peelmask)
    # escorridos verticais de umidade
    streak_v = n.mapping(world, (6.0, 6.0, 0.25))
    streaks = n.ramp(n.noise(streak_v, scale=3, detail=4), [(0.55, (0, 0, 0)), (0.8, (1, 1, 1))])
    col = n.mix(col, (0.18, 0.18, 0.12), n.math('MULTIPLY', streaks, 0.55))
    # marca da cheia (faixa escura até ~1 m acima da água) e lodo esverdeado abaixo
    edge = n.math('ADD', waterline + 1.0, n.math('MULTIPLY', n.noise(world, 3, 4), 0.25))
    stain = n.math('LESS_THAN', z, edge)
    col = n.mix(col, n.mix(col, (0.22, 0.2, 0.13), 0.65), stain)
    algae = n.math('LESS_THAN', z, waterline + algae_height)
    col = n.mix(col, (0.1, 0.14, 0.06), n.math('MULTIPLY', algae, 0.85))
    h = n.math('ADD', n.math('MULTIPLY', peelmask, -0.6), n.math('MULTIPLY', n.noise(co, 40, 8), 0.4))
    rough = n.mix((0.85, 0.85, 0.85), (0.5, 0.5, 0.5), algae)
    n.principled(**{'Base Color': col, 'Roughness': rough, 'Normal': n.bump(h, 0.45, 0.01)})
    return m


def concrete(name='Concreto', tint=(0.48, 0.46, 0.42), moss=0.4):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    world = n.add('ShaderNodeNewGeometry').outputs['Position']
    normal = n.add('ShaderNodeNewGeometry').outputs['Normal']
    col = n.mix(tint, tuple(c * 0.6 for c in tint), n.noise(co, 3, 8))
    col = n.mix(col, (0.15, 0.14, 0.12), n.ramp(n.noise(co, 25, 10), [(0.62, (0, 0, 0)), (0.75, (1, 1, 1))]))
    # musgo nas superfícies voltadas para cima
    up = n.sep(normal)[2]
    mossmask = n.math('MULTIPLY', n.ramp(n.noise(world, 1.5, 8), [(0.4, (0, 0, 0)), (0.6, (1, 1, 1))]), n.math('GREATER_THAN', up, 0.6))
    col = n.mix(col, n.mix((0.13, 0.18, 0.06), (0.22, 0.26, 0.1), n.noise(co, 30, 4)), n.math('MULTIPLY', mossmask, moss))
    cracks = n.voronoi(co, 3, 'DISTANCE_TO_EDGE')
    crack = n.ramp(cracks, [(0, (0, 0, 0)), (0.015, (1, 1, 1))])
    col = n.mix((0.05, 0.05, 0.04), col, crack)
    n.principled(**{'Base Color': col, 'Roughness': 0.88,
                    'Normal': n.bump(n.math('ADD', n.noise(co, 60, 6), n.math('MULTIPLY', crack, 0.5)), 0.4, 0.01)})
    return m


def clay_tile(name='Telha'):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    col = n.mix((0.45, 0.17, 0.08), (0.28, 0.1, 0.05), n.noise(co, 2, 6))
    col = n.mix(col, (0.12, 0.13, 0.08), n.ramp(n.noise(co, 1.5, 10), [(0.55, (0, 0, 0)), (0.7, (0.8, 0.8, 0.8))]))
    n.principled(**{'Base Color': col, 'Roughness': 0.75, 'Normal': n.bump(n.noise(co, 80, 4), 0.2, 0.003)})
    return m


def wood(name='Madeira', color=(0.3, 0.2, 0.12), weathered=0.7):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    grain = n.wave(n.mapping(co, (1, 1, 14)), 3, 'BANDS', 'Z', 'SIN', distortion=6, detail=4)
    col = n.mix(color, tuple(c * 0.55 for c in color), grain)
    col = n.mix(col, (0.38, 0.37, 0.33), n.math('MULTIPLY', n.noise(co, 2, 6), weathered))
    n.principled(**{'Base Color': col, 'Roughness': 0.85, 'Normal': n.bump(grain, 0.3, 0.004)})
    return m


def plastic(color=(0.08, 0.25, 0.55), name='Plastico', dirt=0.4):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    col = n.mix(color, (0.15, 0.15, 0.1), n.math('MULTIPLY', n.ramp(n.noise(co, 4, 8), [(0.5, (0, 0, 0)), (0.75, (1, 1, 1))]), dirt))
    n.principled(**{'Base Color': col, 'Roughness': 0.45, 'Specular IOR Level': 0.4})
    return m


def glass_dirty(name='VidroSujo'):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    n.principled(**{'Base Color': (0.1, 0.12, 0.1), 'Roughness': n.ramp(n.noise(co, 8, 6), [(0.3, (0.05, 0.05, 0.05)), (0.7, (0.6, 0.6, 0.6))]),
                    'Metallic': 0.0, 'Specular IOR Level': 0.8})
    return m


def floodwater(name='AguaCheia'):
    """Água turva espelhada: reflexo forte, absorção verde-oliva em volume."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    ripples = n.math('ADD', n.noise(n.mapping(co, (1, 1, 1)), 1.2, 3), n.math('MULTIPLY', n.noise(co, 9, 2), 0.25))
    p = n.principled(**{'Base Color': (0.02, 0.03, 0.015), 'Roughness': 0.03, 'Transmission Weight': 0.0,
                        'Specular IOR Level': 0.5, 'IOR': 1.33, 'Normal': n.bump(ripples, 0.08, 0.02)})
    return m


def leaves(name='Folhas', color=(0.08, 0.16, 0.04)):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    col = n.mix(color, (color[0] * 1.8, color[1] * 1.5, color[2]), n.noise(co, 6, 4))
    col = n.mix(col, (0.25, 0.22, 0.08), n.math('MULTIPLY', n.noise(co, 2, 3), 0.3))
    n.principled(**{'Base Color': col, 'Roughness': 0.6, 'Subsurface Weight': 0.0,
                    'Transmission Weight': 0.15, 'Sheen Weight': 0.1})
    return m


def fungus(name='Lodo', glow=0.6):
    """O fungo: massa úmida verde-oliva com corpos alaranjados."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    cells = n.voronoi(co, 18, 'F1')
    col = n.mix((0.2, 0.22, 0.1), (0.62, 0.36, 0.12), n.ramp(n.noise(co, 4, 6), [(0.5, (0, 0, 0)), (0.65, (1, 1, 1))]))
    col = n.mix(col, (0.08, 0.08, 0.04), n.ramp(cells, [(0.0, (0, 0, 0)), (0.3, (1, 1, 1))]))
    n.principled(**{'Base Color': col, 'Roughness': 0.25, 'Subsurface Weight': 0.4, 'Subsurface Radius': (0.8, 0.5, 0.2),
                    'Subsurface Scale': 0.02, 'Coat Weight': 0.6, 'Emission Color': (0.9, 0.4, 0.1),
                    'Emission Strength': n.math('MULTIPLY', n.ramp(cells, [(0, (1, 1, 1)), (0.12, (0, 0, 0))]), glow * 0.4),
                    'Normal': n.bump(cells, 0.6, 0.01)})
    return m


def orelhao_shell(name='OrelhaoCasca', color=(0.75, 0.25, 0.04)):
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    col = n.mix(color, (0.55, 0.32, 0.18), n.math('MULTIPLY', n.noise(co, 3, 6), 0.5))
    col = n.mix(col, (0.12, 0.1, 0.08), n.ramp(n.noise(co, 12, 10), [(0.62, (0, 0, 0)), (0.75, (0.8, 0.8, 0.8))]))
    n.principled(**{'Base Color': col, 'Roughness': 0.4, 'Coat Weight': 0.3, 'Normal': n.bump(n.noise(co, 30, 4), 0.1, 0.002)})
    return m


def flat(color=(0.03, 0.03, 0.03), name='Chapado', rough=0.8, var=0.25, speck_color=None, speck=0.0, scale=30.0,
         mud=None, mud_z=0.4):
    """Cor pintada fosca (estilo low-poly), com variação suave e pintas opcionais (grisalho).
    mud: cor de lama que sobe do chão até mud_z (em metros, no espaço do objeto), com borda irregular."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    col = n.mix(color, tuple(min(1.0, c * (1 + var * 2)) for c in color), n.noise(co, 6, 3))
    if speck_color and speck > 0:
        mask = n.ramp(n.noise(co, scale, 2), [(1 - speck - 0.02, (0, 0, 0)), (1 - speck, (1, 1, 1))])
        col = n.mix(col, speck_color, mask)
    if mud:
        z = n.math('ADD', n.sep(co)[2], n.math('MULTIPLY', n.math('SUBTRACT', n.noise(co, 7, 3), 0.5), mud_z * 0.6))
        mask = n.smooth(z, mud_z * 0.75, mud_z, invert=True)
        splat = n.smooth(n.noise(co, 18, 2), 0.55, 0.62)
        mask = n.math('MAXIMUM', mask, n.math('MULTIPLY', splat, n.smooth(z, mud_z, mud_z * 1.6, invert=True)))
        col = n.mix(col, mud, n.math('MULTIPLY', mask, 0.85))
    n.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': 0.3})
    return m


def stripes(colors=((0.3, 0.03, 0.03), (0.35, 0.3, 0.22)), width=0.06, name='Listras', dirt=0.3, axis='X'):
    """Listras verticais (camisa de time) em coordenadas do objeto, com sujeira pintada."""
    m, n = new_material(name)
    if n is None:
        return m
    co = n.coord('Object')
    comp = {'X': 0, 'Y': 1, 'Z': 2}[axis]
    v = n.sep(co)[comp]
    band = n.math('FRACT', n.math('DIVIDE', v, width * 2))
    mask = n.math('GREATER_THAN', band, 0.5)
    col = n.mix(colors[0], colors[1], mask)
    grime = n.ramp(n.noise(co, 5, 6), [(0.45, (0, 0, 0)), (0.75, (1, 1, 1))])
    col = n.mix(col, (0.06, 0.045, 0.03), n.math('MULTIPLY', grime, dirt))
    n.principled(**{'Base Color': col, 'Roughness': 0.85})
    return m


def skin_lp(color=(0.12, 0.06, 0.035), name='PeleLP', lm=None, age=0.0, rough=0.62):
    """Pele pintada para personagem low-poly: manchas, poros, bochechas e nariz corados,
    lábios, olheiras e (com idade) rugas da testa, pés de galinha e bigode chinês.

    Usa o atributo 'RestCo' (posição de repouso gravada no corpo antes do facetado),
    então o desenho não escorrega quando o esqueleto mexe. lm: pontos do rosto em metros
    {'eye_l','eye_r','nose','mouth','mouth_l','mouth_r','wing_l','wing_r'}."""
    m, n = new_material(name)
    if n is None:
        return m
    P = n.attr('RestCo')
    r, g, b = color

    def sphere(c, rad, scale=(1, 1, 1)):
        d = n.vmath('MULTIPLY', n.vmath('SUBTRACT', P, tuple(c)), tuple(1 / max(s, 1e-4) for s in scale))
        return n.smooth(n.vmath('LENGTH', d), rad * 0.35, rad, invert=True)

    def segment(a, bb, width):
        a = tuple(a)
        ab = tuple(bb[i] - a[i] for i in range(3))
        ab2 = sum(v * v for v in ab)
        ap = n.vmath('SUBTRACT', P, a)
        t = n.math('DIVIDE', n.vmath('DOT_PRODUCT', ap, ab), ab2, clamp=False)
        t = n.math('MINIMUM', n.math('MAXIMUM', t, 0.0), 1.0)
        proj = n.vmath('SCALE', ab)
        n.link(t, proj.node.inputs['Scale'])
        d = n.vmath('LENGTH', n.vmath('SUBTRACT', ap, proj))
        return n.smooth(d, width * 0.2, width, invert=True)

    # base: manchas grandes e poros finos
    col = n.mix(color, (r * 0.78, g * 0.72, b * 0.7), n.smooth(n.noise(P, 9, 3), 0.42, 0.62))
    col = n.mix(col, (r * 1.18, g * 1.08, b * 1.0), n.math('MULTIPLY', n.smooth(n.noise(P, 26, 4), 0.5, 0.7), 0.55))
    pores = n.smooth(n.noise(P, 420, 2, 0.6), 0.48, 0.7)
    col = n.mix(col, (r * 0.82, g * 0.78, b * 0.78), n.math('MULTIPLY', pores, 0.5))
    if lm:
        red = (min(1, r * 1.3), g * 0.86, b * 0.76)
        eye_l, eye_r = Vector(lm['eye_l']), Vector(lm['eye_r'])
        for e, sx in ((eye_l, 1), (eye_r, -1)):
            cheek = e + Vector((sx * 0.016, -0.012, -0.036))
            col = n.mix(col, red, n.math('MULTIPLY', sphere(cheek, 1.0, (0.026, 0.03, 0.02)), 0.32))
            # olheira: logo abaixo e em volta do olho
            socket = e + Vector((0, -0.006, -0.009))
            col = n.mix(col, (r * 0.62, g * 0.52, b * 0.58), n.math('MULTIPLY', sphere(socket, 1.0, (0.022, 0.03, 0.011)), 0.45 + 0.35 * age))
        col = n.mix(col, red, n.math('MULTIPLY', sphere(lm['nose'], 1.0, (0.016, 0.02, 0.016)), 0.45))
        lips = sphere(lm['mouth'], 1.0, (0.026, 0.02, 0.0085))
        col = n.mix(col, (r * 0.85, g * 0.52, b * 0.5), n.math('MULTIPLY', lips, 0.75))
        if age > 0:
            line = (r * 0.5, g * 0.4, b * 0.38)
            sep = n.sep(P)
            # testa: linhas horizontais onduladas
            wav = n.math('ADD', sep[2], n.math('MULTIPLY', n.noise(P, 40, 1), 0.004))
            rows = n.math('SINE', n.math('MULTIPLY', wav, 2 * 3.14159 / 0.0105))
            fore_lines = n.smooth(rows, 0.82, 0.97)
            ez = (eye_l.z + eye_r.z) / 2
            fmask = n.math('MULTIPLY', n.smooth(sep[2], ez + 0.032, ez + 0.042),
                           n.smooth(sep[2], ez + 0.07, ez + 0.085, invert=True))
            fmask = n.math('MULTIPLY', fmask, n.smooth(n.math('ABSOLUTE', sep[0]), 0.035, 0.055, invert=True))
            fmask = n.math('MULTIPLY', fmask, n.smooth(sep[1], eye_l.y - 0.005, eye_l.y + 0.02, invert=True))
            col = n.mix(col, line, n.math('MULTIPLY', n.math('MULTIPLY', fore_lines, fmask), 0.75 * age))
            # pés de galinha: raios a partir do canto de fora de cada olho
            for e, sx in ((eye_l, 1), (eye_r, -1)):
                corner = e + Vector((sx * 0.024, 0, -0.002))
                d = n.vmath('SUBTRACT', P, tuple(corner))
                ds = n.sep(d)
                ang = n.math('ARCTAN2', ds[2], n.math('MULTIPLY', ds[0], sx))
                rays = n.smooth(n.math('SINE', n.math('MULTIPLY', ang, 13.0)), 0.75, 0.95)
                dist = n.vmath('LENGTH', d)
                ring = n.math('MULTIPLY', n.smooth(dist, 0.004, 0.008), n.smooth(dist, 0.016, 0.024, invert=True))
                side = n.smooth(n.math('MULTIPLY', ds[0], sx), -0.001, 0.003)
                k = n.math('MULTIPLY', n.math('MULTIPLY', rays, ring), side)
                col = n.mix(col, line, n.math('MULTIPLY', k, 0.7 * age))
            # bigode chinês: da asa do nariz ao canto da boca, um pouco para fora
            for wing, corner, sx in ((lm['wing_l'], lm['mouth_l'], 1), (lm['wing_r'], lm['mouth_r'], -1)):
                a = Vector(wing) + Vector((sx * 0.006, 0, 0))
                bb = Vector(corner) + Vector((sx * 0.008, 0, -0.008))
                col = n.mix(col, line, n.math('MULTIPLY', segment(a, bb, 0.0035), 0.8 * age))
    n.principled(**{'Base Color': col, 'Roughness': rough, 'Specular IOR Level': 0.3})
    return m


LIB = {
    'skin': skin, 'eye': eye, 'plaid': plaid, 'fabric': fabric, 'leather': leather, 'rubber': rubber,
    'metal': metal, 'canvas': canvas, 'plaster': plaster, 'concrete': concrete, 'clay_tile': clay_tile,
    'wood': wood, 'plastic': plastic, 'glass_dirty': glass_dirty, 'floodwater': floodwater,
    'leaves': leaves, 'fungus': fungus, 'orelhao_shell': orelhao_shell, 'flat': flat, 'stripes': stripes,
}
