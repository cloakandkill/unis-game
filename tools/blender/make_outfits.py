#!/usr/bin/env python3
"""
EPIC / UNIS — trainer (player) model + outfit pieces generator.

Builds the customisable explorer from the OUTFITS table at the end of
js/data.js (see docs/OUTFITS.md):

  models/player.glb            the body (head, face, hands, skin) + every
                               part marked base: true (the default outfit),
                               rigged, with the Idle / Walk / Throw clips
  models/outfit/<part>.glb     every other part, skinned to the same rig
                               (same bone names) so the game binds it to the
                               player's skeleton at run time
  js/outfit-manifest.js        part id -> file, triangles, size (generated)
  models/outfit/icons/<item>.png  small thumbnails for the customize screen
                               (with --icons)

    python3 tools/blender/make_outfits.py                  # everything (no icons)
    python3 tools/blender/make_outfits.py --only hat_wizard,top_robe
    python3 tools/blender/make_outfits.py --icons          # also render item icons (slow)
    python3 tools/blender/make_outfits.py --previews /tmp/p --looks default,gloom,dragon
    python3 tools/blender/make_models.py --only player     # same as building the base

Colours: every vertex stores a palette slot whose source is
  skin | hair | eyes            the trainer's body colours
  <slot>.main|trim|detail       the colours of the item worn in that slot
so one model serves every colour variant: the game rebuilds the vertex
colours from data.js when it loads the file (see js/outfits.js).

Each part is built from its id by a function in PARTS below (one block
per part). Hair parts are built twice: the full style and a "__cap"
version trimmed for hats with hair: "cap".
"""
import sys, os, json, math, argparse, subprocess, time, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector, Matrix, Euler
import make_models as mm
from make_models import (V, UP, TRS, at, frame_from, cube_sphere, loft, sweep, pillow, catmull, xform, Surface,
                         Palette, Model, decal, star_shape, superellipse, surface_curve, wing_outline, arc_pts,
                         smooth01, lerp, C_MAT, INK, key_anims, action_fcurves, export_glb, setup_preview, hex_lin)

ROOT = mm.ROOT
OUT_DIR = os.path.join(ROOT, 'models')
PIECE_DIR = os.path.join(OUT_DIR, 'outfit')
ICON_DIR = os.path.join(PIECE_DIR, 'icons')
MANIFEST = os.path.join(ROOT, 'js', 'outfit-manifest.js')
TAU = 2 * math.pi

# ======================================================================
# the explorer's proportions (three.js space: y up, facing +z, feet at 0)
# ======================================================================
HC = V((0, 2.0, 0)); HS = (.64, .6, .6)          # head centre + radii (an exact ellipsoid)
HAT_LINE = 1.16                                   # polar angle (from the top) where hats end; capped hair starts here
BONES = [('root', (0, 0, 0), None), ('move', (0, 0, 0), 'root'), ('hips', (0, .72, 0), 'move'),
         ('spine', (0, .8, 0), 'hips'), ('head', (0, 1.55, 0), 'spine'), ('back', (0, 1.42, -.3), 'spine'),
         ('prop', (0, 2.9, 0), 'head'),
         ('leg.L', (.18, .78, 0), 'hips'), ('leg.R', (-.18, .78, 0), 'hips'),
         ('arm.L', (.45, 1.45, 0), 'spine'), ('arm.R', (-.45, 1.45, 0), 'spine')]

def head_pt(th, ph, off=0.0, R=None):
    """point on the head ellipsoid (+off) at polar angle th from the pole and azimuth ph
    (ph = +90 deg is the front). R rotates the pole (default: straight up)."""
    d = V((math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph)))
    if R is not None: d = R @ d
    return V((HC.x + d.x * (HS[0] + off), HC.y + d.y * (HS[1] + off), HC.z + d.z * (HS[2] + off)))

def head_surface():
    hv, hf = cube_sphere(9)
    pts = xform(hv, TRS(tuple(HC), s=HS))
    return pts, hf, Surface(pts, hf, tuple(HC))

def polar_cap(th_max, off, th_min=0.0, n_ph=28, n_th=7, tuck=.03, pos=None):
    """smooth shell around the head between polar angles th_min..th_max(ph) with an inward
    tuck along the lower edge (gives the edge thickness). off(th, ph) = distance off the skin."""
    pos = pos or head_pt
    phs = [TAU * j / n_ph for j in range(n_ph)]
    verts, rows = [], []
    i0 = 0
    if th_min <= 1e-4:
        verts.append(pos(0.0, 0.0, off(0.0, 0.0))); rows.append([0] * n_ph); i0 = 1
    for i in range(i0, n_th + 1):
        row = []
        for ph in phs:
            tm = th_max(ph); th = th_min + (tm - th_min) * i / n_th
            row.append(len(verts)); verts.append(pos(th, ph, off(th, ph)))
        rows.append(row)
    row = []
    for ph in phs:
        row.append(len(verts)); verts.append(pos(th_max(ph), ph, -tuck))
    rows.append(row)
    faces = []
    for k in range(len(rows) - 1):
        A, B = rows[k], rows[k + 1]
        for j in range(n_ph):
            j2 = (j + 1) % n_ph
            if A[j] == A[j2]: faces.append((A[j], B[j2], B[j]))
            else: faces.append((A[j], A[j2], B[j2], B[j]))
    # outward winding (check a face of the first ring against the head centre)
    f = faces[n_ph]; a, b, c = verts[f[0]], verts[f[1]], verts[f[2]]
    if (b - a).cross(c - a).dot((a + b + c) / 3 - HC) < 0: faces = [tuple(reversed(f)) for f in faces]
    return verts, faces

def lathe(profile, n=16, sz=.8, sx=1.0, cz=0.0, samples=None, cap0=True, cap1=True, wobble=None):
    """surface of revolution around +Y from a (y, r) profile (bottom -> top). r = 0 closes a pole.
    wobble(a, y) -> radius multiplier for pleats/bumps."""
    pts = catmull([V((r, y, 0)) for y, r in profile], samples or (len(profile) - 1) * 2 + 1)
    N = len(pts) - 1
    def fn(t):
        p = pts[min(N, int(round(t * N)))]; r = max(0.0, p.x)
        return (0.0, p.y, cz, r * sx, r * sz)
    v, f = loft(fn, n, N, cap0, cap1)
    if wobble:
        for q in v:
            dx, dz = q.x, q.z - cz
            if abs(dx) + abs(dz) < 1e-6: continue
            k = wobble(math.atan2(dz, dx), q.y); q.x = dx * k; q.z = cz + dz * k
    return v, f

def ring(y, rx, rz, tube, cz=0.0, n=6, samples=18, flat=1.0, cy_fn=None):
    """closed tube around the body at height y"""
    pts = [V((math.cos(a) * rx, y + (cy_fn(a) if cy_fn else 0), cz + math.sin(a) * rz)) for a in [TAU * i / 16 for i in range(16)]]
    return sweep(pts, tube, n=n, samples=samples, closed=True, flat=flat)

def blob(c, s, n=3, p=2.0, r=(0, 0, 0)):
    v, f = cube_sphere(n, p); return xform(v, TRS(tuple(c), r, s)), f

def bend_x(verts, k, axis_z=0.0):
    """curl a flat shape around the body: z -= k * x^2"""
    for q in verts: q.z -= k * q.x * q.x
    return verts

def piv(r, p=(0, 2.2, 0)):
    """rotation r (three.js Euler) about point p (hats tilt about the head, not the feet)"""
    return Matrix.Translation(V(p)) @ TRS((0, 0, 0), r) @ Matrix.Translation(-V(p))

def cone_pts(p0, p1, bend=(0, 0, 0)):
    p0, p1 = V(p0), V(p1); return [p0, (p0 + p1) / 2 + V(bend), p1]

# arm / leg paths (shared by the body, sleeves and trousers)
def arm_path(s): return [V((s * .36, 1.5, 0)), V((s * .53, 1.2, .02)), V((s * .6, .99, .04))]
def leg_path(s, top=.84, bottom=.2): return [V((s * .18, top, 0)), V((s * .19, (top + bottom) / 2, 0)), V((s * .19, bottom, 0))]
def arm_at(s, t): return catmull(arm_path(s), 21)[int(round(t * 20))]
def side(s, a, b): return a if s > 0 else b

# torso profile (y, r) for clothes; sz = depth / width
TORSO = [(.8, .41), (.9, .44), (1.05, .46), (1.22, .455), (1.38, .41), (1.5, .33), (1.58, .2), (1.62, 0)]
def torso_r(y):
    for (y0, r0), (y1, r1) in zip(TORSO, TORSO[1:]):
        if y0 <= y <= y1: return lerp(r0, r1, (y - y0) / (y1 - y0))
    return TORSO[0][1] if y < TORSO[0][0] else 0.0
def torso_front(y, sz=.8, extra=0.0): return V((0, y, (torso_r(y) + extra) * sz))

# ======================================================================
# a piece being built: one Model (solid + glow meshes) for one part
# ======================================================================
class Piece:
    def __init__(self, pid, slot, pal, fallback, capped=False, hs=None):
        self.id = pid; self.slot = slot; self.pal = pal; self.fb = fallback; self.capped = capped; self.hs = hs
        self.m = Model(pal)
    def C(self, name, shade=0.0):
        src = name if name in ('skin', 'hair', 'eyes') or name.startswith('#') else '%s.%s' % (self.slot, name)
        return self.pal(src, shade, self.fb.get(src) if not src.startswith('#') else None)
    def add(self, v, f, slot, bone, M=None, glow=False, smooth=True):
        self.m.add(v, f, slot, bone, glow, smooth, M)
    def add_split(self, v, f, face_slot, bone, M=None, glow=False):
        """crisp colour patterns: each face takes the slot of its centre (face_slot(centre)
        in the shape's own coordinates) and colour regions get their own vertices"""
        groups = {}
        for face in f:
            c = sum((v[i] for i in face), V()) / len(face); groups.setdefault(face_slot(c), []).append(face)
        vv = xform(v, M) if M is not None else v
        for sl, fs in groups.items():
            idx = sorted({i for face in fs for i in face}); remap = {o: k for k, o in enumerate(idx)}
            self.m.add([vv[i] for i in idx], [tuple(remap[i] for i in face) for face in fs], sl, bone, glow)
    def mirror(self, build):
        """build(s, bone_side) for s in (+1 left/x+, -1 right)"""
        for s in (1, -1): build(s)

# ======================================================================
# THE BODY (always shown): head, face, ears, neck, hands, bare arms/legs
# ======================================================================
def build_body(P):
    skin = P.C('skin'); hs = P.hs
    head_pts, hf, _ = head_surface()
    P.add(head_pts, hf, skin, 'head')
    # neck
    nv, nf = lathe([(1.36, .17), (1.5, .16), (1.62, .15)], 10, 1.0)
    P.add(nv, nf, skin, 'spine')
    # face
    for s in (1, -1):
        nm = 'eye.L' if s > 0 else 'eye.R'
        p, n = hs.hit(V((s * .25, -.06, 1)))
        decal(P.m, hs, None, .105, .145, P.C('#1e1a24'), nm, offset=.008, bulge=.015, rings=4, segs=18, centre_pt=(p, n),
              slot_fn=lambda u, v: P.C('eyes') if v < -.3 else P.C('#1e1a24'))
        decal(P.m, hs, None, .035, .045, P.C('#ffffff'), nm, offset=.026, rings=1, segs=10, centre_pt=hs.hit((p + V((.03, .045, 0))) - hs.c))
        decal(P.m, hs, None, .016, .02, P.C('#ffffff'), nm, offset=.026, rings=1, segs=8, centre_pt=hs.hit((p + V((-.03, -.05, 0))) - hs.c))
        decal(P.m, hs, V((s * .34, -.14, 1)), .07, .04, P.C('#ff9aa8'), 'head', offset=.006, rings=2, segs=12)
        # brows
        bp, bn = hs.hit(V((s * .26, .14, 1)))
        bc = surface_curve(hs, [(-.06, -.005), (0, .012), (.06, -.005)], bp, bn, .012)
        bv, bf = sweep(bc, .014, n=5, samples=6); P.add(bv, bf, P.C('hair', -.15), 'head')
    p, n = hs.hit(V((0, -.22, 1)))
    sm = surface_curve(hs, [(math.cos(a) * .06, -math.sin(a) * .03) for a in [math.pi * i / 8 for i in range(9)]], p, n, .01)
    mv, mf = sweep(sm, .016, n=5, samples=10); P.add(mv, mf, P.C('#7a3a3a'), 'head')
    for s in (1, -1):
        ev, ef = blob((s * .6, 2.0, 0), (.08, .12, .1)); P.add(ev, ef, skin, 'head')
        ev, ef = blob((s * .63, 2.0, .01), (.035, .06, .05), 3); P.add(ev, ef, P.C('skin', -.12), 'head')
    # bare arms + hands, bare legs (clothes cover them)
    for s in (1, -1):
        arm = 'arm.L' if s > 0 else 'arm.R'
        av, af = sweep(catmull(arm_path(s), 21)[1:], lambda t: (.088 - .01 * t) * (.45 + .55 * smooth01(t / .22)), n=8, samples=8, cap_round=False); P.add(av, af, skin, arm)   # thin where it starts: a thick round end came out of the sleeve at the shoulder
        hv, hf2 = blob((s * .61, .9, .05), (.11, .115, .11)); P.add(hv, hf2, skin, arm)
        tv, tf = sweep([V((s * .56, .94, .1)), V((s * .55, .9, .15))], .04, n=6, samples=3); P.add(tv, tf, skin, arm)   # thumb
        leg = 'leg.L' if s > 0 else 'leg.R'
        lv, lf = sweep(leg_path(s, .82, .14), .1, n=8, samples=5, cap_round=False); P.add(lv, lf, skin, leg)

# ======================================================================
# HAIR  (P.capped = trimmed for a hat: nothing above HAT_LINE, no tall bits)
# ======================================================================
def hairline(front, side_, back):
    """polar angle of the hairline by azimuth: front at ph=90 deg, back at -90 deg"""
    def f(ph):
        s = math.sin(ph)
        return lerp(side_, front, smooth01(s)) if s >= 0 else lerp(side_, back, smooth01(-s))
    return f

def hair_cap(P, th_max, vol=.05, top=.03, n_ph=30, n_th=7, pos=None, bone='head', slot=None, tuck=.03):
    th_min = HAT_LINE - .08 if P.capped else 0.0
    def off(th, ph):
        o = vol * (.55 + .45 * math.cos(min(th, math.pi) * .8)) + top * max(0.0, math.cos(th)) ** 2
        if P.capped: o *= .35 + .65 * smooth01((th - th_min) / .35)
        return o
    v, f = polar_cap(th_max, off, th_min, n_ph, n_th, tuck, pos)
    P.add(v, f, slot if slot is not None else P.C('hair'), bone)

def bangs(front, depth, n, ph0=math.pi / 2, width=1.4, phase=0.0):
    """scalloped fringe added to a hairline (deeper = further down the forehead)"""
    def f(ph):
        d = (ph - ph0 + math.pi) % TAU - math.pi
        if abs(d) > width / 2: return 0.0
        k = 1 - (abs(d) / (width / 2)) ** 2
        return depth * k * (.55 + .45 * math.cos(n * d * 2 + phase))
    return f

def tuft(P, base, direction, length, r0, bend=(0, 0, 0), slot=None, bone='head', n=7):
    d = V(direction).normalized(); b = V(base)
    v, f = sweep([b, b + d * length * .5 + V(bend) * .5, b + d * length + V(bend)], lambda t: r0 * (1 - t) ** .9 + .004, n=n, samples=6)
    P.add(v, f, slot if slot is not None else P.C('hair'), bone)

def hair_short(P):
    base = hairline(1.0, 1.55, 2.05); fr = bangs(0, .3, 3, width=1.9, phase=.6)
    hair_cap(P, lambda ph: base(ph) + fr(ph), vol=.05, top=.05)
    if not P.capped:   # crown tufts
        for x, z, rot in [(-.12, -.05, .5), (.1, -.1, -.4), (0, .12, .1)]:
            p = head_pt(.25, math.atan2(z, x) if abs(x) + abs(z) > 0 else 0, .09)
            tuft(P, p - V((0, .03, 0)), (x * 2 + rot * .3, 1, z * 2), .2, .07, bend=(rot * .1, 0, -.05))
    # side flicks
    for s in (1, -1):
        p = head_pt(1.62, side(s, 0.25, math.pi - .25), .04)
        tuft(P, p, (s * .3, -1, .15), .16, .06, bend=(s * .06, 0, .02))

def hair_bob(P):
    base = hairline(1.08, 1.75, 1.95); fr = bangs(0, .12, 6, width=1.5)
    def pos(th, ph, off):
        k = 1.72
        if th <= k: return head_pt(th, ph, off)
        q = head_pt(k, ph, off); return q + V((q.x - HC.x, 0, q.z - HC.z)) * (th - k) * .25 - V((0, (th - k) * .55, 0))
    hair_cap(P, lambda ph: base(ph) + fr(ph) + (.25 if math.sin(ph) < .6 else .25 * smooth01((.95 - math.sin(ph)) / .35)), vol=.07, top=.04, pos=pos)

def hair_long(P):
    base = hairline(1.05, 1.7, 1.7); fr = bangs(0, .38, 1, ph0=math.pi / 2 + .35, width=1.6)
    def pos(th, ph, off):
        k = 1.7
        if th <= k: return head_pt(th, ph, off)
        q = head_pt(k, ph, off); return q + V((q.x - HC.x, 0, (q.z - HC.z) * .7)) * (th - k) * .18 - V((0, (th - k) * .95, 0))
    def th_max(ph):
        s = math.sin(ph)
        extra = .62 if s < .55 else .62 * smooth01((.92 - s) / .37)    # long down the back and sides, open at the face
        return base(ph) + fr(ph) + extra
    hair_cap(P, th_max, vol=.06, top=.04, pos=pos, n_th=9)

def hair_ponytail(P):
    base = hairline(.92, 1.5, 1.95)
    hair_cap(P, base, vol=.035, top=.02)
    tie = head_pt(1.95, -math.pi / 2, .04)
    tv, tf = ring(0, .1, .1, .035, n=6, samples=12); P.add(xform(tv, TRS(tuple(tie), (math.pi / 2 - .5, 0, 0))), tf, P.C('detail'), 'head')
    pv, pf = sweep([tie + V((0, .02, -.02)), tie + V((0, -.12, -.2)), tie + V((.03, -.42, -.22)), tie + V((.06, -.62, -.12))],
                   lambda t: .13 * math.sin(math.pi * min(1, .25 + t * .8)) ** .6 + .01, n=9, samples=12)
    P.add(pv, pf, P.C('hair'), 'head')

def hair_buzz(P):
    hair_cap(P, hairline(.85, 1.45, 1.95), vol=.026, top=.01)

def hair_curly(P):
    base = hairline(1.05, 1.62, 2.0)
    hair_cap(P, base, vol=.06, top=.04)
    import random
    rnd = random.Random(7); n = 20
    for i in range(n):
        th = math.acos(1 - (i + .5) / n * 1.45)          # spread over the cap
        ph = i * 2.39996 + .3
        if th > base(ph) - .08: continue
        if P.capped and th < HAT_LINE + .02: continue
        r = .12 + rnd.random() * .04
        c = head_pt(th, ph, .06)
        v, f = blob(c, (r, r, r), 3); P.add(v, f, P.C('hair', -rnd.random() * .14), 'head')

def hair_spiky(P):
    base = hairline(1.0, 1.55, 2.0); fr = bangs(0, .32, 2, width=1.3)
    hair_cap(P, lambda ph: base(ph) + fr(ph), vol=.05, top=.03)
    for (th, ph, L) in [(.15, 1.0, .5), (.55, .9, .42), (.55, 2.3, .42), (.6, -.5, .45), (.62, -2.6, .45), (.95, -1.57, .4),
                        (.95, .2, .36), (.95, 2.95, .36), (.4, -1.6, .44)]:
        if P.capped and th < HAT_LINE + .1: continue
        p = head_pt(th, ph, .02); n = (p - HC).normalized()
        tuft(P, p, n + V((0, .55, 0)), L, .14, bend=(0, .05, -.05))
    for s in (-1, 0, 1):   # fringe spikes
        p = head_pt(1.05, math.pi / 2 + s * .32, .05)
        tuft(P, p, (s * .25, -1, .5), .2, .07)

def hair_bun(P):
    hair_cap(P, hairline(.9, 1.5, 1.92), vol=.035, top=.02)
    if not P.capped:
        c = head_pt(.42, -math.pi / 2, .13)
        v, f = blob(c, (.21, .19, .2), 5); P.add(v, f, P.C('hair'), 'head')
        tv, tf = ring(0, .17, .17, .035, n=6, samples=14); P.add(xform(tv, TRS(tuple(head_pt(.42, -math.pi / 2, .05)), (-.42, 0, 0))), tf, P.C('detail'), 'head')
    for s in (1, -1):   # loose strands at the temples
        p = head_pt(1.25, side(s, .55, math.pi - .55), .03)
        tuft(P, p, (s * .1, -1, .1), .26, .045, bend=(s * .04, 0, .03))

def hair_braids(P):
    base = hairline(1.0, 1.6, 1.85)
    def th_max(ph):  # centre parting
        d = abs((ph - math.pi / 2 + math.pi) % TAU - math.pi)
        return base(ph) - (.12 * (1 - d / .25) if d < .25 else 0)
    hair_cap(P, th_max, vol=.045, top=.02)
    for s in (1, -1):
        st = head_pt(1.75, side(s, -.25, math.pi + .25), .03)
        path = catmull([st, st + V((s * .04, -.25, .08)), st + V((s * .02, -.55, .22)), st + V((-s * .02, -.78, .3))], 8)
        for k in range(len(path) - 1):
            a, b = path[k], path[k + 1]; c = (a + b) / 2; d = (b - a)
            r = .095 - k * .006
            v, f = blob(c, (r, d.length * .62, r * .9)); M = at(frame_from(d, V((0, 0, 1))), c)
            P.add(xform(v, M @ Matrix.Translation(-c)), f, P.C('hair', -.06 if k % 2 else 0), 'head')
        end = path[-1]
        v, f = blob(end + V((0, -.03, 0)), (.07, .06, .07), 3); P.add(v, f, P.C('detail'), 'head')
        tuft(P, end + V((0, -.07, 0)), (0, -1, .1), .14, .06)

# ======================================================================
# HATS
# ======================================================================
def dome(P, y0, r0, top, slot, bone='head', rz=.96, cz=-.02, n=20, tilt=-.08, bulge=1.0):
    """hat crown: from the band (y0, r0) up to the top, rounded"""
    h = top - y0
    prof = [(y0, r0), (y0 + h * .35, r0 * 1.01 * bulge), (y0 + h * .7, r0 * .82), (y0 + h * .93, r0 * .42), (top, 0)]
    v, f = lathe(prof, n, rz, cz=cz)
    if callable(slot): P.add_split(v, f, slot, bone, M=piv((tilt, 0, 0)))
    else: P.add(xform(v, piv((tilt, 0, 0))), f, slot, bone)

def hat_explorer(P):
    dome(P, 2.16, .7, 2.76, P.C('main'))
    bv, bf = ring(2.18, .7, .68, .055, cz=-.02, flat=1.5, n=7, samples=30); P.add(bv, bf, P.C('trim', -.28), 'head')
    vv, vf = blob((0, 2.17, .72), (.5, .045, .36), 4); P.add(vv, vf, P.C('trim', -.28), 'head', M=piv((-.22, 0, 0), (0, 2.18, .5)))
    v, f = blob((0, 2.42, .64), (.085, .085, .03), 3); P.add(v, f, P.C('detail'), 'head', M=piv((-.5, 0, 0), (0, 2.42, .64)))
    v, f = blob((0, 2.76, -.06), (.07, .04, .07), 3); P.add(v, f, P.C('trim', -.28), 'head')

def hat_beanie(P):
    dome(P, 2.15, .72, 2.82, P.C('main'), bulge=1.03)
    # ribbed cuff
    for k in range(2):
        bv, bf = ring(2.2 + k * .1, .735 - k * .01, .71 - k * .01, .065, cz=-.02, flat=1.2, n=7, samples=30); P.add(bv, bf, P.C('trim'), 'head')
    v, f = blob((0, 2.86, -.08), (.17, .16, .17), 5); P.add(v, f, P.C('detail'), 'head')

def hat_wizard(P):
    # brim
    bv, bf = lathe([(2.17, .66), (2.2, .98), (2.23, 1.02), (2.26, .98), (2.28, .66)], 24, .95, cz=-.02)
    P.add(bv, bf, P.C('main', -.1), 'head')
    # bent cone
    path = [V((0, 2.25, -.02)), V((0, 2.75, -.06)), V((.05, 3.2, -.2)), V((.32, 3.42, -.42))]
    cv, cf = sweep(path, lambda t: .66 * (1 - t) ** 1.1 + .015, n=18, samples=16, up_hint=(0, 0, 1))
    P.add(cv, cf, P.C('main'), 'head')
    rv, rf = ring(2.36, .58, .56, .055, cz=-.02, flat=1.6, n=7, samples=30); P.add(rv, rf, P.C('trim'), 'head')
    # star on the front of the cone
    sp = catmull(path, 16)[6]
    sv, sf = pillow([(math.cos(a) * (.16 if i % 2 == 0 else .07), math.sin(a) * (.16 if i % 2 == 0 else .07)) for i, a in enumerate([math.pi / 2 + TAU * i / 10 for i in range(10)])], .025, .03)
    P.add(sv, sf, P.C('detail'), 'head', M=TRS((sp.x + .02, sp.y - .05, sp.z + .4), (-.25, 0, .15)), glow=True)
    for (x, y, z, r) in [(-.25, 2.62, .32, .05), (.22, 2.85, .2, .04)]:
        v, f = blob((x, y, z), (r, r, r * .5), 3); P.add(v, f, P.C('detail'), 'head', glow=True)

def hat_tophat(P):
    tilt = piv((-.1, 0, .12), (0, 2.3, 0))
    v, f = lathe([(2.28, .6), (2.5, .57), (2.8, .58), (3.02, .62), (3.06, .5), (3.07, 0)], 20, .95, cz=-.02)
    P.add(v, f, P.C('main'), 'head', M=tilt)
    v, f = lathe([(2.24, .6), (2.27, .9), (2.3, .94), (2.34, .9), (2.33, .6)], 24, .9, cz=-.02,
                 wobble=lambda a, y: 1 + .04 * math.cos(2 * a) if y > 2.25 else 1)
    P.add(v, f, P.C('main', -.12), 'head', M=tilt)
    v, f = ring(2.43, .6, .57, .075, cz=-.02, flat=1.8, n=7, samples=30); P.add(v, f, P.C('trim'), 'head', M=tilt)
    v, f = blob((.38, 2.45, .4), (.09, .08, .04), 3); P.add(v, f, P.C('detail'), 'head', M=tilt)

def hat_viking(P):
    dome(P, 2.14, .72, 2.82, P.C('main'), tilt=-.04)
    v, f = ring(2.18, .74, .72, .07, cz=-.02, flat=1.4, n=7, samples=30); P.add(v, f, P.C('trim'), 'head')
    v, f = sweep([V((0, 2.2, .72)), V((0, 2.55, .62)), V((0, 2.78, .2))], .05, n=6, samples=8, flat=.6); P.add(v, f, P.C('trim'), 'head')
    for a in [TAU * i / 10 for i in range(10)]:
        v, f = blob((math.cos(a) * .79, 2.18, -.02 + math.sin(a) * .77), (.035, .035, .035), 2); P.add(v, f, P.C('main', .3), 'head')
    for s in (1, -1):
        hv, hf = sweep([V((s * .62, 2.42, 0)), V((s * .88, 2.5, .02)), V((s * 1.02, 2.78, .04)), V((s * .98, 3.02, .02))],
                       lambda t: .13 * (1 - t) ** .8 + .01, n=10, samples=12)
        P.add(hv, hf, P.C('detail'), 'head')

def hat_crown(P):
    y0 = 2.5
    v, f = lathe([(y0, .46), (y0 + .05, .48), (y0 + .14, .47), (y0 + .17, .44), (y0 + .1, .42), (y0 + .02, .43)], 22, 1.0, cz=-.04, cap0=False, cap1=False)
    P.add(v, f, P.C('main'), 'head', M=piv((-.08, 0, .08), (0, 2.55, 0)))
    for i in range(7):
        a = TAU * i / 7 + math.pi / 2
        c = V((math.cos(a) * .46, y0 + .2, -.04 + math.sin(a) * .46))
        tuft(P, c - V((0, .06, 0)), (0, 1, 0), .2, .08, slot=P.C('main'), n=6)
        g, gf = blob(c + V((0, .19, 0)), (.045, .045, .045), 2); P.add(g, gf, P.C('main', .2), 'head')
    for i in range(7):
        a = TAU * (i + .5) / 7 + math.pi / 2
        g, gf = blob((math.cos(a) * .48, y0 + .09, -.04 + math.sin(a) * .48), (.05, .05, .03), 3)
        P.add(g, gf, P.C('trim' if i % 2 else 'detail'), 'head', glow=True)

def hat_laurel(P):
    for s in (1, -1):
        for i in range(8):
            a = math.pi / 2 - s * (.35 + i * .33)
            p = head_pt(1.05 + i * .03, a, .07)
            n = (p - HC).normalized()
            lv, lf = pillow([(math.sin(math.pi * t) * .075, t * .26) for t in [k / 8 for k in range(9)]] + [(-math.sin(math.pi * t) * .075, t * .26) for t in [k / 8 for k in range(7, 0, -1)]], .022, .04)
            tang = V((-math.sin(a), 0, math.cos(a))) * s
            M = at(frame_from(tang + V((0, .35 + (i % 2) * .25, 0)), n), p)
            P.add(xform(lv, M @ TRS((0, -.04, 0), (0, 0, s * (.5 if i % 2 else -.3)))), lf, P.C('main', .08 if i % 2 else -.05), 'head')
    v, f = blob(head_pt(1.0, math.pi / 2, .1), (.07, .07, .04), 3); P.add(v, f, P.C('trim'), 'head')
    band = [head_pt(1.08, a, .06) for a in [TAU * i / 20 for i in range(20)]]
    bv, bf = sweep(band, .022, n=5, samples=30, closed=True); P.add(bv, bf, P.C('detail', -.2), 'head')

def hat_halo(P):
    v, f = ring(2.98, .42, .4, .055, cz=-.06, n=8, samples=32); P.add(v, f, P.C('main'), 'head', M=piv((-.12, 0, 0), (0, 2.98, 0)), glow=True)

def hat_propeller(P):
    th = lambda ph: HAT_LINE + .02
    def pos(t, ph, off): return head_pt(t, ph, off + .07)
    def slot(c):
        a = math.atan2(c.z + .02, c.x); return P.C('main') if int((a + math.pi) / (TAU / 6)) % 2 == 0 else P.C('trim')
    dome(P, 2.15, .72, 2.8, slot, bulge=1.02)
    vv, vf = blob((0, 2.17, .72), (.44, .04, .3), 4); P.add(vv, vf, P.C('detail'), 'head', M=piv((-.2, 0, 0), (0, 2.18, .5)))
    sv, sf = lathe([(2.74, .045), (2.95, .04)], 8, 1.0, cz=-.06); P.add(sv, sf, P.C('detail', -.3), 'head')
    v, f = blob((0, 2.97, -.06), (.07, .05, .07), 3); P.add(v, f, P.C('detail'), 'prop')
    for s in (1, -1):
        bv, bf = pillow([(math.cos(a) * .3, math.sin(a) * .08) for a in [TAU * i / 16 for i in range(16)]], .02, .05)
        P.add(xform(bv, TRS((s * .32, 2.97, -.06), (math.pi / 2, 0, s * .25))), bf, P.C('detail'), 'prop')

def hat_furhood(P):
    R = Matrix.Rotation(-math.pi / 2, 3, 'X')      # pole at the back of the head
    def pos(th, ph, off): return head_pt(th, ph, off, R)
    opening = lambda ph: math.pi - .92 - .12 * math.sin(ph) ** 2
    def off(th, ph): return .1 + .05 * math.sin(th)
    v, f = polar_cap(opening, off, 0.0, 30, 8, .03, pos)
    P.add(v, f, P.C('main'), 'head')
    rim = [head_pt(opening(ph), ph, .12, R) for ph in [TAU * i / 20 for i in range(20)]]
    rv, rf = sweep(rim, lambda t: .1 + .025 * math.sin(t * TAU * 7), n=8, samples=40, closed=True); P.add(rv, rf, P.C('trim'), 'head')
    v, f = lathe([(1.45, .62), (1.62, .58), (1.82, .48)], 20, .85, cz=-.12); P.add(v, f, P.C('main', -.08), 'spine')
    for s in (1, -1):   # little round ears on top of the hood (the pole of R is the back of the head, so these use plain up)
        q = head_pt(.62, side(s, 0, math.pi), .16); v, f = blob(q, (.15, .15, .08), 4); P.add(v, f, P.C('main'), 'head')
        v, f = blob(q + V((0, .01, .05)), (.09, .095, .05), 3); P.add(v, f, P.C('detail'), 'head')

def hat_headphones(P):
    band = [V((math.sin(a) * .76, 2.02 + math.cos(a) * .72, .0)) for a in [-1.45 + 2.9 * i / 10 for i in range(11)]]
    bv, bf = sweep(band, .05, n=7, samples=18, flat=.7); P.add(bv, bf, P.C('main'), 'head')
    for s in (1, -1):
        cv, cf = lathe([(-.1, .2), (-.05, .22), (.07, .2), (.1, 0)], 16, 1.0)
        P.add(xform(cv, TRS((s * .72, 2.0, 0), (0, 0, -s * math.pi / 2))), cf, P.C('main'), 'head')
        pv, pf = ring(0, .16, .16, .055, n=7, samples=16); P.add(xform(pv, TRS((s * .64, 2.0, 0), (0, 0, s * math.pi / 2))), pf, P.C('trim'), 'head')
        dv, df = blob((s * .83, 2.0, 0), (.02, .08, .08), 3); P.add(dv, df, P.C('detail'), 'head', glow=True)

def hat_batears(P):
    band = [head_pt(.95, math.pi / 2 + .0 * 0, .05) for _ in range(0)]
    band = [V((math.sin(a) * .69, 2.02 + math.cos(a) * .66, .08)) for a in [-1.5 + 3.0 * i / 10 for i in range(11)]]
    bv, bf = sweep(band, .04, n=6, samples=18, flat=.6); P.add(bv, bf, P.C('main'), 'head')
    for s in (1, -1):
        outline = [(0, 0), (.34, .02), (.3, .3), (.22, .2), (.17, .56), (.06, .36), (-.08, .48)]
        ov, of = pillow(outline, .03, .06)
        M = TRS((s * .36, 2.58, .1), (0, 0, s * -.45)) @ Matrix.Diagonal((s, 1, 1, 1))
        ov = xform(ov, M); of = of if s > 0 else [tuple(reversed(x)) for x in of]
        P.add(ov, of, P.C('main'), 'head')
        iv, if_ = pillow([(0.04, .05), (.24, .06), (.2, .24), (.15, .17), (.12, .38), (.05, .27)], .02, .04)
        iv = xform(iv, M @ TRS((0, 0, .025))); if_ = if_ if s > 0 else [tuple(reversed(x)) for x in if_]
        P.add(iv, if_, P.C('trim'), 'head')

# ======================================================================
# FACE
# ======================================================================
def eye_spot(P, s, fwd=.07):
    p, n = P.hs.hit(V((s * .25, -.04, 1))); return p + n * fwd, n

def strap(P, pts, r, slot, off=None, n=5, samples=40):
    """a band, cord or glasses arm that follows the head: wherever the curve through pts would sink into
    the skin it is lifted to `off` above it, so it never breaks up into dashes"""
    off = r * .6 if off is None else off; out = []
    for q in catmull(pts, samples):
        d = q - HC; k = math.sqrt(sum((d[i] / (HS[i] + off)) ** 2 for i in range(3))); out.append(HC + d / k if k < 1 else q)
    v, f = sweep(out, r, n=n, samples=samples); P.add(v, f, slot, 'head')

def frames(P, shape_pts, slot, fwd=.07, tube=.022, lens=None, lens_slot=None, glow_lens=False):
    for s in (1, -1):
        p, n = eye_spot(P, s, fwd)
        M = at(frame_from(V((0, 1, 0)), V((s * .18, 0, 1))), p)
        pts = [M @ V((x, y, 0)) for x, y in shape_pts]
        v, f = sweep(pts, tube, n=6, samples=len(pts) * 2, closed=True); P.add(v, f, slot, 'head')
        if lens:
            lv, lf = pillow(lens, .012, .06); P.add(xform(lv, M), lf, lens_slot, 'head', glow=glow_lens)
    # bridge + arms to the ears
    a, _ = eye_spot(P, 1, fwd); b, _ = eye_spot(P, -1, fwd)
    v, f = sweep([a - V((.13, -.02, 0)), V((0, a.y + .04, a.z + .02)), b + V((.13, .02, 0))], tube * .8, n=5, samples=8); P.add(v, f, slot, 'head')
    for s in (1, -1):
        p, _ = eye_spot(P, s, fwd)
        strap(P, [p + V((s * .13, .02, -.03)), V((s * .56, p.y + .035, .34)), V((s * .64, p.y + .03, .1)), V((s * .64, p.y - .02, -.08))], tube * .75, slot, samples=16)

def face_glasses(P):
    frames(P, [(math.cos(a) * .13, math.sin(a) * .12) for a in [TAU * i / 14 for i in range(14)]], P.C('main'))

def face_shades(P):
    sh = [(math.cos(a) * .16 * (1 if math.cos(a) * 1 > -2 else 1), math.sin(a) * .11 - (.03 if math.sin(a) < 0 else 0)) for a in [TAU * i / 16 for i in range(16)]]
    frames(P, sh, P.C('main'), tube=.026, lens=sh, lens_slot=P.C('detail'))

def face_starshades(P):
    st = [(math.cos(a) * (.19 if i % 2 == 0 else .09), math.sin(a) * (.19 if i % 2 == 0 else .09)) for i, a in enumerate([math.pi / 2 + TAU * i / 10 for i in range(10)])]
    frames(P, st, P.C('main'), tube=.022, lens=st, lens_slot=P.C('detail'))
    for s in (1, -1):
        p, n = eye_spot(P, s, .09)
        v, f = blob(p + V((s * .08, .12, 0)), (.03, .03, .015), 2); P.add(v, f, P.C('trim'), 'head', glow=True)

def face_pixelshades(P):
    y = eye_spot(P, 1)[0].y; z = eye_spot(P, 1)[0].z + .03
    px = .055
    cells = [(-5, 1), (-4, 1), (-3, 1), (-2, 1), (-1, 1), (0, 1), (1, 1), (2, 1), (3, 1), (4, 1), (5, 1),
             (-5, 0), (-4, 0), (-3, 0), (-2, 0), (2, 0), (3, 0), (4, 0), (5, 0), (-4, -1), (-3, -1), (3, -1), (4, -1), (-1, 0), (0, 0), (1, 0)]
    for (cx, cy) in cells:
        x = cx * px + (px / 2 if cx > 0 else -px / 2 if cx < 0 else 0)
        v, f = blob((cx * px, y + cy * px, z - abs(cx) * .006), (px * .52, px * .52, .03), 1, p=6.0)
        P.add(v, f, P.C('main'), 'head', smooth=False)
    for cx in (-4, 3):
        v, f = blob((cx * px, y, z + .02), (px * .3, px * .3, .015), 1, p=6.0); P.add(v, f, P.C('detail'), 'head', smooth=False)
    for s in (1, -1):
        strap(P, [V((s * .29, y + .055, z - .02)), V((s * .5, y + .055, .43)), V((s * .65, y + .05, .1)), V((s * .64, y + .02, -.08))], .02, P.C('main'), samples=16)

def face_monocle(P):
    p, n = eye_spot(P, -1, .07)
    M = at(frame_from(V((0, 1, 0)), V((-.18, 0, 1))), p)
    pts = [M @ V((math.cos(a) * .15, math.sin(a) * .15, 0)) for a in [TAU * i / 16 for i in range(16)]]
    v, f = sweep(pts, .024, n=6, samples=32, closed=True); P.add(v, f, P.C('main'), 'head')
    lv, lf = pillow([(math.cos(a) * .14, math.sin(a) * .14) for a in [TAU * i / 16 for i in range(16)]], .006, .05)
    P.add(xform(lv, M), lf, P.C('#dff4ff'), 'head')
    chain = [pts[12], pts[12] + V((-.06, -.2, .04)), V((-.2, 1.55, .5)), V((-.12, 1.42, .42))]
    cv, cf = sweep(chain, .012, n=4, samples=14); P.add(cv, cf, P.C('trim'), 'head')

def face_eyepatch(P):
    p, n = eye_spot(P, 1, .03)
    M = at(frame_from(V((0, 1, 0)), n), p)
    pv, pf = pillow([(math.cos(a) * .17, math.sin(a) * .14 - (.03 if math.sin(a) < 0 else 0)) for a in [TAU * i / 18 for i in range(18)]], .025, .05)
    P.add(xform(pv, M), pf, P.C('main'), 'head')
    # one cord all the way round: from the patch up over the brow on the other side, round the back and home below the ear
    strap(P, [head_pt(th, ph, .025) for th, ph in [(1.5, 1.2), (1.13, 1.6), (.98, 2.3), (1.0, 3.0), (1.2, 3.9), (1.5, 4.7), (1.68, 5.5), (1.72, 6.3), (1.68, 6.9), (1.6, 7.4)]], .022, P.C('trim'), samples=60)

def face_stickers(P):
    hs = P.hs
    for (x, y, r, sl) in [(.36, -.2, .07, 'main'), (.46, -.06, .04, 'detail'), (-.38, -.2, .06, 'main'), (-.3, -.32, .035, 'detail')]:
        decal(P.m, hs, V((x, y, 1)), r, r, P.C(sl), 'head', offset=.01, bulge=.006, rings=2, segs=20, shape=star_shape(5, .45))

# ======================================================================
# TOPS
# ======================================================================
def skirt_bones(verts, y_top=.76, bone='spine', full=.16):
    """long garments: below y_top each vertex partly follows the leg on its side (fully once it is
    `full` to the side and well below the hips), so the skirt swings with each step instead of the
    legs poking through it. Returns blended weights written 'leg.L:0.7|hips:0.3'."""
    out = []
    for v in verts:
        if v.y >= y_top: out.append(bone); continue
        w = .7 * smooth01((y_top - v.y) / .3) * min(1.0, abs(v.x) / full)   # .7: the hem swings a bit less than the leg
        leg = 'leg.L' if v.x > 0 else 'leg.R'
        out.append(f'{leg}:{w:.3f}|hips:{1 - w:.3f}' if w < .999 else leg)
    return out

def torso(P, prof=None, slot=None, sz=.8, wobble=None, bone='spine', n=20, cz=0.0, skirt=None):
    v, f = lathe(prof or TORSO, n, sz, wobble=wobble, cz=cz)
    P.add(v, f, slot if slot is not None else P.C('main'), skirt_bones(v, skirt, bone) if skirt else bone)

def sleeves(P, t_end=1.0, r0=.125, r1=.112, slot=None, cuff=None, flare=0.0, bumps=0, cuff_r=None):
    for s in (1, -1):
        arm = 'arm.L' if s > 0 else 'arm.R'
        path = catmull(arm_path(s), 21)[:int(round(t_end * 20)) + 1]
        def rad(t):
            r = lerp(r0, r1, t * t_end) + flare * smooth01((t - .5) / .5)
            if bumps: r += .018 * abs(math.sin(t * math.pi * bumps))
            return r
        v, f = sweep(path, rad, n=10, samples=max(4, int(t_end * 10)), cap_round=False)
        P.add(v, f, slot if slot is not None else P.C('main'), arm)
        if cuff is not None:
            a, b = path[-3], path[-1]; d = (b - a).normalized()
            cr = cuff_r or (rad(1) + .012)
            cv, cf = sweep([b - d * .055, b + d * .005], cr, n=10, samples=3, cap_round=False); P.add(cv, cf, cuff, arm)

def hem(P, y, r_extra, slot, tube=.04, flat=1.3, sz=.8):
    r = torso_r(y) + r_extra; v, f = ring(y, r, r * sz, tube, flat=flat); P.add(v, f, slot, 'spine')

def collar(P, slot, y=1.53, rx=.27, rz=.24, tube=.05, flat=1.4):
    v, f = ring(y, rx, rz, tube, flat=flat); P.add(v, f, slot, 'spine')

def top_jacket(P):
    torso(P, [(.78, .43)] + TORSO[1:])
    sleeves(P, cuff=P.C('trim', -.25))
    hem(P, .8, .015, P.C('trim', -.25))
    collar(P, P.C('trim', -.25))
    zv, zf = sweep([torso_front(1.5, extra=.01), torso_front(1.15, extra=.02), torso_front(.82, extra=.03)], .02, n=5, samples=8); P.add(zv, zf, P.C('detail'), 'spine')
    for s in (1, -1):
        pv, pf = pillow([(-.1, -.07), (.1, -.07), (.1, .07), (-.1, .07)], .025, .04)
        p = torso_front(.98, extra=.0); P.add(xform(pv, TRS((s * .2, .98, p.z - .03), (0, s * .45, 0))), pf, P.C('main', -.12), 'spine')
    # faction badge on the chest
    v, f = blob((.2, 1.32, torso_front(1.32).z - .01), (.07, .07, .03), 3, r=(0, .4, 0)); P.add(v, f, P.C('detail'), 'spine')

def top_hoodie(P):
    torso(P, [(.76, .45)] + [(y, r + .01) for y, r in TORSO[1:]])
    sleeves(P, r0=.13, r1=.12, cuff=P.C('trim'))
    hem(P, .79, .02, P.C('trim'), tube=.05)
    hv, hf = blob((0, 1.62, -.26), (.4, .2, .2), 5, r=(.35, 0, 0)); P.add(hv, hf, P.C('main', -.08), 'spine')
    hv, hf = ring(1.56, .29, .26, .07, flat=1.3); P.add(hv, hf, P.C('main', -.04), 'spine')
    pv, pf = pillow([(-.22, -.11), (.22, -.11), (.17, .1), (-.17, .1)], .03, .05)
    p = torso_front(.98); P.add(xform(pv, TRS((0, .97, p.z + .0))), pf, P.C('main', -.1), 'spine')
    for s in (1, -1):
        sv, sf = sweep([V((s * .09, 1.52, .25)), V((s * .1, 1.38, .34)), V((s * .11, 1.27, .37))], .018, n=5, samples=6); P.add(sv, sf, P.C('detail'), 'spine')

def top_tee(P):
    torso(P, [(.8, .44)] + [(y, r + .005) for y, r in TORSO[1:]])
    sleeves(P, t_end=.42, r0=.14, r1=.135, cuff=P.C('trim'))
    collar(P, P.C('trim'), tube=.04, flat=1.2)
    v, f = pillow([(math.cos(a) * .12, math.sin(a) * .12) for a in [TAU * i / 5 + math.pi / 2 if i % 1 == 0 else 0 for i in range(5)]], .02, .04)
    st = [(math.cos(a) * (.13 if i % 2 == 0 else .055), math.sin(a) * (.13 if i % 2 == 0 else .055)) for i, a in enumerate([math.pi / 2 + TAU * i / 10 for i in range(10)])]
    v, f = pillow(st, .018, .03); P.add(xform(v, TRS(tuple(torso_front(1.18, extra=.01) + V((0, 0, .012))))), f, P.C('detail'), 'spine')

def top_sweater(P):
    def slot(c):
        a = math.atan2(c.z, c.x); zig = 1.2 + .035 * (1 if int((a + math.pi) / (TAU / 24)) % 2 else -1)
        if abs(c.y - zig) < .05: return P.C('trim')
        if abs(c.y - 1.2) < .12: return P.C('detail')
        return P.C('main')
    v, f = lathe([(.78, .45)] + [(y, r + .015) for y, r in TORSO[1:]], 24, .8, samples=29); P.add_split(v, f, slot, 'spine')
    sleeves(P, r0=.135, r1=.125, cuff=P.C('trim'))
    hem(P, .8, .025, P.C('trim'), tube=.055)
    collar(P, P.C('trim'), y=1.55, tube=.065, flat=1.6)

def top_puffer(P):
    prof = [(.78, .47), (.85, .5), (.95, .47), (1.05, .52), (1.15, .49), (1.25, .53), (1.35, .48), (1.45, .44), (1.55, .3), (1.62, 0)]
    torso(P, prof, sz=.82)
    sleeves(P, r0=.15, r1=.14, bumps=4, cuff=P.C('trim'))
    collar(P, P.C('main', -.08), y=1.56, rx=.31, rz=.28, tube=.09, flat=1.6)
    zv, zf = sweep([V((0, 1.55, .38)), V((0, 1.15, .44)), V((0, .82, .4))], .018, n=5, samples=8); P.add(zv, zf, P.C('trim'), 'spine')
    v, f = blob((.24, 1.3, .38), (.06, .06, .02), 2, r=(0, .5, 0)); P.add(v, f, P.C('detail'), 'spine')

def top_robe(P):
    prof = [(.22, .68), (.42, .6), (.7, .5), (1.0, .465), (1.2, .46), (1.38, .41), (1.5, .33), (1.58, .2), (1.62, 0)]
    torso(P, prof, sz=.85, n=24, skirt=.76)
    sleeves(P, r0=.13, r1=.12, flare=.08, cuff=P.C('trim'), cuff_r=.215)
    # open front trim
    def fz(y, extra=.02):
        for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
            if y0 <= y <= y1: return (lerp(r0, r1, (y - y0) / (y1 - y0)) + extra) * .85
        return .4
    for s in (1, -1):
        pts = [V((s * .06 * (1 + (1.5 - y) * .35), y, fz(y) - .02)) for y in (1.52, 1.2, .9, .6, .3, .24)]
        v, f = sweep(pts, .04, n=5, samples=12, flat=.5); P.add(v, f, P.C('trim'), skirt_bones(v))
    v, f = ring(.22, .69, .59, .045, flat=1.2, samples=24); P.add(v, f, P.C('trim'), skirt_bones(v))
    v, f = ring(.98, .48, .41, .04); P.add(v, f, P.C('detail', -.1), 'spine')
    collar(P, P.C('trim'), y=1.55, rx=.3, rz=.27, tube=.06)
    for s in (1, -1):   # stars on the robe
        p = V((s * .3, .55, fz(.55) - .02))
        st = [(math.cos(a) * (.07 if i % 2 == 0 else .03), math.sin(a) * (.07 if i % 2 == 0 else .03)) for i, a in enumerate([math.pi / 2 + TAU * i / 10 for i in range(10)])]
        sv, sf = pillow(st, .012, .02); sv = xform(sv, TRS(tuple(p), (0, s * .35, 0))); P.add(sv, sf, P.C('detail'), skirt_bones(sv))

def top_tunic(P):
    prof = [(.5, .52), (.62, .5), (.8, .46), (1.0, .465)] + [(y, r + .005) for y, r in TORSO[3:]]
    torso(P, prof, n=22, wobble=lambda a, y: 1 + (.035 * math.cos(a * 10) if y < .75 else 0))
    sleeves(P, cuff=P.C('trim'))
    v, f = ring(.9, .47, .39, .055, flat=1.5); P.add(v, f, P.C('trim'), 'spine')
    v, f = blob((0, .9, .42), (.09, .07, .03), 3, p=4); P.add(v, f, P.C('detail', -.3), 'spine')
    v, f = ring(1.54, .32, .28, .1, flat=1.0); P.add(v, f, P.C('detail'), 'spine')
    for a in [TAU * i / 9 for i in range(9)]:
        b, bf = blob((math.cos(a) * .33, 1.56, math.sin(a) * .29), (.08, .06, .08), 2); P.add(b, bf, P.C('detail', -.05), 'spine')

def top_tailcoat(P):
    torso(P, [(.82, .44)] + [(y, r + .01) for y, r in TORSO[1:]])
    sleeves(P, cuff=P.C('detail'))
    # shirt front + lapels
    sv, sf = pillow([(-.13, 0), (.13, 0), (0, -.36)], .02, .04); P.add(xform(sv, TRS(tuple(torso_front(1.55) + V((0, 0, -.04))), (-.25, 0, 0))), sf, P.C('detail'), 'spine')
    for s in (1, -1):
        lv, lf = pillow([(0, 0), (s * .16, .02), (s * .1, -.2), (s * .02, -.42)], .02, .04)
        lf = lf if s > 0 else [tuple(reversed(x)) for x in lf]
        P.add(xform(lv, TRS((s * .07, 1.53, torso_front(1.4).z + .02), (-.2, s * .3, 0))), lf, P.C('trim'), 'spine')
        b, bf = blob((s * .08, 1.02, torso_front(1.02).z + .015), (.03, .03, .02), 2); P.add(b, bf, P.C('trim'), 'spine')
        b, bf = blob((s * .08, .9, torso_front(.9).z + .015), (.03, .03, .02), 2); P.add(b, bf, P.C('trim'), 'spine')
        # tails
        tv, tf = pillow([(-.13, 0), (.13, 0), (.1, -.62), (-.04, -.7)], .03, .05)
        tv = bend_x(tv, .4); tf = tf if s > 0 else tf
        P.add(xform(tv, TRS((s * .17, .95, -.33), (.12, math.pi + s * .35, 0))), tf, P.C('main', -.05), 'spine')
    hem(P, .83, .015, P.C('main', -.15))

def top_toga(P):
    prof = [(.6, .46), (.7, .47), (.85, .47), (1.0, .47)] + [(y, r + .005) for y, r in TORSO[3:]]
    torso(P, prof, n=22, wobble=lambda a, y: 1 + .03 * math.cos(a * 14) * smooth01((.95 - y) / .3))
    # one draped sleeve (left), right shoulder bare
    for s in (1,):
        arm = 'arm.L'
        path = catmull(arm_path(s), 21)[:9]
        v, f = sweep(path, lambda t: .14 + .02 * t, n=10, samples=5, cap_round=False); P.add(v, f, P.C('main'), arm)
    sash = [V((.3, 1.56, .14)), V((.15, 1.4, .38)), V((-.12, 1.05, .4)), V((-.38, .82, .28)), V((-.44, .9, -.05)), V((-.1, 1.25, -.4)), V((.28, 1.52, -.22))]
    v, f = sweep(sash, .07, n=6, samples=28, flat=.35); P.add(v, f, P.C('trim'), 'spine')
    v, f = ring(.61, .465, .385, .03, flat=1.0, samples=24); P.add(v, f, P.C('detail'), 'spine')
    v, f = blob((.3, 1.56, .14), (.06, .06, .04), 3); P.add(v, f, P.C('detail', .2), 'spine')

def top_pixeltee(P):
    def slot(c):
        if c.y > 1.0: return P.C('main')
        cx, cy = int(math.floor((math.atan2(c.z, c.x) + math.pi) / (TAU / 16))), int(math.floor(c.y / .09))
        return P.C('trim') if (cx + cy) % 2 == 0 else P.C('main')
    v, f = blob((0, 1.15, 0), (.47, .42, .37), 6, p=5.0); P.add_split(v, f, slot, 'spine')
    for s in (1, -1):
        arm = 'arm.L' if s > 0 else 'arm.R'
        a, b = arm_at(s, 0), arm_at(s, .45); c = (a + b) / 2; d = b - a
        sv, sf = blob(c, (.15, d.length * .6, .14), 3, p=5.0)
        P.add(xform(sv, at(frame_from(d), c) @ Matrix.Translation(-c)), sf, P.C('main'), arm)
    heart = [(0, -.1), (-.12, .02), (-.12, .08), (-.06, .12), (0, .07), (.06, .12), (.12, .08), (.12, .02)]
    hv, hf = pillow(heart, .02, .03); P.add(xform(hv, TRS((0, 1.28, .37))), hf, P.C('detail'), 'spine', smooth=False)
    collar(P, P.C('trim'), y=1.55, tube=.04)

# ======================================================================
# BOTTOMS
# ======================================================================
PELVIS = [(.5, .3), (.58, .38), (.72, .42), (.88, .43), (.98, .4)]
def pelvis(P, slot=None, prof=None):
    v, f = lathe(prof or PELVIS, 18, .82); P.add(v, f, slot if slot is not None else P.C('main'), 'hips')

def legs(P, bottom=.2, r0=.15, r1=.135, slot=None, cuff=None, top=.84, flare=0.0):
    for s in (1, -1):
        leg = 'leg.L' if s > 0 else 'leg.R'
        v, f = sweep(leg_path(s, top, bottom), lambda t: lerp(r0, r1, t) + flare * t * t, n=10, samples=6, cap_round=False)
        P.add(v, f, slot if slot is not None else P.C('main'), leg)
        if cuff is not None:
            cv, cf = sweep([V((s * .19, bottom + .06, 0)), V((s * .19, bottom - .005, 0))], r1 + flare + .015, n=10, samples=3, cap_round=False); P.add(cv, cf, cuff, leg)

def belt(P, slot, buckle=None, y=.74):
    v, f = ring(y, .43, .36, .04, flat=1.4, samples=24); P.add(v, f, slot, 'hips')
    if buckle is not None:
        b, bf = blob((0, y, .38), (.07, .055, .03), 3, p=4); P.add(b, bf, buckle, 'hips')

def bottoms_trousers(P):
    pelvis(P); legs(P, cuff=P.C('main', -.15))
    belt(P, P.C('trim'), P.C('detail'))
    for s in (1, -1):
        leg = 'leg.L' if s > 0 else 'leg.R'
        pv, pf = pillow([(-.08, -.09), (.08, -.09), (.08, .08), (-.08, .08)], .025, .04)
        P.add(xform(pv, TRS((s * .31, .55, .02), (0, s * math.pi / 2, 0))), pf, P.C('main', -.12), leg)

def bottoms_shorts(P):
    pelvis(P); legs(P, bottom=.5, r0=.16, r1=.165, cuff=P.C('trim'))
    belt(P, P.C('trim', -.1), P.C('detail'))

def bottoms_skirt(P):
    pelvis(P)
    v, f = lathe([(.42, .6), (.5, .57), (.7, .5), (.86, .45), (.96, .42), (.99, 0)], 28, .85,
                 wobble=lambda a, y: 1 + .045 * math.cos(a * 14) * smooth01((.88 - y) / .4))
    P.add_split(v, f, lambda c: P.C('main') if (int((math.atan2(c.z, c.x) + math.pi) / (TAU / 14) + .5) % 2 == 0 or c.y > .9) else P.C('main', -.1), 'hips')
    v, f = ring(.44, .62, .52, .03, flat=1.0, cy_fn=lambda a: .012 * math.cos(a * 14)); P.add(v, f, P.C('trim'), 'hips')
    belt(P, P.C('trim'), None, y=.92)

def bottoms_stripes(P):
    pelvis(P, P.C('main'), [(.58, .42), (.64, .45), (.76, .44), (.88, .43), (.98, .4)])
    v, f = ring(.59, .43, .36, .04, cy_fn=lambda a: .02 * math.cos(a * 10)); P.add(v, f, P.C('trim'), 'hips')
    for s in (1, -1):
        leg = 'leg.L' if s > 0 else 'leg.R'
        v, f = sweep(leg_path(s, .8, .17), .112, n=10, samples=24, cap_round=False)
        P.add_split(v, f, lambda c: P.C('trim') if int((c.y - .17) / .075) % 2 else P.C('main'), leg)

def bottoms_furpants(P):
    pelvis(P); legs(P, r0=.155, r1=.145)
    belt(P, P.C('detail'), P.C('trim', -.3))
    for s in (1, -1):
        leg = 'leg.L' if s > 0 else 'leg.R'
        for y in (.32, .5):
            v, f = ring(0, .17, .17, .045, n=6, samples=20); P.add(xform(v, TRS((s * .19, y, 0))), f, P.C('trim'), leg)
        cross = [V((s * .19 + math.cos(a) * .158, .22 + a / TAU * .1, math.sin(a) * .158)) for a in [i * .5 for i in range(16)]]
        v, f = sweep(cross, .014, n=4, samples=26); P.add(v, f, P.C('detail'), leg)

# ======================================================================
# SHOES (one per leg bone)
# ======================================================================
def each_foot(P, build):
    for s in (1, -1): build(s, 'leg.L' if s > 0 else 'leg.R')

def shoes_boots(P):
    def b(s, leg):
        v, f = blob((s * .19, .12, .07), (.165, .12, .25), 4); P.add(v, f, P.C('main'), leg)
        v, f = lathe([(.1, .16), (.25, .155), (.36, .16), (.38, 0)], 12, 1.0); P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('main'), leg)
        v, f = ring(0, .165, .165, .035, n=6, samples=16); P.add(xform(v, TRS((s * .19, .36, 0))), f, P.C('trim'), leg)
        v, f = blob((s * .19, .03, .06), (.17, .035, .26), 3); P.add(v, f, P.C('trim', -.2), leg)
        for k in range(3):
            v, f = blob((s * .19, .18 + k * .055, .14 + k * .0), (.06, .012, .02), 2); P.add(v, f, P.C('detail'), leg)
    each_foot(P, b)

def shoes_sneakers(P):
    def b(s, leg):
        v, f = blob((s * .19, .13, .08), (.16, .12, .25), 4); P.add(v, f, P.C('main'), leg)
        v, f = blob((s * .19, .045, .08), (.175, .05, .27), 4); P.add(v, f, P.C('trim'), leg)
        v, f = blob((s * .19, .1, .28), (.12, .07, .07), 3); P.add(v, f, P.C('trim'), leg)
        band = [V((s * .19 + math.cos(a) * .168, .13 + .04 * math.sin(a), .06 + math.sin(a) * .255)) for a in [TAU * i / 14 for i in range(14)]]
        v, f = sweep(band, .025, n=5, samples=16, closed=True, flat=.5); P.add(v, f, P.C('detail'), leg)
        v, f = lathe([(.12, .15), (.22, .14), (.26, 0)], 12, 1.0); P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('main'), leg)
        for k in range(2):
            v, f = blob((s * .19, .2 + k * .045, .17), (.06, .012, .02), 2); P.add(v, f, P.C('trim'), leg)
    each_foot(P, b)

def shoes_sandals(P):
    def b(s, leg):
        v, f = blob((s * .19, .1, .08), (.13, .09, .22), 4); P.add(v, f, P.C('skin'), leg)
        v, f = blob((s * .19, .025, .08), (.16, .03, .26), 3); P.add(v, f, P.C('main'), leg)
        for z in (.18, .02):
            st = [V((s * .19 + math.cos(a) * .14, .1 + math.sin(a) * .1, z)) for a in [math.pi * i / 6 for i in range(7)]]
            v, f = sweep(st, .022, n=5, samples=10, flat=.5); P.add(v, f, P.C('trim'), leg)
        cross = [V((s * .19 + math.cos(a) * .115, .2 + a / TAU * .1, math.sin(a) * .115)) for a in [i * .5 for i in range(14)]]
        v, f = sweep(cross, .016, n=4, samples=24); P.add(v, f, P.C('detail'), leg)
    each_foot(P, b)

def shoes_furboots(P):
    def b(s, leg):
        v, f = blob((s * .19, .12, .07), (.175, .125, .26), 4); P.add(v, f, P.C('main'), leg)
        v, f = lathe([(.1, .175), (.25, .17), (.34, .175), (.36, 0)], 12, 1.0); P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('main'), leg)
        cuff = [V((math.cos(a) * .19, .38, math.sin(a) * .19)) for a in [TAU * i / 12 for i in range(12)]]
        v, f = sweep(cuff, lambda t: .07 + .02 * math.sin(t * TAU * 6), n=7, samples=36, closed=True); P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('trim'), leg)
        v, f = blob((s * .19, .03, .06), (.18, .035, .27), 3); P.add(v, f, P.C('detail'), leg)
    each_foot(P, b)

def shoes_pointy(P):
    def b(s, leg):
        v, f = blob((s * .19, .11, .07), (.15, .11, .24), 4); P.add(v, f, P.C('main'), leg)
        tv, tf = sweep([V((s * .19, .1, .2)), V((s * .19, .1, .38)), V((s * .19, .2, .46)), V((s * .19, .28, .4))], lambda t: .1 * (1 - t) ** .8 + .012, n=8, samples=10)
        P.add(tv, tf, P.C('main'), leg)
        v, f = blob((s * .19, .3, .39), (.04, .04, .04), 2); P.add(v, f, P.C('detail'), leg)
        v, f = ring(0, .15, .15, .03, n=6, samples=14); P.add(xform(v, TRS((s * .19, .2, 0))), f, P.C('trim'), leg)
    each_foot(P, b)

def shoes_pixel(P):
    def b(s, leg):
        for (c, sc, sl) in [((s * .19, .13, .04), (.16, .11, .2), 'main'), ((s * .19, .1, .22), (.15, .08, .09), 'main'),
                             ((s * .19, .03, .08), (.17, .03, .27), 'trim'), ((s * .19 + s * .14, .14, .05), (.025, .04, .14), 'detail')]:
            v, f = blob(c, sc, 2, p=6.0); P.add(v, f, P.C(sl), leg, smooth=False)
    each_foot(P, b)

# ======================================================================
# BACK
# ======================================================================
def back_pack(P):
    v, f = blob((0, 1.22, -.46), (.33, .37, .19), 4, p=3.2); P.add(v, f, P.C('main'), 'spine')
    v, f = blob((0, 1.47, -.46), (.34, .11, .21), 4, p=3.2); P.add(v, f, P.C('trim'), 'spine')
    v, f = blob((0, 1.08, -.64), (.21, .15, .07), 4, p=3.2); P.add(v, f, P.C('main', .12), 'spine')
    v, f = blob((0, 1.42, -.66), (.05, .06, .02), 2); P.add(v, f, P.C('detail'), 'spine')
    for s in (1, -1):
        st, sf = sweep([V((s * .2, 1.52, -.32)), V((s * .25, 1.57, 0)), V((s * .27, 1.45, .28)), V((s * .3, 1.18, .36))], .04, n=6, samples=8, flat=.6)
        P.add(st, sf, P.C('trim'), 'spine')
        v, f = blob((s * .36, 1.15, -.45), (.06, .14, .13), 3); P.add(v, f, P.C('main', -.08), 'spine')

def back_cape(P):
    outline = [(-.34, 0), (.34, 0), (.5, -.7), (.36, -1.02), (.18, -.96), (0, -1.05), (-.18, -.96), (-.36, -1.02), (-.5, -.7)]
    v, f = pillow(outline, .025, .08)
    v = bend_x(v, .38)
    P.add_split(v, f, lambda c: P.C('trim') if c.y < -.9 else P.C('main'), 'back', M=TRS((0, 1.56, -.45), (.05, math.pi, 0)))
    v, f = ring(1.54, .3, .28, .045, flat=1.2); P.add(v, f, P.C('main', -.15), 'spine')
    for s in (1, -1):
        b, bf = blob((s * .13, 1.5, .27), (.06, .06, .035), 3); P.add(b, bf, P.C('detail'), 'spine', glow=s > 0)

def wing_pair(P, tips, depth, col, bone_col, scale=1.0, spread=.6):
    for s in (1, -1):
        mir = Matrix.Diagonal((s, 1, 1, 1))
        base = TRS((s * .14, 1.35, -.42), (0, 0, 0)) @ mir @ TRS((0, 0, 0), (0, spread, .12), scale)
        poly = wing_outline(tips, depth)
        pv, pf = pillow(poly, .03, .1)
        ff = pf if s > 0 else [tuple(reversed(x)) for x in pf]
        P.add(xform(pv, base), ff, col, 'back')
        edge = [V((0, .04, 0))] + [V((q[0], q[1], 0)) for q in arc_pts((0, .06), (.5, .62), tips[0], 4)][1:]
        lv, lf = sweep(edge, lambda t: .05 * (1 - t * .55), n=6, samples=10)
        P.add(xform(lv, base), lf if s > 0 else [tuple(reversed(x)) for x in lf], bone_col, 'back')
        knuckle = V(edge[2])
        for tp in tips[1:-1]:
            fv, f2 = sweep([knuckle, V((tp[0], tp[1], 0))], lambda t: .025 * (1 - t * .5), n=5, samples=3)
            P.add(xform(fv, base), f2 if s > 0 else [tuple(reversed(x)) for x in f2], bone_col, 'back')

def back_dragonwings(P):
    wing_pair(P, [(1.05, .62), (1.0, .2), (.78, -.1), (.45, -.24), (.15, -.18)], .09, P.C('main'), P.C('detail'), 1.05)
    for k in range(4):   # back spikes
        v, f = sweep([V((0, 1.5 - k * .17, -.36 - k * .01)), V((0, 1.57 - k * .17, -.5 - k * .01))], lambda t: .06 * (1 - t) + .005, n=6, samples=3)
        P.add(v, f, P.C('trim'), 'spine')

def back_batwings(P):
    wing_pair(P, [(1.0, .5), (.92, .1), (.66, -.14), (.3, -.2)], .085, P.C('main'), P.C('trim'), .95, spread=.7)

def back_featherwings(P):
    feather = lambda L, W: [(math.sin(math.pi * t) ** .8 * W * (1 if k == 0 else -1) + (0 if k == 0 else 0), t * L)
                            for k in (0, 1) for t in ([i / 8 for i in range(9)] if k == 0 else [1 - i / 8 for i in range(1, 8)])]
    for s in (1, -1):
        mir = Matrix.Diagonal((s, 1, 1, 1))
        base = TRS((s * .16, 1.36, -.44)) @ mir @ TRS((0, 0, 0), (0, .5, 0))
        rows = [(6, 1.05, .15, 1.45, -.12, 0.0), (4, .7, .13, 1.25, .1, .035)]
        for (cnt, L0, W, a_hi, a_lo_off, dz) in rows:
            for k in range(cnt):
                t = k / (cnt - 1); L = L0 * (1 - .45 * t); ang = lerp(a_hi, .25 + a_lo_off, t)
                fv, ff = pillow(feather(L, W), .022, .1)
                M = base @ TRS((.06 + .05 * t, .02 - .12 * t, -.02 - dz), (0, 0, -ang + .0)) @ TRS((0, 0, 0), (0, 0, 0))
                M = base @ TRS((.05 + .05 * t, .04 - .1 * t, -dz), (0, 0, ang - math.pi / 2))
                P.add_split(fv, ff if s > 0 else [tuple(reversed(x)) for x in ff], lambda c, L=L: P.C('trim') if c.y > L * .7 else P.C('main'), 'back', M=M)
        v, f = blob(base @ V((0, 0, 0)), (.1, .1, .07), 3); P.add(v, f, P.C('detail'), 'back', glow=True)

def back_shield(P):
    M = TRS((0, 1.12, -.5), (-(math.pi / 2 - .12), 0, .2))
    v, f = lathe([(-.04, .5), (.0, .52), (.04, .5), (.05, 0)], 28, 1.0); P.add_split(v, f, lambda c: P.C('main') if c.y < .02 or ((math.atan2(c.z, c.x) + .4) % (TAU / 3)) < TAU / 6 else P.C('detail'), 'spine', M=M)
    v, f = ring(0, .52, .52, .04, n=6, samples=30); P.add(xform(v, M), f, P.C('trim'), 'spine')
    v, f = lathe([(0, .14), (.06, .12), (.1, 0)], 14, 1.0); P.add(xform(v, M @ TRS((0, .03, 0))), f, P.C('trim'), 'spine')
    for s in (1, -1):
        st, sf = sweep([V((s * .2, 1.52, -.32)), V((s * .25, 1.57, 0)), V((s * .27, 1.45, .28)), V((s * .3, 1.18, .36))], .035, n=6, samples=8, flat=.6)
        P.add(st, sf, P.C('#5a3a22'), 'spine')

def back_jetpack(P):
    for s in (1, -1):
        v, f = lathe([(.9, .0), (.92, .14), (1.0, .17), (1.45, .17), (1.55, .14), (1.62, 0)], 14, 1.0); P.add(xform(v, TRS((s * .18, 0, -.52))), f, P.C('main'), 'spine')
        v, f = ring(0, .175, .175, .03, n=6, samples=14); P.add(xform(v, TRS((s * .18, 1.42, -.52))), f, P.C('trim'), 'spine')
        v, f = lathe([(.78, .12), (.86, .09), (.92, .1)], 12, 1.0); P.add(xform(v, TRS((s * .18, 0, -.52))), f, P.C('trim', -.4), 'spine')
        v, f = lathe([(.42, 0), (.6, .07), (.78, .1)], 10, 1.0); P.add(xform(v, TRS((s * .18, 0, -.52))), f, P.C('detail'), 'spine', glow=True)
        v, f = lathe([(.55, 0), (.66, .04), (.78, .06)], 8, 1.0); P.add(xform(v, TRS((s * .18, 0, -.52))), f, P.C('#fff6c0'), 'spine', glow=True)
        st, sf = sweep([V((s * .2, 1.52, -.32)), V((s * .25, 1.57, 0)), V((s * .27, 1.45, .28)), V((s * .3, 1.18, .36))], .035, n=6, samples=8, flat=.6)
        P.add(st, sf, P.C('main', -.45), 'spine')
    v, f = blob((0, 1.25, -.42), (.22, .26, .12), 3, p=3); P.add(v, f, P.C('main', -.1), 'spine')

def back_broom(P):
    a, b = V((-.55, .45, -.5)), V((.5, 1.95, -.46))
    v, f = sweep([a, (a + b) / 2 + V((0, 0, -.03)), b], .045, n=7, samples=8); P.add(v, f, P.C('main'), 'spine')
    d = (b - a).normalized()
    bv, bf = lathe([(0, .07), (.1, .14), (.35, .2), (.5, .17), (.52, 0)], 14, 1.0, wobble=lambda an, y: 1 + .06 * math.cos(an * 9))
    M = at(frame_from(-d, V((0, 0, 1))), a + d * .1)
    P.add(xform(bv, M), bf, lambda i, q: P.C('trim') if True else 0, 'spine')
    for k in (.12, .2):
        rv, rf = ring(0, .085, .085, .025, n=5, samples=12); P.add(xform(rv, at(frame_from(d, V((0, 0, 1))), a + d * k)), rf, P.C('detail'), 'spine')
    for s in (1, -1):
        st, sf = sweep([V((s * .2, 1.52, -.32)), V((s * .25, 1.57, 0)), V((s * .27, 1.45, .28)), V((s * .3, 1.18, .36))], .03, n=6, samples=8, flat=.6)
        P.add(st, sf, P.C('detail', -.3), 'spine')

# ======================================================================
# NECK
# ======================================================================
def neck_scarf(P):
    v, f = ring(1.47, .33, .3, .09, n=8, samples=24, flat=.75); P.add(v, f, P.C('main'), 'spine')
    tv, tf = sweep([V((.17, 1.44, .28)), V((.23, 1.3, .37)), V((.26, 1.1, .4))], .075, n=8, samples=10, flat=.45)
    P.add_split(tv, tf, lambda c: P.C('trim') if 1.2 < c.y < 1.25 or c.y < 1.15 else P.C('main'), 'spine')

def neck_bowtie(P):
    c = V((0, 1.39, .36))
    for s in (1, -1):
        v, f = pillow([(0, -.04), (s * .16, -.09), (s * .17, .09), (0, .04)], .04, .04)
        P.add(xform(v, TRS(tuple(c), (-.2, 0, 0))), f if s > 0 else [tuple(reversed(x)) for x in f], P.C('main'), 'spine')
    v, f = blob(c + V((0, 0, .03)), (.05, .05, .04), 3); P.add(v, f, P.C('trim'), 'spine')
    v, f = ring(1.45, .3, .27, .03, samples=24); P.add(v, f, P.C('#f4efe6'), 'spine')

def neck_amulet(P):
    chain = [V((math.cos(a) * .3, 1.56 - .2 * max(0, math.sin(a)) ** 2, math.sin(a) * .28 + .02 * max(0, math.sin(a)))) for a in [TAU * i / 16 for i in range(16)]]
    v, f = sweep(chain, .014, n=4, samples=32, closed=True); P.add(v, f, P.C('trim'), 'spine')
    c = V((0, 1.27, .39))
    v, f = lathe([(-.025, .1), (0, .11), (.025, .1), (.03, 0)], 16, 1.0); P.add(xform(v, TRS(tuple(c), (math.pi / 2 - .3, 0, 0))), f, P.C('main'), 'spine')
    v, f = blob(c + V((0, .01, .035)), (.055, .055, .03), 3); P.add(v, f, P.C('detail'), 'spine', glow=True)

def neck_furcollar(P):
    pts = [V((math.cos(a) * .38, 1.46, math.sin(a) * .33)) for a in [TAU * i / 14 for i in range(14)]]
    v, f = sweep(pts, lambda t: .13 + .025 * math.sin(t * TAU * 9), n=8, samples=42, closed=True, flat=.8); P.add(v, f, P.C('main'), 'spine')
    for s in (1, -1):
        b, bf = blob((s * .1, 1.36, .4), (.05, .05, .03), 3); P.add(b, bf, P.C('detail'), 'spine')
    cv, cf = sweep([V((-.1, 1.36, .41)), V((.1, 1.36, .41))], .015, n=4, samples=3); P.add(cv, cf, P.C('trim', -.4), 'spine')

# ======================================================================
# LAND SETS (Dec 24): new shapes for the themed outfit sets (OUTFITS.sets in js/data.js)
# ======================================================================
def _star(r_out, r_in, k=5):
    return [(math.cos(a) * (r_out if i % 2 == 0 else r_in), math.sin(a) * (r_out if i % 2 == 0 else r_in)) for i, a in enumerate([math.pi / 2 + TAU * i / (2 * k) for i in range(2 * k)])]

def _bat(w):
    """the Monster faction's bat, wings spread, w = half its width (the 3D twin of the icon in js/factions-data.js)"""
    R = [(.1, .36), (.24, .62), (.32, .2), (.62, .5), (.86, .26), (1.0, -.3), (.74, -.16), (.6, -.36), (.42, -.2), (.24, -.36), (.14, -.62)]   # right half, from between the ears to the tail
    pts = [(x * w, y * w) for x, y in R] + [(0, -.72 * w)] + [(-x * w, y * w) for x, y in reversed(R)]
    return pts[::-1]          # same turning direction as _star

def _straps(P, slot, r=.035):
    for s in (1, -1):
        st, sf = sweep([V((s * .2, 1.52, -.32)), V((s * .25, 1.57, 0)), V((s * .27, 1.45, .28)), V((s * .3, 1.18, .36))], r, n=6, samples=8, flat=.6)
        P.add(st, sf, slot, 'spine')

def hat_startiara(P):
    """Celestial Park: a slim circlet with a big glowing star at the front and two small ones"""
    band = [head_pt(1.02, a, .05) for a in [TAU * i / 26 for i in range(26)]]
    bv, bf = sweep(band, .032, n=5, samples=40, closed=True); P.add(bv, bf, P.C('main'), 'head')
    p = head_pt(.78, math.pi / 2, .1)
    sv, sf = pillow(_star(.25, .11), .04, .04); P.add(sv, sf, P.C('detail'), 'head', M=TRS(tuple(p + V((0, .1, 0))), (-.38, 0, 0)), glow=True)
    rv, rf = pillow(_star(.31, .14), .02, .04); P.add(rv, rf, P.C('trim'), 'head', M=TRS(tuple(p + V((0, .1, -.03))), (-.38, 0, 0)))
    for s in (1, -1):
        q = head_pt(.98, math.pi / 2 - s * .75, .08)
        sv, sf = pillow(_star(.1, .045), .025, .03); P.add(sv, sf, P.C('trim'), 'head', M=TRS(tuple(q), (-.2, -s * .7, 0)), glow=True)

def back_orbit(P):
    """Celestial Park: a little planet with a tilted ring and three moons floating behind the shoulders"""
    c = V((.1, 2.55, -1.0)); M = TRS(tuple(c), (1.15, 0, .38))   # well clear of long hair and hats
    v, f = ring(0, .58, .58, .03, n=6, samples=44); P.add(xform(v, M), f, P.C('trim'), 'back', glow=True)
    v, f = ring(0, .46, .46, .018, n=5, samples=40); P.add(xform(v, M), f, P.C('detail'), 'back')
    v, f = blob(c, (.2, .2, .2), 4); P.add(v, f, P.C('main'), 'back')
    v, f = ring(0, .25, .25, .022, n=5, samples=24); P.add(xform(v, TRS(tuple(c), (1.45, 0, -.2))), f, P.C('detail'), 'back')
    for (a, r, sl) in [(.4, .075, 'detail'), (2.5, .06, 'main'), (4.3, .05, 'trim')]:
        q = M @ V((math.cos(a) * .58, 0, math.sin(a) * .58))
        v, f = blob(q, (r, r, r), 3); P.add(v, f, P.C(sl), 'back', glow=sl == 'detail')

def neck_highcollar(P):
    """Dark Universe: a tall stand-up collar that fans out behind the head, open at the front"""
    v, f = ring(1.5, .4, .37, .05, n=6, samples=26, flat=1.1); P.add(v, f, P.C('trim'), 'spine')
    angs = [math.radians(d) for d in (-200, -172, -144, -116, -90, -64, -36, -8, 20)]
    for k, a in enumerate(angs):
        out = V((math.cos(a), 0, math.sin(a))); base = V((math.cos(a) * .41, 1.5, math.sin(a) * .38))   # outside hoods and collars
        up = (V((0, 1, 0)) + out * 1.25).normalized()   # flared wide, so it frames the (big) head instead of hiding behind it
        h = .55 + .15 * math.sin(math.pi * k / (len(angs) - 1))   # tallest at the back
        pv, pf = pillow([(-.13, 0), (.13, 0), (.2, h), (0, h + .08), (-.2, h)], .02, .09)
        P.add(pv, pf, P.C('main'), 'spine', M=at(frame_from(up, out), base))
        ev, ef = sweep([V((-.15, h, .02)), V((0, h + .065, .02)), V((.15, h, .02))], .02, n=4, samples=6)
        P.add(xform(ev, at(frame_from(up, out), base)), ef, P.C('detail'), 'spine')
    v, f = blob((0, 1.38, .37), (.06, .06, .035), 3); P.add(v, f, P.C('detail'), 'spine', glow=True)

def back_lantern(P):
    """Dark Universe: a pole over the shoulder with a little lantern swinging from the hook"""
    a, b = V((-.5, .75, -.52)), V((.62, 2.6, -.5))   # long enough that the lantern hangs clear of the head
    v, f = sweep([a, (a + b) / 2 + V((0, 0, -.04)), b], .035, n=6, samples=8); P.add(v, f, P.C('main'), 'spine')
    tip = b + V((.22, .04, 0))
    hv, hf = sweep([b, b + V((.12, .1, 0)), tip, tip - V((0, .1, 0))], .02, n=4, samples=10); P.add(hv, hf, P.C('trim', -.3), 'spine')
    L = tip - V((0, .5, 0))
    cv, cf = sweep([tip - V((0, .1, 0)), L + V((0, .36, 0))], .012, n=4, samples=4); P.add(cv, cf, P.C('trim', -.3), 'spine')
    body = lathe([(0, .05), (.03, .12), (.06, .135), (.27, .135), (.3, .09), (.36, .03), (.38, 0)], 6, 1.0)
    P.add(xform(body[0], TRS(tuple(L))), body[1], P.C('trim'), 'spine')
    v, f = blob(L + V((0, .165, 0)), (.1, .1, .1), 3); P.add(v, f, P.C('detail'), 'spine', glow=True)
    for k in range(6):
        an = TAU * k / 6 + TAU / 12
        bv, bf = sweep([L + V((math.cos(an) * .14, .04, math.sin(an) * .14)), L + V((math.cos(an) * .14, .28, math.sin(an) * .14))], .012, n=4, samples=3)
        P.add(bv, bf, P.C('trim', -.2), 'spine')
    _straps(P, P.C('main', -.3), .03)

def back_pixelsword(P):
    """Super Nintendo World: a chunky pixel-art sword strapped across the back"""
    M = TRS((-.05, 1.15, -.5), (0, 0, .62))
    box = lambda c, s, sl: P.add(*blob(c, s, 2, p=6.0), P.C(sl), 'spine', M=M, smooth=False)
    box((0, .5, 0), (.1, .55, .035), 'main')                # blade
    box((0, .5, .028), (.035, .5, .012), 'detail')            # bright edge
    box((0, 1.08, 0), (.07, .06, .035), 'main')              # stepped tip
    box((0, 1.17, 0), (.035, .04, .035), 'main')
    box((0, -.08, 0), (.28, .055, .055), 'trim')             # guard
    for s in (1, -1): box((s * .3, -.04, 0), (.05, .05, .055), 'detail')
    box((0, -.27, 0), (.055, .15, .05), 'trim')              # grip
    box((0, -.46, 0), (.08, .065, .065), 'detail')           # pommel
    _straps(P, P.C('trim', -.3), .033)

def back_spellbook(P):
    """Wizarding World: an open spellbook floating above the shoulder, its runes glowing"""
    c = V((.82, 1.62, -.42)); M = TRS(tuple(c), (.45, .55, .2))   # beside the shoulder, below hat brims
    for s in (1, -1):
        H = M @ TRS((s * .015, 0, 0), (0, s * .32, 0))
        v, f = blob((s * .17, 0, 0), (.18, .23, .022), 3, p=4.0); P.add(v, f, P.C('main'), 'back', M=H)
        v, f = blob((s * .16, 0, .028), (.155, .205, .02), 3, p=5.0); P.add(v, f, P.C('#f4ecd8'), 'back', M=H)
        for k in range(3):
            v, f = blob((s * .16, .1 - k * .09, .05), (.08, .012, .006), 2); P.add(v, f, P.C('detail'), 'back', M=H, glow=True)
    v, f = blob((0, 0, -.012), (.035, .235, .03), 3); P.add(v, f, P.C('trim'), 'back', M=M)
    for (x, y, z, r) in [(.3, .32, .1, .04), (-.24, .36, .06, .03), (.05, .45, .12, .025)]:
        v, f = blob((x, y, z), (r, r, r), 2); P.add(v, f, P.C('detail'), 'back', M=M, glow=True)

def hat_dragonhood(P):
    """Isle of Berk: a scaly dragon hood with horns, a spiny ridge and a little snout over the brow"""
    R = Matrix.Rotation(-math.pi / 2, 3, 'X')
    opening = lambda ph: math.pi - .92 - .12 * math.sin(ph) ** 2
    def pos(th, ph, off): return head_pt(th, ph, off, R)
    def off(th, ph): return .1 + .04 * math.sin(th)
    v, f = polar_cap(opening, off, 0.0, 30, 8, .03, pos)
    P.add(v, f, P.C('main'), 'head')
    rim = [head_pt(opening(ph), ph, .12, R) for ph in [TAU * i / 22 for i in range(22)]]
    rv, rf = sweep(rim, .06, n=6, samples=44, closed=True); P.add(rv, rf, P.C('trim'), 'head')
    v, f = lathe([(1.45, .6), (1.62, .56), (1.82, .47)], 20, .85, cz=-.12); P.add(v, f, P.C('main', -.08), 'spine')
    # snout over the brow, with two nostrils
    v, f = blob((0, 2.62, .6), (.26, .11, .2), 4); P.add(v, f, P.C('main', .06), 'head')
    for s in (1, -1):
        v, f = blob((s * .08, 2.64, .79), (.03, .02, .02), 2); P.add(v, f, P.C('main', -.5), 'head')
        # horns sweeping back
        hv, hf = sweep([V((s * .36, 2.62, .05)), V((s * .52, 2.82, -.18)), V((s * .58, 2.92, -.48))], lambda t: .1 * (1 - t) ** .8 + .012, n=8, samples=10)
        P.add(hv, hf, P.C('detail'), 'head')
        # eyes on the hood
        v, f = blob((s * .2, 2.72, .5), (.055, .045, .03), 3); P.add(v, f, P.C('#ffd84a'), 'head', glow=True)
    # spines down the back of the hood
    for k in range(6):
        th = .25 + k * .33
        p = head_pt(th, -math.pi / 2, .12) if k < 4 else V((0, 2.0 - (k - 3) * .22, -.66 - (k - 3) * .04))
        n = (p - V((0, 2.0, 0))).normalized() if k < 4 else V((0, .3, -1)).normalized()
        sv, sf = sweep([p, p + n * (.17 - k * .015)], lambda t: .07 * (1 - t) + .006, n=6, samples=3)
        P.add(sv, sf, P.C('trim'), 'head' if k < 4 else 'spine')

# ======================================================================
# FACTION PIECES (Dec 24): unlocked with faction points (js/factions-data.js, docs/FACTIONS.md).
# neck_facmedal, top_varsity and back_facbanner are shared by the factions in their colours; the Monsters
# have their own medal and banner with their bat on it (neck_batmedal, back_batbanner);
# the hats and back pieces are one of a kind.
# ======================================================================
def neck_facmedal(P, bat=False):
    """a medal on a wide striped ribbon, with a star in the faction's colour (or the Monsters' bat)"""
    for s in (1, -1):
        path = [V((0, 1.5, -.33)), V((s * .23, 1.52, -.24)), V((s * .31, 1.53, -.02)), V((s * .31, 1.48, .2)), V((s * .19, 1.3, .4)), V((s * .045, 1.12, .45))]   # all the way round the neck
        for w, sl, dz in ((.062, 'main', 0), (.026, 'trim', .012)):
            v, f = sweep([q + V((0, 0, dz if q.z > 0 else -dz)) for q in path], w, n=8, samples=20, flat=.4); P.add(v, f, P.C(sl), 'spine')
    M = TRS((0, 1.0, .46), (math.pi / 2 - .12, 0, 0))
    v, f = lathe([(-.03, .15), (0, .17), (.03, .15), (.035, 0)], 24, 1.0); P.add(xform(v, M), f, P.C('trim'), 'spine')
    v, f = ring(.028, .145, .145, .02, n=5, samples=26); P.add(xform(v, M), f, P.C('trim', .25), 'spine')
    v, f = pillow(_bat(.135) if bat else _star(.12, .055), .03, .03); P.add(v, f, P.C('main'), 'spine', M=TRS((0, 1.0, .5), (-.12, 0, 0)))
    if bat:
        for s in (1, -1): v, f = blob((s * .02, 1.022, .532), (.013, .015, .01), 2); P.add(v, f, P.C('detail'), 'spine', glow=True)      # eyes
        return
    v, f = blob((0, 1.0, .53), (.03, .03, .02), 3); P.add(v, f, P.C('detail'), 'spine', glow=True)

def neck_batmedal(P):
    """Monster: the faction medal with their bat instead of the star"""
    neck_facmedal(P, bat=True)

def top_varsity(P):
    """a faction team jacket: contrast sleeves, striped rib, snaps, a star on the chest and a big one on the back"""
    torso(P, [(.8, .44)] + TORSO[1:])
    sleeves(P, slot=P.C('trim'), cuff=P.C('main', -.2), r0=.13, r1=.118)
    for y, sl, t in ((.78, 'main', .05), (.84, 'trim', .024), (.9, 'main', .03)): hem(P, y, .02, P.C(sl, -.2 if sl == 'main' else 0), tube=t)
    for y, r, sl in ((1.54, .27, 'main'), (1.575, .255, 'trim')): collar(P, P.C(sl, -.2 if sl == 'main' else 0), y=y, rx=r, rz=r * .9, tube=.036)
    zv, zf = sweep([torso_front(1.5, extra=.012), torso_front(1.15, extra=.02), torso_front(.86, extra=.03)], .016, n=5, samples=8); P.add(zv, zf, P.C('main', -.35), 'spine')
    for y in (1.38, 1.22, 1.06, .93):
        q = torso_front(y, extra=.035); v, f = blob((.045, y, q.z), (.024, .024, .014), 2); P.add(v, f, P.C('detail'), 'spine')
    q = torso_front(1.3, extra=.0)   # chest star
    v, f = pillow(_star(.1, .046), .03, .03); P.add(v, f, P.C('trim'), 'spine', M=TRS((.2, 1.3, q.z - .01), (-.08, .42, 0)))
    zb = -torso_r(1.2) * .8
    v, f = pillow(_star(.27, .125), .03, .05); P.add(bend_x(v, .5), f, P.C('trim'), 'spine', M=TRS((0, 1.2, zb - .012), (.05, math.pi, 0)))
    v, f = pillow(_star(.15, .07), .03, .05); P.add(bend_x(v, .5), f, P.C('detail'), 'spine', M=TRS((0, 1.2, zb - .04), (.05, math.pi, 0)))
    for s in (1, -1):
        pv, pf = sweep([V((s * .17, 1.02, torso_front(1.02, extra=.02).z * .93)), V((s * .3, .92, torso_front(.92).z * .74))], .018, n=5, samples=4); P.add(pv, pf, P.C('trim'), 'spine')

def back_facbanner(P, bat=False):
    """the week's champions: a tall banner on a pole, swallow-tailed, with a star (or the Monsters' bat) on both sides"""
    top, z = 3.62, -.62
    v, f = sweep([V((0, .95, z)), V((0, 2.3, z)), V((0, top, z))], .032, n=7, samples=8); P.add(v, f, P.C('#7a5232'), 'spine')
    v, f = sweep([V((-.56, top - .1, z)), V((.56, top - .1, z))], .026, n=6, samples=4); P.add(v, f, P.C('#7a5232', -.1), 'spine')
    for s in (1, -1):
        v, f = blob((s * .58, top - .1, z), (.05, .05, .05), 3); P.add(v, f, P.C('detail'), 'spine')
    v, f = pillow(_star(.16, .075), .04, .04); P.add(v, f, P.C('detail'), 'spine', M=TRS((0, top + .12, z)), glow=True)
    def cloth(w, h, cut, th): return pillow([(-w, 0), (w, 0), (w, -h * .5), (w, -h), (w * .5, -h + cut * .5), (0, -h + cut), (-w * .5, -h + cut * .5), (-w, -h), (-w, -h * .5)], th, .1)
    M = TRS((0, top - .12, z - .02), (.07, 0, 0))
    v, f = cloth(.5, 1.16, .24, .02); P.add(v, f, P.C('trim'), 'back', M=M)
    v, f = cloth(.42, 1.0, .2, .034); P.add(v, f, P.C('main'), 'back', M=M @ TRS((0, -.03, 0)))
    for k in (1, -1):
        if bat:
            v, f = pillow(_bat(.36), .03, .04); P.add(v, f, P.C('detail'), 'back', M=M @ TRS((0, -.42, k * .035)))
            for s in (1, -1): v, f = blob((s * .055, -.365, k * .058), (.034, .04, .016), 2); P.add(v, f, P.C('main', -.3), 'back', M=M)      # eyes
            continue
        v, f = pillow(_star(.27, .125), .03, .04); P.add(v, f, P.C('detail'), 'back', M=M @ TRS((0, -.44, k * .035)))
        v, f = pillow(_star(.14, .065), .03, .04); P.add(v, f, P.C('main', -.2), 'back', M=M @ TRS((0, -.44, k * .055)))
    _straps(P, P.C('main', -.3), .034)
    v, f = blob((0, 1.2, -.5), (.16, .16, .1), 3, p=3.2); P.add(v, f, P.C('main', -.3), 'spine')

def back_batbanner(P):
    """Monster: the champion banner with their bat instead of the star"""
    back_facbanner(P, bat=True)

def hat_candlecrown(P):
    """Monster: a crown of old bone with six dripping candles and spooky green flames"""
    y0 = 2.5
    v, f = ring(y0, .55, .53, .06, cz=-.03, n=7, samples=36, flat=1.5); P.add(v, f, P.C('main', -.12), 'head')
    for i in range(6):
        a = TAU * i / 6 + math.pi / 2; h = (.36, .24, .3, .2, .3, .24)[i]
        c = V((math.cos(a) * .55, y0, -.03 + math.sin(a) * .53))
        v, f = lathe([(-.05, .06), (.03, .115), (.07, .1)], 10, 1.0); P.add(xform(v, TRS(tuple(c))), f, P.C('trim'), 'head')      # holder
        v, f = lathe([(.05, .072), (h * .6, .068), (h, .07), (h + .02, .04), (h, 0)], 10, 1.0); P.add(xform(v, TRS(tuple(c))), f, P.C('main'), 'head')
        for k in range(3):                                                                                                         # drips
            b = a + (k - 1) * 1.5 + i; q = c + V((math.cos(b) * .07, h - .03, math.sin(b) * .07)); L = .07 + .05 * ((i + k) % 3)
            v, f = sweep([q, q - V((0, L, 0))], lambda t: .02 + .008 * t, n=5, samples=4); P.add(v, f, P.C('main', .08), 'head')
        t = c + V((0, h, 0))
        v, f = sweep([t, t + V((0, .05, 0))], .01, n=4, samples=2); P.add(v, f, P.C('#1e1a24'), 'head')
        v, f = lathe([(.03, 0), (.07, .05), (.12, .056), (.2, .02), (.26, 0)], 9, 1.0); P.add(xform(v, TRS(tuple(t))), f, P.C('detail'), 'head', glow=True)
        v, f = blob(t + V((0, .085, .03)), (.024, .04, .03), 2); P.add(v, f, P.C('#fffbe0'), 'head', glow=True)
    # a small skull at the front
    q = V((0, y0 + .02, .56))
    v, f = blob(q, (.13, .12, .08), 4); P.add(v, f, P.C('main', .1), 'head')
    v, f = blob(q + V((0, -.1, .01)), (.075, .05, .06), 3, p=3); P.add(v, f, P.C('main', .1), 'head')
    for s in (1, -1): v, f = blob(q + V((s * .05, .0, .066)), (.032, .036, .02), 2); P.add(v, f, P.C('detail'), 'head', glow=True)

def back_coffinpack(P):
    """Monster: a little coffin worn like a backpack, its lid ajar and two eyes looking out"""
    out = [(-.17, .5), (.17, .5), (.31, .2), (.2, -.52), (-.2, -.52), (-.31, .2)]
    M = TRS((0, 1.24, -.47), (.05, math.pi, 0))
    def box(k, th, sl, dz, bone='spine', M2=None): v, f = pillow([(x * k, y * k) for x, y in out], th, .09); P.add(v, f, sl, bone, M=(M @ TRS((0, 0, dz))) if M2 is None else M2)
    box(1.0, .24, P.C('main'), .0); box(1.06, .05, P.C('trim'), .1)
    box(.9, .03, P.C('#120c1e'), .135)
    lid = M @ TRS((-.27, 0, .16), (0, -.42, 0)) @ TRS((.27, 0, 0))                                          # hinged on one side
    box(1.0, .06, P.C('main', .1), 0, M2=lid); box(.8, .03, P.C('main', -.12), 0, M2=lid @ TRS((0, 0, .035)))
    v, f = pillow([(0, .13), (.09, .06), (.24, .12), (.18, -.03), (.08, -.05), (0, -.12), (-.08, -.05), (-.18, -.03), (-.24, .12), (-.09, .06)], .03, .03); P.add(v, f, P.C('trim'), 'spine', M=lid @ TRS((0, .16, .06), s=.95))
    for x, y in ((.1, .19), (.21, .2)):                                                                         # eyes in the gap
        v, f = blob((x, y, .16), (.034, .046, .02), 3); P.add(v, f, P.C('detail'), 'spine', M=M, glow=True)
        v, f = blob((x, y, .178), (.01, .032, .012), 2); P.add(v, f, P.C('#120c1e'), 'spine', M=M)
    for y in (.2, -.2): v, f = blob((-.27 if y > 0 else -.235, y, .17), (.035, .06, .035), 2, p=3); P.add(v, f, P.C('trim', -.2), 'spine', M=M)
    _straps(P, P.C('trim', -.25))

def hat_cauldron(P):
    """Wizard: a cauldron, right way up and bubbling, balanced on the head"""
    R = lambda v: xform(v, piv((-.07, 0, .06), (0, 2.4, 0)))
    v, f = lathe([(2.3, .6), (2.38, .72), (2.58, .78), (2.8, .7), (2.92, .55), (2.96, .56), (3.02, .62), (3.05, .6), (3.03, .52), (2.93, .5)], 28, 1.0, cz=-.02, cap0=False, cap1=False, samples=24); P.add(R(v), f, P.C('main'), 'head')
    v, f = ring(3.03, .6, .6, .045, cz=-.02, n=7, samples=34); P.add(R(v), f, P.C('main', .16), 'head')
    v, f = ring(2.58, .785, .785, .03, cz=-.02, n=6, samples=36, flat=1.4); P.add(R(v), f, P.C('trim'), 'head')
    v, f = lathe([(2.95, .53), (2.99, .4), (3.0, 0)], 22, 1.0, cz=-.02, cap0=False); P.add(R(v), f, P.C('detail'), 'head', glow=True)
    for (x, z, y, r) in [(.2, .12, 3.02, .11), (-.18, .2, 3.03, .085), (-.05, -.2, 3.03, .1), (.3, -.16, 3.06, .06), (.02, .06, 3.16, .055), (-.26, -.04, 3.2, .045), (.16, .2, 3.3, .038), (-.06, .12, 3.4, .028)]:
        v, f = blob((x, y, z), (r, r, r), 3); P.add(R(v), f, P.C('detail', .25), 'head', glow=True)
    v, f = sweep([V((.4, 3.0, .45)), V((.44, 2.86, .56)), V((.45, 2.7, .66))], lambda t: .05 + .012 * math.sin(t * 3), n=7, samples=8); P.add(R(v), f, P.C('detail'), 'head', glow=True)      # a drip over the rim
    for s in (1, -1):                                                                                               # ring handles
        v, f = ring(0, .13, .13, .026, n=5, samples=20); P.add(R(xform(v, TRS((s * .84, 2.62, -.02), (math.pi / 2, 0, s * .35)))), f, P.C('trim'), 'head')
        v, f = blob((s * .78, 2.75, -.02), (.05, .05, .06), 2); P.add(R(v), f, P.C('trim', -.2), 'head')
    v, f = sweep([V((-.3, 2.95, -.1)), V((-.52, 3.36, -.24)), V((-.66, 3.62, -.34))], .035, n=6, samples=6); P.add(R(v), f, P.C('#8a5a32'), 'head')                          # spoon handle

def back_wandquiver(P):
    """Wizard: a leather quiver holding seven wands, each with its own glow"""
    M = TRS((-.04, 1.2, -.48), (0, 0, -.5))
    v, f = lathe([(-.56, 0), (-.54, .12), (-.4, .17), (.2, .2), (.42, .215), (.44, .19), (.36, .17)], 18, .85, cap1=False, samples=16); P.add(v, f, P.C('main'), 'spine', M=M)
    for y, r in ((.41, .222), (-.02, .2), (-.42, .172)): v, f = ring(y, r, r * .85, .03, n=6, samples=22, flat=1.4); P.add(v, f, P.C('trim'), 'spine', M=M)
    v, f = pillow(_star(.11, .05), .03, .03); P.add(v, f, P.C('trim'), 'spine', M=M @ TRS((0, .2, -.18), (0, math.pi, 0)))
    wood = ('#4a2f1e', '#8a5a32', '#2a2026', '#b08a5a', '#6a3a2a', '#d8c8a8', '#3a4a3a')
    for k in range(7):
        a = TAU * k / 6; r = 0 if k == 6 else .11; L = .5 + .1 * (k % 3); lean = .16
        p0 = V((math.cos(a) * r, .2, math.sin(a) * r * .8)); p1 = V((math.cos(a) * r * (1 + lean * 9), .42 + L, math.sin(a) * r * (1 + lean * 6)))
        v, f = sweep([p0, (p0 + p1) / 2, p1], lambda t: .032 - .014 * t, n=6, samples=6); P.add(v, f, P.C(wood[k]), 'spine', M=M)
        q = p0 + (p1 - p0) * .55; v, f = blob(q, (.042, .03, .042), 2); P.add(v, f, P.C('trim' if k % 2 else 'main', .2), 'spine', M=M)
        g = ('detail', '#9fffd0', 'trim')[k % 3]; v, f = blob(p1, (.055, .055, .055), 3); P.add(v, f, P.C(g), 'spine', M=M, glow=True)
    _straps(P, P.C('main', -.2), .034)

def hat_dragonet(P):
    """Dragon Tamer: a hatchling curled up asleep on your head"""
    y = 2.78; c = V((0, y, -.04)); N = 30
    # a cosy curl: neck and body thick, tail thin, wound once and a bit around
    path = [c + V((math.cos(a) * r, dy, math.sin(a) * r)) for a, r, dy in [(math.pi * .5 + t * TAU * 1.16, .37 + .13 * t, .1 * (1 - t) ** 2 - .05 * t) for t in [i / 9 for i in range(10)]]]
    rad = lambda t: .1 + .1 * math.sin(math.pi * min(1, t * 1.6 + .1)) ** 1.1 if t < .5 else max(.02, .16 * (1 - (t - .5) / .52))
    v, f = sweep(path, rad, n=12, samples=N); P.add(v, f, P.C('main'), 'head')
    pts = catmull(path, N + 1)
    for i in range(2, N - 1, 2):                                                                 # back spikes along the curl
        p = pts[i]; r = rad(i / N); n = (V((p.x, 0, p.z + .06)).normalized() * .35 + V((0, 1, 0))).normalized()
        v, f = sweep([p + n * r * .8, p + n * (r + .09)], lambda t: .045 * (1 - t) + .004, n=5, samples=3); P.add(v, f, P.C('detail'), 'head')
    tp = pts[N]; v, f = pillow([(0, .1), (.09, -.02), (0, -.08), (-.09, -.02)], .03, .03); P.add(v, f, P.C('detail'), 'head', M=TRS(tuple(tp + V((.02, .02, .04))), (-1.2, 0, .4)))
    # head resting on its tail at the front
    h = c + V((-.05, .14, .55))
    v, f = blob(h, (.19, .155, .17), 5); P.add(v, f, P.C('main', .05), 'head')
    v, f = blob(h + V((0, -.045, .15)), (.125, .08, .11), 4); P.add(v, f, P.C('main', .12), 'head')
    v, f = blob(h + V((0, -.085, .14)), (.11, .05, .1), 3); P.add(v, f, P.C('trim'), 'head')
    for s in (1, -1):
        v, f = blob(h + V((s * .045, -.01, .245)), (.014, .012, .012), 2); P.add(v, f, P.C('main', -.5), 'head')
        e = [h + V((s * (.115 + .055 * math.cos(a)), .03 - .03 * math.sin(a), .145 - .02 * abs(math.cos(a)))) for a in [math.pi * i / 6 for i in range(7)]]
        v, f = sweep(e, .014, n=4, samples=8); P.add(v, f, P.C('#1e1a24'), 'head')               # closed, happy eyes
        v, f = blob(h + V((s * .15, -.03, .11)), (.035, .022, .025), 2); P.add(v, f, P.C('#ff9aa8'), 'head')
        v, f = sweep([h + V((s * .09, .11, -.02)), h + V((s * .15, .22, -.1)), h + V((s * .16, .27, -.2))], lambda t: .038 * (1 - t) + .006, n=6, samples=6); P.add(v, f, P.C('trim'), 'head')
        # small folded wings over the back
        w = c + V((s * .1, .2, -.16))
        v, f = pillow([(0, 0), (.12, .16), (.34, .12), (.42, -.06), (.3, -.05), (.22, -.14), (.12, -.08)], .025, .05)
        if s < 0: v = [V((-q.x, q.y, q.z)) for q in v]; f = [tuple(reversed(x)) for x in f]
        P.add(v, f, P.C('detail'), 'head', M=TRS(tuple(w), (-.95, s * .25, 0), 1.05))
    for (x, y2, z, r) in ((.3, .34, .5, .05), (.42, .5, .46, .037)): v, f = blob(c + V((x, y2, z)), (r, r, r * .5), 3); P.add(v, f, P.C('#ffffff'), 'head', glow=True)   # snore bubbles

def back_eggsling(P):
    """Dragon Tamer: a big dragon egg in a leather sling, cracks glowing"""
    M = TRS((0, 1.12, -.62), (.08, 0, .16))
    v, f = lathe([(-.42, 0), (-.38, .2), (-.2, .35), (.02, .385), (.26, .31), (.46, .16), (.54, 0)], 24, .95, samples=22)
    P.add_split(v, f, lambda q: P.C('trim', -.16) if (math.sin(math.atan2(q.z, q.x) * 5 + q.y * 9) + math.cos(q.y * 13)) > 1.05 else P.C('trim'), 'spine', M=M)
    cr = [[(-1.7, .2), (-1.5, .1), (-1.62, 0), (-1.4, -.09), (-1.5, -.2)], [(-1.5, .1), (-1.25, .16), (-1.1, .08)], [(-1.62, 0), (-1.86, -.05), (-1.95, .05), (-2.1, .02)], [(1.2, .2), (1.4, .1), (1.3, 0)]]
    prof = [(-.42, 0), (-.38, .2), (-.2, .35), (.02, .385), (.26, .31), (.46, .16), (.54, 0)]
    def er(y):
        for (a, r0), (b, r1) in zip(prof, prof[1:]):
            if a <= y <= b: t = (y - a) / (b - a); return lerp(r0, r1, t) + .022
        return .1
    for l in cr:
        v, f = sweep([V((math.cos(a) * er(y), y, math.sin(a) * er(y) * .95)) for a, y in l], .02, n=5, samples=len(l) * 4); P.add(v, f, P.C('detail'), 'spine', M=M, glow=True)
    v, f = lathe([(-.47, 0), (-.44, .2), (-.27, .37), (-.12, .425), (-.1, .4)], 24, .95, cap1=False, samples=14); P.add(v, f, P.C('main'), 'spine', M=M)   # the pouch
    v, f = ring(-.11, .425, .405, .035, n=6, samples=32); P.add(v, f, P.C('main', .15), 'spine', M=M)
    for k in range(12):
        a = TAU * k / 12; v, f = blob((math.cos(a) * .44, -.2, math.sin(a) * .42), (.02, .03, .02), 2); P.add(v, f, P.C('trim', -.1), 'spine', M=M)
    for a in (-.6, .6, 2.5):                                                                                      # straps over the shell
        l = [V((math.cos(a) * er(y) * 1.03, y, math.sin(a) * er(y) * .98)) for y in (-.12, .1, .3, .46)] + [V((0, .57, 0))]
        v, f = sweep(l, .03, n=6, samples=12, flat=.5); P.add(v, f, P.C('main', -.1), 'spine', M=M)
    _straps(P, P.C('main', -.2), .036)

def hat_joystick(P):
    """Gamer: a cap that is also a joystick, with two big buttons"""
    dome(P, 2.16, .71, 2.66, P.C('main'))
    v, f = ring(2.18, .71, .69, .05, cz=-.02, flat=1.5, n=7, samples=30); P.add(v, f, P.C('detail'), 'head')
    v, f = blob((0, 2.17, .7), (.46, .045, .34), 4); P.add(v, f, P.C('detail', -.1), 'head', M=piv((-.22, 0, 0), (0, 2.18, .5)))
    T = piv((-.08, 0, 0), (0, 2.6, 0))
    v, f = blob((0, 2.68, -.03), (.5, .1, .42), 5, p=5.0); P.add(v, f, P.C('main', .14), 'head', M=T)
    v, f = blob((0, 2.77, -.03), (.45, .03, .37), 4, p=5.0); P.add(v, f, P.C('#1b1e2c'), 'head', M=T)
    v, f = lathe([(2.79, .12), (2.82, .13), (2.86, .06)], 16, 1.0); P.add(xform(v, TRS((-.17, 0, -.03))), f, P.C('#9aa0ac'), 'head', M=T)
    v, f = sweep([V((-.17, 2.8, -.03)), V((-.2, 3.0, -.05)), V((-.24, 3.17, -.07))], .036, n=7, samples=6); P.add(v, f, P.C('#c8ccd6'), 'head', M=T)
    v, f = blob((-.25, 3.27, -.08), (.145, .145, .145), 5); P.add(v, f, P.C('trim'), 'head', M=T)
    v, f = blob((-.3, 3.33, .02), (.035, .035, .025), 2); P.add(v, f, P.C('#ffffff'), 'head', M=T, glow=True)
    for x, z, sl in ((.12, .1, 'detail'), (.29, -.04, 'trim'), (.12, -.2, '#3ad0f6')):
        v, f = lathe([(2.78, .095), (2.82, .1), (2.83, .08)], 16, 1.0); P.add(xform(v, TRS((x, 0, z))), f, P.C('#e8ecf4', -.15), 'head', M=T)
        v, f = lathe([(2.8, .075), (2.86, .07), (2.875, 0)], 16, 1.0); P.add(xform(v, TRS((x, 0, z))), f, P.C(sl), 'head', M=T, glow=True)

def back_arcade(P):
    """Gamer: a small arcade cabinet on your back, its screen lit and smiling"""
    M = TRS((0, 1.24, -.5), (.04, math.pi, 0))
    box = lambda c, s, sl, r=(0, 0, 0), g=False, p=6.0: P.add(*blob(c, s, 3, p=p, r=r), P.C(*sl) if isinstance(sl, tuple) else P.C(sl), 'spine', M=M, glow=g)
    box((0, 0, 0), (.33, .56, .17), 'main')
    for s in (1, -1): box((s * .335, .0, .04), (.03, .59, .22), 'trim')
    box((0, .5, .17), (.3, .1, .06), ('detail',), g=True)                               # marquee
    for k in range(3): box((-.14 + k * .14, .5, .232), (.045, .035, .012), '#ffffff', g=True)
    box((0, .2, .165), (.28, .2, .035), '#14182a')                                         # screen surround
    box((0, .2, .195), (.235, .16, .015), '#0e2a4a', g=True)
    for x in (-.09, .09): box((x, .245, .212), (.03, .045, .01), 'detail', g=True)       # the face on it, in pixels
    for x, y in ((-.12, .15), (-.06, .115), (0, .115), (.06, .115), (.12, .15)): box((x, y, .212), (.028, .02, .01), 'trim', g=True)
    box((0, -.08, .235), (.3, .035, .13), ('main', -.25), r=(.3, 0, 0))                     # control panel
    v, f = sweep([V((-.15, -.05, .25)), V((-.15, .035, .26))], .016, n=5, samples=3); P.add(v, f, P.C('#c8ccd6'), 'spine', M=M)
    v, f = blob((-.15, .06, .265), (.042, .042, .042), 3); P.add(v, f, P.C('trim'), 'spine', M=M)
    for x, sl in ((.02, 'detail'), (.11, 'trim'), (.2, '#5cff7a')): v, f = blob((x, -.045, .262), (.032, .018, .032), 2); P.add(v, f, P.C(sl), 'spine', M=M, glow=True)
    box((0, -.34, .165), (.13, .12, .02), '#14182a')                                       # coin door
    for x in (-.05, .05): box((x, -.31, .19), (.016, .04, .01), '#ffb347', g=True)
    _straps(P, P.C('main', -.35))

def hat_armillary(P):
    """World Hopper: three rings turning around a tiny sun, above a slim gold circlet"""
    band = [head_pt(1.0, a, .06) for a in [TAU * i / 26 for i in range(26)]]
    v, f = sweep(band, .034, n=5, samples=40, closed=True); P.add(v, f, P.C('main'), 'head')
    v, f = blob(head_pt(1.0, math.pi / 2, .1), (.065, .065, .04), 3); P.add(v, f, P.C('trim'), 'head', glow=True)
    c = V((0, 3.2, 0))
    for a in (math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 - TAU / 3):                         # three arms up to the base of the globe
        p = head_pt(1.0, a, .07); v, f = sweep([p, V((math.cos(a) * .4, 2.72, math.sin(a) * .38)), V((0, 2.78, 0))], lambda t: .028, n=5, samples=8); P.add(v, f, P.C('main', -.12), 'head')
    v, f = blob((0, 2.79, 0), (.07, .05, .07), 3); P.add(v, f, P.C('main'), 'head')
    v, f = blob(c, (.13, .13, .13), 4); P.add(v, f, P.C('detail'), 'prop', glow=True)
    for k in range(8):
        a = TAU * k / 8; d = V((math.cos(a), math.sin(a), 0)); v, f = sweep([c + d * .13, c + d * .2], lambda t: .022 * (1 - t) + .004, n=5, samples=3); P.add(v, f, P.C('detail'), 'prop', glow=True)
    for R0, tilt, sl, t in ((.43, (0, 0, 0), 'main', .026), (.38, (1.2, 0, .5), 'trim', .022), (.33, (1.45, 0, -.75), 'main', .02)):
        v, f = ring(0, R0, R0, t, n=6, samples=40, flat=1.5); P.add(xform(v, TRS(tuple(c), tilt)), f, P.C(sl), 'prop', glow=sl == 'trim')
    for a, r in ((.5, .06), (3.3, .045)): v, f = blob(c + V((math.cos(a) * .43, 0, math.sin(a) * .43)), (r, r, r), 3); P.add(v, f, P.C('trim' if r > .05 else 'detail'), 'prop', glow=True)

def back_portal(P):
    """World Hopper: a ringed gate floating behind the shoulders, a swirl of stars inside"""
    c = V((0, 2.05, -.82)); M = TRS(tuple(c), (math.pi / 2 - .06, 0, 0)); R0 = .92
    v, f = ring(0, R0, R0, .062, n=8, samples=56); P.add(xform(v, M), f, P.C('main'), 'back')
    v, f = ring(0, R0 - .085, R0 - .085, .024, n=5, samples=52); P.add(xform(v, M), f, P.C('detail'), 'back', glow=True)
    v, f = ring(0, R0 + .1, R0 + .1, .022, n=5, samples=52); P.add(xform(v, M), f, P.C('trim', .15), 'back')
    F = TRS(tuple(c), (-.06, 0, 0))
    v = [V((0, 0, 0))] + [V((math.cos(TAU * i / 40) * (R0 - .09), math.sin(TAU * i / 40) * (R0 - .09), 0)) for i in range(40)]
    P.add(v, [(0, i + 1, (i + 1) % 40 + 1) for i in range(40)], P.C('trim'), 'back', M=F, glow='sheer')   # one flat see-through disc
    for k in range(3):                                                                                              # swirl
        a0 = TAU * k / 3; l = [V((math.cos(a0 + t * 2.7) * (.08 + .68 * t), math.sin(a0 + t * 2.7) * (.08 + .68 * t), -.02)) for t in [i / 9 for i in range(10)]]
        v, f = sweep(l, lambda t: .012 + .035 * math.sin(math.pi * t), n=5, samples=22); P.add(v, f, P.C('detail'), 'back', M=F, glow=True)
    for a, r, s in ((.4, .55, .07), (1.7, .66, .05), (2.9, .4, .05), (4.0, .62, .065), (5.2, .48, .045)):
        for z in (.03, -.05): v, f = pillow(_star(s, s * .45, 4), .02, .02); P.add(v, f, P.C('#ffffff'), 'back', M=F @ TRS((math.cos(a) * r, math.sin(a) * r, z)), glow=True)
    for k in range(8):                                                                                              # studs round the gate
        a = TAU * k / 8 + TAU / 16; v, f = blob((math.cos(a) * R0, math.sin(a) * R0, 0), (.085, .085, .085), 3, p=1.2); P.add(v, f, P.C('main', .2 if k % 2 else -.15), 'back', M=F)

# ======================================================================
# CLASSIC MONSTERS (Dec 24): Dark Universe outfits, our own designs from the public-domain
# novels and folklore (OUTFITS.sets: count, hunter, creature, bride, phantom, assistant,
# werewolf, swamp). Batch 1: count, hunter, creature, bride.
# ======================================================================
def _coat_prof(bottom=.3, flare=.62):
    """a long coat: the torso profile carried down to the knees, flaring out"""
    return [(bottom, flare), (bottom + .2, flare * .9), (.62, .53), (.78, .47)] + [(y, r + .012) for y, r in TORSO[1:]]

def _ragged(n, amp, seed=1.0):
    return lambda a, y: 1 + (amp * (math.sin(a * n + seed) * .6 + math.sin(a * n * 2.3 + seed * 3) * .4) if y < .5 else 0)

def back_highcape(P):
    """the Count: a floor-length cape with a tall standing collar, lined in red"""
    outline = [(-.36, 0), (.36, 0), (.52, -.5), (.66, -1.12), (.42, -1.3), (.2, -1.22), (0, -1.32), (-.2, -1.22), (-.42, -1.3), (-.66, -1.12), (-.52, -.5)]
    v, f = pillow(outline, .03, .09); v = bend_x(v, .42)
    P.add_split(v, f, lambda c: P.C('trim') if c.z + .42 * c.x * c.x < 0 else P.C('main'), 'back', M=TRS((0, 1.56, -.45), (.1, math.pi, 0)))   # red lining only on the inside
    v, f = ring(1.54, .34, .31, .05, flat=1.2); P.add(v, f, P.C('main', -.15), 'spine')
    # the standing collar: wide panels fanned out behind the head, red inside
    angs = [math.radians(d) for d in (-205, -178, -150, -122, -90, -58, -30, -2, 25)]
    for k, a in enumerate(angs):
        out = V((math.cos(a), 0, math.sin(a))); base = V((math.cos(a) * .4, 1.52, math.sin(a) * .37))
        up = (V((0, 1, 0)) + out * 1.05).normalized(); h = .62 + .22 * math.sin(math.pi * k / (len(angs) - 1))
        pv, pf = pillow([(-.15, 0), (.15, 0), (.22, h), (0, h + .1), (-.22, h)], .025, .1)
        P.add_split(pv, pf, lambda c: P.C('trim') if c.z < 0 else P.C('main'), 'spine', M=at(frame_from(up, out), base))
    for s in (1, -1):   # clasps
        b, bf = blob((s * .14, 1.52, .3), (.05, .05, .03), 3); P.add(b, bf, P.C('detail'), 'spine', glow=s > 0)
    cv, cf = sweep([V((-.14, 1.5, .31)), V((0, 1.45, .36)), V((.14, 1.5, .31))], .012, n=4, samples=8); P.add(cv, cf, P.C('detail'), 'spine')

def hat_widebrim(P):
    """the monster hunter: a wide-brimmed hat with a curled edge, a band and a buckle"""
    tilt = piv((-.12, 0, .1), (0, 2.3, 0)) @ TRS((0, 0, 0), s=(1.05, 1, 1.11))   # wide enough for the whole head
    bv, bf = lathe([(2.2, .62), (2.21, 1.05), (2.25, 1.22), (2.32, 1.28), (2.27, 1.3), (2.22, 1.24), (2.18, 1.05), (2.17, .62)], 30, .9, cz=-.02)
    P.add(bv, bf, P.C('main', -.08), 'head', M=tilt)
    v, f = lathe([(2.2, .6), (2.45, .6), (2.7, .55), (2.86, .42), (2.9, 0)], 22, .9, cz=-.02, wobble=lambda a, y: 1 - .06 * max(0, math.cos(a)) * smooth01((y - 2.7) / .2))
    P.add(v, f, P.C('main'), 'head', M=tilt)
    v, f = ring(2.32, .6, .54, .06, cz=-.02, flat=1.6, n=7, samples=30); P.add(v, f, P.C('trim'), 'head', M=tilt)
    v, f = blob((.0, 2.32, .55), (.1, .07, .03), 3, p=4); P.add(v, f, P.C('detail'), 'head', M=tilt)
    v, f = blob((.0, 2.32, .57), (.05, .035, .02), 3, p=4); P.add(v, f, P.C('trim'), 'head', M=tilt)

def top_longcoat(P):
    """the monster hunter: a knee-length leather coat with a turned-up collar, belt and buttons"""
    torso(P, _coat_prof(.3, .62), n=24, wobble=lambda a, y: 1 + .04 * math.cos(a * 2) * smooth01((.7 - y) / .4), skirt=.76)
    sleeves(P, r0=.135, r1=.128, flare=.03, cuff=P.C('main', -.2), cuff_r=.18)
    r = torso_r(.32) + .2; v, f = ring(.32, r, r * .8, .035, flat=1.3); P.add(v, f, P.C('main', -.2), skirt_bones(v))
    v, f = ring(.98, .5, .42, .05, flat=1.4, samples=26); P.add(v, f, P.C('trim'), 'spine')
    b, bf = blob(torso_front(.98, extra=.06), (.08, .06, .03), 3, p=4); P.add(b, bf, P.C('detail'), 'spine')
    # turned-up collar
    for s in (1, -1):
        cv, cf = pillow([(0, 0), (s * .24, .04), (s * .26, .26), (s * .04, .22)], .025, .05)
        cf = cf if s > 0 else [tuple(reversed(x)) for x in cf]
        P.add(xform(cv, TRS((s * .06, 1.46, .2), (-.5, s * .55, 0))), cf, P.C('main', -.1), 'spine')
    zv, zf = sweep([torso_front(1.5, extra=.02), torso_front(1.0, extra=.04), V((0, .34, .55))], .018, n=4, samples=10); P.add(zv, zf, P.C('main', -.25), skirt_bones(zv))
    for y in (1.3, 1.15, .8, .62):
        b, bf = blob(torso_front(y, extra=.04) + V((.08, 0, 0)), (.03, .03, .02), 2); P.add(b, bf, P.C('detail'), skirt_bones(b))
    for s in (1, -1):   # pockets
        pv, pf = pillow([(-.1, -.07), (.1, -.07), (.1, .07), (-.1, .07)], .02, .05)
        pv = xform(pv, TRS((s * .26, .66, .42), (0, s * .4, 0))); P.add(pv, pf, P.C('main', -.12), skirt_bones(pv))

def back_crossbow(P):
    """the monster hunter: a crossbow across the back and a quiver of wooden stakes"""
    M = TRS((.05, 1.2, -.55), (0, 0, -.55))
    v, f = blob((0, 0, 0), (.06, .5, .05), 3, p=4); P.add(v, f, P.C('main'), 'spine', M=M)          # stock
    v, f = blob((0, -.48, 0), (.08, .1, .06), 3, p=4); P.add(v, f, P.C('main', -.15), 'spine', M=M)  # butt
    limb = [V((-.5, .32, 0)), V((-.25, .46, -.02)), V((0, .5, -.03)), V((.25, .46, -.02)), V((.5, .32, 0))]
    v, f = sweep(limb, lambda t: .035 - .015 * abs(t - .5) * 2, n=6, samples=16); P.add(v, f, P.C('trim'), 'spine', M=M)
    v, f = sweep([V((-.5, .32, 0)), V((0, .2, 0)), V((.5, .32, 0))], .008, n=3, samples=6); P.add(v, f, P.C('#e8dcc4'), 'spine', M=M)
    v, f = blob((0, .5, -.01), (.05, .05, .05), 2); P.add(v, f, P.C('detail'), 'spine', M=M)
    # quiver of stakes at the hip
    Q = TRS((-.36, .95, -.42), (0, 0, .25))
    v, f = lathe([(0, .09), (.04, .1), (.42, .1), (.44, .085)], 12, 1.0); P.add(xform(v, Q), f, P.C('main', -.1), 'spine')
    v, f = ring(.4, .1, .1, .02, n=5, samples=14); P.add(xform(v, Q), f, P.C('detail'), 'spine')
    for k, (x, z) in enumerate([(-.03, .02), (.04, -.02), (0, -.04)]):
        sv, sf = sweep([V((x, .3, z)), V((x, .62 + k * .04, z))], lambda t: .022 * (1 - smooth01((t - .82) / .18)) + .002, n=5, samples=6)
        P.add(xform(sv, Q), sf, P.C('trim', .1), 'spine')
    _straps(P, P.C('main', -.3), .032)

def top_patchcoat(P):
    """the stitched creature (Shelley's novel): a patched, too-big greatcoat with a ragged hem"""
    torso(P, _coat_prof(.26, .66), n=26, wobble=_ragged(9, .07, 1.3), skirt=.76)
    sleeves(P, r0=.14, r1=.135, flare=.04, cuff=P.C('main', -.25), cuff_r=.19)
    v, f = ring(1.5, .38, .34, .08, flat=1.0, samples=24); P.add(v, f, P.C('main', -.12), 'spine')
    patches = [(.22, 1.12, .5, .13, .1, 'trim'), (-.26, .74, .5, .12, .14, 'detail'), (.1, .5, .58, .14, .1, 'trim'), (-.18, 1.3, .35, .1, .08, 'detail'),
               (.3, .9, -.45, .12, .12, 'detail'), (-.2, .55, -.6, .13, .11, 'trim')]
    for (x, y, z, w, h, sl) in patches:
        n = V((x, 0, z)).normalized(); up = V((0, 1, 0))
        pv, pf = pillow([(-w, -h), (w, -h * .9), (w * .95, h), (-w * 1.05, h * .95)], .012, .05)
        M = at(frame_from(up, n), V((x, y, z)) + n * .03)
        pv = xform(pv, M); P.add(pv, pf, P.C(sl), skirt_bones(pv))
        for k in range(4):   # stitches along the top edge
            t = -w + (k + .5) * 2 * w / 4
            sv, sf = sweep([M @ V((t - .02, h - .03, .016)), M @ V((t + .02, h + .03, .016))], .007, n=3, samples=2); P.add(sv, sf, P.C('#2a1d18'), skirt_bones(sv))
    for y in (1.3, 1.1, .9):
        b, bf = blob(torso_front(y, extra=.05) + V((.06, 0, 0)), (.035, .035, .02), 2); P.add(b, bf, P.C('#5a4a3a'), 'spine')

def face_stitches(P):
    """the stitched creature: stitch lines across the forehead and one cheek (no bolts)"""
    hs = P.hs
    def line(pts_dirs, n_st):
        pts = []
        for d in pts_dirs:
            p, nrm = hs.hit(V(d)); pts.append((p + nrm * .012, nrm))
        path = [q for q, _ in pts]
        v, f = sweep(path, .011, n=4, samples=12); P.add(v, f, P.C('main'), 'head')
        cp = catmull(path, n_st * 2 + 1)
        for k in range(1, n_st * 2, 2):
            a = cp[k]; tang = (cp[k + 1] - cp[k - 1]).normalized(); _, nrm = hs.hit(a - hs.c); nrm = nrm or V((0, 0, 1))
            cross = tang.cross(nrm).normalized() * .045
            sv, sf = sweep([a - cross + nrm * .004, a + cross + nrm * .004], .009, n=3, samples=2); P.add(sv, sf, P.C('trim'), 'head')
    line([(-.55, .42, 1), (-.2, .5, 1), (.15, .48, 1), (.5, .38, 1)], 7)
    line([(.42, -.05, 1), (.5, -.25, 1), (.48, -.45, 1)], 4)

def top_gown(P):
    """the creature's bride: a tattered wedding gown to the ground, with bandaged arms"""
    prof = [(.04, .8), (.2, .72), (.45, .62), (.7, .54), (.85, .5), (1.0, .47)] + [(y, r + .006) for y, r in TORSO[3:]]   # wide enough at the waist to cover any trousers
    torso(P, prof, n=30, skirt=.8, wobble=lambda a, y: 1 + .03 * math.cos(a * 14) * smooth01((.75 - y) / .5))
    v, f = ring(.98, .48, .4, .035, flat=1.2, samples=26); P.add(v, f, P.C('trim'), 'spine')   # waist ribbon
    v, f = blob(V((0, .98, .41)), (.07, .05, .03), 3); P.add(v, f, P.C('detail'), 'spine')
    collar(P, P.C('trim'), y=1.52, rx=.3, rz=.27, tube=.045)
    # a darker torn band round the hem, then long rags hanging from it
    hv, hf = lathe([(.03, .815), (.14, .75), (.15, .74)], 30, .8, wobble=lambda a, y: 1 + .05 * math.sin(a * 13 + .7))
    P.add(hv, hf, P.C('trim', -.12), skirt_bones(hv))
    for k in range(18):
        a = TAU * k / 18 + .15; r = .8 + .02 * (k % 2)
        L = .16 + .1 * ((k * 7) % 3) / 2
        tv, tf = pillow([(-.07, 0), (.07, 0), (.03, -L * .7), (.0, -L), (-.04, -L * .6)], .014, .05)
        out = V((math.cos(a), 0, math.sin(a))); M = at(frame_from(V((0, 1, 0)), out), V((math.cos(a) * r, .14, math.sin(a) * r * .8)))
        tv = xform(tv, M); P.add(tv, tf, P.C('trim', -.1 if k % 2 else -.03), skirt_bones(tv))
    # tears in the skirt: dark ragged slits
    for (a, y0, L) in [(.4, .55, .3), (1.3, .4, .25), (2.4, .6, .35), (3.6, .45, .28), (4.6, .58, .3), (5.5, .38, .22)]:
        r0 = lambda y: (lerp(.62, .54, (y - .45) / .25) if y > .45 else lerp(.72, .62, (y - .2) / .25)) + .015
        pts = [V((math.cos(a + .03 * math.sin(k * 2.1)) * r0(y0 - k * L / 4), y0 - k * L / 4, math.sin(a + .03 * math.sin(k * 2.1)) * r0(y0 - k * L / 4) * .8)) for k in range(5)]
        tv, tf = sweep(pts, lambda t: .022 * math.sin(math.pi * t) + .004, n=4, samples=8, flat=.4); P.add(tv, tf, P.C('#4a4038'), skirt_bones(tv))
    # bandaged arms: thick wraps from the short sleeve to the wrist, with loose ends
    sleeves(P, t_end=.32, r0=.15, r1=.14, cuff=P.C('trim'))
    for s in (1, -1):
        arm = 'arm.L' if s > 0 else 'arm.R'
        path = catmull(arm_path(s), 21)
        for k in range(8):
            i0 = 6 + k * 2 if k < 7 else 19; a, b = path[min(i0, 20)], path[min(i0 + 1, 20)]; d = (b - a).normalized()
            rv, rf = ring(0, .122, .122, .03, n=5, samples=14, flat=.6)
            P.add(xform(rv, at(frame_from(d, V((0, 0, 1))), a) @ TRS((0, 0, 0), (.3 * (1 if k % 2 else -1), 0, 0))), rf, P.C('detail', -.1 if k % 2 else 0), arm)
        e = path[12]; ev, ef = pillow([(-.025, 0), (.025, 0), (.015, -.16), (-.01, -.13)], .008, .03)
        P.add(xform(ev, TRS(tuple(e + V((s * .1, -.02, .04))), (0, 0, s * .3))), ef, P.C('detail', -.1), arm)

def hat_veil(P):
    """the creature's bride: a long torn veil and a crown of pale flowers"""
    band = [head_pt(1.0, a, .06) for a in [TAU * i / 22 for i in range(22)]]
    bv, bf = sweep(band, .028, n=5, samples=34, closed=True); P.add(bv, bf, P.C('trim', -.2), 'head')
    for k in range(9):
        ph = math.pi / 2 + (k - 4) * .32
        p = head_pt(.98, ph, .1)
        for j in range(5):
            a = TAU * j / 5
            q = p + V((math.cos(a) * .05, math.sin(a) * .05, 0))
            v, f = blob(q, (.04, .04, .025), 2); P.add(v, f, P.C('trim'), 'head')
        v, f = blob(p + V((0, 0, .02)), (.025, .025, .02), 2); P.add(v, f, P.C('detail'), 'head')
    # the veil: starts at the flower crown, follows the back of the head, then drapes in onto the
    # shoulders and falls down the back in soft folds to a torn hem; see-through (glow='sheer':
    # js/models.js draws it at 62% opacity, so the hair shows through)
    rows, cols, th = 16, 30, .014
    body = [(.5, .67), (.7, .58), (.8, .52), (1.0, .49), (1.22, .48), (1.38, .44), (1.5, .38), (1.62, .34)]   # outside the gown too
    def body_r(y):
        if y <= body[0][0]: return body[0][1]
        for (y0, r0), (y1, r1) in zip(body, body[1:]):
            if y0 <= y <= y1: return lerp(r0, r1, (y - y0) / (y1 - y0))
        return body[-1][1]
    def over_hair(th, ph, off):   # the back of the head, then down over even the longest hair
        k = 1.7
        if th <= k: return head_pt(th, ph, off)
        q = head_pt(k, ph, off); return q + V((q.x - HC.x, 0, (q.z - HC.z) * .7)) * (th - k) * .2 - V((0, (th - k) * .95, 0))
    def pt(t, u, off=0.0):
        ph = -math.pi / 2 + (u - .5) * 2.6                   # round the back, from beside one ear to the other
        fold = .06 * math.sin(u * TAU * 5.5) * smooth01((t - .12) / .35)   # soft folds, gathered at the crown
        if t <= .55:
            return over_hair(lerp(1.0, 2.38, t / .55), ph, .15 + off + fold * .6)
        top = over_hair(2.38, ph, .15 + off + fold * .6)
        k = (t - .55) / .45
        y = lerp(top.y, .5, k)
        if t > .9: y -= .11 * (math.sin(u * 37 + 1.3) * .5 + .5) * (t - .9) / .1   # torn hem
        Rt = math.hypot(top.x, top.z / .84)
        R = lerp(Rt, max(Rt * .92, body_r(y) + .1), smooth01(k)) + .05 * k + off + fold
        return V((math.cos(ph) * R, y, math.sin(ph) * R * .84))
    vs, fs = [], []   # one sheet of cloth, drawn from both sides (two layers would look too solid)
    for i_ in range(rows + 1):
        for k in range(cols + 1): vs.append(pt(i_ / rows, k / cols))
    for i_ in range(rows):
        for k in range(cols):
            a = i_ * (cols + 1) + k; fs.append((a + cols + 1, a + cols + 2, a + 1, a))
    bones = ['head' if v.y > 1.62 else 'spine' for v in vs]   # the part on the shoulders moves with the body
    P.add(vs, fs, P.C('main'), bones, glow='sheer')
    # a thin lace edge down both sides and along the torn hem, so the veil's shape reads from far away
    for path in ([pt(i_ / rows, 0, .01) for i_ in range(rows + 1)], [pt(i_ / rows, 1, .01) for i_ in range(rows + 1)],
                 [pt(1.0, k / cols, .01) for k in range(cols + 1)]):
        ev, ef = sweep(path, .016, n=4, samples=len(path) * 2)
        P.add(ev, ef, P.C('trim', .06), ['head' if v.y > 1.62 else 'spine' for v in ev])

# ----------------------------------------------------------------------
# Batch 2: phantom, lab assistant, werewolf, swamp monster
# ----------------------------------------------------------------------
def _face_shell(P, inside, slot_of, x0=-.66, x1=.66, y0=-.36, y1=.62, nx=44, ny=30, off=.035, th=.022, bone='head'):
    """a thin shell that hugs the face: grid in direction space (x, y, 1) projected on the head.
    inside(x, y) -> keep this cell; slot_of(x, y) -> its colour slot"""
    hs = P.hs; grid = {}
    cx = lambda i: lerp(x0, x1, i / nx)
    cy = lambda j: lerp(y0, y1, j / ny)
    keep = {(i, j) for i in range(nx) for j in range(ny) if inside(cx(i + .5), cy(j + .5))}
    # the cells make stairs along every edge and colour border: slide those corners onto a smooth line
    cell = {k: slot_of(cx(k[0] + .5), cy(k[1] + .5)) for k in keep}; line = {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            for q, c1, c2 in (((i + 1, j), (i, j - 1), (i, j)), ((i, j + 1), (i - 1, j), (i, j))):
                if cell.get(c1) != cell.get(c2): line.setdefault((i, j), []).append(q); line.setdefault(q, []).append((i, j))
    at2 = {(i, j): (cx(i), cy(j)) for i in range(nx + 1) for j in range(ny + 1)}
    for _ in range(3):
        at2.update({k: tuple(.4 * at2[k][d] + .3 * (at2[q[0]][d] + at2[q[1]][d]) for d in (0, 1)) for k, q in line.items() if len(q) == 2})
    for side, o in ((0, off), (1, off + th)):
        for k, (x, y) in at2.items():
            p, n = hs.hit(V((x, y, 1))); grid[(side,) + k] = p + n * o
    groups = {}
    for (i, j) in keep:
        sl = slot_of(lerp(x0, x1, (i + .5) / nx), lerp(y0, y1, (j + .5) / ny))
        g = groups.setdefault(sl, ([], [], {}))
        def vid(key):
            if key not in g[2]: g[2][key] = len(g[0]); g[0].append(grid[key])
            return g[2][key]
        a, b, c, d = (0, i, j), (0, i + 1, j), (0, i + 1, j + 1), (0, i, j + 1)
        g[1].append(tuple(vid(k) for k in (a, b, c, d)))                     # outside, facing out
        g[1].append(tuple(vid((1,) + k[1:]) for k in (d, c, b, a)))         # (the shell's two skins)
        for (n1, n2), (di, dj) in (((a, b), (0, -1)), ((b, c), (1, 0)), ((c, d), (0, 1)), ((d, a), (-1, 0))):
            if (i + di, j + dj) not in keep:                                  # close the open edges
                g[1].append((vid(n2), vid(n1), vid((1,) + n1[1:]), vid((1,) + n2[1:])))
    for sl, (vs, fs, _) in groups.items(): P.add(vs, fs, sl, bone)

def face_operamask(P):
    """the phantom (Leroux's opera ghost): our own mask, a midnight domino that covers the brow and
    both eyes, swept up into points at the temples, edged in gold, with a gold curl on one side"""
    top = lambda x: .36 + .2 * (abs(x) / .62) ** 2.2
    bot = lambda x: -.05 - .2 * math.exp(-(x / .13) ** 2) + .12 * (abs(x) / .62) ** 2
    eye = lambda x, y: ((abs(x) - .26) / .17) ** 2 + ((y + .03) / .16) ** 2
    def inside(x, y): return abs(x) < .62 and bot(x) < y < top(x) and eye(x, y) > 1
    def slot_of(x, y):
        edge = min(top(x) - y, y - bot(x), .62 - abs(x), (math.sqrt(eye(x, y)) - 1) * .17)
        return P.C('trim') if edge < .04 else P.C('main')
    _face_shell(P, inside, slot_of)
    # a gold curl at the left temple, and a strap round the back of the head
    hs = P.hs; curl = []
    for k in range(14):
        a = k / 13 * 4.6; r = .14 * (1 - k / 16)
        p, n = hs.hit(V((-.48 + math.cos(a) * r, .3 + math.sin(a) * r, 1))); curl.append(p + n * .065)
    v, f = sweep(curl, lambda t: .018 * (1 - t * .5), n=5, samples=28); P.add(v, f, P.C('trim'), 'head')
    strap(P, [head_pt(1.42, ph, .05) for ph in [math.pi / 2 + .42 + (TAU - .84) * i / 18 for i in range(19)]], .02, P.C('main', -.15), samples=46)

def back_operacloak(P):
    """the phantom: a long opera cloak worn round the shoulders and open at the front, black outside
    and lined in deep red, with the red turned back along both front edges and a chain at the throat"""
    prof = [(.42, .76), (.7, .74), (.9, .73), (1.1, .69), (1.3, .57), (1.45, .45), (1.56, .36), (1.64, .3)]
    def rr(y):
        for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
            if y0 <= y <= y1: return lerp(r0, r1, (y - y0) / (y1 - y0))
        return prof[-1][1]
    gap = .5                                     # half the opening at the front, in radians
    na, ny = 34, 12
    def pt(i, j, inset=0.0, extra=0.0):
        a = math.pi / 2 + gap + (TAU - 2 * gap) * i / na
        y = lerp(prof[0][0], prof[-1][0], j / ny)
        if j == 0: y -= .05 * (math.sin(a * 7) * .5 + .5)                      # soft hem
        r = (rr(y) - inset + extra) * (1 + .045 * math.sin(a * 11) * smooth01((1.2 - y) / .5))   # folds
        return V((math.cos(a) * r, y, math.sin(a) * r * .84))
    vs, fs, sl = [], [], []
    def grid(inset, flip, slot):
        base = len(vs)
        for i in range(na + 1):
            for j in range(ny + 1): vs.append(pt(i, j, inset)); sl.append(slot)
        for i in range(na):
            for j in range(ny):
                a = base + i * (ny + 1) + j; q = (a, a + ny + 1, a + ny + 2, a + 1)
                fs.append(tuple(reversed(q)) if flip else q)
        return base
    o = grid(0.0, False, P.C('main')); n = grid(.03, True, P.C('trim'))
    for i in range(na):   # hem between the two skins
        a, b = o + i * (ny + 1), o + (i + 1) * (ny + 1); fs.append((a, n + i * (ny + 1), n + (i + 1) * (ny + 1), b))
    for j in range(ny):   # front edges
        for i, fl in ((0, False), (na, True)):
            a, b = o + i * (ny + 1) + j, n + i * (ny + 1) + j
            q = (a, a + 1, b + 1, b); fs.append(tuple(reversed(q)) if fl else q)
    P.add(vs, fs, sl, skirt_bones(vs, .9))
    # the red lining turned back along each front edge
    for s_, i0, i1 in ((1, 0, 3), (-1, na - 3, na)):
        lv, lf = [], []
        for i in range(i0, i1 + 1):
            for j in range(1, ny + 1): lv.append(pt(i, j, 0.0, .014 + .006 * (1 - abs(i - (i0 + i1) / 2) / 2)))
        cols = ny
        for i in range(i1 - i0):
            for j in range(cols - 1):
                a = i * cols + j; q = (a, a + cols, a + cols + 1, a + 1); lf.append(q)
        P.add(lv, lf, P.C('trim', .03), skirt_bones(lv, .9))
    v, f = ring(1.63, .32, .29, .05, flat=1.0, samples=24); P.add(v, f, P.C('main', -.1), 'spine')
    chain = [V((-.17, 1.56, .25)), V((0, 1.46, .32)), V((.17, 1.56, .25))]
    v, f = sweep(chain, .017, n=4, samples=12); P.add(v, f, P.C('detail'), 'spine')
    for s_ in (1, -1):
        b, bf = blob((s_ * .17, 1.56, .26), (.05, .05, .028), 3); P.add(b, bf, P.C('detail'), 'spine')

def top_labcoat(P):
    """the lab assistant: a white lab coat to the knee with a brown leather apron tied over it"""
    torso(P, _coat_prof(.34, .6), n=24, skirt=.76)
    sleeves(P, r0=.135, r1=.128, flare=.02, cuff=P.C('main', -.06), cuff_r=.165)
    r = torso_r(.34) + .18; v, f = ring(.34, .6, .48, .03, flat=1.3); P.add(v, f, P.C('main', -.08), skirt_bones(v))
    for s in (1, -1):   # lapels
        lv, lf = pillow([(0, 0), (s * .2, .03), (s * .14, -.22), (s * .03, -.4)], .022, .045)
        lf = lf if s > 0 else [tuple(reversed(x)) for x in lf]
        P.add(xform(lv, TRS((s * .08, 1.55, torso_front(1.4).z + .03), (-.22, s * .32, 0))), lf, P.C('main', -.05), 'spine')
    # pens in the breast pocket (left), peeking over the apron bib
    for k, c in enumerate(('#3a6ad0', '#d04a3a')):
        pv, pf = sweep([V((.3 + k * .05, 1.26, .36)), V((.3 + k * .05, 1.38, .34))], .018, n=5, samples=2); P.add(pv, pf, P.C(c), 'spine')
    # apron: a leather bib and skirt that wraps the front, with a neck strap and ties
    ap = [(-.2, 1.32), (.2, 1.32), (.22, 1.06), (.36, .92), (.38, .32), (-.38, .32), (-.36, .92), (-.22, 1.06)]
    coat = _coat_prof(.34, .6)
    def coat_r(y):   # the coat's own radius at height y (the same profile the coat is lathed from)
        if y <= coat[0][0]: return coat[0][1]
        for (y0, r0), (y1, r1) in zip(coat, coat[1:]):
            if y0 <= y <= y1: return lerp(r0, r1, (y - y0) / (y1 - y0))
        return coat[-1][1]
    def onfront(x, y, extra=.06):
        r0 = coat_r(y)                                     # the coat is an ellipse: x = r cos a, z = .8 r sin a
        z = .8 * math.sqrt(max(1e-4, r0 * r0 - min(x * x, r0 * r0 * .97)))
        return V((x, y, z + extra))
    av, af = pillow(ap, .022, .05)
    av = [onfront(q.x, q.y, .06 + q.z * .6) for q in av]   # one piece, bib to hem, a clear gap in front of the coat
    P.add(av, af, P.C('trim'), skirt_bones(av))
    pk = [(-.13, .78), (.13, .78), (.13, .6), (-.13, .6)]   # big apron pocket with a wrench
    pv, pf = pillow(pk, .015, .05); pv = [onfront(q.x, q.y, .095 + q.z * .5) for q in pv]; P.add(pv, pf, P.C('trim', -.12), skirt_bones(pv))
    wv, wf = sweep([onfront(.06, .74, .115), onfront(.07, .88, .115)], .016, n=5, samples=2); P.add(wv, wf, P.C('#9aa0a8'), skirt_bones(wv))
    wv, wf = ring(0, .03, .03, .012, n=4, samples=10); wv = xform(wv, TRS(tuple(onfront(.07, .9, .115)), (math.pi / 2, 0, 0))); P.add(wv, wf, P.C('#9aa0a8'), skirt_bones(wv))
    v, f = sweep([onfront(-.19, 1.3, .07), V((-.18, 1.58, .14)), V((0, 1.66, -.05)), V((.18, 1.58, .14)), onfront(.19, 1.3, .07)], .022, n=4, samples=16, flat=.5)
    P.add(v, f, P.C('trim', -.1), 'spine')
    r = coat_r(.98) + .02; v, f = ring(.98, r, r * .8 + .02, .028, flat=1.5, samples=26); P.add(v, f, P.C('trim', -.1), 'spine')   # ties round the waist (under the apron at the front)
    for s in (1, -1):
        zb = coat_r(.9) * .8 + .04
        tv, tf = sweep([V((s * .05, .98, -coat_r(.98) * .8 - .04)), V((s * .14, .86, -zb - .03)), V((s * .1, .74, -coat_r(.74) * .8 - .05))], .02, n=4, samples=8, flat=.5); P.add(tv, tf, P.C('trim', -.1), skirt_bones(tv))
        b, bf = blob(onfront(s * .17, 1.29, .085), (.03, .03, .015), 2); P.add(b, bf, P.C('detail'), 'spine')

def face_goggles(P):
    """the lab assistant's star piece: wild scientist goggles. Two oversized lenses that don't match,
    thick brass rims, glowing tinted glass you can see the eyes through, dials and a flip-out loupe"""
    hs = P.hs
    lens = {1: (.2, P.C('detail')), -1: (.16, P.C('detail', .25))}     # left big, right smaller and lighter
    for s in (1, -1):
        rad, tint = lens[s]
        p, n = eye_spot(P, s, .13)
        M = at(frame_from(V((0, 1, 0)), V((s * .2, 0, 1))), p)
        # deep brass barrel + rim
        bv, bf = lathe([(-.09, rad + .02), (-.02, rad + .045), (.03, rad + .05), (.035, rad + .02)], 22, 1.0, cap0=False, cap1=False)
        P.add(xform(bv, M @ TRS((0, 0, 0), (math.pi / 2, 0, 0))), bf, P.C('main'), 'head')
        rv, rf = ring(0, rad + .035, rad + .035, .028, n=6, samples=26)
        P.add(xform(rv, M @ TRS((0, 0, .035), (math.pi / 2, 0, 0))), rf, P.C('main', .12), 'head')
        for k in range(8):   # rivets
            a = TAU * k / 8 + .2
            b, bf2 = blob(M @ V((math.cos(a) * (rad + .045), math.sin(a) * (rad + .045), .05)), (.013, .013, .013), 2); P.add(b, bf2, P.C('main', -.2), 'head')
        # tinted glass (see-through) and a thin glowing ring just inside the rim
        gv, gf = pillow([(math.cos(a) * rad, math.sin(a) * rad) for a in [TAU * i / 20 for i in range(20)]], .008, .07)
        P.add(xform(gv, M @ TRS((0, 0, .02))), gf, tint, 'head', glow='sheer')
        iv, if_ = ring(0, rad - .012, rad - .012, .009, n=4, samples=24)
        P.add(xform(iv, M @ TRS((0, 0, .026), (math.pi / 2, 0, 0))), if_, tint, 'head', glow=True)
    # nose bridge, two dials on the big lens, a toggle, and a flip-out loupe on the small one
    a, _ = eye_spot(P, 1, .14); b, _ = eye_spot(P, -1, .14)
    v, f = sweep([a + V((-.2, .02, -.02)), V((0, a.y + .06, a.z + .04)), b + V((.17, .02, -.02))], .03, n=6, samples=10); P.add(v, f, P.C('main'), 'head')
    p, _ = eye_spot(P, 1, .14)
    for k, (dx, dy, r_) in enumerate(((.2, .17, .05), (.25, .02, .035))):
        c = p + V((dx, dy, -.05))
        dv, df = lathe([(0, r_), (.035, r_), (.04, 0)], 14, 1.0); P.add(xform(dv, TRS(tuple(c), (math.pi / 2, .5, 0))), df, P.C('main', -.1), 'head')
        fv, ff = pillow([(math.cos(t) * r_ * .78, math.sin(t) * r_ * .78) for t in [TAU * i / 14 for i in range(14)]], .006, .04)
        P.add(xform(fv, TRS(tuple(c + V((.012, 0, .04))), (0, .5, 0))), ff, P.C('#f4efe0'), 'head')
        nv, nf = sweep([c + V((.012, 0, .048)), c + V((.012 + r_ * .5, r_ * .5, .046))], .006, n=3, samples=2); P.add(nv, nf, P.C('#c03a2a'), 'head')
    tv, tf = sweep([p + V((-.02, .25, -.04)), p + V((.02, .33, -.02))], .014, n=4, samples=2); P.add(tv, tf, P.C('main', -.2), 'head')
    kb, kf = blob(p + V((.02, .34, -.02)), (.028, .028, .028), 2); P.add(kb, kf, P.C('#c03a2a'), 'head')
    q, _ = eye_spot(P, -1, .14)
    arm = [q + V((-.18, .08, -.04)), q + V((-.24, -.06, .06)), q + V((-.14, -.17, .14))]
    v, f = sweep(arm, .014, n=4, samples=8); P.add(v, f, P.C('main'), 'head')
    M = at(frame_from(V((0, 1, 0)), V((-.3, 0, 1))), arm[-1] + V((.04, -.03, .02)))
    rv, rf = ring(0, .065, .065, .016, n=5, samples=18); P.add(xform(rv, M @ TRS((0, 0, 0), (math.pi / 2, 0, 0))), rf, P.C('main'), 'head')
    gv, gf = pillow([(math.cos(a) * .058, math.sin(a) * .058) for a in [TAU * i / 14 for i in range(14)]], .006, .04)
    P.add(xform(gv, M), gf, P.C('detail', .4), 'head', glow='sheer')
    # leather strap round the head
    strap(P, [head_pt(1.55, ph, .05) for ph in [math.pi / 2 + .4 + (TAU - .8) * i / 20 for i in range(21)]], .03, P.C('trim'), samples=50)

def back_sparkjar(P):
    """the lab assistant: a glass jar of crackling light strapped to the back, with brass caps"""
    c = V((0, 1.12, -.6)); M = TRS(tuple(c), (.12, 0, 0))
    gv, gf = lathe([(-.3, .17), (-.26, .2), (.26, .2), (.3, .17)], 18, 1.0, cap0=False, cap1=False)
    P.add(xform(gv, M), gf, P.C('detail', .3), 'back', glow='sheer')
    for y, r_ in ((-.33, .2), (.33, .2)):
        cv, cf = lathe([(-.05, r_ + .02), (.05, r_ + .02), (.06, 0)] if y > 0 else [(-.06, 0), (-.05, r_ + .02), (.05, r_ + .02)], 18, 1.0)
        P.add(xform(cv, M @ TRS((0, y, 0))), cf, P.C('main'), 'back')
    bolt = [V((-.05, .24, 0)), V((.06, .1, .02)), V((-.04, .02, -.02)), V((.07, -.1, .01)), V((-.03, -.24, 0))]
    v, f = sweep([M @ q for q in bolt], .03, n=5, samples=14); P.add(v, f, P.C('detail'), 'back', glow=True)
    for k in range(3):   # coils
        v, f = ring(0, .215, .215, .014, n=4, samples=20); P.add(xform(v, M @ TRS((0, -.15 + k * .15, 0))), f, P.C('main', -.15), 'back')
    for s in (1, -1):   # straps over the shoulders
        v, f = sweep([V((s * .17, .95, -.42)), V((s * .2, 1.4, -.36)), V((s * .2, 1.58, .05)), V((s * .19, 1.3, .36))], .03, n=4, samples=14, flat=.4)
        P.add(v, f, P.C('trim'), 'spine')

def hat_wolfears(P):
    """the werewolf: big furry ears that poke through any hair, with a tuft between them"""
    for s in (1, -1):
        base = head_pt(.62, math.pi / 2 - s * 1.05, .02)
        outline = [(-.22, 0), (.22, 0), (.06, .56), (-.03, .5)]
        ov, of = pillow(outline, .055, .05)
        M = at(frame_from(V((s * .35, 1, 0)), V((s * .2, .1, 1))), base) @ TRS((0, 0, 0), (0, 0, 0), (1, 1, 1))
        of = of if s > 0 else [tuple(reversed(x)) for x in of]
        P.add(xform(ov, M), of, P.C('main'), 'head')
        iv, if_ = pillow([(-.13, .06), (.13, .06), (.04, .42), (-.02, .38)], .02, .04)
        P.add(xform(iv, M @ TRS((0, 0, .04))), if_ if s > 0 else [tuple(reversed(x)) for x in if_], P.C('trim'), 'head')
        for k in range(3):   # fur at the base of each ear
            tuft(P, base + V((s * (.06 * k - .06), .02, .05)), (s * .3 * (k - 1), .5, .6), .13, .04, slot=P.C('main', -.08))
    for k in range(4):
        tuft(P, head_pt(.25 + k * .04, math.pi / 2 + (k - 1.5) * .3, .02), ((k - 1.5) * .3, .6, .7), .2, .045, slot=P.C('main', .05))

def face_wolfmuzzle(P):
    """the werewolf: a furry snout with a big dark nose, little fangs and shaggy cheek fur"""
    hs = P.hs
    p, n = hs.hit(V((0, -.42, 1)))
    c = p + n * .08
    mv, mf = blob(c + V((0, .02, .04)), (.2, .13, .15), 3); P.add(mv, mf, P.C('main'), 'head')
    for s in (1, -1):
        cv, cf = blob(c + V((s * .1, -.04, .07)), (.12, .09, .1), 3); P.add(cv, cf, P.C('trim'), 'head')   # muzzle pads
    nv, nf = blob(c + V((0, .09, .17)), (.07, .05, .045), 3); P.add(nv, nf, P.C('detail'), 'head')
    hv, hf = blob(c + V((-.02, .115, .2)), (.02, .012, .01), 2); P.add(hv, hf, P.C('#ffffff'), 'head')
    lv, lf = sweep([c + V((-.1, -.06, .15)), c + V((0, -.03, .19)), c + V((.1, -.06, .15))], .012, n=4, samples=8); P.add(lv, lf, P.C('detail'), 'head')
    for s in (1, -1):   # fangs
        fv, ff = lathe([(0, .025), (.07, 0)], 8, 1.0)
        P.add(xform(fv, TRS(tuple(c + V((s * .07, -.06, .16))), (math.pi, 0, 0))), ff, P.C('#fbf7ec'), 'head')
        for k in range(4):   # shaggy cheek fur
            q, m = hs.hit(V((s * (.62 + .04 * k), -.25 - .08 * k, .7)))
            tuft(P, q + m * .02, (s * .9, -.3 - .2 * k, .3), .2 - .02 * k, .05, slot=P.C('main', -.06 * (k % 2)))

def top_tornshirt(P):
    """the werewolf: a shirt split at the seams, fur bursting out at the chest, arms and furry hands"""
    torso(P, [(.8, .45)] + [(y, r + .012) for y, r in TORSO[1:]], n=24, wobble=_ragged(7, .1, .6))
    sleeves(P, t_end=.5, r0=.15, r1=.145, bumps=5)
    for (x, y, w, h) in [(.24, 1.08, .09, .14), (-.18, .95, .08, .12), (.05, 1.3, .06, .1)]:   # rips with fur showing
        n = V((x, 0, .45)).normalized(); M = at(frame_from(V((0, 1, 0)), n), torso_front(y, extra=.035) + V((x, 0, 0)))
        rv, rf = pillow([(-w, -h), (w * .3, -h * .6), (w, 0), (w * .2, h), (-w * .7, h * .5)], .012, .04)
        P.add(xform(rv, M), rf, P.C('detail'), 'spine')
    for k in range(9):   # fur bursting out of the collar
        a = math.pi / 2 + (k - 4) * .28
        b0 = V((math.cos(a) * .2, 1.52, math.sin(a) * .2 * .8 + .03))
        tuft(P, b0, (math.cos(a) * .5, .7, math.sin(a) + .4), .16, .05, slot=P.C('detail', .06 * (k % 2)), bone='spine')
    for s in (1, -1):
        arm = 'arm.L' if s > 0 else 'arm.R'
        path = catmull(arm_path(s), 21)
        fv, ff = sweep(path[9:19], lambda t: .1 + .015 * abs(math.sin(t * math.pi * 6)), n=8, samples=12); P.add(fv, ff, P.C('detail'), arm)
        for k in range(4):   # shaggy cuff where the sleeve tore
            q = path[10] + V((math.cos(k * 1.6) * .1, 0, math.sin(k * 1.6) * .1))
            tuft(P, q, (s * .3, -.6, .2), .12, .04, slot=P.C('detail', -.05), bone=arm)
        hv, hf = blob((s * .62, .9, .05), (.14, .14, .14), 3); P.add(hv, hf, P.C('detail'), arm)   # furry hand
        for k in range(3):   # claws
            cv, cf = lathe([(0, .02), (.06, 0)], 6, 1.0)
            P.add(xform(cv, TRS((s * (.6 + .04 * (k - 1)), .82, .14 + .02 * (1 - abs(k - 1))), (2.2, 0, 0))), cf, P.C('#f4efe0'), arm)

def back_wolftail(P):
    """the werewolf: a big bushy tail"""
    pts = [V((0, .82, -.4)), V((0, .66, -.68)), V((0, .72, -.98)), V((0, .98, -1.14))]
    v, f = sweep(pts, lambda t: .09 + .14 * math.sin(math.pi * min(1, t * 1.15)) ** .8 + .02 * math.sin(t * 40), n=10, samples=18)
    P.add_split(v, f, lambda c: P.C('trim') if c.y > .9 and c.z < -1.0 else P.C('main'), 'back')

def shoes_wolfpaws(P):
    """the werewolf: big furry feet with claws"""
    def b(s, leg):
        v, f = blob((s * .19, .13, .08), (.19, .14, .27), 3); P.add(v, f, P.C('main'), leg)
        v, f = lathe([(.1, .18), (.22, .16), (.34, .18), (.36, 0)], 12, 1.0, wobble=lambda a, y: 1 + .12 * max(0.0, math.cos(a * 7)) * smooth01((y - .25) / .1))
        P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('main', -.06), leg)
        for k in range(3):
            cv, cf = lathe([(0, .026), (.08, 0)], 6, 1.0)
            P.add(xform(cv, TRS((s * .19 + (k - 1) * .09, .07, .33 - .02 * abs(k - 1)), (math.pi / 2 + .3, 0, 0))), cf, P.C('trim'), leg)
        v, f = blob((s * .19, .02, .07), (.19, .03, .27), 3); P.add(v, f, P.C('detail'), leg)
    each_foot(P, b)

def hat_swampcrown(P):
    """the swamp monster (our own creature): a dripping cap of moss with reeds and a lily pad on top"""
    def off(th, ph): return .07 + .035 * math.sin(ph * 7 + th * 5) + .02 * math.sin(ph * 13)
    edge = lambda ph: 1.0 + .42 * smooth01((.8 - math.sin(ph)) / .7) + .05 * math.sin(ph * 6)   # open at the face
    v, f = polar_cap(edge, off, 0.0, 32, 9)
    P.add(v, f, lambda i, q: P.C('main', -.08 if (q.x * 9 + q.z * 7) % 1 < .5 else .04), 'head')
    for k in range(16):   # drips of moss hanging down
        ph = TAU * k / 16 + .1
        if math.sin(ph) > .55: continue      # keep the face clear
        q = head_pt(edge(ph) - .04, ph, .07)
        L = .2 + .14 * ((k * 5) % 3) / 2
        tv, tf = sweep([q, q + V((math.cos(ph) * .05, -L * .6, -math.sin(ph) * -.05)), q + V((math.cos(ph) * .06, -L, math.sin(ph) * .06))],
                       lambda t: .05 * (1 - t) + .012, n=5, samples=6)
        P.add(tv, tf, P.C('main', -.12 if k % 2 else 0), 'head')
    for (ph, th, h, lean) in [(2.4, .55, .62, .18), (2.9, .7, .5, .3), (.5, .6, .56, -.2), (4.2, .5, .44, .1)]:   # reeds with seed heads
        q = head_pt(th, ph, .06); d = (q - HC).normalized() * lean + V((0, 1, 0))
        v, f = sweep([q, q + d * h * .5 + V((.02, 0, 0)), q + d * h], .018, n=4, samples=6); P.add(v, f, P.C('trim'), 'head')
        hb, hf = blob(q + d * (h + .08), (.045, .11, .045), 3, r=(0, 0, -lean)); P.add(hb, hf, P.C('trim', -.35), 'head')
    pad = [(math.cos(a) * .3, math.sin(a) * .3) for a in [.35 + (TAU - .7) * i / 18 for i in range(19)]] + [(0, 0)]
    pv, pf = pillow(pad, .02, .07)
    M = TRS((.18, 2.67, .06), (-math.pi / 2 + .25, .4, .15))
    P.add(xform(pv, M), pf, P.C('detail'), 'head')
    for k in range(6):   # a pale pink flower on the pad
        a = TAU * k / 6
        fv, ff = blob(M @ V((math.cos(a) * .06 - .1, math.sin(a) * .06 + .08, .05)), (.05, .03, .025), 2, r=(0, 0, a)); P.add(fv, ff, P.C('#f2a6c6'), 'head')
    cb, cf2 = blob(M @ V((-.1, .08, .07)), (.03, .03, .03), 2); P.add(cb, cf2, P.C('#f4d24a'), 'head')

def face_gills(P):
    """the swamp monster: three gill flaps on each cheek and a few scales on the brow
    (wide enough that the colour shows inside the ink outline)"""
    hs = P.hs
    for s in (1, -1):
        for k in range(3):
            p, n = hs.hit(V((s * (.5 + .085 * k), -.26 - .03 * k, 1)))
            M = at(frame_from(V((s * .15, 1, 0)), n), p + n * .02)
            gv, gf = pillow([(0, -.12), (s * .05, -.07), (s * .065, 0), (s * .05, .07), (0, .12), (s * .02, 0)], .022, .03)
            P.add(xform(gv, M), gf if s > 0 else [tuple(reversed(x)) for x in gf], P.C('main', -.1 * k), 'head')
    for (x, y) in [(-.3, .36), (-.16, .42), (.3, .38), (.17, .32)]:
        p, n = hs.hit(V((x, y, 1)))
        M = at(frame_from(V((0, 1, 0)), n), p + n * .015)
        sv, sf = pillow([(math.cos(a) * .065, math.sin(a) * .05 - (.02 if math.sin(a) < 0 else 0)) for a in [TAU * i / 10 for i in range(10)]], .012, .03)
        P.add(xform(sv, M), sf, P.C('trim'), 'head')

def top_mossy(P):
    """the swamp monster: a body of moss and weed, hanging in strands, wound with vines"""
    torso(P, [(.66, .5), (.8, .47)] + [(y, r + .03) for y, r in TORSO[1:]], n=26, skirt=.8,
          wobble=lambda a, y: 1 + .06 * math.sin(a * 9 + y * 11) + .04 * math.sin(a * 17 + 2))
    sleeves(P, r0=.15, r1=.14, bumps=7)
    for k in range(22):   # strands of weed hanging from the hem and shoulders
        a = TAU * k / 22 + .13
        y0 = .7 if k % 3 else 1.3
        r0 = (.5 if y0 < 1 else torso_r(y0) + .03) * (1.0 + .06 * math.sin(a * 9))
        q = V((math.cos(a) * r0, y0, math.sin(a) * r0 * .8))
        L = .22 + .12 * ((k * 7) % 4) / 3
        out = V((math.cos(a), 0, math.sin(a) * .8)) * .05
        tv, tf = sweep([q, q + out + V((0, -L * .5, 0)), q + out * 1.4 + V((.02, -L, 0))], lambda t: .04 * (1 - t) + .01, n=5, samples=6)
        P.add(tv, tf, P.C('main', -.15 if k % 2 else -.05), skirt_bones(tv, .8))
    vine = [V((math.cos(a) * (torso_r(1.45 - a * .07) + .05), 1.45 - a * .07, math.sin(a) * (torso_r(1.45 - a * .07) + .05) * .8)) for a in [i * .45 for i in range(22)]]
    v, f = sweep(vine, .025, n=5, samples=60); P.add(v, f, P.C('trim'), 'spine')
    for k in range(0, 22, 3):   # leaves on the vine
        q = vine[k]; n = V((q.x, 0, q.z)).normalized()
        lv, lf = pillow([(0, 0), (.08, .07), (.06, .15), (0, .22), (-.06, .15), (-.08, .07)], .014, .035)
        P.add(xform(lv, at(frame_from(V((.4, 1, 0)), n), q + n * .03)), lf, P.C('#5f9a3a'), 'spine')
    for (x, y, z) in [(.3, 1.45, .1), (-.26, 1.5, -.05)]:   # little mushrooms on the shoulders
        sv, sf = sweep([V((x, y, z)), V((x, y + .07, z))], .02, n=5, samples=2); P.add(sv, sf, P.C('#efe6d2'), 'spine')
        cv, cf = blob((x, y + .09, z), (.06, .035, .06), 3); P.add(cv, cf, P.C('detail'), 'spine')

def shoes_webbed(P):
    """the swamp monster: wide webbed feet with three toes"""
    def b(s, leg):
        v, f = blob((s * .19, .11, .04), (.16, .11, .2), 3); P.add(v, f, P.C('main'), leg)
        v, f = lathe([(.1, .15), (.3, .14), (.34, 0)], 12, 1.0); P.add(xform(v, TRS((s * .19, 0, 0))), f, P.C('main'), leg)
        web = [(-.2, 0), (-.24, .26), (-.12, .2), (0, .32), (.12, .2), (.24, .26), (.2, 0)]
        wv, wf = pillow(web, .02, .05)
        P.add(xform(wv, TRS((s * .19, .03, .1), (math.pi / 2, 0, 0))), wf, P.C('trim'), leg)
        for k in range(3):
            tx, tz = ((-.24, .26), (0, .32), (.24, .26))[k]
            tb, tf2 = blob((s * .19 + tx * .95, .045, .1 + tz), (.045, .035, .05), 2); P.add(tb, tf2, P.C('main', .08), leg)
    each_foot(P, b)


# ======================================================================
# HOLIDAYS (js/holidays-data.js HOLIDAY_PARTS; how to add one: docs/HOLIDAYS.md)
# ======================================================================
FESTIVE = ('#ff4a4a', '#ffd23a', '#4ade80', '#4aa8ff', '#ff7ad0')   # little light bulbs, in turn

def _bulbs(P, pts, bone, size=.045, cols=FESTIVE):
    """a glowing light bulb at every point"""
    for k, c in enumerate(pts):
        v, f = blob(c, (size, size * 1.15, size), 3); P.add(v, f, P.C(cols[k % len(cols)]), bone, glow=True)

def _fluff(P, y, rx, rz, tube, slot, bone='head', cz=-.02, n=11):
    """a fluffy band: a ring with soft bumps"""
    pts = [V((math.cos(TAU * i / 24) * rx, y, cz + math.sin(TAU * i / 24) * rz)) for i in range(24)]
    v, f = sweep(pts, lambda t: tube * (1 + .16 * math.sin(t * TAU * n)), n=8, samples=48, closed=True); P.add(v, f, slot, bone)

def _present(P, c, s, box, ribbon, bone='back', rot=(0, 0, 0), bow=True):
    """a wrapped present: box, crossed ribbon and a bow"""
    M = TRS(tuple(c), rot); s = V(s)
    v, f = blob((0, 0, 0), s, 4, p=9); P.add(xform(v, M), f, box, bone)
    for q in ((s.x * .2, s.y * 1.03, s.z * 1.03), (s.x * 1.03, s.y * 1.03, s.z * .2)):
        v, f = blob((0, 0, 0), q, 4, p=9); P.add(xform(v, M), f, ribbon, bone)
    if bow:
        k = max(s.x, s.z)
        for sg in (1, -1):
            loop = [V((0, s.y, 0)), V((sg * k * .35, s.y + k * .5, 0)), V((sg * k * .8, s.y + k * .42, 0)), V((sg * k * .5, s.y + k * .06, 0))]
            v, f = sweep([M @ p for p in loop], k * .13, n=6, samples=16, closed=True); P.add(v, f, ribbon, bone)
        v, f = blob(M @ V((0, s.y + k * .08, 0)), (k * .2, k * .17, k * .2), 3); P.add(v, f, ribbon, bone)

def _holly(P, c, size, bone, rot=(0, 0, 0), leaf='#2f9a4a', berry='#e8283a'):
    M = TRS(tuple(c), rot)
    for sg in (1, -1):
        out = [(0, 0)]
        for i in range(1, 6): out.append((i / 6 * size, (.26 if i % 2 else .15) * size))
        out.append((size, 0)); out += [(x, -y) for x, y in reversed(out[1:-1])]
        v, f = pillow([(x * sg, y) for x, y in (out if sg > 0 else out[::-1])], .02, .05); P.add(xform(v, M @ TRS((0, 0, 0), (0, 0, sg * .35))), f, P.C(leaf), bone)
    for dx, dy in ((0, .05), (-.06, -.04), (.06, -.04)):
        v, f = blob(M @ V((dx * size * 4, dy * size * 4, .035)), (size * .17,) * 3, 3); P.add(v, f, P.C(berry), bone)

def hat_krampus(P):
    """a warm fur-trimmed hood with a wild pelt fringe and two big curled horns"""
    R = Matrix.Rotation(-math.pi / 2, 3, 'X')
    def pos(th, ph, off): return head_pt(th, ph, off, R)
    opening = lambda ph: math.pi - .92 - .12 * math.sin(ph) ** 2
    v, f = polar_cap(opening, lambda th, ph: .1 + .05 * math.sin(th), 0.0, 30, 8, .03, pos); P.add(v, f, P.C('main'), 'head')
    rim = [head_pt(opening(ph), ph, .12, R) for ph in [TAU * i / 20 for i in range(20)]]
    rv, rf = sweep(rim, lambda t: .1 + .03 * math.sin(t * TAU * 9), n=8, samples=54, closed=True); P.add(rv, rf, P.C('trim'), 'head')
    v, f = lathe([(1.45, .62), (1.62, .58), (1.82, .48)], 20, .85, cz=-.12, wobble=lambda a, y: 1 + (.05 * math.cos(a * 9) if y < 1.5 else 0)); P.add(v, f, P.C('main', -.08), 'spine')
    for s in (1, -1):   # ram horns, ringed
        path = [V((s * .3, 2.55, .12)), V((s * .5, 2.9, .06)), V((s * .85, 2.98, -.14)), V((s * 1.04, 2.7, -.22)), V((s * .98, 2.42, -.04)), V((s * .86, 2.42, .14))]
        v, f = sweep(path, lambda t: .15 * (1 - t) ** .75 * (1 + .1 * math.sin(t * 46)) + .012, n=11, samples=40); P.add(v, f, P.C('detail'), 'head')
        v, f = blob((s * .3, 2.55, .12), (.19, .1, .19), 4); P.add(v, f, P.C('trim'), 'head')
    for x, L in ((-.13, .2), (0, .28), (.13, .2)):   # forelock
        tuft(P, V((x, 2.62, .5)), (x * .8, -.2, 1), L, .08, bend=(0, -.12, 0), slot=P.C('trim', -.2))

def hat_yulehelm(P):
    """a Berk helm strung with lights, holly on the brow and candy-striped horns"""
    dome(P, 2.14, .72, 2.82, P.C('main'), tilt=-.04)
    _fluff(P, 2.18, .74, .72, .085, P.C('trim'))
    v, f = sweep([V((0, 2.2, .72)), V((0, 2.55, .64)), V((0, 2.8, .2)), V((0, 2.8, -.25)), V((0, 2.5, -.7))], .045, n=6, samples=14, flat=.6); P.add(v, f, P.C('main', -.25), 'head')
    for s in (1, -1):
        path = [V((s * .62, 2.42, 0)), V((s * .9, 2.5, .02)), V((s * 1.05, 2.8, .04)), V((s * .99, 3.08, .02))]
        for k in range(8):   # striped in rings
            a, b = k / 8, (k + 1) / 8; pp = catmull(path, 33)[k * 4:k * 4 + 5]
            v, f = sweep(pp, lambda t, a=a, b=b: .135 * (1 - (a + (b - a) * t)) ** .8 + .012, n=10, samples=4); P.add(v, f, P.C('detail') if k % 2 == 0 else P.C('#d8283a'), 'head')
    wire = [V((math.cos(a) * .72, 2.5 + .06 * math.sin(a * 6), -.04 + math.sin(a) * .7)) for a in [TAU * i / 36 for i in range(36)]]
    v, f = sweep(wire, .014, n=4, samples=60, closed=True); P.add(v, f, P.C('#1f5a34'), 'head')
    _bulbs(P, [V((math.cos(a) * .745, 2.5 + .06 * math.sin(a * 6) - .03, -.04 + math.sin(a) * .725)) for a in [TAU * (i + .5) / 14 for i in range(14)]], 'head')
    _holly(P, V((0, 2.33, .77)), .26, 'head', rot=(-.15, 0, 0))

def hat_treehat(P):
    """a wizard hat grown into a little decorated tree with a star on its tip"""
    v, f = lathe([(2.17, .66), (2.2, .96), (2.23, 1.0), (2.26, .96), (2.28, .66)], 24, .95, cz=-.02); P.add(v, f, P.C('main', -.12), 'head')
    tilt = lambda y: V((.16 * max(0, y - 2.5) ** 1.6, 0, -.02 - .14 * max(0, y - 2.4) ** 1.3))
    tiers = [(2.24, 2.66, .72), (2.52, 2.96, .57), (2.82, 3.26, .41), (3.12, 3.56, .26)]
    for k, (y0, y1, r) in enumerate(tiers):   # drooping, scalloped branches
        c = tilt(y0)
        v, f = lathe([(y0 + .06, r * .7), (y0, r), (y0 + .05, r * 1.0), (y0 + (y1 - y0) * .5, r * .62), (y1, r * .18 if k < 3 else .02)], 26, .96, cz=0,
                     wobble=lambda a, y, y0=y0: 1 + (.06 * math.cos(a * 9) if y < y0 + .07 else 0))
        P.add(xform(v, Matrix.Translation(c)), f, P.C('main', .06 * k), 'head')
        n = (11, 9, 7, 5)[k]
        _bulbs(P, [c + V((math.cos(a) * r * .93, y0 + .1, math.sin(a) * r * .9)) for a in [TAU * (i + k * .5) / n + .4 for i in range(n)]], 'head', size=.05 - .004 * k)
    for k, (y0, y1, r) in enumerate(tiers[:3]):   # a garland round each tier
        c = tilt(y0 + .24)
        v, f = ring(0, r * .73, r * .7, .022, n=5, samples=30, cy_fn=None); P.add(xform(v, TRS((c.x, y0 + .23, c.z), (.1, 0, .12))), f, P.C('trim'), 'head')
    c = tilt(3.62); v, f = pillow(_star(.2, .09), .035, .035); P.add(xform(v, TRS((c.x, 3.68, c.z), (-.12, 0, -.1))), f, P.C('detail'), 'head', glow=True)

def hat_santa(P):
    """the floppy hat: fluffy brim, folded-over tip and a pompom"""
    path = [V((0, 2.2, -.02)), V((0, 2.72, -.08)), V((.2, 3.0, -.18)), V((.62, 2.92, -.24)), V((.86, 2.58, -.2))]
    v, f = sweep(path, lambda t: .7 * (1 - t) ** .85 * (1 + .03 * math.sin(t * 30)) + .085, n=20, samples=22, up_hint=(0, 0, 1)); P.add(v, f, P.C('main'), 'head')
    _fluff(P, 2.2, .73, .71, .125, P.C('trim'))
    for k in range(9):
        a = k * 2.39996; y = 1 - 2 * (k + .5) / 9; r = math.sqrt(1 - y * y)
        v, f = blob(V((.88, 2.5, -.2)) + V((math.cos(a) * r, y, math.sin(a) * r)) * .07, (.1, .1, .1), 3); P.add(v, f, P.C('trim'), 'head')

def hat_auroracrown(P):
    """a circlet of ice antlers with an aurora running between them"""
    y0 = 2.5; M = piv((-.08, 0, 0), (0, 2.5, 0))
    v, f = lathe([(y0, .5), (y0 + .04, .53), (y0 + .1, .53), (y0 + .13, .5), (y0 + .1, .47), (y0 + .03, .47)], 28, 1.0, cz=-.04, cap0=False, cap1=False); P.add(v, f, P.C('main'), 'head', M=M)
    for s in (1, -1):
        beam = [V((s * .42, y0 + .06, .08)), V((s * .66, y0 + .34, -.02)), V((s * .74, y0 + .72, -.06)), V((s * .56, y0 + 1.04, .02))]
        v, f = sweep(beam, lambda t: .055 * (1 - t) ** .6 + .01, n=7, samples=16); P.add(v, f, P.C('trim'), 'head', M=M)
        cb = catmull(beam, 20)
        for i, d, L in ((6, (s * .7, .75, .3), .26), (10, (s * .8, .6, -.1), .3), (14, (s * .6, .9, .2), .22)):
            p0 = cb[i]; d = V(d).normalized()
            v, f = sweep([p0, p0 + d * L * .5 + V((0, .02, 0)), p0 + d * L + V((0, .07, 0))], lambda t: .035 * (1 - t) ** .7 + .006, n=6, samples=8); P.add(v, f, P.C('trim'), 'head', M=M)
            v, f = blob(p0 + d * L + V((0, .07, 0)), (.03, .045, .03), 3); P.add(v, f, P.C('detail'), 'head', M=M, glow=True)
    for i in range(9):   # ice points round the front
        a = math.pi * (.12 + .76 * i / 8); h = .2 if i == 4 else .13 if i % 2 == 0 else .08
        c = V((math.cos(a) * .51, y0 + .1, -.04 + math.sin(a) * .51))
        v, f = lathe([(0, .035), (h * .35, .045), (h, 0)], 5, 1.0); P.add(xform(v, M @ TRS(tuple(c))), f, P.C('detail'), 'head', glow=True)
    # the aurora: a soft ribbon arching over from antler to antler
    vs, fs = [], []; n = 26
    for i in range(n + 1):
        t = i / n; x = lerp(-.6, .6, t); y = y0 + .5 + .42 * math.sin(math.pi * t); z = -.18 + .07 * math.sin(t * TAU * 2)
        h = .2 + .06 * math.sin(t * TAU * 1.5 + 1); vs += [V((x, y, z)), V((x * 1.03, y + h, z - .02))]
    for i in range(n): q = 2 * i; fs += [(q, q + 2, q + 3, q + 1)]
    P.add_split(vs, fs, lambda c: P.C('#5affc0') if c.x < -.2 else P.C('#7ad8ff') if c.x < .2 else P.C('#c08aff'), 'head', M=M, glow='sheer')
    P.add_split(vs, [tuple(reversed(q)) for q in fs], lambda c: P.C('#5affc0') if c.x < -.2 else P.C('#7ad8ff') if c.x < .2 else P.C('#c08aff'), 'head', M=M, glow='sheer')

def top_yulecoat(P):
    """a heavy winter coat: fur hem, cuffs and collar, a broad belt and big round buttons"""
    torso(P, _coat_prof(.38, .62), n=24, wobble=lambda a, y: 1 + .035 * math.cos(a * 3) * smooth01((.7 - y) / .4), skirt=.76)
    sleeves(P, r0=.15, r1=.145, flare=.03, cuff=P.C('trim'), cuff_r=.2)
    r = torso_r(.4) + .19
    pts = [V((math.cos(TAU * i / 24) * r, .4, math.sin(TAU * i / 24) * r * .8)) for i in range(24)]
    v, f = sweep(pts, lambda t: .075 * (1 + .14 * math.sin(t * TAU * 13)), n=8, samples=52, closed=True); P.add(v, f, P.C('trim'), skirt_bones(v))
    _fluff(P, 1.53, .3, .27, .1, P.C('trim'), 'spine', cz=0, n=9)
    zv, zf = sweep([torso_front(1.46, extra=.05), torso_front(1.0, extra=.06), V((0, .42, .53))], lambda t: .055 * (1 + .12 * math.sin(t * 40)), n=7, samples=24, flat=.7); P.add(zv, zf, P.C('trim'), skirt_bones(zv))
    v, f = ring(.98, .5, .42, .055, flat=1.4, samples=26); P.add(v, f, P.C('#2a2228'), 'spine')
    b, bf = blob(torso_front(.98, extra=.1), (.1, .08, .03), 3, p=5); P.add(b, bf, P.C('detail'), 'spine')
    b, bf = blob(torso_front(.98, extra=.125), (.055, .04, .025), 3, p=5); P.add(b, bf, P.C('#2a2228'), 'spine')
    for y in (1.32, 1.17, .78, .62):
        b, bf = blob(torso_front(y, extra=.075) + V((.13, 0, -.02)), (.042, .042, .025), 3); P.add(b, bf, P.C('detail'), skirt_bones(b))

def top_yulesweater(P):
    """the festive jumper: zigzags, a band of dots and one big snowflake"""
    n = 40
    def slot(c):
        a = math.atan2(c.z, c.x); k = int((a + math.pi) / (TAU / n))
        tri = abs(((a + math.pi) / (TAU / 20)) % 1 - .5) * .09
        if abs(c.y - (1.4 - tri)) < .026 or abs(c.y - (.9 + tri)) < .026: return P.C('trim')
        if abs(c.y - 1.46) < .022 or abs(c.y - .84) < .02: return P.C('detail')
        if abs(c.y - 1.32) < .016 and k % 2 == 0: return P.C('detail')
        return P.C('main')
    v, f = lathe([(.78, .46)] + [(y, r + .02) for y, r in TORSO[1:]], n, .8, samples=48); P.add_split(v, f, slot, 'spine')
    c = torso_front(1.14, extra=.035); FM = TRS(tuple(c), (-.03, 0, 0))   # the snowflake on the front
    for i in range(6):
        A = FM @ TRS((0, 0, 0), (0, 0, TAU * i / 6))
        v, f = sweep([A @ V((0, .02, 0)), A @ V((0, .17, -.012))], .017, n=5, samples=3, flat=.7); P.add(v, f, P.C('trim'), 'spine')
        for sg in (1, -1):
            v, f = sweep([A @ V((0, .09, 0)), A @ V((sg * .045, .135, -.008))], .012, n=5, samples=2, flat=.7); P.add(v, f, P.C('trim'), 'spine')
    sleeves(P, r0=.14, r1=.13, cuff=P.C('trim'))
    for s in (1, -1):   # a stripe round each arm
        arm = 'arm.L' if s > 0 else 'arm.R'
        for t, col in ((.42, 'detail'), (.5, 'trim')):
            p, q = arm_at(s, t), arm_at(s, t + .05); d = q - p
            v, f = ring(0, .142, .142, .016, n=5, samples=16, flat=1.6); P.add(xform(v, at(frame_from(d, V((0, 0, 1))), p)), f, P.C(col), arm)
    hem(P, .8, .03, P.C('trim'), tube=.055)
    collar(P, P.C('trim'), y=1.55, tube=.07, flat=1.7)

def back_giftsack(P):
    """a bulging sack slung on the back, presents poking out of the top"""
    lean = lambda v: [V((q.x, q.y, q.z - .5 * max(0, q.y - 1.15))) for q in v]      # the neck of the sack leans back, clear of the head and any hood
    v, f = lathe([(.62, 0), (.64, .22), (.78, .36), (1.02, .41), (1.3, .34), (1.5, .24), (1.58, .23), (1.68, .32), (1.66, .27), (1.56, .19)], 24, .84, cz=-.62, cap1=False,
                 wobble=lambda a, y: 1 + .05 * math.cos(a * 5 + 1) * (1 if y < 1.3 else 1.6)); P.add(lean(v), f, P.C('main'), 'back')
    v, f = ring(1.53, .25, .21, .032, cz=-.62, n=6, samples=22); P.add(lean(v), f, P.C('detail'), 'back')
    for sg in (1, -1):
        v, f = sweep([V((.02 * sg, 1.52, -.85)), V((.07 * sg, 1.38, -.94)), V((.09 * sg, 1.26, -.96))], .02, n=5, samples=8); P.add(lean(v), f, P.C('detail'), 'back')
        v, f = blob((.09 * sg, 1.23, -.99), (.04, .05, .04), 3); P.add(v, f, P.C('detail'), 'back')
    _present(P, V((-.12, 1.78, -.9)), (.14, .13, .13), P.C('trim'), P.C('detail'), rot=(.2, .5, .25))
    _present(P, V((.15, 1.76, -.96)), (.11, .17, .11), P.C('#3a8f5a'), P.C('#fff4d8'), rot=(-.15, -.3, -.2))
    v, f = sweep([V((.02, 1.6, -.76)), V((.02, 1.95, -.82)), V((.04, 2.08, -.9)), V((.06, 2.0, -.99))], .035, n=7, samples=16); P.add_split(lean(v), f, lambda c: P.C('#e8283a') if int(c.y * 14 - c.z * 8) % 2 else P.C('#ffffff'), 'back')
    # a patch
    v, f = pillow([(-.1, -.09), (.1, -.1), (.09, .1), (-.09, .09)], .015, .04); P.add(xform(v, TRS((.16, .98, -.985), (0, math.pi - .28, .1))), f, P.C('trim', -.1), 'back')
    _straps(P, P.C('detail', -.1))

def back_yulelog(P):
    """a yule log on the back: rough bark, greenery, ribbon, and an ember-bright heart"""
    M = TRS((0, 1.16, -.6), (0, 0, math.pi / 2 + .22))
    v, f = lathe([(-.56, .2), (-.5, .22), (0, .23), (.5, .22), (.56, .2)], 22, 1.0, samples=12, cap0=False, cap1=False, wobble=lambda a, y: 1 + .05 * math.cos(a * 8 + y * 3) + .03 * math.sin(y * 14 + a * 2)); P.add(xform(v, M), f, P.C('main'), 'back')
    for sg in (1, -1):
        for y, r, col, gl in ((.555, .205, 'trim', False), (.57, .13, '#ffb03a', True), (.585, .06, '#fff0a0', True)):
            v, f = lathe([(0, r), (.012, r * .96), (.014, 0)], 18, 1.0); P.add(xform(v, M @ TRS((0, sg * y, 0), (0 if sg > 0 else math.pi, 0, 0))), f, P.C(col), 'back', glow=gl)
    v, f = sweep([M @ V((.1, .2, -.1)), M @ V((.3, .26, -.16)), M @ V((.38, .34, -.16))], lambda t: .07 - .02 * t, n=8, samples=6); P.add(v, f, P.C('main', -.08), 'back')
    for y in (-.3, .3):   # ribbon bands
        v, f = ring(0, .245, .245, .03, n=5, samples=22, flat=2); P.add(xform(v, M @ TRS((0, y, 0))), f, P.C('detail'), 'back')
    import random
    rnd = random.Random(4)
    for i in range(15):   # fir sprigs over the top
        y = -.22 + .44 * i / 14; a = math.pi * (.62 + .5 * rnd.random()); p0 = M @ V((math.cos(a) * .2, y, math.sin(a) * .2)); d = (M.to_3x3() @ V((math.cos(a), (rnd.random() - .5) * 1.6, math.sin(a)))).normalized()
        v, f = sweep([p0, p0 + d * .1, p0 + d * .2 + V((0, .02, 0))], lambda t: .045 * (1 - t) + .004, n=5, samples=6, flat=.5); P.add(v, f, P.C('#2f8a48', rnd.random() * .16 - .08), 'back')
    _holly(P, M @ V((-.06, 0, -.27)), .2, 'back', rot=(0, math.pi, .3))
    _straps(P, P.C('detail', -.2))

def back_snowglobe(P):
    """a snow globe with a lit cottage and a fir inside"""
    c = V((0, 1.24, -.72)); G = Matrix.Translation(c)
    v, f = lathe([(-.4, .3), (-.38, .33), (-.3, .31), (-.24, .25)], 22, 1.0, cap1=True); P.add(xform(v, G), f, P.C('main'), 'back')
    v, f = ring(-.33, .325, .325, .022, n=5, samples=24); P.add(xform(v, G), f, P.C('detail'), 'back')
    v, f = lathe([(-.245, .24), (-.18, .27), (-.12, .22), (-.08, .1), (-.07, 0)], 20, 1.0); P.add(xform(v, G), f, P.C('#ffffff'), 'back')   # snow inside
    v, f = blob(c + V((.06, .0, -.03)), (.1, .08, .08), 4, p=8); P.add(v, f, P.C('trim'), 'back')   # cottage
    v, f = lathe([(.06, .155), (.2, 0)], 4, .85); P.add(xform(v, G @ TRS((.06, 0, -.03), (0, math.pi / 4, 0))), f, P.C('main', -.1), 'back')
    v, f = blob(c + V((.06, -.01, -.115)), (.032, .036, .01), 2, p=6); P.add(v, f, P.C('#ffd86a'), 'back', glow=True)
    for k, (y, r) in enumerate(((-.08, .1), (.01, .08), (.09, .055))):
        v, f = lathe([(y, r), (y + .11, 0)], 9, 1.0); P.add(xform(v, G @ TRS((-.12, 0, -.05))), f, P.C('#2f8a48', .05 * k), 'back')
    for i in range(16):   # snow in the air
        a = i * 2.39996; y = -.08 + .3 * ((i * 7) % 16) / 16; r = .2 * math.sqrt(max(.05, 1 - (y / .3) ** 2)) * (.6 + .4 * ((i * 5) % 7) / 7)
        v, f = blob(c + V((math.cos(a) * r, y, math.sin(a) * r)), (.012,) * 3, 2); P.add(v, f, P.C('#ffffff'), 'back', glow=True)
    v, f = blob(c, (.31, .31, .31), 6); P.add(v, f, P.C('#d8f0ff'), 'back', glow='sheer')
    v, f = sweep([c + V((-.2, .16, -.2)), c + V((-.13, .24, -.17)), c + V((-.05, .28, -.14))], .012, n=5, samples=6); P.add(v, f, P.C('#ffffff'), 'back', glow=True)
    _straps(P, P.C('main', -.2))

def back_giftbox(P):
    """a big wrapped present worn like a pack, lid slightly open and shining"""
    c = V((0, 1.14, -.68)); M = TRS(tuple(c), (.06, 0, 0))
    v, f = blob((0, -.06, 0), (.33, .3, .25), 5, p=10); P.add(xform(v, M), f, P.C('main'), 'back')
    v, f = blob((0, .25, 0), (.31, .03, .23), 4, p=8); P.add(xform(v, M), f, P.C('#fff2a8'), 'back', glow=True)
    L = M @ TRS((0, .34, -.01), (-.1, 0, .03))
    v, f = blob((0, 0, 0), (.36, .075, .28), 5, p=10); P.add(xform(v, L), f, P.C('main', .1), 'back')
    for q, b in (((.07, .078, .285), L), ((.365, .078, .06), L), ((.07, .303, .256), M @ TRS((0, -.06, 0))), ((.336, .303, .055), M @ TRS((0, -.06, 0)))):
        v, f = blob((0, 0, 0), q, 4, p=10); P.add(xform(v, b), f, P.C('trim'), 'back')
    for sg in (1, -1):
        for w, h in ((.3, .24), (.18, .3)):
            loop = [V((0, .07, 0)), V((sg * w * .45, .07 + h, .02)), V((sg * w, .07 + h * .8, 0)), V((sg * w * .65, .1, 0))]
            v, f = sweep([L @ p for p in loop], .042, n=6, samples=18, closed=True, flat=1.6); P.add(v, f, P.C('trim'), 'back')
    v, f = blob(L @ V((0, .1, 0)), (.07, .06, .07), 3); P.add(v, f, P.C('detail'), 'back')
    for x, y in ((-.21, .1), (.21, -.02), (-.2, -.22), (.2, -.26), (.22, .16)):   # stars on the paper
        v, f = pillow(_star(.055, .026), .012, .03); P.add(xform(v, M @ TRS((x, y - .02, -.252), (0, math.pi, x))), f, P.C('detail'), 'back', glow=True)
    _straps(P, P.C('trim', -.1))

def back_snowwings(P):
    """wings made of frost: snowflake spars and glassy panes"""
    for s in (1, -1):
        mir = Matrix.Diagonal((s, 1, 1, 1)); base = TRS((s * .14, 1.36, -.44)) @ mir @ TRS((0, 0, 0), (0, .42, 0))
        flip = (lambda fs: fs) if s > 0 else (lambda fs: [tuple(reversed(x)) for x in fs])
        for a, L in ((1.12, 1.08), (.62, 1.2), (.12, 1.04), (-.42, .8)):
            d = V((math.cos(a), math.sin(a), 0)); n = V((-math.sin(a), math.cos(a), 0))
            v, f = sweep([base @ (d * .02), base @ (d * L)], lambda t: .034 * (1 - t) + .01, n=6, samples=10); P.add(v, f, P.C('main'), 'back')
            for t in (.34, .56, .76):   # snowflake barbs
                w = .27 * (1.12 - t) * L
                for sg in (1, -1):
                    v, f = sweep([base @ (d * L * t), base @ (d * (L * t + w * .75) + n * sg * w * .75)], lambda q: .02 * (1 - q) + .006, n=5, samples=4); P.add(v, f, P.C('main', .08), 'back')
            out = [(0, 0), (.1 * L, .35 * L), (.075 * L, .68 * L), (0, .96 * L), (-.075 * L, .68 * L), (-.1 * L, .35 * L)]
            v, f = pillow(out, .008, .06); P.add(xform(v, base @ TRS((0, 0, -.012), (0, 0, a - math.pi / 2))), flip(f), P.C('trim'), 'back', glow='sheer')
            c = base @ (d * L); v, f = lathe([(-.075, 0), (0, .042), (.075, 0)], 6, 1.0); P.add(xform(v, Matrix.Translation(c)), f, P.C('detail'), 'back', glow=True)
        v, f = blob(base @ V((0, 0, 0)), (.1, .12, .07), 3); P.add(v, f, P.C('detail'), 'back', glow=True)

# ---- the rest of the year
def _flower(P, c, r, bone, petal, heart='#ffd84a', n=5, normal=(0, 0, 1), glow=False):
    """a little flower facing `normal`"""
    R = at(frame_from(V(normal), V((0, 1, .01))), V(c))      # +y = the way it faces
    for i in range(n):
        a = TAU * i / n; v, f = blob((math.cos(a) * r * .62, 0, math.sin(a) * r * .62), (r * .44, r * .16, r * .44), 3); P.add(xform(v, R), f, petal, bone, glow=glow)
    v, f = blob((0, r * .1, 0), (r * .3, r * .2, r * .3), 3); P.add(xform(v, R), f, P.C(heart), bone)

HEART2 = [(0, -1.0), (.55, -.45), (.98, .08), (1.0, .5), (.72, .84), (.34, .82), (0, .5), (-.34, .82), (-.72, .84), (-1.0, .5), (-.98, .08), (-.55, -.45)]
def _heart(P, M, r, slot, bone, glow=False, thick=.4):
    v, f = pillow([(q.x * r, q.y * r) for q in catmull([V((x, y, 0)) for x, y in HEART2 + HEART2[:1]], 33)[:-1]], r * thick, r * .3); P.add(xform(v, M), f, slot, bone, glow=glow)

def hat_party(P):
    """a striped cone with a pompom"""
    M = piv((-.1, 0, .1), (0, 2.5, 0)); H = 1.0
    prof = [(2.5, .5), (2.52, .52), (2.55, .5)] + [(2.55 + H * k / 6, .5 * (1 - k / 6) + .02) for k in range(1, 7)]
    v, f = lathe(prof, 28, 1.0, cz=-.04, samples=26)
    P.add_split(v, f, lambda c: P.C('main') if math.floor(((c.y - 2.5) / H * 3 + math.atan2(c.z + .04, c.x) / TAU) * 2) % 2 == 0 else P.C('trim'), 'head', M=M)
    for i in range(9):
        a = i * 2.39996; y = 1 - 2 * (i + .5) / 9; q = math.sqrt(1 - y * y)
        v, f = blob(M @ (V((0, 3.58, -.04)) + V((math.cos(a) * q, y, math.sin(a) * q)) * .08), (.075, .075, .075), 2); P.add(v, f, P.C('detail'), 'head')
    v, f = ring(2.52, .51, .51, .045, cz=-.04, n=6, samples=30); P.add(v, f, P.C('detail'), 'head', M=M)

def hat_lion(P):
    """the head of a dancing lion, worn as a hood: fringe, brows, pompom and horn"""
    dome(P, 2.12, .76, 2.92, P.C('main'), tilt=-.1, bulge=1.06)
    for j, (y, r, col) in enumerate(((2.14, .86, 'trim'), (2.24, .84, 'detail'), (2.36, .8, 'trim'))):
        n = 22
        for i in range(n):
            a = TAU * (i + .5 * (j % 2)) / n; front = math.sin(a) > .55
            c = V((math.cos(a) * r, y, -.02 + math.sin(a) * r * .96)); L = .1 if front else .24
            tuft(P, c, (math.cos(a) * .7, -1 if not front else .25, math.sin(a) * .7), L, .06, slot=P.C(col), n=5)
    for s in (1, -1):
        v, f = blob((s * .28, 2.62, .56), (.15, .17, .09), 4); P.add(v, f, P.C('#ffffff'), 'head'); v, f = blob((s * .28, 2.6, .64), (.075, .09, .04), 3); P.add(v, f, P.C('#1e1a24'), 'head')
        for k in range(4): v, f = blob((s * (.14 + k * .09), 2.8 + .03 * math.sin(k * 1.2), .5 - .03 * k), (.07, .06, .07), 3); P.add(v, f, P.C('trim'), 'head')
        v, f = blob((s * .6, 2.78, -.02), (.16, .19, .08), 3); P.add(v, f, P.C('main', -.1), 'head'); v, f = blob((s * .61, 2.78, .05), (.09, .12, .05), 3); P.add(v, f, P.C('detail'), 'head')
    v, f = blob((0, 2.44, .74), (.13, .1, .08), 3); P.add(v, f, P.C('detail'), 'head')
    v, f = sweep([V((0, 2.86, .26)), V((0, 3.04, .3)), V((0, 3.2, .26))], lambda t: .08 * (1 - t) + .01, n=8, samples=8); P.add(v, f, P.C('detail'), 'head')
    v, f = blob((0, 2.98, -.1), (.13, .13, .13), 4); P.add(v, f, P.C('trim'), 'head')

def hat_rabbit(P):
    """a headband with two tall ears, one of them folded"""
    pts = [head_pt(.42 if abs(math.cos(a)) < .1 else .42, a, .1) for a in (0,)]
    band = [head_pt(abs(t) * 1.35, 0 if t > 0 else math.pi, .1) + V((0, 0, .06)) for t in [i / 8 - 1 for i in range(17)]]
    v, f = sweep(band, .045, n=6, samples=30, flat=1.5); P.add(v, f, P.C('trim'), 'head')
    for s in (1, -1):
        base = head_pt(.42, 0 if s > 0 else math.pi, .1) + V((0, 0, .06))
        path = [base, base + V((s * .08, .4, 0)), base + V((s * .12, .8, -.04)), base + V((s * .1, 1.02, -.08))] if s > 0 else [base, base + V((-.1, .4, 0)), base + V((-.16, .66, .04)), base + V((-.42, .62, .2)), base + V((-.5, .4, .3))]
        v, f = sweep(path, lambda t: .17 * math.sin(math.pi * min(1, .2 + .78 * t)) ** .7 + .01, n=10, samples=16, flat=.55, up_hint=(0, 0, 1)); P.add(v, f, P.C('main'), 'head')
        inner = [p + V((0, 0, .055)) for p in path[:3 if s < 0 else 4]]; v, f = sweep(inner, lambda t: .1 * math.sin(math.pi * min(1, .2 + .72 * t)) ** .7 + .005, n=8, samples=12, flat=.45, up_hint=(0, 0, 1)); P.add(v, f, P.C('detail'), 'head')

def hat_heartband(P):
    """a headband with two hearts bobbing on springs"""
    band = [head_pt(abs(t) * 1.35, 0 if t > 0 else math.pi, .1) + V((0, 0, .06)) for t in [i / 8 - 1 for i in range(17)]]
    v, f = sweep(band, .05, n=6, samples=30, flat=1.5); P.add(v, f, P.C('trim'), 'head')
    for s in (1, -1):
        b = head_pt(.45, 0 if s > 0 else math.pi, .1) + V((0, 0, .06)); d = V((s * .22, .52, .02))
        coil = [b + d * (k / 24) + V((math.cos(k * 1.05) * .045, 0, math.sin(k * 1.05) * .045)) for k in range(25)]
        v, f = sweep(coil, .013, n=4, samples=70); P.add(v, f, P.C('detail'), 'head')
        _heart(P, TRS(tuple(b + d + V((s * .02, .16, 0))), (0, s * .15, -s * .22)), .2, P.C('main'), 'head')

def hat_buckle(P):
    """a tall felt hat with a belt, a big buckle and a four-leaf clover"""
    M = piv((-.08, 0, -.06), (0, 2.3, 0))
    v, f = lathe([(2.22, .6), (2.25, .92), (2.28, .97), (2.32, .93), (2.31, .6)], 26, .94, cz=-.02); P.add(v, f, P.C('main', -.1), 'head', M=M)
    v, f = lathe([(2.28, .64), (2.55, .57), (2.9, .5), (3.0, .47), (3.03, .4), (3.04, 0)], 24, .95, cz=-.02); P.add(v, f, P.C('main'), 'head', M=M)
    v, f = ring(2.42, .625, .595, .085, cz=-.02, flat=1.7, n=7, samples=30); P.add(v, f, P.C('#23202a'), 'head', M=M)
    for q, s in (((.13, 0), (.035, .13, .03)), ((-.13, 0), (.035, .13, .03)), ((0, .11), (.16, .035, .03)), ((0, -.11), (.16, .035, .03))):
        v, f = blob((q[0], 2.43 + q[1], .66), s, 3, p=6); P.add(v, f, P.C('trim'), 'head', M=M)
    for i in range(4):
        a = TAU * i / 4 + math.pi / 4; _heart(P, M @ TRS((.33, 2.72, .47), (-.08, .6, 0)) @ TRS((math.cos(a) * .1, math.sin(a) * .1, 0), (0, 0, a - math.pi / 2)), .095, P.C('detail'), 'head')

def hat_eggshell(P):
    """the top half of a painted egg, cracked at the rim"""
    n = 36; G = []
    prof = [(2.2, .78), (2.4, .77), (2.62, .7), (2.82, .56), (2.98, .36), (3.06, .16), (3.08, 0)]
    v, f = lathe([(2.32, .74), (2.22, .8)] + prof[1:], n, .97, cz=-.02, samples=30, cap0=False, wobble=None)
    v = [V((p.x, p.y + (.075 if int((math.atan2(p.z, p.x) + math.pi) / (TAU / 18)) % 2 else -.06) * max(0, 1 - (p.y - 2.2) / .14), p.z)) for p in v]
    def slot(c):
        a = math.atan2(c.z, c.x); zig = .05 * (1 if int((a + math.pi) / (TAU / 18)) % 2 else -1)
        if abs(c.y - (2.52 + zig)) < .065: return P.C('trim')
        if 2.7 < c.y < 2.78: return P.C('detail')
        return P.C('main')
    P.add_split(v, f, slot, 'head', M=piv((-.06, 0, .06)))

def hat_flowercrown(P):
    """a ring of leaves and flowers"""
    M = Matrix.Translation(V((0, -.1, 0))) @ piv((-.1, 0, 0), (0, 2.5, 0)); v, f = ring(2.46, .62, .6, .035, cz=-.03, n=6, samples=34); P.add(v, f, P.C('detail', -.15), 'head', M=M)
    for i in range(26):
        a = TAU * i / 26; d = V((math.cos(a), 0, math.sin(a))); c = V((0, 2.46, -.03)) + d * .62
        v, f = blob((0, .1, 0), (.045, .11, .02), 3); P.add(xform(v, M @ at(frame_from(d * .8 + V((0, .5 if i % 2 else -.35, 0)) + V((-d.z, 0, d.x)) * .7, d), c)), f, P.C('detail', .1 * (i % 2)), 'head')
    for i in range(11):
        a = TAU * i / 11 + math.pi / 2; d = V((math.cos(a), .25, math.sin(a))); big = i in (0, 1, 10)
        _flower(P, M @ (V((0, 2.49, -.03)) + V((d.x, 0, d.z)) * .68), .17 if big else .12, 'head', P.C('main' if i % 2 == 0 else 'trim'), normal=tuple(d))

def hat_straw(P):
    """a wide woven straw hat with a ribbon"""
    M = piv((-.1, 0, 0)); weave = lambda c: P.C('main') if int(math.hypot(c.x, c.z) * 16 + c.y * 13) % 2 == 0 else P.C('main', -.14)
    v, f = lathe([(2.2, .6), (2.2, .98), (2.17, 1.16), (2.21, 1.2), (2.25, 1.1), (2.27, .62)], 34, .96, cz=-.02, samples=26, wobble=lambda a, y: 1 + .02 * math.cos(a * 5)); P.add_split(v, f, weave, 'head', M=M)
    v, f = lathe([(2.22, .68), (2.5, .64), (2.72, .5), (2.8, .3), (2.8, 0)], 30, .95, cz=-.02, samples=22); P.add_split(v, f, weave, 'head', M=M)
    v, f = ring(2.33, .7, .67, .075, cz=-.02, flat=1.6, n=7, samples=30); P.add(v, f, P.C('trim'), 'head', M=M)
    _flower(P, M @ V((.46, 2.36, .56)), .15, 'head', P.C('detail'), normal=(.6, .1, .8))

def hat_liberty(P):
    """a crown of seven rays"""
    M = piv((-.16, 0, 0), (0, 2.4, 0)); v, f = lathe([(2.36, .7), (2.4, .74), (2.56, .74), (2.6, .7), (2.56, .66), (2.4, .66)], 30, .97, cz=-.03, cap0=False, cap1=False); P.add(v, f, P.C('main'), 'head', M=M)
    for y in (2.4, 2.57): v, f = ring(y, .745, .72, .03, cz=-.03, n=6, samples=32); P.add(v, f, P.C('trim'), 'head', M=M)
    for i in range(7):
        a = math.pi * (.06 + .88 * i / 6); d = V((math.cos(a), .85, math.sin(a) * .45)).normalized(); c = V((math.cos(a) * .7, 2.56, -.03 + math.sin(a) * .68))
        v, f = lathe([(0, .085), (.3, .06), (.66, 0)], 4, 1.0); P.add(xform(v, M @ at(frame_from(d, V((0, 0, 1))), c)), f, P.C('main', .06), 'head')
        v, f = blob(M @ V((math.cos(a) * .76, 2.48, -.03 + math.sin(a) * .74)), (.045, .045, .03), 2); P.add(v, f, P.C('detail'), 'head', glow=True)

def hat_pumpkin(P):
    """a carved pumpkin worn over the head, face open at the front"""
    R = Matrix.Rotation(-math.pi / 2, 3, 'X')
    def pos(th, ph, off): return head_pt(th, ph, off, R)
    opening = lambda ph: math.pi - .86
    v, f = polar_cap(opening, lambda th, ph: .2, 0.0, 44, 12, .04, pos)
    out = []
    for p in v:   # ribs run from top to bottom
        a = math.atan2(p.z - HC.z, p.x - HC.x); k = 1 - .06 * abs(math.sin(a * 5)) ** .6; out.append(V((HC.x + (p.x - HC.x) * k, p.y, HC.z + (p.z - HC.z) * k)))
    P.add_split(out, f, lambda c: P.C('main') if abs(math.sin(math.atan2(c.z - HC.z, c.x - HC.x) * 5)) < .82 else P.C('main', -.13), 'head')
    rim = [head_pt(opening(ph), ph, .15, R) for ph in [TAU * i / 28 for i in range(28)]]
    v, f = sweep(rim, .06, n=6, samples=44, closed=True); P.add(v, f, P.C('main', -.3), 'head')
    for i, a in enumerate([TAU * (i + .5) / 8 for i in range(8)]):   # carved teeth round the opening
        c = head_pt(opening(a), a, .16, R); d = (V((HC.x, c.y * .0 + HC.y, c.z)) - c).normalized(); v, f = lathe([(0, .07), (.15, 0)], 4, .6); P.add(xform(v, at(frame_from(d, V((0, 0, 1))), c)), f, P.C('main', -.05), 'head')
    v, f = sweep([V((0, 2.72, -.05)), V((.02, 2.95, -.07)), V((.14, 3.1, -.05))], lambda t: .11 - .045 * t, n=8, samples=8); P.add(v, f, P.C('trim'), 'head')
    for s in (1, -1): v, f = blob((s * .17, 2.8, .03), (.17, .03, .1), 3); P.add(v, f, P.C('detail'), 'head', M=piv((0, s * .5, s * .2), (0, 2.8, 0)))

def top_island(P):
    """an open-collar holiday shirt covered in flowers"""
    torso(P, [(.7, .47), (.78, .49), (.9, .475)] + [(y, r + .02) for y, r in TORSO[2:]], n=26)
    sleeves(P, t_end=.5, r0=.15, r1=.17, flare=.04, cuff=P.C('trim'))
    hem(P, .72, .055, P.C('trim'), tube=.025)
    for s in (1, -1):
        cv, cf = pillow([(0, 0), (s * .2, .02), (s * .2, .15), (s * .02, .17)], .02, .05); cf = cf if s > 0 else [tuple(reversed(x)) for x in cf]
        P.add(xform(cv, TRS((s * .05, 1.42, .27), (-.9, s * .35, 0))), cf, P.C('main', .1), 'spine')
    zv, zf = sweep([torso_front(y, extra=.045) for y in (1.4, 1.1, .74)], .012, n=4, samples=8); P.add(zv, zf, P.C('main', -.25), 'spine')
    k = 0
    for y, off in ((1.3, .35), (1.05, 0), (.85, .4)):
        for i in range(6):
            a = TAU * (i + off) / 6 + .28; r = torso_r(y) + .035; d = V((math.cos(a), .1, math.sin(a)))
            _flower(P, (math.cos(a) * r, y, math.sin(a) * r * .8), .085, 'spine', P.C('trim' if k % 2 else 'detail'), heart='#ffe14a', normal=tuple(d)); k += 1

def back_rocket(P):
    """a festival rocket strapped to the back, fuse lit"""
    M = TRS((0, 1.15, -.62), (.08, 0, -.22))
    v, f = lathe([(-.5, 0), (-.5, .15), (-.44, .19), (.32, .19), (.36, .23), (.72, 0)], 22, 1.0, samples=30)
    P.add_split(v, f, lambda c: P.C('trim') if c.y > .33 else (P.C('main') if math.floor((c.y * 2.6 + math.atan2(c.z, c.x) / TAU) * 2) % 2 == 0 else P.C('detail')), 'back', M=M)
    for k in range(3):
        a = TAU * k / 3 + .5; v, f = pillow([(.16, -.5), (.38, -.62), (.36, -.36), (.17, -.12)], .02, .05); P.add(xform(v, M @ TRS((0, 0, 0), (0, a, 0))), f, P.C('trim'), 'back')
    v, f = sweep([M @ V((0, -.5, 0)), M @ V((.03, -.66, .02)), M @ V((-.03, -.78, 0))], .015, n=4, samples=8); P.add(v, f, P.C('#e8d8b0'), 'back')
    for i in range(10):
        a = i * 2.39996; y = 1 - 2 * (i + .5) / 10; q = math.sqrt(1 - y * y); d = V((math.cos(a) * q, y, math.sin(a) * q)); v, f = sweep([M @ V((-.03, -.8, 0)) + d * .02, M @ V((-.03, -.8, 0)) + d * (.1 + .05 * (i % 2))], lambda t: .013 * (1 - t) + .003, n=4, samples=3); P.add(v, f, P.C('#ffe14a'), 'back', glow=True)
    for y in (-.2, .12): v, f = ring(y, .2, .2, .018, n=5, samples=20); P.add(xform(v, M), f, P.C('trim'), 'back')
    _straps(P, P.C('trim', -.15))

def back_fireworks(P):
    """three bursts of light opening behind the shoulders"""
    v, f = blob((0, 1.3, -.46), (.13, .13, .08), 3); P.add(v, f, P.C('main'), 'back', glow=True)
    for (x, y, r, col) in ((-.85, 1.75, .5, 'main'), (.85, 1.85, .55, 'trim'), (0, 2.55, .0, 'detail'), (-.62, .95, .32, 'detail'), (.68, .98, .34, 'main')):
        if not r: continue
        c = V((x, y, -.72)); v, f = sweep([V((0, 1.3, -.48)), V((x * .4, 1.3 + (y - 1.3) * .2, -.62)), c], lambda t: .02 * t + .004, n=5, samples=12); P.add(v, f, P.C(col, .15), 'back', glow=True)
        n = 14
        for i in range(n):
            a = TAU * i / n; L = r * (1 if i % 2 == 0 else .68); d = V((math.cos(a), math.sin(a), -.12 if i % 2 else .1)); p1, p2 = c + d * L * .22, c + d * L
            v, f = sweep([p1, (p1 + p2) / 2 + V((0, .02, 0)), p2 - V((0, .05 * r, 0))], lambda t: .008 + .02 * t, n=5, samples=7); P.add(v, f, P.C(col if i % 2 == 0 else '#ffffff'), 'back', glow=True)
            v, f = blob(p2 - V((0, .05 * r, 0)), (.034, .034, .034), 2); P.add(v, f, P.C(col, .2), 'back', glow=True)

def back_lanterns(P):
    """a bamboo pole across the back with a paper lantern on each end"""
    A_, B_ = V((-.92, 1.62, -.5)), V((.92, 1.72, -.5)); v, f = sweep([A_, (A_ + B_) / 2 + V((0, .08, 0)), B_], .03, n=7, samples=14); P.add(v, f, P.C('detail'), 'back')
    for x in (-.45, 0, .45): v, f = ring(0, .034, .034, .01, n=4, samples=10); P.add(xform(v, TRS((x, 1.7 + (.03 if x == 0 else .0) + x * .055, -.5), (0, 0, math.pi / 2))), f, P.C('detail', -.2), 'back')
    for q, r in ((A_, .22), (B_, .25)):
        c = q - V((0, .22 + r, 0)); v, f = sweep([q, c + V((0, r * .85, 0))], .009, n=4, samples=4); P.add(v, f, P.C('trim'), 'back')
        v, f = lathe([(-.82, .42), (-.6, .8), (0, 1.0), (.6, .8), (.82, .42)], 18, 1.0, samples=12); P.add(xform(v, TRS(tuple(c), s=(r, r * .95, r))), f, P.C('main'), 'back', glow=True)
        for y in (-.55, -.2, .2, .55): v, f = ring(y * r * .95, r * math.sqrt(1 - (y * .92) ** 2) * 1.01, r * math.sqrt(1 - (y * .92) ** 2) * 1.01, .008, n=4, samples=20); P.add(xform(v, TRS(tuple(c))), f, P.C('main', -.25), 'back')
        for y in (.84, -.84): v, f = lathe([(-.05, .42 * r), (.05, .42 * r)], 14, 1.0); P.add(xform(v, TRS(tuple(c + V((0, y * r * .95, 0))))), f, P.C('trim'), 'back')
        for k in range(5): a = TAU * k / 5; v, f = sweep([c + V((math.cos(a) * .02, -r * .85, math.sin(a) * .02)), c + V((math.cos(a) * .045, -r * 1.7, math.sin(a) * .045))], .012, n=4, samples=3); P.add(v, f, P.C('trim'), 'back')

def back_heartwings(P):
    """two big soft hearts for wings"""
    for s in (1, -1):
        for k, (r, x, y, rz, z, col) in enumerate(((.46, .56, 1.55, .62, 0, 'main'), (.3, .5, 1.02, 1.15, -.03, 'trim'))):
            M = TRS((s * x, y, -.52 - z), (0, s * .32, -s * rz)); _heart(P, M, r, P.C(col), 'back', thick=.26); _heart(P, M @ TRS((0, .02, -.055)), r * .62, P.C('detail'), 'back', thick=.2); _heart(P, M @ TRS((0, .02, .055)), r * .62, P.C('detail'), 'back', thick=.2)
    _heart(P, TRS((0, 1.3, -.5)), .13, P.C('detail'), 'back', glow=True, thick=.8)

def back_rainbow(P):
    """a rainbow from shoulder to shoulder, clouds at its ends"""
    cols = ('#ff5a5a', '#ff9a3a', '#ffe14a', '#5ad07a', '#4aa8ff', '#9a6aff')
    for i, cc in enumerate(cols):
        r = .98 - .075 * i; v, f = sweep([V((math.cos(t) * r * .92, 1.12 + math.sin(t) * r * 1.42, -.6)) for t in [math.pi * k / 16 for k in range(17)]], .042, n=6, samples=34); P.add(v, f, P.C(cc), 'back', glow=True)
    for s in (1, -1):
        for x, y, r in ((.74, 1.08, .2), (.52, 1.04, .15), (.95, 1.05, .14), (.78, .95, .16), (.62, 1.18, .12)): v, f = blob((s * x, y, -.58), (r, r * .85, r * .8), 3); P.add(v, f, P.C('main'), 'back')
    v, f = blob((0, 1.15, -.44), (.2, .1, .06), 3); P.add(v, f, P.C('trim'), 'back')
    for s in (1, -1): v, f = sweep([V((s * .1, 1.15, -.46)), V((s * .5, 1.08, -.56))], .03, n=5, samples=5); P.add(v, f, P.C('trim'), 'back')

def back_basket(P):
    """a woven basket on the back, full of round things (eggs, apples, pumpkins)"""
    c = V((0, .82, -.62)); weave = lambda q: P.C('main') if (int((q.y + 2) * 13) + int((math.atan2(q.z, q.x) + math.pi) / (TAU / 18))) % 2 == 0 else P.C('main', -.16)
    v, f = lathe([(0, .0), (.02, .26), (.3, .34), (.52, .38), (.52, .33), (.4, .3), (.4, 0)], 36, .8, samples=30); P.add_split(v, f, weave, 'back', M=Matrix.Translation(c))
    v, f = ring(.52, .375, .3, .04, n=6, samples=30); P.add(xform(v, Matrix.Translation(c)), f, P.C('main', -.25), 'back')
    cols = ['trim', 'detail', '#ffffff', 'trim', 'detail', 'trim', 'detail']
    for i, col in enumerate(cols):
        a = i * 2.39996; r = .19 * (i > 0) + .02 * (i % 3); v, f = blob(c + V((math.cos(a) * r, .56 + .05 * ((i * 3) % 4) / 2 + (.09 if i == 0 else 0), math.sin(a) * r * .8)), (.115, .15, .115), 4); m = c.y + .58
        P.add_split(v, f, (lambda q, col=col, m=m: P.C(col, .3) if abs(q.y - m - .03) < .025 else P.C(col)), 'back')
    v, f = sweep([c + V((-.36, .5, 0)), c + V((-.3, .95, 0)), c + V((0, 1.12, 0)), c + V((.3, .95, 0)), c + V((.36, .5, 0))], .03, n=6, samples=20); P.add(v, f, P.C('main', -.1), 'back')
    _straps(P, P.C('main', -.3))

def back_butterflywings(P):
    """big butterfly wings: main colour, dark edge, dots"""
    up = [(0, 0), (.2, .5), (.52, .92), (.92, 1.02), (1.08, .8), (1.0, .42), (.62, .1), (.2, -.04)]; lo = [(0, 0), (.42, -.04), (.8, -.16), (.88, -.44), (.7, -.7), (.52, -.66), (.42, -.86), (.3, -.62), (.12, -.3)]
    for s in (1, -1):
        for out, z, y0 in ((up, 0, 1.36), (lo, -.04, 1.3)):
            pts = [(q.x, q.y) for q in catmull([V((x, y, 0)) for x, y in out] + [V((out[0][0], out[0][1], 0))], 34)[:-1]]
            cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts); M = TRS((s * .1, y0, -.48 + z), (0, s * .38, 0)) @ Matrix.Diagonal((s, 1, 1, 1))
            ccw = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) > 0; pp = pts if ccw else pts[::-1]
            fl = (lambda fs: fs) if s > 0 else (lambda fs: [tuple(reversed(x)) for x in fs])
            v, f = pillow(pp, .018, .08); P.add(xform(v, M), fl(f), P.C('trim'), 'back')
            inner = [(cx + (x - cx) * .8, cy + (y - cy) * .8) for x, y in pp]; v, f = pillow(inner, .034, .08); P.add(xform(v, M), fl(f), P.C('main'), 'back')
            core = [(cx * .7 + (x - cx) * .42, cy * .7 + (y - cy) * .42) for x, y in pp]; v, f = pillow(core, .046, .08); P.add(xform(v, M), fl(f), P.C('detail'), 'back')
            for k in range(0, len(pp), 3): x, y = pp[k]; q = V((cx + (x - cx) * .92, cy + (y - cy) * .92, 0)); (q.length > .3) and [P.add(xform(vv, M), ff, P.C('#ffffff'), 'back', glow=True) for vv, ff in [blob(q, (.028, .028, .03), 2)]]
    v, f = blob((0, 1.28, -.47), (.07, .2, .07), 4); P.add(v, f, P.C('trim'), 'back')

def back_surfboard(P):
    """a surfboard slung across the back"""
    M = TRS((0, 1.35, -.56), (.06, 0, .32)); out = [(math.sin(math.pi * t) ** .7 * .3, (t - .5) * 2.2) for t in [i / 14 for i in range(15)]]; pts = out + [(-x, y) for x, y in out[-2:0:-1]]
    v, f = pillow(pts, .05, .04); P.add_split(v, f, lambda c: P.C('trim') if abs(c.x) < .035 or abs(c.y - .45) < .06 or abs(c.y + .5) < .05 else P.C('main'), 'back', M=M)
    for k, a in enumerate([TAU * i / 5 + .3 for i in range(5)]): v, f = blob((math.cos(a) * .1, .05 + math.sin(a) * .1, -.05), (.075, .075, .025), 3); P.add(xform(v, M), f, P.C('detail'), 'back')
    v, f = lathe([(0, .07), (.2, 0)], 4, .3); P.add(xform(v, M @ TRS((0, -.85, -.05), (-math.pi / 2, 0, 0))), f, P.C('detail'), 'back'); _straps(P, P.C('detail', -.2))

def back_turkeytail(P):
    """a proud fan of feathers"""
    feather = lambda L, W: [(math.sin(math.pi * min(1, .06 + .9 * t)) ** .6 * W * (.45 + .55 * t) * e, t * L) for e, ts in ((1, [i / 9 for i in range(10)]), (-1, [1 - i / 9 for i in range(1, 9)])) for t in ts]
    for j, (n, L, z, W) in enumerate(((11, 1.15, -.6, .17), (9, .86, -.56, .15), (7, .56, -.52, .12))):
        for i in range(n):
            a = -1.62 + 3.24 * i / (n - 1); v, f = pillow(feather(L, W), .016, .09)
            P.add_split(v, f, lambda c, L=L, j=j: P.C('detail') if c.y > L * .9 else P.C('trim') if c.y > L * .74 else P.C('detail', -.1) if c.y > L * .66 else P.C('main', -.08 * j), 'back', M=TRS((0, .98, z), (-.12, 0, -a)))
    v, f = blob((0, .98, -.47), (.17, .17, .1), 4); P.add(v, f, P.C('main', -.2), 'back')

def back_cornucopia(P):
    """a horn of plenty with fruit spilling over the shoulder"""
    path = catmull([V((-.28, 1.62, -.52)), V((-.08, 1.42, -.62)), V((.14, 1.14, -.64)), V((.3, .86, -.58)), V((.56, .8, -.5)), V((.6, 1.02, -.46))], 41); n = len(path) - 1
    v, f = sweep(path, lambda t: .32 * (1 - t) ** .85 + .02, n=18, samples=30); P.add_split(v, f, lambda c: P.C('main') if min(range(n + 1), key=lambda k: (path[k] - c).length) // 3 % 2 == 0 else P.C('main', -.18), 'back')
    d = (path[0] - path[2]).normalized(); v, f = ring(0, .32, .32, .045, n=7, samples=28); P.add(xform(v, at(frame_from(d, V((0, 0, 1))), path[0])), f, P.C('main', -.28), 'back')
    for x, y, z, r, col in ((0, .1, 0, .14, 'trim'), (.16, .02, .05, .12, 'detail'), (-.14, .02, .08, .12, '#7ab83a'), (.02, .0, -.17, .12, '#8a3a7a'), (-.08, .0, .2, .1, 'trim'), (.1, .15, -.1, .1, 'detail')):
        v, f = blob((x, y, z), (r, r, r), 4); P.add(xform(v, at(frame_from(d, V((0, 0, 1))), path[0])), f, P.C(col), 'back')
    for a in (.4, 2.4, 4.5):
        v, f = blob((0, .12, 0), (.07, .14, .02), 3); P.add(xform(v, at(frame_from(d, V((0, 0, 1))), path[0]) @ TRS((math.cos(a) * .24, .02, math.sin(a) * .24), (math.sin(a) * 1.0, 0, -math.cos(a) * 1.0))), f, P.C('#4a9a3a'), 'back')
    _straps(P, P.C('main', -.35))

def hat_mushroom(P):
    """a big spotted toadstool cap"""
    M = piv((-.12, 0, .06), (0, 2.4, 0)); v, f = lathe([(2.5, .62), (2.42, .98), (2.36, 1.1), (2.42, 1.16), (2.62, 1.08), (2.86, .82), (3.02, .45), (3.07, 0)], 36, .97, cz=-.02, samples=36); P.add_split(v, f, lambda c: P.C('main') if c.y > 2.45 or math.hypot(c.x, c.z) > 1.12 else P.C('trim'), 'head', M=M)
    for i in range(13):
        t = i / 13; a = i * 2.39996; r = .16 + .86 * math.sqrt(t); y = next(y0 + (y1 - y0) * (r - r0) / (r1 - r0) for (r0, y0), (r1, y1) in (((0, 3.085), (.45, 3.035)), ((.45, 3.035), (.82, 2.875)), ((.82, 2.875), (1.2, 2.5))) if r <= r1); n = V((math.cos(a) * r * .9, .75, math.sin(a) * r * .9)).normalized(); s = .13 if i % 3 == 0 else .085
        v, f = blob((0, 0, 0), (s, .035, s), 3); P.add(xform(v, M @ at(frame_from(n, V((0, .01, 1))), V((math.cos(a) * r, y, -.02 + math.sin(a) * r * .97)))), f, P.C('detail' if i % 2 else 'trim'), 'head', glow=(i % 2 == 1))
    for i in range(18): a = TAU * i / 18; v, f = sweep([M @ V((math.cos(a) * .64, 2.5, math.sin(a) * .62)), M @ V((math.cos(a) * 1.04, 2.39, math.sin(a) * 1.0))], .012, n=4, samples=3); P.add(v, f, P.C('trim', -.18), 'head')

def back_globe(P):
    """a small planet with land, clouds and a ring road for the moon"""
    c = V((0, 1.62, -.86)); R = .46; land = (((.3, .5, -.8), .42), ((-.5, .1, -.7), .36), ((.62, -.35, -.5), .33), ((-.2, -.6, -.7), .3), ((-.85, .35, .1), .4), ((.9, .3, .1), .3), ((0, .95, .1), .34), ((.1, .15, .95), .45))
    lz = [(V(d).normalized(), r) for d, r in land]; v, f = blob((0, 0, 0), (R, R, R), 5)
    def slot(p):
        d = p.normalized(); w = .06 * math.sin(d.x * 11 + d.y * 7) + .05 * math.sin(d.y * 13 - d.z * 9); return P.C('trim') if any((d - q).length < r + w for q, r in lz) else P.C('main')
    P.add_split(xform(v, Matrix.Translation(c)), f, lambda p: slot(p - c), 'back')
    for d, s in (((.5, .75, -.6), .13), ((-.75, .5, -.55), .11), ((.1, -.2, -1.05), .14), ((-.5, -.7, -.5), .1), ((.95, -.05, -.4), .1)):
        q = V(d).normalized() * R * 1.08; t = q.cross(V((0, 1, 0))).normalized()
        for k in (-1, 0, 1): v, f = blob(c + q + t * k * s * .7, (s * (.62 if k else .8), s * (.4 if k else .55), s * .5), 3); P.add(v, f, P.C('detail'), 'back')
    pts = [c + V((math.cos(a) * R * 1.45, math.sin(a) * R * .38, math.sin(a) * R * 1.35)) for a in [TAU * i / 30 for i in range(30)]]; v, f = sweep(pts, .012, n=4, samples=44, closed=True); P.add(v, f, P.C('detail'), 'back', glow=True)
    v, f = blob(pts[4], (.085, .085, .085), 4); P.add(v, f, P.C('#fff0b8'), 'back', glow=True); v, f = sweep([V((0, 1.12, -.4)), V((0, 1.1, -.6)), c - V((0, R * .92, 0))], .045, n=6, samples=8); P.add(v, f, P.C('main', -.3), 'back'); _straps(P, P.C('main', -.3))

def back_crescent(P):
    """a crescent moon rising behind the shoulders, stars on threads"""
    c = V((0, 1.72, -.72)); R = 1.06; n = 26; outer = [(math.cos(a) * R, math.sin(a) * R) for a in [math.radians(205 + 230 * (i / n)) * 1 for i in range(n + 1)]]
    # a crescent open to the top: big arc below, smaller arc cut out above
    outer = [(math.sin(a) * R, -math.cos(a) * R) for a in [math.radians(-128 + 256 * i / n) for i in range(n + 1)]]; e = outer[-1]; q = .36; r2 = math.hypot(e[0], e[1] - q); a2 = math.atan2(e[0], -(e[1] - q))
    inner = [(math.sin(a) * r2, q - math.cos(a) * r2) for a in [a2 - 2 * a2 * i / n for i in range(1, n)]]
    v, f = pillow(outer + inner, .11, .16); P.add_split(xform(v, TRS(tuple(c), (-.08, 0, .22))), f, lambda p: P.C('main'), 'back', glow=True)
    for a, s in ((-.9, .085), (-.2, .06), (.35, .095), (.95, .06)): d = V((math.sin(a) * .83, -math.cos(a) * .83, -.1)); v, f = blob(TRS(tuple(c), (-.08, 0, .22)) @ d, (s, s, .035), 3); P.add(v, f, P.C('main', -.14), 'back')
    star = lambda r: [((r if i % 2 == 0 else r * .45) * math.sin(TAU * i / 10), (r if i % 2 == 0 else r * .45) * math.cos(TAU * i / 10)) for i in range(10)][::-1]
    for x, y, r, col in ((.05, 2.72, .15, 'detail'), (-.42, 2.45, .1, 'trim'), (.42, 2.35, .11, 'trim'), (-.15, 2.12, .08, 'detail')): v, f = pillow(star(r), .035, .05); P.add(xform(v, TRS((x, y, -.74), (0, 0, x))), f, P.C(col), 'back', glow=True)
    v, f = sweep([V((0, 1.15, -.42)), V((0, .92, -.62))], .05, n=6, samples=5); P.add(v, f, P.C('trim'), 'back'); _straps(P, P.C('trim', -.1))

PARTS = {k: v for k, v in globals().items() if k.split('_')[0] in ('hair', 'hat', 'face', 'top', 'bottoms', 'shoes', 'back', 'neck') and callable(v) and '_' in k
         and k not in ('hair_cap', 'face_eyes')}

# ======================================================================
# animation (same clips as the old player + the back sway and propeller)
# ======================================================================
def anim_trainer(_m=None):
    base = mm.anim_player(None)
    idle0, walk0, throw0 = base['Idle'][1], base['Walk'][1], base['Throw'][1]
    def idle(f, n):
        k = idle0(f, n); t = f / n
        k['back'] = dict(r=(.05 + .03 * math.sin(TAU * t), 0, 0)); k['prop'] = dict(r=(0, TAU * t, 0))
        return k
    def walk(f, n):
        k = walk0(f, n); t = f / n
        k['back'] = dict(r=(.22 + .08 * math.sin(2 * TAU * t), 0, .04 * math.sin(TAU * t))); k['prop'] = dict(r=(0, 2 * TAU * t, 0))
        return k
    def throw(f, n):
        k = throw0(f, n); t = f / n
        k['back'] = dict(r=(.1 + .1 * math.sin(math.pi * t), 0, 0)); k['prop'] = dict(r=(0, TAU * t, 0))
        return k
    return {'Idle': (60, idle, 2), 'Walk': (24, walk, 2), 'Throw': (24, throw, 2)}

# ======================================================================
# data -> colours
# ======================================================================
def load_data():
    js = subprocess.check_output(['node', os.path.join(HERE, 'dump_outfits.mjs')], cwd=ROOT)
    return json.loads(js)

def item_colours(item, variant=None):
    c = dict(item.get('colours') or (item.get('variants') or [{}])[0])
    c.pop('name', None)
    if variant and item.get('variants') and 0 < variant <= len(item['variants']):   # 0 = the item's own colours
        c.update({k: v for k, v in item['variants'][variant - 1].items() if k != 'name'})
    return c

def fallbacks(data, faction='#3d8ef0'):
    """default colour of every palette source, from the first item that uses each part"""
    O = data['outfits']; fb = {}
    look = O['defaultLook']
    fb['skin'] = look['skin']; fb['hair'] = look['hairColour']; fb['eyes'] = look['eyes']
    per_part = {}
    for it in O['items']:
        per_part.setdefault(it['part'], it)
    out = {}
    for pid, it in per_part.items():
        d = dict(fb)
        for k, v in item_colours(it).items():
            d['%s.%s' % (it['slot'], k)] = faction if v == 'faction' else v
        out[pid] = d
    return out, fb

def look_colours(data, look, faction='#3d8ef0'):
    """resolved colour dict for a look (what the game passes to the recolour)"""
    O = data['outfits']; items = {i['id']: i for i in O['items']}
    c = {'skin': look.get('skin', O['defaultLook']['skin']), 'hair': look.get('hairColour', O['defaultLook']['hairColour']),
         'eyes': look.get('eyes', O['defaultLook']['eyes'])}
    for sl in O['slots']:
        iid = look.get(sl['id'])
        if not iid or iid not in items: continue
        for k, v in item_colours(items[iid], (look.get('var') or {}).get(iid)).items():
            c['%s.%s' % (sl['id'], k)] = faction if v == 'faction' else v
    return c

# ======================================================================
# Blender objects: one armature, one object per piece (solid + glow)
# ======================================================================
def make_rig():
    sc = bpy.context.scene
    arm = bpy.data.armatures.new('player_rig'); ao = bpy.data.objects.new('player_rig', arm); sc.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    hs = head_surface()[2]
    bones = list(BONES)
    for s in (1, -1):
        p, n = hs.hit(V((s * .25, -.06, 1))); bones.append(('eye.L' if s > 0 else 'eye.R', tuple(p), 'head'))
    for bn, head, parent in bones:
        eb = arm.edit_bones.new(bn); eb.head = C_MAT @ V(head); eb.tail = C_MAT @ (V(head) + V((0, .15, 0))); eb.roll = 0; eb.use_deform = True
    for bn, head, parent in bones:
        if parent: arm.edit_bones[bn].parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ao

def bone_weights(b):
    """'spine' -> [('spine', 1.0)]; 'leg.L:0.7|hips:0.3' -> [('leg.L', .7), ('hips', .3)]"""
    if ':' not in b: return [(b, 1.0)]
    return [(nm, float(w)) for nm, w in (x.split(':') for x in b.split('|')) if float(w) > 0]

def make_piece_objects(ao, name, m, pal):
    sc = bpy.context.scene; out = []
    for kind in ('solid', 'glow', 'sheer'):
        vs, fs, sl, bnl, sm = m.acc.get(kind) or ([], [], [], [], [])
        if not vs: continue
        nm = name + {'solid': '', 'glow': '__g', 'sheer': '__s'}[kind]
        me = bpy.data.meshes.new(nm)
        fs = mm.face_outward(vs, fs)
        me.from_pydata([tuple(C_MAT @ v) for v in vs], [], fs)
        me.validate(clean_customdata=False)
        for i, p in enumerate(me.polygons): p.use_smooth = sm[i] if i < len(sm) else True
        n = len(me.vertices)
        at_ = me.attributes.new('_slot', 'FLOAT', 'POINT'); at_.data.foreach_set('value', [float(s) for s in sl[:n]])
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        cols = []
        for s in sl[:n]: r, g, b = pal.lin(s); cols += [r, g, b, 1.0]
        ca.data.foreach_set('color', cols); me.color_attributes.active_color = ca
        ob = bpy.data.objects.new(nm, me); sc.collection.objects.link(ob); ob.parent = ao
        groups = {}
        for i, b in enumerate(bnl[:n]):
            for bnm, w in bone_weights(b): groups.setdefault(bnm, {}).setdefault(w, []).append(i)
        for bnm, byw in groups.items():
            vg = ob.vertex_groups.new(name=bnm)
            for w, idx in byw.items(): vg.add(idx, w, 'REPLACE')
        mod = ob.modifiers.new('rig', 'ARMATURE'); mod.object = ao
        mat = bpy.data.materials.new(nm + '_m'); mat.use_nodes = True
        nt = mat.node_tree; bsdf = nt.nodes.get('Principled BSDF'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
        if kind == 'glow': nt.links.new(vc.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.0
        nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .8
        if kind == 'sheer':
            bsdf.inputs['Alpha'].default_value = .62
            for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
                try: setattr(mat, attr, val)
                except Exception: pass
        me.materials.append(mat)
        ob['unis_slots'] = json.dumps(pal.slots); ob['unis_glow'] = kind == 'glow'
        if kind == 'sheer': ob['unis_sheer'] = True   # js/models.js draws it see-through
        out.append(ob)
    return out

def build_piece(pid, slot, pal, fb, capped=False):
    P = Piece(pid, slot, pal, fb, capped, head_surface()[2])
    if pid == 'body': build_body(P)
    else: PARTS[pid](P)
    return P

def pieces_for(pid, part, pal, fb):
    """[(object name, Piece)] for a part: hair gets a __cap twin"""
    out = [('p_' + pid, build_piece(pid, part['slot'], pal, fb))]
    if part['slot'] == 'hair': out.append(('p_' + pid + '__cap', build_piece(pid, part['slot'], pal, fb, capped=True)))
    return out

def tris(pieces): return sum(p.m.tris() for _, p in pieces)

def export_file(path, pieces, pal, extras, anims=True):
    mm.reset_scene()
    ao = make_rig()
    objs = []
    for nm, P in pieces: objs += make_piece_objects(ao, nm, P.m, pal)
    clips = key_anims(ao, anim_trainer()) if anims else []
    os.makedirs(os.path.dirname(path), exist_ok=True)
    export_glb(path, {'unis': json.dumps(extras)})
    return ao, objs, clips

# ---------------------------------------------------------------------- base player file
def build_base(data, faction='#3d8ef0', pal_colours=None):
    O = data['outfits']; fbp, fb0 = fallbacks(data, faction)
    pal = Palette(pal_colours or {})
    pieces = [('p_body', build_piece('body', 'body', pal, fb0))]
    for pid, part in O['parts'].items():
        if part.get('base'): pieces += pieces_for(pid, part, pal, fbp.get(pid, fb0))
    return pal, pieces

def write_base(data, out_path=None):
    pal, pieces = build_base(data)
    out_path = out_path or os.path.join(OUT_DIR, 'player.glb')
    t = tris(pieces)
    _, _, clips = export_file(out_path, pieces, pal, {'kind': 'player', 'height': 2.65, 'parts': [n for n, _ in pieces]})
    return {'file': versioned(out_path), 'anims': clips, 'tris': t, 'kb': round(os.path.getsize(out_path) / 1024)}

def hat_reach(pieces):
    """how far a hat, hood or brim sticks out behind the head: [[height, how far back, half width], ...] every .1,
    only where it passes the head itself. js/outfits.js moves banners, wings and packs back by this (see
    BEHIND_HAT there), so nothing on the back runs through a hood. See-through cloth is left out."""
    bins = {}
    for _, P in pieces:
        for kind in ('solid', 'glow'):
            vs, fs = (P.m.acc.get(kind) or ([], []))[:2]
            for f in fs:
                for a, b in zip(f, tuple(f[1:]) + (f[0],)):
                    p, q = vs[a], vs[b]; n = max(1, int((p - q).length / .05))
                    for k in range(n):
                        c = p + (q - p) * (k / n)
                        if c.z > -.1 or not 1.3 < c.y < 3.6: continue
                        r = bins.setdefault(round(c.y * 10), [0, 0]); r[0] = max(r[0], -c.z); r[1] = max(r[1], abs(c.x))
    return [[k / 10, round(r, 2), round(w, 2)] for k, (r, w) in sorted(bins.items()) if r > (.66 if k >= 18 else .45)]

def write_piece(data, pid):
    O = data['outfits']; part = O['parts'][pid]; fbp, fb0 = fallbacks(data)
    pal = Palette({})
    pieces = pieces_for(pid, part, pal, fbp.get(pid, fb0))
    path = os.path.join(PIECE_DIR, pid + '.glb')
    export_file(path, pieces, pal, {'kind': 'outfit', 'part': pid, 'slot': part['slot']}, anims=False)
    info = {'file': versioned(path), 'tris': tris(pieces), 'kb': round(os.path.getsize(path) / 1024)}
    if part['slot'] == 'hat':
        reach = hat_reach(pieces)
        if reach: info['reach'] = reach
    return info

# ======================================================================
# previews (render a whole look) and item icons
# ======================================================================
SAMPLE_LOOKS = {
    'default': {},
    'gloom':  dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='hat_tophat', face='face_monocle', top='top_tailcoat', bottoms='bottoms_stripes', shoes='shoes_pointy', back='back_batwings', neck='neck_bowtie'),
    'dragon': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='hat_viking', face='face_eyepatch', top='top_tunic', bottoms='bottoms_furpants', shoes='shoes_furboots', back='back_shield', neck='neck_furcollar'),
    'arcane': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='hat_wizard', face='face_glasses', top='top_robe', bottoms='bottoms_trousers', shoes='shoes_pointy', back='back_broom', neck='neck_amulet'),
    'pixel':  dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='hat_headphones', face='face_pixelshades', top='top_pixeltee', bottoms='bottoms_shorts', shoes='shoes_pixel', back='back_jetpack', neck=None),
    'hub':    dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='hat_laurel', face='face_stickers', top='top_toga', bottoms='bottoms_skirt', shoes='shoes_sandals', back='back_featherwings', neck=None),
    'casual': dict(hair='hair_ponytail', hairColour='#e8c070', skin='#ffd9bd', hat='hat_beanie', face='face_shades', top='top_hoodie', bottoms='bottoms_shorts', shoes='shoes_sneakers', back='back_pack', neck=None),
    'cosy':   dict(hair='hair_bob', hairColour='#ff8ac0', skin='#c68a5c', hat=None, face='face_starshades', top='top_puffer', bottoms='bottoms_skirt', shoes='shoes_boots', back='back_cape', neck='neck_scarf'),
    'champ':  dict(hair='hair_short', hairColour='#5a3a2a', skin='#5a3a26', hat='hat_crown', face=None, top='top_sweater', bottoms='bottoms_trousers', shoes='shoes_sneakers', back='back_dragonwings', neck=None),
    'misc':   dict(hair='hair_buzz', hairColour='#7a7f8a', skin='#ffe0c8', hat='hat_propeller', face=None, top='top_tee', bottoms='bottoms_shorts', shoes='shoes_sneakers', back='back_pack', neck=None),
    'hood':   dict(hair='hair_short', hat='hat_furhood', top='top_jacket', back='back_cape'),
    'halo':   dict(hair='hair_long', hairColour='#f4e4b0', hat='hat_halo', top='top_robe', back='back_featherwings', neck='neck_amulet', face=None),
    # land sets (Dec 24): each set worn whole (OUTFITS.sets)
    'set_hub':    dict(hair='hair_long', hairColour='#f4e4b0', skin='#c68a5c', hat='set_hub_hat', face=None, top='set_hub_top', bottoms='set_hub_bottoms', shoes='set_hub_shoes', back='set_hub_back', neck='set_hub_neck'),
    'set_gloom':  dict(hair='hair_short', hairColour='#2a1d18', skin='#ffe0c8', hat='set_gloom_hat', face=None, top='set_gloom_top', bottoms='set_gloom_bottoms', shoes='set_gloom_shoes', back='set_gloom_back', neck='set_gloom_neck'),
    'set_pixel':  dict(hair='hair_spiky', hairColour='#5a3a2a', skin='#e0a878', hat='set_pixel_hat', face='set_pixel_face', top='set_pixel_top', bottoms='set_pixel_bottoms', shoes='set_pixel_shoes', back='set_pixel_back', neck=None),
    'set_arcane': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffd9bd', hat='set_arcane_hat', face='set_arcane_face', top='set_arcane_top', bottoms='set_arcane_bottoms', shoes='set_arcane_shoes', back='set_arcane_back', neck=None),
    'set_dragon': dict(hair='hair_braids', hairColour='#c98a4a', skin='#a46c44', hat='set_dragon_hat', face=None, top='set_dragon_top', bottoms='set_dragon_bottoms', shoes='set_dragon_shoes', back='set_dragon_back', neck='set_dragon_neck'),
    # classic monsters (Dec 24, Dark Universe)
    'mon_count':    dict(hair='hair_short', hairColour='#1e1a24', skin='#f1e4dc', hat=None, face=None, top='mon_count_top', bottoms='mon_count_bottoms', shoes='mon_count_shoes', back='mon_count_back', neck='mon_count_neck'),
    'mon_phantom':  dict(hair='hair_short', hairColour='#1e1a18', skin='#efe2d4', hat='mon_phantom_hat', face='mon_phantom_face', top='mon_phantom_top', bottoms='mon_phantom_bottoms', shoes='mon_phantom_shoes', back='mon_phantom_back', neck='mon_phantom_neck'),
    'mon_assistant': dict(hair='hair_curly', hairColour='#6a4a2a', skin='#e8c09a', hat=None, face='mon_assistant_face', top='mon_assistant_top', bottoms='mon_assistant_bottoms', shoes='mon_assistant_shoes', back='mon_assistant_back', neck=None),
    'mon_werewolf': dict(hair='hair_short', hairColour='#5a4a3a', skin='#e0b088', hat='mon_werewolf_hat', face='mon_werewolf_face', top='mon_werewolf_top', bottoms='mon_werewolf_bottoms', shoes='mon_werewolf_shoes', back='mon_werewolf_back', neck=None),
    'mon_swamp':    dict(hair='hair_long', hairColour='#2a3a2a', skin='#a8c8a0', hat='mon_swamp_hat', face='mon_swamp_face', top='mon_swamp_top', bottoms='mon_swamp_bottoms', shoes='mon_swamp_shoes', back=None, neck=None),
    'mon_hunter':   dict(hair='hair_short', hairColour='#5a3a2a', skin='#e0a878', hat='mon_hunter_hat', face=None, top='mon_hunter_top', bottoms='mon_hunter_bottoms', shoes='mon_hunter_shoes', back='mon_hunter_back', neck=None),
    'mon_creature': dict(hair='hair_long', hairColour='#1e1a18', skin='#c9d3b8', hat=None, face='mon_creature_face', top='mon_creature_top', bottoms='mon_creature_bottoms', shoes='mon_creature_shoes', back=None, neck=None),
    'mon_bride':    dict(hair='hair_long', hairColour='#2a1d18', skin='#e8e0d8', hat='mon_bride_hat', face=None, top='mon_bride_top', bottoms='bottoms_trousers', shoes='mon_bride_shoes', back=None, neck=None),
    # Winterlight Festival (js/holidays-data.js)
    'win_gloom':  dict(hair='hair_short', hairColour='#2a1d18', skin='#ffe0c8', hat='win_gloom_hat', face=None, top='win_gloom_top', bottoms='bottoms_trousers', shoes='win_shoes', back='win_gloom_back', neck=None),
    'win_dragon': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='win_dragon_hat', face=None, top='win_dragon_top', bottoms='win_bottoms', shoes='win_shoes', back='win_dragon_back', neck=None),
    'win_arcane': dict(hair='hair_long', hairColour='#b8442a', skin='#ffd9bd', hat='win_arcane_hat', face='face_glasses', top='win_arcane_top', bottoms='win_bottoms', shoes='win_shoes', back='win_arcane_back', neck=None),
    'win_pixel':  dict(hair='hair_spiky', hairColour='#5a3a2a', skin='#a46c44', hat='win_pixel_hat', face=None, top='win_pixel_top', bottoms='win_bottoms', shoes='win_shoes', back='win_pixel_back', neck=None),
    'win_hub':    dict(hair='hair_long', hairColour='#f4e4b0', skin='#7d5032', hat='win_hub_hat', face=None, top='win_hub_top', bottoms='win_bottoms', shoes='win_shoes', back='win_hub_back', neck=None),
    # faction pieces (Dec 24): each faction's rank 2, 4, 6 and 8 rewards, and the champions' banner
    'fac_gloom_win': dict(hair='hair_long', hairColour='#2a1d18', skin='#ffe0c8', hat=None, face=None, top='fac_gloom_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_gloom_banner', neck='fac_gloom_neck'),
    'fac_gloom':  dict(hair='hair_long', hairColour='#2a1d18', skin='#ffe0c8', hat='fac_gloom_hat', face=None, top='fac_gloom_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_gloom_back', neck='fac_gloom_neck'),
    'fac_arcane': dict(hair='hair_bob', hairColour='#b8442a', skin='#e0a878', hat='fac_arcane_hat', face=None, top='fac_arcane_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_arcane_back', neck='fac_arcane_neck'),
    'fac_dragon': dict(hair='hair_curly', hairColour='#8a5a32', skin='#c68a5c', hat='fac_dragon_hat', face=None, top='fac_dragon_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_dragon_back', neck='fac_dragon_neck'),
    'fac_pixel':  dict(hair='hair_short', hairColour='#3d8ef0', skin='#a46c44', hat='fac_pixel_hat', face=None, top='fac_pixel_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_pixel_back', neck='fac_pixel_neck'),
    'fac_hub':    dict(hair='hair_ponytail', hairColour='#f4e4b0', skin='#7d5032', hat='fac_hub_hat', face=None, top='fac_hub_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_hub_back', neck='fac_hub_neck'),
    'fac_banner': dict(hair='hair_short', hairColour='#5a3a2a', skin='#f1c29a', hat=None, face=None, top='fac_arcane_top', bottoms='bottoms_trousers', shoes='shoes_boots', back='fac_arcane_banner', neck='fac_arcane_neck'),
    'bat':    dict(hair='hair_bob', hairColour='#a956f0', hat='hat_batears', top='top_tee', bottoms='bottoms_stripes', shoes='shoes_boots', back='back_batwings', neck=None),
    # a look per land for each holiday (docs/HOLIDAYS.md): --looks ny_gloom,ny_dragon ...
    'ny_gloom': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='ny_gloom_a', face=None, back='ny_gloom_b', neck=None, top='top_hoodie', shoes='ny_all_g', bottoms='ny_all_w'),
    'ny_dragon': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='ny_dragon_b', face=None, back='ny_dragon_a', neck=None, top='top_hoodie', shoes='ny_all_g', bottoms='ny_all_w'),
    'ny_arcane': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='ny_arcane_a', face=None, back=None, neck=None, top='ny_arcane_b', shoes='ny_all_g', bottoms='ny_all_w'),
    'ny_pixel': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat=None, face='ny_pixel_a', back=None, neck=None, top='ny_pixel_b', shoes='ny_all_g', bottoms='ny_all_w'),
    'ny_hub': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='ny_hub_a', face=None, back='ny_hub_b', neck=None, top='top_hoodie', shoes='ny_all_g', bottoms='ny_all_w'),
    'lun_gloom': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat=None, face='lun_gloom_b', back='lun_gloom_a', neck=None, top='top_hoodie', shoes='lun_all_g', bottoms='lun_all_w'),
    'lun_dragon': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='lun_dragon_a', face=None, back=None, neck=None, top='lun_dragon_b', shoes='lun_all_g', bottoms='lun_all_w'),
    'lun_arcane': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat=None, face=None, back=None, neck='lun_arcane_a', top='lun_arcane_b', shoes='lun_all_g', bottoms='lun_all_w'),
    'lun_pixel': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='lun_pixel_a', face=None, back='lun_pixel_b', neck=None, top='top_hoodie', shoes='lun_all_g', bottoms='lun_all_w'),
    'lun_hub': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='lun_hub_a', face=None, back='lun_hub_b', neck=None, top='top_hoodie', shoes='lun_all_g', bottoms='lun_all_w'),
    'val_gloom': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat=None, face=None, back='val_gloom_a', neck=None, top='val_gloom_b', shoes='val_all_g', bottoms='val_all_w'),
    'val_dragon': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='val_dragon_a', face=None, back='val_dragon_b', neck=None, top='top_hoodie', shoes='val_all_g', bottoms='val_all_w'),
    'val_arcane': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='val_arcane_a', face=None, back='val_arcane_b', neck=None, top='top_hoodie', shoes='val_all_g', bottoms='val_all_w'),
    'val_pixel': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat=None, face=None, back='val_pixel_b', neck=None, top='val_pixel_a', shoes='val_all_g', bottoms='val_all_w'),
    'val_hub': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='val_hub_a', face=None, back='val_hub_b', neck=None, top='top_hoodie', shoes='val_all_g', bottoms='val_all_w'),
    'clo_gloom': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='clo_gloom_a', face=None, back=None, neck='clo_gloom_b', top='top_hoodie', shoes='clo_all_g', bottoms='clo_all_w'),
    'clo_dragon': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='clo_dragon_a', face=None, back=None, neck=None, top='clo_dragon_b', shoes='clo_all_g', bottoms='clo_all_w'),
    'clo_arcane': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='clo_arcane_a', face=None, back='clo_arcane_b', neck=None, top='top_hoodie', shoes='clo_all_g', bottoms='clo_all_w'),
    'clo_pixel': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat=None, face='clo_pixel_a', back='clo_pixel_b', neck=None, top='top_hoodie', shoes='clo_all_g', bottoms='clo_all_w'),
    'clo_hub': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='clo_hub_a', face=None, back='clo_hub_b', neck=None, top='top_hoodie', shoes='clo_all_g', bottoms='clo_all_w'),
    'spr_gloom': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='spr_gloom_a', face=None, back=None, neck=None, top='spr_gloom_b', shoes='spr_all_g', bottoms='spr_all_w'),
    'spr_dragon': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat=None, face=None, back='spr_dragon_a', neck=None, top='spr_dragon_b', shoes='spr_all_g', bottoms='spr_all_w'),
    'spr_arcane': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='spr_arcane_a', face=None, back=None, neck=None, top='spr_arcane_b', shoes='spr_all_g', bottoms='spr_all_w'),
    'spr_pixel': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='spr_pixel_a', face=None, back=None, neck=None, top='spr_pixel_b', shoes='spr_all_g', bottoms='spr_all_w'),
    'spr_hub': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='spr_hub_a', face=None, back='spr_hub_b', neck=None, top='top_hoodie', shoes='spr_all_g', bottoms='spr_all_w'),
    'ear_gloom': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='ear_gloom_a', face=None, back=None, neck=None, top='ear_gloom_b', shoes='ear_all_g', bottoms='ear_all_w'),
    'ear_dragon': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat=None, face=None, back='ear_dragon_a', neck=None, top='ear_dragon_b', shoes='ear_all_g', bottoms='ear_all_w'),
    'ear_arcane': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='ear_arcane_a', face=None, back='ear_arcane_b', neck=None, top='top_hoodie', shoes='ear_all_g', bottoms='ear_all_w'),
    'ear_pixel': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='ear_pixel_b', face=None, back='ear_pixel_a', neck=None, top='top_hoodie', shoes='ear_all_g', bottoms='ear_all_w'),
    'ear_hub': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='ear_hub_a', face=None, back='ear_hub_b', neck=None, top='top_hoodie', shoes='ear_all_g', bottoms='ear_all_w'),
    'sum_gloom': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='sum_gloom_b', face=None, back=None, neck=None, top='sum_gloom_a', shoes='sum_all_g', bottoms='sum_all_w'),
    'sum_dragon': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat=None, face='sum_dragon_b', back='sum_dragon_a', neck=None, top='top_hoodie', shoes='sum_all_g', bottoms='sum_all_w'),
    'sum_arcane': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='sum_arcane_a', face=None, back='sum_arcane_b', neck=None, top='top_hoodie', shoes='sum_all_g', bottoms='sum_all_w'),
    'sum_pixel': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat=None, face='sum_pixel_a', back='sum_pixel_b', neck=None, top='top_hoodie', shoes='sum_all_g', bottoms='sum_all_w'),
    'sum_hub': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='sum_hub_a', face=None, back='sum_hub_b', neck=None, top='top_hoodie', shoes='sum_all_g', bottoms='sum_all_w'),
    'moo_gloom': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='moo_gloom_b', face=None, back='moo_gloom_a', neck=None, top='top_hoodie', shoes='moo_all_g', bottoms='moo_all_w'),
    'moo_dragon': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat=None, face=None, back='moo_dragon_a', neck=None, top='moo_dragon_b', shoes='moo_all_g', bottoms='moo_all_w'),
    'moo_arcane': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='moo_arcane_a', face=None, back='moo_arcane_b', neck=None, top='top_hoodie', shoes='moo_all_g', bottoms='moo_all_w'),
    'moo_pixel': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat=None, face=None, back='moo_pixel_a', neck=None, top='moo_pixel_b', shoes='moo_all_g', bottoms='moo_all_w'),
    'moo_hub': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='moo_hub_a', face=None, back='moo_hub_b', neck=None, top='top_hoodie', shoes='moo_all_g', bottoms='moo_all_w'),
    'hal_gloom': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='hal_gloom_a', face=None, back='hal_gloom_b', neck=None, top='top_hoodie', shoes='hal_all_g', bottoms='hal_all_w'),
    'hal_dragon': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='hal_dragon_a', face=None, back='hal_dragon_b', neck=None, top='top_hoodie', shoes='hal_all_g', bottoms='hal_all_w'),
    'hal_arcane': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='hal_arcane_a', face=None, back='hal_arcane_b', neck=None, top='top_hoodie', shoes='hal_all_g', bottoms='hal_all_w'),
    'hal_pixel': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat=None, face=None, back='hal_pixel_a', neck=None, top='hal_pixel_b', shoes='hal_all_g', bottoms='hal_all_w'),
    'hal_hub': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='hal_hub_a', face=None, back='hal_hub_b', neck=None, top='top_hoodie', shoes='hal_all_g', bottoms='hal_all_w'),
    'har_gloom': dict(hair='hair_curly', hairColour='#2a1d18', skin='#7d5032', hat='har_gloom_a', face=None, back=None, neck=None, top='har_gloom_b', shoes='har_all_g', bottoms='har_all_w'),
    'har_dragon': dict(hair='hair_long', hairColour='#2a1d18', skin='#f1c29a', hat='har_dragon_b', face=None, back='har_dragon_a', neck=None, top='top_hoodie', shoes='har_all_g', bottoms='har_all_w'),
    'har_arcane': dict(hair='hair_braids', hairColour='#c98a4a', skin='#e0a878', hat='har_arcane_a', face=None, back='har_arcane_b', neck=None, top='top_hoodie', shoes='har_all_g', bottoms='har_all_w'),
    'har_pixel': dict(hair='hair_bun', hairColour='#b8442a', skin='#ffe0c8', hat='har_pixel_a', face=None, back=None, neck=None, top='har_pixel_b', shoes='har_all_g', bottoms='har_all_w'),
    'har_hub': dict(hair='hair_spiky', hairColour='#3d8ef0', skin='#a46c44', hat='har_hub_a', face=None, back='har_hub_b', neck=None, top='top_hoodie', shoes='har_all_g', bottoms='har_all_w'),
}

def full_look(data, look, faction):
    O = data['outfits']; d = dict(O['defaultLook']); d.update(look); return d

def scene_for_look(data, look, faction='#3d8ef0'):
    O = data['outfits']; L = full_look(data, look, faction)
    cols = look_colours(data, L, faction)
    fbp, fb0 = fallbacks(data, faction)
    pal = Palette(cols)
    hat = L.get('hat'); hat_mode = O['parts'][O_items(data)[hat]['part']].get('hair', 'cap') if hat else 'keep'
    pieces = [('p_body', build_piece('body', 'body', pal, fb0))]
    for sl in O['slots']:
        iid = L.get(sl['id'])
        if not iid: continue
        pid = O_items(data)[iid]['part']; part = O['parts'][pid]
        if sl['id'] == 'hair':
            if hat_mode == 'hide': continue
            pieces.append(('p_' + pid, build_piece(pid, 'hair', pal, fbp.get(pid, fb0), capped=hat_mode == 'cap')))
        else:
            pieces.append(('p_' + pid, build_piece(pid, part['slot'], pal, fbp.get(pid, fb0))))
    return pal, pieces

_ITEMS = None
def O_items(data):
    global _ITEMS
    if _ITEMS is None: _ITEMS = {i['id']: i for i in data['outfits']['items']}
    return _ITEMS

CHECK_VIEWS = ((-.6, None, 0), (1.57, None, 0), (3.14, None, 0), (0.0, 'Walk', 6), (1.57, 'Walk', 6), (1.57, 'Walk', 18))   # --views check

def render_look(data, name, look, out_dir, views=((-.6, None, 0), (2.6, None, 0), (0.0, 'Walk', 6)), faction='#3d8ef0', res=420):
    pal, pieces = scene_for_look(data, look, faction)
    mm.reset_scene()
    ao = make_rig(); objs = []
    for nm, P in pieces: objs += make_piece_objects(ao, nm, P.m, pal)
    key_anims(ao, anim_trainer())
    co = setup_preview(objs, 'player', None)
    sc = bpy.context.scene; sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.15)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.name.startswith('Circle'): o.scale = (.85, .85, .85)
    tiles = []
    for i, (yaw, action, fr) in enumerate(views):
        if action: ao.animation_data.action = bpy.data.actions[action]; sc.frame_set(fr)
        else:
            ao.animation_data.action = None
            for pb in ao.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
            sc.frame_set(1)
        d = 6.4; tgt = V((0, 0, 1.45))
        pos = V((-math.sin(yaw) * d, -math.cos(yaw) * d, 1.45 + d * .3))
        co.location = pos; co.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(out_dir, '%s_%d.png' % (name, i)); sc.render.filepath = p; bpy.ops.render.render(write_still=True); tiles.append(p)
    stitch(tiles, os.path.join(out_dir, name + '.png'))
    return tris(pieces)

def stitch(tiles, out_png):
    imgs = [bpy.data.images.load(p) for p in tiles]
    w, h = imgs[0].size; W = w * len(imgs)
    out = bpy.data.images.new('sheet', W, h, alpha=True)
    px = [0.0] * (W * h * 4)
    for k, im in enumerate(imgs):
        src = list(im.pixels)
        for y in range(h): px[(y * W + k * w) * 4:(y * W + k * w + w) * 4] = src[y * w * 4:(y + 1) * w * 4]
    out.pixels = px; out.filepath_raw = out_png; out.file_format = 'PNG'; out.save()
    for p in tiles:
        try: os.remove(p)
        except OSError: pass

def keep_bones(m, bones):
    """drop every face of a Model that isn't bound to one of `bones`"""
    for kind in m.acc:
        vs, fs, sl, bn, sm = m.acc[kind]
        keep = [i for i, f in enumerate(fs) if all(all(nm in bones for nm, _ in bone_weights(bn[k])) for k in f)]
        m.acc[kind] = (vs, [fs[i] for i in keep], sl, bn, [sm[i] for i in keep])

def render_icon(data, item, out_png, res=128):
    """small transparent thumbnail of one item (head-worn items on a bald head)"""
    O = data['outfits']; pid = item['part']; part = O['parts'][pid]; slot = item['slot']
    look = dict(O['defaultLook']); look[slot] = item['id']
    cols = look_colours(data, look)
    if slot == 'hair': cols['hair'] = '#8a5a32'
    fbp, fb0 = fallbacks(data)
    pal = Palette(cols)
    pieces = []
    head_slot = slot in ('hair', 'hat', 'face')
    if head_slot:   # just the head, so the item reads at icon size
        body = build_piece('body', 'body', pal, fb0); keep_bones(body.m, ('head', 'eye.L', 'eye.R'))
        pieces.append(('p_body', body))
    pieces.append(('p_' + pid, build_piece(pid, slot, pal, fbp.get(pid, fb0))))
    mm.reset_scene()
    ao = make_rig(); objs = []
    for nm, P in pieces: objs += make_piece_objects(ao, nm, P.m, pal)
    co = setup_preview(objs, 'icon', None)
    sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = res; sc.render.film_transparent = True
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name.startswith('Circle'): bpy.data.objects.remove(o)
    # frame the part (and the head for head-worn things)
    vs = [v for _, P in pieces[-1:] for v in P.m.acc['solid'][0] + P.m.acc['glow'][0]]
    if head_slot: vs += [HC + V((0, -.62, 0)), HC + V((0, .62, 0)), HC + V((.66, 0, 0)), HC - V((.66, 0, 0))]
    lo = V((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))); hi = V((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    c3 = (lo + hi) / 2; size = max(hi.x - lo.x, hi.y - lo.y, (hi.z - lo.z) * .8)
    yaw = 2.6 if slot == 'back' else -.45
    cb = C_MAT @ c3; d = size * 1.75 + .25
    lift = .85 if slot == 'neck' else .25
    pos = cb + V((-math.sin(yaw) * d, -math.cos(yaw) * d, d * lift))
    co.location = pos; co.rotation_euler = (cb - pos).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = out_png; bpy.ops.render.render(write_still=True)

# ======================================================================
# manifest + main
# ======================================================================
def versioned(path):
    """the file's address with a code that changes with the file, so phones never keep an old one"""
    return os.path.relpath(path, ROOT).replace(os.sep, '/') + '?v=' + hashlib.md5(open(path, 'rb').read()).hexdigest()[:6]

def write_manifest(entries):
    lines = ['/* GENERATED by tools/blender/make_outfits.py — do not edit by hand.',
             '   outfit part id -> .glb file (base parts live inside models/player.glb).',
             '   reach: how far a hat sticks out behind the head, [height, how far back, half width]. */',
             'export const OUTFIT_MANIFEST = {']
    for k in sorted(entries):
        e = entries[k]
        lines.append('  %s: { file: %s, tris: %d, kb: %d%s },' % (json.dumps(k), json.dumps(e['file']), e['tris'], e['kb'], ', reach: ' + json.dumps(e['reach'], separators=(',', ':')) if e.get('reach') else ''))
    lines.append('};')
    lines.append('export const OUTFIT_ICONS = %s;' % json.dumps(sorted(i[:-4] for i in os.listdir(ICON_DIR) if i.endswith('.png')) if os.path.isdir(ICON_DIR) else []))
    with open(MANIFEST, 'w') as f: f.write('\n'.join(lines) + '\n')

def read_manifest():
    import re
    out = {}
    if os.path.exists(MANIFEST):
        for line in open(MANIFEST):
            m = re.match(r'\s*("[^"]+"): (\{.*\}),\s*$', line)
            if m: out[json.loads(m.group(1))] = json.loads(re.sub(r'(\w+):', r'"\1":', m.group(2)))
    return out

def update_player_manifest(info):
    """keep js/model-manifest.js's player entry in step"""
    p = mm.MANIFEST
    src = open(p).read().splitlines()
    for i, line in enumerate(src):
        if line.strip().startswith('"player":'):
            src[i] = '  "player": { file: %s, anims: %s, tris: %d, kb: %d },' % (json.dumps(info['file']), json.dumps(info['anims']), info['tris'], info['kb'])
    open(p, 'w').write('\n'.join(src) + '\n')

def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='', help='comma separated part ids (or player)')
    ap.add_argument('--icons', action='store_true', help='render item icons (models/outfit/icons)')
    ap.add_argument('--icons-only', action='store_true')
    ap.add_argument('--previews', default='', help='folder for whole-look preview PNGs')
    ap.add_argument('--looks', default='', help='comma separated sample looks for --previews (default: all)')
    ap.add_argument('--no-models', action='store_true', help='only previews / icons')
    ap.add_argument('--views', default='', help='"check": six views per look for --previews (front, side, back, walking front and side, mid-stride side)')
    a = ap.parse_args(argv)
    data = load_data(); O = data['outfits']
    only = set(x for x in a.only.split(',') if x)
    t0 = time.time()
    if not a.no_models and not a.icons_only:
        entries = {k: v for k, v in read_manifest().items() if k in O['parts'] and not O['parts'][k].get('base')}
        if not only or 'player' in only or any(O['parts'].get(k, {}).get('base') for k in only):
            info = write_base(data); update_player_manifest(info)
            print('[outfits] player.glb      %5d tris %4d KB' % (info['tris'], info['kb']), flush=True)
        for pid, part in O['parts'].items():
            if part.get('base') or (only and pid not in only): continue
            t = time.time(); info = write_piece(data, pid); entries[pid] = info
            print('[outfits] %-18s %5d tris %4d KB (%.1fs)' % (pid, info['tris'], info['kb'], time.time() - t), flush=True)
        write_manifest(entries)
    if a.icons or a.icons_only:
        os.makedirs(ICON_DIR, exist_ok=True)
        for it in O['items']:
            if only and it['id'] not in only and it['part'] not in only: continue
            render_icon(data, it, os.path.join(ICON_DIR, it['id'] + '.png'))
        write_manifest(read_manifest())
        print('[outfits] icons done (%.0fs)' % (time.time() - t0))
    if a.previews:
        os.makedirs(a.previews, exist_ok=True)
        names = [x for x in a.looks.split(',') if x] or list(SAMPLE_LOOKS)
        for n in names:
            t = time.time(); tr = render_look(data, n, SAMPLE_LOOKS[n], a.previews, **({'views': CHECK_VIEWS} if a.views == 'check' else {}))
            print('[outfits] preview %-8s %5d tris (%.1fs)' % (n, tr, time.time() - t), flush=True)
    print('[outfits] done in %.0fs' % (time.time() - t0))

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    main(argv)
