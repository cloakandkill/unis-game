"""Super Nintendo World: a toy-bright world built of rounded cubes. Our own blocks, trees and towers, nobody else's characters or symbols."""
import math
import numpy as np
from mathutils import Vector, Matrix
from kit import *
from noise2 import fbm, vnoise
from pieces import *

def build(S):
    boss, leader, catch = S.variant == 'boss', S.variant == 'leader', S.view == 'catch'; R = S.rng
    S.haze.update(color='#bfeaff' if not boss else '#6a3aa8', color2='#7cc6f6' if not boss else '#3a2a86', start=30, length=130 if not boss else 85, power=1.1, max=.82, zlow=-6, zhigh=24)
    P = lambda n, c, k=None, **kw: S.mat(n, c, dark=k or mk(c), scale=.9, var=.07, rough=kw.pop('rough', .42), spec=.45, **kw)
    grass = [P('g0', '#6fd04a', '#54b83c'), P('g1', '#86dc55', '#6cc848')]; dirt = [P('d0', '#df9450', '#c0763a'), P('d1', '#d98c4a', '#b97038'), P('d2', '#eab068', '#d2904a')]
    teal, coral, yellow, blue, violet, white, pink = P('teal', '#2fc4b8'), P('coral', '#ff6f5e'), P('yellow', '#ffcf3a'), P('blue', '#3f8cf0'), P('violet', '#9a6cf0'), P('white', '#fbfaf4', '#dfe4f0'), P('pink', '#ff93c4')
    navy = P('navy', '#2b3a78'); trunk = P('trunk', '#b8733f'); leafs = [P('l0', '#39b86a'), P('l1', '#59cc6a'), P('l2', '#2aa07a')]
    gem = S.mat('gem', '#ffe27a', emit='#ffd84a' if not boss else '#ff5ad0', power=1.5, haze=False, rough=.2); lit = S.mat('lit', '#bff8ff', emit='#7af0ff' if not boss else '#ff6ae0', power=2.2, haze=False)
    cloud = S.mat('cloud', '#ffffff' if not boss else '#b09ae8', dark='#e6f2ff' if not boss else '#7a62c0', scale=.4, rough=.8); water = S.mat('water', '#38b6f0', dark='#1f8fd8', scale=.6, rough=.12, spec=.6, water=1.0, bump=.1, bump_scale=2)

    U = 1.0; proto = {}
    def cube(m, loc, s=1.0, rot=(0, 0, 0), bev=.12):
        """one rounded cube; copies share the same shape"""
        k = (m.name, bev)
        if k not in proto: proto[k] = S.box((1, 1, 1), (0, 0, -500), m, bevel=bev)
        return S.copy(proto[k], loc, rot, s)
    A = math.atan2(-S.fwd.x, S.fwd.y); X = Vector((math.cos(A), math.sin(A), 0)); Y = Vector((-math.sin(A), math.cos(A), 0)); O = Vector((S.cam.x, S.cam.y, 0)); G = lambda i, j, z=0.0: O + X * i * U + Y * j * U + Vector((0, 0, z))
    # ---- the floor: rounded cubes, two greens like a mown lawn, a sandy path, hills in steps
    river = (lambda i, j: False) if catch else (lambda i, j: 22 <= j <= 23)
    if catch: river = lambda i, j: 15 <= j <= 16
    def level(i, j):
        q = G(i, j); c = S.clear(q.x, q.y); 
        if c < 1.3: return 0
        side = abs(i - (.15 * 0)) - (4.2 + .04 * j); up = max(0, side) * .34 + max(0, (j - 27) * .16); return int(max(0, up + fbm(i * .17 + 3, j * .17, 3) * 3.2 * min(1, max(0, side + 2) / 3)))
    def hf(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); return np.vectorize(lambda a, b: level(round((Vector((a, b, 0)) - O).dot(X)), round((Vector((a, b, 0)) - O).dot(Y))) * .62)(x, y)
    S.hf = hf; L = {}
    for j in range(1, 46):
        wd = int(3.2 * j * S.v['phone']) + 3
        for i in range(-wd, wd + 1):
            if river(i, j): q = G(i, j); continue
            q = G(i, j); n = level(i, j); L[i, j] = n; z = n * .62; path = abs(i - (.6 + 1.6 * math.sin(j * .21))) < 1.6 and n == 0 and j > 1; top = dirt[2] if path else grass[(i + j) % 2]
            if S.clear(q.x, q.y) < -.72: continue
            cube(top, q + Vector((0, 0, z - .56 + (0 if not path else -.05) + R.uniform(-.012, .012))), .985, (0, 0, A), .09)
            low = min((level(i + a, j + b) for a, b in ((1, 0), (-1, 0), (0, -1))), default=n)
            for k in range(low, n): cube(dirt[(k + i) % 2], q + Vector((0, 0, k * .62 - .72)), (.955, .955, .7), (0, 0, A), .07)
    jj = [j for j in range(60) if river(0, j)]; c = G(0, (jj[0] + jj[-1]) / 2, -.32); S.box((90, len(jj) + .2, .1), c, water, (0, 0, A), 0)
    for j in (jj[0] - 1, jj[-1] + 1):
        for i in range(-24, 25): cube(dirt[1], G(i, j, -1.1), .97, (0, 0, A), .07)
    for i in (0, 1, 2): [S.box((.92, .5, .14), G(i, jj[0] - .5 + k * .56, -.02), [trunk, dirt[0]][k % 2], (0, 0, A), .04) for k in range(int((len(jj) + .6) / .56) + 1)]   # a plank bridge
    for (cx, cy), r in S.pads: button_pad(S, cx, cy, r, white, teal, navy, lit)

    def on(i, j): return G(i, j, max(0, level(i, j)) * .62)
    def free(i, j, k=.6): q = G(i, j); return S.clear(q.x, q.y) > k and not river(i, j)
    # ---- cube trees, flowers, floating blocks
    def tree(i, j, H, m, kind=0):
        q = on(i, j); [cube(trunk, q + Vector((0, 0, -.02 + k * .5 + .25)), (.42, .42, .5), (0, 0, A), .06) for k in range(int(H * 2))]; t = q + Vector((0, 0, H))
        if kind == 0:
            for k, w in enumerate((3, 3, 2, 1)):
                for a in range(w):
                    for b in range(w): 
                        if w == 3 and abs(a - 1) + abs(b - 1) == 2 and R.random() < .6: continue
                        cube(leafs[(a + b + k + m) % 3], t + X * (a - (w - 1) / 2) * .66 + Y * (b - (w - 1) / 2) * .66 + Vector((0, 0, k * .62)), .655, (0, 0, A), .1)
            for a, b, k in ((-1.03, -.4, .4), (.3, -1.03, .9), (.75, -1.03, .1)): S.ball(.17, t + X * a + Y * b + Vector((0, 0, k)), coral, sub=2)
        else:
            for k in range(5): w = 1.75 - k * .34; S.box((w, w, .5), t + Vector((0, 0, k * .5 - .2)), leafs[(k + m) % 2 * 2], (0, 0, A + k * .16), .1)
            star(S, t + Vector((0, 0, 2.55)), .34, gem, A, 5)
    tl = [(-5, 14, 1.4, 0, 0), (6, 17, 1.6, 1, 0), (7, 13, 1.1, 2, 1), (-7, 19, 1.6, 1, 0), (-4, 25, 1.5, 0, 1), (8, 25, 1.7, 0, 0), (5, 28, 1.4, 1, 1), (-8, 28, 1.6, 2, 0), (-10, 13, 1.4, 1, 1), (12, 18, 1.6, 0, 0), (-13, 22, 1.8, 0, 0), (15, 25, 1.7, 2, 1)] if not catch else [(-4, 12, 1.5, 0, 0), (4, 11, 1.3, 1, 1), (5, 17, 1.7, 2, 0), (-5, 18, 1.5, 1, 1), (-8, 11, 1.5, 0, 0), (9, 13, 1.6, 0, 0), (-3, 23, 1.6, 0, 0), (4, 24, 1.6, 2, 1)]
    for i, j, H, m, k in tl:
        if free(i, j, .3): tree(i, j, H, m, k)
    for _ in range(90):
        j = int(R.uniform(3, 27)); i = int(R.uniform(-1.6, 1.6) * j * S.v['phone'] * 1.7)
        if free(i, j, .5) and abs(i - (.6 + 1.6 * math.sin(j * .21))) > 1.7:
            q = on(i, j) + X * R.uniform(-.3, .3) + Y * R.uniform(-.3, .3); m = R.choice([pink, yellow, white, coral]); S.box((.05, .05, .3), q + Vector((0, 0, .08)), leafs[0], (0, 0, A), 0); [cube(m, q + X * a * .1 + Vector((0, -.0, .27 + b * .1)), .1, (0, 0, A), .1) for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1))]; cube(yellow if m is not yellow else white, q + Vector((0, 0, .27)) - Y * .03, .1, (0, 0, A), .1)
    def bonus(q, m, s=.9, sym=0):   # a floating toy block with a cut gem on each face
        S.box((s, s, s), q, m, (0, 0, A), .13); S.box((s * 1.03, s * 1.03, s * .16), q + Vector((0, 0, s * .36)), white, (0, 0, A), .04); S.box((s * 1.03, s * 1.03, s * .16), q - Vector((0, 0, s * .36)), white, (0, 0, A), .04)
        for f in (-Y, X, -X): S.lathe([(s * .25, 0), (s * .13, s * .1), (.001, s * .1)], q + f * s * .5, gem, 4, rot=((math.pi / 2, 0, A) if f == -Y else (math.pi / 2, 0, A + (math.pi / 2 if f == X else -math.pi / 2))), smooth=False)
    for (d, s, z, m) in ([(19.5, -.20, 3.0, teal), (19.5, -.01, 3.0, coral), (19.5, .18, 3.0, teal), (25, .92, 4.2, violet), (25, 1.07, 4.2, yellow), (16, -1.5, 2.6, coral), (16, 1.7, 3.2, blue)] if not catch else [(12.5, -.86, 3.9, teal), (12.5, -.55, 3.9, coral), (13.2, .88, 5.0, violet), (16.5, .42, 5.6, yellow), (12, 1.7, 3.0, blue)]): bonus(S.at(d, s, z), m)
    # ---- prize gems over the path, springs, flags
    for d, s, z in ([(22, .56, 1.6), (24, .50, 2.1), (26, .45, 2.4), (28, .41, 2.1), (30, .40, 1.6)] if not catch else [(14, -.12, 1.7), (15.4, -.06, 2.3), (17, 0, 2.6), (18.6, .05, 2.3), (20, .09, 1.7)]): prize(S, S.at(d, s, z), .34, gem, A + .5)
    for i, j in ([(5, 12), (-4, 17)] if not catch else [(3, 9), (-3, 14)]):
        if free(i, j, .1): spring(S, on(i, j) + Vector((0, 0, -.06)), coral, white, navy)
    # ---- towers of stacked blocks, a turning wheel, far islands, a rainbow of cubes
    tw = [(37, .70, 8, coral, 1), (34, -.86, 7, blue, 0), (47, 1.3, 11, violet, 1), (44, -1.6, 10, teal, 1), (40, 2.2, 9, yellow, 0), (52, -.42, 7, yellow, 1)] if not catch else [(27, .78, 9, coral, 1), (28, -.80, 11, blue, 1), (38, -.32, 9, violet, 0), (40, .40, 13, teal, 1), (30, 1.8, 9, yellow, 1), (30, -2.0, 9, coral, 0)]
    for d, s, H, m, fg in tw: p = S.at(d, s); tower(S, (p.x, p.y, float(hf(p.x, p.y)) - .4), H * (1.0 if catch else .62) * S.sky / .33, m, white, navy, lit, gem, coral if m is not coral else yellow, A, fg)
    p = S.at(41, .20) if not catch else S.at(33, .06); windmill(S, (p.x, p.y, float(hf(p.x, p.y)) - .3), 5.6 if not catch else 7.5, white, coral, blue, trunk, yellow, A)
    for d, s, k, r in ([(66, -.18, .46, 4), (80, .92, .70, 5), (74, -1.2, .66, 5), (100, .42, .74, 6), (70, 1.9, .6, 5), (92, -2.1, .5, 6)] if not catch else [(58, -.72, .52, 4), (66, .62, .64, 5), (90, -.15, .72, 5), (100, .35, .42, 6), (62, 1.7, .6, 5), (62, -1.8, .5, 5)]):
        p = S.at(d, s, d * S.sky * k); n = r
        for a in range(-n, n + 1):
            for b in range(-n // 2, n // 2 + 1):
                e = (a / n) ** 2 + (b / (n / 2 + .5)) ** 2
                if e > 1: continue
                cube(grass[(a + b) % 2], p + X * a * 1.2 + Y * b * 1.2, 1.18, (0, 0, A), .1); dep = int((1 - e) * n * .8 + vnoise(a * .9 + d, b * .9) * 1.6)
                if b <= 0: [cube(dirt[(k2 + a) % 3], p + X * a * 1.2 + Y * b * 1.2 - Vector((0, 0, 1.17 * (k2 + 1))), 1.16, (0, 0, A), .1) for k2 in range(dep)]
        for a in (-n // 2, n // 3): [S.box((1.7 - k * .4, 1.7 - k * .4, .9), p + X * a * 1.2 + Vector((0, 0, 1.0 + k * .85)), leafs[k % 3], (0, 0, A), .15) for k in range(4)]
    c = S.at(150, .10 if not catch else -.05, -6); rad = 150 * S.sky * (1.1 if not catch else .72)   # rainbow
    for k, m in enumerate((coral, P('orange', '#ffa04a'), yellow, leafs[1], blue, violet)):
        for t in np.linspace(.02, math.pi - .02, 64): r = rad - k * rad * .055; cube(m, c + X * math.cos(t) * r + Vector((0, 0, math.sin(t) * r)), (rad * .056,) * 3, (0, -t, A), .1)
    for d, s, k, r in ([(60, .62, .86, 1.5), (72, -.5, .80, 1.9), (88, .15, .93, 2.0), (56, -1.6, .86, 1.9), (66, 1.6, .92, 2), (80, 2.6, .8, 2.3), (84, -2.7, .85, 2.3)] if not catch else [(50, -.35, .86, 1.9), (56, .78, .80, 2.0), (70, .1, .56, 2.0), (54, -1.6, .7, 2), (58, 1.9, .86, 2.2)]):
        p = S.at(d, s, d * S.sky * k)
        for a, b, w in ((-2.6, 0, .8), (-1.5, .35, 1.2), (0, .7, 1.6), (1.4, .4, 1.25), (2.5, 0, .85), (-.7, -.1, 1.3), (.8, -.1, 1.3)): cube(cloud, p + X * a * r + Vector((0, 0, b * r)), (r * w, r * w, r * w * .92), (0, 0, A), .16)

    if boss: ritual(S, navy, S.mat('rune', '#30104a', emit='#ff4ad8', power=3, haze=False), '#ff4ad8')
    if leader: banners(S, white, S.mat('banner', '#e8485a', dark='#b02c48', sway=.9, translucent=.2), yellow, S.mat('flame', '#6a4a20', emit='#ffb84a', power=4.5, haze=False), '#ffb050', crest=4)
    if boss: S.light_sky('#5a3ac0', '#c060d0', '#3a2a6a', 1.0); S.light_sun('#ff9af0', 2.4, 35, 40, 4)
    else: S.light_sky('#8fd0ff', '#dff2ff', '#a8c89a', .72); S.light_sun('#fff0cc', 3.3, 128 if not catch else -128, 46, 2.0)

def mk(c): r = lin(c); return '#' + ''.join('%02x' % int(max(0, min(1, (x * .72) ** (1 / 2.2))) * 255) for x in r)

def button_pad(S, cx, cy, r, white, teal, navy, lit):
    """a glossy round launch pad, like a giant game button"""
    S.lathe([(r * 1.16, -.4), (r * 1.16, -.12), (r * 1.1, -.03)], (cx, cy, 0), navy, 64, bevel=.03); S.lathe([(r * 1.08, -.3), (r * 1.08, -.02), (r * 1.04, .012), (r * .93, .012), (r * .9, -.02)], (cx, cy, 0), white, 64, cap=False); S.lathe([(r * .905, -.1), (r * .905, -.02), (r * .885, 0)], (cx, cy, 0), teal, 64); n = 16
    for i in range(n): a = i / n * math.tau; S.ball(r * .035, (cx + math.cos(a) * r * .985, cy + math.sin(a) * r * .985, .015), lit, (1, 1, .6), 2)
    S.lathe([(r * .72, 0), (r * .72, .008), (r * .64, .008), (r * .64, 0)], (cx, cy, 0), white, 64, cap=False)
    for i in range(4):   # four diamonds
        a = i / 4 * math.tau + .5; S.lathe([(r * .17, 0), (r * .17, .008)], (cx + math.cos(a) * r * .33, cy + math.sin(a) * r * .33, 0), white, 4, rot=(0, 0, a), smooth=False)
    S.lamp((cx, cy - r * 1.1, .5), '#7af0ff', 12, .5)

def prize(S, p, r, mat, a):
    """a spinning cut gem"""
    S.lathe([(.001, -r * 1.15), (r * .78, 0), (r * .5, r * .42), (.001, r * .46)], p, mat, 6, rot=(0, .12, a), smooth=False)

def spring(S, p, c, white, navy):
    x, y, z = p; S.lathe([(.4, 0), (.42, .1), (.36, .14)], p, navy, 24); S.tube([(x + math.cos(t) * .24, y + math.sin(t) * .24, z + .14 + t * .022) for t in np.linspace(0, 8 * math.pi, 90)], .045, white, 6); S.lathe([(.34, 0), (.46, .06), (.46, .16), (.3, .22), (.01, .24)], (x, y, z + .68), c, 28)

def tower(S, p, H, m, white, navy, lit, gem, roof, A, flag):
    x, y, z = p; n = max(3, int(H / 1.5)); w = 2.5; zz = z
    for k in range(n):
        s = w * (1 - k * .07); h = H / n; S.box((s, s, h * .97), (x, y, zz + h / 2), m if k % 2 == 0 else white, (0, 0, A + (k % 2) * .0), .16); q = Vector((x, y, zz + h * .52)) - Vector((-math.sin(A), math.cos(A), 0)) * s * .5
        S.lathe([(s * .19, 0), (s * .19, .05)], q, navy, 24, rot=(math.pi / 2, 0, A)); S.lathe([(s * .15, 0), (s * .15, .07)], q, lit, 24, rot=(math.pi / 2, 0, A)); zz += h
    S.box((w * .86, w * .86, .3), (x, y, zz + .1), white, (0, 0, A), .08)
    for a in (-1, 0, 1): S.box((w * .2, w * .84, .36), Vector((x, y, zz + .4)) + Vector((math.cos(A), math.sin(A), 0)) * a * w * .32, m, (0, 0, A), .06)
    if flag:
        S.tube([(x, y, zz), (x, y, zz + 2.2)], .06, white, 6); X = Vector((math.cos(A), math.sin(A), 0)); v = [Vector((x, y, zz + 2.15)), Vector((x, y, zz + 1.25)), Vector((x, y, zz + 1.7)) + X * 1.35]; S.mesh('flag', v, [(0, 1, 2)], roof, smooth=False); S.ball(.13, (x, y, zz + 2.25), gem, sub=2)
    else: S.lathe([(w * .5, 0), (w * .3, .9), (.01, 1.7)], (x, y, zz + .3), roof, 4, rot=(0, 0, A + math.pi / 4), smooth=False); star(S, (x, y, zz + 2.15), .4, gem, A, 5)

def windmill(S, p, H, white, c1, c2, wood, hub, A):
    x, y, z = p; Y = Vector((-math.sin(A), math.cos(A), 0)); X = Vector((math.cos(A), math.sin(A), 0)); S.lathe([(H * .22, 0), (H * .14, H * .78), (H * .15, H * .8)], p, white, 8, rot=(0, 0, A + .39), smooth=False); S.lathe([(H * .19, 0), (H * .12, H * .13), (.01, H * .24)], (x, y, z + H * .8), c1, 8, rot=(0, 0, A + .39), smooth=False); c = Vector((x, y, z + H * .76)) - Y * H * .2; S.ball(H * .045, c, hub, sub=3)
    for i in range(4):
        a = i / 4 * math.tau + .42; d = X * math.cos(a) + Vector((0, 0, math.sin(a))); t = X * -math.sin(a) + Vector((0, 0, math.cos(a))); S.tube([c, c + d * H * .5], H * .012, wood, 6)
        for k in range(3): q = c + d * H * (.17 + k * .125) + t * H * .05; S.box((H * .115, H * .02, H * .10), q, (c2 if (k + i) % 2 else white), (0, -a, A), .03)
    S.box((H * .1, .1, H * .17), Vector((x, y, z + H * .09)) - Y * H * .2, c2, (0, 0, A), .04)
