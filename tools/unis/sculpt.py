"""
UNIS — the sculpting kit behind tools/unis/make_unis.py (docs/MODELS.md).

A Uni is modelled like clay. A Clay group is a list of soft shapes (balls,
limbs, boxes, rings) that melt into each other; the group is turned into one
seamless skin, then thinned out to a triangle budget. Everything a vertex needs
is worked out from the shapes themselves: which bones move it (nearby shapes),
its colour (nearest shape, then the painted markings), and how much light
reaches it (creases go darker). Hard or thin things (claws, wings, hats, eyes)
are added as plain meshes.

Space: y up, the Uni faces +z, feet at y = 0, about 2.2 units tall.
"""
import json, math, struct
import numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import Delaunay
import fast_simplification

A = lambda *v: np.array(v, dtype=np.float64)
UP, FWD, RIGHT = A(0, 1, 0), A(0, 0, 1), A(1, 0, 0)
pi, tau = math.pi, 2 * math.pi
def norm(v): v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-9 else v
def lerp(a, b, t): return a + (b - a) * t
def smooth01(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)
def vec(v): return np.asarray(v, dtype=np.float64)
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def frame(y, z=FWD):
    """rotation matrix whose +Y is y and whose +Z leans towards z"""
    y = norm(y); z = vec(z) - y * np.dot(y, z)
    if np.linalg.norm(z) < 1e-4: z = A(1, 0, 0) - y * y[0]
    if np.linalg.norm(z) < 1e-4: z = A(0, 0, 1) - y * y[2]
    z = norm(z); return np.stack([np.cross(y, z), y, z], axis=1)
def mirror(p): p = np.array(p, float); p[..., 0] *= -1; return p

# ---------------------------------------------------------------- materials
# surface feel per colour slot; the game's shader (js/models.js, uniMat) draws them
MATS = dict(skin=0, fur=1, scales=2, feather=3, stone=4, wood=5, metal=6, gloss=7, pixel=8, cloth=9, leaf=10, bone=11)

class Palette:
    """colour slots: [source, shade, fallback, material]. source = a colour of the Uni's look
    (body_c belly accent extra eye), '#hex', or 'a>b:0.4' (40% of the way from a to b)."""
    def __init__(self): self.slots, self.idx = [], {}
    def __call__(self, src, shade=0., mat='skin', fb=None):
        key = (src, round(shade, 3), mat, fb)
        if key not in self.idx: self.idx[key] = len(self.slots); self.slots.append([src, round(shade, 3), fb, MATS[mat]])
        return self.idx[key]

# ---------------------------------------------------------------- soft shapes
def smin(a, b, k):
    if k <= 1e-6: return np.minimum(a, b)
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

class Shape:
    def __init__(s, f, lo, hi, bone, slot, k, cut=False, tag=''): s.f, s.lo, s.hi, s.bone, s.slot, s.k, s.cut, s.tag = f, vec(lo), vec(hi), bone, slot, k, cut, tag

def f_ball(c, r, R=None):
    c = vec(c); r = np.array([r] * 3, float) if np.isscalar(r) else vec(r)
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        k0 = np.sqrt(((q / r) ** 2).sum(1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(1))
        return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
    m = r.max(); return f, c - m, c + m
def f_cone(a, b, ra, rb):
    a, b = vec(a), vec(b); ba = b - a; L2 = max(1e-9, ba @ ba)
    def f(P):
        pa = P - a; h = np.clip(pa @ ba / L2, 0, 1); return np.sqrt(((pa - h[:, None] * ba) ** 2).sum(1)) - (ra + (rb - ra) * h)
    m = max(ra, rb); return f, np.minimum(a, b) - m, np.maximum(a, b) + m
def f_box(c, half, rnd, R=None, taper=0.):
    c, half = vec(c), vec(half); rnd = min(rnd, half.min() * .98)
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        if taper: k = 1 - taper * np.clip(q[:, 1] / half[1], -1, 1); q = q / np.stack([k, np.ones_like(k), k], 1)
        d = np.abs(q) - half + rnd; return np.sqrt((np.maximum(d, 0) ** 2).sum(1)) + np.minimum(d.max(1), 0) - rnd
    m = np.linalg.norm(half); return f, c - m, c + m
def f_ring(c, axis, R_, r, sq=1.):
    c, ax = vec(c), norm(axis)
    def f(P):
        q = P - c; h = q @ ax; w = np.sqrt(np.maximum(0, (q * q).sum(1) - h * h)); return np.sqrt((w - R_) ** 2 + (h / sq) ** 2) - r
    m = R_ + r * max(1, sq); return f, c - m, c + m
def f_cyl(a, b, ra, rb, rnd=.03):
    """capped (tapered) cylinder with rounded rims"""
    a, b = vec(a), vec(b); L = np.linalg.norm(b - a); ax = (b - a) / L
    def f(P):
        q = P - a; h = q @ ax; w = np.sqrt(np.maximum(0, (q * q).sum(1) - h * h)); t = np.clip(h / L, 0, 1)
        dx = w - (ra + (rb - ra) * t) + rnd; dy = np.abs(h - L / 2) - L / 2 + rnd
        return np.sqrt(np.maximum(dx, 0) ** 2 + np.maximum(dy, 0) ** 2) + np.minimum(np.maximum(dx, dy), 0) - rnd
    m = max(ra, rb) + .02; return f, np.minimum(a, b) - m, np.maximum(a, b) + m

def curve(pts, n):
    """smooth curve (Catmull-Rom) through pts, n samples"""
    P = [vec(p) for p in pts]
    if len(P) == 2: return np.array([lerp(P[0], P[1], i / (n - 1)) for i in range(n)])
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; S = len(P) - 3; out = []
    for i in range(n):
        u = i / (n - 1) * S; k = min(int(u), S - 1); t = u - k; a, b, c, d = P[k:k + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)

class Clay:
    """one seamless piece of clay"""
    def __init__(g, m, name, res, tris, soft=.05): g.m, g.name, g.res, g.tris, g.soft, g.shapes, g.paints = m, name, res, tris, soft, [], []
    def _add(g, fb, bone, slot, k, cut=False, tag=''): f, lo, hi = fb; g.shapes.append(Shape(f, lo, hi, bone, slot, k, cut, tag)); return g
    def ball(g, c, r, bone, slot, k=.12, R=None, **o): return g._add(f_ball(c, r, R), bone, slot, k, **o)
    def cone(g, a, b, ra, rb, bone, slot, k=.08, **o): return g._add(f_cone(a, b, ra, rb), bone, slot, k, **o)
    def box(g, c, half, rnd, bone, slot, k=.08, R=None, taper=0., **o): return g._add(f_box(c, half, rnd, R, taper), bone, slot, k, **o)
    def ring(g, c, axis, R_, r, bone, slot, k=.04, sq=1., **o): return g._add(f_ring(c, axis, R_, r, sq), bone, slot, k, **o)
    def cyl(g, a, b, ra, rb, bone, slot, k=.04, rnd=.03, **o): return g._add(f_cyl(a, b, ra, rb, rnd), bone, slot, k, **o)
    def limb(g, pts, rad, bones, slot, k=.08, n=None, slots=None, k0=None):
        """a smooth tapering limb. bones: one name, or a list spread evenly along it"""
        n = n or max(3, len(pts) * 3 - 2); C = curve(pts, n); rs = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rad)), rad)
        bl = [bones] if isinstance(bones, str) else list(bones)
        for i in range(n - 1):
            b = bl[min(len(bl) - 1, int((i + .5) / (n - 1) * len(bl)))]
            s = slot if slots is None else slots[min(len(slots) - 1, int((i + .5) / (n - 1) * len(slots)))]
            g.cone(C[i], C[i + 1], rs[i], rs[i + 1], b, s, (k0 if k0 is not None else k) if i == 0 else min(k, .5 * min(rs[i], rs[i + 1]) + .01))
        return C
    def paint(g, fn, slot, on=None):
        """colour markings: fn(P) -> signed distance (< 0 inside). on: only over these slots"""
        g.paints.append((fn, slot, None if on is None else set([on] if np.isscalar(on) else on))); return g
    # ---- fields
    def field(g, P, skip=()):
        """skip: leave out what hangs on these bones ('arm', 'tail' ...)"""
        d = np.full(len(P), 9.)
        for s in g.shapes:
            if skip and isinstance(s.bone, str) and s.bone.startswith(skip): continue
            pad = max(.35, s.k * 2)
            ii = np.nonzero(((P > s.lo - pad) & (P < s.hi + pad)).all(1))[0] if len(P) > 400 else np.arange(len(P))
            if not len(ii): continue
            di = s.f(P[ii]); a = d[ii]
            d[ii] = -smin(-a, di, s.k) if s.cut else smin(a, di, s.k)
        return d
    def bounds(g):
        S = [s for s in g.shapes if not s.cut]; return np.min([s.lo for s in S], 0) - .12, np.max([s.hi for s in S], 0) + .12

def grad(field, P, h=.004):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float); g = np.zeros_like(P)
    for kk in k: g += kk * field(P + kk * h)[:, None]
    return g / np.maximum(1e-9, np.linalg.norm(g, axis=1))[:, None]

def polygonise(field, lo, hi, res):
    """marching cubes, only looking closely where the surface is"""
    B = 6; step = res * B; n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i] + 1) * step for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    # sample the block centres
    cen = np.stack(np.meshgrid(*[a[:-1] + step / 2 for a in ax], indexing='ij'), -1).reshape(-1, 3)
    dc = field(cen).reshape(n); act = np.abs(dc) < step * 1.25
    N = n * B + 1; vol = np.repeat(np.repeat(np.repeat(np.where(dc < 0, -step, step), B, 0), B, 1), B, 2)
    vol = np.pad(vol, ((0, 1),) * 3, mode='edge').astype(np.float64)
    mask = np.repeat(np.repeat(np.repeat(act, B, 0), B, 1), B, 2); mask = np.pad(mask, ((0, 1),) * 3)
    for a in range(3): mask |= np.roll(mask, 1, a)
    ii = np.argwhere(mask); vol[tuple(ii.T)] = field(lo + ii * res)
    v, f, _, _ = marching_cubes(vol, 0.); return lo + v * res, f

def orient(V, F, field):
    c = V[F].mean(1); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); g = grad(field, c)
    return F[:, ::-1] if ((fn * g).sum(1) < 0).mean() > .5 else F

def split_edges(V, F, mark):
    """split every marked edge at its middle (keeps the mesh closed). mark(edges Nx2) -> bool"""
    E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); ue, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1)
    mk = mark(ue); idx = np.full(len(ue), -1); idx[mk] = len(V) + np.arange(mk.sum())
    V2 = np.concatenate([V, V[ue[mk]].mean(1)]); m = idx[inv].reshape(3, -1).T; out = []
    for (a, b, c), (x, y, z) in zip(F, m):
        k = (x >= 0) + (y >= 0) + (z >= 0)
        if k == 0: out.append((a, b, c))
        elif k == 3: out += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
        else:
            if k == 1:
                while x < 0: a, b, c, x, y, z = b, c, a, y, z, x
                out += [(a, x, c), (x, b, c)]
            else:
                while z >= 0: a, b, c, x, y, z = b, c, a, y, z, x
                out += [(x, b, y), (a, x, y), (a, y, c)]
    return V2, np.array(out)

# ---------------------------------------------------------------- plain meshes (verts, faces)
def grid_sphere(n=4, p=2.):
    """cube sphere: even little quads"""
    V, F, key = [], [], {}
    def vid(v):
        k = tuple(np.round(v, 5))
        if k not in key: key[k] = len(V); V.append(v)
        return key[k]
    for a in range(3):
        for s in (1, -1):
            nn = np.zeros(3); nn[a] = s; u = np.zeros(3); u[(a + 1) % 3] = 1; w = np.cross(nn, u)
            g = [[vid(nn + u * (2 * i / n - 1) + w * (2 * j / n - 1)) for j in range(n + 1)] for i in range(n + 1)]
            for i in range(n):
                for j in range(n): F += [(g[i][j], g[i + 1][j], g[i + 1][j + 1]), (g[i][j], g[i + 1][j + 1], g[i][j + 1])]
    V = np.tan(np.array(V) * pi / 4); V = V / (np.abs(V) ** p).sum(1)[:, None] ** (1 / p); return outward(V, np.array(F))
def outward(V, F):
    V, F = np.asarray(V, float), np.asarray(F); c = V.mean(0); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    return V, (F[:, ::-1] if ((V[F].mean(1) - c) * fn).sum() < 0 else F)
def tube(pts, rad, n=8, samples=None, flat=1., closed=False, up=None, twist=0.):
    """tube along a smooth curve; rad: number, list or fn(t). flat squashes it along `up`"""
    if closed:
        P = [vec(p) for p in pts]; P = P + P[:3]; S = samples or len(pts) * 3; full = curve([P[-4]] + P if False else P, 400)
        m = len(pts); C = []
        for i in range(S):
            u = i / S * m; k = int(u); t = u - k; a, b, c, d = (vec(pts[(k + j - 1) % m]) for j in range(4))
            C.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        C = np.array(C)
    else: S = samples or max(4, len(pts) * 3); C = curve(pts, S)
    rf = rad if callable(rad) else ((lambda t: rad) if np.isscalar(rad) else (lambda t: float(np.interp(t, np.linspace(0, 1, len(rad)), rad))))
    T = np.array([norm(C[(i + 1) % S if closed else min(S - 1, i + 1)] - C[(i - 1) % S if closed else max(0, i - 1)]) for i in range(S)])
    h = vec(up) if up is not None else (UP if abs(T[0][1]) < .9 else RIGHT); nr = norm(h - T[0] * (T[0] @ h)); V, F, rings = [], [], []
    for i in range(S):
        nr = norm((h if up is not None else nr) - T[i] * (T[i] @ (h if up is not None else nr))); bn = np.cross(T[i], nr); t = i / (S - 1 if not closed else S); r = rf(t)
        if r < 1e-4 and not closed: rings.append([len(V)]); V.append(C[i]); continue
        ring = []
        for j in range(n): a = tau * j / n + twist * t; ring.append(len(V)); V.append(C[i] + nr * math.cos(a) * r * flat + bn * math.sin(a) * r)
        rings.append(ring)
    for i in range(S if closed else S - 1):
        X, Y = rings[i], rings[(i + 1) % S]
        if len(X) == 1 and len(Y) == 1: continue
        for j in range(n):
            k = (j + 1) % n
            if len(X) == 1: F.append((X[0], Y[j], Y[k]))
            elif len(Y) == 1: F.append((X[j], Y[0], X[k]))
            else: F += [(X[j], Y[j], Y[k]), (X[j], Y[k], X[k])]
    if not closed:
        for e, sg in ((0, -1), (S - 1, 1)):
            R = rings[e]
            if len(R) == 1: continue
            tip = len(V); V.append(C[e] + T[e] * sg * rf(0 if e == 0 else 1) * .6)
            for j in range(n): F.append((R[j], R[(j + 1) % n], tip) if sg < 0 else (R[(j + 1) % n], R[j], tip))
        V, F = np.array(V), np.array(F)
        # winding: compare with the direction away from the centre line
        fc = V[F].mean(1); near = C[np.argmin(((fc[:, None] - C[None]) ** 2).sum(2), 1)]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        return V, (F[:, ::-1] if ((fc - near) * fn).sum() < 0 else F)
    V, F = np.array(V), np.array(F); fc = V[F].mean(1); near = C[np.argmin(((fc[:, None] - C[None]) ** 2).sum(2), 1)]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    return V, (F[:, ::-1] if ((fc - near) * fn).sum() < 0 else F)
def spike(L, r, n=8, seg=4, bend=0., flat=1., curve_p=1.):
    """a cone standing on the origin along +y, leaning by bend towards -z"""
    pts = [(0, L * t, -bend * L * t * t) for t in np.linspace(0, 1, seg + 1)]
    return tube(pts, lambda t: r * (1 - t) ** curve_p + .0 * t if t < .999 else 0, n, seg + 1, flat)
def lathe(prof, n=18):
    """spin a profile [(radius, y) ...] round the y axis"""
    V, F, R = [], [], []
    for r, y in prof:
        if r < 1e-4: R.append([len(V)]); V.append((0, y, 0)); continue
        R.append([len(V) + j for j in range(n)]); V += [(math.sin(tau * j / n) * r, y, math.cos(tau * j / n) * r) for j in range(n)]
    for X, Y in zip(R, R[1:]):
        for j in range(n):
            k = (j + 1) % n
            if len(X) == 1 and len(Y) == 1: continue
            if len(X) == 1: F.append((X[0], Y[k], Y[j]))
            elif len(Y) == 1: F.append((X[j], X[k], Y[0]))
            else: F += [(X[j], X[k], Y[k]), (X[j], Y[k], Y[j])]
    return np.array(V, float), np.array(F)
def resample(poly, step):
    out = []; P = [vec(p) for p in poly]
    for a, b in zip(P, P[1:] + P[:1]):
        k = max(1, int(round(np.linalg.norm(b - a) / step))); out += [lerp(a, b, j / k) for j in range(k)]
    return np.array(out)
def inside(P, poly):
    x, y = P[:, 0], P[:, 1]; r = np.zeros(len(P), bool); n = len(poly)
    for i in range(n):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % n]; c = ((y1 > y) != (y2 > y)); xi = (x2 - x1) * (y - y1) / ((y2 - y1) or 1e-12) + x1; r ^= c & (x < xi)
    return r
def poly_dist(P, poly):
    d = np.full(len(P), 9.); n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]; ab = b - a; t = np.clip((P - a) @ ab / max(1e-12, ab @ ab), 0, 1); d = np.minimum(d, np.sqrt((((a + t[:, None] * ab) - P) ** 2).sum(1)))
    return d
def pillow(poly, thick=.05, step=.09, soft=None, bend=None):
    """a soft flat shape from an outline in (x, y); thickness along z. bend(x, y) -> z offset"""
    o = resample(poly, step); lo, hi = o.min(0), o.max(0); s = step * .95; need = max(2, int((hi - lo).max() / step * .45))
    for _ in range(7):   # narrow shapes (feathers, blades) need closer points inside, or they would come out flat and black
        ins = np.array([(x, y) for r, y in enumerate(np.arange(lo[1] + s * .5, hi[1], s * .87)) for x in np.arange(lo[0] + s * (.5 + .5 * (r % 2)), hi[0], s)] or np.zeros((0, 2)))
        if len(ins): ins = ins[inside(ins, o)]
        if len(ins): ins = ins[poly_dist(ins, o) > s * .5]
        if len(ins) >= need: break
        s *= .72
    P = np.concatenate([o, ins]) if len(ins) else o; T = Delaunay(P).simplices; T = T[inside(P[T].mean(1), o)]
    for _ in range(3):   # corners and tips: a point in the middle of each keeps them from being paper flat
        rim = T[(T < len(o)).all(1)]
        if not len(rim): break
        cen = P[rim].mean(1); ins = np.concatenate([ins, cen]) if len(ins) else cen; P = np.concatenate([o, ins]); T = Delaunay(P).simplices; T = T[inside(P[T].mean(1), o)]
    d = np.zeros(len(P)); d[len(o):] = poly_dist(ins, o) if len(ins) else 0; z = thick * np.sqrt(np.minimum(1, d / min(soft or max(step * 2, thick * 2), max(1e-6, d.max() * 1.05))))
    off = np.array([bend(x, y) for x, y in P]) if bend else 0.
    front = np.c_[P, off + z]; back = np.c_[P, off - z][len(o):]; bi = np.arange(len(P)); bi[len(o):] = len(P) + np.arange(len(ins))
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; cw = ((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) < 0; T[cw] = T[cw][:, ::-1]
    return np.concatenate([front, back]), np.concatenate([T, bi[T][:, ::-1]])
def sheet(G, thick=.02):
    """a thin double-sided cloth from a grid of points G[i][j]"""
    G = np.array(G, float); n, m = G.shape[:2]; du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2))[..., None]
    a = (G + N * thick / 2).reshape(-1, 3); b = (G - N * thick / 2).reshape(-1, 3); k = n * m; F = []
    for i in range(n - 1):
        for j in range(m - 1): p, q, r, s = i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1; F += [(p, q, r), (p, r, s), (k + p, k + r, k + q), (k + p, k + s, k + r)]
    rim = [i * m for i in range(n)] + [(n - 1) * m + j for j in range(1, m)] + [i * m + m - 1 for i in range(n - 2, -1, -1)] + [j for j in range(m - 2, 0, -1)]
    for p, q in zip(rim, rim[1:] + rim[:1]): F += [(p, k + q, q), (p, k + p, k + q)]
    return np.concatenate([a, b]), np.array(F)
def star2(n=5, r=1., inner=.45, rot=pi / 2): return [(math.cos(rot + pi * i / n) * r * (1 if i % 2 == 0 else inner), math.sin(rot + pi * i / n) * r * (1 if i % 2 == 0 else inner)) for i in range(2 * n)]
def leaf2(w, L, n=7, p=.9): t = [i / n for i in range(n + 1)]; return [(math.sin(pi * x) ** p * w, x * L) for x in t] + [(-math.sin(pi * x) ** p * w, x * L) for x in t[-2:0:-1]]
def gem(r, h, n=6): return lathe([(0, -h), (r, 0), (0, h * .8)], n)

# ---------------------------------------------------------------- the model
class Model:
    def __init__(m, pal): m.pal, m.bones, m.clays, m.hard, m.extras, m.info = pal, {}, [], [], {}, {}
    def bone(m, name, at, parent=None):
        if name not in m.bones: m.bones[name] = (vec(at), parent)
        return name
    def clay(m, name='body', res=.045, tris=3600, soft=.05): g = Clay(m, name, res, tris, soft); m.clays.append(g); return g
    def mesh(m, vf, slot, bone, at=None, R=None, s=1., glow=False, flat=False, slot2=None, edge=None, keep=False):
        """add a plain mesh. slot: a slot, a list per vertex, or fn(V before placing) -> list. bone: name, or [(name, weight array) ...]"""
        V, F = np.array(vf[0], float), np.array(vf[1]); L = V.copy(); V = V * s
        q = L - L.mean(0)
        if np.einsum('ij,ij->i', q[F[:, 0]], np.cross(q[F[:, 1]], q[F[:, 2]])).sum() < 0 and not keep: F = F[:, ::-1]   # always the outside out
        if R is not None: V = V @ np.asarray(R).T
        if np.linalg.det(np.asarray(R) if R is not None else np.eye(3)) * (np.prod(s) if not np.isscalar(s) else s) < 0: F = F[:, ::-1]
        if at is not None: V = V + vec(at)
        sl = slot(L) if callable(slot) else slot; sl = np.full(len(V), sl) if np.isscalar(sl) else np.asarray(sl)
        m.hard.append(dict(V=V, F=F, slot=sl, bone=bone, glow=glow, flat=flat, slot2=slot2, edge=edge(L) if callable(edge) else edge)); return m
    def pair(m, vf, slot, bone, at, R=None, s=1., **o):
        """the same mesh on both sides; '%' in the bone name becomes L / R"""
        R = np.eye(3) if R is None else np.asarray(R); X = np.diag([-1., 1, 1]); sub = lambda b, c: b.replace('%', c) if isinstance(b, str) else [(n.replace('%', c), w) for n, w in b]
        m.mesh(vf, slot, sub(bone, 'L'), at, R, s, **o); m.mesh(vf, slot, sub(bone, 'R'), mirror(at), X @ R, s, **o)
    # ---- the whole skin so far (for eyes, mouths, hats that hug it)
    def field(m, P, only=None, skip=()):
        P = np.atleast_2d(P); d = np.full(len(P), 9.)
        for g in m.clays:
            if (only is None and g.name != 'ghost') or (only is not None and g.name in only): d = np.minimum(d, g.field(P, skip))
        return d
    def exit(m, o, d, only=None, skip=(), far=2.):
        """start inside at o and walk along d until the skin ends: the point, or None when o is not inside.
        For bands round a neck or waist: arms, tails and coils further out are never in the way."""
        o, d = vec(o), norm(d); t = 0.
        for _ in range(120):
            s = float(m.field((o + d * t)[None], only, skip)[0])
            if t == 0. and s > -.02: return None
            if s > -.0008: return o + d * t
            t += max(.002, -s * .8)
            if t > far: break
        return None
    def hit(m, o, d, only=None, far=6.):
        """walk from o along d until the skin: (point, outward normal) or (None, None)"""
        o, d = vec(o), norm(d); t = 0.
        for _ in range(90):
            q = o + d * t; s = float(m.field(q[None], only)[0])
            if s < .0008: return q, grad(lambda P: m.field(P, only), q[None])[0]
            t += max(.0015, s * .8)
            if t > far: break
        return None, None
    def hits(m, O, D, only=None, back=.0, far=.8):
        """many short rays at once (for decals)"""
        O = np.array(O, float); D = np.broadcast_to(np.asarray(D, float), O.shape); t = np.full(len(O), -back)
        for _ in range(40):
            s = m.field(O + D * t[:, None], only); t += np.clip(s * .85, -.05, .2)
        P = O + D * t[:, None]; return P, grad(lambda Q: m.field(Q, only), P), t

    # ---- finishing
    def build(m):
        """-> dict(solid=..., glow=...) of arrays"""
        names = list(m.bones); bi = {b: i for i, b in enumerate(names)}; out = {'solid': [], 'glow': []}
        allf = lambda P: m.field(P)
        for g in m.clays:
            lo, hi = g.bounds(); lo[1] = max(lo[1], -.4); V, F = polygonise(g.field, lo, hi, g.res)
            if len(F) > g.tris: V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - g.tris / len(F), agg=4); V = V.astype(float)
            for _ in range(2): V = V - grad(g.field, V) * np.clip(g.field(V), -.03, .03)[:, None]
            V = calm(V, F, g); F = orient(V, F, g.field)
            if g.paints:   # more points where a marking's edge runs
                for lim in (.11, .07):
                    e = g_edge(g, V)[2]
                    V, F = split_edges(V, F, lambda E: ((np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1) > lim) & (np.minimum(e[E[:, 0]], e[E[:, 1]]) < np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1) * .9)))
                    V = V - grad(g.field, V) * np.clip(g.field(V), -.03, .03)[:, None]
            N = grad(g.field, V); a, b, e = g_edge(g, V); V, F, N, a, b, e = tidy_pairs(V, F, N, a, b, e); sa, sb, ed = ranked(a, b, e)
            J, W = g_weights(g, V, bi); out['solid'].append(dict(V=V, F=F, N=N, A=sa, B=sb, E=ed, J=J, W=W, clay=1))
        for h in m.hard:
            V, F = h['V'], h['F']; sl = h['slot']
            fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
            if h['flat']:
                N = np.repeat(fn / np.maximum(1e-12, np.linalg.norm(fn, axis=1))[:, None], 3, 0); ix = F.reshape(-1); V, sl = V[ix], sl[ix]; F = np.arange(len(V)).reshape(-1, 3)
            else:
                N = np.zeros_like(V); [np.add.at(N, F[:, k], fn) for k in range(3)]; N /= np.maximum(1e-12, np.linalg.norm(N, axis=1))[:, None]; ix = np.arange(len(V))
            B, E = sl.copy(), np.full(len(V), 1.)
            if h['slot2'] is not None: B, E = np.full(len(V), h['slot2']), np.asarray(h['edge'])[ix]
            J = np.zeros((len(V), 4), int); W = np.zeros((len(V), 4)); W[:, 0] = 1
            if isinstance(h['bone'], str): J[:, 0] = bi[h['bone']]
            else:
                for k, (bn, w) in enumerate(h['bone'][:4]): J[:, k] = bi[bn]; W[:, k] = np.asarray(w)[ix]
                W /= np.maximum(1e-9, W.sum(1))[:, None]
            out['glow' if h['glow'] else 'solid'].append(dict(V=V, F=F, N=N, A=sl, B=B, E=E, J=J, W=W, clay=0))
        res = {}
        for kind, L in out.items():
            if not L: continue
            off = np.cumsum([0] + [len(x['V']) for x in L]); R = {k: np.concatenate([x[k] for x in L]) for k in ('V', 'N', 'A', 'B', 'E', 'J', 'W')}
            R['F'] = np.concatenate([x['F'] + o for x, o in zip(L, off)])
            ao = np.zeros(len(R['V']))
            for h_, w in ((.05, .30), (.12, .27), (.24, .24), (.42, .19)): ao += w * np.clip(1 - np.maximum(0, allf(R['V'] + R['N'] * h_)) / h_, 0, 1)
            ground = np.clip(1 - R['V'][:, 1] / .5, 0, 1) * np.clip(.35 - R['N'][:, 1] * .65, 0, 1) * .35
            R['O'] = np.clip(1 - 1.15 * ao - ground, 0, 1); res[kind] = R
        m.built = res; return res
    def tris(m): return sum(len(r['F']) for r in m.built.values())

def calm(V, F, g):
    """pulls stray points (thin tips can throw one far out) back between their neighbours"""
    for _ in range(4):
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); n = np.bincount(E[:, 0], minlength=len(V)); m_ = np.stack([np.bincount(E[:, 0], V[E[:, 1], k], len(V)) for k in range(3)], 1) / np.maximum(1, n)[:, None]
        bad = (np.abs(g.field(V)) > g.res * .7) & (n > 0) | (np.linalg.norm(V - m_, axis=1) > g.res * 6)
        if not bad.any(): break
        V = np.where(bad[:, None], m_, V)
    return V
def g_edge(g, V):
    """slot here, the nearest other slot, distance to the border"""
    n = len(V); cur = np.zeros(n, int); d1 = np.full(n, 9.); bys = {}
    for s in g.shapes:
        if s.cut: continue
        d = s.f(V); bys[s.slot] = np.minimum(bys[s.slot], d) if s.slot in bys else d
    ks = list(bys); D = np.stack([bys[k] for k in ks]); o = np.argsort(D, 0); cur = np.array(ks)[o[0]]
    if len(ks) > 1: oth = np.array(ks)[o[1]]; e = (np.take_along_axis(D, o[1:2], 0) - np.take_along_axis(D, o[:1], 0))[0] / 2
    else: oth = cur.copy(); e = np.full(n, 1.)
    for s in g.shapes:   # the inside of a cut (an open mouth, eye sockets) keeps the cut's own colour
        if s.cut:
            d = np.abs(s.f(V)) - .02; ins = d < 0; oth = np.where(ins, cur, np.where(d < e, s.slot, oth)); cur = np.where(ins, s.slot, cur); e = np.where(ins, -d, np.minimum(e, np.maximum(d, 0)))
    for fn, slot, on in g.paints:
        d = fn(V); ok = np.ones(n, bool) if on is None else np.isin(cur, list(on)); ins = ok & (d < 0); near = ok & ~ins & (d < e)
        oth = np.where(ins, cur, np.where(near, slot, oth)); e = np.where(ins, -d if on is None else np.minimum(-d, e), np.where(near, d, e)); cur = np.where(ins, slot, cur)
    return cur, oth, e
def tidy_pairs(V, F, N, a, b, e):
    """a triangle may only hold one pair of colours, or a third colour bleeds in as a thin line. Triangles that mix pairs get their own corners"""
    lo, hi = np.minimum(a, b), np.maximum(a, b); one = e > .9; hi = np.where(one, lo, hi); key = lo * 1000 + hi; k3 = key[F]; mixed = (k3 != k3[:, :1]).any(1)
    if not mixed.any(): return V, F, N, a, b, e
    F = F.copy(); ix = list(range(len(V))); A_, B_, E_ = list(a), list(b), list(e); seen = {}
    for t in np.nonzero(mixed)[0]:
        c = a[F[t]]; u_ = sorted(set(c.tolist()))
        for j in range(3):
            i = F[t, j]; cur = int(a[i]); other = cur if len(u_) == 1 or len(u_) == 3 else (u_[0] if cur == u_[1] else u_[1]); ee = .16 if other == cur else min(float(e[i]), .16); k = (i, cur, other)
            if k not in seen: seen[k] = len(ix); ix.append(i); A_.append(cur); B_.append(other); E_.append(ee)
            F[t, j] = seen[k]
    ix = np.array(ix); used = np.zeros(len(ix), bool); used[F] = True; re_ = np.cumsum(used) - 1
    return V[ix][used], re_[F], N[ix][used], np.array(A_)[used], np.array(B_)[used], np.array(E_)[used]
def ranked(a, b, e):
    """always the lower slot first, so the border between two colours is one smooth signed value"""
    sw = a > b; return np.where(sw, b, a), np.where(sw, a, b), np.where(sw, -e, e)
def g_weights(g, V, bi):
    S = [s for s in g.shapes if not s.cut]; D = np.stack([s.f(V) for s in S]); w = np.exp(-(D - D.min(0)) / g.soft); W = np.zeros((len(V), len(bi)))
    for s, r in zip(S, w):
        if isinstance(s.bone, str): W[:, bi[s.bone]] = np.maximum(W[:, bi[s.bone]], r)
        else:
            for bn, k in s.bone: W[:, bi[bn]] = np.maximum(W[:, bi[bn]], r * k)
    J = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, J, 1); w4[w4 < .04 * w4[:, :1]] = 0; return J, w4 / w4.sum(1)[:, None]

# ---------------------------------------------------------------- .glb writer
def euler_q(r):
    """XYZ euler -> quaternion (x, y, z, w)"""
    cx, sx, cy, sy, cz, sz = math.cos(r[0] / 2), math.sin(r[0] / 2), math.cos(r[1] / 2), math.sin(r[1] / 2), math.cos(r[2] / 2), math.sin(r[2] / 2)
    return (sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz)

def write_glb(path, m, clips, extras, fps=30):
    """clips: {name: (frames, fn(frame, frames) -> {bone: dict(l, r, s)}, step)}"""
    blob, views, acc = bytearray(), [], []
    def put(a, ctype, typ, target=None, mm=False, normalized=False):
        while len(blob) % 4: blob.append(0)
        raw = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {})}); blob.extend(raw)
        d = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': typ}
        if normalized: d['normalized'] = True
        if mm: a2 = a.reshape(len(a), -1); d['min'], d['max'] = [float(x) for x in a2.min(0)], [float(x) for x in a2.max(0)]
        acc.append(d); return len(acc) - 1
    names = list(m.bones); bi = {b: i for i, b in enumerate(names)}; nodes = []; F32, U8, U16, U32 = 5126, 5121, 5123, 5125
    for b in names:
        at, par = m.bones[b]; pos = at - (m.bones[par][0] if par else 0); nodes.append({'name': b, 'translation': [round(float(x), 5) for x in pos]})
    for b in names:
        kids = [bi[c] for c in names if m.bones[c][1] == b]
        if kids: nodes[bi[b]]['children'] = kids
    ibm = np.stack([np.eye(4)] * len(names)).astype(np.float32)
    for i, b in enumerate(names): ibm[i, 3, :3] = -m.bones[b][0]   # column-major
    ib = put(ibm.reshape(-1, 16), F32, 'MAT4'); meshes = []; mats = [{'name': 'uni', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}}, {'name': 'glow', 'pbrMetallicRoughness': {'metallicFactor': 0}, 'emissiveFactor': [1, 1, 1]}]
    roots = [i for i, b in enumerate(names) if not m.bones[b][1]]; sk = {'joints': list(range(len(names))), 'inverseBindMatrices': ib, 'skeleton': roots[0]}
    for kind, r in m.built.items():
        W = np.round(r['W'] * 255).astype(int); W[:, 0] += 255 - W.sum(1)
        surf = np.c_[r['A'], r['B'], np.clip(np.round(127.5 + r['E'] / .16 * 127.5), 0, 255), np.round(r['O'] * 255)].astype(np.uint8)
        at = {'POSITION': put(r['V'].astype(np.float32), F32, 'VEC3', 34962, True), 'NORMAL': put(r['N'].astype(np.float32), F32, 'VEC3', 34962),
              'JOINTS_0': put(r['J'].astype(np.uint8), U8, 'VEC4', 34962), 'WEIGHTS_0': put(W.astype(np.uint8), U8, 'VEC4', 34962, normalized=True), '_SURF': put(surf, U8, 'VEC4', 34962)}
        big = len(r['V']) > 65535; ix = put(r['F'].reshape(-1).astype(np.uint32 if big else np.uint16), U32 if big else U16, 'SCALAR', 34963)
        meshes.append({'name': kind, 'primitives': [{'attributes': at, 'indices': ix, 'material': int(kind == 'glow')}]})
        nodes.append({'name': extras.get('id', 'uni') + ('' if kind == 'solid' else '_glow'), 'mesh': len(meshes) - 1, 'skin': 0, 'extras': {'unis_slots': json.dumps(m.pal.slots, separators=(',', ':')), 'unis_glow': kind == 'glow', 'unis_surf': 1}})
    top = [i for i in range(len(names), len(nodes))] + roots; anims = []
    for cn, (nf, fn, step) in clips.items():
        fr = list(range(0, nf + 1, step)); fr += [nf] if fr[-1] != nf else []; loop = cn in ('Idle', 'Walk', 'Happy'); keys = [fn(f % nf if loop else f, nf) for f in fr]
        ti = put(np.array([f / fps for f in fr], np.float32), F32, 'SCALAR', None, True); ch, sm = [], []
        for b in names:
            if not any(b in k for k in keys): continue
            rest = vec(nodes[bi[b]]['translation'])
            L = np.array([rest + vec(k.get(b, {}).get('l', (0, 0, 0))) for k in keys], np.float32); Q = np.array([euler_q(k.get(b, {}).get('r', (0, 0, 0))) for k in keys]); S = np.array([k.get(b, {}).get('s', (1, 1, 1)) for k in keys], np.float32)
            if np.abs(L - rest).max() > 1e-4: sm.append({'input': ti, 'output': put(L, F32, 'VEC3'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': bi[b], 'path': 'translation'}})
            if np.abs(Q - (0, 0, 0, 1)).max() > 1e-4: sm.append({'input': ti, 'output': put(np.round(Q * 32767).astype(np.int16), 5122, 'VEC4', normalized=True), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': bi[b], 'path': 'rotation'}})
            if np.abs(S - 1).max() > 1e-4: sm.append({'input': ti, 'output': put(S, F32, 'VEC3'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': bi[b], 'path': 'scale'}})
        anims.append({'name': cn, 'channels': ch, 'samplers': sm})
    J = {'asset': {'version': '2.0', 'generator': 'EPIC tools/unis'}, 'scene': 0, 'scenes': [{'nodes': top, 'extras': {'unis': json.dumps(extras)}}], 'nodes': nodes, 'meshes': meshes, 'skins': [sk], 'materials': mats, 'animations': anims, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    while len(blob) % 4: blob.append(0)
    J['buffers'][0]['byteLength'] = len(blob); js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
