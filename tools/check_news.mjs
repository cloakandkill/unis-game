// Checks js/patch-notes.js (the News section and the "What's new" pop-up) and says what to fix, in plain words.
//
//   node tools/check_news.mjs             (run from the repo root; tools/stamp_build.mjs runs it too)
//
// Looks for: a note split over several lines or with a typo, a missing or reused id, a wrong day or kind,
// words that are too long, leftovers of a merge, and things players shouldn't see (links, friend codes, developer words).
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'js/patch-notes.js', MAX_TITLE = 60, MAX_TEXT = 260;
const SECRET = /https?:|www\.|\bfirebase\b|\bfirestore\b|\bpassword\b|\bdev(eloper)?[ -]?(tools?|mode|panel)\b|\bfriend code [A-Z0-9]{6}\b/i;

export function readNotes(src) {
  const c = vm.createContext({}); vm.runInContext(src + '\n;globalThis.out = { notes: PATCH_NOTES, kinds: Object.keys(NEWS_SETTINGS.kinds) };', c, { filename: FILE }); return c.out;
}
export function checkNews(root = ROOT) {
  const src = fs.readFileSync(path.join(root, FILE), 'utf8'), bad = [];
  const start = src.indexOf('NEWEST NOTES GO HERE (');
  if (start < 0) return { bad: [`the "NEWEST NOTES GO HERE" line is missing from ${FILE}`], notes: [] };
  const from = src.slice(0, start).split('\n').length;
  src.split('\n').forEach((l, i) => {
    if (/^(<{7}|={7}|>{7})/.test(l)) return bad.push(`line ${i + 1}: a merge leftover (${l.slice(0, 12)}...). Delete that line and keep the notes.`);
    if (i < from || !l.trim() || l.trim().startsWith('//')) return;
    if (!/^patchNote\(\{.*\}\);$/.test(l.trim())) return bad.push(`line ${i + 1}: every note must be one whole line, patchNote({ ... });`);
    try { new vm.Script(l); } catch (e) { bad.push(`line ${i + 1}: a typo in this note (${e.message}). Check the quotes and commas; inside the words use ' instead of "`); }
  });
  if (bad.length) return { bad, notes: [] };
  let out; try { out = readNotes(src); } catch (e) { return { bad: [`${FILE} doesn't load: ${e.message}`], notes: [] }; }
  let codes = []; try { const c = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + ';globalThis.p = PLAYER_PERKS;', c); codes = Object.values(c.p).flat().filter((x) => typeof x === 'string'); } catch (e) { }
  const seen = new Set(), soon = new Date(Date.now() + 36 * 3600e3).toISOString().slice(0, 10);
  for (const n of out.notes) {
    const who = `note "${n.id || n.title || '?'}"`, words = `${n.title || ''} ${n.text || ''}`;
    if (!n.id || !/^[\w-]+$/.test(n.id)) bad.push(`${who}: needs an id made of letters, numbers, - or _`);
    if (seen.has(n.id)) bad.push(`${who}: this id is used twice. Give the newer note another id, or delete the copy.`); seen.add(n.id);
    if (!/^\d{4}-\d\d-\d\d$/.test(n.day || '') || Number.isNaN(Date.parse(n.day)) || new Date(n.day).toISOString().slice(0, 10) !== n.day) bad.push(`${who}: day must be a real date like 2026-12-26`);
    else if (n.day > soon) bad.push(`${who}: the day (${n.day}) is in the future. Notes show as soon as they're pushed.`);
    if (!out.kinds.includes(n.kind)) bad.push(`${who}: kind must be one of ${out.kinds.join(', ')}`);
    if (!n.title || n.title.length > MAX_TITLE) bad.push(`${who}: needs a title of up to ${MAX_TITLE} letters`);
    if (!n.text || n.text.length > MAX_TEXT) bad.push(`${who}: needs a text of up to ${MAX_TEXT} letters (it has ${(n.text || '').length})`);
    if (SECRET.test(words) || codes.some((c) => words.includes(c))) bad.push(`${who}: has something players shouldn't see (a link, a friend code or developer words)`);
  }
  return { bad, notes: out.notes };
}
/* the notes that aren't in the live game (origin/main) yet; null when git can't tell */
export function newNotes(notes, root = ROOT) {
  try {
    const live = new Set(readNotes(execFileSync('git', ['show', `origin/main:${FILE}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).notes.map((n) => n.id));
    return notes.filter((n) => !live.has(n.id));
  } catch (e) { return null; }
}
/* prints the result; true when all is well */
export function report(root = ROOT) {
  const { bad, notes } = checkNews(root);
  if (bad.length) { console.error(`Patch notes need fixing (${FILE}):\n` + bad.map((b) => '  - ' + b).join('\n')); return false; }
  const add = newNotes(notes, root);
  console.log(`patch notes: ${notes.length} fine${add ? `, ${add.length} new since the live game${add.length ? ': ' + add.map((n) => n.title).join(' · ') : ''}` : ''}`);
  if (add && !add.length) console.log(`  No new patch note. If players will notice this change, add one line at the top of the notes in ${FILE} (docs/NEWS.md).`);
  return true;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(report() ? 0 : 1);
