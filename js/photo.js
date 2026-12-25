/* AR photo mode: stand your Unis (and your explorer) in the camera view, move, turn, resize and pose them,
   then take a picture to save or share. Works with the phone's normal camera, and without a camera
   (a land backdrop instead). Settings: PHOTO in js/data.js. Guide: docs/AR-PHOTO.md.

   Touch: tap a Uni to pick it, drag to move it on the floor, pinch to resize, twist two fingers to turn.
   The buttons do the same for one finger: Turn, Bigger, Smaller, Pose, Remove. */
import * as THREE from 'three';
import { Gfx } from './scenes.js?v=20261225.0026';
import { uniModel, playerModel, playAnim, blobShadow } from './models.js?v=20261225.0026';
import { sizeOf } from './mythic.js?v=20261225.0026';

let X = null;   // { S(), species, party(), toast(), show(view), colour(), land(), lands, sfx(), nameOf(u), stat(name) }
const P = () => (typeof PHOTO !== 'undefined' ? PHOTO : {});
const st = { built: false, scene: null, cam: null, items: [], sel: null, stream: null, facing: 'environment', ptrs: new Map(), gesture: null, ring: null, bg: '' };
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
const $p = (s) => document.querySelector('#photo ' + s);
const POSES = ['Idle', 'Walk', 'Attack', 'Hit'];

export function init(ctx) { X = ctx; }
export const isOpen = () => !!document.querySelector('#photo:not(.hidden)');

function build() {
  if (st.built) return; st.built = true;
  const el = document.createElement('div'); el.id = 'photo'; el.className = 'hidden';
  el.innerHTML = `<video id="phVid" playsinline muted></video><div id="phHost"></div><div id="phFlash"></div>
    <div class="phTop"><button class="btn" id="phClose">✕</button><div id="phHint">Tap a Uni to pick it. Drag to move, pinch to resize, twist to turn.</div><button class="btn" id="phFlip" title="Switch camera">⟲</button></div>
    <div class="phSide"><button class="btn" data-act="turn">↻ Turn</button><button class="btn" data-act="big">＋ Bigger</button><button class="btn" data-act="small">－ Smaller</button><button class="btn" data-act="pose">Pose</button><button class="btn" data-act="remove">Remove</button></div>
    <div class="phBottom"><button id="phShot" aria-label="Take the photo"></button><div id="phChips"></div></div>
    <div id="phResult" class="hidden"><img id="phImg" alt="Your photo"><div class="btns"><button class="btn primary" id="phShare">Share</button><button class="btn" id="phSave">Save to phone</button><button class="btn" id="phBack">Back</button></div></div>`;
  document.body.appendChild(el);
  st.scene = new THREE.Scene();
  st.cam = new THREE.PerspectiveCamera(P().fov || 60, 1, .05, 100); st.cam.position.set(0, P().cameraHeight ?? 1.4, 0); st.cam.lookAt(0, .5, -4);
  st.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa8, 1.9)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(2, 5, 2); st.scene.add(d);
  st.ring = new THREE.Mesh(new THREE.RingGeometry(.55, .65, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: .85, depthWrite: false }));
  st.ring.visible = false; st.scene.add(st.ring);
  $p('#phClose').onclick = close; $p('#phShot').onclick = shoot; $p('#phFlip').onclick = flip; $p('#phBack').onclick = () => $p('#phResult').classList.add('hidden');
  el.querySelectorAll('.phSide [data-act]').forEach((b) => b.onclick = () => act(b.dataset.act));
  const host = $p('#phHost');
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(ev, up);
}

/* ---------- open and close ---------- */
export async function open(first) {
  if (P().on === false) return;
  build();
  document.querySelector('#photo').classList.remove('hidden'); $p('#phResult').classList.add('hidden');
  const L = X.lands[X.land()] || Object.values(X.lands)[0];
  st.bg = `linear-gradient(${L.battleBg?.[0] || '#7ab8e8'}, ${L.battleBg?.[1] || '#d8eef8'})`;
  document.querySelector('#photo').style.background = st.bg;
  if (!st.items.length) { const u = first || X.party()[0]; if (u) add(u); }
  else if (first && !st.items.some((i) => i.u === first)) add(first);
  chips();
  X.show('photo');
  await camera();
}
export function close() {
  stopCam(); document.querySelector('#photo')?.classList.add('hidden');
  X.show('map');
}
export function attach() { Gfx.attach($p('#phHost'), st.scene, st.cam); }

async function camera() {
  stopCam();
  const v = $p('#phVid');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera here');
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: st.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    if (!isOpen()) { s.getTracks().forEach((t) => t.stop()); return; }
    st.stream = s; v.srcObject = s; v.muted = true; v.setAttribute('playsinline', ''); v.classList.remove('hidden');
    v.style.transform = st.facing === 'user' ? 'scaleX(-1)' : '';
    try { await v.play(); } catch (e) { /* plays on the next tap */ }
    document.querySelector('#photo').style.background = '#000';
  } catch (e) {
    v.classList.add('hidden'); document.querySelector('#photo').style.background = st.bg;
    note("The camera didn't open, so your Unis pose in front of a backdrop. Allow the camera for this site to use it.", 3600);
  }
}
function stopCam() { if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; } const v = $p('#phVid'); if (v) v.srcObject = null; }
function flip() { st.facing = st.facing === 'user' ? 'environment' : 'user'; camera(); }

/* ---------- who's in the picture ---------- */
function chips() {
  const max = P().maxInShot || 4, inShot = (u) => st.items.some((i) => i.u === u);
  const list = X.party().map((u, i) => `<button class="phChip ${inShot(u) ? 'on' : ''}" data-i="${i}">${esc(X.nameOf(u))}</button>`).join('')
    + (P().explorer !== false ? `<button class="phChip ${st.items.some((i) => i.me) ? 'on' : ''}" data-me="1">Me</button>` : '');
  $p('#phChips').innerHTML = list;
  $p('#phChips').querySelectorAll('.phChip').forEach((b) => b.onclick = () => {
    const item = b.dataset.me ? st.items.find((i) => i.me) : st.items.find((i) => i.u === X.party()[+b.dataset.i]);
    if (item) remove(item);
    else if (st.items.length >= max) note(`Up to ${max} in one photo.`, 1600);
    else if (b.dataset.me) addMe(); else add(X.party()[+b.dataset.i]);
    chips();
  });
}
const SPOTS = [[0, 0], [-.8, .35], [.8, .35], [-.45, -1], [.45, -1]];   // x, and nearer (+) or farther (-), for each new one
function spot() { const [x, z] = SPOTS[st.items.length % SPOTS.length]; return new THREE.Vector3(x, 0, -(P().distance ?? 3.6) + z); }
function place(root, size, extra) {
  const item = { root, base: size, scale: 1, yaw: 0, pose: 0, ...extra };
  root.position.copy(spot()); root.scale.setScalar(size); st.scene.add(root); st.items.push(item); select(item); return item;
}
function add(u) {
  const sp = X.species[u.sid]; if (!sp) return;
  const root = new THREE.Group(), model = uniModel(sp, { shiny: u.shiny }); model.scale.setScalar(1.2); root.add(model, blobShadow(1.2));
  const it = place(root, sizeOf(sp, 'catch') * (P().uniScale ?? .55), { u, model });
  playAnim(model, 'Idle'); X.sfx?.('tap'); return it;
}
function addMe() {
  const root = new THREE.Group(), model = playerModel(X.colour()); root.add(model, blobShadow(.8));
  return place(root, P().explorerScale ?? .9, { me: true, model });
}
function remove(item) {
  st.scene.remove(item.root); st.items = st.items.filter((i) => i !== item);
  if (st.sel === item) select(st.items[st.items.length - 1] || null);
}
function select(item) { st.sel = item; st.ring.visible = !!item; }

/* ---------- moving them ---------- */
function act(a) {
  const it = st.sel; if (!it) return note('Tap a Uni first.', 1400);
  if (a === 'turn') it.yaw += Math.PI / 4;
  if (a === 'big') it.scale = Math.min(P().maxScale ?? 3, it.scale * 1.2);
  if (a === 'small') it.scale = Math.max(P().minScale ?? .35, it.scale / 1.2);
  if (a === 'pose') { it.pose = (it.pose + 1) % POSES.length; if (!playAnim(it.model, POSES[it.pose])) note('This one only has its standing pose.', 1400); }
  if (a === 'remove') { remove(it); chips(); }
}
function floorAt(cx, cy) {
  const r = $p('#phHost').getBoundingClientRect();
  v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, st.cam);
  return ray.ray.intersectPlane(floor, v3) ? v3.clone() : null;
}
function pick(cx, cy) {
  const r = $p('#phHost').getBoundingClientRect(); v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, st.cam);
  let best = null, bd = Infinity;
  for (const it of st.items) { const hit = ray.intersectObject(it.root, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = it; } }
  if (best) return best;
  // forgiving: the nearest one on the floor within about a body length
  const f = floorAt(cx, cy); if (!f) return null;
  for (const it of st.items) { const d = it.root.position.distanceTo(f); if (d < 1.2 * it.base * it.scale + .6 && d < bd) { bd = d; best = it; } }
  return best;
}
function down(e) {
  e.preventDefault(); $p('#phHost').setPointerCapture?.(e.pointerId);
  st.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (st.ptrs.size === 1) { const it = pick(e.clientX, e.clientY); if (it) select(it); const f = floorAt(e.clientX, e.clientY); st.gesture = st.sel && f ? { kind: 'drag', off: st.sel.root.position.clone().sub(f) } : null; }
  else if (st.ptrs.size === 2 && st.sel) { const [a, b] = [...st.ptrs.values()]; st.gesture = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), a0: Math.atan2(b.y - a.y, b.x - a.x), s0: st.sel.scale, y0: st.sel.yaw }; }
}
function move(e) {
  if (!st.ptrs.has(e.pointerId)) return; st.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const g = st.gesture, it = st.sel; if (!g || !it) return;
  if (g.kind === 'drag' && st.ptrs.size === 1) {
    const f = floorAt(e.clientX, e.clientY); if (!f) return; f.add(g.off);
    const far = P().farthest ?? 9; f.z = Math.max(-far, Math.min(-.8, f.z)); f.x = Math.max(-far * .8, Math.min(far * .8, f.x)); it.root.position.copy(f);
  } else if (g.kind === 'pinch' && st.ptrs.size >= 2) {
    const [a, b] = [...st.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    it.scale = Math.max(P().minScale ?? .35, Math.min(P().maxScale ?? 3, g.s0 * d / Math.max(20, g.d0))); it.yaw = g.y0 - (ang - g.a0);
  }
}
function up(e) { st.ptrs.delete(e.pointerId); if (st.ptrs.size === 0) st.gesture = null; else if (st.ptrs.size === 1 && st.sel) { const [p] = [...st.ptrs.values()]; const f = floorAt(p.x, p.y); st.gesture = f ? { kind: 'drag', off: st.sel.root.position.clone().sub(f) } : null; } }

/* every frame while the photo view is open */
export function frame(dt) {
  for (const it of st.items) {
    it.root.scale.setScalar(it.base * it.scale);
    // face the camera, plus the player's turn
    it.root.rotation.y = Math.atan2(st.cam.position.x - it.root.position.x, st.cam.position.z - it.root.position.z) + it.yaw;
  }
  if (st.sel) { st.ring.position.set(st.sel.root.position.x, .01, st.sel.root.position.z); st.ring.scale.setScalar(st.sel.base * st.sel.scale * 1.1); st.ring.material.opacity = .55 + .3 * Math.sin(performance.now() / 250); }
}

/* ---------- the picture ---------- */
async function shoot() {
  const c = Gfx.canvas, w = c.width, h = c.height; if (!w || !h) return;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d');
  const v = $p('#phVid');
  if (st.stream && v.videoWidth) {
    const vr = v.videoWidth / v.videoHeight, cr = w / h; let sw, sh, sx, sy;
    if (vr > cr) { sh = v.videoHeight; sw = sh * cr; sx = (v.videoWidth - sw) / 2; sy = 0; } else { sw = v.videoWidth; sh = sw / cr; sx = 0; sy = (v.videoHeight - sh) / 2; }
    g.save(); if (st.facing === 'user') { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(v, sx, sy, sw, sh, 0, 0, w, h); g.restore();
  } else {
    const L = X.lands[X.land()] || Object.values(X.lands)[0], gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, L.battleBg?.[0] || '#7ab8e8'); gr.addColorStop(1, L.battleBg?.[1] || '#d8eef8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const ringWas = st.ring.visible; st.ring.visible = false; frame(0); Gfx.draw(); g.drawImage(c, 0, 0, w, h); st.ring.visible = ringWas;
  if (P().watermark !== false) {
    const names = st.items.filter((i) => i.u).map((i) => X.nameOf(i.u)), fs = Math.round(w * .032);
    g.font = `800 ${fs}px system-ui, sans-serif`; g.textBaseline = 'bottom'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = fs * .3; g.fillStyle = '#fff';
    g.fillText(`${P().watermarkText || 'EPIC'}${names.length ? ' · ' + names.join(', ') : ''}`, fs * .8, h - fs * .7);
  }
  const fl = $p('#phFlash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); X.sfx?.('shutter');
  const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', P().quality ?? .92));
  if (!blob) return note("The photo couldn't be made on this phone.", 2400);
  const S = X.S(); S.stats.photos = (S.stats.photos || 0) + 1; X.save?.();
  st.blob = blob; if (st.url) URL.revokeObjectURL(st.url); st.url = URL.createObjectURL(blob);
  $p('#phImg').src = st.url; $p('#phResult').classList.remove('hidden');
  const file = new File([blob], fileName(), { type: 'image/jpeg' });
  $p('#phShare').classList.toggle('hidden', !(navigator.canShare && navigator.canShare({ files: [file] })));
  $p('#phShare').onclick = async () => { try { await navigator.share({ files: [file], title: 'EPIC', text: P().shareText || '' }); } catch (e) { /* closed the share sheet */ } };
  $p('#phSave').onclick = () => { const a = document.createElement('a'); a.href = st.url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove(); note('Saved to your downloads.', 1800); };
}
const fileName = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `EPIC-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`; };
/* messages show in the photo view's own top line (the game's messages sit under this full-screen view) */
let noteTimer = 0;
function note(msg, ms = 2400) {
  const h = $p('#phHint'); if (!h) return X.toast(msg, ms);
  h.textContent = msg; clearTimeout(noteTimer); noteTimer = setTimeout(() => { h.textContent = 'Tap a Uni to pick it. Drag to move, pinch to resize, twist to turn.'; }, ms + 1200);
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
