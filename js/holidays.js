/* =====================================================================
   Uni-mons — HOLIDAY EVENTS                     (guide: docs/HOLIDAYS.md)
   Data lives in js/holidays-data.js: dates, seasonal Unis, gifts, tasks
   and outfits. This module works out:
     · when each holiday runs (fixed dates, Easter, Thanksgiving, Lunar
       New Year), at the same moment for every player, with no server
     · which wild Unis are holiday Unis (wildPick) and which outfit piece
       a gift holds (giftPiece)
     · the pictures: the gift box (drawing and 3D) and the map badge
     · the words the other screens use (when a holiday is, how to get it)
     · the preview for dev tools (this phone only)
   js/events.js shows a running holiday next to the short land events:
   chip, sheet, tasks, snow on the map, dev tools.
   ===================================================================== */
import * as THREE from 'three';

const SET = Object.assign({ on: true, timeZone: 'America/New_York', parkShare: {}, outsideShare: .2, outsideWeights: {}, outsideOwnLand: 2, keepTiers: [], giftShare: .4, pieceChance: .5, piecePity: 2, sameLandPiece: 3, breedOnlyDuring: true, firstDay: '2026-12-15', secretUntilStart: true, marker: true },
  typeof HOLIDAY_SETTINGS !== 'undefined' ? HOLIDAY_SETTINGS : {});
export const LIST = typeof HOLIDAYS !== 'undefined' ? HOLIDAYS : [];
const UNI = typeof HOLIDAY_UNIS !== 'undefined' ? HOLIDAY_UNIS : [];
const LUNAR = typeof LUNAR_NEW_YEAR !== 'undefined' ? LUNAR_NEW_YEAR : {};
const HOUR = 3600000, DAY = 86400000;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const warn = (id, m) => console.warn('[holidays]', id, m);

/* =============================== the dates ===============================
   A calendar day is { y, m, d } (m 1-12). A holiday starts at midnight of
   its first day and ends at midnight after its last day, in SET.timeZone. */
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const monthDays = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const addDays = (c, n) => { const t = new Date(Date.UTC(c.y, c.m - 1, c.d + n)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
const mmdd = (s, y) => { const [m, d] = String(s).split('-').map(Number); return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y, m, d: Math.min(d, monthDays(y, m)) } : null; };
export function easter(y) {   // the usual (Western) Easter Sunday
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return { y, m: Math.floor(n / 31), d: n % 31 + 1 };
}
export function thanksgiving(y) { const wd = new Date(Date.UTC(y, 10, 1)).getUTCDay(); return { y, m: 11, d: 1 + (4 - wd + 7) % 7 + 21 }; }   // 4th Thursday of November (US)
const ANCHOR = { easter, thanksgiving, lunar: (y) => (LUNAR[y] ? mmdd(LUNAR[y], y) : null) };
/* how far the time zone is from UTC at a moment (ms); falls back to US Eastern winter time */
let FMT = null;
function zoneOffset(t) {
  try {
    FMT = FMT || new Intl.DateTimeFormat('en-US', { timeZone: SET.timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const p = {}; for (const x of FMT.formatToParts(new Date(t))) p[x.type] = +x.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(t / 1000) * 1000;
  } catch (e) { return -5 * HOUR; }
}
export function midnight(c) { const g = Date.UTC(c.y, c.m - 1, c.d); let t = g - zoneOffset(g); t = g - zoneOffset(t); return t; }   // twice: right around clock changes too
/* first and last day of holiday H in the year it starts, or null (no date known) */
export function daysOf(H, y) {
  if (H.around) { const a = ANCHOR[H.around]?.(y); return a ? { from: addDays(a, -(H.before || 0)), to: addDays(a, H.after || 0) } : null; }
  const from = mmdd(H.from, y); let to = mmdd(H.to || H.from, y); if (!from || !to) return null;
  if (to.m < from.m || (to.m === from.m && to.d < from.d)) to = mmdd(H.to, y + 1);   // past New Year's Eve
  return { from, to };
}

/* ---------- a holiday as an event for js/events.js ---------- */
const own = (stat, id) => (stat === 'caughtHoliday' || stat === 'linesHoliday' ? stat + ':' + id : stat);
const TYPES_ = Object.fromEntries(LIST.map((H) => [H.id, { ...H, holiday: true, scope: 'park', effects: { ...(H.effects || {}), chest: H.chest ? { share: SET.giftShare, ...H.chest } : undefined }, tasks: (H.tasks || []).map((t) => ({ ...t, stat: own(t.stat, H.id) })) }]));
export const typeOf = (id) => TYPES_[id] || null;
const YEARS = new Map();
function yearRuns(y) {
  if (YEARS.has(y)) return YEARS.get(y);
  const out = [];
  for (const H of LIST) { const d = daysOf(H, y); if (!d) continue; out.push({ key: `hol.${H.id}.${y}`, id: H.id, type: TYPES_[H.id], start: midnight(d.from), end: midnight(addDays(d.to, 1)), holiday: true }); }
  out.sort((a, b) => a.start - b.start); YEARS.set(y, out); return out;
}
/* ---------- dev preview: one holiday on this phone only ---------- */
const DEV = { run: null, off: false };
try { const p = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('epic-holiday'); if (p && TYPES_[p]) preview(p); } catch (e) { }
export function preview(id, t = Date.now()) {   // id: a holiday, 'off' = no holiday at all, null = back to the calendar
  DEV.off = id === 'off'; DEV.run = TYPES_[id] ? { key: `hol.${id}.dev`, id, type: TYPES_[id], start: t - DAY, end: t + 7 * DAY, holiday: true, dev: true } : null;
  try { if (id) sessionStorage.setItem('epic-holiday', id); else sessionStorage.removeItem('epic-holiday'); } catch (e) { }
}
export const previewing = () => (DEV.run ? DEV.run.id : DEV.off ? 'off' : null);
/* every holiday run that overlaps [from, to) */
export function runs(from, to = from + 1) {
  if (SET.on === false || DEV.off) return [];
  if (DEV.run) return DEV.run.end > from && DEV.run.start < to ? [DEV.run] : [];
  const out = []; for (let y = new Date(from).getUTCFullYear() - 1; y <= new Date(to).getUTCFullYear() + 1; y++) for (const r of yearRuns(y)) if (r.end > from && r.start < to) out.push(r);
  return out;
}
let AT = { k: null, list: [] };
export function activeAt(t) { const k = Math.floor(t / 1000) + '|' + previewing(); if (AT.k !== k) AT = { k, list: runs(t).filter((r) => r.start <= t && r.end > t) }; return AT.list; }
export const isOn = (id, t) => activeAt(t).some((r) => r.id === id);
/* the next time holiday `id` runs (or the run that is on now) */
export function nextRun(id, t) { for (let y = new Date(t).getUTCFullYear() - 1, n = 0; n < 6; n++, y++) for (const r of yearRuns(y)) if (r.id === id && r.end > t) return r; return null; }
export function upcoming(t, days = 370) { return LIST.map((H) => nextRun(H.id, t)).filter((r) => r && r.start > t && r.start < t + days * DAY).sort((a, b) => a.start - b.start); }

/* has this holiday ever started? Before that its Unis and outfit pieces stay a surprise (HOLIDAY_SETTINGS.secretUntilStart) */
const DEBUT = Date.parse(SET.firstDay + 'T00:00:00Z') || 0;
export function revealed(id, t) {
  if (SET.secretUntilStart === false || DEV.run?.id === id) return true;
  for (let y = new Date(DEBUT).getUTCFullYear(); y <= new Date(t).getUTCFullYear(); y++) for (const r of yearRuns(y)) if (r.id === id && r.start <= t && r.end > DEBUT) return true;
  return false;
}

/* ---------- words ---------- */
const dayText = (ms, year) => { try { return new Date(ms).toLocaleDateString([], { month: 'long', day: 'numeric', timeZone: SET.timeZone, ...(year ? { year: 'numeric' } : {}) }); } catch (e) { return new Date(ms - 5 * HOUR).toUTCString().slice(5, 11); } };
export const spanText = (r) => `${dayText(r.start)} to ${dayText(r.end - HOUR)}`;   // "December 15 to December 30"
export const nameOf = (id) => TYPES_[id]?.name || 'a holiday event';
/* "on now, until December 30" / "back December 15" */
export function whenText(id, t) { const r = nextRun(id, t); if (isOn(id, t)) { const a = activeAt(t).find((x) => x.id === id); return `on now, until ${dayText(a.end - HOUR)}`; } return r ? `next: ${spanText(r)}` : 'its next date isn\'t set yet'; }
export const hintText = (sp, t) => `Only during the ${nameOf(sp.holiday)} (${whenText(sp.holiday, t)})`;
export const unlockText = (it, t) => { const H = it.unlock.holiday, name = nameOf(H); return it.unlock.how === 'task' && it.unlock.task ? `${name} task: ${it.unlock.task} (${whenText(H, t)})` : `In the gifts of the ${name} (${whenText(H, t)})`; };
/* a holiday Uni breeds only while its event runs (HOLIDAY_SETTINGS.breedOnlyDuring) */
export const breedBlock = (sp, t) => (sp?.holiday && SET.breedOnlyDuring !== false && !isOn(sp.holiday, t) ? `Breeds only during the ${nameOf(sp.holiday)}` : '');

/* =============================== the wild ===============================
   Called after a normal spawn was rolled (same seed on every phone): may
   turn it into a holiday Uni. park: the land's own holiday Uni, in its
   land. Outside the park: any of them, the land you stand in likelier.  */
const UNIS_OF = {}; for (const u of UNI) (UNIS_OF[u.holiday] = UNIS_OF[u.holiday] || []).push(u);
export const unisOf = (id) => UNIS_OF[id] || [];
export function wildPick(land, t, { park, tier, only, rnd = Math.random } = {}) {   // only: a further rule, e.g. what an amulet calls
  if (tier && (SET.keepTiers || []).includes(tier)) return null;   // a legendary stays a legendary
  for (const r of activeAt(t)) {
    const list = unisOf(r.id).filter((u) => !only || only(u)); if (!list.length) continue;
    if (park) { const mine = list.filter((u) => u.land === land); if (!mine.length) continue; const u = mine[Math.floor(rnd() * mine.length)]; if (rnd() < (SET.parkShare?.[u.rarity] ?? .15)) return u; continue; }
    if (rnd() >= SET.outsideShare) continue;
    const w = list.map((u) => (SET.outsideWeights?.[u.rarity] ?? 1) * (u.land === land ? SET.outsideOwnLand : 1)); let x = rnd() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) { x -= w[i]; if (x < 0) return list[i]; } return list[list.length - 1];
  }
  return null;
}

/* =============================== gifts ===============================
   rec: the holiday's part of the save, for the "none so far" counter.   */
export function giftPiece(id, land, rec, owns, rnd = Math.random) {
  const pool = (TYPES_[id]?.outfits || []).filter((o) => o.from === 'gift' && !owns(o.id)); if (!pool.length) return null;
  if (rnd() >= SET.pieceChance && (rec.pity || 0) + 1 < SET.piecePity + 1) { rec.pity = (rec.pity || 0) + 1; return null; }
  rec.pity = 0;
  const w = pool.map((o) => (o.land === land ? SET.sameLandPiece : 1)); let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x < 0) return pool[i].id; } return pool[pool.length - 1].id;
}
/* the gift as a drawing (opened chest pop-up) */
export function giftSvg(ch, size = 120) {
  const b = ch.body, t = ch.trim, k = '#1e1a24';
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="${ch.glow}" opacity=".45"/><g stroke="${k}" stroke-width="3" stroke-linejoin="round">
    <rect x="24" y="56" width="72" height="48" rx="5" fill="${b}"/><rect x="52" y="56" width="16" height="48" fill="${t}"/><g transform="rotate(-9 60 48)"><rect x="18" y="38" width="84" height="18" rx="5" fill="${b}"/><rect x="51" y="38" width="18" height="18" fill="${t}"/>
    <path d="M60 38C40 12 22 24 34 36c6 5 18 4 26 2zM60 38c20-26 38-14 26-2-6 5-18 4-26 2z" fill="${t}"/><circle cx="60" cy="36" r="6" fill="${t}"/></g></g>
    <g fill="#fff">${[[22, 30], [98, 26], [104, 60], [14, 66], [60, 10]].map(([x, y]) => `<path d="M${x} ${y - 6}l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>`).join('')}</g></svg>`;
}
/* the gift on the map (about the size of a chest) */
export function giftModel(ch, { toonMat, outlineMat }) {
  const g = new THREE.Group(), lid = new THREE.Group(), body = toonMat({ color: ch.body }), trim = toonMat({ color: ch.trim }), ink = outlineMat(.03);
  const put = (to, geo, mat, x, y, z, line = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); if (line) { const o = new THREE.Mesh(geo, ink); o.position.copy(m.position); to.add(o); } return m; };
  put(g, new THREE.BoxGeometry(1.4, 1, 1.4), body, 0, .5, 0); put(g, new THREE.BoxGeometry(.3, 1.01, 1.44), trim, 0, .5, 0, false); put(g, new THREE.BoxGeometry(1.44, 1.01, .3), trim, 0, .5, 0, false);
  put(lid, new THREE.BoxGeometry(1.56, .32, 1.56), body, 0, .16, 0); put(lid, new THREE.BoxGeometry(.32, .34, 1.6), trim, 0, .16, 0, false); put(lid, new THREE.BoxGeometry(1.6, .34, .32), trim, 0, .16, 0, false);
  for (const s of [-1, 1]) for (const q of [0, Math.PI / 2]) { const t = new THREE.TorusGeometry(.24, .075, 6, 14); const m = new THREE.Mesh(t, trim), h = new THREE.Group(); m.scale.set(1.25, .8, 1.3); m.position.set(s * .27, .5, 0); m.rotation.z = s * .5; h.rotation.y = q; h.add(m); lid.add(h); }
  put(lid, new THREE.SphereGeometry(.13, 10, 8), trim, 0, .45, 0);
  lid.position.y = 1; g.add(lid); g.userData = { lid }; return g;
}
/* the little badge over a holiday Uni on the map */
const BADGES = {};
export function badge(id, iconPath) {
  if (SET.marker === false || typeof document === 'undefined') return null;
  const T = TYPES_[id]; if (!T) return null;
  if (!BADGES[id]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d'); if (!x) return null;
    x.beginPath(); x.arc(48, 48, 40, 0, Math.PI * 2); x.fillStyle = T.colour; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
    try { const p = new Path2D(iconPath); x.translate(22, 22); x.scale(52 / 24, 52 / 24); x.fillStyle = '#fff'; x.fill(p); } catch (e) { }
    BADGES[id] = new THREE.CanvasTexture(cv); BADGES[id].colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: BADGES[id], transparent: true, depthWrite: false })); s.scale.set(.95, .95, 1); return s;
}

/* =============================== saves ===============================
   s.holidays = { runs: { 'hol.winter.2026': { base, n, done, pity } }, seen: { key: 'day' } }
   It has its own place, so a phone that still runs an older build leaves it alone. */
export function repair(s) {
  const h = s.holidays = s.holidays && typeof s.holidays === 'object' ? s.holidays : {}, obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const y = new Date().getUTCFullYear(), keep = (k) => { const p = String(k).split('.'); return p[0] === 'hol' && (p[2] === 'dev' ? !!DEV.run : +p[2] >= y - 1); };
  const runs_ = {}; for (const [k, r] of Object.entries(obj(h.runs))) if (r && keep(k)) runs_[k] = { t: r.t, base: obj(r.base), n: obj(r.n), done: obj(r.done), pity: +r.pity || 0 };
  h.runs = runs_; const seen = {}; for (const [k, v] of Object.entries(obj(h.seen))) if (keep(k)) seen[k] = v; h.seen = seen;
  return s;
}

/* ---------- data checks (console only, so a typo is easy to find) ---------- */
export function checkData() {
  const bad = []; const w = (id, m) => { bad.push(id + ' ' + m); warn(id, m); };
  const ids = new Set(); const items = typeof ITEMS !== 'undefined' ? ITEMS : {}, parts = typeof OUTFITS !== 'undefined' ? OUTFITS.parts : {};
  for (const H of LIST) {
    if (ids.has(H.id)) w(H.id, 'is listed twice'); ids.add(H.id);
    if (H.around ? !ANCHOR[H.around] : !mmdd(H.from, 2027) || !mmdd(H.to || H.from, 2027)) w(H.id, 'has no usable date');
    if (unisOf(H.id).length !== 5 || new Set(unisOf(H.id).map((u) => u.land)).size !== 5) w(H.id, 'should have one Uni per land');
    for (const [i] of H.chest?.loot || []) if (!items[i]) w(H.id, 'gift gives unknown item ' + i);
    const o = new Map((H.outfits || []).map((x) => [x.id, x]));
    for (const x of o.values()) { if (!parts[x.part]) w(H.id, x.id + ' uses unknown part ' + x.part); else if (parts[x.part].slot !== x.slot) w(H.id, x.id + ' has the wrong slot'); if (x.from === 'task' && !(H.tasks || []).some((t) => t.outfit === x.id)) w(H.id, x.id + ' is a task reward but no task gives it'); }
    for (const t of H.tasks || []) { if (t.outfit && !o.has(t.outfit)) w(H.id, 'task ' + t.id + ' gives unknown outfit ' + t.outfit); for (const i of Object.keys(t.reward || {})) if (!items[i]) w(H.id, 'task ' + t.id + ' gives unknown item ' + i); const m = /^caughtLine:(.+)/.exec(t.stat); if (m && !UNI.some((u) => u.id === m[1])) w(H.id, 'task ' + t.id + ' names unknown Uni ' + m[1]); }
  }
  for (const u of UNI) if (!ids.has(u.holiday)) w(u.id, 'belongs to unknown holiday ' + u.holiday);
  return bad;
}
checkData();
export const settings = () => SET;
export const _test = { zoneOffset, yearRuns, YEARS };
