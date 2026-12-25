"""
UNIS — collects every special part and holds the extra kinds of the usual ones:
hat_<kind>, hair_<kind>, and horns / wings / tail / dorsal / ears / beard / beak kinds.

Where things live:
  props.py    helpers + things to hold        growths.py  floating bits, plants, shells
  costume.py  clothes, chains, scenery, heads machines.py blocks, karts, rockets, pots
  seasonal.py holiday parts: lights, wreaths, gifts, candy canes ...
  line_parts.py  Line Mode parts: rope posts, hourglass, a queue of blocks ...
"""
from props import *
from growths import *
from costume import *
from machines import *
from seasonal import *   # holiday parts (docs/HOLIDAYS.md)
from line_parts import *   # Line Mode parts (docs/LINE-MODE.md)
import seasonal as _SEASON


def nothing(u, *a): pass
p_webs = p_blackface = p_crackglow = p_racestripe = p_starsdress = p_apron = p_sash = p_biteworld = p_seahorses = nothing   # done by marks, or left out


def headtop(u):
    p, n = u.head_hit(0, 90); b = u.m.bone('top', p, u.head_bone); W = u.hr[0]; R = frame(norm(u.head_up - u.head_f * .06), u.head_f); return p, b, W, R, p - u.head_up * .06 * W


# ================================================================ hats and hair
def hat_nemes(u, s, col, col2):
    """the striped headcloth of a pharaoh"""
    c = u.c; g = u.m.clay('hat', .045, 1300); C, r = u.head_c, u.hr; b = u.head_bone; h1, h2 = c(col or '#2b5ad9', 0, 'cloth'), c(col2 or '#e8c35a', 0, 'cloth'); R = u.head_R; J = lambda x, y, z: C + R @ (A(x, y, z) * r)
    g.ball(J(0, .12, -.12), r * 1.12, b, h1, 0)
    for e in (1, -1): g.limb([J(e * .85, .45, .1), J(e * 1.15, -.2, .15), J(e * .95, -1.0, .45), J(e * .8, -1.35, .55)], [.26 * r[0], .3 * r[0], .24 * r[0], .15 * r[0]], b, h1, .08, 7)
    g._add(f_box(J(0, -.62, .95), r * A(.94, 1.12, .95), .08, R), b, h1, .04, cut=True)
    g.paint(lambda P: (np.abs((((P - C) @ R)[:, 1] / r[1] * 3.1 + np.abs(((P - C) @ R)[:, 0]) * .8) % 1 - .5) - .25) * .13, h2)
    q, n = u.m.hit(J(0, .72, 2.4), -u.head_f)
    if q is not None: u.m.mesh(tube([q, q + n * .06 + UP * .1, q + n * .1 + UP * .19], [.035, .04, .025], 6, 7), c(GOLD, 0, 'metal'), b); ball(u, q + n * .12 + UP * .2, .035, c(GOLD, 0, 'metal'), b, n=2)
def hat_gnome(u, s, col, col2):
    p, b, W, R, T = headtop(u); W *= s; u.m.mesh(tube([(0, -.08 * W, 0), (0, W * .8, -.03), (.06 * W, W * 1.6, -.1 * W), (.12 * W, W * 2.3, -.12 * W)], lambda t: W * 1.0 * (1 - t) ** .9 + .01, 16, 13), u.c(col or 'accent', 0, 'cloth'), b, T, R)
    u.m.mesh(tube([(math.sin(t) * W * .98, 0, math.cos(t) * W * .98) for t in np.linspace(0, tau, 17)[:-1]], .09 * W, 6, 28, closed=True), u.c(col or 'accent', -.2, 'cloth'), b, T, R)
def hat_candleflame(u, s, col, col2): T = A(0, u.topy - .04, 0); b = u.m.bone('top', T, 'head'); rod(u, T, T + A(.01, .12, 0), .018, u.c(INK), b, 5); flame(u, b, T + A(.01, .09, 0), UP, .55 * s, .15 * s)
def hat_candelabra(u, s, col, col2):
    hat_candleflame(u, s, col, col2); b = 'top'; me = u.c(col or GOLD, 0, 'metal'); T = A(0, u.topy - .22, 0)
    for e in (1, -1): q = T + A(e * .55, .12, 0); u.m.mesh(tube([T + A(e * .25, 0, 0), T + A(e * .48, -.08, 0), q], .03, 6, 9), me, b); u.m.mesh(lathe([(0, 0), (.1, .03), (.1, .06), (0, .05)], 12), me, b, q); rod(u, q + A(0, .05, 0), q + A(0, .22, 0), .055, u.skin, b, 8); flame(u, b, q + A(0, .24, 0), UP, .3, .08)
def hat_lantern(u, s, col, col2):
    bc, S_ = u.box; b = u.m.bone('top', bc + A(0, S_[1], 0), 'chest'); me = u.c(col or 'body_c', -.1, 'metal'); u.m.mesh(lathe([(S_[0] * 1.2, 0), (S_[0] * .95, .1), (S_[0] * .35, .24), (.05, .3), (0, .3)], 18), me, b, bc + A(0, S_[1] * .95, 0), None, s); hoop(u, bc + A(0, S_[1] + .38 * s, 0), .11, .028, me, b, rx(pi / 2), 18, 6)
def hat_crownbone(u, s, col, col2):
    p, b, W, R, T = headtop(u); W *= s; sl = u.c('#f0e8d4', 0, 'bone'); u.m.mesh(tube([(math.sin(t) * W * .7, .02, math.cos(t) * W * .7) for t in np.linspace(0, tau, 17)[:-1]], .07 * W, 6, 28, closed=True), sl, b, T, R)
    for i, t in enumerate(np.linspace(0, tau, 9)[:-1]): u.m.mesh(spike((.6 if i % 2 else .38) * W, .11 * W, 6, 3, .15), sl, b, T + R @ A(math.sin(t) * W * .7, .02, math.cos(t) * W * .7), R @ frame(A(math.sin(t) * .3, 1, math.cos(t) * .3)))
def hat_crownice(u, s, col, col2):
    p, b, W, R, T = headtop(u); W *= s
    for i, (t, L) in enumerate(zip(np.linspace(0, tau, 10)[:-1], (1.0, .5, .72, .45, .6, .6, .45, .72, .5))): u.m.mesh(lathe([(.1 * W, -.05), (.13 * W, L * W * .6), (0, L * W)], 5), u.c(col or '#bfe8ff', .1 * (i % 2), 'gloss'), b, T + R @ A(math.sin(t) * W * .6, .02, math.cos(t) * W * .6), R @ frame(A(math.sin(t) * .28, 1, math.cos(t) * .28)), flat=True)
def hat_crownpixel(u, s, col, col2):
    p, b, W, R, T = headtop(u); W *= s; q = .15 * W
    for x, z in ((-1, 1), (-.33, 1), (.33, 1), (1, 1), (-1, -1), (1, -1), (-1, 0), (1, 0), (0, -1)):
        for h_ in ((0, 1) if abs(x) == 1 or x == 0 else (0,)): cubev(u, T + R @ A(x * W * .62, .06 + h_ * q * 2, z * W * .62), q, u.c(col or GOLD, .1 * (h_ % 2), 'metal'), b, R)
def hat_crescentband(u, s, col, col2): p, n = u.head_hit(0, 58); b = u.head_bone; crescent(u, p + n * .06, .17 * u.k, u.c('#ffe9a0'), b, frame(u.head_up, n), pi / 2); wrap(u, u.head_c + u.head_up * u.hr[1] * .62, u.head_up, .018, u.c('#e8c35a', 0, 'metal'), b, off=.06)
def hat_crescentdisc(u, s, col, col2): p, b, W, R, T = headtop(u); o = T + u.head_up * W * .8; crescent(u, o, W * .7, u.c('#e8c35a', 0, 'metal'), b, R, pi / 2, False); ball(u, o + UP * W * .12, A(.42, .42, .1) * W, u.c('#fff2c8'), b, R, n=4, glow=True)
def hat_doublecrown(u, s, col, col2):
    p, b, W, R, T = headtop(u); W *= s; u.m.mesh(lathe([(W * .62, -.03), (W * .74, W * .5), (W * .66, W * .5), (W * .5, .1), (0, .1)], 20), u.c('#d8342a', 0, 'gloss'), b, T, R); u.m.mesh(lathe([(W * .5, .05), (W * .56, W * .6), (W * .36, W * 1.1), (W * .2, W * 1.3), (W * .22, W * 1.42), (0, W * 1.5)], 18), u.c('#fff8ea', 0, 'gloss'), b, T, R); u.m.mesh(tube([(0, W * .5, W * .6), (0, W * .85, W * .8), (0, W * .8, W * 1.0)], .02, 5, 8), u.c(GOLD, 0, 'metal'), b, T, R)
def hat_shellcrown(u, s, col, col2):
    p, b, W, R, T = headtop(u)
    for i, t in enumerate((0, .75, -.75, 1.6, -1.6)): u.m.mesh(pillow([(-.1, .16), (-.07, .24), (0, .27), (.07, .24), (.1, .16), (.03, 0), (-.03, 0)], .045, .06), u.c(col or 'accent', .12 * (i % 2), 'gloss'), b, T + R @ A(math.sin(t) * W * .6, .02, math.cos(t) * W * .6), R @ ry(t) @ rx(.25), s * W / .5 * (1.25 if i == 0 else .9))
def hat_hoodlet(u, s, col, col2): K.hat(u, 'cowl', 1, col)
def hat_blueflame(u, s, col, col2):
    p, b, W, R, T = headtop(u)
    for x, z, L in ((0, .1, 1.5), (.45, 0, 1.15), (-.45, 0, 1.15), (.2, -.5, 1.2), (-.25, -.5, 1.1), (.2, .55, .8), (-.2, .55, .85)): flame(u, b, H(u, x, .85 - .3 * abs(x), z), norm(A(x * .5, 1, -.15 + z * .3)), W * L * s, W * .34, ('#2a5aff', '#5ab0ff', '#d8f4ff'))
def hair_leafhair(u, s, col, col2):
    i = 0
    for e, n in ((1.2, 5), (.75, 10), (.3, 9)):
        for t in np.linspace(0, tau, n + 1)[:-1]:
            if e < 1 and math.cos(t) > .35: continue
            d = A(math.sin(t) * math.cos(e), math.sin(e), math.cos(t) * math.cos(e)); q, nn = u.m.hit(u.head_c + d * 2, -d); i += 1
            if q is not None: leaf(u, u.head_bone, q - d * .03, norm(d * A(1, .2, 1) - UP * .55), .4 * u.k * s, .13 * u.k * s, u.c(col or 'accent', .12 * (i % 3), 'leaf'), d, curl=-.1)
def hair_curls(u, s, col, col2):
    g = u.m.clay('hat', .045, 1300); sl = u.c(col or '#a8642a', 0, 'fur'); helmet = any(u.rec_has('hat', k) for k in K.HELMETS)
    for i in range(34):
        y = 1 - 1.55 * (i + .5) / 34; t = i * 2.39996; k = math.sqrt(max(0, 1 - y * y)); d = A(math.sin(t) * k, y, math.cos(t) * k)
        if d[2] > .25 and d[1] < .48 or d[1] < -.4: continue
        if helmet and d[1] > -.12: continue   # the curls only peep out below the rim
        g.ball(u.head_c + d * u.hr * 1.0, .125 * u.hr[0] / .42, u.head_bone, sl, .02)
    if helmet:
        for y, n in ((-.08, 9), (-.36, 7)):
            for t in np.linspace(1.6, tau - 1.6, n): k = math.sqrt(1 - y * y); g.ball(u.head_c + A(math.sin(t) * k, y, math.cos(t) * k) * u.hr, .125 * u.hr[0] / .42, u.head_bone, sl, .02)


# ================================================================ extra kinds of other parts
def beard_x(u, kind, s, col, col2):
    if kind == 'longflame':
        K.beard(u, 'long', '#ff8a2a', s)
        for x in (-.3, 0, .3): flame(u, u.jaw_bone, H(u, x, -1.5, .8), norm(A(x * .6, -.8, .4)), .3 * u.k, .09 * u.k)
    elif kind == 'pharaoh': p = H(u, 0, -.85, .8); u.m.mesh(tube([p, p - A(0, .14, -.02), p - A(0, .27, -.06)], [.045, .055, .035], 7, 7), u.c(col or GOLD, 0, 'metal'), u.jaw_bone)
    elif kind == 'mossbeard':
        for i, x in enumerate((-.45, -.22, 0, .22, .45)): u.m.mesh(tube([H(u, x, -.35, 1.0 - .2 * abs(x)), H(u, x * 1.05, -.6, 1.12 - .2 * abs(x)), H(u, x, -.85 - .25 * (1 - abs(x)), 1.05)], [.07, .06, .006], 6, 7), u.c('#7ab84a', .08 * (i % 2), 'leaf'), u.head_bone)
    elif kind == 'braid': K.beard(u, 'goatee', col or 'belly', 1.4); hoop(u, vec(u.muz['c']) - A(0, .3, 0), .07, .02, u.c(GOLD, 0, 'metal'), u.jaw_bone)
def horn_x(u, kind, s, col, col2):
    c = u.c; k = u.hr[0] / .45 * s * (1 + .3 * u.a)
    if kind == 'crystal':
        for sg in (1, -1):
            p, n = u.head_hit(sg * 28, 56)
            for j, L in ((0, .42), (1, .3)): u.m.mesh(lathe([(.07, -.05), (.085, L * .55), (0, L)], 6), c(col or 'extra', .12 * j, 'gloss', '#7fe8ff'), u.head_bone, p + A(sg * .07 * j, -.02 * j, 0) * k, frame(norm(u.head_up + A(sg * (.25 + .4 * j), 0, -.3))), k * (1 - .25 * j), flat=True)
    elif kind in ('bolt', 'boltear'):
        for sg in (1, -1): p, n = u.head_hit(sg * 36, 54); u.m.mesh(pillow([(-.07, -.03), (.0, .16), (-.07, .17), (.06, .46), (.13, .17), (.05, .16), (.09, -.03)], .035, .07), c(col or '#ffe14a', 0, 'gloss'), u.m.bone('ear.' + ('L' if sg > 0 else 'R'), p, u.head_bone), p, frame(norm(u.head_up + A(sg * .55, 0, -.2)), u.head_f) @ np.diag([sg, 1, 1.]), k)
    elif kind == 'rhino': p, n = u.head_hit(0, 62); u.m.mesh(tube([p, p + (u.head_f * .2 + UP * .12) * k, p + (u.head_f * .3 + UP * .38) * k], lambda t: .085 * k * (1 - t) ** .8 + .004, 9, 10), c(col or '#efe4cf', 0, 'bone'), u.head_bone)
    elif kind == 'cubes':
        for sg in (1, -1):
            for j in range(4): cubev(u, u.head_hit(sg * 34, 52)[0] + (A(sg * .06 * j, .1 * j, -.03 * j) + UP * .02) * k, .075 * k * (1 - .15 * j), c(col or 'accent', .12 * (j % 2), 'pixel'), u.head_bone)
    elif kind == 'antlerneon':
        for sg in (1, -1):
            p, n = u.head_hit(sg * 26, 60)
            for Q in (((0, 0, 0), (.12, .24, 0), (.3, .42, 0), (.34, .66, 0)), ((.12, .24, 0), (.08, .42, .06), (.12, .55, .1)), ((.3, .42, 0), (.38, .47, 0), (.46, .5, 0))): u.m.mesh(tube([p + vec(q) * A(sg, 1, 1) * k for q in Q], .02 * k, 5, 9), c(col or 'accent', .15), u.head_bone, glow=True)
def wing_x(u, kind, s, col, col2):
    c = u.c; k = u.k * K.wing_size(s) * (1 + .12 * u.a)
    if kind == 'leafdragon': K.wings(u, 'leaf', 1.2 * s, '#5aa83a', '#2a5a1a'); return
    for sg, S in SIDES:
        p = u.wing_root(sg)
        if kind == 'brick': p = p + A(sg * .12, 0, .2)
        ba, bb = wing_bones(u, S, p, p + A(sg * .4, .2, 0) * k)
        if kind == 'luna':
            base, rim, eye_ = c(col or 'body_c', .1), c(col2 or 'accent'), c('#fff6c8')
            for P, ang, L in (([(0, 0), (-.16, .3), (-.3, .75), (-.18, .98), (.1, .9), (.36, .7), (.34, .35), (.15, .1)], .75, 1.0), ([(0, 0), (-.16, .2), (-.22, .5), (-.1, .8), (-.12, 1.15), (-.02, 1.45), (.08, 1.1), (.1, .75), (.22, .45), (.14, .15)], -1.0, .85)):
                P2 = [(q[0], q[1]) for q in curve([(*q, 0) for q in P + [P[0]]], 44)[:-1]]; V, F = pillow(P2, .012, .1); dd = np.sqrt(((V[:, None, :2] - np.array(P2)[None]) ** 2).sum(2)).min(1); sl = np.where(dd < .05, rim, base); sl = np.where(((V[:, :2] - A(.02, .55)) ** 2).sum(1) < .012, eye_, sl)
                u.m.mesh((V, F), sl, ba, p + A(0, .04 if ang > 0 else -.06, 0), frame(A(math.cos(ang) * sg, math.sin(ang), -.35), FWD) @ np.diag([-sg, 1, 1.]), k * L)
        elif kind == 'fin':
            ts = np.linspace(-.5, 1.1, 9); G = [[p + (A(math.cos(t) * sg, math.sin(t), -.35) * .85 * r * (.75 + .25 * abs(math.cos((t + .5) * 5.9)))) * k for t in ts] for r in np.linspace(0, 1, 5)]; u.m.mesh(sheet(G, .02), lambda V: np.where((np.arange(len(V)) % 9) % 2 == 0, c(col or 'accent', -.22), c(col or 'accent', .1)), ba)
        elif kind == 'crystal':
            for i, (t, L) in enumerate(((1.25, .85), (.75, 1.1), (.25, .85), (-.3, .55))): u.m.mesh(pillow([(-.07, 0), (-.13, L * .55), (0, L), (.13, L * .55), (.07, 0)], .04, .1, soft=.05), c(col or 'extra', .12 * (i % 2), 'gloss'), ba, p + A(sg * .06 * i, .04 * i, -.02 * i) * k, frame(A(math.cos(t) * sg, math.sin(t), -.3), FWD), k, flat=True)
        elif kind == 'pixel':
            for x, ys in enumerate(((0, 1), (0, 1, 2), (0, 1, 2, 3), (1, 2, 3, 4), (3, 4))):
                for y in ys: cubev(u, p + A(sg * (x + .8) * .17, y * .17, -.1 - .02 * x) * k, A(.082, .082, .035) * k, c(col or 'accent', .14 * ((x + y) % 3), 'pixel'), ba if x < 2 else bb)
        elif kind == 'brick':
            for y in range(4):
                for x in range(3 - y // 2): brick(u, p + A(sg * (.16 + .27 * x + .13 * (y % 2)), .12 - .15 * y, -.12) * k, A(.125, .068, .05) * k, c(col or 'accent', .1 * ((x + y) % 2), 'stone'), ba, None, 7.)
        elif kind == 'pages':
            for i, (t, L) in enumerate(zip(np.linspace(1.15, -1.1, 8), (.85, .9, .88, .82, .72, .62, .52, .42))): u.m.mesh(pillow([(-.11, 0), (-.13, L), (.13, L * .96), (.11, 0)], .008, .12, bend=lambda x, y: .1 * y * y), lambda V: np.where((np.floor(V[:, 1] * 14) % 3 == 0) & (np.abs(V[:, 0]) < .08) & (V[:, 1] > .25), c(col2 or 'accent'), c(col or '#f4ecd8', -.03 * (i % 3), 'cloth')), bb if i < 4 else ba, p + A(sg * (.42 - .06 * i), .36 - .07 * i, -.03 * i) * k, frame(A(math.cos(t) * sg, math.sin(t), -.25), FWD), k)
            u.m.mesh(tube([p, p + A(sg * .3, .3, -.1) * k, p + A(sg * .5, .45, -.12) * k], [.06 * k, .045 * k, .03 * k], 6, 7), c(col2 or 'accent', 0, 'feather'), ba)
def tail_x(u, kind, s, col, col2):
    c = u.c; k = u.k * s * (1 + .35 * u.a); base = {'flamedragon': 'lizard', 'boltdragon': 'lizard', 'icedragon': 'lizard', 'gemdragon': 'lizard', 'cloudtail': 'cat', 'lionflame': 'lion', 'quill': 'cat'}.get(kind); p, d = vec(u.tail_base), vec(u.tail_dir)
    if base:
        K.tail(u, base, s * (.7 if kind == 'quill' else 1), None, None); L = max(b for b in u.m.bones if b.startswith('tail') and b[4:].isdigit()); segs = [sh for sh in u.body.shapes if sh.bone == L]; q = (segs[-1].lo + segs[-1].hi) / 2; e_ = q - (segs[0].lo + segs[0].hi) / 2; d = norm(e_) if np.linalg.norm(e_) > 1e-4 else norm(d)
        if kind in ('flamedragon', 'lionflame'): flame(u, L, q, norm(d + UP * .6), .55 * k, .15 * k)
        elif kind == 'boltdragon': u.m.mesh(pillow([(-.05, -.05), (.06, .15), (.0, .16), (.14, .46), (-.1, .2), (-.02, .19), (-.12, -.03)], .04, .06), c('accent', 0, 'gloss'), L, q, frame(norm(d + UP * .4), A(1, 0, 0)), k * 1.2)
        elif kind in ('icedragon', 'gemdragon'):
            for i, (e, L2) in enumerate(((0, .36), (.6, .25), (-.6, .25))): u.m.mesh(lathe([(.05, -.04), (.075, L2 * .5), (0, L2)], 6), c('accent' if kind == 'icedragon' else 'extra', .12 * i, 'gloss'), L, q, frame(norm(d + UP * .3 + A(e, 0, 0))), k * 1.2, flat=True)
        elif kind == 'cloudtail': cloud_puff(u, 'tailpuff', [(q + vec(o) * k, r * k) for o, r in (((0, 0, 0), .13), ((.08, .08, 0), .1), ((-.08, .07, 0), .1), ((0, .14, -.02), .11))], c('#ffffff'), L, 350)
        elif kind == 'quill': quill(u, q, norm(A(.1, 1, -.4)), .5 * k, L)
        return
    if kind == 'scorpion':
        C = curve([p, p + A(0, .02, -.3) * k, p + A(0, .35, -.52) * k, p + A(0, .75, -.42) * k, p + A(0, .92, -.1) * k], 8); bs = [u.m.bone('tail%d' % (i + 1), C[i * 2], u.tail_parent if i == 0 else 'tail%d' % i) for i in range(3)]
        for i, q in enumerate(C): ball(u, q, .1 * k * (1 - .04 * i), c(col or 'accent', .08 * (i % 2), 'gloss'), bs[min(2, i // 3)])
        u.m.mesh(tube([C[-1], C[-1] + A(0, .06, .12) * k, C[-1] + A(0, -.1, .2) * k], lambda t: .07 * k * (1 - t) + .003, 7, 7), c('#2a1a24', 0, 'gloss'), 'tail3'); return
    b = u.tail_parent if kind == 'featherfan' else u.m.bone('tail1', p, u.tail_parent)
    if kind == 'pig': u.m.mesh(tube([p + d * .02 + A(math.cos(t) * .05, math.sin(t) * .05, -.018 * t) for t in np.linspace(0, 9, 14)], [.024, .018, .012], 5, 26), u.skin, b)
    elif kind == 'stinger': u.m.mesh(spike(.3 * k, .07 * k, 7, 3, .4), c('#e8dcc0', 0, 'bone'), b, p, frame(d))
    elif kind == 'pixeltail':
        for i in range(4): cubev(u, p + (d * .1 * (i + .4) + UP * .1 * i) * k, .085 * k * (1 - .1 * i), c(col or 'body_c', .1 * (i % 2), 'pixel'), b)
    else:
        for i in range(5):
            a = (i - 2) * .32; dd = norm(norm(d) + UP * .1 + A(a, 0, 0))
            if kind == 'boltfan': u.m.mesh(pillow([(-.06, 0), (.0, .24), (-.05, .24), (.05, .56), (.12, .2), (.05, .2), (.07, 0)], .03, .07), c('#ffe14a', 0, 'gloss'), b, p, frame(dd, UP), k)
            elif kind == 'brickfan': brick(u, p + dd * .22 * k, A(.07, .2, .035) * k, c('accent', .1 * (i % 2), 'stone'), b, frame(dd, UP), 7.)
            else: u.m.mesh(pillow(leaf2(.1, .62, 6, .6), .016, .1), c((col or 'accent', col2 or '#ffd84a')[i % 2], 0, 'feather'), b, p, frame(norm(norm(d) + A(a * 1.4, .25, 0)), UP), k * 1.2)
def dorsal_x(u, kind, s, col, col2):
    c = u.c
    for i, (p, d, b, k) in enumerate(u.back):
        kk = k * s * u.k * (1 + .5 * u.a)
        if kind == 'boltspike': u.m.mesh(pillow([(-.06, -.03), (.0, .13), (-.05, .14), (.05, .34), (.1, .12), (.04, .12), (.07, -.03)], .025, .07), c(col or 'accent', 0, 'gloss'), b, p - d * .02, frame(d, A(1, 0, .001)), kk)
        elif kind == 'iceshard': u.m.mesh(lathe([(.06, -.04), (.07, .16), (0, .32)], 5), c(col or 'accent', .3 + .1 * (i % 2), 'gloss'), b, p, frame(d), kk, flat=True)
        elif kind == 'flame': flame(u, b, p, norm(d + A(0, .2, -.2)), .32 * kk, .09 * kk)
        elif kind == 'cubes': cubev(u, p + d * .05 * kk, .09 * kk, c(col or 'accent', .12 * (i % 2), 'pixel'), b, frame(d))
def ears_x(u, kind, s, col, col2):
    """feathercollar: a fan of bright feathers behind the head"""
    at = vec(u.neck[0])
    for i, t in enumerate(np.linspace(-.5, pi + .5, 13)): d = A(math.cos(t), math.sin(t), 0); u.m.mesh(pillow(leaf2(.09, .42, 6, .6), .014, .1), u.c((col or 'accent', col2 or '#ffd84a')[i % 2], 0, 'feather'), u.neck_bone, at + d * u.neck_r * .8, frame(d - A(0, 0, .35), FWD), u.k * s)
def nose_x(u, kind, s):
    p, n = u.muz_hit(0, u.muz['nose'])
    if kind == 'long': u.m.mesh(tube([p - n * .04, p + n * .14 - UP * .02, p + n * .26 - UP * .12], [.075, .06, .035], 8, 8), u.skin, u.head_bone)
    if kind == 'tengu': u.m.mesh(tube([p - n * .04, p + n * .2 + UP * .02, p + n * .44 + UP * .06], [.065, .055, .045], 8, 8), u.c('body_c', -.1, 'gloss'), u.head_bone)
def beak_puffin(u, s, col, col2):
    p, n = u.head_hit(0, -4); c = u.c; k = u.k * s
    for z, r, cc in ((0, .15, '#5a6a8a'), (.05, .135, '#ffd84a'), (.1, .115, '#ff8a2a'), (.15, .085, '#ff5a2a')): ball(u, p + u.head_f * z * k, A(.05, r, .05) * k, c(cc, 0, 'gloss'), u.head_bone, n=4)
def comb(u, kind, s, col):
    for i in range(4):
        q = H(u, 0, 1.0 - .16 * abs(i - 1) + .12, .45 - .42 * i)
        if kind == 'brick': cubev(u, q, .07 * u.k * s, u.c(col or 'accent', 0, 'gloss'), u.head_bone)
        else: ball(u, q, A(.055, .12, .1) * u.k * s, u.c(col or 'accent', 0, 'gloss'), u.head_bone)
    if kind != 'brick':
        for e in (1, -1):
            q = u.muz_hit(e * 14, -30)[0]
            if q is not None: ball(u, q - UP * .06, A(.045, .08, .04) * u.k, u.c(col or 'accent', 0, 'gloss'), u.head_bone)
def collar_x(u, kind, s, col, col2):
    if kind == 'bell': K.collar(u, 'band', col or '#c83a3a'); bell(u, vec(u.neck[0]) + A(0, -.02, u.neck_r + .05), .07 * u.k, u.neck_bone)
    if kind == 'rope': wrap(u, u.neck[0], u.neck[1], .05 * u.k, u.c('#e8402a', 0, 'cloth'), u.neck_bone, off=.02); wrap(u, u.neck[0] - UP * .03, u.neck[1], .025 * u.k, u.c('#fff0d0', 0, 'cloth'), u.neck_bone, off=.06); ball(u, vec(u.neck[0]) + A(0, -.07, u.neck_r + .07), .065 * u.k, u.c(GOLD, 0, 'metal'), u.neck_bone)
def armour_x(u, kind, s, col, col2):
    K.armour(u, '#5a2aa8' if kind == 'gem' else col or '#4a2a22', col2 or 'extra')
    for S, (p, b) in u.shoulders.items(): u.m.mesh(gem_mesh(.09, .14), u.c(col2 or 'extra', 0, 'gloss'), b, p + A(0, u.sh_r * 1.3, 0), None, u.k, flat=True)


# kind -> function, looked up by make_unis.do_part before the ordinary parts
EXTRA = {('horns', k): horn_x for k in ('crystal', 'bolt', 'boltear', 'rhino', 'cubes', 'antlerneon')}
EXTRA.update({('wings', k): wing_x for k in ('luna', 'fin', 'crystal', 'pixel', 'brick', 'pages', 'leafdragon')})
EXTRA.update({('tail', k): tail_x for k in ('flamedragon', 'boltdragon', 'icedragon', 'gemdragon', 'cloudtail', 'lionflame', 'quill', 'scorpion', 'pig', 'stinger', 'boltfan', 'brickfan', 'pixeltail', 'featherfan')})
EXTRA.update({('dorsal', k): dorsal_x for k in ('boltspike', 'iceshard', 'flame', 'cubes')})
EXTRA.update({('beard', k): beard_x for k in ('longflame', 'pharaoh', 'mossbeard', 'braid')})
EXTRA.update({('horns', k): f for k, f in _SEASON.HORNS.items()})
EXTRA.update({('collar', k): collar_x for k in ('bell', 'rope')})
EXTRA.update({('armour', k): armour_x for k in ('gem', 'lava')})
EXTRA[('ears', 'feathercollar')] = ears_x
EXTRA[('beak', 'puffin')] = lambda u, kind, s, col, col2: beak_puffin(u, s, col, col2)
for _k in (None, '', 'brick'): EXTRA[('comb', _k)] = lambda u, kind, s, col, col2: comb(u, kind, s, col)
