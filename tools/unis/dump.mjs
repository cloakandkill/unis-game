// Prints what make_unis.py needs: every form from js/data.js and the shapes from js/uni-shapes.js.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ctx = {}; vm.createContext(ctx);
const read = (f) => fs.readFileSync(path.join(root, 'js', f), 'utf8');
vm.runInContext(read('data.js') + '\n' + read('holidays-data.js') + '\n' + read('line-data.js') + '\n' + read('uni-shapes.js') + "\n;const g_ = (f) => { try { return f(); } catch (e) { return []; } }; globalThis.__o = { all: [...g_(() => UNIS), ...g_(() => HOLIDAY_UNIS), ...g_(() => LINE_UNIS), ...g_(() => EVO_FORMS), ...g_(() => MYTHICALS), ...g_(() => LEADER_UNIS), ...g_(() => RAID_UNIS)], shapes: UNI_SHAPES };", ctx);
const seen = new Set(), unis = ctx.__o.all.filter((u) => !seen.has(u.id) && seen.add(u.id)).map((u) => ({ id: u.id, name: u.name, land: u.land, rarity: u.rarity, types: u.types, look: u.look, line: u.evo?.line || u.id, stage: u.evo?.stage || 0 }));
process.stdout.write(JSON.stringify({ unis, shapes: ctx.__o.shapes }));
