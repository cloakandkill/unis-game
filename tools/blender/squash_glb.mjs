// Shrinks .glb files in place: meshopt compression (EXT_meshopt_compression) +
// quantized positions/normals (KHR_mesh_quantization). A typical Uni goes from
// ~200 KB to ~55 KB and looks the same. three.js reads these files once
// GLTFLoader has a MeshoptDecoder (js/models.js sets it up).
// The _slot attribute (palette slots) and the extras the game reads are kept.
//
//   npm install --prefix tools/blender          (once)
//   node tools/blender/squash_glb.mjs models/vamplet_1.glb ...
//
// Prints one JSON line per file: {"file": ..., "before": bytes, "after": bytes}
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const log = console.log; console.log = console.info = console.warn = console.debug = () => {};   // gltf-transform is chatty
let bad = 0;
for (const f of process.argv.slice(2)) {
  try {
    const before = fs.statSync(f).size;
    const doc = await io.read(f);
    if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) { log(JSON.stringify({ file: f, before, after: before, skipped: true })); continue; }
    await doc.transform(dedup(), prune({ keepAttributes: true, keepExtras: true }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
    await io.write(f, doc);
    log(JSON.stringify({ file: f, before, after: fs.statSync(f).size }));
  } catch (e) { bad++; log(JSON.stringify({ file: f, error: String(e?.message || e) })); }
}
process.exit(bad ? 1 : 0);
