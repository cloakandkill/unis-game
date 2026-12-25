/* =====================================================================
   Uni-mons — RANKED BATTLES: ranks, matching, the weekly ladder
   =====================================================================
   Settings and words: js/ranked-data.js · guide: docs/RANKED.md · preview: ranked.html
   Rules for the shared part: ranked/ and rankq/ in firestore.rules

   The battle itself is js/pvp.js (the same engine and screen as friend battles). This file decides who
   you battle, what it's worth, and what happens afterwards.

   Points can't be dodged or doubled: starting a battle first puts the points of a loss aside (o, the "open
   battle", in ranked/{uid}). Finishing it gives them back plus the win, once. Someone who closes the game
   in the middle has simply already paid.

   Online: ranked/{uid} = { n, f, look, ta: saved team, va: game version, wk: week * 100000 + points,
     wp: the same for the last week played before this one, w: wins, m: battles this week,
     dk: day * 100 + battles today, vs: { opponent: battles today },
     o: null or { i: battle id, k: 's' saved team | 'l' live, f: opponent, p: points before, t: server time }, at }
   rankq/{uid} = { n, f, p, at }: "I'm looking for an opponent" (counts for 90 seconds)

   Save: S.rank (see repair). The server's points win over the phone's.
   ===================================================================== */
import { RANKED as D } from './ranked-data.js?v=20261225.0702';
import * as PVP from './pvp.js?v=20261225.0702';
import { SPECIES, lineOf, tierIx, stepOf, rankName, carry, gainFor, lossFor, rankedMoves, rankedStats } from './ranked-math.js?v=20261225.0702';   // ranks, points and evened-out strength
export { tierIx, stepOf, rankName, carry, gainFor, lossFor, rankedStats };
import * as AI from './ranked-ai.js?v=20261225.0702';
import * as FAC from './factions.js?v=20261225.0702';   // the same days and weeks as the faction race
import { FACTIONS } from './factions-data.js?v=20261225.0702';
import * as RW from './rewards.js?v=20261225.0702';
import * as OUT from './outfits.js?v=20261225.0702';
import * as EV from './events.js?v=20261225.0702';

const W = D.words, K = 1e5, esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, o = {}) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => (Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
let X = null;   // from game.js: { S(), save(), toast(), modal(), openSheet(), closeSheet(), sfx(), idle(), db(), uid(), local(), inBattle(), stats(), typesOf(), cleanTypes(), power(), pickUni(), giveXP(), blocked(uid) }
const S = () => X?.S?.();
const now = () => EV.now(), week = () => FAC.weekNo(), day = () => FAC.dayNo();
const weekEnd = (w) => ((w * 7 + 3) + 1) * 864e5 + FACTIONS.startHourUTC * 36e5, dayEnd = (d) => (d + 1) * 864e5 + FACTIONS.startHourUTC * 36e5;
function timeText(ms) { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h} h ${m % 60} min` : `${m} min`; }

/* =============================== ranks and points (pure) =============================== */
const last = D.tiers.length - 1;
export const pointsNow = (srv, w = week()) => (!srv ? 0 : Math.floor(srv.wk / K) === w ? srv.wk % K : carry(srv.wk % K));
const today = (srv, d = day()) => (srv && Math.floor(srv.dk / 100) === d ? { n: srv.dk % 100, vs: srv.vs || {} } : { n: 0, vs: {} });
/* what a battle against this opponent is worth right now: { mult, win, lose, p }, mult 0 = just for fun */
export function worth(srv, foe, live) {
  const t = today(srv), p = pointsNow(srv), mult = t.n >= D.perDay ? 0 : D.again[t.vs[foe.id] || 0] || 0;
  return { mult, p, win: mult ? gainFor(p, foe.p, live, mult) : 0, lose: mult ? lossFor(p, mult) : 0, times: t.vs[foe.id] || 0 };
}
/* the write that starts a battle: the points of a loss go aside. me: { n, f, look, ta, va } */
export function beginDoc(srv, me, foe, kind, id, stamp) {
  const w = week(), d = day(), same = srv && Math.floor(srv.wk / K) === w, t = today(srv, d), v = worth(srv, foe, kind === 'l');
  return { ...me, wk: w * K + v.p - v.lose, wp: same ? srv.wp : srv ? srv.wk : 0, w: same ? srv.w : 0, m: (same ? srv.m : 0) + 1,
    dk: d * 100 + t.n + 1, vs: { ...t.vs, [foe.id]: (t.vs[foe.id] || 0) + 1 }, o: { i: id, k: kind, f: foe.id, p: v.p, t: stamp }, at: stamp };
}
/* the write that ends it. res: win, loss, draw, none */
export function finishDoc(srv, res, gain, stamp) {
  const w = Math.floor(srv.wk / K), p = res === 'win' ? srv.o.p + gain : res === 'loss' ? srv.wk % K : srv.o.p;
  return { ...srv, wk: w * K + p, w: srv.w + (res === 'win' ? 1 : 0), o: null, at: stamp };
}

/* =============================== the save =============================== */
export function repair(s) {
  const r = s.rank = obj(s.rank); r.v = 1;
  r.team = (Array.isArray(r.team) ? r.team : []).filter((x) => typeof x === 'string').slice(0, D.fair.team);
  for (const k of ['wk', 'p', 'bp', 'w', 'm', 'peak', 'tw', 'tm', 'streak', 'best', 'first']) r[k] = num(r[k]);   // week, points, best points this week, wins, battles, highest rank ever, all wins, all battles, wins in a row...
  r.hist = (Array.isArray(r.hist) ? r.hist : []).filter((h) => h && h.n).slice(0, 12);
  for (const k of ['run', 'wait', 'prev']) if (!r[k] || typeof r[k] !== 'object') r[k] = null;   // the battle going on, a result still to be sent, last week
  if (!r.wk) r.wk = week(); return r;
}
/* the points to show: before the battle while one is going on, and the new ones while a result is on its way */
export const shownPoints = () => { const r = P(); return r.run?.rated ? r.run.p0 : r.wait ? r.wait.p : N.srv ? pointsNow(N.srv) : r.p; };
const P = () => { const s = S(); return s ? (s.rank?.v ? s.rank : repair(s)) : null; };
/* a new week: last week is put aside for its prizes, and the climb starts one rank lower */
function roll(r) {
  const w = week(); if (r.wk >= w) return false;
  r.peak = Math.max(r.peak, r.tm ? tierIx(r.bp) : 0); if (r.m) r.prev = { wk: r.wk, bp: r.bp, p: r.p, m: r.m, w: r.w };
  r.wk = w; r.p = r.bp = carry(r.p); r.w = r.m = 0; return true;
}
/* the server's points are the real ones */
function mirror(srv) {
  const r = P(); if (!r || !srv) return; roll(r); const w = Math.floor(srv.wk / K);
  if (w === r.wk) { r.p = srv.wk % K; r.w = srv.w; r.m = srv.m; } else if (w < r.wk && !r.m) r.p = pointsNow(srv);
  r.bp = Math.max(r.bp, r.p, w === r.wk && srv.o ? srv.o.p : 0);
}

/* =============================== your team =============================== */
const F = D.fair;
const snap = (u) => ({ ...PVP.snapFor(u), lvl: F.level, moves: rankedMoves(u) });
const why = (u) => (PVP.checkTeam([{ ...snap(u), lvl: 100 }], X.cleanTypes) ? 'bad' : '');
export function teamUnis() {   // the picked ones that are still there, filled up with your own team and then your strongest
  const s = S(), r = P(), out = [], add = (u) => { if (u && out.length < F.team && !out.includes(u) && !(F.oneOfALine && out.some((x) => lineOf(x.sid) === lineOf(u.sid))) && !why(u)) out.push(u); };
  r.team.forEach((id) => add(s.unis.find((u) => u.uid === id))); s.party.forEach((id) => add(s.unis.find((u) => u.uid === id)));
  if (out.length < F.team) [...s.unis].sort((a, b) => b.lvl - a.lvl).forEach(add); return out;
}
/* '' when a team is fine for ranked. An opponent's team goes through this too */
export function checkRanked(t) {
  if (!Array.isArray(t) || t.length !== F.team) return 'team size';
  if (t.some((u) => u?.lvl !== F.level)) return 'level';
  if (F.oneOfALine && new Set(t.map((u) => lineOf(u.sid))).size !== t.length) return 'same line twice';
  return PVP.checkTeam(t.map((u) => ({ ...u, lvl: 100 })), X.cleanTypes);   // moves from above the ranked level are fine
}
let RULES = null; const rules = () => RULES || (RULES = PVP.rulesFrom(rankedStats, (u) => u.types || SPECIES()[u.sid].types));
let VER = null; export const version = () => VER || (VER = PVP.fnv(PVP.dataVersion() + JSON.stringify([F.level, F.evenOut, F.total, F.team])).toString(16));

/* =============================== the arena crew =============================== */
export function crewFoe(c, d = day()) {
  const r = EV.prng(EV.hash32(`crew|${c.id}|${d}`)), ids = c.team.map((b) => (c.form && SPECIES()[`${b}_${c.form}`] ? `${b}_${c.form}` : b)).filter((x) => SPECIES()[x]).map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, F.team).map((x) => x[1]);
  return { id: 'npc_' + c.id, n: c.name, f: c.land, look: c.look, p: c.points, crew: true, ta: ids.map((sid) => { const u = { sid, lvl: 1, moves: [] }; return { sid, lvl: F.level, moves: rankedMoves(u), types: null, shiny: false, nick: '' }; }) };
}

/* =============================== online =============================== */
const N = { srv: undefined, uid: null, state: 'load', until: 0, busy: null, cache: {}, tryAt: 0, fails: 0, own: new Set() };
const denied = (e) => /permission.denied/.test(String(e?.code || '').replace('_', '-'));
const live = (r) => { if (r.metadata?.fromCache) throw { code: 'offline' }; return r; };   // the phone's own copy can be old
function online() { const db = X?.db?.(), uid = X?.uid?.(); if (uid !== N.uid) { N.uid = uid; N.srv = undefined; N.state = 'load'; N.until = 0; N.cache = {}; } return db && uid ? db : null; }
/* 'ok', 'soon' (the rules aren't in yet), 'local' (not signed in), 'offline' or 'load' */
export async function connect(force) {
  const db = online(); if (!db) return (N.state = 'local'); if (N.state === 'local') N.state = 'load';
  if (N.srv !== undefined && !force) return (N.state = 'ok'); if (N.until > Date.now() && !(force && N.state !== 'soon')) return N.state;
  if (N.busy) return N.busy;
  N.busy = (async () => {
    try { const d = live(await db.doc('ranked/' + N.uid).get()); N.srv = d.exists ? d.data() : null; N.state = 'ok'; mirror(N.srv); X.save(); }
    catch (e) { N.state = denied(e) ? 'soon' : 'offline'; N.until = Date.now() + (denied(e) ? 10 * 6e4 : 2e4); }
    N.busy = null; redraw(); return N.state;
  })(); return N.busy;
}
async function write(doc) { const db = online(); if (!db) throw { code: 'offline' }; await timed(db.doc('ranked/' + N.uid).set(doc)); N.srv = { ...doc, at: Date.now(), o: doc.o ? { ...doc.o, t: Date.now() } : null }; mirror(N.srv); }
const timed = (p, ms = 12000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'offline' }), ms))]);   // with no signal a write waits forever
const me = () => { const s = S(); return { n: String(s.name || 'Explorer').slice(0, 14) || 'Explorer', f: s.faction, look: OUT.publicLook(), ta: teamUnis().map(snap), va: version() }; };
/* put the stake aside. true = it counts, false = just for fun, throws when there's no signal */
async function begin(foe, kind, id) {
  if ((await connect()) !== 'ok') return false;
  for (let i = 0; i < 2; i++) {
    if (!worth(N.srv, foe, kind === 'l').mult) return false;
    try { await write(beginDoc(N.srv, me(), foe, kind, id, X.db().now())); return true; }
    catch (e) { if (!denied(e)) throw e; N.srv = undefined; if ((await connect(true)) !== 'ok') return false; if (N.srv?.o?.i === id) return true; }   // refused: the server knows something this phone didn't
  }
  return false;
}
/* a result that still has to go online: tried again until it's there */
async function send() {
  const r = P(), w = r?.wait; if (!w || N.sending || Date.now() < N.tryAt) return; const db = online(); if (!db) return;
  N.sending = true; N.tryAt = Date.now() + 15000;
  try {
    if ((await connect()) !== 'ok') return;
    if (N.srv?.o?.i !== w.id) { if (!w.again) { w.again = 1; await connect(true); if (N.srv?.o?.i === w.id) { N.tryAt = 0; return; } } r.wait = null; X.save(); return; }   // already there, or another phone started something new
    if (w.res === 'win' && w.live && !w.proof) return;                          // the other phone hasn't agreed yet
    if (!w.live && Date.now() - (w.t0 || 0) < (D.minSeconds + 2) * 1000) { N.tryAt = Date.now() + 2000; return; }
    await write(finishDoc(N.srv, w.res, w.gain, db.now())); r.wait = null; N.fails = 0; N.noSignal = false; N.cache = {}; after(r); X.save(); redraw(); dock(); if (OV.kind === 'result') paintNote(); if (w.live) PVP.recheck();   // now this phone can sign the battle off
  } catch (e) {
    if (denied(e)) { N.srv = undefined; if (++N.fails > 6) { r.wait = null; N.fails = 0; X.save(); } }                       // the week is over, for example: the stake stays paid
    else { N.noSignal = true; if (e?.code !== 'offline') console.warn('[ranked] result', e?.code || e); }
  } finally { N.sending = false; if (OV.kind === 'result') paintNote(); }
}

/* ---------- the ladder ---------- */
function read(id, fn) {
  const c = N.cache[id] || (N.cache[id] = {}), db = online(); if (!db) { c.err = 'local'; return c; }
  if (N.state === 'soon' && N.until > Date.now()) { c.err = 'soon'; return c; }
  if (c.err === 'local') c.err = null; if (c.p || (c.rows && Date.now() - c.at < D.ladder.cacheSeconds * 1000) || (c.failAt && Date.now() - c.failAt < 5000)) return c;
  c.p = fn(db).then((rows) => { c.rows = rows; c.at = Date.now(); c.err = null; c.failAt = 0; }).catch((e) => { c.failAt = Date.now(); c.err = denied(e) ? 'soon' : 'offline'; }).finally(() => { c.p = null; redraw(); });
  return c;
}
const row = (d, field, lo) => { const v = d.data(); return { id: d.id, n: v.n, f: v.f, look: v.look, p: v[field] - lo, w: v.w, m: v.m, ta: v.ta, va: v.va }; };
const page = async (db, field, lo, hi, limit = 30) => live(await db.q('ranked', { where: [[field, '>=', lo], [field, '<', hi]], orderBy: [[field, 'desc']], limit }).get()).docs.map((d) => row(d, field, lo));
/* everyone who battled in week w, best first */
const weekRows = async (db, w) => (await Promise.all([page(db, 'wk', w * K, (w + 1) * K), w < week() ? page(db, 'wp', w * K, (w + 1) * K) : []])).flat().sort((a, b) => b.p - a.p);
const ladder = (w) => read('l' + w, (db) => weekRows(db, w));
/* teams the game can run: whoever is near your points, from this week or the last ones */
const pool = () => read('pool', async (db) => {
  const p = pointsNow(N.srv), lo = week() * K, near = await Promise.all([page(db, 'wk', lo + Math.max(0, p - 350), lo + p + 350), page(db, 'wk', 0, lo + K)]);
  const seen = new Set(), wk = week(); return near.flat().filter((x) => !seen.has(x.id) && seen.add(x.id)).map((x) => ({ ...x, p: x.p >= K ? (Math.floor(x.p / K) === wk ? x.p % K : carry(x.p % K)) : x.p }));
});
export function choices(srv, rows) {
  const p = pointsNow(srv), all = [...(rows || []).filter((x) => x.id !== N.uid && !X.blocked?.(x.id) && FACTIONS.lands[x.f] && !checkRanked(x.ta)), ...D.crew.map((c) => crewFoe(c))].map((f) => ({ ...f, v: worth(srv, f, false) }));
  const out = [], r = EV.prng(EV.hash32(`pick|${N.uid}|${srv?.dk || 0}|${day()}`));
  for (const aim of [p, p + 180, p - 160].slice(0, Math.max(1, D.search.choices)).concat(Array(Math.max(0, D.search.choices - 3)).fill(p))) {   // one even, one harder, one easier
    const l = all.filter((f) => !out.includes(f)).map((f) => [Math.abs(f.p - aim) + (f.crew ? 260 : 0) + (f.v.mult ? 0 : 4000) + f.v.times * 90 + r() * 50, f]).sort((a, b) => a[0] - b[0]); if (l.length) out.push(l[0][1]);
  }
  return out.sort((a, b) => a.p - b.p);
}

/* =============================== looking for a live opponent =============================== */
const Q = { on: false, off: null, at: 0, t0: 0, rows: [], mine: null, mineAt: 0, match: null, call: null, called: {}, busy: false, skip: {}, seen: {} };
const fresh = (x) => now() - (x.at || 0) < 75000;
async function queueWrite() { Q.at = Date.now(); try { await X.db().doc('rankq/' + N.uid).set({ n: me().n, f: S().faction, p: pointsNow(N.srv), at: X.db().now() }); } catch (e) { if (denied(e)) stopQueue(); } }
function listen(fn) { const db = online(); if (!db) return null; return db.q('rankq', { orderBy: [['at', 'desc']], limit: 10 }).onSnapshot((r) => fn(r.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.id !== N.uid && !X.blocked?.(x.id) && fresh(x)).map((x) => (Q.seen[x.id] = x))), () => {}); }
function startQueue() {
  if (Q.on || !online() || N.state !== 'ok') return; Q.on = true; Q.t0 = Date.now(); Q.rows = []; Q.match = null; Q.mine = null; Q.skip = {}; quietCall();
  queueWrite(); Q.off = listen((l) => { Q.rows = l; pair(); paintSearch(); });
}
export function stopQueue() {
  if (!Q.on) return; Q.on = false; Q.off?.(); Q.off = null; if (Q.mine) { PVP.cancel(Q.mine); Q.mine = null; }
  try { X.db()?.doc('rankq/' + N.uid).delete().catch(() => {}); } catch (e) { }
}
/* of two players who see each other, the one with the smaller id sends the invite. The other phone accepts by itself */
async function pair() {
  if (!Q.on || Q.match || Q.busy) return;
  if (Q.mine) { if (Date.now() - Q.mineAt < 9000) return; PVP.cancel(Q.mine); Q.mine = null; }
  const p = pointsNow(N.srv), l = Q.rows.filter((x) => fresh(x) && Math.abs(x.p - p) <= D.search.maxGap && !(Q.skip[x.id] > Date.now()) && N.uid < x.id && worth(N.srv, { id: x.id, p: x.p }, true).mult).sort((a, b) => Math.abs(a.p - p) - Math.abs(b.p - p));
  if (!l.length) return; Q.busy = true;
  try { const t = teamUnis(); Q.mine = await PVP.rankedInvite(l[0].id, t.map(snap), t.map((u) => u.uid), { pa: p }); Q.mineAt = Date.now(); Q.skip[l[0].id] = Date.now() + 30000; }
  catch (e) { Q.skip[l[0].id] = Date.now() + 30000; } finally { Q.busy = false; }
}
/* pvp.js calls these */
function onInvite(id, d) {
  if (d.a === N.uid || d.a === X.uid?.()) { if (id !== Q.mine && now() - (d.at || 0) > 60000 && !N.own.has(id)) { N.own.add(id); PVP.cancel(id); } return; }
  if (!Q.on || Q.match || N.own.has(id)) return; N.own.add(id);
  if (d.va !== version() || checkRanked(d.ta) || now() - (d.at || 0) > 40000 || Q.mine && Date.now() - Q.mineAt < 9000 && d.a > N.uid) return PVP.decline(id);
  Q.match = id; const t = teamUnis(); PVP.rankedAccept(id, t.map(snap), t.map((u) => u.uid), { pb: pointsNow(N.srv) }).catch(() => { Q.match = null; });
}
const foeOf = (d) => { const a = d.a === N.uid, id = a ? d.b : d.a, c = Q.seen[id] || {}; return { id, n: String(c.n || 'Explorer').slice(0, 14), f: LANDS[c.f] ? c.f : 'hub', look: null, p: num(a ? d.pb : d.pa), live: true }; };
/* name and outfit of someone you may never have met, from their ranked card */
async function meet(foe) { try { const c = (await timed(X.db().doc('ranked/' + foe.id).get(), 1800)).data?.(); if (c) { foe.n = String(c.n || foe.n).slice(0, 14); foe.look = c.look || null; if (LANDS[c.f]) foe.f = c.f; } } catch (e) { } return foe; }
/* a live battle is running. true = its screen may show */
function onLive(id, d) {
  const r = P(); if (r.run?.id === id) return !(OV.kind === 'vs');
  if (id !== Q.mine && id !== Q.match) { if (!N.own.has('x' + id)) { N.own.add('x' + id); r.run = { id, k: 'l', foe: foeOf(d), rated: false, gain: 0, lose: 0, p0: r.p, t0: Date.now() }; meet(r.run.foe).then(() => X.save()); X.save(); } return true; }   // started on another phone
  if (Q.match !== id) Q.match = id; Q.mine = null; Q.on && stopQueue();
  const foe = foeOf(d), v = worth(N.srv, foe, true); r.run = { id, k: 'l', foe, rated: !!v.mult, gain: v.win, lose: v.lose, p0: v.p, t0: Date.now() }; X.save();
  begin(foe, 'l', id).then((ok) => { if (r.run?.id === id && r.run.rated !== ok) { r.run.rated = ok; X.save(); } }).catch(() => { r.run.rated = false; X.save(); });
  const run = r.run; overlay('vs', `<div class="rkWait"><h2>${esc(W.found)}</h2></div>`); X.sfx?.('chest'); meet(foe).then(() => { if (OV.kind === 'vs') { X.save(); versus(foe, run, () => PVP.openView(id)); } }); return false;
}
/* a battle is over (pvp.js asks again on every change). true = this phone is done with it */
function onEnded(id, d, res) {
  const r = P(), run = r.run?.id === id ? r.run : null;
  if (!run) { const w = r.wait; if (w?.id !== id) return true; const o = d.a === N.uid ? 'gb' : 'ga'; if (w.live && !w.proof && (d.why !== 'ko' || d[o] || now() - (d.at || 0) > 10 * 6e4 + 5000)) { w.proof = 1; N.tryAt = 0; X.save(); send(); } return false; }
  finish(run, res, d); return res === 'loss' || !run.rated;
}

/* =============================== playing =============================== */
const busyNow = () => PVP.isActive() || X.inBattle?.();
async function startSaved(foe) {
  if (busyNow()) return X.toast('Finish your current battle first'); if (Q.match) return;
  const team = teamUnis(); if (team.length < F.team) return X.toast(fill(W.needTeam, { n: F.team }));
  stopQueue(); const id = 's' + Date.now().toString(36) + PVP.randHex(3), v = worth(N.state === 'ok' ? N.srv : null, foe, false), r = P(); let rated = N.state === 'ok' && v.mult > 0;
  overlay('vs', `<div class="rkWait"><span class="auSpin"></span> ${esc(W.starting)}</div>`);
  if (rated) try { rated = await begin(foe, 's', id); } catch (e) { closeOverlay(); N.state = 'offline'; X.toast(W.offlineSub, 3600); redraw(); return; }
  r.run = { id, k: 's', foe: { id: foe.id, n: foe.n, f: foe.f, look: foe.look, p: foe.p, crew: !!foe.crew }, rated, gain: v.win, lose: v.lose, p0: v.p, t0: Date.now(), ta: team.map(snap), uids: team.map((u) => u.uid), tb: foe.ta, seed: PVP.randHex(16), ha: [], hb: [] };
  X.save(); versus(r.run.foe, r.run, () => resume());
}
/* the battle in the save goes on where it stopped */
function resume() {
  const run = P()?.run; if (!run) return; if (run.k === 'l') return PVP.openView(run.id);
  PVP.openLocal(run.id, { a: 'me', b: run.foe.id, ta: run.ta, tb: run.tb, ha: run.ha, hb: run.hb, seed: run.seed, nm: run.foe.n, st: 'on', rk: true, loc: true, land: run.foe.f });
}
const pickFor = (d, st, side = 'b') => { const run = P()?.run, skill = d.loc ? AI.skillAt(run?.foe?.p || 0, D.ai) : .8; return AI.choose(st, side, rules(), PVP.damageRange, PVP.makeRng(PVP.fnv(`${d.seed || d.sa}|ai|${(d.ha || []).length}`)), skill, D.ai); };
function finish(run, res, d) {
  const r = P(), s = S(), won = res === 'win', lostIt = res === 'loss', first = won && run.rated && r.first !== day();
  r.run = null; const before = run.p0, p = !run.rated ? before : won ? before + run.gain : lostIt ? before - run.lose : before;
  const R0 = { res, why: d.why, foe: run.foe, live: run.k === 'l', rated: run.rated, before, after: p, xp: 0, first, id: run.id, bpBefore: Math.max(r.bp, before) };
  if (run.rated) {
    r.wait = { id: run.id, res, gain: run.gain, p, live: run.k === 'l', t0: run.t0, ...(run.k === 'l' && d.why !== 'ko' ? { proof: 1 } : {}) };
    r.tm++; if (won) { r.tw++; r.streak++; r.best = Math.max(r.best, r.streak); } else if (lostIt) r.streak = 0;
    s.stats = s.stats || {}; s.stats.rankedBattles = (s.stats.rankedBattles || 0) + 1; if (won) s.stats.rankedWins = (s.stats.rankedWins || 0) + 1;   // counters for quests, missions and challenges
    r.p = p; r.bp = Math.max(r.bp, p);
    if (won || lostIt || res === 'draw') { R0.xp = D.xp[won ? 'win' : 'lose']; for (const uid of run.uids || teamUnis().map((u) => u.uid)) { const u = s.unis.find((x) => x.uid === uid); if (u) X.giveXP?.(u, R0.xp); } }
    if (first) { r.first = day(); RW.add({ id: 'rk|first|' + day(), src: 'ranked', p: 'd' + day(), title: W.first, items: D.firstWin }, s); }
    N.tryAt = 0;
  }
  R0.streak = r.streak; r.hist = [{ n: run.foe.n, res, d: p - before, live: run.k === 'l' ? 1 : 0, rated: run.rated ? 1 : 0, at: Date.now() }, ...r.hist].slice(0, 12);
  after(r); r.shown = R0; X.save(); send();
  if (run.k === 'l' && !PVP.onScreen(run.id)) X.toast(fill(won ? W.missedWin : lostIt ? W.missedLoss : W.missedNone, { name: run.foe.n }), 4500);   // it ended while the game was closed
}
/* new ranks and their outfit pieces */
const pieces = (test) => (typeof OUTFITS !== 'undefined' ? OUTFITS.items : []).filter((i) => i.unlock && typeof i.unlock === 'object' && test(i.unlock));
function after(r) {
  let ch = false; const s = S(), k = tierIx(r.bp); if (k > r.peak) { r.peak = k; ch = true; }
  const give = (id, title, list) => { const l = list.filter((i) => !OUT.owns(i.id) && !RW.holder(i.id)); if (!l.length) return; if (!RW.add({ id, src: 'ranked', title, outfits: l.map((i) => i.id) }, s)) l.forEach((i) => OUT.grant(i.id)); ch = true; };   // claimed before but gone (an older version of the game drops pieces it doesn't know): given again
  D.tiers.slice(0, r.peak + 1).forEach((t) => give('rk|tier|' + t.id, fill(W.reach, { rank: t.name }), pieces((u) => u.ranked === t.id)));
  for (const n of new Set(pieces((u) => u.rankedWins).map((i) => i.unlock.rankedWins))) if (r.tw >= n) give('rk|wins|' + n, fill(W.wins, { n }), pieces((u) => u.rankedWins === n));
  if (r.cups) give('rk|cup', W.top1, pieces((u) => u.ladder === 1)); return ch;
}
/* last week's prizes, worked out once from the final ladder */
async function prizes() {
  const r = P(), v = r.prev; if (!v || N.pz) return; if (v.m < D.week.minBattles) { r.prev = { ...v, done: 1 }; }
  if (r.prev.done || now() < weekEnd(v.wk) + 16 * 6e4 || Date.now() < (N.pzAt || 0)) return; const db = online(); if (!db) return; N.pz = true; N.pzAt = Date.now() + 5 * 6e4;
  try {
    if ((await connect()) !== 'ok') return; const rows = await weekRows(db, v.wk), at = rows.findIndex((x) => x.id === N.uid), place = at < 0 ? 0 : 1 + rows.filter((x) => x.p > rows[at].p).length;
    const t = D.tiers[tierIx(v.bp)], top = place && rows.length >= D.week.minPlayers ? D.week.top3[place - 1] : null, items = { ...t.weekly }; if (top) for (const [k, n] of Object.entries(top)) items[k] = (items[k] || 0) + n;
    if (top && place === 1) r.cups = (r.cups || 0) + 1;
    RW.add({ id: 'rk|week|' + v.wk, src: 'ranked', title: `${W.last}: ${t.name}${top ? `, ${[W.top1, W.top2, W.top3][place - 1].toLowerCase()}` : ''}`, items }, S());
    r.prev = { ...v, done: 1, place, of: rows.length }; after(r); X.save(); redraw();
  } catch (e) { if (!denied(e)) console.warn('[ranked] prizes', e?.code || e); } finally { N.pz = false; }
}

/* =============================== ticking (game.js, every 2 seconds) =============================== */
export function tick() {
  const s = S(); if (!D.on || !s?.unis?.length) return; const r = P(); online(); let ch = roll(r); if (after(r)) ch = true; if (ch) { X.save(); redraw(); dock(); }
  if (typeof document !== 'undefined' && document.hidden) return;
  if (root() && N.state === 'local' && online()) connect(true);   // signed in, or back online, while the arena is open
  if (r.wait) { if (r.wait.live && !r.wait.proof && Date.now() - (N.reAt || 0) > 10000) { N.reAt = Date.now(); PVP.recheck(); } send(); }
  if (r.run?.k === 'l' && N.state === 'ok' && Date.now() - r.run.t0 > 90000 && PVP.gone(r.run.id)) { N.goneAt = N.goneAt || Date.now(); if (Date.now() - N.goneAt < 20000) return; N.goneAt = 0; r.run = null; X.save(); redraw(); }   // the battle was tidied away long ago
  if (r.prev && !r.prev.done) prizes();
  if (Q.on) { if (Date.now() - Q.at > D.search.refresh * 1000) queueWrite(); pair(); paintSearch(); if (!OV.kind || OV.kind !== 'search') stopQueue(); }
  watchCall(r);
}
/* "Nova is looking for a ranked battle" on the map of everyone who has played ranked */
function watchCall(r) {
  const want = D.search.call && !r.quiet && r.tm > 0 && !Q.on && N.srv !== undefined && N.state === 'ok' && !!online();
  if (want && !Q.call) Q.call = listen((l) => { Q.lookers = l; }); if (!want && Q.call) quietCall();
  if (r.tm > 0 && N.srv === undefined && N.state === 'load') connect();
  const l = (Q.lookers || []).filter((x) => fresh(x) && !(Q.called[x.id] > Date.now()) && worth(N.srv, x, true).mult), el = document.getElementById('rkCall');
  if (el) { if (!l.length && !Q.lookers?.some((x) => x.id === el.dataset.id && fresh(x)) || !X.idle()) el.remove(); return; }
  if (!want || !l.length || !X.idle() || r.run) return; const x = l[0]; Q.called[x.id] = Date.now() + D.search.callEvery * 6e4; injectCss();
  const c = document.createElement('div'); c.id = 'rkCall'; c.dataset.id = x.id; c.setAttribute('role', 'status'); c.innerHTML = callHtml(x.n); document.body.appendChild(c); X.sfx?.('tap');
  c.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; c.remove(); if (b.dataset.j) search(); };
}
export const callHtml = (n) => `<span class="rkCallIco">⚔️</span><b>${esc(fill(W.call, { name: n }))}</b><button class="btn gold" data-j="1">${esc(W.join)}</button><button class="rkCallX" data-x="1" aria-label="${esc(W.notNow)}">×</button>`;
function quietCall() { Q.call?.(); Q.call = null; Q.lookers = []; document.getElementById?.('rkCall')?.remove(); }

/* =============================== drawing: the badge =============================== */
const BOSS = [
  (g) => `<circle cx="40" cy="43" r="11" fill="${g}"/><circle cx="36" cy="39" r="3" fill="#fff" stroke="none" opacity=".7"/>`,
  (g) => `<path d="M40 29l12 9v8l-12-9-12 9v-8zM40 43l12 9v7l-12-9-12 9v-7z" fill="${g}"/>`,
  (g) => `<path d="M40 27l4.700 10.300 11.300 1.200-8.400 7.600 2.300 11.100L40 51.600l-9.900 5.600 2.300-11.100-8.400-7.600 11.300-1.200z" fill="${g}"/>`,
  (g) => `<path d="M26 32l28 24M54 32L26 56" stroke-width="8"/><path d="M26 32l28 24M54 32L26 56" stroke="${g}" stroke-width="4"/><path d="M40 34l9 10-9 11-9-11z" fill="${g}"/>`,
  (g) => `<path d="M31 32h18l8 9-17 19-17-19z" fill="${g}"/><path d="M31 32l3.500 9L40 60l5.500-19L49 32M23 41h34" fill="none" stroke-width="1.600"/>`,
  (g) => `<path d="M40 24l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill="${g}"/><circle cx="40" cy="43" r="4.500" fill="#fff"/>`,
];
export function badge(p, size = 60) {
  const k = tierIx(p), s = stepOf(p), [l, m, d] = D.tiers[k].colours, id = 'rkb' + k, g = D.tiers[k].gem, wing = (n) => Array.from({ length: n }, (_, i) => `<path d="M${20 - i * 1.5} ${32 + i * 9}C${10 - i} ${30 + i * 8} ${4 + i * 2} ${22 + i * 9} ${2 + i * 3} ${13 + i * 11}c7 1 14 5 ${19 - i * 2} 11z" fill="url(#${id})"/>`).join('');
  const w = k >= 2 ? wing(k >= 4 ? 3 : k - 1) : '', stars = s < 0 ? '' : [0, 1, 2].map((i) => `<path d="M${26 + i * 14} 74l1.900 4 4.400.5-3.300 3 .9 4.400-3.900-2.200-3.900 2.200.9-4.400-3.300-3 4.400-.5z" fill="${i <= s ? '#ffd84a' : '#5a5266'}"/>`).join('');
  return `<svg class="rkB" viewBox="-2 0 84 90" width="${Math.round(size * .933)}" height="${size}" role="img" aria-label="${esc(rankName(p))}"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".5" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></linearGradient></defs>
    <g stroke="#1e1a24" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round">${w}${w ? `<g transform="matrix(-1 0 0 1 80 0)">${w}</g>` : ''}${k === last ? `<path d="M24 18l-3-14 10 7 9-10 9 10 10-7-3 14z" fill="#ffd84a"/>` : k >= 3 ? `<path d="M33 12l7-9 7 9-7 5z" fill="${g}"/>` : ''}
    <path d="M40 11c8 5 16 6 24 6v23c0 15-10 25-24 32C26 65 16 55 16 40V17c8 0 16-1 24-6z" fill="url(#${id})"/><path d="M40 18.500c6 3.300 12 4.500 18 4.800V40c0 11.500-7.500 19.500-18 25.200C29.500 59.500 22 51.500 22 40V23.300c6-.3 12-1.500 18-4.800z" fill="${d}" stroke-width="1.600"/>${BOSS[Math.min(k, BOSS.length - 1)](g)}${stars}</g></svg>`;
}
const bar = (f, c = '#ffd84a') => `<div class="rkBar"><i style="width:${clamp(f * 100, 0, 100)}%;background:${c}"></i></div>`;
/* how far into the current step */
function progressOf(p) { const k = tierIx(p), s = stepOf(p); if (s < 0) return { frac: 1, text: W.top }; const a = D.tiers[k].at, w = (D.tiers[k + 1].at - a) / 3, lo = a + w * s, hi = lo + w; return { frac: (p - lo) / w, text: fill(W.toNext, { n: Math.ceil(hi - p), rank: rankName(hi) }), lo, hi }; }
const uniPic = (u) => `<span class="rkUni">${ART.uni(SPECIES()[u.sid], { shiny: u.shiny })}</span>`;
const face = (x, size = 44) => OUT.avatarSvg(x.look ? OUT.cleanLook(x.crew ? { ...OUTFITS.defaultLook, ...x.look } : x.look) : null, LANDS[x.f]?.colour || '#888', size);

/* =============================== the arena sheet =============================== */
const UI = { tab: 'arena', week: 'now' };
const root = () => { const r = typeof document !== 'undefined' && document.getElementById('rkRoot'); return r && !document.getElementById('sheet')?.classList.contains('hidden') ? r : null; };
function redraw() { if (root()) draw(true); }
export function open(tab) {
  const s = S(); if (!s) return; injectCss(); if (tab) UI.tab = tab; const r = P(); if (!r.looked) { r.looked = 1; X.save(); } dock();
  if (!root()) X.openSheet(W.title, '<div id="rkRoot"></div>'); connect().then(redraw); draw();
}
const TABS = [['arena', '⚔️'], ['ladder', '🏆'], ['rewards', '🎁'], ['how', '📖']];
function draw(soft) {
  const el = root(); if (!el) return; const body = el.closest('.body'), y = soft && body ? body.scrollTop : 0, n = RW.count(['ranked']);
  el.innerHTML = `<div class="rkTabs" role="tablist">${TABS.map(([id, i]) => `<button role="tab" aria-selected="${UI.tab === id}" class="${UI.tab === id ? 'sel' : ''}" data-rt="${id}"><b>${i}</b><span>${esc(W.tabs[id])}</span>${id === 'rewards' && n ? `<i class="rkDot">${n}</i>` : ''}</button>`).join('')}</div>${UI.tab === 'how' ? '' : RW.bar(['ranked'])}${{ arena, ladder: ladderTab, rewards, how }[UI.tab]()}`;
  if (body) body.scrollTop = y; const on = (q, f) => el.querySelectorAll(q).forEach((b) => b.onclick = () => f(b));
  on('[data-rt]', (b) => { UI.tab = b.dataset.rt; draw(); }); on('[data-go]', () => { const r = P(); if (r.run) { X.closeSheet(); resume(); } else search(); });
  on('[data-slot]', (b) => change(+b.dataset.slot)); on('[data-week]', (b) => { UI.week = b.dataset.week; draw(true); }); on('[data-wear]', (b) => { if (OUT.wear(b.dataset.wear)) { X.toast(W.worn); draw(true); } });
  on('[data-quiet]', () => { const r = P(); r.quiet = !r.quiet; X.save(); draw(true); }); on('[data-retry]', () => { N.until = 0; N.state = 'load'; connect(true).then(redraw); draw(true); });
}
function hero(p, r) {
  const k = tierIx(p), g = progressOf(p), C = D.tiers[k].colours, week0 = r.m || r.w;
  return `<div class="rkHero" style="--l:${C[0]};--c:${C[1]};--d:${C[2]}">${badge(p, 118)}<div class="rkHi"><div class="rkHN">${esc(rankName(p))}</div><div class="rkPts"><b>${p}</b> points</div>${bar(g.frac)}<div class="rkSm">${esc(g.text)}</div>
    <div class="rkSm">${week0 ? esc(fill(W.record, { w: r.w + (r.wait?.res === 'win' ? 1 : 0), l: Math.max(0, r.m - r.w - (r.run?.rated || (r.wait && r.wait.res !== 'loss') ? 1 : 0)) })) : esc(fill(W.safe, { rank: D.tiers[k].name }))}${r.streak > 1 ? ` · 🔥 ${esc(fill(W.streak, { n: r.streak }))}` : ''}</div></div></div>`;
}
const state = () => { const db = online(); return !db ? 'local' : N.srv !== undefined ? 'ok' : N.state; };
function note(st) {
  const [t, sub] = st === 'soon' ? [W.soon, W.soonSub] : st === 'local' ? [W.local, X.local?.() || W.localSub] : [W.offline, W.offlineSub];
  return `<div class="rkNote"><b>${esc(t)}</b><p>${esc(sub)}</p>${st === 'offline' ? '<button class="btn" data-retry="1">Try again</button>' : ''}</div>`;
}
function teamRow() {
  const t = teamUnis(), full = t.length >= F.team;
  return `<h4>${esc(W.team)}</h4><div class="rkTeam">${Array.from({ length: F.team }, (_, i) => { const u = t[i]; return u ? `<button data-slot="${i}" aria-label="${esc(W.change)}: ${esc(X.nameOf(u))}">${uniPic(u)}<b>${esc(X.nameOf(u))}</b><span class="rkTy">${(u.types || SPECIES()[u.sid].types).map((x) => `<i style="background:${TYPES[x].colour}">${esc(TYPES[x].label)}</i>`).join('')}</span><small>${esc(W.change)}</small></button>` : '<div class="rkEmpty">?</div>'; }).join('')}</div><p class="note rkC">${esc(full ? fill(W.fair, { level: F.level }) : fill(W.needTeam, { n: F.team }))}</p>`;
}
function arena() {
  const r = P(), st = state(), p = shownPoints(), t = today(N.srv), left = Math.max(0, D.perDay - t.n), can = teamUnis().length >= F.team, run = r.run;
  const go = run ? `<button class="btn gold rkGo" data-go="1">${esc(W.resume)}<small>${esc(fill(W.resumeSub, { name: run.foe.n }))}</small></button>`
    : `<button class="btn gold rkGo" data-go="1" ${can && st !== 'load' ? '' : 'disabled'}>${st === 'load' ? '<span class="auSpin"></span>' : esc(st === 'ok' && left ? W.find : W.practise)}</button>`;
  return `${hero(p, r)}${st === 'ok' || st === 'load' ? '' : note(st)}${go}${st === 'ok' ? `<div class="rkLeft">${esc(left ? fill(W.left, { n: left, of: D.perDay }) : fill(W.leftNone, { of: D.perDay, time: timeText(dayEnd(day()) - now()) }))}</div>` : ''}
    ${teamRow()}${r.hist.length ? `<h4>${esc(W.lastBattles)}</h4><div class="rkHist">${r.hist.slice(0, 6).map((h) => `<div><b class="${h.res}">${W.short[h.res] || W.short.none}</b><span>${esc(h.n)}${h.live ? ' <i>live</i>' : ''}</span><b class="${h.d > 0 ? 'win' : h.d < 0 ? 'loss' : ''}">${h.rated ? (h.d > 0 ? '+' : '') + h.d : esc(W.short.fun)}</b></div>`).join('')}</div>` : ''}
    <button class="rkCheck" role="switch" aria-checked="${!r.quiet}" data-quiet="1"><i></i><span>${esc(W.invites)}</span></button>`;
}
async function change(i) {
  const t = teamUnis(), cur = t[i], rest = t.filter((_, k) => k !== i);
  const u = await X.pickUni({ title: W.team, note: fill(W.fair, { level: F.level }), hint: W.pickHint, go: W.pick, plain: true, who: 'ranked', block: (x) => (why(x) ? "It knows a move that isn't allowed in player battles." : x === cur ? 'Already in this spot.' : F.oneOfALine && rest.some((y) => y !== x && lineOf(y.sid) === lineOf(x.sid)) ? 'You already have one from this family.' : '') });
  if (u) { const at = t.indexOf(u); if (at >= 0 && cur) t[at] = cur; t[i] = u; P().team = t.map((x) => x.uid); X.save(); X.sfx?.('tap'); } open('arena');
}
function rowsHtml(rows, mine) {
  let place = 0, lastP = null; const all = rows.map((x, i) => { if (x.p !== lastP) { place = i + 1; lastP = x.p; } return { ...x, place }; });
  const one = (x) => `<div class="rkRow ${x.id === N.uid ? 'me' : ''}"><span class="rkPl p${x.place}">${x.place}</span>${face(x, 42)}<div class="info"><div class="name">${esc(String(x.n || 'Explorer').slice(0, 14))}${x.id === N.uid ? ' <small>(you)</small>' : ''}</div><div class="sub">${esc(rankName(x.p))}${x.m != null ? ` · ${x.w} won` : ''}</div></div><b class="rkV">${x.p}</b>${badge(x.p, 44)}</div>`;
  const shown = all.slice(0, Math.min(30, D.ladder.size)), my = all.find((x) => x.id === N.uid);
  return shown.map(one).join('') + (my && !shown.includes(my) ? `<div class="rkC">your place</div>${one(my)}` : '');
}
function ladderTab() {
  const st = state(), now_ = UI.week === 'now', w = now_ ? week() : week() - 1, seg = `<div class="rkSeg">${[['now', W.week], ['last', W.last]].map(([id, l]) => `<button class="${UI.week === id ? 'sel' : ''}" data-week="${id}">${esc(l)}</button>`).join('')}</div>`;
  if (st !== 'ok') return seg + (st === 'load' ? '<div class="rkWait"><span class="auSpin"></span></div>' : note(st));
  const c = ladder(w), r = P(); if (!c.rows) return seg + (c.err ? note(c.err) : '<div class="rkWait"><span class="auSpin"></span></div>');
  let rows = c.rows; if (now_ && N.srv && Math.floor(N.srv.wk / K) === w) rows = [...rows.filter((x) => x.id !== N.uid), { id: N.uid, n: S().name, f: S().faction, look: OUT.publicLook(), p: shownPoints(), w: r.w + (r.wait?.res === 'win' ? 1 : 0), m: r.m }].sort((a, b) => b.p - a.p);
  if (!now_) rows = rows.map((x) => ({ ...x, m: null }));
  return `${seg}<p class="note">${esc(now_ ? fill(W.ends, { time: timeText(weekEnd(w) - now()) }) : W.final)}</p>${rows.length ? rowsHtml(rows) : `<div class="rkNote"><b>${esc(W.empty)}</b></div>`}`;
}
const tile = (i) => { const own = OUT.owns(i.id), h = RW.holder(i.id); return `<${own ? `button data-wear="${esc(i.id)}"` : 'div'} class="rkTile ${own ? '' : 'lock'}">${OUT.iconHtml(i, 0, 72)}<b>${esc(i.name)}</b><small>${h ? 'Claim it above' : own ? esc(W.wear) : '🔒'}</small></${own ? 'button' : 'div'}>`; };
function rewards() {
  const r = P(), items = (o) => esc(RW.itemsText(o));
  return `${RW.rows('ranked')}<p class="note">${esc(W.youKeep)}</p>${D.tiers.map((t, k) => { const ps = pieces((u) => u.ranked === t.id), got = k <= r.peak && r.tm > 0; return `<div class="rkTier ${got ? 'got' : ''}" style="--c:${t.colours[1]}">${badge(t.at, 66)}<div class="info"><b>${esc(t.name)}</b><div class="sub">${t.at ? `${t.at} points` : 'Where everyone starts'}</div><div class="sub">${esc(W.weekly)}: ${items(t.weekly)}</div></div>${ps.map(tile).join('')}</div>`; }).join('')}
    <h4>Ranked wins <small>${r.tw} so far</small></h4><div class="rkTiles">${pieces((u) => u.rankedWins).map((i) => `<div>${tile(i)}<div class="sub rkC">${esc(fill(W.wins, { n: i.unlock.rankedWins }))}</div></div>`).join('')}</div>
    <h4>${esc(W.topSub)}</h4><div class="rkTier" style="--c:#ffd84a"><span class="rkCup">🏆</span><div class="info">${D.week.top3.map((o, i) => `<div class="sub"><b>${esc([W.top1, W.top2, W.top3][i])}:</b> ${items(o)}</div>`).join('')}</div>${pieces((u) => u.ladder).map(tile).join('')}</div><p class="note">${esc(fill(W.weeklySub, { n: D.week.minBattles }))}</p>`;
}
const how = () => { const l = D.tiers.map((t) => t.loss), v = { level: F.level, base: D.win.base, live: D.win.live, lossMin: Math.min(...l), lossMax: Math.max(...l), turn: D.live.turnSeconds }; return `<div class="rkHow">${W.how.map(([i, t, x]) => `<div><span>${i}</span><div><b>${esc(t)}</b><p>${esc(fill(x, v))}</p></div></div>`).join('')}</div>`; };

/* =============================== full screen: searching, versus, result =============================== */
const OV = { el: null, kind: '', timer: null };
export const busy = () => !!OV.kind;
function overlay(kind, html) {
  injectCss(); if (!OV.el) { OV.el = document.createElement('div'); OV.el.id = 'rkOv'; OV.el.setAttribute('role', 'dialog'); OV.el.setAttribute('aria-modal', 'true'); document.body.appendChild(OV.el); }
  OV.kind = kind; OV.el.className = 'k-' + kind; OV.el.innerHTML = html; OV.el.style.display = ''; return OV.el;
}
function closeOverlay() { clearTimeout(OV.timer); OV.kind = ''; if (OV.el) { OV.el.style.display = 'none'; OV.el.innerHTML = ''; } }
/* ---------- searching ---------- */
export async function search() {
  if (busyNow()) return X.toast('Finish your current battle first'); if (P().run) return resume();
  if (teamUnis().length < F.team) { open('arena'); return X.toast(fill(W.needTeam, { n: F.team }), 3200); }
  if (P().wait) { N.tryAt = 0; await send(); if (P().wait) return X.toast(P().wait.live ? W.stillWait : W.offlineSub, 3600); }   // one result at a time
  X.closeSheet(); UI.pick = null; Q.t0 = Date.now(); overlay('search', `<div class="rkIn"><h2>${esc(W.looking)}</h2><div class="rkRadar"><i></i><i></i><i></i>${face({ look: OUT.publicLook(), f: S().faction }, 84)}</div><p class="rkLook"></p><div class="rkPick"></div><button class="btn rkStop">Stop</button></div>`);
  OV.el.querySelector('.rkStop').onclick = () => { stopQueue(); closeOverlay(); open('arena'); };
  const st = await connect(); if (OV.kind !== 'search') return; if (st === 'ok') { startQueue(); await Promise.race([pool().p || 0, new Promise((r) => setTimeout(r, 5000))]); } paintSearch();
}
function paintSearch() {
  if (OV.kind !== 'search') return; const el = OV.el, wait = Date.now() - Q.t0, st = state(), t = today(N.srv), counts = st === 'ok' && t.n < D.perDay, n = Q.rows.filter(fresh).length, showPick = !Q.on || wait > D.search.liveFirst * 1000;
  el.querySelector('h2').textContent = showPick ? (Q.on && n ? W.looking : counts ? W.nobody : W.practise) : W.looking;
  el.querySelector('.rkLook').textContent = showPick ? (counts ? W.nobodySub : st === 'ok' ? fill(W.leftNone, { of: D.perDay, time: timeText(dayEnd(day()) - now()) }) : st === 'soon' ? W.soonSub : W.unpaid) : n ? (n > 1 ? fill(W.lookers, { n }) : W.lookerOne) : W.lookingSub;
  el.classList.toggle('pick', showPick); if (!showPick || UI.pick) return; const c = st === 'ok' ? pool() : {}; if (st === 'ok' && !c.rows && c.err !== 'soon' && wait < D.search.liveFirst * 1000 + 6000) return setTimeout(paintSearch, 400);   // the other players' teams are still coming
  const srv = st === 'ok' ? N.srv : null, l = UI.pick = choices(srv, c.rows), p = pointsNow(srv);
  el.querySelector('.rkPick').innerHTML = l.map((f, i) => `<button class="rkFoe" data-i="${i}">${face(f, 50)}<div class="info"><b>${esc(f.n)}</b><small class="rkBy">🤖 ${esc(f.crew ? W.crew : W.byGame)}</small><span class="rkMini">${f.ta.map(uniPic).join('')}</span></div><div class="rkOdds">${badge(f.p, 46)}<b class="${f.p > p + 90 ? 'hard' : f.p < p - 90 ? 'easy' : ''}">${esc(f.p > p + 90 ? W.harder : f.p < p - 90 ? W.easier : W.even)}</b></div><em>${counts ? esc(f.v.mult ? fill(W.winLose, { win: '+' + f.v.win, lose: f.v.lose }) + (f.v.mult < 1 ? ' · ' + W.again : '') : W.none) : esc(W.unpaid)}</em></button>`).join('');
  el.querySelectorAll('.rkFoe').forEach((b) => b.onclick = () => { if (Q.match) return; X.sfx?.('tap'); startSaved(l[+b.dataset.i]); });
}
/* ---------- opponent found ---------- */
function versus(foe, run, go) {
  const s = S(), side = (x, cls, by) => `<div class="rkSide ${cls}" style="--c:${LANDS[x.f]?.colour || '#888'}">${face(x, 92)}<div><b>${esc(x.n)}</b><span>${badge(x.p, 40)} ${esc(rankName(x.p))}</span><small>${esc(by)}</small></div></div>`;
  overlay('vs', `${side(foe, 'a', run.k === 'l' ? '🟢 ' + W.live : '🤖 ' + (foe.crew ? W.crew : W.byGame))}<div class="rkVs"><i>${esc(W.vs)}</i><span>${run.rated ? esc(fill(W.winLose, { win: '+' + run.gain, lose: run.lose })) : esc(W.unpaid)}</span></div>${side({ n: s.name, f: s.faction, look: OUT.publicLook(), p: run.p0 }, 'b', 'You')}`);
  X.sfx?.('evolve'); const next = () => { if (OV.kind !== 'vs') return; closeOverlay(); go(); }; OV.timer = setTimeout(next, 3200); if (run.k !== 'l') OV.el.onclick = () => { if (OV.kind === 'vs') { clearTimeout(OV.timer); next(); } }; else OV.el.onclick = null;
}
/* ---------- the result ---------- */
function show(id) { const x = P().shown; if (!x || x.id !== id) return PVP.closeBattle(id); if (OV.kind !== 'result') result(x); }
const whyText = (x) => (x.why === 'forfeit' ? (x.res === 'win' ? fill(W.forfeitWin, { name: x.foe.n }) : W.gaveUp) : x.why === 'timeout' ? (x.res === 'win' ? fill(W.timeoutWin, { name: x.foe.n }) : W.timeoutLoss) : x.why === 'mismatch' || x.res === 'none' ? W.mismatch : x.res === 'draw' ? W.drawSub : '');
function noteText() { const w = P()?.wait, x = P()?.shown; return !x?.rated || !w || w.id !== x.id ? '' : w.live && w.res === 'win' && !w.proof ? fill(W.confirming, { name: x.foe.n }) : N.state === 'offline' || N.noSignal || (typeof navigator !== 'undefined' && navigator.onLine === false) ? W.sending : W.saving; }
function paintNote() { const e = OV.el?.querySelector('.rkSend'); if (e) e.textContent = noteText(); }
export function result(x) {
  const win = x.res === 'win', d = x.after - x.before, up = x.rated && win && tierIx(x.after) > tierIx(x.bpBefore), step = x.rated && win && !up && (stepOf(x.after) !== stepOf(x.before) || tierIx(x.after) !== tierIx(x.before)), still = matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const title = !x.rated ? (win ? W.practiceWin : x.res === 'loss' ? W.practiceLoss : W.noResult) : { win: W.win, loss: W.loss, draw: W.draw }[x.res] || W.noResult, g = progressOf(x.before);
  const el = overlay('result', `<div class="rkIn ${x.res} ${up ? 'up' : ''}">${win && !still ? `<div class="rkRays"></div><div class="rkConf" aria-hidden="true">${Array.from({ length: up ? 34 : 18 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;background:${['#ffd84a', '#ff7ab8', '#7fd8ff', '#8fe07a', '#c6a0ff'][i % 5]};animation-delay:${(i * 83) % 900}ms"></i>`).join('')}</div>` : ''}
    <h2>${esc(title)}</h2><p class="rkWhy">${esc(whyText(x))}</p><div class="rkBig">${badge(x.before, 150)}</div><div class="rkRes"><b class="rkRk">${esc(rankName(x.before))}</b>${x.rated ? `<span class="rkCount"><b>${x.before}</b> points <em class="${d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</em></span>${bar(g.frac)}<small class="rkNext">${esc(g.text)}</small>` : `<small>${esc(W.unpaid)}</small>`}</div>
    <div class="rkExtra">${x.rated && x.res === 'loss' && !d ? `<span>🛡️ ${esc(fill(W.kept, { rank: D.tiers[tierIx(x.after)].name }))}</span>` : ''}${x.first ? `<span>🎁 ${esc(W.first)} ${esc(RW.itemsText(D.firstWin))}</span>` : ''}${x.streak > 1 && win && x.rated ? `<span>🔥 ${esc(fill(W.streak, { n: x.streak }))}</span>` : ''}${x.xp ? `<span>⭐ ${esc(fill(W.xp, { n: x.xp }))}</span>` : ''}${x.res === 'loss' ? `<span>💚 ${esc(W.unisFine)}</span>` : ''}</div>
    <small class="rkSend">${esc(noteText())}</small><div class="btns"><button class="btn gold" data-n="1">${esc(W.next)}</button><button class="btn" data-b="1">${esc(W.back)}</button></div></div>`);
  el.onclick = null; X.sfx?.(win ? 'win' : 'lose');
  const close = (f) => { closeOverlay(); PVP.closeBattle(x.id); if (x.id[0] === 's') PVP.dropLocal(x.id); f(); };
  el.querySelector('[data-n]').onclick = () => close(search); el.querySelector('[data-b]').onclick = () => close(() => open('arena'));
  if (!x.rated || !d) return;
  /* the points run up or down, step by step, and the badge changes when a new one is reached */
  const num_ = el.querySelector('.rkCount b'), big = el.querySelector('.rkBig'), rk = el.querySelector('.rkRk'), fillEl = el.querySelector('.rkBar i'), next = el.querySelector('.rkNext'); let shown = rankName(x.before);
  const paint = (p) => { const q = progressOf(p); num_.textContent = p; fillEl.style.width = q.frac * 100 + '%'; next.textContent = q.text; const n = rankName(p); if (n !== shown) { shown = n; rk.textContent = n; big.innerHTML = badge(p, 150); big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); if (win) X.sfx?.(tierIx(p) !== tierIx(x.before) ? 'levelUp' : 'chest'); } };
  const end = () => { paint(x.after); if (up || step) { el.querySelector('h2').textContent = up ? W.up : fill(W.step, { rank: rankName(x.after) }); el.querySelector('h2').classList.add('pop'); } };
  if (still) return end(); const t0 = performance.now() + 700, T = 1300; const f = () => { if (!el.contains(num_)) return; const u = clamp((performance.now() - t0) / T, 0, 1), e = 1 - (1 - u) ** 3; if (u < 1) { paint(Math.round(x.before + d * e)); requestAnimationFrame(f); } else end(); }; requestAnimationFrame(f);
}

/* =============================== Menu, Social and map =============================== */
export function menuRow() {
  const s = S(); if (!D.on || !s) return ''; injectCss(); const r = P(), p = shownPoints(), left = Math.max(0, D.perDay - today(N.srv).n);
  return `<div class="row rkMenu" id="goRanked" style="cursor:pointer">${badge(p, 52)}<div class="info"><div class="name">${esc(W.title)}</div><div class="sub">${esc(r.run ? `${W.resume} ${fill(W.resumeSub, { name: r.run.foe.n })}` : r.tm ? fill(W.menuSub, { rank: rankName(p), n: p, left }) : W.menuNew)}</div></div>${RW.tag(['ranked'])}</div>`;
}
export const wireMenu = (body) => body.querySelector('#goRanked')?.addEventListener('click', () => open('arena'));
const panelRow = () => { injectCss(); const p = shownPoints(); return D.on ? `<button class="row rkMenu" data-pv-ranked="1">${badge(p, 48)}<div class="info"><div class="name">${esc(W.title)}</div><div class="sub">${esc(P()?.tm ? `${rankName(p)} · ${p} points` : W.menuNew)}</div></div></button>` : ''; };
let dockKey = '';
export function dock() {   // a third of the faction button on the map (index.html #facDock, js/factions.js)
  const d = typeof document !== 'undefined' && document.getElementById('facDock'), s = S(); if (!d || !s) return; let b = document.getElementById('rankBtn');
  if (!D.on || D.mapButton.on === false) { b?.remove(); return; }
  if (!b) { injectCss(); b = document.createElement('button'); b.id = 'rankBtn'; b.type = 'button'; b.onclick = () => open('arena'); document.getElementById('facBtn').after(b); dockKey = ''; }
  const r = P(), p = shownPoints(), n = RW.count(['ranked']), k = [rankName(p), n, !!r.run].join(); if (k === dockKey) return; dockKey = k;
  b.innerHTML = `${badge(p, 34)}<span>${esc(D.mapButton.label)}</span>${n || r.run ? `<i class="mark" style="font-style:normal">${r.run ? '!' : Math.min(9, n)}</i>` : ''}`; b.title = W.title; b.setAttribute('aria-label', `${W.title}: ${rankName(p)}${n ? `. ${n} to claim` : ''}`);
}
export const unlockText = (u) => (u.ranked ? `${fill(W.reach, { rank: D.tiers.find((t) => t.id === u.ranked)?.name })} in ranked battles` : u.rankedWins ? `Win ${u.rankedWins} ranked battles` : u.ladder ? 'Finish a week first on the ranked ladder' : '');
export async function reset() { try { const db = online(); if (db && N.state !== 'soon') await db.doc('ranked/' + N.uid).delete(); N.srv = undefined; } catch (e) { } }   // a new game on this account

export function init(ctx) {
  X = ctx; if (S()) repair(S()); if (!D.on) return;
  PVP.setRanked({ rules, version, now, checkTeam: checkRanked, turnSeconds: () => D.live.turnSeconds, invite: onInvite, on: onLive, ended: onEnded, pick: pickFor, show, open: () => open('arena'), panelRow,
    saved: (id, d) => { const r = P(); if (r.run?.id === id) { r.run.ha = d.ha; r.run.hb = d.hb; X.save(); } },
    giveUp: () => { const run = P()?.run; return [W.giveUp, run?.rated ? fill(W.giveUpSub, { lose: run.lose }) : W.giveUpFun]; },
    title: (d) => { const run = P()?.run, by = d.loc ? `<small> · 🤖 ${esc(W.byGame.split(',')[1]?.trim() || 'played by the game')}</small>` : '<small> · 🟢 live</small>'; return `vs ${esc(d.nm || run?.foe?.n || 'Explorer')}${by}`; } });
  RW.source('ranked', { open: () => open('rewards'), redraw: () => { redraw(); dock(); }, live: (p) => p === 'd' + day() });
}
export const _test = { N, Q, OV, UI, connect, begin, send, prizes, startSaved, resume, versus, crewFoe, weekRows, P, after, mirror, roll, paintSearch, rules };

/* =============================== styles =============================== */
function injectCss() {
  if (typeof document === 'undefined' || document.getElementById('rkCss')) return; const st = document.createElement('style'); st.id = 'rkCss';
  st.textContent = `
.rkB{display:block;flex:none;overflow:visible}.rkC{text-align:center}
.rkTabs{position:sticky;top:-12px;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:-12px -16px 10px;padding:8px 8px 6px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 15%,transparent)}
.rkTabs button{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 2px;border-radius:12px;border:2.5px solid transparent;font-size:12px;font-weight:600;line-height:1.1;color:var(--mute);min-height:48px}.rkTabs b{font-size:19px;line-height:1.2}.rkTabs .sel{background:var(--panel2);border-color:var(--line);color:var(--txt);box-shadow:0 2px 0 var(--line)}
.rkDot{position:absolute;top:0;right:12%;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#e0341e;color:#fff;font:700 11px/18px 'Fredoka',system-ui,sans-serif}
.rkHero{display:flex;gap:14px;align-items:center;padding:14px;border-radius:20px;border:2.5px solid var(--line);box-shadow:0 4px 0 var(--line);color:#fff;background:radial-gradient(circle at 18% 40%,color-mix(in srgb,var(--c) 75%,#000),color-mix(in srgb,var(--d) 60%,#120c1e) 60%,#120c1e);margin-bottom:12px}
.rkHi{flex:1;min-width:0}.rkHN{font-size:26px;font-weight:700;line-height:1.1}.rkPts{font-size:15px}.rkPts b{font-size:20px}.rkSm{font-size:13px;line-height:1.3}
.rkBar{height:12px;border-radius:7px;background:rgba(0,0,0,.45);overflow:hidden;margin:5px 0;border:1.5px solid rgba(255,255,255,.25)}.rkBar i{display:block;height:100%;border-radius:7px}
.rkGo{width:100%;min-height:62px;font-size:22px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15}.rkGo small{font-size:13px;font-weight:600}.rkLeft{text-align:center;font-size:13.5px;color:var(--mute);margin:8px 0 2px}
.rkNote{padding:14px;border-radius:14px;background:var(--panel2);text-align:center;margin-bottom:12px}.rkNote p{margin:4px 0 0;color:var(--mute);font-size:14px}.rkNote .btn{margin-top:10px}.rkWait{padding:26px;text-align:center}
#rkRoot h4{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#rkRoot h4 small{font-weight:500;font-size:12px}
.rkTeam,.rkTiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.rkTiles{grid-template-columns:repeat(2,minmax(0,1fr))}.rkTiles>div{display:grid;justify-items:center;gap:4px}
.rkTeam>*{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px 8px;border-radius:16px;border:2.5px solid color-mix(in srgb,var(--txt) 18%,transparent);background:var(--panel2);min-width:0;color:var(--txt)}.rkTeam b{font-size:13.5px;line-height:1.15;max-width:100%;overflow-wrap:anywhere;text-align:center}.rkTeam small{font-size:12px;font-weight:600;color:var(--mute);text-decoration:underline}.rkEmpty{justify-content:center;font-size:34px;color:var(--mute);min-height:120px}
.rkUni{display:block;width:72px;height:72px}.rkUni svg,.rkUni img{width:100%;height:100%}.rkTy{display:flex;flex-wrap:wrap;gap:2px;justify-content:center}.rkTy i{font-style:normal;font-size:10.5px;font-weight:700;line-height:15px;padding:0 6px;border-radius:9px;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)}
.rkHist>div{display:grid;grid-template-columns:76px 1fr auto;gap:8px;padding:7px 4px;border-bottom:1.5px solid color-mix(in srgb,var(--txt) 10%,transparent);font-size:14.5px}.rkHist i{font-style:normal;font-size:11px;font-weight:700;padding:0 6px;border-radius:8px;background:#2f8f4e;color:#fff}.rkHist .win{color:light-dark(#1d7a3c,#7fe39a)}.rkHist .loss{color:light-dark(#b3321c,#ff9c86)}
.rkCheck{display:flex;align-items:center;gap:12px;width:100%;margin-top:14px;padding:10px 4px;min-height:48px;text-align:left;font-size:14.5px}.rkCheck i{flex:none;width:46px;height:27px;border-radius:14px;background:color-mix(in srgb,var(--txt) 30%,transparent);position:relative}.rkCheck i:after{content:'';position:absolute;left:3px;top:3px;width:21px;height:21px;border-radius:50%;background:#fff;transition:left .15s}.rkCheck[aria-checked=true] i{background:#2f8f4e}.rkCheck[aria-checked=true] i:after{left:22px}
.rkSeg{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--panel2);margin-bottom:8px}.rkSeg button{flex:1;min-height:42px;border-radius:11px;font-weight:600;font-size:14px;color:var(--mute);border:2px solid transparent}.rkSeg .sel{background:var(--panel);color:var(--txt);box-shadow:0 2px 0 var(--line);border-color:var(--line)}
.rkRow{display:grid;grid-template-columns:30px 42px minmax(0,1fr) auto 42px;gap:8px;align-items:center;padding:6px 10px;border-radius:14px;background:var(--panel2);margin-bottom:6px}.rkRow.me{outline:2.5px solid #ffd84a;outline-offset:-1px}.rkRow .name{font-weight:700;overflow-wrap:anywhere;line-height:1.15}.rkRow small{font-weight:500;color:var(--mute)}.rkRow .sub{font-size:12.5px;color:var(--mute)}.rkV{font-size:19px;font-variant-numeric:tabular-nums}
.rkPl{font-weight:700;text-align:center;color:var(--mute)}.rkPl.p1,.rkPl.p2,.rkPl.p3{width:30px;height:30px;line-height:26px;border-radius:50%;border:2px solid var(--line);color:#1e1a24;background:#ffd84a}.rkPl.p2{background:#d5dae2}.rkPl.p3{background:#e0a060}
.rkTier{display:flex;align-items:center;gap:10px;padding:10px;border-radius:16px;background:var(--panel2);margin-bottom:9px;border:2.5px solid transparent}.rkTier.got{border-color:var(--c)}.rkTier .info{flex:1;min-width:0}.rkTier .info>b{font-size:18px}.rkTier .sub{font-size:12.5px;line-height:1.3;color:var(--mute)}.rkCup{font-size:40px}
.rkTile{flex:none;width:98px;padding:6px 4px;border-radius:12px;background:var(--panel);border:2px solid color-mix(in srgb,var(--txt) 15%,transparent);text-align:center;color:var(--txt);display:flex;flex-direction:column;align-items:center}.rkTile b{font-size:12px;line-height:1.15}.rkTile small{font-size:12px;color:var(--mute)}.rkTile.lock .czIcon,.rkTile.lock>:first-child{opacity:.75}
.rkHow>div{display:flex;gap:12px;padding:10px 2px;border-bottom:1.5px solid color-mix(in srgb,var(--txt) 10%,transparent)}.rkHow span{font-size:26px;line-height:1.2}.rkHow p{margin:2px 0 0;font-size:14.5px;line-height:1.4;color:var(--mute)}
.rkMenu .rkB{margin:-2px 0}#facDock #rankBtn{height:55px;border-top:2px solid color-mix(in srgb,var(--mb-line) 28%,transparent)}#facDock[data-compact="1"] #rankBtn{display:none}
#rkOv{position:fixed;inset:0;z-index:34;overflow-y:auto;overflow-x:hidden;color:#fff;background:radial-gradient(circle at 50% 32%,#4a3490,#150d2a 75%);padding:calc(env(safe-area-inset-top) + 12px) 14px calc(env(safe-area-inset-bottom) + 14px);display:grid}
.rkIn{position:relative;width:100%;max-width:440px;margin:auto;display:flex;flex-direction:column;align-items:center;text-align:center}.rkIn h2{margin:0;font-size:32px;line-height:1.1;color:#ffe27a;text-shadow:0 3px 0 #1e1a24}.rkLook{margin:8px 0 12px;font-size:15px;line-height:1.35;max-width:340px}
.rkRadar{position:relative;width:190px;height:190px;display:grid;place-items:center;margin:18px 0 6px}.rkRadar i{position:absolute;inset:0;border-radius:50%;border:3px solid #ffd84a;opacity:0;animation:rkPing 2.4s linear infinite}.rkRadar i:nth-child(2){animation-delay:.8s}.rkRadar i:nth-child(3){animation-delay:1.6s}@keyframes rkPing{from{transform:scale(.4);opacity:.9}to{transform:scale(1);opacity:0}}
.pick .rkRadar{display:none}.pick .rkIn h2{font-size:26px}.rkPick{width:100%;display:grid;gap:10px;margin-bottom:14px}.rkPick:empty{display:none}
.rkFoe{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:4px 10px;align-items:center;text-align:left;padding:10px 12px;border-radius:18px;border:2.5px solid #0c0a10;background:var(--panel);color:var(--txt);box-shadow:0 4px 0 #0c0a10}.rkFoe:active{transform:translateY(3px);box-shadow:0 1px 0 #0c0a10}.rkFoe .info>b{display:block;font-size:18px;line-height:1.15}.rkBy{display:block;font-size:12px;line-height:1.25;color:var(--mute)}.rkMini{display:flex}.rkMini .rkUni{width:44px;height:44px;margin-right:-2px}
.rkOdds{display:grid;justify-items:center;font-size:12.5px;gap:1px}.rkOdds .hard{color:light-dark(#b3321c,#ff9c86)}.rkOdds .easy{color:light-dark(#1d7a3c,#7fe39a)}.rkFoe em{grid-column:1/-1;font-style:normal;font-weight:700;font-size:14px;text-align:center;padding:5px 8px;border-radius:10px;background:color-mix(in srgb,var(--txt) 9%,transparent)}
.rkStop{min-width:140px}#rkOv .btn{color:var(--txt)}#rkOv .btn.gold{color:#1e1a24}
#rkOv.k-vs{padding:0;grid-template-rows:1fr auto 1fr;overflow:hidden;background:#150d2a}.rkSide{display:flex;align-items:center;gap:16px;padding:20px max(20px,calc(50% - 190px));background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 40%,#0c0814))}.rkSide.a{align-items:flex-end;padding-top:calc(env(safe-area-inset-top) + 20px);padding-bottom:50px;animation:rkL .45s cubic-bezier(.2,1.2,.4,1)}.rkSide.b{align-items:flex-start;padding-top:92px;flex-direction:row-reverse;text-align:right;animation:rkR .45s cubic-bezier(.2,1.2,.4,1)}@keyframes rkL{from{transform:translateX(-100%)}}@keyframes rkR{from{transform:translateX(100%)}}
.rkSide b{display:block;font-size:28px;line-height:1.1;text-shadow:0 2px 3px rgba(0,0,0,.6);overflow-wrap:anywhere}.rkSide span{display:flex;align-items:center;gap:6px;font-weight:700;font-size:17px;text-shadow:0 1px 2px #000}.rkSide.b span{flex-direction:row-reverse}.rkSide small{font-size:13.5px;font-weight:600;display:inline-block;background:rgba(0,0,0,.42);border-radius:9px;padding:2px 9px;margin-top:4px}
.rkVs{position:relative;z-index:1;height:0;display:grid;place-items:center}.rkVs i{font:700 54px/1 'Fredoka',system-ui,sans-serif;color:#ffe27a;text-shadow:0 4px 0 #1e1a24,0 0 22px #ff9a3a;-webkit-text-stroke:2px #1e1a24;animation:rkBoom .5s .3s cubic-bezier(.2,1.8,.4,1) both}.rkVs span{position:absolute;top:36px;white-space:nowrap;background:#1e1a24;border:2px solid #ffd84a;border-radius:12px;padding:4px 14px;font-weight:700;font-size:15px}@keyframes rkBoom{from{transform:scale(3);opacity:0}}
.k-vs .rkWait{grid-row:1/-1;align-self:center}
.rkIn.loss h2{color:#cfd6ea}.rkIn.loss .rkBig{filter:saturate(.75)}.rkWhy{margin:4px 0 0;font-size:15px;min-height:20px}.rkBig{margin:6px 0;filter:drop-shadow(0 8px 14px rgba(0,0,0,.5));position:relative}.rkBig.pop,.rkIn h2.pop{animation:rkBoom .55s cubic-bezier(.2,1.7,.4,1)}
.rkRes{position:relative;width:100%;max-width:320px;background:rgba(12,8,20,.55);border:2px solid rgba(255,255,255,.16);border-radius:18px;padding:10px 16px 12px}.rkRk{display:block;font-size:24px;line-height:1.15}.rkCount{font-size:15px}.rkCount b{font-size:24px;font-variant-numeric:tabular-nums}.rkCount em{font-style:normal;font-weight:700;font-size:20px;color:#8fe89f;margin-left:6px}.rkCount em.neg{color:#ffab98}.rkRes small{font-size:13px}
.rkExtra{display:flex;flex-direction:column;gap:5px;margin:12px 0 4px;font-size:14.5px;font-weight:600;line-height:1.3;position:relative}.rkSend{min-height:18px;font-size:12.5px;opacity:.85;position:relative}.rkIn .btns{margin-top:8px;position:relative}.rkIn .btns .btn{min-height:52px;font-size:17px}
.rkRays{position:fixed;left:50%;top:40%;width:900px;height:900px;margin:-450px 0 0 -450px;background:repeating-conic-gradient(rgba(255,226,122,.2) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 5%,transparent 60%);mask:radial-gradient(circle,#000 5%,transparent 60%);animation:rkSpin 40s linear infinite;pointer-events:none}@keyframes rkSpin{to{transform:rotate(1turn)}}
.rkConf{position:fixed;inset:0;pointer-events:none;overflow:hidden}.rkConf i{position:absolute;top:-20px;width:9px;height:15px;border-radius:2px;animation:rkFall 2.4s linear both}@keyframes rkFall{to{transform:translateY(108vh) rotate(620deg);opacity:.6}}
#rkCall{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 8px);max-width:460px;margin:0 auto;z-index:44;display:flex;align-items:center;gap:10px;padding:9px 8px 9px 12px;border-radius:18px;border:2.5px solid var(--mb-line);background:var(--mb-fill);color:var(--mb-text);box-shadow:0 4px 0 var(--mb-drop),0 8px 24px rgba(0,0,0,.45)}#rkCall b{flex:1;font-size:15px;line-height:1.2}.rkCallIco{font-size:24px}.rkCallX{width:38px;height:44px;font-size:24px;opacity:.75}#rkCall .btn{min-height:44px;box-shadow:none}
@media (max-width:350px){.rkHero{gap:8px;padding:10px}.rkHero .rkB{width:84px;height:90px}.rkHN{font-size:21px}.rkUni{width:58px;height:58px}.rkTile{width:84px}.rkTier{gap:7px;padding:8px}.rkIn h2{font-size:26px}.rkRow{padding:6px;gap:6px}.rkSide b{font-size:23px}}
@media (max-height:620px){.rkBig .rkB{height:104px;width:97px}.rkIn h2{font-size:26px}.rkExtra{margin:7px 0 2px;font-size:13.5px}.rkRadar{width:130px;height:130px;margin:8px 0}.rkSide.a{padding-top:12px;padding-bottom:46px}.rkSide.b{padding-top:84px;padding-bottom:12px}}
@media (prefers-reduced-motion:reduce){.rkRadar i{animation:none;opacity:.4}.rkSide.a,.rkSide.b,.rkVs i,.rkBig.pop,.rkIn h2.pop{animation:none}}`;
  document.head.appendChild(st);
}
