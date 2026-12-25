/* =====================================================================
   Uni-mons — REWARDS YOU CLAIM
   =====================================================================
   One list of finished things whose reward is still waiting, one
   notification, one "Claim all" bar and one reward splash for the whole
   game. Settings and words: js/rewards-data.js. Guide: docs/REWARDS.md.

   A menu that gives rewards does three things:
     1. source('quests', { open, redraw })     where the notification leads, and how to draw the menu again
     2. add({ id, src, p, title, items, ... }) when something is finished (instead of giving the items)
     3. bar([...]) , button(id) , rows(src)     in its HTML. Taps are handled here: nothing to wire up.

   Why nothing is paid twice or lost
     · Taking a reward off the list and putting it in the bag happen in one go and in the same save, before the
       splash. So a double tap, a reload in the middle, or a second phone with the same save can't pay it again.
     · Every reward has its own id; ids that were claimed are remembered for a while (got), so the same quest
       or mission can't come back on the list.
     · Nothing expires. Rewards from past days are packed into one bundle per kind, so the save stays small.

   Save: S.claims = { v: 1, list: [{ id, src, p, title, items, points, fac, rank, outfits, a, n }], got: [ids] }
     p  the period it belongs to (a day, a week, an event), or '' for one that is never bundled
     a  1 when the notification has shown it     n  how many are in a bundle
   ===================================================================== */
import { REWARDS as D } from './rewards-data.js?v=20261225.0651';

let X = null;   // from game.js: { S(), save(), toast(), openSheet(), closeSheet(), sfx(name), idle(), outfits: { item, grant, wear, iconHtml, rarity } }
const SRC = {};
const S = () => X?.S?.();
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const I = () => (typeof ITEMS !== 'undefined' ? ITEMS : {});
const KEEP = 160;   // claimed ids remembered

/* =============================== the save =============================== */
const cleanItems = (o) => Object.fromEntries(Object.entries(obj(o)).map(([k, n]) => [k, Math.floor(+n)]).filter(([k, n]) => I()[k] && n > 0));
export function repair(s) {
  const c = s.claims = obj(s.claims); c.v = 1;
  const seen = new Set(); c.list = (Array.isArray(c.list) ? c.list : []).filter((e) => e && typeof e.id === 'string' && D.sources[e.src] && !seen.has(e.id) && seen.add(e.id));
  for (const e of c.list) { e.items = cleanItems(e.items); e.p = String(e.p || ''); e.title = String(e.title || ''); if (e.outfits && !Array.isArray(e.outfits)) delete e.outfits; }
  c.got = (Array.isArray(c.got) ? c.got : []).filter((x) => typeof x === 'string').slice(-KEEP);
  return c;
}
const C = (s = S()) => (s ? (s.claims?.v ? s.claims : repair(s)) : { list: [], got: [] });
const inSrc = (e, srcs) => !srcs || srcs.includes(e.src);

/* =============================== the list =============================== */
/* something was finished. The caller marks it done and saves. Returns true if it's now waiting (or paid, for an `auto` kind). */
export function add(e, s = S()) {
  const c = C(s), kind = D.sources[e.src]; if (!s || !kind) return false;
  if (c.got.includes(e.id) || c.list.some((x) => x.id === e.id)) return false;
  const row = { id: e.id, src: e.src, p: String(e.p || ''), title: e.title || '', items: cleanItems(e.items) };
  for (const k of ['points', 'fac', 'rank', 'secret']) if (e[k]) row[k] = e[k];
  if (e.outfits?.length) row.outfits = e.outfits;
  if (kind.auto) { const t = pay(s, [row]); remember(c, [row]); X?.sfx?.('item'); X?.toast?.(`${row.title || kind.one}! ${textOf(t)}`, 3400); return true; }
  c.list.push(row); marks(); return true;
}
export const list = (srcs, s = S()) => C(s).list.filter((e) => inSrc(e, srcs));
export const count = (srcs) => list(srcs).reduce((a, e) => a + (e.n || 1), 0);
export const waiting = (id) => C().list.some((e) => e.id === id);                       // is this one still to be claimed?
export const holder = (outfit) => C().list.find((e) => e.outfits?.includes(outfit))?.id || null;   // the waiting reward that has this outfit piece in it

/* rewards from a day, week or event that is over go into one bundle per kind */
function bundle(s) {
  const c = C(s); let changed = false;
  for (const src of Object.keys(D.sources)) {
    const live = SRC[src]?.live; if (!live) continue;
    const old = c.list.filter((e) => e.src === src && e.p && e.p !== 'old' && !live(e.p)); if (!old.length) continue;
    let b = c.list.find((e) => e.id === 'old|' + src); if (!b) { b = { id: 'old|' + src, src, p: 'old', n: 0, title: D.sources[src].earlier, items: {} }; c.list.push(b); }
    for (const e of old) {
      b.n += e.n || 1; for (const [k, n] of Object.entries(e.items)) b.items[k] = (b.items[k] || 0) + n;
      if (e.points) { b.points = (b.points || 0) + e.points; b.fac = e.fac; } if (e.outfits) b.outfits = [...new Set([...(b.outfits || []), ...e.outfits])];
    }
    b.a = old.every((e) => e.a) ? b.a ?? 1 : 0; c.list = c.list.filter((e) => !old.includes(e)); remember(c, old); changed = true;
  }
  return changed;
}

/* =============================== claiming =============================== */
function remember(c, rows) { c.got = [...c.got, ...rows.filter((e) => !e.id.startsWith('old|')).map((e) => e.id)].slice(-KEEP); }
function pay(s, rows) {
  const t = { items: {}, points: {}, outfits: [], ranks: [], from: {}, rows };
  for (const e of rows) {
    for (const [k, n] of Object.entries(e.items)) if (I()[k]) { s.items[k] = (s.items[k] || 0) + n; t.items[k] = (t.items[k] || 0) + n; }
    if (e.points) t.points[e.fac || ''] = (t.points[e.fac || ''] || 0) + e.points;
    if (e.rank) t.ranks.push(e.rank);
    for (const id of e.outfits || []) if (X?.outfits?.grant?.(id)) t.outfits.push(id);
    t.from[e.src] = (t.from[e.src] || 0) + (e.n || 1);
  }
  return t;
}
/* ids: ['id', ...], or null for everything from `srcs` (all kinds when left out). Returns what was given, or null. */
export function claim(ids, srcs) {
  const s = S(); if (!s || SPLASH) return null;
  const c = C(s), rows = c.list.filter((e) => (ids ? ids.includes(e.id) : inSrc(e, srcs))); if (!rows.length) { refresh(); return null; }
  c.list = c.list.filter((e) => !rows.includes(e)); remember(c, rows);
  const t = pay(s, rows); X.save(); hideAlert(); marks(); refresh(); splash(t);
  return t;
}

/* =============================== words =============================== */
const plural = (it, n) => (n > 1 && !/(s|dust|Ambrosia)$/.test(it.name) ? it.name.replace(/([^aeiou])y$/, '$1ie') + 's' : it.name);   // Berry -> Berries
export const itemsText = (items) => Object.entries(items || {}).filter(([k]) => I()[k]).map(([k, n]) => `${n} ${plural(I()[k], n)}`).join(', ');
function textOf(t) { const l = [Object.values(t.points).map((n) => `${n} faction points`), itemsText(t.items), t.outfits.map((id) => X.outfits.item(id)?.name)].flat().filter(Boolean); return l.length ? `You got ${l.join(', ')}.` : ''; }
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const shorts = (kinds) => { const t = and(kinds.map((k) => D.sources[k].short)); return t[0].toUpperCase() + t.slice(1); };   // "Quests, missions and ranks"
const rewardLine = (e) => e.secret ? D.secret : [e.points && `${e.points} points`, (e.outfits || []).map((id) => X?.outfits?.item?.(id)?.name), itemsText(e.items)].flat().filter(Boolean).join(', ');

/* =============================== pieces for menus =============================== */
/* where a menu's code is: open() shows it, redraw() draws it again if it's on screen, live(p) says if period p is still running,
   extra(entry) gives more HTML for the splash */
export function source(id, hooks) { SRC[id] = { ...SRC[id], ...hooks }; }
export const button = (id, label = D.bar.claim) => `<button type="button" class="btn gold rwBtn" data-claim="${esc(id)}">${esc(label)}</button>`;
/* "3 rewards to claim [Claim all]"; '' when nothing is waiting */
export function bar(srcs) {
  injectCss(); const n = count(srcs); if (!n) return '';
  const kinds = [...new Set(list(srcs).map((e) => e.src))];
  return `<div class="rwBar"><span class="rwGift">🎁</span><div><b>${esc(fill(n > 1 ? D.bar.many : D.bar.one, { n }))}</b>${!srcs || srcs.length > 1 ? `<small>${esc(shorts(kinds))}</small>` : ''}</div><button type="button" class="btn gold" data-claim-all="${esc((srcs || []).join(','))}">${esc(n > 1 ? D.bar.all : D.bar.claim)}</button></div>`;
}
/* waiting rewards of one kind as plain rows. only(entry): leave some out (ones the menu draws itself) */
export function rows(src, only = () => true) {
  injectCss();
  return list([src]).filter(only).map((e) => `<div class="row rwRow"><span class="rwIco">${D.sources[src].icon}</span><div class="info"><div class="name">${esc(e.title)}${e.n > 1 ? ` (${e.n})` : ''}</div><div class="sub">${esc(rewardLine(e))}</div></div>${button(e.id)}</div>`).join('');
}
/* the first row of the Menu, only while something is waiting */
export function menuRow() { const b = bar(); return b ? `<div id="rwMenu">${b}</div>` : ''; }
export const tag = (srcs) => { const n = count(srcs); injectCss(); return n ? `<span class="rwTag">${esc(fill(D.menu.name, { n }))}</span>` : ''; };
/* every waiting reward in one sheet (the notification leads here when there is more than one kind) */
export function openAll() {
  injectCss(); X.openSheet(D.menu.title, '<div id="rwRoot"></div>'); drawAll();
}
function drawAll() {
  const r = document.getElementById('rwRoot'); if (!r) return;
  r.innerHTML = count() ? bar() + Object.keys(D.sources).map((k) => rows(k)).join('') : `<p class="note">${esc(D.menu.empty)}</p>`;
}
function refresh() { drawAll(); for (const k of Object.keys(SRC)) try { SRC[k].redraw?.(); } catch (e) { console.warn('[rewards] redraw', k, e); } }

/* the red number on the Menu button */
export function marks() {
  if (typeof document === 'undefined') return; const b = document.getElementById('nMenu'); if (!b) return;
  const n = D.marks.menu === false ? 0 : count(); let m = b.querySelector('.rwMark');
  if (!n) { m?.remove(); return; }
  injectCss(); if (!m) { m = document.createElement('i'); m.className = 'rwMark'; b.appendChild(m); }
  const t = n > D.marks.max ? D.marks.max + '+' : String(n); if (m.textContent !== t) m.textContent = t;
}

/* =============================== the notification =============================== */
const AL = { el: null, until: 0, quiet: 0, n: 0, remind: false };
function alertText(fresh) {
  const n = fresh.reduce((a, e) => a + (e.n || 1), 0), kinds = [...new Set(fresh.map((e) => e.src))], k = D.sources[kinds[0]], A = D.alert;
  if (AL.remind) return { n, icon: '🎁', title: fill(n > 1 ? A.remindMany : A.remindOne, { n }), sub: shorts(kinds) };
  if (n === 1) return { n, icon: k.icon, title: k.one, sub: fresh[0].title };
  return kinds.length === 1 ? { n, icon: k.icon, title: fill(k.many, { n }), sub: fill(A.many, { n: count() }) } : { n, icon: '🎁', title: fill(A.many, { n }), sub: shorts(kinds) };
}
function hideAlert() { if (AL.el) { AL.el.remove(); AL.el = null; } AL.quiet = 0; }
export function alertHtml(t) {
  return `<span class="rwAIco">${t.icon}</span><div class="rwATxt"><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></div><button type="button" class="btn gold" data-go="1">${esc(D.alert.button)}</button><button type="button" class="rwAX" data-x="1" aria-label="Close">×</button>`;
}
function showAlert(fresh) {
  injectCss(); const t = alertText(fresh), first = !AL.el;
  const el = AL.el || document.createElement('div'); if (first) { el.id = 'rwAlert'; el.setAttribute('role', 'status'); document.body.appendChild(el); AL.el = el; }
  el.innerHTML = alertHtml(t); AL.until = Date.now() + D.alert.seconds * 1000; AL.n = count(); AL.shown = Date.now(); AL.fresh = fresh.map((e) => e.id);
  const go = () => { const kinds = [...new Set(C().list.filter((e) => AL.fresh.includes(e.id)).map((e) => e.src))]; done(); X.sfx?.('tap'); const f = new Set(kinds.map((k) => SRC[k]?.open).filter(Boolean)); if (f.size === 1) [...f][0](kinds[0]); else openAll(); };
  const done = () => { seen(); hideAlert(); };
  el.onclick = (e) => { if (e.target.closest('[data-x]')) done(); else go(); };
  if (first && D.alert.sound) X.sfx?.(D.alert.sound);
}
function seen() { let ch = false; for (const e of C().list) if (AL.fresh?.includes(e.id) && !e.a) { e.a = 1; ch = true; } AL.remind = false; if (ch) X.save(); }

/* =============================== ticking (game.js, twice a second) =============================== */
export function tick() {
  const s = S(); if (!s) return;
  if (bundle(s)) { X.save(); refresh(); }
  marks(); if (D.alert.on === false || typeof document === 'undefined') return;
  const free = X.idle?.() !== false && !SPLASH && !document.hidden && !document.getElementById('evBanner');
  if (AL.el) {
    if (!free) { if (Date.now() - AL.shown > 3000) seen(); hideAlert(); return; }        // a battle or a menu opened: out of the way (shown again later if you hardly saw it)
    if (Date.now() > AL.until) { seen(); hideAlert(); return; }
    if (count() !== AL.n) showAlert(list().filter((e) => !e.a || AL.fresh.includes(e.id)));   // one more came in: same notification
    return;
  }
  const fresh = AL.remind ? list() : list().filter((e) => !e.a); if (!fresh.length || !free) { AL.quiet = 0; if (!fresh.length) AL.remind = false; return; }
  AL.quiet = AL.quiet || Date.now(); if (Date.now() - AL.quiet < D.alert.quietSeconds * 1000) return;
  showAlert(fresh);
}

/* =============================== the reward splash =============================== */
let SPLASH = null;
export const showing = () => !!SPLASH;
function splash(t) {
  if (typeof document === 'undefined') return; injectCss();
  const P = D.splash, still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cells = [], put = (kind, html) => cells.push({ kind, html });
  for (const e of t.rows) if (e.rank) put('rank', `<div class="rwBig">${SRC.ranks?.extra?.(e) || `<b>${esc(e.title)}</b>`}</div>`);
  for (const id of t.outfits) { const it = X.outfits.item(id), r = X.outfits.rarity(it); put('outfit', `<div class="rwFit" style="--rc:${r.colour}">${X.outfits.iconHtml(it, 0, 64)}<div><b>${esc(it.name)}</b><small>${esc(r.label)} outfit piece</small></div><button type="button" class="btn" data-wear="${esc(id)}">${esc(P.wear)}</button></div>`); }
  for (const [f, n] of Object.entries(t.points)) put('points', `<div class="rwPts">${SRC.missions?.emblem?.(f) || ''}<div><b>${esc(fill(P.points, { n }))}</b><small>${esc(fill(P.pointsNote, { name: SRC.missions?.factionName?.(f) || 'your faction' }))}</small></div></div>`);
  const its = Object.entries(t.items); its.forEach(([k, n]) => put('item', `<div class="rwItem">${typeof ART !== 'undefined' && ART.item ? ART.item(I()[k], 46) : ''}<b>× ${n}</b><small>${esc(plural(I()[k], n))}</small></div>`));
  if (!cells.length) put('rank', `<div class="rwBig"><b>${esc(t.rows.map((e) => e.title).join(', '))}</b></div>`);
  const from = and(Object.entries(t.from).map(([k, n]) => `${n} ${D.sources[k].count[n > 1 ? 1 : 0]}`)), one = t.rows.length === 1 && !t.rows[0].n;
  const step = Math.min(P.popMs, P.maxMs / cells.length), el = document.createElement('div'); el.id = 'rwSplash'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', P.title);
  const group = (kind, cls) => { const l = cells.filter((c) => c.kind === kind); return l.length ? `<div class="${cls}">${l.map((c) => `<div class="rwPop" data-k="${kind}">${c.html}</div>`).join('')}</div>` : ''; };
  el.innerHTML = `<div class="rwRays"></div>${still ? '' : `<div class="rwConf" aria-hidden="true">${Array.from({ length: P.confetti || 0 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;background:${P.colours[i % P.colours.length]};animation-delay:${(i * 83) % 900}ms;animation-duration:${1900 + (i * 131) % 1300}ms"></i>`).join('')}</div>`}
    <div class="rwIn"><h2>${esc(one ? P.titleOne : P.title)}</h2><p class="rwFrom">${esc(one ? t.rows[0].title : `${P.from} ${from}`)}</p>
      <div class="rwList">${group('rank', 'rwCol')}${group('outfit', 'rwCol')}${group('points', 'rwCol')}${group('item', 'rwGrid')}</div>
      <button type="button" class="btn gold rwDone wait">${esc(P.skip)}</button></div>`;
  document.body.appendChild(el);
  const pops = [...el.querySelectorAll('.rwPop')], btn = el.querySelector('.rwDone'); let i = 0, timer = null, ready = false, openAt = Date.now();
  SPLASH = { el, close };
  const finish = () => { if (ready) return; ready = true; clearTimeout(timer); pops.forEach((p) => p.classList.add('on')); btn.classList.remove('wait'); btn.textContent = P.done; try { btn.focus({ preventScroll: true }); } catch (e) { } };
  const next = () => { if (ready) return; if (i >= pops.length) return finish(); const p = pops[i++]; p.classList.add('on'); X.sfx?.(P.sounds[p.dataset.k] || 'tap'); if (pops.length > 8) p.scrollIntoView?.({ block: 'nearest' }); timer = setTimeout(next, step); };
  function close() { if (!SPLASH || SPLASH.el !== el) return; clearTimeout(timer); SPLASH = null; el.classList.add('out'); setTimeout(() => el.remove(), still ? 0 : 180); refresh(); }
  el.addEventListener('click', (e) => {
    const w = e.target.closest('[data-wear]');
    if (w && ready) { if (X.outfits.wear(w.dataset.wear)) { el.querySelectorAll('[data-wear]').forEach((b) => { if (X.outfits.item(b.dataset.wear)?.slot === X.outfits.item(w.dataset.wear)?.slot) b.textContent = P.wear; }); w.textContent = P.worn; X.sfx?.('item'); } return; }
    if (Date.now() - openAt < 250) return;      // the second half of a double tap on Claim
    if (!ready) { openAt = Date.now(); return finish(); }
    if (e.target.closest('.rwDone')) close();
  });
  const lst = el.querySelector('.rwList'), more = () => lst.classList.toggle('more', lst.scrollHeight - lst.scrollTop - lst.clientHeight > 12); lst.addEventListener('scroll', more, { passive: true }); more();   // more below: the bottom fades
  X.sfx?.(P.sounds.open); timer = setTimeout(next, still ? 0 : 320); if (still) finish();
}
export const closeSplash = () => SPLASH?.close();

/* =============================== start =============================== */
let wired = false;
export function init(ctx) {
  X = ctx; const s = S(); if (s) { repair(s); AL.remind = D.alert.remind !== false && list().length > 0; } hideAlert(); marks();
  if (wired || typeof document === 'undefined') return; wired = true;
  document.addEventListener('click', (e) => {   // before the row under the button hears it
    const b = e.target.closest?.('[data-claim],[data-claim-all]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.claim) claim([b.dataset.claim]); else claim(null, b.dataset.claimAll ? b.dataset.claimAll.split(',') : null);
  }, true);
}
export const _test = { D, AL, SRC, bundle, C, splash, alertText };

/* =============================== styles =============================== */
function injectCss() {
  if (typeof document === 'undefined' || document.getElementById('rwCss')) return;
  const st = document.createElement('style'); st.id = 'rwCss';
  st.textContent = `
.rwBar{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0 0 12px;border-radius:16px;border:2.5px solid var(--line);background:linear-gradient(135deg,#fff0b0,#ffd84a);color:#1e1a24;box-shadow:0 3px 0 var(--line)}
.rwBar>div{flex:1;min-width:0;line-height:1.2}.rwBar b{font-size:15.5px}.rwBar small{display:block;font-size:12px;opacity:.8}.rwGift{font-size:24px;line-height:1}.rwBar .btn{flex:none;background:#1e1a24;color:#fff;border-color:#1e1a24;box-shadow:none;min-height:44px}
.rwBtn{flex:none;min-height:44px;padding:6px 16px;animation:rwPulse 1.6s ease-in-out infinite}@keyframes rwPulse{50%{box-shadow:0 3px 0 var(--line),0 0 0 4px rgba(255,216,74,.45)}}
.rwIco{font-size:26px;width:36px;text-align:center;flex:none}.rwTag{display:inline-block;padding:0 9px;border-radius:999px;background:#e0341e;color:#fff;font-size:12px;font-weight:700;line-height:20px;white-space:nowrap}
#nMenu{position:relative}.rwMark{position:absolute;top:-8px;right:-5px;min-width:22px;height:22px;padding:0 5px;border-radius:999px;background:#e0341e;color:#fff;border:2px solid #fff;font:700 11.5px/18px 'Fredoka',system-ui,sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.5)}
#rwAlert{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 8px);max-width:460px;margin:0 auto;z-index:45;display:flex;align-items:center;gap:10px;padding:9px 8px 9px 12px;border-radius:18px;border:2.5px solid var(--mb-line);background:var(--mb-fill);color:var(--mb-text);box-shadow:0 4px 0 var(--mb-drop),0 8px 24px rgba(0,0,0,.45);cursor:pointer;animation:rwDrop .35s cubic-bezier(.2,1.4,.5,1)}
@keyframes rwDrop{from{transform:translateY(-120%)}}.rwAIco{font-size:28px;line-height:1;flex:none}.rwATxt{flex:1;min-width:0;line-height:1.2}.rwATxt b{display:block;font-size:16px}.rwATxt small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;opacity:.85}
#rwAlert .btn{flex:none;min-height:44px;padding:6px 14px;box-shadow:none}.rwAX{flex:none;width:36px;height:44px;font-size:24px;line-height:1;opacity:.75}
#rwSplash{position:fixed;inset:0;z-index:95;display:grid;place-items:center;overflow:hidden;color:#fff;background:radial-gradient(circle at 50% 38%,#5b3fa8,#1a1033 72%);padding:calc(env(safe-area-inset-top) + 14px) 14px calc(env(safe-area-inset-bottom) + 14px);animation:rwFade .2s;cursor:pointer}
@keyframes rwFade{from{opacity:0}}#rwSplash.out{opacity:0;transition:opacity .18s;pointer-events:none}
.rwRays{position:absolute;left:50%;top:38%;width:180vmax;height:180vmax;margin:-90vmax 0 0 -90vmax;background:repeating-conic-gradient(rgba(255,226,122,.16) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 5%,transparent 46%);mask:radial-gradient(circle,#000 5%,transparent 46%);animation:rwSpin 40s linear infinite}@keyframes rwSpin{to{transform:rotate(1turn)}}
.rwConf i{position:absolute;top:-20px;width:9px;height:15px;border-radius:2px;animation:rwFall 2.4s linear 1 both}@keyframes rwFall{to{transform:translateY(108vh) rotate(620deg);opacity:.7}}
.rwIn{position:relative;width:100%;max-width:440px;max-height:calc(var(--vh,1vh)*100 - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 28px);display:flex;flex-direction:column;align-items:center;text-align:center}
.rwIn h2{margin:0;font-size:36px;line-height:1.1;color:#ffe27a;text-shadow:0 3px 0 #1e1a24,0 0 24px rgba(255,216,74,.6);animation:pop .3s}.rwFrom{margin:4px 0 10px;font-size:15px;line-height:1.3;flex:none}
.rwList{width:100%;overflow-y:auto;scrollbar-width:none;padding:4px 4px 10px;display:grid;gap:10px;min-height:0}.rwCol{display:grid;gap:10px}.rwGrid{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.rwPop{opacity:0;transform:scale(.4)}.rwPop.on{opacity:1;transform:none;transition:transform .28s cubic-bezier(.2,1.7,.5,1),opacity .12s}
.rwItem,.rwFit,.rwPts,.rwBig{background:var(--panel);color:var(--txt);border:2.5px solid #1e1a24;border-radius:16px;box-shadow:0 4px 0 #1e1a24}
.rwItem{width:92px;height:100%;padding:6px 4px;display:flex;flex-direction:column;align-items:center}.rwItem b{font-size:19px;line-height:1.1}.rwItem small{font-size:12px;line-height:1.15;color:var(--mute)}.rwGrid .rwPop{display:block}
.rwFit{display:flex;align-items:center;gap:10px;padding:6px 10px;text-align:left;border-color:var(--rc)}.rwFit>div{flex:1;min-width:0}.rwFit b{display:block;line-height:1.15;font-size:16px}.rwFit small{font-size:12px;color:var(--mute)}.rwFit .btn{flex:none;min-height:44px;padding:4px 12px;font-size:15px}
.rwPts{display:flex;align-items:center;gap:14px;padding:7px 14px;text-align:left}.rwPts b{font-size:20px;display:block;line-height:1.15}.rwPts small{font-size:13px;color:var(--mute)}
.rwBig{display:grid;grid-template-columns:auto 1fr;gap:2px 14px;align-items:center;text-align:left;padding:9px 14px}.rwBig>.facEmb{grid-row:1/3}.rwBig:not(:has(ul)) h3{grid-row:1/3}.rwBig h3{margin:0;font-size:20px;line-height:1.15}.rwBig ul{margin:2px 0 0;padding-left:18px;font-size:13px;line-height:1.3}.rwBig>b{grid-column:1/-1;text-align:center}
.rwDone{margin-top:12px;min-width:190px;min-height:50px;flex:none;font-size:18px}.rwDone.wait{background:rgba(255,255,255,.14);color:#fff;border-color:transparent;box-shadow:none;font-size:15px}
.rwList.more{-webkit-mask:linear-gradient(#000 calc(100% - 44px),transparent);mask:linear-gradient(#000 calc(100% - 44px),transparent)}
@media (max-width:350px),(max-height:620px){.rwIn h2{font-size:30px}.rwFrom{font-size:13.5px;margin:2px 0 6px}.rwList{gap:7px}.rwCol,.rwGrid{gap:7px}.rwGrid{gap:6px}.rwItem{width:84px;padding:4px 2px}.rwItem svg{width:38px;height:38px}.rwItem b{font-size:17px}.rwItem small{font-size:11px}.rwFit,.rwBig,.rwPts{padding-top:4px;padding-bottom:5px}.rwFit b{font-size:15px}.rwPts b{font-size:18px}.rwDone{margin-top:8px;min-height:46px}}
@media (prefers-reduced-motion:reduce){.rwRays,.rwBtn,#rwAlert,.rwIn h2{animation:none}.rwPop{opacity:1;transform:none}}`;
  document.head.appendChild(st);
}
