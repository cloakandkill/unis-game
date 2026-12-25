/* =====================================================================
   Uni-mons — the phone's notification worker
   =====================================================================
   Shows notifications while the game is closed, and opens the right page
   when one is tapped. It is only installed on phones whose player switched
   notifications on (Menu > Settings > Notifications).

   IMPORTANT: this file must never get a "fetch" listener and never store
   the game's files. The game's own Reload bar and build numbers rely on
   fresh files; a worker that answers for them could lock players on an old
   version. tools/check_notify.mjs refuses a push that breaks this.
   Guide: docs/NOTIFICATIONS.md
   ===================================================================== */
importScripts('js/notify-rules.js');
const R = self.NotifyRules, HOME = self.registration.scope, APPLE = /iPhone|iPad|Macintosh/.test(self.navigator.userAgent) && !/Chrome|Chromium|Firefox/.test(self.navigator.userAgent);
self.addEventListener('install', () => self.skipWaiting());

/* the game's own windows (not the preview pages, which live next to it) */
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => { const u = c.url.split(/[?#]/)[0]; return u === HOME || u === HOME + 'index.html'; });
const show = (n) => self.registration.showNotification(n.title, { body: n.body || '', tag: n.tag || 'epic', renotify: true, icon: HOME + 'icons/icon-192.png', badge: HOME + 'icons/badge-96.png', timestamp: Date.now(), data: { open: n.open || 'home' } });
const read = async (k) => { try { return await R.store.get(k); } catch (e) { return undefined; } };

/* ---------- from the sender ---------- */
async function onPush(e) {
  let p = null; try { p = e.data.json(); } catch (x) { }
  const D = await read('cfg'), W = D?.words?.generic || ['Uni-mons', 'Something is waiting for you.'];
  let n = p?.n?.title ? p.n : { title: W[0], body: W[1], open: 'home' };
  if (p?.spot && D) { const spots = await read('spots'), P = R.prefs(D, await read('prefs')); n = R.make(D, P, p.n.say, { ...p.vars, place: spots?.[p.spot] }, p.spot) || n; }   // your landmarks' names are only on your phone
  // you're looking at the game: it shows the news itself. (iPhones insist that every push is shown.)
  if (!p?.force && !APPLE && (await windows()).some((c) => c.visibilityState === 'visible')) return;
  if (p?.key) try { await R.store.edit('log', (l) => ({ ...l, done: { ...l?.done, [p.key]: Date.now() } })); } catch (x) { }   // a reminder: don't bring it again
  await show(n);
}
self.addEventListener('push', (e) => e.waitUntil(onPush(e)));

/* ---------- reminders without the sender: Android wakes an installed app about once or twice a day ---------- */
async function reminders() {
  const [D, on, prefs, plan] = await Promise.all(['cfg', 'on', 'prefs', 'plan'].map(read)); if (!D?.on || !on || !plan?.length) return;
  const t = Date.now(), off = -new Date().getTimezoneOffset(), P = R.prefs(D, prefs); let out = [];
  await R.store.edit('log', (l) => { const r = R.due(D, P, plan, l?.done, l?.book, t, off); out = r.show; return { done: r.done, book: r.book }; });
  for (const n of out) await show(n);
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'epic-reminders') e.waitUntil(reminders()); });

/* ---------- a tap ---------- */
async function onTap(e) {
  const open = String(e.notification.data?.open || 'home').replace(/[^\w.-]/g, '').slice(0, 80), list = await windows(), c = list.find((w) => w.focused) || list[0];
  if (c) { try { const f = await c.focus(); (f || c).postMessage({ epicOpen: open }); return; } catch (x) { } }
  await self.clients.openWindow(HOME + '#go=' + open);
}
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(onTap(e)); });
