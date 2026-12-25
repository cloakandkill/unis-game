"""
EPIC — the clay that hairstyles are made of (docs/OUTFITS.md, "Add a hairstyle").

A hairstyle is a pile of soft shapes that melt into one skin:
    h.cap(line, vol)          hair lying on the head, down to a hairline
    h.on([(th, ph, off)...])  one lock combed over the head
    h.hang(ph, y)             one long lock: over the head, then falling to height y
    h.lock([points...])       one lock through any points
    h.ball(c, r)              a puff or a curl
    h.fade(line)              very short hair that fades into the skin
    h.tie(c, axis, r)         an elastic, ring or bead in the item's detail colour
Angles: th = down from the top of the head (0 top, 1.0 forehead, 1.6 ear, 2.1 neck),
        ph = round the head (FRONT, LEFT, BACK, RIGHT below, in radians).
Every lock can swing: bone = 'tail' (down the back), 'lock.L', 'lock.R' (sides), 'topk' (top).
"""
from kit import *
FRONT, LEFT, BACK, RIGHT = pi / 2, 0., -pi / 2, pi
D = math.radians
def side(s, ph): return ph if s > 0 else pi - ph          # the same place on the other side of the head

# ---- hairlines: (degrees away from the face, how far down) pairs, the same on both sides
LINE = [(0, 1.02), (30, 1.0), (48, 1.08), (58, 1.3), (66, 1.6), (74, 1.62), (82, 1.4), (100, 1.42), (112, 1.8), (135, 2.02), (180, 2.12)]
def line(front=0., side_=0., back=0., pts=LINE, **o):
    """a natural hairline; front / side_ / back move it down (+) or up (-). sideburn=.. ends the sideburns there"""
    d0 = np.array([D(a) for a, _ in pts]); t0 = np.array([t for _, t in pts], float); w = np.interp(d0, [0, D(50), D(75), D(105), D(130), pi], [front, front, side_, side_, back, back]); t0 = t0 + w
    if 'sideburn' in o: m = (d0 > D(52)) & (d0 < D(80)); t0 = np.where(m, np.minimum(t0, o['sideburn']), t0)
    g = np.linspace(0, pi, 181); v = np.interp(g, d0, t0); k = np.hanning(15); k /= k.sum(); v = np.convolve(np.pad(v, 7, mode='edge'), k, 'valid')
    return lambda ph: np.interp(np.abs((np.asarray(ph) - FRONT + pi) % tau - pi), g, v)
def away(ph, c): return (np.asarray(ph) - c + pi) % tau - pi   # signed angle from c

SHADES = {-2: -.2, -1: -.1, 0: 0., 1: .09, 2: .17}        # how much darker or lighter a lock is than the hair colour

def no_bubbles(V, F):
    """leaves out little hollows inside thick hair and loose crumbs: nobody sees them"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, w = np.unique(np.round(V, 5), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1; e = np.concatenate([w[F[:, [0, 1]]], w[F[:, [1, 2]]]])
    k, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False); of = lab[w[F[:, 0]]]
    c = np.array([V[F[of == i]].reshape(-1, 3).mean(0) if (of == i).any() else np.zeros(3) for i in range(k)])[of]; a, b, d = (V[F[:, i]] - c for i in range(3))
    vol = np.bincount(of, np.einsum('ij,ij->i', a, np.cross(b, d)) / 6, k); return tidy(V, F[(vol > 2e-5)[of]])

class Hair:
    def __init__(h, P, res=.034, tris=5200, feel='hair', gap=.02):
        h.P, h.res, h.tris, h.feel, h.gap = P, res, tris, feel, gap; h.parts, h.extra, h.ties, h.tipfn, h.own = [], [], [], None, 'hair'
    # ---- shapes
    def add(h, f, lo, hi, k, shade, bone=None, amt=0., src='hair', cut=False): h.parts.append(dict(f=f, lo=np.asarray(lo, float), hi=np.asarray(hi, float), k=k, shade=shade, bone=bone, amt=amt, src=src, cut=cut)); return h
    def cap(h, hl=None, vol=.05, top=.0, groove=None, shade=0, k=.02, edge=.3, src='hair', whorl=.0, lift=None, thin=.012):
        """hair lying on the head. vol: how thick (number or fn(th, ph)); top: extra on the crown; edge: how gently it
        thins out at the hairline; groove=(how many, how deep, twist): combed clumps running down from the crown"""
        hl = hl or line()
        def f(P):
            d, th, ph = polar(P); l = hl(ph); v = vol(th, ph) if callable(vol) else vol; v = v + top * np.maximum(0, np.cos(th)) ** 2
            v = thin + v * smooth01((l - th) / edge)
            if groove:
                n, dep, tw = groove; w = np.abs(np.sin(n * (ph + tw * th + .12 * np.sin(3 * ph + 2 * th)) / 2)) ** .7; v = v - dep * (1 - w) * smooth01(th / .5) * smooth01((l - th) / .12 + .3)
            return smax(d - v, (th - l) * .55, .025), np.zeros(len(P))
        m = HS + .55; return h.add(f, HC - m, HC + m, k, shade, src=src)
    def fade(h, hl=None, steps=((.0, .8), (.10, .62), (.2, .42), (.3, .24)), thick=.012, top=None):
        """stubble in the colour between skin and hair, lighter towards the hairline. steps: (distance up from the line, share of hair)"""
        hl = hl or line(); steps = sorted(steps, key=lambda s: s[0])
        for i, (u, _) in enumerate(steps):
            mix = steps[len(steps) - 1 - i][1]
            def f(P, u=u, i=i):
                d, th, ph = polar(P); return smax(d - thick - i * .0015, (th - hl(ph) + u) * .55, .006), np.zeros(len(P))
            m = HS + .1; h.add(f, HC - m, HC + m, .001, 0, src='skin>hair:%.2f' % mix)
        return h
    def lock(h, pts, w=.09, d=.05, shade=0, bone=None, amt=1., k=None, root=.75, tip=.02, belly=.35, normal=None, n=None, start=0., src='hair', sharp=.9, across=None):
        """one lock of hair through pts. w: half its width, d: half its thickness; root / tip: share of the width at both
        ends; belly: where it is widest (0..1). start: from here on (0..1) it swings with its bone"""
        n = n or max(8, len(pts) * 4); C = curve(pts, n); T = np.gradient(C, axis=0); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1))[:, None]
        if isinstance(across, str):                                  # across='turn': starts lying on the head and never twists, for locks that fly away from it
            Nn = [norm(C[0] - HC)]
            for q in T[1:]: Nn.append(norm(Nn[-1] - q * (Nn[-1] @ q)))
            Nn = np.array(Nn)
        elif across is not None: Nn = np.cross(np.broadcast_to(np.asarray(across, float), C.shape), T)       # across: the direction the lock is wide in
        elif normal is None: q = C - HC; q[:, 1] = np.where(C[:, 1] < 1.9, 0, q[:, 1]); Nn = q / HS ** 2
        else: Nn = np.broadcast_to(np.asarray(normal, float), C.shape).copy()
        Nn = Nn - T * (Nn * T).sum(1)[:, None]; Nn /= np.maximum(1e-9, np.linalg.norm(Nn, axis=1))[:, None]; Bn = np.cross(T, Nn); t = np.linspace(0, 1, n)
        s = np.where(t < belly, root + (1 - root) * smooth01(t / max(belly, 1e-3)), tip + (1 - tip) * (1 - (np.clip(t - belly, 0, 1) / (1 - belly)) ** 1.7) ** sharp)
        wf = w(t) if callable(w) else w * s; df = d(t) if callable(d) else d * np.maximum(s, .12) ** .8; wf, df = np.maximum(wf, .012), np.maximum(df, .012); A_, BA = C[:-1], C[1:] - C[:-1]; L2 = (BA * BA).sum(1)
        def f(P):
            best = np.full(len(P), 1e9); ix = np.zeros(len(P), int); hh = np.zeros(len(P))
            for i in range(n - 1):
                q = P - A_[i]; u = np.clip(q @ BA[i] / L2[i], 0, 1); e = q - u[:, None] * BA[i]; dd = (e * e).sum(1); m = dd < best; best = np.where(m, dd, best); ix = np.where(m, i, ix); hh = np.where(m, u, hh)
            tt = (ix + hh) / (n - 1); mixv = lambda a: a[ix] + (a[ix + 1] - a[ix]) * (hh[:, None] if a.ndim > 1 else hh); q = P - mixv(C); W_, D_ = mixv(wf), mixv(df)
            x, y, z = (q * mixv(Bn)).sum(1), (q * mixv(Nn)).sum(1), (q * mixv(T)).sum(1); a, b, c = x / W_, y / D_, z / W_; k0 = np.sqrt(a * a + b * b + c * c); k1 = np.sqrt((a / W_) ** 2 + (b / D_) ** 2 + (c / W_) ** 2)
            return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -np.minimum(W_, D_)), tt
        m = max(wf.max(), df.max()); am = (lambda t: amt * smooth01((t - start) / max(.05, 1 - start))) if bone else 0.
        return h.add(f, C.min(0) - m, C.max(0) + m, h.gap if k is None else k, shade, bone, am, src)
    def on(h, path, w=.1, d=.045, **o):
        """a lock combed over the head through (th, ph, off) places"""
        return h.lock([head(t, p, o_) for t, p, o_ in path], w, d, **o)
    def hang(h, ph, y, w=.1, d=.05, th0=.25, ph0=None, off=.05, out=0., curl=0., flip=0., clear=.05, bone='auto', shade=0, wave=None, leave=1.55, **o):
        """a long lock: from the crown (th0) over the head at ph, then down to height y. out: how far it spreads as it
        falls; flip: the end turns out (+) or in (-); curl: sideways bend; wave=(size, how many)"""
        ph0 = ph if ph0 is None else ph0; pts = [head(lerp(th0, leave, u), lerp(ph0, ph, min(1, u * 1.6)), off + .01 * u) for u in (0, .33, .66, 1.)]; a = pts[-1]; dr = np.array([math.cos(ph), 0, math.sin(ph)]); tg = np.array([-dr[2], 0, dr[0]]); H = a[1] - y; m = max(3, int(H / .16) + 1); fall = []
        for i in range(1, m + 1):
            u = i / m; p = a + np.array([0, -H * u, 0]) + dr * (out * u + flip * smooth01((u - .55) / .45)) + tg * curl * u * u
            if wave: p = p + tg * wave[0] * math.sin(u * wave[1] * tau) * min(1, u * 3) + dr * wave[0] * .5 * math.cos(u * wave[1] * tau)
            for _ in range(8):                               # keep clear of the neck and shoulders
                b = float(body_field(p[None])[0]) - clear - (o.get('d') or d) * .8
                if b >= 0: break
                p = p + dr * (-b + .004)
            fall.append(p)
        pts += fall
        if bone == 'auto': bone = 'tail' if math.sin(ph) < -.5 else 'lock.L' if math.cos(ph) > 0 else 'lock.R'
        o.setdefault('belly', .55); o.setdefault('root', .5); return h.lock(pts, w, d, shade, bone, start=.45, n=len(pts) * 3, **o)
    def curtain(h, ph0, ph1, y, off=.045, thick=.035, shade=-1, out=.0, th=1.0, bone='tail', amt=.8, k=.03):
        """a plain sheet behind the long locks so the neck never shows between them. From ph0 to ph1 round the back"""
        c, half = (ph0 + ph1) / 2, abs(ph1 - ph0) / 2; yb = y if callable(y) else (lambda p: y)
        def f(P):
            d, th_, ph = polar(P); low = P[:, 1] < HC[1]; R = np.sqrt((P[:, 0] / HS[0]) ** 2 + (P[:, 2] / HS[2]) ** 2); dl = (R - 1) * .6 - off - out * np.clip((HC[1] - P[:, 1]), 0, 2); da = np.where(low, dl, d - off); dd = np.abs(da) - thick
            e = np.maximum((np.abs(away(ph, c)) - half) * .6, yb(ph) - P[:, 1]); e = np.maximum(e, (th - th_) * .6); return smax(dd, e, .03), smooth01((HC[1] - .1 - P[:, 1]) / np.maximum(.1, HC[1] - .1 - yb(ph)))
        return h.add(f, (-1.2, .3, -1.2), (1.2, 2.7, 1.2), k, shade, bone, (lambda t: amt * t))
    def ball(h, c, r, shade=0, bone=None, amt=1., k=.03, R=None, src='hair'):
        c = np.asarray(c, float); r = np.array([r] * 3, float) if np.isscalar(r) else np.asarray(r, float)
        def f(P):
            q = P - c
            if R is not None: q = q @ R
            k0 = np.sqrt(((q / r) ** 2).sum(1)); k1 = np.sqrt(((q / r ** 2) ** 2).sum(1)); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min()), np.zeros(len(P))
        return h.add(f, c - r.max(), c + r.max(), k, shade, bone, amt if bone else 0., src)
    def braid(h, pts, r=.09, end=.55, step=None, bone=None, start=0., shade=0, k=.012, tail=.12, normal=None, tight=1.15):
        """a three-strand plait along pts"""
        n = 60; C = curve(pts, n); seg = np.linalg.norm(np.diff(C, axis=0), axis=1); s = np.r_[0, np.cumsum(seg)]; L = s[-1]; step = step or r * tight; m = max(3, int((L - tail) / step))
        for i in range(m):
            for sd in (1, -1):
                u = (i + (.5 if sd < 0 else 0) + .3) * step / L
                if u > 1 - tail / L: continue
                c = np.array([np.interp(u * L, s, C[:, j]) for j in range(3)]); c2 = np.array([np.interp(min(L, u * L + .02), s, C[:, j]) for j in range(3)]); T = norm(c2 - c); q = c - HC; q[1] = 0 if c[1] < 1.9 else q[1]; Nn = np.asarray(normal, float) if normal is not None else q; Nn = norm(Nn - T * (Nn @ T)); B = np.cross(T, Nn); rr = r * lerp(1, end, u)
                a = c + B * sd * rr * .75 - T * step * .75 + Nn * rr * .1; b = c - B * sd * rr * .25 + T * step * .8 + Nn * rr * .3
                h.lock([a, (a + b) / 2 + Nn * rr * .3, b], rr * .55, rr * .55, shade + (1 if sd > 0 and i % 2 == 0 else -1 if i % 3 == 1 else 0), bone, amt=float(smooth01((u - start) / (1 - start + 1e-6))) if bone else 0., k=k, root=.7, tip=.5, belly=.5, normal=Nn, n=6)
                if bone: h.parts[-1]['amt'] = (lambda t, a_=float(smooth01((u - start) / (1 - start + 1e-6))): np.full(np.shape(t), a_))
        return C
    # ---- hard bits in the item's own colours
    def tie(h, c, axis, r, *a, **o):
        """an elastic round the hair at c. r is its smallest size: it grows until it lies on top of the hair, so it can always be seen"""
        h.ties.append((c, axis, r, a, o)); return h
    def ring(h, c, axis, r, tube=.032, slot='detail', bone='head', amt=1., n=22, mat='cloth', glow=False):
        ax = norm(axis); a = norm(np.cross(ax, [1, 0, 0] if abs(ax[0]) < .9 else [0, 0, 1])); b = np.cross(ax, a); V, F, N, m = [], [], [], 8; r0 = r; ts = np.arange(.02, r0 * 2.1, .006); size = np.full(n, float(r0))
        for i in range(n):
            u = tau * i / n; d = h.field(np.asarray(c) + ts[:, None] * (a * math.cos(u) + b * math.sin(u))); out = np.nonzero((d > 0) & (np.r_[1, d[:-1]] <= 0))[0]; size[i] = max(r0, (ts[out[0]] if len(out) else ts[-1]) + tube * .3) if (d < 0).any() else r0
        size = np.maximum(size, (np.roll(size, 1) + size + np.roll(size, -1)) / 3); size = (np.roll(size, 1) + 2 * size + np.roll(size, -1)) / 4
        for i in range(n):
            u = tau * i / n; o = (a * math.cos(u) + b * math.sin(u)) * size[i]; dr = norm(o)
            for j in range(m): v = tau * j / m; nn = dr * math.cos(v) + ax * math.sin(v); V.append(np.asarray(c) + o + nn * tube); N.append(nn)
        for i in range(n):
            for j in range(m): p, q, s, t = i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m; F += [(p, q, s), (p, s, t)]
        return h.hard(V, F, N, slot, bone, amt, mat, glow)
    def onto(h, c, lift=0.):
        """the place on top of the hair straight out from the head through c: for beads, stars and clips that must not sink in"""
        c = np.asarray(c, float); n = norm(c - HC); t = np.arange(0, 1.6, .008); d = h.field(HC + n * t[:, None]); i = np.nonzero(d < 0)[0]; return HC + n * (t[i[-1]] + lift) if len(i) else c
    def bead(h, c, r, slot='detail', bone='head', amt=1., mat='gloss', glow=False, n=2):
        from sculpt import grid_sphere
        V, F = grid_sphere(n); V = np.array(V, float); N = V / np.linalg.norm(V, axis=1)[:, None]; r = np.array([r] * 3) if np.isscalar(r) else np.asarray(r, float)
        return h.hard(V * r + np.asarray(c, float), F, norm_rows(N / r), slot, bone, amt, mat, glow)
    def hard(h, V, F, N, slot, bone='head', amt=1., mat='cloth', glow=False):
        V, F, N = np.asarray(V, float), np.asarray(F), np.asarray(N, float); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if (fn * N[F].mean(1)).sum() < 0: F = F[:, ::-1]
        h.extra.append((V, F, N, slot, bone, amt, mat, glow)); return h
    # ---- turning it into a model
    def field(h, P, full=False):
        d = np.full(len(P), 9.)
        for s in h.parts:
            ii = np.nonzero(((P > s['lo'] - .3) & (P < s['hi'] + .3)).all(1))[0]
            if not len(ii): continue
            di = s['f'](P[ii])[0]; a = d[ii]; d[ii] = -smin(-a, di, s['k']) if s['cut'] else smin(a, di, s['k'])
        return d
    def build(h):
        F_ = h.field; out = {}
        for c, axis, r, a, o in h.ties: h.ring(c, axis, r, *a, **o)
        if h.parts:
            S = [s for s in h.parts if not s['cut']]; lo = np.min([s['lo'] for s in S], 0) - .1; hi = np.max([s['hi'] for s in S], 0) + .1; V, F = polygonise(F_, lo, hi, h.res)
            inside = polar(V)[0] < -.03; F = F[~inside[F].all(1)]; V, F = tidy(V, F)           # the part inside the head is never seen
            if len(F) > h.tris: V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - h.tris / len(F), agg=3); V = V.astype(float)
            for _ in range(2): V = V - grad(F_, V) * np.clip(F_(V), -.02, .02)[:, None]
            F = orient(V, F, F_); V, F = no_bubbles(V, F); N = grad(F_, V, .012); A, B, E = h.colours(V); V, F, N, A, B, E = tidy_pairs(V, F, N, A, B, E); A, B, E = ranked(A, B, E); J, W = h.weights(V)
            O = shade_of(V, N, lambda P: np.minimum(F_(P), body_field(P)), .95); out['solid'] = [part(V, F, N, A, B, E, J, W, .12 + .88 * O)]
        for V, F, N, sh in getattr(h, 'blocks', []): J, W = rigid('head', len(V)); out.setdefault('solid', []).append(part(V, F, N, np.full(len(V), h.slot('hair', sh)), J=J, W=W, O=.35 + .65 * shade_of(V, N, body_field, .6)))   # square hair
        for V, F, N, slot, bone, amt, mat, glow in h.extra:
            J, W = rigid('head', len(V))
            if bone != 'head': J[:, 1] = BI[bone]; W[:, 0] = 1 - amt; W[:, 1] = amt
            sl = h.P.slots(slot if slot[0] == '#' or slot in ('hair', 'tip', 'skin') else (h.own + '.' + slot), 0, mat); out.setdefault('glow' if glow else 'solid', []).append(part(V, F, N, np.full(len(V), sl), J=J, W=W, kind='glow' if glow else 'solid'))
        return {k: join(v) for k, v in out.items()}
    def slot(h, src, shade, lvl=0):
        if src != 'hair': return h.P.slots(src, 0, 'human')
        return h.P.slots(['hair', 'hair>tip:0.5', 'tip'][lvl], SHADES[max(-2, min(2, shade))], h.feel)
    def colours(h, V):
        """which colour each point has, the nearest other colour, and how far the border is"""
        n = len(V); by = {}
        for s in h.parts:
            if s['cut']: continue
            ii = np.nonzero(((V > s['lo'] - .3) & (V < s['hi'] + .3)).all(1))[0]; d = np.full(n, 9.)
            if len(ii): d[ii] = s['f'](V[ii])[0]
            key = (s['src'], s['shade']); by[key] = np.minimum(by[key], d) if key in by else d
        ks = list(by); M = np.stack([by[k] for k in ks]); o = np.argsort(M, 0); cur = o[0]; oth = o[1] if len(ks) > 1 else o[0]; e = (np.take_along_axis(M, o[1:2], 0) - M.min(0))[0] / 2 if len(ks) > 1 else np.full(n, 1.)
        lv = np.zeros(n, int); lo = np.zeros(n, int); td = h.tipfn(V) if h.tipfn else np.full(n, 9.)
        for L, off in ((1, 0.), (2, .13)):
            q = td + off; near = np.abs(q) < e; lv = np.where(q < 0, L, lv); lo = np.where(q < 0, L, lo); oth = np.where(near, cur, oth); lo = np.where(near, np.where(q < 0, L - 1, L), lo); e = np.minimum(e, np.abs(q))
        tab = np.array([[h.slot(*k, l) for l in range(3)] for k in ks]); return tab[cur, lv], tab[oth, lo], e
    def tips(h, y=None, d=None, soft=0.):
        """where the second hair colour starts: below height y, or fn(points) -> distance (minus = coloured)"""
        h.tipfn = d or (lambda P: P[:, 1] - y + .03 * np.sin(P[:, 0] * 17 + P[:, 2] * 13)); return h
    def tips_off(h, r):
        """the outermost ends: everything further than r off the head"""
        h.tipfn = lambda P: r - polar(P)[0]; return h
    def weights(h, V):
        n = len(V); best = np.full(n, 9.); W = np.zeros((n, 4)); J = np.zeros((n, 4), int); J[:, 0] = BI['head']; W[:, 0] = 1; acc = np.zeros((n, len(ALL_BONES))); tot = np.zeros(n); D_, B_ = [], []
        for s in h.parts:
            if s['cut']: continue
            ii = np.nonzero(((V > s['lo'] - .1) & (V < s['hi'] + .1)).all(1))[0]; d = np.full(n, 9.); a = np.zeros(n)
            if len(ii): d[ii], t = s['f'](V[ii]); a[ii] = s['amt'](t) if callable(s['amt']) else s['amt']
            D_.append(d); B_.append((s['bone'], a))
        M = np.stack(D_); w = np.exp(-(M - M.min(0)) / .035)
        for (b, a), r in zip(B_, w):
            acc[:, BI['head']] += r * (1 - a)
            if b: acc[:, BI[b]] += r * a
        acc /= acc.sum(1)[:, None]; J = np.argsort(-acc, 1)[:, :4]; w4 = np.take_along_axis(acc, J, 1); w4[w4 < .03] = 0; return J, w4 / w4.sum(1)[:, None]
def norm_rows(a): return a / np.maximum(1e-9, np.linalg.norm(a, axis=1))[:, None]
def tidy(V, F):
    used = np.zeros(len(V), bool); used[F] = True; re_ = np.cumsum(used) - 1; return V[used], re_[F]
