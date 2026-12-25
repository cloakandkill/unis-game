// Looks every outfit piece over, the way a player sees it (docs/OUTFITS.md, "Check a new piece").
//
//   npm install --prefix tools/explorer                              (once; Linux also needs xvfb: sudo apt install xvfb)
//   xvfb-run -a node tools/explorer/look.mjs hat_wizard              one piece (item ids or shape names, or a slot: hat, back ...)
//   xvfb-run -a node tools/explorer/look.mjs                         every piece in every colour (about a minute)
//   ... --pictures /tmp/pieces      also saves sheets: front, corner, side and back of each piece, and walking
//   ... --part 1/4                  only a quarter of the pieces, to run four at the same time
//
// It wears each piece on the game's own explorer and reports what a player would notice:
//   hidden      the piece can hardly be seen from any side (buried in the head, the body or the hair)
//   same        a colour that looks the same as another one of the same piece
//   dark        nearly all black although its colours are not (a wrong material or an inside-out shape)
//   walking     while walking, much of the piece disappears into the body
//   not worn / not saved / not sent / no way to get it    it can't be put on, doesn't survive saving, doesn't reach friends, can't be earned
import fs from 'node:fs'; import * as env from './headless.mjs';
const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args.splice(i, 2)[1]; }, pics = opt('pictures'), [pk, pn] = (opt('part') || '1/1').split('/').map(Number), S = 170;
const D = (0, eval)('OUTFITS'), ITEM = Object.fromEntries(D.items.map((i) => [i.id, i])), R = await env.makeRenderer(S, S), THREE = R.THREE, M = await env.J('models.js'), O = await env.J('outfits.js'), FREE = new Set(D.slots.filter((s) => s.free).map((s) => s.id));
// where the camera stands for each kind of piece: height it looks at, distance, the sides it is seen from (radians), smallest visible share of the picture
const VIEW = { hat: [2.2, 5], hair: [1.9, 5.4], face: [1.98, 3.2], neck: [1.45, 3.4], top: [1.2, 4.6], bottoms: [.7, 4.2], shoes: [.35, 3], back: [1.6, 7] }, FACE = [1.95, 2.9], SIDES = [.05, .75, Math.PI / 2, 2.7], LEAST = { eyeShape: .004, brows: .0015, mouth: .0006, marks: .0004, beard: .004, neck: .006 };
const scene = new THREE.Scene(); scene.background = new THREE.Color('#b9d6ea'); scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.7)); const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 5); scene.add(sun); const cam = new THREE.PerspectiveCamera(28, 1, .1, 100);
const px = (c) => c.getContext('2d').getImageData(0, 0, S, S).data;
let bad = 0; const say = (id, what, text) => { bad++; console.log(`${what.padEnd(9)} ${id}: ${text}`); };
const base = { ...D.defaultLook, skin: '#e0a878', hairColour: '#8a5232', eyes: '#3d6ea8', hair: 'hair_short', hat: null, face: null, back: null, neck: null, marks: null, beard: null, top: 'top_tee', shoes: 'shoes_sneakers', var: {} };
async function files(l) { O.preloadLook(O.cleanLook(l)); const { OUTFIT_MANIFEST: m } = MF; await Promise.all(D.slots.map((s) => m[ITEM[l[s.id]]?.part]?.file).filter(Boolean).map((f) => M.fetchGLTF(f).p)); }
const MF = await env.J('outfit-manifest.js'), RK = (await env.J('ranked-data.js')).RANKED; await M.fetchGLTF(M.modelFile('player')).p;
async function shots(look, slot, sides = SIDES, clip = 'Idle', t = 0) {
  const l = O.cleanLook(look); await files(l); const m = M.playerModel('#3d8ef0', l); await new Promise((r) => setTimeout(r, 0)); scene.add(m); M.playAnim(m, clip); M.tickAnims(.1); for (let k = 0; k < t / .05; k++) M.tickAnims(.05);
  const [y, d] = VIEW[slot] || FACE, out = []; for (const a of sides) { m.rotation.y = a; cam.position.set(0, y + .3, d); cam.lookAt(0, y, 0); R.r.render(scene, cam); out.push(R.grab()); } scene.remove(m); M.disposeTree(m); return out;
}
function differ(a, b) { const A = px(a), B = px(b); let n = 0, dark = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 36) { n++; if (Math.max(B[i], B[i + 1], B[i + 2]) < 40) dark++; } return { n: n / (S * S), dark: dark / Math.max(1, n) }; }
const lum = (c) => { const v = parseInt(String(c).slice(1), 16); return Math.max(v >> 16, (v >> 8) & 255, v & 255); };
const without = (slot, l) => ({ ...l, [slot]: D.slots.find((s) => s.id === slot).none ? null : slot === 'hair' ? 'hair_bald' : D.items.find((i) => i.slot === slot && i.part !== ITEM[l[slot]].part).id });
/* worn, saved, sent to friends, and a way to get it */
function works(it) {
  const s = JSON.parse(JSON.stringify({ v: 1, name: 'x', faction: 'hub', unis: [], caught: {}, dex: {}, stats: {}, look: {}, wardrobe: { owned: { [it.id]: 1 }, done: {}, fresh: {} } })); O.repairOutfit(s); const v = (it.variants || []).length, ctx = { S: () => s, save() {}, toast() {}, faction: () => '#3d8ef0' };
  O.init(ctx); O.wear(it.id); if (s.look[it.slot] !== it.id) return say(it.id, 'not worn', 'the game takes it off again'); s.look.var = { ...s.look.var, [it.id]: v };
  const again = JSON.parse(JSON.stringify(s)); O.repairOutfit(again); if (again.look[it.slot] !== it.id || (v && again.look.var?.[it.id] !== v)) say(it.id, 'not saved', 'the look changes when the game is opened again');
  const f = O.cleanLook(JSON.parse(JSON.stringify(O.publicLook()))); if (f[it.slot] !== it.id || (v && f.var?.[it.id] !== v)) say(it.id, 'not sent', 'friends see something else');
  const u = it.unlock, CH = (0, eval)('CHALLENGES'), L = (0, eval)('LANDS'), LE = (0, eval)('typeof LEADERS === "undefined" ? { list: [] } : LEADERS'), H = (0, eval)('typeof HOLIDAYS === "undefined" ? null : HOLIDAYS');
  const ok = u === 'start' || (u?.challenge && CH.some((c) => c.id === u.challenge && c.stat && c.goal)) || (u?.leader && LE.list.some((x) => x.id === u.leader)) || (u?.chest && (u.chest === 'any' || L[u.chest])) || (u?.faction && L[u.faction] && u.rank) || (u?.champion && L[u.champion]) || (u?.ranked && RK.tiers.some((t) => t.id === u.ranked)) || u?.rankedWins > 0 || u?.ladder > 0 || u?.raid || (u?.holiday && (!H || JSON.stringify(H).includes(it.id)));
  if (!ok) say(it.id, 'no way', 'to get it: unlock ' + JSON.stringify(u));
}
const all = D.items.filter((i) => !args.length || args.includes(i.id) || args.includes(i.part) || args.includes(i.slot)), size = Math.ceil(all.length / pn), list = all.slice((pk - 1) * size, pk * size), cells = [], shapes = new Set(); let count = 0;
for (const it of list) {
  works(it); if (it.part === 'beard_none' || D.parts[it.part]?.bare) { count++; continue; }
  const free = FREE.has(it.slot), start = { ...base, ...(free || it.slot === 'hair' ? { hair: it.slot === 'hair' ? it.id : 'hair_bald' } : {}), [it.slot]: it.id }, vars = [0, ...(it.variants || []).map((_, i) => i + 1)], seen = [], first = !shapes.has(it.part); shapes.add(it.part);
  for (const v of vars) {
    const look = { ...start, var: { [it.id]: v } }, sides = v ? [.75, 2.7] : SIDES, on = await shots(look, it.slot, sides), off = await shots(without(it.slot, look), it.slot, sides), d = on.map((c, i) => differ(off[i], c)), most = Math.max(...d.map((x) => x.n)), least = LEAST[it.slot] || .012; count++;
    if (!v && most < least) say(it.id, 'hidden', `only ${(most * 100).toFixed(2)}% of the picture shows it`);
    const col = v ? it.variants[v - 1] : it.colours || {}, bright = Object.entries(col).filter(([k, c]) => k !== 'name' && /^#/.test(c)).map(([, c]) => lum(c)); if (bright.length && Math.min(...bright) > 70 && d.every((x) => x.dark > .6 || x.n < .002)) say(it.id + (v ? ' colour ' + v : ''), 'dark', 'nearly all black, though its colours are not');
    const two = v ? on : [on[1], on[3]], same = seen.find((q) => q.two.every((c, i) => differ(c, two[i]).n < .001)); const twin = same && (() => { const [a, b] = [same.v, v].map((k) => ({ ...it.colours, ...(k ? it.variants[k - 1] : {}), name: 0 })); return Object.keys(b).every((k) => a[k] === b[k]); })(); if (same && !twin) say(it.id, 'same', `colours ${same.v} and ${v} look the same`); seen.push({ v, two });
    if (!v && first) {
      const w = []; for (const t of [.25, .75]) { const a = await shots(look, it.slot, it.slot === 'back' ? [2.7, 1.2] : [.5, 2.7], 'Walk', t), b = await shots(without(it.slot, look), it.slot, it.slot === 'back' ? [2.7, 1.2] : [.5, 2.7], 'Walk', t); w.push(...a); const n = Math.max(...a.map((c, i) => differ(b[i], c).n)); if (most > .003 && n < most * .4) say(it.id, 'walking', `shows ${Math.round(n / most * 100)}% of what it does standing still`); }
      if (pics) cells.push([it.id, [...on, ...w]]);
    }
  }
}
if (pics) { fs.mkdirSync(pics, { recursive: true }); for (let k = 0, rows = 11; k * rows * 1 < cells.length; k++) { const l = cells.slice(k * rows, (k + 1) * rows), c = env.createCanvas(8 * S, l.length * S), x = c.getContext('2d'); l.forEach(([id, p], r) => { p.forEach((im, i) => x.drawImage(im, i * S, r * S)); x.font = '12px sans-serif'; x.fillStyle = '#fff'; x.fillRect(0, r * S, x.measureText(id).width + 8, 16); x.fillStyle = '#000'; x.fillText(id, 4, r * S + 12); }); fs.writeFileSync(`${pics}/pieces-${pk}-${k + 1}.png`, await c.encode('png')); } }
console.log(`${list.length} pieces, ${count} colours looked at: ${bad ? bad + ' to look at' : 'all fine'}`); process.exit(0);
