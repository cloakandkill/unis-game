// Measures each classic form next to its base Uni and writes `fit` (base height
// divided by classic height) in js/model-manifest.js, so EVOLUTIONS.classic.size
// in js/data.js means "how tall, compared with the base Uni".
// Run it after make_models.py or make_unis.py:   node tools/blender/fit_classics.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), MF = path.join(root, 'js/model-manifest.js');
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } }; globalThis.requestAnimationFrame = () => 0;
const srv = http.createServer((q, r) => fs.createReadStream(path.join(root, q.url.split('?')[0])).on('error', () => r.end()).pipe(r)); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const THREE = await import('three'), M = await import(path.join(root, 'js/models.js')), { MODEL_MANIFEST } = await import(MF);
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/holidays-data.js'), 'utf8') + ';globalThis.A=ALL_UNIS', ctx); const by = Object.fromEntries(ctx.A.map((u) => [u.id, u]));
const ids = Object.keys(MODEL_MANIFEST).filter((k) => by[k]?.evo?.classic), all = ids.flatMap((k) => [k, by[k].evo.next]);
for (const k of all) M.MODEL_FILES[k] = `http://127.0.0.1:${srv.address().port}/` + MODEL_MANIFEST[k].file; await M.preloadModels(all);
const v = new THREE.Vector3(), tall = (id) => { const m = M.uniModel(by[id], {}); m.updateMatrixWorld(true); const ys = []; m.traverse((o) => { if (!o.isSkinnedMesh || o.material.side === THREE.BackSide) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); ys.push(v.y); } }); ys.sort((a, b) => a - b); return ys[Math.floor(ys.length * .985)]; };
let s = fs.readFileSync(MF, 'utf8'); const seen = [];
for (const k of ids) { const f = Math.round(tall(by[k].evo.next) / tall(k) * 100) / 100; seen.push([f, k]); s = s.replace(new RegExp(`^(  "${k}": \\{.*?)(, fit: [\\d.]+)? \\},$`, 'm'), `$1, fit: ${f} },`); }
fs.writeFileSync(MF, s); seen.sort((a, b) => a[0] - b[0]); console.log(ids.length + ' classics measured. smallest fit', seen.slice(0, 6).join(' '), '· middle', seen[seen.length >> 1].join(' '), '· biggest', seen.slice(-6).join(' ')); process.exit(0);
