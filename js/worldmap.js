/* =====================================================================
   Uni-mons — REAL-WORLD MAP
   Outside the park the map is built from real OpenStreetMap data around
   you (vector tiles from OpenFreeMap, see docs/WORLDMAP.md): ground and
   green areas, water, roads and paths, and simple 3D buildings with toon
   shading, all in the colours of your map style. Inside the park the
   hand-made park map is drawn as before and the real streets surround it.

   COORDINATES
   The game works in map units (2 per metre, see GEO in data.js). A
   "frame" turns GPS lat/lon into map units:
   - the PARK frame is exactly geoToMap() in game.js (anchored on the
     carousel), used anywhere within WORLD_MAP.parkFrameMetres of the park,
     so the park map and the real streets line up;
   - farther away a ROAMING frame is anchored where you are and put at
     WORLD_MAP.roamOrigin (far from the park's 0..2000 square). When you
     walk WORLD_MAP.rebaseMetres from its anchor it is re-anchored on you
     (a floating origin), and everything on the map is shifted by the same
     amount, so numbers stay small anywhere on Earth.
   Tile geometry is built in metres from each tile's corner, and each tile
   is a group placed in the frame, so a re-base only moves a few groups.

   WHAT THE GAME CALLS (js/game.js)
     WM.attach(view, hooks)     once, with the WorldView
     WM.setStyle(styleId)       after buildMap(): the colours to use
     WM.geoToMap(lat, lon)      GPS fix in real-world mode -> {x, y, shift}
     WM.useParkFrame()          back on the park map
     WM.frame(dt, state)        every map frame: loads, builds, unloads tiles
     WM.landAt(x, y, sticky)    the land ("biome") at a spot, from the map data
     WM.spawnLand(x, y)         a land picked for a new spawn (biome weighted)
     WM.spotOk(x, y, land)      not inside a building, not in water (unless
                                that land's Unis like water)
     WM.probeGeo(lat, lon)      what's at a spot from the map data (for js/places.js:
                                safe spots for healing, leaders and bosses); asks
                                for that tile to load when it isn't here yet
   ===================================================================== */
import * as THREE from 'three';
import { toonMat, mixHex, shadeHex } from './models.js?v=20261225.0651';
import { prepareTile, AREA_KINDS, LINE_KINDS, tileLat, tileLon, tileMetres, pip, buffersOf } from './worldtile.js?v=20261225.0651';
import { isGzip } from './mvt.js?v=20261225.0651';
import { themeMaterial, setWorldStyle, themeGround, roadLook, fogMul } from './themes.js?v=20261225.0651';

const K = 0.1;                                   // map units -> 3D units (same as scenes.js)
const DEG = Math.PI / 180;
const SPH = 111319.49079327357;                  // metres per degree on the tile sphere
const AK = Object.fromEntries(AREA_KINDS.map((k, i) => [k, i])), LK = Object.fromEntries(LINE_KINDS.map((k, i) => [k, i]));

/* ---------- settings (WORLD_MAP in data.js; these are only fallbacks) ---------- */
const DEF = {
  source: { tilejson: 'https://tiles.openfreemap.org/planet', tiles: null, zoom: 14, attribution: [] },
  playAnywhere: true, surroundPark: true, parkFrameMetres: 3000, rebaseMetres: 1500, roamOrigin: [-20000, -20000],
  loadRadiusMetres: 850, lodNearMetres: 450, chunksPerTile: 4, buildBudgetMs: 8, unloadFactor: 1.3,
  cache: { name: 'epic-map-v1', maxAgeDays: 7, maxTiles: 150, memoryTiles: 8 }, maxConcurrentFetches: 2, useWorker: true,
  buildings: { heightPerMetre: 0.4, softCapMetres: 24, aboveCap: 0.25, minHeight: 0.8, maxHeight: 14, defaultMetres: 6, hipRoofMaxArea: 320, roofPitch: 0.45, farMinArea: 60, edges: true },
  roads: { widths: {}, casing: 1.4, bridgeCasing: 2 },
  trees: { park: 3, wood: 9, cemetery: 2, maxPerChunk: 90, scale: 1 },
  biomeLands: ['hub', 'gloom', 'dragon', 'arcane', 'pixel'], biomes: {}, biomeCells: 16, biomeMinScore: 1, biomeHysteresis: 1.3, factionWeight: 1.5, anyLandWeight: 0.3,
  waterLands: ['dragon'], parkPad: 30, palette: { base: {} },
};
let CFGC = null;
function cfg() {
  if (CFGC) return CFGC;
  const W = typeof WORLD_MAP !== 'undefined' ? WORLD_MAP : {};
  const out = { ...DEF, ...W };
  for (const k of ['source', 'cache', 'buildings', 'roads', 'trees']) out[k] = { ...DEF[k], ...(W[k] || {}) };
  return (CFGC = out);
}
const Z = () => cfg().source.zoom || 14;
const geo = () => (typeof GEO !== 'undefined' ? GEO : { anchorLat: 0, anchorLon: 0, anchorMap: [1000, 1000], unitsPerMetre: 2, rotation: 0 });
const SK = () => geo().unitsPerMetre * K;        // metres -> 3D units

/* ---------- frames ---------- */
let frameSeq = 0;
function makeFrame(park, lat0, lon0, ox, oy) { return { id: ++frameSeq, park, lat0, lon0, ox, oy, mE: Math.cos(lat0 * DEG) * 111320, mN: 110850 }; }
function parkFrame() { const g = geo(); return makeFrame(true, g.anchorLat, g.anchorLon, g.anchorMap[0], g.anchorMap[1]); }
function f2m(F, lat, lon) {
  const g = geo(), a = g.rotation * DEG, s = g.unitsPerMetre, E = (lon - F.lon0) * F.mE, N = (lat - F.lat0) * F.mN;
  return [F.ox + s * (E * Math.cos(a) + N * Math.sin(a)), F.oy + s * (E * Math.sin(a) - N * Math.cos(a))];
}
function m2f(F, x, y) {
  const g = geo(), a = g.rotation * DEG, s = g.unitsPerMetre, dx = (x - F.ox) / s, dy = (y - F.oy) / s;
  const E = dx * Math.cos(a) + dy * Math.sin(a), N = dx * Math.sin(a) - dy * Math.cos(a);   // the map turn is its own inverse
  return [F.lat0 + N / F.mN, F.lon0 + E / F.mE];
}
const metresTo = (lat1, lon1, lat2, lon2) => Math.hypot((lat2 - lat1) * 110850, (lon2 - lon1) * Math.cos(lat1 * DEG) * 111320);
/* fractional tile coordinates */
function tileXY(lat, lon, z) { const n = 2 ** z, la = Math.max(-85.05, Math.min(85.05, lat)) * DEG; return [(lon + 180) / 360 * n, (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n]; }

/* ---------- small helpers ---------- */
const C3 = new THREE.Color();
const lin = (hex) => { C3.set(hex); return [C3.r, C3.g, C3.b]; };
function hash(a, b, c = 0) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

/* triangle soup builder: positions, colours and flat normals in growing typed arrays */
/* pat: optional per-vertex pattern id for the map theme's shader (js/themes.js):
   0 ground, 1 water, 2 parks/woods, 3 road, 4 road edge, 5 trail marks. Set soup.pat before adding. */
class Soup {
  constructor(n = 3072, withPat = false) { this.p = new Float32Array(n); this.c = new Float32Array(n); this.q = new Float32Array(n); this.k = 0; this.m = withPat ? new Float32Array(n / 3) : null; this.pat = 0; }
  room() { if (this.k + 9 <= this.p.length) return; for (const a of ['p', 'c', 'q']) { const b = new Float32Array(this[a].length * 2); b.set(this[a]); this[a] = b; } if (this.m) { const b = new Float32Array(this.m.length * 2); b.set(this.m); this.m = b; } }
  put(ax, ay, az, bx, by, bz, cx, cy, cz, col, nx, ny, nz) {
    this.room(); const p = this.p, c = this.c, q = this.q, k = this.k;
    if (this.m) { const v = k / 3; this.m[v] = this.m[v + 1] = this.m[v + 2] = this.pat; }
    p[k] = ax; p[k + 1] = ay; p[k + 2] = az; p[k + 3] = bx; p[k + 4] = by; p[k + 5] = bz; p[k + 6] = cx; p[k + 7] = cy; p[k + 8] = cz;
    for (let i = 0; i < 9; i += 3) { c[k + i] = col[0]; c[k + i + 1] = col[1]; c[k + i + 2] = col[2]; q[k + i] = nx; q[k + i + 1] = ny; q[k + i + 2] = nz; }
    this.k += 9;
  }
  /* flat ground triangle: made to face +Y (counter-clockwise seen from above) */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, col) {
    if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) this.put(ax, ay, az, cx, cy, cz, bx, by, bz, col, 0, 1, 0);
    else this.put(ax, ay, az, bx, by, bz, cx, cy, cz, col, 0, 1, 0);
  }
  /* a triangle whose face should point along (hx, hy, hz) */
  triN(ax, ay, az, bx, by, bz, cx, cy, cz, col, hx, hy, hz) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const l = Math.hypot(fx, fy, fz) || 1;
    fx /= l; fy /= l; fz /= l;
    if (fx * hx + fy * hy + fz * hz < 0) this.put(ax, ay, az, cx, cy, cz, bx, by, bz, col, -fx, -fy, -fz);
    else this.put(ax, ay, az, bx, by, bz, cx, cy, cz, col, fx, fy, fz);
  }
  /* same with [x, y, z] corners */
  triA(a, b, c, col, hx, hy, hz) { this.triN(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col, hx, hy, hz); }
  get n() { return this.k / 9; }
  geometry() {
    if (!this.k) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.k), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.k), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.q.slice(0, this.k), 3));
    if (this.m) g.setAttribute('pat', new THREE.BufferAttribute(this.m.slice(0, this.k / 3), 1));
    g.computeBoundingSphere(); return g;
  }
}
/* line segments builder */
class Lines {
  constructor() { this.p = new Float32Array(3072); this.c = new Float32Array(3072); this.k = 0; }
  add(ax, ay, az, bx, by, bz, col) {
    if (this.k + 6 > this.p.length) for (const a of ['p', 'c']) { const b = new Float32Array(this[a].length * 2); b.set(this[a]); this[a] = b; }
    const p = this.p, c = this.c, k = this.k; p[k] = ax; p[k + 1] = ay; p[k + 2] = az; p[k + 3] = bx; p[k + 4] = by; p[k + 5] = bz;
    c[k] = c[k + 3] = col[0]; c[k + 1] = c[k + 4] = col[1]; c[k + 2] = c[k + 5] = col[2]; this.k += 6;
  }
  geometry() { if (!this.k) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.k), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.k), 3)); g.computeBoundingSphere(); return g; }
}

/* clip a closed ring (flat [x,y,...]) to an axis-aligned box (Sutherland–Hodgman) */
function clipRing(r, x0, y0, x1, y1) {
  let pts = r;
  const edge = (inside, cut) => {
    const out = [], n = pts.length; if (!n) return out;
    for (let i = 0; i < n; i += 2) {
      const ax = pts[(i - 2 + n) % n], ay = pts[(i - 1 + n) % n], bx = pts[i], by = pts[i + 1], ia = inside(ax, ay), ib = inside(bx, by);
      if (ib) { if (!ia) out.push(...cut(ax, ay, bx, by)); out.push(bx, by); } else if (ia) out.push(...cut(ax, ay, bx, by));
    }
    return out;
  };
  const atX = (X) => (ax, ay, bx, by) => [X, ay + (by - ay) * (X - ax) / (bx - ax)], atY = (Y) => (ax, ay, bx, by) => [ax + (bx - ax) * (Y - ay) / (by - ay), Y];
  pts = edge((x) => x >= x0, atX(x0)); pts = edge((x) => x <= x1, atX(x1)); pts = edge((x, y) => y >= y0, atY(y0)); pts = edge((x, y) => y <= y1, atY(y1));
  return pts.length >= 6 ? pts : null;
}

/* ---------- materials (shared; never disposed by disposeTree) ---------- */
/* see-through: buildings between the camera and you are drawn with every
   other pixel left out (a soft "x-ray" hole), so you never lose your explorer */
export const XRAY = { uXP: { value: new THREE.Vector3() }, uXC: { value: new THREE.Vector3() }, uXR: { value: 3 } };
function xray(m) {
  m.userData.xray = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, XRAY);
    sh.vertexShader = 'varying vec3 vXW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vXW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform vec3 uXP; uniform vec3 uXC; uniform float uXR; varying vec3 vXW;\n' + sh.fragmentShader.replace('void main() {', `void main() {
  vec3 xab = uXP - uXC; float xt = clamp(dot(vXW - uXC, xab) / dot(xab, xab), 0.0, 1.0);
  if (xt < 0.96 && length(vXW - (uXC + xab * xt)) < uXR && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;`);
  };
  m.customProgramCacheKey = () => 'epic-xray-' + m.type;
  return m;
}
let MAT = null;
function materials() {
  if (MAT) return MAT;
  const keep = (m) => { m.userData.keep = true; return m; };
  const flat = () => keep(new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false }));
  MAT = { areas: flat(), casing: flat(), fills: flat(), bld: keep(xray(toonMat({ vertexColors: true }))), lines: keep(xray(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .75 }))) };
  // the map theme's paper, ink and pattern layers (js/themes.js; off for the classic look)
  themeMaterial(MAT.areas, 'flat'); themeMaterial(MAT.casing, 'flat'); themeMaterial(MAT.fills, 'flat'); themeMaterial(MAT.bld, 'bld'); themeMaterial(MAT.lines, 'line');
  return MAT;
}
const RO = { skirt: -10, areas: -6, casing: -5, fills: -4 };   // flat layers are painted in this order (they don't write depth)

/* ---------- palette ---------- */
function palette(styleId) {
  const P = cfg().palette || {}, st = (typeof MAP_STYLES !== 'undefined' && MAP_STYLES[styleId]) || {};
  const sty = P[styleId] || {}, base = { ...(P.base || {}) };
  if (sty.road) for (const k of Object.keys(base)) if (k.startsWith('road_') && k !== 'road_rail') delete base[k];   // a style's own road colour wins over the base road shades
  const p = { ...base, ...sty };
  // "auto" ground = the same colour the park map uses outside its paths, so the park edge blends in
  if (!p.ground || p.ground === 'auto') p.ground = themeGround(styleId) || (st.pixel > 1 ? '#7cd46a' : st.night ? '#0a1230' : mixHex(st.paper || '#e6dcc2', '#4a6a3a', .32));
  for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && v.startsWith('ground')) { const m = /ground([+-][\d.]+)/.exec(v); p[k] = m ? shadeHex(p.ground, +m[1]) : p.ground; }
  const L = {};
  for (const k of [...AREA_KINDS, 'ground', 'waterEdge', 'parkEdge', 'casing', 'bridgeCasing', 'ink', 'tree', 'pine', 'trunk', 'river']) L[k] = lin(p[k] || p.ground);
  L.fill = Object.fromEntries(LINE_KINDS.map((k) => [k, lin(p['road_' + k] || p.road || '#f6f0e2')]));
  const rw = (h) => ({ r: lin(h), w: lin(shadeHex(h, p.wallShade ?? -0.16)) });   // roof colour + its darker walls
  L.roofs = (p.roofs || ['#f2ede4']).map(rw); L.tall = (p.tallRoofs || p.roofs || ['#e8e4f0']).map(rw);
  L.hex = p; return L;
}

/* =====================================================================
   THE MAP
   ===================================================================== */
export const WM = {
  view: null, hooks: {}, F: null, root: null, styleId: null, pal: null,
  tiles: new Map(),      // "z/x/y" -> { state, data, group, chunks: Map, used, tries, retryAt }
  queue: [], fetching: 0, active: false, parkShown: true, overlay: false, stickyLand: null,
  extra: new Map(),      // tile key -> when js/places.js last asked for it (loaded even if a bit outside the ring)
  loader: null,          // tests: async (z, x, y) => Uint8Array | null
  last: { at: -1, lat: null, lon: null }, t: 0, attrib: null, tj: null,
  counters: { fetched: 0, cacheHits: 0, failed: 0, built: 0, disposed: 0 },

  attach(view, hooks = {}) {
    this.view = view; this.hooks = hooks; if (!this.F) this.F = parkFrame();
    this.root = new THREE.Group(); this.root.name = 'worldmap'; view.scene.add(this.root);
    this.makeAttribution();
  },
  get frameId() { return this.F?.id; },
  get isParkFrame() { return !!this.F?.park; },
  playAnywhere() { return cfg().playAnywhere !== false; },

  /* ---------- style ---------- */
  setStyle(styleId) {
    if (!this.view) return;
    setWorldStyle(styleId); materials();   // theme textures + shader switches first (road looks depend on them)
    this.styleId = styleId; this.pal = palette(styleId); this.look = roadLook();
    if (this.view.skirt) this.savedSkirt = this.view.skirt.material.color.getHex();
    this.rebuildAll();
  },
  rebuildAll() { for (const t of this.tiles.values()) for (const [k, c] of t.chunks) { this.dropChunk(t, k, c); } },

  /* ---------- GPS -> map ---------- */
  geoToMap(lat, lon) {
    const c = cfg(), g = geo(), dPark = metresTo(g.anchorLat, g.anchorLon, lat, lon), old = this.F;
    let F = old;
    const wantPark = F.park ? dPark < c.parkFrameMetres + 200 : dPark < c.parkFrameMetres;
    if (wantPark && !F.park) F = parkFrame();
    else if (!wantPark && (F.park || metresTo(F.lat0, F.lon0, lat, lon) > c.rebaseMetres)) F = makeFrame(false, lat, lon, c.roamOrigin[0], c.roamOrigin[1]);
    let shift = null;
    if (F !== old) { const a = f2m(old, lat, lon), b = f2m(F, lat, lon); shift = [b[0] - a[0], b[1] - a[1]]; this.setFrame(F, shift); }
    const [x, y] = f2m(this.F, lat, lon);
    return { x, y, shift, metres: dPark };
  },
  useParkFrame() { if (!this.F.park) this.setFrame(parkFrame(), null); },
  setFrame(F, shift) {
    const wasPark = this.F?.park; this.F = F;
    for (const t of this.tiles.values()) if (t.group) this.placeTile(t);
    if (shift && this.view) { this.view.target.x += shift[0] * K; this.view.target.z += shift[1] * K; }
    if (wasPark !== F.park) for (const t of this.tiles.values()) for (const [k, ch] of t.chunks) if (ch.hidePark !== this.hidesPark()) this.dropChunk(t, k, ch);
  },
  mapToGeo(x, y) { const [lat, lon] = m2f(this.F, x, y); return { lat, lon }; },
  geoToMapNow(lat, lon) { const [x, y] = f2m(this.F, lat, lon); return { x, y }; },

  /* the park map's 2000 x 2000 square (only real while the park frame is used) */
  inParkSquare(x, y, pad = cfg().parkPad) { const W = (typeof TUNING !== 'undefined' && TUNING.worldSize) || 2000; return this.F.park && x > -pad && y > -pad && x < W + pad && y < W + pad; },
  hidesPark() { return this.F.park && this.parkShown; },

  /* ---------- per frame ---------- */
  frame(dt, s) {
    if (!this.view || !this.pal) return;
    this.t += dt;
    const c = cfg(), v = this.view;
    this.overlay = !!s.overlay;
    if (!s.real && !this.F.park && !s.overlay) this.useParkFrame();
    const parkShown = s.overlay || !s.real || this.F.park;
    const active = !s.overlay && (s.real || (c.surroundPark && this.F.park));
    if (parkShown !== this.parkShown) { this.parkShown = parkShown; for (const t of this.tiles.values()) for (const [k, ch] of t.chunks) if (ch.hidePark !== this.hidesPark()) this.dropChunk(t, k, ch); }
    if (v.ground) v.ground.visible = parkShown; if (v.props) v.props.visible = parkShown; for (const l of v.labels || []) l.visible = parkShown;
    this.active = active; this.root.visible = active;
    if (v.skirt) {
      if (active) { v.skirt.material.color.setRGB(...this.pal.ground); v.skirt.renderOrder = RO.skirt; if (!this.F.park) v.skirt.position.set(s.px * K, -.05, s.py * K); else v.skirt.position.set(100, -.05, 100); }
      else if (this.savedSkirt != null) { v.skirt.material.color.setHex(this.savedSkirt); v.skirt.position.set(100, -.05, 100); v.skirt.renderOrder = 0; }
    }
    { const want = active && s.show !== false; if (want !== this.creditOn) { this.creditOn = want; this.showCredit(want); } }   // corner credit: once per opening of the real map
    if (!active) return;
    // fog: the loaded ring fades out before its edge
    if (v.scene.fog) { const R3 = c.loadRadiusMetres * SK(), fm = fogMul(v); v.scene.fog.far = (R3 + v.dist * .35) * Math.min(1, fm.far); v.scene.fog.near = v.scene.fog.far * .45 * fm.near; }
    XRAY.uXP.value.set(s.px * K, 1.1, s.py * K); XRAY.uXC.value.copy(v.cam.position); XRAY.uXR.value = 2.2 + v.dist * .05;
    const [lat, lon] = m2f(this.F, s.px, s.py);
    this.player = { lat, lon, x: s.px, y: s.py };
    if (this.t - this.last.at > .4 || this.last.lat == null || metresTo(this.last.lat, this.last.lon, lat, lon) > 25) { this.last = { at: this.t, lat, lon }; this.plan(lat, lon); }
    this.buildSome();
  },

  /* decide which tiles and chunks we need around (lat, lon) */
  plan(lat, lon) {
    const c = cfg(), z = Z(), [fx, fy] = tileXY(lat, lon, z), tm = tileMetres(z, Math.floor(fy)), R = c.loadRadiusMetres, r = R / tm;
    const need = new Set();
    for (let ty = Math.floor(fy - r); ty <= Math.floor(fy + r); ty++) for (let tx = Math.floor(fx - r); tx <= Math.floor(fx + r); tx++) {
      const n = 2 ** z; if (ty < 0 || ty >= n) continue; const wx = ((tx % n) + n) % n;
      const dx = Math.max(tx - fx, 0, fx - (tx + 1)), dy = Math.max(ty - fy, 0, fy - (ty + 1));
      if (Math.hypot(dx, dy) * tm <= R) need.add(`${z}/${wx}/${ty}`);
    }
    for (const [key, at] of this.extra) { if (this.t - at > 90) this.extra.delete(key); else if (key.startsWith(z + '/')) need.add(key); }   // tiles js/places.js is looking at
    for (const key of need) { let t = this.tiles.get(key); if (!t) { const [, x, y] = key.split('/').map(Number); t = { key, z, x, y, state: 'new', chunks: new Map(), tries: 0, retryAt: 0 }; this.tiles.set(key, t); } t.used = this.t; t.wanted = true; if (t.state === 'new' || (t.state === 'error' && this.t >= t.retryAt)) this.load(t); }
    // chunks to build (nearest first) and chunks to drop
    const n = c.chunksPerTile, want = [];
    for (const t of this.tiles.values()) {
      t.wanted = need.has(t.key);
      if (t.state !== 'ready') continue;
      const cw = t.data.tileM / n, px = (fx - t.x) * t.data.tileM, py = (fy - t.y) * t.data.tileM;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const dx = Math.max(i * cw - px, 0, px - (i + 1) * cw), dy = Math.max(j * cw - py, 0, py - (j + 1) * cw), d = Math.hypot(dx, dy), k = j * n + i, ch = t.chunks.get(k);
        if (d > R * c.unloadFactor) { if (ch) this.dropChunk(t, k, ch); continue; }
        if (d > R) continue;
        const lod = d < c.lodNearMetres ? 0 : 1;
        if (!ch || (ch.lod !== lod && !(ch.lod === 0 && d < c.lodNearMetres * 1.2))) want.push({ t, i, j, k, d, lod });
      }
      if (!t.chunks.size && !t.wanted) this.dropTileGroup(t);
    }
    want.sort((a, b) => a.d - b.d); this.queue = want;
    // forget decoded tiles we haven't needed for a while (keep the newest few)
    const ready = [...this.tiles.values()].filter((t) => t.state === 'ready' && !t.wanted && !t.chunks.size).sort((a, b) => b.used - a.used);
    for (const t of ready.slice(c.cache.memoryTiles)) { this.dropTileGroup(t); this.tiles.delete(t.key); }
  },
  buildSome() {
    if (!this.queue.length) return;
    const t0 = performance.now(), c = cfg();
    while (this.queue.length) {
      const q = this.queue.shift(); if (q.t.state !== 'ready' || !this.tiles.has(q.t.key)) continue;
      const old = q.t.chunks.get(q.k); if (old) this.dropChunk(q.t, q.k, old);
      const b0 = performance.now(), ch = this.buildChunk(q.t, q.i, q.j, q.lod), ms = performance.now() - b0; q.t.chunks.set(q.k, ch); this.counters.built++;
      this.counters.buildMs = (this.counters.buildMs || 0) + ms; this.counters.maxBuildMs = Math.max(this.counters.maxBuildMs || 0, Math.round(ms));
      if (performance.now() - t0 > c.buildBudgetMs) break;
    }
  },
  dropChunk(t, k, ch) { if (ch.group) { ch.group.parent?.remove(ch.group); ch.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } t.chunks.delete(k); this.counters.disposed++; },
  dropTileGroup(t) { for (const [k, ch] of t.chunks) this.dropChunk(t, k, ch); if (t.group) { this.root.remove(t.group); t.group = null; } },

  /* ---------- loading ---------- */
  load(t) {
    const c = cfg(); if (this.fetching >= c.maxConcurrentFetches) return;
    t.state = 'loading'; this.fetching++;
    this.fetchBytes(t.z, t.x, t.y).then((bytes) => this.prepare(bytes, t)).then((data) => {
      t.data = data; t.state = 'ready'; t.tries = 0; this.last.at = -1;   // re-plan next frame
    }).catch((e) => {
      t.state = 'error'; t.tries++; t.retryAt = this.t + Math.min(120, 5 * 2 ** t.tries); this.counters.failed++; this.lastError = String(e && e.message || e);
    }).finally(() => { this.fetching--; });
  },
  async prepare(bytes, t) {
    const c = cfg(), opts = { biomeLands: c.biomeLands, biomes: c.biomes, biomeCells: c.biomeCells, buildingDefaultMetres: c.buildings.defaultMetres, showTunnels: false };
    if (!bytes || !bytes.length) return prepareTile(new Uint8Array(0), t.z, t.x, t.y, opts);
    if (c.useWorker && typeof Worker !== 'undefined' && this.workerOk !== false) {
      try { return await this.inWorker(bytes, t, opts); } catch (e) { this.workerOk = false; }
    }
    await new Promise((r) => setTimeout(r, 0));
    return prepareTile(bytes, t.z, t.x, t.y, opts);
  },
  inWorker(bytes, t, opts) {
    if (!this.worker) {
      this.worker = new Worker(new URL('./worldtile.js', import.meta.url), { type: 'module' }); this.wseq = 0; this.wwait = new Map();
      this.worker.onmessage = (e) => { const w = this.wwait.get(e.data.id); if (!w) return; this.wwait.delete(e.data.id); e.data.error ? w.no(new Error(e.data.error)) : w.ok(e.data.tile); };
      this.worker.onerror = (e) => { for (const w of this.wwait.values()) w.no(e); this.wwait.clear(); this.workerOk = false; };
    }
    const id = ++this.wseq, copy = bytes.slice();
    return new Promise((ok, no) => { this.wwait.set(id, { ok, no }); this.worker.postMessage({ id, bytes: copy.buffer, z: t.z, x: t.x, y: t.y, cfg: opts }, [copy.buffer]); });
  },
  /* tile bytes: memory -> Cache Storage (with expiry) -> network */
  async fetchBytes(z, x, y) {
    if (this.loader) { const b = await this.loader(z, x, y); this.counters.fetched++; return b ? new Uint8Array(b) : null; }
    const c = cfg(), key = `https://epic-map-cache.invalid/${z}/${x}/${y}`, maxAge = c.cache.maxAgeDays * 864e5;
    let cache = null;
    try { cache = typeof caches !== 'undefined' ? await caches.open(c.cache.name) : null; } catch (e) { cache = null; }
    if (cache) { try { const hit = await cache.match(key); const at = +(hit?.headers.get('x-epic-saved') || 0); if (hit && Date.now() - at < maxAge) { this.counters.cacheHits++; return new Uint8Array(await hit.arrayBuffer()); } } catch (e) { } }
    let url = await this.tileUrl(z, x, y), r = await fetch(url, { credentials: 'omit' });
    if (r.status === 404 && !c.source.tiles) { this.tj = null; try { localStorage.removeItem('epic-map-tilejson'); } catch (e) { } url = await this.tileUrl(z, x, y); r = await fetch(url, { credentials: 'omit' }); }   // the weekly tile set moved on
    if (r.status === 204 || r.status === 404) return null;   // nothing mapped here (open sea)
    if (!r.ok) throw new Error('tile HTTP ' + r.status);
    let u = new Uint8Array(await r.arrayBuffer());
    if (isGzip(u) && typeof DecompressionStream !== 'undefined') u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    this.counters.fetched++;
    if (cache) { try { await cache.put(key, new Response(u, { headers: { 'content-type': 'application/x-protobuf', 'x-epic-saved': String(Date.now()) } })); this.pruneCache(cache); } catch (e) { } }
    return u;
  },
  async pruneCache(cache) {
    const c = cfg(); if (++this.prunes % 10 !== 1) return;
    try { const keys = await cache.keys(); if (keys.length <= c.cache.maxTiles) return; for (const k of keys.slice(0, keys.length - c.cache.maxTiles)) await cache.delete(k); } catch (e) { }
  },
  prunes: 0,
  async tileUrl(z, x, y) {
    const c = cfg(); let tpl = c.source.tiles;
    if (!tpl) {
      if (!this.tj) { try { const s = JSON.parse(localStorage.getItem('epic-map-tilejson') || 'null'); if (s && Date.now() - s.at < 864e5) this.tj = s.url; } catch (e) { } }
      if (!this.tj) { const r = await fetch(c.source.tilejson, { credentials: 'omit' }); if (!r.ok) throw new Error('TileJSON HTTP ' + r.status); const j = await r.json(); this.tj = j.tiles?.[0]; if (!this.tj) throw new Error('TileJSON has no tiles'); try { localStorage.setItem('epic-map-tilejson', JSON.stringify({ url: this.tj, at: Date.now() })); } catch (e) { } }
      tpl = this.tj;
    }
    return tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  },

  /* ---------- placing a tile in the frame ---------- */
  placeTile(t) {
    const F = this.F, d = t.data, [mx, my] = f2m(F, tileLat(t.y, t.z), tileLon(t.x, t.z)), latc = tileLat(t.y + .5, t.z);
    t.group.position.set(mx * K, 0, my * K); t.group.rotation.set(0, -geo().rotation * DEG, 0);
    t.group.scale.set(F.mE / (SPH * Math.cos(latc * DEG)), 1, F.mN / SPH);
    t.fE = t.group.scale.x; t.fN = t.group.scale.z; t.mx = mx; t.my = my;
    t.group.updateMatrixWorld(true);
  },
  /* tile-local metres -> map units (for the park square test) */
  localToMap(t, lx, ly) {
    const a = geo().rotation * DEG, s = geo().unitsPerMetre, ex = lx * t.fE, ey = ly * t.fN;
    return [t.mx + s * (ex * Math.cos(a) - ey * Math.sin(a)), t.my + s * (ex * Math.sin(a) + ey * Math.cos(a))];
  },
  /* map units -> { t, lx, ly } in the tile under that spot (null if not loaded) */
  locate(x, y) {
    const [lat, lon] = m2f(this.F, x, y), z = Z(), [fx, fy] = tileXY(lat, lon, z), t = this.tiles.get(`${z}/${Math.floor(fx)}/${Math.floor(fy)}`);
    if (!t || t.state !== 'ready') return null;
    return { t, lx: (fx - t.x) * t.data.tileM, ly: (fy - t.y) * t.data.tileM };
  },

  /* =====================================================================
     BUILDING ONE CHUNK (a square of the tile, chunksPerTile x chunksPerTile)
     Meshes: areas (ground, landuse, parks, water, rivers) · road casings ·
     road fills — these three don't write depth and are painted in order
     (renderOrder) so they never flicker — then buildings + trees (toon)
     and ink lines (roof edges, shorelines).
     ===================================================================== */
  buildChunk(t, ci, cj, lod) {
    if (!t.group) { t.group = new THREE.Group(); t.group.name = 'tile ' + t.key; this.root.add(t.group); this.placeTile(t); }
    const c = cfg(), d = t.data, n = c.chunksPerTile, cw = d.tileM / n, x0 = ci * cw, y0 = cj * cw, x1 = x0 + cw, y1 = y0 + cw, sk = SK(), P = this.pal;
    const hidePark = this.hidesPark(), inPark = (lx, ly) => hidePark && this.inParkSquare(...this.localToMap(t, lx, ly));
    const X = (lx) => (lx - x0) * sk, Zc = (ly) => (ly - y0) * sk;
    const areas = new Soup(3072, true), cas = new Soup(3072, true), fills = new Soup(3072, true), bld = new Soup(16384), ln = new Lines();
    const RL = this.look, PAT = { water: 1, river: 1, wetland: 1, park: 2, wood: 2, grass: 2, cemetery: 2, sport: 2, farm: 2 };
    cas.pat = 4; fills.pat = 3;
    const line = (ax, ay, az, bx, by, bz, col) => ln.add(ax, ay, az, bx, by, bz, col);
    const onEdge = (ax, ay, bx, by) => { const e = .05; return (Math.abs(ax - x0) < e && Math.abs(bx - x0) < e) || (Math.abs(ax - x1) < e && Math.abs(bx - x1) < e) || (Math.abs(ay - y0) < e && Math.abs(by - y0) < e) || (Math.abs(ay - y1) < e && Math.abs(by - y1) < e); };

    // 1. ground square (a hair bigger so neighbours never show a seam)
    { const g = P.ground, o = .6; areas.tri(X(x0 - o), 0, Zc(y0 - o), X(x1 + o), 0, Zc(y0 - o), X(x1 + o), 0, Zc(y1 + o), g); areas.tri(X(x0 - o), 0, Zc(y0 - o), X(x1 + o), 0, Zc(y1 + o), X(x0 - o), 0, Zc(y1 + o), g); }
    // 2. areas, in AREA_KINDS order, clipped to the chunk
    const A = d.areas, list = [];
    for (let f = 0; f < A.n; f++) { const b = f * 4; if (A.bb[b] > x1 || A.bb[b + 2] < x0 || A.bb[b + 1] > y1 || A.bb[b + 3] < y0) continue; list.push(f); }
    list.sort((a, b) => A.kind[a] - A.kind[b] || a - b);
    const treeAreas = [];
    for (const f of list) {
      const kind = AREA_KINDS[A.kind[f]], col = P[kind], rings = []; areas.pat = PAT[kind] || 0;
      const inside = A.bb[f * 4] >= x0 && A.bb[f * 4 + 2] <= x1 && A.bb[f * 4 + 1] >= y0 && A.bb[f * 4 + 3] <= y1;
      for (let r = A.fr[f]; r < A.fr[f + 1]; r++) {
        const s = A.rs[r], e = A.rs[r + 1]; let ring = Array.from(A.pts.subarray(s * 2, e * 2));
        if (!inside) ring = clipRing(ring, x0, y0, x1, y1);
        if (!ring) { if (r === A.fr[f]) break; continue; }
        rings.push(ring);
      }
      if (!rings.length) continue;
      const v2 = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); while (o.length > 2 && o[0].equals(o[o.length - 1])) o.pop(); return o; };
      const contour = v2(rings[0]), holes = rings.slice(1).map(v2).filter((h) => h.length >= 3), all = contour.concat(...holes);
      let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { continue; }
      for (const [a, b, cc] of faces) areas.tri(X(all[a].x), 0, Zc(all[a].y), X(all[b].x), 0, Zc(all[b].y), X(all[cc].x), 0, Zc(all[cc].y), col);
      // ink edges for water and parks (not along the chunk's own cut edges)
      const edgeCol = kind === 'water' ? P.waterEdge : (kind === 'park' || kind === 'wood') ? P.parkEdge : null;
      if (edgeCol && lod === 0) for (const r of rings) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; if (!onEdge(r[i], r[i + 1], r[j], r[j + 1])) line(X(r[i]), .02, Zc(r[i + 1]), X(r[j]), .02, Zc(r[j + 1]), edgeCol); }
      if (lod === 0 && c.trees[kind]) treeAreas.push({ f, kind });
    }
    // 3. lines: rivers go with the areas, roads get a dark casing then a fill
    const segs = this.lineRuns(t, n), runs = segs[cj * n + ci] || [], W = c.roads.widths, L = d.lines;
    const width = (k) => (W[LINE_KINDS[k]] ?? 6) * (RL && k > LK.stream ? RL.scale : 1);
    const ribbon = (soup, pts, hw, col, capA, capB) => {
      const disc = (x, y) => { const m = 8; for (let i = 0; i < m; i++) { const a0 = i / m * Math.PI * 2, a1 = (i + 1) / m * Math.PI * 2; soup.tri(X(x), 0, Zc(y), X(x + Math.cos(a0) * hw), 0, Zc(y + Math.sin(a0) * hw), X(x + Math.cos(a1) * hw), 0, Zc(y + Math.sin(a1) * hw), col); } };
      let pdx = null, pdy = null;
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (l < 1e-3) continue;
        const nx = -dy / l * hw, ny = dx / l * hw;
        soup.tri(X(ax + nx), 0, Zc(ay + ny), X(bx + nx), 0, Zc(by + ny), X(bx - nx), 0, Zc(by - ny), col);
        soup.tri(X(ax + nx), 0, Zc(ay + ny), X(bx - nx), 0, Zc(by - ny), X(ax - nx), 0, Zc(ay - ny), col);
        if (pdx != null && (pdx * dx + pdy * dy) / l < .978) disc(ax, ay);   // a turn of more than ~12 degrees: round the corner
        pdx = dx / l; pdy = dy / l;
      }
      if (capA) disc(pts[0], pts[1]); if (capB) disc(pts[pts.length - 2], pts[pts.length - 1]);
    };
    const roadRuns = [];
    for (const [li, s, e] of runs) {
      const k = L.kind[li], p = L.pts.subarray(s * 2, (e + 1) * 2), first = s === L.ls[li], lastEnd = e === L.ls[li + 1] - 1;
      if (k <= LK.stream) { areas.pat = 1; ribbon(areas, p, width(k) / 2, P.river, first, lastEnd); continue; }
      if (hidePark && inPark(p[0], p[1]) && inPark(p[p.length - 2], p[p.length - 1])) continue;
      roadRuns.push({ k, p, first, lastEnd, bridge: L.flag[li] & 1 });
    }
    roadRuns.sort((a, b) => (a.bridge - b.bridge) || (a.k - b.k));
    for (const r of roadRuns) {
      const hw = width(r.k) / 2, cw2 = r.k === LK.path || r.k === LK.rail ? 0 : (r.bridge ? c.roads.bridgeCasing : (RL?.casing ?? c.roads.casing));
      if (r.bridge) { ribbon(fills, r.p, hw + c.roads.bridgeCasing, P.bridgeCasing, r.first, r.lastEnd); ribbon(fills, r.p, hw, P.fill[LINE_KINDS[r.k]], r.first, r.lastEnd); continue; }
      if (cw2 > 0) ribbon(cas, r.p, hw + cw2, P.casing, r.first, r.lastEnd);
      ribbon(fills, r.p, hw, P.fill[LINE_KINDS[r.k]], r.first, r.lastEnd);
    }
    // trail marks along the roads (map theme: Viking dashes, overworld nodes, pen dashes)
    if (RL?.dots && lod === 0) this.trailMarks(roadRuns, RL.dots, fills, X, Zc);
    // 4. buildings whose middle is in this chunk
    const B = d.bld, bc = c.buildings, top3 = (m) => { let h = m <= bc.softCapMetres ? m : bc.softCapMetres + (m - bc.softCapMetres) * bc.aboveCap; return Math.max(bc.minHeight, Math.min(bc.maxHeight, h * bc.heightPerMetre)); };
    const solids = [];   // footprints for the tree check
    for (let f = 0; f < B.n; f++) {
      const b = f * 4, mx = (B.bb[b] + B.bb[b + 2]) / 2, my = (B.bb[b + 1] + B.bb[b + 3]) / 2;
      if (mx < x0 || mx >= x1 || my < y0 || my >= y1) continue;
      if (hidePark && inPark(mx, my)) continue;
      solids.push(f);
      const rs0 = B.rs[B.fr[f]], re0 = B.rs[B.fr[f] + 1], outer = B.pts.subarray(rs0 * 2, re0 * 2);
      let area = 0; for (let i = 0; i < outer.length; i += 2) { const j = (i + 2) % outer.length; area += outer[i] * outer[j + 1] - outer[j] * outer[i + 1]; } area = Math.abs(area / 2);
      if (lod > 0 && area < bc.farMinArea) continue;
      const hM = B.ex[0][f], base = B.ex[1][f] > 0 ? top3(B.ex[1][f]) : 0, top = Math.max(base + .3, top3(hM)), tall = hM >= 20;
      const pick = hash(t.x * 31 + f, t.y), roofs = tall ? P.tall : P.roofs, rw = roofs[Math.floor(pick * roofs.length) % roofs.length], roof = rw.r, wall = rw.w;
      const walls = (s, e, sign) => {
        for (let i = s; i < e; i++) {
          const j = i + 1 < e ? i + 1 : s, ax = B.pts[i * 2], ay = B.pts[i * 2 + 1], bx = B.pts[j * 2], by = B.pts[j * 2 + 1], dx = bx - ax, dy = by - ay; if (dx * dx + dy * dy < 1e-6) continue;
          const nx = sign * dy, nz = -sign * dx, X0 = X(ax), Z0 = Zc(ay), X1 = X(bx), Z1 = Zc(by);
          bld.triN(X0, base, Z0, X1, base, Z1, X1, top, Z1, wall, nx, 0, nz); bld.triN(X0, base, Z0, X1, top, Z1, X0, top, Z0, wall, nx, 0, nz);
        }
      };
      for (let r = B.fr[f]; r < B.fr[f + 1]; r++) {
        const s = B.rs[r], e = B.rs[r + 1]; let ar = 0; for (let i = s; i < e; i++) { const j = i + 1 < e ? i + 1 : s; ar += B.pts[i * 2] * B.pts[j * 2 + 1] - B.pts[j * 2] * B.pts[i * 2 + 1]; }
        walls(s, e, Math.sign(ar) || 1);
      }
      // roof: hipped or gabled for small near-rectangles, flat for the rest
      const roofDone = this.pitchedRoof(B, f, area, top, roof, wall, bld, X, Zc, pick, line, lod);
      if (!roofDone) {
        const v2 = (s, e) => { const o = []; for (let i = s; i < e; i++) o.push(new THREE.Vector2(B.pts[i * 2], B.pts[i * 2 + 1])); while (o.length > 2 && o[0].equals(o[o.length - 1])) o.pop(); return o; };
        const contour = v2(rs0, re0), holes = []; for (let r = B.fr[f] + 1; r < B.fr[f + 1]; r++) holes.push(v2(B.rs[r], B.rs[r + 1]));
        const all = contour.concat(...holes); let faces = []; try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { }
        for (const [a, b2, cc] of faces) bld.triN(X(all[a].x), top, Zc(all[a].y), X(all[b2].x), top, Zc(all[b2].y), X(all[cc].x), top, Zc(all[cc].y), roof, 0, 1, 0);
        if (lod === 0 && bc.edges) for (let i = rs0; i < re0; i++) { const j = i + 1 < re0 ? i + 1 : rs0; line(X(B.pts[i * 2]), top + .02, Zc(B.pts[i * 2 + 1]), X(B.pts[j * 2]), top + .02, Zc(B.pts[j * 2 + 1]), P.ink); }
      }
      if (lod === 0 && bc.edges) {   // vertical ink lines on the sharper corners
        const m = re0 - rs0;
        for (let i = 0; i < m; i++) {
          const p = rs0 + ((i - 1 + m) % m), q = rs0 + i, r2 = rs0 + ((i + 1) % m);
          const ux = B.pts[q * 2] - B.pts[p * 2], uy = B.pts[q * 2 + 1] - B.pts[p * 2 + 1], vx = B.pts[r2 * 2] - B.pts[q * 2], vy = B.pts[r2 * 2 + 1] - B.pts[q * 2 + 1];
          const cs = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1); if (cs > .8) continue;
          const ox = (ux / (Math.hypot(ux, uy) || 1) - vx / (Math.hypot(vx, vy) || 1)) * .06, oy = (uy / (Math.hypot(ux, uy) || 1) - vy / (Math.hypot(vx, vy) || 1)) * .06;   // nudge outwards so it doesn't fight the wall
          line(X(B.pts[q * 2] + ox), base, Zc(B.pts[q * 2 + 1] + oy), X(B.pts[q * 2] + ox), top, Zc(B.pts[q * 2 + 1] + oy), P.ink);
        }
      }
    }
    // 5. trees in parks and woods (near chunks only)
    if (treeAreas.length) this.plantTrees(t, treeAreas, x0, y0, x1, y1, solids, bld, X, Zc, inPark);

    // assemble
    const g = new THREE.Group(); g.position.set(x0 * sk, 0, y0 * sk); g.name = `chunk ${ci},${cj}`;
    const M = materials(), add = (geo, mat, order, y = 0, Ctor = THREE.Mesh) => { if (!geo) return null; const m = new Ctor(geo, mat); m.renderOrder = order; m.position.y = y; m.matrixAutoUpdate = false; m.updateMatrix(); g.add(m); return m; };
    const counts = { tris: areas.n + cas.n + fills.n + bld.n, lines: ln.k / 6 };
    add(areas.geometry(), M.areas, RO.areas, -.02); add(cas.geometry(), M.casing, RO.casing, -.02); add(fills.geometry(), M.fills, RO.fills, -.02);
    add(bld.geometry(), M.bld, 0); add(ln.geometry(), M.lines, 1, 0, THREE.LineSegments);
    t.group.add(g); g.updateMatrixWorld(true);
    return { group: g, lod, hidePark, counts };
  },

  /* dots or dashes every `every` metres along the roads of the listed kinds (same mesh as the road fills) */
  trailMarks(runs, D, soup, X, Zc) {
    const kinds = new Set((D.kinds || []).map((k) => LK[k]).filter((k) => k != null)), col = lin(D.colour || '#ffffff'), ring = D.ring ? lin(D.ring) : null, r = D.size || 1, every = D.every || 10, dash = !D.ring;
    const disc = (x, y, rad, cc) => { const m = 8; for (let i = 0; i < m; i++) { const a0 = i / m * Math.PI * 2, a1 = (i + 1) / m * Math.PI * 2; soup.tri(X(x), 0, Zc(y), X(x + Math.cos(a0) * rad), 0, Zc(y + Math.sin(a0) * rad), X(x + Math.cos(a1) * rad), 0, Zc(y + Math.sin(a1) * rad), cc); } };
    const bar = (x, y, ux, uy, L, w, cc) => { const nx = -uy * w, ny = ux * w, ax = x - ux * L, ay = y - uy * L, bx = x + ux * L, by = y + uy * L; soup.tri(X(ax + nx), 0, Zc(ay + ny), X(bx + nx), 0, Zc(by + ny), X(bx - nx), 0, Zc(by - ny), cc); soup.tri(X(ax + nx), 0, Zc(ay + ny), X(bx - nx), 0, Zc(by - ny), X(ax - nx), 0, Zc(ay - ny), cc); };
    soup.pat = 5;
    for (const q of runs) {
      if (q.bridge || !kinds.has(q.k)) continue;
      let carry = every / 2; const p = q.p;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], L = Math.hypot(bx - ax, by - ay); if (L < 1e-3) continue;
        const ux = (bx - ax) / L, uy = (by - ay) / L;
        while (carry < L) { const x = ax + ux * carry, y = ay + uy * carry; if (dash) bar(x, y, ux, uy, r * 1.3, r * .45, col); else { disc(x, y, r * 1.35, ring); disc(x, y, r, col); } carry += every; }
        carry -= L;
      }
    }
  },

  /* hipped (or gabled) roof on a small near-rectangle. Returns false if it isn't one */
  pitchedRoof(B, f, area, top, roof, wall, bld, X, Zc, pick, line, lod) {
    const bc = cfg().buildings; if (B.fr[f + 1] - B.fr[f] !== 1 || area > bc.hipRoofMaxArea || area < 12) return false;
    const s = B.rs[B.fr[f]], e = B.rs[B.fr[f] + 1]; if (e - s !== 4) return false;
    const p = [0, 1, 2, 3].map((i) => [B.pts[(s + i) * 2], B.pts[(s + i) * 2 + 1]]);
    const L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), e0 = L(p[0], p[1]), e1 = L(p[1], p[2]);
    if (area / (e0 * e1) < .9) return false;   // not rectangular enough
    let [a, b, c2, d] = e0 >= e1 ? p : [p[1], p[2], p[3], p[0]];   // a-b is a long side
    const long = Math.max(e0, e1), short = Math.min(e0, e1), ux = (b[0] - a[0]) / long, uy = (b[1] - a[1]) / long;
    const gable = pick > .5, ins = gable ? 0 : Math.min(short / 2, long / 2 - .01);
    const m1 = [(b[0] + c2[0]) / 2 - ux * ins, (b[1] + c2[1]) / 2 - uy * ins], m0 = [(d[0] + a[0]) / 2 + ux * ins, (d[1] + a[1]) / 2 + uy * ins];
    const rh = top + short * bc.roofPitch * SK(), P3 = (q, y) => [X(q[0]), y, Zc(q[1])];
    const cx = (a[0] + c2[0]) / 2, cy = (a[1] + c2[1]) / 2;
    const face = (q0, q1, r1, r0) => { const mx = (q0[0] + q1[0]) / 2 - cx, my = (q0[1] + q1[1]) / 2 - cy; bld.triA(P3(q0, top), P3(q1, top), P3(r1, rh), roof, mx, 1, my); bld.triA(P3(q0, top), P3(r1, rh), P3(r0, rh), roof, mx, 1, my); };
    face(a, b, m1, m0); face(c2, d, m0, m1);
    const end = (q0, q1, r, col, up) => { const mx = (q0[0] + q1[0]) / 2 - cx, my = (q0[1] + q1[1]) / 2 - cy; bld.triA(P3(q0, top), P3(q1, top), P3(r, rh), col, mx, up, my); };
    end(b, c2, m1, gable ? wall : roof, gable ? 0 : 1); end(d, a, m0, gable ? wall : roof, gable ? 0 : 1);
    if (lod === 0 && bc.edges) { const ink = this.pal.ink; for (const [q0, q1] of [[a, b], [b, c2], [c2, d], [d, a]]) line(X(q0[0]), top + .02, Zc(q0[1]), X(q1[0]), top + .02, Zc(q1[1]), ink); line(X(m0[0]), rh + .02, Zc(m0[1]), X(m1[0]), rh + .02, Zc(m1[1]), ink); }
    return true;
  },

  plantTrees(t, treeAreas, x0, y0, x1, y1, solids, soup, X, Zc, inPark) {
    const c = cfg(), d = t.data, A = d.areas, B = d.bld, P = this.pal; let planted = 0;
    const s3 = SK() * (c.trees.scale || 1);
    for (const { f, kind } of treeAreas) {
      const dens = c.trees[kind]; if (!dens) continue;
      const step = Math.sqrt(1e4 / dens), b = f * 4;
      const gx0 = Math.max(x0, A.bb[b]), gy0 = Math.max(y0, A.bb[b + 1]), gx1 = Math.min(x1, A.bb[b + 2]), gy1 = Math.min(y1, A.bb[b + 3]);
      for (let gy = Math.floor(gy0 / step) * step; gy < gy1; gy += step) for (let gx = Math.floor(gx0 / step) * step; gx < gx1; gx += step) {
        if (planted >= c.trees.maxPerChunk) return;
        const hx = hash(Math.round(gx * 10), Math.round(gy * 10), 7), hy = hash(Math.round(gy * 10), Math.round(gx * 10), 13);
        const x = gx + hx * step, y = gy + hy * step; if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
        if (!pip(A, f, x, y) || inPark(x, y)) continue;
        if (solids.some((s) => B.bb[s * 4] - 2 < x && B.bb[s * 4 + 2] + 2 > x && B.bb[s * 4 + 1] - 2 < y && B.bb[s * 4 + 3] + 2 > y)) continue;
        if (this.nearRoad(t, x, y)) continue;
        this.tree(soup, X(x), Zc(y), (0.85 + hx * .5) * s3 / .2, kind === 'wood' && hy > .45, P); planted++;
      }
    }
  },
  tree(soup, x, z, k, pine, P) {
    const trunkH = .9 * k, tr = .16 * k, col = pine ? P.pine : P.tree;
    for (let i = 0; i < 5; i++) { const a0 = i / 5 * Math.PI * 2, a1 = (i + 1) / 5 * Math.PI * 2, A0 = [x + Math.cos(a0) * tr, 0, z + Math.sin(a0) * tr], A1 = [x + Math.cos(a1) * tr, 0, z + Math.sin(a1) * tr]; const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2); soup.triA(A0, A1, [A1[0], trunkH, A1[2]], P.trunk, nx, 0, nz); soup.triA(A0, [A1[0], trunkH, A1[2]], [A0[0], trunkH, A0[2]], P.trunk, nx, 0, nz); }
    if (pine) {   // two stacked cones
      for (const [y0, h, r] of [[trunkH * .6, 1.5 * k, .95 * k], [trunkH * .6 + .9 * k, 1.3 * k, .7 * k]]) for (let i = 0; i < 6; i++) { const a0 = i / 6 * Math.PI * 2, a1 = (i + 1) / 6 * Math.PI * 2, nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2); soup.triN(x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r, x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r, x, y0 + h, z, col, nx, .6, nz); }
      return;
    }
    // a low-poly ball (icosahedron) for leafy trees
    const g = TREE_ICO, cy = trunkH + .55 * k, r = .85 * k, p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) { const v = (o) => [x + p[i + o] * r, cy + p[i + o + 1] * r * .9, z + p[i + o + 2] * r]; const a = v(0), b = v(3), cc = v(6); soup.triA(a, b, cc, col, (a[0] + b[0] + cc[0]) / 3 - x, (a[1] + b[1] + cc[1]) / 3 - cy, (a[2] + b[2] + cc[2]) / 3 - z); }
  },
  /* is (x, y) on or right next to a road? (keeps trees off streets) */
  nearRoad(t, x, y) {
    const L = t.data.lines, grid = this.roadGrid(t), cell = grid.cell, k = Math.floor(y / cell) * grid.n + Math.floor(x / cell), list = grid.cells.get(k); if (!list) return false;
    for (const [li, i] of list) { const ax = L.pts[i * 2], ay = L.pts[i * 2 + 1], bx = L.pts[i * 2 + 2], by = L.pts[i * 2 + 3], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)); if (Math.hypot(x - ax - vx * u, y - ay - vy * u) < (cfg().roads.widths[LINE_KINDS[L.kind[li]]] ?? 6) / 2 + 2.5) return true; }
    return false;
  },
  roadGrid(t) {
    if (t.roadGrid) return t.roadGrid;
    const L = t.data.lines, cell = 40, n = Math.ceil(t.data.tileM / cell) + 2, cells = new Map();
    for (let li = 0; li < L.n; li++) { if (L.kind[li] <= LK.stream) continue; for (let i = L.ls[li]; i < L.ls[li + 1] - 1; i++) { const ax = L.pts[i * 2], ay = L.pts[i * 2 + 1], bx = L.pts[i * 2 + 2], by = L.pts[i * 2 + 3], pad = 12; for (let gy = Math.floor((Math.min(ay, by) - pad) / cell); gy <= Math.floor((Math.max(ay, by) + pad) / cell); gy++) for (let gx = Math.floor((Math.min(ax, bx) - pad) / cell); gx <= Math.floor((Math.max(ax, bx) + pad) / cell); gx++) { const k = gy * n + gx; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([li, i]); } } }
    return (t.roadGrid = { cell, n, cells });
  },
  /* split every line into runs of segments by the chunk their middle falls in */
  lineRuns(t, n) {
    if (t.runs && t.runsN === n) return t.runs;
    const L = t.data.lines, cw = t.data.tileM / n, out = [];
    for (let li = 0; li < L.n; li++) {
      let cur = -2, start = 0;
      for (let i = L.ls[li]; i < L.ls[li + 1] - 1; i++) {
        const mx = (L.pts[i * 2] + L.pts[i * 2 + 2]) / 2, my = (L.pts[i * 2 + 1] + L.pts[i * 2 + 3]) / 2, ci = Math.floor(mx / cw), cj = Math.floor(my / cw);
        const k = ci < 0 || cj < 0 || ci >= n || cj >= n ? -1 : cj * n + ci;
        if (k !== cur) { if (cur >= 0) (out[cur] ||= []).push([li, start, i]); cur = k; start = i; }
      }
      if (cur >= 0) (out[cur] ||= []).push([li, start, L.ls[li + 1] - 1]);
    }
    t.runsN = n; return (t.runs = out);
  },

  /* =====================================================================
     BIOMES: which land's Unis live here
     Each tile has a 16 x 16 grid of scores per land (js/worldtile.js, rules
     in WORLD_MAP.biomes). A spot's scores are its cell plus half of each
     neighbour, so edges blend.
     ===================================================================== */
  scoresAt(x, y) {
    const loc = this.locate(x, y); if (!loc) return null;
    const d = loc.t.data, N = d.cells, LN = d.lands.length, out = new Float32Array(LN), ci = Math.floor(loc.lx / d.tileM * N), cj = Math.floor(loc.ly / d.tileM * N);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      let i = ci + di, j = cj + dj, T = loc.t;
      if (i < 0 || j < 0 || i >= N || j >= N) { const tx = T.x + Math.floor(i / N), ty = T.y + Math.floor(j / N); T = this.tiles.get(`${T.z}/${tx}/${ty}`); if (!T || T.state !== 'ready') continue; i = ((i % N) + N) % N; j = ((j % N) + N) % N; }
      const w = di || dj ? .5 : 1, s = T.data.score, o = (j * N + i) * LN;
      for (let l = 0; l < LN; l++) out[l] += s[o + l] * w;
    }
    return { s: out, lands: d.lands };
  },
  fallback() { const f = this.hooks.fallbackLand?.(); return f || 'hub'; },
  /* the land you're "in" at a spot. sticky: the player's own spot (doesn't flicker at edges) */
  landAt(x, y, sticky = false) {
    const c = cfg(), fb = this.fallback(), r = this.scoresAt(x, y);
    if (!r) return sticky && this.stickyLand ? this.stickyLand : fb;
    const eff = {}; r.lands.forEach((l, i) => { eff[l] = r.s[i]; }); eff[fb] = Math.max(eff[fb] || 0, c.biomeMinScore);
    let best = fb; for (const l of Object.keys(eff)) if (eff[l] > eff[best]) best = l;
    if (sticky) { const last = this.stickyLand; if (last && last !== best && (eff[last] || 0) * c.biomeHysteresis >= eff[best]) best = last; this.stickyLand = best; }
    return best;
  },
  /* a land for a new spawn: mostly the biome's, sometimes your faction's or any land */
  spawnLand(x, y, rnd = Math.random) {
    const c = cfg(), O = c.outsideSpawns;
    if (!O) {   // older settings: biome score + faction + any-land
      const fb = this.fallback(), r = this.scoresAt(x, y), lands = c.biomeLands, w = lands.map((l, i) => (r ? r.s[r.lands.indexOf(l)] || 0 : 0) + (l === fb ? c.factionWeight : 0) + c.anyLandWeight);
      let k = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < lands.length; i++) { k -= w[i]; if (k <= 0) return lands[i]; } return lands[lands.length - 1];
    }
    const w = this.outsideWeights(x, y), lands = Object.keys(w), tot = lands.reduce((a, l) => a + w[l], 0);
    let k = rnd() * tot; for (const l of lands) { k -= w[l]; if (k <= 0) return l; } return lands[lands.length - 1];
  },
  /* what's around a spot (for WORLD_MAP.outsideSpawns rules): near water? in a city area? night? */
  conditionsAt(x, y) {
    const c = cfg(), O = c.outsideSpawns || {}, r = this.scoresAt(x, y), sc = (l) => (r ? r.s[r.lands.indexOf(l)] || 0 : 0);
    const city = (O.cityLands || ['pixel', 'arcane']).reduce((a, l) => a + sc(l), 0);
    const dev = this.hooks.pretend?.() || {};
    // shared world: the hour of the sun at this spot (UTC + longitude), so every phone agrees whatever its time zone
    const nd = this.hooks.now?.() || new Date(), lon = this.hooks.shared?.() ? this.mapToGeo(x, y).lon : null;
    const h = lon == null ? nd.getHours() : (((nd.getUTCHours() + nd.getUTCMinutes() / 60 + lon / 15) % 24) + 24) % 24, [ns, ne] = O.nightHours || [20, 6];
    const night = dev.time ? dev.time === 'night' : (ns > ne ? (h >= ns || h < ne) : (h >= ns && h < ne));
    return { night, day: !night, water: dev.near ? dev.near === 'water' : sc('dragon') >= (O.waterMinScore ?? 2), city: dev.near ? dev.near === 'city' : city >= (O.cityMinScore ?? 3), scores: r };
  },
  outsideWeights(x, y) {
    const c = cfg(), O = c.outsideSpawns, cond = this.conditionsAt(x, y), fb = this.fallback(), out = {};
    for (const l of c.biomeLands) {
      const sc = cond.scores ? cond.scores.s[cond.scores.lands.indexOf(l)] || 0 : 0;
      let wgt = (O.landWeight?.[l] ?? 1) + (O.biomeBoost ?? 0) * sc + (l === fb && !this.hooks.shared?.() ? (O.factionWeight ?? 0) : 0);   // shared world: no bonus for your own faction (it would differ per player)
      for (const r of O.rules || []) {
        if (r.land !== l) continue;
        if (r.when && !cond[r.when]) continue;
        if (r.near && !cond[r.near]) continue;
        wgt *= r.mult ?? 1;
      }
      out[l] = Math.max(0, wgt);
    }
    return out;
  },
  /* can something stand here? Not inside a building; not in water unless that land's Unis swim */
  spotOk(x, y, land) {
    if (this.inParkSquare(x, y, 0)) return true;   // the park map's own ground (its real buildings aren't drawn)
    const loc = this.locate(x, y); if (!loc) return true;
    const d = loc.t.data, N = d.cells, cell = Math.floor(loc.ly / d.tileM * N) * N + Math.floor(loc.lx / d.tileM * N);
    if (cell < 0 || cell >= N * N) return true;
    const hit = (idx, P) => { for (let k = idx.start[cell]; k < idx.start[cell + 1]; k++) if (pip(P, idx.items[k], loc.lx, loc.ly)) return true; return false; };
    if (hit(d.bldIndex, d.bld)) return false;
    if (!(cfg().waterLands || []).includes(land) && hit(d.waterIndex, d.areas)) return false;
    return true;
  },

  /* what's at a spot, from the map data (js/places.js decides from this where healing spots,
     leaders and bosses can safely stand). null: the tile isn't here yet (it's asked for);
     { failed: true }: the tile can't be loaded. Distances are metres to the nearest line of
     each kind within about 40 m (Infinity: none that close). edge: metres to the tile's edge
     (roads just across it aren't seen, so js/places.js keeps away from edges). */
  probeGeo(lat, lon) {
    const z = Z(), [fx, fy] = tileXY(lat, lon, z), tx = Math.floor(fx), ty = Math.floor(fy), key = `${z}/${tx}/${ty}`, t = this.tiles.get(key);
    this.extra.set(key, this.t);
    if (!t || t.state !== 'ready') { if (this.active) this.last.at = Math.min(this.last.at, this.t - .3); return t && t.state === 'error' && t.tries >= 3 ? { failed: true } : null; }
    const d = t.data, x = (fx - tx) * d.tileM, y = (fy - ty) * d.tileM, N = d.cells;
    const cell = Math.min(N - 1, Math.floor(y / d.tileM * N)) * N + Math.min(N - 1, Math.floor(x / d.tileM * N));
    const hit = (idx, P) => { for (let k = idx.start[cell]; k < idx.start[cell + 1]; k++) if (pip(P, idx.items[k], x, y)) return true; return false; };
    const A = d.areas, areas = new Set();
    for (let f = 0; f < A.n; f++) { const b = f * 4; if (x < A.bb[b] || y < A.bb[b + 1] || x > A.bb[b + 2] || y > A.bb[b + 3]) continue; if (pip(A, f, x, y)) areas.add(AREA_KINDS[A.kind[f]]); }
    const out = { building: hit(d.bldIndex, d.bld), water: hit(d.waterIndex, A), areas, rail: Infinity, path: Infinity, track: Infinity, road: Infinity, big: Infinity, edge: Math.min(x, y, d.tileM - x, d.tileM - y), empty: !A.n && !d.lines.n && !d.bld.n };
    const L = d.lines, grid = this.roadGrid(t), cs = grid.cell, gx = Math.floor(x / cs), gy = Math.floor(y / cs), seen = new Set();
    for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
      if (i < 0 || j < 0) continue;
      for (const [li, sg] of grid.cells.get(j * grid.n + i) || []) {
        const sk = li * 1e6 + sg; if (seen.has(sk)) continue; seen.add(sk);
        const ax = L.pts[sg * 2], ay = L.pts[sg * 2 + 1], bx = L.pts[sg * 2 + 2], by = L.pts[sg * 2 + 3], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)), dd = Math.hypot(x - ax - vx * u, y - ay - vy * u), kind = LINE_KINDS[L.kind[li]];
        const k = kind === 'rail' ? 'rail' : kind === 'path' ? 'path' : kind === 'track' ? 'track' : 'road';   // path: footways and cycleways; track: farm and forest tracks
        if (dd < out[k]) out[k] = dd;
        if (['primary', 'trunk', 'motorway'].includes(kind) && dd < out.big) out.big = dd;
      }
    }
    return out;
  },

  /* ---------- attribution (required by OpenStreetMap's licence and the tile provider) ---------- */
  makeAttribution() {
    if (typeof document === 'undefined' || this.attrib) return;
    const host = document.getElementById('app') || document.body, el = document.createElement('div');
    // small corner credit: shows when the real map opens, then fades (WORLD_MAP.credits); full credits are in Menu > Settings
    const fade = cfg().credits?.fadeSeconds ?? 1.2;
    el.id = 'mapAttrib'; el.style.cssText = `position:absolute;right:6px;bottom:calc(env(safe-area-inset-bottom) + 84px);z-index:20;font:10px/1.3 system-ui,sans-serif;background:rgba(255,250,240,.8);color:#2a2a2a;border-radius:8px;padding:2px 6px;max-width:70vw;text-align:right;pointer-events:auto;display:none;transition:opacity ${fade}s`;
    el.innerHTML = this.creditLinks().filter(([t]) => t.includes('©')).map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;text-underline-offset:2px">${t.replace(/[<>&]/g, '')}</a>`).join(' · ');
    host.appendChild(el); this.attrib = el;
  },
  creditLinks() { return cfg().source.attribution?.length ? cfg().source.attribution : [['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright']]; },
  showCredit(on) {
    const el = this.attrib; if (!el) return;
    clearTimeout(this.creditTimer);
    if (!on) { el.style.display = 'none'; return; }
    el.style.display = ''; el.style.opacity = '1'; el.style.pointerEvents = 'auto';
    const secs = cfg().credits?.onMapSeconds;
    if (secs != null) this.creditTimer = setTimeout(() => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }, Math.max(3, secs) * 1000);
  },

  /* ---------- numbers for the dev tools / tests ---------- */
  stats(cam) {
    let draws = 0, tris = 0, lines = 0, chunks = 0, visDraws = 0, visTris = 0;
    if (cam) cam.updateMatrixWorld();
    const fr = cam ? new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)) : null, sph = new THREE.Sphere();
    for (const t of this.tiles.values()) for (const ch of t.chunks.values()) {
      chunks++;
      ch.group.traverse((o) => {
        if (!o.geometry) return; const n = o.isLineSegments ? 0 : o.geometry.attributes.position.count / 3; draws++; tris += n; if (o.isLineSegments) lines += o.geometry.attributes.position.count / 2;
        if (fr) { sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (fr.intersectsSphere(sph)) { visDraws++; visTris += n; } }
      });
    }
    return { tiles: [...this.tiles.values()].filter((t) => t.state === 'ready').length, loading: [...this.tiles.values()].filter((t) => t.state === 'loading').length, chunks, drawCalls: draws, triangles: Math.round(tris), lineSegments: lines, visibleDrawCalls: visDraws, visibleTriangles: Math.round(visTris), queue: this.queue.length, frame: this.F?.park ? 'park' : 'roaming', ...this.counters };
  },
};
WM.F = parkFrame();   // usable (GPS, biomes) even before attach, or without 3D
const TREE_ICO = new THREE.IcosahedronGeometry(1, 0);   // already non-indexed: 20 triangles
