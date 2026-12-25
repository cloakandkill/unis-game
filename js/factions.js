/* =====================================================================
   Uni-mons — FACTIONS: points, missions, ranks, the best faction of the day
   and week, and the leaderboards
   =====================================================================
   Settings: js/factions-data.js · guide: docs/FACTIONS.md
   Rules for the shared part: scores/ in firestore.rules

   How points work: nothing in the game hands out faction points itself.
   Every couple of seconds tick() looks at the counters the save already
   keeps (S.stats, the Unidex...), and whatever went up since last time is
   turned into points (FACTIONS.points). So a new counter only needs a new
   line in factions-data.js.

   Everything about you is in the save and works offline:
     S.fac = { v, day, d, act, src: {actionId: pts today}, week, w, wf,     points today / this week, and the faction you play for this week
               t, pts: {faction: all-time points}, seen: {stat: counter},
               md / mw: { k, f, list: [{ id, text, stat, n, base, done }] }, daily and weekly missions
               pd: { day, d, f }, pw: { week, w, f },                       the last day / week you played before this one
               rank: {faction: rank already rewarded}, champ: {faction: n},
               res: { d: result of yesterday, w: result of last week }, got: { d, w }, hist: [...] }
   Points count the moment something is done. The items and outfit pieces of missions, ranks and prizes
   wait in S.claims (js/rewards.js) until the player claims them.
   Online, one small public doc per player (scores/{uid}) holds the same
   totals; the best faction and the boards are worked out from those docs
   on each phone, so no server code is needed.
   ===================================================================== */
import { FACTIONS as D } from './factions-data.js?v=20261225.1750';
import * as OUT from './outfits.js?v=20261225.1750';
import * as EVO from './evolve.js?v=20261225.1750';
import * as EV from './events.js?v=20261225.1750';
import * as RW from './rewards.js?v=20261225.1750';   // finished missions, ranks and prizes wait there until the player claims them (docs/REWARDS.md)

const DAY = 864e5, K10 = 1e4, K100 = 1e5;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const IDS = Object.keys(D.lands);
const L = (f) => (typeof LANDS !== 'undefined' && LANDS[f]) || { name: f, faction: f, colour: '#888' };
const order = () => (typeof LAND_ORDER !== 'undefined' ? LAND_ORDER.filter((f) => D.lands[f]) : IDS);
let X = null;   // from game.js: { S(), save(), toast(), modal(), openSheet(), closeSheet(), idle(), sfx(), db(), uid(), local() }
const S = () => X?.S?.();

/* =============================== days and weeks =============================== */
export const dayNo = (t = EV.now()) => Math.floor((t - D.startHourUTC * 36e5) / DAY);
export const weekNo = (day = dayNo()) => Math.floor((day + 3) / 7);          // day 0 was a Thursday: weeks start on Monday
const dow = (day) => (day + 3) % 7;
const dayEnd = (day) => (day + 1) * DAY + D.startHourUTC * 36e5;
const weekEnd = (week) => dayEnd(week * 7 + 3);                               // the end of that week's Sunday
function leftText(ms) { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h} h ${m % 60} min` : `${m} min`; }

/* =============================== the save =============================== */
const num = (v) => (Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : 0);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function repair(s) {
  const f = s.fac = obj(s.fac); f.v = 1;
  for (const k of ['day', 'd', 'act', 'week', 'w', 't']) f[k] = num(f[k]);
  for (const k of ['src', 'pts', 'seen', 'rank', 'champ', 'res', 'got']) f[k] = obj(f[k]);
  for (const k of Object.keys(f.pts)) f.pts[k] = num(f.pts[k]);
  if (!IDS.includes(f.wf)) f.wf = s.faction;
  if (!Array.isArray(f.hist)) f.hist = [];
  return f;
}
const P = () => { const s = S(); return s ? (s.fac?.v ? s.fac : repair(s)) : null; };
/* a new day or week: put the old one aside, start again from 0 */
export function roll(s, day = dayNo()) {
  const f = s.fac, week = weekNo(day); let changed = false;
  if (f.day !== day) {
    if (f.day && day > f.day) f.pd = { day: f.day, d: f.d, f: f.wf };
    if (!f.day || day > f.day) { f.d = 0; f.act = 0; f.src = {}; }           // a clock that was set back keeps today's count
    f.day = day; changed = true;
  }
  if (f.week !== week) {
    if (f.week && week > f.week) f.pw = { week: f.week, w: f.w, f: f.wf };
    if (!f.week || week > f.week) { f.w = 0; f.wf = s.faction; }              // the faction you play for is fixed for the week
    f.week = week; changed = true;
  }
  return changed;
}

/* =============================== counters =============================== */
function value(stat, s, fac) {
  stat = stat.replace('{faction}', fac); const [k, arg] = stat.split(':');
  if (k === 'caughtTypes') { const ts = arg.split('|'); return EVO.caughtTotal(s, (u) => (u.types || []).some((t) => ts.includes(t))); }
  if (k === 'friendPlay') return (+s.stats?.friendBattles || 0) + (+s.stats?.trades || 0);
  return +OUT.statOf(stat) || 0;
}
const key = (stat, fac) => stat.replace('{faction}', fac);

/* =============================== points =============================== */
function add(f, pts) {
  pts = Math.min(pts, D.rules.maxPerDay - f.d); if (!(pts > 0)) return 0;
  f.d += pts; f.w += pts; f.t += pts; f.pts[f.wf] = (f.pts[f.wf] || 0) + pts; return pts;
}
/* turn what the counters did since last time into points */
export function earn(s) {
  const f = s.fac; let got = 0, touched = false;
  for (const a of D.points.actions) {
    const k = key(a.stat, f.wf), sk = a.id + '|' + k, v = value(a.stat, s, f.wf), per = a.per || 1;
    if (f.seen[sk] == null || v < f.seen[sk] - 1e-9) { f.seen[sk] = v; touched = true; continue; }   // first look, or an older save came back: start counting from here
    const n = Math.floor((v - f.seen[sk]) / per + 1e-9); if (n <= 0) continue;
    f.seen[sk] += n * per; touched = true;
    const pts = Math.min(n * a.points, a.cap - (f.src[a.id] || 0), D.points.dayCap - f.act); if (!(pts > 0)) continue;
    const real = add(f, pts); f.src[a.id] = (f.src[a.id] || 0) + real; f.act += real; got += real;
  }
  return { got, touched };
}

/* =============================== missions =============================== */
function rng(seed) { return EV.prng(EV.hash32(seed)); }
export function missionsFor(kind, period, fac) {
  const M = D.missions[kind], r = rng(`fac|${kind}|${period}|${fac}`), out = [];
  let pool = M.pool.filter((m) => m.on !== false && (!m.only || m.only.includes(fac)));
  while (out.length < M.count && pool.length) {
    let x = r() * pool.reduce((a, m) => a + (m.weight ?? 1), 0), pick = pool[pool.length - 1];
    for (const m of pool) { x -= m.weight ?? 1; if (x <= 0) { pick = m; break; } }
    pool = pool.filter((m) => m !== pick);
    const [lo, hi] = pick.n, step = pick.step || 1, n = Math.round((lo + Math.floor(r() * (Math.round((hi - lo) / step) + 1)) * step) * 100) / 100;
    out.push({ id: pick.id, stat: key(pick.stat, fac), n, text: pick.text.replace('{n}', n).replace('{land}', L(fac).name) });
  }
  return out;
}
function missions(s) {
  const f = s.fac; let changed = false;
  for (const [slot, kind, period] of [['md', 'daily', f.day], ['mw', 'weekly', f.week]]) {
    const m = f[slot];
    if (!m || m.k !== period || m.f !== f.wf || !Array.isArray(m.list)) {
      f[slot] = { k: period, f: f.wf, list: missionsFor(kind, period, f.wf).map((q) => ({ ...q, base: value(q.stat, s, f.wf), done: false })) }; changed = true;
    }
    const M = D.missions[kind];
    for (const q of f[slot].list) {
      if (q.done) continue;
      const v = value(q.stat, s, f.wf); if (v < q.base) { q.base = v; changed = true; }
      if (v - q.base < q.n - 1e-9) continue;
      q.done = true; changed = true; const pts = add(f, M.points);   // the points count now, so nobody's faction loses a race because a claim was forgotten
      RW.add({ id: misId(slot, period, f.wf, q), src: 'missions', p: slot + period, title: q.text, items: M.reward, points: pts, fac: f.wf }, s);
    }
  }
  return changed;
}
const misId = (slot, period, fac, q) => `mis|${slot}|${period}|${fac}|${q.id}`;
const progress = (q) => { const s = S(); return q.done ? q.n : clamp(value(q.stat, s, s.fac.wf) - q.base, 0, q.n); };

/* =============================== prizes and ranks =============================== */
function itemText(items, lead = 'You got ') {
  const l = RW.itemsText(items); return l ? `${lead}${l}${lead ? '.' : ''}` : '';
}
export const rankAt = (pts) => { let r = 1; D.ranks.forEach((x, i) => { if (pts >= x.points) r = i + 1; }); return r; };
export const rankName = (fac, r) => D.lands[fac]?.ranks?.[r - 1] || `Rank ${r}`;
const myRank = (fac = P()?.wf) => rankAt(P()?.pts?.[fac] || 0);
const pieces = (fac, r) => (typeof OUTFITS !== 'undefined' ? OUTFITS.items : []).filter((i) => i.unlock?.faction === fac && (r == null || i.unlock.rank === r));
const banners = (fac) => (typeof OUTFITS !== 'undefined' ? OUTFITS.items : []).filter((i) => i.unlock?.champion === fac);
const stickers = (fac, r) => (typeof SOCIAL !== 'undefined' ? SOCIAL.stickers || [] : []).filter((x) => x.faction === fac && (r == null || x.rank === r));
export const stickerOpen = (x) => !!x.faction && (P()?.rank?.[x.faction] || 1) >= x.rank;   // js/social.js
const rankId = (fac, r) => `rank|${fac}|${r}`;
function ranks(s) {
  const f = s.fac; let changed = false;
  for (const fac of IDS) {
    if (!f.pts[fac]) continue;
    const now = rankAt(f.pts[fac]), was = f.rank[fac] || 1;
    for (let r = was + 1; r <= now; r++) {
      f.rank[fac] = r; changed = true;   // boosts, trails and stickers open now; the items and outfit pieces are claimed
      RW.add({ id: rankId(fac, r), src: 'ranks', title: `${L(fac).faction} rank ${r}: ${rankName(fac, r)}`, items: D.ranks[r - 1].items, outfits: pieces(fac, r).filter((i) => !OUT.owns(i.id)).map((i) => i.id), rank: [fac, r] }, s);
    }
    if (!f.rank[fac]) { f.rank[fac] = 1; changed = true; }
    for (const i of pieces(fac)) if (i.unlock.rank <= f.rank[fac] && !RW.holder(i.id) && OUT.grant(i.id)) changed = true;   // pieces added to the game after you reached their rank
    if (f.champ[fac]) for (const i of banners(fac)) if (!RW.holder(i.id) && OUT.grant(i.id)) changed = true;
  }
  return changed;
}

/* =============================== perks =============================== */
/* how much stronger your faction boost is (extra Unis of your land, only around you: SHARED_WORLD.factionBoost) */
export function boost() {
  const f = P(); if (!D.on || !f) return 1;
  let b = 1; D.ranks.slice(0, myRank(f.wf)).forEach((r) => { if (r.boost) b = r.boost; });
  if (isBest('d')) b *= D.best.day.boost || 1; if (isBest('w')) b *= D.best.week.boost || 1;
  return Math.min(D.maxBoost || 9, b);
}
export function isBest(which, fac = P()?.wf) {
  const f = P(), r = f?.res?.[which]; if (!r) return false;
  return r.k === (which === 'd' ? dayNo() : weekNo()) - 1 && (r.win || []).includes(fac);
}
/* the trail behind your explorer: game.js calls this every map frame */
let trailAt = 0, trailN = 0;
export function trail(t, moving) {
  const f = P(); if (!D.on || !f || !moving || t < trailAt || f.trailOff) return null;
  if (!hasTrail()) { trailAt = t + 2; return null; }
  trailAt = t + 0.22; const c = D.lands[f.wf].trail; return c[trailN++ % c.length];
}
const hasTrail = () => D.ranks.slice(0, myRank()).some((r) => r.trail);

/* =============================== the best faction =============================== */
/* rows: [{ f, p }] -> [{ f, score, n, top }] sorted, best first */
export function standings(rows) {
  const by = Object.fromEntries(IDS.map((f) => [f, []]));
  for (const r of rows) if (by[r.f] && r.p > 0) by[r.f].push(r.p);
  return IDS.map((f) => { const l = by[f].sort((a, b) => b - a); return { f, n: l.length, score: Math.round(l.reduce((a, p, i) => a + p * (D.best.weights[i] || 0), 0)) }; })
    .sort((a, b) => b.score - a.score || order().indexOf(a.f) - order().indexOf(b.f));
}
export function winners(table) { const top = table[0]?.score || 0; return top >= D.best.minScore ? table.filter((x) => x.score === top).map((x) => x.f) : []; }

/* =============================== online =============================== */
const N = { srv: undefined, uid: null, sentAt: 0, busy: false, off: 0, off_: '', fails: 0, cache: {}, resAt: 0 };
const online = () => { const db = X?.db?.(), uid = X?.uid?.(); if (uid !== N.uid) { N.uid = uid; N.srv = undefined; N.cache = {}; N.fails = 0; N.off = 0; N.off_ = ''; } return db && uid ? db : null; };
const denied = (e) => /permission.denied/.test(String(e?.code || '').replace('_', '-'));
const paused = () => Date.now() < N.off;
function pause(why, min = 10) { N.off = Date.now() + min * 6e4; N.off_ = why; }

/* with no signal the database answers from the phone's copy, which can be old or empty: don't trust it for scores */
const live = (r) => { if (r.metadata?.fromCache) throw { code: 'offline' }; return r; };
/* my own doc, once per session: another phone (or an older copy of the save) may know more points */
async function loadMine(db) {
  const snap = live(await db.doc('scores/' + N.uid).get()); N.srv = snap.exists ? snap.data() : null;
  const s = S(), f = s?.fac, m = N.srv; if (!f || !m) return;
  const before = JSON.stringify([f.d, f.w, f.t, f.wf]);
  if (Math.floor(m.wk / K100) === f.week && IDS.includes(m.f) && m.f !== f.wf) f.wf = m.f;   // you stay in one faction for the week
  if (m.t > f.t) { f.pts[m.f] = (f.pts[m.f] || 0) + (m.t - f.t); f.t = m.t; }
  if (Math.floor(m.dk / K10) === f.day) f.d = Math.max(f.d, m.dk % K10);
  if (Math.floor(m.wk / K100) === f.week) f.w = Math.max(f.w, m.wk % K100);
  if (JSON.stringify([f.d, f.w, f.t, f.wf]) !== before) { ranks(s); X.save(); }
}
/* the next write, always inside what firestore.rules allow (srv = the doc as it is now, or null) */
export function nextDoc(f, srv, me) {
  const R = D.rules, day = f.day, week = f.week; let fac = f.wf, d = Math.min(f.d, R.maxPerDay), w, t, dp = 0, wp = 0;
  const wCap = R.maxPerDay * (dow(day) + 1);
  if (!srv) { w = Math.min(f.w, wCap); t = Math.min(f.t, R.firstTotal); }
  else {
    const od = Math.floor(srv.dk / K10), ow = Math.floor(srv.wk / K100), d0 = srv.dk % K10, w0 = srv.wk % K100;
    if (od > day || ow > week) return null;                                   // this phone's clock is behind: wait
    if (od === day) { d = Math.max(d, d0); dp = srv.dp; t = Math.min(f.t, srv.t + d - d0); }
    else { dp = srv.dk; t = Math.min(f.t, srv.t + R.maxPerDay * Math.min(7, day - od)); }
    if (ow === week) { wp = srv.wp; fac = srv.f; w = Math.min(f.w, wCap, w0 + (od === day ? d - d0 : R.maxPerDay * (day - od + 1))); w = Math.max(w, w0); }
    else { wp = srv.wk; w = Math.min(f.w, wCap); }
    t = Math.max(t, srv.t);
  }
  const dk = day * K10 + d, wk = week * K100 + w;
  return { n: String(me.name || 'Explorer').slice(0, 14) || 'Explorer', f: fac, look: me.look || null, dk, dp, wk, wp, t, by: { [fac]: { d: dk, w: wk, t } } };
}
async function send(force = false) {
  const db = online(), s = S(), f = s?.fac; if (!db || !f || N.busy || paused()) return;
  if (Date.now() - N.sentAt < (force ? D.rules.writeSeconds + 5 : D.boards.sendSeconds) * 1000) return;
  N.busy = true;
  try {
    if (N.srv === undefined) await loadMine(db);
    N.off_ = '';
    if (!f.t) return;
    const doc = nextDoc(f, N.srv, { name: s.name, look: OUT.publicLook() }); if (!doc) return;
    const same = N.srv && ['n', 'f', 'dk', 'wk', 't'].every((k) => N.srv[k] === doc[k]) && JSON.stringify(sortKeys(N.srv.look)) === JSON.stringify(sortKeys(doc.look)); if (same) return;
    N.sentAt = Date.now();
    await db.doc('scores/' + N.uid).set({ ...doc, at: db.now() });
    N.srv = doc; N.fails = 0;
  } catch (e) {
    N.sentAt = Date.now(); N.fails++;
    if (denied(e) && N.srv === undefined) pause('rules');                     // can't even read: the scores rules aren't published yet
    else if (denied(e)) { N.srv = undefined; if (N.fails > 2) pause('refused', 15); }   // read the doc again, then try once more
    else if (N.fails > 3) pause('offline', 3);
    if (N.off_ !== 'rules') console.warn('[factions] score not sent', e?.code || e);
  } finally { N.busy = false; }
}
const sortKeys = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);

/* ---------- reading ---------- */
/* everyone's points in one period, best first: field 'dk' / 'wk' (still in that period) or 'dp' / 'wp' (has played since) */
async function pages(db, field, lo, hi, max) {
  const out = []; let after;
  for (let i = 0; i < max; i++) {
    const r = live(await db.q('scores', { where: [[field, '>=', lo], [field, '<', hi]], orderBy: after ? [[field, 'desc'], ['__id__', 'desc']] : [[field, 'desc']], limit: 30, ...(after ? { startAfter: after } : {}) }).get());
    for (const d of r.docs) { const v = d.data(); out.push({ id: d.id, n: v.n, f: v.f, look: v.look, p: v[field] - lo }); }
    if (r.docs.length < 30) break; after = [r.docs[29].data()[field], r.docs[29].id];
  }
  return out;
}
async function period(db, which, k, past) {
  const m = which === 'd' ? K10 : K100, a = which === 'd' ? 'dk' : 'wk', b = which === 'd' ? 'dp' : 'wp';
  const l = await Promise.all([pages(db, a, k * m, (k + 1) * m, D.boards.pages), past ? pages(db, b, k * m, (k + 1) * m, D.boards.pages) : []]);
  return l.flat().sort((x, y) => y.p - x.p);
}
/* a cached read: { rows, at } | { busy } | { err }. fn(db) -> rows */
function read(id, fn, fresh = false) {
  const c = N.cache[id] || (N.cache[id] = {}); const db = online();
  if (!db) { c.err = 'local'; return c; }
  if (c.err === 'local') c.err = null;
  if (c.busy || (c.rows && !fresh && Date.now() - c.at < D.boards.cacheSeconds * 1000) || (c.failAt && Date.now() - c.failAt < 15000)) return c;
  c.busy = true;
  fn(db).then((rows) => { c.rows = rows; c.at = Date.now(); c.err = null; c.failAt = 0; if (id[0] === 'p') N.off_ = N.off_ === 'rules' ? '' : N.off_; })
    .catch((e) => { c.failAt = Date.now(); c.err = denied(e) ? 'rules' : 'offline'; if (!denied(e)) console.warn('[factions] board', id, e?.code || e); })
    .finally(() => { c.busy = false; redraw(); });
  return c;
}
/* my own row always shows what this phone knows now */
function withMe(rows, p, fac, only = null) {
  const s = S(), l = (rows || []).filter((r) => r.id !== N.uid); p = Math.max(p, rows?.find((r) => r.id === N.uid)?.p || 0);
  if (s && p > 0 && N.uid && (!only || only === fac)) l.push({ id: N.uid, n: s.name, f: fac, look: OUT.publicLook(), p, me: true });
  return l.sort((a, b) => b.p - a.p);
}
const today = (fresh) => { const f = P(), k = dayNo(), c = read('pd' + k, (db) => period(db, 'd', k, false), fresh); return { ...c, all: withMe(c.rows, f.day === k ? f.d : 0, f.wf) }; };
const thisWeek = (fresh) => { const f = P(), k = weekNo(), c = read('pw' + k, (db) => period(db, 'w', k, false), fresh); return { ...c, all: withMe(c.rows, f.week === k ? f.w : 0, f.wf) }; };
const lastWeek = () => { const k = weekNo() - 1, c = read('plw' + k, (db) => period(db, 'w', k, true)); return { ...c, all: c.rows || [] }; };

/* yesterday's and last week's results: worked out once, then kept in the save */
async function results() {
  const s = S(), f = s?.fac, db = online(); if (!f || !db || paused() || Date.now() < N.resAt) return;
  const need = [['d', f.day - 1, 'day'], ['w', f.week - 1, 'week']].filter(([w, k]) => f.res[w]?.k !== k); if (!need.length) return;
  N.resAt = Date.now() + 6e4;
  try {
    for (const [w, k, cfg] of need) {
      const mine = w === 'd' ? (f.pd?.day === k ? f.pd : null) : (f.pw?.week === k ? { d: f.pw.w, f: f.pw.f } : null);
      const rows = await period(db, w, k, true), table = standings(rows), win = winners(table), B = D.best[cfg];
      f.res[w] = { k, win, table: table.map((x) => [x.f, x.score, x.n]) };
      if (win.length) f.hist = [{ w, k, win, score: table[0].score }, ...f.hist.filter((h) => !(h.w === w && h.k === k))].slice(0, 24);
      if (mine && mine.d >= B.join && f.got[w] !== k && win.length) {
        f.got[w] = k; const won = win.includes(mine.f), prize = won ? B.win : B.played, when = w === 'd' ? 'yesterday' : 'last week';
        RW.add({ id: `best|${w}|${k}`, src: 'best', p: w + k, title: won ? `${L(mine.f).faction} won ${when}!` : `You scored ${mine.d} points ${when}`, items: prize, outfits: won && B.banner ? banners(mine.f).filter((i) => !OUT.owns(i.id)).map((i) => i.id) : [] }, s);
        if (won && B.banner) f.champ[mine.f] = (f.champ[mine.f] || 0) + 1;
      } else if (win.length && w === 'd') X.toast(`Best faction yesterday: ${win.map((x) => L(x).faction).join(' and ')}!`, 3200);
      X.save();
    }
    redraw();
  } catch (e) { N.resAt = Date.now() + 10 * 6e4; if (!denied(e)) console.warn('[factions] results', e?.code || e); }
}

/* =============================== ticking =============================== */
export function tick() {
  const s = S(); if (!D.on || !s || !s.unis?.length) return;
  repairOnce(s);
  let dirty = roll(s);
  const e = earn(s); if (e.got || e.touched) dirty = true;
  if (missions(s)) dirty = true; if (ranks(s)) dirty = true;
  if (dirty) { X.save(); if (e.got) redraw(); dock(); }
  if (e.got && s.fac.act >= D.points.dayCap && s.fac.capDay !== s.fac.day) { s.fac.capDay = s.fac.day; X.toast(`You've earned today's ${D.points.dayCap} faction points from playing. Missions still count!`, 4200); }
  if (document.hidden) return;
  send(); results();
}
let repaired = null;
function repairOnce(s) { if (repaired !== s || !s.fac?.v) { repair(s); repaired = s; } }

/* =============================== drawing: small parts =============================== */
export const emblemSvg = (f) => D.lands[f]?.emblem || '';
/* js/takeovers.js: its row on My faction, and whether its lines score yet */
let EXTRA = null; export const setExtra = (e) => { EXTRA = e; };
export function emblem(f, size = 40, crown = false) {
  const l = D.lands[f]; if (!l) return '';
  return `<span class="facEmb" style="--c:${L(f).colour};width:${size}px;height:${size}px">${crown ? '<i>👑</i>' : ''}<svg viewBox="0 0 64 64" width="${size * .74}" height="${size * .74}" aria-hidden="true"><g stroke="#1e1a24" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${l.emblem}</g></svg></span>`;
}
const bar = (frac, colour) => `<div class="facBar"><i style="width:${clamp(frac * 100, frac > 0 ? 3 : 0, 100)}%;background:${colour}"></i></div>`;
function bars(table) {
  const top = Math.max(1, table[0]?.score || 1), win = winners(table), mine = P()?.wf;
  return `<div class="facRace">${table.map((x) => `<div class="facLane ${x.f === mine ? 'mine' : ''}">${emblem(x.f, 34, win.includes(x.f))}<div><div class="facLaneT"><b>${esc(L(x.f).faction)}</b><span>${x.score}</span></div>${bar(x.score / top, L(x.f).colour)}<div class="sub">${x.n ? `${x.n} player${x.n > 1 ? 's' : ''}` : 'Nobody yet'}</div></div></div>`).join('')}</div>`;
}
function perkLines(fac, r) {
  const R = D.ranks[r - 1], out = [];
  if (R.boost) out.push(`Stronger faction boost: ${Math.round((R.boost - 1) * 100)}% more extra ${esc(L(fac).name)} Unis around you`);
  if (R.trail) out.push('A trail in your faction\'s colours behind your explorer');
  for (const x of stickers(fac, r)) out.push(`Chat sticker: ${esc(x.label)}`);
  return out;
}
const spinner = '<div class="facWait"><span class="auSpin"></span> Loading...</div>';
/* the friendly message instead of a board, or '' when the board can be shown */
function trouble(c) {
  if (c.err === 'local') return `<div class="facNote"><b>Play online to join the boards</b><p>${X.local?.() || 'Sign in from Menu > Account. A guest account works too.'} Your points, missions and ranks count on this phone either way.</p></div>`;
  if (c.rows) return '';
  if (c.err === 'rules') return '<div class="facNote"><b>This board opens soon</b><p>Online scores are being switched on. Your points are already counting on this phone, and they\'ll show up here as soon as it opens.</p><button class="btn" data-other="1">See the Unidex board</button></div>';
  if (c.err) return '<div class="facNote"><b>Couldn\'t load this board</b><p>Check your signal. It tries again by itself when you come back here.</p></div>';
  return spinner;
}
const tag = (f) => `<span class="facTag" style="background:${L(f).colour}">${esc(L(f).faction)}</span>`;
function boardRows(rows, unit, o = {}) {
  const size = Math.min(30, D.boards.size), best = o.crown || []; let place = 0, last = null;
  const all = rows.map((r, i) => { if (r.p !== last) { place = i + 1; last = r.p; } return { ...r, place }; });
  const row = (r) => `<div class="facRow ${r.id === N.uid ? 'me' : ''}"><span class="facPl p${r.place}">${r.place}</span>${OUT.avatarSvg(OUT.cleanLook(r.look), L(r.f).colour, 40)}
    <div class="info"><div class="name">${esc(String(r.n || 'Explorer').slice(0, 14))}${r.id === N.uid ? ' <small>(you)</small>' : ''}</div><div>${tag(r.f)}${best.includes(r.f) ? ' <span title="Best faction last week">👑</span>' : ''}</div></div><b class="facVal">${esc(r.p)}<small>${esc(unit)}</small></b></div>`;
  const shown = all.slice(0, size), me = all.find((r) => r.id === N.uid);
  if (!shown.length) return `<div class="facNote"><b>Nobody here yet</b><p>${o.empty || 'Be the first: catch, battle, walk or finish a mission.'}</p></div>`;
  return shown.map(row).join('') + (me && !shown.includes(me) ? `<div class="sub facDots">your place</div>${row({ ...me, place: o.capped ? `${all.length - 1}+` : me.place })}` : '');
}

/* =============================== the sheet =============================== */
const UI = { tab: 'me', board: 'global', cat: 'points', span: 'week', fac: null, how: false };
const TABS = [['me', '⚑', 'My faction'], ['best', '👑', 'Best faction'], ['boards', '🏆', 'Leaderboards'], ['ranks', '🎁', 'Rewards']];
const MINE = ['missions', 'ranks', 'best'], TAB_SRC = { me: 'missions', best: 'best', ranks: 'ranks' };   // the kinds of reward claimed here (js/rewards-data.js)
const root = () => { const r = document.getElementById('facRoot'); return r && !document.getElementById('sheet')?.classList.contains('hidden') ? r : null; };
function redraw() { if (root()) draw(true); }
export function open(tab) {
  const s = S(); if (!s) return; tick(); if (tab) UI.tab = tab; if (tab === 'boards') { UI.board = 'global'; if (UI.cat === 'points' && N.off_ === 'rules') UI.cat = 'dex'; }   // the points board isn't open yet: start on one that is
  injectCss(); const f = P(); if (!f.looked) { f.looked = 1; X.save(); } dock();
  if (!root()) X.openSheet('Factions and leaderboards', '<div id="facRoot"></div>');
  draw();
}
function draw(soft = false) {
  const r = root(); if (!r) return; const body = r.closest('.body'), y = soft && body ? body.scrollTop : 0;
  r.innerHTML = `<div class="facTabs" role="tablist">${TABS.map(([id, ico, label]) => `<button role="tab" aria-selected="${UI.tab === id}" class="${UI.tab === id ? 'sel' : ''}" data-ft="${id}"><b>${ico}</b><span>${label}</span>${TAB_SRC[id] && RW.count([TAB_SRC[id]]) ? `<i class="facDot">${RW.count([TAB_SRC[id]])}</i>` : ''}</button>`).join('')}</div>${UI.tab === 'boards' ? '' : RW.bar(MINE)}${{ me: meTab, best: bestTab, boards: boardsTab, ranks: ranksTab }[UI.tab]()}`;
  if (body) body.scrollTop = y;
  const on = (sel, f) => r.querySelectorAll(sel).forEach((b) => b.onclick = () => f(b));
  EXTRA?.wire?.(r);
  on('[data-ft]', (b) => { UI.tab = b.dataset.ft; draw(); });
  on('[data-fb]', (b) => { UI.board = b.dataset.fb; draw(); });
  on('[data-fc]', (b) => { UI.cat = b.dataset.fc; draw(true); });
  on('[data-fs]', (b) => { UI.span = b.dataset.fs; draw(true); });
  on('[data-ff]', (b) => { UI.fac = b.dataset.ff; draw(true); });
  on('[data-other]', () => { UI.tab = 'boards'; UI.board = 'global'; UI.cat = 'dex'; draw(); });
  on('[data-how]', () => { UI.how = !UI.how; draw(true); });
  on('[data-trail]', () => { const f = P(); f.trailOff = !f.trailOff; X.save(); draw(true); });
  on('[data-wear]', (b) => { if (OUT.wear(b.dataset.wear)) { X.toast('Looking good!'); draw(true); } });
}

function meTab() {
  const s = S(), f = P(), fac = f.wf, pts = f.pts[fac] || 0, r = myRank(fac), next = D.ranks[r], prev = D.ranks[r - 1], C = L(fac).colour;
  const m = (slot, kind, end) => `<h4>${kind === 'daily' ? "Today's missions" : "This week's missions"} <small>new in ${leftText(end - EV.now())}</small></h4>
    ${f[slot].list.map((q) => { const v = progress(q), id = misId(slot, f[slot].k, f[slot].f, q), wait = RW.waiting(id); return `<div class="facMis ${wait ? 'wait' : q.done ? 'done' : ''}"><div class="facMisT"><span>${q.done && !wait ? '✅ ' : ''}${esc(q.text)}</span>${wait ? RW.button(id) : `<b>+${D.missions[kind].points}</b>`}</div>${bar(v / q.n, q.done ? '#3ec46d' : C)}<div class="sub">${Number.isInteger(q.n) ? Math.floor(v) : v.toFixed(1)} / ${q.n} · ${wait ? `+${D.missions[kind].points} points and ` : 'also '}${esc(itemText(D.missions[kind].reward, ''))}</div></div>`; }).join('')}`;
  const crowns = [isBest('d') && 'Best faction yesterday', isBest('w') && 'Best faction last week'].filter(Boolean);
  return `<div class="facHero" style="--c:${C}">${emblem(fac, 74, crowns.length > 0)}<div class="info"><div class="facHN">${esc(L(fac).faction)}</div><div>Rank ${r} · ${esc(rankName(fac, r))}</div>
      ${bar(next ? (pts - prev.points) / (next.points - prev.points) : 1, '#ffd84a')}<div class="facSm">${next ? `${pts} / ${next.points} points to ${esc(rankName(fac, r + 1))}` : `${pts} points · top rank!`}</div>${crowns.length ? `<div class="facSm">👑 ${crowns.join(' · ')}</div>` : ''}</div></div>
    ${fac !== s.faction ? `<p class="note">You play for ${esc(L(fac).faction)} until Monday, then for ${esc(L(s.faction).faction)}.</p>` : ''}
    <div class="facNums"><div><b>${f.d}</b>today</div><div><b>${f.w}</b>this week</div><div><b>${Math.round((boost() - 1) * 100)}%</b>stronger boost</div></div>
    ${EXTRA?.html?.() || ''}${m('md', 'daily', dayEnd(f.day))}${m('mw', 'weekly', weekEnd(f.week))}${RW.rows('missions', (e) => !liveMission(e.p))}
    <h4>Points from playing <small>${f.act} / ${D.points.dayCap} today</small></h4>${bar(f.act / D.points.dayCap, C)}
    <button class="btn facWide" data-how="1" aria-expanded="${UI.how}">${UI.how ? 'Hide' : 'Show'} everything that scores</button>
    ${UI.how ? `<div class="facHow">${D.points.actions.filter((a) => !EXTRA?.hides?.(a)).map((a) => `<div><span>${a.icon}</span><span>${esc(a.text.replace('{land}', L(fac).name))}</span><b>+${a.points}</b><small>${f.src[a.id] || 0}/${a.cap}</small></div>`).join('')}</div><p class="note">The small numbers are today's points from that action and the most it can give in a day. Everything counts in and outside the park, apart from land leaders.</p>` : ''}`;
}

function bestTab() {
  const f = P(), d = today(), w = thisWeek(), B = D.best;
  const race = (c, end, title) => `<h4>${title} <small>ends in ${leftText(end - EV.now())}</small></h4>${trouble(c) || bars(standings(c.all))}`;
  const past = (which, label) => { const r = f.res[which], k = (which === 'd' ? dayNo() : weekNo()) - 1; if (r?.k !== k) return ''; return `<div class="facWin">${r.win.length ? r.win.map((x) => emblem(x, 46, true)).join('') : ''}<div><div class="sub">${label}</div><b>${r.win.length ? r.win.map((x) => esc(L(x).faction)).join(' and ') : 'Nobody'}</b></div></div>`; };
  const wins = {}; f.hist.forEach((h) => h.win.forEach((x) => { wins[x] = wins[x] || { d: 0, w: 0 }; wins[x][h.w]++; }));
  const same = d.err && !d.rows && trouble(d) === trouble(w);
  return `${RW.rows('best')}<div class="facWins">${past('d', 'Yesterday')}${past('w', 'Last week')}</div>
    ${same ? `<h4>Today and this week</h4>${trouble(d)}` : race(d, dayEnd(dayNo()), "Today's race") + race(w, weekEnd(weekNo()), "This week's race")}
    <h4>How it's scored</h4><p class="note">A faction's score adds up its players' points, but the best player counts in full, the second ${pct(B.weights[1])}, the third ${pct(B.weights[2])}, and the fourth and fifth ${pct(B.weights[3])}. So a small faction can win, and one more player always helps.</p>
    <h4>What the best faction gets</h4>
    <div class="facHow two"><div><span>☀️</span><span><b>Best of the day.</b> ${esc(itemText(B.day.win, ''))}, and a ${pct(B.day.boost - 1)} stronger faction boost the next day.</span></div><div><span>📅</span><span><b>Best of the week.</b> ${esc(itemText(B.week.win, ''))}, a ${pct(B.week.boost - 1)} stronger boost for a week, a crown on the boards, and your faction's Champion banner to wear.</span></div></div>
    <p class="note">You need ${B.day.join} points in the day (${B.week.join} in the week) for a prize. Everyone else who scored that much gets a smaller one. Prizes arrive the next time you play, the day or week after, and wait here until you claim them.</p>
    ${Object.keys(wins).length ? `<h4>Wins you've seen</h4><div class="facHow two">${order().filter((x) => wins[x]).map((x) => `<div>${emblem(x, 28)}<span>${esc(L(x).faction)}: ${wins[x].d} day${wins[x].d === 1 ? '' : 's'}, ${wins[x].w} week${wins[x].w === 1 ? '' : 's'}</span></div>`).join('')}</div>` : ''}`;
}
const pct = (v) => `${Math.round(v * 100)}%`;

function boardsTab() {
  const f = P(), seg = (list, cur, at) => `<div class="facSeg">${list.map(([id, label]) => `<button class="${cur === id ? 'sel' : ''}" data-${at}="${id}">${label}</button>`).join('')}</div>`;
  const crown = isBestList(), size = Math.min(30, D.boards.size);
  let h = seg([['global', 'Global'], ['faction', 'Faction'], ['week', 'This week']], UI.board, 'fb');
  if (UI.board === 'global') {
    const G = D.boards.global.find((g) => g.id === UI.cat) || D.boards.global[0];
    h += `<div class="facChips">${D.boards.global.map((g) => `<button class="${g === G ? 'sel' : ''}" data-fc="${g.id}">${esc(g.label)}</button>`).join('')}</div>`;
    const c = read((G.from === 'scores' ? 'pg' : 'c') + G.field, async (db) => live(await db.q(G.from, { orderBy: [[G.field, 'desc']], limit: size }).get()).docs.map((d) => { const v = d.data(); return { id: d.id, n: v.n ?? v.name, f: v.f ?? v.faction, look: v.look, p: +v[G.field] || 0 }; }).filter((r) => r.p > 0 && D.lands[r.f]));
    const mine = G.from === 'scores' ? f.t : { dex: EVO.foundCount(S()), caught: S().stats.caught | 0, level: Math.max(1, ...S().unis.map((u) => u.lvl | 0)), pvp: S().social?.pvpWins | 0 }[G.field] || 0;
    h += trouble(c) || `<p class="note">${G.from === 'scores' ? 'All the faction points ever earned.' : 'Everyone who plays online.'}</p>${boardRows(withMe(c.rows, mine, S().faction), G.unit, { crown, capped: (c.rows || []).length >= size })}`;
  } else if (UI.board === 'faction') {
    const fac = UI.fac || f.wf, all = UI.span === 'all';
    h += `<div class="facChips ico">${order().map((x) => `<button class="${x === fac ? 'sel' : ''}" data-ff="${x}" aria-label="${esc(L(x).faction)}">${emblem(x, 38)}<span>${esc(L(x).faction)}</span></button>`).join('')}</div>${seg([['week', 'This week'], ['all', 'All time']], UI.span === 'all' ? 'all' : 'week', 'fs')}`;
    const empty = fac === f.wf ? null : 'Nobody in this faction has scored yet.';
    if (all) {
      const c = read('pf' + fac, async (db) => live(await db.q('scores', { orderBy: [[`by.${fac}.t`, 'desc']], limit: size }).get()).docs.map((d) => { const v = d.data(); return { id: d.id, n: v.n, f: v.f, look: v.look, p: v.t }; }));
      h += trouble(c) || boardRows(withMe(c.rows, f.t, f.wf, fac), 'pts', { crown, empty, capped: (c.rows || []).length >= size });
    } else { const c = thisWeek(); h += trouble(c) || boardRows(c.all.filter((r) => r.f === fac), 'pts', { crown, empty }); }
  } else {
    const last = UI.span === 'last', day = UI.span === 'day', c = last ? lastWeek() : day ? today() : thisWeek();
    h += seg([['day', 'Today'], ['week', 'This week'], ['last', 'Last week']], last ? 'last' : day ? 'day' : 'week', 'fs');
    h += trouble(c) || `<p class="note">${last ? 'The final list.' : `Starts again in ${leftText((day ? dayEnd(dayNo()) : weekEnd(weekNo())) - EV.now())}.`}</p>${boardRows(c.all, 'pts', { crown })}`;
  }
  return h + '<p class="note">Boards show the name, look and faction that other players can already see. Never your email or where you are.</p>';
}
const isBestList = () => { const f = P(); return f.res.w?.k === weekNo() - 1 ? f.res.w.win : []; };

function ranksTab() {
  const f = P(), fac = f.wf, r = myRank(fac), pts = f.pts[fac] || 0;
  const item = (i, own) => `<button class="facItem ${own ? '' : 'lock'}" ${own ? `data-wear="${esc(i.id)}"` : 'disabled'}>${OUT.iconHtml(i, 0, 64)}<span>${esc(i.name)}</span>${own ? '<small>Wear</small>' : ''}</button>`;
  return `<p class="note">Everything here is only for ${esc(L(fac).faction)} players. You keep what you unlock.</p>
    ${D.ranks.map((R, i) => { const n = i + 1, open_ = n <= r, ps = pieces(fac, n), lines = perkLines(fac, n);
      return `<div class="facRank ${open_ ? 'open' : ''} ${n === r ? 'now' : ''}" style="--c:${L(fac).colour}"><div class="facRkH"><b class="facRkN">${n}</b><div><b>${esc(rankName(fac, n))}</b><div class="sub">${R.points ? `${R.points} points${open_ ? '' : ` · ${R.points - pts} to go`}` : 'Where everyone starts'}</div></div>${RW.waiting(rankId(fac, n)) ? RW.button(rankId(fac, n)) : open_ ? '<span>✅</span>' : '<span>🔒</span>'}</div>
        ${ps.length ? `<div class="facItems">${ps.map((p) => item(p, OUT.owns(p.id))).join('')}</div>` : ''}${lines.length || R.items ? `<ul>${lines.map((t) => `<li>${t}</li>`).join('')}${R.items ? `<li>${esc(itemText(R.items, ''))}</li>` : ''}</ul>` : ''}
        ${R.trail && open_ ? `<button class="btn" data-trail="1">${f.trailOff ? 'Turn my trail on' : 'Turn my trail off'}</button>` : ''}</div>`; }).join('')}
    <div class="facRank ${f.champ[fac] ? 'open' : ''}" style="--c:#ffd84a"><div class="facRkH"><b class="facRkN">👑</b><div><b>Champions of the week</b><div class="sub">Be in the best faction of a week with ${D.best.week.join} points or more</div></div>${f.champ[fac] ? `<span>${f.champ[fac]}×</span>` : '<span>🔒</span>'}</div><div class="facItems">${banners(fac).map((p) => item(p, OUT.owns(p.id))).join('')}</div></div>`;
}

/* =============================== the Menu rows =============================== */
export function menuRow() {
  const s = S(); if (!D.on || !s) return ''; repairOnce(s); injectCss();
  const f = s.fac, fac = f.wf, r = myRank(fac), left = f.md?.list?.filter((q) => !q.done).length || 0;
  const c = [isBest('w') && 'best faction last week', isBest('d') && 'best faction yesterday'].filter(Boolean)[0];
  return `<h4>Faction</h4><div class="row facMenu" id="goFac" style="cursor:pointer">${emblem(fac, 48, !!c)}<div class="info"><div class="name">${esc(L(fac).faction)} · ${esc(rankName(fac, r))}</div><div class="sub">${f.d} points today${left ? ` · ${left} mission${left > 1 ? 's' : ''} to do` : f.md ? ' · missions done!' : ''}${c ? ` · ${c}` : ''}</div></div>${RW.tag(MINE)}</div>
    <div class="row facMenu" id="goBoards" style="cursor:pointer"><span class="facEmb" style="--c:#e8c35a;width:48px;height:48px;font-size:24px">🏆</span><div class="info"><div class="name">Leaderboards</div><div class="sub">Global, your faction, and this week</div></div></div>`;
}
/* the buttons on the map screen (#facDock in index.html). game.js says whether the map is showing. */
let dockShow = false, dockKey = '';
export function dock(show = dockShow) {
  if (typeof document === 'undefined') return; dockShow = show;
  const d = document.getElementById('facDock'), B = D.mapButton || {}; if (!d) return;
  const s = S(), on = !!(show && D.on && B.on !== false && s && IDS.includes(s.faction)); if (d.classList.contains('hidden') === on) d.classList.toggle('hidden', !on);
  if (!on) return;
  const f = P(), n = RW.count(MINE), mark = B.mark === false ? '' : !f.looked ? B.firstMark || '' : n ? String(Math.min(9, n)) : '', crown = isBest('w') || isBest('d'), k = [f.wf, mark, crown].join();
  if (k === dockKey) return; dockKey = k; injectCss();
  const b = document.getElementById('facBtn'), t = document.getElementById('boardBtn');
  b.innerHTML = `${emblem(f.wf, 36, crown)}<span>${esc(B.faction || 'Faction')}</span>${mark ? `<i class="mark${/\d/.test(mark) ? '' : ' word'}" style="font-style:normal">${esc(mark)}</i>` : ''}`;
  b.title = `${L(f.wf).faction} faction: missions, points and rewards`; b.setAttribute('aria-label', b.title + (n && f.looked ? `. ${n} to claim` : ''));
  b.onclick = () => open('me'); t.onclick = () => open('boards'); t.style.display = B.boards === '' ? 'none' : ''; t.lastElementChild.textContent = B.boards || 'Scores';
}
export function wireMenu(body) { body.querySelector('#goFac')?.addEventListener('click', () => open('me')); body.querySelector('#goBoards')?.addEventListener('click', () => open('boards')); }

/* a new game on this account: forget the old points online too */
export async function reset() { try { const db = online(); if (db && N.off_ !== 'rules') await db.doc('scores/' + N.uid).delete(); } catch (e) { } }

const liveMission = (p) => { const f = P(); return p === 'md' + f.day || p === 'mw' + f.week; };
const openFor = (kind) => open({ ranks: 'ranks', best: 'best' }[kind] || 'me');   // the notification's Claim button
let started = false;
export function init(ctx) {
  X = ctx; repaired = null; if (S()) repairOnce(S());
  RW.source('missions', { open: openFor, live: liveMission, redraw: () => { redraw(); dock(); }, emblem: (f) => emblem(f, 44), factionName: (f) => L(f).faction });
  RW.source('ranks', { open: openFor, extra: (e) => { const [fac, r] = e.rank, l = perkLines(fac, r); return `${emblem(fac, 56)}<h3>${esc(`Rank ${r}: ${rankName(fac, r)}`)}</h3>${l.length ? `<ul>${l.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}`; } });
  RW.source('best', { open: openFor, live: (p) => p === 'd' + (dayNo() - 1) || p === 'w' + (weekNo() - 1) });
  if (started) return; started = true;
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(true); });
}
export const _test = { N, UI, send, results, period, read, value };

/* =============================== styles (kept here so index.html stays small) =============================== */
function injectCss() {
  if (document.getElementById('facCss')) return;
  const st = document.createElement('style'); st.id = 'facCss';
  st.textContent = `
.facTabs{position:sticky;top:-12px;z-index:2;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:-12px -16px 10px;padding:8px 8px 6px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 15%,transparent)}
.facTabs button{display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 2px;border-radius:12px;border:2.5px solid transparent;font-size:12px;font-weight:600;line-height:1.1;color:var(--mute);min-height:48px}
.facTabs button b{font-size:19px;line-height:1.2}.facTabs .sel{background:var(--panel2);border-color:var(--line);color:var(--txt);box-shadow:0 2px 0 var(--line)}
.facEmb{position:relative;display:inline-grid;place-items:center;flex:none;border-radius:50%;background:radial-gradient(circle at 35% 28%,color-mix(in srgb,var(--c) 55%,#fff),var(--c) 60%,color-mix(in srgb,var(--c) 65%,#000));border:2.5px solid var(--line);box-shadow:0 2px 0 var(--line)}
.facEmb i{position:absolute;top:-13px;left:50%;transform:translateX(-50%);font-style:normal;font-size:18px;line-height:1}
.facBar{height:10px;border-radius:6px;background:color-mix(in srgb,var(--txt) 16%,transparent);overflow:hidden;margin:4px 0}.facBar i{display:block;height:100%;border-radius:6px;transition:width .4s}
.facHero{display:flex;gap:14px;align-items:center;padding:16px 14px;border-radius:18px;border:2.5px solid var(--line);box-shadow:0 4px 0 var(--line);color:#fff;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 80%,#000),color-mix(in srgb,var(--c) 35%,#120c1e));margin-bottom:10px}
.facHero .info{flex:1;min-width:0}.facHN{font-size:22px;font-weight:700;line-height:1.15}.facSm{font-size:13px}.facHero .facBar{background:rgba(0,0,0,.4)}
.facNums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:6px}.facNums div{background:var(--panel2);border-radius:12px;padding:8px 4px;text-align:center;font-size:12px;color:var(--mute)}.facNums b{display:block;font-size:20px;color:var(--txt)}
#facRoot h4{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:16px 0 8px}#facRoot h4 small{font-weight:500;font-size:12px;color:var(--mute)}
.facMis{padding:9px 11px;border-radius:14px;background:var(--panel2);margin-bottom:8px}.facMis.done{opacity:.75}.facMis.wait{outline:2.5px solid #ffd84a;outline-offset:-1px}.facMis.wait .facMisT{align-items:center}
.facTabs button{position:relative}.facDot{position:absolute;top:0;right:12%;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#e0341e;color:#fff;font:700 11px/18px 'Fredoka',system-ui,sans-serif}.facMisT{display:flex;justify-content:space-between;gap:10px;font-weight:600}.facMisT b{flex:none}
.facMis .sub,.facLane .sub{font-size:12px;color:var(--mute)}.facWide{width:100%;margin-top:6px}
.facHow{margin-top:8px}.facHow>div{display:grid;grid-template-columns:28px 1fr auto 52px;align-items:center;gap:6px;padding:7px 4px;border-bottom:1.5px solid color-mix(in srgb,var(--txt) 10%,transparent);font-size:15px}.facHow small{text-align:right;color:var(--mute)}
.facHow.two>div{grid-template-columns:32px 1fr;align-items:start}
.facRace{display:grid;gap:8px;text-align:left}.facLane{display:grid;grid-template-columns:36px 1fr;gap:12px;align-items:center;padding:8px 10px;border-radius:14px;background:var(--panel2)}.facLane.mine{outline:2.5px solid #ffd84a;outline-offset:-1px}.facLaneT{display:flex;justify-content:space-between}
.facWins{display:flex;gap:8px;flex-wrap:wrap}.facWin{flex:1 1 150px;display:flex;gap:10px;align-items:center;padding:16px 12px 10px;border-radius:14px;background:var(--panel2)}
.facNote{padding:16px;border-radius:14px;background:var(--panel2);text-align:center}.facNote .btn{margin-top:12px}.facNote p{margin:6px 0 0;color:var(--mute);font-size:14px}.facWait{padding:22px;text-align:center;color:var(--mute)}
.facSeg{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--panel2);margin-bottom:8px}.facSeg button{flex:1;min-height:42px;border-radius:11px;font-weight:600;font-size:14px;color:var(--mute)}.facSeg .sel{background:var(--panel);color:var(--txt);box-shadow:0 2px 0 var(--line);border:2px solid var(--line)}
.facChips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:none}.facChips button{flex:none;min-height:40px;padding:4px 14px;border-radius:999px;border:2px solid color-mix(in srgb,var(--txt) 22%,transparent);font-weight:600;font-size:14px}.facChips .sel{background:#ffd84a;color:#1e1a24;border-color:var(--line)}
.facChips.ico{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));overflow:visible}.facChips.ico button{display:flex;flex-direction:column;align-items:center;gap:3px;border-radius:14px;padding:6px 2px;font-size:11px;line-height:1.1}
.facRow{display:grid;grid-template-columns:30px 40px 1fr auto;gap:9px;align-items:center;padding:7px 10px;border-radius:14px;background:var(--panel2);margin-bottom:6px}.facRow.me{outline:2.5px solid #ffd84a;outline-offset:-1px}
.facRow .name{font-weight:700;overflow-wrap:anywhere}.facRow .name small{font-weight:500;color:var(--mute)}.facPl{font-weight:700;text-align:center;color:var(--mute)}
.facPl.p1,.facPl.p2,.facPl.p3{width:30px;height:30px;line-height:26px;border-radius:50%;border:2px solid var(--line);color:#1e1a24;background:#ffd84a}.facPl.p2{background:#d5dae2}.facPl.p3{background:#e0a060}
.facVal{font-size:18px;text-align:right}.facVal small{display:block;font-size:11px;font-weight:500;color:var(--mute);line-height:1}
.facTag{display:inline-block;padding:0 8px;border-radius:999px;color:#fff;font-size:11.5px;font-weight:600;line-height:18px;text-shadow:0 1px 1px rgba(0,0,0,.55)}.facDots{text-align:center;padding:4px}
.facRank{padding:11px 12px;border-radius:16px;background:var(--panel2);margin-bottom:9px;border:2.5px solid transparent}.facRank.now{border-color:#ffd84a}.facRkH{display:flex;gap:11px;align-items:center}.facRkH>div{flex:1}.facRkH .sub{font-size:13px;color:var(--mute)}
.facRkN{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:2.5px solid var(--line);background:color-mix(in srgb,var(--txt) 12%,var(--panel));flex:none}.facRank.open .facRkN{background:var(--c);color:#fff;text-shadow:0 1px 2px #000}
.facRank ul{margin:8px 0 2px;padding-left:20px;font-size:14px}.facItems{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}.facItem{width:104px;padding:6px;border-radius:12px;background:var(--panel);border:2px solid color-mix(in srgb,var(--txt) 15%,transparent);font-size:12px;font-weight:600;line-height:1.15;text-align:center;color:var(--txt)}.facItem>*{display:block;margin:0 auto}.facItem small{color:var(--mute)}.facItem.lock{opacity:.6}`;
  document.head.appendChild(st);
}
