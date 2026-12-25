// Checks js/buddy-data.js (levels, food, gifts, tricks, moves, sounds, words) and prints how fast hearts come in.
//   node tools/check_buddy.mjs
// Ends with an error when something is misspelled, so a typo never reaches players.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), ctx = {}; vm.createContext(ctx);
vm.runInContext(['data', 'buddy-data'].map((f) => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8')).join('\n') + '\n;globalThis.o = { D: BUDDY, ITEMS, SOUND, LANDS, RARITY, TYPES, AMULETS };', ctx);
const { D, ITEMS, SOUND, LANDS, RARITY, TYPES } = ctx.o, room = fs.readFileSync(path.join(root, 'js/buddy-room.js'), 'utf8'), shapes = [...room.match(/const SHAPES = \{([\s\S]*?)\n\};/)[1].matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
let bad = 0; const no = (w, m) => { bad++; console.log(`  ✗ ${w}: ${m}`); }, item = (w, id) => { if (id.startsWith('amulet:') ? !['any', 'faction', ...Object.keys(LANDS)].includes(id.slice(7)) : !ITEMS[id]) no(w, `no item "${id}"`); }, items = (w, o) => { for (const [k, n] of Object.entries(o || {})) { item(w, k); if (!(n > 0)) no(w, `${k} needs a number above 0`); } };
// levels and perks
D.levels.forEach((l, i) => { if (i && !(l.hearts > D.levels[i - 1].hearts)) no(l.name, 'needs more hearts than the level before'); if (l.perk && !D.perks[l.perk]) no(l.name, `no perk "${l.perk}"`); items(l.name, l.reward); }); if (D.levels[0].hearts !== 0) no(D.levels[0].name, 'the first level starts at 0 hearts');
for (const k of Object.keys(D.perks)) if (!D.levels.some((l) => l.perk === k)) no('perks.' + k, 'no level gives it');
for (const [k, c] of Object.entries(D.care)) { if (!(c.times > 0)) no('care.' + k, 'times has to be 1 or more'); if (k !== 'feed' && !(c.hearts > 0)) no('care.' + k, 'hearts has to be 1 or more'); }
// food
const tastes = [...Object.keys(D.tasteNames), 'plain', 'any'];
for (const [id, t] of Object.entries(D.treats)) { if (!RARITY[t.rarity]) no(id, `no rarity "${t.rarity}"`); if (!/^<[\s\S]+>$/.test(t.svg || '')) no(id, 'svg: its picture is missing'); if (!shapes.includes(t.model)) no(id, `no 3D shape "${t.model}" (${shapes.join(', ')})`); if (!D.foods[id]) no(id, 'is not in foods, so nobody can eat it'); if (t.land && !LANDS[t.land]) no(id, `no land "${t.land}"`); }
for (const [id, f] of Object.entries(D.foods)) { item('foods', id); if (!tastes.includes(f.taste)) no(id, `no taste "${f.taste}" (${tastes.join(', ')})`); if (f.model && !shapes.includes(f.model)) no(id, `no 3D shape "${f.model}"`); if (!f.model && !D.treats[id]) no(id, 'needs a model (its 3D shape)'); if (!(f.hearts > 0)) no(id, 'hearts has to be 1 or more'); }
for (const t of Object.keys(TYPES)) if (!D.tasteNames[D.tastes[t]]) no('tastes', `type "${t}" has no taste`); items('firstVisit', D.firstVisit); items('emptyBag', D.emptyBag);
// gifts
if (D.gift.picks.length < D.levels.length) no('gift.picks', `needs ${D.levels.length} numbers, one for each level`); for (const f of D.gift.finds) { item('gift.finds', f.item); if (!(f.n[1] >= f.n[0] && f.n[0] > 0)) no('gift.finds ' + f.item, 'n is [fewest, most]'); } for (const x of D.gift.treasure.items) items('gift.treasure', x); for (const l of Object.keys(D.gift.places)) if (l !== 'any' && !LANDS[l]) no('gift.places', `no land "${l}"`);
// moves
const DO = ['jump', 'spin', 'flip', 'roll', 'step', 'sway', 'nod', 'shake', 'tilt', 'squash', 'nuzzle', 'clip', 'wait'], CLIPS = ['Idle', 'Walk', 'Attack', 'Hit', 'Happy'], moves = (w, l) => { for (const m of l) { if (!DO.includes(m.do)) no(w, `no move "${m.do}" (${DO.join(', ')})`); if (m.do === 'clip' && !CLIPS.includes(m.clip)) no(w, `no clip "${m.clip}" (${CLIPS.join(', ')})`); if (!(m.s > 0)) no(w, 'every move needs s, its seconds'); if (m.sound && m.sound !== 'cry' && !SOUND.sfx[m.sound]) no(w, `no sound "${m.sound}"`); } };
for (const [k, l] of Object.entries(D.reactions)) { if (Array.isArray(l)) moves('reactions.' + k, l); else if (k === 'poke') for (const [p, x] of Object.entries(l)) { if (!D.spots[p]) no('reactions.poke', `no spot "${p}"`); moves('poke.' + p, x); } else l.list.forEach((x, i) => moves(`idle ${i + 1}`, x)); }
const ids = new Set(); for (const t of D.tricks) { if (ids.has(t.id)) no(t.id, 'this trick id is used twice'); ids.add(t.id); if (!(t.level >= 0 && t.level < D.levels.length)) no(t.id, `no level ${t.level}`); moves('trick ' + t.id, t.moves); }
for (const x of D.quests) items('quest ' + x.id, x.reward);
// how fast it goes
const c = D.care, most = Object.entries(c).reduce((n, [k, x]) => n + (k === 'feed' ? 1 + D.lovedBonus : x.hearts) * x.times, 0), calm = c.hello.hearts + 2 * (1 + D.lovedBonus) + c.pet.hearts * c.pet.times + c.play.hearts;
console.log(`A full day gives ${most} hearts, a short visit about ${calm}.\n`); D.levels.forEach((l, i) => console.log(`${String(i).padStart(2)}  ${l.name.padEnd(16)} ${String(l.hearts).padStart(4)} hearts  full days: day ${Math.max(1, Math.ceil(l.hearts / most))}  short visits: day ${Math.max(1, Math.ceil(l.hearts / calm))}  ${l.perk ? D.perks[l.perk].name : ''}`));
console.log(`\n${Object.keys(D.foods).length} foods, ${D.tricks.length} tricks, ${D.gift.finds.length} things in gifts`); console.log(bad ? `\n${bad} to fix` : '\nAll good'); process.exit(bad ? 1 : 0);
