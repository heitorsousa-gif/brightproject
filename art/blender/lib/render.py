"""Configuração de cena/render compartilhada (Cycles, câmera, mundo)."""
import math
import os
import sys

import bpy
from mathutils import Vector


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    return scene


def setup_cycles(samples=64, resolution=(1600, 680), denoise=True, exposure=0.0, look='AgX - Medium High Contrast'):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.volume_bounces = 1
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.blur_glossy = 1.0
    scene.cycles.use_denoising = denoise
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except TypeError:
        pass
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = look
    except TypeError:
        pass
    scene.view_settings.exposure = exposure
    scene.render.image_settings.file_format = 'PNG'
    return scene


def add_camera(location, target, lens=35, name='Camera', dof_target=None, fstop=2.8):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam_data.sensor_width = 36
    cam = bpy.data.objects.new(name, cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = location
    direction = Vector(target) - Vector(location)
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    if dof_target is not None:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = (Vector(dof_target) - Vector(location)).length
        cam_data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = cam
    return cam


def sky_world(strength=1.0, sun_elevation=12, sun_rotation=200, turbidity=4.0, volume_density=0.0, volume_color=(0.75, 0.8, 0.7), anisotropy=0.4):
    """Céu físico (Nishita) + névoa volumétrica opcional para raios de luz."""
    world = bpy.data.worlds.new('Mundo')
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'NISHITA'
    sky.sun_elevation = math.radians(sun_elevation)
    sky.sun_rotation = math.radians(sun_rotation)
    sky.air_density = 1.0
    sky.dust_density = turbidity
    sky.ozone_density = 1.0
    sky.sun_intensity = 0.6
    bg.inputs['Strength'].default_value = strength
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])
    if volume_density > 0:
        vol = nt.nodes.new('ShaderNodeVolumePrincipled')
        vol.inputs['Density'].default_value = volume_density
        vol.inputs['Color'].default_value = (*volume_color, 1)
        vol.inputs['Anisotropy'].default_value = anisotropy
        nt.links.new(vol.outputs['Volume'], out.inputs['Volume'])
    return world


def add_sun(elevation=12, rotation=200, strength=3.0, color=(1.0, 0.85, 0.65), angle=1.5):
    light = bpy.data.lights.new('Sol', 'SUN')
    light.energy = strength
    light.color = color
    light.angle = math.radians(angle)
    ob = bpy.data.objects.new('Sol', light)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(90 - elevation), 0, math.radians(rotation))
    return ob


def add_area(location, target, energy=200, size=2.0, color=(1, 1, 1), name='Area'):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy = energy
    light.size = size
    light.color = color
    ob = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = location
    ob.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    return ob


def add_point(location, energy=50, color=(1, 0.6, 0.3), radius=0.1, name='Ponto'):
    light = bpy.data.lights.new(name, 'POINT')
    light.energy = energy
    light.color = color
    light.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = location
    return ob


def render_to(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f'[render] {path}')


def cli_args():
    argv = sys.argv
    return argv[argv.index('--') + 1:] if '--' in argv else []
