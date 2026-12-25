// Checks every Uni's name and the Unidex sets, and writes the full list, docs/UNI-NAMES.md.
//   node tools/check_names.mjs
// Rules: names are unique, at most 16 letters, and every form of a line shares the start of the base
// Uni's name (Vampip, Vamplet, Vampdusk ...) or, for titles, its last word (Count Grimdusk, Duke Grimdusk).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/holidays-data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'js/line-data.js'), 'utf8') + ';globalThis.D={ALL_UNIS,UNIS,LANDS,LAND_ORDER,UNIDEX}', ctx);
const { ALL_UNIS, UNIS, LANDS, LAND_ORDER, UNIDEX } = ctx.D, by = Object.fromEntries(ALL_UNIS.map((u) => [u.id, u])), bad = [], used = new Map();
const shared = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
for (const u of ALL_UNIS) {
  const k = u.name.toLowerCase().replace(/[^a-z]/g, ''); if (used.has(k)) bad.push(`${u.name}: used by ${used.get(k)} and ${u.id}`); used.set(k, u.id);
  if (u.name.length > 16 && !u.name.startsWith("Classic ")) bad.push(`${u.name}: longer than 16 letters`);
  const base = by[u.evo?.line]; if (!base || base === u) continue;
  const title = base.name.includes(' ') && base.name.split(' ').pop() === u.name.split(' ').pop();
  if (!title && shared(base.name.toLowerCase(), u.name.toLowerCase()) < Math.min(3, base.name.length)) bad.push(`${u.name}: doesn't start like ${base.name}`);
}
// the Unidex sets (UNIDEX.sets): real base ids, each Uni in one set, one set without a list
const sets = UNIDEX.sets || [], inSet = new Map();
if (sets.filter((d) => !d.unis).length !== 1) bad.push('UNIDEX.sets: exactly one set must have no unis list (it holds all the others)');
if (new Set(sets.map((d) => d.id)).size !== sets.length) bad.push('UNIDEX.sets: two sets have the same id');
for (const d of sets) {
  if (!d.id || !d.title) bad.push(`UNIDEX.sets: ${d.id || d.title || 'a set'} needs an id and a title`);
  for (const id of d.unis || []) {
    if (!by[id]) bad.push(`UNIDEX.sets ${d.id}: there is no Uni with the id "${id}"`); else if (by[id].evo && by[id].evo.line !== id) bad.push(`UNIDEX.sets ${d.id}: "${id}" is an evolution, list "${by[id].evo.line}" instead`);
    if (inSet.has(id)) bad.push(`UNIDEX.sets: "${id}" is in ${inSet.get(id)} and ${d.id}`); inSet.set(id, d.id);
  }
}
let md = '# Every Uni\'s names\n\nWritten by `node tools/check_names.mjs`; don\'t edit it by hand. To change a name, edit `js/data.js`: classic forms in `EVOLUTIONS.classic.names`,\nbase Unis in `UNIS` / `MORE_UNIS`, evolutions in `EVOLUTIONS.lines`. Only the name shows to players; ids stay the same, so nobody loses a Uni.\n';
for (const l of LAND_ORDER) {
  md += `\n## ${LANDS[l].name}\n\n| 1. Classic | 2. Base | 3 | 4 | 5. Final |\n| --- | --- | --- | --- | --- |\n`;
  for (const u of UNIS.filter((x) => x.land === l && x.evo?.next)) md += '| ' + ['_0', '', '_1', '_2', '_3'].map((s) => by[u.id + s]?.name || '').join(' | ') + ' |\n';
  md += '\nNo evolutions: ' + ALL_UNIS.filter((x) => x.land === l && !x.evo).map((x) => `${x.name} (${x.rarity === 'mythical' ? 'Mythical' : 'leader or group boss'})`).join(', ') + '\n';
}
fs.writeFileSync(path.join(root, 'docs/UNI-NAMES.md'), md);
console.log(`${ALL_UNIS.length} names, longest: ${ALL_UNIS.map((u) => u.name).sort((a, b) => b.length - a.length).slice(0, 4).join(', ')}`);
console.log(bad.length ? 'FIX THESE:\n' + bad.join('\n') : 'all unique, and every form builds off its base name'); process.exit(bad.length ? 1 : 0);
