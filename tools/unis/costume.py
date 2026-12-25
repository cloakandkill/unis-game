"""
UNIS — clothes, straps, chains, face paint and scenery (thrones, rainbows).
p_<name>(u, kind, size, colour, second colour).
"""
from props import *


def seam(u, P, bone, col):
    sl = u.c(col, 0, 'cloth'); u.m.mesh(tube(P, .009, 4, len(P) * 2), sl, bone)
    for i in range(1, len(P) - 1):
        t = norm(P[i + 1] - P[i - 1]); n = grad(lambda Q: u.m.field(Q), P[i:i + 1])[0]; x = norm(np.cross(t, n)); u.m.mesh(tube([P[i] - x * .034, P[i] + n * .012, P[i] + x * .034], .009, 4, 3), sl, bone)
def p_stitches(u, kind, s, col, col2):
    p, n = u.head_hit(38, 34); seam(u, on_skin(u, p, n, [(x, .02 * math.sin(x * 20)) for x in np.linspace(-.13, .13, 6)], .006), u.head_bone, col or 'accent')
    if kind == 'more' or u.stage: p, n = u.head_hit(-48, -8); seam(u, on_skin(u, p, n, [(.01 * math.sin(x * 20), x) for x in np.linspace(-.1, .1, 5)], .006), u.head_bone, col or 'accent')
def p_bolts(u, kind, s, col, col2):
    for sg, S in SIDES: p, n = u.head_hit(sg * 90, -34); u.m.mesh(lathe([(0, -.06), (.05, -.05), (.05, .09), (.09, .09), (.09, .15), (0, .16)], 8), u.c(col or 'extra', 0, 'metal', '#9aa4ad'), u.head_bone, p, frame(A(sg, 0, 0), UP), u.hr[0] / .44 * s)
def p_coils(u, kind, s, col, col2):
    """copper coils on the shoulders with a spark on top"""
    for S, (p, b) in u.shoulders.items():
        sg = 1 if S == 'L' else -1; o = p + A(sg * .02, u.sh_r * .7, 0); k = s ** .5
        for i in range(3): hoop(u, o + UP * .06 * i * k, .07 * k * u.k, .022 * u.k, u.c('#c87a3a', 0, 'metal'), b, None, 14, 5)
        ball(u, o + UP * .26 * k, .07 * k, u.c(col or '#ffe14a'), b, glow=True)
def chainline(u, P, bone, k=.045, col='#8a94a4'):
    C = curve(P, max(4, int(sum(np.linalg.norm(vec(a) - vec(b)) for a, b in zip(P, P[1:])) / (k * 1.55))))
    for i, q in enumerate(C): u.m.mesh(tube([(math.cos(t) * k * .62, math.sin(t) * k, 0) for t in np.linspace(0, tau, 7)[:-1]], k * .24, 4, 10, closed=True), u.c(col, 0, 'metal'), bone, q, frame(norm(C[min(len(C) - 1, i + 1)] - C[max(0, i - 1)]), A(1, 0, .2) if i % 2 else A(0, .2, 1)))
def p_chains(u, kind, s, col, col2):
    at = vec(u.neck[0]); W = u.girth; q0 = at + A(W * .95, -.1, .05); q1 = at + A(-W * .55, -W * 1.5, W * .95); P = [u.m.hit(lerp(q0, q1, t) + A(0, 0, .8), A(0, 0, -1))[0] for t in np.linspace(0, 1, 5)]; P = [p + A(0, 0, .035) for p in P if p is not None]
    if len(P) > 2: chainline(u, P, 'chest')
    for S in 'LR':
        if hasattr(u, 'hand' + S): h, d, b, r = getattr(u, 'hand' + S); q = h - d * r * 1.7; hoop(u, q, r * .95, .03, u.c('#8a94a4', 0, 'metal'), b, frame(d)); chainline(u, [q + A(0, -r, 0), q + A(0, -r - .22, .02)], b)
def p_chainlink(u, kind, s, col, col2): at = vec(u.neck[0]) + A(0, -.05, u.neck_r + .02); chainline(u, [at + A(-.16, .06, 0), at + A(0, -.08, .04), at + A(.16, .06, 0)], u.neck_bone, .04, col or '#8a94a4')
def p_brokenchain(u, kind, s, col, col2): K.collar(u, 'band', '#e8c35a', 'gold'); at = vec(u.neck[0]) + A(0, -.05, u.neck_r + .03); chainline(u, [at, at + A(.03, -.2, .05), at + A(.1, -.38, .02)], u.neck_bone, .055, '#e8c35a')
def p_chaintail(u, kind, s, col, col2): p = vec(u.tail_base); b = u.m.bone('tail1', p, u.tail_parent); chainline(u, [p, p + A(0, -.1, -.25), p + A(.1, -.2, -.55), p + A(.3, -.22, -.75)], b, .09, col or '#a8b0bc'); u.m.mesh(gem_mesh(.09, .1), u.c('#6a7280', 0, 'metal'), b, p + A(.34, -.2, -.8), flat=True)
def p_chainball(u, *a): chainline(u, [(.4, .12, -.3), (.7, .06, -.35), (.95, .15, -.2)], 'root', .07); ball(u, (1.05, .2, -.1), .2, u.c('#3a3a4a', 0, 'metal'), 'root', n=4)
def p_wraps(u, kind, s, col, col2):
    """loose bandages round the head"""
    sl = u.c(col or '#fff8e6', 0, 'cloth'); wrap(u, u.head_c + u.head_up * u.hr[1] * .45, norm(u.head_up + A(.25, 0, .1)), .03, sl, u.head_bone, off=.004, flat=1.9); wrap(u, u.head_c - u.head_up * u.hr[1] * .52, norm(u.head_up + A(-.2, 0, -.1)), .03, sl, u.head_bone, off=.004, flat=1.9)
def p_strip(u, kind, s, col, col2):
    q, n = u.head_hit(-120, 5)
    for i in range(4 if kind == 'more' else 2): u.m.mesh(tube([q + A(0, -.1 * i, 0), q + A(-.12, -.05 - .1 * i, -.16), q + A(-.04, -.26 - .12 * i, -.3), q + A(-.2, -.4 - .15 * i, -.42)], [.05, .045, .03], 6, 10, flat=.25), u.c('#fff8e6', -.05 * i, 'cloth'), u.head_bone)
def p_bandagearms(u, kind, s, col, col2):
    for S in 'LR':
        if not hasattr(u, 'hand' + S): continue
        h, d, b, r = getattr(u, 'hand' + S)
        for i in range(3): hoop(u, h - d * r * (1.8 + .7 * i), r * .72, .022, u.c('#fff8e6', 0, 'cloth'), b, frame(d + A(.2 * (-1) ** i, 0, 0)), 14, 5)
def p_bracelets(u, kind, s, col, col2):
    me = u.c(col or GOLD, 0, 'metal')
    if hasattr(u, 'handL'):
        for h, d, b, r in (u.handL, u.handR): hoop(u, h - d * r * 1.35, r * .85, .03 * u.k, me, b, frame(d), 16, 6)
    else:
        for nm, lo, i, sd in u.legsets:
            if lo: k_ = u.m.bones[lo][0]; wrap(u, A(k_[0], k_[1] * .55, k_[2]), UP, .03 * u.k, me, lo, R0=.17, off=.008, flat=1.3)
def waist(u): return getattr(u, 'waist', (vec(u.neck[0]) - UP * .2, UP))
def p_rags(u, kind, s, col, col2):
    at, ax = waist(u); W = u.girth * .8
    for i, t in enumerate(np.linspace(0, tau, 9)[:-1]): d = A(math.sin(t), 0, math.cos(t)); u.m.mesh(pillow([(-.08, .05), (.08, .05), (.07, -.12), (.02, -.2 - .06 * (i % 2)), (-.02, -.12), (-.07, -.17)], .012, .06), u.c(col or '#5a4a5a', -.08 * (i % 2), 'cloth'), 'body', vec(at) + A(math.sin(t) * W, 0, math.cos(t) * W * .85), frame(norm(UP - d * .35), d), u.k * 1.25)
def p_kilt(u, kind, s, col, col2):
    at, ax = waist(u); c = u.c; W = u.girth * .84; H_ = .26 * u.k * (1 + .7 * u.a); n = 24
    G = [[vec(at) + A(math.sin(t) * W * (1.0 + .28 * v), .03 - H_ * v, math.cos(t) * W * .86 * (1.0 + .28 * v)) + A(math.sin(t), 0, math.cos(t)) * .02 * math.cos(t * 12) * v for t in np.linspace(0, tau, n + 1)] for v in np.linspace(0, 1, 4)]
    vv = np.tile(np.repeat(np.linspace(0, 1, 4), n + 1), 2); u.m.mesh(sheet(G, .025), np.where(vv > .9, c(col2 or GOLD, 0, 'cloth'), c(col or '#ffffff', 0, 'cloth')), 'body')
    hoop(u, vec(at) + A(0, .03, 0), W * 1.0, .035 * u.k, c(col2 or GOLD, 0, 'metal'), 'body', np.diag([1., 1, .88])); u.m.mesh(pillow([(-.07, 0), (.07, 0), (.09, -.3), (0, -.36), (-.09, -.3)], .02, .07), c(col2 or GOLD, 0, 'cloth'), 'body', vec(at) + A(0, .02, W * .92), rx(-.14), u.k * (1 + .5 * u.a))
def p_belts(u, kind, s, col, col2):
    at, ax = waist(u); P = wrap(u, at, ax, .035 * u.k, u.c(col or '#4a3426', 0, 'cloth'), 'body', off=.012, flat=1.7); q = P[np.argmax(P[:, 2])]; brick(u, q + A(0, 0, .035), A(.085, .07, .025) * u.k, u.c(GOLD, 0, 'metal'), 'body', None, 5.)
def p_toolbelt(u, kind, s, col, col2):
    p_belts(u, None, 1, '#8a5a32', None); at = vec(waist(u)[0])
    for i, e in enumerate((1, -1)): rod(u, at + A(e * u.girth * .75, .05, u.girth * .5), at + A(e * u.girth * .85, -.16, u.girth * .55), .025, u.c(('#c8ccd8', '#e8402a')[i], 0, 'metal'), 'body')
def p_hammerbelt(u, kind, s, col, col2): p_belts(u, None, 1.1, '#6a4a2a', None); at = vec(waist(u)[0]) + A(u.girth * .9, -.12, .1); rod(u, at - A(0, .12, 0), at + A(0, .08, 0), .022, u.c('#8a5a36', 0, 'wood'), 'body'); brick(u, at - A(0, .15, 0), A(.09, .06, .06), u.c(STEEL, 0, 'metal'), 'body')
def p_toga(u, kind, s, col, col2):
    sh, hp = u.shoulders['L'][0], u.hip; W = u.girth; P = [vec(sh) + A(-.05, .06, 0), vec(u.chest) + A(0, 0, W * .92), hp + A(-W * .85, .05, .12), hp + A(-W * .4, .05, -W * .9), vec(sh) + A(-.12, .02, -W * .7)]; Q = []
    for p in curve(P + [P[0]], 14)[:-1]:
        d = norm((p - vec(u.chest)) * A(1, .2, 1)); q, n = u.m.hit(vec(u.chest) * A(1, 0, 1) + A(0, p[1], 0) + d * 1.2, -d, ['body']); Q.append(q + d * .01 if q is not None else p)
    u.m.mesh(K._flatband(Q, .05 * u.k, 1.9, norm(A(.75, 1, 0)), 40), u.c(col or '#ffffff', 0, 'cloth'), 'chest')
def p_furcape(u, kind, s, col, col2): K.ruff(u, col or '#6a4a32', 1.25, 12)
def saddle_cloth(u, s, col):
    a, b, r = u.bodyline; o = lerp(vec(a), vec(b), .45); G = []
    for z in np.linspace(-.24, .24, 5) * u.k:
        row = []
        for t in np.linspace(-1.75, 1.75, 15): d = A(math.sin(t), math.cos(t), 0); q, n = u.m.hit(o + A(0, 0, z) + d * 1.0, -d); row.append((q if q is not None else o + A(0, 0, z) + d * r) + d * .022)
        G.append(row)
    ti = np.tile(np.tile(np.arange(15), 5), 2); zi = np.tile(np.repeat(np.arange(5), 15), 2); u.m.mesh(sheet(G, .022), np.where((ti < 2) | (ti > 12) | (zi == 0) | (zi == 4), u.c(GOLD, 0, 'cloth'), u.c(col, 0, 'cloth')), 'body')
def p_blanket(u, kind, s, col, col2): saddle_cloth(u, s, col or '#c83a3a')
def p_saddleblanket(u, kind, s, col, col2): saddle_cloth(u, s, col or '#3a5ab0')
def p_banner(u, kind, s, col, col2):
    p, d, b, k = back_at(u, len(u.back) // 2); q = p + UP * .95 * u.k; rod(u, p, q, .02, u.c('#8a5a36', 0, 'wood'), b); u.m.mesh(pillow([(0, 0), (-.0, -.42), (.2, -.36), (.4, -.42), (.36, -.21), (.42, 0)], .014, .08, bend=lambda x, y: .05 * np.sin(x * 12)), lambda V: np.where(np.hypot(V[:, 0] - .19, V[:, 1] + .2) < .09, u.c(GOLD, 0, 'cloth'), u.c(col or '#c83a3a', 0, 'cloth')), b, q, ry(pi / 2), u.k)
def p_satchel(u, kind, s, col, col2):
    at = u.hip + A(-u.girth * .95, .02, .05); cc = col or '#8a5a32'; brick(u, at, A(.07, .1, .12) * u.k, u.c(cc, 0, 'cloth'), 'body', None, 5.); brick(u, at + A(-.01, .05, 0), A(.075, .05, .125) * u.k, u.c(cc, -.2, 'cloth'), 'body', None, 5.); u.m.mesh(tube([at + A(.02, .08, .08), vec(u.chest) + A(0, 0, u.girth * .95), vec(u.shoulders['L'][0]) + A(-.03, .06, .02)], .018, 5, 9), u.c(cc, -.2, 'cloth'), 'chest')
def p_sack(u, kind, s, col, col2): p = vec(u.shoulders['L'][0]) + A(-.02, .0, -.28); ball(u, p, A(.2, .22, .19) * u.k, u.c(col or '#a87a4a', 0, 'cloth'), 'chest', n=4); ball(u, p + A(0, .24, .03) * u.k, A(.07, .06, .07) * u.k, u.c(col or '#a87a4a', .1, 'cloth'), 'chest')
def p_keys(u, kind, s, col, col2):
    w = hasattr(u, 'waist'); at = vec((u.waist if w else u.neck)[0]); q = at + A(.12, -.08, u.girth * .95 if w else u.neck_r + .04); me = u.c(GOLD, 0, 'metal'); b = 'body' if w else u.neck_bone; hoop(u, q, .05, .012, me, b, rx(pi / 2), 12, 4)
    for e in (-1, .6): rod(u, q + A(e * .03, -.04, 0), q + A(e * .06, -.17, .01), .011, me, b, 5); brick(u, q + A(e * .06 + .02, -.15, .01), A(.022, .022, .008), me, b)
def p_scrolls(u, kind, s, col, col2):
    ob = orbit_bone(u)
    for p in floaters(u, 3, 1.35, .7, 1.5):
        R = frame(A(1.3, .1, 0), p * A(1, 0, 1)); rod(u, p - R @ A(0, .13, 0), p + R @ A(0, .13, 0), .045, u.c('#fff0d0', 0, 'cloth'), ob, 8)
        for e in (1, -1): rod(u, p + R @ A(0, e * .13, 0), p + R @ A(0, e * .17, 0), .028, u.c('#c83a3a', 0, 'wood'), ob, 6)
def p_books(u, kind, s, col, col2):
    for p in floaters(u, 3, 1.4, .7, 1.7): book(u, p, .85 * s, orbit_bone(u), frame(UP, p * A(1, 0, 1)) @ rx(-.2))
def p_veil(u, kind, s, col, col2):
    """hangs over the hair: every point lies outside whatever hair the Uni has"""
    from parts import LIMBS; c = vec(u.head_c); G = []; far = np.linspace(1.3, .05, 90)
    for v in np.linspace(0, 1, 7):
        row = []
        for t in np.linspace(-1.1, 1.1, 13):
            p = H(u, math.sin(t) * (.95 + .3 * v), .72 - 1.9 * v, -math.cos(t) * (.95 + .25 * v)); o = A(c[0], p[1], c[2]); d = norm(p - o); r = np.linalg.norm(p - o); solid = u.m.field(o + d * far[:, None], None, LIMBS) < 0
            row.append((o, d, max(r, far[solid.argmax()] + .035) if solid.any() else r))
        G.append(row)
    R = np.array([[x[2] for x in row] for row in G]); R[1:] = np.maximum(R[1:], np.maximum.accumulate(R, 0)[1:] * .97)   # cloth falls from its widest point, it doesn't cling to the neck
    for _ in range(2): S = np.pad(R, 1, mode='edge'); R = np.maximum(R, (S[1:-1, :-2] + S[1:-1, 2:] + S[:-2, 1:-1] + S[2:, 1:-1]) / 4)
    u.m.mesh(sheet([[x[0] + x[1] * R[i, j] for j, x in enumerate(row)] for i, row in enumerate(G)], .02), u.c('#f4f0ff', 0, 'cloth'), u.head_bone)
    for x in (-.45, -.15, .15, .45): leaf(u, u.head_bone, H(u, x, .98, .2), norm(A(x, .8, .4)), .13, .06, u.c('#ffffff', 0, 'leaf'))
def p_hairstreak(u, kind, s, col, col2):
    for sg in (1, -1): u.m.mesh(tube([H(u, sg * .72, .62, .62), H(u, sg * .82, 1.15, .1), H(u, sg * .55, 1.75, -.15)], [.05, .06, .012], 6, 9), u.c('#ffffff', 0, 'fur'), u.head_bone)
def p_hairflow(u, kind, s, col, col2):
    g = u.m.clay('flow', .05, 700)
    for i, x in enumerate((-.5, 0, .5)): g.limb([H(u, x, .3, -.8), H(u, x * 1.4, -.1, -1.7), H(u, x * 1.2, -.8, -2.3), H(u, x * 1.9, -1.2, -2.9)], [.15, .14, .09, .01], u.head_bone, u.c(col or 'accent', .1 * (i % 2), 'fur'), .05, 8)
def p_braids(u, kind, s, col, col2):
    for sg in (1, -1):
        p, n = u.head_hit(sg * 80, -20)
        for i in range(4): ball(u, p + A(sg * .05, -.09 * i, .06), .07 * (1 - .12 * i), u.c(col or 'accent', .08 * (i % 2), 'fur'), u.head_bone, n=2)
        ball(u, p + A(sg * .05, -.36, .06), .04, u.c('#d8a63a', 0, 'metal'), u.head_bone, n=2)
def p_headband(u, kind, s, col, col2):
    sl = u.c(col or '#e8402a', 0, 'cloth'); P = wrap(u, u.head_c + u.head_up * u.hr[1] * .52, u.head_up, .026, sl, u.head_bone, off=.01, flat=1.8); q = P[np.argmin(P[:, 2])]
    for e in (.3, 1.1): u.m.mesh(tube([q, q + A(e * .1, -.05, -.14), q + A(e * .2, -.02, -.32)], [.04, .035, .02], 6, 6, flat=.3), sl, u.head_bone)
def p_earring(u, kind, s, col, col2): p, n = u.head_hit(-66, 42); hoop(u, p + A(-.05, -.02, .02), .055, .012, u.c(col or GOLD, 0, 'metal'), u.head_bone, rx(pi / 2), 14, 4)
def p_nosering(u, kind, s, col, col2):
    p, n = u.muz_hit(0, 2)
    if p is not None: hoop(u, p + n * .01 - UP * .05, .06, .015, u.c(GOLD, 0, 'metal'), u.head_bone, rx(pi / 2), 16, 5)
def p_tengucap(u, kind, s, col, col2): p, n = u.head_hit(0, 74); b = u.m.bone('top', p, u.head_bone); u.m.mesh(lathe([(.1, 0), (.12, .02), (.09, .15), (0, .17)], 6), u.c('#1a1a24', 0, 'gloss'), b, p - n * .02, frame(n), u.k, flat=True); u.m.mesh(tube([p, H(u, .75, .55, .55), H(u, .85, -.5, .5)], .012, 4, 8), u.c('#e83a3a'), u.head_bone)
def p_pompoms(u, kind, s, col, col2):
    for e in (1, -1):
        for j in (0, 1): ball(u, vec(u.neck[0]) + A(e * .12, -.16 - .15 * j, u.girth * 1.02), .055, u.c('#ffb02a', 0, 'fur'), 'chest', n=2)
def p_getas(u, kind, s, col, col2):
    for nm, lo, i, sd in u.legsets:
        if lo: brick(u, A(u.m.bones[lo][0][0], .035, .07), A(.12, .025, .19), u.c('#8a5a36', 0, 'wood'), lo, None, 5.)
def p_wingshoes(u, kind, s, col, col2):
    for nm, lo, i, sd in u.legsets:
        if not lo: continue
        q = u.m.bones[lo][0] * A(1, 0, 1) + A(sd * .1, .14, -.04)
        for j in range(3): u.m.mesh(pillow(leaf2(.045, .24 - .05 * j, 5, .5), .01, .07), u.c('#ffffff', 0, 'feather'), lo, q, frame(norm(A(sd * .5, .7 - .35 * j, -1)), A(sd, 0, 0)), u.k)
def p_wheelshoes(u, kind, s, col, col2):
    for nm, lo, i, sd in u.legsets:
        if lo:
            p = u.m.bones[lo][0]
            for z in (-.02, .12): ball(u, A(p[0], .06, p[2] + z), A(.03, .06, .06), u.c(col or 'accent', 0, 'gloss'), lo, n=2)
def p_shelltop(u, kind, s, col, col2):
    for e in (1, -1): u.m.mesh(pillow([(-.1, .06), (-.06, .1), (0, .11), (.06, .1), (.1, .06), (.03, -.08), (-.03, -.08)], .05, .05), u.c(col or 'accent', 0, 'gloss'), 'chest', vec(u.sh) + A(e * .1, -.14, u.girth * .5), rx(-.1), u.k)
def p_shoulderkelp(u, kind, s, col, col2):
    for sg, (p, b) in ((1, u.shoulders['L']), (-1, u.shoulders['R'])):
        for j in range(3): u.m.mesh(tube([p + A(0, .05, 0), p + A(sg * .08, -.02, .06 * (j - 1)), p + A(sg * .1, -.2, .08 * (j - 1))], [.045, .035, .004], 5, 7, flat=.4), u.c('#3a9a6a', .1 * (j % 2), 'leaf'), b)
def p_skullclasp(u, kind, s, col, col2):
    q, n = u.m.hit(vec(u.neck[0]) + A(0, -.1, 1.2), A(0, 0, -1))
    if q is None: return
    o = q + n * .03; bn = u.c('#f4eedd', 0, 'bone'); b = u.neck_bone; ball(u, o, A(.075, .07, .05) * u.k, bn, b); brick(u, o - A(0, .065, 0) * u.k, A(.04, .03, .035) * u.k, bn, b)
    for e in (1, -1): ball(u, o + A(e * .028, .0, .043) * u.k, .02 * u.k, u.c(DARK), b, n=2)
def p_medal(u, kind, s, col, col2):
    bc, S_ = u.box; q = bc + A(S_[0] * .5, -S_[1] * .72, S_[2] + .02); ball(u, q, A(.08, .08, .02), u.c(GOLD, 0, 'metal'), 'chest')
    for e in (1, -1): u.m.mesh(pillow([(-.03, 0), (.03, 0), (.03, .12), (-.03, .12)], .008, .05), u.c('#e8402a', 0, 'cloth'), 'chest', q + A(e * .035, .05, 0), rz(-e * .3))
def p_bonetag(u, kind, s, col, col2):
    q = vec(u.neck[0]) + A(0, -.09, u.neck_r + .05); sl = u.c('#fff6e0', 0, 'bone'); rod(u, q - A(.05, 0, 0), q + A(.05, 0, 0), .022, sl, u.neck_bone)
    for e in (1, -1):
        for f in (1, -1): ball(u, q + A(e * .06, f * .02, 0), .026, sl, u.neck_bone, n=1)
def p_ribs(u, kind, s, col, col2):
    a = vec(u.chest); W = u.girth; f = lambda x, y: u.m.hit(a + A(x, y, 1.2), A(0, 0, -1), ['body'])[0]; sl = u.c('#ffffff', 0, 'bone')
    for y in (-.12, -.04, .04, .12):
        P = [p + A(0, 0, .012) for p in (f(x * W, y + abs(x) * .05) for x in np.linspace(-.72, .72, 7)) if p is not None]
        if len(P) > 2: u.m.mesh(tube(P, .02, 5, 14), sl, 'chest')
    o = f(0, 0)
    if o is not None: rod(u, o + A(0, -.15, .015), o + A(0, .15, .015), .024, sl, 'chest')
def p_warpaint(u, kind, s, col, col2):
    for sg in (1, -1):
        for j in (0, 1): p, n = u.head_hit(sg * 52, -4 - 14 * j); u.m.mesh(tube(on_skin(u, p, n, [(-.08, .02 * sg), (0, 0), (.08, -.02 * sg)], .006), [.02, .012, .004] if sg > 0 else [.004, .012, .02], 5, 6, flat=.4), u.c(col or '#ffd86a'), u.head_bone)
def p_falconmarks(u, kind, s, col, col2):
    for sg in (1, -1): p, n = u.head_hit(sg * 40, -8); u.m.mesh(tube(on_skin(u, p, n, [(0, .03), (sg * .015, -.08), (sg * .07, -.17)], .008), [.03, .022, .006], 5, 8, flat=.4), u.c(INK), u.head_bone)
def leafp(w, h): return [(x, y - h / 2) for x, y in leaf2(w, h, 6)]
def p_foxmarks(u, kind, s, col, col2):
    for y, pt in ((0, 40), (13, 34), (-13, 34)): decal(u, *u.head_hit(y, pt), poly_r(leafp(.045, .1)), u.c(col or 'accent'), u.head_bone, u.head_up, off=.006, segs=16)
    for sg in (1, -1):
        for j in (0, 1): u.m.mesh(tube(on_skin(u, *u.head_hit(sg * 50, -10 - 9 * j), [(-.05, 0), (0, .005), (.05, .01 * sg)], .006), .008, 4, 4), u.c(col or 'accent'), u.head_bone)
def p_mask2(u, kind, s, col, col2):
    """a fox mask pushed to the side of the head"""
    o = H(u, .95, .75, .1); R = ry(.9) @ rx(-.3); u.m.mesh(pillow([(-.15, .12), (-.17, .28), (-.06, .17), (.06, .17), (.17, .28), (.15, .12), (.09, -.1), (0, -.17), (-.09, -.1)], .05, .06), u.c('#ffffff', 0, 'gloss'), u.head_bone, o, R, u.k)
    for e in (1, -1): u.m.mesh(tube([(e * .04, .03, .055), (e * .07, .045, .052), (e * .1, .06, .045)], .012, 4, 3), u.c('#e8402a'), u.head_bone, o, R, u.k)
def p_arms(u, kind, s, col, col2):
    """arms for plans that have none"""
    g = u.body
    for sg, S in SIDES: q = vec(u.shoulders[S][0]) + A(0, .03, 0); el = q + A(sg * .22, -.06, .1); hd = q + A(sg * .2, .1, .32); u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); g.cone(q, el, .07, .055, 'arm.' + S, u.skin, .05); g.cone(el, hd, .055, .045, 'fore.' + S, u.skin, .03); g.ball(hd, .075, 'fore.' + S, u.skin, .02); setattr(u, 'hand' + S, (hd, FWD, 'fore.' + S, .08))
def p_panpipes(u, kind, s, col, col2):
    if not hasattr(u, 'handL'): return
    o = (vec(u.handL[0]) + vec(u.handR[0])) / 2 + A(0, .04, .03)
    for i in range(5): rod(u, o + A((i - 2) * .055, -.05 - .025 * i, 0), o + A((i - 2) * .055, .1, 0), .027, u.c('#d8a85a', 0, 'wood'), 'fore.R', 7)
    rod(u, o + A(-.13, .03, .025), o + A(.13, .03, .025), .014, u.c('#c83a3a', 0, 'cloth'), 'fore.R', 5)
def p_spidereyes(u, kind, s, col, col2):
    for y, pt, k_ in ((14, 40, .9), (-14, 40, .9), (38, 40, .7), (-38, 40, .7)): p, n = u.head_hit(y, pt); ball(u, p + n * .005, .05 * k_, u.c(col or 'eye', 0, 'gloss'), u.head_bone)
def p_webmark(u, kind, s, col, col2):
    """a web drawn on the abdomen"""
    ac, ab = u.abd; sl = u.c(col or 'accent')
    def f(t, e): d = A(math.sin(t) * math.sin(e), math.cos(e), -math.cos(t) * math.sin(e)); q, n = u.m.hit(ac + d * 1.2, -d, ['body']); return None if q is None else q + n * .008
    for t in np.linspace(0, tau, 7)[:-1]:
        P = [q for q in (f(t, e) for e in np.linspace(.05, 1.0, 5)) if q is not None]
        if len(P) > 2: u.m.mesh(tube(P, .01, 4, 8), sl, 'tail1')
    for e in (.45, .85):
        P = [q for q in (f(t, e * (1 if i % 2 == 0 else .88)) for i, t in enumerate(np.linspace(0, tau, 13)[:-1])) if q is not None]
        if len(P) > 4: u.m.mesh(tube(P, .009, 4, 36, closed=True), sl, 'tail1')

# ================================================================ scenery that stands beside or behind it
def p_throne(u, *a):
    c = u.c; o = u.hip - A(0, 0, .55); brick(u, o + A(0, .35, -.05), A(.42, .7, .08), c('#3a3444', 0, 'stone'), 'root', None, 6.)
    for e in (1, -1): u.m.mesh(spike(.35, .1, 6, 2), c('#5a5468', 0, 'stone'), 'root', o + A(e * .36, 1.0, -.05)); ball(u, o + A(e * .4, .3, .2), .1, c('#f4eedd', 0, 'bone'), 'root')
def p_moonseat(u, kind, s, col, col2): crescent(u, A(0, .32, -.05), .62, u.c(col or '#fff0b8', 0), 'root', np.eye(3), pi / 2, True)
def p_organ(u, kind, s, col, col2):
    for i, x in enumerate(np.linspace(-.6, .6, 7)): rod(u, A(x, .5, -.62), A(x, 1.25 + .5 * (1 - abs(i - 3) / 3), -.62), .06, u.c(col or '#d8a63a', 0, 'metal'), 'root', 8)
    brick(u, A(0, .42, -.62), A(.7, .3, .12), u.c('#5a2a2a', 0, 'wood'), 'root', None, 6.)
def p_wardrobe(u, *a):
    for e in (1, -1): brick(u, A(e * .78, .9, -.62), A(.1, .9, .3), u.c('#7a4a2a', 0, 'wood'), 'root', ry(e * .5), 7.)
    brick(u, A(0, 1.85, -.7), A(.8, .1, .25), u.c('#8a5a36', 0, 'wood'), 'root', None, 7.)
def p_potgold(u, kind, s, col, col2):
    q = A(.62, 0, .3); K_ = .8 * s; u.m.mesh(lathe([(0, .02), (.16, .03), (.24, .16), (.2, .3), (.23, .33), (.18, .33), (0, .3)], 14), u.c('#2a2a34', 0, 'metal'), 'root', q, None, K_)
    for i, t in enumerate((0, 0, 1.3, 2.6, 3.9, 5.2)): ball(u, q + A(math.sin(t) * .09 * (i > 0), .33 + .04 * (i == 0), math.cos(t) * .09 * (i > 0)) * K_, A(.075, .03, .075) * K_, u.c(GOLD, 0, 'metal'), 'root', rx(.3 * i), n=2)
def p_cloverwand(u, *a):
    p_hold(u, 'cane', 1.3, '#3a8a3a', None, 'R'); h, d, b, r = u.handR
    for t in (pi / 2, pi * 7 / 6, -pi / 6): ball(u, h + A(math.cos(t) * .07, .22 + math.sin(t) * .07, .02), A(.06, .06, .02), u.c('#4ac85a', 0, 'leaf'), b, n=2)
def p_rainbow(u, kind, s, col, col2):
    for i, cc in enumerate(('#ff5a5a', '#ffb02a', '#ffe14a', '#5ae07a', '#5ab0ff', '#a86aff')): u.m.mesh(tube([(math.cos(t) * (1.0 - .07 * i), math.sin(t) * (1.75 - .07 * i) + .02, -.6) for t in np.linspace(0, pi, 15)], .036, 5, 26), u.c(cc), 'root', glow=True)
def p_gull(u, *a):
    p, n = body_hit(u, A(.35, 1, -.1)); c = u.c; b = 'chest'; o = p + A(0, .09, 0); ball(u, o, A(.07, .065, .11), c('#ffffff', 0, 'feather'), b); ball(u, o + A(0, .09, .08), .05, c('#ffffff', 0, 'feather'), b); u.m.mesh(spike(.08, .02, 5, 2), c('#ffb02a'), b, o + A(0, .085, .12), rx(pi / 2))
    for e in (1, -1): ball(u, o + A(e * .066, .01, -.02), A(.015, .045, .1), c('#8a94a8', 0, 'feather'), b)
def p_lighthouse(u, *a):
    p, n = body_hit(u, A(0, 1, -.1)); c = u.c
    for i in range(4): u.m.mesh(lathe([(.17 - .025 * i, 0), (.145 - .025 * i, .16)], 14), c(('#ffffff', '#e8402a')[i % 2], 0, 'stone'), 'chest', p + A(0, -.06 + .16 * i, 0))
    ball(u, p + A(0, .66, 0), .075, c('#ffe98a'), 'chest', glow=True); u.m.mesh(lathe([(.11, 0), (0, .13)], 12), c('#e8402a', 0, 'stone'), 'chest', p + A(0, .7, 0))
def p_trophy(u, *a):
    q = A(.75, 0, .2); u.m.mesh(lathe([(0, 0), (.14, 0), (.13, .06), (.04, .1), (.04, .2), (.13, .28), (.17, .46), (.14, .46), (0, .34)], 14), u.c(GOLD, 0, 'metal'), 'root', q)
    for e in (1, -1): hoop(u, q + A(e * .17, .37, 0), .06, .016, u.c(GOLD, 0, 'metal'), 'root', rx(pi / 2), 12, 4)
def p_fireworks(u, *a):
    for o, cc in ((A(.95, 1.9, -.2), '#ffe14a'), (A(-.95, 1.7, -.3), '#ff5a8a')):
        for t in np.linspace(0, tau, 7)[:-1]:
            for e in (-.4, .5): d = A(math.sin(t) * math.cos(e), math.sin(e), math.cos(t) * math.cos(e)); rod(u, o + d * .08, o + d * .2, .012, u.c(cc), orbit_bone(u), 4, glow=True)
def p_anchor(u, *a):
    q = A(.85, .5, -.1); me = u.c(STEEL, 0, 'metal'); b = 'root'; rod(u, q - A(0, .3, 0), q + A(0, .3, 0), .035, me, b); u.m.mesh(tube([q + A(-.2, -.12, 0), q + A(-.1, -.28, 0), q + A(.1, -.28, 0), q + A(.2, -.12, 0)], .035, 6, 10), me, b); rod(u, q + A(-.13, .2, 0), q + A(.13, .2, 0), .028, me, b); hoop(u, q + A(0, .35, 0), .06, .02, me, b, rx(pi / 2), 12, 5)

# ================================================================ more heads
def extra_head(u, off, k, col, kind):
    g = u.body; r = u.hr * k; at = vec(u.neck[0]) + off * u.k; hc = at + A(off[0] * .55, .24, .16) * u.k; b = u.m.bone('head%d' % (2 + len(u.extra_heads)), at, 'chest'); u.extra_heads.append(b); sl = u.c(col, 0, 'fur') if col else u.skin; g.cone(vec(u.neck[0]) + off * .4, hc, u.neck_r * .55, r[0] * .62, b, sl, .06); g.ball(hc, r, b, sl, .04); u.todo = getattr(u, 'todo', []) + [(hc, r, b, kind)]
def p_goathead(u, *a): extra_head(u, A(-.34, .1, -.12), .62, '#e8e0d0', 'goat')
def head2(u, g, hc, r, b, o):
    import plans
    mz = u.muz; f = r[0] / u.hr[0]; o2 = dict(o); o2['head'] = list(r); o2['snout'] = [v * f if i < 3 else v for i, v in enumerate(o['snout'])] if o.get('snout') else o.get('snout')
    plans.sculpt_head(u, g, hc, o2, b); nm = u.muz; u.hmuz = getattr(u, 'hmuz', {}); u.hmuz[b] = nm
    if b != u.head_bone: u.muz = mz
def p_heads(u, kind, s, col, col2):
    """more heads: q3 = three-headed dog, h3 h5 h7 = hydra"""
    g = u.body; o = u.o; n = int(kind[1]); sk = u.skin; u.todo = getattr(u, 'todo', [])
    if kind[0] == 'q':
        for sg in (1, -1):
            off = A(sg * .36, -.06, -.06) * u.k * (1 + .1 * u.a); hc = u.head_c + off; b = u.m.bone('head%s' % ('2' if sg > 0 else '3'), vec(u.neck[0]) + off * .3, 'chest'); u.extra_heads.append(b); g.cone(vec(u.neck[0]) - A(0, .02, 0) + off * .3, hc, u.neck_r * .8, u.neck_r * .72, b, sk, .08)
            old = u.head_R; u.head_R = ry(sg * .42); head2(u, g, hc, u.hr * .94, b, o); u.todo.append((hc, u.hr * .94, b, u.head_R)); u.head_R = old
        return
    base = u.neckP; r = o['r'] * (1 + .22 * u.a); mid = n // 2; c0 = vec(u.head_c)
    for i in range(n):
        if i == mid: continue
        x = (i - (n - 1) / 2) / ((n - 1) / 2); hc = c0 + A(x * (.38 + .06 * n) * u.k, -abs(x) * .16 - .1 * (i % 2) * (n > 3), .05 - .12 * abs(x)); b = u.m.bone('head%d' % (2 + i), base[1] + A(0, .1, 0), 'chest'); u.extra_heads.append(b)
        g.limb([base[1] + A(0, .04, 0), lerp(vec(base[2]), hc, .45) + A(x * .12, -.1, -.1), hc - A(0, .06, .1)], [r * .75, r * .6, r * .55], ['chest', b, b], sk, .06, 7)
        old = u.head_R; u.head_R = ry(x * .5); head2(u, g, hc, u.hr * .84, b, o); u.todo.append((hc, u.hr * .84, b, u.head_R)); u.head_R = old
