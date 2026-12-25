/* =====================================================================
   UNIS 3D — BATTLE AND CATCH SCENES
   The scenery behind the Unis. Settings: js/battle-scenes-data.js.
   Guide: docs/BATTLE-SCENES.md

   How it works: each scene is painted from the exact camera position the
   game uses, so the ground, the platforms and the shadows line up with the
   3D Unis standing on them. One full-screen shape draws everything (sky,
   moon, clouds, the painted scene, its flickering lamps, wind, water and
   mist), then one draw call for the particles and one for the birds: three
   draw calls in all, whatever is in the picture.
   A third small picture says how near everything is, so a slow drift of the
   camera moves near things more than far ones.
   ===================================================================== */
import * as THREE from 'three';
import { BATTLE_SCENES, SCENE_SETTINGS as SET, SCENE_VIEWS } from './battle-scenes-data.js?v=20261225.0231';

const rgb = (h) => { const c = new THREE.Color(h); c.convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };   // the shader works in plain screen colours
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
function merged(a, b) { if (!b) return a; const o = { ...a }; for (const k in b) o[k] = isObj(b[k]) && isObj(a?.[k]) ? merged(a[k], b[k]) : b[k]; return o; }
/* a land's settings with the leader or boss changes laid over them */
export function sceneSettings(land, variant) { const S = BATTLE_SCENES[land]; return S ? merged(S, S[variant]) : null; }
export const hasScene = (land) => !!(SET.on && BATTLE_SCENES[land]);

/* ---------- full or light version ---------- */
const Q = { light: SET.quality === 'light', slow: 0 };
try { if (SET.quality === 'auto' && (localStorage.getItem('epic-scenes') === 'light')) Q.light = true; } catch (e) { /* no storage */ }
export const sceneQuality = () => (Q.light ? 'light' : 'full');
const listeners = new Set();
export function setSceneQuality(q, remember = true) { Q.light = q === 'light'; if (remember) try { localStorage.setItem('epic-scenes', q); } catch (e) { } for (const f of listeners) f(); }
/* called every frame of a battle or catch with the real time since the last frame */
function measure(raw) {
  if (SET.quality !== 'auto' || Q.light || !(raw > 0) || raw > .5) return;
  const A = SET.autoLight || {}; Q.avg = Q.avg ? Q.avg * .95 + raw * .05 : raw;
  Q.slow = Q.avg > 1 / (A.belowFps || 34) ? Q.slow + raw : 0;
  if (Q.slow > (A.forSeconds || 2.5)) { setSceneQuality('light'); console.info('[scenes] light version on'); }
}

/* ---------- pictures ----------
   Decoded off the main thread where the browser can, so opening a battle doesn't stutter. */
const PICS = new Map();   // name -> { p, tex, land, used }
let useBitmap = null;
async function loadTexture(url, premultiply) {
  if (useBitmap === null) useBitmap = typeof createImageBitmap === 'function' && typeof fetch === 'function';
  if (useBitmap) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    const blob = await r.blob();
    try {
      const bmp = await createImageBitmap(blob, { premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
      return dress(new THREE.Texture(bmp), false);
    } catch (e) { useBitmap = false; }
  }
  const t = await new THREE.TextureLoader().loadAsync(url); return dress(t, premultiply);
}
function dress(t, premultiply) { t.flipY = false; t.premultiplyAlpha = premultiply; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
function picture(name, land, retry) {
  let e = PICS.get(name);
  if (!e || (e.failed && retry)) {
    const one = (s, pm) => loadTexture(SET.folder + name + s + '.webp', pm).catch((err) => { if (!s) throw err; return null; });   // the glow and data pictures are optional
    e = { land, used: 0, tex: null, failed: false };
    e.p = Promise.all([one('', true), one('_glow', false), one('_data', false)]).then((t) => { if (e.dead) { t.forEach((x) => x?.dispose()); return null; } e.tex = t; return t; }).catch((err) => { e.failed = true; console.warn('[scenes]', String(err?.message || err)); return null; });
    PICS.set(name, e);
  }
  e.used = performance.now(); return e;
}
/* forget the lands used longest ago */
function tidy(keep) {
  const when = new Map(); for (const e of PICS.values()) when.set(e.land, Math.max(when.get(e.land) || 0, e.used));
  const drop = [...when].sort((a, b) => b[1] - a[1]).slice(Math.max(1, SET.keepLands || 3)).map((x) => x[0]).filter((l) => l !== keep);
  for (const [k, e] of PICS) if (drop.includes(e.land)) { e.dead = true; e.tex?.forEach((t) => t?.dispose()); PICS.delete(k); }
}
/* get a land's battle and catch pictures ready (called from the map when a wild Uni is near) */
export function preloadScene(land, renderer) {
  if (!hasScene(land)) return; const P = BATTLE_SCENES[land].pictures;
  for (const k of ['battle', 'catch']) if (P[k]) {
    const e = picture(P[k], land); if (!renderer || e.warm) continue; e.warm = true;   // hand them to the graphics chip one by one, so opening the battle doesn't stutter
    e.p.then((t) => t?.forEach((x, i) => { if (x) setTimeout(() => { if (!e.dead) try { renderer.initTexture(x); } catch (err) { /* it uploads on first use instead */ } }, 120 * (i + 1) + (k === 'catch' ? 400 : 0)); }));
  }
  if (renderer && !warmed) { warmed = true; BACKS.forEach((b, i) => setTimeout(() => { try { renderer.compileAsync?.(b.scene, b.cam)?.catch?.(() => {}); } catch (e) { /* compiled on first use instead */ } }, 300 + i * 400)); }
}
let warmed = false; const BACKS = [];
/* ---------- one small texture of noise and stars, shared by every scene ---------- */
let NOISE = null;
function noiseTexture() {
  if (NOISE) return NOISE;
  const n = 256, d = new Uint8Array(n * n * 4); let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const layer = (cells) => { const g = Float32Array.from({ length: cells * cells }, rnd); return (x, y) => { const u = x / n * cells, v = y / n * cells, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (p, r) => g[(p % cells) + (r % cells) * cells]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const A = [4, 8, 16, 32, 64].map(layer), C = [6, 12, 24].map(layer), w = [.42, .27, .16, .1, .05];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = 255 * A.reduce((t, f, i) => t + f(x, y) * w[i], 0); d[k + 1] = 255 * (C[0](x, y) * .55 + C[1](x, y) * .3 + C[2](x, y) * .15); d[k + 3] = 255; }
  for (let i = 0; i < 150; i++) { const x = rnd() * n | 0, y = rnd() * n | 0, b = 90 + rnd() ** 3 * 165; for (const [a, c, m] of [[0, 0, 1], [1, 0, .32], [-1, 0, .32], [0, 1, .32], [0, -1, .32]]) { const k = (((y + c + n) % n) * n + (x + a + n) % n) * 4 + 2; d[k] = Math.max(d[k], b * m); } }
  NOISE = new THREE.DataTexture(d, n, n); NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = NOISE.minFilter = THREE.LinearFilter; NOISE.needsUpdate = true; NOISE.userData.keep = true; return NOISE;
}

const VS = `
uniform vec4 uCam;      // tan of the live camera (x, y), camera drift in picture units (z, w)
varying vec3 vR;
uniform float uShift;
void main() { vR = vec3(position.xy * uCam.xy - vec2(0., uShift), 1.); gl_Position = vec4(position.xy, 1., 1.); }`;
const FS = `
precision highp float;
varying vec3 vR;
uniform sampler2D tBase, tGlow, tData, tNoise;
uniform float uShift; uniform vec4 uCam, uDisc, uCloud, uMist, uFx;   // uDisc: x, y, size, kind   uCloud: amount, speed, stars, aurora   uMist: colour, amount   uFx: wind, glow, flicker, flash
uniform vec2 uTan, uTilt; uniform float uT, uReady, uPhone;
uniform vec3 uTop, uMid, uHor, uCloudC, uDiscC, uDiscG, uGround, uAur, uGrade;
vec4 N(vec2 p) { return texture2D(tNoise, p); }
void main() {
  vec2 uv = vR.xy / uTan * .5 + .5;
  float sy = vR.y * uTilt.x + uTilt.y;                       // height above the horizon
  // ---- the painted scene
  float near = texture2D(tData, vec2(uv.x, 1. - uv.y)).r;
  vec2 p = uv + uCam.zw * near * .125 / uTan;                // near things shift more than far ones
  #ifdef FULL
  vec3 dt = texture2D(tData, vec2(p.x, 1. - p.y)).rgb;
  float sw = N(vec2(p.x * .8 - uT * .05, p.y * .5)).g - .5;
  p += vec2(sw * 1.4 + sin(uT * 2.1 + p.x * 38. + p.y * 21.) * .16, 0.) * dt.g * uFx.x * .0046 * (.5 + near * 2.4);
  if (dt.b > .02) p.y += (N(vec2(p.x * 2.6, p.y * 9. - uT * .035)).g - .5) * dt.b * .006;
  #endif
  vec2 pf = vec2(p.x, 1. - p.y);
  vec4 b = texture2D(tBase, pf) * uReady;
  // ---- sky, only where the picture leaves room for it (saves most of the work on most of the screen)
  float e = max(0., sy) / uPhone, a = vR.x;
  vec3 sky = uHor;
  if (b.a < .996) {
  sky = mix(uHor, uMid, smoothstep(0., .55, e)); sky = mix(sky, uTop, smoothstep(.35, 1.25, e));
  if (uCloud.z > 0.) { vec2 q = vec2(a, sy) * 1.55; float s = N(q).b, tw = N(q * .37 + uT * .021).g; sky += s * s * uCloud.z * smoothstep(.15, .7, e) * (.35 + 1.3 * tw); }
  #ifdef FULL
  if (uCloud.w > 0.) { float k = N(vec2(a * .22 + uT * .004, .31)).r, w = N(vec2(a * .9 + k * .8 - uT * .012, .7)).g, h = e * 1.25 - .28 - k * .55; float c = smoothstep(0., .1, h) * exp(-max(h, 0.) * 3.2) * (.35 + w * 1.1); sky += mix(uAur, uAur.bgr, clamp(h * 1.2, 0., 1.)) * c * uCloud.w; }
  #endif
  vec2 dq = (vec2(a, sy) - uDisc.xy) / uPhone; float dl = length(dq), r = uDisc.z;
  sky += uDiscG * (exp(-dl * 2.6) * .42 + exp(-max(0., dl - r) * 9.) * .4);
  float dk = smoothstep(r, r - .012, dl);
  if (dk > 0.) { vec3 dc = uDiscC; if (uDisc.w > .5) { vec2 m = dq / r; float cr = N(m * .16 + .3).g, c2 = N(m * .45 + .1).r; dc *= .82 + .3 * smoothstep(.35, .6, cr) - .16 * smoothstep(.5, .7, c2); dc *= 1. - .22 * smoothstep(.4, 1., dl / r); } sky = mix(sky, dc, dk); }
  if (uCloud.x > 0.) {                                       // flat cloud layer in perspective, lit from the sun or moon side
    vec2 cp = vec2(a, 1.) / (sy + .2) * vec2(.2, .32) + vec2(uT * .0042 * uCloud.y, uT * .001 * uCloud.y);
    float c = N(cp).r * .62 + N(cp * 2.3 + uT * .0016 * uCloud.y).g * .38, l = N(cp + normalize(uDisc.xy - vec2(a, sy) + .001) * vec2(.012, -.02)).r;
    float m = smoothstep(.62 - uCloud.x * .3, .8 - uCloud.x * .2, c) * smoothstep(-.02, .22, e);
    vec3 cc = mix(uCloudC * .62, uCloudC, clamp(.5 + (c - l) * 3.2, 0., 1.)) + uDiscG * exp(-dl * 2.2) * .35; sky = mix(sky, cc, m * .82);
  }
  }
  vec3 col = sky * (1. - b.a) + b.rgb;
  float gr = smoothstep(.004, -.012, sy) * (1. - uReady); col = mix(col, mix(uHor, uGround, smoothstep(0., -.12, sy)), gr);   // before the picture is there: plain ground
  float fl = 1.;
  #ifdef FULL
  if (dt.b > .02) col += uDiscG * dt.b * smoothstep(.62, .8, N(vec2(p.x * 7., p.y * 26. - uT * .05)).r) * .55;
  fl = 1. - uFx.z * (N(p * 2.3 + vec2(uT * .31, uT * .19)).r * 1.5 - .25);
  #endif
  col = 1. - (1. - min(col, 1.)) * (1. - min(texture2D(tGlow, pf).rgb * uFx.y * fl * uReady, 1.));
  #ifdef FULL
  if (uMist.w > 0.) { float dist = 4. / max(near, .02), z = smoothstep(9., 34., dist) * exp(-max(0., sy) * 16.) * step(.01, b.a); float m = N(vec2(a * .55 + uT * .008, sy * 2.6 + uT * .003)).r * .65 + N(vec2(a * 1.4 - uT * .013, sy * 5.)).g * .35; col = mix(col, uMist.rgb, z * uMist.w * smoothstep(.28, .72, m)); }
  #endif
  col *= uGrade; col += uFx.w * (vec3(.32, .3, .42) * (1. - b.a * .55));
  vec2 vq = (vR.xy + vec2(0., uShift)) / uCam.xy; col *= 1. - .16 * smoothstep(.75, 1.5, length(vq));   // a light vignette keeps the eye on the Unis
  gl_FragColor = vec4(col, 1.);
}`;

/* ---------- particles: moved entirely on the graphics chip ---------- */
const PKIND = { dot: 0, spark: 1, star: 1, petal: 2, leaf: 2, ember: 0, square: 3, bubble: 4, snow: 0 };
const PVS = `
attribute vec4 seed; attribute vec3 tint; uniform float uT, uSize, uSpeed, uRise, uPx, uTw, uAll; uniform vec3 uBox, uOrg; varying vec3 vC; varying float vA, vRot;
void main() {
  vec3 p = seed.xyz * uBox; p.y += uT * uRise * (.6 + seed.w); p.x += uT * uSpeed * (.4 + seed.w * .8);
  p += vec3(sin(uT * .7 * uAll + seed.w * 40.), sin(uT * .9 + seed.x * 50.) * .6, cos(uT * .6 + seed.y * 40.)) * .35;
  p = mod(p, uBox); vec3 k = p / uBox; p += uOrg;
  vA = smoothstep(0., .12, k.y) * smoothstep(1., .8, k.y) * smoothstep(0., .08, k.x) * smoothstep(1., .92, k.x); vA *= mix(1., .35 + .65 * (.5 + .5 * sin(uT * (1.5 + seed.w * 2.5) + seed.x * 60.)), uTw);
  vC = tint; vRot = uT * (seed.w - .5) * 2.4 + seed.x * 6.3; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, uSize * (.6 + seed.w * .8) * uPx / -mv.z);
}`;
const PFS = `
precision mediump float; varying vec3 vC; varying float vA, vRot; uniform float uKind, uGlow;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float c = cos(vRot), s = sin(vRot); vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c); float d = length(q), a; vec3 col = vC;
  if (uKind < .5) { a = exp(-d * d * 3.2) - .04; col += exp(-d * d * 18.) * .8; }
  else if (uKind < 1.5) { a = clamp(.09 / (abs(q.x) * abs(q.y) * 14. + .06) - .28, 0., 1.) * smoothstep(1., .2, d); col += .3 * a; }
  else if (uKind < 2.5) { vec2 e = vec2(r.x * 1.05, r.y * (1.9 + sin(vRot * 1.7) * .9)); a = smoothstep(1., .86, length(e) + r.x * .12); col *= .86 + .28 * step(0., r.y); }
  else if (uKind < 3.5) { vec2 e = abs(r); a = step(max(e.x, e.y), .62); col *= .85 + .3 * step(r.x + r.y, 0.); }
  else { a = smoothstep(1., .93, d) * (.12 + .75 * smoothstep(.72, .96, d)) + smoothstep(.24, .1, length(q - vec2(-.38, -.42))) * .8; }
  if (a * vA < .01) discard; gl_FragColor = vec4(col, a * vA);
}`;

/* ---------- birds, bats and far-off wyverns: two flapping wings each ---------- */
const BVS = `
attribute vec4 seed; attribute vec2 wing; uniform float uT, uKindB; uniform vec3 uC0, uR, uF; uniform float uS, uTop; varying float vSh;
void main() {
  float sp = (.25 + seed.z * .3) * (uKindB > 1.5 ? .55 : 1.), a = uT * sp * .55 + seed.x * 6.283, w = 5. + seed.y * 9.;
  vec3 c = uC0 + uR * ((seed.x - .5) * 13. + sin(a) * w) + uF * cos(a) * w * .6 + vec3(0., uTop * (.6 + seed.w * .36) + sin(a * 2.3) * .8, 0.);
  float dir = cos(a); vec3 side = normalize(uR + vec3(0., dir * .22, 0.) + uF * dir * .35), d = normalize(uF * .8 + vec3(0., .55, 0.) + uR * dir * .7);   // drawn mostly face on, so the wings read at a distance
  float glide = smoothstep(-.2, .5, sin(uT * .6 + seed.w * 20.)); float fl = sin(uT * (uKindB > 1.5 ? 4. : uKindB > .5 ? 13. : 8.) + seed.x * 40.) * mix(.95, .25, glide) + .15;
  float s = uS * (.7 + seed.y * .6), ax = abs(wing.x); vec3 p = c + (d * wing.y + side * wing.x * cos(fl) + vec3(0., 1., 0.) * ax * sin(fl) * step(.05, ax)) * s;
  vSh = ax; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const BFS = `precision mediump float; uniform vec3 uCol; varying float vSh; void main() { gl_FragColor = vec4(uCol * (1. + vSh * .25), .9); }`;
/* wing outlines, right side only (x = out along the wing, y = forwards) */
const WINGS = {
  bird: [[[0, .16], [.55, .2], [0, -.12]], [[.55, .2], [1.15, -.1], [0, -.12]], [[0, .42], [.09, .1], [0, -.5]]],
  bat: [[[0, .16], [.5, .34], [.34, -.12]], [[0, .16], [.34, -.12], [0, -.16]], [[.5, .34], [1.1, .02], [.72, -.1]], [[.5, .34], [.72, -.1], [.34, -.12]], [[0, .3], [.1, .16], [0, -.3]]],
  wyvern: [[[0, .12], [.5, .3], [.38, -.22]], [[0, .12], [.38, -.22], [0, -.2]], [[.5, .3], [1.3, -.1], [.86, -.22]], [[.5, .3], [.86, -.22], [.38, -.22]], [[0, .95], [.09, .1], [0, -.3]], [[0, -.2], [.06, -.3], [0, -1.15]], [[0, 1.05], [.1, .86], [0, .78]]],
};

const deg = Math.PI / 180;
export class SceneBackdrop {
  /* scene: the THREE scene; view: 'battle' or 'catch'; cam: the camera it moves */
  constructor(scene, view, cam) {
    this.scene = scene; this.viewId = view; this.V = SCENE_VIEWS[view]; this.cam = cam; this.t = Math.random() * 50; this.ready = 0; this.land = null; this.show = this.V.show; this.showGoal = this.V.show;
    const V = this.V; this.pos = new THREE.Vector3(...V.pos); this.lookAt = new THREE.Vector3(...V.look);
    const d = this.lookAt.clone().sub(this.pos).normalize(); this.pitch = Math.asin(d.y); this.fwd = d.clone().setY(0).normalize(); this.right = new THREE.Vector3(-this.fwd.z, 0, this.fwd.x); this.up = new THREE.Vector3().crossVectors(this.right, d); this.dir = d; this.shift = this.shiftGoal = 0;
    const ty = Math.tan(V.fov / 2 * deg), top = Math.tan(this.pitch + V.show / 2 * deg);   // top: how high above the horizon a phone sees
    const v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });
    this.u = { uCam: v4(), uDisc: v4(), uCloud: v4(), uMist: v4(), uFx: v4(), uTan: { value: new THREE.Vector2(ty * V.aspect, ty) }, uTilt: { value: new THREE.Vector2(1, Math.tan(this.pitch)) }, uShift: { value: 0 }, uT: { value: 0 }, uReady: { value: 0 }, uPhone: { value: top }, uTop: v3(), uMid: v3(), uHor: v3(), uCloudC: v3(), uDiscC: v3(), uDiscG: v3(), uGround: v3(), uAur: v3(), uGrade: { value: new THREE.Vector3(1, 1, 1) }, tBase: { value: null }, tGlow: { value: null }, tData: { value: null }, tNoise: { value: noiseTexture() } };
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, defines: Q.light ? {} : { FULL: 1 } });
    this.quad = new THREE.Mesh(tri, this.mat); this.quad.frustumCulled = false; this.quad.renderOrder = -1000; this.quad.visible = false; scene.add(this.quad);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.black.needsUpdate = true;
    this.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;   // the phone asks for less motion
    BACKS.push(this); this.off = new THREE.Vector3(); listeners.add(this._q = () => this.requality());
  }
  get on() { return this.quad.visible; }
  /* put up a land's scene. variant: '', 'leader' or 'boss'. returns its settings (null: no scene for this land) */
  set(land, variant = '', groundColour) {
    const now = land + '|' + variant; if (this.S && this.now === now && this.fx) return this.S;   // the next Uni steps in: the scene just goes on
    this.now = now; const S = hasScene(land) ? sceneSettings(land, variant) : null; this.S = S; this.quad.visible = !!S;
    if (this.fx) { this.scene.remove(this.fx.root); this.fx.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.fx = null; }
    if (!S) { this.land = null; return null; }
    const u = this.u, K = S.sky, D = K.disc || {}, top = u.uPhone.value, side = this.viewId === 'catch' ? .26 : .27;
    u.uTop.value = rgb(K.top); u.uMid.value = rgb(K.middle); u.uHor.value = rgb(K.horizon); u.uCloudC.value = rgb(K.cloudColour || '#ffffff'); u.uAur.value = rgb(K.auroraColour || '#7affc0'); u.uGround.value = rgb(S.ground || groundColour || '#506050');
    u.uCloud.value.set(K.clouds || 0, K.cloudSpeed ?? 1, K.stars || 0, K.aurora || 0);
    const at = (this.viewId === 'catch' && D.atCatch) || D.at || [.5, .6]; this.discY = at[1]; u.uDisc.value.set(at[0] * side, at[1] * top, D.kind ? D.size || .15 : 0, D.kind === 'moon' ? 1 : 0); u.uDiscC.value = rgb(D.colour || '#ffffff'); u.uDiscG.value = D.kind ? rgb(D.glow || D.colour || '#ffffff').multiplyScalar(D.glowSize ?? 1) : new THREE.Vector3();
    const M = S.mist || {}, G = S.glow || {}, mc = rgb(M.colour || '#ffffff'); u.uMist.value.set(mc.x, mc.y, mc.z, M.amount || 0); this.glow = G.strength ?? 1; u.uFx.value.set(this.still ? 0 : S.wind || 0, this.glow, this.still ? 0 : G.flicker || 0, 0);
    const g = S.grade; u.uGrade.value.copy(g ? rgb(g) : new THREE.Vector3(1, 1, 1));
    const P = S.pictures, name = (this.viewId === 'catch' ? P.catch : (variant && P[variant]) || P.battle), key = name;
    if (key !== this.key) { this.key = key; this.ready = 0; u.tBase.value = u.tGlow.value = u.tData.value = this.black; }
    this.land = land; const show = (e, again) => e.p.then((t) => { if (this.key !== key) return; if (!t) { if (again) this.fallBack(P, land, key); return; } u.tBase.value = t[0]; u.tGlow.value = t[1] || this.black; u.tData.value = t[2] || this.black; });
    show(picture(name, land, true), true); tidy(land); this.makeFx(S); this.nextFlash = this.t + 3; this.place(0); return S;
  }
  /* a special version that can't be loaded: use the land's normal battle picture */
  fallBack(P, land, key) { if (this.viewId === 'catch' || !P.battle || key === P.battle) return; const e = picture(P.battle, land, true); e.p.then((t) => { if (t && this.key === key) { const u = this.u; u.tBase.value = t[0]; u.tGlow.value = t[1] || this.black; u.tData.value = t[2] || this.black; } }); }
  requality() { this.mat.defines = Q.light ? {} : { FULL: 1 }; this.mat.needsUpdate = true; if (this.S) { const k = this.fx; if (k) { this.scene.remove(k.root); k.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.fx = null; } this.makeFx(this.S); } }
  makeFx(S) {
    const root = new THREE.Group(); this.fx = { root, mats: [] }; const P = S.particles, Bd = S.birds, V = this.V;
    if (P && P.count > 0) {
      const n = Math.max(1, Math.round(P.count * (Q.light ? SET.light?.particles ?? .4 : 1))), sd = new Float32Array(n * 4), tn = new Float32Array(n * 3), cs = (P.colours || ['#ffffff']).map(rgb);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) sd[i * 4 + k] = Math.random(); const c = cs[i % cs.length]; tn.set([c.x, c.y, c.z], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(sd, 4)); g.setAttribute('tint', new THREE.BufferAttribute(tn, 3));
      const b = P.box || (this.viewId === 'catch' ? [9, 5.5, 10] : [13, 5.5, 14]), o = this.pos.clone().addScaledVector(this.fwd, 2.2 + b[2] / 2), glow = P.glow ?? ['dot', 'spark', 'star', 'ember'].includes(P.kind);
      const m = new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: this.u.uT, uSize: { value: P.size || .15 }, uSpeed: { value: P.speed || 0 }, uRise: { value: P.rise || 0 }, uPx: { value: 500 }, uTw: { value: P.kind === 'square' || P.kind === 'petal' || P.kind === 'leaf' || P.kind === 'bubble' || P.kind === 'snow' ? 0 : 1 }, uAll: { value: 1 }, uBox: { value: new THREE.Vector3(...b) }, uOrg: { value: new THREE.Vector3(o.x - b[0] / 2, .05, o.z - b[2] / 2) }, uKind: { value: PKIND[P.kind] ?? 0 }, uGlow: { value: glow ? 1 : 0 } } });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; root.add(pts); this.fx.pts = pts;
    }
    if (Bd && Bd.count > 0) {
      const tris = WINGS[Bd.kind] || WINGS.bird, n = Bd.count, w = [], sd = [];
      for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random(), Math.random()]; for (const f of [1, -1]) for (const t of tris) for (const [x, y] of t) { w.push(x * f, y); sd.push(...s); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(w.length / 2 * 3), 3)); g.setAttribute('wing', new THREE.BufferAttribute(new Float32Array(w), 2)); g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(sd), 4));
      const D = Bd.distance || 30, c0 = this.pos.clone().addScaledVector(this.fwd, D), m = new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: BFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.u.uT, uKindB: { value: Bd.kind === 'wyvern' ? 2 : Bd.kind === 'bat' ? 1 : 0 }, uC0: { value: c0 }, uR: { value: this.right }, uF: { value: this.fwd }, uS: { value: Bd.size || .5 }, uTop: { value: this.u.uPhone.value * D }, uCol: { value: rgb(Bd.colour || '#ffffff') } } });
      const b = new THREE.Mesh(g, m); b.frustumCulled = false; b.renderOrder = -900; root.add(b);
    }
    this.scene.add(root);
  }
  /* zoom: a big Uni needs a wider shot (degrees; kept inside the picture) */
  wide(k) { this.showGoal = Math.min(this.V.showMax, this.V.show * k); }
  /* put the camera in its place. The picture and the 3D always agree, whatever the screen's shape */
  place(dt) {
    const V = this.V, c = this.cam, asp = c.aspect || 1; this.show += (this.showGoal - this.show) * Math.min(1, dt * 3 || 1);
    let ty = Math.tan(this.show / 2 * deg); const maxX = this.u.uTan.value.x * 1.02; if (ty * asp > maxX) ty = Math.max(maxX / asp, Math.tan(V.show * .36 * deg));   // very wide screens: come closer
    const k = this.still || Q.light ? 0 : SET.cameraDrift, sx = Math.sin(this.t * .31) * k, sy = Math.sin(this.t * .23 + 1) * k * .35;
    this.off.copy(this.right).multiplyScalar(sx).addScaledVector(this.up, sy); c.position.copy(this.pos).add(this.off);
    if (!this._q0) { c.position.copy(this.pos); c.lookAt(this.lookAt); this._q0 = c.quaternion.clone(); c.position.add(this.off); } c.quaternion.copy(this._q0);
    const fov = 2 * Math.atan(ty) / deg; if (Math.abs(fov - c.fov) > .001 || this._asp !== asp) { this._asp = asp; c.fov = fov; c.updateProjectionMatrix(); }
    const sh = Math.max(0, Math.min(this.shift += (this.shiftGoal - this.shift) * Math.min(1, dt * 6), this.shiftMax(ty)));   // move the whole view up (see BattleView.layout)
    if (this.viewId === 'battle' && (sh || c.view?.enabled)) { const oy = sh / (2 * ty); if (!c.view?.enabled || c.view.fullWidth !== asp || Math.abs(c.view.offsetY - oy) > 1e-5) c.setViewOffset(asp, 1, 0, oy, asp, 1);   // (setViewOffset also sets the camera's aspect)
      this.u.uDisc.value.y = this.discY * (this.u.uPhone.value - sh); }
    this.u.uShift.value = sh; this.ty = ty; this.u.uCam.value.set(ty * asp, ty, sx, sy);
    c.updateMatrixWorld();   // the game works out coin and Uni positions from this camera before the next frame is drawn
  }
  frame(dt, raw = dt) {
    this.t += dt; if (!this.on) return; measure(raw); const u = this.u; u.uT.value = this.t;
    if (u.tBase.value && u.tBase.value !== this.black && this.ready < 1) this.ready = Math.min(1, this.ready + dt / (SET.fadeIn || .01)); u.uReady.value = this.ready * this.ready * (3 - 2 * this.ready);
    if (this.S.lightning && !this.still) { if (this.t > this.nextFlash) { this.flash = 1; this.nextFlash = this.t + (3 + Math.random() * 6) / this.S.lightning * .6; } this.flash = Math.max(0, (this.flash || 0) - dt * 2.6); u.uFx.value.w = this.flash * this.flash * (.6 + .4 * Math.sin(this.t * 60)); }
    this.place(dt);
  }
  /* how far the view can move up before the painted picture ends */
  shiftMax(ty = this.ty) { return Math.max(0, this.u.uTan.value.y * .985 - ty); }
  /* the ground under a spot on the screen (x, y from 0 to 1, y down), for a view moved up by `shift`: { at, far } */
  ground(x, y, shift = this.shiftGoal) {
    const c = this.cam, ty = this.ty, t = (1 - 2 * y) * ty - shift, d = this.dir.clone().addScaledVector(this.right, (2 * x - 1) * ty * (c.aspect || 1)).addScaledVector(this.up, t), far = this.pos.y / Math.max(.02, -d.y);
    return { at: this.pos.clone().addScaledVector(d, far).setY(0), far };
  }
  /* where a point shows on the screen (0 to 1), and how far away it is */
  onScreen(p, shift = this.shiftGoal) { const v = p.clone().sub(this.pos), far = v.dot(this.dir), ty = this.ty; return { x: (v.dot(this.right) / far / ty / (this.cam.aspect || 1) + 1) / 2, y: (1 - (v.dot(this.up) / far + shift) / ty) / 2, far }; }
  /* a model's outline as the camera sees it, in units around the spot it stands on: { lo, hi, bottom, top } */
  outline(root, base) {
    root.updateWorldMatrix(true, false); root.updateMatrixWorld(true); const v = new THREE.Vector3(), b = base.clone().sub(this.pos), f0 = b.dot(this.fwd), x0 = b.dot(this.right); let lo = Infinity, hi = -Infinity, bottom = Infinity, top = -Infinity;
    root.traverse((o) => {
      if (!o.isMesh || !o.visible || o.material?.transparent || o.material?.side === THREE.BackSide || !o.getVertexPosition) return;
      const n = o.geometry.attributes.position.count, k = Math.max(1, Math.floor(n / 500));
      for (let i = 0; i < n; i += k) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).sub(this.pos); const f = v.dot(this.fwd); if (f < .5) continue; const q = f0 / f, x = v.dot(this.right) * q - x0, y = v.y * q + this.pos.y; lo = Math.min(lo, x); hi = Math.max(hi, x); bottom = Math.min(bottom, y); top = Math.max(top, y); }
    });
    return hi > lo ? { lo, hi, bottom, top } : null;
  }
  /* pixels a 1-unit thing covers at distance 1: keeps particles the same size on every screen */
  sized(h) { const m = this.fx?.pts?.material; if (m) m.uniforms.uPx.value = h / 2 / this.u.uCam.value.y; }
  dispose() { listeners.delete(this._q); }
}

/* ---------- light and shadows for the Unis ---------- */
export class SceneLight {
  constructor(scene, view, base) {
    this.base = base; this.scene = scene; this.hemi = new THREE.HemisphereLight(0xffffff, 0x887799, base.hemi); this.key = new THREE.DirectionalLight(0xffffff, base.key); this.key.position.set(...base.at);
    this.rim = new THREE.DirectionalLight(0xffffff, 0); this.rim.position.set(-3, 5, -9); scene.add(this.hemi, this.key, this.rim); this.key.target.position.set(0, 0, base.z || 0); scene.add(this.key.target);
    const s = this.key.shadow; s.mapSize.set(1024, 1024); const c = s.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.near = 1; c.far = 40; s.radius = 3; s.bias = -.002;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0 })); this.floor.position.set(0, .012, base.z || 0); this.floor.receiveShadow = true; this.floor.visible = false; this.floor.renderOrder = -2; scene.add(this.floor);
    this.view = view;
  }
  set(S, renderer) {
    const L = S?.light, b = this.base; this.hemi.color.set(L?.sky || '#ffffff'); this.hemi.groundColor.set(L?.ground || b.ground); this.hemi.intensity = L?.power ?? b.hemi;
    this.key.color.set(L?.key || '#ffffff'); this.key.intensity = L?.keyPower ?? b.key; const d = L?.keyFrom || b.at; this.key.position.set(d[0], d[1], d[2]).multiplyScalar(1.6).add(this.key.target.position); this.rim.color.set(L?.rim || '#ffffff'); this.rim.intensity = L ? L.rimPower || 0 : 0;
    const real = !!S && !Q.light && !!renderer?.capabilities; if (real) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
    this.key.castShadow = real; this.floor.visible = real; this.floor.material.color.set(S?.shadow?.colour || '#000000'); this.floor.material.opacity = S?.shadow?.strength ?? .4; this.real = real; return real;
  }
  /* the light version, or no scene: only the soft blob under each Uni */
  check() { if (this.real && Q.light) { this.real = this.key.castShadow = this.floor.visible = false; } }
  /* a Uni's parts throw shadows (its ink outline doesn't) */
  static cast(model) { const g = model.userData.gl || model; if (model.userData.casts === g) return; model.userData.casts = g; model.traverse((o) => { if (o.isMesh && !(o.material?.side === THREE.BackSide) && !o.material?.transparent) o.castShadow = true; }); }
}
