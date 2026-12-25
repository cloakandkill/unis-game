// Prints what every move says on the new move screen and checks the words (MOVE_INFO in js/data.js, docs/MOVES.md).
//   node tools/check_moves.mjs            every move
//   node tools/check_moves.mjs ember      only the moves whose id or name has "ember" in it
// Ends with an error when a word, a status or a {part} is missing, so a typo never reaches players.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
vm.runInThisContext(['data', 'holidays-data', 'line-data'].map((f) => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8')).join('\n') + '\n;Object.assign(globalThis, { MOVES, TYPES, STATUS, STATUS_MOVES, MOVE_INFO });');
const MI = await import(pathToFileURL(path.join(root, 'js/move-info.js')).href), LONG = 90;
let bad = 0; const no = (w, m) => { bad++; console.log(`  ✗ ${w}: ${m}`); }, find = (process.argv[2] || '').toLowerCase();
for (const id of Object.keys(MOVE_INFO.custom)) if (!MOVES[id]) no('MOVE_INFO.custom', `no move "${id}"`);
for (const [id, s] of Object.entries(STATUS_MOVES)) { if (!MOVES[id]) no('STATUS_MOVES', `no move "${id}"`); if (!STATUS.list[s.status]) no('STATUS_MOVES.' + id, `no status "${s.status}"`); }
for (const k of Object.keys(STATUS.list)) for (const w of ['sure', 'maybe', 'means']) if (!MOVE_INFO.status[k]?.[w]) no('MOVE_INFO.status.' + k, `"${w}" is missing`);
for (const [id, m] of Object.entries(MOVES)) {
  const fx = MI.effects(id), t = fx.join('. ') || MOVE_INFO.effects.none;
  if (/[{}]|undefined|NaN|Infinity/.test(t + MI.learnedText('X', id))) no(id, `a part wasn't filled in: ${t}`); if (t.length > LONG) no(id, `${t.length} letters, too long for a small phone (at most ${LONG}): ${t}`);
  if (!m.power && !fx.length) no(id, 'does no damage and says nothing: give it an effect, or a line in MOVE_INFO.custom');
  if (!find || (id + ' ' + m.name).toLowerCase().includes(find)) console.log(`${m.name.padEnd(18)} ${TYPES[m.type].label.padEnd(7)} ${String(m.power || '–').padStart(3)} ${String(m.acc).padStart(4)}%  ${t}`);
}
console.log(bad ? `\n${bad} to fix` : '\nAll good'); process.exit(bad ? 1 : 0);
