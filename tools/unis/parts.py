"""
UNIS — parts that fit any body: faces, ears, horns, wings, tails, hats, clothes.
Every function takes the Uni being built (u, see plans.py) and uses its sockets
(head centre and size, neck, back line, wing roots, tail base ...), so a part
works on a wolf, a ghost or a walking toaster alike.
"""
import math
import numpy as np
from sculpt import *

INK = '#1e1a24'
def D(yaw, pitch):
    """direction from the head's middle: yaw degrees to the Uni's left, pitch degrees up"""
    y, p = math.radians(yaw), math.radians(pitch); return A(math.sin(y) * math.cos(p), math.sin(p), math.cos(y) * math.cos(p))
SIDES = ((1, 'L'), (-1, 'R'))

# ====================================================================== decals
def ellipse_r(w, h, p=2.):
    return lambda a: 1 / (abs(math.cos(a) / w) ** p + abs(math.sin(a) / h) ** p) ** (1 / p)
def cut_line(y, slope=0.):
    """distance along angle a from (0, 0) to the line v = y + slope * u (only upwards if y > 0, downwards if y < 0)"""
    def f(a): den = math.sin(a) - slope * math.cos(a); t = y / den if abs(den) > 1e-6 else 99; return t if t > 0 else 99
    return f
def poly_r(P):
    P = [vec(p) for p in P]
    def f(a):
        d = A(math.cos(a), math.sin(a)); best = 99
        for i in range(len(P)):
            p, e = P[i], P[(i + 1) % len(P)] - P[i]; den = d[0] * e[1] - d[1] * e[0]
            if abs(den) < 1e-9: continue
            t = (p[0] * e[1] - p[1] * e[0]) / den; s = (p[0] * d[1] - p[1] * d[0]) / den
            if t > 0 and -1e-6 <= s <= 1 + 1e-6: best = min(best, t)
        return best if best < 98 else .01
    return f
def rmin(*fs): return lambda a: min(f(a) for f in fs)
def shifted(f, cx, cy):
    """radius function of the same outline seen from a moved centre (cx, cy)"""
    P = [(math.cos(tau * i / 48) * f(tau * i / 48) - cx, math.sin(tau * i / 48) * f(tau * i / 48) - cy) for i in range(48)]; return poly_r(P)

def decal_poly(u, p, n, P, slot, bone, up=UP, off=.012, step=.05, glow=False):
    """any flat outline (it may have notches) laid on the skin at p"""
    n = norm(n); B = norm(vec(up) - n * np.dot(up, n)); T = np.cross(B, n); V, F = pillow(P, 0, step); m_ = len(F) // 2; F = F[:m_]; use = np.unique(F); re_ = np.zeros(len(V), int); re_[use] = np.arange(len(use)); uv, F = V[use, :2], re_[F]
    Q = vec(p) + uv[:, :1] * T + uv[:, 1:] * B + n * .15; H, N, t = u.m.hits(Q, -n); bad = (t > .6) | ((H - vec(p)) @ n < -.4); H[bad] = (Q - n * .15)[bad]; V = H + n * off; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn @ n).sum() < 0: F = F[:, ::-1]
    u.m.mesh((V, F), slot, bone, glow=glow, keep=True)
def decal(u, p, n, rf, slot, bone, up=UP, c=(0, 0), off=.006, bulge=0., rings=2, segs=20, glow=False, dome=None, only=None):
    """a flat shape laid on the skin at p. rf(angle) = its radius; c = its centre on the tangent plane.
    dome = (w, h): the bulge follows that ellipse (all layers of one eye share it)"""
    n = norm(n); B = norm(vec(up) - n * np.dot(up, n)); T = np.cross(B, n); uv = [(0., 0.)]
    for i in range(1, rings + 1): uv += [(math.cos(tau * j / segs) * rf(tau * j / segs) * i / rings, math.sin(tau * j / segs) * rf(tau * j / segs) * i / rings) for j in range(segs)]
    uv = np.array(uv) + np.array(c); Q = vec(p) + uv[:, :1] * T + uv[:, 1:] * B + n * .12; P, N, t = u.m.hits(Q, -n, only)
    bad = (t > .5) | ((P - vec(p)) @ n < -.35); P[bad] = (Q - n * .12)[bad]
    k = np.zeros(len(uv)) if dome is None else np.clip(1 - (uv[:, 0] / dome[0]) ** 2 - (uv[:, 1] / dome[1]) ** 2, 0, 1)
    if dome is None: k[0:1 + segs * (rings - 1)] = 1
    V = P + n * (off + bulge * np.sqrt(k))[:, None]; F = [(0, 1 + j, 1 + (j + 1) % segs) for j in range(segs)]
    for i in range(rings - 1):
        a, b = 1 + i * segs, 1 + (i + 1) * segs
        for j in range(segs): k2 = (j + 1) % segs; F += [(a + j, b + j, b + k2), (a + j, b + k2, a + k2)]
    F = np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (fn @ n).sum() < 0: F = F[:, ::-1]
    u.m.mesh((V, F), slot, bone, glow=glow); return V
def on_skin(u, p, n, uv, off=.008, up=UP, only=None):
    """2D points (u, v) round p, laid on the skin"""
    n = norm(n); B = norm(vec(up) - n * np.dot(up, n)); T = np.cross(B, n); uv = np.array(uv, float); Q = vec(p) + uv[:, :1] * T + uv[:, 1:] * B + n * .12
    P, N, t = u.m.hits(Q, -n, only); return P + N * off

# ====================================================================== the face
def eyes(u, style='cute', w=.13, h=.17, yaw=30, pitch=6, iris=None, lid=0., tilt=0., look=(0, 0), one=False, brow=None, lash=False, rim=True, white='#ffffff', only=None):
    """style: cute | open | slit | glow | hollow | pixel | star | button | closed | bead | visor
    lid: 0 open .. 1 shut; tilt: + angry, - worried"""
    c = u.c; ink = c(INK, 0, 'gloss'); dark = c('#0e0b14', 0, 'gloss'); sk = u.lidslot
    ir = c(iris, 0, 'gloss') if iris else c('eye', 0, 'gloss'); irl = c(iris or 'eye', .38, 'gloss'); ird = c(iris or 'eye', -.35, 'gloss'); wh = c(white, 0, 'gloss')
    for s, S in (SIDES if not one else ((0, 'L'),)):
        p, n = u.head_hit(yaw * s, pitch, only)
        if hasattr(u, 'eyebL') and s and u.head_bone == 'head': q_, r_ = getattr(u, 'eyeb' + S); d_ = norm(A(s * .42, .08, 1)); p, n = vec(q_) + d_ * r_, d_; k_ = min(1, r_ * .84 / max(w, h)); w, h = w * k_, h * k_   # frogs: on the bulges
        if p is None: continue
        nm = 'eye.' + S; u.m.bone(nm, p, u.head_bone); up = u.head_up
        e = ellipse_r(w, h, 2.25 if style != 'pixel' else 7.); sl = -tilt * s * 1.; dome = (w * 1.25, h * 1.25); bl = min(w, h) * .32
        op = rmin(e, cut_line(h * (1 - 2 * lid) if lid else h * 1.3, sl)) if (lid or tilt) else e
        if tilt and not lid: op = rmin(e, cut_line(h * (.62 if u.stage == 0 else .8), sl))   # grown-ups: stern, not sleepy
        L = lambda rf, slot, cc=(0, 0), k=0, glow=False, rings=2, segs=22: decal(u, p, n, rf, slot, nm, up, cc, .006 + .0065 * k, bl, rings, segs, glow, dome, only)
        def circ(cx, cy, rw, rh, pw=2.): return rmin(ellipse_r(rw, rh, pw), shifted(op, cx, cy))
        hx = -.28 * w   # highlights sit to the same side on both eyes
        if style == 'closed':
            P = on_skin(u, p, n, [(math.cos(a) * w * 1.1, math.sin(a) * h * .55 - h * .2) for a in np.linspace(.12 * pi, .88 * pi, 8)], .01, up, only); u.m.mesh(tube(P, lambda t: .026 * (1 - .5 * abs(2 * t - 1) ** 3) * (w / .13), 6, 12), ink, nm); continue
        if style == 'button':
            decal(u, p, n, ellipse_r(w, w), c(iris or INK, 0, 'gloss'), nm, up, (0, 0), .03, .012, 2, 20, only=only); u.m.mesh(tube(on_skin(u, p, n, [(math.cos(a) * w * .92, math.sin(a) * w * .92) for a in np.linspace(0, tau, 13)[:-1]], .032, up, only), .022, 6, 24, closed=True), c(iris or INK, .16, 'gloss'), nm)
            for dx, dy in ((-.3, .3), (.3, .3), (.3, -.3), (-.3, -.3)): decal(u, p, n, ellipse_r(w * .15, w * .15), c('#fff4dc'), nm, up, (dx * w, dy * w), .046, 0, 1, 8, only=only)
            continue
        if style == 'star':
            L(poly_r(star2(5, w * 1.45, .5)), ink, k=0, segs=30); L(poly_r(star2(5, w * 1.12, .5)), ir, k=1, segs=30); L(circ(hx, h * .3, w * .2, w * .2), wh, (hx, h * .25), 3, segs=10); continue
        if style == 'glow':
            if rim: L(lambda a: op(a) * 1.2, dark, k=0)
            L(op, c(iris or 'eye', 0), k=1, glow=True); L(circ(0, -h * .05, w * .55, h * .55), c(iris or 'eye', .6), (0, -h * .05), 2, glow=True); continue
        if style == 'hollow':
            L(lambda a: e(a) * 1.05, dark, k=0); L(circ(w * look[0], h * look[1], w * .42, w * .42), c(iris or 'eye', .1), (w * look[0], h * look[1]), 1, glow=True, segs=12); L(circ(w * look[0], h * look[1], w * .2, w * .2), c('#ffffff'), (w * look[0], h * look[1]), 2, glow=True, segs=8); continue
        if style == 'pixel':
            L(op, dark, k=0, segs=24); L(circ(0, -h * .45, w * .72, h * .38, 7.), ir, (0, -h * .45), 1, segs=16); L(ellipse_r(w * .36, h * .24, 8.), wh, (hx, h * .42), 2, segs=12); continue
        if style == 'bead':
            L(op, dark, k=0); L(ellipse_r(w * .3, w * .3), wh, (hx, h * .36), 1, segs=10); L(ellipse_r(w * .13, w * .13), wh, (-hx, -h * .4), 1, segs=8); continue
        cx, cy = w * look[0] - .1 * w * s, h * look[1] - h * .03
        if style == 'cute':   # big dark shiny eyes, colour glowing at the bottom
            if rim: L(lambda a: op(a) * (1.13 + .07 * max(0, math.sin(a))), ink, k=0)
            L(op, ird, k=1); L(circ(0, -h * .34, w * .84, h * .6), ir, (0, -h * .34), 2); L(circ(0, -h * .56, w * .6, h * .34), irl, (0, -h * .56), 3, segs=14); L(circ(0, h * .06, w * .5, h * .54), dark, (0, h * .06), 4, segs=14)
        elif style == 'open':
            if rim: L(lambda a: op(a) * (1.12 + .08 * max(0, math.sin(a))), ink, k=0)
            L(op, wh, k=1); r = min(w, h) * .8; L(circ(cx, cy, r, r * 1.12), ird, (cx, cy), 2); L(circ(cx, cy - r * .12, r * .84, r * .92), ir, (cx, cy - r * .12), 3); L(circ(cx, cy, r * .45, r * .55), dark, (cx, cy), 4, segs=14)
        elif style == 'slit':
            if rim: L(lambda a: op(a) * 1.16, ink, k=0)
            L(op, ir, k=1); L(circ(0, -h * .4, w * .8, h * .5), irl, (0, -h * .4), 2); L(circ(cx, 0, w * .2, h * .82), dark, (cx, 0), 4, segs=14)
        if style in ('cute', 'open', 'slit'):
            L(circ(hx, h * .38, w * .3, w * .32), wh, (hx, h * .36), 5, segs=12); L(circ(-hx * 1.2, -h * .42, w * .14, w * .14), wh, (-hx * 1.2, -h * .42), 5, segs=8)
        if lid or (tilt and not lid):   # a skin-coloured lid resting on the eye
            y0 = h * (1 - 2 * lid) if lid else h * .62
            P = on_skin(u, p, n, [(x, max(-h, min(h * 1.1, y0 + sl * x))) for x in np.linspace(-w * 1.12, w * 1.12, 9)], .02 + bl * .8, up, only); u.m.mesh(tube(P, lambda t: .021 * (1 - .4 * abs(2 * t - 1) ** 2) * (w / .13), 6, 12), ink, nm)
        if lash:
            for k in (.5, .85, 1.2): P0 = on_skin(u, p, n, [(s * math.cos(k) * w * 1.12, math.sin(k) * h * 1.12), (s * math.cos(k) * w * 1.5, math.sin(k) * h * 1.45)], .012, up, only); u.m.mesh(tube(P0, [.017, .004], 5, 3), ink, nm)
        if brow: brows(u, p, n, s, w, h, brow, only)
def brows(u, p, n, s, w, h, kind, only=None):
    b = u.c(u.browc, 0, 'fur'); up = u.head_up
    pts = {'fierce': [(-s * w * 1.25, h * 1.05), (0, h * 1.35), (s * w * 1.35, h * 1.72)], 'soft': [(-s * w * .9, h * 1.45), (0, h * 1.68), (s * w * 1.1, h * 1.42)], 'worried': [(-s * w, h * 1.75), (0, h * 1.6), (s * w * 1.1, h * 1.3)], 'bushy': [(-s * w * 1.1, h * 1.3), (0, h * 1.6), (s * w * 1.6, h * 1.5)]}[kind]
    k = 1.9 if kind == 'bushy' else 1.
    u.m.mesh(tube(on_skin(u, p, n, pts, .014, up, only), lambda t: k * .03 * (1 - .6 * (t if s > 0 else t)) * (w / .13) ** .5, 6, 9, flat=.7), b, u.head_bone)
def cheeks(u, yaw=46, pitch=-14, r=.075, col='#ff8aa0'):
    for s, S in SIDES:
        p, n = u.head_hit(yaw * s, pitch)
        if p is not None: decal(u, p, n, ellipse_r(r * 1.25, r * .8), u.c(col), u.head_bone, u.head_up, off=.005, rings=1, segs=14)

def mouth(u, kind='smile', w=None, pitch=-22, teeth=None):
    """smile | cat | open | grin | o | jagged | frown | wide | stitched | fangs"""
    c = u.c; ink = c(INK); M = u.muz; w = w or M['w']; hitm = lambda y, p: u.muz_hit(y, p)
    fat = max(.5, min(1.15, float(np.mean(u.hr)) / .4)) * 1.25; line = lambda pts, r=.017: u.m.mesh(tube([q[0] + q[1] * .004 for q in pts if q[0] is not None], lambda t: r * fat * (1 - .45 * abs(2 * t - 1) ** 3), 5, max(8, len(pts) * 2)), ink, u.jaw_bone, glow=True)
    if kind in ('smile', 'fangs', 'frown', 'wide', 'stitched'):
        k = {'smile': 1, 'fangs': 1, 'frown': -1, 'wide': 1.4, 'stitched': .5}[kind]; ys = np.linspace(-1, 1, 9); W = w * (1.7 if kind == 'wide' else 1)
        P = [hitm(y * W, pitch + k * 7 * (y * y - .4)) for y in ys]; line(P, .02 if kind == 'wide' else .017)
        if kind == 'stitched':
            for i in range(0, 9, 2):
                q, n = P[i]; t = norm(np.cross(n, u.head_up)); a = np.cross(t, n); u.m.mesh(tube([q + n * .01 + a * .035, q + n * .014, q + n * .01 - a * .035], .01, 5, 3), ink, u.jaw_bone)
    elif kind == 'cat':
        for s in (1, -1): line([hitm(s * w * .55 + math.cos(a) * w * .55, pitch + 3 - math.sin(a) * 7) for a in np.linspace(0, pi, 7)], .015)
    elif kind in ('open', 'grin', 'o', 'jagged'):
        p, n = hitm(0, pitch - (4 if kind not in ('o', 'jagged') else -4 if kind == 'jagged' else 0)); R = M['r'] * math.radians(w) * {'o': .5, 'jagged': 1.9}.get(kind, 1.05); H = R * {'open': .8, 'grin': .62, 'o': 1.15, 'jagged': .7}[kind]; inn = c('#4a1426', 0, 'gloss')
        if kind == 'o': rf = ellipse_r(R, H)
        elif kind == 'jagged':   # a carved lantern grin
            R *= .95; H = R * .62; cv = lambda x: .5 * H * (x / R) ** 2; xs = np.linspace(-R, R, 9); zig = lambda g, d: [(x * g, cv(x) + d + H * (.34 if i % 2 else 0) * (abs(x) < R * .99)) for i, x in enumerate(xs)]
            shape = lambda g, pad: [(x, y + pad) for x, y in zig(g, .0)] + [(x, y - pad) for x, y in zig(g, -H * .52)[::-1][1:-1]]
            decal_poly(u, p, n, shape(1.08, .028), ink, u.jaw_bone, u.head_up, .014); decal_poly(u, p, n, shape(1, 0), c('#ffd24a'), u.jaw_bone, u.head_up, .024, glow=True); return
        else: rf = poly_r([(-R, H * .55), (-R * .6, H * .38), (0, H * .3), (R * .6, H * .38), (R, H * .55), (R * .86, -H * .2), (R * .5, -H * .8), (0, -H), (-R * .5, -H * .8), (-R * .86, -H * .2)])
        decal(u, p, n, lambda a: rf(a) * 1.1 + .006, ink, u.jaw_bone, u.head_up, off=.005, segs=30); decal(u, p, n, rf, inn if kind != 'jagged' else c('#ffd24a'), u.jaw_bone, u.head_up, off=.011, segs=30, glow=kind == 'jagged')
        if kind in ('open', 'grin'): decal(u, p, n, rmin(ellipse_r(R * .5, H * .42), shifted(rf, 0, -H * .55)), c('#ff7d8e', 0, 'gloss'), u.jaw_bone, u.head_up, (0, -H * .55), .016, segs=14)
        if kind == 'grin': decal(u, p, n, rmin(ellipse_r(R * .8, H * .24, 5), shifted(lambda a: rf(a) * .94, 0, H * .2)), c('#ffffff', 0, 'gloss'), u.jaw_bone, u.head_up, (0, H * .2), .016, segs=20)
    t = teeth if teeth is not None else ({'fangs': 'fangs'}.get(kind))
    if t:
        yy, L, r, sg = {'fangs': ((.42,), .1, .032, -1), 'big': ((.5,), .17, .045, -1), 'tusks': ((.8,), .2, .05, 1), 'buck': ((.13,), .085, .042, -1), 'one': ((.45,), .09, .032, -1), 'row': ((.15, .45, .75), .075, .032, -1), 'under': ((.55,), .11, .036, 1)}[t.split('*')[0]]; ts = float((t.split('*') + ['1'])[1]); L, r, t = L * ts * .8, r * ts * .95, t.split('*')[0]
        for y in yy:
            for s in (1, -1) if t != 'one' else (1,):
                q, n = hitm(s * y * w, pitch + 7 * (y * y - .4) if kind not in ('open', 'grin') else pitch + 2)
                if q is None: continue
                d = norm(sg * u.head_up + n * .12 + (A(s * .5, 0, 0) if t == 'tusks' else 0)); u.m.mesh(spike(L * u.k, r * u.k, 7, 3, 0) if t != 'buck' else grid_sphere(2, 4.), c('#fffdf2', 0, 'gloss'), u.jaw_bone, q + n * .008, frame(d, n), 1. if t != 'buck' else (.034, .05, .016))
def nose(u, kind='button', s=1., col=INK):
    M = u.muz; c = u.c; g = c(col, 0, 'gloss'); p, n = u.muz_hit(0, M['nose']); r = M['r'] * .3 * s
    if p is None: return
    if kind == 'button': u.m.mesh(grid_sphere(3), g, u.head_bone, p, frame(u.head_up, n), (r * 1.25, r * .85, r * .8))
    elif kind == 'tri': u.m.mesh(pillow([(-r, r * .7), (0, r * .85), (r, r * .7), (r * .35, -r * .5), (0, -r * .75), (-r * .35, -r * .5)], r * .45, r * .5), g, u.head_bone, p + n * r * .1, frame(u.head_up, n))
    elif kind == 'holes':
        for sg in (1, -1):
            q, nn = u.muz_hit(sg * 26, M['nose'] - 4)
            if q is not None: decal(u, q, nn, ellipse_r(r * .28, r * .45), c('#2a1a24'), u.head_bone, u.head_up, off=.006, rings=1, segs=10)
    elif kind == 'big': u.m.mesh(grid_sphere(4), u.c(col, 0, 'skin') if col != INK else u.c(u.rec.get('skinCol', 'body_c') + ('>#d8604a:0.22' if '>' not in u.rec.get('skinCol', '') else ''), -.06, 'skin'), u.head_bone, p + n * r * .7, frame(u.head_up, n), (r * 1.5, r * 1.35, r * 1.6))
    elif kind == 'pig':
        u.m.mesh(lathe([(0, 0), (r * 1.6, 0), (r * 1.7, r * .5), (r * 1.45, r * .75), (0, r * .7)], 16), g, u.head_bone, p - n * r * .2, frame(n, u.head_up), (1.15, 1, .85))
        for sg in (1, -1): u.m.mesh(grid_sphere(2), c('#2a1a24'), u.head_bone, p + n * r * .52 + A(sg * r * .55, 0, 0), frame(u.head_up, n), (r * .24, r * .42, r * .08))
def whiskers(u, col=INK):
    for s in (1, -1):
        for k in (-1, 0, 1):
            p, n = u.muz_hit(s * 52, -8 - k * 9)
            if p is not None: u.m.mesh(tube([p, p + A(s * .13, .03 * k, .02), p + A(s * .27, .055 * k - .02, -.03)], [.007, .005, .002], 4, 6), u.c(col), u.head_bone, glow=True)
def beak(u, kind='short', col='#ffb02a', s=1.):
    """short | hook | long | ibis | flat | tiny | crow"""
    c = u.c; o = c(col, 0, 'bone'); dk = c(col, -.25, 'bone'); k = u.k * s * u.hr[0] / .5; p, n = u.head_hit(0, -4); f = u.head_f; up = u.head_up; r = .13 * k
    prof = {'short': [(0, 0), (.13, -.01), (.25, -.05)], 'tiny': [(0, 0), (.07, -.01), (.13, -.03)], 'hook': [(0, .02), (.15, .03), (.27, -.05), (.27, -.16)], 'long': [(0, 0), (.25, 0), (.5, -.03)], 'ibis': [(0, .02), (.28, .02), (.52, -.1), (.66, -.3)], 'crow': [(0, .01), (.2, .02), (.36, -.06)], 'flat': [(0, 0), (.14, .0), (.26, .0)]}[kind]
    P = [p - f * .06 * k] + [p + f * z * k + up * y * k for z, y in prof[1:]]; w = {'flat': 1.5}.get(kind, 1.)
    u.m.mesh(tube(P, lambda t: r * (1 - t) ** (.75 if kind != 'flat' else .35) + .006, 10, 9, flat=.8 if kind != 'flat' else .4, up=up), o, u.head_bone, s=1.)
    lo = [q - up * r * .55 for q in P[:-1]]; lo[-1] = lo[-1] - f * .02; q0, q1 = lo[0], lerp(P[0], P[1], .75) - up * r * .75
    u.m.bone('jaw', q0, u.head_bone); u.m.mesh(tube([q0, lerp(q0, q1, .5) - up * .01, q1], lambda t: r * .72 * (1 - t) ** .7 + .005, 8, 6, flat=.55, up=up), dk, 'jaw')
    if kind != 'flat':
        for sg in (1, -1): u.m.mesh(grid_sphere(1), dk, u.head_bone, lerp(P[0], P[1], .72) + up * r * .52 + A(sg * r * .4, 0, 0), None, (.012 * k, .009 * k, .022 * k))

# ====================================================================== ears and horns
def _root(u, yaw, pitch, sink=.05): p, n = u.head_hit(yaw, pitch); return p - n * sink * u.k, n
def ears(u, kind, s=1., yaw=None, pitch=None, inner='#ffb0bc', droop=0.):
    c = u.c; sk = u.skin; k = u.hr[0] / .5 * s; inn = c(inner) if inner else sk
    conf = {'cat': (46, 56, .2, .36), 'wolf': (46, 56, .2, .42), 'fox': (46, 54, .22, .5), 'bat': (48, 48, .27, .66), 'jackal': (30, 64, .17, .74), 'round': (52, 48, .2, .3), 'mouse': (56, 46, .32, .5), 'long': (24, 66, .13, .85), 'goat': (78, 24, .12, .42), 'floppy': (62, 44, .17, .55), 'horse': (28, 62, .11, .34), 'fin': (84, 14, .3, .5), 'leaf': (55, 45, .2, .55), 'tuft': (34, 58, .14, .42), 'elf': (82, 8, .15, .55), 'frill': (74, 20, .3, .5), 'cow': (76, 26, .15, .4)}[kind]
    y0, p0, w, L = conf; y0, p0 = yaw or y0, pitch if pitch is not None else p0
    for sd, S in SIDES:
        p, n = _root(u, y0 * sd, p0); nm = 'ear.' + S; u.m.bone(nm, p, u.head_bone)
        out = {'cat': .35, 'wolf': .22, 'fox': .3, 'bat': .55, 'jackal': .12, 'long': .16, 'horse': .15, 'leaf': .8, 'tuft': .45, 'round': .5, 'mouse': .7}.get(kind, 0)
        ax = norm(n * .4 + u.head_up + A(sd * out, 0, 0) - u.head_f * (.12 if kind != 'long' else .2))
        zf = norm(u.head_f + A(-sd * -.35, 0, 0))
        if kind in ('goat', 'cow'): ax = norm(A(sd, -.12 - droop, .05))
        if kind == 'floppy': ax = norm(A(sd * .7, .55, 0))
        if kind == 'elf': ax = norm(A(sd, .42, -.35))
        R = frame(ax, zf); wk, Lk = w * k, L * k
        if kind in ('cat', 'wolf', 'fox', 'bat', 'jackal', 'horse', 'tuft', 'elf', 'goat', 'cow'):
            pw = {'cat': .75, 'fox': .8, 'bat': .9, 'jackal': .55, 'wolf': .7, 'horse': .6, 'goat': .55, 'cow': .5}.get(kind, .7); n0 = 9
            prof = lambda t: (wk * (1 - t) ** pw * (1 + (.25 if kind in ('bat', 'horse', 'goat', 'cow') else 0) * math.sin(pi * t)) * (.5 + .5 * min(1, t / .3)) + .008)
            G = []; 
            for i in range(n0):   # a cupped shell: outer skin, hollow inside
                t = i / (n0 - 1); r = prof(t); row = []
                for j in range(7): a = lerp(-1, 1, j / 6); row.append(A(a * r, t * Lk - .1 * wk * a * a, -.55 * wk * (1 - a * a) * (1 - t) ** .6 + (.1 * Lk * t * t if kind in ('bat', 'fox') else 0)))
                G.append(row)
            V, F = sheet(G, .05 * k); m0 = len(V) // 2; tip = c(u.eartip, 0, u.mat) if u.eartip else sk
            # G's normal side decides which half is the hollow one
            Nz = np.cross(vec(G[1][3]) - vec(G[0][3]), vec(G[0][4]) - vec(G[0][3]))[2]; hollow = np.arange(len(V)) < m0 if Nz > 0 else np.arange(len(V)) >= m0
            tt = V[:, 1] / Lk; aa = np.abs(V[:, 0]) / (np.array([prof(max(0, min(1, t))) for t in tt])); sl = np.where(tt > .72, tip, sk) if u.eartip else np.full(len(V), sk); sl = np.where(hollow & (aa < .72) & (tt < .8), inn, sl)
            u.m.mesh((V, F), sl, nm, p, R)
        elif kind in ('round', 'mouse'):
            q = p + ax * Lk * .42; u.m.mesh(grid_sphere(5), lambda V: np.where((V[:, 2] > .18) & (V[:, 0] ** 2 + V[:, 1] ** 2 < .62), inn, sk), nm, q, R, (wk, wk * 1.02, wk * .34))
        elif kind in ('long', 'floppy'):
            pts = [(0, 0, 0), (0, Lk * .5, -.03), (0, Lk, -.1)] if kind == 'long' and not droop else [(0, 0, 0), (0, Lk * .32, .02), (0, Lk * .34 + .02, .02 + wk * 1.1), (0, -Lk * .35, .02 + wk * 1.5)] if kind == 'floppy' else [(0, 0, 0), (0, Lk * .5, 0), (0, Lk * .66, .1), (0, Lk * .5, .34)]
            C = [p + R @ vec(q) for q in pts]
            if kind == 'floppy': C = [p, p + A(sd * .14, .06, 0) * k, p + A(sd * .24, -.12, .02) * k, p + A(sd * .24, -Lk / k * .72, .04) * k]
            u.m.mesh(tube(C, lambda t: wk * math.sin(pi * min(1, .12 + t * .86)) ** .6 + .004, 10, 11, flat=.42, up=R[:, 2]), sk, nm)
            if kind == 'long': u.m.mesh(tube([q + R[:, 2] * wk * .3 for q in curve(C, 9)[1:-1]], lambda t: wk * .6 * math.sin(pi * min(1, .1 + t * .86)) ** .6 + .003, 8, 9, flat=.3, up=R[:, 2]), inn, nm)
        elif kind in ('fin', 'frill'):
            n1 = 4; a = c('accent', 0, 'skin'); G = []; ts = np.linspace(-1.0, 1.15, 13)
            for r in np.linspace(0, 1, 5): G.append([p + (A(sd, 0, 0) * math.cos(t) * .85 + UP * math.sin(t) * 1. - FWD * (.25 + .3 * r)) * Lk * r * (.72 + .28 * abs(math.cos((t + 1) * pi * 1.4))) for t in ts])
            u.m.mesh(sheet(G, .03 * k), lambda V: np.where(np.arange(len(V)) % 13 % 3 == 0, c('accent', -.22), a), nm)
        elif kind == 'leaf': leaf(u, nm, p, norm(ax + A(sd * .5, 0, 0)), Lk, wk, c('accent', 0, 'leaf'))
def leaf(u, bone, p, d, L, w, slot, z=None, vein=True, curl=.25):
    z = FWD if z is None else z; R = frame(d, z); u.m.mesh(pillow(leaf2(w, L), .018 * u.k + .01, max(.05, L * .16), bend=lambda x, y: abs(x) * .35 - curl * L * (y / L) ** 2), slot, bone, p, R)
def spikes_row(u, pts, nrm, bone_of, slot, L, r, n=8):
    for i, (p, d) in enumerate(zip(pts, nrm)):
        k = math.sin(pi * (.2 + .75 * i / max(1, len(pts) - 1))); u.m.mesh(spike(L * k, r * (.6 + .4 * k), 7, 3, .35, .5), slot, bone_of(i), p - d * .03, frame(d, A(1, 0, 0)))
def horns(u, kind, s=1., col=None, yaw=None, pitch=None):
    c = u.c; h = c(col or '#efe4cf', 0, 'bone'); k = u.hr[0] / .5 * s * (1 + .35 * u.a); b = u.head_bone; up, f = u.head_up, u.head_f
    if kind == 'uni':
        p, n = _root(u, 0, 52); ax = norm(up * 1. + f * .55); L = .58 * k; V, F = tube([p, p + ax * L], lambda t: .075 * k * (1 - t) if t < .99 else 0, 10, 12, twist=0); 
        g1, g2 = c(col or '#ffe9a8', 0, 'gloss'), c(col or '#ffe9a8', -.18, 'gloss'); u.m.mesh((V, F), g1, b)
        u.m.mesh(tube([p + ax * L * t + (np.cross(ax, f) * math.cos(t * 26) + np.cross(ax, np.cross(ax, f)) * math.sin(t * 26)) * .07 * k * (1 - t) for t in np.linspace(.04, .92, 34)], lambda t: .017 * k * (1 - t * .7), 4, 34), g2, b); return
    if kind == 'nose':
        p, n = u.muz_hit(0, 50); u.m.mesh(spike(.3 * k, .08 * k, 8, 4, .3), h, b, p - n * .03, frame(norm(up + f * .4))); return
    for sd, S in SIDES:
        y0, p0 = {'small': (24, 58), 'dragon': (32, 52), 'ram': (52, 46), 'antler': (22, 60), 'bull': (50, 48), 'goat': (18, 60), 'imp': (26, 56), 'curl': (40, 50), 'crownlet': (30, 55)}[kind]
        p, n = _root(u, (yaw or y0) * sd, pitch or p0); X = A(sd, 0, 0); P = None; r = .07 * k; fl = 1.
        if kind == 'small': P = [p, p + (up * .2 + X * .05) * k]; r = .065 * k
        if kind == 'crownlet': P = [p, p + (up * .2 + X * .04) * k, p + (up * .36 - f * .04 + X * .02) * k]; r = .06 * k
        if kind == 'imp': P = [p, p + (up * .16 + X * .1) * k, p + (up * .32 + X * .06) * k]
        if kind == 'dragon': P = [p, p + (up * .16 - f * .12 + X * .06) * k, p + (up * .26 - f * .36 + X * .12) * k, p + (up * .44 - f * .56 + X * .14) * k]; r = .085 * k
        if kind == 'goat': P = [p, p + (up * .24 - f * .06 + X * .03) * k, p + (up * .36 - f * .24 + X * .08) * k, p + (up * .3 - f * .42 + X * .12) * k]; r = .07 * k
        if kind == 'bull': P = [p, p + (X * .24 + up * .03) * k, p + (X * .38 + up * .16 + f * .04) * k, p + (X * .36 + up * .38 + f * .08) * k]; r = .095 * k
        if kind == 'ram': c0 = p + (X * .1 - up * .06) * k; P = [p] + [c0 + (X * (.02 + .035 * a) + (up * math.cos(a) - f * math.sin(a)) * (.24 - .02 * a)) * k for a in np.linspace(.2, 5.6, 10)]; r = .1 * k
        if kind == 'curl': P = [p, p + (X * .12 + up * .2) * k, p + (X * .3 + up * .22) * k, p + (X * .36 + up * .08) * k, p + (X * .28 + up * .02) * k]; r = .08 * k
        if kind == 'antler':
            P = [p, p + (up * .24 + X * .12 - f * .06) * k, p + (up * .5 + X * .34 - f * .1) * k, p + (up * .8 + X * .36) * k]; br = c(col or '#a8825a', 0, 'bone'); C = curve(P, 9); u.m.mesh(tube(P, [.045 * k, .036 * k, .012 * k], 7, 11), br, b)
            for i, (dx, dy, dz, L) in ((2, (.05, .3, .5, .2)), (4, (-.4, .8, .1, .26)), (6, (.8, .5, .1, .22))): u.m.mesh(tube([C[i], C[i] + norm(X * dx + up * dy + f * dz) * L * k * .6, C[i] + norm(X * dx + up * (dy + .4) + f * dz) * L * k], [.032 * k, .008 * k], 6, 6), br, b)
            continue
        V, F = tube(P, lambda t: r * (1 - t) ** .8 + .004, 9, 13); u.m.mesh((V, F), h, b)
        if kind in ('dragon', 'ram', 'bull', 'goat', 'curl'):   # growth rings
            C = curve(P, 13)
            for i in range(2, 9, 2): t = i / 12; ax = norm(C[i + 1] - C[i - 1]); e1 = norm(np.cross(ax, A(.3, 1, .2))); e2 = np.cross(ax, e1); rr = r * (1 - t) ** .8 + .006; u.m.mesh(tube([C[i] + (e1 * math.cos(a) + e2 * math.sin(a)) * rr for a in np.linspace(0, tau, 9)[:-1]], .011 * k, 4, 12, closed=True), c(col or '#efe4cf', -.22, 'bone'), b)

# ====================================================================== wings
def wing_bones(u, S, p, out):
    a, b = 'wing.' + S, 'wing2.' + S; u.m.bone(a, p, u.wing_bone); u.m.bone(b, out, a); return a, b
def wing_size(s): return s if s <= 1 else s ** .5   # big wings grow slower than their number, so they never dwarf the body
def wings(u, kind, s=1., col=None, tip=None, up=.5, spread=1.):
    c = u.c; k = u.k * wing_size(s) * (1 + .12 * u.a); X = np.diag([-1., 1, 1])
    for sd, S in SIDES:
        p = u.wing_root(sd)
        if kind in ('bat', 'dragon', 'bone'):
            # shoulder -> elbow -> wrist, fingers fan out from the wrist, skin hangs between them
            el, wr = A(.42, .34 + up * .2, -.18), A(.62, .7 + up * .3, -.1); tips = [A(1.3 * spread, .95 + up * .2, -.34), A(1.42 * spread, .42, -.5), A(1.12 * spread, .0, -.56), A(.62, -.22, -.42)] if kind != 'bat' else [A(1.25 * spread, .72, -.2), A(1.2 * spread, .25, -.34), A(.86, -.08, -.38), A(.42, -.14, -.28)]
            pts = lambda q: p + A(q[0] * sd, q[1], q[2]) * k; ba, bb = wing_bones(u, S, p, pts(el)); mem = c(col or 'accent', 0, 'skin'); mdk = c(col or 'accent', -.2, 'skin'); bn = c(tip or ('accent' if col is None else col), -.38, 'skin') if kind != 'bone' else c('#e8e0d0', 0, 'bone')
            wt = lambda V: (lambda t: [(ba, 1 - t), (bb, t)])(np.clip((np.abs(V[:, 0] - p[0]) / k - .3) / .3, 0, 1))
            fing = [np.array([lerp(wr, t, q) + A(0, .1, .05) * math.sin(pi * q) for q in np.linspace(0, 1, 7)]) for t in tips]; root = np.array([lerp(wr, lerp(el, A(0, -.12, -.06), max(0, 2 * q - 1)), min(1, 2 * q)) for q in np.linspace(0, 1, 7)])
            edge = fing + [root]
            for a_, b_ in zip(edge, edge[1:]):
                G = []
                for i in range(7):
                    q = i / 6; sag = .16 * math.sin(pi * 0) ; row = []
                    for j in range(5): v = j / 4; e = lerp(a_[i], b_[i], v); pull = math.sin(pi * v) * q * q * .26 * np.linalg.norm(a_[6] - b_[6]); e = e + norm(wr - e) * pull + A(0, 0, -.05) * math.sin(pi * v) * q; row.append(pts(e))
                    G.append(row)
                V, F = sheet(G, .018 * k); tt = np.tile(np.repeat(np.arange(7), 5), 2); u.m.mesh((V, F), np.where(tt > 4, mdk, mem), wt(V))
            for q, r in [([A(0, 0, 0), el, wr], (.075, .05, .042))] + [([wr, *f_[2:6:2], f_[-1]], (.034, .022, .007)) for f_ in fing]:
                V, F = tube([pts(z) for z in q], [r_ * k for r_ in r], 6, 9); u.m.mesh((V, F), bn, wt(V))
            V, F = spike(.16 * k, .035 * k, 6, 3, .2); u.m.mesh((V, F), c('#efe4cf', 0, 'bone'), bb, pts(wr) - UP * .02, frame(A(.35 * sd, 1, .3)))
        elif kind in ('feather', 'angel', 'small'):
            big = {'feather': .95, 'angel': 1.1, 'small': .62}[kind]; kk = k * big; f0 = c(col or 'body_c', .12 if col is None else 0, 'feather'); f1 = c(tip or col or 'body_c', -.12 if tip is None else 0, 'feather'); f2 = c(col or 'body_c', .3 if col is None else .2, 'feather')
            pts = lambda q: p + A(q[0] * sd, q[1], q[2]) * kk; el, wr, hd = A(.3, .3 + up * .2, -.14), A(.62, .42 + up * .45, -.18), A(.9, .5 + up * .62, -.2); ba, bb = wing_bones(u, S, p, pts(el)); arm = curve([A(0, 0, 0), el, wr, hd], 24)
            def feather(t, ang, L, w, slot, z, bone):
                b0 = arm[int(t * 23)] + A(0, 0, z); d = A(math.cos(ang), math.sin(ang), -.12); V, F = pillow(leaf2(w, L, 5, .55), .012, L * .24, bend=lambda x, y: -.12 * (y / L) ** 2 * L)
                R = frame(d, A(0, 0, 1)); u.m.mesh((V, F), slot, bone, pts(b0), (X @ R if sd < 0 else R), kk)
            for i in range(6): q = i / 5; feather(1 - .22 * q, lerp(.95 + up * .3, -.45, q), lerp(.78, .56, q), .085, f1, -.03 - .008 * i, bb)       # long outer feathers
            for i in range(5): q = i / 4; feather(.74 - .6 * q, lerp(-.6, -1.35, q), lerp(.52, .34, q), .09, f0, -.02 - .008 * i, bb if q < .4 else ba)
            for i in range(6): q = i / 5; feather(.98 - .88 * q, lerp(.35, -1.2, q), .27, .085, f2, .035 - .004 * i, bb if q < .55 else ba)                     # short coverts on top
            V, F = tube([pts(A(0, 0, 0)), pts(el), pts(wr), pts(hd)], [.085 * kk, .065 * kk, .05 * kk, .03 * kk], 7, 9); u.m.mesh((V, F), f2, [(ba, (np.abs(V[:, 0] - p[0]) < .32 * kk).astype(float)), (bb, (np.abs(V[:, 0] - p[0]) >= .32 * kk).astype(float))])
        elif kind in ('fairy', 'bug', 'moth', 'butterfly', 'leaf'):
            conf = {'fairy': [(.72, .24, .85, 0), (.5, .18, -.2, 0)], 'bug': [(.85, .2, .45, 0), (.62, .17, .05, 0)], 'moth': [(.95, .42, .62, 1), (.62, .36, -.38, 1)], 'butterfly': [(.95, .46, .8, 1), (.7, .4, -.5, 1)], 'leaf': [(.8, .26, .8, 0), (.55, .2, -.1, 0)]}[kind]; ba, bb = wing_bones(u, S, p, p + A(sd * .4, .3, 0) * k)
            for i, (L, w, ang, pat) in enumerate(conf):
                L, w = L * k * spread, w * k * spread; d = A(math.cos(ang) * sd, math.sin(ang), -.35); R = frame(d, FWD)
                if pat: P = [(0, 0), (-w * .5, L * .3), (-w, L * .75), (-w * .75, L), (-w * .2, L * .93), (w * .3, L * 1.02), (w * .85, L * .85), (w * .95, L * .5), (w * .5, L * .2)]; P = [(q[0], q[1]) for q in curve(P + [P[0]], 40)[:-1]]
                else: P = leaf2(w, L, 9, .6)
                base = c(col or ('accent' if pat else '#d9f1ff'), 0, 'leaf' if kind == 'leaf' else 'skin' if pat else 'gloss'); rim = c(tip or col or ('accent' if pat else '#9fd4f4'), -.28); spot = c(u.look.get('extra') and 'extra' or 'belly')
                V, F = pillow(P, .012, L * .13); dd = poly_dist(V[:, :2], np.array(P)); sl = np.where(dd < .035 * k, rim, base)
                if pat: q = V[:, :2] - np.array([0, L * .66]); sl = np.where((q ** 2).sum(1) < (w * .38) ** 2, spot, sl); sl = np.where((q ** 2).sum(1) < (w * .17) ** 2, rim, sl)
                u.m.mesh((V, F), sl, ba if i == 0 else ba, p + A(0, .04 - .1 * i, -.03 * i) * k, R)
                if not pat: u.m.mesh(tube([(0, L * .05, .014), (0, L * .5, .02), (0, L * .9, .012)], [.012 * k, .004 * k], 4, 5), rim, ba, p + A(0, .04 - .1 * i, -.03 * i) * k, R)

# ====================================================================== tails
def tail(u, kind, s=1., col=None, tip=None, n=1):
    c = u.c; k = u.k * s * (1 + .35 * u.a); p, d = u.tail_base, norm(u.tail_dir); b1 = u.tail_parent; sk = c(col, 0, u.mat) if col else u.skin; G = u.body
    def chain(P, nb=3):
        C = curve(P, 3 * nb + 1); nm = []
        for i in range(nb): nm.append(u.m.bone('tail%d' % (i + 1), C[i * 3], b1 if i == 0 else nm[-1]))
        return nm
    side = np.cross(UP, d); side = norm(side) if np.linalg.norm(side) > .1 else RIGHT; T = lambda *q: [p + (d * a + UP * b + side * e) * k for a, b, e in q]; tp = c(tip, 0, u.mat) if tip else None
    if kind == 'bushy': P = T((-.05, 0, 0), (.24, .0, 0), (.52, .1, .02), (.76, .32, .04), (.82, .6, .02)); nm = chain(P); G.limb(P, [.08 * k, .14 * k, .22 * k, .18 * k, .025 * k], nm, sk, .08, 13, slots=[sk, sk, sk, tp or sk]) 
    elif kind == 'fluff': q = p + (d * .1 + UP * .06) * k; u.m.bone('tail1', p, b1); [G.ball(q + vec(o) * k, r * k, 'tail1', c(col or 'body_c', .18, u.mat), .05) for o, r in (((0, 0, -.02), .17), ((.09, .07, -.05), .11), ((-.09, .06, -.05), .11), ((0, .13, -.04), .11), ((0, -.02, -.12), .11))]
    elif kind == 'fox':
        u.m.bone('tail1', p, b1)
        for i in range(n):
            a = (i - (n - 1) / 2) * min(.62, 2.6 / max(1, n)); P = T((-.05, 0, 0), (.24, .02, a * .25), (.52, .2, a * .7), (.68, .56, a * 1.1), (.62, .86, a * 1.35)); r = 1 if n < 4 else 2.9 / n; sm = .04 if n < 4 else .012; nm = 'tail%d' % (1 + i); u.m.bone(nm, p, b1); G.limb(P, [.06 * k, .13 * k * r, .2 * k * r, .17 * k * r, .02 * k], nm, sk, sm, 11, slots=[sk, sk, sk, tp or sk])
    elif kind in ('cat', 'lion', 'cow', 'rat', 'devil', 'monkey'):
        th = {'cat': .062, 'rat': .045, 'lion': .05, 'cow': .045, 'devil': .042, 'monkey': .05}[kind]; P = T((-.05, 0, 0), (.24, -.05, 0), (.5, .1, .04), (.6, .42, .1), (.5, .72, .16)) if kind != 'rat' else T((-.05, 0, 0), (.26, -.12, .05), (.55, -.1, .2), (.8, .08, .1), (.95, .3, -.1)); nm = chain(P); rat = c(col or '#e8a0a0'); G.limb(P, [th * k * 1.3, th * k, th * k * (.8 if kind == 'cat' else .55)], nm, rat if kind == 'rat' else sk, .05, 13, slots=[sk, sk, tp or sk] if kind == 'cat' else None)
        if kind in ('lion', 'cow'): dd = norm(P[-1] - P[-2]); G.ball(P[-1] + dd * .07 * k, (.085 * k, .15 * k, .085 * k), nm[-1], tp or c('accent', 0, 'fur'), .03, frame(dd))
        if kind == 'devil': dd = norm(P[-1] - P[-2]); u.m.mesh(pillow([(0, .24), (-.14, .03), (-.05, .05), (0, -.03), (.05, .05), (.14, .03)], .03, .05), tp or c('accent'), nm[-1], P[-1], frame(dd, side), k)
    elif kind in ('dragon', 'lizard', 'croc', 'club', 'fluke'):
        P = T((-.18, .02, 0), (.2, -.06, 0), (.6, -.12, .1), (.98, .0, .16), (1.25, .24, .06)); nm = chain(P); r = {'croc': 1.25, 'lizard': .85}.get(kind, 1.); G.limb(P, [.24 * k * r, .2 * k * r, .13 * k * r, .075 * k * r, .03 * k], nm, sk, .12, 15); C = curve(P, 13); dd = norm(P[-1] - P[-2])
        if kind in ('dragon', 'croc'): u.back += [(C[i] + UP * lerp(.2, .05, i / 12) * k * r, UP * 1., nm[min(2, i // 4)], .85 - .05 * i) for i in range(3, 11, 2)]
        if kind == 'dragon': u.m.mesh(pillow([(0, -.02), (.1, .05), (.2, .06), (.13, .17), (0, .36), (-.13, .17), (-.2, .06), (-.1, .05)], .035, .06), tp or c('accent'), nm[-1], P[-1] - dd * .04, frame(dd, side), k)
        if kind == 'club':
            G.ball(P[-1], .16 * k, nm[-1], tp or c('accent', 0, 'stone'), .05)
            for a in range(6): q = norm(A(math.cos(a * pi / 3), math.sin(a * pi / 3), 0)); u.m.mesh(spike(.14 * k, .05 * k, 6, 2), c('#efe4cf', 0, 'bone'), nm[-1], P[-1] + q * .12 * k, frame(q))
        if kind == 'fluke':
            for sg in (1, -1): u.m.mesh(pillow([(0, 0), (.1, .1), (.3, .28), (.42, .5), (.2, .42), (.02, .3)], .03, .07), tp or c('accent'), nm[-1], P[-1] - dd * .05, frame(dd, UP) @ np.diag([sg, 1, 1]), k * 1.1)
    elif kind == 'flame': u.m.bone('tail1', p, b1); flame(u, 'tail1', p + d * .04, norm(d + UP * .9), .62 * k, .17 * k)
    elif kind == 'bolt': u.m.bone('tail1', p, b1); u.m.mesh(pillow([(-.05, 0), (.1, 0), (.3, .24), (.2, .28), (.52, .66), (.14, .36), (.24, .31), (-.03, .1)], .045, .07), c(col or '#ffd83a'), 'tail1', p - d * .05, frame(UP, side) , k * 1.45)
    elif kind == 'horse': P = T((-.02, .02, 0), (.18, .1, 0), (.34, -.1, 0), (.36, -.5, 0), (.44, -.72, .03)); nm = chain(P); G.limb(P, [.05 * k, .1 * k, .15 * k, .12 * k, .015 * k], nm, c(col or 'accent', 0, 'fur'), .03, 13)
    elif kind == 'fan':
        u.m.bone('tail1', p, b1)
        for i in range(5): a = (i - 2) * .3; dd = norm(d + UP * .12 + side * a); u.m.mesh(pillow(leaf2(.085, .5, 5, .5), .014, .12), c(col or 'body_c', -.08 * (i % 2) - .06, 'feather') if not (tip and i % 2) else c(tip, 0, 'feather'), 'tail1', p - d * .04 - UP * .01 * abs(i - 2), frame(dd, UP), k)
    elif kind == 'plume':
        for i in range(-1, 2): nm = u.m.bone('tail%d' % (i + 2), p, b1); P = T((-.03, 0, 0), (.3, -.05, .12 * i), (.75, .05, .42 * i), (1.0, .42, .7 * i), (.95, .8, .85 * i)); u.m.mesh(tube(P, [.05 * k, .04 * k, .03 * k, .02 * k], 6, 14), sk, nm); dd = norm(P[-1] - P[-2]); u.m.mesh(pillow(leaf2(.17, .46, 7, .8), .03, .07), c(col or 'accent', 0, 'feather'), nm, P[-1] - dd * .2 * k, frame(dd, -d), k); u.m.mesh(grid_sphere(3), c('extra' if u.look.get('extra') else '#ffe14a', 0), nm, P[-1] + dd * .05 * k - d * .01, frame(dd, -d), (.075 * k, .1 * k, .05 * k), glow=True)
    elif kind == 'snake':   # a tail that is a snake of its own
        P = T((-.05, 0, 0), (.3, -.05, .1), (.55, .2, -.1), (.55, .62, .05), (.36, .88, 0)); nm = chain(P); g2 = c(col or 'accent', 0, 'scales'); G.limb(P, [.1 * k, .09 * k, .07 * k], nm, g2, .04, 13); q = P[-1] + (-d * .06 + UP * .02) * k; G.ball(q, (.11 * k, .085 * k, .14 * k), nm[-1], g2, .04)
        for sg in (1, -1): u.m.mesh(grid_sphere(2), c('#ffe14a', 0, 'gloss'), nm[-1], q + side * sg * .085 * k + UP * .035 * k - d * .05 * k, None, .026 * k)
    elif kind == 'stub': u.m.bone('tail1', p, b1); G.cone(p, p + (d * .18 + UP * .1) * k, .07 * k, .035 * k, 'tail1', sk, .05)
def flame(u, bone, p, d, L, r, cols=('#ff7a1a', '#ffb02a', '#fff0a0')):
    """a flickering flame of three glowing layers"""
    R = frame(d, FWD)
    for i, (cc, k) in enumerate(zip(cols, (1., .72, .42))):
        q = lambda t, r=r * k: r * math.sin(pi * min(1, .16 + t * .84)) ** .7 * (1 - .35 * t) + .001; LL = L * (1, .74, .46)[i]
        u.m.mesh(tube([(0, 0, 0), (.1 * r, LL * .35, .0), (-.35 * r, LL * .7, 0), (.25 * r, LL, 0)], lambda t: q(t) if t < .99 else 0, 9, 9), u.c(cc), bone, p + R @ A(0, 0, 0) + FWD * r * .28 * i + UP * .005, R, glow=True)
        if i == 0:
            for sg in (1, -1): u.m.mesh(tube([(sg * r * .55, LL * .12, 0), (sg * r * 1.05, LL * .36, 0), (sg * r * .95, LL * .6, 0)], lambda t: r * .32 * (1 - t) + .001, 6, 5), u.c(cc), bone, p, R, glow=True)

# ====================================================================== hats and hair
HELMETS = ('viking', 'helm', 'spartan', 'winged', 'knight')   # they close over the top of the head
def hat(u, kind, s=1., col=None):
    c = u.c; p, n = u.head_hit(0, 90); m = u.m; b = m.bone('top', p, u.head_bone); W = u.hr[0] * s; q = u.head_c + u.head_up * u.hr[1] * .5; up = u.head_up; R = frame(norm(up - u.head_f * .06), u.head_f); a = lambda sh=0., mt='cloth': c(col or 'accent', sh, mt); gold = lambda sh=0.: c('#ffc93a', sh, 'metal'); T = p - up * .06 * W
    ring = lambda r, y, th, slot, n=28, glow=False, z=1.: m.mesh(tube([(math.sin(t) * r, y, math.cos(t) * r * z) for t in np.linspace(0, tau, 17)[:-1]], th, 6, n, closed=True), slot, b, T, R, glow=glow)
    if kind == 'wizard':
        m.mesh(lathe([(0, .03), (W * .75, .02), (W * 1.42, -.05), (W * 1.45, -.08), (W * .8, -.03), (0, 0)], 24), a(-.12), b, T, R); m.mesh(tube([(0, 0, 0), (0, W * .7, -.02), (.05 * W, W * 1.4, -.14 * W), (.3 * W, W * 1.95, -.42 * W)], lambda t: W * .82 * (1 - t) ** .85 + .012, 14, 12), a(), b, T, R); ring(W * .79, .06 * W, .06 * W, c('#ffc93a' if col != '#ffc93a' else '#8a5a2a', 0, 'cloth')); m.mesh(pillow(star2(5, .17 * W, .45), .025, .05), c('#ffe14a', 0, 'metal'), b, T + R @ A(0, .5 * W, .56 * W), R @ rx(-.32))
    elif kind == 'witch': hat(u, 'wizard', s, col)
    elif kind == 'crown':
        m.mesh(lathe([(W * .5, 0), (W * .6, .02), (W * .66, .2 * W + .04), (W * .6, .2 * W + .04), (W * .52, .04), (0, .03)], 24), gold(), b, T, R); ring(W * .6, .02, .035 * W + .008, gold(-.15))
        for i in range(6): t = tau * i / 6; dd = A(math.sin(t), 0, math.cos(t)); m.mesh(spike(.26 * W + .03, .13 * W, 6, 2, 0, .45), gold(), b, T + R @ (dd * W * .63 + A(0, .2 * W, 0)), R @ frame(norm(UP + dd * .25), dd)); m.mesh(grid_sphere(2), c(('#ff4a5a', '#4ab0ff', '#5ae08a')[i % 3], 0, 'gloss'), b, T + R @ (dd * W * .66 + A(0, .13 * W + .02, 0)), None, .055 * W)
    elif kind in ('halo', 'saturn'): ring(W * .85, .42 * W, .075 * W, c('#ffd95a'), 32, True)
    elif kind == 'sundisc':
        o = u.head_c + up * u.hr[1] * .75 - u.head_f * u.hr[2] * (1.35 if u.rec_has('mane') else .75); RR = W * 1.25;   # behind a mane, not inside it
        m.mesh(lathe([(0, .03), (RR, .02), (RR, -.02), (0, -.03)], 28), c('#ffb92a'), b, o, R @ rx(pi / 2), glow=True); m.mesh(tube([(math.sin(t) * RR, math.cos(t) * RR, 0) for t in np.linspace(0, tau, 17)[:-1]], .05, 6, 32, closed=True), gold(), b, o, R)
        for i in range(12): t = tau * i / 12; dd = A(math.sin(t), math.cos(t), 0); m.mesh(spike(.3 * W * (1 if i % 2 else 1.45), .1 * W, 5, 2, 0, .4), c('#ffd24a'), b, o + R @ dd * RR * 1.02, R @ frame(dd, FWD), glow=True)
    elif kind in HELMETS:
        met = c({'viking': '#a9b2bf', 'helm': '#a9b2bf', 'spartan': '#d8a63a', 'winged': '#e8c65a', 'knight': '#b8c4d6'}[kind], 0, 'metal'); mt2 = c({'viking': '#7a5a3a', 'spartan': '#b07a1a', 'winged': '#c89a2a'}.get(kind, '#7a8698'), 0, 'metal' if kind != 'viking' else 'cloth'); C = u.head_c + up * u.hr[1] * .12; r = u.hr * 1.13
        V, F = grid_sphere(7); V2 = V.copy(); V2[:, 1] = np.maximum(V2[:, 1], .04); coin = (u.rec.get('body') or {}).get('shape') == 'coin'
        if coin: r = r * A(1.03, 1.03, 1.42); V2[:, 2] = np.sign(V2[:, 2]) * np.abs(V2[:, 2]) ** .22   # a flat round body: the helmet is a flat round box over it, not a dome its rim would stick out of
        m.mesh((V2, F), met, b, C, R, r); zz = (lambda x: np.sign(x) * abs(x) ** .22) if coin else (lambda x: x); f7 = .97 if coin else .7
        ringp = [(math.sin(t) * r[0] * 1.01, .05 * r[1], zz(math.cos(t)) * r[2] * 1.01) for t in np.linspace(0, tau, 21)[:-1]]; m.mesh(tube(ringp, .05 * W + .01, 6, 36, closed=True, flat=1.), mt2, b, C, R); m.mesh(tube([(0, .1 * r[1], r[2] * 1.02), (0, r[1] * .75, r[2] * f7), (0, r[1] * 1.03, 0), (0, r[1] * .75, -r[2] * f7), (0, .1 * r[1], -r[2] * 1.02)], .035 * W + .008, 6, 16), mt2, b, C, R)
        if kind == 'viking':
            for sg in (1, -1): m.mesh(tube([(sg * r[0] * .9, r[1] * .4, 0), (sg * r[0] * 1.35, r[1] * .55, 0), (sg * r[0] * 1.55, r[1] * 1.0, .02), (sg * r[0] * 1.4, r[1] * 1.45, .05)], lambda t: .17 * W * (1 - t) ** .8 + .006, 9, 11), c('#f4ead2', 0, 'bone'), b, C, R)
        if kind == 'winged':
            for sg in (1, -1):
                for i in range(3): m.mesh(pillow(leaf2(.09, .5 - .09 * i, 5, .5), .014, .1), c('#ffffff', -.05 * i, 'feather'), b, C + R @ A(sg * r[0] * 1.0, r[1] * .3 - .05 * i, 0), R @ frame(A(sg * (.35 + .3 * i), 1, -.35), A(sg, 0, .3)), W / .5)
        if kind == 'spartan':
            for i in range(13): t = lerp(-.35, 2.3, i / 12); dd = A(0, math.cos(t), -math.sin(t)); q = dd * vec(r); m.mesh(pillow(leaf2(.05, .3, 4, .5), .03, .1), a(0 if i % 2 else .12, 'feather'), b, C + R @ q, R @ frame(dd, A(1, 0, 0)), W / .5)
    elif kind == 'cap':
        C = u.head_c + up * u.hr[1] * .2; r = u.hr * 1.1; V, F = grid_sphere(6); V[:, 1] = np.maximum(V[:, 1], .02); m.mesh((V, F), a(), b, C, R, r); P = [(-.62, 0), (-.6, .5), (-.35, .82), (0, .92), (.35, .82), (.6, .5), (.62, 0)]; m.mesh(pillow(P, .05, .2, bend=lambda x, y: -.25 * x * x - .08 * y), a(-.22), b, C + R @ A(0, .06 * r[1], r[2] * .72), R @ rx(pi / 2), W * 1.2); m.mesh(grid_sphere(2), a(-.22), b, C + up * r[1], None, .07 * W * 1.4)
    elif kind == 'tophat': m.mesh(lathe([(0, .02), (W * 1.12, .0), (W * 1.12, -.035), (0, -.03)], 24), a(), b, T, R); m.mesh(lathe([(W * .66, 0), (W * .72, W * 1.0), (W * .69, W * 1.04), (0, W * 1.04)], 22), a(), b, T, R); ring(W * .68, .1 * W, .05 * W, c('#c8324a', 0, 'cloth'))
    elif kind == 'flame': flame(u, b, T - up * .05, up, W * 1.7, W * .52)
    elif kind == 'sprout':
        m.mesh(tube([(0, -.03, 0), (0, .12, 0), (.01, .24 * (1 + u.a), .01)], [.03, .022], 6, 6), c('#4f9a3a', 0, 'leaf'), b, T, R, s * u.k)
        for i in range(2 + round(u.a * 2)): t = i * pi / (1 + round(u.a * 2) * .5) + .25; leaf(u, b, T + up * .2 * (1 + u.a) * s * u.k, norm(A(math.cos(t), .55, math.sin(t))), .36 * s * u.k * (1 + .3 * u.a), .12 * s * u.k, c(col or 'accent', .12 * (i % 2), 'leaf'), up)
    elif kind == 'flower':
        for i in range(7): t = tau * i / 7; leaf(u, b, T + up * .08, norm(R @ A(math.cos(t), .35, math.sin(t))), W * .85, W * .27, c(col or 'accent', .1 * (i % 2), 'leaf'), up, curl=.1)
        m.mesh(grid_sphere(4), c('#ffd24a', 0, 'leaf'), b, T + up * .12, R, (W * .3, W * .2, W * .3))
    elif kind == 'laurel':
        for sg in (1, -1):
            for i in range(7): t = lerp(.35, 2.7, i / 6); o = u.head_c + up * u.hr[1] * .55 + R @ A(math.sin(t) * u.hr[0] * .92 * sg, 0, math.cos(t) * u.hr[2] * .92); leaf(u, b, o, norm(R @ A(-math.cos(t) * sg * -.6 + .5 * sg * math.sin(t), .75, math.sin(t) * .6 * -1 + .5 * math.cos(t))), .24 * W / .5, .07 * W / .5, c('#6cc04a', -.12 * (i % 2), 'leaf'), norm(R @ A(math.sin(t) * sg, 0, math.cos(t))))
        ringp = [(math.sin(t) * u.hr[0] * .95, 0, math.cos(t) * u.hr[2] * .95) for t in np.linspace(0, tau, 17)[:-1]]; m.mesh(tube(ringp, .02, 5, 28, closed=True), c('#d8a63a', 0, 'metal'), b, u.head_c + up * u.hr[1] * .53, R)
    elif kind == 'cloud':
        g = m.clay('hat', .05, 700); w0 = c('#ffffff')
        for (x, y, z, r) in ((-.55, .1, .1, .42), (.5, .08, .12, .4), (0, .3, .05, .55), (.1, .12, -.4, .45), (-.3, .2, -.3, .4), (0, .08, .45, .38)): g.ball(T + R @ (A(x, y + .1, z) * W), r * W, b, w0, .05)
    elif kind == 'nightcap': m.mesh(tube([(0, -.05, 0), (.08 * W, W * .6, -.05), (.6 * W, W * 1.0, -.1), (1.25 * W, W * .55, -.05), (1.4 * W, W * .05, 0)], lambda t: W * .84 * (1 - t) ** 1.05 + .02, 13, 15), lambda V: np.where((np.floor(V[:, 1] / (W * .22)) % 2 == 0), a(), a(.35)), b, T, R); m.mesh(grid_sphere(3), c('#ffffff', 0, 'fur'), b, T + R @ A(1.42 * W, 0, 0), None, .17 * W); ring(W * .82, -.02, .1 * W, c('#ffffff', 0, 'fur'))
    elif kind == 'crest':   # a fan of head feathers
        for i in range(5): t = lerp(-.55, .75, i / 4); m.mesh(pillow(leaf2(.075, .55 - .06 * abs(i - 1), 6, .6), .016, .09), c(col or 'accent', (.0, .2)[i % 2], 'feather') if i % 2 == 0 else c('#ffd24a', 0, 'feather'), b, T + R @ A(0, 0, -.28 * W * (t + .3)), R @ frame(A(0, 1, -t * 1.1), A(1, 0, .001)), W / .42)
    elif kind == 'mohawk':
        for i in range(6): t = lerp(-.7, 1.7, i / 5); dd = A(0, math.cos(t), -math.sin(t)); q, _ = u.m.hit(u.head_c + R @ dd * 2., -(R @ dd)); q = q if q is not None else T; m.mesh(spike(.3 * W * (1.3 - .5 * abs(t - .3)), .13 * W, 7, 3, .4, .5), a(.0, 'fur'), b, q - R @ dd * .04, R @ frame(dd, A(1, 0, 0)))
    elif kind == 'pumpkinlid': m.mesh(tube([(0, -.04, 0), (.02, .16, 0), (.12, .28, .02)], [.07, .045, .05], 7, 7), c('#5a8a3a', 0, 'wood'), b, T, R, W / .45); [leaf(u, b, T + up * .02, norm(R @ A(sg, .3, .3)), .3 * W / .45, .12 * W / .45, c('#4f9a3a', 0, 'leaf'), up) for sg in (1, -1)]
    elif kind == 'mushroom':
        C = u.head_c + up * u.hr[1] * .55; rr = W * 1.6; V, F = lathe([(0, W * 1.15), (rr * .35, W * 1.08), (rr * .7, W * .8), (rr * .93, W * .42), (rr, W * .12), (rr * .93, 0), (rr * .6, .04 * W), (0, .05 * W)], 26); m.mesh((V, F), lambda V: np.where(V[:, 1] < .1 * W, c('belly', -.05), a(0, 'gloss')), b, C, R)
        for (y, t, r) in ((.9, .5, .16), (.62, 1.7, .2), (.55, -.5, .19), (.8, 2.9, .15), (.45, 3.9, .19), (.5, 5.0, .17), (.35, .65, .13)): h_ = y * W * 1.1; w_ = rr * math.sqrt(max(0, 1 - (y / 1.05) ** 2)) * .98; dd = norm(A(math.sin(t) * w_, h_ * 1.4, math.cos(t) * w_)); m.mesh(grid_sphere(3), c(u.look.get('extra') and 'extra' or '#fff4dc'), b, C + R @ A(math.sin(t) * w_, h_, math.cos(t) * w_), R @ frame(dd), (r * W * 1.2, .05 * W, r * W * 1.2))
    elif kind == 'snakes':
        for i in range(9):
            t = tau * i / 9 + .2; dd = norm(R @ A(math.sin(t) * .85, .8, math.cos(t) * .55 - .15)); q, nn = m.hit(u.head_c + dd * 2, -dd); L = W * (.85 + .2 * (i % 3)); sd = norm(np.cross(dd, UP + .01)); P = [q - dd * .05, q + dd * L * .35 + sd * .08, q + dd * L * .7 - sd * .1 + UP * .04, q + dd * L * .85 + UP * .12 + u.head_f * .12]; sl = c(col or 'accent', (.0, .16, -.12)[i % 3], 'scales'); m.mesh(tube(P, [.062 * W * 2, .05 * W * 2, .038 * W * 2], 7, 10), sl, b); hp = P[-1] + u.head_f * .03; m.mesh(grid_sphere(3), sl, b, hp, frame(UP, norm(u.head_f + dd * .5)), (.12 * W, .09 * W, .16 * W))
            for sg in (1, -1): m.mesh(grid_sphere(1), c('#ffe14a', 0, 'gloss'), b, hp + norm(np.cross(UP, norm(u.head_f + dd * .5))) * sg * .085 * W + UP * .05 * W + norm(u.head_f + dd * .5) * .07 * W, None, .03 * W)
    elif kind == 'crescent':
        o = T + up * W * 1.0; oc = [(math.cos(t), math.sin(t)) for t in np.linspace(math.radians(40), math.radians(320), 22)]; a1 = math.atan2(.643, .766 - .42); ic = [(.42 + math.cos(t) * .73, math.sin(t) * .73) for t in np.linspace(tau - a1, a1, 16)[1:-1]]; m.mesh(pillow([(-y * W * .75, x * W * .75) for x, y in oc + ic], .05, .09), c('extra', 0), b, o, R, glow=True)
    elif kind == 'starcrown': hat(u, 'crown', s); [m.mesh(pillow(star2(5, .15 * W, .45), .02, .05), c('extra', 0), b, T + R @ (A(math.sin(t), 0, math.cos(t)) * W * .72 + A(0, .62 * W, 0)), R @ ry(t), glow=True) for t in np.linspace(0, tau, 7)[:-1]]
    elif kind == 'antenna':
        for sg in (1, -1): P = [(sg * .1, -.03, .05), (sg * .14, .22, .1), (sg * .3, .42, .2)]; m.mesh(tube(P, .018, 5, 8), c(INK), b, T, R, W / .45); m.mesh(grid_sphere(3), a(0, 'gloss'), b, T + R @ vec(P[-1]) * W / .45, None, .075 * W / .45)
    elif kind == 'feelers':   # feathery moth antennae
        for sg in (1, -1):
            C = curve([(sg * .08, -.03, .06), (sg * .2, .25, .14), (sg * .45, .42, .16), (sg * .62, .4, .12)], 9); m.mesh(tube(C, .016, 5, 9), a(-.1), b, T, R, W / .45)
            for i in range(2, 9): [m.mesh(tube([C[i], C[i] + A(sg * .04, e * .11 * (1 - (i - 5) ** 2 / 20), 0)], [.011, .004], 4, 2), a(.1), b, T, R, W / .45) for e in (1, -1)]
    elif kind == 'bulb': m.mesh(tube([(0, -.03, 0), (0, .2, .02), (.02, .36, .14)], .02, 5, 8), c('#8a94a4', 0, 'metal'), b, T, R, W / .45); m.mesh(grid_sphere(4), a(.2), b, T + R @ A(.02, .4, .16) * W / .45, None, .1 * W / .45, glow=True)
    elif kind == 'propeller': m.mesh(tube([(0, 0, 0), (0, .16, 0)], .022, 5, 3), c('#8a94a4', 0, 'metal'), b, T, R, W / .45); [m.mesh(pillow(leaf2(.07, .38, 6, .5), .014, .09), c(cc, 0, 'gloss'), b, T + up * .16 * W / .45, R @ ry(t) @ frame(A(0, .12, 1), UP), W / .45) for t, cc in ((0.6, '#ff4a5a'), (0.6 + pi, '#ffd24a'))]
    elif kind == 'flattop':
        g = m.clay('hat', .05, 800); h0 = a(0, 'fur'); C = u.head_c + up * u.hr[1] * .78; g.box(C, (u.hr[0] * 1.02, u.hr[1] * .24, u.hr[2] * 1.0), .07, b, h0, 0, R)
        for i in range(7): x = lerp(-.8, .8, i / 6); g.cone(C + R @ A(x * u.hr[0], -.1 * u.hr[1], u.hr[2] * .93), C + R @ A(x * u.hr[0], -(.42 if i % 2 else .28) * u.hr[1], u.hr[2] * .98), .1 * u.hr[0], .03, b, h0, .03)
    elif kind in ('slick', 'bob', 'mop', 'spikyhair', 'bun', 'longhair', 'beehive', 'wild', 'braids'):
        g = m.clay('hat', .045, 1300); hc = c(col or 'extra', 0, 'fur', '#2b2233'); C, r = u.head_c, u.hr; J = lambda x, y, z: C + R @ (A(x, y, z) * r)
        g.ball(J(0, .1, -.1), r * 1.07, b, hc, .03); g.shapes[-1].k = 0
        fy = {'slick': .5, 'bob': .42, 'mop': .4, 'longhair': .5, 'bun': .5, 'beehive': .52, 'spikyhair': .5, 'wild': .5, 'braids': .45}[kind]
        g._add(f_box(J(0, fy - 1.62, .95), r * A(1.2, 1.6, .98), .12, R), b, hc, .05, cut=True)   # open the face
        if kind == 'slick':   # combed back, with a widow's peak
            g.limb([J(0, .92, .62), J(0, .55, .97), J(0, .34, 1.02)], [.2 * W, .12 * W, .02], b, hc, .06, 6); [g.limb([J(sg * .3, .95, .45), J(sg * .72, .7, .45), J(sg * .96, .15, .25)], [.16 * W, .15 * W, .05 * W], b, hc, .06, 6) for sg in (1, -1)]; [g.limb([J(x, .98, .5), J(x * 1.1, 1.12, 0), J(x, .7, -.85)], [.1 * W, .13 * W, .06 * W], b, hc, .04, 7) for x in (-.4, 0, .4)]
        if kind == 'mop': [g.limb([J(x * .7, 1.0, .35), J(x, .75, .9), J(x * 1.08, .36 + .1 * abs(x), 1.0)], [.2 * W, .17 * W, .04 * W], b, hc, .03, 6) for x in (-.6, -.2, .22, .62)]
        if kind in ('spikyhair', 'wild'):
            for i in range(9 if kind == 'wild' else 6): t = tau * i / (9 if kind == 'wild' else 6) + .3; e = .75 if kind == 'wild' else .5; dd = norm(A(math.sin(t) * e, .9, math.cos(t) * e - .3)); g.cone(C + R @ (dd * r * .9), C + R @ (dd * r * (1.75 if kind == 'wild' else 1.6)), .22 * W, .015, b, hc, .05)
        if kind == 'bun': g.ball(J(0, 1.18, -.35), .42 * W, b, hc, .04)
        if kind == 'beehive':
            for i in range(4): g.ball(J(0, .85 + .34 * i, -.18 - .05 * i), (r[0] * (.95 - .14 * i), .3 * W, r[2] * (.92 - .14 * i)), b, hc, .035)
        if kind == 'longhair': [g.limb([J(sg * .75, .5, -.1), J(sg * 1.02, -.2, -.1), J(sg * .98, -.95, .05), J(sg * .85, -1.35, .15)], [.3 * W, .3 * W, .24 * W, .04 * W], b, hc, .08, 9) for sg in (1, -1)]; g.limb([J(0, .4, -.7), J(0, -.5, -.95), J(0, -1.3, -.8)], [.55 * W, .5 * W, .3 * W], b, hc, .1, 6)
        if kind == 'braids': [g.limb([J(sg * .92, -.05, .1), J(sg * 1.1, -.5, .15), J(sg * 1.05, -1.1, .3)], [.17 * W, .19 * W, .05 * W], b, hc, .03, 7) for sg in (1, -1)]
        if kind == 'bob': [g.limb([J(sg * .88, .45, .1), J(sg * 1.06, -.1, .15), J(sg * .92, -.55, .35)], [.25 * W, .26 * W, .08 * W], b, hc, .08, 6) for sg in (1, -1)]; g.limb([J(-.6, .78, .7), J(0, .62, 1.0), J(.55, .72, .75)], [.15 * W, .17 * W, .1 * W], b, hc, .05, 7)
    elif kind in ('hood', 'cowl'):
        g = m.clay('hat', .05, 1500); hc = a(); C, r = u.head_c, u.hr; J = lambda x, y, z: C + R @ (A(x, y, z) * r); g.ball(J(0, .08, -.12), r * 1.2, b, hc, 0); g.cone(J(0, 1.0, -.3), J(0, 1.35 if kind == 'hood' else 1.15, -.95), .4 * W, .04, b, hc, .15); g._add(f_ball(J(0, -.08, .85), r * A(.86, .92, .95), R), b, hc, .06, cut=True); g.ball(J(0, -.75, -.05), r * A(1.25, .45, 1.15), b, hc, .12)

# ====================================================================== clothes and body extras
def ring_pts(u, at, r, tilt=0., n=16, squash=1.): c_ = vec(at); return [c_ + A(math.sin(t) * r[0], math.cos(t) * r[1] * -tilt, math.cos(t) * r[1] * squash) for t in np.linspace(0, tau, n + 1)[:-1]]
LIMBS = ('arm', 'hand', 'leg', 'foot', 'wing', 'tail', 'ear')
def wrap(u, at, axis, th, slot, bone, R0=1.2, n=18, off=0., flat=1., only=None, seg=32):
    """a band that hugs the skin all the way round `at`, never round arms, wings, a tail or a coil beside it"""
    skip = tuple(x for x in LIMBS if not (isinstance(bone, str) and bone.startswith(x)))
    ax = norm(axis); e1 = norm(np.cross(ax, A(1, 0, 0.001)) if abs(ax[0]) < .9 else np.cross(ax, UP)); e2 = np.cross(ax, e1); P = []
    for t in np.linspace(0, tau, n + 1)[:-1]:
        d = e1 * math.cos(t) + e2 * math.sin(t); q = u.m.exit(at, d, only, skip, R0 * u.k)
        if q is None: q, nn = u.m.hit(vec(at) + d * R0 * u.k, -d, only)
        P.append((q if q is not None and np.linalg.norm(q - vec(at)) < R0 * u.k else vec(at) + d * .1) + d * off)
    for _ in range(3):   # cloth and metal bridge small dips instead of dropping into them
        L = np.array(P) - vec(at); r_ = np.linalg.norm(L, axis=1); rr = np.maximum(r_, (np.roll(r_, 1) + np.roll(r_, -1)) / 2); P = [vec(at) + v * (x / max(1e-6, y)) for v, x, y in zip(L, rr, r_)]
    u.m.mesh(tube(P, th, 7, seg, closed=True, flat=1., up=ax if flat != 1. else None) if flat == 1. else _flatband(P, th, flat, ax, seg), slot, bone); return np.array(P)
def _flatband(P, th, flat, ax, seg):
    V, F = tube(P, th, 7, seg, closed=True); c_ = np.mean(P, 0); h = (V - c_) @ ax; near = np.array([np.argmin(((np.array(P) - v) ** 2).sum(1)) for v in V]); hp = ((np.array(P) - c_) @ ax)[near]; return V + ((h - hp) * (flat - 1))[:, None] * ax, F
def scarf(u, col='extra', tails=True):
    c = u.c; sl = c(col, 0, 'cloth', '#e8402a'); at, ax = u.neck; P = wrap(u, at, ax, .075 * u.k, sl, u.neck_bone, off=.02, flat=1.25)
    if tails: q = P[np.argmax(P @ (u.head_f * .8 + A(.5, 0, 0)))]; u.m.mesh(pillow([(-.08, .04), (.08, .04), (.11, -.3), (.09, -.36), (.03, -.32), (-.02, -.37), (-.08, -.33), (-.1, -.3)], .03, .06), lambda V: np.where((V[:, 1] < -.2) & (V[:, 1] > -.27), c(col, .35, 'cloth', '#e8402a'), sl), u.neck_bone, q + u.head_f * .05, frame(A(-.15, 1, -.1), u.head_f), min(u.k * (1 + .3 * u.a), max(.35, q[1] / .4)))
def collar(u, kind='band', col='accent', tag=None):
    c = u.c; at, ax = u.neck
    if kind == 'band': wrap(u, at, ax, .045 * u.k, c(col, 0, 'metal' if tag == 'gold' else 'cloth'), u.neck_bone, off=.012, flat=1.5)
    elif kind == 'spiked':
        P = wrap(u, at, ax, .05 * u.k, c(col, 0, 'cloth'), u.neck_bone, off=.015, flat=1.5); ce = P.mean(0)
        for q in P[::2]: d = norm(q - ce); u.m.mesh(spike(.13 * u.k, .04 * u.k, 6, 2), c('#dfe4ec', 0, 'metal'), u.neck_bone, q + d * .02, frame(d))
    elif kind == 'egypt':   # a broad jewelled collar
        for i, (dy, cc) in enumerate(((0, col), (-.07, 'extra' if u.look.get('extra') else '#2b8ad9'), (-.14, col), (-.21, '#c8402a'))): wrap(u, vec(at) + norm(ax) * dy * u.k, ax, .042 * u.k, c(cc, 0, 'metal' if i % 2 == 0 else 'gloss'), u.neck_bone, off=.012 + .012 * i, flat=1.)
    elif kind == 'vampire':   # the tall flared collar
        k = u.k; at = vec(at); bw, dep = u.neck_r * 1.05, u.neck_r; ts = np.linspace(-2.45, 2.45, 13); H = u.hr[1] * (.85 + .3 * u.a); G = [[at + A(math.sin(t) * (bw + w * .55 * H), -.03 + H * w * (.55 + .45 * abs(math.sin(t * .62)) ** 2), -math.cos(t) * (dep + w * .42 * H)) for t in ts] for w in np.linspace(0, 1, 5)]; V, F = sheet(G, .03); n = len(V) // 2; Nn = np.cross(G[1][6] - G[0][6], G[0][7] - G[0][6]); inner = (np.arange(len(V)) < n) if Nn[2] > 0 else (np.arange(len(V)) >= n); u.m.mesh((V, F), np.where(inner, c(col, 0, 'cloth'), c('extra', 0, 'cloth', '#1a1222')), u.neck_bone)
def cape(u, col='extra', lining='accent', L=None, w=1.):
    c = u.c; at = vec(u.neck[0]); k = u.k; H = L or max(.2, at[1] - .1); b = u.m.bone('cape', at - u.head_f * .1, u.neck_bone); ts = np.linspace(-1.35, 1.35, 13); G = []; r0 = u.neck_r * 1.1
    for v in np.linspace(0, 1, 8): G.append([at + A(math.sin(t) * (r0 + (u.girth * 1.15 * w + .16 * k) * v ** .7), -.02 - H * v + .03 * math.cos(t * 7) * v, -math.cos(t) * (r0 + (u.girth * .95 + .3 * k) * v ** .8) - .03 * math.cos(t * 7) * v) for t in ts])
    V, F = sheet(G, .035); n = len(V) // 2; Nn = np.cross(G[1][6] - G[0][6], G[0][7] - G[0][6]); front = (np.arange(len(V)) < n) if Nn[2] > 0 else (np.arange(len(V)) >= n); vv = np.tile(np.repeat(np.linspace(0, 1, 8), 13), 2); u.m.mesh((V, F), np.where(front, c(lining, 0, 'cloth'), c(col, 0, 'cloth', '#2a1a3a')), [(u.neck_bone, 1 - vv), (b, vv)])
def bowtie(u, col='extra', s=1.):
    at, ax = u.neck; q, n = u.m.hit(vec(at) + u.head_f * 1.2 * u.k, -u.head_f); c = u.c; k = u.k * s; u.m.pair(pillow([(0, .035), (.17, .11), (.2, 0), (.17, -.11), (0, -.035)], .05, .05), c(col, 0, 'cloth', '#e8402a'), u.neck_bone, q + n * .03, frame(UP, n), k); u.m.mesh(grid_sphere(2), c(col, -.2, 'cloth', '#e8402a'), u.neck_bone, q + n * .05, None, .05 * k)
def gem(u, where='brow', col='extra', s=1.):
    c = u.c; p, n = u.head_hit(0, 42) if where == 'brow' else u.m.hit(vec(u.chest) + u.head_f * 2, -u.head_f); k = u.k * s; R = frame(u.head_up, n); u.m.mesh(gem_mesh(.075, .12), c(col, 0, 'gloss', '#5af0d0'), u.head_bone if where == 'brow' else u.neck_bone, p + n * .01, R, (k, k, k * .7), flat=True)
    if where != 'brow': u.m.mesh(tube([(math.cos(t) * .095, math.sin(t) * .13, 0) for t in np.linspace(0, tau, 13)[:-1]], .018, 5, 24, closed=True), c('#ffc93a', 0, 'metal'), u.neck_bone, p + n * .005, R, k)
def gem_mesh(r, h): return lathe([(0, -h), (r, 0), (0, h * .85)], 6)
def glasses(u, kind='round', col=None, yaw=30, pitch=6, r=.17):
    c = u.c; k = u.hr[0] / .5; fr = c(col or INK, 0, 'metal'); pts = []; r *= k
    for s in (1, -1):
        p, n = u.head_hit(yaw * s, pitch); n = norm(n + u.head_f * .8); R = frame(u.head_up, n); o = p + n * .07 * k; pts.append(o + R @ A(-s * r, 0, 0)); u.m.mesh(tube([(math.cos(t) * r, math.sin(t) * r, 0) for t in np.linspace(0, tau, 13)[:-1]], .02 * k, 5, 26, closed=True), fr, u.head_bone, o, R)
        if kind == 'shades': u.m.mesh(lathe([(0, .012), (r, .008), (r, -.008), (0, -.012)], 18), c('#15121c', 0, 'gloss'), u.head_bone, o, R @ rx(pi / 2)); u.m.mesh(tube([(-r * .45, r * .1, .02), (-r * .05, r * .5, .02)], .018, 4, 3), c('#ffffff'), u.head_bone, o, R)
        if kind == 'goggles': u.m.mesh(lathe([(0, .02), (r * .9, .016), (r * .9, -.05), (0, -.05)], 18), c('#7ad0ff', 0, 'gloss'), u.head_bone, o, R @ rx(pi / 2))
        q, nn = u.head_hit(s * 88, pitch + 4); u.m.mesh(tube([o + R @ A(s * r, 0, 0), q + nn * .02], .014 * k, 4, 4), fr, u.head_bone)
    u.m.mesh(tube([pts[0], (pts[0] + pts[1]) / 2 + u.head_up * .025 * k, pts[1]], .017 * k, 5, 5), fr, u.head_bone)
def mane(u, col=None, s=1., n=16, layers=2, L=.42):
    """a lion's mane: soft locks all round the face"""
    c = u.c; g = u.m.clay('mane', .05, 1500 + int(500 * u.a)); r = u.hr; k = s * (1 + .3 * u.a)
    g.ball(u.head_c - u.head_f * r[2] * .45, r * A(1.12, 1.1, .75), u.head_bone, c(col or 'accent', 0, 'fur'), 0)
    for la in range(layers):
        for i in range(n):
            t = tau * (i + .5 * la) / n; dd = A(math.sin(t), math.cos(t), 0); o = u.head_c + u.head_R @ (dd * r * .85 + A(0, 0, r[2] * (.12 - .5 * la))); LL = L * k * (1 + .2 * math.cos(t * 3 + la)) * (r[0] / .5) * (1.25 if math.cos(t) < -.3 else 1); d2 = norm(u.head_R @ (dd + A(0, 0, -.35 - .25 * la))); g.limb([o, o + d2 * LL * .55 + A(0, .02, 0), o + d2 * LL + A(0, -.05, 0)], [.15 * k * r[0] / .5, .12 * k * r[0] / .5, .015], u.head_bone, c(col or 'accent', (.0, -.16)[la], 'fur'), .02, 5)
def ruff(u, col=None, s=1., n=11):
    """a fluffy collar of fur round the neck and chest"""
    c = u.c; at, ax = vec(u.neck[0]), norm(u.neck[1]); e1 = norm(u.head_f - ax * (u.head_f @ ax)); e2 = np.cross(ax, e1); sl = c(col, 0, 'fur') if col else c('body_c', .3, 'fur'); r = u.neck_r * 1.0; k = u.k * s * (1 + .4 * u.a)
    for i in range(n): t = tau * i / n; d = e1 * math.cos(t) + e2 * math.sin(t); f = .75 + .35 * max(0, math.cos(t)); u.body.limb([at + d * r * .8, at + d * (r + .06 * k) - ax * .12 * k, at + d * (r + .03 * k) - ax * .34 * k * f], [.11 * k, .1 * k, .012], u.neck_bone, sl, .03, 5)
def beard(u, kind='full', col='#ffffff', s=1.):
    c = u.c; g = u.m.clay('beard', .05, 700); sl = c(col, 0, 'fur'); r = u.hr; J = lambda x, y, z: u.head_c + u.head_R @ (A(x, y, z) * r); W = r[0]; L = s * (1 + .5 * u.a)
    if kind in ('full', 'long'):
        LL = (1.3 if kind == 'full' else 2.0) * L
        for x in (-.75, -.42, 0, .42, .75): g.limb([J(x, -.32, .72 * math.sqrt(max(.1, 1 - x * x * .8)) + .22), J(x * .85, -.6 - .22 * LL, .95), J(x * .35, -.5 - .62 * LL * (1 - .45 * abs(x)), .85)], [.24 * W, .25 * W, .03], u.jaw_bone, sl, .04, 6)
    if kind == 'goatee': g.limb([J(0, -.55, .75), J(0, -.95, .85), J(0, -1.3 * L, .75)], [.13 * W, .14 * W, .015], u.jaw_bone, sl, .03, 5)
    if kind in ('full', 'long', 'moustache'): [g.limb([J(sg * .05, -.18, 1.0), J(sg * .3, -.24, .98), J(sg * .62, -.12 if kind == 'moustache' else -.34, .82)], [.12 * W, .14 * W, .02], u.jaw_bone, sl, .03, 6) for sg in (1, -1)]
def mask(u, col='#f8f4ea'):
    """a white half mask over one side of the face"""
    p, n = u.head_hit(28, 6); w, h = u.hr[0] * .62, u.hr[1] * .66; P = [(-w * .7, h * .75), (0, h * .95), (w * .8, h * .7), (w * .95, 0), (w * .5, -h * .75), (0, -h * .85), (-w * .35, -h * .35), (-w * .62, 0)]; decal(u, p, n, poly_r(P), u.c(col, 0, 'gloss'), u.head_bone, u.head_up, off=.035, rings=4, segs=30); decal(u, p, n, poly_r([(x * 1.06, y * 1.06) for x, y in P]), u.c('#cfc6b4'), u.head_bone, u.head_up, off=.02, rings=4, segs=30)
def armour(u, col='#c4ccd8', trim='accent'):
    """shoulder plates and a belt for final forms"""
    c = u.c; me = c(col, 0, 'metal'); tr = c(trim, 0, 'metal')
    for S, (p, b) in u.shoulders.items():
        s = 1 if S == 'L' else -1; d = norm(A(s * .9, .75, 0)); r = u.sh_r * 1.5; V, F = grid_sphere(5); V[:, 1] = np.maximum(V[:, 1], -.12); u.m.mesh((V, F), me, b, p + d * r * .22, frame(d), (r, r * .8, r)); u.m.mesh(tube([(math.cos(t) * r, -.12 * r, math.sin(t) * r) for t in np.linspace(0, tau, 13)[:-1]], .028 * u.k, 5, 22, closed=True), tr, b, p + d * r * .22, frame(d)); u.m.mesh(spike(.22 * u.k, .07 * u.k, 7, 3), tr, b, p + d * r * .85, frame(d))
def aura(u, col='accent'):
    c = u.c; R_ = max(.85, u.girth * 1.9); u.m.bone('orbit', (0, .3, 0), 'root')
    for i in range(6): t = tau * i / 6; u.m.mesh(gem_mesh(.05, .1), c(col, .55), 'orbit', A(math.cos(t) * R_, .28 + .12 * (i % 2), math.sin(t) * R_), None, 1 + .3 * (i % 2), glow=True)
    u.m.mesh(tube([(math.cos(t) * R_, .05, math.sin(t) * R_) for t in np.linspace(0, tau, 25)[:-1]], .016, 4, 48, closed=True), c(col, .45), 'orbit', glow=True)
def crystals(u, col='accent', n=4, s=1., bone=None):
    """crystals growing out of the back"""
    c = u.c; bk = u.back
    for i in range(min(n, len(bk))):
        p, d, b, k = bk[int(i * len(bk) / n)]
        for (dx, L, r) in ((0, .42, .1), (.13, .28, .07), (-.13, .24, .065)): dd = norm(d + A(dx * 3.2, 0, .1 * (i % 2) - .1)); u.m.mesh(lathe([(r * .75, -.05), (r, L * .6), (0, L)], 6), c(col, .1 * (dx != 0), 'gloss'), b, p + A(dx, -.03, 0) * u.k, frame(dd), k * s * u.k * (1 + .4 * u.a), flat=True)
def dorsal(u, col='accent', s=1., kind='spike'):
    """spikes (or a fin, or plates) down the back"""
    c = u.c
    for i, (p, d, b, k) in enumerate(u.back):
        kk = k * s * u.k * (1 + .5 * u.a)
        if kind == 'spike': u.m.mesh(spike(.26 * kk, .085 * kk, 7, 3, .35, .55), c(col, 0, 'bone'), b, p - d * .03, frame(d, A(1, 0, .001)))
        elif kind == 'plate': u.m.mesh(pillow([(-.03, -.04), (-.13, .06), (-.12, .18), (0, .34), (.12, .18), (.13, .06), (.03, -.04)], .03, .08), c(col, 0, 'bone'), b, p - d * .02, frame(d, A(1, 0, .001)), kk * 1.15)
        elif kind == 'tuft': u.m.mesh(spike(.3 * kk, .11 * kk, 6, 3, .8, .6), c(col, 0, 'fur'), b, p - d * .04, frame(norm(d - u.fwd * .4), A(1, 0, .001)))
        elif kind == 'leaf': leaf(u, b, p, norm(d + A(.6 * (1 if i % 2 else -1), 0, -.2)), .34 * kk, .11 * kk, c(col, .1 * (i % 2), 'leaf'), d)
def claws(u, col='#f4eddc', s=1.):
    c = u.c
    for p, f, b, r in u.toes:
        for k in (-1, 0, 1): d = norm(f + A(0, -.28, 0) + np.cross(UP, f) * k * .35); u.m.mesh(spike(.13 * s * r / .13, .038 * s * r / .13, 6, 3, .2), c(col, 0, 'bone'), b, p + f * r * .82 + np.cross(UP, f) * k * r * .55 - UP * r * .1, frame(d, UP))
