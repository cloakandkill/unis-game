"""Celestial Park: a marble terrace of the old gods, high above the clouds, as the first stars come out."""
import math
import numpy as np
from mathutils import Vector, Matrix
from kit import *
from noise2 import fbm
from pieces import *

def build(S):
    boss, leader, catch = S.variant == 'boss', S.variant == 'leader', S.view == 'catch'; R = S.rng
    S.haze.update(color='#f3b98a' if not boss else '#6a4a9a', color2='#8a78b8' if not boss else '#2e2a66', start=24, length=120 if not boss else 80, power=1.1, max=.85, zlow=-10, zhigh=26)
    marble = S.mat('marble', '#efe4d6', dark='#c9b6b4', scale=.8, detail=8, rough=.45, spec=.4, tex=veins('#a99aa8'))
    marble2 = S.mat('marble2', '#d9c9c4', dark='#a8949e', scale=1.0, detail=8, rough=.5, spec=.35, tex=veins('#8a7a90'))
    tileb = S.mat('tileb', '#4a5f9e', dark='#2f3f78', scale=1.4, rough=.4, spec=.5)
    gold = S.mat('gold', '#e6b04a', dark='#b27a2a', metal=.85, rough=.28); goldl = S.mat('goldl', '#c98f3a', metal=.6, rough=.4)
    rock = S.mat('rock', '#a08a8a', dark='#64586a', scale=.5, detail=8, top='#84a85c', top_amt=.45, top_scale=1.2, bump=.6, bump_scale=2)
    lawn = S.mat('lawn', '#7da052', dark='#577e44', scale=.7, detail=5, bump=.3)
    grassm = S.mat('grass', '#ffffff', attr=True, var=.08, sway=.8, translucent=.3); leaf = S.mat('leaf', '#ffffff', attr=True, var=.05, sway=.55, translucent=.25); fl = S.mat('flower', '#ffffff', attr=True, var=.05, sway=.7, translucent=.35)
    bark = S.mat('bark', '#6a5148', dark='#453438', scale=4, bump=.5)
    water = S.mat('water', '#3f7fae', dark='#2a5a90', scale=.5, rough=.08, spec=.7, water=1.0, bump=.12, bump_scale=2.2, emit='#5a9ad0', power=.0)
    flame = S.mat('flame', '#6a4a20', emit='#ffb84a', power=4.5, haze=False); starl = S.mat('starl', '#6a5a30', emit='#ffe6a0' if not boss else '#c090ff', power=3.0, haze=False)
    roofb = S.mat('dome', '#5a7ab8', dark='#3c5594', scale=1.2, rough=.4)

    edge = 31 if not catch else 25
    def h(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y; l = (x - S.cam.x) * S.right.x + (y - S.cam.y) * S.right.y; k = S.flat(x, y, .4, 5); on = np.clip((np.abs(l - .3) - 5.4) / 1.6, 0, 1)
        z = -.1 + on * k * (.25 + (fbm(x * .15, y * .15, 4) + .1) * 1.3) + np.clip((np.abs(l) - 12) / 14, 0, 1) * 2; e = edge + fbm(l * .2, l * 0 + 4.4, 4) * 6 + np.clip((np.abs(l) - 7) / 8, 0, 1) * 10; c = np.clip((d - e) / 2.5, 0, 1); return z * (1 - c) - 30 * c
    S.hf = h; S.terrain(h, lawn, far=80, ny=300)
    # the terrace: big marble flags with gold seams, a mosaic path to the temple
    lat = lambda p: (p - S.cam).dot(S.right); dep = lambda p: (p - S.cam).dot(S.fwd); T = 1.36
    for i in range(-5, 6):
        for j in range(1, 23):
            p = S.cam + S.fwd * (j * T + 1.2) + S.right * (i * T + .3); l = i * T
            if abs(l) > 5.6 or j * T + 1.2 > edge - 2.2: continue
            z = R.uniform(-.055, -.035); m = marble if (i + j) % 2 else marble2
            S.box((T * .965, T * .965, .2), (p.x, p.y, z - .1), m, (R.gauss(0, .003), R.gauss(0, .003), S.facing((S.cam.x + S.fwd.x * 50, S.cam.y + S.fwd.y * 50)) ), .02)
            if (i % 3 == 0 and j % 3 == 0) and S.clear(p.x + S.right.x * T / 2, p.y + S.right.y * T / 2, .3) > 0: star(S, Vector((p.x, p.y, 0)) + (S.right + S.fwd) * T / 2 + Vector((0, 0, z + .012)), .2, gold, 0, 4, .4, .01, flat=True)
    for sg in (-1, 1):   # steps and gold line along the edges
        a, b = S.cam + S.right * (.3 + sg * 6.35) + S.fwd * 2, S.cam + S.right * (.3 + sg * 6.35) + S.fwd * (edge - 2.5); c = (a + b) / 2; S.box((.5, (b - a).length, .3), (c.x, c.y, .0), marble, (0, 0, math.atan2(-S.fwd.x, S.fwd.y)), .05); S.box((.09, (b - a).length, .02), (c.x, c.y, .16), gold, (0, 0, math.atan2(-S.fwd.x, S.fwd.y)), 0)
    for (cx, cy), r in S.pads: star_disc(S, cx, cy, r, marble, marble2, tileb, gold)
    keep = lambda x, y: (np.abs((x - S.cam.x) * S.right.x + (y - S.cam.y) * S.right.y - .3) > 6.8) & (h(x, y) > -1)
    sp = S.scatter(26000, 2, 34, 3.4, keep=keep, clump=.2); S.grass(sp, grassm, .2, ('#8fb860', '#7aa858', '#a8c26a', '#6f9a5c'), .026, .5, h)
    q = S.scatter(2400, 3, 34, 3.2, keep=keep, clump=.0, clump_scale=.5); S.leaves([((x, y, float(h(x, y)) + .16), .2) for x, y in q[:240]], fl, per=700, size=.075, hues=('#ffd0dc', '#ff9ab8', '#fff2d8', '#c8a0f0'))

    # ---- columns, whole and broken, with a run of beam and ivy
    cols = [(15.6, 1.14, 5.2, 1), (20.2, .93, 5.2, 1), (25.4, .80, 5.2, 1), (19, -1.22, 5.2, 1), (24.6, -.94, 5.2, 1), (29, -.80, 5.2, 1), (13.4, -1.75, 2.1, 0), (12, 1.62, 1.4, 0)] if not catch else [(11.2, 1.12, 5.6, 1), (15.5, .94, 5.6, 1), (20.5, .80, 5.6, 1), (11.4, -1.12, 5.6, 1), (15.5, -.96, 5.6, 1), (20.5, -.78, 2.6, 0), (9.2, -1.8, 1.6, 0)]
    tops = []
    for d, s, H, whole in cols: p = S.at(d, s); z = max(0, float(h(p.x, p.y))); column(S, (p.x, p.y, z), .43, H, marble, marble2, gold, whole); tops.append((s > 0, d, Vector((p.x, p.y, z + H)), whole))
    for side in (True, False):
        g = sorted([t for t in tops if t[0] == side and t[3]], key=lambda t: t[1])
        for a, b in zip(g, g[1:]):
            c = (a[2] + b[2]) / 2; v = b[2] - a[2]; ang = math.atan2(-v.x, v.y); S.box((.95, v.length + .9, .42), c + Vector((0, 0, .22)), marble, (0, 0, ang), .04); S.box((1.0, v.length + .95, .12), c + Vector((0, 0, .5)), gold, (0, 0, ang), .02); S.box((1.18, v.length + 1.1, .22), c + Vector((0, 0, .68)), marble2, (0, 0, ang), .04)
        if g:
            iv = []
            for t in g[:3]:
                for k in range(26): a = k * .62; zz = k / 26 * t[2].z * .86; iv.append(((t[2].x + math.cos(a) * .46, t[2].y + math.sin(a) * .46, t[2].z - zz), R.uniform(.1, .2)))
            for a, b in zip(g, g[1:]): iv += [(tuple(a[2].lerp(b[2], u) + Vector((R.uniform(-.55, .55), 0, .55 - R.random() * .9))), R.uniform(.16, .34)) for u in np.linspace(0, 1, 16)]
            S.leaves(iv, leaf, per=1400, size=.11, hues=('#5f8f4e', '#79a855', '#4d7d52', '#93b85e'))
    # ---- the star globe (armillary sphere), fire bowls, urns, cypresses
    p = S.at(24.5, .44) if not catch else S.at(17.5, -.36); globe(S, (p.x, p.y, 0), 1.25 if not catch else 1.3, marble, gold, starl)
    for d, s in ([(17.6, -.98), (17.8, .98), (27, -.36)] if not catch else [(10.4, -1.05), (10.6, 1.05), (18, .5)]): p = S.at(d, s); firebowl(S, (p.x, p.y, .0), 1.25, goldl, flame, '#ffb050', 120)
    for d, s in ([(14.5, 1.32), (22, -1.18), (13, -2.1)] if not catch else [(9.8, 1.45), (13, -1.25)]):
        p = S.at(d, s); z = max(0, float(h(p.x, p.y))); S.lathe([(.22, 0), (.2, .08), (.1, .16), (.32, .5), (.4, .82), (.26, 1.0), (.36, 1.1), (.3, 1.1), (.2, .95)], (p.x, p.y, z), marble2, 24, cap=False); S.leaves([((p.x, p.y, z + 1.2), .42), ((p.x + .2, p.y - .1, z + 1.05), .28)], fl, per=1300, size=.1, hues=('#ff9ac0', '#ffd0e0', '#6a9a54', '#ffe8c8'))
    for d, s, H in ([(22, 1.62, 6), (27, 1.42, 7), (26, -1.55, 6.5), (31, -1.28, 7), (18, 2.2, 6), (17, -2.3, 6), (32, 1.2, 6.5)] if not catch else [(13.5, 1.75, 6.5), (18, 1.4, 7), (14, -1.8, 6.5), (19, -1.38, 7), (24, 1.18, 7), (24, -1.15, 7)]):
        p = S.at(d, s); z = float(h(p.x, p.y)); S.tube([(p.x, p.y, z - .2), (p.x, p.y, z + H * .3)], .14, bark, 7); S.leaves([((p.x, p.y, z + H * (.16 + .8 * t)), H * .115 * (math.sin(math.pi * min(1, (t * .82 + .2))) ** .8) + .08) for t in np.linspace(0, 1, 13)], leaf, per=900, size=.15, hues=('#3f6b4a', '#4f7f50', '#33594a', '#6a8f56'))

    # ---- floating islands with little temples and waterfalls, a sea of cloud below
    isl = [(58, .30, 6.0, .20, 1), (80, .84, 7.5, .52, 1), (74, -.62, 7, .30, 1), (120, -.05, 8, .62, 0), (62, 1.7, 8, .3, 1), (66, -1.75, 8, .55, 1), (130, .5, 9, .28, 0), (110, -1.1, 9, .7, 0), (100, 2.0, 11, .5, 1), (95, -2.5, 11, .2, 1)] if not catch else [(52, -.52, 5.6, .30, 1), (66, .66, 6.6, .46, 1), (110, .06, 8, .66, 0), (100, -.85, 8, .64, 0), (120, .35, 8, .16, 0), (60, 1.7, 8, .3, 1), (58, -1.8, 7, .5, 1)]
    for i, (d, s, r, k, tm) in enumerate(isl): p = S.at(d, s); island(S, (p.x, p.y, d * S.sky * k * (1 if not catch else .8)), r, rock, marble, roofb, gold, water, leaf, tm, i, lawn)
    cl = S.mat('cloudsea', '#ffe3cc' if not boss else '#8a6ac0', dark='#e0a8a0' if not boss else '#5a4490', scale=.06, detail=6, translucent=.3); pf = None
    for i in range(150):
        d = R.uniform(44, 190); s = R.uniform(-3, 3); p = S.at(d, s); r = R.uniform(4, 8.5) * (d / 90) ** .5
        if pf is None: pf = [S.ball(1, (0, 0, -200), cl, sub=4, lump=.35, lump_scale=1.1) for _ in range(4)]
        S.copy(R.choice(pf), (p.x, p.y, -9 - R.uniform(0, 3) - r * .25), (0, 0, R.uniform(0, 6.3)), (r * 1.7, r * 1.3, r * .62))

    if boss: ritual(S, marble2, S.mat('rune', '#30204a', emit='#c080ff', power=3, haze=False), '#b070ff')
    if leader: banners(S, goldl, S.mat('banner', '#2c3f86', dark='#1a2658', sway=.9, translucent=.2), gold, flame, '#ffb050', crest=8)
    if boss: S.light_sky('#3a2f86', '#8a6ac8', '#3a2f58', 1.1); S.light_sun('#c8a8ff', 2.4, 35, 40, 4)
    else: S.light_sky('#6a74c8', '#ffc4a0', '#8a6f80', 1.05); S.light_sun('#ffc890', 3.9, 50 if not catch else -48, 24, 2.5)

def veins(c):
    def t(nt, pos, col, mix):
        N, L = nt.nodes, nt.links; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 1.6; L.new(pos, n.inputs['Vector']); a = N.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[1].default_value = .5; L.new(n.outputs['Fac'], a.inputs[0]); b = N.new('ShaderNodeMath'); b.operation = 'ABSOLUTE'; L.new(a.outputs[0], b.inputs[0]); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 0; r.inputs['From Max'].default_value = .018; r.inputs['To Min'].default_value = .5; r.inputs['To Max'].default_value = 0; L.new(b.outputs[0], r.inputs['Value']); return mix(col, lin4(c), r.outputs[0])
    return t

def star_disc(S, cx, cy, r, marble, marble2, blue, gold):
    S.lathe([(r * 1.16, -.3), (r * 1.16, -.09), (r * 1.12, -.05)], (cx, cy, 0), marble2, 64, bevel=.03); S.lathe([(r * 1.05, -.2), (r * 1.05, -.012), (r * 1.03, 0)], (cx, cy, 0), marble, 64)
    S.lathe([(r * .97, 0), (r * .97, .012), (r * .925, .012), (r * .925, 0)], (cx, cy, 0), gold, 72, cap=False); S.lathe([(r * .9, 0), (r * .9, .006), (r * .5, .006), (r * .5, 0)], (cx, cy, 0), blue, 72, cap=False)
    for n, rr, m, zz in ((8, .9, marble, .009), (8, .62, gold, .012)): star(S, (cx, cy, zz), r * rr, m, .2 + (0 if n == 8 and rr > .7 else math.pi / 8), n, .55, .006, flat=True)
    S.lathe([(r * .2, 0), (r * .2, .02)], (cx, cy, 0), blue, 40)
    for i in range(16): a = (i + .5) / 16 * math.tau; star(S, (cx + math.cos(a) * r * .78, cy + math.sin(a) * r * .78, .012), r * .05, gold, a, 4, .4, .004, flat=True)

def column(S, p, r, H, m, m2, gold, whole):
    x, y, z = p; S.box((r * 3, r * 3, .24), (x, y, z + .1), m2, (0, 0, S.facing(p)), .04); S.lathe([(r * 1.38, .2), (r * 1.42, .3), (r * 1.3, .4), (r * 1.15, .44)], p, m, 28); n = 20; k = 5; rows = 12; v = []; top = H if not whole else H - .62
    for j in range(rows):
        t = j / (rows - 1); rr = r * (1.08 - .2 * t + .05 * math.sin(t * math.pi)); zz = .42 + (top - .42) * t
        for i in range(n * k): a = i / (n * k) * math.tau; u = (i % k) / k; e = (S.rng.uniform(-.25, .25) if (not whole and j == rows - 1) else 0) * 1.4; v.append((x + math.cos(a) * rr * (1 - .1 * math.sin(u * math.pi) ** .7), y + math.sin(a) * rr * (1 - .1 * math.sin(u * math.pi) ** .7), z + zz + (fbm(math.cos(a) * 1.4 + H, math.sin(a) * 1.4, 3) * 1.3 if not whole and j >= rows - 2 else 0)))
    w = n * k; f = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(rows - 1) for i in range(w)] + [tuple(range((rows - 1) * w, rows * w))]; S.mesh('col', v, f, m)
    if whole:
        S.lathe([(r * .92, 0), (r * 1.0, .06), (r * .92, .12)], (x, y, z + H - .66), gold, 28); S.lathe([(r * .9, 0), (r * 1.05, .14), (r * 1.4, .34), (r * 1.45, .4)], (x, y, z + H - .54), m, 28); S.box((r * 3.1, r * 3.1, .16), (x, y, z + H - .08), m2, (0, 0, S.facing(p)), .03)
        a = S.facing(p); M = Matrix.Translation((x, y, z + H - .27)) @ Matrix.Rotation(a, 4, 'Z')
        for sg in (-1, 1): S.tube([M @ Vector((sg * r * (1.32 + .34 * (1 - t) * math.cos(t * 9)), -r * 1.36, r * .34 * (1 - t) * math.sin(t * 9))) for t in np.linspace(0, .9, 22)], .04, gold, 6)

def globe(S, p, r, marble, gold, light):
    x, y, z = p; S.lathe([(r * .95, 0), (r * .95, .18), (r * .8, .24), (r * .5, .4), (r * .34, .7), (r * .3, 1.0), (r * .5, 1.15), (r * .5, 1.25)], p, marble, 32); c = Vector((x, y, z + 1.35 + r)); cc = lambda rot, rad, t: S.put(S.tube([(math.cos(a) * rad, math.sin(a) * rad, 0) for a in np.linspace(0, math.tau, 49)], t, gold, 8), c, rot)
    for rot, k in (((0, 0, 0), 1), ((math.pi / 2, 0, .4), 1), ((math.pi / 2, 0, 1.9), .97), ((.45, .3, 0), .93), ((1.1, -.4, .8), .88), ((-.6, .5, .3), .8)): cc(rot, r * k, r * .032)
    S.ball(r * .26, c, light, sub=3); S.tube([c - Vector((.38, 0, 1.2)) * r, c + Vector((.38, 0, 1.2)) * r], r * .025, gold, 6); star(S, c + Vector((.38, 0, 1.24)) * r, r * .16, light, S.facing(p), 5)
    for i in range(9): a = i * 2.4; b = math.asin(-.8 + 1.6 * i / 8); S.ball(r * .045, c + Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))) * r * .72, light, sub=2)
    S.lamp(c - S.fwd * r * 1.4, '#ffe0a0', 60, .4)

def island(S, p, r, rock, marble, dome, gold, water, leaf, temple, seed, lawn):
    x, y, z = p; n, m = 72, 26; a = np.linspace(0, math.tau, n, endpoint=False); v = []; out = 1 + fbm(np.cos(a) * 1.3 + seed * 3, np.sin(a) * 1.3, 4) * .8
    for j in range(m):
        t = j / (m - 1); prof = math.sqrt(max(0, min(1, t / .12))) if t < .12 else max(0.02, (1 - (t - .12) / .88)) ** .62 * (1 + .1 * math.sin(t * 17 + seed)); zz = -r * 1.25 * max(0, t - .1) ** .85 + (.0 if t > .1 else .12 * r * (1 - t / .1) * .5)
        rr = r * prof * out * (1 + fbm(np.cos(a) * 2.6 + seed, np.sin(a) * 2.6 + t * 5, 4) * .5 * t ** .5); v += [(x + math.cos(a[i]) * rr[i], y + math.sin(a[i]) * rr[i], z + zz + fbm(np.array([math.cos(a[i]) * 2 + t * 3]), np.array([math.sin(a[i]) * 2 + seed]), 3)[0] * r * .14) for i in range(n)]
    f = [(j * n + (i + 1) % n, j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n) for j in range(m - 1) for i in range(n)]; o = S.mesh('island', v, f, rock); e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = .8; f0 = -S.fwd
    if temple:   # a small round temple with a dome
        q = Vector((x, y, z + r * .05)); R = r * .40; S.lathe([(R * 1.25, 0), (R * 1.25, r * .05), (R * 1.12, r * .05), (R * 1.12, r * .1)], q, marble, 40, smooth=False)
        for i in range(9): b = i / 9 * math.tau + .2; S.lathe([(R * .115, 0), (R * .085, r * .06), (R * .08, r * .5), (R * .12, r * .56)], q + Vector((math.cos(b) * R * .92, math.sin(b) * R * .92, r * .1)), marble, 10)
        S.lathe([(R * 1.1, 0), (R * 1.14, r * .05), (R * 1.14, r * .1), (R * 1.0, r * .12)], q + Vector((0, 0, r * .66)), marble, 40); S.lathe([(R * math.cos(b), R * .82 * math.sin(b)) for b in np.linspace(0, 1.52, 12)], q + Vector((0, 0, r * .77)), dome, 36); S.lathe([(R * .1, 0), (R * .06, R * .16), (.01, R * .4)], q + Vector((0, 0, r * .77 + R * .8)), gold, 10); S.lathe([(R * .52, 0), (R * .52, r * .5)], q + Vector((0, 0, r * .1)), S.mat('inner', '#8a6a50', emit='#ffc878', power=.9), 20)
    S.leaves([((x + math.cos(b) * r * .74, y + math.sin(b) * r * .74, z + r * .12), r * S.rng.uniform(.1, .2)) for b in np.linspace(0, math.tau, 11)], leaf, per=int(1700 / r), size=.06 * r, hues=('#5f8f4e', '#79a855', '#c87a9a', '#93b85e'))
    if seed % 3 != 1:   # a thread of water falling off the front
        e = Vector((x, y, z)) + f0 * r * .98 * float(out[0] * .5 + .5) + S.right * r * (.3 if seed % 2 else -.34); w = r * .10; k = 14; vv = []
        for j in range(k): t = j / (k - 1); c = e + f0 * (r * .28 * math.sin(min(1, t * 2.4) * 1.57)) - Vector((0, 0, r * 2.6 * t ** 1.5)); vv += [c - S.right * w * (1 + t * .8), c + S.right * w * (1 + t * .8)]
        S.mesh('fall', vv, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(k - 1)], S.mat('fallm', '#eef4ff', dark='#a8c8f0', scale=1.4, water=.9, emit='#cfe4ff', power=.0, translucent=.4))
