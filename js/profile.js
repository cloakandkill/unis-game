/* =====================================================================
   Uni-mons: FRIEND PROFILES                               (guide: docs/PROFILES.md)
   The page you see when you tap a friend. js/social.js hands over the
   facts (view), this file draws the page and the 3D picture on top.
   Settings, order and words: js/profile-data.js. Preview: profile.html.

     page(v)            the page as HTML
     mount(host, v)     puts the 3D picture in place (keeps it when the page is drawn again)
     covers()           true while the 3D runs: the map behind the sheet takes a break (js/game.js)
     packBuddy, readBuddy   the buddy part of a player card
   The 3D stops as soon as the page is gone, and gives its memory back a few seconds later.
   ===================================================================== */
import * as THREE from 'three';
import { PROFILE as D } from './profile-data.js?v=20261225.0651';
import { playerModel, uniModel, playAnim, blobShadow, disposeTree } from './models.js?v=20261225.0651';
import { sizeOf, aura } from './mythic.js?v=20261225.0651';
import { sceneSettings } from './battle-scenes.js?v=20261225.0651';
import { SCENE_SETTINGS } from './battle-scenes-data.js?v=20261225.0651';
import * as OUT from './outfits.js?v=20261225.0651';
import * as EVO from './evolve.js?v=20261225.0651';
import * as BB from './buddy.js?v=20261225.0651';
import * as FAC from './factions.js?v=20261225.0651';
import * as RANK from './ranked.js?v=20261225.0651';
import * as AU from './audio.js?v=20261225.0651';

const W = D.words, T = D.stage;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (n) => Number(n || 0).toLocaleString('en-US');
const count = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : null);
const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);   // cards come from other phones: only names we really have
let SP = null; const SPECIES = () => SP || (SP = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u])));
const say = (k, v) => String(W[k] || '').replace(/\{(\w+)\}/g, (m, x) => (x === 'name' ? v.name : x === 'buddy' ? v.buddy?.name || '' : v[x] ?? m));

/* =============================== the buddy on a player card ===============================
   firestore.rules allow four things in `buddy`: sid, shiny, lvl and one more. That one holds the extras
   { h: hearts, p: Uni Power, t: its own types (only when they differ), r: the player's faction rank }.
   A classic already uses the fourth place for its mark (cl, see js/evolve.js), so there the extras ARE the mark:
   older versions only look whether cl is there at all. */
export function packBuddy(b, more = {}) {
  if (!b) return null; const o = EVO.pack({ sid: b.sid, shiny: !!b.shiny, lvl: b.lvl }), x = { h: count(b.bond) || 0, p: count(more.power) || 0 };
  if (Array.isArray(b.types) && b.types.length) x.t = b.types.slice(0, 2); if (more.rank > 1) x.r = more.rank; if (o.cl) o.cl = x; else o.x = x; return o;
}
/* anything on a card can be missing or odd (an older version, a changed game): only what makes sense is used */
export function readBuddy(b) {
  if (!b || typeof b !== 'object' || typeof b.sid !== 'string') return null; const sid = EVO.sidOf(b), sp = own(SPECIES(), sid), x = [b.x, b.cl].find((o) => o && typeof o === 'object'), lvl = clamp(count(b.lvl) || 1, 1, 100); if (!sp) return { unknown: true };
  const t = Array.isArray(x?.t) ? x.t.filter((k) => own(TYPES, k)).slice(0, 2) : []; return { sid, sp, lvl, shiny: !!b.shiny, name: sp.name, more: !!x, bond: x ? clamp(count(x.h) || 0, 0, 99999) : null, power: x && count(x.p) ? Math.min(count(x.p), 999999) : null, types: t.length ? t : sp.types, rank: x ? count(x.r) || 1 : null };
}

/* =============================== the page =============================== */
const hearts = (lv) => `<span class="pfHs" role="img" aria-label="${esc(lv.name)}">${[1, 2, 3, 4].map((i) => BB.heart(i <= lv.hearts ? 'on' : '')).join('')}</span>`;
const btn = (what, fid, icon, label, cls = '', off = false) => `<button type="button" class="pfAct ${cls}" data-${what}="${esc(fid)}" ${off ? 'disabled' : ''}><span aria-hidden="true">${icon}</span>${esc(label)}</button>`;
/* what each stat tile shows; null = nothing to show, so the tile stays away */
const VALUE = {
  level: (v) => count(v.p?.level), caught: (v) => count(v.p?.caught), dex: (v) => { const n = count(v.p?.dex); return n == null ? null : `${num(n)}<small>/${num(EVO.dexLands().reduce((a, L) => a + L.lines.flat().length + L.singles.length, 0))}</small>`; },
  pvp: (v) => count(v.p?.pvp), points: (v) => count(v.score?.t), ranked: (v) => (v.ranked ? { html: RANK.badge(rankedPoints(v), 44), text: RANK.rankName(rankedPoints(v)) } : null),
  rankedWins: (v) => (v.ranked && Math.floor(v.ranked.wk / 1e5) === FAC.weekNo() ? count(v.ranked.w) : null), vs: (v) => (v.friends ? `${v.rec.w}<small> : </small>${v.rec.l}` : null),
};
const rankedPoints = (v) => { try { return clamp(Math.floor(RANK.pointsNow(v.ranked)) || 0, 0, 99999); } catch (e) { return 0; } };
/* their rank in their faction: never higher than the points on the leaderboard allow */
function rankOf(v) { const r = v.buddy?.rank; if (!r || !v.score) return null; return Math.min(r, FAC.rankAt(count(v.score.t) || 0)); }

const PART = {
  stage: (v) => `<div class="pfStage" style="--h:${stageHeight()}px;--pc:${esc(v.colour)};${backdrop(v.land)}" data-stage="1"><div class="pfBack"></div><div class="pfHost" aria-label="${esc(v.name)}${v.buddy?.sp ? ' and ' + esc(v.buddy.name) : ''}"></div>
      <button type="button" class="pfBackBtn" data-back="1">‹ ${esc(W.back)}</button>${v.near ? '<b class="socNear pfNear">Nearby</b>' : ''}<span class="pfHint">${esc(W.turn)}</span>
      ${T.views.length > 1 && v.buddy?.sp ? `<div class="pfViews" role="group">${T.views.map((k) => `<button type="button" data-view="${k}" aria-pressed="${k === VIEW}">${esc(say(k, v))}</button>`).join('')}</div>` : ''}</div>`,
  name: (v) => {
    const L = LANDS[v.land], r = rankOf(v);
    return `<div class="pfName"><h3>${v.on ? '<i class="pfOn" title="Online recently"></i>' : ''}${esc(v.name)}</h3>${L ? `<div class="pfFac">${FAC.emblem(v.land, 30)}<b>${esc(r ? FAC.rankName(v.land, r) : L.faction)}</b>${r ? `<small>${esc(L.faction)} rank ${r}</small>` : ''}</div>` : ''}<div class="sub">${v.code ? `#${esc(v.code)}` : ''}${v.seen ? ` · ${esc(v.seen)}` : ''}</div></div>`;
  },
  actions: (v) => (v.friends ? `<div class="pfActs">${btn('chat', v.fid, '💬', W.chat, 'chat')}${btn('battle', v.fid, '⚔️', W.battle, 'battle')}${btn('trade', v.fid, '🔄', W.trade, 'trade')}${btn('gift', v.fid, '🎁', v.giftSent ? W.giftSent : W.gift, 'gift', !v.canGift)}</div>${v.giftWaiting ? `<button type="button" class="btn gold pfWide" data-opengift="${esc(v.fid)}">${esc(W.openGift)}</button>` : ''}` : `<p class="note">${esc(W.waiting)}</p>`),
  buddy: (v) => {
    const b = v.buddy; if (!v.p) return ''; if (!b) return `<div class="pfCard"><p class="note">${esc(say('noBuddy', v))}</p></div>`; if (b.unknown) return `<div class="pfCard"><p class="note">${esc(say('unknownBuddy', v))}</p></div>`;
    const st = v.statsOf({ sid: b.sid, lvl: b.lvl }), most = Math.max(...D.buddyStats.map(([k]) => st[k]), 1), P = b.bond != null && (typeof BUDDY === 'undefined' || BUDDY.on !== false) ? BB.progress({ bond: b.bond }) : null, R = RARITY[b.sp.rarity];
    return `<div class="pfCard pfBud" style="--pc:${esc(R.colour)}"><h4>${esc(say('buddyTitle', v))}</h4><div class="pfBudTop"><div class="pfPic">${ART.uni(b.sp, { shiny: b.shiny })}</div><div class="pfBudInfo"><b>${esc(b.name)}${b.shiny ? ART.shinyBadge(18) : ''}</b><div><span class="pfLv">Lv ${b.lvl}</span>${b.power ? `<span class="ubPow" title="Uni Power">⚡${num(b.power)}</span>` : ''}</div>
        <div>${b.types.map((t) => `<span class="tag" style="background:${TYPES[t].colour}">${esc(TYPES[t].label)}</span>`).join(' ')} <span class="rar" style="color:${R.colour}">${esc(R.label)}</span></div></div></div>
      ${P ? `<div class="pfBond">${BB.heartRow({ bond: b.bond })}<b>${esc(say('bond', { ...v, level: P.name }))}</b></div>` : ''}<div class="pfBars">${D.buddyStats.map(([k, label, c]) => `<div><span>${esc(label)}</span><u><i style="width:${Math.round(st[k] / most * 100)}%;background:${c}"></i></u><b>${st[k]}</b></div>`).join('')}</div>${b.more ? '' : `<p class="note">${esc(say('oldCard', v))}</p>`}</div>`;
  },
  friendship: (v) => {
    if (!v.friends) return ''; const lv = v.lv, k = lv.perks || {};
    return `<div class="pfCard pfTies" style="--pc:${esc(lv.colour)}"><h4>${esc(say('friendTitle', v))}</h4><div class="pfTie">${hearts(lv)}<b>${esc(lv.name)}</b></div><div class="bar"><i style="width:${Math.round(lv.frac * 100)}%;background:${esc(lv.colour)}"></i></div>
      <div class="sub">${lv.next ? esc(say('toNext', { ...v, n: num(lv.next.pts - v.pts), next: lv.next.name })) : esc(W.top)}${v.since ? ` · ${esc(say('since', { ...v, date: new Date(v.since).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) }))}` : ''}</div>
      <div class="sub">${esc(say('perks', { ...v, cost: v.cost, xp: Math.round((k.battleXp || 0) * 100), stickers: v.stickers }))}${k.giftBonus ? esc(say('perkGift', { ...v, n: k.giftBonus })) : ''}</div>${lv.next ? `<div class="sub">${esc(W.how)}</div>` : ''}</div>`;
  },
  stats: (v) => {
    const l = D.stats.map((s) => { let x = null; try { x = VALUE[s.id]?.(v) ?? null; } catch (e) { x = null; } if (x == null) return ''; return `<div class="pfTile"><span aria-hidden="true">${x.html || esc(s.icon)}</span><b>${typeof x === 'number' ? num(x) : x.text ? esc(x.text) : x}</b><small>${esc(s.label.replace('{name}', v.name))}</small></div>`; }).join('');
    return l ? `<div class="pfCard"><h4>${esc(W.statsTitle)}</h4><div class="pfTiles">${l}</div></div>` : '';
  },
  manage: (v) => `<div class="btns pfManage">${v.friends ? `<button class="btn" data-remove="${esc(v.fid)}">${esc(W.remove)}</button>` : `<button class="btn" data-cancel="${esc(v.fid)}">${esc(W.cancel)}</button>`}<button class="btn danger" data-block="${esc(v.fid)}">${esc(W.block)}</button></div>`,
};
export function page(v) { css(); return `<div class="pf" style="--pc:${esc(v.colour)}">${D.parts.map((k) => PART[k]?.(v) || '').join('')}</div>`; }
const stageHeight = () => { const [a, k, b] = T.height; return Math.round(clamp((typeof innerHeight !== 'undefined' ? innerHeight : 700) * k, a, b)); };
function backdrop(land) {
  const s = T.scenery && LANDS[land] ? sceneSettings(land) : null, L = LANDS[land], sky = s?.sky, a = sky?.top || L?.battleBg?.[0] || '#5a6a8a', b = sky?.horizon || L?.battleBg?.[1] || '#c8d0dc';
  return `--sky:linear-gradient(${a},${b} 62%);${s?.pictures?.catch ? `--pic:url(${SCENE_SETTINGS.folder}${s.pictures.catch}.webp);--glow:url(${SCENE_SETTINGS.folder}${s.pictures.catch}_glow.webp);` : ''}`;
}

/* =============================== the 3D picture =============================== */
let P = null, VIEW = 'both', put = 0, lastMap = 0;
const slot = () => ({ root: new THREE.Group(), turn: new THREE.Group(), model: null, w: 1, h: 2.5, yaw: 0, hop: 1, ready: false });
function make() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(window.devicePixelRatio || 1, T.maxPixels)); r.outputColorSpace = THREE.SRGBColorSpace; r.domElement.className = 'pfCanvas';
  const L = T.light, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 200), sun = new THREE.DirectionalLight(0xffffff, L.sun), rim = new THREE.DirectionalLight(0xdfe8ff, L.rim); sun.position.set(...L.from); rim.position.set(-4, 4, -5); scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.soft), sun, rim);
  return { r, scene, cam, key: '', player: null, buddy: null, at: null, t: 0, run: 0, slow: 0, frames: 0 };
}
function clear(me) { for (const k of ['player', 'buddy']) if (me[k]) { me.scene.remove(me[k].root); disposeTree(me[k].root); me[k] = null; } }
/* who stands there. Exported so that pictures of it can be made without a browser window */
export function cast(me, v) {
  clear(me); const add = (k, model, size, more) => { const s = me[k] = slot(); s.model = model; s.scale = size; s.turn.add(model); if (more) { s.aura = more; s.turn.add(more); } s.shadow = blobShadow(1); s.root.add(s.turn, s.shadow); s.root.visible = false; s.born = me.t; me.scene.add(s.root); };
  add('player', playerModel(v.colour, OUT.cleanLook(v.look || {})), 1);
  if (v.buddy?.sp) add('buddy', uniModel(v.buddy.sp, { shiny: v.buddy.shiny }), sizeOf(v.buddy.sp, 'catch') * T.buddySize, aura(v.buddy.sp, 'catch'));
}
const box = new THREE.Box3();
/* a model is measured once its file is here: how wide and tall it really is, whatever the Uni */
function measure(s, k) {
  s.turn.rotation.y = 0; s.turn.scale.setScalar(1); s.root.position.set(0, 0, 0); s.root.scale.setScalar(1); s.root.updateMatrixWorld(true); box.setFromObject(s.model, true); if (box.isEmpty()) return;
  let h = Math.max(.3, box.max.y - Math.min(0, box.min.y)), size = s.scale; if (k === 'buddy') size = clamp(h * size, T.smallest, T.tallest) / h;
  s.low = Math.min(0, box.min.y) * size; s.h = h * size; s.w = clamp(Math.max(-box.min.x, box.max.x) * size, .35, k === 'player' ? 1.4 : 2.6); s.deep = Math.max(-box.min.z, box.max.z) * size; s.turn.scale.setScalar(size); s.shadow.scale.setScalar(clamp(s.w * .8, .4, 1.7)); s.ready = true; s.root.visible = true; s.hop = 0;
}
function place(me) {
  const a = me.player, b = me.buddy; if (!b) { a.x = 0; return; } const all = 2 * a.w + 2 * b.w + T.gap; a.x = -all / 2 + a.w; b.x = all / 2 - b.w;
}
/* where the camera wants to be for a view: [x, half the height it sees, y, distance] */
export function shot(me, view, aspect) {
  const a = me.player, b = me.buddy?.ready ? me.buddy : null, one = view === 'player' || !b ? a : view === 'buddy' ? b : null, w = one ? one.w * 2 : 2 * a.w + 2 * b.w + T.gap, h = one ? one.h : Math.max(a.h, b.h), see = Math.max(h / (1 - T.ground - T.air), w / T.margin / Math.max(.2, aspect));
  return { x: one ? (b ? one.x : 0) : 0, y: see * (.5 - T.ground), d: see / 2 / Math.tan(me.cam.fov * Math.PI / 360) + (one || b || a).deep * .4 };
}
export function step(me, dt, w, h) {
  me.t += dt; let fresh = false;
  for (const k of ['player', 'buddy']) { const s = me[k]; if (s && !s.ready && (s.model.userData.gl || me.t - s.born > 2.5)) { measure(s, k); fresh = true; } }
  if (!me.player?.ready) return false; if (fresh || me.player.x === undefined) place(me);
  for (const k of ['player', 'buddy']) {
    const s = me[k]; if (!s?.ready) continue; s.hop = Math.min(1, s.hop + dt * 1.9); const j = Math.sin(Math.PI * s.hop), home = k === 'player' ? T.face : -T.face; s.x ??= 0;
    const aside = VIEW !== 'both' && VIEW !== k && me.buddy?.ready ? (k === 'player' ? -3.5 : 3.5) : 0; s.root.position.x += (s.x + aside - s.root.position.x) * (fresh ? 1 : Math.min(1, dt * 8)); s.turn.position.y = -s.low + (k === 'buddy' ? j * .35 : 0); s.turn.rotation.y = (me.buddy ? home : 0) + s.yaw; s.shadow.position.y = .01; s.aura?.userData.tick?.(me.t);
  }
  me.cam.aspect = w / Math.max(1, h); const to = shot(me, VIEW, me.cam.aspect), q = me.at ? 1 - Math.exp(-dt * 7) : 1; me.at = me.at || { ...to }; for (const k in to) me.at[k] += (to[k] - me.at[k]) * q;
  me.cam.position.set(me.at.x, me.at.y + me.at.d * .05, me.at.d); me.cam.lookAt(me.at.x, me.at.y, 0); me.cam.updateProjectionMatrix(); return true;
}
/* a tap: the explorer waves, the buddy hops and calls */
function hello(k) { const s = P?.[k]; if (!s?.ready) return; const l = T.tap[k] || []; if (l.length) playAnim(s.model, l[Math.floor(Math.random() * l.length)], { once: true, then: 'Idle' }); if (k === 'buddy') { s.hop = 0; try { AU.cry(P.sid); } catch (e) { /* no sound */ } } else try { AU.sfx('tap'); } catch (e) { /* no sound */ } }
function touch(host, me) {
  let g = null; const who = (x) => { const b = me.buddy; if (!b?.ready || VIEW === 'player') return 'player'; if (VIEW === 'buddy') return 'buddy'; const r = host.getBoundingClientRect(), v = new THREE.Vector3((me.player.x + me.player.w + b.x - b.w) / 2, 0, 0).project(me.cam); return (x - r.left) / r.width * 2 - 1 > v.x ? 'buddy' : 'player'; };
  host.onpointerdown = (e) => { if (g && e.isPrimary !== true) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, len: 0, at: performance.now(), who: who(e.clientX) }; try { host.setPointerCapture?.(e.pointerId); } catch (x) { /* the finger is already gone */ } };
  host.onpointermove = (e) => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; g.len += Math.hypot(dx, e.clientY - g.y); g.x = e.clientX; g.y = e.clientY; const s = me[g.who]; if (s && g.len > 5) { s.yaw += dx * T.turnSpeed; me.hinted = true; host.parentNode?.querySelector('.pfHint')?.classList.add('off'); } };
  host.onpointerup = (e) => { if (!g || e.pointerId !== g.id) return; const p = g; g = null; if (p.len < 12 && performance.now() - p.at < 500) hello(p.who); };
  host.onpointercancel = (e) => { if (g && e.pointerId === g.id) g = null; }; host.oncontextmenu = (e) => e.preventDefault();
}
function flat(host, v) { host.dataset.flat = 1; host.innerHTML = `<div class="pfFlat">${OUT.avatarSvg(v.look || {}, v.colour, 150)}${v.buddy?.sp ? `<span>${ART.uni(v.buddy.sp, { shiny: v.buddy.shiny })}</span>` : ''}</div>`; host.parentNode.querySelectorAll('.pfViews,.pfHint').forEach((x) => x.remove()); }
const visible = (el) => el.isConnected && !document.getElementById('sheet')?.classList.contains('hidden');
/* called after every drawing of the page; the same friend keeps the same picture */
export function mount(root, v) {
  const st = root.querySelector('[data-stage]'), host = st?.querySelector('.pfHost'); if (!host) return; const key = JSON.stringify([v.fid, v.look, v.colour, v.buddy?.sid, v.buddy?.shiny]); if (P?.fid !== v.fid) VIEW = 'both';
  st.querySelectorAll('[data-view]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.view === VIEW); b.onclick = (e) => { e.stopPropagation(); VIEW = b.dataset.view; st.dataset.look = VIEW; st.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; }); st.dataset.look = VIEW;
  clearTimeout(put); if (!v.p) return;                                    // their card is still on its way
  if (!T.on) return flat(host, v); if (!P) try { P = make(); } catch (e) { P = null; return flat(host, v); }
  const me = P; if (me.key !== key) { cast(me, v); me.at = null; me.key = key; me.fid = v.fid; me.sid = v.buddy?.sid; } else if (me.at) st.classList.add('in'); if (me.hinted) st.querySelector('.pfHint')?.classList.add('off'); host.prepend(me.r.domElement); touch(host, me); const run = ++me.run; let last = performance.now(), w = 0, h = 0;
  const loop = (now) => {
    if (P !== me || me.run !== run) return; if (!visible(host)) { put = setTimeout(leave, 4000); return; }
    requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now; if (document.hidden) return;
    if (host.clientWidth !== w || host.clientHeight !== h) { w = host.clientWidth; h = host.clientHeight; me.r.setSize(w, h, false); }
    if (++me.frames > 20 && raw < .5) { me.slow += ((raw > .03 ? 1 : 0) - me.slow) * .03; if (me.slow > .7 && me.r.getPixelRatio() > 1) { me.r.setPixelRatio(1); me.r.setSize(w, h, false); me.slow = 0; } }   // a slow phone gets a softer picture
    if (step(me, dt, w, h)) { me.r.render(me.scene, me.cam); st.classList.add('in'); }
  };
  requestAnimationFrame(loop);
}
export function leave() { clearTimeout(put); if (!P) return; const me = P; P = null; clear(me); me.r.dispose(); me.r.forceContextLoss?.(); me.r.domElement.remove(); }
/* the map behind the page only needs a picture now and then (once a second, in case the phone was turned) */
export function covers(now = performance.now()) { if (!P || !P.r.domElement.isConnected || !visible(P.r.domElement)) return false; if (now - lastMap > 1000) { lastMap = now; return false; } return true; }
export const keepMinutes = D.keepMinutes;
export const _test = { get P() { return P; }, get VIEW() { return VIEW; }, set VIEW(x) { VIEW = x; }, make, hello, touch };

/* =============================== styles =============================== */
function css() {
  if (typeof document === 'undefined' || document.getElementById('pfCss')) return; const st = document.createElement('style'); st.id = 'pfCss';
  st.textContent = `.pf{display:flex;flex-direction:column;gap:10px}.pfStage{position:relative;height:var(--h);margin:-10px -16px 0;overflow:hidden;background:var(--sky);border-bottom:3px solid var(--line);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.pfBack{position:absolute;left:50%;top:${(1 - T.ground) * 100}%;width:max(100%,calc(var(--h)*${1.25 * T.scenerySize}));aspect-ratio:5/4;background:var(--glow,none) center/100% 100% no-repeat,var(--pic,none) center/100% 100% no-repeat,var(--sky);background-blend-mode:screen,normal;transform:translate(-50%,-${T.circle * 100}%);transform-origin:50% ${T.circle * 100}%;transition:scale .5s ease-out}.pfStage:not([data-look=both]) .pfBack{scale:${T.closer}}
.pfHost{position:absolute;inset:0;touch-action:pan-y;cursor:grab}.pfCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .3s}.pfStage.in .pfCanvas{opacity:1}
.pfBackBtn{position:absolute;left:10px;top:10px;min-height:40px;padding:4px 14px 4px 10px;border-radius:20px;border:2.5px solid var(--line);background:var(--panel);color:var(--txt);font:inherit;font-weight:700;box-shadow:0 3px 0 var(--line)}.pfNear{position:absolute;right:12px;top:14px}
.pfHint{position:absolute;right:10px;top:12px;max-width:52%;font-size:12px;font-weight:600;color:#fff;background:rgba(20,14,30,.55);border-radius:12px;padding:3px 9px;pointer-events:none;transition:opacity .4s}.pfHint.off{opacity:0}.pfNear+.pfHint{top:44px}
.pfViews{position:absolute;left:50%;bottom:9px;transform:translateX(-50%);display:flex;gap:4px;max-width:calc(100% - 20px);padding:3px;border-radius:20px;background:rgba(20,14,30,.55)}.pfViews button{min-height:34px;padding:2px 13px;border-radius:17px;border:2px solid transparent;background:none;color:#fff;font:inherit;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.pfViews button[aria-pressed=true]{background:#ffd84a;border-color:#1e1a24;color:#1e1a24}
.pfFlat{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;gap:6px;padding-bottom:26px}.pfFlat span{width:110px;height:110px}.pfFlat span>*{width:100%;height:100%}
.pfName{text-align:center;display:flex;flex-direction:column;align-items:center;gap:3px}.pfName h3{margin:0;font-size:26px;line-height:1.1;overflow-wrap:anywhere}.pfOn{display:inline-block;width:14px;height:14px;border-radius:50%;background:#3fc85a;border:2.5px solid var(--line);margin-right:7px;vertical-align:3px}
.pfFac{display:inline-grid;grid-template-columns:auto auto;align-items:center;column-gap:8px;text-align:left;line-height:1.15;padding:3px 13px 3px 4px;border-radius:22px;border:2.5px solid var(--line);background:color-mix(in srgb,var(--pc) 32%,var(--panel));font-size:15px}.pfFac small{opacity:.8;grid-column:2}.pfFac .facEmb:not(:nth-last-child(2)){grid-row:1/3}.pfFac .facEmb{position:relative;display:inline-grid;place-items:center;flex:none;border-radius:50%;background:var(--c);border:2px solid var(--line)}
.pfActs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}.pfAct{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:62px;padding:5px 2px;border-radius:16px;border:2.5px solid var(--line);color:#1e1a24;font:inherit;font-size:14px;font-weight:700;box-shadow:0 3px 0 var(--line);background:#ddd}.pfAct span{font-size:23px;line-height:1.15}.pfAct:active{transform:translateY(2px);box-shadow:0 1px 0 var(--line)}.pfAct:disabled{opacity:.5}.pfAct.chat{background:#cdb8f0}.pfAct.battle{background:#ffb3a2}.pfAct.trade{background:#a9d8f7}.pfAct.gift{background:#ffd84a}.pfWide{width:100%}
.pfCard{border:2.5px solid var(--line);border-radius:18px;padding:10px 12px 12px;background:linear-gradient(135deg,color-mix(in srgb,var(--pc) 24%,var(--panel2)),var(--panel2) 65%);box-shadow:0 3px 0 var(--line)}.pfCard h4{margin:0 0 7px;font-size:15px;color:var(--mute)}.pfCard .note{margin:8px 0 0}
.pfBudTop{display:flex;align-items:center;gap:11px}.pfPic{flex:none;width:76px;height:76px}.pfPic>*{width:100%;height:100%;object-fit:contain}.pfBudInfo{min-width:0;display:flex;flex-direction:column;gap:4px}.pfBudInfo>b{font-size:20px;line-height:1.1;overflow-wrap:anywhere}.pfLv{font-weight:700;margin-right:7px}
.pfBond{--hs:22px;display:flex;align-items:center;gap:9px;margin-top:9px}.pfBars{display:grid;gap:5px;margin-top:9px}.pfBars>div{display:grid;grid-template-columns:62px 1fr 38px;align-items:center;gap:8px;font-size:14px;font-weight:600}.pfBars u{height:10px;border-radius:6px;background:color-mix(in srgb,var(--txt) 14%,transparent);overflow:hidden}.pfBars u i{display:block;height:100%;border-radius:6px}.pfBars b{text-align:right}
.pfTie{display:flex;align-items:center;gap:9px;font-size:18px;margin-bottom:5px}.pfHs{display:inline-flex;gap:2px}.pfHs svg{width:23px;height:21px;fill:color-mix(in srgb,var(--txt) 16%,transparent);stroke:color-mix(in srgb,var(--txt) 45%,transparent);stroke-width:1.600}.pfHs svg.on{fill:#ff5a7a;stroke:#1e1a24}.pfTies .bar{height:11px;margin:4px 0 6px}
.pfTiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:7px}.pfTile{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;text-align:center;gap:1px;padding:8px 4px;border-radius:14px;background:color-mix(in srgb,var(--txt) 7%,transparent)}.pfTile>span{font-size:24px;height:46px;display:grid;place-items:center;line-height:1}.pfTile>b{font-size:18px;line-height:1.15;overflow-wrap:anywhere}.pfTile>b small{font-size:12px;color:var(--mute)}.pfTile>small{font-size:12px;line-height:1.15;color:var(--mute);overflow-wrap:anywhere}
.pfManage{margin-top:4px}@media (max-width:340px){.pfStage{margin-top:-10px}.pfAct{font-size:13px}.pfViews button{padding:2px 10px}}@media (prefers-reduced-motion:reduce){.pfBack,.pfCanvas{transition:none}}`;
  document.head.appendChild(st);
}
