#!/usr/bin/env python3
"""
EPIC battle and catch scenes: builds each land in 3D and paints it to pictures the game can show
on a phone. Needs Blender as a Python module (pip install bpy pillow).

    python3 tools/blender/make_backdrops.py                          # every picture (about an hour)
    python3 tools/blender/make_backdrops.py --land gloom             # one land
    python3 tools/blender/make_backdrops.py --land gloom --view battle --variant boss
    python3 tools/blender/make_backdrops.py --land gloom --quick     # small, rough and fast, to try a change

For every picture it writes three files into scenes/:
    <land>_<view>[_<variant>].webp        the scene itself, see-through where the sky is
    <land>_<view>[_<variant>]_glow.webp   only the light of lamps, windows, fire and runes (the game makes it flicker)
    <land>_<view>[_<variant>]_data.webp   red = how near, green = moves in the wind, blue = water
The scenes are in tools/blender/backdrops/land_<land>.py. See docs/BATTLE-SCENES.md.
"""
import sys, os, argparse, importlib, time, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'backdrops'))
OUT = os.path.join(HERE, '..', '..', 'scenes')
import bpy, math
from PIL import Image, ImageFilter
import numpy as np
from kit import Stage, VIEWS, B

LANDS = ['hub', 'gloom', 'dragon', 'arcane', 'pixel']
SETS = [('battle', ''), ('catch', ''), ('battle', 'leader'), ('battle', 'boss')]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
    s.render.threads_mode = 'AUTO'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.film_transparent = True; s.render.use_persistent_data = False; return s

def camera(S, s):
    from mathutils import Vector
    v = S.v; c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o); o.location = B(v['pos']); o.rotation_euler = (B(v['look']) - B(v['pos'])).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'VERTICAL'; c.angle = math.radians(v['fov']); c.clip_end = 600; s.camera = o

def link_mode(mode):
    """beauty: everything but lamps; glow: only lamps; data: the near / wind / water map"""
    for m in bpy.data.materials:
        if '_n' not in m: continue
        nt = m.node_tree; out, mx, de, he = (nt.nodes[x] for x in m['_n'])
        for l in list(out.inputs[0].links): nt.links.remove(l)
        nt.links.new((de if mode == 'data' else mx).outputs[0], out.inputs[0]); he.inputs[1].default_value = 1.0 if mode == 'beauty' else 0.0
        for q in nt.nodes:
            if q.label == 'LAMP':
                if 'p' not in q: q['p'] = q.inputs[1].default_value
                q.inputs[1].default_value = q['p'] if mode == 'glow' else q['p'] * .02

def render(s, path, size, spp, view='Standard', denoise=True):
    s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100; s.cycles.samples = spp; s.cycles.use_adaptive_sampling = spp > 16; s.cycles.adaptive_threshold = .03; s.cycles.use_denoising = denoise
    if denoise: s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.view_settings.view_transform = view; s.view_settings.look = 'None'; s.render.filepath = path; bpy.ops.render.render(write_still=True); return Image.open(path)

def shoulder(a, k=.78):
    """soften the brightest parts so whites don't clip hard"""
    return np.where(a > k, k + (1 - k) * (1 - np.exp(-(a - k) / (1 - k) * .9)), a)

def one(land, view, variant, quick, out):
    t = time.time(); s = reset(); S = Stage(land, view, variant, seed=3); mod = importlib.import_module('land_' + land); mod.build(S); camera(S, s); s.view_settings.exposure = getattr(S, 'exposure', 0)
    W, H = S.v['size']; q = .5 if quick else 1; size = (int(W * q), int(H * q)); half = (int(W * q / 2), int(H * q / 2)); name = f'{land}_{view}' + (f'_{variant}' if variant else ''); tmp = tempfile.mkdtemp(); t1 = time.time()
    sun = [o for o in bpy.data.objects if o.type == 'LIGHT' and o.data.type == 'SUN']
    for l in S.lamps: l.hide_render = True
    link_mode('beauty'); base = render(s, tmp + '/b.png', size, 16 if quick else 56).convert('RGBA')
    for l in S.lamps: l.hide_render = False
    for l in sun: l.hide_render = True
    S.world_bg.inputs[1].default_value = 0; link_mode('glow'); glow = render(s, tmp + '/g.png', half if not quick else size, 16 if quick else 72)
    link_mode('data'); data = render(s, tmp + '/d.png', half, 8 if quick else 16, 'Raw', False)
    a = np.asarray(base, np.float32) / 255; a[..., :3] = shoulder(a[..., :3]); base = Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA')
    g = np.asarray(glow.convert('RGBA'), np.float32) / 255; g = g[..., :3] * g[..., 3:]; gi = Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8), 'RGB'); u = gi.size[1] / 100   # a soft bloom round every light
    bl = sum(np.asarray(gi.filter(ImageFilter.GaussianBlur(u * r)), np.float32) / 255 * w for r, w in ((1.2, .35), (4, .3), (11, .22))); g = 1 - (1 - np.clip(g, 0, 1)) * (1 - np.clip(bl, 0, 1)); g = np.clip(g - .008, 0, 1); gi = Image.fromarray((g * 255 + .5).astype(np.uint8), 'RGB')
    d = np.asarray(data.convert('RGBA'), np.float32); d = d[..., :3] * (d[..., 3:] / 255); di = Image.fromarray(np.clip(d + .5, 0, 255).astype(np.uint8), 'RGB').resize((400, int(400 * H / W)), Image.BOX)
    os.makedirs(out, exist_ok=True); base.save(f'{out}/{name}.webp', quality=84, method=6, alpha_quality=80); gi.save(f'{out}/{name}_glow.webp', quality=72, method=6); di.save(f'{out}/{name}_data.webp', quality=82, method=6)
    kb = [os.path.getsize(f'{out}/{name}{x}.webp') // 1024 for x in ('', '_glow', '_data')]; print(f'{name}: build {t1 - t:.0f}s, paint {time.time() - t1:.0f}s, {kb} KB, {len(bpy.data.objects)} objects', flush=True)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--land'); ap.add_argument('--view'); ap.add_argument('--variant'); ap.add_argument('--quick', action='store_true'); ap.add_argument('--out', default=OUT)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; A = ap.parse_args(argv)
    for land in (A.land.split(',') if A.land else LANDS):
        for view, var in SETS:
            if A.view and view != A.view: continue
            if A.variant is not None and var != ('' if A.variant == 'normal' else A.variant): continue
            one(land, view, var, A.quick, A.out)
