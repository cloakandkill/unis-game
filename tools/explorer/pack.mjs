// Packs an explorer .glb in place with meshopt compression (EXT_meshopt_compression). Positions stay whole numbers
// (kit.py, Q), so js/models.js can turn them back into real sizes.   node tools/explorer/pack.mjs file.glb ...
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const req = createRequire(path.join(path.dirname(new URL(import.meta.url).pathname), '../blender/')), load = (m) => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO } = await load('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions'), { reorder } = await load('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); console.info = console.warn = console.debug = () => {};
for (const f of process.argv.slice(2)) { const doc = await io.read(f); await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(f, doc); }
