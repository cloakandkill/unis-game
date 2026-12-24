"""
UNIS — machines, blocks, pixels, karts, rockets, pots: mostly for the `block` plan
(u.box = centre and half size) and Super Nintendo World Unis.
"""
from props import *


def p_shieldrim(u, kind, s, col, col2):
    bc, S_ = u.box; hoop(u, bc, S_[0], .05, u.c(col or 'accent', 0, 'metal'), 'chest', rx(pi / 2), 36, 6)
    for t in np.linspace(0, tau, 9)[:-1]: ball(u, bc + A(math.sin(t) * S_[0], math.cos(t) * S_[1], S_[2] * .4), .05, u.c(GOLD, 0, 'metal'), 'chest', n=2)
def p_shieldspikes(u, kind, s, col, col2):
    bc, S_ = u.box
    for t in np.linspace(.39, tau + .39, 9)[:-1]: u.m.mesh(spike(.2 * s, .07 * s, 7, 2), u.c(STEEL, 0, 'metal'), 'chest', bc + A(math.sin(t) * S_[0], math.cos(t) * S_[1], 0), frame(A(math.sin(t), math.cos(t), 0), FWD))
def p_swords(u, *a):
    bc, S_ = u.box
    for e in (1, -1): u.m.mesh(pillow([(-.05, -.7), (-.055, .5), (0, .64), (.055, .5), (.05, -.7)], .02, .1), u.c(STEEL, .1, 'metal'), 'chest', bc - A(0, 0, S_[2] + .06), rz(e * .75), 1.25); rod(u, bc + rz(e * .75) @ A(-.14, -.9, 0) - A(0, 0, .2), bc + rz(e * .75) @ A(.14, -.9, 0) - A(0, 0, .2), .03, u.c(GOLD, 0, 'metal'), 'chest')
def p_brickface(u, kind, s, col, col2):
    """lines between the bricks"""
    bc, S_ = u.box; sl = u.c(col or 'accent', -.1); b = 'chest'; ring = ((.8, 1), (1, .8), (1, -.8), (.8, -1), (-.8, -1), (-1, -.8), (-1, .8), (-.8, 1))
    for y in (-.36, .36): u.m.mesh(tube([bc + A(x * S_[0], y * S_[1], z * S_[2]) for x, z in ring], .012, 4, 44, closed=True), sl, b, glow=True)
    for row, xs in ((-.68, (-.35, .35)), (.68, (-.35, .35)), (0, (-.8, .8))):
        for x in xs:
            for z in (.995, -.995): rod(u, bc + A(x * S_[0], (row - .3) * S_[1], S_[2] * z), bc + A(x * S_[0], (row + .3) * S_[1], S_[2] * z), .011, sl, b, 4, glow=True)
def p_studs(u, kind, s, col, col2):
    bc, S_ = u.box
    for x in (-.5, .5):
        for z in (-.45, .45): u.m.mesh(lathe([(.11, -.02), (.11, .07), (.09, .09), (0, .09)], 12), u.c('body_c', .15, 'gloss'), 'chest', bc + A(x * S_[0], S_[1], z * S_[2]), None, s)
def p_blockstack(u, kind, s, col, col2):
    bc, S_ = u.box; k = .3 * s; T = bc[1] + S_[1]; b = u.m.bone('top', (0, T, 0), 'chest')
    for i, (x, y, z) in enumerate(((-.62, 0, 0), (.6, 0, .05), (0, 1, 0))): brick(u, A(x * k, T + k * .62 + y * k * 1.2, z * k), k * .56, u.c((col or 'body_c', col2 or 'accent')[i % 2], 0, 'stone'), b, ry(.2 * i), 7.)
def p_blockfists(u, kind, s, col, col2):
    if hasattr(u, 'handL'):
        for h, d, b, r in (u.handL, u.handR): brick(u, h, .2 * u.k * (1 + .2 * u.a), u.c(col or 'accent', 0, 'stone'), b, None, 7.)
def p_arcade(u, kind, s, col, col2):
    bc, S_ = u.box; c = u.c; me = c(col or 'accent', 0, 'gloss'); brick(u, bc + A(0, S_[1], S_[2] * .12), A(S_[0] * 1.06, .1, S_[2] * 1.12), me, 'chest', rx(.12), 6.); brick(u, bc + A(0, -S_[1] * .52, S_[2] * 1.12), A(S_[0] * 1.02, .06, .17), me, 'chest', rx(.25), 6.)
    rod(u, bc + A(-.2, -S_[1] * .46, S_[2] * 1.2), bc + A(-.2, -S_[1] * .2, S_[2] * 1.25), .02, c('#dfe4ec', 0, 'metal'), 'chest'); ball(u, bc + A(-.2, -S_[1] * .18, S_[2] * 1.25), .055, c('#ff4a4a', 0, 'gloss'), 'chest')
    for i, cc in enumerate(('#ffe14a', '#5ae08a')): ball(u, bc + A(.08 + .13 * i, -S_[1] * .41, S_[2] * 1.22 + .02), A(.045, .025, .045), c(cc, 0, 'gloss'), 'chest', rx(.25), n=2)
    for e in (1, -1): brick(u, bc + A(e * S_[0] * 1.02, -.05, 0), A(.04, S_[1] * .96, S_[2] * 1.05), c(col2 or 'extra', 0, 'gloss'), 'chest', None, 7.)
def p_gamepad(u, kind, s, col, col2):
    bc, S_ = u.box; c = u.c; W, Hh = S_[0], S_[1]; f = S_[2] + .015; dk = c(INK, 0, 'gloss'); b = 'chest'
    for e in (1, -1):
        ball(u, bc + A(e * W * .82, -Hh * .5, .0), A(.24, .36, .2) * (1.1 if kind == 'big' else 1), u.skin, b, rz(e * .35), n=5); brick(u, bc + A(e * W * .55, Hh * .98, -.02), A(.2, .06, .12), c(col2 or 'accent', 0, 'gloss'), b, None, 5.)
        ball(u, bc + A(e * W * .3, -Hh * .5, f + .02), A(.1, .1, .05), dk, b); ball(u, bc + A(e * W * .3, -Hh * .5, f + .07), A(.075, .075, .03), c('#5a5468', 0, 'gloss'), b)
    o = bc + A(-W * .62, Hh * .12, f); brick(u, o, A(.13, .045, .04), dk, b, None, 6.); brick(u, o, A(.045, .13, .04), dk, b, None, 6.)
    for (x, y), cc in zip(((0, .09), (.09, 0), (0, -.09), (-.09, 0)), ('#ffd84a', '#ff5a5a', '#5ae08a', '#5ab0ff')): ball(u, bc + A(W * .62 + x, Hh * .12 + y, f), A(.042, .042, .035), c(cc, 0, 'gloss'), b)
def p_mimic(u, kind, s, col, col2):
    """a treasure chest that bites: the block is the box, this adds the lid (which is the head), teeth, tongue and gold"""
    bc, S_ = u.box; g = u.body; c = u.c; top = bc[1] + S_[1]; op = .62 + .1 * u.a; L = A(S_[0] * 1.02, S_[1] * .62, S_[2] * 1.02); hinge = A(0, top, -S_[2]); R = rx(-op); hc = hinge + R @ A(0, L[1] * .7, L[2])
    u.m.bones['head'] = (hinge, 'chest'); g.box(hc, L, .12, 'head', u.skin, 0, R); trim = c(col or GOLD, 0, 'metal'); u.set_head(hc, L, math.degrees(op)); u.head_bone = u.jaw_bone = 'head'
    for x in (-.62, .62): brick(u, hc + R @ A(x * S_[0], .02, 0), A(.055, L[1] * 1.04, L[2] * 1.05), trim, 'head', R, 6.); brick(u, bc + A(x * S_[0], 0, 0), A(.055, S_[1] * 1.03, S_[2] * 1.05), trim, 'chest', None, 6.)
    brick(u, A(0, top - .04, 0), A(S_[0] * .9, .05, S_[2] * .9), c('#3a0a1c', 0, 'gloss'), 'chest', None, 7.); brick(u, bc + A(0, S_[1] * .45, S_[2] * 1.02), A(.1, .12, .04), trim, 'chest', None, 5.)
    for i in range(6): x = lerp(-.8, .8, i / 5) * S_[0]; u.m.mesh(spike(.19 * s, .065 * s, 7, 3), c(col2 or '#ffffff', 0, 'gloss'), 'chest', A(x, top - .02, S_[2] * .88)); u.m.mesh(spike(.19 * s, .065 * s, 7, 3), c(col2 or '#ffffff', 0, 'gloss'), 'head', hc + R @ A(x * .97, -L[1] * .92, L[2] * .88), R @ rx(pi))
    u.m.mesh(tube([(0, top + .02, -.1), (0, top + .12, S_[2] * .8), (.05, top - .06, S_[2] * 1.35), (.1, top - .2, S_[2] * 1.5)], [.15, .15, .12, .05], 10, 12, flat=.35), c('#ff5a7a', 0, 'gloss'), 'chest')
    for i in range(7): t = i * 2.4; ball(u, A(math.sin(t) * .3 * (i > 0), top + .03, math.cos(t) * .2 * (i > 0) - .12), A(.085, .03, .085), c(GOLD, 0, 'metal'), 'chest', rx(.4 * (i % 3)), n=2)
def p_healthbar(u, kind, s, col, col2):
    """a boss needs a health bar over its head"""
    o = A(0, u.box[0][1] + u.box[1][1] + .62 * s, 0); b = u.m.bone('orbit2', o, 'body'); brick(u, o, A(.56, .085, .05) * s, u.c('#1a1622', 0, 'gloss'), b, None, 6.)
    for i, cc in enumerate(('#ff4a4a', '#ff8a2a', '#ffd84a', '#8ae05a', '#4ad87a')): brick(u, o + A((i - 2) * .205, 0, .03) * s, A(.092, .05, .04) * s, u.c(cc, 0), b, None, 6., glow=True)
def p_battlement(u, kind, s, col, col2):
    """castle teeth round the top of a block"""
    bc, S_ = u.box; y = bc[1] + S_[1] + .06
    for x, z in ((-1, 1), (0, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (0, -1), (1, -1)): brick(u, A(x * S_[0] * .82, y, z * S_[2] * .82), A(.13, .13, .12) * s, u.c(col or 'body_c', .06 * ((x + z) % 2), 'stone'), 'chest', None, 7.)
def p_kart(u, kind, s, col, col2):
    bc, S_ = u.box; c = u.c; b = 'chest'; red = c(col2 or 'extra', 0, 'gloss'); brick(u, bc + A(0, .1, S_[2] * .78), A(S_[0] * .82, .12, .2), u.skin, b, rx(.3), 4.); brick(u, bc + A(0, -.02, S_[2] * 1.02), A(S_[0] * 1.05, .05, .07), red, b, None, 5.)
    for e in (1, -1): ball(u, bc + A(e * S_[0] * .55, .1, S_[2] * .98), .065, c('#fff6c8'), b, glow=True); rod(u, bc + A(e * S_[0] * 1.02, 0, -.3), bc + A(e * S_[0] * 1.02, 0, .3), .05, red, b, 7)
    brick(u, bc + A(0, .28, -S_[2] * .5), A(.26, .26, .07), c('#2a2a34', 0, 'cloth'), b, rx(-.2), 4.); rod(u, bc + A(0, .18, S_[2] * .42), bc + A(0, .36, S_[2] * .2), .025, c('#2a2a34'), b); hoop(u, bc + A(0, .38, S_[2] * .17), .11, .025, c('#2a2a34', 0, 'gloss'), b, rx(.95), 18, 6)
def p_kartdriver(u, kind, s, col, col2):
    """a little driver in the seat; the face goes on this head"""
    bc, S_ = u.box; g = u.body; c = u.c; k = 1 + .15 * u.a; hc = bc + A(0, .74 * k, -.12); sk = c(col or '#ffb0a0', 0, 'fur'); u.m.bones['head'] = (bc + A(0, .45, -.12), 'chest'); r = A(.33, .3, .3) * k
    g.ball(bc + A(0, .32, -.14), A(.2, .24, .18), 'chest', c('extra', 0, 'cloth'), .03); g.ball(hc, r, 'head', sk, .03); g.ball(hc + A(0, -.08, .24), A(.15, .11, .12), 'head', c('#fff0e0', 0, 'fur'), .05)
    for e in (1, -1): g.limb([bc + A(e * .18, .42, -.1), bc + A(e * .26, .36, .08), bc + A(e * .1, .4, S_[2] * .16)], [.06, .05, .06], 'chest', sk, .03, 5)
    u.set_head(hc, r); u.muz = dict(c=hc + A(0, -.08, .24), r=.14, w=34, nose=24, k=1.); K.eyes(u, 'pixel', w=.055, h=.09, yaw=26, pitch=12); K.nose(u, 'button'); K.mouth(u, 'open'); K.ears(u, 'round', .9, inner='#ff8a8a'); K.hat(u, 'cap', .95, 'accent')
def p_spoiler(u, kind, s, col, col2):
    bc, S_ = u.box; k = s ** .5; brick(u, bc + A(0, .5 * k, -S_[2]), A(S_[0] * 1.15 * k, .03, .12), u.c(col or 'extra', 0, 'gloss'), 'chest', rx(.15), 5.)
    for e in (1, -1): rod(u, bc + A(e * .25, .1, -S_[2] * .95), bc + A(e * .25, .49 * k, -S_[2]), .025, u.c('#2a2a34'), 'chest')
def p_spoilerback(u, kind, s, col, col2):
    p, d, b, k = back_at(u, len(u.back) - 1); brick(u, p + A(0, .26, -.05), A(.32, .022, .1), u.c(col or 'accent', 0, 'gloss'), b, rx(.15), 5.)
    for e in (1, -1): rod(u, p + A(e * .1, -.02, 0), p + A(e * .1, .25, -.05), .02, u.c(INK), b)
def p_exhaust(u, kind, s, col, col2):
    blk = u.rec['plan'] == 'block'; o = u.box[0] + A(0, 0, -u.box[1][2]) if blk else vec(u.tail_base); b = 'chest' if blk else u.tail_parent
    for e in (1, -1): q = o + A(e * .14, .04, .06); u.m.mesh(tube([q, q + A(e * .02, .02, -.16), q + A(e * .03, .08, -.28)], .042 * s ** .5, 8, 6), u.c('#c8ccd8', 0, 'metal'), b); flame(u, b, q + A(e * .03, .09, -.29), norm(A(0, .15, -1)), .28 * s, .05 * s ** .5, ('#5ab0ff', '#a8e0ff', '#ffffff'))
def p_kartgun(u, *a):
    bc, S_ = u.box
    for e in (1, -1): rod(u, bc + A(e * S_[0] * .9, .12, .2), bc + A(e * S_[0] * .9, .12, .62), .055, u.c(STEEL, 0, 'metal'), 'chest', 8); ball(u, bc + A(e * S_[0] * .9, .12, .66), .075, u.c('#5ae08a', 0, 'gloss'), 'chest')
def p_jetpack(u, *a):
    p, d, b, k = back_at(u, len(u.back) // 2); o = p + d * .1 * u.k; c = u.c; R = frame(UP - d * .15 if abs(d[1]) < .85 else norm(A(0, .3, 1)))
    for e in (1, -1): q = o + A(e * .12, 0, -.02) * u.k; u.m.mesh(lathe([(0, .3), (.06, .26), (.09, .16), (.09, -.14), (.06, -.17), (.085, -.24), (0, -.2)], 12), c('#dfe4ec', 0, 'metal'), b, q, R, u.k); u.m.mesh(lathe([(0, .33), (.075, .22), (.095, .15), (0, .15)], 12), c('#e8402a', 0, 'gloss'), b, q, R, u.k); flame(u, b, q - R @ A(0, .22, 0) * u.k, -R[:, 1], .34 * u.k, .065 * u.k)
def p_boosters(u, kind, s, col, col2):
    bc, S_ = u.box; c = u.c; k = s ** .5
    for e in (1, -1): q = bc + A(e * (S_[0] + .1), -.18, 0); u.m.mesh(lathe([(0, .5), (.09, .36), (.12, .2), (.12, -.3), (.08, -.34), (.11, -.42), (0, -.36)], 12), lambda V: np.where(V[:, 1] > .2, c(col or 'accent', 0, 'gloss'), c('#ffffff', 0, 'gloss')), 'chest', q, None, k); flame(u, 'chest', q - A(0, .38 * k, 0), -UP, .4 * k, .09 * k)
def p_rocketfins(u, kind, s, col, col2):
    bc, S_ = u.box
    for t in (pi / 2 + .25, -pi / 2 - .25, pi): u.m.mesh(pillow([(0, .28), (.3, -.08), (.34, -.38), (.12, -.24), (0, -.2)], .045, .08), u.c(col or 'accent', 0, 'gloss'), 'chest', bc + A(math.sin(t) * S_[0] * .72, -S_[1] * .62, math.cos(t) * S_[0] * .72), ry(t - pi / 2), s)
def p_rocketnose(u, kind, s, col, col2): bc, S_ = u.box; u.m.mesh(lathe([(S_[0] * .78, 0), (S_[0] * .5, .16), (S_[0] * .2, .33), (0, .42)], 18), u.c(col or 'accent', 0, 'gloss'), 'chest', bc + A(0, S_[1] * .62, 0)); hoop(u, bc + A(0, S_[1] * .62, 0), S_[0] * .78, .028, u.c('#c8ccd8', 0, 'metal'), 'chest'); hoop(u, bc - A(0, S_[1] * .62, 0), S_[0] * .93, .03, u.c(col or 'accent', 0, 'gloss'), 'chest')
def p_porthole(u, *a):
    bc, S_ = u.box; q, n = u.m.hit(bc + A(0, -S_[1] * .34, 1.2), A(0, 0, -1))
    if q is not None: ball(u, q, A(.09, .09, .03), u.c('#7ad0ff', 0, 'gloss'), 'chest'); hoop(u, q, .095, .025, u.c('#c8ccd8', 0, 'metal'), 'chest', rx(pi / 2), 18, 5)
def p_thrust(u, *a): bc, S_ = u.box; u.m.mesh(lathe([(0, 0), (.16, 0), (.23, -.12), (.2, -.12), (0, -.04)], 14), u.c('#5a6470', 0, 'metal'), 'chest', bc - A(0, S_[1] * .98, 0)); flame(u, 'chest', bc - A(0, S_[1] * 1.08, 0), -UP, .48, .17)
def p_rockets(u, *a):
    for e in (1, -1): q = vec(u.chest) + A(e * u.girth * 1.4, .1, -.3); u.m.mesh(lathe([(0, .3), (.08, .18), (.09, -.12), (.06, -.18), (0, -.16)], 10), lambda V: np.where(V[:, 1] > .14, u.c('#e8402a', 0, 'gloss'), u.c('#ffffff', 0, 'gloss')), 'body', q, rx(1.25)); flame(u, 'body', q + A(0, -.06, -.18), A(0, -.3, -1), .3, .07)
def p_cartridge(u, kind, s, col, col2):
    bc, S_ = u.box; c = u.c; brick(u, bc + A(0, S_[1] * .34, S_[2]), A(S_[0] * .8, S_[1] * .46, .035), c(col or 'accent', 0, 'gloss'), 'chest', None, 7.); star(u, bc + A(0, S_[1] * .38, S_[2] + .04), .17, c(col2 or 'extra', 0, 'gloss'), 'chest')
    for x in np.linspace(-.32, .32, 6): brick(u, bc + A(x, -S_[1] * .98, 0), A(.045, .05, S_[2] * .7), c(GOLD, 0, 'metal'), 'chest', None, 7.)
def p_glitchhands(u, kind, s, col, col2):
    K_ = .15 * s ** .6
    for sg, S in SIDES:
        q = u.box[0] + A(sg * (u.box[1][0] + .38), -.1, .25); b = u.m.bone('arm.' + S, q, 'body')
        for j, (x, y, z) in enumerate(((0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (-.3, 2.1, .2), (.7, 2.2, .2), (1.6, 1.9, .2), (-1.2, .5, .5))): cubev(u, q + A(x * K_ * 1.05 * sg, y * K_ * 1.05, z * K_), K_ * .54, u.c((col or 'body_c', col2 or 'accent')[j % 2], .1 * (j % 3), 'pixel'), b)
def p_cubetail(u, kind, s, col, col2):
    bc, S_ = u.box; b = u.m.bone('tail1', (0, bc[1] - S_[1], 0), 'body')
    for i in range(4): cubev(u, A(.1 * math.sin(i * 1.7), bc[1] - S_[1] - .1 - .12 * i, .06 * math.cos(i * 2)), .13 - .028 * i, u.c(col or 'body_c', .12 * (i % 2), 'pixel'), b, ry(i * .5))
def p_neonlines(u, kind, s, col, col2):
    q = vec(u.chest); y = u.head_c + UP * u.hr[1] * .68; wrap(u, y, UP, .012, u.c(col or 'accent', .1), u.head_bone, R0=1.4, off=.008)
    for e in (1, -1):
        P = [p_ + n * .012 for p_, n in (u.m.hit(q + A(e * x, y_, 1.2), A(0, 0, -1)) for x, y_ in ((.05, .1), (.14, 0), (.06, -.1), (.12, -.22))) if p_ is not None]
        if len(P) > 2: u.m.mesh(tube(P, .013, 4, 12), u.c(col or 'accent', .2), 'body', glow=True)
def p_equaliser(u, kind, s, col, col2):
    for i, (x, h_) in enumerate(zip(np.linspace(-.75, .75, 9), (.4, .8, .55, 1.1, 1.5, 1.0, .65, .9, .35))): rod(u, A(x, .15, -.62), A(x, .15 + h_, -.62), .045, u.c((col or 'accent', '#ffe14a')[i % 2], 0), 'root', 5, glow=True)
def p_gears(u, kind, s, col, col2):
    for i, (q, n, b) in enumerate(scatter(u, round(4 * s), 23, .2, spread=1.4)): gearw(u, q - n * .01, .1 * s ** .5 * (1 + .3 * (i % 2)), u.c(col or 'accent', 0, 'metal'), b, frame(n))
def p_gearback(u, kind, s, col, col2): o = vec(u.chest) - A(0, 0, u.girth * .95); gearw(u, o, .4 * s ** .7 * u.k, u.c(col or 'accent', 0, 'metal'), u.m.bone('orbit2', o, 'chest'), rx(-pi / 2), .05)
def p_roboarm(u, kind, s, col, col2):
    h, d, b, r = u.handR; me = u.c(STEEL, 0, 'metal'); el = u.m.bones['fore.R'][0]
    for i, t in enumerate((.1, .4, .7)): ball(u, lerp(el, h, t), r * (1.0 + .15 * (i % 2)), me if i % 2 else u.c(col or 'extra', 0, 'metal'), b)
    for e in (1, -1): u.m.mesh(tube([h, h + d * r + A(e * r * .9, 0, 0), h + d * r * 2.1 + A(e * r * .3, 0, 0)], [r * .45, r * .3, r * .1], 7, 7), me, b)
def p_springbase(u, kind, s, col, col2):
    """lifts the whole Uni up onto a spring"""
    h_ = .3 * s; dy = A(0, h_, 0); u.springy = h_; r = .17
    for g in u.m.clays:
        for sh in g.shapes: f = sh.f; sh.f = (lambda P, f=f: f(P - dy)); sh.lo, sh.hi = sh.lo + dy, sh.hi + dy
        g.paints = [((lambda P, fn=q[0]: fn(P - dy)), *q[1:]) for q in g.paints]
    for q in u.m.hard: q['V'] = q['V'] + dy
    u.m.bones = {b: (vec(p) + (dy if b not in ('root', 'move') else 0), par) for b, (p, par) in u.m.bones.items()}
    u.head_c = u.head_c + dy; u.muz = dict(u.muz, c=vec(u.muz['c']) + dy); u.neck = (vec(u.neck[0]) + dy, u.neck[1]); u.chest = vec(u.chest) + dy; u.back = [(p + dy, d, b, k) for p, d, b, k in u.back]; u.bodyline = (vec(u.bodyline[0]) + dy, vec(u.bodyline[1]) + dy, u.bodyline[2])
    for S in 'LR':
        if hasattr(u, 'eyeb' + S): q, r_ = getattr(u, 'eyeb' + S); setattr(u, 'eyeb' + S, (vec(q) + dy, r_))
        if hasattr(u, 'hand' + S): h, d, b, r2 = getattr(u, 'hand' + S); setattr(u, 'hand' + S, (vec(h) + dy, d, b, r2))
    u.m.mesh(tube([(math.cos(t * 4 * tau) * r, .03 + h_ * t, math.sin(t * 4 * tau) * r) for t in np.linspace(0, 1, 40)], .032, 6, 60), u.c(col or '#c8ccd8', 0, 'metal'), 'move'); u.m.mesh(lathe([(0, 0), (.24, 0), (.24, .04), (0, .05)], 18), u.c('accent', 0, 'gloss'), 'move'); u.gait = 'bounce'
def p_visor(u, kind, s, col, col2):
    """a knight's helmet round the head, face open"""
    C, r = u.head_c, u.hr * 1.07; me = u.c(col or 'accent', 0, 'metal'); R = u.head_R; b = u.head_bone; brick(u, C + R @ A(0, r[1] * .78, 0), A(r[0] * 1.02, r[1] * .36, r[2] * 1.04), me, b, R, 5.)
    for e in (1, -1): brick(u, C + R @ A(e * r[0] * .95, -r[1] * .12, r[2] * .1), A(.06, r[1] * .7, r[2] * .75), me, b, R, 5.)
    brick(u, C + R @ A(0, 0, -r[2] * .92), A(r[0] * .95, r[1] * .85, .07), me, b, R, 5.); brick(u, C + R @ A(0, r[1] * .52, r[2] * .96), A(r[0], .045, .06), u.c('#ffd84a', 0, 'metal'), b, R, 5.)
def p_plume(u, kind, s, col, col2):
    p = u.head_c + u.head_up * u.hr[1] * 1.15; b = u.m.bone('top', p, u.head_bone)
    for i in range(4): cubev(u, p + A(0, .06 + .11 * i * (1 - .1 * i), -.1 * i), .075 * s ** .5 * (1 - .06 * i), u.c(col or 'extra', .08 * (i % 2)), b)
def p_boomerangs(u, *a):
    for p in floaters(u, 3, 1.5, .7, 1.6): u.m.mesh(pillow([(-.28, .16), (-.2, .22), (0, .1), (.2, .22), (.28, .16), (.05, -.05), (-.05, -.05)], .03, .07), u.c('#ffd84a', 0, 'gloss'), orbit_bone(u), p, frame(A(.3, 1, 0), p * A(1, 0, 1)))
def p_tileshell(u, kind, s, col, col2):
    """a shell made of toy tiles"""
    ac, ab = u.abd; K_ = ab * s ** .5; o = ac + A(0, ab * .25, .12)
    for x in (-1, 0, 1):
        for z in (-1, 0, 1, 2): brick(u, o + A(x * K_ * .52, .12 - .05 * (x * x + (z - .5) ** 2 * .6), z * K_ * .52), A(K_ * .255, K_ * .3, K_ * .255), u.c((col or 'body_c', col2 or 'belly')[(x + z) % 2], 0, 'gloss'), 'tail1' if z < 1 else 'chest', None, 6.)
def p_icetop(u, kind, s, col, col2):
    bc, S_ = u.box; sl = u.c(col or '#ffffff'); g = cloud_puff(u, 'hat', [(bc + A(math.sin(t) * S_[0] * .7, S_[1] * .98, math.cos(t) * S_[2] * .7), .2) for t in np.linspace(0, tau, 9)[:-1]] + [(bc + A(0, S_[1] * 1.05, 0), .32)], sl, 'chest', 700)
    for x, L in ((-.75, .4), (-.3, .28), (.25, .42), (.72, .3)): g.cone(bc + A(x * S_[0], S_[1] * .95, S_[2]), bc + A(x * S_[0], S_[1] * (.95 - L), S_[2] * 1.02), .09, .03, 'chest', sl, .05)
def p_icicles(u, kind, s, col, col2):
    bc, S_ = u.box
    for x, z, k in ((-.8, .8, 1), (.85, .7, .8), (.7, -.8, 1.1), (-.75, -.75, .9)): u.m.mesh(spike(.2 * k, .05, 6, 2), u.c(col or '#d8f4ff', 0, 'gloss'), 'chest', bc + A(x * S_[0], -S_[1] * .95, z * S_[2]), rx(pi), flat=True)
def p_wax(u, kind, s, col, col2):
    for t in np.linspace(0, tau, 8)[:-1]: ball(u, (math.sin(t) * .44, .04, math.cos(t) * .44), A(.12, .05, .12), u.c(col or 'body_c', 0, 'gloss'), 'root')
def p_saucer(u, kind, s, col, col2): u.m.mesh(lathe([(0, .1), (.38, .09), (.52, .16), (.54, .14), (.4, .05), (0, .05)], 22), u.c(col or '#c89a3a', 0, 'metal'), 'body'); hoop(u, (.62, .13, 0), .08, .022, u.c(col or '#c89a3a', 0, 'metal'), 'body', rx(pi / 2), 14, 5)
def p_extracandles(u, kind, s, col, col2):
    for S, (p, b) in u.shoulders.items(): q = p + A(0, .02, 0); rod(u, q, q + A(0, .22, 0), .07, u.c(col or 'body_c', 0, 'gloss'), b, 9); flame(u, b, q + A(0, .24, 0), UP, .22, .06)
def p_lanterncage(u, kind, s, col, col2):
    """glowing panes and bars round a block body"""
    bc, S_ = u.box; r = S_[0]; me = u.c(col or 'body_c', 0, 'metal')
    for y in (-.92, .92): hoop(u, bc + A(0, y * S_[1], 0), r * 1.05, .045, me, 'chest')
    for t in (.95, 1.75, 2.55, -.95, -1.75, -2.55): rod(u, bc + A(math.sin(t) * r * 1.03, -S_[1] * .92, math.cos(t) * r * 1.03), bc + A(math.sin(t) * r * 1.03, S_[1] * .92, math.cos(t) * r * 1.03), .024, me, 'chest', 6)
    for t0, t1 in ((1.0, 1.7), (1.82, 2.5), (-1.7, -1.0), (-2.5, -1.82), (2.62, 3.66)): u.m.mesh(sheet([[bc + A(math.sin(t) * r * 1.012, y * S_[1] * .78, math.cos(t) * r * 1.012) for t in np.linspace(t0, t1, 4)] for y in (-1, 1)], .012), u.c('#ffd86a'), 'chest', glow=True)
def p_cauldronrim(u, kind, s, col, col2):
    bc, S_ = u.box; me = u.c(col or '#5a5468', 0, 'metal'); hoop(u, bc + A(0, S_[1] * .72, 0), S_[0] * .86, .065, me, 'chest')
    for e in (1, -1): hoop(u, bc + A(e * S_[0] * 1.02, S_[1] * .3, 0), .1, .022, me, 'chest', rx(pi / 2), 14, 5)
def p_brew(u, kind, s, col, col2):
    bc, S_ = u.box; y = bc[1] + S_[1] * .72
    for i, t in enumerate(np.linspace(0, tau, 8)[:-1]): ball(u, A(math.sin(t) * .3, y, math.cos(t) * .3), A(.12, .07, .12) * s, u.c(col or '#7af0a0', .1 * (i % 2)), 'chest', glow=True)
    for t in (.8, 2.9, 4.6): u.m.mesh(tube([(math.sin(t) * .4, y, math.cos(t) * .4), (math.sin(t) * .5, y - .08, math.cos(t) * .5), (math.sin(t) * .53, y - .24, math.cos(t) * .53)], [.05, .05, .035], 6, 6), u.c(col or '#7af0a0'), 'chest', glow=True)
def p_bunnyincauldron(u, kind, s, col, col2):
    """a bunny looking out of the pot; the face goes on this head"""
    bc, S_ = u.box; g = u.body; k = 1 + .12 * u.a; hc = bc + A(0, S_[1] * .7 + .34 * k, 0); r = A(.36, .33, .32) * k; sk = u.c(col or 'body_c', 0, 'fur'); u.m.bones['head'] = (bc + A(0, S_[1] * .5, 0), 'chest'); g.ball(bc + A(0, S_[1] * .62, 0), A(.26, .22, .24), 'head', sk, 0); g.ball(hc, r, 'head', sk, .06)
    for e in (1, -1): g.ball(hc + A(e * .13, -.12, .24), .11, 'head', sk, .06); ball(u, bc + A(e * .3, S_[1] * .78, S_[2] * .82), A(.1, .085, .1), sk, 'head')
    g.paints = []; u.skin = u.lidslot = sk; u.mat = 'fur'; u.set_head(hc, r); u.muz = dict(c=hc + A(0, -.1, .2), r=.14, w=30, nose=24, k=1.); K.eyes(u, 'cute', w=.085, h=.115, yaw=32, pitch=8, iris='accent'); K.nose(u, 'tri', .8, '#ff8ab0'); K.mouth(u, 'cat'); K.ears(u, 'long', 1.15, inner='#ffc8e0'); K.cheeks(u); u.neck = (bc + A(0, S_[1] * .8, 0), UP)
def p_bunnyhat(u, kind, s, col, col2): K.hat(u, 'wizard', .7, col or 'accent')
def p_bristles(u, kind, s, col, col2):
    """a broom's brush instead of legs"""
    g = u.m.clay('bristle', .045, 1100); sl = u.c(col or 'body_c', 0, 'wood'); W = u.girth; k = s ** .5; g.cyl((0, .36, 0), (0, .5, 0), W * 1.25, W * .95, 'body', sl, 0)
    for i in range(16): t = tau * i / 16; r = 1.0 if i % 2 else .6; d = A(math.sin(t), 0, math.cos(t)); g.limb([d * W * r * .8 + A(0, .5, 0), d * W * r * 1.7 * k + A(0, .25, 0), d * W * r * 2.3 * k + A(0, .01, 0)], [.09, .085, .03], 'body', u.c(col or 'body_c', -.1 * (i % 3), 'wood'), .02, 5)
    for y, k_ in ((.5, 1.12), (.43, 1.35)): hoop(u, (0, y, 0), W * k_, .035, u.c('extra', 0, 'cloth', '#c83a3a'), 'body')
