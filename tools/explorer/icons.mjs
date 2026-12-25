// The pictures of the outfit pieces (models/outfit/icons), taken by the game's own code (js/portraits.js).
//
//   npm install --prefix tools/explorer                                   (once; Linux also needs xvfb: sudo apt install xvfb)
//   xvfb-run -a node tools/explorer/icons.mjs                             every piece
//   xvfb-run -a node tools/explorer/icons.mjs hair_locs hat_beanie        only these (item ids)
//   xvfb-run -a node tools/explorer/icons.mjs --missing                   only pieces without a picture
//
// How each kind of piece is framed: PICTURES.shots in js/portraits.js. Hairstyles and beards are taken in grey, because
// the game tints them in the player's own hair colour. icons/under holds the grey heads behind them, tinted in the skin colour.
// Eyes, mouths, brows and marks get a simple picture too: it shows until the game has taken one in the player's own colours.
// Never start a file name with an underscore: GitHub Pages leaves those files out of the site.
import fs from 'node:fs'; import crypto from 'node:crypto'; import * as env from './headless.mjs';
const S = 256, OUT = 128, dir = env.ROOT + '/models/outfit/icons/', args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--'));
const OUTFITS = (0, eval)('OUTFITS'), ITEM = Object.fromEntries(OUTFITS.items.map((i) => [i.id, i])), R = await env.makeRenderer(S, S);
await env.J('outfits.js'); const P = await env.J('portraits.js'); fs.mkdirSync(dir, { recursive: true });
const GREY = { skin: '#e6e6e6', hairColour: '#d8d8d8', hairTip: '#d8d8d8', eyes: OUTFITS.defaultLook.eyes, marks: null, brows: 'brows_soft' }, free = new Set(OUTFITS.slots.filter((s) => s.free && s.id !== 'beard').map((s) => s.id)); fs.mkdirSync(dir + 'under', { recursive: true });
async function shoot(look, slot, layer, file) {
  const p = await P.pose({ look, colour: OUTFITS.iconFaction || '#3d8ef0', slot, layer }); R.r.setClearColor(0, 0); R.r.clippingPlanes = p.clip; R.r.render(p.scene, p.cam); const big = R.grab(); p.done();
  const c = env.createCanvas(OUT, OUT), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, OUT, OUT);
  fs.writeFileSync(dir + file, await c.encode('png'));
}
let n = 0; const list = OUTFITS.items.filter((i) => (!only.length || only.includes(i.id)) && !(args.includes('--missing') && fs.existsSync(dir + i.id + '.png')));
for (const it of list) {
  const look = { ...OUTFITS.defaultLook, var: {} }; for (const s of OUTFITS.slots) if (s.none) look[s.id] = null;
  const grey = it.slot === 'hair' || it.slot === 'beard'; if (grey) Object.assign(look, GREY, it.slot === 'beard' ? { hair: 'hair_bald' } : {}); if (free.has(it.slot)) Object.assign(look, { hair: 'hair_bald', marks: null, skin: '#d99a80' }); look[it.slot] = it.id;
  await shoot(look, it.slot, grey ? 'item' : free.has(it.slot) ? 'features' : undefined, it.id + '.png'); n++;
  if (list.find((i) => i.slot === it.slot) === it && (grey || free.has(it.slot))) for (const l of grey ? ['head', 'face'] : ['head']) await shoot({ ...look, skin: GREY.skin, ...(l === 'face' ? { hairColour: '#5a3a2a' } : {}) }, it.slot, l, `under/${l}-${it.slot}.png`);
}
// the list of ready-made pictures the game knows about
const mf = env.ROOT + '/js/outfit-manifest.js', have = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).filter((id) => ITEM[id]).sort();
const h = crypto.createHash('md5'); for (const f of [...have.map((x) => x + '.png'), ...fs.readdirSync(dir + 'under').map((x) => 'under/' + x)]) h.update(fs.readFileSync(dir + f)); const hash = h.digest('hex').slice(0, 6);
fs.writeFileSync(mf, fs.readFileSync(mf, 'utf8').replace(/export const OUTFIT_ICONS = .*/, 'export const OUTFIT_ICONS = ' + JSON.stringify(have).replaceAll(',', ', ') + ';').replace(/\nexport const ICONS_V = .*/, '').trimEnd() + `\nexport const ICONS_V = "${hash}";   // changes with the pictures, so phones fetch new ones\n`);
console.log(n + ' pictures in models/outfit/icons'); process.exit(0);
