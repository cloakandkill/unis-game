// Checks every 3D model for the faults that are easy to miss: parts that would show up black, missing colours,
// missing files, Unis that float or sink, and outfit pieces that would poke through each other.
//
//   node tools/check_models.mjs                     everything (about half a minute)
//   node tools/check_models.mjs hat_santa top_robe  just these: outfit parts, Uni ids, or .glb files
//
// "PROBLEM" needs fixing before the model goes live, "look" is worth a look in outfits.html or viewer.html.
// Needs the packages of tools/blender or tools/unis (npm install --prefix tools/unis). Guide: docs/MODELS.md "Check your models".
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(root, ...p);

/* ------------------------------------------------ what counts as a fault */
const LIMITS = {
  insideOut: .0004,    // an inside-out part shows as a solid black shape: at most this share of the model's skin
  wrongShade: .01,     // parts whose light and shadow are swapped
  sunk: .4, high: 1,   // a Uni's lowest point: this far below the ground (soft feet, puddles and roots do go in a little), or this far above (fliers hover)
  bootTop: .37,        // shoes taller than this should say how high they cover the trousers
};

const three = ['tools/unis', 'tools/blender'].map((d) => createRequire(at(d, 'x.js'))).map((r) => { try { return path.dirname(path.dirname(r.resolve('three'))); } catch (e) { return null; } }).find(Boolean);
if (!three) { console.log('Needs the three package once: npm install --prefix tools/unis'); process.exit(2); }
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } }; globalThis.self ??= globalThis;
const { registerHooks } = await import('node:module'), core = pathToFileURL(path.join(three, 'build/three.module.js')).href; registerHooks?.({ resolve: (s, c, next) => (s === 'three' ? { url: core, shortCircuit: true } : next(s, c)) });
const from = (p) => import(pathToFileURL(path.join(three, p)).href), THREE = await import(core), { GLTFLoader } = await from('examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await from('examples/jsm/libs/meshopt_decoder.module.js');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), load = (f) => { const b = fs.readFileSync(f); return new Promise((ok, no) => loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, no)); };
const G = {}; vm.createContext(G); vm.runInContext(['data.js', 'holidays-data.js', 'line-data.js'].map((f) => fs.readFileSync(at('js', f), 'utf8')).join('\n') + '\n;globalThis.o = { OUTFITS, UNIS: ALL_UNIS, LANDS };', G); const { OUTFITS, UNIS } = G.o;
const { MODEL_MANIFEST } = await import(pathToFileURL(at('js/model-manifest.js')).href), { OUTFIT_MANIFEST, OUTFIT_ICONS } = await import(pathToFileURL(at('js/outfit-manifest.js')).href);

/* ------------------------------------------------ the separate closed shapes a mesh is made of */
export function shells(m) {
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, ix = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), at = new Map(), w = new Int32Array(P.count), pos = [];
  for (let i = 0; i < P.count; i++) { const v = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld); pos.push(v);   // on its bones, standing still
    const k = `${Math.round(v.x * 5e3)},${Math.round(v.y * 5e3)},${Math.round(v.z * 5e3)}`; if (!at.has(k)) at.set(k, i); w[i] = at.get(k); }
  const par = Int32Array.from(w, (_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let i = 0; i < ix.length; i += 3) { par[find(w[ix[i + 1]])] = find(w[ix[i]]); par[find(w[ix[i + 2]])] = find(w[ix[i]]); }
  const out = new Map(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    const [A, B, C] = [ix[i], ix[i + 1], ix[i + 2]], r = find(w[A]); let s = out.get(r); if (!s) out.set(r, s = { volume: 0, area: 0, shade: 0, edges: new Map(), low: 9, high: -9, ref: pos[A] });
    a.copy(pos[A]).sub(s.ref); b.copy(pos[B]).sub(s.ref); c.copy(pos[C]).sub(s.ref); s.volume += a.dot(q.copy(b).cross(c)) / 6; n.copy(b).sub(a).cross(q.copy(c).sub(a)); const ar = n.length() / 2; s.area += ar;
    if (N) { q.fromBufferAttribute(N, A).add(a.fromBufferAttribute(N, B)).add(a.fromBufferAttribute(N, C)).applyMatrix3(nm); s.shade += Math.sign(q.dot(n)) * ar; }
    for (const k of [A, B, C]) { s.low = Math.min(s.low, pos[k].y); s.high = Math.max(s.high, pos[k].y); }
    for (const [x, y] of [[w[A], w[B]], [w[B], w[C]], [w[C], w[A]]]) if (x !== y) { const k = x < y ? x + ',' + y : y + ',' + x; s.edges.set(k, (s.edges.get(k) || 0) + 1); }
  }
  return [...out.values()].map((s) => { let open = 0; for (const e of s.edges.values()) if (e === 1) open++; return { ...s, open, edges: undefined }; });
}

let problems = 0, looks = 0, count = 0; const say = (kind, who, text) => { if (kind === 'PROBLEM') problems++; else looks++; console.log(`${kind.padEnd(8)} ${who.padEnd(20)} ${text}`); };
const HEX = /^#[0-9a-f]{6}$/i, OWN = /^(skin|hair|eyes|faction|tip|(hair|hat|face|top|bottoms|shoes|back|neck|marks|beard)\.(main|trim|detail)|body|trim|glow)$/, LOOK = new Set(['eye', ...UNIS.flatMap((u) => Object.keys(u.look || {}))]), KNOWN = { test: (s) => OWN.test(s) || LOOK.has(s) };
const UNI = Object.fromEntries(UNIS.map((u) => [u.id, u])), some = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined));
const colourOf = (u) => u && { normal: { ...u.look, eye: u.look.eye || '#1e1a24' }, shiny: { ...u.look, eye: u.look.eye || '#1e1a24', ...some(u.shiny) } };   // the same colours the game uses (uniModel in js/models.js)
async function model(who, file, uni) {
  const f = path.isAbsolute(file) ? file : at(file.split('?')[0]); if (!fs.existsSync(f)) return say('PROBLEM', who, 'the file is missing: ' + file.split('?')[0]); count++;
  const g = await load(f); g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { const q = o.userData.unis_q; if (o.isMesh && q) { const P = o.geometry.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a[i * 3] = P.getX(i) * q; a[i * 3 + 1] = P.getY(i) * q; a[i * 3 + 2] = P.getZ(i) * q; } o.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); } });   /* whole-number positions back to real sizes */
  let area = 0, inside = 0, shade = 0, low = 9, high = -9; const where = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return; const u = o.userData, see = u.unis_sheer, geo = o.geometry; let slots = u.unis_slots; if (typeof slots === 'string') slots = JSON.parse(slots);
    const sl = geo.attributes._slot, su = geo.attributes._surf;
    if (slots && (sl || su)) { let top = 0; for (let i = 0; i < (sl || su).count; i++) top = Math.max(top, Math.round((sl || su).getX(i))); if (top >= slots.length) say('PROBLEM', who, `uses colour number ${top}, but the file only has ${slots.length}`);
      for (const s of slots) { const [name, , fallback] = Array.isArray(s) ? s : [s], at = colourOf(uni && UNI[who]);
        for (const src of String(name).replace(/:[\d.]+$/, '').split('>')) if (!HEX.test(src)) { if (!KNOWN.test(src)) say('PROBLEM', who, `unknown colour "${src}"`); else if (at && !fallback) for (const [kind, set] of Object.entries(at)) if (!HEX.test(set[src])) say('PROBLEM', who, `"${src}" has no colour on the ${kind} one, so it would show up bright pink`); } } }
    else if (!geo.attributes.color) say('PROBLEM', who, `${o.name} has no colours`);
    for (const s of shells(o)) { area += s.area; if (!u.unis_glow && !see) { low = Math.min(low, s.low); high = Math.max(high, s.high); } if (see) continue; if (s.volume < 0 && !s.open) { inside += s.area; where.push((s.low + s.high) / 2); } if (s.shade < -.5 * s.area) shade += s.area; }
  });
  if (inside / area > LIMITS.insideOut) say('PROBLEM', who, `${where.length} part${where.length > 1 ? 's are' : ' is'} inside out and would look black (at height ${[...new Set(where.map((y) => y.toFixed(1)))].slice(0, 5).join(', ')})`);
  if (shade / area > LIMITS.wrongShade) say('PROBLEM', who, `light and shadow are swapped on ${(shade / area * 100).toFixed(0)}% of it`);
  if (uni && (low < -LIMITS.sunk || low > LIMITS.high)) say('look', who, `its lowest point is ${Math.abs(low).toFixed(2)} ${low > 0 ? 'above' : 'below'} the ground`);
  return { low, high };
}

/* ------------------------------------------------ outfits: the data and how pieces layer */
const DRAWN = await import('data:text/javascript;base64,' + fs.readFileSync(at('js/player-icons.js')).toString('base64')), BOOKS = { hair: DRAWN.HAIR, hat: DRAWN.HATS, face: DRAWN.WEAR, neck: DRAWN.NECKS, mouth: DRAWN.MOUTHS, marks: DRAWN.MARKS, beard: DRAWN.BEARDS };
const PART = OUTFITS.parts, inPlayer = Object.keys(PART).filter((p) => PART[p].base);
async function part(id) {   // a part with no file on purpose (bare: true, the bald head) is fine
  const p = PART[id]; let box = null; if (!p.base) { const e = OUTFIT_MANIFEST[id]; if (!e && p.bare) return; if (!e) return say('PROBLEM', id, 'has no model yet: python3 tools/blender/make_outfits.py --only ' + id); if (!e.file) return; hash(id, e.file); box = await model(id, e.file); if (!box) return; }
  const c = p.covers || {}; if (!box) return;
  if (p.slot === 'top' && c.above === undefined) say('look', id, `add covers: { above: ${(box.low + .05).toFixed(2)} } so trousers never poke through`);
  if (p.slot === 'shoes' && box.high > LIMITS.bootTop && c.below === undefined) say('look', id, `boots this tall need covers: { below: ${(box.high - .02).toFixed(2)} } to hold the trousers`);
  if (p.slot === 'hat' && !['cap', 'hood', 'keep', 'hide'].includes(p.hair)) say('PROBLEM', id, 'say what the hair does under it: hair: "cap", "hood", "keep" or "hide"');
}
function items() {
  for (const [id, p] of Object.entries(PART)) if (BOOKS[p.slot] && !BOOKS[p.slot][id]) say('look', id, 'has no drawing for the 2D player icons yet: js/player-icons.js (docs/OUTFITS.md, "Drawn player icons")');
  const seen = new Set(); for (const it of OUTFITS.items) {
    if (seen.has(it.id)) say('PROBLEM', it.id, 'two pieces share this id'); seen.add(it.id);
    if (!PART[it.part]) say('PROBLEM', it.id, `there is no shape called "${it.part}"`); else if (PART[it.part].slot !== it.slot) say('PROBLEM', it.id, `is a ${it.slot}, but its shape is a ${PART[it.part].slot}`);
    for (const set of [it.colours || {}, ...(it.variants || [])]) for (const [k, v] of Object.entries(set)) if (k !== 'name' && v !== 'faction' && !HEX.test(v)) say('PROBLEM', it.id, `${k} is not a colour: ${v}`);
    const free = OUTFITS.slots.find((x) => x.id === it.slot)?.free;
    if (!it.colours && !it.variants && it.slot !== 'hair' && !free) say('PROBLEM', it.id, 'has no colours');
    if (!OUTFIT_ICONS.includes(it.id)) say('look', it.id, 'has no ready-made picture (the game takes one itself, which is slower): node tools/explorer/icons.mjs ' + it.id);
  }
}
/* GitHub Pages leaves out files and folders whose name starts with an underscore, so the live game would not find them */
function served(d) { for (const e of fs.readdirSync(at(d), { withFileTypes: true })) { if (e.name[0] === '_') say('PROBLEM', d + '/' + e.name, 'starts with an underscore, so it is missing on the live site: rename it'); else if (e.isDirectory()) served(d + '/' + e.name); } }
function hash(who, file) { const [f, v] = file.split('?v='); if (v && fs.existsSync(at(f)) && !who.startsWith('chest_') && !/\/classic\//.test(f) && crypto.createHash('md5').update(fs.readFileSync(at(f))).digest('hex').slice(0, 6) !== v) say('look', who, 'the file changed but its address did not, so phones may keep the old one: run its generator again'); }

const want = process.argv.slice(2), dir = (d) => fs.readdirSync(at(d)).filter((f) => f.endsWith('.glb')).map((f) => d + '/' + f);
if (want.length) for (const w of want) { if (w.endsWith('.glb')) await model(path.basename(w, '.glb'), path.resolve(w), false); else if (PART[w]) await part(w); else if (MODEL_MANIFEST[w]) await model(w, MODEL_MANIFEST[w].file, !/^(chest_|player)/.test(w)); else say('PROBLEM', w, 'I know no outfit part, Uni or file by this name'); }
else {
  for (const d of ['models', 'icons', 'scenes', 'js']) served(d); items(); await model('player', MODEL_MANIFEST.player.file); for (const p of Object.keys(PART)) await part(p); for (const f of dir('models/landmarks')) await model(path.basename(f, '.glb'), f);
  for (const u of UNIS) if (!MODEL_MANIFEST[u.id]) say('PROBLEM', u.id, 'has no model yet: python3 tools/unis/make_unis.py --only ' + u.id);
  for (const [k, e] of Object.entries(MODEL_MANIFEST)) if (k !== 'player') await model(k, e.file, !k.startsWith('chest_'));
}
console.log(problems || looks ? `\n${count} models checked: ${problems} problem${problems === 1 ? '' : 's'}, ${looks} to look at` : `${count} models checked: all fine (${inPlayer.length} more parts are inside models/explorer/base.glb)`); process.exit(problems ? 1 : 0);
