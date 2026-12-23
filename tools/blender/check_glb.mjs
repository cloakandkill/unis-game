// Parses .glb files with three's GLTFLoader in Node and prints a summary.
// Usage: node tools/blender/check_glb.mjs models/*.glb
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // compressed files (tools/blender/squash_glb.mjs)
let bad = 0;
for (const f of process.argv.slice(2)) {
  const buf = fs.readFileSync(f);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  try {
    const gltf = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(ab, '', res, rej));
    let tris = 0, skinned = 0; const attrs = new Set(); const meshes = [];
    gltf.scene.traverse((o) => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; if (o.isSkinnedMesh) skinned++; Object.keys(g.attributes).forEach((a) => attrs.add(a)); meshes.push(o.name); } });
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const anims = gltf.animations.map((a) => `${a.name}(${a.duration.toFixed(2)}s)`).join(' ');
    console.log(`${f}  ${(buf.length / 1024).toFixed(0)}KB  tris=${tris}  skinned=${skinned}  meshes=${meshes.join(',')}  attrs=${[...attrs].join(',')}  size=${box.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join('x')}  minY=${box.min.y.toFixed(2)}  anims=${anims}  extras=${JSON.stringify(gltf.scene.userData).slice(0, 80)}`);
  } catch (e) { bad++; console.log(`${f}  FAILED: ${e.message || e}`); }
}
process.exit(bad ? 1 : 0);
