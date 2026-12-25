/* =====================================================================
   Uni-mons — PARK LANDMARKS
   Places the big set pieces from LANDMARK_MODELS (data.js) on the 3D map:
   Frankenstein's manor, the Viking hall, the Ministry, the castle
   mountain, the carousel, the coaster, the hotel ...
   - resolveLandmarks() turns the data table into map positions (GPS
     lat/lon -> map with the game's geoToMap, or a map spot, or a portal)
   - buildLandmarks() makes one group per landmark. The .glb loads lazily
     and gets the game's toon material + ink outline; until it arrives
     (or if it fails) the old procedural prop stands in.
   - When the camera's target (you) walks inside a landmark it fades so it
     never hides you, your buddy or a wild Uni.
   Files come from tools/blender/make_landmarks.py (see docs/LANDMARKS.md).
   ===================================================================== */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, buildScenery, registerInk, registerTint } from './models.js?v=20261225.2244';

const DIR = 'models/landmarks/';
const DEG = Math.PI / 180;

/* data table -> [{ id, land, file, x, y, rot, s, clear, replaces, replaceRadius, fallback, label }] (map units, radians) */
export function resolveLandmarks(list, { toMap, portals = [], hub = [1000, 990] } = {}) {
  const out = [];
  for (const d of list || []) {
    let x, y, faceTo = null, rot = 0;
    if (d.portal) {
      const p = portals.find((q) => q.land === d.portal); if (!p) continue;
      [x, y] = p.from; faceTo = [2 * p.from[0] - p.to[0], 2 * p.from[1] - p.to[1]];   // front looks back along the path, at the hub
    } else if (Array.isArray(d.at)) [x, y] = d.at;
    else if (typeof d.lat === 'number' && typeof d.lon === 'number' && toMap) { const m = toMap(d.lat, d.lon); x = m.x; y = m.y; }
    else continue;
    if (d.face === 'hub') faceTo = hub; else if (Array.isArray(d.face)) faceTo = d.face;
    if (faceTo) rot = Math.atan2(faceTo[0] - x, faceTo[1] - y);      // +z (the model's front) toward the target
    rot += (d.rot || 0) * DEG;
    out.push({ id: d.id, land: d.land, name: d.name, file: d.file || DIR + d.id + '.glb', x, y, rot, s: d.scale || 1,
      clear: d.clear ?? 40, replaces: d.replaces || [], replaceRadius: d.replaceRadius ?? 120, fallback: d.fallback || null, label: d.label || null, labelY: d.labelY || 12 });
  }
  return out;
}

/* ---------- loading: one fetch per file, geometry shared by every copy ---------- */
const CACHE = new Map();      // url -> { p, solid, glow, outline, failed }
let LOADER = null;
// the files are compressed (meshopt + quantized positions/normals, tools/blender/squash_glb.mjs): the loader needs the decoder
function loader() { return LOADER || (LOADER = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js').catch(() => null)]).then(([m, mo]) => { const l = new m.GLTFLoader(); if (mo?.MeshoptDecoder) l.setMeshoptDecoder(mo.MeshoptDecoder); return l; })); }
/* quantized (int8/int16) or interleaved attributes -> plain floats, so world transforms and merging work */
function plainFloat(geo, k) {
  const a = geo.attributes[k]; if (!a || (a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute)) return;
  const n = a.count, size = a.itemSize, out = new Float32Array(n * size), get = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) out[i * size + c] = a[get[c]](i);
  geo.setAttribute(k, new THREE.BufferAttribute(out, size));
}
function load(url) {
  let e = CACHE.get(url);
  if (e) return e;
  e = { p: null, solid: null, glow: null, outline: null, failed: false };
  e.p = loader().then((l) => l.loadAsync(url)).then((g) => {
    const solid = [], glow = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k); else plainFloat(geo, k);
      geo.applyMatrix4(o.matrixWorld);
      (o.userData.unis_glow || /_glow$/.test(o.name) ? glow : solid).push(geo);
    });
    const join = (list) => !list.length ? null : list.length === 1 ? list[0] : mergeAll(list);
    e.solid = join(solid); e.glow = join(glow);
    if (e.solid) e.outline = outlineGeometry(e.solid);
    for (const geo of [e.solid, e.glow, e.outline]) if (geo) geo.userData.keep = true;   // shared by every copy: never disposed
    return e;
  }).catch((err) => { e.failed = true; console.warn('[landmarks] could not load', url, err?.message || err); throw err; });
  e.p.catch(() => {});
  CACHE.set(url, e);
  return e;
}
function mergeAll(list) {
  // small local merge (all files share position/normal/color)
  const idx = list.map((g) => g.index ? g.toNonIndexed() : g);
  const n = idx.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    if (!idx.every((g) => g.attributes[k])) continue;
    const size = idx[0].attributes[k].itemSize, arr = new Float32Array(n * size); let o = 0;
    for (const g of idx) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) arr[o++] = a.getComponent(i, c); }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return out;
}
/* the ink outline is the hull pushed out along SMOOTH normals, so flat-shaded corners don't crack */
function outlineGeometry(g) {
  const p = new THREE.BufferGeometry(); p.setAttribute('position', g.attributes.position.clone()); if (g.index) p.setIndex(g.index.clone());
  const m = mergeVertices(p, 1e-3); m.computeVertexNormals(); return m;
}
let OUTLINE = null;
function outlineMaterial() {
  if (OUTLINE) return OUTLINE;
  const m = registerInk(new THREE.MeshBasicMaterial({ color: 0x1e1a24, side: THREE.BackSide }));
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * 0.055;'); };
  m.customProgramCacheKey = () => 'landmark-outline'; m.userData.keep = true;
  return (OUTLINE = m);
}

/* ---------- fading when you walk inside one ---------- */
const _ray = new THREE.Vector3(), _hit = new THREE.Vector3();
function cameraTarget(cam) {
  // the world view always looks at a point 1.5 above the ground: find it on the camera's forward ray
  cam.getWorldDirection(_ray); if (_ray.y > -0.05) return null;
  const t = (1.5 - cam.position.y) / _ray.y; return _hit.copy(cam.position).addScaledVector(_ray, t);
}
function setFade(o, on) {
  if (o.faded === on) return; o.faded = on;
  for (const m of o.mats) { m.transparent = on; m.opacity = on ? 0.28 : 1; m.depthWrite = !on; m.needsUpdate = true; }
  if (o.outline) o.outline.visible = !on;
}

/* ---------- build the map's landmark group ----------
   items: resolved landmarks in 3D units: { id, file, x, z, rot, s, clear (3D units),
          fallbackProps: [buildScenery items in 3D units, shown only if the file is slow or fails] } */
export function buildLandmarks(items, st = {}) {
  const grp = new THREE.Group(); grp.name = 'landmarks';
  for (const it of items) {
    const root = new THREE.Group(); root.name = 'landmark:' + (it.id || it.file);
    root.position.set(it.x, 0, it.z); root.rotation.y = it.rot || 0;
    grp.add(root);
    // stand-in props in world space (3D units): the props this model replaces, or its own fallback
    const fb = (it.fallbackProps && it.fallbackProps.length) ? buildScenery(it.fallbackProps, st) : null;
    if (fb) { fb.visible = false; grp.add(fb); }
    const e = load(it.file);
    const attach = () => {
      if (fb) grp.remove(fb);
      const body = new THREE.Group(); body.scale.setScalar(it.s || 1); root.add(body);
      const mats = [];
      if (e.solid) { const m = registerTint(toonMat({ vertexColors: true })); mats.push(m); body.add(new THREE.Mesh(e.solid, m)); }
      if (e.glow) { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(m); body.add(new THREE.Mesh(e.glow, m)); }
      let outline = null;
      if (e.outline && !(st.pixel > 1)) { outline = new THREE.Mesh(e.outline, outlineMaterial()); body.add(outline); }
      const state = { mats, outline, faded: false };
      const r2 = Math.pow((it.clear || 4) * .8, 2);
      const probe = body.children[0];
      if (probe) probe.onAfterRender = (_r, _s, cam) => {   // after: the outline goes from the next picture on, so fading in the same one would flash it black
        const t = cameraTarget(cam); if (!t) return;
        const dx = t.x - root.position.x, dz = t.z - root.position.z;
        setFade(state, dx * dx + dz * dz < r2);
      };
    };
    if (e.solid || e.glow) attach();
    else {
      const timer = setTimeout(() => { if (fb) fb.visible = true; }, 1200);   // slow network: show the stand-in meanwhile
      e.p.then(() => { clearTimeout(timer); attach(); }).catch(() => { clearTimeout(timer); if (fb) fb.visible = true; });
    }
  }
  return grp;
}

/* warm the cache (e.g. on the title screen) — returns a Promise */
export function preloadLandmarks(list) { return Promise.allSettled((list || []).map((d) => load(d.file || DIR + d.id + '.glb').p)); }
