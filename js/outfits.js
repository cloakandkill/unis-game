/* =====================================================================
   Uni-mons / UNIS — TRAINER OUTFITS, CHALLENGES & CUSTOMIZE SCREEN
   Everything is driven by OUTFITS and CHALLENGES at the end of data.js
   (guide: docs/OUTFITS.md). This module:
     · keeps the player's look + wardrobe in the save (S.look, S.wardrobe)
     · dresses every explorer model (models.js playerModel calls the hooks
       registered here): base parts live in models/explorer/base.glb, the rest are
       lazy-loaded from models/explorer/<part>.glb and bound to the same
       skeleton by bone name, recoloured from data.js
     · tracks challenges (stats from S.stats + the collection) and unlocks
       rewards, rolls rare outfit finds in chests
     · hands the Customize screen (customize.js) everything it needs
   game.js only calls: init, repairOutfit, check, chestFind, chestFindRow,
   visit, publicLook, avatarSvg, openCustomize, devUnlockAll, menuRow.
   ===================================================================== */
import * as HOL from './holidays.js?v=20261225.1750';   // holiday pieces: how to get them (docs/HOLIDAYS.md)
import * as EVO from './evolve.js?v=20261225.1750';
import * as RW from './rewards.js?v=20261225.1750';   // a finished challenge waits there until the player claims it (docs/REWARDS.md)
import * as THREE from 'three';
import * as ROOM from './customize.js?v=20261225.1750';               // the screen where players dress up
import * as PIC from './portraits.js?v=20261225.1750';
import { drawPlayer, unknownPlayer } from './player-icons.js?v=20261225.1750';
import * as WEAR from './wear.js?v=20261225.1750';           // fits the pieces to each other and to the body
import { playerModel, dressPlayer, blobShadow, disposeTree } from './models.js?v=20261225.1750';


const D = typeof OUTFITS !== 'undefined' ? OUTFITS : { slots: [], items: [], parts: {}, skinTones: [], hairColours: [], eyeColours: [], defaultLook: {} };
const CH = typeof CHALLENGES !== 'undefined' ? CHALLENGES : [];
const ITEM = Object.fromEntries(D.items.map((i) => [i.id, i]));
const PIECES = D.items.filter((i) => !D.slots.find((s) => s.id === i.slot)?.free);   // what counts as an outfit piece (face shapes are free and don't)
const SLOT = Object.fromEntries(D.slots.map((s) => [s.id, s]));
const HEX = /^#[0-9a-f]{6}$/i;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rarityOf = (it) => (typeof RARITY !== 'undefined' && RARITY[it.rarity]) || { label: it.rarity || '', colour: '#9aa4ad' };
const RANK = typeof RARITY !== 'undefined' ? RARITY : {};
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
   S.wardrobe { owned: { itemId: 1 }, done: { challengeId: time }, fresh: { itemId: 1 }, pity: n, looks: [saved looks] }
   S.stats    + wins, lands { land: 1 }, chestsBy { land: n }                                         */
export function repairOutfit(s) {
  s.stats = s.stats || {};
  s.stats.wins = +s.stats.wins || 0;
  if (!s.stats.lands || typeof s.stats.lands !== 'object') s.stats.lands = {};
  if (!s.stats.chestsBy || typeof s.stats.chestsBy !== 'object') s.stats.chestsBy = {};
  const w = s.wardrobe = s.wardrobe && typeof s.wardrobe === 'object' ? s.wardrobe : {};
  w.owned = clean(w.owned, (k) => ITEM[k]); w.done = clean(w.done, (k) => CH.some((c) => c.id === k)); w.fresh = clean(w.fresh, (k) => ITEM[k]);
  w.pity = +w.pity || 0; w.looks = (Array.isArray(w.looks) ? w.looks : []).filter((l) => l && typeof l === 'object').slice(0, 40).map((l) => trimLook(l));   // saved looks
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
  s.wardrobe.owned[id] = 1; s.wardrobe.fresh[id] = 1; newDot(); return true;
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
/* the picture of a piece (js/portraits.js) */
export const iconHtml = (it, variant = 0, size = 64) => it ? PIC.icon(it, variant, size) : '';
/* the drawn 2D icon of a player (js/player-icons.js), kept while the look stays the same */
const DRAWN = new Map();
export function avatarSvg(look, faction = '#3d8ef0', size = 56) {
  if (!look) return unknownPlayer(faction, size);
  const L = cleanLook(look), key = JSON.stringify([L, faction, size]); let s = DRAWN.get(key); if (s) return s;
  const part = (slot) => ITEM[L[slot]]?.part, hat = D.parts[part('hat')];
  s = drawPlayer({ look: L, colours: lookColours(L, faction), part, hatHair: hat ? hat.hair || 'cap' : 'none', sits: !!hat?.sits, faction, size });
  if (DRAWN.size > 150) DRAWN.clear(); DRAWN.set(key, s); return s;
}
function refreshChip() {
  const el = typeof document !== 'undefined' && document.getElementById('medot'); if (!el || !S()) return; el.classList.add('czDot');
  el.innerHTML = avatarSvg(myLook(), X?.faction?.(), 30) + '<span class="czEdit" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19l1-5L16 4l4 4L10 18z"/></svg></span>'; newDot();
}
/* a red dot on your portrait while the wardrobe has something you haven't looked at */
function newDot() { const el = typeof document !== 'undefined' && document.getElementById('medot'); if (el) el.toggleAttribute('data-new', Object.keys(S()?.wardrobe?.fresh || {}).length > 0); }

/* =============================== customize sheet =============================== */
function unlockText(it) {
  const u = it.unlock;
  if (u === 'start') return 'Yours from the start';
  if (u?.challenge) { const c = CH.find((x) => x.id === u.challenge); return c ? `Challenge: ${c.name} — ${c.desc}` : 'Challenge reward'; }
  if (u?.holiday) return HOL.unlockText(it, Date.now());
  if (u?.raid) return 'A chance after beating a ritual boss';
  if (u?.ranked || u?.rankedWins || u?.ladder) return X?.rankedText?.(u) || 'Earned in ranked battles';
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

/* "Part of the Starfarer set (Celestial Park): 3 of 6" for pieces of a set (OUTFITS.sets) */
function setLine(it) {
  const st = it.set && D.sets?.[it.set]; if (!st) return '';
  const all = D.items.filter((i) => i.set === it.set), got = all.filter((i) => owns(i.id)).length, land = typeof LANDS !== 'undefined' && LANDS[st.land]?.name;
  return `Part of the ${st.name} set${land && !st.holiday ? ` (${land})` : ''}: ${got} of ${all.length}${got === all.length ? ', complete!' : ''}`;
}
/* the sets a player may see, the ones they are furthest with first */
function setList() {
  return Object.entries(D.sets || {}).map(([id, st]) => { const items = D.items.filter((i) => i.set === id), L = typeof LANDS !== 'undefined' && LANDS[st.land]; return { id, name: st.name, items, sub: (L && L.name) || '', colour: (L && L.colour) || '#9aa4ad', hidden: !items.length || items.every(secret) }; })
    .filter((x) => !x.hidden).sort((x, y) => y.items.filter((i) => owns(i.id)).length / y.items.length - x.items.filter((i) => owns(i.id)).length / x.items.length);
}
/* a look with only what it needs: for saving it and for telling two looks apart */
function trimLook(l) { const c = sanitizeLook(l), v = {}, o = {}; for (const k of ['skin', 'hairColour', 'hairTip', 'eyes']) o[k] = c[k]; for (const sl of D.slots) { const id = c[sl.id]; o[sl.id] = id; if (c.var[id]) v[id] = c.var[id]; } return { ...o, var: v }; }
/* the screen itself is js/customize.js. where: a tab ('hair', 'shoes', 'challenges') or a piece's id */
export const openCustomize = (where) => ROOM.open(where);
ROOM.setup({
  S, esc, items: D.items, slots: D.slots, item: (id) => ITEM[id], slot: (id) => SLOT[id], owns, secret, rarity: rarityOf, icon: iconHtml, avatar: avatarSvg, setLine, sets: setList, trim: trimLook, count: () => [ownedCount(), shownCount()],
  colours: { skin: D.skinTones, hairColour: D.hairColours, hairTip: D.hairColours, eyes: D.eyeColours }, look: myLook, set: setLook, save: () => { X?.save?.(); newDot(); }, toast: (t) => X?.toast?.(t), openSheet: (...a) => X.openSheet(...a), faction: () => X?.faction?.() || '#3d8ef0',
  confirm: (text, yes) => X.modal(text, '', [{ label: yes, value: true, cls: 'primary' }, { label: 'Keep it', value: false }]),
  how: unlockText, order: (it) => Object.keys(RANK).indexOf(it.rarity), land: (l) => ({ chest: `${typeof LANDS !== 'undefined' ? LANDS[l]?.short || LANDS[l]?.name : l}` }), holiday: (it) => HOL.nameOf?.(it.holiday) || 'Event',
  progress: (it) => { const c = it.unlock?.challenge && CH.find((x) => x.id === it.unlock.challenge); return c ? progress(c) : null; },
  challenges: () => CH.map((c) => ({ c, p: progress(c), wait: RW.waiting(claimId(c.id)), rw: rewardsOf(c) })).sort((a, b) => (b.wait - a.wait) || (a.p.done - b.p.done) || (b.p.value / b.p.goal - a.p.value / a.p.goal)),
  claims: () => RW.count(['challenges']), claimBar: () => RW.bar(['challenges']), claimButton: (cid) => RW.button(claimId(cid)), claimFor: (id) => { const h = RW.holder(id); return h ? RW.button(h) : ''; },
  saved: () => S()?.wardrobe?.looks || [], keep: (l) => { S().wardrobe.looks = l; X?.save?.(); },
});

/* =============================== init =============================== */
export function init(ctx) {
  X = ctx;
  RW.source('challenges', { open: () => openCustomize('challenges'), redraw: () => ROOM.redraw() });
  refreshChip(); preloadLook();
  setTimeout(check, 1500);    // progress made before this version (old saves) unlocks quietly-ish
}
