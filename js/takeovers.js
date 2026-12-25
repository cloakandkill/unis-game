/* =====================================================================
   Uni-mons — FACTION TAKEOVERS: battle for landmarks, fly your faction's flag
   =====================================================================
   Settings and words: js/takeovers-data.js · guide: docs/TAKEOVERS.md
   3D flags: js/takeover-view.js · rules: flags/ and flagby/ in firestore.rules

   One small public doc per landmark that has been taken (flags/{id}):
     { a: area, f: faction, by: uid, n: name, t: taken at, u: refreshed at,
       g: { uid: { n: name, s: Uni id, l: level, m: moves, h: shiny, at } } }
   A flag is up while now < u + flagHours and now < t + maxHours. No server
   code takes it down: every phone works that out from the two times, so an
   old doc simply counts as "open" until the next takeover writes over it.
   flagby/{uid} is each player's own counter: when their battle began and
   how many flags they put up today, so the rules can hold them to both.

   The map listens to the areas around you (one listener, a few docs), so a
   change shows on everyone's map within a second or two.

   In the save: S.tko = { v, day, won: flags put up today, sup: {id: day},
     guards: [{ id, name, at, paid, uni, sid }], log: [...] }
   Before the rules are published every read is refused: state is 'rules',
   nothing shows on the map and the menus say "opens soon".
   ===================================================================== */
import { TAKEOVERS as D } from './takeovers-data.js?v=20261225.2244';
import * as FAC from './factions.js?v=20261225.2244';
import * as RW from './rewards.js?v=20261225.2244';
import * as LEAD from './leaders.js?v=20261225.2244';
import * as OUT from './outfits.js?v=20261225.2244';
import * as NB from './notify-bus.js?v=20261225.2244';   // notifications: tell a friend's phone, or show something while the game is in the background (js/notify.js)

const H = 36e5, MIN = 6e4, IDS = ['gloom', 'dragon', 'arcane', 'pixel', 'hub'];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rndi = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const W = (k, o = {}) => String(D.words[k] ?? k).replace(/\{(\w+)\}/g, (m, w) => o[w] ?? m);
let X = null;   // from game.js, see TK.init there
const S = () => X?.S?.(), now = () => X.now();
const fac = () => S()?.fac?.wf || S()?.faction;                      // the faction you play for this week
const L_ = (f) => (typeof LANDS !== 'undefined' && LANDS[f]) || { name: f, faction: f, colour: '#888' };
const today = () => FAC.dayNo(now());

/* =============================== the save =============================== */
export function repair(s = S()) {
  const t = s.tko = s.tko && typeof s.tko === 'object' && !Array.isArray(s.tko) ? s.tko : {}; t.v = 1;
  for (const k of ['day', 'won']) t[k] = Math.max(0, +t[k] || 0);
  if (!t.sup || typeof t.sup !== 'object') t.sup = {}; for (const k of ['guards', 'log']) if (!Array.isArray(t[k])) t[k] = [];
  t.guards = t.guards.filter((g) => g && typeof g.id === 'string' && g.at > 0);
  return t;
}
function T() { const s = S(); if (!s) return null; const t = s.tko?.v ? s.tko : repair(s), d = today(); if (t.day !== d) { if (d > t.day) { t.won = 0; t.sup = {}; } t.day = d; } return t; }
const note = (e) => { const t = T(); t.log.unshift({ t: now(), ...e }); t.log.length = Math.min(t.log.length, 12); };

/* =============================== online ===============================
   IO is where flags live: the shared database, or (dev tools, preview page) this phone only. */
const N = { st: 'wait', docs: new Map(), key: '', un: null, off: 0, uid: null, by: undefined, live: false, got: new Map(), local: null };
const db = () => (N.local ? null : X?.db?.()) || null;
const me = () => (N.local ? 'me' : X?.uid?.());
const denied = (e) => /permission.denied/.test(String(e?.code || '').replace('_', '-'));
const later = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j({ code: 'timeout' }), ms))]);
/* 'open' the feature works · 'rules' not switched on yet · 'local' not signed in · 'offline' · 'wait' first look */
export const status = () => (!D.on ? 'off' : PRE || N.st);
export const outside = D.outside;
export const isOpen = () => status() === 'open';

const stop = () => { try { N.un?.(); } catch (e) { } N.un = null; N.key = ''; N.live = false; };
function listen(areas) {
  const d = db(), uid = me();
  if (N.local) { N.st = 'open'; return; }
  if (uid !== N.uid) { stop(); N.uid = uid; N.docs.clear(); N.got.clear(); N.by = undefined; N.off = 0; N.st = d ? 'wait' : 'local'; }
  if (!d) { N.st = 'local'; return; }
  if (Date.now() < N.off) return;
  const key = areas.join(','); if (key === N.key || !areas.length) return;
  stop(); N.key = key;
  const mine = N.key;
  N.un = d.q('flags', { where: [['a', 'in', areas]], limit: 64, meta: true }).onSnapshot((r) => {
    if (N.key !== mine) return;
    if (r.metadata?.fromCache && !r.docs.length) return;            // nothing known yet: wait for the server
    const seen = new Set(); let changed = false;
    for (const doc of r.docs) {
      const v = clean(doc.data()); if (!v) continue; seen.add(doc.id); const was = N.docs.get(doc.id);
      if (!was || was.t !== v.t || was.u !== v.u || Object.keys(was.g).length !== Object.keys(v.g).length || was.f !== v.f) changed = true;
      N.docs.set(doc.id, v); if (N.live && (!was || was.by !== v.by || was.f !== v.f)) news(doc.id, v);
    }
    for (const id of [...N.docs.keys()]) if (!seen.has(id)) { N.docs.delete(id); changed = true; }
    if (!r.metadata?.fromCache) { N.live = true; if (N.st !== 'open') { N.st = 'open'; changed = true; } }
    if (changed) { paint(); redraw(); }
  }, (e) => {
    if (N.key !== mine) return; stop(); N.off = Date.now() + (denied(e) ? 10 : 1) * MIN;
    if (denied(e)) { N.docs.clear(); N.st = 'rules'; } else if (N.st !== 'open') N.st = 'offline';
    paint(); redraw();
  });
}
/* a doc from the database, made safe to use (anyone can write their own flags) */
function clean(v) {
  if (!v || !IDS.includes(v.f) || !(v.t > 0) || !(v.u > 0)) return null; const g = {};
  for (const [uid, q] of Object.entries(v.g || {}).slice(0, D.guards.max)) {
    if (!q || !X.SPECIES[q.s]) continue;
    g[uid] = { n: String(q.n || '').slice(0, 14), s: q.s, l: clamp(Math.round(+q.l || 1), 1, 100), m: (Array.isArray(q.m) ? q.m : []).filter((m) => X.MOVES[m]).slice(0, 4), h: q.h === true, at: +q.at || v.t };
  }
  return { a: v.a, f: v.f, by: String(v.by || ''), n: String(v.n || '').slice(0, 14), t: +v.t, u: +v.u, g };
}
const endOf = (v) => Math.min(v.u + D.flagHours * H, v.t + D.maxHours * H);
const upNow = (v, t = now()) => !!v && t < endOf(v);

/* =============================== where =============================== */
let PARK = null;
/* the park's landmarks: the flag stands in front of the landmark, on the first spot you can walk to */
export function parkSpots() {
  if (PARK) return PARK; const lms = X.resolveLandmarks(); PARK = [];
  for (const c of D.park.list) {
    const m = lms.find((q) => q.id === c.landmark); if (!m) continue; let [x, y] = c.at || [m.x, m.y];
    if (!c.at) for (let d = 0; d <= 200; d += 10) { const px = m.x + Math.sin(m.rot) * (m.clear * m.s + 14 + d), py = m.y + Math.cos(m.rot) * (m.clear * m.s + 14 + d); if (d === 0) { x = px; y = py; } if (X.walkable(px, py)) { x = px; y = py; break; } }
    PARK.push({ id: 'lm_' + c.landmark, flag: true, name: c.name || m.name, land: m.land, area: 'park', x, y, reach: D.park.reach, park: true });
  }
  return PARK;
}
/* the real map's: js/places.js picks the spots; this fills in the rest (once per place) */
export function outsidePlace(base, code, hash) {
  const O = D.outside, n = O.names, lands = O.lands, i = (((2 * base.cx + base.cy) % lands.length) + lands.length) % lands.length;
  return { ...base, id: 'w_' + code, flag: true, land: lands[i], name: `${n.first[hash % n.first.length]} ${n.second[(hash >>> 8) % n.second.length]}`, area: areaOf(base.lat, base.lon) };
}
const areaOf = (lat, lon) => `g${Math.floor(lat * 50)}_${Math.floor(lon * 50)}`;   // about 2 km square
function areasNow() {
  if (!X.real()) return ['park']; const c = X.here(); if (!c) return [];
  const r = D.outside.radiusMetres + 100, dy = r / 110850, dx = r / (111320 * Math.cos(c.lat * Math.PI / 180)), out = new Set();
  for (const a of [-dy, 0, dy]) for (const b of [-dx, 0, dx]) out.add(areaOf(c.lat + a, c.lon + b));
  return [...out].sort().slice(0, 9);
}
/* everything takeover-able around you right now */
const here = () => (X.real() ? (D.outside.on ? X.places() : []) : X.onPark() ? parkSpots() : []);
/* what the map draws (every frame, from game.js worldState): nothing until the feature is switched on */
export function mapSpots() { return isOpen() ? here().map((p) => { if (!p.seenAt) dress(p); return p; }) : []; }

/* =============================== a landmark's state =============================== */
export function look(p) {
  const v = N.docs.get(p.id), t = now(), up = upNow(v, t); if (!up) return { up: false, was: v || null, f: null, guards: [] };
  const uid = me(), guards = Object.entries(v.g).map(([id, q]) => ({ ...q, uid: id, mine: id === uid, energy: energy(v, q, p) })).sort((a, b) => a.at - b.at || (a.uid === v.by ? 1 : -1));
  const last = guards.findIndex((g) => g.uid === v.by); if (last >= 0) guards.push(guards.splice(last, 1)[0]);   // whoever put the flag up fights last
  return { up, v, f: v.f, ours: v.f === fac(), guards, mine: !!v.g[uid], ends: endOf(v), shield: Math.max(0, v.t + D.shieldMinutes * MIN - t), get who() { return nameFor(p, v.by, v.n); } };
}
const held = (f) => { let n = 0; const t = now(); for (const v of N.docs.values()) if (v.f === f && upNow(v, t)) n++; return n; };
/* guards get tired over the day, and more so when their faction holds a lot around here */
function energy(v, q) {
  const G = D.guards, k = clamp((now() - q.at) / (D.flagHours * H), 0, 1);
  return clamp((1 - k * (1 - G.energyLow)) - thin(v.f) - Math.max(0, Object.keys(v.g).length - 2) * (G.crowd || 0), G.energyMin, 1);
}
const thin = (f) => Math.max(0, held(f) - D.guards.thinAfter) * D.guards.thinEach;
/* how many players' guards fit. While the published rules still stop at three, so does the game (N.capTill: when to try again) */
const places = () => (Date.now() < (N.capTill || 0) ? Math.min(3, D.guards.max) : D.guards.max);
/* whose guard or flag it is: their public card (name and look, js/social.js), else the name that came with the flag.
   Outside the park D.outside.showNames decides whose are shown. Nobody you blocked. */
const shown = (p, uid) => { const how = p.park ? 'all' : D.outside.showNames; return uid === me() || how === 'all' || (how === 'friends' && !!X.isFriend?.(uid)); };
const cardFor = (uid) => (uid === me() ? { name: S().name, look: OUT.publicLook() } : N.local ? N.local.faces?.[uid] : X.player?.(uid)) || null;
function nameFor(p, uid, n) { if (uid === me()) return S().name; if (!shown(p, uid) || X.isBlocked?.(uid)) return ''; return String(cardFor(uid)?.name || n || '').slice(0, 14); }
const faceFor = (p, uid, f, size) => OUT.avatarSvg((shown(p, uid) && !X.isBlocked?.(uid) && cardFor(uid)?.look) || null, L_(f).colour, size);
/* fetch the cards of everyone with a guard here, then draw again */
function loadFaces(p) { const g = look(p).v?.g; if (g && !N.local) X.loadPlayers?.(Object.keys(g).filter((id) => id !== me() && shown(p, id) && !cardFor(id)))?.then?.((n) => { if (n) redraw(); }).catch(() => { }); }
const topLevel = () => Math.max(1, ...X.partyUnis().map((u) => u.lvl || 1));
/* the wild guards of an open landmark (or the helpers beside a faction's guards): the same for everyone, new every day */
function wildFor(p, n, st = null) {   // st: the flag they help to guard. Its faction's Unis then, weaker, and more tired the longer it flies
  const HP = D.guards.helpers, lvl = clamp(topLevel() + (st ? HP.level : D.wild.level), 1, 100), R = X.prng(X.hash32(`flag|${p.id}|${today()}${st ? '|' + st.f : ''}`)), w = D.wild.rarities, out = [];
  const energy = st ? clamp(HP.energy - (HP.energy - HP.energyLow) * clamp((now() - st.v.u) / (D.flagHours * H), 0, 1) - thin(st.f), .2, 1) : 1;
  const pool = UNIS.filter((u) => u.land === (st ? st.f : p.land) && w[u.rarity]);
  while (out.length < n && pool.length) { let r = R() * pool.reduce((a, u) => a + w[u.rarity], 0), i = 0; while (i < pool.length - 1 && (r -= w[pool[i].rarity]) > 0) i++; const sp = pool.splice(i, 1)[0]; const u = X.makeUni(LEAD.formAt(sp.id, lvl), lvl, false); u.hp = Math.max(1, Math.round(u.hp * energy)); out.push({ wild: true, energy, u }); }
  return out;
}
/* everyone you'd battle here, in order: [{ u, energy, owner, wild }] */
export function teamAt(p) {
  const st = look(p); if (!st.up) return wildFor(p, D.wild.count);
  const G = D.guards.level, top = topLevel();
  const l = st.guards.map((g) => { const lvl = clamp(clamp(g.l, top - G.under, top + G.over), 1, 100), u = X.makeUni(g.s, lvl, g.h); if (g.m.length) u.moves = [...g.m]; u.hp = Math.max(1, Math.round(X.stats(u).hp * g.energy)); return { u, energy: g.energy, get owner() { return nameFor(p, g.uid, g.n); }, uid: g.uid, mine: g.mine }; });
  return [...wildFor(p, Math.max(0, D.guards.team - l.length), st), ...l];
}
const metresTo = (p) => Math.round(X.dist(p.x, p.y, X.G.px, X.G.py) / X.GEO.unitsPerMetre);
const near = (p) => X.dist(p.x, p.y, X.G.px, X.G.py) <= p.reach;
const span = (ms) => { const m = Math.max(1, Math.ceil(ms / MIN)), h = Math.floor(m / 60); return (h >= 10 ? `${h} h` : h && m % 60 ? `${h} h ${m % 60} min` : h ? `${h} h` : `${m} min`).replace(/ (?=h|min)/g, '\u00a0'); };

/* what the 3D flag shows; fight: someone is battling here (js/leaders.js poll, in the park) */
const FIGHT = {};
export const fightAt = (id, until) => { FIGHT[id] = Math.max(FIGHT[id] || 0, until); };
function dress(p) {
  const st = look(p), C = D.look; p.seenAt = 1; p.up = st.up; p.f = st.f; p.colour = st.up ? L_(st.f).colour : C.open.colour; p.shield = st.up && st.shield > 0; p.busy = (FIGHT[p.id] || 0) > Date.now(); p.ours = !!st.ours;
  const first = st.guards?.[st.guards.length - 1]; p.guard = st.up && first && C.guardMetres && metresTo(p) <= C.guardMetres ? { sid: first.s, shiny: first.h } : null;
}
function paint() { if (X && isOpen()) for (const p of here()) dress(p); }

/* =============================== the battle =============================== */
let BATTLE = null;   // { p, from, startedAt, result }
async function challenge(p) {
  const t = T(), st = look(p); if (!isOpen()) return X.toast(W(status() === 'local' ? 'local' : 'offline'), 3200);
  if (t.won >= D.maxPerDay) return X.toast(W('dayDone', { n: D.maxPerDay }), 3600);
  if (st.ours) return openCard(p); if (st.shield > 0) return X.toast(`Shielded for ${span(st.shield)}`, 2400);
  if (!near(p)) return X.toast(`About ${metresTo(p)} m away`);
  if (!X.canBattle()) return;
  loadFaces(p); X.closeSheet(); const began = await begin(p);
  if (began !== true) return X.toast(began === 'day' ? W('dayDone', { n: D.maxPerDay }) : W('offline'), 3400);
  if (st.up && !N.local) NB.tell('attack', { flag: p.id });
  const team = teamAt(p), F = st.up ? L_(st.f) : null, idx = () => X.battle()?.boss?.idx || 0;
  const name = (q) => (q.wild ? (st.up ? 'The wild guard' : 'The landmark') : q.owner || `The ${F.faction} guard`), at = () => Math.min(idx(), team.length - 1);
  const L = { id: p.id, land: p.land, get name() { return name(team[at()]); }, intro: team[0].wild ? W('introWild') : W('intro') };
  BATTLE = { p, from: st.up ? st.f : null, fromName: st.who, startedAt: Date.now(), result: null, players: team.filter((q) => q.uid).length };
  X.start({ L }, team.map((q) => q.u), { tag: () => ownerTag(p, st.f, team[at()], at() + 1, team.length), ping: () => { if (p.park) LEAD.ping(L); }, onWin, onLoss: async (l, say) => { await say(st.up ? `The ${F.faction} flag still flies.` : 'The wild guards keep the landmark.'); }, after });
}
/* say that a battle begins: the rules let a win through only some time after this */
async function begin(p) {
  if (N.local) return true; const d = db(), uid = me(); if (!d) return false;
  try {
    if (N.by === undefined) { const r = await later(d.doc('flagby/' + uid).get(), 8000); N.by = r.exists ? r.data() : null; }
    const day = today(), c = N.by?.d === day ? N.by.c : 0; if (c >= D.maxPerDay) { T().won = Math.max(T().won, c); return 'day'; }
    const doc = { d: day, c, s: p.id, w: '', sa: d.now(), at: d.now() };
    await later(d.doc('flagby/' + uid).set(doc), 8000); N.by = { ...doc }; return true;
  } catch (e) { N.by = undefined; if (denied(e)) console.warn('[takeovers] start refused'); return false; }
}
const packed = (p, u, d) => ({ n: p.park || D.outside.showNames === 'all' ? String(S().name || 'Explorer').slice(0, 14) : '', s: u.sid, l: clamp(Math.round(u.lvl), 1, 100), m: (u.moves || []).slice(0, 4), h: !!u.shiny, at: d ? d.now() : now() });
/* put the flag up. 'up' | 'queued' (no signal: it goes up by itself later) | 'late' (someone was faster) | 'mate' (your own faction was) | 'error' */
async function plant(p, u) {
  const uid = me(), f = fac(), d = db(), doc = { a: p.area, f, by: uid, t: d ? d.now() : now(), u: d ? d.now() : now(), g: { [uid]: packed(p, u, d) } }; doc.n = doc.g[uid].n;
  if (N.local) { N.docs.set(p.id, clean({ ...doc })); N.local.save?.(); return 'up'; }
  if (!d) return 'error';
  const wait = D.minFightSeconds * 1000 + 1500 - (Date.now() - BATTLE.startedAt); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const day = today(), c = (N.by?.d === day ? N.by.c : 0) + 1;
  const go = d.batch().update('flagby/' + uid, { d: day, c, s: '', w: p.id, at: d.now() }).set('flags/' + p.id, doc).commit();
  const done = () => { N.by = { d: day, c, s: '', w: p.id }; };
  try { await later(go, 9000); done(); if (BATTLE?.from) NB.tell('lost', { flag: p.id }); return 'up'; }
  catch (e) {
    if (e.code === 'timeout') { go.then(() => { done(); X.toast(`Your flag is up at ${p.name}!`, 3200); }).catch(() => { N.by = undefined; X.toast(`Someone else's flag went up at ${p.name} first.`, 3200); }); return 'queued'; }
    N.by = undefined;
    try { const r = await later(d.doc('flags/' + p.id).get(), 6000), v = r.exists ? clean(r.data()) : null; if (v) { N.docs.set(p.id, v); if (upNow(v)) return v.f === f ? 'mate' : 'late'; } } catch (e2) { }
    return 'error';
  }
}
/* the Uni that stands guard unless you pick another: the one that won, else the strongest of your team that isn't on guard somewhere */
function guardUni() {
  const on = new Set(T().guards.map((g) => g.uni)), team = X.partyUnis(), b = X.battle()?.me; if (b && !on.has(b.uid)) return b;
  return team.filter((u) => !on.has(u.uid)).sort((a, c) => X.power(c) - X.power(a))[0] || b || team[0];
}
async function give(items, say) { const s = S(), got = []; for (const [k, n] of Object.entries(items)) if (X.ITEMS[k] && n > 0) { s.items[k] = (s.items[k] || 0) + n; got.push([k, n]); } if (say && got.length) await say(`You got ${RW.itemsText(Object.fromEntries(got))}.`); return got; }
const roll = (list) => { const o = {}; for (const [k, a, b] of list || []) { const n = rndi(a, b); if (n > 0) o[k] = (o[k] || 0) + n; } return o; };
async function onWin(L, say) {
  const B = BATTLE, p = B.p, t = T(), u = guardUni(), s = S(); await say(W('raising'));
  let r = await plant(p, u); if (r === 'mate') r = (await join(p, u, true)) ? 'mate' : 'late';
  B.result = r; B.uni = u; B.items = {};
  if (r === 'error') { await say('The flag wouldn\'t go up this time. Try again in a moment.'); return null; }
  if (r === 'late') { const st = look(p); await say(`You won, but ${st.up && st.who ? st.who : 'someone else'} was faster: ${st.up ? `the ${L_(st.f).faction} flag` : 'another flag'} is already up.`); B.items = { ...D.tooLate }; await give(B.items, say); X.save(); return null; }
  const first = !t.won; if (r !== 'mate') { t.won++; s.stats.flagsWon = (s.stats.flagsWon || 0) + 1; mark(p, u); note({ k: 'won', id: p.id, name: p.name, f: B.from, who: B.fromName }); }
  B.items = roll(D.win); if (B.players) for (const [k, n] of Object.entries(D.perGuard || {})) B.items[k] = (B.items[k] || 0) + n * B.players; if (first) for (const [k, n] of Object.entries(D.firstWin)) B.items[k] = (B.items[k] || 0) + n; B.first = first;
  give(B.items); X.save(); paint(); if (r === 'queued') await say(W('queued'));
  return null;
}
/* back on the map: the flag goes up, then the card with what you got and who stands guard */
function after() {
  const B = BATTLE; BATTLE = null; if (!B || !['up', 'queued', 'mate'].includes(B.result)) return;
  X.burst(B.p.x, B.p.y, L_(fac()).colour); setTimeout(() => { X.sfx('levelUp'); won(B); }, 1100);
}

/* =============================== guards, refreshing =============================== */
/* remember that my Uni stands here (for the duty reward, and so it isn't picked twice) */
function mark(p, u) { const t = T(); settle(true); t.guards = t.guards.filter((g) => g.id !== p.id); t.guards.push({ id: p.id, name: p.name, at: now(), paid: 0, uni: u.uid, sid: u.sid }); }
async function join(p, u, quiet) {
  const st = look(p), uid = me(), d = db(); if (!st.up || !st.ours || (!st.mine && st.guards.length >= places())) return false;
  const q = packed(p, u, d);
  if (N.local) { st.v.g[uid] = { ...q }; st.v.u = now(); N.local.save?.(); }
  else { if (!d) return false; try { await later(d.doc('flags/' + p.id).update({ [`g.${uid}`]: q, u: d.now() }), 8000); } catch (e) { const why = denied(e) ? await whyFull(p, st) : W('offline'); if (!quiet) X.toast(why, 3200); return false; } }
  mark(p, u); X.save(); paint(); return true;
}
/* a guard was refused: is the landmark full by now, or do the published rules still stop at three? */
async function whyFull(p, st) {
  try { const r = await later(db().doc('flags/' + p.id).get(), 6000), v = r.exists ? clean(r.data()) : null; if (v) { N.docs.set(p.id, v); if (upNow(v) && v.f === fac() && !v.g[me()] && Object.keys(v.g).length >= 3 && Object.keys(v.g).length < D.guards.max) { N.capTill = Date.now() + 10 * MIN; return W('capped'); } } } catch (e) { }
  return st.mine ? W('offline') : 'That guard place was just taken.';
}
async function pickGuard(p) {
  const on = Object.fromEntries(T().guards.filter((g) => g.id !== p.id).map((g) => [g.uni, g.name]));
  const u = await X.pick({ title: `Guard ${p.name}`, note: W('guardNote'), who: 'guard', go: 'Stand guard', block: (x) => (on[x.uid] ? `Already on guard at ${on[x.uid]}` : '') });
  if (!u) return openCard(p); if (await join(p, u)) { X.sfx('item'); X.toast(`${X.nameOf(u)} stands guard at ${p.name}`, 2600); X.burst(p.x, p.y, L_(fac()).colour); } openCard(p);
}
const supplyLeft = (p) => { const t = T(); return t.sup[p.id] ? 'done' : Object.keys(t.sup).length >= D.supplies.perDay ? 'max' : 'ok'; };
async function refresh(p) {
  const st = look(p), t = T(), d = db(); if (!st.up || !st.ours || !near(p) || supplyLeft(p) === 'done') return;
  const paid = supplyLeft(p) === 'ok'; t.sup[p.id] = 1;
  if (now() - st.v.u > H) { if (N.local) { st.v.u = now(); N.local.save?.(); } else if (d) d.doc('flags/' + p.id).update({ u: d.now() }).catch(() => { }); }
  const got = paid ? await give(roll(D.supplies.items)) : []; X.save(); X.sfx('item'); X.burst(p.x, p.y, L_(st.f).colour);
  X.toast(got.length ? `The flag flies on! You got ${RW.itemsText(Object.fromEntries(got))}.` : 'The flag flies on!', 3000); openCard(p);
}
/* pay for the hours my guards have stood, and notice flags that were lost */
function settle(quiet) {
  const t = T(), s = S(), uid = me(); let dirty = false; if (!isOpen() || !t) return;
  for (const g of [...t.guards]) {
    const v = N.docs.get(g.id) || N.got.get(g.id); if (v === undefined) continue;   // not looked up yet
    const on = v?.g?.[uid], real = on ? on.at : g.at; let end = now(), over = null;
    if (!v) { end = g.at + D.flagHours * H; over = 'fell'; } else if (on) { if (!upNow(v)) { end = endOf(v); over = 'fell'; } } else { end = Math.min(v.t, g.at + D.maxHours * H); over = v.f === fac() ? 'fell' : 'lost'; }
    if (over && now() < g.at + 2 * MIN) continue;                                  // just placed: the doc may still be on its way
    const h = Math.max(0, Math.floor((Math.min(end, now()) - Math.min(real, g.at)) / H)), more = h - g.paid;
    if (more > 0) {
      s.stats.flagHours = (s.stats.flagHours || 0) + more; const E = D.duty.everyHours, n = Math.floor(h / E) - Math.floor(g.paid / E); g.paid = h; dirty = true;
      if (n > 0) RW.add({ id: `duty|${g.id}|${Math.round(g.at / 1000)}|${h}`, src: 'guards', p: 'g' + today(), title: `Guard duty at ${g.name}: ${h} hours`, items: Object.fromEntries(Object.entries(D.duty.items).map(([k, x]) => [k, x * n])) }, s);
    }
    if (over) {
      t.guards = t.guards.filter((x) => x !== g); dirty = true; const spot = here().find((p) => p.id === g.id) || { park: g.id.startsWith('lm_') }, who = over === 'lost' ? nameFor(spot, v.by, v.n) || `The ${L_(v.f).faction}s` : '';
      note({ k: over, id: g.id, name: g.name, who, f: v?.f || null, h }); if (!quiet) MSG.push(over === 'lost' ? W('lost', { player: who, name: g.name }) : W('fell', { name: g.name }));
    }
  }
  if (dirty) { X.save(); redraw(); }
}
/* my guards away from here: read their docs now and then */
let lookAt = 0;
async function lookUp() {
  const d = db(), t = T(); if (!d || !isOpen() || !N.live || Date.now() < lookAt || !t.guards.length) return; lookAt = Date.now() + 10 * MIN;
  for (const g of t.guards) { if (N.docs.has(g.id)) { N.got.delete(g.id); continue; } if (g.id.startsWith('lm_') && !X.real()) { N.got.set(g.id, null); continue; } try { const r = await later(d.doc('flags/' + g.id).get(), 8000); if (!r.metadata?.fromCache) N.got.set(g.id, r.exists ? clean(r.data()) : null); } catch (e) { return; } }
}

/* =============================== news on the map =============================== */
const MSG = [];
/* somebody's flag just went up around here */
function news(id, v) {
  if (v.by === me() || now() - v.t > 5 * MIN) return; const p = here().find((q) => q.id === id); if (!p) return;
  X.burst(p.x, p.y, L_(v.f).colour); if (T().guards.some((g) => g.id === id)) { if (v.f !== fac()) NB.live('lost', { who: id, place: p.name, faction: L_(v.f).faction }); return; }   // "X took it from you" says it
  const who = nameFor(p, v.by, v.n); MSG.push(`${who ? `${who} put up the ${L_(v.f).faction} flag` : `The ${L_(v.f).faction} flag went up`} at ${p.name}`);
}
export function tick() {
  if (!D.on || !X || !S()?.unis?.length || document.hidden) return;
  T(); listen(areasNow()); paint(); lookUp(); settle(); if (MSG.length && X.idle()) X.toast(MSG.shift(), 3600);
}

/* =============================== drawing =============================== */
const SWORDS = '<g fill="none" stroke="#3a3350" stroke-width="5" stroke-linecap="round"><path d="M17 15L45 47M47 15L19 47"/><path d="M13 40l13 11M51 40L38 51" stroke-width="4.500"/></g>';
/* a waving flag, as a picture: f = faction id, or null for an open landmark */
export function flagSvg(f, w = 90, still = false) {
  const c = f ? L_(f).colour : D.look.open.colour, em = f ? FAC.emblemSvg(f) : SWORDS, id = 'tk' + (f || 'o');
  return `<svg class="tkFlag${still ? '' : ' wave'}" viewBox="0 0 120 130" width="${w}" height="${Math.round(w * 130 / 120)}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${c}" /><stop offset=".45" stop-color="${c}" stop-opacity=".82"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <ellipse cx="24" cy="123" rx="20" ry="5" fill="rgba(0,0,0,.25)"/><rect x="20" y="10" width="7" height="112" rx="3.500" fill="#8a5a32" stroke="#1e1a24" stroke-width="3"/><circle cx="23.500" cy="9" r="7" fill="#ffd84a" stroke="#1e1a24" stroke-width="3"/>
    <g class="tkCloth"><path d="M28 18C46 10 62 26 80 19 94 14 104 16 113 20 108 34 108 48 113 66 100 60 92 62 80 66 62 72 46 57 28 65Z" fill="#fff"/><path d="M28 18C46 10 62 26 80 19 94 14 104 16 113 20 108 34 108 48 113 66 100 60 92 62 80 66 62 72 46 57 28 65Z" fill="url(#${id})" stroke="#1e1a24" stroke-width="3.500" stroke-linejoin="round"/>
    <circle cx="69" cy="42" r="18" fill="#fffaf0" stroke="#1e1a24" stroke-width="2.500"/><g transform="translate(55 28) scale(.4375)" stroke="#1e1a24" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${em}</g></g></svg>`;
}
const pill = (f, text) => `<span class="tkPill" style="--c:${f ? L_(f).colour : '#6a6478'}">${esc(text)}</span>`;
const bar = (k, c) => `<div class="tkBar"><i style="width:${Math.round(clamp(k, 0, 1) * 100)}%;background:${c}"></i></div>`;
const energyColour = (k) => (k > .66 ? '#3ec46d' : k > .4 ? '#f0b429' : '#e8563a');
/* who a guard belongs to: their picture and name, "You" for your own, or a wild guard */
const ownerLine = (p, f, q, size = 24) => (q.wild ? `<div class="tkOwn wild"><span>${esc(W('wildGuard'))}</span></div>` : `<div class="tkOwn">${faceFor(p, q.uid, f, size)}<span>${esc(q.mine ? S().name : q.owner || `${L_(f).faction} player`)}</span>${q.mine ? pill(f, 'You') : X.isFriend?.(q.uid) ? pill(null, 'Friend') : ''}</div>`);
/* the same in a battle, under the opponent's box (js/game.js updateBoxes) */
export const ownerTag = (p, f, q, n, of) => `<div class="tkTag">${q.wild ? `<span>${esc(W('wildGuard'))}</span>` : `${faceFor(p, q.uid, f, 26)}<span>${esc(q.owner || `${L_(f).faction} player`)}</span>`}<small>${n} of ${of}</small></div>`;
function guardRow(q, st) {
  const sp = X.SPECIES[q.u.sid];
  return `<div class="tkGuard${q.wild ? ' wild' : ''}${q.mine ? ' mine' : ''}"><div class="sprite">${X.uniSvg(q.u)}</div><div class="info"><div class="name">${esc(sp.name)} <small>Lv ${q.u.lvl}</small></div>${ownerLine(st.p, st.f, q)}${bar(q.energy, energyColour(q.energy))}</div><b>${Math.round(q.energy * 100)}%</b></div>`;
}
const soon = () => { const st = status(); return `<div class="tkNote">${flagSvg(fac(), 84)}<b>${esc(st === 'rules' ? W('soonTitle') : W('title'))}</b><p>${esc(W(st === 'rules' ? 'soon' : st === 'local' ? 'local' : 'offline'))}</p></div>`; };
const how = () => `<div class="tkHow">${D.words.how.map(([i, t]) => `<div><b>${i}</b><span>${esc(t.replace('{h}', D.flagHours).replace('{m}', D.maxHours).replace('{g}', D.guards.max))}</span></div>`).join('')}</div>`;

/* tapping a landmark's flag on the map */
export function openCard(p) {
  injectCss(); if (!isOpen()) return open(); const st = look(p), team = teamAt(p).sort((a, b) => !!b.mine - !!a.mine || !!a.wild - !!b.wild), max = D.guards.max, count = st.guards.length, t = T(), close = near(p), F = st.up ? L_(st.f) : null, left = st.up ? st.ends - now() : 0;
  const btn = [], b = (id, text, cls = '', off = false) => btn.push(`<button class="btn ${cls}" id="${id}"${off ? ' disabled' : ''}>${esc(text)}</button>`); let line = '';
  if (!st.ours) {
    if (st.shield > 0) b('tkNo', `Shielded for ${span(st.shield)}`, '', true); else if (t.won >= D.maxPerDay) { b('tkNo', 'Back tomorrow', '', true); line = W('dayDone', { n: D.maxPerDay }); } else if (close) b('tkGo', W('challenge'), 'gold'); else b('tkWalk', X.tapMode() ? 'Walk there' : W('walk'));
    line = line || W(st.up ? 'howFlag' : 'howOpen');
  } else {
    const sup = supplyLeft(p), room = st.mine || count < places(), add = room && !st.mine;
    if (!close) b('tkWalk', X.tapMode() ? 'Walk there' : W(add ? 'walkGuard' : 'walkMine')); else { if (room) b('tkGuard', W(st.mine ? 'change' : 'guard'), add ? 'gold' : ''); if (sup === 'done') b('tkNo', `✓ ${W('refreshed')}`, '', true); else b('tkFresh', W('refresh'), add ? '' : 'gold'); }
    line = add ? W('free', { n: places() - count, m: max }) : !room ? (count < max ? W('capped') : W('full', { n: max })) : close ? `Refreshing it gives you supplies and a full ${D.flagHours} hours.` : '';
  }
  const by = st.up ? (st.who ? `${st.v.by === me() ? 'You' : st.who} put it up ${now() - st.v.t < 2 * MIN ? 'just now' : span(now() - st.v.t) + ' ago'}` : `Up for ${span(now() - st.v.t)}`) : '';
  const body = X.openSheet(p.name, `<div class="tkHero" style="--c:${st.up ? F.colour : '#6a6478'}">${flagSvg(st.f, 96)}<div class="info"><div class="tkHN">${st.up ? esc(F.faction) : esc(W('open'))}</div><div>${esc(st.up ? by : W('openLong'))}</div>${st.up ? `<div class="tkTime"><span>${st.ours ? 'Your flag' : 'The flag'} comes down in ${span(left)}</span>${bar(left / (D.flagHours * H), '#ffd84a')}</div>` : ''}</div></div>
    <h4>${st.up ? `On guard: ${count} of ${max} from ${st.ours ? 'your faction' : 'players'}` : 'Guarded by'}${st.up && held(st.f) > D.guards.thinAfter ? '<small>spread thin</small>' : ''}</h4>${team.map((q) => guardRow(q, { f: st.f, p })).join('')}
    ${line ? `<p class="note">${esc(line)}</p>` : ''}<div class="btns tkAct">${btn.join('')}</div><button class="tkLink" id="tkAll">All landmarks and how it works</button>`);
  const on = (id, f) => body.querySelector('#' + id)?.addEventListener('click', f);
  on('tkGo', () => challenge(p)); on('tkGuard', () => pickGuard(p)); on('tkFresh', () => refresh(p)); on('tkAll', () => open());
  on('tkWalk', () => { if (X.tapMode()) { X.closeSheet(); X.walkTo(p.x, p.y + 30); } else X.toast(`About ${metresTo(p)} m away`); });
  UI.card = p; if (UI.faces !== p.id) loadFaces(p); UI.faces = null;
}
/* the card after a takeover */
async function won(B) {
  injectCss(); const f = fac(), F = L_(f), p = B.p, u = B.uni, mate = B.result === 'mate';
  const items = Object.entries(B.items).map(([k, n]) => `<span class="tkItem">${X.itemPic(k, 34)}<b>×${n}</b></span>`).join('');
  const v = await X.card(`<div class="tkWon" style="--c:${F.colour}">${flagSvg(f, 150)}<h3>${esc(p.name)} is yours!</h3><p>${mate ? `Your faction had just put its flag up, so your Uni joined the guards.` : B.from ? `You took it from ${esc(B.fromName || `the ${L_(B.from).faction}s`)}. Everyone can see the ${esc(F.faction)} flag now.` : `Everyone can see the ${esc(F.faction)} flag now.`}</p>
    <div class="tkGuard"><div class="sprite">${X.uniSvg(u)}</div><div class="info"><div class="name">${esc(X.nameOf(u))} stands guard</div><div class="sub">${esc(W('guardNote'))}</div></div></div>
    <div class="tkItems">${items}</div>${B.first ? '<p class="note">With a bonus for your first flag today</p>' : ''}</div><div class="btns"><button class="btn" data-v="swap">Pick another guard</button><button class="btn gold" data-v="ok">Great!</button></div>`, 'tkCard');
  if (v === 'swap') pickGuard(p);
}
/* the list: Menu > Landmarks, or Faction > My faction */
const UI = { card: null };
const isUp = (id) => { const e = document.getElementById(id); return e && !document.getElementById('sheet')?.classList.contains('hidden') ? e : null; };
function redraw() { if (isUp('tkRoot')) draw(); else if (UI.card && isUp('tkAll')) { const y = document.getElementById('sheetBody').scrollTop; UI.faces = UI.card.id; openCard(UI.card); document.getElementById('sheetBody').scrollTop = y; } }
/* landmarks my Unis guard, so a notification can name them (js/notify.js) */
export const guarding = () => (T()?.guards || []).map((g) => ({ id: g.id, name: g.name }));
export function open() { if (!S()) return; injectCss(); tick(); X.openSheet(W('title'), '<div id="tkRoot"></div>'); draw(); }
function draw() {
  const r = document.getElementById('tkRoot'); if (!r) return; const st = status();
  if (st !== 'open') { r.innerHTML = `${st === 'wait' ? '<div class="tkNote"><p>Looking for landmarks...</p></div>' : soon()}<h4>How it works</h4>${how()}`; return; }
  const t = T(), list = here().map((p) => ({ p, st: look(p), m: metresTo(p) })).sort((a, b) => a.m - b.m), n = Object.fromEntries(IDS.map((f) => [f, list.filter((q) => q.st.f === f).length]));
  const row = ({ p, st: s, m }) => `<button class="tkRow" data-lm="${esc(p.id)}">${flagSvg(s.f, 46, true)}<div class="info"><div class="name">${esc(p.name)}</div><div class="sub">${s.up ? `${pill(s.f, L_(s.f).faction)} ${s.shield > 0 ? '🛡 ' : ''}${span(s.ends - now())} left` : pill(null, W('open'))}${s.ours ? ` · ${s.guards.length} of ${D.guards.max} guards${s.mine ? ', one is yours' : s.guards.length < places() ? ', add yours' : ''}` : ''}</div></div><b>${m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m'}</b></button>`;
  const ago = (x) => { const h = Math.floor((now() - x) / H); return h < 1 ? 'just now' : h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`; };
  const line = (e) => (e.k === 'won' ? `You took ${e.name}${e.f ? ` from ${e.who || `the ${L_(e.f).faction}s`}` : ''}` : e.k === 'lost' ? `${e.who} took ${e.name} after ${e.h} h` : `Your flag at ${e.name} came down after ${e.h} h`);
  r.innerHTML = `${RW.bar(['guards'])}<div class="tkRace">${[...IDS].sort((a, b) => n[b] - n[a]).map((f) => `<div class="${f === fac() ? 'mine' : ''}">${FAC.emblem(f, 42)}<b>${n[f]}</b><small>${esc(L_(f).faction)}</small></div>`).join('')}</div>
    <p class="note">${X.real() ? 'Landmarks around you' : 'Landmarks in the park'}. You've put up ${t.won} of ${D.maxPerDay} flags today.</p>
    ${list.length ? list.map(row).join('') : '<div class="tkNote"><p>No landmark near here yet. The map may still be loading.</p></div>'}
    ${t.guards.length ? `<h4>My guards</h4>${t.guards.map((g) => `<div class="tkGuard"><div class="sprite">${X.uniSvg({ sid: X.SPECIES[g.sid] ? g.sid : Object.keys(X.SPECIES)[0] })}</div><div class="info"><div class="name">${esc(g.name)}</div><div class="sub">On guard for ${span(Math.max(MIN, now() - g.at))}</div></div></div>`).join('')}` : ''}
    ${t.log.length ? `<h4>What happened</h4>${t.log.slice(0, 6).map((e) => `<div class="tkLog"><span>${e.k === 'won' ? '⚑' : e.k === 'lost' ? '⚔' : '⏳'}</span><div>${esc(line(e))}</div><small>${ago(e.t)}</small></div>`).join('')}` : ''}<h4>How it works</h4>${how()}`;
  r.querySelectorAll('[data-lm]').forEach((b) => b.onclick = () => { const q = list.find((x) => x.p.id === b.dataset.lm); if (q) openCard(q.p); });
}
/* the row in the Menu and on the My faction tab */
export function menuRow() {
  if (!D.on || !S()) return ''; injectCss(); const st = status(), f = fac(), n = st === 'open' ? here().filter((p) => look(p).f === f).length : 0, all = st === 'open' ? here().length : 0;
  return `<button class="row tkMenu" data-tk="1">${flagSvg(f, 44, true)}<div class="info"><div class="name">${esc(W('title'))}</div><div class="sub">${esc(st === 'rules' ? 'Takeovers open soon' : st === 'open' && all ? `Your faction holds ${n} of ${all} near you` : W('sub'))}</div></div>${RW.tag(['guards'])}</button>`;
}
export const wire = (el) => el.querySelectorAll('[data-tk]').forEach((b) => b.onclick = () => open());

/* =============================== start, dev tools, tests =============================== */
let started = false;
export function init(ctx) {
  X = ctx; PARK = null; if (S()) repair(); RW.source('guards', { open: () => open(), live: (p) => p === 'g' + today(), redraw });
  FAC.setExtra({ html: menuRow, wire, hides: (a) => a.id === 'flag' || a.id === 'guard' ? !isOpen() : false });
  if (started) return; started = true; setInterval(() => { try { tick(); } catch (e) { console.warn('[takeovers]', e); } }, 2000);
}
/* takeovers on this phone only: no database, nobody else sees it (dev tools and takeovers.html) */
export function devLocal(on = true) { stop(); N.docs.clear(); N.got.clear(); N.local = on ? {} : null; N.uid = null; N.off = 0; N.st = on ? 'open' : 'wait'; tick(); redraw(); return on; }
/* takeovers.html: show the menus as they are before the feature opens */
let PRE = null; export const setPreview = (st) => { PRE = st; };
export const devIsLocal = () => !!N.local;
/* a made-up rival (or your own faction) puts a flag up: at the nearest landmark, or p */
const DEV_LOOKS = [{ hair: 'hair_curly', hairColour: '#b8442a', skin: '#ffe0c8' }, { hair: 'hair_bob', hairColour: '#2a1d18', skin: '#e8b48c' }, { hair: 'hair_spacebuns', hairColour: '#3d8ef0', skin: '#a46c44' }, { hair: 'hair_long', hairColour: '#6e4630', skin: '#7d5032' }, { hair: 'hair_braids', hairColour: '#e8c070', skin: '#ffd9bd' }];
export function devFlag(f, o = {}) {
  if (!N.local) return null; const p = o.p || here().map((q) => [metresTo(q), q]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!p) return null;
  const t = now() - (o.hours ?? 3) * H, pool = UNIS.filter((u) => u.land === f && u.rarity !== 'mythical'), g = {}, names = o.names || ['Robin', 'Sky', 'Max', 'Juniper', 'Bo']; N.local.faces ||= {};
  for (let i = 0; i < (o.guards ?? 2); i++) { const u = X.makeUni(LEAD.formAt(pool[(i * 7 + 3) % pool.length].id, topLevel()), topLevel(), false); N.local.faces['dev' + i] = { name: names[i], look: { ...OUTFITS.defaultLook, ...DEV_LOOKS[i] } }; g['dev' + i] = { n: names[i], s: u.sid, l: u.lvl, m: u.moves, h: false, at: Math.min(now(), t + i * H) }; }
  if (o.me) g.me = { ...packed(p, o.me), at: now() - 2 * H };
  N.docs.set(p.id, clean({ a: p.area, f, by: 'dev0', n: names[0], t, u: t + (o.guards > 1 ? H : 0), g })); paint(); redraw(); return p;
}
export const _test = { walk: (x, y) => X.walkable(x, y), N, D, T, look, settle, plant, join, challenge, begin, energy, areasNow, here, clean, refresh, won, lookUp: () => { lookAt = 0; return lookUp(); }, reset: () => { stop(); N.uid = null; }, set battle(b) { BATTLE = b; } };

/* =============================== styles =============================== */
function injectCss() {
  if (document.getElementById('tkCss')) return; const st = document.createElement('style'); st.id = 'tkCss';
  st.textContent = `
.tkFlag{flex:none;overflow:visible}.tkFlag.wave .tkCloth{transform-origin:28px 40px;animation:tkWave 2.6s ease-in-out infinite}@keyframes tkWave{0%,100%{transform:skewY(0) scaleX(1)}30%{transform:skewY(3deg) scaleX(.97)}65%{transform:skewY(-3deg) scaleX(1.02)}}@media (prefers-reduced-motion:reduce){.tkFlag.wave .tkCloth{animation:none}}
.tkHero{display:flex;gap:14px;align-items:center;padding:14px;border-radius:18px;border:2.5px solid var(--line);box-shadow:0 4px 0 var(--line);color:#fff;background:linear-gradient(135deg,color-mix(in srgb,var(--c) 72%,#000),color-mix(in srgb,var(--c) 30%,#120c1e))}
.tkHero .info{flex:1;min-width:0;font-size:14.5px;line-height:1.35}.tkHN{font-size:23px;font-weight:700;line-height:1.15}.tkTime{margin-top:8px;font-size:13px}
.tkBar{height:9px;border-radius:6px;background:color-mix(in srgb,currentColor 20%,transparent);overflow:hidden;margin-top:4px}.tkBar i{display:block;height:100%;border-radius:6px}
.tkGuard{display:flex;gap:10px;align-items:center;padding:5px 12px 5px 7px;border-radius:14px;background:var(--panel2);margin-bottom:6px;text-align:left}.tkGuard .sprite{flex:none;width:50px;height:50px}.tkGuard .sprite svg,.tkGuard .sprite img{width:100%;height:100%;object-fit:contain}.tkGuard .info{flex:1;min-width:0}.tkGuard .name{font-weight:700;overflow-wrap:anywhere}.tkGuard .name small{font-weight:600;color:var(--mute)}.tkGuard .sub{font-size:13px;color:var(--mute)}.tkGuard>b{font-size:14px;min-width:42px;text-align:right}
.tkGuard.wild{background:none;outline:2px dashed color-mix(in srgb,var(--txt) 22%,transparent);outline-offset:-2px}.tkGuard.mine{outline:2.5px solid #ffd84a;outline-offset:-1px}.tkOwn{display:flex;align-items:center;gap:5px;min-height:24px;font-size:14px;font-weight:600;margin:1px 0 2px}.tkOwn svg{flex:none;width:24px;height:24px;display:block}.tkOwn>span:not(.tkPill){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tkOwn .tkPill{flex:none}.tkOwn.wild{font-weight:500;color:var(--mute)}
.tkTag{position:absolute;left:-3px;top:100%;margin-top:6px;display:flex;align-items:center;gap:5px;max-width:100%;padding:2px 9px 2px 5px;border:2.5px solid #0c0a10;border-radius:11px;background:#fffaf0;color:#1e1a24;font-size:13.5px;font-weight:700;line-height:1.2;white-space:nowrap;visibility:visible}.tkTag svg{flex:none;width:26px;height:26px;display:block}.tkTag span{overflow:hidden;text-overflow:ellipsis;padding-left:3px}.tkTag small{font-size:11.5px;font-weight:600;color:#6d6478}.ibox.open .tkTag{display:none}
.tkLink{display:block;width:100%;min-height:44px;margin-top:6px;font-weight:600;font-size:14.5px;color:var(--txt);text-decoration:underline;text-underline-offset:3px}
.tkRace{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin-bottom:4px}.tkRace>div{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px 6px;border-radius:14px;background:var(--panel2);text-align:center}.tkRace .mine{outline:2.5px solid #ffd84a;outline-offset:-1px}.tkRace b{font-size:20px;line-height:1.1}.tkRace small{font-size:11px;line-height:1.1;color:var(--mute)}
.tkRow{display:flex;gap:10px;align-items:center;width:100%;padding:6px 12px 6px 8px;border-radius:14px;background:var(--panel2);margin-bottom:7px;text-align:left;color:var(--txt);min-height:62px}.tkRow .info{flex:1;min-width:0}.tkRow .name{font-weight:700;overflow-wrap:anywhere}.tkRow .sub{font-size:13px;color:var(--mute)}.tkRow>b{font-size:14px;white-space:nowrap}
.tkPill{display:inline-block;padding:0 8px;border-radius:999px;background:var(--c);color:#fff;font-size:11.5px;font-weight:600;line-height:18px;text-shadow:0 1px 1px rgba(0,0,0,.55)}
.tkMenu{cursor:pointer;width:100%;text-align:left;color:var(--txt);font:inherit}.tkNote{display:flex;flex-direction:column;align-items:center;padding:16px;border-radius:14px;background:var(--panel2);text-align:center}.tkNote p{margin:6px 0 0;color:var(--mute);font-size:14.5px}
.tkHow{display:grid;gap:8px}.tkHow>div{display:grid;grid-template-columns:28px 1fr;gap:8px;align-items:start;font-size:15px;line-height:1.35}.tkHow b{font-size:18px;text-align:center}
.tkLog{display:flex;gap:9px;align-items:baseline;padding:7px 2px;border-bottom:1.5px solid color-mix(in srgb,var(--txt) 10%,transparent);font-size:14.5px}.tkLog div{flex:1}.tkLog small{color:var(--mute);white-space:nowrap}
.tkWon h3{margin:4px 0 2px;font-size:23px}.tkWon p{margin:0 0 12px}.tkItems{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}.tkItem{display:flex;align-items:center;gap:3px;padding:4px 10px 4px 6px;border-radius:12px;background:var(--panel2)}.tkCard .box{background:radial-gradient(circle at 50% 0,color-mix(in srgb,var(--fc) 45%,var(--panel)),var(--panel) 60%)}.tkCard .note{margin:8px 0 0}
.tkAct .btn{flex:1 1 0;min-width:0;padding:8px 6px;font-size:15px;line-height:1.15}.tkAct{flex-wrap:nowrap;position:sticky;bottom:0;z-index:1;margin:0 -4px;padding:8px 4px;background:var(--panel);box-shadow:0 24px 0 var(--panel)}
@media (max-height:640px){.tkHero{padding:9px 12px}.tkHero .tkFlag{width:74px;height:auto}.tkHN{font-size:20px}.tkGuard .sprite{width:44px;height:44px}.tkWon .tkFlag{width:84px;height:auto}.tkWon h3{font-size:20px;margin:0}.tkWon p{margin:0 0 7px;font-size:14px}.tkCard .note{margin:5px 0 0}}`;
  document.head.appendChild(st);
}
