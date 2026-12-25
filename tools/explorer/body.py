"""
EPIC — the explorer's body: head, ears, nose, neck, arms, hands and legs, and how it moves (docs/OUTFITS.md).
The top half of the head is a plain egg (HC, HS in kit.py): every hat, mask and pair of glasses sits on it.
"""
from kit import *
from sculpt import Clay, f_ball
D = math.radians

def body(P):
    sk = P.slots('skin', 0, 'human'); dk = P.slots('skin', -.14, 'human'); out = []
    def finish(g, bones=None, ao=True, tris=None, pts=None):
        lo, hi = g.bounds(); V, F = polygonise(g.field, lo, hi, g.res)
        if len(F) > g.tris: V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - g.tris / len(F), agg=3); V = V.astype(float)
        for _ in range(2): V = V - grad(g.field, V) * np.clip(g.field(V), -.02, .02)[:, None]
        F = orient(V, F, g.field); N = grad(g.field, V); return V, F, N
    # ---- head
    g = soft_head()
    for q in g.shapes: q.slot = sk
    for s in (1, -1):
        R = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]]) @ rot(0, s * -.42, s * -.1); g.ball((s * .655, 1.985, -.03), (.045, .135, .098), 'head', sk, k=.03, R=R)
        g._add(f_ball((s * .72, 1.995, .0), (.05, .083, .056), R), 'head', sk, .025, cut=True); g.ball((s * .672, 1.975, -.03), (.022, .055, .03), 'head', sk, k=.02, R=R)
    V, F, N = finish(g); q = np.minimum(np.linalg.norm((V - [.7, 1.99, 0]) / [.09, .085, .062], axis=1), np.linalg.norm((V - [-.7, 1.99, 0]) / [.09, .085, .062], axis=1)); e = (q - 1) * .06; A, B, E = ranked(np.where(e < 0, dk, sk), np.where(e < 0, sk, dk), np.abs(e)); J, W = rigid('head', len(V))
    O = shade_of(V, N, lambda Q: np.minimum(g.field(Q), body_field(Q)), .8); out.append(part(V, F, N, A, B, E, J, W, .15 + .85 * O))
    # ---- neck
    g = Clay(None, 'neck', .036, 260); g.cyl((0, 1.3, -.01), (0, 1.66, 0), .17, .155, 'spine', sk); V, F, N = finish(g); J, W = rigid('spine', len(V)); out.append(part(V, F, N, np.full(len(V), sk), J=J, W=W, O=np.full(len(V), .35)))
    for s in (1, -1):
        # ---- arm and hand (a mitten with real fingers)
        b = 'arm.L' if s > 0 else 'arm.R'; g = Clay(None, 'arm', .021, 1500); g.limb([(s * .4, 1.42, 0), (s * .53, 1.2, .02), (s * .598, .985, .04)], (.05, .085, .078, .07), b, sk, k=.03)
        g.ball((s * .612, .905, .05), (.07, .085, .088), b, sk, k=.035)
        for i, (z, L, dx) in enumerate(((.112, .098, 0), (.07, .118, .006), (.026, .112, .006), (-.014, .088, 0))):
            a = np.array([s * (.622 + dx), .872, z]); m = a + [s * .012, -L * .55, .008]; t = m + [-s * .03, -L * .42, .006]; g.cone(a, m, .034, .032, b, sk, k=.012); g.cone(m, t, .032, .026, b, sk, k=.012)
        g.cone((s * .592, .93, .105), (s * .572, .875, .16), .036, .033, b, sk, k=.03); g.cone((s * .572, .875, .16), (s * .566, .832, .165), .033, .027, b, sk, k=.012)   # thumb
        V, F, N = finish(g); J, W = rigid(b, len(V)); O = shade_of(V, N, g.field, .9); out.append(part(V, F, N, np.full(len(V), sk), J=J, W=W, O=.25 + .75 * O))
        # ---- leg
        b = 'leg.L' if s > 0 else 'leg.R'; g = Clay(None, 'leg', .032, 520); g.limb([(s * .18, .82, 0), (s * .185, .56, .012), (s * .19, .4, -.012), (s * .19, .13, 0)], (.115, .1, .098, .1, .078), b, sk, k=.05)
        V, F, N = finish(g); J, W = rigid(b, len(V)); out.append(part(V, F, N, np.full(len(V), sk), J=J, W=W, O=np.clip(.55 + (.7 - V[:, 1]), .4, 1)))
    return {'solid': join(out)}
def rot(x, y, z):
    from sculpt import rx, ry, rz
    return ry(y) @ rx(x) @ rz(z)

# ------------------------------------------------------------------ how the explorer moves
S, Cc = math.sin, math.cos
def hair_swing(k, x=0., z=0., side=0.):
    """hair moves a little against the body: x = away from the back, z = sideways"""
    k['tail'] = dict(r=(x, 0, z)); k['lock.L'] = dict(r=(-x * .35, 0, side + z * .6)); k['lock.R'] = dict(r=(-x * .35, 0, -side + z * .6)); k['topk'] = dict(r=(x * .7, 0, z * .8)); return k
def bump(t, a, b):
    """0 .. 1 .. 0 between a and b"""
    return S(pi * (t - a) / (b - a)) ** 2 if a < t < b else 0.
def idle(f, n):                                               # 5 seconds: breathe, shift the weight, look round once, blink twice
    t = f / n; w = tau * t; br = S(w * 2); sh = S(w); look = smooth01((t - .3) / .08) - smooth01((t - .56) / .1) if .3 < t < .7 else 0.; look2 = -.6 * (smooth01((t - .7) / .07) - smooth01((t - .84) / .1)) if t > .7 else 0.; tr = float(look + look2)
    k = {'hips': dict(l=(.018 * sh, -.006 * (1 - br), 0), r=(0, .03 * sh, .02 * sh)), 'spine': dict(r=(.012 * br, .05 * sh - .03 * tr, -.03 * sh), s=(1 + .012 * br, 1 + .014 * br, 1 + .016 * br)), 'head': dict(r=(.02 * S(w * 2 + .8) - .03 * abs(tr), .06 * S(w + 1) + .32 * tr, .03 * S(w + .4) + .05 * tr)),
         'leg.L': dict(r=(0, 0, -.02 * sh)), 'leg.R': dict(r=(0, 0, -.02 * sh)), 'arm.L': dict(r=(.05 * S(w + .6), 0, .07 + .03 * br)), 'arm.R': dict(r=(.05 * S(w + 2.2), 0, -.07 - .03 * br)), 'back': dict(r=(.05 + .03 * S(w * 2), 0, 0)), 'prop': dict(r=(0, w * 2, 0))}
    bl = 1 - .93 * max(bump(t, .26, .295), bump(t, .575, .61), bump(t, .625, .655)); k['eye.L'] = dict(s=(1, bl, 1)); k['eye.R'] = dict(s=(1, bl, 1)); return hair_swing(k, .03 + .025 * S(w * 2 - .8), .03 * S(w - .5) - .05 * tr, .02 + .015 * S(w * 2))
def walk(f, n):
    t = f / n; w = tau * t; a = S(w); up = abs(Cc(w))
    k = {'move': dict(l=(0, .075 * up, 0), r=(.03, 0, 0)), 'hips': dict(l=(.02 * Cc(w), 0, 0), r=(0, .14 * a, -.04 * Cc(w))), 'spine': dict(r=(.07, -.2 * a, .03 * Cc(w)), s=(1, 1 + .02 * (up - .5), 1)), 'head': dict(r=(-.05 + .03 * S(w * 2), .07 * a, -.02 * Cc(w))),
         'leg.L': dict(r=(.68 * a, 0, 0)), 'leg.R': dict(r=(-.68 * a, 0, 0)), 'arm.L': dict(r=(-.72 * a - .1, 0, .12)), 'arm.R': dict(r=(.72 * a - .1, 0, -.12)), 'back': dict(r=(.2 + .09 * S(w * 2), 0, .05 * a)), 'prop': dict(r=(0, w * 2, 0))}
    return hair_swing(k, .13 + .1 * S(w * 2 - .6), .07 * S(w - .6), .05 + .04 * S(w * 2))
def throw(f, n):
    t = f / n; e = lambda a, b: float(smooth01((t - a) / (b - a)))
    if t < .4: th, tw = 2.5 * e(0, .4), .35 * e(0, .4)
    elif t < .58: th, tw = lerp(2.5, -1.3, e(.4, .58)), lerp(.35, -.3, e(.4, .58))
    else: th, tw = lerp(-1.3, 0, e(.58, 1)), lerp(-.3, 0, e(.58, 1))
    k = {'arm.R': dict(r=(th, 0, -.15)), 'spine': dict(r=(.12 * bump(t, .4, .8), tw, 0)), 'arm.L': dict(r=(-.3 * S(pi * min(1, t / .8)), 0, .2 * S(pi * min(1, t)))), 'head': dict(r=(0, -tw * .6, 0)), 'back': dict(r=(.1 + .1 * S(pi * t), 0, 0)), 'prop': dict(r=(0, tau * t, 0))}
    return hair_swing(k, .05 + .22 * bump(t, .42, .9), -.12 * bump(t, .1, .5) + .16 * bump(t, .45, .9), .03)
def cheer(f, n):                                              # a little jump for joy: trying something new on
    t = f / n; j = bump(t, .18, .62); cr = bump(t, 0, .24) + .6 * bump(t, .58, .82); up = float(smooth01(t / .28) - smooth01((t - .7) / .28)); wv = S(t * tau * 3) * up
    k = {'move': dict(l=(0, .34 * j - .0, 0), r=(0, .0, 0)), 'hips': dict(l=(0, -.07 * cr, 0)), 'spine': dict(r=(-.08 * up, 0, .05 * wv), s=(1 + .03 * cr, 1 - .05 * cr, 1 + .03 * cr)), 'head': dict(r=(-.12 * up, .1 * wv, .08 * wv)), 'arm.L': dict(r=(-.25 * up, 0, 2.35 * up + .15 * wv)), 'arm.R': dict(r=(-.25 * up, 0, -2.35 * up + .15 * wv)),
         'leg.L': dict(r=(.35 * j, 0, .12 * j)), 'leg.R': dict(r=(-.45 * j, 0, -.12 * j)), 'back': dict(r=(.1 + .25 * bump(t, .3, .8), 0, 0)), 'prop': dict(r=(0, tau * 2 * t, 0))}
    c = 1 - .9 * bump(t, .3, .6) if .3 < t < .6 else 1.; k['eye.L'] = dict(s=(1, c, 1)); k['eye.R'] = dict(s=(1, c, 1)); return hair_swing(k, .05 + .3 * bump(t, .4, .85) - .08 * bump(t, .15, .4), .06 * wv, .05 + .25 * bump(t, .4, .8))
def twirl(f, n):                                              # once round, to show the back
    t = f / n; a = float(smooth01(t / .9)); sp = bump(t, 0, .95); k = {'move': dict(l=(0, .06 * abs(S(t * tau * 2)) * sp, 0), r=(0, tau * a if t < .999 else 0, 0)), 'spine': dict(r=(0, .12 * sp, 0)), 'arm.L': dict(r=(0, 0, .75 * sp)), 'arm.R': dict(r=(0, 0, -.75 * sp)), 'head': dict(r=(-.04 * sp, .2 * S(t * tau) * sp, 0)), 'leg.L': dict(r=(.25 * S(t * tau * 2) * sp, 0, 0)), 'leg.R': dict(r=(-.25 * S(t * tau * 2) * sp, 0, 0)), 'back': dict(r=(.1 + .4 * sp, 0, 0)), 'prop': dict(r=(0, tau * 2 * t, 0))}
    return hair_swing(k, .05 + .32 * sp, -.2 * sp, .05 + .3 * sp)
CLIPS = {'Idle': (150, idle, 3), 'Walk': (24, walk, 2), 'Throw': (24, throw, 2), 'Cheer': (36, cheer, 2), 'Twirl': (40, twirl, 2)}
