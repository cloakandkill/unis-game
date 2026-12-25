// Checks js/profile-data.js (parts, stat tiles, 3D settings, words): a typo there shows here instead of on a friend's page.
//   node tools/check_profile.mjs
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), { PROFILE: D } = await import('../js/profile-data.js'), code = fs.readFileSync(path.join(root, 'js/profile.js'), 'utf8');
let bad = 0; const no = (w, m) => { bad++; console.log(`  ✗ ${w}: ${m}`); }, names = (at) => { const s = code.slice(code.indexOf(at)), b = s.slice(0, s.indexOf('\n};')); return new Set([...b.matchAll(/(?:^ {2}|, )(\w+): \(v\) =>/gm)].map((m) => m[1])); };
const parts = names('const PART = {'), stats = names('const VALUE = {'), T = D.stage;
for (const p of D.parts) if (!parts.has(p)) no('parts', `there is no "${p}" (${[...parts].join(', ')})`); if (new Set(D.parts).size !== D.parts.length) no('parts', 'something is in there twice'); if (!D.parts.includes('actions')) no('parts', 'without "actions" nobody can chat, battle, trade or send a gift from here');
for (const s of D.stats) { if (!stats.has(s.id)) no('stats', `there is no "${s.id}" (${[...stats].join(', ')})`); if (!s.label || !s.icon) no('stats ' + s.id, 'needs an icon and a label'); }
for (const [k, label, c] of D.buddyStats) { if (!['hp', 'atk', 'def', 'spd'].includes(k)) no('buddyStats', `there is no "${k}" (hp, atk, def, spd)`); if (!label || !/^#[0-9a-f]{6}$/i.test(c)) no('buddyStats ' + k, 'needs a name and a colour like #4fbf6a'); }
if (!(D.keepMinutes >= 1)) no('keepMinutes', '1 or more, or every look costs database reads'); const [a, k, b] = T.height; if (!(a > 120 && a <= b && k > 0 && k < 1)) no('stage.height', '[at least, share of the screen, at most]');
for (const [n, lo, hi] of [['ground', 0, .5], ['air', 0, .4], ['margin', .4, 1], ['buddySize', .3, 2], ['circle', 0, 1], ['scenerySize', .8, 3], ['maxPixels', 1, 3]]) if (!(T[n] >= lo && T[n] <= hi)) no('stage.' + n, `should be from ${lo} to ${hi}`); if (!(T.smallest < T.tallest)) no('stage', 'smallest has to be less than tallest');
for (const x of T.views) if (!['both', 'player', 'buddy'].includes(x)) no('stage.views', `there is no "${x}"`); for (const c of T.tap.player) if (!['Walk', 'Throw', 'Cheer', 'Twirl'].includes(c)) no('stage.tap.player', `the explorer has no "${c}"`); for (const c of T.tap.buddy) if (!['Walk', 'Attack', 'Hit', 'Happy'].includes(c)) no('stage.tap.buddy', `Unis have no "${c}"`);
for (const m of code.matchAll(/\bW\.(\w+)|say\('(\w+)'/g)) { const w = m[1] || m[2]; if (!D.words[w]) no('words', `"${w}" is missing`); }
console.log(`${D.parts.length} parts, ${D.stats.length} stat tiles\n\n${bad ? bad + ' to fix' : 'All good'}`); process.exit(bad ? 1 : 0);
