"""Dark Universe: a moonlit graveyard under a mountain castle. Classic gothic horror, our own buildings."""
import math
import numpy as np
from mathutils import Vector
from kit import *
from noise2 import fbm
from pieces import *

def build(S):
    boss, leader, catch = S.variant == 'boss', S.variant == 'leader', S.view == 'catch'
    S.haze.update(color='#5a56a0' if not boss else '#7a3050', color2='#37337a' if not boss else '#2e1436', start=15, length=62, power=1.15, max=.93, zlow=-2, zhigh=26)
    R = S.rng
    stone = S.mat('stone', '#6d6a86', dark='#3b3854', scale=2.2, top='#4f6a48', top_amt=.42, bump=.5)
    stone2 = S.mat('stone2', '#a09cb8', dark='#6b6788', scale=1.6, top='#6a8a62', top_amt=.2, bump=.5)
    dark = S.mat('dark', '#2d2a44', dark='#1a182c', scale=1.0, bump=.3)
    bark = S.mat('bark', '#3a3044', dark='#1d1828', scale=3, bump=.6, sway=.12)
    roof = S.mat('roof', '#3b3f66', dark='#22254a', scale=2)
    iron = S.mat('iron', '#23212f', rough=.45, metal=.4, ao=0)
    grassm = S.mat('grass', '#ffffff', attr=True, var=.08, sway=.75, translucent=.25)
    earth = S.mat('earth', '#55506a', dark='#2f2b42', scale=.9, detail=6, bump=.6, bump_scale=5)
    pump = S.mat('pumpkin', '#d9752a', dark='#9c4316', scale=2, ao=.6)
    win = S.mat('window', '#40301c', emit='#ffb14a' if not boss else '#ff5a3a', power=3.5, haze=False)
    flame = S.mat('flame', '#5a4020', emit='#ff9a30', power=5, haze=False)
    green = S.mat('ooze', '#20402a', emit='#68ff9a', power=5, haze=False)

    # ---- the land
    def h(x, y):
        k = S.flat(x, y, .8, 10); d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y
        return -.1 + k * (fbm(x * .11, y * .11, 4) * 1.5 + .25) + np.clip((d - 26) / 60, 0, 1) ** 1.4 * 9 * (.6 + fbm(x * .03, y * .03, 3))
    S.hf = h
    S.terrain(h, earth)
    # flagstones between and around the pads
    for i in range(330 if not catch else 260):
        d = R.uniform(3.5, 27); s = R.uniform(-1.5, 1.7); p = S.at(d, s); path = abs(s * d * .26 - 1.0 - math.sin(d * .25) * 1.4) < 1.5 + (3.6 if d < 16 else .3) * R.random()
        if not path or S.clear(p.x, p.y, .28) < 0: continue
        r = R.uniform(.28, .55); o = S.lathe([(r, -.1), (r * .97, .0), (r * .86, .035)], (p.x, p.y, float(h(p.x, p.y)) + .055), stone2, seg=R.choice([5, 6, 7]), rot=(R.gauss(0, .03), R.gauss(0, .03), R.uniform(0, 6)), scale=(1, R.uniform(.7, 1), 1), smooth=False, bevel=.03)
    # the ritual-style stone discs the Unis stand on
    for (cx, cy), r in S.pads: disc(S, cx, cy, r, stone2, stone, 'pad')

    # ---- grass, dead leaves
    sp = S.scatter(46000, 2.2, 34, 3.0, clump=.3, clump_scale=.5, clear=.15); S.grass(sp, grassm, .22, ('#7fae86', '#6a9c8a', '#93a884', '#7d86ac'), .026, .5, h)

    # ---- graves, fence, lamps
    def grave(p, kind, s=1.0):
        z = float(h(p.x, p.y)); ry = S.facing(p) + R.uniform(-.45, .45); tl = (R.uniform(-.14, .05), R.uniform(-.13, .13), ry)
        if kind == 0:   # round-topped slab
            pr = [(-.42, 0), (.42, 0), (.42, .8)] + [(math.cos(a) * .42, .8 + math.sin(a) * .42) for a in np.linspace(0, math.pi, 12)][1:-1] + [(-.42, .8)]
            v = [(x, -.11, q) for x, q in pr] + [(x, .11, q) for x, q in pr]; n = len(pr); f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
            S.bevel(S.put(S.mesh('grave', v, f, stone), (p.x, p.y, z - .1), tl, s * 1.15), .035); S.box((1.05 * s, .5 * s, .16), (p.x, p.y, z + .03), stone, (0, 0, ry), .03)
        elif kind == 1:   # cross
            S.box((.2 * s, .17 * s, 1.5 * s), (p.x, p.y, z + .72 * s), stone, tl, .035); S.box((.82 * s, .17 * s, .2 * s), (p.x, p.y, z + 1.05 * s), stone, tl, .035); S.box((.6 * s, .5 * s, .22), (p.x, p.y, z + .05), stone, (0, 0, ry), .04)
        else:   # obelisk
            S.box((.75 * s, .75 * s, .35), (p.x, p.y, z + .12), stone, (0, 0, ry), .04); S.box((.45 * s, .45 * s, 1.7 * s), (p.x, p.y, z + 1.1 * s), stone, tl, .035, taper=.62); S.lathe([(.2 * s, 0), (.01, .26 * s)], (p.x, p.y, z + 1.93 * s), stone, 4, rot=(0, 0, ry + math.pi / 4), smooth=False)
    spots = [(15.5, -.98, 0, 1), (18, -.62, 1, 1.05), (20, -1.25, 2, 1.2), (21.5, -.25, 0, .95), (24, .52, 1, 1.0), (19.5, 1.35, 0, 1.15), (23, 1.7, 2, 1.2), (26, .02, 0, 1.1), (27, -.8, 0, 1.2), (28.5, 1.0, 0, 1.1), (30, -.45, 1, 1.25), (15, 1.8, 1, 1.1), (16, -1.9, 0, 1.2), (12, -2.2, 2, 1.1), (25, 2.4, 0, 1.2), (24, -2.2, 1, 1.3), (32, .35, 2, 1.2), (35, -1.2, 0, 1.3), (36, .8, 0, 1.3)]
    if catch: spots = [(10.6, -1.15, 0, 1), (11.6, 1.25, 1, 1.1), (13.5, -.62, 2, 1.0), (14.5, .82, 0, 1), (17, -1.3, 1, 1.2), (18, .25, 0, 1.0), (19, 1.6, 2, 1.2), (21, -.4, 0, 1.1), (23, .8, 1, 1.2), (9, -2.6, 0, 1.1), (9.5, 2.7, 0, 1.2), (24, -1.1, 0, 1.2), (28, .1, 0, 1.3), (14, -2.6, 2, 1.2), (15, 2.5, 0, 1.1)]
    for d, s, k, q in spots:
        p = S.at(d, s)
        if S.clear(p.x, p.y, .5) > 0: grave(p, k, q)

    def lamp_post(p, H=3.0, pw=130):
        z = float(h(p.x, p.y)); a = S.facing(p); S.lathe([(.26, 0), (.24, .18), (.11, .3), (.075, .6), (.06, H * .8), (.09, H * .82), (.05, H * .86), (.05, H)], (p.x, p.y, z - .05), iron, 12)
        t = Vector((p.x, p.y, z + H)); S.lathe([(.14, 0), (.24, .42), (.24, .45)], t, S.mat('glass', '#5a3c18', emit='#ffb050', power=9, haze=False), 6, smooth=False); S.lathe([(.32, 0), (.2, .16), (.05, .3), (.03, .42)], t + Vector((0, 0, .45)), iron, 6, smooth=False)
        for i in range(6): b = i / 6 * math.tau; S.tube([t + Vector((math.cos(b) * .15, math.sin(b) * .15, 0)), t + Vector((math.cos(b) * .255, math.sin(b) * .255, .45))], .017, iron, 5)
        S.lamp(t + Vector((0, 0, .22)) - S.fwd * .3, '#ffa545', pw)
    for d, s in ([(17.2, .98), (22.5, -.72), (31, .62), (14, -2.0), (22, 2.1)] if not catch else [(11.2, .98), (15.5, -.98), (24, .5), (12, -2.4), (17, 2.3)]): lamp_post(S.at(d, s))

    def fence(d, s0, s1, gap=None):
        n = int(abs(s1 - s0) * d * S.v['phone'] / .34); last = None
        for i in range(n + 1):
            s = s0 + (s1 - s0) * i / n; p = S.at(d + math.sin(s * 3) * .5, s); z = float(h(p.x, p.y))
            if gap and gap[0] < s < gap[1]: last = None; continue
            big = i % 7 == 0; H = 1.75 if big else 1.4; S.tube([(p.x, p.y, z - .2), (p.x, p.y, z + H)], .05 if big else .026, iron, 6); S.cone(.085 if big else .055, .2, (p.x, p.y, z + H), iron, 6)
            if last is not None:
                for q in (.35, 1.2): S.tube([(last[0], last[1], last[2] + q), (p.x, p.y, z + q)], .025, iron, 5)
            last = (p.x, p.y, z)
    fence(29 if not catch else 20, -3.6, 3.6, (.12, .52) if not catch else (-.3, .3))
    # a pair of gate pillars with pumpkins
    g0 = 29 if not catch else 20
    for s in ((.12, .52) if not catch else (-.3, .3)):
        p = S.at(g0, s); z = float(h(p.x, p.y)); S.box((.7, .7, 2.5), (p.x, p.y, z + 1.1), stone2, (0, 0, S.facing(p)), .06); S.box((.95, .95, .2), (p.x, p.y, z + 2.42), stone2, (0, 0, S.facing(p)), .05); S.ball(.34, (p.x, p.y, z + 2.86), stone2)

    def pumpkin(p, r):
        z = float(h(p.x, p.y)); prof = [(r * math.sin(a), r * .8 * (1 - math.cos(a))) for a in np.linspace(.12, math.pi - .12, 14)]; o = S.lathe(prof, (p.x, p.y, z - .04), pump, 40, rot=(R.uniform(-.1, .1), R.uniform(-.1, .1), R.uniform(0, 6)))
        for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); k = 1 - .13 * abs(math.sin(a * 5)) ** .5 * 0 - .11 * (1 - abs(math.sin(a * 5))); v.co.x *= k; v.co.y *= k
        S.tube([(p.x, p.y, z + r * 1.42), (p.x + r * .1, p.y, z + r * 1.75), (p.x + r * .35, p.y, z + r * 1.9)], [r * .13, r * .1, r * .08], S.mat('stem', '#56663a'), 6)
        # a carved face, lit from inside
        a0 = S.facing(p) - math.pi / 2; f = lambda dx, dz: (p.x + math.cos(a0) * r * .93 - math.sin(a0) * dx * r, p.y + math.sin(a0) * r * .93 + math.cos(a0) * dx * r, z + dz * r)
        for q in (-.34, .34): S.lathe([(r * .17, 0), (r * .17, r * .1)], f(q, .98), flame, 3, rot=(math.pi / 2, math.pi / 2 * 3 + (.0), a0 + math.pi / 2), smooth=False)
        for q in np.linspace(-.42, .42, 7): S.box((r * .15, r * .12, r * .15), f(q, .5 + q * q * .8), flame, (0, .78, a0 + math.pi / 2), 0)
        S.lamp((p.x + math.cos(a0) * r * 1.6, p.y + math.sin(a0) * r * 1.6, z + r * .8), '#ff9a3a', 16, .1)
    for d, s, r in ([(13.6, .93, .42), (14.6, 1.12, .3), (20.2, -.98, .4), (12.2, -1.6, .45), (18.5, 1.7, .45)] if not catch else [(9.0, -.92, .4), (9.7, -1.14, .27), (9.6, 1.05, .33), (13, 1.5, .4)]):
        p = S.at(d, s)
        if S.clear(p.x, p.y, r) > 0: pumpkin(p, r)

    # ---- trees
    for i, (d, s, H) in enumerate([(24, 1.62, 11), (22, -1.55, 10), (33, -.98, 12), (38, 1.15, 12), (17, 2.7, 10), (18, -2.8, 11), (44, -.45, 13), (30, 2.4, 13), (34, -2.0, 13)] if not catch else [(13.5, -1.5, 9.5), (14.5, 1.62, 10), (22, -.95, 11), (25, 1.0, 11), (12, 3.0, 9), (12, -3.2, 9), (32, .35, 11), (30, -.4, 12)]):
        p = S.at(d, s); S.bare_tree((p.x, p.y, float(h(p.x, p.y))), H, bark, seed=11 + i, rot=R.uniform(0, 6))

    # ---- crypt
    p = S.at(27.5, -1.02) if not catch else S.at(19, 1.18); crypt(S, p, float(h(p.x, p.y)), stone2, stone, roof, dark, green)

    # ---- far: mountains, forest, castle
    mount = S.mat('mount', '#38365c', dark='#25233f', scale=.12, detail=8, ao=0, bump=0)
    for d, k, sd in ((80, .34, 1), (112, .56, 5)): ridge(S, d, d * S.sky * k, 60, sd, mount)
    pine = S.mat('pine', '#2c3350', dark='#1c2140', scale=.6, ao=.3)
    for i in range(170):
        d = R.uniform(46, 74); s = R.uniform(-2.8, 2.8); p = S.at(d, s); H = R.uniform(4, 8) * (.55 if abs(s - (.56 if not catch else -.45)) < .42 else 1); z = float(h(p.x, p.y)) - .4
        if i < 5: BASE = None
        for q in range(4): S.lathe([(H * .2 * (1 - q * .2), 0), (H * .02, H * .42)], (p.x, p.y, z + H * (.1 + q * .2)), pine, 8, rot=(0, 0, R.random() * 6))
    cs = 96 * S.sky * (.35 if not catch else .28); p = S.at(96, .56 if not catch else -.45); castle(S, p, cs, S.mat('castle', '#3a3562', dark='#262246', scale=.4), roof, win, mount, 96 * S.sky * .24)

    if boss: ritual(S, stone, S.mat('rune', '#401018', emit='#ff3a4c', power=3, haze=False), '#ff3a50')
    if leader: banners(S, iron, S.mat('banner', '#6a1430', dark='#3c0a1e', sway=.9, translucent=.2), S.mat('gold', '#d8a848', metal=.7, rough=.35), flame, '#ffa545')

    # ---- light: a big cold moon from behind, soft violet sky
    if boss: S.light_sky('#30143c', '#7a2c50', '#241224', .85); S.light_sun('#ff8a90', 2.4, 28 if not catch else -30, 36, 4)
    else: S.light_sky('#3a3f8a', '#7a74c4', '#332e52', 1.25); S.light_sun('#c4d0ff', 4.2, 30 if not catch else -32, 40, 4)
    S.glow_tint = None

