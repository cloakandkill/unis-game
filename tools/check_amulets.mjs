// Checks AMULETS in js/data.js and prints who each amulet calls. Run from the repo root:
//   node tools/check_amulets.mjs
// Ends with an error when something is misspelled, so a typo never reaches players.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
vm.runInThisContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n;globalThis.D = { AMULETS, UNIS, LANDS, TYPES, RARITY, ITEMS, PARK_EXCLUSIVE, SPECIES: Object.fromEntries(ALL_UNIS.map((u) => [u.id, u])), QUESTS };');
const { AMULETS: A, UNIS, LANDS, TYPES, RARITY, SPECIES, PARK_EXCLUSIVE, QUESTS, ITEMS } = globalThis.D;
const { matches } = await import('../js/amulets.js'), { FRAMES, MOTIFS } = await import('../js/amulet-art.js');
let bad = 0; const no = (id, m) => { bad++; console.log(`  ✗ ${id}: ${m}`); };
const ids = new Set(), md = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
console.log(`${A.list.length} amulets\n`);
for (const a of A.list) {
  if (!/^[a-z0-9_]+$/.test(a.id || '')) no(a.id, 'id: small letters, numbers and _ only'); if (ids.has(a.id)) no(a.id, 'this id is used twice'); ids.add(a.id);
  const m = a.attracts || {};
  for (const l of m.lands || []) if (!LANDS[l]) no(a.id, `no land "${l}"`); for (const t of m.types || []) if (!TYPES[t]) no(a.id, `no type "${t}"`);
  for (const r of m.rarities || []) if (!RARITY[r]) no(a.id, `no rarity "${r}"`); for (const u of m.unis || []) if (!SPECIES[u]) no(a.id, `no Uni "${u}"`); else if (!UNIS.some((x) => x.id === u)) no(a.id, `"${u}" never appears in the wild (use a line's base Uni)`);
  for (const l of Object.keys(a.from?.chest || {})) if (!LANDS[l]) no(a.id, `from.chest has no land "${l}"`); if (a.land && !LANDS[a.land]) no(a.id, `no land "${a.land}"`);
  if (!a.art?.pic) { if (!FRAMES[a.art?.frame]) no(a.id, `no frame "${a.art?.frame}" (${Object.keys(FRAMES).join(', ')})`); if (!MOTIFS[a.art?.motif]) no(a.id, `no motif "${a.art?.motif}" (${Object.keys(MOTIFS).join(', ')})`); } else if (!fs.existsSync(path.join(root, a.art.pic))) no(a.id, `no picture at ${a.art.pic}`);
  if (a.season && !(md.test(a.season.from) && md.test(a.season.to))) no(a.id, 'season needs from and to as "MM-DD"');
  const list = UNIS.filter((u) => matches(a, u)), out = list.filter((u) => !PARK_EXCLUSIVE.unis.includes(u.id)); if (!list.length) no(a.id, 'calls no Uni at all'); else if (!out.length) console.log(`  ! ${a.id} only works in the park`);
  const by = Object.keys(RARITY).map((r) => [r, list.filter((u) => u.rarity === r).length]).filter((x) => x[1]).map(([r, n]) => `${n} ${r}`).join(', ');
  console.log(`${a.name.padEnd(24)} ${String(a.minutes || A.minutes).padStart(3)} min  ${String(list.length).padStart(2)} kinds (${by})  found in: ${Object.keys(a.from?.chest || {}).map((l) => LANDS[l]?.name).join(', ') || '-'}${a.season ? `  only ${a.season.from} to ${a.season.to}` : ''}`);
}
const rewards = [A.welcome, ...QUESTS.pool.map((q) => q.reward), ...QUESTS.streak.map((s) => s.items)];
for (const k of rewards.flatMap((r) => Object.keys(r || {}))) if (k.startsWith('amulet:') ? !['any', 'faction', ...Object.keys(LANDS)].includes(k.slice(7)) : !ITEMS[k]) no('rewards', `unknown "${k}"`);
const s = A.spawn, cells = Math.PI * s.radiusMetres ** 2 / s.cellMetres ** 2, life = (s.life[0] + s.life[1]) / 2;
console.log(`\nAbout ${(cells * s.chance * life).toFixed(1)} called Unis around a player at a time in the park (before spots off the paths are skipped).`);
console.log(bad ? `\n${bad} to fix` : '\nAll good'); process.exit(bad ? 1 : 0);
