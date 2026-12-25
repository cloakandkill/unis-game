/* AR photo mode: stand your Unis (and your explorer) on the real floor in the camera view, move, turn,
   resize and pose them, then take a picture to save or share. Settings: PHOTO in js/data.js.
   Guide: docs/AR-PHOTO.md.

   Three ways the floor is found, best first (st.mode):
     'xr'    AR+ (WebXR, Chrome on Android with ARCore): the phone finds the real floor, the Unis stand on it
             at real size and stay put as you walk around them. The saved picture uses the AR camera image
             where the phone shares it (camera-access); otherwise the photo is taken with the normal camera
             a moment after you press the button, with the Unis where you left them (hold still).
     'tilt'  normal camera + tilt sensors (iPhone, phones without AR+): the floor stays level as you tilt and
             turn the phone. It can't see the real floor, so the Floor slider sets how far below the phone it is.
     'flat'  front camera, no sensors, or no camera: a fixed camera on an invisible floor, as before.

   Touch: tap a Uni to pick it, drag to move it on the floor, pinch to resize, twist two fingers to turn.
   The buttons do the same for one finger: Turn, Bigger, Smaller, Pose, Remove. */
import * as THREE from 'three';
import { Gfx } from './scenes.js?v=20261225.0702';
import { uniModel, playerModel, playAnim, blobShadow } from './models.js?v=20261225.0702';
import { sizeOf } from './mythic.js?v=20261225.0702';
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js

let X = null;   // { S(), species, party(), toast(), show(view), colour(), land(), lands, sfx(), nameOf(u), stat(name) }
const P = () => (typeof PHOTO !== 'undefined' ? PHOTO : {});
const PA = () => P().ar || {}, PT = () => P().tilt || {};
const st = { built: false, scene: null, cam: null, items: [], sel: null, stream: null, facing: 'environment', ptrs: new Map(), gesture: null, ring: null, bg: '',
  mode: 'flat', xrOK: false, xr: null, floorY: 0, height: 1.4, tilt: { q: null, yaw0: null, at: 0, listen: null } };
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
const $p = (s) => document.querySelector('#photo ' + s);
const POSES = ['Idle', 'Walk', 'Attack', 'Hit'];
const HINT = 'Tap a Uni to pick it. Drag to move, pinch to resize, twist to turn.';

export function init(ctx) {
  X = ctx; st.height = P().cameraHeight ?? 1.4; checkAR();
}
/* AR+ needs a phone that can do it; asked once at start so the photo button can start it straight from the tap */
export function checkAR() { try { return navigator.xr?.isSessionSupported('immersive-ar').then((ok) => { st.xrOK = !!ok; }).catch(() => {}); } catch (e) { } }
export const isOpen = () => !!document.querySelector('#photo:not(.hidden)');
export const mode = () => st.mode;   // for tests and the dev tools

function build() {
  if (st.built) return; st.built = true;
  const el = document.createElement('div'); el.id = 'photo'; el.className = 'hidden';
  el.innerHTML = `<video id="phVid" playsinline muted></video><div id="phHost"></div><div id="phFlash"></div>
    <div class="phTop"><button class="btn" id="phClose">✕</button><div id="phHint">${HINT}</div><button class="btn hidden" id="phAR" title="AR+: stand them on the real floor">AR+</button><button class="btn" id="phFlip" title="Switch camera">⟲</button></div>
    <div class="phSide"><button class="btn" data-act="turn">↻ Turn</button><button class="btn" data-act="big">＋ Bigger</button><button class="btn" data-act="small">－ Smaller</button><button class="btn hidden" data-act="pet">♥ Pet</button><button class="btn" data-act="pose">Pose</button><button class="btn" data-act="remove">Remove</button>
      <button class="btn hidden" id="phFind">⌖ Find floor</button>
      <label class="phFloor hidden" id="phFloor"><span>Floor</span><input type="range" id="phFloorIn" min="0" max="100" aria-label="How far below the phone the floor is"></label></div>
    <div class="phBottom"><button id="phShot" aria-label="Take the photo"></button><div id="phChips"></div></div>
    <div id="phResult" class="hidden"><img id="phImg" alt="Your photo"><div class="btns"><button class="btn primary" id="phShare">Share</button><button class="btn" id="phSave">Save to phone</button><button class="btn" id="phBack">Back</button></div></div>`;
  document.body.appendChild(el);
  st.scene = new THREE.Scene();
  st.cam = new THREE.PerspectiveCamera(P().fov || 60, 1, .05, 100); flatCam();
  st.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa8, 1.9)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(2, 5, 2); st.scene.add(d);
  st.ring = new THREE.Mesh(new THREE.RingGeometry(.55, .65, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: .85, depthWrite: false }));
  st.ring.visible = false; st.scene.add(st.ring);
  // AR+ floor finder: a soft ring on the real floor while it looks
  st.reticle = new THREE.Mesh(new THREE.RingGeometry(.12, .16, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthWrite: false }));
  st.reticle.visible = false; st.scene.add(st.reticle);
  $p('#phClose').onclick = close; $p('#phShot').onclick = shoot; $p('#phFlip').onclick = flip; $p('#phBack').onclick = () => $p('#phResult').classList.add('hidden');
  $p('#phAR').onclick = () => { if (st.mode === 'xr') endXR(); else startXR(); };
  $p('#phFind').onclick = findAgain;
  const fi = $p('#phFloorIn'); fi.oninput = () => { const lo = PT().minHeight ?? .3, hi = PT().maxHeight ?? 2.2; st.height = lo + (hi - lo) * (100 - fi.value) / 100; };
  el.querySelectorAll('.phSide [data-act]').forEach((b) => b.onclick = () => act(b.dataset.act));
  const host = $p('#phHost');
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(ev, up);
}

/* ---------- open and close ---------- */
/* called straight from a tap: AR+ is asked for first, while the tap still counts (phones need one) */
export async function open(first) {
  if (P().on === false) return;
  build();
  const wantXR = st.xrOK && PA().on !== false && PA().autoStart !== false && st.facing === 'environment';
  const xrStart = wantXR ? startXR(true) : null;   // requestSession runs first, inside the tap
  if (!st.xr) st.mode = st.mode === 'xr' ? 'flat' : st.mode;
  if (!wantXR) askTilt();                          // iPhone asks for the tilt sensors from a tap too
  document.querySelector('#photo').classList.remove('hidden'); $p('#phResult').classList.add('hidden');
  const L = X.lands[X.land()] || Object.values(X.lands)[0];
  st.bg = `linear-gradient(${L.battleBg?.[0] || '#7ab8e8'}, ${L.battleBg?.[1] || '#d8eef8'})`;
  document.querySelector('#photo').style.background = st.bg;
  if (!st.items.length) { const u = first || X.party()[0]; if (u) add(u); }
  else if (first && !st.items.some((i) => i.u === first)) add(first);
  chips(); X.show('photo'); showControls();
  if (xrStart && await xrStart) return;   // AR+ is running
  await camera();
}
export function close() {
  const fin = () => { stopCam(); stopTilt(); document.querySelector('#photo')?.classList.add('hidden'); X.show('map'); };
  if (st.xr) { st.closing = true; endXR().then(fin); } else fin();
}
export function attach() { Gfx.attach($p('#phHost'), st.scene, st.cam); }

async function camera() {
  stopCam();
  const v = $p('#phVid');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera here');
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: st.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    if (!isOpen() || st.mode === 'xr') { s.getTracks().forEach((t) => t.stop()); return; }
    st.stream = s; v.srcObject = s; v.muted = true; v.setAttribute('playsinline', ''); v.classList.remove('hidden');
    v.style.transform = st.facing === 'user' ? 'scaleX(-1)' : '';
    try { await v.play(); } catch (e) { /* plays on the next tap */ }
    document.querySelector('#photo').style.background = '#000';
  } catch (e) {
    v.classList.add('hidden'); document.querySelector('#photo').style.background = st.bg;
    note("The camera didn't open, so your Unis pose in front of a backdrop. Allow the camera for this site to use it.", 3600);
  }
  setMode(st.facing === 'environment' && tiltLive() ? 'tilt' : 'flat');
}
function stopCam() { if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; } const v = $p('#phVid'); if (v) v.srcObject = null; }
function flip() {
  if (st.mode === 'xr') { note('Switch AR+ off first (the AR+ button).', 1800); return; }
  st.facing = st.facing === 'user' ? 'environment' : 'user'; if (st.facing === 'environment') askTilt(); camera();
}

/* which controls show for the way the floor is found */
function setMode(m) {
  const was = st.mode; st.mode = m;
  if (m !== 'xr') { st.floorY = 0; if (m === 'flat') flatCam(); }
  if (was !== m && m !== 'xr') relay();   // a new camera: lay the Unis out in front of it again
  showControls();
}
function showControls() {
  if (!st.built) return;
  $p('#phAR').classList.toggle('hidden', !(st.xrOK && PA().on !== false));
  $p('#phAR').classList.toggle('on', st.mode === 'xr');
  $p('#phFind').classList.toggle('hidden', st.mode !== 'xr');
  $p('#phFloor').classList.toggle('hidden', st.mode === 'xr' || st.facing === 'user' || PT().slider === false);
  const lo = PT().minHeight ?? .3, hi = PT().maxHeight ?? 2.2; $p('#phFloorIn').value = Math.round(100 - (st.height - lo) / (hi - lo) * 100);
  document.querySelector('#photo')?.classList.toggle('xr', st.mode === 'xr');
}
function flatCam() { st.cam.fov = P().fov || 60; st.cam.position.set(0, st.height, 0); st.cam.quaternion.identity(); st.cam.lookAt(0, .5, -4); st.cam.updateProjectionMatrix(); }

/* ---------- AR+ (WebXR): the real floor ---------- */
async function startXR(fromOpen) {
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay', ...(PA().cameraAccess !== false ? ['camera-access'] : [])],
      domOverlay: { root: document.querySelector('#photo') },
    });
  } catch (e) { if (!fromOpen) note("AR+ didn't start on this phone, so the normal camera is used.", 2600); return false; }
  stopCam(); stopTilt();
  const x = { session, hitSource: null, found: false, steady: 0, since: 0, ended: false, cam: (session.enabledFeatures || []).includes('camera-access'), want: null };
  st.xr = x;
  try { await Gfx.r.xr.setSession(session); }
  catch (e) { st.xr = null; session.end().catch(() => {}); return false; }
  session.addEventListener('end', () => {
    x.ended = true; if (st.xr === x) st.xr = null; st.reticle.visible = false; try { x.hitSource?.cancel?.(); } catch (e) { }
    if (!(Gfx.r.getPixelRatio() > 0)) Gfx.r.setPixelRatio(Gfx.pr); Gfx.fit();
    if (x.onEnd) { const f = x.onEnd; x.onEnd = null; f(); return; }
    if (st.closing) { st.closing = false; st.mode = 'flat'; st.floorY = 0; document.querySelector('#photo')?.classList.remove('xr'); return; }
    if (isOpen()) { setMode('flat'); askTilt(); camera(); }   // the player left AR+ (or the phone ended it): back to the normal camera
  });
  try { const viewer = await session.requestReferenceSpace('viewer'); const hs = await session.requestHitTestSource({ space: viewer }); if (x.ended) hs.cancel?.(); else x.hitSource = hs; } catch (e) { /* no floor finding: placed ahead of you after a few seconds */ }
  st.mode = 'xr'; showControls();
  for (const it of st.items) it.root.visible = false;   // they appear on the floor once it's found
  note('Point your phone at the floor and move it slowly.', 60000);
  return true;
}
function endXR() {
  const x = st.xr; if (!x) return Promise.resolve();
  return new Promise((res) => {
    if (x.ended) return res();
    const t = setTimeout(res, 1500); x.session.addEventListener('end', () => { clearTimeout(t); setTimeout(res, 0); }, { once: true });
    x.session.end().catch(() => { clearTimeout(t); res(); });
  });
}
function findAgain() { const x = st.xr; if (!x) return; x.found = false; x.steady = 0; x.since = 0; x.again = true; note('Point your phone at the floor and move it slowly.', 60000); }
/* the camera that is really drawing: the phone's AR camera, or ours */
function liveCam() { if (Gfx.xrOn && st.mode === 'xr') { const c = Gfx.r.xr.getCamera(); return c.cameras?.[0] || c; } return st.cam; }
function camPos() { return new THREE.Vector3().setFromMatrixPosition(liveCam().matrixWorld); }
function camFwd() { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(liveCam().matrixWorld)); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); return f.normalize(); }
function xrFrame(dt) {
  const x = st.xr; if (!x || x.ended) return;
  const fr = Gfx.r.xr.getFrame(), ref = Gfx.r.xr.getReferenceSpace();
  if (x.want && fr) { const w = x.want; x.want = null; xrCapture(fr, ref).then(w.res, w.rej); }
  if (x.found) return;
  x.since += dt;
  const hits = fr && x.hitSource ? fr.getHitTestResults(x.hitSource) : [];
  const pose = hits.length ? hits[0].getPose(ref) : null;
  if (pose) {
    const p = pose.transform.position; st.reticle.visible = true; st.reticle.position.set(p.x, p.y + .005, p.z); x.steady += dt;
    if (x.steady > (PA().settleTime ?? .6)) floorFound(new THREE.Vector3(p.x, p.y, p.z), true);
  } else {
    st.reticle.visible = false; x.steady = 0;
    if (x.since > (PA().giveUpAfter ?? 8)) { const c = camPos(); floorFound(c.clone().add(camFwd().multiplyScalar(PA().distance ?? 1.6)).setY(c.y - (PA().guessHeight ?? 1.3)), false); }
  }
}
function floorFound(at, real) {
  const x = st.xr; x.found = true; st.reticle.visible = false; st.floorY = at.y;
  if (x.again && st.items.some((i) => i.root.visible)) { for (const it of st.items) { it.root.position.y = at.y; it.root.visible = true; } }   // a new floor height: they keep their spots
  else relay(at);
  x.again = false;
  note(real ? HINT : "Couldn't find the floor, so they stand about where it should be. Tap ⌖ Find floor to look again.", real ? 2400 : 5000);
  X.sfx?.('tap');
}

/* ---------- tilt sensors (no AR+): the floor stays level as the phone tilts and turns ---------- */
function askTilt() {
  if (PT().on === false || typeof DeviceOrientationEvent === 'undefined') return;
  const go = () => { if (st.tilt.listen) return; st.tilt.listen = (e) => onTilt(e); window.addEventListener('deviceorientation', st.tilt.listen); };
  if (typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') go(); }).catch(() => {});   // iPhone: only from a tap
  else go();
}
function stopTilt() { if (st.tilt.listen) window.removeEventListener('deviceorientation', st.tilt.listen); st.tilt.listen = null; st.tilt.q = null; st.tilt.yaw0 = null; }
const tiltLive = () => !!st.tilt.listen && Date.now() - st.tilt.at < 1500;
const _e = new THREE.Euler(), _q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), _z = new THREE.Vector3(0, 0, 1), _q0 = new THREE.Quaternion();
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  const a = THREE.MathUtils.degToRad(e.alpha || 0), b = THREE.MathUtils.degToRad(e.beta), g = THREE.MathUtils.degToRad(e.gamma);
  const orient = THREE.MathUtils.degToRad(screen.orientation?.angle ?? window.orientation ?? 0);
  if (st.tilt.yaw0 == null) st.tilt.yaw0 = a;   // the way you first face is straight ahead in the picture
  _e.set(b, a - st.tilt.yaw0, -g, 'YXZ');
  const q = (st.tilt.q ||= new THREE.Quaternion()); q.setFromEuler(_e); q.multiply(_q1); q.multiply(_q0.setFromAxisAngle(_z, -orient));
  const first = !st.tilt.at || Date.now() - st.tilt.at > 1500; st.tilt.at = Date.now();
  if (first && isOpen() && st.mode === 'flat' && st.stream && st.facing === 'environment') setMode('tilt');
}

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
const SPOTS = [[0, 0], [-.8, .35], [.8, .35], [-.45, -1], [.45, -1]];   // across, and nearer (+) or farther (-), for each one
/* a spot on the floor in front of the camera: in AR+ around the floor point found, otherwise ahead at PHOTO.distance */
function spot(i, centre) {
  const [sx, sz] = SPOTS[i % SPOTS.length], fwd = camFwd(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const k = st.mode === 'xr' ? (PA().spread ?? .45) : 1;
  const c = centre ? centre.clone() : camPos().add(fwd.clone().multiplyScalar(st.mode === 'xr' ? (PA().distance ?? 1.6) : (P().distance ?? 3.6)));
  return c.add(right.multiplyScalar(sx * k)).add(fwd.multiplyScalar(-sz * k)).setY(st.floorY);
}
function relay(centre) { st.items.forEach((it, i) => { it.root.position.copy(spot(i, centre)); it.root.visible = true; }); }
function place(root, size, extra) {
  const item = { root, base: size, scale: 1, yaw: 0, pose: 0, ...extra };
  root.position.copy(spot(st.items.length, st.mode === 'xr' && st.items[0] ? st.items[0].root.position : null));
  root.scale.setScalar(size); root.visible = st.mode !== 'xr' || !!st.xr?.found; st.scene.add(root); st.items.push(item); select(item); return item;
}
const sizeK = () => (st.mode === 'xr' ? (PA().scale ?? 1) : 1);   // AR+ sizes are real metres
function add(u) {
  const sp = X.species[u.sid]; if (!sp) return;
  const root = new THREE.Group(), model = uniModel(sp, { shiny: u.shiny }); model.scale.setScalar(1.2); root.add(model, blobShadow(1.2));   // the soft shadow under its feet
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
function select(item) { st.sel = item; st.ring.visible = !!item; $p('[data-act=pet]')?.classList.toggle('hidden', !(item?.u && X.isBuddy?.(item.u))); }   // Pet: only for your buddy (js/buddy.js)

/* ---------- moving them ---------- */
function act(a) {
  const it = st.sel; if (!it) return note('Tap a Uni first.', 1400);
  if (a === 'turn') it.yaw += Math.PI / 4;
  if (a === 'big') it.scale = Math.min(P().maxScale ?? 3, it.scale * 1.2);
  if (a === 'small') it.scale = Math.max(P().minScale ?? .35, it.scale / 1.2);
  if (a === 'pose') { it.pose = (it.pose + 1) % POSES.length; if (!playAnim(it.model, POSES[it.pose])) note('This one only has its standing pose.', 1400); }
  if (a === 'pet' && it.u) { playAnim(it.model, 'Happy', { once: true }); X.sfx?.('heart'); note(X.pet(it.u), 1800); }
  if (a === 'remove') { remove(it); chips(); }
}
function screenRect() { return st.mode === 'xr' ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : $p('#phHost').getBoundingClientRect(); }
function aim(cx, cy) { const r = screenRect(); v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, liveCam()); }
function floorAt(cx, cy) {
  aim(cx, cy); floor.constant = -st.floorY;
  return ray.ray.intersectPlane(floor, v3) ? v3.clone() : null;
}
function pick(cx, cy) {
  aim(cx, cy);
  let best = null, bd = Infinity;
  for (const it of st.items) { if (!it.root.visible) continue; const hit = ray.intersectObject(it.root, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = it; } }
  if (best) return best;
  // forgiving: the nearest one on the floor within about a body length
  const f = floorAt(cx, cy); if (!f) return null;
  for (const it of st.items) { const d = it.root.position.distanceTo(f); if (d < 1.2 * it.base * it.scale * sizeK() + .6 && d < bd) { bd = d; best = it; } }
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
    // keep it on the floor between a little in front of you and PHOTO.farthest away
    const c = camPos(), d = new THREE.Vector3(f.x - c.x, 0, f.z - c.z), len = d.length(), far = st.mode === 'xr' ? (PA().farthest ?? 6) : (P().farthest ?? 9), near = st.mode === 'xr' ? .3 : .8;
    if (len > far || len < near) { d.setLength(Math.max(near, Math.min(far, len || near))); f.set(c.x + d.x, st.floorY, c.z + d.z); }
    it.root.position.copy(f).setY(st.floorY);
  } else if (g.kind === 'pinch' && st.ptrs.size >= 2) {
    const [a, b] = [...st.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    it.scale = Math.max(P().minScale ?? .35, Math.min(P().maxScale ?? 3, g.s0 * d / Math.max(20, g.d0))); it.yaw = g.y0 - (ang - g.a0);
  }
}
function up(e) { st.ptrs.delete(e.pointerId); if (st.ptrs.size === 0) st.gesture = null; else if (st.ptrs.size === 1 && st.sel) { const [p] = [...st.ptrs.values()]; const f = floorAt(p.x, p.y); st.gesture = f ? { kind: 'drag', off: st.sel.root.position.clone().sub(f) } : null; } }

/* every frame while the photo view is open */
export function frame(dt) {
  if (st.mode === 'xr') xrFrame(dt || 0);
  else if (st.mode === 'tilt' && st.tilt.q) { st.cam.position.set(0, st.height, 0); st.cam.quaternion.copy(st.tilt.q); st.cam.fov = P().fov || 60; st.cam.updateProjectionMatrix(); }
  else if (st.mode === 'flat') st.cam.position.y = st.height;
  st.cam.updateMatrixWorld();
  const c = camPos();
  for (const it of st.items) {
    it.root.scale.setScalar(it.base * it.scale * sizeK());
    // face the camera, plus the player's turn
    it.root.rotation.y = Math.atan2(c.x - it.root.position.x, c.z - it.root.position.z) + it.yaw;
  }
  if (st.sel) { st.ring.visible = st.sel.root.visible; st.ring.position.set(st.sel.root.position.x, st.floorY + .01, st.sel.root.position.z); st.ring.scale.setScalar(st.sel.base * st.sel.scale * sizeK() * 1.1); st.ring.material.opacity = .55 + .3 * Math.sin(performance.now() / 250); }
}

/* ---------- the picture ---------- */
async function shoot() {
  if (st.mode === 'xr' && st.xr) {
    if (!st.xr.found) return note('Point at the floor first, so they have somewhere to stand.', 2000);
    if (st.xr.cam) {
      try { const out = await new Promise((res, rej) => { st.xr.want = { res, rej }; setTimeout(() => rej(new Error('no frame')), 1500); }); return finish(out); }
      catch (e) { st.xr.cam = false; /* this phone didn't hand over the camera image after all: the fallback below */ }
    }
    return shootAfterXR();
  }
  const c = Gfx.canvas, w = c.width, h = c.height; if (!w || !h) return;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d');
  const v = $p('#phVid');
  if (st.stream && v.videoWidth) drawCover(g, v, w, h, st.facing === 'user');
  else {
    const L = X.lands[X.land()] || Object.values(X.lands)[0], gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, L.battleBg?.[0] || '#7ab8e8'); gr.addColorStop(1, L.battleBg?.[1] || '#d8eef8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const ringWas = st.ring.visible; st.ring.visible = false; frame(0); Gfx.draw(); g.drawImage(c, 0, 0, w, h); st.ring.visible = ringWas;
  finish(out);
}
function drawCover(g, v, w, h, mirror) {
  const vr = v.videoWidth / v.videoHeight, cr = w / h; let sw, sh, sx, sy;
  if (vr > cr) { sh = v.videoHeight; sw = sh * cr; sx = (v.videoWidth - sw) / 2; sy = 0; } else { sw = v.videoWidth; sh = sw / cr; sx = 0; sy = (v.videoHeight - sh) / 2; }
  g.save(); if (mirror) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(v, sx, sy, sw, sh, 0, 0, w, h); g.restore();
}
/* AR+ with the camera image (camera-access): inside an AR frame, copy the camera picture and draw the Unis
   from exactly the same view on top */
const CAM_VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const CAM_FS = 'precision mediump float;uniform sampler2D t;varying vec2 uv;void main(){gl_FragColor=texture2D(t,uv);}';
async function xrCapture(fr, ref) {
  const x = st.xr, r = Gfx.r, gl = r.getContext(), pose = fr.getViewerPose(ref), view = pose?.views?.[0];
  if (!view?.camera) throw new Error('no camera image in this frame');
  const W = view.camera.width, H = view.camera.height;
  x.binding ||= new XRWebGLBinding(x.session, gl);
  const tex = x.binding.getCameraImage(view.camera); if (!tex) throw new Error('no camera texture');
  // 1. the camera picture, through a tiny shader into our own framebuffer, then read back
  if (!x.prog) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, CAM_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, CAM_FS)); gl.linkProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    x.prog = pr; x.buf = buf;
  }
  const out2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, out2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out2, 0);
  gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
  gl.useProgram(x.prog); gl.bindBuffer(gl.ARRAY_BUFFER, x.buf); const loc = gl.getAttribLocation(x.prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(gl.getUniformLocation(x.prog, 't'), 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const camPx = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, camPx);
  gl.disableVertexAttribArray(loc); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(out2);
  r.resetState();   // three.js set its own GL state back up on its next draw
  // 2. the Unis from the same view, on a clear background
  const cam = new THREE.PerspectiveCamera(); cam.projectionMatrix.fromArray(view.projectionMatrix); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.matrixAutoUpdate = false; cam.matrixWorld.fromArray(view.transform.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const rt = new THREE.WebGLRenderTarget(W, H), was = r.xr.enabled, clear = r.getClearAlpha(), ringWas = st.ring.visible;
  st.ring.visible = false; r.xr.enabled = false; r.setClearAlpha(0); r.setRenderTarget(rt); r.clear(); r.render(st.scene, cam);
  const unis = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, unis);
  r.setRenderTarget(null); r.setClearAlpha(clear); r.xr.enabled = was; rt.dispose(); st.ring.visible = ringWas;
  // 3. both on one picture (GL rows run bottom to top)
  const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
  const put = (px, flip) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const id = new ImageData(W, H), row = W * 4; for (let y = 0; y < H; y++) id.data.set(px.subarray((flip ? H - 1 - y : y) * row, (flip ? H - 1 - y : y) * row + row), y * row); c.getContext('2d').putImageData(id, 0, 0); return c; };
  g.drawImage(put(camPx, !PA().cameraImageUpright), 0, 0); g.drawImage(put(unis, true), 0, 0);
  return out;
}
/* AR+ without the camera image: remember exactly where the phone was looking, leave AR+, open the normal
   camera, and draw the Unis from that same spot over its first picture (hold still for a moment) */
async function shootAfterXR() {
  const lc = liveCam(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(); lc.matrixWorld.decompose(pos, quat, new THREE.Vector3());
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(1 / lc.projectionMatrix.elements[5]));
  note('Hold still...', 4000); $p('#phShot').disabled = true;
  await new Promise((res) => { st.xr.onEnd = res; endXR(); });
  st.mode = 'freeze'; document.querySelector('#photo').classList.remove('xr');
  st.cam.position.copy(pos); st.cam.quaternion.copy(quat); st.cam.fov = fov; st.cam.updateProjectionMatrix(); st.cam.updateMatrixWorld();
  Gfx.attach($p('#phHost'), st.scene, st.cam); Gfx.fit(); st.cam.fov = fov; st.cam.updateProjectionMatrix();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    st.stream = s; const v = $p('#phVid'); v.srcObject = s; v.classList.remove('hidden'); v.style.transform = ''; try { await v.play(); } catch (e) { }
    for (let i = 0; i < 40 && !v.videoWidth; i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, PA().settleMs ?? 250));   // the camera's first frames are often dark
    const c = Gfx.canvas, w = c.width, h = c.height, out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d');
    if (v.videoWidth) drawCover(g, v, w, h, false);
    const ringWas = st.ring.visible; st.ring.visible = false; for (const it of st.items) { it.root.rotation.y = Math.atan2(pos.x - it.root.position.x, pos.z - it.root.position.z) + it.yaw; it.root.scale.setScalar(it.base * it.scale * (PA().scale ?? 1)); }
    Gfx.draw(); g.drawImage(c, 0, 0, w, h); st.ring.visible = ringWas;
    finish(out);
  } catch (e) { note("The camera didn't open for the photo. Allow the camera for this site.", 3000); }
  $p('#phShot').disabled = false;
  st.floorY = 0; setMode(tiltLive() ? 'tilt' : 'flat'); askTilt();   // carry on with the normal camera; AR+ is one tap away
  note('Tap AR+ to stand them on the real floor again.', 3000);
}
async function finish(out) {
  const g = out.getContext('2d'), w = out.width, h = out.height;
  if (P().watermark !== false) {
    const names = st.items.filter((i) => i.u).map((i) => X.nameOf(i.u)), fs = Math.round(w * .032);
    g.font = `800 ${fs}px system-ui, sans-serif`; g.textBaseline = 'bottom'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = fs * .3; g.fillStyle = '#fff';
    g.fillText(`${P().watermarkText || gameName()}${names.length ? ' · ' + names.join(', ') : ''}`, fs * .8, h - fs * .7);
  }
  const fl = $p('#phFlash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); X.sfx?.('shutter');
  const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', P().quality ?? .92));
  if (!blob) return note("The photo couldn't be made on this phone.", 2400);
  const S = X.S(); S.stats.photos = (S.stats.photos || 0) + 1; X.save?.();
  st.blob = blob; if (st.url) URL.revokeObjectURL(st.url); st.url = URL.createObjectURL(blob);
  $p('#phImg').src = st.url; $p('#phResult').classList.remove('hidden');
  const file = new File([blob], fileName(), { type: 'image/jpeg' });
  $p('#phShare').classList.toggle('hidden', !(navigator.canShare && navigator.canShare({ files: [file] })));
  $p('#phShare').onclick = async () => { try { await navigator.share({ files: [file], title: gameName(), text: P().shareText || '' }); } catch (e) { /* closed the share sheet */ } };
  $p('#phSave').onclick = () => { const a = document.createElement('a'); a.href = st.url; a.download = fileName(); document.body.appendChild(a); a.click(); a.remove(); note('Saved to your downloads.', 1800); };
}
const fileName = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${gameName().replace(/[^A-Za-z0-9-]+/g, '')}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`; };
/* messages show in the photo view's own top line (the game's messages sit under this full-screen view) */
let noteTimer = 0;
function note(msg, ms = 2400) {
  const h = $p('#phHint'); if (!h) return X.toast(msg, ms);
  h.textContent = msg; clearTimeout(noteTimer); noteTimer = setTimeout(() => { h.textContent = HINT; }, ms + 1200);
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
