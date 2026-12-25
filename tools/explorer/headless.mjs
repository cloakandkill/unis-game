// Runs the game's own 3D code without a browser, so tools can take pictures of it.
//   npm install --prefix tools/explorer        (once; Linux also needs xvfb: sudo apt install xvfb)
// Used by icons.mjs and look.mjs. Everything here stands in for a part of the browser.
import { registerHooks, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(process.env.GL_TOOLS ? process.env.GL_TOOLS + '/' : import.meta.url), nreq = process.env.CANVAS_TOOLS ? createRequire(process.env.CANVAS_TOOLS + '/') : require;
const THREE_DIR = path.join(path.dirname(require.resolve('three')), '..');
export const ROOT = process.env.ROOT || path.join(HERE, '..', '..');
registerHooks({ resolve(s, c, n) {
  if (s === 'three') return { url: pathToFileURL(THREE_DIR + '/build/three.module.js').href, shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: pathToFileURL(THREE_DIR + '/examples/jsm/' + s.slice(13)).href, shortCircuit: true };
  return n(s, c); } });
const NC = nreq('@napi-rs/canvas'); export const createCanvas = NC.createCanvas, loadImage = NC.loadImage;
const createGL = require('gl');
const G = globalThis;
class El { constructor(t) { this.tagName = t; this.style = { setProperty() {} }; this.children = []; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; this.clientWidth = +(process.env.W || 390); this.clientHeight = +(process.env.H || 844); }
  prepend() {} append() {} appendChild() {} addEventListener() {} removeEventListener() {} setAttribute() {} getContext() { return null; } querySelector() { return null; } remove() {} }
G.window = G; G.self = G; G.innerWidth = +(process.env.W || 390); G.innerHeight = +(process.env.H || 844); G.devicePixelRatio = 1;
G.addEventListener = () => {}; G.removeEventListener = () => {}; G.matchMedia = () => ({ matches: false, addEventListener() {} });
G.ProgressEvent = class { constructor(t, o) { Object.assign(this, o); } };
G.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 5); G.cancelAnimationFrame = clearTimeout;
if (!G.localStorage) G.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const mkCanvas = () => { const c = createCanvas(300, 150); c.style = {}; c.addEventListener = () => {}; return c; };
class Img { constructor() { this.l = {}; } addEventListener(k, f) { this.l[k] = f; } removeEventListener() {} set src(u) { (async () => { try { const b = u.startsWith('data:') ? Buffer.from(u.split(',')[1], 'base64') : u.startsWith('blob:') ? Buffer.from(await (await fetch(u)).arrayBuffer()) : fs.readFileSync(toPath(u)); const i = await loadImage(b); this._i = i; this.width = this.naturalWidth = i.width; this.height = this.naturalHeight = i.height; this.complete = true; this.l.load?.call(this); this.onload?.(); } catch (e) { console.error('img', u, e.message); this.l.error?.call(this, e); this.onerror?.(e); } })(); } }
const toPath = (u) => { u = String(u).split('?')[0]; if (u.startsWith('file:')) u = new URL(u).pathname; const ov = process.env.OVR && path.join(process.env.OVR, path.basename(u)); if (ov && u.includes('models/unis/') && fs.existsSync(ov)) return ov; return path.isAbsolute(u) ? u : path.join(ROOT, u); };
G.Image = Img; G.HTMLImageElement = Img; G.HTMLCanvasElement = createCanvas(1, 1).constructor;
G.document = { getElementById: () => null, createElement: (t) => t === 'canvas' ? mkCanvas() : t === 'img' ? new Img() : new El(t), createElementNS: (n, t) => t === 'canvas' ? mkCanvas() : t === 'img' ? new Img() : new El(t), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: new El('body'), documentElement: new El('html'), head: new El('head'), fonts: { ready: Promise.resolve(), load: async () => [] }, hidden: false, baseURI: 'file://' + ROOT + '/' };
const rf = G.fetch; G.fetch = async (u, o) => { u = typeof u === 'object' ? u.url : u; if (/^(blob|data|https?):/.test(u)) return rf(u, o); try { return new Response(fs.readFileSync(toPath(u))); } catch (e) { return new Response('', { status: 404 }); } };
const RQ = G.Request; G.Request = class { constructor(u, o) { this.url = String(u); Object.assign(this, o); } };
G.createImageBitmap = async (b, o) => { const buf = Buffer.from(await b.arrayBuffer()); const i = await loadImage(buf); i.close = () => {}; i._pre = o?.premultiplyAlpha === 'premultiply'; return i; };
for (const f of ['data', 'holidays-data', 'art'].filter((f) => fs.existsSync(ROOT + '/js/' + f + '.js'))) vm.runInThisContext(fs.readFileSync(ROOT + '/js/' + f + '.js', 'utf8'), { filename: f + '.js' });
export const J = (f) => { const src = fs.readFileSync(ROOT + '/js/game.js', 'utf8'); const v = (src.match(/scenes\.js(\?v=[^']*)/) || [])[1] || ''; return import(pathToFileURL(ROOT + '/js/' + f).href + v); };
/* patch three to draw into headless-gl; textures from napi canvas/images are converted to raw pixels */
export async function makeRenderer(w, h) {
  const THREE = await import('three');
  const gl = createGL(w, h, { antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true, stencil: false, createWebGL2Context: true });
  const px = (s) => { const c = s._i || s; if (!c.width) return null; const k = createCanvas(c.width, c.height), x = k.getContext('2d'); x.drawImage(c, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  let flip = false, pre = false; const ps = gl.pixelStorei.bind(gl);
  gl.pixelStorei = (k, v) => { if (k === gl.UNPACK_FLIP_Y_WEBGL) { flip = v; return; } if (k === gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL) { pre = v; return; } if (k === gl.UNPACK_COLORSPACE_CONVERSION_WEBGL) return; ps(k, v); };
  const conv = (s) => { const d = px(s); const o = new Uint8Array(d.data.length), W = d.width * 4; for (let y = 0; y < d.height; y++) o.set(d.data.subarray(y * W, y * W + W), (flip ? d.height - 1 - y : y) * W); if (pre || s._pre) for (let i = 0; i < o.length; i += 4) { const a = o[i + 3] / 255; o[i] *= a; o[i + 1] *= a; o[i + 2] *= a; } return [d.width, d.height, o]; };
  const isImg = (s) => s && !ArrayBuffer.isView(s) && typeof s === 'object' && (s._i || s.width);
  const ti = gl.texImage2D.bind(gl), ts = gl.texSubImage2D.bind(gl);
  gl.texImage2D = (...a) => { const s = a[a.length - 1]; if (a.length === 6 && isImg(s)) { const [W, H, d] = conv(s); return ti(a[0], a[1], a[2], W, H, 0, a[3], a[4], d); } return ti(...a); };
  gl.texSubImage2D = (...a) => { const s = a[a.length - 1]; if (a.length === 7 && isImg(s)) { const [W, H, d] = conv(s); return ts(a[0], a[1], a[2], a[3], W, H, a[4], a[5], d); } if (a.length === 9 && isImg(s)) { const [W, H, d] = conv(s); return ts(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], d); } return ts(...a); };
  const cv = { width: w, height: h, style: {}, clientWidth: w, clientHeight: h, addEventListener() {}, removeEventListener() {}, getContext: () => gl, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) };
  const r = new THREE.WebGLRenderer({ canvas: cv, context: gl, antialias: true, alpha: true }); r.setPixelRatio(1); r.setSize(w, h, false); r.outputColorSpace = THREE.SRGBColorSpace;
  r.debug.onShaderError = (g, p, vs, fs2) => { console.error('SHADER', gl.getProgramInfoLog(p), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs2)); };
  return { r, gl, THREE, grab() { const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); const c = createCanvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const s = ((h - 1 - y) * w + i) * 4, d = (y * w + i) * 4, a = b[s + 3] / 255 || 1; im.data[d] = b[s] / a; im.data[d + 1] = b[s + 1] / a; im.data[d + 2] = b[s + 2] / a; im.data[d + 3] = b[s + 3]; } x.putImageData(im, 0, 0); return c; } };
}
vm.runInThisContext("var SPECIES = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u]));");
