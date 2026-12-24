"""Isle of Berk: a clifftop meadow above the sea at golden hour, sea stacks, a Viking village. Our own buildings."""
import math
import numpy as np
from mathutils import Vector, Matrix
from kit import *
from noise2 import fbm, vnoise
from pieces import *

SEA = -6.5

def build(S):
    boss, leader, catch = S.variant == 'boss', S.variant == 'leader', S.view == 'catch'; R = S.rng
    S.haze.update(color='#e9cfa8' if not boss else '#4a5a72', color2='#9cc3de' if not boss else '#36425e', start=34, length=190 if not boss else 85, power=1.1, max=.86, zlow=-12, zhigh=22)
    rock = S.mat('rock', '#8f8478', dark='#5a5458', scale=.9, detail=6, top='#7fb04a', top_amt=.5, bump=.7, bump_scale=3)
    stackm = S.mat('stack', '#9a8c80', dark='#5e5862', scale=.22, detail=9, top='#83b84c', top_amt=.42, top_scale=.35, bump=.5, bump_scale=1.2)
    stone = S.mat('stone', '#a59c92', dark='#6d6768', scale=2.0, top='#7da04e', top_amt=.2, bump=.5)
    turf = S.mat('turf', '#86b24a', dark='#5d8a3a', scale=.6, detail=5, bump=.3, tex=dirt_path(S))
    grassm = S.mat('grass', '#ffffff', attr=True, var=.08, sway=.9, translucent=.3)
    wood = S.mat('wood', '#a8713f', dark='#6b4326', scale=3, bump=.5, bump_scale=14, tex=grain(1.0))
    wood2 = S.mat('wood2', '#7d5232', dark='#4a2f1e', scale=3, bump=.5, bump_scale=14)
    thatch = S.mat('thatch', '#b08d4a', dark='#75602f', scale=2.2, top='#86a848', top_amt=.42, bump=1.0, bump_scale=9)
    iron = S.mat('iron', '#5a5d66', dark='#3b3d46', rough=.45, metal=.7)
    rope = S.mat('rope', '#d8bd86', dark='#a08450', scale=9)
    flame = S.mat('flame', '#6a4020', emit='#ff9a30', power=5, haze=False)
    win = S.mat('window', '#6a4a20', emit='#ffb54a', power=3, haze=False)
    leaf = S.mat('leaf', '#ffffff', attr=True, var=.05, sway=.6, translucent=.25)
    fl = S.mat('flower', '#ffffff', attr=True, var=.05, sway=.8, translucent=.3)

    edge = 27 if not catch else 20     # where the cliff drops to the sea
    def h(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y; l = (x - S.cam.x) * S.right.x + (y - S.cam.y) * S.right.y; k = S.flat(x, y, .6, 9)
        z = -.09 + k * (fbm(x * .13, y * .13, 4) * 1.5 + .2) - np.clip((d - edge + 9) / 9, 0, 1) ** 1.5 * 1.7 * np.clip(1 - (np.abs(l) - 6) / 6, 0, 1) + np.clip((np.abs(l) - 8) / 16, 0, 1) ** 1.5 * 3.2; e = edge + fbm(l * .16, l * 0 + 2.2, 4) * 9 - np.clip((np.abs(l) - 6) / 10, 0, 1) * 0 + np.clip((np.abs(l) - 7) / 9, 0, 1) * 16
        c = np.clip((d - e) / 2.6, 0, 1); return z * (1 - c) + (SEA - 3) * c + np.clip((d - e + 2.5) / 2.5, 0, 1) * (1 - c) * .35
    S.hf = h; S.terrain(h, turf, far=75, ny=300)
    sea_mat = S.mat('sea', '#2f86a8' if not boss else '#2b4660', dark='#1d5f86' if not boss else '#1a2c44', scale=.05, detail=8, rough=.22, spec=.6, water=1.0, bump=.35, bump_scale=.7, tex=foam(S, '#dff2ee'))
    S.mesh('sea', [tuple(S.at(18, -6, SEA)), tuple(S.at(18, 6, SEA)), tuple(S.at(420, 4, SEA)), tuple(S.at(420, -4, SEA))], [(0, 1, 2, 3)], sea_mat, smooth=False)
    for (cx, cy), r in S.pads: shield_pad(S, cx, cy, r, wood, wood2, iron, stone)

    dd = lambda x, y: (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y
    keep = lambda x, y: (h(x, y) > -1.5) & (path_mask(S, x, y) < .35)
    sp = S.scatter(52000, 2.0, 40, 3.0, keep=keep, clump=.34, clump_scale=.5, clear=.12); S.grass(sp, grassm, .22, ('#9cc552', '#7fb048', '#b6cf62', '#6fa244', '#d2cf74'), .026, .5, h)
    # heather and daisies
    for hue, n, sz in ((('#c77ac0', '#a85fb0', '#dd9ad0'), 900, .07), (('#fff6da', '#ffe27a'), 420, .06)):
        q = S.scatter(n * 5, 5.5, 30, 2.8, keep=keep, clump=.0, clump_scale=.7, clear=.35)[:n]; S.leaves([((x, y, float(h(x, y)) + .19 + R.random() * .07), .10) for x, y in q[:190]], fl, per=800, size=sz, hues=hue)
    for d, s, r in ([(14.2, 1.15, .55), (15, .96, .3), (12.5, -1.6, .8), (21, -.98, .9), (22, -.72, .5), (24, 1.5, 1.2), (9, 2.0, .7), (8, -2.4, .9), (18, 2.2, 1.2), (25.5, .2, .6), (17.5, -1.7, .7)] if not catch else [(9.4, -1.35, .55), (10, -1.05, .3), (9.6, 1.3, .5), (14, 1.05, .8), (15, -1.25, .9), (18, .5, .6), (18.5, -.3, .45), (12, -2.6, 1.0), (12, 2.6, 1.0)]):
        p = S.at(d, s)
        if S.clear(p.x, p.y, r) > 0: S.rock(r, (p.x, p.y, float(h(p.x, p.y)) + r * .25), rock)

    # ---- sea stacks and far coast
    far = [(64, .16, 2.9, .50), (78, .80, 4.4, .84), (104, -.42, 4.6, .46), (60, -1.45, 4, .75), (150, .46, 5, .26), (120, -1.1, 6, .5), (90, 1.8, 7, .9), (190, -.05, 26, .15), (92, -2.3, 9, .85), (84, 2.9, 9, .8)] if not catch else [(58, -.66, 3.2, .62), (70, .62, 4.2, .80), (96, -.12, 4.2, .40), (130, .95, 7, .42), (120, -1.1, 7, .6), (60, 1.7, 6, .8), (62, -2.0, 6, .75), (190, .3, 24, .11)]
    for i, (d, s, r, k) in enumerate(far):
        p = S.at(d, s); H = d * S.sky * k * (1.0 if not catch else .72) - SEA; stack(S, p, r, H, stackm, i * 7 + 3)
        if i in (0, 1): hut_on(S, p, r, SEA + H, wood, thatch, win, wood2)
    if not boss and len(far) > 1:   # a rope bridge between the two nearest stacks
        a, b = S.at(far[0][0], far[0][1]), S.at(far[1][0], far[1][1]); za, zb = far[0][0] * S.sky * far[0][3] * (1 if not catch else .72), far[1][0] * S.sky * far[1][3] * (1 if not catch else .72)
        pts = [a.lerp(b, t) + Vector((0, 0, za + (zb - za) * t - math.sin(t * math.pi) * 2.2)) for t in np.linspace(.08, .92, 22)]
        for o in (0, .9): S.tube([q + Vector((0, 0, o)) for q in pts], .1, rope, 5)

    # ---- the village
    def house(d, s, L, W, H, rot): p = S.at(d, s); z = float(h(p.x, p.y)); longhouse(S, (p.x, p.y, z), L, W, H, S.facing(p) + rot, wood, wood2, thatch, win, rock, iron)
    for q in ([(27, -1.22, 6.5, 3.6, 3.3, .55), (24, 1.72, 6.2, 3.4, 3.2, -.6), (36, -1.9, 7, 4, 3.8, .3), (34, 2.4, 7, 4, 3.6, -.3)] if not catch else [(17.5, 1.32, 5.6, 3.2, 3.2, -.62), (19, -1.62, 6, 3.4, 3.3, .6), (24, 2.6, 6, 3.6, 3.4, -.4)]): house(*q)
    # torches, shield posts, fence, barrels
    for d, s in ([(16.8, 1.0), (21.5, -.45), (22, -1.5), (13, -1.95), (24.5, .82)] if not catch else [(10.8, -.98), (11.5, 1.0), (17.5, -.42), (12, 2.2)]): p = S.at(d, s); torch(S, (p.x, p.y, float(h(p.x, p.y))), 2.5, wood2, iron, flame)
    a, b = ((25.3, -.62), (25.5, .86)) if not catch else ((18.4, -.72), (18.4, .74)); fence(S, h, a, b, wood, rope)
    cols = [S.mat('sh%d' % i, c, dark=k, scale=3) for i, (c, k) in enumerate((('#c8452f', '#8a2a1e'), ('#2f7fae', '#1c5278'), ('#e0b13c', '#a87a20')))]
    for i, (d, s) in enumerate([(19.6, 1.24), (20.6, 1.42), (22.6, -.92), (12.9, 1.35)] if not catch else [(12.6, 1.3), (13.2, 1.5), (13.6, -1.2)]):
        p = S.at(d, s); z = float(h(p.x, p.y)); f = S.facing(p); S.tube([(p.x, p.y, z - .2), (p.x, p.y, z + 1.5)], .07, wood2, 7); shield(S, Vector((p.x, p.y, z + 1.05)) - Vector((math.sin(-f), math.cos(f), 0)) * .14, .55, f, cols[i % 3], wood, iron)
    for d, s in ([(13.9, .98), (14.5, 1.12), (22.6, -1.12)] if not catch else [(10.2, 1.25), (10.8, 1.42)]):
        p = S.at(d, s)
        if S.clear(p.x, p.y, .4) > 0: barrel(S, (p.x, p.y, float(h(p.x, p.y))), .36, .85, wood, iron)
    # wind-bent pines
    for d, s, H in ([(30, 1.18, 7), (29, -1.75, 8), (20, 2.5, 8), (18, -2.6, 8), (33, -.82, 6.5), (26, 2.8, 9)] if not catch else [(14.5, -1.75, 8.0), (15, 1.95, 8.5), (12, 3.2, 8), (12, -3.4, 8), (21, 1.05, 7)]): p = S.at(d, s); pine(S, (p.x, p.y, float(h(p.x, p.y)) - .1), H, wood2, leaf)

    if boss: ritual(S, stone, S.mat('rune', '#103040', emit='#4ac8ff', power=3, haze=False), '#3ab8ff')
    if leader: banners(S, wood2, S.mat('banner', '#1f5f86', dark='#123c58', sway=.9, translucent=.2), S.mat('gold', '#e0b048', metal=.7, rough=.35), flame, '#ffa545', crest=4)
    if boss: S.light_sky('#3a4a72', '#7a92b8', '#2c3444', .85); S.light_sun('#a8d0ff', 1.7, -40, 48, 8)
    else: S.light_sky('#7fb6e8', '#ffe2b8', '#8a8468', 1.0); S.light_sun('#ffd49a', 4.6, 48 if not catch else -46, 27, 2.5)

# ---------------------------------------------------------------- pieces
def path_mask(S, x, y):
    d = (x - S.cam.x) * S.fwd.x + (y - S.cam.y) * S.fwd.y; l = (x - S.cam.x) * S.right.x + (y - S.cam.y) * S.right.y; a = -np.sin(d * .22) * 1.3 - .6
    return np.clip(1.25 - np.abs(l - a) / 1.15 + (fbm(x * .9, y * .9, 3)) * 1.1, 0, 1) * np.clip((d - 3) / 3, 0, 1) * np.clip((24 - d) / 5, 0, 1)
def dirt_path(S):
    def t(nt, pos, c, mix):
        N, L = nt.nodes, nt.links; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .32; n.inputs['Detail'].default_value = 7; L.new(pos, n.inputs['Vector']); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .54; r.inputs['From Max'].default_value = .62; L.new(n.outputs['Fac'], r.inputs['Value']); m = N.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; m.inputs[1].default_value = .55; L.new(r.outputs[0], m.inputs[0]); return mix(c, lin4('#a98a5a'), m.outputs[0])
    return t
def grain(k):
    def t(nt, pos, c, mix):
        N, L = nt.nodes, nt.links; w = N.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 7 * k; w.inputs['Detail'].default_value = 6; L.new(pos, w.inputs['Vector']); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .45; r.inputs['From Max'].default_value = .65; r.inputs['To Max'].default_value = .4; L.new(w.outputs['Fac'], r.inputs['Value']); return mix(c, lin4('#5a3a22'), r.outputs[0])
    return t
def foam(S, colour):
    def t(nt, pos, c, mix):
        N, L = nt.nodes, nt.links; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.10, .5, 1); mp.inputs['Rotation'].default_value = (0, 0, .24); L.new(pos, mp.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.0; n.inputs['Detail'].default_value = 9; L.new(mp.outputs[0], n.inputs['Vector']); r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .60; r.inputs['From Max'].default_value = .70; L.new(n.outputs['Fac'], r.inputs['Value']); return mix(c, lin4(colour), r.outputs[0])
    return t

def shield_pad(S, cx, cy, r, wood, wood2, iron, stone):
    """a round platform of planks bound with iron, like a huge shield laid flat"""
    S.lathe([(r * 1.12, -.35), (r * 1.13, -.1), (r * 1.09, -.05)], (cx, cy, 0), stone, 40, bevel=.05); n = 11; w = 2 * r / n
    for i in range(n):
        x = -r + (i + .5) * w; L = math.sqrt(max(.01, r * r - max(abs(x) - w / 2, 0) ** 2)) * .985; L2 = math.sqrt(max(.01, r * r - min(r * .995, abs(x) + w / 2) ** 2)) * .985; z = S.rng.uniform(-.018, 0); sg = 1 if x < 0 else -1; a, b = (L2, L) if x < 0 else (L, L2)
        v = [(x - w * .475, -a, -.12), (x + w * .475, -b, -.12), (x + w * .475, b, -.12), (x - w * .475, a, -.12)]; v += [(p[0], p[1], z) for p in v]; f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; S.bevel(S.put(S.mesh('plank', v, f, wood), (cx, cy, 0), (0, 0, .22)), .022)
    S.lathe([(r * 1.0, -.12), (r * 1.07, -.1), (r * 1.07, .012), (r * .955, .018), (r * .95, -.02)], (cx, cy, 0), iron, 64, cap=False, bevel=.012)
    for i in range(20): a = i / 20 * math.tau; S.ball(.055, (cx + math.cos(a) * r * 1.01, cy + math.sin(a) * r * 1.01, .015), iron, sub=2)
    S.lathe([(r * .34, .0), (r * .34, .012), (r * .27, .012), (r * .27, 0)], (cx, cy, 0), iron, 40, cap=False)

def stack(S, p, r, H, mat, seed):
    """a tall sea stack: cliffs with ledges, grass on top"""
    n, m = 90, 70; v = []; a = np.linspace(0, math.tau, n, endpoint=False); lay = fbm(np.arange(m) * .23, np.arange(m) * 0 + seed, 4)
    for j in range(m):
        t = j / (m - 1); z = H * min(1, t * 1.12); base = r * (1.32 - .42 * t ** .7 + lay[j] * .30); top = max(0, (t - .893) / .107); rr = base * (1 + fbm(np.cos(a) * 1.7 + seed, np.sin(a) * 1.7 + t * 2.2, 5) * .75) * math.sqrt(max(0, 1 - top ** 2.2)); q = z + top * r * .22 + (fbm(np.cos(a) * 2 + seed, np.sin(a) * 2, 3) * H * .16) * min(1, t * 1.3)
        v += [(p.x + math.cos(a[i]) * rr[i], p.y + math.sin(a[i]) * rr[i], SEA - 1 + q[i]) for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]; o = S.mesh('stack', v, f, mat); e = o.modifiers.new('es', 'EDGE_SPLIT'); e.split_angle = .7
    S.lathe([(r * 1.75, 0), (r * 1.5, .05)], (p.x, p.y, SEA + .02), S.mat('foamring', '#e8f6f2', scale=.6, water=.6), 40)

def hut_on(S, p, r, z, wood, thatch, win, wood2):
    longhouse(S, (p.x, p.y, z - .6 + r * .1), r * 1.0, r * .6, r * .62, S.facing(p) + .5, wood, wood2, thatch, win, None, None, simple=True)

def longhouse(S, p, L, W, H, a, wood, wood2, thatch, win, rock, iron, simple=False):
    """a Viking hall: boat-shaped ridge, steep shaggy roof, crossed gable beams. Its gable (door) faces -y"""
    m = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z'); q = lambda x, y, z: m @ Vector((x, y, z)); wh = H * .34; n, k = 15, 9; v = []; f = []
    for i in range(n):
        t = i / (n - 1) * 2 - 1; y = t * L * .56; w = W * .5 * (1.18 - .16 * t * t); rz = H * (1 + .16 * t * t)
        for j in range(2 * k - 1):
            u = j / (k - 1) - 1; au = abs(u); v.append(q(w * u * (1 + .04 * math.sin(au * 6)), y, wh * .8 + (rz - wh * .8) * (1 - au ** .82) + S.rng.uniform(-.03, .03) * H * .3))
    w2 = 2 * k - 1; f = [(i * w2 + j, i * w2 + j + 1, (i + 1) * w2 + j + 1, (i + 1) * w2 + j) for i in range(n - 1) for j in range(w2 - 1)]; o = S.mesh('roof', v, f, thatch); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = H * .075; s.offset = 1
    for sg in (-1, 1):   # gables of upright planks
        c = 9
        for i in range(c):
            x = (i - (c - 1) / 2) * W * .93 / c; hh = wh * .8 + (H * 1.02 - wh * .8) * (1 - (abs(x) / (W * .52)) ** .82) - .06 * H; S.box((W * .93 / c * .94, .12, max(.2, hh)), q(x, sg * L * .47, hh / 2), wood, (0, 0, a), .02)
        for sx in (-1, 1):   # crossed beams ending in a curl
            pts = [q(sx * W * .60, sg * L * .565, wh * .62), q(sx * W * .30, sg * L * .575, H * .82), q(0, sg * L * .58, H * 1.2), q(-sx * W * .13, sg * L * .585, H * 1.42), q(-sx * W * .23, sg * L * .585, H * 1.52), q(-sx * W * .30, sg * L * .585, H * 1.46), q(-sx * W * .28, sg * L * .585, H * 1.38)]; S.tube(pts, [H * .05, H * .05, H * .045, H * .036, H * .03, H * .024, H * .014], wood2, 8)
    for sx in (-1, 1): S.box((.14, L * .92, wh), q(sx * W * .47, 0, wh / 2), wood2, (0, 0, a), .02)
    if simple: S.box((W * .2, .1, H * .3), q(0, -L * .48, H * .2), win, (0, 0, a), 0); return
    S.box((W * .27, .16, H * .44), q(0, -L * .485, H * .21), wood2, (0, 0, a), .03); S.lathe([(W * .135, 0), (W * .135, .1)], q(0, -L * .485 + .02, H * .43), wood2, 24, rot=(math.pi / 2, 0, a))
    S.box((W * .19, .1, H * .36), q(0, -L * .505, H * .19), win, (0, 0, a), .0); S.lamp(q(0, -L * .5 - .9, H * .35), '#ffb050', 55, .25)
    for i in range(16): t = i / 16; x = (-1 if i % 2 else 1) * W * .52; S.rock(.26, q(x, (t - .5) * L, .06), rock, sub=2)

def torch(S, p, H, wood, iron, flame):
    x, y, z = p; S.tube([(x, y, z - .3), (x + .03, y, z + H)], [.09, .07], wood, 8); S.lathe([(.08, 0), (.2, .22), (.23, .34), (.19, .34), (.1, .12)], (x + .03, y, z + H - .1), iron, 12, cap=False)
    for i in range(5): b = S.rng.uniform(0, 6.3); r = S.rng.uniform(0, .08); S.lathe([(.02, 0), (.12, .14), (.09, .3), (.03, .5), (.004, .66)], (x + .03 + math.cos(b) * r, y + math.sin(b) * r, z + H + .1), flame, 8, rot=(S.rng.uniform(-.2, .2), S.rng.uniform(-.2, .2), b), scale=S.rng.uniform(.6, 1.05))
    S.lamp((x, y, z + H + .55), '#ff9a40', 70, .15)

def shield(S, p, r, a, col, wood, iron):
    M = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Z'); S.lathe([(r, 0), (r, .05), (r * .6, .1), (.01, .12)], p, wood, 32, rot=(math.pi / 2, 0, a)); 
    for i in range(4):
        a0, a1 = i / 4 * math.tau + .4, (i + .5) / 4 * math.tau + .4; n = 8; v = [M @ Vector((0, -.135, 0))] + [M @ Vector((math.cos(a0 + (a1 - a0) * j / n) * r * .94, -.075, math.sin(a0 + (a1 - a0) * j / n) * r * .94)) for j in range(n + 1)]; S.mesh('sw', v, [(0, j + 1, j + 2) for j in range(n)], col, smooth=False)
    S.tube([M @ Vector((math.cos(t) * r, -.05, math.sin(t) * r)) for t in np.linspace(0, math.tau, 33)], .045, iron, 6); S.ball(r * .22, M @ Vector((0, -.12, 0)), iron, sub=3)

def barrel(S, p, r, H, wood, iron):
    S.lathe([(r * .82, 0), (r * .96, H * .25), (r, H * .5), (r * .96, H * .75), (r * .82, H), (r * .74, H), (r * .74, H - .05)], p, wood, 20); [S.lathe([(r * k, 0), (r * k, .07)], (p[0], p[1], p[2] + H * q), iron, 24) for q, k in ((.12, .92), (.32, 1.0), (.62, 1.0), (.82, .92))]

def fence(S, h, a, b, wood, rope):
    n = max(3, int(abs(b[1] - a[1]) * a[0] * S.v['phone'] / 1.15)); last = None
    for i in range(n + 1):
        t = i / n; p = S.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); z = float(h(p.x, p.y)); H = S.rng.uniform(1.0, 1.25); S.tube([(p.x, p.y, z - .4), (p.x + S.rng.uniform(-.06, .06), p.y, z + H)], [.085, .07], wood, 7)
        if last: [S.tube([last[0] + Vector((0, 0, q)), last[0].lerp(Vector((p.x, p.y, z)), .5) + Vector((0, 0, q - .13)), Vector((p.x, p.y, z + q))], .032, rope, 5) for q in (.5, .92)]
        last = (Vector((p.x, p.y, z)),)

def pine(S, p, H, bark, leaf, hues=('#3f7d4a', '#4f8f4c', '#2f6a48', '#6aa050')):
    x, y, z = p; R = S.rng; lean = R.uniform(.02, .09); S.tube([(x, y, z), (x + lean * H * .3, y, z + H * .45), (x + lean * H, y, z + H * .96)], [H * .035, H * .024, H * .008], bark, 8); V = []
    for i in range(7):
        t = i / 6; zz = z + H * (.2 + .74 * t); r = H * .235 * (1 - t) ** .8 + H * .03; cx = x + lean * H * (.2 + .8 * t)
        for k in range(max(1, int(7 * (1 - t) + 1))): a = k / max(1, int(7 * (1 - t) + 1)) * math.tau + i; V.append(((cx + math.cos(a) * r * .62, y + math.sin(a) * r * .62, zz - r * .16), r * .46))
        V.append(((cx, y, zz), r * .6))
    S.leaves(V, leaf, per=950, size=.17, hues=hues)
