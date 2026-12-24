/* =====================================================================
   EPIC — LIMITED-TIME EVENTS                 (guide: docs/EVENTS.md)
   Data lives in EVENT_SETTINGS / EVENT_FIXED / EVENTS at the end of
   data.js. This module:
     · works out the day's events from the UTC date and the seed, so
       every phone gets the same events at the same moment (no server)
     · gives game.js the boosts: spawnMods, spawnRate, extraWild,
       chestRate, catchFactor, xpFactor, markChest, chestPlan, afterChest
     · tracks event tasks in the save (S.events) and hands out rewards
     · draws the HUD chip, the events sheet, the Menu row, the start
       celebration, the map tint, light 3D particles and the event
       chests' special look
     · dev tools: start/end an event on this phone only, list the schedule
   game.js only calls: init, repair, the boost functions above,
   worldFrame, menuRow, openEvents, devHtml, devWire, diagRows.
   ===================================================================== */
import * as THREE from 'three';
import { glowSprite, sparkTexture, chestModel, disposeTree, ringMesh } from './models.js?v=20261224.0232';

const SET = Object.assign({ seed: 'epic-events-1', windowUTC: [12, 4], perDay: [3, 5], minGapMinutes: 20, stepMinutes: 5, enabled: true },
  typeof EVENT_SETTINGS !== 'undefined' ? EVENT_SETTINGS : {});
const LIST = typeof EVENTS !== 'undefined' ? EVENTS : [];
const FIXED = typeof EVENT_FIXED !== 'undefined' ? EVENT_FIXED : [];
const BY_ID = Object.fromEntries(LIST.map((e) => [e.id, e]));
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lands = () => (typeof LANDS !== 'undefined' ? LANDS : {});
const items = () => (typeof ITEMS !== 'undefined' ? ITEMS : {});
let SPC = null;
const species = () => SPC || (SPC = Object.fromEntries((typeof UNIS !== 'undefined' ? UNIS : []).map((u) => [u.id, u])));

/* ---------- data checks (console only, so a typo in data.js is easy to find) ---------- */
for (const e of LIST) {
  const w = (m) => console.warn('[events]', e.id, m);
  if (typeof LANDS !== 'undefined' && !LANDS[e.land]) w('has unknown land ' + e.land);
  const ef = e.effects || {};
  for (const id of Object.keys(ef.species || {})) if (typeof UNIS !== 'undefined' && !species()[id]) w('features unknown Uni ' + id);
  for (const t of Object.keys(ef.types || {})) if (typeof TYPES !== 'undefined' && !TYPES[t]) w('boosts unknown type ' + t);
  for (const [id] of [...(ef.chestExtra || []), ...(ef.chest?.loot || [])]) if (typeof ITEMS !== 'undefined' && !ITEMS[id]) w('gives unknown item ' + id);
  for (const t of e.tasks || []) for (const id of Object.keys(t.reward || {})) if (typeof ITEMS !== 'undefined' && !ITEMS[id]) w('task ' + t.id + ' rewards unknown item ' + id);
}

/* =============================== the clock ===============================
   Everything runs on UTC milliseconds, so the phone's time zone never
   matters. setClockOffset(ms) can correct a phone whose clock is wrong
   (e.g. from a server time); it defaults to 0 (trust the phone).      */
let clockOffset = 0;
export const now = () => Date.now() + clockOffset;
export function setClockOffset(ms) { clockOffset = +ms || 0; bump(); }

/* =============================== the schedule ===============================
   A "schedule day" starts at windowUTC[0] o'clock UTC and its events all
   fit inside the window. Day d's events come from a PRNG seeded with
   hash(seed + '|' + d): same seed + same data = same events everywhere. */
export function hash32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }   // FNV-1a
export function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }   // mulberry32
const winStartH = () => +SET.windowUTC[0] || 0;
const winMinutes = () => { const [a, b] = SET.windowUTC; const h = (((+b - +a) % 24) + 24) % 24; return (h || 24) * 60; };
export const dayOf = (t) => Math.floor((t - winStartH() * HOUR) / DAY);
export const dayStart = (d) => d * DAY + winStartH() * HOUR;

const DAYS = new Map();
function makeRun(key, type, start, end, extra = {}) { return { key, id: type.id, type, start, end, ...extra }; }
/* the events of schedule day d, sorted by start time */
export function daySchedule(d) {
  if (DAYS.has(d)) return DAYS.get(d);
  const out = [];
  if (SET.enabled !== false && LIST.length) {
    const R = prng(hash32(`${SET.seed}|${d}`)), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
    const pick = (list) => { const tot = list.reduce((s, e) => s + (e.weight ?? 1), 0); let r = R() * tot; for (const e of list) { r -= e.weight ?? 1; if (r < 0) return e; } return list[list.length - 1]; };
    const step = Math.max(1, Math.round(SET.stepMinutes) || 5), slots = Math.floor(winMinutes() / step), gap = Math.ceil((SET.minGapMinutes || 0) / step);
    const n = ri(SET.perDay[0], SET.perDay[1]), picks = [], used = new Set();
    for (let i = 0; i < n; i++) {
      let cand = LIST.filter((e) => (e.weight ?? 1) > 0 && !used.has(e.land));   // each land once a day while lands are left
      if (!cand.length) cand = LIST.filter((e) => (e.weight ?? 1) > 0 && e.land !== picks[i - 1]?.type.land && !picks.some((p) => p.type === e));
      if (!cand.length) cand = LIST.filter((e) => (e.weight ?? 1) > 0);
      if (!cand.length) break;
      const type = pick(cand); used.add(type.land);
      const [m0, m1] = type.minutes || [30, 60];
      picks.push({ type, dur: ri(Math.max(1, Math.round(m0 / step)), Math.max(1, Math.round(m1 / step))) });
    }
    const need = () => picks.reduce((s, p) => s + p.dur, 0) + gap * Math.max(0, picks.length - 1);
    while (picks.length && need() > slots) picks.pop();
    const free = slots - need(), cuts = picks.map(() => ri(0, free)).sort((a, b) => a - b);   // spread the free time at random between events
    let pos = 0, prev = 0;
    picks.forEach((p, i) => { pos += cuts[i] - prev; prev = cuts[i]; const s = dayStart(d) + pos * step * MIN; out.push(makeRun(`${d}.${i}.${p.type.id}`, p.type, s, s + p.dur * step * MIN, { day: d })); pos += p.dur + gap; });
  }
  for (const f of FIXED) {   // designer-placed events on a chosen date
    const type = BY_ID[f.type], s = Date.parse(f.startUTC); if (!type || !Number.isFinite(s) || dayOf(s) !== d) continue;
    out.push(makeRun(`fx.${s}.${type.id}`, type, s, s + (f.minutes || 60) * MIN, { day: d, fixed: true }));
  }
  out.sort((a, b) => a.start - b.start);
  if (DAYS.size > 12) DAYS.clear();
  DAYS.set(d, out); return out;
}
/* every scheduled run that overlaps [from, to) */
export function schedule(from, to = from + 1) {
  const out = [];
  for (let d = dayOf(from) - 1; d <= dayOf(to); d++) for (const r of daySchedule(d)) if (r.end > from && r.start < to) out.push(r);
  return out.sort((a, b) => a.start - b.start);
}

/* ---------- dev overrides (this phone only, never saved online) ---------- */
const DEV = { run: null, ended: new Set() };
let ACT = { t: -1, v: -1, list: [] }, VER = 0;
function bump() { VER++; ACT.t = -1; }
export function activeAt(t = now()) {
  const sec = Math.floor(t / 1000);
  if (ACT.t === sec && ACT.v === VER) return ACT.list;
  let list;
  if (DEV.run && DEV.run.end > t && DEV.run.start <= t) list = [DEV.run];   // a dev event replaces the schedule while it runs
  else list = schedule(t).filter((r) => r.start <= t && r.end > t && !DEV.ended.has(r.key));
  ACT = { t: sec, v: VER, list }; return list;
}
export function upcoming(t = now(), hours = 36) { return schedule(t, t + hours * HOUR).filter((r) => r.end > t && !DEV.ended.has(r.key)); }
export function devStart(typeId, minutes, t = now()) {
  const type = BY_ID[typeId] || LIST[0]; if (!type) return null;
  const mins = minutes || type.minutes?.[0] || 30;
  DEV.run = makeRun(`dev.${t}.${type.id}`, type, t, t + mins * MIN, { dev: true }); bump(); tick(); return DEV.run;
}
export function devEnd(t = now()) {
  const n = activeAt(t).length; DEV.run = null; for (const r of schedule(t)) if (r.start <= t && r.end > t) DEV.ended.add(r.key); bump(); tick(); return n;
}
export const types = () => LIST;
export const settings = () => SET;

/* =============================== boosts ===============================
   Every function takes the land a thing happens in and returns 1 (or an
   empty change) when no event applies, so the game plays as before.   */
const applies = (r, land) => r.type.scope === 'park' || r.type.land === land;
export const activeFor = (land, t = now()) => activeAt(t).filter((r) => applies(r, land));
const prod = (land, k) => activeFor(land).reduce((m, r) => m * (r.type.effects?.[k] ?? 1), 1);
export const spawnRate = (land) => prod(land, 'spawnRate');
export const chestRate = (land) => prod(land, 'chestRate');
export const catchFactor = (land) => prod(land, 'catch');
export const xpFactor = (land) => prod(land, 'xp');
export const shinyFactor = (land) => prod(land, 'shiny');
export const extraWild = (land) => activeFor(land).reduce((s, r) => s + (r.type.effects?.extraWild || 0), 0);
const NO_MODS = { tier: () => 1, species: () => 1, shiny: 1, active: false };
/* spawn odds for one spawn in `land` from `pool` (that land's Unis).
   species(u): how much more likely this Uni is (types x species boost).
   tier(r): the rarity tier's weight change. It is the tier's own boost
   times the average species boost in that tier, so a Uni boosted x3 really
   turns up about 3 times as often, not just 3 times as often among its tier. */
export function spawnMods(land, pool = []) {
  const runs = activeFor(land); if (!runs.length) return NO_MODS;
  const spMult = (u) => runs.reduce((m, r) => { const e = r.type.effects || {}; const tm = Math.max(1, ...(u.types || []).map((t) => e.types?.[t] ?? 1)); const tmin = Math.min(1, ...(u.types || []).map((t) => e.types?.[t] ?? 1)); return m * (tm > 1 ? tm : tmin) * (e.species?.[u.id] ?? 1); }, 1);
  const rarMult = (k) => runs.reduce((m, r) => m * (r.type.effects?.rarity?.[k] ?? 1), 1);
  const cache = new Map(); const spm = (u) => { if (!cache.has(u.id)) cache.set(u.id, spMult(u)); return cache.get(u.id); };
  const tier = (k) => {
    let a = 0, b = 0; for (const u of pool) if (u.rarity === k) { const s = u.spawnWeight ?? 1; a += s * spm(u); b += s; }
    return rarMult(k) * (b > 0 ? a / b : 1);
  };
  return { tier, species: spm, shiny: runs.reduce((m, r) => m * (r.type.effects?.shiny ?? 1), 1), active: true };
}

/* ---------- chests ---------- */
/* a new chest in an event's land may be that event's special chest */
export function markChest(c, rnd = Math.random) {
  if (!c || c.ev) return c;
  for (const r of activeFor(c.land)) { const ch = r.type.effects?.chest; if (ch && rnd() < (ch.share ?? .3)) { c.ev = r.type.id; c.evRun = r.key; break; } }
  return c;
}
function withChestColours(land, ch, f) {   // ART.chest reads LANDS[land].chest: lend it the event colours for one drawing
  const L = lands()[land]; if (!L || !ch) return f();
  const old = L.chest; L.chest = { ...old, body: ch.body || old.body, trim: ch.trim || old.trim, glow: ch.glow || old.glow };
  try { return f(); } finally { L.chest = old; }
}
/* what this chest holds: { name, glow, loot, rolls, always, art, note, event } */
export function chestPlan(c, L = lands()[c.land]) {
  const T = c.ev && BY_ID[c.ev], ch = T?.effects?.chest || null, runs = activeFor(c.land);
  const lw = {}; for (const r of runs) for (const [k, v] of Object.entries(r.type.effects?.lootWeights || {})) lw[k] = (lw[k] ?? 1) * v;
  const wOf = (id) => (lw[id] ?? 1) * (lw['kind:' + items()[id]?.kind] ?? 1);
  const base = ch?.loot || L.chest.loot;
  const loot = Object.keys(lw).length ? base.map((x) => [x[0], x[1] * wOf(x[0]), x[2], x[3]]) : base;
  const always = [...((typeof TUNING !== 'undefined' && TUNING.chestAlways) || [])];
  const notes = [];
  for (const r of runs) {
    const e = r.type.effects || {};
    for (const x of e.chestExtra || []) always.push(x);
    if (e.chestExtra?.length || e.coinMult > 1 || Object.keys(e.lootWeights || {}).length) notes.push(r.type);
  }
  const art = typeof ART !== 'undefined' ? withChestColours(c.land, ch, () => ART.chest(c.land, 120, true)) : '';
  const evs = [...new Set([...(T ? [T] : []), ...notes])];
  const note = evs.map((e) => `<div class="evNote" style="--ec:${e.colour}">${icon(e.icon, 16)} ${esc(e.name)} bonus</div>`).join('');
  return { name: ch?.name || L.chest.name, glow: ch?.glow || L.chest.glow, loot, rolls: ch?.rolls || (typeof TUNING !== 'undefined' ? TUNING.chestRolls : [1, 2]), always, art, note, event: T || null };
}
/* after the loot is rolled: coin multipliers, and counting event chests for tasks */
export function afterChest(c, got) {
  const m = activeFor(c.land).reduce((x, r) => x * (r.type.effects?.coinMult ?? 1), 1);
  if (m !== 1) for (const id of Object.keys(got)) if (items()[id]?.kind === 'catch') got[id] = Math.ceil(got[id] * m);
  const s = X?.S?.(); if (c.ev && s?.events) {
    const run = activeAt().find((r) => r.id === c.ev), rec = s.events.runs[c.evRun] || (run && s.events.runs[run.key]);
    if (rec) rec.n.evChests = (rec.n.evChests || 0) + 1;
    s.events.chests = (s.events.chests || 0) + 1;
  }
  return got;
}

/* =============================== save & tasks ===============================
   S.events = { v: 1, runs: { runKey: { t: typeId, base: { stat: value }, n: { evChests }, done: { taskId: time } } },
                seen: { runKey: 1 }, joined: n, tasks: n, chests: n }           */
export function repair(s, t = now()) {
  const e = s.events = s.events && typeof s.events === 'object' ? s.events : {};
  e.v = 1; e.joined = +e.joined || 0; e.tasks = +e.tasks || 0; e.chests = +e.chests || 0;
  const keep = (k) => { const p = k.split('.'); if (p[0] === 'dev' || p[0] === 'fx') return +p[1] > t - 3 * DAY; return +p[0] >= dayOf(t) - 2; };
  const runs = {}; for (const [k, r] of Object.entries(e.runs && typeof e.runs === 'object' ? e.runs : {})) if (r && typeof r === 'object' && keep(k)) runs[k] = { t: r.t, base: r.base && typeof r.base === 'object' ? r.base : {}, n: r.n && typeof r.n === 'object' ? r.n : {}, done: r.done && typeof r.done === 'object' ? r.done : {} };
  e.runs = runs;
  const seen = {}; for (const k of Object.keys(e.seen && typeof e.seen === 'object' ? e.seen : {})) if (keep(k)) seen[k] = 1;
  e.seen = seen;
  return s;
}
export function statNow(stat, s) {
  const st = s.stats || {}, [k, arg = ''] = String(stat).split(':'), caught = s.caught || {}, SP = species();
  const sumCaught = (ok) => Object.entries(caught).reduce((n, [id, c]) => n + (SP[id] && ok(SP[id]) ? +c || 0 : 0), 0);
  switch (k) {
    case 'caught': case 'wins': case 'chests': case 'km': case 'shinies': case 'hatched': case 'battles': return +st[k] || 0;
    case 'caughtLand': return sumCaught((u) => u.land === arg);
    case 'caughtType': { const ts = arg.split('|'); return sumCaught((u) => (u.types || []).some((x) => ts.includes(x))); }
    case 'chestsLand': return +(st.chestsBy?.[arg]) || 0;
    default: return 0;
  }
}
function record(run, s) {
  let rec = s.events.runs[run.key];
  if (!rec) {
    rec = s.events.runs[run.key] = { t: run.id, base: {}, n: {}, done: {} };
    for (const task of run.type.tasks || []) if (task.stat !== 'evChests') rec.base[task.stat] = statNow(task.stat, s);
  }
  return rec;
}
export function taskProgress(run, task, s = X?.S?.()) {
  const rec = s?.events?.runs?.[run.key];
  const v = !rec ? 0 : task.stat === 'evChests' ? +rec.n.evChests || 0 : statNow(task.stat, s) - (rec.base[task.stat] ?? statNow(task.stat, s));
  const value = Math.max(0, Math.min(task.goal, task.stat === 'km' ? Math.floor(v * 100) / 100 : v));
  return { value, goal: task.goal, done: !!rec?.done?.[task.id] };
}
const rewardText = (rw) => Object.entries(rw || {}).filter(([id]) => items()[id]).map(([id, n]) => `${n} ${items()[id].name}`).join(' + ');
function checkTasks(run, s) {
  const rec = record(run, s); let changed = false;
  for (const task of run.type.tasks || []) {
    if (rec.done[task.id]) continue;
    const p = taskProgress(run, task, s); if (p.value < task.goal) continue;
    rec.done[task.id] = Date.now(); s.events.tasks++; changed = true;
    for (const [id, n] of Object.entries(task.reward || {})) if (items()[id]) s.items[id] = (s.items[id] || 0) + n;
    X?.toast?.(`${run.type.name} task done: ${task.desc}! ${rewardText(task.reward) ? 'You got ' + rewardText(task.reward) + '.' : ''}`, 3600);
  }
  return changed;
}

/* =============================== ticking =============================== */
let X = null, TIMER = null;
const SHOWN = new Map();   // runs announced in this session: key -> run
const ANNOUNCE = [];       // waiting for a quiet moment to celebrate
export function tick(t = now()) {
  const s = X?.S?.(); if (!X) return;
  const act = activeAt(t);
  let dirty = false;
  if (s) {
    if (!s.events) repair(s, t);
    for (const r of act) {
      const fresh = !s.events.runs[r.key]; record(r, s); if (fresh) dirty = true;
      if (!SHOWN.has(r.key)) { SHOWN.set(r.key, r); if (!s.events.seen[r.key]) { s.events.seen[r.key] = 1; s.events.joined++; dirty = true; } ANNOUNCE.push({ run: r, at: t }); }
      if (checkTasks(r, s)) dirty = true;
    }
  }
  for (const [k, r] of SHOWN) if (!act.includes(r) && !act.some((a) => a.key === k)) { SHOWN.delete(k); if (r.end <= t + 1500 || r.dev) X.toast?.(`${r.type.name} has ended.`, 2600); }
  while (ANNOUNCE.length && (X.idle?.() !== false || t - ANNOUNCE[0].at > 60000)) { const a = ANNOUNCE.shift(); if (a.run.end > t) celebrate(a.run, t); }
  if (dirty) X.save?.();
  drawChip(act, t);
  if (typeof document !== 'undefined') document.querySelectorAll('[data-evcd]').forEach((el) => { el.textContent = left(+el.dataset.evcd - t); });
}

/* =============================== UI =============================== */
const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtUTC = (ms) => new Date(ms).toISOString().slice(11, 16) + ' UTC';
export function left(ms) {
  ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
const until = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`; };
const landName = (l) => lands()[l]?.name || l;

const ICON = {
  moon: '<path d="M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z"/>',
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"/>',
  flag: '<path d="M5 2v20h2v-8h11l-2-4 2-4H7V2z"/>',
  wave: '<path d="M2 15c3-4 5-4 8 0s5 4 8 0 3-3 4-2v6c-1-1-2-1-4 2s-5 3-8 0-5-4-8 0z"/>',
  rune: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 5l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z"/>',
  feather: '<path d="M20 3C10 4 5 10 4 20l2 1c1-4 3-7 6-9-2 3-3 5-3 8 7-2 11-9 11-17z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" fill="none" stroke="#0003" stroke-width="2"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  star: '<path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/>',
  laurel: '<path d="M12 21c-5-2-8-7-7-14 2 4 4 6 7 7 3-1 5-3 7-7 1 7-2 12-7 14z"/>',
};
export function icon(name, size = 20, colour = 'currentColor') {
  return `<svg class="evIcon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${colour}" aria-hidden="true">${ICON[name] || ICON.star}</svg>`;
}
const CSS = `
#evChip{background:linear-gradient(135deg,var(--ec),color-mix(in srgb,var(--ec) 55%,#000));color:#fff;padding:5px 12px 5px 8px;font-size:13px;gap:6px;animation:evPulse 2s ease-in-out infinite;text-shadow:0 1px 0 #0006;max-width:62vw}
#evChip.next{background:var(--panel);color:var(--txt);animation:none;text-shadow:none;opacity:.92}
#evChip b{font-variant-numeric:tabular-nums}
#evChip .evName{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@keyframes evPulse{50%{box-shadow:0 3px 0 var(--line),0 0 14px 2px color-mix(in srgb,var(--ec) 70%,transparent)}}
#evTint{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 1.5s;background:radial-gradient(ellipse at 50% -10%,var(--et,#000) 0%,transparent 70%)}
#evTint.on{opacity:.38}
.evCard{border-radius:16px;padding:12px;margin-bottom:10px;color:#fff;background:linear-gradient(135deg,var(--ec),color-mix(in srgb,var(--ec) 45%,#000));border:2.5px solid var(--line)}
.evCard h3{margin:0;font-size:20px;display:flex;gap:8px;align-items:center}
.evCard p{margin:6px 0;opacity:.95}
.evCard ul{margin:6px 0 4px;padding-left:20px}
.evCard .evMeta{font-size:13px;opacity:.9}
.evTask{background:#0003;border-radius:10px;padding:6px 8px;margin-top:6px;font-size:14px}
.evTask .bar{background:#fff3}.evTask .bar i{display:block;height:100%;background:#fff}
.evRow{--ec:#888}.evRow .evDot{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--ec);color:#fff;flex:none;border:2px solid var(--line)}
.evRow.live{border-color:var(--ec);box-shadow:0 0 0 2px var(--ec) inset}
.evNote{display:inline-flex;gap:6px;align-items:center;background:var(--ec);color:#fff;border-radius:999px;padding:3px 10px;margin:2px;font-size:13px;font-weight:600}
#evConfetti{position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden}
#evConfetti i{position:absolute;top:-20px;width:9px;height:14px;border-radius:2px;animation:evFall 2.4s ease-in forwards}
@keyframes evFall{to{transform:translateY(105vh) rotate(720deg);opacity:.6}}
#evBanner{position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:61;pointer-events:none;text-align:center;color:#fff;background:linear-gradient(135deg,var(--ec),color-mix(in srgb,var(--ec) 45%,#000));border:3px solid var(--line);border-radius:20px;padding:14px 22px;box-shadow:0 6px 0 var(--line);animation:evIn 3.2s ease-out forwards;min-width:240px}
#evBanner .k{font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.9}#evBanner .n{font-size:24px;font-weight:700;display:flex;gap:8px;align-items:center;justify-content:center}
@keyframes evIn{0%{transform:translateX(-50%) scale(.6);opacity:0}12%{transform:translateX(-50%) scale(1.05);opacity:1}80%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-20px)}}
`;
function ensureDom() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('evStyle')) { const st = document.createElement('style'); st.id = 'evStyle'; st.textContent = CSS; document.head.appendChild(st); }
  if (!document.getElementById('evChip')) {
    const host = document.querySelector('#hud .right') || document.getElementById('hud'); if (!host) return;
    const chip = document.createElement('button'); chip.className = 'chip hidden'; chip.id = 'evChip'; chip.type = 'button';
    chip.onclick = (e) => { e.stopPropagation(); openEvents(); };
    host.appendChild(chip);
  }
  if (!document.getElementById('evTint')) {
    const map = document.getElementById('mapHost'); if (map) { const d = document.createElement('div'); d.id = 'evTint'; map.after(d); }
  }
}
function drawChip(act, t) {
  if (typeof document === 'undefined') return;
  const chip = document.getElementById('evChip'); if (!chip) return;
  const s = X?.S?.(); if (!s) { chip.classList.add('hidden'); return; }
  const r = act[0];
  if (r) {
    chip.className = 'chip'; chip.style.setProperty('--ec', r.type.colour || '#888');
    const html = `${icon(r.type.icon, 18, '#fff')}<span class="evName">${esc(r.type.name)}</span><b>${left(r.end - t)}</b>`;
    if (chip.dataset.k !== r.key) { chip.innerHTML = html; chip.dataset.k = r.key; } else chip.querySelector('b').textContent = left(r.end - t);
    chip.title = `${r.type.name} in ${landName(r.type.land)}: tap for details`;
  } else {
    const n = upcoming(t, 30)[0];
    if (!n) { chip.classList.add('hidden'); chip.dataset.k = ''; return; }
    chip.className = 'chip next'; chip.style.setProperty('--ec', n.type.colour || '#888');
    const html = `${icon(n.type.icon, 16, n.type.colour)}<span class="evName">Next: ${esc(n.type.name)} ${fmtTime(n.start)}</span>`;
    if (chip.dataset.k !== 'n' + n.key) { chip.innerHTML = html; chip.dataset.k = 'n' + n.key; }
    chip.title = `Next event in ${until(n.start - t)}: tap for the schedule`;
  }
}

/* what an event changes, in words */
export function describe(type) {
  const e = type.effects || {}, out = [], SP = species(), TY = typeof TYPES !== 'undefined' ? TYPES : {};
  const x = (v) => `${Math.round(v * 100) / 100}x`;
  if (e.types) out.push(`More ${Object.keys(e.types).map((k) => TY[k]?.label || k).join(' and ')} Unis`);
  if (e.species) out.push(`Featured: ${Object.keys(e.species).map((id) => SP[id]?.name || id).join(', ')}`);
  if (e.rarity) out.push(`${Object.keys(e.rarity).map((k) => (typeof RARITY !== 'undefined' && RARITY[k]?.label) || k).join(', ')} Unis turn up more often`);
  if (e.spawnRate > 1) out.push(`Wild Unis appear ${x(e.spawnRate)} as often`);
  if (e.extraWild) out.push(`Up to ${e.extraWild} more Unis on the map`);
  if (e.shiny > 1) out.push(`Shiny odds 1 in ${Math.round((typeof SHINY !== 'undefined' ? SHINY.odds : 4096) / e.shiny)} (normally 1 in ${typeof SHINY !== 'undefined' ? SHINY.odds : 4096})`);
  if (e.catch > 1) out.push(`Catching is ${Math.round((e.catch - 1) * 100)}% easier`);
  if (e.xp > 1) out.push(`+${Math.round((e.xp - 1) * 100)}% XP from battles and catches`);
  if (e.chestRate > 1) out.push(`Chests appear ${x(e.chestRate)} as often`);
  if (e.coinMult > 1) out.push(`Chests hold ${x(e.coinMult)} the coins`);
  if (e.chestExtra?.length) out.push(`Every chest has extra ${e.chestExtra.map(([id]) => items()[id]?.name || id).join(' and ')}`);
  if (e.lootWeights) out.push(...Object.entries(e.lootWeights).map(([k, v]) => `${k.startsWith('kind:') ? ({ teach: 'Scrolls', catch: 'Coins', heal: 'Healing items' }[k.slice(5)] || k.slice(5)) : items()[k]?.name || k} turn up ${x(v)} as often in chests`));
  if (e.chest) out.push(`Special chest: ${e.chest.name}`);
  return out;
}
function card(r, t) {
  const T = r.type, here = X?.land?.() === T.land || T.scope === 'park', live = r.start <= t && r.end > t;
  const tasks = (T.tasks || []).map((task) => {
    const p = taskProgress(r, task);
    return `<div class="evTask">${p.done ? '✓ ' : ''}${esc(task.desc)} <span style="opacity:.85">· ${rewardText(task.reward)}</span>${live ? `<div class="bar"><i style="width:${Math.min(100, p.value / p.goal * 100)}%"></i></div><div style="font-size:12px;opacity:.85">${p.value} / ${p.goal}</div>` : ''}</div>`;
  }).join('');
  return `<div class="evCard" style="--ec:${T.colour}"><h3>${icon(T.icon, 24, '#fff')} ${esc(T.name)}</h3>
    <div class="evMeta">${live ? `Ends in <b data-evcd="${r.end}">${left(r.end - t)}</b> (at ${fmtTime(r.end)})` : `Starts ${fmtTime(r.start)} · in ${until(r.start - t)} · ${Math.round((r.end - r.start) / MIN)} min`} · ${T.scope === 'park' ? 'Everywhere in the park' : `In ${esc(landName(T.land))}`}${here && live ? ' · <b>you\'re here!</b>' : ''}${r.dev ? ' · dev test' : ''}</div>
    <p>${esc(T.desc)}</p><ul>${describe(T).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
    ${tasks ? `<div style="font-weight:600;margin-top:6px">Event tasks${live ? '' : ' (count while it runs)'}</div>${tasks}` : ''}
    ${live && !here ? `<p class="evMeta">Head to ${esc(landName(T.land))} to join in.</p>` : ''}</div>`;
}
export function openEvents() {
  if (!X?.openSheet) return;
  const t = now(), act = activeAt(t), next = upcoming(t, 36).filter((r) => !act.includes(r));
  const day = (ms) => { const d = new Date(ms), n = new Date(t); const same = (a, b) => a.toDateString() === b.toDateString(); return same(d, n) ? 'Today' : same(d, new Date(t + DAY)) ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'long' }); };
  const rows = next.map((r, i) => `<button class="row evRow" data-ev="${i}" style="--ec:${r.type.colour}"><div class="evDot">${icon(r.type.icon, 18, '#fff')}</div><div class="info"><div class="name">${esc(r.type.name)}</div><div class="sub">${day(r.start)} ${fmtTime(r.start)}–${fmtTime(r.end)} · ${esc(landName(r.type.land))} · in ${until(r.start - t)}</div></div></button>`).join('');
  const s = X.S?.();
  const body = X.openSheet('Events', `${act.length ? act.map((r) => card(r, t)).join('') : '<p class="note">No event right now.</p>'}
    <h4>Coming up</h4>${rows || '<p class="note">Nothing scheduled in the next day and a half.</p>'}
    <p class="note">Events happen a few times a day, at the same moment for every player. Times are shown in your phone's time.${s?.events ? ` You've joined ${s.events.joined} event${s.events.joined === 1 ? '' : 's'} and finished ${s.events.tasks} event task${s.events.tasks === 1 ? '' : 's'}.` : ''}</p>`);
  body.querySelectorAll('[data-ev]').forEach((b) => b.onclick = () => { const r = next[+b.dataset.ev]; X.modal?.(r.type.name, '', [{ label: 'Close', value: 0 }], card(r, now())); });
}
export function menuRow(t = now()) {
  const a = activeAt(t)[0], n = upcoming(t, 36).find((r) => r.start > t);
  const r = a || n, col = r?.type.colour || '#888';
  const sub = a ? `Live now: ${esc(a.type.name)} in ${esc(landName(a.type.land))} · ${until(a.end - t)} left` : n ? `Next: ${esc(n.type.name)} at ${fmtTime(n.start)} (in ${until(n.start - t)})` : 'No events scheduled';
  return `<button class="row evRow ${a ? 'live' : ''}" id="goEvents" style="--ec:${col}"><div class="evDot">${icon(r?.type.icon || 'star', 18, '#fff')}</div><div class="info"><div class="name">Events</div><div class="sub">${sub}</div></div></button>`;
}
function celebrate(r, t) {
  if (typeof document === 'undefined') return;
  const T = r.type;
  X?.toast?.(`${T.name} has started in ${landName(T.land)}! ${until(r.end - t)} left.`, 3600);
  if (X?.idle?.() === false) return;   // in a battle or a menu: the toast is enough
  document.getElementById('evBanner')?.remove(); document.getElementById('evConfetti')?.remove();
  const b = document.createElement('div'); b.id = 'evBanner'; b.style.setProperty('--ec', T.colour);
  b.innerHTML = `<div class="k">Event started</div><div class="n">${icon(T.icon, 26, '#fff')} ${esc(T.name)}</div><div class="k" style="text-transform:none;letter-spacing:0">${esc(landName(T.land))} · ${until(r.end - t)}</div>`;
  const c = document.createElement('div'); c.id = 'evConfetti';
  const cols = [T.colour, '#ffffff', '#ffd84a', T.tint || T.colour];
  for (let i = 0; i < 36; i++) { const p = document.createElement('i'); p.style.left = `${(i * 37) % 100}%`; p.style.background = cols[i % cols.length]; p.style.animationDelay = `${(i % 9) * 0.08}s`; p.style.animationDuration = `${2 + (i % 5) * 0.25}s`; c.appendChild(p); }
  document.body.append(c, b);
  setTimeout(() => { b.remove(); c.remove(); }, 3600);
  X?.burst?.(T.colour);
}

/* =============================== map look ===============================
   Called every map frame with the WorldView: tints the fog, runs a light
   particle field around the camera target, and dresses event chests.  */
const FIELD = { pts: null, n: 0, max: 120, kind: '', vel: null, off: null, key: '' };
const tmpC = new THREE.Color(), tintC = new THREE.Color();
export function worldFrame(view, dt, land) {
  if (!view?.scene) return;
  const r = activeFor(land)[0], T = r?.type;
  // fog + CSS tint
  const fog = view.scene.fog;
  if (fog) {
    if (!fog._evBase) fog._evBase = fog.color.clone();
    tmpC.copy(fog._evBase); if (T?.tint) tmpC.lerp(tintC.set(T.tint), .35);
    fog.color.lerp(tmpC, Math.min(1, dt * 2));
  }
  if (typeof document !== 'undefined') { const el = document.getElementById('evTint'); if (el) { el.classList.toggle('on', !!T); if (T) el.style.setProperty('--et', T.tint || T.colour); } }
  // particles
  const P = T?.particles;
  if (P && !FIELD.pts) makeField(view.scene);
  if (FIELD.pts) {
    FIELD.pts.visible = !!P;
    if (P) {
      if (FIELD.key !== T.id) { FIELD.key = T.id; FIELD.kind = P.kind || 'fall'; FIELD.n = Math.min(FIELD.max, P.count || 80); FIELD.pts.material.color.set(P.colour || T.colour); FIELD.pts.geometry.setDrawRange(0, FIELD.n); seedField(); }
      stepField(dt, view.target || { x: 0, z: 0 });
    }
    if (FIELD.pts.parent !== view.scene) view.scene.add(FIELD.pts);
  }
  // event chests: event colours, a bigger glow and a ring
  if (view.objs) for (const [k, o] of view.objs) if (k && typeof k === 'object' && k.ev && !o.evDressed) dressChest(o, k);
}
function makeField(scene) {
  const g = new THREE.BufferGeometry(); FIELD.pos = new Float32Array(FIELD.max * 3); FIELD.vel = new Float32Array(FIELD.max * 3);
  g.setAttribute('position', new THREE.BufferAttribute(FIELD.pos, 3));
  FIELD.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .55, map: sparkTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' }));
  FIELD.pts.frustumCulled = false; FIELD.pts.renderOrder = 5; scene.add(FIELD.pts);
}
const FR = 34, FH = 26;   // particle box: +/- FR around the camera target, FH high (3D units)
function seedField() {
  for (let i = 0; i < FIELD.max; i++) {
    FIELD.pos[i * 3] = (Math.random() * 2 - 1) * FR; FIELD.pos[i * 3 + 1] = Math.random() * FH; FIELD.pos[i * 3 + 2] = (Math.random() * 2 - 1) * FR;
    const k = FIELD.kind, sp = .6 + Math.random() * .8;
    FIELD.vel[i * 3] = (Math.random() - .5) * (k === 'drift' ? 1.2 : .5);
    FIELD.vel[i * 3 + 1] = k === 'fall' ? -4 * sp : k === 'rise' ? 2.2 * sp : (Math.random() - .3) * .8;
    FIELD.vel[i * 3 + 2] = (Math.random() - .5) * (k === 'drift' ? 1.2 : .5);
  }
}
function stepField(dt, target) {
  const p = FIELD.pos, v = FIELD.vel, t = performance.now() / 1000;
  for (let i = 0; i < FIELD.n; i++) {
    const j = i * 3;
    p[j] += (v[j] + Math.sin(t + i) * .3) * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
    if (p[j + 1] < 0) p[j + 1] += FH; else if (p[j + 1] > FH) p[j + 1] -= FH;
    if (p[j] > FR) p[j] -= 2 * FR; else if (p[j] < -FR) p[j] += 2 * FR;
    if (p[j + 2] > FR) p[j + 2] -= 2 * FR; else if (p[j + 2] < -FR) p[j + 2] += 2 * FR;
  }
  FIELD.pts.position.set(target.x, 0, target.z);
  FIELD.pts.geometry.attributes.position.needsUpdate = true;
}
function dressChest(o, c) {
  o.evDressed = true;
  const T = BY_ID[c.ev], ch = T?.effects?.chest, L = lands()[c.land]; if (!ch || !L) return;
  try {
    const model = chestModel(c.land, { ...L, chest: { ...L.chest, body: ch.body, trim: ch.trim, glow: ch.glow } }, 'ev_' + T.id);
    if (o.model) { model.position.copy(o.model.position); model.rotation.copy(o.model.rotation); o.root.remove(o.model); disposeTree(o.model); }
    o.root.add(model); o.model = model;
    if (o.glow) { o.glow.material.color.set(ch.glow); o.glow.scale.set(5.5, 5.5, 1); }
    const halo = glowSprite(T.colour, 3.2); halo.position.y = 2.4; o.root.add(halo);
    const ring = ringMesh(T.colour, 1.7, .2); o.root.add(ring);
  } catch (e) { console.warn('[events] chest look', e); }
}

/* =============================== dev tools & checks =============================== */
export function devHtml(t = now()) {
  const a = activeAt(t)[0];
  return `<h4>Events</h4><p class="note">${a ? `Now: ${esc(a.type.name)} in ${esc(landName(a.type.land))}, ends ${fmtTime(a.end)}${a.dev ? ' (dev test, this phone only)' : ''}.` : 'No event right now.'} Seed "${esc(SET.seed)}". Start and end only change this phone.</p>
    <div class="field"><select id="evType" style="flex:1;min-height:46px;border-radius:12px;font-size:15px">${LIST.map((e) => `<option value="${e.id}">${esc(landName(e.land))}: ${esc(e.name)}</option>`).join('')}</select><label style="display:flex;align-items:center;gap:6px"><input id="evMins" type="number" min="1" max="600" value="30" style="width:70px"> min</label></div>
    <div class="btns"><button class="btn primary" id="evStart">Start an event now</button><button class="btn" id="evEnd">End event</button><button class="btn" id="evSched">Show today's schedule</button></div>
    <div id="evOut" class="diag hidden"></div>`;
}
export function scheduleLines(t = now()) {
  const d = dayOf(t), lines = [];
  for (const dd of [d, d + 1]) for (const r of daySchedule(dd)) lines.push(`${fmtTime(r.start)}–${fmtTime(r.end)} (${fmtUTC(r.start)}) ${r.type.name} · ${landName(r.type.land)}${r.end <= t ? ' · over' : r.start <= t ? ' · live' : ''}${dd !== d ? ' · next day' : ''}`);
  return lines;
}
export function devWire(body, refresh) {
  const $ = (s) => body.querySelector(s); if (!$('#evStart')) return;
  $('#evStart').onclick = () => { const r = devStart($('#evType').value, Math.max(1, +$('#evMins').value || 30)); X?.toast?.(`Started ${r.type.name} on this phone`); refresh?.(); };
  $('#evEnd').onclick = () => { const n = devEnd(); X?.toast?.(n ? 'Event ended on this phone' : 'No event was running'); refresh?.(); };
  $('#evSched').onclick = () => { const out = $('#evOut'); out.classList.remove('hidden'); out.innerHTML = scheduleLines().map((l) => `<div>${esc(l)}</div>`).join('') || '<div>No events scheduled</div>'; };
}
export function diagRows(t = now()) {
  const a = activeAt(t)[0];
  return { 'Events clock': new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', 'Event now': a ? `${a.type.name} (${landName(a.type.land)}) until ${fmtTime(a.end)}${a.dev ? ', dev test' : ''}` : 'none',
    'Events today': daySchedule(dayOf(t)).map((r) => `${fmtTime(r.start)} ${r.type.name}`).join(', ') || 'none', 'Events seed': SET.seed };
}

/* =============================== start =============================== */
/* ctx: { S(), save(), toast(), modal(), openSheet(), closeSheet(), idle(), land(), burst(colour) } */
export function init(ctx) {
  X = ctx; ensureDom();
  if (!TIMER) TIMER = setInterval(() => { try { tick(); } catch (e) { console.warn('[events]', e); } }, 1000);
  tick();
}
