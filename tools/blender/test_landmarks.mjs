// Node check for js/landmarks.js: resolves LANDMARK_MODELS, loads every .glb through
// buildLandmarks (fetch is pointed at the repo), and checks meshes, outlines and fading.
// Usage: node tools/blender/test_landmarks.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const BASE = 'http://repo.test/';   // GLTFLoader needs an absolute URL in Node; fetch reads it from the repo
globalThis.fetch = async (req) => { const u = typeof req === 'string' ? req : req.url; const b = fs.readFileSync(path.join(root, u.replace(BASE, ''))); return new Response(b, { status: 200 }); };
const { resolveLandmarks, buildLandmarks } = await import('../../js/landmarks.js');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8') + '\n;globalThis.__o = { LANDS, GEO, PORTALS, LANDMARK_MODELS };', ctx);
const { LANDS, GEO, PORTALS, LANDMARK_MODELS } = ctx.__o;
const toMap = (lat, lon) => { const E = (lon - GEO.anchorLon) * Math.cos(GEO.anchorLat * Math.PI / 180) * 111320, N = (lat - GEO.anchorLat) * 110850, a = GEO.rotation * Math.PI / 180, s = GEO.unitsPerMetre; return { x: GEO.anchorMap[0] + s * (E * Math.cos(a) + N * Math.sin(a)), y: GEO.anchorMap[1] + s * (E * Math.sin(a) - N * Math.cos(a)) }; };
const spots = resolveLandmarks(LANDMARK_MODELS, { toMap, portals: PORTALS, hub: [LANDS.hub.x, LANDS.hub.y] });
let bad = 0;
if (spots.length !== LANDMARK_MODELS.length) { console.log('resolved', spots.length, 'of', LANDMARK_MODELS.length); bad++; }
for (const s of spots) if (!fs.existsSync(path.join(root, s.file))) { console.log('missing file', s.file); bad++; }
const K = 0.1;
const grp = buildLandmarks(spots.map((m) => ({ ...m, file: BASE + m.file, x: m.x * K, z: m.y * K, clear: m.clear * K * m.s, fallbackProps: [] })), {});
await new Promise((r) => setTimeout(r, 1500));
let tris = 0, meshes = 0;
grp.traverse((o) => { if (o.isMesh && o.material.side !== THREE.BackSide) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
const loaded = grp.children.filter((c) => c.children.length).length;
console.log(`landmarks ${grp.children.length}, with a model ${loaded}, meshes ${meshes}, triangles ${tris}`);
if (loaded !== spots.length) bad++;
// fading: put the camera's target inside the manor and fire its onBeforeRender
const man = grp.children.find((c) => c.name === 'landmark:gloom_manor'), body = man.children[0], solid = body.children[0];
const cam = new THREE.PerspectiveCamera(50, 1, .5, 900); cam.position.set(man.position.x, 25, man.position.z + 20); cam.lookAt(man.position.x, 1.5, man.position.z); cam.updateMatrixWorld();
solid.onBeforeRender(null, null, cam);
const faded = solid.material.transparent && solid.material.opacity < 1;
cam.position.set(man.position.x + 60, 25, man.position.z + 20); cam.lookAt(man.position.x + 60, 1.5, man.position.z); cam.updateMatrixWorld();
solid.onBeforeRender(null, null, cam);
console.log('fade inside', faded, 'unfaded outside', !solid.material.transparent);
if (!faded || solid.material.transparent) bad++;
console.log(bad ? 'FAILED' : 'OK'); process.exit(bad ? 1 : 0);
