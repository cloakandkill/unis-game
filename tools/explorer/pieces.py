"""
EPIC — outfit pieces made of clay: glasses, masks, shoes, trousers (docs/OUTFITS.md, "Add a new shape").

One function each, named like the part in OUTFITS.parts (js/data.js). The older pieces are in tools/blender/make_outfits.py;
a piece here takes the place of one with the same name there. Colours: 'main', 'trim', 'detail' or '#hex'.

    m.clay(field, lo, hi, 'main', paint=[('trim', fn)])   a soft shape from a distance function; paint: crisp colour where fn(P) < 0
    m.rod([points], r, 'trim')                            a tube through points
    m.ball(c, r, 'detail')                                a bead, a button
    m.plate(outline, place, 'detail')                     a flat, slightly domed shape (a lens); place(x, y) -> where it sits
    m.flat.fill / m.flat.stroke                           paint lying on the skin (tools/explorer/face.py)
Places on the face: skin(x, y, off) and front(x, y, off). x = left/right, y = up from the middle of the head; the eyes are at
x = +-.25, y = -.06 and about .13 wide and .16 high to each side, the mouth is at y = -.2.
"""
from face import *
from sculpt import grid_sphere, f_box, f_cyl, f_cone, tube
from hairkit import no_bubbles, tidy
PIECES = {}
def piece(f): PIECES[f.__name__] = f; return f

def egg_z(x, y): return HS[2] * np.sqrt(np.maximum(.0, 1 - (np.asarray(x) / HS[0]) ** 2 - (np.asarray(y) / HS[1]) ** 2))
def skin(x, y, off=0.):
    """a point on the face, seen from the front"""
    P = np.array([[x, HC[1] + y, max(.03, float(egg_z(x, y)))]]); N = norm_rows((P - HC) / HS ** 2); return on_skin(P, N, off)[0]
def front(x, y, off=0.): return np.array([x, HC[1] + y, .675 - .5 * x * x + off])          # just in front of the face: where glasses sit
def decal(x, y):
    """for stickers: place(u, v, off) lies flat on the cheek at (x, y), without being stretched"""
    c = skin(x, y); n = norm((c - HC) / HS ** 2); t = norm(np.cross([0, 1, 0], n)); b = np.cross(n, t)
    def place(u, v, off=0.): q = (c + t * u + b * v)[None]; return on_skin(q, n[None], off)[0]
    return place
def outside(pts, off):
    """pushes points out until they are off above the skin"""
    P = np.array(pts, float); N = norm_rows((P - HC) / HS ** 2)
    for _ in range(6): P = P + N * np.maximum(0, off - HEAD.field(P))[:, None]
    return P

class Make:
    def __init__(m, P, slot, feel): m.see = None; m.P, m.own, m.feel, m.out, m.flat = P, slot, feel, [], Face(P)
    def slot(m, src, shade=0., mat=None):
        i = ('main', 'trim', 'detail').index(src) if src in ('main', 'trim', 'detail') else None
        return m.P.slots(src if i is None else m.own + '.' + src, shade, mat or (m.feel[i] if i is not None else 'human' if src == 'skin' else 'skin'))
    def bones(m, V, bone):
        """bone: a name, or fn(points) -> [(name, share), ...] with one share per point"""
        if isinstance(bone, str): return rigid(bone, len(V))
        L = bone(V); J = np.zeros((len(V), 4), int); W = np.zeros((len(V), 4))
        for i, (b, w) in enumerate(L[:4]): J[:, i] = BI[b]; W[:, i] = w
        return J, W / np.maximum(1e-9, W.sum(1))[:, None]
    def put(m, V, F, N, src, shade=0., bone='head', mat=None, paint=(), kind='solid', shadow=None):
        V, F, N = np.asarray(V, float), np.asarray(F), np.asarray(N, float); a = m.slot(src, shade, mat); A = np.full(len(V), a); B, E = A.copy(), np.full(len(V), 1.)
        for p in paint:
            b = m.slot(p[0], p[2] if len(p) > 2 else 0., p[3] if len(p) > 3 else None); d = p[1](V); near = np.abs(d) < E; B = np.where(near, np.where(d < 0, A, b), B); A = np.where(d < 0, b, A); E = np.minimum(E, np.abs(d))
        V, F, N, A, B, E = tidy_pairs(V, F, N, A, B, E) if paint else (V, F, N, A, B, E); A, B, E = ranked(A, B, E); J, W = m.bones(V, bone)
        O = np.ones(len(V)) if kind != 'solid' else .15 + .85 * shade_of(V, N, (lambda Q: np.minimum(shadow(Q), body_field(Q))) if shadow else body_field, .8); m.out.append(part(V, F, N, A, B, E, J, W, O, kind)); return m
    def clay(m, field, lo, hi, src, shade=0., res=.02, tris=1200, **o):
        V, F = polygonise(field, np.asarray(lo, float), np.asarray(hi, float), res)
        if len(F) > tris: V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - tris / len(F), agg=3); V = V.astype(float)
        for _ in range(2): V = V - grad(field, V) * np.clip(field(V), -.02, .02)[:, None]
        F = orient(V, F, field); V, F = no_bubbles(V, F); return m.put(V, F, grad(field, V, .008), src, shade, shadow=field, **o)
    def rod(m, pts, r, src, shade=0., n=8, samples=None, closed=False, flat=1., up=None, **o):
        V, F = tube(pts, r, n, samples, flat, closed, up); V, F = np.asarray(V, float), np.asarray(F); return m.put(V, F, smooth_normals(V, F), src, shade, **o)
    def ball(m, c, r, src, shade=0., n=3, p=2., **o):
        V, F = grid_sphere(n, p); r = np.array([r] * 3) if np.isscalar(r) else np.asarray(r, float); return m.put(V * r + np.asarray(c, float), F, norm_rows(V / r), src, shade, **o)
    def plate(m, poly, place, src, shade=0., dome=.03, thick=.012, rings=3, paint2=None, **o):
        """poly: the outline (x, y) seen from the front. paint2: like paint, but fn gets the flat (x, y)"""
        poly = np.asarray(poly, float); c = poly.mean(0); n = len(poly); U = [c]; H = [dome]
        for k in range(1, rings + 1): u = k / rings; U += list(c + (poly - c) * u); H += [dome * (1 - u * u)] * n
        U = np.array(U); F = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)]
        for k in range(rings - 1): a, b = 1 + k * n, 1 + (k + 1) * n; F += [t for j in range(n) for t in ((a + j, b + j, b + (j + 1) % n), (a + j, b + (j + 1) % n, a + (j + 1) % n))]
        V1 = np.array([place(x, y, h) for (x, y), h in zip(U, H)]); V2 = np.array([place(x, y, -thick) for x, y in U]); k = len(U); F = np.array(F); e = 1 + (rings - 1) * n
        R = [t for j in range(n) for t in ((e + j, e + j + k, e + (j + 1) % n + k), (e + j, e + (j + 1) % n + k, e + (j + 1) % n))]; V = np.r_[V1, V2]; F = np.r_[F, F[:, ::-1] + k, R]
        fn = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); up = np.asarray(place(*c, .02), float) - np.asarray(place(*c, 0.), float); F = F[:, ::-1] if fn @ up < 0 else F; UU = np.r_[U, U]
        if paint2: o['paint'] = [(p[0], (lambda V_, f=p[1]: f(UU[:, 0], UU[:, 1])), *p[2:]) for p in paint2]
        return m.put(V, F, smooth_normals(V, F), src, shade, **o)
    def build(m):
        L = m.out + m.flat.out; R = {k: join([x for x in L if x['kind'] == k]) for k in ('solid', 'glow', 'sheer') if any(x['kind'] == k for x in L)}
        if 'sheer' in R and m.see is not None: R['sheer']['see'] = m.see          # how much of the glass you see: 0 = nothing, 1 = solid
        return R

# ======================================================================
# GLASSES, MASKS AND PAINT
# ======================================================================
def ears(m, r, src, x=.44, y=.03, shade=0., **o):
    """the two arms of a pair of glasses: back over the ears and down behind them"""
    for s in (1, -1): m.rod(np.r_[[front(s * x, y)], outside([(s * .59, HC[1] + y + .03, .33), (s * .66, HC[1] + .115, .06), (s * .70, HC[1] + .1, -.08), (s * .69, HC[1] + .0, -.16)], r + .012)], r, src, shade, samples=18, **o)
def shine(m, cx, cy, h=.07, off=.03, k=1.):
    """two slanted streaks of light on a lens"""
    for dx, w in ((-.045, .021), (.0, .008)): m.plate(np.array([(dx - .045 * k - w, -h), (dx - .045 * k + w, -h), (dx + .045 * k + w, h), (dx + .045 * k - w, h)]) + [cx, cy], lambda x, y, q: front(x, y, off + q), '#ffffff', dome=.002, thick=.004, rings=1, mat='skin')
def glasses(m, shape, tube_r, src='main', lens=None, dome=.03, bridge=.03, arm=.44, light=True, kind='solid', arms=True, rim_shade=0.):
    for s in (1, -1):
        O = np.asarray(shape, float) * [s, 1] + [s * EYE[0], EYE[1]]; m.rod([front(x, y) for x, y in O], tube_r, src, rim_shade, closed=True, samples=max(40, len(O) * 2))
        if lens: m.plate(O, front, lens, dome=dome, kind=kind, mat='gloss'); shine(m, s * EYE[0] - .03, EYE[1] + .02, .075, dome * .8 + .004) if light else None
    w = np.asarray(shape)[:, 0].min() + EYE[0]; m.rod([front(w - .004, bridge - .03), front(w * .5, bridge + .012, .02), front(0, bridge + .02, .025), front(-w * .5, bridge + .012, .02), front(-w + .004, bridge - .03)], tube_r * .9, src, rim_shade, samples=14)
    if arms: ears(m, tube_r * .85, src, arm)
@piece
def face_glasses(P):                                          # big round reading glasses with a little shine on the glass
    m = Make(P, 'face', ('metal', 'metal', 'metal')); glasses(m, oval(.183, .185), .021)
    for s in (1, -1): m.rod([front(s * EYE[0] + a, EYE[1] + b, .02) for a, b in ((-.128, .03), (-.1, .09), (-.05, .128))], lambda t: .009 * math.sin(pi * min(1, max(0, t))) ** .5 + .001, '#ffffff', n=5, samples=8)
    return m
@piece
def face_shades(P):                                           # night shades: wide dark lenses, flat along the top
    a = np.linspace(0, tau, 36, endpoint=False); sh = np.c_[.198 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .72, np.where(np.sin(a) > 0, .115 * np.abs(np.sin(a)) ** .55, -.175 * np.abs(np.sin(a)) ** .85) + .015]
    m = Make(P, 'face', ('gloss', 'gloss', 'gloss')); glasses(m, sh, .024, lens='detail', dome=.045, bridge=.055, arm=.45)
    for s in (1, -1): m.ball(front(s * .462, .062, .004), (.02, .014, .014), 'trim')
    return m
def rounded(poly, r=.25, n=4):
    """cuts the corners of an outline"""
    P = np.asarray(poly, float); out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; p, q = b + (a - b) * r, b + (c - b) * r
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return np.array(out)
@piece
def face_starshades(P):                                       # star shades: two big stars with a light on the tips
    m = Make(P, 'face', ('metal', 'gloss', 'gloss')); st = rounded(star(.242, .56, 5), .22); st = st * [1, 1] + [0, .012]; glasses(m, st, .022, lens='detail', dome=.04, bridge=.0, arm=.46)
    for s in (1, -1):
        for q in range(5): a = pi / 2 + tau * q / 5; m.ball(front(s * (EYE[0] + math.cos(a) * .232), EYE[1] + .012 + math.sin(a) * .232, .014), .021, 'trim', n=2, kind='glow' if q % 2 == 0 else 'solid')
    return m
def blocks(m, cells, px, place, depth, bone='head'):
    """square blocks: {(column, row): (colour, shade)}. Only the sides you can see are built"""
    by = {}
    for (i, j), col in cells.items(): by.setdefault(col, {})[(i, j)] = 1
    for (src, sh), own in by.items():
        V, F, N = [], [], []
        def quad(p, nn): k = len(V); V.extend(p); N.extend([nn] * 4); F.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])
        for i, j in own:
            x0, x1, y0, y1 = (i - .5) * px, (i + .5) * px, (j - .5) * px, (j + .5) * px; q = [place(x, y) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; b = [v - [0, 0, depth] for v in q]; nz = norm(np.cross(q[1] - q[0], q[3] - q[0])); quad(q, nz); quad(b[::-1], -nz)
            for (di, dj), (u, v), nn in (((0, -1), (0, 1), (0, -1, 0)), ((1, 0), (1, 2), (1, 0, 0)), ((0, 1), (2, 3), (0, 1, 0)), ((-1, 0), (3, 0), (-1, 0, 0))):
                if (i + di, j + dj) not in cells: quad([q[v], q[u], b[u], b[v]], np.array(nn, float))
        V, F, N = np.array(V), np.array(F), np.array(N); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (fn * N[F[:, 0]]).sum(1) < 0; F[bad] = F[bad][:, ::-1]; m.put(V, F, N, src, sh, bone, 'pixel')
@piece
def face_pixelshades(P):                                      # pixel shades: made of square blocks
    m = Make(P, 'face', ('pixel', 'pixel', 'pixel')); px = .066; rows = {1: range(-7, 8), 0: [i for i in range(-7, 8) if i], -1: [i for i in range(-7, 8) if 1 < abs(i) < 7], -2: [i for i in range(-7, 8) if 2 < abs(i) < 6]}; cells = {(i, j): ('main', 0.) for j, r in rows.items() for i in r}
    for i, j in ((-6, 0), (-5, -1), (2, 0), (3, -1)): cells[(i, j)] = ('detail', 0.)
    for i, j in ((-4, 0), (-3, -1), (4, 0), (5, -1)): cells[(i, j)] = ('main', .3)
    for i in range(-7, 8): cells[(i, 1)] = ('trim', 0.)
    blocks(m, cells, px, lambda x, y: front(round(x / px * 2) / 2 * px, y - .035, .02), .05)
    for s in (1, -1): m.rod(np.r_[[front(s * .48, .03, -.005)], outside([(s * .60, HC[1] + .05, .33), (s * .67, HC[1] + .09, .06), (s * .70, HC[1] + .07, -.1)], .035)], .032, 'main', n=4, samples=10)
    return m
@piece
def face_monocle(P):                                          # one round lens you can see the eye through, on a chain that hooks behind the ear
    m = Make(P, 'face', ('metal', 'metal', 'gloss')); c = np.array([-EYE[0], EYE[1]]); O = oval(.19, .19, 40); m.rod([front(*(c + o)) for o in O], .026, 'main', closed=True, samples=60); m.rod([front(*(c + o * .9), .014) for o in O], .008, 'main', .25, n=5, closed=True, samples=44)
    m.plate(O * .93 + c, front, 'detail', .1, dome=.035, kind='sheer'); m.see = .34; shine(m, c[0] - .055, c[1] + .06, .045, .034)
    e = c + [-.186, -.06]; path = np.r_[[front(*e)], outside([(-.52, HC[1] - .22, .42), (-.6, HC[1] - .235, .25), (-.655, HC[1] - .17, .06), (-.69, HC[1] - .03, -.1), (-.67, HC[1] + .09, -.12)], .02)]; C = curve(path, 19)
    for i, q in enumerate(C): m.ball(q, (.017, .017, .017), 'trim', 0 if i % 2 else .15, n=2)
    m.ball(front(*e, .004), .03, 'main'); return m
@piece
def face_visor(P):                                            # arena: one curved pane of tinted glass across both eyes, a bright rim along the top, a pod over each ear
    m = Make(P, 'face', ('metal', 'gloss', 'gloss')); X = np.linspace(-1, 1, 25); W = .53; up = lambda x: .115 + .03 * abs(x) ** 2; lo = lambda x: -.245 + .15 * abs(x) ** 2.2 + .05 * math.exp(-(x / .12) ** 2)
    def place(x, y, q=0.): z = .7 - .62 * x * x + q; return np.array([x, HC[1] + y, z])
    O = np.array([(x * W, up(x)) for x in X] + [(x * W, lo(x)) for x in X[::-1]]); m.plate(O, place, 'detail', dome=.01, thick=.012, rings=4, kind='sheer', mat='gloss'); m.see = .5
    m.rod([place(x * W, up(x) + .004, .004) for x in X], .03, 'main', n=8, samples=40, flat=.8); m.rod([place(x * W, lo(x), .002) for x in X], .011, 'main', -.1, n=6, samples=40)
    m.rod([place(x * .3, up(x * .57) + .012, .03) for x in np.linspace(-1, 1, 9)], .011, 'trim', n=6, samples=16, kind='glow')
    for s in (1, -1):
        m.rod(np.r_[[place(s * W, .1)], outside([(s * .66, HC[1] + .12, .34), (s * .72, HC[1] + .1, .06)], .085)], .045, 'main', samples=12)
        m.ball((s * .725, HC[1] + .06, .0), (.06, .125, .125), 'main', -.1); m.ball((s * .776, HC[1] + .06, .0), (.02, .07, .07), 'trim', kind='glow')
    return m
@piece
def face_eyepatch(P):                                         # a leather patch with stitching, on one cord round the head
    m = Make(P, 'face', ('leather', 'leather', 'leather')); a = np.linspace(0, tau, 40, endpoint=False); O = np.c_[.178 * np.cos(a), np.where(np.sin(a) > 0, .165 * np.abs(np.sin(a)) ** .7, -.2 * np.abs(np.sin(a)) ** 1.05)]; x0, y0 = EYE
    def on(x, y, h): return skin(x, y, .035 + h)
    m.plate(O + EYE, on, 'main', dome=.05, thick=.02, rings=5); R = np.array([on(*(o * .8 + EYE), .05 * (1 - .64) + .004) for o in O])
    for i in range(0, 40, 2): m.rod([R[i], (R[i] + R[(i + 1) % 40]) / 2 + [0, 0, .004], R[(i + 1) % 40]], .0075, 'trim', .35, n=4, samples=3)
    e1 = norm(skin(*EYE) - HC); e2 = norm(np.array([-.8, .62, .1]) - e1 * (np.array([-.8, .62, .1]) @ e1)); m.rod(outside([HC + (e1 * math.cos(t) + e2 * math.sin(t)) * HS for t in np.linspace(.27, tau - .27, 40)], .02), .02, 'trim', samples=70); return m
@piece
def face_stickers(P):                                         # shiny star stickers on both cheeks
    m = Make(P, 'face', ('gloss', 'gloss', 'gloss'))
    for x, y, r, c, a in ((.385, -.27, .085, 'main', .2), (.50, -.15, .05, 'detail', -.2), (.27, -.345, .042, 'detail', .1), (-.395, -.26, .078, 'main', -.25), (-.505, -.13, .047, 'detail', .2), (-.29, -.35, .046, 'main', .3)):
        st = rounded(star(r, .5, 5, rot=a), .16, 3); at_ = decal(x, y); m.plate(st * 1.22, lambda u, v, h: at_(u, v, .006 + h), '#ffffff', dome=.003, thick=.004, rings=2); m.plate(st, lambda u, v, h: at_(u, v, .013 + h), c, dome=.012, thick=.004)
    return m
@piece
def face_stitches(P):                                         # stitched skin: down one temple and across the other cheek
    m = Make(P, 'face', ('skin', 'skin', 'skin'))
    for pts, n in (([(-.30, .40), (-.40, .24), (-.45, .06), (-.485, -.10)], 6), ([(.17, -.375), (.30, -.335), (.42, -.27), (.52, -.165)], 5)):
        m.flat.stroke(pts, (.006, .03, .03, .006), 'skin', -.3, 'human', at=(0, 0), off=.004); m.flat.stroke(pts, (.008, .015, .015, .008), 'face.main', 0, at=(0, 0), off=.012, dome=.008); C = curve([(p[0], p[1], 0) for p in pts], n * 2 + 1)[:, :2]
        for i in range(1, n * 2, 2): t = C[i + 1] - C[i - 1]; t = t / np.linalg.norm(t); w = np.array([-t[1], t[0]]) * .05; m.flat.stroke([C[i] - w + t * .008, C[i], C[i] + w - t * .008], (.013, .017, .013), 'face.trim', 0, at=(0, 0), off=.016, dome=.012, n=8)
    return m
@piece
def face_gills(P):                                            # gill slits on the cheeks, fins at the ears and a few scales
    m = Make(P, 'face', ('skin', 'scales', 'scales'))
    for s in (1, -1):
        for k in range(3):
            x = .375 + .068 * k; y = -.235 + .028 * k; pts = [(x - .012, y + .085), (x + .028, y), (x - .006, y - .095)]; m.flat.stroke(pts, (.012, .058, .012), 'skin', -.25, 'human', s=s, at=(0, 0), off=.004); m.flat.stroke(pts, (.008, .038, .008), 'face.main', 0, s=s, at=(0, 0), off=.010, dome=.014)
        for x, y, r in ((.30, .185, .036), (.385, .15, .042), (.455, .085, .038), (.43, .205, .03), (.36, .25, .028)): m.flat.fill(oval(r, r * .82, 14), 'face.trim', .0, 'scales', s=s, at=(x, y), off=.006, dome=.014)
        R = [(s * .66, HC[1] + .04, -.02)]; tips = [(.86, .27, -.16), (.95, .10, -.2), (.92, -.08, -.19), (.80, -.22, -.13)]; root = np.array(R[0])      # the fin: four spines with skin between them
        T = [np.array([s * a, HC[1] + b, c]) for a, b, c in tips]
        for t in T: m.rod([root, (root + t) / 2 + [0, .01, .02], t], lambda u: .024 * (1 - u) + .008, 'trim', -.05, samples=7)
        edge = [root + [0, .1, 0]]
        for i, t in enumerate(T): edge += [root + (t - root) * .93]; edge += [root + ((t + T[i + 1]) / 2 - root) * .74] if i < 3 else []
        edge += [root + [0, -.1, 0]]; E_ = np.array(edge); V = np.r_[[root], E_]; n = len(E_); F = [(0, i, i + 1) for i in range(1, n)]; nn = norm(np.cross(V[2] - V[0], V[5] - V[0])); V2 = np.r_[V + nn * .008, V - nn * .008]; F2 = np.r_[F, np.array(F)[:, ::-1] + len(V)]
        rim = [t for i in range(1, n) for t in ((i, i + len(V), i + 1 + len(V)), (i, i + 1 + len(V), i + 1))]; F2 = np.r_[F2, rim]; N = smooth_normals(V2, F2)
        if (N[2] @ nn) < 0: F2 = F2[:, ::-1]; N = -N
        m.put(V2, F2, N, 'main', .05)
    return m
@piece
def face_operamask(P):                                        # a domino over the brow and both eyes, swept up at the temples, edged in gold
    m = Make(P, 'face', ('cloth', 'metal', 'metal')); ex, ey = EYE
    top = lambda x: .205 + .05 * np.exp(-((x - .3) / .16) ** 2) + .30 * np.clip((x - .3) / .3, 0, 1.2) ** 1.7 - .06 * np.exp(-(x / .07) ** 2)
    bot = lambda x: -.165 - .115 * smooth01((x - .06) / .13) + .30 * np.clip((x - .3) / .3, 0, 1.2) ** 1.5
    def region(P_):
        x, y = np.abs(P_[:, 0]), P_[:, 1] - HC[1]; q = np.stack([(x - ex - .004) / .158, (y - ey) / .186], 1); k0 = np.sqrt((q * q).sum(1)); k1 = np.sqrt((q[:, 0] / .158) ** 2 + (q[:, 1] / .186) ** 2)
        eye_ = np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -.15); r = np.maximum(np.maximum(y - top(x), bot(x) - y) * .8, x - .605); return np.maximum(r, -eye_)
    def f(P_): return np.maximum(smax(region(P_), np.abs(HEAD.field(P_) - .05) - .018, .02), -P_[:, 2])
    m.clay(f, (-.75, 1.6, .0), (.75, 2.75, .85), 'main', res=.017, tris=4200, paint=[('trim', lambda V: -.03 - region(V))])
    for s in (1, -1):                                         # gold curls at the temples and a jewel between the eyes
        c = np.array([.415, .235]); C = [c + np.array([math.cos(a), math.sin(a)]) * (.075 * (1 - u * .8)) for u, a in ((u, 3.6 - u * 6.2) for u in np.linspace(0, 1, 16))]; m.rod([skin(s * x, y, .075) for x, y in C], lambda t: .013 * (1 - t * .4), 'trim', n=6, samples=26)
    m.ball(skin(0, .10, .075), (.032, .042, .02), 'detail', .15, mat='gloss'); m.rod(outside([HC + np.array([math.cos(a), .13, math.sin(a)]) * HS for a in np.linspace(pi / 2 + .98, pi / 2 + tau - .98, 24)], .018), .017, 'main', -.15, samples=44); return m

# ======================================================================
# SHOES (each one moves with its leg)
# ======================================================================
def ell(P, c, r): q = (P - np.asarray(c, float)) / np.asarray(r, float); k0 = np.sqrt((q * q).sum(1)); k1 = np.sqrt(((q / np.asarray(r, float)) ** 2).sum(1)); return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -np.min(r))
def cone(P, a, b, ra, rb): a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; u = np.clip((P - a) @ d / (d @ d), 0, 1); return np.linalg.norm(P - a - u[:, None] * d, axis=1) - (ra + (rb - ra) * u)
def seg2(x, y, a, b): d = (b[0] - a[0], b[1] - a[1]); u = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2), 0, 1); return np.hypot(x - a[0] - u * d[0], y - a[1] - u * d[1])
def feet(f):
    for s, b in ((1, 'leg.L'), (-1, 'leg.R')): f(s, s * .19, b)
def last(P, x, w=1., toe=.17, high=.105):
    """the shape of a foot in a shoe"""
    return smin(smin(ell(P, (x, .115, toe), (.125 * w, high, .15)), ell(P, (x, .13, -.03), (.118 * w, .125, .135)), .07), ell(P, (x, .15, .06), (.112 * w, .12, .14)), .06)
def sole(m, x, b, src='trim', shade=0., w=.148, l=.262, h=.04, z=.075, tris=420, **o):
    def f(P): d = ((np.abs((P[:, 0] - x) / w) ** 2.5 + np.abs((P[:, 2] - z) / l) ** 2.5) ** .4 - 1) * w; return smax(d, np.abs(P[:, 1] - h) - h, .022)
    return m.clay(f, (x - .22, -.05, -.28), (x + .22, h * 2 + .06, .42), src, shade, res=.02, tris=tris, bone=b, **o)
def laces(m, x, b, rows, src='#ffffff', r=.011):
    for z, y, w in rows:
        for t in (1, -1): m.rod([(x - w * t, y - .018, z - .02), (x, y + .012, z), (x + w * t, y - .012, z + .018)], r, src, n=5, samples=7, bone=b)
@piece
def shoes_sneakers(P):                                        # trainers: rubber sole and toe cap, two side stripes, laces, a padded collar
    m = Make(P, 'shoes', ('cloth', 'skin', 'skin'))
    def one(s, x, b):
        f = lambda P_: smax(smin(last(P_, x), cone(P_, (x, .14, -.01), (x, .205, -.015), .118, .118), .04), P_[:, 1] - .215, .02)
        stripe = lambda P_: np.maximum(np.minimum(seg2(P_[:, 2], P_[:, 1], (-.07, .215), (.075, .06)), seg2(P_[:, 2], P_[:, 1], (-.005, .225), (.14, .06))) - .017, .055 - np.abs(P_[:, 0] - x))
        cap = lambda P_: smax(.205 - P_[:, 2], P_[:, 1] - .15, .02); tab = lambda P_: np.maximum(P_[:, 2] + .115, np.abs(P_[:, 0] - x) - .05)
        m.clay(f, (x - .2, .0, -.24), (x + .2, .3, .38), 'main', res=.017, tris=1500, bone=b, paint=[('trim', cap), ('detail', lambda P_: np.minimum(stripe(P_), tab(P_)))])
        sole(m, x, b, 'trim', paint=[('detail', lambda P_: np.abs(P_[:, 1] - .055) - .008)]); m.rod([(x + .108 * math.cos(a), .212, -.015 + .108 * math.sin(a)) for a in np.linspace(0, tau, 14, endpoint=False)], .022, 'main', -.12, closed=True, samples=20, bone=b)
        laces(m, x, b, ((.115, .235, .058), (.155, .212, .062), (.195, .19, .062)), 'trim')
    feet(one); return m
def boot(m, x, b, top=.38, r=.158, w=1.08, mat_sole=-.22, tris=1700):
    f = lambda P_: smax(smin(last(P_, x, w, high=.115), cone(P_, (x, .14, -.01), (x, top, -.005), .14, r), .06), P_[:, 1] - top, .02)
    m.clay(f, (x - .24, .0, -.26), (x + .24, top + .08, .4), 'main', res=.019, tris=tris, bone=b, paint=[('main', lambda P_: np.maximum(np.abs(P_[:, 1] - .09 - .55 * np.maximum(0, .17 - P_[:, 2])) - .006, .1 - P_[:, 2]), -.3)])
    sole(m, x, b, 'trim', mat_sole, w=.162, l=.28, h=.042, paint=[('trim', lambda P_: np.maximum(.012 - np.abs((P_[:, 2] * 14) % 1 - .5) * .05, P_[:, 1] - .035), mat_sole - .15)]); return f
@piece
def shoes_boots(P):                                           # laced boots with a turned-down cuff and metal eyelets
    m = Make(P, 'shoes', ('leather', 'leather', 'metal'))
    def one(s, x, b):
        boot(m, x, b); m.rod([(x + .16 * math.cos(a), .362, -.005 + .16 * math.sin(a)) for a in np.linspace(0, tau, 14, endpoint=False)], .037, 'trim', closed=True, samples=22, bone=b)
        for i in range(4):
            y = .185 + i * .042; z = .185 - i * .012 if i else .2
            for t in (1, -1): m.ball((x + t * .062, y, z - .02), (.014, .014, .012), 'detail', n=2, bone=b)
            if i < 3:
                for t in (1, -1): m.rod([(x - t * .062, y, z - .008), (x, y + .021, z + .012), (x + t * .062, y + .042, z - .02)], .011, 'detail', -.12, n=5, samples=7, bone=b, mat='cloth')
    feet(one); return m
@piece
def shoes_ring(P):                                            # arena: tall soft boots, white sole, a stripe up the outside, laced to the top, a star at the ankle
    m = Make(P, 'shoes', ('leather', 'skin', 'gloss'))
    def one(s, x, b):
        f = lambda P_: smax(smin(last(P_, x, 1.02, high=.112), cone(P_, (x, .14, -.01), (x, .52, -.005), .132, .163), .06), P_[:, 1] - .52, .02)
        stripe = lambda P_: np.maximum(np.abs(P_[:, 2] + .015 - .03 * np.sin(P_[:, 1] * 6)) - .034, np.maximum(.09 - P_[:, 1], .03 - s * (P_[:, 0] - x)))
        tongue = lambda P_: np.maximum(np.abs(P_[:, 0] - x) - .05, np.maximum(.16 - P_[:, 1], .06 - P_[:, 2]))
        m.clay(f, (x - .24, .0, -.26), (x + .24, .6, .4), 'main', res=.019, tris=1900, bone=b, paint=[('trim', stripe), ('main', tongue, -.22)])
        sole(m, x, b, 'trim', w=.156, l=.272, paint=[('main', lambda P_: np.abs(P_[:, 1] - .05) - .01)])
        for y, r in ((.505, .163), (.465, .16)): m.rod([(x + r * math.cos(a), y, -.005 + r * math.sin(a)) for a in np.linspace(0, tau, 14, endpoint=False)], .023, 'detail' if y > .5 else 'trim', closed=True, samples=22, bone=b)
        for i in range(5):
            y = .2 + i * .056; z = (.185, .162, .158, .16, .163)[i]
            for t in (1, -1): m.rod([(x - t * .056, y - .02, z - .022), (x, y, z + .012), (x + t * .056, y + .02, z - .018)], .0115, 'trim', n=5, samples=7, bone=b, mat='cloth')
        A = np.array([math.cos(.1), 0, math.sin(.1)]); m.plate(star(.062, .48, 5), lambda u, v, q: np.array([x + s * (.146 + q), .31 + v, -.0 - s * u]), 'detail', dome=.012, thick=.02, bone=b)
    feet(one); return m
def fluff(m, c, r, thick, src, shade=0., bone='head', bumps=9, tris=900, sq=1.):
    """a fluffy band: a ring of soft tufts"""
    c = np.asarray(c, float)
    def f(P_): q = P_ - c; a = np.arctan2(q[:, 2] / sq, q[:, 0]); d = np.hypot(q[:, 0], q[:, 2] / sq) - r; y = q[:, 1]; w = np.sin(a * bumps + y * 14); return (np.hypot(d, y * .9) - thick * (1 + .16 * w + .1 * np.sin(a * (bumps * 2 + 1) - y * 22 + 1))) * .8
    k = r + thick * 1.5; return m.clay(f, c - [k, thick * 1.6, k * sq], c + [k, thick * 1.6, k * sq], src, shade, res=max(.018, thick * .28), tris=tris, bone=bone)
@piece
def shoes_furboots(P):                                        # warm boots with a thick fluffy top
    m = Make(P, 'shoes', ('leather', 'fur', 'leather'))
    def one(s, x, b):
        boot(m, x, b, .4, .162, 1.12); fluff(m, (x, .37, -.005), .158, .068, 'trim', 0, b); m.rod([(x + .152 * math.cos(a), .262, -.008 + .152 * math.sin(a)) for a in np.linspace(0, tau, 14, endpoint=False)], .018, 'detail', closed=True, samples=20, bone=b, flat=.6, up=(0, 1, 0)); m.ball((x + s * .158, .262, .03), .028, 'detail', .15, mat='metal', bone=b)
    feet(one); return m
@piece
def shoes_webbed(P):                                          # swamp feet: three long toes with webs between them and a frill at the ankle
    m = Make(P, 'shoes', ('scales', 'skin', 'scales'))
    def one(s, x, b):
        tips = [(x - .155, .045, .30), (x, .048, .385), (x + .155, .045, .30)]; heel = (x, .10, .0)
        toes = lambda P_: np.min([cone(P_, (x + (t[0] - x) * .25, .085, .08), t, .062, .043) for t in tips], 0)
        def web(P_): a = np.abs(P_[:, 0] - x); r = np.hypot((P_[:, 0] - x), P_[:, 2] - .02); lim = .30 + .055 * np.cos(a * 34); return smax(np.abs(P_[:, 1] - .035) - .017, np.maximum(r - lim, a - .06 - .42 * np.maximum(0, P_[:, 2] - .02)), .015)
        f = lambda P_: smin(smin(smin(toes(P_), ell(P_, heel, (.118, .1, .16)), .06), cone(P_, (x, .1, -.01), (x, .27, -.005), .112, .126), .05), web(P_), .018)
        m.clay(f, (x - .26, -.02, -.22), (x + .26, .36, .47), 'main', res=.019, tris=2200, bone=b, paint=[('trim', lambda P_: np.maximum(np.maximum(.028 - toes(P_), .1 - P_[:, 2]), P_[:, 1] - .075)), ('detail', lambda P_: .385 - np.hypot((P_[:, 0] - x) * 1.05, P_[:, 2] + .035) + .0)])
        for i in range(7): a = pi / 2 + (i - 3) * .82; o = np.array([math.cos(a), 0, math.sin(a)]); q = np.array([x, .20, -.005]) + o * .125; m.rod([q, q + o * .045 + [0, .05, 0], q + o * .10 + [0, .085, 0]], lambda t: .042 * (1 - t) + .006, 'trim', -.05 if i % 2 else 0, n=6, samples=6, bone=b)
    feet(one); return m

# ======================================================================
# TROUSERS
# ======================================================================
def hip_leg(V):
    """who moves each point of the trousers: the hips at the waist, a leg further down, both in between"""
    w = smooth01((.76 - V[:, 1]) / .24); l = smooth01(V[:, 0] / .14 + .5); return [('hips', 1 - w), ('leg.L', w * l), ('leg.R', w * (1 - l))]
WAIST = [(.44, .28), (.54, .335), (.62, .385), (.7, .415), (.8, .425), (.9, .425), (1., .42)]
def pants(end=.165, r_knee=.15, r_end=.146, flare=0., crease=.004):
    """the distance to a pair of trousers that end at height `end`"""
    ys, rs = [y for y, _ in WAIST], [r for _, r in WAIST]
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; hip = smax(smax(np.sqrt(x * x + (z / .82) ** 2) - np.interp(y, ys, rs), y - .97, .03), .575 - y, .07); t = np.clip((.72 - y) / (.72 - end), 0, 1); zs = np.interp(y, [.42, .56, .68, .8], [1., .84, .62, .54]); r = np.interp(t, [0, .45, 1], [.185, r_knee, r_end]) + flare * t * t; fold = crease * np.sin(y * 70 + np.arctan2(z, np.abs(x) - .19) * 2) * smooth01((end + .16 - y) / .1)
        return smin(hip, smax(smax(np.hypot(np.abs(x) - .19 + .01 * np.maximum(0, y - .5), z * zs) - r - fold, end - y, .015), y - .8, .03), .055)
    return f
def pocket_lines(P):
    """seams: slanted front pockets, a side seam and two back pockets"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; fr = np.where(z > 0, seg2(x, y, (.21, .71), (.36, .60)) - .006, 9.); q = np.maximum(np.abs(x - .19) - .085, np.abs(y - .59) - .07); bk = np.where(z < -.05, np.abs(q) - .006, 9.); return np.minimum(fr, bk)
def waistband(m, src, shade=0., buckle=None, y=.745, r=.422):
    m.rod([(r * math.cos(a), y, r * .83 * math.sin(a)) for a in np.linspace(0, tau, 24, endpoint=False)], .044, src, shade, closed=True, samples=40, flat=.62, up=None, bone='hips')
    if buckle: m.ball((0, y, r * .83 + .03), (.062, .046, .022), buckle, p=5, n=4, bone='hips', mat='metal'); m.ball((0, y, r * .83 + .042), (.036, .022, .018), src, shade - .1, p=5, n=3, bone='hips')
@piece
def bottoms_trousers(P):
    m = Make(P, 'bottoms', ('cloth', 'leather', 'metal')); m.clay(pants(), (-.55, .08, -.5), (.55, 1.05, .5), 'main', res=.026, tris=2600, bone=hip_leg, paint=[('main', lambda V: V[:, 1] - .215, -.16), ('main', pocket_lines, -.28)]); waistband(m, 'trim', 0, 'detail'); return m
@piece
def bottoms_shorts(P):
    m = Make(P, 'bottoms', ('cloth', 'leather', 'metal')); m.clay(pants(.44, .175, .178, .012, 0), (-.55, .36, -.5), (.55, 1.05, .5), 'main', res=.026, tris=2000, bone=hip_leg, paint=[('trim', lambda V: V[:, 1] - .492, 0, 'cloth'), ('main', pocket_lines, -.28)]); waistband(m, 'trim', -.1, 'detail'); return m
@piece
def bottoms_furpants(P):                                      # thick riding trousers with fur bands at the knee and the ankle
    m = Make(P, 'bottoms', ('leather', 'fur', 'leather')); m.clay(pants(.165, .156, .15), (-.55, .08, -.5), (.55, 1.05, .5), 'main', res=.026, tris=2200, bone=hip_leg, paint=[('main', pocket_lines, -.28)]); waistband(m, 'detail', 0, 'trim')
    for s, b in ((1, 'leg.L'), (-1, 'leg.R')):
        fluff(m, (s * .19, .45, 0), .142, .044, 'trim', 0, b, 8, 600); fluff(m, (s * .19, .215, 0), .138, .046, 'trim', -.04, b, 8, 600)
        for t in (1, -1): m.rod([(s * .19 + math.sin(t * a) * .16, .25 + .16 * (a + 1.5) / 3, math.cos(a) * .16) for a in np.linspace(-1.5, 1.5, 7)], .012, 'detail', n=5, samples=14, bone=b)
    return m
@piece
def bottoms_stripes(P):                                       # puffy shorts over long striped stockings
    m = Make(P, 'bottoms', ('knit', 'knit', 'knit')); m.clay(pants(.50, .2, .172, 0, 0), (-.55, .42, -.5), (.55, 1.05, .5), 'main', res=.026, tris=1800, bone=hip_leg, mat='cloth', paint=[('main', lambda V: np.abs(np.sin(np.arctan2(V[:, 2], np.abs(V[:, 0]) - .15) * 4)) * .05 - .012, -.14, 'cloth')])
    for s, b in ((1, 'leg.L'), (-1, 'leg.R')):
        m.rod([(s * .19 + .168 * math.cos(a), .515, .168 * math.sin(a)) for a in np.linspace(0, tau, 14, endpoint=False)], .03, 'trim', closed=True, samples=22, bone=b)
        ys = np.linspace(.56, .10, 9); C = [(s * float(np.interp(y, [.1, .5, .8], [.19, .187, .18])), y, float(np.interp(y, [.1, .4, .56], [0, -.008, .006]))) for y in ys]; m.rod(C, lambda t: float(np.interp(t, [0, .39, 1], [.13, .127, .11])), 'main', n=14, samples=36, bone=b, paint=[('trim', lambda V: np.abs((V[:, 1] - .10) % .13 - .065) - .0325)])
    waistband(m, 'trim', -.1); return m

# ======================================================================
# NECK AND BACK
# ======================================================================
@piece
def neck_amulet(P):                                           # a glowing stone in a gold setting, on a chain that lies on the chest
    m = Make(P, 'neck', ('metal', 'metal', 'gloss')); half = curve([(.235, 1.515, .10), (.215, 1.43, .27), (.15, 1.30, .385), (.07, 1.19, .425), (.0, 1.15, .435)], 17); C = np.r_[half * [1, 1, 1], half[::-1][1:] * [-1, 1, 1]]
    for i, q in enumerate(C): m.ball(q, .020 if i % 2 else .015, 'trim', .12 if i % 2 else -.05, n=2, bone='spine')
    m.rod([(.235 * math.cos(a), 1.515 + .02 * -math.sin(a), .10 - .3 * math.sin(a)) for a in np.linspace(0, pi, 9)], .014, 'trim', n=6, samples=20, bone='spine')
    c = np.array([0, 1.055, .44]); R = lambda x, y, h: c + [x, y, h - x * x * .5]
    m.plate(oval(.108, .108, 32), R, 'main', dome=.02, thick=.02, bone='spine'); m.rod([R(math.cos(a) * .1, math.sin(a) * .1, .008) for a in np.linspace(0, tau, 24, endpoint=False)], .017, 'main', .15, closed=True, samples=32, bone='spine')
    for i in range(8): a = tau * i / 8; m.ball(R(math.cos(a) * .1, math.sin(a) * .1, .022), .014, 'trim', .25, n=2, bone='spine')
    m.ball(c + [0, 0, .03], (.055, .062, .035), 'detail', n=4, bone='spine', kind='glow'); m.ball(c + [-.018, .022, .058], (.014, .012, .008), '#ffffff', n=2, bone='spine', kind='glow'); return m
@piece
def neck_furcollar(P):                                        # a thick fur mantle over the shoulders, closed with a cord and two studs
    m = Make(P, 'neck', ('fur', 'fur', 'metal')); fluff(m, (0, 1.475, .0), .405, .115, 'main', 0, 'spine', 13, 2200, .86)
    for s in (1, -1): m.ball((s * .085, 1.40, .462), .042, 'detail', n=3, bone='spine'); m.rod([(s * .085, 1.40, .47), (s * .10, 1.32, .47), (s * .075, 1.22, .455)], .014, 'trim', mat='leather', n=6, samples=8, bone='spine'); m.ball((s * .075, 1.20, .452), (.024, .034, .024), 'detail', -.1, n=2, bone='spine')
    m.rod([(-.085, 1.40, .48), (0, 1.375, .505), (.085, 1.40, .48)], .016, 'trim', mat='leather', n=6, samples=8, bone='spine'); return m
@piece
def back_wolftail(P):                                         # a big bushy tail with a pale, ragged tip
    m = Make(P, 'back', ('fur', 'fur', 'fur')); C = curve([(0, .80, -.36), (0, .66, -.56), (0, .62, -.82), (0, .78, -1.06), (0, 1.06, -1.12), (0, 1.26, -1.03)], 19); t = np.linspace(0, 1, 19); r = np.interp(t, [0, .12, .45, .72, .9, 1], [.075, .10, .205, .185, .09, .015]); rng = np.random.RandomState(4); L = []
    for i in range(2, 17):
        T = norm(C[i + 1] - C[i - 1]); a = norm(np.cross(T, [1, 0, 0])); b = np.cross(T, a)
        for k in range(4): u = tau * k / 4 + i * 1.9; o = a * math.cos(u) + b * math.sin(u); q = C[i] + o * r[i] * .72; L.append((q, q + T * (.13 + .06 * rng.rand()) + o * r[i] * .52, r[i] * .42, .012))
    def f(P_):
        d = np.full(len(P_), 9.)
        for i in range(18): d = smin(d, cone(P_, C[i], C[i + 1], r[i], r[i + 1]), .05)
        for q in L: d = smin(d, cone(P_, *q), .022)
        return d
    def along(P_): return t[np.argmin(((P_[:, None] - C[None]) ** 2).sum(2), 1)]
    tip = lambda P_: (.98 + .035 * np.sin(np.arctan2(P_[:, 0], P_[:, 2] + 1.1) * 7) - P_[:, 1]) * .8 + np.where(P_[:, 2] > -.8, 9, 0)
    m.clay(f, (-.45, .3, -1.55), (.45, 1.5, -.2), 'main', res=.03, tris=2600, bone='back', paint=[('trim', tip), ('main', lambda P_: np.abs(np.sin(P_[:, 0] * 21 + P_[:, 1] * 9)) * .06 - .012, -.1)]); return m
@piece
def back_spellbook(P):                                        # an open spellbook floating beside the shoulder, runes glowing on its pages
    m = Make(P, 'back', ('leather', 'metal', 'gloss')); c = np.array([.86, 1.66, -.42]); z = norm(np.array([.25, .62, -.75])); x = norm(np.cross([0, 1, 0], z)); y = np.cross(z, x); at = lambda u, v, w=0.: c + x * u + y * v + z * w
    arch = lambda u: .075 * np.sin(np.clip(np.abs(u) / .33, 0, 1) * pi) ** .8 + .02
    def local(P_): q = P_ - c; return q @ x, q @ y, q @ z
    def slab(hw, hh, lo, hi, r_): return lambda P_: (lambda u, v, w: smax(smax(np.abs(u) - hw, np.abs(v) - hh, r_), np.maximum(w - hi(u), lo(u) - w), r_ * .5))(*local(P_))
    m.clay(slab(.36, .27, lambda u: -.045 + .06 * np.abs(u), lambda u: -.012 + .06 * np.abs(u), .02), c - .5, c + .5, 'main', res=.02, tris=900, bone='back', paint=[('trim', lambda P_: (lambda u, v, w: .53 - np.abs(u) - np.abs(v))(*local(P_)))])
    m.clay(slab(.325, .235, lambda u: -.01 + .06 * np.abs(u), lambda u: arch(u), .012), c - .5, c + .5, '#f7eed6', res=.018, tris=1200, bone='back', paint=[('#d9c8a0', lambda P_: (lambda u, v, w: np.maximum(np.minimum(np.abs(u) - .007, .006 - np.abs((w * 60) % 1 - .5) * .02 + np.where(w > arch(u) - .015, 9, 0)), -9))(*local(P_)))])
    for s in (1, -1):
        for i, wd in enumerate((.20, .16, .19, .11)): v = .15 - i * .072; m.rod([at(s * (.065 + wd * t), v, float(arch(.065 + wd * t)) + .008) for t in np.linspace(0, 1, 7)], .0115, 'detail', n=5, samples=12, bone='back', kind='glow')
    st = rounded(star(.05, .42, 5), .1, 2)
    for u, v, w, k in ((.05, .06, .24, 1.), (-.20, .16, .30, .75), (.24, .10, .34, .6), (-.03, .22, .42, .5)): m.plate(st * k, lambda a, b, h, u=u, v=v, w=w: at(u + a, v + b, w + h), 'detail', dome=.012, thick=.012, bone='back', kind='glow')
    m.rod([at(0, .27, -.03), at(.02, .0, -.05), at(0, -.27, -.03), at(.03, -.40, -.01)], .016, 'trim', n=6, samples=16, bone='back', flat=.5); return m
