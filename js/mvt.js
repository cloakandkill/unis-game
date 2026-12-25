/* =====================================================================
   Uni-mons — tiny Mapbox Vector Tile (MVT v2) decoder
   Reads the protobuf bytes of one vector tile and returns its layers as
   plain objects. No dependencies (no three.js), so it also runs inside a
   Web Worker (see js/worldtile.js).

     decodeMVT(bytes, wanted?) -> { layerName: { extent, features: [
        { type: 1 point | 2 line | 3 polygon, props: { key: value },
          geom: [ [x0, y0, x1, y1, ...], ... ] } ] } }

   geom holds one ring / line / point group per entry, in tile pixels
   (0..extent, y down). For polygons, rings keep the file's winding:
   positive surveyor area = outer ring, negative = hole (MVT spec 4.3.4.4).
   Spec: https://github.com/mapbox/vector-tile-spec/tree/master/2.1
   ===================================================================== */

class Reader {
  constructor(buf) { this.b = buf; this.p = 0; }
  varint() {
    const b = this.b; let r = 0, s = 1, x;
    // up to 10 bytes; numbers above 2^53 lose precision (never needed for tiles)
    do { x = b[this.p++]; r += (x & 0x7f) * s; s *= 128; } while (x >= 0x80 && this.p < b.length);
    return r;
  }
  svarint() { const n = this.varint(); return n % 2 === 1 ? -(n + 1) / 2 : n / 2; }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.p += 8;
    else if (wire === 2) { const n = this.varint(); this.p += n; }
    else if (wire === 5) this.p += 4;
    else throw new Error('mvt: bad wire type ' + wire);
  }
  bytes() { const n = this.varint(), s = this.p; this.p += n; return this.b.subarray(s, s + n); }
  string() { return utf8(this.bytes()); }
  packed() { const end = this.varint() + this.p, out = []; while (this.p < end) out.push(this.varint()); return out; }
}
const TD = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
function utf8(u) { if (TD) return TD.decode(u); let s = ''; for (const c of u) s += String.fromCharCode(c); return s; }

function readValue(r) {
  const end = r.varint() + r.p; let v = null;
  while (r.p < end) {
    const tag = r.varint(), f = tag >> 3, w = tag & 7;
    if (f === 1) v = r.string();
    else if (f === 2) { v = new DataView(r.b.buffer, r.b.byteOffset + r.p, 4).getFloat32(0, true); r.p += 4; }
    else if (f === 3) { v = new DataView(r.b.buffer, r.b.byteOffset + r.p, 8).getFloat64(0, true); r.p += 8; }
    else if (f === 4 || f === 5) v = r.varint();
    else if (f === 6) v = r.svarint();
    else if (f === 7) v = !!r.varint();
    else r.skip(w);
  }
  return v;
}

/* command stream -> list of point groups (tile pixels) */
function readGeometry(cmds, type) {
  const out = []; let x = 0, y = 0, cur = null, i = 0;
  while (i < cmds.length) {
    const c = cmds[i++], id = c & 7, n = c >> 3;
    if (id === 1 || id === 2) {
      for (let k = 0; k < n && i + 1 < cmds.length; k++) {
        const dx = cmds[i++], dy = cmds[i++];
        x += (dx >>> 1) ^ -(dx & 1); y += (dy >>> 1) ^ -(dy & 1);
        if (id === 1) { if (cur && (type !== 1)) out.push(cur); if (!cur || type !== 1) cur = []; }
        cur.push(x, y);
      }
    } else if (id === 7) { /* ClosePath: rings are implicitly closed */ }
    else break;
  }
  if (cur) out.push(cur);
  return out;
}

function readFeature(r, keys, vals) {
  const end = r.varint() + r.p, f = { id: null, type: 0, props: {}, geom: null }; let tags = null, cmds = null;
  while (r.p < end) {
    const tag = r.varint(), fld = tag >> 3, w = tag & 7;
    if (fld === 1) f.id = r.varint();
    else if (fld === 2) tags = r.packed();
    else if (fld === 3) f.type = r.varint();
    else if (fld === 4) cmds = r.packed();
    else r.skip(w);
  }
  if (tags) for (let i = 0; i + 1 < tags.length; i += 2) { const k = keys[tags[i]]; if (k != null) f.props[k] = vals[tags[i + 1]]; }
  f.geom = cmds ? readGeometry(cmds, f.type) : [];
  return f;
}

function readLayer(r, wanted) {
  const end = r.varint() + r.p, keys = [], vals = [], feats = []; let name = '', extent = 4096;
  // keys/values can come after features in the byte stream, so read features raw first
  const raw = [];
  while (r.p < end) {
    const tag = r.varint(), f = tag >> 3, w = tag & 7;
    if (f === 1) name = r.string();
    else if (f === 2) { const s = r.p, n = r.varint(); raw.push(s); r.p += n; }
    else if (f === 3) keys.push(r.string());
    else if (f === 4) vals.push(readValue(r));
    else if (f === 5) extent = r.varint();
    else r.skip(w);
  }
  if (wanted && !wanted.has(name)) return { name, layer: null };
  const save = r.p;
  for (const s of raw) { r.p = s; feats.push(readFeature(r, keys, vals)); }
  r.p = save;
  return { name, layer: { extent, features: feats } };
}

export function decodeMVT(bytes, wanted) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), r = new Reader(u), out = {};
  const want = wanted ? new Set(wanted) : null;
  while (r.p < u.length) {
    const tag = r.varint(), f = tag >> 3, w = tag & 7;
    if (f === 3 && w === 2) { const { name, layer } = readLayer(r, want); if (layer) out[name] = layer; }
    else r.skip(w);
  }
  return out;
}

/* surveyor's area of a flat [x0,y0,x1,y1,...] ring (MVT: > 0 = outer ring) */
export function ringArea(p) { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return a / 2; }

/* polygon feature -> [ [outer, hole, hole], [outer, ...] ] */
export function polygons(geom) {
  const out = []; let cur = null;
  for (const ring of geom) {
    if (ring.length < 6) continue;
    const a = ringArea(ring); if (a === 0) continue;
    if (a > 0 || !cur) { cur = [ring]; out.push(cur); } else cur.push(ring);
  }
  return out;
}

/* gzip-compressed bytes? (some servers send tiles gzipped without saying so) */
export const isGzip = (u) => u.length > 2 && u[0] === 0x1f && u[1] === 0x8b;
