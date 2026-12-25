"""
UNIS — small building blocks and things a Uni can hold.
Used in `parts` of js/uni-shapes.js as  hold:sword*1.2@#ffd84a  (kind, size, colour).
To add a held thing: add another `elif kind == '...'` in p_hold.
"""
import math
import numpy as np
from sculpt import *
import parts as K
from parts import SIDES, INK, D, leaf, flame, decal, on_skin, wrap, ellipse_r, poly_r, gem_mesh, wing_bones

GOLD, STEEL, DARK = '#ffc93a', '#a9b4c4', '#2a2433'


def ball(u, p, r, slot, bone, R=None, n=3, **o): u.m.mesh(grid_sphere(n), slot, bone, vec(p), R, r, **o)
def rod(u, a, b, r, slot, bone, n=7, r2=None, **o): u.m.mesh(tube([a, lerp(vec(a), vec(b), .5), b], [r, (r + (r2 or r)) / 2, r2 or r], n, 3), slot, bone, **o)
def hoop(u, c_, R_, r, slot, bone, M=None, n=24, seg=6, **o): u.m.mesh(tube([(math.sin(t) * R_, 0, math.cos(t) * R_) for t in np.linspace(0, tau, 13)[:-1]], r, seg, n, closed=True), slot, bone, vec(c_), M, **o)
def brick(u, p, h, slot, bone, R=None, p_=8., n=3, **o): u.m.mesh(grid_sphere(n, p_), slot, bone, vec(p), R, h, **o)


def cubev(u, p, s, slot, bone, R=None, **o):
    V = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
    F = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
    u.m.mesh(outward(V, np.array(F)), slot, bone, vec(p), R, s, flat=True, **o)


def body_hit(u, d, c_=None, only=('body',)):
    c_ = (vec(u.bodyline[0]) + vec(u.bodyline[1])) / 2 if c_ is None else vec(c_)
    d = norm(d)
    return u.m.hit(c_ + d * 2.2, -d, list(only))


def bone_at(u, p):
    """the bone that moves the skin nearest p"""
    best, bn = 9, 'body'
    for g in u.m.clays:
        for s in g.shapes:
            if s.cut or not isinstance(s.bone, str): continue
            d = float(s.f(vec(p)[None])[0])
            if d < best: best, bn = d, s.bone
    return bn


def back_at(u, i): return u.back[max(0, min(len(u.back) - 1, i))]
def orbit_bone(u): return u.m.bone('orbit', (0, .3, 0), 'root')
def H(u, x, y, z): return u.head_c + u.head_R @ (A(x, y, z) * u.hr)


def scatter(u, n, seed=0, ymin=-.1, only=('body',), away=1.15, spread=1.4):
    """n spots spread over the body, away from the face: [(point, normal, bone)]"""
    rng = np.random.RandomState(seed * 31 + len(u.sp['name']) * 7)
    out = []
    for i in range(90):
        d = rng.normal(size=3); d[1] = abs(d[1]) + ymin; d = norm(d)
        q, nn = body_hit(u, d)
        if d[2] > .35 and u.rec['plan'] in ('tree', 'block', 'blob'): continue   # keep the face clear
        if q is None or np.linalg.norm((q - u.head_c) / u.hr) < away: continue
        f = q - u.head_c
        if f @ norm(u.head_f) > .3 * np.linalg.norm(f) and np.linalg.norm(f / u.hr) < 2.6: continue   # nor on a snout or in front of the eyes
        if all(np.linalg.norm(q - p[0]) > .16 * spread for p in out): out.append((q, nn, bone_at(u, q)))
        if len(out) >= n: break
    return out


def floaters(u, n, r0=1.25, y0=.4, y1=1.9):
    return [A(math.sin(t) * u.girth * r0 * (1 + .15 * (i % 2)) + math.copysign(.25, math.sin(t)), lerp(y0, y1, ((i * 5) % n) / max(1, n - 1)), math.cos(t) * u.girth * r0 - .1) for i, t in enumerate(np.linspace(.6, tau + .6, n + 1)[:-1])]


# ---------------------------------------------------------------- little objects
def round_shield(u, o, r, bone, metal, col, M):
    c = u.c
    u.m.mesh(lathe([(0, .07), (r * .5, .055), (r * .95, .01), (r, -.02), (0, -.03)], 22), lambda V: np.where((np.floor((np.arctan2(V[:, 0], V[:, 2]) / tau) * 4 + 8.125) % 2 == 0) & (np.hypot(V[:, 0], V[:, 2]) > .01), c(col, 0, 'wood', '#c83a3a'), c('#f2ead8', 0, 'wood')), bone, o, M)
    hoop(u, o, r, .028 * r / .24, c(metal, 0, 'metal'), bone, M)
    ball(u, o + M @ A(0, .06, 0), A(.28, .2, .28) * r, c(metal, 0, 'metal'), bone, M)


def ankh(u, o, h, bone, col, R=np.eye(3)):
    g_ = u.c(col, 0, 'metal'); P = lambda x, y: vec(o) + R @ (A(x, y, 0) * h)
    rod(u, P(0, -.5), P(0, .1), .06 * h, g_, bone); rod(u, P(-.28, .08), P(.28, .08), .06 * h, g_, bone)
    u.m.mesh(tube([(0, .08, 0), (-.18, .32, 0), (0, .52, 0), (.18, .32, 0)], .06, 6, 16, closed=True), g_, bone, vec(o), R, h)


def quill(u, p, d, L, bone):
    c = u.c; R = frame(d, FWD)
    u.m.mesh(pillow(leaf2(.13, .8, 7, .7), .012, .08, bend=lambda x, y: .25 * y * y), lambda V: np.where(V[:, 1] > .62, c('accent', 0, 'feather'), c('#fffaf0', 0, 'feather')), bone, vec(p) + norm(d) * L * .2, R, L)
    u.m.mesh(tube([(0, 0, 0), (0, .5, .0), (0, .95, .2)], [.02, .01], 5, 6), c('#e8dcc0', 0, 'bone'), bone, vec(p), R, L)


def book(u, p, k, bone, R=np.eye(3)):
    c = u.c; M = R @ rx(.5)
    for e in (1, -1): u.m.mesh(sheet([[A(e * x, .02 + .06 * math.sin(pi * min(1, x / .2)) * (x > 0), z) for x in (0, .05, .1, .15, .2)] for z in (-.13, 0, .13)], .035), c('#fff8e8'), bone, vec(p), M, k)
    brick(u, vec(p) + M @ A(0, -.01, 0) * k, A(.22, .014, .15) * k, c('accent', 0, 'cloth'), bone, M)


def bell(u, p, r, bone, R=np.eye(3)):
    u.m.mesh(lathe([(0, 0), (r * .35, -.05 * r), (r * .55, -.4 * r), (r * .7, -1.0 * r), (r, -1.35 * r), (r * .9, -1.4 * r), (0, -1.2 * r)], 16), u.c(GOLD, 0, 'metal'), bone, vec(p), R)
    ball(u, vec(p) + R @ A(0, -1.4 * r, 0), .2 * r, u.c('#8a5a1a', 0, 'metal'), bone, n=2)


def star(u, p, r, slot, bone, R=np.eye(3), glow=False, n=5): u.m.mesh(pillow(star2(n, r, .45), r * .3, r * .32), slot, bone, vec(p), R, glow=glow)


def crescent(u, p, r, slot, bone, R=np.eye(3), rot=0., glow=True):
    oc = [(math.cos(t), math.sin(t)) for t in np.linspace(math.radians(40), math.radians(320), 18)]
    a1 = math.atan2(.643, .766 - .42)
    ic = [(.42 + math.cos(t) * .73, math.sin(t) * .73) for t in np.linspace(tau - a1, a1, 13)[1:-1]]
    u.m.mesh(pillow([(x * r, y * r) for x, y in oc + ic], .22 * r, .17 * r), slot, bone, vec(p), R @ rz(rot), glow=glow)


def mushroom(u, p, d, h, bone, col, spots=True):
    c = u.c; R = frame(d); r = h * .55
    u.m.mesh(tube([(0, -.05, 0), (0, h * .3, 0), (0, h * .6, 0)], [h * .16, h * .12], 7, 4), c('#fff4dc'), bone, vec(p), R)
    u.m.mesh(lathe([(0, h), (r * .6, h * .9), (r, h * .58), (r * .9, h * .5), (0, h * .56)], 14), c(col, 0, 'gloss'), bone, vec(p), R)
    if spots:
        for t in (0, 2.1, 4.2): ball(u, vec(p) + R @ A(math.cos(t) * r * .66, h * .82, math.sin(t) * r * .66), A(.16, .06, .16) * r, c('#fff4dc'), bone, R @ frame(A(math.cos(t) * .7, 1, math.sin(t) * .7)), n=2)


def boat(u, p, k, bone):
    c = u.c; p = vec(p)
    u.m.mesh(lathe([(0, -.12), (.12, -.1), (.2, .03), (.17, .03), (0, -.02)], 12), c('#8a5a36', 0, 'wood'), bone, p, None, (k * 1.5, k, k * .8))
    rod(u, p, p + A(0, .34 * k, 0), .014 * k, c('#6a4426', 0, 'wood'), bone)
    u.m.mesh(pillow([(0, .08), (.02, .3), (.2, .1)], .015, .06), c('#fff4e0', 0, 'cloth'), bone, p, None, k)


def cloud_puff(u, name, pts, slot, bone, tris=900, res=.05):
    g = u.m.clay(name, res, tris)
    for p, r in pts: g.ball(p, r, bone, slot, .04)
    return g


def gearw(u, p, r, slot, bone, R, th=.03):
    P = [(math.cos(t) * r * k, math.sin(t) * r * k) for i in range(8) for t, k in ((tau * i / 8, 1.), (tau * (i + .3) / 8, 1.), (tau * (i + .4) / 8, .76), (tau * (i + .9) / 8, .76))]
    u.m.mesh(pillow(P, th, r * .35, soft=.01), slot, bone, p, R @ rx(-pi / 2))
    ball(u, p, r * .3, u.c('#5a6470', 0, 'metal'), bone, n=2)


# ---------------------------------------------------------------- held things
LEFT = ('candle', 'lantern', 'bell', 'flask', 'rose', 'goblet', 'coinhand', 'flamehand')
FREE = ('coinbeak', 'quillfloat', 'ankhtalon', 'shieldspear')   # carried without hands


def p_hold(u, kind, s, col, col2, side=None):
    if kind == 'none': return
    c = u.c; S = side or ('L' if kind in LEFT else 'R'); k = u.k * s * (1 + .45 * u.a)
    if kind in FREE or not hasattr(u, 'hand' + S):
        if kind == 'coinbeak':
            p_, n_ = u.head_hit(0, -4); ball(u, p_ + u.head_f * .3 * u.hr[0] / .3, (.1 * k, .1 * k, .025 * k), c(GOLD, 0, 'metal'), u.head_bone); return
        if kind == 'shieldspear':
            round_shield(u, u.chest + A(-u.girth * 1.05, -.05, .22), .3 * k, 'chest', col or GOLD, 'accent', frame(A(-.35, 0, 1), UP))
            q = u.chest + A(u.girth * 1.1, -.1, .15); rod(u, q - A(0, .5 * k, 0), q + A(0, .75 * k, 0), .022 * k, c('#8a5a3a', 0, 'wood'), 'chest')
            u.m.mesh(gem_mesh(.06, .16), c(STEEL, 0, 'metal'), 'chest', q + A(0, .85 * k, 0), None, k, flat=True); return
        if kind == 'book': book(u, u.chest + A(0, -.12, u.girth * 1.12), k * .9, 'chest', rx(-.5)); return
        if kind == 'quillfloat': quill(u, u.chest + A(.5, .15, .25), norm(A(.3, 1, 0)), .5 * k, 'chest'); return
        if kind == 'ankhtalon': ankh(u, u.chest + A(-u.girth * 1.3, 0, .2), .28 * k, 'chest', GOLD); return
        h, d, b, r = u.chest + A(-.34, .02, u.girth * 1.0), A(0, 0, 1), 'chest', .1
    else: h, d, b, r = getattr(u, 'hand' + S)
    sg = 1 if S == 'L' else -1; h = vec(h)
    wood = lambda sh=0: c(col if kind == 'cane' and col else '#8a5a36', sh, 'wood')
    me = lambda sh=0: c(STEEL, sh, 'metal')
    go = lambda sh=0: c(col or GOLD, sh, 'metal')
    up = norm(A(sg * (.62 if kind.startswith('pixelsword') and (u.rec.get('body') or {}).get('headShape') == 'box' else .16), 1, .1)); R = frame(up, A(-sg * .2, 0, 1)); P = lambda x, y, z=0: h + R @ (A(x, y, z) * k)
    pole = lambda a, b_, r_=.026, slot=None: rod(u, P(0, a), P(0, b_), r_ * k, slot if slot is not None else wood(), b)
    low = -(h[1] - .03) / k   # how far down the ground is
    if kind == 'cane':
        pole(max(low, -.6), .05); u.m.mesh(gem_mesh(.05, .07), c('accent', 0, 'gloss'), b, P(0, .12), R, k, flat=True)
    elif kind == 'crook':
        pole(max(low, -.55), .35, .028, go()); u.m.mesh(tube([(0, .33, 0), (0, .5, 0), (.1, .62, 0), (.22, .52, 0), (.18, .4, 0)], .028, 7, 14), go(), b, h, R, k)
        for y in (-.3, -.1, .1, .25): hoop(u, P(0, y), .035 * k, .012 * k, c('#2b5ad9', 0, 'gloss'), b, R, 10, 4)
    elif kind in ('envelope', 'loveletter', 'bow', 'torch', 'bucket', 'pestle', 'sparkler'): import seasonal; seasonal.HOLDS[kind](u, P, R, k, b, col, col2)   # holiday things (seasonal.py)
    elif kind == 'candycane': import seasonal; seasonal.twist_tube(u, [P(0, -.45), P(0, 0), P(0, .45), P(.06, .62), P(.2, .68), P(.29, .55)], .05 * k, '#ffffff', '#e0242e', b, 7)
    elif kind == 'staffankh': pole(max(low, -.6), .4, .024, go()); ankh(u, P(0, .52), .26 * k, b, col or GOLD, R)
    elif kind == 'staffcrystal':
        pole(max(low, -.6), .42)
        for e in (1, -1): u.m.mesh(tube([(0, .4, 0), (e * .1, .5, 0), (e * .04, .62, 0)], [.03, .012], 6, 6), wood(), b, h, R, k)
        u.m.mesh(gem_mesh(.085, .14), c(col or '#7fe8ff', .1), b, P(0, .56), R, k, glow=True, flat=True)
    elif kind == 'staffmushroom': pole(max(low, -.5), .3); mushroom(u, P(0, .28), up, .3 * k, b, 'accent')
    elif kind == 'staffmoon': pole(max(low, -.6), .4, .022, c('#e8e4ff', 0, 'metal')); crescent(u, P(0, .58), .17 * k, c('#ffe9a0', 0), b, R)
    elif kind == 'scythe':
        pole(max(low, -.62), .62, .028, c('#4a3a44', 0, 'wood')); u.m.mesh(pillow([(0, .0), (-.18, .1), (-.42, .08), (-.62, -.12), (-.42, -.03), (-.2, -.02), (0, -.12)], .025, .07), me(), b, P(0, .6), R @ np.diag([-sg, 1, 1.]), k)
    elif kind == 'sword':
        u.m.mesh(pillow([(-.05, 0), (-.055, .48), (0, .62), (.055, .48), (.05, 0)], .022, .08), me(.15), b, P(0, .1), R, k); brick(u, P(0, .09), (.13 * k, .025 * k, .035 * k), go(), b, R)
        rod(u, P(0, -.08), P(0, .08), .025 * k, wood(-.2), b); ball(u, P(0, -.1), .035 * k, go(), b, n=2)
    elif kind in ('pixelsword', 'pixelswordbig'):
        f = 1.5 if 'big' in kind else 1; q = .075 * k * f
        for i in range(4): cubev(u, P(0, .12 + i * .15 * f), (q, q, q * .4), c('#d8f0ff' if i % 2 else '#ffffff', 0, 'metal'), b, R)
        for x in (-.12, 0, .12): cubev(u, P(x, .02), (q * .9, q * .5, q * .6), c('#ffd84a', 0, 'metal'), b, R)
        cubev(u, P(0, -.08), (q * .4, q * 1.0, q * .4), wood(), b, R)
    elif kind in ('hammer', 'hammerfire', 'hammerbell'):
        big = 1 if kind == 'hammer' else 1.35; pole(-.18, .36, .03); brick(u, P(0, .42), A(.2, .12, .12) * k * big, c('#7a8698', 0, 'metal'), b, R, 6.)
        for e in (1, -1): brick(u, P(e * .17 * big, .42), A(.035, .135, .135) * k * big, go(), b, R, 6.)
        if kind == 'hammerfire':
            for e in (-1, 1): flame(u, b, P(e * .1, .52), up, .34 * k, .09 * k)
    elif kind in ('axe', 'axebig'):
        pole(-.2, .42, .028); q = 1 if kind == 'axe' else 1.45
        for e in ((1, -1) if q > 1 else (-sg,)): u.m.mesh(pillow([(0, .07), (.16, .17), (.24, .1), (.26, 0), (.24, -.1), (.16, -.17), (0, -.07)], .028, .06), me(.1), b, P(0, .32), R @ np.diag([e, 1, 1.]), k * q)
    elif kind == 'bone':
        bn = c('#f6f0e0', 0, 'bone'); pole(-.18, .3, .04, bn)
        for e in (1, -1):
            for y in (-.2, .32): ball(u, P(e * .05, y), .062 * k, bn, b, n=2)
    elif kind in ('club', 'clubspiked'):
        u.m.mesh(tube([(0, -.16, 0), (0, .1, 0), (0, .45, 0)], [.04, .06, .11], 8, 8), wood(-.1), b, h, R, k)
        if kind == 'clubspiked':
            for t in np.linspace(0, tau, 6)[:-1]:
                for y in (.28, .42): u.m.mesh(spike(.1, .03, 6, 2), me(), b, P(math.cos(t) * .09, y, math.sin(t) * .09), R @ frame(A(math.cos(t), .1, math.sin(t))), k)
    elif kind in ('trident', 'tridentbig', 'bident'):
        q = 1.35 if 'big' in kind else 1; mt = go() if kind != 'bident' else c('#3a3444', 0, 'metal'); xs = (-.12, 0, .12) if kind != 'bident' else (-.1, .1)
        pole(max(low, -.6), .4 * q, .026, mt); u.m.mesh(tube([(-.12 * q, .5 * q, 0), (-.08 * q, .4 * q, 0), (.08 * q, .4 * q, 0), (.12 * q, .5 * q, 0)], .024, 6, 10), mt, b, h, R, k)
        for x in xs: rod(u, P(x * q, (.4 if x == 0 else .46) * q), P(x * q, .68 * q), .022 * k, mt, b); u.m.mesh(spike(.12, .045, 6, 2), mt, b, P(x * q, .66 * q), R, k)
    elif kind == 'spear':
        pole(max(low, -.6), .6, .022); u.m.mesh(gem_mesh(.06, .17), me(.1), b, P(0, .72), R, k, flat=True)
        u.m.mesh(pillow([(0, .05), (.26, .02), (.22, -.06), (.28, -.13), (0, -.12)], .015, .07), c('extra', 0, 'cloth', '#c83a3a'), b, P(0, .5), R @ np.diag([-sg, 1, 1.]), k)
    elif kind == 'caduceus':
        pole(-.4, .36, .02, go()); ball(u, P(0, .4), .045 * k, go(), b, n=2)
        for e in (0, pi): u.m.mesh(tube([(math.sin(t * 9 + e) * .07 * (1 - t * .3), -.2 + t * .5, math.cos(t * 9 + e) * .05) for t in np.linspace(0, 1, 14)], .016, 5, 24), c('#5ab06a' if e else '#e8d8a0', 0, 'scales'), b, h, R, k)
        for e in (1, -1): u.m.mesh(pillow(leaf2(.05, .22, 5, .5), .012, .07), c('#ffffff', 0, 'feather'), b, P(e * .02, .34), R @ frame(A(e, .45, 0), FWD), k)
    elif kind == 'wand': pole(-.05, .28, .016); star(u, P(0, .34), .075 * k, c('#ffe14a'), b, R, True)
    elif kind == 'wandflower':
        pole(-.05, .28, .016)
        for t in np.linspace(0, tau, 6)[:-1]: leaf(u, b, P(0, .28), norm(R @ A(math.cos(t), .4, math.sin(t))), .11 * k, .04 * k, c('#ff9ac8', 0, 'leaf'), up)
    elif kind in ('quill', 'quillspear'): quill(u, P(0, -.12), up, (.55 if kind == 'quill' else 1.0) * k, b)
    elif kind == 'shovel': pole(max(low, -.45), .32, .024); u.m.mesh(pillow([(-.09, 0), (-.1, -.14), (0, -.25), (.1, -.14), (.09, 0)], .02, .06), me(), b, P(0, max(low + .28, -.42)), R, k)
    elif kind == 'candle':
        rod(u, P(0, -.02), P(0, .17), .05 * k, c('#fff6e0'), b); flame(u, b, P(0, .18), up, .16 * k, .045 * k); hoop(u, P(0, -.01), .07 * k, .02 * k, go(), b, R)
    elif kind == 'lantern':
        q = P(.02 * sg, -.2, .06); dk = c(DARK, 0, 'metal')
        if q[1] < .17 * k: q = h + A(.16 * sg * k, max(.17 * k - h[1], -.1 * k), .1 * k)   # a low hand holds it out to the side, never under the feet
        u.m.mesh(tube([h, (h + q) / 2 + A(0, .06, 0), q + A(0, .1 * k, 0)], .012 * k, 5, 5), dk, b); rod(u, q - A(0, .1, 0) * k, q + A(0, .08, 0) * k, .075 * k, c(col or '#ffd84a', .2), b, 8, glow=True)
        for y in (-.12, .1): ball(u, q + A(0, y * k, 0), A(.105, .025, .105) * k, dk, b)
        for t in np.linspace(.4, tau + .4, 5)[:-1]: rod(u, q + A(math.cos(t) * .085, -.12, math.sin(t) * .085) * k, q + A(math.cos(t) * .085, .1, math.sin(t) * .085) * k, .012 * k, dk, b, 4)
    elif kind == 'goblet':
        u.m.mesh(lathe([(0, -.12), (.07, -.12), (.02, -.08), (.02, 0), (.08, .04), (.095, .14), (.08, .14), (.06, .08), (0, .08)], 14), go(), b, h, R, k); ball(u, P(0, .1), A(.075, .015, .075) * k, c('#c81a34', 0, 'gloss'), b)
    elif kind == 'flask':
        u.m.mesh(lathe([(0, -.1), (.11, -.09), (.12, -.04), (.04, .1), (.04, .2), (.055, .2), (.055, .22), (0, .22)], 14), lambda V: np.where(V[:, 1] < .02, c(col or '#7aff6a', 0, 'gloss'), c('#dff4ff', 0, 'gloss')), b, P(0, .02), R, k)
        for i, e in enumerate((1, -1, .5)): ball(u, P(e * .04, .28 + .07 * i), .028 * k, c(col or '#7aff6a', .2), b, n=1, glow=True)
    elif kind == 'bell': pole(-.02, .1, .025); bell(u, P(0, -.02), .13 * k, b, R)
    elif kind == 'book': book(u, h + A(0, .02, .05), k, b, R)
    elif kind == 'wrench':
        pole(-.15, .22, .03, me())
        for e in (1, -1): u.m.mesh(tube([(0, .22, 0), (e * .09, .28, 0), (e * .06, .4, 0)], [.04, .035, .025], 6, 6), me(), b, h, R, k)
    elif kind == 'rose':
        rod(u, h, P(0, .26), .012 * k, c('#3f8a3a'), b)
        for i, t in enumerate((0, 2, 4)): ball(u, P(math.cos(t) * .035, .29 + .01 * i, math.sin(t) * .035), .04 * k, c('#d81a3a', -.08 * i, 'leaf'), b, n=2)
        leaf(u, b, P(0, .14), norm(R @ A(1, .4, 0)), .11 * k, .035 * k, c('#3f8a3a', 0, 'leaf'))
    elif kind == 'fish': ball(u, P(0, 0), A(.18, .075, .05) * k, c('#8ab8d8', 0, 'scales'), b, R); u.m.mesh(pillow([(0, 0), (.1, .08), (.08, 0), (.1, -.08)], .015, .05), c('#5a8ab8'), b, P(.16, 0), R, k)
    elif kind == 'coinhand': q = h + A(0, .1 * k, .02); ball(u, q, (.09 * k, .09 * k, .02 * k), go(), b); hoop(u, q, .085 * k, .016 * k, go(-.15), b, rx(pi / 2))
    elif kind == 'harp':
        for e in (1, -1): u.m.mesh(tube([(0, -.15, 0), (e * .18, .05, 0), (e * .16, .32, 0)], .025, 6, 9), go(), b, h, R, k)
        rod(u, P(-.17, .28), P(.17, .28), .022 * k, go(), b)
        for x in (-.1, -.05, 0, .05, .1): rod(u, P(x, -.1 + abs(x) * .8), P(x, .27), .005 * k, c('#ffffff'), b, 3)
    elif kind == 'boomerang': u.m.mesh(pillow([(-.28, .16), (-.2, .22), (0, .1), (.2, .22), (.28, .16), (.05, -.05), (-.05, -.05)], .03, .07), lambda V: np.where(np.abs(V[:, 0]) > .17, c('#e8402a', 0, 'gloss'), go()), b, P(0, .1), R, k)
    elif kind == 'scales':
        pole(-.1, .32, .02, go()); rod(u, P(-.2, .3), P(.2, .3), .016 * k, go(), b)
        for e in (1, -1): rod(u, P(e * .2, .3), P(e * .2, .14), .005 * k, go(), b, 4); ball(u, P(e * .2, .12), A(.08, .025, .08) * k, go(), b)
    elif kind in ('bolt', 'boltbig'): u.m.mesh(pillow([(-.09, -.42), (.02, -.05), (-.1, -.05), (.0, .42), (.14, .06), (.02, .06), (.12, -.2)], .04, .07), c(col or '#ffe14a', 0), b, P(0, .05), R, k * (1 if kind == 'bolt' else 1.6), glow=True)
    elif kind in ('fan', 'fanbig'):
        q = 1 if kind == 'fan' else 1.5
        for i, t in enumerate(np.linspace(-1.1, 1.1, 7)): u.m.mesh(pillow(leaf2(.07, .4, 5, .6), .014, .1), c('#4aa84a', -.1 * (i % 2), 'leaf'), b, h, R @ frame(A(math.sin(t), math.cos(t), 0), FWD), k * q)
    elif kind == 'flamehand': flame(u, b, h + UP * .03, UP, .4 * k, .12 * k, ('#2a5aff', '#5ab0ff', '#d8f4ff'))
    elif kind == 'ship': boat(u, h + A(0, .1, .05), k * .8, b)
    elif kind == 'shield': round_shield(u, h + d * .05, .24 * k, b, STEEL, col or 'accent', frame(norm(d + A(0, 0, .8)), UP))


def p_hold2(u, kind, s, col, col2):
    """something in the left hand"""
    if not hasattr(u, 'handL'): return
    h, d, b, r = u.handL; k = u.k * s * (1 + .45 * u.a); c = u.c
    M = frame(norm(d + A(.2, 0, .9)), UP)
    if kind == 'roundshield': round_shield(u, h + A(.03, .02, .08), .25 * k, b, STEEL, col or 'extra', M)
    elif kind == 'pixelshield':
        for x in (-1, 0, 1):
            for y in (-1, 0, 1, 2):
                if not (y == 2 and x): cubev(u, h + M @ (A(x * .1, .06, y * .1) * k), .052 * k, c('#ffffff' if abs(x) + abs(y) < 2 else (col or 'extra'), 0, 'metal'), b, M)
    else: p_hold(u, kind, s, col, col2, 'L')
