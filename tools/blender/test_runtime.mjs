// Node smoke test for the glTF path in js/models.js: serves models/ over a
// local http server, loads every model through uniModel / playerModel /
// chestModel, checks recolouring, outlines, clips and a few mixer updates.
// Usage: node tools/blender/test_runtime.mjs [id ...]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'model/gltf-binary' }); fs.createReadStream(f).pipe(r); });
await new Promise((res) => srv.listen(0, '127.0.0.1', res));
const base = `http://127.0.0.1:${srv.address().port}/`;
globalThis.ProgressEvent ??= class ProgressEvent extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.requestAnimationFrame = () => 0; globalThis.performance ??= { now: () => Date.now() };
const THREE = await import('three');
const M = await import(path.join(root, 'js', 'models.js'));
const { MODEL_MANIFEST } = await import(path.join(root, 'js', 'model-manifest.js'));
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/holidays-data.js'), 'utf8') + ";globalThis.__o={UNIS:typeof ALL_UNIS!=='undefined'?ALL_UNIS:UNIS,LANDS}", ctx);   // base Unis + evolved forms
const { UNIS, LANDS } = ctx.__o;
const want = process.argv.slice(2);
const keys = Object.keys(MODEL_MANIFEST).filter((k) => !want.length || want.includes(k));
for (const k of keys) M.MODEL_FILES[k] = base + MODEL_MANIFEST[k].file;
await M.preloadModels(keys);
let fails = 0;
const scene = new THREE.Scene();
for (const k of keys) {
  try {
    let model, need;
    if (k === 'player') { model = M.playerModel('#e8402a'); need = ['Idle', 'Walk']; }
    else if (k.startsWith('chest_')) { const land = k.slice(6); model = M.chestModel(land, LANDS[land]); need = ['Idle', 'Open']; }
    else { const sp = UNIS.find((u) => u.id === k); model = M.uniModel(sp, { shiny: false }); const sh = M.uniModel(sp, { shiny: true }); need = ['Idle', 'Walk', 'Attack', 'Hit', 'Happy'];
      // shiny must change the colours
      const c1 = [], c2 = []; model.traverse((o) => { if (o.isMesh && o.geometry.attributes.color && !o.material.isMeshBasicMaterial) c1.push(o.geometry.attributes.color.array); }); sh.traverse((o) => { if (o.isMesh && o.geometry.attributes.color && !o.material.isMeshBasicMaterial) c2.push(o.geometry.attributes.color.array); });
      if (!c1.length || c1[0] === c2[0] || c1[0].every((v, i) => v === c2[0][i])) throw new Error('shiny recolour missing');
    }
    if (!M.hasAnims(model)) throw new Error('not loaded from file');
    const gl = model.userData.gl;
    for (const n of need) if (!gl.actions[n]) throw new Error('missing clip ' + n);
    let skinned = 0, outlines = 0; model.traverse((o) => { if (o.isSkinnedMesh && o.material.isMeshToonMaterial) skinned++; if (o.isMesh && o.material.side === THREE.BackSide) outlines++; });
    if (!skinned || !outlines) throw new Error(`skinned=${skinned} outlines=${outlines}`);
    scene.add(model);
    M.playAnim(model, need[1]); for (let i = 0; i < 10; i++) gl.mixer.update(.05);
    M.playAnim(model, need[need.length - 1], { once: true }); for (let i = 0; i < 40; i++) gl.mixer.update(.05);
    if (gl.current !== 'Idle' && k !== 'player' && !k.startsWith('chest_')) throw new Error('once clip did not return to Idle: ' + gl.current);
    const box = new THREE.Box3().setFromObject(model); const h = box.max.y - box.min.y;
    console.log(`ok  ${k.padEnd(14)} clips=${Object.keys(gl.actions).join(',')} height=${h.toFixed(2)}`);
  } catch (e) { fails++; console.log(`ERR ${k}: ${e.message}`); }
}
srv.close();
console.log(fails ? `${fails} failed` : `all ${keys.length} ok`);
process.exit(fails ? 1 : 0);
