/* =====================================================================
   Uni-mons / UNIS — EVOLUTIONS
   Every Uni evolves four times (classic -> base -> stage 1 -> 2 -> final form).
   All the data lives in EVOLUTIONS at the end of data.js (guide:
   docs/EVOLUTIONS.md); the forms themselves are in EVO_FORMS and the
   game's SPECIES table holds both base Unis and forms.

   This module:
     - checks what a Uni needs to evolve (level, item, time of day, km
       walked as buddy) and evolves it with a DS-style animation that
       the player can stop (tap Stop)
     - queues an "X is ready to evolve" prompt after level-ups, item
       finds and time-of-day changes, shown only when nothing else is
       on screen
     - draws the evolution chain (lineHtml), keeps the Unidex counts and order,
       and handles the evolution items in the bag
     - picks evolved forms for wild spawns (EVOLUTIONS.wild) and gives
       breeding the base form of a line (baseOf)
   game.js calls: init(ctx), afterLevel(u), wildForm(sid, lvl), baseOf(sid),
   uniBlock(u) + bindUni(body, u), lineHtml(sp), badge(u), useItem(id),
   onWalk(km), repair(save). Saves gain only optional fields:
   u.buddyKm, u.evoSnooze, S.dex, S.stats.evolved, S.stats.finalForms.
   ===================================================================== */
import * as AU from './audio.js?v=20261225.1750';   // sounds (SOUND in data.js)
import { DEV_TOOLS } from './dev-tools.js?v=20261225.1750';

const E = typeof EVOLUTIONS !== 'undefined' ? EVOLUTIONS : { lines: [], times: {}, items: {}, wild: [1, 0, 0, 0] };
const FORMS = typeof EVO_FORMS !== 'undefined' ? EVO_FORMS : [];
let X = null;                       // hooks from game.js (see init)
const ALL = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : []).map((u) => [u.id, u]));
const SP = (id) => X?.SPECIES?.[id] || ALL[id];   // works before init too: saves are read first
const S = () => X?.S?.();
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------ clock ------------------------------
   Time-of-day evolutions use the phone's local time. Tests and the dev
   panel can replace the clock (setClock(() => new Date(...)) or an
   hour number). */
let CLOCK = null;
export function setClock(c) { CLOCK = c == null ? null : (typeof c === 'number' ? (() => { const d = new Date(); d.setHours(c, 0, 0, 0); return d; }) : c); }
export const now = () => (CLOCK ? CLOCK() : new Date());
export function inWindow(key, d = now()) {
  const w = E.times[key]; if (!w) return true;
  const h = d.getHours() + d.getMinutes() / 60;
  return w.from <= w.to ? h >= w.from && h < w.to : h >= w.from || h < w.to;
}
export function timeOfDay(d = now()) { return Object.keys(E.times).find((k) => inWindow(k, d)) || 'day'; }
const fmtHour = (h) => { const d = new Date(2000, 0, 1, h); try { return d.toLocaleTimeString([], { hour: 'numeric' }); } catch (e) { return h + ':00'; } };
const timeText = (k) => { const w = E.times[k]; return w ? `${w.label} (${fmtHour(w.from)}–${fmtHour(w.to)})` : k; };

/* ------------------------------ lines ------------------------------ */
export function baseOf(sid) { return SP(sid)?.evo?.line || sid; }
/* the whole line, first form first: classic, base, stage 1, 2, 3 (a Uni without a classic starts at its base) */
export function lineOf(sid) { const b = SP(baseOf(sid)); if (!b) return []; const out = [b]; let n = b; const c = classicOf(b.id); if (c) out.unshift(SP(c)); while (n?.evo?.next && SP(n.evo.next)) { n = SP(n.evo.next); out.push(n); } return out; }
/* ---- the classic first form (EVOLUTIONS.classic): id <base>_0 ---- */
export const isClassic = (sid) => !!SP(sid)?.evo?.classic;
export const classicOf = (base) => (SP(base + '_0')?.evo?.classic ? base + '_0' : null);
/* the form a line starts at: for = 'eggs' or 'starters' */
export const firstForm = (sid, what = 'eggs') => { const b = baseOf(sid), C = E.classic; return (C && C.on !== false && C[what] !== false && classicOf(b)) || b; };
/* Saves, trades and player cards store a classic as its base id plus cl: 1. A phone that still runs an older
   build then shows the base Uni; with the _0 id it would not know the Uni and would drop it from the save. */
export const pack = (o) => (o && isClassic(o.sid) ? { ...o, sid: baseOf(o.sid), cl: 1 } : o);
export function unpack(o) { if (o && o.cl) { delete o.cl; const c = SP(o.sid)?.evo?.line === o.sid && classicOf(o.sid); if (c) o.sid = c; } return o; }
export const sidOf = (o) => (o?.cl && SP(o.sid)?.evo?.line === o.sid && classicOf(o.sid)) || o?.sid;
export const packSave = (s) => setAside({ ...s, unis: (s.unis || []).map(pack), eggs: (s.eggs || []).map(pack) });
/* ---- holiday Unis and outfits in saves (js/holidays-data.js) ----
   A phone that still runs a build from before a holiday doesn't know its Unis and pieces, and drops what it doesn't
   know from the save. So they are written apart (s.guests, s.guestEggs, s.guestWear), where it leaves them alone,
   and bringBack puts them in place again when the save is read (game.js repair). */
const isGuest = (o) => !!(o && (SP(o.sid)?.holiday || SP(o.sid)?.only));   // only: Unis with their own way to get them (Line Mode, js/line-data.js)
function setAside(s) {
  const g = s.unis.filter(isGuest), rest = s.unis.filter((o) => !isGuest(o)), ge = s.eggs.filter(isGuest);
  delete s.guests; delete s.guestEggs; delete s.guestWear;
  if (g.length && rest.length) { s.unis = rest; s.guests = g; s.guestParty = (s.party || []).slice(); s.guestBuddy = s.buddy; } else { delete s.guestParty; delete s.guestBuddy; }   // a save always keeps at least one Uni in its usual place
  if (ge.length) { s.eggs = s.eggs.filter((o) => !isGuest(o)); s.guestEggs = ge; }
  const wear = Object.keys(s.wardrobe?.owned || {}).filter((id) => WEAR.has(id)); if (wear.length) s.guestWear = wear;
  return s;
}
const WEAR = new Set((typeof HOLIDAYS !== 'undefined' ? HOLIDAYS : []).flatMap((H) => (H.outfits || []).map((o) => o.id)));
export function bringBack(s) {
  const have = new Set((s.unis || []).map((u) => u.uid));
  const back = (Array.isArray(s.guests) ? s.guests : []).filter((u) => u && SP(u.sid) && !have.has(u.uid));
  if (back.length) {
    s.unis.push(...back);
    // the team as it was, if an older build didn't change it meanwhile
    const gone = new Set(back.map((u) => u.uid)), was = Array.isArray(s.guestParty) ? s.guestParty : [], now = s.party || [];
    if (was.length && was.filter((id) => !gone.has(id)).join() === now.filter((id) => !gone.has(id)).join()) { s.party = was.slice(); if (s.guestBuddy) s.buddy = s.guestBuddy; }
  }
  if (Array.isArray(s.guestEggs) && s.guestEggs.length) { s.eggs = Array.isArray(s.eggs) ? s.eggs : []; const e = new Set(s.eggs.map((x) => x?.id)); s.eggs.push(...s.guestEggs.filter((x) => x && SP(x.sid) && !(x.id && e.has(x.id)))); }
  if (Array.isArray(s.guestWear) && s.guestWear.length) { s.wardrobe = s.wardrobe && typeof s.wardrobe === 'object' ? s.wardrobe : {}; s.wardrobe.owned = s.wardrobe.owned && typeof s.wardrobe.owned === 'object' ? s.wardrobe.owned : {}; for (const id of s.guestWear) s.wardrobe.owned[id] = s.wardrobe.owned[id] || 1; }
  for (const k of ['guests', 'guestEggs', 'guestWear', 'guestParty', 'guestBuddy']) delete s[k];
  return s;
}
/* everything a saved game holds, wherever it is written (comparing two saves) */
export const savedUnis = (s) => [...(s?.unis || []), ...(s?.guests || []).filter((g) => !(s.unis || []).some((u) => u.uid === g.uid))];
/* a Uni joins you (caught, hatched, traded, starter): counts for exactly its own form (s.dex). s.caught is the older
   counter, by base id for classics; it stays so that phones with an older build open keep working. */
export function gained(s, u) {
  for (const id of isClassic(u.sid) ? [u.sid, baseOf(u.sid)] : [u.sid]) s.caught[id] = (s.caught[id] || 0) + 1;
  addDex(s, u.sid);
  s.seen[u.sid] = 1; if (u.shiny) s.shinies[u.sid] = 1;
}
/* ---- the Unidex (js/unidex.js): every form has its own entry ----
   s.dex = { formId: how many you've had }. Older saves get it from what they already show (repairDex). */
function addDex(s, id, n = 1) { s.dex = s.dex && typeof s.dex === 'object' ? s.dex : {}; s.dex[id] = (+s.dex[id] || 0) + n; }
/* ---- counting: every form is its own Uni (UNI_COUNTS in data.js) ----
   s.dexEvolved = { formId: how many of those came from evolving }. */
const CNT = typeof UNI_COUNTS !== 'undefined' ? UNI_COUNTS : {};
const notEvolved = (s, id) => { const c = classicOf(id); return Math.max(0, owned(s, id) - (+s.dexEvolved?.[id] || 0), c ? (+s.caught?.[id] || 0) - (+s.caught?.[c] || 0) : 0); };
/* how many different forms match f (all forms when left out) */
export const differentForms = (s, f = () => true) => Object.keys(s?.dex || {}).filter((id) => SP(id) && f(SP(id)) && (CNT.evolvingCountsAsNew === false ? notEvolved(s, id) : owned(s, id)) > 0).length;
/* how many Unis in all that match f, each form by its own land, types and rarity ("Catch 10 Fire Unis") */
export const caughtTotal = (s, f = () => true) => Object.keys(s?.dex || {}).reduce((n, id) => n + (SP(id) && f(SP(id)) ? (CNT.evolvingCountsAsCatch ? owned(s, id) : notEvolved(s, id)) : 0), 0);
/* every form a land has (its evolution lines, Mythical, leader Uni and group boss) */
export const formsIn = (land) => { return dexLands().filter((l) => l.id === land).reduce((n, L) => n + L.lines.flat().length + L.singles.length, 0); };
/* once per save (Dec 24: until then only base Unis counted): notes which Unis you own have evolved, and moves the start
   of running quests and event tasks along, so they keep the progress they had */
function repairCounts(s) {
  s.dexEvolved = s.dexEvolved && typeof s.dexEvolved === 'object' ? s.dexEvolved : {};
  if (s.countV === 2) return; s.countV = 2;
  for (const u of s.unis || []) if (u.evolvedAt) s.dexEvolved[u.sid] = (+s.dexEvolved[u.sid] || 0) + 1;
  const shift = (stat) => { const [k, arg = ''] = String(stat).split(':'), ts = arg.split('|'), f = k === 'caughtType' ? (u) => (u.types || []).some((t) => ts.includes(t)) : k === 'caughtLand' ? (u) => u.land === arg : null;
    return f ? caughtTotal(s, f) - UNIS.reduce((n, u) => n + (f(u) ? +s.caught[u.id] || 0 : 0), 0) : 0; };
  for (const q of Array.isArray(s.quests?.list) ? s.quests.list : []) if (q && !q.done) q.base = (+q.base || 0) + shift(q.stat);
  for (const r of Object.values(s.events?.runs || {})) for (const k of Object.keys(r?.base || {})) r.base[k] = (+r.base[k] || 0) + shift(k);
}
export const owned = (s, id) => +s?.dex?.[id] || 0;
/* has this exact form been met (seen or caught)? */
export const known = (s, id) => !!(s?.seen?.[id] || owned(s, id));
export const foundCount = (s) => Object.keys(s?.dex || {}).filter((id) => s.dex[id] > 0 && SP(id) && !SP(id).holiday && !SP(id).only).length;   // out of the everyday Unidex; seasonal and Line Mode ones are extra
function repairDex(s) {
  s.caught = s.caught || {}; s.dex = s.dex && typeof s.dex === 'object' ? s.dex : {};
  const atLeast = (id, n) => { if (n > 0 && !(s.dex[id] >= n)) s.dex[id] = n; };
  for (const [id, n] of Object.entries(s.caught)) if (SP(id)) atLeast(id, (+n || 0) - (+s.caught[classicOf(id)] || 0));   // a base id also counts its classic
  for (const u of s.unis || []) { atLeast(u.sid, 1); if (u.evolvedAt) for (let p = SP(SP(u.sid)?.evo?.prev), i = 0; p; p = SP(p.evo?.prev), i++) if (!i || s.caught[p.id] > 0) atLeast(p.id, 1); }   // what you own now, and the forms it evolved through
}
/* Unidex order: land by land, each line first form to final form, then the land's leader Uni,
   its group boss and last its Mythical.
   -> [{ id: land, lines: [[form, ...], ...], singles: [Uni, ...] }] */
let SETS_ = null, NO = null;
/* the Unidex sets (UNIDEX.sets in data.js), in order -> [{ id, title, lands: [as above] }]. A set with a `unis` list
   holds those base Unis with all their forms; the set without a list holds every Uni no list names. */
export function dexSets() {
  if (SETS_) return SETS_;
  const all = typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS, extra = [...all, ...(typeof MYTHICALS !== 'undefined' ? MYTHICALS : [])].filter((u, i, a) => !u.evo && !u.holiday && !u.only && a.indexOf(u) === i);
  const C = typeof UNIDEX !== 'undefined' ? UNIDEX.sets || [] : [], defs = C.some((d) => !d.unis) ? C : [...C, { id: 'rest', title: '' }], rest = defs.find((d) => !d.unis);
  const setOf = (u) => defs.find((d) => d.unis?.includes(u.id)) || rest;
  SETS_ = defs.map((d) => ({ id: d.id, title: d.title || '', lands: LAND_ORDER.map((id) => ({ id, lines: UNIS.filter((u) => u.land === id && u.evo?.next && setOf(u) === d).map((u) => lineOf(u.id)), singles: extra.filter((u) => u.land === id && setOf(u) === d).sort((a, b) => (a.rarity === 'mythical') - (b.rarity === 'mythical')) })).filter((L) => L.lines.length || L.singles.length) })).filter((d) => d.lands.length);
  NO = new Map(); for (const d of SETS_) for (const L of d.lands) for (const sp of [...L.lines.flat(), ...L.singles]) NO.set(sp.id, NO.size + 1);
  SEASONS_ = (typeof HOLIDAYS !== 'undefined' ? HOLIDAYS : []).map((H) => ({ id: H.id, holiday: H, lines: HOLIDAY_UNIS.filter((u) => u.holiday === H.id).sort((a, b) => LAND_ORDER.indexOf(a.land) - LAND_ORDER.indexOf(b.land)).map((u) => lineOf(u.id)), singles: [] }));
  for (const L of SEASONS_) for (const sp of L.lines.flat()) NO.set(sp.id, NO.size + 1);   // numbered after all the others, so no old number changes
  LINES_ = (typeof LINE_UNIS !== 'undefined' ? [...LINE_UNIS] : []).sort((a, b) => LAND_ORDER.indexOf(a.land) - LAND_ORDER.indexOf(b.land)).map((u) => lineOf(u.id));
  LINES_.flat().forEach((sp, i) => NO.set(sp.id, 'L' + (i + 1)));   // their own numbers (L1, L2...), so a new holiday or a new line Uni never moves a number
  return SETS_;
}
export const dexLands = () => dexSets().flatMap((d) => d.lands);   // every set's lands in one list (a land can be in it once per set)
/* the set a Uni belongs to: { n: its place, title }. Holiday Unis are in no set and come after them all. */
let SET_OF = null;
export function setOf(id) {
  if (!SET_OF) { SET_OF = new Map(); dexSets().forEach((d, n) => { for (const L of d.lands) for (const u of [...L.lines.flat(), ...L.singles]) SET_OF.set(u.id, { n, title: d.title, set: true }); }); }
  if (SP(id)?.only === 'line') return { n: dexSets().length + 1, title: LINE.text.dex, set: false };
  return SET_OF.get(id) || { n: dexSets().length, title: (typeof UNIDEX !== 'undefined' && UNIDEX.seasonal) || 'Seasonal Unis', set: false };
}
export const setTitle = (id) => { const s = setOf(id); return s.set ? s.title : ''; };
/* the seasonal Unis, holiday by holiday (js/holidays-data.js): listed after the lands and counted apart, so no land and
   no whole-Unidex goal ever needs them. Same shape as dexLands, plus holiday: the event */
let SEASONS_ = null, LINES_ = null;
export function dexLine() { dexSets(); return LINES_; }   // the Unis that only turn up in Line Mode (js/line-data.js), one evolution line each; counted apart too
export function dexSeasons() { dexSets(); return SEASONS_; }
export const dexNo = (id) => { dexSets(); return NO.get(id) ?? 9999; };
/* a form's name that can wrap where it stops being like the others: Phantasm-eclipse */
export function nameHtml(sp) {
  const line = lineOf(sp.id), same = (o) => { let i = 0; while (i < sp.name.length && sp.name[i] === o.name[i]) i++; return i; }, all = line.filter((f) => f !== sp).map(same), i = Math.min(...all) >= 3 ? Math.min(...all) : Math.max(0, ...all);
  return i >= 3 && sp.name.length - i >= 2 && !/[ -]/.test(sp.name) ? esc(sp.name.slice(0, i)) + '&shy;' + esc(sp.name.slice(i)) : esc(sp.name);
}
export const stageOf = (sid) => SP(sid)?.evo?.stage || 0;
export const nextOf = (sid) => { const n = SP(sid)?.evo?.next; return n ? SP(n) : null; };
export const isFinal = (sid) => !!SP(sid)?.evo && !SP(sid).evo.next;

/* What evolving u needs right now: { to, ok, needs: [{ kind, text, met }] } or null (final form) */
export function status(u, d = now()) {
  const to = nextOf(u.sid); if (!to) return null;
  const c = to.evolve || { level: 1 }, s = S(), needs = [];
  needs.push({ kind: 'level', text: `Reach level ${c.level}`, short: `Lv ${c.level}`, met: u.lvl >= c.level });
  if (c.item) { const it = ITEMS[c.item], have = s?.items?.[c.item] || 0; needs.push({ kind: 'item', item: c.item, text: `Use a ${it?.name || c.item} (you have ${have})`, short: it?.name || c.item, met: have > 0 }); }
  if (c.time) needs.push({ kind: 'time', text: `Evolve at ${timeText(c.time)}${inWindow(c.time, d) ? ' — it is now' : ''}`, short: E.times[c.time]?.label || c.time, met: inWindow(c.time, d) });
  if (c.walk) { const km = +u.buddyKm || 0; needs.push({ kind: 'walk', text: `Walk ${c.walk} km together as buddy (${Math.min(km, c.walk).toFixed(1)} km so far)`, short: `${c.walk} km as buddy`, met: km >= c.walk - 1e-9 }); }
  return { to, ok: needs.every((n) => n.met) && !u.lock, needs, locked: !!u.lock };
}
export const canEvolve = (u, d) => !!status(u, d)?.ok;
/* the short rule for a form, e.g. "Lv 30 · night" (for the dex line) */
export function ruleText(f) {
  const c = f.evolve; if (!c) return '';
  return [`Lv ${c.level}`, c.item && (ITEMS[c.item]?.name || c.item), c.time && E.times[c.time]?.label, c.walk && `${c.walk} km as buddy`].filter(Boolean).join(' · ');
}

/* ------------------------------ wild spawns ------------------------------
   A wild Uni whose level reaches a stage's evolution level shows up as
   that stage with chance EVOLUTIONS.wild[stage] (highest stage first).
   Below the level where a classic evolves it is always a classic, and
   above it EVOLUTIONS.classic.wild of them are. */
export function wildForm(sid, lvl, rnd = Math.random) {
  if (baseOf(sid) !== sid) return sid;
  const line = lineOf(sid).filter((f) => !f.evo?.classic), C = E.classic, c = C && C.on !== false && classicOf(sid);
  for (let s = line.length - 1; s >= 1; s--) {
    const f = line[s], p = E.wild?.[s] || 0;
    if (p > 0 && lvl >= (f.evolve?.level || 999) && rnd() < p) return f.id;
  }
  if (c && (lvl < (line[0].evolve?.level || 0) || rnd() >= 1 - (C.wild ?? 0))) return c;   // the top of the roll, so it never overlaps the evolved forms (shared spawns use one roll)
  return sid;
}

/* ------------------------------ evolving ------------------------------ */
let RUNNING = false;
/* Evolve u. opts: { force } skips the checks (dev), { instant } skips the
   animation (tests). Resolves true if it evolved, false if stopped/blocked. */
export async function evolve(u, opts = {}) {
  const s = S(); if (!s || !u || RUNNING) return false;
  const st = status(u); if (!st) return false;
  if (!st.ok && !opts.force) { X?.toast?.(`${X.nameOf(u)} isn't ready to evolve yet`); return false; }
  const from = SP(u.sid), to = st.to;
  RUNNING = true; X?.setBusy?.(true);
  let done = false;
  try {
    const go = opts.instant ? true : await animate(u, from, to);
    if (!go) {
      u.evoSnooze = u.lvl; X.save();
      if (!opts.instant) await X.modal(`${X.nameOf(u)} stopped evolving`, `You can evolve it any time from its stats page (Team or Unibox).`, [{ label: 'OK', value: 1 }]);
      return false;
    }
    const oldName = X.nameOf(u), before = X.stats(u).hp, c = to.evolve || {};
    if (c.item && !opts.force) s.items[c.item] = Math.max(0, (s.items[c.item] || 0) - 1);
    u.sid = to.id; delete u.evoSnooze; u.buddyKm = 0; u.evolvedAt = Date.now();
    u.hp = Math.max(u.hp > 0 ? 1 : 0, u.hp + X.stats(u).hp - before);
    s.caught[to.id] = isClassic(from.id) ? Math.max(1, s.caught[to.id] || 0) : (s.caught[to.id] || 0) + 1; s.seen[to.id] = 1; addDex(s, to.id); s.dexEvolved = s.dexEvolved || {}; s.dexEvolved[to.id] = (+s.dexEvolved[to.id] || 0) + 1;   // a classic was already counted under its base id
    if (u.shiny) s.shinies[to.id] = 1;
    s.stats = s.stats || {}; s.stats.evolved = (s.stats.evolved || 0) + 1; if (!to.evo?.next) s.stats.finalForms = (s.stats.finalForms || 0) + 1;
    X.save(); done = true;
    if (!opts.instant) await finale(u, oldName, to);
    const m = c.move;
    if (m && MOVES[m] && !u.moves.includes(m)) await X.learnMove(u, m, async (t, ms) => X.toast(t, ms));
    X.save();
    return true;
  } finally {
    RUNNING = false; X?.setBusy?.(false);
    if (done) X?.refresh?.(u);
  }
}

/* ---- DS-style animation: the Uni glows, its silhouette flickers
   between the old and new shape faster and faster, then bursts into the
   new form. A Stop button cancels (like holding B). ---- */
const CSS = `
#evoFx{position:fixed;inset:0;z-index:85;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 10px) 0 calc(env(safe-area-inset-bottom) + 16px);box-sizing:border-box;overflow-y:auto;background:radial-gradient(circle at 50% 45%,#3a2a6a 0%,#120c22 70%);color:#fff;text-align:center;font-family:inherit;overflow:hidden}
#evoFx .evStage{position:relative;width:min(230px,34vh);height:min(230px,34vh);margin:6px auto 14px;pointer-events:none;flex:none}
#evoFx .evStage>div{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:opacity .12s}
#evoFx .evStage svg{width:100%;height:100%}
#evoFx .sil svg{filter:brightness(0) invert(1) drop-shadow(0 0 10px #fff) drop-shadow(0 0 26px #b8c0ff)}
#evoFx .evNew{opacity:0}
#evoFx .evRays{pointer-events:none;position:absolute;left:50%;top:50%;width:520px;height:520px;margin:-260px 0 0 -260px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.16) 0 8deg,transparent 8deg 22deg);opacity:0;transition:opacity .6s;animation:evSpin 9s linear infinite}
#evoFx.glow .evRays{opacity:1}
#evoFx .evFlash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .35s}
#evoFx.flash .evFlash{opacity:1}
#evoFx .evSparks i{position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#fff6c0;box-shadow:0 0 10px #ffe14a;opacity:0}
#evoFx.burst .evSparks i{animation:evSpark 1s ease-out forwards}
#evoFx .evMsg{min-height:52px;font-size:18px;font-weight:700;max-width:330px;padding:0 12px}
#evoFx .btn{margin-top:14px;position:relative;z-index:3;min-width:160px;flex:none}
#evoFx .evMsg{position:relative;z-index:2}
@keyframes evSpin{to{transform:rotate(360deg)}}
@keyframes evSpark{0%{opacity:1;transform:rotate(var(--a)) translateY(0)}100%{opacity:0;transform:rotate(var(--a)) translateY(calc(-1 * var(--d)))}}
@keyframes evPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
#evoFx .evOld.sil{animation:evPulse 1.2s ease-in-out infinite}`;
function ensureCss() { if (typeof document === 'undefined' || document.getElementById('evoCss')) return; const st = document.createElement('style'); st.id = 'evoCss'; st.textContent = CSS; document.head.appendChild(st); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function overlay() { ensureCss(); let el = document.getElementById('evoFx'); if (!el) { el = document.createElement('div'); el.id = 'evoFx'; document.body.appendChild(el); } return el; }
function animate(u, from, to) {
  return new Promise((res) => {
    const el = overlay(), svgOld = ART.uni(from, { shiny: u.shiny, noMarker: true }), svgNew = ART.uni(to, { shiny: u.shiny, noMarker: true });
    el.className = '';
    el.innerHTML = `<div class="evRays"></div><div class="evMsg" id="evMsg">What? ${esc(X.nameOf(u))} is evolving!</div>
      <div class="evStage"><div class="evOld">${svgOld}</div><div class="evNew sil">${svgNew}</div><div class="evSparks">${Array.from({ length: 16 }, (_, i) => `<i style="--a:${Math.round(i * 22.5)}deg;--d:${110 + (i % 3) * 40}px"></i>`).join('')}</div></div>
      <button class="btn" id="evStop">Stop</button><div class="evFlash"></div>`;
    el.classList.remove('hidden');
    const oldEl = el.querySelector('.evOld'), newEl = el.querySelector('.evNew');
    let stopped = false, finished = false; const timers = [];
    const at = (ms, f) => timers.push(setTimeout(f, ms));
    const end = (ok) => { if (finished) return; finished = true; timers.forEach(clearTimeout); res(ok); };
    el.querySelector('#evStop').onclick = () => {
      if (stopped || finished) return; stopped = true; timers.forEach(clearTimeout);
      el.className = ''; oldEl.classList.remove('sil'); oldEl.style.opacity = 1; newEl.style.opacity = 0;
      el.querySelector('#evMsg').textContent = `Huh? ${X.nameOf(u)} stopped evolving!`;
      el.querySelector('#evStop').remove();
      setTimeout(() => { el.remove(); end(false); }, 1300);
    };
    // 1: glow into a silhouette
    at(700, () => { el.classList.add('glow'); oldEl.classList.add('sil'); });
    // 2: flicker between the two shapes, faster and faster (about 4.5 s)
    let t = 1600; const steps = [420, 380, 340, 300, 260, 220, 190, 160, 140, 120, 100, 90, 80, 70, 60, 55, 50, 45, 40];
    steps.forEach((ms, i) => { t += ms; at(t, () => { const showNew = i % 2 === 0; newEl.style.opacity = showNew ? 1 : 0; oldEl.style.opacity = showNew ? 0 : 1; }); });
    // 3: flash and burst into the new form
    t += 200; at(t, () => { AU.sfx('evolve'); el.classList.add('flash'); const b = el.querySelector('#evStop'); if (b) b.remove(); });
    at(t + 420, () => { oldEl.style.opacity = 0; newEl.style.opacity = 1; newEl.classList.remove('sil'); el.classList.remove('flash'); el.classList.add('burst'); });
    at(t + 900, () => end(true));
  });
}
function finale(u, oldName, to) {
  return new Promise((res) => {
    const el = overlay();
    const msg = el.querySelector('#evMsg'); if (msg) msg.textContent = `Congratulations! ${oldName} evolved into ${to.name}!`;
    const b = document.createElement('button'); b.className = 'btn gold'; b.textContent = 'Continue';
    let gone = false; const done = () => { if (gone) return; gone = true; el.remove(); res(); };
    b.onclick = done;
    el.appendChild(b); b.scrollIntoView?.({ block: 'nearest' });
    setTimeout(() => { el.addEventListener('click', (e) => { if (e.target === el) done(); }); }, 800);   // a tap anywhere else also closes it, so nobody can be stuck here
  });
}

/* ------------------------------ prompts ------------------------------
   After a level-up (or a newly found item / a new time of day) a Uni that
   can evolve is queued; the prompt shows when nothing else is on screen. */
const QUEUE = []; let pumpTimer = null; const ASKED = new Set();
export function afterLevel(u, why = '') {
  if (!u || !canEvolve(u) || (u.evoSnooze != null && u.evoSnooze >= u.lvl)) return false;
  if (!QUEUE.includes(u.uid)) QUEUE.push(u.uid);
  pump(); return true;
}
function pump() {
  if (pumpTimer || !QUEUE.length || typeof setInterval === 'undefined') return;
  pumpTimer = setInterval(async () => {
    if (!QUEUE.length) { clearInterval(pumpTimer); pumpTimer = null; return; }
    if (!X?.idle?.() || RUNNING) return;
    clearInterval(pumpTimer); pumpTimer = null;
    const u = X.byUid(QUEUE.shift());
    if (u && canEvolve(u)) {
      const st = status(u), seen = known(S(), st.to.id);
      const v = await X.modal(`${X.nameOf(u)} can evolve!`, seen ? `It's ready to evolve into ${st.to.name}.` : "It's ready to evolve... something is happening to it!", [{ label: st.needs.some((n) => n.kind === 'item') ? `Evolve now (uses ${ITEMS[st.to.evolve.item]?.name || 'the item'})` : 'Evolve now', value: 'go', cls: 'primary' }, { label: 'Later', value: 0 }],
        `<div style="display:flex;align-items:center;justify-content:center;gap:6px"><div style="width:96px">${ART.uni(SP(u.sid), { shiny: u.shiny, noMarker: true })}</div><div style="font-size:26px">➜</div><div style="width:96px;${seen ? '' : 'filter:brightness(0) opacity(.75)'}">${ART.uni(st.to, { shiny: u.shiny, noMarker: true })}</div></div>${st.needs.some((n) => n.kind === 'item') ? `<p class="note">Uses 1 ${esc(ITEMS[st.to.evolve.item]?.name)}.</p>` : ''}`);
      if (v === 'go') await evolve(u); else { u.evoSnooze = u.lvl; X.save(); X.toast('You can evolve it later: tap Evolve on its stats page (Team or Unibox)'); }
    }
    pump();
  }, 400);
}
/* every minute: Unis in the team whose time of day has come (once a session each) */
function watchClock() {
  if (typeof setInterval === 'undefined') return;
  setInterval(() => {
    const s = S(); if (!s) return;
    for (const uid of s.party || []) {
      const u = X.byUid(uid), st = u && status(u); if (!st?.ok || !st.needs.some((n) => n.kind === 'time')) continue;
      const k = uid + '@' + st.to.id + '@' + timeOfDay(); if (ASKED.has(k)) continue; ASKED.add(k);
      if (u.evoSnooze != null && u.evoSnooze >= u.lvl) { X.toast(`It's ${E.times[st.to.evolve.time]?.label}: ${X.nameOf(u)} can evolve now`, 3200); continue; }
      afterLevel(u);
    }
  }, 60000);
}

/* ------------------------------ walking with your buddy ------------------------------ */
export function onWalk(km) {
  const s = S(); if (!s || !(km > 0)) return;
  const u = X.byUid(s.buddy); if (!u) return;
  const before = canEvolve(u); u.buddyKm = Math.round(((+u.buddyKm || 0) + km) * 1000) / 1000;
  if (!before && nextOf(u.sid)?.evolve?.walk && canEvolve(u)) { delete u.evoSnooze; afterLevel(u); }
}

/* ------------------------------ items ------------------------------ */
export async function useItem(id) {
  const s = S(), it = ITEMS[id]; if (!s || !it || !(s.items[id] > 0)) return;
  const fits = (u) => nextOf(u.sid)?.evolve?.item === id;
  const u = await X.pickUni(`Use ${it.name} on...`, fits, `None of your Unis evolve with a ${it.name} yet. ${esc(it.desc)}`);
  if (!u) return;
  const st = status(u);
  if (!st.ok) { const miss = st.needs.filter((n) => !n.met).map((n) => n.text).join('<br>'); await X.modal(`${X.nameOf(u)} can't evolve yet`, '', [{ label: 'OK', value: 1 }], `<p>${miss}</p>`); return; }
  await evolve(u);
}
/* call when items arrive (chests, events): a Uni waiting only for that item gets a prompt */
export function onItems() { const s = S(); if (!s) return; for (const uid of s.party || []) { const u = X.byUid(uid), st = u && status(u); if (st?.ok && st.needs.some((n) => n.kind === 'item')) afterLevel(u); } }

/* ------------------------------ UI pieces ------------------------------ */
/* the whole line in order, one column per form: caught = in colour, seen = grey, not met = a dark shape and ???.
   opts: current (form id to mark), shiny. js/unidex.js bindLine makes the forms tappable. */
export function lineHtml(sp, opts = {}) {
  const s = S(), line = lineOf(sp.id); if (line.length < 2) return ''; ensureUiCss();
  return `<div class="evoLine" style="--n:${line.length}">${line.map((f, i) => {
    const cur = f.id === opts.current, met = cur || known(s, f.id), st = cur || owned(s, f.id) ? '' : met ? ' seen' : ' un';
    return `<button type="button" class="evoCell${cur ? ' cur' : ''}${st}" data-form="${f.id}">${ART.uni(f, { shiny: opts.shiny, noMarker: true })}<b>${met ? nameHtml(f) : '???'}</b><small>${i ? esc(ruleText(f)) : 'First form'}</small></button>`;
  }).join('')}</div>`;
}
const UI_CSS = `.evoLine{display:grid;grid-template-columns:repeat(var(--n,5),minmax(0,1fr));gap:7px;margin:8px 0;padding:0 2px}
.evoCell{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;padding:4px 1px;border:0;border-radius:10px;background:none;color:inherit;font-size:11px;line-height:1.15;touch-action:manipulation}
.evoCell+.evoCell::before{content:"\\203A";position:absolute;left:-7px;top:16px;font-size:18px;font-weight:700;opacity:.6}
.evoCell svg{width:100%;height:auto;max-width:64px;aspect-ratio:1}.evoCell b{overflow-wrap:anywhere}.evoCell small{font-size:9.5px;line-height:1.15;opacity:.75;margin-top:2px;overflow-wrap:anywhere}
.evoCell.cur{background:rgba(127,224,208,.25);box-shadow:0 0 0 2px #7fe0d0 inset}.evoCell.seen svg{filter:grayscale(1) opacity(.55)}.evoCell.un svg{filter:brightness(0) opacity(.4)}
.evoNeeds{list-style:none;padding:0;margin:6px 0;text-align:left;font-size:14px}.evoNeeds li{margin:3px 0}.evoNeeds .ok{color:#2e9e4a}.evoNeeds .no{color:#c0503a}`;
function ensureUiCss() { if (typeof document === 'undefined' || document.getElementById('evoUiCss')) return; const st = document.createElement('style'); st.id = 'evoUiCss'; st.textContent = UI_CSS; document.head.appendChild(st); }
/* the Evolution block on a Uni's page */
export function uniBlock(u) {
  ensureUiCss();
  const line = lineOf(u.sid); if (line.length < 2) return '';
  const st = status(u);
  let h = `<h4>Evolution</h4>${lineHtml(SP(u.sid), { current: u.sid, shiny: u.shiny, size: 50 })}`;
  if (!st) return h + `<p class="note">${esc(SP(u.sid).name)} is a final form.</p>`;
  const seen = known(S(), st.to.id);
  h += `<p class="note" style="margin-bottom:2px">Next: <b>${seen ? esc(st.to.name) : '???'}</b></p><ul class="evoNeeds">${st.needs.map((n) => `<li class="${n.met ? 'ok' : 'no'}">${n.met ? '✔' : '✘'} ${esc(n.text)}</li>`).join('')}</ul>`;
  if (st.locked) h += `<p class="note">It can't evolve while it's in a trade.</p>`;
  return h + `<div class="btns"><button class="btn ${st.ok ? 'primary' : ''}" id="evoBtn" ${st.ok ? '' : 'disabled'}>Evolve</button></div>`;
}
export function bindUni(body, u) { const b = body.querySelector('#evoBtn'); if (b) b.onclick = () => evolve(u); }
/* a word for the team list */
export const badge = (u) => (canEvolve(u) ? 'Can evolve!' : '');

/* ------------------------------ saves ------------------------------ */
export function repair(s) {
  repairDex(s); repairCounts(s);
  s.stats = s.stats || {}; s.stats.evolved = +s.stats.evolved || 0; s.stats.finalForms = +s.stats.finalForms || 0;
  for (const u of s.unis || []) { if (u.buddyKm != null && !(u.buddyKm >= 0)) delete u.buddyKm; }
}

/* ------------------------------ dev tools ------------------------------ */
DEV_TOOLS.push(
  { label: 'Evolution: make my lead ready to evolve', run: (api) => {
    const u = X.byUid(api.S.party[0]), to = u && nextOf(u.sid); if (!to) return api.toast(u ? 'It is already a final form' : 'No lead Uni');
    const c = to.evolve; if (u.lvl < c.level) { const before = X.stats(u).hp; u.lvl = c.level; u.xp = 0; u.hp += X.stats(u).hp - before; }
    if (c.item) api.S.items[c.item] = (api.S.items[c.item] || 0) + 1; if (c.walk) u.buddyKm = c.walk; if (c.time) setClock(E.times[c.time].from);
    delete u.evoSnooze; api.save(); afterLevel(u); api.toast(`${X.nameOf(u)} can evolve now${c.time ? ` (clock set to ${E.times[c.time].label})` : ''}`);
  } },
  { label: 'Evolution: give 3 of each evolution item', run: (api) => { for (const id of Object.keys(E.items)) api.addItem(id, 3); api.toast('Added evolution items'); } },
  { label: 'Evolution: cycle time of day (dawn/day/dusk/night/real)', run: (api) => {
    const keys = Object.keys(E.times), cur = CLOCK ? timeOfDay() : null, nx = cur == null ? keys[0] : keys[keys.indexOf(cur) + 1];
    if (nx) { setClock(E.times[nx].from); api.toast(`Pretending it is ${E.times[nx].label}`); } else { setClock(null); api.toast('Using the real clock'); }
  } },
);

/* ------------------------------ setup ------------------------------ */
let WATCHING = false;
export function init(ctx) { X = ctx; ensureCss(); ensureUiCss(); if (!WATCHING) { WATCHING = true; watchClock(); } }
export const _test = { QUEUE, status, wildForm, lineOf, FORMS };
