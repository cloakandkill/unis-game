#!/usr/bin/env python3
"""
EPIC — park landmark generator (Blender as a Python module).

Builds one stylized, low-poly landmark per .glb in models/landmarks/ so each
land on the 3D map echoes its real counterpart: Frankenstein's manor on its
crag in Dark Universe, the Viking mead hall and harbour on Isle of Berk, the
Ministry and Paris / London streets in the Wizarding World, the castle
mountain, volcano fortress and jungle cliff in Super Nintendo World, and the
carousel, twin coaster, fountains, Chronos and the hotel in Celestial Park.

These are our OWN chunky evocations built from boxes, cylinders and tubes:
they are not replicas of the park's buildings, and there are no logos,
characters or franchise designs in them.

    python3 tools/blender/make_landmarks.py                     # every landmark
    python3 tools/blender/make_landmarks.py --only gloom_manor,berk_hall
    python3 tools/blender/make_landmarks.py --previews /tmp/wt-landmarks-previews
    python3 tools/blender/make_landmarks.py --overview /tmp/spots.json --previews DIR
        (spots.json from: node tools/blender/dump_landmarks.mjs > /tmp/spots.json)

Conventions (three.js space, the same as js/models.js):
  * y is up, the landmark's FRONT faces +z (js/landmarks.js turns it to
    face the hub or by the `rot` in data.js), its base sits at y = 0
  * 1 unit = 10 map units = 5 metres (players are ~2 units tall)
  * every part has one flat vertex colour; parts that light up (windows,
    fire, lava, stars) go in a second mesh "<id>_glow" (unlit in the game)
  * flat shaded, no textures, no materials the game needs: the game swaps
    in its toon material + ink outline (see js/landmarks.js)
Budget: keep each file < 400 KB and the whole set around 60k triangles.
"""
import sys, os, math, json, random, argparse
import bpy, bmesh
from mathutils import Matrix, Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT_DIR = os.path.join(ROOT, 'models', 'landmarks')

# ----------------------------------------------------------------- colours
def s2l(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def hex_lin(h):
    h = h.lstrip('#'); return tuple(s2l(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def mix(a, b, t):
    A = [int(a.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]; B = [int(b.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join('%02x' % round(A[i] + (B[i] - A[i]) * t) for i in range(3))
def shade(c, t): return mix(c, '#000000', -t) if t < 0 else mix(c, '#ffffff', t)

# ----------------------------------------------------------------- primitive geometry (local, y up)
# every generator returns (verts, faces) with faces wound counter-clockwise seen from outside
def g_box(w, h, d):
    x, y, z = w / 2, h / 2, d / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5), (3, 7, 6, 2), (0, 1, 5, 4)]
    return v, f

def g_frustum(wb, db, wt, dt, h, dx=0.0):
    """box whose top is wt x dt (base at y=0); dx shifts the top along x"""
    v = [(-wb / 2, 0, -db / 2), (wb / 2, 0, -db / 2), (wt / 2 + dx, h, -dt / 2), (-wt / 2 + dx, h, -dt / 2),
         (-wb / 2, 0, db / 2), (wb / 2, 0, db / 2), (wt / 2 + dx, h, dt / 2), (-wt / 2 + dx, h, dt / 2)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5), (3, 7, 6, 2), (0, 1, 5, 4)]
    return v, f

def g_cyl(rb, rt, h, n=8, a0=None):
    """cylinder / cone / frustum, base at y=0. a0 = angle of the first vertex"""
    a0 = (math.pi / n) if a0 is None else a0
    v, f = [], []
    ring = lambda r, y: [(math.cos(a0 + i * 2 * math.pi / n) * r, y, math.sin(a0 + i * 2 * math.pi / n) * r) for i in range(n)]
    v += ring(rb, 0)
    if rt > 1e-6:
        v += ring(rt, h)
        for i in range(n):
            j = (i + 1) % n; f.append((i, n + i, n + j, j))
        f.append(tuple(range(n)))                            # bottom (normal -y)
        f.append(tuple(n + i for i in range(n - 1, -1, -1)))  # top (normal +y)
    else:
        v.append((0, h, 0))
        for i in range(n):
            j = (i + 1) % n; f.append((i, n, j))
        f.append(tuple(range(n)))
    return v, f

def g_sphere(r, n=10, m=6, hemi=False):
    v, f = [(0, r, 0)], []
    rows = m if not hemi else m // 2
    for j in range(1, rows + (0 if hemi else 0)):
        th = math.pi * j / m
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((math.sin(th) * math.cos(a) * r, math.cos(th) * r, math.sin(th) * math.sin(a) * r))
    if hemi:
        th = math.pi / 2
        for i in range(n):
            a = 2 * math.pi * i / n; v.append((math.cos(a) * r, 0, math.sin(a) * r))
        rows_real = rows
    else:
        v.append((0, -r, 0)); rows_real = m - 1
    ring = lambda j: 1 + (j - 1) * n
    for i in range(n):                                       # top cap
        f.append((0, ring(1) + (i + 1) % n, ring(1) + i))
    last = rows_real if hemi else m - 1
    for j in range(1, last):
        for i in range(n):
            a, b = ring(j) + i, ring(j) + (i + 1) % n
            c, d = ring(j + 1) + (i + 1) % n, ring(j + 1) + i
            f.append((a, b, c, d))
    if hemi:
        f.append(tuple(ring(last) + i for i in range(n)))     # flat bottom
    else:
        s = len(v) - 1
        for i in range(n): f.append((s, ring(last) + i, ring(last) + (i + 1) % n))
    return v, f

def g_prism(w, d, h, overhang=0.0):
    """gable roof: base w (x) by d (z) at y=0, ridge along x at height h"""
    x, z = w / 2, d / 2 + overhang
    v = [(-x, 0, -z), (x, 0, -z), (x, 0, z), (-x, 0, z), (-x, h, 0), (x, h, 0)]
    f = [(0, 1, 2, 3), (3, 2, 5, 4), (1, 0, 4, 5), (0, 3, 4), (2, 1, 5)]
    return v, f

def g_torus(R, r, n=16, m=6, arc=2 * math.pi):
    v, f = [], []
    full = abs(arc - 2 * math.pi) < 1e-6
    N = n if full else n + 1
    for i in range(N):
        a = arc * i / n
        for j in range(m):
            b = 2 * math.pi * j / m
            rr = R + r * math.cos(b)
            v.append((math.cos(a) * rr, r * math.sin(b), math.sin(a) * rr))
    for i in range(n):
        i2 = (i + 1) % N if full else i + 1
        for j in range(m):
            j2 = (j + 1) % m
            f.append((i * m + j, i * m + j2, i2 * m + j2, i2 * m + j))
    if not full:
        f.append(tuple(range(m)[::-1])); f.append(tuple(n * m + j for j in range(m)))
    return v, f

def g_polyprism(pts, h, taper=1.0, top_shift=(0, 0)):
    """extrude a star-shaped polygon (list of (x, z), any winding) up to h; the top shrinks by taper"""
    cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    if area < 0: pts = pts[::-1]          # make it CCW in (x, z)
    n = len(pts)
    v = [(x, 0, z) for x, z in pts] + [(cx + (x - cx) * taper + top_shift[0], h, cz + (z - cz) * taper + top_shift[1]) for x, z in pts]
    v += [(cx, 0, cz), (cx + top_shift[0], h, cz + top_shift[1])]
    f = []
    for i in range(n):
        j = (i + 1) % n; f.append((i, n + i, n + j, j))
        f.append((2 * n, i, j)); f.append((2 * n + 1, n + j, n + i))
    return v, f

def g_tube(pts, r, sides=6, closed=False, caps=True):
    """swept tube along a polyline (parallel-transport frames)"""
    P = [Vector(p) for p in pts]; n = len(P)
    T = []
    for i in range(n):
        a = P[(i - 1) % n] if (closed or i > 0) else P[i]; b = P[(i + 1) % n] if (closed or i < n - 1) else P[i]
        t = (b - a); T.append(t.normalized() if t.length > 1e-9 else Vector((1, 0, 0)))
    up = Vector((0, 1, 0)) if abs(T[0].y) < .9 else Vector((1, 0, 0))
    N0 = T[0].cross(up).normalized(); frames = []
    Nn = N0
    for i in range(n):
        if i > 0:
            Nn = Nn - T[i] * Nn.dot(T[i])
            Nn = Nn.normalized() if Nn.length > 1e-9 else T[i].orthogonal().normalized()
        frames.append((Nn, T[i].cross(Nn).normalized()))
    v, f = [], []
    for i in range(n):
        Nv, Bv = frames[i]
        for j in range(sides):
            a = 2 * math.pi * j / sides + math.pi / sides
            v.append(tuple(P[i] + (Nv * math.cos(a) + Bv * math.sin(a)) * r))
    segs = n if closed else n - 1
    for i in range(segs):
        i2 = (i + 1) % n
        for j in range(sides):
            j2 = (j + 1) % sides
            f.append((i * sides + j, i * sides + j2, i2 * sides + j2, i2 * sides + j))
    if not closed and caps:
        f.append(tuple(range(sides))[::-1]); f.append(tuple((n - 1) * sides + j for j in range(sides)))
    return v, f

def g_rock(r, seed, sx=1, sy=1, sz=1, jitter=.22):
    """jittered icosphere (one subdivision), flat bottom at y = 0"""
    rnd = random.Random(seed)
    t = (1 + 5 ** .5) / 2
    V0 = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    F0 = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
          (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = [Vector(p).normalized() for p in V0]; cache = {}; F = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in cache: V.append(((V[a] + V[b]) / 2).normalized()); cache[k] = len(V) - 1
        return cache[k]
    for a, b, c in F0:
        ab, bc, ca = mid(a, b), mid(b, c), mid(c, a); F += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
    out = []
    for p in V:
        k = 1 + (rnd.random() * 2 - 1) * jitter
        y = p.y * r * sy * k
        out.append((p.x * r * sx * k, max(y, -r * sy * .15), p.z * r * sz * k))
    lift = -min(p[1] for p in out)
    out = [(x, y + lift, z) for x, y, z in out]
    c = sum((Vector(p) for p in out), Vector()) / len(out); faces = []
    for fc in F:                               # orient every face away from the centre
        a, b, d = (Vector(out[i]) for i in fc)
        faces.append(fc if (b - a).cross(d - a).dot((a + b + d) / 3 - c) > 0 else tuple(reversed(fc)))
    return out, faces

def blob_outline(rx, rz, n, seed, jitter=.18):
    rnd = random.Random(seed)
    return [(math.cos(2 * math.pi * i / n) * rx * (1 + (rnd.random() * 2 - 1) * jitter), math.sin(2 * math.pi * i / n) * rz * (1 + (rnd.random() * 2 - 1) * jitter)) for i in range(n)]

def catmull(points, samples, closed=True):
    P = [Vector(p) for p in points]; n = len(P); out = []
    segs = n if closed else n - 1
    per = max(1, samples // segs)
    for i in range(segs):
        p0 = P[(i - 1) % n] if closed or i > 0 else P[0]
        p1, p2 = P[i], P[(i + 1) % n]
        p3 = P[(i + 2) % n] if closed or i + 2 < n else P[-1]
        for k in range(per):
            t = k / per; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    if not closed: out.append(tuple(P[-1]))
    return out

# ----------------------------------------------------------------- builder
def TRS(p=(0, 0, 0), r=(0, 0, 0), s=1):
    """r in degrees, applied Y then X then Z (like three's 'YXZ')"""
    rx, ry, rz = (math.radians(a) for a in r)
    R = Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')
    S = Matrix.Diagonal((*(s if isinstance(s, (tuple, list)) else (s, s, s)), 1))
    return Matrix.Translation(Vector(p)) @ R @ S

class Part:
    def __init__(self): self.v, self.f, self.c = [], [], []

class LM:
    """accumulates coloured parts for one landmark"""
    def __init__(self, name):
        self.name = name; self.solid = Part(); self.glow = Part(); self.stack = [Matrix.Identity(4)]
    # local frames, e.g.  with L.at((2, 0, 1), ry=30): L.box(...)
    def at(self, p=(0, 0, 0), ry=0, rx=0, rz=0, s=1):
        L = self
        class _C:
            def __enter__(s_): L.stack.append(L.stack[-1] @ TRS(p, (rx, ry, rz), s)); return L
            def __exit__(s_, *a): L.stack.pop()
        return _C()
    def add(self, geo, col, p=(0, 0, 0), r=(0, 0, 0), s=1, glow=False):
        v, f = geo; M = self.stack[-1] @ TRS(p, r, s)
        tgt = self.glow if glow else self.solid; base = len(tgt.v); c = hex_lin(col)
        sc = s if isinstance(s, (tuple, list)) else (s, s, s)
        flip = (sc[0] * sc[1] * sc[2]) < 0
        for q in v: tgt.v.append(tuple(M @ Vector(q))); tgt.c.append(c)
        for fc in f: tgt.f.append(tuple(base + i for i in (reversed(fc) if flip else fc)))
        return self
    # shorthands: p is the BASE centre for vertical things (box base at p[1])
    def box(self, w, h, d, p, col, r=(0, 0, 0), glow=False):
        # p is the base centre; rotation r turns the box about that point
        with self.at(p, ry=r[1], rx=r[0], rz=r[2]):
            self.add(g_box(w, h, d), col, (0, h / 2, 0), glow=glow)
        return self
    def cbox(self, w, h, d, p, col, r=(0, 0, 0), glow=False):   # box centred at p
        return self.add(g_box(w, h, d), col, p, r, 1, glow)
    def cyl(self, rb, rt, h, p, col, n=8, r=(0, 0, 0), glow=False, s=1, a0=None):
        return self.add(g_cyl(rb, rt, h, n, a0), col, p, r, s, glow)
    def cone(self, rad, h, p, col, n=8, r=(0, 0, 0), glow=False, s=1):
        return self.add(g_cyl(rad, 0, h, n), col, p, r, s, glow)
    def sph(self, rad, p, col, n=8, m=6, s=1, glow=False, hemi=False, r=(0, 0, 0)):
        return self.add(g_sphere(rad, n, m, hemi), col, p, r, s, glow)
    def roof(self, w, d, h, p, col, overhang=.2, r=(0, 0, 0), s=1):
        return self.add(g_prism(w + overhang * 2, d, h, overhang), col, p, r, s)
    def pyramid(self, w, h, p, col, r=(0, 0, 0)):
        return self.add(g_cyl(w / math.sqrt(2), 0, h, 4, math.pi / 4), col, p, r)
    def tube(self, pts, rad, col, sides=6, closed=False, glow=False):
        return self.add(g_tube(pts, rad, sides, closed), col, glow=glow)
    def tris(self):
        return sum(len(fc) - 2 for part in (self.solid, self.glow) for fc in part.f)

def frame_at(curve, i, closed=True):
    n = len(curve); a = Vector(curve[(i - 1) % n] if closed or i > 0 else curve[i]); b = Vector(curve[(i + 1) % n] if closed or i < n - 1 else curve[i])
    t = (b - a).normalized(); side = t.cross(Vector((0, 1, 0)))
    side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
    return t, side

def track(L, pts, rail, tie, support, samples=90, gauge=.42, closed=True, tie_every=3, sup_every=6, sup_r=.09, sup_col=None, trestle=False, rail_r=.07):
    """coaster track along a Catmull-Rom curve: two rails, ties and supports down to y=0"""
    c = catmull(pts, samples, closed)
    for sgn in (-1, 1):
        rp = []
        for i, p in enumerate(c):
            t, side = frame_at(c, i, closed); rp.append(tuple(Vector(p) + side * gauge / 2 * sgn))
        L.tube(rp, rail_r, rail, sides=4, closed=closed)
    for i in range(0, len(c), tie_every):
        t, side = frame_at(c, i, closed)
        yaw = math.degrees(math.atan2(t.x, t.z))
        L.cbox(gauge + .2, .08, .14, c[i], tie, r=(0, yaw, 0))
    for i in range(0, len(c), sup_every):
        p = c[i]
        if p[1] < .45: continue
        if trestle:
            t, side = frame_at(c, i, closed); yaw = math.degrees(math.atan2(t.x, t.z))
            with L.at((p[0], 0, p[2]), ry=yaw):
                h = p[1]
                for sx in (-1, 1):
                    L.cbox(.18, h + .3, .18, (sx * (gauge / 2 + .25), h / 2, 0), support, r=(0, 0, -sx * 6))
                L.cbox(gauge + .8, .1, .1, (0, h * .5, 0), support)
                if h > 2.2: L.cbox(gauge + .7, .1, .1, (0, h * .82, 0), support)
        else:
            L.cyl(sup_r, sup_r, p[1] - .05, (p[0], 0, p[2]), sup_col or support, n=6)
    return c

def window_row(L, x0, x1, n, y, z, w, h, col, glow=False, depth=.06, face='z'):
    for i in range(n):
        x = x0 + (x1 - x0) * (i + .5) / n
        if face == 'z': L.cbox(w, h, depth, (x, y, z), col, glow=glow)
        else: L.cbox(depth, h, w, (z, y, x), col, glow=glow)

# ======================================================================
# THE LANDMARKS — one function per landmark id (front faces +z)
# ======================================================================
LANDMARKS = {}
def landmark(fn): LANDMARKS[fn.__name__] = fn; return fn

# ---------------------------------------------------------------------- Dark Universe
G = dict(stone='#77707f', stone2='#615a6c', roof='#33304a', slate='#433d5c', crag='#6e6358', crag2='#5a5149', moss='#55663f',
         win='#ffcf6a', lab='#9ff4ff', timber='#3a2a24', plaster='#d6c6a2', dead='#4b3d3a', iron='#2a2630', grass='#4f5a3e')

@landmark
def gloom_manor(L):
    """Frankenstein's manor: a gothic castle with a lightning-rod lab tower on a rocky crag"""
    L.add(g_polyprism(blob_outline(5.2, 4.4, 11, 7), 3.0, taper=.8), G['crag'])
    for i, (x, z, r, sy) in enumerate([(-4.3, 2.2, 1.6, .9), (4.1, 2.6, 1.4, .8), (-3.6, -3.4, 1.8, 1.1), (3.8, -2.8, 1.5, 1.2), (.6, 4.2, 1.1, .6)]):
        L.add(g_rock(r, 30 + i, 1.1, sy, 1), G['crag2'], (x, 0, z))
    L.add(g_polyprism(blob_outline(4.1, 3.4, 11, 9, .1), .15, taper=.98), G['moss'], (0, 3.0, 0))
    for i in range(6):                                        # stair cut into the crag
        L.box(1.3, .5 * (i + 1), .5, (0, 0, 6.6 - i * .46), shade(G['crag'], .12))
    # main hall
    L.box(5.2, 3.0, 3.0, (0, 3, -.4), G['stone'])
    L.roof(5.2, 3.0, 2.4, (0, 6, -.4), G['roof'], overhang=.25)
    for x in (-1.6, 0, 1.6): L.box(.4, 1.1, .4, (x, 7.0, -1.0), G['stone2'])            # chimneys
    window_row(L, -2.4, 2.4, 4, 4.0, 1.12, .38, .7, G['win'], glow=True)
    window_row(L, -2.4, 2.4, 4, 5.3, 1.12, .3, .55, G['win'], glow=True)
    # gatehouse tower in front with a steep pyramid roof
    L.box(1.8, 4.6, 1.7, (0, 3, 1.5), G['stone2'])
    L.pyramid(2.3, 2.8, (0, 7.6, 1.5), G['slate'])
    L.cone(.08, 1.0, (0, 10.4, 1.5), G['iron'], n=4)
    L.box(.9, 1.4, .1, (0, 3, 2.36), '#241e2c')                 # door
    L.cyl(.45, .45, .1, (0, 4.4, 2.33), '#241e2c', n=8, r=(90, 0, 0))
    L.cbox(.35, .8, .06, (0, 5.6, 2.36), G['win'], glow=True)
    L.cbox(.3, .5, .06, (0, 6.8, 2.36), G['lab'], glow=True)
    # round tower (left) with a witch-hat spire
    L.cyl(1.0, .9, 5.6, (-3.0, 3, -.3), G['stone'], n=10)
    L.cyl(1.15, 1.15, .45, (-3.0, 8.6, -.3), G['stone2'], n=10)
    L.cone(1.3, 3.4, (-3.0, 9.05, -.3), G['slate'], n=10)
    L.cone(.05, .9, (-3.0, 12.4, -.3), G['iron'], n=4)
    for y in (4.6, 6.4, 7.8): L.cbox(.3, .55, .06, (-3.0, y, .62), G['win'], glow=True)
    # lab tower (right): tall, battlemented, with the lightning rod and coils
    L.cyl(.85, .8, 7.4, (2.9, 3, -.9), G['stone2'], n=10)
    L.cyl(1.05, 1.05, .5, (2.9, 10.4, -.9), G['stone'], n=10)
    for i in range(8):
        a = i * math.pi / 4; L.box(.3, .45, .3, (2.9 + math.cos(a) * .9, 10.9, -.9 + math.sin(a) * .9), G['stone'])
    L.cyl(.07, .07, 2.6, (2.9, 10.9, -.9), G['iron'], n=5)
    for k, y in enumerate((11.5, 12.1, 12.7)):
        L.add(g_torus(.45 - k * .1, .05, 12, 4), G['lab'], (2.9, y, -.9), glow=True)
    L.sph(.22, (2.9, 13.6, -.9), G['lab'], n=8, m=6, glow=True)
    for y in (5.0, 7.0, 9.0): L.cbox(.3, .6, .06, (2.9, y, -.06), G['lab'], glow=True)
    # little turrets on the hall corners
    for x in (-2.5, 2.2):
        L.cyl(.32, .32, 1.6, (x, 5.6, -1.85), G['stone'], n=6); L.cone(.42, 1.2, (x, 7.2, -1.85), G['slate'], n=6)
    # crooked graves and a lantern by the stair
    for i, (x, z) in enumerate([(-2.2, 5.2), (-3.0, 4.5), (2.4, 5.0)]):
        L.box(.45, .7, .16, (x, 0, z), '#8a8696', r=(0, 10 * i, 6 - 5 * i))
    L.cyl(.05, .05, 1.8, (1.2, 0, 6.6), G['iron'], n=4); L.cbox(.25, .3, .25, (1.2, 1.9, 6.6), G['win'], glow=True)

def half_timber(L, x, z, w, d, h, roofc, ry=0, tilt=0, seed=0):
    rnd = random.Random(seed)
    with L.at((x, 0, z), ry=ry, rz=tilt):
        L.box(w, h * .5, d, (0, 0, 0), shade(G['plaster'], -.08))
        L.box(w + .25, h * .5, d + .25, (0, h * .5, 0), G['plaster'])          # jettied upper floor
        for sx in (-1, 0, 1):
            L.cbox(.12, h * .5, .05, (sx * (w + .2) / 2 * (1 if sx else 0), h * .75, (d + .25) / 2 + .02), G['timber'])
        L.cbox(w + .3, .12, .05, (0, h * .5, (d + .25) / 2 + .02), G['timber'])
        L.cbox(.12, h * .62, .05, (-w * .22, h * .75, (d + .25) / 2 + .03), G['timber'], r=(0, 0, 35))
        L.cbox(.12, h * .62, .05, (w * .22, h * .75, (d + .25) / 2 + .03), G['timber'], r=(0, 0, -35))
        L.roof(w + .25, d + .25, h * .7, (0, h, 0), roofc, overhang=.25, r=(0, 0, rnd.uniform(-4, 4)))
        L.box(.35, h * .55, .35, (w * .3, h * .9, -d * .2), shade(G['stone'], .1))
        L.cbox(.3, .4, .05, (-w * .25, h * .25, d / 2 + .03), G['win'], glow=True)
        L.cbox(.3, .35, .05, (0, h * .75, (d + .25) / 2 + .05), G['win'], glow=True)
        L.cbox(.5, .8, .05, (w * .22, .4, d / 2 + .03), G['timber'])

@landmark
def gloom_village(L):
    """Darkmoor: a huddle of crooked half-timbered houses round a well"""
    half_timber(L, -3.0, .4, 2.0, 1.8, 2.6, G['roof'], ry=24, tilt=3, seed=1)
    half_timber(L, -.6, -1.6, 2.4, 2.0, 3.2, '#3d2f3f', ry=4, tilt=-2, seed=2)
    half_timber(L, 2.2, -1.1, 2.0, 1.8, 2.8, G['slate'], ry=-18, tilt=4, seed=3)
    half_timber(L, 3.9, 1.4, 1.6, 1.6, 2.3, G['roof'], ry=-52, tilt=-3, seed=4)
    L.cyl(.7, .7, .7, (0, 0, 1.6), shade(G['stone'], .1), n=8)           # well
    L.cyl(.55, .55, .72, (0, 0, 1.6), '#1e1a24', n=8)
    for x in (-.6, .6): L.box(.1, 1.4, .1, (x, 0, 1.6), G['timber'])
    L.roof(1.4, 1.0, .5, (0, 1.4, 1.6), G['roof'], overhang=.1)
    for x, z in ((-1.8, 2.6), (1.8, 2.4)):
        L.cyl(.05, .05, 2.0, (x, 0, z), G['iron'], n=4); L.cbox(.25, .32, .25, (x, 2.1, z), G['win'], glow=True)

def dead_tree(L, x, z, h, seed):
    rnd = random.Random(seed)
    with L.at((x, 0, z), ry=rnd.uniform(0, 360)):
        L.cyl(.2, .08, h, (0, 0, 0), G['dead'], n=5)
        for k in range(3):
            y = h * (.45 + k * .17)
            L.cyl(.07, .02, h * .45, (0, y, 0), G['dead'], n=4, r=(0, k * 120 + rnd.uniform(-20, 20), 50 + rnd.uniform(-10, 15)))

@landmark
def gloom_werewolf(L):
    """a twisting coaster through a dead forest, with a rustic station"""
    pts = [(-5, .6, 2.4), (-1.5, .6, 3.2), (2.5, 1.2, 3.0), (5.0, 2.8, 1.4), (4.6, 3.3, -1.8), (1.6, 1.6, -2.8), (-.8, 2.6, -.6),
           (-3.0, 3.4, -2.6), (-5.6, 2.0, -1.8), (-6.2, 1.0, .6)]
    track(L, pts, '#5a3a2e', '#3a2a24', '#2e2a32', samples=96, tie_every=3, sup_every=6)
    for i, (x, z, h) in enumerate([(-3.6, .3, 3.8), (.6, .4, 4.4), (3.2, -.2, 3.4), (-6.4, -3.6, 3.0), (6.2, -3.0, 3.6), (.2, -4.4, 3.2), (6.3, 3.2, 2.8)]):
        dead_tree(L, x, z, h, 50 + i)
    L.box(3.0, 1.2, 1.8, (-2.6, 0, 4.4), shade(G['timber'], .2))
    L.roof(3.0, 1.8, 1.2, (-2.6, 1.2, 4.4), G['roof'], overhang=.25)
    L.cbox(.4, .4, .05, (-2.0, .8, 5.33), G['win'], glow=True)
    L.add(g_cyl(.9, .9, .08, 16), '#fff2c0', (5.6, 6.2, -3.6), r=(90, 0, 0), glow=True)   # the full moon on a post
    L.cyl(.06, .06, 5.6, (5.6, 0, -3.75), G['iron'], n=4)

@landmark
def gloom_windmill(L):
    """the burnt-out windmill: stone tower, charred sails with embers"""
    L.cyl(1.5, 1.05, 5.0, (0, 0, 0), shade(G['stone'], .15), n=8)
    L.cone(1.35, 1.7, (0, 5.0, 0), G['roof'], n=8)
    L.cbox(.5, .5, .9, (0, 4.4, 1.2), G['timber'])
    with L.at((0, 4.4, 1.6), rz=20):
        for k in range(4):
            with L.at((0, 0, 0), rz=k * 90):
                L.cbox(.14, 3.4, .12, (0, 1.7, 0), G['timber'])
                L.cbox(.85, 2.4, .05, (.5, 2.0, -.04), '#2b2420')
                L.cbox(.3, .3, .08, (.6, 3.1, .02), '#ff7a2a', glow=True)
    L.box(.7, 1.1, .1, (0, 0, 1.38), '#221c22')
    for y in (2.0, 3.3): L.cbox(.3, .45, .06, (0, y, 1.25), '#ff9a3a', glow=True)
    L.add(g_rock(.8, 3, 1.3, .6, 1), G['crag2'], (1.6, 0, .8))

@landmark
def gloom_graveyard(L):
    """Darkmoor graveyard: iron fence, tombstones, a crypt and a dead tree"""
    W, D = 7.0, 5.0
    for i in range(15):
        t = i / 14
        for (x, z) in ((-W / 2 + W * t, D / 2), (-W / 2 + W * t, -D / 2)):
            if abs(x) < .8 and z > 0: continue
            L.box(.1, 1.1, .1, (x, 0, z), G['iron']); L.cone(.08, .25, (x, 1.1, z), G['iron'], n=4)
    for i in range(11):
        t = i / 10
        for x in (-W / 2, W / 2): L.box(.1, 1.1, .1, (x, 0, -D / 2 + D * t), G['iron'])
    for z in (-D / 2, D / 2):
        for sx in (-1, 1): L.cbox(W / 2 - .8, .08, .08, (sx * (W / 4 + .4), .85, z), G['iron'])
    for x in (-W / 2, W / 2): L.cbox(.08, .08, D, (x, .85, 0), G['iron'])
    rnd = random.Random(11)
    for i, (x, z) in enumerate([(-2.6, 1.2), (-1.4, 1.4), (1.5, 1.3), (2.7, 1.0), (-2.7, -.1), (-1.5, .1), (1.6, .1), (2.6, -.2), (-.2, .4)]):
        with L.at((x, 0, z), ry=rnd.uniform(-15, 15), rz=rnd.uniform(-9, 9)):
            col = shade('#8a8696', rnd.uniform(-.15, .1))
            L.box(.55, .7, .16, (0, 0, 0), col); L.cyl(.275, .275, .16, (0, .7, -.08), col, n=8, r=(90, 0, 0))
    L.box(2.4, 1.9, 1.8, (0, 0, -1.4), shade(G['stone'], .05))
    L.roof(2.4, 1.8, 1.0, (0, 1.9, -1.4), G['slate'], overhang=.15, r=(0, 90, 0))
    for x in (-.8, .8): L.cyl(.14, .14, 1.9, (x, 0, -.4), shade(G['stone'], .25), n=6)
    L.box(.8, 1.2, .08, (0, 0, -.48), '#1e1a24')
    L.cbox(.25, .3, .25, (0, 2.4, -.4), '#b89cff', glow=True)
    dead_tree(L, -2.8, -1.7, 3.2, 91)

@landmark
def gloom_portal(L):
    """gothic gateway: twin spired pillars and a pointed arch"""
    for sx in (-1, 1):
        L.box(1.0, 5.0, 1.0, (sx * 1.9, 0, 0), G['stone'])
        L.box(1.2, .3, 1.2, (sx * 1.9, 5.0, 0), G['stone2'])
        L.pyramid(1.0, 2.0, (sx * 1.9, 5.3, 0), G['slate']); L.cone(.05, .7, (sx * 1.9, 7.3, 0), G['iron'], n=4)
        L.cbox(.3, .6, .06, (sx * 1.9, 3.6, .52), '#b89cff', glow=True)
        L.box(1.8, 1.0, .5, (sx * 3.3, 0, 0), G['stone2'])
    def pointed(span, y0, k=1.0):     # gothic arch: two arcs, each centred on the opposite springing point
        R = span * 2 * k; half = []
        for i in range(7):
            ph = math.radians(60) * i / 6
            half.append((span - R * math.cos(ph), y0 + R * math.sin(ph), 0))
        return half + [(-x, y, z) for x, y, z in reversed(half[:-1])]
    L.tube(pointed(1.45, 4.6), .32, G['stone2'], sides=4)
    L.tube(pointed(1.2, 4.6), .07, '#b89cff', sides=4, glow=True)
    L.cbox(.55, .8, .55, (0, 4.6 + 2.9 * math.sin(math.radians(60)) + .2, 0), G['stone'])

# ---------------------------------------------------------------------- Isle of Berk
B = dict(wood='#8a5a32', dark='#5a3a1e', roof='#9a3f2a', roof2='#3d6a86', stone='#8c8f96', cliff='#7f766b', cliff2='#6a6258',
         grass='#6f9a4f', water='#4f9fc8', fire='#ffb040', sail='#c8402a', cream='#efe6d0', yellow='#e2b23a')

@landmark
def berk_hall(L):
    """the Great Mead Hall: a big Viking longhouse with crossed dragon-head gables on a rocky plateau"""
    L.add(g_polyprism(blob_outline(5.6, 4.2, 12, 21, .12), 1.8, taper=.88), B['cliff'])
    L.add(g_polyprism(blob_outline(4.8, 3.6, 12, 21, .12), .14, taper=.97), B['grass'], (0, 1.8, 0))
    for i, (x, z, r) in enumerate([(-5.4, 1.6, 1.2), (5.0, -1.8, 1.3), (-3.6, -3.6, 1.1), (4.6, 2.6, .9)]):
        L.add(g_rock(r, 60 + i, 1.2, .9, 1), B['cliff2'], (x, 0, z))
    for i in range(4): L.box(1.6, .45 * (i + 1), .5, (0, 0, 4.9 - i * .45), shade(B['cliff'], .1))
    y0 = 1.9
    L.box(7.2, 1.7, 3.2, (0, y0, -.3), B['wood'])
    for x in (-3.4, -1.7, 0, 1.7, 3.4): L.box(.22, 1.7, .22, (x, y0, 1.33), B['dark'])
    L.roof(7.6, 3.2, 3.0, (0, y0 + 1.7, -.3), B['roof'], overhang=.45)
    L.cbox(7.9, .2, .3, (0, y0 + 4.72, -.3), B['dark'])                  # ridge beam
    for sx in (-1, 1):                                                    # crossed gable beams + dragon heads
        with L.at((sx * 4.0, y0 + 4.7, -.3), ry=90):
            for k in (-1, 1):
                L.cbox(.26, 3.4, .26, (0, 0, 0), B['dark'], r=(0, 0, k * 34))
                hx, hy = -k * math.sin(math.radians(34)) * 1.75, math.cos(math.radians(34)) * 1.75
                L.cbox(.45, .4, .4, (hx, hy, 0), B['dark'])
                L.cone(.2, .6, (hx - k * .2, hy + .05, 0), B['dark'], n=4, r=(0, 0, k * 90))
                L.cone(.07, .35, (hx + k * .05, hy + .2, 0), B['cream'], n=4, r=(0, 0, k * 30))
    L.box(1.3, 1.5, .1, (0, y0, 1.33), B['dark'])                          # big doors
    L.cbox(.12, 1.5, .02, (0, y0 + .75, 1.39), B['yellow'])
    cols = [B['sail'], B['roof2'], B['yellow'], B['cream']]
    for i, x in enumerate((-2.6, -1.1, 1.1, 2.6)):                         # shields along the wall
        L.cyl(.42, .42, .08, (x, y0 + 1.0, 1.36), cols[i % 4], n=10, r=(90, 0, 0))
        L.cyl(.12, .12, .1, (x, y0 + 1.0, 1.42), B['dark'], n=6, r=(90, 0, 0))
    for sx in (-1, 1):                                                    # fire braziers by the stair
        L.cyl(.08, .08, 1.3, (sx * 1.3, y0, 1.9), B['dark'], n=4)
        L.cyl(.35, .2, .3, (sx * 1.3, y0 + 1.3, 1.9), '#3a3a3a', n=6)
        L.cone(.3, .7, (sx * 1.3, y0 + 1.6, 1.9), B['fire'], n=5, glow=True)

def longboat(L, p, ry, scale=1.0):
    with L.at(p, ry=ry, s=scale):
        L.add(g_sphere(1.0, 10, 6, True), B['dark'], (0, .55, 0), r=(180, 0, 0), s=(2.6, .6, .75))
        L.cbox(5.0, .14, .16, (0, .55, .72), B['sail']); L.cbox(5.0, .14, .16, (0, .55, -.72), B['sail'])
        L.tube([(2.4, .5, 0), (2.9, 1.0, 0), (3.0, 1.6, 0), (2.7, 1.9, 0)], .14, B['dark'], sides=5)
        L.tube([(-2.4, .5, 0), (-2.8, 1.0, 0), (-2.9, 1.4, 0)], .12, B['dark'], sides=5)
        L.cyl(.08, .07, 3.0, (0, .3, 0), B['dark'], n=5)
        for k in range(3):
            L.cbox(.06, .5, 1.8, (0.08, 1.4 + k * .5, 0), B['sail'] if k % 2 == 0 else B['cream'])
        for k in range(4):
            L.cyl(.24, .24, .06, (-1.5 + k, .65, .78), [B['yellow'], B['roof2']][k % 2], n=8, r=(90, 0, 0))

@landmark
def berk_harbour(L):
    """the lagoon harbour: water, a pier, a longboat, huts on stilts and a beacon tower on a sea stack"""
    L.add(g_polyprism(blob_outline(6.4, 4.6, 14, 33, .12), .1, taper=1.0), B['water'])
    L.box(1.2, .14, 5.2, (-1.0, .5, .6), B['wood'])                   # pier
    L.box(4.0, .14, 1.1, (.4, .5, -1.4), B['wood'])
    for z in (-1.4, -.2, 1.0, 2.2, 3.0):
        for x in (-1.5, -.5): L.cyl(.09, .09, .55, (x, 0, z), B['dark'], n=5)
    for x in (.8, 1.8): L.cyl(.09, .09, .55, (x, 0, -1.9), B['dark'], n=5)
    longboat(L, (2.7, 0, 1.9), 8, 1.15)
    for (x, z, ry) in ((-4.0, -1.6, 20), (-2.8, -3.2, -10)):          # huts on stilts
        with L.at((x, 0, z), ry=ry):
            for sx in (-.6, .6):
                for sz in (-.5, .5): L.cyl(.08, .08, .8, (sx, 0, sz), B['dark'], n=4)
            L.box(1.6, 1.1, 1.3, (0, .8, 0), B['wood'])
            L.roof(1.6, 1.3, .9, (0, 1.9, 0), B['roof2'] if x < -3 else B['roof'], overhang=.18)
            L.cbox(.3, .3, .05, (0, 1.4, .68), B['fire'], glow=True)
    # the beacon / lighthouse on its sea stack
    L.add(g_rock(1.5, 77, 1.0, 1.5, 1.0), B['cliff'], (4.6, 0, -2.4))
    L.stack.append(L.stack[-1] @ TRS((0, -1.4, 0)))           # the tower sits down into the sea stack
    L.cyl(.8, .6, 3.2, (4.6, 3.6, -2.4), B['stone'], n=8)
    L.cyl(.95, .95, .2, (4.6, 6.8, -2.4), B['dark'], n=8)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        L.box(.1, 1.0, .1, (4.6 + math.cos(a) * .75, 7.0, -2.4 + math.sin(a) * .75), B['dark'])
    L.cone(.5, 1.0, (4.6, 7.0, -2.4), B['fire'], n=6, glow=True)
    L.cone(1.1, 1.0, (4.6, 8.0, -2.4), B['roof'], n=8)
    for z in (-.9, .6): L.cbox(.05, .2, .2, (4.6, 5.4 + z, -1.7), B['fire'], glow=True)
    L.stack.pop()

@landmark
def berk_gliders(L):
    """a wooden-trestle coaster swooping round the back of the village"""
    pts = [(-6, .8, 1.5), (-2.5, 1.0, 2.4), (1.0, 2.6, 2.6), (4.5, 4.2, 1.6), (6.4, 3.2, -1.0), (4.6, 1.8, -2.8),
           (1.2, 3.0, -2.6), (-2.0, 2.2, -1.6), (-4.6, 3.4, -2.4), (-6.8, 2.0, -.6)]
    track(L, pts, '#555555', B['dark'], B['wood'], samples=90, tie_every=3, sup_every=5, trestle=True, rail_r=.1)
    L.box(3.0, .5, 1.6, (-4.2, 0, 2.6), B['wood'])
    for x in (-5.4, -3.0):
        for z in (2.0, 3.2): L.box(.14, 1.6, .14, (x, .5, z), B['dark'])
    L.roof(3.0, 1.6, .9, (-4.2, 2.1, 2.6), B['roof2'], overhang=.25)

@landmark
def berk_rally(L):
    """a tall carved mast with two swinging dragon-wing gondolas"""
    L.cyl(2.6, 2.8, .5, (0, 0, 0), B['wood'], n=12)
    L.cyl(2.2, 2.2, .52, (0, 0, 0), B['dark'], n=12)
    L.cyl(.4, .28, 8.5, (0, .5, 0), B['wood'], n=8)
    for y in (2.5, 5.0, 7.0): L.add(g_torus(.38, .08, 8, 4), B['dark'], (0, y, 0))
    L.cone(.45, 1.2, (0, 9.0, 0), B['roof'], n=8)
    with L.at((0, 6.2, 0), rz=12):
        L.cbox(7.6, .3, .3, (0, 0, 0), B['dark'])
        for sx in (-1, 1):
            with L.at((sx * 3.8, -.4, 0)):
                L.box(.9, .5, .7, (0, -.5, 0), B['wood'])
                for w in (-1, 1):
                    L.add(g_polyprism([(0, 0), (1.6, .5), (1.2, -.2), (2.0, -.6), (.2, -.5)], .08), B['sail'] if sx < 0 else B['roof2'], (0, -.1, w * .35), r=(90 * w, 0, 0))
    for sx in (-1, 1): L.tube([(0, 9.0, 0), (sx * 3.7, 6.2 + sx * .8, 0)], .04, B['dark'], sides=3)

@landmark
def berk_stones(L):
    """two carved Viking guardian statues standing in the surf"""
    L.add(g_polyprism(blob_outline(4.6, 2.6, 10, 5, .1), .1), B['water'])
    for sx in (-1, 1):
        with L.at((sx * 2.0, 0, 0), ry=-sx * 12):
            L.add(g_rock(1.4, 80 + sx, 1.2, .6, 1.0), B['cliff2'], (0, 0, 0))
            st = shade(B['stone'], -.05)
            L.add(g_frustum(1.7, 1.3, 1.2, .9, 3.0), st, (0, 1.2, 0))              # robe
            L.add(g_frustum(1.1, .8, 1.3, .9, 1.3), st, (0, 4.2, 0))               # chest
            L.cbox(.9, .9, .85, (0, 5.9, 0), shade(st, .05))                       # head
            L.add(g_frustum(.8, .3, .2, .1, 1.1), shade(st, -.12), (0, 4.6, .46), r=(0, 0, 0))  # beard
            L.sph(.62, (0, 6.25, 0), shade(st, -.2), n=8, m=6, hemi=True)          # helmet
            for k in (-1, 1): L.cone(.16, .9, (k * .6, 6.4, 0), B['cream'], n=5, r=(0, 0, -k * 55))
            L.cyl(.75, .75, .14, (sx * .2, 3.6, .62), B['sail'] if sx < 0 else B['roof2'], n=10, r=(90, 0, 0))
            L.cyl(.08, .08, 5.5, (-sx * .95, 1.2, .3), B['dark'], n=4)
            L.cone(.18, .6, (-sx * .95, 6.7, .3), shade(st, .2), n=4)

@landmark
def berk_arena(L):
    """the dragon arena: a round stone wall under a dome of chains"""
    R, n = 4.4, 16
    for i in range(n):
        a = 2 * math.pi * i / n
        if i in (3, 4): continue                       # gate gap facing +z (a = 3.5/16 turn)
        L.box(1.75, 2.4, .8, (math.cos(a) * R, 0, math.sin(a) * R), shade(B['stone'], -.05 + .04 * (i % 2)), r=(0, -math.degrees(a) + 90, 0))
    for k in (-1, 1):
        a = 2 * math.pi * 3.5 / 16 + k * .3
        L.box(.9, 3.4, .9, (math.cos(a) * R, 0, math.sin(a) * R), B['stone'])
        L.cone(.35, 1.1, (math.cos(a) * R, 3.4, math.sin(a) * R), B['fire'], n=5, glow=True)
    for i in range(8):
        a = math.pi * i / 8
        pts = [(math.cos(a) * math.cos(t) * R, 2.4 + math.sin(t) * 3.4, math.sin(a) * math.cos(t) * R) for t in [math.pi * k / 12 for k in range(13)]]
        L.tube(pts, .07, '#4a4a52', sides=4)
    L.add(g_torus(R * .72, .09, 20, 4), '#4a4a52', (0, 4.85, 0))
    L.add(g_torus(R * .99, .1, 24, 4), '#4a4a52', (0, 2.45, 0))
    L.cyl(3.6, 3.6, .08, (0, 0, 0), '#a8946a', n=16)

@landmark
def berk_gate(L):
    """Viking gateway: carved posts with dragon heads, a shield beam and banners"""
    for sx in (-1, 1):
        L.cyl(.45, .38, 5.4, (sx * 2.2, 0, 0), B['wood'], n=6)
        for y in (1.2, 2.8, 4.2): L.add(g_torus(.44, .07, 6, 4), B['dark'], (sx * 2.2, y, 0))
        with L.at((sx * 2.2, 5.4, 0)):
            L.cbox(.6, .6, 1.0, (0, .2, .25), B['dark'])
            L.cbox(.45, .3, .7, (0, .05, .85), B['dark'])
            for k in (-1, 1): L.cone(.1, .6, (k * .2, .5, -.1), B['cream'], n=4, r=(-40, 0, 0))
            L.cbox(.12, .12, .05, (sx * 0, .35, .76), B['fire'], glow=True)
    L.cbox(5.2, .45, .45, (0, 4.6, 0), B['dark'])
    for i, x in enumerate((-1.2, 0, 1.2)):
        L.cyl(.45, .45, .1, (x, 3.95, .28), [B['sail'], B['yellow'], B['roof2']][i], n=10, r=(90, 0, 0))
    for sx in (-1, 1): L.cbox(.9, 1.8, .05, (sx * 2.2, 3.2, .42), B['sail'])

# ---------------------------------------------------------------------- Wizarding World (Ministry, Paris, London)
A = dict(cream='#e9dcc0', cream2='#dccdab', slate='#4c566a', copper='#6db59a', iron='#2a2a32', glass='#3c4a66', lit='#ffd98a',
         gold='#d4a520', brick='#9a4a35', red='#c8202a', white='#f2eee6', purple='#6a3a9a', awn=['#7a2a4a', '#2a5a7a', '#3f6a3a', '#b07a2a'])

@landmark
def arcane_ministry(L):
    """a grand 1920s Parisian ministry: stone façade, mansard roof and a green copper dome"""
    W, D = 12.0, 5.0
    L.box(W + .1, 1.6, D + .1, (0, 0, 0), A['cream2'])
    L.box(W, 3.4, D, (0, 1.6, 0), A['cream'])
    L.box(W + .4, .25, D + .4, (0, 5.0, 0), A['cream2'])
    L.add(g_frustum(W + .2, D + .2, W - 1.0, D - 1.2, 1.8), A['slate'], (0, 5.25, 0))
    for x in (-4.8, -3.2, 3.2, 4.8):
        L.box(.7, .8, .6, (x, 5.6, D / 2 - .2), A['cream'])
        L.roof(.7, .6, .45, (x, 6.4, D / 2 - .2), A['slate'], overhang=.05, r=(0, 90, 0))
        L.cbox(.4, .45, .05, (x, 6.0, D / 2 + .12), A['lit'], glow=True)
    for row, y in enumerate((.8, 2.4, 3.9)):
        for side in (-1, 1):
            for i in range(4):
                x = side * (2.7 + i * 1.0)
                lit = (i + row) % 3 == 0
                L.cbox(.5, .85 if row else .9, .06, (x, y, D / 2 + .02), A['lit'] if lit else A['glass'], glow=lit)
        if row:
            L.cbox(W - .2, .08, .2, (0, y - .55, D / 2 + .08), A['iron'])     # balconies
    # central pavilion with columns, pediment, drum and dome
    L.box(4.2, 6.6, D + .6, (0, 0, 0), A['cream'])
    L.roof(.9, 4.4, 1.1, (0, 6.6, D / 2 - .1), A['cream2'], overhang=0, r=(0, 90, 0))
    for x in (-1.5, -.5, .5, 1.5): L.cyl(.22, .22, 3.6, (x, 1.6, D / 2 + .7), A['white'], n=8)
    L.box(4.0, .4, .9, (0, 5.2, D / 2 + .35), A['cream2'])
    L.box(1.4, 2.0, .08, (0, 0, D / 2 + .31), A['iron'])
    L.cbox(1.0, 1.0, .06, (0, 2.8, D / 2 + .33), A['lit'], glow=True)
    L.cyl(1.8, 1.8, 1.0, (0, 6.6, 0), A['cream2'], n=12)
    L.sph(1.9, (0, 7.6, 0), A['copper'], n=12, m=8, hemi=True, s=(1, 1.25, 1))
    L.cyl(.35, .3, .8, (0, 9.9, 0), A['cream'], n=8); L.cone(.4, .7, (0, 10.7, 0), A['gold'], n=8)
    L.sph(.16, (0, 11.4, 0), A['gold'], n=6, m=4)
    for sx in (-1, 1):                                       # corner pavilions with small domes
        L.box(1.6, 5.6, D + .3, (sx * (W / 2 - .5), 0, 0), A['cream2'])
        L.add(g_frustum(1.6, D + .3, .9, D - .6, 1.4), A['copper'], (sx * (W / 2 - .5), 5.6, 0))
    for sx in (-1, 1):
        L.cyl(.06, .06, 2.4, (sx * 2.8, 0, D / 2 + 1.6), A['iron'], n=4); L.sph(.22, (sx * 2.8, 2.5, D / 2 + 1.6), A['lit'], n=6, m=4, glow=True)

def paris_house(L, x, w, h, d, col, awn, seed):
    rnd = random.Random(seed)
    with L.at((x, 0, 0)):
        L.box(w, h, d, (0, 0, 0), col)
        L.box(w + .05, 1.1, d + .05, (0, 0, 0), shade(col, -.08))
        L.cbox(w - .5, .8, .06, (0, .55, d / 2 + .03), A['glass'])
        L.add(g_frustum(w - .2, .1, w - .2, 1.0, .5, 0), awn, (0, 1.15, d / 2 + .45), r=(0, 0, 0))
        L.cbox(w - .2, .1, .6, (0, 1.35, d / 2 + .3), awn, r=(-25, 0, 0))
        floors = int((h - 1.2) / .95)
        for f in range(floors):
            y = 1.7 + f * .95
            for i in range(2):
                lit = rnd.random() < .3
                L.cbox(.42, .62, .05, (-w / 4 + i * w / 2, y, d / 2 + .02), A['lit'] if lit else A['glass'], glow=lit)
            if f in (0, floors - 1): L.cbox(w - .1, .08, .3, (0, y - .38, d / 2 + .12), A['iron'])
        L.box(w + .15, .15, d + .15, (0, h, 0), shade(col, -.1))
        L.add(g_frustum(w + .1, d + .1, w - .6, d - .9, 1.1), A['slate'], (0, h + .15, 0))
        L.box(.55, .55, .4, (w * .25, h + 1.0, -d * .2), shade(col, -.15))
        L.box(.45, .5, .35, (-w * .1, h + .3, d / 2 - .25), col)
        L.roof(.45, .35, .3, (-w * .1, h + .8, d / 2 - .25), A['slate'], overhang=.04, r=(0, 90, 0))

@landmark
def arcane_paris_row(L):
    """a short Paris street: four Haussmann-style houses with awnings and iron balconies"""
    for i, (x, w, h, col) in enumerate([(-4.2, 2.6, 4.6, '#ece0c4'), (-1.4, 2.8, 5.2, '#e4d3b0'), (1.5, 2.6, 4.2, '#efe6d2'), (4.2, 2.6, 4.9, '#e0cfa8')]):
        paris_house(L, x, w, h, 2.6, col, A['awn'][i], 40 + i)
    for x in (-2.8, 2.8):
        L.cyl(.06, .06, 2.2, (x, 0, 2.4), A['iron'], n=4); L.sph(.2, (x, 2.3, 2.4), A['lit'], n=6, m=4, glow=True)

@landmark
def arcane_london_row(L):
    """a London street corner: brick townhouses, a red phone box and a lamp post"""
    for i, (x, h) in enumerate(((-2.6, 4.0), (0, 4.4), (2.6, 3.8))):
        with L.at((x, 0, 0)):
            col = shade(A['brick'], [-.05, .05, -.12][i])
            L.box(2.5, h, 2.4, (0, 0, 0), col)
            L.box(2.6, .3, 2.5, (0, h, 0), A['white'])
            L.roof(2.4, 2.2, .9, (0, h + .3, 0), A['slate'], overhang=.05)
            for k in range(3): L.cyl(.09, .09, .5, (.7 + k * .22 - .22, h + 1.0, -.3), '#a85a3a', n=5)
            L.box(.6, .7, .5, (.7, h + .3, -.3), col)
            L.box(.7, 1.3, .08, (-.6, 0, 1.22), '#1a1a1e')
            L.cbox(1.0, .12, .4, (-.6, 1.4, 1.35), A['white'])
            for y in (1.0, 2.2, 3.3):
                if y > h - .4: continue
                lit = (i + int(y)) % 2 == 0
                L.cbox(.6, .7, .05, (.55, y, 1.22), A['lit'] if lit else A['glass'], glow=lit)
                L.cbox(.72, .1, .1, (.55, y - .4, 1.24), A['white'])
                if y > 2: L.cbox(.6, .7, .05, (-.6, y, 1.22), A['glass'])
    L.box(.6, 1.5, .6, (4.4, 0, 1.4), A['red']); L.cyl(.42, .42, .2, (4.4, 1.5, 1.4), A['red'], n=4, a0=math.pi / 4)
    L.cbox(.4, .2, .05, (4.4, 1.3, 1.72), A['white'])
    for y in (.6, 1.0): L.cbox(.42, .3, .04, (4.4, y, 1.71), A['lit'], glow=True)
    L.cyl(.22, .26, .9, (-4.2, 0, 1.6), A['red'], n=8); L.sph(.26, (-4.2, .9, 1.6), A['red'], n=8, m=4, hemi=True)
    L.cyl(.06, .06, 2.4, (3.3, 0, 2.2), A['iron'], n=4); L.cbox(.3, .4, .3, (3.3, 2.6, 2.2), A['lit'], glow=True)

@landmark
def arcane_cirque(L):
    """a striped big-top circus tent with a pennant"""
    n = 16
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        col = A['purple'] if i % 2 == 0 else '#f2e6c8'
        def P(r, y, a): return (math.cos(a) * r, y, math.sin(a) * r)
        # wall panel and roof panel as thin closed wedges (outer face + inner face)
        for (rb, yb, rt, yt) in ((4.2, 0, 4.2, 1.6), (4.5, 1.6, .5, 5.4)):
            v = [P(rb, yb, a0), P(rb, yb, a1), P(rt, yt, a1), P(rt, yt, a0)]
            inner = [(x * .97, y, z * .97) for x, y, z in v]
            L.add((v + inner, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), col)
        am = (a0 + a1) / 2
        L.add(g_cyl(.32, 0, .5, 3), A['gold'], (math.cos(am) * 4.55, 1.62, math.sin(am) * 4.55), r=(180, 0, 0))
    L.cyl(.55, .5, .7, (0, 5.3, 0), A['purple'], n=8); L.cone(.6, 1.0, (0, 6.0, 0), A['gold'], n=8)
    L.cyl(.05, .05, 1.6, (0, 7.0, 0), A['iron'], n=4); L.cbox(.9, .45, .04, (.45, 8.25, 0), '#c8402a')
    with L.at((0, 0, 4.4)):
        L.box(1.8, 2.2, 1.4, (0, 0, 0), A['purple'])
        L.roof(1.8, 1.4, .8, (0, 2.2, 0), '#f2e6c8', overhang=.1, r=(0, 90, 0))
        L.cbox(1.0, 1.6, .05, (0, .8, .72), A['lit'], glow=True)

@landmark
def arcane_place(L):
    """a little Paris square: fountain with a statue, café parasols and lamps"""
    L.cyl(4.2, 4.2, .1, (0, 0, 0), '#cfc3a6', n=20)
    L.cyl(1.7, 1.8, .6, (0, 0, 0), A['cream2'], n=14); L.cyl(1.5, 1.5, .62, (0, 0, 0), '#6fb0d8', n=14)
    L.cyl(.4, .5, 1.2, (0, .6, 0), A['cream'], n=8); L.cyl(.9, .3, .35, (0, 1.8, 0), A['cream'], n=10)
    L.cyl(.7, .7, .37, (0, 1.82, 0), '#8cc8ec', n=10); L.cyl(.25, .3, .8, (0, 2.15, 0), A['cream2'], n=6)
    L.add(g_frustum(.55, .4, .3, .25, 1.4), A['copper'], (0, 2.95, 0))     # robed statue
    L.sph(.24, (0, 4.5, 0), A['copper'], n=8, m=6)
    L.cbox(.12, .9, .12, (.3, 4.4, 0), A['copper'], r=(0, 0, -25))
    L.sph(.09, (.5, 4.85, 0), A['lit'], n=6, m=4, glow=True)
    for i, (x, z) in enumerate([(-2.8, 1.8), (2.8, 1.6), (-2.6, -2.2), (2.7, -2.0)]):
        L.cyl(.04, .04, 2.0, (x, 0, z), A['iron'], n=4)
        L.cone(1.0, .5, (x, 1.8, z), A['awn'][i], n=8)
        L.cyl(.4, .4, .06, (x, .7, z), A['white'], n=8)
        for k in (-1, 1): L.box(.3, .45, .3, (x + k * .7, 0, z), A['iron'])
    for x, z in ((0, 3.6), (0, -3.6)):
        L.cyl(.06, .06, 2.4, (x, 0, z), A['iron'], n=4); L.sph(.22, (x, 2.5, z), A['lit'], n=6, m=4, glow=True)

@landmark
def arcane_metro(L):
    """an art-nouveau Métro entrance: curling green ironwork, amber lamps and a stair down"""
    green = '#3f7a5a'
    L.box(3.4, .06, 2.2, (0, 0, 0), '#2a2a30')
    for sx in (-1, 1):
        L.cbox(.08, .7, 2.2, (sx * 1.7, .35, 0), green)
        pts = [(sx * 1.8, 0, .9), (sx * 1.85, 1.6, .9), (sx * 1.7, 2.8, .9), (sx * 1.3, 3.4, 1.0), (sx * .9, 3.3, 1.2), (sx * .8, 3.0, 1.35)]
        L.tube(catmull(pts, 20, closed=False), .1, green, sides=5)
        L.add(g_sphere(.22, 8, 6), '#ff9a2a', (sx * .8, 2.8, 1.35), s=(1, 1.5, 1), glow=True)
    L.cbox(3.0, .55, .08, (0, 3.6, .9), '#efe6c8'); L.cbox(3.2, .1, .12, (0, 3.9, .9), green); L.cbox(3.2, .1, .12, (0, 3.3, .9), green)
    for k in range(4): L.box(3.2, .12, .45, (0, -.12 * (k + 1), .7 - k * .45), '#3a3a40')
    L.cbox(.06, .7, 2.2, (0, .35, -1.1), green, r=(0, 90, 0))

# ---------------------------------------------------------------------- Super Nintendo World (generic blocky platformer shapes)
P = dict(green='#3fbf3a', green2='#2f9a2e', dirt='#c8864a', white='#f6f4ee', roof='#e8402a', roof2='#2a6ad8', gold='#f2b820',
         gold2='#c98a10', brick='#c8602a', mortar='#8a3a1a', pipe='#2fb84a', pipe2='#1f8a34', lava='#ff6a1a', dark='#4a4450', dark2='#36323c',
         rock='#b8743a', rock2='#9a5a2a', palm='#4ab04a', trunk='#8a5a2a', sky='#5fb8ff', rail='#6a6a72')

@landmark
def pixel_castle(L):
    """a chunky fairytale castle on top of a stepped green mountain"""
    tiers = [(6.0, 2.0), (4.6, 2.0), (3.4, 1.6)]
    y = 0
    for i, (r, h) in enumerate(tiers):
        L.cyl(r, r * .96, h, (0, y, 0), P['dirt'] if i % 2 else shade(P['dirt'], .08), n=12)
        L.cyl(r * .98, r * .98, .35, (0, y + h, 0), P['green'] if i % 2 == 0 else P['green2'], n=12)
        y += h + .35
    for i in range(14):                                     # a stair winding up the front
        a = math.radians(70 + i * 9); rr = 5.6 - i * .16
        L.box(.9, .25 + i * .5, .7, (math.cos(a) * rr, 0, math.sin(a) * rr), P['white'], r=(0, -math.degrees(a), 0))
    for (x, z, r) in ((-4.8, 3.2, .8), (4.4, 3.6, .7), (5.2, -2.4, .9), (-5.0, -2.6, .7)):
        L.sph(r, (x, 2.3, z), P['green2'], n=8, m=6)
    top = y
    L.box(3.2, 3.0, 2.6, (0, top, 0), P['white'])
    L.roof(3.2, 2.6, 1.6, (0, top + 3.0, 0), P['roof2'], overhang=.15)
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.cyl(.6, .6, 3.8, (sx * 1.7, top, sz * 1.35), P['white'], n=8)
            L.cone(.8, 1.6, (sx * 1.7, top + 3.8, sz * 1.35), P['roof2'], n=8)
    L.cyl(.9, .9, 6.0, (0, top, -.3), P['white'], n=10)
    L.cone(1.15, 2.2, (0, top + 6.0, -.3), P['roof2'], n=10)
    L.cyl(.04, .04, 1.2, (0, top + 8.2, -.3), P['dark'], n=4); L.cbox(.6, .35, .04, (.3, top + 9.2, -.3), P['gold'])
    L.box(.9, 1.4, .1, (0, top, 1.32), '#7a4a2a'); L.cyl(.45, .45, .1, (0, top + 1.4, 1.32), '#7a4a2a', n=8, r=(90, 0, 0))
    for x in (-.8, .8): L.cbox(.35, .5, .05, (x, top + 2.2, 1.33), '#ffe27a', glow=True)
    L.cbox(.5, .6, .05, (0, top + 4.3, .62), '#ffe27a', glow=True)

@landmark
def pixel_fortress(L):
    """a dark spiky fortress in front of a smoking volcano with lava"""
    L.cyl(6.2, 2.0, 5.5, (0, 0, -3.0), P['dark2'], n=10)
    L.cyl(1.9, 1.9, .12, (0, 5.42, -3.0), P['lava'], n=10, glow=True)
    for i, a in enumerate((60, 100, 130)):
        r = math.radians(a)
        L.cbox(.35, 4.8, .12, (math.cos(r) * 3.9, 2.6, -3.0 + math.sin(r) * 3.9), P['lava'], r=(-48, -a + 90, 0), glow=True)
    L.box(5.4, 4.0, 3.0, (0, 0, 1.0), P['dark'])
    for i in range(7):
        L.box(.55, .6, .55, (-2.4 + i * .8, 4.0, 2.25), P['dark'])
    for sx in (-1, 1):
        L.box(1.8, 6.0, 1.8, (sx * 2.9, 0, 1.4), P['dark2'])
        L.pyramid(2.2, 2.4, (sx * 2.9, 6.0, 1.4), '#5a2a2a')
        for k in range(4):
            a = k * math.pi / 2
            L.cone(.18, .7, (sx * 2.9 + math.cos(a) * .9, 3.6, 1.4 + math.sin(a) * .9), P['white'], n=4, r=(math.degrees(math.sin(a)) * 90, 0, -math.degrees(math.cos(a)) * 90))
        L.cbox(.4, .7, .06, (sx * 2.9, 4.4, 2.32), P['lava'], glow=True)
    for i in range(5): L.cone(.22, .8, (-1.6 + i * .8, 4.6, 2.25), P['white'], n=4)
    L.box(1.6, 2.2, .1, (0, 0, 2.52), '#1a1418')
    L.cbox(1.6, .1, .06, (0, 1.6, 2.58), P['gold2'])
    L.box(7.6, .1, 1.2, (0, 0, 3.4), P['lava'], glow=True)
    L.box(1.8, .3, 1.4, (0, 0, 3.4), P['dark'])

def palm(L, x, z, h, seed):
    rnd = random.Random(seed)
    with L.at((x, 0, z), ry=rnd.uniform(0, 360)):
        segs = 4
        for k in range(segs):
            L.cyl(.2 - k * .02, .18 - k * .02, h / segs, (k * .12, k * h / segs, 0), P['trunk'] if k % 2 else shade(P['trunk'], .12), n=5)
        top = (segs * .12, h, 0)
        for k in range(6):
            L.cbox(1.6, .08, .45, (top[0] + math.cos(k * math.pi / 3) * .7, h - .15, math.sin(k * math.pi / 3) * .7), P['palm'], r=(0, -k * 60, -22))

@landmark
def pixel_jungle(L):
    """a jungle cliff with a mine entrance, palms and a mine-cart track round it"""
    L.add(g_polyprism(blob_outline(4.2, 3.4, 9, 12, .14), 4.4, taper=.85), P['rock'])
    L.add(g_polyprism(blob_outline(3.6, 2.9, 9, 12, .14), .3, taper=.95), P['green'], (0, 4.4, 0))
    for y in (1.3, 2.6): L.add(g_polyprism(blob_outline(4.0 - y * .1, 3.3 - y * .1, 9, 12, .14), .14, taper=1.0), P['rock2'], (0, y, 0))
    L.box(1.5, 1.8, .4, (0, 0, 3.05), '#2a1a10')
    L.box(.2, 2.0, .25, (-.8, 0, 3.15), P['trunk']); L.box(.2, 2.0, .25, (.8, 0, 3.15), P['trunk'])
    L.cbox(1.9, .25, .3, (0, 2.0, 3.15), P['trunk'])
    pts = [(-6.0, .7, 3.6), (-1.5, .9, 4.6), (2.5, 1.2, 4.4), (5.6, 2.2, 1.8), (5.4, 3.2, -2.2), (1.0, 3.6, -4.4), (-3.5, 2.6, -4.2), (-6.4, 1.6, -1.0)]
    track(L, pts, P['rail'], P['trunk'], P['trunk'], samples=80, tie_every=3, sup_every=5, trestle=True)
    for i, (x, z, h) in enumerate([(-2.0, .6, 2.4), (1.6, -.6, 2.8), (.2, -1.6, 2.0)]):
        with L.at((0, 4.7, 0)): palm(L, x, z, h, 70 + i)
    for i, (x, z, h) in enumerate([(-6.6, 3.0, 3.0), (6.6, -.4, 3.4)]): palm(L, x, z, h, 80 + i)
    for x in (-1.3, 1.4): L.cyl(.3, .3, .7, (x, 0, 3.9), P['trunk'], n=8)
    L.box(.9, .55, .6, (2.2, 1.25, 4.45), P['rail'])

def gold_block(L, p, s=1.0):
    L.cbox(s, s, s, p, P['gold'])
    for sx in (-1, 1):
        for sy in (-1, 1): L.cbox(.12 * s, .12 * s, .04, (p[0] + sx * .35 * s, p[1] + sy * .35 * s, p[2] + s / 2 + .01), P['gold2'])
    L.cbox(.3 * s, .3 * s, .04, (p[0], p[1], p[2] + s / 2 + .01), shade(P['gold'], .35))

def brick_block(L, p, s=1.0):
    L.cbox(s, s, s, p, P['brick'])
    L.cbox(s + .02, .05, s + .02, p, P['mortar'])
    L.cbox(.05, s / 2, s + .02, (p[0], p[1] + s / 4, p[2]), P['mortar'])

@landmark
def pixel_blocks(L):
    """floating golden and brick blocks, a floating platform and coins over the plaza"""
    y = 5.0
    for i, x in enumerate((-2.4, -1.4, -.4, .6, 1.6)):
        (gold_block if i in (1, 3) else brick_block)(L, (x, y, 0))
    gold_block(L, (-.4, y + 2.6, -.4))
    L.box(3.0, .5, 1.4, (3.6, 3.0, -1.6), P['dirt']); L.box(3.0, .25, 1.4, (3.6, 3.5, -1.6), P['green'])
    for k in range(3): L.cyl(.32, .32, .1, (2.8 + k * .8, 4.6, -1.6), P['gold'], n=10, r=(90, 0, 0))
    L.box(2.4, .5, 1.2, (-3.8, 2.2, 1.2), P['dirt']); L.box(2.4, .25, 1.2, (-3.8, 2.7, 1.2), P['green'])
    for x in (-3.2, 3.4):
        L.cyl(.75, .75, 1.6, (x, 0, x * .3 - .2), P['pipe'], n=10); L.cyl(.9, .9, .55, (x, 1.6, x * .3 - .2), P['pipe'], n=10)
        L.cyl(.6, .6, .57, (x, 1.6, x * .3 - .2), P['pipe2'], n=10)

@landmark
def pixel_pipe(L):
    """a giant green warp-pipe tunnel lying on its side, with ground blocks"""
    with L.at((0, 1.9, 0), rx=90):
        L.cyl(1.7, 1.7, 3.6, (0, -1.8, 0), P['pipe'], n=14)
        L.cyl(2.0, 2.0, .9, (0, 1.6, 0), P['pipe'], n=14)
        L.cyl(2.0, 2.0, .9, (0, -2.5, 0), P['pipe'], n=14)
        L.cyl(1.45, 1.45, .93, (0, 1.6, 0), '#12301a', n=14)
        L.cbox(.25, 4.4, .1, (-.9, 0, -1.62), shade(P['pipe'], .45))
    for sx in (-1, 1):
        brick_block(L, (sx * 2.7, .5, -.5)); brick_block(L, (sx * 2.7, .5, .5)); gold_block(L, (sx * 2.7, 1.5, 0))

# ---------------------------------------------------------------------- Celestial Park (hub)
H = dict(marble='#f2efe6', marble2='#dcd6c6', gold='#d4a520', blue='#2a3a8a', blue2='#3f56b8', star='#ffe9a0', water='#7fc8ec',
         green='#3fae6a', gold2='#e8b830', support='#e8e8ee', cream='#f2e6c8', glass='#8fb8e0', copper='#c88a4a', hedge='#4a9a4a', flower='#e86aa0')

@landmark
def hub_carousel(L):
    """the constellation carousel: star-shaped canopy, gold poles, little creatures and an orrery crown"""
    L.cyl(4.5, 4.6, .2, (0, 0, 0), H['marble2'], n=24)
    L.cyl(4.2, 4.2, .45, (0, 0, 0), H['marble'], n=24)
    L.cyl(1.2, 1.2, 3.4, (0, .45, 0), H['blue'], n=12)
    for y in (1.2, 2.4): L.add(g_torus(1.22, .07, 12, 4), H['gold'], (0, y, 0))
    pastel = ['#f6a6c8', '#a6d8f6', '#f6e6a6', '#b8f6a6', '#d6b0f6']
    for i in range(10):
        a = 2 * math.pi * i / 10; x, z = math.cos(a) * 3.1, math.sin(a) * 3.1; yb = 1.1 + .35 * (i % 2)
        L.cyl(.06, .06, 3.4, (x, .45, z), H['gold'], n=5)
        L.sph(.45, (x, yb, z), pastel[i % 5], n=8, m=5, s=(1, .8, 1.4), r=(0, -math.degrees(a), 0))
        L.sph(.28, (x + math.cos(a + math.pi / 2) * .45, yb + .45, z + math.sin(a + math.pi / 2) * .45), pastel[i % 5], n=6, m=4)
    pts = []
    for i in range(16):
        a = 2 * math.pi * i / 16; r = 5.0 if i % 2 == 0 else 3.9; pts.append((math.cos(a) * r, math.sin(a) * r))
    L.add(g_polyprism(pts, .35), H['gold'], (0, 3.85, 0))
    L.add(g_polyprism(pts, 1.9, taper=.08), H['blue2'], (0, 4.2, 0))
    L.cyl(.08, .08, 1.6, (0, 5.9, 0), H['gold'], n=5)
    L.add(g_torus(1.0, .06, 16, 4), H['gold'], (0, 7.0, 0), r=(70, 0, 0))
    L.add(g_torus(.8, .06, 16, 4), H['gold'], (0, 7.0, 0), r=(70, 60, 0))
    L.add(g_sphere(.35, 4, 2), H['star'], (0, 7.0, 0), s=(1, 1.4, 1), glow=True)
    for i in range(8):
        a = 2 * math.pi * i / 8
        L.add(g_sphere(.12, 4, 2), H['star'], (math.cos(a) * 4.2, 4.6, math.sin(a) * 4.2), glow=True)

@landmark
def hub_stardust(L):
    """the twin racing coaster: green and gold tracks, a tall top-hat and an intertwined spin"""
    def centre(t):
        y = 1.2 + 9.5 * math.exp(-((t - .55) ** 2) / .06) + 4.6 * math.exp(-((t - 2.3) ** 2) / .35) + 2.2 * math.exp(-((t - 3.6) ** 2) / .12)
        return Vector((math.sin(t) * 13.0, y, math.cos(t) * 4.6))
    def lane(phase):
        pts = []
        for k in range(40):
            t = 2 * math.pi * k / 40
            c = centre(t); tan = (centre(t + .01) - centre(t - .01)); side = tan.cross(Vector((0, 1, 0))).normalized()
            spin = max(0.0, min(1.0, (t - 1.7) / 1.3))                        # 0 -> 1 through the spin section
            phi = phase + spin * 2 * math.pi
            off = side * math.cos(phi) * 1.3 + Vector((0, 1, 0)) * math.sin(phi) * 1.1 * (1 if 0 < spin < 1 else 0)
            pts.append(tuple(c + off))
        return pts
    for phase, col, tie in ((0, H['green'], '#2a6a40'), (math.pi, H['gold2'], '#9a7a20')):
        c = catmull(lane(phase), 110, True)
        L.tube(c, .2, col, sides=4, closed=True)
        for i in range(0, len(c), 4):
            t, side = frame_at(c, i)
            L.cbox(.7, .1, .12, c[i], tie, r=(0, math.degrees(math.atan2(t.x, t.z)), 0))
        for i in range(2, len(c), 7):
            if c[i][1] > .6: L.cyl(.14, .14, c[i][1] - .1, (c[i][0], 0, c[i][2]), H['support'], n=6)
    with L.at((-12.6, 0, 0)):
        L.box(2.8, .6, 7.0, (0, 0, 0), H['marble'])
        for sx in (-1, 1):
            for sz in (-2.8, 2.8): L.cyl(.12, .12, 2.2, (sx * 1.1, .6, sz), H['gold'], n=5)
        L.roof(3.0, 7.2, 1.1, (0, 2.8, 0), H['blue2'], overhang=.2, r=(0, 90, 0))
        L.add(g_sphere(.3, 4, 2), H['star'], (0, 4.2, 0), glow=True)
    pk = centre(.55)
    L.add(g_sphere(.45, 4, 2), H['star'], (pk.x, pk.y + 1.4, pk.z), glow=True)

@landmark
def hub_hotel(L):
    """a grand sun-crowned hotel: tall central tower and curving wings around a terrace"""
    L.box(5.4, 12.0, 4.6, (0, 0, 0), H['cream'])
    L.box(4.4, 1.6, 3.8, (0, 12.0, 0), shade(H['cream'], -.05))
    L.box(3.0, 1.0, 2.6, (0, 13.6, 0), H['cream'])
    for y in range(2, 12, 2):
        L.cbox(4.4, .7, .06, (0, y + .4, 2.32), H['glass'])
    L.cbox(.4, 11, .1, (0, 6.0, 2.35), H['gold'])
    L.add(g_torus(1.3, .14, 20, 4), H['gold'], (0, 16.2, 0), r=(90, 0, 0))
    L.add(g_sphere(.9, 10, 6), '#ffd24a', (0, 16.2, 0), glow=True)
    for i in range(12):
        a = 2 * math.pi * i / 12
        L.cone(.16, .9, (math.cos(a) * 1.45, 16.2 + math.sin(a) * 1.45, 0), H['gold'], n=4, r=(0, 0, math.degrees(a) - 90))
    L.cyl(.25, .2, 1.4, (0, 14.6, 0), H['gold'], n=6)
    for sx in (-1, 1):                                    # curved wings: three segments bending toward the front
        for k in range(3):
            ang = sx * (12 + k * 16)
            cx = sx * (5.4 + k * 4.3); cz = .9 + k * 1.3
            h = 8.0 - k * 1.2
            with L.at((cx, 0, cz), ry=-ang):
                L.box(4.6, h, 3.4, (0, 0, 0), H['cream'] if k % 2 == 0 else shade(H['cream'], -.04))
                L.box(4.7, .3, 3.5, (0, h, 0), H['gold'])
                for y in range(2, int(h), 2): L.cbox(4.0, .6, .06, (0, y + .3, 1.72), H['glass'])
                L.cbox(4.0, 1.2, .06, (0, .7, 1.72), shade(H['glass'], -.2))
    L.box(9.0, .3, 3.0, (0, 0, 4.0), H['marble2'])
    for x in (-3.6, -1.2, 1.2, 3.6): L.cyl(.2, .2, 2.4, (x, .3, 5.2), H['marble'], n=8)
    L.box(8.4, .3, 1.0, (0, 2.7, 5.2), H['gold'])
    L.cbox(2.0, 1.8, .06, (0, 1.2, 2.34), '#ffe2a0', glow=True)

@landmark
def hub_chronos(L):
    """Chronos: a slender marble tower with a gold armillary sphere on top"""
    L.box(4.0, .4, 4.0, (0, 0, 0), H['marble2']); L.box(3.2, .4, 3.2, (0, .4, 0), H['marble'])
    L.cyl(1.4, .95, 7.6, (0, .8, 0), H['marble'], n=8)
    for y in (2.6, 5.2): L.cyl(1.25 - (y - .8) * .06, 1.25 - (y - .8) * .06, .25, (0, y, 0), H['gold'], n=8)
    L.cyl(1.7, 1.7, 1.2, (0, 8.4, 0), shade(H['glass'], .15), n=12)
    L.cyl(1.85, 1.85, .2, (0, 9.6, 0), H['gold'], n=12)
    L.cyl(1.85, 1.85, .2, (0, 8.25, 0), H['gold'], n=12)
    for k, (rx, ry) in enumerate(((0, 0), (90, 0), (90, 60), (90, 120))):
        L.add(g_torus(1.6, .08, 20, 4), H['gold'], (0, 11.6, 0), r=(rx + 20 * (k == 0), ry, 23 * (k == 0)))
    L.add(g_sphere(.55, 8, 6), '#ffd24a', (0, 11.6, 0), glow=True)
    L.cyl(.06, .06, 3.2, (0, 10.0, 0), H['gold'], n=4)
    L.box(1.0, 1.6, .1, (0, .8, 1.25), '#3a2a20')

@landmark
def hub_fountain(L):
    """the cosmos fountain: tiered basins with arcing jets and a gold star on top"""
    L.cyl(3.2, 3.3, .55, (0, 0, 0), H['marble'], n=20)
    L.cyl(2.9, 2.9, .57, (0, 0, 0), H['water'], n=20)
    L.cyl(.7, .8, 1.6, (0, .55, 0), H['marble2'], n=10)
    L.cyl(.5, 1.5, .45, (0, 2.15, 0), H['marble'], n=12)
    L.cyl(1.35, 1.35, .47, (0, 2.15, 0), H['water'], n=12)
    L.cyl(.25, .3, 1.2, (0, 2.6, 0), H['gold'], n=6)
    star = [(math.cos(math.pi / 2 + k * math.pi / 5) * (.9 if k % 2 == 0 else .38), math.sin(math.pi / 2 + k * math.pi / 5) * (.9 if k % 2 == 0 else .38)) for k in range(10)]
    L.add(g_polyprism(star, .22), H['gold'], (0, 4.7, -.11), r=(90, 0, 0))
    for i in range(8):
        a = 2 * math.pi * i / 8 + .2
        pts = [(math.cos(a) * 2.8 * (1 - t), .5 + math.sin(t * math.pi) * 1.4 + t * .1, math.sin(a) * 2.8 * (1 - t)) for t in [k / 8 * .75 for k in range(9)]]
        L.tube(pts, .07, '#d8f2ff', sides=4, glow=True)

@landmark
def hub_astronomica(L):
    """a planet splash pad: planets on pedestals, a ringed giant and arcing water"""
    L.cyl(3.8, 3.8, .1, (0, 0, 0), '#d8e6ee', n=20)
    for r in (1.4, 2.6): L.add(g_torus(r, .08, 20, 3), '#4f8fd0', (0, .1, 0), s=(1, .4, 1))
    planets = [(0, 0, 1.0, '#e8a05a'), (2.4, 1.2, .45, '#5aa0e8'), (-2.2, 1.6, .55, '#d86a5a'), (1.8, -2.0, .35, '#a0d070'), (-2.0, -1.8, .4, '#c8a0e8')]
    for x, z, r, col in planets:
        L.cyl(.12, .15, 1.0 + r, (x, .1, z), H['marble'], n=6)
        L.sph(r, (x, 1.1 + r * 2, z), col, n=10, m=7)
    L.add(g_torus(1.6, .1, 20, 3), H['gold'], (0, 3.1, 0), r=(18, 0, 0), s=(1, .3, 1))
    for i in range(6):
        a = 2 * math.pi * i / 6
        pts = [(math.cos(a) * (3.4 - t * 2.2), .1 + math.sin(t * math.pi) * 1.6, math.sin(a) * (3.4 - t * 2.2)) for t in [k / 6 for k in range(7)]]
        L.tube(pts, .06, '#d8f2ff', sides=4, glow=True)

# ======================================================================
# export
# ======================================================================
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def to_blender(p): return (p[0], -p[2], p[1])     # three (x, y up, z front) -> blender (x, y back, z up)

def make_mesh(L, kind, name, offset=(0, 0, 0), yaw=0.0):
    part = L.solid if kind == 'solid' else L.glow
    if not part.f: return None
    me = bpy.data.meshes.new(name)
    c, s = math.cos(yaw), math.sin(yaw)
    def tr(v):
        x, y, z = v; x, z = x * c + z * s, -x * s + z * c        # rotate about y (front +z turns toward +x for yaw > 0)
        return to_blender((x + offset[0], y + offset[1], z + offset[2]))
    me.from_pydata([tr(v) for v in part.v], [], part.f)
    me.validate(clean_customdata=False)
    for p in me.polygons: p.use_smooth = False
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    cols = []
    for col in part.c: cols += [col[0], col[1], col[2], 1.0]
    ca.data.foreach_set('color', cols)
    me.color_attributes.active_color = ca
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new(name + '_mat'); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes.get('Principled BSDF')
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    if kind == 'glow':
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = .85
    me.materials.append(mat)
    ob['unis_glow'] = kind == 'glow'
    return ob

def build(lid):
    L = LM(lid); LANDMARKS[lid](L); return L

def export_one(lid, out_dir):
    reset_scene()
    L = build(lid)
    obs = [o for o in (make_mesh(L, 'solid', lid), make_mesh(L, 'glow', lid + '_glow')) if o]
    path = os.path.join(out_dir, lid + '.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_extras=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT',
                              export_texcoords=False, export_normals=True, export_tangents=False, export_yup=True,
                              export_animations=False, export_skins=False, export_lights=False, export_cameras=False)
    xs = [v[0] for v in L.solid.v + L.glow.v]; ys = [v[1] for v in L.solid.v + L.glow.v]; zs = [v[2] for v in L.solid.v + L.glow.v]
    return dict(id=lid, tris=L.tris(), kb=round(os.path.getsize(path) / 1024, 1), size=[round(max(xs) - min(xs), 1), round(max(ys) - min(ys), 1), round(max(zs) - min(zs), 1)],
                doc=(LANDMARKS[lid].__doc__ or '').strip())

# ----------------------------------------------------------------- previews (Workbench: fast, vertex colours, outlines)
def preview_setup(res=(640, 480)):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y = res
    sh = sc.display.shading
    sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_object_outline = True; sh.object_outline_color = (0.12, 0.1, 0.14)
    sh.show_backface_culling = True; sh.show_cavity = False; sh.show_shadows = True
    sc.display.shadow_shift = .1
    try: sc.view_settings.view_transform = 'Standard'
    except Exception: pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.color = (0.62, 0.72, 0.82)
    sc.render.film_transparent = False

def add_camera(loc, target, ortho=None, lens=35):
    cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.clip_end = 5000
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    co = bpy.data.objects.new('cam', cam); bpy.context.scene.collection.objects.link(co)
    co.location = Vector(loc); d = Vector(target) - Vector(loc)
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = co
    return co

def ground(size, col='#b8c8a0', at=(0, 0, 0)):
    me = bpy.data.meshes.new('ground'); s = size / 2
    me.from_pydata([(at[0] - s, at[1] - s, -0.02), (at[0] + s, at[1] - s, -0.02), (at[0] + s, at[1] + s, -0.02), (at[0] - s, at[1] + s, -0.02)], [], [(0, 1, 2, 3)])
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c = hex_lin(col); ca.data.foreach_set('color', list(c) + [1] + list(c) + [1] + list(c) + [1] + list(c) + [1])
    ob = bpy.data.objects.new('ground', me); bpy.context.scene.collection.objects.link(ob); return ob

def preview_one(lid, out_dir):
    reset_scene(); preview_setup()
    L = build(lid)
    for k in ('solid', 'glow'): make_mesh(L, k, lid + '_' + k)
    vs = L.solid.v + L.glow.v
    xs = [v[0] for v in vs]; ys = [v[1] for v in vs]; zs = [v[2] for v in vs]
    cx, cz = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2; h = max(ys)
    R = max(max(xs) - min(xs), max(zs) - min(zs), h) * 1.25
    ground(R * 4, at=to_blender((cx, 0, cz)))
    tgt = to_blender((cx, h * .4, cz))
    add_camera(to_blender((cx + R * .75, h * .4 + R * .75, cz + R * 1.05)), tgt, lens=40)
    p = os.path.join(out_dir, lid + '.png'); bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True)
    return p

def overview(spots_path, out_dir):
    """place every landmark at its map position over the land ovals and render top-down + oblique views"""
    data = json.load(open(spots_path))
    K = 0.1
    reset_scene(); preview_setup((1200, 1200))
    ground(200, '#3a5a3a', at=to_blender((100, 0, 100)))
    def oval(x, y, rx, ry, col, z=0.0):
        n = 48; me = bpy.data.meshes.new('oval')
        v = [to_blender((x * K + math.cos(2 * math.pi * i / n) * rx * K, z, y * K + math.sin(2 * math.pi * i / n) * ry * K)) for i in range(n)]
        me.from_pydata(v + [to_blender((x * K, z, y * K))], [], [(n, (i + 1) % n, i) for i in range(n)])
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c = hex_lin(col); ca.data.foreach_set('color', (list(c) + [1]) * (n + 1))
        ob = bpy.data.objects.new('oval', me); bpy.context.scene.collection.objects.link(ob)
    for lid, L in data['lands'].items():
        a = L['area']; oval(a['x'], a['y'], a['rx'], a['ry'], L['ground'], .01)
    pa = data['plaza']; oval(pa['x'], pa['y'], pa['rx'], pa['ry'], '#cfe3b6', .012)
    built = {}
    for s in data['spots']:
        lid = s['id']
        if lid not in LANDMARKS: continue
        if lid not in built: built[lid] = build(lid)
        L = built[lid]
        sc = s.get('scale', 1)
        Ls = LM(lid); Ls.solid.v = [tuple(c * sc for c in v) for v in L.solid.v]; Ls.solid.f = L.solid.f; Ls.solid.c = L.solid.c
        Ls.glow.v = [tuple(c * sc for c in v) for v in L.glow.v]; Ls.glow.f = L.glow.f; Ls.glow.c = L.glow.c
        for k in ('solid', 'glow'): make_mesh(Ls, k, lid + '_' + k, offset=(s['x'] * K, 0, s['y'] * K), yaw=s['rot'])
    for n, (loc, tgt, ortho) in {'overview_top': ((100, 400, 100.01), (100, 0, 100), 190),
                                 'overview_oblique': ((100, 95, 225), (100, 0, 95), None)}.items():
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
        add_camera(to_blender(loc), to_blender(tgt), ortho=ortho, lens=30)
        p = os.path.join(out_dir, n + '.png'); bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True)
        print('wrote', p)

# ----------------------------------------------------------------- main
def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='', help='comma-separated landmark ids')
    ap.add_argument('--previews', default='', help='folder for preview PNGs')
    ap.add_argument('--overview', default='', help='spots JSON from tools/blender/dump_landmarks.mjs (needs --previews)')
    ap.add_argument('--no-export', action='store_true')
    a = ap.parse_args(argv)
    ids = [i for i in a.only.split(',') if i] or list(LANDMARKS)
    os.makedirs(OUT_DIR, exist_ok=True)
    total = 0; rows = []
    for lid in ids:
        if lid not in LANDMARKS: print('unknown landmark', lid); continue
        if not a.no_export:
            info = export_one(lid, OUT_DIR); rows.append(info); total += info['tris']
            print(f"{lid:22s} {info['tris']:6d} tris  {info['kb']:6.1f} KB  size {info['size']}")
        if a.previews:
            os.makedirs(a.previews, exist_ok=True); preview_one(lid, a.previews)
    if rows: print(f"TOTAL {total} triangles in {len(rows)} landmarks")
    if a.overview and a.previews: overview(a.overview, a.previews)

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    main(argv)
