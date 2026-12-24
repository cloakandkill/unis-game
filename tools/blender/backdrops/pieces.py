"""Building pieces several lands share: platforms, mountain ridges, rune stones, banners, fire bowls."""
import math
import numpy as np
from mathutils import Vector, Matrix
from kit import *
from noise2 import fbm

def disc(S, cx, cy, r, mat, mat2, name, h=.16, ring=True, star=0, inlay=None):
    """a round stone platform, top at z = 0"""
    S.lathe([(r * 1.1, -.3), (r * 1.1, -.1), (r * 1.06, -.06)], (cx, cy, 0), mat2, 56, bevel=.03)
    n = 14
    for i in range(n):
        a0, a1 = (i + .045) / n * math.tau, (i + .955) / n * math.tau; v = []; k = 5; zt = S.rng.uniform(-.012, .008)
        for z in (-.12, zt):
            for rr in (r * .7, r * 1.0): v += [(math.cos(a0 + (a1 - a0) * j / (k - 1)) * rr, math.sin(a0 + (a1 - a0) * j / (k - 1)) * rr, z) for j in range(k)]
        f = [(j, j + 1, k + j + 1, k + j) for j in range(k - 1)] + [(2 * k + j, 3 * k + j, 3 * k + j + 1, 2 * k + j + 1) for j in range(k - 1)] + [(k + j, k + j + 1, 3 * k + j + 1, 3 * k + j) for j in range(k - 1)] + [(j + 1, j, 2 * k + j, 2 * k + j + 1) for j in range(k - 1)] + [(0, k, 3 * k, 2 * k), (2 * k - 1, k - 1, 3 * k - 1, 4 * k - 1)]
        S.bevel(S.put(S.mesh(name, v, f, mat), (cx, cy, 0)), .025)
    S.lathe([(r * .67, -.12), (r * .67, -.01), (r * .655, 0)], (cx, cy, 0), inlay or mat, 48)

def ridge(S, d, hh, w, seed, mat):
    n = 260; s = np.linspace(-3.4, 3.4, n); base = [S.at(d, q) for q in s]; x = s * 7 + seed * 13.7; y = np.zeros(n); t = np.abs(fbm(x * .55, y + seed, 5) * 2 - .0); z = hh * (.35 + .65 * np.clip(1 - np.abs(fbm(x * .22, y + seed * 3, 5)) * 2.4, 0, 1)); rows = 9; v = []; f = []
    for j in range(rows):
        k = j / (rows - 1)
        for i in range(n): p = base[i] - S.fwd * (1 - k) * hh * 1.5; v.append((p.x, p.y, -6 + (z[i] + 6) * k ** 1.25 + (fbm(np.array([x[i] * 1.5]), np.array([j * .7 + seed]), 3)[0]) * hh * .22 * (1 - k) * k * 4))
    for j in range(rows - 1):
        for i in range(n - 1): a = j * n + i; f.append((a, a + 1, a + n + 1, a + n))
    o = S.mesh('ridge', v, f, mat, smooth=False); return o

def crypt(S, p, z, stone, trim, roof, dark, glow):
    a = S.facing(p); m = Matrix.Translation((p.x, p.y, z)) @ Matrix.Rotation(a, 4, 'Z'); W = lambda x, y, q: m @ Vector((x, y, q))
    S.box((4.2, 3.6, .5), W(0, 0, .1), trim, (0, 0, a), .06); S.box((3.6, 3.0, 2.7), W(0, 0, 1.6), stone, (0, 0, a), .05)
    for x in (-1.6, -.75, .75, 1.6): S.lathe([(.24, 0), (.24, .12), (.16, .2), (.14, 2.3), (.22, 2.42), (.24, 2.55)], W(x, -1.72, .35), trim, 14)
    S.box((4.2, 3.7, .28), W(0, -.1, 3.05), trim, (0, 0, a), .05)
    v = [(-2.2, -2.0, 0), (2.2, -2.0, 0), (0, -2.0, 1.35), (-2.2, 1.8, 0), (2.2, 1.8, 0), (0, 1.8, 1.35)]; S.bevel(S.put(S.mesh('gable', v, [(0, 1, 2), (4, 3, 5), (1, 4, 5, 2), (3, 0, 2, 5), (0, 3, 4, 1)], roof, smooth=False), W(0, 0, 3.18), (0, 0, a)), .05)
    S.box((1.05, .2, 1.95), W(0, -1.5, 1.3), dark, (0, 0, a), .02); S.box((.75, .1, 1.6), W(0, -1.6, 1.2), glow, (0, 0, a), 0)
    for x in (-.24, 0, .24): S.tube([W(x, -1.72, .35), W(x, -1.72, 2.1)], .03, dark, 6)
    S.lamp(W(0, -2.6, 1.3), '#5aff94', 60, .3); S.lathe([(.36, 0), (.36, .1), (0.02, .1)], W(0, -2.06, 3.62), glow, 5, rot=(math.pi / 2, 0, a), smooth=False)

def castle(S, p, s, wall, roof, win, rockm, z0):
    """a tall, crooked mountain castle: our own outline (leaning keep, bridge, needle towers)"""
    a = S.facing(p); m = Matrix.Translation((p.x, p.y, z0 - s)) @ Matrix.Rotation(a, 4, 'Z'); W = lambda x, y, q: m @ Vector((x * s, y * s, q * s)); R = S.rng
    S.rock(1.5 * s, W(0, .3, .15), rockm, (1.25, .9, 1.05), .3); S.rock(.8 * s, W(1.25, .3, .0), rockm, (1, .9, 1.2), .3)
    def tower(x, y, z0, r, H, cone=1.6, seg=12, lean=0):
        S.lathe([(r * 1.12, 0), (r, H * .15), (r * .93, H * .86), (r * 1.2, H * .92), (r * 1.22, H)], W(x, y, z0), wall, seg, rot=(0, lean, a), scale=s, smooth=False); S.lathe([(r * 1.42, 0), (r * .8, cone * r * .9), (r * .25, cone * r * 2.0), (.004, cone * r * 2.9)], W(x + math.sin(lean) * H, y, z0 + H), roof, seg, rot=(0, lean, a), scale=s, smooth=False)
        for j in range(max(1, int(H / .26))):
            b = R.uniform(-.8, .8); q = W(x + math.sin(b) * r * .99 + math.sin(lean) * H * (j + 1) / (H / .26 + 1), y - math.cos(b) * r * .99, z0 + .2 + j * .25)
            if R.random() < .8: S.box((.05 * s, .04 * s, .12 * s), q, win, (0, 0, a + b), 0)
    tower(0, .2, 1.1, .36, 1.25, 1.5, 8); tower(-.52, .1, .95, .2, 1.0, 2.0); tower(.46, .05, 1.0, .17, 1.35, 2.4, lean=.05); tower(-.22, -.18, 1.05, .15, .62, 1.7); tower(.2, .45, 1.6, .13, 1.5, 2.6); tower(1.28, .1, .85, .19, .85, 2.1, lean=-.06); tower(-.95, .25, .75, .15, .7, 2.0)
    S.box((.9 * s, .5 * s, .75 * s), W(.0, .0, 1.4), wall, (0, 0, a), .02)
    S.tube([W(.4, .1, 1.42), W(.85, .1, 1.46), W(1.25, .1, 1.42)], .05 * s, wall, 6)
    for i in range(5): S.box((.05 * s, .02 * s, .13 * s), W(-.3 + i * .15, -.26, 1.5), win, (0, 0, a), 0)

def ritual(S, stone, rune, colour, n=7):
    """group boss: standing stones with burning runes, floating shards"""
    (cx, cy), r = S.pads[0]; R = S.rng; catch = S.view == 'catch'
    for i in range(n):
        a = math.radians(-20 + i * 220 / (n - 1)); d = r + 2.1; x, y = cx + math.cos(a) * d * 1.25, cy + math.sin(a) * d; H = R.uniform(3.0, 4.3); z = float(S.hf(x, y)); f = S.facing((x, y))
        o = S.box((1.0, .6, H), (x, y, z + H / 2 - .2), stone, (R.uniform(-.1, .06), R.uniform(-.09, .09), f), .1, taper=.68)
        for j in range(3):
            q = Vector((x, y, z + H * (.3 + j * .2))) - Vector((math.sin(-f), math.cos(f), 0)) * .31; glyph(S, q, f, .19, rune, R)
        S.lamp((x + (cx - x) * .3, y + (cy - y) * .3 - .4, z + 1.4), colour, 55, .2)
    S.lathe([(r * .9, 0), (r * .9, .012), (r * .84, .012), (r * .84, 0)], (cx, cy, .004), rune, 64, cap=False)
    for i in range(9):
        a = i / 9 * math.tau; glyph(S, Vector((cx + math.cos(a) * r * .55, cy + math.sin(a) * r * .55, .012)), a + 1.57, .2, rune, R, flat=True)
    for i in range(16):
        p = S.at(R.uniform(20, 34) - (8 if catch else 0), R.uniform(-1.6, 1.6)); S.rock(R.uniform(.18, .55), (p.x, p.y, R.uniform(3.4, 8.5)), stone, (1, 1, 1.4))

def glyph(S, p, ang, s, mat, R, flat=False):
    """a made-up rune from a few strokes"""
    pts = [(-.5, -1), (-.5, 0), (-.5, 1), (.5, -1), (.5, 0), (.5, 1), (0, -1), (0, 1), (0, 0)]; m = Matrix.Translation(p) @ Matrix.Rotation(ang, 4, 'Z')
    for _ in range(4):
        a, b = R.sample(pts, 2); f = (lambda q: m @ Vector((q[0] * s, q[1] * s, 0))) if flat else (lambda q: m @ Vector((q[0] * s, 0, q[1] * s))); S.tube([f(a), f(b)], s * .11, mat, 5)

def banners(S, pole, cloth, gold, flame, light, crest=5):
    """land leader: tall banners and fire bowls either side of the leader's platform"""
    (cx, cy), r = S.pads[0]; R = S.rng
    for d, s in ((S.fwd.dot(Vector((cx, cy, 0)) - Vector((S.cam.x, S.cam.y, 0))) + 3.4, -.08), (0, .98)):
        pass
    D = (Vector((cx, cy, 0)) - Vector((S.cam.x, S.cam.y, 0))).dot(S.fwd); sx = (Vector((cx, cy, 0)) - Vector((S.cam.x, S.cam.y, 0))).dot(S.right)
    for off, back in ((-3.0, 2.6), (3.0, 2.6), (-5.6, 4.4), (5.6, 4.4), (-8.4, 6.4), (8.4, 6.4)):
        dd = D + back; p = S.at(dd, (sx + off) / (dd * S.v['phone'])); z = float(S.hf(p.x, p.y)); a = S.facing(p); H = 5.6; m = Matrix.Translation((p.x, p.y, z)) @ Matrix.Rotation(a, 4, 'Z')
        S.tube([(p.x, p.y, z - .2), (p.x, p.y, z + H)], .07, pole, 8); S.ball(.16, (p.x, p.y, z + H + .1), gold); S.tube([m @ Vector((-.85, 0, H - .3)), m @ Vector((.85, 0, H - .3))], .05, gold, 6)
        nx, nz = 9, 16; v = []; f = []
        for j in range(nz):
            for i in range(nx): u = i / (nx - 1) * 2 - 1; q = j / (nz - 1); v.append(m @ Vector((u * .76, -.12 - math.sin(q * 5 + off + u * 1.4) * .13 * q, H - .34 - q * (3.0 - abs(u) * .7))))
        f = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(nz - 1) for i in range(nx - 1)]; S.mesh('cloth', v, f, cloth)
        c = m @ Vector((0, -.34, H - 1.45)); S.lathe([(.42, 0), (.42, .03)], c, gold, 32, rot=(math.pi / 2, 0, a)); S.lathe([(.33, 0), (.33, .05)], c, cloth, 32, rot=(math.pi / 2, 0, a)); star(S, c + (m.to_3x3() @ Vector((0, -.07, 0))), .3, gold, a, crest)
    for off, back in ((-1.65, 3.0), (1.75, 3.0), (-4.3, 3.6), (4.3, 3.6)):
        dd = D + back; p = S.at(dd, (sx + off) / (dd * S.v['phone'])); z = float(S.hf(p.x, p.y)); firebowl(S, (p.x, p.y, z), 1.5, pole, flame, light)

def star(S, p, r, mat, a, n=5, inner=.45, depth=.05, flat=False):
    pr = [(math.sin(i / n * math.pi) * (r if i % 2 == 0 else r * inner), math.cos(i / n * math.pi) * (r if i % 2 == 0 else r * inner)) for i in range(2 * n)]; k = 2 * n
    v = [(x, 0, z) for x, z in pr] + [(x, depth, z) for x, z in pr] + [(0, -depth, 0)]; f = [(i, (i + 1) % k, 2 * k) for i in range(k)] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)]
    return S.put(S.mesh('star', v, f, mat, smooth=False), p, ((-math.pi / 2 if flat else 0), 0, a))

def firebowl(S, p, H, mat, flame, light, power=170):
    x, y, z = p; S.lathe([(.4, 0), (.36, .12), (.1, .25), (.08, H * .72), (.18, H * .78), (.46, H), (.5, H + .1), (.42, H + .1), (.3, H - .02)], (x, y, z - .05), mat, 18)
    for i in range(7): a = S.rng.uniform(0, 6.3); r = S.rng.uniform(0, .2); S.lathe([(.02, 0), (.13, .16), (.1, .34), (.03, .62), (.004, .8)], (x + math.cos(a) * r, y + math.sin(a) * r, z + H - .02), flame, 8, rot=(S.rng.uniform(-.25, .25), S.rng.uniform(-.25, .25), a), scale=S.rng.uniform(.6, 1.15))
    S.lamp((x, y, z + H + .75), light, power, .2)
