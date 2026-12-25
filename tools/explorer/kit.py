"""
EPIC — shared tools of the explorer builder (docs/OUTFITS.md, "How the files work").

* where the head, the bones and the body are (the same numbers make_outfits.py uses)
* finish(): colours, soft shadows and bone weights for a sculpted piece
* write_parts(): the .glb file the game reads (small: positions as whole numbers, packed by squash.mjs)

Space: y up, the explorer faces +z, feet at y = 0, the head is an egg round HC.
"""
import json, math, os, struct, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'unis'))
from sculpt import polygonise, grad, orient, tidy_pairs, ranked, smin, curve, euler_q, MATS, norm, vec, lerp
import fast_simplification

pi, tau = math.pi, 2 * math.pi
HC = np.array([0, 2.0, 0.]); HS = np.array([.64, .6, .6])
MATS = {**MATS, 'hair': 12, 'stubble': 13, 'curl': 14, 'human': 15, 'leather': 16, 'knit': 17}          # surface feels the game's shader draws (js/models.js, uDetail)
BONES = [('root', (0, 0, 0), None), ('move', (0, 0, 0), 'root'), ('hips', (0, .72, 0), 'move'),
         ('spine', (0, .8, 0), 'hips'), ('head', (0, 1.55, 0), 'spine'), ('back', (0, 1.42, -.3), 'spine'),
         ('prop', (0, 2.9, 0), 'head'),
         ('leg.L', (.18, .78, 0), 'hips'), ('leg.R', (-.18, .78, 0), 'hips'),
         ('arm.L', (.45, 1.45, 0), 'spine'), ('arm.R', (-.45, 1.45, 0), 'spine'),
         # hair that swings: down the back, on each side, on top
         ('tail', (0, 2.1, -.55), 'head'), ('lock.L', (.6, 2.0, -.05), 'head'), ('lock.R', (-.6, 2.0, -.05), 'head'), ('topk', (0, 2.52, -.05), 'head')]
EYE = (.25, -.06)                                  # where the eyes sit on the front of the head

def smooth01(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def smax(a, b, k): return -smin(-a, -b, k)

def head(th, ph, off=0.):
    """point on the head: th = angle down from the top, ph = angle round it (90 deg = the face, 0 = its left ear)"""
    th, ph = np.asarray(th, float), np.asarray(ph, float); d = np.stack(np.broadcast_arrays(np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)), -1)
    return HC + d * (HS + np.asarray(off, float)[..., None])
def head_n(th, ph):
    d = (head(th, ph) - HC) / HS ** 2; return d / np.linalg.norm(d, axis=-1, keepdims=True)
def polar(P):
    """points -> (how far off the head, th, ph)"""
    q = (P - HC) / HS; r = np.sqrt((q * q).sum(1)); th = np.arccos(np.clip(q[:, 1] / np.maximum(r, 1e-9), -1, 1)); ph = np.arctan2(q[:, 2], q[:, 0])
    k1 = np.sqrt(((q / HS) ** 2).sum(1)); return r * (r - 1) / np.maximum(k1, 1e-9), th, ph
def eye_point(s, dx=0., dy=0., off=0.):
    """a point near an eye, on the head's surface, looking straight at the face"""
    x, y = s * EYE[0] + dx, EYE[1] + dy; d = norm(np.array([x, y, 1.])); t = 1 / math.sqrt(((d / HS) ** 2).sum()); p = HC + d * t; n = norm((p - HC) / HS ** 2); return p + n * off, n

from sculpt import Clay, f_ball
def soft_head(res=.034, tris=3400):
    """the head without ears: the egg, a soft chin, full cheeks and a button nose"""
    g = Clay(None, 'head', res, tris); g.ball(HC, HS, 'head', 0); g.ball((0, 1.475, .2), (.21, .08, .15), 'head', 0, k=.18)
    for s in (1, -1): g.ball((s * .3, 1.8, .345), (.21, .16, .14), 'head', 0, k=.22)
    g.ball((0, 1.884, .597), (.045, .036, .05), 'head', 0, k=.035); return g
HEAD = soft_head()
def on_skin(P, N, off=0.):
    """moves points along N until they lie on the skin (cheeks, chin and nose included)"""
    for _ in range(5): P = P - N * np.clip(HEAD.field(P), -.1, .05)[:, None]
    return P + N * np.asarray(off, float).reshape(-1, 1)

TORSO = [(.8, .41), (.9, .44), (1.05, .46), (1.22, .455), (1.38, .41), (1.5, .33), (1.58, .2), (1.62, .05)]
def body_field(P):
    """rough distance to the head and the clothes (for soft shadows, and to keep hair out of the shoulders)"""
    d = polar(P)[0]; r = np.interp(P[:, 1], [y for y, _ in TORSO], [r for _, r in TORSO]); w = np.sqrt(P[:, 0] ** 2 + (P[:, 2] / .8) ** 2) - r
    t = np.maximum(np.maximum(.78 - P[:, 1], P[:, 1] - 1.62), w); return np.minimum(d, t)

class Slots:
    """the colours a file uses: [source, shade, fallback, surface feel]. source = skin | hair | tip | eyes |
    <slot>.main/trim/detail | '#hex' | 'a>b:0.4' (40% of the way from a to b)"""
    def __init__(s, fb=None): s.slots, s.idx, s.fb = [], {}, fb or {}
    def __call__(s, src, shade=0., mat='skin'):
        fb = None
        if src[0] != '#':
            a = src.split('>')[0]; fb = s.fb.get(a)
        key = (src, round(shade, 3), mat)
        if key not in s.idx: s.idx[key] = len(s.slots); s.slots.append([src, round(shade, 3), fb, MATS[mat]])
        return s.idx[key]

AO_STEPS = ((.05, .28), (.12, .27), (.24, .25), (.42, .20))
def shade_of(V, N, field, strength=1.0):
    """how much light reaches each point: creases and undersides go darker"""
    ao = np.zeros(len(V))
    for h, w in AO_STEPS: ao += w * np.clip(1 - np.maximum(0, field(V + N * h)) / h, 0, 1)
    return np.clip(1 - 1.1 * strength * ao, 0, 1)

def part(V, F, N, A, B=None, E=None, J=None, W=None, O=None, kind='solid'):
    n = len(V); return dict(V=np.asarray(V, float), F=np.asarray(F, int), N=np.asarray(N, float), A=np.asarray(A, int), B=np.asarray(A if B is None else B, int), E=np.full(n, 1.) if E is None else E, J=J, W=W, O=np.ones(n) if O is None else O, kind=kind)
def join(L):
    L = [x for x in L if x is not None and len(x['F'])]; off = np.cumsum([0] + [len(x['V']) for x in L]); R = {k: np.concatenate([x[k] for x in L]) for k in ('V', 'N', 'A', 'B', 'E', 'J', 'W', 'O')}
    R['F'] = np.concatenate([x['F'] + o for x, o in zip(L, off)]); R['kind'] = L[0]['kind']; return R
def rigid(bone, n):
    J = np.zeros((n, 4), int); W = np.zeros((n, 4)); J[:, 0] = BI[bone]; W[:, 0] = 1; return J, W
EYES = [('eye.L', tuple(eye_point(1)[0]), 'head'), ('eye.R', tuple(eye_point(-1)[0]), 'head')]
ALL_BONES = BONES + EYES; BI = {b[0]: i for i, b in enumerate(ALL_BONES)}
def smooth_normals(V, F):
    """normals that are smooth over the whole shape, also across doubled points"""
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], fn)
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1))[:, None]

# ---------------------------------------------------------------- the .glb file
Q = 1 / 8192                                       # positions are stored in steps of this size (0.0001 of a unit)
def write_parts(path, parts, slots, clips=None, extras=None, fps=30):
    """parts: {mesh name: part dict}. clips: {name: (frames, fn(frame, frames) -> {bone: dict(l, r, s)}, step)}"""
    blob, views, acc = bytearray(), [], []; F32, I8, U8, I16, U16, U32 = 5126, 5120, 5121, 5122, 5123, 5125
    def put(a, ctype, typ, target=None, mm=False, normalized=False, stride=None, width=None):
        while len(blob) % 4: blob.append(0)
        raw = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {}), **({'byteStride': stride} if stride else {})}); blob.extend(raw)
        d = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': typ}
        if normalized: d['normalized'] = True
        if mm: a2 = a.reshape(len(a), -1)[:, :width]; d['min'], d['max'] = [float(x) for x in a2.min(0)], [float(x) for x in a2.max(0)]
        acc.append(d); return len(acc) - 1
    names = [b[0] for b in ALL_BONES]; pos = {b: np.array(p, float) for b, p, _ in ALL_BONES}; par = {b: p for b, _, p in ALL_BONES}; nodes = []
    for b in names: nodes.append({'name': b, 'translation': [round(float(x), 5) for x in pos[b] - (pos[par[b]] if par[b] else 0)]})
    for b in names:
        kids = [BI[c] for c in names if par[c] == b]
        if kids: nodes[BI[b]]['children'] = kids
    ibm = np.stack([np.eye(4)] * len(names)).astype(np.float32)
    for i, b in enumerate(names): ibm[i, 3, :3] = -pos[b]
    ib = put(ibm.reshape(-1, 16), F32, 'MAT4'); meshes, mats = [], [{'name': 'explorer', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .8}}]
    skin = {'joints': list(range(len(names))), 'inverseBindMatrices': ib, 'skeleton': 0}; sl = json.dumps(slots.slots, separators=(',', ':'))
    for name, r in parts.items():
        assert len(r['V']) < 65535, name; W = np.round(r['W'] * 255).astype(int); W[:, 0] += 255 - W.sum(1); n = len(r['V'])
        surf = np.c_[r['A'], r['B'], np.clip(np.round(127.5 + r['E'] / .16 * 127.5), 0, 255), np.round(np.clip(r['O'], 0, 1) * 255)].astype(np.uint8)
        p4 = np.zeros((n, 4), np.int16); p4[:, :3] = np.round(r['V'] / Q); n4 = np.zeros((n, 4), np.int8); n4[:, :3] = np.round(r['N'] * 127)
        at = {'POSITION': put(p4, I16, 'VEC3', 34962, True, stride=8, width=3), 'NORMAL': put(n4, I8, 'VEC3', 34962, normalized=True, stride=4),
              'JOINTS_0': put(r['J'].astype(np.uint8), U8, 'VEC4', 34962), 'WEIGHTS_0': put(W.astype(np.uint8), U8, 'VEC4', 34962, normalized=True), '_SURF': put(surf, U8, 'VEC4', 34962)}
        ix = put(r['F'].reshape(-1).astype(np.uint16), U16, 'SCALAR', 34963); meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0, 'extras': {'unis_slots': sl, 'unis_glow': r['kind'] == 'glow', 'unis_q': Q, **({'unis_sheer': r.get('see', True)} if r['kind'] == 'sheer' else {})}})
    top = [0] + list(range(len(names), len(nodes))); anims = []
    for cn, (nf, fn, step) in (clips or {}).items():
        fr = list(range(0, nf + 1, step)); fr += [nf] if fr[-1] != nf else []; loop = cn in ('Idle', 'Walk'); keys = [fn(f % nf if loop else f, nf) for f in fr]
        ti = put(np.array([f / fps for f in fr], np.float32), F32, 'SCALAR', None, True); ch, sm = [], []
        for b in names:
            if not any(b in k for k in keys): continue
            rest = np.array(nodes[BI[b]]['translation']); L = np.array([rest + vec(k.get(b, {}).get('l', (0, 0, 0))) for k in keys], np.float32); R_ = np.array([euler_q(k.get(b, {}).get('r', (0, 0, 0))) for k in keys]); S = np.array([k.get(b, {}).get('s', (1, 1, 1)) for k in keys], np.float32)
            def add(o, p): sm.append({'input': ti, 'output': o, 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': BI[b], 'path': p}})
            if np.abs(L - rest).max() > 1e-4: add(put(L, F32, 'VEC3'), 'translation')
            if np.abs(R_ - (0, 0, 0, 1)).max() > 1e-4: add(put(np.round(R_ * 32767).astype(np.int16), I16, 'VEC4', normalized=True), 'rotation')
            if np.abs(S - 1).max() > 1e-4: add(put(S, F32, 'VEC3'), 'scale')
        anims.append({'name': cn, 'channels': ch, 'samplers': sm})
    G = {'asset': {'version': '2.0', 'generator': 'EPIC tools/explorer'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': top, 'extras': {'unis': json.dumps(extras or {})}}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin], 'materials': mats, **({'animations': anims} if anims else {}), 'accessors': acc, 'bufferViews': views}
    while len(blob) % 4: blob.append(0)
    G['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    return sum(len(r['F']) for r in parts.values())
