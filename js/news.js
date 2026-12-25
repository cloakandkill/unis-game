/* News: the patch notes in Menu > News, and the "What's new" pop-up after an update.
   Notes, words and settings: js/patch-notes.js. Guide: docs/NEWS.md.

   How the pop-up knows what's new: every note has an id, and the save remembers the ids a player has
   seen (S.news.seen). Whatever isn't in that list yet is new to them, so it doesn't matter how many
   updates they skipped, or whether they used the Reload button or closed and reopened the game.
   New players start with every note marked as seen. Notes are marked as seen when the pop-up is
   closed (or News is opened), so a pop-up that was never read comes back next time.

   Save: S.news = { seen: [note ids] } */
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js
let X = null;   // { S(), save(), toast(), openSheet(), card(html, cls), idle(), ready(), esc() }
const C = () => (typeof NEWS_SETTINGS !== 'undefined' ? NEWS_SETTINGS : { on: false });
const updated = typeof location !== 'undefined' && /[?&]b=/.test(location.search);   // this page was opened by the update's Reload button
const done = new Set();   // read since the page opened: stays read if an online save replaces this phone's
let first = false, quietAt = 0, said = !updated, open = false;

/* the notes, newest day first; within a day in the order of the file. A broken or repeated note is skipped. */
let list = null;
export function notes() {
  if (list) return list;
  const ids = new Set(), raw = C().on && typeof PATCH_NOTES !== 'undefined' ? PATCH_NOTES : [];
  list = raw.filter((n) => n && n.id && n.title && /^\d{4}-\d\d-\d\d$/.test(n.day) && !ids.has(n.id) && ids.add(n.id));
  return list = list.map((n, i) => [n, i]).sort((a, b) => (a[0].day < b[0].day ? 1 : a[0].day > b[0].day ? -1 : a[1] - b[1])).map(([n]) => n);
}
const ids = () => notes().map((n) => n.id);
/* a brand new game: nothing to catch up on */
export const fresh = () => (notes().length ? { seen: ids() } : undefined);
/* a save from before News existed: show only the newest few, not the whole history */
export function repair(s) {
  if (!s || !notes().length || Array.isArray(s.news?.seen)) return;
  s.news = { seen: ids().slice(C().popup?.firstShows ?? 6) }; first = true;
}
export function init(ctx) { X = ctx; repair(X.S()); quietAt = 0; }
export function unseen() {
  const seen = new Set(X?.S()?.news?.seen || []);
  return X?.S()?.news ? notes().filter((n) => !seen.has(n.id) && !done.has(n.id)) : [];
}
function markSeen(some) {
  const s = X.S(); some.forEach((n) => done.add(n.id));
  repair(s); if (!s.news) return;
  const have = new Set(s.news.seen), add = [...done].filter((id) => !have.has(id)); if (!add.length) return;
  s.news.seen.push(...add);
  if (s.news.seen.length > 400) { const live = new Set(ids()); s.news.seen = s.news.seen.filter((id) => live.has(id)); }   // forget notes that were taken out of the file
  X.save();
}

/* ---------- how it looks (styles: "news" in index.html) ---------- */
const dayName = (d) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', ...(y !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
const byDay = (some) => { const m = new Map(); for (const n of some) { if (!m.has(n.day)) m.set(n.day, []); m.get(n.day).push(n); } return [...m]; };
const row = (n, isNew) => { const k = C().kinds?.[n.kind] || { label: '', colour: '#6a6070' };
  return `<div class="nwNote${isNew ? ' fresh' : ''}"><div class="name">${k.label ? `<span class="tag" style="background:${X.esc(k.colour)}">${X.esc(k.label)}</span> ` : ''}${X.esc(n.title)}</div>${n.text ? `<div class="nwText">${X.esc(n.text)}</div>` : ''}</div>`; };

/* Menu > News */
export function menuRow() {
  if (!notes().length) return '';
  const n = unseen().length, t = C().section || {};
  return `<button class="row" id="goNews"><div class="info"><div class="name">📰 ${X.esc(t.title || 'News')}${n ? ` <span class="nwBadge">${n} new</span>` : ''}</div><div class="sub">${X.esc(t.sub || '')}</div></div></button>`;
}
export function wireMenu(body) { body.querySelector('#goNews')?.addEventListener('click', show); }
export function show() {
  const t = C().section || {}, isNew = new Set(unseen().map((n) => n.id));
  const body = X.openSheet(t.title || 'News', byDay(notes()).map(([d, some], i) => `<details class="nwDay" ${i < (t.daysOpen ?? 2) || some.some((n) => isNew.has(n.id)) ? 'open' : ''}><summary>${X.esc(dayName(d))}</summary>${some.map((n) => row(n, isNew.has(n.id))).join('')}</details>`).join('') || '<p class="note">No news yet.</p>');
  markSeen(notes()); return body;
}

/* the pop-up: a card whose top (with the ×) and buttons stay put while the notes scroll between them */
async function popup(some) {
  const P = C().popup || {}, days = byDay(some), n = some.length;
  const sub = first ? P.firstSub : String(P.sub || '').replace('{n}', `${n} change${n === 1 ? '' : 's'}`);
  open = true;
  let pick; try {
    pick = await X.card(`<header><div><h3>${X.esc((P.title || "What's new").replace('{game}', gameName()))}</h3>${sub ? `<div class="sub">${X.esc(sub)}</div>` : ''}</div><button class="close" data-v="close" aria-label="Close">×</button></header>
      <div class="nwList">${days.map(([d, l]) => `${days.length > 1 ? `<h4>${X.esc(dayName(d))}</h4>` : ''}${l.map((x) => row(x)).join('')}`).join('')}</div>
      <div class="btns"><button class="btn" data-v="all">${X.esc(P.allButton || 'All patch notes')}</button><button class="btn primary" data-v="ok">${X.esc(P.button || 'Got it')}</button></div>`, 'news');
  } finally { open = false; }
  markSeen(some); first = false;
  if (pick === 'all') show();
}
/* twice a second: show the pop-up once the map has been quiet for a moment (never over a battle, catch, tutorial or menu) */
export function tick(now = Date.now()) {
  if (!X || open || !C().on || !notes().length) return;
  const s = X.S(); if (!s) return;
  if (!s.news || [...done].some((id) => !s.news.seen.includes(id))) markSeen([]);   // the online save took over
  if (!X.ready() || !X.idle()) { quietAt = 0; return; }
  quietAt = quietAt || now; if (now - quietAt < (C().popup?.settleSeconds ?? 1.5) * 1000) return;
  const some = C().popup?.on === false ? [] : unseen();
  if (some.length) { said = true; popup(some); return; }
  if (!said) { said = true; if (C().quietText) X.toast(C().quietText.replace('{game}', gameName()), 3200); }
}
