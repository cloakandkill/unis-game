"""Shared building kit for the battle and catch scenes (Blender as a Python module).

Blender axes here: x = right, y = away from the player, z = up; 1 unit = 1 game unit.
The ground the Unis stand on is z = 0. Every scene file (land_*.py) gets a Stage and places
props with  S.at(distance, side)  where side -1..1 is the left..right edge of a phone screen,
so the same props frame the shot in both the battle and the catch view.
"""
import math, random
import numpy as np
import bpy
from mathutils import Vector, Matrix, Euler, noise as mnoise

# ---------------------------------------------------------------- views (keep in step with SCENE_VIEWS in js/battle-scenes.js)
# game axes (x, y up, z towards the player) -> here (x, -z, y)
VIEWS = {
    'battle': dict(pos=(-2.8, 2.05, 11.6), look=(0.35, 0.8, -1.2), fov=46.0, size=(1600, 1000),
                   pads=[((2.95, 4.85), 2.1), ((-1.72, -2.75), 2.0)], phone=0.265, sky=0.224),
    'catch': dict(pos=(0.0, 1.5, 0.0), look=(0.0, 1.0, -7.0), fov=57.0, size=(1500, 1200),
                  pads=[((0.0, 7.0), 2.5)], phone=0.24, sky=0.433),
}
B = lambda p: Vector((p[0], -p[2], p[1]))

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
def lin4(h): return (*lin(h), 1.0)
def mixc(a, b, t):
    A, C = lin(a), lin(b); return tuple(A[i] + (C[i] - A[i]) * t for i in range(3)) + (1.0,)

class Stage:
    def __init__(self, land, view, variant, seed=1):
        self.land, self.view, self.variant = land, view, variant
        self.v = VIEWS[view]; self.rng = random.Random(seed); self.np = np.random.default_rng(seed)
        self.cam, look = B(self.v['pos']), B(self.v['look'])
        d = (look - self.cam); d.z = 0; self.fwd = d.normalized(); self.right = Vector((self.fwd.y, -self.fwd.x, 0))
        self.sky = self.v['sky']   # height of the top of the phone screen per unit of distance: S.sky * 100 = the tallest thing that fits 100 units away
        self.pads = self.v['pads']; self.haze = dict(color='#8090b0', color2=None, start=18, length=70, power=1.0, max=.95)
        self.mats, self.lamps, self.ground = {}, [], None
        self.sun = None

    # ---- placing
    def at(self, dist, side, z=0.0):
        """a spot `dist` ahead of the camera; side -1..1 = the phone's left..right edge"""
        p = self.cam + self.fwd * dist + self.right * (side * dist * self.v['phone']); return Vector((p.x, p.y, z))
    def facing(self, p):
        """z rotation that makes a prop's -y side look at the camera"""
        return math.atan2(self.cam.x - p[0], -(self.cam.y - p[1]))
    def clear(self, x, y, extra=0.0):
        """how far outside the nearest pad (negative = on it)"""
        return min(math.hypot(x - c[0], y - c[1]) - r - extra for c, r in self.pads)

    # ---- materials
    def mat(self, name, base, *, dark=None, var=.16, scale=1.6, detail=3.0, rough=.85, metal=0.0, spec=.25, top=None, top_amt=.55, top_scale=2.0,
            emit=None, power=0.0, attr=False, ao=0, sway=0.0, water=0.0, translucent=0.0, bump=.0, bump_scale=8.0, haze=True, tex=None):
        if name in self.mats: return self.mats[name]
        m = bpy.data.materials.new(name); self.mats[name] = m
        try: m.use_nodes = True
        except Exception: pass
        nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
        def n(t, **kw):
            q = N.new(t)
            for k, v in kw.items(): setattr(q, k, v)
            return q
        out = n('ShaderNodeOutputMaterial'); geo = n('ShaderNodeNewGeometry')
        pos = geo.outputs['Position']
        nz = n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail; L.new(pos, nz.inputs['Vector'])
        ramp = n('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = .3; ramp.inputs['From Max'].default_value = .7; L.new(nz.outputs['Fac'], ramp.inputs['Value'])
        def mix(a, b, f, mode='MIX'):
            q = n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
            for sock, val in ((q.inputs[6], a), (q.inputs[7], b), (q.inputs[0], f)):
                if hasattr(val, 'links') or hasattr(val, 'is_output'): L.new(val, sock)
                else: sock.default_value = val
            return q.outputs[2]
        b4 = lin4(base); dk = lin4(dark) if dark else tuple(c * (1 - var * 2) for c in b4[:3]) + (1,); lt = tuple(min(1, c * (1 + var)) for c in b4[:3]) + (1,)
        colr = mix(dk, lt, ramp.outputs[0])
        if tex: colr = tex(nt, pos, colr, mix)
        if attr:
            a = n('ShaderNodeVertexColor', layer_name='Col'); colr = mix(colr, a.outputs['Color'], 1.0, 'MULTIPLY')
        if top:   # moss, snow, sand ... on whatever faces up
            sx = n('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sx.inputs[0])
            n2 = n('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = top_scale; n2.inputs['Detail'].default_value = 4; L.new(pos, n2.inputs['Vector'])
            ad = n('ShaderNodeMath', operation='ADD'); L.new(sx.outputs['Z'], ad.inputs[0]); L.new(n2.outputs['Fac'], ad.inputs[1])
            mr = n('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 1.5 - top_amt; mr.inputs['From Max'].default_value = 1.62 - top_amt; L.new(ad.outputs[0], mr.inputs['Value'])
            colr = mix(colr, lin4(top), mr.outputs[0])
        if ao:    # darker in the creases: reads as painted shading
            q = n('ShaderNodeAmbientOcclusion', samples=4); q.inputs['Distance'].default_value = 1.2
            mr = n('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - ao; mr.inputs['From Min'].default_value = .15; mr.inputs['From Max'].default_value = .8; L.new(q.outputs['AO'], mr.inputs['Value'])
            cmb = n('ShaderNodeCombineColor'); [L.new(mr.outputs[0], cmb.inputs[i]) for i in range(3)]
            colr = mix(colr, cmb.outputs[0], 1.0, 'MULTIPLY')
        p = n('ShaderNodeBsdfPrincipled'); L.new(colr, p.inputs['Base Color'])
        p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
        if 'Specular IOR Level' in p.inputs: p.inputs['Specular IOR Level'].default_value = spec
        if bump:
            nb = n('ShaderNodeTexNoise'); nb.inputs['Scale'].default_value = bump_scale; nb.inputs['Detail'].default_value = 5; L.new(pos, nb.inputs['Vector'])
            bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .12; L.new(nb.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs[0], p.inputs['Normal'])
        surf = p.outputs[0]
        if translucent:
            t = n('ShaderNodeBsdfTranslucent'); L.new(colr, t.inputs[0]); ms = n('ShaderNodeMixShader'); ms.inputs[0].default_value = translucent; L.new(surf, ms.inputs[1]); L.new(t.outputs[0], ms.inputs[2]); surf = ms.outputs[0]
        if emit:
            e = n('ShaderNodeEmission'); e.inputs[0].default_value = lin4(emit); e.inputs[1].default_value = power; e.label = 'LAMP'
            ads = n('ShaderNodeAddShader'); L.new(surf, ads.inputs[0]); L.new(e.outputs[0], ads.inputs[1]); surf = ads.outputs[0]
        # distance haze, mixed in by hand (much cleaner and faster than real fog)
        H = self.haze; cd = n('ShaderNodeCameraData')
        s1 = n('ShaderNodeMath', operation='SUBTRACT'); L.new(cd.outputs['View Distance'], s1.inputs[0]); s1.inputs[1].default_value = H['start']
        s2 = n('ShaderNodeMath', operation='DIVIDE'); L.new(s1.outputs[0], s2.inputs[0]); s2.inputs[1].default_value = H['length']
        s2b = n('ShaderNodeMath', operation='MAXIMUM'); L.new(s2.outputs[0], s2b.inputs[0]); s2b.inputs[1].default_value = 0
        s3 = n('ShaderNodeMath', operation='POWER'); L.new(s2b.outputs[0], s3.inputs[0]); s3.inputs[1].default_value = H['power']
        s4 = n('ShaderNodeMath', operation='MULTIPLY'); L.new(s3.outputs[0], s4.inputs[0]); s4.inputs[1].default_value = -1
        s5 = n('ShaderNodeMath', operation='EXPONENT'); L.new(s4.outputs[0], s5.inputs[0])
        s6 = n('ShaderNodeMath', operation='SUBTRACT'); s6.inputs[0].default_value = 1; L.new(s5.outputs[0], s6.inputs[1])
        s7 = n('ShaderNodeMath', operation='MULTIPLY'); L.new(s6.outputs[0], s7.inputs[0]); s7.inputs[1].default_value = H['max'] if haze else 0.0
        # low ground mist: thicker near the ground, far away
        sep = n('ShaderNodeSeparateXYZ'); L.new(pos, sep.inputs[0])
        hz = n('ShaderNodeMapRange'); hz.inputs['From Min'].default_value = H.get('zlow', -4); hz.inputs['From Max'].default_value = H.get('zhigh', 18); L.new(sep.outputs['Z'], hz.inputs['Value'])
        hc = mix(lin4(H['color']), lin4(H.get('color2') or H['color']), hz.outputs[0])
        he = n('ShaderNodeEmission'); L.new(hc, he.inputs[0]); he.label = 'HAZE'
        mx = n('ShaderNodeMixShader'); L.new(s7.outputs[0], mx.inputs[0]); L.new(surf, mx.inputs[1]); L.new(he.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
        # the data picture: red = nearness, green = sways in the wind, blue = water
        dv = n('ShaderNodeMath', operation='DIVIDE'); dv.inputs[0].default_value = 4.0; L.new(cd.outputs['View Distance'], dv.inputs[1])
        cb = n('ShaderNodeCombineColor'); L.new(dv.outputs[0], cb.inputs[0]); cb.inputs[1].default_value = sway; cb.inputs[2].default_value = water
        de = n('ShaderNodeEmission'); L.new(cb.outputs[0], de.inputs[0]); de.label = 'DATA'
        m['nodes'] = 1; m['_n'] = [out.name, mx.name, de.name, he.name]
        return m

    # ---- objects
    def mesh(self, name, v, f, mat, smooth=True, col=None):
        me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32)
        if isinstance(f, np.ndarray):
            k = f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype(np.int32))
            me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(f), k, np.int32)); me.update(calc_edges=True)
        else: me.from_pydata([tuple(x) for x in v], [], f); me.update()
        if col is not None:
            a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(col, np.float32).ravel())
        if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        o = bpy.data.objects.new(name, me); me.materials.append(mat); bpy.context.collection.objects.link(o); return o
    def put(self, o, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
        o.location = loc; o.rotation_euler = rot; o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale; return o
    def copy(self, o, loc, rot=(0, 0, 0), scale=1.0):
        c = o.copy(); bpy.context.collection.objects.link(c); return self.put(c, loc, rot, scale)
    def bevel(self, o, w=.05, seg=3):
        if w: b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6
        return o
    def box(self, size, loc, mat, rot=(0, 0, 0), bevel=.05, taper=1.0):
        x, y, z = (s / 2 for s in size); t = taper
        v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return self.bevel(self.put(self.mesh('box', v, f, mat, smooth=bool(bevel)), loc, rot), bevel)
    def lathe(self, prof, loc, mat, seg=32, rot=(0, 0, 0), scale=1.0, bevel=0, smooth=True, cap=True):
        """spin a list of (radius, height) round the z axis"""
        v, f = [], []
        for r, z in prof:
            for i in range(seg): a = i / seg * math.tau; v.append((math.cos(a) * r, math.sin(a) * r, z))
        for j in range(len(prof) - 1):
            for i in range(seg): a, b = j * seg + i, j * seg + (i + 1) % seg; f.append((a, b, b + seg, a + seg))
        if cap: f.append(tuple(reversed(range(seg)))); f.append(tuple(range((len(prof) - 1) * seg, len(prof) * seg)))
        o = self.put(self.mesh('lathe', v, f, mat, smooth), loc, rot, scale); self.bevel(o, bevel)
        if smooth and not bevel: e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = .7
        return o
    def cyl(self, r1, r2, h, loc, mat, seg=28, rot=(0, 0, 0), bevel=.04): return self.lathe([(r1, 0), (r2, h)], loc, mat, seg, rot, bevel=bevel)
    def cone(self, r, h, loc, mat, seg=28, rot=(0, 0, 0)): return self.lathe([(r, 0), (r * .02, h)], loc, mat, seg, rot)
    def ico(self, sub=3):
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); v = np.array([x.co[:] for x in bm.verts], np.float32); f = np.array([[q.index for q in p.verts] for p in bm.faces], np.int32); bm.free(); return v, f
    def ball(self, r, loc, mat, scale=(1, 1, 1), sub=3, rot=(0, 0, 0), lump=0.0, lump_scale=1.2, flat=False):
        v, f = self.ico(sub)
        if lump:
            o = Vector([self.rng.uniform(-50, 50) for _ in range(3)])
            v = np.array([p * (1 + lump * mnoise.fractal(Vector(p) * lump_scale + o, .9, 2.1, 4)) for p in v], np.float32)
        return self.put(self.mesh('ball', v * r, f, mat, smooth=not flat), loc, rot, scale)
    def rock(self, r, loc, mat, scale=(1, 1, .75), chunk=.35, sub=4):
        """a boulder: planes cut off a ball, then roughened"""
        v, f = self.ico(sub); o = Vector([self.rng.uniform(-50, 50) for _ in range(3)])
        for _ in range(11):
            n = np.array(Vector([self.rng.gauss(0, 1) for _ in range(3)]).normalized()); d = v @ n; lim = self.rng.uniform(1 - chunk * 1.6, .95); k = d > lim; v[k] -= np.outer(d[k] - lim, n) * .92
        v = np.array([p * (1 + .07 * mnoise.fractal(Vector(p) * 2.2 + o, .9, 2.1, 4)) for p in v], np.float32)
        ob = self.put(self.mesh('rock', v * r, f, mat), loc, (0, 0, self.rng.uniform(0, 6.3)), scale); e = ob.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = .55; return ob
    def tube_data(self, pts, rad, seg=8):
        pts = [Vector(p) for p in pts]; v, f = [], []; up = Vector((.13, .21, 1)).normalized()
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); s = t.cross(up); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); u = s.cross(t)
            r = rad[i] if isinstance(rad, (list, tuple)) else rad
            for k in range(seg): a = k / seg * math.tau; v.append(p + (s * math.cos(a) + u * math.sin(a)) * r)
        for i in range(len(pts) - 1):
            for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; f.append((a, b, b + seg, a + seg))
        n = len(v); f.append(tuple(reversed(range(seg)))); f.append(tuple(range(n - seg, n))); return v, f
    def tube(self, pts, rad, mat, seg=8, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0): v, f = self.tube_data(pts, rad, seg); return self.put(self.mesh('tube', v, f, mat), loc, rot, scale)
    def tubes(self, items, mat, seg=7):
        V, F = [], []
        for pts, rad in items: v, f = self.tube_data(pts, rad, seg); k = len(V); V += v; F += [tuple(i + k for i in q) for q in f]
        return self.mesh('tubes', V, F, mat)
    def text(self, s, size, loc, mat, rot=(math.pi / 2, 0, 0), depth=.04):
        c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = depth; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new('t', c); c.materials.append(mat); bpy.context.collection.objects.link(o); return self.put(o, loc, rot)

    # ---- plants
    def bare_tree(self, loc, h, mat, seed=0, spread=.65, twist=.35, levels=4, rot=0):
        """a twisted leafless tree; returns the branch tips"""
        R = random.Random(seed); items, tips = [], []
        def grow(p, d, ln, r, lv):
            pts, rad = [p.copy()], [r]; q = p.copy(); n = 6 if lv == 0 else 5
            for i in range(n):
                d = (d + Vector((R.gauss(0, twist), R.gauss(0, twist), R.gauss(.06, twist * .5))) * .5).normalized(); q = q + d * ln / n; pts.append(q.copy()); rad.append(r * (1 - .62 * (i + 1) / n))
                if lv < levels and i >= (2 if lv == 0 else 1):
                    a = R.uniform(0, math.tau); s = Vector((math.cos(a), math.sin(a), R.uniform(.1, .7))); grow(q, (d * (1 - spread) + s * spread).normalized(), ln * R.uniform(.45, .68), rad[-1] * .72, lv + 1)
            items.append((pts, rad)); tips.append(q)
        grow(Vector((0, 0, -.2)), Vector((0, 0, 1)), h * .62, h * .055, 0)
        for i in range(5): a = i / 5 * math.tau + R.random(); items.append(([Vector((math.cos(a) * h * .13, math.sin(a) * h * .13, -.15)), Vector((math.cos(a) * h * .05, math.sin(a) * h * .05, h * .05)), Vector((0, 0, h * .16))], [h * .015, h * .03, h * .02]))
        o = self.tubes(items, mat); self.put(o, loc, (0, 0, rot)); m = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z'); return o, [m @ t for t in tips]
    def leaves(self, centres, mat, per=500, size=.16, hues=None, droop=.2):
        """leafy crowns: centres = [(position, radius)], many small leaf cards on lumpy balls. hues = list of colours"""
        V, F, C = [], [], []; g = self.np; hues = [lin(h) for h in (hues or ['#ffffff'])]; k0 = 0
        for c, r in centres:
            n = int(per * r * r); d = g.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; rr = r * (1 + .16 * np.sin(d[:, 0] * 5 + c[0]) * np.sin(d[:, 1] * 6 + c[1]) + g.uniform(-.16, .1, n)); p = np.array(c) + d * rr[:, None] * [1, 1, .88]
            nrm = d + g.normal(size=(n, 3)) * .5; nrm /= np.linalg.norm(nrm, axis=1)[:, None]; t = np.cross(nrm, g.normal(size=(n, 3))); t /= np.linalg.norm(t, axis=1)[:, None]; b = np.cross(nrm, t); s = size * g.uniform(.7, 1.4, n)[:, None]
            q = np.stack([p - t * s * .5, p - b * s * .3 + nrm * s * .1, p + t * s * .7, p + b * s * .3 + nrm * s * .1], 1).reshape(-1, 3); V.append(q); F.append(np.arange(n * 4).reshape(-1, 4) + k0); k0 += n * 4
            h = np.array([hues[i] for i in g.integers(0, len(hues), n)]) * (0.62 + .5 * np.clip(d[:, 2] * .5 + .5, 0, 1) + g.uniform(-.08, .08, n))[:, None]; C.append(np.repeat(np.c_[h, np.ones(n)], 4, 0))
        o = self.mesh('leaves', np.concatenate(V), np.concatenate(F), mat, smooth=False, col=np.concatenate(C)); return o
    def crown(self, c, r, n=7, squash=.75):
        """a handful of leaf balls that make one tree crown"""
        out = [(tuple(c), r * .72)]
        for i in range(n): a = i / n * math.tau + self.rng.random(); d = r * self.rng.uniform(.45, .75); out.append(((c[0] + math.cos(a) * d, c[1] + math.sin(a) * d, c[2] + self.rng.uniform(-.35, .4) * r * squash), r * self.rng.uniform(.38, .58)))
        return out
    def grass(self, spots, mat, height=.3, hues=('#5f9a48',), width=.035, lean=.35, hfn=None):
        """spots: (n,2) array of x,y; one curved blade each, colour per blade"""
        g = self.np; n = len(spots); hues = [lin(h) for h in hues]; x, y = spots[:, 0], spots[:, 1]; z = hfn(x, y) if hfn else np.zeros(n); h = height * g.uniform(.55, 1.35, n); a = g.uniform(0, math.tau, n); w = width * g.uniform(.7, 1.3, n); l = h * lean * g.uniform(.2, 1.5, n); la = g.uniform(0, math.tau, n)
        cx, sx = np.cos(a) * w, np.sin(a) * w; dx, dy = np.cos(la) * l, np.sin(la) * l; o = np.zeros(n); e = z - .03
        q = np.stack([np.c_[x - cx, y - sx, e], np.c_[x + cx, y + sx, e], np.c_[x + cx * .7 + dx * .35, y + sx * .7 + dy * .35, z + h * .55], np.c_[x - cx * .7 + dx * .35, y - sx * .7 + dy * .35, z + h * .55], np.c_[x + dx, y + dy, z + h]], 1).reshape(-1, 3)
        k = np.arange(n)[:, None] * 5; f = np.concatenate([k + [0, 1, 2], k + [0, 2, 3], k + [3, 2, 4]]); c = np.array([hues[i] for i in g.integers(0, len(hues), n)]) * g.uniform(.8, 1.2, n)[:, None]
        shade = np.array([.45, .45, .85, .85, 1.15]); C = (c[:, None, :] * shade[None, :, None]).reshape(-1, 3); return self.mesh('grass', q, f.astype(np.int32), mat, smooth=False, col=np.c_[C, np.ones(len(C))])
    def scatter(self, n, near=2.0, far=40.0, side=2.8, keep=None, clear=.05, clump=0.0, clump_scale=.35):
        """n random ground spots inside the view, denser near the camera, off the pads"""
        g = self.np; d = near + (far - near) * g.random(n) ** 1.6; s = g.uniform(-side, side, n) * d * self.v['phone']; x = self.cam.x + self.fwd.x * d + self.right.x * s; y = self.cam.y + self.fwd.y * d + self.right.y * s; k = np.ones(n, bool)
        for c, r in self.pads: k &= np.hypot(x - c[0], y - c[1]) > r + clear
        if keep is not None: k &= keep(x, y)
        x, y = x[k], y[k]
        if clump: v = np.array([mnoise.noise(Vector((a * clump_scale, b * clump_scale, 3.3))) for a, b in zip(x, y)]); q = v + g.uniform(-.25, .25, len(v)) > clump - .5; x, y = x[q], y[q]
        return np.c_[x, y]

    # ---- ground
    def terrain(self, hfn, mat, near=-6, far=160, side=3.4, nx=220, ny=260, col=None):
        """a height-field that follows the view: fine close up, coarse far away"""
        t = np.linspace(0, 1, ny) ** 2.2; d = near + (far - near) * t; s = np.linspace(-side, side, nx); D, SS = np.meshgrid(d, s, indexing='ij'); W = np.maximum(D, 4) * self.v['phone'] * SS + 0; x = self.cam.x + self.fwd.x * D + self.right.x * W; y = self.cam.y + self.fwd.y * D + self.right.y * W
        z = hfn(x, y); v = np.stack([x, y, z], -1).reshape(-1, 3); i = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel(); f = np.stack([i, i + 1, i + nx + 1, i + nx], 1).astype(np.int32)
        c = None if col is None else col(x.ravel(), y.ravel(), z.ravel()); return self.mesh('terrain', v, f, mat, col=c)
    def flat(self, x, y, r0=1.5, r1=9.0):
        """0 on and near the pads, 1 well away: multiply hills by this so the Unis stand on level ground"""
        d = np.full(np.shape(x), 1e9)
        for c, r in self.pads: d = np.minimum(d, np.hypot(x - c[0], y - c[1]) - r)
        if len(self.pads) > 1:   # and level between the two pads
            a, b = np.array(self.pads[0][0]), np.array(self.pads[1][0]); ab = b - a; t = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / (ab @ ab), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - ab[0] * t, y - a[1] - ab[1] * t) - 2)
        k = np.clip((d - r0) / (r1 - r0), 0, 1); return k * k * (3 - 2 * k)

    # ---- light
    def light_sun(self, colour, power, azim, elev, soft=3.0):
        """azim: degrees, 0 = from behind the scene (back light), 90 = from the right, 180 = from behind the player"""
        l = bpy.data.lights.new('sun', 'SUN'); l.color = lin(colour); l.energy = power; l.angle = math.radians(soft); o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o)
        a = math.radians(azim); d = (self.fwd * math.cos(a) + self.right * math.sin(a)) * math.cos(math.radians(elev)) + Vector((0, 0, math.sin(math.radians(elev)))); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); self.sun = o; return o
    def light_sky(self, top, mid, low, power=1.0):
        w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
        try: w.use_nodes = True
        except Exception: pass
        nt = w.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links; tc = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sp.inputs[0]); r = N.new('ShaderNodeValToRGB'); mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; L.new(sp.outputs['Z'], mr.inputs['Value']); L.new(mr.outputs[0], r.inputs[0])
        e = r.color_ramp.elements; e[0].position = .42; e[0].color = lin4(low); e[1].position = 1; e[1].color = lin4(top); q = e.new(.52); q.color = lin4(mid); bg = N.new('ShaderNodeBackground'); L.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = power; o = N.new('ShaderNodeOutputWorld'); L.new(bg.outputs[0], o.inputs[0]); self.world_bg = bg
    def lamp(self, loc, colour, power, r=.12):
        """a point light that belongs to the flickering glow picture"""
        l = bpy.data.lights.new('lamp', 'POINT'); l.color = lin(colour); l.energy = power; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); o.location = loc; bpy.context.collection.objects.link(o); self.lamps.append(o); return o
