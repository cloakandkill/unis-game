/* =====================================================================
   Uni-mons — NOTIFICATIONS: the Notifications page, permission, reminders
   =====================================================================
   Settings and words: js/notify-data.js · guide: docs/NOTIFICATIONS.md
   Quiet hours and limits: js/notify-rules.js · on the phone while the game
   is closed: push-worker.js · the sender: sender/worker.js

   How something reaches a player:
     1. game open but not on screen      this file shows it (as long as the phone lets the page run)
     2. game closed, on the Home screen  Android wakes push-worker.js once or twice a day: reminders only
     3. game closed, sender switched on  the sender pushes it, within seconds
   The permission question comes only after a tap on the switch.

   Saved: S.settings.notify = what the player chose (goes with the account)
          localStorage epic-notify = { on, id, uid } (this phone only: every phone asks for itself)
          IndexedDB epic-notify = the same for push-worker.js: cfg, on, prefs, plan, spots, log
   Nothing here holds or sends a place. What the sender gets: docs/NOTIFICATIONS.md, "What the sender knows".
   ===================================================================== */
import { NOTIFY as D } from './notify-data.js?v=20261225.2244';
import './notify-rules.js?v=20261225.2244';
import * as BUS from './notify-bus.js?v=20261225.2244';
import * as HOL from './holidays.js?v=20261225.2244';
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js

const R = globalThis.NotifyRules, W = D.words, KEY = 'epic-notify', H = 36e5;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let X = null;   // from game.js, see NT.init there
const S = () => X?.S?.();
const off = () => -new Date().getTimezoneOffset();
const phone = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const setPhone = (o) => { const p = { ...phone(), ...o }; try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { } return p; };
const store = async (k, v) => { try { await R.store.set(k, v); } catch (e) { /* private window: the page still works, the closed-game part doesn't */ } };

/* =============================== what this phone can do =============================== */
let FAKE = null; export const setPreview = (o) => { FAKE = o; };   // notifications.html
export function can() {
  if (FAKE) return FAKE; const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const home = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => { try { return !document.fullscreenElement && matchMedia(`(display-mode: ${m})`).matches; } catch (e) { return false; } });
  const has = typeof Notification !== 'undefined' && !!navigator.serviceWorker;
  return { ios, android, home, has, state: has ? Notification.permission : 'none', install: !!PROMPT, sender: !!D.sender.url };
}
const ready = () => D.on && phone().on === true && can().state === 'granted';                                 // this player wants them here, and the phone allows it
const pushed = () => ready() && !!D.sender.url && phone().sub === true && phone().uid === X?.user?.()?.uid;    // the sender reaches this phone
export const chosen = () => R.prefs(D, S()?.settings?.notify);
function choose(f) { const s = S(), p = chosen(); f(p); s.settings = s.settings || {}; s.settings.notify = p; X.save(); store('prefs', p); sync(); }

/* =============================== on and off =============================== */
const reg = () => navigator.serviceWorker.getRegistration();
/* installed only for players who want notifications. It has no say over the game's files (see push-worker.js) */
async function install() { const r = await navigator.serviceWorker.register('push-worker.js', { scope: './', updateViaCache: 'none' }); if (!r.active) await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 15000))]); return r; }
export async function turnOn() {
  const c = can(); if (!c.has || c.state === 'denied') return draw(); UI.asking = true;
  let ok = c.state; if (ok !== 'granted') { const ask = Notification.requestPermission(); draw(); ok = await ask; }     // straight after the tap: iPhones insist
  UI.asking = false; if (ok !== 'granted') { draw(); if (ok === 'default') X.toast(W.saidNo, 2600); return; }
  try {
    const r = await install(); if (!phone().id) setPhone({ id: 'd' + [...crypto.getRandomValues(new Uint8Array(9))].map((x) => x.toString(36)).join('').slice(0, 14) });
    setPhone({ on: true }); await Promise.all([store('cfg', JSON.parse(JSON.stringify(D))), store('on', true), store('prefs', chosen())]);
    try { await r.periodicSync?.register('epic-reminders', { minInterval: 6 * H }); } catch (e) { /* only for installed apps on Android */ }
    draw(); X.toast(W.turnedOn, 2400); await link(true); draw();
  } catch (e) { console.warn('[notify] on', e); setPhone({ on: false }); draw(); X.toast(W.failed, 3000); }
}
export async function turnOff(quiet) {
  const was = phone(); setPhone({ on: false, sub: false }); if (!quiet) draw();
  try { await call('off', { id: was.id }); } catch (e) { }
  try { const r = await reg(); if (r) { try { await (await r.pushManager?.getSubscription())?.unsubscribe(); } catch (e) { } try { await r.periodicSync?.unregister('epic-reminders'); } catch (e) { } if (/push-worker\.js/.test((r.active || r.waiting || r.installing)?.scriptURL || '')) await r.unregister(); } } catch (e) { }
  try { await R.store.clear(); } catch (e) { } SENT = ''; if (!quiet) X.toast(W.turnedOff, 2200);
}
/* signing out: this phone stops getting that account's news. The switch stays on for whoever signs in next */
export async function leave() { const p = phone(); if (!p.on) return; setPhone({ sub: false, uid: null }); SENT = ''; await Promise.race([call('off', { id: p.id }).catch(() => { }), new Promise((r) => setTimeout(r, 2500))]); try { await (await (await reg())?.pushManager?.getSubscription())?.unsubscribe(); } catch (e) { } await store('plan', []); }

/* =============================== the sender =============================== */
/* plain text on purpose: no extra round trip, so it also works while the page is closing */
async function call(path, body = {}, last = false) {
  const u = X?.user?.(); if (!D.sender.url || !u?.getIdToken) return null; const token = await u.getIdToken();
  const r = await fetch(`${D.sender.url}/${path}`, { method: 'POST', body: JSON.stringify({ ...body, token }), headers: { 'Content-Type': 'text/plain' }, keepalive: last });
  if (!r.ok) throw Object.assign(new Error('sender ' + r.status), { status: r.status }); return r.json();
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const same = (a, b) => !!a && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === b[i]);
let linking = null;
/* give the sender this phone's push address */
function link(force) { return linking || (linking = doLink(force).catch((e) => { console.warn('[notify] sender', e?.message || e); return false; }).finally(() => { linking = null; })); }
async function doLink(force) {
  const u = X?.user?.(); if (!ready() || !D.sender.url || !u) return false; const p = phone(); if (!force && p.sub && p.uid === u.uid && Date.now() - (p.at || 0) < 20 * H) return true;
  const r = (await reg()) || (await install()); if (!r.pushManager) return false;
  const key = bytes((await (await fetch(D.sender.url + '/key')).json()).key); let sub = await r.pushManager.getSubscription();
  if (sub && !same(sub.options?.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
  sub = sub || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await call('me', { id: p.id, sub: sub.toJSON(), ...mine() }); setPhone({ sub: true, uid: u.uid, at: Date.now() }); SENT = JSON.stringify(mine()); return true;
}
const mine = () => ({ prefs: chosen(), plan: PLAN, off: off() });
let SENT = '', syncT = null;
/* tell the sender when the choices or the reminders changed */
function sync(now = false, last = false) {
  clearTimeout(syncT); if (!pushed()) return;
  const go = () => { const m = JSON.stringify(mine()); if (m === SENT) return; const was = SENT; SENT = m; call('me', { id: phone().id, ...mine() }, last).catch((e) => { SENT = was; if (e.status === 410) { setPhone({ sub: false }); link(true); } }); };
  now ? go() : syncT = setTimeout(go, 2500);
}

/* =============================== reminders =============================== */
let PLAN = [];
const at = (hour, days = 0, from = Date.now()) => { const d = new Date(from); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.getTime(); };
const nextAt = (r, t) => (at(r.hour, 0, t) - t >= r.notBeforeHours * H ? at(r.hour, 0, t) : at(r.hour, 1, t));
/* everything worth a reminder if the player left now: [{ key, at, n }]. A key never comes twice */
export function makePlan(t = Date.now()) {
  const M = D.reminders, P = chosen(), out = [], add = (key, when, say, v) => { const n = R.make(D, P, say, v); if (n) out.push({ key, at: Math.round(when / 6e4) * 6e4, n }); };
  const eggs = (X.eggs?.() || []).filter((e) => e.at > t).sort((a, b) => a.at - b.at);
  for (let i = 0; i < eggs.length;) { let j = i + 1; while (j < eggs.length && eggs[j].at - eggs[i].at <= M.eggs.groupMinutes * 6e4) j++; add('egg|' + eggs.slice(i, j).map((e) => e.id).join(), eggs[j - 1].at, j - i > 1 ? 'eggs' : 'egg', { n: j - i }); i = j; }
  const b = X.buddy?.(); if (b) { const when = b.wrapped || !b.today ? nextAt(M.buddy, t) : at(M.buddy.hour, 1, t); add('buddy|' + new Date(when).toDateString(), when, b.wrapped ? 'gift_wait' : 'gift_play', { uni: b.name }); }
  const n = X.rewards?.() || 0; if (n) { const when = nextAt(M.rewards, t); add('rewards|' + new Date(when).toDateString(), when, n > 1 ? 'rewards' : 'reward', { n }); }
  for (const r of X.events?.(t) || HOL.upcoming(t, M.events.daysAhead)) { const when = at(M.events.hour, 0, r.start + 60e3); if (when > t) add('event|' + r.key, when, 'event', { event: r.name || HOL.nameOf(r.id) }); }
  return out.sort((a, c) => a.at - c.at).slice(0, 12);
}
/* the same reminders, a few seconds apart, are not a change worth sending */
const alike = (a, b) => a.length === b.length && a.every((x, i) => x.key === b[i].key && Math.abs(x.at - b[i].at) < 4 * 6e4 && x.n.title === b[i].n.title);
function replan(last = false) {
  if (!ready() || !S()?.unis?.length) return; const p = makePlan(); if (!alike(p, PLAN)) { PLAN = p; store('plan', p); }
  const sp = Object.fromEntries((X.spots?.() || []).map((g) => [g.id, String(g.name).slice(0, 40)])), k = JSON.stringify(sp); if (k !== replan.k) { replan.k = k; store('spots', sp); }
  sync(last, last);
}
async function show(n) { const r = await reg(); if (!r) return; await r.showNotification(n.title, { body: n.body, tag: n.tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { open: n.open } }); }
/* the game is open in the background: show what's due (the sender does it when it's switched on) */
async function runDue() {
  if (pushed() || !PLAN.length) return; let out = [];
  try { await R.store.edit('log', (l) => { const r = R.due(D, chosen(), PLAN, l?.done, l?.book, Date.now(), off()); out = r.show; return { done: r.done, book: r.book }; }); } catch (e) { return; }
  for (const n of out) await show(n);
}
/* something just happened to me while the game is open but not on screen */
async function live(say, v) {
  if (!ready() || !document.hidden || pushed()) return; const n = R.make(D, chosen(), say, { ...v, name: v.name === '...' ? '' : v.name }, v.who); if (!n) return; let ok = false;
  try { await R.store.edit('log', (l) => { const t = Date.now(); ok = R.check(D, chosen(), l?.book, n, t, off()) === 'ok'; return { done: l?.done || {}, book: ok ? R.count(D, l?.book, n, t, off()) : l?.book }; }); } catch (e) { return; }
  if (ok) await show(n);
}
/* I just did something a friend should hear about. The sender checks that it really happened (sender/worker.js) */
function tell(say, o) { if (D.on && D.sender.url && X?.user?.()) call('tell', { say, name: String(S()?.name || '').slice(0, 14), ...o }).catch(() => { }); }

/* =============================== a tap on a notification =============================== */
let GO = null;
export function go(to) { GO = { to: String(to || ''), till: Date.now() + 90e3 }; }
function tryGo() {
  if (!GO) return; if (Date.now() > GO.till) { GO = null; return; } const [page, who] = GO.to.split('.');
  if (page === 'home' || !page) { GO = null; return; } if (!S()?.unis?.length || !X.idle()) return;
  if (['chat', 'friends', 'requests', 'play'].includes(page) && !X.online() && Date.now() < GO.till - 78e3) return;   // friends need the connection: wait up to 12 seconds for it
  if (X.open(page, who) !== false) GO = null;
}

/* =============================== the page =============================== */
const UI = { asking: false, open: false };
const sw = (id, on, label, dis) => `<button type="button" class="ntSw${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-nt="${id}"${dis ? ' disabled' : ''}><i></i></button>`;
const line = (ico, name, sub, right) => `<div class="row ntRow">${ico ? `<span class="ntIco">${ico}</span>` : ''}<div class="info"><div class="name">${esc(name)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>${right}</div>`;
const clock = (h) => new Date(2026, 0, 5, h % 24).toLocaleTimeString([], { hour: 'numeric' });
const hours = (id, v) => `<select data-nh="${id}" aria-label="${esc(id === 'from' ? W.from : W.to)}">${Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === v ? ' selected' : ''}>${esc(clock(h))}</option>`).join('')}</select>`;
export function html() {
  const c = can(), on = FAKE ? !!FAKE.on : ready(), P = chosen(), u = X?.user?.(), needHome = c.ios && !c.home, later = c.ios && !c.sender, out = [];   // later: an iPhone has nothing to switch on until there's a sender
  if (later && !on) { /* only the note below */ }
  else if (needHome) { const I = W.iosHome; out.push(`<div class="ntCard"><b>${esc(I.title)}</b><p>${esc(I.why)}</p>${!u || u.isAnonymous ? `<p class="ntWarn">${esc(u ? I.guest : I.local)}</p>` : ''}<ol>${I.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`); }
  else if (c.state === 'none') out.push(`<div class="ntCard"><p>${esc(W.none)}</p></div>`);
  else if (c.state === 'denied') out.push(`<div class="ntCard"><b>${esc(W.blockedTitle)}</b><p>${esc(W.blocked[c.ios ? 'ios' : c.android ? 'android' : 'other'])}</p></div>`);
  else out.push(line('🔔', W.main, on ? W.onNote : UI.asking ? W.asking : W.why, sw('main', on, W.main, UI.asking)));
  if (!c.sender) { const t = c.ios ? [W.soonIos] : c.state === 'none' || c.state === 'denied' ? [] : [W.soon, c.android ? (c.home ? W.soonInstalled : W.soonInstall) : '']; if (t.length) out.push(`<div class="ntNote"><b>${esc(W.soonTitle)}</b> ${esc(t.filter(Boolean).join(' '))}</div>`); }
  else if (!u && !needHome) out.push(`<div class="ntNote">${esc(W.signIn)}</div>`);
  if (c.install && !c.home) out.push(line('📲', W.install.title, W.install.android, `<button type="button" class="btn gold" data-nt="install">${esc(W.install.button)}</button>`));
  if (on) out.push(line('✉️', W.test, W.testSub.replace('{browser}', c.ios ? gameName() : 'your browser'), `<button type="button" class="btn" data-nt="test">Test</button>`));
  out.push(`<div class="ntOpts${on ? '' : ' dim'}"><h4>${esc(W.kinds)}</h4>`, ...D.kinds.map((k) => line(k.icon, k.name, k.sub, sw('k.' + k.id, P.kinds[k.id], k.name))),
    `<h4>${esc(W.quiet)}</h4>`, line('🌙', W.quiet, W.quietSub, sw('quiet', P.quiet.on, W.quiet)), P.quiet.on ? `<div class="ntTimes">${esc(W.from)} ${hours('from', P.quiet.from)} ${esc(W.to)} ${hours('to', P.quiet.to)}</div>` : '',
    `<h4>${esc(W.perDay)}</h4><div class="ntSeg" role="group" aria-label="${esc(W.perDay)}">${D.perDay.choices.map((n) => `<button type="button" data-nm="${n}" aria-pressed="${n === P.max}" class="${n === P.max ? 'on' : ''}">${esc(R.fill(W.perDayChoice, { n }))}</button>`).join('')}</div>`,
    line('🔒', W.showText, W.showTextSub, sw('text', P.text, W.showText)), '</div>');
  return out.join('');
}
function draw() { const el = document.getElementById('ntRoot'); if (!el) return; const f = document.activeElement?.dataset?.nt; el.innerHTML = html(); wire(el); if (f) el.querySelector(`[data-nt="${f}"]`)?.focus({ preventScroll: true }); }
function wire(el) {
  el.querySelectorAll('[data-nt]').forEach((b) => b.onclick = () => {
    const k = b.dataset.nt;
    if (k === 'main') return ready() ? turnOff() : turnOn();
    if (k === 'install') return addToHome(); if (k === 'test') return test(b);
    choose((p) => { if (k === 'quiet') p.quiet.on = !p.quiet.on; else if (k === 'text') p.text = !p.text; else p.kinds[k.slice(2)] = !p.kinds[k.slice(2)]; }); replan(); draw();
  });
  el.querySelectorAll('[data-nh]').forEach((s) => s.onchange = () => { choose((p) => { p.quiet[s.dataset.nh] = +s.value; }); });
  el.querySelectorAll('[data-nm]').forEach((b) => b.onclick = () => { choose((p) => { p.max = +b.dataset.nm; }); draw(); });
}
async function test(b) {
  if (b) b.disabled = true;
  try { if (pushed()) await call('test', { id: phone().id }); else await show({ title: W.testTitle, body: W.testBody, tag: 'test', open: 'home' }); }
  catch (e) { console.warn('[notify] test', e); X.toast(W.failed, 2800); }
  setTimeout(() => { if (b) b.disabled = false; }, 3000);
}
export function open() { injectCss(); X.openSheet(W.title, '<div id="ntRoot"></div>'); draw(); }
/* the row in Menu > Settings */
export const shown = () => D.on;
export function settingsHtml() {
  const c = can(), t = W.settingsSub, s = c.ios && !c.sender && !ready() ? t.later : c.ios && !c.home ? t.home : c.state === 'denied' ? t.blocked : ready() ? t.on : t.off;
  return `<button class="row" id="goNotify" type="button"><div class="info"><div class="name">🔔 ${esc(W.title)}</div><div class="sub">${esc(s)}</div></div></button>`;
}
export const wireSettings = (body) => body.querySelector('#goNotify')?.addEventListener('click', open);

/* Android offers to install the game: keep that offer for the button instead of a pop-up of the browser's own */
let PROMPT = null;
if (typeof addEventListener === 'function') addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); PROMPT = e; draw(); });
async function addToHome() { const p = PROMPT; PROMPT = null; if (!p) return draw(); try { p.prompt(); await p.userChoice; } catch (e) { } draw(); }

function injectCss() {
  if (document.getElementById('ntCss')) return; const st = document.createElement('style'); st.id = 'ntCss';
  st.textContent = `.ntRow{cursor:default}.ntIco{flex:none;width:34px;font-size:24px;line-height:1;text-align:center}
.ntSw{flex:none;position:relative;width:58px;height:44px;padding:0}.ntSw:before{content:'';position:absolute;left:0;right:0;top:6px;height:32px;box-sizing:border-box;border-radius:999px;border:2.5px solid var(--mb-line,var(--line));background:var(--panel);transition:background .15s}
.ntSw i{position:absolute;left:5px;top:11px;width:22px;height:22px;border-radius:50%;background:var(--mute);transition:transform .15s,background .15s}.ntSw.on:before{background:#2f8f4e}.ntSw.on i{transform:translateX(26px);background:#fff}.ntSw:disabled{opacity:.5}
.ntCard,.ntNote{border:2px solid #ffb347;background:var(--panel2);border-radius:14px;padding:10px 12px;margin-bottom:8px}.ntCard p{margin:4px 0;font-size:14px}.ntCard ol{margin:8px 0 2px;padding-left:22px;font-size:15px}.ntCard li{margin-bottom:6px}.ntWarn{font-weight:600}
.ntNote{border-color:color-mix(in srgb,var(--txt) 15%,transparent);font-size:14px;color:var(--mute)}.ntNote b{color:var(--txt)}
.ntOpts.dim .row,.ntOpts.dim .ntTimes,.ntOpts.dim .ntSeg{opacity:.72}.ntTimes{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:0 4px;font-weight:600}
.ntTimes select{font:inherit;font-size:16px;min-height:44px;border-radius:12px;border:2.5px solid var(--mb-line,var(--line));background:var(--panel);color:var(--txt);padding:0 8px}
.ntSeg{display:flex;gap:6px;margin-bottom:10px}.ntSeg button{flex:1;min-height:44px;border-radius:12px;border:2.5px solid color-mix(in srgb,var(--txt) 30%,transparent);background:var(--panel2);font-weight:600}.ntSeg button.on{background:#ffd84a;color:#1e1a24;border-color:#1e1a24}
@media (prefers-reduced-motion:reduce){.ntSw:before,.ntSw i{transition:none}}`;
  document.head.append(st);
}

/* =============================== start =============================== */
let wired = false;
function tick() {
  tryGo(); if (!ready() || !S()) return;
  if (document.hidden) return runDue();                  // the reminders stay as they were when the player left
  if (Date.now() - (tick.at || 0) > 60e3) { tick.at = Date.now(); replan(); link(); }
}
export function init(ctx) {
  X = ctx; if (!D.on) { if (phone().on) turnOff(true); return; }
  if (wired) return; wired = true; BUS.connect({ tell, live });
  const m = /#go=([\w.-]+)/.exec(location.hash || ''); if (m) { go(m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
  navigator.serviceWorker?.addEventListener?.('message', (e) => { if (e.data?.epicOpen) { go(e.data.epicOpen); tryGo(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ready()) replan(true); } else { tick.at = 0; draw(); } });
  if (ready()) { store('cfg', JSON.parse(JSON.stringify(D))); store('on', true); store('prefs', chosen()); install().catch(() => { }); }   // new words or limits reach the phone's worker, and the worker itself stays up to date
  else if (phone().on && can().state === 'denied') { setPhone({ on: false, sub: false }); }                   // blocked in the phone's settings: respect it
  setInterval(tick, 4000);
}
export const _test = { D, R, phone, setPhone, ready, pushed, tick, replan, runDue, live, tell, link, call, get plan() { return PLAN; }, set plan(p) { PLAN = p; } };
