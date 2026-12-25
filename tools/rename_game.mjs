// Copies the game's name (GAME.name in js/data.js) into the files that can't read that setting,
// then lists any place where players could still see an old name.
//
//   node tools/rename_game.mjs                 copy the current GAME.name everywhere it's needed
//   node tools/rename_game.mjs --from "EPIC"   also replace this old name (whole word, exact capitals)
//   node tools/rename_game.mjs --check         change nothing, only list what's out of date
//
// It touches: the home screen file (manifest.webmanifest: name and short_name), the page titles of
// index.html and the preview pages, the notification words (js/notify-data.js) and the phone's
// notification worker fallback (push-worker.js), the guides (docs/, README.md, SETUP.md) and the
// header comments in js/ and tools/.
// It never touches: storage keys, database paths, firestore rules, the notification sender (sender/,
// wrangler.jsonc), code names like EPIC_BUILD, or the web address. Changing those would lose saves.
// Guide: docs/GAME-NAME.md
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const args = process.argv.slice(2), check = args.includes('--check');
const fromAt = args.indexOf('--from'), olds = fromAt >= 0 ? [args[fromAt + 1]] : [];

const m = rd('js/data.js').match(/const GAME = \{\s*name:\s*"([^"]+)"/);
if (!m) { console.log('js/data.js has no  const GAME = { name: "..." }  line. Put it back first (see docs/GAME-NAME.md).'); process.exit(1); }
const NAME = m[1];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// a whole-word old name, but not inside code names (EPIC_BUILD, x.EPIC, epic.something)
const wordRe = (w) => new RegExp(`(?<![A-Za-z0-9_.$-])${esc(w)}(?![A-Za-z0-9_])`, 'g');

const list = (dir, ext) => fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => ext.some((e) => f.endsWith(e))).map((f) => path.posix.join(dir, f)) : [];
const files = [
  ...list('.', ['.html', '.md']), 'push-worker.js',
  ...list('js', ['.js']), ...list('docs', ['.md']), ...list('tools', ['.mjs']),
].filter((f) => !/^tools\/rename_game\.mjs$/.test(f) && fs.existsSync(path.join(ROOT, f)));

let changed = 0; const left = [];
const write = (f, t) => { if (rd(f) === t) return; changed++; if (!check) fs.writeFileSync(path.join(ROOT, f), t); else left.push(`${f}: out of date`); };

// 1. the home screen file
const man = JSON.parse(rd('manifest.webmanifest'));
if (man.name !== NAME || man.short_name !== NAME) {
  write('manifest.webmanifest', rd('manifest.webmanifest').replace(/("name":\s*")[^"]*(")/, `$1${NAME}$2`).replace(/("short_name":\s*")[^"]*(")/, `$1${NAME}$2`));
}
// 2. everything else: swap the old names for the new one
for (const f of files) {
  let t = rd(f);
  // past News notes say what happened then, so they keep the old name
  for (const o of olds) if (o && o !== NAME) t = t.split('\n').map((l) => l.trim().startsWith('patchNote(') ? l : l.replace(wordRe(o), NAME)).join('\n');
  write(f, t);
}
// 3. what players might still see with an old name
for (const o of olds) for (const f of [...files, 'manifest.webmanifest']) {
  const t = rd(f).split('\n').filter((l) => !l.trim().startsWith('patchNote(')).join('\n'); if (o && wordRe(o).test(t)) left.push(`${f} still says "${o}"`);
}
console.log(`The game is called "${NAME}". ${check ? (changed ? `${changed} file(s) need updating.` : 'Everything is up to date.') : `${changed} file(s) updated.`}`);
for (const l of left) console.log('  - ' + l);
console.log('The home screen icon is separate: see docs/GAME-NAME.md, "The icon".');
