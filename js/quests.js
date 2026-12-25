/* Daily quests: three quests a day, a reward for each, and a streak reward for finishing all three.
   A finished quest waits until the player claims it (js/rewards.js); the streak counts the day it was finished, claimed or not.
   Settings: QUESTS in js/data.js. Guide: docs/DAILY-QUESTS.md.

   How it works: when a day's quests are made, each one remembers the counter it watches (S.stats,
   read by the same code as the outfit challenges). Progress is how far that counter has moved since.
   So anything that already counts in the game counts for quests, inside or outside the park.
   The quests are the same for a player all day (from the date and their friend code), and swapping one
   picks the next quest from the same list.

   Save: S.quests = { day, list: [{ id, stat, n, base, done, label }], swaps, streak, lastDay, best, total } */
import * as RW from './rewards.js?v=20261225.0246';
let X = null;   // { S(), save(), toast(), openSheet(), closeSheet(), stat(name), items(), sfx(name) }
const Q = () => (typeof QUESTS !== 'undefined' ? QUESTS : { on: false });
const pad = (n) => String(n).padStart(2, '0');
export function today(now = Date.now()) {
  const d = new Date(now - (Q().resetHour || 0) * 3600e3);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function dayBefore(day) { const [y, m, d] = day.split('-').map(Number); const t = new Date(y, m - 1, d - 1); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; }
function rng(seed) { let s = 2166136261; for (const ch of String(seed)) { s ^= ch.charCodeAt(0); s = Math.imul(s, 16777619) >>> 0; }
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pick = (r, list) => { const tot = list.reduce((a, q) => a + (q.weight ?? 1), 0); let x = r() * tot; for (const q of list) { x -= q.weight ?? 1; if (x <= 0) return q; } return list[list.length - 1]; };
function titleType(t) { return typeof TYPES !== 'undefined' && TYPES[t]?.name ? TYPES[t].name : t[0].toUpperCase() + t.slice(1); }

/* make one quest from a pool entry: its number, label and the counter it watches */
function make(def, r) {
  const [lo, hi] = def.n || [1, 1], step = def.step || 1;
  const n = Math.round((lo + Math.floor(r() * (Math.round((hi - lo) / step) + 1)) * step) * 100) / 100;
  const type = def.types ? def.types[Math.floor(r() * def.types.length)] : null;
  const stat = def.stat.replace('{type}', type || '');
  const label = def.text.replace('{n}', n).replace('{type}', type ? titleType(type) : '').replace(/ 1 (\w+?)s\b/, ' 1 $1');
  return { id: def.id, stat, n, base: +X.stat(stat) || 0, done: false, label, reward: X.reward ? X.reward(def.reward, r) : def.reward || {} };   // "amulet:any" becomes a real one now, so the player sees which
}
function newDay(s, day) {
  const r = rng(`${day}|${s.code || s.name || ''}`), pool = Q().pool.filter((q) => q.on !== false), list = [];
  for (let i = 0; i < (Q().perDay || 3) && pool.length; i++) {
    const left = pool.filter((q) => !list.some((l) => l.id === q.id) && (i > 0 || !Q().firstAlwaysEasy || q.easy));
    if (!left.length) break;
    list.push(make(pick(r, left), r));
  }
  s.quests = { ...(s.quests || {}), day, list, swaps: 0 };
}
/* the save might be from before quests: make it right */
export function repair(s) {
  if (!s) return;
  const q = s.quests = s.quests || {};
  q.streak = +q.streak || 0; q.best = +q.best || 0; q.total = +q.total || 0;
  if (!Array.isArray(q.list)) q.list = [];
}

/* called every couple of seconds: new day, progress, rewards */
export function tick() {
  const s = X?.S(); if (!s || !Q().on || !Q().pool?.length) return;
  repair(s);
  const day = today(), q = s.quests;
  if (q.day !== day) {
    if (q.lastDay && q.lastDay !== dayBefore(day) && q.lastDay !== day && q.streak) q.streak = 0;   // a day was missed
    const first = !q.day; newDay(s, day); X.save();
    if (!first) X.toast(`New daily quests are ready (Menu > Daily quests)${q.streak ? `. Streak: ${q.streak} day${q.streak > 1 ? 's' : ''}` : ''}`, 3200);
  }
  let changed = false;
  for (const it of q.list) {
    if (it.done) continue;
    if (value(it) >= it.n) { it.done = true; changed = true; s.stats.questsDone = (s.stats.questsDone || 0) + 1; RW.add({ id: idOf(q.day, it), src: 'quests', p: q.day, title: it.label, items: it.reward }, s); }
  }
  if (changed && q.list.length && q.list.every((it) => it.done) && q.lastDay !== day) {
    q.streak = q.lastDay === dayBefore(day) ? q.streak + 1 : 1; q.lastDay = day; q.best = Math.max(q.best, q.streak); q.total++;
    RW.add({ id: 'streak|' + day, src: 'streak', p: day, title: `All of today's quests done! Streak: ${q.streak} day${q.streak > 1 ? 's' : ''}`, items: streakReward(q.streak).items }, s);
  }
  if (changed) X.save();
}
function value(it) { return Math.max(0, (+X.stat(it.stat) || 0) - it.base); }
export function streakReward(n) {
  const list = Q().streak || [], s = X?.S?.(); if (!list.length) return { items: {} };
  const st = list[(n - 1) % list.length]; return X?.reward ? { ...st, items: X.reward(st.items, rng(`${s?.code || s?.name || ''}|streak|${n}`)) } : st;   // the same random amulet every time it's shown
}
const idOf = (day, it) => `quest|${day}|${it.id}`;
const MINE = ['quests', 'streak'];   // the kinds of reward claimed in this menu (js/rewards-data.js)
function rewardText(items) {
  const names = Object.entries(items || {}).map(([k, v]) => `${v} ${typeof ITEMS !== 'undefined' && ITEMS[k] ? ITEMS[k].name : k}`);
  return names.length ? `You got ${names.join(', ')}.` : '';
}
export function counts() { const q = X?.S()?.quests; return q?.list?.length ? { done: q.list.filter((i) => i.done).length, of: q.list.length, streak: q.streak || 0 } : null; }

/* the Daily quests sheet (Menu) */
export function menuRow() {
  if (!Q().on) return '';
  const c = counts();
  return `<div class="row" id="qRow" style="cursor:pointer"><div class="info"><div class="name">📜 Daily quests ${c ? `${c.done}/${c.of}` : ''}</div><div class="sub">${c?.streak ? `Streak: ${c.streak} day${c.streak > 1 ? 's' : ''}. ` : ''}New quests every day, anywhere you play.</div></div>${RW.tag(MINE)}</div>`;
}
export function wireMenu(body) { body.querySelector('#qRow')?.addEventListener('click', () => open()); }
export function open() {
  tick();
  const s = X.S(), q = s.quests, swapsLeft = Math.max(0, (Q().swapsPerDay ?? 1) - (q.swaps || 0));
  const next = streakReward(q.lastDay === dayBefore(today()) ? q.streak + 1 : 1);   // what finishing today would give
  const rows = q.list.map((it, i) => {
    const v = Math.min(value(it), it.n), pct = Math.round(v / it.n * 100), shown = Number.isInteger(it.n) ? v : v.toFixed(1);
    const id = idOf(q.day, it), wait = RW.waiting(id);
    return `<div class="row"${wait ? ' style="border-color:#ffd84a"' : ''}><div class="info"><div class="name">${it.done && !wait ? '✅ ' : ''}${it.label}</div>
      <div style="height:8px;border-radius:4px;background:rgba(127,127,127,.25);margin:6px 0"><div style="height:8px;border-radius:4px;width:${pct}%;background:${it.done ? '#3ec46d' : '#e8c35a'}"></div></div>
      <div class="sub">${shown} / ${it.n}. Reward: ${rewardText(it.reward).replace('You got ', '').replace(/\.$/, '')}</div>
      ${!it.done && swapsLeft ? `<button class="btn" data-swap="${i}" style="margin-top:6px">Swap this quest</button>` : ''}</div>${wait ? RW.button(id) : ''}</div>`;
  }).join('');
  const body = X.openSheet('Daily quests', `<div id="quRoot"></div>${RW.bar(MINE)}${RW.rows('streak')}${rows}${RW.rows('quests', (e) => e.p !== q.day)}
    <h4>Streak</h4><p class="note">Finish all three quests in a day to keep your streak. It counts even if you claim them later. ${q.streak ? `You're on ${q.streak} day${q.streak > 1 ? 's' : ''} (best ${q.best}).` : 'Start one today!'}
    ${q.lastDay === today() ? 'Today is done: new quests tomorrow.' : `Today's streak reward: ${rewardText(next.items).replace('You got ', '').replace(/\.$/, '')}.`}</p>
    <p class="note">${swapsLeft ? `You can swap ${swapsLeft} quest${swapsLeft > 1 ? 's' : ''} today.` : 'No swaps left today.'} New quests arrive at ${(Q().resetHour || 0) === 0 ? 'midnight' : `${Q().resetHour}:00`}.</p>`);
  body.querySelectorAll('[data-swap]').forEach((b) => b.addEventListener('click', () => swap(+b.dataset.swap)));
}
export function swap(i) {
  const s = X.S(), q = s.quests, it = q.list[i];
  if (!it || it.done || (q.swaps || 0) >= (Q().swapsPerDay ?? 1)) return false;
  q.swaps = (q.swaps || 0) + 1;
  const r = rng(`${q.day}|${s.code || s.name || ''}|swap${q.swaps}`), pool = Q().pool.filter((d) => d.on !== false && !q.list.some((l) => l.id === d.id));
  if (!pool.length) return false;
  q.list[i] = make(pick(r, pool), r); X.save(); open(); return true;
}
export function init(ctx) {
  X = ctx; const live = (p) => p === today(), show = () => open();
  RW.source('quests', { open: show, live, redraw: () => { const r = document.getElementById('quRoot'); if (r && !document.getElementById('sheet').classList.contains('hidden')) { const b = r.closest('.body'), y = b?.scrollTop || 0; open(); if (b) b.scrollTop = y; } } });
  RW.source('streak', { open: show, live });
}
