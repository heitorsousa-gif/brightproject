import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import bpy
import mhuman, materials as M, render as R

R.reset_scene()
R.setup_cycles(samples=48, resolution=(800, 900), denoise=False)
h = mhuman.build_human('Tiao', gender=1.0, age=52, muscle=0.6, weight=0.55, height=0.55,
                       race={'african': 0.35, 'caucasian': 0.45, 'asian': 0.2})
h['body'].data.materials.append(M.get('skin'))
h['eyes'].data.materials.append(M.get('eye'))
r = mhuman.body_regions(h)
print('REGIONS', {k: round(v, 3) for k, v in r.items()})
R.sky_world(strength=0.6, sun_elevation=25)
R.add_sun(elevation=30, rotation=150, strength=3)
R.add_camera((0.9, -3.2, 1.2), (0, 0, 0.95), lens=50)
R.render_to(R.cli_args()[0])
