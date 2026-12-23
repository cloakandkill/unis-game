/* =====================================================================
   UNIS 3D — SCENES
   One WebGL renderer is shared by three scenes and moved between them:
   - WorldView  : the tilted 3D park map with you, your buddy, wild Unis
                  and chests
   - BattleView : the 3D top screen of a battle
   - CatchView  : the 3D coin-throwing view (over the camera in AR mode)
   Map units (2000 x 2000) become 3D units at 1/10 scale.
   ===================================================================== */
import * as THREE from 'three';
import { uniModel, playerModel, chestModel, playAnim, hasAnims, buildCoin, blobShadow, glowSprite, sparkTexture, ringMesh, textSprite, buildScenery, mixHex, shadeHex } from './models.js';
import { buildLandmarks } from './landmarks.js';

const K = 0.1;   // map units -> 3D units

/* ---------- shared renderer ---------- */
export const Gfx = {
  r: null, host: null, scene: null, cam: null,
  init() {
    if (this.r) return true;
    try {
      this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    addEventListener('resize', () => this.fit());
    return true;
  },
  attach(host, scene, cam) { this.host = host; this.scene = scene; this.cam = cam; if (this.r.domElement.parentNode !== host) host.prepend(this.r.domElement); this.fit(); },
  fit() { if (!this.host) return; const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight; this.r.setSize(w, h, false); if (this.cam) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); } },
  draw() { if (this.r && this.scene && this.cam) this.r.render(this.scene, this.cam); },
  get canvas() { return this.r?.domElement; },
};

/* the catch view fills the screen; fall back to the window size if the
   canvas hasn't been laid out yet */
function screenRect() { const r = Gfx.canvas?.getBoundingClientRect(); return r && r.width > 0 ? r : { left: 0, top: 0, width: innerWidth, height: innerHeight }; }

/* ---------- little particle system (sparkles, bursts, confetti) ---------- */
class Sparks {
  constructor(scene, max = 240) {
    this.max = max; this.p = []; const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .5, map: sparkTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false; scene.add(this.pts);
  }
  burst(at, colour, n = 24, speed = 4, life = .9, size) {
    const c = new THREE.Color(colour);
    for (let i = 0; i < n && this.p.length < this.max; i++) { const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (.4 + Math.random() * .6); this.p.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * Math.sqrt(1 - u * u) * s, vy: Math.abs(u) * s + 1, vz: Math.sin(a) * Math.sqrt(1 - u * u) * s, life, t: 0, c }); }
    if (size) this.pts.material.size = size;
  }
  step(dt) {
    this.p = this.p.filter((q) => (q.t += dt) < q.life);
    for (let i = 0; i < this.max; i++) {
      const q = this.p[i];
      if (!q) { this.pos[i * 3 + 1] = -999; continue; }
      q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      const f = 1 - q.t / q.life; this.col[i * 3] = q.c.r * f; this.col[i * 3 + 1] = q.c.g * f; this.col[i * 3 + 2] = q.c.b * f;
    }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

/* orbiting sparkles for shiny Unis */
function shinyHalo(colour) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(.6, .6, 1); g.add(s); }
  g.userData.spin = (t, r = 1.3, h = 1.4) => g.children.forEach((s, i) => { const a = t * 2 + i * 2.1; s.position.set(Math.cos(a) * r, h + Math.sin(t * 3 + i) * .4, Math.sin(a) * r); const k = .45 + Math.sin(t * 6 + i) * .15; s.scale.set(k, k, 1); });
  return g;
}

/* =====================================================================
   WORLD VIEW
   ===================================================================== */
export class WorldView {
  constructor(opts) {
    this.o = opts;           // { landAt, walkable, species, rarity, shinyColour, lands, landmarks, portals }
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(50, 1, .5, 900);
    this.yaw = 0; this.pitch = .95; this.dist = 30; this.target = new THREE.Vector3();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.6); this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun.position.set(30, 60, 20);
    this.scene.add(this.hemi, this.sun);
    this.objs = new Map(); this.sparks = new Sparks(this.scene, 260); this.t = 0;
    this.labels = [];
  }
  /* (re)build the ground and scenery for a map style */
  setStyle(st, groundCanvas, scenery) {
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); this.ground.material.map.dispose(); this.ground.material.dispose(); }
    if (this.props) this.scene.remove(this.props);
    this.labels.forEach((l) => this.scene.remove(l)); this.labels = [];
    const tex = new THREE.CanvasTexture(groundCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    if (st.pixel > 1) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
    const size = 2000 * K;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: tex }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.set(size / 2, 0, size / 2); this.scene.add(this.ground);
    // a wide skirt so the horizon never shows the edge
    if (!this.skirt) { this.skirt = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial({ color: 0x000000 })); this.skirt.rotation.x = -Math.PI / 2; this.skirt.position.set(100, -.05, 100); this.scene.add(this.skirt); }
    this.skirt.material.color.set(st.outside || '#3a5a3a');
    // plain props are merged into a few meshes; landmark models (d.model, see js/landmarks.js) load as their own .glb
    const to3 = (d) => ({ ...d, x: d.x * K, z: d.y * K });
    this.props = buildScenery(scenery.filter((d) => !d.model).map(to3), st); this.scene.add(this.props);
    const lms = scenery.filter((d) => d.model);
    this.props.add(buildLandmarks(lms.map((d) => ({ ...to3(d), file: d.model, clear: d.clear * K * (d.s || 1), fallbackProps: (d.fallbackProps || []).map(to3) })), st));
    const sky = st.night ? ['#0b1030', '#26346a'] : st.pixel > 1 ? ['#5fb8ff', '#bfe6ff'] : st.sky || ['#bfd8f0', '#f4ead8'];
    this.scene.fog = new THREE.Fog(sky[1], 60, 170);
    this.skyCss = `linear-gradient(${sky[0]}, ${sky[1]})`;
    this.hemi.intensity = st.night ? 1.0 : 1.6; this.sun.intensity = st.night ? .7 : 1.6;
    // floating land and landmark signs
    for (const [id, L] of Object.entries(this.o.lands)) { const s = textSprite(L.name, { scale: 2.2 }); s.position.set(L.x * K, 12, (id === 'hub' ? L.y + 200 : L.y - L.area.ry * .6) * K); this.scene.add(s); this.labels.push(s); }
    for (const m of this.o.landmarks) if (m.label) { const s = textSprite(m.label, { scale: 1.1, bg: 'rgba(255,250,235,.85)', fg: '#2a1d14' }); s.position.set(m.x * K, 7.5, m.y * K + .5); this.scene.add(s); this.labels.push(s); }
    for (const m of lms) if (m.label) { const s = textSprite(m.label, { scale: 1.1, bg: 'rgba(255,250,235,.85)', fg: '#2a1d14' }); s.position.set(m.x * K, (m.labelY || 12) * (m.s || 1), m.y * K + .5); this.scene.add(s); this.labels.push(s); }
  }
  attach(host) { Gfx.attach(host, this.scene, this.cam); host.style.background = this.skyCss || ''; }
  reset() { for (const o of this.objs.values()) this.scene.remove(o.root); this.objs.clear(); }
  /* keep 3D objects in step with the game state */
  sync(state) {
    const live = new Set();
    const want = (key, make) => { live.add(key); if (!this.objs.has(key)) { const o = make(); this.objs.set(key, o); this.scene.add(o.root); } return this.objs.get(key); };
    // player
    const P = want('player', () => { const root = new THREE.Group(), model = playerModel(state.colour); root.add(model, blobShadow(.8)); const reach = ringMesh('#ffffff', state.reach * K, .08); reach.material.opacity = .45; root.add(reach); return { root, model }; });
    P.root.position.set(state.px * K, 0, state.py * K);
    P.model.rotation.y = -state.dir + Math.PI / 2;
    const sw = state.moving ? Math.sin(this.t * 12) * .7 : 0, ud = P.model.userData;
    ud.legL.rotation.x = sw; ud.legR.rotation.x = -sw; ud.armL.rotation.x = -sw * .8; ud.armR.rotation.x = sw * .8; P.model.position.y = state.moving ? Math.abs(Math.sin(this.t * 12)) * .12 : 0;
    if (hasAnims(P.model)) { P.model.position.y = 0; playAnim(P.model, state.moving ? 'Walk' : 'Idle'); }
    // buddy
    if (state.buddy) {
      const key = 'buddy:' + state.buddy.sid + (state.buddy.shiny ? '*' : '');
      const Bd = want(key, () => this.makeUni(state.buddy.sid, state.buddy.shiny, .75));
      Bd.root.position.set(state.bx * K, Bd.hop, state.by * K); Bd.model.lookAt(state.px * K, 0, state.py * K);
      Bd.hop = state.moving ? Math.abs(Math.sin(this.t * 9)) * .5 : 0; this.animUni(Bd);
    }
    // wild Unis
    for (const w of state.wild) {
      const key = w; const U = want(key, () => { const o = this.makeUni(w.sid, w.shiny, 1); const ring = ringMesh(this.o.rarity[this.o.species[w.sid].rarity].colour, 1.3, .14); o.root.add(ring); o.born = this.t; return o; });
      U.root.position.set(w.x * K, 0, w.y * K);
      const dx = (w.tx ?? w.x) - w.x, dy = (w.ty ?? w.y) - w.y; if (Math.abs(dx) + Math.abs(dy) > 1) U.model.rotation.y = Math.atan2(dx, dy);
      U.hop = w.walking ? Math.abs(Math.sin(this.t * 8 + w.x)) * .35 : 0; this.animUni(U);
      const age = this.t - U.born; U.root.scale.setScalar(Math.min(1, age * 3));
    }
    // chests
    for (const c of state.chests) {
      const C = want(c, () => { const root = new THREE.Group(), model = chestModel(c.land, this.o.lands[c.land]); const glow = glowSprite(this.o.lands[c.land].chest.glow, 4); glow.position.y = .8; root.add(glow, model, blobShadow(1.1)); return { root, model, glow }; });
      C.root.position.set(c.x * K, 0, c.y * K); C.model.position.y = .1 + Math.sin(this.t * 2.5 + c.x) * .12; C.model.rotation.y = this.t * .5 + c.y; C.glow.material.opacity = .55 + Math.sin(this.t * 4 + c.y) * .25;
    }
    // walk marker
    if (state.dest) { const M = want('dest', () => { const r = ringMesh(state.colour, .9, .2); return { root: r }; }); M.root.position.set(state.dest[0] * K, .05, state.dest[1] * K); M.root.scale.setScalar(1 + Math.sin(this.t * 6) * .15); }
    for (const [k, o] of this.objs) if (!live.has(k)) { this.scene.remove(o.root); this.objs.delete(k); }
    this.state = state;
  }
  makeUni(sid, shiny, scale) {
    const sp = this.o.species[sid], root = new THREE.Group(), model = uniModel(sp, { shiny });
    model.scale.setScalar(scale * 1.25); root.add(model, blobShadow(scale * 1.1));
    const o = { root, model, hop: 0, phase: Math.random() * 6 };
    if (shiny) { o.halo = shinyHalo(this.o.shinyColour); root.add(o.halo); }
    return o;
  }
  animUni(o) {
    if (o.hop > .001) o.movedAt = this.t;
    if (hasAnims(o.model)) {   // glTF model: its own Walk / Idle clips replace the hop + squash
      o.model.scale.y = o.model.scale.x; o.model.position.y = 0; o.root.position.y = 0;
      playAnim(o.model, this.t - (o.movedAt ?? -9) < .3 ? 'Walk' : 'Idle');
      if (o.halo) o.halo.userData.spin(this.t, 1.5, 1.8); return;
    }
    const t = this.t + o.phase, sq = 1 + Math.sin(t * 3) * .04;
    o.model.scale.y = o.model.scale.x * sq; o.model.position.y = o.hop;
    if (o.halo) o.halo.userData.spin(this.t, 1.5, 1.8);
  }
  frame(dt) {
    this.t += dt; this.sparks.step(dt);
    const s = this.state; if (!s) return;
    this.target.lerp(new THREE.Vector3(s.px * K, 1.5, s.py * K), Math.min(1, dt * 6));
    const d = this.dist;
    this.cam.position.set(this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d, this.target.y + Math.sin(this.pitch) * d, this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    this.cam.lookAt(this.target);
    for (const l of this.labels) { const far = this.cam.position.distanceTo(l.position); l.material.opacity = Math.max(0, Math.min(1, (120 - far) / 40)); }
  }
  /* screen tap -> { obj } or { ground: [mapX, mapY] } */
  pick(clientX, clientY, state) {
    const rect = Gfx.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.cam);
    // objects: test against a sphere around each one, nearest first
    let best = null;
    for (const [key, o] of this.objs) {
      if (key === 'player' || key === 'dest' || typeof key === 'string') continue;
      const c = o.root.position.clone(); c.y += 1.1;
      const d = ray.ray.distanceToPoint(c);
      if (d < 1.9) { const along = ray.ray.origin.distanceTo(c); if (!best || along < best.along) best = { along, obj: key }; }
    }
    if (best) return { obj: best.obj };
    const hit = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return { ground: [hit.x / K, hit.z / K] };
    return null;
  }
  burstAt(x, y, colour, n) { this.sparks.burst(new THREE.Vector3(x * K, 1.2, y * K), colour, n, 5, 1); }
}

/* =====================================================================
   BATTLE VIEW (the top screen)
   ===================================================================== */
export class BattleView {
  constructor(opts) {
    this.o = opts; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .1, 200);
    this.cam.position.set(-3.4, 2.6, 7.6); this.cam.lookAt(.6, 1.1, -1.2);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x887799, 1.7)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(4, 8, 6); this.scene.add(d);
    this.sparks = new Sparks(this.scene, 200); this.t = 0; this.fx = [];
    this.groundMat = toonGround();
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(30, 40), this.groundMat); this.ground.rotation.x = -Math.PI / 2; this.scene.add(this.ground);
    this.padFoe = pad(); this.padFoe.position.set(2.4, .02, -3.2); this.padMe = pad(); this.padMe.position.set(-1.6, .02, 1.8); this.scene.add(this.padFoe, this.padMe);
  }
  set(land, foe, me) {
    const L = this.o.lands[land]; this.groundMat.color.set(mixHex(L.ground, '#ffffff', .15));
    this.scene.fog = new THREE.Fog(L.battleBg[1], 18, 60);
    for (const k of ['foe', 'me']) if (this[k]) this.scene.remove(this[k].root);
    this.foe = this.make(foe, this.padFoe.position, Math.PI * .1 - .5); this.me = this.make(me, this.padMe.position, Math.PI + .9);
  }
  setMe(me) { if (this.me) this.scene.remove(this.me.root); this.me = this.make(me, this.padMe.position, Math.PI + .9); }
  make(u, at, rotY) {
    const sp = this.o.species[u.sid], root = new THREE.Group(), model = uniModel(sp, { shiny: u.shiny }); model.scale.setScalar(1.15); root.add(model, blobShadow(1.2)); root.position.copy(at); model.rotation.y = rotY;
    const o = { root, model, base: at.clone(), off: new THREE.Vector3(), flash: 0, fade: 1, phase: Math.random() * 5 };
    if (u.shiny) { o.halo = shinyHalo(this.o.shinyColour); root.add(o.halo); }
    this.scene.add(root); return o;
  }
  attach(host) { Gfx.attach(host, this.scene, this.cam); }
  tween(dur, fn) { return new Promise((res) => this.fx.push({ t: 0, dur, fn, res })); }
  async lunge(side) {
    const a = this[side], b = this[side === 'me' ? 'foe' : 'me']; if (!a || !b) return;
    const dir = b.base.clone().sub(a.base).multiplyScalar(.35);
    playAnim(a.model, 'Attack', { once: true, timeScale: 2 });   // the clip's wind-up + lunge lines up with the tween below
    await this.tween(.18, (k) => a.off.copy(dir).multiplyScalar(Math.sin(k * Math.PI / 2)));
    await this.tween(.2, (k) => a.off.copy(dir).multiplyScalar(1 - k));
  }
  async hit(side, typeColour) {
    const o = this[side]; if (!o) return;
    this.sparks.burst(o.base.clone().add(new THREE.Vector3(0, 1.2, 0)), typeColour || '#ffffff', 30, 5, .7);
    playAnim(o.model, 'Hit', { once: true });
    await this.tween(.4, (k) => { o.off.x = Math.sin(k * 40) * .18 * (1 - k); o.flash = k < .8 ? (Math.sin(k * 30) > 0 ? 1 : 0) : 0; });
  }
  async buff(side, colour) { const o = this[side]; if (!o) return; this.sparks.burst(o.base.clone().add(new THREE.Vector3(0, .4, 0)), colour, 26, 3, 1); await this.tween(.5, (k) => { o.off.y = Math.sin(k * Math.PI) * .5; }); }
  async faint(side) { const o = this[side]; if (!o) return; await this.tween(.6, (k) => { o.off.y = -k * 1.2; o.fade = 1 - k; }); }
  frame(dt) {
    this.t += dt; this.sparks.step(dt);
    this.fx = this.fx.filter((f) => { f.t += dt; const k = Math.min(1, f.t / f.dur); f.fn(k); if (k >= 1) { f.res(); return false; } return true; });
    for (const o of [this.foe, this.me]) {
      if (!o) continue;
      o.root.position.copy(o.base).add(o.off);
      if (!hasAnims(o.model)) o.model.scale.y = o.model.scale.x * (1 + Math.sin((this.t + o.phase) * 3) * .04);
      o.root.scale.setScalar(Math.max(.001, o.fade));
      o.root.visible = o.flash < .5;
      if (o.halo) o.halo.userData.spin(this.t, 1.6, 1.9);
    }
  }
}
function toonGround() { return new THREE.MeshLambertMaterial({ color: '#9ac87a' }); }
function pad() { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, .16, 32), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: .55 })); a.position.y = .08; g.add(a); return g; }

/* =====================================================================
   CATCH VIEW
   The throw is judged in screen space (see game.js); this view draws it.
   ===================================================================== */
export class CatchView {
  constructor(opts) {
    this.o = opts; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, .05, 200);
    this.cam.position.set(0, 1.5, 0); this.cam.lookAt(0, 1, -7);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8888aa, 1.8)); const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(2, 6, 3); this.scene.add(d);
    this.sparks = new Sparks(this.scene, 220); this.t = 0;
    this.groundMat = new THREE.MeshLambertMaterial({ color: '#9ac87a' });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), this.groundMat); this.ground.rotation.x = -Math.PI / 2; this.scene.add(this.ground);
    this.ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9 }));
    this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 8, 48), new THREE.MeshBasicMaterial({ color: '#3fc85a' }));
    this.scene.add(this.ringOuter, this.ringInner);
    this.coins = {};
  }
  set(land, foe, ar) {
    const L = this.o.lands[land];
    this.groundMat.color.set(mixHex(L.ground, '#ffffff', .1)); this.ground.visible = !ar; this.scene.fog = ar ? null : new THREE.Fog(L.battleBg[1], 15, 60);
    if (this.uni) this.scene.remove(this.uni.root);
    const sp = this.o.species[foe.sid], root = new THREE.Group(), model = uniModel(sp, { shiny: foe.shiny }); model.scale.setScalar(1.3); root.add(model, blobShadow(1.4));
    this.uni = { root, model }; if (foe.shiny) { this.uni.halo = shinyHalo(this.o.shinyColour); root.add(this.uni.halo); }
    this.scene.add(root); this.sky = ar ? 'transparent' : `linear-gradient(${L.battleBg[0]}, ${L.battleBg[1]})`;
  }
  coin(colour) { if (!this.coins[colour]) { const c = buildCoin(colour); c.scale.setScalar(1); this.coins[colour] = c; } return this.coins[colour]; }
  attach(host) { Gfx.attach(host, this.scene, this.cam); }
  /* where the Uni stands in 3D for a given sway time */
  uniWorld(t, sway) { return new THREE.Vector3(Math.sin(t * .7) * sway, 0, -7); }
  /* project a 3D point to screen pixels */
  toScreen(v) { const p = v.clone().project(this.cam), r = screenRect(); return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top }; }
  /* screen pixels at a given depth (distance along -z from the camera) -> 3D */
  fromScreen(x, y, depth) { const r = screenRect(); const v = new THREE.Vector3(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1, .5).unproject(this.cam); const dir = v.sub(this.cam.position).normalize(); return this.cam.position.clone().add(dir.multiplyScalar(depth / Math.max(.2, -dir.z))); }
  frame(dt) { this.t += dt; this.sparks.step(dt); if (this.uni?.halo) this.uni.halo.userData.spin(this.t, 1.9, 2.2); }
}
