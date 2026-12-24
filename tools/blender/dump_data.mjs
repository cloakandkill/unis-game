// Prints the game's species + land data (from js/data.js) as JSON for make_models.py.
// Usage: node tools/blender/dump_data.mjs > /tmp/unis-data.json
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + "\n;globalThis.__out = { CLASSIC_FORMS, UNIS, LANDS, EVO_FORMS: typeof EVO_FORMS !== 'undefined' ? EVO_FORMS : [], MYTHICALS: typeof MYTHICALS !== 'undefined' ? MYTHICALS : [], LEADER_UNIS: typeof LEADER_UNIS !== 'undefined' ? LEADER_UNIS : [], RAID_UNIS: typeof RAID_UNIS !== 'undefined' ? RAID_UNIS : [] };", ctx);
const { LANDS, CLASSIC_FORMS } = ctx.__out;
// only the classic first forms (EVOLUTIONS.classic in data.js); every other form is made by tools/unis
const unis = [...CLASSIC_FORMS].map((u) => ({ id: u.id, name: u.name, land: u.land, rarity: u.rarity, starter: !!u.starter, types: u.types, look: u.look, shiny: u.shiny, line: u.evo?.line || u.id, stage: u.evo?.stage || 0 }));
const lands = Object.fromEntries(Object.entries(LANDS).map(([id, L]) => [id, { name: L.name, colour: L.colour, chest: L.chest && { body: L.chest.body, trim: L.chest.trim, glow: L.chest.glow } }]));
process.stdout.write(JSON.stringify({ unis, lands }, null, 1));
