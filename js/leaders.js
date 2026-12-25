/* =====================================================================
   Uni-mons — land leaders (LEADERS and LEADER_UNIS in js/data.js;
   guide: docs/DESIGNER-GUIDE.md, "Land leaders")
   =====================================================================
   A boss trainer floats above one landmark in each land. Tap them when
   you're close to see their team and challenge them (game.js runs the
   battle with B.boss). What this file does:
     · where the leaders are (spots), and what the map shows for each
       (beaten by you, locked, someone fighting there)
     · the leader card (team, badge, rewards, Fight)
     · each leader's team for your level, and which move their Unis pick
     · rewards: the badge once, outfit pieces, their exclusive Uni
     · "someone is fighting here": a tiny shared note per player
       (fights/{leader}_{uid}) so other players see effects at the spot.
       If the database can't take it (rules not published yet), it's
       skipped quietly: the fights themselves never need the database.
   Your wins are saved in your own game only (S.leaders).
   ===================================================================== */
import { damageRange, rulesFrom, typeChips } from './pvp.js?v=20261225.1750';

let X = null;   // context from game.js (see init)
const D = () => (typeof LEADERS !== 'undefined' ? LEADERS : { list: [] });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
let SPOTS = null;   // [{ L, x, y, ... }] in park map units, made once

export function init(ctx) { X = ctx; }
export const byId = (id) => D().list.find((L) => L.id === id) || null;

/* ---------------------------------------------------------------- save */
export function state() {
  const s = X?.S?.(); if (!s) return null;
  const st = s.leaders = s.leaders && typeof s.leaders === 'object' ? s.leaders : {};
  for (const k of ['badges', 'wins', 'fights']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
  return st;
}
export const hasBadge = (id) => !!state()?.badges?.[id];
export const badgeCount = () => D().list.filter((L) => !L.final && hasBadge(L.id)).length;
/* the final leader opens once every other leader's badge is yours */
export const unlocked = (L) => !L.final || D().list.every((o) => o.final || hasBadge(o.id));

/* ---------------------------------------------------------------- where they are */
export function spots() {
  if (SPOTS) return SPOTS;
  const lms = X.resolveLandmarks();   // LANDMARK_MODELS on the park map
  SPOTS = [];
  for (const L of D().list) {
    const m = lms.find((q) => q.id === L.landmark);
    const [x, y] = m ? [m.x, m.y] : [X.LANDS[L.land].x, X.LANDS[L.land].y];
    SPOTS.push({ L, x, y, id: L.id, colour: L.colour, look: L.look, hover: L.hover ?? D().hover ?? 16, badge: L.badge?.colour || L.colour, leader: true });
  }
  return SPOTS;
}
/* what the map shows (called every frame through game.js worldState) */
export function mapSpots() {
  const now = Date.now();
  for (const p of spots()) { p.beaten = hasBadge(p.id); p.locked = !unlocked(p.L); p.busy = (BUSY[p.id] || 0) > now; }
  return SPOTS;
}

/* ---------------------------------------------------------------- teams */
/* the highest evolved form a base Uni reaches by this level (level only; leaders don't need items) */
export function formAt(sid, lvl) {
  let id = sid;
  for (let i = 0; i < 4; i++) {
    const next = X.SPECIES[id]?.evo?.next, f = next && X.SPECIES[next];
    if (!f || (f.evolve?.level || 999) > lvl) break;
    id = next;
  }
  return id;
}
export function teamLevel(L) {
  if (L.final) return D().finalLevel ?? 100;
  const T = D().teamLevel || {}, top = Math.max(1, ...X.partyUnis().map((u) => u.lvl || 1));
  return Math.max(T.min ?? 10, Math.min(T.max ?? 60, top + (T.over ?? 2)));
}
export function makeTeam(L) {
  const lvl = teamLevel(L);
  return L.team.filter((sid) => X.SPECIES[sid]).map((sid, i) => {
    const lv = sid === L.exclusive ? lvl + (L.exclusiveLevel ?? D().exclusiveLevel ?? -6)   // their own exclusive Uni: strong already, so it comes in a few levels lower
      : lvl + (i === L.team.length - 1 ? 2 : 0);                          // otherwise the last one (their ace) is 2 levels higher
    const u = X.makeUni(formAt(sid, Math.max(1, lv)), Math.max(1, Math.min(100, lv)), false);
    u.leaderTeam = true; return u;
  });
}
/* their Unis pick their strongest move most of the time (by the same damage estimate the move buttons show) */
export function aiMove(foe, me, stFoe, stMe) {
  const ms = foe.moves || []; if (!ms.length) return null;
  if (Math.random() > (D().smartMoves ?? .7)) return ms[rndi(0, ms.length - 1)];
  const R = rulesFrom(X.stats, X.typesOf);
  let best = ms[0], bv = -1;
  for (const m of ms) {
    const r = damageRange(R, foe, me, m, stFoe.atk, stMe.def), mv = X.MOVES[m];
    const v = r ? (r.min + r.max) / 2 * ((mv.acc ?? 100) / 100) : (mv.effect?.heal && foe.hp < X.stats(foe).hp * .4 ? 999 : 0);
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}

/* ---------------------------------------------------------------- the card */
export function openCard(p) {
  const L = p.L, st = state(), lvl = teamLevel(L), team = makeTeam(L);
  const near = X.dist(p.x, p.y, X.G.px, X.G.py) <= (D().reach ?? 120);
  const pieces = X.OUT.leaderPieces(L.id), owned = pieces.filter((it) => X.OUT.owns(it.id)).length, ex = X.SPECIES[L.exclusive];
  const lock = !unlocked(L);
  const body = X.openSheet(L.name, `<div class="row" style="display:block;border-color:${esc(L.colour)}">
      <div class="name">${esc(L.title)}</div>
      <p class="note" style="margin:6px 0">“${esc(lock ? 'Bring me four badges, and then we will talk.' : L.intro)}”</p>
      <div class="sub">${hasBadge(L.id) ? `🏅 You have the ${esc(L.badge.name)}` : `Win to earn the ${esc(L.badge.name)}`} · Wins ${st.wins[L.id] || 0}</div></div>
    <h4>Their team (level ${lvl})</h4>
    ${team.map((u) => `<div class="row"><div class="sprite">${X.uniSvg(u)}</div><div class="info"><div class="name">${esc(X.SPECIES[u.sid].name)} <span class="sub">Lv ${u.lvl}</span></div><div class="sub">${typeChips(X.typesOf(u))}</div></div></div>`).join('')}
    <h4>Rewards</h4>
    <p class="note">${hasBadge(L.id) ? '' : `First win: the ${esc(L.badge.name)}. `}Every win: a chance to catch ${esc(ex?.name || 'their Uni')} (${Math.round((hasBadge(L.id) ? D().exclusiveRematch : D().exclusiveFirstWin) * 100)}%) with ${D().summitCoins} Summit Coins. Every fight: a chance at one of their outfit pieces (${owned} of ${pieces.length} found).</p>
    <div class="btns">${lock ? `<button class="btn" disabled>Locked: ${badgeCount()} of ${D().list.filter((o) => !o.final).length} badges</button>` : near ? '<button class="btn gold" id="ldFight">Challenge</button>' : `<button class="btn" id="ldWalk">${X.tapMode() ? 'Walk there' : 'Walk closer to challenge'}</button>`}</div>`);
  body.querySelector('#ldFight')?.addEventListener('click', () => { X.closeSheet(); X.startLeader(p, makeTeam(L)); });
  body.querySelector('#ldWalk')?.addEventListener('click', () => { if (X.tapMode()) { X.closeSheet(); X.walkTo(p.x, p.y + 40); } else X.toast(`About ${Math.round(X.dist(p.x, p.y, X.G.px, X.G.py) / X.GEO.unitsPerMetre)} m away`); });
}

/* ---------------------------------------------------------------- rewards */
function pickPiece(L) {
  const left = X.OUT.leaderPieces(L.id).filter((it) => !X.OUT.owns(it.id));
  return left.length ? left[rndi(0, left.length - 1)] : null;
}
/* after the last of their Unis faints. say(text) shows a battle line. Returns the exclusive Uni to catch, or null. */
export async function onWin(L, say) {
  const st = state(), first = !hasBadge(L.id);
  st.wins[L.id] = (st.wins[L.id] || 0) + 1; st.fights[L.id] = (st.fights[L.id] || 0) + 1;
  const ls = X.S().stats; if (ls) ls.leaderWins = (ls.leaderWins || 0) + 1;   // faction points count this
  await say(`${L.name}: “${L.winLine}”`);
  if (first) { st.badges[L.id] = Date.now(); X.save(); await say(`You got the ${L.badge.name}!`); if (L.final) await say('You are now a Champion of Celestial Park!'); }
  for (const [k, a, b] of D().winCoins || []) { if (!X.ITEMS[k]) continue; const n = rndi(a, b); X.S().items[k] = (X.S().items[k] || 0) + n; await say(`You got ${n} ${X.ITEMS[k].name}${n > 1 ? 's' : ''}.`); }
  await X.amulet?.('leader', L.land, say);   // AMULETS.leaderChance
  if (Math.random() < (D().pieceOnWin ?? .5)) await givePiece(L, say);
  X.save();
  const ex = X.SPECIES[L.exclusive];
  if (ex && Math.random() < (first ? D().exclusiveFirstWin ?? 1 : D().exclusiveRematch ?? .25)) return X.makeUni(L.exclusive, Math.min(100, teamLevel(L)), X.rollShiny());
  return null;
}
export async function onLoss(L, say) {
  const st = state(); st.fights[L.id] = (st.fights[L.id] || 0) + 1;
  await say(`${L.name}: “${L.loseLine}”`);
  if (Math.random() < (D().pieceOnLoss ?? .2)) await givePiece(L, say);
  X.save();
}
async function givePiece(L, say) {
  const it = pickPiece(L); if (!it) return;
  if (X.OUT.grant(it.id)) await say(`${L.name} gave you ${it.name}! Wear it from Customize.`);
}

/* ---------------------------------------------------------------- badges (Menu) */
export function menuRow() {
  const list = D().list;
  return `<div class="row" style="display:block"><div class="badgeRow">${list.map((L) => `<span class="badgeDot ${hasBadge(L.id) ? 'got' : ''}" title="${esc(L.badge.name)}" style="--c:${esc(L.badge.colour)}">${hasBadge(L.id) ? '🏅' : L.final ? '★' : '·'}</span>`).join('')}</div>
    <div class="sub">${list.filter((L) => hasBadge(L.id)).length} of ${list.length} badges. Leaders float above a landmark in each land of Epic Universe (only in the park, not on the real-world map): tap one when you're close.</div></div>`;
}

/* ---------------------------------------------------------------- someone is fighting here */
const BUSY = {};   // leader id -> until when the map shows the fight effects
let lastPing = 0, pollAt = 0;
/* while you fight a leader (each turn, at most every 20 s) */
export function ping(L) {
  BUSY[L.id] = Date.now() + 15000;
  const db = X.db(), uid = X.uid(); if (!db || !uid || Date.now() - lastPing < 20000) return;
  lastPing = Date.now();
  db.doc(`fights/${L.id}_${uid}`).set({ l: L.id, at: db.now() }).catch(() => { lastPing = Date.now() + 600000; });   // rules not published yet: try again in 10 minutes
}
/* everyone: who fought at a leader lately (every 20 s while the park map is up) */
export async function poll() {
  const db = X.db(); if (!db || Date.now() < pollAt) return; pollAt = Date.now() + 20000;
  try {
    const since = Date.now() - (D().fightSignalSeconds ?? 90) * 1000;
    const snap = await db.q('fights', { where: [['at', '>', db.ts(since)]], limit: 40 }).get();
    for (const d of snap.docs) { const v = d.data(), id = v.l, t = +v.at; if (byId(id) && t) BUSY[id] = Math.max(BUSY[id] || 0, t + (D().fightSignalSeconds ?? 90) * 1000); else if (t) X.fightAt?.(id, t + (D().fightSignalSeconds ?? 90) * 1000); }   // or at a landmark (js/takeovers.js)
  } catch (e) { pollAt = Date.now() + 600000; }
}

/* ---------------------------------------------------------------- dev tools */
export function devBadges(all = true) { const st = state(); for (const L of D().list) if (all) st.badges[L.id] = st.badges[L.id] || Date.now(); else { delete st.badges[L.id]; st.wins[L.id] = 0; } X.save(); }
