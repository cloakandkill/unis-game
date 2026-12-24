/* =====================================================================
   EPIC / UNIS — MYTHICALS                 (guide: docs/MYTHICALS.md)
   The five mythical Unis: spawning (park only, one at a time, cooldown,
   saved across reloads), their arrival banner + effect, the glow they
   wear on the map / in battle / when catching, the flee grace, going
   back to their spot when you run or lose, the dex section and the dev
   tools. All numbers live in data.js (RARITY.mythical, MYTHIC,
   MYTHICALS, MYTHIC_MOVES); game.js only calls the hooks below.

   Save data: S.mythic = { next: ms, cur: { sid, lvl, shiny, land, x, y, die } | null, seen: n }
     next : no new mythical before this time (MYTHIC.cooldownHours)
     cur  : the one on the map right now (it comes back after a reload)
   ===================================================================== */
import * as THREE from 'three';
import { MODEL_MANIFEST } from './model-manifest.js?v=20261224.1808';
import { UNI_LOOK, glowSprite, sparkTexture, ringMesh, textSprite } from './models.js?v=20261224.1808';

const M = () => (typeof MYTHIC !== 'undefined' ? MYTHIC : {});
const LIST = () => (typeof MYTHICALS !== 'undefined' ? MYTHICALS : []);
const R = () => (typeof RARITY !== 'undefined' ? RARITY : {});
let X = null;          // hooks from game.js (init)
let LIVE = null;       // the live wild-Uni object of the current mythical on the map
let FIGHT = null;      // { w } while a battle with a mythical is on
const rnd = (a, b) => a + Math.random() * (b - a);

/* ---------------------------------------------------------------- basics */
export function init(ctx) { X = ctx; ensureCss(); }
/* is this species (or species id, or Uni) a mythical? */
export function isMythic(x) {
  const sp = typeof x === 'string' ? X?.SPECIES?.[x] || LIST().find((m) => m.id === x) : x?.sid ? (X?.SPECIES?.[x.sid] || LIST().find((m) => m.id === x.sid)) : x;
  return !!sp && sp.rarity === 'mythical';
}
/* model size factor for a view ('map' | 'battle' | 'catch'): a species' own
   `scale`, else its rarity tier's. A number scales every view; an object
   gives one number per view. Any species or tier can use it. */
export function sizeOf(sp, view) {
  if (!sp) return 1;
  return tierSize(sp, view) * fitOf(sp, view) * (sp.evo?.classic ? classicSize(sp) : 1);
}
/* a classic first form is a bit shorter than its base Uni, whatever the two models measure (fit: tools/blender/fit_classics.mjs) */
function classicSize(sp) { return (EVOLUTIONS.classic?.size ?? 1) * Math.max(.6, Math.min(1, MODEL_MANIFEST[sp.id]?.fit ?? 1)); }
/* wide wings and long tails: a model that reaches farther than UNI_LOOK.fit allows is made a little smaller on that screen */
function fitOf(sp, view) {
  const F = UNI_LOOK.fit?.[view], m = MODEL_MANIFEST[sp.id]; if (!F || !m?.r || sp.model) return 1;
  return Math.max(F.min, Math.min(1, F.reach / m.r, F.wide / m.w));
}
function tierSize(sp, view) {
  const s = sp.scale ?? R()[sp.rarity]?.scale;
  if (typeof s === 'number') return s;
  return (s && s[view]) || 1;
}
/* breeding: mythicals never breed (game.js breedBlock) */
export function breedBlock(u) { return isMythic(u) ? 'Mythicals can\'t breed' : ''; }
/* events never make the mythical tier more common (RARITY.mythical.events = false) */
export function tierWeight(r, evTier) { const T = R()[r]; return (T?.weight || 0) * (T?.events === false ? 1 : evTier(r)); }

function state() { const S = X?.S?.(); if (!S) return null; if (!S.mythic || typeof S.mythic !== 'object') S.mythic = { next: 0, cur: null, seen: 0 }; return S.mythic; }
const onMap = () => (X?.G?.wild || []).filter((w) => isMythic(w.sid));
/* can a new mythical appear right now? */
export function canSpawn(now = Date.now()) {
  const st = state(); if (!st || !X) return false;
  if (M().parkOnly !== false && !X.inPark()) return false;
  if (FIGHT || st.cur) return false;
  if (onMap().length >= (M().maxOnMap ?? 1)) return false;
  return now >= (st.next || 0);
}
/* game.js spawnWild: the land's spawn pool, plus its mythical(s) when one may appear */
export function pool(land, base, noTiers = []) {
  if (noTiers.includes('mythical') || !canSpawn()) return base;
  const add = LIST().filter((m) => m.land === land);
  return add.length ? base.concat(add) : base;
}

/* ---------------------------------------------------------------- spawning */
/* called with every new wild Uni (game.js spawnWild / dev spawns). Mythicals
   get their long life, are saved, start the cooldown and announce themselves. */
export function onSpawn(w, opts = {}) {
  if (!w || !isMythic(w.sid)) return w;
  const st = state(), now = Date.now(), life = M().life || [900, 1200];
  w.keep = true; w.mythic = true; w.arrive = true;
  w.die = opts.die || now + rnd(life[0], life[1]) * 1000;
  if (st) {
    st.cur = { sid: w.sid, lvl: w.lvl, shiny: !!w.shiny, land: w.land, x: Math.round(w.x), y: Math.round(w.y), die: Math.round(w.die) };
    if (!opts.dev) st.next = now + (M().cooldownHours ?? 2) * 3600e3;
    st.seen = (st.seen || 0) + 1;
  }
  LIVE = w;
  arrival(w);
  X?.save?.();
  return w;
}
/* the banner, a buzz and a burst of light where it appeared */
export function arrival(w) {
  const sp = X?.SPECIES?.[w.sid]; if (!sp) return;
  banner(M().banner || 'A mythical Uni has appeared nearby!', sp);
  try { if (M().vibrate?.length) navigator.vibrate?.(M().vibrate); } catch (e) { /* no vibration */ }
  const V = X?.view?.(); if (!V) return;
  const [a, b] = sp.aura || ['#ffffff', '#ffe14a'];
  V.burstAt(w.x, w.y, a, 90); setTimeout(() => V.burstAt(w.x, w.y, b, 70), 350); setTimeout(() => V.burstAt(w.x, w.y, '#ffffff', 60), 800);
}
let bannerTimer = null;
function banner(text, sp) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('mythBanner');
  if (!el) { el = document.createElement('div'); el.id = 'mythBanner'; document.body.appendChild(el); }
  const [a, b] = sp?.aura || ['#ff4fd8', '#ffe14a'];
  el.style.setProperty('--ma', a); el.style.setProperty('--mb', b);
  el.innerHTML = `<span class="mbStar">✦</span><span><b>${text}</b><small>Look for the column of light</small></span><span class="mbStar">✦</span>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => el.classList.remove('show'), (M().bannerSeconds || 5) * 1000);
  X?.toast?.(text, 2600);
}

/* every frame from game.js update(): expiry, keeping the save in step, and
   putting the saved mythical back on the map after a reload / map switch */
let lastSync = 0;
export function tick(now = Date.now()) {
  const st = state(); if (!st || !X) return;
  const cur = st.cur;
  if (!cur) { LIVE = null; return; }
  if (!X.SPECIES[cur.sid] || cur.die <= now) {   // its time is up
    const was = LIVE && X.G.wild.includes(LIVE);
    if (LIVE) X.G.wild = X.G.wild.filter((w) => w !== LIVE);
    st.cur = null; LIVE = null; X.save?.();
    if (was && !FIGHT) { X.toast?.(`The mythical ${X.SPECIES[cur.sid]?.name || 'Uni'} has moved on...`, 2600); const V = X.view?.(); if (V) V.burstAt(cur.x, cur.y, '#ffffff', 50); }
    return;
  }
  if (FIGHT) return;
  if (LIVE && X.G.wild.includes(LIVE)) {
    if (now - lastSync > 3000) { lastSync = now; cur.x = Math.round(LIVE.x); cur.y = Math.round(LIVE.y); }
    return;
  }
  // not on the map (reload, back from the street map, the map was cleared): put it back where it was
  if (M().parkOnly !== false && !X.inPark()) return;
  const w = { x: cur.x, y: cur.y, sid: cur.sid, lvl: cur.lvl, shiny: !!cur.shiny, land: cur.land, born: X.G.t, life: 1e9, keep: true, mythic: true, die: cur.die };
  X.G.wild.push(w); LIVE = w;
}
/* remove the current mythical for good (dev "clear" tool) */
export function clear() { const st = state(); if (st) st.cur = null; if (LIVE && X) X.G.wild = X.G.wild.filter((w) => w !== LIVE); LIVE = null; FIGHT = null; X?.save?.(); }
/* dev: reset the cooldown */
export function resetCooldown() { const st = state(); if (st) st.next = 0; X?.save?.(); }
export const info = () => { const st = state(); return { cur: st?.cur || null, next: st?.next || 0, fighting: !!FIGHT, live: LIVE }; };

/* ---------------------------------------------------------------- battle hooks */
export function battleStart(w, B) {
  if (!w || !isMythic(w.sid)) return;
  FIGHT = { w, breakouts: 0 }; B.mythic = true;
}
export function introLine(B) { if (!B?.mythic) return ''; const sp = X.SPECIES[B.foe.sid]; return `It's the mythical ${sp.name}! Its power fills the air...`; }
/* flee chance after a breakout: none during the grace breakouts */
export function fleeAdjust(p, B) {
  if (!B?.mythic || !FIGHT) return p;
  FIGHT.breakouts++;
  return FIGHT.breakouts <= (M().fleeGrace ?? 2) ? 0 : p;
}
/* every battle end: caught, beaten or fled = gone; ran away / Fog Bomb / lost = back to its spot, healed */
export function battleEnd(B) {
  if (!FIGHT || !B?.mythic) { FIGHT = null; return; }
  const f = FIGHT; FIGHT = null;
  const st = state(), gone = !!B.foe.uid || B.foe.hp <= 0 || B.fled || !st?.cur || st.cur.die <= Date.now() || M().staysAfterRun === false;
  if (gone) { if (st) st.cur = null; LIVE = null; X.save?.(); return; }
  const w = f.w; w.walking = false; w.keep = true; w.arrive = false;
  if (!X.G.wild.includes(w)) X.G.wild.push(w);
  LIVE = w; st.cur.x = Math.round(w.x); st.cur.y = Math.round(w.y);
  X.save?.();
  setTimeout(() => X.toast?.(`The mythical ${X.SPECIES[w.sid].name} is still nearby, fully rested. Come back with a strong team!`, 3400), 400);
}

/* ---------------------------------------------------------------- dex */
export function dexHtml(S, rarityTag, ART, esc) {
  const L = LIST(); if (!L.length) return '';
  const got = L.filter((m) => S.caught?.[m.id]).length;
  return `<h4 class="mythH">✦ Mythicals · ${got}/${L.length} ✦</h4><p class="note">Five legends, one in each land. They appear very rarely, and only inside the park (Only at Epic).</p><div class="grid">${L.map((sp) => {
    const seen = S.seen?.[sp.id] || S.caught?.[sp.id];
    return `<button class="card mythCard ${seen ? '' : 'unseen'}" data-sid="${sp.id}" style="--ma:${(sp.aura || [])[0] || '#ff4fd8'}">${S.caught?.[sp.id] ? `<span class="cnt">×${S.caught[sp.id]}</span>` : ''}${ART.uni(sp, { shiny: !!S.shinies?.[sp.id] })}<div style="font-weight:600">${seen ? esc(sp.name) : '???'}</div>${rarityTag(sp)}</button>`;
  }).join('')}</div>`;
}

/* ---------------------------------------------------------------- 3D glow (scenes.js) */
/* an aura group for a mythical (or null): a ground ring, a soft glow, orbiting
   sparkles and a column of light; view 'map' | 'battle' | 'catch'.
   group.userData.tick(t) animates it, .arrive(t) plays the arrival beam. */
export function aura(sp, view) {
  if (!sp || sp.rarity !== 'mythical' || typeof document === 'undefined') return null;
  const [a, b] = sp.aura || ['#ff4fd8', '#ffe14a'], g = new THREE.Group(); g.name = 'mythicAura';
  const glow = glowSprite(a, view === 'map' ? 5.5 : 4.5); glow.position.y = 1.5; glow.material.opacity = .45; g.add(glow);
  const ring = ringMesh(a, 1.7, .12); ring.material.opacity = .85; g.add(ring);
  const ring2 = ringMesh(b, 2.05, .05); ring2.material.opacity = .6; g.add(ring2);
  const motes = [];
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: i % 2 ? b : a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(.5, .5, 1); g.add(s); motes.push(s);
  }
  let beam = null;
  if (view === 'map') {   // a soft column of light, so you can spot it from across the land
    const geo = new THREE.CylinderGeometry(.55, 1.1, 1, 20, 1, true); geo.translate(0, .5, 0);
    beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: a, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.scale.set(1, 14, 1); g.add(beam);
  }
  let arriveAt = -99;
  g.userData.arrive = (t) => { arriveAt = t; };
  g.userData.tick = (t) => {
    const k = Math.max(0, 1 - (t - arriveAt) / 4.5);   // 1 right after it appears, fading to 0
    glow.material.opacity = .38 + Math.sin(t * 2.2) * .1 + k * .5;
    ring.rotation.z = t * .6; ring2.rotation.z = -t * .4; ring.scale.setScalar(1 + Math.sin(t * 2) * .04 + k * .6);
    motes.forEach((s, i) => { const an = t * (1.1 + i * .07) + i * 0.9, r = 1.5 + Math.sin(t * 1.7 + i) * .25; s.position.set(Math.cos(an) * r, .4 + ((t * .5 + i * .37) % 1) * 2.6, Math.sin(an) * r); const q = .3 + Math.sin(t * 5 + i) * .12; s.scale.set(q, q, 1); });
    if (beam) { beam.material.opacity = .12 + Math.sin(t * 1.6) * .04 + k * .5; beam.scale.set(1 + k * 1.2, 14 + k * 26, 1 + k * 1.2); }
  };
  g.userData.tick(0);
  return g;
}

/* ---------------------------------------------------------------- dev */
/* spawn this land's (or a random) mythical next to the player, ignoring the cooldown */
export function devSpawn(api, land) {
  const L = LIST(); if (!L.length) return null;
  const here = land || X?.landHere?.() || null;
  const sp = L.find((m) => m.land === here) || L[Math.floor(Math.random() * L.length)];
  clear();
  const w = api.spawn(sp.id, { level: Math.max(5, (X?.avgLevel?.() || 10) + (R().mythical?.lvlBump || 0) - 2) });
  return w;
}

/* ---------------------------------------------------------------- styles */
function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('mythCss')) return;
  const st = document.createElement('style'); st.id = 'mythCss';
  st.textContent = `#mythBanner{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 58px);transform:translate(-50%,-30px) scale(.9);z-index:60;display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:18px;
  background:linear-gradient(120deg,rgba(30,14,48,.94),rgba(60,24,80,.94));color:#fff;border:2px solid var(--ma,#ff4fd8);box-shadow:0 0 0 3px rgba(255,255,255,.15),0 0 28px var(--ma,#ff4fd8);opacity:0;pointer-events:none;transition:opacity .35s,transform .45s cubic-bezier(.2,1.6,.4,1);max-width:92vw;text-align:center}
#mythBanner.show{opacity:1;transform:translate(-50%,0) scale(1)}
#mythBanner b{display:block;font-size:16px;letter-spacing:.2px}#mythBanner small{display:block;font-size:12px;opacity:.85}
#mythBanner .mbStar{font-size:22px;color:var(--mb,#ffe14a);text-shadow:0 0 10px var(--mb,#ffe14a);animation:mbSpin 2.4s linear infinite}
@keyframes mbSpin{to{transform:rotate(360deg)}}
.rar[data-r="mythical"]{background:linear-gradient(90deg,#ff4fd8,#ffb84a,#7fd8ff,#ff4fd8);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent!important;font-weight:800;animation:mythShine 3s linear infinite}
@keyframes mythShine{to{background-position:200% 0}}
.mythH{background:linear-gradient(90deg,#ff4fd8,#ffb84a,#7fd8ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.card.mythCard{box-shadow:0 0 0 2px var(--ma,#ff4fd8) inset,0 0 14px color-mix(in srgb,var(--ma,#ff4fd8) 45%,transparent)}
.card.mythCard.unseen svg{filter:brightness(0) opacity(.55)}`;
  document.head.appendChild(st);
}
