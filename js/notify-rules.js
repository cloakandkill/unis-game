/* =====================================================================
   Uni-mons — NOTIFICATIONS: the rules (quiet hours, limits, words)
   =====================================================================
   One copy for everybody: the game (js/notify.js), the notification worker
   on the phone (push-worker.js) and the sender (sender/worker.js). A plain
   script, not a module, because the phone's worker loads it that way.
   Settings and words: js/notify-data.js.

   prefs   { kinds: { id: false }, quiet: { on, from, to }, max, text }   what a player chose
   book    { day, n, by: { kind: n }, last: { tag: time } }               what they already got
   off     minutes to add to UTC for the player's own time (New York in winter: -300)
   ===================================================================== */
(function (G) {
  const MIN = 6e4, DAY = 864e5;
  const fill = (t, v = {}) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? '') + '');
  const localDay = (t, off) => Math.floor((t + off * MIN) / DAY);
  const localMin = (t, off) => Math.floor((((t + off * MIN) % DAY) + DAY) % DAY / MIN);
  const hour = (h, d) => (Number.isFinite(+h) && +h >= 0 && +h <= 24 ? +h : d);

  /* what the player chose, made safe, with the starting values filled in */
  function prefs(D, p) {
    p = p && typeof p === 'object' ? p : {}; const q = p.quiet && typeof p.quiet === 'object' ? p.quiet : {};
    return {
      kinds: Object.fromEntries(D.kinds.map((k) => [k.id, typeof p.kinds?.[k.id] === 'boolean' ? p.kinds[k.id] : k.on !== false])),
      quiet: { on: typeof q.on === 'boolean' ? q.on : D.quiet.on, from: hour(q.from, D.quiet.from), to: hour(q.to, D.quiet.to) },
      max: D.perDay.choices.includes(p.max) ? p.max : D.perDay.start, text: p.text === true,
    };
  }
  function inQuiet(q, t, off) {
    if (!q?.on || q.from === q.to) return false; const m = localMin(t, off), a = q.from * 60, b = q.to * 60;
    return a < b ? m >= a && m < b : m >= a || m < b;
  }
  /* the first moment that isn't quiet */
  function afterQuiet(q, t, off) { if (!inQuiet(q, t, off)) return t; const left = (q.to * 60 - localMin(t, off) + 1440) % 1440 || 1440; return Math.floor(t / MIN) * MIN + left * MIN; }

  const find = (D, say) => { for (const k of D.kinds) if (Object.prototype.hasOwnProperty.call(k.says, say)) return { kind: k, say: k.says[say] }; return null; };
  /* the finished notification. v: { name, uni, n, place, faction, event, text }. who: the friend or landmark it's about */
  function make(D, P, say, v = {}, who = '') {
    const f = find(D, say); if (!f) return null; const W = D.words, vars = { ...v, name: v.name || W.someone, place: v.place || W.place, uni: v.uni || W.buddyName };
    const body = P.text && f.say.text && v.text ? f.say.text : f.say.body;
    return { say, kind: f.kind.id, title: fill(f.say.title, vars).slice(0, 80), body: fill(body, vars).slice(0, 160), tag: who ? `${tagOf(say)}-${who}` : tagOf(say), open: f.say.open + (f.say.open === 'chat' && who ? '.' + who : '') };
  }
  /* an attack and then losing the same landmark is one notification that changes, not two */
  const tagOf = (say) => ({ lost: 'attack', eggs: 'egg', gift_play: 'gift_wait', rewards: 'reward' }[say] || say);

  const freshBook = (b, day) => (b && b.day === day ? b : { day, n: 0, by: {}, last: Object.fromEntries(Object.entries(b?.last || {}).slice(-40)) });
  /* may this one show now? 'ok', or why not: 'off' (switched off), 'soon' (just had one), 'many' (enough for today), 'quiet' */
  function check(D, P, book, n, t, off) {
    const f = find(D, n.say); if (!f || !P.kinds[f.kind.id]) return 'off'; const b = freshBook(book, localDay(t, off)), last = b.last[n.say + '|' + n.tag] || 0;
    if (t - last < (f.say.gapMinutes || 0) * MIN && t >= last) return 'soon';
    if (inQuiet(P.quiet, t, off)) return 'quiet';
    return b.n >= P.max || (b.by[f.kind.id] || 0) >= (f.kind.perDay || 99) ? 'many' : 'ok';
  }
  function count(D, book, n, t, off) {
    const b = freshBook(book, localDay(t, off)), k = find(D, n.say)?.kind.id || 'other';
    b.n++; b.by[k] = (b.by[k] || 0) + 1; b.last[n.say + '|' + n.tag] = t; return b;
  }
  /* what waited during quiet hours: one thing stays itself, several become one line */
  function summary(D, held) {
    if (held.length < 2) return held[0] || null; const by = new Map();
    for (const n of held) { const c = find(D, n.say)?.say.count || ['thing', 'things']; const e = by.get(c[0]) || { c, n: 0 }; e.n++; by.set(c[0], e); }
    const open = new Set(held.map((n) => n.open.split('.')[0]));
    return { say: held[0].say, kind: held[0].kind, title: D.words.summaryTitle, body: [...by.values()].map((e) => `${e.n} ${e.c[e.n > 1 ? 1 : 0]}`).join(', '), tag: 'summary', open: open.size === 1 ? held[0].open.split('.')[0] : 'home' };
  }

  /* ---------- a small notebook on the phone that the game and its worker share (IndexedDB) ---------- */
  const idb = () => new Promise((res, rej) => { const r = G.indexedDB.open('epic-notify', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked')); });
  const run = async (mode, f) => { const db = await idb(); try { return await new Promise((res, rej) => { const tx = db.transaction('kv', mode), out = {}; f(tx.objectStore('kv'), out); tx.oncomplete = () => res(out.v); tx.onerror = tx.onabort = () => rej(tx.error); }); } finally { db.close(); } };
  const store = {
    get: (k) => run('readonly', (s, o) => { const r = s.get(k); r.onsuccess = () => { o.v = r.result; }; }),
    set: (k, v) => run('readwrite', (s) => { s.put(v, k); }),
    /* read, change and write in one go, so the game and its worker never lose each other's changes */
    edit: (k, f) => run('readwrite', (s, o) => { const r = s.get(k); r.onsuccess = () => { o.v = f(r.result); s.put(o.v, k); }; }),
    clear: () => run('readwrite', (s) => { s.clear(); }),
  };

  /* reminders whose time has come. plan: [{ key, at, n }]; done: { key: time }. Picks at most `most` that may show, and counts them.
     Returns { show, done, book }. Too old, switched off or over the limit: marked as done, so it never comes later. */
  function due(D, P, plan, done, book, t, off, most = 2) {
    const show = [], d = { ...done };
    for (const p of [...(plan || [])].sort((a, b) => a.at - b.at)) {
      if (p.at > t || d[p.key]) continue; const w = t - p.at > D.maxLateHours * 36e5 ? 'old' : check(D, P, book, p.n, t, off);
      if (w === 'quiet') continue; if (w === 'ok' && show.length >= most) break;
      d[p.key] = t; if (w === 'ok') { show.push(p.n); book = count(D, book, p.n, t, off); }
    }
    for (const k of Object.keys(d)) if (t - d[k] > 45 * DAY) delete d[k];
    return { show, done: d, book };
  }

  G.NotifyRules = { fill, prefs, inQuiet, afterQuiet, find, make, check, count, summary, due, store, localDay, localMin };
})(typeof self !== 'undefined' ? self : globalThis);
