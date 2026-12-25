// Pictures of the Unis, drawn by the game's own js/models.js without a browser.
//
//   npm install --prefix tools/unis                                  (once; Linux also needs xvfb: sudo apt install xvfb)
//   xvfb-run -a node tools/unis/look.mjs --lines=howlpup --views=0.6,2.5 --out=/tmp/howlpup.png
//   xvfb-run -a node tools/unis/look.mjs --land=gloom --models=/tmp/try     look at models made with --out /tmp/try
//   xvfb-run -a node tools/unis/look.mjs --ids=howlpup --anim=Idle:0,Walk:.3,Attack:.5
//   xvfb-run -a node tools/unis/look.mjs --icons                     the 2D icons (icons/unis), all or --ids / --lines
//
// Options: --ids --lines --land  which ones · --views  camera angles in radians (0 = front) · --anim clip:part (0..1)
//   --shiny · --tile picture size · --cols per row · --h how much height fits · --el camera height · --bg colour
import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path'; import http from 'node:http'; import vm from 'node:vm';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url); const createGL = require('gl'); const { PNG } = require('pngjs');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.length ? v.join('=') : '1']; }));
const root = path.resolve(args.root || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')), TS = +(args.tile || 200), cols = +(args.cols || 12), out = args.out || '/tmp/unis.png';
globalThis.ProgressEvent ??= class ProgressEvent extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.requestAnimationFrame = () => 0;
const fakeCtx = new Proxy({}, { get: (t, p) => p === 'measureText' ? () => ({ width: 10 }) : p === 'createRadialGradient' || p === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (typeof p === 'string' ? () => {} : undefined), set: () => true });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => fakeCtx, style: {}, addEventListener() {} }), createElementNS: () => ({ width: 1, height: 1, getContext: () => fakeCtx, style: {}, addEventListener() {} }) };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200); fs.createReadStream(f).pipe(r); });
await new Promise((res) => srv.listen(0, '127.0.0.1', res)); const base = `http://127.0.0.1:${srv.address().port}/`;
const THREE = await import('three'); const M = await import(path.join(root, 'js/models.js')); const { MODEL_MANIFEST } = await import(path.join(root, 'js/model-manifest.js'));
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/holidays-data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/line-data.js'), 'utf8') + ";globalThis.__o={ALL:[...(typeof ALL_UNIS!=='undefined'?ALL_UNIS:UNIS),...(typeof MYTHICALS!=='undefined'?MYTHICALS:[]),...(typeof LEADER_UNIS!=='undefined'?LEADER_UNIS:[]),...(typeof RAID_UNIS!=='undefined'?RAID_UNIS:[])]}", ctx);
const seen = new Set(); const all = ctx.__o.ALL.filter((u) => !seen.has(u.id) && seen.add(u.id)), by = Object.fromEntries(all.map((u) => [u.id, u]));
let ids; if (args.ids) ids = args.ids.split(','); else if (args.lines) ids = args.lines.split(',').flatMap((i) => [i + '_0', i, i + '_1', i + '_2', i + '_3']); else ids = all.filter((u) => (args.icons || !u.evo?.stage) && (!args.land || u.land === args.land)).map((u) => u.id);
ids = ids.filter((i) => by[i]);
if (args.icons && !args.size) {   // Mythicals get bigger icons: they are shown large (js/tier-look.js)
  const big = ids.filter((i) => by[i].rarity === 'mythical'); ids = ids.filter((i) => !big.includes(i));
  if (big.length) execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--icons', '--size=384', '--ids=' + big, ...(args.out ? ['--out=' + args.out] : []), ...(args.models ? ['--models=' + args.models] : []), ...(args.yaw ? ['--yaw=' + args.yaw] : [])], { stdio: 'inherit' });
  if (!ids.length) process.exit(0);
}
const views = (args.views || '0.6').split(',').map(Number);           // yaw in radians of the camera round the model
const anims = (args.anim || 'Idle:0').split(',').map((s) => s.split(':'));   // clip:time list
const shots = ids.flatMap((id) => anims.flatMap((an) => views.map((v) => ({ id, v, an }))));
const rows = Math.ceil(shots.length / cols), W = cols * TS, H = rows * TS;
const gl = createGL(W > 4096 ? 4096 : TS * 2, TS * 2, { antialias: false, preserveDrawingBuffer: true });
const cv = { width: TS * 2, height: TS * 2, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
const R = new THREE.WebGLRenderer({ canvas: cv, context: gl, antialias: false, alpha: true }); R.setSize(TS * 2, TS * 2, false); R.setPixelRatio(1);
const RT = new THREE.WebGLRenderTarget(TS * 2, TS * 2); RT.texture.colorSpace = THREE.SRGBColorSpace;
for (const id of ids) { const f = args.models ? args.models + '/' + id + '.glb' : null; M.MODEL_FILES[id] = f && fs.existsSync(f) ? null : base + MODEL_MANIFEST[id].file; }
if (args.models) { const srv2 = http.createServer((q, r) => { const f = path.join(args.models, q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200); fs.createReadStream(f).pipe(r); }); await new Promise((res) => srv2.listen(0, '127.0.0.1', res)); srv2.unref(); for (const id of ids) if (M.MODEL_FILES[id] === null) M.MODEL_FILES[id] = `http://127.0.0.1:${srv2.address().port}/${id}.glb`; }
await M.preloadModels(ids);
if (args.icons) { await icons(); process.exit(0); }
const sheet = new PNG({ width: W, height: H }); const buf = new Uint8Array(TS * 2 * TS * 2 * 4);
const bg = args.bg ? new THREE.Color(args.bg) : new THREE.Color('#b9d6ea');
const bgs = [Math.round(bg.clone().convertLinearToSRGB().r * 255), Math.round(bg.clone().convertLinearToSRGB().g * 255), Math.round(bg.clone().convertLinearToSRGB().b * 255)];
let k = 0; const cache = new Map();
for (const { id, v, an } of shots) {
  const scene = new THREE.Scene(); scene.background = bg;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 4); scene.add(sun);
  let model = cache.get(id); if (!model) { model = M.uniModel(by[id], { shiny: !!args.shiny }); cache.set(id, model); }
  scene.add(model); const g = model.userData.gl;
  if (g) { g.mixer.stopAllAction(); const a = g.actions[an[0]]; if (a) { a.reset(); a.play(); a.setLoop(THREE.LoopRepeat, Infinity); g.mixer.setTime(+an[1] * a.getClip().duration); } }
  model.updateMatrixWorld(true); const baked = [];
  model.traverse((o) => { if (o.isSkinnedMesh) baked.push(o); });
  const bakeG = new Map(), tmp = [];
  for (const o of baked) { o.skeleton.update(); let g3 = bakeG.get(o.geometry); if (!g3) { g3 = bakeSkin(o); bakeG.set(o.geometry, g3); }
    const mm = new THREE.Mesh(g3, o.material); mm.renderOrder = o.renderOrder; mm.frustumCulled = false; scene.add(mm); tmp.push(mm); o.visible = false; }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshBasicMaterial({ color: '#8fbf7a' })); disc.rotation.x = -Math.PI / 2; disc.position.y = -.01; scene.add(disc);
  const h = +(args.h || 3.0), cam = new THREE.PerspectiveCamera(30, 1, .1, 100); const d = h * 2.1, el = +(args.el || .3);
  cam.position.set(Math.sin(v) * d * Math.cos(el), h * .42 + d * Math.sin(el), Math.cos(v) * d * Math.cos(el)); cam.lookAt(0, h * .42, 0);
  R.setRenderTarget(null); R.render(scene, cam); gl.readPixels(0, 0, TS * 2, TS * 2, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  const cx = (k % cols) * TS, cy = Math.floor(k / cols) * TS;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) for (let c = 0; c < 4; c++) {
    let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += buf[(((TS - 1 - y) * 2 + b) * TS * 2 + x * 2 + a) * 4 + c];
    sheet.data[((cy + y) * W + cx + x) * 4 + c] = c === 3 ? 255 : s >> 2;
  }
  scene.remove(model); for (const b of baked) b.visible = true; for (const g2 of bakeG.values()) g2.dispose(); k++;
}
fs.writeFileSync(out, PNG.sync.write(sheet)); fs.writeFileSync(out + '.txt', shots.map((s, i) => `${i} r${Math.floor(i / cols)}c${i % cols} ${s.id}`).join('\n'));
console.log(out, W + 'x' + H, shots.length); process.exit(0);

/* the 2D icons: two flat pictures of each form (its plain colours, and its shape), which icon2d.py turns into a drawing.
   One <id>.webp per form and <id>-s.webp for its shiny, in icons/unis. */
async function icons() {
  const S = +(args.size || 192), big = S * 3, dir = path.resolve(args.out ? args.out : path.join(root, 'icons/unis')), tmpd = fs.mkdtempSync('/tmp/unicons-'); fs.mkdirSync(dir, { recursive: true });
  const rt = createGL(big, big, { antialias: false, preserveDrawingBuffer: true, alpha: true }), c2 = { width: big, height: big, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => rt };
  const R2 = new THREE.WebGLRenderer({ canvas: c2, context: rt, alpha: true, premultipliedAlpha: false }); R2.setSize(big, big, false); R2.setClearColor(0x000000, 0); const px = new Uint8Array(big * big * 4);
  const srgb = 'vec3 enc(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }', mat = (vs, fs, u = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, side: THREE.DoubleSide });
  const two = mat('attribute vec3 color; attribute vec4 aC2; attribute vec3 aSurf; varying vec3 a; varying vec3 b; varying float k; void main() { a = color; b = aC2.rgb; k = aSurf.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', srgb + ' varying vec3 a; varying vec3 b; varying float k; void main() { gl_FragColor = vec4(enc(k > 0. ? a : b), 1.); }');
  const one = mat('attribute vec3 color; varying vec3 a; void main() { a = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', srgb + ' varying vec3 a; void main() { gl_FragColor = vec4(enc(a), 1.); }');
  const U = { z0: { value: 0 }, z1: { value: 1 } }, nv = 'varying vec3 n; varying float z; void main() { n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }', nf = (glow) => `varying vec3 n; varying float z; uniform float z0; uniform float z1; void main() { vec3 q = normalize(n); if (q.z < 0.) q = -q; float d = clamp((z - z0) / (z1 - z0), 0., .999) * 255.; gl_FragColor = vec4(${glow ? 'vec2(0.)' : 'q.xy * .5 + .5'}, floor(d) / 255., fract(d)); }`;
  const shape = mat(nv, nf(false), U), shapeGlow = mat(nv, nf(true), U); for (const m of [shape, shapeGlow]) m.blending = THREE.NoBlending;
  for (const id of ids) for (const shiny of [false, true]) {
    const scene = new THREE.Scene(), model = M.uniModel(by[id], { shiny }), g = model.userData.gl; if (g) { g.mixer.stopAllAction(); const a = g.actions.Idle; a.reset(); a.play(); g.mixer.setTime(0); }
    model.traverse((o) => { if (o.isBone && /^wing[.]?[LR]$/.test(o.name)) o.scale.setScalar(.74); });   // smaller wings, so the Uni itself fills the icon
    model.updateMatrixWorld(true); const yaw = +(args.yaw || .48), el = .12, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60); cam.position.set(Math.sin(yaw) * Math.cos(el) * 20, 1 + Math.sin(el) * 20, Math.cos(yaw) * Math.cos(el) * 20); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true);
    const v = new THREE.Vector3(), core = [], parts = [];
    model.traverse((o) => { if (!o.isMesh || !o.visible || o.material.side === THREE.BackSide) return; if (o.isSkinnedMesh) o.skeleton.update(); const m = o.isSkinnedMesh ? bakeSkin(noFloaters(o)) : o.geometry.clone().applyMatrix4(o.matrixWorld); parts.push([m, !!o.material.isMeshBasicMaterial]); const ix = m.index?.array; for (let j = 0; j < (ix ? ix.length : m.attributes.position.count); j++) { const i = ix ? ix[j] : j; v.fromBufferAttribute(m.attributes.position, i).applyMatrix4(cam.matrixWorldInverse); core.push([v.x, v.y, -v.z]); } });
    const srt = [0, 1, 2].map((k) => Float64Array.from(core, (q) => q[k]).sort()), at = (k, t) => { const l = srt[k]; return l[Math.min(l.length - 1, Math.floor(l.length * t))]; }, x0 = at(0, 0), x1 = at(0, 1), y0 = at(1, 0), y1 = at(1, 1);
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.075, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; cam.left = mx - half; cam.right = mx + half; cam.bottom = my - half; cam.top = my + half; cam.updateProjectionMatrix(); U.z0.value = at(2, 0) - .05; U.z1.value = U.z0.value + half * 2.6;
    const ms = parts.map(([m, glow]) => { const q = new THREE.Mesh(m, one); q.userData = { col: m.attributes.aC2 ? two : one, nd: glow ? shapeGlow : shape }; q.frustumCulled = false; scene.add(q); return q; });
    for (const kind of ['col', 'nd']) { for (const q of ms) q.material = q.userData[kind]; R2.render(scene, cam); rt.readPixels(0, 0, big, big, rt.RGBA, rt.UNSIGNED_BYTE, px); fs.writeFileSync(path.join(tmpd, id + (shiny ? '-s' : '') + '.' + kind), px); }
    for (const [m] of parts) m.dispose();
  }
  execFileSync('python3', [path.join(root, 'tools/unis/icon2d.py'), tmpd, dir, String(S)], { stdio: 'inherit' }); fs.rmSync(tmpd, { recursive: true });
  if (!args.out) {   // tell the game which icons there are
    const have = fs.readdirSync(dir).filter((f) => f.endsWith('.webp') && !f.endsWith('-s.webp')).map((f) => f.slice(0, -5)).sort(), v = crypto.createHash('md5'); for (const f of fs.readdirSync(dir).sort()) v.update(fs.readFileSync(path.join(dir, f)));
    fs.writeFileSync(path.join(root, 'js/uni-pics.js'), `/* Made by tools/unis/look.mjs --icons: the Unis that have a 2D icon (id.webp, and id-s.webp for the shiny).\n   To use an icon of your own see docs/ICONS.md. */\nconst UNI_PICS = { dir: 'icons/unis/', v: '${v.digest('hex').slice(0, 6)}', ids: '${have.join(' ')}' };\n`);
  }
  console.log(ids.length * 2 + ' icons in ' + dir);
}
/* an icon leaves out what floats around a Uni (coins, rings, sparkles): it would make the Uni itself tiny */
function noFloaters(o) {
  const off = new Set(o.skeleton.bones.map((b, i) => (/^orbit/.test(b.name) ? i : -1)).filter((i) => i >= 0)), g = o.geometry; if (!off.size || !g.index) return o;
  const ix = [...g.index.array], keep = [], J = g.attributes.skinIndex; for (let i = 0; i < ix.length; i += 3) if (!off.has(J.getX(ix[i]))) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const h = g.clone(); h.setIndex(keep); return { geometry: h, skeleton: o.skeleton, bindMatrix: o.bindMatrix };
}
/* the pose worked out on the processor (headless WebGL has no texture skinning) */
function bakeSkin(o) {
  const g = o.geometry.clone(), P = o.geometry.attributes.position, N = o.geometry.attributes.normal, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, np = new Float32Array(P.count * 3), nn = new Float32Array(P.count * 3), sum = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const bm = o.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix));
  for (let i = 0; i < P.count; i++) { const e = sum.elements.fill(0); for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (!w) continue; const be = bm[si.getComponent(i, j)].elements; for (let z = 0; z < 16; z++) e[z] += be[z] * w; } p.fromBufferAttribute(P, i).applyMatrix4(sum); q.fromBufferAttribute(N, i).transformDirection(sum); np.set([p.x, p.y, p.z], i * 3); nn.set([q.x, q.y, q.z], i * 3); }
  g.setAttribute('restPos', P); g.setAttribute('position', new THREE.BufferAttribute(np, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g;
}
