/* =====================================================================
   Uni-mons: BUDDY BOND, THE SCREEN
   Your buddy stands in the painted scene of the land you're in. You can rub it, poke it, feed it, play with it
   and open the gift it found. Settings, words and every reaction: js/buddy-data.js. Guide: docs/BUDDY.md.
   Hearts, limits and the save are in js/buddy.js.

   How a Uni is brought to life here
     · Its own clips (Idle, Walk, Happy ...) keep playing. On top of them this file turns the head to your finger,
       closes the eyes, wags the tail and wiggles what you touch, by turning the bones a little more each frame.
     · Moves from BUDDY.reactions and BUDDY.tricks (jump, spin, flip ...) move the whole Uni, so they work for every
       shape. New Unis need nothing: parts are found by the names of the bones (docs/MODELS.md).
     · Where you touch: every bone gets an egg shape around the part of the body it moves; the first egg under
       your finger is the part.
   Phones without 3D get the Uni's picture, moved the same way, without the two ball games.
   ===================================================================== */
import * as THREE from 'three';
import { Gfx } from './scenes.js?v=20261225.0641';
import { uniModel, playAnim, blobShadow, disposeTree, toonMat, glowSprite } from './models.js?v=20261225.0641';
import { SceneBackdrop, SceneLight } from './battle-scenes.js?v=20261225.0641';
import { sizeOf, aura as mythicAura } from './mythic.js?v=20261225.0641';

let X = null, D = null;   // from js/buddy.js
let R = null;             // the open room
let EL = null, V = null;  // the screen's HTML; the 3D scene, camera and backdrop (made once)
const q = (s) => EL?.querySelector(s), esc = (v) => X.esc(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isOpen = () => !!R;
export function init(ctx) { X = ctx; D = ctx.D; if (R) close(true); }

/* =============================== the page =============================== */
function build() {
  if (EL) return; css();
  EL = document.createElement('div'); EL.id = 'buddy'; EL.className = 'hidden'; EL.setAttribute('role', 'dialog'); EL.setAttribute('aria-modal', 'true');
  EL.innerHTML = `<div class="bdStage"><div id="bdHost" tabindex="0" role="button"></div><img class="bdFlat hidden" alt=""><div class="bdBits" aria-hidden="true"></div><div class="bdFill" aria-hidden="true">${X.heart()}${X.heart()}</div>
      <div class="bdTop"><button type="button" class="bdRound" id="bdClose">✕</button><button type="button" class="bdName" id="bdInfo"></button><button type="button" class="bdRound" id="bdPhoto">📷</button></div>
      <div class="bdFind"></div><div class="bdSay" role="status"></div></div>
    <div class="bdPanel"><div class="bdChips"></div><div class="bdBody"></div><div class="bdTabs" role="tablist"></div></div><div class="bdCard hidden"></div>`;
  document.body.appendChild(EL); const W = D.words;
  q('#bdClose').setAttribute('aria-label', W.close); q('#bdClose').onclick = () => close(); q('#bdPhoto').setAttribute('aria-label', W.photo); q('#bdPhoto').title = W.photo;
  q('#bdPhoto').onclick = () => { const u = R.u; close(); X.photo(u); }; q('#bdInfo').onclick = () => friendship();
  const h = q('#bdHost'), f = q('.bdFlat'); for (const el of [h, f]) { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const e of ['pointerup', 'pointercancel']) el.addEventListener(e, up); el.addEventListener('contextmenu', (e) => e.preventDefault()); } h.addEventListener('lostpointercapture', up);
  h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (R && !R.game) petted(R.best || 'head'); } });
  EL.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  EL.addEventListener('click', clicks);
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => R && !R.flat && attach(), 250); });   // the phone was turned: fit the Uni to the new screen
}
function world() {
  if (V) return V; const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .05, 200); cam.position.set(0, 1.5, 0); cam.lookAt(0, 1, -7);
  const z = -D.room.distance; V = { scene, cam, back: new SceneBackdrop(scene, 'catch', cam), light: new SceneLight(scene, 'catch', { hemi: 1.8, key: 1.4, at: [2, 6, 3], ground: '#8888aa', z }) };
  V.root = new THREE.Group(); V.turn = new THREE.Group(); V.mid = new THREE.Group(); V.fit = new THREE.Group(); V.root.add(V.turn); V.turn.add(V.mid); V.mid.add(V.fit); V.shadow = blobShadow(1.3); V.props = new THREE.Group(); scene.add(V.root, V.shadow, V.props); return V;
}

/* =============================== open and close =============================== */
export function open(u, tab) {
  build(); if (R) close(true); const g3 = X.gfx !== false && !!Gfx.r;
  R = { u, tab: tab === 'play' || tab === 'feed' ? tab : 'feed', flat: !g3, t: 0, pos: v3(), goal: v3(), yaw: 0, moves: [], pose: {}, love: 0, look: null, lookYaw: 0, lookPitch: 0, eyes: 1, rub: 0, spotRub: 0, tick: 0, idleAt: 6, lines: [], bones: new Map(), parts: [], h: 2.2, busy: 0, still: still() };
  EL.classList.remove('hidden'); EL.classList.toggle('flat', R.flat); q('.bdCard').classList.add('hidden'); q('.bdBits').innerHTML = ''; q('.bdSay').innerHTML = ''; EL.setAttribute('aria-label', X.say('playWith', { u }));
  const land = D.room.scene === 'home' ? X.SPECIES[u.sid].land : X.land(), L = X.lands?.[land] || Object.values(X.lands || {})[0]; EL.style.setProperty('--sky', `linear-gradient(${L?.battleBg?.[0] || '#7ab8e8'},${L?.battleBg?.[1] || '#d8eef8'})`);
  const f = q('.bdFlat'); f.classList.toggle('hidden', !R.flat); if (R.flat) { f.src = X.thumb(u.sid, u.shiny); R.parts = Object.keys(D.spots).filter((p) => ['head', 'belly', 'feet'].includes(p)); }
  redraw(true); X.show('buddy');
  if (g3) { const w = world(), S = w.back.set(land, '', L?.ground); w.light.set(S, Gfx.r); w.shadow.visible = !w.light.real; stand(u); }
  greet();
}
function stand(u) {
  const w = V, sp = X.SPECIES[u.sid], m = uniModel(sp, { shiny: u.shiny }), me = R; w.fit.clear(); w.fit.scale.setScalar(sizeOf(sp, 'catch')); w.fit.add(m); R.model = m; const a = mythicAura(sp, 'catch'); if (a) w.fit.add(a);
  let n = 0; const wait = () => { if (R !== me) return; if (!m.userData.gl && n++ < 60) return setTimeout(wait, 100); measure(); SceneLight.cast(m); R.ready = true; }; setTimeout(wait, 0); measure();
}
/* a good size on this screen: tiny Unis a little bigger, giants smaller, and wide wings kept inside the picture */
function measure() {
  const w = V, C = D.room; if (!R?.model) return; w.root.position.set(0, 0, 0); w.turn.rotation.set(0, 0, 0); w.turn.scale.set(1, 1, 1); w.mid.rotation.set(0, 0, 0); w.mid.position.set(0, 0, 0); w.fit.position.set(0, 0, 0); w.root.scale.setScalar(1); w.root.position.z = -C.distance;
  const o = w.back.outline(R.model, w.root.position) || { lo: -1, hi: 1, bottom: 0, top: 2.2 }, h = Math.max(.4, o.top - Math.min(0, o.bottom)), wide = Math.max(.4, 2 * Math.max(-o.lo, o.hi)), room = q('#bdHost').clientHeight || 400;
  const ty = Math.tan((w.cam.fov || 55) / 2 * Math.PI / 180), topSpace = 1 - 2 * Math.min(.3, 74 / room), high = 1.5 + C.distance * Math.tan(Math.atan(topSpace * ty) - Math.atan(.5 / 7));
  const k = Math.min(clamp(h, C.height[0], C.height[1]) / h, C.widest * 2 * ty * w.cam.aspect * C.distance / wide, high / h); w.root.scale.setScalar(k); R.k = k; R.h = h * k; R.low = Math.max(0, o.bottom); R.wide = wide * k; R.roof = Math.max(.35, 1.5 + (C.distance - Math.min(1.4, .3 + R.h * .4)) * Math.tan(Math.atan(ty) - Math.atan(.5 / 7)) - R.h * .92);   // roof: how high it can jump and still be seen
  const mid = h / 2; w.mid.position.y = mid; w.fit.position.y = -mid; R.mid = mid; w.shadow.scale.setScalar(clamp(wide * k * .36, .5, 1.3)); rig();
}
export function close(quiet) {
  if (!R) return; if (V) { V.fit.children.slice().forEach((c) => { V.fit.remove(c); disposeTree(c); }); clearProps(); } clearTimeout(R.sayTimer); R = null; EL.classList.add('hidden'); q('.bdBits').innerHTML = ''; if (!quiet) X.show('map');
}
export function attach() { if (!R || R.flat) return; Gfx.attach(q('#bdHost'), world().scene, V.cam); V.back.place(0); V.back.sized(Gfx.r.domElement.height || 800); measure(); }
function clearProps() { for (const o of V.props.children.slice()) { V.props.remove(o); disposeTree(o); } }

/* hello: the first words of a visit, and what waits for you */
function greet() {
  const u = R.u, first = !X.S().bond?.start, r = X.hello(u), extra = X.snacks(u);
  if (first) line(X.say('first', { u }), 5200); else if (r?.extra) line(X.say('away', { u, n: r.extra }), 3800); else if (r) line(X.say('hello', { u }), 2600);
  if (extra) line(extra, 4200); play(D.reactions[r?.extra ? 'away' : r ? 'hello' : 'again']); after(r);
  if (!first) { if (X.giftReady()) line(X.say('gift', { u }), 3600); else line(hint(), 4600); }
}
const hint = () => { const h = D.words.hints; return X.say('hints', { u: R.u, taste: D.tasteNames[X.tasteOf(R.u)] }) || h[0]; };
/* after something that can give hearts: the number that flies up, and the level card */
function after(r) { if (!r) return; if (r.hearts) { plus(r.hearts); } redraw(); if (r.up) { const me = R; setTimeout(() => R === me && levelCard(), 1500); } }

/* =============================== the bottom panel =============================== */
const tabs = [['feed', '🍪'], ['play', '🎾'], ['friends', '💗']];
export function redraw(all) {
  if (!R || !EL) return; const u = R.u, p = X.progress(u), W = D.words, gold = X.golden(u);
  q('#bdInfo').innerHTML = `<b>${esc(X.nameOf(u))}</b>${X.heartRow(u)}<small>${esc(p.name)} · ${esc(p.next ? X.say('toNext', { have: p.have, need: p.need }) : X.say('max', { have: p.have }))}</small>`; EL.style.setProperty('--heart', gold ? D.room.heartGold : D.room.heart);
  q('.bdChips').innerHTML = Object.entries(D.care).map(([k, c]) => { const n = X.done(u, k); return `<button type="button" data-chip="${k}" class="${n >= c.times ? 'full' : ''}" aria-label="${esc(c.name)}: ${n} of ${c.times} today"><span>${c.icon}</span><i>${Array.from({ length: c.times }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i></button>`; }).join('');
  q('.bdTabs').innerHTML = R.game ? '' : tabs.map(([k, i]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${R.tab === k}">${i} ${esc(k === 'friends' ? W.friendship : W[k])}</button>`).join('');
  const b = q('.bdBody'), x = b.firstElementChild?.scrollLeft || 0; b.innerHTML = R.game ? gameBar() : R.tab === 'feed' ? foodRow() : playRow(); const f = giftBar(), fd = q('.bdFind'); if (fd.dataset.f !== f) { fd.dataset.f = f; fd.innerHTML = f; } const row = b.querySelector('.bdRow'); if (row && !all) row.scrollLeft = x; gift3d();
}
/* the round button in the corner: a gift to open, or a new level to look at */
function giftBar() { if (R.game) return ''; const g = X.giftReady(), l = !g && X.levelReady(); return g ? `<button type="button" data-gift="1" aria-label="${esc(D.words.open)}"><span>🎁</span><b>${esc(D.words.openShort)}</b></button>` : l ? `<button type="button" data-level="1" aria-label="${esc(l.title)}"><span>💗</span><b>${esc(D.words.newLevel)}</b></button>` : ''; }
function foodRow() {
  const u = R.u, l = X.food(u), full = !X.left(u, 'feed'); if (!l.length) return `<p class="bdNone">${esc(X.say(full ? 'full' : 'noFood', { u }))}</p>`;
  return `<div class="bdRow${full ? ' dim' : ''}">${l.map((f) => `<button type="button" class="bdFood" data-food="${f.id}" aria-label="${esc(ITEMS[f.id].name)}, you have ${f.n}${f.loved ? ', a favourite' : ''}"><span class="n">${f.n}</span>${f.loved ? `<span class="lv">${X.heart()}</span>` : ''}${ART.item(ITEMS[f.id], 44)}<b>${esc(ITEMS[f.id].name)}</b><small>+${f.hearts} ${X.heart()}</small></button>`).join('')}</div>`;
}
function playRow() {
  const u = R.u, l = X.level(u), G = R.flat ? [] : Object.entries(D.games);
  return `<div class="bdRow">${G.map(([id, g]) => `<button type="button" class="bdFood game" data-game="${id}"><em>${g.icon}</em><b>${esc(g.name)}</b></button>`).join('')}${D.tricks.map((t) => `<button type="button" class="bdFood trick" data-trick="${t.id}" ${t.level > l ? 'aria-disabled="true"' : ''}><em>${t.level > l ? '🔒' : t.icon || '✨'}</em><b>${esc(t.name)}</b>${t.level > l ? `<small>${esc(X.levelName(t.level))}</small>` : ''}</button>`).join('')}</div>`;
}
function gameBar() { const g = R.game, G = D.games[g.id]; return `<div class="bdGame"><div><b>${G.icon} ${esc(G.name)}</b><small>${esc(G.text.replace('{name}', X.nameOf(R.u)))}</small></div><strong>${g.id === 'ball' ? `${g.n} / ${G.throws}` : `<span id="bdN">${g.n}</span> · <span id="bdT">${Math.ceil(g.left)}</span> s`}</strong><button type="button" class="btn" data-stop="1">${esc(D.words.done)}</button></div>`; }
function clicks(e) {
  const b = e.target.closest?.('button'); if (!b || !R) return; const d = b.dataset;
  if (d.chip) { line(D.care[d.chip].tip.replace('{name}', X.nameOf(R.u)), 3400, true); X.sfx('tap'); }
  else if (d.tab) { X.sfx('tap'); if (d.tab === 'friends') return friendship(); R.tab = d.tab; redraw(true); }
  else if (d.food) feed(d.food); else if (d.game) startGame(d.game); else if (d.trick) trick(d.trick); else if (d.stop) endGame(true); else if (d.gift) openGift(); else if (d.level) levelCard(); else if (d.lvclaim) claimLevel(d.lvclaim);
}

/* =============================== what it says =============================== */
function line(text, ms = 3000, now) { if (!R || !text) return; if (now) { R.lines = []; clearTimeout(R.sayTimer); R.sayTimer = 0; } R.lines.push([text, ms]); if (!R.sayTimer) nextLine(); }
function nextLine() { const me = R, l = R.lines.shift(), el = q('.bdSay'); if (!l) { el.innerHTML = ''; R.sayTimer = 0; return; } el.innerHTML = `<span>${esc(l[0])}</span>`; R.sayTimer = setTimeout(() => R === me && nextLine(), l[1]); }

/* =============================== little hearts, stars and crumbs =============================== */
function bits(kind, n, at, colour) {
  const box = q('.bdBits'); if (!box || !R) return; n = Math.round(n * (R.still ? .4 : 1) * (D.room.bits ?? 1)); const p = at || spotXY('head');
  for (let i = 0; i < n && box.children.length < 46; i++) { const el = document.createElement('i'), a = kind === 'crumbs' ? rnd(-2.8, -.3) : rnd(-2.5, -.6), s = kind === 'crumbs' ? rnd(20, 52) : rnd(46, 120); el.className = kind; el.style.cssText = `left:${p.x + rnd(-14, 14)}px;top:${p.y + rnd(-10, 10)}px;--x:${Math.cos(a) * s}px;--y:${Math.sin(a) * s}px;--s:${rnd(.6, 1.25)};--r:${rnd(-40, 40)}deg;animation-delay:${i * (kind === 'hearts' ? 60 : 18)}ms;${colour ? `background:${colour}` : ''}`; if (kind === 'hearts') el.innerHTML = X.heart(); else if (kind === 'stars') el.textContent = '✦'; box.appendChild(el); setTimeout(() => el.remove(), 1500 + i * 60); }
}
function plus(n) { const p = spotXY('head'), el = document.createElement('b'); el.className = 'plus'; el.style.cssText = `left:${p.x}px;top:${Math.max(96, p.y - 26)}px`; el.innerHTML = `+${n} ${X.heart()}`; q('.bdBits').appendChild(el); setTimeout(() => el.remove(), 1900); }
const toXY = (v) => { const h = q('#bdHost'), p = v.clone().project(V.cam); return { x: (p.x + 1) / 2 * h.clientWidth, y: (1 - p.y) / 2 * h.clientHeight }; };
function spotXY(part) {
  const h = q('#bdHost'), W = h.clientWidth || 360, H = h.clientHeight || 400; if (R.flat || !R.model) return { x: W / 2, y: H * (part === 'head' ? .38 : .6) };
  if (part === 'mouth') return toXY(mouth()); const p = R.head ? centre(R.head) : V.root.position.clone().setY(V.root.position.y + R.h * .8); p.y += R.head ? R.head.r.y * R.k * .6 : 0; return toXY(p);
}

/* =============================== the body: bones and the parts they move =============================== */
const kindOf = (n) => (/^ear/i.test(n) ? 'ears' : /^tail/i.test(n) ? 'tail' : /^wing/i.test(n) ? 'wings' : /^(leg|shin|foot|feet|toe)/i.test(n) ? 'feet' : /^(head|top|eye|neck|jaw|horn|hat)/i.test(n) ? 'head' : /^cape/i.test(n) ? 'back' : /^orbit/i.test(n) ? '' : 'body');
function rig() {
  const gl = R.model?.userData.gl; if (!gl || R.rigged === gl) return; R.rigged = gl; R.bones = new Map(); R.eggs = []; const box = new Map(), p = v3();
  gl.root.traverse((o) => { if (o.isBone && !R.bones.has(o.name)) R.bones.set(o.name, { b: o, q0: o.quaternion.clone(), qw: null, s0: o.scale.clone(), sw: null }); });
  gl.root.traverse((o) => {
    if (!o.isSkinnedMesh || o.material?.side === THREE.BackSide) return; const g = o.geometry.attributes, n = g.position.count, step = Math.max(1, Math.floor(n / 2500));
    for (let i = 0; i < n; i += step) { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = g.skinWeight.getComponent(i, k); if (w > bw) { bw = w; bi = g.skinIndex.getComponent(i, k); } } const b = o.skeleton.bones[bi]; if (!b) continue; p.fromBufferAttribute(g.position, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[bi]); (box.get(b) || box.set(b, new THREE.Box3()).get(b)).expandByPoint(p); }
  });
  for (const [b, x] of box) { const kind = kindOf(b.name); if (!kind) continue; const c = x.getCenter(v3()), r = x.getSize(v3()).multiplyScalar(.55); r.set(Math.max(.07, r.x), Math.max(.07, r.y), Math.max(.07, r.z)); R.eggs.push({ b, kind, c, r }); }
  const big = (l) => l.sort((a, b) => b.r.x * b.r.y * b.r.z - a.r.x * a.r.y * a.r.z)[0], own = R.eggs.filter((e) => e.b.name === 'head'); R.head = own[0] || null; R.body = big(R.eggs.filter((e) => e.kind === 'body')) || null; if (!R.head) R.head = R.body;
  R.hasHead = !!own[0]; const has = new Set(R.eggs.map((e) => e.kind)); R.parts = Object.keys(D.spots).filter((s) => ['head', 'belly', 'back'].includes(s) || (s === 'chin' ? R.hasHead : has.has(s)));
  const pick = (re) => [...R.bones.values()].filter((x) => re.test(x.b.name)); R.eyesB = pick(/^eye/i); R.tailB = pick(/^tail/i); R.earB = pick(/^ear/i); R.wingB = pick(/^wing[LR]$/i); R.headB = R.bones.get('head') || R.bones.get('chest') || R.bones.get('body'); R.best = favourite(R.u);
}
const centre = (e) => { e.b.updateWorldMatrix(true, false); return e.c.clone().applyMatrix4(e.b.matrixWorld); };
/* where food goes: under the eyes, at the front of the face */
function mouth() {
  const e = R.head; if (!e) return v3(0, R.h * .6, V.root.position.z + 1); const p = e.c.clone(), l = R.eyesB || []; e.b.updateWorldMatrix(true, false); if (R.hasHead) p.y -= e.r.y * .3; p.z += e.r.z * .92;
  if (l.length > 1) { const at = (x) => e.b.worldToLocal(x.b.getWorldPosition(v3())), a = at(l[0]), b = at(l[1]); p.y = (a.y + b.y) / 2 - a.distanceTo(b) * .58 - Math.max(0, e.c.z + e.r.z - Math.max(a.z, b.z)) * .42; p.x = (a.x + b.x) / 2; }
  return p.applyMatrix4(e.b.matrixWorld);
}
/* the favourite spot: from the Uni's own id, so it's the same on every phone and after every visit. Once found it is saved as u.spot */
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };
export function favourite(u) { const all = Object.keys(D.spots), known = all[(u.spot || 0) - 1]; if (known && (!R?.parts.length || R.parts.includes(known))) return known; const l = R?.parts.length ? R.parts : all; return l.reduce((a, b) => (hash(u.uid + b) > hash(u.uid + a) ? b : a)); }

const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ro = v3(), rd = v3();
function aim(x, y) { const h = q('#bdHost').getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - h.left) / h.width * 2 - 1, 1 - (y - h.top) / h.height * 2), V.cam); }
/* the part of the body under a point on the screen, or '' */
export function partAt(x, y) {
  if (!R) return ''; if (R.flat) { const b = q('.bdFlat').getBoundingClientRect(), k = (y - b.top) / b.height; return x < b.left || x > b.right || k < 0 || k > 1 ? '' : k < .42 ? 'head' : k < .8 ? 'belly' : 'feet'; }
  if (!R.eggs) return ''; aim(x, y); let best = Infinity, part = '';
  for (const e of R.eggs) {
    inv.copy(e.b.matrixWorld).invert(); ro.copy(ray.ray.origin).applyMatrix4(inv).sub(e.c).divide(e.r); rd.copy(ray.ray.direction).transformDirection(inv); const len = v3().copy(ray.ray.direction).applyMatrix4(new THREE.Matrix4().extractRotation(inv)); rd.copy(len).divide(e.r);
    const a = rd.dot(rd), b = ro.dot(rd), c = ro.dot(ro) - 1, d = b * b - a * c; if (d < 0) continue; const t = (-b - Math.sqrt(d)) / a, hit = ro.clone().addScaledVector(rd, t), far = v3().copy(hit).multiply(e.r).add(e.c).applyMatrix4(e.b.matrixWorld).distanceTo(ray.ray.origin); if (far >= best) continue; best = far;
    part = e.kind === 'head' ? (hit.y < -.3 && hit.z > -.2 ? 'chin' : 'head') : e.kind === 'body' ? (!R.hasHead && hit.y > .45 ? 'head' : hit.z < -.25 || (hit.y > .8 && R.hasHead) ? 'back' : 'belly') : e.kind;
  }
  return part === 'chin' && !R.parts.includes('chin') ? 'head' : part;
}

/* =============================== moves (BUDDY.reactions, BUDDY.tricks) =============================== */
export function play(list, then) { if (!R) return; if (!list?.length) return then?.(); R.moves = list.map((m) => ({ ...m, t: 0 })); R.then = then || null; R.goal.set(0, 0, 0); }
function begin(m) {
  if (m.sound) (m.sound === 'cry' ? X.cry(R.u.sid) : X.sfx(m.sound)); if (m.hearts) bits('hearts', m.hearts); if (m.stars) bits('stars', m.stars); if (m.crumbs) bits('crumbs', m.crumbs, spotXY('mouth'), R.eats || '#d89a4a');
  if (m.do === 'clip' && R.model) { const c = R.model.userData.gl?.actions[m.clip]?.getClip().duration; playAnim(R.model, m.clip || 'Happy', { once: true, timeScale: c ? clamp(c / (m.s || 1), .6, 1.6) : 1 }); } m.from = R.goal.clone();
}
function stepMoves(dt) {
  const P = R.pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, sq: 0, hy: 0, hp: 0, hr: 0, eyes: 1 }, m = R.moves[0]; if (!m) return; if (!m.on) { m.on = 1; begin(m); if (!R) return; }
  const up = (d) => Math.min(m.up ?? d, R.roof || 9), s = Math.max(.05, m.s || .5), k = Math.min(1, (m.t += dt) / s), n = m.times || 1, env = Math.sin(Math.PI * k), hold = Math.min(1, k * 4, (1 - k) * 4), arc = 4 * k * (1 - k), turns = (m.turns ?? 1) * TAU * ease(k); if (m.eyes != null) P.eyes = m.eyes;
  switch (m.do) {
    case 'jump': { const f = (k * n) % 1; P.y = up(.5) * 4 * f * (1 - f); P.sq = k < 1 ? Math.max(0, .16 - f * .9) + Math.max(0, f - .86) * .9 : 0; break; }
    case 'spin': P.yaw = turns; P.y = up(0) * arc; break;
    case 'flip': P.pitch = -turns; P.y = up(1) * .85 * arc; break;
    case 'roll': P.roll = turns; P.x = Math.sin(TAU * k) * -.5; break;
    case 'step': R.goal.set(m.x || 0, 0, m.z || 0); P.y = up(.2) * arc; break;
    case 'sway': P.roll = (m.by ?? .2) * Math.sin(TAU * n * k) * Math.min(1, hold * 1.5); break;
    case 'nod': P.hp = .38 * Math.abs(Math.sin(Math.PI * n * k)); break;
    case 'shake': P.hy = .5 * Math.sin(TAU * n * k) * hold; break;
    case 'tilt': P.hr = (m.by ?? .3) * hold; break;
    case 'squash': P.sq = (m.by ?? .15) * Math.abs(Math.sin(Math.PI * n * k)) ; break;
    case 'nuzzle': P.z = .9 * hold; P.hr = Math.sin(TAU * 2 * k) * .16 * hold; P.pitch = .1 * hold; break;
  }
  if (k >= 1) { R.moves.shift(); if (!R.moves.length) { R.goal.set(0, 0, 0); const t = R.then; R.then = null; t?.(); } }
}

/* =============================== every frame =============================== */
const E3 = new THREE.Euler(), Q1 = new THREE.Quaternion();
/* turn a bone a little more than its clip does. Clips only write a bone when it changes, so what was there before our turn is kept */
function bend(x, pitch, yaw, roll, sy) {
  const b = x.b; if (!x.qw || !b.quaternion.equals(x.qw)) x.q0.copy(b.quaternion); b.quaternion.copy(x.q0).premultiply(Q1.setFromEuler(E3.set(pitch, yaw, roll))); x.qw = (x.qw || new THREE.Quaternion()).copy(b.quaternion);
  if (sy != null) { if (!x.sw || !b.scale.equals(x.sw)) x.s0.copy(b.scale); b.scale.copy(x.s0); b.scale.y *= sy; x.sw = (x.sw || v3()).copy(b.scale); }
}
export function frame(dt, raw = dt) {
  if (!R) return; dt = Math.min(.06, dt); R.t += dt; stepMoves(dt); if (!R) return; if (R.game) stepGame(dt); if (R?.eat) stepEat(dt); if (!R) return;
  const T = R.ptr; if (T && T.mode === 'rub' && T.part && !R.eat && !R.game && performance.now() - T.at > 450 && (T.len < 8 || R.rubbing)) { R.rubbing = true; rub((D.petting.hold || 0) * dt, T.part); if (!R) return; }   // a finger that just rests there is a cuddle
  const P = R.pose, slow = Math.min(1, dt * 7); R.love += ((R.rubbing ? 1 : 0) - R.love) * Math.min(1, dt * (R.rubbing ? 5 : 1.8)); R.eyes += (Math.min(P.eyes, 1 - R.love * .95) - R.eyes) * Math.min(1, dt * 14);
  R.pos.lerp(R.goal, Math.min(1, dt * (R.run || 6))); if (!R.moves.length && !R.game && !R.eat && !R.rubbing && R.t > R.idleAt) idle();
  const L = R.leap; let ly = 0; if (L) { L.t += dt; const k = Math.min(1, L.t / L.s); if (k < .5) { const e = Math.sin(k * Math.PI); R.pos.x = L.x0 + (L.x - L.x0) * e; ly = L.y * e; } else { if (!L.top) { L.top = 1; L.hit?.(); if (!R) return; } R.pos.x = L.x; ly = L.y * Math.cos((k - .5) * Math.PI); } if (k >= 1) R.leap = null; }
  if (R.flat) { flatPose(P, ly); return; }
  const w = V, wantYaw = R.look && !R.game ? 0 : 0; if (R.turning !== true && R.t > (R.backAt || 0)) R.yaw += (wantYaw - R.yaw) * Math.min(1, dt * 3);
  w.root.position.set(R.pos.x + P.x, P.y + ly, -D.room.distance + R.pos.z + P.z); w.turn.rotation.set(0, R.yaw + P.yaw + clamp((R.goal.x - R.pos.x) * .5, -.9, .9), 0); const sq = clamp(P.sq + Math.sin(R.t * 13) * .018 * R.love, -.3, .5); w.turn.scale.set(1 + sq * .55, 1 - sq, 1 + sq * .55); w.mid.rotation.set(P.pitch, 0, P.roll + Math.sin(R.t * 4.2) * .05 * R.love); w.mid.position.y = R.mid - (P.roll ? R.mid * (1 - Math.abs(Math.cos(P.roll))) * .12 : 0);
  // ---- the head follows your finger, and looks at you again when you let go
  let hy = -R.yaw * .4, hp = 0; const look = R.look; if (look && R.headB) { const e = R.head ? centre(R.head) : w.root.position, d = v3().copy(look).sub(e); hy = clamp(Math.atan2(d.x, Math.max(.6, d.z)) - R.yaw, -.85, .85); hp = clamp(-Math.atan2(d.y, Math.hypot(d.x, Math.max(.6, d.z))), -.5, .5); }
  R.lookYaw += (hy - R.lookYaw) * slow; R.lookPitch += (hp - R.lookPitch) * slow; const f = R.hasHead ? .75 : .3;
  if (R.headB) bend(R.headB, (R.lookPitch * f + P.hp) * (R.hasHead ? 1 : .5), R.lookYaw * f + P.hy * (R.hasHead ? 1 : .5), P.hr * (R.hasHead ? 1 : .5) + Math.sin(R.t * 5) * .09 * R.love);
  for (const e of R.eyesB || []) bend(e, 0, 0, 0, Math.max(.08, R.eyes));
  const happy = Math.max(R.love, R.moves.length ? .55 : 0); (R.tailB || []).forEach((t, i) => bend(t, 0, Math.sin(R.t * (happy > .3 ? 11 : 3) - i * .7) * (.07 + happy * .3), 0)); (R.earB || []).forEach((t, i) => bend(t, 0, 0, Math.sin(R.t * 18 + i * 2) * .22 * (R.part === 'ears' ? R.love : 0) + (/L$/.test(t.b.name) ? -1 : 1) * -.16 * R.love)); if (R.part === 'wings') (R.wingB || []).forEach((t) => bend(t, 0, 0, (/L$/.test(t.b.name) ? 1 : -1) * Math.sin(R.t * 16) * .2 * R.love));
  w.shadow.position.set(w.root.position.x, .02, w.root.position.z); w.shadow.material.opacity = 1 / (1 + (P.y + ly) * 1.6); if (R.parcel) { const p = R.parcel; p.rotation.y = Math.sin(R.t * 1.4) * .25; const j = Math.max(0, Math.sin(R.t * 3.1)); p.position.y = j * j * .12; p.scale.set(1 + j * .03, 1 - j * .04, 1 + j * .03); if (p.visible && !R.still && R.t > (R.wink || 0)) { R.wink = R.t + 1.1; bits('stars', 2, toXY(p.position.clone().add(v3(0, .5, 0)))); } }
  if (X.S() && R.u.shiny && !R.still && R.t > (R.glint || 1)) { R.glint = R.t + rnd(1.2, 2.6); bits('stars', 1, toXY(w.root.position.clone().add(v3(rnd(-.5, .5) * R.wide * .7, rnd(.3, .95) * R.h, .4)))); }
  w.back.frame(dt, raw); w.light.check(); if (!w.light.real) w.shadow.visible = true;
}
function flatPose(P, ly) { q('.bdFlat').style.transform = `translate(-50%,0) translate(${(R.pos.x + P.x) * 60}px,${-(P.y + ly) * 70}px) rotate(${(P.roll + P.pitch + P.hr * .4 + Math.sin(R.t * 5) * .04 * R.love) * 57.3}deg) scale(${(1 + P.sq * .5) * (Math.cos(P.yaw) || .01) * (1 + P.z * .15)},${(1 - P.sq) * (1 + P.z * .15) * (1 + Math.sin(R.t * 2.2) * .012)})`; }
function idle() { const I = D.reactions.idle; R.idleAt = R.t + rnd(...I.every) + 1; if (!R.still) play(I.list[Math.floor(Math.random() * I.list.length)]); }

/* =============================== touching =============================== */
function down(e) {
  if (!R) return; if (R.ptr) { if (e.isPrimary !== true || R.ptr.id === e.pointerId) return; R.ptr = null; }   // a second finger waits; a finger the phone lost track of doesn't block the next one
  e.preventDefault?.(); try { q('#bdHost').setPointerCapture?.(e.pointerId); } catch (x) { /* the finger is already gone */ }
  R.idleAt = R.t + 6; R.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), trail: [[performance.now(), e.clientX, e.clientY]], len: 0 }; const p = R.ptr;
  if (R.game) { if (R.game.id === 'bubbles') { tapBubble(e.clientX, e.clientY); p.mode = 'game'; } else p.mode = 'ball'; return; }
  if (R.parcel && hitParcel(e.clientX, e.clientY)) { p.mode = 'gift'; return; }
  p.part = R.eat ? '' : nearPart(e.clientX, e.clientY); p.mode = p.part ? 'rub' : 'turn'; p.hx = p.x; p.hy = p.y; R.tick = Math.max(R.tick, D.petting.tick - (D.petting.first ?? 0)); lookAt(e);
}
function lookAt(e) { if (R.flat) return; aim(e.clientX, e.clientY); const z = -D.room.distance + 1.6; R.look = ray.ray.at((z - ray.ray.origin.z) / Math.min(-.05, ray.ray.direction.z), v3()); }
function move(e) {
  if (!R) return; const p = R.ptr; if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, d = Math.hypot(dx, dy); p.x = e.clientX; p.y = e.clientY; p.len += d; p.trail.push([performance.now(), p.x, p.y]); if (p.trail.length > 12) p.trail.shift(); R.idleAt = R.t + 6;
  if (p.mode === 'ball') { dragBall(e.clientX, e.clientY); return; } if (p.mode === 'game' || p.mode === 'gift') return; lookAt(e);
  // starting just beside the Uni and rubbing onto it is petting too
  if (p.mode === 'turn' && !R.eat && p.len < 90 && partAt(p.x, p.y)) { p.mode = 'rub'; R.turning = false; }
  if (p.mode === 'turn') { if (!R.flat) { R.yaw = clamp(R.yaw + dx * .012, -Math.PI, Math.PI); R.turning = true; R.backAt = R.t + 4; } return; }
  // a finger slips off the edge now and then: that still counts
  let part = nearPart(p.x, p.y);
  if (part) { p.hx = p.x; p.hy = p.y; } else if (Math.hypot(p.x - p.hx, p.y - p.hy) < 46) part = p.part;
  if (!part) { R.rubbing = false; return; }
  R.part = p.part = part;
  if (p.len < 8) return;
  R.rubbing = true;
  rub(d, part);
}
/* the part under a thumb: a thumb is wide, so a touch just beside the Uni counts as well */
function nearPart(x, y) {
  const at = partAt(x, y); if (at) return at; const n = D.petting.reach || 0;
  for (const [a, b] of n ? [[0, -1], [-1, 0], [1, 0], [0, 1]] : []) { const p = partAt(x + a * n, y + b * n); if (p) return p; }
  return '';
}
/* d: how far the finger moved, in pixels (a finger that rests on the Uni counts a little as well, see frame) */
function rub(d, part) {
  const C = D.petting, fav = part === R.best, busy = R.moves.some((m) => m.pet);
  d = Math.min(d, 60) * (fav ? C.spotBoost || 1 : 1); R.tick += d;
  if (!busy) { R.rub += d; if (fav) R.spotRub += d; }
  if (R.tick > C.tick) {
    R.tick = 0; const h = q('.bdStage').getBoundingClientRect(); bits('hearts', fav ? 2 : 1, { x: R.ptr.x - h.left, y: R.ptr.y - h.top - 14 });
    if (R.t > (R.purrAt || 0)) { R.purrAt = R.t + .38; X.sfx('purr'); if (C.vibrate) try { navigator.vibrate?.(fav ? [14, 40, 14] : 10); } catch (e) { /* no motor */ } }
  }
  filler(); if (R.rub >= C.rub && !busy) petted(R.spotRub > R.rub * .5 ? R.best : part);
}
/* the heart above your finger that fills up while you pet (only while petting still gives hearts today) */
function filler(off) {
  const el = q('.bdFill'), p = R?.ptr, show = !off && p && R.rubbing && D.petting.meter !== false && X.left(R.u, 'pet') > 0 && !R.moves.some((m) => m.pet); el.classList.toggle('on', !!show); if (!show) return;
  const h = q('.bdStage').getBoundingClientRect(); el.style.left = `${clamp(p.x - h.left, 34, h.width - 34)}px`; el.style.top = `${Math.max(112, p.y - h.top - 74)}px`; el.style.setProperty('--f', `${Math.round(clamp(R.rub / D.petting.rub, 0, 1) * 100)}%`);
}
function petted(part) {
  const u = R.u, fav = part === R.best; R.rub = R.spotRub = 0; const found = fav && X.foundSpot(u, Object.keys(D.spots).indexOf(R.best) + 1), r = X.care('pet', u);
  play((fav ? D.reactions.spot : D.reactions.pet).map((m) => ({ ...m, pet: 1 }))); line(found ? X.say('spot', { u, spot: D.spots[part] }) : r.over && !R.told ? (R.told = 1, X.say('petDone', { u })) : fav ? X.say('spotHint', { u, spot: D.spots[part] }) : r.hearts ? X.say('pet', { u }) : '', 3000, true); after(r);
}
function up(e) {
  if (!R || !R.ptr || R.ptr.id !== e.pointerId) return; const p = R.ptr; R.ptr = null; R.rubbing = false; R.turning = false; filler(true); const me = R; setTimeout(() => { if (R === me && !R.ptr) R.look = null; }, 700);
  if (p.mode === 'gift') return openGift(); if (p.mode === 'ball') return throwBall(p); if (p.mode !== 'rub' || p.len > 16 || performance.now() - p.at > 450) return;
  R.part = p.part; const l = D.reactions.poke[p.part]; if (l && !R.moves.some((m) => m.pet)) { play(l); if (!l.some((m) => m.sound)) X.sfx('pop'); } R.rub += 40;
}

/* =============================== food =============================== */
/* 3D food, about as big as a hand. Add a shape: a new name here, and use it as `model` in js/buddy-data.js */
const INK = new THREE.MeshBasicMaterial({ color: '#1e1a24', side: THREE.BackSide }); INK.userData.keep = true;
/* a painted piece with its dark outline (a slightly bigger copy, seen from behind) */
function piece(g, geo, colour, ink = .03) {
  const m = new THREE.Mesh(geo, toonMat({ color: colour })); m.castShadow = true; g.add(m); if (!ink) return m; geo.computeBoundingBox(); const s = geo.boundingBox.getSize(v3()), o = new THREE.Mesh(geo, INK); o.scale.set(1 + ink / Math.max(.05, s.x), 1 + ink / Math.max(.05, s.y), 1 + ink / Math.max(.05, s.z)); m.add(o); return m;
}
const G3 = { ball: (r) => new THREE.SphereGeometry(r, 18, 12), tube: (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), box: (x, y, z) => new THREE.BoxGeometry(x, y, z) };
const SHAPES = {
  cookie: (a, c) => { a(G3.tube(.3, .28, .1), c, 0, 0, 0, 1.2); for (const [x, y] of [[-.1, .08], [.12, .1], [0, -.1], [-.16, -.08], [.15, -.07]]) a(G3.ball(.045), '#5a3420', x, y, .07); },
  bun: (a) => { a(G3.ball(.3), '#c9803a', 0, 0, 0, 0, [1, .68, 1]); a(G3.ball(.27), '#ffc94a', 0, .07, .02, 0, [1, .62, 1]); },
  pepper: (a, c) => { a(new THREE.ConeGeometry(.185, .42, 18), c, 0, -.14, 0, Math.PI); a(G3.ball(.2), c, 0, .08, 0, 0, [1, .85, 1]); a(G3.tube(.03, .045, .16, 8), '#3a8a3a', .02, .32, 0, -.25); a(G3.ball(.13), '#4aa84a', 0, .22, 0, 0, [1.1, .4, 1.1]); },
  strips: (a, c) => { a(G3.box(.14, .5, .05), c, -.1, 0, 0, .25); a(G3.box(.14, .46, .05), '#c4724a', .1, .02, .03, -.2); a(G3.box(.03, .4, .06), '#f0c0a0', .1, .02, .035, -.2); },
  melon: (a) => { a(new THREE.CylinderGeometry(.34, .34, .13, 24, 1, false, -Math.PI / 2, Math.PI), '#3a9a4a', 0, .14, 0, 1.57); a(new THREE.CylinderGeometry(.3, .3, .14, 24, 1, false, -Math.PI / 2, Math.PI), '#d8f4b0', 0, .142, 0, 1.57, 0, 0); a(new THREE.CylinderGeometry(.26, .26, .15, 24, 1, false, -Math.PI / 2, Math.PI), '#ff8a9a', 0, .144, 0, 1.57, 0, 0); for (const x of [-.12, 0, .12]) a(G3.ball(.022), '#1e1a24', x, x ? .06 : -.02, .075, 0, 0, 0); },
  drops: (a) => { a(G3.ball(.17), '#a06af0', -.12, .08, 0); a(G3.ball(.14), '#5ad0e8', .14, .05, .03); a(G3.ball(.16), '#ff7ab8', .02, -.15, .05); },
  mochi: (a) => { a(G3.ball(.18), '#f8d0e0', -.16, -.08, 0, 0, [1, .8, 1]); a(G3.ball(.18), '#cfe8c0', .16, -.08, 0, 0, [1, .8, 1]); a(G3.ball(.19), '#f4eeff', 0, .12, .02, 0, [1, .85, 1]); },
  cake: (a) => { a(G3.tube(.3, .3, .36, 28), '#fff4fa', 0, 0, 0); ['#6ab8ff', '#5ac86a', '#ffe14a', '#ffb04a', '#ff6a7a'].forEach((c, i) => a(G3.tube(.304, .304, .05, 28), c, 0, -.13 + i * .056, 0, 0, 0, 0)); a(G3.tube(.315, .315, .05, 28), '#ff9ad0', 0, .17, 0); for (let i = 0; i < 7; i++) a(G3.ball(.045), '#fff', Math.cos(i * .8976) * .22, .21, Math.sin(i * .8976) * .22, 0, 0, 0); a(G3.ball(.07), '#e8402a', 0, .25, 0); },
  berry: (a, c) => { a(G3.ball(.22), c, 0, -.03, 0); a(new THREE.ConeGeometry(.12, .08, 6), '#4aa84a', 0, .19, 0); a(G3.ball(.04), '#ffffff', -.08, .06, .18); },
  fish: (a, c) => { a(G3.ball(.22), c, .04, 0, 0, 0, [1.35, .8, .5]); a(new THREE.ConeGeometry(.16, .2, 4), c, -.32, 0, 0, -1.57, [1, 1, .4]); a(G3.ball(.035), '#1e1a24', .2, .05, .09); },
  tart: (a, c) => { a(G3.tube(.3, .22, .14), '#d8a05a', 0, -.05, 0); a(G3.tube(.25, .25, .06), c, 0, .03, 0); for (let i = 0; i < 5; i++) a(G3.ball(.055), '#fff4d8', Math.cos(i * 1.257) * .19, .07, Math.sin(i * 1.257) * .19); },
  cup: (a, c) => { a(G3.tube(.2, .15, .3), '#fff6ea', 0, 0, 0); a(G3.tube(.17, .17, .02), c, 0, .15, 0); a(new THREE.TorusGeometry(.09, .025, 8, 18), '#fff6ea', .2, 0, 0); },
};
export function foodModel(id) {
  const it = ITEMS[id], g = new THREE.Group(), name = D.foods[id]?.model || D.treats[id]?.model, c = it?.colour || '#ff8a5a';
  const a = (geo, colour, x = 0, y = 0, z = 0, rot = 0, s, ink) => { const m = piece(g, geo, colour, ink); m.position.set(x, y, z); if (geo.type === 'CylinderGeometry' && rot > 1) m.rotation.x = rot; else m.rotation.z = rot; if (s) m.scale.set(...s); };
  (SHAPES[name] || SHAPES.berry)(a, c); return g;
}
const FOOD = .82;
function feed(id) {
  if (!R || R.eat || R.game) return; const u = R.u; if (!X.left(u, 'feed')) { play(D.reactions.full); line(X.say('full', { u }), 3000, true); X.sfx('tap'); return; }
  const r = X.feed(u, id); if (!r) return; R.eats = D.treats[id]?.colour || ITEMS[id].colour || '#d89a4a'; R.eat = { t: 0, bite: 0, r, id }; R.moves = []; R.goal.set(0, 0, 0); X.sfx('whoosh');
  if (!R.flat) { const m = R.eat.m = foodModel(id); m.position.set(0, .2, -1.6); m.scale.setScalar(FOOD * .75); V.props.add(m); } redraw();
}
function stepEat(dt) {
  const f = R.eat, FLY = .55, BITE = .3, N = 3; f.t += dt; const m = f.m;
  if (f.t < FLY) { if (m) { const k = ease(f.t / FLY), to = mouth(); m.position.set(to.x * k, .2 + (to.y - .2) * k + Math.sin(Math.PI * k) * .5, -1.6 + (to.z + .12 + 1.6) * k); m.rotation.set(0, k * 5, Math.sin(k * 6) * .2); m.scale.setScalar(FOOD * (.75 + .25 * k)); R.look = m.position.clone(); } R.pose.hp = -.12; return; }
  const n = Math.floor((f.t - FLY) / BITE); const k = ((f.t - FLY) % BITE) / BITE; R.pose.hp = n < N ? .3 * Math.sin(Math.PI * k) : 0; R.pose.sq = n < N ? .05 * Math.sin(Math.PI * k) : 0; if (m) { const to = mouth(); m.position.set(to.x, to.y, to.z + .06); }
  if (n >= f.bite && f.bite < N) { f.bite++; X.sfx('munch'); bits('crumbs', 7, spotXY('mouth'), R.eats); if (m) { m.scale.setScalar(FOOD * (1 - f.bite / (N + .15))); m.rotation.y += .6; if (f.bite === N) { V.props.remove(m); disposeTree(m); f.m = null; } } }
  if (f.t > FLY + BITE * N + .1) { const { r } = f, u = R.u; R.eat = null; R.look = null; play(D.reactions[r.loved ? 'loved' : 'ate']); line(X.say(r.loved ? 'loved' : 'ate', { u }), 2600, true); after(r); }
}

/* =============================== tricks and games =============================== */
function played() { const u = R.u, r = X.care('play', u); if (r.over && !R.told2) { R.told2 = 1; line(X.say('playDone', { u }), 3000); } after(r); }
function trick(id) {
  const t = D.tricks.find((x) => x.id === id), u = R.u; if (!t || R.eat || R.game) return; if (t.level > X.level(u)) { line(`${t.name}: ${X.say('locked', { level: X.levelName(t.level).toLowerCase() })}`, 2600, true); play(D.reactions.full); X.sfx('tap'); return; }
  if (R.moves.some((m) => m.trick)) return; const me = R; play(t.moves.map((m) => ({ ...m, trick: 1 })), () => { if (R === me) played(); });
}
function startGame(id) {
  if (R.game || R.eat || R.flat) return; const G = D.games[id]; R.moves = []; R.yaw = 0; R.game = { id, n: 0, caught: 0, left: G.seconds || 0, next: .2, made: 0, bubbles: [], queue: [] }; if (R.parcel) R.parcel.visible = false; X.sfx('tap'); redraw(true); line(id === 'ball' ? D.words.ball[0] : D.words.bubbles[0], 2600, true); if (id === 'ball') newBall();
}
function endGame(quit) {
  const g = R.game, u = R.u; if (!g) return; for (const b of g.bubbles) { V.props.remove(b.o); b.o.material.dispose(); } if (g.ball) { V.props.remove(g.ball.o); disposeTree(g.ball.o); } R.game = null; R.goal.set(0, 0, 0); R.look = null; R.run = 0; playAnim(R.model, 'Idle'); if (R.parcel) R.parcel.visible = true;
  if (quit && !g.n) { q('.bdSay').innerHTML = ''; redraw(true); return; }
  if (g.id === 'ball') line(D.words.ball[3].replace('{n}', g.caught).replace('{of}', g.n), 3000, true); else line(D.words.bubbles[X.best('bubbles', g.n) ? 2 : 1].replace('{n}', g.n), 3000, true);
  redraw(true); play(D.reactions.won); played();
}
function stepGame(dt) { if (R.game.id === 'ball') stepBall(dt); else stepBubbles(dt); }
/* jump to a place (x to the side, y up to its middle), call hit() at the top */
function leap(x, y, s, hit) { R.moves = []; R.leap = { t: 0, s, x0: R.pos.x, x, y: clamp(y, .15, R.roof || 1), hit }; R.goal.set(x, 0, 0); }
/* how far to the side it can stand and still be seen */
const side = () => Math.max(.3, half(D.room.distance) * .94 - (R.wide || 2) * .44);
const half = (z) => Math.tan(V.cam.fov / 2 * Math.PI / 180) * V.cam.aspect * z;

/* ---- catch ---- */
const REST = [0, .36, -2.5];
function newBall() {
  const g = R.game; if (!g.ball) { const o = new THREE.Group(); const h = (c, r) => { piece(o, new THREE.SphereGeometry(.17, 22, 12, 0, TAU, 0, Math.PI / 2), c, 0).rotation.x = r; }; h('#ff5a6a', 0); h('#4ab8f0', Math.PI); piece(o, new THREE.TorusGeometry(.168, .024, 8, 30), '#fff6ea', 0).rotation.x = Math.PI / 2; const k = new THREE.Mesh(new THREE.SphereGeometry(.19, 18, 12), INK); o.add(k); V.props.add(o); g.ball = { o }; }
  g.ball.o.position.set(...REST); g.ball.state = 'rest'; R.look = null;
}
function dragBall(x, y) { const b = R.game?.ball; if (b?.state !== 'rest') return; aim(x, y); const p = ray.ray.at((-2.5 - ray.ray.origin.z) / Math.min(-.05, ray.ray.direction.z), v3()); b.o.position.set(clamp(p.x, -.9, .9), clamp(p.y, .2, 1.5), -2.5); R.look = b.o.position.clone(); }
function throwBall(p) {
  const b = R.game?.ball; if (b?.state !== 'rest') return; const now = performance.now(), T = p.trail.filter((x) => now - x[0] < 140), a = T[0] || p.trail[0], z = p.trail[p.trail.length - 1], ms = Math.max(16, z[0] - a[0]), vx = (z[1] - a[1]) / ms, vy = (z[2] - a[2]) / ms;
  if (vy > -.25) { b.o.position.set(...REST); return; } const power = clamp(-vy / 1.05, .55, 1.7), x = clamp(vx / -vy * 2.6, -half(5) * .85, half(5) * .85), nice = Math.abs(x) < side() + .45 && power < 1.45;
  Object.assign(b, { state: 'fly', t: 0, s: .8, from: b.o.position.clone(), x, power, nice, to: v3(x, nice ? Math.min(R.h * .95 + .15, (R.roof || 1) + mouth().y) : .17, nice ? mouth().z + .1 : -D.room.distance - .6 - (power - 1) * .8) }); X.sfx('whoosh');
}
function stepBall(dt) {
  const g = R.game, b = g.ball, o = b.o; b.t = (b.t || 0) + dt; if (b.state !== 'rest') R.look = o.position.clone();
  if (b.state === 'fly') {
    const k = Math.min(1, b.t / b.s); o.position.lerpVectors(b.from, b.to, k); o.position.y += Math.sin(Math.PI * k) * (.9 + b.power * .5); o.rotation.x -= dt * 9; if (!b.nice) R.goal.set(b.x * .4, 0, 0);
    if (b.nice && !b.up && b.t > b.s - .26) { b.up = 1; leap(clamp(b.x, -side(), side()), b.to.y - mouth().y, .52, () => { if (!R?.game) return; b.state = 'held'; b.t = 0; g.caught++; X.sfx('pop'); bits('stars', 8, toXY(o.position)); line(D.words.ball[1], 1500, true); play2('caught'); }); }
    if (!b.nice && k >= 1) { b.state = 'roll'; b.t = 0; b.hop = .5; b.from = o.position.clone(); X.sfx('bounce'); R.run = 3.4; R.goal.set(clamp(b.x, -side(), side()), 0, -.5); playAnim(R.model, 'Walk', { timeScale: 1.5 }); }
  } else if (b.state === 'roll') { const k = (b.t / b.hop) % 1; o.position.y = .17 + Math.sin(Math.PI * k) * .5 * Math.max(0, 1 - b.t); o.position.x = clamp(b.from.x + b.t * Math.sign(b.x || 1) * .15, -half(5.4) * .75, half(5.4) * .75); if (b.t > 1.1) { b.state = 'held'; b.t = 0; X.sfx('pop'); R.goal.set(0, 0, .5); line(D.words.ball[2].replace('{name}', X.nameOf(R.u)), 1600, true); } }
  else if (b.state === 'held') { const to = mouth(); to.z += .12; o.position.lerp(to, Math.min(1, dt * 16)); if (b.t > .55) R.goal.set(0, 0, .3); if (b.t > 1.05) { b.state = 'back'; b.t = 0; b.from = o.position.clone(); b.up = 0; playAnim(R.model, 'Idle'); R.run = 0; X.sfx('bounce'); } }
  else if (b.state === 'back') { const k = Math.min(1, b.t / .5); o.position.lerpVectors(b.from, v3(...REST), k); o.position.y += Math.sin(Math.PI * k) * .5; if (k >= 1) { g.n++; R.goal.set(0, 0, 0); if (g.n >= D.games.ball.throws) return endGame(); newBall(); redraw(); } }
}
/* a reaction that doesn't stop the jump it's in */
function play2(name) { for (const m of D.reactions[name] || []) { if (m.sound) (m.sound === 'cry' ? X.cry(R.u.sid) : X.sfx(m.sound)); if (m.hearts) bits('hearts', m.hearts); if (m.stars) bits('stars', m.stars); } }

/* ---- bubbles ---- */
let BUB = null;
function bubbleTex() { if (BUB) return BUB; const t = (gold) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 60); g.addColorStop(0, gold ? 'rgba(255,220,90,.35)' : 'rgba(255,255,255,.06)'); g.addColorStop(.75, gold ? 'rgba(255,205,60,.5)' : 'rgba(170,220,255,.3)'); g.addColorStop(.93, gold ? 'rgba(255,240,170,.98)' : 'rgba(255,190,240,.92)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(30,26,36,.55)'; x.stroke(); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(42, 38, 15, 9, -.7, 0, TAU); x.fill(); x.beginPath(); x.arc(88, 90, 5, 0, TAU); x.fill(); const r = new THREE.CanvasTexture(c); r.colorSpace = THREE.SRGBColorSpace; r.userData.keep = true; return r; }; BUB = [t(false), t(true)]; return BUB; }
function stepBubbles(dt) {
  const g = R.game, G = D.games.bubbles; g.left -= dt; g.next -= dt; const T = q('#bdT'), s = String(Math.max(0, Math.ceil(g.left))); if (T && T.textContent !== s) T.textContent = s;
  if (g.next <= 0 && g.left > 1.2) { g.next = G.every * rnd(.7, 1.3); const gold = ++g.made % G.goldEvery === 0, z = -D.room.distance + rnd(.2, .7), o = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex()[gold ? 1 : 0], transparent: true, depthWrite: false, depthTest: false })), r = rnd(.5, .72) * (gold ? .85 : 1); o.scale.set(r, r, 1); o.position.set(rnd(-1, 1) * half(-z) * .8, -.2, z); o.renderOrder = 8; V.props.add(o); g.bubbles.push({ o, gold, v: rnd(.55, .95) * (gold ? 1.35 : 1), x: o.position.x, a: rnd(0, 6), r }); }
  for (const b of g.bubbles.slice()) { if (!b.hit) { b.o.position.y += b.v * dt; b.o.position.x = b.x + Math.sin(R.t * 1.6 + b.a) * .12; const w = 1 + Math.sin(R.t * 5 + b.a) * .05; b.o.scale.set(b.r * w, b.r / w, 1); if (b.o.position.y > 4.4) drop(b); } }
  if (!R.leap && g.queue.length) { const b = g.queue.shift(); leap(clamp(b.o.position.x, -side(), side()), b.o.position.y - R.h * .7, .4, () => pop(b)); }
  if (g.left <= 0 && !g.queue.length && !R.leap) endGame();
}
function drop(b) { const g = R.game; V.props.remove(b.o); b.o.material.dispose(); if (g) g.bubbles = g.bubbles.filter((x) => x !== b); }
function pop(b) { const g = R?.game; if (!g || !g.bubbles.includes(b)) return; bits('stars', b.gold ? 12 : 6, toXY(b.o.position)); X.sfx(b.gold ? 'heart' : 'pop'); drop(b); g.n += b.gold ? D.games.bubbles.goldWorth : 1; const n = q('#bdN'); if (n) n.textContent = g.n; }
function tapBubble(x, y) { const g = R.game, h = q('#bdHost').getBoundingClientRect(); let best = null, bd = 1e9; for (const b of g.bubbles) { if (b.hit) continue; const p = toXY(b.o.position), e = toXY(b.o.position.clone().add(v3(b.r / 2, 0, 0))), d = Math.hypot(p.x + h.left - x, p.y + h.top - y); if (d < Math.max(34, e.x - p.x + 12) && d < bd) { bd = d; best = b; } } if (best) { best.hit = true; g.queue.push(best); if (g.queue.length > 2) pop(g.queue.shift()); } }

/* =============================== the gift and new levels =============================== */
function gift3d() {
  if (R.flat) return; const g = X.giftReady(); if (!g && R.parcel) { V.props.remove(R.parcel); disposeTree(R.parcel); R.parcel = null; } if (!g || R.parcel) return;
  const p = R.parcel = new THREE.Group(), add = (geo, c, y, ink = .035) => { const m = piece(p, geo, c, ink); m.position.y = y; return m; };
  add(new THREE.BoxGeometry(.5, .38, .5), '#ff7ab8', .19); add(new THREE.BoxGeometry(.57, .12, .57), '#ff9acb', .43); add(new THREE.BoxGeometry(.11, .39, .515), '#ffe14a', .19, 0); add(new THREE.BoxGeometry(.515, .39, .11), '#ffe14a', .19, 0); add(new THREE.BoxGeometry(.11, .13, .585), '#ffe14a', .43, 0); add(new THREE.BoxGeometry(.585, .13, .11), '#ffe14a', .43, 0);
  for (const s of [-1, 1]) { const t = add(new THREE.SphereGeometry(.12, 14, 10), '#ffe14a', .56); t.position.x = s * .12; t.scale.set(1.15, .75, .5); t.rotation.z = s * .55; } add(new THREE.SphereGeometry(.055, 10, 8), '#ffd02a', .54);
  const z = .9; p.position.set(-Math.min(half(D.room.distance - z) * .64, 1.15), 0, -D.room.distance + z); V.props.add(p);
}
function hitParcel(x, y) { if (!R.parcel) return false; const h = q('#bdHost').getBoundingClientRect(), p = toXY(R.parcel.position.clone().add(v3(0, .3, 0))); return Math.hypot(p.x + h.left - x, p.y + h.top - y) < 52; }
function openGift() { const g = X.giftReady(); if (!g || R.game || R.eat || R.opening) return; R.opening = 1; if (R.parcel) bits('stars', 14, toXY(R.parcel.position.clone().add(v3(0, .4, 0)))); X.sfx('pop'); play(D.reactions.opened); const me = R; setTimeout(() => { if (R === me) R.opening = 0; X.RW.claim([g.id]); redraw(); }, R.still ? 60 : 520); }
function levelCard() {
  const e = X.levelReady(); if (!e || !R || R.game) return; const l = +e.id.split('|')[2], u = X.byUid(e.id.split('|')[1]) || R.u, k = D.levels[l] || {}, p = D.perks[k.perk], t = D.tricks.filter((x) => x.level === l), c = q('.bdCard'); if (!c.classList.contains('hidden')) return; play(D.reactions.level); X.sfx('levelUp');
  c.innerHTML = `<div class="in" role="alertdialog" aria-label="${esc(e.title)}"><div class="big">${X.heart()}<b>${l}</b></div><h2>${esc(X.say('levelUp', { u, level: X.levelName(l).toLowerCase() }))}</h2>${p ? `<div class="pk"><span>${p.icon}</span><div><b>${esc(p.name)}</b><small>${esc(p.text)}</small></div></div>` : ''}${t.map((x) => `<div class="pk"><span>${x.icon || '✨'}</span><div><b>${esc(X.say('learned', { trick: x.name }))}</b></div></div>`).join('')}<div class="its">${Object.entries(e.items || {}).filter(([i]) => ITEMS[i]).map(([i, n]) => `<span>${ART.item(ITEMS[i], 34)}<b>× ${n}</b></span>`).join('')}</div><button type="button" class="btn gold bdWide" data-lvclaim="${esc(e.id)}">${esc(D.words.claim)}</button></div>`;
  c.classList.remove('hidden'); c.querySelector('.btn').focus?.({ preventScroll: true });
}
function claimLevel(id) { q('.bdCard').classList.add('hidden'); X.RW.claim([id]); redraw(); const me = R; if (X.levelReady()) setTimeout(() => R === me && levelCard(), 900); }

/* =============================== the Friendship page =============================== */
export function friendship() {
  if (!R || R.game) return; const u = R.u, W = D.words, l = X.level(u), p = X.progress(u), today = X.heartsToday(u), known = !!u.spot;
  const perks = D.levels.map((x, i) => { const k = D.perks[x.perk]; return k ? `<div class="bdPk${i > l ? ' off' : ''}"><span>${k.icon}</span><div><b>${esc(k.name)}</b><small>${esc(k.text)}</small></div><em>${i > l ? `${X.heart()} ${x.hearts}` : '✓'}</em></div>` : ''; }).join('');
  const day = Object.entries(D.care).map(([k, c]) => { const n = X.done(u, k); return `<div class="bdPk"><span>${c.icon}</span><div><b>${esc(c.name)}</b><small>${esc(c.tip.replace('{name}', X.nameOf(u)))}</small></div><em>${n} / ${c.times}</em></div>`; }).join('');
  X.openSheet(X.say('aboutTitle', { u }), `<div class="bdPage"><div class="bdBlock" style="display:flex">${X.heartRow(u)}<div><b>${esc(p.name)}</b> · ${esc(p.next ? X.say('toNext', { have: p.have, need: p.need }) : X.say('max', { have: p.have }))}</div></div>
    <p class="fx"><span>🍽️ ${esc(X.say('loves', { taste: D.tasteNames[X.tasteOf(u)] }))}</span><span>🖐️ ${esc(known ? X.say('spotKnown', { spot: D.spots[favourite(u)] }) : W.spotUnknown)}</span></p>
    <h3>${esc(W.perksTitle)}</h3>${perks}<h3>${esc(W.dayTitle)}: ${today}</h3>${day}<p class="note">${esc(X.say('keep', { u }))}</p><button type="button" class="btn bdWide" id="bdChange">${esc(W.change)}</button></div>`);
  const b = document.getElementById('bdChange'); if (b) b.onclick = () => X.pickBuddy(W.changeTitle, (n) => { if (n && n.uid !== u.uid) { X.setBuddy(n); if (R) { close(true); open(n); } } else X.closeSheet(); });
}
/* js/buddy.js Bag: feed this one straight away */
export function feedNow(id) { if (!R) return; R.tab = 'feed'; redraw(true); const me = R; setTimeout(() => R === me && feed(id), 1500); }
export const _test = { get R() { return R; }, get V() { return V; }, petted, feed, startGame, endGame, trick, levelCard, openGift, throwBall, down, move, up, SHAPES, measure, tapBubble };

/* =============================== styles =============================== */
function css() {
  if (document.getElementById('bdRoomCss')) return; const st = document.createElement('style'); st.id = 'bdRoomCss';
  st.textContent = `#buddy{position:fixed;inset:0;z-index:46;display:flex;flex-direction:column;background:var(--panel);color:var(--txt);--heart:#ff5a8a;animation:bdIn .28s ease-out;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}#buddy.hidden{display:none}@keyframes bdIn{from{opacity:0;transform:translateY(16px)}}
.bdStage{position:relative;flex:1 1 auto;min-height:0;background:var(--sky);overflow:hidden}#bdHost{position:absolute;inset:0;touch-action:none;outline-offset:-4px}#buddy.flat #bdHost{pointer-events:none}.bdFlat{position:absolute;left:50%;bottom:9%;width:min(62%,250px);max-height:72%;object-fit:contain;transform-origin:50% 90%;touch-action:none;-webkit-user-drag:none}
.bdTop{position:absolute;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 8px);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;pointer-events:none}.bdTop button{pointer-events:auto;color:var(--txt)}.bdRound{flex:none;width:46px;height:46px;border-radius:50%;border:2.5px solid var(--line);background:var(--panel);font-size:20px;font-weight:700;box-shadow:0 3px 0 var(--line);padding:0}
.bdName{--hs:19px;min-width:0;border:2.5px solid var(--line);border-radius:18px;background:var(--panel);box-shadow:0 3px 0 var(--line);padding:4px 14px 5px;display:flex;flex-direction:column;align-items:center;gap:1px;font:inherit;line-height:1.15}.bdName b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:17px}.bdName small{font-size:12.500px;font-weight:600;color:var(--mute);white-space:nowrap}
.bdFind button{position:absolute;right:12px;bottom:78px;width:64px;height:64px;border-radius:50%;border:2.5px solid var(--line);background:#ffd84a;color:#1e1a24;box-shadow:0 3px 0 var(--line);padding:0;font:inherit;line-height:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;animation:bdBob 1.3s ease-in-out infinite}.bdFind span{font-size:26px}.bdFind b{font-size:12px}
.bdSay{position:absolute;left:12px;right:12px;bottom:24px;display:flex;justify-content:center;pointer-events:none;min-height:36px;align-items:flex-end}.bdSay span{background:var(--panel);border:2.5px solid var(--line);border-radius:16px;padding:6px 14px;font-weight:600;font-size:15px;line-height:1.25;text-align:center;box-shadow:0 3px 0 var(--line);max-width:420px;animation:bdPop .22s ease-out;text-wrap:balance}@keyframes bdPop{from{transform:scale(.8);opacity:0}}
.bdFill{position:absolute;width:46px;height:42px;margin:-21px -23px;pointer-events:none;opacity:0;transform:scale(.5);transition:opacity .2s,transform .2s;--f:0%}.bdFill.on{opacity:1;transform:none}.bdFill svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:#fff;stroke:#1e1a24;stroke-width:2;stroke-linejoin:round}.bdFill svg+svg{fill:var(--heart);clip-path:inset(calc(100% - var(--f)) -10% -10% -10%)}.bdBits{position:absolute;inset:0;pointer-events:none;overflow:hidden}.bdBits i{position:absolute;font-style:normal;animation:bdFly 1.25s ease-out both}.bdBits .hearts{width:22px;height:20px;margin:-10px}.bdBits .hearts svg{width:100%;height:100%;fill:var(--heart);stroke:#1e1a24;stroke-width:1.800}.bdBits .stars{color:#ffe14a;font-size:22px;line-height:1;margin:-11px;-webkit-text-stroke:1px #1e1a24}.bdBits .crumbs{width:8px;height:7px;border-radius:2px;border:1px solid #1e1a24;animation-name:bdCrumb;animation-duration:.75s}
@keyframes bdFly{0%{transform:scale(0)}18%{transform:translate(calc(var(--x)*.25),calc(var(--y)*.25)) scale(var(--s)) rotate(var(--r))}100%{transform:translate(var(--x),var(--y)) scale(calc(var(--s)*.7)) rotate(calc(var(--r)*-1));opacity:0}}@keyframes bdCrumb{60%{opacity:1}100%{transform:translate(var(--x),calc(var(--y) + 90px)) rotate(200deg);opacity:0}}
.bdBits .plus{position:absolute;transform:translate(-50%,0);font-size:26px;color:#fff;-webkit-text-stroke:5px #1e1a24;paint-order:stroke fill;animation:bdPlus 1.8s ease-out both;white-space:nowrap}.bdBits .plus svg{width:26px;height:24px;vertical-align:-3px;fill:var(--heart);stroke:#1e1a24;stroke-width:2;-webkit-text-stroke:0}@keyframes bdPlus{0%{opacity:0;transform:translate(-50%,20px) scale(.5)}20%{opacity:1;transform:translate(-50%,-6px) scale(1.15)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-46px)}}
.bdPanel{position:relative;flex:none;height:clamp(214px,36%,262px);margin-top:-14px;border-top:3px solid var(--line);border-radius:22px 22px 0 0;background:var(--panel);display:flex;flex-direction:column;gap:7px;padding:9px 10px calc(env(safe-area-inset-bottom) + 9px)}
.bdChips{display:flex;gap:5px;max-width:520px;width:100%;margin:0 auto}.bdChips button{flex:1;min-width:0;border:0;border-radius:11px;background:var(--panel2);padding:4px 1px 5px;display:flex;flex-direction:column;align-items:center;gap:3px;min-height:44px;justify-content:center;color:var(--txt)}.bdChips span{font-size:17px;line-height:1}.bdChips i{display:flex;gap:2.500px}.bdChips u{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,var(--txt) 22%,transparent)}.bdChips u.on{background:var(--heart)}.bdChips .full{background:color-mix(in srgb,var(--heart) 24%,var(--panel2))}
.bdBody{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:6px;max-width:640px;width:100%;margin:0 auto}.bdWide{width:100%;flex:none}
.bdRow{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:3px 2px 5px;scroll-snap-type:x proximity;flex:1 1 auto;min-height:0;align-items:stretch}.bdRow::-webkit-scrollbar{display:none}.bdRow.dim .bdFood{opacity:.5}
.bdFood{position:relative;flex:0 0 84px;scroll-snap-align:start;border:2.5px solid color-mix(in srgb,var(--txt) 26%,transparent);border-radius:14px;background:var(--panel2);color:var(--txt);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:4px 3px;font:inherit;line-height:1.1;max-height:118px;margin:auto 0;min-height:68px;align-self:stretch}.bdFood:active{transform:scale(.95)}.bdFood svg,.bdFood img{flex:0 1 auto;min-height:0}.bdFood b{font-size:12.500px;max-width:100%;overflow-wrap:anywhere}.bdFood small{font-size:12px;font-weight:600;color:var(--mute);display:flex;gap:3px;align-items:center}.bdFood small .bdH{width:12px;height:11px;fill:var(--heart);stroke:none}.bdFood .n{position:absolute;right:4px;top:3px;font-size:12px;font-weight:700;background:var(--panel);border-radius:9px;padding:0 5px}.bdFood .lv{position:absolute;left:4px;top:4px;line-height:0}.bdFood .lv .bdH{width:17px;height:16px;fill:var(--heart);stroke:#1e1a24;stroke-width:2}.bdFood em{font-style:normal;font-size:30px;line-height:1.1}.bdFood.game{background:color-mix(in srgb,#ffd84a 32%,var(--panel2))}.bdFood[aria-disabled=true]{opacity:.55}
.bdNone{margin:0;text-align:center;font-weight:600;padding:0 10px}.bdTabs{display:flex;gap:6px;max-width:520px;width:100%;margin:0 auto}.bdTabs:empty{display:none}.bdTabs button{flex:1 1 auto;min-height:44px;border-radius:13px;border:2.5px solid transparent;background:var(--panel2);color:var(--txt);font:inherit;font-weight:700;font-size:15px;padding:2px 6px;white-space:nowrap}.bdTabs [aria-selected=true]{border-color:var(--line);background:#ffd84a;color:#1e1a24}
.bdGame{display:flex;align-items:center;gap:10px;padding:4px 6px}.bdGame div{flex:1;min-width:0}.bdGame small{display:block;font-size:13px;line-height:1.25;color:var(--mute)}.bdGame strong{font-size:19px;white-space:nowrap}
.bdCard{position:absolute;inset:0;display:grid;place-items:center;padding:16px;background:rgba(10,6,18,.5);animation:bdFade .2s;overflow:auto}.bdCard.hidden{display:none}@keyframes bdFade{from{opacity:0}}.bdCard .in{width:100%;max-width:350px;background:var(--panel);border:3px solid var(--line);border-radius:22px;box-shadow:0 6px 0 var(--line);padding:14px 16px 16px;text-align:center;animation:bdPop .25s}.bdCard h2{margin:4px 0 10px;font-size:21px;line-height:1.2;text-wrap:balance}.bdCard .big{position:relative;width:86px;height:79px;margin:-46px auto 0;animation:bdBeat 1s ease-in-out infinite}.bdCard .big svg{width:100%;height:100%;fill:var(--heart);stroke:#1e1a24;stroke-width:1.500}.bdCard .big b{position:absolute;inset:0 0 8px;display:grid;place-items:center;font-size:32px;color:#1e1a24}@keyframes bdBeat{15%{transform:scale(1.12)}30%{transform:scale(1)}}
.bdCard .pk,.bdPk{display:flex;align-items:center;gap:10px;text-align:left;background:var(--panel2);border-radius:13px;padding:7px 11px;margin-bottom:7px}.bdCard .pk span,.bdPk span{font-size:23px;line-height:1;flex:none;width:28px;text-align:center}.bdCard .pk div,.bdPk div{flex:1;min-width:0;line-height:1.25}.bdCard small,.bdPk small{display:block;color:var(--mute);font-size:13px}.bdPk em{font-style:normal;font-weight:700;white-space:nowrap;font-size:14px}.bdPk em .bdH{width:15px;height:14px;fill:#ff5a8a;vertical-align:-2px}.bdPk.off span{filter:grayscale(1);opacity:.6}.bdCard .its{display:flex;justify-content:center;flex-wrap:wrap;gap:4px 14px;margin:6px 0 12px}.bdCard .its span{display:flex;align-items:center;gap:4px}
.bdPage h3{margin:14px 0 7px}.bdPage .fx{display:flex;flex-wrap:wrap;gap:4px 16px;font-weight:600;margin:8px 2px}.bdPage .bdBlock{margin:0;width:100%;box-sizing:border-box}
@media (max-height:600px){.bdPanel{height:206px;gap:5px;padding-top:7px}.bdFood em{font-size:24px}.bdTabs button{min-height:42px}.bdFood>svg{width:32px;height:32px}}
@media (orientation:landscape) and (max-height:560px){#buddy{flex-direction:row}.bdPanel{width:46%;max-width:430px;height:auto;margin:0 0 0 -14px;border-top:0;border-left:3px solid var(--line);border-radius:22px 0 0 22px;padding:10px calc(env(safe-area-inset-right) + 10px) 10px 12px}.bdBody{max-width:100%}.bdRow{flex-wrap:wrap;overflow:hidden auto;align-content:center;justify-content:center;flex:0 1 auto}.bdFood{flex-basis:76px;margin:0}.bdTop{right:26px}.bdFind button{right:28px}}
@media (prefers-reduced-motion:reduce){#buddy,.bdCard .big,.bdCard .in,.bdFind button{animation:none}}`; document.head.append(st);
}
