"""
EPIC — every hairstyle, one function each (docs/OUTFITS.md, "Add a hairstyle").

The function's name is the part's name in OUTFITS.parts (js/data.js). It gets P and returns a Hair.
Build and look:  python3 tools/explorer/make_explorer.py --only hair_bob
"""
from hairkit import *
import random

STYLES = {}
def style(f): STYLES[f.__name__] = f; return f
def both(f):
    for s in (1, -1): f(s)
def spread(a, b, n): return [lerp(a, b, i / (n - 1)) for i in range(n)]

# ------------------------------------------------------------------ short
@style
def hair_short(P):                                            # Tousled
    h = Hair(P); r = random.Random(4); h.cap(line(-.02, 0, -.05), .07, .03, groove=(15, .016, .5))
    for i, a in enumerate(spread(-52, 58, 8)):                # the fringe, swept to one side
        ph = FRONT + D(a); h.on([(.35, ph + .35, .07), (.72, ph + .16, .13), (1.02, ph - .06, .105), (1.26 + .07 * (i % 2), ph - .22, .05)], .105, .05, shade=[0, 1, -1][i % 3], belly=.45, tip=.05)
    for i in range(16):                                       # loose tufts round the crown
        ph = i * 2.399; th = .22 + .85 * (i / 16) ** .6
        if math.sin(ph) > .62 and th > .6: continue
        a = head(th, ph, .05); n = head_n(th, ph); tw = np.array([-math.sin(ph), 0, math.cos(ph)]) * (.09 if i % 2 else -.07); h.lock([a, a + n * .09 + tw * .5, a + n * .13 + tw + np.array([0, .05 if th < .5 else -.09, 0])], .1, .06, shade=[1, 0, -1][i % 3], root=.9, belly=.3)
    for i, a in enumerate(spread(115, 245, 7)): h.on([(1.2, FRONT + D(a), .06), (1.7, FRONT + D(a + 3), .06), (2.12 - .08 * (i % 2), FRONT + D(a + 6), .02)], .11, .04, shade=(i % 3) - 1, belly=.4, tip=.05)
    both(lambda s: h.on([(1.1, side(s, D(35)), .06), (1.45, side(s, D(24)), .05), (1.74, side(s, D(20)), .02)], .07, .035, shade=-1))
    return h.tips_off(.115)

@style
def hair_buzz(P):                                             # Buzz cut
    h = Hair(P, tris=2600, feel='stubble'); h.cap(line(-.06, -.04, -.05), .022, .006, edge=.22); return h

@style
def hair_bald(P): return None                                 # Clean shave
@style
def hair_crew(P):                                             # Crew cut
    h = Hair(P, tris=3800); h.fade(line(0, 0, 0), steps=((0, .3), (.12, .45), (.25, .6), (.4, .8)))
    h.cap(line(-.03, -.42, -.75), lambda th, ph: .06 + .05 * smooth01(np.sin(ph)) * smooth01(th / .7), .03, groove=(22, .012, 0), edge=.12)
    for i, a in enumerate(spread(-38, 38, 6)): ph = FRONT + D(a); b = head(.86, ph, .06); h.lock([b, b + head_n(.86, ph) * .07 + [0, .06, 0], b + head_n(.86, ph) * .08 + [0, .13, 0]], .085, .055, shade=(i % 3) - 1, root=.9, belly=.3)
    return h.tips_off(.12)

@style
def hair_sidepart(P):                                         # Side part
    h = Hair(P); h.cap(line(-.04, 0, 0), .05, .03, groove=(20, .01, 0)); q = FRONT + D(-34)      # the parting sits over the right eye
    for i, a in enumerate(spread(0, 1, 6)): h.on([(.3 + .06 * i, q + .1, .05), (.55 + .06 * i, q + .5, .13), (.8 + .08 * i, q + 1.0, .13), (1.02 + .09 * i, q + 1.55, .06)], .12, .05, shade=[1, 0, -1][i % 3], belly=.4)
    for i in range(4): h.on([(.35 + .1 * i, q - .06, .04), (.75 + .12 * i, q - .35, .08), (1.15 + .12 * i, q - .6 - .06 * i, .05)], .1, .04, shade=(i % 3) - 1, belly=.4)
    for i, a in enumerate(spread(110, 250, 8)): h.on([(.7, FRONT + D(a), .05), (1.4, FRONT + D(a), .065), (2.05, FRONT + D(a), .015)], .12, .04, shade=(i % 3) - 1, belly=.4)
    return h.tips(d=lambda P: polar(P)[1] * 0 + .99 - polar(P)[0] * 8)

@style
def hair_quiff(P):                                            # Quiff
    h = Hair(P); h.fade(line(0, 0, 0), steps=((0, .35), (.12, .55), (.25, .75))); h.cap(line(-.05, -.3, -.55), .05, .03, groove=(18, .012, 0), edge=.15)
    for i, a in enumerate(spread(-46, 46, 7)):
        ph = FRONT + D(a); k = math.cos(D(a) * 1.3); b = head(.98, ph, .03); u = np.array([.12 * math.cos(ph) + .08, 0, 0]); h.lock([b, b + [0, .13 * k + .04, .1], b + u + [0, .3 * k + .05, .05], b + u * 1.6 + [0, .36 * k + .06, -.16], b + u * 1.8 + [0, .3 * k + .02, -.36]], .11, .075, shade=[0, 1, -1][i % 3], root=.8, belly=.45, tip=.08)
    for i, a in enumerate(spread(95, 265, 8)): ph = FRONT + D(a); h.on([(.35, ph, .05), (.8, ph, .08), (1.3, ph, .03)], .13, .045, shade=(i % 3) - 1, belly=.4)
    return h.tips(d=lambda P: 2.72 - P[:, 1])

@style
def hair_slick(P):                                            # Slicked back
    h = Hair(P, feel='hair'); h.cap(line(-.1, -.02, .02), .035, .02)
    for i, x in enumerate(spread(-1, 1, 11)):                 # combed straight back from the forehead
        a = D(90 - 62 * x); st = .92 + .28 * abs(x) ** 2; pts = [head(st, a, .02)]
        for u in (.25, .5, .75, 1.): v = lerp(pts[0], np.array([.42 * x, 1.84 - .06 * (1 - abs(x)), -.52]), u); v = v + [0, .62 * math.sin(u * pi) * (1 - .45 * abs(x)), 0]; d = (v - HC) / HS; v = HC + d / np.linalg.norm(d) * (HS + .055); pts.append(v)
        h.lock(pts, .09, .04, shade=[0, 1, -1][i % 3], root=.7, belly=.5, tip=.3)
    for i, a in enumerate(spread(150, 210, 4)): h.on([(1.8, FRONT + D(a), .06), (2.05, FRONT + D(a), .07), (2.2, FRONT + D(a), .1)], .09, .04, shade=i % 2, tip=.05)
    return h.tips(d=lambda P: P[:, 2] + .46)

@style
def hair_curtains(P):                                         # Curtains: a middle part, both sides falling past the brows
    h = Hair(P); h.cap(line(-.1, 0, 0), .055, .02, groove=(18, .012, 0))
    def f(s):
        for i in range(5): h.on([(.18 + .03 * i, FRONT - s * .12, .05), (.55 + .05 * i, FRONT - s * (.18 + .08 * i), .12), (.98 + .04 * i, FRONT - s * (.42 + .13 * i), .125), (1.42 + .03 * i, FRONT - s * (.82 + .11 * i), .06)], .115, .05, shade=[1, 0, -1][i % 3], belly=.5, tip=.05)
    both(f)
    for i, a in enumerate(spread(105, 255, 9)): h.on([(.5, FRONT + D(a), .05), (1.3, FRONT + D(a), .085), (2.0 + .06 * (i % 2), FRONT + D(a), .04)], .13, .05, shade=(i % 3) - 1, belly=.5)
    return h.tips(d=lambda P: P[:, 1] - 2.2 + np.where(P[:, 2] > .2, 0, .9))

@style
def hair_moptop(P):                                           # Mop top: a thick rounded fringe
    h = Hair(P); h.cap(line(.1, .06, .02), .09, .02, groove=(26, .018, .25), edge=.12)
    for i, a in enumerate(spread(-66, 66, 11)): ph = FRONT + D(a); h.on([(.25, ph, .08), (.8, ph, .13), (1.2, ph - .03, .1), (1.36 - .03 * (i % 2), ph - .05, .055)], .095, .045, shade=[0, -1, 1][i % 3], belly=.6, tip=.25)
    for i, a in enumerate(spread(80, 280, 14)): ph = FRONT + D(a); h.on([(.5, ph, .08), (1.2, ph, .13), (1.78 + .22 * abs(math.sin(D(a * .5 + 0))) * (1 if 110 < a < 250 else 0), ph, .06)], .11, .045, shade=(i % 3) - 1, belly=.6, tip=.2)
    return h.tips(d=lambda P: 1.16 - polar(P)[1])

@style
def hair_pixie(P):                                            # Pixie cut
    h = Hair(P); h.cap(line(-.02, .0, 0), .05, .04, groove=(18, .014, .4))
    for i in range(7): t = i / 6; h.on([(.3, FRONT + D(-60 + 20 * t), .06), (.65, FRONT + D(-35 + 42 * t), .12), (1.0 + .05 * t, FRONT + D(-12 + 62 * t), .1), (1.34 + .1 * t, FRONT + D(6 + 74 * t), .045)], .1, .05, shade=[1, 0, -1][i % 3], belly=.5, tip=.03)
    for i in range(12):
        a = lerp(75, 285, i / 11); ph = FRONT + D(a); h.on([(.35, ph + .2, .06), (1.0, ph + .08, .09), (1.5 + .5 * smooth01((90 - abs(a - 180)) / 60), ph - .05, .055), (1.72 + .45 * smooth01((90 - abs(a - 180)) / 60), ph - .1, .05)], .09, .04, shade=(i % 3) - 1, belly=.5, tip=.03)
    return h.tips(d=lambda P: np.where(P[:, 2] > 0, 1.12, 1.85) - polar(P)[1])

@style
def hair_undercut(P):                                         # Undercut: shaved sides, long top falling over one side
    h = Hair(P); h.fade(line(0, 0, 0), steps=((0, .3), (.1, .4), (.2, .5))); h.cap(line(-.06, -.55, -.85), .05, .03, edge=.1)
    for i in range(8): t = i / 7; h.on([(.42 - .1 * t, FRONT + D(-62 - 60 * t), .04), (.35, FRONT + D(-20 - 60 * t), .14), (.72, FRONT + D(48 - 4 * t), .17), (1.1 + .05 * t, FRONT + D(62 + 18 * t), .12), (1.5 - .1 * t, FRONT + D(64 + 28 * t), .07)], .115, .055, shade=[1, 0, -1][i % 3], belly=.5, tip=.04)
    return h.tips(d=lambda P: 1.7 + 0 * P[:, 0] - (P[:, 0] > 0) * 0 - polar(P)[1] - .5 * (P[:, 0] > .3))

@style
def hair_fauxhawk(P):                                         # Faux hawk
    h = Hair(P); h.fade(line(0, 0, 0), steps=((0, .4), (.12, .6), (.25, .8))); h.cap(line(-.05, -.5, -.6), .04, .02, edge=.15)
    for i in range(9):
        t = i / 8; th = lerp(.95, -1.25, t); ph = FRONT if th > 0 else BACK; b = head(abs(th), ph, .02); n = head_n(abs(th), ph); L = .3 * math.sin(pi * (.3 + .55 * t))
        both(lambda s: h.lock([b + [s * .13, -.02, 0], b + n * L * .6 + [s * .08, .02, 0], b + n * L + [s * .015, .05, -.05]], .1, .08, shade=[0, 1, -1][(i + (s > 0)) % 3], root=1., belly=.2, normal=(1, 0, 0)))
    return h.tips_off(.19)

@style
def hair_mohawk(P):                                           # Mohawk
    h = Hair(P); h.fade(line(0, 0, 0), steps=((0, .22), (.12, .3), (.25, .38)))
    for i in range(13):
        t = i / 12; th = lerp(1.0, -1.95, t); ph = FRONT if th > 0 else BACK; b = head(abs(th), ph, -.02); n = head_n(abs(th), ph); L = .62 * math.sin(pi * (.24 + .62 * t)) ** .8; h.lock([b, b + n * L * .55, b + n * L + [0, .05 * (1 - t), -.1]], .13, .07, shade=[0, 1, -1][i % 3], root=1., belly=.3, normal=(1, 0, 0), k=.03)
    return h.tips_off(.3)

@style
def hair_spiky(P):                                            # Spikes
    h = Hair(P); h.cap(line(-.02, 0, 0), .06, .02, groove=(14, .012, 0)); r = random.Random(3)
    for i in range(26):
        th = math.acos(1 - 1.35 * (i + .5) / 26); ph = i * 2.39996 + .5
        if math.sin(ph) > .55 and th > .75 or th > 1.1 and math.sin(ph) > -.5: continue
        b = head(th, ph, .02); n = head_n(th, ph); L = .42 - .13 * th; up = norm(n + np.array([0, .55, -.12])); h.lock([b, b + up * L * .55, b + up * L], .135 - .025 * th, .1, shade=[0, 1, -1][i % 3], root=1., belly=.12, tip=.01, sharp=1.15)
    for i, a in enumerate(spread(-44, 44, 6)): ph = FRONT + D(a); h.on([(.62, ph, .05), (.95, ph + .02, .14), (1.26 + .06 * (i % 2), ph + .1 * (1 if i % 2 else -1), .1)], .1, .055, shade=[0, 1, -1][i % 3], root=.9, belly=.3)
    both(lambda s: h.on([(1.1, side(s, D(30)), .05), (1.45, side(s, D(22)), .07), (1.78, side(s, D(26)), .06)], .075, .04, shade=-1))
    return h.tips_off(.2)

@style
def hair_flame(P):                                            # Flame: everything sweeps up into one flicker
    h = Hair(P, tris=5600); h.cap(line(-.03, 0, 0), .05, .02, groove=(16, .015, .5))
    for ring, (n, th, y, rad) in enumerate(((9, 1.2, 2.74, .56), (7, .82, 2.98, .4), (5, .45, 3.2, .2))):   # three rings of licks, each higher than the last
        for i in range(n):
            ph = tau * (i + .5 * (ring % 2)) / n + .35; lo = th - (.25 if math.sin(ph) > .5 and ring == 0 else 0); b = head(lo, ph, .02); d = np.array([math.cos(ph), 0, math.sin(ph)]); tg = np.array([-d[2], 0, d[0]]); tip_ = np.array([0, y + .05 * (i % 2), -.08]) + d * rad + tg * .1; m1 = b + head_n(lo, ph) * .1 + [0, .1, 0]; h.lock([b, m1, lerp(m1, tip_, .55) - d * .07 - tg * .06, tip_], .17 - .02 * ring, .1, shade=[0, 1, -1][(i + ring) % 3], root=.8, belly=.3, tip=.01, sharp=1.1, bone='topk', amt=.6, start=.4, k=.024)
    for i, a in enumerate(spread(-40, 40, 5)): ph = FRONT + D(a); h.on([(.7, ph, .07), (.98, ph, .13), (1.24 + .05 * (i % 2), ph + .1, .09)], .09, .05, shade=(i % 3) - 1, root=.9, belly=.3)
    both(lambda s: h.on([(1.1, side(s, D(36)), .05), (1.45, side(s, D(25)), .07), (1.8, side(s, D(27)), .03)], .07, .038, shade=-1, tip=.03))
    return h.tips(d=lambda P: 2.66 - P[:, 1] - .05 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 6))
# ------------------------------------------------------------------ textured
def coils(h, hl, r=.075, th1=2.1, n=150, off=.03, seed=2, sh=(-1, 0, 0, 1), skip=None, squash=1.):
    """little curls spread evenly over the head, down to the hairline"""
    rnd = random.Random(seed); m = (1 - math.cos(th1)) / n
    for i in range(n):
        th = math.acos(1 - (i + .5) * m); ph = (i * 2.399963) % tau
        if th > float(hl(ph)) - r * .7 or (skip and skip(th, ph)): continue
        q = r * rnd.uniform(.85, 1.15); h.ball(head(th, ph, off(th, ph) if callable(off) else off), (q, q * squash, q), shade=rnd.choice(sh), k=.018)
@style
def hair_curly(P):                                            # Curls
    h = Hair(P, tris=6500, res=.032, feel='curl'); l = line(.02, .02, .0); h.cap(l, .1, .03, edge=.2, shade=-1); r = random.Random(7)
    for i in range(74):
        th = math.acos(1 - (i + .5) / 74 * 1.52); ph = i * 2.39996 + .3
        if th > float(l(ph)) - .02: continue
        c = head(th, ph, .1); n = head_n(th, ph); a = r.uniform(0, tau); t1 = norm(np.cross(n, [math.cos(a), .3, math.sin(a)])); t2 = np.cross(n, t1); R = .085 * r.uniform(.85, 1.2); pts = [c + (t1 * math.cos(u) + t2 * math.sin(u)) * R * (1.05 - .1 * u) + n * (.012 * u) for u in np.linspace(0, 5.2, 8)]; h.lock(pts, .05, .05, shade=[0, 1, -1, 0][i % 4], root=.8, belly=.4, tip=.35, normal=n, n=11, k=.01)
    return h.tips_off(.15)
@style
def hair_afro(P):                                             # Afro
    h = Hair(P, feel='curl', tris=4200); l = line(-.02, .0, -.02); h.cap(l, lambda th, ph: .3 + .02 * np.sin(ph * 9 + th * 7) * np.sin(th * 11), .04, edge=.42, k=.04); coils(h, l, .1, 1.95, 150, lambda th, ph: .27 * float(smooth01((float(l(ph)) - th) / .4)) + .02, squash=.95); return h.tips_off(.27)
@style
def hair_bigafro(P):                                          # Big afro
    h = Hair(P, feel='curl', tris=4600, res=.042); l = line(-.03, .02, .03); h.cap(l, .46, .06, edge=.5, k=.05); coils(h, l, .13, 2.05, 170, lambda th, ph: .43 * float(smooth01((float(l(ph)) - th) / .45)) + .02); return h.tips_off(.42)
@style
def hair_puffs(P):                                            # Afro puffs
    h = Hair(P, feel='curl'); h.cap(line(-.06, 0, 0), .03, .01, edge=.15, shade=-1); r = random.Random(3)
    def f(s):
        c = np.array([s * .6, 2.52, -.06]); b = 'lock.L' if s > 0 else 'lock.R'; h.ball(c, .25, 0, b, .35, k=.03)
        for i in range(44): u = 1 - 2 * (i + .5) / 44; a = i * 2.39996; q = math.sqrt(1 - u * u); h.ball(c + np.array([q * math.cos(a), u, q * math.sin(a)]) * .24, .075 * r.uniform(.85, 1.15), r.choice((-1, 0, 0, 1)), b, .35, k=.016)
        h.tie(c + [-s * .15, -.17, 0], [s * .7, .75, 0], .15, .042)
    both(f); return h.tips(d=lambda P: .82 - np.abs(P[:, 0]))
@style
def hair_hightop(P):                                          # High-top fade
    h = Hair(P, feel='curl', tris=4600); h.fade(line(0, 0, 0), steps=((0, .2), (.12, .35), (.24, .5), (.36, .68), (.48, .85))); r = random.Random(4)
    from sculpt import f_cyl
    f0, lo, hi = f_cyl((0, 2.12, -.02), (0, 3.0, -.05), .575, .53, .08); h.add(lambda P: (np.maximum(f0(P * [.97, 1, 1.03]), (polar(P)[1] - 1.02 - .13 * (P[:, 2] < 0)) * .5), np.zeros(len(P))), (-.7, 2.1, -.7), (.7, 3.1, .7), .03, 0)
    for i in range(150):
        u = (i + .5) / 150; a = i * 2.39996
        if u < .32: q = math.sqrt(u / .32) * .5; c = (math.cos(a) * q, 2.985, math.sin(a) * q - .05)
        else: y = lerp(2.95, 2.36, (u - .32) / .68); w = lerp(.545, .575, (2.95 - y) / .6); c = (math.cos(a) * w * 1.02, y, math.sin(a) * w * .96 - .035)
        h.ball(c, .062 * r.uniform(.8, 1.2), r.choice((-1, 0, 0, 1)), k=.016)
    return h.tips(d=lambda P: 2.84 - P[:, 1])
@style
def hair_curlfade(P):                                         # Curly top fade
    h = Hair(P, feel='curl', tris=5200); h.fade(line(0, 0, 0), steps=((0, .2), (.12, .35), (.24, .52), (.36, .7))); l = line(.03, -.5, -.68); h.cap(l, .1, .03, edge=.12, shade=-1); coils(h, l, .082, 1.35, 78, lambda th, ph: .11 + .05 * math.sin(ph) * th, seed=8, sh=(0, 0, 1, -1)); return h.tips_off(.165)
@style
def hair_waves(P):                                            # 360 waves
    h = Hair(P, tris=5200, res=.028, feel='stubble'); l = line(-.03, -.02, -.03); h.fade(line(0, 0, 0), steps=((0, .4), (.09, .65), (.18, .85)))
    def vol(th, ph): d = np.sqrt((np.cos(ph) * np.sin(th)) ** 2 + (np.sin(ph) * np.sin(th) + .35) ** 2 + (1 - np.cos(th)) ** 2 * .3); return .022 + .013 * np.sin(d * 34 + .6 * np.sin(ph * 3))
    h.cap(line(-.1, -.14, -.2), vol, 0, edge=.12, shade=0); h.cap(line(-.1, -.14, -.2), lambda th, ph: vol(th, ph) * .0 + .017, 0, edge=.12, shade=-2, k=.004); return h
@style
def hair_twists(P):                                           # Short twists
    h = Hair(P, tris=6200, feel='curl'); l = line(-.02, -.05, -.06); h.cap(l, .03, .0, edge=.12, shade=-2); r = random.Random(6)
    for i in range(64):
        th = math.acos(1 - (i + .5) / 64 * 1.42); ph = i * 2.39996 + .8
        if th > float(l(ph)) - .06: continue
        b = head(th, ph, .0); n = head_n(th, ph); fall = np.array([0, -1, 0]) + n * .4; tg = np.array([-math.sin(ph), 0, math.cos(ph)]) * r.uniform(-.05, .05); L = .2 + .05 * r.random(); d = norm(n + np.array([0, .35, 0])); pts = [b, b + d * L * .5, b + d * L * .85 + tg + norm(fall) * L * .25, b + d * L * .9 + tg * 1.6 + norm(fall) * L * .75]; h.lock(pts, .052, .052, shade=[0, 1, -1][i % 3], root=1, belly=.3, tip=.55, k=.008)
    return h.tips_off(.17)
def loc(h, pts, r, shade, bone, start=.3, seg=.085, tip=.6):
    """one loc or twist: a cord with soft knots along it"""
    n = max(10, len(pts) * 5); h.lock(pts, lambda t: r * (1 + .12 * np.sin(t * n * 2.1)) * np.where(t > .9, 1 - (t - .9) * 4, 1), lambda t: r * (1 + .12 * np.sin(t * n * 2.1 + 1)) * np.where(t > .9, 1 - (t - .9) * 4, 1), shade, bone, start=start, k=.006, n=n)
def fallpath(ph, y, th0=.35, ph0=None, off=.07, out=.03, flip=0., clear=.05):
    h_ = Hair(None); h_.hang(ph, y, .05, .05, th0=th0, ph0=ph0, off=off, out=out, flip=flip, clear=clear); return h_
def cords(h, y, n=15, r=.05, rows=2, off=.06, beads=0, clear=.03, th=(.25, .95), front=48, yvar=.06, seed=1, feel=None, start=.45, out=.04):
    """many cords (locs, box braids) hanging from the head, open at the face"""
    rnd = random.Random(seed); ends = []
    for q in range(rows):
        m = n - q * 2
        for i in range(m):
            a = lerp(front + q * 5, 360 - front - q * 5, (i + .5 * (q % 2)) / (m - 1 + .5 * (q % 2))); ph = FRONT + D(a); side_ = min(1, abs(a - 180) / 130); yy = (y(side_) if callable(y) else y) + rnd.uniform(-yvar, yvar) + .05 * q
            pts = [head(lerp(th[0], 1.55, u), lerp(FRONT + D(180 + (a - 180) * .75), ph, min(1, u * 1.7)), off + .045 * (rows - 1 - q) + .01) for u in (0, .34, .67, 1.)]; dr = np.array([math.cos(ph), 0, math.sin(ph)]); p0 = pts[-1]; H = p0[1] - yy; k = max(3, int(H / .15))
            for j in range(1, k + 1):
                u = j / k; p = p0 + np.array([0, -H * u, 0]) + dr * out * u
                for _ in range(8):
                    b_ = float(body_field(p[None])[0]) - clear - r - .05 * (rows - 1 - q)
                    if b_ >= 0: break
                    p = p + dr * (-b_ + .004)
                pts.append(p)
            bone = 'tail' if math.sin(ph) < -.5 else 'lock.L' if math.cos(ph) > 0 else 'lock.R'; ends.append((pts, ph, bone, q, i)); yield pts, bone, [0, 1, -1, 0, -1][(i + q) % 5], ends
@style
def hair_locs(P):                                             # Locs
    h = Hair(P, tris=8200, res=.03, feel='curl'); h.cap(line(-.03, 0, 0), .05, .02, groove=(24, .02, 0), shade=-1); h.curtain(BACK - D(112), BACK + D(112), 1.5, .035, .035, -2)
    for pts, b, sh, e in cords(h, lambda s: 1.26 + .08 * s, 17, .064, 2): loc(h, pts, .064, sh, b)
    both(lambda s: loc(h, [head(.3, FRONT - s * .5, .06), head(.8, FRONT - s * .62, .12), head(1.25, FRONT - s * .82, .13), head(1.7, FRONT - s * .98, .11)], .058, s, None))
    for i, a in ((3, .5), (10, .5), (14, .5)): q = e[i][0]; h.tie(q[6], q[7] - q[6], .062, .015, mat='metal', bone=e[i][2], amt=a)
    return h.tips(1.52)
@style
def hair_shortlocs(P):                                        # Short locs, falling forward over a fade
    h = Hair(P, tris=6600, res=.03, feel='curl'); h.fade(line(0, 0, 0), steps=((0, .25), (.14, .42), (.28, .6), (.4, .8))); h.cap(line(-.03, -.45, -.65), .04, .0, edge=.1, shade=-2); r = random.Random(9)
    for i in range(34):
        th = math.acos(1 - (i + .5) / 34 * .92); ph = i * 2.39996; b = head(th, ph, .0); n = head_n(th, ph); out = np.array([math.cos(ph) * .8, 0, math.sin(ph) + .25]); up = b + n * .13 + [0, .03, 0]; e1 = up + out * .13 + [0, -.04, 0]; L = .16 + .05 * r.random() + (.06 if math.sin(ph) > .3 else 0); loc(h, [b, up, e1, e1 + out * .07 + [0, -L, 0]], .05, [0, 1, -1][i % 3], None, tip=.6)
    return h.tips(d=lambda P: .185 - polar(P)[0] + .4 * np.maximum(0, .8 - polar(P)[1]))
@style
def hair_locbun(P):                                           # Locs, half up
    h = Hair(P, tris=7600, res=.031, feel='curl'); h.cap(line(-.06, 0, 0), .045, .01, groove=(26, .022, 0), shade=0); r = random.Random(2)
    h.curtain(BACK - D(100), BACK + D(100), 1.52, .03, .035, -2)
    for pts, b, sh, e in cords(h, 1.32, 16, .066, 1, front=74): loc(h, pts, .066, sh, b)
    c = np.array([0, 2.74, -.12]); h.ball(c, (.17, .13, .17), -1, 'topk', .6)
    for i in range(11): a = tau * i / 11; loc(h, [c + [math.cos(a) * .06, -.08, math.sin(a) * .06], c + [math.cos(a + .5) * .2, -.02, math.sin(a + .5) * .2], c + [math.cos(a + 1.1) * .19, .1, math.sin(a + 1.1) * .19], c + [math.cos(a + 1.8) * .05, .15, math.sin(a + 1.8) * .05]], .05, [0, 1, -1][i % 3], 'topk', start=0)
    h.tie(c + [0, -.09, .01], (0, 1, -.1), .17, .042, bone='topk', amt=.4); return h.tips(d=lambda P: np.where(P[:, 1] > 2.6, 2.78 - P[:, 1], P[:, 1] - 1.55))
def rows(h, n=9, r=.055, w=66, hl=None, shade=0):
    """braids lying on the head side by side, running from the forehead straight back"""
    out = []; hl = hl or line()
    def at(b, a): return norm(np.array([math.sin(b), math.cos(b) * math.sin(a), math.cos(b) * math.cos(a)]))
    for x in spread(-1, 1, n):
        b = D(w * x); A = np.linspace(0, D(212 - 22 * abs(x)), 220); P_ = np.array([HC + at(b * (1 - .3 * smooth01((a - D(120)) / D(90))), a) * (HS + r * .5) for a in A]); d, th, ph = polar(P_); ok = np.nonzero(th < hl(ph) - .03)[0]; C = P_[ok[0]:]; seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; m = int(seg[-1] / (r * 1.2))
        for j in range(m):
            k = min(len(C) - 2, int(np.searchsorted(seg, (j + .5) / m * seg[-1]))); c = C[k]; T = norm(C[k + 1] - C[max(0, k - 1)]); nn = norm((c - HC) / HS ** 2); B = np.cross(T, nn)
            for s in (1, -1): h.lock([c + B * s * r * .8 - T * r * .8, c + B * s * r * .3 + nn * r * .4, c - B * s * r * .1 + T * r * .9 + nn * r * .1], r * .52, r * .52, shade + (1 if (j + (s > 0)) % 3 == 0 else 0), k=.006, n=5, normal=nn, root=.8, tip=.6, belly=.4)
        out.append((C[-1], x))
    return out
@style
def hair_cornrows(P):                                         # Cornrows
    h = Hair(P, tris=9000, res=.026); h.fade(line(0, .02, .02), steps=((0, .22), (.08, .34)), thick=.006); ends = rows(h, 9)
    for e, x in ends: h.braid([e, e + np.array([0, -.12, -.06]), e + np.array([-.05 * x, -.3, -.07 - .02 * (1 - abs(x))])], .05, .8, bone='tail', start=.1, tail=.02); h.bead(e + np.array([-.05 * x, -.31, -.07 - .02 * (1 - abs(x))]), (.036, .03, .036), bone='tail', amt=.9)
    return h.tips(1.72)
@style
def hair_boxbraids(P):                                        # Box braids with beads
    h = Hair(P, tris=9800, res=.029); h.cap(line(-.03, 0, 0), .045, .015, groove=(26, .02, 0), shade=-1); h.curtain(BACK - D(110), BACK + D(110), 1.42, .03, .035, -2); c0 = ['detail', 'main', 'trim']
    for pts, b, sh, e in cords(h, lambda s: 1.02 + .14 * s, 16, .055, 2, off=.05, seed=3): h.lock(pts[:4], .06, .05, sh, tip=.8, k=.008); h.braid(pts[2:], .056, .85, bone=b, start=.35, shade=sh, tail=.0, k=.006)
    for pts, ph, b, q, i in e:
        for j in range(2 if (i + q) % 2 else 1): h.bead(pts[-1] + np.array([0, .02 - .062 * j, 0]), (.044, .032, .044), c0[(i + j) % 3], bone=b, amt=.95)
    return h.tips(1.4)
@style
def hair_bantu(P):                                            # Bantu knots
    h = Hair(P, tris=7200, res=.028); h.cap(line(-.04, -.02, 0), .024, .0, edge=.1, shade=-1)
    for (th, ph, r) in [(.0, 0, .115)] + [(.62, tau * i / 6 + .52, .11) for i in range(6)] + [(1.2, FRONT + D(a), .1) for a in (68, 112, 156, 204, 248, 292)] + [(1.72, FRONT + D(a), .085) for a in (134, 180, 226)]:
        b = head(th, ph, 0); n = head_n(th, ph); a = norm(np.cross(n, [.3, .2, .9])); c = np.cross(n, a); pts = [b + n * (.02 + .17 * u) * (r / .11) + (a * math.cos(u * 14) + c * math.sin(u * 14)) * r * .62 * (1 - .62 * u) for u in np.linspace(0, 1, 16)]; h.ball(b + n * .05, (r * .85, r * .85, r * .85), -1, k=.01); h.lock(pts, r * .4, r * .38, 0, root=.9, belly=.3, tip=.6, k=.006, n=34, normal=n)
    return h.tips_off(.13)
@style
def hair_coily(P):                                            # Big curls: shoulder length, springy ringlets
    h = Hair(P, tris=8200, res=.032, feel='curl'); h.cap(line(.0, .0, 0), .1, .03, groove=(16, .02, .3), shade=-1); h.curtain(BACK - D(118), BACK + D(118), 1.55, .07, .06, -2)
    for pts, b, sh, e in cords(h, lambda s: 1.36 + .03 * s, 15, .075, 2, off=.08, clear=.05, front=44, seed=5, out=.12, yvar=.05):
        C = curve(pts, 40); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; q = C - HC; q[:, 1] = 0; N = norm_rows(q - T * (q * T).sum(1)[:, None]); B = np.cross(T, N); u = np.linspace(0, 1, 40); w = u * 26; A_ = .055 * smooth01(u * 4); h.lock(C + (N * np.cos(w)[:, None] + B * np.sin(w)[:, None]) * A_[:, None], .05, .05, sh, b, start=.4, k=.008, n=60, root=.9, tip=.5, belly=.5)
    both(lambda s: [h.lock([head(.3 + .1 * i, FRONT - s * .3, .1), head(.75, FRONT - s * (.35 + .25 * i), .17), head(1.05 + .1 * i, FRONT - s * (.55 + .28 * i), .17), head(1.3 + .16 * i, FRONT - s * (.62 + .3 * i), .12)], .085, .07, i - 1, k=.01, tip=.3) for i in range(3)]); return h.tips(1.72)

# ------------------------------------------------------------------ medium and long
@style
def hair_bob(P):                                              # Bob
    h = Hair(P); h.cap(line(0, .1, 0), .07, .02, groove=(22, .014, 0)); h.curtain(BACK - D(125), BACK + D(125), 1.66, .05, .05, -1, bone=None)
    for i, a in enumerate(spread(62, 298, 17)): h.hang(FRONT + D(a), 1.6 + .03 * (i % 2), .115, .05, th0=.2, off=.075, out=.05, flip=-.09, shade=[0, 1, -1][i % 3], bone=None, tip=.35, belly=.6)
    for i in range(8): t = i / 7; h.on([(.3, FRONT + D(-34 + 26 * t), .06), (.65, FRONT + D(-34 + 44 * t), .115), (1.0, FRONT + D(-40 + 74 * t), .1), (1.24 + .22 * abs(t - .4), FRONT + D(-46 + 100 * t), .05)], .1, .045, shade=[1, 0, -1][i % 3], belly=.5, tip=.1)
    return h.tips(1.78)
@style
def hair_wavybob(P):                                          # Wavy bob
    h = Hair(P, tris=6000); h.cap(line(-.04, .08, 0), .075, .04, groove=(14, .016, .5)); h.curtain(BACK - D(120), BACK + D(120), 1.6, .06, .055, -1, bone=None)
    for i, a in enumerate(spread(58, 302, 15)): h.hang(FRONT + D(a), 1.5 + .05 * (i % 2), .12, .06, th0=.25, off=.085, out=.09, flip=.02, wave=(.06, 1.1), shade=[0, 1, -1][i % 3], tip=.12, belly=.55)
    both(lambda s: [h.on([(.22, FRONT - s * .1 + .25, .06), (.55 + .06 * i, FRONT - s * (.25 + .12 * i) + .16, .14), (.95 + .06 * i, FRONT - s * (.55 + .16 * i) + .06, .15), (1.35 + .05 * i, FRONT - s * (.92 + .1 * i), .11)], .12, .055, shade=[1, 0, -1][i], belly=.5, tip=.15) for i in range(3)]); return h.tips(1.8)
@style
def hair_long(P):                                             # Long
    h = Hair(P, tris=6000); h.cap(line(-.02, .06, 0), .065, .03, groove=(20, .014, 0)); h.curtain(BACK - D(112), BACK + D(112), 1.06, .05, .04, -1)
    for i, a in enumerate(spread(60, 300, 17)): h.hang(FRONT + D(a), .98 + .22 * abs(math.cos(D(a) / 2 + pi / 2)) ** 3 * 0 + .05 * (i % 3) + .16 * max(0, (abs(a - 180) - 80) / 40), .12, .05, th0=.2, off=.075, out=.02, shade=[0, 1, -1][i % 3], tip=.06, belly=.6)
    for i in range(6): t = i / 5; h.on([(.24, FRONT + D(-24 + 6 * t), .06), (.58, FRONT + D(-10 + 34 * t), .125), (.98, FRONT + D(4 + 52 * t), .115), (1.38 + .1 * t, FRONT + D(26 + 44 * t), .07)], .11, .05, shade=[1, 0, -1][i % 3], belly=.5, tip=.05)
    for i in range(3): h.on([(.26, FRONT + D(-34), .05), (.65, FRONT + D(-46 - 10 * i), .11), (1.05, FRONT + D(-56 - 8 * i), .1), (1.5, FRONT + D(-62 - 8 * i), .07)], .1, .045, shade=i - 1, belly=.5, tip=.1)
    return h.tips(1.42)
@style
def hair_hime(P):                                             # Straight with a blunt fringe
    h = Hair(P, tris=6000); h.cap(line(.02, .1, 0), .065, .02, groove=(28, .01, 0)); h.curtain(BACK - D(104), BACK + D(104), .98, .05, .04, -1)
    for i, a in enumerate(spread(78, 282, 16)): h.hang(FRONT + D(a), .92, .115, .045, th0=.2, off=.07, out=.0, shade=[0, 1, -1][i % 3], tip=.7, belly=.7)
    for i, a in enumerate(spread(-44, 44, 9)): ph = FRONT + D(a); h.on([(.3, ph, .06), (.75, ph, .11), (1.15, ph, .1), (1.33, ph, .06)], .09, .042, shade=[0, 1, -1][i % 3], belly=.7, tip=.75)
    both(lambda s: [h.hang(side(s, D(34 - 11 * i)), 1.62, .085, .045, th0=.3, off=.085, out=.0, bone=None, shade=[0, -1][i], tip=.7, belly=.7) for i in range(2)]); return h.tips(1.36)
@style
def hair_wavy(P):                                             # Long waves
    h = Hair(P, tris=7000); h.cap(line(-.04, .06, 0), .075, .04, groove=(14, .016, .4)); h.curtain(BACK - D(116), BACK + D(116), 1.08, .06, .05, -1)
    for i, a in enumerate(spread(58, 302, 16)): h.hang(FRONT + D(a), .96 + .06 * (i % 3) + .14 * max(0, (abs(a - 180) - 80) / 40), .125, .06, th0=.22, off=.085, out=.09, wave=(.075, 1.9 if i % 2 else 1.6), shade=[0, 1, -1][i % 3], tip=.08, belly=.55)
    both(lambda s: [h.on([(.2, FRONT - s * .06 + .1, .06), (.5 + .06 * i, FRONT - s * (.2 + .1 * i), .15), (.95 + .06 * i, FRONT - s * (.5 + .16 * i), .16), (1.4 + .05 * i, FRONT - s * (.95 + .1 * i), .12)], .12, .055, shade=[1, 0, -1][i], belly=.5, tip=.15) for i in range(3)]); return h.tips(1.45)
@style
def hair_shag(P):                                             # Shaggy layers
    h = Hair(P, tris=6800); h.cap(line(-.02, .04, 0), .08, .05, groove=(17, .018, .4)); h.curtain(BACK - D(100), BACK + D(100), 1.42, .05, .04, -1)
    for q, (n, y, w, of) in enumerate(((15, 1.3, .1, .06), (13, 1.62, .115, .1), (11, 1.95, .12, .13))):
        for i, a in enumerate(spread(66, 294, n)): h.hang(FRONT + D(a), y + .05 * (i % 2), w, .055, th0=.3 - .08 * q, off=of, out=.05, flip=.09, leave=1.5 if q < 2 else 1.25, shade=[0, 1, -1][(i + q) % 3], tip=.03, belly=.5)
    for i, a in enumerate(spread(-50, 50, 7)): ph = FRONT + D(a); h.on([(.35, ph + .1, .08), (.75, ph + .05, .14), (1.1, ph + D(a) * .15, .11), (1.33 + .14 * abs(a) / 50, ph + D(a) * .3, .06)], .09, .05, shade=[1, 0, -1][i % 3], belly=.45, tip=.03)
    return h.tips(1.62)
@style
def hair_halfup(P):                                           # Half up
    h = Hair(P, tris=6600); h.cap(line(-.07, .04, 0), .055, .03, groove=(22, .014, 0)); h.curtain(BACK - D(100), BACK + D(100), 1.1, .05, .04, -1)
    for i, a in enumerate(spread(84, 276, 14)): h.hang(FRONT + D(a), 1.02 + .05 * (i % 3), .12, .05, th0=.6, off=.07, out=.04, flip=.05, shade=[0, 1, -1][i % 3], tip=.06, belly=.6)
    k = head(.62, BACK, .1)
    for i, x in enumerate(spread(-1, 1, 9)): a = FRONT - D(72 * x); st = 1.0 + .3 * abs(x) ** 2; h.lock([head(st, a, .03), head(st * .7, a - D(4 * x), .085), head(.42, FRONT - D(95 * x), .1), k + [.06 * x, 0, .03]], .1, .045, shade=[0, 1, -1][i % 3], root=.8, belly=.4, tip=.4)
    h.tie(k + [0, .02, -.06], (0, .6, -1), .12, .055)
    for i, x in enumerate((-1, 0, 1, -.5, .5)): h.lock([k + [0, 0, -.03], k + [.07 * x, .06, -.14], k + [.13 * x, -.13, -.22], k + [.12 * x, -.52, -.13 + .02 * abs(x)]], .1, .06, across=(1, 0, 0), shade=[0, 1, -1][i % 3], bone='tail', start=.2, tip=.05)
    both(lambda s: h.on([(1.1, side(s, D(40)), .04), (1.4, side(s, D(31)), .07), (1.8, side(s, D(27)), .07), (2.0, side(s, D(30)), .06)], .05, .035, shade=1, tip=.05)); return h.tips(1.5)

# ------------------------------------------------------------------ up and tied
def swept(h, k, front=-.08, n=11, w=72, th_side=.32, off=.05, hl=None, tip=.35, low=True, vol=.04):
    """hair combed from the hairline to one gathering point k"""
    h.cap(hl or line(front, 0, 0), vol, .015, groove=None, shade=-1, edge=.2)
    for i, x in enumerate(spread(-1, 1, n)):
        a = FRONT - D(w * x); st = 1.02 + front + th_side * abs(x) ** 2; A_ = norm((head(st, a, 0) - HC) / HS); K = norm((k - HC) / HS); pts = []
        for u in (0, .28, .55, .8, 1.): q = norm(A_ * (1 - u) + K * u + np.array([.35 * x * math.sin(pi * u), .25 * math.sin(pi * u) * (1 - abs(x)), 0])); pts.append(HC + q * (HS + off * (.5 + .5 * math.sin(pi * min(1, u + .12)))))
        h.lock(pts, .1, .042, shade=[0, 1, -1][i % 3], root=.75, belly=.35, tip=tip)
    if low:
        for i, a in enumerate(spread(100, 260, 9)):
            A_ = norm((head(1.45 + .58 * math.sin(D((a - 100) / 160 * 180)), FRONT + D(a), 0) - HC) / HS); K = norm((k - HC) / HS); pts = [HC + norm(A_ * (1 - u) + K * u) * (HS + off * (.4 + .6 * math.sin(pi * min(1, u + .15)))) for u in (0, .33, .66, 1.)]; h.lock(pts, .1, .04, shade=[0, -1, 1][i % 3], root=.7, belly=.35, tip=tip)
def strands(h, s_, y=1.8): both(lambda s: h.on([(1.12, side(s, D(42)), .03), (1.4, side(s, D(33)), .065), (1.75, side(s, D(29)), .065), (1.95, side(s, D(33)), .05)], .042, .032, shade=s_, tip=.05))
def tailof(h, k, dirs, L, w=.12, bone='tail', shades=(0, 1, -1), wave=0., spreadx=.1, tip=.04, bend=.0):
    """the loose end of a ponytail"""
    for i, x in enumerate((-1, 1, 0, -.5, .5)):
        p = [np.asarray(k, float)]; d = np.asarray(dirs, float); p.append(p[0] + d * .17 + [spreadx * .5 * x, .03, 0]); p.append(p[0] + d * .27 + [spreadx * x + wave * .5, -L * .4, -.02 * abs(x)]); p.append(p[0] + d * .24 + [spreadx * x * .9 - wave * .6, -L * .75, .0]); p.append(p[0] + d * .16 + [spreadx * .35 * x + bend, -L * (1 - .08 * abs(x)), .02]); h.lock(p, w, .075, shades[i % 3], bone, start=.12, tip=tip, belly=.45, across=(1, 0, 0), root=.5)
@style
def hair_ponytail(P):                                         # Ponytail
    h = Hair(P); k = head(1.5, BACK, .06); swept(h, k); h.tie(k + [0, .01, -.07], (0, .2, -1), .1, .042); tailof(h, k + [0, 0, -.04], (0, .1, -1), .72, spreadx=.09); strands(h, 1); return h.tips(1.62)
@style
def hair_highpony(P):                                         # High ponytail
    h = Hair(P, tris=5800); k = head(.5, BACK, .09); swept(h, k, off=.05); h.tie(k + [0, .03, -.02], (0, 1, -.7), .1, .042); tailof(h, k + [0, .06, -.04], (0, .55, -1), 1.15, .135, spreadx=.13, wave=.05); return h.tips(1.9)
@style
def hair_sidebraid(P):                                        # Side braid
    h = Hair(P, tris=7000, res=.03); k = np.array([.52, 1.72, -.12]); h.cap(line(-.04, .03, 0), .055, .03, groove=(20, .014, 0))
    for i in range(7): t = i / 6; h.on([(.26, FRONT + D(26 - 8 * t), .06), (.62, FRONT + D(4 - 34 * t), .13), (1.0 + .05 * t, FRONT + D(-22 - 48 * t), .115), (1.45, FRONT + D(-62 - 26 * t), .07)], .11, .05, shade=[1, 0, -1][i % 3], belly=.5, tip=.2)
    for i, a in enumerate(spread(95, 265, 9)): h.lock([head(.5, FRONT + D(a), .06), head(1.2, FRONT + D(a + 6), .08), head(1.8, FRONT + D(a + 20 * (a - 60) / 200), .07), k + [-.06, .05, 0]] if a > 100 else [head(.5, FRONT + D(a), .06), head(1.2, FRONT + D(a), .08), k], .11, .045, shade=[0, 1, -1][i % 3], tip=.4)
    C = h.braid([k, np.array([.46, 1.5, .24]), np.array([.36, 1.24, .46]), np.array([.32, .98, .47])], .1, .62, bone='lock.L', start=.0, tail=.1); e = C[-1]; h.tie(e + [0, .04, 0], (0, 1, 0), .052, .028, bone='lock.L', amt=1); h.lock([e + [0, .04, 0], e + [0, -.05, .02], e + [.01, -.17, .01]], .06, .05, 1, 'lock.L', start=0, root=.6, tip=.1); h.parts[-1]['amt'] = 1.; return h.tips(1.32)
@style
def hair_plait(P):                                            # One braid down the back
    h = Hair(P, tris=7200, res=.03); k = head(1.62, BACK, .05); swept(h, k, front=-.06); pts = [k, np.array([0, 1.66, -.62]), np.array([.03, 1.3, -.56]), np.array([0, .9, -.56])]; C = h.braid(pts, .115, .6, bone='tail', start=0, tail=.1); e = C[-1]; h.tie(e + [0, .05, 0], (0, 1, 0), .062, .03, bone='tail', amt=.95); h.lock([e + [0, .05, 0], e + [0, -.05, 0], e + [.02, -.2, .02]], .07, .055, 1, 'tail', root=.6, tip=.08); h.parts[-1]['amt'] = .95; strands(h, 1); return h.tips(1.22)
@style
def hair_bun(P):                                              # Top bun
    h = Hair(P, tris=5600); k = head(.35, BACK, .06); swept(h, k); c = k + np.array([0, .13, -.04]); bunof(h, c, .2, 'topk', .4); h.tie(c + [0, -.13, .03], (0, 1, -.28), .15, .036); strands(h, 1); return h.tips(c[1] + .03 if 0 else 9, d=lambda P: c[1] + .02 - P[:, 1])
def bunof(h, c, r, bone=None, amt=.5, ax=(0, 1, -.3), n=5):
    """a wound-up bun"""
    c = np.asarray(c, float); ax = norm(ax); a = norm(np.cross(ax, (1, .1, 0) if abs(ax[0]) < .8 else (0, .1, 1))); b = np.cross(ax, a); h.ball(c, r * .8, -1, bone, amt)
    for i in range(n):
        p = tau * i / n; pts = [c + (a * math.cos(p + u * 2.6) + b * math.sin(p + u * 2.6)) * r * .78 * math.sin(lerp(.55, 2.55, u)) ** .8 + ax * r * lerp(-.62, .78, u) for u in np.linspace(0, 1, 7)]; h.lock(pts, r * .4, r * .36, [0, 1, -1, 0, 1][i % 5], bone, root=.7, belly=.5, tip=.35, normal=None, k=.012); h.parts[-1]['amt'] = amt if bone else 0.
@style
def hair_spacebuns(P):                                        # Space buns
    h = Hair(P, tris=6600); h.cap(line(-.05, 0, 0), .045, .015, groove=None, shade=-1, edge=.2)
    def f(s):
        k = np.array([s * .42, 2.5, -.06]); 
        for i, (th, a) in enumerate(((1.0, 84), (1.0, 62), (1.08, 42), (1.35, 26), (1.42, 0), (1.62, -28), (1.95, -52), (2.08, -80))):
            A_ = norm((head(th, side(s, D(a)), 0) - HC) / HS); K = norm((k - HC) / HS); h.lock([HC + norm(A_ * (1 - u) + K * u) * (HS + .055 * (.4 + .6 * math.sin(pi * min(1, u + .15)))) for u in (0, .33, .66, 1.)], .11, .042, shade=[0, 1, -1][i % 3], root=.75, belly=.35, tip=.4)
        c = k + [s * .08, .13, -.01]; b = 'lock.L' if s > 0 else 'lock.R'; bunof(h, c, .19, b, .3, ax=(s * .55, 1, 0)); h.tie(c + [-s * .055, -.11, 0], (s * .55, 1, 0), .14, .034)
    both(f); strands(h, 1); return h.tips(d=lambda P: 2.66 - P[:, 1] + 0 * P[:, 0] + np.where(np.abs(P[:, 0]) < .3, 1, 0))
@style
def hair_lowbun(P):                                           # Low bun
    h = Hair(P, tris=5600); k = head(1.95, BACK, .05); h.cap(line(-.03, .02, 0), .05, .02, groove=None, shade=-1)
    def f(s):
        for i in range(7): st = (.24 + .02 * i, FRONT - s * .1); a = 18 + 14 * i; h.lock([head(*st, .055), head(.62 + .04 * i, FRONT - s * D(a), .1), head(1.12 + .03 * i, FRONT - s * D(a + 34), .085), head(1.62, FRONT - s * D(min(172, a + 78)), .065), k + [s * .06, .02, 0]], .11, .045, shade=[1, 0, -1][i % 3], root=.5, belly=.45, tip=.45)
    both(f); c = k + np.array([0, -.03, -.15]); bunof(h, c, .19, 'tail', .3, ax=(0, .1, -1)); h.tie(c + [0, .01, .085], (0, .1, -1), .15, .036); strands(h, 1); return h.tips(d=lambda P: P[:, 2] + .72)
@style
def hair_pigtails(P):                                         # Pigtails
    h = Hair(P, tris=6600); h.cap(line(-.05, 0, 0), .045, .02, groove=None, shade=-1, edge=.2)
    def f(s):
        k = np.array([s * .6, 2.22, -.16]); b = 'lock.L' if s > 0 else 'lock.R'
        for i, (th, a) in enumerate(((.98, 80), (1.0, 60), (1.08, 42), (1.35, 26), (1.45, 4), (1.7, -24), (1.98, -50), (2.08, -80), (.3, 60))):
            A_ = norm((head(th, side(s, D(a)), 0) - HC) / HS); K = norm((k - HC) / HS); h.lock([HC + norm(A_ * (1 - u) + K * u) * (HS + .06 * (.4 + .6 * math.sin(pi * min(1, u + .15)))) for u in (0, .33, .66, 1.)], .11, .042, shade=[0, 1, -1][i % 3], root=.75, belly=.35, tip=.4)
        h.tie(k + [s * .03, 0, 0], (s, .15, -.1), .09, .036)
        for i, x in enumerate((-1, 1, 0, .5, -.5)): h.lock([k + [s * .02, 0, 0], k + [s * .15, .05, .06 * x], k + [s * .27, -.2, .1 * x], k + [s * .25, -.55, .1 * x], k + [s * .17, -.92 - .04 * abs(x), .03 * x]], .12, .075, [0, 1, -1][i % 3], b, start=.1, tip=.04, belly=.45, normal=(0, 0, 1) if i % 2 else None)
    both(f)
    for i, a in enumerate(spread(-40, 40, 6)): ph = FRONT + D(a); h.on([(.5, ph, .05), (.85, ph, .1), (1.18, ph + D(a) * .1, .085), (1.32, ph + D(a) * .15, .05)], .09, .042, shade=[1, 0, -1][i % 3], belly=.55, tip=.15)
    return h.tips(1.72)
@style
def hair_braids(P):                                           # Shieldmaiden braids
    h = Hair(P, tris=7600, res=.03); h.cap(line(-.05, .02, 0), .045, .02, groove=(22, .012, 0), shade=-1)
    def f(s):
        k = np.array([s * .6, 1.8, .06])
        for i in range(8): a = 16 + 21 * i; h.lock([head(.12, FRONT - s * .3, .05), head(.6 + .05 * i, FRONT - s * D(a), .09), head(1.15 + .04 * i, FRONT - s * D(lerp(a, 88, .35)), .085), k + [0, .04, 0]], .12, .046, shade=[0, 1, -1][i % 3], root=.4, belly=.5, tip=.4)
        b = 'lock.L' if s > 0 else 'lock.R'; C = h.braid([k, np.array([s * .6, 1.56, .22]), np.array([s * .5, 1.26, .42]), np.array([s * .43, .94, .44])], .1, .66, bone=b, start=0, tail=.1); e = C[-1]; h.bead(e + [0, .06, 0], (.075, .05, .075), bone=b, mat='metal'); h.bead(C[34], (.1, .035, .1), bone=b, amt=.5, mat='metal'); h.lock([e + [0, .06, 0], e + [0, -.05, 0], e + [0, -.17, .02]], .06, .05, 1, b, root=.7, tip=.1); h.parts[-1]['amt'] = 1.
    both(f); return h.tips(1.24)
@style
def hair_crown(P):                                            # Braided crown
    h = Hair(P, tris=7800, res=.03); h.cap(line(-.06, .02, 0), .045, .02, groove=(24, .014, 0)); C = [head(.98 + .1 * math.cos(a), FRONT + a, .065) for a in np.linspace(.06, tau - .06, 17)]; h.braid(C, .105, 1., tail=.0, shade=0)
    for i, (a, th) in enumerate(((12, .93), (-14, .95), (62, 1.0), (-66, 1.0), (118, 1.07), (-120, 1.07), (180, 1.09))): q = head(th, FRONT + D(a), .16); h.bead(q, (.05, .05, .03), mat='skin'); [h.bead(q + np.array([math.cos(v), math.sin(v), 0]) * .05 * 1 @ np.eye(3), (.032, .032, .02), 'main', mat='leaf') for v in np.linspace(0, tau, 6)[:-1]]
    strands(h, 1); return h.tips(d=lambda P: np.abs(polar(P)[1] - 1.02) * .6 - .1)

# ------------------------------------------------------------------ playful, and one for each land
@style
def hair_ringlets(P):                                         # Ringlets
    h = Hair(P, tris=7800, res=.03); h.cap(line(-.03, .02, 0), .06, .03, groove=(18, .014, 0))
    for i, a in enumerate(spread(-42, 42, 7)): ph = FRONT + D(a); h.on([(.4, ph, .06), (.8, ph, .11), (1.15, ph + D(a) * .15, .1), (1.32 + .05 * (i % 2), ph + D(a) * .25, .06)], .09, .042, shade=[1, 0, -1][i % 3], belly=.5, tip=.12)
    def f(s):
        b = 'lock.L' if s > 0 else 'lock.R'; k = np.array([s * .62, 2.2, -.1]); h.tie(k + [s * .02, .02, 0], (s, .2, 0), .1, .04)
        for j, (dx, dz, L) in enumerate(((.1, .1, .95), (.14, -.08, 1.05))):
            c = k + [s * dx, 0, dz]; u = np.linspace(0, 1, 46); w = u * 30 * s; R_ = (.03 + .1 * np.sin(np.pi * np.minimum(1, u * .9 + .12)) ** .7); h.lock(np.c_[c[0] + s * .03 * u + np.cos(w) * R_, c[1] - L * u, c[2] + np.sin(w) * R_], .078, .05, [0, 1][j], b, start=.0, n=70, root=.6, tip=.2, belly=.4, k=.006, normal=None)
    both(f); return h.tips(1.6)
@style
def hair_cloud(P):                                            # Cotton cloud
    h = Hair(P, tris=4600, res=.04, feel='skin'); h.cap(line(-.0, .03, .0), .17, .06, edge=.3); r = random.Random(12)
    for i in range(30):
        th = math.acos(1 - (i + .5) / 30 * 1.5); ph = i * 2.39996 + 1.1
        if math.sin(ph) > .5 and th > .95: continue
        q = .235 * r.uniform(.8, 1.15) * (1.15 - .25 * th); h.ball(head(th, ph, .15), q, [0, 0, 1, 0][i % 4], k=.085)
    h.ball((.05, 2.86, -.05), .28, 0, 'topk', .3, k=.09); h.ball((-.12, 3.08, -.1), .17, 1, 'topk', .4, k=.08); return h.tips(d=lambda P: 2.62 - P[:, 1] + .1 * np.sin(P[:, 0] * 5))
@style
def hair_raider(P):                                           # Isle of Berk: Raider's braid, shaved sides
    h = Hair(P, tris=7600, res=.029); h.fade(line(0, 0, 0), steps=((0, .25), (.12, .34), (.24, .42))); C = [head(1.0, FRONT, .03), head(.5, FRONT, .08), head(.02, FRONT, .1), head(.6, BACK, .08), head(1.2, BACK, .07), head(1.75, BACK, .08)]; h.cap(line(-.08, -1.0, -.4), .02, 0, edge=.05, shade=-1)
    h.braid(C + [np.array([0, 1.6, -.64]), np.array([0, 1.24, -.56]), np.array([0, .98, -.56])], .165, .5, bone='tail', start=.62, tail=.1, normal=None)
    both(lambda s: h.braid([head(1.08, side(s, D(48)), .03), head(.86, side(s, D(10)), .04), head(1.02, side(s, D(-40)), .04), head(1.5, side(s, D(-74)), .05)], .062, .9, tail=0, shade=-1))
    e = np.array([0, 1.0, -.56]); h.bead(e, (.075, .055, .075), bone='tail', mat='metal'); h.bead((0, 1.4, -.6), (.125, .035, .11), bone='tail', amt=.5, mat='metal'); h.lock([e, e + [0, -.12, 0], e + [0, -.25, .02]], .08, .06, 1, 'tail', root=.7, tip=.08); h.parts[-1]['amt'] = 1.; return h.tips(1.3)
@style
def hair_pixel(P):                                            # Super Nintendo World: hair made of blocks
    h = Hair(P, feel='pixel'); q = .155; r = random.Random(5); l = line(-.02, 0, 0); V, F, N, S_ = [], [], [], {}
    for i in range(-6, 7):
        for j in range(-5, 7):
            for k in range(-6, 7):
                c = np.array([i * q, HC[1] + j * q + .04, k * q]); d, th, ph = (float(x[0]) for x in polar(c[None])); top = .16 + .13 * (th < .7) * (0.5 + .5 * math.sin(i * 2.1 + k * 1.3))
                if -.06 < d < top and th < float(l(ph)) + .02: S_[(i, j, k)] = r.choice((0, 0, 1, -1))
    for (i, j, k), sh in S_.items():
        c = np.array([i * q, HC[1] + j * q + .04, k * q]); e = q / 2
        for a in range(3):
            for s in (1, -1):
                nb = [i, j, k]; nb[a] += s
                if tuple(nb) in S_: continue
                n = np.zeros(3); n[a] = s
                if float(polar((c + n * e)[None])[0][0]) < -.05: continue
                u = np.zeros(3); u[(a + 1) % 3] = 1; w = np.cross(n, u); b = len(V); V += [c + n * e + (u * x + w * y) * e for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; N += [n] * 4; F.append((b, b + 1, b + 2, b + 3, sh))
    for sh in (-1, 0, 1):
        f_ = [f[:4] for f in F if f[4] == sh]; idx = np.array(f_).reshape(-1); hi = np.array(V)[idx]; n_ = np.array(N)[idx]; m = len(f_); tr = np.concatenate([np.array([(0, 1, 2), (0, 2, 3)]) + 4 * t for t in range(m)]); h.blocks = getattr(h, 'blocks', []); h.blocks.append((hi, tr, n_, sh))
    return h
@style
def hair_nightwing(P):                                        # Dark Universe: swept into two bat wings
    h = Hair(P, tris=5600); h.cap(line(-.04, 0, 0), .06, .03, groove=(16, .014, 0)); 
    def f(s):
        for i, (th, a, L, up) in enumerate(((.75, 30, .62, 1.05), (.95, 8, .56, .7), (1.15, -14, .5, .35), (1.35, -36, .42, .05), (.62, 60, .42, 1.2))):
            b = head(th, side(s, D(a)), .02); d = norm(np.array([s * .9, up, -.28])); h.lock([head(th * .5, side(s, D(a + 25)), .06), b + head_n(th, side(s, D(a))) * .07, b + d * L * .55 + [0, -.02, 0], b + d * L + [0, .1, -.03]], .15, .07, [0, 1, -1, 0, 1][i], root=.6, belly=.4, tip=.01)
        h.on([(.3, FRONT - s * .1, .05), (.7, FRONT - s * .22, .11), (1.08, FRONT - s * .42, .1), (1.42, FRONT - s * .72, .06)], .11, .05, shade=s, tip=.02); h.on([(1.1, side(s, D(36)), .05), (1.5, side(s, D(26)), .06), (1.88, side(s, D(32)), .03)], .07, .038, shade=-1, tip=.02)
    both(f); h.on([(.35, FRONT, .06), (.75, FRONT, .13), (1.05, FRONT, .11), (1.3, FRONT, .05)], .08, .05, shade=0, tip=.01)
    for i, a in enumerate(spread(115, 245, 7)): h.on([(.9, FRONT + D(a), .06), (1.5, FRONT + D(a), .08), (2.02 + .1 * (i % 2), FRONT + D(a), .02)], .12, .045, shade=[0, 1, -1][i % 3], tip=.03)
    return h.tips(d=lambda P: .86 - np.abs(P[:, 0]))
@style
def hair_swirl(P):                                            # Wizarding World: one tall curl, like a wizard's hat
    h = Hair(P, tris=6000); h.cap(line(-.04, .02, 0), .06, .04, groove=(18, .016, .8))
    for i in range(7):
        p = tau * i / 7; u = np.linspace(0, 1, 13); ax = np.c_[.16 * np.sin(u * 2.4), 2.36 + 1.02 * u - .12 * u ** 3, -.05 - .22 * u ** 2]; R_ = .47 * (1 - u) ** .85; w = p + u * 3.4; C = ax + np.c_[np.cos(w) * R_, 0 * u, np.sin(w) * R_ * .95]; h.lock(C, .19, .1, [0, 1, -1, 0, 1, -1, 0][i], 'topk', amt=.8, start=.2, root=.95, belly=.1, tip=.05, n=26, normal=None, k=.014)
    a = np.linspace(0, 5.2, 12); h.lock(np.c_[.18 + .13 * np.cos(a + 2.2) * (1 - a / 9), 3.24 + .13 * np.sin(a + 2.2) * (1 - a / 9), np.full(12, -.27)], .06, .06, 1, 'topk', root=1, belly=.2, tip=.3, n=22, normal=(0, 0, 1)); h.parts[-1]['amt'] = .8
    for i, x in enumerate(spread(-38, 38, 5)): ph = FRONT + D(x); h.on([(.75, ph, .08), (1.0, ph, .12), (1.24 + .05 * (i % 2), ph + .12, .08)], .09, .05, shade=[1, 0, -1][i % 3], tip=.04)
    both(lambda s: h.on([(1.1, side(s, D(36)), .05), (1.5, side(s, D(25)), .08), (1.9, side(s, D(34)), .09)], .07, .04, shade=1, tip=.03)); star3(h, h.onto((.13, 2.78, .5), .01), .105, 'topk'); return h.tips(d=lambda P: 2.95 - P[:, 1])
@style
def hair_comet(P):                                            # Celestial Park: a comet's tail with little stars
    h = Hair(P, tris=6800); h.cap(line(-.04, .04, 0), .07, .04, groove=(16, .016, .5))
    for i, a in enumerate(spread(68, 292, 13)):              # everything is blown back into one long tail
        ph = FRONT + D(a); x, z = math.cos(ph), math.sin(ph); low = .5 + .5 * abs(x); p0, q = head(.4, ph + .2, .07), head(1.3, ph, .1)
        h.lock([p0, head(.85, ph + .06, .1), q, [x * .5, 1.72 - .05 * (i % 3), -.62 - .05 * (i % 2)], [x * .26, 1.72 + .07 * (i % 3), -.95], [x * .1, 1.86 + .1 * (i % 3), -1.2 - .07 * (i % 3)]], .13, .1, [0, 1, -1][i % 3], 'tail', start=.45, tip=.02, belly=.45, across='turn')
    for i in range(5): t = i / 4; h.on([(.26, FRONT + D(30), .06), (.62, FRONT + D(14 - 26 * t), .13), (1.0, FRONT + D(-4 - 46 * t), .12), (1.36, FRONT + D(-24 - 46 * t), .08)], .11, .05, shade=[1, 0, -1][i % 3], tip=.03)
    for (x, y, z, r_) in ((.45, 2.42, .42, .075), (.56, 2.2, .36, .05), (-.3, 2.05, -.86, .06), (.25, 2.2, -.8, .05), (0, 1.9, -1.02, .045)): star3(h, h.onto((x, y, z), .012), r_ * 1.5, 'tail' if z < -.5 else 'head')
    return h.tips(d=lambda P: P[:, 2] + .78)
def star3(h, c, r, bone='head'):
    from sculpt import pillow, star2
    V, F = pillow(star2(5, r, .5), r * .45, r * .4); c = np.asarray(c, float); n = grad(h.field, c[None], .05)[0]; c = c + n * r * .22; a = norm(np.cross([0, 1, 0], n)); b = np.cross(n, a); V = c + V[:, :1] * a + V[:, 1:2] * b + V[:, 2:3] * n; from kit import smooth_normals; N = smooth_normals(V, np.asarray(F)); N = N if (N * (V - c + n * r * .1)).sum() > 0 else -N
    h.hard(V, F, N, 'detail', bone, 1., 'gloss', True)
