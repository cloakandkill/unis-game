/* =====================================================================
   EPIC / UNIS — TRAINER OUTFITS, CHALLENGES & CUSTOMIZE SCREEN
   Everything is driven by OUTFITS and CHALLENGES at the end of data.js
   (guide: docs/OUTFITS.md). This module:
     · keeps the player's look + wardrobe in the save (S.look, S.wardrobe)
     · dresses every explorer model (models.js playerModel calls the hooks
       registered here): base parts live in models/explorer/base.glb, the rest are
       lazy-loaded from models/outfit/<part>.glb and bound to the same
       skeleton by bone name, recoloured from data.js
     · tracks challenges (stats from S.stats + the collection) and unlocks
       rewards, rolls rare outfit finds in chests
     · draws the customize sheet with a live rotating 3D preview
   game.js only calls: init, repairOutfit, check, chestFind, chestFindRow,
   visit, publicLook, avatarSvg, openCustomize, devUnlockAll, menuRow.
   ===================================================================== */
import * as HOL from './holidays.js?v=20261225.0308';   // holiday pieces: how to get them (docs/HOLIDAYS.md)
import * as EVO from './evolve.js?v=20261225.0308';
import * as RW from './rewards.js?v=20261225.0308';   // a finished challenge waits there until the player claims it (docs/REWARDS.md)
import * as THREE from 'three';
import * as PIC from './portraits.js?v=20261225.0308';
import * as WEAR from './wear.js?v=20261225.0308';           // fits the pieces to each other and to the body
import { playerModel, dressPlayer, blobShadow, disposeTree } from './models.js?v=20261225.0308';


const D = typeof OUTFITS !== 'undefined' ? OUTFITS : { slots: [], items: [], parts: {}, skinTones: [], hairColours: [], eyeColours: [], defaultLook: {} };
const CH = typeof CHALLENGES !== 'undefined' ? CHALLENGES : [];
const ITEM = Object.fromEntries(D.items.map((i) => [i.id, i]));
const PIECES = D.items.filter((i) => !D.slots.find((s) => s.id === i.slot)?.free);   // what counts as an outfit piece (face shapes are free and don't)
const SLOT = Object.fromEntries(D.slots.map((s) => [s.id, s]));
const HEX = /^#[0-9a-f]{6}$/i;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rarityOf = (it) => (typeof RARITY !== 'undefined' && RARITY[it.rarity]) || { label: it.rarity || '', colour: '#9aa4ad' };
const landName = (l) => (typeof LANDS !== 'undefined' && LANDS[l]?.name) || l;

let X = null;   // context from game.js: { S(), save(), toast(), modal(), openSheet(), closeSheet(), idle(), faction() }
const S = () => X?.S?.() || null;

/* ---------- data checks (console only, so a typo in data.js is easy to find) ---------- */
for (const it of D.items) {
  if (!SLOT[it.slot]) console.warn('[outfits] item', it.id, 'has unknown slot', it.slot);
  if (!D.parts[it.part]) console.warn('[outfits] item', it.id, 'has unknown part', it.part);
  if (it.unlock?.challenge && !CH.some((c) => c.id === it.unlock.challenge)) console.warn('[outfits] item', it.id, 'names unknown challenge', it.unlock.challenge);
}

/* =============================== save =============================== */
/* S.look     { skin, hairColour, eyes, hair, hat, face, top, bottoms, shoes, back, neck, var: { itemId: variant } }
   S.wardrobe { owned: { itemId: 1 }, done: { challengeId: time }, fresh: { itemId: 1 }, pity: n }
   S.stats    + wins, lands { land: 1 }, chestsBy { land: n }                                         */
export function repairOutfit(s) {
  s.stats = s.stats || {};
  s.stats.wins = +s.stats.wins || 0;
  if (!s.stats.lands || typeof s.stats.lands !== 'object') s.stats.lands = {};
  if (!s.stats.chestsBy || typeof s.stats.chestsBy !== 'object') s.stats.chestsBy = {};
  const w = s.wardrobe = s.wardrobe && typeof s.wardrobe === 'object' ? s.wardrobe : {};
  w.owned = clean(w.owned, (k) => ITEM[k]); w.done = clean(w.done, (k) => CH.some((c) => c.id === k)); w.fresh = clean(w.fresh, (k) => ITEM[k]);
  w.pity = +w.pity || 0;
  s.look = sanitizeLook(s.look, (id) => ownedIn(s, id));
  return s;
}
function clean(o, ok) { const r = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (ok(k)) r[k] = v; return r; }
const ownedIn = (s, id) => !!ITEM[id] && (ITEM[id].unlock === 'start' || !!s?.wardrobe?.owned?.[id]);
export const owns = (id) => ownedIn(S(), id);
export const item = (id) => ITEM[id] || null;
export { rarityOf };
export function reveal(id, why) { if (ITEM[id]) { QUEUE.push({ it: ITEM[id], why }); pump(); } }   // the "New outfit piece!" pop-up

/* a look that only uses items that exist (and pass `ok`); missing slots get the default */
function sanitizeLook(l, ok = () => true) {
  const d = D.defaultLook, out = { var: {} };
  l = l && typeof l === 'object' ? l : {};
  out.skin = HEX.test(l.skin) ? l.skin : d.skin;
  out.hairColour = HEX.test(l.hairColour) ? l.hairColour : d.hairColour;
  out.eyes = HEX.test(l.eyes) ? l.eyes : d.eyes;
  out.hairTip = HEX.test(l.hairTip) ? l.hairTip : null;
  for (const sl of D.slots) {
    const v = l[sl.id];
    if (v === null && sl.none) out[sl.id] = null;
    else if (v && ITEM[v] && ITEM[v].slot === sl.id && ok(v)) out[sl.id] = v;
    else out[sl.id] = d[sl.id] ?? null;
  }
  if (l.var && typeof l.var === 'object') for (const [k, v] of Object.entries(l.var)) if (ITEM[k]?.variants && Number.isInteger(v) && v >= 0 && v <= ITEM[k].variants.length) out.var[k] = v;
  return out;
}
const myLook = () => S()?.look || sanitizeLook(null);

/* =============================== colours =============================== */
function itemColours(it, v) {
  const c = { ...(it.colours || it.variants?.[0] || {}) };
  if (v && it.variants?.[v - 1]) Object.assign(c, it.variants[v - 1]);   // variant 0 = the item's own colours, 1.. = variants[0..]
  delete c.name; return c;
}
/* palette dict the models are recoloured with (sources: skin, hair, eyes, <slot>.main/trim/detail) */
export function lookColours(look, faction) {
  const c = { skin: look.skin, hair: look.hairColour, tip: look.hairTip || look.hairColour, eyes: look.eyes, faction };
  for (const sl of D.slots) {
    const it = ITEM[look[sl.id]]; if (!it) continue;
    for (const [k, v] of Object.entries(itemColours(it, look.var?.[it.id]))) c[`${sl.id}.${k}`] = v === 'faction' ? faction : v;
  }
  return c;
}

PIC.setup({ data: D, items: ITEM, clean: (l) => sanitizeLook(l), files: WEAR.filesOf, mine: () => myLook(), faction: () => X?.faction?.() || '#3d8ef0', colours: itemColours });
WEAR.setup({ data: D, items: ITEM, mine: () => myLook(), clean: (l) => sanitizeLook(l), colours: lookColours });
/* put the new look on every model of your explorer (map, previews) */
function redressSelf() {
  for (const h of WEAR.SELF) { if (!h.parent) { WEAR.SELF.delete(h); continue; } dressPlayer(h, h.userData.trainer?.colour || X?.faction?.()); }
  refreshChip();
}
/* preload the files of the current look so the map model appears dressed */
export const preloadLook = (look = myLook()) => WEAR.preload(look);

/* =============================== challenges =============================== */
function statValue(stat, s = S()) {
  if (!s) return 0;
  const [k, arg] = String(stat).split(':'), st = s.stats || {};   // every form counts as its own Uni (UNI_COUNTS in data.js)
  switch (k) {
    case 'dex': return EVO.differentForms(s);
    case 'level': return Math.max(0, ...(s.unis || []).map((u) => u.lvl || 0));
    case 'lands': return Object.keys(st.lands || {}).length;
    case 'caughtType': return EVO.caughtTotal(s, (u) => (u.types || []).includes(arg));
    case 'caughtLand': return EVO.caughtTotal(s, (u) => u.land === arg);
    case 'caughtRarity': return EVO.caughtTotal(s, (u) => u.rarity === arg);
    case 'dexLand': return EVO.differentForms(s, (u) => u.land === arg);
    case 'chestsLand': return (st.chestsBy || {})[arg] || 0;
    default: return +st[k] || 0;
  }
}
function goalOf(c) {
  if (c.goal === 'all') { const [, arg] = String(c.stat).split(':'); return EVO.formsIn(arg) || 1; }
  return +c.goal || 1;
}
export const statOf = (stat) => statValue(stat);   // also used by daily quests (js/quests.js)
export function progress(c) { const g = goalOf(c), v = statValue(c.stat); return { value: Math.min(v, g), goal: g, done: !!S()?.wardrobe?.done?.[c.id] || v >= g }; }
const rewardsOf = (c) => D.items.filter((i) => i.unlock?.challenge === c.id);

const claimId = (cid) => 'ch|' + cid;
const QUEUE = []; let checking = false;
/* called after every save: completes challenges that are now met. Their pieces are claimed in Customize > Challenges */
export function check() {
  const s = S(); if (!s?.wardrobe || checking) return;
  checking = true; const got = [];
  try {
    for (const c of CH) {
      if (s.wardrobe.done[c.id]) { if (!RW.waiting(claimId(c.id))) for (const it of rewardsOf(c)) if (grant(it.id)) got.push(c); continue; }   // claimed before but not in the wardrobe (an older version of the game drops pieces it doesn't know): given again
      if (statValue(c.stat, s) < goalOf(c)) continue;
      s.wardrobe.done[c.id] = Date.now();
      const fits = rewardsOf(c).filter((it) => !ownedIn(s, it.id)).map((it) => it.id);
      if (fits.length) RW.add({ id: claimId(c.id), src: 'challenges', title: c.name, outfits: fits }, s);
      got.push(c); if (!rewardsOf(c).length) X?.toast?.(`Challenge complete: ${c.name}`, 3200);
    }
    if (got.length) X?.save?.();
  } finally { checking = false; }
}
/* the outfit pieces a land leader can give (LEADERS in data.js) */
export const leaderPieces = (lid) => D.items.filter((i) => i.unlock?.leader === lid);
export const raidPieces = () => D.items.filter((i) => i.unlock?.raid);
export function grant(id) {
  const s = S(); if (!s || !ITEM[id] || ownedIn(s, id)) return false;
  s.wardrobe.owned[id] = 1; s.wardrobe.fresh[id] = 1; return true;
}
/* show unlock reveals one at a time, only when nothing else is on screen */
let pumpTimer = null;
function pump() {
  if (pumpTimer || !QUEUE.length) return;
  pumpTimer = setInterval(async () => {
    if (!QUEUE.length) { clearInterval(pumpTimer); pumpTimer = null; return; }
    if (!X?.idle?.()) return;
    clearInterval(pumpTimer); pumpTimer = null;
    const { it, why } = QUEUE.shift();
    const r = rarityOf(it);
    const v = await X.modal('New outfit piece!', '', [{ label: 'Wear it', value: 'wear', cls: 'primary' }, { label: 'Later', value: 0 }],
      `<div class="czReveal">${iconHtml(it, 0, 120)}</div><h3 style="margin:4px 0">${esc(it.name)}</h3><div class="rar" style="color:${r.colour}">${esc(r.label)} · ${esc(SLOT[it.slot]?.label || '')}</div><p>${esc(why)}</p>`);
    if (v === 'wear') equip(it.id);
    pump();
  }, 700);
}

/* ---------- hooks from game.js ---------- */
export function visit(land) { const s = S(); if (!s || !land) return; if (!s.stats.lands) s.stats.lands = {}; if (!s.stats.lands[land]) { s.stats.lands[land] = 1; X?.save?.(); } }
/* a chest of `land` was opened: maybe a rare outfit find. Returns the item or null */
export function chestFind(land) {
  const s = S(); if (!s?.wardrobe) return null;
  s.stats.chestsBy[land] = (s.stats.chestsBy[land] || 0) + 1;
  const pool = D.items.filter((i) => (i.unlock?.chest === land || i.unlock?.chest === 'any') && !ownedIn(s, i.id) && (i.unlock.weight ?? 1) > 0);
  if (!pool.length) return null;
  const lucky = Math.random() < (D.chestFindChance || 0) || (D.chestPity > 0 && s.wardrobe.pity + 1 >= D.chestPity);
  if (!lucky) { s.wardrobe.pity++; return null; }
  let r = Math.random() * pool.reduce((n, i) => n + (i.unlock.weight ?? 1), 0), pick = pool[pool.length - 1];
  for (const i of pool) { r -= i.unlock.weight ?? 1; if (r <= 0) { pick = i; break; } }
  s.wardrobe.pity = 0; grant(pick.id);
  setTimeout(() => X?.toast?.(`Rare find: ${pick.name}! Wear it from Customize.`, 3400), 400);
  return pick;
}
export function chestFindRow(it, label = 'Rare find') {
  if (!it) return '';
  const r = rarityOf(it);
  return `<div class="row czFind">${iconHtml(it, 0, 44)}<div class="info"><div class="name">${esc(label)}: ${esc(it.name)}</div><div class="sub"><span style="color:${r.colour}">${esc(r.label)}</span> outfit piece · ${esc(SLOT[it.slot]?.label || '')}</div></div></div>`;
}
/* what other players see on your card */
export const cleanLook = (look) => sanitizeLook(look);   // someone else's look from their public card, made safe to draw
export function publicLook() { const l = myLook(); const v = {}; for (const sl of D.slots) if (l.var[l[sl.id]]) v[l[sl.id]] = l.var[l[sl.id]]; return { ...l, var: v }; }   // only the colours of what you wear
export function devUnlockAll() {
  const s = S(); if (!s) return 0; let n = 0;
  for (const it of D.items) if (grant(it.id)) n++;
  X?.save?.(); X?.toast?.(n ? `Unlocked ${n} outfit pieces` : 'You already own every outfit piece'); return n;
}

/* =============================== equipping =============================== */
function equip(id, variant) {
  const s = S(), it = ITEM[id]; if (!s || !it || !ownedIn(s, id)) return false;
  s.look[it.slot] = id; if (variant !== undefined) s.look.var[id] = variant;
  delete s.wardrobe.fresh[id];
  X?.save?.(); redressSelf(); return true;
}
export const wear = (id) => equip(id);   // the faction screen's Wear buttons
function setLook(patch) { const s = S(); if (!s) return; Object.assign(s.look, patch); s.look = sanitizeLook(s.look, (id) => ownedIn(s, id)); X?.save?.(); redressSelf(); }

/* =============================== 2D art =============================== */
/* the picture of a piece and the round portrait of an explorer (js/portraits.js) */
export const iconHtml = (it, variant = 0, size = 64) => it ? PIC.icon(it, variant, size) : '';
export const avatarSvg = (look, faction, size) => PIC.face(look, faction, size);
function refreshChip() { const el = typeof document !== 'undefined' && document.getElementById('medot'); if (el && S()) { el.innerHTML = avatarSvg(myLook(), X?.faction?.(), 30); el.classList.add('czDot'); } }

/* =============================== customize sheet =============================== */
let PV = null;          // { r, scene, cam, model, colour } — one small preview renderer, kept for reuse
const UI = { tab: 'hair', sel: null, tryOn: null, yaw: -.5, spin: true, look: null };
function unlockText(it) {
  const u = it.unlock;
  if (u === 'start') return 'Yours from the start';
  if (u?.challenge) { const c = CH.find((x) => x.id === u.challenge); return c ? `Challenge: ${c.name} — ${c.desc}` : 'Challenge reward'; }
  if (u?.holiday) return HOL.unlockText(it, Date.now());
  if (u?.raid) return 'A chance after beating a ritual boss';
  if (u?.faction) return `${typeof LANDS !== 'undefined' ? LANDS[u.faction]?.faction : u.faction} rank ${u.rank} (Menu > Faction)`;
  if (u?.champion) return `For ${typeof LANDS !== 'undefined' ? LANDS[u.champion]?.faction : u.champion} players when their faction is the best of the week (Menu > Faction)`;
  if (u?.leader) { const L = typeof LEADERS !== 'undefined' && LEADERS.list.find((x) => x.id === u.leader); return L ? `A chance after each fight with ${L.name} (only at Epic Universe: land leaders are in the park)` : 'Land leader reward (only at Epic Universe)'; }
  if (u?.chest) return u.chest === 'any' ? 'Rare find in any chest' : `Rare find in ${landName(u.chest)} chests (${(typeof LANDS !== 'undefined' && LANDS[u.chest]?.chest?.name) || 'chests'})`;
  return '';
}
/* pieces of a holiday that hasn't started yet stay a surprise, unless you own them */
const secret = (i) => !!i.holiday && !owns(i.id) && !HOL.revealed(i.holiday, Date.now());
const ownedCount = () => PIECES.filter((i) => owns(i.id)).length, shownCount = () => PIECES.filter((i) => !secret(i)).length;
export function menuRow() {
  const done = CH.filter((c) => progress(c).done).length, fresh = Object.keys(S()?.wardrobe?.fresh || {}).length;
  return `<button class="row czMenu" id="goLook">${avatarSvg(myLook(), X?.faction?.(), 48)}<div class="info"><div class="name">Customize explorer${fresh ? ` <span class="czBadge">${fresh} new</span>` : ''}</div><div class="sub">${ownedCount()} of ${shownCount()} outfit pieces · ${done}/${CH.length} challenges</div></div></button>`;
}

export function openCustomize(tab) {
  if (!S() || !X) return;
  UI.tab = tab || UI.tab; UI.tryOn = null; UI.sel = null;
  const s = S(), fc = X.faction();
  const tabs = [['body', 'Body'], ...D.slots.map((sl) => [sl.id, sl.label]), ['challenges', 'Challenges']];
  const body = X.openSheet('Customize', `<div class="cz">
    <div class="czTop"><div class="czStage" id="czStage"></div>
      <div class="czSide"><div class="name">${esc(s.name)}</div><div class="sub">${ownedCount()}/${shownCount()} pieces</div>
      <button class="btn" id="czSpin" title="Turn">⟳</button></div></div>
    <div class="czTabs" role="tablist">${tabs.map(([id, l]) => `<button class="czTab${UI.tab === id ? ' on' : ''}" data-tab="${id}" role="tab">${esc(l)}${tabFresh(id) || (id === 'challenges' && RW.count(['challenges'])) ? '<i></i>' : ''}</button>`).join('')}</div>
    <div id="czPanel"></div></div>`);
  body.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { UI.tab = b.dataset.tab; UI.sel = null; UI.tryOn = null; body.querySelectorAll('.czTab').forEach((x) => x.classList.toggle('on', x === b)); panel(); preview(); });
  body.querySelector('#czSpin').onclick = () => { UI.spin = !UI.spin; };
  stage(body.querySelector('#czStage'), fc);
  panel();
}
const tabFresh = (id) => Object.keys(S()?.wardrobe?.fresh || {}).some((k) => ITEM[k]?.slot === id);
function previewLook() { const l = { ...myLook(), var: { ...myLook().var } }; if (UI.tryOn) { const it = ITEM[UI.tryOn.id]; l[it.slot] = it.id; l.var[it.id] = UI.tryOn.v || 0; } return l; }

function panel() {
  const el = document.getElementById('czPanel'); if (!el) return;
  const s = S(), L = myLook();
  if (UI.tab === 'body') {
    el.innerHTML = `<h4>Skin tone</h4>${swatches('skin', D.skinTones, L.skin)}<h4>Eye colour</h4>${swatches('eyes', D.eyeColours, L.eyes)}
      <h4>Hair colour</h4>${swatches('hairColour', D.hairColours, L.hairColour)}<p class="note">Pick a hair style in the Hair tab. Tap and drag the explorer to turn them.</p>`;
  } else if (UI.tab === 'challenges') {
    const list = CH.map((c) => ({ c, p: progress(c) })).sort((a, b) => (RW.waiting(claimId(b.c.id)) - RW.waiting(claimId(a.c.id))) || (a.p.done - b.p.done) || (b.p.value / b.p.goal - a.p.value / a.p.goal));
    el.innerHTML = `<p class="note">Complete challenges to unlock outfit pieces. Rare pieces also turn up in land chests.</p>${RW.bar(['challenges'])}` + list.map(({ c, p }) => {
      const rw = rewardsOf(c), wait = RW.waiting(claimId(c.id));
      return `<div class="row czCh${p.done && !wait ? ' done' : ''}">${rw[0] ? iconHtml(rw[0], 0, 48) : ''}<div class="info"><div class="name">${esc(c.name)}${p.done && !wait ? ' ✓' : ''}</div><div class="sub">${esc(c.desc)}${rw.length ? ` · Reward: ${rw.map((r) => esc(r.name)).join(', ')}` : ''}</div>
        <div class="bar"><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></div><div class="sub">${fmtNum(p.value)} / ${fmtNum(p.goal)}</div></div>${wait ? RW.button(claimId(c.id)) : ''}</div>`;
    }).join('');
  } else {
    const sl = SLOT[UI.tab], items = D.items.filter((i) => i.slot === sl.id && !secret(i));
    const rank = (i) => owns(i.id) ? 0 : 1;
    items.sort((a, b) => rank(a) - rank(b));
    const cur = L[sl.id];
    el.innerHTML = `${sl.id === 'hair' ? `<h4>Hair colour</h4>${swatches('hairColour', D.hairColours, L.hairColour)}<h4>Style</h4>` : ''}
      <div class="czGrid">${sl.none ? `<button class="czItem${!cur ? ' on' : ''}" data-none="1"><span class="czNone">∅</span><b>None</b></button>` : ''}
      ${items.map((it) => { const o = owns(it.id), r = rarityOf(it); return `<button class="czItem${cur === it.id ? ' on' : ''}${o ? '' : ' locked'}${s.wardrobe.fresh[it.id] ? ' fresh' : ''}" data-item="${esc(it.id)}" style="--rc:${r.colour}">${iconHtml(it, o ? (L.var[it.id] || 0) : 0, 56)}<b>${esc(it.name)}</b>${o ? '' : '<span class="czLock">🔒</span>'}</button>`; }).join('')}</div>
      <div id="czDetail"></div>`;
    const nb = el.querySelector('[data-none]'); if (nb) nb.onclick = () => { UI.tryOn = null; UI.sel = null; setLook({ [sl.id]: null }); panel(); preview(); };
    el.querySelectorAll('[data-item]').forEach((b) => b.onclick = () => pick(b.dataset.item));
    detail();
  }
  el.querySelectorAll('[data-sw]').forEach((b) => b.onclick = () => { setLook({ [b.dataset.sw]: b.dataset.c }); panel(); preview(); });
}
const fmtNum = (n) => (Math.round(n * 10) / 10).toString();
function swatches(key, list, cur) { return `<div class="czSw">${list.map((c) => `<button class="${c.toLowerCase() === String(cur).toLowerCase() ? 'on' : ''}" data-sw="${key}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`; }

function pick(id) {
  const it = ITEM[id]; UI.sel = id;
  if (owns(id)) { UI.tryOn = null; equip(id); } else UI.tryOn = { id, v: 0 };
  panel(); preview();
}
/* "Part of the Starfarer set (Celestial Park): 3 of 6" for pieces of a land set (OUTFITS.sets) */
function setLine(it) {
  const st = it.set && D.sets?.[it.set]; if (!st) return '';
  const all = D.items.filter((i) => i.set === it.set), got = all.filter((i) => owns(i.id)).length, land = typeof LANDS !== 'undefined' && LANDS[st.land]?.name;
  return `<div class="sub">✨ Part of the ${esc(st.name)} set${land ? ` (${esc(land)})` : ''}: ${got} of ${all.length}${got === all.length ? ', complete!' : ''}</div>`;
}
function detail() {
  const el = document.getElementById('czDetail'); if (!el) return;
  const id = UI.sel || myLook()[UI.tab]; const it = ITEM[id]; if (!it) { el.innerHTML = ''; return; }
  const o = owns(id), r = rarityOf(it), L = myLook(), v = o ? (L.var[id] || 0) : (UI.tryOn?.v || 0);
  const c = it.unlock?.challenge && CH.find((x) => x.id === it.unlock.challenge), p = c && progress(c);
  const vars = it.variants?.length ? [{ name: 'Original', ...(it.colours || {}) }, ...it.variants] : null;
  el.innerHTML = `<div class="row czDet" style="display:block"><div class="name">${esc(it.name)} <span class="rar" style="color:${r.colour}">${esc(r.label)}</span></div>
    <div class="sub">${esc(it.desc || '')}</div><div class="sub">${o ? (it.unlock === 'start' ? 'Yours from the start' : 'Unlocked') : '🔒 ' + unlockText(it) + ' · trying it on'}</div>${RW.holder(id) ? `<div style="margin:6px 0">${RW.button(RW.holder(id))}</div>` : ''}${setLine(it)}
    ${p && !o ? `<div class="bar"><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></div><div class="sub">${fmtNum(p.value)} / ${fmtNum(p.goal)}</div>` : ''}
    ${vars ? `<div class="czVars">${vars.map((x, i) => `<button class="${i === v ? 'on' : ''}" data-v="${i}" title="${esc(x.name || '')}" style="background:${x.main === 'faction' ? X.faction() : (x.main || '#888')};border-color:${x.trim === 'faction' ? X.faction() : (x.trim || '#1e1a24')}"></button>`).join('')}</div>` : ''}</div>`;
  el.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => {
    const nv = +b.dataset.v;
    if (owns(id)) { equip(id, nv); } else UI.tryOn = { id, v: nv };
    panel(); preview();
  });
}

/* ---------- live 3D preview ---------- */
function stage(host, colour) {
  if (!host) return;
  if (!PV) {
    try {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 50);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.7));
      const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 6, 5); scene.add(sun);
      const sh = blobShadow(1.1); scene.add(sh);
      PV = { r, scene, cam, model: null, colour: null };
    } catch (e) { PV = false; }
  }
  if (!PV) { host.innerHTML = `<div class="czFlat">${avatarSvg(previewLook(), colour, 160)}</div>`; host.dataset.flat = '1'; return; }
  host.appendChild(PV.r.domElement);
  const fit = () => { const w = host.clientWidth || 300, h = host.clientHeight || 260; PV.r.setSize(w, h, false); PV.cam.aspect = w / h; PV.cam.updateProjectionMatrix(); };
  fit();
  PV.cam.position.set(0, 2.1, 9.2); PV.cam.lookAt(0, 1.32, 0);
  if (PV.model) { PV.scene.remove(PV.model); disposeTree(PV.model); }
  PV.colour = colour; PV.model = playerModel(colour, previewLook()); PV.scene.add(PV.model);
  // drag to turn
  let drag = null;
  host.onpointerdown = (e) => { drag = { x: e.clientX, yaw: UI.yaw }; UI.spin = false; host.setPointerCapture?.(e.pointerId); };
  host.onpointermove = (e) => { if (drag) UI.yaw = drag.yaw + (e.clientX - drag.x) / 70; };
  host.onpointerup = host.onpointercancel = () => { drag = null; };
  let last = performance.now(); const run = PV.run = (PV.run || 0) + 1;
  const loop = (now) => {
    if (!PV.r.domElement.isConnected || PV.run !== run) return;   // sheet closed or reopened: stop this loop
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (UI.spin) UI.yaw += dt * .6;
    if (PV.model) PV.model.rotation.y = UI.yaw;
    PV.r.render(PV.scene, PV.cam);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function preview() {
  const host = document.getElementById('czStage'); if (!host) return;
  if (host.dataset.flat) { host.innerHTML = `<div class="czFlat">${avatarSvg(previewLook(), X.faction(), 160)}</div>`; return; }
  if (PV?.model) dressPlayer(PV.model, PV.colour, previewLook());
}

/* =============================== init =============================== */
export function init(ctx) {
  X = ctx;
  RW.source('challenges', { open: () => openCustomize('challenges'), redraw: () => { if (document.getElementById('czPanel')) { panel(); document.querySelector('.czTab[data-tab="challenges"] i')?.classList.toggle('hidden', !RW.count(['challenges'])); } } });
  refreshChip(); preloadLook();
  setTimeout(check, 1500);    // progress made before this version (old saves) unlocks quietly-ish
}
