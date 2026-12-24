"""Wizarding World: a crooked village lane at the edge of an enchanted wood, just after sunset. Our own houses, trees and creatures' haunts."""
import math
import numpy as np
from mathutils import Vector, Matrix
from kit import *
from noise2 import fbm
from pieces import *

def build(S):
    boss, leader, catch = S.variant == 'boss', S.variant == 'leader', S.view == 'catch'; R = S.rng
    S.haze.update(color='#8a62b8' if not boss else '#3f6a7a', color2='#4f3f8e' if not boss else '#2a3a66', start=17, length=80, power=1.1, max=.9, zlow=-2, zhigh=24)
    cob = S.mat('cobble', '#9a8fa6', dark='#64597a', scale=1.4, top='#6f8a5a', top_amt=.02, bump=.5)
    mort = S.mat('mortar', '#5d5670', dark='#3f3a54', scale=1.2, detail=6, bump=.6, bump_scale=6)
    moss = S.mat('moss', '#5f8a56', dark='#3c6048', scale=.8, detail=5, bump=.4)
    plaster = [S.mat('pl%d' % i, c, dark=k, scale=1.1, detail=5, bump=.25) for i, (c, k) in enumerate((('#d9c3a4', '#a58a78'), ('#b9a6cf', '#86739f'), ('#a9c0b2', '#73897f'), ('#d8a79c', '#a0726c')))]
    beam = S.mat('beam', '#5a3d38', dark='#38262a', scale=4, bump=.5, bump_scale=14)
    roofs = [S.mat('rf%d' % i, c, dark=k, scale=2.6, var=.25, top='#6f8f56', top_amt=.12, bump=.5) for i, (c, k) in enumerate((('#4b4a86', '#2d2b58'), ('#7a4468', '#4b2844'), ('#3f6f78', '#24474f')))]
    stone = S.mat('stone', '#8f879e', dark='#5a526c', scale=1.8, top='#6f8a5a', top_amt=.25, bump=.5)
    win = S.mat('window', '#6a4a24', emit='#ffb84e' if not boss else '#7affd8', power=2.6, haze=False)
    lan = S.mat('lantern', '#6a4a24', emit='#ffc260', power=3.6, haze=False); iron = S.mat('iron', '#2f2a3c', rough=.45, metal=.5); gold = S.mat('gold', '#d9a94a', metal=.75, rough=.35)
    bark = S.mat('bark', '#5b4560', dark='#352a44', scale=3, bump=.7, sway=.1); leaf = S.mat('leaf', '#ffffff', attr=True, var=.05, sway=.7, translucent=.3)
    grassm = S.mat('grass', '#ffffff', attr=True, var=.08, sway=.8, translucent=.3)
    cap = [S.mat('cap%d' % i, c, dark=k, scale=1.2, emit=e, power=.5, rough=.55) for i, (c, k, e) in enumerate((('#d8589a', '#8a2f78', '#ff7ac8'), ('#4aa8c8', '#24688e', '#5ae0ff'), ('#e09a4a', '#a85a30', '#ffb86a')))]
    stem = S.mat('stem', '#efe0d0', dark='#b8a4b0', scale=2, emit='#ffd0f0', power=.07); gill = S.mat('gill', '#f0c8e8', emit='#ffb0ee', power=1.6, haze=False)
    potion = S.mat('potion', '#2a5a3a', emit='#7affa0', power=3.2, haze=False); rune = S.mat('softrune', '#4a3a7a', emit='#b890ff' if not boss else '#ffcf5a', power=1.5 if not boss else 2.6, haze=False)

    def lane(x, y):
        d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y; l = (x - S.cam.x) * S.right.x + (y - S.cam.y) * S.right.y; c = .25 + math.sin(d * .11) * 1.4 if np.ndim(d) == 0 else .25 + np.sin(d * .11) * 1.4; w = 4.2 - np.clip((d - 12) / 26, 0, 1) * 1.9; return np.abs(l - c) - w
    def h(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y; k = S.flat(x, y, .6, 9); off = np.clip(lane(x, y) / 3.0, 0, 1); return -.1 + k * (fbm(x * .15, y * .15, 4) * .5) + off * (.25 + fbm(x * .2, y * .2, 4) * 1.2) * k + np.clip((d - 24) / 60, 0, 1) ** 1.3 * 10
    S.hf = h; S.terrain(h, mort)
    vm = S.scatter(1500, 2, 46, 3, keep=lambda x, y: lane(x, y) > .2, clear=.5)
    S.leaves([((x, y, float(h(x, y)) - .12), R.uniform(.35, .8)) for x, y in vm[:420]], leaf, per=520, size=.09, hues=('#6f9a5a', '#5b8560', '#87ab62', '#4d7466'))
    # rounded cobbles in rows
    V = 0
    for d in np.arange(3.0, 34, .37):
        n = 36
        for i in range(n):
            l = (i - n / 2 + (.5 if int(d / .37 + .01) % 2 else 0)) * .40 + R.uniform(-.05, .05); p = S.cam + S.fwd * (d + R.uniform(-.05, .05)) + S.right * l
            if lane(p.x, p.y) > R.uniform(-.5, .15) or S.clear(p.x, p.y, .12) < 0 or R.random() < .03: continue
            z = float(h(p.x, p.y)); r = R.uniform(.185, .215)
            if V == 0: V = S.ball(1, (0, 0, -50), cob, sub=2, lump=.12)
            S.copy(V, (p.x, p.y, z - .02), (0, 0, R.uniform(0, 6.3)), (r * 1.08, r, .1 * R.uniform(.7, 1.2)))
    for (cx, cy), r in S.pads: rune_disc(S, cx, cy, r, stone, cob, rune, gold)
    sp = S.scatter(20000, 2.0, 32, 3.0, keep=lambda x, y: lane(x, y) > -.1, clump=.35, clump_scale=.6, clear=.15); S.grass(sp, grassm, .26, ('#7aa860', '#5f9470', '#94b86a', '#6a86a0'), .026, .55, h)

    # ---- crooked houses either side
    hs = [(20.5, -1.62, 3.4, 3.0, 2, .5), (27, 1.42, 3.8, 3.2, 3, -.55), (30, -1.18, 3.4, 3.0, 3, .5), (37, 1.12, 3.8, 3.4, 2, -.4), (16.5, 2.35, 3.8, 3.2, 2, -.6), (40, -1.05, 4, 3.4, 2, .4), (24, -2.7, 4, 3.4, 3, .5), (47, .62, 4, 3.4, 3, -.2), (52, -.55, 4.2, 3.6, 3, .2), (30, 2.7, 4, 3.4, 3, -.5)] if not catch else [(14.2, -1.62, 3.0, 2.7, 3, .55), (16, 1.62, 3.2, 2.9, 3, -.55), (22, -1.15, 3.4, 3, 3, .45), (25, 1.12, 3.6, 3, 4, -.45), (34, -.62, 3.8, 3.2, 3, .2), (38, .66, 4, 3.4, 4, -.2), (12, 3.2, 3.6, 3, 2, -.6), (12, -3.3, 3.6, 3, 2, .6)]
    for i, (d, s, w, dp, fl, rot) in enumerate(hs): p = S.at(d, s); cottage(S, (p.x, p.y, float(h(p.x, p.y)) - .1), w, dp, fl, S.facing(p) + rot, plaster[i % 4], beam, roofs[i % 3], win, stone, lan, iron, sign=i % 2 == 0)
    # far hillside with more roofs, and the great tree
    for d, k, sd in ((84, .40, 2), (118, .60, 8)): ridge(S, d, d * S.sky * k, 60, sd, S.mat('hill', '#5a4a86', dark='#40366a', scale=.15, detail=8))
    for i in range(26): p = S.at(R.uniform(56, 80), R.uniform(-2.6, 2.6)); cottage(S, (p.x, p.y, float(h(p.x, p.y)) - .3), 3.4, 3.2, R.choice([2, 3, 3]), S.facing(p) + R.uniform(-.6, .6), plaster[i % 4], beam, roofs[i % 3], win, stone, None, None, simple=True)
    p = S.at(66, .30) if not catch else S.at(60, -.38); great_tree(S, (p.x, p.y, float(h(p.x, p.y)) - .5), 66 * S.sky * (1.0 if not catch else .62), bark, leaf, lan, boss)

    # ---- mushrooms
    for d, s, H, c in ([(14.4, 1.06, 1.5, 0), (15.2, 1.24, .9, 1), (15.9, .98, .55, 0), (18.5, -1.12, 1.7, 1), (19.4, -.98, .8, 2), (12.6, -1.75, 1.2, 0), (21, 1.12, 1.9, 2), (10.5, 1.9, 1.0, 1), (22.5, -.62, .8, 0)] if not catch else [(9.4, -1.15, 1.35, 0), (9.9, -1.42, .8, 1), (10.4, -.98, .5, 0), (9.8, 1.22, .75, 2), (10.6, 1.42, 1.5, 1), (16, -.66, 1.1, 2), (12.5, 2.4, 1.8, 0)]):
        p = S.at(d, s)
        if S.clear(p.x, p.y, H * .35) > 0: mushroom(S, (p.x, p.y, float(h(p.x, p.y)) - .08), H, cap[c], stem, gill, ('#ff90d8', '#6ad8ff', '#ffb870')[c])
    # ---- lamp posts and strings of lanterns over the lane
    for d, s in ([(19.2, .92), (24.5, -.72), (33, .56), (13.2, -2.1)] if not catch else [(12, -.98), (13, 1.05), (21, -.5)]): crook_lamp(S, S.at(d, s), h, iron, lan, 1 if s < 0 else -1)
    for (d0, s0, z0, d1, s1, z1, n) in ([(21, -1.45, 4.4, 25.5, 1.32, 5.0, 9), (31, -1.05, 5.4, 36, 1.02, 5.8, 9), (17, 2.2, 4.4, 27, 1.35, 5.2, 6)] if not catch else [(14.6, -1.45, 5.4, 16.2, 1.45, 5.8, 9), (22, -1.0, 6.4, 25, 1.0, 7.4, 9)]):
        a, b = S.at(d0, s0, z0), S.at(d1, s1, z1); pts = [a.lerp(b, t) - Vector((0, 0, math.sin(t * math.pi) * 1.1)) for t in np.linspace(0, 1, 30)]; S.tube(pts, .018, iron, 5)
        for i in range(n): q = pts[int((i + .7) / (n + .4) * 29)]; paper_lantern(S, q, .17, [lan, S.mat('lp', '#6a2a5a', emit='#ff8ad0', power=2.4, haze=False), S.mat('lb', '#2a5a6a', emit='#8ae0ff', power=2.2, haze=False)][i % 3], iron, light=(i % 3 == 1))
    # ---- a potion stall's cauldron, crates, books, an owl on a post
    p = S.at(17.2, 1.42) if not catch else S.at(11.4, 1.0); cauldron(S, (p.x, p.y, float(h(p.x, p.y))), .62, iron, potion, beam)
    for d, s in ([(16.4, -1.62), (17.3, -1.42), (18.2, 1.62)] if not catch else [(11.6, -1.35), (12.3, 1.5)]):
        p = S.at(d, s); z = float(h(p.x, p.y)); S.box((.7, .7, .62), (p.x, p.y, z + .28), beam, (0, 0, R.uniform(0, 1.5)), .03); bk = [plaster[3], cap[1], roofs[0]]
        for i in range(3): S.box((.42, .3, .09), (p.x + R.uniform(-.05, .05), p.y, z + .64 + i * .095), bk[i], (0, 0, R.uniform(-.5, .5)), .015)
    p = S.at(20.6, .98) if not catch else S.at(13.2, -1.28); owl(S, (p.x, p.y, float(h(p.x, p.y))), beam, S.mat('owl', '#c9a27a', dark='#8d6a52', scale=5), S.mat('owlw', '#f6ead6'), S.mat('eye', '#5a4010', emit='#ffd84a', power=1.6, haze=False), iron)
    # ---- twisted trees framing the shot
    for i, (d, s, H) in enumerate([(23, 2.05, 9.5), (17.5, -2.35, 9), (34, -1.75, 11), (33, 1.95, 11)] if not catch else [(12.5, -2.35, 9), (13.5, 2.45, 9.5), (28, -1.7, 12), (30, 1.8, 12)]):
        p = S.at(d, s); o, tips = S.bare_tree((p.x, p.y, float(h(p.x, p.y)) - .1), H, bark, seed=40 + i, levels=2, spread=.7); hu = (('#c86ac8', '#e08ad0', '#9a5ac0'), ('#4fb0a8', '#6acab0', '#3f8a9a'), ('#d8788a', '#f0a080', '#b05a8a'))[i % 3]; S.leaves([(tuple(t), R.uniform(.8, 1.3)) for t in tips if t.z > H * .35][:26], leaf, per=520, size=.17, hues=hu)

    if boss: ritual(S, stone, S.mat('rune', '#403010', emit='#ffc84a', power=3, haze=False), '#ffc040')
    if leader: banners(S, iron, S.mat('banner', '#4a2a8a', dark='#2c1858', sway=.9, translucent=.2), gold, S.mat('flame', '#3a2a6a', emit='#a070ff', power=4, haze=False), '#a880ff', crest=8)
    if boss: S.light_sky('#2a4a78', '#4a8a90', '#2a2c4c', 1.0); S.light_sun('#9affe0', 1.8, 32, 40, 5)
    else: S.light_sky('#4a48a0', '#c48ac8', '#4a3c66', 1.35); S.light_sun('#ffc4b0', 2.6, 38 if not catch else -34, 28, 5)

def rune_disc(S, cx, cy, r, mat, mat2, rune, gold):
    disc(S, cx, cy, r, mat, mat2, 'pad', inlay=mat2); S.lathe([(r * .74, 0), (r * .74, .012), (r * .705, .012), (r * .705, 0)], (cx, cy, .0), gold, 64, cap=False); n = 12
    for i in range(n): a = (i + .5) / n * math.tau; glyph(S, Vector((cx + math.cos(a) * r * .85, cy + math.sin(a) * r * .85, .012)), a + 1.57, .13, rune, S.rng, flat=True)
    for k in (0, 1):   # two squares make an eight-pointed star
        pts = [Vector((cx + math.cos(i / 4 * math.tau + k * math.pi / 4 + .3) * r * .66, cy + math.sin(i / 4 * math.tau + k * math.pi / 4 + .3) * r * .66, .004)) for i in range(5)]; [S.tube([pts[i], pts[i + 1]], .02, gold, 6) for i in range(4)]

def cottage(S, p, w, dp, floors, a, wall, beam, roof, win, stone, lan, iron, sign=False, simple=False):
    """a leaning timber house: each floor juts out over the one below, the roof bends like a hat"""
    R = S.rng; m = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z'); fh = 1.95; lx = R.uniform(-.09, .09); ly = R.uniform(-.05, .02); q = lambda x, y, z: m @ Vector((x + lx * z, y + ly * z, z)); z = 0; W, D = w, dp; S.box((W * 1.04, D * 1.04, .5), q(0, 0, .2), stone, (0, 0, a), .06)
    for f in range(floors):
        tilt = (R.uniform(-.025, .025), R.uniform(-.035, .035), a); S.box((W, D, fh), q(0, 0, z + fh / 2 + .1), wall, tilt, .03)
        if not simple:
            for x in (-W / 2, -W / 6, W / 6, W / 2): S.box((.15, .13, fh), q(x * .98, -D / 2 - .02, z + fh / 2 + .1), beam, tilt, .02)
            for zz in (.14, fh): S.box((W * 1.05, .17, .17), q(0, -D / 2 - .03, z + zz + .06), beam, tilt, .02)
            for sg in (-1, 1): S.box((.12, .1, fh * .95), q(sg * W / 3, -D / 2 - .02, z + fh / 2 + .1), beam, (0, sg * .32, a), .02); S.box((.14, D, .15), q(sg * W / 2, 0, z + fh + .06), beam, tilt, .02)
        for i, x in enumerate((-W / 3, 0, W / 3)):
            if f == 0 and i == 1: continue
            if R.random() < (.66 if not simple else .6):
                S.box((W * .17, .08, fh * .44), q(x, -D / 2 - .05, z + fh * .58), win, tilt, 0)
                if not simple: S.box((.045, .1, fh * .46), q(x, -D / 2 - .07, z + fh * .58), beam, tilt, 0); S.box((W * .18, .1, .045), q(x, -D / 2 - .07, z + fh * .58), beam, tilt, 0); S.box((W * .22, .22, .08), q(x, -D / 2 - .12, z + fh * .33), beam, tilt, .015)
        for sg in (-1, 1):
            if R.random() < .7: S.box((.08, D * .2, fh * .4), q(sg * (W / 2 + .02), R.uniform(-.2, .2) * D, z + fh * .58), win, tilt, 0)
        if f == 0 and not simple:
            S.box((W * .24, .14, fh * .72), q(0, -D / 2 - .06, fh * .42), beam, tilt, .03); S.lathe([(W * .12, 0), (W * .12, .13)], q(0, -D / 2 + .01, fh * .78), beam, 20, rot=(math.pi / 2, 0, a)); S.ball(.05, q(W * .08, -D / 2 - .16, fh * .42), S.mat('gold', '#d9a94a'), sub=1)
        z += fh; W *= 1.09; D *= 1.09
    # the bent roof
    H = w * 1.12; n = 9; v = []; bx, by = R.uniform(-.34, .34) * w * .5, R.uniform(-.1, .15) * w
    for j in range(n):
        t = j / (n - 1); k = (1 - t) ** 1.35; e = 1.16 if j == 0 else 1.0
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v.append(q(sx * W / 2 * (k * .97 + .03) * e * 1.06 + bx * t * t, sy * D / 2 * (k * .97 + .03) * e * 1.06 + by * t * t, z + .02 + H * t - (.12 if j == 0 else 0)))
    f = [(j * 4 + i, j * 4 + (i + 1) % 4, (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i) for j in range(n - 1) for i in range(4)] + [(3, 2, 1, 0), tuple(range((n - 1) * 4, n * 4))]; S.mesh('hat', v, f, roof, smooth=False)
    if simple: return
    for j in range(1, n - 1):   # rows of slates
        t = (j - .15) / (n - 1); k = (1 - t) ** 1.35; [S.box((W * 1.06 * k, .07, .06), q(bx * t * t, -D / 2 * 1.075 * k + by * t * t - .02, z + H * t), roof, (0, 0, a), .01)]
    S.box((W * .3, .5, .62), q(bx * .06, -D * .40, z + H * .17), wall, (0, 0, a), .02); S.box((W * .16, .08, .38), q(bx * .06, -D * .40 - .27, z + H * .17), win, (0, 0, a), 0); vv = [q(x, y, zz) for x, y, zz in ((-W * .2, -D * .40 - .4, z + H * .17 + .28), (W * .2, -D * .40 - .4, z + H * .17 + .28), (0, -D * .40 - .4, z + H * .17 + .85), (-W * .2, -D * .1, z + H * .17 + .28), (W * .2, -D * .1, z + H * .17 + .28), (0, -D * .1, z + H * .17 + .85))]; S.mesh('dorm', vv, [(0, 1, 2), (1, 4, 5, 2), (3, 0, 2, 5)], roof, smooth=False)
    c = q(W * .3, D * .1, z + H * .2); S.box((.42, .42, H * .55), c + Vector((0, 0, H * .22)), stone, (.03, .05, a), .04); S.box((.55, .55, .12), c + Vector((0, 0, H * .5)), stone, (.03, .05, a), .03)
    S.lamp(q(0, -D / 2 - 1.1, fh * 1.1), '#ffb860', 42, .3)
    if sign and iron:
        e = q(W * .3, -D / 2 - .7, fh * 1.0); S.tube([q(W * .3, -D / 2, fh * 1.06), e + Vector((0, 0, .1))], .03, iron, 6); S.lathe([(.32, 0), (.32, .07)], e - Vector((0, 0, .32)), S.mat('gold', '#d9a94a'), 24, rot=(math.pi / 2, 0, a + 1.2)); star(S, e - Vector((0, .0, .32)), .22, beam, a + 1.2, 4)

def mushroom(S, p, H, cap, stem, gill, light):
    x, y, z = p; R = S.rng; lean = R.uniform(-.12, .12); top = Vector((x + lean * H, y, z + H * .78)); r = H * .46; S.tube([(x, y, z - .1), (x + lean * H * .3, y, z + H * .3), top], [H * .11, H * .075, H * .085], stem, 14); rot = (R.uniform(-.1, .1), R.uniform(-.12, .12), 0)
    S.lathe([(r * 1.0, .0), (r * 1.04, r * .10), (r * .93, r * .38), (r * .7, r * .62), (r * .38, r * .78), (.01, r * .83)], top, cap, 36, rot=rot, cap=False); S.lathe([(r * .14, r * .22), (r * .99, .01)], top, gill, 36, rot=rot, cap=False); w = S.mat('capspot', '#ffe9f6')
    for i in range(7): a = i / 7 * math.tau + R.random(); t = R.uniform(.35, .85); S.ball(r * R.uniform(.07, .13), top + Vector((math.cos(a) * r * t, math.sin(a) * r * t, r * .80 * math.sqrt(max(0, 1 - t * t * .92)))), w, (1, 1, .45), 2)
    S.lamp(top - Vector((0, .25, H * .22)), light, 11 * H * H, .15)

def crook_lamp(S, p, h, iron, lan, sg):
    z = float(h(p.x, p.y)); r = S.right * sg; b = Vector((p.x, p.y, z)); S.tube([b, b + Vector((0, 0, 1.4)) - r * .08, b + Vector((0, 0, 2.6)) + r * .05, b + Vector((0, 0, 3.2)) + r * .38, b + Vector((0, 0, 3.25)) + r * .78, b + Vector((0, 0, 3.0)) + r * .92], [.1, .075, .065, .055, .045, .03], iron, 8); S.lathe([(.26, 0), (.2, .2), (.1, .3)], b, iron, 12); q = b + Vector((0, 0, 2.52)) + r * .92; S.lathe([(.1, 0), (.19, .1), (.22, .28), (.15, .42)], q, lan, 8, smooth=False); S.lathe([(.27, 0), (.1, .16), (.02, .26)], q + Vector((0, 0, .4)), iron, 8, smooth=False); S.lamp(q + Vector((0, 0, .1)) - S.fwd * .4, '#ffb75a', 95, .15)

def paper_lantern(S, q, r, mat, iron, light=False):
    S.tube([q, q - Vector((0, 0, .16))], .012, iron, 4); S.lathe([(r * .45, 0), (r * .95, r * .45), (r * 1.05, r * .9), (r * .95, r * 1.35), (r * .45, r * 1.8)], q - Vector((0, 0, .16 + r * 1.8)), mat, 14); S.lathe([(r * .5, 0), (r * .5, .05)], q - Vector((0, 0, .19)), iron, 12)
    if light: S.lamp(q - Vector((0, .3, .5)), '#ffb8d8', 26, .2)

def cauldron(S, p, r, iron, potion, wood):
    x, y, z = p; S.lathe([(r * .35, 0), (r * .85, r * .18), (r * 1.08, r * .62), (r * 1.0, r * 1.05), (r * .82, r * 1.25), (r * .98, r * 1.42), (r * .98, r * 1.5), (r * .84, r * 1.5), (r * .8, r * 1.32)], (x, y, z + r * .35), iron, 32, cap=False); S.lathe([(r * .82, 0), (.01, .02)], (x, y, z + r * 1.74), potion, 28)
    for i in range(9): a = S.rng.uniform(0, 6.3); d = S.rng.uniform(0, .6) * r; S.ball(r * S.rng.uniform(.06, .17), (x + math.cos(a) * d, y + math.sin(a) * d, z + r * 1.78 + (S.rng.uniform(0, .9) * r if i > 5 else 0)), potion, sub=2)
    for i in range(3): a = i / 3 * math.tau; S.tube([(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, z + r * .5), (x + math.cos(a) * r * .85, y + math.sin(a) * r * .85, z)], r * .09, iron, 6)
    for i in range(6): a = i / 6 * math.tau; S.tube([(x + math.cos(a) * r * .9, y + math.sin(a) * r * .9, z + .05), (x - math.cos(a) * r * .2, y - math.sin(a) * r * .2, z + .16)], .07, wood, 6)
    S.lamp((x, y - .2, z + r * 2.6), '#7affa0', 45, .3)

def owl(S, p, post, brown, white, eye, dark):
    x, y, z = p; a = S.facing(p); m = Matrix.Translation((x, y, z + 1.5)) @ Matrix.Rotation(a, 4, 'Z'); q = lambda *c: m @ Vector(c); S.tube([(x, y, z - .2), (x, y, z + 1.5)], .1, post, 8); S.box((.5, .5, .1), (x, y, z + 1.5), post, (0, 0, a), .02)
    S.ball(.3, q(0, 0, .38), brown, (1, .9, 1.25)); S.ball(.22, q(0, -.12, .33), white, (1, .8, 1.2)); S.ball(.27, q(0, 0, .82), brown, (1.08, .95, .95))
    for sg in (-1, 1): S.lathe([(.12, 0), (.12, .04)], q(sg * .115, -.215, .84), white, 18, rot=(math.pi / 2, 0, a)); S.ball(.06, q(sg * .115, -.26, .84), eye, sub=2); S.cone(.08, .2, q(sg * .17, 0, 1.0), brown, 8, rot=(0, sg * .4, a)); S.ball(.18, q(sg * .27, .02, .38), brown, (.5, .9, 1.4), rot=(0, 0, a))
    S.cone(.04, .1, q(0, -.27, .8), S.mat('beak', '#e0a040'), 6, rot=(math.pi * .8, 0, a))

def great_tree(S, p, H, bark, leaf, lan, boss):
    """the enchanted wood's oldest tree, hung with lights"""
    x, y, z = p; R = S.rng; base = Vector(p); items = []
    for i in range(9): a = i / 9 * math.tau; items.append(([base + Vector((math.cos(a) * H * .19, math.sin(a) * H * .19, -.3)), base + Vector((math.cos(a) * H * .07, math.sin(a) * H * .07, H * .10)), base + Vector((math.cos(a + .6) * H * .035, math.sin(a + .6) * H * .035, H * .34)), base + Vector((math.cos(a + 1) * H * .16, math.sin(a + 1) * H * .16, H * .56)), base + Vector((math.cos(a + 1.1) * H * .33, math.sin(a + 1.1) * H * .33, H * (.62 + .08 * (i % 3))))], [H * .03, H * .05, H * .045, H * .028, H * .012]))
    S.tubes(items, bark, 8); c = []
    for i in range(30): a = i * 2.4; r = math.sqrt((i + .5) / 30) * H * .46; c.append(((x + math.cos(a) * r, y + math.sin(a) * r, z + H * (.86 - .52 * (r / (H * .46)) ** 2 * .55 + R.uniform(-.05, .05))), H * R.uniform(.11, .16)))
    S.leaves(c, leaf, per=int(5200 / H), size=H * .022, hues=('#e07ad8', '#b46ae0', '#ff9ad8', '#8a6af0') if not boss else ('#3ac0a8', '#6ae0c0', '#2a8aa0'))
    for i in range(44): a = R.uniform(0, 6.3); r = R.uniform(.12, .46) * H; q = (x + math.cos(a) * r, y - abs(math.sin(a)) * r, z + H * R.uniform(.32, .66)); S.ball(H * .0085, q, lan, sub=1)
    S.lamp((x, y - H * .5, z + H * .45), '#ffb0e8' if not boss else '#80ffe0', H * H * 14, 1)
