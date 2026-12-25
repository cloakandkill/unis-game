#!/usr/bin/env python3
"""
UNIS — builds every Uni's 3D model (models/unis/<id>.glb) from js/data.js (colours,
evolutions) and js/uni-shapes.js (body, face, parts). Guide: docs/MODELS.md

    python3 tools/unis/make_unis.py --lines howlpup        # one Uni and its three evolutions
    python3 tools/unis/make_unis.py --only howlpup,vamplet_3
    python3 tools/unis/make_unis.py                        # everything (uses all processor cores)
    python3 tools/unis/make_unis.py --lines howlpup --out /tmp/try   # try it without touching the game

Needs Python 3 with numpy, scipy, scikit-image and fast-simplification, and Node.
"""
import argparse, hashlib, json, math, os, re, subprocess, sys, time, traceback
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from sculpt import *
import parts as K
import plans, marks as MK, anim, special

def word(t):
    """'horns:ram*1.2@#c0a080' -> (horns, ram, 1.2, '#c0a080')"""
    m_ = re.match(r'^([\w]+)(?::([\w]+))?(?:\*([\d.]+))?(?:@([^@]+))?(?:@([^@]+))?$', t); assert m_, 'cannot read part: ' + t; return m_[1], m_[2], float(m_[3] or 1), m_[4], m_[5]
def merge_parts(a, b):
    """later parts replace earlier ones of the same kind; '-ears' takes a part away; '+x' adds a second one"""
    out = list(a)
    for t in b:
        n = word(t.lstrip('+-'))[0]; same = [i for i, x in enumerate(out) if word(x.lstrip('+'))[0] == n and (t[0] == '-' or x[0] != '+')]
        at = same[0] if same else len(out)   # a changed part keeps its place in the list, since later parts can sit on it
        if t[0] != '+': out = [x for i, x in enumerate(out) if i not in same]
        else: at = len(out)
        if t[0] != '-': out.insert(at, t)
    return out
def recipe(shapes, base, stage):
    """the shape of one form: the base recipe plus everything it has grown into so far"""
    r = json.loads(json.dumps(shapes[base])); r.setdefault('parts', []); r.setdefault('marks', [])
    for g in (r.get('grow') or [])[:stage]:
        g = {'parts': g} if isinstance(g, list) else g
        r['parts'] = merge_parts(r['parts'], g.get('parts', [])); r['marks'] = merge_parts(r['marks'], g.get('marks', []))
        for k, v in g.items():
            if k in ('parts', 'marks'): continue
            r[k] = {**r[k], **v} if isinstance(v, dict) and isinstance(r.get(k), dict) else v
    return r

def do_part(u, t):
    n, kind, s, col, col2 = word(t.lstrip('+')); m = u.m; c = u.c
    if kind == 'none': return
    if n in ('hat', 'hat2', 'hair'):
        fn = getattr(special, 'hat_%s' % kind, None) or getattr(special, 'hair_%s' % kind, None)
        return fn(u, s, col, col2) if fn else K.hat(u, kind, s, col)
    fn = special.EXTRA.get((n, kind))
    if fn: return fn(u, kind, s, col, col2)
    f = {'ears': lambda: K.ears(u, kind, s, inner=col or '#ffb0bc'), 'horns': lambda: K.horns(u, kind, s, col), 'wings': lambda: K.wings(u, kind, s, col, col2), 'tail': lambda: K.tail(u, kind, s, col, col2), 'tails': lambda: K.tail(u, 'fox', s, col, col2, int(kind[1:])),
         'scarf': lambda: K.scarf(u, col or 'extra'), 'collar': lambda: K.collar(u, kind or 'band', col or 'accent', col2), 'cape': lambda: K.cape(u, col or 'extra', col2 or 'accent', w=s), 'bowtie': lambda: K.bowtie(u, col or 'extra', s), 'gem': lambda: K.gem(u, kind or 'brow', col or 'extra', s), 'glasses': lambda: K.glasses(u, kind or 'round', col), 'mane': lambda: K.mane(u, col, s), 'ruff': lambda: K.ruff(u, col, s), 'beard': lambda: K.beard(u, kind or 'full', col or '#ffffff', s),
         'mask': lambda: K.mask(u), 'armour': lambda: K.armour(u, col or '#c4ccd8', col2 or 'accent'), 'aura': lambda: K.aura(u, col or 'accent'), 'crystals': lambda: K.crystals(u, col or 'accent', 5, s), 'dorsal': lambda: K.dorsal(u, col or 'accent', s, kind or 'spike'), 'claws': lambda: K.claws(u, col or '#f4eddc', s), 'cheeks': lambda: K.cheeks(u, col=col or '#ff8aa0'), 'whiskers': lambda: K.whiskers(u, col or K.INK), 'beak': lambda: K.beak(u, kind, col or '#ffb02a', s)}.get(n)
    if f: return f()
    fn = getattr(special, 'p_' + n, None); assert fn, 'unknown part ' + t; return fn(u, kind, s, col, col2)

def nose(u, n_): return special.nose_x(u, n_[0], n_[2]) if n_[0] in ('long', 'tengu') else K.nose(u, n_[0], n_[2], n_[3] or K.INK)
def other_face(u, rec, h, st, e, rest):
    """gives an extra head (hydra, three-headed dog, chimera's goat) the same eyes, mouth, ears and horns"""
    hc, r, b, R = h; m = u.m; goat = isinstance(R, str); names = ('head_c', 'hr', 'head_R', 'head_up', 'head_f', 'head_bone', 'jaw_bone', 'muz'); keep = {k: getattr(u, k) for k in names}; bones = dict(m.bones); n0 = len(m.hard)
    for x in ('eye.L', 'eye.R', 'ear.L', 'ear.R'): m.bones.pop(x, None)
    R = np.eye(3) if goat else R; u.head_c, u.hr, u.head_R, u.head_up, u.head_f, u.head_bone, u.jaw_bone = hc, r, R, R[:, 1], R[:, 2], b, b; u.muz = getattr(u, 'hmuz', {}).get(b) or dict(c=hc, r=float(np.mean(r)), w=15, nose=-6, k=1.)
    if goat: K.eyes(u, 'slit', w=.06, h=.07, iris='#ffd84a'); K.ears(u, 'goat', .8); K.horns(u, 'goat', .9); K.mouth(u, 'smile')
    else:
        K.eyes(u, st, **e)
        if rec.get('nose'): nose(u, word(rec['nose']))
        if rec.get('mouth') and rec['mouth'] != 'none': mm = rec['mouth'].split('+'); K.mouth(u, word(mm[0])[0], None, teeth=mm[1] if len(mm) > 1 else None)
        for t in rest:
            if word(t.lstrip('+'))[0] in ('ears', 'horns'): do_part(u, t)
    for q in m.hard[n0:]: q['bone'] = b
    for k, v in keep.items(): setattr(u, k, v)
    m.bones = bones

CLAY_FIRST = ('tail', 'tails', 'ruff', 'furcape', 'heads', 'goathead', 'arms', 'cloudpuffs', 'springbase', 'mimic')   # melt into the body, so they go on before the face
def build(sp, rec, stage):
    u = plans.Uni(sp, rec, stage); m = u.m; look = u.look; stagebig = stage
    def slot(name, default=None):
        w = (rec.get('wear') or {}).get(name)
        if not w: return default if default is not None else u.skin
        p = w.split(' '); return u.c(p[0], float(p[2]) if len(p) > 2 else 0, p[1] if len(p) > 1 else 'cloth', '#8a5a3a')
    u.slot = slot; allp = [word(p.lstrip('+')) for p in rec['parts']]; u.rec_has = lambda n, k=None: any(p[0] == n and (k is None or p[1] == k) for p in allp) or (k == 'fox' and any(p[0] == 'tails' for p in allp))
    u.eartip = rec.get('earTip'); tr = rec.get('tris', 3300 + 350 * stage); g = m.clay('body', rec.get('res', .042), tr); u.body = g; o = plans.PLANS[rec['plan']](u, g); u.o = o
    for t in rec['parts']:
        if u.rec_has('tail', 'fluff') and u.rec_has('cape') and word(t.lstrip('+'))[:2] == ('tail', 'fluff'): continue   # a bunny tail is under the cape
        if word(t.lstrip('+'))[0] in CLAY_FIRST: do_part(u, t)
    for t in rec['marks']:
        n, kind, s, col, col2 = word(t.lstrip('+')); fn = MK.MARKS[n](u, s); mat = kind or ('cloth' if n in MK.CLOTHES else u.mat); g.paint(fn, u.c(col or ('belly' if n in ('belly', 'bib', 'muzzle', 'mask', 'face', 'lower', 'blaze') else 'accent'), 0, mat), None if n in ('socks', 'gloves') or rec.get('markAll') else (u.slot('top'), u.slot('bottom')) if n in MK.CLOTHES else (u.skin,))
    f = rec.get('face') or {}; e = dict(rec.get('eyes') or {}); st = e.pop('style', 'cute')
    if stage: e['w'] = e.get('w', .13) * (1 - .06 * stage); e['h'] = e.get('h', .17) * (1 - .09 * stage)
    if stage and look.get('brows') == 'fierce' and not e.get('lid') and st in ('cute', 'open', 'slit', 'glow') and rec.get('fierce', True): e['tilt'] = e.get('tilt', 0) + .14 * stage
    if st != 'none': K.eyes(u, st, **e)
    if rec.get('nose'): n_ = word(rec['nose']); nose(u, n_)
    if rec.get('mouth') and rec['mouth'] != 'none': mm = rec['mouth'].split('+'); n_ = word(mm[0]); K.mouth(u, n_[0], None if n_[2] == 1 else u.muz['w'] * n_[2], teeth=mm[1] if len(mm) > 1 else None, **({'pitch': rec['mouthP']} if 'mouthP' in rec else {}))
    rest = [t for t in rec['parts'] if word(t.lstrip('+'))[0] not in CLAY_FIRST]
    for t in rest: do_part(u, t)
    for h in getattr(u, 'todo', []): other_face(u, rec, h, st, e, rest)
    m.build()
    # ---- size: every form fits the same frame; grown forms are bigger (look.size in data.js), never taller than 3.5
    R = [r for r in m.built.values()]; V = np.concatenate([r['V'] for r in R]); want = rec.get('size', 2.15) * float(look.get('size') or 1) * (1 + .05 * stage); lo, hi = V.min(0), V.max(0); solid = m.built['solid']['V']; H = solid[:, 1].max(); sd_ = m.built['solid']; J = sd_['J'][np.arange(len(solid)), sd_['W'].argmax(1)]; nowing = ~np.isin(J, [i for i, b in enumerate(m.bones) if b.startswith('wing')]); H = max(solid[nowing, 1].max(), H / 1.3); wide = max(-lo[0], hi[0]); deep = np.percentile(solid[:, 2], 98) - np.percentile(solid[:, 2], 2); k = min(want / H, rec.get('maxDeep', 2.8) * (1 + .16 * stage) * float(look.get('size') or 1) / deep, rec.get('maxWide', 1.7 if want < 2.5 else 2.15) * (1 + .2 * stage) / wide, 3.5 / solid[:, 1].max())
    zmid = rec.get('z', None); body_z = (np.percentile(solid[:, 2], 4) + np.percentile(solid[:, 2], 96)) / 2 if zmid is None else zmid; off = A(0, 0, -body_z * .85)
    if rec['plan'] == 'tree' or any(word(t.lstrip('+'))[0] == 'cloudbase' for t in rec['parts']):   # roots and clouds rest on the ground (a touch into it), they don't sink away in it
        off[1] = max(0, -min(r['V'][:, 1].min() for n, r in m.built.items() if n in ('solid', 'ghost') and len(r['V'])) - SINK['tree' if rec['plan'] == 'tree' else 'cloud'] / k)
    for r in R: r['V'] = (r['V'] + off) * k
    m.bones = {b: ((p + (off if b not in ('root', 'move') else 0)) * k, par) for b, (p, par) in m.bones.items()}; u.size_k = k; u.floats *= k
    m.info = {'kind': 'uni', 'id': sp['id'], 'height': float(H * k), 'radius': float(max(.7, min(1.3, u.girth * k * 1.2)))}
    return u

def load(): return json.loads(subprocess.check_output(['node', os.path.join(HERE, 'dump.mjs')], cwd=ROOT))
DATA = None
SINK = {'tree': .27, 'cloud': .1}   # how far a tree's trunk and a cloud go into the ground
def one(job):
    sp, shapes, out = job; t = time.time()
    try:
        base, stage = sp['line'], sp['stage']; u = build(sp, recipe(shapes, base, stage), stage); cl = anim.clips(u); path = os.path.join(out, sp['id'] + '.glb'); write_glb(path, u.m, cl, u.m.info)
        P_ = u.m.built['solid']['V']   # r and w: how far it reaches to any side, and sideways (the battle and catch screens fit big ones with these)
        return sp['id'], {'file': 'models/%s.glb' % sp['id'], 'anims': list(cl), 'tris': u.m.tris(), 'kb': round(os.path.getsize(path) / 1024), 'r': round(float(np.percentile(np.hypot(P_[:, 0], P_[:, 2]), 99)), 2), 'w': round(float(np.percentile(np.abs(P_[:, 0]), 99)), 2)}, time.time() - t, None
    except Exception: return sp['id'], None, time.time() - t, traceback.format_exc(limit=-3)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default=''); ap.add_argument('--lines', default=''); ap.add_argument('--land', default=''); ap.add_argument('--stage', default=''); ap.add_argument('--out', default=''); ap.add_argument('--jobs', type=int, default=os.cpu_count()); ap.add_argument('--no-squash', action='store_true'); a = ap.parse_args()
    d = load(); shapes = d['shapes']; only, lines = set(filter(None, a.only.split(','))), set(filter(None, a.lines.split(','))); out = os.path.abspath(a.out or os.path.join(ROOT, 'models', 'unis')); os.makedirs(out, exist_ok=True)
    pick = [s for s in d['unis'] if (not only and not lines or s['id'] in only or s['line'] in lines) and (not a.land or s['land'] in a.land.split(',')) and (not a.stage or str(s['stage']) in a.stage.split(','))]
    miss = [s['id'] for s in pick if s['line'] not in shapes]; pick = [s for s in pick if s['line'] in shapes]
    if miss: print('no shape in js/uni-shapes.js yet for', len(miss), 'forms:', ', '.join(miss[:12]))
    done, bad, t0 = {}, 0, time.time(); jobs = [(s, shapes, out) for s in pick]
    ex = ProcessPoolExecutor(a.jobs) if a.jobs > 1 and len(jobs) > 1 else None
    for id_, info, dt, err in (ex.map(one, jobs) if ex else map(one, jobs)):
        if err: bad += 1; print('FAILED', id_, err)
        else: done[id_] = info; print('%-14s %5d tris %4d KB %.1fs' % (id_, info['tris'], info['kb'], dt), flush=True)
    if not a.no_squash and done:
        r = subprocess.run(['node', os.path.join(ROOT, 'tools/blender/squash_glb.mjs')] + [os.path.join(out, i + '.glb') for i in done], cwd=ROOT, capture_output=True, text=True)
        for line in r.stdout.splitlines():
            q = json.loads(line) if line.startswith('{') else {}
            if 'after' in q: done[os.path.basename(q['file'])[:-4]]['kb'] = round(q['after'] / 1024)
            elif 'error' in q: print('not compressed:', q)
        if r.returncode: print(r.stderr[-300:])
    if not a.out: manifest(done)
    if done: print('%d models in %.0fs, %d failed, average %.0f KB, %.0f triangles' % (len(done), time.time() - t0, bad, np.mean([x['kb'] for x in done.values()]), np.mean([x['tris'] for x in done.values()])))
def manifest(done):
    p = os.path.join(ROOT, 'js', 'model-manifest.js'); src = open(p).read()
    for k, e in done.items():
        e['file'] = 'models/unis/%s.glb?v=%s' % (k, hashlib.md5(open(os.path.join(ROOT, 'models', 'unis', k + '.glb'), 'rb').read()).hexdigest()[:6])   # a changed model gets a new address, so phones never mix old and new
        line = '  %s: { file: %s, anims: %s, tris: %d, kb: %d, r: %s, w: %s },' % (json.dumps(k), json.dumps(e['file']), json.dumps(e['anims']), e['tris'], e['kb'], e['r'], e['w']); src, n = re.subn(r'(?m)^  "%s": .*$' % re.escape(k), lambda _: line, src)
        if not n: src = src.replace('\n};', '\n' + line + '\n};')
    open(p, 'w').write(src)
if __name__ == '__main__': main()
