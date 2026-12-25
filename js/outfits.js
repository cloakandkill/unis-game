/* =====================================================================
   EPIC / UNIS — TRAINER OUTFITS, CHALLENGES & CUSTOMIZE SCREEN
   Everything is driven by OUTFITS and CHALLENGES at the end of data.js
   (guide: docs/OUTFITS.md). This module:
     · keeps the player's look + wardrobe in the save (S.look, S.wardrobe)
     · dresses every explorer model (models.js playerModel calls the hooks
       registered here): base parts live in models/player.glb, the rest are
       lazy-loaded from models/outfit/<part>.glb and bound to the same
       skeleton by bone name, recoloured from data.js
     · tracks challenges (stats from S.stats + the collection) and unlocks
       rewards, rolls rare outfit finds in chests
     · draws the customize sheet with a live rotating 3D preview
   game.js only calls: init, repairOutfit, check, chestFind, chestFindRow,
   visit, publicLook, avatarSvg, openCustomize, devUnlockAll, menuRow.
   ===================================================================== */
import * as HOL from './holidays.js?v=20261225.0246';   // holiday pieces: how to get them (docs/HOLIDAYS.md)
import * as EVO from './evolve.js?v=20261225.0246';
import * as RW from './rewards.js?v=20261225.0246';   // a finished challenge waits there until the player claims it (docs/REWARDS.md)
import * as THREE from 'three';
import { setTrainerHooks, playerModel, dressPlayer, fetchGLTF, recolour, toonMat, outlineMat, blobShadow, disposeTree } from './models.js?v=20261225.0246';
import { OUTFIT_MANIFEST, OUTFIT_ICONS } from './outfit-manifest.js?v=20261225.0246';

const D = typeof OUTFITS !== 'undefined' ? OUTFITS : { slots: [], items: [], parts: {}, skinTones: [], hairColours: [], eyeColours: [], defaultLook: {} };
const CH = typeof CHALLENGES !== 'undefined' ? CHALLENGES : [];
const ITEM = Object.fromEntries(D.items.map((i) => [i.id, i]));
const SLOT = Object.fromEntries(D.slots.map((s) => [s.id, s]));
const ICONS = new Set(OUTFIT_ICONS || []);
const HEX = /^#[0-9a-f]{6}$/i;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rarityOf = (it) => (typeof RARITY !== 'undefined' && RARITY[it.rarity]) || { label: it.rarity || '', colour: '#9aa4ad' };
const landName = (l) => (typeof LANDS !== 'undefined' && LANDS[l]?.name) || l;

let X = null;   // context from game.js: { S(), save(), toast(), modal(), openSheet(), closeSheet(), idle(), faction() }
const S = () => X?.S?.() || null;

/* ---------- data checks (console only, so a typo in data.js is easy to find) ---------- */
for (const it of D.items) {
  if (!SLOT[it.slot]) console.warn('[outfits] item', it.id, 'has unknown slot', it.slot);
  if (!D.parts[it.part]) console.warn('[outfits] item', it.id, 'has unknown part', it.part);
  if (it.unlock?.challenge && !CH.some((c) => c.id === it.unlock.challenge)) console.warn('[outfits] item', it.id, 'names unknown challenge', it.unlock.challenge);
}

/* =============================== save =============================== */
/* S.look     { skin, hairColour, eyes, hair, hat, face, top, bottoms, shoes, back, neck, var: { itemId: variant } }
   S.wardrobe { owned: { itemId: 1 }, done: { challengeId: time }, fresh: { itemId: 1 }, pity: n }
   S.stats    + wins, lands { land: 1 }, chestsBy { land: n }                                         */
export function repairOutfit(s) {
  s.stats = s.stats || {};
  s.stats.wins = +s.stats.wins || 0;
  if (!s.stats.lands || typeof s.stats.lands !== 'object') s.stats.lands = {};
  if (!s.stats.chestsBy || typeof s.stats.chestsBy !== 'object') s.stats.chestsBy = {};
  const w = s.wardrobe = s.wardrobe && typeof s.wardrobe === 'object' ? s.wardrobe : {};
  w.owned = clean(w.owned, (k) => ITEM[k]); w.done = clean(w.done, (k) => CH.some((c) => c.id === k)); w.fresh = clean(w.fresh, (k) => ITEM[k]);
  w.pity = +w.pity || 0;
  s.look = sanitizeLook(s.look, (id) => ownedIn(s, id));
  return s;
}
function clean(o, ok) { const r = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (ok(k)) r[k] = v; return r; }
const ownedIn = (s, id) => !!ITEM[id] && (ITEM[id].unlock === 'start' || !!s?.wardrobe?.owned?.[id]);
export const owns = (id) => ownedIn(S(), id);
export const item = (id) => ITEM[id] || null;
export { rarityOf };
export function reveal(id, why) { if (ITEM[id]) { QUEUE.push({ it: ITEM[id], why }); pump(); } }   // the "New outfit piece!" pop-up

/* a look that only uses items that exist (and pass `ok`); missing slots get the default */
function sanitizeLook(l, ok = () => true) {
  const d = D.defaultLook, out = { var: {} };
  l = l && typeof l === 'object' ? l : {};
  out.skin = HEX.test(l.skin) ? l.skin : d.skin;
  out.hairColour = HEX.test(l.hairColour) ? l.hairColour : d.hairColour;
  out.eyes = HEX.test(l.eyes) ? l.eyes : d.eyes;
  for (const sl of D.slots) {
    const v = l[sl.id];
    if (v === null && sl.none) out[sl.id] = null;
    else if (v && ITEM[v] && ITEM[v].slot === sl.id && ok(v)) out[sl.id] = v;
    else out[sl.id] = d[sl.id] ?? null;
  }
  if (l.var && typeof l.var === 'object') for (const [k, v] of Object.entries(l.var)) if (ITEM[k]?.variants && Number.isInteger(v) && v >= 0 && v <= ITEM[k].variants.length) out.var[k] = v;
  return out;
}
const myLook = () => S()?.look || sanitizeLook(null);

/* =============================== colours =============================== */
function itemColours(it, v) {
  const c = { ...(it.colours || it.variants?.[0] || {}) };
  if (v && it.variants?.[v - 1]) Object.assign(c, it.variants[v - 1]);   // variant 0 = the item's own colours, 1.. = variants[0..]
  delete c.name; return c;
}
/* palette dict the models are recoloured with (sources: skin, hair, eyes, <slot>.main/trim/detail) */
export function lookColours(look, faction) {
  const c = { skin: look.skin, hair: look.hairColour, eyes: look.eyes, faction };
  for (const sl of D.slots) {
    const it = ITEM[look[sl.id]]; if (!it) continue;
    for (const [k, v] of Object.entries(itemColours(it, look.var?.[it.id]))) c[`${sl.id}.${k}`] = v === 'faction' ? faction : v;
  }
  return c;
}
const hairMode = (look) => { const h = ITEM[look.hat]; return h ? (D.parts[h.part]?.hair || 'cap') : 'keep'; };
/* the mesh names (p_<part>[__cap][__g|__s]) a look shows (__g glows, __s is see-through cloth) */
function wantedMeshes(look) {
  const want = new Set(['p_body']);
  for (const sl of D.slots) {
    const it = ITEM[look[sl.id]]; if (!it) continue;
    let n = 'p_' + it.part;
    if (sl.id === 'hair') { const m = hairMode(look); if (m === 'hide') continue; if (m === 'cap') n += '__cap'; }
    want.add(n); want.add(n + '__g'); want.add(n + '__s');
  }
  return want;
}
function partsOf(look) {
  const out = [];
  for (const sl of D.slots) { const it = ITEM[look[sl.id]]; if (it && !(sl.id === 'hair' && hairMode(look) === 'hide')) out.push(it.part); }
  return out;
}

/* =============================== dressing 3D models =============================== */
const SELF = new Set();     // explorer models that show *your* look (re-dressed when it changes)
function prepare(colour, look) {
  const self = !look, L = self ? myLook() : sanitizeLook(look);
  const colours = lookColours(L, colour), tag = 'o:' + JSON.stringify(colours);
  return {
    colours, tag, tint: colours['top.main'] || colour,
    track: (holder) => { if (self) { for (const h of SELF) if (!h.parent) SELF.delete(h); SELF.add(holder); } },
    dress: (holder, gl) => dressGl(holder, gl, L, colours, tag),
  };
}
setTrainerHooks({ prepare });

/* ---------- layers: a coat hides the trousers under it ----------
   `covers` on a part (OUTFITS.parts in data.js) says which heights it hides: { above: .78 } on a jacket,
   { below: .38 } on a boot. The trousers or skirt worn with it are pulled in a little there and left out
   further inside, so they never poke through, standing or walking. */
const TUCK = { pull: .07, boot: .025, soft: .03, drop: .06, whole: .03 };   // how far cloth is pulled in under a coat and in a boot, over what height that starts, how far inside it is left out, and how far a skirt may peep out below before a longer coat hides all of it
const UNDER_HOOD = 1.52;                           // a high collar is left out above this height when a hood is worn
const TUCKED = new Map();                          // geometry -> { "above|below": tucked copy }
function coverOf(look) {
  let above = Infinity, below = -Infinity;
  for (const sl of ['top', 'shoes', 'back']) { const c = D.parts[ITEM[look[sl]]?.part]?.covers; if (!c) continue; if (c.above !== undefined) above = Math.min(above, c.above); if (c.below !== undefined) below = Math.max(below, c.below); }
  return above < Infinity || below > -Infinity ? { above, below } : null;
}
function tucked(g, cover) {
  const key = cover.above + '|' + cover.below; let by = TUCKED.get(g); if (!by) TUCKED.set(g, by = {}); if (by[key]) return by[key];
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, pos = new Float32Array(n * 3), gone = new Uint8Array(n);
  let low = Infinity; for (let i = 0; i < n; i++) low = Math.min(low, P.getY(i)); const none = low > cover.above - TUCK.whole;
  for (let i = 0; i < n; i++) {
    const y = P.getY(i), d = Math.max(y - cover.above, cover.below - y), k = Math.max(0, Math.min(1, d / TUCK.soft)) * (y > cover.above ? TUCK.pull : TUCK.boot); gone[i] = none || d > TUCK.drop ? 1 : 0;
    pos[i * 3] = P.getX(i) - N.getX(i) * k; pos[i * 3 + 1] = y - N.getY(i) * k; pos[i * 3 + 2] = P.getZ(i) - N.getZ(i) * k;
  }
  const src = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), idx = [];
  for (let i = 0; i < src.length; i += 3) if (!gone[src[i]] && !gone[src[i + 1]] && !gone[src[i + 2]]) idx.push(src[i], src[i + 1], src[i + 2]);
  const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a);
  t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setIndex(idx); t.userData.keep = true; return (by[key] = t);
}

/* a hat and tall hair: curls, spikes, tufts and buns that would stick through the hat are left out.
   `covers: { above: 2.55 }` on a hat says from which height; hats that cap the hair use CAP_ABOVE. */
const CAP_ABOVE = 2.2;
const hairTop = (look) => { const p = D.parts[ITEM[look.hat]?.part]; return !p ? Infinity : p.covers?.above ?? (hairMode(look) === 'cap' ? CAP_ABOVE : Infinity); };
function lowHair(g, above) {
  const key = 'hair' + above; let by = TUCKED.get(g); if (!by) TUCKED.set(g, by = {}); if (by[key]) return by[key];
  const P = g.attributes.position, n = P.count, src = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), at = new Map(), par = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 5e3)},${Math.round(P.getY(i) * 5e3)},${Math.round(P.getZ(i) * 5e3)}`; if (!at.has(k)) at.set(k, i); par[i] = at.get(k); }
  const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, top = {}, size = {};
  for (let i = 0; i < src.length; i += 3) { const a = find(src[i]); par[find(src[i + 1])] = a; par[find(src[i + 2])] = find(src[i]); }
  for (let i = 0; i < src.length; i++) { const r = find(src[i]); top[r] = Math.max(top[r] ?? -9, P.getY(src[i])); size[r] = (size[r] || 0) + 1; }
  const main = +Object.keys(size).sort((a, b) => size[b] - size[a])[0], idx = [];   // the hair itself always stays
  for (let i = 0; i < src.length; i += 3) { const r = find(src[i]); if (r === main || top[r] <= above) idx.push(src[i], src[i + 1], src[i + 2]); }
  const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a);
  t.setIndex(idx); t.userData.keep = true; return (by[key] = t);
}

/* long hair and something on the back: below the head the hair lies closer to the back, so a pack, wings
   or a sword sit over it. A part can change that: `covers: { hair: 1.62 }` (a high collar: hair below that
   height is inside it and left out), `hairLies: .56` (a flat cape: the hair falls over it, this far back). */
const LONG_HAIR = { from: 2.05, lift: .065, back: .45 };   // below `from` hair stays `lift` off the head, and `back` from the middle of the body further down
function flatHair(g, cut, back) {
  const key = `flat${cut}|${back}`; let by = TUCKED.get(g); if (!by) TUCKED.set(g, by = {}); if (by[key]) return by[key];
  const P = g.attributes.position, n = P.count, pos = new Float32Array(n * 3), gone = new Uint8Array(n), idx = []; let moved = 0;
  for (let i = 0; i < n; i++) {
    let x = P.getX(i), z = P.getZ(i); const y = P.getY(i), h = Math.sqrt(Math.max(0, 1 - ((y - 2) / .6) ** 2)), far = Math.max(.6 * h + LONG_HAIR.lift, back);   // the head is .64 x .6 x .6 around y = 2
    if (y < LONG_HAIR.from && z < -far) { z = -far; moved++; }
    if (cut && y < LONG_HAIR.from) { const w = Math.max(.64 * h + LONG_HAIR.lift, .3); if (Math.abs(x) > w && z < .25) { x = Math.sign(x) * w; moved++; } if (y < cut && z < .25) { gone[i] = 1; moved++; } }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
  }
  if (!moved) return (by[key] = g);
  const src = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i); for (let i = 0; i < src.length; i += 3) if (!gone[src[i]] && !gone[src[i + 1]] && !gone[src[i + 2]]) idx.push(src[i], src[i + 1], src[i + 2]);
  const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a);
  t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setIndex(idx); t.userData.keep = true; return (by[key] = t);
}

/* a hood or a wide brim and something on the back: the generator measures how far each hat sticks out behind
   the head (`reach` in outfit-manifest.js) and a banner pole, wings or a quiver lean back until they are clear
   of it. `floats: true` on a part (a portal, a planet, fireworks) moves the whole thing back instead. */
const BEHIND_HAT = { gap: .04, lean: .42, float: .7, from: .7, to: 1.5, straps: -.42 };   // space left behind the hat; the furthest a piece may lean and a floating one may move (one that needs more stays where it is: a pole through a very wide brim looks better than a bent one); between which heights it leans; anything nearer the body than `straps` stays put
function behindHat(list, hat, part) {                            // list: the geometries of one back piece -> their versions behind this hat
  const reach = OUTFIT_MANIFEST[hat]?.reach, d = D.parts[part]; if (!reach || !d || d.hairLies || d.covers) return list;   // a cape goes under the hood
  const key = 'hat:' + hat, known = list.map((g) => TUCKED.get(g)?.[key]); if (known.every(Boolean)) return known;
  const rows = new Map(reach.map(([y, r, w]) => [Math.round(y * 10), [r, w]])), floats = d.floats, at = (y) => floats ? 1 : Math.max(.01, Math.min(1, (y - BEHIND_HAT.from) / (BEHIND_HAT.to - BEHIND_HAT.from))); let push = 0;
  for (const g of list) {
    const P = g.attributes.position, ix = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i);
    for (let i = 0; i < ix.length; i++) {                         // walk every edge in small steps, so a long pole can't slip past a thin brim
      const a = ix[i], b = ix[i % 3 === 2 ? i - 2 : i + 1], x = P.getX(a), y = P.getY(a), z = P.getZ(a), X = P.getX(b) - x, Y = P.getY(b) - y, Z = P.getZ(b) - z, n = Math.max(1, Math.ceil(Math.hypot(X, Y, Z) / .08));
      for (let k = 0; k < n; k++) { const t = k / n, zz = z + Z * t; if (zz > BEHIND_HAT.straps) continue; const r = rows.get(Math.round((y + Y * t) * 10)); if (!r) continue; const e = 1 - ((x + X * t) / r[1]) ** 2; if (e > 0) push = Math.max(push, (zz + r[0] * Math.sqrt(e) + BEHIND_HAT.gap) / at(y + Y * t)); }
    }
  }
  if (push > BEHIND_HAT[floats ? 'float' : 'lean']) push = 0;
  return list.map((g) => {
    let t = g; if (push > .01) {
      const P = g.attributes.position, pos = Float32Array.from({ length: P.count * 3 }, (_, i) => P.array[i]); if (P.isInterleavedBufferAttribute || P.normalized) for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
      for (let i = 0; i < P.count; i++) { const k = at(pos[i * 3 + 1]); pos[i * 3 + 2] -= push * k * Math.max(0, Math.min(1, (BEHIND_HAT.straps + .06 - pos[i * 3 + 2]) / .06)); }
      t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a); t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setIndex(g.index); t.userData.keep = true;
    }
    let by = TUCKED.get(g); if (!by) TUCKED.set(g, by = {}); return (by[key] = t);
  });
}

function dressGl(holder, gl, look, colours, tag) {
  const hair = 'p_' + (ITEM[look.hair]?.part || ''), high = hairTop(look), onBack = D.parts[ITEM[look.back]?.part], cut = Math.max(onBack?.covers?.hair || 0, D.parts[ITEM[look.neck]?.part]?.covers?.hair || 0), lies = onBack ? onBack.hairLies || LONG_HAIR.back : cut ? LONG_HAIR.back : 0;
  const pack = 'p_' + (ITEM[look.back]?.part || ''), hatPart = ITEM[look.hat]?.part;
  const folded = hairMode(look) === 'hide' ? ['back', 'neck'].map((sl) => ITEM[look[sl]]?.part).filter((p) => D.parts[p]?.covers?.hair).map((p) => 'p_' + p) : [];   // a high collar folds away under a hood
  const fit = (name, g, all = [g]) => { if (folded.includes(name)) return tucked(g, { above: UNDER_HOOD, below: -Infinity }); if (name === pack) return behindHat(all, hatPart, pack.slice(2))[all.indexOf(g)]; if (name === under) return cover ? tucked(g, cover) : g; if (!name.startsWith(hair)) return g; if (high < Infinity) g = lowHair(g, high); return lies ? flatHair(g, cut, lies) : g; };   // the shape of a piece in this outfit
  const cover = coverOf(look), under = 'p_' + (ITEM[look.bottoms]?.part || '');   // the trousers or skirt under the coat and in the boots
  const want = wantedMeshes(look), byGeo = new Map(), have = new Set();
  let body = null;
  gl.root.traverse((o) => { if (o.isMesh) { if (!byGeo.has(o.geometry)) byGeo.set(o.geometry, []); byGeo.get(o.geometry).push(o); } });
  for (const list of byGeo.values()) {
    const named = list.find((o) => o.name.startsWith('p_')); if (!named) continue;
    const on = want.has(named.name); if (on) have.add(named.name.replace(/__[gs]$/, ''));
    list.forEach((o) => { o.visible = on; });
    if (on) { const t = fit(named.name.replace(/__[gs]$/, ''), named.geometry); if (t !== named.geometry) list.forEach((o) => { o.geometry = t; }); }
    if (named.name === 'p_body') body = named;
  }
  if (!body) return;
  // parts that aren't in player.glb: load their own file and bind it to this skeleton
  const bones = {}; gl.root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  for (const part of partsOf(look)) {
    const names = [...want].filter((n) => n === 'p_' + part || n.startsWith('p_' + part + '__'));
    if (names.some((n) => have.has(n))) continue;
    const url = OUTFIT_MANIFEST[part]?.file; if (!url) continue;
    const e = fetchGLTF(url);
    const put = () => { if (holder.userData.gl === gl) attachPiece(url, e, names, body, bones, colours, tag, fit); };
    if (e.gltf) put(); else e.p.then(put).catch(() => {});
  }
}
const SHEER_OPACITY = 0.62;   // see-through cloth and glass (veil, goggle lenses, spark jar): 0 = invisible, 1 = solid
function attachPiece(url, e, names, body, bones, colours, tag, fit) {
  const all = []; e.gltf.scene.traverse((src) => { if (src.isSkinnedMesh && names.includes(src.name)) all.push(recolour(url, src, colours, tag)); });
  e.gltf.scene.traverse((src) => {
    if (!src.isSkinnedMesh || !names.includes(src.name)) return;
    const sk = src.skeleton, mapped = sk.bones.map((b) => bones[b.name]);
    if (mapped.some((b) => !b)) return console.warn('[outfits] rig mismatch in', url);
    const skel = new THREE.Skeleton(mapped, sk.boneInverses), full = recolour(url, src, colours, tag), geo = fit(src.name.replace(/__[gs]$/, ''), full, all);
    const glow = !!src.userData.unis_glow, sheer = !!src.userData.unis_sheer;
    const m = new THREE.SkinnedMesh(geo, glow ? new THREE.MeshBasicMaterial({ vertexColors: true }) : toonMat({ vertexColors: true }));
    if (sheer) { Object.assign(m.material, { transparent: true, opacity: SHEER_OPACITY, depthWrite: false, side: THREE.DoubleSide }); m.renderOrder = 2; }   // a veil, glass: no outline
    m.name = src.name; m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false;
    body.parent.add(m);
    if (!glow && !sheer) { const ol = new THREE.SkinnedMesh(geo, outlineMat()); ol.bind(skel, new THREE.Matrix4()); ol.frustumCulled = false; body.parent.add(ol); }
  });
}
/* put the new look on every model of your explorer (map, previews) */
function redressSelf() {
  for (const h of SELF) { if (!h.parent) { SELF.delete(h); continue; } dressPlayer(h, h.userData.trainer?.colour || X?.faction?.()); }
  refreshChip();
}
/* preload the files of the current look so the map model appears dressed */
export function preloadLook(look = myLook()) {
  for (const p of partsOf(look)) { const f = OUTFIT_MANIFEST[p]?.file; if (f) fetchGLTF(f); }
}

/* =============================== challenges =============================== */
function statValue(stat, s = S()) {
  if (!s) return 0;
  const [k, arg] = String(stat).split(':'), st = s.stats || {};   // every form counts as its own Uni (UNI_COUNTS in data.js)
  switch (k) {
    case 'dex': return EVO.differentForms(s);
    case 'level': return Math.max(0, ...(s.unis || []).map((u) => u.lvl || 0));
    case 'lands': return Object.keys(st.lands || {}).length;
    case 'caughtType': return EVO.caughtTotal(s, (u) => (u.types || []).includes(arg));
    case 'caughtLand': return EVO.caughtTotal(s, (u) => u.land === arg);
    case 'caughtRarity': return EVO.caughtTotal(s, (u) => u.rarity === arg);
    case 'dexLand': return EVO.differentForms(s, (u) => u.land === arg);
    case 'chestsLand': return (st.chestsBy || {})[arg] || 0;
    default: return +st[k] || 0;
  }
}
function goalOf(c) {
  if (c.goal === 'all') { const [, arg] = String(c.stat).split(':'); return EVO.formsIn(arg) || 1; }
  return +c.goal || 1;
}
export const statOf = (stat) => statValue(stat);   // also used by daily quests (js/quests.js)
export function progress(c) { const g = goalOf(c), v = statValue(c.stat); return { value: Math.min(v, g), goal: g, done: !!S()?.wardrobe?.done?.[c.id] || v >= g }; }
const rewardsOf = (c) => D.items.filter((i) => i.unlock?.challenge === c.id);

const claimId = (cid) => 'ch|' + cid;
const QUEUE = []; let checking = false;
/* called after every save: completes challenges that are now met. Their pieces are claimed in Customize > Challenges */
export function check() {
  const s = S(); if (!s?.wardrobe || checking) return;
  checking = true; const got = [];
  try {
    for (const c of CH) {
      if (s.wardrobe.done[c.id]) continue;
      if (statValue(c.stat, s) < goalOf(c)) continue;
      s.wardrobe.done[c.id] = Date.now();
      const fits = rewardsOf(c).filter((it) => !ownedIn(s, it.id)).map((it) => it.id);
      if (fits.length) RW.add({ id: claimId(c.id), src: 'challenges', title: c.name, outfits: fits }, s);
      got.push(c); if (!rewardsOf(c).length) X?.toast?.(`Challenge complete: ${c.name}`, 3200);
    }
    if (got.length) X?.save?.();
  } finally { checking = false; }
}
/* the outfit pieces a land leader can give (LEADERS in data.js) */
export const leaderPieces = (lid) => D.items.filter((i) => i.unlock?.leader === lid);
export const raidPieces = () => D.items.filter((i) => i.unlock?.raid);
export function grant(id) {
  const s = S(); if (!s || !ITEM[id] || ownedIn(s, id)) return false;
  s.wardrobe.owned[id] = 1; s.wardrobe.fresh[id] = 1; return true;
}
/* show unlock reveals one at a time, only when nothing else is on screen */
let pumpTimer = null;
function pump() {
  if (pumpTimer || !QUEUE.length) return;
  pumpTimer = setInterval(async () => {
    if (!QUEUE.length) { clearInterval(pumpTimer); pumpTimer = null; return; }
    if (!X?.idle?.()) return;
    clearInterval(pumpTimer); pumpTimer = null;
    const { it, why } = QUEUE.shift();
    const r = rarityOf(it);
    const v = await X.modal('New outfit piece!', '', [{ label: 'Wear it', value: 'wear', cls: 'primary' }, { label: 'Later', value: 0 }],
      `<div class="czReveal">${iconHtml(it, 0, 120)}</div><h3 style="margin:4px 0">${esc(it.name)}</h3><div class="rar" style="color:${r.colour}">${esc(r.label)} · ${esc(SLOT[it.slot]?.label || '')}</div><p>${esc(why)}</p>`);
    if (v === 'wear') equip(it.id);
    pump();
  }, 700);
}

/* ---------- hooks from game.js ---------- */
export function visit(land) { const s = S(); if (!s || !land) return; if (!s.stats.lands) s.stats.lands = {}; if (!s.stats.lands[land]) { s.stats.lands[land] = 1; X?.save?.(); } }
/* a chest of `land` was opened: maybe a rare outfit find. Returns the item or null */
export function chestFind(land) {
  const s = S(); if (!s?.wardrobe) return null;
  s.stats.chestsBy[land] = (s.stats.chestsBy[land] || 0) + 1;
  const pool = D.items.filter((i) => (i.unlock?.chest === land || i.unlock?.chest === 'any') && !ownedIn(s, i.id) && (i.unlock.weight ?? 1) > 0);
  if (!pool.length) return null;
  const lucky = Math.random() < (D.chestFindChance || 0) || (D.chestPity > 0 && s.wardrobe.pity + 1 >= D.chestPity);
  if (!lucky) { s.wardrobe.pity++; return null; }
  let r = Math.random() * pool.reduce((n, i) => n + (i.unlock.weight ?? 1), 0), pick = pool[pool.length - 1];
  for (const i of pool) { r -= i.unlock.weight ?? 1; if (r <= 0) { pick = i; break; } }
  s.wardrobe.pity = 0; grant(pick.id);
  setTimeout(() => X?.toast?.(`Rare find: ${pick.name}! Wear it from Customize.`, 3400), 400);
  return pick;
}
export function chestFindRow(it, label = 'Rare find') {
  if (!it) return '';
  const r = rarityOf(it);
  return `<div class="row czFind">${iconHtml(it, 0, 44)}<div class="info"><div class="name">${esc(label)}: ${esc(it.name)}</div><div class="sub"><span style="color:${r.colour}">${esc(r.label)}</span> outfit piece · ${esc(SLOT[it.slot]?.label || '')}</div></div></div>`;
}
/* what other players see on your card */
export const cleanLook = (look) => sanitizeLook(look);   // someone else's look from their public card, made safe to draw
export function publicLook() { const l = myLook(); return { ...l, var: { ...l.var } }; }
export function devUnlockAll() {
  const s = S(); if (!s) return 0; let n = 0;
  for (const it of D.items) if (grant(it.id)) n++;
  X?.save?.(); X?.toast?.(n ? `Unlocked ${n} outfit pieces` : 'You already own every outfit piece'); return n;
}

/* =============================== equipping =============================== */
function equip(id, variant) {
  const s = S(), it = ITEM[id]; if (!s || !it || !ownedIn(s, id)) return false;
  s.look[it.slot] = id; if (variant !== undefined) s.look.var[id] = variant;
  delete s.wardrobe.fresh[id];
  X?.save?.(); redressSelf(); return true;
}
export const wear = (id) => equip(id);   // the faction screen's Wear buttons
function setLook(patch) { const s = S(); if (!s) return; Object.assign(s.look, patch); s.look = sanitizeLook(s.look, (id) => ownedIn(s, id)); X?.save?.(); redressSelf(); }

/* =============================== 2D art =============================== */
/* item thumbnail: the rendered icon (models/outfit/icons) or a drawn fallback */
export function iconHtml(it, variant = 0, size = 64) {
  if (!it) return '';
  const c = itemColours(it, variant), fc = X?.faction?.() || '#3d8ef0';
  const col = (k, d) => (c[k] === 'faction' ? fc : c[k]) || d;
  if (ICONS.has(it.id)) return `<span class="czIconWrap"><img class="czIcon" src="models/outfit/icons/${esc(it.id)}.png" width="${size}" height="${size}" alt="" loading="lazy">${variant ? `<i style="background:${esc(col('main', '#888'))}"></i>` : ''}</span>`;
  const m = col('main', S()?.look?.hairColour || '#8a5a32'), t = col('trim', '#ffffff'), dt = col('detail', '#ffd84a');
  const g = {
    hair: `<path d="M14 40c0-16 8-26 18-26s18 10 18 26c-4-6-8-9-18-9s-14 3-18 9z" fill="${it.slot === 'hair' ? (S()?.look?.hairColour || '#8a5a32') : m}"/>`,
    hat: `<path d="M12 40c0-14 9-24 20-24s20 10 20 24z" fill="${m}"/><rect x="8" y="38" width="48" height="7" rx="3" fill="${t}"/><circle cx="32" cy="27" r="4" fill="${dt}"/>`,
    face: `<circle cx="22" cy="32" r="9" fill="none" stroke="${m}" stroke-width="4"/><circle cx="42" cy="32" r="9" fill="none" stroke="${m}" stroke-width="4"/><path d="M31 31h2" stroke="${m}" stroke-width="4"/>`,
    top: `<path d="M18 18l-10 10 6 8 5-4v20h26V32l5 4 6-8-10-10-8-2q-6 6-12 0z" fill="${m}"/><path d="M32 22v30" stroke="${t}" stroke-width="3"/>`,
    bottoms: `<path d="M18 14h28l3 38h-12l-5-24-5 24H15z" fill="${m}"/><rect x="18" y="14" width="28" height="5" fill="${t}"/>`,
    shoes: `<path d="M10 40c0-8 4-14 10-14h8v8l18 4c4 1 8 4 8 8H10z" fill="${m}"/><rect x="10" y="44" width="44" height="6" rx="3" fill="${t}"/>`,
    back: `<rect x="16" y="14" width="32" height="38" rx="9" fill="${m}"/><rect x="16" y="14" width="32" height="10" rx="5" fill="${t}"/><circle cx="32" cy="36" r="4" fill="${dt}"/>`,
    neck: `<path d="M12 26q20 14 40 0v8q-20 14-40 0z" fill="${m}"/><path d="M38 34l4 18 6-2-3-17z" fill="${m}"/>`,
  }[it.slot] || '';
  return `<svg class="czIcon" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><g stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round">${g}</g></svg>`;
}
/* little flat portrait of a trainer (friend cards, menu, name chip) */
export function avatarSvg(look, faction = '#3d8ef0', size = 56) {
  const L = sanitizeLook(look), c = lookColours(L, faction), hm = hairMode(L);
  const hat = ITEM[L.hat]?.part || '', hair = ITEM[L.hair]?.part || '';
  const hc = c.hair, sk = c.skin, top = c['top.main'] || faction, hm_ = c['hat.main'] || '#888', ht = c['hat.trim'] || '#fff', hd = c['hat.detail'] || '#ffd84a';
  const longHair = /long|braids|bob/.test(hair) && hm !== 'hide';
  let h = `<circle cx="32" cy="32" r="31" fill="${faction}" opacity=".25"/>`;
  h += `<path d="M10 64c0-14 9-20 22-20s22 6 22 20z" fill="${top}" stroke="#1e1a24" stroke-width="2.5"/>`;
  if (longHair) h += `<path d="M13 30c0 12 2 22 6 24h26c4-2 6-12 6-24z" fill="${hc}" stroke="#1e1a24" stroke-width="2.5"/>`;
  h += `<ellipse cx="32" cy="30" rx="18" ry="17" fill="${sk}" stroke="#1e1a24" stroke-width="2.5"/>`;
  h += `<ellipse cx="25.5" cy="32" rx="2.6" ry="3.6" fill="#1e1a24"/><ellipse cx="38.5" cy="32" rx="2.6" ry="3.6" fill="#1e1a24"/><path d="M29 39q3 2.5 6 0" fill="none" stroke="#7a3a3a" stroke-width="1.8" stroke-linecap="round"/>`;
  if (hm !== 'hide' && !/^hat_(explorer|beanie|tophat|viking|propeller|wizard)$/.test(hat)) {
    if (/spiky/.test(hair)) h += `<path d="M14 28l-2-12 7 5 2-12 6 8 5-11 4 11 6-8 2 12 7-5-2 12q-18-8-35 0z" fill="${hc}" stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"/>`;
    else if (/curly/.test(hair)) h += `<g fill="${hc}" stroke="#1e1a24" stroke-width="2.2">${[[16, 24], [22, 16], [32, 13], [42, 16], [48, 24], [27, 20], [37, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('')}</g>`;
    else h += `<path d="M14 30c0-12 8-19 18-19s18 7 18 19c-6-4-11-6-18-6s-12 2-18 6z" fill="${hc}" stroke="#1e1a24" stroke-width="2.5"/>`;
    if (/bun/.test(hair)) h += `<circle cx="32" cy="9" r="6" fill="${hc}" stroke="#1e1a24" stroke-width="2.2"/>`;
  }
  const hats = {
    hat_explorer: `<path d="M13 25c0-11 8-17 19-17s19 6 19 17z" fill="${hm_}"/><path d="M30 24h26q-2 5-26 4z" fill="${ht}"/><circle cx="32" cy="17" r="3" fill="${hd}"/>`,
    hat_beanie: `<path d="M13 26c0-12 8-19 19-19s19 7 19 19z" fill="${hm_}"/><rect x="12" y="22" width="40" height="7" rx="3" fill="${ht}"/><circle cx="32" cy="6" r="4" fill="${hd}"/>`,
    hat_wizard: `<path d="M18 24l14-24 6 6-2 18z" fill="${hm_}"/><ellipse cx="32" cy="25" rx="24" ry="4" fill="${hm_}"/><path d="M19 21h26" stroke="${ht}" stroke-width="3"/>`,
    hat_tophat: `<rect x="20" y="2" width="24" height="21" rx="2" fill="${hm_}"/><ellipse cx="32" cy="23" rx="20" ry="3.5" fill="${hm_}"/><rect x="20" y="15" width="24" height="4" fill="${ht}"/>`,
    hat_viking: `<path d="M13 26c0-12 8-19 19-19s19 7 19 19z" fill="${hm_}"/><path d="M12 18q-6-8-2-16 4 8 8 11zM52 18q6-8 2-16-4 8-8 11z" fill="${hd}"/><rect x="12" y="23" width="40" height="4" fill="${ht}"/>`,
    hat_crown: `<path d="M18 16l4-9 5 6 5-9 5 9 5-6 4 9z" fill="${hm_}"/>`,
    hat_laurel: `<path d="M14 24q18-12 36 0" fill="none" stroke="${hm_}" stroke-width="5" stroke-dasharray="4 2"/>`,
    hat_halo: `<ellipse cx="32" cy="7" rx="13" ry="3.5" fill="none" stroke="${hm_}" stroke-width="3"/>`,
    hat_propeller: `<path d="M13 26c0-12 8-19 19-19s19 7 19 19z" fill="${hm_}"/><path d="M32 7V3M22 3h20" stroke="${hd}" stroke-width="3"/>`,
    hat_furhood: `<path d="M8 40c0-22 10-34 24-34s24 12 24 34c-4-2-6-4-8-4 0-12-6-20-16-20s-16 8-16 20c-2 0-4 2-8 4z" fill="${hm_}"/>`,
    hat_headphones: `<path d="M12 32c0-16 9-22 20-22s20 6 20 22" fill="none" stroke="${hm_}" stroke-width="4"/><rect x="8" y="27" width="8" height="12" rx="3" fill="${hm_}"/><rect x="48" y="27" width="8" height="12" rx="3" fill="${hm_}"/>`,
    hat_batears: `<path d="M18 16l-4-12 10 7zM46 16l4-12-10 7z" fill="${hm_}"/>`,
    hat_startiara: `<path d="M14 22q18-7 36 0" fill="none" stroke="${hm_}" stroke-width="3"/><path d="M32 6l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="${hd}"/>`,
    hat_dragonhood: `<path d="M8 40c0-22 10-34 24-34s24 12 24 34c-4-2-6-4-8-4 0-12-6-20-16-20s-16 8-16 20c-2 0-4 2-8 4z" fill="${hm_}"/><path d="M14 12q-6-6-4-12 5 4 9 8zM50 12q6-6 4-12-5 4-9 8z" fill="${hd}"/><ellipse cx="32" cy="11" rx="8" ry="4" fill="${hm_}"/>`,
  };
  if (hats[hat]) h += `<g stroke="#1e1a24" stroke-width="2.2" stroke-linejoin="round">${hats[hat]}</g>`;
  const face = ITEM[L.face]?.part;
  if (face && /glasses|shades|starshades|pixelshades/.test(face)) { const fm = c['face.main'] || '#333', fl = /shades/.test(face) ? (c['face.detail'] || '#222') : 'none'; h += `<g fill="${fl}" stroke="${fm}" stroke-width="2.2"><circle cx="25.5" cy="32" r="5.5"/><circle cx="38.5" cy="32" r="5.5"/><path d="M31 31h2"/></g>`; }
  if (face === 'face_eyepatch') h += `<circle cx="38.5" cy="32" r="5" fill="${c['face.main'] || '#222'}"/><path d="M14 24l36 6" stroke="${c['face.trim'] || '#222'}" stroke-width="2"/>`;
  return `<svg class="czAvatar" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${h}</svg>`;
}
function refreshChip() { const el = typeof document !== 'undefined' && document.getElementById('medot'); if (el && S()) { el.innerHTML = avatarSvg(myLook(), X?.faction?.(), 30); el.classList.add('czDot'); } }

/* =============================== customize sheet =============================== */
let PV = null;          // { r, scene, cam, model, colour } — one small preview renderer, kept for reuse
const UI = { tab: 'hair', sel: null, tryOn: null, yaw: -.5, spin: true, look: null };
function unlockText(it) {
  const u = it.unlock;
  if (u === 'start') return 'Yours from the start';
  if (u?.challenge) { const c = CH.find((x) => x.id === u.challenge); return c ? `Challenge: ${c.name} — ${c.desc}` : 'Challenge reward'; }
  if (u?.holiday) return HOL.unlockText(it, Date.now());
  if (u?.raid) return 'A chance after beating a ritual boss';
  if (u?.faction) return `${typeof LANDS !== 'undefined' ? LANDS[u.faction]?.faction : u.faction} rank ${u.rank} (Menu > Faction)`;
  if (u?.champion) return `For ${typeof LANDS !== 'undefined' ? LANDS[u.champion]?.faction : u.champion} players when their faction is the best of the week (Menu > Faction)`;
  if (u?.leader) { const L = typeof LEADERS !== 'undefined' && LEADERS.list.find((x) => x.id === u.leader); return L ? `A chance after each fight with ${L.name} (only at Epic Universe: land leaders are in the park)` : 'Land leader reward (only at Epic Universe)'; }
  if (u?.chest) return u.chest === 'any' ? 'Rare find in any chest' : `Rare find in ${landName(u.chest)} chests (${(typeof LANDS !== 'undefined' && LANDS[u.chest]?.chest?.name) || 'chests'})`;
  return '';
}
/* pieces of a holiday that hasn't started yet stay a surprise, unless you own them */
const secret = (i) => !!i.holiday && !owns(i.id) && !HOL.revealed(i.holiday, Date.now());
const ownedCount = () => D.items.filter((i) => owns(i.id)).length;
export function menuRow() {
  const done = CH.filter((c) => progress(c).done).length, fresh = Object.keys(S()?.wardrobe?.fresh || {}).length;
  return `<button class="row czMenu" id="goLook">${avatarSvg(myLook(), X?.faction?.(), 48)}<div class="info"><div class="name">Customize explorer${fresh ? ` <span class="czBadge">${fresh} new</span>` : ''}</div><div class="sub">${ownedCount()}/${D.items.length} outfit pieces · ${done}/${CH.length} challenges</div></div></button>`;
}

export function openCustomize(tab) {
  if (!S() || !X) return;
  UI.tab = tab || UI.tab; UI.tryOn = null; UI.sel = null;
  const s = S(), fc = X.faction();
  const tabs = [['body', 'Body'], ...D.slots.map((sl) => [sl.id, sl.label]), ['challenges', 'Challenges']];
  const body = X.openSheet('Customize', `<div class="cz">
    <div class="czTop"><div class="czStage" id="czStage"></div>
      <div class="czSide"><div class="name">${esc(s.name)}</div><div class="sub">${ownedCount()}/${D.items.filter((i) => !secret(i)).length} pieces</div>
      <button class="btn" id="czSpin" title="Turn">⟳</button></div></div>
    <div class="czTabs" role="tablist">${tabs.map(([id, l]) => `<button class="czTab${UI.tab === id ? ' on' : ''}" data-tab="${id}" role="tab">${esc(l)}${tabFresh(id) || (id === 'challenges' && RW.count(['challenges'])) ? '<i></i>' : ''}</button>`).join('')}</div>
    <div id="czPanel"></div></div>`);
  body.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { UI.tab = b.dataset.tab; UI.sel = null; UI.tryOn = null; body.querySelectorAll('.czTab').forEach((x) => x.classList.toggle('on', x === b)); panel(); preview(); });
  body.querySelector('#czSpin').onclick = () => { UI.spin = !UI.spin; };
  stage(body.querySelector('#czStage'), fc);
  panel();
}
const tabFresh = (id) => Object.keys(S()?.wardrobe?.fresh || {}).some((k) => ITEM[k]?.slot === id);
function previewLook() { const l = { ...myLook(), var: { ...myLook().var } }; if (UI.tryOn) { const it = ITEM[UI.tryOn.id]; l[it.slot] = it.id; l.var[it.id] = UI.tryOn.v || 0; } return l; }

function panel() {
  const el = document.getElementById('czPanel'); if (!el) return;
  const s = S(), L = myLook();
  if (UI.tab === 'body') {
    el.innerHTML = `<h4>Skin tone</h4>${swatches('skin', D.skinTones, L.skin)}<h4>Eye colour</h4>${swatches('eyes', D.eyeColours, L.eyes)}
      <h4>Hair colour</h4>${swatches('hairColour', D.hairColours, L.hairColour)}<p class="note">Pick a hair style in the Hair tab. Tap and drag the explorer to turn them.</p>`;
  } else if (UI.tab === 'challenges') {
    const list = CH.map((c) => ({ c, p: progress(c) })).sort((a, b) => (RW.waiting(claimId(b.c.id)) - RW.waiting(claimId(a.c.id))) || (a.p.done - b.p.done) || (b.p.value / b.p.goal - a.p.value / a.p.goal));
    el.innerHTML = `<p class="note">Complete challenges to unlock outfit pieces. Rare pieces also turn up in land chests.</p>${RW.bar(['challenges'])}` + list.map(({ c, p }) => {
      const rw = rewardsOf(c), wait = RW.waiting(claimId(c.id));
      return `<div class="row czCh${p.done && !wait ? ' done' : ''}">${rw[0] ? iconHtml(rw[0], 0, 48) : ''}<div class="info"><div class="name">${esc(c.name)}${p.done && !wait ? ' ✓' : ''}</div><div class="sub">${esc(c.desc)}${rw.length ? ` · Reward: ${rw.map((r) => esc(r.name)).join(', ')}` : ''}</div>
        <div class="bar"><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></div><div class="sub">${fmtNum(p.value)} / ${fmtNum(p.goal)}</div></div>${wait ? RW.button(claimId(c.id)) : ''}</div>`;
    }).join('');
  } else {
    const sl = SLOT[UI.tab], items = D.items.filter((i) => i.slot === sl.id && !secret(i));
    const rank = (i) => owns(i.id) ? 0 : 1;
    items.sort((a, b) => rank(a) - rank(b));
    const cur = L[sl.id];
    el.innerHTML = `${sl.id === 'hair' ? `<h4>Hair colour</h4>${swatches('hairColour', D.hairColours, L.hairColour)}<h4>Style</h4>` : ''}
      <div class="czGrid">${sl.none ? `<button class="czItem${!cur ? ' on' : ''}" data-none="1"><span class="czNone">∅</span><b>None</b></button>` : ''}
      ${items.map((it) => { const o = owns(it.id), r = rarityOf(it); return `<button class="czItem${cur === it.id ? ' on' : ''}${o ? '' : ' locked'}${s.wardrobe.fresh[it.id] ? ' fresh' : ''}" data-item="${esc(it.id)}" style="--rc:${r.colour}">${iconHtml(it, o ? (L.var[it.id] || 0) : 0, 56)}<b>${esc(it.name)}</b>${o ? '' : '<span class="czLock">🔒</span>'}</button>`; }).join('')}</div>
      <div id="czDetail"></div>`;
    const nb = el.querySelector('[data-none]'); if (nb) nb.onclick = () => { UI.tryOn = null; UI.sel = null; setLook({ [sl.id]: null }); panel(); preview(); };
    el.querySelectorAll('[data-item]').forEach((b) => b.onclick = () => pick(b.dataset.item));
    detail();
  }
  el.querySelectorAll('[data-sw]').forEach((b) => b.onclick = () => { setLook({ [b.dataset.sw]: b.dataset.c }); panel(); preview(); });
}
const fmtNum = (n) => (Math.round(n * 10) / 10).toString();
function swatches(key, list, cur) { return `<div class="czSw">${list.map((c) => `<button class="${c.toLowerCase() === String(cur).toLowerCase() ? 'on' : ''}" data-sw="${key}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`; }

function pick(id) {
  const it = ITEM[id]; UI.sel = id;
  if (owns(id)) { UI.tryOn = null; equip(id); } else UI.tryOn = { id, v: 0 };
  panel(); preview();
}
/* "Part of the Starfarer set (Celestial Park): 3 of 6" for pieces of a land set (OUTFITS.sets) */
function setLine(it) {
  const st = it.set && D.sets?.[it.set]; if (!st) return '';
  const all = D.items.filter((i) => i.set === it.set), got = all.filter((i) => owns(i.id)).length, land = typeof LANDS !== 'undefined' && LANDS[st.land]?.name;
  return `<div class="sub">✨ Part of the ${esc(st.name)} set${land ? ` (${esc(land)})` : ''}: ${got} of ${all.length}${got === all.length ? ', complete!' : ''}</div>`;
}
function detail() {
  const el = document.getElementById('czDetail'); if (!el) return;
  const id = UI.sel || myLook()[UI.tab]; const it = ITEM[id]; if (!it) { el.innerHTML = ''; return; }
  const o = owns(id), r = rarityOf(it), L = myLook(), v = o ? (L.var[id] || 0) : (UI.tryOn?.v || 0);
  const c = it.unlock?.challenge && CH.find((x) => x.id === it.unlock.challenge), p = c && progress(c);
  const vars = it.variants?.length ? [{ name: 'Original', ...(it.colours || {}) }, ...it.variants] : null;
  el.innerHTML = `<div class="row czDet" style="display:block"><div class="name">${esc(it.name)} <span class="rar" style="color:${r.colour}">${esc(r.label)}</span></div>
    <div class="sub">${esc(it.desc || '')}</div><div class="sub">${o ? (it.unlock === 'start' ? 'Yours from the start' : 'Unlocked') : '🔒 ' + unlockText(it) + ' · trying it on'}</div>${RW.holder(id) ? `<div style="margin:6px 0">${RW.button(RW.holder(id))}</div>` : ''}${setLine(it)}
    ${p && !o ? `<div class="bar"><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></div><div class="sub">${fmtNum(p.value)} / ${fmtNum(p.goal)}</div>` : ''}
    ${vars ? `<div class="czVars">${vars.map((x, i) => `<button class="${i === v ? 'on' : ''}" data-v="${i}" title="${esc(x.name || '')}" style="background:${x.main === 'faction' ? X.faction() : (x.main || '#888')};border-color:${x.trim === 'faction' ? X.faction() : (x.trim || '#1e1a24')}"></button>`).join('')}</div>` : ''}</div>`;
  el.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => {
    const nv = +b.dataset.v;
    if (owns(id)) { equip(id, nv); } else UI.tryOn = { id, v: nv };
    panel(); preview();
  });
}

/* ---------- live 3D preview ---------- */
function stage(host, colour) {
  if (!host) return;
  if (!PV) {
    try {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 50);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.7));
      const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 5); scene.add(sun);
      const sh = blobShadow(1.1); scene.add(sh);
      PV = { r, scene, cam, model: null, colour: null };
    } catch (e) { PV = false; }
  }
  if (!PV) { host.innerHTML = `<div class="czFlat">${avatarSvg(previewLook(), colour, 160)}</div>`; host.dataset.flat = '1'; return; }
  host.appendChild(PV.r.domElement);
  const fit = () => { const w = host.clientWidth || 300, h = host.clientHeight || 260; PV.r.setSize(w, h, false); PV.cam.aspect = w / h; PV.cam.updateProjectionMatrix(); };
  fit();
  PV.cam.position.set(0, 2.1, 9.2); PV.cam.lookAt(0, 1.32, 0);
  if (PV.model) { PV.scene.remove(PV.model); disposeTree(PV.model); }
  PV.colour = colour; PV.model = playerModel(colour, previewLook()); PV.scene.add(PV.model);
  // drag to turn
  let drag = null;
  host.onpointerdown = (e) => { drag = { x: e.clientX, yaw: UI.yaw }; UI.spin = false; host.setPointerCapture?.(e.pointerId); };
  host.onpointermove = (e) => { if (drag) UI.yaw = drag.yaw + (e.clientX - drag.x) / 70; };
  host.onpointerup = host.onpointercancel = () => { drag = null; };
  let last = performance.now(); const run = PV.run = (PV.run || 0) + 1;
  const loop = (now) => {
    if (!PV.r.domElement.isConnected || PV.run !== run) return;   // sheet closed or reopened: stop this loop
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (UI.spin) UI.yaw += dt * .6;
    if (PV.model) PV.model.rotation.y = UI.yaw;
    PV.r.render(PV.scene, PV.cam);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function preview() {
  const host = document.getElementById('czStage'); if (!host) return;
  if (host.dataset.flat) { host.innerHTML = `<div class="czFlat">${avatarSvg(previewLook(), X.faction(), 160)}</div>`; return; }
  if (PV?.model) dressPlayer(PV.model, PV.colour, previewLook());
}

/* =============================== init =============================== */
export function init(ctx) {
  X = ctx;
  RW.source('challenges', { open: () => openCustomize('challenges'), redraw: () => { if (document.getElementById('czPanel')) { panel(); document.querySelector('.czTab[data-tab="challenges"] i')?.classList.toggle('hidden', !RW.count(['challenges'])); } } });
  refreshChip(); preloadLook();
  setTimeout(check, 1500);    // progress made before this version (old saves) unlocks quietly-ish
}
