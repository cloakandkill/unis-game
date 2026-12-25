/* =====================================================================
   EPIC — LITTLE PICTURES OF EXPLORERS AND OUTFIT PIECES     (guide: docs/OUTFITS.md, "Pictures")
     · face(look, faction, size)   the round portrait: name chip, menu, friends, leaderboards
     · icon(item, variant, size)   the picture of one piece: wardrobe, chests, rewards, events
   Both give a bit of HTML straight away. Portraits are photographed from the real 3D explorer, a moment
   after they come on screen, so they always match what someone wears and new pieces need no drawing.
   Pieces have a ready-made picture in models/outfit/icons (made by tools/explorer/icons.mjs); a piece
   without one is photographed here too. Hairstyles and beards are tinted in your own colours.
   ===================================================================== */
import * as THREE from 'three';
import { fetchGLTF, modelFile, playerModel, disposeTree } from './models.js?v=20261225.0314';
import { alone } from './wear.js?v=20261225.0314';
import { OUTFIT_ICONS, ICONS_V } from './outfit-manifest.js?v=20261225.0314';

/* ---------- settings ----------
   shots: how each kind of picture is framed. turn: how far the explorer is turned (0 = straight at you).
   at + wide: aim at this height and show this much; without them the picture fits the piece itself.
   body: with the head behind it. behind: leaves out what is nearer the body than this (straps over the shoulders). */
export const PICTURES = {
  size: 160,              // pixels of a picture made in the game
  better: true,           // false: only the simple pictures, nothing is made in the game (rewards.html?pictures=simple shows them)
  keep: 160,              // how many pictures are remembered
  rest: 20,               // seconds without work after which the camera is put away (frees memory)
  light: { sky: '#ffffff', ground: '#8890a0', soft: 1.7, sun: 1.5, from: [3, 6, 5] },
  portrait: { turn: .32, bottom: 1.2, top: 2.72, tallest: 3.25, margin: 1.04 },   // from the shoulders to above the head; a tall hat may take it up to "tallest"
  shots: {
    hair: { turn: .5, at: 1.97, wide: 2.44, body: true }, hat: { turn: .5 }, face: { turn: .16 }, top: { turn: .4 }, bottoms: { turn: .4 }, shoes: { turn: .7 }, back: { turn: 2.7, behind: -.38 }, neck: { turn: .4 },
    eyeShape: { turn: 0, at: 1.93, wide: 1.02, body: true }, brows: { turn: 0, at: 2.06, wide: 1.02, body: true }, mouth: { turn: 0, at: 1.76, wide: .84, body: true }, marks: { turn: .18, at: 1.86, wide: 1.2, body: true }, beard: { turn: .3, at: 1.72, wide: 1.36, body: true },
  },
};
const NECK = 1.44;                                         // pictures of faces and hairstyles leave out the body below this height
const LAYERED = { hair: 'hair', beard: 'hair' };          // pictures that are tinted: slot -> colour of the look

const HAVE = new Set(OUTFIT_ICONS || []);
let O = null;                                             // from outfits.js: { data, items, clean(look), files(look), mine(), faction(), colours(item, variant) }
export function setup(o) { O = o; }

/* =============================== the photo studio =============================== */
const filesFor = (look) => Promise.allSettled([modelFile('player'), ...O.files(O.clean(look))].filter(Boolean).map((f) => fetchGLTF(f).p));
/* puts one explorer in front of the camera. job: { look, colour, slot?: only this piece, layer?: 'head' | 'face' | 'item' | 'features' (face and item) } -> { scene, cam, clip, done() } */
export async function pose(job) {
  const P = PICTURES, look = O.clean(job.look); await filesFor(look);
  const scene = new THREE.Scene(), L = P.light, sun = new THREE.DirectionalLight(0xffffff, L.sun), m = alone(!!job.slot, () => playerModel(job.colour, look)), shot = job.slot ? P.shots[job.slot] || {} : P.portrait;
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.soft)); sun.position.set(...L.from); scene.add(sun, m); m.rotation.y = shot.turn || 0; scene.updateMatrixWorld(true);
  const part = job.slot && O.items[look[job.slot]]?.part, mine = (o) => o.name.replace(/__[gs]$/, '') === 'p_' + part, faceSlots = ['eyeShape', 'brows', 'mouth', 'marks'].map((s) => 'p_' + O.items[look[s]]?.part);
  // an ink outline has no name of its own: it goes with the mesh it shares its shape with
  const named = new Map(); m.traverse((o) => { if (o.isMesh && o.name.startsWith('p_')) named.set(o.geometry, o.name); });
  const kind = (o) => { const n = named.get(o.geometry) || ''; return part && mine({ name: n }) ? 'item' : n === 'p_body' ? 'head' : faceSlots.includes(n) ? 'face' : 'other'; };
  const box = new THREE.Box3(), v = new THREE.Vector3(), hidden = new THREE.MeshBasicMaterial({ colorWrite: false });
  const clip = shot.behind ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), shot.behind).applyMatrix4(m.matrixWorld)] : [];
  if (shot.body && (job.layer || job.slot !== 'hair') && job.layer !== 'item') clip.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -NECK));   // only a head, no shoulders
  m.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const k = kind(o);
    if (job.slot && (k === 'other' || (!shot.body && k !== 'item'))) { o.visible = false; return; }
    if (job.layer && !(job.layer === 'features' ? k === 'item' || k === 'face' : k === job.layer)) { if (k === 'item' || (job.layer === 'head' && k === 'face') || o.material.side === THREE.BackSide) o.visible = false; else { o.material = hidden; o.renderOrder = -9; } }
    if (o.material.side === THREE.BackSide) return;
    const lift = !job.slot || k === 'item'; if (!lift) return; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) { o.getVertexPosition ? o.getVertexPosition(i, v) : v.fromBufferAttribute(p, i); v.applyMatrix4(o.matrixWorld); if (clip.some((c) => c.distanceToPoint(v) < 0)) continue; if (job.slot || Math.abs(v.x) < .75) box.expandByPoint(v); }
  });
  const cam = new THREE.PerspectiveCamera(20, 1, .1, 60); let y, w, x = 0;
  if (!job.slot) { const top = Math.min(shot.tallest, Math.max(shot.top, box.max.y)); w = (top - shot.bottom) * shot.margin; y = (top + shot.bottom) / 2; }
  else if (shot.wide) { y = shot.at; w = shot.wide; }
  else { y = (box.max.y + box.min.y) / 2; x = (box.max.x + box.min.x) / 2; w = Math.max(box.max.y - box.min.y, box.max.x - box.min.x, .2) * 1.1; }
  const near = job.slot && !shot.wide ? box.max.z - .1 : .5, d = w / 2 / Math.tan(Math.PI / 18) + near; cam.position.set(x, y + d * .06, d); cam.lookAt(x, y, 0);
  return { scene, cam, clip, done() { scene.remove(m); disposeTree(m); hidden.dispose(); } };
}
let CAM = null, rest = 0;
function camera() {
  if (CAM === null) try { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(PICTURES.size, PICTURES.size, false); r.outputColorSpace = THREE.SRGBColorSpace; CAM = r; } catch (e) { CAM = false; }
  clearTimeout(rest); rest = setTimeout(() => { if (CAM) { CAM.dispose(); CAM.forceContextLoss?.(); } CAM = CAM ? null : CAM; }, PICTURES.rest * 1000);
  return CAM;
}
const blobOf = (cv) => new Promise((ok) => cv.toBlob((b) => ok(b && URL.createObjectURL(b)), 'image/png'));
/* a phone that is short of graphics memory can hand back an empty picture: that one is thrown away and what was there stays */
function empty(cv) { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0, 12, 12); const a = x.getImageData(0, 0, 12, 12).data; for (let i = 3; i < a.length; i += 4) if (a[i] > 40) return false; return true; }
let bad = 0;
async function photo(job) {
  if (bad > 2) return null; const r = camera(); if (!r) return null;
  const p = await pose(job); let ok = false; try { r.setClearColor(0, 0); r.clippingPlanes = p.clip; r.render(p.scene, p.cam); ok = !r.getContext().isContextLost() && !empty(r.domElement); } finally { p.done(); }
  if (ok) { bad = 0; return blobOf(r.domElement); }
  bad++; CAM = null; r.dispose(); r.forceContextLoss?.(); return null;                 // a fresh camera next time; after three in a row the simple pictures stay
}

/* =============================== tinting =============================== */
const ICONS = 'models/outfit/icons/', PNG = new Map();       // no file here may start with an underscore: GitHub Pages doesn't serve those
const load = (id) => { if (!PNG.has(id)) PNG.set(id, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { PNG.delete(id); ok(null); }; i.src = ICONS + id + '?v=' + ICONS_V; })); return PNG.get(id); };
/* the same picture made of plain files, for right away: the browser does the coloring, nothing has to be drawn first */
const coat = (file, colour) => { const u = `url(${ICONS}${file}?v=${ICONS_V}) center/contain no-repeat`; return `<i class="czL" style="background:${u},${colour};background-blend-mode:multiply;-webkit-mask:${u};mask:${u}"></i>`; };
const plainHair = (id, slot, L) => coat(`under/head-${slot}.png`, L.skin) + `<img class="czL" src="${ICONS}under/face-${slot}.png?v=${ICONS_V}" alt="">` + coat(`${id}.png`, L.hairColour);
const plainFace = (id, slot, L) => coat(`under/head-${slot}.png`, L.skin) + `<img class="czL" src="${ICONS}${id}.png?v=${ICONS_V}" alt="">`;
/* paints the grey parts of a picture in a colour; parts that have a colour of their own (beads, ribbons) keep it */
function tint(img, colour, S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, S, S);
  const n = parseInt(colour.slice(1), 16), R = (n >> 16) / 255, G = (n >> 8 & 255) / 255, B = (n & 255) / 255, im = x.getImageData(0, 0, S, S), a = im.data;
  for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const hi = Math.max(a[i], a[i + 1], a[i + 2]), lo = Math.min(a[i], a[i + 1], a[i + 2]), own = Math.min(1, Math.max(0, (hi - lo - 26) / 30)), k = own + (1 - own) * 1.12; a[i] *= own + (k - own) * R; a[i + 1] *= own + (k - own) * G; a[i + 2] *= own + (k - own) * B; }
  x.putImageData(im, 0, 0); return c;
}
async function layered(id, slot, look, S = 128) {
  const [head, face, item] = await Promise.all([load(`under/head-${slot}.png`), load(`under/face-${slot}.png`), load(id + '.png')]); if (!head || !face || !item) return null;
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.drawImage(tint(head, look.skin, S), 0, 0); x.drawImage(face, 0, 0, S, S); x.drawImage(tint(item, look.hairColour, S), 0, 0); return blobOf(c);
}

/* =============================== pictures on the page =============================== */
const DONE = new Map(), WAIT = new Map(), QUEUE = []; let busy = false, IO = null, scanning = 0;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let count = 0; const KEYS = new Map(); const short = (k) => { if (!KEYS.has(k)) KEYS.set(k, 'p' + (++count)); return KEYS.get(k); };
/* job: { make() -> address } for a tint, or { look, colour, slot } for a photo. `first` is what shows until it's ready, and for good if it can't be made */
function picture(key, cls, size, first, job, more = '') {
  const k = short(key), st = `style="width:${size}px;height:${size}px${more}"`;
  if (DONE.has(k)) { const u = DONE.get(k); DONE.delete(k); DONE.set(k, u); return `<span class="${cls}" ${st}><img src="${u}" alt=""></span>`; }
  WAIT.set(k, job); if (typeof document !== 'undefined' && !scanning) scanning = setTimeout(scan, 40);
  return `<span class="${cls}" ${st} data-pic="${k}">${first}</span>`;
}
/* only what is really on screen gets its picture made */
function scan() {
  scanning = 0; if (!IO && typeof IntersectionObserver !== 'undefined') IO = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { IO.unobserve(e.target); order(e.target.dataset.pic); } }, { rootMargin: '120px' });
  document.querySelectorAll('[data-pic]:not([data-seen])').forEach((el) => { el.dataset.seen = 1; if (DONE.has(el.dataset.pic)) fill(el.dataset.pic); else if (IO) IO.observe(el); else order(el.dataset.pic); });
}
/* photos: their files load side by side, then they are taken one at a time. tints don't have to wait for photos. */
const BUSY = new Set(), late = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);
async function order(k) {
  if (!PICTURES.better) return;
  const job = WAIT.get(k); if (!job || BUSY.has(k)) return; BUSY.add(k);
  if (job.look) { await late(filesFor(job.look), 25000); QUEUE.push(k); work(); } else await finish(k, job.make());
}
async function finish(k, making) {
  let u = null; try { u = await making; } catch (e) { console.warn('[pictures]', e?.message || e); }
  WAIT.delete(k); BUSY.delete(k); if (!u) return;          // it didn't work: the simple picture stays
  DONE.set(k, u); if (DONE.size > PICTURES.keep) { const [o, url] = DONE.entries().next().value; if (!document.querySelector(`img[src="${url}"]`)) { DONE.delete(o); URL.revokeObjectURL(url); } } fill(k);
}
async function work() {
  if (busy) return; busy = true;
  while (QUEUE.length) {
    const k = QUEUE.shift(), job = WAIT.get(k); if (!job || !document.querySelector(`[data-pic="${k}"]`)) { BUSY.delete(k); continue; }
    await finish(k, late(photo(job), 12000)); await new Promise((r) => setTimeout(r, 12));          // let the game draw a frame in between
  }
  busy = false;
}
function fill(k) { document.querySelectorAll(`[data-pic="${k}"]`).forEach((el) => { el.removeAttribute('data-pic'); el.innerHTML = `<img src="${DONE.get(k)}" alt="" class="in">`; }); }

/* =============================== what the game asks for =============================== */
const worn = (look) => { const v = {}; for (const s of O.data.slots) { const id = look[s.id]; if (id && look.var?.[id]) v[id] = look.var[id]; } return v; };
export function face(look, faction = '#3d8ef0', size = 56) {
  const L = O.clean(look), part = (s) => O.items[L[s]]?.part || '', hat = part('hat'), top = O.colours(O.items[L.top], L.var[L.top] || 0).main, coat = top === 'faction' || !top ? faction : top;
  const key = 'face' + JSON.stringify([faction, L.skin, L.hairColour, L.hairTip, L.eyes, O.data.slots.filter((s) => !['bottoms', 'shoes'].includes(s.id)).map((s) => L[s.id]), worn(L)]);
  // a simple drawing until the photo is ready
  const hc = L.hairColour, ink = 'stroke="#1e1a24" stroke-width="2.4"', H = O.items[L.hat] ? O.colours(O.items[L.hat], L.var[L.hat] || 0).main || '#888' : '';
  const long = /long|braid|loc|bob|wav|hime|coil|shag|half|tail/.test(part('hair')), bald = /bald/.test(part('hair'));
  const svg = `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M8 64c0-13 10-18 24-18s24 5 24 18z" fill="${esc(coat)}" ${ink}/>${long ? `<path d="M11 28c0 14 1 22 5 26h32c4-4 5-12 5-26z" fill="${hc}" ${ink}/>` : ''}<ellipse cx="32" cy="32" rx="20" ry="18" fill="${L.skin}" ${ink}/><ellipse cx="25" cy="35" rx="2.8" ry="4" fill="#1e1a24"/><ellipse cx="39" cy="35" rx="2.8" ry="4" fill="#1e1a24"/><path d="M29 43q3 2.4 6 0" fill="none" stroke="#7a3a3a" stroke-width="1.8" stroke-linecap="round"/>${bald ? '' : `<path d="M12 31c0-13 9-20 20-20s20 7 20 20c-6-5-12-6-20-6s-14 1-20 6z" fill="${hc}" ${ink}/>`}${hat ? `<path d="M11 25c0-12 9-18 21-18s21 6 21 18z" fill="${H === 'faction' ? faction : esc(H)}" ${ink}/>` : ''}</svg>`;
  return picture(key, 'czAvatar', size, svg, { look: L, colour: faction }, `;--ac:${esc(faction)}`);
}
export function icon(it, variant = 0, size = 64) {
  const slot = it.slot, face = !!O.data.slots.find((s) => s.id === slot)?.free, tinted = LAYERED[slot], mine = O.mine(), fc = O.faction(), blank = '<i class="czBlank"></i>';
  if (tinted && HAVE.has(it.id)) { const L = { skin: mine.skin, hairColour: mine.hairColour }; return picture('tint' + it.id + L.skin + L.hairColour, 'czIconWrap', size, plainHair(it.id, slot, L), { make: () => layered(it.id, slot, L) }); }
  if (HAVE.has(it.id) && !variant && !face) return `<span class="czIconWrap" style="width:${size}px;height:${size}px"><img src="${ICONS}${esc(it.id)}.png?v=${ICONS_V}" alt="" loading="lazy" class="in"></span>`;
  const base = { ...O.data.defaultLook, skin: mine.skin, hairColour: mine.hairColour, hairTip: mine.hairTip, eyes: mine.eyes, var: {} };
  for (const s of O.data.slots) if (s.none) base[s.id] = null; else if (face && s.free) base[s.id] = mine[s.id] || base[s.id];
  base[slot] = it.id; base.var[it.id] = variant; if (face) base.hair = 'hair_bald';
  const plain = O.colours(it, variant).main || '#888';
  return picture('icon' + it.id + '|' + variant + '|' + (tinted || face ? [mine.skin, mine.hairColour, mine.eyes, face ? O.data.slots.filter((s) => s.free).map((s) => mine[s.id]) : ''] : '') + fc, 'czIconWrap', size, HAVE.has(it.id) && !face ? `<img src="${ICONS}${esc(it.id)}.png?v=${ICONS_V}" alt="" loading="lazy"><i class="czVarDot" style="background:${plain === 'faction' ? fc : esc(plain)}"></i>` : HAVE.has(it.id) ? plainFace(it.id, slot, mine) : blank, { look: base, colour: fc, slot });
}
