#!/usr/bin/env python3
"""
UNIS — procedural 3D model generator (Blender as a Python module).

Builds smooth chibi models for every Uni in js/data.js, the player
explorer and the five land chests, rigs them with a small armature, keys
looping animations and exports compact .glb files to models/.

    python3 tools/blender/make_models.py                 # everything
    python3 tools/blender/make_models.py --only vamplet,howlpup
    python3 tools/blender/make_models.py --starters      # 15 starters + player + chests
    python3 tools/blender/make_models.py --previews /tmp/previews   # also render PNGs

Also runs inside Blender:  blender -b -P tools/blender/make_models.py -- --only vamplet

How a model is made (all in three.js space: y up, the Uni faces +z, feet
at y = 0, the same sizes as the procedural models in js/models.js):
  * the body is a smooth "cube sphere" (or rounded box) with a little
    sculpting (flatter bottom, pear shape)
  * eyes, cheeks, mouth, belly, spots, stars ... are decals: small grids
    projected onto the body surface (so they hug the shape exactly)
  * ears, horns, hats, tails are lofts / swept tubes / "pillow" shapes
  * every vertex stores a palette slot (_slot attribute). The slot table
    (written into the file as extras) says which colour from the Uni's
    look each slot uses, so the game can recolour for shinies and always
    matches data.js
  * each part is bound rigidly to one bone; Idle, Walk, Attack, Hit and
    Happy clips are keyed procedurally
"""
import sys, os, json, math, argparse, subprocess, random, time

import bpy, bmesh
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'models')
MANIFEST = os.path.join(ROOT, 'js', 'model-manifest.js')
FPS = 30

# ======================================================================
# colours (same maths as mixHex / shadeHex in js/models.js)
# ======================================================================
def s2l(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def l2s(c): return c * 12.92 if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055
def hex_lin(h):
    h = h.lstrip('#'); return tuple(s2l(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def lin_hex(c): return '#' + ''.join('%02x' % max(0, min(255, round(l2s(max(0.0, min(1.0, v))) * 255))) for v in c)
def mix_hex(a, b, t):
    A, B = hex_lin(a), hex_lin(b); return lin_hex(tuple(A[i] + (B[i] - A[i]) * t for i in range(3)))
def shade_hex(a, t): return mix_hex(a, '#000000', -t) if t < 0 else mix_hex(a, '#ffffff', t)

INK = '#1e1a24'
STEEL = '#d6dbe4'   # armour on evolved forms
MYTHIC_H = 2.65     # mythicals (look.mythic) are made this tall; the game scales them up per view (RARITY.mythical.scale)
MAX_EVOLVED_H = 3.6   # tallest an evolved form may be (base Unis are 1.9-2.9 incl. ears and hats)

class Palette:
    """Slots: [source, shade, fallback]. source is a key of the colour dict
    (body_c, belly, accent, eye, extra, faction ...) or a literal '#hex'."""
    def __init__(self, colours):
        self.c = colours; self.slots = []; self.idx = {}
    def __call__(self, src, shade=0.0, fallback=None):
        key = (src, round(shade, 3), fallback)
        if key not in self.idx:
            self.idx[key] = len(self.slots); self.slots.append([src, round(shade, 3), fallback])
        return self.idx[key]
    def hex(self, i):
        src, shade, fb = self.slots[i]
        base = src if src.startswith('#') else (self.c.get(src) or fb or '#ff00ff')
        return shade_hex(base, shade) if shade else base
    def lin(self, i): return hex_lin(self.hex(i))

# ======================================================================
# small vector / matrix helpers (three.js space)
# ======================================================================
V = Vector
UP = V((0, 1, 0)); FWD = V((0, 0, 1))
def rot_yxz(r):
    """three.js Euler(x, y, z, 'YXZ') -> matrix"""
    return Matrix.Rotation(r[1], 4, 'Y') @ Matrix.Rotation(r[0], 4, 'X') @ Matrix.Rotation(r[2], 4, 'Z')
def TRS(p=(0, 0, 0), r=(0, 0, 0), s=(1, 1, 1)):
    if isinstance(s, (int, float)): s = (s, s, s)
    S = Matrix.Diagonal((s[0], s[1], s[2], 1))
    return Matrix.Translation(V(p)) @ rot_yxz(r) @ S
def frame_from(y_axis, z_hint=FWD):
    """matrix whose local +Y is y_axis and local +Z points as close to z_hint as possible"""
    y = V(y_axis).normalized(); z = V(z_hint) - y * y.dot(z_hint)
    if z.length < 1e-5: z = V((0, 0, 1)) - y * y.z
    if z.length < 1e-5: z = V((1, 0, 0))
    z.normalize(); x = y.cross(z).normalized()
    M = Matrix.Identity(4)
    for i in range(3): M[i][0], M[i][1], M[i][2] = x[i], y[i], z[i]
    return M
def at(M, p): M = M.copy(); M.translation = V(p); return M
def smooth01(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def lerp(a, b, t): return a + (b - a) * t

# ======================================================================
# geometry primitives: each returns (verts[list of Vector], faces[list of tuple])
# ======================================================================
def cube_sphere(n=8, p=2.0):
    """unit 'cube sphere' (p=2) or rounded box (p>2) with even quads"""
    verts, faces, key = [], [], {}
    def vid(v):
        k = (round(v.x, 5), round(v.y, 5), round(v.z, 5))
        if k not in key: key[k] = len(verts); verts.append(V(v))
        return key[k]
    sides = []
    for a in range(3):
        for s in (1, -1):
            n_ = V((0, 0, 0)); n_[a] = s
            u = V((0, 0, 0)); u[(a + 1) % 3] = 1
            w = n_.cross(u)
            sides.append((n_, u, w))
    for n_, u, w in sides:
        g = [[vid(n_ + u * (2 * i / n - 1) + w * (2 * j / n - 1)) for j in range(n + 1)] for i in range(n + 1)]
        for i in range(n):
            for j in range(n):
                faces.append((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    out = []
    for v in verts:
        # equal-area-ish warp (tan) for even spacing, then p-norm normalise
        q = V((math.tan(v.x * math.pi / 4), math.tan(v.y * math.pi / 4), math.tan(v.z * math.pi / 4)))
        m = (abs(q.x) ** p + abs(q.y) ** p + abs(q.z) ** p) ** (1 / p)
        out.append(q / m)
    # fix winding so normals face out
    fixed = []
    for f in faces:
        a, b, c = out[f[0]], out[f[1]], out[f[2]]
        nrm = (b - a).cross(c - a)
        fixed.append(f if nrm.dot(a + b + c) > 0 else tuple(reversed(f)))
    return out, fixed

def loft(fn, n_around=12, n_along=8, cap0=True, cap1=True):
    """ring sweep along t in [0,1]. fn(t) -> (center Vector, rx, rz, x_axis, z_axis) or
    fn(t) -> (cx, y, cz, rx, rz) along +Y. Poles close the ends."""
    verts, faces, rings = [], [], []
    def ring_at(t):
        r = fn(t)
        if len(r) == 5 and not isinstance(r[0], Vector):
            cx, y, cz, rx, rz = r; c = V((cx, y, cz)); xa, za = V((1, 0, 0)), V((0, 0, 1))
        else:
            c, rx, rz, xa, za = r
        return c, rx, rz, xa, za
    ts = [k / n_along for k in range(n_along + 1)]
    for k, t in enumerate(ts):
        c, rx, rz, xa, za = ring_at(t)
        if (k == 0 and cap0 == 'pole') or (k == n_along and cap1 == 'pole') or ((k == 0 or k == n_along) and max(rx, rz) < 1e-4):
            rings.append([len(verts)]); verts.append(V(c)); continue
        ring = []
        for j in range(n_around):
            a = 2 * math.pi * j / n_around
            ring.append(len(verts)); verts.append(c + xa * (math.cos(a) * rx) + za * (math.sin(a) * rz))
        rings.append(ring)
    for k in range(n_along):
        A, B = rings[k], rings[k + 1]
        if len(A) == 1 and len(B) == 1: continue
        if len(A) == 1:
            for j in range(n_around): faces.append((A[0], B[(j + 1) % n_around], B[j]))
        elif len(B) == 1:
            for j in range(n_around): faces.append((A[j], A[(j + 1) % n_around], B[0]))
        else:
            for j in range(n_around): faces.append((A[j], A[(j + 1) % n_around], B[(j + 1) % n_around], B[j]))
    # flat caps for open ring ends
    if len(rings[0]) > 1 and cap0: c = len(verts); verts.append(sum((verts[i] for i in rings[0]), V()) / n_around); [faces.append((c, rings[0][(j + 1) % n_around], rings[0][j])) for j in range(n_around)]
    if len(rings[-1]) > 1 and cap1: c = len(verts); verts.append(sum((verts[i] for i in rings[-1]), V()) / n_around); [faces.append((rings[-1][j], rings[-1][(j + 1) % n_around], c)) for j in range(n_around)]
    return fix_winding(verts, faces)

def fix_winding(verts, faces):
    """make faces wind outward relative to the shape's centroid region (good enough for convex-ish parts)"""
    if not verts: return verts, faces
    cen = sum(verts, V()) / len(verts)
    flips = 0
    for f in faces:
        a, b, c = verts[f[0]], verts[f[1]], verts[f[2]]
        if (b - a).cross(c - a).dot((a + b + c) / 3 - cen) < 0: flips += 1
    if flips > len(faces) / 2: faces = [tuple(reversed(f)) for f in faces]
    return verts, faces

def face_outward(verts, faces):
    """turn every closed shell so its faces look outward (signed volume, so curved tubes, straps and
    rings come out right too). An inside-out shell shows only its ink outline in the game: a solid
    black shape. Runs on every model just before it is written; tools/check_models.mjs checks the files."""
    seen = {}; w = [seen.setdefault((round(v[0], 5), round(v[1], 5), round(v[2], 5)), i) for i, v in enumerate(verts)]   # colour borders have doubled vertices: join them
    edges = {}
    for k, f in enumerate(faces):
        for i in range(len(f)):
            a, b = w[f[i]], w[f[(i + 1) % len(f)]]
            if a != b: edges.setdefault((min(a, b), max(a, b)), []).append((k, a < b))
    near = [[] for _ in faces]                       # neighbours over an edge, and whether they agree which side is out
    for e in edges.values():
        if len(e) == 2: (k, d), (l, g) = e; near[k].append((l, d != g)); near[l].append((k, d != g))
    out, side = list(faces), [0] * len(faces)
    for start in range(len(faces)):
        if side[start]: continue
        side[start] = 1; shell = [start]
        for k in shell:
            for l, agree in near[k]:
                if not side[l]: side[l] = side[k] if agree else -side[k]; shell.append(l)
        vol = 0.0; ref = verts[faces[start][0]]; rim = 0; n = 0
        for k in shell:
            f = faces[k]; n += len(f); rim += len(f) - len(near[k])
            for i in range(1, len(f) - 1): vol += side[k] * (verts[f[0]] - ref).dot((verts[f[i]] - ref).cross(verts[f[i + 1]] - ref))
        turn = vol < 0 if rim < .1 * n else sum(side[k] for k in shell) < 0   # an open sheet keeps the side most of it was drawn with
        for k in shell:
            if (side[k] < 0) != turn: out[k] = tuple(reversed(faces[k]))
    return out

def catmull(points, samples):
    P = [V(p) for p in points]
    if len(P) < 3: return [P[0].lerp(P[-1], i / (samples - 1)) for i in range(samples)]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    segs = len(P) - 3; out = []
    for i in range(samples):
        u = i / (samples - 1) * segs; k = min(int(u), segs - 1); t = u - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    return out

def sweep(points, radius, n=8, samples=16, closed=False, flat=1.0, cap_round=True, up_hint=None):
    """tube along a smooth curve. radius: number or fn(t). flat squashes the cross section."""
    rf = radius if callable(radius) else (lambda t, r=radius: r)
    if closed:
        P = [V(p) for p in points]; pts = []   # periodic Catmull-Rom
        m = len(P)
        for i in range(samples):
            u = i / samples * m; k = int(u) % m; t = u - int(u)
            p0, p1, p2, p3 = P[(k - 1) % m], P[k], P[(k + 1) % m], P[(k + 2) % m]
            pts.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    else:
        pts = catmull(points, samples)
    N = len(pts)
    tang = []
    for i in range(N):
        a = pts[(i - 1) % N] if (closed or i > 0) else pts[i]
        b = pts[(i + 1) % N] if (closed or i < N - 1) else pts[i]
        tang.append((b - a).normalized())
    # parallel transport frame
    h = V(up_hint) if up_hint else (V((0, 1, 0)) if abs(tang[0].y) < .9 else V((1, 0, 0)))
    nrm = (h - tang[0] * tang[0].dot(h)).normalized()
    frames = []
    for i in range(N):
        if i > 0:
            nrm = nrm - tang[i] * tang[i].dot(nrm)
            if nrm.length < 1e-6: nrm = frames[-1][0]
            nrm.normalize()
        frames.append((nrm.copy(), tang[i].cross(nrm).normalized()))
    verts, faces, rings = [], [], []
    for i in range(N):
        t = i / (N - 1) if not closed else i / N
        r = rf(t); nx, bx = frames[i]
        if r < 1e-4 and not closed:
            rings.append([len(verts)]); verts.append(pts[i].copy()); continue
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n
            ring.append(len(verts)); verts.append(pts[i] + nx * (math.cos(a) * r * flat) + bx * (math.sin(a) * r))
        rings.append(ring)
    rng = range(N) if closed else range(N - 1)
    for i in rng:
        A, B = rings[i], rings[(i + 1) % N]
        if len(A) == 1 and len(B) == 1: continue
        if len(A) == 1:
            for j in range(n): faces.append((A[0], B[j], B[(j + 1) % n]))
        elif len(B) == 1:
            for j in range(n): faces.append((A[j], B[0], A[(j + 1) % n]))
        else:
            for j in range(n): faces.append((A[j], B[j], B[(j + 1) % n], A[(j + 1) % n]))
    if not closed:
        for end, sgn in ((0, -1), (N - 1, 1)):
            R = rings[end]
            if len(R) == 1: continue
            r = rf(0 if end == 0 else 1)
            tip = len(verts); verts.append(pts[end] + tang[end] * (sgn * r * (0.7 if cap_round else 0.0)))
            for j in range(n):
                f = (R[j], R[(j + 1) % n], tip)
                faces.append(f if sgn < 0 else (R[(j + 1) % n], R[j], tip))
    return verts, faces

def poly_resample(poly, step):
    out = []
    for i in range(len(poly)):
        a, b = V(poly[i]), V(poly[(i + 1) % len(poly)])
        k = max(1, int((b - a).length / step + .5))
        for j in range(k): out.append(a.lerp(b, j / k))
    return out

def point_in_poly(p, poly):
    x, y = p; ins = False; n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1: ins = not ins
    return ins

def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(1e-12, ab.dot(ab)))); return (a + ab * t - p).length

def pillow(poly, thick=0.06, step=0.08, soft=None, bulge=1.0):
    """soft, puffy flat shape from a 2D outline (in x,y). Thickness along z."""
    outline = [V((p[0], p[1])) for p in poly_resample([V(p) for p in poly], step)]
    xs = [p.x for p in outline]; ys = [p.y for p in outline]
    inner = []
    s = step * .95
    y = min(ys) + s * .5
    row = 0
    while y < max(ys):
        x = min(xs) + s * (.5 + .5 * (row % 2))
        while x < max(xs):
            if point_in_poly((x, y), [(p.x, p.y) for p in outline]):
                q = V((x, y))
                if min(seg_dist(q, outline[i], outline[(i + 1) % len(outline)]) for i in range(len(outline))) > s * .45: inner.append(q)
            x += s
        y += s * .87; row += 1
    pts = outline + inner
    edges = [(i, (i + 1) % len(outline)) for i in range(len(outline))]
    vo, eo, fo, _, _, _ = delaunay_2d_cdt(pts, edges, [], 1, 1e-7)
    soft = soft or max(step * 2.0, thick * 2)
    def dist(q): return min(seg_dist(q, outline[i], outline[(i + 1) % len(outline)]) for i in range(len(outline)))
    verts, faces = [], []
    front, back = {}, {}
    for i, q in enumerate(vo):
        d = dist(V((q[0], q[1])))
        z = thick * (min(1.0, d / soft) ** .5) * bulge
        if d < 1e-5:
            front[i] = back[i] = len(verts); verts.append(V((q[0], q[1], 0)))
        else:
            front[i] = len(verts); verts.append(V((q[0], q[1], z)))
            back[i] = len(verts); verts.append(V((q[0], q[1], -z)))
    for f in fo:
        a, b, c = (V((vo[k][0], vo[k][1])) for k in f)
        ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
        ff = tuple(f) if ccw > 0 else tuple(reversed(f))
        if all(front[k] == back[k] for k in ff):       # a sharp corner: its own little bump, or front and back would be the same face
            m = (a + b + c) / 3; z = thick * bulge * min(1.0, dist(V((m.x, m.y))) / soft) ** .5
            for ring, h in ((ff, z), (tuple(reversed(ff)), -z)):
                k = len(verts); verts.append(V((m.x, m.y, h)))
                for i in range(3): faces.append((front[ring[i]], front[ring[(i + 1) % 3]], k))
            continue
        faces.append(tuple(front[k] for k in ff))
        faces.append(tuple(back[k] for k in reversed(ff)))
    return verts, faces

def arc_pts(a, c, b, n):
    """quadratic bezier a -> b with control c"""
    a, c, b = V(a), V(c), V(b)
    return [a * (1 - t) ** 2 + c * 2 * t * (1 - t) + b * t * t for t in [i / n for i in range(n + 1)]]

def wing_outline(tips, depth):
    """smooth wing: arched top edge from the root to the first tip, then scalloped
    edges between finger tips back to the root"""
    pts = arc_pts((0, .08), (.5, .62), tips[0], 8)
    allt = list(tips) + [(0, -.08)]
    cen = V((.25, .1))
    for i in range(len(allt) - 1):
        a, b = V(allt[i]), V(allt[i + 1])
        for k in range(1, 7):
            u = k / 6; q = a.lerp(b, u)
            inward = (cen - q); inward.normalize()
            pts.append(q + inward * (math.sin(math.pi * u) * depth * (a - b).length * 2.2))
    return [(p.x, p.y) for p in pts[:-1]]

def xform(verts, M):
    return [M @ v for v in verts]

# ======================================================================
# model accumulator
# ======================================================================
class Surface:
    """a target for decals: BVH + projection centre"""
    def __init__(self, verts, faces, centre):
        self.bvh = BVHTree.FromPolygons([V(v) for v in verts], [tuple(f) for f in faces])
        self.c = V(centre)
    def hit(self, d, origin=None):
        o = self.c if origin is None else V(origin)
        loc, nrm, idx, dist = self.bvh.ray_cast(o, V(d).normalized(), 50)
        if loc is None: return None, None
        if nrm.dot(loc - self.c) < 0: nrm = -nrm
        return loc, nrm
    def outward_hit(self, p):
        """surface point in the direction of p from the centre"""
        return self.hit(V(p) - self.c)

class Model:
    def __init__(self, pal):
        self.pal = pal
        self.acc = {'solid': ([], [], [], [], []), 'glow': ([], [], [], [], [])}   # verts, faces, slot, bone, smooth
        self.bones = {}   # name -> (head, parent)
        self.extras = {}
    def bone(self, name, head, parent=None):
        if name not in self.bones: self.bones[name] = (V(head), parent)
        return name
    def add(self, verts, faces, slot, bone='body', glow=False, smooth=True, M=None):
        # glow=True: unlit glowing mesh; glow='sheer': see-through cloth (a veil); bone may be a list (one per vertex)
        kind = 'sheer' if glow == 'sheer' else 'glow' if glow else 'solid'
        if kind not in self.acc: self.acc[kind] = ([], [], [], [], [])
        vs, fs, sl, bn, sm = self.acc[kind]
        base = len(vs)
        if M is not None: verts = xform(verts, M)
        vs.extend(V(v) for v in verts)
        if callable(slot): sl.extend(slot(i, v) for i, v in enumerate(verts))
        elif isinstance(slot, list): sl.extend(slot)
        else: sl.extend([slot] * len(verts))
        bn.extend(list(bone) if isinstance(bone, (list, tuple)) else [bone] * len(verts))
        for f in faces: fs.append(tuple(base + i for i in f)); sm.append(smooth)
    def add_mirror(self, verts, faces, slot, bone_l, bone_r, glow=False, smooth=True, M=None):
        if M is not None: verts = xform(verts, M)
        self.add(verts, faces, slot, bone_l, glow, smooth)
        mv = [V((-v.x, v.y, v.z)) for v in verts]
        if callable(slot):
            sl = [slot(i, v) for i, v in enumerate(verts)]
        else: sl = slot
        self.add(mv, [tuple(reversed(f)) for f in faces], sl, bone_r, glow, smooth)
    def tris(self):
        return sum((len(f) - 2) for k in self.acc for f in self.acc[k][1])

# ======================================================================
# decals
# ======================================================================
def decal(m, surf, d, rx, ry, slot, bone='body', offset=0.008, bulge=0.0, rings=4, segs=18,
          shape=None, roll=0.0, glow=False, skirt=False, up=UP, origin=None, slot_fn=None, centre_pt=None, edge_out=None):
    """grid projected on a surface. d: direction from surf.c to the decal centre.
    shape(a) -> radius multiplier for angle a (1 = ellipse)."""
    p, n = (surf.hit(d, origin) if centre_pt is None else centre_pt)
    if p is None: return None
    B = V(up) - n * n.dot(up)
    if B.length < 1e-4: B = V((0, 0, -1)) - n * n.dot(V((0, 0, -1)))
    B.normalize(); T = B.cross(n).normalized()
    if roll: T, B = T * math.cos(roll) + B * math.sin(roll), B * math.cos(roll) - T * math.sin(roll)
    verts, faces, slots = [], [], []
    def proj(u, v, extra):
        q = p + T * u + B * v
        loc, nn = surf.hit(q - surf.c)
        if loc is None: loc, nn = q, n
        return loc + nn * (offset + extra), loc + nn * 0.0015
    cen, _ = proj(0, 0, bulge)
    verts.append(cen); slots.append(slot_fn(0, 0) if slot_fn else slot)
    rings_idx = []
    for i in range(1, rings + 1):
        t = i / rings; ring = []
        for j in range(segs):
            a = 2 * math.pi * j / segs; k = shape(a) if shape else 1.0
            u, v = math.cos(a) * rx * t * k, math.sin(a) * ry * t * k
            pos, _ = proj(u, v, bulge * (1 - t * t))
            ring.append(len(verts)); verts.append(pos)
            slots.append(slot_fn(math.cos(a) * t * k, math.sin(a) * t * k) if slot_fn else slot)
        rings_idx.append(ring)
    for j in range(segs): faces.append((0, rings_idx[0][j], rings_idx[0][(j + 1) % segs]))
    for i in range(rings - 1):
        A, Bb = rings_idx[i], rings_idx[i + 1]
        for j in range(segs): faces.append((A[j], Bb[j], Bb[(j + 1) % segs], A[(j + 1) % segs]))
    if skirt:
        last = rings_idx[-1]; ring = []
        for j in range(segs):
            a = 2 * math.pi * j / segs; k = shape(a) if shape else 1.0
            _, low = proj(math.cos(a) * rx * k, math.sin(a) * ry * k, 0)
            ring.append(len(verts)); verts.append(low); slots.append(slots[last[j]])
        for j in range(segs): faces.append((last[j], ring[j], ring[(j + 1) % segs], last[(j + 1) % segs]))
    # outward winding
    a, b, c = verts[faces[0][0]], verts[faces[0][1]], verts[faces[0][2]]
    if (b - a).cross(c - a).dot(n) < 0: faces = [tuple(reversed(f)) for f in faces]
    m.add(verts, faces, slots, bone, glow)
    if edge_out is not None: edge_out.extend(verts[i] for i in rings_idx[-1])
    return p, n

def star_shape(points=5, inner=.48, rot=math.pi / 2):
    def f(a):
        a = (a - rot) % (2 * math.pi / points) / (2 * math.pi / points)   # 0..1 per spike
        x = abs(a - .5) * 2   # 1 at spike tip... 0 at valley
        return inner + (1 - inner) * (x ** 1.15)
    return f
def superellipse(pw=4):
    def f(a):
        c, s = abs(math.cos(a)), abs(math.sin(a))
        return 1 / ((c ** pw + s ** pw) ** (1 / pw))
    return f
def poly_shape(poly):
    """radius function for a star-shaped polygon around the origin (poly in unit coords)"""
    P = [V(p) for p in poly]
    def f(a):
        d = V((math.cos(a), math.sin(a))); best = 1e9
        for i in range(len(P)):
            p1, p2 = P[i], P[(i + 1) % len(P)]
            e = p2 - p1; den = d.x * e.y - d.y * e.x
            if abs(den) < 1e-9: continue
            t = (p1.x * e.y - p1.y * e.x) / den; u = (p1.x * d.y - p1.y * d.x) / den
            if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = min(best, t)
        return best if best < 1e8 else 1
    return f

def surface_curve(surf, pts2d, p, n, offset=.012, up=UP):
    """map 2D points (u, v) on the tangent plane at p onto the surface"""
    B = V(up) - n * n.dot(up); B.normalize(); T = B.cross(n).normalized(); out = []
    for u, v in pts2d:
        q = p + T * u + B * v; loc, nn = surf.hit(q - surf.c)
        out.append(loc + nn * offset if loc else q)
    return out

# ======================================================================
# THE UNI BUILDER
# ======================================================================
BODY = {
    'round':  dict(s=(1, .93, .95), cy=1.0),
    'egg':    dict(s=(.9, 1.08, .88), cy=1.07),
    'blob':   dict(s=(1.1, .84, 1.0), cy=.86),
    'square': dict(s=(.96, .92, .82), cy=1.0, box=True),
    'tall':   dict(s=(.8, 1.2, .8), cy=1.2),
}
RES = dict(body=11, foot=3, arm=3, ball=4)

def build_uni(sp):
    look = dict(sp['look']); look = {k: v for k, v in look.items() if v is not None}
    colours = {'eye': INK}; colours.update(look)
    pal = Palette(colours)
    m = Model(pal)
    B = BODY.get(look.get('body'), BODY['round']); sx, sy, sz = B['s']; cy = B['cy']; box = B.get('box', False)
    # evolved forms (look.stage 1-3, see EVOLUTIONS in data.js): a taller, more grown-up body,
    # smaller eyes, bigger feet/arms, and bigger ears/horns/wings/tail (grow_since below)
    stage = int(look.get('stage') or 0)
    mythic = bool(look.get('mythic'))   # MYTHICALS in data.js: grown-up proportions (like stage 2) and bigger wings/horns/ears/tail
    if mythic and not stage: stage = 2
    mg = (lambda part: {'ears': 1.12, 'horns': 1.25, 'wings': 1.4, 'tail': 1.25}[part] if mythic else 1.0)
    if stage:
        sy0 = sy; sy *= 1 + .07 * stage; sx *= 1 + .025 * stage; sz *= 1 + .025 * stage
        cy += (sy - sy0) * .78                     # keep the feet on the ground
    top = cy + sy; ex = look.get('extras') or []
    skin = pal('body_c'); dark = pal('body_c', -.25); mid = pal('body_c', -.1)
    acc = lambda sh=0.0: pal('accent', sh)
    X = lambda sh=0.0: pal('extra', sh, '#ffffff')
    rnd = random.Random(sp['id'])

    # --- bones (all point up; local axes == three.js axes)
    m.bone('root', (0, 0, 0)); m.bone('move', (0, 0, 0), 'root'); m.bone('body', (0, .05, 0), 'move')

    # --- body: cube sphere / rounded box with a little sculpting
    bv, bf = cube_sphere(RES['body'], 3.6 if box else 2.0)
    floor = cy - .78 * sy
    verts = []
    for v in bv:
        x, y, z = v.x * sx, v.y * sy + cy, v.z * sz
        k = 1 + (.07 if not box else .03) * ((cy - y) / sy)      # pear: a bit wider low down
        x *= k; z *= k
        if y < floor: y = floor - (floor - y) * .55               # sit flat
        verts.append(V((x, y, z)))
    pattern = look.get('pattern')
    def body_slot(i, v):
        rel = V((v.x / sx, (v.y - cy) / sy, v.z / sz))
        return skin
    m.add(verts, bf, body_slot, 'body')
    surf = Surface(verts, bf, (0, cy, 0))
    fy = cy + sy * .08           # eye line
    def front(x, y): return surf.hit(V((0, 0, -1)), origin=V((x, y, 5)))   # point on the front of the body

    # --- feet (on the move bone so they stay planted) and stubby arms
    for s in (1, -1):
        nm = 'foot.L' if s > 0 else 'foot.R'
        m.bone(nm, (s * .38 * sx, .02, .2 * sz), 'move')
        fv, ff = cube_sphere(RES['foot'])
        fk = 1 + .1 * stage
        m.add(fv, ff, dark, nm, M=TRS((s * .4 * sx, .165 * fk, .26 * sz), (0, s * -.15, 0), (.29 * fk, .17 * fk, .36 * fk)))
        if 'claws' in (look.get('extras') or []):
            for k_ in (-1, 0, 1):   # three little claws on the front of each foot
                cv_, cf_ = loft(lambda t: (0, t * .13, 0, .045 * (1 - t) + .004, .035 * (1 - t) + .004), 6, 3)
                base_ = V((s * .4 * sx + k_ * .1 * fk, .07 * fk, .26 * sz + .3 * fk))
                m.add(cv_, cf_, pal('#f6f2ea'), nm, M=at(frame_from(V((k_ * .2, -.25, 1)), UP), base_))
        nm = 'arm.L' if s > 0 else 'arm.R'
        p, n = surf.hit(V((s * 1, -.2, .35)))
        m.bone(nm, p - n * .05, 'body')
        av, af = cube_sphere(RES['arm'])
        ak = 1 + .12 * stage
        Mx = at(frame_from(V((s * .55, -1, .25)), V((0, 0, 1))), p + n * .02 + V((0, -.12 * ak, 0))) @ TRS((0, 0, 0), (0, 0, 0), (.17 * (1 + .05 * stage), .26 * ak, .17 * (1 + .05 * stage)))
        m.add(av, af, mid, nm, M=Mx)
        if 'armor' in (look.get('extras') or []):   # a round steel shoulder guard with a coloured rim on each arm
            gv_, gf_ = cube_sphere(5)
            sh = (n + UP * .6).normalized()
            m.add(gv_, gf_, pal('accent', -.05), nm, M=at(frame_from(sh, V((0, 0, 1))), p + sh * .03) @ TRS((0, 0, 0), (0, 0, 0), (.23, .13, .23)))
            Mr = at(frame_from(sh, V((0, 0, 1))), p + sh * .02)
            rv_, rf_ = sweep([Mr @ V((math.cos(a_) * .22, 0, math.sin(a_) * .22)) for a_ in [2 * math.pi * i / 14 for i in range(14)]], .03, n=5, samples=28, closed=True)
            m.add(rv_, rf_, pal(STEEL), nm)

    # --- belly
    if pattern != 'bandages':
        if box:
            decal(m, surf, V((0, -.42, 1)), .5 * sx, .3 * sy, pal('belly'), shape=superellipse(3.2), rings=4, segs=24, offset=.006)
        else:
            decal(m, surf, V((0, -.7, 1)), .52 * sx, .37 * sy, pal('belly'), rings=4, segs=26, offset=.006)

    # --- pattern decals
    if pattern == 'spots':
        c2 = pal('body_c', -.18)
        for d, r in [((.7, .5, -.3), .17), ((-.55, .65, -.45), .14), ((.1, .9, -.4), .12), ((-.85, -.05, -.4), .15), ((.6, -.1, -.75), .13), ((-.2, .35, -.95), .17), ((.9, .25, .25), .11)]:
            decal(m, surf, V(d), r, r * .9, c2, rings=2, segs=14, offset=.006)
    if pattern == 'bandages':
        for k in range(6):
            yy = -.72 + k * .3; tilt = .18 * (1 if k % 2 else -1)
            ring = []
            face = -.5 < yy < .45
            angs = [math.radians(60 + 240 * i / 16) for i in range(17)] if face else [2 * math.pi * i / 18 for i in range(18)]
            for a_ in angs:
                d = V((math.sin(a_), yy + tilt * math.sin(a_), math.cos(a_)))
                p, n = surf.hit(d)
                if p is not None: ring.append(p + n * .012)
            if yy > .55: continue
            rv, rf = sweep(ring, .03, n=5, samples=30, closed=not face, flat=2.6, up_hint=UP)
            m.add(rv, rf, pal('#fffaf0', -.08 if k % 2 else 0), 'body')
    if pattern == 'stripes':
        for d, rx_, ry_, rl in [((0, 1, -.15), .07, .3, 0), ((-.28, .95, -.2), .06, .24, .25), ((.28, .95, -.2), .06, .24, -.25),
                                ((.9, .3, -.35), .07, .3, 1.3), ((-.9, .3, -.35), .07, .3, -1.3), ((.75, .15, -.7), .06, .26, 1.1), ((-.75, .15, -.7), .06, .26, -1.1), ((0, .6, -.9), .07, .3, 1.57)]:
            decal(m, surf, V(d), rx_, ry_, acc(), rings=2, segs=16, offset=.006, roll=rl, up=V((0, 0, -1)) if d[1] > .9 else UP,
                  shape=poly_shape([(0, 1), (.75, .45), (1, 0), (.7, -.5), (0, -1), (-.7, -.5), (-1, 0), (-.75, .45)]))
    if pattern == 'pixels':
        c2, c3 = pal('body_c', -.12), pal('body_c', .18)
        for k, (d, r) in enumerate([((.75, .45, -.25), .12), ((-.6, .65, -.4), .1), ((.15, .9, -.35), .09), ((-.85, 0, -.4), .11), ((.55, 0, -.8), .1), ((-.25, .4, -.9), .12), ((.85, -.15, .2), .08), ((.35, .55, -.75), .07)]):
            decal(m, surf, V(d), r, r, c2 if k % 3 else c3, rings=2, segs=16, shape=superellipse(8), offset=.006, roll=0)
    if pattern == 'stars':
        for d, r in [((.75, .5, -.2), .16), ((-.6, .7, -.4), .13), ((.1, .95, -.3), .12), ((-.85, 0, -.45), .14), ((.5, .05, -.85), .13), ((-.25, .45, -.9), .15)]:
            decal(m, surf, V(d), r, r, pal('#fff2a0'), rings=2, segs=20, shape=star_shape(), offset=.006, roll=rnd.uniform(-.4, .4))
    if pattern in ('scales', 'spikes'):
        c2 = pal('body_c', -.14)
        for row in range(3):
            for k in range(-3, 4):
                yy = .55 - row * .32; xx = k * .32 + (row % 2) * .16
                if abs(xx) > .95: continue
                decal(m, surf, V((xx, yy, -.85)), .1, .08, c2, rings=1, segs=10, offset=.006, shape=poly_shape([(-1, .5), (0, 1), (1, .5), (.6, -.6), (-.6, -.6)]))
    if pattern == 'stitches':
        p, n = surf.hit(V((.35, .55, .9)))
        if p is not None:
            line = surface_curve(surf, [(-.32 + .64 * i / 6, .06 * math.sin(i)) for i in range(7)], p, n, .012)
            sv, sf = sweep(line, .022, n=6, samples=14); m.add(sv, sf, acc(), 'body')
            for i in range(5):
                u = -.24 + .12 * i
                tick = surface_curve(surf, [(u - .02, -.08), (u + .02, .08)], p, n, .012)
                tv, tf = sweep(tick, .018, n=5, samples=3); m.add(tv, tf, acc(), 'body')

    # --- eyes, cheeks
    eyes = look.get('eyes', 'normal')
    eye_c = pal('eye')
    m.bone('eye.L', (0, 0, 0), 'body'); m.bone('eye.R', (0, 0, 0), 'body')
    ew, eh = .165 * max(.85, sx), .215 * max(.85, sx)
    if stage: ew *= 1 - .06 * stage; eh *= 1 - .07 * stage
    if eyes == 'one':
        p, n = front(0, fy)
        m.bones['eye.L'] = (p, 'body'); m.bones.pop('eye.R')
        decal(m, surf, None, .26, .26, pal('#ffffff'), 'eye.L', offset=.008, bulge=.03, rings=4, segs=24, centre_pt=(p, n))
        decal(m, surf, None, .14, .15, eye_c, 'eye.L', offset=.04, bulge=.012, rings=3, segs=20, centre_pt=(p, n),
              slot_fn=lambda u, v: pal('eye', .35) if v < -.35 else eye_c)
        hp = p + n * 0 + V((.06, .07, 0)); decal(m, surf, hp - surf.c, .05, .05, pal('#ffffff'), 'eye.L', offset=.056, rings=2, segs=10)
    else:
        for s in (1, -1):
            nm = 'eye.L' if s > 0 else 'eye.R'
            p, n = front(s * .34 * sx, fy)
            m.bones[nm] = (p, 'body')
            if eyes == 'sleepy':
                arc = surface_curve(surf, [(math.cos(a) * ew * 1.05, -math.sin(a) * eh * .45 + .02) for a in [math.pi * (i / 8) for i in range(9)]], p, n, .014)
                sv, sf = sweep(arc, .026, n=6, samples=14); m.add(sv, sf, eye_c, nm)
                # little lashes
                for a in (.15, .85):
                    q = surface_curve(surf, [(math.cos(math.pi * a) * ew, -math.sin(math.pi * a) * eh * .45 + .02), (math.cos(math.pi * a) * ew * 1.35, -math.sin(math.pi * a) * eh * .45 + .02 - .04)], p, n, .014)
                    lv, lf = sweep(q, .016, n=5, samples=3); m.add(lv, lf, eye_c, nm)
            elif eyes == 'pixel':
                decal(m, surf, None, ew * .75, eh * 1.05, eye_c, nm, offset=.008, bulge=.01, rings=3, segs=24, shape=superellipse(6), centre_pt=(p, n))
                hp, _ = decal(m, surf, None, .035, .045, pal('#ffffff'), nm, offset=.024, rings=1, segs=12, shape=superellipse(6), centre_pt=(surf.hit((p + V((s * .03 + .015, .07, 0))) - surf.c)))
            elif eyes == 'star':
                decal(m, surf, None, ew * 1.25, ew * 1.25, eye_c, nm, offset=.008, bulge=.012, rings=3, segs=30, shape=star_shape(), centre_pt=(p, n))
                decal(m, surf, None, .04, .04, pal('#ffffff'), nm, offset=.026, rings=1, segs=10, centre_pt=(surf.hit((p + V((.03, .05, 0))) - surf.c)))
            elif eyes == 'glow':
                decal(m, surf, None, ew * 1.05, eh * 1.0, pal('eye'), nm, offset=.008, bulge=.02, rings=4, segs=22, centre_pt=(p, n), glow=True,
                      slot_fn=lambda u, v: pal('eye', .55) if (u * u + (v + .1) ** 2) < .2 else pal('eye'))
                decal(m, surf, None, .045, .06, pal('#ffffff'), nm, offset=.034, rings=1, segs=10, centre_pt=(surf.hit((p + V((.035, .065, 0))) - surf.c)), glow=True)
            else:  # normal: big glossy chibi eye
                decal(m, surf, None, ew, eh, eye_c, nm, offset=.008, bulge=.022, rings=5, segs=22, centre_pt=(p, n),
                      slot_fn=lambda u, v: pal('eye', .42) if v < -.42 else (pal('eye', .2) if v < -.15 else eye_c))
                decal(m, surf, None, .058, .072, pal('#ffffff'), nm, offset=.034, rings=2, segs=12, centre_pt=(surf.hit((p + V((s * -.01 + .04, .07, 0))) - surf.c)))
                decal(m, surf, None, .026, .026, pal('#ffffff'), nm, offset=.034, rings=1, segs=10, centre_pt=(surf.hit((p + V((-.045, -.065, 0))) - surf.c)))
            if eyes != 'one':
                decal(m, surf, V((s * .6 * sx, fy - .17 - cy, 1)), .1, .06, pal('#ff8aa8'), 'body', offset=.007, rings=2, segs=14)

    # --- brows (evolved forms): 'fierce' slants down to the middle, 'soft' is a gentle arch
    brow = look.get('brows')
    if brow and eyes != 'sleepy':
        bc = pal('body_c', -.55)
        for s_ in ((1, -1) if eyes != 'one' else (0,)):
            p, n = front(s_ * .34 * sx, fy + eh + .09) if s_ else front(0, fy + .3)
            w_ = ew * (1.15 if s_ else 1.8)
            if brow == 'fierce': pts2 = [(-w_ * s_, -.05), (0, 0), (w_ * s_, .045)] if s_ else [(-w_, .02), (0, -.03), (w_, .02)]
            else: pts2 = [(-w_, -.02), (0, .035), (w_, -.02)]
            line = surface_curve(surf, pts2, p, n, .016)
            bv_, bf_ = sweep(line, lambda t: .03 * (1 - .35 * abs(2 * t - 1)), n=6, samples=10, flat=.75)
            m.add(bv_, bf_, bc, 'body')

    # --- mouth
    my = fy - .24
    p, n = front(0, my)
    mouth = look.get('mouth', 'smile')
    def smile_curve(w=.085, d=.045, off=.012):
        return surface_curve(surf, [(math.cos(a) * w, -math.sin(a) * d) for a in [math.pi * i / 8 for i in range(9)]], p, n, off)
    if mouth in ('smile', 'fang'):
        sv, sf = sweep(smile_curve(), .02, n=6, samples=12); m.add(sv, sf, pal(INK), 'body')
        if mouth == 'fang':
            for s in (1, -1):
                q, qn = surf.hit((p + V((s * .045, -.035, 0))) - surf.c)
                fv, ff = loft(lambda t: (0, -t * .085, 0, .028 * (1 - t) ** .8, .015 * (1 - t) ** .8), 8, 4)
                m.add(fv, ff, pal('#ffffff'), 'body', M=at(frame_from(UP, qn), q + qn * .012))
    elif mouth == 'cat':
        for s in (1, -1):
            w = surface_curve(surf, [(s * .045 + math.cos(a) * .045, .01 - math.sin(a) * .035) for a in [math.pi * i / 6 for i in range(7)]], p, n, .012)
            sv, sf = sweep(w, .017, n=6, samples=10); m.add(sv, sf, pal(INK), 'body')
    elif mouth == 'o':
        decal(m, surf, None, .05, .06, pal('#3a1a2a'), 'body', offset=.008, rings=2, segs=14, centre_pt=(p, n))
    elif mouth == 'grin':
        dshape = poly_shape([(-1, .6), (-.8, -.2), (-.45, -.75), (0, -1), (.45, -.75), (.8, -.2), (1, .6)])
        decal(m, surf, None, .12, .1, pal('#3a1a2a'), 'body', offset=.008, rings=3, segs=20, shape=dshape, centre_pt=(p, n),
              slot_fn=lambda u, v: pal('#ff7a8a') if (v < -.35 and abs(u) < .55) else pal('#3a1a2a'))
    elif mouth == 'beak':
        bvv, bff = loft(lambda t: (0, t * .24, 0, .11 * (1 - t) ** .75 + .005, .085 * (1 - t) ** .75 + .005), 10, 6)
        q, qn = surf.hit(V((0, my - cy + .05, 1)))
        m.add(bvv, bff, lambda i, v: pal('#ffa52a') if v.y < .02 + 0 else pal('#ffa52a'), 'body', M=at(frame_from(V((0, -.25, 1)), V((0, 1, 0))), q - qn * .03))

    # --- appendages grow with each evolution stage (scaled about where they attach)
    def mark(): return (len(m.acc['solid'][0]), len(m.acc['glow'][0]))
    def grow_since(mk, k, anchor):
        if abs(k - 1) < 1e-6: return
        for kind, i0 in zip(('solid', 'glow'), mk):
            vs, _, _, bn, _ = m.acc[kind]
            for i in range(i0, len(vs)):
                a = anchor(bn[i]); vs[i] = a + (vs[i] - a) * k
    bone_head = lambda b, fb: (m.bones[b][0] if b in m.bones and b not in ('body', 'root', 'move') else fb)
    p_head, _ = surf.hit(UP)
    mk_ears = mark()
    # --- ears
    ears = look.get('ears')
    def ear_pair(build):
        for s in (1, -1):
            build(s, 'ear.L' if s > 0 else 'ear.R')
    def anchored(dir_, tilt_out, tilt_back=0.0, sink=.06):
        p, n = surf.hit(V(dir_))
        ax = (n * .5 + UP * 1.0)
        ax = V((ax.x + tilt_out * (1 if dir_[0] > 0 else -1), ax.y, ax.z - tilt_back))
        return p - n * sink, ax.normalized(), n
    if ears in ('cat', 'wolf', 'bat', 'jackal'):
        cfg = {'cat': (.27, .52, .38, .7, '#ffb8c8', 0), 'wolf': (.28, .62, .42, .72, 'belly', 0), 'bat': (.34, .85, .55, .9, 'accent', .2), 'jackal': (.22, .95, .3, .35, 'accent', 0)}[ears]
        w, L, dx, tilt, inner, inner_sh = cfg
        def build(s, nm):
            p, ax, n = anchored((s * dx * sx * 1.5, .85, .05), tilt * .6)
            m.bone(nm, p, 'body')
            M = at(frame_from(ax, V((s * -.25, 0, 1))), p)
            ev, ef = loft(lambda t: (0, t * L, 0, w * ((1 - t) ** 1.05) + .012, w * .42 * ((1 - t) ** 1.05) + .01), 10, 7)
            m.add(ev, ef, skin, nm, M=M)
            iv, iff = loft(lambda t: (0, .05 + t * L * .7, 0, w * .55 * ((1 - t) ** 1.05) + .008, .02), 8, 5)
            ic = pal(inner, inner_sh) if not inner.startswith('#') else pal(inner)
            m.add(iv, iff, ic, nm, M=M @ TRS((0, 0, w * .32)))
        ear_pair(build)
    elif ears == 'round':
        def build(s, nm):
            p, ax, n = anchored((s * .6 * sx, .8, 0), .35)
            m.bone(nm, p, 'body')
            M = at(frame_from(ax, V((0, 0, 1))), p)
            ev, ef = cube_sphere(RES['ball'])
            m.add(ev, ef, skin, nm, M=M @ TRS((0, .2, 0), s=(.25, .23, .12)))
            m.add(ev, ef, pal('#ffb8c8'), nm, M=M @ TRS((0, .2, .085), s=(.15, .14, .05)))
        ear_pair(build)
    elif ears == 'long':
        def build(s, nm):
            p, ax, n = anchored((s * .38 * sx, 1, 0), .15, .1)
            m.bone(nm, p, 'body')
            M = at(frame_from(ax, V((0, 0, 1))), p)
            prof = lambda t: math.sin(math.pi * min(1, .08 + t * .95)) ** .6
            ev, ef = loft(lambda t: (0, t * .85, -.06 * t * t, .14 * prof(t) + .01, .07 * prof(t) + .01), 12, 10)
            m.add(ev, ef, skin, nm, M=M)
            iv, iff = loft(lambda t: (0, .1 + t * .62, -.06 * t * t + .045, .075 * prof(t) + .005, .02), 10, 8)
            m.add(iv, iff, pal('#ffb8c8'), nm, M=M)
        ear_pair(build)
    elif ears == 'fin':
        def build(s, nm):
            p, n = surf.hit(V((s, .25, -.1)))
            m.bone(nm, p, 'body')
            fin = [(0, -.2)] + [(q[0], q[1]) for q in arc_pts((0, -.2), (.45, -.15), (.62, .42), 6)[1:]] + [(q[0], q[1]) for q in arc_pts((.62, .42), (.3, .12), (0, .24), 6)[1:-1]]
            pv, pf = pillow(fin, .05, .07)
            M = at(frame_from(V((0, 1, 0)), V((0, 0, 1))), p - n * .05) @ TRS(r=(0, -.35 * s if s > 0 else math.pi + .35, 0))
            if s < 0: M = at(frame_from(V((0, 1, 0)), V((0, 0, 1))), p - n * .05) @ Matrix.Diagonal((-1, 1, 1, 1)) @ TRS(r=(0, -.35, 0))
            else: M = M
            vv = xform(pv, M); ff = pf if s > 0 else [tuple(reversed(f)) for f in pf]
            m.add(vv, ff, acc(), nm)
        ear_pair(build)
    elif ears == 'leaf':
        def build(s, nm):
            p, ax, n = anchored((s * .5 * sx, .9, 0), .7, 0, .04)
            m.bone(nm, p, 'body')
            pv, pf = pillow([(math.sin(math.pi * t) * .17 * (1 if k == 0 else -1), t * .6) for k in (0, 1) for t in ([i / 10 for i in range(11)] if k == 0 else [1 - i / 10 for i in range(1, 10)])], .04, .05)
            M = at(frame_from(ax, V((s * .3, 0, 1))), p)
            m.add(pv, pf, pal('#5cbf4a'), nm, M=M)
            vv, vf = sweep([V((0, .02, .035)), V((0, .3, .045)), V((0, .5, .035))], .012, n=4, samples=5)
            m.add(vv, vf, pal('#5cbf4a', -.25), nm, M=M)
        ear_pair(build)
    elif ears == 'antenna':
        def build(s, nm):
            p, n = surf.hit(V((s * .3, 1, .05)))
            m.bone(nm, p, 'body')
            pts = [p - n * .05, p + V((s * .06, .22, .02)), p + V((s * .2, .42, .05)), p + V((s * .26, .52, .06))]
            sv, sf = sweep(pts, .022, n=6, samples=10); m.add(sv, sf, pal(INK), nm)
            bv_, bf_ = cube_sphere(4); m.add(bv_, bf_, acc(), nm, M=TRS(pts[-1] + V((s * .02, .04, 0)), s=.1))
        ear_pair(build)

    grow_since(mk_ears, (1 + .1 * stage) * mg('ears'), lambda b: bone_head(b, p_head))
    mk_horns = mark()
    # --- horns
    horns = look.get('horns')
    hc = acc(.35)
    if horns == 'small':
        for s in (1, -1):
            p, ax, n = anchored((s * .28 * sx, 1, .25), .2, -.15, .05)
            hv, hf = loft(lambda t: (0, t * .3, 0, .085 * (1 - t) ** .9 + .006, .085 * (1 - t) ** .9 + .006), 10, 6)
            m.add(hv, hf, hc, 'body', M=at(frame_from(ax), p))
    elif horns == 'dragon':
        for s in (1, -1):
            p, n = surf.hit(V((s * .4 * sx, 1, -.05)))
            pts = [p - n * .08, p + V((s * .07, .18, -.06)), p + V((s * .12, .3, -.2)), p + V((s * .13, .34, -.34))]
            hv, hf = sweep(pts, lambda t: .13 * (1 - t) ** 1.1 + .018, n=10, samples=12); m.add(hv, hf, acc(.45), 'body')
    elif horns == 'uni':
        p, n = surf.hit(V((0, 1, .45)))
        ax = (n + UP * 1.4).normalized()
        hv, hf = loft(lambda t: (0, t * .62, 0, (.1 * (1 - t) + .006) * (1 + .12 * math.sin(t * 28)), (.1 * (1 - t) + .006) * (1 + .12 * math.sin(t * 28 + 1.6))), 12, 14)
        m.add(hv, hf, pal('#ffe8a0'), 'body', M=at(frame_from(ax), p - n * .05))
    elif horns == 'antler':
        for s in (1, -1):
            p, n = surf.hit(V((s * .35 * sx, 1, 0)))
            ac = acc(-.2)
            main = [p - n * .05, p + V((s * .12, .25, 0)), p + V((s * .3, .48, -.03)), p + V((s * .38, .65, -.05))]
            hv, hf = sweep(main, lambda t: .05 * (1 - t * .5), n=6, samples=10); m.add(hv, hf, ac, 'body')
            br = [p + V((s * .25, .4, -.02)), p + V((s * .14, .55, 0)), p + V((s * .1, .66, .02))]
            hv, hf = sweep(br, .035, n=6, samples=6); m.add(hv, hf, ac, 'body')
    elif horns == 'ram':
        for s in (1, -1):
            p, n = surf.hit(V((s * .85, .6, 0)))
            c0 = p + n * .1
            pts = [p - n * .04] + [c0 + V((s * .17 * math.sin(a) * (1 - a / 9), .17 * math.cos(a) * (1 - a / 9), .02 * a)) for a in [i * .7 for i in range(1, 9)]]
            hv, hf = sweep(pts, lambda t: .085 * (1 - t * .6), n=8, samples=18); m.add(hv, hf, pal('body_c', -.35), 'body')
    if horns == 'spikes' or pattern == 'spikes':
        for i in range(5):
            d = V((0, math.cos(.15 + i * .42), -math.sin(.15 + i * .42)))
            p, n = surf.hit(d)
            hv, hf = loft(lambda t: (0, t * .3, 0, .11 * (1 - t) + .008, .05 * (1 - t) + .006), 8, 4)
            m.add(hv, hf, hc, 'body', M=at(frame_from(n, V((1, 0, 0))), p - n * .04))

    grow_since(mk_horns, (1 + .12 * stage) * mg('horns'), lambda b: p_head - V((0, .25, 0)))
    mk_wings = mark()
    # --- wings
    wings = look.get('wings')
    if wings in ('bat', 'dragon', 'fairy', 'feather'):
        for s in (1, -1):
            nm = 'wing.L' if s > 0 else 'wing.R'
            p, n = surf.hit(V((s * .55, .15, -.8)))
            m.bone(nm, p, 'body')
            base = at(frame_from(UP, V((0, 0, 1))), p - n * .02)
            mir = Matrix.Diagonal((s, 1, 1, 1))
            def put(vv, ff, slot, M):
                vv = xform(vv, base @ mir @ M)
                ff = ff if s > 0 else [tuple(reversed(f)) for f in ff]
                m.add(vv, ff, slot, nm)
            if wings in ('bat', 'dragon'):
                if wings == 'bat':
                    tips = [(1.0, .5), (.92, .1), (.66, -.14), (.3, -.2)]; depth = .085; col = acc(-.2); bone_c = pal('accent', -.45)
                else:
                    tips = [(1.05, .62), (1.0, .2), (.78, -.1), (.45, -.24), (.15, -.18)]; depth = .09; col = acc(.15); bone_c = pal('accent', -.1)
                poly = wing_outline(tips, depth)
                pv, pf = pillow(poly, .03, .1)
                M = TRS((0, 0, 0), (0, .6, .12))
                put(pv, pf, col, M)
                # arm bone along the top edge + finger bones to each tip
                edge = [V((0, .04, .0))] + [V((q[0], q[1], 0)) for q in arc_pts((0, .06), (.5, .62), tips[0], 4)][1:]
                lv, lf = sweep(edge, lambda t: .05 * (1 - t * .55), n=6, samples=10)
                put(lv, lf, bone_c, M)
                knuckle = V(edge[2])
                for tp in tips[1:-1]:
                    fv, ff = sweep([knuckle, V((tp[0], tp[1], 0))], lambda t: .025 * (1 - t * .5), n=5, samples=3)
                    put(fv, ff, bone_c, M)
            elif wings == 'fairy':
                for (cx, cyy, rx_, ry_, rot) in [(.42, .28, .42, .24, .5), (.34, -.12, .3, .17, -.45)]:
                    poly = [(math.cos(a) * rx_, math.sin(a) * ry_) for a in [2 * math.pi * i / 20 for i in range(20)]]
                    pv, pf = pillow(poly, .02, .06)
                    put(pv, pf, lambda i, v: pal('#dff4ff') if (v.x / rx_) ** 2 + (v.y / ry_) ** 2 < .45 else pal('#b8e4ff'), TRS((cx, cyy, 0), (0, -.5, rot)))
            else:  # feather
                nf = 5 if mythic else 3   # mythicals: a grand five-feather wing, tipped with the accent colour
                for k in range(nf):
                    L = (.86 - k * .09) if mythic else (.72 - k * .13)
                    fv, ff = loft(lambda t, L=L: (0, t * L, 0, .16 * math.sin(math.pi * min(1, t * .95 + .05)) ** .7 + .005, .05 * math.sin(math.pi * min(1, t * .95 + .05)) ** .7 + .004), 10, 8)
                    if mythic:
                        base_c, tip_c = (pal('wing', -.05 * k) if look.get('wing') else pal('body_c', .3 - k * .06)), acc(.1 * (k % 2))   # look.wing: optional feather colour
                        put(fv, ff, [tip_c if fv[q].y > L * .62 else base_c for q in range(len(fv))], TRS((.05, .08 - k * .07, -.02 * k), (0, -.5, -.55 - k * .3)))
                    else:
                        put(fv, ff, pal('body_c', .25 - k * .08), TRS((.05, .05 - k * .1, -.02 * k), (0, -.5, -.75 - k * .45)))
    elif wings == 'shell':
        p, n = surf.hit(V((0, 0, -1)))
        sv, sf = cube_sphere(RES['body'] - 4)
        svv = xform(sv, TRS((0, cy + .02, -sz * .35), s=(sx * 1.02, sy * .98, sz * .82)))
        m.add(svv, sf, acc(.1), 'body')
        rim = [V((math.cos(a) * sx * 1.0, cy + math.sin(a) * sy * .97, -sz * .38)) for a in [2 * math.pi * i / 16 for i in range(16)]]
        rv, rf = sweep(rim, .065, n=6, samples=32, closed=True); m.add(rv, rf, acc(-.3), 'body')
        # hexagon plates on the shell
        ssurf = Surface(svv, sf, (0, cy + .02, -sz * .35))
        hexs = poly_shape([(math.cos(a), math.sin(a)) for a in [math.pi / 6 + math.pi / 3 * i for i in range(6)]])
        for d in [(0, 0, -1), (0, .62, -.8), (0, -.6, -.8), (.62, .3, -.75), (-.62, .3, -.75), (.62, -.3, -.75), (-.62, -.3, -.75)]:
            decal(m, ssurf, V(d), .2, .2, acc(-.12), rings=2, segs=12, shape=hexs, offset=.006)

    if wings != 'shell': grow_since(mk_wings, (1 + .16 * stage) * mg('wings'), lambda b: bone_head(b, V((0, cy, 0))))
    mk_tail = mark()
    # --- tail
    tail = look.get('tail')
    if tail:
        p, n = surf.hit(V((0, -.45, -1)))
        m.bone('tail', p, 'body')
        if tail == 'dragon':
            pts = [p - n * .15, p + V((0, -.02, -.32)), p + V((0, .08, -.62)), p + V((0, .34, -.82)), p + V((0, .56, -.8))]
            tv, tf = sweep(pts, lambda t: .2 * (1 - t) ** .9 + .025, n=10, samples=16); m.add(tv, tf, skin, 'tail')
            heart = [(0, -.02)] + [(math.sin(a) * .2 * (1 - .35 * math.cos(a)) , .12 - math.cos(a) * .14 + .04 * math.sin(a) ** 2) for a in [math.pi * (i / 10) for i in range(1, 10)]] + [(0, .34)]
            heart = [(0, -.04), (.17, .1), (.2, .2), (.08, .26), (0, .36), (-.08, .26), (-.2, .2), (-.17, .1)]
            pv, pf = pillow(heart, .045, .045)
            tip = pts[-1]; d = (pts[-1] - pts[-2]).normalized()
            m.add(pv, pf, acc(), 'tail', M=at(frame_from(d, V((1, 0, 0))), tip - d * .06))
        elif tail == 'fluffy':
            c0 = p + n * .1 + V((0, .05, 0))
            tv, tf = cube_sphere(RES['ball'])
            for k, (o, r) in enumerate([((0, 0, 0), .3), ((.13, .1, -.05), .2), ((-.12, .12, -.04), .2), ((0, .2, -.08), .18)]):
                m.add(tv, tf, pal('body_c', .2), 'tail', M=TRS(c0 + V(o), s=r))
        elif tail == 'fox':
            for i in (-1, 0, 1):
                ax = V((i * .6, .85, -1)).normalized()
                tv, tf = loft(lambda t: (0, t * .85, .12 * t * t, .2 * math.sin(math.pi * min(1, .1 + t * .9)) ** .6 + .01, .2 * math.sin(math.pi * min(1, .1 + t * .9)) ** .6 + .01), 12, 10)
                M = at(frame_from(ax), p + n * .02)
                mv = xform(tv, M)
                sl = [acc() if tv[k].y > .62 else skin for k in range(len(tv))]
                m.add(mv, tf, sl, 'tail')
        elif tail == 'bolt':
            poly = [(0, 0), (.3, .25), (.18, .3), (.5, .65), (.15, .38), (.27, .33), (-.05, .08)]
            pv, pf = pillow(poly, .045, .04)
            M = at(frame_from(UP, V((1, 0, 0))), p + V((0, -.12, -.02))) @ TRS((.05, 0, 0), (0, 0, 0), 1.6)
            m.add(pv, pf, pal('#ffe14a'), 'tail', M=M)
        elif tail == 'serpent':
            pts = [p - n * .12, p + V((.25, -.08, -.35)), p + V((-.2, .12, -.65)), p + V((.12, .5, -.8)), p + V((.2, .62, -.72))]
            tv, tf = sweep(pts, lambda t: .2 * (1 - t) ** .8 + .025, n=10, samples=22); m.add(tv, tf, pal('body_c', -.08), 'tail')
        elif tail == 'plume':   # mythical phoenix tail: three long ribbon feathers sweeping back and up, each ending in a glowing eye
            for i in (-1, 0, 1):
                pts = [p - n * .1, p + V((i * .2, 0, -.36)), p + V((i * .48, .22, -.74)), p + V((i * .68, .62, -.94)), p + V((i * .76, 1.0, -.84))]
                tv, tf = sweep(pts, lambda t: .06 * (1 - t * .55) + .016, n=8, samples=20, flat=1.5, up_hint=V((1, 0, 0)))
                m.add(tv, tf, [acc() if tv[k].y > p.y + .45 else pal('body_c', .15) for k in range(len(tv))], 'tail')
                ev_, ef_ = cube_sphere(4)
                m.add(ev_, ef_, X(), 'tail', glow=True, M=TRS(pts[-1] + V((0, .05, 0)), s=(.11, .14, .06)))
        elif tail == 'flame':
            for (o, L, r, c) in [((0, 0, 0), .65, .2, '#ffb02a'), ((0, .03, .04), .45, .12, '#ffe86a')]:
                fv, ff = loft(lambda t, L=L, r=r: (0, t * L, .1 * t * t, r * math.sin(math.pi * min(1, .12 + t * .88)) ** .5 * (1 - t * .5) + .004, r * math.sin(math.pi * min(1, .12 + t * .88)) ** .5 * (1 - t * .5) + .004), 10, 8)
                m.add(fv, ff, pal(c), 'tail', glow=True, M=at(frame_from(V((0, .6, -1))), p + n * .05 + V(o)))

    grow_since(mk_tail, (1 + .16 * stage) * mg('tail'), lambda b: bone_head(b, V((0, cy - .45 * sy, -sz))))
    # --- top / hats
    topk = look.get('top')
    mk_top = mark()
    A = lambda sh=0.0: pal('accent', sh)
    p_top, n_top = surf.hit(UP)
    m.bone('top', p_top - V((0, .1, 0)), 'body')
    T = 'top'
    if topk == 'wizard':
        bv_, bf_ = cube_sphere(6)
        m.add(bv_, bf_, A(-.15), T, M=TRS(p_top + V((0, -.05, 0)), (-.12, 0, 0), (.62, .07, .6)))
        pts = [p_top + V((0, -.05, 0)), p_top + V((0, .35, -.03)), p_top + V((0, .72, -.12)), p_top + V((.12, .98, -.32))]
        hv, hf = sweep(pts, lambda t: .46 * (1 - t) ** 1.1 + .025, n=14, samples=14); m.add(hv, hf, A(), T)
        bv2, bf2 = sweep([V((math.cos(a) * .44, 0, math.sin(a) * .44)) + p_top + V((0, .04, 0)) for a in [2 * math.pi * i / 12 for i in range(12)]], .07, n=6, samples=28, closed=True)
        m.add(bv2, bf2, A(-.15), T)
        sv_, sf_ = pillow([(math.cos(a) * (0.13 if i % 2 == 0 else .06), math.sin(a) * (0.13 if i % 2 == 0 else .06)) for i, a in enumerate([math.pi / 2 + 2 * math.pi * i / 10 for i in range(10)])], .03, .03)
        m.add(sv_, sf_, pal('#ffe14a'), T, M=at(frame_from(UP, V((0, .2, 1))), p_top + V((0, .38, .3))))
    elif topk == 'crown':
        cv, cf = loft(lambda t: (0, t * .26, 0, .37 + t * .05, .37 + t * .05), 20, 2, cap0=True, cap1=True)
        m.add(cv, cf, pal('#ffcf3a'), T, M=TRS(p_top + V((0, -.08, 0))))
        for i in range(5):
            a = i / 5 * 2 * math.pi
            kv, kf = loft(lambda t: (0, t * .2, 0, .075 * (1 - t) + .01, .04 * (1 - t) + .01), 8, 3)
            m.add(kv, kf, pal('#ffcf3a'), T, M=at(frame_from(UP, V((math.sin(a), 0, math.cos(a)))), p_top + V((math.sin(a) * .4, .16, math.cos(a) * .4))))
            bv_, bf_ = cube_sphere(2); m.add(bv_, bf_, pal('#ffcf3a', .3), T, M=TRS(p_top + V((math.sin(a) * .4, .37, math.cos(a) * .4)), s=.035))
        gv, gf = cube_sphere(4); m.add(gv, gf, pal('#e8402a'), T, M=TRS(p_top + V((0, .05, .41)), s=(.07, .07, .04)))
    elif topk == 'halo':
        hv, hf = sweep([p_top + V((math.cos(a) * .42, .35, math.sin(a) * .42)) for a in [2 * math.pi * i / 12 for i in range(12)]], .055, n=6, samples=28, closed=True)
        m.add(hv, hf, pal('#ffd24a'), T, glow=True)
    elif topk == 'sundisc':
        c0 = p_top + V((0, .1, -.45))
        dv, df = pillow([(math.cos(a) * .55, math.sin(a) * .55) for a in [2 * math.pi * i / 24 for i in range(24)]], .04, .1)
        m.add(dv, df, pal('#ffcf3a'), T, glow=True, M=at(frame_from(UP, FWD), c0))
        for i in range(10):
            a = i / 10 * 2 * math.pi
            rv, rf = loft(lambda t: (0, t * .28, 0, .07 * (1 - t) + .005, .025 * (1 - t) + .004), 6, 3)
            m.add(rv, rf, pal('#ffd24a'), T, glow=True, M=at(frame_from(V((math.cos(a), math.sin(a), 0)), FWD), c0 + V((math.cos(a) * .58, math.sin(a) * .58, -.02))))
    elif topk in ('viking', 'cap', 'helmet'):
        colr = {'viking': A(), 'cap': A(), 'helmet': pal('#d8b04a')}[topk]
        edge = []
        decal(m, surf, UP, 1.05 * sx, 1.05 * sz, colr, T, offset=.05, bulge=.1 if topk == 'cap' else .17, rings=6, segs=28, skirt=True, up=V((0, 0, 1)), edge_out=edge)
        if topk == 'viking':
            rv, rf = sweep(edge, .065, n=6, samples=40, closed=True, flat=1.3)
            m.add(rv, rf, A(-.25), T)
            for s in (1, -1):
                q, qn = surf.hit(V((s * .8, .75, 0)))
                pts = [q - qn * .02, q + qn * .2 + V((0, .05, 0)), q + qn * .32 + V((0, .28, 0)), q + qn * .28 + V((-s * .02, .48, .04))]
                hv2, hf2 = sweep(pts, lambda t: .11 * (1 - t) ** .9 + .02, n=8, samples=12); m.add(hv2, hf2, pal('#fff6e0'), T)
        elif topk == 'cap':
            rv, rf = sweep(edge, .04, n=6, samples=40, closed=True, flat=1.2)
            m.add(rv, rf, A(-.2), T)
            q, qn = surf.hit(V((0, .55, 1)))
            bv_, bf_ = cube_sphere(5)
            m.add(bv_, bf_, A(-.2), T, M=at(frame_from(V((0, .35, 1)), UP), q + qn * .02 + V((0, -.02, .12))) @ TRS(s=(.44, .3, .05)))
            m.add(bv_, bf_, pal('#ffffff'), T, M=TRS(p_top + V((0, .12, 0)), s=(.09, .05, .09)))
        else:
            hv2, hf2 = sweep([V((0, top - .3, sz * .95)), V((0, top + .16, sz * .3)), V((0, top + .2, -sz * .3)), V((0, top - .3, -sz * .95))], .09, n=8, samples=16, flat=1.6)
            m.add(hv2, hf2, A(), T)
            rv, rf = sweep(edge, .045, n=6, samples=40, closed=True, flat=1.2)
            m.add(rv, rf, pal('#d8b04a', -.2), T)
    elif topk == 'flame':
        for (o, L, r, c) in [((0, 0, 0), .8, .3, '#ff8a2a'), ((0, .0, .07), .55, .17, '#ffe86a')]:
            fv, ff = loft(lambda t, L=L, r=r: (.08 * math.sin(t * 3) * t, t * L, -.08 * t * t, r * math.sin(math.pi * min(1, .1 + t * .9)) ** .5 * (1 - t * .55) + .004, r * math.sin(math.pi * min(1, .1 + t * .9)) ** .5 * (1 - t * .55) + .004), 12, 9)
            m.add(fv, ff, pal(c), T, glow=True, M=TRS(p_top + V(o) + V((0, -.12, 0))))
    elif topk == 'sprout':
        sv_, sf_ = sweep([p_top - V((0, .05, 0)), p_top + V((0, .15, 0)), p_top + V((0, .3, .02))], .03, n=6, samples=6); m.add(sv_, sf_, pal('#3a8a3a'), T)
        for s in (1, -1):
            pv, pf = pillow([(math.sin(math.pi * t) * .13 * (1 if k == 0 else -1), t * .4) for k in (0, 1) for t in ([i / 10 for i in range(11)] if k == 0 else [1 - i / 10 for i in range(1, 10)])], .03, .045)
            m.add(pv, pf, A(0 if s < 0 else .2), T, M=at(frame_from(V((s * 1, .45, 0)), FWD), p_top + V((0, .28, .02))))
    elif topk == 'mushroom':
        cv, cf = cube_sphere(9)
        Mc = TRS((0, top - .15, 0), s=(sx * 1.3, .62, sz * 1.3))
        cvv = [Mc @ v for v in cv]
        cvv = [V((v.x, max(v.y, top - .25), v.z)) for v in cvv]
        m.add(cvv, cf, A(), T)
        csurf = Surface(cvv, cf, (0, top - .2, 0))
        for d in [(.5, .6, .6), (-.55, .55, .45), (0, 1, .1), (.6, .5, -.5), (-.3, .7, -.6), (0, .45, .9), (.9, .3, 0), (-.9, .3, .1)]:
            decal(m, csurf, V(d), .15, .15, X(), T, offset=.006, rings=2, segs=14)
    elif topk == 'laurel':
        for i in range(12):
            a = i / 12 * 2 * math.pi
            pv, pf = pillow([(math.sin(math.pi * t) * .07 * (1 if k == 0 else -1), t * .26) for k in (0, 1) for t in ([i_ / 8 for i_ in range(9)] if k == 0 else [1 - i_ / 8 for i_ in range(1, 8)])], .02, .04)
            q = V((math.sin(a) * sx * .8, top - .2, math.cos(a) * sz * .8))
            m.add(pv, pf, pal('#6cc84a', -.08 * (i % 2)), T, M=at(frame_from(V((math.cos(a), .9, -math.sin(a))), V((math.sin(a), 0, math.cos(a)))), q))
    elif topk == 'flattop':
        fv, ff = cube_sphere(6, 4.0)
        m.add(fv, ff, A(.05), T, M=TRS((0, top - .05, -.05), s=(sx * .8, .2, sz * .76)))
    elif topk == 'slick':
        hair = pal('extra', 0, '#2b2233')
        peak = poly_shape([(-1, -1), (1, -1), (1, .55), (.25, .7), (0, .45), (-.25, .7), (-1, .55)])
        decal(m, surf, V((0, 1, -.35)), 1.25, 1.3, hair, 'body', offset=.035, bulge=.03, rings=7, segs=32, shape=peak, skirt=True, up=V((0, 0, 1)), roll=0)
    elif topk == 'cloud':
        cv, cf = cube_sphere(5)
        for o, r in [((-.3, .2, 0), .28), ((.05, .32, 0), .34), ((.38, .18, 0), .26), ((0, .18, -.2), .26)]:
            m.add(cv, cf, pal('#ffffff'), T, M=TRS(p_top + V(o) - V((0, .1, 0)), s=r))
    elif topk == 'crest':
        for i in range(4):
            fv, ff = loft(lambda t: (0, t * .42, 0, .08 * math.sin(math.pi * min(1, .1 + t * .9)) ** .6 + .005, .05 * math.sin(math.pi * min(1, .1 + t * .9)) ** .6 + .004), 8, 6)
            m.add(fv, ff, A() if i % 2 else pal('#ffd24a'), T, M=at(frame_from(V((0, 1, -.35 * i + .35)), FWD), p_top + V((0, -.04, -.1 * i + .05))))
    elif topk == 'snakes':
        bv_, bf_ = cube_sphere(3)
        for i in range(5):
            an = (i / 4 - .5) * 2.2; x0 = math.sin(an) * .55 * sx
            pts = [V((x0 * .9, top - .25, math.cos(an) * .1 - .05)), V((x0 * 1.25, top + .08, -.02)), V((x0 * 1.05, top + .28, .12)), V((x0 * 1.1, top + .34, .24))]
            sv_, sf_ = sweep(pts, lambda t: .085 * (1 - .3 * t), n=8, samples=10); col_ = A() if i % 2 else A(.3)
            m.add(sv_, sf_, col_, T)
            hp = pts[-1] + V((0, .02, .06))
            m.add(bv_, bf_, col_, T, M=TRS(hp, s=(.1, .08, .13)))
            for e in (1, -1):
                m.add(bv_, bf_, pal(INK), T, M=TRS(hp + V((e * .055, .04, .05)), s=.022))
    elif topk == 'nightcap':
        pts = [p_top + V((0, -.08, 0)), p_top + V((.12, .3, -.05)), p_top + V((.45, .42, -.1)), p_top + V((.72, .2, -.12))]
        hv, hf = sweep(pts, lambda t: .45 * (1 - t) ** 1.1 + .03, n=12, samples=14); m.add(hv, hf, A(), T)
        bv_, bf_ = cube_sphere(4); m.add(bv_, bf_, pal('#ffffff'), T, M=TRS(pts[-1], s=.13))
        rv, rf = sweep([p_top + V((math.cos(a) * .44, -.06, math.sin(a) * .44)) for a in [2 * math.pi * i / 12 for i in range(12)]], .07, n=6, samples=28, closed=True)
        m.add(rv, rf, pal('#ffffff'), T)
    elif topk == 'hood':
        hood = poly_shape([(-1, -1), (1, -1), (1, .4), (.55, .62), (0, .7), (-.55, .62), (-1, .4)])
        decal(m, surf, V((0, .6, -.6)), 1.4, 1.55, A(), 'body', offset=.05, bulge=.04, rings=8, segs=36, shape=hood, skirt=True, up=V((0, .6, 1)))
    elif topk == 'pumpkin':
        pv, pf = cube_sphere(8)
        pv = [V((v.x * (1 + .07 * math.cos(8 * math.atan2(v.z, v.x))), v.y, v.z * (1 + .07 * math.cos(8 * math.atan2(v.z, v.x))))) for v in pv]
        m.add(pv, pf, pal('#f08a2a'), T, M=TRS(p_top + V((0, .02, 0)), s=(sx * .55, .32, sz * .55)))
        sv_, sf_ = sweep([p_top + V((0, .2, 0)), p_top + V((.02, .36, 0)), p_top + V((.08, .42, 0))], .045, n=6, samples=6); m.add(sv_, sf_, pal('#3a8a3a'), T)

    elif topk == 'crescent':   # mythical: a glowing crescent moon floating over the head, horns up, with little stars
        c0 = p_top + V((0, .62, -.04))
        oc = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in [40 + 280 * i / 22 for i in range(23)]]
        cx_, r_ = .42, .73
        a0, a1 = math.atan2(.643, .766 - cx_), 2 * math.pi - math.atan2(.643, .766 - cx_)
        ic = [(cx_ + math.cos(a) * r_, math.sin(a) * r_) for a in [a1 - (a1 - a0) * i / 16 for i in range(1, 16)]]
        poly = [(-y * .5, x * .5) for (x, y) in oc + ic]          # turned so the horns point up
        pv, pf = pillow(poly, .07, .045)
        m.add(pv, pf, X(), T, glow=True, M=at(frame_from(UP, FWD), c0))
        rv, rf = sweep([c0 + V((math.cos(a) * .2, -.42 + math.sin(a) * .04, math.sin(a) * .2)) for a in [2 * math.pi * i / 10 for i in range(10)]], .02, n=5, samples=20, closed=True)
        m.add(rv, rf, X(.3), T, glow=True)
        for (dx, dy, r) in [(-.42, .12, .07), (.44, .2, .06), (-.3, .44, .05), (.34, .5, .045)]:
            sv_, sf_ = pillow([(math.cos(a) * (r if k % 2 == 0 else r * .42), math.sin(a) * (r if k % 2 == 0 else r * .42)) for k, a in enumerate([math.pi / 2 + 2 * math.pi * i / 10 for i in range(10)])], .02, .02)
            m.add(sv_, sf_, pal('#fff6c8'), T, glow=True, M=at(frame_from(UP, FWD), c0 + V((dx, dy - .2, .05))))
    elif topk == 'starcrown':   # mythical: a gold crown whose points end in glowing stars, a big star at the front
        cv, cf = loft(lambda t: (0, t * .22, 0, .36 + t * .06, .36 + t * .06), 22, 2, cap0=True, cap1=True)
        m.add(cv, cf, pal('#ffcf3a'), T, M=TRS(p_top + V((0, -.08, 0))))
        rv, rf = sweep([p_top + V((math.cos(a) * .43, .12, math.sin(a) * .43)) for a in [2 * math.pi * i / 16 for i in range(16)]], .035, n=6, samples=32, closed=True)
        m.add(rv, rf, pal('#ffcf3a', -.2), T)
        star = lambda r: [(math.cos(a) * (r if k % 2 == 0 else r * .45), math.sin(a) * (r if k % 2 == 0 else r * .45)) for k, a in enumerate([math.pi / 2 + 2 * math.pi * i / 10 for i in range(10)])]
        for i in range(5):
            a = i / 5 * 2 * math.pi
            d = V((math.sin(a), 0, math.cos(a)))
            kv, kf = loft(lambda t: (0, t * .3, 0, .07 * (1 - t) + .012, .04 * (1 - t) + .01), 8, 3)
            m.add(kv, kf, pal('#ffcf3a'), T, M=at(frame_from((UP + d * .25).normalized(), d), p_top + d * .41 + V((0, .1, 0))))
            sv_, sf_ = pillow(star(.11), .035, .03)
            m.add(sv_, sf_, X(), T, glow=True, M=at(frame_from(UP, d), p_top + d * .5 + V((0, .45, 0))))
        sv_, sf_ = pillow(star(.17), .05, .035)
        m.add(sv_, sf_, X(), T, glow=True, M=at(frame_from(UP, FWD), p_top + V((0, .2, .46))))

    if mythic and topk in ('crest', 'halo', 'flame', 'crown', 'laurel'): grow_since(mk_top, 1.35, lambda b: p_top)   # mythicals wear their hats bigger

    # --- extras
    if 'collar' in ex:
        # a broad collar band around the neck, with a lighter rim
        yy = cy - .5 * sy; ring = []
        for i in range(20):
            a_ = 2 * math.pi * i / 20
            p, n = surf.hit(V((math.sin(a_), yy - cy, math.cos(a_))))
            ring.append(p + n * .02)
        rv, rf = sweep(ring, .065, n=8, samples=40, closed=True, flat=1.6, up_hint=UP)
        m.add(rv, rf, A(), 'body')
        rim = []
        for i in range(20):
            a_ = 2 * math.pi * i / 20
            p, n = surf.hit(V((math.sin(a_), yy - cy + .11, math.cos(a_))))
            rim.append(p + n * .03)
        rv, rf = sweep(rim, .03, n=6, samples=40, closed=True)
        m.add(rv, rf, pal('accent', .4), 'body')
    if 'bolts' in ex:
        for s in (1, -1):
            p, n = surf.hit(V((s, -.15, 0)))
            bv_, bf_ = loft(lambda t: (0, t * .2, 0, .085, .085), 10, 2)
            m.add(bv_, bf_, X(), 'body', M=at(frame_from(n), p - n * .04))
            cv, cf = loft(lambda t: (0, t * .06, 0, .12, .12), 10, 1)
            m.add(cv, cf, X(.2), 'body', M=at(frame_from(n), p + n * .14))
    if 'scarf' in ex:
        yy = cy - .4 * sy
        ring = []
        for i in range(16):
            a = 2 * math.pi * i / 16
            p, n = surf.hit(V((math.sin(a), yy - cy, math.cos(a))))
            ring.append(p + n * .04)
        rv, rf = sweep(ring, .1, n=8, samples=32, closed=True, flat=.6); m.add(rv, rf, X(), 'body')
        p, n = surf.hit(V((.55, yy - cy - .12, .85)))
        tail_ = [(-.09, .05), (.09, .05), (.11, -.32), (.06, -.38), (0, -.33), (-.06, -.39), (-.1, -.33)]
        pv, pf = pillow(tail_, .035, .04)
        m.add(pv, pf, lambda i, v: X(-.12) if -.27 < v.y < -.2 else X(), 'body', M=at(frame_from(UP, n), p + n * .09) @ TRS(r=(0, 0, .3)))
    if 'gem' in ex:
        p, n = front(0, fy + .3)
        gv, gf = loft(lambda t: (0, (t - .5) * .22, 0, .11 * (1 - abs(2 * t - 1)) + .001, .06 * (1 - abs(2 * t - 1)) + .001), 4, 2)
        m.add(gv, gf, X(), 'body', smooth=False, M=at(frame_from(UP, n), p + n * .03))
    if 'mane' in ex:
        # fluffy chest ruff (zigzag bottom) + tufty cheeks
        mc = pal('body_c', .35)
        zig = [(-1, .55), (-.55, .85), (0, .95), (.55, .85), (1, .55), (.85, -.2), (.6, -.55), (.4, -.25), (.2, -.85), (0, -.4), (-.2, -.85), (-.4, -.25), (-.6, -.55), (-.85, -.2)]
        decal(m, surf, V((0, -.68, 1)), .44 * sx, .27 * sy, mc, offset=.012, bulge=.05, rings=4, segs=28, shape=poly_shape(zig), skirt=True)
        for s in (1, -1):
            for k, (yo, ln, tilt) in enumerate([(-.08, .3, -.35), (-.3, .26, -.75)]):
                p, n = surf.hit(V((s * 1, yo, .45)))
                tv, tf = loft(lambda t, ln=ln: (0, t * ln, 0, .12 * (1 - t) ** .9 + .012, .06 * (1 - t) ** .9 + .01), 8, 5)
                d = (V((s, 0, 0)) * math.cos(tilt) + V((0, 1, 0)) * math.sin(tilt) + V((0, 0, .25))).normalized()
                m.add(tv, tf, mc, 'body', M=at(frame_from(d, n), p - n * .05))
    if 'whiskers' in ex:
        for s in (1, -1):
            for k in (0, 1):
                p, n = front(s * .5 * sx, fy - .2 - k * .07)
                pts = [p, p + V((s * .18, .02 - k * .05, .03)), p + V((s * .34, .03 - k * .1, 0))]
                wv, wf = sweep(pts, .012, n=4, samples=6); m.add(wv, wf, acc(), 'body')
    if 'cape' in ex:
        # a cape that hangs from the shoulders around the back and flares out
        nu, nv = 14, 6
        top_pts = []
        for j in range(nu + 1):
            a_ = math.radians(95 + 170 * j / nu)          # around the back (z < 0)
            p, n = surf.hit(V((math.sin(a_), .05, math.cos(a_))))
            top_pts.append((p + n * .03, n))
        outer, inner = [], []
        for i in range(nv + 1):
            v = i / nv
            for j in range(nu + 1):
                p, n = top_pts[j]
                u = j / nu
                q = V((p.x, lerp(p.y, .14 + .05 * math.sin(u * math.pi * 6), v), p.z))
                hn = V((n.x, 0, n.z)).normalized()
                # follow the body, then flare out at the bottom
                bp, bn = surf.hit(V((hn.x, (q.y - cy) / sy * .9, hn.z)))
                base = (bp + bn * .03) if bp is not None and bp.y > .25 else q
                base = V((base.x, q.y, base.z)) + hn * (.04 + .22 * v * v)
                outer.append(base); inner.append(base - hn * .035)
        cv = outer + inner; n0 = len(outer); cf = []
        for i in range(nv):
            for j in range(nu):
                a_ = i * (nu + 1) + j
                cf.append((a_, a_ + nu + 1, a_ + nu + 2, a_ + 1))
                cf.append((n0 + a_, n0 + a_ + 1, n0 + a_ + nu + 2, n0 + a_ + nu + 1))
        for j in range(nu):
            for i0 in (0, nv):
                a_ = i0 * (nu + 1) + j; cf.append((a_, a_ + 1, n0 + a_ + 1, n0 + a_) if i0 == 0 else (a_, n0 + a_, n0 + a_ + 1, a_ + 1))
        for i in range(nv):
            for j0 in (0, nu):
                a_ = i * (nu + 1) + j0; cf.append((a_, n0 + a_, n0 + a_ + nu + 1, a_ + nu + 1) if j0 == 0 else (a_, a_ + nu + 1, n0 + a_ + nu + 1, n0 + a_))
        m.add(cv, cf, lambda i, v: A() if i < n0 else pal('accent', -.3), 'body')
    if 'bowtie' in ex:
        p, n = front(0, cy - .55 * sy)
        for s in (1, -1):
            pv, pf = pillow([(0, -.04), (.2, -.12), (.2, .12), (0, .04)], .05, .04)
            M = at(frame_from(UP, n), p + n * .04) @ Matrix.Diagonal((s, 1, 1, 1))
            vv = xform(pv, M); ff = pf if s > 0 else [tuple(reversed(f)) for f in pf]
            m.add(vv, ff, X(), 'body')
        bv_, bf_ = cube_sphere(3); m.add(bv_, bf_, X(-.2), 'body', M=TRS(p + n * .06, s=.05))
    if 'glasses' in ex:
        dk = (look.get('extra') or '').lower() == '#1a1a1a'
        for s in (1, -1):
            p, n = front(s * .34 * sx, fy)
            ring = [p + n * .07 + V((math.cos(a) * .19, math.sin(a) * .19, 0)) for a in [2 * math.pi * i / 12 for i in range(12)]]
            rv, rf = sweep(ring, .025, n=6, samples=28, closed=True); m.add(rv, rf, pal('#1a1a1a') if dk else A(), 'body')
            if dk:
                lv, lf = loft(lambda t: (0, t * .02, 0, .18, .18), 16, 1)
                m.add(lv, lf, pal('#1a1a1a'), 'body', M=at(frame_from(V((0, 0, 1)), UP), p + n * .055))
        p0, n0 = front(0, fy)
        bv_, bf_ = sweep([p0 + n0 * .07 + V((-.12, .02, 0)), p0 + n0 * .09 + V((0, .04, 0)), p0 + n0 * .07 + V((.12, .02, 0))], .022, n=5, samples=5)
        m.add(bv_, bf_, pal('#1a1a1a'), 'body')
    if 'mask' in ex:
        p, n = front(.22 * sx, fy)
        decal(m, surf, None, .3, .34, pal('#f6f2ea'), 'body', offset=.03, bulge=.01, rings=4, segs=20, centre_pt=(p, n), skirt=True,
              shape=poly_shape([(-.75, 1), (1, .9), (1, -.6), (.2, -1), (-.75, -.7)]))
        decal(m, surf, None, ew * .9, eh * .8, pal(INK), 'body', offset=.045, rings=2, segs=14, centre_pt=front(.34 * sx, fy))

    if 'dorsal' in ex and horns != 'spikes' and pattern != 'spikes':
        # a row of back spikes (evolved fierce forms)
        for i in range(5):
            d = V((0, math.cos(.35 + i * .36), -math.sin(.35 + i * .36)))
            p, n = surf.hit(d)
            hv, hf = loft(lambda t, i=i: (0, t * (.22 + .06 * stage) * (1 - .12 * abs(i - 1.5)), 0, .1 * (1 - t) + .008, .045 * (1 - t) + .006), 8, 4)
            m.add(hv, hf, pal('accent', .25), 'body', M=at(frame_from(n, V((1, 0, 0))), p - n * .04))
    if 'armor' in ex:
        # a steel belt around the waist with a buckle in the accent colour
        yy = cy - .6 * sy; ring = []
        for k_ in range(20):
            a_ = 2 * math.pi * k_ / 20
            p, n = surf.hit(V((math.sin(a_), yy - cy, math.cos(a_))))
            ring.append(p + n * .015)
        rv, rf = sweep(ring, .055, n=6, samples=40, closed=True, flat=2.0, up_hint=UP)
        m.add(rv, rf, pal(STEEL), 'body')
        p, n = surf.hit(V((0, yy - cy, 1)))
        bv_, bf_ = cube_sphere(4, 3.0); m.add(bv_, bf_, pal('accent', .1), 'body', M=at(frame_from(UP, n), p + n * .06) @ TRS(s=(.13, .1, .04)))
    if 'aura' in ex:
        # a glowing ring that floats around the Uni, and a few sparks
        R = max(sx, sz) * 1.35
        ring = [V((math.cos(a) * R, .25 + .08 * math.sin(a * 2), math.sin(a) * R)) for a in [2 * math.pi * i / 24 for i in range(24)]]
        rv, rf = sweep(ring, .03, n=5, samples=48, closed=True); m.add(rv, rf, pal('accent', .55), 'root', glow=True)
        sv_, sf_ = cube_sphere(2)
        for i in range(5):
            a = i / 5 * 2 * math.pi + .4
            m.add(sv_, sf_, pal('accent', .7), 'root', glow=True, M=TRS((math.cos(a) * R * 1.05, .5 + .35 * (i % 3), math.sin(a) * R * 1.05), s=.05))


    # --- mythical extras (MYTHICALS in data.js): crystals · starmane · storm · runes
    if 'crystals' in ex:   # glowing crystals floating around the upper body
        R_ = max(sx, sz) * 1.62
        for i, (ang, hy, L, w) in enumerate([(78, .6, .58, .15), (140, .15, .46, .12), (222, .85, .42, .11), (-72, .2, .36, .1)]):   # degrees round from the front: beside and behind, never over the face
            a = math.radians(ang)
            cv, cf = loft(lambda t, L=L, w=w: (0, (t - .5) * L, 0, w * (1 - abs(2 * t - 1) ** 1.6) + .002, w * (1 - abs(2 * t - 1) ** 1.6) + .002), 6, 6)
            c_ = V((math.sin(a) * R_, cy + hy * sy, math.cos(a) * R_ * .85))
            m.add(cv, cf, X(.1 * (i % 2)), 'body', glow=True, smooth=False, M=at(frame_from(V((math.sin(a) * .25, 1, .1)).normalized(), V((math.sin(a), 0, math.cos(a)))), c_))
    if 'starmane' in ex:   # a radiant mane framing the face: two layers of soft petals, with glowing star tips
        petal = lambda w, L: [(math.sin(math.pi * t) ** .8 * w * (1 if k == 0 else -1), t * L) for k in (0, 1) for t in ([i_ / 10 for i_ in range(11)] if k == 0 else [1 - i_ / 10 for i_ in range(1, 10)])]
        for layer, (n_, w_, L0, back, col) in enumerate([(14, .2, .5, -.32, None)]):
            for i in range(n_):
                ph = math.radians(-30 + 240 * (i + .5 * layer) / (n_ - 1 + layer))
                p, n = surf.hit(V((math.cos(ph), math.sin(ph) * .95 + .1, back)))
                if p is None: continue
                rad = V((math.cos(ph), math.sin(ph), 0))
                ax = (rad + V((0, 0, -.3 + .15 * layer))).normalized()
                L = L0 + .08 * (math.sin(ph) > .35)
                pv, pf = pillow(petal(w_, L), .05, .05)
                m.add(pv, pf, col if col is not None else acc(.28 * (i % 2)), 'body', M=at(frame_from(ax, V((0, 0, 1)) - ax * ax.z), p - n * .07))
                if layer == 0 and i % 3 == 1:
                    tip = p - n * .07 + ax * (L + .07)
                    sv_, sf_ = pillow([(math.cos(a) * (.075 if k % 2 == 0 else .032), math.sin(a) * (.075 if k % 2 == 0 else .032)) for k, a in enumerate([math.pi / 2 + 2 * math.pi * j / 10 for j in range(10)])], .02, .02)
                    m.add(sv_, sf_, X(), 'body', glow=True, M=at(frame_from(UP, FWD), tip))
    if 'storm' in ex:   # two glowing lightning bolts crackling at its sides
        poly = [(0, 0), (.3, .25), (.18, .3), (.5, .65), (.15, .38), (.27, .33), (-.05, .08)]
        for s in (1, -1):
            pv, pf = pillow([(x * s, y) for (x, y) in poly] if s > 0 else [(x * s, y) for (x, y) in reversed(poly)], .04, .04)
            M = at(frame_from(V((s * -.3, 1, 0)).normalized(), FWD), V((s * (sx * 1.45), cy + sy * .35, sz * .35))) @ TRS((0, 0, 0), (0, 0, 0), 1.7)
            m.add(pv, pf, acc(.15), 'body', glow=True, M=M)
    if 'runes' in ex:   # a ring of glowing rune tiles circling the waist
        R_ = max(sx, sz) * 1.5; yy = cy - .2 * sy
        ring = [V((math.cos(a) * R_, yy + .1 * math.sin(a), math.sin(a) * R_)) for a in [2 * math.pi * i / 28 for i in range(28)]]
        rv, rf = sweep(ring, .022, n=5, samples=56, closed=True); m.add(rv, rf, X(), 'root', glow=True)
        tv, tf = cube_sphere(3, 4.0)
        for i in range(6):
            a = 2 * math.pi * i / 6 + .3
            c_ = V((math.cos(a) * R_, yy + .1 * math.sin(a), math.sin(a) * R_))
            m.add(tv, tf, X(.25), 'root', glow=True, M=at(frame_from(UP, V((math.cos(a), 0, math.sin(a)))), c_) @ TRS(s=(.1, .13, .025)))

    if mythic and look.get('nimbus', True):   # every mythical: a glowing ring of light behind its head, with rays (a strong silhouette on the map)
        nc = V((0, cy + sy * .42, -sz * .95)); NR = max(sx, sy) * 1.3
        rv, rf = sweep([nc + V((math.cos(a) * NR, math.sin(a) * NR, 0)) for a in [2 * math.pi * i / 36 for i in range(36)]], .045, n=6, samples=72, closed=True)
        m.add(rv, rf, X(), 'body', glow=True)
        rv, rf = sweep([nc + V((math.cos(a) * NR * .86, math.sin(a) * NR * .86, -.01)) for a in [2 * math.pi * i / 36 for i in range(36)]], .018, n=5, samples=72, closed=True)
        m.add(rv, rf, X(.4), 'body', glow=True)
        for i in range(12):
            a = math.pi / 2 + 2 * math.pi * i / 12
            Lr = .3 if i % 2 == 0 else .17
            pv, pf = pillow([(-.05, 0), (.05, 0), (0, Lr)], .025, .03)
            m.add(pv, pf, X(.2 * (i % 2)), 'body', glow=True, M=at(frame_from(V((math.cos(a), math.sin(a), 0)), FWD), nc + V((math.cos(a) * (NR + .04), math.sin(a) * (NR + .04), 0))))
    if mythic and pattern != 'bandages':   # and a glowing sigil on its chest
        st4 = poly_shape([(0, 1), (.22, .22), (1, 0), (.22, -.22), (0, -1), (-.22, -.22), (-1, 0), (-.22, .22)])
        decal(m, surf, V((0, -.42, 1)) if box else V((0, -.55, 1)), .14, .17, X(.15), 'body', offset=.014, rings=3, segs=24, shape=st4, glow=True)

    m.extras = {'kind': 'uni', 'id': sp['id'], 'height': top + .4, 'radius': max(sx, sz) * 1.1}
    size = float(look.get('size') or 1)
    if mythic:   # every mythical is made the same height (MYTHIC_H); the game makes it bigger per view
        maxy = max((v.y for kind in ('solid', 'glow') for v in m.acc[kind][0]), default=1)
        size = MYTHIC_H / max(maxy, 1e-3)
    if stage and not mythic:   # evolved forms are a bit bigger overall, but never taller than MAX_EVOLVED_H (so the battle camera still frames them)
        maxy = max((v.y for kind in ('solid', 'glow') for v in m.acc[kind][0]), default=1)
        size = min(size, MAX_EVOLVED_H / max(maxy, 1e-3))
    if abs(size - 1) > 1e-6:
        for kind in ('solid', 'glow'):
            vs = m.acc[kind][0]
            for i in range(len(vs)): vs[i] = vs[i] * size
        m.bones = {k: (V(h) * size, par) for k, (h, par) in m.bones.items()}
        m.extras['height'] *= size; m.extras['radius'] *= size
    return m

# ======================================================================
# PLAYER (chibi explorer) and CHESTS
# ======================================================================
def build_player():
    pal = Palette({'faction': '#3d8ef0'})
    m = Model(pal)
    F = lambda sh=0.0: pal('faction', sh)
    skin = pal('#ffd9bd'); hair = pal('#5a3a2a'); pants = pal('#3a3a52'); shoe = pal('#5a4032')
    m.bone('root', (0, 0, 0)); m.bone('move', (0, 0, 0), 'root'); m.bone('hips', (0, .72, 0), 'move')
    m.bone('spine', (0, .8, 0), 'hips'); m.bone('head', (0, 1.55, 0), 'spine')
    # torso: soft jacket
    tv, tf = cube_sphere(6)
    m.add(tv, tf, lambda i, v: F() if v.y > -.55 else pants, 'spine', M=TRS((0, 1.12, 0), s=(.42, .48, .34)))
    # jacket zip + pockets
    zv, zf = sweep([V((0, 1.5, .33)), V((0, 1.15, .36)), V((0, .82, .3))], .02, n=5, samples=6); m.add(zv, zf, F(-.35), 'spine')
    # scarf
    sv, sf = sweep([V((math.cos(a) * .3, 1.55, math.sin(a) * .26)) for a in [2 * math.pi * i / 12 for i in range(12)]], .08, n=8, samples=24, closed=True, flat=.7)
    m.add(sv, sf, pal('#ffd84a'), 'spine')
    # head
    hv, hf = cube_sphere(9)
    head_pts = xform(hv, TRS((0, 2.0, 0), s=(.64, .6, .6)))
    m.add(head_pts, hf, skin, 'head')
    hs = Surface(head_pts, hf, (0, 2.0, 0))
    # hair: covers the back and sides under the cap, with a tufty fringe in front
    back = poly_shape([(-1, -.35), (-.85, -.75), (-.45, -.95), (0, -1), (.45, -.95), (.85, -.75), (1, -.35), (1, 1), (-1, 1)])
    decal(m, hs, V((0, .45, -1)), 1.05, 1.0, hair, 'head', offset=.03, bulge=.02, rings=6, segs=30, shape=back, skirt=True)
    for i, (x, ln, rot) in enumerate([(-.36, .17, .35), (-.13, .2, .12), (.1, .19, -.1), (.34, .16, -.3)]):
        p, n = hs.hit(V((x, .52, 1)))
        tv2, tf2 = loft(lambda t, ln=ln: (0, -t * ln, 0, .11 * (1 - t) ** .8 + .01, .045 * (1 - t) ** .8 + .01), 8, 5)
        m.add(tv2, tf2, hair, 'head', M=at(frame_from(UP, n), p + n * .01) @ TRS(r=(0, 0, rot)))
    for s in (1, -1):
        p, n = hs.hit(V((s, .15, -.1)))
        tv2, tf2 = loft(lambda t: (0, -t * .28, 0, .13 * (1 - t) ** .8 + .01, .05 * (1 - t) ** .8 + .01), 8, 5)
        m.add(tv2, tf2, hair, 'head', M=at(frame_from(UP, n), p + n * .01))
    # explorer cap
    cv, cf = cube_sphere(7)
    m.add(cv, cf, F(), 'head', M=TRS((0, 2.36, -.04), (-.12, 0, 0), (.64, .34, .62)))
    cv4, cf4 = cube_sphere(4)
    m.add(cv4, cf4, F(-.3), 'head', M=TRS((0, 2.34, .5), (-.18, 0, 0), (.44, .045, .32)))
    rv, rf = sweep([V((math.cos(a) * .63, 2.18, math.sin(a) * .61 - .04)) for a in [2 * math.pi * i / 16 for i in range(16)]], .05, n=6, samples=32, closed=True, flat=1.4)
    m.add(rv, rf, F(-.3), 'head')
    m.add(cv4, cf4, pal('#ffd84a'), 'head', M=TRS((0, 2.44, .52), (-.75, 0, 0), (.12, .12, .03)))
    # face
    for s in (1, -1):
        nm = 'eye.L' if s > 0 else 'eye.R'
        p, n = hs.hit(V((s * .25, -.06, 1)))
        m.bone(nm, p, 'head')
        decal(m, hs, None, .105, .145, pal(INK), nm, offset=.008, bulge=.015, rings=4, segs=18, centre_pt=(p, n),
              slot_fn=lambda u, v: pal('#5a4a7a') if v < -.35 else pal(INK))
        decal(m, hs, None, .035, .045, pal('#ffffff'), nm, offset=.026, rings=1, segs=10, centre_pt=hs.hit((p + V((.03, .045, 0))) - hs.c))
        decal(m, hs, V((s * .34, -.14, 1)), .07, .04, pal('#ff9aa8'), 'head', offset=.006, rings=2, segs=12)
    p, n = hs.hit(V((0, -.22, 1)))
    sm = surface_curve(hs, [(math.cos(a) * .06, -math.sin(a) * .03) for a in [math.pi * i / 8 for i in range(9)]], p, n, .01)
    mv, mf = sweep(sm, .016, n=5, samples=10); m.add(mv, mf, pal('#7a3a3a'), 'head')
    for s in (1, -1):  # ears
        ev, ef = cube_sphere(4); m.add(ev, ef, skin, 'head', M=TRS((s * .58, 2.0, 0), s=(.08, .12, .1)))
    # backpack
    bv, bf = cube_sphere(4, 3.2)
    m.add(bv, bf, pal('#c98a4a'), 'spine', M=TRS((0, 1.25, -.42), s=(.32, .36, .18)))
    m.add(bv, bf, pal('#c98a4a', -.2), 'spine', M=TRS((0, 1.48, -.42), s=(.33, .1, .2)))
    m.add(bv, bf, pal('#c98a4a', .15), 'spine', M=TRS((0, 1.12, -.6), s=(.2, .14, .06)))
    for s in (1, -1):
        st, sf2 = sweep([V((s * .2, 1.52, -.3)), V((s * .25, 1.56, 0)), V((s * .27, 1.45, .25)), V((s * .3, 1.2, .3))], .04, n=6, samples=8)
        m.add(st, sf2, pal('#8a5a2a'), 'spine')
    # legs + arms
    for s in (1, -1):
        nm = 'leg.L' if s > 0 else 'leg.R'
        m.bone(nm, (s * .18, .78, 0), 'hips')
        lv, lf = sweep([V((s * .18, .78, 0)), V((s * .19, .45, 0)), V((s * .19, .2, 0))], .13, n=8, samples=5)
        m.add(lv, lf, pants, nm)
        sv2, sf3 = cube_sphere(4); m.add(sv2, sf3, shoe, nm, M=TRS((s * .19, .115, .06), s=(.15, .11, .22)))
        nm = 'arm.L' if s > 0 else 'arm.R'
        m.bone(nm, (s * .45, 1.45, 0), 'spine')
        av, af = sweep([V((s * .42, 1.45, 0)), V((s * .55, 1.2, .02)), V((s * .6, .98, .04))], .11, n=8, samples=5)
        m.add(av, af, F(), nm)
        hv2, hf2 = cube_sphere(4); m.add(hv2, hf2, skin, nm, M=TRS((s * .61, .9, .05), s=.11))
    m.extras = {'kind': 'player', 'height': 2.65}
    return m

def build_chest(land, L):
    ch = L['chest']
    pal = Palette({'body': ch['body'], 'trim': ch['trim'], 'glow': ch['glow']})
    m = Model(pal)
    body, trim = pal('body'), pal('trim')
    square = land == 'pixel'
    m.bone('root', (0, 0, 0)); m.bone('move', (0, 0, 0), 'root'); m.bone('base', (0, .05, 0), 'move')
    m.bone('lid', (0, .82, -.56), 'base')
    pw = 8.0 if square else 5.0
    bv, bf = cube_sphere(6, pw)
    m.add(bv, bf, body, 'base', M=TRS((0, .45, 0), s=(.8, .38, .55)))
    m.add(bv, bf, pal('body', -.25), 'base', M=TRS((0, .1, 0), s=(.85, .08, .6)))
    m.add(bv, bf, trim, 'base', M=TRS((0, .8, 0), s=(.83, .045, .58)))
    for s in (1, -1):
        m.add(bv, bf, trim, 'base', M=TRS((s * .52, .45, 0), s=(.07, .39, .58)))
        for z in (1, -1):   # little corner feet
            fv, ff = cube_sphere(3); m.add(fv, ff, trim, 'base', M=TRS((s * .7, .07, z * .45), s=(.1, .07, .1)))
    if square:
        m.add(bv, bf, pal('body', .12), 'lid', M=TRS((0, 1.02, 0), s=(.82, .2, .57)))
        for s in (1, -1): m.add(bv, bf, trim, 'lid', M=TRS((s * .52, 1.02, 0), s=(.07, .21, .59)))
        m.add(bv, bf, pal('#ffd84a'), 'lid', M=TRS((0, 1.06, .58), s=(.16, .1, .03)))
    else:
        verts, faces = [], []
        nseg, nlen = 12, 6
        for i in range(nlen + 1):
            u = i / nlen; x = (u - .5) * 1.6
            bul = 1 - .08 * (2 * abs(u - .5)) ** 4
            for j in range(nseg + 1):
                a = math.pi * j / nseg
                verts.append(V((x, .82 + math.sin(a) * .42 * bul, math.cos(a) * .56 * bul)))
        for i in range(nlen):
            for j in range(nseg):
                a_ = i * (nseg + 1) + j; faces.append((a_, a_ + nseg + 1, a_ + nseg + 2, a_ + 1))
        for end in (0, nlen):
            c = len(verts); verts.append(V(((end / nlen - .5) * 1.6, .86, 0)))
            for j in range(nseg):
                a_ = end * (nseg + 1) + j
                faces.append((c, a_ + 1, a_) if end == 0 else (c, a_, a_ + 1))
        verts, faces = fix_winding(verts, faces)
        m.add(verts, faces, pal('body', .12), 'lid')
        for s in (1, -1):
            rv, rf = sweep([V((s * .52, .82 + math.sin(math.pi * k / 12) * .45, math.cos(math.pi * k / 12) * .59)) for k in range(13)], .06, n=6, samples=18, flat=1.3)
            m.add(rv, rf, trim, 'lid')
        rv, rf = sweep([V((-.8, .83, .58)), V((0, .83, .6)), V((.8, .83, .58))], .04, n=6, samples=3)
        m.add(rv, rf, trim, 'lid')
    # lock plate + land emblem
    m.add(bv, bf, trim, 'base', M=TRS((0, .66, .56), s=(.15, .16, .04)))
    gv, gf = cube_sphere(4)
    em = {'gloom': ('glow', (.1, .07, .03)), 'dragon': ('#ff8a2a', (.07, .09, .03)), 'arcane': ('#ffe14a', (.08, .08, .03)), 'pixel': ('#ffffff', (.08, .08, .03)), 'hub': ('glow', (.08, .08, .03))}.get(land, ('trim', (.08, .08, .03)))
    m.add(gv, gf, pal(em[0]) if em[0].startswith('#') else pal(em[0], .1), 'base', M=TRS((0, .66, .6), s=em[1]))
    m.extras = {'kind': 'chest', 'land': land, 'height': 1.3}
    return m

# ======================================================================
# ANIMATION (keyed procedurally on the armature)
# ======================================================================
def anim_uni(m):
    has = lambda b: b in m.bones
    tw = 2 * math.pi
    clips = {}
    def idle(f, n):
        t = f / n; s = math.sin(tw * t); c = math.cos(tw * t)
        k = {'body': dict(s=(1 + .025 * s, 1 - .03 * s, 1 + .025 * s))}
        for side, sg in (('L', 1), ('R', -1)):
            if has('ear.' + side): k['ear.' + side] = dict(r=(0, 0, sg * (.06 * math.sin(tw * t + .6))))
            if has('arm.' + side): k['arm.' + side] = dict(r=(.1 * s, 0, sg * .08 * c))
            if has('wing.' + side): k['wing.' + side] = dict(r=(0, sg * .25 * (.5 + .5 * math.sin(tw * t * 2)), 0))
        if has('tail'): k['tail'] = dict(r=(0, .3 * math.sin(tw * t), 0))
        if has('top'): k['top'] = dict(r=(0, 0, .03 * math.sin(tw * t + 1)))
        blink = 1.0
        if .72 < t < .8: blink = max(.08, abs((t - .76) / .04))
        for e in ('eye.L', 'eye.R'):
            if has(e): k[e] = dict(s=(1, blink, 1))
        return k
    def walk(f, n):
        t = f / n; ph = tw * t * 2   # two hops per cycle
        h = abs(math.sin(ph / 2 * 1))  # 0..1..0 per hop
        hop = math.sin(math.pi * ((t * 2) % 1))
        sq = 1 - .12 * (1 - hop) ** 4
        k = {'move': dict(l=(0, .22 * hop, 0)), 'body': dict(r=(.12, 0, .06 * math.sin(tw * t)), s=(1 + (1 - sq) * .8, sq + .06 * hop, 1 + (1 - sq) * .8))}
        for side, sg in (('L', 1), ('R', -1)):
            if has('foot.' + side): k['foot.' + side] = dict(l=(0, .08 * max(0, math.sin(tw * t + (0 if sg > 0 else math.pi))), .1 * math.sin(tw * t + (0 if sg > 0 else math.pi))))
            if has('arm.' + side): k['arm.' + side] = dict(r=(.5 * math.sin(tw * t + (math.pi if sg > 0 else 0)), 0, sg * .25))
            if has('ear.' + side): k['ear.' + side] = dict(r=(-.2 * hop, 0, sg * .12 * (1 - hop)))
            if has('wing.' + side): k['wing.' + side] = dict(r=(0, sg * .6 * math.sin(tw * t * 2), 0))
        if has('tail'): k['tail'] = dict(r=(0, .5 * math.sin(tw * t), 0))
        if has('top'): k['top'] = dict(r=(-.06 * hop, 0, 0))
        return k
    def attack(f, n):
        t = f / n
        if t < .35: a = smooth01(t / .35); z, sq, lean = -.18 * a, 1 - .16 * a, -.2 * a
        elif t < .55: a = smooth01((t - .35) / .2); z, sq, lean = lerp(-.18, .75, a), lerp(.84, 1.12, a), lerp(-.2, .35, a)
        elif t < .7: z, sq, lean = .75, 1.12 - .1 * (t - .55) / .15, .35
        else: a = smooth01((t - .7) / .3); z, sq, lean = lerp(.75, 0, a), lerp(1.02, 1, a), lerp(.35, 0, a)
        k = {'move': dict(l=(0, max(0, (sq - 1)) * .8, z)), 'body': dict(r=(lean, 0, 0), s=(1 / math.sqrt(sq), sq, 1 / math.sqrt(sq)))}
        for side, sg in (('L', 1), ('R', -1)):
            if has('ear.' + side): k['ear.' + side] = dict(r=(-.5 * smooth01(min(1, t / .35)) * (1 - smooth01(max(0, (t - .7) / .3))), 0, 0))
            if has('arm.' + side): k['arm.' + side] = dict(r=(-1.2 * (lean / .35 if lean > 0 else 0), 0, sg * .3))
            if has('wing.' + side): k['wing.' + side] = dict(r=(0, sg * .8 * max(0, lean / .35), 0))
        if has('tail'): k['tail'] = dict(r=(.4 * max(0, lean / .35), 0, 0))
        return k
    def hit(f, n):
        t = f / n; a = math.sin(math.pi * min(1, t / .6)) if t < .6 else 0
        k = {'move': dict(l=(math.sin(t * 40) * .04 * (1 - t), 0, -.25 * a)), 'body': dict(r=(-.3 * a, 0, .15 * a * math.sin(t * 20)), s=(1 + .12 * a, 1 - .14 * a, 1 + .12 * a))}
        for e in ('eye.L', 'eye.R'):
            if has(e): k[e] = dict(s=(1, 1 - .85 * a, 1))
        for side, sg in (('L', 1), ('R', -1)):
            if has('ear.' + side): k['ear.' + side] = dict(r=(.3 * a, 0, sg * .4 * a))
        return k
    def happy(f, n):
        t = f / n; j = math.sin(math.pi * ((t * 2) % 1))
        k = {'move': dict(l=(0, .45 * j, 0)), 'body': dict(r=(0, .3 * math.sin(tw * t), 0), s=(1 - .06 * j, 1 + .1 * j, 1 - .06 * j))}
        for side, sg in (('L', 1), ('R', -1)):
            if has('arm.' + side): k['arm.' + side] = dict(r=(0, 0, sg * (1.0 + .4 * j)))
            if has('ear.' + side): k['ear.' + side] = dict(r=(0, 0, sg * .25 * j))
            if has('wing.' + side): k['wing.' + side] = dict(r=(0, sg * .8 * math.sin(tw * t * 4), 0))
        if has('tail'): k['tail'] = dict(r=(0, .7 * math.sin(tw * t * 4), 0))
        for e in ('eye.L', 'eye.R'):
            if has(e): k[e] = dict(s=(1.08, .35 + .65 * (1 - j), 1))
        return k
    return {'Idle': (60, idle, 4), 'Walk': (24, walk, 2), 'Attack': (24, attack, 2), 'Hit': (15, hit, 1), 'Happy': (30, happy, 2)}

def anim_player(m):
    tw = 2 * math.pi
    def idle(f, n):
        t = f / n; s = math.sin(tw * t)
        k = {'spine': dict(s=(1 + .015 * s, 1 + .02 * s, 1 + .015 * s)), 'head': dict(r=(.03 * s, .15 * math.sin(tw * t + 1), .03 * math.sin(tw * t))),
             'arm.L': dict(r=(0, 0, .06 + .03 * s)), 'arm.R': dict(r=(0, 0, -.06 - .03 * s))}
        blink = max(.08, abs((t - .5) / .03)) if .47 < t < .53 else 1
        k['eye.L'] = dict(s=(1, min(1, blink), 1)); k['eye.R'] = dict(s=(1, min(1, blink), 1))
        return k
    def walk(f, n):
        t = f / n; w = math.sin(tw * t)
        return {'move': dict(l=(0, .07 * abs(math.cos(tw * t)), 0)), 'hips': dict(r=(0, .12 * w, 0)), 'spine': dict(r=(.08, -.18 * w, 0)),
                'head': dict(r=(0, .06 * w, 0)),
                'leg.L': dict(r=(.65 * w, 0, 0)), 'leg.R': dict(r=(-.65 * w, 0, 0)),
                'arm.L': dict(r=(-.7 * w, 0, .1)), 'arm.R': dict(r=(.7 * w, 0, -.1))}
    def throw(f, n):
        t = f / n
        if t < .4: th = lerp(0, 2.5, smooth01(t / .4)); tw_ = .35 * smooth01(t / .4)
        elif t < .58: th = lerp(2.5, -1.3, smooth01((t - .4) / .18)); tw_ = lerp(.35, -.3, smooth01((t - .4) / .18))
        else: th = lerp(-1.3, 0, smooth01((t - .58) / .42)); tw_ = lerp(-.3, 0, smooth01((t - .58) / .42))
        return {'arm.R': dict(r=(th, 0, -.15)), 'spine': dict(r=(0, tw_, 0)), 'arm.L': dict(r=(-.3 * smooth01(min(1, t / .4)), 0, .2))}
    return {'Idle': (60, idle, 4), 'Walk': (24, walk, 2), 'Throw': (24, throw, 2)}

def anim_chest(m):
    def idle(f, n):
        t = f / n
        return {'base': dict(s=(1 + .02 * math.sin(2 * math.pi * t), 1 - .02 * math.sin(2 * math.pi * t), 1 + .02 * math.sin(2 * math.pi * t))), 'lid': dict(r=(-.06 * max(0, math.sin(2 * math.pi * t * 2)) ** 8, 0, 0))}
    def open_(f, n):
        t = f / n
        if t < .25: a = smooth01(t / .25); sq = 1 - .1 * a; lid = .1 * a
        elif t < .55: a = smooth01((t - .25) / .3); sq = lerp(.9, 1.08, a); lid = lerp(.1, -1.95, a)
        else: a = smooth01((t - .55) / .45); sq = lerp(1.08, 1, a); lid = -1.95 + .1 * math.sin(a * math.pi * 2) * (1 - a)
        return {'base': dict(s=(1 / math.sqrt(sq), sq, 1 / math.sqrt(sq))), 'move': dict(l=(0, max(0, sq - 1) * 1.2, 0)), 'lid': dict(r=(lid, 0, 0))}
    return {'Idle': (60, idle, 4), 'Open': (30, open_, 2)}

# ======================================================================
# Blender scene building + export
# ======================================================================
C_MAT = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # three.js space -> Blender space

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    try: bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    except Exception: pass

def make_objects(m, name):
    sc = bpy.context.scene
    arm = bpy.data.armatures.new(name + '_rig'); ao = bpy.data.objects.new(name + '_rig', arm); sc.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    order = list(m.bones.keys())
    for bn in order:
        head, parent = m.bones[bn]
        eb = arm.edit_bones.new(bn); eb.head = C_MAT @ V(head); eb.tail = C_MAT @ (V(head) + V((0, .15, 0))); eb.roll = 0
        eb.use_deform = True
    for bn in order:
        parent = m.bones[bn][1]
        if parent: arm.edit_bones[bn].parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    meshes = []
    for kind in ('solid', 'glow'):
        vs, fs, sl, bnl, sm = m.acc[kind]
        if not vs: continue
        me = bpy.data.meshes.new(name + ('' if kind == 'solid' else '_glow'))
        fs = face_outward(vs, fs)
        me.from_pydata([tuple(C_MAT @ v) for v in vs], [], fs)
        me.validate(clean_customdata=False)
        for i, p in enumerate(me.polygons): p.use_smooth = sm[i] if i < len(sm) else True
        n = len(me.vertices)
        at_ = me.attributes.new('_slot', 'FLOAT', 'POINT')
        at_.data.foreach_set('value', [float(s) for s in sl[:n]])
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        cols = []
        for s in sl[:n]: r, g, b = m.pal.lin(s); cols += [r, g, b, 1.0]
        ca.data.foreach_set('color', cols)
        me.color_attributes.active_color = ca
        ob = bpy.data.objects.new(me.name, me); sc.collection.objects.link(ob)
        ob.parent = ao
        groups = {}
        for i, b in enumerate(bnl[:n]): groups.setdefault(b, []).append(i)
        for b, idx in groups.items():
            vg = ob.vertex_groups.new(name=b); vg.add(idx, 1.0, 'REPLACE')
        mod = ob.modifiers.new('rig', 'ARMATURE'); mod.object = ao
        mat = bpy.data.materials.new(name + '_' + kind)
        mat.use_nodes = True
        nt = mat.node_tree; bsdf = nt.nodes.get('Principled BSDF')
        vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
        if kind == 'glow':
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.0
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = .8
        me.materials.append(mat)
        ob['unis_slots'] = json.dumps(m.pal.slots)
        ob['unis_glow'] = kind == 'glow'
        meshes.append(ob)
    return ao, meshes

def key_anims(ao, clips):
    ao.animation_data_create()
    names = []
    for name, (nframes, fn, step) in clips.items():
        act = bpy.data.actions.new(name); act.use_fake_user = True
        ao.animation_data.action = act
        frames = list(range(0, nframes + 1, step))
        if frames[-1] != nframes: frames.append(nframes)
        touched = set()
        for f in frames:
            k = fn(f % nframes if name not in ('Open', 'Hit', 'Attack', 'Throw') else f, nframes)
            for pb in ao.pose.bones:
                pb.rotation_mode = 'QUATERNION'
                d = k.get(pb.name)
                if d is None and pb.name not in touched: continue
                d = d or {}
                touched.add(pb.name)
                pb.location = d.get('l', (0, 0, 0))
                pb.rotation_quaternion = Euler(d.get('r', (0, 0, 0)), 'XYZ').to_quaternion()
                pb.scale = d.get('s', (1, 1, 1))
                pb.keyframe_insert('location', frame=f + 1); pb.keyframe_insert('rotation_quaternion', frame=f + 1); pb.keyframe_insert('scale', frame=f + 1)
        names.append(name)
        for fc in action_fcurves(act):
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    ao.animation_data.action = None
    for pb in ao.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
    return names

def action_fcurves(act):
    if hasattr(act, 'fcurves') and len(getattr(act, 'fcurves', [])): return list(act.fcurves)
    out = []
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for cb in getattr(strip, 'channelbags', []): out.extend(cb.fcurves)
    return out

def export_glb(path, extras):
    sc = bpy.context.scene
    for k, v in extras.items(): sc[k] = v
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_attributes=True, export_extras=True,
                              export_animation_mode='ACTIONS', export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_force_sampling=False, export_optimize_animation_size=True, export_materials='EXPORT',
                              export_texcoords=False, export_tangents=False, export_yup=True, export_skins=True,
                              export_def_bones=False, export_leaf_bone=False, export_lights=False, export_cameras=False)

# ---------------------------------------------------------------------- previews
def setup_preview(meshes, kind, out_png, frame=None, action=None, ao=None, cam_dist=None, angles=None):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    try: sc.eevee.taa_render_samples = 8
    except Exception: pass
    sc.render.resolution_x = sc.render.resolution_y = 480
    sc.render.film_transparent = False
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.78, 0.86, 0.95, 1); world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    sc.view_settings.view_transform = 'Standard'
    # toon material like MeshToonMaterial with the game's 4-step gradient
    def toon(glow=False):
        mat = bpy.data.materials.new('toon_glow' if glow else 'toon'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
        em = nt.nodes.new('ShaderNodeEmission')
        if glow:
            nt.links.new(vc.outputs['Color'], em.inputs['Color'])
        else:
            dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); dif.inputs['Color'].default_value = (1, 1, 1, 1)
            s2r = nt.nodes.new('ShaderNodeShaderToRGB'); nt.links.new(dif.outputs[0], s2r.inputs[0])
            bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(s2r.outputs['Color'], bw.inputs[0])
            ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
            els = ramp.color_ramp.elements
            vals = [(0.0, .45), (.12, .72), (.32, .92), (.55, 1.0)]
            els[0].position, els[0].color = vals[0][0], (vals[0][1],) * 3 + (1,)
            els[1].position, els[1].color = vals[1][0], (vals[1][1],) * 3 + (1,)
            for pos, v in vals[2:]:
                e = els.new(pos); e.color = (v, v, v, 1)
            nt.links.new(bw.outputs[0], ramp.inputs[0])
            mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
            nt.links.new(vc.outputs['Color'], mul.inputs[6]); nt.links.new(ramp.outputs['Color'], mul.inputs[7])
            nt.links.new(mul.outputs[2], em.inputs['Color'])
        nt.links.new(em.outputs[0], out.inputs[0])
        return mat
    def sheer_of(mat, alpha=.62):   # see-through cloth (a veil), like the game's 62% opacity
        nt = mat.node_tree; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]; em = out.inputs[0].links[0].from_node
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
        for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try: setattr(mat, attr, val)
            except Exception: pass
        return mat
    ink = bpy.data.materials.new('ink'); ink.use_nodes = True; ink.use_backface_culling = True
    ink.node_tree.nodes.clear(); o = ink.node_tree.nodes.new('ShaderNodeOutputMaterial'); e = ink.node_tree.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (0.012, 0.01, 0.018, 1)
    ink.node_tree.links.new(e.outputs[0], o.inputs[0])
    for ob in meshes:
        glow = bool(ob.get('unis_glow')); sheer = bool(ob.get('unis_sheer'))
        ob.data.materials.clear(); ob.data.materials.append(sheer_of(toon()) if sheer else toon(glow))
        if not glow and not sheer:
            ob.data.materials.append(ink)
            sol = ob.modifiers.new('outline', 'SOLIDIFY'); sol.thickness = 0.035; sol.offset = 1.0; sol.use_flip_normals = True; sol.material_offset = 1; sol.use_rim = False
    light = bpy.data.lights.new('sun', 'SUN'); light.energy = 3.0; lo = bpy.data.objects.new('sun', light); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(50), math.radians(10), math.radians(35))
    # ground disc
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1.8, fill_type='NGON', location=(0, 0, 0))
    g = bpy.context.active_object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes.clear()
    go = gm.node_tree.nodes.new('ShaderNodeOutputMaterial'); ge = gm.node_tree.nodes.new('ShaderNodeEmission'); ge.inputs['Color'].default_value = (0.42, 0.62, 0.36, 1)
    gm.node_tree.links.new(ge.outputs[0], go.inputs[0]); g.data.materials.append(gm)
    cam = bpy.data.cameras.new('cam'); cam.lens = 50; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    return co

def render_views(co, ao, out_png, views, height):
    sc = bpy.context.scene
    tiles = []
    for i, (yaw, action, fr) in enumerate(views):
        if action and ao:
            ao.animation_data.action = bpy.data.actions[action]; sc.frame_set(fr)
        elif ao:
            ao.animation_data.action = None
            for pb in ao.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
            sc.frame_set(1)
        d = height * 2.35 + 1.5
        tgt = V((0, 0, height * .48))
        pos = V((math.sin(yaw) * d * -1, -math.cos(yaw) * d, height * .48 + d * .28))
        co.location = pos
        co.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
        p = out_png.replace('.png', '_%d.png' % i)
        sc.render.filepath = p; bpy.ops.render.render(write_still=True); tiles.append(p)
    # stitch side by side
    imgs = [bpy.data.images.load(p) for p in tiles]
    w, h = imgs[0].size; W = w * len(imgs)
    out = bpy.data.images.new('sheet', W, h)
    import array
    px = [0.0] * (W * h * 4)
    for k, im in enumerate(imgs):
        src = list(im.pixels)
        for y in range(h):
            row = src[y * w * 4:(y + 1) * w * 4]
            px[(y * W + k * w) * 4:(y * W + k * w + w) * 4] = row
    out.pixels = px
    out.filepath_raw = out_png; out.file_format = 'PNG'; out.save()
    for p in tiles:
        try: os.remove(p)
        except OSError: pass

# ======================================================================
# main
# ======================================================================
def load_data():
    js = subprocess.check_output(['node', os.path.join(HERE, 'dump_data.mjs')], cwd=ROOT)
    return json.loads(js)

PREVIEW_H = 0
PREVIEW_VIEWS = [(-.6, None, 0), (2.5, None, 0), (0, None, 0), (-1.5708, None, 0)]

def build_one(kind, key, m, clips_fn, out_path, preview_dir=None, views=None):
    reset_scene()
    ao, meshes = make_objects(m, key)
    clips = key_anims(ao, clips_fn(m))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    export_glb(out_path, {'unis': json.dumps(m.extras)})
    info = {'file': os.path.relpath(out_path, ROOT).replace(os.sep, '/'), 'anims': clips, 'tris': m.tris(), 'kb': round(os.path.getsize(out_path) / 1024)}
    if preview_dir:
        os.makedirs(preview_dir, exist_ok=True)
        co = setup_preview(meshes, kind, None)
        h = PREVIEW_H or m.extras.get('height', 1.6)
        render_views(co, ao, os.path.join(preview_dir, key + '.png'), views or PREVIEW_VIEWS, h)
    return info

def read_manifest():
    entries = {}
    if os.path.exists(MANIFEST):
        try:
            import re
            for line in open(MANIFEST):
                mm = re.match(r'\s*("[^"]+"): (\{.*\}),\s*$', line)
                if mm:
                    k = json.loads(mm.group(1)); body = re.sub(r'(\w+):', r'"\1":', mm.group(2)); entries[k] = json.loads(body)
        except Exception as e: print('manifest parse failed', e)
    return entries

def write_manifest(entries):
    lines = ['/* GENERATED by tools/unis/make_unis.py (Unis) and tools/blender/make_models.py (chests): do not edit by hand.',
             '   species id / player / chest_<land>  ->  .glb file + animation clip names.',
             '   Re-run the generator after changing a Uni in js/data.js. */',
             'export const MODEL_MANIFEST = {']
    for k in sorted(entries):
        e = entries[k]
        lines.append('  %s: { file: %s, anims: %s, tris: %d, kb: %d%s },' % (json.dumps(k), json.dumps(e['file']), json.dumps(e['anims']), e['tris'], e['kb'], ''.join(', %s: %s' % (x, e[x]) for x in ('r', 'w', 'fit') if x in e)))
    lines.append('};')
    with open(MANIFEST, 'w') as f: f.write('\n'.join(lines) + '\n')

def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='', help='comma separated ids (species ids, player, chest_<land>)')
    ap.add_argument('--starters', action='store_true', help='15 starters + player + chests only')
    ap.add_argument('--previews', default='', help='folder for preview PNGs (slow: EEVEE renders)')
    ap.add_argument('--views', type=int, default=4, help='preview views per model (1-4)')
    ap.add_argument('--entries-out', default='', help='also write this run\'s manifest entries as JSON (for parallel runs; merge with --merge-entries)')
    ap.add_argument('--merge-entries', default='', help='comma separated JSON files from --entries-out: add them to the manifest and stop')
    ap.add_argument('--preview-height', type=float, default=0, help='frame every preview for this model height (to compare sizes)')
    ap.add_argument('--no-manifest', action='store_true')
    ap.add_argument('--lines', default='', help='comma separated base ids: those Unis and all their evolved forms')
    ap.add_argument('--evolved', action='store_true', help='only evolved forms (EVOLUTIONS in data.js)')
    ap.add_argument('--base', action='store_true', help='only base Unis (+ player + chests), no evolved forms')
    ap.add_argument('--squash', action='store_true', help='also compress base Unis/chests (evolved forms are always compressed when squash_glb.mjs can run)')
    a = ap.parse_args(argv)
    if a.merge_entries:
        entries = read_manifest()
        for f in a.merge_entries.split(','):
            with open(f) as fh: entries.update(json.load(fh))
        write_manifest(entries); print('[models] manifest: %d entries' % len(entries)); return
    global PREVIEW_H; PREVIEW_H = a.preview_height
    data = load_data()
    jobs = []
    only = set(x for x in a.only.split(',') if x)
    lines = set(x for x in a.lines.split(',') if x)
    if lines: only |= {sp['id'] for sp in data['unis'] if sp.get('line', sp['id']) in lines}
    for sp in data['unis']:
        if only and not {sp['id'], sp['id'][:-2]} & only: continue   # vamplet or vamplet_0
        if a.starters and not sp['starter']: continue
        if a.evolved and not sp.get('stage'): continue
        if a.base and sp.get('stage'): continue
        jobs.append(('uni', sp['id'], lambda sp=sp: build_uni(sp), anim_uni))
    if not only and not a.evolved or 'player' in only: jobs.append(('player', 'player', None, None))   # built by make_outfits.py (body + default outfit)
    for land, L in data['lands'].items():
        k = 'chest_' + land
        if (not only and not a.evolved) or k in only: jobs.append(('chest', k, lambda land=land, L=L: build_chest(land, L), anim_chest))
    stage_of = {sp['id']: sp.get('stage', 0) for sp in data['unis']}
    # keep previous manifest entries for models not rebuilt this run
    entries = read_manifest()
    t0 = time.time()
    for kind, key, mk, anims in jobs:
        t = time.time()
        if kind == 'player':
            import make_outfits
            entries[key] = info = make_outfits.write_base(make_outfits.load_data())
            print('[models] %-14s %5d tris %4d KB  %s  (%.1fs)  (via make_outfits.py)' % (key, info['tris'], info['kb'], ','.join(info['anims']), time.time() - t), flush=True)
            continue
        m = mk()
        path = os.path.join(OUT_DIR, 'classic', key[:-2] + '.glb') if kind == 'uni' else os.path.join(OUT_DIR, key + '.glb')
        info = build_one(kind, key, m, anims, path, a.previews or None, PREVIEW_VIEWS[:max(1, min(4, a.views))])
        if kind in ('uni', 'chest'): info['file'] += '?v=' + __import__('hashlib').md5(open(path, 'rb').read()).hexdigest()[:6]   # changes with the file, so phones never keep an old one
        entries[key] = info
        print('[models] %-14s %5d tris %4d KB  %s  (%.1fs)' % (key, info['tris'], info['kb'], ','.join(info['anims']), time.time() - t), flush=True)
    # compress: evolved forms always, the rest with --squash (needs: npm install --prefix tools/blender)
    sq = [os.path.join(ROOT, entries[k]['file'].split('?')[0]) for kind, k, _, _ in jobs if kind == 'uni' or (a.squash and kind != 'player')]
    if sq:
        try:
            out = subprocess.run(['node', os.path.join(HERE, 'squash_glb.mjs')] + sq, cwd=ROOT, capture_output=True, text=True)
            done = 0
            for line in out.stdout.splitlines():
                if not line.startswith('{'): continue
                r = json.loads(line); k = os.path.splitext(os.path.basename(r['file']))[0]; k += '_0' if 'classic' in r['file'].replace(os.sep, '/').split('/') else ''
                if 'after' in r and k in entries: entries[k]['kb'] = round(r['after'] / 1024); done += 1
                elif 'error' in r: print('[models] squash failed', k, r['error'])
            print('[models] compressed %d files%s' % (done, '' if out.returncode == 0 else ' (some failed: %s)' % out.stderr.strip()[-300:]))
        except Exception as e: print('[models] squash skipped (%s): run npm install --prefix tools/blender' % e)
    if a.entries_out:
        with open(a.entries_out, 'w') as fh: json.dump({k: entries[k] for _, k, _, _ in jobs if k in entries}, fh)
    if not a.no_manifest: write_manifest(entries)
    print('[models] done: %d models in %.0fs' % (len(jobs), time.time() - t0))

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    main(argv)
