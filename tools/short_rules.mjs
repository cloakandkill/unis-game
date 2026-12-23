// Makes firestore.short.rules: the same rules as firestore.rules without comments or blank
// lines, so it fits when pasted into the Firebase console on a phone. Run after every change
// to firestore.rules:   node tools/short_rules.mjs
import fs from 'fs';
const src = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
let out = '', i = 0, inStr = null;
while (i < src.length) {   // strip // and /* */ comments, but not inside strings
  const c = src[i], n = src[i + 1];
  if (inStr) { out += c; if (c === '\\') { out += n; i += 2; continue; } if (c === inStr) inStr = null; i++; continue; }
  if (c === "'" || c === '"') { inStr = c; out += c; i++; continue; }
  if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
  if (c === '/' && n === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
  out += c; i++;
}
const lines = out.split('\n').map((l) => l.replace(/\s+$/, '').replace(/^(\s*)/, (m) => ' '.repeat(Math.floor(m.length / 2)))).filter((l) => l.trim());
fs.writeFileSync(new URL('../firestore.short.rules', import.meta.url), lines.join('\n') + '\n');
console.log(`firestore.short.rules: ${lines.length} lines (firestore.rules: ${src.split('\n').length})`);
