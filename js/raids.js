/* =====================================================================
   EPIC — ritual bosses: multiplayer boss fights at ritual platforms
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
export function raidOf(p, w) {
  const R = D(), every = R.everyMinutes * 60e3, act = Math.min(R.activeMinutes, R.everyMinutes) * 60e3;
  const h = X.hash32(`raid|${p.id}|${w}`), r = X.prng(h);
  if (r() >= (R.chance ?? .5)) return null;
  const start = w * every + Math.floor(r() * (every - act));
  return { rid: `${p.id}-${w}`, p, start, end: start + act, boss: p.boss };
}
export function activeAt(p, t = X.now()) {
  const dv = DEVR[p.id]; if (dv && dv.start <= t && t < dv.end) return dv;   // a dev-tools boss (this phone only)
  const w = Math.floor(t / (D().everyMinutes * 60e3));
  for (const k of [w, w - 1]) { const r = raidOf(p, k); if (r && r.start <= t && t < r.end) return r; }
  return null;
}
/* when the next boss rises over p (within a day), for the platform card */
export function nextAt(p, t = X.now()) {
  const w = Math.floor(t / (D().everyMinutes * 60e3));
  for (let k = w; k < w + 48; k++) { const r = raidOf(p, k); if (r && r.start > t) return r.start; }
  return null;
}

/* ---------------------------------------------------------------- where */
let SPOTS = null;
export function spots() {
  if (!SPOTS) SPOTS = D().platforms.map((p) => ({ p, id: p.id, x: p.at[0], y: p.at[1], hover: D().hover ?? 9, colour: X.LANDS[p.land]?.colour || '#7af0a0', platform: true }));
  return SPOTS;
}
export function mapSpots() {
  const t = X.now();
  for (const s of spots()) { const r = activeAt(s.p, t); s.active = !!r; s.boss = r ? r.boss : null; s.count = r && G_[r.rid] ? playersIn(G_[r.rid]) : 0; s.done = !!(r && state().done[r.rid]); }
  return SPOTS;
}

/* ---------------------------------------------------------------- save */
function state() {
  const s = X.S(); const st = s.raids = s.raids && typeof s.raids === 'object' ? s.raids : {};
  for (const k of ['done', 'dmg']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
  const cut = X.now() - 2 * 86400e3; for (const k of Object.keys(st.dmg)) if (+(k.split('-').pop()) * D().everyMinutes * 60e3 < cut) { delete st.dmg[k]; delete st.done[k]; }   // forget old raids
  return st;
}

/* ---------------------------------------------------------------- groups */
const G_ = {};   // rid -> { raid, others: Map(uid -> { d, n }), me: number, sent, unsub, local }
const playersIn = (g) => Math.max(1, g.others.size + (g.joined || g.me > 0 ? 1 : 0));
export const group = (rid) => G_[rid] || null;
export function maxUnits(g) { const H = D().hpShare || {}; return UNIT * ((H.base ?? 4) + (H.perPlayer ?? 3) * Math.max(0, playersIn(g) - 1)); }
export function dealt(g) { let t = g.me; for (const o of g.others.values()) t += Math.max(0, o.d || 0); return t; }
export const left = (g) => Math.max(0, maxUnits(g) - dealt(g));

/* join the group of a running raid (creates your damage doc; listens to everyone's) */
export async function join(raid) {
  let g = G_[raid.rid];
  if (!g) g = G_[raid.rid] = { raid, others: new Map(), me: state().dmg[raid.rid] || 0, sent: -1, unsub: null, local: true, joined: false };
  if (g.joined) return g;
  g.joined = true;
  const db = X.db(), uid = X.uid();
  if (db && uid && !raid.dev) {
    try {
      const ref = db.doc(`raids/${raid.rid}/p/${uid}`), cur = await ref.get();
      if (cur.exists) g.me = Math.max(g.me, +cur.data().d || 0);   // back after a reload or a faint: keep what you did
      else await ref.set({ d: 0, at: db.now(), n: String(X.S().name || 'Explorer').slice(0, 14) });
      g.sent = cur.exists ? +cur.data().d || 0 : 0;
      g.unsub = db.q(`raids/${raid.rid}/p`, { limit: D().maxGroup || 20 }).onSnapshot((snap) => {
        for (const doc of snap.docs) if (doc.id !== uid) g.others.set(doc.id, { d: +doc.data().d || 0, n: String(doc.data().n || 'Explorer') });
      }, () => { g.local = true; });
      g.local = false;
    } catch (e) { g.local = true; }   // offline or rules not published: a group of one
  }
  return g;
}
export function leave(rid) { const g = G_[rid]; if (!g) return; flush(g, true); g.unsub?.(); g.unsub = null; g.joined = false; }

/* a hit: dmg HP off a boss whose max HP (at your level) is bossMax */
export function hit(g, dmg, bossMax) {
  const u = Math.max(1, Math.round(dmg / Math.max(1, bossMax) * UNIT));
  g.me += u; state().dmg[g.raid.rid] = g.me; flush(g);
  return u;
}
let flushAt = 0;
/* write your running total (at most every 1.2 s; the rules allow one write a second) */
export function flush(g, now = false) {
  if (g.local || g.sent === g.me) return;
  const t = Date.now(); if (!now && t - flushAt < 1200) { clearTimeout(g.ft); g.ft = setTimeout(() => flush(g), 1300); return; }
  flushAt = t; const db = X.db(), uid = X.uid(); if (!db || !uid) return;
  const step = Math.min(g.me, g.sent + 3000);   // the rules take at most 3000 units in one write; the rest follows
  db.doc(`raids/${g.raid.rid}/p/${uid}`).update({ d: step, at: db.now() }).then(() => { g.sent = step; if (g.sent < g.me) setTimeout(() => flush(g), 1300); }).catch(() => { });
}

/* ---------------------------------------------------------------- the card */
export function openCard(s) {
  const raid = activeAt(s.p), near = X.dist(s.x, s.y, X.G.px, X.G.py) <= (D().reach ?? 140);
  if (!raid) {
    const n = nextAt(s.p);
    X.openSheet(s.p.name, `<p class="note">The ${esc(s.p.name.toLowerCase())} is quiet. A boss rises here now and then, and everyone nearby can fight it together.</p>${n ? `<p class="note">Next boss: about ${Math.max(1, Math.round((n - X.now()) / 60000))} min from now.</p>` : ''}`);
    return;
  }
  const g = G_[raid.rid], sp = X.SPECIES[raid.boss], minsLeft = Math.max(1, Math.round((raid.end - X.now()) / 60000));
  const done = state().done[raid.rid];
  const body = X.openSheet(`${sp.name} has risen!`, `<div class="row" style="display:block"><div class="sprite" style="margin:0 auto">${X.uniSvg({ sid: raid.boss, shiny: false })}</div>
      <div class="sub">At the ${esc(s.p.name)} for about ${minsLeft} more min. Everyone who joins fights it together, and each hit takes HP off one shared bar.</div>
      ${g ? `<div class="hpl" style="margin-top:6px">Boss HP<div class="bar"><i style="width:${left(g) / maxUnits(g) * 100}%;background:#e8402a"></i></div></div><div class="sub">${playersIn(g)} in the group${g.local ? ' (just you right now)' : ''}</div>` : ''}</div>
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
  await say(`The group beat ${sp.name}!`);
  const xp = (D().xp ?? 400) + 8 * bossLevel(); await X.giveLeadXP(xp, say);
  for (const [k, a, b] of D().items || []) { if (!X.ITEMS[k]) continue; const n = rndi(a, b); if (n <= 0) continue; X.S().items[k] = (X.S().items[k] || 0) + n; await say(`You got ${n} ${X.ITEMS[k].name}${n > 1 ? 's' : ''}.`); }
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
