/* =====================================================================
   EPIC: amulets. Use one up and Unis of a kind come to you for a while.
   Everything a designer changes is AMULETS in js/data.js; the pictures are
   js/amulet-art.js; the guide is docs/AMULETS.md.
   =====================================================================
   How it works
     · An amulet is an item (kind "amulet"). Using it takes one from the bag
       and sets S.amulet = { id, at, until } (times in ms, from the shared
       clock), which is saved with the game, so it carries on after a reload.
     · While it works, game.js asks for a third spawn layer next to the shared
       world and the faction boost: layer() gives its numbers, matches() says
       which Unis may come. Its rolls are seeded with the player's friend code,
       the amulet, the square and the time, so a reload brings back the same
       ones, and other players' worlds don't change.
     · Unis that were already called stay until their own time is up after the
       amulet ends (allows()).
     · Every rule for wild Unis is still game.js's: the same pool, the same
       rarity odds, park-only Unis only in the park.
     · The round button bottom left shows the amulet and its time; tapping it
       (or the Bag) opens the Amulets page.
   S.amuletGift: 1 once the welcome gift was given. S.stats.amulets: how many used. */
import { amuletSvg } from './amulet-art.js?v=20261224.2334';

let X = null;   // from game.js: { S(), save(), toast(), modal(), openSheet(), closeSheet(), now(), idle(), located(), canCome(a), sfx(), burst(colour), typeChip(t), refreshBag() }
const D = () => (typeof AMULETS !== 'undefined' ? AMULETS : { on: false, list: [] });
const MIN = 60e3;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BY = Object.fromEntries((D().list || []).map((a) => [a.id, a]));
export const on = () => D().on !== false;
export const byId = (id) => BY[id] || null;
export const minutesOf = (a) => a.minutes || D().minutes || 30;
const maxMs = (a) => Math.max(minutesOf(a), D().maxMinutes || 0) * MIN;

export function init(ctx) { X = ctx; ensureDom(); }
/* an old, copied or hand-edited save: keep only an amulet that makes sense */
export function repair(s, now = Date.now()) {
  const a = s.amulet; if (!a) return;
  if (!BY[a.id] || !Number.isFinite(a.until) || !Number.isFinite(a.at)) { delete s.amulet; return; }
  a.until = Math.min(a.until, now + maxMs(BY[a.id]));   // a phone whose clock was wrong can't keep one forever
}

/* ---------- which one is working ---------- */
export const left = () => { const c = X?.S()?.amulet; return on() && c && BY[c.id] ? Math.max(0, c.until - X.now()) : 0; };
export const active = () => (left() > 0 ? BY[X.S().amulet.id] : null);
/* does this base Uni fit an amulet? Every line in `attracts` has to fit; `unis` always do */
export function matches(a, u) {
  const m = a.attracts || {}; if ((m.unis || []).includes(u.id)) return true;
  const lines = [m.lands && m.lands.includes(u.land), m.types && u.types.some((t) => m.types.includes(t)), m.rarities && m.rarities.includes(u.rarity)].filter((x) => x !== undefined);
  return lines.length > 0 && lines.every(Boolean);
}

/* ---------- the spawn layer (worldGridTick and cellRoll in game.js) ----------
   A called Uni's id starts with "a-<amulet id>:". */
const slotMs = () => (D().spawn?.slotMinutes || 5) * MIN;
export const isCalled = (gid) => !!gid && gid.startsWith('a-');
export const ofKind = (kind) => (kind.startsWith('a-') ? BY[kind.slice(2)] : null);
/* { kind, C } while an amulet works, and a little longer so the last Unis it called can stay out their time */
export function layer() {
  const c = X?.S()?.amulet, a = on() && c && BY[c.id], sp = D().spawn; if (!a || !sp || X.now() > c.until + slotMs()) return null;
  const k = a.strength ?? 1;
  return { kind: 'a-' + a.id, C: { ...sp, chance: Math.min(1, sp.chance * k), realChance: Math.min(1, (sp.realChance ?? sp.chance) * k) } };
}
export const allows = (o) => o.start < (X.S().amulet?.until ?? 0);

/* ---------- using one ---------- */
export async function use(id) {
  const s = X.S(), a = BY[id]; if (!a || !on() || !(s.items[id] > 0)) return false;
  if (!X.located()) { X.toast('Amulets need your location, so Unis know where to find you. It stays in your bag.', 3200); return false; }
  if (!X.canCome(a)) { X.toast('Nothing this amulet calls can appear here. It stays in your bag.', 3000); return false; }
  const cur = active(), now = X.now(), add = minutesOf(a) * MIN;
  if (cur && cur.id === id && left() + MIN > maxMs(a)) { X.toast(`Your ${a.name} already has the longest time it can hold.`, 2800); return false; }
  if (cur && cur.id !== id) {
    const ok = await X.modal('Swap amulets?', `Your ${cur.name} still has ${timeText(left())} left. Only one amulet works at a time, so that time would be lost.`, [{ label: `Use ${a.name}`, value: 1, cls: 'primary' }, { label: 'Keep the one I have', value: 0 }], `<div style="margin:0 auto 8px">${amuletSvg({ art: cur.art, colour: cur.colour }, 64)} ${amuletSvg({ art: a.art, colour: a.colour }, 84)}</div>`);
    if (!ok || !(s.items[id] > 0) || X.S() !== s) return false;
  }
  s.items[id]--;
  s.amulet = cur && cur.id === id ? { id, at: s.amulet.at, until: Math.min(s.amulet.until + add, now + maxMs(a)) } : { id, at: now, until: now + add };
  s.stats.amulets = (s.stats.amulets || 0) + 1; G_.ended = false;
  X.save(); X.sfx('amulet'); X.burst(a.colour); update(true);
  X.toast(cur && cur.id === id ? `More time for your ${a.name}: ${timeText(left())} left.` : `Your ${a.name} glows! ${callsText(a)} are on their way, for ${timeText(left())}.`, 3600);
  return true;
}
const G_ = { ended: false, giftBusy: false };

/* ---------- ways to get one ---------- */
/* a month-day window every year; "12-15" to "01-03" goes over New Year */
export function inSeason(a, t = X ? X.now() : Date.now()) {
  const w = a.season; if (!w || !w.from || !w.to) return true;
  const d = new Date(t), k = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return w.from <= w.to ? k >= w.from && k <= w.to : k >= w.from || k <= w.to;
}
const pick = (list, w, r) => { const tot = list.reduce((s, x) => s + w(x), 0); if (!(tot > 0)) return null; let v = r() * tot; for (const x of list) { v -= w(x); if (v < 0) return x; } return list[list.length - 1]; };
/* a random amulet: from a land's own set, or any */
export function randomId(land = null, r = Math.random) {
  if (!on()) return null;
  const list = D().list.filter((a) => inSeason(a)), w = land ? (a) => a.from?.chest?.[land] || 0 : (a) => a.from?.any || 0;
  return pick(list, w, r)?.id || null;
}
/* "amulet:any", "amulet:gloom" and "amulet:faction" in a reward list become a real amulet */
export function resolve(items, r = Math.random) {
  const out = {};
  for (const [k, n] of Object.entries(items || {})) {
    if (!k.startsWith('amulet:')) { out[k] = (out[k] || 0) + n; continue; }
    const what = k.slice(7), id = randomId(what === 'any' ? null : what === 'faction' ? X?.S()?.faction : what, r);
    if (id) out[id] = (out[id] || 0) + n;
  }
  return out;
}
/* chests: adds one to `got` now and then */
export function chestFind(land, got) { if (on() && Math.random() < (D().chestChance || 0)) { const id = randomId(land); if (id) got[id] = (got[id] || 0) + 1; } }
/* land leaders and group bosses: one of that land's amulets now and then */
export async function winReward(who, land, say) {
  if (!on() || Math.random() >= ((who === 'leader' ? D().leaderChance : D().bossChance) || 0)) return;
  const id = randomId(land); if (!id) return;
  const s = X.S(); s.items[id] = (s.items[id] || 0) + 1; X.save(); await say(`You found an amulet: ${BY[id].name}!`);
}
/* the welcome gift: once for every player, when the map is free */
async function gift() {
  const s = X.S(), g = D().welcome; if (!on() || !g || !s || s.amuletGift || G_.giftBusy) return;
  if (!X.idle()) { G_.quiet = 0; return; }
  G_.quiet = G_.quiet || Date.now(); if (Date.now() - G_.quiet < 5000) return;   // the map has been quiet for a moment, so the "What's new" pop-up goes first
  const got = resolve(g), id = Object.keys(got).find((k) => BY[k]); s.amuletGift = 1;
  for (const [k, n] of Object.entries(got)) if (ITEMS[k]) s.items[k] = (s.items[k] || 0) + n;
  X.save(); if (!id) return;
  const a = BY[id]; G_.giftBusy = true;
  const v = await X.modal('An amulet for you!', `Use it and ${callsText(a)} come looking for you for ${minutesOf(a)} minutes, wherever you play. You can find more in chests, daily quests and boss fights.`, [{ label: 'Use it now', value: 1, cls: 'primary' }, { label: 'Keep it for later', value: 0 }], `<div style="margin:0 auto 8px">${amuletSvg({ art: a.art, colour: a.colour }, 120)}</div><div style="font-weight:700;font-size:18px;margin-bottom:14px">${esc(a.name)}</div>`);
  G_.giftBusy = false; if (v) use(id);
}

/* ---------- words ---------- */
export function timeText(ms) { const m = Math.ceil(ms / MIN); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} minute${m === 1 ? '' : 's'}`; }
const clock = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
const list = (a, word = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`);
export function callsText(a) {
  if (a.calls) return a.calls;   // your own words for unusual amulets
  const m = a.attracts || {}, parts = [m.rarities && list(m.rarities.map((r) => RARITY[r]?.label || r), 'or'), m.types && list(m.types.map((t) => TYPES[t]?.label || t), 'and')].filter(Boolean).join(' ');
  if (!m.types && !m.lands && !m.rarities) return list((m.unis || []).map((id) => X.nameOf(id)));
  return `${[parts, m.lands && list(m.lands.map((l) => LANDS[l]?.name || l))].filter(Boolean).join(' ')} Unis`;
}
const chips = (a) => { const m = a.attracts || {}; return [...(m.types || []).map((t) => TYPES[t] && `<span class="tag" style="background:${TYPES[t].colour}">${TYPES[t].label}</span>`), ...(m.lands || []).map((l) => LANDS[l] && `<span class="tag" style="background:color-mix(in srgb,${LANDS[l].colour} 70%,#000)">${esc(LANDS[l].name)}</span>`)].filter(Boolean).join(' '); };
/* one line for the bag, under the name */
export const bagLine = (id) => { const a = BY[id]; return a ? `<div class="sub">${chips(a)} ${minutesOf(a)} min</div>` : ''; };
const whereText = (a) => {
  const c = Object.keys(a.from?.chest || {}).filter((l) => LANDS[l]).map((l) => LANDS[l].name), w = [];
  if (c.length) w.push(`${list(c)} chests${D().leaderChance || D().bossChance ? ' and bosses' : ''}`); if (a.from?.any) w.push('daily quests');
  return w.length ? `From ${w.join(', ')}` : 'A special gift';
};

/* ---------- the Amulets page ---------- */
export function open() {
  const s = X.S(), cur = active(), L = left(), owned = D().list.filter((a) => s.items[a.id] > 0), rest = D().list.filter((a) => !(s.items[a.id] > 0) && (inSeason(a) || a.season?.alwaysShow));
  const row = (a) => { const n = s.items[a.id] || 0; return `<div class="row amuRow ${n ? '' : 'none'}" style="--ac:${a.colour}">${amuletSvg({ art: a.art, colour: a.colour }, 54)}<div class="info"><div class="name">${esc(a.name)}${n ? ` <span class="sub">× ${n}</span>` : ''}</div><div class="sub">${chips(a)} ${minutesOf(a)} min</div><div class="sub">${esc(n ? a.desc : whereText(a))}</div></div>${n ? `<button class="btn" data-amu="${a.id}">${cur?.id === a.id ? 'Add time' : 'Use'}</button>` : ''}</div>`; };
  const body = X.openSheet('Amulets', `${cur ? `<div class="row amuNow" style="--ac:${cur.colour}">${amuletSvg({ art: cur.art, colour: cur.colour }, 76)}<div class="info"><div class="name" style="font-size:18px">${esc(cur.name)}</div><div class="sub">${esc(callsText(cur))} are coming to you.</div><div class="bar"><i data-amubar style="width:${barPct()}%;background:${cur.colour}"></i></div><div class="sub"><b data-amuleft>${clock(L)}</b> left</div></div></div>` : ''}
    <p class="note">Use an amulet and extra Unis of its kind come looking for you, wherever you play. Only you see them. One works at a time, and its time keeps running while the game is closed.</p>
    ${owned.length ? `<h4>In your bag</h4>${owned.map(row).join('')}` : ''}${rest.length ? `<h4>${owned.length ? 'More to find' : 'Amulets to find'}</h4>${rest.map(row).join('')}` : ''}`);
  body.scrollTop = 0;
  body.querySelectorAll('[data-amu]').forEach((b) => b.onclick = async () => { const had = active(); if (await use(b.dataset.amu)) { if (had?.id === b.dataset.amu) open(); else X.closeSheet(); } });
}
const barPct = () => { const c = X.S().amulet; return c ? Math.max(0, Math.min(100, left() / Math.max(1, c.until - c.at) * 100)) : 0; };

/* ---------- the button on the map, and the once-a-second check ---------- */
function ensureDom() {
  if (typeof document === 'undefined' || document.getElementById('amuBtn')) return;
  const st = document.createElement('style'); st.id = 'amuStyle';
  st.textContent = `#amuBtn{position:absolute;left:12px;bottom:calc(env(safe-area-inset-bottom) + 92px);z-index:21;width:58px;height:58px;border-radius:50%;border:2.5px solid var(--line);padding:0;box-shadow:0 3px 0 var(--line);background:conic-gradient(var(--ac) var(--p,100%),color-mix(in srgb,var(--ac) 18%,var(--panel)) 0);display:grid;place-items:center;color:var(--txt);font:inherit}
#amuBtn .in{position:absolute;inset:4px;border-radius:50%;background:var(--panel);display:grid;place-items:center}#amuBtn .amuPic{width:40px;height:40px;margin-top:-6px;display:block}
#amuBtn .t{position:absolute;left:50%;bottom:-7px;transform:translateX(-50%);background:var(--panel);border:2px solid var(--line);border-radius:999px;font-size:11px;font-weight:700;line-height:15px;padding:0 6px;font-variant-numeric:tabular-nums;white-space:nowrap}
#amuBtn.soon{animation:amuSoon 1s ease-in-out infinite}@keyframes amuSoon{50%{box-shadow:0 3px 0 var(--line),0 0 0 5px color-mix(in srgb,var(--ac) 55%,transparent)}}
.amuRow .amuPic,.amuNow .amuPic{flex:none}.amuRow.none .amuPic{filter:grayscale(.4) opacity(.7)}.amuNow{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 20%,var(--panel2))}`;
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = 'amuBtn'; b.className = 'hidden'; b.type = 'button'; b.onclick = () => open();
  (document.getElementById('app') || document.body).insertBefore(b, document.getElementById('permCard') || null);
}
let shown = '';
export function update() {
  const b = document.getElementById('amuBtn'); if (!b || !X?.S()) return;
  const a = active(), L = left(); b.classList.toggle('hidden', !a);
  if (a) {
    if (shown !== a.id) { shown = a.id; b.innerHTML = `<span class="in">${amuletSvg({ art: a.art, colour: a.colour }, 40)}</span><span class="t"></span>`; b.style.setProperty('--ac', a.colour); }
    const t = b.querySelector('.t'), c = L > 60 * MIN ? timeText(L).replace(' min', 'm').replace(' h', 'h') : clock(L); if (t.textContent !== c) t.textContent = c;
    b.style.setProperty('--p', barPct().toFixed(1) + '%'); b.classList.toggle('soon', L < (D().show?.soonMinutes ?? 2) * MIN);
    b.setAttribute('aria-label', `${a.name}, ${timeText(L)} left. Tap for your amulets.`);
    const bar = document.querySelector('[data-amubar]'); if (bar) { bar.style.width = barPct() + '%'; document.querySelector('[data-amuleft]').textContent = clock(L); }
  } else shown = '';
}
/* from the game loop, about twice a second while the map shows */
export function tick() {
  const s = X?.S(); if (!s) return;
  update();
  const c = s.amulet;
  if (c && X.now() >= c.until && !c.over) { c.over = 1; X.save(); X.sfx('amuletEnd'); X.toast(`Your ${BY[c.id]?.name || 'amulet'} has faded.${s.items[c.id] > 0 ? ` You have ${s.items[c.id]} more.` : ''}`, 3200); }
  if (c && X.now() > c.until + 2 * slotMs()) { delete s.amulet; X.save(); }
  gift();
}
/* what the 3D map shows: a glow around the player while one works */
export const auraColour = () => (D().show?.aura === false ? null : active()?.colour || null);
export const underColour = (gid) => (D().show?.underUnis === false || !isCalled(gid) ? null : BY[gid.slice(2).split(':')[0]]?.colour || null);
/* dev tools */
export function devLeft(seconds) { const c = X.S().amulet; if (!c || !active()) return false; c.until = X.now() + seconds * 1000; X.save(); update(); return true; }
