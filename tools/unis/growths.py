"""
UNIS — things that float around a Uni (stars, notes, bubbles) and things that grow on
it (moss, rocks, shells, quills). p_<name>(u, kind, size, colour, second colour).
"""
from props import *

# ================================================================ floating around it
def p_stars(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, round(5 + 2 * u.a + (s - 1) * 4))): star(u, p, .07 * s * (1 + .4 * (i % 2)), u.c(col or '#fff2a0'), ob, frame(UP, p * A(1, 0, 1)), True)
def p_sparkles(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, 7, 1.3, .3, 1.8)): star(u, p, .08 * s * (1 + .4 * (i % 3)), u.c(col or '#ffffff'), ob, frame(UP, p * A(1, 0, 1)), True, 4)
def p_sparks(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, 8, 1.2, .3, 1.6)): ball(u, p, .035 * s * (1 + .5 * (i % 2)), u.c(col or '#ffd84a'), ob, n=1, glow=True)
p_dust = p_spores = p_sparks
def p_snow(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, 8, 1.3, .3, 2.0)): star(u, p, .06 * (1 + .4 * (i % 2)), u.c('#ffffff'), ob, frame(UP, p * A(1, 0, 1)), True, 6)
def p_bubbles(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, round(6 * min(1.6, s)), 1.2, .35, 1.9)): ball(u, p, .055 * s ** .6 * (1 + .7 * (i % 3)), u.c(col or '#c8ecff', 0, 'gloss'), ob)
def p_notes(u, kind, s, col, col2):
    ob = orbit_bone(u); sl = u.c(col or GOLD); k = .16 * s
    for p in floaters(u, 5, 1.3, .7, 1.9):
        ball(u, p, A(.35, .26, .16) * k, sl, ob, rz(.4), n=2, glow=True); rod(u, p + A(.3, .05, 0) * k, p + A(.3, 1.1, 0) * k, .05 * k, sl, ob, 4, glow=True)
        u.m.mesh(pillow([(0, 0), (.45, -.2), (.4, -.45), (.0, -.2)], .06, .2), sl, ob, p + A(.3, 1.1, 0) * k, None, k, glow=True)
def p_coins(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, round(5 * s), 1.25, .3, 1.8)): ball(u, p, (.075 * s ** .5, .075 * s ** .5, .018), u.c(GOLD, 0, 'metal'), ob, frame(UP, A(math.sin(i * 2), 0, math.cos(i * 2))))
def p_scarabs(u, kind, s, col, col2):
    ob = orbit_bone(u); c = u.c
    for p in floaters(u, 4, 1.35, .5, 1.6):
        R = frame(UP, p * A(1, 0, 1)); ball(u, p, A(.07, .085, .045), c(col or 'extra', 0, 'gloss'), ob, R); ball(u, p + A(0, .085, 0), .038, c(GOLD, 0, 'metal'), ob, n=2)
        for e in (1, -1): u.m.mesh(pillow(leaf2(.045, .19, 5, .6), .008, .07), c(GOLD, .2, 'metal'), ob, p, R @ frame(A(e, .5, 0), FWD))
def p_bats(u, kind, s, col, col2):
    ob = orbit_bone(u); sl = u.c(col or 'extra', 0, 'skin', '#1a1222')
    for p in floaters(u, 4, 1.4, .9, 1.9):
        R = frame(UP, p * A(1, 0, 1)); ball(u, p, .05, sl, ob, n=2)
        for e in (1, -1): u.m.mesh(pillow([(0, .03), (.09, .1), (.2, .05), (.15, .0), (.1, -.03), (.05, -.01), (0, -.03)], .01, .05), sl, ob, p, R @ np.diag([e, 1, 1.]))
def p_butterflies(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, round(4 * s ** .5), 1.3, .5, 1.8)):
        R = frame(UP, p * A(1, 0, 1))
        for e in (1, -1): u.m.mesh(pillow([(0, 0), (.05, .1), (.13, .12), (.11, .01), (.09, -.08), (.03, -.05)], .008, .045), u.c(col or '#ffd84a', .15 * (i % 2)), ob, p, R @ np.diag([e, 1, 1.]) @ ry(-.4), glow=True)
def p_orbits(u, kind, s, col, col2):
    ob = orbit_bone(u); c = u.c; R_ = max(.85, u.girth * 1.8)
    for i in range(4):
        t = tau * i / 4 + .5; p = A(math.sin(t) * R_, .85 + .3 * (i % 2), math.cos(t) * R_)
        u.m.mesh(gem_mesh(.075 * s, .14 * s), c(col or 'accent', .1), ob, p, None, glow=True, flat=True); hoop(u, p, .13 * s, .012, c(col or 'accent', .45), ob, rx(.5 + i), 14, 4, glow=True)
RUNES = [[(-.5, -1, -.5, 1), (-.5, 1, .5, .2), (.5, .2, -.5, -.2)], [(0, -1, 0, 1), (0, .9, .6, .3), (0, .3, .6, -.3)], [(-.5, -1, 0, 1), (0, 1, .5, -1), (-.3, -.1, .3, -.1)], [(-.5, 1, .5, -1), (.5, 1, -.5, -1)], [(-.4, -1, -.4, 1), (.4, -1, .4, 1), (-.4, .4, .4, -.4)]]
def p_runes(u, kind, s, col, col2):
    """a ring of little rune stones"""
    ob = orbit_bone(u); c = u.c; R_ = max(.9, u.girth * 1.9); hoop(u, (0, .75, 0), R_, .014, c(col or 'extra', 0), ob, rx(.08), 48, 4, glow=True)
    for i in range(7):
        t = tau * i / 7; p = A(math.sin(t) * R_, .75, math.cos(t) * R_); R = ry(t); brick(u, p, A(.085, .11, .022) * s, c('#2a2440', 0, 'stone'), ob, R, 6.)
        for a, b, c_, d in RUNES[i % 5]: k = .07 * s; o = p + R @ A(0, 0, .024); rod(u, o + R @ (A(a, b, 0) * k), o + R @ (A(c_, d, 0) * k), .13 * k, c(col or 'extra', .2), ob, 4, glow=True)
def p_runesmark(u, kind, s, col, col2):
    """runes on the skin (runesmark:glow lights up)"""
    sl = u.c(col or '#7fe8ff', .1 if kind == 'glow' else 0); flank = ((1, .25, .15), (-1, .25, .15), (.95, .35, -.55), (-.95, .35, -.55)); front = ((.55, -.75, 1.5), (-.55, -.75, 1.5), (.0, .92, 1.4))
    for i, d in enumerate(front if u.rec['plan'] == 'block' else flank):
        p, n = body_hit(u, d)
        if p is None: continue
        b = bone_at(u, p); k = .1 * u.k
        for a, b_, c_, d_ in RUNES[i % 5]: P = on_skin(u, p, n, [(a * k, b_ * k), ((a + c_) / 2 * k, (b_ + d_) / 2 * k), (c_ * k, d_ * k)], .008); P = P if (np.linalg.norm(P - p, axis=1) < .4).all() else P[:0]; len(P) and u.m.mesh(tube(P, .014 * u.k, 4, 4), sl, b, glow=kind == 'glow')
def p_soundrings(u, kind, s, col, col2):
    p, n = u.head_hit(0, -20)
    for i in range(3): hoop(u, p + u.head_f * (.14 + .16 * i), (.09 + .085 * i) * s, .013, u.c(col or 'accent', .3), u.head_bone, frame(u.head_f), 20, 4, glow=True)
def p_windrings(u, kind, s, col, col2):
    ob = orbit_bone(u); R_ = max(.8, u.girth * 1.6) * s ** .4
    for i in range(3): t0 = i * 2.1; u.m.mesh(tube([(math.sin(t0 + t) * R_ * (1 + .1 * i), .25 + .42 * i + .12 * t, math.cos(t0 + t) * R_ * (1 + .1 * i)) for t in np.linspace(0, 3.4, 12)], lambda t: .032 * s * math.sin(pi * min(1, max(0, t))) + .003, 6, 24), u.c(col or '#d8f4ff'), ob, glow=True)
def p_windtrail(u, kind, s, col, col2):
    o = vec(u.chest)
    for x, y in ((-.28, .1), (0, -.1), (.3, .02)): u.m.mesh(tube([o + A(x, y, -.35), o + A(x * 1.1, y + .05, -.75), o + A(x * .9, y - .02, -1.1 * s)], [.05, .035, .004], 6, 10), u.c(col or 'accent', .3), 'body', glow=True)
def p_speedlines(u, kind, s, col, col2): p_windtrail(u, kind, s * .9, col, col2)
def p_stormbolts(u, kind, s, col, col2):
    ob = orbit_bone(u); R_ = max(.75, u.girth * 1.65); P = [(-.09, -.42), (.02, -.05), (-.1, -.05), (.0, .42), (.14, .06), (.02, .06), (.12, -.2)]
    for i in range(3 if s < 1.3 else 5): t = (1.4, -1.4, 3.1, .7, -.7)[i]; u.m.mesh(pillow(P, .035, .1), u.c(col or '#ffe14a', 0), ob, A(math.sin(t) * R_, (1.0, 1.25, 1.5, .45, .5)[i], math.cos(t) * R_), ry(t) @ rz(.2 * (-1) ** i), .62 * s ** .6, glow=True)
def p_wispflames(u, kind, s, col, col2):
    ob = orbit_bone(u); cc = col or 'accent'; R_ = max(.75, u.girth * 1.6); n = 3 if s < 1.2 else 5; tri = (cc, cc + '>#ffffff:0.35' if cc[0] != '#' and '>' not in cc else cc, '#ffffff')
    for i in range(n): t = tau * i / n + .9; flame(u, ob, A(math.sin(t) * R_, .55 + .35 * ((i * 2) % 3) / 2, math.cos(t) * R_), UP, .34 * s ** .6, .09 * s ** .6, tri)
def p_constellation(u, kind, s, col, col2):
    for q, n, b in scatter(u, 7, 3, .0, spread=1.0): star(u, q + n * .015, .055 * s, u.c(col or '#ffe680'), b, frame(UP - n * n[1], n), True, 4)
def p_pixels(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, round(7 * s ** .5), 1.3, .25, 1.9)): cubev(u, p, .05 * s ** .5 * (1 + .5 * (i % 3)), u.c(col or 'accent', .15 * (i % 2)), ob, glow=True)
def p_glitchcubes(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, round(8 * s ** .5), 5, -.6, away=.0, spread=1.1)):
        if n[2] <= .6: cubev(u, q + n * .04, .075 * s ** .4 * (1 + .6 * (i % 3)), u.c((col, col2, 'body_c')[i % 3] or 'accent', 0, 'pixel'), b)
    p_pixels(u, None, s, col, None)
def p_scanbars(u, kind, s, col, col2):
    for y in (-.62, .7): wrap(u, u.head_c + UP * u.hr[1] * y, UP, .012, u.c(col or 'accent', .1), u.head_bone, R0=1.4, off=.008)
def p_moon(u, kind, s, col, col2): o = A(0, u.head_c[1] + u.hr[1] * .7, min(u.head_c[2], 0) - .55 - .2 * s); crescent(u, o + A(0, .1, 0), .62 * s, u.c(col or '#ffe9a0'), u.m.bone('orbit2', o, 'body'), np.eye(3), .5)
def p_sunrays(u, kind, s, col, col2):
    o = u.head_c - u.head_f * (u.hr[2] + .25); b = u.m.bone('orbit2', o, 'chest'); r = max(u.hr) * 1.55 * s; hoop(u, o, r, .03, u.c(col or '#ffe08a'), b, rx(pi / 2), 40, 5, glow=True)
    for i in range(14): t = tau * i / 14; dd = A(math.sin(t), math.cos(t), 0); u.m.mesh(spike((.34 if i % 2 else .2) * s, .055 * s, 5, 2), u.c(col or '#ffe08a'), b, o + dd * r * 1.08, frame(dd, FWD), glow=True)
def p_saturnring(u, kind, s, col, col2):
    a, b, r = u.bodyline; o = (vec(a) + vec(b)) / 2
    for k, w, sh in ((2.3, .035, .2), (2.55, .018, .45)): hoop(u, o, r * k, w, u.c(col or 'accent', sh), 'body', rx(.25) @ rz(.3), 44, 5, glow=True)
def p_cloudbase(u, kind, s, col, col2):
    W = max(.42, u.girth * .95); cloud_puff(u, 'ghost', [(A(math.sin(t) * W * 1.15, .1 + .05 * (i % 2), math.cos(t) * W), (.24 + .05 * (i % 3)) * s ** .7) for i, t in enumerate(np.linspace(0, tau, 9)[:-1])], u.c(col or '#ffffff'), 'move', 1100)
def p_cloudhooves(u, kind, s, col, col2):
    for nm, lo, i, sd in u.legsets:
        if lo: q = u.m.bones[lo][0] * A(1, 0, 1); cloud_puff(u, 'ghost', [(q + A(e * .07, .09, .02 * e), .085) for e in (-1, 0, 1)], u.c('#ffffff'), lo, 600)

# ================================================================ growing on it
def p_moss(u, kind, s, col, col2):
    g = u.m.clay('moss', .05, 900); sl = u.c(col or '#6aa83a', 0, 'leaf')
    for q, n, b in scatter(u, 9, 2, .45, spread=.9): g.ball(q, .13 * s * u.k, b, sl, .05)
def p_rocks(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, round(7 * s ** .5), 4, .5, spread=1.05)):
        V, F = grid_sphere(2, 3.); V = V * (1 + np.random.RandomState(i).uniform(-.22, .22, (len(V), 1)))
        u.m.mesh((V, F), u.c(col or 'body_c', -.14 + .08 * (i % 3), 'stone'), b, q - n * .03, frame(n + A(.2 * (i % 2), 0, 0)), A(.13, .15, .12) * s * u.k * (1 + .3 * (i % 3)), flat=True)
def p_barnacles(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, round(7 * s), 8, -.3, spread=.8)): r = .045 * (1 + .5 * (i % 3)) * s ** .4; u.m.mesh(lathe([(r * 1.3, -.02), (r * .8, r * 1.1), (r * .5, r * 1.1), (0, r * .4)], 8), u.c('#e8e0d0', -.05 * (i % 2), 'bone'), b, q, frame(n))
def p_mushrooms(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, round(4 + 2 * (s - 1) * 3), 6, .5, spread=1.3)): mushroom(u, q - n * .02, norm(n + UP * .8), (.19 + .06 * (i % 3)) * s * u.k, b, col or '#e8603a')
def p_berries(u, kind, s, col, col2):
    for q, n, b in scatter(u, 8, 9, .6, spread=.7): ball(u, q + n * .02, .05 * u.k, u.c('#e83a4a', 0, 'gloss'), b, n=2)
def p_thorns(u, kind, s, col, col2):
    for q, n, b in scatter(u, round(14 * s ** .5), 10, .15, spread=.75): u.m.mesh(spike(.13 * s * u.k, .04 * s * u.k, 6, 2, .2), u.c(col or 'accent', 0, 'bone'), b, q - n * .015, frame(n))
def p_rivets(u, kind, s, col, col2):
    for q, n, b in scatter(u, 10, 12, -.2, spread=1.1): ball(u, q, .028, u.c('#e8ecf2', 0, 'metal'), b, n=2)
def p_coral(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, 4, 14, .6, spread=1.5)):
        d = norm(n + UP * .5); k = .3 * s * u.k; sl = u.c(col or 'accent', .1 * (i % 2), 'gloss'); sd = norm(np.cross(d, A(1, .3, .2)))
        for e in (-1, .2, 1): u.m.mesh(tube([q, q + d * k * .5, q + d * k * .8 + sd * e * k * .4], [.04 * s, .032 * s, .022 * s], 6, 6), sl, b)
def p_algae(u, kind, s, col, col2):
    for q, n, b in scatter(u, 7, 15, .3, spread=1.0): u.m.mesh(tube([q, q + n * .04 - UP * .1, q + n * .05 - UP * .24], [.045, .03, .004], 5, 6, flat=.4), u.c(col or '#3f8a4a', 0, 'leaf'), b)
def p_seagrass(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, 7, 16, .5, spread=1.0)): u.m.mesh(tube([q - n * .03, q + UP * .16 + n * .03, q + UP * .34 + n * .08], [.03, .025, .004], 5, 7, flat=.4), u.c(col or '#4a9a5a', .1 * (i % 2), 'leaf'), b)
def p_reeds(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, 4, 17, .9, spread=.9)): d = norm(UP + n * .3); L = .36 + .1 * (i % 2); rod(u, q, q + d * L, .014, u.c('#5a8a3a', 0, 'leaf'), b, 5); ball(u, q + d * L, A(.035, .09, .035), u.c('#7a4a2a', 0, 'fur'), b, frame(d), n=2)
def p_backtree(u, kind, s, col, col2):
    """a small tree growing out of the back"""
    p, d, b, k = back_at(u, len(u.back) // 2 - 1); K_ = s * u.k * (1 + .2 * u.a); t = p + UP * .42 * K_ - FWD * .05
    rod(u, p - UP * .06, t, .07 * K_, u.c('#7a5636', 0, 'wood'), b, 8, .05 * K_)
    cloud_puff(u, 'canopy', [(t + A(x, y, z) * K_, r * K_) for x, y, z, r in ((0, .16, 0, .26), (.2, .06, .05, .19), (-.2, .07, .02, .2), (0, .05, -.2, .19), (.03, .04, .19, .18))], u.c(col or 'accent', 0, 'leaf'), b, 800)
def p_canopy(u, kind, s, col, col2):
    """the leafy crown of a tree Uni"""
    T = u.topy; W = .5 * s * u.k; sl = u.c(col or 'accent', 0, 'leaf'); u.m.bone('head', (0, 1, 0))
    g = cloud_puff(u, 'canopy', [(A(math.sin(t) * W * .75, T + .1 + .06 * (i % 2), math.cos(t) * W * .75 - .04), W * (.5 + .06 * (i % 2))) for i, t in enumerate(np.linspace(.3, tau + .3, 8)[:-1])] + [(A(0, T + .32 * s, -.02), W * .72), (A(.12, T + .58 * s, 0), W * .42)], sl, 'head', 1500)
    g.paint(lambda P: .02 * np.sin(P[:, 0] * 22) * np.sin(P[:, 2] * 22) + (P[:, 1] - T - .12), u.c(col or 'accent', -.18, 'leaf')); u.canopy = (A(0, T + .25, 0), W * 1.15)
def p_lanternsfruit(u, kind, s, col, col2):
    o, W = u.canopy
    for t in np.linspace(.5, tau + .5, 6)[:-1]: ball(u, o + A(math.sin(t) * W * .9, -.18, math.cos(t) * W * .9), .065, u.c('#ffd86a'), 'head', n=2, glow=True)
def p_nestowl(u, kind, s, col, col2):
    o, W = u.canopy; p = o + A(W * .72, .02, W * .62); c = u.c; b = 'head'; hoop(u, p - A(0, .06, 0), .1, .04, c('#a87a4a', 0, 'wood'), b); ball(u, p + A(0, .06, 0), A(.085, .1, .08), c('#c8a07a', 0, 'feather'), b)
    for e in (1, -1): ball(u, p + A(e * .035, .09, .075), .026, c('#ffffff'), b, n=2); ball(u, p + A(e * .035, .09, .098), .013, c(INK), b, n=1)
    u.m.mesh(spike(.04, .015, 5, 2), c('#ffb02a'), b, p + A(0, .07, .078), rx(pi / 2))
def p_leaves(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, 9, 18, .1, spread=1.0)): leaf(u, b, q, norm(n + A(0, -.3, 0)), .2 * u.k, .07 * u.k, u.c(col or 'accent', .12 * (i % 3), 'leaf'), n)
def p_vines(u, kind, s, col, col2):
    sl = u.c(col or '#5a8a3a', 0, 'leaf'); W = u.girth
    for i in range(6 if kind == 'more' else 3): t = i * 2.2 + .7; q = A(math.sin(t) * W * 1.05, .06, math.cos(t) * W * 1.05); u.m.mesh(tube([(0, .12, 0), q, q * 1.35 + A(.08, .02, 0), q * 1.5 + A(.0, .12, .06), q * 1.4 + A(-.04, .15, .02)], [.04, .032, .02, .005], 6, 12), sl, 'body'); leaf(u, 'body', q * 1.2, norm(q * A(1, 0, 1) + UP * .5), .24, .11, sl)
def p_backvines(u, kind, s, col, col2):
    for i, (p, d, b, k) in enumerate(u.back): leaf(u, b, p, norm(d + A(.7 * (-1) ** i, .2, 0)), .3 * u.k, .1 * u.k, u.c('#6cc04a', .1 * (i % 2), 'leaf'), d)
def p_leafskirt(u, kind, s, col, col2):
    at, ax = getattr(u, 'waist', u.neck); W = u.girth * .85
    for r_, n in ((1.0, 10), (.86, 8)):
        for i, t in enumerate(np.linspace(0, tau, n + 1)[:-1]): leaf(u, 'body', vec(at) + A(math.sin(t) * W * r_ * .8, .0, math.cos(t) * W * r_ * .75), norm(A(math.sin(t) * .62, -1, math.cos(t) * .62)), .34 * s * u.k * (1.1 if r_ < 1 else .85) * (1 + .4 * u.a), .105 * s * u.k, u.c(col or 'accent', .14 * (i % 2) - (.12 if r_ < 1 else 0), 'leaf'), A(math.sin(t), .3, math.cos(t)))
def p_leafcrown(u, kind, s, col, col2):
    p, n = u.head_hit(0, 90); b = u.m.bone('top', p, u.head_bone); K_ = s * u.k
    for i in range(9): t = tau * i / 9; r = .45 if i % 2 else .85; leaf(u, b, p - UP * .04, norm(A(math.sin(t) * r, 1, math.cos(t) * r)), (.62 if i % 2 else .46) * K_, .13 * K_, u.c(col or 'accent', .14 * (i % 3), 'leaf'), A(math.sin(t), 0, math.cos(t)), curl=.35)
def p_roothairs(u, kind, s, col, col2):
    for i in range(8):
        t = tau * i / 8 + .2; q, n = body_hit(u, A(math.sin(t), -.55, math.cos(t)))
        if q is not None: u.m.mesh(tube([q, q + n * .1 - UP * .03, q + n * .16 - UP * .12], [.03, .018, .003], 5, 6), u.c('body_c', -.15, 'wood'), 'body')
def p_potbase(u, kind, s, col, col2):
    c = u.c; r = max(.3, min(.5, u.girth * 1.05)); u.m.mesh(lathe([(0, .02), (r * .72, .02), (r * .95, .3), (r * 1.08, .3), (r * 1.08, .4), (r * .92, .4), (r * .9, .34), (0, .34)], 22), lambda V: np.where((V[:, 1] > .33) & (np.hypot(V[:, 0], V[:, 2]) < r * .93), c('#5a3a24'), c(col or '#b8603a', 0, 'stone')), 'body')
def p_rootfeet(u, kind, s, col, col2):
    for t in np.linspace(.4, tau + .4, 6)[:-1]: u.m.mesh(tube([(0, .1, 0), (math.sin(t) * .2, .1, math.cos(t) * .2), (math.sin(t) * .42, .02, math.cos(t) * .42)], [.09, .06, .012], 7, 8), u.c(col or 'body_c', -.1, 'leaf'), 'body')
def p_leafarms(u, kind, s, col, col2):
    y = u.topy * .42
    for sg, S in SIDES: b = u.m.bone('arm.' + S, (sg * .1, y, 0), 'chest'); leaf(u, b, A(sg * .06, y, .02), norm(A(sg, .35, .25)), .58 * s, .15 * s, u.c(col or 'body_c', 0, 'leaf'), A(0, .6, 1), curl=.3); leaf(u, b, A(sg * .05, y - .14, .02), norm(A(sg, -.05, .4)), .4 * s, .11 * s, u.c(col or 'body_c', -.12, 'leaf'), A(0, .8, 1), curl=.3)
def p_flowerface(u, kind, s, col, col2):
    """a flower whose middle is the face"""
    c = u.c; o = A(0, u.topy + .06, .06); b = 'head'; r = .34 * s
    for la, L in ((0, .42), (1, .32)):
        for i in range(10): t = tau * (i + .5 * la) / 10; d = A(math.sin(t), math.cos(t), -.12 + .16 * la); u.m.mesh(pillow([(0, 0), (.09 * s, L * .3 * s), (.07 * s, L * .62 * s), (.03 * s * (-1) ** i, L * 1.2 * s), (-.07 * s, L * .55 * s), (-.09 * s, L * .25 * s)], .025, .06), c('#ffd84a' if la else col or 'accent', 0, 'leaf'), b, o + d * r * .8, frame(d, FWD))
    R_ = A(r, r, r * .62); u.m.mesh(grid_sphere(6), c('#fff0c0', 0, 'skin'), b, o, None, R_)
    g = u.m.clay('faceball', .06, 300); g.ball(o, R_, b, c('#fff0c0'), 0); u.set_head(o, R_); u.muz['w'] = 16
    K.eyes(u, 'cute', w=.075 * s, h=.09 * s, yaw=30, pitch=6, iris='#c8501a'); K.mouth(u, 'cat'); K.cheeks(u, col='#ffa07a'); u.m.clays.remove(g)
def p_pinetail(u, kind, s, col, col2):
    p, d = vec(u.tail_base), norm(vec(u.tail_dir) + UP * .9); b = u.m.bone('tail1', p, u.tail_parent); K_ = s * u.k * (1 + .4 * u.a)
    for i in range(4): r = (.27 - .05 * i) * K_; u.m.mesh(lathe([(r * .25, 0), (r * .95, -.02), (r, .02), (r * .4, .2 * K_), (0, .26 * K_)], 11), u.c(col or 'accent', .08 * i, 'leaf'), b, p + d * (.05 + .16 * i) * K_, frame(d))
def p_cones(u, kind, s, col, col2):
    for e in (1, -1): ball(u, u.neck[0] + A(e * .16, -.1, u.neck_r), A(.045, .065, .045), u.c('#8a5a36', 0, 'scales'), u.neck_bone, n=2)
def p_pearls(u, kind, s, col, col2):
    for q in wrap(u, u.neck[0], u.neck[1], .008, u.c('#e8e0f0'), u.neck_bone, off=.02): ball(u, q, .042 * u.k, u.c('#fff8f4', 0, 'gloss'), u.neck_bone, n=2)
def p_wavecrest(u, kind, s, col, col2):
    c = u.c; R_ = max(.55, u.girth * 1.25); K_ = .45 * s ** .7
    for i in range(5): t = tau * i / 5 + .4; d = A(math.sin(t), 0, math.cos(t)); sd = np.cross(UP, d); u.m.mesh(tube([d * R_ + A(0, .02, 0), d * R_ * 1.1 + A(0, K_ * .5, 0), d * R_ + A(0, K_ * .95, 0) + sd * .08, d * R_ * .78 + A(0, K_ * .85, 0) + sd * .1], lambda t: .13 * s ** .5 * (1 - t) ** .7 + .004, 8, 11), lambda V: np.where(V[:, 1] > K_ * .72, c('#ffffff', 0, 'gloss'), c(col or '#7fd0ff', 0, 'gloss')), 'root')
def p_waves(u, kind, s, col, col2):
    R_ = max(.55, u.girth * 1.05)
    for j in range(3): u.m.mesh(tube([(math.sin(t) * R_ * (1 + .1 * j), .05 + .05 * math.sin(t * 6 + j), math.cos(t) * R_ * (1 + .1 * j)) for t in np.linspace(0, tau, 25)[:-1]], .055 - .015 * j, 7, 48, closed=True), u.c(('#ffffff', col or '#7fc8e8')[j % 2], 0, 'gloss'), 'root')
def p_lures(u, kind, s, col, col2):
    p, n = u.head_hit(0, 60); q = p + (u.head_up * .3 + u.head_f * .42) * u.k; u.m.mesh(tube([p, p + (u.head_up * .4 + u.head_f * .12) * u.k, q], [.022, .012], 5, 9), u.c('body_c', -.2), u.head_bone); ball(u, q, .06 * u.k, u.c(col or 'accent', .3), u.head_bone, glow=True)
def p_suckers(u, kind, s, col, col2):
    for p, d, b, r in getattr(u, 'cups', []): u.m.mesh(lathe([(r * 1.1, 0), (r * 1.0, r * .5), (r * .5, r * .5), (0, r * .15)], 8), u.c(col or '#f8c8d8', 0, 'gloss'), b, p + d * r * 1.6, frame(d))
def p_quills(u, kind, s, col, col2):
    c = u.c; a, b, r = u.bodyline; K_ = s * u.k * (1 + .3 * u.a); L = .34 * K_
    for i in range(26 + round(10 * u.a)):
        o = lerp(vec(b), vec(a), (i * .618) % 1); an = ((i * .381) % 1 - .5) * 2.1; d0 = A(math.sin(an), math.cos(an), 0); q, n = u.m.hit(o + d0 * .9, -d0, ['body'])
        if q is None or np.linalg.norm((q - u.head_c) / u.hr) < 1.2: continue
        d = norm(d0 + A(0, .15, -1.0)); u.m.mesh(tube([(0, 0, 0), (0, L * .6, 0), (0, L, -.03)], [.022 * K_, .02 * K_, .002], 5, 6), lambda V: np.where(V[:, 1] > L * .62, c(col2 or 'accent', 0, 'bone'), c(col or '#f4ead0', 0, 'bone')), bone_at(u, q), q - d * .03, frame(d))
def p_urchin(u, kind, s, col, col2):
    o = vec(u.chest); n = 34
    for i in range(n):
        y = 1 - 2 * (i + .5) / n; t = i * 2.39996; d = A(math.sin(t) * math.sqrt(1 - y * y), y, math.cos(t) * math.sqrt(1 - y * y))
        if d[2] > .45 and abs(d[0]) < .72 and -.72 < d[1] < .62 or d[1] < -.5: continue   # none on the face or under the feet
        q, nn = u.m.hit(o + d * 1.6, -d, ['body'])
        if q is not None: u.m.mesh(spike(.27 * s * (1 + .3 * u.a), .085 * s ** .5, 7, 3), u.c(col or 'accent', 0, 'bone'), 'chest', q - d * .03, frame(d))
def p_shag(u, kind, s, col, col2):
    """long hair hanging down the sides"""
    a, b, r = u.bodyline; g = u.m.clay('shag', .05, 1500); K_ = s * u.k
    for sg in (1, -1):
        for i in range(8): t = i / 7; q = lerp(vec(b) + A(0, 0, r * .5), vec(a) - A(0, 0, r * .7), t) + A(sg * r * .72, r * .45, 0); g.limb([q, q + A(sg * .13, -.2, 0) * K_, q + A(sg * .13, -.42 - .06 * (i % 2), .02) * K_], [.12 * K_, .13 * K_, .012], 'chest' if t < .5 else 'body', u.c(col or 'accent', -.1 * (i % 2), 'fur'), .025, 5)
def p_wool(u, kind, s, col, col2):
    a, b, r = u.bodyline; g = u.m.clay('wool', .05, 1900); o = (vec(a) + vec(b)) / 2 + A(0, r * .15, -.02); R_ = A(r * 1.25, r * 1.12, np.linalg.norm(vec(b) - vec(a)) / 2 + r * 1.05) * s; sl = u.c(col or 'body_c', 0, 'fur'); g.ball(o, R_ * .92, 'body', sl, 0)
    for i in range(34):
        y = 1 - 2 * (i + .5) / 34; t = i * 2.39996; d = A(math.sin(t) * math.sqrt(1 - y * y), y, math.cos(t) * math.sqrt(1 - y * y)); q = o + d * R_ * .92
        if q[1] > r * .3: g.ball(q, .15 * s * u.k, 'chest' if d[2] > .2 else 'body', sl, .025)
    for d in ((0, 1, .1), (.5, .85, .1), (-.5, .85, .1), (.25, 1, -.35), (-.25, 1, -.35)): g.ball(u.head_c + norm(d) * u.hr * .98, .135 * u.k * s ** .5, u.head_bone, sl, .025)
def p_fuzz(u, kind, s, col, col2):
    g = u.m.clay('fuzz', .055, 2000); o = vec(u.chest); sl = u.c(col or 'body_c', .08, 'fur')
    for i in range(46):
        y = 1 - 2 * (i + .5) / 46; t = i * 2.39996; d = A(math.sin(t) * math.sqrt(1 - y * y), y, math.cos(t) * math.sqrt(1 - y * y))
        if d[2] > .5 and abs(d[0]) < .7 and -.5 < d[1] < .75: continue
        q, n = u.m.hit(o + d * 1.7, -d, ['body'])
        if q is not None: g.cone(q - d * .06, q + norm(d + A(0, -.5, 0)) * .2 * s, .13, .015, 'chest', sl, .025)
def p_horsemane(u, kind, s, col, col2):
    g = u.m.clay('mane', .045, 1100); K_ = s * u.k; c1, c2 = u.c(col or 'accent', 0, 'fur'), u.c(col2 or col or 'accent', 0 if col2 else .2, 'fur'); n = 6 + round(2 * u.a); top = H(u, 0, .92, -.15); bot = vec(u.neck[0]) - u.head_f * u.neck_r * .7
    for i in range(n): t = i / (n - 1); q = lerp(top, bot, t) + A(0, 0, -.05 * math.sin(pi * t)); g.limb([q, q + A(.13, -.02, -.1) * K_, q + A(.2, -.24 - .05 * (i % 2), -.12) * K_], [.09 * K_, .1 * K_, .012], u.head_bone if t < .5 else u.neck_bone, (c1, c2)[i % 2], .02, 5)
    g.limb([top, H(u, .12, .95, .6), H(u, .3, .5, 1.02)], [.1 * K_, .09 * K_, .012], u.head_bone, c1, .03, 6); g.limb([top, H(u, -.1, .98, .5), H(u, -.2, .62, 1.0)], [.09 * K_, .07 * K_, .012], u.head_bone, c2, .03, 6)
def p_kelpmane(u, kind, s, col, col2):
    p_horsemane(u, kind, s, col, None); at = vec(u.neck[0])
    for e in (1, -1): u.m.mesh(tube([at + A(e * .1, .1, -.1), at + A(e * .3, -.1, -.14), at + A(e * .3, -.4, -.1)], [.05, .04, .004], 6, 8, flat=.35), u.c(col or '#2f7a4a', .1, 'leaf'), u.neck_bone)
def p_firemane(u, kind, s, col, col2):
    top = H(u, 0, .85, -.3); bot = vec(u.neck[0]) - FWD * u.neck_r
    for t in (0, .33, .66, 1): flame(u, u.head_bone if t < .5 else u.neck_bone, lerp(top, bot, t), norm(A(0, 1, -.7)), .42 * s * u.k * (1 - .3 * abs(t - .4)), .13 * s * u.k)
def p_sunmane(u, kind, s, col, col2):
    K.mane(u, '#ff8a1a', 1.0, 14, 1); r = u.hr
    for i in range(14): t = tau * i / 14; dd = A(math.sin(t), math.cos(t), 0); flame(u, u.head_bone, u.head_c + u.head_R @ (dd * r * 1.05 - A(0, 0, r[2] * .45)), norm(u.head_R @ (dd - A(0, 0, .3))), .5 * u.k, .13 * u.k)
def p_axogills(u, kind, s, col, col2):
    for sg, S in SIDES:
        for i, (y, p0) in enumerate(((78, 38), (90, 12), (96, -14))):
            p, n = u.head_hit(sg * y, p0); d = norm(n + UP * (.45 - .35 * i)); L = .3 * s * u.k; u.m.mesh(tube([p, p + d * L * .6, p + d * L - A(0, 0, .06)], [.035, .025, .012], 6, 7), u.c(col or 'accent', 0), u.head_bone)
            for t in (.35, .6, .85):
                for e in (1, -1): u.m.mesh(tube([p + d * L * t, p + d * L * t + norm(np.cross(d, FWD)) * e * .07 * s], [.016, .003], 4, 3), u.c(col or 'accent', .2), u.head_bone)
def p_shell(u, kind, s, col, col2):
    """a turtle shell on the back: plain, spiked, smooth, star"""
    a, b, r = u.bodyline; c = u.c; o = (vec(a) + vec(b)) / 2 + A(0, r * .18, -.02); R_ = A(r * 1.32, r * 1.28, (np.linalg.norm(vec(b) - vec(a)) / 2 + r) * 1.05) * s ** .5
    V, F = grid_sphere(8); V[:, 1] = np.where(V[:, 1] < -.05, -.05 + (V[:, 1] + .05) * .12, V[:, 1]); th = np.arctan2(V[:, 0], V[:, 2]); el = V[:, 1]
    if kind in ('smooth', 'star'): edge = np.abs(np.hypot(V[:, 0], V[:, 2]) - .55) - .07
    else: edge = np.minimum(np.abs(((th / tau * 6 + .5 * (el > .62)) % 1) - .5) * 1.1 * np.sqrt(np.maximum(.02, 1 - el * el)), np.minimum(np.abs(el - .72), np.abs(el - .2))) - .035
    u.m.mesh((V, F), c(col or 'accent', 0, 'gloss'), 'body', o, None, R_, slot2=c(col or 'accent', .45 if kind in ('smooth', 'star') else -.32, 'gloss'), edge=edge * .8)
    u.m.mesh(tube([(math.sin(t), -.05, math.cos(t)) for t in np.linspace(0, tau, 21)[:-1]], .085, 7, 40, closed=True), c('#f4e8c8', 0, 'bone'), 'body', o, None, R_ * A(1.02, 1, 1.02))
    u.back = [(o + A(0, math.cos(t) * R_[1], -math.sin(t) * R_[2]), norm(A(0, math.cos(t), -math.sin(t))), 'body', 1.) for t in np.linspace(-.7, 1.1, 5)]
    if kind == 'spiked':
        for d in [A(0, 1, 0)] + [norm(A(math.sin(t) * .8, .6, math.cos(t) * .8)) for t in np.linspace(0, tau, 7)[:-1]]: u.m.mesh(spike(.2 * s, .085 * s, 8, 2), c('#f4e8c8', 0, 'bone'), 'body', o + d * R_ * .97, frame(d / R_))
    if kind == 'star':
        star(u, o + A(0, R_[1], 0), .22 * s, c('#ffe14a', 0, 'gloss'), 'body', rx(-pi / 2))
        for t in (1.5, -1.5, 2.6, -2.6): d = norm(A(math.sin(t), .55, math.cos(t))); star(u, o + d * R_, .13 * s, c('#ffe14a', 0, 'gloss'), 'body', frame(UP - d * d[1], d))
def p_shellback(u, kind, s, col, col2):
    """a shell worn on the back of a Uni that stands up"""
    c = u.c; W = u.girth * 1.12 * s; o = lerp(u.hip, u.sh, .55) - A(0, 0, u.girth * .62); V, F = grid_sphere(7); V[:, 2] = np.where(V[:, 2] > 0, V[:, 2] * .12, V[:, 2]); u.m.mesh((V, F), c(col or 'accent', 0, 'gloss'), 'chest', o, None, (W, W * 1.12, W * .8))
    u.m.mesh(tube([(math.sin(t) * W, math.cos(t) * W * 1.12, .02) for t in np.linspace(0, tau, 21)[:-1]], .055, 7, 36, closed=True), c('#f4e8c8', 0, 'bone'), 'chest', o)
    if kind != 'plain':
        for d in ((0, .15, -1), (0, .75, -.75), (.62, .35, -.8), (-.62, .35, -.8), (.5, -.4, -.85), (-.5, -.4, -.85)): d = norm(d); u.m.mesh(spike(.24 * s, .09, 8, 3, 0, .8), c(col2 or '#ffe9b0', 0, 'bone'), 'chest', o + d * A(W, W * 1.12, W * .8) * .95, frame(d))
def p_lavashell(u, kind, s, col, col2):
    c = u.c; a, b, r = u.bodyline; o = (vec(a) + vec(b)) / 2 + A(0, r * .3, -.02); R_ = A(r * 1.2, r * 1.15, np.linalg.norm(vec(b) - vec(a)) / 2 + r * .9) * s ** .5
    for i in range(22):
        y = 1 - (i + .5) / 22; t = i * 2.39996; d = A(math.sin(t) * math.sqrt(1 - y * y), y, math.cos(t) * math.sqrt(1 - y * y)); V, F = grid_sphere(2, 3.5); V = V * (1 + np.random.RandomState(i).uniform(-.15, .15, (len(V), 1)))
        u.m.mesh((V, F), c(col or 'body_c', -.05 * (i % 3), 'stone'), 'body' if d[2] < .1 else 'chest', o + d * R_ * .85, frame(d) @ ry(i), A(.17, .11, .17) * u.k * s ** .5, flat=True)
    ball(u, o, R_ * .86, c(col2 or 'accent', .1), 'body', n=6, glow=True)
def p_volcano(u, kind, s, col, col2):
    p, d, b, k = back_at(u, len(u.back) // 2); c = u.c; K_ = u.k * s * (1.15 if u.rec['plan'] == 'quad' else .85); d = norm(d + UP * .6); R = frame(d)
    u.m.mesh(lathe([(.42, -.12), (.3, .12), (.2, .3), (.16, .36), (.12, .32), (0, .26)], 11), lambda V: np.where(np.hypot(V[:, 0], V[:, 2]) < .13, c(col2 or 'accent', .2), c(col or 'body_c', -.08, 'stone')), b, p, R, K_, flat=True); flame(u, b, p + d * .28 * K_, d, .5 * K_, .13 * K_)
    for t in (.5, 2.4, 4.4): u.m.mesh(tube([(math.sin(t) * .15, .34, math.cos(t) * .15), (math.sin(t) * .24, .2, math.cos(t) * .24), (math.sin(t) * .33, .04, math.cos(t) * .33)], [.035, .03, .012], 5, 6), c(col2 or 'accent', .15), b, p, R, K_, glow=True)
def p_smoke(u, kind, s, col, col2):
    for e in (1, -1):
        q, n = u.muz_hit(e * 24, 24)
        if q is not None:
            for i in range(3): ball(u, q + (n * .06 + UP * .07) * (i + 1) * s ** .5 + A(e * .02 * i, 0, 0), .035 * (1 + .45 * i) * s ** .5, u.c('#c8c4d0', .1 * i), u.head_bone, n=2)
def p_chimneys(u, kind, s, col, col2):
    p, d, b, k = back_at(u, 3)
    for e in (1, -1):
        u.m.mesh(lathe([(.07, -.05), (.055, .22), (.075, .22), (.075, .27), (.05, .27), (.045, .2), (0, .2)], 10), u.c(col or '#4a4a52', 0, 'stone'), b, p + A(e * .14, 0, 0), frame(norm(d + A(e * .3, .4, 0))), s * u.k)
        for j in range(3): ball(u, p + A(e * .17, .33 + .1 * j, -.06 * j) * s, .05 * (1 + .4 * j), u.c('#c8c4d0', .1 * j), b, n=2)
def p_mud(u, kind, s, col, col2):
    g = u.m.clay('mud', .05, 400)
    for q, n, b in scatter(u, 5, 21, -.1, spread=1.5): g.ball(q, A(.1, .08, .1), b, u.c(col or '#4a3018', 0, 'gloss'), .06)
def p_mouthtusks(u, kind, s, col, col2):
    for e in (1, -1):
        q, n = u.muz_hit(e * 34, -12)
        if q is not None: u.m.mesh(tube([q, q + n * .08 + A(e * .04, .02, 0), q + n * .1 + A(e * .07, .17, 0)], lambda t: .045 * (1 - t) + .003, 7, 8), u.c('#fff6e0', 0, 'bone'), u.jaw_bone)
def p_inkdrips(u, kind, s, col, col2):
    for t, L in ((.9, .4), (1.9, .7), (2.8, .5), (3.7, .75), (4.6, .55), (5.5, .3)): u.m.mesh(tube([H(u, math.sin(t) * .55, .85, math.cos(t) * .55), H(u, math.sin(t) * .97, .35, math.cos(t) * .97), H(u, math.sin(t) * 1.02, .3 - L, math.cos(t) * 1.02)], [.07, .05, .06], 6, 7), u.c(col or '#15152a', 0, 'gloss'), u.head_bone)
def p_inkpuddle(u, kind, s, col, col2):
    g = u.m.clay('ghost', .06, 400)
    for t in np.linspace(0, tau, 7)[:-1]: g.ball(A(math.sin(t) * .42, .02, math.cos(t) * .4), A(.26, .04, .26), 'root', u.c(col or '#15152a', 0, 'gloss'), .1)
def p_bigjaw(u, kind, s, col, col2):
    """a huge toothy mouth"""
    c = u.c; blob = u.rec['plan'] == 'blob'; C = u.chest if blob else u.head_c - u.head_up * u.hr[1] * .2; r = (.6 if blob else u.hr[0]) * s; W = r * .82; b = u.head_bone; q, n = u.m.hit(C + A(0, -r * .28, 2), A(0, 0, -1))
    decal(u, q, n, ellipse_r(W, r * .44, 2.6), c('#2a0a18', 0, 'gloss'), b, off=.012, rings=4, segs=30); decal(u, q, n, ellipse_r(W * .5, r * .16), c('#e84a6a', 0, 'gloss'), b, c=(0, -r * .22), off=.02, rings=2, segs=18)
    for row, sg in ((r * .4, -1), (-r * .4, 1)):
        for i in range(6):
            x = lerp(-.78, .78, i / 5) * W; y = row * math.sqrt(max(.1, 1 - (x / W) ** 2 * .82)); p_, nn = u.m.hit(C + A(x, -r * .28 + y, 2), A(0, 0, -1))
            if p_ is not None: u.m.mesh(spike(.2 * r / .6, .062 * r / .6, 7, 3), c(col or '#ffffff', 0, 'gloss'), b, p_ + nn * .012, frame(norm(UP * sg + nn * .22), nn))
def p_elytra(u, kind, s, col, col2):
    """the two hard wing cases of a beetle"""
    ac, al, aw, d = u.abdc; c = u.c
    for sg, S in SIDES:
        V, F = grid_sphere(6); V[:, 0] = np.maximum(V[:, 0], 0); p = lerp(ac, u.chest, .45) + A(sg * .015, .03, -.05); b, bb = wing_bones(u, S, p, p + A(sg * .2, 0, -.2)); e = np.abs(np.hypot((V[:, 0] - .5), V[:, 1] - .1) - .26) - .07
        u.m.mesh((V, F), c(col or 'body_c', 0, 'metal'), b, p, ry(sg * .22) @ frame(-d, -FWD + A(0, .2, 0)) @ np.diag([sg * 1., 1, 1]), A(aw * 1.7, al * 1.5 + .12, aw * 1.25) * s ** .5, slot2=c(col2 or 'accent', 0, 'metal'), edge=e)
def p_lavabubbles(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, 8, 25, .1, spread=1.1)): ball(u, q, .05 * (1 + .6 * (i % 3)) * s ** .5, u.c(col or '#ffd84a'), b, n=2, glow=True)
def p_bubblerim(u, kind, s, col, col2): u.m.mesh(tube([u.chest + rz(.5) @ A(math.cos(t) * .56, math.sin(t) * .56, .12) + A(0, 0, .16) for t in np.linspace(.5, 1.35, 6)], [.012, .035, .012], 5, 9), u.c('#ffffff'), 'chest', glow=True)
def p_bubblecrown(u, kind, s, col, col2):
    p, n = u.head_hit(0, 90); b = u.m.bone('top', p, 'head')
    for i, t in enumerate(np.linspace(0, tau, 8)[:-1]): ball(u, u.chest + norm(A(math.sin(t) * .55, 1, math.cos(t) * .55)) * .66, (.09 + .03 * (i % 2)) * s ** .5, u.c('#e0f8ff', 0, 'gloss'), b)
def p_jellycap(u, kind, s, col, col2):
    C = u.head_c + A(0, u.hr[1] * .56, 0); c = u.c; r = u.hr[0] * 1.24 * s ** .6; V, F = lathe([(0, r * .8), (r * .5, r * .7), (r * .88, r * .36), (r, 0), (r * .97, -.08), (r * .85, -.05), (r * .6, .02), (0, .05)], 30); a_ = np.arctan2(V[:, 0], V[:, 2]); rr = np.hypot(V[:, 0], V[:, 2]); low = V[:, 1] < .02; V[low, 1] += .05 * np.cos(a_[low] * 10)
    e = np.abs(((a_ / tau * 6) % 1) - .5) * .4 - .06; u.m.mesh((V, F), c(col or 'body_c', .12, 'gloss'), u.head_bone, C, None, 1., slot2=c(col2 or 'accent', .1, 'gloss'), edge=np.where((rr > r * .3) & (V[:, 1] > .1 * r), e, .12))
def p_frilltent(u, kind, s, col, col2):
    for i, t in enumerate(np.linspace(.2, tau + .2, 7)[:-1]): u.m.mesh(tube([A(math.sin(t) * .25, .42, math.cos(t) * .25), A(math.sin(t) * .35, .25, math.cos(t) * .35), A(math.sin(t + .3) * .3, .1, math.cos(t + .3) * .3), A(math.sin(t) * .42, .02, math.cos(t) * .42)], [.07, .06, .045, .005], 6, 10, flat=.35), u.c(col or '#ff9ae0', .1 * (i % 2), 'gloss'), 'chest')
def p_cloudpuffs(u, kind, s, col, col2):
    o = vec(u.chest)
    for x, y, z, r in ((-.5, -.12, 0, .3), (.52, -.1, 0, .32), (-.3, .24, -.05, .34), (.26, .32, -.08, .36), (0, -.2, -.3, .34), (.72, -.2, -.05, .2), (-.72, -.22, -.05, .19), (0, .1, -.42, .3)): u.body.ball(o + A(x, y, z) * s ** .6, r * s ** .6, 'chest', u.skin, .045)
def p_shards(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for i, p in enumerate(floaters(u, 6, 1.25, .4, 1.7)): u.m.mesh(lathe([(0, -.12), (.05, 0), (0, .16)], 5), u.c(col or 'accent', .15, 'gloss'), ob, p, rz(.4 * (-1) ** i), flat=True)
def p_tailflame(u, *a):
    s = [sh for sh in u.body.shapes if sh.bone == 'tail3'][-1]; flame(u, 'tail3', (s.lo + s.hi) / 2, norm(A(0, 1, -.4)), .5 * u.k * (1 + .5 * u.a), .13 * u.k * (1 + .4 * u.a))
