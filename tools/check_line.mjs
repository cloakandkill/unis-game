// Checks Line Mode after you change js/line-data.js or a minigame.
//
//   node tools/check_line.mjs           the settings, the Unis, and a quick play of every minigame
//   node tools/check_line.mjs glide     only that minigame, more rounds
//
// It looks for ids and items that don't exist, stops out of order, words that are missing and Unis without a model
// or icon. Then a simple bot plays each minigame without a screen and prints the scores next to the star scores, so
// you can see if the stars are too easy or too hard: a relaxed player should get 1 to 2 stars, a good one 3.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), at = (...p) => path.join(root, ...p), read = (f) => fs.readFileSync(at('js', f), 'utf8');
const only = process.argv[2], bad = [], say = (t) => bad.push(t);

for (const f of ['data', 'holidays-data', 'line-data']) vm.runInThisContext(read(f + '.js'), { filename: f + '.js' });
const L = vm.runInThisContext('LINE'), UN = vm.runInThisContext('LINE_UNIS'), IT = vm.runInThisContext('ITEMS'), LA = vm.runInThisContext('LANDS'), ALL = vm.runInThisContext('ALL_UNIS');

/* ---------- the settings ---------- */
const stops = [...L.stops, ...L.parkStops];
for (const [name, list] of [['stops', L.stops], ['parkStops', L.parkStops]]) list.forEach((s, i) => { if (i && s.at <= list[i - 1].at) say(`${name}: the stop at ${s.at} must come after ${list[i - 1].at}`); });
if (L.stops.length && L.parkStops.length && L.parkStops[0].at <= L.stops.at(-1).at) say(`parkStops must start after the last of stops (${L.stops.at(-1).at})`);
for (const s of stops) { if (!s.gift && !s.visit) say(`the stop at ${s.at} has no gift and no visit`); for (const [k, n] of Object.entries(s.gift || {})) if ((k !== 'amulet:any' && !IT[k]) || !(n > 0)) say(`the stop at ${s.at}: no item called ${k}`); }
const ids = new Set();
for (const g of L.games) {
  if (ids.has(g.id)) say(`two minigames are called ${g.id}`); ids.add(g.id);
  if (!LA[g.land]) say(`${g.id}: no land called ${g.land}`); if (!g.name || !g.how) say(`${g.id}: name or how is missing`);
  if (g.stars?.length !== 3 || !(g.stars[0] < g.stars[1] && g.stars[1] < g.stars[2])) say(`${g.id}: stars needs three scores, lowest first`);
  if (!fs.existsSync(at('js', `line-${g.id}.js`))) say(`${g.id}: js/line-${g.id}.js is missing`); if (g.how?.length > 70) say(`${g.id}: how is long (${g.how.length} letters), it should fit two short lines`);
}
/* every word the code asks for */
const used = new Set(['line.js', 'line-play.js', 'game.js', 'unidex.js', 'evolve.js'].flatMap((f) => [...read(f).matchAll(/(?:\bT|LINE\.text|LM\.T)\.([a-zA-Z]+)/g)].filter((m) => f.startsWith('line') || /LINE|LM/.test(m[0])).map((m) => m[1])));
for (const k of used) if (L.text[k] == null) say(`text.${k} is missing`);

/* ---------- the Unis ---------- */
const man = read('model-manifest.js'), pics = read('uni-pics.js'), shapes = read('uni-shapes.js');
for (const l of Object.keys(LA)) if (!UN.some((u) => u.land === l)) say(`no line-only Uni for ${l}: after its minigame a Uni of another land comes`);
for (const u of ALL.filter((x) => x.only === 'line')) {
  if (!fs.existsSync(at('models/unis', u.id + '.glb')) || !man.includes(u.id)) say(`${u.id}: no 3D model (docs/MODELS.md)`);
  if (!fs.existsSync(at('icons/unis', u.id + '.webp')) || !pics.includes(u.id)) say(`${u.id}: no icon (docs/ICONS.md)`);
}
for (const u of UN) if (!new RegExp(`\\b${u.id}\\b`).test(shapes)) say(`${u.id}: no design in js/uni-shapes.js`);

/* ---------- a bot plays every minigame ---------- */
const noop = () => {}, ctx = () => new Proxy({ measureText: () => ({ width: 40 }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (o, k) => (k in o ? o[k] : noop), set: () => true });
globalThis.document = { createElement: () => ({ getContext: ctx, width: 1, height: 1 }) }; globalThis.ART = { picUrl: () => null };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'epic-line-')); fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['line-kit', ...L.games.map((g) => 'line-' + g.id)]) if (fs.existsSync(at('js', f + '.js'))) fs.writeFileSync(path.join(tmp, f + '.js'), read(f + '.js').replace(/\.js\?v=[\w.\-]+/g, '.js'));
const J = (f) => import(pathToFileURL(path.join(tmp, f + '.js')).href), K = await J('line-kit');
const SKILL = { nobody: [0, 9], relaxed: [.55, .5, 3], good: [.92, .18, 5] };
function round(def, M, [p, d, len]) {
  const k = K.makeKit({ def, H: 700, px: 1, hero: K.sprite('howlpup'), team: [] }), g = M.create(k), c = ctx(); let act = 0, held = 0, trail = null, t = 0;
  while (t < 240) {
    if (def.seconds) { k.left -= 1 / 60; if (k.left <= 0) break; } else if (k.over) break; else if (!p && t > 30) break;
    act -= 1 / 60; if (held > 0 && (held -= 1 / 60) <= 0) g.up?.(0, 0);
    if (p) {
      if (trail) { const q = trail.shift(); if (q) g.move?.(...q); if (!trail.length) { g.up?.(...(q || [0, 0])); trail = null; act = d; } }
      else if (act <= 0) {
        const b = g.bot?.(len);
        if (def.id === 'stars') { if (b?.length > 2) { g.down(...b[0]); trail = b.slice(1).flatMap((q, i) => [1, 2, 3, 4].map((s) => [K.lerp(b[i][0], q[0], s / 4), K.lerp(b[i][1], q[1], s / 4)])); } else act = .1; }
        else if (def.id === 'runes') { if (b) { const j = (1 - p) * 45, x = b[0] + K.rand(-j, j), y = b[1] + K.rand(-j, j); if (b[2]) g.down(x, y); else g.move(x, y); } act = d * .09; }
        else if (def.id === 'glide') { if (b && Math.random() < p) g.down(...b); act = d * .5; }
        else if (b) { if (Math.random() < .3 + p * .7) { g.down(b[0] || 0, b[1] || 0); if (b[3]) held = b[3]; } act = b[3] ? .1 : d; } else act = .03;   // a new game: bot() says where to tap, [x, y] or [x, y, 0, seconds to hold]
      }
    }
    g.step(1 / 60); k.tick(1 / 60); if (Math.round(t * 60) % 30 === 0) { k.before(c); g.draw(c); k.after(c); } t += 1 / 60;
  }
  return Math.round(k.score);
}
for (const g of L.games.filter((q) => !only || q.id === only)) {
  try {
    const M = await J('line-' + g.id); if (typeof M.icon !== 'function') say(`${g.id}: icon(c) is missing`); else M.icon(ctx());
    const n = only ? 8 : 3, row = Object.entries(SKILL).map(([name, s]) => { const l = Array.from({ length: s[0] ? n : 1 }, () => round(g, M, s)).sort((a, b) => a - b); return [name, l, l[l.length >> 1]]; });
    console.log(`${g.name.padEnd(18)} stars at ${g.stars.join(', ').padEnd(16)} ${row.map(([name, l]) => `${name}: ${l.join(' ')}`).join('   ')}`);
    if (row[2][2] < g.stars[0]) say(`${g.id}: even a good player gets no star`);
  } catch (e) { say(`${g.id}: ${e.stack || e}`); }
}
fs.rmSync(tmp, { recursive: true, force: true });
const day = (list) => `${list.at(-1)?.at || 0} stars (${Math.ceil((list.at(-1)?.at || 0) / 2)} rounds at 2 stars each), ${list.filter((s) => s.visit).length} visitors`;
console.log(`A day's line: ${day(L.stops)}. In the park: ${day(stops)}. Line Mode is ${L.on ? 'on' : 'OFF'}.`);
if (bad.length) { console.error(`\n${bad.length} to fix:\n  ${bad.join('\n  ')}`); process.exit(1); } console.log('All fine.');
