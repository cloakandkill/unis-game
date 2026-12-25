/* =====================================================================
   Uni-mons: LINE MODE, the part that is always loaded (small on purpose)
   ---------------------------------------------------------------------
   Keeps today's line (stars, stops, prizes, visitors), the button on the
   map, the offer to play when you stand still, and the check for walking.
   The screen with the games is js/line-play.js: it's fetched the first
   time it's needed. All settings and words: LINE in js/line-data.js.
   Guide: docs/LINE-MODE.md
     Save: S.line = { v: 1, day, stars, park, n, visits: [...], best: { game: score }, how: { game: 1 }, last, turn, meet }
       day    the day these stars belong to      park   1 once you've been in the park that day
       n      rounds played today                visits the Unis waiting for you: { id, sid, lvl, shiny, land, left (throws) }
       meet   the visit you're catching now (so closing the game half way can't refill its throws)
   ===================================================================== */
import * as RW from './rewards.js?v=20261225.0651';
import * as AMU from './amulets.js?v=20261225.0651';
import * as EVO from './evolve.js?v=20261225.0651';

const D = typeof LINE !== 'undefined' ? LINE : { on: false, stops: [], parkStops: [], games: [], text: {}, look: {}, nudge: {}, visits: {}, button: {} };
export const T = D.text;
export const on = () => D.on !== false && games().length > 0;
export const games = () => D.games.filter((g) => g.on !== false);
let X = null, PLAY = null, loading = null, tries = 0, reopen = false;
const S = () => X?.S?.();
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = (v) => Math.max(0, Math.floor(+v) || 0);
export const fill = (t, o) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
const SP = (id) => X?.SPECIES?.[id] || (typeof ALL_UNIS !== 'undefined' ? ALL_UNIS.find((u) => u.id === id) : null);
export const today = () => { const d = new Date(Date.now() - (D.resetHour || 0) * 3600e3), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

/* =============================== the save =============================== */
export function repair(s) {
  const l = s.line = obj(s.line); l.v = 1; l.day = String(l.day || ''); l.stars = num(l.stars); l.n = num(l.n); l.turn = num(l.turn); l.park = l.park ? 1 : 0;
  l.best = Object.fromEntries(Object.entries(obj(l.best)).map(([k, v]) => [k, num(v)])); l.how = obj(l.how);
  l.visits = (Array.isArray(l.visits) ? l.visits : []).filter((v) => v && SP(v.sid) && LANDS[v.land]).map((v) => ({ ...v, id: String(v.id), lvl: Math.max(1, num(v.lvl)), left: num(v.left) }));
  if (l.meet) {   // the game was closed during a catch: what was left then counts
    const v = l.visits.find((q) => q.id === l.meet); if (v) { v.left = Math.min(v.left, num(s.items?.coin_summit)); if (!v.left || (s.unis || []).some((u) => u.lv === v.id)) l.visits = l.visits.filter((q) => q !== v); }
    delete l.meet; if (s.items) s.items.coin_summit = 0;
  }
  return l;
}
/* today's line; a new day starts a new one (visitors stay until you've met them) */
export function state() {
  const s = S(); if (!s) return null; const l = s.line?.v ? s.line : repair(s), d = today();
  if (l.day !== d) { l.day = d; l.stars = 0; l.n = 0; l.park = 0; }
  if (!l.park && X.inPark?.()) { l.park = 1; }
  return l;
}
/* the stops of today's line, in order */
export const stops = (l = state()) => [...D.stops, ...(l?.park ? D.parkStops : [])].sort((a, b) => a.at - b.at);
export const goal = (l) => stops(l).at(-1)?.at || 0;
export const starsFor = (def, score) => def.stars.filter((n) => score >= n).length;

/* =============================== a round is over =============================== */
/* -> { stars, gained, before, after, best, newBest, reached: [stops], n } */
export function finish(id, score) {
  const s = S(), l = state(), def = D.games.find((g) => g.id === id), stars = starsFor(def, score), all = stops(l), before = l.stars, end = goal(l), was = l.best[id] || 0;
  l.stars = Math.max(before, Math.min(end, before + stars)); l.n++; l.last = id; if (score > was) l.best[id] = score;
  s.stats.lineRounds = (s.stats.lineRounds || 0) + 1; s.stats.lineStars = (s.stats.lineStars || 0) + stars;
  const reached = all.filter((p) => p.at > before && p.at <= l.stars);
  for (const p of reached) {
    if (p.gift) RW.add({ id: `line|${l.day}|${p.at}`, src: 'line', p: l.day, title: fill(T.giftTitle, { n: p.at }), items: AMU.resolve(p.gift) }, s);
    if (p.visit) { const v = newVisit(def.land, l); if (v) l.visits.push(v); }
  }
  still.nudged = Date.now(); X.save(); button();
  return { stars, gained: l.stars - before, before, after: l.stars, best: Math.max(was, score), newBest: score > was && was > 0, reached, n: l.n };
}
/* the Uni that comes along: a line-only one of that land. With more than one for a land they take turns */
function newVisit(land, l) {
  const all = typeof LINE_UNIS !== 'undefined' ? LINE_UNIS : [], here = all.filter((u) => u.land === land), list = here.length ? here : all; if (!list.length) return null;
  const V = D.visits || {}, u = list[l.turn % list.length], lvl = Math.max(2, Math.min(100, X.avgLevel() + (V.levelOver || 0))); l.turn++;
  const line = EVO.lineOf(u.id), want = Math.min(V.minStage || 0, line.length - 1), got = EVO.wildForm(u.id, lvl), sid = EVO.stageOf(got) >= want ? got : line[want].id;
  return { id: `${l.day}|${l.turn}|${Math.random().toString(36).slice(2, 7)}`, sid, lvl, shiny: X.rollShiny(V.shinyBoost ?? 1), land: SP(u.id).land, left: V.throws || 5 };
}
/* =============================== meeting a visitor =============================== */
export function meet(id) {
  const s = S(), l = state(), v = l.visits.find((q) => q.id === id) || l.visits[0]; if (!v) return false;
  if (X.busy()) { X.toast(T.busy); return false; }
  close(); l.meet = v.id;
  const ok = X.startVisit(v, fill(T.intro, { name: SP(v.sid).name }), ({ caught, left }) => {
    delete l.meet; v.left = left; if (caught) s.stats.lineVisits = (s.stats.lineVisits || 0) + 1;
    if (caught || left <= 0) l.visits = l.visits.filter((q) => q !== v);
    reopen = true; button();
  });
  if (!ok) { delete l.meet; open(); } return ok;
}
export const awayText = (sid) => fill(T.away, { name: SP(sid)?.name || '' });

/* =============================== the screen =============================== */
export const isOpen = () => !!PLAY?.isOpen();
/* the screen covers the whole map, so the map needn't be drawn */
export const covers = () => isOpen();
export function load() {
  if (PLAY) return Promise.resolve(PLAY);
  if (!loading) loading = (tries++ ? import(`./line-play.js?v=${window.EPIC_BUILD || 'dev'}&t=${tries}`) : import('./line-play.js?v=20261225.0651')).then((m) => { PLAY = m; m.init(API); return m; }).catch((e) => { loading = null; throw e; });
  return loading;
}
let waiting = false;
export async function open(o = {}) {
  if (!on() || !S() || waiting) return; if (X.busy()) return X.toast(T.busy);
  hideNudge(); still.nudged = Date.now(); reopen = false;
  if (!PLAY) { waiting = true; const slow = setTimeout(() => X.toast(T.loading), 500); try { await load(); } catch (e) { X.toast(T.failed, 3600); return; } finally { clearTimeout(slow); waiting = false; } }
  X.closeSheet(); X.sfx('tap'); state(); PLAY.open(o);
}
export const close = () => PLAY?.close();
/* the minigames' own files */
let GAMES = null, gamesLoading = null, gTries = 0;
export function loadGames() {
  if (GAMES) return Promise.resolve(GAMES);
  if (!gamesLoading) { gTries++; const v = `?v=${window.EPIC_BUILD || 'dev'}${gTries > 1 ? '&t=' + gTries : ''}`; gamesLoading = Promise.all(games().map((g) => import(`./line-${g.id}.js${v}`).then((m) => [g.id, m]))).then((l) => (GAMES = Object.fromEntries(l))).catch((e) => { gamesLoading = null; throw e; }); }
  return gamesLoading;
}

/* =============================== walking and standing still (from every GPS fix) =============================== */
const FIX = [], still = { at: 0, lat: 0, lon: 0, nudged: 0 }; let walkSince = 0, walkAt = 0;
const metres = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371000; };
export function onGps(p) {
  const c = p?.coords, L = D.look || {}, N = D.nudge || {}; if (!c || !(c.accuracy <= 65)) return;
  const f = { lat: c.latitude, lon: c.longitude, t: Date.now(), acc: c.accuracy };
  FIX.push(f); while (FIX.length > 1 && f.t - FIX[0].t > 12000) FIX.shift();
  // the phone's own speed when it gives one, else how far you got in the last seconds (more than the GPS wobble)
  const a = FIX[0], d = metres(a, f), dt = (f.t - a.t) / 1000, own = Number.isFinite(c.speed), v = own ? c.speed : dt > 5 && d > Math.max(8, f.acc * .7) ? d / dt : 0;
  if (v >= (L.walkSpeed ?? .8)) { walkSince = walkSince || (own ? f.t : a.t); if (f.t - walkSince >= (L.walkSeconds ?? 4) * 1000) walkAt = f.t; } else walkSince = 0;
  if (!still.at || metres(still, f) > (N.withinMetres ?? 45) + Math.min(30, f.acc * .5)) Object.assign(still, { at: f.t, lat: f.lat, lon: f.lon });
}
export const walking = () => (D.look?.pauseWhenWalking !== false && Date.now() - walkAt < 3000);

/* =============================== the button on the map, the offer, the Menu row =============================== */
const POSTS = '<svg viewBox="0 0 40 32" width="36" height="29" aria-hidden="true"><path d="M8 11.500q12 13 24 0" fill="none" stroke="var(--mb-ico,#1e1a24)" stroke-width="7" stroke-linecap="round"/><path d="M8 11.500q12 13 24 0" fill="none" stroke="#e8483a" stroke-width="3.6" stroke-linecap="round"/><g fill="#ffd23a" stroke="var(--mb-ico,#1e1a24)" stroke-width="2.2" stroke-linejoin="round"><path d="M6 10h4v16H6zM30 10h4v16h-4z"/><circle cx="8" cy="8" r="3.6"/><circle cx="32" cy="8" r="3.6"/><path d="M3 26h10v3.500H3zM27 26h10v3.500H27z"/></g></svg>';
export const todo = () => { const l = state(); return l ? l.visits.length + RW.count(['line']) : 0; };
export function button() {
  const b = document.getElementById('lineBtn'); if (!b || !S()) return;
  const show = on() && D.button?.on !== false && !X.quiet?.(); b.classList.toggle('hidden', !show); if (!show) return hideNudge();
  if (!b.firstChild) { b.innerHTML = `${POSTS}<span></span><i class="mark hidden"></i>`; b.querySelector('span').textContent = D.button.label || 'Line'; b.setAttribute('aria-label', D.name); b.onclick = () => open(); }
  const n = todo(), m = b.querySelector('.mark'); m.classList.toggle('hidden', !n); if (m.textContent !== String(n || '')) m.textContent = n || '';
}
let bubble = null;
function hideNudge() { bubble?.remove(); bubble = null; }
function nudge() {
  const N = D.nudge || {}, b = document.getElementById('lineBtn'), l = state(); if (N.on === false || bubble || !b || b.classList.contains('hidden') || !X.idle()) return;
  const now = Date.now(); if (!still.at || now - still.at < (N.minutes ?? 3) * 60e3 || now - (FIX.at(-1)?.t || 0) > 60e3 || now - still.nudged < (N.everyMinutes ?? 25) * 60e3) return;
  if (N.parkOnly !== false && !X.inPark()) return; if (l.stars >= goal(l)) return;
  still.nudged = now; bubble = document.createElement('button'); bubble.id = 'lineNudge'; bubble.type = 'button'; bubble.textContent = T.nudge; bubble.onclick = () => open(); b.after(bubble);
  const r = b.getBoundingClientRect(), app = b.offsetParent?.getBoundingClientRect() || { left: 0, bottom: innerHeight }; bubble.style.left = `${r.right - app.left + 10}px`; bubble.style.bottom = `${app.bottom - r.bottom + 6}px`;
  setTimeout(hideNudge, (N.seconds ?? 12) * 1000); load().then(loadGames).catch(() => {});   // most lines have a weak signal: fetch the games now
}
export function menuRow() {
  if (!on()) return ''; const l = state(), n = todo();
  return `<div class="row" id="goLine" style="cursor:pointer"><span style="flex:none">${POSTS}</span><div class="info"><div class="name">${D.name}${n ? ` <span class="rwTag">${n}</span>` : ''}</div><div class="sub">${T.menu} ${fill(T.stars, { n: l.stars, all: goal(l) })}.</div></div></div>`;
}
export function wireMenu(body) { body.querySelector('#goLine')?.addEventListener('click', () => open()); }

/* twice a second, from game.js */
export function tick() {
  if (!S() || !on()) return; button();
  if (bubble && !X.idle()) hideNudge();
  if (isOpen()) return;
  if (reopen && X.idle()) { reopen = false; open({ back: true }); return; }
  nudge();
}
/* js/evolve.js, js/unidex.js, game.js: words about line-only Unis */
export const isLine = (sp) => sp?.only === 'line';
export const breedBlock = (sp) => (isLine(sp) ? T.noBreed : '');
/* dev tools */
export function devStars(n) { const l = state(); l.stars = Math.max(0, Math.min(goal(l), n == null ? 0 : l.stars + n)); X.save(); PLAY?.refresh?.(); }
export function devVisit(land) { const l = state(), v = newVisit(land || Object.keys(LANDS)[Math.floor(Math.random() * 5)], l); if (v) l.visits.push(v); X.save(); button(); return v; }
export function devPark() { const l = state(); l.park = l.park ? 0 : 1; X.save(); PLAY?.refresh?.(); return l.park; }

const API = { D, T, X: () => X, S, state, stops, goal, starsFor, finish, meet, games, loadGames, walking, close, fill, SP, today, button, itemsText: RW.itemsText };
export function init(ctx) {
  X = ctx; state(); RW.source('line', { open: () => open(), redraw: () => PLAY?.refresh?.(), live: (p) => p === today() }); button();
}
export const _test = { still, FIX, newVisit, API };
