"""
UNIS — markings painted on the clay: belly, stripes, spots, socks, masks ...
Each returns fn(P) -> distance to the edge of the marking (below 0 = inside).
Add one by writing a function here and using its name in `marks` in js/uni-shapes.js.
"""
import math
import numpy as np
from sculpt import *
import parts as P_

def head_uv(u, P): q = (P - u.head_c) @ u.head_R; return q / u.hr
def head_only(u, P, pad=.12): return np.sqrt((head_uv(u, P) ** 2).sum(1)) - 1 - pad
def blobs(pts, r): 
    pts = np.array(pts); r = np.array(r)
    return lambda P: (np.sqrt(((P[:, None] - pts[None]) ** 2).sum(2)) - r[None]).min(1)
def axis_t(u, P): a, b, r = u.bodyline; ab = b - a; return (P - a) @ ab / (ab @ ab), np.linalg.norm(ab)

def belly(u, s=1.): return lambda P: u.belly(P) - (s - 1) * .1
def bib(u, s=1.): c_ = vec(u.neck[0]) - vec(u.neck[1]) * .16 * u.k + u.head_f * u.neck_r * .7; r = .2 * u.k * s * (1 + .4 * u.a); return lambda P: (np.sqrt((((P - c_) / A(1, 1.35, 1)) ** 2).sum(1)) - r)
def stripes(u, s=1.):
    a, b, r = u.bodyline; n = 4 + round(2 * u.a)
    def f(P):
        t, L = axis_t(u, P); w = .5 + .5 * np.cos(tau * (t * n + .12 * np.sin(P[:, 0] * 9))); low = np.clip((P[:, 1] - (lerp(a, b, .5)[1] - r * .1)) / (r * 1.1), 0, 1); return ((.32 + .5 * (1 - low)) - (1 - w) * .0 - (w - .25) * low * s) * L / n * .7 + np.where((t < -.6) | (t > 1.5), .3, 0)
    return f
def bands(u, s=1., n=None):   # rings right round (tails, snakes, bees)
    a, b, r = u.bodyline; k = n or 4
    def f(P): t, L = axis_t(u, P); return (np.abs(((t * k) % 1) - .5) - .22 * s) * L / k + np.where((t < -1.2) | (t > 1.25), .3, 0)
    return f
def spots(u, s=1., seed=1, on_head=False):
    rng = np.random.RandomState(int(seed * 97) + len(u.sp['name'])); c_ = (vec(u.bodyline[0]) + vec(u.bodyline[1])) / 2; pts, rs = [], []
    for i in range(60):
        d = rng.normal(size=3); d[1] = abs(d[1]) * .8 + .05; d = norm(d); q, n = u.m.hit(c_ + d * 1.5, -d, ['body'])
        if q is None: continue
        r = rng.uniform(.045, .1) * s * u.k * (1 + .3 * u.a)
        if all(np.linalg.norm(q - p) > (r + r2) * 1.45 for p, r2 in zip(pts, rs)) and (on_head or np.linalg.norm((q - u.head_c) / u.hr) > 1.12): pts.append(q); rs.append(r)
        if len(pts) > 15: break
    return blobs(pts or [(0, 9, 0)], rs or [.01])
def freckles(u, s=1.): return spots(u, .5 * s, 3)
def patches(u, s=1.):   # big cow-like blotches
    rng = np.random.RandomState(len(u.sp['name']) * 13); c_ = (vec(u.bodyline[0]) + vec(u.bodyline[1])) / 2; pts, rs = [], []
    for i in range(6): d = norm(rng.normal(size=3) + A(0, .4, 0)); q, n = u.m.hit(c_ + d * 1.5, -d, ['body']); (pts.append(q), rs.append(rng.uniform(.13, .24) * s)) if q is not None else 0
    f = blobs(pts, rs); return lambda P: f(P) + .035 * np.sin(P[:, 0] * 14) * np.cos(P[:, 1] * 12 + P[:, 2] * 9)
def socks(u, s=1.): return lambda P: np.maximum(P[:, 1] - u.socks_y * s - .015 * np.cos(P[:, 0] * 40 + P[:, 2] * 40), -9.)
def gloves(u, s=1.): hs = [getattr(u, 'hand' + S, None) for S in 'LR']; pts = [h[0] for h in hs if h]; return blobs(pts, [.16 * s * u.k * (1 + .4 * u.a)] * len(pts)) if pts else (lambda P: np.full(len(P), 1.))
def mask(u, s=1.):   # pale face with a widow's peak (huskies, monkeys)
    def f(P): q = head_uv(u, P); y = q[:, 1]; x = np.abs(q[:, 0]); return np.maximum((np.where(y > -.05, np.sqrt((x - .42) ** 2 + (y - .1) ** 2) - .42 * s, x - .84 * s + np.clip(-y - .5, 0, 1) * .3)), -q[:, 2] + .1) * u.hr[0]
    return f
def bandit(u, s=1.):   # a dark band over the eyes
    def f(P): q = head_uv(u, P); return np.maximum(np.abs(q[:, 1] - .08 + .2 * np.abs(q[:, 0])) - .3 * s * (1 - .3 * np.abs(q[:, 0])), np.maximum(-q[:, 2] - .1, np.sqrt((q ** 2).sum(1)) - 1.15)) * u.hr[0]
    return f
def muzzle(u, s=1.): c_ = vec(u.muz['c']); r = u.muz['r'] * 1.5 * s; return lambda P: np.sqrt(((P - c_) ** 2).sum(1)) - r
def face(u, s=1.):   # a heart-shaped pale face (owls)
    def f(P): q = head_uv(u, P); x = np.abs(q[:, 0]); d = np.sqrt(((x - .4) / 1) ** 2 + ((q[:, 1] - .08) / 1.1) ** 2) - .47 * s; d2 = np.sqrt((x / .5) ** 2 + ((q[:, 1] + .35) / .42) ** 2) * .45 - .45 * s; return np.maximum(np.minimum(d, d2), .12 - q[:, 2]) * u.hr[0]
    return f
def blaze(u, s=1.):   # a stripe down the face
    def f(P): q = head_uv(u, P); return np.maximum(np.abs(q[:, 0]) - (.13 + .12 * np.clip(q[:, 1], 0, 1)) * s, np.maximum(-q[:, 2] + .0, np.sqrt((q ** 2).sum(1)) - 1.6)) * u.hr[0]
    return f
def eyepatch(u, s=1.):
    p, n = u.head_hit(30, 6); return (lambda P: np.sqrt(((P - p) ** 2).sum(1)) - .27 * s * u.hr[0] / .5) if p is not None else (lambda P: np.full(len(P), 1.))
def cap_mark(u, s=1.):   # darker top of the head and back
    a, b, r = u.bodyline; y = max(a[1], b[1]) + r * .45
    def f(P): q = head_uv(u, P); inh = np.sqrt((q ** 2).sum(1)) < 1.3; return np.where(inh, (.52 - .1 * s + .3 * np.abs(q[:, 0]) * 0 + .35 * np.clip(q[:, 2], -1, 1) - q[:, 1]) * u.hr[1], (y - P[:, 1]) + np.clip(np.abs(P[:, 0]) - r * .4, 0, 1) * .6)
    return f
def saddle(u, s=1.): a, b, r = u.bodyline; y = (a[1] + b[1]) / 2 + r * (.45 - .2 * (s - 1)); return lambda P: np.maximum(y - P[:, 1] + .03 * np.sin(P[:, 2] * 22), np.maximum(np.minimum(a[2], b[2]) - r * 1.05 - P[:, 2], P[:, 2] - max(a[2], b[2]) - r * .3)) if abs(a[2] - b[2]) > .1 else np.maximum(P[:, 2] + .02, 0) * 1. - .0 + np.where(P[:, 2] < 0, P[:, 2], 0)
def half(u, s=1.): return lambda P: P[:, 0] + .025 * np.sin(P[:, 1] * 24)
def lower(u, s=1.): a, b, r = u.bodyline; y = (a[1] + b[1]) / 2; return lambda P: P[:, 1] - y * s - .035 * np.cos(np.arctan2(P[:, 0], P[:, 2]) * 7)
def cracks(u, s=1.):   # glowing cracks (lava, runes)
    def f(P): a = np.sin(P[:, 0] * 7 + 2 * np.sin(P[:, 1] * 5)) + np.sin(P[:, 1] * 8 + 2 * np.sin(P[:, 2] * 6 + 1)) + np.sin(P[:, 2] * 7 + 1.5 * np.sin(P[:, 0] * 6)); return (np.abs(a) - .28 * s) * .09
    return f
def rows(u, s=1.):   # horizontal bands up the body (mummies, socks, bees)
    return lambda P: (np.abs(((P[:, 1] * 6.5 / s + .25 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 2 + 1)) % 1) - .5) - .1) * .15 * s
def checks(u, s=1.): k = 5.2 / s; return lambda P: np.where((np.floor(P[:, 0] * k) + np.floor(P[:, 1] * k) + np.floor(P[:, 2] * k)) % 2 == 0, -1, 1) * np.minimum.reduce([np.abs(((P[:, i] * k + .5) % 1) - .5) for i in range(3)]) / k
def eyering(u, s=1.):
    ps = [u.head_hit(y, 6)[0] for y in (30, -30)]; ps = [p for p in ps if p is not None]; return blobs(ps, [.25 * s * u.hr[0] / .5] * len(ps))
def chestplate(u, s=1.):   # the lighter plates of a snake or dragon belly
    f0 = u.belly; return lambda P: np.maximum(f0(P), -.03 + .0 * P[:, 0]) if False else f0(P)
def shirt(u, s=1.):   # an open jacket with a shirt front
    at, w = vec(u.neck[0]), u.girth; return lambda P: np.maximum(np.abs(P[:, 0]) - w * .42 * np.clip((P[:, 1] - at[1] + w * 1.5) / (w * 1.6), .05, 1), .02 - P[:, 2])
def apron(u, s=1.): at, w = vec(u.neck[0]), u.girth; return lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - w * (.5 + .2 * (P[:, 1] < at[1] - w * .8)), P[:, 1] - at[1] + w * .32), .0 - P[:, 2])
def sash(u, s=1.): at = vec(u.chest); return lambda P: np.abs((P[:, 0] - at[0]) * .75 + (P[:, 1] - at[1]) * .66) - .07 * u.k
def starsdress(u, s=1.):   # little stars all over the clothes
    def f(P): q = np.stack([np.arctan2(P[:, 0], P[:, 2]) * 1.75, P[:, 1] * 4.6], 1); q[:, 0] += .5 * (np.floor(q[:, 1]) % 2); c_ = q - np.floor(q) - .5; return (np.hypot(c_[:, 0], c_[:, 1]) - .17) * .2
    return f
def halfface(u, s=1.):   # one half of the face
    def f(P): q = head_uv(u, P); return np.where(np.sqrt((q ** 2).sum(1)) < 1.3, -P[:, 0] + .02 * np.sin(P[:, 1] * 30), .3)
    return f
def headdark(u, s=1.):   # a dark hood over the top and back of the head
    c_ = u.head_c - u.head_up * u.hr[1] * .2; ax = norm(u.head_up * .8 - FWD * .3); return lambda P: u.hr[1] * .55 - (P - c_) @ ax + .02 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 8)
def starflank(u, s=1.):   # a star on each side
    a, b, r = u.bodyline; ps = [vec(a) + A(e * r, .02, .0) for e in (1, -1)]
    def f(P): return np.minimum(*[np.sqrt(((P - p) ** 2).sum(1)) * (1.0 + .45 * np.cos(5 * np.arctan2(P[:, 2] - p[2], P[:, 1] - p[1]))) - .1 for p in ps])
    return f
CLOTHES = ('shirt', 'apron', 'sash', 'starsdress')   # these go on the clothes, not the skin
MARKS = dict(shirt=shirt, apron=apron, sash=sash, starsdress=starsdress, halfface=halfface, headdark=headdark, starflank=starflank, belly=belly, bib=bib, stripes=stripes, bands=bands, spots=spots, freckles=freckles, patches=patches, socks=socks, gloves=gloves, mask=mask, bandit=bandit, muzzle=muzzle, face=face, blaze=blaze, eyepatch=eyepatch, cap=cap_mark, saddle=saddle, half=half, lower=lower, cracks=cracks, rows=rows, checks=checks, eyering=eyering)
