// Checks js/takeovers-data.js against js/data.js and firestore.rules.   node tools/check_takeovers.mjs
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), ctx = vm.createContext({});
vm.runInContext(read('js/data.js') + '\n;globalThis.o = { ITEMS, LANDS, LANDMARK_MODELS, LEADERS, RAIDS, REAL_PLACES, RARITY, UNIS, GEO, PORTALS };', ctx);
const { ITEMS, LANDS, LANDMARK_MODELS: LM, LEADERS, RAIDS, RARITY, UNIS, GEO, PORTALS } = ctx.o, bad = [], no = (t) => bad.push(t);
const tmp = fs.mkdtempSync('/tmp/tko-'); const load = async (f) => { const t = path.join(tmp, path.basename(f, '.js') + '.mjs'); fs.copyFileSync(path.join(root, f), t); return import(pathToFileURL(t).href); };
const { TAKEOVERS: D } = await load('js/takeovers-data.js'), { FACTIONS } = await load('js/factions-data.js');
/* the landmarks in the park */
const seen = new Set(), at = (m) => { if (m.at) return m.at; if (m.portal) return PORTALS.find((p) => p.land === m.portal)?.from; const E = (m.lon - GEO.anchorLon) * Math.cos(GEO.anchorLat * Math.PI / 180) * 111320, N = (m.lat - GEO.anchorLat) * 110850, a = GEO.rotation * Math.PI / 180, k = GEO.unitsPerMetre; return [GEO.anchorMap[0] + k * (E * Math.cos(a) + N * Math.sin(a)), GEO.anchorMap[1] + k * (E * Math.sin(a) - N * Math.cos(a))]; };
for (const c of D.park.list) {
  const m = LM.find((x) => x.id === c.landmark); if (!m) { no(`park: there is no landmark "${c.landmark}" in LANDMARK_MODELS`); continue; }
  if (seen.has(c.landmark)) no(`park: "${c.landmark}" is listed twice`); seen.add(c.landmark);
  if (!/^[a-z_]{3,20}$/.test(c.landmark)) no(`park: the id "${c.landmark}" may only have small letters and _ (the Firebase rules check this)`);
  const L = LEADERS.list.find((x) => x.landmark === c.landmark); if (L) no(`park: "${c.landmark}" already has the land leader ${L.name}`); if (c.landmark === 'hub_carousel') no('park: the carousel is for healing');
  const [x, y] = c.at || at(m); for (const r of RAIDS.platforms) if (Math.hypot(r.at[0] - x, r.at[1] - y) < 90) no(`park: the flag at "${c.landmark}" stands too close to the boss platform ${r.name}. Give it an at: [x, y] a bit further away`);
}
for (const l of Object.keys(LANDS)) if (!D.park.list.some((c) => LM.find((m) => m.id === c.landmark)?.land === l)) no(`park: ${LANDS[l].name} has no landmark`);
const O = D.outside; for (const l of O.lands) if (!LANDS[l]) no(`outside.lands: there is no land "${l}"`); if (!(O.cellMetres >= 200)) no('outside.cellMetres: keep it at 200 or more'); if (!['friends', 'all', 'none'].includes(O.showNames)) no('outside.showNames must be "friends", "all" or "none"');
/* rewards and guards */
const item = (k, w) => { if (!ITEMS[k]) no(`${w}: there is no item "${k}" in ITEMS`); }; for (const [w, l] of [['win', D.win], ['supplies.items', D.supplies.items]]) for (const [k, a, b] of l) { item(k, w); if (!(a >= 0 && b >= a)) no(`${w}: "${k}" needs [item, fewest, most]`); }
for (const [w, o] of [['firstWin', D.firstWin], ['tooLate', D.tooLate], ['duty.items', D.duty.items]]) Object.keys(o).forEach((k) => item(k, w));
for (const r of Object.keys(D.wild.rarities)) if (!RARITY[r]) no(`wild.rarities: there is no rarity "${r}"`); for (const l of Object.keys(LANDS)) if (UNIS.filter((u) => u.land === l && D.wild.rarities[u.rarity]).length < D.wild.count) no(`wild: too few Unis in ${LANDS[l].name}`);
const G = D.guards; if (!(G.energyMin > 0 && G.energyMin <= G.energyLow && G.energyLow <= 1)) no('guards: energyMin must be above 0 and at most energyLow'); if (!(G.team >= G.max && G.team <= 6)) no('guards.team must be guards.max or a little more (6 at most)'); { const h = G.helpers; if (!(h.energy > 0 && h.energy <= 1 && h.energyLow > 0 && h.energyLow <= h.energy)) no('guards.helpers: energy and energyLow must be between 0 and 1, energyLow the smaller one'); } if (1 - (G.max - 2) * G.crowd < G.energyMin) no('guards.crowd is so high that a full landmark has no strength left'); Object.keys(D.perGuard).forEach((k) => item(k, 'perGuard'));
for (const id of ['flag', 'guard']) if (!FACTIONS.points.actions.some((a) => a.id === id)) no(`js/factions-data.js: the "${id}" line is missing from points.actions`);
/* the same numbers in the rules */
const rules = read('firestore.rules'), R = rules.slice(rules.indexOf('match /flags/'), rules.indexOf('match /raids/')), has = (t, what) => { if (!R.includes(t)) no(`${what} isn't the same in firestore.rules (looked for: ${t})`); };
if (D.outside.awayMetres > 0 && !D.outside.awayFrom.length) no('outside.awayMetres has no awayFrom');
has(`duration.value(${D.flagHours}, 'h')`, 'flagHours'); has(`duration.value(${D.maxHours}, 'h')`, 'maxHours'); has(`duration.value(${D.shieldMinutes}, 'm')`, 'shieldMinutes'); has(`nd().c <= ${D.maxPerDay}`, 'maxPerDay'); has(`duration.value(${D.minFightSeconds}, 's')`, 'minFightSeconds'); has(`nd().g.size() <= ${G.max}`, 'guards.max'); has(`- ${FACTIONS.startHourUTC * 36e5})`, 'startHourUTC (js/factions-data.js)');
fs.rmSync(tmp, { recursive: true }); if (bad.length) { console.log(bad.map((b) => '✗ ' + b).join('\n')); process.exit(1); } console.log(`Takeovers look fine: ${D.park.list.length} landmarks in the park, one about every ${O.cellMetres} m outside it.`);
