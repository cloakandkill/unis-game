// Checks the notifications: the data file, the worker on the phone, and the sender.   node tools/check_notify.mjs
// Run it after a change to js/notify-data.js, push-worker.js or sender/. Guide: docs/NOTIFICATIONS.md
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), bad = [], no = (m) => bad.push(m);
const { NOTIFY: D } = await import(pathToFileURL(path.join(root, 'js/notify-data.js')).href); await import(pathToFileURL(path.join(root, 'js/notify-rules.js')).href); const R = globalThis.NotifyRules;
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ---------- the data file ---------- */
const PAGES = ['home', 'chat', 'friends', 'requests', 'play', 'landmarks', 'eggs', 'buddy', 'rewards', 'events'], VARS = ['name', 'uni', 'n', 'place', 'faction', 'event', 'text'], says = new Map(), ids = new Set();
for (const k of D.kinds) {
  if (!/^[a-z]+$/.test(k.id) || ids.has(k.id)) no(`kind "${k.id}": the id must be new and only small letters`); ids.add(k.id);
  for (const f of ['icon', 'name', 'sub']) if (!k[f]) no(`kind "${k.id}" has no ${f}`); if (!(k.perDay >= 1 && k.perDay <= 20)) no(`kind "${k.id}": perDay should be 1 to 20`);
  for (const [id, s] of Object.entries(k.says)) {
    if (says.has(id)) no(`"${id}" is used twice`); says.set(id, s); if (!/^[a-zA-Z_]{2,20}$/.test(id)) no(`"${id}": use letters and _ only, at most 20`);
    if (!s.title || s.title.length > 60) no(`"${id}": the title is empty or longer than 60 letters`); if (s.body === undefined || s.body.length > 110) no(`"${id}": the body is missing or longer than 110 letters`);
    if (!PAGES.includes(s.open)) no(`"${id}": open is "${s.open}", but should be one of ${PAGES.join(', ')}`); if (!Array.isArray(s.count) || s.count.length !== 2) no(`"${id}": count should be [one, many]`);
    if (!(s.gapMinutes >= 0) || !(s.liveMinutes >= 1 && s.liveMinutes <= 40320)) no(`"${id}": gapMinutes or liveMinutes is missing`);
    for (const v of [s.title, s.body, s.text].join(' ').matchAll(/\{(\w+)\}/g)) if (!VARS.includes(v[1])) no(`"${id}": {${v[1]}} is not something it can fill in (${VARS.join(', ')})`);
  }
}
if (!D.perDay.choices.includes(D.perDay.start)) no('perDay.start must be one of perDay.choices');
for (const h of [D.quiet.from, D.quiet.to, ...Object.values(D.reminders).map((r) => r.hour ?? 0)]) if (!(Number.isInteger(h) && h >= 0 && h < 24)) no('hours are whole numbers from 0 to 23');
if (D.sender.url && !/^https:\/\/[\w.-]+$/.test(D.sender.url)) no('sender.url should look like https://name.something.workers.dev, with nothing after it');

/* ---------- the worker on the phone: push only, never the game's files ---------- */
const w = strip(read('push-worker.js')); if (/['"]fetch['"]|onfetch|caches\b|addAll|navigationPreload/.test(w)) no('push-worker.js must not handle or store the game\'s files: players could get stuck on an old version');
if ((strip(read('js/notify.js')).match(/serviceWorker\.register\(/g) || []).length !== 1 || !/updateViaCache: 'none'/.test(read('js/notify.js'))) no("js/notify.js: register push-worker.js once, with updateViaCache: 'none'");
for (const f of fs.readdirSync(path.join(root, 'js'))) if (f !== 'notify.js' && f !== 'config.js' && /serviceWorker\.register/.test(read('js/' + f))) no(`js/${f} installs a worker too: only js/notify.js should`);
for (const f of ['icons/badge-96.png', 'icons/icon-180.png', 'icons/icon-192.png']) if (!fs.existsSync(path.join(root, f))) no(f + ' is missing');

/* ---------- the sender ---------- */
const s = read('sender/worker.js'), checks = [...s.slice(s.indexOf('const CHECKS'), s.indexOf('const FACTIONS')).matchAll(/^  (\w+):/gm)].map((m) => m[1]), told = new Set();
for (const f of ['social', 'pvp', 'takeovers']) for (const m of read(`js/${f}.js`).matchAll(/NB\.(tell|live)\('(\w+)'/g)) { if (!says.has(m[2])) no(`js/${f}.js uses "${m[2]}", which is not in js/notify-data.js`); if (m[1] === 'tell') told.add(m[2]); }
for (const t of told) if (!checks.includes(t)) no(`the sender has no check for "${t}" (CHECKS in sender/worker.js), so it would refuse it`); for (const c of checks) if (!says.has(c)) no(`the sender checks "${c}", which is not in js/notify-data.js`);
const LANDS = vm.runInNewContext(read('js/data.js') + ';LANDS'), F = vm.runInNewContext('(' + /const FACTIONS = (\{.*?\});/.exec(s)[1] + ')'); for (const [id, l] of Object.entries(LANDS)) if (F[id] !== l.faction) no(`sender/worker.js calls the faction of ${id} "${F[id]}", js/data.js "${l.faction}"`);
if (/BEGIN (EC |RSA )?PRIVATE KEY|"d"\s*:\s*"/.test(read('sender/worker.js') + read('wrangler.jsonc') + read('js/notify-data.js'))) no('a private key must never be in this repo');
{ // the worked example of RFC 8291, appendix A
  const { seal } = await import(pathToFileURL(path.join(root, 'sender/seal.js')).href), u = (x) => new Uint8Array(Buffer.from(x, 'base64url')), C = crypto.subtle, pub = u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), c = (a) => Buffer.from(a).toString('base64url');
  const jwk = { kty: 'EC', crv: 'P-256', x: c(pub.slice(1, 33)), y: c(pub.slice(33)) }, alg = { name: 'ECDH', namedCurve: 'P-256' }, pair = { publicKey: await C.importKey('jwk', jwk, alg, true, []), privateKey: await C.importKey('jwk', { ...jwk, ['d']: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, alg, true, ['deriveBits']) };
  const out = c(await seal(new TextEncoder().encode('When I grow up, I want to be a watermelon'), u('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'), u('BTBZMqHH6r4Tts7J_aSIgg'), { pair, salt: u('DGv6ra1nlYgDCS1FRnbzlw') }));
  if (out !== 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN') no('sender/seal.js: phones could not open what it sends (RFC 8291 example)');
}

/* ---------- the rules, on a few days ---------- */
const P = R.prefs(D, {}), T = Date.UTC(2026, 0, 5, 17), off = -300, n = (say, v, who) => R.make(D, P, say, v, who), H = 36e5, eq = (a, b, m) => { if (a !== b) no(`rules: ${m} (got ${a}, should be ${b})`); };
eq(R.inQuiet({ on: true, from: 22, to: 8 }, T, off), false, 'noon is not quiet'); eq(R.inQuiet({ on: true, from: 22, to: 8 }, T + 11 * H, off), true, '11 PM is quiet'); eq(R.inQuiet({ on: true, from: 22, to: 8 }, T + 20 * H, off), false, '8 AM is not quiet any more'); eq(R.inQuiet({ on: true, from: 1, to: 5 }, T + 15 * H, off), true, '3 AM is quiet from 1 to 5'); eq(R.inQuiet({ on: false, from: 0, to: 23 }, T, off), false, 'switched off');
eq(R.afterQuiet({ on: true, from: 22, to: 8 }, T + 11 * H, off), T + 20 * H, 'quiet ends at 8 AM'); eq(R.afterQuiet({ on: true, from: 22, to: 8 }, T, off), T, 'nothing to wait for');
let b; const say0 = [...says.keys()][0]; eq(R.check(D, P, b, n(say0, { name: 'A' }, 'a'), T, off), 'ok', 'the first one shows'); b = R.count(D, b, n(say0, { name: 'A' }, 'a'), T, off); eq(R.check(D, P, b, n(say0, { name: 'A' }, 'a'), T + 6e4, off), says.get(say0).gapMinutes > 1 ? 'soon' : 'ok', 'the same friend a minute later'); eq(R.check(D, P, b, n(say0, { name: 'B' }, 'b'), T + 6e4, off), 'ok', 'another friend');
for (let i = 0; i < 40; i++) { const m = n(say0, {}, 'x' + i); if (R.check(D, P, b, m, T, off) === 'ok') b = R.count(D, b, m, T, off); } eq(b.n <= P.max && b.by[D.kinds[0].id] <= D.kinds[0].perDay, true, 'never more than the limits'); eq(R.check(D, P, b, n(say0, {}, 'y'), T + 24 * H, off), 'ok', 'a new day starts from zero');
const plan = [{ key: 'a', at: T - H, n: n('egg') }, { key: 'b', at: T - 30 * H, n: n('reward') }, { key: 'c', at: T + H, n: n('event', { event: 'X' }) }]; let r = R.due(D, P, plan, {}, null, T, off); eq(r.show.length, 1, 'only what is due and not too old'); eq(R.due(D, P, plan, r.done, r.book, T + 60e3, off).show.length, 0, 'never twice'); eq(R.due(D, P, plan, {}, null, T + 11 * H, off).show.length, 0, 'waits in quiet hours');
eq(R.summary(D, [n('message', { name: 'A' }, 'a'), n('message', { name: 'B' }, 'b'), n('trade', { name: 'A' }, 'a')]).body, `2 ${says.get('message').count[1]}, 1 ${says.get('trade').count[0]}`, 'the summary'); eq(n('message', { name: 'A', text: 'secret' }, 'a').body.includes('secret'), false, 'no message text unless the player wants it');

if (bad.length) { console.error('Notifications: ' + bad.length + ' problem' + (bad.length > 1 ? 's' : '') + '\n - ' + bad.join('\n - ')); process.exit(1); }
console.log(`Notifications OK: ${D.kinds.length} kinds, ${says.size} notifications, ${checks.length} checked by the sender. Sender ${D.sender.url ? 'switched on' : 'not switched on yet (sender.url is empty)'}.`);
