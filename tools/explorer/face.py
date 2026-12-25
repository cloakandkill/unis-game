"""
EPIC — the explorer's face: eye shapes, brows, mouths, freckles and marks, beards
(docs/OUTFITS.md, "Faces"). One function each; the name is the part's name in OUTFITS.parts (js/data.js).

Everything is drawn flat, looking straight at the face, in units of the model: (0, 0) is the middle of an eye,
u to the outside of the face, v up. An eye is about .12 wide and .16 high (half sizes).
"""
from hairkit import *
import random
FACES = {}
def face(f): FACES[f.__name__] = f; return f
def oval(a, b, n=36, c=(0, 0), p=2.): t = np.linspace(0, tau, n, endpoint=False); cs, sn = np.cos(t), np.sin(t); return np.c_[c[0] + a * np.sign(cs) * np.abs(cs) ** (2 / p), c[1] + b * np.sign(sn) * np.abs(sn) ** (2 / p)]
def star(r, k=.45, n=4, c=(0, 0), rot=0): return np.array([(c[0] + math.cos(rot + pi / 2 + pi * i / n) * r * (1 if i % 2 == 0 else k), c[1] + math.sin(rot + pi / 2 + pi * i / n) * r * (1 if i % 2 == 0 else k)) for i in range(2 * n)])
def reach(poly, c, ang):
    """how far a ray from c at each angle goes before it leaves the outline"""
    A_, B_ = poly - c, np.roll(poly, -1, 0) - c; r = np.zeros(len(ang))
    for i, a in enumerate(ang):
        d = np.array([math.cos(a), math.sin(a)]); e = B_ - A_; den = d[0] * e[:, 1] - d[1] * e[:, 0]; den = np.where(np.abs(den) < 1e-12, 1e-12, den); t = (A_[:, 0] * e[:, 1] - A_[:, 1] * e[:, 0]) / den; u = (A_[:, 0] * d[1] - A_[:, 1] * d[0]) / den; m = (u >= -1e-6) & (u <= 1 + 1e-6) & (t > 0); r[i] = t[m].max() if m.any() else 0
    return r
def clip(poly, win, c, k=.985):
    """the part of poly inside win, seen from c"""
    a = np.arctan2(poly[:, 1] - c[1], poly[:, 0] - c[0]); r = np.minimum(np.hypot(poly[:, 0] - c[0], poly[:, 1] - c[1]), reach(win, np.asarray(c, float), a) * k); return np.c_[c[0] + np.cos(a) * r, c[1] + np.sin(a) * r]
def band(pts, w, n=24):
    """a line with a changing width as an outline: pts (u, v), w = widths along it"""
    C = curve([(p[0], p[1], 0) for p in pts], n)[:, :2]; T = np.gradient(C, axis=0); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1))[:, None]; N = np.c_[-T[:, 1], T[:, 0]]; ww = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w)[:, None] / 2; return C + N * ww, C - N * ww

class Face:
    def __init__(f, P): f.P, f.out = P, []
    def put(f, uv, F, src, shade=0., mat='skin', s=1, at=EYE, off=.006, bulge=None, bone=None, src2=None, edge=None):
        """lay a flat piece on the skin"""
        uv = np.asarray(uv, float); x = s * (at[0] + uv[:, 0]); y = HC[1] + at[1] + uv[:, 1]; q = 1 - (x / HS[0]) ** 2 - ((y - HC[1]) / HS[1]) ** 2; z = HS[2] * np.sqrt(np.maximum(.02, q)); V = np.c_[x, y, z]; N = norm_rows((V - HC) / HS ** 2); V = on_skin(V, N, np.full(len(V), off) + (0 if bulge is None else bulge))
        F = np.asarray(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = np.where(((fn * N[F[:, 0]]).sum(1) < 0)[:, None], F[:, ::-1], F); N = norm_rows(N + [0, .1, .5]); bone = bone or 'head'; J, W = rigid(bone, len(V)); a = f.P.slots(src, shade, mat)
        if src2 is not None: b = f.P.slots(*src2); A, B, E = ranked(np.full(len(V), a), np.full(len(V), b), np.asarray(edge)); f.out.append(part(V, F, N, A, B, E, J, W))
        else: f.out.append(part(V, F, N, np.full(len(V), a), J=J, W=W))
        return f
    def fill(f, poly, src, shade=0., mat='skin', c=None, dome=0., rings=3, **o):
        """a filled outline (star-shaped seen from c)"""
        poly = np.asarray(poly, float); c = poly.mean(0) if c is None else np.asarray(c, float); n = len(poly); V, B = [c], [dome]
        for k in range(1, rings + 1): u = k / rings; V += list(c + (poly - c) * u); B += [dome * math.sqrt(max(0, 1 - u * u))] * n
        F = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
        for k in range(rings - 1):
            a, b = 1 + k * n, 1 + (k + 1) * n; F += [t for j in range(n) for t in ((a + j, b + j, b + (j + 1) % n), (a + j, b + (j + 1) % n, a + (j + 1) % n))]
        return f.put(V, F, src, shade, mat, bulge=np.array(B), **o)
    def stroke(f, pts, w, src, shade=0., mat='skin', dome=0., n=18, **o):
        """a line; dome gives it a rounded body"""
        a, b = band(pts, w, n); rows = 5 if dome else 2; V, B = [], []
        for k in range(rows): u = k / (rows - 1); V += list(a + (b - a) * u); B += list(np.full(n, dome * math.sin(pi * u) ** .7) * np.sin(np.clip(np.linspace(.12, .88, n), 0, 1) * pi) ** .3 if dome else np.zeros(n))
        F = [t for k in range(rows - 1) for i in range(n - 1) for t in ((k * n + i, k * n + i + 1, k * n + n + i + 1), (k * n + i, k * n + n + i + 1, k * n + n + i))]; return f.put(V, F, src, shade, mat, bulge=np.array(B), **o)
    def build(f): return {'solid': join(f.out)} if f.out else {}
def two(f):
    for s, b in ((1, 'eye.L'), (-1, 'eye.R')): f(s, b)

# ------------------------------------------------------------------ eyes
LASH = '#241a22'
def eye(f, s, b, win, iris=(.088, .122), look=(0, -.008), lash=(.012, .038, .044, .034, .012), top=None, flick=.0, spark='round', pupil=(.045, .066), low=True, ring=-.45):
    """one eye: the white, a coloured iris with a dark ring, a pupil, two lights and the upper lash line"""
    win = np.asarray(win, float); g = look = np.asarray(look, float) * [1, 1]; f.fill(win * 1.07, 'skin', -.22, 'human', s=s, bone=b, off=.005); f.fill(win, '#fffdfb', 0, s=s, bone=b, off=.0075)
    sh = win.copy(); m = np.r_[[win[:, 1].max()]]; f.fill(clip(np.c_[win[:, 0], np.maximum(win[:, 1], m[0] - .05)], win, (0, m[0] - .03)), '#cfc6da', 0, s=s, bone=b, off=.0095, c=(0, m[0] - .03))    # the lid's shadow on the white
    f.fill(clip(oval(*iris, c=g), win, g), 'eyes', ring, s=s, bone=b, off=.0125, c=g, rings=2); f.fill(clip(oval(iris[0] * .84, iris[1] * .86, c=g), win, g), 'eyes', -.05, s=s, bone=b, off=.0155, c=g, rings=2)
    lo = oval(iris[0] * .7, iris[1] * .42, c=g + [0, -iris[1] * .38]); f.fill(clip(lo, win, g + [0, -iris[1] * .38]), 'eyes', .32, s=s, bone=b, off=.0185, c=g + [0, -iris[1] * .38], rings=2)
    f.fill(clip(oval(*pupil, c=g + [0, .012]), win, g + [0, .012]), '#17111a', 0, s=s, bone=b, off=.0215, c=g + [0, .012], rings=2)
    x = 1 if s > 0 else -1                                                  # the lights fall from the same side in both eyes
    if spark == 'round': f.fill(oval(.030, .038, 16, c=g + [x * .03, .05]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1); f.fill(oval(.014, .017, 12, c=g + [-x * .03, -.052]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1)
    elif spark == 'star': f.fill(star(.052, .38, 4, c=g + [x * .02, .04]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1); f.fill(star(.026, .4, 4, c=g + [-x * .034, -.05]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1); f.fill(oval(.01, .012, 10, c=g + [x * .045, -.03]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1)
    elif spark == 'small': f.fill(oval(.02, .026, 14, c=g + [x * .022, .035]), '#ffffff', 0, s=s, bone=b, off=.025, rings=1)
    if lash is not None:
        a = np.arctan2(win[:, 1], win[:, 0]); o = np.argsort(a); t = np.linspace(D(172), D(8), 9); top_ = np.c_[np.interp(t, a[o], win[o, 0]), np.interp(t, a[o], win[o, 1])] if top is None else np.asarray(top, float)
        if flick: top_ = np.r_[top_, [top_[-1] + [flick, flick * .55]]]
        f.stroke(top_, lash, LASH, 0, s=s, bone=b, off=.028, n=22)
    return top_ if lash is not None else None

@face
def eyes_round(P): f = Face(P); two(lambda s, b: eye(f, s, b, oval(.112, .15, p=2.2))); return f               # Bright
@face
def eyes_button(P):                                           # Button: dark and shiny, the first explorer's eyes
    f = Face(P)
    def e(s, b):
        f.fill(oval(.105, .147, p=2.1), '#1e1a24', 0, s=s, bone=b, off=.008, dome=.01); f.fill(clip(oval(.088, .07, c=(0, -.075)), oval(.094, .136), (0, -.075)), 'eyes', .0, s=s, bone=b, off=.0215, c=(0, -.075)); f.fill(clip(oval(.055, .032, c=(0, -.1)), oval(.094, .136), (0, -.1)), 'eyes', .35, s=s, bone=b, off=.0245, c=(0, -.1)); x = s
        f.fill(oval(.036, .046, 16, c=(x * .028, .05)), '#ffffff', 0, s=s, bone=b, off=.028, rings=1); f.fill(oval(.016, .019, 12, c=(-x * .034, -.045)), '#ffffff', 0, s=s, bone=b, off=.028, rings=1)
    two(e); return f
@face
def eyes_almond(P):                                           # Almond
    f = Face(P); w = np.array([(.135, .035), (.1, .088), (.045, .115), (-.02, .11), (-.075, .075), (-.115, .01), (-.12, -.03), (-.085, -.075), (-.03, -.1), (.04, -.098), (.095, -.06), (.125, -.01)]); w = dense(w); two(lambda s, b: eye(f, s, b, w, iris=(.082, .105), look=(-.002, .004), flick=.035, lash=(.012, .034, .042, .04, .008), pupil=(.042, .058))); return f
@face
def eyes_sleepy(P):                                           # Sleepy
    f = Face(P); w = dense(np.array([(.118, .02), (.085, .042), (0, .05), (-.085, .042), (-.115, .015), (-.105, -.06), (-.06, -.12), (0, -.14), (.065, -.118), (.108, -.055)]))
    def e(s, b): eye(f, s, b, w, look=(0, -.03), lash=(.012, .032, .036, .032, .012), pupil=(.045, .06), spark='small'); f.stroke([(-.1, .085), (0, .11), (.1, .088)], (.004, .014, .004), 'skin', -.3, 'human', s=s, bone=b, off=.007)
    two(e); return f
@face
def eyes_lashes(P):                                           # Long lashes
    f = Face(P)
    def e(s, b):
        w = oval(.112, .148, p=2.2); eye(f, s, b, w, lash=(.012, .04, .05, .044, .014), flick=.02)
        for a, L in ((14, .062), (32, .066), (51, .058)): p = np.array([.112 * math.cos(D(a)), .148 * math.sin(D(a))]); d = np.array([math.cos(D(a * .75)), math.sin(D(a * .75)) * .8]); f.stroke([p, p + d * L * .55 + [0, .004], p + d * L + [0, .022]], (.024, .017, .004), LASH, 0, s=s, bone=b, off=.03, n=7)
    two(e); return f
@face
def eyes_cat(P):                                              # Cat eyes
    f = Face(P); w = dense(np.array([(.142, .092), (.085, .1), (.02, .092), (-.05, .06), (-.105, .005), (-.122, -.045), (-.075, -.088), (-.01, -.102), (.06, -.084), (.115, -.015)])); two(lambda s, b: eye(f, s, b, w, iris=(.08, .1), look=(.002, .0), flick=.045, lash=(.01, .03, .042, .046, .006), pupil=(.022, .072))); return f
@face
def eyes_sparkle(P): f = Face(P); two(lambda s, b: eye(f, s, b, oval(.118, .158, p=2.3), iris=(.1, .138), spark='star', pupil=(.05, .074))); return f   # Sparkle
@face
def eyes_keen(P):                                             # Determined
    f = Face(P); w = dense(np.array([(.125, .082), (.06, .064), (-.02, .034), (-.1, -.004), (-.112, -.035), (-.095, -.085), (-.045, -.122), (.015, -.13), (.075, -.108), (.116, -.045)])); two(lambda s, b: eye(f, s, b, w, iris=(.084, .11), look=(0, -.018), lash=(.02, .04, .046, .044, .012), pupil=(.042, .056), spark='small')); return f
@face
def eyes_wide(P): f = Face(P); two(lambda s, b: eye(f, s, b, oval(.122, .156, p=2.15), iris=(.056, .072), look=(0, 0), pupil=(.028, .036), lash=(.008, .02, .024, .02, .008), spark='small')); return f   # Wide awake
@face
def eyes_happy(P):                                            # Smiling: closed in a happy arc
    f = Face(P); two(lambda s, b: f.stroke([(-.115, -.055), (-.075, .02), (0, .058), (.075, .02), (.115, -.055)], (.014, .036, .044, .036, .014), LASH, 0, s=s, bone=b, off=.01, dome=.008, n=22)); return f
@face
def eyes_wink(P):                                             # Wink
    f = Face(P); eye(f, 1, 'eye.L', oval(.112, .15, p=2.2)); f.stroke([(-.115, -.045), (-.07, .015), (0, .035), (.08, .01), (.125, -.055)], (.014, .036, .042, .036, .012), LASH, 0, s=-1, bone='eye.R', off=.01, dome=.008, n=22)
    f.stroke([(.1, -.02), (.15, .0)], (.02, .004), LASH, 0, s=-1, bone='eye.R', off=.012, n=5); return f
def dense(w, n=40):
    """a smooth closed outline through points"""
    m = len(w); out = []
    for i in range(n):
        u = i / n * m; k = int(u); t = u - k; a, b, c, d = (w[(k + j - 1) % m] for j in range(4)); out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)

# ------------------------------------------------------------------ brows (v is measured from the middle of the eye)
def brow(f, pts, w, dome=.012, shade=-.12): two(lambda s, b: f.stroke([(u, v + .02) for u, v in pts], w, 'hair', shade, 'stubble', s=s, dome=dome, off=.004, n=14))
@face
def brows_soft(P): f = Face(P); brow(f, [(-.085, .185), (-.02, .215), (.05, .212), (.115, .17)], (.026, .042, .038, .012)); return f
@face
def brows_straight(P): f = Face(P); brow(f, [(-.1, .19), (0, .198), (.115, .19)], (.034, .042, .026)); return f
@face
def brows_bold(P): f = Face(P); brow(f, [(-.11, .182), (-.02, .212), (.06, .214), (.14, .17)], (.05, .07, .062, .02), .018); return f
@face
def brows_arched(P): f = Face(P); brow(f, [(-.09, .172), (-.02, .212), (.055, .238), (.13, .175)], (.03, .038, .032, .008)); return f
@face
def brows_thin(P): f = Face(P); brow(f, [(-.09, .185), (0, .215), (.115, .18)], (.014, .02, .008), .008); return f
@face
def brows_fierce(P): f = Face(P); brow(f, [(-.11, .142), (-.02, .185), (.06, .225), (.14, .222)], (.044, .054, .048, .014), .015); return f
@face
def brows_worried(P): f = Face(P); brow(f, [(-.1, .225), (-.02, .218), (.06, .192), (.12, .155)], (.026, .04, .034, .012)); return f
@face
def brows_slit(P):
    f = Face(P)
    def b_(s, b):
        q = lambda pts, w: f.stroke([(u, v + .02) for u, v in pts], w, 'hair', -.12, 'stubble', s=s, dome=.014, off=.004, n=10)
        if s > 0: q([(-.1, .185), (-.02, .212), (.045, .213)], (.034, .05, .044)); q([(.075, .206), (.105, .192), (.13, .172)], (.036, .028, .012))
        else: q([(-.1, .185), (-.02, .212), (.06, .21), (.13, .172)], (.034, .05, .042, .012))
    two(b_); return f

# ------------------------------------------------------------------ mouths (v is measured from the middle of the head)
M = (0, -.232); LIP = 'skin>#5a1420:0.72'
def curve_mouth(f, pts, w=(.01, .026, .028, .026, .01)): return f.stroke(pts, w, LIP, 0, at=M, off=.006, dome=.004, n=18)
def open_mouth(f, poly, teeth=.0, tongue=True):
    poly = dense(np.asarray(poly, float)); f.fill(poly * 1.0 + 0, LIP, 0, at=M, off=.005); inn = poly.mean(0) + (poly - poly.mean(0)) * [.88, .84]; c = inn.mean(0); f.fill(inn, '#5c1822', 0, at=M, off=.009, c=c)
    if tongue: q = oval(.06, .036, c=(0, poly[:, 1].min() + .02)); f.fill(clip(q, inn, (0, poly[:, 1].min() + .025), .96), '#e8707a', 0, at=M, off=.0125, c=(0, poly[:, 1].min() + .025))
    if teeth: y1 = inn[:, 1].max(); t = np.array([(-.09, y1 + .01), (.09, y1 + .01), (.08, y1 - teeth), (-.08, y1 - teeth)]); c = (0, y1 - teeth * .6); f.fill(clip(dense_line(t), inn, c, .97), '#ffffff', 0, at=M, off=.0155, c=c)
def dense_line(p, n=40): p = np.asarray(p, float); q = np.r_[p, p[:1]]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; u = np.linspace(0, s[-1], n, endpoint=False); return np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])]
@face
def mouth_smile(P): f = Face(P); curve_mouth(f, [(-.075, .018), (-.04, -.012), (0, -.022), (.04, -.012), (.075, .018)]); return f
@face
def mouth_grin(P): f = Face(P); open_mouth(f, [(-.1, .03), (-.05, .02), (0, .016), (.05, .02), (.1, .03), (.08, -.022), (.04, -.05), (0, -.056), (-.04, -.05), (-.08, -.022)], teeth=.034); return f
@face
def mouth_laugh(P): f = Face(P); open_mouth(f, [(-.1, .035), (-.05, .032), (0, .03), (.05, .032), (.1, .035), (.09, -.03), (.05, -.082), (0, -.098), (-.05, -.082), (-.09, -.03)], teeth=.024); return f
@face
def mouth_smirk(P): f = Face(P); curve_mouth(f, [(-.06, -.012), (-.02, -.016), (.03, -.008), (.07, .016), (.088, .034)], (.01, .024, .028, .026, .012)); return f
@face
def mouth_neutral(P): f = Face(P); curve_mouth(f, [(-.055, -.004), (0, -.0), (.055, -.004)], (.012, .026, .012)); return f
@face
def mouth_cat(P): f = Face(P); curve_mouth(f, [(-.085, .012), (-.06, -.016), (-.03, -.014), (0, .016), (.03, -.014), (.06, -.016), (.085, .012)], (.01, .024, .024, .022, .024, .024, .01)); return f
@face
def mouth_tongue(P): f = Face(P); f.fill(oval(.036, .044, c=(.02, -.05), p=2.4), '#c8505e', 0, at=M, off=.004); f.fill(oval(.03, .038, c=(.02, -.046), p=2.4), '#f0828c', 0, at=M, off=.008, dome=.012); curve_mouth(f, [(-.075, .016), (-.04, -.012), (0, -.02), (.04, -.012), (.075, .016)]); return f
@face
def mouth_fang(P): f = Face(P); f.fill(np.array([(.018, -.012), (.068, .004), (.047, -.075)]), '#ffffff', 0, at=M, off=.006, rings=1); curve_mouth(f, [(-.075, .018), (-.04, -.012), (0, -.022), (.04, -.012), (.075, .018)]); return f
@face
def mouth_lips(P):
    f = Face(P); c = 'skin>#c0303e:0.5'; f.fill(dense(np.array([(-.068, .004), (-.03, .024), (0, .014), (.03, .024), (.068, .004), (.03, -.004), (-.03, -.004)])), c, -.06, at=M, off=.005, dome=.012, c=(0, .008)); f.fill(dense(np.array([(-.062, -.002), (0, -.006), (.062, -.002), (.035, -.034), (0, -.042), (-.035, -.034)])), c, .05, at=M, off=.005, dome=.016, c=(0, -.02)); f.stroke([(-.068, .004), (-.03, -.003), (0, -.007), (.03, -.003), (.068, .004)], (.004, .011, .012, .011, .004), LIP, -.2, at=M, off=.02, n=14); return f
@face
def mouth_oh(P): f = Face(P); f.fill(oval(.038, .05), LIP, 0, at=M, off=.005); f.fill(oval(.027, .037), '#5c1822', 0, at=M, off=.009); return f
@face
def mouth_frown(P): f = Face(P); curve_mouth(f, [(-.06, -.028), (-.03, -.004), (0, .002), (.03, -.004), (.06, -.028)], (.01, .024, .026, .024, .01)); return f

# ------------------------------------------------------------------ freckles and marks
CH = (.36, -.2)
def blush(f, k=.3, r=(.085, .05)): two(lambda s, b: (f.fill(oval(*r), 'skin>#d8485a:%.2f' % (k * .5), 0, 'human', s=s, at=CH, off=.0035), f.fill(oval(r[0] * .68, r[1] * .66), 'skin>#d8485a:%.2f' % (k * .85), 0, 'human', s=s, at=CH, off=.0055)))
@face
def marks_blush(P): f = Face(P); blush(f); return f
@face
def marks_rosy(P): f = Face(P); blush(f, .66, (.105, .066)); f.fill(oval(.04, .026), 'skin>#d8485a:0.34', 0, 'human', at=(0, -.115), off=.005); return f
@face
def marks_freckles(P):
    f = Face(P); blush(f, .24); r = random.Random(5)
    for s in (1, -1):
        for (u, v, z) in [(-.09, .035, .013), (-.055, .005, .016), (-.02, .042, .012), (.0, -.012, .016), (.035, .03, .014), (.06, -.005, .012), (-.08, -.03, .012), (.02, -.045, .012), (-.035, -.05, .013)]: f.fill(oval(z * .92, z * .86, 9, c=(u * 1.35 + r.uniform(-.012, .012), v * 1.25 + r.uniform(-.008, .008))), 'skin>#7a3a1a:0.42', 0, 'human', s=s, at=CH, off=.0075, rings=1)
    for u, v in ((-.03, .0), (.02, .02), (.045, -.012), (-.06, .018)): f.fill(oval(.011, .01, 9, c=(u, v)), 'skin>#7a3a1a:0.42', 0, 'human', at=(0, -.02), off=.008, rings=1)
    return f
@face
def marks_beauty(P): f = Face(P); blush(f, .26); f.fill(oval(.017, .017, 12), '#3a2420', 0, at=(.2, -.27), off=.008, dome=.006); return f
@face
def marks_scar(P):
    f = Face(P); blush(f, .24); f.stroke([(-.03, .29), (0, .12)], (.004, .02, .02, .008), 'skin>#fff0ea:0.45', 0, 'human', s=-1, off=.0065, n=8); f.stroke([(.012, -.16), (.03, -.27)], (.02, .022, .004), 'skin>#fff0ea:0.45', 0, 'human', s=-1, off=.0065, n=8); return f
@face
def marks_plaster(P):
    f = Face(P); blush(f, .26); a = D(-18); R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); at = (-.02, -.055)
    f.fill(oval(.1, .036, p=5) @ R.T, '#f0c89a', 0, 'cloth', at=at, off=.008, dome=.006); f.fill(oval(.036, .03, p=5) @ R.T, '#fbe6c8', 0, 'cloth', at=at, off=.013, dome=.007); return f
@face
def marks_vitiligo(P):
    f = Face(P); blush(f, .24); c = 'skin>#fff1e6:0.62'
    f.fill(dense(np.array([(-.13, .03), (-.05, .19), (.06, .17), (.15, .05), (.12, -.1), (.02, -.165), (-.09, -.15), (-.15, -.06)]) * 1.12), c, 0, 'human', off=.0032, s=1); f.fill(dense(np.array([(-.09, .02), (-.03, .055), (.05, .04), (.1, .0), (.05, -.05), (-.04, -.055)])), c, 0, 'human', at=(-.03, -.285), off=.0032); f.fill(dense(np.array([(-.06, .0), (-.01, .06), (.05, .03), (.06, -.04), (0, -.06)])), c, 0, 'human', s=-1, at=(.4, .16), off=.0032); return f
@face
def marks_warpaint(P):
    f = Face(P); two(lambda s, b: [f.stroke([(-.1, .035 - .05 * k), (.0, .02 - .05 * k), (.1, .035 - .05 * k)], (.012, .028, .012), 'marks.main', 0, 'cloth', s=s, at=(.36, -.17), off=.006 + .001 * k, n=10) for k in range(2)]); return f
@face
def marks_whiskers(P):
    f = Face(P); f.fill(dense(np.array([(-.045, .02), (0, .03), (.045, .02), (.02, -.018), (0, -.028), (-.02, -.018)])), 'marks.main', 0, 'gloss', at=(0, -.105), off=.006, dome=.014)
    two(lambda s, b: [f.stroke([(-.06, .0 - .045 * k + .01 * k), (.02, .012 - .05 * k), (.1, .02 - .065 * k)], (.006, .018, .006), 'marks.main', 0, s=s, at=(.38, -.14), off=.007, n=8) for k in range(3)]); return f
@face
def marks_shadow(P):                                          # eye shadow and a small wing
    f = Face(P); blush(f, .5); two(lambda s, b: (f.fill(dense(np.array([(-.12, .05), (-.08, .15), (0, .195), (.09, .175), (.17, .1), (.12, .03), (0, .06)])), 'marks.main', 0, 'gloss', s=s, off=.0042, c=(0, .1)), f.stroke([(.09, .03), (.13, .055), (.18, .095)], (.026, .02, .004), LASH, 0, s=s, off=.009, n=7))); return f
@face
def marks_stars(P):
    f = Face(P); blush(f, .24)
    for u, v, r_ in ((.0, .02, .036), (.07, -.03, .024), (-.06, -.035, .02)): two(lambda s, b, u=u, v=v, r_=r_: f.fill(star(r_, .45, 5, c=(u, v)), 'marks.main', 0, 'gloss', s=s, at=(.37, -.17), off=.008, rings=1))
    return f

# ------------------------------------------------------------------ beards
def jaw(up=1.52, width=62, mouth=True, low=2.62, soft=8):
    """the part of the face a beard covers: from the ears round the jaw. up: how high it starts on the cheeks"""
    def f(th, ph):
        a = np.abs(away(ph, FRONT)); top = np.interp(a, [0, D(16), D(30), D(48), D(66), D(80)], [2.02, 1.99, 1.9, 1.78, up + .05, up - .12]); d = np.maximum((top - th) * .58, (a - D(width + 14)) * .5); d = np.maximum(d, (th - low) * .6)
        if mouth: m = np.sqrt((a / D(13.5)) ** 2 + ((th - 1.975) / .115) ** 2) - 1; d = np.maximum(d, -m * .1)
        return d
    return f
def beard(P, region, vol=.05, tris=2600, feel='hair', groove=(26, .012), edge=.09, **o):
    h = Hair(P, tris=tris, feel=feel, res=.03); h.own = 'beard'
    def f(Q):
        _, th, ph = polar(Q); d = HEAD.field(Q); r = region(th, ph); v = vol(th, ph) if callable(vol) else vol; v = .01 + v * smooth01(-r / edge) - groove[1] * (1 - np.abs(np.sin(groove[0] * ph / 2)) ** .7) * smooth01(-r / .05); return smax(d - v, r, .02), np.zeros(len(Q))
    return h.add(f, HC - HS - .3, HC + HS + .3, .02, -1)
def tash(h, shade): both_(lambda s: h.on([(1.85, FRONT + s * D(1), .05), (1.862, FRONT + s * D(9), .06), (1.93, FRONT + s * D(19), .05), (2.08, FRONT + s * D(23), .045)], .04, .034, shade=shade, belly=.3))
@face
def beard_stubble(P): return beard(P, jaw(), .0, 1500, 'stubble', (1, 0))
@face
def beard_short(P): return beard(P, jaw(), .045)
@face
def beard_full(P):
    h = beard(P, jaw(1.48), lambda th, ph: .07 + .05 * smooth01((th - 2.0) / .5) * smooth01(np.sin(ph)), 3400)
    for i, a in enumerate(spread_(-46, 46, 7)): ph = FRONT + D(a); h.on([(2.1 if abs(a) < 20 else 2.0, ph, .06), (2.3, ph, .13), (2.52, ph, .13), (2.68, ph, .1)], .1, .05, shade=[-1, 0, 1][i % 3], belly=.4, tip=.1)
    tash(h, 0); return h
def spread_(a, b, n): return [lerp(a, b, i / (n - 1)) for i in range(n)]
def both_(f): f(1); f(-1)
@face
def beard_moustache(P):
    h = Hair(P, tris=1100, res=.022); both_(lambda s: h.on([(1.845, FRONT, .045), (1.858, FRONT + s * D(8), .065), (1.925, FRONT + s * D(20), .045)], .055, .042, shade=-1, root=.8, belly=.35, tip=.1)); return h
@face
def beard_handlebar(P):
    h = Hair(P, tris=1500, res=.022); both_(lambda s: h.on([(1.845, FRONT, .045), (1.865, FRONT + s * D(8), .065), (1.94, FRONT + s * D(18), .06), (1.93, FRONT + s * D(28), .065), (1.82, FRONT + s * D(31), .08)], .05, .04, shade=-1, root=.8, belly=.3, tip=.08)); return h
@face
def beard_goatee(P):
    h = Hair(P, tris=1700, res=.026); both_(lambda s: h.on([(1.85, FRONT, .035), (1.865, FRONT + s * D(9), .045), (1.97, FRONT + s * D(18.5), .04), (2.12, FRONT + s * D(13), .045)], .034, .026, shade=-1, root=.8, belly=.4, tip=.5))
    for s in (-1, 0, 1): h.on([(2.09, FRONT + s * D(6), .02), (2.3, FRONT + s * D(6), .07), (2.52, FRONT + s * D(3), .1)], .055, .045, shade=0 if s else 1, belly=.35, tip=.05)
    return h
@face
def beard_chops(P):
    r = jaw(1.45); return beard(P, lambda th, ph: np.maximum(r(th, ph), (D(30) - np.abs(away(ph, FRONT))) * .45), .07, 2400)
@face
def beard_long(P):
    h = beard(P, jaw(1.48), .07, 4200)
    for i, a in enumerate(spread_(-42, 42, 8)): ph = FRONT + D(a); x = math.sin(D(a)); h.lock([head(2.1 if abs(a) < 20 else 2.0, ph, .05), head(2.28, ph, .11), np.array([-x * -.36, 1.42, .47 - .1 * abs(x)]), np.array([x * .2, 1.24 - .0 * abs(x), .5]), np.array([x * .07, 1.08 + .1 * abs(x), .47])], .095, .055, shade=[-1, 0, 1][i % 3], belly=.4, tip=.06, bone='head')
    tash(h, 0); return h
@face
def beard_braided(P):
    h = beard(P, jaw(1.48), .06, 4200); both_(lambda s: (h.lock([head(2.05, FRONT + s * D(14), .06), head(2.35, FRONT + s * D(13), .1), np.array([s * .13, 1.5, .5])], .1, .06, shade=0, tip=.6), h.braid([np.array([s * .13, 1.54, .48]), np.array([s * .15, 1.38, .5]), np.array([s * .15, 1.18, .48])], .055, .8, tail=.04), h.bead((s * .15, 1.17, .48), (.05, .035, .05), mat='metal'), h.lock([np.array([s * .15, 1.16, .48]), np.array([s * .15, 1.06, .47])], .045, .04, shade=1, root=.9)))
    tash(h, 1); return h
