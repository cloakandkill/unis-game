/* =====================================================================
   Uni-mons — SOCIAL: friends, requests, search, chat, gifts, nearby,
   friendship levels, long-distance trades (friend battles: js/pvp.js)

   Firestore layout and rules: firestore.rules · guide: docs/SOCIAL.md
   Tuning: SOCIAL in data.js.

   Reads are kept low for the free plan (50k reads a day):
     · one listener on friends/ (my pairs: requests, friendships, chat
       summaries, unread counts, gifts and nearby squares all live there)
     · two listeners on trades/ (from me, to me), one on battles/
     · one listener on an open chat (30 messages a page)
     · friend cards are fetched in groups of 30 and cached for 2 minutes
   game.js calls: init(ctx), start(db, uid), publish(), open(tab),
   onSpot(lat, lon, tap), spotMoved(), chestGift(land), busy(), stop()
   ===================================================================== */
import * as OUT from './outfits.js?v=20261225.2244';
import * as PVP from './pvp.js?v=20261225.2244';
import { word as FNW } from './finder.js?v=20261225.2244';   // the words of the page where you pick a Uni to trade
import * as PF from './profile.js?v=20261225.2244';   // the page of a friend, with them and their buddy in 3D (docs/PROFILES.md)
import * as NB from './notify-bus.js?v=20261225.2244';   // notifications: tell a friend's phone, or show something while the game is in the background (js/notify.js)
import * as EVO from './evolve.js?v=20261225.2244';   // the classic first form in trades and player cards
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js

const D = typeof SOCIAL !== 'undefined' ? SOCIAL : null;
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const today = () => Math.floor(Date.now() / 864e5);
const pairId = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
let SP = null;
const SPECIES = () => SP || (SP = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u])));

let X = null, DB = null, UID = null;
const F = { tradeQ: [], tradePopping: false,
  pairs: {}, pairsLive: false, cards: {}, cardAt: {}, cardLoading: new Set(), boards: {},
  trades: {}, tradeSides: { from: {}, to: {} }, tradeLive: { from: false, to: false },
  battles: {}, blocks: [], subs: [], started: false, lastCard: '', lastCardAt: 0,
  pend: {}, pendTimer: null, chat: null, ui: { tab: 'friends', view: null }, search: { q: '', res: null, busy: false, err: '' },
  seen: { req: new Set(), msg: {}, gift: new Set(), trade: new Set() }, near: { cell: '', at: 0, try: 0, fix: null, exact: false, exactRefused: false }, lastSend: 0, timers: [],
};
const S = () => X?.S?.();
/* the social part of the save */
function soc() {
  const s = S(); if (!s) return { caps: {}, gifts: {}, tradeLog: [], battleLog: [], rec: {} };
  const o = s.social = s.social || {};
  o.caps = o.caps || {}; o.gifts = o.gifts || { boxes: 0 }; o.tradeLog = o.tradeLog || []; o.battleLog = o.battleLog || []; o.rec = o.rec || {}; o.tAt = o.tAt || {}; o.tradeCost = o.tradeCost || {};
  return o;
}
const bump = (k) => { const s = S(); if (s) { s.stats = s.stats || {}; s.stats[k] = (s.stats[k] || 0) + 1; } };   // counters that faction points and missions watch
const toast = (t, ms) => X?.toast?.(t, ms);
const warn = (what, e) => console.warn('[social]', what, e?.code || e);

/* =============================== start / stop =============================== */
setInterval(() => { try { pumpTrades(); } catch (e) { } }, 1500);   // offers that waited for a battle or a catch to finish
export function init(ctx) {
  X = ctx; injectCss();
  PVP.init({ db: () => DB, uid: () => UID, X, name: nameOf, portrait, award, perks: perksOf, soc, refresh, toast });
}
export const online = () => !!(DB && UID);
export const busy = () => PVP.showing();
export function start(db, uid) {
  if (F.started || !db || !uid || !D) return;
  DB = db; UID = uid; F.started = true;
  F.subs.push(DB.q('friends', { where: [['users', 'array-contains', UID]], meta: true }).onSnapshot((r) => {
    F.pairs = {}; r.docs.forEach((d) => { F.pairs[d.id] = d.data(); });
    const wasLive = F.pairsLive; F.pairsLive = !r.metadata.fromCache;
    onPairs(); if (F.pairsLive && !wasLive) migrate();
  }, (e) => warn('friends listener', e)));
  // only trades you're part of (firestore.rules lets nobody else read them): one query for each side
  const tradeSide = (field) => DB.query('trades', field, '==', UID).onSnapshot((q) => {
    F.tradeSides[field] = Object.fromEntries(q.docs.map((d) => [d.id, d.data()])); F.tradeLive[field] = !q.metadata.fromCache;
    F.trades = { ...F.tradeSides.to, ...F.tradeSides.from }; processTrades(); notifyTrades(); badge(); refresh();
  }, (e) => warn('trades listener', e));
  F.subs.push(tradeSide('from'), tradeSide('to'));
  F.subs.push(DB.q('battles', { where: [['users', 'array-contains', UID]] }).onSnapshot((r) => {
    F.battles = {}; r.docs.forEach((d) => { F.battles[d.id] = d.data(); });
    PVP.sync(F.battles); loadCards(Object.values(F.battles).flatMap((b) => b.users)); badge(); refresh();
  }, (e) => warn('battles listener', e)));
  DB.doc('blocks/' + UID).get().then((s) => { F.blocks = s.exists ? (s.data().ids || []) : []; refresh(); }).catch(() => {});
  publish(true);
  F.timers.push(setInterval(() => { if (!document.hidden) { publish(true); nearTick(); } }, (D.heartbeatMinutes || 4) * 60000));
  F.timers.push(setInterval(() => { if (!document.hidden) { nearTick(); onNearby(); } }, 60000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && F.started) { publish(true); nearTick(); } });
  badge();
}
export function stop() { F.subs.forEach((u) => { try { u(); } catch (e) { } }); F.subs = []; F.timers.forEach(clearInterval); F.timers = []; closeChatListener(); F.started = false; }

/* =============================== trainer cards =============================== */
/* my public card (only what other players should see) */
export function publish(force = false) {
  const s = S(); if (!DB || !UID || !s || !X.canPublish()) return;
  if (Date.now() - (F.cardFailAt || 0) < 60000) return;   // a refused write: try again in a minute, not on every save
  const b = s.unis.find((u) => u.uid === s.buddy);
  const name = String(s.name || 'Explorer').slice(0, 14);
  const card = { name, nl: name.toLowerCase(), faction: String(s.faction).slice(0, 12), code: String(s.code || '').slice(0, 6), level: clamp(Math.max(1, ...s.unis.map((u) => u.lvl | 0)), 1, 100),
    caught: Math.max(0, s.stats?.caught | 0), dex: EVO.foundCount(s), pvp: Math.max(0, soc().pvpWins | 0),
    buddy: PF.packBuddy(b, { power: b && X.power(b), rank: s.fac?.rank?.[s.faction] }), look: OUT.publicLook(), v: 2 };
  if (card.code.length !== 6) return;
  const key = JSON.stringify(card), due = Date.now() - F.lastCardAt > (D.heartbeatMinutes || 4) * 60000 - 5000;
  if (key === F.lastCard && !(force && due)) return;
  F.lastCard = key; F.lastCardAt = Date.now();
  // seen: 10-minute blocks (cards are public)
  DB.doc('players/' + UID).set({ ...card, seen: Math.floor(Date.now() / 600000) }).catch((e) => { F.lastCard = ''; F.cardFailAt = Date.now(); warn('card', e); if (/invalid.argument/.test(e?.code || '')) X.blockWrites?.(); });
}
/* fetch cards for these players (30 per query; cached 2 minutes) */
async function loadCards(ids, force = false) {
  if (!DB) return;
  const need = [...new Set(ids)].filter((id) => id && id !== UID && !F.cardLoading.has(id) && (force || !F.cardAt[id] || Date.now() - F.cardAt[id] > 120000));
  if (!need.length) return;
  need.forEach((id) => F.cardLoading.add(id));
  try {
    for (let i = 0; i < need.length; i += 30) {
      const chunk = need.slice(i, i + 30);
      const r = await DB.q('players', { where: [['__id__', 'in', chunk]], limit: 30 }).get();
      const got = new Set();
      r.docs.forEach((d) => { F.cards[d.id] = d.data(); got.add(d.id); });
      chunk.forEach((id) => { F.cardAt[id] = Date.now(); if (!got.has(id) && !F.cards[id]) F.cards[id] = null; });
    }
  } catch (e) { warn('cards', e); }
  need.forEach((id) => F.cardLoading.delete(id));
  refresh();
}
const card = (id) => F.cards[id] || null;
const nameOf = (id) => card(id)?.name || (F.cardAt[id] ? 'A player' : '...');
const landOf = (p) => (p && Object.prototype.hasOwnProperty.call(LANDS, p.faction) && LANDS[p.faction]) || null;
function portrait(id, size = 56, p = card(id)) {
  const col = landOf(p)?.colour || '#9aa4ad';
  return `<span class="socPort" style="--pc:${col}">${OUT.avatarSvg(p ? p.look || {} : null, col, size)}${onlineOf(p) === 'on' ? '<i class="socOn"></i>' : ''}</span>`;
}
const seenMs = (p) => (p?.seen ? (p.seen < 1e10 ? p.seen * 600000 + 300000 : p.seen) : 0);   // cards store 10-minute blocks
function onlineOf(p) { if (!p?.seen) return 'off'; return Date.now() - seenMs(p) < (D.onlineMinutes || 15) * 60000 ? 'on' : 'off'; }
function seenText(p) {
  if (!p?.seen) return '';
  const m = (Date.now() - seenMs(p)) / 60000;
  if (m < (D.onlineMinutes || 15)) return 'Online recently';
  if (m < 60) return 'Seen in the last hour';
  if (m < 60 * 24) return 'Seen today';
  if (m < 60 * 24 * 7) return 'Seen this week';
  return 'Seen a while ago';
}

/* =============================== pairs: requests and friendships =============================== */
const otherOf = (p) => (p.users[0] === UID ? p.users[1] : p.users[0]);
const pairOf = (fid) => F.pairs[pairId(UID, fid)];
const isBlocked = (fid) => F.blocks.includes(fid);
export const blocked = isBlocked;   // js/ranked.js never matches you with someone you blocked
const friendsList = () => Object.values(F.pairs).filter((p) => p.st === 'friends').map(otherOf).filter((f) => !isBlocked(f));
const incoming = () => Object.values(F.pairs).filter((p) => p.st === 'pending' && p.by !== UID).map(otherOf).filter((f) => !isBlocked(f));
const outgoing = () => Object.values(F.pairs).filter((p) => p.st === 'pending' && p.by === UID).map(otherOf);
const unreadOf = (fid) => pairOf(fid)?.un?.[UID] || 0;
const giftFor = (fid) => pairOf(fid)?.gift?.[UID] || null;

function onPairs() {
  loadCards(Object.values(F.pairs).map(otherOf));
  if (F.pairsLive) {
    // little nudges for new things
    for (const fid of incoming()) if (!F.seen.req.has(fid)) { if (F.seen.ready) { toast(`${nameOf(fid)} wants to be friends`); NB.live('request', { who: fid, name: nameOf(fid) }); } F.seen.req.add(fid); }
    for (const p of Object.values(F.pairs)) {
      const fid = otherOf(p), lm = p.lm;
      if (lm && lm.by !== UID && (F.seen.msg[fid] || 0) < lm.at) { if (F.seen.ready && !isBlocked(fid)) { if (F.chat?.fid !== fid) toast(`${nameOf(fid)}: ${lm.k === 's' ? 'sent a sticker' : lm.t}`); NB.live('message', { who: fid, name: nameOf(fid), text: lm.t }); } F.seen.msg[fid] = lm.at; }
      if (p.gift?.[UID] && !F.seen.gift.has(fid)) { if (F.seen.ready) { toast(`${nameOf(fid)} sent you a gift!`); NB.live('gift', { who: fid, name: nameOf(fid) }); } F.seen.gift.add(fid); }
    }
    F.seen.ready = true;
  }
  onNearby(); badge(); refresh(); if (F.chat) drawChat();
}
function notifyTrades() {
  // every offer to you pops up once per app session (also ones that came while the game was closed);
  // the pop-up waits until you're not in a battle, a catch, a hatch or a menu (see pumpTrades)
  for (const [id, t] of Object.entries(F.trades)) if (t.to === UID && t.status === 'offered' && !F.seen.trade.has(id)) { if (F.seen.tradeReady) NB.live('trade', { who: t.from, name: nameOf(t.from) }); F.seen.trade.add(id); if (!F.tradeQ.includes(id)) F.tradeQ.push(id); }
  if (F.tradeLive.to) F.seen.tradeReady = true;
  pumpTrades();
}
/* trade offer pop-ups, one at a time */
function pumpTrades() {
  if (F.tradePopping || !F.tradeQ.length || !X.canShowBattle?.()) return;
  while (F.tradeQ.length) {   // drop offers that were cancelled, answered or expired while waiting
    const t = F.trades[F.tradeQ[0]];
    if (t && t.to === UID && t.status === 'offered' && !isBlocked(t.from)) break;
    F.tradeQ.shift();
  }
  if (!F.tradeQ.length) return;
  const id = F.tradeQ.shift(), t = F.trades[id], cost = tradeCost(t.from);
  F.tradePopping = true;
  X.modal(`Trade offer from ${nameOf(t.from)}`, `${nameOf(t.from)} wants to trade you this Uni${cost ? ` (costs ${costLabel(cost)})` : ''}. If you accept, you pick one of yours to send back.`,
    [{ label: 'Pick a Uni to trade', value: 'yes', cls: 'gold' }, { label: 'Decline', value: 'no' }, { label: 'Later', value: null }], tradeUniCard(t.offer))
    .then(async (v) => {
      F.tradePopping = false;
      if (v === 'yes') await acceptTrade(id);
      else if (v === 'no') await declineTrade(id);
      setTimeout(pumpTrades, 600);
    });
}
/* move friendships made before friend requests existed (links/) over, once per account */
async function migrate() {
  const so = soc(); if (so.migrated === UID || !DB) return;
  let snap; try { snap = await DB.doc('links/' + UID).get(); } catch (e) { return; }   // offline: next time
  const ids = snap.exists ? (snap.data().ids || []) : [];
  for (const id of ids.slice(0, 200)) {
    if (typeof id !== 'string' || id === UID || pairOf(id)) continue;
    const users = [UID, id].sort(), base = { users, by: UID, at: DB.now(), pts: 0 };
    try { await DB.doc('friends/' + pairId(UID, id)).set({ ...base, st: 'friends', since: DB.now() }); }
    catch (e) { try { await DB.doc('friends/' + pairId(UID, id)).set({ ...base, st: 'pending' }); } catch (e2) { } }
  }
  so.migrated = UID; X.save();
}
/* the Social button's badge: things that need you */
export function badgeCount() {
  if (!DB) return 0;
  let n = incoming().length + PVP.needsMe();
  for (const fid of friendsList()) n += Math.min(9, unreadOf(fid)) + (giftFor(fid) ? 1 : 0);
  n += Object.values(F.trades).filter((t) => t.to === UID && t.status === 'offered').length;
  return n;
}
function badge() {
  const btn = document.getElementById('nFriends'); if (!btn) return;
  let b = btn.querySelector('.socBadge'); const n = badgeCount();
  if (!b) { b = document.createElement('span'); b.className = 'socBadge'; btn.style.position = 'relative'; btn.appendChild(b); }
  b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('hidden', !n);
}

/* =============================== friendship levels and points =============================== */
export function levelOf(pts = 0) {
  const L = D.levels; let i = 0; while (i + 1 < L.length && pts >= L[i + 1].pts) i++;
  const next = L[i + 1]; return { i, ...L[i], next, frac: next ? clamp((pts - L[i].pts) / (next.pts - L[i].pts), 0, 1) : 1 };
}
const ptsOf = (fid) => (pairOf(fid)?.pts || 0) + (F.pend[fid] || 0);
function perksOf(fid) { return levelOf(ptsOf(fid)).perks || {}; }
/* earn friendship points with a friend (both share them). Returns the points given. */
export function award(fid, action, mult = 1) {
  const p = pairOf(fid); if (!p || p.st !== 'friends') return 0;
  const so = soc(), day = today();
  if (so.caps.day !== day) so.caps = { day, by: {} };
  const by = so.caps.by[fid] = so.caps.by[fid] || {};
  const want = Math.round((D.points[action] || 0) * mult), cap = D.dailyCap[action] ?? 999;
  const give = Math.max(0, Math.min(want, cap - (by[action] || 0)));
  if (!give) return 0;
  by[action] = (by[action] || 0) + give; F.pend[fid] = (F.pend[fid] || 0) + give; X.save();
  const before = levelOf(p.pts || 0).i, after = levelOf(ptsOf(fid)).i;
  if (after > before) toast(`You and ${nameOf(fid)} are now ${D.levels[after].name}s!`, 3600);
  schedulePoints(); return give;
}
function schedulePoints(ms = 1500) { clearTimeout(F.pendTimer); F.pendTimer = setTimeout(flushPoints, ms); }
async function flushPoints() {
  let again = false;
  for (const fid of Object.keys(F.pend)) {
    const p = pairOf(fid), want = F.pend[fid];
    if (!p || p.st !== 'friends' || want <= 0) { delete F.pend[fid]; continue; }
    const gap = (D.pointsEverySeconds || 12) * 1000;
    if (p.pAt && Date.now() - p.pAt < gap) { again = true; continue; }
    const day = today(), before = p.pd === day ? (p.pdp || 0) : 0;
    const delta = Math.min(want, D.maxPointsPerWrite || 60, (D.maxPointsPerDay || 300) - before);
    if (delta <= 0) { delete F.pend[fid]; continue; }   // the pair's daily total is full
    try {
      await DB.doc('friends/' + pairId(UID, fid)).update({ pts: DB.inc(delta), pd: day, pdp: p.pd === day ? DB.inc(delta) : delta, pAt: DB.now() });
      F.pend[fid] -= delta; if (F.pend[fid] > 0) again = true; else delete F.pend[fid];
    } catch (e) { warn('points', e); again = true; F.pendFails = (F.pendFails || 0) + 1; if (F.pendFails > 8) { F.pend = {}; F.pendFails = 0; again = false; } }
  }
  if (again) schedulePoints((D.pointsEverySeconds || 12) * 1000 + 500);
}

/* =============================== friend actions =============================== */
async function request(fid) {
  if (fid === UID) return;
  const p = pairOf(fid);
  if (p?.st === 'friends') return toast("You're already friends");
  if (p?.st === 'pending' && p.by !== UID) return accept(fid);
  if (p) return toast('Request already sent');
  if (isBlocked(fid)) return toast('Unblock them first (Find tab)');
  try { await DB.doc('friends/' + pairId(UID, fid)).set({ users: [UID, fid].sort(), by: UID, st: 'pending', at: DB.now(), pts: 0 }); NB.tell('request', { to: fid }); toast(`Friend request sent to ${nameOf(fid)}`); }
  catch (e) { warn('request', e); toast(e?.code === 'permission-denied' ? "Couldn't send a request to that player" : "Couldn't send that right now"); }
}
async function accept(fid) {
  try { await DB.doc('friends/' + pairId(UID, fid)).update({ st: 'friends', since: DB.now() }); NB.tell('accepted', { to: fid }); toast(`You and ${nameOf(fid)} are now friends!`); }
  catch (e) { warn('accept', e); toast("Couldn't accept right now"); }
}
async function declineOrCancel(fid) { try { await DB.doc('friends/' + pairId(UID, fid)).delete(); } catch (e) { toast("Couldn't do that right now"); } }
/* delete the chat too (best effort), so a later friendship starts clean */
async function dropPair(fid, extra) {
  const pid = pairId(UID, fid);
  let msgs = [];
  try { msgs = (await DB.q(`friends/${pid}/msgs`, { limit: 300 }).get()).docs.map((d) => d.id); } catch (e) { }
  const b = DB.batch(); msgs.slice(0, 450).forEach((id) => b.delete(`friends/${pid}/msgs/${id}`));
  if (extra) extra(b);
  b.delete('friends/' + pid);
  await b.commit();
}
async function removeFriend(fid) {
  const ok = await X.modal(`Remove ${nameOf(fid)}?`, 'Your friendship level and chat with them are deleted. Trades already sent still finish.', [{ label: 'Remove', value: 1, cls: 'danger' }, { label: 'Cancel', value: 0 }]);
  if (!ok) return;
  try { await dropPair(fid); toast('Friend removed'); if (F.chat?.fid === fid) closeChat(); setView(null); } catch (e) { warn('remove', e); toast("Couldn't remove right now"); }
}
async function block(fid) {
  const ok = await X.modal(`Block ${nameOf(fid)}?`, "They can't send you friend requests or messages, and you won't see theirs. You can unblock them later in Find.", [{ label: 'Block', value: 1, cls: 'danger' }, { label: 'Cancel', value: 0 }]);
  if (!ok) return;
  const ids = [...new Set([...F.blocks, fid])].slice(-500);
  try {
    if (pairOf(fid)) await dropPair(fid, (b) => b.set('blocks/' + UID, { ids }));
    else await DB.doc('blocks/' + UID).set({ ids });
    F.blocks = ids; toast(`${nameOf(fid)} is blocked`); if (F.chat?.fid === fid) closeChat(); setView(null);
  } catch (e) { warn('block', e); toast("Couldn't block right now"); }
}
async function unblock(fid) {
  const ids = F.blocks.filter((x) => x !== fid);
  try { await DB.doc('blocks/' + UID).set({ ids }); F.blocks = ids; toast('Unblocked'); refresh(); } catch (e) { toast("Couldn't unblock right now"); }
}

/* =============================== finding people =============================== */
async function search(q) {
  q = String(q || '').trim(); const S2 = F.search;
  S2.q = q; S2.err = '';
  if (q.length < (D.search?.minChars || 2)) { S2.res = null; S2.err = q ? `Type at least ${D.search?.minChars || 2} letters` : ''; return drawFind(); }
  S2.busy = true; drawFind();
  const n = D.search?.results || 12, lower = q.toLowerCase(), out = new Map();
  try {
    const jobs = [DB.q('players', { where: [['nl', '>=', lower], ['nl', '<=', lower + '\uf8ff']], orderBy: [['nl', 'asc']], limit: n }).get()];
    if (/^[a-z0-9]{6}$/i.test(q)) jobs.push(DB.q('players', { where: [['code', '==', q.toUpperCase()]], limit: 5 }).get());
    const rs = await Promise.all(jobs);
    for (const r of rs.reverse()) r.docs.forEach((d) => { if (d.id !== UID && !isBlocked(d.id)) { out.set(d.id, d.data()); F.cards[d.id] = d.data(); F.cardAt[d.id] = Date.now(); } });
    S2.res = [...out.entries()];
  } catch (e) { warn('search', e); S2.err = e?.code === 'failed-precondition' ? 'Search needs a moment to get ready (see SETUP.md if this stays).' : "Couldn't search right now. Check your connection."; S2.res = null; }
  S2.busy = false; drawFind();
}

/* =============================== chat =============================== */
const msgsPath = (pid) => `friends/${pid}/msgs`;
function openChat(fid) {
  const p = pairOf(fid); if (!p || p.st !== 'friends') return toast('You can chat once you are both friends');
  if (isBlocked(fid)) return toast('Unblock them first');
  closeChatListener();
  const pid = pairId(UID, fid), since = p.since || p.at || 0;
  F.chat = { fid, pid, since, live: [], older: [], more: true, loading: true, tray: null, readAt: 0 };
  F.ui.tab = 'chats'; F.ui.view = 'chat'; render();
  F.chat.unsub = DB.q(msgsPath(pid), { where: [['at', '>=', DB.ts(since)]], orderBy: [['at', 'desc']], limit: D.chat.pageSize }).onSnapshot((r) => {
    if (!F.chat || F.chat.pid !== pid) return;
    F.chat.live = r.docs.map((d) => ({ id: d.id, ...d.data(), pending: d.metadata.hasPendingWrites })).reverse();
    F.chat.more = r.size >= D.chat.pageSize; F.chat.loading = false; drawChat(true); markRead();
  }, (e) => { warn('chat', e); if (F.chat) { F.chat.loading = false; F.chat.err = "Couldn't load messages right now."; drawChat(); } });
}
function closeChatListener() { if (F.chat?.unsub) { try { F.chat.unsub(); } catch (e) { } } }
function closeChat() { closeChatListener(); F.chat = null; if (F.ui.view === 'chat') { F.ui.view = null; render(); } }
async function olderMsgs() {
  const c = F.chat; if (!c || !c.more || c.loadingOld) return;
  const first = (c.older[0] || c.live[0]); if (!first) return;
  c.loadingOld = true; drawChat();
  try {
    const r = await DB.q(msgsPath(c.pid), { where: [['at', '>=', DB.ts(c.since)]], orderBy: [['at', 'desc']], startAfter: DB.ts(first.at), limit: D.chat.pageSize }).get();
    c.older = [...r.docs.map((d) => ({ id: d.id, ...d.data() })).reverse(), ...c.older]; c.more = r.size >= D.chat.pageSize;
  } catch (e) { toast("Couldn't load older messages"); }
  c.loadingOld = false; drawChat(false, true);
}
function markRead() {
  const c = F.chat; if (!c || document.hidden) return;
  const p = pairOf(c.fid); if (!p || !(p.un?.[UID] > 0) || Date.now() - c.readAt < 2000) return;
  c.readAt = Date.now();
  DB.doc('friends/' + c.pid).update({ ['un.' + UID]: 0 }).catch((e) => warn('read', e));
}
const preview = (k, t) => (k === 's' ? `[${stickerById(t)?.label || 'Sticker'}]` : t).slice(0, 80);
async function sendMsg(kind, text) {
  const c = F.chat; if (!c) return false;
  text = String(text || '').replace(/\s+$/g, '').replace(/^\s+/g, '').slice(0, D.chat.maxLength);
  if (!text) return false;
  const gap = (D.chat.minGapSeconds || 1.5) * 1000;
  if (Date.now() - F.lastSend < gap) { toast('Slow down a little'); return false; }
  const p = pairOf(c.fid); if (!p || p.st !== 'friends') { toast("You're not friends any more"); return false; }
  if (kind === 's' && !stickersFor(c.fid).some((s) => s.id === text)) { toast('That sticker is still locked'); return false; }
  F.lastSend = Date.now();
  const id = DB.newId(msgsPath(c.pid));
  const b = DB.batch();
  b.set(`${msgsPath(c.pid)}/${id}`, { by: UID, k: kind, t: text, at: DB.now() });
  b.update('friends/' + c.pid, { lm: { by: UID, t: preview(kind, text), k: kind, at: DB.now() }, ['un.' + c.fid]: DB.inc(1), ['un.' + UID]: 0, ['ls.' + UID]: DB.now(), n: DB.inc(1) });
  try { await b.commit(); }
  catch (e) { warn('send', e); toast(e?.code === 'permission-denied' ? "That message couldn't be sent" : 'Not sent: check your connection'); F.lastSend = 0; return false; }
  NB.tell('message', { to: c.fid }); award(c.fid, 'chat');
  if ((p.n || 0) + 1 > (D.chat.keep || 200)) trimChat(c.pid, (p.n || 0) + 1 - (D.chat.keep || 200));
  return true;
}
async function trimChat(pid, k) {
  k = clamp(k + 10, 1, 100);
  try {
    const r = await DB.q(msgsPath(pid), { orderBy: [['at', 'asc']], limit: k }).get();
    if (!r.size) return;
    const b = DB.batch(); r.docs.forEach((d) => b.delete(`${msgsPath(pid)}/${d.id}`)); b.update('friends/' + pid, { n: DB.inc(-r.size) });
    await b.commit();
  } catch (e) { warn('trim', e); }
}

/* =============================== gifts =============================== */
const G_ = () => D.gifts;
function giftsLeft() {
  const g = soc().gifts, day = today();
  const free = g.freeDay === day ? 0 : (G_().freePerDay || 0);
  return { free, boxes: g.boxes || 0, total: free + (g.boxes || 0) };
}
const sentToday = (fid) => (soc().gifts.sent || {})[fid] === today();
function canGift(fid) { const p = pairOf(fid); return p?.st === 'friends' && !p.gift?.[fid] && !sentToday(fid) && giftsLeft().total > 0; }
async function sendGift(fid) {
  if (!canGift(fid)) return toast(sentToday(fid) ? 'You already sent them a gift today' : pairOf(fid)?.gift?.[fid] ? "They haven't opened your last gift yet" : 'No gifts left: open chests to find gift boxes');
  const s = S();
  try {
    await DB.doc('friends/' + pairId(UID, fid)).update({ ['gift.' + fid]: { at: DB.now(), land: String(s.faction).slice(0, 12) } });
    const g = soc().gifts, left = giftsLeft();
    if (left.free > 0) g.freeDay = today(); else g.boxes = Math.max(0, (g.boxes || 0) - 1);
    g.sent = Object.fromEntries(Object.entries({ ...(g.sent || {}), [fid]: today() }).filter(([, d]) => d === today()));
    bump('giftsSent'); X.save(); NB.tell('gift', { to: fid }); award(fid, 'gift'); toast(`Gift sent to ${nameOf(fid)}!`); refresh();
  } catch (e) { warn('gift', e); toast("Couldn't send the gift right now"); }
}
async function openGift(fid) {
  const gift = giftFor(fid); if (!gift) return;
  const g = soc().gifts, day = today();
  if (g.openDay !== day) { g.openDay = day; g.opened = 0; }
  if (g.opened >= (G_().openPerDay || 20)) return toast(`You've opened ${G_().openPerDay} gifts today. More tomorrow!`);
  try { await DB.doc('friends/' + pairId(UID, fid)).update({ ['gift.' + UID]: DB.del() }); }
  catch (e) { warn('open gift', e); return toast("Couldn't open it right now"); }
  g.opened++;
  const s = S(), rolls = 2 + (perksOf(fid).giftBonus || 0), got = {};
  const loot = G_().loot.filter((l) => ITEMS[l.item]); const tot = loot.reduce((a, l) => a + l.w, 0);
  for (let i = 0; i < rolls && loot.length; i++) { let r = Math.random() * tot; const l = loot.find((x) => (r -= x.w) <= 0) || loot[0]; got[l.item] = (got[l.item] || 0) + l.n[0] + Math.floor(Math.random() * (l.n[1] - l.n[0] + 1)); }
  for (const [k, n] of Object.entries(got)) s.items[k] = (s.items[k] || 0) + n;
  X.save(); award(fid, 'giftOpen');
  const land = LANDS[gift.land];
  await X.modal(`A gift from ${nameOf(fid)}!`, land ? `Wrapped in ${land.name} paper.` : '', [{ label: 'Thanks!', value: 1, cls: 'gold' }],
    `<div class="socGiftBig">${giftSvg(land?.colour || '#ff8ab0', 110)}</div><div style="text-align:left">${Object.entries(got).map(([k, n]) => `<div class="row">${ART.item(ITEMS[k], 40)}<div class="info"><div class="name">${esc(ITEMS[k].name)} × ${n}</div></div></div>`).join('')}</div>`);
  refresh();
}
/* chests sometimes hold a gift box (call from openChest; returns a loot row or '') */
export function chestGift(land) {
  if (!D || !S() || Math.random() >= (G_().chestChance || 0)) return '';
  const g = soc().gifts; if ((g.boxes || 0) >= (G_().maxBoxes || 30)) return '';
  g.boxes = (g.boxes || 0) + 1; X.save();
  return `<div class="row">${giftSvg(LANDS[land]?.colour || '#ff8ab0', 40)}<div class="info"><div class="name">Gift box</div><div class="sub">Send it to a friend from Social</div></div></div>`;
}
function giftSvg(col, size = 40) {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><g stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"><rect x="10" y="26" width="44" height="30" rx="4" fill="${col}"/><rect x="6" y="18" width="52" height="11" rx="3" fill="${col}"/><rect x="28" y="18" width="8" height="38" fill="#ffd84a"/><path d="M32 18c-6-10-18-10-16-2 2 5 10 3 16 2zM32 18c6-10 18-10 16-2-2 5-10 3-16 2z" fill="#ffd84a"/></g></svg>`;
}

/* =============================== nearby (opt-in) =============================== */
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
export function geohash(lat, lon, prec = 7) {
  let la = [-90, 90], lo = [-180, 180], h = '', bit = 0, ch = 0, even = true;
  while (h.length < prec) {
    const r = even ? lo : la, v = even ? lon : lat, mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch <<= 1; r[1] = mid; }
    even = !even; if (++bit === 5) { h += B32[ch]; bit = 0; ch = 0; }
  }
  return h;
}
function cellBox(h) {
  let la = [-90, 90], lo = [-180, 180], even = true;
  for (const c of h) { const v = B32.indexOf(c); for (let b = 4; b >= 0; b--) { const r = even ? lo : la, mid = (r[0] + r[1]) / 2; if ((v >> b) & 1) r[0] = mid; else r[1] = mid; even = !even; } }
  return { lat: (la[0] + la[1]) / 2, lon: (lo[0] + lo[1]) / 2, h: la[1] - la[0], w: lo[1] - lo[0] };
}
/* the same square, or (if adjacentCounts) one touching it */
export function cellsNear(a, b) {
  if (!a || !b) return false;
  const n = Math.min(a.length, b.length, clamp(D.nearby.precision || 7, 5, 7)); a = a.slice(0, n); b = b.slice(0, n);   // an exact spot compares as its rough square
  if (a === b) return true;
  if (!D.nearby.adjacentCounts) return false;
  const A = cellBox(a), B = cellBox(b);
  return Math.abs(A.lat - B.lat) <= A.h * 1.01 && Math.abs(A.lon - B.lon) <= A.w * 1.01;
}
/* where your explorer is: the phone's GPS spot, or in tap to walk (tap: true) the spot you tapped to (game.js) */
export function onSpot(lat, lon, tap = false) { if (!Number.isFinite(lat) || !Number.isFinite(lon)) return; F.near.fix = { lat, lon, tap, at: Date.now() }; nearTick(); }
/* live GPS <-> tap to walk: the next spot goes out at once instead of waiting its turn */
export function spotMoved() { F.near.try = 0; }
function nearTick() {
  if (!DB || !soc().nearby || document.hidden) return;
  const fix = F.near.fix; if (!fix || !Number.isFinite(fix.lat) || Date.now() - fix.at > 5 * 60000) return;   // coordinates are used once, then dropped
  const ex = sharingExact(), E = D.nearby.exact || {}, tapGap = fix.tap ? Math.max(3, D.nearby.tap?.refreshSeconds || 10) * 1000 : 0;   // tapping moves you fast, so it's passed on sooner
  const cell = geohash(fix.lat, fix.lon, ex ? 9 : clamp(D.nearby.precision || 7, 5, 7));   // only the square is kept, never the position
  F.near.fix = { at: fix.at };   // drop the coordinates
  const now = Date.now();
  if (ex) { if (now - F.near.try < (tapGap || (E.refreshSeconds || 30) * 1000) || (cell === F.near.cell && now - F.near.at < ((E.ttlMinutes || 3) - 1) * 60000)) return; }
  else { if (cell === F.near.cell && now - F.near.at < (D.nearby.refreshMinutes || 4) * 60000) return; if (now - F.near.try < (tapGap || 45000)) return; }
  const fr = friendsList().slice(0, 400); if (!fr.length) return;
  F.near.try = now;
  const b = DB.batch(), x = DB.ts(now + (ex ? clamp(E.ttlMinutes || 3, 1, 4) : clamp(D.nearby.ttlMinutes || 10, 1, 19)) * 60000);
  fr.forEach((fid) => b.update('friends/' + pairId(UID, fid), { ['near.' + UID]: { c: cell, x } }));   // replaces the last one: no history
  b.commit().then(() => { F.near.cell = cell; F.near.at = now; }).catch((e) => {
    warn('nearby', e);
    if (ex && /permission/.test(e?.code || e?.message || '')) {   // the database still has the older rules: back to the rough square
      F.near.exact = false; F.near.exactRefused = true; F.near.try = 0; F.near.cell = '';
      toast("Your exact spot can't be shared until the new Firebase rules are published. Your rough area is still shared.", 4200); refresh();
    }
  });
}
async function setNearby(on) {
  soc().nearby = !!on; X.save();
  if (on) { F.near.cell = ''; F.near.try = 0; toast('Nearby is on: nearby friends see a rough area (about a block) and show up on each other\'s map, never at the exact spot'); nearTick(); }
  else {
    const fr = friendsList().filter((fid) => pairOf(fid)?.near?.[UID]);
    if (fr.length) { const b = DB.batch(); fr.forEach((fid) => b.update('friends/' + pairId(UID, fid), { ['near.' + UID]: DB.del() })); b.commit().catch((e) => warn('nearby off', e)); }
    F.near.cell = ''; F.near.exact = false; toast('Nearby is off');
  }
  refresh();
}
function isNear(fid) {
  const p = pairOf(fid), now = Date.now(); if (!p?.near || !soc().nearby) return false;
  const a = p.near[UID], b = p.near[fid];
  return !!(a && b && a.x > now && b.x > now && cellsNear(a.c, b.c));
}
/* exact spot: a separate switch (js/data.js SOCIAL.nearby.exact). Session only: off each time the game starts. */
export const sharingExact = () => !!(F.near.exact && soc()?.nearby && DB && (D.nearby.exact || {}).on !== false);
async function setExact(on) {
  if (!on) {
    F.near.exact = false; F.near.cell = ''; F.near.try = 0;
    const fr = friendsList().filter((fid) => pairOf(fid)?.near?.[UID]);   // clear it now; the next spot (GPS or tap to walk) shares the rough square again
    if (fr.length && DB) { const b = DB.batch(); fr.forEach((fid) => b.update('friends/' + pairId(UID, fid), { ['near.' + UID]: DB.del() })); b.commit().catch((e) => warn('exact off', e)); }
    toast('Exact spot is off. Friends see your rough area again.'); refresh(); return;
  }
  if (!soc().nearby) return toast('Turn on Nearby friends first');
  const E = D.nearby.exact || {};
  const go = await X.modal('Share your exact spot?', `Your friends who have Nearby on will see where you are to within a few metres, while the game is open. Each update runs out after ${E.ttlMinutes || 3} minutes and replaces the last one, so no trail is kept. Only friends can see it, and it turns off when you close the game.`, [{ label: 'Share exact spot', value: 1, cls: 'gold' }, { label: 'Cancel', value: 0 }]);
  if (!go) return refresh();
  F.near.exact = true; F.near.exactRefused = false; F.near.cell = ''; F.near.try = 0;
  toast('Sharing your exact spot with friends. Turn it off in Social > Friends.', 3200); nearTick(); refresh();
}
/* friends to draw on the map: nearby (isNear), not blocked, card loaded. Only their square is known:
   box = its centre and size in degrees (game.js picks a steady spot inside it). */
export function nearbyFriends() {
  if (!DB || !soc().nearby) return [];
  const out = [], mine = pairOfMine();
  for (const fid of friendsList()) {
    if (isBlocked(fid) || !isNear(fid)) continue;
    const p = card(fid); if (!p) { loadCards([fid]); continue; }
    const c = pairOf(fid).near[fid].c; if (typeof c !== 'string' || !/^[0-9b-hjkmnp-z]{5,9}$/.test(c) || c.length === 8) continue;
    out.push({ fid, name: String(p.name || 'Friend').slice(0, 14), look: p.look || null, faction: p.faction, buddy: p.buddy || null, cell: c, box: cellBox(c), exact: c.length >= 9, same: !!mine && c.slice(0, 7) === mine.slice(0, 7) });
  }
  return out.sort((a, b) => b.same - a.same);
}
const pairOfMine = () => F.near.cell;
/* open Social straight on a friend's card (tapping them on the map) */
export function openFriend(fid) { if (!friendsList().includes(fid)) return; open('friends'); setView('friend', fid); loadCards([fid], true); }
function onNearby() {
  if (!DB || !soc().nearby) return;
  const so = soc(), every = (D.nearby.everyMinutes || 10) * 60000;
  for (const fid of friendsList()) if (isNear(fid) && Date.now() - (so.tAt[fid] || 0) >= every) {
    so.tAt[fid] = Date.now(); if (award(fid, 'together')) toast(`${nameOf(fid)} is nearby! Friendship +${D.points.together}`);
  }
}

/* =============================== trades (any distance) =============================== */
const costItem = () => D.trade?.costItem || 'coin_ancient';
const tradeCost = (fid) => Math.max(0, perksOf(fid).tradeCost | 0);
const costLabel = (n) => (n ? `${n} ${ITEMS[costItem()]?.name || 'coins'}${n > 1 ? 's' : ''}` : 'free');
function pay(n) { const s = S(), k = costItem(); if ((s.items[k] || 0) < n) return false; s.items[k] -= n; return true; }
function logTrade(fid, gave, got) {
  bump('trades');
  const so = soc(); const lite = (u) => (u ? { sid: EVO.sidOf(u), lvl: u.lvl, shiny: !!u.shiny, nick: u.nick || '' } : null);
  so.tradeLog = [{ at: Date.now(), fid, who: nameOf(fid), gave: lite(gave), got: lite(got) }, ...so.tradeLog].slice(0, D.trade?.historyKeep || 40);
}
async function offerTrade(fid) {
  X.onTrade?.();   // auto battle stops for a trade
  const s = S(); if (s.unis.length < 2) return toast('Catch at least two Unis before trading');
  const cost = tradeCost(fid);
  if (cost && (s.items[costItem()] || 0) < cost) return toast(`A trade with ${nameOf(fid)} costs ${costLabel(cost)}`);
  const u = await X.pickForTrade({ title: `Offer to ${nameOf(fid)}`, note: cost ? `This trade costs ${costLabel(cost)}.` : '', who: fid, go: FNW('offer'), block: (x) => (x.lock ? FNW('locked') : s.unis.length > 1 ? '' : FNW('blocked')) });
  if (!u) return;
  if (!pay(cost)) return toast(`You need ${costLabel(cost)}`);
  try {
    const ref = DB.collection('trades').doc(); u.lock = ref.id; soc().tradeCost[ref.id] = cost; X.save();
    await ref.set({ from: UID, to: fid, offer: X.tradeSnap(u), status: 'offered', at: Date.now() }); NB.tell('trade', { to: fid, id: ref.id });
    toast(`Offer sent. ${X.nameOf(u)} is held until ${nameOf(fid)} answers.`);
  } catch (e) { delete u.lock; S().items[costItem()] = (S().items[costItem()] || 0) + cost; X.save(); toast("Couldn't send the offer right now"); }
  open('play');
}
async function acceptTrade(id) {
  X.onTrade?.();
  const t = F.trades[id]; if (!t || t.status !== 'offered' || t.to !== UID) return;
  const incomingU = X.fromSnap(t.offer); if (!incomingU) return toast("That Uni isn't in this version of the game");
  const cost = tradeCost(t.from), s = S();
  if (cost && (s.items[costItem()] || 0) < cost) return toast(`This trade costs ${costLabel(cost)}`);
  const mine = await X.pickForTrade({ title: `Send back to ${nameOf(t.from)}`, note: cost ? `This trade costs ${costLabel(cost)}.` : '', who: t.from, get: incomingU, go: FNW('send'), block: (x) => (x.lock ? FNW('locked') : '') }); if (!mine) return;
  try { await DB.doc(`trades/${id}`).update({ status: 'accepted', reply: X.tradeSnap(mine), toDone: true }); NB.tell('traded', { to: t.from, id }); }
  catch (e) { return toast("Couldn't finish the trade right now"); }
  pay(cost);
  s.unis = s.unis.filter((x) => x !== mine); s.party = s.party.filter((x) => x !== mine.uid);
  X.adopt(incomingU); EVO.gained(s, incomingU);
  s.trades.push(id); s.trades = s.trades.slice(-60); logTrade(t.from, mine, incomingU); X.repair(s); X.save(); award(t.from, 'trade');
  X.closeSheet(); await X.showReveal(incomingU, 'Trade complete!');
}
const declineTrade = (id) => DB.doc(`trades/${id}`).update({ status: 'declined' }).catch(() => toast("Couldn't decline right now"));
const cancelTrade = (id) => DB.doc(`trades/${id}`).update({ status: 'cancelled' }).catch(() => toast("Couldn't cancel right now"));
async function processTrades() {
  const s = S(); if (!s || !DB) return;
  // a trade that finishes mid-battle could take the Uni that's fighting: wait for the battle to end
  if (X.inBattle()) { clearTimeout(F.retry); F.retry = setTimeout(processTrades, 3000); return; }
  for (const [id, t] of Object.entries(F.trades)) {
    if (t.from !== UID) continue;   // the sender cleans up finished trades, so it always sees how they ended
    const mine = s.unis.find((u) => u.lock === id);
    if (t.status === 'accepted' && !s.trades.includes(id)) {
      const got = X.fromSnap(t.reply); s.trades.push(id); s.trades = s.trades.slice(-60);
      if (mine) { s.unis = s.unis.filter((x) => x !== mine); s.party = s.party.filter((x) => x !== mine.uid); }
      if (got) { X.adopt(got); EVO.gained(s, got); }
      logTrade(t.to, mine || t.offer, got); delete soc().tradeCost[id];
      X.repair(s); X.save(); DB.doc(`trades/${id}`).delete().catch(() => {}); award(t.to, 'trade');
      if (got) toast(`Trade complete! You got ${SPECIES()[got.sid].name}`); NB.live('traded', { who: t.to, name: nameOf(t.to) });
    } else if (['declined', 'cancelled'].includes(t.status)) {
      if (mine) {
        delete mine.lock; const back = soc().tradeCost[id] || 0; delete soc().tradeCost[id];
        if (back) s.items[costItem()] = (s.items[costItem()] || 0) + back;
        X.save(); toast(t.status === 'declined' ? `Your trade offer was declined${back ? ' (coins refunded)' : ''}` : 'Trade offer cancelled');
      }
      DB.doc(`trades/${id}`).delete().catch(() => {});
    }
  }
  // free a held Uni whose trade no longer exists. Only trust a list that came from the server:
  // a cached list can miss a trade that was accepted while you were away, and freeing the Uni
  // then would let you keep it and get the reply too.
  if (F.tradeLive.from) { let freed = false; s.unis.forEach((u) => { if (u.lock && !F.trades[u.lock] && !s.trades.includes(u.lock)) { delete u.lock; freed = true; } }); if (freed) X.save(); }
}

/* =============================== stickers (original art) =============================== */
const stickerById = (id) => (D?.stickers || []).find((s) => s.id === id);
function stickersFor(fid) { const sets = new Set(perksOf(fid).stickers || ['basic']); return (D.stickers || []).filter((s) => sets.has(s.set) || (s.faction && X.factionSticker?.(s))); }   // faction stickers: js/factions.js
const shade = (hex, f) => (ART.shade ? ART.shade(hex, f) : hex);
export function stickerSvg(st, size = 96) {
  if (!st) return '';
  const c = st.colour, ink = '#1e1a24';
  const eyes = {
    happy: '<path d="M38 52q4-5 8 0M58 52q4-5 8 0" fill="none" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/>',
    grin: '<circle cx="42" cy="51" r="4"/><circle cx="62" cy="51" r="4"/>',
    wow: '<circle cx="42" cy="50" r="5.5" fill="#fff" stroke="#1e1a24" stroke-width="2.5"/><circle cx="62" cy="50" r="5.5" fill="#fff" stroke="#1e1a24" stroke-width="2.5"/><circle cx="42" cy="51" r="2.5"/><circle cx="62" cy="51" r="2.5"/>',
    sleep: '<path d="M37 52h9M57 52h9" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/>',
    wink: '<circle cx="42" cy="51" r="4"/><path d="M57 52q4-4 9 0" fill="none" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/>',
    fierce: '<path d="M36 45l11 4M68 45l-11 4" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/><circle cx="43" cy="53" r="3.5"/><circle cx="61" cy="53" r="3.5"/>',
    fang: '<circle cx="42" cy="50" r="4" fill="#ff5a6a"/><circle cx="62" cy="50" r="4" fill="#ff5a6a"/>',
    proud: '<path d="M37 51q5 3 9 0M58 51q4 3 9 0" fill="none" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/>',
  }[st.face] || '';
  const mouth = {
    happy: '<path d="M45 61q7 7 14 0" fill="#7a2a3a" stroke="#1e1a24" stroke-width="2.5"/>', grin: '<path d="M42 59q10 11 20 0z" fill="#fff" stroke="#1e1a24" stroke-width="2.5"/>',
    wow: '<ellipse cx="52" cy="63" rx="5" ry="6" fill="#7a2a3a" stroke="#1e1a24" stroke-width="2.5"/>', sleep: '<path d="M48 62h8" stroke="#1e1a24" stroke-width="2.5" stroke-linecap="round"/>',
    wink: '<path d="M46 60q6 5 12 0" fill="none" stroke="#1e1a24" stroke-width="2.8" stroke-linecap="round"/>', fierce: '<path d="M44 63h16" stroke="#1e1a24" stroke-width="3" stroke-linecap="round"/>',
    fang: '<path d="M44 60q8 6 16 0" fill="none" stroke="#1e1a24" stroke-width="2.8"/><path d="M47 61l2 5 2-4M55 62l2 4 2-5" fill="#fff" stroke="#1e1a24" stroke-width="1.6"/>', proud: '<path d="M45 60q7 6 14 0" fill="none" stroke="#1e1a24" stroke-width="2.8" stroke-linecap="round"/>',
  }[st.face] || '';
  const props = {
    wave: '<path d="M80 40q8-6 10 4l-4 10q-6 4-10-2z" fill="' + c + '" stroke="#1e1a24" stroke-width="2.5"/><path d="M88 30l4-4M93 38l5-1" stroke="#1e1a24" stroke-width="2.5" stroke-linecap="round"/>',
    star: '<path d="M84 18l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffd84a" stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"/>',
    heart: '<path d="M86 44c-10-7-12-14-7-18 3-2 6-1 7 2 1-3 4-4 7-2 5 4 3 11-7 18z" fill="#ff5a7a" stroke="#1e1a24" stroke-width="2.5"/>',
    hearts: '<path d="M84 40c-8-6-10-11-6-14 3-2 5-1 6 1 1-2 3-3 6-1 4 3 2 8-6 14zM18 34c-6-4-7-9-4-11 2-1 4-1 4 1 1-2 3-2 4-1 3 2 2 7-4 11z" fill="#ff5a7a" stroke="#1e1a24" stroke-width="2.2"/>',
    spark: '<path d="M86 18v14M79 25h14M20 30v10M15 35h10" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/><path d="M86 18v14M79 25h14" stroke="#1e1a24" stroke-width="1.2" stroke-linecap="round"/>',
    zzz: '<text x="76" y="34" font-size="16" font-weight="700" fill="#fff" stroke="#1e1a24" stroke-width="1.2" font-family="Fredoka,sans-serif">z</text><text x="86" y="22" font-size="20" font-weight="700" fill="#fff" stroke="#1e1a24" stroke-width="1.2" font-family="Fredoka,sans-serif">Z</text>',
    swap: '<path d="M74 26h18l-5-5M92 36H74l5 5" fill="none" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    bolt: '<path d="M88 12l-12 20h9l-6 18 15-23h-9z" fill="#ffd84a" stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"/>',
    moon: '<path d="M90 16a14 14 0 1 0 6 24 11 11 0 1 1-6-24z" fill="#f4eefc" stroke="#1e1a24" stroke-width="2.5"/>',
    wing: '<path d="M78 46c4-18 14-26 20-24-2 6-1 10 2 12-5 1-7 4-7 7-4-1-9 1-15 5z" fill="#ffb347" stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"/>',
    wand: '<path d="M74 50l18-26" stroke="#1e1a24" stroke-width="5" stroke-linecap="round"/><path d="M74 50l18-26" stroke="#8a5a32" stroke-width="2.5" stroke-linecap="round"/><circle cx="93" cy="22" r="5" fill="#ffd84a" stroke="#1e1a24" stroke-width="2"/>',
    block: '<rect x="76" y="16" width="20" height="20" fill="#f0b400" stroke="#1e1a24" stroke-width="2.5"/><text x="81" y="32" font-size="15" font-weight="700" fill="#fff" font-family="monospace">?</text>',
    crown: '<path d="M36 24l6 10 10-14 10 14 6-10 2 16H34z" fill="#ffd84a" stroke="#1e1a24" stroke-width="2.5" stroke-linejoin="round"/>',
  }[st.prop] || '';
  const label = esc(st.label);
  return `<svg class="socSticker" viewBox="0 0 104 112" width="${size}" height="${size * 112 / 104}" aria-label="${label}" role="img">
    <ellipse cx="52" cy="92" rx="30" ry="5" fill="#000" opacity=".15"/>
    <path d="M22 60c0-22 13-34 30-34s30 12 30 34c0 18-12 28-30 28S22 78 22 60z" fill="${c}" stroke="${ink}" stroke-width="3.2"/>
    <path d="M30 70c4 10 12 14 22 14s18-4 22-14" fill="${shade(c, 0.25)}" opacity=".7"/>
    <path d="M30 34l-6-12 14 6zM74 34l6-12-14 6z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="34" cy="62" r="4" fill="#ff8aa0" opacity=".7"/><circle cx="70" cy="62" r="4" fill="#ff8aa0" opacity=".7"/>
    <g fill="${ink}">${eyes}</g>${mouth}${props}
    <rect x="6" y="92" width="92" height="18" rx="9" fill="#fffaf0" stroke="${ink}" stroke-width="2.5"/>
    <text x="52" y="105.5" text-anchor="middle" font-size="${label.length > 11 ? 10 : 12}" font-weight="700" fill="${ink}" font-family="Fredoka,system-ui,sans-serif">${label}</text></svg>`;
}

/* =============================== the Social sheet =============================== */
const TABS = [
  ['friends', 'Friends', '<circle cx="9" cy="10" r="4" fill="#4fa8f0"/><circle cx="18" cy="11" r="3.4" fill="#3fc85a"/><path d="M2 22c0-7 14-7 14 0zM14 22c0-5 10-5 10 0z" fill="#4fa8f0"/>'],
  ['requests', 'Requests', '<circle cx="11" cy="9" r="4" fill="#ffb347"/><path d="M3 22c0-7 16-7 16 0z" fill="#ffb347"/><path d="M20 6v8M16 10h8" stroke="#1e1a24" stroke-width="2.6" stroke-linecap="round"/>'],
  ['chats', 'Chats', '<path d="M3 5h20v12H10l-5 5v-5H3z" fill="#9b7bd0"/><circle cx="9" cy="11" r="1.4" fill="#1e1a24"/><circle cx="13" cy="11" r="1.4" fill="#1e1a24"/><circle cx="17" cy="11" r="1.4" fill="#1e1a24"/>'],
  ['play', 'Battle & Trade', '<path d="M4 20L18 6M18 6h-4M18 6v4" stroke="#e8402a" stroke-width="3" stroke-linecap="round"/><path d="M22 20L8 6M8 6h4M8 6v4" stroke="#3d8ef0" stroke-width="3" stroke-linecap="round"/>'],
  ['find', 'Find', '<circle cx="11" cy="11" r="6.5" fill="#bfe3ff"/><path d="M16 16l6 6" stroke="#1e1a24" stroke-width="3.2" stroke-linecap="round"/>'],
];
const isOpen = () => !!document.getElementById('socRoot') && !$('#sheet')?.classList.contains('hidden');
function tabCount(tab) {
  if (tab === 'requests') return incoming().length;
  if (tab === 'chats') return friendsList().reduce((n, f) => n + unreadOf(f), 0);
  if (tab === 'play') return PVP.needsMe() + Object.values(F.trades).filter((t) => t.to === UID && t.status === 'offered').length;
  if (tab === 'friends') return friendsList().filter(giftFor).length;
  return 0;
}
/* open the Social sheet (or redraw it if it's open) */
export function open(tab) {
  if (tab) { F.ui.tab = tab; F.ui.view = null; }
  if (!DB || !UID) {
    X.openSheet('Social', `<div id="socRoot"><div class="socEmpty">${emptyArt()}<p><b>Friends, chat, trading and battles need an account.</b></p><p class="note">${X.offline?.() ? "You're offline right now, so the game is saving on this phone." : 'Sign in from Menu > Account to save online and play with friends.'}</p></div></div>`);
    return;
  }
  if (!isOpen()) {
    X.openSheet('Social', '<div id="socRoot"></div>');
    X.setSheetCancel(() => { closeChatListener(); F.chat = null; F.ui.view = null; });
    loadCards([...friendsList(), ...incoming(), ...outgoing()], false);
  }
  render();
}
/* a tap on a notification (js/notify.js): chat (with who), friends, requests or play */
export function openPage(page, fid) { if (page === 'chat' && fid && pairOf(fid)?.st === 'friends' && !isBlocked(fid)) { open('chats'); openChat(fid); } else open(page === 'chat' ? 'chats' : page); }
export const synced = () => !!(DB && UID && F.pairsLive);
export function refresh() { if (isOpen()) render(true); badge(); }
/* whose guard or flag it is on a landmark (js/takeovers.js): the public card of any player, once it has been fetched */
export const isFriend = (id) => friendsList().includes(id), playerCard = (id) => card(id);
export async function loadPlayers(ids) { const need = ids.filter((id) => !card(id)); if (!need.length) return 0; await loadCards(need); return need.filter((id) => card(id)).length; }
export const mapRests = () => PF.covers();   // a friend's 3D page is open: the map behind it doesn't need drawing (js/game.js)
export const socialOpen = () => isOpen();   // auto battle waits while a trade is open here
function setView(v, extra) { F.ui.view = v; F.ui.arg = extra; if (v !== 'chat') { closeChatListener(); F.chat = null; } render(); }
function render(soft = false) {
  const root = document.getElementById('socRoot'); if (!root) return;
  // while typing in chat or search, only redraw the parts that changed
  if (soft && F.ui.view === 'chat' && F.chat) { drawTabs(root); drawChatHead(); return; }
  if (soft && F.ui.tab === 'find' && !F.ui.view && $('#socQ', root)) { drawTabs(root); drawFind(); return; }
  const body = $('#sheetBody'), sc = soft ? body?.scrollTop || 0 : 0;
  let h = '';
  if (F.ui.view === 'chat' && F.chat) h = chatShell();
  else if (F.ui.view === 'friend') h = friendPage(F.ui.arg);
  else h = { friends: friendsTab, requests: requestsTab, chats: chatsTab, play: playTab, find: findTab }[F.ui.tab]();
  root.innerHTML = `<div class="socTabs" role="tablist"></div><div id="socPane">${h}</div>`;
  drawTabs(root); wire(root); if (F.ui.view === 'friend' && pairOf(F.ui.arg)) { PF.mount(root, friendView(F.ui.arg)); loadBoards(F.ui.arg); }
  if (F.ui.view === 'chat') { drawChat(true); }
  else if (body) body.scrollTop = sc;
  const title = $('#sheetTitle'); if (title) title.textContent = F.ui.view === 'chat' && F.chat ? `Chat · ${nameOf(F.chat.fid)}` : 'Social';
}
function drawTabs(root) {
  const t = $('.socTabs', root); if (!t) return;
  t.innerHTML = TABS.map(([id, label, ico]) => { const n = tabCount(id); return `<button class="socTab ${F.ui.tab === id ? 'sel' : ''}" data-tab="${id}" role="tab" aria-selected="${F.ui.tab === id}"><svg viewBox="0 0 26 26" aria-hidden="true"><g stroke="#1e1a24" stroke-width="1.8">${ico}</g></svg><span>${label}</span>${n ? `<b class="socNum">${n > 99 ? '99+' : n}</b>` : ''}</button>`; }).join('');
  t.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { F.ui.tab = b.dataset.tab; setView(null); });
}
const hearts = (lv) => `<span class="socHearts" title="${esc(lv.name)}">${[1, 2, 3, 4].map((i) => `<svg viewBox="0 0 20 18" width="14" height="13"><path d="M10 17C2 11 0 7 2 4c2-3 6-3 8 1 2-4 6-4 8-1 2 3 0 7-8 13z" fill="${i <= lv.hearts ? '#ff5a7a' : 'none'}" stroke="${i <= lv.hearts ? '#1e1a24' : 'currentColor'}" stroke-width="1.6" opacity="${i <= lv.hearts ? 1 : 0.35}"/></svg>`).join('')}</span>`;
const factionTag = (p) => { const L = landOf(p); return L ? `<span class="socFac" style="background:${L.colour}">${esc(L.faction)}</span>` : ''; };
const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="row socSkel"><span class="socSkelC"></span><div class="info"><i></i><i></i></div></div>').join('');
function emptyArt() { const sp = UNIS.find((u) => u.land === S()?.faction && u.starter) || UNIS[0]; return `<div class="socEmptyArt">${ART.uni(sp)}</div>`; }
function meCard() {
  const s = S(), me = { name: s.name, faction: s.faction, look: OUT.publicLook() };
  return `<div class="socMe">${portrait(UID, 64, me)}<div class="info"><div class="name">${esc(s.name)} ${factionTag(me)}</div><div class="sub">Your friend code</div><div class="socCode">${esc(s.code)}</div></div><button class="btn" id="socShare">Share</button></div>`;
}
function friendRow(fid) {
  const p = card(fid), pr = pairOf(fid), lv = levelOf(ptsOf(fid)), un = unreadOf(fid), near = isNear(fid), gift = giftFor(fid);
  return `<div class="row socRow socFriend" data-open="${esc(fid)}" tabindex="0">${portrait(fid, 52)}
    <div class="info"><div class="name">${esc(nameOf(fid))} ${near ? '<span class="socNear">Nearby</span>' : ''}${gift ? `<span class="socGiftTag">${giftSvg(landOf({ faction: gift.land })?.colour || '#ff8ab0', 18)}</span>` : ''}</div>
      <div class="sub">${hearts(lv)} ${esc(lv.name)}${p ? ` · Lv ${esc(p.level)}` : ''}</div>
      <div class="bar socLv"><i style="width:${Math.round(lv.frac * 100)}%;background:${lv.colour}"></i></div>
      <div class="sub">${p ? esc(seenText(p)) : ''}${pr?.lm ? ` · ${pr.lm.by === UID ? 'You: ' : ''}${esc(pr.lm.k === 's' ? 'a sticker' : pr.lm.t)}` : ''}</div></div>
    <div class="socActs"><button class="btn socIcon" data-chat="${esc(fid)}" aria-label="Chat with ${esc(nameOf(fid))}">${un ? `<b class="socNum">${un > 9 ? '9+' : un}</b>` : ''}<svg viewBox="0 0 26 26"><path d="M3 5h20v12H10l-5 5v-5H3z" fill="#9b7bd0" stroke="#1e1a24" stroke-width="2"/></svg></button>
      ${gift ? `<button class="btn gold socIcon" data-opengift="${esc(fid)}" aria-label="Open gift">${giftSvg('#ff8ab0', 24)}</button>` : ''}</div></div>`;
}
function friendsTab() {
  const fr = friendsList(), so = soc();
  const sorted = fr.sort((a, b) => (onlineOf(card(b)) === 'on') - (onlineOf(card(a)) === 'on') || isNear(b) - isNear(a) || ptsOf(b) - ptsOf(a) || nameOf(a).localeCompare(nameOf(b)));
  const gl = giftsLeft();
  return `${meCard()}
    <div class="row socToggle"><div class="info"><div class="name">Nearby friends</div><div class="sub">${so.nearby ? 'On: friends see a rough area (about a block, never your exact spot) for 10 minutes at a time. When a friend with Nearby on is close, you both show up on each other\'s map with your buddy, at a made-up spot inside that area. Being near each other earns friendship.' : 'Off. Turn on to see friends who are close by on your map (they need it on too, and GPS).'}${so.nearby && X.tapWalking?.() && D.nearby.tap?.note ? ` <b>${esc(D.nearby.tap.note)}</b>` : ''}</div></div><button class="btn ${so.nearby ? 'gold' : ''}" id="socNearT" role="switch" aria-checked="${!!so.nearby}">${so.nearby ? 'On' : 'Off'}</button></div>${so.nearby && (D.nearby.exact || {}).on !== false ? `<div class="row socToggle"><div class="info"><div class="name">📍 Share my exact spot</div><div class="sub">${sharingExact() ? 'On: friends with Nearby on see where you are to within a few metres. Off again when you close the game.' : F.near.exactRefused ? 'Needs the new Firebase rules (ask whoever runs the game). Your rough area is shared meanwhile.' : 'Off. Friends only see your rough area. Turning it on asks first.'}</div></div><button class="btn ${sharingExact() ? 'gold' : ''}" id="socExactT" role="switch" aria-checked="${sharingExact()}">${sharingExact() ? 'On' : 'Off'}</button></div>` : ''}
    <div class="sub socGiftsLeft">${giftSvg('#ff8ab0', 20)} Gifts to send: ${gl.total}${gl.free ? ' (1 free today)' : ''}${gl.boxes ? ` · ${gl.boxes} gift box${gl.boxes > 1 ? 'es' : ''} from chests` : ''}</div>
    <h4>Friends (${fr.length})</h4>
    ${!F.pairsLive && !fr.length ? skeleton(3) : sorted.length ? sorted.map(friendRow).join('') : `<div class="socEmpty">${emptyArt()}<p><b>No friends yet</b></p><p class="note">Find people by their explorer name or friend code. You become friends when they accept.</p><button class="btn gold" data-goto="find">Find friends</button></div>`}`;
}
/* faction points and ranked come from the leaderboards: two small reads when you open someone, then kept for a while */
async function loadBoards(fid) {
  const b = F.boards[fid]; if (!DB || (b && Date.now() - b.at < (PF.keepMinutes || 10) * 60000)) return;
  F.boards[fid] = { ...b, at: Date.now() };
  const get = (path) => DB.doc(path + '/' + fid).get().then((d) => (d.exists ? d.data() : null)).catch((e) => { warn(path, e); return null; });
  const [score, ranked] = await Promise.all([get('scores'), get('ranked')]); F.boards[fid] = { at: Date.now(), score, ranked };
  if (F.ui.view === 'friend' && F.ui.arg === fid) refresh();
}
/* what js/profile.js needs to know about a friend; everything comes from what they already share with other players */
function friendView(fid) {
  const p = card(fid), pr = pairOf(fid), friends = pr.st === 'friends', pts = ptsOf(fid), b = F.boards[fid] || {};
  return { fid, p, friends, name: nameOf(fid), code: p?.code, land: landOf(p) ? p.faction : '', colour: landOf(p)?.colour || '#9aa4ad', look: p?.look || null, buddy: PF.readBuddy(p?.buddy), on: onlineOf(p) === 'on', seen: seenText(p), near: friends && isNear(fid),
    lv: levelOf(pts), pts, since: pr.since || 0, cost: costLabel(tradeCost(fid)), stickers: stickersFor(fid).length, rec: soc().rec[fid] || { w: 0, l: 0 }, canGift: canGift(fid), giftSent: sentToday(fid), giftWaiting: !!giftFor(fid), score: b.score, ranked: b.ranked, statsOf: X.stats };
}
function friendPage(fid) { return pairOf(fid) ? PF.page(friendView(fid)) : friendsTab(); }
function requestsTab() {
  const inc = incoming(), out = outgoing();
  const row = (fid, acts, sub = '') => { const p = card(fid); return `<div class="row socRow">${portrait(fid, 52)}<div class="info"><div class="name">${esc(nameOf(fid))} ${factionTag(p)}</div><div class="sub">${p ? `Lv ${esc(p.level)} · ${esc(p.caught)} caught · #${esc(p.code)}` : ''}${sub}</div></div><div class="socActs">${acts}</div></div>`; };
  return `<h4>Want to be your friend (${inc.length})</h4>${inc.length ? inc.map((fid) => row(fid, `<button class="btn primary" data-accept="${esc(fid)}">Accept</button><button class="btn" data-decline="${esc(fid)}">Decline</button><button class="btn socIcon" data-block="${esc(fid)}" aria-label="Block">⛔</button>`)).join('') : '<p class="note">No requests right now.</p>'}
    <h4>You asked (${out.length})</h4>${out.length ? out.map((fid) => row(fid, `<button class="btn" data-cancel="${esc(fid)}">Cancel</button>`, ' · waiting')).join('') : '<p class="note">Requests you send wait here until they answer.</p>'}`;
}
function chatsTab() {
  const fr = friendsList().map((fid) => ({ fid, p: pairOf(fid) }));
  const withMsg = fr.filter((x) => x.p?.lm).sort((a, b) => (b.p.lm.at || 0) - (a.p.lm.at || 0)), without = fr.filter((x) => !x.p?.lm);
  const tm = (t) => { const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  return `${withMsg.length ? withMsg.map(({ fid, p }) => `<button class="row socRow socConv ${unreadOf(fid) ? 'unread' : ''}" data-chat="${esc(fid)}">${portrait(fid, 48)}<div class="info"><div class="name">${esc(nameOf(fid))}<span class="sub socTime">${esc(tm(p.lm.at))}</span></div><div class="sub socPrev">${p.lm.by === UID ? 'You: ' : ''}${esc(p.lm.k === 's' ? 'sent a sticker' : p.lm.t)}</div></div>${unreadOf(fid) ? `<b class="socNum">${unreadOf(fid)}</b>` : ''}</button>`).join('') : ''}
    ${without.length ? `<h4>Say hi</h4>${without.map(({ fid }) => `<button class="row socRow" data-chat="${esc(fid)}">${portrait(fid, 40)}<div class="info"><div class="name">${esc(nameOf(fid))}</div><div class="sub">Start a chat</div></div></button>`).join('')}` : ''}
    ${!fr.length ? `<div class="socEmpty">${emptyArt()}<p><b>No chats yet</b></p><p class="note">You can chat with friends who accepted your request.</p><button class="btn gold" data-goto="find">Find friends</button></div>` : ''}`;
}
function playTab() {
  const tr = Object.entries(F.trades), fr = friendsList();
  const inc = tr.filter(([, t]) => t.to === UID && t.status === 'offered'), out = tr.filter(([, t]) => t.from === UID && t.status === 'offered');
  const log = soc().tradeLog;
  const mini = (u) => (u && SPECIES()[u.sid] ? `<span class="socMini">${ART.uni(SPECIES()[EVO.sidOf(u)], { shiny: !!u.shiny })}<span>${esc(u.nick || SPECIES()[EVO.sidOf(u)].name)}${u.shiny ? '✦' : ''}<small> Lv${esc(u.lvl)}</small></span></span>` : '<span class="socMini">?</span>');
  return `<div class="socPlayHead"><div class="sub">Battles and trades work at any distance with friends.</div>
      <div class="btns"><button class="btn gold" id="socNewBattle" ${fr.length ? '' : 'disabled'}>Challenge a friend</button><button class="btn" id="socNewTrade" ${fr.length ? '' : 'disabled'}>Trade with a friend</button></div></div>
    ${PVP.panelHtml()}
    ${inc.length ? `<h4>Trade offers for you</h4>${inc.map(([id, t]) => `<div class="row" style="display:block"><div class="sub">${esc(nameOf(t.from))} offers${tradeCost(t.from) ? ` · costs ${esc(costLabel(tradeCost(t.from)))}` : ''}:</div>${tradeUniCard(t.offer)}<div class="btns"><button class="btn gold" data-acc="${esc(id)}">Pick a Uni to send back</button><button class="btn" data-dec="${esc(id)}">Decline</button></div></div>`).join('')}` : ''}
    ${out.length ? `<h4>Your offers waiting</h4>${out.map(([id, t]) => `<div class="row" style="display:block"><div class="sub">To ${esc(nameOf(t.to))}:</div>${tradeUniCard(t.offer)}<div class="btns"><button class="btn" data-can="${esc(id)}">Cancel offer</button></div></div>`).join('')}` : ''}
    <h4>Trade history</h4>${log.length ? `<div class="socHist">${log.slice(0, 15).map((l) => `<div class="socHistRow socTradeRow">${mini(l.gave)}<span class="socArrow">⇄</span>${mini(l.got)}<span class="sub">${esc(l.who)}<br>${new Date(l.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span></div>`).join('')}</div>` : '<p class="note">Trades you finish are listed here.</p>'}`;
}
function tradeUniCard(t) {
  if (!t || !SPECIES()[t.sid]) return '';
  const sp = SPECIES()[EVO.sidOf(t)];
  return `<div class="row" style="background:transparent;border-style:dashed"><div class="sprite">${ART.uni(sp, { shiny: !!t.shiny })}</div><div class="info"><div class="name">${esc(t.nick || sp.name)}${t.shiny ? ART.shinyBadge(16) : ''} <span class="sub">Lv ${esc(t.lvl)}</span></div><div class="sub"><span class="rar" style="color:${RARITY[sp.rarity].colour}">${RARITY[sp.rarity].label}</span></div></div></div>`;
}
function findTab() {
  return `${meCard()}
    <form class="field socSearch" id="socFind" role="search"><input id="socQ" maxlength="14" placeholder="Explorer name or friend code" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(F.search.q)}" aria-label="Search players"><button class="btn primary" type="submit">Search</button></form>
    <div id="socRes"></div>
    ${F.blocks.length ? `<h4>Blocked (${F.blocks.length})</h4>${F.blocks.map((fid) => `<div class="row socRow">${portrait(fid, 40)}<div class="info"><div class="name">${esc(nameOf(fid))}</div></div><button class="btn" data-unblock="${esc(fid)}">Unblock</button></div>`).join('')}` : ''}
    <p class="note">Other players see your explorer name, look, faction, buddy, friend code, best level, catches and last time online (never your location). Names can repeat: check the friend code.</p>`;
}
function drawFind() {
  const box = document.getElementById('socRes'); if (!box) return;
  const s = F.search;
  if (s.busy) { box.innerHTML = skeleton(2); return; }
  if (s.err) { box.innerHTML = `<p class="note">${esc(s.err)}</p>`; return; }
  if (!s.res) { box.innerHTML = ''; return; }
  if (!s.res.length) { box.innerHTML = `<div class="socEmpty"><p><b>Nobody called “${esc(s.q)}” yet</b></p><p class="note">Check the spelling, or ask for their 6-letter friend code (Social > Find on their phone).</p></div>`; return; }
  box.innerHTML = s.res.map(([id, p]) => {
    const pr = pairOf(id); const sp = p.buddy && SPECIES()[EVO.sidOf(p.buddy)];
    const st = pr?.st === 'friends' ? '<span class="socTagOk">Friends</span>' : pr?.st === 'pending' ? (pr.by === UID ? '<span class="sub">Requested</span>' : `<button class="btn primary" data-accept="${esc(id)}">Accept</button>`) : `<button class="btn gold" data-add="${esc(id)}">Add</button>`;
    return `<div class="row socRow">${portrait(id, 52, p)}${sp ? `<div class="sprite socBud">${ART.uni(sp, { shiny: !!p.buddy.shiny })}</div>` : ''}<div class="info"><div class="name">${esc(p.name)} ${factionTag(p)}</div><div class="sub">#${esc(p.code)} · Lv ${esc(p.level)} · ${esc(p.caught)} caught${p.pvp ? ` · ${esc(p.pvp)} battle wins` : ''}</div><div class="sub">${esc(seenText(p))}</div></div><div class="socActs">${st}</div></div>`;
  }).join('');
  wire(box);
}

/* ---------- chat view ---------- */
function chatShell() {
  const c = F.chat;
  return `<div class="socChat"><div id="socChatHead"></div><div id="socMsgs" class="socMsgs" aria-live="polite"></div>
    <div id="socTray" class="socTray hidden"></div>
    <form class="socInput" id="socSend"><button type="button" class="btn socIcon" id="socEmo" aria-label="Stickers and emotes">☺</button><input id="socText" maxlength="${D.chat.maxLength}" placeholder="Message ${esc(nameOf(c.fid))}" autocomplete="off" aria-label="Message"><button class="btn primary" id="socGo" type="submit" aria-label="Send">➤</button></form>
    <div class="sub socCount" id="socCount"></div></div>`;
}
function drawChatHead() {
  const h = document.getElementById('socChatHead'); const c = F.chat; if (!h || !c) return;
  const lv = levelOf(ptsOf(c.fid)), p = card(c.fid);
  h.innerHTML = `<div class="row socRow socChatTop"><button class="btn socIcon" data-back="1" aria-label="Back">‹</button>${portrait(c.fid, 40)}<div class="info"><div class="name">${esc(nameOf(c.fid))} ${isNear(c.fid) ? '<span class="socNear">Nearby</span>' : ''}</div><div class="sub">${hearts(lv)} ${esc(lv.name)} · ${esc(seenText(p))}</div></div>
    <div class="socActs"><button class="btn socIcon" data-battle="${esc(c.fid)}" aria-label="Battle">⚔</button><button class="btn socIcon" data-trade="${esc(c.fid)}" aria-label="Trade">⇄</button><button class="btn socIcon" data-gift="${esc(c.fid)}" aria-label="Send gift" ${canGift(c.fid) ? '' : 'disabled'}>${giftSvg('#ff8ab0', 22)}</button></div></div>`;
  wire(h);
}
function drawChat(toBottom = false, keepTop = false) {
  const c = F.chat, box = document.getElementById('socMsgs'); if (!c || !box) return;
  drawChatHead();
  const all = [...c.older, ...c.live.filter((m) => !c.older.some((o) => o.id === m.id))];
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60, oldH = box.scrollHeight;
  let h = c.more && all.length ? `<button class="btn socOlder" id="socOlder">${c.loadingOld ? 'Loading...' : 'Load earlier messages'}</button>` : '';
  if (c.loading) h += skeleton(2);
  else if (c.err) h += `<p class="note">${esc(c.err)}</p>`;
  else if (!all.length) h += `<div class="socEmpty">${stickerSvg(stickerById('hi'), 90)}<p class="note">Say hi to ${esc(nameOf(c.fid))}! Messages are just between you two.</p></div>`;
  let lastDay = '';
  for (const m of all) {
    const d = new Date(m.at || Date.now()), day = d.toDateString();
    if (day !== lastDay) { lastDay = day; const t = new Date(); const y = new Date(t - 864e5); h += `<div class="socDay">${day === t.toDateString() ? 'Today' : day === y.toDateString() ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</div>`; }
    const mine = m.by === UID, time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const inner = m.k === 's' ? `<div class="socStk">${stickerSvg(stickerById(m.t), 96) || esc(m.t)}</div>` : `<div class="socBub">${esc(m.t)}</div>`;
    h += `<div class="socMsg ${mine ? 'me' : 'them'}">${inner}<div class="socT">${esc(time)}${mine && m.pending ? ' · sending' : ''}</div></div>`;
  }
  box.innerHTML = h;
  const ob = $('#socOlder', box); if (ob) ob.onclick = olderMsgs;
  if (keepTop) box.scrollTop = box.scrollHeight - oldH; else if (toBottom || atBottom) box.scrollTop = box.scrollHeight;
}
function drawTray(kind) {
  const tray = document.getElementById('socTray'), c = F.chat; if (!tray || !c) return;
  if (!kind) { tray.classList.add('hidden'); c.tray = null; return; }
  c.tray = kind; tray.classList.remove('hidden');
  const mine = stickersFor(c.fid), locked = (D.stickers || []).filter((s) => !mine.includes(s) && (!s.faction || s.faction === S()?.faction));
  tray.innerHTML = `<div class="socTrayTabs"><button type="button" class="socTab ${kind === 's' ? 'sel' : ''}" data-tray="s">Stickers</button><button type="button" class="socTab ${kind === 'e' ? 'sel' : ''}" data-tray="e">Emotes</button></div>
    ${kind === 's' ? `<div class="socStkGrid">${mine.map((s) => `<button type="button" class="socStkBtn" data-stk="${esc(s.id)}" aria-label="${esc(s.label)}">${stickerSvg(s, 64)}</button>`).join('')}${locked.map((s) => `<span class="socStkBtn locked" title="Unlocks at a higher friendship level">${stickerSvg(s, 64)}</span>`).join('')}</div>${locked.length ? '<p class="note">Grey stickers unlock as your friendship grows, or with faction ranks (Menu > Faction).</p>' : ''}`
      : `<div class="socEmoGrid">${(D.chat.emotes || []).map((e) => `<button type="button" class="socEmoBtn" data-emo="${esc(e)}">${esc(e)}</button>`).join('')}</div>`}`;
  tray.querySelectorAll('[data-tray]').forEach((b) => b.onclick = () => drawTray(b.dataset.tray));
  tray.querySelectorAll('[data-stk]').forEach((b) => b.onclick = async () => { if (await sendMsg('s', b.dataset.stk)) drawTray(null); });
  tray.querySelectorAll('[data-emo]').forEach((b) => b.onclick = () => { const i = $('#socText'); if (i && i.value.length + b.dataset.emo.length <= D.chat.maxLength) { i.value += b.dataset.emo; i.dispatchEvent(new Event('input')); } });
}

/* ---------- buttons ---------- */
function wire(root) {
  const on = (sel, f) => root.querySelectorAll(sel).forEach((b) => { b.onclick = (e) => { e.stopPropagation(); f(b.dataset[Object.keys(b.dataset)[0]], b); }; });
  on('[data-goto]', (t) => { F.ui.tab = t; setView(null); });
  on('[data-back]', () => setView(null));
  on('[data-chat]', (fid) => openChat(fid));
  on('[data-opengift]', (fid) => openGift(fid));
  on('[data-gift]', (fid) => sendGift(fid));
  on('[data-trade]', (fid) => offerTrade(fid));
  on('[data-battle]', (fid) => PVP.challenge(fid));
  on('[data-remove]', (fid) => removeFriend(fid));
  on('[data-block]', (fid) => block(fid));
  on('[data-unblock]', (fid) => unblock(fid));
  on('[data-accept]', (fid) => accept(fid));
  on('[data-decline]', (fid) => declineOrCancel(fid));
  on('[data-cancel]', (fid) => declineOrCancel(fid));
  on('[data-add]', (fid) => request(fid).then(() => drawFind()));
  on('[data-acc]', (id) => acceptTrade(id));
  on('[data-dec]', (id) => declineTrade(id));
  on('[data-can]', (id) => cancelTrade(id));
  root.querySelectorAll('[data-open]').forEach((r) => { const go = () => { setView('friend', r.dataset.open); loadCards([r.dataset.open], true); }; r.onclick = go; r.onkeydown = (e) => { if (e.key === 'Enter') go(); }; });
  PVP.wirePanel(root);
  const nt = $('#socNearT', root); if (nt) nt.onclick = () => setNearby(!soc().nearby);
  const xt = $('#socExactT', root); if (xt) xt.onclick = () => setExact(!sharingExact());
  const sh = $('#socShare', root); if (sh) sh.onclick = shareCode;
  const pick = (what) => pickFriend(what === 'battle' ? 'Challenge who?' : 'Trade with who?', (fid) => (what === 'battle' ? PVP.challenge(fid) : offerTrade(fid)));
  const nb = $('#socNewBattle', root); if (nb) nb.onclick = () => pick('battle');
  const ntr = $('#socNewTrade', root); if (ntr) ntr.onclick = () => pick('trade');
  const ff = $('#socFind', root); if (ff) { ff.onsubmit = (e) => { e.preventDefault(); search($('#socQ', root).value); }; drawFind(); }
  const sf = $('#socSend', root);
  if (sf) {
    const inp = $('#socText', root), cnt = $('#socCount', root);
    inp.oninput = () => { const n = inp.value.length; cnt.textContent = n > D.chat.maxLength - 60 ? `${n} / ${D.chat.maxLength}` : ''; };
    sf.onsubmit = async (e) => { e.preventDefault(); const t = inp.value; if (!t.trim()) return; inp.value = ''; inp.oninput(); if (!(await sendMsg('t', t))) { inp.value = t; inp.oninput(); } };
    $('#socEmo', root).onclick = () => drawTray(F.chat?.tray ? null : 's');
  }
}
async function pickFriend(title, then) {
  const fr = friendsList(); if (!fr.length) return toast('Add a friend first');
  const v = await X.modal(title, '', [...fr.slice(0, 12).map((fid) => ({ label: nameOf(fid), value: fid })), { label: 'Cancel', value: null }]);
  if (v) then(v);
}
async function shareCode() {
  const s = S(), text = `Add me in ${gameName()}! My friend code is ${s.code} (explorer ${s.name}). ${location.origin}${location.pathname}`;
  try { if (navigator.share) { await navigator.share({ title: `${gameName()} friend code`, text }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Copied your friend code'); } catch (e) { toast(`Your friend code is ${s.code}`); }
}

/* =============================== styles =============================== */
function injectCss() {
  if (document.getElementById('socCss')) return;
  const st = document.createElement('style'); st.id = 'socCss';
  st.textContent = `
.socBadge{position:absolute;top:-6px;right:-4px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#e8402a;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;border:2px solid var(--line);animation:pop .25s}
.socTabs{position:sticky;top:-12px;z-index:2;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:-12px -16px 10px;padding:8px 8px 6px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 15%,transparent)}
.socTab{position:relative;display:flex;flex-direction:column;align-items:center;gap:1px;padding:5px 2px;min-width:0;overflow-wrap:anywhere;border-radius:12px;border:2.5px solid transparent;font-size:11px;font-weight:600;line-height:1.1;text-align:center;color:var(--mute)}
.socTab svg{width:24px;height:24px}
.socTab.sel{background:var(--panel2);border-color:var(--line);color:var(--txt);box-shadow:0 2px 0 var(--line)}
.socNum{display:inline-grid;place-items:center;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#e8402a;color:#fff;font-size:11px;font-weight:700;border:2px solid var(--line)}
.socTab .socNum{position:absolute;top:-4px;right:2px}
.socRow{gap:8px}.socRow .info{min-width:0}.socRow .name{font-size:16px}
.socActs{display:flex;gap:6px;flex:0 1 auto;flex-wrap:wrap;justify-content:flex-end;max-width:58%;align-items:center}
.socActs .btn{min-height:40px;padding:6px 10px}
.socIcon{position:relative;width:44px;min-height:44px!important;padding:0!important;display:grid;place-items:center;font-size:20px}
.socIcon svg{width:24px;height:24px}.socIcon .socNum{position:absolute;top:-7px;right:-7px}
.socPort{position:relative;display:inline-block;flex:none;line-height:0;border-radius:50%;box-shadow:0 0 0 2.5px var(--line),0 0 0 5px var(--pc,#999)}

.socOn{position:absolute;right:0;bottom:0;width:14px;height:14px;border-radius:50%;background:#3fc85a;border:2.5px solid var(--panel)}
.socFac{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;color:#fff;vertical-align:middle;text-shadow:0 1px 0 rgba(0,0,0,.3)}
.socHearts{display:inline-flex;gap:1px;vertical-align:-2px;color:var(--mute)}
.bar.socLv{height:6px;margin:3px 0}
.socNear{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:#3fc85a;color:#fff;animation:pvNear 1.6s ease-in-out infinite}
@keyframes pvNear{50%{opacity:.6}}
.socGiftTag svg{vertical-align:-3px}
.socMe{display:flex;align-items:center;gap:12px;padding:10px;border-radius:16px;border:2.5px solid var(--line);background:linear-gradient(135deg,color-mix(in srgb,var(--fc) 30%,var(--panel2)),var(--panel2));box-shadow:0 3px 0 var(--line);margin-bottom:10px}
.socMe .info{flex:1}.socMe .name{font-weight:700;font-size:18px}
.socCode{font-family:'Press Start 2P',monospace;font-size:16px;letter-spacing:3px;margin-top:2px}
.socToggle .btn{min-width:64px}
.socGiftsLeft{display:flex;align-items:center;gap:6px;margin:2px 4px 0}
.socEmpty{text-align:center;padding:14px 8px}.socEmpty p{margin:6px 0}
.socEmptyArt svg{width:110px;height:110px;animation:hop 1.6s ease-in-out infinite}
.socSkel{opacity:.7}.socSkelC{width:52px;height:52px;border-radius:50%;flex:none}
.socSkel i{display:block;height:12px;border-radius:6px;margin:6px 0;width:70%}.socSkel i+i{width:45%}
.socSkelC,.socSkel i{background:linear-gradient(90deg,color-mix(in srgb,var(--txt) 10%,transparent) 0,color-mix(in srgb,var(--txt) 22%,transparent) 50%,color-mix(in srgb,var(--txt) 10%,transparent) 100%);background-size:200% 100%;animation:socShim 1.1s linear infinite}
@keyframes socShim{to{background-position:-200% 0}}
.socHot{color:#e8402a}
.socPlayHead{padding:10px;border-radius:16px;background:var(--panel2);border:2px solid color-mix(in srgb,var(--txt) 15%,transparent)}
.socPlayHead .btns{margin-top:8px;justify-content:stretch}.socPlayHead .btn{flex:1}
.socHist{display:flex;flex-direction:column;gap:6px}
.socHistRow{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:var(--panel2);font-size:14px}
.socHistRow .sub{margin-left:auto;text-align:right;font-size:12px}
.socRes{font-weight:700;padding:1px 8px;border-radius:999px;color:#fff;background:#9aa4ad;font-size:12px}.socRes.win{background:#3fc85a}.socRes.loss{background:#e8402a}
.socMini{display:inline-flex;align-items:center;gap:4px;font-weight:600}.socMini svg{width:34px;height:34px}.socMini small{color:var(--mute)}
.socArrow{font-size:18px;color:var(--mute)}
.socTagOk{font-weight:700;color:#2f9a48}
.socBud{width:40px!important;height:40px!important}
.socSearch{position:sticky;top:52px;z-index:1}
.socConv.unread .name{color:var(--txt)}.socConv .socTime{margin-left:auto;font-weight:500}.socPrev{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.socConv.unread .socPrev{color:var(--txt);font-weight:600}
.socChat{display:flex;flex-direction:column;height:calc(88vh - 150px);min-height:320px;margin:-4px 0 0}
.socChatTop{margin-bottom:6px}
.socMsgs{flex:1;overflow-y:auto;padding:6px 2px;display:flex;flex-direction:column;gap:4px;overscroll-behavior:contain}
.socDay{align-self:center;font-size:12px;color:var(--mute);background:var(--panel2);border-radius:999px;padding:2px 10px;margin:6px 0}
.socMsg{max-width:80%;display:flex;flex-direction:column}
.socMsg.me{align-self:flex-end;align-items:flex-end}.socMsg.them{align-self:flex-start}
.socBub{padding:8px 12px;border-radius:16px;border:2.5px solid var(--line);box-shadow:0 2px 0 var(--line);white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px}
.socMsg.me .socBub{background:var(--fc);color:#fff;border-bottom-right-radius:4px}
.socMsg.them .socBub{background:var(--panel2);border-bottom-left-radius:4px}
.socStk svg{display:block;animation:pop .3s}
.socT{font-size:11px;color:var(--mute);margin:1px 4px 2px}
.socOlder{align-self:center;min-height:36px;font-size:13px;margin-bottom:6px}
.socInput{display:flex;gap:6px;align-items:center;padding-top:6px}
.socInput input{flex:1;min-height:46px;border-radius:23px;border:2.5px solid var(--line);padding:0 14px;background:var(--panel);color:var(--txt)}
.socInput .btn{min-height:46px;border-radius:23px}
.socCount{text-align:right;min-height:16px;font-size:12px}
.socTray{max-height:40vh;overflow-y:auto;border:2.5px solid var(--line);border-radius:16px;background:var(--panel2);padding:8px;margin-top:6px}
.socTrayTabs{display:flex;gap:6px;margin-bottom:6px}.socTrayTabs .socTab{flex:1;flex-direction:row;justify-content:center;font-size:13px;min-height:34px}
.socStkGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:6px}
.socStkBtn{display:grid;place-items:center;border-radius:12px;padding:2px}.socStkBtn:active{transform:scale(.92)}
.socStkBtn.locked{filter:grayscale(1);opacity:.4}
.socEmoGrid{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}.socEmoBtn{font-size:24px;min-height:44px;border-radius:10px}
.socGiftBig svg{animation:czPop .5s cubic-bezier(.3,1.6,.5,1)}`;
  document.head.appendChild(st);
}
