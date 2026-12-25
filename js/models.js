/* =====================================================================
   UNIS 3D — MODELS
   Every 3D model in the game is built here from simple shapes, using the
   same parts list as data.js (body, ears, horns, wings, tail, top,
   pattern, mouth, eyes, extras). Toon shading + ink outlines give the
   cartoon look.

   REAL MODELS (glTF / .glb) — see docs/MODELS.md
   tools/unis/make_unis.py makes models/unis/<id>.glb from js/uni-shapes.js for every Uni,
   the player and the chests and lists them in js/model-manifest.js; the
   game loads them lazily and keeps the procedural model as a fallback.
   To use a hand-made file instead, point a Uni at it in data.js
       { id: "vamplet", ..., model: "models/vamplet.glb" }
   or add it to MODEL_FILES below. Keep models about 2 units tall, feet at
   y = 0, facing +Z, clips named Idle / Walk / Attack / Hit / Happy.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MODEL_MANIFEST } from './model-manifest.js?v=20261225.0514';

/* Hand-made files that override the generated ones: { player: "models/my-player.glb", chest_gloom: "models/coffin.glb" } */
export const MODEL_FILES = {};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (c) => new THREE.Color(c);
export function mixHex(a, b, t) { return '#' + col(a).lerp(col(b), t).getHexString(); }
export function shadeHex(a, t) { return t < 0 ? mixHex(a, '#000000', -t) : mixHex(a, '#ffffff', t); }

/* ---------- shared materials ---------- */
let GRAD = null;
export function toonGradient() {
  if (GRAD) return GRAD;
  const d = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
  GRAD = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true; GRAD.userData.keep = true; return GRAD;
}
export const toonMat = (opts = {}) => new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...opts });
/* one shared outline material per width. The program cache key must include
   the width: three.js otherwise keys on onBeforeCompile's source text, which
   is the same for every width, and all outlines would share one thickness. */
const OUTLINES = new Map();
/* every shared ink-outline material, so the map style can recolour the ink
   (js/themes.js sets it just before the map draws and puts it back after) */
const INKS = new Set();
export function registerInk(m) { INKS.add(m); return m; }
export function setInkColour(hex) { for (const m of INKS) if (m.color.getHex() !== hex) m.color.setHex(hex); }
/* map props and landmarks (not Unis or the explorer) can be tinted by the map style the same way */
const TINTS = new Set();
export function registerTint(m) { TINTS.add(m); m.addEventListener?.('dispose', () => TINTS.delete(m)); return m; }
export function setModelTint(hex) { for (const m of TINTS) if (m.color.getHex() !== hex) m.color.setHex(hex); }
/* how far the ink sits behind the shape it belongs to (times the outline's width). Without it a
   smile, a seam or a badge lying on a surface gets a second thin ghost line around it. */
const INK_SINK = 1.4;
function sinkInk(vs, d) {
  return vs.replace('#include <project_vertex>', `#include <project_vertex>
 { vec4 inkP = projectionMatrix * (mvPosition - vec4(0., 0., ${d.toFixed(4)} * length(modelViewMatrix[0].xyz), 0.)); gl_Position.z = inkP.z / inkP.w * gl_Position.w; }`);
}
export function outlineMat(width = 0.035) {
  const w = width.toFixed(3); if (OUTLINES.has(w)) return OUTLINES.get(w);
  const m = registerInk(new THREE.MeshBasicMaterial({ color: 0x1e1a24, side: THREE.BackSide }));
  m.userData.w = width; m.userData.keep = true;   // shared: never disposed (see disposeTree)
  m.onBeforeCompile = (sh) => { sh.vertexShader = sinkInk(sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${w};`), width * INK_SINK); };
  m.customProgramCacheKey = () => 'ink-outline-' + w;
  OUTLINES.set(w, m); return m;
}

/* ---------- the Uni look (models from tools/unis, see docs/MODELS.md) ----------
   One shared shader paints every sculpted Uni. Each vertex carries two colours
   and how far it is from the border between them, so markings have a crisp edge
   without a texture; a baked "how much light gets here" value; and a surface
   feel (fur, scales, feathers, stone, metal ...) that draws fine detail.
   Change a number in UNI_LOOK and every Uni follows. */
export const UNI_LOOK = {
  shade: [0x6f5f8f, 0xb9aecb, 0xf3eef6, 0xffffff],   // shadow -> light tints
  steps: [.16, .42, .66],                            // where one tint turns into the next
  soft: .07,                                         // how soft those steps are
  crease: [0.42, 0.33, 0.52],                        // colour of the deepest creases (multiplied in)
  rim: 0.34,                                         // light along the edges
  detail: 1.0,                                       // strength of fur / scale / feather / stone lines
  outline: 0.02,                                     // outline thickness
  fit: {                                             // big reach: how far wings and tails may go before the whole Uni is shown smaller (never below min)
    battle: { reach: 1.6, wide: 2.1, min: .6 },
    catch: { reach: 9, wide: 1.75, min: .7 },
  },
  outlineTint: 0.34,                                 // 0 = plain ink, 1 = the Uni's own colour
};
let URAMP = null, UMAT = null, UINK = null;
function uniRamp() {
  if (URAMP) return URAMP;
  const n = 64, d = new Uint8Array(n * 4), c = UNI_LOOK.shade.map((h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]), st = UNI_LOOK.steps, w = UNI_LOOK.soft;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); let v = c[0];
    st.forEach((x, k) => { const m = Math.max(0, Math.min(1, (t - x + w) / (2 * w))), s = m * m * (3 - 2 * m); v = v.map((a, j) => a + (c[k + 1][j] - a) * s); });
    d.set([Math.round(v[0]), Math.round(v[1]), Math.round(v[2]), 255], i * 4);
  }
  URAMP = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat); URAMP.minFilter = URAMP.magFilter = THREE.LinearFilter; URAMP.colorSpace = THREE.SRGBColorSpace; URAMP.needsUpdate = true; URAMP.userData.keep = true; return URAMP;
}
const UNI_VERT_HEAD = 'attribute vec4 aC2; attribute vec3 aSurf; varying vec4 vC2; varying vec3 vSurf; varying vec3 vRest; varying vec3 vRestN; varying vec3 uUp;\n';
const UNI_FRAG_HEAD = `varying vec3 uUp; varying vec4 vC2; varying vec3 vSurf; varying vec3 vRest; varying vec3 vRestN;
float uH(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float uN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(uH(i), uH(i + vec2(1., 0.)), f.x), mix(uH(i + vec2(0., 1.)), uH(i + vec2(1., 1.)), f.x), f.y); }
/* the surface laid flat, seen from its strongest side: x across, y down the body */
vec2 uUV() { vec3 a = abs(vRestN); return a.y > max(a.x, a.z) * 1.35 ? vRest.xz : a.x > a.z ? vec2(vRest.z + 7., vRest.y) : vec2(vRest.x, vRest.y); }
float uScale(vec2 p, float s) { p *= s; float row = floor(p.y); p.x += mod(row, 2.) * .5; vec2 f = fract(p) - vec2(.5, 1.); float d = length(f * vec2(1., .92)); return smoothstep(.62, .5, d) * (.55 + .45 * smoothstep(0., .55, d)) + smoothstep(.62, .8, d) * .1; }
float uDetail(float m) {
  vec2 p = uUV();
  if (m < .5) return 0.;
  if (m < 1.5) { float a = uN(vec2(p.x * 26. + uN(p * 5.) * 3., p.y * 6.)); return smoothstep(.62, .82, a) * -.13 + smoothstep(.36, .16, a) * .09; }              // fur strokes
  if (m < 2.5) return uScale(p, 8.5) * .2 - .1;                                                                                                                      // scales
  if (m < 3.5) { float a = uScale(p, 5.5) * .17 - .085; return a + (uN(vec2(p.x * 40., p.y * 8.)) - .5) * .08; }                                                     // feathers
  if (m < 4.5) { float a = uN(p * 5.), b = abs(uN(p * 3.1 + 9.) - .5); return (a - .5) * .2 - smoothstep(.035, .0, b) * .28; }                                       // stone, with cracks
  if (m < 5.5) { float a = uN(vec2(p.x * 13. + uN(p * 2.) * 4., p.y * 1.6)); return smoothstep(.55, .75, a) * -.2 + (a - .5) * .1; }                                 // wood grain
  if (m > 7.5 && m < 8.5) { vec2 g = floor(p * 7.); return (uH(g) - .5) * .2; }                                                                                      // pixels
  if (m > 8.5 && m < 9.5) return (sin(p.x * 70.) * sin(p.y * 70.)) * .035;                                                                                           // cloth
  if (m > 9.5 && m < 10.5) return (uN(p * 9.) - .5) * .16;                                                                                                           // leaf
  if (m > 10.5 && m < 11.5) return (uN(vec2(p.x * 9., p.y * 22.)) - .5) * .12;                                                                                       // bone and horn
  if (m > 11.5 && m < 12.5) {                                                                                                                                        // the explorer's hair: strands running down from the crown
    vec3 h = vRest - vec3(0., 2., 0.); float r = length(h.xz), a = atan(h.x, h.z), u = r > .95 ? h.x * 3.2 + h.z * 2.4 : a * max(r, .25) * 3.6; u += uN(vec2(u * 1.4, h.y * 1.6)) * .55;
    float s = uN(vec2(u * 7., h.y * .9)), t = uN(vec2(u * 17., h.y * 1.4 + 5.)); return (s - .5) * .2 + smoothstep(.6, .85, t) * -.1 + smoothstep(.32, .1, t) * .08; }
  if (m > 12.5 && m < 13.5) return (uN(vRest.xz * 60. + vRest.y * 47.) - .5) * .24;                                                                                  // stubble
  if (m > 13.5 && m < 14.5) { float a = uN(vRest.xy * 21. + vRest.z * 15.), b = uN(vRest.zy * 21. - vRest.x * 15. + 4.); return (a * b - .27) * .62; }                              // tight coils
  if (m > 14.5 && m < 15.5) return 0.;                                                                                                                               // skin
  if (m > 15.5 && m < 16.5) { float a = uN(p * 24.); return smoothstep(.62, .8, a) * -.09 + (uN(p * 4.) - .5) * .1; }                                                // leather
  if (m > 16.5) { vec2 g = p * vec2(17., 21.); g.y += abs(fract(g.x) - .5) * 1.1; vec2 f = abs(fract(g) - .5); return smoothstep(.36, .5, max(f.x, f.y)) * -.13; }      // knitting
  return 0.;
}
`;
/* a phone that can't compile the surface shader gets the same colours without fur, scales and shine (scenes.js calls this) */
let UPLAIN = false;
export function plainUnis() { if (UPLAIN || !UMAT) return false; UPLAIN = true; UMAT.needsUpdate = true; return true; }
export function uniMat() {
  if (UMAT) return UMAT;
  const L = UNI_LOOK, f = (x) => (+x).toFixed(3), m = new THREE.MeshToonMaterial({ gradientMap: uniRamp(), vertexColors: true }); m.userData.keep = true;
  m.extensions = { derivatives: true };
  m.onBeforeCompile = (sh) => {
    if (UPLAIN) { sh.vertexShader = 'attribute vec4 aC2; attribute vec3 aSurf;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n if (aSurf.x < 0.) vColor = aC2.rgb;'); return; }
    sh.vertexShader = UNI_VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vC2 = aC2; vSurf = aSurf; vRest = position; vRestN = normal; uUp = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);');
    sh.fragmentShader = UNI_FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', `float uw = max(fwidth(vSurf.x) * .8, .0005), uk = smoothstep(-uw, uw, vSurf.x), uM = uk > .5 ? vSurf.z : vC2.a;
 vec3 uC = mix(vC2.rgb, vColor, uk); uC *= 1. + uDetail(floor(uM + .5)) * ${f(L.detail)}; diffuseColor.rgb *= uC;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 float uAO = smoothstep(0., 1., vSurf.y); vec3 uCr = mix(vec3(${L.crease.map(f).join(',')}), vec3(1.), uAO); if (uM > 14.5 && uM < 15.5) uCr = mix(vec3(.72, .5, .46), vec3(1.), uAO);   // skin: creases stay warm
 reflectedLight.directDiffuse *= uCr; reflectedLight.indirectDiffuse *= uCr;
 if (uM > 14.5 && uM < 15.5) { float uL = dot(reflectedLight.directDiffuse, vec3(.33)) / max(.02, dot(diffuseColor.rgb, vec3(.33))); reflectedLight.directDiffuse *= mix(vec3(1.22, .94, .86), vec3(1.), smoothstep(.12, .42, uL)); }   // and its shadows glow a little`)
      .replace('#include <opaque_fragment>', `{ vec3 uV = normalize(vViewPosition); float uF = 1. - clamp(dot(normal, uV), 0., 1.);
 float uR = smoothstep(.55, .95, uF) * (.45 + .55 * smoothstep(-.3, .6, normal.y)) * uAO; outgoingLight += (diffuseColor.rgb * .75 + .12) * uR * ${f(L.rim)};
 vec3 uHv = normalize(uV + normalize(vec3(-.35, .8, .5))); float uS = pow(clamp(dot(normal, uHv), 0., 1.), 60.);
 float uG = (uM > 6.5 && uM < 7.5) ? 1. : (uM > 5.5 && uM < 6.5) ? .8 : (uM > 1.5 && uM < 2.5) ? .22 : (uM > 7.5 && uM < 8.5) ? .3 : (uM > 10.5 && uM < 11.5) ? .25 : (uM > 15.5 && uM < 16.5) ? .3 : 0.;
 outgoingLight += smoothstep(.35, .6, uS) * uG * .75;
 if (uM > 5.5 && uM < 6.5) outgoingLight *= .82 + .4 * smoothstep(.1, .9, uN(vec2(normal.y * 4. + normal.x * 2., 3.)));
 if (uM > 6.5 && uM < 7.5) outgoingLight += diffuseColor.rgb * uF * uF * .5;
 if (uM > 11.5 && uM < 12.5) {                                    // a band of light round the hair
  vec3 uT = normalize(uUp - normal * dot(uUp, normal) + 1e-4), uHh = normalize(uV + normalize(uUp * 1.15 + uV * .55)); float uTH = dot(uT, uHh) + uDetail(12.) * .55, uB = pow(sqrt(max(0., 1. - uTH * uTH)), 26.);
  outgoingLight += (diffuseColor.rgb * 1.1 + .018) * smoothstep(.45, .8, uB) * clamp(dot(normal, uV) * 1.6 - .25, 0., 1.) * uAO * .42; } }
 #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (UPLAIN ? 'uni-plain' : 'uni-look-2');
  UMAT = m; return m;
}
/* the thin outline of a sculpted Uni: ink tinted with the colour it runs along */
export function uniOutline() {
  if (UINK) return UINK;
  const m = registerInk(new THREE.MeshBasicMaterial({ color: 0x1e1a24, side: THREE.BackSide })); m.userData.keep = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 color; attribute vec4 aC2; attribute vec3 aSurf; varying vec3 vInk;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${UNI_LOOK.outline.toFixed(4)}; vInk = aSurf.x > 0. ? color : aC2.rgb;`);
    sh.vertexShader = sinkInk(sh.vertexShader, UNI_LOOK.outline * INK_SINK);
    sh.fragmentShader = 'varying vec3 vInk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vInk * .3, ${UNI_LOOK.outlineTint.toFixed(3)});`);
  };
  m.customProgramCacheKey = () => 'uni-ink-1';
  UINK = m; return m;
}

/* ---------- freeing GPU memory ----------
   disposeTree(obj) frees the geometries, materials and textures of a model
   that has left the scene for good (wild Unis that despawn, old battle
   models, the map when it's rebuilt). Anything shared between models is
   marked userData.keep = true and left alone: loaded .glb geometry, the
   recoloured palettes, shared textures and the outline materials. */
export function keepAll(root) {
  root?.traverse?.((o) => {
    if (o.geometry) o.geometry.userData.keep = true;
    for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k]) m[k].userData.keep = true;
  });
}
export function disposeTree(root) {
  root?.traverse?.((o) => {
    if (o.geometry && !o.isSprite && !o.geometry.userData?.keep) o.geometry.dispose();   // sprites share one geometry
    for (const m of [].concat(o.material || [])) {
      if (!m || m.userData?.keep) continue;
      for (const k of ['map', 'gradientMap', 'normalMap', 'emissiveMap']) if (m[k] && !m[k].userData?.keep) m[k].dispose();
      m.dispose();
    }
  });
}

/* ---------- geometry helpers: every part is painted and placed, then merged ---------- */
function paint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const cc = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.clearGroups(); return g;
}
function place(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), V(...(Array.isArray(s) ? s : [s, s, s])));
  return g.applyMatrix4(m);
}
const sph = (r = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
const cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
const tor = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 20, arc);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const shapeGeo = (pts, depth = 0.04) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); };
function merge(list) { return list.length ? mergeGeometries(list, false) : null; }
/* mirror a list of painted geometries across x */
function mirrored(list) { return list.flatMap((g) => { const m = g.clone(); m.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const p = m.attributes.position.array, nn = m.attributes.normal.array; for (let i = 0; i < p.length; i += 9) { for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; const u = nn[i + 3 + k]; nn[i + 3 + k] = nn[i + 6 + k]; nn[i + 6 + k] = u; } } const c = m.attributes.color.array; for (let i = 0; i < c.length; i += 9) for (let k = 0; k < 3; k++) { const t = c[i + 3 + k]; c[i + 3 + k] = c[i + 6 + k]; c[i + 6 + k] = t; } return [g, m]; }); }

/* ---------- body shapes ---------- */
const BODY = {
  round:  { s: [1, .93, .95], cy: 1.0 },
  egg:    { s: [.9, 1.08, .88], cy: 1.07 },
  blob:   { s: [1.1, .84, 1.0], cy: .86 },
  square: { s: [.96, .92, .82], cy: 1.0, box: true },
  tall:   { s: [.8, 1.2, .8], cy: 1.2 },
};

/* pattern + belly painted onto the body as a texture */
function bodyTexture(look, c, square) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = c.body_c; x.fillRect(0, 0, 256, 128);
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const fx = square ? 128 : 64;                // front of the body on the texture
  const pat = look.pattern, a = c.accent;
  const dot = (px, py, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
  if (pat === 'stripes') { x.fillStyle = a; for (let i = 0; i < 256; i += 32) { x.save(); x.translate(i, 0); x.rotate(.25); x.fillRect(0, -20, 10, 170); x.restore(); } }
  if (pat === 'spots') [[30, 40, 9], [100, 30, 11], [150, 70, 8], [200, 40, 10], [230, 85, 7], [20, 90, 7]].forEach(([px, py, r]) => dot(px, py, r, shadeHex(c.body_c, -.18)));
  if (pat === 'stars') for (let i = 0; i < 10; i++) { const px = (i * 53) % 256, py = 20 + (i * 37) % 80; x.fillStyle = '#fff2a0'; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.5 : 6, an = k / 10 * Math.PI * 2; x.lineTo(px + Math.cos(an) * r, py + Math.sin(an) * r); } x.fill(); }
  if (pat === 'pixels') { x.fillStyle = 'rgba(0,0,0,.08)'; for (let j = 0; j < 128; j += 16) for (let i = 0; i < 256; i += 16) if (((i + j) / 16) % 2 === 0) x.fillRect(i, j, 16, 16); }
  if (pat === 'scales') { x.strokeStyle = shadeHex(c.body_c, -.3); x.lineWidth = 2; for (let j = 10; j < 70; j += 12) for (let i = (j / 12 % 2) * 8; i < 256; i += 16) { x.beginPath(); x.arc(i, j, 7, .2, Math.PI - .2); x.stroke(); } }
  if (pat === 'stitches') { x.strokeStyle = a; x.lineWidth = 3; x.beginPath(); x.moveTo(fx - 40, 40); x.lineTo(fx + 40, 55); x.stroke(); for (let i = -32; i <= 32; i += 12) { x.beginPath(); x.moveTo(fx + i, 40 + (i + 40) * .19 - 6); x.lineTo(fx + i, 40 + (i + 40) * .19 + 6); x.stroke(); } }
  if (pat === 'bandages') { for (let j = 12; j < 128; j += 22) { x.fillStyle = '#fffaf0'; x.fillRect(0, j, 256, 12); x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 256; i += 9) x.fillRect(i, j, 2, 12); } }
  if (!square && !['bandages'].includes(pat)) { x.fillStyle = c.belly; x.beginPath(); x.ellipse(fx, 92, 34, 26, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Builds a Uni from its look. Returns a Group with userData { height, radius, parts } */
export function buildUni(sp, opts = {}) {
  const look = sp.look, c = Object.assign({ eye: '#1e1a24' }, look, opts.shiny ? sp.shiny : {});
  const B = BODY[look.body] || BODY.round, [sx, sy, sz] = B.s, cy = B.cy, top = cy + sy, ex = look.extras || [];
  const solid = [], glow = [];
  const add = (g, color, p, r, s) => solid.push(place(paint(g, color), p, r, s));
  const addG = (g, color, p, r, s) => glow.push(place(paint(g, color), p, r, s));
  // where the body surface is in front, for putting faces on
  const surfZ = (x, y) => sz * Math.sqrt(Math.max(.02, 1 - (x / sx) ** 2 - ((y - cy) / sy) ** 2));
  const fy = cy + sy * .12;                       // eye line
  const skin = c.body_c, dark = shadeHex(skin, -.25);

  // body
  const group = new THREE.Group();
  const bodyGeo = B.box ? new RoundedBoxGeometry(2 * sx, 2 * sy, 2 * sz, 3, .45) : sph(1, 28, 20);
  if (!B.box) bodyGeo.scale(sx, sy, sz);
  bodyGeo.translate(0, cy, 0);
  const bodyMesh = new THREE.Mesh(bodyGeo, toonMat({ map: bodyTexture(look, c, B.box) }));
  if (B.box) add(new RoundedBoxGeometry(.95 * sx, .55 * sy, .1, 2, .04), c.belly, [0, cy - .42 * sy, sz + .01]);
  // feet + arms
  for (const s of [-1, 1]) { add(sph(.3), dark, [s * .38 * sx, .12, .25 * sz], [0, 0, 0], [1, .55, 1.25]); add(sph(.22), shadeHex(skin, -.1), [s * .97 * sx, cy - .25 * sy, .15], [0, 0, s * .5], [.8, 1.15, .8]); }
  const zf = (x, y) => surfZ(x, y);
  // eyes
  const e = c.eye;
  for (const s of [-1, 1]) {
    const ex0 = s * .34 * sx, ez = (B.box ? sz : zf(ex0, fy)) - .02;
    switch (look.eyes) {
      case 'sleepy': add(tor(.11, .028, Math.PI), e, [ex0, fy + .03, ez + .02], [0, 0, Math.PI]); break;
      case 'pixel': add(box(.14, .24, .06), e, [ex0, fy, ez]); add(box(.05, .07, .02), '#ffffff', [ex0 + .03, fy + .05, ez + .04]); break;
      case 'star': { const pts = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? .06 : .15, an = k / 10 * Math.PI * 2 + Math.PI / 2; pts.push([Math.cos(an) * r, Math.sin(an) * r]); } add(shapeGeo(pts, .05), e, [ex0, fy, ez - .01]); break; }
      case 'glow': addG(sph(.13), e, [ex0, fy, ez], 0, [1, 1.25, .5]); addG(sph(.06), '#ffffff', [ex0 + .03, fy + .04, ez + .05], 0, [1, 1.2, .5]); break;
      case 'one': if (s === 1) { add(sph(.27), '#ffffff', [0, fy + .02, zf(0, fy) - .05], 0, [1, 1, .55]); add(sph(.13), e, [0, fy, zf(0, fy) + .07], 0, [1, 1, .5]); add(sph(.05), '#ffffff', [.05, fy + .06, zf(0, fy) + .13], 0, [1, 1, .5]); } break;
      default: add(sph(.13), e, [ex0, fy, ez], 0, [1, 1.3, .55]); add(sph(.05), '#ffffff', [ex0 + .04, fy + .07, ez + .06], 0, [1, 1, .5]);
    }
    if (look.eyes !== 'one') add(sph(.1), '#ff8aa8', [s * .58 * sx, fy - .17, (B.box ? sz : zf(s * .58 * sx, fy - .17)) - .03], 0, [1.2, .7, .3]);
  }
  // mouth
  const my = fy - .26, mz = (B.box ? sz : zf(0, my)) - .01;
  switch (look.mouth) {
    case 'fang': add(tor(.08, .022, Math.PI), '#1e1a24', [0, my + .04, mz], [0, 0, Math.PI]); for (const s of [-1, 1]) add(cone(.025, .07, 6), '#ffffff', [s * .05, my - .02, mz + .01], [0, 0, Math.PI]); break;
    case 'beak': add(cone(.1, .22, 8), '#ffa52a', [0, my + .05, mz + .08], [Math.PI / 2, 0, 0]); break;
    case 'grin': add(sph(.13), '#3a1a2a', [0, my, mz - .02], 0, [1.2, .7, .35]); add(sph(.07), '#ff7a8a', [0, my - .04, mz + .02], 0, [1.2, .6, .3]); break;
    case 'cat': for (const s of [-1, 1]) add(tor(.045, .018, Math.PI), '#1e1a24', [s * .045, my + .02, mz], [0, 0, Math.PI]); break;
    case 'o': add(sph(.06), '#3a1a2a', [0, my, mz], 0, [1, 1.2, .4]); break;
    default: add(tor(.08, .022, Math.PI), '#1e1a24', [0, my + .04, mz], [0, 0, Math.PI]);
  }
  // ears
  const ear = [];
  const E = (g, color, p, r, s) => ear.push(place(paint(g, color), p, r, s));
  const ey = top - .18 * sy, exx = .5 * sx;
  switch (look.ears) {
    case 'cat': E(cone(.24, .5, 4), skin, [exx, ey + .25, 0], [0, Math.PI / 4, -.35]); E(cone(.14, .32, 4), '#ffb8c8', [exx * 1.02, ey + .22, .08], [0, Math.PI / 4, -.35]); break;
    case 'bat': E(cone(.32, .8, 4), skin, [exx * 1.1, ey + .35, -.05], [0, Math.PI / 4, -.5]); E(cone(.18, .5, 4), shadeHex(c.accent, .2), [exx * 1.12, ey + .3, .06], [0, Math.PI / 4, -.5]); break;
    case 'wolf': E(cone(.26, .6, 5), skin, [exx, ey + .28, 0], [0, 0, -.3]); E(cone(.14, .36, 5), c.belly, [exx, ey + .24, .09], [0, 0, -.3]); break;
    case 'round': E(sph(.24), skin, [exx * 1.05, ey + .18, 0], 0, [1, 1, .5]); E(sph(.14), '#ffb8c8', [exx * 1.05, ey + .18, .08], 0, [1, 1, .4]); break;
    case 'long': E(new THREE.CapsuleGeometry(.13, .65, 4, 10), skin, [exx * .7, ey + .55, -.05], [0, 0, -.2]); E(new THREE.CapsuleGeometry(.07, .45, 4, 8), '#ffb8c8', [exx * .7, ey + .55, .06], [0, 0, -.2]); break;
    case 'jackal': E(cone(.2, .95, 4), skin, [exx * .85, ey + .45, 0], [0, Math.PI / 4, -.15]); E(cone(.1, .6, 4), c.accent, [exx * .87, ey + .4, .07], [0, Math.PI / 4, -.15]); break;
    case 'fin': E(cone(.22, .6, 8), c.accent, [sx * .95, ey - .05, 0], [0, 0, -1.1], [1, 1, .3]); break;
    case 'leaf': E(sph(.16), '#5cbf4a', [exx * 1.05, ey + .3, 0], [0, 0, -.5], [.6, 1.6, .25]); break;
    case 'antenna': E(cyl(.02, .02, .55, 5), '#1e1a24', [exx * .55, ey + .45, 0], [0, 0, -.35]); E(sph(.11), c.accent, [exx * .55 + .1, ey + .72, 0]); break;
  }
  solid.push(...mirrored(ear));
  // horns
  const horn = [];
  const H = (g, color, p, r, s) => horn.push(place(paint(g, color), p, r, s));
  const hc = shadeHex(c.accent, .35);
  switch (look.horns) {
    case 'small': H(cone(.08, .26, 8), hc, [.22 * sx, top + .02, .1], [.2, 0, -.3]); break;
    case 'dragon': H(cone(.1, .5, 8), shadeHex(c.accent, .45), [.3 * sx, top - .02, -.05], [-.6, 0, -.55]); break;
    case 'antler': H(cyl(.04, .05, .5, 6), shadeHex(c.accent, -.2), [.28 * sx, top + .15, 0], [0, 0, -.4]); H(cyl(.03, .04, .3, 6), shadeHex(c.accent, -.2), [.42 * sx, top + .3, 0], [0, 0, -1.2]); H(cyl(.03, .04, .25, 6), shadeHex(c.accent, -.2), [.35 * sx, top + .38, 0], [0, 0, .2]); break;
    case 'ram': H(tor(.15, .06), shadeHex(skin, -.35), [.78 * sx, top - .32, .05], [0, Math.PI / 2, 0]); break;
  }
  solid.push(...mirrored(horn));
  if (look.horns === 'uni') { add(cone(.09, .62, 10), '#ffe8a0', [0, top + .18, .25], [.35, 0, 0]); }
  if (look.horns === 'spikes') for (let i = 0; i < 5; i++) add(cone(.11, .3, 6), hc, [0, top - .04 - Math.abs(i - 1) * .05, .25 - i * .22], [-.3 * i, 0, 0]);
  // wings
  const wing = [];
  const Wg = (g, color, p, r, s) => wing.push(place(paint(g, color), p, r, s));
  switch (look.wings) {
    case 'bat': Wg(shapeGeo([[0, 0], [.9, .5], [1.1, .1], [.85, -.05], [.8, -.35], [.5, -.25], [.35, -.5], [0, -.2]]), shadeHex(c.accent, -.2), [.55 * sx, cy + .15, -.35], [0, -.5, 0]); break;
    case 'dragon': Wg(shapeGeo([[0, 0], [.6, .7], [1.1, .6], [.9, .25], [1.05, 0], [.7, -.15], [.6, -.45], [0, -.2]]), shadeHex(c.accent, .15), [.55 * sx, cy + .2, -.35], [0, -.5, 0]); break;
    case 'feather': for (let i = 0; i < 3; i++) Wg(sph(.3), shadeHex(skin, .25 - i * .08), [.8 * sx + i * .1, cy + .1 - i * .15, -.3], [0, -.4, -.5 - i * .35], [1.4, .45, .15]); break;
    case 'fairy': Wg(sph(.4), '#dff4ff', [.8 * sx, cy + .35, -.3], [0, -.5, -.5], [1, .6, .05]); Wg(sph(.28), '#e8f8ff', [.75 * sx, cy - .1, -.3], [0, -.5, .4], [1, .6, .05]); break;
  }
  solid.push(...mirrored(wing));
  if (look.wings === 'shell') { const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); add(g, shadeHex(c.accent, .1), [0, cy + .05, -.25], [-1.35, 0, 0], [sx * 1.05, sz * .95, sy * 1.1]); add(tor(sx * .98, .06), shadeHex(c.accent, -.3), [0, cy + .05, -.32], [0, 0, 0], [1, sy / sx, 1]); }
  // tail
  switch (look.tail) {
    case 'dragon': add(cone(.22, .9, 10), skin, [0, .45, -sz - .3], [-1.9, 0, 0]); add(cone(.14, .28, 4), c.accent, [0, .62, -sz - .75], [-1.9, 0, 0]); break;
    case 'fluffy': add(sph(.36), shadeHex(skin, .2), [0, .55, -sz - .15]); break;
    case 'fox': for (let i = -1; i <= 1; i++) { add(sph(.3), skin, [i * .32, .7, -sz - .25], [0, 0, i * .6], [.6, 1.4, .6]); add(sph(.13), c.accent, [i * .55, 1.12, -sz - .25]); } break;
    case 'bolt': add(shapeGeo([[0, 0], [.3, .25], [.18, .3], [.5, .65], [.15, .38], [.27, .33], [-.05, .08]], .1), '#ffe14a', [.2, .45, -sz - .05], [0, Math.PI / 2, 0]); break;
    case 'serpent': { const cur = new THREE.CatmullRomCurve3([V(0, .35, -sz + .1), V(.3, .25, -sz - .4), V(-.2, .5, -sz - .7), V(.2, .9, -sz - .8)]); add(new THREE.TubeGeometry(cur, 24, .12, 8, false), shadeHex(skin, -.08)); add(sph(.12), shadeHex(skin, -.08), [.2, .9, -sz - .8]); break; }
    case 'flame': addG(cone(.22, .6, 10), '#ffb02a', [0, .6, -sz - .2], [-1.2, 0, 0]); addG(cone(.12, .4, 10), '#ffe86a', [0, .75, -sz - .25], [-1.2, 0, 0]); break;
  }
  // top / hats
  const A = c.accent, X = c.extra || '#ffffff';
  switch (look.top) {
    case 'wizard': add(cone(.5, 1.1, 16), A, [0, top + .45, -.05], [-.18, 0, .12]); add(tor(.55, .1), shadeHex(A, -.15), [0, top - .05, 0], [Math.PI / 2, 0, 0]); add(new THREE.OctahedronGeometry(.1), '#ffe14a', [.05, top + .4, .25]); break;
    case 'crown': add(cyl(.38, .38, .25, 16, true), '#ffcf3a', [0, top + .05, 0]); for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2; add(cone(.08, .22, 6), '#ffcf3a', [Math.sin(an) * .36, top + .27, Math.cos(an) * .36]); } add(sph(.07), '#e8402a', [0, top + .05, .38]); break;
    case 'halo': addG(tor(.42, .06), '#ffd24a', [0, top + .35, 0], [Math.PI / 2, 0, 0]); break;
    case 'sundisc': addG(cyl(.62, .62, .06, 24), '#ffcf3a', [0, top + .1, -.45], [Math.PI / 2, 0, 0]); for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; addG(cone(.07, .3, 4), '#ffd24a', [Math.cos(an) * .8, top + .1 + Math.sin(an) * .8, -.47], [0, 0, an - Math.PI / 2]); } break;
    case 'viking': { const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); add(g, A, [0, top - .4, 0], 0, [sx * .82, .6, sz * .85]); add(cyl(sx * .84, sx * .84, .14, 18), shadeHex(A, -.25), [0, top - .38, 0]); for (const s of [-1, 1]) add(cone(.12, .55, 10), '#fff6e0', [s * .72 * sx, top - .05, 0], [0, 0, -s * .9]); break; }
    case 'cap': { const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); add(g, A, [0, top - .35, 0], 0, [sx * .85, .55, sz * .9]); add(cyl(.45, .45, .06, 16), shadeHex(A, -.2), [0, top - .32, .45], 0, [1, 1, .9]); add(cyl(.13, .13, .03, 12), '#ffffff', [0, top - .05, .55], [1.2, 0, 0]); break; }
    case 'flame': addG(cone(.3, .8, 10), '#ff8a2a', [0, top + .3, 0]); addG(cone(.17, .5, 10), '#ffe86a', [0, top + .25, .06]); break;
    case 'sprout': add(cyl(.03, .03, .3, 6), '#3a8a3a', [0, top + .12, 0]); for (const s of [-1, 1]) add(sph(.18), s < 0 ? A : shadeHex(A, .2), [s * .18, top + .3, 0], [0, 0, s * .6], [1.3, .5, .6]); break;
    case 'mushroom': { const g = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2); add(g, A, [0, top - .3, 0], 0, [sx * 1.35, .85, sz * 1.35]); [[.4, .2, .7], [-.5, .3, .5], [0, .6, .3], [.55, .15, -.5], [-.2, .35, -.7]].forEach(([x0, y0, z0]) => add(sph(.14), X, [x0 * sx, top - .3 + y0 + .25, z0 * sz], 0, [1, .5, 1])); break; }
    case 'laurel': for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; add(sph(.1), '#6cc84a', [Math.sin(an) * sx * .82, top - .2, Math.cos(an) * sz * .82], [0, an, .5], [1, .5, 1.6]); } break;
    case 'flattop': add(box(sx * 1.6, .32, sz * 1.5), shadeHex(A, .05), [0, top - .08, -.05]); break;
    case 'slick': { const g = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * .45); add(g, c.extra || '#2b2233', [0, cy + .03, -.02], 0, [sx * 1.03, sy * 1.03, sz * 1.03]); add(cone(.12, .3, 4), c.extra || '#2b2233', [0, top - .3, sz * .78], [-.4 + Math.PI, 0, 0]); break; }
    case 'cloud': [[-.3, .2, 0, .28], [.05, .32, 0, .34], [.38, .18, 0, .26]].forEach(([x0, y0, z0, r]) => add(sph(r), '#ffffff', [x0, top + y0, z0])); break;
    case 'crest': for (let i = 0; i < 4; i++) add(sph(.13), i % 2 ? A : '#ffd24a', [0, top + .3, -.1 * i], [-.3 * i + .4, 0, 0], [.6, 2.4, .6]); break;
    case 'snakes': for (let i = 0; i < 5; i++) { const an = (i / 4 - .5) * 2.2, x0 = Math.sin(an) * .55 * sx; const cur = new THREE.CatmullRomCurve3([V(x0, top - .15, Math.cos(an) * .2), V(x0 * 1.2, top + .15, .1), V(x0 * 1.1, top + .35, .2)]); add(new THREE.TubeGeometry(cur, 8, .07, 6, false), i % 2 ? A : shadeHex(A, .3)); add(sph(.1), shadeHex(A, .3), [x0 * 1.1, top + .38, .22]); } break;
    case 'nightcap': add(cone(.5, 1.1, 14), A, [.2, top + .1, -.1], [0, 0, -.9]); add(sph(.14), '#ffffff', [.75, top + .15, -.1]); break;
    case 'hood': { const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55); add(g, A, [0, cy, -.05], 0, [sx * 1.1, sy * 1.08, sz * 1.08]); break; }
    case 'pumpkin': add(sph(.55, 16, 10), '#f08a2a', [0, top + .05, 0], 0, [sx * .95, .55, sz * .95]); add(cyl(.05, .06, .25, 6), '#3a8a3a', [0, top + .38, 0]); break;
    case 'helmet': { const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); add(g, '#d8b04a', [0, top - .38, 0], 0, [sx * .84, .58, sz * .86]); add(tor(.5, .1, Math.PI), A, [0, top + .02, 0], [0, Math.PI / 2, 0]); break; }
  }
  // extras
  if (ex.includes('collar')) for (const s of [-1, 1]) add(box(.55, .7, .04), c.accent, [s * .55 * sx, fy - .25, -.1], [0, s * .6, s * .3]);
  if (ex.includes('bolts')) for (const s of [-1, 1]) add(cyl(.09, .09, .25, 8), c.extra || '#9aa4ad', [s * (sx + .05), cy - .15, 0], [0, 0, Math.PI / 2]);
  if (ex.includes('scarf')) { add(tor(sx * .86, .11), X, [0, cy - .45 * sy, 0], [Math.PI / 2, 0, 0], [1, sz / sx, 1]); add(box(.18, .45, .08), X, [.3, cy - .7 * sy, sz * .8], [0, 0, .3]); }
  if (ex.includes('gem')) add(new THREE.OctahedronGeometry(.1), X, [0, fy + .3, (B.box ? sz : zf(0, fy + .3))], 0, [1, 1.3, .6]);
  if (ex.includes('mane')) for (let i = 0; i < 9; i++) { const an = -Math.PI * .75 + i / 8 * Math.PI * 1.5; add(sph(.16), shadeHex(skin, .35), [Math.sin(an) * .72 * sx, fy - .1 + Math.cos(an) * .55, (B.box ? sz : zf(Math.sin(an) * .72 * sx, fy - .1 + Math.cos(an) * .55 * .7)) - .12]); }
  if (ex.includes('whiskers')) for (const s of [-1, 1]) for (const k of [0, 1]) add(cyl(.01, .01, .4, 4), c.accent, [s * .62 * sx, fy - .2 - k * .06, (B.box ? sz : zf(.6 * sx, fy - .2)) + .02], [0, 0, Math.PI / 2 + s * (k ? -.15 : .15)]);
  if (ex.includes('cape')) { const g = new THREE.CylinderGeometry(sx * 1.02, sx * 1.25, sy * 1.6, 18, 1, true, Math.PI * .6, Math.PI * .8); add(g, c.accent, [0, cy - .15, 0]); }
  if (ex.includes('bowtie')) for (const s of [-1, 1]) add(cone(.12, .22, 4), X, [s * .1, cy - .55 * sy, (B.box ? sz : zf(0, cy - .55 * sy)) + .03], [0, 0, -s * Math.PI / 2]);
  if (ex.includes('glasses')) { const dk = X === '#1a1a1a'; for (const s of [-1, 1]) { const gx = s * .34 * sx, gz = (B.box ? sz : zf(gx, fy)) + .05; add(tor(.17, .025), dk ? '#1a1a1a' : c.accent, [gx, fy, gz]); if (dk) add(cyl(.16, .16, .02, 14), '#1a1a1a', [gx, fy, gz], [Math.PI / 2, 0, 0]); } add(box(.15, .03, .03), '#1a1a1a', [0, fy, (B.box ? sz : zf(0, fy)) + .06]); }
  if (ex.includes('mask')) add(new THREE.CircleGeometry(.32, 16, -Math.PI / 2, Math.PI), '#f6f2ea', [.02, fy - .05, (B.box ? sz : zf(.2, fy)) + .03]);

  const parts = new THREE.Mesh(merge(solid), toonMat({ vertexColors: true }));
  group.add(bodyMesh, parts);
  if (glow.length) group.add(new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));
  // ink outlines
  const ol = outlineMat();
  group.add(new THREE.Mesh(bodyGeo, ol), new THREE.Mesh(parts.geometry, ol));
  group.userData = { height: top + .4, radius: Math.max(sx, sz) * 1.1, bodyMesh, partsMesh: parts };
  group.traverse((o) => { o.castShadow = false; });
  return group;
}

/* ---------- the explorer (player avatar) ---------- */
export function buildPlayer(colour) {
  const g = new THREE.Group(), dark = shadeHex(colour, -.35), skin = '#ffd9bd';
  const m = (geo, c) => { const mesh = new THREE.Mesh(geo, toonMat({ color: c })); const o = new THREE.Mesh(geo, outlineMat()); mesh.add(o); return mesh; };
  const torso = m(new THREE.CapsuleGeometry(.42, .45, 6, 12), colour); torso.position.y = 1.15;
  const head = m(sph(.55, 22, 16), skin); head.position.y = 2.05;
  const hair = m(new THREE.SphereGeometry(.58, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5), dark); hair.position.y = 2.1; hair.rotation.x = -.15;
  const brim = m(cyl(.6, .6, .06, 18), dark); brim.position.set(0, 2.13, .22); brim.scale.set(1, 1, .9);
  const eyes = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(sph(.07), toonMat({ color: '#1e1a24' })); e.scale.set(1, 1.4, .5); e.position.set(s * .19, 2.02, .5); eyes.add(e); }
  const pack = m(new RoundedBoxGeometry(.6, .7, .32, 2, .08), '#c98a4a'); pack.position.set(0, 1.25, -.45);
  const limb = (x, y, h, r, c) => { const p = new THREE.Group(); p.position.set(x, y, 0); const l = m(new THREE.CapsuleGeometry(r, h, 4, 8), c); l.position.y = -h / 2 - r * .5; p.add(l); return p; };
  const legL = limb(-.2, .72, .38, .14, '#3a3a52'), legR = limb(.2, .72, .38, .14, '#3a3a52');
  const armL = limb(-.52, 1.45, .35, .12, colour), armR = limb(.52, 1.45, .35, .12, colour);
  g.add(torso, head, hair, brim, eyes, pack, legL, legR, armL, armR);
  g.userData = { legL, legR, armL, armR, head };
  return g;
}

/* ---------- chests (one look per land) ---------- */
export function buildChest(landId, L) {
  const ch = L.chest, g = new THREE.Group(), lid = new THREE.Group();
  const solid = [], lidParts = [];
  const add = (arr, geo, c, p, r, s) => arr.push(place(paint(geo, c), p, r, s));
  const square = landId === 'pixel';
  add(solid, square ? box(1.6, 1, 1.1) : new RoundedBoxGeometry(1.6, 1, 1.1, 2, .08), ch.body, [0, .5, 0]);
  add(solid, box(1.64, .14, 1.14), shadeHex(ch.body, -.25), [0, .12, 0]);
  for (const s of [-1, 1]) add(solid, box(.12, 1.02, 1.14), ch.trim, [s * .55, .5, 0]);
  add(solid, box(.3, .34, .1), ch.trim, [0, .72, .56]);
  const lidGeo = square ? box(1.6, .4, 1.1) : new THREE.CylinderGeometry(.55, .55, 1.6, 16, 1, false, 0, Math.PI);
  if (square) add(lidParts, lidGeo, shadeHex(ch.body, .12), [0, .2, .55]); else add(lidParts, lidGeo, shadeHex(ch.body, .12), [0, 0, .55], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) add(lidParts, square ? box(.12, .42, 1.14) : new THREE.CylinderGeometry(.57, .57, .12, 16, 1, false, 0, Math.PI), ch.trim, square ? [s * .55, .2, .55] : [s * .55, 0, .55], square ? [0, 0, 0] : [0, 0, Math.PI / 2]);
  // land emblem
  const em = { gloom: () => add(solid, new THREE.OctahedronGeometry(.16), ch.trim, [0, .5, .6], 0, [1.6, .8, .4]), dragon: () => add(solid, cone(.12, .3, 8), '#ff8a2a', [0, .45, .6]), arcane: () => add(solid, new THREE.OctahedronGeometry(.15), '#ffe14a', [0, .45, .6]), pixel: () => add(solid, box(.3, .3, .05), '#ffffff', [0, .45, .57]), hub: () => add(solid, tor(.14, .04), ch.trim, [0, .45, .58]) }[landId];
  if (em) em();
  const body = new THREE.Mesh(merge(solid), toonMat({ vertexColors: true }));
  const lidM = new THREE.Mesh(merge(lidParts), toonMat({ vertexColors: true }));
  lid.position.set(0, 1, -.55); lid.add(lidM, new THREE.Mesh(lidM.geometry, outlineMat(.03)));
  g.add(body, new THREE.Mesh(body.geometry, outlineMat(.03)), lid);
  g.userData = { lid };
  return g;
}

/* ---------- the ancient coin ---------- */
let COIN_TEX = {};
export function buildCoin(colour = '#c9a04a') {
  if (!COIN_TEX[colour]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = colour; x.fillRect(0, 0, 128, 128); x.strokeStyle = shadeHex(colour, -.4); x.lineWidth = 5;
    x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke(); x.setLineDash([4, 6]); x.beginPath(); x.arc(64, 64, 46, 0, 7); x.stroke(); x.setLineDash([]);
    x.lineWidth = 5; x.beginPath(); for (let a = 0; a < 18; a += .2) x.lineTo(64 + Math.cos(a) * a * 2.1, 64 + Math.sin(a) * a * 2.1); x.stroke();
    COIN_TEX[colour] = new THREE.CanvasTexture(cv); COIN_TEX[colour].colorSpace = THREE.SRGBColorSpace; COIN_TEX[colour].userData.keep = true;
  }
  const face = toonMat({ map: COIN_TEX[colour] }), side = toonMat({ color: shadeHex(colour, -.2) });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .07, 28), [side, face, face]);
  m.add(new THREE.Mesh(m.geometry, outlineMat(.015)));
  return m;
}

/* ---------- soft round shadow + glow sprites ---------- */
let SHADOW_TEX = null, GLOW_TEX = null, SPARK_TEX = null;
function radialTex(inner, outer) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.userData.keep = true; return t; }
export function blobShadow(r = 1) {
  SHADOW_TEX = SHADOW_TEX || radialTex('rgba(0,0,0,.45)', 'rgba(0,0,0,0)');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.2, r * 2.2), new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = -1; return m;
}
export function glowSprite(colour, size = 3) {
  GLOW_TEX = GLOW_TEX || radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1); return s;
}
export function sparkTexture() {
  if (SPARK_TEX) return SPARK_TEX;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#fff';
  x.beginPath(); x.moveTo(32, 2); x.quadraticCurveTo(32, 32, 62, 32); x.quadraticCurveTo(32, 32, 32, 62); x.quadraticCurveTo(32, 32, 2, 32); x.quadraticCurveTo(32, 32, 32, 2); x.fill();
  SPARK_TEX = new THREE.CanvasTexture(cv); SPARK_TEX.userData.keep = true; return SPARK_TEX;
}
export function ringMesh(colour, r = 1, w = .12) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 40), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .03; return m;
}
export function textSprite(text, { font = "bold 44px 'Fredoka', sans-serif", fg = '#ffffff', bg = 'rgba(20,14,30,.78)', scale = 1 } = {}) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = font; const w = Math.ceil(x.measureText(text).width) + 40;
  cv.width = w; cv.height = 76; x.font = font; x.fillStyle = bg; x.beginPath(); x.roundRect?.(0, 0, w, 76, 22); if (!x.roundRect) x.rect(0, 0, w, 76); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 40);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w / 76 * 1.6 * scale, 1.6 * scale, 1); return s;
}

/* ---------- glTF models (models/*.glb, see docs/MODELS.md) ----------
   tools/unis/make_unis.py (tools/blender for the rest) writes one .glb per Uni plus the player and
   the land chests, and lists them in js/model-manifest.js. Files load lazily
   the first time a model is needed (the procedural model shows meanwhile and
   stays if the file fails). Loaded models get the same toon material + ink
   outline as the procedural ones, are recoloured from data.js through the
   per-vertex palette slots (so shinies just swap the palette), and play
   their clips through one shared AnimationMixer ticker:
       playAnim(model, 'Walk')                 // loop
       playAnim(model, 'Attack', { once: true }) // then back to Idle
   Clip names: Uni Idle Walk Attack Hit Happy · player Idle Walk Throw ·
   chest Idle Open. Calls on a model that is still procedural are remembered
   and applied when the file arrives. */
const GLTF = new Map();            // url -> { p: Promise, gltf, failed }
let LOADER = null;
function gltfLoader() {
  // the meshopt decoder reads compressed files (EXT_meshopt_compression, used by the evolved forms; see tools/blender/squash_glb.mjs)
  return LOADER || (LOADER = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/utils/SkeletonUtils.js'), import('three/addons/libs/meshopt_decoder.module.js').catch(() => null)])
    .then(([g, su, mo]) => { const loader = new g.GLTFLoader(); if (mo?.MeshoptDecoder) loader.setMeshoptDecoder(mo.MeshoptDecoder); return { loader, clone: su.clone }; }));
}
/* the explorer's files store positions as whole numbers (unis_q = the size of a step): back to real sizes once, on loading */
function wholeNumbers(root) {
  root.traverse((o) => {
    const q = o.userData.unis_q, P = q && o.geometry?.attributes.position; if (!P || P.isDone) return;
    const n = P.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = P.getX(i) * q; a[i * 3 + 1] = P.getY(i) * q; a[i * 3 + 2] = P.getZ(i) * q; }
    const p = new THREE.BufferAttribute(a, 3); p.isDone = true; o.geometry.setAttribute('position', p); o.geometry.boundingBox = o.geometry.boundingSphere = null;
  });
}
export function fetchGLTF(url) {
  let e = GLTF.get(url);
  if (!e) {
    e = { p: null, gltf: null, failed: false };
    e.p = gltfLoader().then(({ loader, clone }) => loader.loadAsync(url).then((g) => { wholeNumbers(g.scene); keepAll(g.scene); e.gltf = g; e.clone = clone; return e; }))
      .catch((err) => { e.failed = true; console.warn('[models] could not load', url, err?.message || err); throw err; });
    e.p.catch(() => {});
    GLTF.set(url, e);
  }
  return e;
}
/* the file for a model key (species id, 'player', 'chest_<land>'); null = procedural */
export function modelFile(key, sp) {
  const f = (sp && sp.model) || MODEL_FILES[key] || MODEL_MANIFEST[key]?.file || null;
  return f && !GLTF.get(f)?.failed ? f : null;
}
/* warm the cache, e.g. preloadModels(party.map((u) => u.sid)) — returns a Promise */
export function preloadModels(keys) { return Promise.allSettled(keys.map((k) => modelFile(k)).filter(Boolean).map((f) => fetchGLTF(f).p)); }
/* old API: a plain clone of a file's scene with its clips on userData.animations */
export async function loadModelFile(url) { const e = await fetchGLTF(url).p; const r = e.clone(e.gltf.scene); r.userData.animations = e.gltf.animations; return r; }

const RECOLOURED = new Map();      // url|mesh|palette -> BufferGeometry with our colours
const KEEP_RECOLOURED = 420;       // trying on lots of colours would fill the phone's memory: the oldest are freed (and simply made again when needed)
function remember(key, g) {
  RECOLOURED.set(key, g);
  if (RECOLOURED.size > KEEP_RECOLOURED) { const [k, old] = RECOLOURED.entries().next().value; RECOLOURED.delete(k); for (const m of old.userData.made || []) m.dispose(); old.dispose(); }
  return g;
}
function recall(key) { const g = RECOLOURED.get(key); if (g) { RECOLOURED.delete(key); RECOLOURED.set(key, g); } return g; }
/* only the colours this file uses: a new hair colour leaves the boots as they are */
function paletteKey(slots, colours) { const used = new Set(); for (const [src] of slots) for (const k of src.replace(/:[\d.]+$/, '').split('>')) used.add(k); return [...used].map((k) => colours[k] || '').join(); }
function paletteColours(slots, colours) {
  const one = (src, fb) => src[0] === '#' ? (colours[src] || src) : (colours[src] || fb || '#ff00ff');
  return slots.map(([src, shade, fb]) => {
    const mixd = /^(.+)>(.+):([\d.]+)$/.exec(src);   // 'body_c>accent:0.4' = 40% of the way from one colour to the other
    const base = mixd ? mixHex(one(mixd[1], fb), one(mixd[2], fb), +mixd[3]) : one(src, fb);
    if (shade > 0 && /^(hair|tip|eyes)/.test(src)) { const c = new THREE.Color(base), k = 1 + shade * 3.4; return c.setRGB(Math.min(1, c.r * k + shade * .02), Math.min(1, c.g * k + shade * .02), Math.min(1, c.b * k + shade * .02)); }   // lighter hair and eyes keep their colour (mixing in white would turn dark hair grey)
    return new THREE.Color(shade ? shadeHex(base, shade) : base);
  });
}
export function recolour(url, mesh, colours, tag) {
  const g = mesh.geometry, slotAttr = g.attributes._slot, surf = g.attributes._surf; let slots = mesh.userData.unis_slots;
  if (surf && slots) return recolourSurf(url, mesh, surf, slots, colours, tag);
  if (!slotAttr || !slots) return g;
  if (typeof slots === 'string') { try { slots = JSON.parse(slots); } catch (e) { return g; } }
  const key = url + '|' + mesh.name + '|' + tag, had = recall(key); if (had) return had;
  const pal = paletteColours(slots, colours), n = slotAttr.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const c = pal[Math.round(slotAttr.getX(i))] || pal[0]; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  const ng = g.clone(); ng.setAttribute('color', new THREE.BufferAttribute(a, 3)); ng.userData.keep = true; return remember(key, ng);
}
/* sculpted Unis: _surf = (colour slot, second slot, distance to the border, light), slot = [source, shade, fallback, surface feel] */
function recolourSurf(url, mesh, surf, slots, colours, tag) {
  if (typeof slots === 'string') { try { slots = JSON.parse(slots); } catch (e) { return mesh.geometry; } }
  const key = url + '|' + mesh.name + '|' + (mesh.userData.unis_q ? paletteKey(slots, colours) : tag), had = recall(key); if (had) return had;
  const pal = paletteColours(slots, colours), n = surf.count, a = new Float32Array(n * 3), b = new Float32Array(n * 4), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const A = surf.getX(i), B = surf.getY(i), p = pal[A] || pal[0], q = pal[B] || p;
    a[i * 3] = p.r; a[i * 3 + 1] = p.g; a[i * 3 + 2] = p.b; b[i * 4] = q.r; b[i * 4 + 1] = q.g; b[i * 4 + 2] = q.b; b[i * 4 + 3] = slots[B]?.[3] || 0;
    c[i * 3] = (surf.getZ(i) - 127.5) / 127.5 * .16; c[i * 3 + 1] = surf.getW(i) / 255; c[i * 3 + 2] = slots[A]?.[3] || 0;
  }
  const g = mesh.geometry.clone(); g.deleteAttribute('_surf'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aC2', new THREE.BufferAttribute(b, 4)); g.setAttribute('aSurf', new THREE.BufferAttribute(c, 3));
  g.userData.keep = true; g.userData.sculpted = true; return remember(key, g);
}
/* clone a loaded file into a ready-to-use toon model with a mixer */
function instantiate(url, e, colours, tag, hueShift) {
  const root = e.clone(e.gltf.scene), meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const glow = !!o.userData.unis_glow, sheer = !!o.userData.unis_sheer, old = o.material;
    o.geometry = recolour(url, o, colours, tag);
    const vc = !!o.geometry.attributes.color;
    const opts = { vertexColors: vc };
    if (!vc && old?.color) opts.color = old.color.clone();
    if (old?.map) opts.map = old.map;
    if (hueShift && opts.color) opts.color.offsetHSL(hueShift, 0, 0);
    const sculpted = !!o.geometry.userData.sculpted;
    o.material = glow ? new THREE.MeshBasicMaterial(opts) : sculpted ? uniMat() : toonMat(opts);
    if (sheer) { o.material.transparent = true; o.material.opacity = .62; o.material.depthWrite = false; o.material.side = THREE.DoubleSide; o.renderOrder = 2; }   // see-through cloth (a veil): no outline
    o.frustumCulled = false; o.castShadow = false;
    if (!glow && !sheer) {
      const ink = sculpted ? uniOutline() : outlineMat(), ol = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, ink) : new THREE.Mesh(o.geometry, ink);
      if (o.isSkinnedMesh) ol.bind(o.skeleton, o.bindMatrix);
      ol.frustumCulled = false; ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale);
      o.parent.add(ol);
    }
  }
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const clip of e.gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  const gl = { mixer, actions, current: null, root };
  mixer.addEventListener('finished', (ev) => { if (gl.onceDone && ev.action === gl.actions[gl.current]) { const back = gl.onceDone; gl.onceDone = null; playOn(gl, back, {}); } });
  return gl;
}
function playOn(gl, name, { once = false, fade = .18, then = 'Idle', timeScale = 1 } = {}) {
  const next = gl.actions[name]; if (!next) return false;
  const cur = gl.actions[gl.current];
  if (cur === next && !once) return true;
  next.reset(); next.timeScale = timeScale;
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = once;
  next.enabled = true; next.setEffectiveWeight(1);
  if (cur && cur !== next) next.crossFadeFrom(cur, fade, false);
  next.play(); gl.current = name; gl.onceDone = once && then && gl.actions[then] ? then : null;
  LIVE.add(gl); startTicker(); return true;
}
/* play a clip on any model from uniModel / playerModel / chestModel */
export function playAnim(model, name, opts) {
  const ud = model?.userData; if (!ud) return false;
  if (!ud.gl) { ud.wantAnim = [name, opts]; return false; }
  if (!opts?.once && ud.gl.current === name) { LIVE.add(ud.gl); return true; }
  return playOn(ud.gl, name, opts);
}
export const hasAnims = (model) => !!model?.userData?.gl;
/* one ticker drives every mixer whose model is in a scene, so the views need no extra code */
const LIVE = new Set(); let TICKING = false, LAST = 0;
function inScene(o) { let n = 0; while (o && n++ < 32) { if (o.isScene) return true; o = o.parent; } return false; }
let DRIVEN = false;
function stepAnims(dt) {
  for (const gl of LIVE) {
    if (inScene(gl.root)) { gl.mixer.update(dt); gl.idle = 0; }
    else if ((gl.idle = (gl.idle || 0) + dt) > 20) LIVE.delete(gl);   // re-added by the next playAnim
  }
}
/* the game calls this once per frame from its renderer loop, which keeps
   clips playing inside an AR session (where window.requestAnimationFrame
   may be paused) and saves a second animation loop. */
export function tickAnims(dt) { DRIVEN = true; TICKING = false; stepAnims(Math.min(.1, dt)); }
function startTicker() {
  if (DRIVEN || TICKING || typeof requestAnimationFrame === 'undefined') return; TICKING = true; LAST = performance.now();
  const tick = (now) => {
    if (DRIVEN) { TICKING = false; return; }
    const dt = Math.min(.1, (now - LAST) / 1000); LAST = now;
    stepAnims(dt);
    if (LIVE.size) requestAnimationFrame(tick); else TICKING = false;
  };
  requestAnimationFrame(tick);
}
/* swap a procedural placeholder for the loaded file (now if cached, else when it arrives) */
function withFile(placeholder, key, sp, colours, tag, hueShift, onAttach) {
  const url = modelFile(key, sp); if (!url) return placeholder;
  const e = fetchGLTF(url);
  const attach = () => {
    const gl = instantiate(url, e, colours, tag, hueShift);
    const old = [...placeholder.children]; placeholder.clear(); old.forEach(disposeTree); placeholder.add(gl.root);
    placeholder.userData.fromFile = true; placeholder.userData.gl = gl;
    const want = placeholder.userData.wantAnim; placeholder.userData.wantAnim = null;
    if (!(want && playOn(gl, want[0], want[1] || {}))) playOn(gl, 'Idle');
    if (onAttach) onAttach(placeholder, gl);
  };
  if (e.gltf) { attach(); return placeholder; }
  // not downloaded yet: hide the procedural stand-in for a moment so it doesn't pop, show it if the file is slow or fails
  const kids = [...placeholder.children]; kids.forEach((k) => { k.visible = false; });
  const show = () => kids.forEach((k) => { k.visible = true; });
  const timer = setTimeout(show, 1200);
  e.p.then(() => { clearTimeout(timer); attach(); }).catch(() => { clearTimeout(timer); show(); });
  return placeholder;
}
/* returns a model for a Uni: its .glb when there is one, otherwise built from parts */
export function uniModel(sp, opts = {}) {
  const url = modelFile(sp.id, sp), e = url && GLTF.get(url);
  const look = Object.assign({}, sp.look); look.eye = look.eye || '#1e1a24';   // an `eye: undefined` in the look must not reach the palette (it showed as bright pink eyes)
  if (opts.shiny && sp.shiny) for (const [k, v] of Object.entries(sp.shiny)) if (v !== undefined) look[k] = v;
  // cached file: skip building the procedural placeholder
  const holder = e?.gltf ? Object.assign(new THREE.Group(), { userData: { height: 2.3, radius: 1.1 } }) : buildUni(sp, opts);
  return withFile(holder, sp.id, sp, look, opts.shiny ? 'shiny' : 'normal', opts.shiny ? .45 : 0);
}
/* the explorer: glTF when available, recoloured to the faction colour.
   js/outfits.js registers TRAINER hooks so the explorer wears the player's
   outfit (look omitted = your own; pass a look for someone else's trainer). */
let TRAINER = null;
export function setTrainerHooks(h) { TRAINER = h; }
export function playerModel(colour, look) {
  const T = TRAINER && TRAINER.prepare(colour, look);
  const holder = buildPlayer(T ? T.tint : colour);
  if (T) T.track(holder);
  return dressPlayer(holder, colour, look, T);
}
/* (re)dress an explorer model in place, e.g. after the outfit changes */
export function dressPlayer(holder, colour, look, T = TRAINER && TRAINER.prepare(colour, look)) {
  const ud = holder.userData, url = modelFile('player', null); ud.trainer = { colour, look }; if (!url) return holder;
  const turn = ud.dressing = (ud.dressing || 0) + 1, files = [url, ...(T?.files || [])], missing = files.filter((f) => { const e = fetchGLTF(f); return !e.gltf && !e.failed; });
  const put = () => {
    const e = fetchGLTF(url); if (ud.dressing !== turn || !e.gltf) return;
    const was = ud.gl, clip = was?.current, at = clip ? was.actions[clip].time : 0, gl = instantiate(url, e, T ? T.colours : { faction: colour }, T ? T.tag : colour, 0), old = [...holder.children];
    if (T?.dress) T.dress(holder, gl); holder.clear(); old.forEach(disposeTree); holder.add(gl.root); ud.fromFile = true; ud.gl = gl;
    const want = ud.wantAnim; ud.wantAnim = null; if (!(want && playOn(gl, want[0], want[1] || {}))) playOn(gl, clip && !was.onceDone ? clip : 'Idle'); if (was) { gl.actions[gl.current].time = at % gl.actions[gl.current].getClip().duration; LIVE.delete(was); } gl.mixer.update(0);
  };
  if (!missing.length) { put(); return holder; }
  // something still has to download: an explorer who is already standing there keeps the old look until it's all here, a new one waits a moment
  const kids = ud.gl ? [] : [...holder.children], all = Promise.allSettled(missing.map((f) => fetchGLTF(f).p)); kids.forEach((k) => { k.visible = false; });
  const late = setTimeout(() => { if (ud.dressing !== turn) return; if (fetchGLTF(url).gltf) put(); else if (!ud.gl) kids.forEach((k) => { k.visible = true; }); }, ud.gl ? 5000 : 1600);
  all.then(() => { clearTimeout(late); if (fetchGLTF(url).gltf) put(); else if (ud.dressing === turn) kids.forEach((k) => { k.visible = true; }); });
  return holder;
}
/* a land chest: glTF (with an Open clip) when available */
export function chestModel(landId, L, tag = landId) {   // tag: a different colour set of the same chest (event chests, js/events.js)
  const holder = buildChest(landId, L);
  return withFile(holder, 'chest_' + landId, null, { body: L.chest.body, trim: L.chest.trim, glow: L.chest.glow }, tag, 0);
}

/* ---------- scenery (merged into a few meshes per land for speed) ---------- */
export const PROPS = {
  pine: (p, s, f, st) => { p(cyl(.15, .2, .8 * s, 6), mixHex('#6a4a2a', f, .2), [0, .4 * s, 0]); p(cone(1.1 * s, 1.6 * s, st.pixel ? 4 : 9), f, [0, 1.4 * s, 0]); p(cone(.8 * s, 1.3 * s, st.pixel ? 4 : 9), shadeHex(f, .1), [0, 2.2 * s, 0]); },
  tree: (p, s, f, st) => { p(cyl(.18, .24, 1 * s, 6), mixHex('#6a4a2a', f, .2), [0, .5 * s, 0]); if (st.pixel) p(box(1.8 * s, 1.6 * s, 1.8 * s), f, [0, 1.8 * s, 0]); else { p(sph(1.1 * s, 10, 8), f, [0, 1.9 * s, 0]); p(sph(.7 * s, 8, 6), shadeHex(f, .12), [.4 * s, 2.4 * s, .3 * s]); } },
  deadtree: (p, s, f) => { const c = mixHex('#3a2a2a', f, .3); p(cyl(.12, .22, 2.4 * s, 6), c, [0, 1.2 * s, 0]); p(cyl(.05, .1, 1.2 * s, 5), c, [.4 * s, 2 * s, 0], [0, 0, -.8]); p(cyl(.05, .1, 1 * s, 5), c, [-.35 * s, 1.7 * s, .1], [0, 0, .9]); },
  tomb: (p, s, f) => { const c = mixHex('#8a8a96', f, .2); p(new RoundedBoxGeometry(.9 * s, 1.2 * s, .3 * s, 2, .12), c, [0, .6 * s, 0]); p(box(.08 * s, .5 * s, .05), shadeHex(c, -.3), [0, .75 * s, .16 * s]); p(box(.3 * s, .08 * s, .05), shadeHex(c, -.3), [0, .85 * s, .16 * s]); },
  castle: (p, s, f) => { const c = mixHex('#4a4458', f, .25); p(box(3 * s, 2.4 * s, 2 * s), c, [0, 1.2 * s, 0]); for (const x of [-1.5, 1.5]) { p(cyl(.55 * s, .6 * s, 3.6 * s, 10), c, [x * s, 1.8 * s, 0]); p(cone(.75 * s, 1.4 * s, 10), '#3a2a4a', [x * s, 4.3 * s, 0]); } p(box(.6 * s, 1 * s, .1), '#ffd86a', [0, .5 * s, 1.01 * s]); },
  lamp: (p, s, f, st, glow) => { p(cyl(.06, .08, 2.2 * s, 6), '#2a2a2a', [0, 1.1 * s, 0]); glow(box(.3 * s, .35 * s, .3 * s), '#ffd86a', [0, 2.3 * s, 0]); },
  rock: (p, s, f) => p(new THREE.DodecahedronGeometry(.8 * s, 0), mixHex('#8a8a86', f, .25), [0, .45 * s, 0], [0, s * 3, 0], [1.2, .7, 1]),
  longhouse: (p, s, f) => { p(box(3.2 * s, 1.3 * s, 1.8 * s), mixHex('#8a5a32', f, .2), [0, .65 * s, 0]); const r = new THREE.CylinderGeometry(1.4 * s, 1.4 * s, 3.4 * s, 3, 1); p(r, mixHex('#5a3a1a', f, .2), [0, 1.75 * s, 0], [-Math.PI / 2, 0, Math.PI / 2], [1, 1, .75]); p(box(.5 * s, .8 * s, .1), '#2a1a10', [0, .4 * s, .92 * s]); },
  sea: (p, s, f, st) => p(cyl(2.4 * s, 2.4 * s, .06, 20), st.sea || '#7fc0e8', [0, .04, 0], 0, [1.4, 1, 1]),
  crookedhouse: (p, s, f) => { p(box(1.5 * s, 2.2 * s, 1.4 * s), mixHex('#e8dcc0', f, .3), [0, 1.1 * s, 0], [0, 0, .06]); p(cone(1.3 * s, 1.8 * s, 4), mixHex('#3a2a4a', f, .3), [.1 * s, 3 * s, 0], [0, Math.PI / 4, -.12]); p(box(.4 * s, .4 * s, .05), '#ffd86a', [-.3 * s, 1.4 * s, .71 * s]); },
  cauldron: (p, s, f, st, glow) => { p(new THREE.SphereGeometry(.7 * s, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#2a2a2a', [0, .75 * s, 0]); glow(cyl(.62 * s, .62 * s, .05, 14), '#7fe07a', [0, .72 * s, 0]); },
  owltree: (p, s, f) => { p(cyl(.3, .4, 2 * s, 8), '#6a4a2a', [0, 1 * s, 0]); p(sph(1.4 * s, 10, 8), mixHex('#3a7a3a', f, .3), [0, 2.6 * s, 0]); p(sph(.12 * s), '#ffd86a', [-.2 * s, 2.5 * s, 1.35 * s]); p(sph(.12 * s), '#ffd86a', [.2 * s, 2.5 * s, 1.35 * s]); },
  block: (p, s) => { p(box(1.2 * s, 1.2 * s, 1.2 * s), '#e8702a', [0, .6 * s, 0]); p(box(1.24 * s, .1 * s, 1.24 * s), '#a8420c', [0, .6 * s, 0]); },
  hill: (p, s) => p(sph(2 * s, 12, 8), '#3fae3a', [0, 0, 0], 0, [1.3, .9, 1.1]),
  flowerpix: (p, s) => { p(box(.12 * s, .8 * s, .12 * s), '#2a8a2a', [0, .4 * s, 0]); p(box(.6 * s, .4 * s, .2 * s), '#ff5a6a', [0, .95 * s, 0]); p(box(.2 * s, .2 * s, .22 * s), '#ffe14a', [0, .95 * s, 0]); },
  towerpix: (p, s) => { p(box(1.8 * s, 3.4 * s, 1.8 * s), '#d8d8e8', [0, 1.7 * s, 0]); for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) p(box(.4 * s, .5 * s, .4 * s), '#d8d8e8', [i * .7 * s, 3.6 * s, j * .7 * s]); p(box(.6 * s, 1 * s, .05), '#1a1a1a', [0, .5 * s, .91 * s]); },
  cloudpix: (p, s) => { p(box(2.4 * s, .6 * s, 1 * s), '#ffffff', [0, 5 * s, 0]); p(box(1.4 * s, .6 * s, 1 * s), '#ffffff', [0, 5.5 * s, 0]); },
  column: (p, s, f) => { const c = mixHex('#f2efe6', f, .15); p(cyl(.35 * s, .4 * s, 2.6 * s, 12), c, [0, 1.3 * s, 0]); p(box(1 * s, .25 * s, 1 * s), c, [0, 2.7 * s, 0]); p(box(1 * s, .2 * s, 1 * s), c, [0, .1 * s, 0]); },
  hedge: (p, s, f) => p(new RoundedBoxGeometry(2.4 * s, 1 * s, 1 * s, 2, .3), mixHex('#4a9a4a', f, .2), [0, .5 * s, 0]),
  constellation: (p, s, f, st, glow) => { for (let i = 0; i < 4; i++) glow(new THREE.OctahedronGeometry(.18), '#f6e3a1', [(i - 1.5) * .9, 3 + Math.sin(i * 2) * .6, 0]); },
  /* hub landmarks */
  gate: (p, s, f) => { const c = mixHex('#f2efe6', f, .2); for (const x of [-1, 1]) p(cyl(.4, .5, 4.5 * s, 10), c, [x * 4 * s, 2.25 * s, 0]); p(tor(4 * s, .3 * s, Math.PI), mixHex('#d4a520', f, .2), [0, 4.4 * s, 0]); },
  clockspire: (p, s, f, st, glow) => { const c = mixHex('#e8dcc0', f, .2); p(cyl(.5 * s, .9 * s, 9 * s, 12), c, [0, 4.5 * s, 0]); p(tor(2 * s, .14 * s), '#d4a520', [0, 7.4 * s, 0], [Math.PI / 2 - .4, 0, 0]); p(tor(2.6 * s, .1 * s), '#d4a520', [0, 7.4 * s, 0], [Math.PI / 2 + .5, .6, 0]); glow(sph(.6 * s), '#ffd24a', [0, 9.4 * s, 0]); },
  overlook: (p, s, f, st) => { p(cyl(2.4 * s, 2.6 * s, .5, 20), mixHex('#f2efe6', f, .2), [0, .25, 0]); p(cyl(2 * s, 2 * s, .52, 20), st.night ? '#2a5a9a' : '#7fc0e8', [0, .27, 0]); p(cyl(.3, .4, 1.8 * s, 8), '#e8e4dc', [0, 1.2 * s, 0]); p(sph(.6 * s), '#f6f0d0', [0, 2.4 * s, 0]); },
  carousel: (p, s, f, st, glow) => { p(cyl(4 * s, 4.2 * s, .4, 24), mixHex('#f2efe6', f, .2), [0, .2, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; p(cyl(.12, .12, 3 * s, 6), '#d4a520', [Math.cos(a) * 3.4 * s, 1.7 * s, Math.sin(a) * 3.4 * s]); } const d = new THREE.SphereGeometry(4 * s, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2); p(d, mixHex('#4a6ad8', f, .2), [0, 3.1 * s, 0], 0, [1, .55, 1]); glow(sph(.5 * s), '#ffd24a', [0, 5.6 * s, 0]); },
  pool: (p, s, f, st) => { p(cyl(5 * s, 5.2 * s, .35, 24), mixHex('#e8e4dc', f, .2), [0, .17, 0], 0, [1, 1, .6]); p(cyl(4.6 * s, 4.6 * s, .38, 24), st.night ? '#21487e' : '#8cc8ec', [0, .2, 0], 0, [1, 1, .6]); },
  hotel: (p, s, f, st, glow) => { const c = mixHex('#f2e6c8', f, .2); p(box(14 * s, 5 * s, 4 * s), c, [0, 2.5 * s, 0]); p(box(4 * s, 9 * s, 4 * s), c, [0, 4.5 * s, 0]); glow(sph(1.2 * s), '#ffd24a', [0, 9.6 * s, 0]); for (let i = -5; i <= 5; i++) for (let j = 0; j < 2; j++) if (Math.abs(i) > 1 || j > 0) glow(box(.6 * s, .7 * s, .05), st.night ? '#ffd86a' : '#9fc8f0', [i * 1.2 * s, (1.6 + j * 1.8) * s, 2.03 * s]); },
  coaster: (p, s, f) => { const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2; pts.push(V(Math.sin(t) * 6 * s, 3 + Math.sin(t * 3) * 2.5 + Math.cos(t) * 1.5, Math.cos(t) * 20 * s)); } const cur = new THREE.CatmullRomCurve3(pts, true); p(new THREE.TubeGeometry(cur, 120, .22, 6, true), '#e8402a'); for (let i = 0; i < 16; i++) { const q = cur.getPoint(i / 16); p(cyl(.1, .1, q.y, 5), '#c8c8c8', [q.x, q.y / 2, q.z]); } },
  portal: (p, s, f) => { for (const x of [-1, 1]) p(cyl(.35, .45, 4.2 * s, 8), shadeHex(f, -.15), [x * 2.4 * s, 2.1 * s, 0]); p(tor(2.4 * s, .3 * s, Math.PI), f, [0, 4.2 * s, 0]); p(sph(.4 * s), '#ffd24a', [0, 6.8 * s, 0]); },
};
/* Build all props into merged meshes: one solid, one glowing. items = [{k,x,z,s,f,rot}] */
export function buildScenery(items, st) {
  const solid = [], glow = [];
  for (const it of items) {
    const fn = PROPS[it.k]; if (!fn) continue;
    const m = new THREE.Matrix4().compose(V(it.x, 0, it.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rot || 0, 0)), V(1, 1, 1));
    const P = (geo, c, pp, r, s) => { const g = place(paint(geo, c), pp, r, s); g.applyMatrix4(m); solid.push(g); };
    const Gl = (geo, c, pp, r, s) => { const g = place(paint(geo, c), pp, r, s); g.applyMatrix4(m); glow.push(g); };
    fn(P, it.s || 1, it.f, st, Gl);
  }
  const grp = new THREE.Group();
  for (let i = 0; i < solid.length; i += 400) { const g = merge(solid.slice(i, i + 400)); const mesh = new THREE.Mesh(g, registerTint(toonMat({ vertexColors: true }))); grp.add(mesh); if (!st.pixel) grp.add(new THREE.Mesh(g, outlineMat(.05))); }
  if (glow.length) grp.add(new THREE.Mesh(merge(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return grp;
}
