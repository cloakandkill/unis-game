// Stamps a new build number into the website before each push, so phones load one consistent new
// version on a normal reload (browsers and GitHub Pages keep old files for about 10 minutes).
//
//   node tools/stamp_build.mjs            (run from the repo root, then commit and push)
//
// What it does:
//   · index.html: every local js/ file gets ?v=<build>, and window.EPIC_BUILD = '<build>'
//   · js/*.js: every import of another local module gets ?v=<build> (so old and new files never mix)
//   · version.json: { "build": "<build>" } — the game checks it now and then and offers a reload
// js/config.js is never edited (its imports, if any, are left as they are).
//
// Before you run it: did players get something new, better or fixed? Add one line about it at the top of the notes
// in js/patch-notes.js (docs/NEWS.md). It shows in Menu > News and in the pop-up players get after they update.
// This script checks that file first and stops, without stamping, if a note is broken.
import fs from 'fs';
import path from 'path';
import { report } from './check_news.mjs';

if (!report()) { console.error('Nothing was stamped. Fix the notes, then run this again.'); process.exit(1); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
const build = process.argv[2] || `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}.${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}`;
const tag = (spec) => spec.replace(/\?v=[\w.\-]+$/, '') + '?v=' + build;

// index.html
const ip = path.join(root, 'index.html');
let html = fs.readFileSync(ip, 'utf8');
html = html.replace(/(<script[^>]*\ssrc=")(js\/[\w\-\/]+\.js)(\?v=[\w.\-]+)?(")/g, (m, a, f, v, b) => a + tag(f) + b);
if (/window\.EPIC_BUILD = '[^']*';/.test(html)) html = html.replace(/window\.EPIC_BUILD = '[^']*';/, `window.EPIC_BUILD = '${build}';`);
else html = html.replace('<script src="js/data.js', `<script>window.EPIC_BUILD = '${build}';</script>\n<script src="js/data.js`);
fs.writeFileSync(ip, html);

// js modules
const re = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[\w\-\/.]+?\.js)(\?v=[\w.\-]+)?\2/g;
let n = 0;
for (const f of fs.readdirSync(path.join(root, 'js'))) {
  if (!f.endsWith('.js') || f === 'config.js') continue;
  const fp = path.join(root, 'js', f), src = fs.readFileSync(fp, 'utf8');
  const out = src.replace(re, (m, a, q, spec) => { n++; return a + q + tag(spec) + q; });
  if (out !== src) fs.writeFileSync(fp, out);
}
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ build }) + '\n');
console.log(`build ${build}: ${n} module imports stamped`);
