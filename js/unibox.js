/* =====================================================================
   EPIC — UNIBOX, STATS PAGE, UNI POWER, TURN ORDER
   Data: UNIBOX at the end of data.js (guide: docs/UNIBOX.md).

   This module:
     - Uni Power: one number for how strong a Uni is (power(u)); the
       formula's weights live in UNIBOX.power (calibrated with
       tools/balance-sim.mjs, section 9). powerCalc() is the pure maths,
       shared with the simulator so the two can't drift apart.
     - turn order: firstMover() — priority, then Agility (with stages),
       then a coin flip. Wild battles call it; js/pvp.js runs the same
       rule inside its deterministic engine (tested to match).
     - the Unibox: every Uni you own, sortable both ways (name, type,
       rarity, species, land caught in, Power, level, recent), searchable
       and filterable, drawn a page at a time with cached image
       thumbnails, tap for the stats page, hold for a quick menu.
     - the stats page of one Uni (showUni): stats, moves, Power,
       evolution needs with Evolve / Use <item> buttons, team management,
       favourite, rename, breed, release for a small reward.
     - after a battle: queues the "X can evolve!" prompt (js/evolve.js
       shows it once the map is free).
   game.js calls: init(ctx), power(u), firstMover(a, b, rnd),
   orderText(...), showUnibox(), showUni(u, back), afterBattle(),
   settled(cond), repair(save), caughtFill(u).
   Save fields (all optional): u.caughtLand, u.fav, u.starter.
   This file has no imports, so node tools can import the pure parts.
   ===================================================================== */
import * as TM from './team.js?v=20261225.0359';   // the team strip, swapping and undo (UNIBOX.team in data.js)
import * as TL from './tier-look.js?v=20261225.0359';   // the Mythical card and the Legendary tint (TIER_LOOK in data.js)
const DEF = { power: { scale: 0.1, bulk: 0.5, offence: 0.4, agility: 0.15, stab: 1.25, minMove: 20, rarity: {} }, turnOrder: { announceOrder: true, showFirst: true },
  pageSize: 60, longPressMs: 500, defaultSort: 'recent', sorts: [{ id: 'recent', label: 'Recent', dir: 'desc' }, { id: 'power', label: 'Power', dir: 'desc' }, { id: 'level', label: 'Level', dir: 'desc' }, { id: 'name', label: 'Name', dir: 'asc' }, { id: 'species', label: 'Species', dir: 'asc' }, { id: 'type', label: 'Type', dir: 'asc' }, { id: 'rarity', label: 'Rarity', dir: 'desc' }, { id: 'land', label: 'Land', dir: 'asc' }],
  release: { item: 'coin_ancient', byRarity: {}, shinyMultiplier: 1 }, evolvePrompt: { afterBattle: true, settleMs: 0 } };
const C = () => (typeof UNIBOX !== 'undefined' ? UNIBOX : DEF);
const cfg = (k) => C()[k] ?? DEF[k];
let X = null;   // hooks from game.js (see init)
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* =============================== Uni Power ===============================
   st: { hp, atk, def, spd } at the Uni's level, moves: move ids, types: its types.
   Returns a whole number. Pure: the simulator passes its own MOVES and weights. */
export function bestMove(moves, types, MV, P = cfg('power')) {
  let best = 0;
  for (const m of moves || []) { const mv = MV[m]; if (!mv || !(mv.power > 0)) continue; best = Math.max(best, mv.power * (mv.acc ?? 100) / 100 * (types.includes(mv.type) ? (P.stab ?? 1.25) : 1)); }
  return Math.max(best, P.minMove ?? 20);
}
export function powerCalc(st, lvl, moves, types, rarity, MV, P = cfg('power')) {
  const lf = 2 * lvl / 5 + 2, bm = bestMove(moves, types, MV, P);
  const v = (P.scale ?? 0.1) * Math.pow(Math.max(1, st.hp * st.def), P.bulk ?? 0.5) * Math.pow(Math.max(1, st.atk * lf * bm), P.offence ?? 0.4) * Math.pow(Math.max(1, st.spd), P.agility ?? 0.15) * ((P.rarity || {})[rarity] ?? 1);
  return Math.max(1, Math.round(v));
}
/* power of one of your Unis (or any Uni-shaped object: { sid, lvl, moves, types? }) */
export function power(u) {
  if (!X || !u || !X.SPECIES[u.sid]) return 0;
  return powerCalc(X.stats(u), u.lvl, u.moves, X.typesOf(u), X.SPECIES[u.sid].rarity, MOVES);
}
export const powerHtml = (u, cls = '') => `<span class="ubPow ${cls}" title="Uni Power">⚡${fmt(power(u))}</span>`;

/* =============================== turn order ===============================
   a, b: { pri: move priority (switch/item = 9), agi: Agility x stage }.
   Returns 'a' or 'b'. rnd() is only called on a full tie (same priority,
   same Agility), so a seeded rnd gives the same answer on every phone.
   js/pvp.js applyTurn uses exactly this rule with its seeded rng. */
export function firstMover(a, b, rnd = Math.random) {
  if ((a.pri || 0) !== (b.pri || 0)) return (a.pri || 0) > (b.pri || 0) ? 'a' : 'b';
  if (a.agi !== b.agi) return a.agi > b.agi ? 'a' : 'b';
  return rnd() < 0.5 ? 'a' : 'b';
}
/* the side that moves first if both use an ordinary move: 'me' | 'foe' | 'tie' */
export function fasterSide(myAgi, foeAgi) { return myAgi === foeAgi ? 'tie' : myAgi > foeAgi ? 'me' : 'foe'; }
export function orderText(myName, foeName, myAgi, foeAgi) {
  const f = fasterSide(myAgi, foeAgi);
  return f === 'tie' ? `${myName} and ${foeName} are just as quick. A coin flip decides who moves first.` : f === 'me' ? `${myName} is quicker, so it moves first.` : `${foeName} is quicker, so it moves first.`;
}

/* =============================== land caught in ===============================
   u.caughtLand: the land a Uni was caught in. Caught: the battle's land.
   Hatched: the land of the chest its egg came from, or (bred eggs) the land
   where it hatched. Traded: the original catcher's value travels with it.
   Starters: their home land. Old saves: the species' home land. */
export function caughtFill(u, fallback) {
  if (u.caughtLand && LANDS[u.caughtLand]) return u.caughtLand;
  const sp = X?.SPECIES?.[u.sid];
  u.caughtLand = (fallback && LANDS[fallback]) ? fallback : (sp && LANDS[sp.land] ? sp.land : (typeof LAND_ORDER !== 'undefined' ? LAND_ORDER[0] : Object.keys(LANDS)[0]));
  return u.caughtLand;
}
export function repair(s, SPECIES = X?.SPECIES) {
  for (const u of s.unis || []) {
    if (u.caughtLand && !LANDS[u.caughtLand]) delete u.caughtLand;
    if (!u.caughtLand) { const sp = SPECIES?.[u.sid]; if (sp && LANDS[sp.land]) u.caughtLand = sp.land; }
    if (u.fav != null && typeof u.fav !== 'boolean') u.fav = !!u.fav;
  }
}

/* =============================== sorting ===============================
   sortUnis(list, sortId, dir) -> a new sorted array. Keys are worked out
   once per Uni (not in the comparator), so 500+ Unis sort in a few ms.
   Ties always fall back to species order, then level (high first), then
   the order you got them, so the list never jumps around. */
let ORDER = null;
function orders() {
  if (ORDER) return ORDER;
  const types = Object.keys(TYPES), rar = Object.keys(RARITY), lands = typeof LAND_ORDER !== 'undefined' ? [...LAND_ORDER, ...Object.keys(LANDS).filter((l) => !LAND_ORDER.includes(l))] : Object.keys(LANDS);
  const dex = new Map(), lines = new Map();   // the Unidex order; every form of a line shares a line number
  for (const L of [...X.EVO.dexLands(), ...X.EVO.dexSeasons()]) for (const l of [...L.lines, ...L.singles.map((u) => [u])]) for (const f of l) { dex.set(f.id, X.EVO.dexNo(f.id)); lines.set(f.id, X.EVO.dexNo(l[0].id)); }
  ORDER = { type: (t) => { const i = types.indexOf(t); return i < 0 ? 99 : i; }, rar: (r) => { const i = rar.indexOf(r); return i < 0 ? 99 : i; }, land: (l) => { const i = lands.indexOf(l); return i < 0 ? 99 : i; }, dex: (sid) => dex.get(sid) ?? 1e7, line: (sid) => lines.get(sid) ?? 1e7 };
  return ORDER;
}
const uidNum = (u) => +String(u.uid || '').replace(/\D/g, '') || 0;
let COLL = null; const collator = () => COLL || (COLL = typeof Intl !== 'undefined' ? new Intl.Collator(undefined, { sensitivity: 'base', numeric: true }) : { compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0) });
export function sortKey(u, id) {
  const O = orders(), sp = X.SPECIES[u.sid];
  switch (id) {
    case 'name': return X.nameOf(u);
    case 'type': { const t = X.typesOf(u); return O.type(t[0]) * 100 + (t[1] ? O.type(t[1]) + 1 : 0); }
    case 'rarity': return O.rar(sp.rarity);
    case 'species': return O.line(u.sid);   // the forms inside a line stay first to final either way (the tie-break below)
    case 'set': return X.EVO.setOf(u.sid).n;   // UNIDEX.sets in data.js; Unidex order inside a set
    case 'land': return O.land(u.caughtLand || sp.land);
    case 'power': return power(u);
    case 'level': return u.lvl * 1e7 + (u.xp || 0);
    case 'recent': default: return (u.caughtAt || u.hatchedAt || 0) * 1 + uidNum(u) / 1e6;
  }
}
export function sortUnis(list, id = cfg('defaultSort'), dir = 'asc') {
  const O = orders(), sgn = dir === 'desc' ? -1 : 1, col = collator();
  const rows = list.map((u) => ({ u, k: sortKey(u, id), dex: O.dex(u.sid), n: uidNum(u) }));
  const str = id === 'name';
  rows.sort((a, b) => {
    const c = str ? col.compare(a.k, b.k) : a.k - b.k;
    if (c) return c * sgn;
    return a.dex - b.dex || b.u.lvl - a.u.lvl || a.n - b.n;
  });
  return rows.map((r) => r.u);
}
export function filterUnis(list, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return list.filter((u) => {
    if (q) { const sp = X.SPECIES[u.sid]; if (!X.nameOf(u).toLowerCase().includes(q) && !sp.name.toLowerCase().includes(q)) return false; }
    if (f.type && !X.typesOf(u).includes(f.type)) return false;
    if (f.land && (u.caughtLand || X.SPECIES[u.sid].land) !== f.land) return false;
    if (f.rarity && X.SPECIES[u.sid].rarity !== f.rarity) return false;
    if (f.shiny && !u.shiny) return false;
    if (f.fav && !u.fav) return false;
    if (f.team && !X.S().party.includes(u.uid)) return false;
    if (f.evo && !X.EVO.canEvolve(u)) return false;
    return true;
  });
}

/* =============================== thumbnails ===============================
   One data URL per species + shiny, made once: the list shows plain <img>s,
   never live 3D or fresh SVG per row. */
const THUMB = new Map();
export function thumb(sid, shiny) {
  const k = sid + (shiny ? '*' : '');
  if (!THUMB.has(k)) THUMB.set(k, ART.picUrl(X.SPECIES[sid], shiny) || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART.uni(X.SPECIES[sid], { shiny, noMarker: true })));
  return THUMB.get(k);
}

/* =============================== CSS =============================== */
const CSS = `
.ubBar{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}.ubBar::-webkit-scrollbar{display:none}
.ubSort{flex:none;padding:6px 11px;border-radius:999px;border:2px solid var(--line);background:var(--panel2);font-weight:600;font-size:13px;white-space:nowrap}
.ubSort.on{background:var(--fc);color:#fff}
.ubFilters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;align-items:center}
.ubFilters input,.ubFilters select{min-height:38px;border-radius:10px;border:2px solid var(--line);padding:0 8px;background:var(--panel);color:var(--txt);font:inherit;font-size:14px}
.ubFilters input{flex:1 1 120px;min-width:0}
.ubTog{padding:5px 10px;border-radius:999px;border:2px solid color-mix(in srgb,var(--txt) 30%,transparent);background:var(--panel2);font-size:13px;font-weight:600}
.ubTog.on{border-color:var(--line);background:#ffd84a;color:#1e1a24}
.ubCount{font-size:13px;color:var(--mute);margin:2px 0 6px}
.ubSet{grid-column:1/-1;display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:8px 2px 0;font-size:17px;font-weight:700;color:var(--txt)}.ubSet small{font-size:13px;color:var(--mute)}
.ubGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}
.ubCard{position:relative;border:2px solid color-mix(in srgb,var(--txt) 15%,transparent);background:var(--panel2);border-radius:14px;padding:6px 4px;text-align:center;font-size:12px;line-height:1.25;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation;color:var(--txt)}
.ubCard img{width:68px;height:68px;display:block;margin:0 auto;pointer-events:none}
.ubCard .n{font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ubCard .n.long{font-size:11px;letter-spacing:-.2px}
.ubCard .s{color:var(--mute)}
.ubCard .pips{display:flex;gap:3px;justify-content:center;margin-top:3px}.ubCard .pips i{width:7px;height:4px;border-radius:2px;background:color-mix(in srgb,var(--txt) 22%,transparent)}.ubCard .pips i.on{background:#e0a81a}
.ubCard .rd{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:3px;vertical-align:1px;border:1px solid rgba(0,0,0,.35)}
.ubCard.team{border-color:var(--fc);box-shadow:0 0 0 2px var(--fc) inset}
.ubCard .tl{position:absolute;top:3px;left:5px;font-size:11px;font-weight:800;color:var(--fc)}
.ubCard .tr{position:absolute;top:2px;right:4px;display:flex;gap:2px;align-items:center}
.ubCard .fav{color:#f0a020;font-size:14px}
.ubCard.tired img{filter:grayscale(1) opacity(.6)}
.ubPow{font-weight:800;color:#c27a00}
.ubCard.tlFoil .ubPow{color:#ffd84a}.ubCard.tlFoil .tl{color:#fff;background:var(--fc);border-radius:6px;padding:0 4px}.ubCard.tlFoil .tlPic{width:72px;margin:0 auto 2px}.ubCard.tlFoil .tlPic img{width:72px;height:72px}
.ubMore{margin:10px auto;display:block}
.ubPowBig{display:inline-flex;flex-direction:column;align-items:center;margin:6px auto 4px;padding:6px 18px;border-radius:16px;border:2.5px solid var(--line);background:linear-gradient(#ffe680,#ffc23a);color:#1e1a24;box-shadow:0 3px 0 var(--line)}
.ubPowBig b{font-size:30px;line-height:1.05}.ubPowBig small{font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}
.ubStats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0}
.ubStats div{background:var(--panel2);border-radius:10px;padding:6px 4px;font-size:12px}.ubStats b{display:block;font-size:18px}
.ubStats i{display:block;height:4px;border-radius:3px;background:var(--fc);margin-top:3px}
.ubMoves{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0}
.ubMoves div{border-radius:12px;padding:6px 8px;color:#fff;font-weight:700;text-align:left;border:2px solid var(--line)}
.ubMoves small{display:block;font-weight:500;font-size:11px;opacity:.95}
.ubMeta{font-size:13px;color:var(--mute);margin:4px 0}
.ubEvo .need.ok{color:#2e9e4a}.ubEvo .need.no{color:#c0503a}.ubEvo ul{list-style:none;padding:0;margin:6px 0;text-align:left;font-size:14px}.ubEvo li{margin:3px 0}`;
function ensureCss() { if (typeof document === 'undefined' || document.getElementById('ubCss')) return; const st = document.createElement('style'); st.id = 'ubCss'; st.textContent = CSS; document.head.appendChild(st); }

/* =============================== the Unibox list =============================== */
const UI_KEY = 'epic-unibox-ui';
const UI = (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch (e) { return {}; } })();
const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify({ v: 2, sort: UI.sort, dir: UI.dir, f: UI.f })); } catch (e) { } };
const sortDef = (id) => cfg('sorts').find((s) => s.id === id) || { id, dir: 'asc', label: id };
function uiState() {
  if (UI.v !== 2) { UI.v = 2; if (UI.sort === 'recent') { UI.sort = cfg('defaultSort'); UI.dir = sortDef(UI.sort).dir; } }   // Dec 24: the default became Unidex order; other choices stay
  if (!UI.sort || !cfg('sorts').some((s) => s.id === UI.sort)) { UI.sort = cfg('defaultSort'); UI.dir = sortDef(UI.sort).dir; }
  if (UI.dir !== 'asc' && UI.dir !== 'desc') UI.dir = sortDef(UI.sort).dir;
  UI.f = UI.f && typeof UI.f === 'object' ? UI.f : {};
  if (UI.f.type && !TYPES[UI.f.type]) delete UI.f.type; if (UI.f.land && !LANDS[UI.f.land]) delete UI.f.land;
  return UI;
}
/* tap a sort button: a new sort starts in its own direction, the same one flips */
export function tapSort(id) { uiState(); if (UI.sort === id) UI.dir = UI.dir === 'asc' ? 'desc' : 'asc'; else { UI.sort = id; UI.dir = sortDef(id).dir; } saveUi(); }
/* small dots: which form of its line this is */
const pips = (sid) => { const l = X.EVO.lineOf(sid); if (l.length < 2) return ''; const n = l.findIndex((f) => f.id === sid); return `<div class="pips" title="Form ${n + 1} of ${l.length}">${l.map((f, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div>`; };
const cardHtml = (u, S) => {
  const inTeam = S.party.includes(u.uid), lead = S.party[0] === u.uid;
  const sp = X.SPECIES[u.sid], o = { shiny: u.shiny };
  return `<button class="ubCard${inTeam ? ' team' : ''}${u.hp <= 0 ? ' tired' : ''}${TL.cls(sp, o)}" style="${TL.vars(sp, o)}" data-uid="${esc(u.uid)}">${inTeam ? `<span class="tl">${lead ? 'LEAD' : 'TEAM'}</span>` : ''}<span class="tr">${u.fav ? '<span class="fav">★</span>' : ''}${u.shiny ? ART.shinyBadge(13) : ''}</span>
    ${TL.pic(sp, `<img alt="" loading="lazy" decoding="async" src="${thumb(u.sid, u.shiny)}">`)}<div class="n${X.nameOf(u).length > 10 ? ' long' : ''}"><i class="rd" style="background:${RARITY[X.SPECIES[u.sid].rarity]?.colour || '#999'}" title="${esc(RARITY[X.SPECIES[u.sid].rarity]?.label || '')}"></i>${esc(X.nameOf(u))}</div><div class="s">Lv ${u.lvl} · ${powerHtml(u)}</div><div class="pk">${X.typeTags(u)}${TM.hpBar(u)}</div>${pips(u.sid)}${X.EVO.canEvolve(u) ? '<div class="s" style="color:#2e9e4a;font-weight:700">Can evolve</div>' : ''}</button>`;
};
/* sorted by set: the set's title above its first Uni, with how many are listed */
function setHead(list, i) {
  const s = X.EVO.setOf(list[i].sid); if (i && X.EVO.setOf(list[i - 1].sid).n === s.n) return '';
  return `<h4 class="ubSet"><span>${esc(s.title || 'Unis')}</span><small>${list.filter((u) => X.EVO.setOf(u.sid).n === s.n).length}</small></h4>`;
}
const CSS_ID = (id) => String(id).replace(/["\\]/g, '\\$&');
let BOX = null;   // the open list: { list, shown, body }
let KEEP = null;  // where you were in the list when you opened a stats page: { shown, top }
const remember = () => { if (BOX && document.getElementById('ubGrid')) { const sc = BOX.body.closest('.body') || BOX.body; KEEP = { shown: BOX.shown, top: sc.scrollTop }; } };
/* back: true comes back to the same place in the list (from a stats page or the quick menu).
   slot: open with this team place picked, ready to swap (0 = lead); left out, nothing is picked. */
export function showUnibox(back = false, slot) {
  ensureCss(); if (back !== 'same') TM.pickSlot(slot); const S = X.S(), st = uiState();
  if (TM.picked() != null && back !== 'same') st.f.team = false;   // a swap needs the Unis outside the team
  const typeOpts = Object.keys(TYPES).map((t) => `<option value="${t}" ${st.f.type === t ? 'selected' : ''}>${esc(TYPES[t].label)}</option>`).join('');
  const lands = typeof LAND_ORDER !== 'undefined' ? LAND_ORDER : Object.keys(LANDS);
  const landOpts = lands.map((l) => `<option value="${l}" ${st.f.land === l ? 'selected' : ''}>${esc(LANDS[l].name)}</option>`).join('');
  const tog = (k, label) => `<button class="ubTog${st.f[k] ? ' on' : ''}" data-tog="${k}">${label}</button>`;
  const body = X.openSheet(`Unibox (${S.unis.length})`, `<div class="tmStrip" id="ubTeam"></div><div class="ubBar" id="ubSorts"></div>
    <div class="ubFilters"><input id="ubQ" type="search" placeholder="Search name" value="${esc(st.f.q || '')}" autocomplete="off">
      <select id="ubType"><option value="">All types</option>${typeOpts}</select><select id="ubLand"><option value="">All lands</option>${landOpts}</select></div>
    <div class="ubFilters">${tog('team', 'Team')}${tog('fav', '★ Favourites')}${tog('shiny', '✦ Shiny')}${tog('evo', 'Can evolve')}</div>
    <div class="ubCount" id="ubCount"></div><div class="ubGrid" id="ubGrid"></div><button class="btn ubMore hidden" id="ubMore">Show more</button>
    <p class="note">Tap a Uni for its stats, or one of your team at the top to swap it. Hold a Uni for quick actions. Tap a sort again to flip it.</p>`);
  const drawSorts = () => { body.querySelector('#ubSorts').innerHTML = cfg('sorts').map((s) => `<button class="ubSort${st.sort === s.id ? ' on' : ''}" data-sort="${s.id}">${esc(s.label)}${st.sort === s.id ? (st.dir === 'asc' ? ' ▲' : ' ▼') : ''}</button>`).join(''); };
  drawSorts();
  body.querySelector('#ubSorts').onclick = (e) => { const b = e.target.closest('[data-sort]'); if (!b) return; tapSort(b.dataset.sort); drawSorts(); fill(); };
  let qt = null;
  body.querySelector('#ubQ').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { st.f.q = e.target.value; saveUi(); fill(); }, 150); };
  body.querySelector('#ubType').onchange = (e) => { st.f.type = e.target.value || undefined; saveUi(); fill(); };
  body.querySelector('#ubLand').onchange = (e) => { st.f.land = e.target.value || undefined; saveUi(); fill(); };
  body.querySelectorAll('[data-tog]').forEach((b) => b.onclick = () => { const k = b.dataset.tog; st.f[k] = !st.f[k]; b.classList.toggle('on', !!st.f[k]); saveUi(); fill(); });
  const grid = body.querySelector('#ubGrid'), more = body.querySelector('#ubMore');
  const page = () => {
    const n = cfg('pageSize') || 60, from = BOX.shown, to = Math.min(BOX.list.length, from + n);
    if (to > from) grid.insertAdjacentHTML('beforeend', BOX.list.slice(from, to).map((u, i) => (st.sort === 'set' ? setHead(BOX.list, from + i) : '') + cardHtml(u, S)).join(''));
    BOX.shown = to; more.classList.toggle('hidden', BOX.shown >= BOX.list.length); more.textContent = `Show more (${BOX.list.length - BOX.shown} left)`;
  };
  const drawCount = () => { const n = BOX.list.length; body.querySelector('#ubCount').textContent = n === S.unis.length ? `${n} Uni${n === 1 ? '' : 's'} · ${S.party.length} in your team` : `Showing ${n} of ${S.unis.length}`; };
  const fill = () => {
    const list = sortUnis(filterUnis(S.unis, st.f), st.sort, st.dir);
    BOX = { list, shown: 0, body }; grid.innerHTML = '';
    drawCount();
    if (!list.length) grid.innerHTML = '<p class="note" style="grid-column:1/-1">No Unis match.</p>';
    page();
  };
  more.onclick = page;
  // load the next page when you scroll near the bottom
  const scroller = body.closest('.body') || body;
  const onScroll = () => { if (BOX && BOX.body === body && BOX.shown < BOX.list.length && scroller.scrollTop + scroller.clientHeight > scroller.scrollHeight - 400) page(); };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  X.setSheetCancel(() => scroller.removeEventListener('scroll', onScroll));
  // tap = stats page, hold = quick menu
  let hold = null, held = false;
  const cancelHold = () => { clearTimeout(hold); hold = null; };
  grid.addEventListener('pointerdown', (e) => { const c = e.target.closest('.ubCard'); if (!c) return; held = false; cancelHold(); hold = setTimeout(() => { held = true; hold = null; quickMenu(X.byUid(c.dataset.uid)); }, cfg('longPressMs') || 500); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => grid.addEventListener(ev, cancelHold));
  grid.addEventListener('pointermove', (e) => { if (hold && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) cancelHold(); });
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('click', (e) => { const c = e.target.closest('.ubCard'); if (!c) return; if (held) { held = false; return; } const u = X.byUid(c.dataset.uid); if (!u) return; if (TM.picked() != null) strip.choose(u); else { remember(); showUni(u, 'box'); } });
  fill();
  const strip = TM.wireStrip(body.querySelector('#ubTeam'), {
    mode: (on) => grid.classList.toggle('pick', on), stats: (u) => { remember(); showUni(u, 'box'); },
    changed: (before, after) => { drawCount(); if (st.f.team) return fill(); for (const id of new Set([...before, ...after])) { const c = grid.querySelector(`[data-uid="${CSS_ID(id)}"]`), u = X.byUid(id); if (c && u) c.outerHTML = cardHtml(u, S); } },   // redraw only the cards that changed, so the list stays where it is
  });
  if (back && KEEP) { while (BOX.shown < Math.min(KEEP.shown, BOX.list.length)) page(); scroller.scrollTop = KEEP.top; }
  KEEP = null;
  X.setSheetRefresh(() => { remember(); showUnibox('same'); });
  return body;
}
async function quickMenu(u) {
  if (!u) return; const S = X.S(), inTeam = S.party.includes(u.uid);
  const btns = [{ label: 'Stats', value: 'stats', cls: 'primary' }];
  if (inTeam) { if (S.unis.length > 1) btns.push({ label: TM.word('swap'), value: 'swap' }); if (S.party.length > 1) btns.push({ label: 'Remove from team', value: 'out' }); } else btns.push({ label: TM.word(TM.full() ? 'swapIn' : 'add'), value: 'in' });
  if (S.buddy !== u.uid) btns.push({ label: 'Make buddy', value: 'buddy' });
  btns.push({ label: u.fav ? 'Unfavourite' : '★ Favourite', value: 'fav' });
  if (canRelease(u) === '') btns.push({ label: 'Release', value: 'release', cls: 'danger' });
  btns.push({ label: 'Close', value: 0 });
  const v = await X.modal(X.nameOf(u), `Lv ${u.lvl} · Uni Power ${fmt(power(u))}`, btns);
  if (v === 'stats') { remember(); return showUni(u, 'box'); }
  if (v === 'swap') { remember(); return showUnibox(true, S.party.indexOf(u.uid)); }
  if (v) await act(u, v);
  if (BOX && !document.getElementById('sheet').classList.contains('hidden') && document.getElementById('ubGrid')) { remember(); showUnibox(true); }
}

/* =============================== team actions =============================== */
export function canRelease(u) {
  const S = X.S();
  if (S.unis.length <= 1) return "You can't release your last Uni.";
  if (u.lock) return "It's in a trade.";
  if (u.fav) return 'Unfavourite it first.';
  if (S.buddy === u.uid) return 'Make another Uni your buddy first.';
  return '';
}
export function releaseReward(u) {
  const R = cfg('release'), sp = X.SPECIES[u.sid]; if (!R || !ITEMS[R.item]) return null;
  const n = Math.round(((R.byRarity || {})[sp.rarity] ?? 1) * (u.shiny ? (R.shinyMultiplier || 1) : 1));
  return n > 0 ? { item: R.item, n } : null;
}
async function act(u, what) {
  const S = X.S();
  if (what === 'in') return TM.swapIn(u);   // a full team: asks who makes room
  if (what === 'out') return TM.remove(u);
  if (what === 'lead') return TM.lead(u);
  if (what === 'buddy') { S.buddy = u.uid; X.toast(`${X.nameOf(u)} is now your buddy`); }
  else if (what === 'fav') { u.fav = !u.fav; X.toast(u.fav ? `${X.nameOf(u)} is a favourite` : `${X.nameOf(u)} is no longer a favourite`); }
  else if (what === 'release') {
    const why = canRelease(u); if (why) { X.toast(why); return false; }
    const rw = releaseReward(u), rwText = rw ? ` You'll get ${rw.n} ${ITEMS[rw.item].name}${rw.n > 1 ? 's' : ''}.` : '';
    const ok = await X.modal(`Release ${X.nameOf(u)}?`, `It will go back to its land for good.${rwText}`, [{ label: 'Release', value: 1, cls: 'danger' }, { label: 'Keep', value: 0 }]);
    if (!ok || canRelease(u) || !S.unis.includes(u)) return false;
    S.unis = S.unis.filter((x) => x !== u); S.party = S.party.filter((x) => x !== u.uid);
    if (rw) S.items[rw.item] = (S.items[rw.item] || 0) + rw.n;
    X.repair(S); X.save(); X.toast(`${X.nameOf(u)} went home.${rw ? ` +${rw.n} ${ITEMS[rw.item].name}` : ''}`);
    return 'released';
  }
  X.save(); return true;
}

/* =============================== stats page =============================== */
const pct = (v, max) => Math.max(4, Math.min(100, v / max * 100));
function origin(u) {
  const S = X.S(), land = LANDS[u.caughtLand || X.SPECIES[u.sid].land]?.name || '', when = u.hatchedAt || u.caughtAt;
  const date = when ? new Date(when).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
  const how = u.starter ? 'Your starter from' : u.hatchedAt ? 'Hatched in' : 'Caught in';
  let t = `${how} ${esc(land)}${date ? ` · ${esc(date)}` : ''}`;
  if (u.traded) t += `<br>Met by ${esc(u.ot || '?')} · came to you in a trade`; else if (u.ot && u.ot !== S.name) t += `<br>Met by ${esc(u.ot)}`;
  return t;
}
function moveHtml(m) {
  const mv = MOVES[m]; if (!mv) return '';
  const ef = mv.effect || {}, word = { atk: 'Attack', def: 'Defence', spd: 'Agility' };
  const extra = ef.priority ? 'goes first' : ef.heal ? `heals ${Math.round(ef.heal * 100)}%` : ef.drain ? 'drains HP' : ef.buff ? `+${ef.stages} ${word[ef.buff]}` : ef.debuff ? `−${ef.stages} foe ${word[ef.debuff]}` : '';
  return `<div style="background:${TYPES[mv.type].colour}">${esc(mv.name)}<small>${TYPES[mv.type].label} · ${mv.power ? `Power ${mv.power}` : 'Status'} · Acc ${mv.acc}%${extra ? ` · ${extra}` : ''}</small></div>`;
}
/* evolution needs, with Evolve / Use <item> buttons. state: what the buttons do */
export function evoState(u) {
  const st = X.EVO.status(u); if (!st) return null;
  const itemNeed = st.needs.find((n) => n.kind === 'item'), missing = st.needs.filter((n) => !n.met);
  const itemName = itemNeed ? (ITEMS[itemNeed.item]?.name || itemNeed.item) : '';
  // ready: Evolve (or "Use <item>" when it needs an item, which it then uses)
  const button = st.ok ? (itemNeed ? `Use ${itemName} to evolve` : 'Evolve') : null;
  return { st, itemNeed, itemName, missing, button };
}
function evoHtml(u) {
  const E = evoState(u), line = X.EVO.lineHtml(X.SPECIES[u.sid], { current: u.sid, shiny: u.shiny, size: 50 });
  if (X.SPECIES[u.sid].rarity === 'mythical') return `<h4>Evolution</h4><p class="note">Mythical Unis don't evolve: ${esc(X.SPECIES[u.sid].name)} is already as strong as its kind gets. Level it up to raise its Uni Power.</p>`;
  if (!E) return line ? `<h4>Evolution</h4>${line}<p class="note">${esc(X.SPECIES[u.sid].name)} is a final form.</p>` : `<h4>Evolution</h4><p class="note">${esc(X.SPECIES[u.sid].name)} doesn't evolve.</p>`;
  const S = X.S(), seen = X.EVO.known(S, E.st.to.id);
  const where = (id) => { const it = typeof EVOLUTIONS !== 'undefined' ? EVOLUTIONS.items?.[id] : null; return it?.land && LANDS[it.land] ? ` Found in ${LANDS[it.land].name} chests.` : it?.land === 'any' ? ' Found in chests in every land.' : ''; };
  let h = `<div class="ubEvo"><h4>Evolution</h4>${line}<p class="note" style="margin-bottom:2px">Next: <b>${seen ? esc(E.st.to.name) : '???'}</b></p>
    <ul>${E.st.needs.map((n) => `<li class="need ${n.met ? 'ok' : 'no'}">${n.met ? '✔' : '✘'} ${esc(n.text)}${!n.met && n.kind === 'item' ? esc(where(n.item)) : ''}</li>`).join('')}</ul>`;
  if (E.st.locked) h += `<p class="note">It can't evolve while it's in a trade.</p>`;
  if (E.button) h += `<div class="btns"><button class="btn primary" id="evoBtn">${esc(E.button)}</button></div>`;
  else if (!E.st.locked) h += `<p class="note"><b>Still needed:</b> ${E.missing.map((n) => esc(n.short || n.text)).join(', ')}</p><div class="btns"><button class="btn" id="evoBtn" disabled>Evolve</button></div>`;
  return h + '</div>';
}
export function rankOf(u) {
  const S = X.S(), p = power(u); let higher = 0;
  for (const x of S.unis) if (x !== u && power(x) > p) higher++;
  return { rank: higher + 1, of: S.unis.length };
}
let LAST_BACK = 'team';
export function showUni(u, back = LAST_BACK) {
  ensureCss(); if (!u) return; LAST_BACK = back;
  const S = X.S(), sp = X.SPECIES[u.sid], st = X.stats(u), inParty = S.party.includes(u.uid);
  const max = Math.max(st.hp, st.atk, st.def, st.spd, 1), rk = rankOf(u), xpNeed = X.TUNING.xpCurve(u.lvl);
  const rel = canRelease(u), rw = releaseReward(u);
  const body = X.openSheet(X.nameOf(u), `<div class="detail">${TL.look(sp) ? TL.stage(sp, `<div class="big">${TL.pic(sp, X.uniSvg(u))}</div>`, { shiny: u.shiny }) : `<div class="big">${X.uniSvg(u)}</div>`}
    <div style="font-size:20px;font-weight:700">${X.nameHtml(u)} <span class="sub">Lv ${u.lvl}</span>${u.fav ? ' <span style="color:#f0a020">★</span>' : ''}</div>
    ${u.nick ? `<div class="sub">${esc(sp.name)}</div>` : ''}
    <div>${X.typeTags(u)} ${X.rarityTag(sp)}${inParty ? ` <span class="tag" style="background:var(--fc)">${S.party[0] === u.uid ? 'Team lead' : 'In team'}</span>` : ''}${S.buddy === u.uid ? ' <span class="tag" style="background:#f0a020">Buddy</span>' : ''}</div>
    ${u.shiny ? `<div class="sub" style="color:#c99a00;font-weight:700">${ART.shinyBadge(14)} Shiny ${esc(sp.name)}</div>` : ''}
    <div class="ubPowBig"><small>Uni Power</small><b>⚡ ${fmt(power(u))}</b><small style="text-transform:none;letter-spacing:0">#${rk.rank} of ${rk.of} in your Unibox</small></div>
    <div class="bar xp"><i style="width:${Math.min(100, (u.xp || 0) / xpNeed * 100)}%"></i></div><div class="sub">${u.lvl >= 100 ? 'Max level' : `${u.xp || 0} / ${xpNeed} XP to level ${u.lvl + 1}`}</div>
    <div class="ubStats"><div>HP<b>${Math.max(0, u.hp)}/${st.hp}</b><i style="width:${pct(st.hp, max)}%"></i></div><div>Attack<b>${st.atk}</b><i style="width:${pct(st.atk, max)}%"></i></div><div>Defence<b>${st.def}</b><i style="width:${pct(st.def, max)}%"></i></div><div>Agility<b>${st.spd}</b><i style="width:${pct(st.spd, max)}%"></i></div></div>
    <div class="ubMeta">Higher Agility moves first in battle.</div>
    <h4>Moves</h4><div class="ubMoves">${u.moves.map(moveHtml).join('')}</div>
    ${evoHtml(u)}
    <p class="note">${esc(sp.dex)}</p>
    <div class="ubMeta">${origin(u)}</div>
    <div class="field"><input id="nick" maxlength="14" placeholder="Nickname" value="${esc(u.nick)}"><button class="btn" id="setNick">Rename</button></div>
    ${TM.undoHtml()}<div class="btns">
      ${inParty ? (S.unis.length > 1 ? `<button class="btn primary" id="toSwap">${esc(TM.word('swap'))}</button>` : '') + (S.party.length > 1 ? '<button class="btn" id="toBox">Remove from team</button>' : '') : `<button class="btn primary" id="toParty">${esc(TM.word(TM.full() ? 'swapIn' : 'add'))}</button>`}
      ${inParty && S.party.indexOf(u.uid) > 0 ? '<button class="btn" id="toLead">Lead the team</button>' : ''}
      ${u.uid !== S.buddy ? '<button class="btn gold" id="mkBuddy">Make buddy</button>' : ''}
      ${X.photo ? '<button class="btn" id="photoMe">📷 Photo</button>' : ''}
      <button class="btn" id="favMe">${u.fav ? '★ Unfavourite' : '☆ Favourite'}</button>
      ${S.unis.length > 1 && sp.rarity !== 'mythical' ? '<button class="btn" id="breedMe">Breed</button>' : ''}
      ${rel === '' ? `<button class="btn danger" id="release">Release${rw ? ` (+${rw.n} ${esc(ITEMS[rw.item].name)}${rw.n > 1 ? 's' : ''})` : ''}</button>` : ''}
      <button class="btn" id="backTeam">${back === 'box' ? 'Back to Unibox' : 'Back'}</button></div>
    ${rel && S.unis.length > 1 ? `<p class="note">Release: ${esc(rel)}</p>` : ''}</div>`);
  const on = (id, f) => { const el = body.querySelector('#' + id); if (el) el.onclick = f; };
  const again = () => showUni(u, back);
  on('setNick', () => { u.nick = body.querySelector('#nick').value.trim().slice(0, 14); X.save(); again(); });
  on('mkBuddy', async () => { await act(u, 'buddy'); again(); });
  on('favMe', async () => { await act(u, 'fav'); again(); });
  on('photoMe', () => { X.closeSheet(); X.photo(u); });   // AR photo mode with this Uni in the shot (js/photo.js)
  on('toBox', async () => { await act(u, 'out'); again(); });
  on('toParty', async () => { await act(u, 'in'); again(); });
  on('toSwap', () => showUnibox(true, S.party.indexOf(u.uid))); TM.wireUndo(body, again);
  on('toLead', async () => { await act(u, 'lead'); again(); });
  on('release', async () => { const r = await act(u, 'release'); if (r === 'released') (back === 'box' ? () => showUnibox(true) : X.showTeam)(); });
  on('backTeam', () => (back === 'box' ? showUnibox(true) : X.showTeam()));
  on('breedMe', () => X.startBreed(u));
  on('evoBtn', () => X.EVO.evolve(u));
  X.bindLine?.(body);   // tap a form in the chain for its Unidex entry
  X.setSheetRefresh(again);
  return body;
}

/* =============================== battle bits =============================== */
/* the Power + "moves first" line in a battle info box */
export const turnMark = () => cfg('turnOrder')?.showFirst !== false;   // js/battle-boxes.js draws it
export const announce = () => cfg('turnOrder')?.announceOrder !== false;

/* =============================== after a battle =============================== */
/* every team Uni that is ready to evolve (and wasn't told "Later" at this
   level) is queued; js/evolve.js shows the prompt once the map is free */
export function afterBattle() {
  if (cfg('evolvePrompt')?.afterBattle === false || !X) return 0;
  let n = 0; for (const uid of X.S()?.party || []) { const u = X.byUid(uid); if (u && X.EVO.afterLevel(u)) n++; }
  return n;
}
/* idle gate with a settle time: true once cond has held for settleMs */
let idleSince = null;
export function settled(cond, now = Date.now()) {
  if (!cond) { idleSince = null; return false; }
  if (idleSince == null) idleSince = now;
  return now - idleSince >= (cfg('evolvePrompt')?.settleMs ?? 0);
}

/* =============================== setup =============================== */
export function init(ctx) { X = ctx; ORDER = null; ensureCss(); TM.init({ thumb, powerHtml, showUnibox, showUni, ...ctx }); }
export const _test = { THUMB, UI, orders, cfg, get BOX() { return BOX; }, resetOrders: () => { ORDER = null; } };
