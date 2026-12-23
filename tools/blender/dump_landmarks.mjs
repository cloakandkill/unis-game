// Prints the resolved landmark positions (map units) + land ovals as JSON, for
// make_landmarks.py --overview (a layout check render of the whole park).
// Usage: node tools/blender/dump_landmarks.mjs > /tmp/spots.json
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveLandmarks } from '../../js/landmarks.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8') + '\n;globalThis.__out = { LANDS, GEO, PORTALS, PARK, LANDMARK_MODELS };', ctx);
const { LANDS, GEO, PORTALS, PARK, LANDMARK_MODELS } = ctx.__out;
// same maths as geoToMap in js/game.js
function geoToMap(lat, lon) {
  const E = (lon - GEO.anchorLon) * Math.cos(GEO.anchorLat * Math.PI / 180) * 111320, N = (lat - GEO.anchorLat) * 110850, a = GEO.rotation * Math.PI / 180, s = GEO.unitsPerMetre;
  return { x: GEO.anchorMap[0] + s * (E * Math.cos(a) + N * Math.sin(a)), y: GEO.anchorMap[1] + s * (E * Math.sin(a) - N * Math.cos(a)) };
}
const spots = resolveLandmarks(LANDMARK_MODELS, { toMap: geoToMap, portals: PORTALS, hub: [LANDS.hub.x, LANDS.hub.y] })
  .map((m) => ({ id: m.id, land: m.land, x: Math.round(m.x), y: Math.round(m.y), rot: +m.rot.toFixed(3), scale: m.s, clear: m.clear }));
const lands = Object.fromEntries(Object.entries(LANDS).map(([id, L]) => [id, { name: L.name, area: L.area, ground: L.ground }]));
process.stdout.write(JSON.stringify({ spots, lands, plaza: PARK.plaza, portals: PORTALS }, null, 1));
