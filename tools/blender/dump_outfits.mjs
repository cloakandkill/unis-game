// Prints the trainer outfit data (OUTFITS + CHALLENGES + land colours from js/data.js)
// as JSON for make_outfits.py.   Usage: node tools/blender/dump_outfits.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/holidays-data.js'), 'utf8') + '\n;globalThis.__out = { OUTFITS, CHALLENGES, LANDS };', ctx);
const { OUTFITS, CHALLENGES, LANDS } = ctx.__out;
const lands = Object.fromEntries(Object.entries(LANDS).map(([id, L]) => [id, { name: L.name, colour: L.colour }]));
process.stdout.write(JSON.stringify({ outfits: OUTFITS, challenges: CHALLENGES, lands }, null, 1));
