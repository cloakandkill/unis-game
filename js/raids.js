/* =====================================================================
   Uni-mons — ritual bosses: multiplayer boss fights at ritual platforms
   (RAIDS and RAID_UNIS in js/data.js; guide: docs/DESIGNER-GUIDE.md,
   "Ritual bosses")
   =====================================================================
   · When: each platform rolls a boss every RAIDS.everyMinutes from the
     shared clock (EV.now) and the platform id, so every phone agrees.
     A raid's id is "<platform>-<window number>".
   · Shared health: the boss has BOSS units of HP: 1000 per "boss share"
     x (hpShare.base + hpShare.perPlayer x (players - 1)). Each hit is
     turned into units by how much of a boss (at your level) it took off,
     so players of any level add up fairly. Every player writes only
     their own running total to raids/{raid}/p/{uid}; HP left = max -
     everyone's totals. Many phones can hit at once, and a player who
     drops out keeps what they did.
   · Without the database (offline, rules not published), the group is
     just you, and it all still works.
   · Rewards (once per raid, only if you did damage): XP, items, a chance
     at a ritual outfit piece, then the boss's Uni with 5 Summit Coins.
   ===================================================================== */
let X = null;
const DEVR = {};   // platform id -> a dev-tools raid
const D = () => (typeof RAIDS !== 'undefined' ? RAIDS : { platforms: [] });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const UNIT = 1000;   // HP units in one boss share
export function init(ctx) { X = ctx; }

/* ---------------------------------------------------------------- when */
/* the raid of platform p in clock window w, or null when no boss rolls there */
/* the schedule in force at time t: normally everyMinutes / activeMinutes / chance; inside a
   RAIDS.allDay window every platform always has a boss, back to back, everyMinutes each */
export function scheduleAt(t = X.now()) {
  const R = D();
  for (const o of R.allDay || []) {
    const a = Date.parse(o.from), b = Date.parse(o.to);
    if (a <= t && t < b) { const m = o.everyMinutes || 12; return { every: m * 60e3, act: m * 60e3, chance: 1, always: true, from: a, to: b }; }
  }
  return { every: R.everyMinutes * 60e3, act: Math.min(R.activeMinutes, R.everyMinutes) * 60e3, chance: R.chance ?? .5, always: false };
}
/* the raid of platform p in clock window w of schedule P, or null when no boss rolls there.
   Its id is "<platform>-<window number>" (all-day windows are shorter, so their numbers never meet the normal ones). */
export function raidOf(p, w, P = scheduleAt(w * D().everyMinutes * 60e3)) {
  if (P.always) return { rid: `${p.id}-${w}`, p, start: w * P.every, end: w * P.every + P.every, boss: p.boss };   // all day: one boss per window, the whole window
  const h = X.hash32(`raid|${p.id}|${w}`), r = X.prng(h);
  if (r() >= P.chance) return null;
  const start = w * P.every + Math.floor(r() * (P.every - P.act));
  return { rid: `${p.id}-${w}`, p, start, end: start + P.act, boss: p.boss };
}
export function activeAt(p, t = X.now()) {
  const dv = DEVR[p.id]; if (dv && dv.start <= t && t < dv.end) return dv;   // a dev-tools boss (this phone only)
  const P = scheduleAt(t), w = Math.floor(t / P.every);
  for (const k of [w, w - 1]) { const r = raidOf(p, k, P); if (r && r.start <= t && t < r.end) return r; }
  return null;
}
/* when the next boss rises over p (within a day), for the platform card */
export function nextAt(p, t = X.now()) {
  for (let tt = t, n = 0; n < 200; n++) {
    const P = scheduleAt(tt), w = Math.floor(tt / P.every), r = raidOf(p, w, P);
    if (r && r.start > t) return r.start;
    tt = (w + 1) * P.every; if (tt - t > 86400e3) break;
  }
  return null;
}

/* ---------------------------------------------------------------- where */
let SPOTS = null;
export function spots() {
  if (!SPOTS) SPOTS = D().platforms.map((p) => ({ p, id: p.id, x: p.at[0], y: p.at[1], hover: D().hover ?? 9, colour: X.LANDS[p.land]?.colour || '#7af0a0', platform: true }));
  return SPOTS;
}
export function mapSpots() { return decorate(spots()); }
/* fill in what the map shows (boss up? how many fighting? beaten by you?) for any list of platforms:
   the park's, or those on the real map (js/places.js) */
export function decorate(list) {
  const t = X.now();
  for (const s of list) { const r = activeAt(s.p, t); s.active = !!r; s.boss = r ? r.boss : null; s.count = r && G_[r.rid] ? playersIn(G_[r.rid]) : 0; s.done = !!(r && state().done[r.rid]); }
  return list;
}

/* ---------------------------------------------------------------- save */
function state() {
  const s = X.S(); const st = s.raids = s.raids && typeof s.raids === 'object' ? s.raids : {};
  for (const k of ['done', 'dmg']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
  if (!st.at || typeof st.at !== 'object') st.at = {};
  const cut = Date.now() - 2 * 86400e3; for (const k of Object.keys(st.dmg)) { if (!st.at[k]) st.at[k] = Date.now(); if (st.at[k] < cut) { delete st.dmg[k]; delete st.done[k]; delete st.at[k]; } }   // forget raids from 2+ days ago
  return st;
}

/* ---------------------------------------------------------------- groups */
const G_ = {};   // rid -> { raid, others: Map(uid -> { d, n }), me: number, sent, unsub, local }
const playersIn = (g) => Math.max(1, g.others.size + (g.joined || g.me > 0 || g.was ? 1 : 0));
export const group = (rid) => G_[rid] || null;
export function maxUnits(g) { const H = D().hpShare || {}; return UNIT * ((H.base ?? 4) + (H.perPlayer ?? 3) * Math.max(0, playersIn(g) - 1)); }
export function dealt(g) { let t = g.me; for (const o of g.others.values()) t += Math.max(0, o.d || 0); return t; }
export const left = (g) => Math.max(0, maxUnits(g) - dealt(g));

/* watch a running raid's group (who's in it, their damage) without joining */
export function watch(raid) {
  let g = G_[raid.rid];
  if (!g) g = G_[raid.rid] = { raid, others: new Map(), me: state().dmg[raid.rid] || 0, sent: -1, unsub: null, local: true, joined: false };
  const db = X.db(), uid = X.uid();
  if (!g.unsub && db && uid && !raid.dev) {
    try {
      g.unsub = db.q(`raids/${raid.rid}/p`, { limit: D().maxGroup || 20 }).onSnapshot((snap) => {
        for (const doc of snap.docs) {
          const d = doc.data(); if (doc.id === uid) { g.me = Math.max(g.me, +d.d || 0); g.sent = Math.max(g.sent, +d.d || 0); g.was = true; if (g.joined && g.sent < g.me) flush(g); continue; }
          g.others.set(doc.id, { d: Math.max(g.others.get(doc.id)?.d || 0, +d.d || 0), n: String(d.n || 'Explorer') });   // totals only go up
        }
        g.onChange?.();
      }, () => { g.unsub = null; });
    } catch (e) { g.unsub = null; }
  }
  return g;
}
/* join the group of a running raid (creates your damage doc; listens to everyone's) */
export async function join(raid) {
  const g = watch(raid);
  if (g.joined) return g;
  g.joined = true;
  const db = X.db(), uid = X.uid();
  if (db && uid && !raid.dev) {
    try {
      const ref = db.doc(`raids/${raid.rid}/p/${uid}`), cur = await ref.get();
      if (cur.exists) { g.me = Math.max(g.me, +cur.data().d || 0); g.sent = +cur.data().d || 0; }   // back after a reload or a faint: keep what you did
      else { await ref.set({ d: 0, at: db.now(), n: String(X.S().name || 'Explorer').slice(0, 14) }); g.sent = 0; g.lastW = Date.now(); }
      g.local = false; if (g.sent < g.me) flush(g);   // hits from before a reload that never reached the database
    } catch (e) { g.local = true; }   // offline or rules not published: a group of one
  }
  return g;
}
export function leave(rid) { const g = G_[rid]; if (!g) return; flush(g); g.unsub?.(); g.unsub = null; g.joined = false; }

/* a hit: dmg HP off a boss whose max HP (at your level) is bossMax */
export function hit(g, dmg, bossMax) {
  const u = Math.min(Math.max(1, left(g)), Math.max(1, Math.round(dmg / Math.max(1, bossMax) * UNIT)));   // no more than the HP that's left
  g.me += u; const st = state(); st.dmg[g.raid.rid] = g.me; st.at[g.raid.rid] = Date.now(); flush(g);
  return u;
}
/* write your running total. One write at a time, at least 1.25 s apart (the rules allow one a
   second and at most 3000 a write, so a big total goes up in steps). A failed write (too soon,
   offline) is tried again, waiting longer each time, until it goes through. */
export function flush(g) {
  if (g.local || g.sent >= g.me || g.inflight) return;
  const db = X.db(), uid = X.uid(); if (!db || !uid) return;
  const wait = (g.lastW || 0) + 1250 - Date.now();
  if (wait > 0) { clearTimeout(g.ft); g.ft = setTimeout(() => flush(g), wait); return; }
  const step = Math.min(g.me, g.sent + 3000);
  g.inflight = true; g.lastW = Date.now();
  const T = globalThis.__raidTest;   // tests only: a slow or broken connection
  (T ? new Promise((r, j) => setTimeout(() => (T.offline ? j(new Error('offline')) : r()), T.delay || 0)) : Promise.resolve()).then(() => db.doc(`raids/${g.raid.rid}/p/${uid}`).update({ d: step, at: db.now() }))
    .then(() => { g.sent = Math.max(g.sent, step); g.fails = 0; })
    .catch(() => { g.fails = (g.fails || 0) + 1; })
    .finally(() => { g.inflight = false; if (g.sent < g.me) { clearTimeout(g.ft); g.ft = setTimeout(() => flush(g), g.fails ? Math.min(8000, 1500 * g.fails) : 1250); } });
}
/* all of your hits have reached the database (always true when fighting alone) */
export const allSent = (g) => g.local || g.sent >= g.me;
/* the boss is down: wait until every hit of yours is saved for the group before the win counts,
   so a strong player can't win on their own screen ahead of everyone else. tell(text) shows
   progress. Resolves 'won', or 'pending' if your hits still haven't gone through after
   RAIDS.confirmSeconds (they keep being sent in the background, and resent after a reload). */
export async function confirmWin(g, tell = () => {}) {
  if (allSent(g)) return left(g) <= 0 ? 'won' : 'short';
  const until = Date.now() + (D().confirmSeconds ?? 25) * 1000;
  flush(g);
  while (Date.now() < until) {
    if (allSent(g)) return left(g) <= 0 ? 'won' : 'short';
    tell(`Sending your hits to the group... ${Math.max(0, Math.ceil((g.me - g.sent) / 10))}% of a bar left to send`);
    if (!g.inflight) flush(g);
    await new Promise((r) => setTimeout(r, 300));
  }
  return 'pending';
}
/* after a reload: keep sending hits that didn't reach the database before the game closed */
let resumedAt = 0;
export function resume() {
  if (Date.now() - resumedAt < 10000 || !X.db() || !X.uid()) return; resumedAt = Date.now();
  const st = state();
  for (const s of [...spots(), ...(X.extraSpots?.() || [])]) {   // extraSpots: platforms on the real map
    const r = activeAt(s.p); if (!r || r.dev || !(st.dmg[r.rid] > 0) || st.done[r.rid]) continue;
    const g = G_[r.rid]; if (g && g.joined) { flush(g); continue; }
    join(r).then((gg) => flush(gg)).catch(() => {});
  }
}

/* ---------------------------------------------------------------- the card */
export function openCard(s) {
  const raid = activeAt(s.p), near = X.dist(s.x, s.y, X.G.px, X.G.py) <= (s.reach ?? D().reach ?? 140);   // s.reach: platforms on the real map (js/places.js)
  if (!raid) {
    const n = nextAt(s.p);
    X.openSheet(s.p.name, `<p class="note">The ${esc(s.p.name.toLowerCase())} is quiet. A boss rises here now and then, and everyone nearby can fight it together.</p>${n ? `<p class="note">Next boss: about ${Math.max(1, Math.round((n - X.now()) / 60000))} min from now.</p>` : ''}`);
    return;
  }
  const g = watch(raid), sp = X.SPECIES[raid.boss], minsLeft = Math.max(1, Math.round((raid.end - X.now()) / 60000));
  const done = state().done[raid.rid];
  if (!done && left(g) <= 0 && g.me > 0) {   // you helped beat it, but the rewards weren't collected (the game closed, or the signal dropped)
    const b2 = X.openSheet(s.p.name, `<p class="note">You helped beat ${esc(sp.name)}! Your rewards are waiting.</p><div class="btns"><button class="btn gold" id="rdClaim">Collect rewards</button></div>`);
    b2.querySelector('#rdClaim')?.addEventListener('click', () => { X.closeSheet(); X.claimRaid(s, raid, g); });
    return;
  }
  if (!done && left(g) <= 0) { X.openSheet(s.p.name, `<p class="note">A group already beat ${esc(sp.name)} here. Another boss will rise later.</p>`); return; }
  const body = X.openSheet(`${sp.name} has risen!`, `<div class="row" style="display:block"><div class="sprite" style="margin:0 auto">${X.uniSvg({ sid: raid.boss, shiny: false })}</div>
      <div class="sub">At the ${esc(s.p.name)} for about ${minsLeft} more min. Everyone who joins fights it together, and each hit takes HP off one shared bar.</div>
      <div class="hpl" style="margin-top:6px">Boss HP<div class="bar"><i style="width:${left(g) / maxUnits(g) * 100}%;background:#e8402a"></i></div></div><div class="sub">${g.others.size ? `${playersIn(g)} in the group: ${[...g.others.values()].slice(0, 6).map((o) => esc(o.n)).join(', ')}${g.others.size > 6 ? '…' : ''}` : 'Nobody has joined yet. Be the first!'}</div></div>
    <p class="note">Win: XP, items, a chance at a ritual outfit piece, and ${D().catchTries} Summit Coins to catch ${esc(sp.name)}.</p>
    <div class="btns">${done ? '<button class="btn" disabled>Beaten: rewards collected</button>' : near ? `<button class="btn gold" id="rdGo">${g?.joined ? 'Fight' : 'Join the group and fight'}</button>` : `<button class="btn" id="rdWalk">${X.tapMode() ? 'Walk there' : 'Walk closer to join'}</button>`}</div>`);
  body.querySelector('#rdGo')?.addEventListener('click', async () => { X.closeSheet(); const gg = await join(raid); X.startRaid(s, raid, gg); });
  body.querySelector('#rdWalk')?.addEventListener('click', () => { if (X.tapMode()) { X.closeSheet(); X.walkTo(s.x, s.y + 40); } else X.toast(`About ${Math.round(X.dist(s.x, s.y, X.G.px, X.G.py) / X.GEO.unitsPerMetre)} m away`); });
}
export function bossLevel() {
  const L = D().level || {}, top = Math.max(1, ...X.partyUnis().map((u) => u.lvl || 1));
  return Math.max(L.min ?? 10, Math.min(L.max ?? 80, top + (L.over ?? 5)));
}

/* ---------------------------------------------------------------- rewards */
export async function onWin(g, say) {
  const st = state(); if (st.done[g.raid.rid]) return null;
  st.done[g.raid.rid] = Date.now(); X.save();
  if (!(g.me > 0)) { await say('The boss was beaten before you landed a hit.'); return null; }
  const sp = X.SPECIES[g.raid.boss];
  const rs = X.S().stats; if (rs) rs.raidWins = (rs.raidWins || 0) + 1;   // faction points count this
  await say(`The group beat ${sp.name}!`);
  for (const [k, a, b] of D().items || []) { if (!X.ITEMS[k]) continue; const n = rndi(a, b); if (n <= 0) continue; X.S().items[k] = (X.S().items[k] || 0) + n; await say(`You got ${n} ${X.ITEMS[k].name}${n > 1 ? 's' : ''}.`); }
  await X.amulet?.('boss', g.raid.p?.land || sp.land, say);   // AMULETS.bossChance
  if (Math.random() < (D().pieceChance ?? .35)) {
    const left = X.OUT.raidPieces().filter((it) => !X.OUT.owns(it.id));
    const it = left.length ? left[rndi(0, left.length - 1)] : null;
    if (it && X.OUT.grant(it.id)) await say(`You found ${it.name}! Wear it from Customize.`);
  }
  X.save();
  return X.makeUni(g.raid.boss, bossLevel(), X.rollShiny());
}

/* ---------------------------------------------------------------- dev tools */
/* make a boss rise at a platform now, on this phone only (it fights alone: no shared clock, no database) */
export function devRaid(s, minutes = 10) {
  const t = X.now(), raid = { rid: `${s.p.id}-dev${Math.floor(t / 1000)}`, p: s.p, start: t, end: t + minutes * 60e3, boss: s.p.boss, dev: true };
  DEVR[s.p.id] = raid; return raid;
}
