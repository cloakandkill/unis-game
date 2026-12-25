"""
UNIS — parts made for the Line Mode Unis (docs/LINE-MODE.md), usable by any Uni.
Same rules as growths.py: p_<name>(u, kind, size, colour, second colour).

    ropeline    two golden posts with a velvet rope between them, standing around the Uni
    hourglass   an hourglass on the chest (colour = frame, second colour = sand)
    queue       friends built from blocks standing in line behind it: queue:3 = three of them
    cobweb      a web from the hat down to the shoulder
    ticket      a paper ticket floating next to it
"""
from props import *
from sculpt import *


def p_ropeline(u, kind, s, col, col2):
    go, ro = u.c(col or '#e8b83a', 0, 'metal'), u.c(col2 or '#c8284a', 0, 'cloth'); W, Z, H_ = max(.72, u.girth * 1.75) * s ** .5, .5 * s ** .5, .62 * s ** .4; top = []
    for sg in (1, -1):
        for z in (Z, -.35):
            o = A(sg * W, 0, z)
            u.m.mesh(lathe([(0, 0), (.13, 0), (.13, .03), (.05, .06), (.028, .1), (.028, H_ - .06), (.05, H_ - .03), (.03, H_), (.055, H_ + .05), (.035, H_ + .1), (0, H_ + .11)], 14), go, 'root', o); top.append(o + A(0, H_ - .03, 0))
    f1, b1, f2, b2 = top
    sag = lambda a, b, d: [lerp(vec(a), vec(b), t) - A(0, d * (1 - (2 * t - 1) ** 2), 0) for t in np.linspace(0, 1, 9)]
    for a, b, d in ((f1, b1, .16), (f2, b2, .16), (b1, b2, .2)): u.m.mesh(tube(sag(a, b, d), .035, 7, 18), ro, 'root')


def p_hourglass(u, kind, s, col, col2):
    q, n = u.m.hit(vec(u.chest) + A(0, 0, 2), A(0, 0, -1)); q = vec(u.chest) + A(0, 0, u.girth) if q is None else vec(q); k = .3 * s * u.k; b = 'chest'; o = q + A(0, -.3 * k, .16 * k); fr, sand, gl = u.c(col or '#e8b83a', 0, 'metal'), u.c(col2 or '#ffd86a', 0), u.c('#dff4ff', 0, 'gloss')
    for y in (-1, 1): u.m.mesh(lathe([(0, -.1), (.62, -.1), (.68, 0), (.62, .1), (0, .1)], 20), fr, b, o + A(0, y * k, 0), None, k)
    for t in np.linspace(0, tau, 5)[:-1]: a = t + pi / 4; rod(u, o + A(math.sin(a) * .56, -1, math.cos(a) * .56) * k, o + A(math.sin(a) * .56, 1, math.cos(a) * .56) * k, .055 * k, fr, b, 6)
    P = [(0, -.92), (.4, -.9), (.44, -.6), (.3, -.25), (.09, 0), (.3, .25), (.44, .6), (.4, .9), (0, .92)]; V, F = lathe(P, 18)
    u.m.mesh((V, F), lambda V: np.where((V[:, 1] < -.38) | ((V[:, 1] > .02) & (V[:, 1] < .34)), sand, gl), b, o, None, k)


def p_queue(u, kind, s, col, col2):
    n = int(kind) if str(kind).isdigit() else 3; P = [A(.86, 0, -.5), A(1.24, 0, -.92), A(1.08, 0, -1.45), A(.52, 0, -1.6), A(-.05, 0, -1.55)]; cs = [col or 'body_c', 'extra', 'accent', 'belly', 'body_c']; ink = u.c('#1e1a24')
    for i in range(min(n, 5)):
        h = .25 * s * (1 - .1 * i); b = u.m.bone('friend%d' % (i + 1), P[i], 'root'); o = P[i] + A(0, h + .09, 0); M = ry(-.35 + .1 * i); sl = u.c(cs[i], .1, 'pixel')
        cubev(u, o, h, sl, b, M)
        for e in (1, -1):
            cubev(u, o + M @ A(e * h * .42, h * .18, h * .99), A(.13, .22, .05) * h, ink, b, M); cubev(u, P[i] + M @ A(e * h * .5, .05, .03), A(.36, .22, .42) * h, u.c('accent' if i % 2 == 0 else 'extra', 0, 'pixel'), b, M)
        cubev(u, o + M @ A(0, -h * .22, h * .99), A(.2, .06, .05) * h, ink, b, M)


def p_cobweb(u, kind, s, col, col2):
    sl = u.c(col or '#f4f6ff'); W = u.hr[0]; o = u.head_c + A(W * .95, u.hr[1] * 1.15, .1); T = [(-.05, -1.25), (.35, -1.1), (.7, -.7), (.82, -.2)]
    ends = [o + A(x * W * s, y * W * s, 0) for x, y in T]
    for e in ends: rod(u, o, e, .011, sl, u.head_bone, 4)
    for f in (.4, .7, 1.):
        for a, b in zip(ends, ends[1:]): p, q = lerp(o, a, f), lerp(o, b, f); m = lerp(p, q, .5); u.m.mesh(tube([p, lerp(m, o, .13), q], .009, 4, 6), sl, u.head_bone)


def p_ticket(u, kind, s, col, col2):
    k = .2 * s * u.k; o = u.head_c + A(-u.hr[0] * 1.55, u.hr[1] * .2, u.hr[2] * .5); b = u.m.bone('orbit', (0, .3, 0), 'root'); M = ry(.35) @ rz(.3)
    P = [(-1, -.55), (-.12, -.55), (0, -.42), (.12, -.55), (1, -.55), (1, .55), (.12, .55), (0, .42), (-.12, .55), (-1, .55)]
    u.m.mesh(pillow(P, .06, .16), u.c(col or '#ffe9a0', 0, 'cloth'), b, o, M, k); star(u, o + M @ A(-.5, 0, .09) * k, .26 * k, u.c(col2 or 'accent'), b, M)
    for y in (-.2, .1): u.m.mesh(tube([A(.3, y, .09), A(.6, y, .09), A(.85, y, .09)], .035, 4, 4), u.c(col2 or 'accent'), b, o, M, k)
