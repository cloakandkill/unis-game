"""
UNIS — parts made for the holiday Unis (docs/HOLIDAYS.md), usable by any Uni.
Same rules as growths.py: p_<name>(u, kind, size, colour, second colour), hat_<name>(u, size, colour, second colour).

    lights      a string of glowing bulbs     lights:neck lights:body lights:back
    wreath      evergreen collar with berries and a bow
    bells       jingle bells on a collar
    santa       (hat) floppy hat with a fluffy brim      treestar (hat) a big glowing star
    candy       (horns) striped candy canes
    basket      wicker basket on the back: basket:coal basket:gifts basket:harvest
    tongue      a long cheeky tongue
    houseroof   a snowy roof with a chimney for a living house; icing, gumdrops
    henlegs     bird legs for a living object
    aurora      ribbons of light hanging behind the head
    snowcap     snow lying on the head and back
    floats      little things floating around: floats:hearts :clovers :petals :lanterns :candies :confetti :eggs
    clockface   a clock on the chest, nearly midnight       digit:3  a big pixel number on the chest
    liondance   the layered, tasselled mane of a dancing lion       firecrackers  a red string of them
    heartmark   a heart on the chest       pixheart  a heart built from cubes (plan block)
    eggshell    sits in half a painted egg       eggtop (hat) the other half
    floatring   a pool ring       surfboard  on the back       smore  crackers and chocolate (plan block)
    icecone     an ice cream cone instead of legs (plan block)       sauce  something sweet running over the head
    candywrap   twisted wrapper ends (plan block)       husks  corn leaves       flowermane  a mane of petals
    turkeyfan   an upright fan of tail feathers
    cornucopia  a horn of plenty on the back       strawtufts  straw at neck and hands       reel  slot machine windows
    hats        party heartband leprechaun cherry cork fuse liberty straw acorn tassel
    horns       candycorn       hold  envelope loveletter bow torch bucket pestle sparkler (see HOLDS)
"""
from props import *
from sculpt import *
import parts as K

BULBS = ('#ff4a4a', '#ffd84a', '#4ad06a', '#4aa8ff', '#ff8ae0')


def ring_hits(u, at, ax, n, off=0., R0=1.2, only=None):
    ax = norm(ax); e1 = norm(np.cross(ax, A(1, 0, 0.001)) if abs(ax[0]) < .9 else np.cross(ax, UP)); e2 = np.cross(ax, e1); P = []
    for t in np.linspace(0, tau, n + 1)[:-1]:
        d = e1 * math.cos(t) + e2 * math.sin(t); q, nn = u.m.hit(vec(at) + d * R0 * u.k, -d, only)
        if q is None: q = vec(at) + d * .1
        P.append((q + d * off, d))
    return P


def stripes_slot(u, a, b, L, turns=5, mat='gloss'):
    """two colours winding round a tube that was built along +y (length L)"""
    s1, s2 = u.c(a, 0, mat), u.c(b, 0, mat)
    return lambda V: np.where((np.floor((V[:, 1] / L * turns + np.arctan2(V[:, 0], V[:, 2]) / tau) * 2) % 2) == 0, s1, s2)


def twist_tube(u, P, r, a, b, bone, turns=6, n=10, S=26, mat='gloss'):
    """a striped candy stick along the points P"""
    V, F = tube(P, r, n, S); C = curve(P, 60); s1, s2 = u.c(a, 0, mat), u.c(b, 0, mat)
    i = np.argmin(((V[:, None] - C[None]) ** 2).sum(2), 1); t = i / 59
    T = np.array([norm(C[min(59, k + 1)] - C[max(0, k - 1)]) for k in range(60)]); h = norm(np.cross(T[0], A(.3, .2, 1))); ang = []
    for k, v in zip(i, V): q = v - C[k]; e1 = norm(h - T[k] * (T[k] @ h)); e2 = np.cross(T[k], e1); ang.append(math.atan2(q @ e2, q @ e1))
    sl = np.where((np.floor((t * turns + np.array(ang) / tau) * 2) % 2) == 0, s1, s2)
    u.m.mesh((V, F), sl, bone, keep=True)


# ---------------------------------------------------------------- winter
def bulb(u, p, d, r, col, bone):
    u.m.mesh(lathe([(0, -.2), (.45, -.1), (.45, .35), (.3, .4)], 8), u.c('#3a4a3a', 0, 'metal'), bone, p, frame(d), r)
    u.m.mesh(lathe([(.3, .35), (.62, .8), (.55, 1.35), (.25, 1.9), (0, 2.1)], 8), u.c(col), bone, p, frame(d), r, glow=True)


def p_lights(u, kind, s, col, col2):
    cols = BULBS if not col else (col, col2 or '#ffffff'); r = .042 * s * u.k; wire = u.c('#2f4a34'); i = 0
    if kind in (None, 'neck'):
        at, ax = u.neck; P = ring_hits(u, at, ax, 14, .02); u.m.mesh(tube([p for p, _ in P], .014 * u.k, 5, 36, closed=True), wire, u.neck_bone)
        for q, d in P[::1]:
            if d @ u.head_f > -.6: bulb(u, q, norm(d - UP * .5), r, cols[i % len(cols)], u.neck_bone)
            i += 1
    if kind == 'body':
        a, b, R = u.bodyline; a, b = vec(a), vec(b)
        for t in ((.25, .75) if np.linalg.norm(b - a) > .3 else (.5,)):
            at = lerp(a, b, t); ax = b - a if np.linalg.norm(b - a) > .2 else UP; P = ring_hits(u, at, ax, 14, .02, 1.6, ['body']); bn = [bone_at(u, p) for p, _ in P]
            u.m.mesh(tube([p for p, _ in P], .014 * u.k, 5, 40, closed=True), wire, 'chest' if t > .5 else 'body')
            for (q, d), bo in zip(P, bn): bulb(u, q, d, r, cols[i % len(cols)], 'chest' if t > .5 else 'body'); i += 1
    if kind == 'back':
        P = [(vec(q) + vec(n) * .03, vec(n), b) for q, n, b, *_ in u.back]
        if len(P) > 2: u.m.mesh(tube([p for p, _, _ in P], .014 * u.k, 5, 30), wire, P[len(P) // 2][2])
        for q, n, b in P:
            for e in (-1, 1): bulb(u, q + A(e * .05, 0, 0) * u.k, norm(n + A(e * .8, 0, 0)), r, cols[i % len(cols)], b); i += 1
    if kind == 'head':
        P = ring_hits(u, u.head_c + u.head_up * u.hr[1] * .5, u.head_up, 12, .02); u.m.mesh(tube([p for p, _ in P], .014 * u.k, 5, 36, closed=True), wire, u.head_bone)
        for q, d in P: bulb(u, q, norm(d + UP * .4), r, cols[i % len(cols)], u.head_bone); i += 1


def p_wreath(u, kind, s, col, col2):
    """a thick evergreen ring round the neck (kind head: worn as a crown)"""
    b = u.neck_bone; at, ax = u.neck
    if kind == 'head': at, ax, b = u.head_c + u.head_up * u.hr[1] * .55, u.head_up, u.head_bone
    P = ring_hits(u, at, ax, 18, .05 * s); g1, g2 = u.c(col or '#2f7a3a', 0, 'leaf'), u.c(col or '#2f7a3a', .16, 'leaf'); k = u.k * s
    u.m.mesh(tube([p for p, _ in P], .075 * k, 7, 36, closed=True), g1, b)
    for i, (q, d) in enumerate(P):
        side = norm(np.cross(ax, d))
        for j, e in enumerate((-1, 0, 1)): u.m.mesh(pillow([(-.03, 0), (-.07, .07), (-.03, .1), (-.06, .17), (0, .25), (.06, .17), (.03, .1), (.07, .07), (.03, 0)], .018, .06), g1 if (i + j) % 2 else g2, b, q + norm(ax) * e * .035 * k, frame(norm(d + side * (.55 if i % 2 else -.55) + norm(ax) * e * .8), d), k * .85)
        if i % 3 == 1: [ball(u, q + d * .08 * k + side * e * .035 * k, .034 * k, u.c('#d8202a', 0, 'gloss'), b, n=2) for e in (-1, 1)]
    q = max(P, key=lambda p: p[1] @ u.head_f); f = norm(q[1]); o = q[0] + f * .09 * k; red = u.c(col2 or '#d8202a', 0, 'cloth')
    if kind != 'head':
        u.m.pair(pillow([(0, .035), (.17, .12), (.21, 0), (.17, -.12), (0, -.035)], .05, .05), red, b, o, frame(UP, f), k); ball(u, o + f * .02, .05 * k, u.c(col2 or '#d8202a', -.2, 'cloth'), b, n=2)
        for e in (-1, 1): u.m.mesh(pillow([(-.04, 0), (.04, 0), (.06, -.2), (0, -.16), (-.06, -.2)], .02, .06), red, b, o - UP * .03, frame(norm(A(e * .35, 1, 0)), f), k)


def jingle(u, p, r, bone, R=np.eye(3), col='#ffc93a'):
    me = u.c(col, 0, 'metal'); ball(u, p, r, me, bone, R, n=3); hoop(u, p, r * 1.0, r * .12, u.c(col, -.25, 'metal'), bone, R, 12, 4)
    ball(u, vec(p) + R @ A(0, -r * .45, r * .82), r * .2, u.c('#2a2028'), bone, n=1); ball(u, vec(p) + R @ A(0, r * 1.05, 0), r * .22, me, bone, n=1)


def p_bells(u, kind, s, col, col2):
    at, ax = u.neck; b = u.neck_bone; P = ring_hits(u, at, ax, 16, .02); u.m.mesh(K._flatband([p for p, _ in P], .045 * u.k, 1.5, norm(ax), 32), u.c(col or '#c8202a', 0, 'cloth'), b)
    for q, d in P:
        if d @ u.head_f > .1: jingle(u, q + d * .06 * u.k - UP * .05 * u.k, .062 * s * u.k, b, frame(UP, d), col2 or '#ffc93a')


def p_tongue(u, kind, s, col, col2):
    q, n = u.muz_hit(0, -34); f = u.head_f; k = u.k * s; q = q - n * .04
    G = [[q + f * z * k + UP * y * k + A(x * w, 0, 0) * k for x in np.linspace(-1, 1, 5)] for z, y, w in ((0, 0, .075), (.09, -.01, .085), (.16, -.09, .09), (.17, -.22, .085), (.16, -.34, .07), (.2, -.43, .035))]
    u.m.mesh(sheet(G, .035 * k), u.c(col or '#e8445a', 0, 'gloss'), u.jaw_bone)


def p_basket(u, kind, s, col, col2):
    """a wicker basket on the back; kind: what is in it"""
    ch = vec(u.chest); f = u.head_f * A(1, 0, 1); q, n = u.m.hit(ch - FWD * 1.6, FWD, ['body']); q = q if q is not None else ch - FWD * .3; k = u.k * s * (1 + .2 * u.a); b = u.m.bone('basket', q, 'chest'); o = q - FWD * .19 * k - UP * .2 * k; w1, w2 = u.c(col or '#a8743a', 0, 'wood'), u.c(col or '#a8743a', -.2, 'wood'); R = rx(.12)
    u.m.mesh(lathe([(0, 0), (.17, 0), (.23, .3), (.26, .46), (.22, .46), (.2, .4), (0, .4)], 14), lambda V: np.where((np.floor(V[:, 1] / .066) + np.floor(np.arctan2(V[:, 0], V[:, 2]) / tau * 14)) % 2 == 0, w1, w2), b, o, R, k)
    hoop(u, o + R @ A(0, .46 * k, 0), .25 * k, .032 * k, w2, b, R, 18, 5); top = o + R @ A(0, .44 * k, 0)
    for sd in (1, -1): u.m.mesh(tube([o + A(sd * .16, .42, .12) * k, vec(u.shoulders['L' if sd > 0 else 'R'][0]) + UP * .06 * k, vec(u.chest) + A(sd * u.girth * .5, -.02, u.girth * .8)], .025 * k, 5, 9), u.c('#6a3a22', 0, 'cloth'), 'chest')
    rng = np.random.RandomState(5)
    if kind in (None, 'coal'):
        for i in range(7): t = i * 2.4; u.m.mesh(gem_mesh(.09, .09), u.c('#2a2630', .06 * (i % 3), 'stone'), b, top + A(math.sin(t) * .13 * (i > 0), .03 + .03 * (i % 2), math.cos(t) * .13 * (i > 0)) * k, rx(i) @ rz(i * 1.7), k, flat=True)
        for i in range(6): e = (i - 2.5) * .07; rod(u, top + A(.05 + e * .3, 0, -.05) * k, top + A(.08 + e * 1.9, .62 + .05 * (i % 3), -.12) * k, .014 * k, u.c('#6a4a32', .1 * (i % 2), 'wood'), b, 5, .006 * k)
        hoop(u, top + A(.065, .16, -.07) * k, .06 * k, .018 * k, u.c('#d8202a', 0, 'cloth'), b, None, 12, 4)
    elif kind == 'gifts':
        for i, (x, z, h_, cc, rc) in enumerate(((-.09, .04, .16, '#d8303a', '#ffd84a'), (.1, .02, .2, '#3a8ad8', '#ffffff'), (.0, -.1, .27, '#3aa85a', '#ff5a6a'))): gift(u, top + A(x, h_ * .5, z) * k, .085 * k, b, ry(i * .7), cc, rc)
    else:
        for i, cc in enumerate(('#ff8ac0', '#7ad0ff', '#ffe05a', '#a0e07a', '#c09aff', '#ffb07a') if kind == 'eggs' else ('#e8862a', '#c8402a', '#d8b03a', '#8a3a5a', '#e8862a', '#7aa83a')): t = i * 1.05; ball(u, top + A(math.sin(t) * .13, .05 + .02 * (i % 2), math.cos(t) * .13) * k, .085 * k, u.c(cc, 0, 'gloss'), b, n=3)


def gift(u, p, r, bone, R=np.eye(3), col='#d8303a', ribbon='#ffd84a', bow=True):
    p = vec(p); brick(u, p, A(r, r, r), u.c(col, 0, 'gloss'), bone, R, 10., 3); rb = u.c(ribbon, 0, 'cloth')
    brick(u, p, A(r * 1.03, r * 1.03, r * .2), rb, bone, R, 10., 2); brick(u, p, A(r * .2, r * 1.03, r * 1.03), rb, bone, R, 10., 2)
    if bow: [u.m.mesh(pillow([(0, .1), (.5, .5), (.75, .2), (.5, -.1), (0, -.1)], .14, .14), rb, bone, p + R @ A(0, r * 1.1, 0), R @ ry(e * pi / 2 + .4), r) for e in range(4)]; ball(u, p + R @ A(0, r * 1.18, 0), r * .2, rb, bone, n=1)


def hat_santa(u, s, col, col2):
    p, n = u.head_hit(0, 88); b = u.m.bone('top', p, u.head_bone); W = u.hr[0] * s; R = frame(norm(u.head_up - u.head_f * .1), u.head_f); T = p - u.head_up * .06 * W; c1, c2 = u.c(col or '#d8202a', 0, 'cloth'), u.c(col2 or '#ffffff', 0, 'fur')
    u.m.mesh(tube([(0, -.05 * W, 0), (.05 * W, W * .55, -.05 * W), (.4 * W, W * 1.0, -.1 * W), (1.0 * W, W * .85, -.05 * W), (1.25 * W, W * .35, .02 * W)], lambda t: W * .86 * (1 - t) ** .95 + .02, 14, 16), c1, b, T, R)
    for i in range(14): t = tau * i / 14; ball(u, T + R @ A(math.sin(t) * W * .82, .02 * W, math.cos(t) * W * .82), .2 * W, c2, b, n=2)
    ball(u, T + R @ A(1.27 * W, .25 * W, .03 * W), .24 * W, c2, b, n=3)


def hat_treestar(u, s, col, col2):
    p, n = u.head_hit(0, 88); b = u.m.bone('top', p, u.head_bone); W = u.hr[0] * s; o = p + u.head_up * W * .62; star(u, o, W * .72, u.c(col or '#ffd84a'), b, frame(u.head_up, u.head_f), True); rod(u, p - u.head_up * .05, p + u.head_up * W * .2, .05 * W, u.c('#e8b03a', 0, 'metal'), b)
    for i in range(8): t = tau * i / 8 + .2; d = u.head_up * math.cos(t) + np.cross(u.head_up, u.head_f) * math.sin(t); u.m.mesh(spike(.24 * W, .035 * W, 4, 2), u.c('#fff6c8'), b, o + d * W * .85, frame(d), glow=True)


def horn_candy(u, kind, s, col, col2):
    k = u.hr[0] / .5 * s * (1 + .3 * u.a); up, f = u.head_up, u.head_f
    for sd, S in SIDES:
        p, n = K._root(u, 26 * sd, 56); X = A(sd, 0, 0); P = [p, p + (up * .3 + X * .08) * k, p + (up * .56 + X * .14) * k, p + (up * .7 + X * .3) * k, p + (up * .58 + X * .43) * k, p + (up * .45 + X * .42) * k]
        twist_tube(u, P, .058 * k, col or '#ffffff', col2 or '#e0242e', u.head_bone, 5)


def p_houseroof(u, kind, s, col, col2):
    """gabled roof on a living house (plan block): snowy icing, sweets along the ridge, a smoking chimney"""
    bc, S_ = u.box; b = u.m.bone('top', bc + A(0, S_[1], 0), 'chest'); w, h, d = S_; k = u.k * s; T = bc + A(0, h * .92, 0); H_ = w * 1.05 * s; wd = u.c(col or '#8a4a22', 0, 'cloth'); ic = u.c(col2 or '#fff8f0', 0, 'gloss')
    V = np.array([(-w * 1.02, 0, d * .98), (w * 1.02, 0, d * .98), (0, H_, d * .98), (-w * 1.02, 0, -d * .98), (w * 1.02, 0, -d * .98), (0, H_, -d * .98)]); F = np.array([(0, 1, 2), (3, 5, 4), (0, 3, 4), (0, 4, 1), (0, 2, 5), (0, 5, 3), (1, 4, 5), (1, 5, 2)]); u.m.mesh(outward(V, F), u.skin, b, T, flat=True)
    L = math.hypot(w * 1.02, H_); ang = math.atan2(H_, w * 1.02)
    for sd in (1, -1):
        R = rz(-sd * ang) if sd > 0 else rz(ang); mid = T + A(sd * w * .56, H_ * .5 + .02, 0); brick(u, mid + A(sd * math.sin(ang), math.cos(ang), 0) * .035 * k, A(L * .58, .05 * k, d * 1.24), ic, b, R, 7., 4)
        for i in range(7):   # icing drips along the eaves and gables
            z = lerp(-1.12, 1.12, i / 6) * d; q = T + A(sd * w * 1.13, -.06 * k, z); ball(u, q, A(.055, .07 + .05 * (i % 3), .06) * k, ic, b, n=2)
        for i in range(5): t = .1 + .19 * i; q = T + A(sd * w * 1.05 * (1 - t), H_ * t + .02, d * 1.22); ball(u, q - A(0, .03 + .025 * (i % 2), 0) * k, A(.055, .06 + .03 * (i % 2), .04) * k, ic, b, n=2)
    for i in range(5): ball(u, T + A(0, H_ + .09 * k, lerp(-1., 1., i / 4) * d), A(.06, .07, .06) * k * 1.1, u.c(('#ff5a6a', '#ffd84a', '#5ad07a', '#5ab8ff', '#ff8ae0')[i], 0, 'gloss'), b, n=3)
    q = T + A(w * .55, H_ * .55, -d * .4); brick(u, q + A(0, .16, 0) * k, A(.09, .2, .09) * k, u.c('#c8402a', 0, 'stone'), b, None, 9.); ball(u, q + A(0, .36, 0) * k, A(.12, .05, .12) * k, ic, b, n=2)
    for i in range(3): ball(u, q + A(.03 * i, .5 + .15 * i, -.02 * i) * k, (.05 + .03 * i) * k, u.c('#ffffff'), u.m.bone('orbit3', q, b), n=2)


def p_housefront(u, kind, s, col, col2):
    """a door under the face, round windows, candy canes and gumdrops on the corners"""
    bc, S_ = u.box; w, h, d = S_; k = u.k * s
    for sd in (1, -1):
        twist_tube(u, [bc + A(sd * w * .98, -h * .98, d * 1.0), bc + A(sd * w * .98, 0, d * 1.02), bc + A(sd * w * .98, h * .9, d * 1.0)], .05 * k, '#ffffff', '#e0242e', 'chest', 6)
        for i in range(3): ball(u, bc + A(sd * w * 1.02, h * (.5 - .5 * i), -d * .1 + .0 * i), .07 * k, u.c(('#ff5a6a', '#5ad07a', '#ffd84a')[i], 0, 'gloss'), 'chest', n=3)
    ic = u.c('#fff8f0', 0, 'gloss')
    for i in range(9): ball(u, bc + A(lerp(-.95, .95, i / 8) * w, -h * .96 + .02 * (i % 2), d * 1.0), A(.07, .05, .05) * k, ic, 'chest', n=2)


def p_henlegs(u, kind, s, col, col2):
    """a hut on hen's legs: for plan block with legs: 0 and hover"""
    bc, S_ = u.box; y = bc[1] - S_[1]; c1 = u.c(col or '#ffb02a', 0, 'bone'); k = u.k * s * (1 + .25 * u.a); th = u.c(col2 or 'body_c', -.12, u.mat)
    for sd, S in SIDES:
        x = sd * S_[0] * .5; nm = u.m.bone('leg.' + S, (x, y + .05, 0), 'body'); lo = u.m.bone('shin.' + S, (x * 1.05, y * .5, -.08), nm); ball(u, (x, y, 0), A(.13, .13, .14) * k, th, nm, n=3); kn = A(x * 1.05, y * .5, -.09); an = A(x * 1.08, .05, .02)
        u.m.mesh(tube([(x, y - .02, 0), kn, an], [.055 * k, .042 * k, .042 * k], 7, 9), c1, nm)
        for ang in (-.6, 0, .6, pi): dd = A(math.sin(ang + sd * .1), 0, math.cos(ang + sd * .1)); L = .2 * k * (1 if ang < 3 else .6); u.m.mesh(tube([an, an + dd * L * .6 + A(0, .0, 0), an + dd * L - A(0, .025, 0)], [.045 * k, .038 * k, .02 * k], 6, 6), c1, nm)
        u.legsets.append((nm, None, 0, sd))


def p_aurora(u, kind, s, col, col2):
    """curtains of northern light behind the head"""
    b = u.m.bone('orbit2', u.head_c, 'body'); W = u.hr[0] * (1.6 + .5 * u.a) * s; o = u.head_c - FWD * (u.hr[2] * 1.0) + UP * u.hr[1] * .5
    for j, cc in enumerate((col or '#5affc8', col2 or '#b07aff', '#5ab8ff')[:2 + (u.a > .5)]):
        ts = np.linspace(-1.2, 1.2, 15); r = W * (1 + .2 * j); H_ = W * (.62 - .1 * j); G = []
        for v in np.linspace(0, 1, 5): G.append([o + A(math.sin(t) * r, math.cos(t) * r * .55 + H_ * v * (.75 + .25 * math.sin(t * 7 + j)), -.12 * j - .07 * math.sin(t * 6 + j * 2) - .1 * v) for t in ts])
        sl = u.c(cc); hi = u.c(cc, .35); V, F = sheet(G, .012); vv = np.tile(np.repeat(np.linspace(0, 1, 5), 15), 2); u.m.mesh((V, F), np.where(vv > .7, sl, hi), b, glow=True)


def p_snowcap(u, kind, s, col, col2):
    """snow lying on the head and along the back"""
    w = u.c(col or '#ffffff', 0, 'fur'); g = u.m.clay('snow', .05, 900); T, n = u.head_hit(0, 90); W = u.hr[0] * s; b = u.head_bone
    for x, z, r in ((0, 0, .5), (.38, .05, .36), (-.38, .02, .38), (.1, -.4, .4), (-.15, .3, .3)):
        q, _ = u.m.hit(u.head_c + u.head_R @ (A(x, .9, z) * u.hr) + u.head_up * .6, -u.head_up)
        if q is not None: g.ball(q, (r * W, .16 * W, r * W), b, w, .05)
    for q, nn, bo, *_ in u.back[1:]: g.ball(vec(q) - vec(nn) * .01, (.17 * u.k, .06 * u.k, .16 * u.k), bo, w, .05)


def p_icicles(u, kind, s, col, col2):
    """icicles hanging under the belly and chin"""
    a, b, r = u.bodyline; sl = u.c(col or '#c8f0ff', 0, 'gloss')
    for i in range(7):
        t = i / 6; x = (-1 if i % 2 else 1) * r * .45; at = lerp(vec(a), vec(b), t) + A(x, 0, 0); q, n = u.m.hit(at - UP * 1.2, UP, ['body'])
        if q is not None: u.m.mesh(spike((.14 + .08 * (i % 3)) * s * u.k, .035 * s * u.k, 6, 3), sl, bone_at(u, q), q + UP * .02, frame(-UP), flat=False)


def p_cubenose(u, kind, s, col, col2):
    q, n = u.head_hit(0, -4); k = u.k * s; R = frame(u.head_up, n); f = R @ FWD
    for i, r in enumerate((.075, .058, .04)): cubev(u, q + n * (.05 + .11 * i) * k, r * k, u.c(col or '#ff8a2a', -.08 * i, 'pixel'), u.head_bone, R)


def p_coalbuttons(u, kind, s, col, col2):
    for i, y in enumerate((.12, -.08, -.28)):
        q, n = u.m.hit(vec(u.chest) + UP * y * u.k + u.fwd * 1.4, -u.fwd, ['body'])
        if q is not None: cubev(u, q + n * .02, .042 * s * u.k, u.c(col or '#23202a', 0, 'pixel'), 'chest', frame(UP, n))


# ---------------------------------------------------------------- the rest of the year
GOLD_ = '#e8b83a'
HEART = [(0, -1.0), (.55, -.45), (.98, .08), (1.0, .5), (.72, .84), (.34, .82), (0, .5), (-.34, .82), (-.72, .84), (-1.0, .5), (-.98, .08), (-.55, -.45)]


def heart(u, p, r, slot, bone, R=np.eye(3), glow=False): u.m.mesh(pillow([(x * r, y * r) for x, y in HEART], r * .42, r * .3), slot, bone, vec(p), R, glow=glow)


def clover(u, p, r, slot, bone, R=np.eye(3), n=4):
    for i in range(n): t = tau * i / n + pi / n; heart(u, vec(p) + R @ A(math.sin(t) * r * .62, math.cos(t) * r * .62, 0), r * .44, slot, bone, R @ rz(-t))
    rod(u, vec(p), vec(p) + R @ A(r * .25, -r * 1.35, 0), r * .07, slot, bone, 5)


def topper(u, s):
    """(middle of the head's top, its bone, hat size, frame)"""
    p, n = u.head_hit(0, 88); return p, u.m.bone('top', p, u.head_bone), u.hr[0] * s, frame(norm(u.head_up - u.head_f * .08), u.head_f)


def chest_front(u, y=0.):
    q, n = u.m.hit(vec(u.chest) + UP * y * u.k + u.fwd * 1.6, -u.fwd, ['body'])
    return (vec(u.chest) + u.fwd * u.girth, vec(u.fwd)) if q is None else (q, norm(n * .4 + u.fwd))


def p_floats(u, kind, s, col, col2):
    b = orbit_bone(u); n = {'lanterns': 3, 'confetti': 16, 'petals': 12, 'eggs': 5}.get(kind, 6); r = .11 * s
    CF = ('#ff5a6a', '#ffd84a', '#5ad07a', '#5ab8ff', '#c08aff')
    H_ = u.head_c[1] + u.hr[1]
    for i, p in enumerate(floaters(u, n, 1.35, H_ * .16, H_ * 1.02)):
        R = frame(UP, norm(p * A(1, 0, 1) + A(0, 0, .3))) @ rz(math.sin(i * 2.1) * .5)
        if kind == 'hearts': heart(u, p, r * (1 + .25 * (i % 2)), u.c(col or '#ff5a8a', .12 * (i % 2)), b, R, True)
        elif kind == 'clovers': clover(u, p, r * 1.15, u.c(col or '#3ac85a', .1 * (i % 2), 'leaf'), b, R)
        elif kind == 'petals': u.m.mesh(pillow([(0, -.06), (.05, 0), (.035, .07), (0, .05), (-.035, .07), (-.05, 0)], .012, .03), u.c(col or '#ff9ac0', .14 * (i % 3)), b, p, R @ rx(i) @ rz(i * 1.3), s)
        elif kind == 'confetti': u.m.mesh(pillow([(-.03, -.05), (.03, -.05), (.03, .05), (-.03, .05)], .01, .03), u.c(col or CF[i % 5]), b, p, rx(i * 1.1) @ rz(i * 1.7), s * 1.1, glow=True)
        elif kind == 'eggs': egg(u, p, r * .9, b, i, R)
        elif kind == 'candies':
            cc = u.c(CF[i % 5], 0, 'gloss'); ball(u, p, A(r * .75, r * .6, r * .6), cc, b, R, n=2)
            for e in (1, -1): u.m.mesh(pillow([(0, 0), (.7, .45), (.55, 0), (.7, -.45)], .12, .3), u.c(CF[i % 5], .3, 'gloss'), b, p + R @ A(e * r * .7, 0, 0), R @ np.diag([e, 1., 1.]), r)
        elif kind == 'lanterns':
            q = p + UP * .1; lan(u, q, r * 1.5, b, col or '#e0282e', col2)


def lan(u, q, r, b, col='#e0282e', col2=None):
    """a round paper lantern with a tassel"""
    q = vec(q); V, F = grid_sphere(4); rib = u.c(col, -.18); u.m.mesh((V, F), u.c(col), b, q, None, A(r, r * .85, r), glow=True); go = u.c(col2 or GOLD_, 0, 'metal')
    for y in (.8, -.8): ball(u, q + A(0, y * r, 0), A(r * .5, r * .14, r * .5), go, b, n=2)
    rod(u, q - A(0, r * .85, 0), q - A(0, r * 1.7, 0), r * .12, go, b, 5, r * .2)
    for y in (-.4, 0, .4): hoop(u, q + A(0, y * r, 0), r * math.sqrt(1 - (y / .95) ** 2) * 1.0, r * .035, rib, b, None, 16, 4)


def egg(u, p, r, b, i=0, R=np.eye(3), cols=('#ff8ac0', '#7ad0ff', '#ffe05a', '#a0e07a', '#c09aff')):
    V, F = grid_sphere(4); V = V * np.stack([1 - .16 * V[:, 1], np.full(len(V), 1.28), 1 - .16 * V[:, 1]], 1); a, w = u.c(cols[i % len(cols)], 0, 'gloss'), u.c(cols[(i + 2) % len(cols)], .1, 'gloss')
    u.m.mesh((V, F), lambda P: np.where(np.abs(P[:, 1] - .12 * np.sign(np.sin(np.arctan2(P[:, 0], P[:, 2]) * 6)) ) < .3, w, a), b, vec(p), R, r)


def p_clockface(u, kind, s, col, col2):
    q, n = chest_front(u, .02); R = frame(UP, n); r = .3 * s * u.k; b = 'chest'; q = q - n * .03
    u.m.mesh(lathe([(0, .055), (.92, .055), (.98, .1), (1.08, .1), (1.12, 0), (0, -.1)], 26), lambda V: np.where(np.hypot(V[:, 0], V[:, 2]) > .95, u.c(col or GOLD_, 0, 'metal'), u.c(col2 or '#fff6e0', 0, 'gloss')), b, q, R @ rx(pi / 2), r)
    ink = u.c('#2a2030'); f = q + n * .075 * r / .3 * .3
    for i in range(12): t = tau * i / 12; d = R @ A(math.sin(t), math.cos(t), 0); rod(u, f + d * r * .72, f + d * r * (.88 if i % 3 else .9), r * (.03 if i % 3 else .055), ink, b, 4)
    for t, L, w in ((-.42, .45, .055), (-.08, .68, .04)): d = R @ A(math.sin(t), math.cos(t), 0); rod(u, f + n * .01, f + n * .01 + d * r * L, r * w, ink, b, 5, r * w * .5)
    ball(u, f + n * .012, r * .08, u.c(col or GOLD_, 0, 'metal'), b, n=2)


DIG = {'3': '111001011001111', '2': '111001111100111', '1': '010110010010111', '0': '111101101101111', '7': '111001001010010'}


def p_digit(u, kind, s, col, col2):
    q, n = (vec(u.box[0]) + A(0, -u.box[1][1] * .42, u.box[1][2] + .02), FWD) if hasattr(u, 'box') else chest_front(u, -.05); R = frame(UP, n); k = .05 * s * u.k
    for j, D in enumerate(str(kind)):
        for i, bit in enumerate(DIG[D]):
            if bit == '1': cubev(u, q + R @ (A((i % 3 - 1) * 2 + (j - (len(kind) - 1) / 2) * 7, (2 - i // 3) * 2, .2) * k), k * .98, u.c(col or 'extra', 0), 'chest', R, glow=True)


def p_reel(u, kind, s, col, col2):
    """three slot machine windows with lucky signs"""
    bc, S_ = u.box; y = -S_[1] * .5; z = S_[2] + .01; w = S_[0] * .25
    brick(u, bc + A(0, y, z), A(S_[0] * .86, w * 1.25, .03), u.c(col or GOLD_, 0, 'metal'), 'chest', None, 8.)
    for i in range(3):
        q = bc + A((i - 1) * w * 2.15, y, z + .03); brick(u, q, A(w * .92, w * 1.02, .015), u.c('#ffffff', 0, 'gloss'), 'chest', None, 8., 2)
        if i == 1: heart(u, q + FWD * .02, w * .5, u.c('#e8304a', 0, 'gloss'), 'chest')
        else: clover(u, q + FWD * .025, w * .62, u.c('#2aa84a', 0, 'leaf'), 'chest')
    q = bc + A(S_[0] * 1.0, .02, 0); rod(u, q, q + A(.14, .02, 0), .03, u.c('#8a94a8', 0, 'metal'), 'chest'); rod(u, q + A(.14, .02, 0), q + A(.16, .34, .05), .028, u.c('#8a94a8', 0, 'metal'), 'chest'); ball(u, q + A(.16, .38, .06), .07, u.c('#e8304a', 0, 'gloss'), 'chest')


def p_liondance(u, kind, s, col, col2):
    """rows of silk fringe round the face, a pompom and big gold brows"""
    b = u.head_bone; hr = u.hr; c1, c2, c3 = u.c(col or 'accent', 0, 'cloth'), u.c(col2 or 'extra', 0, 'cloth'), u.c('#ffffff', 0, 'fur')
    for j, (z, r, cc) in enumerate(((.12, 1.08, c3), (-.12, 1.24, c1), (-.38, 1.36, c2), (-.62, 1.3, c1))):
        n = 18 + 2 * j
        for i in range(n):
            t = tau * (i + .5 * (j % 2)) / n; d = A(math.sin(t), math.cos(t), 0)
            if d[1] < -.75 and j == 0: continue
            p = u.head_c + u.head_R @ (d * hr * A(1, 1, 1) * .92 + A(0, 0, hr[2] * z)); L = .2 * s * u.k * (1 + .12 * j) * (1 + .25 * u.a)
            u.m.mesh(pillow(leaf2(.055 * u.k * s ** .5, L), .02, .07), cc, b, p, frame(norm(u.head_R @ (d + A(0, 0, -.25 - .15 * j))), u.head_R @ A(0, 0, 1)))
    T, tb, W, R = topper(u, 1.); ball(u, T + u.head_up * W * .2 + u.head_f * W * .3, W * .24, u.c('#e0282e', 0, 'fur'), b, n=3)
    for e in (1, -1):
        q, n = u.head_hit(e * 24, 36); [ball(u, q + n * .02 + u.head_R @ A(e * (.05 * i - .05), .03 * (i % 2), 0) * u.k, .05 * u.k, u.c('#ffffff' if i % 2 else col2 or 'extra', 0, 'fur'), b, n=2) for i in range(4)]


def p_firecrackers(u, kind, s, col, col2):
    b = 'chest'; k = u.k * s
    for sd in (1, -1):
        q, n = body_hit(u, A(sd * .9, .45, .6)); q = vec(u.chest) + A(sd * u.girth, 0, u.girth * .4) if q is None else q
        cd = u.c(GOLD_); P0 = q + UP * .06; rod(u, P0, P0 - UP * .5 * k, .012 * k, cd, b, 4)
        for i in range(5):
            for e in (1, -1): o = P0 - UP * (.06 + .1 * i) * k + A(e * .05, 0, .02) * k; rod(u, o + A(0, .045, 0) * k, o - A(-e * .02, .045, 0) * k, .028 * k, u.c('#e0282e', .1 * (i % 2), 'gloss'), b, 7); ball(u, o + A(0, .05, 0) * k, .02 * k, cd, b, n=1)
    flame(u, b, P0 - UP * .54 * k, -UP, .14 * k, .05 * k)


def p_heartmark(u, kind, s, col, col2): q, n = chest_front(u, .04); heart(u, q + n * .015, .17 * s * u.k, u.c(col or '#ff4a7a', 0, 'gloss'), 'chest', frame(UP, n), kind == 'glow')


def p_pixheart(u, kind, s, col, col2):
    """a big heart of cubes: the block is its middle, the cubes its edge"""
    bc, S_ = u.box; rows = ('0110110', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'); w = S_[0] * 2.3 * s / 7; me = u.c(col or 'body_c', 0, 'pixel'); hi = u.c('#ffffff', 0, 'pixel'); lo = u.c(col or 'body_c', -.22, 'pixel')
    for y, r in enumerate(rows):
        for x, v in enumerate(r):
            if v == '1' and (y in (0, 4, 5, 6) or x in (0, 6)): cubev(u, bc + A((x - 3) * w, (2.6 - y) * w, 0), A(w * .5, w * .5, S_[2] * .98), hi if (x, y) == (1, 0) else lo if x == 6 or y > 4 else me, 'chest')


def p_eggshell(u, kind, s, col, col2):
    """sits in the lower half of a painted egg"""
    a, b_, r = u.bodyline; lo = min(vec(a)[1], vec(b_)[1]); W = max(r, u.girth) * 1.34 * s; o = A(0, max(.0, lo - r * 1.25), vec(a)[2] * .5 + vec(b_)[2] * .5); H_ = W * 1.02; n = 28
    prof = [(.0, 0), (.42, .02), (.74, .16), (.94, .42), (1.0, .72), (.99, 1.0)]; G = []
    for x, y in prof: G.append([o + A(math.sin(t) * x * W, y * H_ + (.11 * H_ * (1 if i % 2 else -1) if y > .9 else 0), math.cos(t) * x * W) for i, t in enumerate(np.linspace(0, tau, n + 1))])
    V, F = sheet(G, .035); base, b1, b2 = u.c(col or 'accent', 0, 'gloss'), u.c(col2 or 'extra', 0, 'gloss'), u.c('#ffffff', 0, 'gloss'); yy = (V[:, 1] - o[1]) / H_; th = np.arctan2(V[:, 0], V[:, 2]); zig = .5 + .05 * np.sign(np.sin(th * 8))
    u.m.mesh((V, F), np.where(np.abs(yy - zig) < .09, b2, np.where(np.abs(yy - .78) < .07, b1, np.where(np.abs(yy - .22) < .06, b1, base))), 'body')


def hat_eggtop(u, s, col, col2):
    T, b, W, R = topper(u, s); r = W * .98; n = 24; G = []; o = T - u.head_up * W * .32
    for x, y in ((1.0, 0), (.95, .32), (.72, .66), (.4, .86), (.02, .94)): G.append([o + R @ A(math.sin(t) * x * r, y * r + (.13 * r * (1 if i % 2 else -1) if y == 0 else 0), math.cos(t) * x * r) for i, t in enumerate(np.linspace(0, tau, n + 1))])
    V, F = sheet(G, .035); L = (V - o) @ R; base, b1 = u.c(col or 'accent', 0, 'gloss'), u.c(col2 or 'extra', 0, 'gloss'); u.m.mesh((V, F), np.where(np.abs(L[:, 1] / r - .42) < .1, b1, base), b)


def p_floatring(u, kind, s, col, col2):
    a, b_, r = u.bodyline; at = getattr(u, 'waist', None); o = vec(at[0]) if at is not None else (vec(a) + vec(b_)) / 2; W = max(r, u.girth) * 1.12 * s; V, F = tube([(math.sin(t) * W, 0, math.cos(t) * W) for t in np.linspace(0, tau, 25)[:-1]], .13 * u.k * s, 10, 40, closed=True)
    th = np.arctan2(V[:, 0], V[:, 2]); u.m.mesh((V, F), np.where(np.floor((th / tau + .5) * 10) % 2 == 0, u.c(col or '#ff5a6a', 0, 'gloss'), u.c(col2 or '#ffffff', 0, 'gloss')), 'body', o)


def p_surfboard(u, kind, s, col, col2):
    q, n = body_hit(u, A(.0, .25, -1)); q = vec(u.chest) - FWD * u.girth if q is None else q; k = u.k * s; pts = [(math.sin(pi * t) ** .75 * .2 * e, (t - .5) * 1.7) for e, ts in ((1, np.linspace(0, 1, 13)), (-1, np.linspace(1, 0, 13)[1:-1])) for t in ts]; V, F = pillow([(x * k, y * k) for x, y in pts], .05 * k, .06 * k); m, st = u.c(col or '#ffd84a', 0, 'gloss'), u.c(col2 or '#ff5a4a', 0, 'gloss')
    u.m.mesh((V, F), np.where((np.abs(V[:, 0]) < .035 * k) | (np.abs(V[:, 1] / k - .3) < .07), st, m), 'chest', q - FWD * .1 * k + UP * .1, rz(.5) @ rx(.08))
    u.m.mesh(spike(.16 * k, .05 * k, 6, 3, flat=.3), st, 'chest', q - FWD * .13 * k + rz(.5) @ A(0, -.6 * k, 0), rx(-pi / 2))


def p_smore(u, kind, s, col, col2):
    """graham crackers above and below, chocolate and a toasted marshmallow in between (the marshmallow is the body)"""
    bc, S_ = u.box; w, h, d = S_; cr = u.c(col or '#c8843c', 0, 'cloth'); ch = u.c(col2 or '#4a2416', 0, 'gloss'); dt = u.c(col or '#c8843c', -.3, 'cloth')
    for y, bn in ((-h * 1.12, 'chest'), (h * 1.18, 'chest')):
        brick(u, bc + A(0, y, 0), A(w * 1.24, .075, d * 1.24), cr, bn, None, 9., 4)
        for i in range(-1, 2):
            for e in (-1, 1): ball(u, bc + A(i * w * .6, y + (0 if y < 0 else .02), e * d * 1.22), .026, dt, bn, n=1)
    brick(u, bc + A(0, h * .98, 0), A(w * 1.16, .05, d * 1.16), ch, 'chest', None, 9., 3)
    for i, x in enumerate((-.85, -.35, .2, .75)): ball(u, bc + A(x * w, h * (.86 - .1 * (i % 2)), d * 1.08), A(.06, .1 + .05 * (i % 2), .05), ch, 'chest', n=2)


def p_icecone(u, kind, s, col, col2):
    bc, S_ = u.box; r = S_[0] * 1.02; y1 = bc[1] - S_[1] * .68; a, b_ = u.c(col or '#e0a050', 0, 'cloth'), u.c(col or '#e0a050', -.22, 'cloth'); V, F = lathe([(.02, .02), (.3, .28), (.62, .6), (1.0, 1.0), (1.08, 1.02), (1.08, 1.12), (.9, 1.12), (0, 1.05)], 26); th = np.arctan2(V[:, 0], V[:, 2]) / tau * 9
    f = lambda P: np.where((np.abs(((np.arctan2(P[:, 0], P[:, 2]) / tau * 9 + P[:, 1] * 4) % 1) - .5) > .38) | (np.abs(((np.arctan2(P[:, 0], P[:, 2]) / tau * 9 - P[:, 1] * 4) % 1) - .5) > .38), b_, a)
    u.m.mesh((V * A(1, 1, 1), F), f, 'body', A(0, .0, 0), None, A(r, y1 / 1.05, r))


def p_sauce(u, kind, s, col, col2):
    sl = u.c(col or '#5a2a1a', 0, 'gloss'); g = u.m.clay('sauce', .045, 1100); b = u.head_bone
    for i in range(16):
        t = tau * i / 16
        for el in (1.35, 1.1, .9, .78 - .16 * (i % 3)):
            d = u.head_R @ A(math.sin(t) * math.cos(el), math.sin(el), math.cos(t) * math.cos(el)); q, _ = u.m.hit(u.head_c + d * 1.6, -d, ['body'])
            if q is not None: g.ball(q, (.13 * u.k * s, .13 * u.k * s, .1 * u.k), b, sl, .1)
    T, n = u.m.hit(u.head_c + u.head_up * 1.6, -u.head_up, ['body']); g.ball(T, (.3 * u.hr[0], .06, .3 * u.hr[0]), b, sl, .06)
    CF = ('#ff5a6a', '#ffd84a', '#5ad07a', '#5ab8ff', '#ffffff')
    for i in range(11): d = u.head_R @ norm(A(math.sin(i * 2.4) * .75, .85, math.cos(i * 2.4) * .6)); q, nn = u.m.hit(u.head_c + d * 1.6, -d, ['body', 'sauce']); q is not None and rod(u, q + nn * .02 - UP * .02, q + nn * .02 + norm(A(math.sin(i), .2, math.cos(i))) * .07, .014, u.c(CF[i % 5], 0, 'gloss'), b, 5)


def p_candywrap(u, kind, s, col, col2):
    bc, S_ = u.box; b1, b2 = u.c(col or 'accent', 0, 'gloss'), u.c(col2 or '#ffffff', 0, 'gloss'); k = S_[1] * s
    for e in (1, -1):
        o = bc + A(e * S_[0] * .98, 0, 0)
        for i in range(9): t = tau * i / 9; d = A(0, math.sin(t), math.cos(t)); u.m.mesh(pillow([(-.02, 0), (.02, 0), (.2, .62), (.07, .74), (-.07, .7), (-.2, .6)], .025, .1), b1 if i % 2 else b2, 'chest', o + d * k * .1, frame(norm(A(e * 1.1, 0, 0) + d * .75), d), k)
        hoop(u, o + A(e * .03, 0, 0), k * .2, .03, b2, 'chest', rz(pi / 2), 14, 5)


def p_husks(u, kind, s, col, col2):
    at = A(0, u.topy * .06, 0); W = u.girth
    for r_, n, L in ((1.05, 7, .62), (.95, 6, .82)):
        for i in range(n): t = tau * (i + (.5 if r_ < 1 else 0)) / n; leaf(u, 'body', at + A(math.sin(t) * W * r_, .02, math.cos(t) * W * r_), norm(A(math.sin(t) * .42, 1, math.cos(t) * .42)), L * s * u.k * (1 + .25 * u.a) * (.55 if math.cos(t) > .5 else 1), .15 * s * u.k, u.c(col or 'accent', .12 * (i % 2) - (.1 if r_ < 1 else 0), 'leaf'), A(math.sin(t), .1, math.cos(t)), curl=-.12)


def p_flowermane(u, kind, s, col, col2):
    b = u.head_bone; hr = u.hr
    for j, (n, r, z, cc) in enumerate(((13, .95, -.05, col or 'accent'), (13, .98, -.28, col2 or 'extra'), (11, .9, -.5, col or 'accent'))):
        for i in range(n): t = tau * (i + .5 * (j % 2)) / n; d = A(math.sin(t), math.cos(t), 0); p = u.head_c + u.head_R @ (d * hr * r * .9 + A(0, 0, hr[2] * z)); L = (.27 + .05 * j) * s * u.k * (1 + .3 * u.a); u.m.mesh(pillow([(0, 0), (.09 * u.k * s, L * .45), (.075 * u.k * s, L * .85), (.02 * s, L * .78), (-.02 * s, L), (-.075 * u.k * s, L * .85), (-.09 * u.k * s, L * .45)], .02, .08), u.c(cc, .08 * (i % 2), 'leaf'), b, p, frame(norm(u.head_R @ (d + A(0, 0, -.1 - .25 * j))), u.head_R @ FWD))


def p_cornucopia(u, kind, s, col, col2):
    """a woven horn of plenty on the back, spilling fruit"""
    q, n = body_hit(u, A(0, .85, -.6)); q = vec(u.chest) - FWD * u.girth if q is None else q; k = u.k * s * .82 * (1 + .1 * u.a); q = q + A(0, .04, -.2) * k; w1, w2 = u.c(col or '#c8843c', 0, 'wood'), u.c(col or '#c8843c', -.24, 'wood'); b = u.m.bone('horn', q, 'chest')
    P = [q + A(0, .22, .24) * k, q + A(0, .26, .0) * k, q + A(0, .24, -.32) * k, q + A(0, .34, -.62) * k, q + A(0, .6, -.72) * k, q + A(0, .7, -.52) * k]; C = curve(P, 50); V, F = tube(P, lambda t: (.36 * (1 - t) ** .8 + .03) * k, 16, 30); i = np.argmin(((V[:, None] - C[None]) ** 2).sum(2), 1); an = np.arctan2(V[:, 0], V[:, 1] - C[i][:, 1]); u.m.mesh((V, F), np.where((np.floor(i / 3.2) + np.floor(an / tau * 14)) % 2 == 0, w1, w2), b)
    hoop(u, q + A(0, .22, .24) * k, .36 * k, .045 * k, w2, b, rx(pi / 2 + .1), 22, 6); m = q + A(0, .2, .27) * k
    for j, (x, y, r, cc) in enumerate(((-.17, .1, .13, '#d8303a'), (.12, .16, .14, '#e8862a'), (.2, -.08, .11, '#7ab83a'), (-.05, -.1, .14, '#ffb82a'), (-.24, -.09, .1, '#7a3a8a'), (.02, .05, .12, '#c8402a'))): ball(u, m + A(x, y, .05 + .03 * (j % 2)) * k, r * k, u.c(cc, 0, 'gloss'), b, n=3); rod(u, m + A(x, y + r * .9, .06) * k, m + A(x + .02, y + r * 1.4, .07) * k, .014 * k, u.c('#5a3a22', 0, 'wood'), b, 5)
    for e in (1, -1): leaf(u, b, m + A(e * .26, .02, .04) * k, norm(A(e, .5, .3)), .26 * k, .09 * k, u.c('#4a9a3a', 0, 'leaf'), FWD)


def p_turkeyfan(u, kind, s, col, col2):
    """a big upright fan of tail feathers behind the body"""
    o = vec(u.tail_base[0] if isinstance(u.tail_base, tuple) else u.tail_base) + A(0, .1, .02); b = u.m.bone('fan', o, 'body'); k = u.k * s; a, e, w = u.c(col or 'accent', 0, 'feather'), u.c(col2 or 'extra', 0, 'feather'), u.c('#fff0d0', 0, 'feather')
    for j, (n, L, z) in enumerate(((11, .95, -.06), (9, .68, .0))):
        for i in range(n):
            t = lerp(-1.75, 1.75, i / (n - 1)); d = norm(A(math.sin(t), math.cos(t) * .95 + .1, -.32)); V, F = pillow(leaf2(.13 * k * (1 if j == 0 else .85), L * k, 9, .55), .018, .06); y = V[:, 1] / (L * k)
            u.m.mesh((V, F), np.where(y > .88, w, np.where(y > .68, e, np.where(y > .58, w, a if j == 0 else u.c(col or 'accent', -.18, 'feather')))), b, o + A(0, 0, z * k), frame(d, A(0, .25, 1)))


def p_strawtufts(u, kind, s, col, col2):
    sl = [u.c(col or '#e8c050', x, 'cloth') for x in (0, .14, -.14)]; at, ax = u.neck
    for i, (q, d) in enumerate(ring_hits(u, at, ax, 18, -.02)): u.m.mesh(spike(.2 * s * u.k, .035 * u.k, 5, 2, .3), sl[i % 3], u.neck_bone, q, frame(norm(d - UP * (.5 if i % 2 else .1))))
    for S in 'LR':
        if not hasattr(u, 'hand' + S): continue
        h, d, b, r = getattr(u, 'hand' + S)
        for i in range(7): t = tau * i / 7; e1 = norm(np.cross(vec(d), A(.1, .3, 1))); e2 = np.cross(vec(d), e1); v = norm(e1 * math.cos(t) + e2 * math.sin(t) + vec(d) * .9); u.m.mesh(spike(.2 * s * u.k, .03 * u.k, 5, 2, .3), sl[i % 3], b, vec(h) - vec(d) * r * .6, frame(v))


def p_brewpot(u, kind, s, col, col2):
    """sits in a bubbling cauldron (plan block with legs: 0 and hover)"""
    bc, S_ = u.box; r = S_[0] * 1.3 * s; y1 = bc[1] - S_[1] * .3; me = u.c(col or '#3a3444', 0, 'metal'); go = u.c(col2 or '#7af0a0')
    u.m.mesh(lathe([(0, .02), (.55, .06), (.95, .35), (1.0, .62), (.86, .92), (.98, 1.0), (.96, 1.07), (.84, 1.04), (.8, .95), (0, .95)], 26), me, 'body', A(0, .06, 0), None, A(r, y1 / 1.05, r)); o = A(0, .06 + y1 * .93, 0)
    for i in range(11): t = tau * i / 11; ball(u, o + A(math.sin(t) * r * .68, .02, math.cos(t) * r * .68), A(.1, .05 + .03 * (i % 2), .1), go, 'body', n=2, glow=True)
    for e in (1, -1): hoop(u, A(e * r * 1.0, .06 + y1 * .6, 0), .09, .022, me, 'body', rx(pi / 2), 14, 5)
    for t in (.5, 2.6, 4.7): ball(u, A(math.sin(t) * r * .5, .05, math.cos(t) * r * .5), A(.08, .08, .08), me, 'body', n=2)
    for t in (1.0, 5.6): u.m.mesh(tube([o + A(math.sin(t) * r * .95, .03, math.cos(t) * r * .95), o + A(math.sin(t) * r * 1.04, -.1, math.cos(t) * r * 1.04), o + A(math.sin(t) * r * 1.05, -.26, math.cos(t) * r * 1.05)], [.05, .05, .03], 6, 6), go, 'body', glow=True)


# ---- hats
def hat_party(u, s, col, col2):
    T, b, W, R = topper(u, s); H_ = W * 1.75; c1, c2 = u.c(col or 'accent', 0, 'gloss'), u.c(col2 or 'extra', 0, 'gloss'); V, F = lathe([(0, 0), (W * .62, -.03), (W * .6, 0), (W * .3, H_ * .5), (W * .03, H_)], 22)
    u.m.mesh((V, F), lambda P: np.where(np.floor((P[:, 1] / H_ * 3 + np.arctan2(P[:, 0], P[:, 2]) / tau) * 2) % 2 == 0, c1, c2), b, T - u.head_up * .04, R); q = T + R @ A(0, H_, 0)
    for i in range(7): t = i * 2.4; ball(u, q + A(math.sin(t) * .07, .05 * math.cos(i), math.cos(t) * .07) * W / .4, .07 * W / .4, u.c(('#ffd84a', '#ffffff')[i % 2], 0, 'fur'), b, n=2)


def hat_heartband(u, s, col, col2):
    T, b, W, R = topper(u, s)
    for e in (1, -1):
        p, n = u.head_hit(e * 22, 62); q = p + (u.head_up * .75 + A(e * .35, 0, 0)) * W; u.m.mesh(tube([p, p + (u.head_up * .35 + A(e * .02, 0, .08)) * W, q], .022 * u.k, 6, 12), u.c('#ffffff', 0, 'metal'), b); heart(u, q + UP * W * .15, W * .3, u.c(col or '#ff4a7a', 0, 'gloss'), b, frame(norm(UP + A(e * .25, 0, 0)), u.head_f))


def hat_leprechaun(u, s, col, col2):
    T, b, W, R = topper(u, s); g = u.c(col or '#2a9a4a', 0, 'cloth'); o = T - u.head_up * W * .05; u.m.mesh(lathe([(0, .02), (W * 1.2, .05 * W), (W * 1.24, 0), (0, -.03)], 24), g, b, o, R); u.m.mesh(lathe([(W * .78, 0), (W * .66, W * .85), (W * .62, W * .92), (0, W * .92)], 22), g, b, o, R)
    hoop(u, o + R @ A(0, W * .16, 0), W * .77, W * .1, u.c('#23202a', 0, 'cloth'), b, R, 24, 6); f = o + R @ A(0, W * .17, W * .86)
    for d in (A(1, 0, 0), A(-1, 0, 0), A(0, 1, 0), A(0, -1, 0)): brick(u, f + R @ (d * W * .16), A(.045 if d[0] else .2, .2 if d[0] else .045, .04) * W, u.c(GOLD_, 0, 'metal'), b, R, 8., 2)
    clover(u, o + R @ A(W * .55, W * .6, W * .5), W * .3, u.c('#6ae07a', 0, 'leaf'), b, R @ ry(.6))


def hat_cherry(u, s, col, col2): T, b, W, R = topper(u, s); q = T + R @ A(0, W * .22, 0); ball(u, q, W * .3, u.c(col or '#e0182e', 0, 'gloss'), b, n=4); u.m.mesh(tube([q + A(0, W * .25, 0), q + A(.05, W * .6, 0), q + A(.18, W * .85, 0)], W * .035, 6, 10), u.c('#4a8a3a', 0, 'leaf'), b)
def hat_cork(u, s, col, col2):
    T, b, W, R = topper(u, s); u.m.mesh(lathe([(0, -.05), (W * .5, -.05), (W * .5, W * .22), (W * .58, W * .24), (W * .58, W * .34), (W * .42, W * .36), (0, W * .36)], 20), u.c(col2 or 'belly', .1, 'gloss'), b, T, R); u.m.mesh(lathe([(0, W * .3), (W * .38, W * .3), (W * .46, W * .78), (W * .42, W * .84), (0, W * .84)], 18), u.c(col or '#c89058', 0, 'wood'), b, T, R)
def hat_fuse(u, s, col, col2):
    T, b, W, R = topper(u, s); u.m.mesh(lathe([(0, 0), (W * .34, 0), (W * .34, W * .22), (0, W * .22)], 18), u.c('#4a4a5a', 0, 'metal'), b, T - u.head_up * .02, R); P = [T + R @ A(0, W * .2, 0), T + R @ A(0, W * .5, 0), T + R @ A(W * .25, W * .75, 0), T + R @ A(W * .5, W * .66, 0)]; u.m.mesh(tube(P, W * .06, 7, 14), u.c('#e8d8b0', 0, 'cloth'), b); flame(u, b, P[-1], norm(A(.5, 1, 0)), W * .55, W * .17)
    for i in range(6): d = norm(A(math.sin(i * 1.05), math.cos(i * 1.05), .3 * (-1) ** i)); u.m.mesh(spike(.3 * W, .03 * W, 4, 2), u.c('#ffe14a'), b, P[-1] + d * W * .2, frame(d), glow=True)
def hat_liberty(u, s, col, col2):
    T, b, W, R = topper(u, s); m = u.c(col or '#6ac0a8', 0, 'metal'); o = T - u.head_up * W * .2; hoop(u, o, W * .82, W * .11, m, b, R, 26, 7)
    for i in range(7): t = lerp(-1.35, 1.35, i / 6); d = R @ norm(A(math.sin(t), .75, math.cos(t) * .55)); u.m.mesh(spike(W * 1.05, W * .1, 6, 3), m, b, o + R @ A(math.sin(t) * W * .8, 0, math.cos(t) * W * .8), frame(d))
def hat_straw(u, s, col, col2):
    T, b, W, R = topper(u, s); a, a2 = u.c(col or '#e0b850', 0, 'cloth'), u.c(col or '#e0b850', -.16, 'cloth'); o = T - u.head_up * W * .08; ringy = lambda P: np.where(np.floor(np.hypot(P[:, 0], P[:, 2]) / W * 9 + P[:, 1] / W * 7) % 2 == 0, a, a2)
    u.m.mesh(lathe([(0, .03 * W), (W * .8, .02), (W * 1.4, -.1 * W), (W * 1.55, -.06 * W), (W * 1.5, -.14 * W), (W * .8, -.05), (0, -.05)], 26), ringy, b, o, R); u.m.mesh(lathe([(W * .76, 0), (W * .66, W * .5), (W * .4, W * .72), (0, W * .66)], 22), ringy, b, o, R); hoop(u, o + R @ A(0, W * .12, 0), W * .76, W * .08, u.c(col2 or 'accent', 0, 'cloth'), b, R, 24, 6)
    for i in range(5): u.m.mesh(spike(W * .4, W * .04, 5, 2, .3), a, b, o + R @ A((i - 2) * .12 * W + W * .8, W * .1, W * .2), frame(norm(A(.6, 1, (i - 2) * .3))))
def hat_acorn(u, s, col, col2):
    T, b, W, R = topper(u, s); a, a2 = u.c(col or '#7a5232', 0, 'wood'), u.c(col or '#7a5232', -.2, 'wood'); u.m.mesh(lathe([(W * .95, -.32 * W), (W * 1.1, -.22 * W), (W * 1.06, .1 * W), (W * .75, .42 * W), (W * .3, .56 * W), (0, .58 * W)], 26), lambda P: np.where((np.floor(P[:, 1] / W * 8) + np.floor(np.arctan2(P[:, 0], P[:, 2]) / tau * 16)) % 2 == 0, a, a2), b, T - u.head_up * W * .12, R); u.m.mesh(tube([T + R @ A(0, W * .42, 0), T + R @ A(.03, W * .7, 0), T + R @ A(.12 * W, W * .9, 0)], [W * .1, W * .08, W * .1], 7, 8), a2, b)
def hat_tassel(u, s, col, col2):
    T, b, W, R = topper(u, s)
    for i in range(14): t = i * 2.4; r = .1 + .5 * (i % 4) / 4; d = R @ norm(A(math.sin(t) * r, 1, math.cos(t) * r)); u.m.mesh(tube([T - UP * .03, T + d * W * .5, T + d * W * 1.0 + A(math.sin(t), -.2, math.cos(t)) * W * .25], [W * .05, W * .045, W * .015], 5, 8), u.c(col or '#e8b84a', .1 * (i % 3), 'fur'), b)


def horn_candycorn(u, kind, s, col, col2):
    k = u.hr[0] / .5 * s * (1 + .3 * u.a); w, o, y = u.c('#ffffff', 0, 'gloss'), u.c('#ff8a1a', 0, 'gloss'), u.c('#ffd23a', 0, 'gloss')
    for sd, S in SIDES: p, n = K._root(u, 30 * sd, 54); L = .42 * k; u.m.mesh(lathe([(0, 0), (.13 * k, 0), (.115 * k, L * .4), (.075 * k, L * .75), (.03 * k, L * .97), (0, L)], 14), lambda V: np.where(V[:, 1] > L * .68, w, np.where(V[:, 1] > L * .32, o, y)), u.head_bone, p, frame(norm(n + UP * .8 + A(sd * .15, 0, 0))))


# ---- Earth Week and the Harvest Moon
def head_blob(u, d, r, slot, bone, lift=.0):
    q, n = u.m.hit(vec(u.box[0]) + d * 1.6, -d, ['body']); q is not None and ball(u, q + n * lift, r, slot, bone, frame(n), n=3)


def p_landmass(u, kind, s, col, col2):
    """land and clouds on a round planet body"""
    bc, S_ = u.box; g = u.m.clay('land', .04, 1500); c1 = u.c(col or '#4ab85a', 0, 'leaf')
    for (x, y, z), r in (((.75, .55, .45), .2), ((.95, .25, .1), .17), ((-.7, .75, .2), .2), ((-.95, .3, .15), .15), ((-.55, -.75, .5), .17), ((.45, -.85, .35), .14), ((.3, .5, -.85), .24), ((-.4, .0, -.95), .2), ((.1, -.6, -.8), .17), ((.0, 1., -.1), .2)):
        d = norm(A(x, y, z))
        for k in range(4): dd = norm(d + A(math.sin(k * 2.1 + x * 9), math.sin(k * 1.3 + y * 7), math.cos(k * 1.9 + z * 5)) * .22); q = bc + dd * S_ * .985; g.ball(q, A(r, r, r) * .5 * s, 'chest', c1, .05)
    for x, y, z in ((1., .0, .55), (-.9, -.2, .55), (.2, .98, .5), (.6, .2, -.9), (-.8, .5, -.6)):
        q = bc + norm(A(x, y, z)) * S_ * 1.12; [ball(u, q + A(e * .075, (.02 if e == 0 else 0), 0) @ ry(math.atan2(x, z)).T, A(.075, .055, .05) * s, u.c('#ffffff', 0, 'fur'), 'chest', n=2) for e in (-1, 0, 1)]


def p_canopytop(u, kind, s, col, col2):
    """a tiny forest on top of the planet"""
    bc, S_ = u.box
    for i, (x, z, h) in enumerate(((-.3, .0, .3), (.0, -.2, .38), (.32, .02, .28), (-.12, .22, .2), (.18, .22, .22))):
        d = norm(A(x, 1, z)); q = bc + d * S_ * .95; rod(u, q, q + d * h * .5, .025, u.c('#7a5636', 0, 'wood'), 'chest', 5); u.m.mesh(lathe([(.14, 0), (.09, .14), (.11, .14), (.05, .27), (0, .36)], 9), u.c(col or 'accent', -.05 * (i % 2), 'leaf'), 'chest', q + d * h * .38, frame(d), h / .3)


def p_recycle(u, kind, s, col, col2):
    """three arrows going round, on the front of a block"""
    bc, S_ = u.box; m = u.c(col or '#ffffff', 0, 'gloss'); o = bc + A(0, -S_[1] * .58, S_[2] * 1.0)
    for i in range(3):
        t0 = tau * i / 3; P = [A(math.sin(t0 + t) * .13, math.cos(t0 + t) * .13, .015) * s for t in np.linspace(0, 1.25, 6)]; u.m.mesh(tube([o + p for p in P], .024 * s, 6, 12), m, 'chest')
        d = norm(P[-1] - P[-2]); u.m.mesh(spike(.085 * s, .055 * s, 4, 2, flat=.4), m, 'chest', o + P[-1], frame(d, FWD))


def p_binlid(u, kind, s, col, col2):
    bc, S_ = u.box; m = u.c(col or 'accent', 0, 'metal'); y = S_[1] * 1.02; brick(u, bc + A(0, y, 0), A(S_[0] * 1.13, .055, S_[2] * 1.15), m, 'chest', None, 8., 4); brick(u, bc + A(0, y + .07, 0), A(S_[0] * .8, .04, S_[2] * .8), m, 'chest', None, 8., 3)
    for e in (1, -1):
        for j in range(3): brick(u, bc + A(e * S_[0] * 1.01, S_[1] * (.45 - .42 * j), 0), A(.02, .035, S_[2] * .7), u.c(col or 'accent', -.15, 'metal'), 'chest', None, 8., 2)


def p_solarpanel(u, kind, s, col, col2):
    """a pair of solar panels for wings"""
    bc, S_ = u.box; m, fr = u.c(col or '#2a4ab8', 0, 'gloss'), u.c('#e8f0f4', 0, 'metal'); k = .5 * s
    for sd, S in SIDES:
        o = bc + A(sd * (S_[0] * .9), S_[1] * .5, -S_[2] * 1.05); R = rz(-sd * .5) @ ry(-sd * .3); rod(u, bc + A(sd * S_[0] * .5, S_[1] * .3, -S_[2] * .9), o + R @ A(sd * .12, 0, 0), .03, fr, 'chest', 6)
        brick(u, o + R @ A(sd * .55 * k, 0, 0), A(.52, .36, .03) * k, fr, 'chest', R, 9., 3)
        for x in range(3):
            for y in range(2): brick(u, o + R @ A(sd * (.21 + .34 * x) * k, (y - .5) * .33 * k, .02 * k), A(.145, .14, .025) * k, m, 'chest', R, 9., 2); brick(u, o + R @ A(sd * (.21 + .34 * x) * k, (y - .5) * .33 * k, -.02 * k), A(.145, .14, .025) * k, m, 'chest', R, 9., 2)


def p_backpackbottles(u, kind, s, col, col2):
    bc, S_ = u.box
    for i, cc in enumerate(('#5ad0a0', '#5ab8ff', '#ffe08a')):
        o = bc + A((i - 1) * .22, -S_[1] * .5, -S_[2] - .13); u.m.mesh(lathe([(0, 0), (.09, 0), (.095, .05), (.095, .3), (.04, .42), (.04, .48), (.05, .48), (.05, .54), (0, .54)], 14), lambda V, m=u.c(cc, 0, 'gloss'), w=u.c('#ffffff', 0, 'gloss'): np.where(V[:, 1] > .47, w, m), 'chest', o, None, s)


def p_moonmark(u, kind, s, col, col2):
    """a crescent on the forehead"""
    p, n = u.head_hit(0, 50); crescent(u, p + n * .03, .13 * s * u.k, u.c(col or '#ffe9a0'), u.head_bone, frame(u.head_up, n), .3)


def p_drumbelly(u, kind, s, col, col2):
    """a big round belly with a painted ring: it is a drum"""
    q, n = chest_front(u, -.12); R = frame(n); W = u.girth * .86 * s; ball(u, q - n * W * .3, A(W, W * .5, W), u.c(col or 'belly', 0, 'fur'), 'chest', R, n=4); hoop(u, q + n * W * .08, W * .58, .022, u.c(col2 or 'accent', 0, 'gloss'), 'chest', R, 24, 5)
    for i in range(3): t = tau * i / 3 + .5; ball(u, q + n * W * .19 + R @ A(math.sin(t) * .22 * W, 0, math.cos(t) * .22 * W), A(.17, .06, .17) * W, u.c(col2 or 'accent', 0, 'gloss'), 'chest', R, n=2)


def p_bottlegourd(u, kind, s, col, col2):
    q, n = body_hit(u, A(1, -.2, .35)); q = vec(u.chest) + A(u.girth, 0, 0) if q is None else q; k = u.k * s; u.m.mesh(lathe([(0, -.17), (.1, -.15), (.13, -.05), (.07, .05), (.08, .12), (.04, .18), (.03, .24), (0, .25)], 14), u.c(col or '#e8a04a', 0, 'gloss'), 'chest', q + n * .1 * k, rz(.15), k); hoop(u, q + n * .1 * k + UP * .05 * k, .07 * k, .016 * k, u.c('#d8302a', 0, 'cloth'), 'chest', None, 12, 4)


def p_cakemold(u, kind, s, col, col2):
    """a mooncake: scalloped edge, a flower and a frame pressed into the top"""
    bc, S_ = u.box; m, hi = u.c(col or 'accent', 0, 'gloss'), u.c(col2 or 'extra', 0, 'gloss'); y = bc[1] + S_[1] * .98
    n = 6
    for e in (-1, 1):
        for i in range(n):
            f = (i - (n - 1) / 2) / (n - 1) * 1.8
            ball(u, A(bc[0] + e * S_[0], bc[1], bc[2] + f * S_[2]), A(S_[0] * .12, S_[1] * .93, S_[2] * .19), m, 'chest', n=3)
            ball(u, A(bc[0] + f * S_[0], bc[1] + (S_[1] * .74 if e > 0 else 0), bc[2] + e * S_[2]), A(S_[0] * .19, S_[1] * (.24 if e > 0 else .93), S_[2] * .12), m, 'chest', n=3)
    for i in range(8): t = tau * i / 8; ball(u, A(bc[0] + math.sin(t) * .19, y + .035, bc[2] + math.cos(t) * .19), A(.085, .04, .085), hi, 'chest', n=2)
    ball(u, A(bc[0], y + .04, bc[2]), A(.1, .06, .1), m, 'chest', n=3); hoop(u, A(bc[0], y + .03, bc[2]), .32, .026, hi, 'chest', None, 28, 5)


HORNS = {'candy': horn_candy, 'candycorn': horn_candycorn}


# ---- things to hold: f(u, P, R, k, bone, col, col2): P(x, y, z) is a spot next to the hand, y along the thing
def h_envelope(u, P, R, k, b, col, col2):
    m = u.c(col or '#d8242e', 0, 'cloth'); q = P(0, .16); brick(u, q, A(.17, .24, .022) * k, m, b, R, 9., 3); go = u.c(col2 or GOLD_, 0, 'metal'); hoop(u, P(0, .2, .024), .07 * k, .013 * k, go, b, R @ rx(pi / 2), 16, 4); brick(u, P(0, .2, .026), A(.03, .03, .01) * k, go, b, R, 8., 2)
def h_loveletter(u, P, R, k, b, col, col2):
    q = P(0, .14); brick(u, q, A(.24, .17, .022) * k, u.c(col or '#fff4f0', 0, 'cloth'), b, R, 9., 3); ln = u.c('#e8b8c0', 0, 'cloth')
    for e in (1, -1): rod(u, P(e * .22, .29, .024), P(0, .13, .028), .01 * k, ln, b, 4)
    heart(u, P(0, .13, .035), .065 * k, u.c('#e8304a', 0, 'gloss'), b, R)
def h_bow(u, P, R, k, b, col, col2):
    go = u.c(col or GOLD_, 0, 'metal'); u.m.mesh(tube([P(-.1, .52), P(.08, .4), P(.12, .16), P(0, 0), P(.12, -.16), P(.08, -.4), P(-.1, -.52)], .028 * k, 7, 24), go, b); rod(u, P(-.1, .52), P(-.1, -.52), .007 * k, u.c('#ffffff'), b, 4); rod(u, P(-.25, .02), P(.42, .02), .013 * k, u.c('#fff0f4', 0, 'wood'), b, 5); heart(u, P(.47, .02), .08 * k, u.c('#ff4a7a', 0, 'gloss'), b, R @ rz(-pi / 2 + pi))
def h_torch(u, P, R, k, b, col, col2):
    m = u.c(col or '#6ac0a8', 0, 'metal'); u.m.mesh(lathe([(0, -.3), (.035, -.3), (.05, .1), (.13, .24), (.15, .28), (.1, .3), (0, .26)], 14), m, b, P(0, 0), R, k); flame(u, b, P(0, .28), R @ UP, .42 * k, .13 * k)
def h_bucket(u, P, R, k, b, col, col2):
    q = P(0, -.32); h_ = P(0, 0)
    if q[1] < .2 * k: q = h_ + A((1 if h_[0] > 0 else -1) * .3 * k, max(.2 * k - h_[1], -.1 * k), .06 * k)   # stands on the ground beside a low hand
    c1 = u.c(col or '#ff8a1a', 0, 'gloss'); V, F = lathe([(0, -.18), (.14, -.18), (.22, -.05), (.21, .12), (.17, .16), (.14, .14), (0, .1)], 20); u.m.mesh((V, F), c1, b, q, None, k); u.m.mesh(tube([q + A(-.19, .12, 0) * k, P(0, -.02), q + A(.19, .12, 0) * k], .012 * k, 5, 12), u.c('#2a2030'), b); ink = u.c('#2a1a14')
    for e in (1, -1): u.m.mesh(pillow([(-.05, -.03), (.05, -.03), (0, .05)], .02, .03), ink, b, q + A(e * .08, .02, .2) * k, ry(e * .35), k)
    u.m.mesh(pillow([(-.1, 0), (-.04, -.04), (0, -.02), (.04, -.04), (.1, 0), (.05, -.09), (-.05, -.09)], .02, .03), ink, b, q + A(0, -.05, .2) * k, None, k)
    for i, cc in enumerate(('#ff5a8a', '#ffd84a', '#5ab8ff', '#5ad07a')): ball(u, q + A(math.sin(i * 1.7) * .09, .16, math.cos(i * 1.7) * .09) * k, .06 * k, u.c(cc, 0, 'gloss'), b, n=2)
def h_pestle(u, P, R, k, b, col, col2):
    e = max(-.5, -(P(0, 0)[1] - .04) / k)   # no longer than down to the ground
    j = u.c(col or '#7ad8a8', 0, 'gloss'); u.m.mesh(lathe([(0, e), (.05, e + .02), (.035, e * .4), (.035, .3), (.1, .4), (.12, .56), (.08, .64), (0, .66)], 14), j, b, P(0, 0), R, k); hoop(u, P(0, .33), .05 * k, .014 * k, u.c(GOLD_, 0, 'metal'), b, R, 12, 4)
def h_sparkler(u, P, R, k, b, col, col2):
    rod(u, P(0, -.1), P(0, .45), .012 * k, u.c('#8a94a8', 0, 'metal'), b, 5); q = P(0, .5)
    for i in range(12): d = norm(A(math.sin(i * 2.4) * math.cos(i), math.sin(i * 1.3), math.cos(i * 2.4))); u.m.mesh(spike((.16 + .08 * (i % 2)) * k, .012 * k, 4, 2), u.c(('#ffe14a', '#ffffff', col or '#ff8ac0')[i % 3]), b, q + d * .04 * k, frame(d), glow=True)
    ball(u, q, .05 * k, u.c('#ffffff'), b, n=2, glow=True)
HOLDS = {'envelope': h_envelope, 'loveletter': h_loveletter, 'bow': h_bow, 'torch': h_torch, 'bucket': h_bucket, 'pestle': h_pestle, 'sparkler': h_sparkler}
