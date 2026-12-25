/* =====================================================================
   Uni-mons: BUDDY BOND, THE RULES
   Settings and words: js/buddy-data.js. Guide: docs/BUDDY.md. The screen: js/buddy-room.js.

   What it does: counts hearts (care), levels, perks, daily limits, the gift,
   treats in chests, the button on the map and the bond on a Uni's page.

   Save
     u.bond          all the hearts of that Uni (only when it has any), so it follows the Uni through evolving, buddy changes and trades
     u.spot          once you found its favourite spot: which one in BUDDY.spots, counted from 1
     S.bond = { d: day, last: day before that you cared for a buddy, g: day of the last gift, hold: hangs used today,
                free: day of the last free snack, start: 1 after the first visit, best: { bubbles }, t: { uid: today's counts } }
     today's counts  { n: hearts today, hello, feed, pet, play, photo: times done, km, wins: so far } ; forgotten when a new day starts
   Walking and wins are read from the counters the game keeps anyway (S.stats.km and wins), so nothing else has to report them.
   ===================================================================== */
import * as RW from './rewards.js?v=20261225.2244';
import * as ROOM from './buddy-room.js?v=20261225.2244';
import { DEV_TOOLS } from './dev-tools.js?v=20261225.2244';

const D = typeof BUDDY !== 'undefined' ? BUDDY : { on: false, levels: [], care: {}, perks: {}, foods: {}, words: {} };
let X = null;   // from game.js: { S(), SPECIES, save(), toast(), modal(), openSheet(), closeSheet(), sfx(), cry(), nameOf(), stats(), typesOf(), byUid(), pickUni(), resolve(), land(), thumb(), free(), show(view), photo(u) }
const S = () => X?.S?.();
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const on = () => D.on !== false && !!X;
export const isBuddy = (u) => !!u && S()?.buddy === u.uid;
export const buddy = () => (S() ? X.byUid(S().buddy) : null);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const randi = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
/* a line from BUDDY.words, with {name} and the rest filled in; a list gives a random one */
export function say(key, v = {}) {
  const t = key.split('.').reduce((o, k) => o?.[k], D.words), u = v.u || buddy();
  return String((Array.isArray(t) ? pick(t) : t) ?? '').replace(/\{(\w+)\}/g, (m, k) => (k === 'name' && u ? X.nameOf(u) : v[k] ?? m));
}

/* =============================== days =============================== */
const pad = (n) => String(n).padStart(2, '0');
export function today(now = Date.now()) { const d = new Date(now - (D.resetHour || 0) * 3600e3); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
const dayNo = (d) => { const [y, m, n] = String(d).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, n) / 864e5); };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/* the save's buddy part, moved on to today */
function B(s = S()) {
  const b = s.bond = obj(s.bond), d = today(); b.t = obj(b.t); b.best = obj(b.best);
  if (b.d !== d) { b.d = d; b.t = {}; b.hold = 0; }
  return b;
}
const T = (u) => { const b = B(); return b.t[u.uid] || (b.t[u.uid] = { n: 0 }); };

/* =============================== hearts and levels =============================== */
export const hearts = (u) => Math.max(0, Math.floor(+u?.bond || 0));
export function levelFor(n) { let l = 0; D.levels.forEach((x, i) => { if (n >= x.hearts) l = i; }); return l; }
export const level = (u) => levelFor(hearts(u));
export const levelName = (l) => D.levels[l]?.name || '';
export const maxLevel = () => D.levels.length - 1;
/* { l, name, have, from, need, frac, next }: where a Uni is on the way to its next level */
export function progress(u) {
  const have = hearts(u), l = levelFor(have), next = D.levels[l + 1], from = D.levels[l]?.hearts || 0;
  return { l, name: levelName(l), have, from, need: next?.hearts ?? from, next: next?.name || '', frac: next ? (have - from) / (next.hearts - from) : 1 };
}
const perkLevel = (id) => D.levels.findIndex((x) => x.perk === id);
export const has = (id, u = buddy()) => { const l = perkLevel(id); return on() && l >= 0 && !!u && isBuddy(u) && level(u) >= l; };
export const golden = (u) => { const l = perkLevel('golden'); return l >= 0 && level(u) >= l; };

/* how often something counted today, and how often it can */
export const done = (u, kind) => { const t = T(u), c = D.care[kind]; if (!c) return 0; const n = kind === 'walk' ? Math.floor((t.km || 0) / c.km + 1e-6) : kind === 'win' ? Math.floor((t.wins || 0) / c.every) : t[kind] || 0; return Math.min(c.times, n); };
export const left = (u, kind) => Math.max(0, (D.care[kind]?.times || 0) - done(u, kind));
export const heartsToday = (u) => T(u).n || 0;

function earn(u, n) {
  const s = S(), before = level(u), t = T(u); if (!(n > 0)) return { hearts: 0, up: 0 };
  u.bond = hearts(u) + n; t.n = (t.n || 0) + n; B().last = today(); s.stats.buddyHearts = (s.stats.buddyHearts || 0) + n;
  const now = level(u);
  for (let l = before + 1; l <= now; l++) RW.add({ id: `bond|${u.uid}|${l}`, src: 'bond', title: say('levelUp', { u, level: levelName(l).toLowerCase() }), items: X.resolve(D.levels[l].reward || {}) }, s);
  s.stats.buddyBest = Math.max(s.stats.buddyBest || 0, now);
  maybeGift(u); return { hearts: n, up: now > before ? now : 0 };
}
/* the player did something with their buddy. Gives { hearts, up } (up = the new level, or 0). worth: hearts for food */
export function care(kind, u = buddy(), worth) {
  const c = D.care[kind]; if (!on() || !u || !c || !isBuddy(u)) return { hearts: 0, up: 0 };
  const stat = { feed: 'buddyFed', pet: 'buddyPets', play: 'buddyPlays' }[kind]; if (stat) S().stats[stat] = (S().stats[stat] || 0) + 1;
  if (!left(u, kind)) { X.save(); return { hearts: 0, up: 0, over: true }; }
  T(u)[kind] = (T(u)[kind] || 0) + 1; const r = earn(u, worth ?? c.hearts ?? 1); X.save(); refresh(); return r;
}
/* the first visit of the day: a heart, and the ones saved up while you were away */
export function hello(u = buddy()) {
  if (!u || !left(u, 'hello')) return null;
  const last = B().last, gone = last ? Math.max(0, dayNo(today()) - dayNo(last) - 1) : 0, extra = Math.min(D.away?.max || 0, gone * (D.away?.perDay || 0));
  return { ...care('hello', u, (D.care.hello.hearts || 0) + extra), extra };
}
export function foundSpot(u, n = 1) { if (u.spot) return false; u.spot = n; X.save(); return true; }   // n: which one in BUDDY.spots, counted from 1
export function best(game, n) { const b = B().best, was = b[game] || 0; if (n > was) { b[game] = n; X.save(); return was > 0; } return false; }

/* =============================== food =============================== */
export const tasteOf = (u) => D.tastes[X.typesOf(u)?.[0]] || 'sweet';
export const loves = (u, id) => { const t = D.foods[id]?.taste; return t === 'any' || t === tasteOf(u); };
export const foodHearts = (u, id) => (D.foods[id]?.hearts || 1) + (loves(u, id) ? D.lovedBonus || 0 : 0);
/* what's in the bag: the food it loves first, then in the order of BUDDY.foods */
export function food(u) { const s = S(); return Object.keys(D.foods).filter((id) => ITEMS[id] && s.items[id] > 0).map((id, i) => ({ id, n: s.items[id], loved: loves(u, id), hearts: foodHearts(u, id), i })).sort((a, b) => b.loved - a.loved || a.hearts - b.hearts || a.i - b.i); }
/* eats one. null: it's full, or there is none */
export function feed(u, id) {
  const s = S(); if (!(s.items[id] > 0) || !left(u, 'feed')) return null;
  const loved = loves(u, id); s.items[id]--; return { ...care('feed', u, foodHearts(u, id)), loved };
}
const give = (items) => { const s = S(), got = X.resolve(items || {}); for (const [k, n] of Object.entries(got)) if (ITEMS[k]) s.items[k] = (s.items[k] || 0) + n; return got; };
/* the bag of treats on the very first visit, or a snack for an empty bag. Gives the line to say, or '' */
export function snacks(u) {
  const b = B(); if (!b.start) { b.start = 1; give(D.firstVisit); X.save(); return say('firstFood', { u }); }
  if (!food(u).length && b.free !== today() && left(u, 'feed')) { b.free = today(); give(D.emptyBag); X.save(); return say('freeFood', { u }); }
  return '';
}
function randomTreat(land) { const l = Object.entries(D.treats).filter(([id, t]) => ITEMS[id] && t.chest > 0 && (!t.land || t.land === land)); let r = Math.random() * l.reduce((a, [, t]) => a + t.chest, 0); for (const [id, t] of l) { r -= t.chest; if (r <= 0) return id; } return l[0]?.[0]; }
/* game.js openChest: treats join what's in the chest */
export function chestFind(land, got) { if (!on() || Math.random() >= (D.chest?.chance || 0)) return; const id = randomTreat(land); if (id) got[id] = (got[id] || 0) + randi(...D.chest.n); }

/* =============================== the gift =============================== */
export const giftToday = () => (has('gifts', buddy()) ? { today: B().g === today(), wrapped: !!RW.list(['buddy'])[0] } : null);   // for the daily reminder (js/notify.js)
export const giftReady = () => RW.list(['buddy'])[0] || null;                          // the oldest one still wrapped
export const levelReady = () => RW.list(['bond'])[0] || null;
function rollGift(u) {
  const G = D.gift, l = level(u), items = {}, pool = G.finds.filter((f) => ITEMS[f.item] && l >= (f.level || 0)); let n = G.picks[Math.min(l, G.picks.length - 1)] || 0;
  while (n-- > 0 && pool.length) { let r = Math.random() * pool.reduce((a, f) => a + f.weight, 0), k = 0; while (k < pool.length - 1 && (r -= pool[k].weight) > 0) k++; const f = pool.splice(k, 1)[0]; items[f.item] = (items[f.item] || 0) + randi(...f.n); }
  const c = G.treasure?.chance || []; if (Math.random() < (c[Math.min(l, c.length - 1)] || 0)) for (const [k, v] of Object.entries(X.resolve(pick(G.treasure.items)))) items[k] = (items[k] || 0) + v;
  const where = G.places[X.land?.()] && Math.random() < .7 ? G.places[X.land()] : G.places.any;
  return { items, title: G.title.replace('{name}', X.nameOf(u)).replace('{place}', pick(where)) };
}
function maybeGift(u) {
  const b = B(), d = today(); if (!has('gifts', u) || b.g === d || heartsToday(u) < D.gift.needHearts) return false;
  const g = rollGift(u); if (!Object.keys(g.items).length) return false;
  b.g = d; S().stats.buddyGifts = (S().stats.buddyGifts || 0) + 1; RW.add({ id: 'buddy|' + d, src: 'buddy', p: d, secret: 1, ...g }); return true;
}

/* =============================== perks (small on purpose; never in friend battles, leaders or group bosses) =============================== */
/* game.js regen: how fast this Uni gets its HP back */
export const restSpeed = (u) => (has('rest', u) ? D.perks.rest.speed || 1 : 1);
/* game.js doMove: a hit that would knock your buddy out in a wild battle. Gives the line to say when it hangs on */
export function hangOn(u) { const b = S() && B(); if (!has('hangon', u) || (b.hold || 0) >= (D.perks.hangon.perDay || 0)) return ''; b.hold = (b.hold || 0) + 1; return say('hangon', { u }); }
function sniff(u, wins) { for (let i = 0; i < wins; i++) if (has('nose', u) && Math.random() < (D.perks.nose.chance || 0)) { const id = randomTreat(X.land?.()); if (!id) return; S().items[id] = (S().items[id] || 0) + 1; X.toast(say('nose', { u, item: ITEMS[id].name }), 2800); } }

/* =============================== walking and winning together =============================== */
let seen = null;   // the counters when we last looked
export function tick() {
  const s = S(); if (!on() || !s) return; const now = { km: +s.stats?.km || 0, wins: +s.stats?.wins || 0, photos: +s.stats?.photos || 0 }, was = seen; seen = now; mapButton();
  const u = buddy(); if (!was || !u) return;
  const km = now.km - was.km, wins = now.wins - was.wins, photos = now.photos - was.photos; if (!(km > 0) && !(wins > 0) && !(photos > 0)) return;
  let got = 0, up = 0; const t = T(u), plus = (r) => { got += r.hearts; up = r.up || up; };
  if (km > 0 && km < 5) { const a = done(u, 'walk'); t.km = Math.round(((t.km || 0) + km) * 1000) / 1000; for (let i = done(u, 'walk') - a; i > 0; i--) plus(earn(u, D.care.walk.hearts)); }
  if (wins > 0) { const a = done(u, 'win'); t.wins = (t.wins || 0) + wins; for (let i = done(u, 'win') - a; i > 0; i--) plus(earn(u, D.care.win.hearts)); sniff(u, Math.min(3, wins)); }
  if (photos > 0) plus(care('photo', u));
  if (got) { X.save(); X.burst?.(got); refresh(); }
}

/* =============================== the map =============================== */
/* what the map needs to know about your buddy (scenes.js, js/buddy-mark.js) */
export function mapLook(u) { return on() && u ? { mark: D.map.mark !== false && (giftReady() || levelReady()) ? 'gift' : '', golden: golden(u) } : {}; }
let drawn = '';
/* the round button: your buddy's face, a ring that fills up to the next level, and its level */
function mapButton() {
  if (typeof document === 'undefined') return; let b = document.getElementById('budBtn'); const u = buddy(), show = on() && D.mapButton !== false && !!u && X.mapFree?.() !== false;
  if (!show) { b?.classList.add('hidden'); return; }
  if (!b) { css(); b = document.createElement('button'); b.id = 'budBtn'; b.type = 'button'; b.onclick = () => open(); const at = document.getElementById('permCard'); at ? at.before(b) : document.body.append(b); drawn = ''; try { dispatchEvent(new Event('resize')); } catch (e) { /* placed with the next check (js/hud.js) */ } }
  b.classList.remove('hidden'); const p = progress(u), gift = !!(giftReady() || levelReady()), key = [u.sid, u.shiny, p.have, gift].join(); if (key === drawn) return; drawn = key;
  b.classList.toggle('gift', gift); b.style.setProperty('--p', Math.round(p.frac * 100) + '%'); b.style.setProperty('--h', golden(u) ? D.room.heartGold : D.room.heart);
  b.title = say('playWith', { u }); b.setAttribute('aria-label', gift ? say('menuGift', { u }) : b.title);
  b.innerHTML = `<span class="in"><img alt="" src="${X.thumb(u.sid, u.shiny)}"></span><span class="lv">${heart()}<b>${p.l}</b></span>${gift ? '<span class="gf">🎁</span>' : ''}`;
}
export const heart = (cls = '') => `<svg class="bdH ${cls}" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.500C-4 10.500 3 .8 8.300 2 10.600 2.500 12 5 12 5S13.400 2.500 15.700 2C21 .8 28 10.500 12 20.500Z"/></svg>`;
/* the row of level hearts: full, the one filling up, and empty ones */
export function heartRow(u) { const p = progress(u); css(); return `<span class="bdHearts${golden(u) ? ' gold' : ''}" role="img" aria-label="Bond level ${p.l} of ${maxLevel()}">${D.levels.slice(1).map((x, i) => `<i style="--f:${i < p.l ? 100 : i === p.l ? Math.round(p.frac * 100) : 0}%">${heart()}${heart('f')}</i>`).join('')}</span>`; }

/* =============================== other menus =============================== */
export function menuRow() {
  if (!on()) return ''; const u = buddy(); if (!u) return ''; css(); const p = progress(u);
  return `<div class="row" id="budRow" style="cursor:pointer"><div class="sprite"><img alt="" style="width:100%" src="${X.thumb(u.sid, u.shiny)}"></div><div class="info"><div class="name">${esc(X.nameOf(u))} ${heartRow(u)}</div><div class="sub">${esc(p.name)} · ${esc(say(giftReady() ? 'menuGift' : 'menu', { u }))}</div></div>${RW.tag(['buddy', 'bond'])}</div>`;
}
export function wireMenu(body) { body.querySelector('#budRow')?.addEventListener('click', () => open()); }
/* on a Uni's stats page (js/unibox.js): its hearts, and the way to the buddy screen */
export function uniBlock(u) {
  if (!on() || (!hearts(u) && !isBuddy(u))) return ''; css(); const p = progress(u);
  return `<div class="bdBlock">${heartRow(u)}<div class="sub"><b>${esc(p.name)}</b> · ${esc(p.next ? say('toNext', { have: p.have, need: p.need }) : say('max', { have: p.have }))}</div>${isBuddy(u) ? `<button type="button" class="btn gold" id="bdPlay">${esc(say('playWith', { u }))}</button>` : ''}</div>`;
}
export function wireUni(body) { const b = body.querySelector('#bdPlay'); if (b) b.onclick = () => open(); }
export const releaseNote = (u) => (on() && hearts(u) ? ' ' + say('release', { u, n: hearts(u) }) : '');

/* =============================== the screen =============================== */
export function open(tab) {
  if (!on()) return; const u = buddy(); if (!u) return X.toast(D.words.noBuddy, 2400);
  if (!X.free()) return; X.closeSheet(); ROOM.open(u, tab);
}
/* the Bag's Feed button */
export function feedFromBag(id) { if (!on() || !buddy()) return; open('feed'); if (ROOM.isOpen()) ROOM.feedNow(id); }
export const isOpen = () => ROOM.isOpen();
export const attach = () => ROOM.attach();
export const frame = (dt, raw) => ROOM.frame(dt, raw);
/* AR photo mode: the Pet button (js/photo.js). Gives the line to show */
export function petInPhoto(u) { const r = care('pet', u); return r.hearts ? D.words.arPet[1].replace('{n}', r.hearts) : D.words.arPet[0].replace('{name}', X.nameOf(u)); }
function refresh() { drawn = ''; mapButton(); ROOM.redraw(); }

/* =============================== saves and trades =============================== */
export function repair(s) {
  if (!s) return; s.stats = obj(s.stats);
  for (const u of s.unis || []) { if (u.bond != null) { const n = Math.floor(+u.bond); if (n > 0) u.bond = Math.min(99999, n); else delete u.bond; } if (u.spot != null && !(Number.isInteger(u.spot) && u.spot > 0 && u.spot < 20)) delete u.spot; }
  if (s.bond != null) { const b = s.bond = obj(s.bond), ids = new Set((s.unis || []).map((u) => u.uid)); b.t = obj(b.t); for (const k of Object.keys(b.t)) if (!ids.has(k) || typeof b.t[k] !== 'object') delete b.t[k]; b.best = obj(b.best); }
  seen = null;
}
/* trades: the hearts travel along (one more key, at most 12 in all: firestore.rules) */
export const pack = (u) => (hearts(u) ? { bond: hearts(u) } : {});
export function unpack(u, t) { const n = Math.floor(+t?.bond); if (n > 0) u.bond = Math.min(n, 99999); return u; }

export function init(ctx) {
  X = ctx; seen = null; if (!on()) return; css();
  ROOM.init({ ...ctx, D, say, esc, heart, heartRow, progress, level, levelName, hearts, care, hello, foundSpot, best, tasteOf, loves, food, feed, snacks, left, done, heartsToday, giftReady, levelReady, golden, buddy, isBuddy, RW, perkLevel, open });
  const live = (p) => p === today(), show = () => open(), redraw = () => { drawn = ''; mapButton(); ROOM.redraw(); };
  RW.source('buddy', { open: show, live, redraw }); RW.source('bond', { open: show });
  mapButton();
}
export const _test = { B, T, earn, rollGift, maybeGift, dayNo, setSeen: (v) => { seen = v; } };

/* =============================== dev tools =============================== */
DEV_TOOLS.push(
  { label: 'Buddy: +10 hearts', run: (api) => { const u = buddy(); if (!u) return; const r = earn(u, 10); X.save(); refresh(); api.toast(`${X.nameOf(u)}: ${hearts(u)} hearts${r.up ? ', ' + levelName(r.up) : ''}`); } },
  { label: 'Buddy: new day', run: (api) => { const b = B(); b.t = {}; b.hold = 0; b.g = ''; b.free = ''; S().claims.got = (S().claims.got || []).filter((x) => x !== 'buddy|' + today()); X.save(); refresh(); api.toast('Buddy limits and gift are fresh again'); } },
  { label: 'Buddy: clear its hearts', run: (api) => { const u = buddy(); if (!u) return; delete u.bond; delete u.spot; X.save(); refresh(); api.toast(`${X.nameOf(u)} starts from 0`); } },
  { label: 'Buddy: 5 of every food', run: (api) => { for (const id of Object.keys(D.foods || {})) if (ITEMS[id]) api.addItem(id, 5); api.toast('Added food'); } },
);

/* =============================== styles (the screen has its own in js/buddy-room.js) =============================== */
function css() {
  if (typeof document === 'undefined' || document.getElementById('bdCss')) return; const st = document.createElement('style'); st.id = 'bdCss';
  st.textContent = `#budBtn{position:absolute;left:12px;bottom:calc(env(safe-area-inset-bottom) + 92px);z-index:21;width:58px;height:58px;border-radius:50%;border:2.5px solid var(--mb-line);padding:0;background:conic-gradient(var(--h,#ff5a8a) var(--p,0%),color-mix(in srgb,var(--h,#ff5a8a) 24%,var(--mb-fill)) 0);box-shadow:0 0 0 1.5px var(--mb-halo),0 3px 0 var(--mb-drop),0 4.5px 0 1.5px var(--mb-halo)}
#budBtn .in{position:absolute;inset:4px;border-radius:50%;background:var(--mb-fill);display:grid;place-items:center;overflow:hidden}#budBtn img{width:42px;height:42px;display:block}
#budBtn .lv{position:absolute;right:-7px;bottom:-6px;width:27px;height:25px}#budBtn .lv .bdH{position:absolute;inset:0;width:100%;height:100%;fill:var(--h,#ff5a8a);stroke:#1e1a24;stroke-width:2}#budBtn .lv b{position:absolute;inset:0;display:grid;place-items:center;font-size:12px;line-height:1;color:#1e1a24;padding-bottom:3px}
#budBtn .gf{position:absolute;left:-8px;top:-12px;font-size:23px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5));animation:bdBob 1.1s ease-in-out infinite}@keyframes bdBob{50%{transform:translateY(-4px) rotate(8deg)}}
.bdHearts{display:inline-flex;gap:2px;vertical-align:middle}.bdHearts i{position:relative;display:block;width:var(--hs,16px);height:calc(var(--hs,16px)*.92)}.bdHearts .bdH{position:absolute;inset:0;width:100%;height:100%;fill:color-mix(in srgb,var(--txt) 14%,transparent);stroke:color-mix(in srgb,var(--txt) 55%,transparent);stroke-width:1.8}.bdHearts .f{fill:#ff5a8a;stroke:#1e1a24;clip-path:inset(calc(100% - var(--f)) 0 0 0)}.bdHearts.gold .f{fill:#ffc93a}
.bdBlock{--hs:22px;margin:8px auto 4px;padding:8px 12px 10px;border-radius:14px;background:var(--panel2);display:inline-flex;flex-direction:column;align-items:center;gap:4px}
@media (prefers-reduced-motion:reduce){#budBtn .gf{animation:none}}`; document.head.append(st);
}
