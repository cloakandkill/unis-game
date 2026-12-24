"""
UNIS — how they move. Idle, Walk, Attack, Hit and Happy are worked out from the
bones a body has and its gait (u.gait): quad, biped, hop, waddle, slither, float,
flap, crawl, bounce, tent, swim, frog, drive, glide, shuffle.
Angles are radians round the model's own axes: x = nod, y = turn, z = lean.
"""
import math
from sculpt import smooth01, lerp, tau, pi
S, C = math.sin, math.cos

def clips(u):
    m = u.m; B = set(m.bones); has = B.__contains__; tails = sorted(b for b in B if b.startswith('tail') and b[4:].isdigit()); gait = u.gait; legs = u.legsets; tents = sorted(b for b in B if b.startswith('tent')); heads = [b for b in B if b.startswith('head') and b != 'head']; wheels = [b for b in B if b.startswith('wheel')]
    seed = (sum(ord(c) for c in u.sp['id'].split('_')[0]) % 100) / 100 * tau; chain = gait not in ('float',) or not has('tent0.0'); fox = u.rec_has('tail', 'fox') or u.rec_has('tail', 'plume')
    slow = 1.15 if u.a > .6 else 1.
    def add(k, b, l=None, r=None, s=None):
        if not has(b): return
        d = k.setdefault(b, {'l': [0, 0, 0], 'r': [0, 0, 0], 's': [1, 1, 1]})
        if l: d['l'] = [a + b_ for a, b_ in zip(d['l'], l)]
        if r: d['r'] = [a + b_ for a, b_ in zip(d['r'], r)]
        if s: d['s'] = [a * b_ for a, b_ in zip(d['s'], s)]
    def tail_wave(k, w, amp, up=0.):
        for i, b in enumerate(tails):
            if fox: add(k, b, r=[up + .06 * S(w + i), amp * .7 * S(w + i * .9), amp * .35 * S(w + i * 1.4)])
            elif gait == 'swim': add(k, b, r=[amp * .8 * S(w - i * .9) + up, amp * .3 * S(w - i), 0])
            else: add(k, b, r=[up * (1 if i == 0 else .5) + amp * .25 * S(w * 1 - i * .8 + 1), amp * S(w - i * .75), 0])
    def tent_wave(k, w, amp):
        for b in tents: i, j = map(int, b[4:].split('.')); add(k, b, r=[amp * .8 * S(w - j * .9 + i * 1.7), amp * .6 * S(w - j * .8 + i), amp * .8 * C(w - j * .9 + i * 1.7)])
    def wings(k, a, tuck=0.):
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'wing.' + X, r=[0, s * tuck, s * a]); add(k, 'wing2.' + X, r=[0, s * tuck * .5, s * a * .7])
    def blink(k, b):
        for e in ('eye.L', 'eye.R'): add(k, e, s=[1, b, 1])
    def ears(k, f, z):
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'ear.' + X, r=[f, 0, s * z])
    def breathe(k, w, a=1.):
        add(k, 'chest', s=[1 + .018 * a * S(w), 1 + .022 * a * S(w), 1 + .02 * a * S(w)]); add(k, 'head', r=[.025 * a * S(w + .6), 0, 0])
    def idle(f, n):
        t = f / n; w = tau * t; k = {}; breathe(k, w); add(k, 'head', r=[0, .13 * S(w + seed), .05 * S(w + seed + 1)]); ears(k, .05 * S(w * 2 + seed), .07 * S(w * 2 + seed)); tail_wave(k, w * (2 if gait == 'quad' and u.a < .5 else 1), .2)
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[.05 * S(w), 0, s * .06 * S(w + .5)]); add(k, 'fore.' + X, r=[.06 * S(w + .8), 0, 0])
        fly = gait == 'flap'; wings(k, (.55 * S(w * 6)) if fly else .1 * S(w), 0)
        if u.floats: add(k, 'move', l=[0, u.floats * S(w), 0]); add(k, 'body', r=[.04 * S(w + 1), 0, .05 * S(w)])
        if tents: tent_wave(k, w, .16)
        if gait == 'slither': add(k, 'chest', r=[.05 * S(w), .06 * S(w + 1), .1 * S(w)]); add(k, 'neck', r=[.06 * S(w + .6), .1 * S(w + .5), -.08 * S(w + .3)])
        if gait in ('bounce', 'frog'): add(k, 'body', s=[1 + .03 * S(w * 2), 1 - .035 * S(w * 2), 1 + .03 * S(w * 2)])
        if gait == 'crawl': [add(k, a, r=[0, 0, .05 * S(w * 2 + i * 1.3 + s)]) for a, b, i, s in legs]
        if gait == 'drive': add(k, 'body', l=[0, .012 * abs(S(w * 6)), 0])
        add(k, 'cape', r=[.05 * S(w), 0, .03 * S(w + 1)]); add(k, 'top', r=[.03 * S(w + 1), 0, .04 * S(w)]); add(k, 'orbit', r=[0, 0, 0], l=[0, .05 * S(w), 0]); add(k, 'jaw', r=[.05 * max(0, S(w)), 0, 0])
        for i, h in enumerate(sorted(heads)): add(k, h, r=[.09 * S(w + 2 * i + 1), .16 * S(w + 1.4 * i + 2), .06 * S(w + i)])
        blink(k, max(.08, abs((t - .62) / .035)) if .585 < t < .655 else 1.); return k
    def leg_cycle(k, w, amp, kn):
        for a, b, i, s in legs:
            ph = w + (0 if (s > 0) == (i % 2 == 0) else pi); add(k, a, r=[-amp * S(ph), 0, 0]); lift = max(0, C(ph)); add(k, b, r=[kn * lift, 0, 0])
            if not b: add(k, a, l=[0, .07 * lift, 0])
    def walk(f, n):
        t = f / n; w = tau * t; k = {}; bob = abs(S(w)); A = .55 - .1 * u.a
        ears(k, -.14 * bob, .08 * S(w * 2)); add(k, 'cape', r=[.35 + .08 * S(w * 2), 0, 0]); add(k, 'top', r=[-.05 * S(w * 2), 0, .04 * S(w)]); breathe(k, w * 2, .5)
        if gait == 'quad':
            leg_cycle(k, w, A, .85); add(k, 'move', l=[0, .05 * bob, 0]); add(k, 'body', r=[.03 * S(w * 2), 0, .035 * S(w)]); add(k, 'chest', r=[-.04 * S(w * 2), .05 * S(w), 0]); add(k, 'neck', r=[.06 * S(w * 2 + .5), 0, 0]); add(k, 'head', r=[-.05 * S(w * 2), 0, 0]); tail_wave(k, w, .3, -.12); wings(k, .12 * S(w * 2), .1)
        elif gait in ('biped', 'glide'):
            if gait == 'biped': leg_cycle(k, w, A * 1.25, .95)
            add(k, 'move', l=[0, .06 * bob, 0]); add(k, 'body', r=[.07, .1 * S(w), .05 * S(w)]); add(k, 'chest', r=[.02, -.16 * S(w), -.03 * S(w)]); add(k, 'head', r=[-.05, .06 * S(w), 0]); tail_wave(k, w, .28); wings(k, .2 * S(w * 2), .1)
            for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[.6 * S(w) * s, 0, s * .08]); add(k, 'fore.' + X, r=[-.25 - .2 * S(w) * s, 0, 0])
        elif gait in ('hop', 'bounce', 'frog', 'shuffle'):
            h = S(pi * ((t * 2) % 1)) if gait != 'frog' else max(0, S(pi * (t * 1.35 - .15))) if .11 < t < .85 else 0; H = {'hop': .2, 'bounce': .24, 'frog': .5, 'shuffle': .1}[gait]; sq = (1 - h) ** 3 * (.12 if gait != 'shuffle' else .05); add(k, 'move', l=[0, H * h, 0]); add(k, 'body', r=[.1 * (1 - 2 * h) if gait != 'frog' else -.25 * C(pi * t) * (h > 0), 0, .06 * S(w) if gait != 'frog' else 0], s=[1 + sq * .8, 1 - sq + .05 * h, 1 + sq * .8]); add(k, 'head', r=[.12 * h - .05, 0, 0]); wings(k, .55 * S(w * 4) if gait == 'hop' else .15 * h, .0); tail_wave(k, w * 2, .16, .15 * h)
            for a, b, i, s in legs: add(k, a, r=[(.55 if gait != 'frog' else .9) * h, 0, 0]); add(k, b, r=[(-.5 if gait == 'hop' else -1.0) * h, 0, 0])
            for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[-.5 * h, 0, s * .35 * h])
        elif gait == 'waddle': leg_cycle(k, w, A * 1.1, .5); add(k, 'move', l=[0, .05 * bob, 0]); add(k, 'body', r=[.05, .12 * S(w), .13 * S(w)]); tail_wave(k, w, .25); wings(k, .25 * S(w * 2)); [add(k, 'arm.' + X, r=[.6 * S(w) * s, 0, s * .2 * bob]) for s, X in ((1, 'L'), (-1, 'R'))]
        elif gait == 'slither': add(k, 'body', l=[.05 * S(w), 0, 0], r=[0, .2 * S(w), 0]); add(k, 'chest', r=[.08, -.16 * S(w + .3), .12 * S(w)]); add(k, 'neck', r=[-.04, .1 * S(w + .8), -.14 * S(w + .5)]); add(k, 'head', r=[-.04, .06 * S(w + 1), .04 * S(w)]); tail_wave(k, w, .4); [add(k, 'arm.' + X, r=[.3 * S(w + 1) * s, 0, s * .15 * S(w)]) for s, X in ((1, 'L'), (-1, 'R'))]; wings(k, .2 * S(w))
        elif gait == 'float': add(k, 'move', l=[0, .1 * S(w), 0]); add(k, 'body', r=[.3, 0, .1 * S(w)]); add(k, 'head', r=[-.2, 0, .05 * S(w + 1)]); tail_wave(k, w, .34, -.12); wings(k, .4 * S(w * 2)); [add(k, 'arm.' + X, r=[-.25 + .15 * S(w + s), 0, s * .2]) for s, X in ((1, 'L'), (-1, 'R'))]
        elif gait == 'flap': add(k, 'move', l=[0, .09 * S(w * 2 + 1), 0]); add(k, 'body', r=[.28, 0, .07 * S(w)]); add(k, 'head', r=[-.2, 0, 0]); wings(k, .75 * S(w * 4)); tail_wave(k, w, .16, -.15); [add(k, a, r=[-.3, 0, .1 * S(w * 2 + i)]) for a, b, i, s in legs]
        elif gait == 'crawl':
            add(k, 'move', l=[0, .03 * abs(S(w * 2)), 0]); add(k, 'body', r=[0, .05 * S(w), .04 * S(w)]); add(k, 'tail1', r=[.05 * S(w * 2), .08 * S(w), 0])
            for a, b, i, s in legs: ph = w * 2 + (0 if (i % 2 == 0) == (s > 0) else pi); add(k, a, r=[0, s * .3 * S(ph), s * .32 * max(0, C(ph))]); add(k, b, r=[0, 0, -s * .2 * max(0, C(ph))])
        elif gait == 'tent': add(k, 'move', l=[0, .06 + .06 * S(w * 2), 0]); add(k, 'head', r=[.05, .06 * S(w), .08 * S(w)], s=[1 - .04 * S(w * 2), 1 + .06 * S(w * 2), 1 - .04 * S(w * 2)]); tent_wave(k, w * 2, .32)
        elif gait == 'swim': add(k, 'move', l=[0, .1 * S(w), 0]); add(k, 'body', r=[.1 * S(w + 1), .1 * S(w), 0]); tail_wave(k, w * 2, .34); [add(k, 'arm.' + X, r=[.2 * S(w * 2), s * -.3 * S(w * 2), s * .35 * S(w * 2 + 1)]) for s, X in ((1, 'L'), (-1, 'R'))]; wings(k, .3 * S(w * 2))
        elif gait == 'drive': add(k, 'body', l=[0, .02 * abs(S(w * 4)), 0], r=[-.05, 0, .04 * S(w)]); [add(k, b, r=[w if True else 0, 0, 0]) for b in wheels]; [add(k, 'arm.' + X, r=[-.3 + .3 * S(w * 2 + s), 0, 0]) for s, X in ((1, 'L'), (-1, 'R'))]; tail_wave(k, w, .2)
        for i, h in enumerate(sorted(heads)): add(k, h, r=[.1 * S(w * 2 + i + 1), .08 * S(w + i), 0])
        return k
    def attack(f, n):
        t = f / n; k = {}
        if t < .35: a = smooth01(t / .35); z, wind, go = -.2 * a, a, 0.
        elif t < .52: a = smooth01((t - .35) / .17); z, wind, go = lerp(-.2, .75, a), 1 - a, a
        elif t < .68: z, wind, go = .75, 0., 1.
        else: a = smooth01((t - .68) / .32); z, wind, go = lerp(.75, 0, a), 0., 1 - a
        sq = -.12 * wind + .06 * go; add(k, 'move', l=[0, .16 * S(pi * min(1, max(0, (t - .33) / .3))), z]); add(k, 'body', r=[-.18 * wind + .16 * go, 0, 0], s=[1 - sq * .5, 1 + sq, 1 - sq * .5]); ears(k, -.5 * go, .1 * wind); wings(k, .7 * wind - .7 * go, -.3 * go); tail_wave(k, t * tau * 1.5, .4, .3 * go)
        add(k, 'neck', r=[-.35 * wind + .35 * go, 0, 0]); add(k, 'head', r=[-.25 * wind + (.18 if gait != 'quad' else .05) * go, 0, 0]); add(k, 'chest', r=[-.12 * wind + .12 * go, 0, 0]); add(k, 'jaw', r=[.5 * wind + .1 * go, 0, 0])
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[(-2.0 * wind + -1.0 * go) if s < 0 else (.4 * wind - .5 * go), 0, s * (.35 * wind)]); add(k, 'fore.' + X, r=[-.5 * wind, 0, 0])
        for a_, b, i, s in legs:
            if gait == 'crawl': add(k, a_, r=[0, s * .35 * wind * (i == 0), s * .5 * wind * (i == 0)])
            elif gait == 'quad': add(k, a_, r=[(.35 * wind - .6 * go) if i == 0 else (-.25 * wind + .55 * go), 0, 0])
            else: add(k, a_, r=[.3 * wind - .45 * go * s, 0, 0])
        if tents: [add(k, b, r=[-.5 * go if int(b[4:].split('.')[0]) in (0, len(tents) // 3 - 1) else 0, 0, 0]) for b in tents]
        if gait == 'slither': add(k, 'chest', r=[-.3 * wind + .4 * go, 0, 0])
        [add(k, b, r=[go * 5, 0, 0]) for b in wheels]; [add(k, h, r=[-.3 * wind + .3 * go, 0, 0]) for h in heads]; add(k, 'cape', r=[.5 * go, 0, 0]); return k
    def hit(f, n):
        t = f / n; a = S(pi * min(1, t / .6)) if t < .6 else 0; k = {}; add(k, 'move', l=[S(t * 40) * .04 * (1 - t), 0, -.25 * a]); add(k, 'body', r=[-.22 * a, 0, .12 * a * S(t * 20)], s=[1 + .08 * a, 1 - .1 * a, 1 + .08 * a]); add(k, 'head', r=[-.25 * a, .15 * a, 0]); blink(k, 1 - .85 * a); ears(k, .3 * a, .35 * a); wings(k, .4 * a, .3 * a); tail_wave(k, 3 * t, .3 * a)
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[-.7 * a, 0, s * .5 * a])
        [add(k, a_, r=[-.3 * a, 0, 0]) for a_, b, i, s in legs if gait != 'crawl']; return k
    def happy(f, n):
        t = f / n; j = S(pi * ((t * 2) % 1)); w = tau * t; k = {}; add(k, 'move', l=[0, .36 * j, 0]); add(k, 'body', r=[-.06 * j, .3 * S(w), 0], s=[1 - .04 * j, 1 + .07 * j - .07 * (1 - j) ** 4, 1 - .04 * j]); add(k, 'head', r=[-.12 * j, 0, .14 * S(w)]); ears(k, 0, .22 * j); wings(k, .6 * S(w * 4)); tail_wave(k, w * 3, .4); add(k, 'jaw', r=[.3 * j, 0, 0]); add(k, 'cape', r=[.4 * j, 0, 0])
        for s, X in ((1, 'L'), (-1, 'R')): add(k, 'arm.' + X, r=[-.5 * j, 0, s * (1.1 + .5 * j)]); add(k, 'fore.' + X, r=[-.3 * j, 0, 0])
        for a_, b, i, s in legs:
            if gait == 'crawl': add(k, a_, r=[0, 0, s * .3 * j])
            else: add(k, a_, r=[(.35 if i == 0 else -.35) * j * (1 if gait == 'quad' else .6 * s), 0, 0]); add(k, b, r=[.4 * j, 0, 0])
        if tents: tent_wave(k, w * 2, .4)
        blink(k, .4 + .6 * (1 - j)); return k
    return {'Idle': (round(72 * slow / 4) * 4, idle, 4 if gait != 'flap' else 2), 'Walk': (24 if gait not in ('float', 'swim', 'slither', 'flap', 'glide') else 32, walk, 2), 'Attack': (24, attack, 2), 'Hit': (15, hit, 1), 'Happy': (30, happy, 2)}
