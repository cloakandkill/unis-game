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
        for i, cc in enumerate(('#e8862a', '#c8402a', '#d8b03a', '#8a3a5a', '#e8862a', '#7aa83a')): t = i * 1.05; ball(u, top + A(math.sin(t) * .13, .05 + .02 * (i % 2), math.cos(t) * .13) * k, .085 * k, u.c(cc, 0, 'gloss'), b, n=3)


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


HORNS = {'candy': horn_candy}
