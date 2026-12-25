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
import { SceneBackdrop, SceneLight, preloadScene, sceneQuality } from './battle-scenes.js?v=20261225.1750';   // the scenery behind battles and catches
import { SCENE_SETTINGS } from './battle-scenes-data.js?v=20261225.1750';
import { buddyMark, buddyReach } from './buddy-mark.js?v=20261225.1750';   // your buddy's gift bubble and golden hearts on the map
import { sizeOf, aura as mythicAura } from './mythic.js?v=20261225.1750';   // per-species / per-tier model size (RARITY[tier].scale) and the mythical glow
import { uniModel, playerModel, chestModel, playAnim, hasAnims, buildCoin, blobShadow, glowSprite, sparkTexture, ringMesh, textSprite, buildScenery, mixHex, shadeHex, disposeTree, toonMat, plainUnis } from './models.js?v=20261225.1750';
import { leaderFigure, ritualPlatform } from './leader-figures.js?v=20261225.1750';
import { makeFlag } from './takeover-view.js?v=20261225.1750';   // the flags of faction takeovers
import { buildLandmarks } from './landmarks.js?v=20261225.1750';
import { applySceneTheme, themeFrame, attachOverlay, labelStyle, fogMul, disableThemeShaders } from './themes.js?v=20261225.1750';

const K = 0.1;   // map units -> 3D units

/* ---------- shared renderer ---------- */
export const Gfx = {
  r: null, host: null, scene: null, cam: null,
  init() {
    if (this.r) return true;
    try {
      this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    const maxPR = (typeof TUNING !== 'undefined' && TUNING.graphics?.maxPixelRatio) || 1.75;
    this.pr = Math.min(window.devicePixelRatio || 1, maxPR); this.r.setPixelRatio(this.pr);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    if (this.r.xr) { this.r.xr.enabled = true; this.r.xr.setReferenceSpaceType('local'); }   // AR catching (WebXR)
    // a shader this phone can't compile: log it, and if it's one of the map's own shader additions
    // (themes, the street map's x-ray) switch those off so the map still draws
    if (this.r.debug) this.r.debug.onShaderError = (gl, program, vs, fs) => {
      let src = '', log = '';
      try { src = (gl.getShaderSource(vs) || '') + (gl.getShaderSource(fs) || ''); log = [gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(program)].filter(Boolean).join(' | '); } catch (e) { /* lost context */ }
      console.error('[gfx] shader error', log.slice(0, 600));
      this.shaderErrors = (this.shaderErrors || 0) + 1; this.lastShaderError = log.slice(0, 300);
      if (/uDetail\(/.test(src) && plainUnis()) console.warn('[gfx] plain Uni surfaces on this phone');
      if (/vThW|vXW/.test(src) && disableThemeShaders()) console.warn('[gfx] map theme shaders turned off on this phone');
    };
    addEventListener('resize', () => this.fit());
    return true;
  },
  /* run fn every frame; uses the AR session's clock while AR is on */
  loop(fn) { this.r.setAnimationLoop(fn); },
  get xrOn() { return !!this.r?.xr?.isPresenting; },
  attach(host, scene, cam) { this.host = host; this.scene = scene; this.cam = cam; if (!this.xrOn && Math.abs(this.r.getPixelRatio() - this.pr) > .01) this.r.setPixelRatio(this.pr); if (this.r.domElement.parentNode !== host) host.prepend(this.r.domElement); this.fit(); },
  fit() { if (!this.host || this.xrOn) return; const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight; this.r.setSize(w, h, false); if (this.cam) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); } },
  draw() { if (this.r && this.scene && this.cam) this.r.render(this.scene, this.cam); },
  get canvas() { return this.r?.domElement; },
};

/* the catch view fills the screen; fall back to the window size if the
   canvas hasn't been laid out yet */
function screenRect() { const r = Gfx.canvas?.getBoundingClientRect(); return r && r.width > 0 ? r : { left: 0, top: 0, width: innerWidth, height: innerHeight }; }

/* ---------- the heal sign over the carousel (TUNING.carousel.effect) ----------
   one sprite for the sign, one for its glow, one point cloud of stars:
   3 draw calls, nothing allocated per frame. Not hidden by fog, so it shows
   from across the map. */
function healBeacon(E) {
  const grp = new THREE.Group(); grp.name = 'healBeacon';
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = 18, a = 22, b = 106;   // a rounded plus
  g.shadowColor = E.colour; g.shadowBlur = 18; g.fillStyle = E.colour;
  const plus = () => { g.beginPath(); g.roundRect?.(64 - r, a, 2 * r, b - a, 12) ?? g.rect(64 - r, a, 2 * r, b - a); g.roundRect?.(a, 64 - r, b - a, 2 * r, 12) ?? g.rect(a, 64 - r, b - a, 2 * r); g.fill(); };
  plus(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.rect(64 - r + 5, a + 5, 8, b - a - 10); g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sign.scale.setScalar(E.size); grp.add(sign);
  const glow = glowSprite(E.glow, E.size * 2.6); glow.material.fog = false; glow.material.depthWrite = false; grp.add(glow);
  const n = E.stars | 0, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + Math.random() * .4, rad = E.size * (.9 + Math.random() * 1.1), h = (Math.random() - .5) * E.size * 1.4;
    pos[i * 3] = Math.cos(ang) * rad; pos[i * 3 + 1] = h; pos[i * 3 + 2] = Math.sin(ang) * rad;
    const cc = new THREE.Color(E.starColours[i % E.starColours.length]); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: .9, map: sparkTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  grp.add(stars); grp.userData = { sign, glow, stars, E };
  return grp;
}

/* ---------- little particle system (sparkles, bursts, confetti) ---------- */
const clamp0 = (v, hi) => Math.max(0, Math.min(hi, v));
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
    const C = (typeof TUNING !== 'undefined' && TUNING.camera) || {};
    this.camCfg = { zoom: 30, zoomMin: 12, zoomMax: 75, tilt: .95, tiltMin: .35, tiltMax: 1.4, ease: 10, ...C };
    this.yaw = 0; this.pitch = this.camCfg.tilt; this.dist = this.camCfg.zoom; this.target = new THREE.Vector3();
    this.goal = { yaw: 0, pitch: this.pitch, dist: this.dist };   // input moves the goal; frame() glides to it
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.6); this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun.position.set(30, 60, 20);
    this.scene.add(this.hemi, this.sun);
    this.objs = new Map(); this.sparks = new Sparks(this.scene, 260); this.t = 0;
    this.labels = []; this._aim = new THREE.Vector3();
  }
  /* (re)build the ground and scenery for a map style */
  setStyle(st, groundCanvas, scenery) {
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); this.ground.material.map.dispose(); this.ground.material.dispose(); }
    if (this.props) { this.scene.remove(this.props); disposeTree(this.props); }
    this.labels.forEach((l) => { this.scene.remove(l); disposeTree(l); }); this.labels = [];
    this.addHealBeacon();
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
    // sky, fog, light tint, ink outlines, footprints/clouds, overlays: the map theme (js/themes.js)
    applySceneTheme(this, st);
    // floating land and landmark signs (lettering in the theme's style)
    const big = labelStyle(st.styleId, true) || {}, small = labelStyle(st.styleId, false) || { bg: 'rgba(255,250,235,.85)', fg: '#2a1d14' };
    for (const [id, L] of Object.entries(this.o.lands)) { const s = textSprite(L.name, { ...big, scale: 2.2 }); s.position.set(L.x * K, 12, (id === 'hub' ? L.y + 200 : L.y - L.area.ry * .6) * K); this.scene.add(s); this.labels.push(s); }
    for (const m of this.o.landmarks) if (m.label) { const s = textSprite(m.label, { ...small, scale: 1.1 }); s.position.set(m.x * K, 7.5, m.y * K + .5); this.scene.add(s); this.labels.push(s); }
    for (const m of lms) if (m.label) { const s = textSprite(m.label, { ...small, scale: 1.1 }); s.position.set(m.x * K, (m.labelY || 12) * (m.s || 1), m.y * K + .5); this.scene.add(s); this.labels.push(s); }
  }
  /* heal sign over the carousel */
  addHealBeacon() {
    if (this.beacon) { this.scene.remove(this.beacon); disposeTree(this.beacon); this.beacon = null; }
    const E = typeof TUNING !== 'undefined' && TUNING.carousel?.effect, H = typeof PARK !== 'undefined' && PARK.heal;
    if (!E || !H) return;
    this.beacon = healBeacon(E); this.beacon.position.set(H[0] * K, E.height, H[1] * K); this.scene.add(this.beacon);
  }
  /* a healing spring (real map): a round stone basin of glowing water, the heal sign floating above, a soft ring */
  makeSpring(H) {
    const E = (typeof TUNING !== 'undefined' && TUNING.carousel?.effect) || { colour: '#7dffb0', glow: '#9ad0ff', size: 2.2, stars: 24, starColours: ['#fff'] };
    const R = (typeof REAL_PLACES !== 'undefined' && REAL_PLACES.heal?.look) || {};
    const root = new THREE.Group(), stone = R.stone || '#c9c3b6', col = H.colour;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, .7, 18), toonMat({ color: stone })); basin.position.y = .35;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, .08, 18), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .7 })); water.position.y = .72;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(.22, .32, 1.5, 10), toonMat({ color: stone })); spout.position.y = 1.1;
    const glow = glowSprite(col, 5); glow.position.y = 1.2;
    const ring = ringMesh(col, 2.6, .1); ring.position.y = .03;
    const sign = healBeacon({ ...E, size: (E.size || 2.2) * .7, stars: Math.min(18, E.stars || 18) }), h = R.signHeight ?? 4.2; sign.position.y = h;
    root.add(basin, water, spout, glow, ring, sign, blobShadow(2.2));
    const label = textSprite(H.name, { scale: .65 }); label.position.y = h + 2.1; root.add(label);
    return { root, sign, ring, water, h, size: 2, pickY: 1.4, pickR: 3.2 };
  }
  attach(host) { Gfx.attach(host, this.scene, this.cam); host.style.background = this.skyCss || ''; attachOverlay(this, host); }
  reset() { for (const o of this.objs.values()) { this.scene.remove(o.root); disposeTree(o.root); } this.objs.clear(); }
  /* keep 3D objects in step with the game state */
  sync(state) {
    const live = new Set();
    const want = (key, make) => { live.add(key); if (!this.objs.has(key)) { const o = make(); this.objs.set(key, o); this.scene.add(o.root); } return this.objs.get(key); };
    // player
    const P = want('player', () => { const root = new THREE.Group(), model = playerModel(state.colour); root.add(model, blobShadow(.8)); const reach = ringMesh('#ffffff', state.reach * K, .08); reach.material.opacity = .45; root.add(reach); return { root, model }; });
    P.root.position.set(state.px * K, 0, state.py * K);
    P.model.rotation.y = -state.dir + Math.PI / 2;
    this.amuletAura(P, state.amulet);
    const sw = state.moving ? Math.sin(this.t * 12) * .7 : 0, ud = P.model.userData;
    ud.legL.rotation.x = sw; ud.legR.rotation.x = -sw; ud.armL.rotation.x = -sw * .8; ud.armR.rotation.x = sw * .8; P.model.position.y = state.moving ? Math.abs(Math.sin(this.t * 12)) * .12 : 0;
    if (hasAnims(P.model)) { P.model.position.y = 0; playAnim(P.model, state.moving ? 'Walk' : 'Idle'); }
    // buddy
    if (state.buddy) {
      const key = 'buddy:' + state.buddy.sid + (state.buddy.shiny ? '*' : '');
      const Bd = want(key, () => this.makeUni(state.buddy.sid, state.buddy.shiny, .75));
      const C = state.clash;
      if (C && C.buddy && (C.phase === 'back' || this.clashNow(C).c.sid === state.buddy.sid)) this.clashFighter(Bd, C, state);   // auto battle: the buddy runs over and fights
      else if (C && C.buddy && C.phase === 'fight') Bd.root.scale.setScalar(.01);   // it fainted in this fight: the next team Uni took over
      else {
        Bd.root.position.set(state.bx * K, Bd.hop, state.by * K); Bd.model.lookAt(state.px * K, 0, state.py * K);
        Bd.hop = state.moving ? Math.abs(Math.sin(this.t * 9)) * .5 : 0; this.animUni(Bd); Bd.root.scale.setScalar(1); if (Bd.shadow) Bd.shadow.position.y = 0;
      }
      buddyMark(this, Bd, state.buddy, this.t, state.moving);   // the gift bubble and a best friend's hearts (js/buddy-mark.js)
    }
    // wild Unis
    for (const w of state.wild) {
      const key = w; const U = want(key, () => { const o = this.makeUni(w.sid, w.shiny, 1); const ring = ringMesh(this.o.rarity[this.o.species[w.sid].rarity].colour, 1.3, .14); o.sizer.add(ring); if (w.under) { const r2 = ringMesh(w.under, 1.75, .16); r2.material.opacity = .6; o.sizer.add(r2); o.under = r2; } o.born = this.t; return o; });   // w.under: an amulet called it
      if (U.under) U.under.scale.setScalar(1 + Math.sin(this.t * 2.4 + w.x) * .08);
      if (U.aura && w.arrive) { U.aura.userData.arrive(this.t); w.arrive = false; }   // a mythical just appeared: the tall beam
      U.root.position.set(w.x * K, 0, w.y * K);
      const dx = (w.tx ?? w.x) - w.x, dy = (w.ty ?? w.y) - w.y; if (Math.abs(dx) + Math.abs(dy) > 1) U.model.rotation.y = Math.atan2(dx, dy);
      U.hop = w.walking ? Math.abs(Math.sin(this.t * 8 + w.x)) * .35 : 0; this.animUni(U);
      const age = this.t - U.born; U.root.scale.setScalar(Math.min(1, age * 3));
      if (U.shadow) U.shadow.position.y = 0;
      if (state.clash?.foe === w) this.clashFoe(U, state.clash, state);   // auto battle: it leaps at your fighter
    }
    // fetch the battle and catch pictures of the nearest wild Uni's land before you walk up to it
    if (this.t > (this._pre || 0)) {
      this._pre = this.t + 1.5; let best = (SCENE_SETTINGS.preloadMetres || 120) * (typeof GEO !== 'undefined' ? GEO.unitsPerMetre : 2), land = null;
      for (const w of state.wild) { const d = Math.hypot(w.x - state.px, w.y - state.py); if (d < best) { best = d; land = w.land || this.o.species[w.sid]?.land; } }
      if (land) preloadScene(land, Gfx.xrOn ? null : Gfx.r);
    }
    // chests
    for (const c of state.chests) {
      const C = want(c, () => { const root = new THREE.Group(), model = chestModel(c.land, this.o.lands[c.land]); const glow = glowSprite(this.o.lands[c.land].chest.glow, 4); glow.position.y = .8; root.add(glow, model, blobShadow(1.1)); return { root, model, glow }; });
      C.root.position.set(c.x * K, 0, c.y * K); C.model.position.y = .1 + Math.sin(this.t * 2.5 + c.x) * .12; C.model.rotation.y = this.t * .5 + c.y; C.glow.material.opacity = .55 + Math.sin(this.t * 4 + c.y) * .25;
    }
    // land leaders: floating above their landmark (js/leaders.js)
    for (const L of state.leaders || []) {
      const M = want(L, () => this.makeLeader(L));
      M.root.position.set(L.x * K, 0, L.y * K);
      const bob = Math.sin(this.t * 1.3 + L.x) * .35;
      M.fig.position.y = L.hover + bob; M.fig.rotation.y = this.t * .35; M.tick?.(this.t);
      M.glow.position.y = L.hover + (M.labelY > 6 ? 3 : 1.6) + bob; M.glow.material.opacity = (L.locked ? .25 : .6) + Math.sin(this.t * 2.2) * .15;
      M.beam.material.opacity = L.locked ? .06 : L.busy ? .35 + Math.sin(this.t * 10) * .15 : .16;
      M.ring.scale.setScalar(L.busy ? 1 + (this.t * 1.5 % 1) * 1.6 : 1); M.ring.material.opacity = L.busy ? .9 * (1 - this.t * 1.5 % 1) : .5;
      if (L.busy && this.t - (M.sparkAt || 0) > .35) { M.sparkAt = this.t; this.sparks?.burst?.(new THREE.Vector3(L.x * K, L.hover + 1.5, L.y * K), L.colour, 14, 4, .8); }   // someone is fighting here
      const tag = L.locked ? 'locked' : L.beaten ? 'beaten' : 'open';
      if (M.tag !== tag) { M.tag = tag; if (M.label) { M.root.remove(M.label); disposeTree(M.label); } M.label = textSprite(`${L.beaten ? '🏅 ' : L.locked ? '🔒 ' : ''}${L.L.name}`, { scale: .9 }); M.root.add(M.label); }
      M.label.position.y = L.hover + M.labelY + bob;
    }
    // healing springs on the real map (js/places.js, REAL_PLACES.heal)
    for (const H of state.heals || []) {
      const M = want(H, () => this.makeSpring(H));
      M.root.position.set(H.x * K, 0, H.y * K);
      M.sign.position.y = M.h + Math.sin(this.t * 1.6 + H.x) * .25; M.sign.rotation.y = this.t * .6;
      M.ring.scale.setScalar(1 + (this.t * .8 % 1) * .35); M.ring.material.opacity = .55 * (1 - this.t * .8 % 1);
      M.water.material.opacity = .65 + Math.sin(this.t * 2.4 + H.y) * .12;
    }
    // ritual platforms and their bosses (js/raids.js)
    for (const R of state.raids || []) {
      const M = want(R, () => { const p = ritualPlatform(R.colour); return { root: p.root, plat: p, size: 3, pickY: 1, pickR: 5.5 }; });
      M.root.position.set(R.x * K, 0, R.y * K); M.plat.tick(this.t, R.active);
      const sid = R.active ? R.boss : null;
      if (M.sid !== sid) {   // a boss rose or left
        M.sid = sid; for (const k of ['boss', 'beam', 'glow']) if (M[k]) { M.root.remove(M[k]); disposeTree(M[k]); M[k] = null; }
        if (sid && this.o.species[sid]) {
          M.boss = new THREE.Group(); const m = uniModel(this.o.species[sid], { shiny: false }); m.scale.setScalar(2.6); M.boss.add(m); M.root.add(M.boss);
          M.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 2.4, R.hover, 14, 1, true), new THREE.MeshBasicMaterial({ color: R.colour, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
          M.beam.position.y = R.hover / 2; M.root.add(M.beam);
          M.glow = glowSprite('#ff6a5a', 9); M.glow.material.fog = false; M.root.add(M.glow);
        }
        M.pickY = sid ? R.hover + 2 : 1; M.pickR = sid ? 5.5 : 5;
      }
      if (M.boss) {
        const bob = Math.sin(this.t * 1.6 + R.x) * .4; M.boss.position.y = R.hover + bob; M.boss.rotation.y = this.t * .5;
        if (hasAnims(M.boss.children[0])) playAnim(M.boss.children[0], 'Idle');
        M.glow.position.y = R.hover + 2 + bob; M.glow.material.opacity = .45 + Math.sin(this.t * 3) * .2; M.beam.material.opacity = .2 + Math.sin(this.t * 5) * .08;
      }
      const tag = R.active ? `${R.done ? '✔' : '⚔'} ${this.o.species[R.boss]?.name || 'Boss'}${R.count ? ` · ${R.count} 👥` : ''}` : R.p.name;
      if (M.tag !== tag) { M.tag = tag; if (M.label) { M.root.remove(M.label); disposeTree(M.label); } M.label = textSprite(tag, { scale: R.active ? .9 : .6 }); M.root.add(M.label); }
      M.label.position.y = R.active ? R.hover + 6.5 : 4.6;
    }
    // landmarks with their factions' flags (js/takeovers.js; drawn by js/takeover-view.js)
    for (const F of state.flags || []) {
      const M = want(F, () => makeFlag(this.flagKit || (this.flagKit = { textSprite, ringMesh, glowSprite, disposeTree, makeUni: (...a) => this.makeUni(...a), animUni: (o) => this.animUni(o), burst: (p, h, c, n) => this.sparks?.burst?.(new THREE.Vector3(p.x * K, h, p.y * K), c, n, 4, .8) })));
      M.root.position.set(F.x * K, 0, F.y * K); M.face(Math.atan2(state.px - F.x, state.py - F.y)); M.update(F, this.t, this.yaw);
    }
    // auto battle on the map: a fighter that isn't your buddy (or a later team Uni stepping in)
    const C = state.clash;
    if (C) {
      const cur = this.clashNow(C), sid = C.phase === 'back' ? C.sid : cur.c.sid, shiny = C.phase === 'back' ? C.shiny : cur.c.shiny;
      if (!(C.buddy && state.buddy && state.buddy.sid === sid) && this.o.species[sid]) {
        const Fm = want('fighter:' + sid + (shiny ? '*' : ''), () => this.makeUni(sid, shiny, .75)); this.clashFighter(Fm, C, state);
      }
      this.clashFx(C);
    } else this._clash = null;
    // nearby friends (game.js friendsOnMap): their explorer in their outfit, their buddy beside them,
    // a soft ring and "≈ name" (the spot is only somewhere in their square)
    for (const f of state.friends || []) {
      const M = want(f, () => {
        const root = new THREE.Group(), fig = new THREE.Group(), model = playerModel(f.colour, f.look);
        fig.add(model, blobShadow(.8)); root.add(fig);
        const ring = ringMesh(f.colour, 2.4, .12); ring.material.opacity = .45; root.add(ring);
        const label = textSprite(f.exact ? `📍 ${f.name}` : `≈ ${f.name}`, { scale: .7 }); label.position.y = 3.3; root.add(label);
        let bd = null; if (f.buddy && this.o.species[f.buddy.sid]) { bd = this.makeUni(f.buddy.sid, f.buddy.shiny, .7); bd.root.position.set(1.7, 0, .7); root.add(bd.root); }
        root.position.set(f.x * K, 0, f.y * K);
        return { root, fig, model, ring, bd, size: 1.3, pickY: 1.3, pickR: 2.4 };
      });
      const fv = this._fv || (this._fv = new THREE.Vector3()); fv.set(f.x * K, 0, f.y * K); M.root.position.lerp(fv, .06);   // glide when the spot moves (you walked close)
      M.fig.rotation.y = Math.sin(this.t * .35 + f.x) * 1.2;
      if (hasAnims(M.model)) playAnim(M.model, 'Idle');
      M.ring.scale.setScalar(1 + Math.sin(this.t * 1.8 + f.y) * .1);
      if (M.bd) { M.bd.hop = 0; this.animUni(M.bd); }
    }
    // walk marker
    if (state.dest) { const M = want('dest', () => { const r = ringMesh(state.colour, .9, .2); return { root: r }; }); M.root.position.set(state.dest[0] * K, .05, state.dest[1] * K); M.root.scale.setScalar(1 + Math.sin(this.t * 6) * .15); }
    for (const [k, o] of this.objs) if (!live.has(k)) { this.scene.remove(o.root); disposeTree(o.root); this.objs.delete(k); }
    this.state = state;
  }
  /* ---- auto battle on the map (game.js clashState; timings in AUTO_BATTLE.show) ----
     The fight runs on its own clock C.t: the run over, one leap per clash (they meet in the air at the
     middle of each leap: sparks, dust, damage numbers, HP bars), then the loser shrinks into a puff.
     Everything is worked out from C.t, so a slow frame just skips ahead. */
  clashTimes(C) {
    const SH = C.show, gx = (C.to[0] - C.from[0]) * K, gz = (C.to[1] - C.from[1]) * K, len = Math.hypot(gx, gz);
    const run = Math.min(SH.maxRunSeconds ?? 1.6, len / ((SH.runSpeedMetres ?? 9) * (typeof GEO !== 'undefined' ? GEO.unitsPerMetre : 1) * K) || 0);
    const fin = Math.min(SH.finishSeconds ?? 1.1, C.dur * .25), fight = Math.max(.6, C.dur - run - fin);
    return { run, fin, fight, per: fight / C.clashes.length };
  }
  clashNow(C) {
    if (C.phase === 'back') return { c: { sid: C.sid, shiny: C.shiny }, k: -1, u: 0 };
    const T = this.clashTimes(C), x = C.t - T.run, k = clamp0(Math.floor(x / T.per), C.clashes.length - 1);
    return { c: C.clashes[x < 0 ? 0 : k], k: x < 0 ? -1 : x >= T.fight ? C.clashes.length : k, u: x < 0 ? 0 : x >= T.fight ? 1 : (x - k * T.per) / T.per, T };
  }
  clashFighter(F, C, state) {
    const wx = C.to[0] * K, wz = C.to[1] * K;
    if (C.phase === 'back') {   // run back to the trainer (or to the buddy's spot)
      const u = Math.min(1, C.t / C.dur), e = u * u * (3 - 2 * u), st = this._fstop, sx = st ? st.x : C.from[0] * K, sz = st ? st.z : C.from[1] * K;   // from where it fought
      F.hop = .3; this.animUni(F); F.root.position.set(sx + (wx - sx) * e, Math.abs(Math.sin(u * Math.PI * 4)) * .4, sz + (wz - sz) * e);
      F.model.lookAt(wx, F.root.position.y, wz);
      F.root.scale.setScalar(C.buddy ? 1 : Math.max(.01, Math.min(1, (1 - u) * 3)));   // a team Uni that isn't your buddy pops back into its ball
      return;
    }
    const now = this.clashNow(C), T = now.T, sx = C.from[0] * K, sz = C.from[1] * K;
    const dx = wx - sx, dz = wz - sz, len = Math.hypot(dx, dz) || 1, nx = dx / len, nz = dz / len;
    const meet = this.meetGap(F.size, this._foeSize), gap = Math.min(len * .9, meet + 1.6), stopX = wx - nx * gap, stopZ = wz - nz * gap;
    this._fstop = this._fstop || new THREE.Vector3(); this._fstop.set(stopX, 0, stopZ); this._gap = gap;
    let px, pz, py = 0, sc = 1;
    if (C.t < T.run) { const u = C.t / T.run, e = u * u * (3 - 2 * u); px = sx + (stopX - sx) * e; pz = sz + (stopZ - sz) * e; py = Math.abs(Math.sin(u * Math.PI * 5)) * .35; F.hop = .3; }
    else {
      const leap = this.leapOf(now, C, F.size), go = Math.max(0, gap - meet) / 2 * leap.f; px = stopX + nx * go; pz = stopZ + nz * go; py = leap.h; F.hop = 0;   // each covers half the gap and they meet in the air
      const c = now.c; if (now.k >= C.clashes.length && (C.wiped || c.fainted)) sc = Math.max(.01, 1 - (C.t - T.run - T.fight) / T.fin);   // your Uni lost: it shrinks away
      else if (c.fainted && now.k < C.clashes.length && now.u > .7) sc = Math.max(.01, 1 - (now.u - .7) / .3);   // it fainted and the next one steps in
    }
    this.animUni(F); F.root.position.set(px, py, pz); F.model.lookAt(wx, py, wz); F.root.scale.setScalar(sc);
    if (F.shadow) F.shadow.position.y = -py / ((F.size || 1) * sc);   // its shadow stays on the ground while it's in the air
    this._fighter = F; this._fpos = F.root.position;
  }
  clashFoe(U, C, state) {
    this._foeSize = U.size || 1;
    const now = this.clashNow(C); if (now.k < 0 || !this._fstop) return;
    const leap = this.leapOf(now, C, U.size), fx = this._fstop.x - U.root.position.x, fz = this._fstop.z - U.root.position.z, len = Math.hypot(fx, fz) || 1;
    const reach = Math.max(0, len - this.meetGap(this._fighter?.size, U.size)) / 2 * leap.f;   // it leaps to meet your fighter half way
    U.root.position.x += fx / len * reach; U.root.position.z += fz / len * reach; U.root.position.y = leap.h;
    U.model.lookAt(this._fpos.x, U.root.position.y, this._fpos.z); U.hop = 0;
    if (U.shadow) U.shadow.position.y = -U.root.position.y / ((U.size || 1) * Math.max(.01, U.root.scale.x));
    const T = now.T; if (now.k >= C.clashes.length && C.won) U.root.scale.multiplyScalar(Math.max(.01, 1 - (C.t - T.run - T.fight) / T.fin));   // it lost: it shrinks into a puff
    this._foePos = U.root.position;
  }
  leapOf(now, C, size = 1) {
    if (now.k < 0 || now.k >= C.clashes.length) return { f: 0, h: 0 };
    const SH = C.show, low = this.reducedFx() ? .45 : 1, s = Math.sin(Math.PI * Math.min(1, now.u * 1.15));   // up, meet at the top, back down
    return { f: s * Math.min(1, (SH.lunge ?? .45) * 2), h: s * (SH.jumpHeight ?? 2.6) * low * Math.min(1.6, Math.max(.7, size)) };
  }
  meetGap(a = 1, b = 1) { return .75 * ((a || 1) + (b || 1)) + .2; }   // how close their centres get at the top of a leap (bigger Unis meet farther apart)
  reducedFx() {
    if (this._rm === undefined) this._rm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    return this._rm || (this._dtAvg || 0) > 1 / 32;   // the phone asks for less motion, or frames are slow
  }
  clashFx(C) {
    const st = this._clash && this._clash.id === C.id && this._clash.phase === C.phase ? this._clash : (this._clash = { id: C.id, phase: C.phase, hit: -1, puff: false });
    if (C.phase !== 'fight' || !this._fpos) return;
    const now = this.clashNow(C), SH = C.show, rd = this.reducedFx(), n = Math.round((SH.sparks ?? 16) * (rd ? .35 : 1));
    const foePos = this._foePos || this._fpos, mid = new THREE.Vector3((this._fpos.x + foePos.x) / 2, (this._fpos.y + foePos.y) / 2 + 1.1, (this._fpos.z + foePos.z) / 2);
    if (now.k >= 0 && now.k < C.clashes.length && now.u >= .45 && st.hit < now.k) {   // the clash: they meet in the air
      st.hit = now.k; const c = C.clashes[now.k], sp = this.o.species, typeCol = (sid) => (typeof TYPES !== 'undefined' && TYPES[sp[sid]?.types?.[0]]?.colour) || '#ffffff';
      if (c.me > 0) this.sparks.burst(mid, typeCol(c.sid), n, 5, .7);
      if (c.foe > 0) this.sparks.burst(mid, typeCol(C.foe.sid), n, 5, .7);
      if (!c.me && !c.foe) this.sparks.burst(mid, '#ffffff', Math.ceil(n / 3), 2.5, .5);   // both missed
      if (!rd) this.sparks.burst(new THREE.Vector3(mid.x, .15, mid.z), '#cdb89a', 8, 1.6, .6);   // a little dust
      this.flash(mid, c.me >= c.foe ? typeCol(c.sid) : typeCol(C.foe.sid), rd);   // the impact: a quick bright burst
      if (SH.damageNumbers !== false) { if (c.me > 0) this.pop(`-${c.me}`, foePos, '#ffe27a'); if (c.foe > 0) this.pop(`-${c.foe}`, this._fpos, '#ff8a7a'); }
      this.clashBars(C, c);
    }
    const T = now.T;
    if (!st.puff && C.t >= C.dur - .12) {   // the loser vanishes in a puff
      st.puff = true; const at = C.won ? foePos : C.wiped ? this._fpos : null;
      if (at) this.sparks.burst(new THREE.Vector3(at.x, .8, at.z), '#ffffff', rd ? 10 : 26, 3, .9);
    }
    if (SH.hpBars !== false && this._bars) this.placeBars(foePos);
  }
  /* the impact flash: one reused glow that pops big and fades, plus a ring for the shock wave */
  flash(at, colour, low) {
    if (!this._flash) { const g = glowSprite('#ffffff', 1); g.renderOrder = 8; g.material.depthTest = false; const ring = ringMesh('#ffffff', 1, .12); ring.material.depthTest = false; ring.renderOrder = 8; this.scene.add(g, ring); this._flash = { g, ring, t: 9 }; }
    const F = this._flash; F.t = 0; F.low = low; F.g.position.copy(at); F.ring.position.copy(at); F.g.material.color.set(colour); F.ring.material.color.set(colour); F.g.visible = F.ring.visible = true;
  }
  stepFlash(dt) {
    const F = this._flash; if (!F) return; if (F.t > .45) { F.g.visible = F.ring.visible = false; return; }
    F.t += dt; const k = Math.min(1, F.t / .45), big = F.low ? 2.6 : 4.2;
    F.g.scale.setScalar(big * (.4 + k)); F.g.material.opacity = (1 - k) * .95;
    F.ring.scale.setScalar(.6 + k * (F.low ? 2 : 3.2)); F.ring.material.opacity = (1 - k) * .8; F.ring.lookAt(this.cam.position);
  }
  /* small reused sprites: damage numbers (a pool of 4) and the two HP bars */
  pop(text, at, colour) {
    this._pops = this._pops || [];
    let p = this._pops.find((q) => q.t >= q.life);
    if (!p) { if (this._pops.length >= 4) p = this._pops[0]; else { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const tex = new THREE.CanvasTexture(cv); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(2.4, 1.2, 1); s.renderOrder = 10; this.scene.add(s); p = { s, cv, tex, t: 9, life: 1 }; this._pops.push(p); } }
    const x = p.cv.getContext('2d'); x.clearRect(0, 0, 128, 64); x.font = "bold 46px 'Fredoka', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = 'rgba(20,14,30,.85)'; x.strokeText(text, 64, 34); x.fillStyle = colour; x.fillText(text, 64, 34); p.tex.needsUpdate = true;
    p.t = 0; p.life = 1; p.x = at.x; p.y = at.y + 3.3; p.z = at.z; p.s.visible = true; p.s.position.set(p.x, p.y, p.z);
  }
  stepPops(dt) {
    for (const p of this._pops || []) { if (p.t >= p.life) { p.s.visible = false; continue; } p.t += dt; p.s.position.y = p.y + p.t * 1.6; p.s.material.opacity = Math.max(0, 1 - p.t / p.life); }
  }
  clashBars(C, c) {
    if (C.show.hpBars === false) return;
    if (!this._bars) { const mk = () => { const cv = document.createElement('canvas'); cv.width = 96; cv.height = 16; const tex = new THREE.CanvasTexture(cv); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false })); s.scale.set(1.9, .32, 1); s.renderOrder = 9; this.scene.add(s); return { s, cv, tex }; }; this._bars = { me: mk(), foe: mk() }; }
    const draw = (b, hp, max) => { const x = b.cv.getContext('2d'), k = Math.max(0, Math.min(1, hp / Math.max(1, max))); x.clearRect(0, 0, 96, 16); x.fillStyle = 'rgba(20,14,30,.8)'; x.fillRect(0, 0, 96, 16); x.fillStyle = k > .5 ? '#5ad16a' : k > .2 ? '#f0c040' : '#e8563a'; x.fillRect(2, 2, 92 * k, 12); b.tex.needsUpdate = true; };
    draw(this._bars.me, c.fhp, c.fmax); draw(this._bars.foe, c.whp, c.wmax); this._bars.on = C.id;
  }
  placeBars(foePos) {
    const B = this._bars, show = this.state?.clash?.phase === 'fight' && B.on === this.state.clash.id;
    B.me.s.visible = B.foe.s.visible = !!show; if (!show) return;
    B.me.s.position.set(this._fpos.x, this._fpos.y + 2.2 * Math.max(.8, this._fighter?.size || 1), this._fpos.z);
    B.foe.s.position.set(foePos.x, foePos.y + 2.4 * Math.max(.8, this._foeSize || 1), foePos.z);
  }
  /* a land leader: their explorer model, big, with a glow, a light beam down to the landmark and a ground ring */
  makeLeader(L) {
    const root = new THREE.Group(), fig = new THREE.Group(), custom = leaderFigure(L.L?.figure);   // a creature (js/leader-figures.js) or an explorer in their outfit
    const model = custom ? custom.root : playerModel(L.colour, L.look);
    if (!custom) model.scale.setScalar(2.4); fig.add(model); root.add(fig);
    const glow = glowSprite(L.badge, 7); glow.material.fog = false; root.add(glow);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, 1.4, L.hover, 12, 1, true), new THREE.MeshBasicMaterial({ color: L.colour, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = L.hover / 2; root.add(beam);
    const ring = ringMesh(L.badge, 3.2, .25); root.add(ring);
    return { root, fig, model, tick: custom?.tick, labelY: custom ? 7.6 : 5.2, glow, beam, ring, size: 2, pickY: L.hover + (custom ? 3 : 2), pickR: 4 };
  }
  makeUni(sid, shiny, scale) {
    const sp = this.o.species[sid], root = new THREE.Group(), model = uniModel(sp, { shiny });
    const size = sizeOf(sp, 'map'), sizer = new THREE.Group(); sizer.scale.setScalar(size); root.add(sizer);   // bigger species/tiers (mythicals) are scaled here
    model.scale.setScalar(scale * 1.25); const shadow = blobShadow(scale * 1.1); sizer.add(model, shadow);
    const o = { root, sizer, model, shadow, hop: 0, phase: Math.random() * 6, size };
    if (shiny) { o.halo = shinyHalo(this.o.shinyColour); sizer.add(o.halo); }
    const au = mythicAura(sp, 'map'); if (au) { au.scale.setScalar(scale); o.aura = au; sizer.add(au); }
    return o;
  }
  animUni(o) {
    if (o.hop > .001) o.movedAt = this.t;
    if (hasAnims(o.model)) {   // glTF model: its own Walk / Idle clips replace the hop + squash
      o.model.scale.y = o.model.scale.x; o.model.position.y = 0; o.root.position.y = 0;
      playAnim(o.model, this.t - (o.movedAt ?? -9) < .3 ? 'Walk' : 'Idle');
      if (o.halo) o.halo.userData.spin(this.t, 1.5, 1.8); if (o.aura) o.aura.userData.tick(this.t); return;
    }
    const t = this.t + o.phase, sq = 1 + Math.sin(t * 3) * .04;
    o.model.scale.y = o.model.scale.x * sq; o.model.position.y = o.hop;
    if (o.halo) o.halo.userData.spin(this.t, 1.5, 1.8);
    if (o.aura) o.aura.userData.tick(this.t);
  }
  frame(dt) {
    this.t += dt; this.sparks.step(dt); this.stepPops(dt); this.stepFlash(dt); this._dtAvg = (this._dtAvg || dt) * .95 + dt * .05;
    const s = this.state; if (!s) return;
    if (this._bars && !(s.clash && s.clash.phase === 'fight')) this._bars.me.s.visible = this._bars.foe.s.visible = false;
    this.target.lerp(this._aim.set(s.px * K, 1.5, s.py * K), Math.min(1, dt * 6));
    if (this.beacon) { const u = this.beacon.userData, E = u.E, boost = this.spin ? 3 : 1; u.stars.rotation.y += dt * E.spin * Math.PI * 2 * boost; u.sign.position.y = Math.sin(this.t * 1.6) * .5; const p = 1 + Math.sin(this.t * 2.4) * .08 * boost; u.sign.scale.setScalar(E.size * p); u.glow.material.opacity = .55 + Math.sin(this.t * 2.4) * .2; }
    if (this.spin) { const sp = this.spin; sp.t += dt; const k2 = Math.min(1, sp.t / 3); sp.o.rotation.y = sp.y0 + (1 - Math.pow(1 - k2, 3)) * Math.PI * 4; if (k2 >= 1) this.spin = null; }
    const g = this.goal, c = this.camCfg, k = 1 - Math.exp(-dt * c.ease);
    g.dist = Math.min(c.zoomMax, Math.max(c.zoomMin, g.dist)); g.pitch = Math.min(c.tiltMax, Math.max(c.tiltMin, g.pitch));
    this.yaw += (g.yaw - this.yaw) * k; this.pitch += (g.pitch - this.pitch) * k; this.dist += (g.dist - this.dist) * k;
    if (this.scene.fog) { const fm = fogMul(this); this.scene.fog.near = (60 + this.dist * 1.2) * fm.near; this.scene.fog.far = (170 + this.dist * 2) * fm.far; }
    const d = this.dist;
    this.cam.position.set(this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * d, this.target.y + Math.sin(this.pitch) * d, this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    this.cam.lookAt(this.target);
    for (const l of this.labels) { const far = this.cam.position.distanceTo(l.position); l.material.opacity = Math.max(0, Math.min(1, (120 - far) / 40)); }
    themeFrame(this, dt);   // ink reveal, footprints, clouds, compass (js/themes.js)
  }
  /* an amulet is working: two soft rings that spread out from the player, and a glow, in the amulet's colour (js/amulets.js) */
  amuletAura(P, colour) {
    if (P.amuCol !== (colour || null)) {
      if (P.amu) { P.root.remove(P.amu.root); disposeTree(P.amu.root); P.amu = null; }
      P.amuCol = colour || null;
      if (colour) { const root = new THREE.Group(), rings = [0, 1].map(() => { const r = ringMesh(colour, 1, .1); r.position.y = .05; root.add(r); return r; }), glow = glowSprite(colour, 3.4); glow.position.y = .7; root.add(glow); P.root.add(root); P.amu = { root, rings, glow }; }
    }
    if (!P.amu) return;
    P.amu.rings.forEach((r, i) => { const k = (this.t * .35 + i * .5) % 1; r.scale.setScalar(1 + k * 6); r.material.opacity = .7 * (1 - k); });
    P.amu.glow.material.opacity = .3 + Math.sin(this.t * 2) * .1;
  }
  /* the carousel landmark spins for a few seconds (free healing) */
  spinCarousel() { this.scene.traverse((o) => { if (o.name === 'landmark:hub_carousel') this.spin = { o, t: 0, y0: o.rotation.y }; }); }
  zoomBy(f) { this.goal.dist *= f; }
  turnBy(a) { this.goal.yaw += a; }
  tiltBy(a) { this.goal.pitch += a; }
  /* screen tap -> { obj } or { ground: [mapX, mapY] } */
  pick(clientX, clientY, state) {
    const rect = Gfx.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.cam);
    // objects: test against a sphere around each one, nearest first
    let best = null;
    for (const [key, o] of this.objs) {
      if (key === 'player' || key === 'dest' || typeof key === 'string') continue;
      const k = o.size || 1, c = o.root.position.clone(); c.y += o.pickY ?? 1.1 * k;   // leaders float: their tap spot is up high
      const d = ray.ray.distanceToPoint(c);
      if (d < (o.pickR ?? 1.9 * k)) { const along = ray.ray.origin.distanceTo(c); if (!best || along < best.along) best = { along, obj: key }; }
    }
    if (best) return { obj: best.obj };
    if (buddyReach()) for (const [key, o] of this.objs) if (typeof key === 'string' && key.startsWith('buddy:')) { const c = o.root.position.clone(); c.y += 1.1 * (o.size || 1); if (ray.ray.distanceToPoint(c) < buddyReach()) return { obj: { buddy: true } }; }   // your buddy, when nothing else is under your finger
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
    this.back = new SceneBackdrop(this.scene, 'battle', this.cam); this.light = new SceneLight(this.scene, 'battle', { hemi: 1.7, key: 1.5, at: [4, 8, 6], ground: '#887799', z: -1.2 });   // js/battle-scenes.js
    this.sparks = new Sparks(this.scene, 200); this.t = 0; this.fx = []; this.shapes = new Map(); this.host = null; this.fresh = 0; this.look = 0;
    this.groundMat = toonGround();
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(30, 40), this.groundMat); this.ground.rotation.x = -Math.PI / 2; this.scene.add(this.ground);
    const V = this.back.V; this.padFoe = pad(); this.padFoe.position.set(...V.foe); this.padMe = pad(); this.padMe.position.set(...V.me); this.scene.add(this.padFoe, this.padMe);
  }
  /* variant: '' (wild), 'leader' or 'boss': special versions of the land's scene */
  set(land, foe, me, variant = '') {
    const L = this.o.lands[land], S = this.back.set(land, variant, L.ground); this.light.set(S, Gfx.r); if (!S) this.back.place(0);
    this.ground.visible = this.padFoe.visible = this.padMe.visible = !S; this.groundMat.color.set(mixHex(L.ground, '#ffffff', .15));   // a land without a scene keeps the plain ground
    this.scene.fog = S ? null : new THREE.Fog(L.battleBg[1], 18, 60);
    for (const k of ['foe', 'me']) if (this[k]) { this.scene.remove(this[k].root); disposeTree(this[k].root); this[k] = null; }
    const V = this.back.V, deg = Math.PI / 180; this.foe = this.make(foe, new THREE.Vector3(...V.foe), S ? (V.foeTurn ?? -11) * deg : Math.PI * .1 - .5); this.me = this.make(me, new THREE.Vector3(...V.me), this.meTurn()); this.fresh = .5; this.look = 0; this.layout(true);
  }
  meTurn() { return this.back.S ? (this.back.V.meTurn ?? 160) * Math.PI / 180 : Math.PI + .9; }

  /* ---- where both Unis stand and how big they are (SCENE_VIEWS.battle.foeFit / meFit) ----
     Worked out from each model's own measured outline and the info boxes on the screen, so any Uni and any phone fits. */
  /* a model's outline at size 1, measured once per model */
  measure(o) {
    const gl = o.model.userData.gl, key = `${o.sid}|${o.model.rotation.y.toFixed(2)}`; if (o.shape && o.shapeOf === gl) return o.shape;
    const was = this.shapes.get(key); if (was) { o.shape = was; o.shapeOf = gl; return was; }
    if (!gl || this.fx.length) return null;
    const r = o.root, keep = [r.position.clone(), r.scale.x, o.sizer.scale.x, o.model.position.y]; r.position.copy(o.home); r.scale.setScalar(1); o.sizer.scale.setScalar(1); o.model.position.y = 0;
    const m = this.back.outline(o.model, o.home); r.position.copy(keep[0]); r.scale.setScalar(keep[1]); o.sizer.scale.setScalar(keep[2]); o.model.position.y = keep[3];
    if (m) { o.shape = m; o.shapeOf = gl; this.shapes.set(key, m); } return m;
  }
  /* the screen: its size and the boxes on it, in pixels [left, top, right, bottom]. Before it is laid out: typical places */
  boxes() {
    const H = this.host, w = H?.clientWidth || 0, h = H?.clientHeight || 0, W = w || 366, Hh = h || 449, at = (id, d) => { const e = w && H.querySelector(id); return e && e.offsetWidth && e.offsetHeight ? [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight] : d.map((v, i) => v * (i % 2 ? Hh : W)); };
    return { w: W, h: Hh, foe: at('#foeBox', [.03, .06, .53, .32]), me: at('#meBox', [.47, .5, .97, .77]), text: at('#bText', [0, .8, 1, 1]) };
  }
  layout(snap) {
    const bk = this.back, V = bk.V, F = V.foeFit, E = V.meFit, f = this.foe, m = this.me; if (!F || !f || !m) return; const B = this.boxes(), { w, h } = B, clamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b)), mix = (p, k) => p[0] + (p[1] - p[0]) * k;
    const free = B.me[1] - F.gap, h0 = bk.onScreen(f.home, 0);   // the opponent's feet should be above your info box: move the view up as far as the picture allows, then let it step back
    bk.shiftGoal = V.moveUp === false ? 0 : clamp((h0.y - free / h) * 2 * bk.ty, 0, bk.shiftMax()); if (snap) { bk.shift = bk.shiftGoal; bk.place(0); }
    const a = this.measure(f); if (!a) return; const p0 = bk.onScreen(f.home), px = (far) => h / (2 * bk.ty * far), room = [B.foe[2] + 6, w - 6], tall = free - F.top;
    const s0 = f.size * (f.size < 1.3 ? F.size || 1 : 1), wide = (a.hi - a.lo) * s0, high = a.top * s0, box = B.foe;
    const put = (y) => {   // the size at that spot: its own, or as big as still fits
      const u = px(bk.ground(p0.x, y).far), k = Math.min(Math.max(1, (F.smallest || 0) / (Math.sqrt(wide * (a.top - a.bottom) * s0) * u)), F.tallest * tall / (high * u), F.widest * w / (wide * u)); if (y * h - high * u * k > box[3]) return { u, k };
      return { u, k: Math.min(k, Math.max((y * h - box[3]) / (high * u), (room[1] - room[0]) / (1 - F.behindBox) / (wide * u))) };   // as tall as its info box: it needs the room beside the box, or stays below it
    };
    let y = Math.min(p0.y * h, free), at = put(y / h); y = Math.min(y, free + Math.min(0, a.bottom) * s0 * at.k * at.u); y = Math.max(y, bk.onScreen(f.home.clone().addScaledVector(bk.fwd, F.back)).y * h); at = put(y / h);
    const half = [a.lo * s0 * at.k * at.u, a.hi * s0 * at.k * at.u], from = y - high * at.k * at.u > box[3] ? w * .38 : room[0], fx = Math.min(Math.max(p0.x * w, from - half[0]), room[1] - half[1]);
    this.goal(f, bk.ground(fx / w, y / h).at, s0 * at.k, 0, snap);
    const b = this.measure(m); if (!b) return; const q0 = bk.onScreen(m.home), s1 = m.size, feet = q0.y * h + Math.max(0, B.text[1] - 6 - q0.y * h) * E.feet, u0 = px(q0.far);
    const left = -E.left * w, right = fx + half[0] + (half[1] - half[0]) * E.overlap, k = clamp(Math.min((feet - B.foe[3]) / (1 - E.behindBox) / (b.top * s1 * u0), (right - left) / ((b.hi - b.lo) * s1 * u0)), E.minScale, 1), lo = b.lo * s1 * u0 * k, hi = b.hi * s1 * u0 * k;
    const g = bk.ground(Math.min(Math.max(q0.x * w, left - lo), right - hi) / w, feet / h); this.goal(m, g.at, s1 * k * g.far / q0.far, 0, snap);
  }
  goal(o, at, scale, y, snap) { o.to = at; o.toScale = scale; o.toY = y; if (snap || !o.placed) { o.base.copy(at); o.sizer.scale.setScalar(scale); o.model.position.y = y; } o.placed = true; }
  /* the middle of a Uni, for sparks */
  middle(o, k = .5) { const s = o.shape; return o.base.clone().add(new THREE.Vector3(0, s ? (s.bottom + (s.top - s.bottom) * k) * o.sizer.scale.x + o.model.position.y * o.sizer.scale.x : 2.4 * k, 0)); }
  setMe(me) { if (this.me) { this.scene.remove(this.me.root); disposeTree(this.me.root); } this.me = this.make(me, new THREE.Vector3(...this.back.V.me), this.meTurn()); this.fresh = .5; this.look = 0; this.layout(true); }
  make(u, at, rotY) {
    const sp = this.o.species[u.sid], root = new THREE.Group(), model = uniModel(sp, { shiny: u.shiny }), size = sizeOf(sp, 'battle'), sizer = new THREE.Group();
    sizer.scale.setScalar(size); root.add(sizer); model.scale.setScalar(1.15); sizer.add(model, blobShadow(1.2)); root.position.copy(at); model.rotation.y = rotY;
    const o = { root, sizer, model, sid: u.sid + (u.shiny ? '*' : ''), home: at.clone(), base: at.clone(), off: new THREE.Vector3(), flash: 0, fade: 1, phase: Math.random() * 5, size };
    if (u.shiny) { o.halo = shinyHalo(this.o.shinyColour); sizer.add(o.halo); }
    const au = mythicAura(sp, 'battle'); if (au) { o.aura = au; sizer.add(au); }
    this.scene.add(root); return o;
  }
  attach(host) { this.host = host; this.fresh = .5; this.look = 0; Gfx.attach(host, this.scene, this.cam); sceneScreen(this.back); }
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
    this.sparks.burst(this.middle(o), typeColour || '#ffffff', 30, 5, .7);
    playAnim(o.model, 'Hit', { once: true });
    await this.tween(.4, (k) => { o.off.x = Math.sin(k * 40) * .18 * (1 - k); o.flash = k < .8 ? (Math.sin(k * 30) > 0 ? 1 : 0) : 0; });
  }
  async buff(side, colour) { const o = this[side]; if (!o) return; this.sparks.burst(this.middle(o, .17), colour, 26, 3, 1); await this.tween(.5, (k) => { o.off.y = Math.sin(k * Math.PI) * .5; }); }
  async faint(side) { const o = this[side]; if (!o) return; await this.tween(.6, (k) => { o.off.y = -k * 1.2; o.fade = 1 - k; }); }
  /* keep fitting: a model that just arrived, a box that grew, a turned phone. Straight away at first, gently later on */
  refit(dt) {
    this.fresh -= dt; if ((this.look -= dt) <= 0) {
      const waiting = !this.foe?.placed || !this.me?.placed; this.look = waiting ? 0 : .3; const b = this.boxes(), sig = [b.w, b.h, ...b.foe, ...b.me, b.text[1], this.foe?.placed, this.me?.placed, this.foe?.shapeOf === this.foe?.model.userData.gl].join();
      if (waiting || sig !== this.sig) { this.layout(this.fresh > 0); this.sig = sig; }
    }
    const e = 1 - Math.exp(-dt * 7); for (const o of [this.foe, this.me]) if (o?.to) { o.base.lerp(o.to, e); o.sizer.scale.setScalar(o.sizer.scale.x + (o.toScale - o.sizer.scale.x) * e); o.model.position.y += (o.toY - o.model.position.y) * e; }
    if (this.padFoe.visible) for (const [p, o] of [[this.padFoe, this.foe], [this.padMe, this.me]]) if (o) p.position.copy(o.base);
  }
  frame(dt, raw) {
    this.t += dt; this.sparks.step(dt); this.back.frame(dt, raw); this.light.check(); sceneScreen(this.back); this.refit(dt);
    this.fx = this.fx.filter((f) => { f.t += dt; const k = Math.min(1, f.t / f.dur); f.fn(k); if (k >= 1) { f.res(); return false; } return true; });
    for (const o of [this.foe, this.me]) {
      if (!o) continue;
      o.root.position.copy(o.base).add(o.off); if (this.light.real) SceneLight.cast(o.model);
      if (!hasAnims(o.model)) o.model.scale.y = o.model.scale.x * (1 + Math.sin((this.t + o.phase) * 3) * .04);
      o.root.scale.setScalar(Math.max(.001, o.fade));
      o.root.visible = o.flash < .5;
      if (o.halo) o.halo.userData.spin(this.t, 1.6, 1.9);
      if (o.aura) o.aura.userData.tick(this.t);
    }
  }
}
/* the light version draws battles and catches a little softer; the map keeps its own sharpness */
function sceneScreen(back) {
  const r = Gfx.r; if (!r || Gfx.xrOn) return; const want = back.on && sceneQuality() === 'light' ? Math.min(Gfx.pr || 1, SCENE_SETTINGS.light?.pixelRatio || 1.25) : Gfx.pr || 1;
  if (Gfx.scene === back.scene && Math.abs(r.getPixelRatio() - want) > .01) { r.setPixelRatio(want); Gfx.fit(); }
  back.sized(r.domElement?.height || innerHeight);
}
function toonGround() { return new THREE.MeshLambertMaterial({ color: '#9ac87a' }); }
function pad() { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, .16, 32), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: .55 })); a.position.y = .08; g.add(a); return g; }

/* =====================================================================
   CATCH VIEW
   The throw is judged in screen space (see game.js); this view draws it.
   ===================================================================== */
/* =====================================================================
   CATCH VIEW
   All catch objects live in a "stage" group. Without AR the stage sits at
   the origin: the camera is at (0,1.5,0) and the Uni stands 7 units ahead.
   In AR+ (WebXR) the same stage is scaled down (TUNING.ar.scale) and moved
   so the Uni stands on the real floor where the phone found it; the game's
   throw maths keeps working in stage units because toScreen/fromScreen
   convert through the stage and the live AR camera.
   ===================================================================== */
export class CatchView {
  constructor(opts) {
    this.o = opts; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, .05, 200);
    this.cam.position.set(0, 1.5, 0); this.cam.lookAt(0, 1, -7);
    this.back = new SceneBackdrop(this.scene, 'catch', this.cam); this.light = new SceneLight(this.scene, 'catch', { hemi: 1.8, key: 1.4, at: [2, 6, 3], ground: '#8888aa', z: -7 });   // js/battle-scenes.js
    this.stage = new THREE.Group(); this.scene.add(this.stage);
    this.sparks = new Sparks(this.stage, 220); this.t = 0;
    this.groundMat = new THREE.MeshLambertMaterial({ color: '#9ac87a' });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), this.groundMat); this.ground.rotation.x = -Math.PI / 2; this.stage.add(this.ground);
    // the catch circle is drawn on top of the Uni (no depth test, drawn last), so it's never hidden behind it
    this.ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthTest: false, depthWrite: false }));
    this.ringInner = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 8, 48), new THREE.MeshBasicMaterial({ color: '#3fc85a', transparent: true, opacity: 1, depthTest: false, depthWrite: false }));
    this.ringOuter.renderOrder = 999; this.ringInner.renderOrder = 1000;
    this.stage.add(this.ringOuter, this.ringInner);
    // AR floor finder: a soft ring that sits on the real floor while you look for a spot
    this.reticle = new THREE.Mesh(new THREE.RingGeometry(.16, .2, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85 }));
    this.reticle.matrixAutoUpdate = false; this.reticle.visible = false; this.scene.add(this.reticle);
    this.coins = {}; this.xr = null;
  }
  set(land, foe, ar) {
    const L = this.o.lands[land], S = this.back.set(ar ? null : land, '', L.ground); this.light.set(S, Gfx.r);   // with AR on, your camera is the backdrop
    this.groundMat.color.set(mixHex(L.ground, '#ffffff', .1)); this.ground.visible = !ar && !S; this.scene.fog = ar || S ? null : new THREE.Fog(L.battleBg[1], 15, 60);
    if (!S && !Gfx.xrOn) { this.cam.position.set(0, 1.5, 0); this.cam.lookAt(0, 1, -7); this.cam.fov = 55; this.cam.updateProjectionMatrix(); }
    if (this.uni) { this.stage.remove(this.uni.root); disposeTree(this.uni.root); }
    const sp = this.o.species[foe.sid], root = new THREE.Group(), model = uniModel(sp, { shiny: foe.shiny }), size = sizeOf(sp, 'catch'), sizer = new THREE.Group();
    sizer.scale.setScalar(size); root.add(sizer); model.scale.setScalar(1.3); sizer.add(model, blobShadow(1.4));   // game.js sets model/root scale every frame; the size lives on the sizer
    this.uni = { root, sizer, model, size }; if (foe.shiny) { this.uni.halo = shinyHalo(this.o.shinyColour); sizer.add(this.uni.halo); }
    const au = mythicAura(sp, 'catch'); if (au) { this.uni.aura = au; sizer.add(au); }
    this.stage.add(root); this.sky = ar ? 'transparent' : `linear-gradient(${L.battleBg[0]}, ${L.battleBg[1]})`;
    if (!this.xr) this.resetStage();
  }
  resetStage() { this.stage.position.set(0, 0, 0); this.stage.rotation.set(0, 0, 0); this.stage.scale.setScalar(1); this.stage.updateMatrixWorld(true); }
  coin(colour) { if (!this.coins[colour]) { const c = buildCoin(colour); c.scale.setScalar(1); this.coins[colour] = c; } return this.coins[colour]; }
  attach(host) { Gfx.attach(host, this.scene, this.cam); sceneScreen(this.back); }
  /* the camera that is really drawing: the phone's AR camera, or ours */
  liveCam() { if (Gfx.xrOn) { const c = Gfx.r.xr.getCamera(); return c.cameras?.[0] || c; } return this.cam; }
  camWorld() { const c = this.liveCam(); return new THREE.Vector3().setFromMatrixPosition(c.matrixWorld); }
  /* where the Uni stands in stage units for a given sway time */
  uniWorld(t, sway) { return new THREE.Vector3(Math.sin(t * .7) * sway, 0, -7 - Math.max(0, this.uniSize - 1) * 5); }   // big Unis stand a little farther back so they stay in frame
  get uniSize() { return this.uni?.size || 1; }
  /* how far ahead of the camera the Uni is, in stage units */
  depthTo(p) { const c = this.stage.worldToLocal(this.camWorld()); return Math.max(2, c.z - p.z); }
  uniDepth() { const c = this.stage.worldToLocal(this.camWorld()); return Math.max(2, c.z + 7); }
  /* project a stage point to screen pixels */
  toScreen(v) { const p = this.stage.localToWorld(v.clone()).project(this.liveCam()), r = Gfx.xrOn ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : screenRect(); return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top }; }
  /* screen pixels at a given depth (stage units ahead of the camera) -> stage point */
  fromScreen(x, y, depth) {
    const r = Gfx.xrOn ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : screenRect(), cam = this.liveCam();
    const far = new THREE.Vector3(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1, .5).unproject(cam);
    const o = this.stage.worldToLocal(this.camWorld()), dir = this.stage.worldToLocal(far).sub(o).normalize();
    return o.add(dir.multiplyScalar(depth / Math.max(.2, -dir.z)));
  }
  /* ---------- AR+ (WebXR: the Uni stands on your real floor) ---------- */
  static async arSupported() { try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch (e) { return false; } }
  /* must be called straight from a tap. overlay = the element kept on top (buttons, messages) */
  async startAR(overlay, onPlaced, onEnd) {
    // requestSession is the first thing that runs, so it is still inside the tap's user activation
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: { root: overlay } });
    const x = { session, hitSource: null, placed: false, steady: 0, since: 0, onPlaced, onEnd, ended: false };
    this.xr = x; if (this.uni) this.uni.root.visible = false;
    let started;
    try { started = Gfx.r.xr.setSession(session); }
    catch (e) { this.xr = null; session.end().catch(() => {}); throw e; }
    // added after three.js's own 'end' handler, so the renderer has its normal size back when this runs
    session.addEventListener('end', () => {
      x.ended = true; if (this.xr === x) this.xr = null;
      this.reticle.visible = false; this.resetStage(); try { x.hitSource?.cancel?.(); } catch (e) { }
      if (!(Gfx.r.getPixelRatio() > 0)) Gfx.r.setPixelRatio(Gfx.pr);   // a session that failed half-way can leave it unset
      Gfx.fit(); x.onEnd?.();
    });
    try { await started; } catch (e) { if (!x.ended) session.end().catch(() => {}); throw e; }
    this.overlayOk = !!session.domOverlayState;   // shown in the AR/camera check (dev tools)
    try { const viewer = await session.requestReferenceSpace('viewer'); const hs = await session.requestHitTestSource({ space: viewer }); if (x.ended) hs.cancel?.(); else x.hitSource = hs; } catch (e) { /* no floor finding: we place the Uni ahead of you after a moment */ }
  }
  /* end AR+ and wait for it to really end (at most 1.5 s), so the normal camera and stage are back after it */
  stopAR() {
    const x = this.xr; if (!x?.session) return Promise.resolve();
    return new Promise((res) => {
      if (x.ended) return res();
      const t = setTimeout(res, 1500); x.session.addEventListener('end', () => { clearTimeout(t); setTimeout(res, 0); }, { once: true });
      x.session.end().catch(() => { clearTimeout(t); res(); });
    });
  }
  /* the normal (not AR+) view, the same every time: stage at the start, Uni shown, camera where it should be.
     AR+ moves this.cam to the phone's pose and changes its lens, so it is put back here (or by the painted scene) */
  resetView() {
    if (Gfx.xrOn) return;
    this.resetStage(); if (this.uni) { this.uni.root.visible = true; this.uni.root.scale.setScalar(1); }
    this.cam.up.set(0, 1, 0); this.cam.zoom = 1; const r = screenRect(); if (r.width > 0 && r.height > 0) this.cam.aspect = r.width / r.height;
    if (this.back.on) { this.back._asp = null; this.back.place(0); }
    else { this.cam.position.set(0, 1.5, 0); this.cam.lookAt(0, 1, -7); this.cam.fov = 55; }
    if (Gfx.cam === this.cam) Gfx.fit(); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
  }
  /* put the stage so the Uni's spot (stage 0,0,-7) is at `spot` on the real floor, facing you */
  placeAt(spot) {
    const k = (typeof TUNING !== 'undefined' && TUNING.ar?.scale) || .28, cam = this.camWorld();
    const flat = new THREE.Vector3(spot.x - cam.x, 0, spot.z - cam.z); let dist = flat.length();
    const near = TUNING?.ar?.minDistance ?? 1.3, far = TUNING?.ar?.maxDistance ?? 4.5;
    if (dist < 1e-3) flat.set(0, 0, -1), dist = 1;
    flat.normalize(); const dc = Math.min(far, Math.max(near, dist));
    const at = new THREE.Vector3(cam.x + flat.x * dc, spot.y, cam.z + flat.z * dc);
    this.stage.scale.setScalar(k); this.stage.rotation.set(0, Math.atan2(-flat.x, -flat.z), 0);
    this.stage.position.copy(at).sub(new THREE.Vector3(0, 0, -7 * k).applyEuler(this.stage.rotation));
    this.stage.updateMatrixWorld(true);
    this.xr.placed = true; this.reticle.visible = false; if (this.uni) this.uni.root.visible = true;
    this.sparks.burst(new THREE.Vector3(0, 1, -7), '#ffffff', 40, 5, .8);
    this.xr.onPlaced?.();
  }
  frame(dt, raw) {
    this.t += dt; if (!this.xr) { this.back.frame(dt, raw); sceneScreen(this.back); } this.light.check(); if (this.light.real && this.uni) SceneLight.cast(this.uni.model);
    this.sparks.step(dt); if (this.uni?.halo) this.uni.halo.userData.spin(this.t, 1.9, 2.2); if (this.uni?.aura) this.uni.aura.userData.tick(this.t);
    const x = this.xr; if (!x || x.placed) return;
    x.since += dt; const fr = Gfx.r.xr.getFrame(), ref = Gfx.r.xr.getReferenceSpace();
    const hits = fr && x.hitSource ? fr.getHitTestResults(x.hitSource) : [];
    const pose = hits.length ? hits[0].getPose(ref) : null;
    if (pose) {
      this.reticle.visible = true; this.reticle.matrix.fromArray(pose.transform.matrix); x.steady += dt;
      if (x.steady > ((TUNING?.ar?.settleTime) ?? .7)) this.placeAt(new THREE.Vector3().setFromMatrixPosition(this.reticle.matrix));
    } else {
      this.reticle.visible = false; x.steady = 0;
      if (x.since > ((TUNING?.ar?.giveUpAfter) ?? 7)) { const cam = this.camWorld(), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(this.liveCam().matrixWorld)); fwd.y = 0; fwd.normalize(); this.placeAt(cam.clone().addScaledVector(fwd, 2.2).setY(cam.y - 1.35)); }
    }
  }
}
