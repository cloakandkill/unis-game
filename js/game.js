/* =====================================================================
   UNIS — GAME ENGINE
   Reads everything from data.js. Designers shouldn't need to edit this
   file: add Unis, moves, items and lands in data.js instead.
   Sections: helpers · save · Uni maths · map · spawns · chests ·
   battle · catching · team/bag/dex sheets · friends & trading · boot
   ===================================================================== */
import * as THREE from 'three';
import * as AMU from './amulets.js?v=20261225.2244';   // amulets that call Unis of a kind (AMULETS in data.js)
import { Gfx, WorldView, BattleView, CatchView } from './scenes.js?v=20261225.2244';
import { connect } from './net.js?v=20261225.2244';
import { tickAnims } from './models.js?v=20261225.2244';
import { FIREBASE, DEV } from './config.js?v=20261225.2244';
import { DEV_TOOLS } from './dev-tools.js?v=20261225.2244';
import * as DIAG from './diag.js?v=20261225.2244';
import * as PERM from './perms.js?v=20261225.2244';
import { resolveLandmarks } from './landmarks.js?v=20261225.2244';
import * as OUT from './outfits.js?v=20261225.2244';
import * as LEAD from './leaders.js?v=20261225.2244';   // land leaders (LEADERS in data.js)
import * as AU from './audio.js?v=20261225.2244';   // music, Uni cries and sound effects, made in code (SOUND in data.js)
import * as TU from './tutorial.js?v=20261225.2244';   // the short tutorial for new players (TUTORIAL in data.js)
import * as PH from './photo.js?v=20261225.2244';   // AR photo mode (PHOTO in data.js)
import * as NW from './news.js?v=20261225.2244';   // News: patch notes and the "What's new" pop-up after an update (js/patch-notes.js)
import * as QU from './quests.js?v=20261225.2244';   // daily quests (QUESTS in data.js)
import * as STA from './status.js?v=20261225.2244';   // battle status effects: burn, poison, sleep, paralysis, freeze (STATUS in data.js)
import * as MI from './move-info.js?v=20261225.2244';   // the new move screen: what each move does, in words (MOVE_INFO in data.js, docs/MOVES.md)
import * as PL from './places.js?v=20261225.2244';   // healing springs and boss platforms on the real map (REAL_PLACES in data.js)
import * as RAID from './raids.js?v=20261225.2244';   // ritual bosses (RAIDS in data.js)
import { WM } from './worldmap.js?v=20261225.2244';
import { paintParkMap, themeOf } from './themes.js?v=20261225.2244';
import * as EV from './events.js?v=20261225.2244';
import * as EVO from './evolve.js?v=20261225.2244';
import * as UB from './unibox.js?v=20261225.2244';
import * as TM from './team.js?v=20261225.2244';
import * as DEX from './unidex.js?v=20261225.2244';
import * as SOC from './social.js?v=20261225.2244';
import * as AUTH from './auth.js?v=20261225.2244';
import * as MY from './mythic.js?v=20261225.2244';
import { boxHtml, infoLine, tapBoxes, shrinkBoxes } from './battle-boxes.js?v=20261225.2244';   // the battle's info boxes
import { damageOf, damageRange, damageLabel, typeChips, rulesFrom } from './pvp.js?v=20261225.2244';   // one damage formula for every battle + the move-button estimate   // mythical Unis (MYTHICALS in data.js, docs/MYTHICALS.md)
import * as FAC from './factions.js?v=20261225.2244';   // faction points, missions, ranks, best faction and leaderboards (js/factions-data.js)
import * as TK from './takeovers.js?v=20261225.2244';   // faction takeovers: battle for landmarks and fly your faction's flag (js/takeovers-data.js)
import * as COINS from './coin-menu.js?v=20261225.2244';   // the catch screen's coin button and coin list (drawing only; the odds come from catchChance below)
import * as RM from './rarity-mark.js?v=20261225.2244';   // the rarity badge on items (ITEMS[id].rarity, RARITY in data.js)
import { fitLandName, watchHud } from './hud.js?v=20261225.2244';   // the map screen's buttons: positions and colours (TUNING.hud in data.js)
import * as RANK from './ranked.js?v=20261225.2244';   // ranked battles and the weekly ladder (js/ranked-data.js)
import * as LM from './line.js?v=20261225.2244';   // Line Mode: minigames for ride lines and the Unis that wait there (js/line-data.js)
import * as BB from './buddy.js?v=20261225.2244';   // buddy bond: feed, pet and play with your buddy (js/buddy-data.js)
import * as RW from './rewards.js?v=20261225.2244';   // rewards you claim: the notification, Claim all and the reward splash (js/rewards-data.js)
import * as NT from './notify.js?v=20261225.2244';   // notifications: the page, permission, reminders (js/notify-data.js)
{
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pickWeighted = (list, w) => { const tot = list.reduce((s, x) => s + w(x), 0); let r = Math.random() * tot; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; };
const SPECIES = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u]));   // base Unis + evolved forms (EVOLUTIONS in data.js)
const W = TUNING.worldSize;
const SAVE_KEY = 'unis-site-save-v1';
const DEVSTATE = { unlocked: false, fakeLoc: false, fps: false, frames: 0, acc: 0, style: null, catchBoost: 1, spawnBoost: 1, forceShiny: false, pretend: {} };

/* =============================== state =============================== */
let S = null;          // the saved game (see newSave)
let DB = null, USER = null, UID = null, dbReady = false;
const G = {            // things that don't get saved
  px: PARK.start[0], py: PARK.start[1], route: null, dest: null, goal: null, dir: 0, moving: false,
  bx: W / 2, by: W / 2 + 160, wild: [], chests: [], t: 0, lastSpawn: 0, lastChest: 0,
  land: null, healedAt: -99, busy: false, mapImg: null, mapPx: 1,
};

function newSave(name, faction) {
  return { v: 1, name, faction, code: makeCode(), items: { ...START_ITEMS }, unis: [], party: [], buddy: null,
    pos: [...PARK.start], seen: {}, caught: {}, shinies: {}, stats: { caught: 0, battles: 0, chests: 0, shinies: 0 },
    nextUid: 1, trades: [], arPref: false, countV: 2, tutorial: { step: 'welcome' }, news: NW.fresh(), savedAt: Date.now() };
}
function makeCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[randi(0, A.length - 1)]; return s; }

/* =============================== UI helpers =============================== */
function toast(msg, ms = 2600) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), ms);
}
function openSheet(title, html) { const cb = G.sheetCancel; G.sheetCancel = null; if (cb) cb(); G.sheetRefresh = null; G.sheetLocked = false; $('#sheetClose').classList.remove('hidden'); $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').classList.remove('hidden'); return $('#sheetBody'); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBody').innerHTML = ''; G.sheetRefresh = null; const cb = G.sheetCancel; G.sheetCancel = null; if (cb) cb(); }
$('#sheetClose').onclick = closeSheet;
/* phones: the height you can really see (on iPhone Safari 100vh is taller than the screen while its toolbars show,
   which pushed the top of long panels, and their close button, off the screen) and the keyboard's height */
(function fitViewport() {
  const set = () => { const vv = window.visualViewport, h = vv ? vv.height : innerHeight, kb = vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--vh', (h / 100) + 'px'); document.documentElement.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); };
  set(); addEventListener('resize', set); addEventListener('orientationchange', () => setTimeout(set, 300));
  window.visualViewport?.addEventListener('resize', set); window.visualViewport?.addEventListener('scroll', set);
})();
$('#sheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'sheet' && !G.sheetLocked) closeSheet(); });   // a locked sheet (pick your next Uni) must be answered

/* modal(title, text, buttons) -> resolves with the chosen button's value.
   There is one modal box, so modals queue: a second one waits until the
   first is answered instead of replacing it (which would leave the first
   caller waiting forever). */
let modalChain = Promise.resolve();
function queued(show) { const p = modalChain.then(() => new Promise(show)); modalChain = p.catch(() => {}); return p; }
/* nothing is on screen over the map: no sheet, modal or card, and none of the full-screen layers
   other modules add (evolution, sign-in, onboarding, a friend battle) */
const uiIdle = () => ['#sheet', '#modal', '#reveal'].every((sel) => $(sel).classList.contains('hidden'))
  && !document.getElementById('evoFx') && !BB.isOpen() && !RW.showing() && !LM.isOpen() && !document.getElementById('authScreen') && $('#onboard').classList.contains('hidden') && !SOC.busy() && !RANK.busy();
function modal(title, text, buttons, extraHtml = '') {
  return queued((res) => {
    const box = $('#modalBox');
    box.innerHTML = `<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${extraHtml}<div class="btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
    $('#modal').classList.remove('hidden');
    box.querySelectorAll('.btns .btn').forEach((el) => el.onclick = () => { $('#modal').classList.add('hidden'); res(buttons[+el.dataset.i].value); });
  });
}
/* a taller card for the patch notes (js/news.js), in the same queue as modal(). `cls` styles it (index.html);
   anything with data-v closes it and gives back that value. */
function card(html, cls, wire) {   // wire(box): the caller's own taps inside the card (js/move-info.js)
  return queued((res) => {
    const m = $('#modal'), box = $('#modalBox'); box.innerHTML = html; m.classList.add(cls); m.classList.remove('hidden'); wire?.(box);
    box.querySelectorAll('[data-v]').forEach((el) => el.onclick = () => { m.classList.add('hidden'); m.classList.remove(cls); box.innerHTML = ''; res(el.dataset.v); });
  });
}
const svgCache = new Map();
function uniSvg(u, back = false) { const k = u.sid + (u.shiny ? '*' : '') + (back ? 'b' : ''); if (!svgCache.has(k)) svgCache.set(k, ART.uni(SPECIES[u.sid], { shiny: u.shiny, back })); return svgCache.get(k); }
const imgCache = new Map();
function svgImg(key, svg) { if (!imgCache.has(key)) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); imgCache.set(key, im); } return imgCache.get(key); }
function uniImg(sid, shiny) { const url = ART.picUrl(SPECIES[sid], shiny), k = 'p' + url; if (url) { if (!imgCache.has(k)) { const im = new Image(); im.onerror = () => ART.noPic(im); im.src = url; imgCache.set(k, im); } return imgCache.get(k); } return svgImg('u' + sid + (shiny ? '*' : ''), ART.uni(SPECIES[sid], { shiny, noMarker: true })); }
const uniUrl = (sid, shiny) => ART.picUrl(SPECIES[sid], shiny) || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART.uni(SPECIES[sid], { shiny, noMarker: true }));   // a Uni's picture as an address for <img>
const rarityTag = (sp) => `<span class="rar" data-r="${sp.rarity}" style="color:${RARITY[sp.rarity].colour}">${RARITY[sp.rarity].label}</span>`;
const typesOf = (u) => u.types || SPECIES[u.sid].types;   // a Uni's own types (bred Unis can differ from their species)
const typeTags = (sp) => (sp.sid ? typesOf(sp) : sp.types).map((t) => `<span class="tag" style="background:${TYPES[t].colour}">${TYPES[t].label}</span>`).join(' ');
const nameOf = (u) => u.nick || SPECIES[u.sid].name;
const nameHtml = (u) => `${esc(nameOf(u))}${u.shiny ? ART.shinyBadge(16) : ''}`;

/* =============================== Uni maths =============================== */
function stats(u) {
  const b = SPECIES[u.sid].base, L = u.lvl;
  return { hp: Math.floor(b.hp * 2 * L / 100 + L + 10), atk: Math.floor(b.atk * 2 * L / 100 + 5), def: Math.floor(b.def * 2 * L / 100 + 5), spd: Math.floor(b.spd * 2 * L / 100 + 5) };
}
function movesAt(sid, lvl) { const ls = SPECIES[sid].learnset.filter(([l]) => l <= lvl).map(([, m]) => m); return [...new Set(ls)].slice(-4); }
function makeUni(sid, lvl, shiny) {
  const u = { uid: null, sid, lvl, xp: 0, moves: movesAt(sid, lvl), shiny: !!shiny, nick: '', ot: '', caughtAt: Date.now(), hp: 0 };
  u.hp = stats(u).hp; return u;
}
function adopt(u) { delete u.status; u.uid = 'u' + (S.nextUid++); u.ot = u.ot || S.name; if (!u.caughtLand || !LANDS[u.caughtLand]) u.caughtLand = landHere(G.px, G.py) || SPECIES[u.sid].land;   // land caught in (UB.caughtFill rules, docs/UNIBOX.md)
  S.unis.push(u); if (S.party.length < TUNING.partySize) S.party.push(u.uid); if (!S.buddy) S.buddy = u.uid; return u; }
const byUid = (id) => S.unis.find((u) => u.uid === id);
const partyUnis = () => S.party.map(byUid).filter(Boolean);
const avgLevel = () => { const p = partyUnis(); return p.length ? Math.round(p.reduce((s, u) => s + u.lvl, 0) / p.length) : 5; };

/* Gives XP; returns messages and newly offered moves */
async function giveXP(u, amt, say) {
  u.xp += amt;
  await say(`${nameOf(u)} gained ${amt} XP!`);
  while (u.xp >= TUNING.xpCurve(u.lvl) && u.lvl < 100) {
    u.xp -= TUNING.xpCurve(u.lvl); const before = stats(u).hp; u.lvl++; u.hp += stats(u).hp - before;
    AU.sfx('levelUp'); await say(`${nameOf(u)} grew to level ${u.lvl}!`);
    for (const [l, m] of SPECIES[u.sid].learnset) if (l === u.lvl && !u.moves.includes(m)) await learnMove(u, m, say);
  }
  save(); EVO.afterLevel(u);   // ready to evolve? (asks once the battle/screen is done)
}
/* the rest of the team (not fainted) learns from watching: TUNING.teamXpShare of the winner's XP */
async function shareXP(xp, lead = B?.me, tell = say) {
  const amt = Math.round(xp * (TUNING.teamXpShare || 0)), rest = partyUnis().filter((u) => u !== lead && u.hp > 0 && u.lvl < 100);
  if (amt < 1 || !rest.length) return;
  await tell(`The rest of your team gained ${amt} XP!`);
  const quiet = (t, ms) => / gained \d+ XP/.test(t) ? Promise.resolve() : tell(t, ms);   // still announce level-ups and new moves
  for (const u of rest) await giveXP(u, amt, quiet);
}
async function learnMove(u, m, say) {
  if (u.moves.length < 4) { u.moves.push(m); await say(MI.learnedText(nameOf(u), m), MOVE_INFO.screen.learnedMs); return true; }
  const pick = await card(MI.learnHtml(nameOf(u), typesOf(u), u.moves, m), 'learn', MI.wire);   // what the new move and the four it knows do (js/move-info.js)
  if (!pick) { await say(`${nameOf(u)} did not learn ${MOVES[m].name}.`); return false; }
  u.moves[u.moves.indexOf(pick)] = m; await say(`${nameOf(u)} forgot ${MOVES[pick].name} and learned ${MOVES[m].name}!`); return true;
}

/* =============================== saving =============================== */
const saveJson = () => JSON.stringify(EVO.packSave(S));   // what is written to the phone and to the online save
let saveTimer = null, remoteBusy = false, remoteDirty = false;
function save() {
  if (!S) return; S.savedAt = Date.now(); S.pos = [Math.round(G.px), Math.round(G.py)];
  try { localStorage.setItem(SAVE_KEY, saveJson()); } catch (e) { /* storage off */ }
  remoteDirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(pushRemote, 2500);
  publishProfile(); OUT.check();
}
let remoteFails = 0, SAVE_ERR = '';
async function pushRemote() {
  if (!DB || !UID || !dbReady || !remoteDirty || remoteBusy || !S) return;
  remoteBusy = true; remoteDirty = false;
  try { await DB.doc(`saves/${UID}`).set({ json: saveJson(), at: S.savedAt }); remoteFails = 0; SAVE_ERR = ''; }
  catch (e) {
    // Firestore error codes use dashes ('permission-denied'). Keep retrying, but back off so a
    // missing rule or a too-big save doesn't send a write every few seconds forever.
    remoteDirty = true; remoteFails++;
    const code = String(e?.code || '').replace('_', '-');
    SAVE_ERR = code === 'permission-denied' ? 'The online save was refused (check the Firestore rules in SETUP.md).' : code === 'invalid-argument' ? 'Your save is too big for the online service.' : '';
    if (code === 'permission-denied' || code === 'invalid-argument') DB_WRITE_BLOCKED = remoteFails >= 3;
    console.warn('[save] online save failed', code || e);
  }
  remoteBusy = false; if (remoteDirty) saveTimer = setTimeout(pushRemote, Math.min(120000, 4000 * 2 ** Math.min(5, remoteFails)));
}
let DB_WRITE_BLOCKED = false;   // stops profile writes after repeated refusals
function loadLocal() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return valid(s) ? s : null; } catch (e) { return null; } }
function valid(s) { return s && s.v === 1 && Array.isArray(s.unis) && s.unis.length && LANDS[s.faction]; }
/* make an old or remote save safe to use with the current data.js */
function repair(s) {
  EVO.bringBack(s); s.unis.forEach(EVO.unpack); if (Array.isArray(s.eggs)) s.eggs.forEach((e) => e && EVO.unpack(e));   // classics are saved as base id + cl (js/evolve.js pack)
  s.unis = s.unis.filter((u) => SPECIES[u.sid]);
  s.unis.forEach((u) => { u.moves = (u.moves || []).filter((m) => MOVES[m]); if (!u.moves.length) u.moves = movesAt(u.sid, u.lvl); u.hp = clamp(u.hp ?? 0, 0, stats(u).hp); });
  s.party = (s.party || []).filter((id) => s.unis.some((u) => u.uid === id)).slice(0, TUNING.partySize);
  if (!s.party.length) s.party = s.unis.slice(0, TUNING.partySize).map((u) => u.uid);
  if (!s.unis.some((u) => u.uid === s.buddy)) s.buddy = s.party[0];
  for (const k of Object.keys(s.items || {})) if (!ITEMS[k]) delete s.items[k];
  s.trades = s.trades || []; s.shinies = s.shinies || {};
  LM.repair(s); RW.repair(s); AMU.repair(s); BB.repair(s); repairEggs(s); OUT.repairOutfit(s); EV.repair(s); EVO.repair(s); UB.repair(s, SPECIES);
  return s;
}

/* =============================== the map =============================== */
const mapHost = $('#mapHost');
const VIEWS = {}; let VIEW = 'map'; let GFX_OK = false;
function initGfx() {
  WM.hooks = { fallbackLand: () => S?.faction, pretend: () => DEVSTATE.pretend, now: () => new Date(EV.now()), shared };   // shared: no faction bonus, sun time for night (same for every player at a spot)   // real-world map: plain places count as your faction's land
  GFX_OK = Gfx.init();
  if (!GFX_OK) { $('#nogl').classList.remove('hidden'); return; }
  const o = { species: SPECIES, rarity: RARITY, shinyColour: SHINY.marker, lands: LANDS, landmarks: LANDMARKS };
  VIEWS.world = new WorldView(o); VIEWS.battle = new BattleView(o); VIEWS.catch = new CatchView(o);
  WM.attach(VIEWS.world, WM.hooks);   // the real-world map (js/worldmap.js)
}
function show(view) { VIEW = view; if (view !== 'map') pauseAuto(); updateLocHelp(); if (!GFX_OK) return; ({ photo: () => PH.attach(), buddy: () => BB.attach(), map: () => VIEWS.world.attach(mapHost), battle: () => VIEWS.battle.attach($('#bTop')), catch: () => VIEWS.catch.attach($('#catch')) })[view](); }

/* ---------- where am I? ----------
   Lands are ovals (LANDS[id].area); portal paths join the hub to each
   world. Anywhere else is off the paths and can't be walked on.      */
function inOval(x, y, a) { const dx = (x - a.x) / a.rx, dy = (y - a.y) / a.ry; return dx * dx + dy * dy <= 1; }
function segInfo(x, y, [ax, ay], [bx, by]) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy; const t = clamp(((x - ax) * vx + (y - ay) * vy) / L, 0, 1); return { d: dist(x, y, ax + vx * t, ay + vy * t), t }; }
/* how far inside an oval a spot is: 0 at the centre, 1 on the edge (m widens the oval by m map units) */
const ovalD = (x, y, a, m = 0) => Math.hypot((x - a.x) / (a.rx + m), (y - a.y) / (a.ry + m));
/* the land at a spot. Where two lands' ovals overlap, the one whose centre is closer (relative to
   its size) wins. m widens every oval and path by m map units: GPS uses TUNING.gpsMargin so a
   little drift at the edge of a land still counts as in it. */
function landAt(x, y, m = 0) {
  let best = null, bd = 1;
  for (const [id, L] of Object.entries(LANDS)) if (L.area) { const d = ovalD(x, y, L.area, m); if (d <= bd) { bd = d; best = id; } }
  if (best) return best;
  if (ovalD(x, y, PARK.plaza, m) <= 1) return 'hub';
  for (const p of PORTALS) { const s = segInfo(x, y, p.from, p.to); if (s.d <= (p.walkWidth ?? p.width * 2) / 2 + m) return s.t < .5 ? 'hub' : p.land; }
  return null;
}
const gpsMargin = () => (TUNING.gpsMargin ?? 25) * GEO.unitsPerMetre;
/* where the explorer can walk. The park map has paths (the lands and portals above); the real-world map
   (away from the park) has none, so everywhere there is walkable, the same as walking with GPS. Inside the
   park's own square on the real map the park's paths still count. */
const realGround = (x, y) => !!G.real && !WM.inParkSquare(x, y);
const parkWalkable = (x, y) => landAt(x, y) !== null;
const walkable = (x, y) => realGround(x, y) || parkWalkable(x, y);
/* the land that counts for spawns, chests and battles. In dev World GPS
   mode with a fixed land, that land is everywhere. */
/* on the real-world map (GPS away from the park) the land at a spot comes
   from the map data around it (see WORLD_MAP.biomes in data.js); inside the
   park's own square only the park map counts */
const biome = (x, y) => G.real && !WM.inParkSquare(x, y);
const landHere = (x, y, sticky) => (WORLD.on && WORLD.land) ? WORLD.land : landAt(x, y) || (!G.real && gpsActive() ? landAt(x, y, gpsMargin()) : null) || (biome(x, y) ? WM.landAt(x, y, sticky) : null);
const spawnLandAt = (x, y) => (WORLD.on && WORLD.land) ? WORLD.land : landAt(x, y) || (biome(x, y) ? WM.spawnLand(x, y) : null);
/* spawn numbers: WORLD_MAP.spawns on the real map, TUNING in the park */
const tune = (k) => (G.real && WORLD_MAP.spawns?.[k] != null) ? WORLD_MAP.spawns[k] : TUNING[k];
/* hub-and-spoke routing: leave your world by its portal, cross the hub,
   enter the other world by its portal */
function route(x, y) {
  if (realGround(x, y) || realGround(G.px, G.py)) return [[x, y]];   // the real map: straight there (tap to walk outside the park)
  const from = landAt(G.px, G.py) || 'hub', to = landAt(x, y); if (!to) return null;
  const pts = [], portal = (id) => PORTALS.find((p) => p.land === id);
  if (from !== to && from !== 'hub' && portal(from)) pts.push(portal(from).to, portal(from).from);
  if (from !== to && to !== 'hub' && portal(to)) pts.push(portal(to).from, portal(to).to);
  pts.push([x, y]);
  // if a straight hop leaves the paths (e.g. the narrow entrance), go via the hub centre
  const out = []; let cx0 = G.px, cy0 = G.py;
  for (const [a, b] of pts) { if (!clearLine(cx0, cy0, a, b)) { if (clearLine(cx0, cy0, PARK.promenade[1][0], PARK.promenade[1][1])) out.push([...PARK.promenade[1]]); out.push([...PARK.heal]); } out.push([a, b]); cx0 = a; cy0 = b; }
  return out;
}
function clearLine(ax, ay, bx, by) { const n = Math.ceil(dist(ax, ay, bx, by) / 20); for (let i = 1; i < n; i++) if (!walkable(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
function setDest(x, y, goal = null) {
  const r = route(x, y); if (!r) { toast("That's off the paths", 1200); return false; }
  G.route = r; G.goal = goal; G.dest = [x, y]; G.tapWalked = true; return true;
}
function seeded(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

async function buildMap() {
  const styleId = DEVSTATE.style || (WORLD.on && WORLD.land) || S.faction, st = MAP_STYLES[styleId] || MAP_STYLES.hub, TH = themeOf(styleId);
  try { await Promise.all([document.fonts.load(`32px ${st.font}`), TH.themed && document.fonts.load(`32px ${TH.labelFont.replace(/^italic /, '')}`)]); } catch (e) { /* fallback font */ }
  const px = st.pixel || 1, size = Math.round(W / px);
  const off = document.createElement('canvas'); off.width = size; off.height = size;
  const c = off.getContext('2d'); c.scale(1 / px, 1 / px);
  const R = seeded(1234), pixel = st.pixel > 1;
  // 1-4. ground, outlines, walkways and (themed styles) all the drawn decoration: js/themes.js
  const loops = [];
  const circle = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]);
  loops.push({ pts: PARK.promenade }, { pts: circle(PARK.heal[0], PARK.heal[1], PARK.ring), close: true });
  for (const p of PORTALS) { const L = LANDS[p.land]; loops.push({ pts: [p.from, p.to, [L.x, L.y]] }, { pts: circle(L.x, L.y, Math.min(L.area.rx, L.area.ry) * .55), close: true }); }
  const painted = paintParkMap(c, { W, st, styleId, R, landAt, walkable, segInfo, LANDS, PARK, PORTALS, loops, pixel });
  const outside = painted.outside;
  const nearPath = (x, y) => loops.some((l) => l.pts.some((pt, i) => { const nx = l.pts[(i + 1) % l.pts.length]; return (i < l.pts.length - 1 || l.close) && segInfo(x, y, pt, nx).d < 50; }));
  // 5. trees outside the paths (3D), kept clear of the big landmarks (LANDMARK_MODELS in data.js)
  const scenery = [];
  const lms = typeof LANDMARK_MODELS === 'undefined' ? [] : resolveLandmarks(LANDMARK_MODELS, { toMap: geoToMap, portals: PORTALS, hub: [LANDS.hub.x, LANDS.hub.y] });
  const nearLm = (x, y, pad = 0) => lms.some((m) => dist(m.x, m.y, x, y) < m.clear * m.s + pad);
  const tf = painted.treeColour;
  for (let i = 0; i < 1400 && scenery.length < 240; i++) { const x = R() * W, y = R() * W; if ([[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].some(([a, b]) => parkWalkable(x + a, y + b))) continue; if (dist(x, y, LANDS.hub.x, LANDS.hub.y) > 900 || nearLm(x, y, 15) || !painted.sceneryOk(x, y)) continue; scenery.push({ k: R() < .5 ? 'pine' : 'tree', x, y, s: .9 + R() * .7, f: tf, rot: R() * 6 }); }
  // 6. land decorations, kept off the walkways and landmarks
  const items = [];
  for (const [id, L] of Object.entries(LANDS)) {
    let n = 0, tries = 0; const want = id === 'hub' ? 16 : 24;
    while (n < want && tries++ < 4000) {
      const x = L.area.x + (R() * 2 - 1) * L.area.rx, y = L.area.y + (R() * 2 - 1) * L.area.ry;
      if (landAt(x, y) !== id || landAt(x, y - 30) !== id || nearPath(x, y) || items.some((d) => dist(d.x, d.y, x, y) < 48) || LANDMARKS.some((m) => dist(m.x, m.y, x, y) < 110 * (m.s || 1)) || nearLm(x, y, 25)) continue;
      items.push({ x, y, id, k: L.decor[Math.floor(R() * L.decor.length)], s: .75 + R() * .45, rot: R() * 6 }); n++;
    }
  }
  const marks = [...LANDMARKS.map((m) => ({ ...m, id: 'hub', s: m.s || 1 })), ...PORTALS.map((p) => ({ k: 'portal', x: p.from[0], y: p.from[1], s: 1, id: p.land, rot: Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1]) + Math.PI / 2 }))];
  const tint = (id) => pixel ? LANDS[id].colour : ART.mix(st.paper, LANDS[id].colour, Math.min(.85, st.tint + .3));
  // a landmark model stands in for the procedural props it replaces (they come back if its file fails)
  const owner = (d) => lms.find((m) => m.replaces.includes(d.k) && dist(m.x, m.y, d.x, d.y) < m.replaceRadius);
  const kept = marks.filter((d) => !owner(d));
  for (const d of [...items, ...kept]) scenery.push({ ...d, f: tint(d.id) });
  for (const m of lms) {
    const fb = marks.filter((d) => owner(d) === m).map((d) => ({ ...d, f: tint(d.id) }));
    if (!fb.length && m.fallback) fb.push({ k: m.fallback[0], x: m.x, y: m.y, s: m.fallback[1] || 1, rot: m.rot, f: tint(m.land) });
    scenery.push({ ...m, model: m.file, fallbackProps: fb });
  }
  painted.border(c);
  G.mapImg = off; G.mapPx = px; G.mapStyle = st; G.mapStyleId = styleId;
  if (GFX_OK) { VIEWS.world.reset(); VIEWS.world.setStyle({ ...st, outside, styleId }, off, scenery); WM.setStyle(styleId); if (VIEW === 'map') show('map'); }
}

/* ---------- input ----------
   one finger: tap to walk or interact, drag to turn the view
   two fingers: pinch to zoom, twist to turn, slide up/down together to tilt
   mouse: wheel zooms. Limits and smoothing live in TUNING.camera (data.js) */
const ptrs = new Map(); let tap = null, two = null;
const twoInfo = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), my: (a[1] + b[1]) / 2 }; };
mapHost.addEventListener('pointerdown', (e) => {
  if (!S || G.busy || VIEW !== 'map') return;
  if (e.isPrimary || ptrs.size >= 2) { ptrs.clear(); two = null; }   // a new gesture: forget fingers whose 'up' never arrived
  ptrs.set(e.pointerId, [e.clientX, e.clientY]); mapHost.setPointerCapture?.(e.pointerId); $('#hint').classList.add('hidden');
  if (ptrs.size === 1) tap = { t: performance.now(), moved: 0 };
  if (ptrs.size === 2) { two = twoInfo(); tap = null; }
});
mapHost.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId) || !GFX_OK) return; const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); const W3 = VIEWS.world;
  if (ptrs.size === 2 && two) {
    const n = twoInfo(); if (n.d > 10 && two.d > 10) W3.zoomBy(two.d / n.d);
    let da = n.ang - two.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; W3.turnBy(-da);
    W3.tiltBy((n.my - two.my) * .005); two = n; return;
  }
  if (!tap) return; const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; tap.moved += Math.abs(dx) + Math.abs(dy);
  if (tap.moved > 12) { W3.turnBy(-dx * .008); W3.tiltBy(dy * .004); }
});
const endPtr = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) two = null; };
mapHost.addEventListener('pointerup', (e) => { if (!ptrs.has(e.pointerId)) return; const wasTap = tap && tap.moved <= 12 && performance.now() - tap.t < 600 && ptrs.size === 1; endPtr(e); if (wasTap) onTap(e.clientX, e.clientY); tap = null; });
mapHost.addEventListener('pointercancel', (e) => { endPtr(e); tap = null; });
mapHost.addEventListener('lostpointercapture', (e) => { if (ptrs.has(e.pointerId)) { endPtr(e); tap = null; } });
mapHost.addEventListener('wheel', (e) => { if (GFX_OK) VIEWS.world.zoomBy(Math.exp(e.deltaY * .0015)); e.preventDefault(); }, { passive: false });
function onTap(x0, y0) {
  if (!GFX_OK) return; const hit = VIEWS.world.pick(x0, y0); if (!hit) return;
  if (hit.obj) {
    if (hit.obj.leader) { LEAD.openCard(hit.obj); return; }   // a land leader (js/leaders.js)
    if (hit.obj.flag) { TK.openCard(hit.obj); return; }   // a landmark with a faction's flag (js/takeovers.js)
    if (hit.obj.platform) { RAID.openCard(hit.obj); return; }   // a ritual platform (js/raids.js)
    if (hit.obj.heal) { healAtSpring(hit.obj); return; }   // a healing spring on the real map (js/places.js)
    if (hit.obj.buddy) { BB.open(); return; }   // your buddy (js/buddy.js)
    if (hit.obj.friend) { SOC.openFriend(hit.obj.fid); return; }   // a nearby friend (js/social.js)
    const o = hit.obj, kind = G.wild.includes(o) ? 'wild' : G.chests.includes(o) ? 'chest' : null; if (!kind) return;
    const d = dist(G.px, G.py, o.x, o.y);
    if (d <= TUNING.reach) { kind === 'wild' ? startBattle(o) : openChest(o); return; }
    if (!tapMode()) { toast(`Walk closer: it's about ${Math.round(d / GEO.unitsPerMetre)} m away`, 1800); return; }
    if (setDest(o.x, o.y, { kind, o })) toast(kind === 'wild' ? `Walking to the ${SPECIES[o.sid].name}...` : `Walking to the ${LANDS[o.land].chest.name}...`, 1500);
    return;
  }
  if (hit.ground && carouselReachable() && dist(hit.ground[0], hit.ground[1], PARK.heal[0], PARK.heal[1]) < 75) { healAtCarousel(); return; }
  if (hit.ground && tapMode()) setDest(hit.ground[0], hit.ground[1]);
  else if (hit.ground && !gpsActive()) updateLocHelp();
}
let dragging = false;

/* ---------- auto battle (AUTO_BATTLE in js/data.js) ----------
   The ⚔ button. While on, the nearest wild Uni in range (not shiny, not mythical, one you've caught
   before) is fought in the background with the same damage formula as a real battle: your first
   standing Uni uses its strongest move, the wild one a random attack, faster one first, and the next
   team Uni steps in when one faints. The result is worked out when the fight starts and applied when
   it ends (turns x secondsPerTurn later): HP losses, the bench XP share for every standing team Uni,
   coins. The beaten Uni is gone for you only (markGone, like after a battle). */
const AUTO = { on: false, fight: null, restUntil: 0, back: null, n: 0 };
const ABset = () => (typeof AUTO_BATTLE !== 'undefined' && AUTO_BATTLE) || { on: false };
function autoOk(w) {
  const sp = SPECIES[w.sid], A = ABset();
  return !!sp && !w.auto && !w.tut && !(A.skipShiny !== false && w.shiny) && !(A.skipRarities || ['mythical']).includes(sp.rarity) && !(A.skipNew !== false && !EVO.owned(S, w.sid));   // every form is its own Uni: a new form of a Uni you have is left for you
}
function updateAutoBtn() {
  FAC.dock(!!S && VIEW === 'map'); RANK.dock();   // the faction and leaderboard buttons show on the same screen
  const b = $('#autoBtn'); if (!b) return;
  b.classList.toggle('hidden', !S || ABset().on === false || VIEW !== 'map');
  b.classList.toggle('on', AUTO.on); b.setAttribute('aria-pressed', String(AUTO.on));
  const waiting = AUTO.on && autoPausedWhy() === 'team'; b.classList.toggle('waiting', waiting);   // still on (gold); just waiting for a healed team
  const t = !AUTO.on ? 'Auto' : waiting ? 'Waiting' : 'On'; if (b.lastElementChild.textContent !== t) b.lastElementChild.textContent = t;
}
/* why auto battle is waiting right now ('' = it can fight). It stays on through all of these and
   carries on by itself afterwards; only the button turns it off. */
function autoPausedWhy() {
  if (B || VIEW !== 'map' || SOC.busy() || RANK.busy()) return 'away';   // a battle, catch, leader, group boss or friend battle
  if (AUTO.trade && SOC.socialOpen?.()) return 'away';      // a trade is open in Social
  AUTO.trade = false;
  if (allFainted()) return 'team';                          // waits until the team is healed or revived
  return '';
}
/* leaving the map: the fight in progress just ends (nothing happens to either side) and auto battle waits */
function pauseAuto() {
  if (!AUTO.on) return;
  if (AUTO.fight) { AUTO.fight.w.auto = false; AUTO.fight = null; }
  AUTO.back = null; AUTO.away = true;
}
function setAuto(on) {
  const A = ABset(); if (on && A.on === false) return;
  if (on && allFainted()) return toast('Your team needs healing before auto battle', 2400);
  if (!on) return stopAuto('Auto battle is off');
  AUTO.on = true; AUTO.fight = null; AUTO.restUntil = G.t + 1; updateAutoBtn();
  toast(`Auto battle on: your team fights wild Unis within ${A.rangeMetres || 40} m. It leaves shinies, mythicals and Unis you haven't caught yet.`, 3800);
}
function stopAuto(why) {
  if (!AUTO.on) return;
  if (AUTO.fight) AUTO.fight.w.auto = false;   // a fight in progress just ends: nothing happens to either side
  AUTO.on = false; AUTO.fight = null; AUTO.back = null; updateAutoBtn(); if (why) toast(why, 2600);
}
$('#autoBtn').onclick = () => setAuto(!AUTO.on);
/* the fight's hits grouped into a few clashes for the map (AUTO_BATTLE.show.maxClashes), with the HP
   each side has after every clash, so the numbers and bars on the map match the real result */
function clashList(sim) {
  const L = sim.log, n = clamp(Math.ceil(L.length / 2), 1, ABset().show?.maxClashes || 5), out = [];
  for (let k = 0; k < n; k++) {
    const part = L.slice(Math.floor(k * L.length / n), Math.floor((k + 1) * L.length / n)); if (!part.length) continue;
    const fi = part[0].i, ft = sim.team[fi] || sim.team[0], endI = part[part.length - 1];
    out.push({ me: part.filter((e) => e.side === 'me').reduce((a, e) => a + e.d, 0), foe: part.filter((e) => e.side === 'foe' && e.i === fi).reduce((a, e) => a + e.d, 0),
      sid: ft.u.sid, shiny: !!ft.u.shiny, fmax: stats(ft.u).hp, fstart: part[0].side === 'me' ? part[0].mhp : part[0].mhp + part[0].d, fhp: endI.i === fi ? endI.mhp : 0,
      wmax: sim.foeMax, whp: endI.fhp, fainted: part.some((e) => e.side === 'foe' && e.i === fi && e.mhp === 0) });
  }
  if (!out.length) { const ft = sim.team[0]; out.push({ me: 0, foe: 0, sid: ft.u.sid, shiny: !!ft.u.shiny, fmax: stats(ft.u).hp, fstart: ft.u.hp, fhp: ft.u.hp, wmax: sim.foeMax, whp: sim.foeMax, fainted: false }); }
  return out;
}
/* what the map draws for auto battle (WorldView.sync, "auto battle on the map") */
function clashState() {
  const f = AUTO.fight, b = AUTO.back, SH = ABset().show || {};
  if (f && G.wild.includes(f.w)) return { id: f.id, phase: 'fight', t: G.t - f.t0, dur: f.end - f.t0, from: f.from, to: [f.w.x, f.w.y], foe: f.w, clashes: f.vis, won: f.sim.won, wiped: f.sim.wiped, buddy: f.useBuddy, show: SH };
  if (b && G.t < b.until) return { id: b.id, phase: 'back', t: G.t - b.t0, dur: b.until - b.t0, from: b.from, to: b.buddy ? [G.bx, G.by] : [G.px, G.py], buddy: b.buddy, sid: b.sid, shiny: b.shiny, show: SH };
  return null;
}
function simAuto(w) {
  const A = ABset(), foe = makeUni(w.sid, w.lvl, false), R = rulesFrom(stats, typesOf);
  const team = partyUnis().filter((u) => u.hp > 0).map((u) => ({ u, hp: u.hp }));
  const bi = team.findIndex((t) => t.u.uid === S.buddy); if (bi > 0) team.unshift(...team.splice(bi, 1));   // your buddy goes first (it's the one shown running over)
  const log = [], foeMax = foe.hp;
  const hitOf = (a, d, m) => {   // statuses (js/status.js) work here too: skipped turns, weaker burned hits, new statuses
    const mv = MOVES[m]; if (!mv || STA.beforeMove(a, Math.random, mv).skip || Math.random() * 100 >= mv.acc) return 0;
    const ms = STA.moveStatus(mv, m); if (ms && Math.random() < ms.chance) STA.inflict(d, ms.k, Math.random, typesOf);
    if (!(mv.power > 0)) return 0;
    const stab = typesOf(a).includes(mv.type) ? 1.25 : 1, crit = Math.random() < 1 / 16 ? 1.5 : 1;
    STA.onHit(d, mv);
    return Math.round(damageOf(a.lvl, mv.power, stats(a).atk, stats(d).def, stab, effOf(mv.type, d), crit, rand(.85, 1)) * STA.damageMult(a));
  };
  const tickOf = (u, hp) => STA.endTurn({ ...u, hp }, stats(u).hp).dmg || 0;
  const bestMove = (a, d) => { let bm = null, bv = 0; for (const m of a.moves) { const r = damageRange(R, a, d, m); const v = r ? r.max * (MOVES[m].acc / 100) : 0; if (v > bv) { bv = v; bm = m; } } return bm; };
  const foeMoves = foe.moves.filter((m) => MOVES[m]?.power > 0);
  let i = 0, fhp = foe.hp, turns = 0;
  while (i < team.length && fhp > 0 && turns < (A.maxTurns || 40)) {
    turns++; const me = team[i], meFirst = stats(me.u).spd >= stats(foe).spd;
    for (const side of meFirst ? ['me', 'foe'] : ['foe', 'me']) {
      if (fhp <= 0 || me.hp <= 0) break;
      if (side === 'me') { const m = bestMove(me.u, foe), d = m ? hitOf(me.u, foe, m) : 0; fhp -= d; log.push({ side, d, i, fhp: Math.max(0, fhp), mhp: me.hp }); }
      else if (foeMoves.length) { const d = hitOf(foe, me.u, foeMoves[randi(0, foeMoves.length - 1)]); me.hp = Math.max(0, me.hp - d); log.push({ side, d, i, fhp: Math.max(0, fhp), mhp: me.hp }); }
    }
    if (fhp > 0) fhp -= tickOf(foe, fhp); if (me.hp > 0) me.hp = Math.max(0, me.hp - tickOf(me.u, me.hp));   // burn and poison
    if (me.hp <= 0) i++;
  }
  for (const t of team) delete t.u.status;   // statuses end with the fight
  return { won: fhp <= 0, wiped: i >= team.length, turns, team, log, foeMax };
}
function autoTick() {
  updateAutoBtn();
  if (!AUTO.on || !S) return;
  const why = autoPausedWhy();
  if (why) { pauseAuto(); return; }
  if (AUTO.away) { AUTO.away = false; AUTO.restUntil = G.t + (ABset().resumeSeconds ?? 0); }   // back on the map: carries on (after resumeSeconds; 0 = at once). A Uni you tap is always yours: starting your battle ends any auto fight with it
  if (document.hidden || G.hatching) return;
  const A = ABset(), f = AUTO.fight;
  if (f) {
    if (!G.wild.includes(f.w)) { f.w.auto = false; AUTO.fight = null; return; }   // it ran off or ran out of time
    if (G.t >= f.end) finishAuto(f);
    return;
  }
  if (G.t < AUTO.restUntil) return;
  const range = (A.rangeMetres || 40) * GEO.unitsPerMetre; let best = null, bd = Infinity;
  for (const w of G.wild) { if (!autoOk(w)) continue; const d = dist(G.px, G.py, w.x, w.y); if (d < range && d < bd) { bd = d; best = w; } }
  if (!best) { AUTO.restUntil = G.t + 2; return; }
  const sim = simAuto(best);
  best.auto = true; best.walking = false;
  const f0 = sim.team[0]?.u, useBuddy = !!f0 && f0.uid === S.buddy;
  AUTO.fight = { w: best, sim, t0: G.t, end: G.t + Math.max(A.minFightSeconds || 10, sim.turns * (A.secondsPerTurn || 2.5)), fx: 0, id: ++AUTO.n,
    from: useBuddy ? [G.bx, G.by] : [G.px, G.py], useBuddy, vis: clashList(sim) };
}
async function finishAuto(f) {
  const A = ABset(), w = f.w, sp = SPECIES[w.sid]; AUTO.fight = null; w.auto = false;
  const last = f.vis[f.vis.length - 1], standing = f.sim.team.find((t) => t.hp > 0);
  if (standing) AUTO.back = { id: f.id, t0: G.t, until: G.t + (A.show?.returnSeconds ?? 1.2), from: [w.x, w.y], sid: standing.u.sid, shiny: !!standing.u.shiny, buddy: standing.u.uid === S.buddy, size: last?.fsize };
  for (const t of f.sim.team) t.u.hp = Math.max(0, Math.min(t.u.hp, t.hp));   // real HP loss
  G.wild = G.wild.filter((x) => x !== w); if (w.gid) markGone(w.gid, w.dieMs);   // gone for you only
  S.seen[w.sid] = 1; S.stats.battles++; S.stats.autoBattles = (S.stats.autoBattles || 0) + 1;
  if (f.sim.won) {
    S.stats.wins = (S.stats.wins || 0) + 1;
    const xp = Math.round((10 + w.lvl * 6) * RARITY[sp.rarity].xp * EV.xpFactor(w.land || landHere(w.x, w.y)));
    const amt = Math.max(1, Math.round(xp * (TUNING.teamXpShare || 0)));
    const tell = (t, ms = 2600) => { if (!/ gained \d+ XP/.test(t)) toast(t, ms); return Promise.resolve(); };   // level-ups and new moves still show
    let coins = 0; const wc = TUNING.winCoins; if (A.winCoins !== false && wc && Math.random() < wc[0]) { coins = randi(wc[1], wc[2]); S.items.coin_ancient = (S.items.coin_ancient || 0) + coins; }
    if (GFX_OK) VIEWS.world.burstAt(w.x, w.y, '#ffd84a', 22);
    toast(`Auto battle: your team beat a wild ${sp.name} (+${amt} XP each${coins ? `, ${coins} Ancient Coin${coins > 1 ? 's' : ''}` : ''})`, 2600);
    for (const u of partyUnis()) if (u.hp > 0 && u.lvl < 100) await giveXP(u, amt, tell);
    UB.afterBattle();
  } else if (!f.sim.wiped) toast(`The wild ${sp.name} ran off`, 2000);
  save();
  if (allFainted()) { S.wipedAt = Date.now(); save(); updateHealGuide(); pauseAuto(); toast('Your team fainted. Auto battle stays on and carries on once your team is healed or revived.', 3600); }
  else AUTO.restUntil = G.t + (A.restSeconds ?? 6);
}

/* ---------- nearby friends on the map (SOCIAL.nearby; js/social.js) ----------
   Only a friend's rough square (about 150 m) is known. Each one stands at a steady made-up spot
   inside that square (from their id + square, so it doesn't jump around), never right on top of
   you, with "≈" before their name to show the spot is approximate. Objects are kept per friend so
   the 3D model is built once; a new outfit or buddy makes a new one. */
const FRIENDS = { objs: new Map(), list: [], at: -9 };
$('#exactchip').onclick = () => showFriends('friends');
function geoToMapQuiet(lat, lon) { if (G.real) return WM.geoToMapNow(lat, lon); if (WORLD.on && !WORLD.land) return worldGeoToMap(lat, lon); return geoToMap(lat, lon); }
/* the other way round: a spot on the map -> latitude and longitude */
function mapToGeoQuiet(x, y) {
  if (G.real) return WM.mapToGeo(x, y);
  const A = WORLD.on && !WORLD.land && WORLD.anchor ? WORLD.anchor : { lat: GEO.anchorLat, lon: GEO.anchorLon, map: GEO.anchorMap };
  const a = GEO.rotation * Math.PI / 180, s = GEO.unitsPerMetre, dx = (x - A.map[0]) / s, dy = (y - A.map[1]) / s;
  const E = dx * Math.cos(a) + dy * Math.sin(a), N = dx * Math.sin(a) - dy * Math.cos(a);
  return { lat: A.lat + N / 110850, lon: A.lon + E / (Math.cos(A.lat * Math.PI / 180) * 111320) };
}
function hash01(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function friendsOnMap() {
  const N = (typeof SOCIAL !== 'undefined' && SOCIAL.nearby) || {};
  if (G.t - FRIENDS.at < (N.mapRefreshSeconds || 2)) return FRIENDS.list;
  FRIENDS.at = G.t;
  const chip = $('#exactchip'); if (chip) chip.classList.toggle('hidden', !SOC.sharingExact());   // the sign that you're sharing your exact spot
  if (N.showOnMap === false || !S) return (FRIENDS.list = []);
  const live = new Set(), gapRough = (N.mapGapMetres ?? 30) * GEO.unitsPerMetre;
  FRIENDS.list = SOC.nearbyFriends().slice(0, N.mapMax || 8).map((f) => {
    const u = .15 + .7 * hash01(f.fid + f.cell), v = .15 + .7 * hash01(f.cell + f.fid + 'v');
    const m = geoToMapQuiet(f.box.lat - f.box.h / 2 + v * f.box.h, f.box.lon - f.box.w / 2 + u * f.box.w);
    let x = f.exact ? geoToMapQuiet(f.box.lat, f.box.lon).x : m.x, y = f.exact ? geoToMapQuiet(f.box.lat, f.box.lon).y : m.y;   // an exact spot (about 5 m) is drawn where it is
    const gap = f.exact ? (N.exact?.gapMetres ?? 4) * GEO.unitsPerMetre : gapRough, d = dist(x, y, G.px, G.py);
    if (d < gap) { const a = d > .01 ? Math.atan2(y - G.py, x - G.px) : hash01(f.fid) * Math.PI * 2; x = G.px + Math.cos(a) * gap; y = G.py + Math.sin(a) * gap; }
    const bud = f.buddy && SPECIES[f.buddy.sid] ? { sid: EVO.sidOf(f.buddy), shiny: !!f.buddy.shiny } : null;
    const key = JSON.stringify([f.look, bud, f.faction, !!f.exact]);
    let o = FRIENDS.objs.get(f.fid);
    if (!o || o.key !== key) { o = { friend: true, fid: f.fid, key, exact: !!f.exact, look: OUT.cleanLook(f.look), colour: LANDS[f.faction]?.colour || '#9aa4ad', buddy: bud }; FRIENDS.objs.set(f.fid, o); }
    o.x = x; o.y = y; o.name = f.name; live.add(f.fid);
    return o;
  });
  for (const k of [...FRIENDS.objs.keys()]) if (!live.has(k)) FRIENDS.objs.delete(k);
  return FRIENDS.list;
}

/* ---------- new version check ----------
   tools/stamp_build.mjs writes version.json with each push. Now and then (and when the app comes back
   to the front) the game reads it; when a newer build is out, a small bar offers a reload. It waits
   while you're in a battle, a catch or a menu. The reload opens the page at a new address (?b=build),
   so the browser can't serve the old files. What changed then shows in a pop-up (js/news.js). */
let NEW_BUILD = null;
async function checkBuild() {
  if (!window.EPIC_BUILD || location.protocol === 'file:') return;
  try { const j = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json(); if (j?.build && j.build !== window.EPIC_BUILD) NEW_BUILD = j.build; } catch (e) { }
}
function updateBuildBar() {
  const el = $('#updBar'); if (!el) return;
  const show = !!NEW_BUILD && !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !G.updLater;
  el.classList.toggle('hidden', !show);
}
$('#updGo')?.addEventListener('click', () => { save(); location.replace(location.pathname + '?b=' + encodeURIComponent(NEW_BUILD)); });
$('#updLater')?.addEventListener('click', () => { G.updLater = true; updateBuildBar(); setTimeout(() => { G.updLater = false; }, 15 * 60e3); });
setInterval(checkBuild, 5 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkBuild(); });
setTimeout(checkBuild, 15000);
if (/[?&]b=/.test(location.search)) try { history.replaceState(null, '', location.pathname); } catch (e) { }   // tidy the address after an update reload

/* ---------- main loop ---------- */
let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;   // raw: the real frame time, for the dev readout
  if (S && G.mapImg && !G.busy && VIEW === 'map') update(dt);
  if (VIEW === 'catch') { CC.t += dt; CC.w = innerWidth; CC.h = innerHeight; if (B) { catchStep(dt); drawCatch(); } }
  if (GFX_OK) tickAnims(dt);   // model animation clips (driven from here so they also run inside AR+)
  if (GFX_OK && S && G.mapImg && !LM.covers() && !SOC.mapRests()) {   // Line Mode covers the whole map, a friend's 3D page most of it: no need to draw it
    if (VIEW === 'map') { if (VIEWS.world.beacon) VIEWS.world.beacon.visible = !G.real || !!WM.F?.park;   // the carousel's heal sign only where the park is on the map
      VIEWS.world.sync(worldState()); VIEWS.world.frame(dt); WM.frame(dt, { px: G.px, py: G.py, real: !!G.real, overlay: WORLD.on && !WORLD.land }); EV.worldFrame(VIEWS.world, dt, G.land); }
    else if (VIEW === 'battle') VIEWS.battle.frame(dt);
    else if (VIEW === 'catch') VIEWS.catch.frame(dt);
    else if (VIEW === 'photo') PH.frame(dt);
    else if (VIEW === 'buddy') BB.frame(dt, raw);
    if (!Gfx.xrOn || VIEW === 'catch' || VIEW === 'photo') Gfx.draw();   // AR+ draws the catch screen or AR photo   // while an AR+ session is closing, don't paint the battle into the camera view
  }
  devFrame(raw);
  if (!GFX_OK) requestAnimationFrame(frame);
}
function worldState() {
  const b = byUid(S.buddy);
  return { clash: AUTO.on || AUTO.back ? clashState() : null, friends: friendsOnMap(), leaders: G.real ? [] : LEAD.mapSpots(), raids: G.real ? RAID.decorate(PL.raids()) : RAID.mapSpots(), heals: G.real ? PL.heals() : [], flags: TK.mapSpots(), px: G.px, py: G.py, dir: G.dir, moving: G.moving, bx: G.bx, by: G.by, buddy: b ? { sid: b.sid, shiny: b.shiny, ...BB.mapLook(b) } : null, wild: G.wild, chests: G.chests, dest: G.route && !G.goal ? G.dest : null, colour: LANDS[S.faction].colour, reach: TUNING.reach, amulet: AMU.auraColour() };
}
function update(dt) {
  G.t += dt;
  const real = wantsReal(); if (real !== G.real) realSwitch(real);   // GPS on the real-world map, or the park map (tap to walk uses the same map as GPS)
  tapStartAtGps();
  G.lastFramePark = WM.isParkFrame;
  const ox = G.px, oy = G.py;   // for egg walking distance
  // walk along the route
  G.moving = false;
  if (G.route && G.route.length) {
    const [tx, ty] = G.route[0], last = G.route.length === 1;
    const d = dist(G.px, G.py, tx, ty), stopAt = last && G.goal ? TUNING.reach * .7 : 4;
    if (d > stopAt) {
      const sp = Math.min(TUNING.walkSpeed * dt, d - stopAt + .1); G.dir = Math.atan2(ty - G.py, tx - G.px);
      const nx = G.px + Math.cos(G.dir) * sp, ny = G.py + Math.sin(G.dir) * sp;
      if (walkable(nx, ny)) { G.px = nx; G.py = ny; G.moving = true; }
      else if (walkable(nx, G.py)) { G.px = nx; G.moving = true; } else if (walkable(G.px, ny)) { G.py = ny; G.moving = true; }
      else G.route.shift();
    } else { G.route.shift(); }
    if (!G.route.length && !dragging) G.route = null;
  }
  eggTick(dist(ox, oy, G.px, G.py));   // eggs: tap-walk distance + hatch check
  autoTick();   // the ⚔ auto battle
  // GPS: follow the phone's real position
  if (gpsActive()) {
    /* GPS comes about once a second and wobbles a few metres even when you stand still. Smooth it:
       ignore wobbles smaller than a dead zone (from the fix's accuracy), then glide toward the newest
       fix with an easing that never stops and starts; turn and switch Walk/Idle gently (TUNING.gpsSmooth). */
    const GS = TUNING.gpsSmooth || {}, upm = GEO.unitsPerMetre, [gx, gy] = GPS.map; G.route = null;
    if (!G.gAnchor || dist(G.gAnchor[0], G.gAnchor[1], gx, gy) > 400) { G.gAnchor = [gx, gy]; if (dist(G.px, G.py, gx, gy) > 400) { G.px = gx; G.py = gy; G.bx = gx - 30; G.by = gy + 20; if (GFX_OK) VIEWS.world.target.set(gx * .1, 1.5, gy * .1); } }   // a big jump: no gliding across the map
    const dead = clamp((GPS.acc || 10) * (GS.deadZone ?? .6), GS.minMetres ?? 2, GS.maxMetres ?? 10) * upm;
    if (dist(G.gAnchor[0], G.gAnchor[1], gx, gy) > dead || G.gSpeed > (GS.walkSpeed ?? .6) * upm) G.gAnchor = [gx, gy];   // walking: follow every fix; standing: only real moves
    const k = 1 - Math.exp(-dt * (GS.follow ?? 2.2)), ox0 = G.px, oy0 = G.py;
    G.px += (G.gAnchor[0] - G.px) * k; G.py += (G.gAnchor[1] - G.py) * k;
    const step = dist(ox0, oy0, G.px, G.py), sp = dt > 0 ? step / dt : 0;
    G.gSpeed = (G.gSpeed || 0) + (sp - (G.gSpeed || 0)) * Math.min(1, dt * 3);   // smoothed speed (units/s)
    if (step > .02) { const want = Math.atan2(G.py - oy0, G.px - ox0); let da = want - G.dir; da = Math.atan2(Math.sin(da), Math.cos(da)); G.dir += da * Math.min(1, dt * 6); }
    G.moving = G.gSpeed > (G.moving ? .5 : 1) * upm * (GS.walkSpeed ?? .6);   // two thresholds, so it doesn't flicker between Walk and Idle
  }
  // wild Unis wander around where they appeared, inside their own land
  for (const w of G.wild) {
    if (w.hx == null) { w.hx = w.x; w.hy = w.y; }
    if (!w.walking && !w.auto && Math.random() < dt * .3) { const a = rand(0, 7), r = rand(10, 60), tx = w.hx + Math.cos(a) * r, ty = w.hy + Math.sin(a) * r; if (landHere(tx, ty) === landHere(w.hx, w.hy) && (!G.real || WM.spotOk(tx, ty, w.land))) { w.tx = tx; w.ty = ty; w.walking = true; } }
    if (w.walking) { const d = dist(w.x, w.y, w.tx, w.ty); if (d < 2) w.walking = false; else { const s = Math.min(d, 26 * dt); w.x += (w.tx - w.x) / d * s; w.y += (w.ty - w.y) / d * s; } }
  }
  // buddy follows
  const bd = dist(G.bx, G.by, G.px, G.py);
  if (bd > 46) { const k = Math.min(1, dt * 4); G.bx += (G.px - 34 * Math.cos(G.dir) - G.bx) * k; G.by += (G.py - 34 * Math.sin(G.dir) + 6 - G.by) * k; }
  // reaching a goal
  if (G.goal && dist(G.px, G.py, G.goal.o.x, G.goal.o.y) <= TUNING.reach && uiIdle()) {   // waits while a menu is open
    const g = G.goal; G.goal = null; G.route = null;
    if (g.kind === 'wild' && G.wild.includes(g.o)) startBattle(g.o);
    else if (g.kind === 'chest' && G.chests.includes(g.o)) openChest(g.o);
  }
  // which land am I in?
  const land = landHere(G.px, G.py, true);
  if (land !== G.land) { G.land = land; $('#landname').textContent = land ? LANDS[land].name : 'Off the paths'; fitLandName(); $('#landchip').style.setProperty('--lc', land ? LANDS[land].colour : '#888'); if (G.t > 1 && land) toast(`Entering ${LANDS[land].name}`, 1800); if (landAt(G.px, G.py) || !G.real || WORLD_MAP.biomeCountsAsVisit) OUT.visit(land); }
  // carousel: free healing (tap it), resting, and the arrow pointing to it
  if (!TUNING.carousel?.onlyWhenAllFainted && carouselReachable() && dist(G.px, G.py, PARK.heal[0], PARK.heal[1]) < (TUNING.carousel?.walkOnto ?? 120) && partyUnis().some((u) => u.hp < stats(u).hp) && G.t - (G.healedAt || 0) > 20) { G.healedAt = G.t; healAtCarousel(); }
  if (G.t - (G.amuAt || 0) > .5) { G.amuAt = G.t; AMU.tick(); }
  restTick(); if (G.t - (G.guideAt || 0) > .25) { G.guideAt = G.t; updateHealGuide(); }
  if (G.t - (G.locAt || 0) > 1.5) { G.locAt = G.t; updateLocHelp(); updateBuildBar(); }
  // spawns
  if (!G.real) LEAD.poll(); RAID.resume();   // land leaders are in the park only (Jaden, Dec 24)
  if (G.real && G.t - (G.placesAt || 0) > 1) { G.placesAt = G.t; springTick(); }   // leader fight effects; ritual boss hits that didn't send before a reload   // effects where other players are fighting a leader
  if (shared()) { if (G.t - (G.gridAt || 0) > 1) { G.gridAt = G.t; worldGridTick(); } localExtrasTick(); }   // the shared world (SHARED_WORLD in data.js)
  else { if (AMU.layer() && G.t - (G.gridAt || 0) > 1) { G.gridAt = G.t; worldGridTick(true); }   // amulets call Unis with the shared world off too
    if (located() && G.t - G.lastSpawn > tune('spawnEvery') / DEVSTATE.spawnBoost / EV.spawnRate(G.land)) { G.lastSpawn = G.t; if (G.wild.length < tune('maxWild') + EV.extraWild(G.land)) spawnWild(); }   // EV: limited-time events (js/events.js)
    chestsTick(); }
  MY.tick();   // mythical: expiry, and back on the map after a reload
  regen(dt);
  G.wild = G.wild.filter((w) => w.keep || w.auto || w.gid || (G.t - w.born < (w.life || TUNING.wildLife) && dist(w.x, w.y, G.px, G.py) < TUNING.despawnDist));
  // save position every few seconds of walking
  if (GFX_OK && VIEW === 'map') { const tc = FAC.trail(G.t, G.moving); if (tc) VIEWS.world.burstAt(G.px, G.py, tc, 2); }   // faction rank 7: a trail in your faction's colours
  if (G.moving && G.t - (G.lastPosSave || 0) > 6) { G.lastPosSave = G.t; try { S.pos = [Math.round(G.px), Math.round(G.py)]; localStorage.setItem(SAVE_KEY, saveJson()); } catch (e) { } }
}
/* ---------- the Constellation Carousel: free team healing ----------
   Tap it when you're close (TUNING.carousel.reach). With onlyWhenAllFainted
   it only heals once every team Uni has fainted. While your team is down an
   arrow at the top points the way. If the carousel isn't on your map (World
   GPS one-land mode, the real-world map) your team rests instead and gets
   back up after TUNING.carousel.restMinutes.                            */
const allFainted = () => { const p = partyUnis(); return p.length > 0 && p.every((u) => u.hp <= 0); };
const carouselReachable = () => !(WORLD.on && WORLD.land) && !G.real;
function healAtCarousel() {
  const C = TUNING.carousel || {};
  if (dist(G.px, G.py, PARK.heal[0], PARK.heal[1]) > (C.reach || 280)) {
    if (!tapMode()) return toast(`Walk closer to the carousel: about ${Math.round(dist(G.px, G.py, PARK.heal[0], PARK.heal[1]) / GEO.unitsPerMetre)} m away`, 2000);
    setDest(PARK.heal[0], PARK.heal[1] + 70); return toast('Walking to the Constellation Carousel...', 1500);
  }
  if (C.onlyWhenAllFainted && !allFainted()) return toast('The carousel heals your team when every Uni has fainted. Yours can still battle!', 2600);
  if (!partyUnis().some((u) => u.hp < stats(u).hp)) { if (GFX_OK) VIEWS.world.burstAt(PARK.heal[0], PARK.heal[1], '#9ad0ff', 30); return toast('Your team is already at full health.', 2000); }
  partyUnis().forEach((u) => u.hp = stats(u).hp); S.wipedAt = 0; S.stats.healed = (S.stats.healed || 0) + 1; AU.sfx('heal'); save(); updateHealGuide();
  if (GFX_OK) { VIEWS.world.burstAt(PARK.heal[0], PARK.heal[1], '#ffe9a0', 90); VIEWS.world.spinCarousel?.(); setTimeout(() => VIEWS.world.burstAt(PARK.heal[0], PARK.heal[1], '#9ad0ff', 70), 450); setTimeout(() => VIEWS.world.burstAt(PARK.heal[0], PARK.heal[1], '#ff9ad6', 70), 900); }
  toast('The carousel spins and its lights glow... your team is fully healed!', 3200);
}
/* ---------- healing springs on the real map (js/places.js, REAL_PLACES.heal): tap one in reach, or walk onto it ---------- */
function healAtSpring(h) {
  const reach = h.reach || 90, d = dist(G.px, G.py, h.x, h.y);
  if (d > reach) {
    if (!tapMode()) return toast(`Walk closer to the ${h.name.toLowerCase()}: about ${Math.round(d / GEO.unitsPerMetre)} m away`, 2000);
    setDest(h.x, h.y); return toast(`Walking to the ${h.name.toLowerCase()}...`, 1500);
  }
  if (!partyUnis().some((u) => u.hp < stats(u).hp)) { if (GFX_OK) VIEWS.world.burstAt(h.x, h.y, '#9ad0ff', 30); return toast('Your team is already at full health.', 2000); }
  partyUnis().forEach((u) => u.hp = stats(u).hp); S.wipedAt = 0; S.stats.healed = (S.stats.healed || 0) + 1; AU.sfx('heal'); save(); updateHealGuide(); G.healedAt = G.t;
  if (GFX_OK) { VIEWS.world.burstAt(h.x, h.y, '#ffe9a0', 70); setTimeout(() => VIEWS.world.burstAt(h.x, h.y, h.colour, 60), 450); }
  toast(`The ${h.name.toLowerCase()} sparkles... your team is fully healed!`, 3000);
}
function springTick() {
  const hs = PL.heals(), rs = PL.raids();
  if (hs.length || rs.length) PL.maybeWarn(toast);   // a short "stay aware" line, once a day
  const h = PL.nearestHeal(); if (!h || REAL_PLACES.heal?.walkOnto === false) return;
  if (dist(G.px, G.py, h.x, h.y) <= h.reach * .6 && partyUnis().some((u) => u.hp < stats(u).hp) && G.t - (G.healedAt || 0) > 20) healAtSpring(h);
}
const healHint = () => carouselReachable() ? 'Tap the Constellation Carousel to heal them for free.' : G.real && PL.nearestHeal() ? `Visit a ${REAL_PLACES.heal.name.toLowerCase()} to heal them, or let them rest.` : 'They\'ll be ready soon.';
/* resting away from the carousel */
function restTick() {
  if (S && !S.wipedAt && allFainted() && !G.busy) { S.wipedAt = Date.now(); save(); }   // fainted some other way: the clock starts now
  if (!S || !S.wipedAt || !allFainted()) { if (S && S.wipedAt && !allFainted()) S.wipedAt = 0; return; }
  if (carouselReachable()) return;
  const C = TUNING.carousel || {}, done = S.wipedAt + (C.restMinutes ?? 5) * 60000;
  if (Date.now() >= done) { partyUnis().forEach((u) => u.hp = Math.max(1, Math.round(stats(u).hp * (C.restHp ?? .5)))); S.wipedAt = 0; save(); toast('Your team has rested and is ready to go again!', 3000); }
}
/* ---------- emergency revive (TUNING.emergencyRevive): once the whole team has been down for
   waitSeconds, bring back the first `share` of the team (rounded up, in team order, so your lead
   comes back) at `hp` of their max HP, from anywhere. The clock is S.wipedAt, which is saved, so
   it keeps running through a reload; healing any other way clears it. */
const reviveLeft = () => { const E = TUNING.emergencyRevive; return !E?.on || !S.wipedAt ? Infinity : Math.max(0, S.wipedAt + (E.waitSeconds ?? 30) * 1000 - Date.now()); };
const reviveCount = () => { const n = partyUnis().length; return Math.max(1, Math.min(n, Math.ceil(n * (TUNING.emergencyRevive?.share ?? .5)))); };
function emergencyRevive() {
  if (!allFainted() || reviveLeft() > 0 || G.busy) return;
  const back = partyUnis().slice(0, reviveCount());
  for (const u of back) u.hp = Math.max(1, Math.ceil(stats(u).hp * (TUNING.emergencyRevive?.hp ?? .25)));
  S.wipedAt = 0; save(); updateHealGuide();
  toast(`${back.map(nameOf).join(', ')} ${back.length > 1 ? 'are' : 'is'} back on their feet with ${Math.round((TUNING.emergencyRevive?.hp ?? .25) * 100)}% HP.`, 3200);
}
/* the bar at the top while your team is down: the way to the carousel, and the emergency revive */
function updateHealGuide() {
  const el = $('#healGuide'); if (!el || !S) return;
  const show = allFainted() && VIEW === 'map';
  el.classList.toggle('hidden', !show); if (!show) return;
  if (!el.querySelector('#revHalf')) {   // built once; the parts are updated in place so a tap on the button is never lost
    el.innerHTML = '<span class="arr">▲</span><span class="txt"></span><button class="revBtn" id="revHalf"></button>';
    el.querySelector('#revHalf').onclick = emergencyRevive;
  }
  const arr = el.querySelector('.arr'), txt = el.querySelector('.txt'), btn = el.querySelector('#revHalf');
  const E = TUNING.emergencyRevive, rl = reviveLeft(), on = !!(E?.on && S.wipedAt);
  btn.classList.toggle('hidden', !on); btn.disabled = rl > 0; btn.classList.toggle('ready', rl <= 0);
  const bt = rl > 0 ? `Revive ${reviveCount()} in ${Math.ceil(rl / 1000)}s` : `Revive ${reviveCount()} now`; if (on && btn.textContent !== bt) btn.textContent = bt;
  const spring = !carouselReachable() && G.real ? PL.nearestHeal() : null;
  if (!carouselReachable() && !spring) {
    const left = Math.max(0, (S.wipedAt || Date.now()) + (TUNING.carousel?.restMinutes ?? 5) * 60000 - Date.now());
    arr.classList.add('hidden'); txt.textContent = `Team resting · ${Math.ceil(left / 60000)} min`; return;
  }
  const hx = spring ? spring.x : PARK.heal[0], hy = spring ? spring.y : PARK.heal[1];
  const dx = hx - G.px, dy = hy - G.py, m = Math.round(Math.hypot(dx, dy) / GEO.unitsPerMetre);
  const yaw = GFX_OK ? VIEWS.world.yaw : 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const ang = Math.atan2(dx * rx + dy * rz, dx * fx + dy * fz) * 180 / Math.PI;
  arr.classList.remove('hidden'); arr.style.transform = `rotate(${ang.toFixed(0)}deg)`;
  if (spring) { const left = Math.max(0, (S.wipedAt || Date.now()) + (TUNING.carousel?.restMinutes ?? 5) * 60000 - Date.now()); txt.textContent = `${spring.name} · ${m * GEO.unitsPerMetre <= spring.reach ? 'in reach: tap it' : m + ' m'} · resting ${Math.ceil(left / 60000)} min`; return; }
  txt.textContent = `Carousel heal · ${m * GEO.unitsPerMetre <= (TUNING.carousel?.reach ?? 280) ? 'in reach: tap it' : m + ' m'}`;
}
/* =============================== spawns & chests =============================== */
/* slow healing out of battle: team Unis that haven't fainted get back TUNING.regenPerMinute of max HP a minute */
const REGEN = new Map();
function regen(dt) {
  if (!TUNING.regenPerMinute || G.busy) return;
  for (const u of partyUnis()) {
    const max = stats(u).hp; if (u.hp <= 0 || u.hp >= max) { REGEN.delete(u.uid); continue; }
    const acc = (REGEN.get(u.uid) || 0) + max * TUNING.regenPerMinute * BB.restSpeed(u) * dt / 60, whole = Math.floor(acc);
    REGEN.set(u.uid, acc - whole); if (whole) u.hp = Math.min(max, u.hp + whole);
  }
}
/* how much of its HP bar a Uni has lost: 0 at full HP, ~1 at 1 HP */
const hpLoss = (u) => 1 - clamp(u.hp / stats(u).hp, 0, 1);
/* chance the wild Uni runs off after breaking out of a coin (lower when weakened or calmed) */
function fleeChance() {
  const sp = SPECIES[B.foe.sid], base = sp.flee ?? RARITY[sp.rarity].flee;
  const weak = 1 - TUNING.lowHpFleeCut * Math.pow(hpLoss(B.foe), TUNING.lowHpFleeCurve);
  return clamp(base * weak * (B.berry ? B.berry.flee : 1), 0, 1);
}
/* every shiny roll for a new wild Uni goes through here (the dev tool can force the next one) */
/* =================== SHARED WORLD (SHARED_WORLD in data.js) ===================
   Each square of the world (cell) rolls a spawn every slotMinutes. The rolls use
   a random generator seeded from the seed, the cell and the slot, so every phone
   gets the same Uni at the same spot for the same time. Shininess is seeded per
   player (their friend code) and the level follows each player's team.
   Gone list: S.gone[id] = when that spawn would have ended. */
const shared = () => typeof SHARED_WORLD !== 'undefined' && SHARED_WORLD.on !== false;
const worldNow = () => EV.now();   // phone clock, corrected by the sign-in server's clock when it's off (syncClock)
function withSeed(seed, fn) {   // runs fn with Math.random replaced by a seeded generator (all spawn helpers use Math.random)
  const orig = Math.random; Math.random = EV.prng(seed);
  try { return fn(); } finally { Math.random = orig; }
}
function markGone(id, until) { S.gone = S.gone || {}; S.gone[id] = Math.round(until || worldNow() + 3600e3); save(); }
function pruneGone(now) { if (!S.gone) return; for (const k of Object.keys(S.gone)) if (S.gone[k] < now) delete S.gone[k]; }
/* where am I, in the frame the cells use: the park map (map units) or the real map (latitude/longitude) */
function gridFrame() {
  if (!G.real) return { mode: 'p', upm: GEO.unitsPerMetre };
  const g = WM.mapToGeo(G.px, G.py); return { mode: 'r', lat: g.lat, lon: g.lon };
}
/* the spawn of one cell in one slot, or null. Same answer on every phone. */
function cellRoll(kind, C, fr, cx, cy, slot) {
  const amu = AMU.ofKind(kind), id = `${kind}:${fr.mode}:${cx}:${cy}:${slot}`, seed = EV.hash32(SHARED_WORLD.seed + '|' + id + (kind === 'f' || amu ? '|' + (S.code || '') : ''));   // f: your faction boost, amu: your amulet (js/amulets.js): seeded for you only
  return withSeed(seed, () => {
    const slotMs = C.slotMinutes * 60e3, phase = (EV.hash32(`${kind}:${fr.mode}:${cx}:${cy}`) % 1000) / 1000 * slotMs;
    const t0 = slot * slotMs + phase, life = rand(C.life[0], C.life[1]) * slotMs, start = t0 + Math.random() * (slotMs - life);
    const rx = Math.random(), ry = Math.random(), r1 = Math.random();
    let x, y, lat, lon;
    if (fr.mode === 'p') { const cs = C.cellMetres * fr.upm; x = (cx + .1 + rx * .8) * cs; y = (cy + .1 + ry * .8) * cs; if (x < 40 || y < 60 || x > W - 40 || y > W - 40) return null; }
    else {
      const dLat = C.cellMetres / 111320; lat = (cy + .1 + ry * .8) * dLat;
      const dLon = C.cellMetres / (111320 * Math.cos((cy + .5) * dLat * Math.PI / 180)); lon = (cx + .1 + rx * .8) * dLon;
      const m = WM.geoToMapNow(lat, lon); x = m.x; y = m.y;
      if (!WM.scoresAt(x, y)) return 'wait';   // its map tile hasn't loaded yet: decide once it has (so every phone sees the same place)
    }
    const land = amu ? amu.land || S.faction : kind === 'f' ? (S.faction in LANDS ? S.faction : null) : spawnLandAt(x, y); if (!land) return null;
    if ((kind === 'f' || amu) && fr.mode === 'p' && !landAt(x, y)) return null;   // park map: only on walkable ground
    const rate = amu ? 1 : kind !== 'c' ? EV.spawnRate(land) * (1 + EV.extraWild(land) / Math.max(1, tune('maxWild'))) : EV.chestRate(land);
    if (r1 >= (fr.mode === 'r' ? C.realChance ?? C.chance : C.chance) * rate * (kind === 'f' ? FAC.boost() : 1)) return null;   // faction ranks and wins make your own boost stronger
    if (fr.mode === 'r' && !amu && !WM.spotOk(x, y, land)) return null;
    const o = { id, land, start, die: start + life, x, y, lat, lon };
    if (kind === 'c') return EV.markChest(o);
    if (kind === 'f') o.boost = true;
    const pool = UNIS.filter((u) => (amu ? amuletCalls(amu, u) : u.land === land && wildOk(u))); if (!pool.length) return null;
    const ev = amu ? { tier: () => 1, species: () => 1, shiny: 1 } : EV.spawnMods(land, pool);   // events don't change what an amulet calls
    o.tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => MY.tierWeight(r, ev.tier));
    o.sp = pickWeighted(pool.filter((u) => u.rarity === o.tier), (u) => (u.spawnWeight ?? 1) * ev.species(u)).id;
    if (amu) { o.land = SPECIES[o.sp].land; if (fr.mode === 'r' && !WM.spotOk(x, y, o.land)) return null; }   // it brings its own land's look; the spot has to suit it
    o.lvlRoll = randi(-TUNING.wildLevelSpread, TUNING.wildLevelSpread); o.evoRoll = Math.random(); o.shinyBoost = ev.shiny;
    const hu = EV.holidayWild(o.land, start, { park: atPark(), tier: o.tier, only: amu ? (u) => AMU.matches(amu, u) : null }); if (hu) { o.sp = hu.id; o.tier = hu.rarity; if (amu) o.land = hu.land; }   // a holiday event may turn it into one of its Unis (js/holidays.js); last, so the normal rolls stay the same
    return o;
  });
}
const kindOf = (w) => w.gid.slice(0, w.gid.indexOf(':'));   // 'u' shared Uni, 'c' shared chest, 'f' faction boost, 'a-<id>' called by an amulet
/* the cells around me, every kind: add what's due, drop what's over or out of range */
function worldGridTick(amuletOnly = false) {
  if (!S || !located()) return;
  const now = worldNow(), fr = gridFrame(); pruneGone(now);
  const FB = SHARED_WORLD.factionBoost, AL = AMU.layer();
  if (G.wild.some((w) => AMU.isCalled(w.gid) && kindOf(w) !== AL?.kind && !w.auto)) G.wild = G.wild.filter((w) => !AMU.isCalled(w.gid) || kindOf(w) === AL?.kind || w.auto);   // another amulet (or none): the ones the last one called wander off
  for (const [kind, C, list] of [...(amuletOnly ? [] : [['u', SHARED_WORLD.unis, G.wild], ['c', SHARED_WORLD.chests, G.chests], ...(FB && FB.on !== false ? [['f', FB, G.wild]] : [])]), ...(AL ? [[AL.kind, AL.C, G.wild]] : [])]) {
    const want = new Map(), slotMs = C.slotMinutes * 60e3, n = Math.ceil(C.radiusMetres / C.cellMetres);
    let cx0, cy0, cells = [];
    if (fr.mode === 'p') { const cs = C.cellMetres * fr.upm; cx0 = Math.floor(G.px / cs); cy0 = Math.floor(G.py / cs); for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) cells.push([cx0 + dx, cy0 + dy]); }
    else {
      const dLat = C.cellMetres / 111320; cy0 = Math.floor(fr.lat / dLat);
      for (let dy = -n; dy <= n; dy++) { const cy = cy0 + dy, dLon = C.cellMetres / (111320 * Math.cos((cy + .5) * dLat * Math.PI / 180)), cx = Math.floor(fr.lon / dLon); for (let dx = -n; dx <= n; dx++) cells.push([cx + dx, cy]); }
    }
    for (const [cx, cy] of cells) {
      const phase = (EV.hash32(`${kind}:${fr.mode}:${cx}:${cy}`) % 1000) / 1000 * slotMs, slot = Math.floor((now - phase) / slotMs);
      for (const s of [slot, slot - 1]) {
        const id = `${kind}:${fr.mode}:${cx}:${cy}:${s}`; if (S.gone?.[id]) continue;
        let o = G.gridCache?.get(id); if (o === undefined || o === 'wait') { o = cellRoll(kind, C, fr, cx, cy, s); (G.gridCache ||= new Map()).set(id, o); }
        if (!o || o === 'wait' || o.start > now || o.die <= now || (AL && kind === AL.kind && !AMU.allows(o))) continue;
        if (fr.mode === 'r') { const m = WM.geoToMapNow(o.lat, o.lon); o.x = m.x; o.y = m.y; }
        if (dist(o.x, o.y, G.px, G.py) > C.radiusMetres * GEO.unitsPerMetre) continue;
        want.set(id, o);
      }
    }
    // reconcile: keep the objects already on the map (animations), add the new, drop the rest
    const have = new Map(list.filter((w) => w.gid && kindOf(w) === kind).map((w) => [w.gid, w]));
    for (const [id, o] of want) {
      if (have.has(id)) continue;   // already out: each phone moves it by itself from here (wandering near its spawn spot; map shifts are applied in realSwitch/origin moves)
      list.push(kind !== 'c' ? sharedWild(o, now) : { x: o.x, y: o.y, land: o.land, die: o.die, ev: o.ev, gid: id });
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].gid && kindOf(list[i]) === kind && !want.has(list[i].gid)) list.splice(i, 1);
  }
  if (G.gridCache?.size > 4000) G.gridCache.clear();   // the cache refills itself
}
/* a shared spawn as this player sees it: their level, their shiny roll */
function sharedWild(o, now) {
  const lvl = clamp(avgLevel() + (TUNING.wildLevelOffset || 0) + o.lvlRoll + (RARITY[o.tier].lvlBump || 0), 2, 100);
  const sid = EVO.wildForm(o.sp, lvl, () => o.evoRoll);
  const shiny = withSeed(EV.hash32(o.id + '|' + (S.code || '')), () => rollShiny(o.shinyBoost));   // each player rolls their own shiny
  return { x: o.x, y: o.y, sid, lvl, shiny, land: o.land, gid: o.id, under: AMU.underColour(o.id), dieMs: o.die, born: G.t - (now - o.start) / 1000, life: (o.die - o.start) / 1000 };
}
/* on your phone only: dev-tool spawn boost, and a chance for your own mythical (MY: js/mythic.js) */
function localExtrasTick() {
  if (!located()) return;
  const every = tune('spawnEvery');
  if (DEVSTATE.spawnBoost > 1 && G.t - (G.lastSpawn || 0) > every / (DEVSTATE.spawnBoost - 1)) { G.lastSpawn = G.t; if (G.wild.filter((w) => !w.gid).length < tune('maxWild')) spawnWild(); }
  if (G.t - (G.mythAt || 0) > every) { G.mythAt = G.t; if (MY.canSpawn() && Math.random() < (RARITY.mythical?.weight || 0) / 100) spawnWild(true, null, true); }
}
/* a phone with a wrong clock would see a different world: when signed in, compare with the
   sign-in server's clock once (a fresh token's issue time) and correct by the difference */
async function syncClock() {
  try {
    const u = AUTH.user(); if (!u?.getIdTokenResult) return;
    const t0 = Date.now(), r = await u.getIdTokenResult(true), t1 = Date.now(), srv = Date.parse(r.issuedAtTime);
    if (!Number.isFinite(srv)) return;
    const off = srv - (t0 + t1) / 2;
    if (Math.abs(off) > 20000) { EV.setClockOffset(off); G.gridCache?.clear(); DIAG.logEvent?.('clock', `phone clock off by ${Math.round(off / 1000)} s: corrected`); }
  } catch (e) { }
}
/* park exclusives (PARK_EXCLUSIVE in data.js): caught only on the park map; never in the wild, chest eggs or breeding outside it */
const atPark = () => !G.real && !WORLD.on;
const parkOnlyUni = (sid) => { const b = EVO.baseOf(sid) || sid; return (typeof PARK_EXCLUSIVE !== 'undefined' && (PARK_EXCLUSIVE.unis || []).includes(b)) || !!SPECIES[b]?.leader; };   // + land leaders' Unis (leaders are in the park only)
/* may this Uni (a base form) turn up in the wild where the player is, right now? The shared world, lanterns,
   the faction boost and amulets all ask here, so a rule added here holds for all of them. Mythicals have their own roll (js/mythic.js). */
const wildOk = (u) => !((G.real && WORLD_MAP.outsideSpawns?.noTiers) || []).includes(u.rarity) && u.rarity !== 'mythical' && !MY.isMythic(u.id) && (atPark() || !parkOnlyUni(u.id));   // park exclusives only on the park map
const amuletCalls = (a, u) => AMU.matches(a, u) && wildOk(u) && (atPark() || !(AMULETS.notOutside || []).includes(u.rarity));   // an amulet follows the same rules, and calls no Legendaries outside the park
const parkOnlyTag = (sp) => parkOnlyUni(sp.id) ? ` <span class="tag" style="background:#3a2a6a">${esc(PARK_EXCLUSIVE.label || 'Only at Epic')}</span>` : '';
function rollShiny(boost = 1) { if (DEVSTATE.forceShiny) { DEVSTATE.forceShiny = false; return true; } return Math.random() < boost / SHINY.odds; }   // boost: event shiny factor
function spawnWild(near = true, landOnly = null, mythicOnly = false) {
  const [r0, r1] = near ? tune('spawnRing') : TUNING.lureRing;
  for (let tries = 0; tries < 30; tries++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(r0 * r0, r1 * r1));   // even spread over the ring's area
    let x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d;
    if (!G.real) { x = clamp(x, 40, W - 40); y = clamp(y, 60, W - 40); }   // the park map has edges; the real map doesn't
    const land = landOnly && G.real && !landAt(x, y) ? landOnly : spawnLandAt(x, y); if (!land || (landOnly && land !== landOnly)) continue;
    if (G.real && !WM.spotOk(x, y, land)) continue;   // not inside a building or (unless it's a water land) in a lake
    if (G.wild.some((w) => dist(w.x, w.y, x, y) < TUNING.spawnSpacing)) continue;
    const noT = (G.real && WORLD_MAP.outsideSpawns?.noTiers) || [];   // outside the park some tiers (mythicals) never spawn
    let pool = MY.pool(land, UNIS.filter((u) => u.land === land && wildOk(u)), noT); if (mythicOnly) pool = pool.filter((u) => u.rarity === 'mythical'); if (!pool.length) continue;   // land-exclusive spawns (+ the land's mythical when one may appear: js/mythic.js)
    // pick the rarity tier first (RARITY weights are true percentages), then a Uni of that tier
    const ev = EV.spawnMods(land, pool);   // limited-time event boosts (all 1 when no event is on)
    const tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => MY.tierWeight(r, ev.tier));   // events don't boost tiers marked events:false (mythical)
    const sp = (!mythicOnly && tier !== 'mythical' && EV.holidayWild(land, EV.now(), { park: atPark(), tier })) || pickWeighted(pool.filter((u) => u.rarity === tier), (u) => (u.spawnWeight ?? 1) * ev.species(u));   // a holiday Uni during its event
    const lvl = clamp(avgLevel() + (TUNING.wildLevelOffset || 0) + randi(-TUNING.wildLevelSpread, TUNING.wildLevelSpread) + (RARITY[tier].lvlBump || 0), 2, 100);
    const life = TUNING.wildLife * rand(1 - TUNING.wildLifeJitter, 1 + TUNING.wildLifeJitter);
    const w = { x, y, sid: EVO.wildForm(sp.id, lvl), lvl, shiny: rollShiny(ev.shiny), born: G.t, life, land };   // high-level spawns are sometimes evolved (EVOLUTIONS.wild)
    G.wild.push(w); MY.onSpawn(w);   // a mythical gets its long life, banner and arrival effect
    return true;
  }
  return false;
}
/* chests come and go: each has a lifetime, new ones appear every TUNING.chestEvery
   seconds (random range), and the list + timer are saved so a reload changes nothing */
const rangeOf = (v, d) => Array.isArray(v) ? rand(v[0], v[1]) : (v ?? d);
function chestsTick() {
  const now = Date.now();
  const before = G.chests.length; G.chests = G.chests.filter((c) => !c.die || c.die > now);
  if (!S.chestAt) S.chestAt = now + rangeOf(tune('chestEvery'), 90) * 1000 * .5;   // first one comes a bit sooner
  if (G.real && G.geoChests) { for (const c of G.geoChests) { const m = WM.geoToMapNow(c.lat, c.lon); G.chests.push({ ...c, x: m.x, y: m.y }); } G.geoChests = null; }
  if (now >= S.chestAt && located()) { S.chestAt = now + rangeOf(tune('chestEvery'), 90) * 1000 / EV.chestRate(G.land); spawnChest(); }
  if (G.chests.length !== before || now - (G.chestSavedAt || 0) > 15000) saveChests();
}
function saveChests() {   // on the real-world map positions are saved as latitude/longitude (map units there move with you)
  G.chestSavedAt = Date.now();
  S.chests = G.chests.map((c) => { const o = { land: c.land, die: c.die, ev: c.ev }; if (G.real) { const g = WM.mapToGeo(c.x, c.y); o.lat = +g.lat.toFixed(6); o.lon = +g.lon.toFixed(6); } else { o.x = Math.round(c.x); o.y = Math.round(c.y); } return o; }).concat(G.geoChests || []);
}
function loadChests() {
  const now = Date.now(), all = (Array.isArray(S.chests) ? S.chests : []).filter((c) => c && c.die > now && LANDS[c.land]);
  G.chests = all.filter((c) => Number.isFinite(c.x) && Number.isFinite(c.y)).map((c) => ({ ...c }));
  G.geoChests = all.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon)).map((c) => ({ ...c }));   // placed once the real map is up
}
function spawnChest() {
  if (G.chests.length >= tune('maxChests')) {   // map full: recycle the farthest chest if it's out of the way, so new ones keep appearing near you
    const far = G.chests.reduce((a, c) => dist(c.x, c.y, G.px, G.py) > dist(a.x, a.y, G.px, G.py) ? c : a);
    if (dist(far.x, far.y, G.px, G.py) < TUNING.chestRecycleDist) return;
    G.chests = G.chests.filter((c) => c !== far);
  }
  for (let tries = 0; tries < 30; tries++) {
    const nearby = Math.random() < .6, a = rand(0, 7), d = rand(...(G.real && !nearby ? WORLD_MAP.spawns.chestFar : tune('chestNear')));
    let x = nearby ? clamp(G.px + Math.cos(a) * d, 50, W - 50) : rand(60, W - 60), y = nearby ? clamp(G.py + Math.sin(a) * d, 70, W - 50) : rand(80, W - 60);
    if (G.real) { x = G.px + Math.cos(a) * d; y = G.py + Math.sin(a) * d; }   // real map: a ring around you (near, or farther out)
    const land = spawnLandAt(x, y); if (!land || G.chests.some((c) => dist(c.x, c.y, x, y) < (TUNING.chestSpacing || 120))) continue;
    if (G.real && !WM.spotOk(x, y, land)) continue;
    G.chests.push(EV.markChest({ x, y, land, die: Date.now() + rangeOf(tune('chestLife') ?? TUNING.chestLife, 450) * 1000 })); saveChests(); return;   // during an event some chests are its special chest
  }
}
async function openChest(c) {
  AU.sfx('chest');
  if (B || G.busy) return;
  if (!$('#sheet').classList.contains('hidden')) closeSheet();
  const L = LANDS[c.land], P = EV.chestPlan(c, L), got = {};   // P: name, loot, rolls and extras (events can change them; else the land's own)
  G.chests = G.chests.filter((x) => x !== c); if (c.gid) markGone(c.gid, c.die); else saveChests(); G.busy = true; if (GFX_OK) VIEWS.world.burstAt(c.x, c.y, P.glow, 50);
  for (const [id, mn, mx] of P.always) got[id] = (got[id] || 0) + randi(mn, mx);
  const rolls = randi(P.rolls[0], P.rolls[1]);
  for (let i = 0; i < rolls; i++) { const [id, , mn, mx] = pickWeighted(P.loot, (r) => r[1]); got[id] = (got[id] || 0) + randi(mn, mx); }
  EV.afterChest(c, got); AMU.chestFind(c.land, got); BB.chestFind(c.land, got);   // now and then an amulet, and treats for your buddy
  for (const [id, n] of Object.entries(got)) S.items[id] = (S.items[id] || 0) + n;
  const egg = chestEgg(c.land);   // rare wild egg
  const gift = EV.giftPiece(c);   // a holiday gift may hold one of its outfit pieces
  const fit = OUT.chestFind(c.land);   // rare outfit piece (OUTFITS in data.js)
  S.stats.chests++; save(); EVO.onItems();
  const list = Object.entries(got).map(([id, n]) => `<div class="row">${ART.item(ITEMS[id], 40)}<div class="info"><div class="name">${esc(ITEMS[id].name)} × ${n} ${RM.itemMark(id)}</div></div></div>`).join('') + eggLootRow(egg) + OUT.chestFindRow(gift, 'In the gift') + OUT.chestFindRow(fit) + SOC.chestGift(c.land);
  await modal(`You opened a ${P.name}!`, '', [{ label: 'Nice', value: 1, cls: 'primary' }], `<div style="margin:6px auto">${P.art}</div>${P.note}<div style="text-align:left">${list}</div>`);
  G.busy = false;
}

/* =============================== battle =============================== */
let B = null;
const STAGE = (s) => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
function startBattle(w) {
  if (B || G.hatching) return;
  if (allFainted()) { toast(`Your team has fainted. ${healHint()}`, 2600); return; }
  if (!$('#sheet').classList.contains('hidden')) closeSheet();
  G.wild = G.wild.filter((x) => x !== w); G.busy = true; G.route = null; if (w.gid) markGone(w.gid, w.dieMs);   // shared world: gone for you after a catch or a run
  const foe = makeUni(w.sid, w.lvl, w.shiny);
  const lead = partyUnis().find((u) => u.hp > 0);
  if (!lead) { toast('Your team needs rest. Visit the Constellation Carousel in the middle of the park.'); G.busy = false; return; }
  S.seen[w.sid] = 1; S.stats.battles++;
  B = { foe, me: lead, land: w.land || landHere(w.x, w.y), st: { me: { atk: 0, def: 0, spd: 0 }, foe: { atk: 0, def: 0, spd: 0 } }, over: false, berry: false, tut: w.tut || null };
  MY.battleStart(w, B);
  const [b1, b2] = LANDS[B.land].battleBg; const top = $('#bTop'); top.style.setProperty('--b1', b1); top.style.setProperty('--b2', b2);
  $('#battle').classList.remove('hidden'); show('battle');
  renderBattle(); battleIntro();
}
/* how the battle names the other side: "the wild X", "Count Dracula's X" */
const foeName = (cap = false) => { if (!B) return ''; const n = SPECIES[B.foe.sid].name; return B.raid ? `${cap ? 'The' : 'the'} boss ${n}` : B.boss ? `${B.boss.L.name}'s ${n}` : B.bonus ? n : `${cap ? 'The' : 'the'} wild ${n}`; };
/* ---------- land leaders: a team battle (js/leaders.js) ---------- */
function startLeader(p, team, h = LEAD) {   // h: who gets told how it went (js/leaders.js, or js/takeovers.js for a landmark)
  if (B || G.hatching || !team.length) return;
  if (allFainted()) { toast(`Your team has fainted. ${healHint()}`, 2600); return; }
  const lead = partyUnis().find((u) => u.hp > 0); if (!lead) return;
  if (!$('#sheet').classList.contains('hidden')) closeSheet();
  G.busy = true; G.route = null; S.stats.battles++;
  for (const u of team) S.seen[u.sid] = 1;
  B = { foe: team[0], me: lead, land: p.L.land, st: { me: { atk: 0, def: 0, spd: 0 }, foe: { atk: 0, def: 0, spd: 0 } }, over: false, berry: false, boss: { L: p.L, team, idx: 0, h } };
  h.ping(p.L);
  const [b1, b2] = LANDS[B.land].battleBg; const top = $('#bTop'); top.style.setProperty('--b1', b1); top.style.setProperty('--b2', b2);
  $('#battle').classList.remove('hidden'); show('battle');
  renderBattle(); battleIntro();
}
/* ---------- ritual bosses: one boss, shared HP, everyone in the group hits it (js/raids.js) ---------- */
function startRaid(s, raid, g) {
  if (B || G.hatching) return;
  if (allFainted()) { toast(`Your team has fainted. ${healHint()}`, 2600); return; }
  const lead = partyUnis().find((u) => u.hp > 0); if (!lead) return;
  if (RAID.left(g) <= 0) { toast('That boss has already been beaten.'); return; }
  if (!$('#sheet').classList.contains('hidden')) closeSheet();
  G.busy = true; G.route = null; S.stats.battles++; S.stats.raidBattles = (S.stats.raidBattles || 0) + 1;
  const foe = makeUni(raid.boss, RAID.bossLevel(), false); S.seen[foe.sid] = 1;
  B = { foe, me: lead, land: s.p.land, st: { me: { atk: 0, def: 0, spd: 0 }, foe: { atk: 0, def: 0, spd: 0 } }, over: false, berry: false, raid: { s, raid, g } };
  raidSync();
  clearInterval(G.raidTimer); G.raidTimer = setInterval(() => { if (B?.raid) { raidSync(); if (!sayResolve) updateBoxes(); } }, 1000);   // other players' hits come in all the time
  const [b1, b2] = LANDS[B.land].battleBg; const top = $('#bTop'); top.style.setProperty('--b1', b1); top.style.setProperty('--b2', b2);
  $('#battle').classList.remove('hidden'); show('battle');
  renderBattle(); battleIntro();
}
/* the boss's HP bar shows the group's shared HP */
function raidSync() { const R = B.raid, f = stats(B.foe).hp, l = RAID.left(R.g); B.foe.hp = l <= 0 ? 0 : Math.max(1, Math.round(l / RAID.maxUnits(R.g) * f)); }
/* the boss falls: rewards once, then the catch with Summit Coins */
async function raidWin() {
  const R = B.raid, land = B.land, sp = SPECIES[R.raid.boss];
  if (!RAID.allSent(R.g)) {   // a finishing blow: the win only counts once every hit of yours is saved for the group
    menu('none'); clearInterval(G.raidTimer);
    await say(`A finishing blow! ${sp.name} staggers...`);
    const el = $('#bText'), res = await RAID.confirmWin(R.g, (t) => { el.textContent = t; });
    if (res === 'pending') { await say("Your last hits haven't reached the group yet. They'll keep sending, and you can collect your rewards at the platform once they arrive."); await endBattle(); return; }
    if (res === 'short') { raidSync(); updateBoxes(); G.raidTimer = setInterval(() => { if (B?.raid) { raidSync(); if (!sayResolve) updateBoxes(); } }, 1000); menu('main'); return; }
  }
  if (GFX_OK) VIEWS.battle.faint('foe'); await say(`The boss ${sp.name} fell!`);
  if (R.g.me > 0 && !S.raids?.done?.[R.raid.rid]) { const xp = Math.round((RAIDS.xp ?? 400) + 8 * B.foe.lvl); await giveXP(B.me, xp, say); await shareXP(xp); updateBoxes(); }
  const ex = await RAID.onWin(R.g, say); RAID.flush(R.g);
  await endBattle(); UB.afterBattle();
  if (ex) setTimeout(() => { startBonusCatch(ex, land, RAIDS.catchTries ?? 5, `${sp.name} is weak from the fight. Catch it!`); if (B?.bonus) B.bonus.raid = true; }, 500);
}
/* rewards for a boss you helped beat when the win wasn't shown (the game closed or the signal
   dropped while your last hits were sending): from the platform's card */
async function claimRaid(s, raid, g) {
  if (B || G.busy) return;
  const sp = SPECIES[raid.boss]; toast('Checking your hits reached the group...', 2000);
  const res = await RAID.confirmWin(g); if (res !== 'won') { toast(res === 'pending' ? 'Your hits are still sending. Try again in a moment.' : 'The boss isn\'t beaten yet.', 2600); return; }
  const lead = partyUnis().find((u) => u.hp > 0) || partyUnis()[0];
  const notes = []; const tell = async (t) => { notes.push(t); };
  if (lead && !S.raids?.done?.[raid.rid]) { const xp = Math.round((RAIDS.xp ?? 400) + 8 * RAID.bossLevel()); await giveXP(lead, xp, tell); await shareXP(xp, lead, tell); }
  const ex = await RAID.onWin(g, tell); save();
  await modal(`${sp.name} beaten!`, '', [{ label: ex ? 'Catch it' : 'OK', value: 1 }], notes.map((t) => `<p>${esc(t)}</p>`).join(''));
  if (ex) { startBonusCatch(ex, s.p.land, RAIDS.catchTries ?? 5, `${sp.name} is weak from the fight. Catch it!`); if (B?.bonus) B.bonus.raid = true; }
}
/* a Uni that waited in Line Mode (js/line.js): v = the visit, end({ caught, left }) when it's over */
function startLineVisit(v, line, end) {
  const u = makeUni(v.sid, v.lvl, v.shiny); u.lv = v.id;
  startBonusCatch(u, v.land, v.left, line); if (B?.foe !== u) return false; B.bonus.visit = end; return true;
}
/* the exclusive Uni after a win (or a boss): a catch with a few one-use Summit Coins */
function startBonusCatch(u, land, tries, line) {
  const lead = partyUnis().find((x) => x.hp > 0) || partyUnis()[0]; if (!lead) return;
  u.hp = Math.max(1, Math.round(stats(u).hp * (typeof LEADERS !== 'undefined' ? LEADERS.exclusiveHp ?? .3 : .3)));
  S.items.coin_summit = tries; S.coinSel = 'coin_summit'; save();
  G.busy = true; G.route = null; S.seen[u.sid] = 1;
  B = { foe: u, me: lead, land, st: { me: { atk: 0, def: 0, spd: 0 }, foe: { atk: 0, def: 0, spd: 0 } }, over: false, berry: false, bonus: { tries, line } };
  const [b1, b2] = LANDS[land].battleBg; const top = $('#bTop'); top.style.setProperty('--b1', b1); top.style.setProperty('--b2', b2);
  $('#battle').classList.remove('hidden'); show('battle');
  renderBattle(); battleIntro();
}
tapBoxes($('#foeBox'), $('#meBox'));   // tap a box: full look and back (js/battle-boxes.js)
async function battleIntro() { shrinkBoxes($('#foeBox'), $('#meBox'));
  menu('none'); AU.cry(B.foe.sid, { shiny: B.foe.shiny });
  const b = B;   // the battle can end under the intro (dev tools, a save swap): stop talking then
  if (b.raid) { await say(`The boss ${SPECIES[b.foe.sid].name} rises over the ${b.raid.s.p.name.toLowerCase()}!`); if (B !== b) return; const n = b.raid.g.others.size; await say(n ? `You're fighting it together with ${n} other explorer${n > 1 ? 's' : ''}.` : 'Every hit counts. Others can join you while it is here.'); }
  else if (b.boss) { await say(`${b.boss.L.name}: “${b.boss.L.intro}”`); if (B !== b) return; await say(`${b.boss.L.name} sent out ${SPECIES[b.foe.sid].name}!`); }
  else if (b.bonus) { await say(b.bonus.line || `${SPECIES[b.foe.sid].name} appeared!`); if (B !== b) return; await say(`You have ${b.bonus.tries} Summit Coin${b.bonus.tries > 1 ? 's' : ''} to catch it.`); }
  else await say(`A wild ${SPECIES[b.foe.sid].name} appeared!`);
  if (B !== b) return; if (b.foe.shiny) await say(`Whoa, it's a shiny ${SPECIES[b.foe.sid].name}!`);
  if (B !== b) return; if (b.mythic) await say(MY.introLine(b));
  if (B !== b) return; await say(`Go, ${nameOf(b.me)}!`);
  if (B !== b) return; if (!b.bonus) await sayOrder();
  if (B === b && !b.over) menu(b.bonus ? 'bonus' : 'main');
}
/* Agility decides who moves first (UB.firstMover); said at the start and whenever a new Uni comes in */
const agiOf = (side) => stats(B[side]).spd * STAGE(B.st[side].spd) * STA.speedMult(B[side]);   // paralysis halves it
async function sayOrder() { if (B && UB.announce()) await say(UB.orderText(nameOf(B.me), foeName(), agiOf('me'), agiOf('foe')).replace(/^the wild/, 'The wild')); }
function infoBox(u, mine) {   // js/battle-boxes.js
  const st = stats(u); return boxHtml({ name: nameHtml(u), lvl: u.lvl, types: typesOf(u), chip: STA.chip(u), power: UB.power(u), hp: u.hp, max: st.hp, mine, rarity: mine ? '' : SPECIES[u.sid].rarity, xp: mine ? u.xp / TUNING.xpCurve(u.lvl) * 100 : null });
}
function renderBattle() { if (GFX_OK) VIEWS.battle.set(B.land, B.foe, B.me, B.raid || B.bonus?.raid ? 'boss' : B.boss ? 'leader' : ''); updateBoxes(); }
function updateBoxes() {
  $('#foeBox').innerHTML = infoBox(B.foe, false) + (B.boss?.h.tag?.() || ''); $('#meBox').innerHTML = infoBox(B.me, true);
  $('#bInfo').innerHTML = infoLine({ types: typesOf(B.foe), rarity: SPECIES[B.foe.sid].rarity }, UB.turnMark() ? UB.fasterSide(agiOf('me'), agiOf('foe')) : '');   // who moves first: higher Agility
}
let sayResolve = null;
function say(text, ms = 950 + text.length * 15) {
  return new Promise((res) => {
    const el = $('#bText'); el.textContent = text; el.style.setProperty('--more', 1);
    const done = () => { clearTimeout(tm); el.style.setProperty('--more', 0); sayResolve = null; res(); };
    const tm = setTimeout(done, ms); sayResolve = done;
  });
}
$('#bTop').addEventListener('pointerdown', () => sayResolve && sayResolve());

function menu(which) {
  const bot = $('#bBot'); if (which === 'none') { bot.innerHTML = ''; return; }
  const coin = S.items.coin_ancient || 0, coins = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'catch').reduce((s, k) => s + (S.items[k] || 0), 0);
  if (which === 'bonus') {   // the exclusive Uni after a win: only Summit Coins
    bot.innerHTML = `<div class="bmenu"><button class="bb catch" id="mCatch" style="grid-column:1/-1">${ART.coin('#9ad8ff', 30)} Throw a Summit Coin <small style="font-weight:600">(${S.items.coin_summit || 0} left)</small></button><button class="bb run" id="mLeave" style="grid-column:1/-1">${B.bonus.visit ? esc(LM.T.later) : 'Let it go'}</button></div>`;
    $('#mCatch').onclick = B.bonus.visit ? () => openCatch(false) : catchChooser; $('#mLeave').onclick = async () => { menu('none'); if (B.bonus.visit) return endBattle(); await say(`${SPECIES[B.foe.sid].name} ${B.bonus.raid ? 'drifted back into the stones' : 'went back to its leader'}.`); await endBattle(); };
    return;
  }
  if (which === 'main' && B.raid) {   // a ritual boss: no catching until it falls, Leave instead of Run
    bot.innerHTML = `<div class="bmenu"><button class="bb fight" id="mFight">Fight</button><button class="bb bag" id="mBag">Bag</button><button class="bb unis" id="mUnis">Unis</button><button class="bb run" id="mGive">Leave</button></div>`;
    $('#mFight').onclick = () => menu('fight'); $('#mBag').onclick = battleBag; $('#mUnis').onclick = () => switchPicker(false);
    $('#mGive').onclick = async () => { const ok = await modal('Leave the fight?', 'Your damage stays with the group, and you can come back while the boss is here.', [{ label: 'Leave', value: 1, cls: 'danger' }, { label: 'Keep fighting', value: 0 }]); if (!ok) return; menu('none'); RAID.flush(B.raid.g); await endBattle(); };
    return;
  }
  if (which === 'main' && B.boss) {   // a land leader: no catching, Give up instead of Run
    bot.innerHTML = `<div class="bmenu"><button class="bb fight" id="mFight">Fight</button><button class="bb bag" id="mBag">Bag</button><button class="bb unis" id="mUnis">Unis</button><button class="bb run" id="mGive">Give up</button></div>`;
    $('#mFight').onclick = () => menu('fight'); $('#mBag').onclick = battleBag; $('#mUnis').onclick = () => switchPicker(false);
    $('#mGive').onclick = async () => { const ok = await modal('Give up?', `You can challenge ${B.boss.L.name} again any time.`, [{ label: 'Give up', value: 1, cls: 'danger' }, { label: 'Keep fighting', value: 0 }]); if (!ok) return; menu('none'); await B.boss.h.onLoss(B.boss.L, say); await endBattle(); };
    return;
  }
  if (which === 'main') {
    const low = B.foe.hp / stats(B.foe).hp < .35;
    bot.innerHTML = `<div class="bmenu"><button class="bb fight" id="mFight">Fight</button><button class="bb bag" id="mBag">Bag</button><button class="bb unis" id="mUnis">Unis</button>
      <button class="bb catch" id="mCatch">${ART.coin('#c9a04a', 30)} ${low ? 'Catch it now!' : 'Throw a coin'} <small style="font-weight:600">(${coins})</small></button><button class="bb run" id="mRun" style="grid-column:1/-1">Run</button></div>`;
    $('#mFight').onclick = () => menu('fight'); $('#mBag').onclick = battleBag; $('#mUnis').onclick = () => switchPicker(false);
    $('#mCatch').onclick = catchChooser; $('#mRun').onclick = tryRun;
  } else if (which === 'fight') {
    bot.innerHTML = `<div class="bmenu">${B.me.moves.map((m) => { const mv = MOVES[m]; const eff = mv.power ? effOf(mv.type, B.foe) : 1, r = damageRange(rulesFrom(stats, typesOf), B.me, B.foe, m, B.st.me.atk, B.st.foe.def); return `<button class="bb mv" style="background:${TYPES[mv.type].colour}" data-m="${m}">${esc(mv.name)}<small>${TYPES[mv.type].label}${eff > 1 ? ' · strong' : eff < 1 ? ' · weak' : ''}</small><small class="dmg">${damageLabel(r, B.foe.hp)}</small></button>`; }).join('')}<button class="bb back" id="mBack">Back</button></div>`;
    bot.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => turn({ kind: 'move', move: b.dataset.m }));
    $('#mBack').onclick = () => menu('main');
  }
}
function effOf(type, def) { return typesOf(def).reduce((m, t) => m * ((TYPE_CHART[type] || {})[t] ?? 1), 1); }

async function turn(action) {
  if (B.over) return; menu('none'); if (B.boss) B.boss.h.ping(B.boss.L);
  if (B.raid) {   // others may have finished it, or its time ran out
    raidSync(); updateBoxes();
    if (B.foe.hp <= 0) { await raidWin(); return; }
    if (EV.now() >= B.raid.raid.end) { await say(`The boss ${SPECIES[B.foe.sid].name} sank back into the ${B.raid.s.p.name.toLowerCase()}.`); RAID.flush(B.raid.g); await endBattle(); return; }
  }
  const foeMove = foeChoice();
  // turn order (docs/UNIBOX.md): priority (switch/item 9, else the move's effect.priority), then Agility x stage, then a coin flip.
  // Worked out every turn, so a Uni sent in after a faint or a switch uses its own Agility.
  const myPri = action.kind === 'move' ? (MOVES[action.move].effect?.priority || 0) : 9;
  const foePri = MOVES[foeMove].effect?.priority || 0;
  const meFirst = UB.firstMover({ pri: myPri, agi: agiOf('me') }, { pri: foePri, agi: agiOf('foe') }, Math.random) === 'a';
  const mine = async () => {
    if (action.kind === 'move') await doMove('me', action.move);
    else if (action.kind === 'item') await action.run();
    else if (action.kind === 'switch') { B.me = action.to; B.st.me = { atk: 0, def: 0, spd: 0 }; await say(`Come back! Go, ${nameOf(B.me)}!`); renderBattle(); if (B.foe.hp > 0) await sayOrder(); }
  };
  const theirs = async () => { if (B.foe.hp > 0 && B.me.hp > 0) await doMove('foe', foeMove); };
  if (meFirst) { await mine(); if (await checkFaint()) return; await theirs(); }
  else { await theirs(); if (await checkFaint()) return; await mine(); }
  if (await checkFaint()) return;
  await statusTicks(); if (await checkFaint()) return;   // burn and poison
  menu('main');
}
function foeChoice() {
  if (B.boss || B.raid) return LEAD.aiMove(B.foe, B.me, B.st.foe, B.st.me) || B.foe.moves[0];
  const ms = B.foe.moves, hp = B.foe.hp / stats(B.foe).hp;
  const heal = ms.find((m) => MOVES[m].effect?.heal); if (heal && hp < .4 && Math.random() < .6) return heal;
  return ms[randi(0, ms.length - 1)];
}
async function doMove(side, mId) {
  const A = side === 'me' ? B.me : B.foe, D = side === 'me' ? B.foe : B.me;
  const aSt = B.st[side], dSt = B.st[side === 'me' ? 'foe' : 'me'], mv = MOVES[mId];
  const other = side === 'me' ? 'foe' : 'me', tc = TYPES[mv.type].colour, who = (u, s2) => `${s2 === 'foe' ? (B.boss ? B.boss.L.name + "'s " : B.raid ? 'The boss ' : 'The wild ') : ''}${nameOf(u)}`;
  const pre = STA.beforeMove(A, Math.random, mv);   // asleep, frozen or too paralysed to move? (js/status.js)
  if (pre.msg) { if (pre.skip && GFX_OK) VIEWS.battle.buff(side, STA.info(A.status?.k)?.colour || '#9aa4ad'); updateBoxes(); await say(STA.fill(pre.msg, who(A, side))); }
  if (pre.skip) return;
  await say(`${side === 'foe' ? (B.boss ? B.boss.L.name + "'s " : 'The wild ') : ''}${nameOf(A)} used ${mv.name}!`);
  if (Math.random() * 100 >= mv.acc) { AU.sfx('miss'); await say('It missed!'); return; }
  if (mv.power > 0) {
    let held = ''; if (GFX_OK) await VIEWS.battle.lunge(side); else await sleep(180);
    const as = stats(A), ds = stats(D), L = A.lvl;
    const atk = as.atk * STAGE(aSt.atk), def = ds.def * STAGE(dSt.def);
    const stab = typesOf(A).includes(mv.type) ? 1.25 : 1, eff = effOf(mv.type, D), crit = Math.random() < 1 / 16 ? 1.5 : 1;
    let dmg = Math.max(1, Math.round(damageOf(L, mv.power, atk, def, stab, eff, crit, rand(.85, 1)) * STA.damageMult(A)));   // a burn weakens its hits
    if (B.raid && side === 'foe') dmg = Math.max(1, Math.round(dmg * (RAIDS.bossDamage ?? .6)));   // the boss fights the whole group at once
    if (B.raid && side === 'me') { RAID.hit(B.raid.g, dmg, ds.hp); raidSync(); }   // your hit goes on the shared HP bar
    else { if (side === 'foe' && !B.raid && !B.boss && D.hp > 1 && dmg >= D.hp && (held = BB.hangOn(D))) D.hp = 1; else D.hp = Math.max(0, D.hp - dmg); }   // held: a buddy that's your best friend hangs on once a day, in wild battles only
    updateBoxes(); AU.sfx(crit > 1 ? 'crit' : eff > 1 ? 'hitSuper' : eff < 1 ? 'hitWeak' : 'hit'); if (GFX_OK) await VIEWS.battle.hit(other, tc); else await sleep(380);
    if (crit > 1) await say('A critical hit!'); if (held) { if (GFX_OK) VIEWS.battle.buff(other, '#ff5a8a'); AU.sfx('heart'); await say(held); }
    if (eff > 1) await say("It's super effective!"); else if (eff < 1) await say("It's not very effective...");
    { const thaw = STA.onHit(D, mv); if (thaw && D.hp > 0) { updateBoxes(); await say(STA.fill(thaw, who(D, other))); } }
    if (mv.effect?.drain && !(B.raid && side === 'foe')) { const h = Math.max(1, Math.floor(dmg * mv.effect.drain)); A.hp = Math.min(stats(A).hp, A.hp + h); updateBoxes(); await say(`${nameOf(A)} drained some energy!`); }
  }
  const ef = mv.effect || {};
  if ((ef.heal || ef.buff) && GFX_OK) VIEWS.battle.buff(side, tc);
  if (ef.debuff && GFX_OK) VIEWS.battle.buff(other, '#9aa4ad');
  if (ef.heal && B.raid && side === 'foe') await say(`${nameOf(A)} tried to heal, but the group won't let it!`);
  else if (ef.heal) { const h = Math.floor(stats(A).hp * ef.heal); A.hp = Math.min(stats(A).hp, A.hp + h); updateBoxes(); await say(`${nameOf(A)} feels refreshed!`); }
  const label = { atk: 'attack', def: 'defence', spd: 'agility' };
  if (ef.buff) { aSt[ef.buff] = clamp(aSt[ef.buff] + ef.stages, -4, 4); await say(`${nameOf(A)}'s ${label[ef.buff]} rose${ef.stages > 1 ? ' sharply' : ''}!`); }
  if (ef.debuff) { dSt[ef.debuff] = clamp(dSt[ef.debuff] - ef.stages, -4, 4); await say(`${nameOf(D)}'s ${label[ef.debuff]} fell${ef.stages > 1 ? ' sharply' : ''}!`); }
  const ms = STA.moveStatus(mv, mId);   // a status side effect, or a status move (STATUS_MOVES / effect.status)
  if (ms && D.hp > 0 && Math.random() < ms.chance) {
    const msg = STA.inflict(D, ms.k, Math.random, typesOf, !!(B.raid && side === 'me'));
    if (msg) { AU.sfx('status'); if (side === 'me') S.stats.statusLanded = (S.stats.statusLanded || 0) + 1; if (GFX_OK) VIEWS.battle.buff(other, STA.info(ms.k).colour); updateBoxes(); await say(STA.fill(msg, who(D, other))); }
    else if (!(mv.power > 0)) await say(`${who(D, other)} wasn't affected.`);
  }
}
/* end of a turn: burn and poison hurt (js/status.js). On a group boss the damage goes on the shared bar. */
async function statusTicks() {
  for (const side of ['me', 'foe']) {
    const U = B[side]; if (!U || U.hp <= 0) continue;
    const r = STA.endTurn(U, stats(U).hp); if (!r.dmg) continue;
    if (B.raid && side === 'foe') { RAID.hit(B.raid.g, r.dmg, stats(U).hp); raidSync(); } else U.hp = Math.max(0, U.hp - r.dmg);
    updateBoxes(); if (GFX_OK) VIEWS.battle.buff(side, STA.info(U.status.k)?.colour || '#9aa4ad');
    await say(STA.fill(r.msg, `${side === 'foe' ? (B.boss ? B.boss.L.name + "'s " : B.raid ? 'The boss ' : 'The wild ') : ''}${nameOf(U)}`));
  }
}
async function checkFaint() {
  if (B.foe.hp <= 0 && B.raid) { await raidWin(); return true; }
  if (B.foe.hp <= 0) {
    TU.on('won', { tut: B.tut }); AU.sfx('faint'); if (GFX_OK) VIEWS.battle.faint('foe'); S.stats.wins = (S.stats.wins || 0) + 1; await say(`${foeName(true)} fainted!`);
    const xp = Math.round((10 + B.foe.lvl * 6) * RARITY[SPECIES[B.foe.sid].rarity].xp * EV.xpFactor(B.land) * (B.boss ? LEADERS.xpMult ?? 1.5 : 1));
    await giveXP(B.me, xp, say); await shareXP(xp); updateBoxes();
    if (B.boss) {
      const bs = B.boss;
      if (bs.idx < bs.team.length - 1) {   // their next Uni
        bs.idx++; B.foe = bs.team[bs.idx]; B.st.foe = { atk: 0, def: 0, spd: 0 };
        await say(`${bs.L.name} sent out ${SPECIES[B.foe.sid].name}!`); renderBattle(); await sayOrder(); menu('main'); return true;
      }
      AU.sfx('win'); const ex = await bs.h.onWin(bs.L, say); const land = B.land;
      await endBattle(); UB.afterBattle(); bs.h.after?.();
      if (ex) setTimeout(() => startBonusCatch(ex, land, LEADERS.summitCoins ?? 3, `${bs.L.name}'s ${SPECIES[ex.sid].name} wants to join you!`), 500);
      return true;
    }
    const wc = TUNING.winCoins; if (wc && Math.random() < wc[0]) { const n = randi(wc[1], wc[2]); S.items.coin_ancient = (S.items.coin_ancient || 0) + n; await say(`You found ${n} Ancient Coin${n > 1 ? 's' : ''}!`); }
    AU.sfx('win'); await endBattle(); UB.afterBattle(); return true;   // ready-to-evolve prompts wait for the map (UNIBOX.evolvePrompt)
  }
  if (B.me.hp <= 0) {
    AU.sfx('faint'); if (GFX_OK) VIEWS.battle.faint('me'); await say(`${nameOf(B.me)} fainted!`); save();
    const left = partyUnis().filter((u) => u.hp > 0);
    if (!left.length) {
      AU.sfx('lose'); await say('You have no Unis left who can battle...');
      if (B.boss) await B.boss.h.onLoss(B.boss.L, say);
      if (B.raid) { RAID.flush(B.raid.g); await say('Your damage stays with the group. Heal up and come back while the boss is still here.'); }
      S.wipedAt = Date.now(); save();
      await say(carouselReachable() ? 'Head to the Constellation Carousel and tap it to heal your team for free.' : G.real && PL.nearestHeal() ? `Visit a ${REAL_PLACES.heal.name.toLowerCase()} to heal your team, or rest: they'll be back up in ${TUNING.carousel?.restMinutes ?? 5} minutes.` : `Your team needs to rest. They'll be back up in ${TUNING.carousel?.restMinutes ?? 5} minutes.`);
      await endBattle(); return true;
    }
    const next = await switchPicker(true); B.me = next; B.st.me = { atk: 0, def: 0, spd: 0 }; await say(`Go, ${nameOf(B.me)}!`); renderBattle(); await sayOrder(); menu('main'); return true;
  }
  return false;
}
async function endBattle() { if (B?.bonus) { B.bonus.visit?.({ caught: !!B.foe.uid, left: S.items.coin_summit || 0 }); S.items.coin_summit = 0; } if (STATUS.clearAfterBattle !== false) for (const u of S.unis) if (u.status) delete u.status;   /* statuses end with the battle */ if (B?.raid) clearInterval(G.raidTimer); MY.battleEnd(B); B.over = true; save(); await sleep(300); $('#battle').classList.add('hidden'); $('#catch').classList.add('hidden'); B = null; G.busy = false; show('map'); }
async function tryRun() {
  const base = RARITY[SPECIES[B.foe.sid].rarity].run ?? .7;
  const ok = Math.random() < clamp(base * (stats(B.me).spd / Math.max(1, stats(B.foe).spd)) + .1, .2, .98);
  menu('none');
  if (ok) { await say('Got away safely!'); await endBattle(); return; }
  await say("Couldn't get away!"); await doMove('foe', foeChoice()); if (!(await checkFaint())) menu('main');
}
async function switchPicker(forced) {
  return new Promise((res) => {
    const list = partyUnis();
    const body = openSheet(forced ? 'Choose your next Uni' : 'Switch Uni', `<p class="note">Against ${esc(nameOf(B.foe))} ${typeChips(typesOf(B.foe))}</p>` + list.map((u) => unisRow(u, u === B.me || u.hp <= 0 ? 'disabled' : '', true)).join(''));
    if (forced) { $('#sheetClose').classList.add('hidden'); G.sheetLocked = true; }
    body.querySelectorAll('.row').forEach((el) => el.onclick = () => {
      const u = byUid(el.dataset.uid); if (!u || u.hp <= 0 || u === B.me) return;
      G.sheetLocked = false; $('#sheetClose').classList.remove('hidden'); closeSheet();
      if (forced) res(u); else turn({ kind: 'switch', to: u });
    });
  });
}
function battleBag() {
  const usable = Object.keys(S.items).filter((k) => S.items[k] > 0 && ['heal', 'revive', 'escape', 'catch'].includes(ITEMS[k].kind) && !((B?.boss || B?.raid) && ['catch', 'escape'].includes(ITEMS[k].kind)));   // no coins or escapes against a leader or a ritual boss
  const body = openSheet('Bag', usable.length ? usable.map((k) => itemRow(k, true)).join('') : '<p class="note">Nothing usable in battle.</p>');
  body.querySelectorAll('[data-use]').forEach((b) => b.onclick = async () => {
    const k = b.dataset.use, it = ITEMS[k]; closeSheet();
    if (it.kind === 'catch') { S.coinSel = k; return catchChooser(); }
    if (it.kind === 'escape') { S.items[k]--; menu('none'); await say(`You used a ${it.name}. The fog let you slip away!`); return endBattle(); }
    const target = await pickUni(`Use ${it.name} on...`, (u) => S.party.includes(u.uid) && (it.kind === 'revive' ? u.hp <= 0 : u.hp > 0 && u.hp < stats(u).hp));
    if (!target) return;
    turn({ kind: 'item', run: async () => { useItemOn(k, target); updateBoxes(); await say(`You used ${it.name} on ${nameOf(target)}.`); } });
  });
}

/* =============================== catching =============================== */
const CC = { el: $('#catch'), stream: null, ar: false, phase: 'idle', coin: null, t: 0, msg: '', w: innerWidth, h: innerHeight, size: () => (GFX_OK && VIEWS.catch?.uniSize) || 1 };
async function catchChooser() {
  const choice = await modal('How do you want to throw?', CC.xrOK ? 'AR+ puts the Uni on the real floor in front of you (Chrome asks to use the camera the first time). You can switch any time.' : 'AR puts the Uni in front of your camera (Chrome asks to use it the first time). You can switch any time.',
    [{ label: CC.xrOK ? 'AR+ camera' : 'AR camera', value: 'ar', cls: 'gold' }, { label: 'Throw without camera', value: 'plain', cls: 'primary' }, { label: 'Cancel', value: null }]);
  if (choice) openCatch(choice === 'ar');
}
function coinKinds() { return Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'catch' && (S.items[k] || 0) > 0 && !!ITEMS[k].bonusOnly === !!B?.bonus); }   // Summit Coins only for an exclusive Uni's catch
async function openCatch(ar) {
  if (!coinKinds().length) { toast("You're out of coins! Open chests to find more."); return; }
  if (!S.coinSel || !(S.items[S.coinSel] > 0)) S.coinSel = coinKinds()[0];
  closeCoinPick(); $('#catch').classList.remove('hidden'); CC.phase = 'idle'; CC.msg = ''; CC.t = 0; jumpReset(); CC.uniScale = 1; CC.foeVisible = true; CC.hit = null;
  CC.w = innerWidth; CC.h = innerHeight; $('#cHelp').classList.remove('hidden');
  if (GFX_OK) show('catch');
  await setAR(ar); updateCatchUi(); VIEW = 'catch';
}
/* AR modes
   - AR+ : WebXR (Chrome on Android with Google Play Services for AR). The
           phone finds your real floor and the Uni stands on it, staying put
           as you move around it.
   - AR  : the camera picture behind the Uni (phones without AR+).
   - off : the land's own backdrop.
   AR needs the site on https (GitHub Pages is) and camera permission.  */
/* AR takes over the whole screen: hide the browser's bars while the camera is on */
function enterFullscreen() {
  const el = document.documentElement; if (document.fullscreenElement || !el.requestFullscreen) return;
  try { el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch (e) { } }).catch((e) => DIAG.logEvent('fullscreen', DIAG.errText(e))); } catch (e) { DIAG.logEvent('fullscreen', DIAG.errText(e)); }
}
function leaveFullscreen() { if (document.fullscreenElement && !CC.keepFullscreen) document.exitFullscreen?.().catch(() => {}); }
function arError(text) { const el = $('#cErr'); if (!el) return; el.textContent = text || ''; el.classList.toggle('hidden', !text); }
const THROW_HELP = () => TUNING.ar?.helpText || 'Hold the coin, then flick it up at the Uni';
async function setAR(on, camOnly = false) {
  if (CC.switching) return; CC.switching = true;
  try { await setARNow(on, camOnly); } finally { CC.switching = false; catchSetup(); }
}
async function setARNow(on, camOnly) {
  const wasXR = !!VIEWS.catch?.xr; stopCam();
  CC.ar = false; CC.mode = 'off'; $('#catch').classList.remove('xr', 'cam'); arError('');
  if (wasXR) await VIEWS.catch.stopAR();   // wait for AR+ to really end, so the normal camera and stage come back before the scene is set up
  if (!on) leaveFullscreen();
  if (on) {
    let denied = false, why = [];
    const note = DIAG.browserNote(); if (note) DIAG.logEvent('browser', note);
    if (!(GFX_OK && CC.xrOK && B)) enterFullscreen();   // must happen straight from the tap
    if (GFX_OK && CC.xrOK && B && !camOnly) {
      DIAG.logEvent('AR+', 'starting');
      try {
        CC.phase = 'place'; CC.msg = ''; $('#cHelp').textContent = 'Point your phone at the floor and move it slowly'; $('#cHelp').classList.remove('hidden');
        $('#catch').classList.add('xr'); VIEWS.catch.set(B.land, B.foe, true);
        CC.mode = 'xr'; CC.ar = true;   // set before the session starts: an early 'end' must find it
        await VIEWS.catch.startAR($('#catch'), () => { CC.phase = 'idle'; $('#cHelp').textContent = THROW_HELP(); flashMsg(`${SPECIES[B.foe.sid].name} appeared!`); },
          () => {   // the AR session ended (Back, the phone's back button, or AR off): carry on without the camera
            if (CC.mode !== 'xr') return;
            CC.mode = 'off'; CC.ar = false; $('#catch').classList.remove('xr'); S.arPref = false;
            if ($('#catch').classList.contains('hidden')) return;
            catchSetup();
          });
      } catch (e) {
        CC.mode = 'off'; CC.ar = false;
        $('#catch').classList.remove('xr'); CC.phase = 'idle'; $('#cHelp').textContent = THROW_HELP();
        if (e && e.name === 'NotSupportedError') CC.xrOK = false;   // this phone can't do AR+: go straight to the plain camera next time
        console.warn('[AR+] not started:', e); DIAG.logEvent('AR+', 'failed: ' + DIAG.errText(e)); why.push('AR+ ' + (e?.name || 'error'));
        enterFullscreen();
        // a declined AR+ prompt is not a blocked camera: try the plain camera below, which asks for itself
      }
    }
    if (!CC.ar) {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(window.isSecureContext ? 'no camera API in this browser' : 'page is not https'), { name: 'NotSupportedError' });
        DIAG.logEvent('camera', 'asking');
        let st;
        try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
        catch (e1) { if (e1.name === 'NotAllowedError' || e1.name === 'SecurityError') throw e1; DIAG.logEvent('camera', 'retry plain: ' + DIAG.errText(e1)); st = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); }
        CC.stream = st; const v = $('#cVid'); v.srcObject = st; v.muted = true; v.setAttribute('playsinline', ''); v.classList.remove('hidden');
        try { await v.play(); } catch (e2) { DIAG.logEvent('camera', 'play() ' + DIAG.errText(e2)); }
        CC.ar = true; CC.mode = 'cam'; $('#catch').classList.add('cam'); DIAG.logEvent('camera', 'on: ' + (st.getVideoTracks()[0]?.label || 'camera'));
        setTimeout(() => { if (CC.mode === 'cam' && CC.stream === st && !v.videoWidth) { arError('The camera opened but sent no picture. Try AR off and on again.'); DIAG.logEvent('camera', 'no frames after 2.5 s'); } }, 2500);
      } catch (e) { denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'); why.push('camera ' + (e?.name || 'error')); DIAG.logEvent('camera', 'failed: ' + DIAG.errText(e)); CC.camErr = DIAG.errText(e); }
    }
    if ($('#catch').classList.contains('hidden')) { stopCam(); if (VIEWS.catch?.xr) VIEWS.catch.stopAR(); return; }   // the catch closed while the camera was starting
    if (!CC.ar) { leaveFullscreen(); arError(`Camera didn't open (${why.join(', ')})`); cameraHelp(denied, why); }
  }
  S.arPref = CC.ar;
}
/* One setup for the catch scene, run every time it opens, after every AR switch (on, off, refused, failed),
   when AR+ is ended by the phone, and when the game comes back from the background. It puts the Uni,
   the stage and the camera back where they belong, so nothing is left over from the last mode. */
function catchSetup() {
  if (!B || $('#catch').classList.contains('hidden')) return;
  if (CC.mode !== 'xr' && CC.phase === 'place') CC.phase = 'idle';   // "find the floor" only means something in AR+
  if (CC.phase === 'idle') { CC.foeVisible = true; CC.uniScale = 1; CC.hit = null; jumpReset(); $('#cHelp').textContent = THROW_HELP(); }
  if (GFX_OK) {
    if (VIEW === 'catch' && !Gfx.xrOn) VIEWS.catch.attach($('#catch'));   // the 3D picture belongs to the catch screen again
    if (CC.mode !== 'xr') { VIEWS.catch.set(B.land, B.foe, CC.ar); VIEWS.catch.resetView(); }
    $('#catch').style.background = CC.mode === 'xr' ? 'transparent' : CC.ar ? '#000' : VIEWS.catch.sky;
  }
  $('#cAR').textContent = CC.ar ? 'AR off' : 'AR on'; updateCatchUi();
}
/* back from the background: the phone may have stopped the camera; restart it, then set the scene up again */
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !B || $('#catch').classList.contains('hidden')) return;
  const tr = CC.stream?.getVideoTracks?.()[0];
  if (CC.mode === 'cam' && (!tr || tr.readyState === 'ended')) { DIAG.logEvent('camera', 'stopped while away: restarting'); setAR(true, true); }
  else { const v = $('#cVid'); if (CC.mode === 'cam' && v.paused) v.play().catch(() => {}); catchSetup(); }
});
/* explain why the camera didn't open, and offer to try again */
async function cameraHelp(denied, why = []) {
  const note = DIAG.browserNote();
  const text = (note && !denied) ? note : denied
    ? 'Your browser is blocking the camera for this game. In Chrome, tap the icon left of the web address, then Permissions, then turn Camera on. Then tap Try again.'
    : location.protocol !== 'https:' ? 'AR only works when the game is opened from its https web address.' : "This phone's browser couldn't open the camera.";
  setTimeout(() => PERM.wireCopy($('#modalBox')), 60);
  const v = await modal('Camera not available', (denied || PERM.platform() === 'inapp' ? '' : text) + (why.length ? ` (${why.join(', ')})` : ''), [{ label: 'Try again', value: 1, cls: 'gold' }, { label: 'Throw without camera', value: 0, cls: 'primary' }], denied || PERM.platform() === 'inapp' ? PERM.stepsHtml('camera') : '');
  if (v && !$('#catch').classList.contains('hidden')) setAR(true);   // the tap on Try again counts as a fresh tap for the permission prompt
}
function stopCam() { if (CC.stream) { CC.stream.getTracks().forEach((t) => t.stop()); CC.stream = null; } $('#cVid').classList.add('hidden'); }
function closeCatch() { closeCoinPick(); stopCam(); leaveFullscreen(); arError(''); if (VIEWS.catch?.xr) VIEWS.catch.stopAR(); $('#catch').classList.remove('xr'); $('#catch').classList.add('hidden'); if (B && !B.over) { if (GFX_OK) show('battle'); VIEW = 'battle'; } }
$('#cAR').onclick = () => { if (CC.phase !== 'idle' && CC.phase !== 'place') return; setAR(!CC.ar); };
/* a short message in the middle of the catch screen (toasts sit outside the AR overlay, so they don't show in AR+) */
function flashMsg(text, ms = 1600) { CC.msg = text; clearTimeout(CC.msgTimer); CC.msgTimer = setTimeout(() => { if (CC.msg === text) CC.msg = ''; }, ms); }
$('#cBack').onclick = () => { if (CC.phase !== 'idle' && CC.phase !== 'place') return; closeCatch(); menu('main'); };
$('#cCoin').onclick = () => { if (CC.phase !== 'idle') return; if (!coinKinds().length) return; CC.pickOpen ? closeCoinPick() : openCoinPick(); };
/* ---------- the coin button and coin list (bottom right of the catch screen) ----------
   Each coin's chance comes from catchChance() itself, so the list always matches the real odds (land coins,
   the Uni's health, sleep or freeze, berries, events). Coins within TUNING.coinMenu.tieWithin of the best
   are just as good; of those the most common one (lowest mult) is marked Best, so rare coins aren't wasted.
   What a coin is good at: ITEMS[id].good in data.js (coinGood() writes one if it's missing). */
const { chanceWord, coinGood } = COINS;
function coinRank() { return COINS.rankCoins(coinKinds().map((k) => ({ k, p: catchChance(1, k), mult: ITEMS[k].mult || 1 })), TUNING.coinMenu?.tieWithin ?? .01); }
function openCoinPick() {
  const box = $('#cPick'); box.innerHTML = COINS.rowsHtml(coinRank(), S.coinSel, S.items, TUNING.coinMenu?.bars !== false);
  box.querySelectorAll('[data-coin]').forEach((b) => b.onclick = () => { S.coinSel = b.dataset.coin; closeCoinPick(); updateCatchUi(); });
  box.classList.remove('hidden'); CC.pickOpen = true; $('#cHelp').classList.add('pickHide');
}
function closeCoinPick() { $('#cPick')?.classList.add('hidden'); CC.pickOpen = false; $('#cHelp')?.classList.remove('pickHide'); }
$('#cBerry').onclick = () => {
  if (CC.phase !== 'idle' || B.berry) return; const k = Object.keys(ITEMS).find((x) => ITEMS[x].kind === 'berry' && S.items[x] > 0);
  if (!k) return flashMsg('No berries left'); S.items[k]--; B.berry = ITEMS[k]; save(); flashMsg(`${SPECIES[B.foe.sid].name} calmed down`); updateCatchUi();
  if (GFX_OK) VIEWS.catch.sparks.burst(uniLocal().setY(1.5), '#6fd06f', 24, 3, .9);
};
function catchChance(ringMult = 1, coin = S.coinSel) {   // coin: which coin to work it out for (the coin list compares them all)
  const sp = SPECIES[B.foe.sid], R = RARITY[sp.rarity], it = ITEMS[coin] || ITEMS.coin_ancient;
  const hpF = 1 + (TUNING.lowHpCatchBonus - 1) * Math.pow(hpLoss(B.foe), TUNING.lowHpCatchCurve);   // weaker = easier
  const landF = it.land && it.land === sp.land ? (it.landBonus || 1) : 1;
  const stF = (B.foe.status && STATUS.list[B.foe.status.k]?.catchMult) || 1;   // asleep or frozen: much easier to catch
  const p = clamp((sp.catch ?? R.catch) * hpF * it.mult * landF * ringMult * stF * (B.berry ? B.berry.mult : 1) * DEVSTATE.catchBoost * EV.catchFactor(B.land), .01, .97);
  return B.tut === 'catch' ? Math.max(p, TUTORIAL.catchChance ?? .9) : p;   // the tutorial's first catch nearly always works
}
function updateCatchUi() {
  const it = ITEMS[S.coinSel]; const p = catchChance();
  const btn = COINS.buttonHtml(S.coinSel, S.items[S.coinSel] || 0, it && coinKinds().length ? coinRank() : null);
  $('#cCoin').innerHTML = btn.html; $('#cCoin').setAttribute('aria-label', btn.label);
  if (CC.pickOpen) openCoinPick();
  const bk = Object.keys(ITEMS).find((x) => ITEMS[x].kind === 'berry'); $('#cBerry').textContent = B.berry ? 'Calmed' : `${ITEMS[bk]?.name || 'Berry'} × ${S.items[bk] || 0}`;
  const word = chanceWord(p);
  $('#cOdds').innerHTML = `${nameHtml(B.foe)} <span style="font-weight:500">· ${word}</span>`;
}
const ringCol = () => { const p = catchChance(); return p > .5 ? '#3fc85a' : p > .3 ? '#f0d020' : p > .15 ? '#f08a20' : '#e8402a'; };
/* where the Uni is on screen right now (the throw is judged in screen pixels) */
/* the Uni in the catch view stands still (idle animation) and now and then
   jumps toward or away from you after a short crouch (TUNING.catchJump) */
function jumpReset() { CC.ju = { x: 0, z: 0, state: 'rest', t: 0, next: nextJumpIn() }; }
function nextJumpIn() { const J = TUNING.catchJump || {}, e = J.every || [3.5, 7], r = (J.rarityRate || {})[B ? SPECIES[B.foe.sid].rarity : 'common'] || 1; return rand(e[0], e[1]) / r; }
function jumpStep(dt) {   // big Unis (CC.size() > 1: mythicals) don't jump right up to the camera
  const J = TUNING.catchJump; if (!J || !CC.ju) return; const j = CC.ju;
  const free = CC.phase === 'idle' || CC.phase === 'fly' || CC.phase === 'place';
  if (!free) return;   // frozen once the coin has hit
  if (j.state === 'rest') { if (free && CC.phase !== 'place') { j.next -= dt; if (j.next <= 0) { j.state = 'tell'; j.t = 0; } } }
  else if (j.state === 'tell') { j.t += dt; if (j.t >= J.tell) { const sgn = j.z > Math.min(1.2, 2.3 - Math.max(0, CC.size() - 1) * 6.5) ? -1 : j.z < -1.2 ? 1 : (Math.random() < .5 ? -1 : 1); const d = rand(J.distance[0], J.distance[1]) * sgn; j.from = [j.x, j.z]; j.to = [clamp(j.x + rand(-J.sideways, J.sideways), -1.6, 1.6), clamp(j.z + d, -2.5, 2.5 - Math.max(0, CC.size() - 1) * 6.5)]; j.state = 'air'; j.t = 0; } }
  else if (j.state === 'air') { j.t += dt; const k = Math.min(1, j.t / J.air); j.x = j.from[0] + (j.to[0] - j.from[0]) * k; j.z = j.from[1] + (j.to[1] - j.from[1]) * k; if (k >= 1) { j.state = 'rest'; j.next = nextJumpIn(); } }
}
/* where the Uni is in the catch stage right now (feet on the ground) */
function uniLocal() {
  const j = CC.ju, J = TUNING.catchJump || {}, p = VIEWS.catch.uniWorld(0, 0);
  if (!j) return p;
  p.x += j.x; p.z += j.z;
  if (j.state === 'air') p.y = Math.sin(Math.PI * Math.min(1, j.t / J.air)) * (J.height ?? 1.2);
  return p;
}
function uniPos() {
  if (!GFX_OK) return { x: CC.w / 2 + Math.sin(CC.t * .7) * CC.w * TUNING.uniSway, y: CC.h * .4, r: Math.min(CC.w, CC.h) * .21 };
  const V = VIEWS.catch, p = uniLocal(), k = CC.size(); p.y += 1.3 * k;   // k: big Unis (RARITY.mythical.scale) are a bigger target
  const c = V.toScreen(p), e = V.toScreen(p.clone().setX(p.x + 1.5 * k));
  return { x: c.x, y: c.y, r: Math.abs(e.x - c.x) };
}
const restCoin = () => ({ x: CC.w / 2, y: CC.h - 120 });
/* swap the help line for a moment when a flick doesn't count, so a tap never does nothing */
function helpNudge(text) {
  const el = $('#cHelp'); el.classList.remove('hidden'); el.textContent = text; clearTimeout(CC.helpTimer);
  CC.helpTimer = setTimeout(() => { if (CC.phase === 'idle') el.textContent = THROW_HELP(); }, 1800);
}

/* swipe to throw
   Hold the coin, flick it up toward the Uni and let go.
   - direction of the flick aims left/right (with a little aim help)
   - speed of the flick decides how far it flies: too soft falls short,
     far too hard sails over; anything in between reaches the Uni
   - the hit is judged when the coin actually reaches the Uni          */
let drag = null;
const isThrowSurface = (e) => e.target === CC.el || e.target === Gfx.canvas || e.target.id === 'cVid';
CC.el.addEventListener('pointerdown', (e) => {
  if (CC.pickOpen && isThrowSurface(e)) { closeCoinPick(); return; }   // a tap beside the open coin list just closes it
  if (!isThrowSurface(e) || CC.phase !== 'idle' || !(S.items[S.coinSel] > 0)) return;
  if (e.clientY < CC.h * .5) { helpNudge('Start the flick down by the coin'); return; }   // grab from the lower half of the screen
  drag = { pts: [[e.clientX, e.clientY, performance.now()]] }; CC.el.setPointerCapture?.(e.pointerId);
});
CC.el.addEventListener('pointermove', (e) => { if (drag) { drag.pts.push([e.clientX, e.clientY, performance.now()]); if (drag.pts.length > 30) drag.pts.shift(); } });
CC.el.addEventListener('pointerup', (e) => {
  if (!drag) return; const pts = drag.pts; drag = null; const now = performance.now(); pts.push([e.clientX, e.clientY, now]);
  const recent = pts.filter((p) => now - p[2] <= 120); const a = recent.length > 1 ? recent[0] : pts[Math.max(0, pts.length - 2)], b = pts[pts.length - 1];
  const dt = Math.max(16, b[2] - a[2]), vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt;
  if (vy > -0.3 || b[1] - a[1] > -20) { helpNudge(b[1] - a[1] > -20 ? 'Flick the coin upward at the Uni' : 'A little faster: flick, then let go'); return; }   // not an upward flick: coin goes back to your hand
  throwCoin(b[0], b[1], vx, vy);
});
CC.el.addEventListener('pointercancel', () => { drag = null; });
function throwCoin(x0, y0, vx, vy) {
  AU.sfx('throw');
  S.items[S.coinSel]--; save(); updateCatchUi(); $('#cHelp').classList.add('hidden');
  const U = uniPos(), rise = Math.max(120, restCoin().y - U.y), power = -vy, need = rise / 420;
  let xt = x0 + (vx / power) * Math.max(0, y0 - U.y); xt += (U.x - xt) * TUNING.aimAssist;   // aim help
  const result = power < need * TUNING.throwWindow[0] ? 'short' : power > need * TUNING.throwWindow[1] ? 'over' : 'reach';
  const dur = clamp(.62 - (power - need) * .08, .38, .7);
  const yt = result === 'short' ? Math.max(U.y + 60, y0 - (y0 - U.y) * (power / need)) : result === 'over' ? -80 : U.y;
  CC.coin = { x0, y0, x1: result === 'short' ? x0 + (xt - x0) * .6 : xt, y1: yt, t: 0, dur, spin: 0, ringAt: CC.ringR, result, arc: Math.min(140, rise * .35) };
  CC.phase = 'fly';
}
function catchStep(dt) {
  jumpStep(dt);
  const U = uniPos();
  if (CC.phase === 'idle' || CC.phase === 'fly') CC.ringR = .25 + .75 * ((1 - (CC.t * .6) % 1));
  if (CC.phase === 'fly') {
    const c = CC.coin; c.t += dt / c.dur; c.spin += dt * 20;
    if (c.t >= 1) {
      c.t = 1;
      const hitD = Math.hypot(c.x1 - U.x, (c.y1 - U.y) * .6);
      if (c.result === 'reach' && hitD < U.r * 1.05) {
        let mult = 1, word = '';
        if (hitD < U.r * c.ringAt) { const r = c.ringAt; word = r < .45 ? 'Excellent!' : r < .72 ? 'Great!' : 'Nice!'; mult = r < .45 ? TUNING.ringBonus.excellent : r < .72 ? TUNING.ringBonus.great : TUNING.ringBonus.nice; }
        CC.hit = { x: c.x1, y: U.y - U.r * .2, p: catchChance(mult), shakes: 0 }; CC.msg = word; CC.phase = 'suck'; CC.pt = 0; AU.sfx('suck'); if (word === 'Great!' || word === 'Excellent!') S.stats.goodThrows = (S.stats.goodThrows || 0) + 1;
      } else { CC.phase = 'miss'; CC.pt = 0; CC.msg = ''; CC.missWord = c.result === 'short' ? 'Too short!' : c.result === 'over' ? 'Too far!' : 'Missed!'; }
    }
  } else if (CC.phase === 'miss') {
    CC.pt += dt; if (CC.pt > .35) CC.msg = CC.missWord;
    if (CC.pt > 1.1) { CC.phase = 'idle'; CC.msg = ''; $('#cHelp').classList.remove('hidden'); if (!(S.items[S.coinSel] > 0)) { const ks = coinKinds(); if (ks.length) S.coinSel = ks[0]; } updateCatchUi(); if (!coinKinds().length) { closeCatch(); if (B?.bonus) { (async () => { await say(B.bonus.visit ? `Out of Summit Coins! ${LM.awayText(B.foe.sid)}` : `Out of Summit Coins! ${SPECIES[B.foe.sid].name} went back to its leader.`); await endBattle(); })(); } else { toast("You're out of coins!"); menu('main'); } } }
  }
  else if (CC.phase === 'suck') { CC.pt += dt; CC.uniScale = Math.max(0, 1 - CC.pt / .7); if (CC.pt > .8) { CC.phase = 'drop'; CC.pt = 0; CC.foeVisible = false; } }
  else if (CC.phase === 'drop') { CC.pt += dt; if (CC.pt > .45) { CC.phase = 'shake'; CC.pt = 0; CC.msg = ''; AU.sfx('wobble'); } }
  else if (CC.phase === 'shake') {
    CC.pt += dt;
    if (CC.pt > .8) {
      CC.pt = 0; const per = Math.pow(CC.hit.p, 1 / TUNING.shakes);
      if (Math.random() < per) { CC.hit.shakes++; if (CC.hit.shakes >= TUNING.shakes) { CC.phase = 'caught'; CC.msg = 'Gotcha!'; AU.sfx('caught'); caught(); } else AU.sfx('wobble'); }
      else { AU.sfx('breakFree'); CC.phase = 'break'; CC.msg = 'Oh no! It broke free!'; CC.foeVisible = true; CC.uniScale = 1; breakOut(); }
    }
  } else if (CC.phase === 'caught') { CC.pt += dt; }
}
/* 3D drawing of the catch view */
function drawCatch() {
  $('#cMsg').textContent = CC.msg;
  if (!GFX_OK || !B) return;
  const V = VIEWS.catch, U3 = uniLocal(), uni = V.uni; if (!uni) return;
  if (CC.hit && !CC.hit.p3 && CC.coin?.b) CC.hit.p3 = CC.coin.b.clone();
  uni.root.visible = CC.foeVisible && CC.phase !== 'place';
  uni.root.position.copy(U3);
  uni.model.rotation.y = Math.sin(CC.t * .5 + 1) * .2;
  // the crouch before a jump (the 'tell') and a little stretch in the air
  const j = CC.ju, J = TUNING.catchJump || {};
  if (j?.state === 'tell') { const k = Math.min(1, j.t / J.tell); uni.model.scale.set(1.3 * (1 + .12 * k), 1.3 * (1 - .18 * k), 1.3 * (1 + .12 * k)); }
  else if (j?.state === 'air') { const k = Math.sin(Math.PI * Math.min(1, j.t / J.air)); uni.model.scale.set(1.3 * (1 - .06 * k), 1.3 * (1 + .1 * k), 1.3 * (1 - .06 * k)); }
  else uni.model.scale.setScalar(1.3);
  let s = 1;
  if (CC.phase === 'suck' && CC.hit?.p3) { const k = Math.min(1, CC.pt / .7); s = Math.max(.01, 1 - k); uni.root.position.lerp(CC.hit.p3.clone().setY(CC.hit.p3.y - .6), k); uni.model.rotation.y += k * 14; if (Math.random() < .6) V.sparks.burst(CC.hit.p3, '#ffe9a0', 3, 2, .4); }
  uni.root.scale.setScalar(s);
  const ringVis = !!drag && CC.phase === 'idle' && CC.foeVisible;   // the target circle shows only while you hold a coin
  const k = CC.size(), rc = U3.clone(); rc.y = 1.3 * k;
  for (const r of [V.ringOuter, V.ringInner]) { r.visible = ringVis; r.position.copy(rc); r.lookAt(V.camWorld()); }
  V.ringOuter.scale.setScalar(1.5 * k); V.ringInner.scale.setScalar(1.5 * k * CC.ringR); V.ringInner.material.color.set(ringCol());
  const it = ITEMS[S.coinSel], coin = V.coin(it?.colour || '#c9a04a');
  for (const c of Object.values(V.coins)) c.visible = false;
  if (coin.parent !== V.stage) V.stage.add(coin);
  coin.visible = true;
  if (CC.phase === 'idle' || CC.phase === 'place') {
    if (!(S.items[S.coinSel] > 0)) coin.visible = false;
    const rp = restCoin(), dp = drag ? drag.pts[drag.pts.length - 1] : null;
    coin.position.copy(V.fromScreen(dp ? dp[0] : rp.x, dp ? dp[1] : rp.y, 1.6)); coin.rotation.set(Math.PI / 2 - .35, 0, Math.sin(CC.t * 2) * .2);
  } else if (CC.phase === 'fly' || CC.phase === 'miss') {
    const co = CC.coin;
    if (!co.a) { co.a = V.fromScreen(co.x0, co.y0, 1.6); const ud = V.depthTo(uniLocal()), depth = co.result === 'reach' ? ud : co.result === 'over' ? ud * 2.3 : ud * .6; co.b = V.fromScreen(co.x1, co.y1, depth); if (co.result === 'short') co.b.y = Math.max(.15, co.b.y); }
    const t = Math.min(1, co.t), p = co.a.clone().lerp(co.b, t); p.y += Math.sin(Math.PI * t) * 1.3;
    if (CC.phase === 'miss') { const k = CC.pt, v = co.b.clone().sub(co.a).multiplyScalar(1 / co.dur); p.copy(co.b).addScaledVector(v, k * .6); p.y = co.result === 'over' ? co.b.y + v.y * k * .6 : Math.max(.1, co.b.y - 9 * k * k); }
    coin.position.copy(p); coin.rotation.x += .45; coin.rotation.z = 0;
  } else if (CC.hit?.p3) {
    const h = CC.hit; let y = h.p3.y, rz = 0;
    if (CC.phase === 'drop') y = h.p3.y + (.34 - h.p3.y) * Math.min(1, CC.pt / .4);
    if (['shake', 'caught', 'break'].includes(CC.phase)) y = .34;
    if (CC.phase === 'shake') rz = Math.sin(CC.pt * 18) * (CC.pt < .5 ? .5 : 0);
    coin.position.set(h.p3.x, y, h.p3.z); coin.rotation.set(Math.PI / 2, 0, rz);
    coin.visible = CC.phase !== 'break';
    if (CC.phase === 'suck' && !h.glow) { h.glow = true; V.sparks.burst(h.p3, '#fff2b0', 30, 3, .6); }
    if (CC.phase === 'caught' && !h.burst) { h.burst = true; V.sparks.burst(coin.position.clone().setY(.8), '#ffd84a', 70, 6, 1.3); }
    if (CC.phase === 'break' && !h.pop) { h.pop = true; V.sparks.burst(coin.position.clone().setY(1), '#ffffff', 40, 6, .8); }
  }
}
async function breakOut() {
  TU.on('broke', { tut: B?.tut });
  await sleep(900);
  const sp = SPECIES[B.foe.sid], fl = B.bonus ? ((S.items.coin_summit || 0) > 0 ? 0 : 1) : MY.fleeAdjust(fleeChance(), B); B.berry = false;   // mythicals: no flee on the first MYTHIC.fleeGrace breakouts
  if (Math.random() < fl) {
    CC.msg = `${sp.name} fled!`; CC.foeVisible = false; await sleep(1400);
    B.over = true; B.fled = true; closeCatch(); $('#battle').classList.add('hidden'); const bonus = !!B.bonus, visit = !!B.bonus?.visit; await endBattle(); toast(visit ? LM.awayText(sp.id) : bonus ? `${sp.name} went back to its leader...` : `The wild ${sp.name} ran away...`, 2600); return;
  }
  CC.phase = 'idle'; CC.msg = ''; CC.hit = null; updateCatchUi();
  if (!coinKinds().length) { await sleep(600); closeCatch(); toast("You're out of coins!"); menu('main'); }
}
async function caught() {
  const foe = B.foe, sp = SPECIES[foe.sid];
  // keep it straight away (and save), so closing the page during the celebration can't lose it
  foe.hp = Math.max(1, foe.hp); foe.nick = ''; foe.caughtAt = Date.now(); foe.caughtLand = B.land;
  adopt(foe); EVO.gained(S, foe); S.stats.caught++;
  if (foe.shiny) S.stats.shinies++;
  TU.on('caught', { tut: B.tut }); save();
  // celebrate in the catch view, then straight to the summary and the map (the battle screen is not shown again)
  await sleep(1600);
  const xp = Math.round((14 + foe.lvl * 6) * RARITY[sp.rarity].xp * EV.xpFactor(B.land)), notes = [];
  const lead = B.me; B.over = true; closeCatch(); $('#battle').classList.add('hidden');
  await giveXP(lead, xp, async (t) => { notes.push(t); });
  const where = S.party.includes(foe.uid) ? 'joined your team' : 'went to your Unibox';
  await endBattle();
  showReveal(foe, MY.isMythic(sp) ? 'Mythical Uni caught!' : 'New Uni caught!');
  UB.afterBattle();   // any "can evolve" prompt waits until this card is closed and the map is free
  toast(`${sp.name} ${where}. ${nameOf(lead)} got ${xp} XP.${notes.filter((t) => /grew|level/i.test(t)).length ? ' ' + notes.filter((t) => /grew|level/i.test(t)).join(' ') : ''}`, 4200);
}

/* =============================== items =============================== */
function useItemOn(k, u) {
  const it = ITEMS[k]; S.items[k]--;
  if (it.kind === 'heal') u.hp = Math.min(stats(u).hp, u.hp + it.amount);
  if (it.kind === 'revive') u.hp = Math.max(1, Math.floor(stats(u).hp * it.amount));
  save();
}
function itemRow(k, battle) {
  const it = ITEMS[k], n = S.items[k] || 0;
  const can = battle ? ['heal', 'revive', 'escape', 'catch'].includes(it.kind) : ['heal', 'revive', 'teach', 'xp', 'lure', 'incubator', 'evolve', 'amulet', 'treat'].includes(it.kind) && (it.kind !== 'amulet' || AMU.on());
  return `<div class="row">${ART.item(it, 42)}<div class="info"><div class="name">${esc(it.name)} <span class="sub">× ${n}</span> ${RM.itemMark(k)}</div>${it.kind === 'amulet' ? AMU.bagLine(k) : ''}${it.kind === 'catch' ? `<div class="sub"><b>${esc(coinGood(k))}</b></div>` : ''}<div class="sub">${esc(it.desc)}</div></div>${can && n > 0 ? `<button class="btn" data-use="${k}">${it.kind === 'treat' ? 'Feed' : 'Use'}</button>` : ''}</div>`;
}
function pickUni(title, ok) {
  return new Promise((res) => {
    const list = S.unis.filter(ok).sort((a, b) => (S.party.includes(b.uid) - S.party.includes(a.uid)) || b.lvl - a.lvl);
    if (!list.length) { toast('None of your Unis can use that right now'); return res(null); }
    const body = openSheet(title, list.map((u) => unisRow(u)).join(''));
    body.querySelectorAll('.row').forEach((el) => el.onclick = () => { const u = byUid(el.dataset.uid); G.sheetCancel = null; closeSheet(); res(u); });
    G.sheetCancel = () => res(null);
  });
}
async function useFromBag(k) {
  const it = ITEMS[k];
  if (it.kind === 'treat') return BB.feedFromBag(k);
  if (it.kind === 'incubator') return showEggs();
  if (it.kind === 'evolve') return EVO.useItem(k);
  if (it.kind === 'amulet') { if (await AMU.use(k)) closeSheet(); return; }
  if (it.kind === 'lure') { S.items[k]--; let n = 0; for (let i = 0; i < it.amount; i++) if (spawnWild(false, landHere(G.px, G.py))) n++; save(); closeSheet(); toast(`The lantern glows... ${n} Unis came to look!`); return; }
  const u = await pickUni(`Use ${it.name} on...`, (x) => {
    if (it.kind === 'heal') return x.hp > 0 && x.hp < stats(x).hp;
    if (it.kind === 'revive') return x.hp <= 0;
    if (it.kind === 'xp') return x.lvl < 100;
    if (it.kind === 'teach') { const m = MOVES[it.move]; return !x.moves.includes(it.move) && (m.anyone || typesOf(x).includes(m.type)); }
    return false;
  });
  if (!u) return;
  const quick = async (t, ms) => toast(t, ms);
  if (it.kind === 'xp') { S.items[k]--; await giveXP(u, it.amount, quick); }
  else if (it.kind === 'teach') { if (await learnMove(u, it.move, quick)) S.items[k]--; save(); }
  else { useItemOn(k, u); toast(`Used ${it.name} on ${nameOf(u)}`); }
  showBag();
}

/* =============================== sheets =============================== */
function unisRow(u, cls = '', showTypes = false) {
  const st = stats(u), sp = SPECIES[u.sid], pct = clamp(u.hp / st.hp * 100, 0, 100);
  const badges = [u.uid === S.buddy ? 'Buddy' : '', u.lock ? 'In a trade' : '', EVO.badge(u)].filter(Boolean).join(' · ');
  return `<button class="row ${cls}" data-uid="${u.uid}" ${cls === 'disabled' ? 'style="opacity:.45"' : ''}><div class="sprite">${uniSvg(u)}</div><div class="info">
    <div class="name">${nameHtml(u)} <span class="sub">Lv ${u.lvl}</span> ${UB.powerHtml(u)}</div><div class="sub">${rarityTag(sp)} ${badges ? '· ' + badges : ''}${u.hp <= 0 ? ' · fainted' : ''}</div>${showTypes ? `<div class="sub">${typeChips(typesOf(u))} <span class="hpTxt">${Math.max(0, u.hp)}/${st.hp} HP</span></div>` : ''}
    <div class="bar"><i style="width:${pct}%;background:${pct > 50 ? '#3fc85a' : pct > 20 ? '#f0b400' : '#e8402a'}"></i></div></div></button>`;
}
const showTeam = () => TM.showTeam();   // js/team.js: the Team page, swapping and undo
/* the Unibox list and each Uni's stats page live in js/unibox.js (docs/UNIBOX.md) */
const showUnibox = () => UB.showUnibox();
const showUni = (u, back) => UB.showUni(u, back);
function showBag() {
  const keys = Object.keys(ITEMS).filter((k) => S.items[k] > 0);
  const groups = [['Coins', ['catch']], ['Healing', ['heal', 'revive']], ['Scrolls', ['teach']], ['Evolution', ['evolve']], ['Amulets', ['amulet']], ['Treats', ['treat']], ['Other', ['xp', 'lure', 'escape', 'berry', 'incubator']]];
  const body = openSheet('Bag', groups.map(([t, kinds]) => { const ks = RM.sortByRarity(keys.filter((k) => kinds.includes(ITEMS[k].kind))); return ks.length ? `<h4>${t}</h4>${ks.map((k) => itemRow(k, false)).join('')}` : ''; }).join('') || '<p class="note">Your bag is empty. Open chests on the map to fill it.</p>');
  body.querySelectorAll('[data-use]').forEach((b) => b.onclick = () => useFromBag(b.dataset.use));
  if (AMU.on()) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'goAmulets'; b.style.cssText = 'display:block;margin:12px auto 0'; b.textContent = 'All amulets'; b.onclick = () => AMU.open(); body.append(b); }
}
const showDex = () => DEX.show();   // js/unidex.js
/* ---------- Settings (Menu > Settings) ----------
   Each entry is one section of the Settings sheet, in order. To add a setting, add an entry:
     { title: 'Sound', html: () => '<p>...</p><button class="btn" id="setSound">...</button>', wire: (body) => { ... } }
   html() builds the section (run each time Settings opens), wire(body) hooks up its buttons.
   Save choices in S.settings (it's saved with the game). Guide: docs/DESIGNER-GUIDE.md. */
const SETTINGS = [
  { title: 'Notifications', show: () => NT.shown(), html: () => NT.settingsHtml(), wire: (body) => NT.wireSettings(body) },
  { title: 'Tutorial', show: () => typeof TUTORIAL !== 'undefined' && TUTORIAL.on !== false,
    html: () => `<p class="note">A short walk-through of catching and battling.</p><div class="btns"><button class="btn" id="tutAgain">${TU.active() ? 'Skip the tutorial' : 'Play the tutorial again'}</button></div>`,
    wire: (body) => { body.querySelector('#tutAgain')?.addEventListener('click', () => { if (TU.active()) TU.skip(); else { TU.startNew(S); save(); } closeSheet(); }); } },
  { title: 'Sound', show: () => typeof SOUND !== 'undefined' && SOUND.on !== false,
    html: () => { const p = AU.getPrefs(); return `<div class="row" style="display:block"><label style="display:flex;align-items:center;gap:10px"><input type="checkbox" id="sndOn" ${p.on ? 'checked' : ''}> Sound on</label>
      ${SOUND.musicOn !== false ? `<label class="sub" style="display:block;margin-top:8px">Music <input type="range" id="sndMusic" min="0" max="1" step="0.05" value="${p.music}" style="width:100%"></label>` : ''}
      <label class="sub" style="display:block;margin-top:8px">Effects and Uni cries <input type="range" id="sndSfx" min="0" max="1" step="0.05" value="${p.sfx}" style="width:100%"></label></div>
      <p class="note">All music and sounds are made by the game itself. Saved on this phone.</p>`; },
    wire: (body) => {
      const on = body.querySelector('#sndOn'), mu = body.querySelector('#sndMusic'), fx = body.querySelector('#sndSfx');
      on?.addEventListener('change', () => { AU.unlock(); AU.setPrefs({ on: on.checked }); });
      mu?.addEventListener('change', () => { AU.unlock(); AU.setPrefs({ music: +mu.value }); });
      fx?.addEventListener('change', () => { AU.unlock(); AU.setPrefs({ sfx: +fx.value }); AU.sfx('item'); });
    } },
  { title: 'Map credits',
    html: () => `<p class="note">The real-world map uses free map data. These credits are required by their licences: thank you to everyone who makes them.</p>
      <div class="credits">${WM.creditLinks().map(([t, u]) => `<a class="row" href="${esc(u)}" target="_blank" rel="noopener"><div class="info"><div class="name">${esc(t)}</div><div class="sub">${esc(u.replace(/^https?:\/\//, ''))}</div></div></a>`).join('')}</div>
      <p class="note">Map data is available under the Open Database License. A small credit also shows in the corner for a few seconds when the real map opens.</p>` },
];
function showSettings() {
  const list = SETTINGS.filter((s) => !s.show || s.show());
  const body = openSheet('Settings', list.map((s) => `<h4>${esc(s.title)}</h4>${s.html()}`).join(''));
  for (const s of list) s.wire?.(body);
}
function showMenu() {
  const L = LANDS[S.faction];
  const body = openSheet('Menu', `<div id="mnRoot"></div>${RW.menuRow()}<div class="row" style="display:block"><div class="name" style="font-size:18px">${esc(S.name)}</div><div class="sub">${esc(L.faction)} · ${esc(L.name)} · Map style: ${esc(MAP_STYLES[S.faction].name)}</div>
    <div class="sub">Caught ${S.stats.caught} · Shinies ${S.stats.shinies} · Battles ${S.stats.battles} · Chests ${S.stats.chests}</div></div>
    ${NW.menuRow()}
    <div class="btns"><button class="btn" id="goSettings">⚙ Settings</button></div>
    <h4>Today</h4>${QU.menuRow()}${BB.menuRow()}${LM.menuRow()}${typeof PHOTO !== 'undefined' && PHOTO.on !== false && GFX_OK ? `<div class="row" id="goPhoto" style="cursor:pointer"><div class="info"><div class="name">📷 AR photo</div><div class="sub">Pose your team in the real world and save or share the picture</div></div></div>` : ''}
    ${FAC.menuRow()}${RANK.menuRow()}
    <h4>Explorer</h4>${OUT.menuRow()}
    ${TK.menuRow()}
    <h4>Leader badges</h4>${LEAD.menuRow()}
    <h4>Eggs</h4>${eggsButton()}
    <h4>Events</h4>${EV.menuRow()}
    <h4>Location</h4><p class="note">${gpsActive() ? `Using GPS (accurate to about ${Math.round(GPS.acc || 0)} m). ${GPS.real ? 'You\'re away from the park, so you play on the real map around you: walk to move. Wild Unis come from the land that suits each place (water, parks, shops, schools...).' : 'Walk around the park to move.'}` : tapMode() ? `Tap to walk is on${DEVSTATE.unlocked ? ' (dev tools)' : ''}: tap the map to move. "My GPS" at the top goes back to live GPS.` : GPS.err ? `No GPS right now (${esc(GPS.err)}). Uni-mons needs your location: turn it on below.` : GPS.map ? `You're about ${Math.round((GPS.metres || 0) / 1000 * 10) / 10} km from the park. GPS play works at the park.` : 'Waiting for your location...'}</p>
    <div class="btns">${tapPerk() && !DEVSTATE.unlocked ? `<button class="btn ${tapMode() ? '' : 'gold'}" id="mTap">${tapMode() ? 'Back to live GPS' : 'Tap to walk'}</button>` : ''}${gpsActive() ? '' : '<button class="btn gold" id="mGps">Turn on location</button>'}<button class="btn" id="mPerm">Check camera and location</button></div>
    ${AUTH.menuHtml()}
    <h4>Saving</h4><p class="note">${saveStatus()}</p>
    <h4>About</h4><p class="note">All Unis, moves, items, lands, chests, rarities and shiny odds live in js/data.js, with notes at the top on how to add more.</p>
    <p class="note" id="ver" style="user-select:none">${esc(GAME.name)} web build ${esc(window.EPIC_BUILD || 'dev')}</p>
    <div class="btns" style="margin-top:12px"><button class="btn danger" id="reset">Start a new game</button></div>`);
  body.querySelector('#goSettings').onclick = showSettings; NW.wireMenu(body); QU.wireMenu(body); BB.wireMenu(body); LM.wireMenu(body); FAC.wireMenu(body); TK.wire(body); RANK.wireMenu(body); body.querySelector('#goPhoto')?.addEventListener('click', () => { closeSheet(); openPhoto(); });
  body.querySelector('#goEggs').onclick = showEggs; body.querySelector('#goLook').onclick = () => OUT.openCustomize(); body.querySelector('#goEvents').onclick = () => EV.openEvents();
  AUTH.wireMenu(body);
  body.querySelector('#mGps')?.addEventListener('click', () => { setLocClosed(false); startGps(); closeSheet(); });
  body.querySelector('#mPerm').onclick = () => checkPerms();
  body.querySelector('#mTap')?.addEventListener('click', () => { closeSheet(); setTapWalk(!tapMode()); if (!tapMode()) toast('Back on live GPS'); });
  let taps = 0; body.querySelector('#ver').onclick = () => { if (++taps >= 7) { taps = 0; askDev(); } };
  body.querySelector('#reset').onclick = async () => {
    const ok = await modal('Start over?', 'This erases your Unis and items.', [{ label: 'Erase and restart', value: 1, cls: 'danger' }, { label: 'Cancel', value: 0 }]);
    if (!ok) return; try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    if (DB && UID && dbReady) { try { await DB.doc(`saves/${UID}`).delete(); } catch (e) { } await FAC.reset(); await RANK.reset(); }
    location.reload();
  };
}
function saveStatus() {
  if (DB && UID && dbReady && SAVE_ERR) return `Saving on this phone. ${SAVE_ERR}`;
  if (DB && UID && dbReady) return 'Your game saves online and on this phone.';
  if (NET === null && !FIREBASE.apiKey.startsWith('PASTE')) return 'Saving on this phone. The online service could not be reached.';
  if (NET && !UID) return 'Saving on this phone. Sign in (above) to also save online.';
  return 'Saving on this phone (local mode). Set up Firebase to save online and trade with friends.';
}
$('#nTeam').onclick = showTeam; $('#nBag').onclick = showBag; $('#nDex').onclick = showDex; $('#nMenu').onclick = showMenu; $('#nFriends').onclick = () => showFriends();

/* =============================== reveal =============================== */
function showReveal(u, title) {
  setTimeout(() => AU.cry(u.sid, { shiny: u.shiny }), 350);
  return new Promise((res) => {
    const el = $('#reveal'), sp = SPECIES[u.sid];
    el.innerHTML = `<div><div class="sub" style="opacity:.8">${esc(title)}</div><div class="spr">${uniSvg(u)}</div><h3>${nameHtml(u)}</h3>
      <div>${typeTags(u)} ${rarityTag(sp)}</div>${u.shiny ? `<p style="color:#ffd84a;font-weight:700">${ART.shinyBadge(18)} It's a shiny!</p>` : ''}
      <p style="opacity:.85;max-width:320px;margin:10px auto">${esc(sp.dex)}</p><button class="btn gold" id="revOk">Continue</button></div>`;
    el.classList.remove('hidden'); $('#revOk').onclick = () => { el.classList.add('hidden'); res(); };
  });
}

/* =============================== eggs & breeding ===============================
   All numbers live in EGGS (end of data.js); guide in docs/EGGS.md.
   S.eggs        eggs you hold: { id, sid, types, tier, km, walked, shiny, from, parents, move }
   S.incubators  { id, uses (null = unlimited), speed, egg (egg id or null) }
   Walking: GPS steps (gpsWalk) and explore tap-walking (eggTick) both go
   through addWalk(metres), which moves every incubating egg along.       */
const WALK = { last: null, unsaved: 0, drawn: 0, check: 0 };
const eggById = (id) => S.eggs.find((e) => e.id === id);
const eggTier = (e) => EGGS.tiers[e.tier] || Object.values(EGGS.tiers)[0];
/* e.walked is the egg's progress in km of its tier (walking adds km, time in an incubator adds its share too) */
const eggDone = (e) => e.walked >= e.km - 1e-9;
const fmtKm = (km) => `${km < 10 ? (Math.floor(km * 10) / 10).toFixed(1) : Math.floor(km)} km`;
const eggHours = (e) => EGGS.hatchOverTime === false ? 0 : +eggTier(e).hours || 0;
const fmtHours = (h) => { const m = Math.max(1, Math.ceil(h * 60)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}` : `${m} m`; };
const eggWay = (t) => EGGS.hatchOverTime !== false && t.hours ? `${t.hours} h in an incubator or ${t.km} km of walking` : `walk ${t.km} km`;
function eggLeftText(e, inc) {
  if (eggDone(e)) return 'Ready to hatch!';
  const r = 1 - e.walked / e.km, km = fmtKm(Math.max(0.1, r * e.km / ((inc && inc.speed) || 1))).replace(/^0\.0 /, '0.1 ');
  return eggHours(e) ? `${fmtHours(r * eggHours(e))} or ${km} left` : `${km} left`;
}
/* time in an incubator: each incubator remembers when it last counted (inc.t). Runs every second
   and on load, so time while the game was closed counts too. A clock set back never takes progress away. */
function eggClock() {
  if (!S || !S.eggs) return false;
  const now = Date.now(); let finished = false;
  for (const inc of S.incubators) {
    const e = inc.egg && eggById(inc.egg);
    if (!e) { inc.t = null; continue; }
    const last = +inc.t || now; inc.t = now;
    const h = eggHours(e); if (!h || eggDone(e) || now <= last) continue;
    e.walked = Math.min(e.km, e.walked + e.km * (now - last) / (h * 3600e3)); if (eggDone(e)) finished = true;
  }
  return finished;
}
const RAR_ORDER = Object.keys(RARITY);
/* a bred Uni's own types: kept only if they're real types and differ from its species' */
function cleanTypes(t, sid) {
  if (!Array.isArray(t) || !SPECIES[sid]) return null;
  const ts = [...new Set(t.filter((x) => TYPES[x]))].slice(0, 2), sp = SPECIES[sid].types;
  return !ts.length || (ts.length === sp.length && ts.every((x) => sp.includes(x))) ? null : ts;
}
function repairEggs(s) {
  s.stats = s.stats || {}; s.stats.km = +s.stats.km || 0; s.stats.hatched = s.stats.hatched || 0; s.stats.bred = s.stats.bred || 0;
  s.eggs = (Array.isArray(s.eggs) ? s.eggs : []).filter((e) => e && e.id && SPECIES[e.sid] && EGGS.tiers[e.tier]);
  s.eggs.forEach((e) => { const old = +e.km || EGGS.tiers[e.tier].km, share = clamp((+e.walked || 0) / old, 0, 1); e.km = EGGS.tiers[e.tier].km; e.walked = share * e.km; e.types = cleanTypes(e.types, e.sid); if (e.move && !MOVES[e.move]) e.move = null; });   // same share of the bar if a tier's km changed
  s.incubators = (Array.isArray(s.incubators) ? s.incubators : []).filter((i) => i && i.id);
  if (!s.incubators.some((i) => i.id === 'free')) s.incubators.unshift({ id: 'free', uses: null, speed: 1, egg: null });
  const held = new Set();
  s.incubators.forEach((i) => { if (!i.egg || held.has(i.egg) || !s.eggs.some((e) => e.id === i.egg)) { i.egg = null; i.t = null; } else { held.add(i.egg); if (!(+i.t > 0)) i.t = Date.now(); } });
  s.unis.forEach((u) => { const t = cleanTypes(u.types, u.sid); if (t) u.types = t; else delete u.types; });
}
function eggsButton() {
  const n = S.eggs?.length || 0, ready = (S.eggs || []).filter(eggDone).length;
  return `<button class="row eggbtn" id="goEggs">${ART.egg(EGGS.tiers['2km']?.colour || '#bfe8b0', EGGS.tiers['2km']?.spots || '#4fae5a', 40)}<div class="info"><div class="name">Eggs &amp; breeding</div><div class="sub">${ready ? `${ready} ready to hatch!` : n ? `${n} egg${n > 1 ? 's' : ''} · hatching over time, faster as you walk` : 'Breed two Unis to get an egg'}</div></div></button>`;
}

/* ---------- walking ---------- */
function metresBetween(la1, lo1, la2, lo2) { const n = (la2 - la1) * 110850, e = (lo2 - lo1) * Math.cos(la1 * Math.PI / 180) * 111320; return Math.hypot(n, e); }
function addWalk(m) {
  if (!S || !S.eggs || !(m > 0)) return;
  const km = m / 1000; let finished = false;
  S.stats.km = (S.stats.km || 0) + km;
  for (const inc of S.incubators) {
    const e = inc.egg && eggById(inc.egg); if (!e || eggDone(e)) continue;
    e.walked = Math.min(e.km, e.walked + km * (inc.speed || 1)); if (eggDone(e)) finished = true;
  }
  WALK.unsaved += m; EVO.onWalk(km);   // km walked with your buddy (some evolutions need it)
  if (finished || WALK.unsaved >= 25) { WALK.unsaved = 0; save(); }
  if (G.sheetRefresh === showEggs) { if (finished) showEggs(true); else if (performance.now() - WALK.drawn > 400) { WALK.drawn = performance.now(); updateEggBars(); } }
}
/* real walking from GPS: small wobbles, big jumps and vehicle speeds don't count */
function gpsWalk(p) {
  if (!S || !EGGS.countGpsWalking || !GPS.on) { WALK.last = null; return; }
  const c = p.coords, t = p.timestamp || Date.now();
  if (!(c.accuracy <= EGGS.gpsMaxAccuracyMetres)) return;
  if (!EGGS.countGpsOutsidePark && !GPS.inPark) { WALK.last = null; return; }
  const L = WALK.last; if (!L) { WALK.last = { lat: c.latitude, lon: c.longitude, t }; return; }
  const m = metresBetween(L.lat, L.lon, c.latitude, c.longitude); if (m < EGGS.gpsMinStepMetres) return;
  const kmh = m / Math.max(0.5, (t - L.t) / 1000) * 3.6;
  WALK.last = { lat: c.latitude, lon: c.longitude, t };
  if (m > EGGS.gpsMaxJumpMetres || kmh > EGGS.maxSpeedKmh) return;
  addWalk(m);
}
/* called every map frame with how far the explorer just moved (map units) */
function eggTick(d) {
  if (EGGS.countExploreWalking && d > 0 && !gpsActive()) addWalk(d / GEO.unitsPerMetre * EGGS.exploreWalkingScale);
  if (G.t - WALK.check < 1) return; WALK.check = G.t;
  if (eggClock()) { save(); if (G.sheetRefresh === showEggs) showEggs(true); }
  else if (G.sheetRefresh === showEggs) updateEggBars();
  const e = S.eggs.find(eggDone);
  if (e && !G.busy && !B && uiIdle()) hatchEgg(e);
}
function updateEggBars() {
  for (const e of S.eggs) {
    const bar = document.querySelector(`[data-eggbar="${e.id}"]`), txt = document.querySelector(`[data-eggkm="${e.id}"]`);
    if (bar) bar.style.width = `${clamp(e.walked / e.km * 100, 0, 100)}%`; if (txt) txt.textContent = eggLeftText(e, S.incubators.find((i) => i.egg === e.id));
  }
}

/* ---------- making eggs ---------- */
const tierFor = (rarity) => EGGS.tierByRarity[rarity] || Object.keys(EGGS.tiers)[0];
const rollEggShiny = (shinyParents = 0) => Math.random() < Math.min(1, EGGS.shinyOddsMultiplier * Math.pow(EGGS.shinyParentBonus, shinyParents) / SHINY.odds);
function makeEgg(o) {
  if (!EGGS.tiers[o.tier] || !SPECIES[o.sid]) return null;
  const e = { id: 'e' + Date.now().toString(36) + randi(100, 999), sid: o.sid, types: cleanTypes(o.types, o.sid), tier: o.tier, km: EGGS.tiers[o.tier].km, walked: 0,
    shiny: !!o.shiny, from: o.from || 'wild', parents: o.parents || null, move: o.move || null, at: Date.now(), land: LANDS[o.land] ? o.land : null };   // land: the chest's land (becomes the Uni's caughtLand)
  S.eggs.push(e);
  const inc = S.incubators.find((i) => !i.egg); if (inc) { inc.egg = e.id; inc.t = Date.now(); }   // fill an empty incubator straight away
  return e;
}
/* a chest's rare wild egg: rarity by EGGS.chestRarityWeights, then any Uni of that rarity from the land */
function chestEgg(land) {
  if (!(Math.random() < EGGS.chestEggChance) || S.eggs.length >= EGGS.maxEggs) return null;
  const pool = UNIS.filter((u) => u.land === land && (atPark() || !parkOnlyUni(u.id))); if (!pool.length) return null;   // park exclusives hatch only from chests in the park
  const r = pickWeighted([...new Set(pool.map((u) => u.rarity))], (x) => EGGS.chestRarityWeights[x] ?? 1), list = pool.filter((u) => u.rarity === r);
  const sp = list[randi(0, list.length - 1)];
  return makeEgg({ sid: EVO.firstForm(sp.id), tier: tierFor(sp.rarity), shiny: rollEggShiny(0), from: 'chest', land });
}
function giveEgg(tier, land) {   // dev tool
  const lid = LANDS[land] ? land : landHere(G.px, G.py) || S.faction, pool = UNIS.filter((u) => u.land === lid && (!tier || tierFor(u.rarity) === tier));
  if (!pool.length || S.eggs.length >= EGGS.maxEggs) { toast('No room for an egg'); return null; }
  const sp = pool[randi(0, pool.length - 1)], e = makeEgg({ sid: EVO.firstForm(sp.id), tier: tier || tierFor(sp.rarity), shiny: rollEggShiny(0), from: 'chest', land: lid });
  save(); toast(`Added a ${eggTier(e).label}`); return e;
}
function eggLootRow(e) {
  if (!e) return ''; const t = eggTier(e), inInc = S.incubators.some((i) => i.egg === e.id);
  return `<div class="row eggloot">${ART.egg(t.colour, t.spots, 40)}<div class="info"><div class="name">A ${esc(t.label)}!</div><div class="sub">${inInc ? 'It went straight into an incubator: it hatches over time, faster as you walk.' : 'Put it in an incubator from Eggs to start hatching it.'}</div></div></div>`;
}

/* ---------- breeding ---------- */
const restText = () => (EGGS.breedCooldownHours || 0) > 0 ? `each one rests ${EGGS.breedCooldownHours} hour${EGGS.breedCooldownHours === 1 ? '' : 's'} after breeding` : 'they can breed again right away';
function breedBlock(u) {   // why this Uni can't breed right now ('' = it can)
  if (u.lock) return 'In a trade';
  if (MY.breedBlock(u)) return MY.breedBlock(u);   // mythicals never breed
  if (LM.breedBlock(SPECIES[u.sid])) return LM.breedBlock(SPECIES[u.sid]);   // Line Mode Unis: only from Line Mode
  if (EV.holidayBreedBlock(SPECIES[u.sid])) return EV.holidayBreedBlock(SPECIES[u.sid]);   // seasonal Unis (HOLIDAY_SETTINGS.breedOnlyDuring)
  if (!atPark() && parkOnlyUni(u.sid)) return 'Breeds only at Epic';   // park exclusives (PARK_EXCLUSIVE)
  if (u.lvl < EGGS.minBreedLevel) return `Needs Lv ${EGGS.minBreedLevel}`;
  const left = (EGGS.breedCooldownHours || 0) > 0 ? (u.bredAt || 0) + EGGS.breedCooldownHours * 3600e3 - Date.now() : 0;   // 0 hours: no rest at all
  const min = Math.ceil(left / 60e3);
  return left > 0 ? `Resting ${Math.floor(min / 60)}h ${min % 60}m` : '';
}
const costText = () => Object.entries(EGGS.breedCost || {}).filter(([k, n]) => ITEMS[k] && n > 0).map(([k, n]) => `${n} ${ITEMS[k].name}${n > 1 ? 's' : ''}`).join(' + ') || 'nothing';
const canPay = () => Object.entries(EGGS.breedCost || {}).every(([k, n]) => !ITEMS[k] || (S.items[k] || 0) >= n);
const breedTier = (a, b) => tierFor(RAR_ORDER[Math.max(RAR_ORDER.indexOf(SPECIES[a.sid].rarity), RAR_ORDER.indexOf(SPECIES[b.sid].rarity))]);
/* every possible baby: [{ sid, chance, types: { 'fire/water': chance } }] */
function breedOutcomes(a, b) {
  const out = new Map();
  for (const [p, q, ch] of [[a, b, EGGS.firstParentChance], [b, a, 1 - EGGS.firstParentChance]]) {
    if (ch <= 0) continue; const bs = EVO.firstForm(p.sid), tp = typesOf(p), tq = typesOf(q), o = out.get(bs) || { sid: bs, chance: 0, types: {} };   // eggs hatch the base form of a line
    o.chance += ch; out.set(bs, o);
    for (const x of tp) for (const y of tq) { const k = x === y ? x : `${x}/${y}`; o.types[k] = (o.types[k] || 0) + ch / (tp.length * tq.length); }
  }
  for (const o of out.values()) for (const k in o.types) o.types[k] /= o.chance;
  return [...out.values()];
}
/* the baby: species of one parent, one type stolen from each parent */
function rollChild(a, b) {
  const [p, q] = Math.random() < EGGS.firstParentChance ? [a, b] : [b, a];
  const tp = typesOf(p), tq = typesOf(q), t1 = tp[randi(0, tp.length - 1)], t2 = tq[randi(0, tq.length - 1)];
  let move = null;
  const bs = EVO.firstForm(p.sid);   // eggs hatch the first form of a line
  if (EGGS.inheritMove && t2 !== t1 && !SPECIES[bs].types.includes(t2)) { const ms = q.moves.filter((m) => MOVES[m]?.type === t2); if (ms.length) move = ms[randi(0, ms.length - 1)]; }
  return { sid: bs, types: t1 === t2 ? [t1] : [t1, t2], move };
}
function pickParent(title, exclude) {
  return new Promise((res) => {
    G.sheetRefresh = null;
    const all = S.unis.filter((u) => u.uid !== exclude).sort((x, y) => y.lvl - x.lvl), ok = all.filter((u) => !breedBlock(u)), no = all.filter((u) => breedBlock(u));
    const body = openSheet(title, `${ok.length ? ok.map((u) => unisRow(u)).join('') : '<p class="note">None of your Unis can breed right now.</p>'}
      ${no.length ? `<h4>Not ready</h4>${no.map((u) => `<div class="eggwhy">${unisRow(u, 'disabled')}<span>${esc(breedBlock(u))}</span></div>`).join('')}` : ''}
      <p class="note">Parents must be level ${EGGS.minBreedLevel} or higher, and ${restText()}.</p>`);
    body.querySelectorAll('.row:not(.disabled)').forEach((el) => el.onclick = () => { G.sheetCancel = null; closeSheet(); res(byUid(el.dataset.uid)); });
    G.sheetCancel = () => res(null);
  });
}
async function startBreed(first = null) {
  if (S.eggs.length >= EGGS.maxEggs) return toast(`Your egg basket is full (${EGGS.maxEggs}). Hatch some eggs first.`);
  if (!canPay()) return toast(`Breeding costs ${costText()}. Find more in chests.`);
  if (first && breedBlock(first)) return toast(`${nameOf(first)} can't breed yet: ${breedBlock(first)}`);
  const a = first || await pickParent('Pick the first parent', null); if (!a) return;
  const b = await pickParent(`Pick a partner for ${nameOf(a)}`, a.uid); if (!b) return;
  const t = EGGS.tiers[breedTier(a, b)], outs = breedOutcomes(a, b);
  const tag = (k) => k.split('/').map((x) => `<span class="tag" style="background:${TYPES[x].colour}">${TYPES[x].label}</span>`).join(' ');
  const html = `<div class="breedprev"><div class="breedpair"><div>${uniSvg(a)}<div class="sub">${nameHtml(a)}</div><div>${typeTags(a)}</div></div><b>+</b><div>${uniSvg(b)}<div class="sub">${nameHtml(b)}</div><div>${typeTags(b)}</div></div></div>
    <div class="eggprev">${ART.egg(t.colour, t.spots, 54)}<div><b>${esc(t.label)}</b><div class="sub">Hatches after ${eggWay(t)} (they add up) · baby at Lv ${t.hatchLevel}</div></div></div>
    <h4>Possible babies</h4>${outs.map((o) => `<div class="outcome"><div class="sprite">${ART.uni(SPECIES[o.sid])}</div><div class="info"><div class="name">${esc(SPECIES[o.sid].name)} <span class="sub">${Math.round(o.chance * 100)}%</span></div>
      <div class="types">${Object.entries(o.types).sort((x, y) => y[1] - x[1]).map(([k, p]) => `<span>${tag(k)} <small>${Math.round(p * 100)}%</small></span>`).join('')}</div></div></div>`).join('')}
    <p class="note">The baby takes one type from each parent. Costs ${esc(costText())}.${(EGGS.breedCooldownHours || 0) > 0 ? ` Both parents then rest ${EGGS.breedCooldownHours} hour${EGGS.breedCooldownHours === 1 ? '' : 's'}.` : ''}</p></div>`;
  const go = await modal('Breed these two?', '', [{ label: 'Breed', value: 1, cls: 'gold' }, { label: 'Cancel', value: 0 }], html);
  if (!go) return showEggs();
  if (breedBlock(a) || breedBlock(b) || !canPay() || S.eggs.length >= EGGS.maxEggs) return toast("They can't breed right now");
  for (const [k, n] of Object.entries(EGGS.breedCost || {})) if (ITEMS[k]) S.items[k] -= n;
  a.bredAt = b.bredAt = Date.now();
  const c = rollChild(a, b), e = makeEgg({ ...c, tier: breedTier(a, b), shiny: rollEggShiny((a.shiny ? 1 : 0) + (b.shiny ? 1 : 0)), from: 'bred', parents: [nameOf(a), nameOf(b)] });
  S.stats.bred++; save();
  toast(`${nameOf(a)} and ${nameOf(b)} made a ${t.label}!`, 3000); showEggs();
  return e;
}

/* ---------- the Eggs sheet ---------- */
function eggBar(e, inc) { return `<div class="bar egg"><i data-eggbar="${e.id}" style="width:${clamp(e.walked / e.km * 100, 0, 100)}%"></i></div><div class="sub" data-eggkm="${e.id}">${eggLeftText(e, inc)}</div>`; }
const eggFrom = (e) => e.from === 'bred' && e.parents ? `From ${esc(e.parents[0])} + ${esc(e.parents[1])}` : 'Found in a chest';
function showEggs(keepScroll) {
  const sc = keepScroll === true ? $('#sheetBody').scrollTop : 0, spareId = EGGS.incubatorItem.id, spare = S.items[spareId] || 0;
  const waiting = S.eggs.filter((e) => !S.incubators.some((i) => i.egg === e.id));
  const walkNote = gpsActive() ? 'Your GPS walking counts right now.' : EGGS.countExploreWalking ? 'Walking at the park with GPS counts. Tap-walking in explore mode counts a little too.' : 'Walk around the park with GPS on to hatch them.';
  const body = openSheet(`Eggs (${S.eggs.length}/${EGGS.maxEggs})`, `<p class="note">You've walked ${fmtKm(S.stats.km)} in all. ${walkNote}</p>
    <div class="btns"><button class="btn gold" id="eBreed">Breed two Unis</button></div>
    <h4>Incubators</h4>${S.incubators.map((inc) => { const e = inc.egg && eggById(inc.egg), t = e && eggTier(e);
      return `<div class="row inc">${ART.incubator(inc.id === 'free' ? '#ffb347' : EGGS.incubatorItem.colour, 58, e ? ART.egg(t.colour, t.spots, 60, { shiny: false }) : '')}<div class="info">
        <div class="name">${inc.id === 'free' ? 'Forever Incubator' : esc(EGGS.incubatorItem.name)} <span class="sub">${inc.uses == null ? 'unlimited' : `${inc.uses} use${inc.uses > 1 ? 's' : ''} left`}</span></div>
        ${e ? `<div class="sub">${esc(t.label)} · ${eggFrom(e)}</div>${eggBar(e, inc)}` : '<div class="sub">Empty. Tap an egg below to put it in.</div>'}</div>${e && eggDone(e) ? `<button class="btn gold" data-hatch="${e.id}">Hatch!</button>` : ''}</div>`; }).join('')}
    ${spare ? `<p class="note">You have ${spare} ${esc(EGGS.incubatorItem.name)}${spare > 1 ? 's' : ''} in your bag. Tap a waiting egg to start one.</p>` : ''}
    <h4>Eggs waiting</h4>${waiting.length ? `<div class="eggs">${waiting.map((e) => { const t = eggTier(e); return `<button class="eggcard" data-egg="${e.id}">${ART.egg(t.colour, t.spots, 56)}<span>${esc(t.label)}</span><span class="sub">${eggFrom(e)}</span><span class="sub">${e.walked > 0 ? `${Math.floor(e.walked / e.km * 100)}% done · ` : ''}${esc(eggWay(t))}</span></button>`; }).join('')}</div>` : '<p class="note">No eggs waiting. Breed two Unis or open chests to find eggs.</p>'}
    <h4>How eggs work</h4><p class="note">Breeding two of your Unis makes an egg. The baby is one parent's species and takes one type from each parent, so it can end up with a mix of types its species never has. An egg in an incubator hatches over time, even while the game is closed, and walking makes it faster: both fill the same bar. Bigger eggs take longer. Eggs waiting outside an incubator don't move. ${(EGGS.breedCooldownHours || 0) > 0 ? `Each parent rests ${EGGS.breedCooldownHours} hour${EGGS.breedCooldownHours === 1 ? '' : 's'} after breeding.` : 'Parents can breed again right away.'}</p>`);
  body.scrollTop = sc; G.sheetRefresh = showEggs;
  body.querySelector('#eBreed').onclick = () => startBreed();
  body.querySelectorAll('[data-hatch]').forEach((b) => b.onclick = () => { const e = eggById(b.dataset.hatch); if (!e) return; if (G.busy || B) return toast('Finish what you are doing first'); closeSheet(); hatchEgg(e); });
  body.querySelectorAll('[data-egg]').forEach((b) => b.onclick = () => incubate(eggById(b.dataset.egg)));
}
async function incubate(e) {
  if (!e) return;
  const free = S.incubators.find((i) => !i.egg);
  if (free) { free.egg = e.id; free.t = Date.now(); save(); toast(`Incubating your ${eggTier(e).label}`); return showEggs(true); }
  const it = EGGS.incubatorItem;
  if (!(S.items[it.id] > 0)) return toast(`All your incubators are busy. ${it.name}s turn up in chests.`, 3000);
  if (S.incubators.length >= EGGS.maxIncubators) return toast(`You can run ${EGGS.maxIncubators} incubators at once`);
  const ok = await modal(`Use a ${it.name}?`, `It holds this egg while it hatches and breaks after ${it.uses} egg${it.uses > 1 ? 's' : ''}.`, [{ label: 'Use it', value: 1, cls: 'gold' }, { label: 'Cancel', value: 0 }]);
  if (!ok) return;
  S.items[it.id]--; S.incubators.push({ id: 'i' + Date.now().toString(36) + randi(10, 99), uses: it.uses, speed: it.speed || 1, egg: e.id, t: Date.now() }); save(); showEggs(true);
}

/* ---------- hatching ---------- */
async function hatchEgg(e) {
  AU.sfx('hatch');
  if (G.hatching || !S.eggs.includes(e)) return; G.hatching = true; G.busy = true; G.route = null;
  const t = eggTier(e), inc = S.incubators.find((i) => i.egg === e.id); let broke = false;
  if (inc) { inc.egg = null; inc.t = null; if (inc.uses != null && --inc.uses <= 0) { S.incubators = S.incubators.filter((x) => x !== inc); broke = true; } }
  S.eggs = S.eggs.filter((x) => x !== e);
  const u = makeUni(e.sid, clamp(t.hatchLevel || 5, 1, 100), e.shiny);
  if (e.types) u.types = e.types;
  if (e.move && MOVES[e.move] && !u.moves.includes(e.move)) { if (u.moves.length >= 4) u.moves.shift(); u.moves.push(e.move); }
  u.hatchedAt = Date.now(); u.caughtLand = (e.land && LANDS[e.land]) ? e.land : landHere(G.px, G.py) || SPECIES[u.sid].land;   // chest eggs: the chest's land; bred eggs: where it hatched
  adopt(u); EVO.gained(S, u); if (u.shiny) S.stats.shinies++; S.stats.hatched++;
  const got = []; for (const [id, n] of Object.entries(t.reward || {})) if (ITEMS[id] && n > 0) { S.items[id] = (S.items[id] || 0) + n; got.push(`${ITEMS[id].name} × ${n}`); }
  save();   // saved before the show, so nothing is lost if the page closes
  try { await eggAnim(e, t); await showReveal(u, e.from === 'bred' ? 'Your egg hatched!' : 'Your wild egg hatched!'); }
  finally { G.busy = false; G.hatching = false; }
  if (got.length) toast(`You also got ${got.join(', ')}`, 3200);
  if (broke) toast(`Your ${EGGS.incubatorItem.name} wore out`, 2600);
}
/* the egg wobbles, cracks and bursts with sparkles (CSS in index.html), then the reveal shows */
function eggAnim(e, t) {
  return new Promise((res) => {
    const el = $('#reveal');
    el.innerHTML = `<div class="hatch"><div class="sub" style="opacity:.85">Oh? The egg is moving!</div><div class="hegg">${ART.egg(t.colour, t.spots, 170, { cracks: true })}</div>
      <div class="hburst">${Array.from({ length: 14 }, (_, i) => `<i style="--a:${Math.round(i * 360 / 14)}deg;--d:${90 + (i % 3) * 35}px"></i>`).join('')}</div><div class="sub" style="opacity:.6">Tap to hurry</div></div>`;
    el.classList.remove('hidden');
    const box = el.querySelector('.hatch'), steps = [[30, 'wob'], [1400, 'crack'], [2300, 'crack2'], [3000, 'burst']];
    let timers = steps.map(([ms, c]) => setTimeout(() => box.classList.add(c), ms)), done = false;
    const end = () => { if (done) return; done = true; timers.forEach(clearTimeout); el.onclick = null; res(); };
    timers.push(setTimeout(end, 3800));
    el.onclick = () => { if (box.classList.contains('burst')) return; timers.forEach(clearTimeout); box.classList.add('wob', 'crack', 'crack2', 'burst'); timers = [setTimeout(end, 700)]; };
  });
}

/* =============================== onboarding =============================== */
let pickFac = null;
function showOnboard() {
  $('#onboard').classList.remove('hidden');
  $('#parade').innerHTML = LAND_ORDER.map((l) => UNIS.filter((u) => u.land === l && u.starter)[0]).filter(Boolean).concat(UNIS.filter((u) => u.rarity === 'legendary').slice(0, 2)).map((sp) => ART.uni(sp)).join('');
  $('#factions').innerHTML = LAND_ORDER.map((id) => { const L = LANDS[id]; const sp = UNIS.find((u) => u.land === id && u.rarity === 'legendary') || UNIS.find((u) => u.land === id);
    return `<button class="fac" data-f="${id}" style="background:linear-gradient(135deg,${L.colour},${ART.shade(L.colour, -0.45)})"><b>${esc(L.faction)}</b><span>${esc(L.name)}</span><em>${esc(L.motto)} · ${esc(MAP_STYLES[id].name)} map</em>${ART.uni(sp)}</button>`; }).join('');
  document.querySelectorAll('.fac').forEach((b) => b.onclick = () => { pickFac = b.dataset.f; document.querySelectorAll('.fac').forEach((x) => x.classList.toggle('sel', x === b)); check(); });
  const check = () => { $('#begin').disabled = !(pickFac && $('#pname').value.trim()); };
  $('#pname').oninput = check;
  $('#begin').onclick = async () => {
    const name = $('#pname').value.trim().slice(0, 14); if (!name || !pickFac) return;
    S = newSave(name, pickFac);
    const pool = UNIS.filter((u) => u.land === pickFac && u.starter);
    const sp = pool[randi(0, pool.length - 1)];
    const u = adopt(Object.assign(makeUni(EVO.firstForm(sp.id, 'starters'), TUNING.startLevel, Math.random() < 1 / SHINY.odds), { caughtLand: sp.land, starter: true })); EVO.gained(S, u); if (u.shiny) S.stats.shinies++;
    $('#onboard').classList.add('hidden');
    await showReveal(u, `Your ${LANDS[pickFac].faction} starter is...`);
    save(); startGame();
  };
}

/* =============================== start =============================== */
async function startGame() {
  UB.init({ bondHtml: (u) => BB.uniBlock(u), wireBond: (b) => BB.wireUni(b), bondNote: (u) => BB.releaseNote(u), bindLine: (el) => DEX.bindLine(el), photo: (u) => openPhoto(u), S: () => S, SPECIES, TUNING, EVO, save, toast, modal, openSheet, closeSheet, stats, typesOf, nameOf, nameHtml, typeTags, rarityTag, uniSvg, byUid, repair, startBreed, showTeam, card, unisRow, eggsButton, showEggs: () => showEggs(), teamBusy: () => !!B || !!G.hatching || SOC.busy(),
    setSheetCancel: (cb) => { G.sheetCancel = cb; }, setSheetRefresh: (f) => { G.sheetRefresh = f; } });
  repair(S);
  G.px = S.pos?.[0] ?? PARK.start[0]; G.py = S.pos?.[1] ?? PARK.start[1];
  if (!parkWalkable(G.px, G.py)) { G.px = PARK.start[0]; G.py = PARK.start[1]; }
  G.bx = G.px - 30; G.by = G.py + 20; G.route = null;
  G.wild = []; G.chests = []; G.land = null; G.busy = false;
  document.documentElement.style.setProperty('--fc', LANDS[S.faction].colour);
  $('#mename').textContent = S.name; $('#medot').textContent = S.name[0]?.toUpperCase() || '?';
  TU.init({ S: () => S, save, view: () => VIEW, B: () => B, idle: () => uiIdle() && !G.hatching, ensureTut, tapMode, nameOf: (sid) => SPECIES[sid]?.name || sid,
    foeFrac: () => (B ? B.foe.hp / stats(B.foe).hp : 1), give: (items) => { for (const [k, v] of Object.entries(items)) S.items[k] = (S.items[k] || 0) + v; }, sfx: (n) => AU.sfx(n) });
  TU.repair(S);
  PH.init({ S: () => S, save, toast, show, species: SPECIES, party: () => partyUnis(), nameOf, colour: () => LANDS[S.faction].colour, land: () => G.land || S.faction, lands: LANDS, sfx: (n) => AU.sfx(n), isBuddy: (u) => BB.on() && BB.isBuddy(u), pet: (u) => BB.petInPhoto(u) });
  BB.init({ S: () => S, SPECIES, save, toast, modal, openSheet, closeSheet, sfx: (n) => AU.sfx(n), cry: (sid) => AU.cry(sid), nameOf, stats, typesOf, byUid, gfx: GFX_OK, lands: LANDS, land: () => G.land || S.faction,
    resolve: (items) => AMU.resolve(items), thumb: uniUrl, show, photo: (u) => openPhoto(u), mapFree: () => !TU.active(),
    free: () => { if (TU.active()) { toast('Finish the short tour first.', 1800); return false; } if (B || G.busy || G.hatching || VIEW !== 'map' || SOC.busy()) { toast('Finish what you are doing first.', 1600); return false; } return true; },
    burst: (n) => { if (GFX_OK && VIEW === 'map') VIEWS.world.burstAt(G.bx, G.by, '#ff7ab8', 8 + n * 5); },
    pickBuddy: (title, then) => pickUni(title, (u) => u.uid !== S.buddy).then(then), setBuddy: (u) => { S.buddy = u.uid; save(); toast(`${nameOf(u)} is now your buddy`); } });
  G.newsFrom = G.newsFrom || Date.now();
  NW.init({ S: () => S, save, toast, openSheet, card, esc, idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !TU.active() && !$('#boot'),
    ready: () => dbReady || G.offlineSave || Date.now() - G.newsFrom > 12000 });   // the online save (which knows what this player has read) comes first, if it's quick
  AMU.init({ S: () => S, save, toast, modal, openSheet, closeSheet, now: worldNow, located: () => located(), sfx: (n) => AU.sfx(n), nameOf: (id) => SPECIES[id]?.name || id,
    canCome: (a) => UNIS.some((u) => amuletCalls(a, u)), idle: () => !G.busy && !B && !G.hatching && !TU.active() && VIEW === 'map' && uiIdle(),
    burst: (colour) => { G.gridAt = 0; if (GFX_OK && VIEW === 'map') { VIEWS.world.burstAt(G.px, G.py, colour, 90); setTimeout(() => VIEWS.world.burstAt(G.px, G.py, '#ffffff', 40), 350); } } });
  RW.init({ S: () => S, save, toast, openSheet, closeSheet, sfx: (n) => AU.sfx(n), idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !TU.active(),
    outfits: { item: OUT.item, grant: OUT.grant, wear: OUT.wear, iconHtml: OUT.iconHtml, rarity: OUT.rarityOf } });
  LM.init({ S: () => S, save, toast, closeSheet, SPECIES, avgLevel, sfx: (n) => AU.sfx(n), rollShiny: (b) => rollShiny(b), startVisit: startLineVisit, inPark: () => located() && atPark(), claimBar: () => RW.bar(['line']),
    busy: () => !!B || G.busy || !!G.hatching || VIEW !== 'map' || SOC.busy(), quiet: () => TU.active() || $('#boot') || !$('#onboard').classList.contains('hidden'),
    covered: () => ['#sheet', '#modal', '#reveal'].some((q) => !$(q).classList.contains('hidden')) || RW.showing(),
    idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !TU.active() });
  RW.source('menu', { redraw: () => { const r = $('#mnRoot'); if (!r || $('#sheet').classList.contains('hidden')) return; const y = $('#sheetBody').scrollTop; showMenu(); $('#sheetBody').scrollTop = y; } });
  QU.init({ S: () => S, save, toast, openSheet, closeSheet, stat: (k) => OUT.statOf(k), sfx: (n) => AU.sfx(n), reward: (items, r) => AMU.resolve(items, r) });
  FAC.init({ S: () => S, save, toast, modal, openSheet, closeSheet, sfx: (n) => AU.sfx(n), idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle(),
    db: () => (dbReady && DB && UID ? DB : null), uid: () => UID, local: () => (NET === null && onlineConfigured() ? "You're offline right now." : '') });
  RANK.init({ S: () => S, save, toast, modal, openSheet, closeSheet, sfx: (n) => AU.sfx(n), idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !TU.active(), inBattle: () => !!B || !!G.hatching,
    db: () => (dbReady && DB && UID ? DB : null), uid: () => UID, local: () => (NET === null && onlineConfigured() ? "You're offline right now." : ''), blocked: SOC.blocked, stats, typesOf, cleanTypes, nameOf, pickUni: UB.pickForTrade,
    giveXP: (u, amt) => giveXP(u, amt, async (t) => toast(t)).then(() => save()) });
  OUT.init({ rankedText: RANK.unlockText, S: () => S, save, toast, modal, openSheet, closeSheet, faction: () => LANDS[S.faction].colour,
    idle: () => !G.busy && VIEW === 'map' && uiIdle() });
  EV.init({ S: () => S, save, toast, modal, openSheet, closeSheet, land: () => G.land, burst: (colour) => { if (GFX_OK && VIEW === 'map') VIEWS.world.burstAt(G.px, G.py, colour, 60); },
    idle: () => !G.busy && VIEW === 'map' && uiIdle(),
    worldChanged: () => { G.gridCache?.clear(); G.wild = G.wild.filter((w) => !w.gid); G.chests = G.chests.filter((c) => !c.gid); },   // a holiday preview started or stopped: roll the shared spawns again
    devWild: (sid) => { const i = G.wild.length, a = i * 2.4, d = 70 + (i % 5) * 14; G.wild.push({ x: G.px + Math.cos(a) * d, y: G.py + Math.sin(a) * d, sid, lvl: clamp(avgLevel(), 2, 100), shiny: false, born: G.t, life: 600, land: SPECIES[sid].land }); },
    devGift: (ev) => { const a = Math.random() * 6; G.chests.push({ x: G.px + Math.cos(a) * 60, y: G.py + Math.sin(a) * 60, land: G.land || S.faction, die: Date.now() + 600e3, ev }); } });
  DEX.init({ now: () => EV.now(), S: () => S, SPECIES, toast, modal, openSheet, typeTags, rarityTag, parkOnly: parkOnlyUni });
  EVO.init({ S: () => S, SPECIES, save, toast, modal, learnMove, stats, nameOf, byUid, pickUni,
    idle: () => UB.settled(!B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle()),   // free for UNIBOX.evolvePrompt.settleMs
    setBusy: (b) => { if (b) { G.evoWasBusy = G.busy; G.busy = true; G.route = null; } else { G.busy = !!G.evoWasBusy; } },
    refresh: (u) => { if (u && !$('#sheet').classList.contains('hidden')) showUni(u); } });
  LEAD.init({ S: () => S, save, toast, modal, openSheet, closeSheet, makeUni, SPECIES, MOVES, ITEMS, LANDS, GEO, G, partyUnis, stats, typesOf, dist, uniSvg, OUT, tapMode, amulet: AMU.winReward,
    walkTo: (x, y) => setDest(x, y), startLeader, fightAt: TK.fightAt, rollShiny: () => rollShiny(1),
    resolveLandmarks: () => (typeof LANDMARK_MODELS === 'undefined' ? [] : resolveLandmarks(LANDMARK_MODELS, { toMap: geoToMap, portals: PORTALS, hub: [LANDS.hub.x, LANDS.hub.y] })),
    db: () => (dbReady && DB && UID ? DB : null), uid: () => UID });
  if (typeof REAL_PLACES !== 'undefined') REAL_PLACES.flags = TK.outside;   // landmarks on the real map use the same squares and safe spots as springs and platforms
  TK.init({ S: () => S, save, toast, openSheet, closeSheet, card, SPECIES, MOVES, ITEMS, GEO, G, makeUni, partyUnis, stats, dist, uniSvg, nameOf, power: UB.power, pick: UB.pickForTrade, itemPic: (id, n) => ART.item(ITEMS[id], n), tapMode, sfx: (n) => AU.sfx(n),
    walkTo: (x, y) => setDest(x, y), walkable: (x, y) => parkWalkable(x, y), real: () => !!G.real, onPark: () => !G.real && !(WORLD.on && WORLD.land), here: () => WM.mapToGeo(G.px, G.py), places: () => PL.flags(), battle: () => B,
    canBattle: () => { if (B || G.hatching) return false; if (allFainted()) { toast(`Your team has fainted. ${healHint()}`, 2600); return false; } return true; }, start: startLeader,
    burst: (x, y, c) => { if (GFX_OK && VIEW === 'map') VIEWS.world.burstAt(x, y, c, 70); }, idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle(), isFriend: (id) => SOC.isFriend(id), isBlocked: (id) => SOC.blocked(id), player: (id) => SOC.playerCard(id), loadPlayers: (ids) => SOC.loadPlayers(ids),
    now: () => EV.now(), hash32: EV.hash32, prng: EV.prng, resolveLandmarks: () => resolveLandmarks(LANDMARK_MODELS, { toMap: geoToMap, portals: PORTALS, hub: [LANDS.hub.x, LANDS.hub.y] }), db: () => (dbReady && DB && UID ? DB : null), uid: () => UID });
  PL.init({ make: { flags: TK.outsidePlace }, WM, G, hash32: EV.hash32, prng: EV.prng, located: () => located(), real: () => !!G.real, inParkSquare: (x, y) => WM.inParkSquare(x, y, 0),
    toMap: (lat, lon) => WM.geoToMapNow(lat, lon), fromMap: (x, y) => WM.mapToGeo(x, y), upm: () => GEO.unitsPerMetre, landColour: (l) => LANDS[l]?.colour || '#7af0a0' });
  RAID.init({ S: () => S, save, toast, openSheet, closeSheet, makeUni, SPECIES, ITEMS, LANDS, GEO, G, partyUnis, dist, uniSvg, OUT, tapMode, amulet: AMU.winReward, extraSpots: () => (G.real ? PL.raids() : []),
    walkTo: (x, y) => setDest(x, y), startRaid, claimRaid, rollShiny: () => rollShiny(1), now: () => EV.now(), hash32: EV.hash32, prng: EV.prng,
    db: () => (dbReady && DB && UID ? DB : null), uid: () => UID });
  MY.init({ S: () => S, G, SPECIES, save, toast, avgLevel, inPark: () => !G.real && !WORLD.on && located(), landHere: () => landHere(G.px, G.py), view: () => (GFX_OK && VIEW === 'map' ? VIEWS.world : null) });
  NT.init({ S: () => S, save, toast, openSheet, user: () => AUTH.user(), online: () => SOC.synced(),
    idle: () => !B && !G.busy && !G.hatching && VIEW === 'map' && uiIdle() && !TU.active() && !$('#boot'),
    eggs: () => S.incubators.map((i) => [i, i.egg && eggById(i.egg)]).filter(([, e]) => e && !eggDone(e) && eggHours(e)).map(([i, e]) => ({ id: e.id, at: (+i.t || Date.now()) + (1 - e.walked / e.km) * eggHours(e) * 3600e3 })),
    buddy: () => { const u = BB.on() && BB.buddy(), g = u && BB.giftToday(); return g ? { name: nameOf(u), ...g } : null; },
    rewards: () => RW.count() - RW.count(['buddy', 'bond']), spots: () => TK.guarding(),
    open: (page, who) => { const go = { landmarks: () => TK.open(), eggs: () => showEggs(), buddy: () => BB.open(), rewards: () => (RW.count() ? RW.openAll() : showMenu()), events: () => EV.openEvents() }[page]; go ? go() : SOC.openPage(page, who); } });
  if (S.tapWalk && tapPerk()) { DEVSTATE.fakeLoc = true; G.tapPlaced = false; G.tapWaited = true; }   // a tap-to-walk player left it on last time: they start at their GPS spot again once the phone finds it
  updateModeChip(); await buildMap(); show('map');
  if (located() && !shared()) for (let i = 0; i < 5; i++) spawnWild();
  syncClock(); setTimeout(syncClock, 20000);   // again once sign-in has finished
  if (shared()) S.chests = []; else loadChests();   // shared world: chests come from the squares around you
  startFriends();
}

/* =============================== social (js/social.js, js/pvp.js) ===============================
   Friends, requests, search, chat, gifts, nearby, friendship levels, trades at any
   distance and friend battles live in js/social.js and js/pvp.js (docs/SOCIAL.md).
   This is the only place they get things from the game. */
const tradeSnap = (u) => EVO.pack({ sid: u.sid, types: u.types || null, lvl: u.lvl, xp: u.xp, moves: u.moves, shiny: !!u.shiny, nick: u.nick || '', ot: u.ot || S.name, uid: u.uid, caughtLand: u.caughtLand || SPECIES[u.sid].land, ...BB.pack(u) });   // 10 keys, 1 more for a classic and 1 more for buddy hearts (firestore.rules allows 12: no room for another)
SOC.init({ tapWalking: () => tapShares(), factionSticker: (s) => FAC.stickerOpen(s), onTrade: () => { if (AUTO.on) { AUTO.trade = true; pauseAuto(); } }, S: () => S, save, toast, modal, openSheet, closeSheet, setSheetCancel: (cb) => { G.sheetCancel = cb; }, pickForTrade: UB.pickForTrade,
  fromSnap, tradeSnap, adopt, repair, showReveal, nameOf, stats, typesOf, cleanTypes, power: UB.power,
  giveXP: (u, amt) => giveXP(u, amt, async (t) => toast(t)).then(() => save()),
  inBattle: () => !!B || !!G.hatching, canShowBattle: () => !B && !G.hatching && !G.busy && VIEW === 'map' && uiIdle(),
  canPublish: () => dbReady && !DB_WRITE_BLOCKED, blockWrites: () => { DB_WRITE_BLOCKED = true; }, offline: () => NET === null && !!FIREBASE.apiKey && !FIREBASE.apiKey.startsWith('PASTE') });
const startFriends = () => SOC.start(DB, UID);
const publishProfile = () => SOC.publish();
const showFriends = (tab) => SOC.open(tab);
/* a Uni that arrives from another player is checked against data.js before it's kept */
function fromSnap(t) {
  if (!t || !SPECIES[t.sid]) return null; t = { ...t, sid: EVO.sidOf(t) };
  const u = makeUni(t.sid, clamp(Math.round(+t.lvl || 1), 1, 100), t.shiny === true);
  u.xp = clamp(Math.round(+t.xp || 0), 0, TUNING.xpCurve(u.lvl) - 1);
  const mv = (Array.isArray(t.moves) ? t.moves : []).filter((m) => MOVES[m]).slice(0, 4); if (mv.length) u.moves = mv;
  u.nick = String(t.nick || '').slice(0, 14); u.ot = String(t.ot || '').slice(0, 14); u.traded = true; u.caughtLand = LANDS[t.caughtLand] ? t.caughtLand : SPECIES[t.sid].land; const ty = cleanTypes(t.types, t.sid); if (ty) u.types = ty; return BB.unpack(u, t);
}

/* =============================== boot =============================== */
let NET = null;
/* first run: the sign-in screen (or the online save) comes before choosing a name and faction.
   GATE opens once the sign-in screen is up, the online save has been checked, or there's no online service. */
const GATE = {}; GATE.p = new Promise((r) => { GATE.open = r; });
const onlineConfigured = () => !!FIREBASE?.apiKey && !String(FIREBASE.apiKey).startsWith('PASTE');
async function connectDb() {
  try { NET = await connect(FIREBASE); } catch (e) { console.warn('Firebase', e?.code || e); toast("Couldn't reach the online service, so you're playing in local mode.", 3200); NET = null; }
  $('#netchip').textContent = 'Local';
  // accounts (js/auth.js): Google, email or guest. Nobody signed in: show the sign-in screen
  AUTH.init(NET, { toast, modal, hasSave: () => !!S, offline: () => NET === null && !!FIREBASE.apiKey && !FIREBASE.apiKey.startsWith('PASTE'), beforeSignOut: async () => { await NT.leave(); if (remoteDirty) await pushRemote(); }, refreshMenu: () => { if ($('#sheetTitle').textContent === 'Menu' && !$('#sheet').classList.contains('hidden')) showMenu(); } });
  if (!NET) { G.offlineSave = true; GATE.open(); return; }
  if (!AUTH.user()) GATE.open();   // the sign-in screen shows now, above the onboarding
  const user = await AUTH.ensureUser();
  if (!user) { G.offlineSave = true; GATE.open(); return; }   // playing on this phone only (Menu > Account > Sign in to change that)
  $('#netchip').textContent = 'Online';
  DB = NET.db; UID = user.uid;
  let settled = false;
  const timer = setTimeout(() => { GATE.open(); if (!settled) toast("Can't reach your online save yet. Playing from this phone for now.", 3500); }, 10000);
  const unsub = DB.doc(`saves/${UID}`).onSnapshot((snap) => {
    if (settled || snap.metadata.fromCache) return;
    settled = true; clearTimeout(timer); unsub();   // dbReady is set once settleRemote has decided which save wins
    let remote = null; try { remote = snap.exists ? JSON.parse(snap.data().json) : null; } catch (e) { }
    settleRemote(valid(remote) ? remote : null);
  }, () => { settled = true; clearTimeout(timer); GATE.open(); });
}
/* the online save arrived: use it, keep this phone's, or ask */
const progressOf = (s) => EVO.savedUnis(s).length + (s?.stats?.caught || 0) + (s?.stats?.battles || 0) / 4 + (s?.stats?.hatched || 0);
async function settleRemote(remote) {
  // never swap saves under a battle, catch, hatch or open menu: wait until the map is quiet
  if (S && (B || G.busy || G.hatching || !uiIdle())) { setTimeout(() => settleRemote(remote), 1500); return; }
  let useRemote = false;
  let askSave = false; try { askSave = sessionStorage.getItem(AUTH.ASK_SAVE) === '1'; sessionStorage.removeItem(AUTH.ASK_SAVE); } catch (e) { }
  if (remote && !S) useRemote = true;
  else if (remote && S && askSave && JSON.stringify(EVO.savedUnis(remote)) !== JSON.stringify(EVO.savedUnis(EVO.packSave(S)))) {
    // just switched accounts (a guest added a Google account or email that already had a game): always ask
    const n = (s) => `${s.name}: ${s.unis.length} Uni${s.unis.length === 1 ? '' : 's'}, ${s.stats?.caught || 0} caught`;
    useRemote = await modal('Which save do you want to keep?', `This account's online save (${n(remote)}) or the game on this phone (${n(S)}). The other one is replaced.`,
      [{ label: "Keep the account's save", value: true, cls: 'gold' }, { label: "Keep this phone's game", value: false }]);
  } else if (remote && S) {
    const remoteNewer = (remote.savedAt || 0) > (S.savedAt || 0), more = progressOf(remote) > progressOf(S);
    if (remoteNewer && progressOf(remote) >= progressOf(S) * .5) useRemote = true;
    else if (!remoteNewer && more) {
      // this phone's save is newer but the online one has more progress (e.g. a new game was started
      // before the online save arrived): ask rather than overwrite either
      const n = (s) => `${s.name}, ${s.unis.length} Uni${s.unis.length === 1 ? '' : 's'}`;
      useRemote = await modal('Which save?', `Your online save (${n(remote)}) has more progress than the game on this phone (${n(S)}).`,
        [{ label: 'Load the online save', value: true, cls: 'gold' }, { label: "Keep this phone's game", value: false }]);
    } else if (remoteNewer) {
      useRemote = await modal('Which save?', `There's a newer online save (${remote.name}, ${remote.unis.length} Unis) but this phone has more progress (${S.name}, ${S.unis.length} Unis).`,
        [{ label: 'Load the online save', value: true }, { label: "Keep this phone's game", value: false, cls: 'gold' }]);
    }
  }
  dbReady = true;
  if (useRemote) {
    S = repair(remote); S.savedAt = Date.now(); try { localStorage.setItem(SAVE_KEY, saveJson()); } catch (e) { }
    $('#onboard').classList.add('hidden'); if (!$('#sheet').classList.contains('hidden')) closeSheet(); toast('Loaded your online save'); startGame();
  } else if (S) { remoteDirty = true; pushRemote(); startFriends(); }
  publishProfile(); GATE.open();
}

/* =============================== GPS ===============================
   Your phone's position is turned into map position with GEO in data.js.
   Away from the park the game switches to explore mode (tap to walk).  */
const GPS = { on: true, map: null, inPark: false, acc: null, err: null, warned: false };
/* ---------- dev: World GPS mode ----------
   Makes real GPS work anywhere (for testing away from the park).
   "Park around me": the spot where you turn it on becomes the park
   entrance and the park map is laid out around you.
   "All <land>": the real-world map at your real location (js/worldmap.js),
   drawn in that land's map style, and every spot counts as that land.
   Saved on this phone until you turn it off. */
const WORLD = (() => { try { return JSON.parse(localStorage.getItem('epic-world')) || { on: false }; } catch (e) { return { on: false }; } })();
const saveWorld = () => { try { localStorage.setItem('epic-world', JSON.stringify(WORLD)); } catch (e) { } };
function worldStart(land) {
  const restyle = (WORLD.on && WORLD.land) !== (land || null) && (land || WORLD.land);
  WORLD.on = true; WORLD.land = land || null; WORLD.anchor = null; saveWorld();
  DEVSTATE.fakeLoc = false; GPS.warned = true; if (GPS.fix) gpsFix(GPS.fix); updateModeChip();
  if (restyle && S) buildMap();   // "All <land>" draws the map in that land's style
}
function worldStop() { const restyle = WORLD.land; WORLD.on = false; WORLD.anchor = null; saveWorld(); GPS.map = null; GPS.inPark = false; GPS.real = false; if (GPS.fix) gpsFix(GPS.fix); updateModeChip(); if (restyle && S) buildMap(); }
/* "Park around me": the park laid out with its entrance where you turned it on */
function worldGeoToMap(lat, lon) {
  const target = PARK.start;
  if (!WORLD.anchor) { WORLD.anchor = { lat, lon, map: target }; saveWorld(); }
  const A = WORLD.anchor, E = (lon - A.lon) * Math.cos(A.lat * Math.PI / 180) * 111320, N = (lat - A.lat) * 110850, a = GEO.rotation * Math.PI / 180, s = GEO.unitsPerMetre;
  return { x: A.map[0] + s * (E * Math.cos(a) + N * Math.sin(a)), y: A.map[1] + s * (E * Math.sin(a) - N * Math.cos(a)), metres: 0 };
}
/* GPS -> map position. At the park: the park map. Away from it (with
   WORLD_MAP.playAnywhere, or dev "All <land>"): the real-world map, whose
   floating origin may move; then everything on the map moves with it. */
function mapFromGeo(lat, lon) {
  if (WORLD.on && !WORLD.land) { GPS.real = false; return worldGeoToMap(lat, lon); }
  const park = geoToMap(lat, lon), real = GPS.on && (!DEVSTATE.fakeLoc || tapOnGps()) && ((WORLD.on && WORLD.land) || (park.metres >= GEO.parkRadiusMetres && WM.playAnywhere()));   // GPS off / fake location: exploring the park map
  GPS.real = !!real;
  if (!real) { WM.useParkFrame(); return park; }
  const r = WM.geoToMap(lat, lon); if (r.shift) shiftWorld(r.shift[0], r.shift[1]);
  return { x: r.x, y: r.y, metres: park.metres };
}
/* move everything on the map by (dx, dy) map units (the real map's origin moved) */
function shiftWorld(dx, dy) {
  if (G.gAnchor) { G.gAnchor[0] += dx; G.gAnchor[1] += dy; }   // the smoothed GPS target moves with the map
  for (const o of [...G.wild, ...G.chests]) { o.x += dx; o.y += dy; if (o.hx != null) { o.hx += dx; o.hy += dy; } if (o.tx != null) { o.tx += dx; o.ty += dy; } }
  G.px += dx; G.py += dy; G.bx += dx; G.by += dy;
  if (G.route) G.route = G.route.map(([x, y]) => [x + dx, y + dy]); if (G.dest) G.dest = [G.dest[0] + dx, G.dest[1] + dy];
  if (GPS.map) GPS.map = [GPS.map[0] + dx, GPS.map[1] + dy];
}
/* switching between the real-world map and the park map: what was on the
   old map doesn't belong on the new one */
function realSwitch(real) {
  const first = G.real === undefined, samePlace = WM.isParkFrame && G.lastFramePark;   // walking out of the park gate keeps what's around you
  G.real = real; G.land = undefined; WM.stickyLand = null;
  if (!first && !samePlace) { G.wild = []; G.chests = []; G.lastSpawn = G.t - 99; G.lastChest = G.t - 99; G.route = null; G.goal = null; }
  if (!real && !parkWalkable(G.px, G.py)) { G.px = PARK.start[0]; G.py = PARK.start[1]; G.bx = G.px - 30; G.by = G.py + 20; }   // back on the park map from far away
}
function geoToMap(lat, lon) {
  const E = (lon - GEO.anchorLon) * Math.cos(GEO.anchorLat * Math.PI / 180) * 111320, N = (lat - GEO.anchorLat) * 110850, a = GEO.rotation * Math.PI / 180, s = GEO.unitsPerMetre;
  return { x: GEO.anchorMap[0] + s * (E * Math.cos(a) + N * Math.sin(a)), y: GEO.anchorMap[1] + s * (E * Math.sin(a) - N * Math.cos(a)), metres: Math.hypot(E, N) };
}
/* ---------- camera and location permissions ----------
   Location is asked for from a tap (some phones hide or skip a prompt that
   appears on page load). If it was already allowed, GPS starts by itself.
   "Check camera and location" (Menu, and dev tools) asks for both again
   and shows how to unblock each one on this phone. */
async function permsAtBoot() {
  const st = await PERM.state('geolocation');
  DIAG.logEvent('permissions', `at start: location ${st}, camera ${await PERM.state('camera')}, browser ${PERM.platform()}`);
  if (st === 'granted' || st === 'unknown') { startGps(); return; }   // allowed already, or this browser can't tell us: ask the old way
  GPS.needTap = true; GPS.blocked = st === 'denied'; updateModeChip();   // the location panel shows an Allow button (a tap makes the prompt reliable)
}
function showPermCard(st) {
  const el = $('#permCard'); if (!el) return;
  const inapp = PERM.platform() === 'inapp';
  el.innerHTML = inapp ? `<b>Open ${esc(GAME.name)} in your phone's browser</b><p>This looks like a browser inside another app, which usually can't use GPS or the camera.</p>${PERM.stepsHtml('location')}<div class="btns"><button class="btn" id="pcLater">Not now</button></div>`
    : st === 'denied' ? `<b>Location is blocked for ${esc(GAME.name)}</b>${PERM.stepsHtml('location')}<div class="btns"><button class="btn gold" id="pcAsk">Try again</button><button class="btn" id="pcLater">Not now</button></div>`
    : `<b>Play with your real location</b><p>${esc(GAME.name)} moves you on the map as you walk, and uses the camera for AR catching. Tap below, then tap Allow on each prompt.</p><div class="btns"><button class="btn gold" id="pcAsk">Allow location and camera</button><button class="btn" id="pcLater">Not now</button></div>`;
  el.classList.remove('hidden'); PERM.wireCopy(el);
  el.querySelector('#pcLater')?.addEventListener('click', () => el.classList.add('hidden'));
  el.querySelector('#pcAsk')?.addEventListener('click', () => { el.classList.add('hidden'); checkPerms(); });
}
async function checkPerms() {   // call straight from a tap
  toast('Asking for the camera, then location...', 2200);
  const r = await PERM.ask();
  if (r.location?.ok) { GPS.blocked = false; startGps(); } else if (r.location?.name === 'PERMISSION_DENIED') { GPS.blocked = true; updateModeChip(); }
  const body = openSheet('Camera and location', `${PERM.resultHtml(r)}<div class="btns" style="margin-top:10px"><button class="btn gold" id="pmAgain">Try again</button></div><p class="note">If a prompt never appears, it was blocked earlier: only the steps above can unblock it.</p>`);
  PERM.wireCopy(body); body.querySelector('#pmAgain').onclick = () => { closeSheet(); checkPerms(); };
}
function gpsActive() { return GPS.on && GPS.inPark && GPS.map && !DEVSTATE.fakeLoc; }
function startGps() {
  if (!navigator.geolocation) { GPS.err = 'this browser has no GPS'; updateModeChip(); return; }
  if (GPS.watch != null) { try { navigator.geolocation.clearWatch(GPS.watch); } catch (e) { } }
  GPS.on = true; GPS.started = true; GPS.needTap = false; GPS.err = null; GPS.errName = null; GPS.asking = true; updateModeChip();
  GPS.watch = navigator.geolocation.watchPosition((p) => { GPS.asking = false; GPS.fix = p; GPS.fixAt = Date.now(); gpsFix(p); }, (e) => {
    GPS.asking = false;
    // denied: back to explore mode for good. A timeout or lost signal keeps the last position.
    GPS.errName = ['', 'PERMISSION_DENIED', 'POSITION_UNAVAILABLE', 'TIMEOUT'][e.code] || 'ERROR';
    if (e.code === 1) { GPS.map = null; GPS.inPark = false; GPS.err = 'location permission is off'; }
    else GPS.err = GPS.map ? null : (e.message || 'no signal yet');
    updateModeChip();
  }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
}
/* "You've left the park" shows only when your GPS goes from inside the park to outside it (TUNING.parkLeave in
   data.js). Opening the game away from the park shows nothing. Which side you were last on is kept on the phone,
   and a vague fix, or one within the edge margin, changes nothing, so GPS wobbling at the edge can't repeat it. */
function parkLeft(metres, acc) {
  const P = TUNING.parkLeave || {}; if (P.show === false || WORLD.on) return false;
  if (acc > (GEO.maxAccuracyMetres || 60)) return false;
  const R = GEO.parkRadiusMetres, edge = Math.max(P.edgeMetres ?? 100, acc || 0), key = 'epic.parkSide';
  const side = metres < R - edge ? 'park' : metres > R + edge ? 'out' : null; if (!side) return false;
  let last = null; try { last = localStorage.getItem(key); } catch (e) { }
  if (side === last) return false;
  try { localStorage.setItem(key, side); } catch (e) { }
  return last === 'park' && side === 'out';
}
function gpsFix(p) {
  {
    const m = mapFromGeo(p.coords.latitude, p.coords.longitude), now = Date.now(), acc = p.coords.accuracy;
    // a vague fix (indoors, wifi only) right after a good one would make you jump: skip it
    const vague = acc > (GEO.maxAccuracyMetres || 60);
    if (vague && GPS.map && now - (GPS.goodAt || 0) < 20000) { GPS.acc = acc; return; }
    if (!vague) GPS.goodAt = now;
    GPS.map = [m.x, m.y]; GPS.acc = acc; GPS.inPark = WORLD.on || GPS.real || m.metres < GEO.parkRadiusMetres; GPS.err = null; GPS.metres = m.metres;
    gpsWalk(p);   // eggs: real walking distance
    LM.onGps(p);   // Line Mode: standing still (the offer) or walking (the games pause)
    if (!tapShares()) SOC.onSpot(p.coords.latitude, p.coords.longitude);   // nearby friends (opt-in; only a coarse square is shared). In tap to walk they get the explorer's spot instead: shareTapSpot
    if (parkLeft(m.metres, acc) && S && !tapMode()) toast(GPS.real ? "You've left the park: the map around you is real, and each place has its own Unis. Walk to explore!" : "You've left the park. GPS play works at the park.", 4200);
    updateModeChip();
  }
}
function updateModeChip() { const el = $('#modechip'); if (!el) return; el.classList.toggle('gold', !!S && !gpsActive() && !tapMode()); el.textContent = !!S && !gpsActive() && !tapMode() && locClosed() ? '📍 Turn on location' : gpsActive() ? (WORLD.on ? 'World GPS' : GPS.real ? 'GPS · Real map' : 'GPS') : tapMode() ? tapLabel() : 'No GPS'; el.title = GPS.err || ''; updateLocHelp(); }
/* Everyone plays with live GPS. Tapping the map to walk ("tap mode") is a
   dev tool only (dev tools > Location). Without a location the game shows a
   panel that explains how to turn it on and a Try again button.          */
const tapPerk = () => !!S && (typeof PLAYER_PERKS !== 'undefined' ? PLAYER_PERKS.tapToWalk || [] : []).map((c) => String(c).toUpperCase().trim()).includes(String(S.code || '').toUpperCase());   // PLAYER_PERKS in data.js
const tapAllowed = () => DEVSTATE.unlocked || tapPerk();
const tapMode = () => DEVSTATE.fakeLoc && tapAllowed();
const tapLabel = () => DEVSTATE.unlocked ? 'Tap to walk (dev)' : 'Tap to walk';
function setTapWalk(on) {   // players on PLAYER_PERKS.tapToWalk (and dev mode): remembered with the game
  DEVSTATE.fakeLoc = !!on && tapAllowed(); G.route = null; DEVSTATE.teleported = false; G.tapPlaced = false; G.tapWalked = false; SOC.spotMoved();
  if (S && tapPerk()) { S.tapWalk = DEVSTATE.fakeLoc; save(); }
  if (GPS.fix) gpsFix(GPS.fix); updateModeChip(); updateLocHelp();
  if (DEVSTATE.fakeLoc) tapStartNote();
}
/* Tap to walk starts where the player really is (TUNING.tapStart in data.js): on the real map when they're
   away from the park, on the park map when they're there. It waits for the phone's first location; until
   then (or if location is off) the explorer stays where it is and the player is told why. After the start,
   taps move the explorer and GPS no longer does. A dev "Go to <land>" jump skips this (DEVSTATE.teleported). */
const tapOnGps = () => tapMode() && !DEVSTATE.teleported && (typeof TUNING === 'undefined' || TUNING.tapStart?.atGps !== false);
function tapStartAtGps() {
  if (!tapOnGps() || G.tapPlaced || !GPS.map || G.real !== !!GPS.real) return;   // waits for a location, and for the map to switch first
  const [x, y] = GPS.map; G.tapPlaced = true;
  G.px = x; G.py = y; G.bx = x - 30; G.by = y + 20; G.route = null; G.goal = null; G.gAnchor = null;
  if (GFX_OK) VIEWS.world.target.set(x * .1, 1.5, y * .1);
  if (G.tapWaited) toast('Found you: tap to walk starts where you are now.', 2600);
  G.tapWaited = false;
}
/* Nearby friends (Social) see your explorer where YOUR map shows it. On live GPS that's the phone's spot (gpsFix).
   In tap to walk it's the spot you tapped to, sent from here every couple of seconds (js/social.js only passes it on
   when it changed, SOCIAL.nearby.tap in data.js). Until the game knows where you are, or you tap somewhere, nothing is
   sent, so friends don't see you at the park entrance first. The same Nearby and Exact spot switches decide who sees it. */
const tapShares = () => tapMode() && (typeof SOCIAL === 'undefined' || SOCIAL.nearby?.tap?.on !== false);
const wantsReal = () => !!((gpsActive() || (tapOnGps() && !!GPS.map)) && GPS.real);   // should the real-world map show (else the park map)?
function shareTapSpot() {
  if (!S || !tapShares() || G.real !== wantsReal()) return;   // the map is about to switch: the explorer's spot is still from the old one
  if (tapOnGps() && !G.tapPlaced && (GPS.map || GPS.asking || !G.tapWalked)) return;   // not placed yet, and no taps so far: the explorer only stands at the park entrance because the phone's location isn't known
  const g = mapToGeoQuiet(G.px, G.py); SOC.onSpot(g.lat, g.lon, true);
}
function tapStartNote() {
  if (!tapOnGps()) return;
  if (GPS.map) return toast('Tap to walk starts where you are: tap the map where you want to go. "My GPS" at the top turns it off.', 3600);
  G.tapWaited = true;
  if (GPS.blocked || GPS.errName === 'PERMISSION_DENIED' || !navigator.geolocation) return toast(`Location is off for ${GAME.name}, so tap to walk starts here. Turn location on and you'll start where you are.`, 4200);
  if (!GPS.started && navigator.geolocation) startGps();   // this tap counts for the location prompt (iPhone needs one)
  toast("Finding your location... tap to walk will start you there as soon as your phone finds it. You can tap to walk meanwhile.", 4200);
}
/* wild Unis, chests and mythicals only appear around a real position (live GPS, or dev tap-to-walk),
   never around the park entrance the map shows while the phone is still finding you */
const located = () => gpsActive() || tapMode();
$('#modechip')?.addEventListener('click', () => { if (!S || gpsActive() || tapMode()) return; setLocClosed(false); checkPerms(); });   // "Turn on location": the panel comes back and the browser is asked
$('#syncGps')?.addEventListener('click', () => { setTapWalk(false); toast(GPS.map ? 'Back on live GPS' : 'Back on live GPS: waiting for your location'); });
/* the location panel over the map: closed with its ×, it stays closed (saved on this phone) until the
   player taps the "Turn on location" chip at the top or Menu > Location, which bring it back */
const locClosed = () => { try { return localStorage.getItem('epic-lochelp-closed') === '1'; } catch (e) { return false; } };
function setLocClosed(on) { try { if (on) localStorage.setItem('epic-lochelp-closed', '1'); else localStorage.removeItem('epic-lochelp-closed'); } catch (e) { } updateLocHelp(); updateModeChip(); }
function updateLocHelp() {
  const el = $('#locHelp'), sync = $('#syncGps'); if (!el) return;
  if (sync) sync.classList.toggle('hidden', !(tapMode() && S));
  const show = !!S && !gpsActive() && !tapMode() && VIEW === 'map' && !locClosed();
  el.classList.toggle('hidden', !show); if (!show) { el.dataset.k = ''; return; }
  const denied = GPS.errName === 'PERMISSION_DENIED', none = !navigator.geolocation;
  // the panel is checked every 1.5 s: only rebuild it when what it says changes (a rebuild under a finger loses the tap)
  const put = (html) => {
    html = `<button class="locX" id="locClose" aria-label="Close">×</button>${html}`;
    if (el.dataset.k === html) return false; el.dataset.k = html; el.innerHTML = html; PERM.wireCopy(el);
    el.querySelector('#locClose').onclick = () => { setLocClosed(true); toast('Tap "Turn on location" at the top when you want it back', 3000); };
    return true;
  };
  if (PERM.platform() === 'inapp') { if (put(`<b>Open ${esc(GAME.name)} in your phone's browser</b><p>This looks like a browser inside another app, which often can't use GPS or the camera. If it isn't, just allow location below.</p>${PERM.stepsHtml('location')}<div class="btns"><button class="btn gold" id="locRetry">Allow location</button></div>`)) el.querySelector('#locRetry').onclick = () => { DIAG.logEvent('GPS', 'retry from in-app panel'); checkPerms(); }; return; }
  if (GPS.needTap && !GPS.blocked) { if (put(`<b>Play with your real location</b><p>${esc(GAME.name)} moves you on the map as you walk, and uses the camera for AR catching. Tap below, then tap Allow on each prompt.</p><div class="btns"><button class="btn gold" id="locAllow">Allow location and camera</button></div>`)) el.querySelector('#locAllow').onclick = () => checkPerms(); return; }
  const html = none ? `<b>This browser can't share your location.</b><p>Open ${esc(GAME.name)} in Chrome (Android) or Safari (iPhone) to play with GPS.</p>`
    : (denied || GPS.blocked) ? `<b>Location is blocked for ${esc(GAME.name)}</b>${PERM.stepsHtml('location')}<div class="btns"><button class="btn gold" id="locRetry">Try again</button></div>`
    : GPS.map && !GPS.inPark ? `<b>You're away from the park</b><p>GPS play works at the park. Wild Unis and chests appear once you're there.</p>`
    : GPS.err ? `<b>Can't find your location yet</b><p>${esc(GPS.err)}. Step outside or near a window, and check your phone's location is on.</p><div class="btns"><button class="btn gold" id="locRetry">Try again</button></div>`
    : `<b>Finding your location...</b><p>Wild Unis and chests appear around you once your phone finds where you are. Allow location if your browser asks.</p><div class="btns"><button class="btn" id="locRetry">Ask again</button></div>`;
  if (put(html)) { const b = el.querySelector('#locRetry'); if (b) b.onclick = () => { DIAG.logEvent('GPS', 'retry'); checkPerms(); }; }
}

/* =============================== developer tools ===============================
   Hidden: press and hold your name (top left) for a few seconds, or tap
   the version line in Menu 7 times. Then enter the password.            */
async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function promptModal(title, text, type = 'password') {
  return queued((res) => {
    const box = $('#modalBox');
    box.innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="field"><input id="pmIn" type="${type}" autocomplete="off"></div><div class="btns"><button class="btn primary" id="pmOk">OK</button><button class="btn" id="pmNo">Cancel</button></div>`;
    $('#modal').classList.remove('hidden'); setTimeout(() => $('#pmIn').focus(), 50);
    const done = (v) => { $('#modal').classList.add('hidden'); res(v); };
    $('#pmOk').onclick = () => done($('#pmIn').value); $('#pmNo').onclick = () => done(null);
    $('#pmIn').onkeydown = (e) => { if (e.key === 'Enter') done($('#pmIn').value); };
  });
}
async function askDev() {
  if (DEVSTATE.unlocked) return showDev();
  const pw = await promptModal('Developer tools', 'Enter the developer password.'); if (pw == null) return;
  if (await sha256(pw) === DEV.passwordHash) { DEVSTATE.unlocked = true; try { sessionStorage.setItem('unis-dev', '1'); } catch (e) { } showDev(); } else toast('That password is not right');
}
try { DEVSTATE.unlocked = sessionStorage.getItem('unis-dev') === '1'; } catch (e) { }
/* the name chip (top left)
   - one tap: customize your explorer
   - hold for DEV.holdToOpenMs, or tap 7 times quickly: developer tools
   Android's text selection and long-press menu are switched off on the chip
   (index.html CSS + contextmenu below) so they can't cancel the hold. */
(() => {
  const el = $('#mechip'); let tm = null, held = false, taps = 0, single = null, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(tm); tm = null; };
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => { held = false; x0 = e.clientX; y0 = e.clientY; stop(); tm = setTimeout(() => { tm = null; held = true; taps = 0; clearTimeout(single); askDev(); }, DEV.holdToOpenMs || 2500); });
  el.addEventListener('pointermove', (e) => { if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 24) stop(); });
  // pointercancel is ignored on purpose (a long press can fire it); a finger lifted anywhere ends the hold
  addEventListener('pointerup', stop, true); addEventListener('touchend', stop, true);
  el.addEventListener('click', () => {
    if (held) { held = false; return; }
    taps++; clearTimeout(single);
    if (taps >= 7) { taps = 0; askDev(); return; }
    single = setTimeout(() => { if (taps === 1 && S) OUT.openCustomize(); taps = 0; }, 420);   // wait a moment: more taps may follow
  });
})();
const devApi = {
  get S() { return S; }, G, toast, save: () => save(),
  addItem: (id, n = 1) => { if (ITEMS[id]) { S.items[id] = (S.items[id] || 0) + n; save(); } },
  spawn: (sid, o = {}) => { if (!SPECIES[sid]) return; if (MY.isMythic(sid)) MY.clear(); const w = { x: G.px + 50, y: G.py - 20, sid, lvl: o.level || avgLevel(), shiny: !!o.shiny, born: G.t, keep: true, land: landHere(G.px, G.py) || SPECIES[sid].land }; G.wild.push(w); MY.onSpawn(w, { dev: true }); if (!MY.isMythic(sid)) toast(`${SPECIES[sid].name} appeared next to you`); return w; },
  mythic: MY,
  forceShiny: (now = true) => { DEVSTATE.forceShiny = true; return now ? spawnWild(false) : false; },   // next wild spawn is shiny; spawns it close by now if it can
  amulets: AMU, line: LM, takeovers: TK,
  walkKm: (km) => addWalk(km * 1000), eggHours: (h) => { for (const i of S.incubators) if (i.t) i.t -= h * 3600e3; eggClock(); save(); }, giveEgg: (tier, land) => giveEgg(tier, land),
  unlockAllOutfits: () => OUT.devUnlockAll(), outfits: OUT,
  teleport: (lid) => { const L = LANDS[lid]; DEVSTATE.fakeLoc = true; DEVSTATE.teleported = true; G.tapPlaced = true; if (GPS.fix) gpsFix(GPS.fix); G.px = L.x; G.py = L.y + (lid === 'hub' ? 160 : 0); G.bx = G.px - 30; G.by = G.py + 20; G.route = null; updateModeChip(); toast(`Teleported to ${L.name}`); },
};
async function showDiag() {
  const gps = { 'GPS mode': gpsActive() ? (WORLD.on ? 'World GPS' + (WORLD.land ? ' (' + LANDS[WORLD.land].name + ')' : ' (park around me)') : 'park GPS') : 'explore', 'GPS last fix': GPS.fixAt ? Math.round((Date.now() - GPS.fixAt) / 1000) + ' s ago, about ' + Math.round(GPS.acc || 0) + ' m accurate' : 'none yet',
    'GPS error': GPS.err ? `${GPS.errName || ''} ${GPS.err}` : 'none', 'Distance to park': GPS.metres != null && !WORLD.on ? Math.round(GPS.metres) + ' m' : '-', 'Real map': (() => { const m = WM.stats(VIEWS.world?.cam); return WM.active ? `${m.frame} frame, ${m.tiles} tiles (${m.loading} loading, ${m.failed} failed), ${m.visibleDrawCalls} draws / ${Math.round(m.visibleTriangles / 1000)}k tris in view${WM.lastError ? ', last error: ' + WM.lastError : ''}` : 'off'; })(), 'AR+ checked at start': String(!!CC.xrOK), 'AR+ on-screen layer': VIEWS.catch?.overlayOk == null ? 'not tried yet' : String(VIEWS.catch.overlayOk), 'Last camera error': CC.camErr || 'none', 'Shader errors': Gfx.shaderErrors ? `${Gfx.shaderErrors} (${Gfx.lastShaderError || ''})` : 'none', ...EV.diagRows() };
  const body = openSheet('AR, camera and GPS check', '<p class="note">Checking...</p>');
  const rows = await DIAG.report(gps);
  body.innerHTML = `<p class="note">Take a screenshot of this to share what your phone can do.</p>
    <div class="diag">${rows.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>
    <h4>Recent events</h4><div class="diag">${DIAG.recent().map((l) => `<div>${esc(l)}</div>`).join('') || '<div>none yet</div>'}</div>
    <h4>Tests</h4><div class="btns"><button class="btn primary" id="tCam">Test camera</button><button class="btn" id="tXr">Test AR+</button><button class="btn" id="tGps">Test GPS</button><button class="btn" id="tBack">Back</button></div>
    <div id="tOut" class="note"></div><video id="tVid" playsinline muted autoplay class="hidden" style="width:100%;border-radius:12px;margin-top:8px"></video>`;
  const out = (t) => { body.querySelector('#tOut').textContent = t; };
  body.querySelector('#tBack').onclick = () => showDev();
  body.querySelector('#tCam').onclick = async () => {
    out('Opening the camera...');
    try { const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); const v = body.querySelector('#tVid'); v.srcObject = st; v.classList.remove('hidden'); await v.play().catch(() => {});
      setTimeout(() => { out(`Camera works: ${v.videoWidth}x${v.videoHeight} (${st.getVideoTracks()[0]?.label || 'camera'})`); DIAG.logEvent('test', 'camera ok ' + v.videoWidth + 'x' + v.videoHeight); }, 1200);
      setTimeout(() => { st.getTracks().forEach((t) => t.stop()); v.classList.add('hidden'); }, 6000);
    } catch (e) { out('Camera failed: ' + DIAG.errText(e)); DIAG.logEvent('test', 'camera ' + DIAG.errText(e)); }
  };
  body.querySelector('#tXr').onclick = async () => {
    if (!navigator.xr) { out('No WebXR in this browser, so AR+ is off. The plain camera AR still works.'); return; }
    out('Starting AR+... (Chrome may ask to use the camera)');
    try { const ses = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'] }); DIAG.logEvent('test', 'AR+ session ok'); await ses.end(); out('AR+ works on this phone.'); }
    catch (e) { out('AR+ failed: ' + DIAG.errText(e) + '. If it says NotSupportedError, install or update Google Play Services for AR from the Play Store.'); DIAG.logEvent('test', 'AR+ ' + DIAG.errText(e)); }
  };
  body.querySelector('#tGps').onclick = () => {
    out('Asking for your location...');
    if (!navigator.geolocation) { out('No GPS in this browser.'); return; }
    navigator.geolocation.getCurrentPosition((p) => { out(`GPS works: accurate to about ${Math.round(p.coords.accuracy)} m.`); DIAG.logEvent('test', 'GPS ok ' + Math.round(p.coords.accuracy) + ' m'); },
      (e) => { const n = ['', 'PERMISSION_DENIED', 'POSITION_UNAVAILABLE', 'TIMEOUT'][e.code] || 'ERROR'; out(`GPS failed: ${n} ${e.message || ''}`); DIAG.logEvent('test', 'GPS ' + n); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
}
function showDev() {
  const opts = LAND_ORDER.flatMap((l) => Object.values(SPECIES).filter((u) => u.land === l)).map((u) => `<option value="${u.id}">${esc(LANDS[u.land].name)}: ${esc(u.name)}${u.evo?.classic ? ' (first form)' : u.evo?.stage ? ` (stage ${u.evo.stage})` : ''} (${RARITY[u.rarity].label})</option>`).join('');   // base Unis + evolved forms
  const body = openSheet('Developer tools', `
    <div class="btns"><button class="btn ${DEVSTATE.fakeLoc ? '' : 'gold'}" id="dTapTop">${DEVSTATE.fakeLoc ? 'Back to live GPS' : 'Tap to walk'}</button><button class="btn" id="dCloseTop">Close</button></div>
    <h4>Map style (look only)</h4><div class="btns">${LAND_ORDER.map((l) => `<button class="btn" data-style="${l}">${esc(MAP_STYLES[l].name)}</button>`).join('')}<button class="btn" data-style="">My faction's</button></div>
    <h4>Switch my faction</h4><div class="btns">${LAND_ORDER.map((l) => `<button class="btn" data-fac="${l}">${esc(LANDS[l].faction)}</button>`).join('')}</div>
    <h4>Location</h4><p class="note">${gpsActive() ? 'Following GPS.' : DEVSTATE.fakeLoc ? 'Tap to walk is on: tap the map to move. The "My GPS" button at the top takes you back to live GPS.' : `GPS ${GPS.inPark ? 'in park' : 'away from the park'}${GPS.err ? ': ' + esc(GPS.err) : ''}.`}</p>
    <div class="btns">${LAND_ORDER.map((l) => `<button class="btn" data-tp="${l}">Go to ${esc(LANDS[l].name)}</button>`).join('')}<button class="btn" id="dGps">${DEVSTATE.fakeLoc ? 'Back to live GPS' : 'Tap to walk (dev)'}</button><button class="btn" id="dGpsOff">${GPS.on ? 'Pause GPS' : 'Resume GPS'}</button></div>
    <h4>World GPS (play anywhere)</h4><p class="note">${WORLD.on ? `On: real GPS works here, ${WORLD.land ? `on the real map around you in ${esc(LANDS[WORLD.land].name)}'s style, and everywhere counts as ${esc(LANDS[WORLD.land].name)}` : 'with the park laid out around the spot where you turned it on'}.` : WORLD_MAP.playAnywhere ? 'Off: away from the park, GPS plays on the real map with lands from the map data.' : 'Off: GPS only works at the park.'} Spawns, chests and egg walking follow your real steps.</p>
    <div class="btns"><button class="btn ${WORLD.on && !WORLD.land ? 'primary' : ''}" data-world="park">Park around me</button>${LAND_ORDER.map((l) => `<button class="btn ${WORLD.on && WORLD.land === l ? 'primary' : ''}" data-world="${l}">All ${esc(LANDS[l].name)}</button>`).join('')}${WORLD.on ? '<button class="btn" id="dWorldOff">Turn off</button>' : ''}</div>
    <h4>Pretend (spawns outside the park)</h4><p class="note">Test WORLD_MAP.outsideSpawns: time ${esc(DEVSTATE.pretend.time || 'real clock')}, place ${esc(DEVSTATE.pretend.near || 'real map')}.</p>
    <div class="btns"><button class="btn" data-pt="day">Day</button><button class="btn" data-pt="night">Night</button><button class="btn" data-pt="">Real clock</button><button class="btn" data-pn="water">Near water</button><button class="btn" data-pn="city">In a city</button><button class="btn" data-pn="none">Plain area</button><button class="btn" data-pn="">Real map</button></div>
    <h4>Ritual bosses</h4><p class="note">Raise a boss at a platform right now and fight it from anywhere. Only on this phone: it doesn't use the shared group.</p><div class="btns">${RAIDS.platforms.map((p) => `<button class="btn" data-rd="${p.id}">${esc(SPECIES[p.boss]?.name || p.boss)} (${esc(p.name)})</button>`).join('')}</div>
    <h4>Land leaders</h4><p class="note">Fight a leader from anywhere (no need to walk there), or set your badges.</p><div class="btns">${LEADERS.list.map((L) => `<button class="btn" data-ld="${L.id}">Fight ${esc(L.name)}</button>`).join('')}<button class="btn" id="dBadges">Give all badges</button><button class="btn" id="dBadgesOff">Clear badges</button></div>
    <h4>Checks</h4><div class="btns"><button class="btn gold" id="dDiag">AR, camera and GPS check</button><button class="btn gold" id="dPerm">Ask for camera and location again</button></div>
    <h4>Spawn a Uni</h4><div class="field"><select id="dUni" style="flex:1;min-height:46px;border-radius:12px;font-size:15px">${opts}</select></div>
    <div class="field"><input id="dLvl" type="number" min="1" max="100" value="${avgLevel()}" style="max-width:90px"><label style="display:flex;align-items:center;gap:6px"><input id="dShiny" type="checkbox"> Shiny</label></div>
    <div class="btns"><button class="btn primary" id="dSpawn">Spawn next to me</button><button class="btn" id="dBattle">Battle it now</button><button class="btn" id="dGive">Add to my collection</button></div>
    ${EV.devHtml()}
    <h4>Chests</h4><div class="btns">${LAND_ORDER.map((l) => `<button class="btn" data-chest="${l}">${esc(LANDS[l].chest.name)}</button>`).join('')}</div>
    <h4>Team and items</h4><div class="btns"><button class="btn" id="dItems">10 of every item</button><button class="btn" id="dLevel">Team +5 levels</button><button class="btn" id="dHeal">Heal team</button></div>
    <h4>Odds</h4><div class="field"><label>Shiny 1 in <input id="dOdds" type="number" min="1" value="${SHINY.odds}" style="width:90px"></label></div>
    <div class="field"><label>Spawn speed x <input id="dSpawnB" type="number" min="1" max="20" value="${DEVSTATE.spawnBoost}" style="width:70px"></label><label>Catch chance x <input id="dCatchB" type="number" min="1" max="20" value="${DEVSTATE.catchBoost}" style="width:70px"></label></div>
    <div class="btns"><button class="btn" id="dOddsSet">Apply odds</button><button class="btn" id="dFps">${DEVSTATE.fps ? 'Hide' : 'Show'} FPS</button></div>
    <h4>More tools</h4><div class="btns">${DEV_TOOLS.map((t, i) => `<button class="btn" data-tool="${i}">${esc(t.label)}</button>`).join('') || '<span class="note">Add tools in js/dev-tools.js</span>'}</div>
    <h4>Password</h4><div class="btns"><button class="btn" id="dPw">Make a new password</button><button class="btn" id="dLock">Lock dev tools</button></div>
    <h4>Danger</h4><div class="btns"><button class="btn danger" id="dReset">Erase save and restart</button></div>
    <div class="btns" style="margin-top:16px"><button class="btn primary" id="dCloseEnd">Close developer tools</button></div>`);
  const on = (sel, f) => body.querySelectorAll(sel).forEach((b) => b.onclick = () => f(b));
  on('[data-style]', async (b) => { DEVSTATE.style = b.dataset.style || null; toast('Redrawing the map...'); await buildMap(); toast(`Map style: ${MAP_STYLES[DEVSTATE.style || S.faction].name}`); });
  on('[data-fac]', async (b) => { S.faction = b.dataset.fac; DEVSTATE.style = null; save(); document.documentElement.style.setProperty('--fc', LANDS[S.faction].colour); await buildMap(); toast(`You're now ${LANDS[S.faction].faction}`); });
  on('[data-tp]', (b) => { devApi.teleport(b.dataset.tp); closeSheet(); updateLocHelp(); });
  on('[data-world]', (b) => { worldStart(b.dataset.world === 'park' ? null : b.dataset.world); toast(GPS.fix ? 'World GPS on' : 'World GPS on: waiting for your location'); showDev(); });
  on('#dWorldOff', () => { worldStop(); toast('World GPS off'); showDev(); });
  on('#dDiag', () => showDiag());
  on('#dPerm', () => checkPerms());
  body.querySelectorAll('[data-rd]').forEach((b) => b.onclick = async () => { const sp = RAID.spots().find((q) => q.id === b.dataset.rd); if (!sp) return; closeSheet(); const r = RAID.devRaid(sp); startRaid(sp, r, await RAID.join(r)); });
  body.querySelectorAll('[data-ld]').forEach((b) => b.onclick = () => { const p = LEAD.spots().find((q) => q.id === b.dataset.ld); if (p) { closeSheet(); startLeader(p, LEAD.makeTeam(p.L)); } });
  on('#dBadges', () => { LEAD.devBadges(true); toast('All leader badges given (dev)'); });
  on('#dBadgesOff', () => { LEAD.devBadges(false); toast('Leader badges cleared (dev)'); });
  on('[data-pt]', (b) => { DEVSTATE.pretend.time = b.dataset.pt || undefined; G.wild = G.wild.filter((w) => w.keep); toast('Spawns now follow: ' + (b.dataset.pt || 'the real clock')); showDev(); });
  on('[data-pn]', (b) => { DEVSTATE.pretend.near = b.dataset.pn || undefined; G.wild = G.wild.filter((w) => w.keep); toast('Spawns now follow: ' + (b.dataset.pn || 'the real map')); showDev(); });
  /* tap to walk: turning it on closes the panel straight away, so the next tap on the map walks (iPhone: no hunting for the close button) */
  const devTap = () => { closeSheet(); setTapWalk(!DEVSTATE.fakeLoc); if (!DEVSTATE.fakeLoc) toast('Back on live GPS', 1800); };
  on('#dGps', devTap); on('#dTapTop', devTap); on('#dCloseTop', closeSheet); on('#dCloseEnd', closeSheet);
  on('#dGpsOff', () => { GPS.on = !GPS.on; if (GPS.on) startGps(); else if (GPS.fix) gpsFix(GPS.fix); updateModeChip(); showDev(); });
  const pickU = () => ({ sid: body.querySelector('#dUni').value, lvl: clamp(+body.querySelector('#dLvl').value || 5, 1, 100), shiny: body.querySelector('#dShiny').checked });
  on('#dSpawn', () => { const p = pickU(); devApi.spawn(p.sid, { level: p.lvl, shiny: p.shiny }); });
  on('#dBattle', () => { const p = pickU(); const w = devApi.spawn(p.sid, { level: p.lvl, shiny: p.shiny }); closeSheet(); if (w) startBattle(w); });
  on('#dGive', () => { const p = pickU(); const u = adopt(makeUni(p.sid, p.lvl, p.shiny)); EVO.gained(S, u); save(); toast(`${SPECIES[p.sid].name} added`); });
  on('[data-chest]', (b) => { G.chests.push({ x: G.px + 40, y: G.py + 40, land: b.dataset.chest }); toast('Chest placed next to you'); });
  on('#dItems', () => { for (const k of Object.keys(ITEMS)) S.items[k] = (S.items[k] || 0) + 10; save(); toast('Added 10 of every item'); });
  on('#dLevel', () => { partyUnis().forEach((u) => { for (let i = 0; i < 5; i++) { u.lvl = Math.min(100, u.lvl + 1); for (const [l, m] of SPECIES[u.sid].learnset) if (l === u.lvl && !u.moves.includes(m) && u.moves.length < 4) u.moves.push(m); } u.hp = stats(u).hp; }); save(); toast('Team leveled up'); });
  on('#dHeal', () => { S.unis.forEach((u) => u.hp = stats(u).hp); save(); toast('Team healed'); });
  on('#dOddsSet', () => { SHINY.odds = Math.max(1, +body.querySelector('#dOdds').value || SHINY.odds); DEVSTATE.spawnBoost = clamp(+body.querySelector('#dSpawnB').value || 1, 1, 20); DEVSTATE.catchBoost = clamp(+body.querySelector('#dCatchB').value || 1, 1, 20); toast('Odds updated until you reload'); });
  on('#dFps', () => { DEVSTATE.fps = !DEVSTATE.fps; $('#fps').classList.toggle('hidden', !DEVSTATE.fps); showDev(); });
  EV.devWire(body, showDev);
  on('[data-tool]', (b) => { try { DEV_TOOLS[+b.dataset.tool].run(devApi); } catch (e) { toast('That tool failed: ' + e.message); } });
  on('#dPw', async () => { const pw = await promptModal('New developer password', 'Type the new password. You will get a code to paste into js/config.js.', 'text'); if (!pw) return; const h = await sha256(pw); await modal('Paste this into js/config.js', 'Replace passwordHash with this value, then upload the file to GitHub.', [{ label: 'Copy', value: 1, cls: 'primary' }], `<p style="word-break:break-all;font-family:monospace;font-size:13px">${h}</p>`); try { await navigator.clipboard.writeText(h); toast('Copied'); } catch (e) { } });
  on('#dLock', () => { DEVSTATE.unlocked = false; try { sessionStorage.removeItem('unis-dev'); } catch (e) { } closeSheet(); toast('Dev tools locked'); });
  on('#dReset', async () => { const ok = await modal('Erase everything?', 'This deletes your save on this phone and online.', [{ label: 'Erase', value: 1, cls: 'danger' }, { label: 'Cancel', value: 0 }]); if (!ok) return; try { localStorage.removeItem(SAVE_KEY); } catch (e) { } if (DB && UID) { try { await DB.doc(`saves/${UID}`).delete(); } catch (e) { } } location.reload(); });
}
/* dev frame readout: frames per second, the slowest frame and how many long frames (over 50 ms) in the last 2 s.
   Long frames over 100 ms are also written to the check log (dev tools > AR, camera and GPS check). */
function devFrame(dt) {
  if (dt > .1) DIAG.logEvent?.('slow frame', `${Math.round(dt * 1000)} ms · ${VIEW} · ${G.wild.length} Unis · ${G.chests.length} chests`);
  if (!DEVSTATE.fps) return;
  DEVSTATE.frames++; DEVSTATE.acc += dt; DEVSTATE.worst = Math.max(DEVSTATE.worst || 0, dt); if (dt > .05) DEVSTATE.long = (DEVSTATE.long || 0) + 1;
  if (DEVSTATE.acc > 2) { $('#fps').textContent = `${Math.round(DEVSTATE.frames / DEVSTATE.acc)} fps · worst ${Math.round(DEVSTATE.worst * 1000)} ms · ${DEVSTATE.long || 0} long`; DEVSTATE.frames = 0; DEVSTATE.acc = 0; DEVSTATE.worst = 0; DEVSTATE.long = 0; }
}

/* which music plays: the land you are in, or the battle you are in (SOUND.music in data.js) */
/* AR photo mode (js/photo.js): only from the map, never during a battle */
function openPhoto(u) {
  if (!GFX_OK) return toast('Photos need 3D graphics, which this phone has turned off.', 2400);
  if (B || VIEW !== 'map') return toast('Finish what you are doing first.', 1600);
  if (!partyUnis().length) return toast('Catch a Uni first!', 1600);
  PH.open(u);
}
/* the tutorial's friendly wild Uni (js/tutorial.js): a common one from your own land, right next to you */
function ensureTut(kind) {
  let w = G.wild.find((x) => x.tut === kind); if (w) return w;
  const T = TUTORIAL, U = GEO.unitsPerMetre, land = S.faction;
  const pool = UNIS.filter((u) => u.land === land && u.rarity === 'common' && !parkOnlyUni(u.id) && !S.unis.some((m) => m.sid === EVO.wildForm(u.id, T.wildLevel ?? 3))); if (!pool.length) return null;
  const sp = pool[EV.hash32(S.code + kind) % pool.length];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, d = (T.spawnMetres ?? 22) * U * (1 + (i % 4) * .15), x = G.px + Math.cos(a) * d, y = G.py + Math.sin(a) * d;
    if (G.real ? !WM.spotOk(x, y, land) : !parkWalkable(x, y)) continue;
    w = { x, y, sid: EVO.wildForm(sp.id, T.wildLevel ?? 3), lvl: T.wildLevel ?? 3, shiny: false, born: G.t, life: 1e9, land: (G.real ? null : landHere(x, y)) || land, keep: true, tut: kind };
    G.wild.push(w); return w;
  }
  return null;
}
function musicTick() {
  const inBattle = B && !B.over, land = (inBattle ? B.land : null) || G.land || null;
  AU.music(inBattle ? (B.raid ? 'raid' : B.boss ? 'leader' : 'battle') : (G.land || 'roam'), land);
}
function boot() {
  window.__epicBooted = true;
  document.addEventListener('pointerdown', () => AU.unlock(), { passive: true });   // phones only allow sound after a tap
  setInterval(musicTick, 700); setInterval(() => { if (S) TU.tick(); }, 500); setInterval(() => { if (S) QU.tick(); }, 2000); setInterval(() => { if (S) BB.tick(); }, 1500); setInterval(shareTapSpot, 2000); setInterval(() => { if (S) FAC.tick(); }, 2000); setInterval(() => { if (S) RANK.tick(); }, 2000); setInterval(() => { if (S) RW.tick(); }, 500); setInterval(() => { if (S) NW.tick(); }, 500); setInterval(() => { if (S) LM.tick(); }, 500);
  initGfx(); watchHud();   // keeps the map's top and bottom pieces from overlapping
  S = loadLocal();
  if (S) { $('#boot')?.remove(); startGame(); }
  else if (onlineConfigured()) {   // a new phone: sign in first (a returning player gets their online game back), then name + faction
    const m = $('#bootMsg'); if (m) m.textContent = 'Connecting...';
    Promise.race([GATE.p, sleep(8000)]).then(() => { $('#boot')?.remove(); if (!S) showOnboard(); });
  } else { $('#boot')?.remove(); showOnboard(); }
  connectDb().catch((e) => { console.warn('[online]', e?.code || e); GATE.open(); }); permsAtBoot();
  if (GFX_OK) { Gfx.loop(frame); CatchView.arSupported().then((ok) => { CC.xrOK = ok; }); } else requestAnimationFrame(frame);
}
boot();
}
