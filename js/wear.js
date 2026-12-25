/* =====================================================================
   Uni-mons — PUTTING THE EXPLORER TOGETHER            (guide: docs/OUTFITS.md, "Layers")
   Takes a look (js/outfits.js) and the 3D pieces (models/explorer, made by
   tools/blender/make_outfits.py) and makes them fit each other on one body:
     · hair stays under a hat, inside a hood, below a headband, and a small
       hat (a crown, ears) sits on top of big hair
     · a coat hides the trousers under it, boots hide their legs
     · long hair lies flat behind a backpack or falls over a cape
     · wings and banners lean back from a wide brim
   Every piece fits every other piece without hand work: the shapes are
   measured here. The few numbers worth changing are the settings below.
   ===================================================================== */
import * as THREE from 'three';
import { setTrainerHooks, fetchGLTF, recolour, toonMat, outlineMat, uniMat, uniOutline } from './models.js?v=20261225.0651';
import { OUTFIT_MANIFEST } from './outfit-manifest.js?v=20261225.0651';

/* ---------- settings ---------- */
const TUCK = { pull: .07, boot: .025, soft: .03, drop: .06, whole: .03 };   // how far cloth is pulled in under a coat and in a boot, over what height that starts, how far inside it is left out, and how far a skirt may peep out below before a longer coat hides all of it
const HAT = { gap: .035, spread: 1.5, hood: 1.62, most: .8, touch: .03 };   // space between hair and hat; how fast hair puffs out again below a brim; hair lower than `hood` stays inside a hood; the most a small hat is lifted by big hair, and how deep it sinks in
const LONG_HAIR = { from: 2.05, lift: .065, back: .45, press: .22 };        // below `from` hair lies `lift` off the head, `back` from the middle of the body further down; press: how much of its thickness is left there
const BEHIND_HAT = { gap: .04, lean: .42, float: .7, from: .7, to: 1.5, straps: -.42 };   // space left behind the hat; the furthest a piece may lean and a floating one may move (one that needs more stays where it is); between which heights it leans; anything nearer the body than `straps` stays put
const UNDER_HOOD = 1.52;                                                    // a high collar is left out above this height when a hood is worn
const SHEER_OPACITY = .62;                                                  // see-through cloth and glass: 0 = invisible, 1 = solid

/* ---------- tables from outfits.js ---------- */
let D = null, ITEM = {}, colouring = null;
const HC = [0, 2, 0], HS = [.64, .6, .6];                                   // the head: middle and half sizes (tools/explorer/kit.py)
const partOf = (look, sl) => ITEM[look[sl]]?.part;
const info = (part) => D.parts[part] || {};
/* what the hair does under this hat: cap (under it), hood (inside it), keep (around it), hide (gone) */
export const hairMode = (look) => { const p = partOf(look, 'hat'); return p ? info(p).hair || 'cap' : 'none'; };
function partsOf(look) { const out = []; for (const sl of D.slots) { const p = partOf(look, sl.id); if (p && !(sl.id === 'hair' && hairMode(look) === 'hide')) out.push(p); } return out; }
export const filesOf = (look) => partsOf(look).map((p) => OUTFIT_MANIFEST[p]?.file).filter(Boolean);
export const preload = (look) => { for (const f of filesOf(look)) fetchGLTF(f); };
/* mesh names: p_<part>, + __g for what glows, __s for see-through cloth */
const base = (n) => n.replace(/__[gs]$/, '');

/* ---------- remade shapes are kept with the shape they came from ---------- */
const MADE = new WeakMap();
function once(g, key, make) { let by = MADE.get(g); if (!by) MADE.set(g, by = {}); return by[key] || (by[key] = make()); }
function reshape(g, pos, idx) {
  const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a);
  if (pos) t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setIndex(idx || g.index); t.userData.keep = true; t.userData.sculpted = g.userData.sculpted;
  (g.userData.made = g.userData.made || []).push(t); return t;                // models.js frees these together with g
}
const indexOf = (g) => g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
const points = (g) => { const P = g.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a[i * 3] = P.getX(i); a[i * 3 + 1] = P.getY(i); a[i * 3 + 2] = P.getZ(i); } return a; };
const without = (ix, gone) => { const out = []; for (let i = 0; i < ix.length; i += 3) if (!gone[ix[i]] && !gone[ix[i + 1]] && !gone[ix[i + 2]]) out.push(ix[i], ix[i + 1], ix[i + 2]); return out; };

/* ---------- trousers under a coat, legs in boots ----------
   `covers` on a part says which heights it hides: { above: .78 } on a jacket, { below: .38 } on a boot */
let solo = false;
/* pictures of a single piece show all of it: nothing is tucked in or pushed back while `make` runs */
export function alone(on, make) { solo = on; try { return make(); } finally { solo = false; } }
function coverOf(look) {
  if (solo) return null;
  let above = Infinity, below = -Infinity;
  for (const sl of ['top', 'shoes', 'back']) { const c = info(partOf(look, sl)).covers; if (!c) continue; if (c.above !== undefined) above = Math.min(above, c.above); if (c.below !== undefined) below = Math.max(below, c.below); }
  return above < Infinity || below > -Infinity ? { above, below } : null;
}
function tucked(g, cover) {
  return once(g, 'tuck' + cover.above + '|' + cover.below, () => {
    const pos = points(g), N = g.attributes.normal, n = N.count, gone = new Uint8Array(n); let low = Infinity; for (let i = 0; i < n; i++) low = Math.min(low, pos[i * 3 + 1]); const none = low > cover.above - TUCK.whole;
    for (let i = 0; i < n; i++) {
      const y = pos[i * 3 + 1], d = Math.max(y - cover.above, cover.below - y), k = Math.max(0, Math.min(1, d / TUCK.soft)) * (y > cover.above ? TUCK.pull : TUCK.boot); gone[i] = none || d > TUCK.drop ? 1 : 0;
      pos[i * 3] -= N.getX(i) * k; pos[i * 3 + 1] -= N.getY(i) * k; pos[i * 3 + 2] -= N.getZ(i) * k;
    }
    return reshape(g, pos, without(indexOf(g), gone));
  });
}

/* ---------- hair and hats ----------
   The space round the head is cut into directions (like a globe). For each one we measure how far off the
   head the hat is, let the hair be a little closer than that, and let it puff out again beside the hat. */
const NT = 40, NP = 72, dT = Math.PI / NT, dP = 2 * Math.PI / NP;
function place(x, y, z, o) {                                                // -> o = [how far off the head, direction down, direction round]
  const a = (x - HC[0]) / HS[0], b = (y - HC[1]) / HS[1], c = (z - HC[2]) / HS[2], r = Math.sqrt(a * a + b * b + c * c) || 1e-6;
  o[0] = (r - 1) * .61; o[1] = Math.acos(Math.max(-1, Math.min(1, b / r))); o[2] = Math.atan2(c, a) + Math.PI; o[3] = r; return o;
}
const cell = (o) => Math.min(NT - 1, Math.floor(o[1] / dT)) * NP + Math.min(NP - 1, Math.floor(o[2] / dP));
function inside(list, lift = 0) {                                           // how far off the head the hat's inner side is, in every direction
  const m = new Float32Array(NT * NP).fill(9), o = [];
  for (const g of list) {
    const p = points(g), ix = indexOf(g);
    for (let i = 0; i < ix.length; i += 3) {
      const A = ix[i] * 3, B = ix[i + 1] * 3, C = ix[i + 2] * 3; if (Math.max(p[A + 1], p[B + 1], p[C + 1]) < 1.5) continue;
      const n = Math.max(1, Math.min(14, Math.ceil(Math.sqrt(Math.max((p[A] - p[B]) ** 2 + (p[A + 1] - p[B + 1]) ** 2 + (p[A + 2] - p[B + 2]) ** 2, (p[A] - p[C]) ** 2 + (p[A + 1] - p[C + 1]) ** 2 + (p[A + 2] - p[C + 2]) ** 2, (p[C] - p[B]) ** 2 + (p[C + 1] - p[B + 1]) ** 2 + (p[C + 2] - p[B + 2]) ** 2)) / .045)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const a = u / n, b = v / n, c = 1 - a - b; place(p[A] * a + p[B] * b + p[C] * c, p[A + 1] * a + p[B + 1] * b + p[C + 1] * c + lift, p[A + 2] * a + p[B + 2] * b + p[C + 2] * c, o); if (o[0] < -.02) continue; const k = cell(o); if (o[0] < m[k]) m[k] = o[0];
      }
    }
  }
  return m;
}
function room(m) {                                                          // the same, as room for hair: a little less, and more and more next to the hat
  const r = Float32Array.from(m, (v) => v > 8 ? 9 : Math.max(.004, v - HAT.gap)), st = HAT.spread * .6;
  for (let pass = 0; pass < 6; pass++) for (let q = 0; q < NT * NP; q++) {
    const i = pass % 2 ? NT * NP - 1 - q : q, t = Math.floor(i / NP), p = i % NP, a = dT * st, b = dP * Math.max(.12, Math.sin((t + .5) * dT)) * st;
    let v = r[i]; if (t) v = Math.min(v, r[i - NP] + a); if (t < NT - 1) v = Math.min(v, r[i + NP] + a); v = Math.min(v, r[t * NP + (p + 1) % NP] + b, r[t * NP + (p + NP - 1) % NP] + b); r[i] = v;
  }
  return r;
}
const ROOMS = new Map();                                                    // hat part (and lift) -> room
function roomOf(hat, list, lift) { const k = hat + '|' + lift.toFixed(2); if (!ROOMS.has(k)) ROOMS.set(k, room(inside(list, lift))); return ROOMS.get(k); }
/* a small hat on big hair: how much higher it sits */
const LIFTS = new Map();
function liftOf(hat, hatList, hair, hairList) {              // sits: "over" on a part floats clear of the hair, sits: true rests on it
  const k = hat + '|' + hair; if (LIFTS.has(k)) return LIFTS.get(k);
  const m = inside(hatList), top = new Float32Array(NT * NP).fill(-1), o = [];
  for (const g of hairList) { const p = points(g); for (let i = 0; i < p.length; i += 3) { place(p[i], p[i + 1], p[i + 2], o); if (o[1] > 1.35) continue; const c = cell(o); top[c] = Math.max(top[c], o[0]); } }
  const need = []; for (let i = 0; i < m.length; i++) if (m[i] < 8 && top[i] > -.5 && m[i] < .45) need.push((top[i] - m[i]) / Math.max(.55, Math.cos((Math.floor(i / NP) + .5) * dT))); need.sort((a, b) => a - b);
  const over = info(hat).sits === 'over', v = need.length ? Math.max(0, Math.min(HAT.most, over ? need[need.length - 1] + HAT.touch * 2 : need[Math.floor(need.length * .72)] - HAT.touch)) : 0; LIFTS.set(k, v > .02 ? v : 0); return LIFTS.get(k);
}
const raised = (g, by) => by ? once(g, 'up' + by.toFixed(2), () => { const p = points(g); for (let i = 1; i < p.length; i += 3) p[i] += by; return reshape(g, p); }) : g;
function underHat(g, key, r, hood) {
  return once(g, 'hat' + key + (hood ? 'h' : ''), () => {
    const p = points(g), n = p.length / 3, gone = new Uint8Array(n), o = []; let any = 0;
    for (let i = 0; i < n; i++) {
      const j = i * 3; place(p[j], p[j + 1], p[j + 2], o); const t = Math.max(0, Math.min(NT - 1, o[1] / dT - .5)), q = o[2] / dP - .5 + NP, t0 = Math.floor(t), q0 = Math.floor(q), ft = t - t0, fq = q - q0, t1 = Math.min(NT - 1, t0 + 1);
      const most = (r[t0 * NP + q0 % NP] * (1 - fq) + r[t0 * NP + (q0 + 1) % NP] * fq) * (1 - ft) + (r[t1 * NP + q0 % NP] * (1 - fq) + r[t1 * NP + (q0 + 1) % NP] * fq) * ft;
      if (o[0] > most) { const k = (1 + most / .61) / o[3]; for (let a = 0; a < 3; a++) p[j + a] = HC[a] + (p[j + a] - HC[a]) * k; any = 1; }
      if (hood && p[j + 1] < HAT.hood) { gone[i] = 1; any = 1; }
    }
    return any ? reshape(g, p, hood ? without(indexOf(g), gone) : null) : g;
  });
}

/* ---------- long hair and something on the back ----------
   covers: { hair: 1.62 } (a high collar): hair below that height is inside it. hairLies: .56 (a flat cape): the hair falls over it */
function flatHair(g, cut, back) {
  return once(g, `flat${cut}|${back}`, () => {
    const p = points(g), n = p.length / 3, gone = new Uint8Array(n); let any = 0;
    for (let i = 0; i < n; i++) {
      let x = p[i * 3], z = p[i * 3 + 2]; const y = p[i * 3 + 1]; if (y >= LONG_HAIR.from) continue;
      const h = Math.sqrt(Math.max(0, 1 - ((y - 2) / .6) ** 2)), k = Math.min(1, (LONG_HAIR.from - y) / .2), far = Math.max(.6 * h + LONG_HAIR.lift, back) - .05; if (z < -far) { z = -far - (-z - far) * (1 - k * (1 - LONG_HAIR.press)); any = 1; }
      if (cut) { const w = Math.max(.64 * h + LONG_HAIR.lift, .3); if (Math.abs(x) > w && z < .25) { x = Math.sign(x) * w; any = 1; } if (y < cut && z < .25) { gone[i] = 1; any = 1; } }
      p[i * 3] = x; p[i * 3 + 2] = z;
    }
    return any ? reshape(g, p, cut ? without(indexOf(g), gone) : null) : g;
  });
}

/* ---------- a hood or a wide brim and something on the back ----------
   the generator measures how far each hat sticks out behind the head (`reach` in outfit-manifest.js). floats: true on a part moves all of it back */
function behindHat(list, hat, part) {
  const reach = OUTFIT_MANIFEST[hat]?.reach, d = D.parts[part]; if (!reach || !d || d.hairLies || d.covers) return list;   // a cape goes under the hood
  const key = 'behind:' + hat, known = list.map((g) => MADE.get(g)?.[key]); if (known.every(Boolean)) return known;
  const rows = new Map(reach.map(([y, r, w]) => [Math.round(y * 10), [r, w]])), floats = d.floats, at = (y) => floats ? 1 : Math.max(.01, Math.min(1, (y - BEHIND_HAT.from) / (BEHIND_HAT.to - BEHIND_HAT.from))); let push = 0;
  for (const g of list) {
    const p = points(g), ix = indexOf(g);
    for (let i = 0; i < ix.length; i++) {                                   // walk every edge in small steps, so a long pole can't slip past a thin brim
      const a = ix[i] * 3, b = ix[i % 3 === 2 ? i - 2 : i + 1] * 3, x = p[a], y = p[a + 1], z = p[a + 2], X = p[b] - x, Y = p[b + 1] - y, Z = p[b + 2] - z, n = Math.max(1, Math.ceil(Math.hypot(X, Y, Z) / .08));
      for (let k = 0; k < n; k++) { const t = k / n, zz = z + Z * t; if (zz > BEHIND_HAT.straps) continue; const r = rows.get(Math.round((y + Y * t) * 10)); if (!r) continue; const e = 1 - ((x + X * t) / r[1]) ** 2; if (e > 0) push = Math.max(push, (zz + r[0] * Math.sqrt(e) + BEHIND_HAT.gap) / at(y + Y * t)); }
    }
  }
  if (push > BEHIND_HAT[floats ? 'float' : 'lean']) push = 0;
  return list.map((g) => once(g, key, () => {
    if (push <= .01) return g; const p = points(g);
    for (let i = 0; i < p.length; i += 3) p[i + 2] -= push * at(p[i + 1]) * Math.max(0, Math.min(1, (BEHIND_HAT.straps + .06 - p[i + 2]) / .06));
    return reshape(g, p);
  }));
}

/* something that floats behind you (a portal, a planet) keeps clear of big hair */
function behindHair(list, hair) {
  const box = (gs, front) => { let lo = 9, hi = -9, z = front ? -9 : 9; for (const g of gs) { const p = points(g); for (let i = 0; i < p.length; i += 3) { if (front && p[i + 2] > BEHIND_HAT.straps) continue; lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); z = front ? Math.max(z, p[i + 2]) : z; } } return [lo, hi, z]; };
  const [lo, hi, z] = box(list, true); let far = 9; for (const g of hair) { const p = points(g); for (let i = 0; i < p.length; i += 3) if (p[i + 1] > lo && p[i + 1] < hi) far = Math.min(far, p[i + 2]); }
  const push = Math.min(BEHIND_HAT.float, z - far + BEHIND_HAT.gap); if (z < -8 || push <= .01) return list;
  return list.map((g) => once(g, 'float' + push.toFixed(2), () => { const p = points(g); for (let i = 2; i < p.length; i += 3) if (p[i] <= BEHIND_HAT.straps) p[i] -= push; return reshape(g, p); }));
}

/* ---------- dressing ---------- */
function dress(gl, look, colours, tag) {
  const bones = {}, own = new Map(); let body = null;                       // own: mesh name -> the meshes of that shape (its ink outline shares it)
  gl.root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const byGeo = new Map(); gl.root.traverse((o) => { if (o.isMesh) { if (!byGeo.has(o.geometry)) byGeo.set(o.geometry, []); byGeo.get(o.geometry).push(o); } });
  for (const list of byGeo.values()) { const m = list.find((o) => o.name.startsWith('p_')); if (!m) continue; list.forEach((o) => { o.visible = false; }); own.set(m.name, list); if (m.name === 'p_body') { body = m; list.forEach((o) => { o.visible = true; }); } }
  if (!body) return;
  // every piece of the look: { part, meshes: [{ name, geo, list | src }] }
  const pieces = {};
  for (const sl of D.slots) {
    const part = partOf(look, sl.id); if (!part || (sl.id === 'hair' && hairMode(look) === 'hide')) continue;
    const mine = [...own.keys()].filter((n) => base(n) === 'p_' + part), out = { part, meshes: [] };
    if (mine.length) for (const n of mine) out.meshes.push({ name: n, geo: own.get(n)[0].geometry, list: own.get(n) });
    else { const url = OUTFIT_MANIFEST[part]?.file, e = url && fetchGLTF(url); if (e?.gltf) e.gltf.scene.traverse((src) => { if (src.isSkinnedMesh) out.meshes.push({ name: src.name, src, url, geo: recolour(url, src, colours, tag) }); }); }
    if (out.meshes.length) pieces[sl.id] = out;
  }
  const { hair, hat, back, neck, bottoms } = pieces, mode = hairMode(look), all = (x) => x.meshes.map((m) => m.geo);
  if (hair) {
    if (hat) {
      const list = hat.meshes.filter((m) => mode !== 'keep' || info(hat.part).sits || !m.name.endsWith('__g')).map((m) => m.geo), up = info(hat.part).sits ? liftOf(hat.part, list, hair.part, all(hair)) : 0;
      if (up) hat.meshes.forEach((m) => { m.geo = raised(m.geo, up); });
      if (list.length) { const r = roomOf(hat.part, list, up); hair.meshes.forEach((m) => { m.geo = underHat(m.geo, hat.part + up.toFixed(2), r, mode === 'hood'); }); }
    }
    const onBack = info(back?.part), cut = Math.max(onBack.covers?.hair || 0, info(neck?.part).covers?.hair || 0), lies = back ? onBack.hairLies || LONG_HAIR.back : cut ? LONG_HAIR.back : 0;
    if (lies) hair.meshes.forEach((m) => { m.geo = flatHair(m.geo, cut, lies); });
  }
  if (hat && (mode === 'hood' || mode === 'hide')) for (const x of [back, neck]) if (x && info(x.part).covers?.hair) x.meshes.forEach((m) => { m.geo = tucked(m.geo, { above: UNDER_HOOD, below: -Infinity }); });   // a high collar folds away under a hood
  if (back && hat) { const l = behindHat(all(back), hat.part, back.part); back.meshes.forEach((m, i) => { m.geo = l[i]; }); }
  if (back && hair && info(back.part).floats) { const l = behindHair(all(back), all(hair)); back.meshes.forEach((m, i) => { m.geo = l[i]; }); }
  const cover = coverOf(look); if (bottoms && cover) bottoms.meshes.forEach((m) => { m.geo = tucked(m.geo, cover); });
  for (const x of Object.values(pieces)) for (const m of x.meshes) if (m.list) m.list.forEach((o) => { o.visible = true; o.geometry = m.geo; }); else attach(m, body, bones);
}
function attach({ src, geo, url }, body, bones) {
  const sk = src.skeleton, hd = sk.bones.findIndex((b) => b.name === 'head'), mapped = sk.bones.map((b) => bones[b.name] || bones.head), inv = sk.bones.map((b, i) => sk.boneInverses[bones[b.name] ? i : hd]);   // a bone this explorer doesn't have moves with the head
  if (mapped.some((b) => !b) || inv.some((m) => !m)) return console.warn('[outfits] rig mismatch in', url);
  const skel = new THREE.Skeleton(mapped, inv), glow = !!src.userData.unis_glow, sheer = !!src.userData.unis_sheer, fine = geo.userData.sculpted, put = (mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; body.parent.add(m); return m; };
  const m = put(glow ? new THREE.MeshBasicMaterial({ vertexColors: true }) : fine && !sheer ? uniMat() : toonMat({ vertexColors: true })); m.name = src.name;
  if (sheer) { Object.assign(m.material, { transparent: true, opacity: +src.userData.unis_sheer < 1 ? +src.userData.unis_sheer : SHEER_OPACITY, depthWrite: false, side: THREE.DoubleSide }); m.renderOrder = 2; }   // a veil, glass: no outline
  if (!glow && !sheer) put(fine ? uniOutline() : outlineMat());
}

/* ---------- your own explorer is dressed again whenever your look changes ---------- */
export const SELF = new Set();
/* outfits.js hands over its tables: { data: OUTFITS, items, mine(): your look, clean(look), colours(look, faction) } */
export function setup(o) {
  D = o.data; ITEM = o.items; colouring = o;
  setTrainerHooks({ prepare(colour, look) {
    const self = !look, L = self ? o.mine() : o.clean(look), colours = o.colours(L, colour), tag = 'o:' + JSON.stringify(colours);
    return { colours, tag, tint: colours['top.main'] || colour, files: filesOf(L), track: (holder) => { if (self) { for (const h of SELF) if (!h.parent) SELF.delete(h); SELF.add(holder); } }, dress: (holder, gl) => dress(gl, L, colours, tag) };
  } });
}
