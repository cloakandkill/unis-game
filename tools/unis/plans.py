"""
UNIS — body plans. A plan sculpts the body, sets up the bones and says where the
sockets are (head, neck, back line, tail base, wing roots ...). parts.py then adds
faces, ears, wings, hats and so on. `o` holds the options from js/uni-shapes.js;
every plan's options and their defaults are in its O(...) line.
u.a is the age: 0 for the base form, 1 for the final form. Babies are all head;
grown-ups get longer legs, necks and snouts.
"""
import math, random
import numpy as np
from sculpt import *
import parts as P_
from parts import D, SIDES, INK

class Uni:
    def __init__(u, sp, rec, stage):
        u.sp, u.look, u.rec, u.stage, u.a = sp, {k: v for k, v in sp['look'].items() if v is not None}, rec, stage, (0, .36, .7, 1.)[stage]
        u.pal = Palette(); u.m = Model(u.pal); u.c = lambda src, sh=0., mat='skin', fb=None: u.pal(src, sh, mat, fb); u.rnd = random.Random(sp['id'].split('_')[0])
        u.k = 1.; u.mat = rec.get('skin', 'skin'); u.skin = u.c(rec.get('skinCol', 'body_c'), 0, u.mat); u.lidslot = u.skin; u.browc = 'body_c>#1e1a24:0.6'; u.eartip = None
        u.m.bone('root', (0, 0, 0)); u.m.bone('move', (0, 0, 0), 'root'); u.back, u.toes, u.shoulders, u.sh_r, u.fwd = [], [], {}, .15, FWD; u.jaw_bone = 'head'; u.gait = 'biped'; u.floats = 0.; u.belly = None; u.neck_bone = 'chest'; u.head_f, u.head_up, u.head_R = FWD, UP, np.eye(3); u.head_bone = 'head'; u.extra_heads = []; u.legsets = []
    def set_head(u, c, r, pitch=0., yaw=0., bone='head'):
        u.head_c, u.hr = vec(c), vec(r); u.head_R = ry(math.radians(yaw)) @ rx(math.radians(-pitch)); u.head_up, u.head_f = u.head_R[:, 1], u.head_R[:, 2]; u.head_bone = u.jaw_bone = bone; u.muz = dict(c=u.head_c, r=float(np.mean(u.hr)), w=15, nose=-6, k=1.)
    def head_hit(u, yaw, pitch, only=None): d = u.head_R @ D(yaw, pitch); return u.m.hit(u.head_c + d * u.hr.max() * 2.3, -d, only)
    def muz_hit(u, yaw, pitch): d = u.head_R @ D(yaw, pitch); return u.m.hit(vec(u.muz['c']) + d * max(u.muz['r'] * 3.2, .5), -d)
    def body_bones(u, hip, chest, head_at, neck=None):
        b = u.m.bone; b('body', hip, 'move'); b('chest', chest, 'body')
        if neck is not None: b('neck', neck, 'chest'); b('head', head_at, 'neck')
        else: b('head', head_at, 'chest')
def O(rec, **d): o = dict(d); o.update({k: v for k, v in (rec.get('body') or {}).items()}); return o
def g_(a, x): return 1 + a * x   # growth

def sculpt_head(u, g, c, o, bone='head'):
    """skull + muzzle. o: head [w, h, d], headShape: ball | box | wide | long, snout [length, radius, drop], cheek, jaw"""
    a = u.a; hw, hh, hd = o['head']; sh = o.get('headShape', 'ball'); s = o.get('snout'); sk = u.skin; R = u.head_R; J = lambda x, y, z: vec(c) + R @ A(x, y, z)
    if sh == 'box': g.box(c, (hw, hh, hd), min(hw, hh, hd) * .38, bone, sk, .05, R)
    elif sh == 'flat': g.box(c, (hw, hh, hd), min(hw, hh, hd) * .75, bone, sk, .05, R)
    elif sh == 'wedge': g.ball(c, (hw, hh, hd), bone, sk, .1, R); g.cone(J(0, -hh * .1, hd * .2), J(0, -hh * .5, hd * .55), hw * .72, hw * .55, bone, sk, .12)
    elif sh == 'pear': g.ball(c, (hw * .86, hh, hd * .9), bone, sk, .1, R); g.ball(J(0, -hh * .4, hd * .06), (hw, hh * .62, hd * .95), bone, sk, .16, R)
    elif sh == 'heart': g.ball(J(0, .1 * hh, 0), (hw, hh * .88, hd), bone, sk, .1, R); g.ball(J(0, -.45 * hh, .12 * hd), (hw * .62, hh * .5, hd * .7), bone, sk, .18, R)
    else: g.ball(c, (hw, hh, hd), bone, sk, .1, R)
    ch = o.get('cheek', 0)
    if ch: [g.ball(J(sg * hw * .62, -hh * .38, hd * .42), hw * .42 * ch, bone, sk, .1) for sg in (1, -1)]
    if s:
        L, r, drop = s[0] * g_(a, .45), s[1] * g_(a, .06), s[2] if len(s) > 2 else .1; wide = s[3] if len(s) > 3 else 1.; q0, q1 = J(0, -drop * .7, hd * .45), J(0, -drop - .04 * a, hd * .72 + L); col = u.c(o['muzCol'], 0, u.mat) if o.get('muzCol') else sk
        if wide == 1: g.cone(q0, q1, r * 1.25, r, bone, col, .1)
        else: g.ball(lerp(q0, q1, .55), (r * wide * 1.15, r, np.linalg.norm(q1 - q0) * .62 + r * .6), bone, col, .1, R)
        g.ball(q1 + R @ A(0, r * .18, 0), (r * 1.02 * wide, r * .85, r * .8), bone, col, .06, R)
        u.muz = dict(c=q1, r=r * max(1., wide * .9), w=34 if wide == 1 else 40, nose=o.get('noseP', 22), k=1.)
        if o.get('jaw'): g.ball(lerp(q0, q1, .72) - R @ A(0, r * .62, 0), (r * .85 * wide, r * .42, L * .5 + r * .5), bone, u.c('belly', 0, u.mat) if o['jaw'] == 'belly' else sk, .03, R)
    if o.get('brow'): [g.ball(J(sg * hw * .42, hh * .34, hd * .72), (hw * .34, hh * .14, hd * .2), bone, sk, .07, R) for sg in (1, -1)]

def legs4(u, g, o, xs, ytop, zs, col=None):
    """four (or more) walking legs; o: leg length, legr radius, foot: paw | hoof | claw | stump, sprawl"""
    a = u.a; r = o['legr'] * g_(a, .1); foot = o.get('foot', 'paw'); sp = o.get('sprawl', 0.); sk = u.skin; dk = u.c('body_c', -.12, u.mat); n = len(zs)
    for i, z in enumerate(zs):
        hind = z < 0
        for s, S in SIDES:
            nm = 'leg.%d%s' % (i, S); lo = 'shin.%d%s' % (i, S); x = xs * s; hipp = A(x * .82, ytop, z); kn = A(x * (1 + sp * .9) + s * sp * .16, ytop * (.5 + .2 * sp), z + (.07 if hind else -.03) * g_(a, .6)); an = A(x * (1 + sp * 1.2) + s * sp * .22, r * 1.05, z + (-.03 if hind else .0)); ft = an + A(0, -.01, r * .55)
            u.m.bone(nm, hipp, 'body' if hind else 'chest'); u.m.bone(lo, kn, nm); g.ball(lerp(hipp, kn, .3), (r * 1.5, r * 1.9, r * (2.1 if hind else 1.65)), nm, sk, .1)
            g.cone(hipp, kn, r * 1.45, r * 1.02, nm, sk, .09)
            if hind and not sp and ytop > .42: hk = A(x, ytop * .34, z - .1 * g_(a, .5)); g.cone(kn, hk, r * 1.0, r * .82, lo, sk, .05); g.cone(hk, an, r * .82, r * .8, lo, sk, .04)
            else: g.cone(kn, an, r * 1.0, r * .86, lo, sk, .05)
            fc = u.c(o.get('footCol'), 0, u.mat) if o.get('footCol') else sk
            if foot == 'paw': g.ball(ft, (r * 1.22, r * .92, r * 1.45), lo, fc, .04); [g.ball(ft + A(e * r * .62, -r * .22, r * 1.05), r * .5, lo, fc, .02) for e in (-1, 0, 1)]
            elif foot == 'hoof': g.cyl(A(an[0], 0, an[2] + .01), A(an[0], r * 1.15, an[2]), r * 1.28, r * .98, lo, u.c(o.get('hoofCol', '#3a2e2a'), 0, 'bone'), .0, .02)
            elif foot == 'claw': g.ball(ft, (r * 1.25, r * .85, r * 1.4), lo, sk, .04); u.toes.append((ft, FWD, lo, r * 1.25))
            elif foot == 'stump': g.cyl(A(an[0], 0, an[2]), A(an[0], r * 1.6, an[2]), r * 1.3, r * 1.1, lo, sk, .05, .04); [u.m.mesh(grid_sphere(2), u.c('#efe4cf', 0, 'bone'), lo, A(an[0] + e * r * .7, r * .3, an[2] + r * 1.1), None, r * .36) for e in (-1, 0, 1)]
            elif foot == 'flipper': g.ball(A(an[0] + s * r * 1.3, r * .5, an[2] + .06), (r * 2.4, r * .5, r * 1.5), lo, sk, .06, ry(-s * .5))
            if foot == 'paw': u.toes.append((ft, FWD, lo, r * 1.1))
            u.legsets.append((nm, lo, i, s))

# ======================================================================
def quad(u, g):
    """four legs: wolves, cats, horses, goats, lions, small dragons"""
    o = O(u.rec, len=.72, r=.3, chest=1.08, hip=1., leg=.42, legr=.1, neck=.1, nang=62, head=[.46, .42, .41], snout=[.13, .17, .1], hump=0, sag=0, foot='paw', legs=4, tilt=0); a = u.a; m = u.m; sk = u.skin
    L, R, ll = o['len'] * g_(a, .28), o['r'] * g_(a, .12), o['leg'] * g_(a, .62); by = ll + R * .72; hip, ch = A(0, by - .02, -L / 2), A(0, by + .03 + .04 * a, L / 2)
    hs = 1 - .2 * a; o['head'] = [x * hs for x in o['head']]; na = math.radians(o['nang']); nd = A(0, math.sin(na), math.cos(na)); nb = ch + A(0, R * .45, R * .35); nl = o['neck'] * g_(a, 1.1) + o['head'][1] * .75; hc = nb + nd * nl
    u.body_bones(A(0, by, -L * .3), A(0, by, L * .3), hc - nd * o['head'][1] * .5, nb); u.m.bones['neck'] = (nb - nd * .05, 'chest')
    g.ball(hip, (R * .98 * o['hip'], R * 1.0 * o['hip'], R * 1.08), 'body', sk, .1); g.ball(ch, (R * o['chest'], R * 1.08 * o['chest'], R * 1.05), 'chest', sk, .1); mid = (hip + ch) / 2 - A(0, o['sag'] * R - .0, 0); g.cone(hip, mid, R * .94 * o['hip'], R * .9, 'body', sk, .14); g.cone(mid, ch, R * .9, R * .98 * o['chest'], 'chest', sk, .14)
    if o['hump']: g.ball(ch + A(0, R * .75, -R * .2), (R * .8, R * .7 * o['hump'], R * .9), 'chest', sk, .16)
    nr = min(o['head'][0] * .62, R * .82) * o.get('neckr', 1.); g.cone(nb - nd * .06, lerp(nb, hc, .8), nr * 1.12, nr * .92, 'neck', sk, .13); u.neck_r = nr
    u.set_head(hc, o['head'], o['tilt']); sculpt_head(u, g, hc, o)
    zs = [L / 2, -L / 2] if o['legs'] == 4 else [L / 2 + .04, L / 6, -L / 6, -L / 2 - .04]; legs4(u, g, o, R * .78, by - R * .15, zs)
    u.neck = (lerp(nb, hc, .22), nd); u.neck_bone = 'neck'; u.girth = R; u.chest = ch + A(0, 0, 0); u.tail_base, u.tail_dir, u.tail_parent = hip + A(0, R * .35, -R * .86), A(0, .3, -1), 'body'
    u.wing_root = lambda s: ch + A(s * R * .55, R * .72, -R * .5); u.wing_bone = 'chest'; u.shoulders = {S: (ch + A(s * R * .92, R * .35, 0), 'chest') for s, S in SIDES}; u.sh_r = R * .5
    ts = np.linspace(0, 1, 6 + round(2 * a)); u.back = [(lerp(ch, hip, t) + A(0, R * (.98 + o['hump'] * .45 * (1 - t)), -.02), norm(A(0, 1, -.25 + -.3 * t)), 'chest' if t < .5 else 'body', 1 - .3 * abs(t - .35)) for t in ts]
    u.belly = lambda P: np.maximum(P[:, 1] - (by - R * .32 + np.clip((P[:, 2] - L * .35) * 1.3, 0, R * 1.3)), np.abs(P[:, 0]) - R * .72); u.bodyline = (hip, ch, R); u.gait = o.get('gait', 'quad'); u.socks_y = ll * .42; return o

def drake(u, g):
    """a dragon or dinosaur up on two legs with a heavy tail"""
    o = O(u.rec, h=.52, r=.36, neck=.1, lean=.12, leg=.24, legr=.14, arm=.24, armr=.075, head=[.43, .39, .4], snout=[.16, .19, .09, 1.25], foot='claw', tilt=0, neckr=1.); a = u.a; sk = u.skin
    R, H = o['r'] * g_(a, .12), o['h'] * g_(a, .4); ll = o['leg'] * g_(a, .7) + .1; hs = 1 - .22 * a; o['head'] = [x * hs for x in o['head']]; hip = A(0, ll + R * .55, -.08); ch = hip + A(0, H, o['lean'] + .06 * a); nl = o['neck'] * g_(a, 2.2); nk = ch + A(0, R * .45, .02); hc = nk + A(0, nl + o['head'][1] * .72, .12 + nl * .35)
    u.body_bones(hip, lerp(hip, ch, .6), hc - A(0, o['head'][1] * .5, .06), nk)
    g.ball(hip, (R, R * 1.02, R * .98), 'body', sk, .1); g.cone(hip, ch, R * .94, R * .68, 'body', sk, .16); g.ball(ch, (R * .82, R * .72, R * .72), 'chest', sk, .12); nr = min(R * .62, o['head'][0] * .6) * o['neckr']; g.limb([ch, nk + A(0, nl * .4, -.02), hc - A(0, .05, .05)], [R * .66, nr, nr * .9], ['chest', 'neck'], sk, .12, 6); u.neck_r = nr
    u.set_head(hc, o['head'], o['tilt']); sculpt_head(u, g, hc, o); r = o['legr'] * g_(a, .15)
    for s, S in SIDES:
        x = s * R * .74; hp, kn, an = hip + A(x, -.04, .02), A(x * 1.22, ll * .62, .12), A(x * 1.2, r * .75, -.02); nm, lo = 'leg.' + S, 'shin.' + S; u.m.bone(nm, hp, 'body'); u.m.bone(lo, kn, nm); g.ball(lerp(hp, kn, .35), (r * 1.45, r * 1.95, r * 1.75), nm, sk, .1); g.cone(kn, an, r * 1.0, r * .78, lo, sk, .06); ft = an + A(0, -r * .1, r * .85); g.ball(ft, (r * 1.05, r * .62, r * 1.45), lo, sk, .06); u.toes.append((ft + A(0, -r * .05, r * .35), FWD, lo, r * 1.0)); u.legsets.append((nm, lo, 0, s))
        if o['arm']:
            q = ch + A(s * R * .72, -.02, R * .18); al = o['arm'] * g_(a, .5); el, hd = q + A(s * al * .5, -al * .55, .02), q + A(s * al * .42, -al * .75, al * .75); ar = o['armr'] * g_(a, .25); an_, fo = 'arm.' + S, 'fore.' + S; u.m.bone(an_, q, 'chest'); u.m.bone(fo, el, an_); g.cone(q, el, ar * 1.35, ar, an_, sk, .06); g.cone(el, hd, ar, ar * .85, fo, sk, .04); g.ball(hd, ar * 1.15, fo, sk, .03); u.toes.append((hd, norm(A(0, -.5, 1)), fo, ar * 1.2)); u.shoulders[S] = (q + A(0, .04, 0), an_)
        else: u.shoulders[S] = (ch + A(s * R * .74, .06, 0), 'chest')
    u.sh_r = R * .42; u.neck = (lerp(nk, hc, .2), norm(hc - nk)); u.neck_bone = 'neck'; u.girth = R; u.chest = ch; u.tail_base, u.tail_dir, u.tail_parent = hip + A(0, -R * .28, -R * .72), A(0, -.12, -1), 'body'; u.wing_root = lambda s: ch + A(s * R * .36, .1, -R * .55); u.wing_bone = 'chest'
    n = 7 + round(2 * a); pts = [hc + A(0, o['head'][1] * .85, -o['head'][2] * .5), nk + A(0, nl * .3, -nr * .9), ch + A(0, 0, -R * .7), hip + A(0, .1, -R * .96)]; C = curve(pts, n); u.back = []
    for i, q in enumerate(C): t = i / (n - 1); p2, nn = u.m.hit(q + A(0, .25, -.9), norm(A(0, -.22, .9))); p2 = q if p2 is None else p2; u.back.append((p2, norm(nn + A(0, .45, 0)) if nn is not None else UP, 'head' if t < .12 else 'neck' if t < .34 else 'chest' if t < .66 else 'body', .75 + .35 * math.sin(pi * t)))
    yb = hip[1]; u.belly = lambda P: np.maximum(np.sqrt((P[:, 0] / (R * .66)) ** 2 + ((P[:, 1] - lerp(yb, ch[1], .28)) / (H * .62 + R * .75)) ** 2) - 1, (-P[:, 2] + hip[2] + .05)) * R * .6; u.bodyline = (hip, ch, R); u.gait = o.get('gait', 'biped'); u.socks_y = ll * .4; return o

def biped(u, g):
    """little people: vampires, gnomes, golems, goblins, heroes"""
    o = O(u.rec, head=[.5, .46, .44], h=.42, w=.3, d=.25, waist=.95, leg=.2, legr=.115, arm=.34, armr=.085, hand=.105, foot='shoe', neck=.0, pose='down', stance=.6, tilt=0, belly=0, shoulders=1., hunch=0, robe=0); a = u.a; sk = u.skin; c = u.c
    hs = 1 - .2 * a; o['head'] = [x * hs for x in o['head']]; W, Dp, H = o['w'] * g_(a, .14), o['d'] * g_(a, .1), o['h'] * g_(a, .42); ll = o['leg'] * g_(a, 1.0) + .1; hy = ll + W * .25; hip = A(0, hy, 0); sh = A(0, hy + H, .0 + o['hunch'] * .5); hc = sh + A(0, o['neck'] * g_(a, 1) + o['head'][1] * .84, o['hunch'] * .45 + .02)
    top, bot = u.slot('top'), u.slot('bottom'); u.body_bones(hip, lerp(hip, sh, .5), hc - A(0, o['head'][1] * .72, 0)); mid = lerp(hip, sh, .45)
    g.ball(hip, (W * .92 * o['waist'], W * .72, Dp * .98), 'body', bot, .08); g.cone(hip, sh, 0, 0, 'chest', top, 0) if 0 else None
    g.ball(mid, (W * o['waist'], H * .55 + .06, Dp), 'chest', top, .1); g.ball(sh - A(0, .06, 0), (W * o['shoulders'], W * .55, Dp * .9), 'chest', top, .1)
    if o['belly']: g.ball(lerp(hip, sh, .32) + A(0, 0, Dp * .35), (W * 1.02 * o['belly'], W * .92 * o['belly'], Dp * .95 * o['belly']), 'chest', top, .1)
    if o['neck']: g.cone(sh, hc, W * .42, W * .38, 'head', sk, .05)
    if o['hunch']: g.ball(sh + A(0, .04, -Dp * .55), (W * .8, W * .62, Dp * .8), 'chest', top, .12)
    u.set_head(hc, o['head'], o['tilt']); sculpt_head(u, g, hc, o); r = o['legr'] * g_(a, .12)
    for s, S in SIDES:
        x = s * W * o['stance']; hp, kn, an = A(x * .85, hy - .03, 0), A(x, ll * .52 + .03, .02), A(x, r * .95, 0); nm, lo = 'leg.' + S, 'shin.' + S; u.m.bone(nm, hp, 'body'); u.m.bone(lo, kn, nm); shoe = u.slot('shoes')
        if not o['robe']:
            g.cone(hp, kn, r * 1.2, r * 1.02, nm, bot, .06); g.cone(kn, an, r * 1.0, r * .92, lo, u.slot('socks', bot), .03)
        ft = A(x + s * .015, r * .62, r * .62); fk = o['foot']
        if fk == 'shoe': g.ball(ft, (r * 1.12, r * .74, r * 1.6), lo, shoe, .03)
        elif fk == 'boot': g.ball(ft, (r * 1.18, r * .8, r * 1.6), lo, shoe, .03); g.cyl(A(x, r * .5, 0), A(x, r * 2.3, 0), r * 1.1, r * 1.25, lo, shoe, .02, .02)
        elif fk == 'paw': g.ball(ft, (r * 1.3, r * .85, r * 1.6), lo, sk, .04); [g.ball(ft + A(e * r * .7, -r * .12, r * 1.15), r * .5, lo, sk, .02) for e in (-1, 0, 1)]; u.toes.append((ft + A(0, 0, r * .3), FWD, lo, r * 1.1))
        elif fk == 'hoof': g.cyl(A(x, 0, .02), A(x, r * 1.2, .0), r * 1.35, r * 1.0, lo, c('#3a2e2a', 0, 'bone'), .0, .02)
        elif fk == 'curl': g.ball(ft, (r * 1.05, r * .74, r * 1.5), lo, shoe, .03); g.limb([ft + A(0, -r * .1, r * 1.0), ft + A(0, 0, r * 2.2), ft + A(0, r * .9, r * 2.6), ft + A(0, r * 1.1, r * 2.0)], [r * .6, r * .4, r * .2], lo, shoe, .03, 7)
        elif fk == 'block': g.box(A(x, r * .8, r * .4), (r * 1.25, r * .8, r * 1.7), .04, lo, shoe, .0)
        elif fk == 'claw': g.ball(ft, (r * 1.1, r * .7, r * 1.4), lo, sk, .04); u.toes.append((ft + A(0, 0, r * .3), FWD, lo, r * 1.05))
        u.legsets.append((nm, lo, 0, s))
        q = sh + A(s * W * .92 * o['shoulders'], -.05, 0); al = o['arm'] * g_(a, .45); ar = o['armr'] * g_(a, .14); po = o['pose']; po = po if isinstance(po, str) else po[0 if s > 0 else 1]
        d1, d2 = {'down': (A(s * .42, -1, .05), A(s * .12, -1, .22)), 'out': (A(s * 1, -.35, .05), A(s * 1, -.1, .3)), 'up': (A(s * .9, .35, .1), A(s * .35, 1, .15)), 'fwd': (A(s * .3, -.35, .9), A(s * .05, .0, 1)), 'claws': (A(s * .75, -.45, .35), A(s * .1, .45, .9)), 'hips': (A(s * 1, -.7, -.1), A(-s * .75, -.65, .35)), 'fists': (A(s * .7, -.75, .1), A(-s * .05, .1, 1)), 'cheer': (A(s * .8, .3, 0), A(s * .55, 1, .1)), 'wide': (A(s * 1, -.75, .0), A(s * .35, -1, .1))}[po]
        el = q + norm(d1) * al * .5; hd = el + norm(d2) * al * .5; an_, fo = 'arm.' + S, 'fore.' + S; u.m.bone(an_, q, 'chest'); u.m.bone(fo, el, an_); slv, glv = u.slot('sleeves', top), u.slot('gloves', sk); g.cone(q, el, ar * 1.22, ar, an_, slv, .05); g.cone(el, hd, ar, ar * .88, fo, u.slot('forearms', slv), .03); hr = o['hand'] * g_(a, .1); hp_ = hd + norm(d2) * hr * .55; g.ball(hp_, (hr, hr * 1.02, hr * .92), fo, glv, .02); th = hp_ + norm(np.cross(d2, A(s, 0, 0)) * .2 + A(-s * .8, .1, .6)) * hr * .85; g.ball(th, hr * .44, fo, glv, .03); u.shoulders[S] = (q, an_); setattr(u, 'hand' + S, (hp_ + norm(d2) * hr * .35, norm(d2), fo, hr))
        if o.get('cuffs'): g.ring(hd - norm(d2) * .02, d2, ar * 1.02, ar * .4, fo, c(o['cuffs'], 0, 'cloth'), 0)
    if o['robe']:   # a long robe instead of trousers
        w = o['robe']; b = 'body'; yb = .07; g.cyl(A(0, yb, 0), A(0, hy + .12, 0), W * 1.25 * w, W * .82, b, bot, .08, .05); [g.ball(A(math.sin(t) * W * 1.2 * w, yb + .045, math.cos(t) * W * 1.2 * w), .07, b, bot, .05) for t in np.linspace(0, tau, 12)[:-1]]
    u.sh_r = W * .5; u.neck = (sh + A(0, W * .2, o['hunch'] * .1), UP); u.neck_bone = 'chest'; u.neck_r = min(W * .8, o['head'][0] * .7); u.girth = W * (1.25 * (o['robe'] or .9)); u.chest = lerp(hip, sh, .7); u.tail_base, u.tail_dir, u.tail_parent = hip + A(0, .02, -Dp * .9), A(0, .1, -1), 'body'; u.wing_root = lambda s: sh + A(s * W * .4, -.08, -Dp * .8); u.wing_bone = 'chest'
    C = curve([hc + A(0, o['head'][1] * .7, -o['head'][2] * .75), sh + A(0, .0, -Dp), hip + A(0, .05, -Dp)], 6); u.back = [(q, norm(A(0, .5, -1)), 'head' if i < 2 else 'chest' if i < 4 else 'body', .7) for i, q in enumerate(C)]
    u.belly = lambda P: np.maximum(np.sqrt((P[:, 0] / (W * .72)) ** 2 + ((P[:, 1] - lerp(hy, sh[1], .38)) / (H * .72)) ** 2) - 1, -P[:, 2]) * W * .6; u.bodyline = (hip, sh, W); u.waist = (hip + A(0, W * .28, 0), UP); u.gait = 'biped' if not o['robe'] else 'glide'; u.socks_y = ll * .5; u.sh = sh; u.hip = hip; return o

def bird(u, g):
    """birds and owls"""
    o = O(u.rec, r=[.4, .42, .46], leg=.2, legr=.035, neck=.0, head=[.36, .34, .34], lean=.3, owl=0, wing='folded', toe=.13, tilt=0, legCol='#ffb02a', neckr=1.); a = u.a; sk = u.skin; c = u.c
    hs = 1 - .16 * a; o['head'] = [x * hs for x in o['head']]; r = vec(o['r']) * A(g_(a, .1), g_(a, .22), g_(a, .22)); ll = o['leg'] * g_(a, .9) + .05; bc = A(0, ll + r[1] * .9, -.05); Rb = rx(o['lean'])
    ch = bc + A(0, r[1] * .45, r[2] * .3); nl = o['neck'] * g_(a, .7); hc = bc + A(0, r[1] * (.72 if not o['owl'] else .62) + nl + o['head'][1] * .62, r[2] * .34 + nl * .25); u.body_bones(bc, bc + A(0, .12, 0), hc - A(0, o['head'][1] * .5, 0), ch)
    g.ball(bc, r, 'body', sk, .1, Rb); g.ball(ch, (r[0] * .86, r[1] * .62, r[2] * .6), 'chest', sk, .16); hr_ = o['head']; nr = hr_[0] * .68 * o['neckr']; g.limb([ch, lerp(ch, hc, .5) + A(0, 0, .03 * (nl > .1)), hc], [r[0] * .7, nr, nr], ['chest', 'neck'], sk, .14, 6)
    u.set_head(hc, hr_, o['tilt']); g.ball(hc, hr_, 'head', sk, .1 if not o['owl'] else .2); u.muz = dict(c=hc, r=hr_[0], w=14, nose=-4, k=1.); lc = c(o['legCol'], 0, 'bone')
    for s, S in SIDES:
        x = s * r[0] * .45; hp, an = A(x, ll + r[1] * .22, -.02), A(x * 1.05, .035, .02); nm, lo = 'leg.' + S, 'shin.' + S; kn = lerp(hp, an, .5) + A(0, 0, -.05 * (ll > .3)); u.m.bone(nm, hp, 'body'); u.m.bone(lo, kn, nm); g.ball(hp + A(0, .0, 0), (.13 * g_(a, .4), .15 * g_(a, .5), .15), nm, sk, .08); lr = o['legr'] * g_(a, .5); u.m.mesh(tube([hp, kn, an], [lr * 1.15, lr], 7, 7), lc, lo if ll < .3 else [(nm, None or np.ones(1))] if 0 else lo)
        for k, ang in enumerate((-.55, 0, .55, pi)): d = A(math.sin(ang + s * .1), 0, math.cos(ang + s * .1)); L = o['toe'] * g_(a, .6) * (1 if k < 3 else .65); u.m.mesh(tube([an, an + d * L * .6 + A(0, .012, 0), an + d * L - A(0, .012, 0)], [lr * 1.15, lr * 1.0, lr * .75], 6, 5), lc, lo); u.m.mesh(spike(.05 * g_(a, 1.), .02, 5, 2, .3), c('#4a3a34', 0, 'bone'), lo, an + d * L - A(0, .01, 0), frame(d + A(0, -.3, 0)))
        u.legsets.append((nm, lo, 0, s))
        if o['wing'] == 'folded':   # layered feathers lying along the side
            p0 = bc + A(s * r[0] * .82, r[1] * .42, r[2] * .3); nm = u.m.bone('wing.' + S, p0, 'chest'); wc = [c(u.rec.get('wingCol', 'body_c'), t, 'feather') for t in ((.1, -.08, -.24) if u.rec.get('wingCol') else (-.1, -.24, -.38))]; X = np.diag([-1., 1, 1]) if s < 0 else np.eye(3); kk = r[2] / .46
            for row, (n, z0, y0, L, w) in enumerate(((4, -.02, -.12, .62, .1), (4, .06, -.02, .44, .11), (3, .1, .06, .3, .13))):
                for i in range(n): dd = norm(A(s * (.02 + .05 * i), -.55 - .28 * i / n, -1 + .5 * i / n)); q = p0 + A(s * (.012 * (2 - row) * -1 + .03 * row), y0 - .085 * i, z0 + .02 * i - .06 * row) * kk; u.m.mesh(pillow(leaf2(w, L * (1 - .1 * i), 5, .5), .022, .1, bend=lambda x, y: .1 * y * y), wc[2 - row] if row < 2 else wc[0], nm, q, frame(dd, A(s, .1, 0)) , kk)
            V, F = grid_sphere(4); u.m.mesh((V, F), wc[0], nm, p0 + A(s * .02, -.05, -.02) * kk, rx(.9), (.09 * kk, .2 * kk, .17 * kk))
            u.shoulders[S] = (p0 + A(0, .06, 0), nm)
        else: u.shoulders[S] = (ch + A(s * r[0] * .75, .05, 0), 'chest')
    u.sh_r = r[0] * .38; u.neck = (lerp(ch, hc, .35 if not o['owl'] else .3) + A(0, .0, 0), norm(hc - ch)); u.neck_bone = 'neck'; u.neck_r = nr; u.girth = r[0]; u.chest = ch; u.tail_base, u.tail_dir, u.tail_parent = bc + Rb @ A(0, -r[1] * .1, -r[2] * .92), A(0, -.25, -1), 'body'; u.wing_root = lambda s: ch + A(s * r[0] * .55, .05, -r[2] * .35); u.wing_bone = 'chest'
    C = curve([hc + A(0, hr_[1] * .8, -hr_[2] * .6), ch + A(0, .1, -r[2] * .55), bc + A(0, r[1] * .7, -r[2] * .6)], 5); u.back = [(q, norm(A(0, 1, -.6)), 'head' if i < 1 else 'chest', .6) for i, q in enumerate(C)]
    u.belly = lambda P: np.maximum(np.sqrt((P[:, 0] / (r[0] * .74)) ** 2 + ((P[:, 1] - bc[1] - r[1] * .05) / (r[1] * .95)) ** 2) - 1, -(P[:, 2] - bc[2] - .06)) * r[0] * .7; u.bodyline = (bc, ch, r[0]); u.gait = 'hop'; u.socks_y = .1; return o

def serpent(u, g):
    """a coiled snake or sea serpent, head raised"""
    o = O(u.rec, r=.16, coil=.5, rise=.62, head=[.3, .24, .3], snout=[.13, .16, .05, 1.35], hood=0, turns=1.35, tilt=0, heads=1, arms=0); a = u.a; sk = u.skin; c = u.c; r = o['r'] * g_(a, .22); Rc = o['coil'] * g_(a, .16); H = o['rise'] * g_(a, .55); hs = 1 + .02 * a; o['head'] = [x * hs for x in o['head']]
    T = o['turns'] * tau; n = 13; P = []
    for i in range(n): t = i / (n - 1); an = pi * .15 - T * (1 - t); P.append(A(math.sin(an) * Rc * lerp(1.18, .82, t), r * .95 + max(0, t * T - tau * .95) / tau * r * 2.3 * 1.0, math.cos(an) * Rc * lerp(1.18, .82, t) - .1))
    top = P[-1]; base = A(0, top[1] + r * .4, -.12); neckP = [top, A(.1, top[1] + H * .22, -.16), A(0, top[1] + H * .58, -.2), A(0, top[1] + H * .95, -.02)]; hc = A(0, top[1] + H * 1.05 + o['head'][1] * .3, .1)
    u.m.bone('body', (0, .1, -.05), 'move'); u.m.bone('chest', neckP[1], 'body'); u.m.bone('neck', neckP[2], 'chest'); u.m.bone('head', neckP[3], 'neck'); tl = u.m.bone('tail1', P[4], 'body'); u.m.bone('tail2', P[2], 'tail1')
    C = curve(P[::-1], 34)[::-1]
    for i in range(33): t = i / 32; rr = lambda t: r * min(1, (t * 3.4 + .06)) * (1.02 if t > .3 else 1); g.cone(C[i], C[i + 1], rr(t), rr(t + 1 / 32), 'tail2' if t < .14 else 'tail1' if t < .3 else 'body', sk, .025)
    g.limb(neckP, [r * 1.0, r * 1.02, r * .9, r * .82], ['body', 'chest', 'neck'], sk, .05, 10); u.set_head(hc, o['head'], o['tilt'])
    if o['hood']: w = o['hood'] * g_(a, .35); g.ball(lerp(neckP[2], hc, .45) + A(0, -.05, -.05), (.34 * w, .4 * w, .08), 'neck', sk, .08, rx(-.1)); u.hoodc = (lerp(neckP[2], hc, .45), w)
    if o['heads'] == 1: sculpt_head(u, g, hc, o)
    u.neck = (lerp(neckP[2], neckP[3], .6), norm(neckP[3] - neckP[2])); u.neck_bone = 'neck'; u.neck_r = r * .9; u.girth = Rc; u.chest = neckP[2] + A(0, 0, 0); u.tail_base, u.tail_dir, u.tail_parent = C[0], norm(C[0] - C[2]), 'tail2'; u.wing_root = lambda s: neckP[1] + A(s * r * .7, .06, -r * .6); u.wing_bone = 'chest'; u.shoulders = {S: (neckP[1] + A(s * r * 1.0, .1, 0), 'chest') for s, S in SIDES}; u.sh_r = r * .7
    N = curve([hc + A(0, o['head'][1] * .7, -o['head'][2] * .55), neckP[2] + A(0, .1, -r), neckP[1] + A(0, 0, -r)], 7 + round(2 * a)); m_ = len(N); u.back = [(q, norm(A(0, .55, -1)), 'head' if i == 0 else 'neck' if i < m_ * .55 else 'chest', .8) for i, q in enumerate(N)]
    # the belly plates: the inside of the raised neck and the underside of the coils
    cn = curve(neckP, 30)
    def bf(P):
        d = ((P[:, None] - cn[None]) ** 2).sum(2); i = d.argmin(1); q = P - cn[i]; return np.where((P[:, 1] > top[1] - r * .4) & (d.min(1) < (r * 1.6) ** 2), (np.abs(q[:, 0]) - r * .62) + np.clip(-q[:, 2], 0, .3) * 2, .3)
    u.belly = bf; u.bodyline = (neckP[1], neckP[3], r); u.neckP = neckP; u.gait = 'slither'; u.socks_y = 0; return o

def ghost(u, g):
    """floating spirits: a round top that melts into a wispy tail (wisp) or a hanging sheet"""
    o = O(u.rec, head=[.44, .46, .4], body=.62, style='wisp', arms=1, sway=.16, hem=8, tilt=0, armr=.07, arm=.26); a = u.a; sk = u.skin; hd = o['head']; B = o['body'] * g_(a, .55); y0 = .22 + .05 * a; hc = A(0, y0 + B + hd[1] * .8, .05); u.floats = .08
    u.m.bone('body', hc - A(0, hd[1] * .8, 0), 'move'); u.m.bone('chest', hc - A(0, hd[1] * .7, 0), 'body'); u.m.bone('head', hc - A(0, hd[1] * .4, 0), 'chest'); sl = u.slot('robe', sk); w = hd[0] * (.9 if o['style'] == 'wisp' else 1.0)
    if o['style'] == 'wisp':
        S = o['sway'] * g_(a, .5); P = [hc - A(0, hd[1] * .3, 0), hc - A(0, hd[1] * .8, .02), A(S * .3, y0 + B * .5, -.1), A(-S * .6, y0 + B * .18, -.26), A(S, y0 + .02, -.5), A(S * 1.6, y0 + .16, -.68)]; ns = ['body', u.m.bone('tail1', P[2], 'body'), u.m.bone('tail2', P[3], 'tail1'), u.m.bone('tail3', P[4], 'tail2')]; g.limb(P, [w * .95, w * .9, w * .68, w * .42, w * .2, .015], ns, sl, .1, 15)
    else:
        W = w * g_(a, .25); g.cyl(A(0, y0 + .02, 0), hc, W * 1.22, w * .94, 'body', sl, .12, .06); nh = o['hem']
        ns = [u.m.bone('tail%d' % (i + 1), (math.sin(t) * W * .8, y0 + .3, math.cos(t) * W * .8), 'body') for i, t in enumerate((0, tau / 3, tau * 2 / 3))]
        for i in range(nh): t = tau * i / nh + .2; q = A(math.sin(t) * W * 1.05, y0 + .08, math.cos(t) * W * 1.05); g.cone(q + A(0, .16, 0), q * A(1.1, 1, 1.1) - A(0, .1 + .1 * (i % 2), 0), .15 * w / .4, .05, ns[int(i / nh * 3) % 3], sl, .07)
        g._add(f_ball((0, y0 - .06, 0), (W * .95, .24, W * .95)), 'body', u.c('body_c>#1e1a24:0.7'), .06, cut=True)
    u.set_head(hc, hd, o['tilt']); g.ball(hc, hd, 'head', sk, .1)
    for s, S in SIDES:
        q = hc + A(s * w * .82, -hd[1] * .72, .04)
        if o['arms']:
            al = o['arm'] * g_(a, .6); el, hn = q + A(s * al * .6, -.02, .08), q + A(s * al * .9, -al * .28, al * .62); u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); ar = o['armr'] * g_(a, .2); g.cone(q, el, ar * 1.35, ar * 1.1, 'arm.' + S, u.slot('sleeves', sl), .06); g.cone(el, hn, ar * 1.15, ar * (1.5 if o['style'] == 'robe' else .9), 'fore.' + S, u.slot('sleeves', sl), .03); hh_ = u.slot('gloves', sk); g.ball(hn + A(0, -.03, .05), ar * 1.15, 'fore.' + S, hh_, .02); setattr(u, 'hand' + S, (hn + A(0, -.03, .07), norm(A(0, -.3, 1)), 'fore.' + S, ar * 1.2))
            if o['arms'] == 2: [g.cone(hn, hn + A((e * .05 - s * .02), -.13 - .03 * (e == 0), .09) * g_(a, .6), ar * .4, .012, 'fore.' + S, hh_, .02) for e in (-1, 0, 1)]
        u.shoulders[S] = (q + A(-s * .02, .06, 0), 'arm.' + S if o['arms'] else 'chest')
    u.sh_r = w * .32; u.neck = (hc - A(0, hd[1] * .82, 0), UP); u.neck_bone = 'chest'; u.neck_r = w * .8; u.girth = w * 1.1; u.chest = hc - A(0, hd[1] * 1.1, 0); u.tail_base, u.tail_dir, u.tail_parent = A(0, y0 + .3, -w), A(0, 0, -1), 'body'; u.wing_root = lambda s: hc + A(s * w * .5, -hd[1] * .8, -hd[2] * .7); u.wing_bone = 'chest'
    u.back = [(hc + A(0, hd[1] * (.8 - .5 * i), -hd[2] * (.55 + .12 * i)), norm(A(0, .6, -1)), 'head', .7) for i in range(4)]; u.belly = lambda P: (np.sqrt((P[:, 0] / (w * .6)) ** 2 + ((P[:, 1] - hc[1] + hd[1] * 1.0) / (hd[1] * .55)) ** 2) - 1) * w * .5 + np.where(P[:, 2] < 0, 1., 0); u.bodyline = (A(0, y0, 0), hc, w); u.gait = 'float'; u.socks_y = 0; return o

def blob(u, g):
    """slimes, jellies, boulders with a face"""
    o = O(u.rec, r=[.72, .56, .62], drips=5, feet=1, arms=0, top=0, tilt=0, puddle=1, flat=.2, lump=0); a = u.a; sk = u.skin; r = vec(o['r']) * A(g_(a, .1), g_(a, .4), g_(a, .1)); cy = r[1] * (1 - o['flat']); c0 = A(0, cy, 0)
    u.m.bone('body', (0, .05, 0), 'move'); u.m.bone('chest', c0, 'body'); u.m.bone('head', c0 + A(0, r[1] * .2, 0), 'chest'); g.ball(c0, r, 'chest', sk, .1)
    if o['top']: g.limb([c0 + A(0, r[1] * .6, 0), c0 + A(0, r[1] * (1. + .4 * o['top']), -.04), c0 + A(.06, r[1] * (1. + .62 * o['top']), -.16)], [r[0] * .5, r[0] * .2, .02], 'head', sk, .16, 6)
    if o['puddle']:
        n = 11
        for i in range(n): t = tau * i / n; e = 1 + .13 * ((i * 7) % 3 - 1); g.ball(A(math.sin(t) * r[0] * .92 * e, .06, math.cos(t) * r[2] * .92 * e), (r[0] * .34, .1, r[2] * .34), 'body', sk, .1)
    for i in range(o['drips']):
        t = tau * i / max(1, o['drips']) + .6; q = c0 + A(math.sin(t) * r[0] * .8, r[1] * .42, math.cos(t) * r[2] * .8); g.cone(q, q + A(math.sin(t) * .12, -r[1] * (.5 + .25 * (i % 2)), math.cos(t) * .12), .05, .085, 'chest', u.c('body_c', .14, u.mat), .05)
    for i in range(int(o['lump'])): t = i * 2.4 + .7; e = .25 + .5 * ((i * 5) % 4) / 4; q = c0 + A(math.sin(t) * math.cos(e), math.sin(e) , math.cos(t) * math.cos(e) - .25) * r * .85; g.ball(q, r[0] * (.24 + .1 * (i % 3)), 'chest', sk, .05)
    lr = .13 * g_(a, .3)
    for s, S in SIDES:
        if o['feet']: u.m.bone('leg.' + S, (s * r[0] * .5, .18, .1), 'body'); g.ball((s * r[0] * .5, lr * .75, r[2] * .55), (lr * 1.25, lr * .8, lr * 1.5), 'leg.' + S, u.c(o.get('footCol', 'body_c'), -.12 if not o.get('footCol') else 0, u.mat), .03); u.legsets.append(('leg.' + S, None, 0, s)); u.toes.append((A(s * r[0] * .5, lr * .7, r[2] * .6), FWD, 'leg.' + S, lr * 1.2))
        q = c0 + A(s * r[0] * .86, -.02, r[2] * .3); u.shoulders[S] = (q + A(0, .16, -.1), 'chest')
        if o['arms']: u.m.bone('arm.' + S, q, 'chest'); L = .3 * g_(a, .6) * o['arms']; g.limb([q, q + A(s * L * .6, -.03, .06), q + A(s * L * .85, .02 - L * .3, L * .5)], [.12, .1, .11], 'arm.' + S, sk, .05, 5); setattr(u, 'hand' + S, (q + A(s * L * .85, -L * .3, L * .55), FWD, 'arm.' + S, .11)); u.toes.append((q + A(s * L * .85, -L * .3, L * .5), norm(A(0, -.4, 1)), 'arm.' + S, .11))
    f = o.get('face', [.62, .55, .6]); u.set_head(c0 + A(0, r[1] * o.get('faceY', .12), r[2] * (1 - f[2]) * .9), A(r[0] * f[0], r[1] * f[1] + .06, r[2] * f[2]), o['tilt']); u.muz['w'] = 13
    if o.get('snout'): oo = dict(o); oo['head'] = [.01, .01, u.hr[2]]; L, sr = o['snout'][:2]; w_ = o['snout'][3] if len(o['snout']) > 3 else 1.; q = u.head_c + A(0, -o['snout'][2], u.hr[2] * .8 + L * g_(a, .4)); g.ball(q, (sr * w_, sr * .8, sr + L), 'head', u.c(o['muzCol'], 0, u.mat) if o.get('muzCol') else sk, .1); u.muz = dict(c=q, r=sr * max(1, w_ * .9), w=36, nose=o.get('noseP', 24), k=1.)
    u.sh_r = r[0] * .24; u.neck = (c0 + A(0, -r[1] * .42, 0), UP); u.neck_bone = 'chest'; u.neck_r = r[0] * .95; u.girth = r[0]; u.chest = c0; u.tail_base, u.tail_dir, u.tail_parent = c0 + A(0, -r[1] * .35, -r[2] * .92), A(0, .05, -1), 'chest'; u.wing_root = lambda s: c0 + A(s * r[0] * .55, r[1] * .4, -r[2] * .5); u.wing_bone = 'chest'
    u.back = [(c0 + A(0, math.cos(t) * r[1], -math.sin(t) * r[2]), norm(A(0, math.cos(t), -math.sin(t))), 'chest', 1.) for t in np.linspace(.1, 1.35, 5 + round(2 * a))]; u.belly = lambda P: (np.sqrt((P[:, 0] / (r[0] * .66)) ** 2 + ((P[:, 1] - c0[1] + r[1] * .5) / (r[1] * .55)) ** 2) - 1) * r[0] * .5 + np.where(P[:, 2] < 0, 1., 0); u.bodyline = (c0 - A(0, 0, r[2]), c0 + A(0, 0, r[2]), r[1]); u.gait = o.get('gait', 'bounce'); u.socks_y = .1; return o

def spider(u, g):
    """round body slung between many jointed legs"""
    o = O(u.rec, r=.36, abd=.46, legs=8, legr=.05, reach=.78, knee=.62, head=[.36, .32, .33], tilt=0, abdLift=.34); a = u.a; sk = u.skin; r = o['r']; y = .46 * g_(a, .5); hd = [x * (1 - .1 * a) for x in o['head']]; hc = A(0, y + .1, .3); ab = o['abd'] * g_(a, .3); ac = A(0, y + o['abdLift'] * ab + .04, -.4 - ab * .35)
    u.m.bone('body', (0, y, 0), 'move'); u.m.bone('chest', (0, y, .05), 'body'); u.m.bone('head', (0, y, .15), 'chest'); u.m.bone('tail1', (0, y, -.2), 'body'); g.ball((0, y, 0), (r * .8, r * .7, r * .85), 'chest', sk, .1); g.ball(ac, (ab * .92, ab * .9, ab), 'tail1', sk, .07, rx(-.35)); u.set_head(hc, hd, o['tilt']); g.ball(hc, hd, 'head', sk, .07); u.muz['w'] = 15; n = o['legs'] // 2; lc = u.c(o.get('legCol', 'body_c'), -.1, u.mat); tipc = u.c(o.get('legTip', 'accent'), 0, u.mat)
    for i in range(n):
        for s, S in SIDES:
            an = lerp(.95, -.95, i / (n - 1)); d = A(math.cos(an) * s, 0, math.sin(an)); q = A(0, y - .02, 0) + d * r * .62; rc = o['reach'] * g_(a, .35); kn = q + d * rc * .48 + A(0, o['knee'] * .55 * g_(a, .4), 0); ft = q + d * rc; ft[1] = .02; nm, lo = 'leg.%d%s' % (i, S), 'shin.%d%s' % (i, S); u.m.bone(nm, q, 'chest'); u.m.bone(lo, kn, nm); lr = o['legr'] * g_(a, .35); g.cone(q, kn, lr * 1.25, lr, nm, lc, .03); g.limb([kn, lerp(kn, ft, .5) + d * .06, ft], [lr * 1.1, lr * .8, .012], lo, lc, .02, 5, slots=[lc, lc, tipc]); g.ball(kn, lr * 1.35, lo, tipc if o.get('kneeCol') else lc, .02); u.legsets.append((nm, lo, i, s))
    u.neck = (A(0, y + .02, .1), FWD); u.neck_bone = 'chest'; u.neck_r = r * .7; u.girth = r + .3; u.chest = A(0, y, .1); u.tail_base, u.tail_dir, u.tail_parent = ac + A(0, 0, -ab * .9), A(0, 0, -1), 'tail1'; u.wing_root = lambda s: A(s * r * .4, y + r * .5, -.05); u.wing_bone = 'chest'; u.shoulders = {S: (A(s * r * .6, y + r * .4, .05), 'chest') for s, S in SIDES}; u.sh_r = .13
    u.back = [(ac + A(0, math.cos(t) * ab * .9, -math.sin(t) * ab), norm(A(0, math.cos(t), -math.sin(t))), 'tail1', 1.) for t in np.linspace(-.6, 1.2, 5 + round(2 * a))]; u.belly = lambda P: (np.sqrt((P[:, 0] / (ab * .5)) ** 2 + ((P[:, 1] - ac[1] + ab * .1) / (ab * .5)) ** 2) - 1) * ab * .4 + np.where(P[:, 2] > ac[2], 1., 0); u.bodyline = (ac - A(0, 0, ab), ac + A(0, 0, ab), ab); u.abd = (ac, ab); u.gait = 'crawl'; u.socks_y = .1; return o

def bug(u, g):
    """moths, beetles and other fliers: they hover"""
    o = O(u.rec, head=[.34, .31, .31], th=.26, abd=[.24, .4], legs=6, legr=.026, up=.55, tilt=0, hover=.3, shell=0); a = u.a; sk = u.skin; y0 = o['hover']; th = o['th'] * g_(a, .12); aw, al = o['abd'][0] * g_(a, .1), o['abd'][1] * g_(a, .45); hd = [x * (1 - .1 * a) for x in o['head']]; up = o['up']; d = norm(A(0, up, 1 - up)); tc = A(0, y0 + al * 1.5 * d[1] + .22, 0); hc = tc + d * (th * .8 + hd[1] * .62) + A(0, .02, .06); ac = tc - d * (th * .6 + al * .75); u.floats = .1
    u.m.bone('body', tc, 'move'); u.m.bone('chest', tc, 'body'); u.m.bone('head', hc - d * hd[1] * .6, 'chest'); u.m.bone('tail1', tc - d * th * .7, 'body'); g.ball(tc, (th, th * 1.02, th * .95), 'chest', sk, .08); Ra = frame(-d); ac_ = u.slot('abdomen', sk); g.ball(ac, (aw, al, aw), 'tail1', ac_, .06, Ra); u.set_head(hc, hd, o['tilt']); g.ball(hc, hd, 'head', sk, .05); u.muz['w'] = 15; lc = u.c(o.get('legCol', INK))
    for i in range(o['legs'] // 2):
        for s, S in SIDES: q = tc + A(s * th * .7, -.05 - .06 * i, .08 - .08 * i); u.m.bone('leg.%d%s' % (i, S), q, 'chest'); u.m.mesh(tube([q, q + A(s * .16, -.06, .06), q + A(s * .2, -.26, .12 - .04 * i), q + A(s * .27, -.34, .16 - .04 * i)], [o['legr'] * 1.2, o['legr'], o['legr'] * .5], 6, 8), lc, 'leg.%d%s' % (i, S)); u.legsets.append(('leg.%d%s' % (i, S), None, i, s))
    u.neck = (lerp(tc, hc, .45), d); u.neck_bone = 'chest'; u.neck_r = th * .8; u.girth = th * 1.5; u.chest = tc; u.tail_base, u.tail_dir, u.tail_parent = ac - d * al, -d, 'tail1'; u.wing_root = lambda s: tc + A(s * th * .45, .06, -th * .75); u.wing_bone = 'chest'; u.shoulders = {S: (tc + A(s * th * .8, .1, 0), 'chest') for s, S in SIDES}; u.sh_r = th * .5
    u.back = [(tc - d * th * (i * .8 - .3) + A(0, 0, -th * .9), norm(A(0, .5, -1)), 'chest' if i < 2 else 'tail1', .7) for i in range(4)]; u.belly = lambda P: (np.abs(P[:, 0]) - aw * .6) + np.where((P - tc) @ d > -th * .4, 1., 0) + np.clip(-(P[:, 2] - ac[2]) * 3, 0, 1); u.bodyline = (ac - d * al, tc, aw); u.abdc = (ac, al, aw, d); u.gait = 'flap'; u.socks_y = 0; return o

def octo(u, g):
    """a big soft head on curling tentacles"""
    o = O(u.rec, head=[.5, .52, .47], arms=8, armr=.105, reach=.62, tilt=0, curl=1.); a = u.a; sk = u.skin; hd = vec(o['head']) * A(g_(a, .05), g_(a, .22), g_(a, .05)); y = .34 * g_(a, .5); hc = A(0, y + hd[1] * .82, 0); u.m.bone('body', (0, y, 0), 'move'); u.m.bone('chest', (0, y, 0), 'body'); u.m.bone('head', (0, y + .08, 0), 'chest'); g.ball(hc, hd, 'head', sk, .1); g.ball(hc + A(0, hd[1] * .35, -hd[2] * .35), hd * A(.92, .82, .9), 'head', sk, .16); g.ball((0, y, 0), (hd[0] * .82, .2, hd[2] * .8), 'chest', sk, .14); n = o['arms']; u.cups = []
    for i in range(n):
        t = tau * (i + .5) / n; d = A(math.sin(t), 0, math.cos(t)); sd = np.cross(UP, d) * (1 if i % 2 else -1); rc = o['reach'] * g_(a, .4); q = A(0, y - .02, 0) + d * hd[0] * .45; r = o['armr'] * g_(a, .15); P = [q, q + d * rc * .42 + A(0, -y * .55, 0), q * A(1, 0, 1) + d * rc * .8 + A(0, r * .75, 0) + sd * .06, q * A(1, 0, 1) + d * rc * 1.1 + A(0, r * .9, 0) + sd * .2, q * A(1, 0, 1) + d * rc * 1.05 + A(0, r * 1.2 + .12, 0) + sd * .32, q * A(1, 0, 1) + d * rc * .9 + A(0, r + .14, 0) + sd * .28]; b = [u.m.bone('tent%d.%d' % (i, j), P[j], 'body' if j == 0 else 'tent%d.%d' % (i, j - 1)) for j in range(3)]; C = g.limb(P, [r * 1.3, r * 1.1, r * .85, r * .6, r * .42, .012], b, sk, .05, 11)
        for j in range(2, 9, 2): u.cups.append((C[j] - A(0, 0, 0), norm(A(0, -.3, 0) + d * .6 + UP * (.2 if j > 6 else -.2)), b[min(2, j // 4)], r * .3))
    u.set_head(hc - A(0, hd[1] * .12, 0), hd * .96, o['tilt']); u.neck = (A(0, y + .06, 0), UP); u.neck_bone = 'chest'; u.neck_r = hd[0] * .8; u.girth = hd[0] * 1.3; u.chest = A(0, y, 0); u.tail_base, u.tail_dir, u.tail_parent = A(0, y, -hd[2] * .8), A(0, 0, -1), 'body'; u.wing_root = lambda s: hc + A(s * hd[0] * .6, 0, -hd[2] * .6); u.wing_bone = 'head'; u.shoulders = {S: (A(s * hd[0] * .75, y + .1, 0), 'chest') for s, S in SIDES}; u.sh_r = .15
    u.back = [(hc + A(0, math.cos(t) * hd[1] * 1.15, -math.sin(t) * hd[2] * 1.3), norm(A(0, math.cos(t), -math.sin(t))), 'head', .9) for t in np.linspace(0, 1.5, 5)]; u.belly = lambda P: (P[:, 1] - .16 * g_(a, .5)); u.bodyline = (hc - A(0, 0, hd[2]), hc + A(0, 0, hd[2]), hd[1]); u.gait = 'tent'; u.socks_y = 0; return o

def fish(u, g):
    """sea creatures that swim through the air: body, side fins, tail fluke"""
    o = O(u.rec, r=[.4, .4, .46], tail=.6, head=[.4, .38, .38], tilt=0, hover=.34, snout=None, finr=1., curl=1.); a = u.a; sk = u.skin; r = vec(o['r']) * g_(a, .12); y0 = o['hover'] + .1 * a; tl = o['tail'] * g_(a, .6); bc = A(0, y0 + r[1] + .1, .1); u.floats = .1; hd = [x * (1 - .1 * a) for x in o['head']]; hc = bc + A(0, r[1] * .5, r[2] * .42)
    u.m.bone('body', bc, 'move'); u.m.bone('chest', bc, 'body'); u.m.bone('head', lerp(bc, hc, .5), 'chest'); g.ball(bc, r, 'chest', sk, .1); P = [bc + A(0, -.02, -.05), bc + A(0, -r[1] * .35, -r[2] * .8), bc + A(0, -r[1] * .6 - .02, -r[2] * .8 - tl * .5), bc + A(0, -r[1] * .35 + .1 * o['curl'], -r[2] * .8 - tl * .95), bc + A(0, .08 + .2 * o['curl'], -r[2] * .8 - tl * 1.2)]; ns = ['body', u.m.bone('tail1', P[1], 'body'), u.m.bone('tail2', P[2], 'tail1'), u.m.bone('tail3', P[3], 'tail2')]; g.limb(P, [r[0] * .9, r[0] * .8, r[0] * .5, r[0] * .28, r[0] * .13], ns, sk, .12, 13); u.set_head(hc, hd, o['tilt']); o['head'] = hd; sculpt_head(u, g, hc, o); fc = u.c('accent', 0, 'skin'); fk = u.c('accent', -.22, 'skin')
    dd = norm(P[-1] - P[-2])
    for s, S in SIDES:
        q = bc + A(s * r[0] * .82, -r[1] * .25, .12); nm = u.m.bone('arm.' + S, q, 'chest'); k = .5 * o['finr'] * g_(a, .4); X = np.diag([s, 1., 1.]); pts = [(0, .06), (.35, .16), (.8, .1), (1.0, -.12), (.72, -.2), (.4, -.24), (0, -.12)]; u.m.mesh(pillow(pts, .05, .1), lambda V: np.where(V[:, 0] > .55, fk, fc), nm, q, ry(-s * -.45) @ rz(-s * .35) @ X @ rx(.5), k); u.shoulders[S] = (q + A(0, .16, -.05), 'chest')
        u.m.mesh(pillow([(0, -.04), (.12, .06), (.38, .3), (.52, .62), (.28, .5), (.04, .3)], .04, .09), lambda V: np.where(V[:, 1] > .38, fk, fc), 'tail3', P[-1] - dd * .07, frame(dd, UP) @ X, .8 * o['finr'] * g_(a, .4))
    u.m.mesh(pillow([(-.2, -.04), (-.12, .2), (.1, .42), (.2, .36), (.16, .1), (.2, -.04)], .045, .09), fc, 'chest', bc + A(0, r[1] * .9, -r[2] * .35), ry(pi / 2), g_(a, .5) * o['finr'])
    u.sh_r = .16; u.neck = (lerp(bc, hc, .4), norm(hc - bc)); u.neck_bone = 'chest'; u.neck_r = r[0] * .85; u.girth = r[0]; u.chest = bc; u.tail_base, u.tail_dir, u.tail_parent = P[-1], dd, 'tail3'; u.wing_root = lambda s: bc + A(s * r[0] * .5, r[1] * .6, -.1); u.wing_bone = 'chest'; C = curve(P[1:], 6); u.back = [(q + A(0, lerp(r[0] * .75, .05, i / 5), 0), norm(A(0, 1, -.3)), ns[min(3, 1 + i // 2)], 1 - .1 * i) for i, q in enumerate(C)]
    u.belly = lambda P: np.maximum(P[:, 1] - (bc[1] - r[1] * .15 + np.clip(P[:, 2] - bc[2], 0, 1) * .3 - np.clip(bc[2] - r[2] * .3 - P[:, 2], 0, 2) * .35), np.abs(P[:, 0]) - r[0] * .8); u.bodyline = (P[2], bc, r[0]); u.gait = 'swim'; u.socks_y = 0; return o

def mer(u, g):
    """half person, half fish, sitting on a curled tail"""
    o = O(u.rec, head=[.44, .41, .39], w=.24, h=.34, tail=.8, arm=.3, armr=.065, hand=.08, pose='out', tilt=0); a = u.a; sk = u.skin; hs = 1 - .16 * a; o['head'] = [x * hs for x in o['head']]; W = o['w'] * g_(a, .15); H = o['h'] * g_(a, .5); tl = o['tail'] * g_(a, .3); hip = A(0, .38 * g_(a, .5), -.02); sh = hip + A(0, H, .05); hc = sh + A(0, o['head'][1] * .84 + .02, .03); fs = u.c(u.rec.get('tailCol', 'accent'), 0, 'scales'); u.body_bones(hip, lerp(hip, sh, .5), hc - A(0, o['head'][1] * .7, 0)); g.ball(lerp(hip, sh, .5), (W * .9, H * .55, W * .72), 'chest', sk, .08); g.ball(sh - A(0, .05, 0), (W, W * .55, W * .7), 'chest', sk, .08); g.ball(hip, (W * 1.12, W * 1.0, W * .95), 'body', fs, .06); P = [hip, hip + A(0, -.24, .1), A(.1, W * .62, .3), A(.42, W * .5, .3), A(.62 * tl / .8, W * .42, -.02), A(.6 * tl / .8, W * .8, -.32), A(.5, W * 2.0, -.44)]; ns = ['body', u.m.bone('tail1', P[2], 'body'), u.m.bone('tail2', P[4], 'tail1'), u.m.bone('tail3', P[5], 'tail2')]; g.limb(P, [W * 1.1, W * 1.02, W * .85, W * .66, W * .48, W * .3, W * .2], ns, fs, .06, 17); dd = norm(P[-1] - P[-2]); fc = u.c('accent', .25, 'skin'); fk = u.c('accent', -.1)
    for s in (1, -1): u.m.mesh(pillow([(0, -.04), (.1, .06), (.34, .22), (.5, .5), (.3, .44), (.04, .28)], .035, .08), lambda V: np.where(V[:, 1] > .3, fk, fc), 'tail3', P[-1] - dd * .05, frame(dd, A(-.6, 0, .8)) @ np.diag([s, 1., 1.]), g_(a, .45))
    u.set_head(hc, o['head'], o['tilt']); sculpt_head(u, g, hc, o)
    for s, S in SIDES:
        q = sh + A(s * W * .9, -.05, 0); al = o['arm'] * g_(a, .5); d1, d2 = (A(s, -.45, .1), A(s * .7, .3, .5)) if o['pose'] == 'out' else (A(s * .5, -1, .1), A(-s * .1, -.6, .8)); el = q + norm(d1) * al * .5; hd = el + norm(d2) * al * .55; u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); ar = o['armr'] * g_(a, .2); g.cone(q, el, ar * 1.2, ar, 'arm.' + S, sk, .05); g.cone(el, hd, ar, ar * .9, 'fore.' + S, sk, .03); g.ball(hd, o['hand'], 'fore.' + S, sk, .02); u.shoulders[S] = (q, 'arm.' + S); setattr(u, 'hand' + S, (hd, norm(d2), 'fore.' + S, o['hand']))
    u.sh_r = W * .5; u.neck = (sh + A(0, .03, 0), UP); u.neck_bone = 'chest'; u.neck_r = W * .7; u.girth = W * 1.6; u.chest = lerp(hip, sh, .7); u.tail_base, u.tail_dir, u.tail_parent = P[-1], dd, 'tail3'; u.wing_root = lambda s: sh + A(s * W * .4, -.05, -W * .6); u.wing_bone = 'chest'; u.back = [(lerp(sh, hip, i / 4) + A(0, 0, -W * .72), norm(A(0, .4, -1)), 'chest', .7) for i in range(5)]; u.belly = lambda P: np.maximum(np.sqrt((P[:, 0] / (W * .65)) ** 2 + ((P[:, 1] - lerp(hip[1], sh[1], .5)) / (H * .6)) ** 2) - 1, -P[:, 2]) * W * .6; u.bodyline = (hip, sh, W); u.waist = (hip + A(0, W * .5, 0), UP); u.sh, u.hip = sh, hip; u.gait = 'slither'; u.socks_y = 0; return o

def tree(u, g):
    """trunks, roots, candles, mushrooms: an upright post with a face. shape: trunk | root | candle | pumpkin | cactus"""
    o = O(u.rec, w=.36, h=.95, shape='trunk', roots=5, arms=1, face=.52, tilt=0, armr=.07, arm=.36, feet=0); a = u.a; sk = u.skin; W = o['w'] * g_(a, .14); H = o['h'] * g_(a, .38); y0 = .06 if not o['feet'] else .16; sh = o['shape']; c = u.c
    u.m.bone('body', (0, .08, 0), 'move'); u.m.bone('chest', (0, y0 + H * .35, 0), 'body'); u.m.bone('head', (0, y0 + H * .6, 0), 'chest'); top = y0 + H
    if sh == 'trunk': g.limb([A(0, y0, 0), A(0, y0 + H * .3, 0), A(.02, y0 + H * .65, 0), A(0, top - W * .5, 0)], [W * 1.2, W * .98, W * .95, W * 1.05], ['body', 'chest', 'head'], sk, .08, 8); hr = A(W * .98, H * .4, W * .98)
    elif sh == 'root': g.ball(A(0, y0 + H * .52, 0), (W * 1.12, H * .5, W * 1.05), 'chest', sk, .1); g.ball(A(0, y0 + H * .3, 0), (W * 1.25, H * .32, W * 1.15), 'body', sk, .12); hr = A(W * 1.12, H * .42, W * 1.05)
    elif sh == 'candle': g.cyl(A(0, y0, 0), A(0, top, 0), W * 1.04, W * .95, 'chest', sk, .02, .07); [g.cone(A(math.sin(t) * W * .93, top - .06, math.cos(t) * W * .93), A(math.sin(t) * W * 1.02, top - .16 - .2 * ((i * 3) % 4) / 3 * H, math.cos(t) * W * 1.02), .07, .085, 'head', sk, .05) for i, t in enumerate(np.linspace(0, tau, 8)[:-1] + .45)]; g.ring((0, top - .03, 0), UP, W * .8, .07, 'head', sk, .05); hr = A(W * .98, H * .45, W * .98)
    elif sh == 'pumpkin':
        ce = A(0, y0 + H * .5, 0); [g.ball(ce + A(math.sin(t), 0, math.cos(t)) * W * .52, (W * .72, H * .5, W * .72), 'chest', sk, .025) for t in np.linspace(0, tau, 10)[:-1]]; hr = A(W * 1.2, H * .48, W * 1.2)
    elif sh == 'bulb': g.ball(A(0, y0 + H * .36, 0), (W * 1.2, H * .38, W * 1.15), 'body', sk, .1); g.limb([A(0, y0 + H * .4, 0), A(0, y0 + H * .8, 0), A(.03, top, 0)], [W * .95, W * .5, W * .2], ['chest', 'head'], sk, .14, 6); hr = A(W * 1.15, H * .36, W * 1.1)
    fy = y0 + H * o['face']; u.set_head(A(0, fy, 0), A(hr[0], min(hr[1], hr[0] * 1.15), hr[2]), o['tilt']); u.muz['w'] = 14
    for i in range(o['roots']): t = tau * i / o['roots'] + .35; d = A(math.sin(t), 0, math.cos(t)); L = .3 * g_(a, .7); g.limb([A(0, y0 + .12, 0) + d * W * .7, A(0, .09, 0) + d * (W * 1.05 + L * .4), A(0, .025, 0) + d * (W * 1.05 + L) + np.cross(UP, d) * .08], [.12, .085, .02], 'body', sk, .06, 5)
    if o['feet']:
        for s, S in SIDES: u.m.bone('leg.' + S, (s * W * .5, .2, 0), 'body'); g.cone((s * W * .5, .22, 0), (s * W * .55, .08, 0), .08, .075, 'leg.' + S, c(o.get('legCol', 'body_c'), 0 if o.get('legCol') else -.15, u.mat), .04); g.ball((s * W * .56, .06, .06), (.1, .062, .14), 'leg.' + S, c(o.get('footCol', 'body_c'), 0 if o.get('footCol') else -.2, u.mat), .02); u.legsets.append(('leg.' + S, None, 0, s)); u.toes.append((A(s * W * .56, .06, .08), FWD, 'leg.' + S, .1))
    for s, S in SIDES:
        q = A(s * W * .92, y0 + H * .42, .04)
        if o['arms']:
            al = o['arm'] * g_(a, .7); el, hd = q + A(s * al * .55, .04, .04), q + A(s * al * .85, al * .42, .12); u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); ar = o['armr'] * g_(a, .2); ac = c(o.get('armCol', 'body_c'), 0 if o.get('armCol') else -.06, u.mat); g.cone(q, el, ar * 1.2, ar * .85, 'arm.' + S, ac, .05); g.cone(el, hd, ar * .85, ar * .65, 'fore.' + S, ac, .02); setattr(u, 'hand' + S, (hd, norm(hd - el), 'fore.' + S, ar))
            if sh in ('trunk', 'root'): [g.cone(hd, hd + norm(hd - el + A(e * .35, .15, .2 * abs(e))) * al * .36, ar * .55, .012, 'fore.' + S, ac, .02) for e in (-1, 0, 1)]
            else: g.ball(hd, ar * 1.25, 'fore.' + S, c(o.get('handCol', o.get('armCol', 'body_c')), 0, u.mat), .02)
        u.shoulders[S] = (q + A(0, .12, 0), 'chest')
    u.sh_r = W * .42; u.neck = (A(0, y0 + H * .3, 0), UP); u.neck_bone = 'chest'; u.neck_r = W; u.girth = W * 1.1; u.chest = A(0, y0 + H * .3, 0); u.tail_base, u.tail_dir, u.tail_parent = A(0, y0 + .2, -W), A(0, 0, -1), 'body'; u.wing_root = lambda s: A(s * W * .6, y0 + H * .5, -W * .7); u.wing_bone = 'chest'; u.topy = top; u.back = [(A(0, y0 + H * (.9 - .17 * i), -W * .95), norm(A(0, .5, -1)), 'chest', .8) for i in range(4 + round(a))]
    u.belly = lambda P: (np.sqrt((P[:, 0] / (W * .66)) ** 2 + ((P[:, 1] - y0 - H * .2) / (H * .2)) ** 2) - 1) * W * .5 + np.where(P[:, 2] < 0, 1., 0); u.bodyline = (A(0, y0, 0), A(0, top, 0), W); u.gait = 'waddle' if o['feet'] else 'shuffle'; u.socks_y = .15; return o

def block(u, g):
    """living objects: a box (or drum) with a face. o: size [w, h, d] half sizes, shape: box | drum | cone | coin, legs, arms, wheels, hover"""
    o = O(u.rec, size=[.5, .5, .42], rnd=.1, shape='box', legs=1, arms=1, wheels=0, hover=0, armr=.065, arm=.3, legr=.08, leg=.16, face=.08, tilt=0, taper=0, shoeCol=None, armCol=None, handCol=None); a = u.a; sk = u.skin; c = u.c; S_ = vec(o['size']) * A(g_(a, .12), g_(a, .22), g_(a, .12)); ll = (o['leg'] * g_(a, .9) if o['legs'] else 0) + (.12 if o['wheels'] else 0) + o['hover']; bc = A(0, ll + S_[1], 0); u.floats = .08 if o['hover'] else 0; R0 = np.eye(3)
    u.m.bone('body', (0, ll + .03, 0), 'move'); u.m.bone('chest', bc, 'body'); u.m.bone('head', bc, 'chest'); sh = o['shape']
    if sh == 'box': g.box(bc, S_, o['rnd'], 'chest', sk, .02, None, o['taper'])
    elif sh == 'drum': g.cyl(bc - A(0, S_[1], 0), bc + A(0, S_[1], 0), S_[0] * (1 + o['taper']), S_[0] * (1 - o['taper']), 'chest', sk, .02, o['rnd'])
    elif sh == 'coin': g.cyl(bc - A(0, 0, S_[2]), bc + A(0, 0, S_[2]), S_[0], S_[0], 'chest', sk, .02, o['rnd'])
    elif sh == 'ball': g.ball(bc, S_, 'chest', sk, .02)
    elif sh == 'rocket': g.limb([bc - A(0, S_[1], 0), bc - A(0, S_[1] * .3, 0), bc + A(0, S_[1] * .3, 0), bc + A(0, S_[1] * .95, 0)], [S_[0] * .72, S_[0], S_[0] * .94, S_[0] * .1], 'chest', sk, .05, 11)
    u.set_head(bc + A(0, S_[1] * o['face'], 0), (S_[0], min(S_[1], S_[0] * 1.1), S_[2]), o['tilt']); u.muz['w'] = 13; u.box = (bc, S_)
    for s, S in SIDES:
        ac, hcn = c(o['armCol'] or INK, 0, 'skin'), c(o['handCol'] or '#ffffff', 0, 'skin')
        if o['legs']: x = s * S_[0] * .5; nm = u.m.bone('leg.' + S, (x, ll + .05, 0), 'body'); lr = o['legr'] * g_(a, .2); fc = c(o['shoeCol'] or 'accent', 0, 'gloss' if o.get('shoeGloss') else 'skin'); g.cone((x, ll + .06, 0), (x, .1, 0), lr, lr * .9, nm, c(o.get('legCol') or 'body_c', 0 if o.get('legCol') else -.2, u.mat), .02); g.ball((x + s * .01, lr * .95, lr * .7), (lr * 1.45, lr * .98, lr * 1.95), nm, fc, .02); u.legsets.append((nm, None, 0, s)); u.toes.append((A(x, lr * .9, lr * .8), FWD, nm, lr * 1.4))
        if o['arms']: q = bc + A(s * S_[0] * (.98 if sh != 'rocket' else .9), -S_[1] * .12, S_[2] * .1); al = o['arm'] * g_(a, .5); up = o['arms'] == 2; el, hd = q + A(s * al * .6, .05 if up else -al * .3, .04), q + A(s * al * (.75 if up else .7), al * .62 if up else -al * .72, .12); u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); ar = o['armr'] * g_(a, .2); g.cone(q - A(s * .04, 0, 0), el, ar, ar * .85, 'arm.' + S, ac, .0); g.cone(el, hd, ar * .85, ar * .85, 'fore.' + S, ac, .02); hr = ar * 1.75; g.ball(hd, hr, 'fore.' + S, hcn, .0); g.ball(hd + A(-s * hr * .5, hr * .5, hr * .6), hr * .5, 'fore.' + S, hcn, .02); setattr(u, 'hand' + S, (hd + A(0, 0, hr * .4), norm(hd - el), 'fore.' + S, hr))
        if o['wheels']:
            for i, z in enumerate((S_[2] * .72, -S_[2] * .72)): wr = .17 * g_(a, .25); q = A(s * (S_[0] + .02), wr, z); nm = u.m.bone('wheel.%d%s' % (i, S), q, 'move'); u.m.mesh(lathe([(0, -.075), (wr * .8, -.08), (wr, -.05), (wr, .05), (wr * .8, .08), (0, .075)], 18), lambda V: np.where(np.hypot(V[:, 0], V[:, 2]) < wr * .7, c('#e8ecf2', 0, 'metal'), c('#23202a')), nm, q, rz(pi / 2)); [u.m.mesh(grid_sphere(1), c('accent', 0, 'metal'), nm, q + A(s * .085, math.cos(t) * wr * .45, math.sin(t) * wr * .45), None, .024) for t in np.linspace(0, tau, 6)[:-1]]
        u.shoulders[S] = (bc + A(s * S_[0] * .95, S_[1] * .75, 0), 'chest')
    u.sh_r = S_[0] * .3; u.neck = (bc - A(0, S_[1] * .62, 0), UP); u.neck_bone = 'chest'; u.neck_r = max(S_[0], S_[2]); u.girth = max(S_[0], S_[2]) * 1.15; u.chest = bc - A(0, S_[1] * .5, 0); u.tail_base, u.tail_dir, u.tail_parent = bc + A(0, -S_[1] * .5, -S_[2]), A(0, 0, -1), 'chest'; u.wing_root = lambda s: bc + A(s * S_[0] * .55, S_[1] * .3, -S_[2] * .95); u.wing_bone = 'chest'; u.topy = bc[1] + S_[1]; u.back = [(bc + A(0, S_[1], S_[2] * (.6 - .35 * i)), UP, 'chest', .8) for i in range(5)]
    u.belly = lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - S_[0] * .62, np.abs(P[:, 1] - bc[1] + S_[1] * .5) - S_[1] * .3), S_[2] * .5 - P[:, 2]); u.bodyline = (bc - A(0, 0, S_[2]), bc + A(0, 0, S_[2]), S_[1]); u.gait = 'drive' if o['wheels'] else 'float' if o['hover'] else 'waddle'; u.socks_y = .1; return o

def frog(u, g):
    """a squatting jumper: frogs, toads, bouncy critters"""
    o = O(u.rec, r=[.5, .4, .46], head=[.5, .34, .42], eyeb=.15, hop=1., tilt=0, legr=.12, foot=.2); a = u.a; sk = u.skin; r = vec(o['r']) * A(g_(a, .1), g_(a, .3), g_(a, .15)); bc = A(0, r[1] * .85 + .1 * g_(a, 1.2), -.08); hd = vec(o['head']) * (1 + .04 * a); hc = bc + A(0, r[1] * .55 + hd[1] * .35, .16); u.body_bones(bc - A(0, .1, 0), bc, hc - A(0, .1, .1)); g.ball(bc, r, 'chest', sk, .1, rx(-.35)); u.set_head(hc, hd, o['tilt']); g.ball(hc, hd, 'head', sk, .14); u.muz['w'] = 26
    if o['eyeb']:
        for s, S in SIDES: q = hc + A(s * hd[0] * .56, hd[1] * .82, hd[2] * .28); g.ball(q, o['eyeb'], 'head', sk, .04); setattr(u, 'eyeb' + S, (q, o['eyeb']))
    lr = o['legr'] * g_(a, .15)
    for s, S in SIDES:
        hp, kn, an = bc + A(s * r[0] * .72, -r[1] * .2, -.12), bc + A(s * (r[0] * 1.1 + .05), .02 + .06 * a, .1), A(s * (r[0] * .98), .07, -.12); nm, lo = 'leg.' + S, 'shin.' + S; u.m.bone(nm, hp, 'body'); u.m.bone(lo, kn, nm); g.cone(hp, kn, lr * 1.6, lr * 1.2, nm, sk, .08); g.cone(kn, an, lr * 1.15, lr * .7, lo, sk, .05); ft = A(s * (r[0] * 1.0), .05, .1)
        for e in (-.45, 0, .45): d = A(math.sin(e + s * .3), 0, math.cos(e + s * .3)); g.cone(an, ft + d * o['foot'], lr * .5, lr * .32, lo, sk, .03); g.ball(ft + d * o['foot'], lr * .48, lo, sk, .02)
        q = bc + A(s * r[0] * .62, -.02, r[2] * .6); el = A(s * r[0] * .72, bc[1] * .5, r[2] * .75); hd_ = A(s * r[0] * .6, .06, r[2] * .85); u.m.bone('arm.' + S, q, 'chest'); u.m.bone('fore.' + S, el, 'arm.' + S); g.cone(q, el, lr * .85, lr * .62, 'arm.' + S, sk, .06); g.cone(el, hd_, lr * .62, lr * .55, 'fore.' + S, sk, .03); [g.ball(hd_ + A(e * .08, -.015, .07), lr * .42, 'fore.' + S, sk, .03) for e in (-1, 0, 1)]; u.legsets.append((nm, lo, 0, s)); u.shoulders[S] = (q + A(0, .12, 0), 'chest'); u.toes.append((ft + A(0, 0, .1), FWD, lo, .13))
    u.sh_r = r[0] * .32; u.neck = (bc + A(0, r[1] * .42, .08), norm(A(0, 1, .4))); u.neck_bone = 'chest'; u.neck_r = r[0] * .8; u.girth = r[0]; u.chest = bc; u.tail_base, u.tail_dir, u.tail_parent = bc + A(0, -r[1] * .1, -r[2] * .9), A(0, .1, -1), 'body'; u.wing_root = lambda s: bc + A(s * r[0] * .5, r[1] * .6, -r[2] * .45); u.wing_bone = 'chest'; u.back = [(bc + A(0, math.cos(t) * r[1] * .98, -math.sin(t) * r[2]), norm(A(0, math.cos(t), -math.sin(t))), 'chest', 1.) for t in np.linspace(.1, 1.35, 5 + round(2 * a))]
    u.belly = lambda P: np.maximum((np.sqrt((P[:, 0] / (r[0] * .72)) ** 2 + ((P[:, 1] - bc[1] * .75) / (r[1] * .95)) ** 2) - 1) * r[0] * .6, -P[:, 2]); u.bodyline = (bc - A(0, 0, r[2]), bc + A(0, 0, r[2]), r[1]); u.gait = 'frog'; u.socks_y = .1; return o

PLANS = dict(quad=quad, drake=drake, biped=biped, bird=bird, serpent=serpent, ghost=ghost, blob=blob, spider=spider, bug=bug, octo=octo, fish=fish, mer=mer, tree=tree, block=block, frog=frog)
