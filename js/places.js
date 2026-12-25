/* =====================================================================
   Uni-mons — real-world places: healing spots and group boss platforms on
   the real-world map, outside the park (REAL_PLACES in js/data.js;
   guide: docs/WORLDMAP.md, "Healing spots and bosses outside the park")
   =====================================================================
   The world is cut into squares (one grid per kind, cellMetres wide, on
   latitude/longitude so every phone uses the same squares). Each square
   gets at most one place. Where it goes comes from the square's own seed
   (SHARED_WORLD.seed + kind + square) and the map data around it:
     · tryPoints spots are drawn in the square in a fixed order;
     · each is read from the map (WM.probeGeo) and given a tier: in a park
       near a footpath (best), in a park, on a footpath, on open grass far
       from traffic, or on the pavement beside a small street (last);
       spots in buildings, water, on or near roads and rails, in
       industrial yards, farms, school grounds or cemeteries never count;
     · the first spot of the best tier wins.
   Same map data + same seed = the same spot on every phone, so everyone
   nearby sees the same places, and a reload brings them back. A square is
   only decided once every spot's map tile has loaded; the answer is kept
   (in memory and in localStorage) so it never moves afterwards.
   If the map can't load at all, a place appears right beside you instead
   (REAL_PLACES.fallback), so healing and bosses still work.
   Land leaders stay in the park only (Jaden, Dec 24).
   ===================================================================== */
let X = null;   // context from game.js: { WM, hash32, prng, G, located, real, inParkSquare, toMap, fromMap }
const C = () => (typeof REAL_PLACES !== 'undefined' ? REAL_PLACES : { on: false });
const DEG = Math.PI / 180, M_LAT = 110850, mLon = (lat) => 111320 * Math.cos(lat * DEG);
const KEEP = 'epic-places-v1';
let SAVED = null;           // "kind:cx:cy" -> [lat, lon, tier] | 0 (no safe spot in that square)
const OBJ = new Map();      // "kind:cx:cy" -> the object the map draws (kept, so the 3D model stays)
let warnAt = 0, failSince = 0;

export function init(ctx) { X = ctx; }

/* ---------------------------------------------------------------- squares */
/* a square's size in degrees: rows of cellMetres; each row's width uses that row's own latitude */
function cellOf(kind, lat, lon) {
  const m = C()[kind].cellMetres, dLat = m / M_LAT, cy = Math.floor(lat / dLat), latc = (cy + .5) * dLat, dLon = m / mLon(latc), cx = Math.floor(lon / dLon);
  return { cx, cy, lat0: cy * dLat, lon0: cx * dLon, dLat, dLon };
}
function cellBox(kind, cx, cy) {
  const m = C()[kind].cellMetres, dLat = m / M_LAT, latc = (cy + .5) * dLat, dLon = m / mLon(latc);
  return { cx, cy, lat0: cy * dLat, lon0: cx * dLon, dLat, dLon };
}
const seedOf = (kind, cx, cy) => X.hash32(`${(typeof SHARED_WORLD !== 'undefined' && SHARED_WORLD.seed) || 'epic'}|place|${kind}|${cx}|${cy}`);
/* short letters-only code for a square (raid ids may only use a-z: rit_<letters>-<digits>) */
export function code(cx, cy) {
  const w = (v) => ((v % 1048576) + 1048576) % 1048576;
  let n = w(cx) * 1048576 + w(cy), out = '';
  for (let k = 0; k < 9; k++) { out += String.fromCharCode(97 + n % 26); n = Math.floor(n / 26); }
  return out;
}

/* ---------------------------------------------------------------- is a spot safe to stand on? */
/* tier of a map reading: 0 best ... 4 last resort, -1 never */
export function tierOf(p) {
  const S = C().safe || {};
  if (!p || p.failed) return -1;
  if (p.building || p.water) return -1;
  if (p.edge < (S.edgeMetres ?? 30)) return -1;                         // roads just over the tile's edge aren't in this tile
  if (p.rail < (S.railMetres ?? 20) || p.big < (S.bigRoadMetres ?? 25)) return -1;
  for (const a of S.never || []) if (p.areas.has(a)) return -1;       // industrial yards, farms, school grounds, cemeteries...
  const park = (S.parkAreas || ['park']).some((a) => p.areas.has(a));
  const open = (S.openAreas || ['grass', 'wood']).some((a) => p.areas.has(a));
  const road = p.road, gap = S.roadMetres ?? 12;
  if (park && road >= gap && p.path <= (S.parkPathMetres ?? 20)) return 0;   // in a park, near its footpath
  if (park && road >= gap) return 1;                                          // in a park
  if (p.path <= (S.onPathMetres ?? 5) && road >= (S.pathRoadMetres ?? 10)) return 2;   // on a footpath, away from traffic
  if (open && road >= (S.openRoadMetres ?? 25) && !p.areas.has('residential')) return 3;   // open grass or woods, well away from roads (not gardens)
  if (road >= (S.vergeMin ?? 9) && road <= (S.vergeMax ?? 16) ) return 4;   // the pavement or verge beside a small street (never on it)
  return -1;
}

/* a kind with awayFrom keeps awayMetres from those other kinds' places: true, false, or null (one of theirs isn't decided yet) */
function clearOf(kind, lat, lon) {
  const K = C()[kind], away = K.awayMetres || 0; let wait = false;
  for (const o of (away && K.awayFrom) || []) {
    if (!C()[o] || C()[o].on === false) continue; const seen = new Set();
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      const c = cellOf(o, lat + a * away / M_LAT, lon + b * away / mLon(lat)), k = c.cx + ':' + c.cy; if (seen.has(k)) continue; seen.add(k);
      const v = decide(o, c.cx, c.cy); if (v === null) { wait = true; continue; }
      if (v && Math.hypot((v[0] - lat) * M_LAT, (v[1] - lon) * mLon(lat)) < away) return false;
    }
  }
  return wait ? null : true;
}

/* decide a square: [lat, lon, tier], 0 (nothing safe), or null (map not loaded yet) */
function decide(kind, cx, cy) {
  const key = `${kind}:${cx}:${cy}`;
  if (!SAVED) { try { SAVED = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { SAVED = {}; } }
  if (key in SAVED) return SAVED[key];
  const b = cellBox(kind, cx, cy), r = X.prng(seedOf(kind, cx, cy)), n = C()[kind].tryPoints ?? 36, m = C()[kind].margin ?? .12, maxTier = C()[kind].maxTier ?? 4;
  let best = null, pending = false, failed = 0;
  for (let i = 0; i < n; i++) {
    const lat = b.lat0 + b.dLat * (m + r() * (1 - 2 * m)), lon = b.lon0 + b.dLon * (m + r() * (1 - 2 * m));
    const p = X.WM.probeGeo(lat, lon);
    if (!p) { pending = true; continue; }
    if (p.failed) { failed++; continue; }
    const t = tierOf(p);
    if (t >= 0 && t <= maxTier && (!best || t < best[2])) { const free = clearOf(kind, lat, lon); if (free === null) { pending = true; continue; } if (free) best = [+lat.toFixed(6), +lon.toFixed(6), t]; }
  }
  if (pending) return null;                       // wait until every spot's tile is here, so all phones pick the same
  if (failed === n) return null;                  // the map can't load here: don't save "nothing"
  const v = best || 0;
  SAVED[key] = v;
  const keys = Object.keys(SAVED); if (keys.length > (C().keepSquares ?? 400)) for (const k of keys.slice(0, keys.length - (C().keepSquares ?? 400))) delete SAVED[k];
  try { localStorage.setItem(KEEP, JSON.stringify(SAVED)); } catch (e) { }
  return v;
}

/* ---------------------------------------------------------------- what's around you */
/* every place of a kind within radiusMetres of you: [{ key, kind, cx, cy, lat, lon, x, y, tier, ... }] */
function near(kind) {
  const K = C()[kind]; if (!K) return [];
  const me = X.fromMap(X.G.px, X.G.py), R = K.radiusMetres ?? 900, out = [];
  const c0 = cellOf(kind, me.lat, me.lon), rows = Math.ceil(R / K.cellMetres) + 1;
  for (let dy = -rows; dy <= rows; dy++) for (let dx = -rows; dx <= rows; dx++) {
    const cx = c0.cx + dx, cy = c0.cy + dy, b = cellBox(kind, cx, cy);
    const cLat = b.lat0 + b.dLat / 2, cLon = b.lon0 + b.dLon / 2;
    if (Math.hypot((cLat - me.lat) * M_LAT, (cLon - me.lon) * mLon(me.lat)) > R + K.cellMetres) continue;
    const v = decide(kind, cx, cy); if (!v) continue;
    const key = `${kind}:${cx}:${cy}`, m = X.toMap(v[0], v[1]);
    if (X.inParkSquare(m.x, m.y)) continue;   // the park has its own carousel and platforms
    let o = OBJ.get(key); if (!o) { o = make(kind, cx, cy, v); OBJ.set(key, o); }
    o.x = m.x; o.y = m.y; o.metres = Math.round(Math.hypot((v[0] - me.lat) * M_LAT, (v[1] - me.lon) * mLon(me.lat)));
    if (o.metres <= R) out.push(o);
  }
  return out;
}
/* the map can't load here: one place of each kind right beside you (your own square's), so nothing is out of reach */
function fallbackNear(kind) {
  const F = C().fallback || {}; if (F.on === false) return [];
  const me = X.fromMap(X.G.px, X.G.py), c = cellOf(kind, me.lat, me.lon), key = `${kind}:${c.cx}:${c.cy}:near`;
  let o = OBJ.get(key);
  if (!o) { const r = X.prng(seedOf(kind, c.cx, c.cy)), a = r() * Math.PI * 2; o = make(kind, c.cx, c.cy, [me.lat, me.lon, 9]); o.ang = a; o.fallback = true; OBJ.set(key, o); }
  const d = (F.metres ?? 12) * X.upm();
  o.x = X.G.px + Math.cos(o.ang) * d; o.y = X.G.py + Math.sin(o.ang) * d; o.metres = F.metres ?? 12;
  return [o];
}
function mapFailing() {
  const me = X.fromMap(X.G.px, X.G.py), p = X.WM.probeGeo(me.lat, me.lon);
  if (p && !p.failed) { failSince = 0; return false; }
  if (!failSince) failSince = Date.now();
  return Date.now() - failSince > (C().fallback?.afterSeconds ?? 25) * 1000;
}

/* the object the map draws for a place */
function make(kind, cx, cy, v) {
  const base = { key: `${kind}:${cx}:${cy}`, kind, cx, cy, lat: v[0], lon: v[1], tier: v[2], real: true, reach: (C().reachMetres ?? 45) * X.upm() };
  if (X.make?.[kind]) return X.make[kind](base, code(cx, cy), seedOf(kind + 'name', cx, cy));   // landmarks for faction takeovers (js/takeovers.js)
  if (kind === 'heal') return { ...base, heal: true, name: C().heal.name || 'Healing spring', colour: C().heal.colour || '#9ad0ff' };
  // bosses: each square's land follows a pattern, so any 3 x 3 block of squares has every land's boss
  const lands = C().raids.lands || ['gloom', 'pixel', 'dragon', 'arcane', 'hub'], land = lands[(((2 * cx + cy + 1) % lands.length) + lands.length) % lands.length];
  const park = (typeof RAIDS !== 'undefined' ? RAIDS.platforms : []).find((q) => q.land === land) || {};
  const p = { id: `rit_w${land}${code(cx, cy)}`, land, name: park.name || 'Ritual platform', boss: park.boss, real: true };
  return { ...base, p, id: p.id, hover: (typeof RAIDS !== 'undefined' && RAIDS.hover) || 9, colour: X.landColour(land), platform: true };
}

/* ---------------------------------------------------------------- for game.js */
const on = () => C().on !== false && X && X.real() && X.located();
export function heals() { if (!on() || C().heal?.on === false) return []; return mapFailing() ? fallbackNear('heal') : near('heal'); }
export function raids() { if (!on() || C().raids?.on === false) return []; return mapFailing() ? fallbackNear('raids') : near('raids'); }
/* landmarks for faction takeovers (js/takeovers-data.js, outside): looked up once a second, moved with the map every time */
let FLAGS = [], flagsAt = 0;
export function flags() {
  if (!on() || !C().flags || C().flags.on === false) return [];
  if (Date.now() - flagsAt > 1000) { flagsAt = Date.now(); FLAGS = mapFailing() ? fallbackNear('flags') : near('flags'); }
  else for (const o of FLAGS) if (!o.fallback) { const m = X.toMap(o.lat, o.lon); o.x = m.x; o.y = m.y; }
  return FLAGS;
}
/* the nearest healing spot (for the heal arrow), or null */
export function nearestHeal() { let b = null; for (const h of heals()) if (!b || h.metres < b.metres) b = h; return b; }
/* a short "look up from your phone" line, the first time a place shows (once per day) */
export function maybeWarn(toast) {
  const W = C().stayAware; if (!W || Date.now() - warnAt < 6e4) return;
  let last = 0; try { last = +localStorage.getItem('epic-places-warned') || 0; } catch (e) { }
  if (Date.now() - last < 864e5) { warnAt = Date.now(); return; }
  warnAt = Date.now(); try { localStorage.setItem('epic-places-warned', String(Date.now())); } catch (e) { }
  toast(W, 5200);
}
/* tests and dev tools */
export const _test = { decide, near, cellOf, cellBox, reset: () => { SAVED = {}; OBJ.clear(); failSince = 0; try { localStorage.removeItem(KEEP); } catch (e) { } } };
