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
vm.runInContext(src + '\n;globalThis.__out = { UNIS, LANDS };', ctx);
const { UNIS, LANDS } = ctx.__out;
const unis = UNIS.map((u) => ({ id: u.id, name: u.name, land: u.land, rarity: u.rarity, starter: !!u.starter, types: u.types, look: u.look, shiny: u.shiny }));
const lands = Object.fromEntries(Object.entries(LANDS).map(([id, L]) => [id, { name: L.name, colour: L.colour, chest: L.chest && { body: L.chest.body, trim: L.chest.trim, glow: L.chest.glow } }]));
process.stdout.write(JSON.stringify({ unis, lands }, null, 1));
