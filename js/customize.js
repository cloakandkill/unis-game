/* =====================================================================
   Uni-mons — THE CUSTOMIZE SCREEN                      (settings: js/customize-data.js, guide: docs/OUTFITS.md)
   One full screen: a big explorer you can turn on top, tabs in the middle, the wardrobe below, and a bar at
   the bottom about the piece you tapped (its colors, or how to get it). Tapping a piece you own wears it;
   tapping one you don't own tries it on. What you wear and own is kept by js/outfits.js, which hands over
   everything this screen needs in setup(). Preview it without the game: customize.html
   ===================================================================== */
import * as THREE from 'three';
import { CUSTOMIZE as C } from './customize-data.js?v=20261225.0651';
import { FACTIONS } from './factions-data.js?v=20261225.0651';
import { playerModel, dressPlayer, blobShadow, disposeTree, playAnim } from './models.js?v=20261225.0651';

let A = null;                                                            // from outfits.js, see the end of that file
export function setup(api) { A = api; }
const UI = { tab: 'face', part: {}, group: '', sel: null, try: {}, undo: [] };
const $ = (id) => document.getElementById(id), W = C.words, esc = (s) => A.esc(s);
const ico = (n, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${C.icons[n] || ''}</svg>`;
const tabOf = () => C.tabs.find((t) => t.id === UI.tab) || C.tabs[0], partOf = () => { const t = tabOf(); return t.parts.find((p) => p.id === UI.part[t.id]) || t.parts[0]; };
const num = (n) => (Math.round(n * 10) / 10).toString();

/* =============================== opening =============================== */
/* where: nothing, a tab or part id ('hair', 'shoes', 'challenges'), or a piece's id (opens its tab with it tried on) */
export function open(where) {
  if (!A?.S()) return; css(); UI.try = {}; UI.sel = null; UI.undo = []; UI.group = '';
  const it = A.item(where); let at = null;
  for (const t of C.tabs) for (const p of t.parts) if (it ? p.slot === it.slot : p.id === where || t.id === where) at = at || [t, p];
  if (at) { UI.tab = at[0].id; UI.part[at[0].id] = at[1].id; } if (it) { UI.sel = it.id; if (!A.owns(it.id)) UI.try[it.slot] = { id: it.id, v: 0 }; }
  const fc = A.faction(), body = A.openSheet(C.title, `<div class="czRoom" id="czRoom" style="--fc:${fc};--ft:${inkOn(fc)}">
    <section class="czStage" id="czStage" aria-label="Your explorer. Drag to turn.">
      ${emblem()}<div class="czHead"><i id="czIcon" title="Your player icon"></i><b>${esc(C.title)}</b><span id="czCount"></span></div>
      <div class="czTools">${tool('dice', 'Surprise me')}${tool('undo', 'Undo')}${tool('turn', 'Turn around')}${tool('save', 'Save this look')}</div>
      <div class="czTry" id="czTry" hidden></div>
    </section>
    <div class="czWork"><nav class="czTabs" role="tablist" id="czTabs"></nav><div class="czParts" id="czParts"></div><div class="czList" id="czList"></div><div class="czBar" id="czBar" hidden></div></div></div>`);
  body.querySelectorAll('[data-tool]').forEach((b) => b.onclick = () => TOOL[b.dataset.tool]());
  $('czIcon').innerHTML = A.avatar(look(), fc, 46); stage($('czStage'), fc); draw();
  /* scrolling down the wardrobe makes the explorer smaller, so more pieces fit. Back at the top, or with a tap on the explorer, it grows again */
  const room = $('czRoom'), list = $('czList'); room.classList.remove('low');
  list.onscroll = () => { const low = room.classList.contains('low'); if (!low && list.scrollTop > 30 && list.scrollHeight - list.clientHeight > 320) room.classList.add('low'); else if (low && list.scrollTop < 3) room.classList.remove('low'); };
  $('czStage').addEventListener('click', (e) => { if (!e.target.closest('button')) room.classList.remove('low'); });
  if (it) document.querySelector(`.czTile[data-item="${it.id}"]`)?.scrollIntoView({ block: 'center' });
}
/* dark or white letters, whichever reads better on a color */
const inkOn = (c) => { const v = parseInt(String(c).slice(1), 16), l = [v >> 16, (v >> 8) & 255, v & 255].map((x) => (x /= 255) <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] > .36 ? '#1e1a24' : '#ffffff'; };
const emblem = () => { const e = FACTIONS.lands?.[A.S().faction]?.emblem; return e ? `<svg class="czEmb" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#1e1a24" stroke-width="2" stroke-linejoin="round">${e}</g></svg>` : ''; };
const tool = (n, label) => `<button type="button" data-tool="${n}" title="${label}" aria-label="${label}">${ico(n)}</button>`;
export const showing = () => typeof document !== 'undefined' && !!$('czRoom');
/* a reward was claimed or something else changed while the screen is open */
export function redraw() { if (showing()) draw(true); }

/* =============================== changing the look =============================== */
/* what the preview wears: your look, plus what you are trying on */
function look() { const l = { ...A.look(), var: { ...A.look().var } }; for (const [slot, t] of Object.entries(UI.try)) { l[slot] = t.id; l.var[t.id] = t.v; } return l; }
const remember = () => { UI.undo.push(JSON.stringify(A.look())); if (UI.undo.length > C.undoSteps) UI.undo.shift(); };
function change(patch, cheer) { remember(); A.set(patch); after(cheer); }
function after(cheer) { preview(cheer); marks(); bar(); tries(); }
function pick(id) {
  const it = A.item(id), wearing = A.look()[it.slot] === id && !UI.try[it.slot]; UI.sel = id; seen(id);
  if (A.owns(id)) { delete UI.try[it.slot]; if (!wearing) change({ [it.slot]: id }, it.slot); else after(); } else { UI.try[it.slot] = { id, v: 0 }; after(it.slot); }
}
function bare(slot) { delete UI.try[slot]; UI.sel = null; if (A.look()[slot]) change({ [slot]: null }); else after(); }
const TOOL = {
  dice() {
    const R = C.random, one = (l) => l[Math.floor(Math.random() * l.length)], L = A.look(), p = { var: { ...L.var } };
    for (const s of A.slots) {
      if (s.free || (s.id === 'hair' && !R.newHair)) continue; const mine = A.items.filter((i) => i.slot === s.id && A.owns(i.id)); if (!mine.length) continue;
      if (s.none && Math.random() < R.bare) { p[s.id] = null; continue; } const it = one(mine); p[s.id] = it.id; p.var[it.id] = Math.floor(Math.random() * ((it.variants?.length || 0) + 1));
    }
    if (R.newColour) { p.hairColour = one(A.colours.hairColour); p.hairTip = Math.random() < .25 ? one(A.colours.hairColour) : null; }
    UI.try = {}; UI.sel = null; change(p, 'all'); view('all');
  },
  undo() { const l = UI.undo.pop(); if (!l) return A.toast('Nothing to undo'); UI.try = {}; UI.sel = null; A.set(JSON.parse(l)); after(); },
  turn() { if (!PV) return; PV.want = PV.yaw + (Math.cos(PV.yaw) > 0 ? Math.PI - PV.yaw : -PV.yaw); },
  save() { UI.tab = 'looks'; UI.part.looks = 'saved'; saveLook(); },
};
/* new pieces lose their NEW mark once you have seen the list they are in */
const fresh = (slot) => Object.keys(A.S()?.wardrobe?.fresh || {}).filter((k) => !slot || A.item(k)?.slot === slot);
function seen(id) { const f = A.S().wardrobe.fresh; if (f[id]) { delete f[id]; } }
function leave(slot) { if (!slot) return; const l = fresh(slot); if (l.length) { l.forEach((k) => delete A.S().wardrobe.fresh[k]); A.save(); } }

/* =============================== drawing =============================== */
function draw(keep) {
  const t = tabOf(), p = partOf(), list = $('czList'), at = keep ? list.scrollTop : 0; if (!list) return;
  $('czCount').textContent = `${A.count()[0]} of ${A.count()[1]} pieces`;
  $('czTabs').innerHTML = C.tabs.map((x) => { const n = x.parts.reduce((k, y) => k + (y.slot ? fresh(y.slot).length : 0) + (y.page === 'challenges' ? A.claims() : 0), 0); return `<button type="button" role="tab" aria-selected="${x === t}" data-tab="${x.id}">${ico(x.icon)}<span>${esc(x.label)}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('');
  $('czTabs').querySelectorAll('button').forEach((b) => b.onclick = () => go(b.dataset.tab));
  const parts = t.parts.length > 1 ? t.parts.map((x) => { const n = x.slot ? fresh(x.slot).length : x.page === 'challenges' ? A.claims() : 0; return `<button type="button" aria-pressed="${x === p}" data-part="${x.id}">${esc(x.label)}${n ? `<i>${n}</i>` : ''}</button>`; }).join('') : '';
  $('czParts').innerHTML = parts; $('czParts').hidden = !parts; $('czParts').querySelectorAll('button').forEach((b) => b.onclick = () => go(t.id, b.dataset.part));
  $('czParts').querySelector('[aria-pressed=true]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  list.innerHTML = p.page ? PAGE[p.page]() : (p.colours ? swatches(p.colours, p.slot) : '') + (p.slot ? grid(p.slot) : '');
  wire(list, p); list.scrollTop = at; if (!at) $('czRoom').classList.remove('low'); bar(); tries();
}
function go(tab, part) { const p = partOf(); leave(p.slot); if (part) UI.part[tab] = part; UI.tab = tab; UI.sel = null; UI.group = ''; view(partOf().view); draw(); }

/* ---------- the wardrobe ---------- */
/* where a locked piece comes from: [picture, short word] */
function source(it) {
  const u = it.unlock || {}; if (u.challenge) return ['goal', 'Challenge']; if (u.chest) return ['chest', u.chest === 'any' ? 'Chests' : A.land(u.chest).chest];
  if (u.holiday) return ['event', A.holiday(it)]; if (u.leader) return ['boss', 'Land leader']; if (u.raid) return ['boss', 'Group boss']; if (u.faction) return ['flag', `Rank ${u.rank}`]; if (u.champion) return ['flag', 'Best faction']; return ['lock', 'Locked'];
}
const zoom = (it) => { const z = C.zoom?.[it.slot], n = typeof z === 'object' ? z[it.id] || z[it.group] : z; return n ? `;--z:${n}` : ''; };
function tile(it, on) {
  const own = A.owns(it.id), r = A.rarity(it), free = A.slot(it.slot)?.free, p = !own && A.progress(it), [ic, word] = own ? [] : source(it), nw = A.S().wardrobe.fresh[it.id];
  return `<button type="button" class="czTile${own ? '' : ' no'}${free ? ' free' : ''}" data-item="${esc(it.id)}" aria-pressed="${on === it.id}" style="--rc:${r.colour}${zoom(it)}" aria-label="${esc(it.name)}${own ? '' : ', locked: ' + esc(word)}">
    ${A.icon(it, own ? A.look().var[it.id] || 0 : 0, 76)}<b>${esc(it.name)}</b>${own ? '' : `<small>${ico(ic, 14)}${esc(word)}</small>`}${p ? `<u><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></u>` : ''}${nw ? '<em>New</em>' : ''}</button>`;
}
function grid(slot) {
  const s = A.slot(slot), all = A.items.filter((i) => i.slot === slot && !A.secret(i)), groups = C.groups[slot], items = groups && UI.group ? all.filter((i) => i.group === UI.group) : all, on = look()[slot];
  const mine = items.filter((i) => A.owns(i.id)), rest = items.filter((i) => !A.owns(i.id)), share = (i) => { const p = A.progress(i); return p ? p.value / p.goal : -1; };
  mine.sort((a, b) => !!A.S().wardrobe.fresh[b.id] - !!A.S().wardrobe.fresh[a.id]); rest.sort((a, b) => share(b) - share(a) || A.order(a) - A.order(b));
  const none = s.none && !UI.group ? `<button type="button" class="czTile none" data-none="${slot}" aria-pressed="${!on}">${ico('none', 40)}<b>${esc(W.none)}</b></button>` : '';
  return `${groups ? `<div class="czGroups">${groups.map(([id, l]) => `<button type="button" data-group="${id}" aria-pressed="${UI.group === id}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${rest.length ? `<h4>${esc(W.owned)} <span>${mine.length}</span></h4>` : ''}<div class="czGrid">${none}${mine.map((i) => tile(i, on)).join('')}</div>
    ${rest.length ? `<h4>${ico('lock', 16)} ${esc(W.locked)} <span>${rest.length}</span></h4><p class="czHint">Tap one to try it on and see how to get it.</p><div class="czGrid">${rest.map((i) => tile(i, on)).join('')}</div>` : ''}`;
}
/* ---------- colors ---------- */
function swatches(key, slot) {
  const cur = String(A.look()[key] || '').toLowerCase(), list = A.colours[key], own = cur && !list.some((c) => c.toLowerCase() === cur), tip = key === 'hairTip';
  return `<div class="czSw${slot ? ' line' : ''}" data-key="${key}">${tip ? `<button type="button" class="off" data-c="" aria-pressed="${!cur}" aria-label="No second color">${ico('none', 26)}</button>` : ''}${list.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c.toLowerCase() === cur}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('')}
    <label class="mix" aria-label="${esc(W.mix)}" title="${esc(W.mix)}" ${own ? `data-on style="--c:${cur}"` : ''}>${ico('mix', 22)}<input type="color" value="${cur || '#8a5a32'}"></label></div>${slot ? '' : `<p class="czHint">${tip ? 'Color the ends of your hair, or pick none for one color all over.' : key === 'skin' ? '' : 'Tap + to mix any color.'}</p>`}`;
}
/* ---------- the pages under Looks ---------- */
const PAGE = {
  saved() {
    const l = A.saved(), full = l.length >= C.savedLooks, now = JSON.stringify(A.trim(A.look()));
    return `<div class="czLooks">${full ? '' : `<button type="button" class="czLook add" data-save>${ico('mix', 34)}<b>Save this look</b></button>`}${l.map((x, i) => `<div class="czLook" ${JSON.stringify(A.trim(x)) === now ? 'data-on' : ''}><button type="button" data-wear="${i}" aria-label="Wear look ${i + 1}">${A.avatar(x, A.faction(), 92)}</button><button type="button" class="x" data-del="${i}" aria-label="Delete look ${i + 1}">×</button></div>`).join('')}</div><p class="czHint">${l.length ? `${l.length} of ${C.savedLooks} saved. Tap one to wear it.` : esc(W.emptyLooks)}</p>`;
  },
  sets() {
    return A.sets().map((s) => { const got = s.items.filter((i) => A.owns(i.id)), on = got.length && got.every((i) => A.look()[i.slot] === i.id);
      return `<div class="czSet" style="--lc:${s.colour}"><div class="top"><b>${esc(s.name)}</b><small>${esc(s.sub)}</small><span>${got.length}/${s.items.length}</span></div><div class="fits">${s.items.map((i) => `<button type="button" class="${A.owns(i.id) ? '' : 'no'}" data-jump="${esc(i.id)}" title="${esc(i.name)}" aria-label="${esc(i.name)}">${A.icon(i, 0, 46)}</button>`).join('')}</div>
        <div class="btns"><button type="button" class="btn" data-tryset="${esc(s.id)}">Try on the set</button>${got.length ? `<button type="button" class="btn primary" data-wearset="${esc(s.id)}" ${on ? 'disabled' : ''}>${on ? 'Wearing it' : got.length === s.items.length ? 'Wear it' : `Wear my ${got.length}`}</button>` : ''}</div></div>`; }).join('');
  },
  challenges() {
    const l = A.challenges(), row = ({ c, p, wait, rw }) => `<div class="czGoal${p.done && !wait ? ' done' : ''}">${rw[0] ? `<button type="button" data-jump="${esc(rw[0].id)}" aria-label="See ${esc(rw[0].name)}">${A.icon(rw[0], 0, 56)}</button>` : ''}<div><b>${esc(c.name)}</b><small>${esc(c.desc)}</small><u><i style="width:${Math.round(p.value / p.goal * 100)}%"></i></u><small class="r">${p.done && !wait ? 'Done' : `${num(p.value)} / ${num(p.goal)}`}${rw.length ? ` · ${rw.map((r) => esc(r.name)).join(', ')}` : ''}</small></div>${wait ? A.claimButton(c.id) : ''}</div>`;
    const go = l.filter((x) => !x.p.done || x.wait), done = l.filter((x) => x.p.done && !x.wait);
    return `${A.claimBar()}<p class="czHint">Each challenge gives an outfit piece. Tap a picture to try it on.</p>${go.map(row).join('')}${done.length ? `<h4>Done <span>${done.length}</span></h4>${done.map(row).join('')}` : ''}`;
  },
};
function saveLook() {
  const l = A.saved(); if (l.length >= C.savedLooks) { A.toast(`You can save ${C.savedLooks} looks. Delete one first.`); return go('looks', 'saved'); }
  if (Object.keys(UI.try).length) A.toast('Pieces you are only trying on are left out');
  const x = A.trim(A.look()); if (l.some((y) => JSON.stringify(A.trim(y)) === JSON.stringify(x))) A.toast('This look is already saved'); else { A.keep([x, ...l]); A.toast('Look saved'); } go('looks', 'saved');
}

/* ---------- the bar at the bottom: the piece you tapped ---------- */
function bar() {
  const el = $('czBar'), p = partOf(), id = UI.sel || (p.slot && !A.slot(p.slot).free ? look()[p.slot] : p.slot ? look()[p.slot] : null), it = id && A.item(id); if (!el) return;
  const vars = it?.variants?.length ? [{ name: 'Original', ...(it.colours || it.variants[0]) }, ...it.variants] : null, free = it && A.slot(it.slot).free;
  if (!it || p.page || (free && !vars)) { el.hidden = true; return; }
  const own = A.owns(id), r = A.rarity(it), v = own ? A.look().var[id] || 0 : UI.try[it.slot]?.v || 0, pr = !own && A.progress(it), fc = A.faction(), col = (c) => c === 'faction' ? fc : c, set = A.setLine(it), claim = A.claimFor(id);
  el.hidden = false; el.style.setProperty('--rc', r.colour);
  el.innerHTML = `<div class="t"><b>${esc(it.name)}</b>${free ? '' : `<span class="rar">${esc(r.label)}</span>`}${own && A.slot(it.slot).none ? `<button type="button" class="off" data-none="${it.slot}">${esc(W.takeOff)}</button>` : ''}</div>
    ${own ? (it.desc && !vars ? `<small>${esc(it.desc)}</small>` : '') : `<small class="how">${ico('lock', 15)} ${esc(A.how(it))}</small>`}${pr ? `<div class="p"><u><i style="width:${Math.round(pr.value / pr.goal * 100)}%"></i></u><small>${num(pr.value)} / ${num(pr.goal)}</small></div>` : ''}
    ${set ? `<small class="set">${esc(set)}</small>` : ''}${claim || ''}
    ${vars ? `<div class="v" role="group" aria-label="Colors">${vars.map((x, i) => i && i !== v && Object.keys(x).every((k) => k === 'name' || x[k] === vars[0][k]) ? '' : `<button type="button" data-v="${i}" aria-pressed="${i === v}" aria-label="${esc(x.name || 'Color ' + i)}" title="${esc(x.name || '')}" style="--a:${esc(col(x.main || x.detail || '#888'))};--b:${esc(col(x.main ? x.trim || x.detail || x.main : x.detail || '#888'))}"></button>`).join('')}</div>` : ''}`;
  el.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { const n = +b.dataset.v; if (own) { delete UI.try[it.slot]; change({ [it.slot]: id, var: { ...A.look().var, [id]: n } }); } else { UI.try[it.slot] = { id, v: n }; after(); } const t = document.querySelector(`.czTile[data-item="${id}"] .czIconWrap`); if (t && own) t.outerHTML = A.icon(it, n, 76); });
  el.querySelectorAll('[data-none]').forEach((b) => b.onclick = () => bare(b.dataset.none));
}
function tries() {
  const el = $('czTry'), n = Object.values(UI.try).length; if (!el) return; el.hidden = !n;
  if (n) { el.innerHTML = `<span>${esc(W.trying)} ${n > 1 ? n + ' pieces' : esc(A.item(Object.values(UI.try)[0].id).name)}</span><button type="button">${esc(W.takeOff)}</button>`; el.querySelector('button').onclick = () => { UI.try = {}; UI.sel = null; after(); }; }
}
/* which tiles and colors are the chosen ones, without drawing the whole list again */
function marks() {
  const l = look(), list = $('czList'); if (!list) return; const p = partOf(); if (p.page) return draw(true);
  list.querySelectorAll('[data-item]').forEach((b) => b.setAttribute('aria-pressed', l[A.item(b.dataset.item).slot] === b.dataset.item)); list.querySelectorAll('.czGrid [data-none]').forEach((b) => b.setAttribute('aria-pressed', !l[b.dataset.none]));
  list.querySelectorAll('.czSw').forEach((s) => { const cur = String(l[s.dataset.key] || '').toLowerCase(); let hit = false; s.querySelectorAll('[data-c]').forEach((b) => { const on = b.dataset.c.toLowerCase() === cur; hit = hit || on; b.setAttribute('aria-pressed', on); }); const m = s.querySelector('.mix'); m.toggleAttribute('data-on', !hit); if (!hit) m.style.setProperty('--c', cur); });
}
function wire(el, p) {
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.item) pick(d.item); else if (d.none) bare(d.none); else if (d.group !== undefined) { UI.group = d.group; draw(); }
    else if (d.c !== undefined && b.closest('.czSw')) { const k = b.closest('.czSw').dataset.key; change({ [k]: d.c || null }); }
    else if (d.save !== undefined) saveLook(); else if (d.wear) { UI.try = {}; change(A.saved()[+d.wear], 'all'); } else if (d.del) A.confirm('Delete this saved look?', 'Delete').then((y) => { if (y) { A.keep(A.saved().filter((_, i) => i !== +d.del)); draw(true); } });
    else if (d.jump) jump(d.jump); else if (d.tryset || d.wearset) set(d.tryset || d.wearset, !!d.wearset);
  };
  el.querySelectorAll('.mix input').forEach((i) => { const k = i.closest('.czSw').dataset.key; i.oninput = () => { const l = look(); l[k] = i.value; if (PV?.model) dressPlayer(PV.model, PV.colour, l); }; i.onchange = () => change({ [k]: i.value }); });
}
function jump(id) { const it = A.item(id); for (const t of C.tabs) for (const p of t.parts) if (p.slot === it.slot) { UI.tab = t.id; UI.part[t.id] = p.id; UI.group = ''; view(p.view); UI.sel = null; draw(); pick(id); document.querySelector(`.czTile[data-item="${id}"]`)?.scrollIntoView({ block: 'center' }); return; } }
function set(id, wear) {
  const s = A.sets().find((x) => x.id === id), p = {}; UI.try = {}; for (const i of s.items) if (A.owns(i.id)) p[i.slot] = i.id; else if (!wear) UI.try[i.slot] = { id: i.id, v: 0 };
  if (wear) return change(p, 'all'); for (const [k, v] of Object.entries(p)) UI.try[k] = { id: v, v: A.look().var[v] || 0 }; after('all');
}

/* =============================== the explorer on top =============================== */
let PV = null, put = 0;
export function studio(colour) {                                         // the scene, without a browser window (also used to take pictures of it)
  const L = C.light, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60); scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.soft));
  const sun = new THREE.DirectionalLight(0xffffff, L.sun), rim = new THREE.DirectionalLight(0xdfe8ff, L.rim); sun.position.set(...L.from); rim.position.set(-4, 4, -5); scene.add(sun, rim);
  const floor = new THREE.Group(), disc = (r, h, y, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, h, 48), new THREE.MeshToonMaterial({ color: c })); m.position.y = y; floor.add(m); };
  const c = new THREE.Color(colour); disc(1.25, .1, -.06, c.clone().lerp(new THREE.Color('#ffffff'), .55)); disc(1.42, .1, -.15, c); scene.add(floor); const sh = blobShadow(1.1); sh.position.y = .004; scene.add(sh);
  return { scene, cam, floor, model: null, colour, yaw: 0, want: 0, at: null, to: null };
}
/* the camera for a view: `aspect` = width / height of the picture, `top` = the highest point of what is worn */
export function frame(v, aspect, top) { const V = C.views[v] || C.views.all, over = V.y + V.show / 2 < top && v !== 'legs' && v !== 'face' ? top + .12 - (V.y + V.show / 2) : 0, y = V.y + over / 2, show = Math.max(V.show + over, 1.55 / Math.max(.2, aspect)); return [y, show / 2 / Math.tan(Math.PI / 15)]; }
function topOf(m) { let t = 2.7; m?.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.position) { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (Number.isFinite(g.boundingBox.max.y)) t = Math.max(t, g.boundingBox.max.y); } }); return Math.min(4.4, t); }
function view(v) { if (!PV) return; PV.view = v; const w = (C.views[v] || C.views.all).turn, full = Math.PI * 2; PV.want = w + Math.round((PV.yaw - w) / full) * full; }
function stage(host, colour) {
  clearTimeout(put);
  if (!PV) try { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; PV = { ...studio(colour), r }; } catch (e) { PV = null; }
  if (!PV) { host.dataset.flat = 1; host.querySelector('.czHead').insertAdjacentHTML('beforebegin', `<div class="czFlat">${A.avatar(look(), colour, 190)}</div>`); return; }
  if (PV.colour !== colour) { const r = PV.r; if (PV.model) disposeTree(PV.model); PV = { ...studio(colour), r }; }
  host.querySelector('.czHead').before(PV.r.domElement); if (PV.model) { PV.scene.remove(PV.model); disposeTree(PV.model); } PV.model = playerModel(colour, look()); PV.scene.add(PV.model); view(partOf().view); PV.yaw = PV.want; PV.at = null;
  let drag = null; const me = PV;
  host.onpointerdown = (e) => { if (e.target.closest('button')) return; drag = { x: e.clientX, yaw: me.yaw }; host.setPointerCapture?.(e.pointerId); }; host.onpointermove = (e) => { if (drag) me.want = me.yaw = drag.yaw + (e.clientX - drag.x) / 70; }; host.onpointerup = host.onpointercancel = () => { drag = null; };
  let last = performance.now(), w = 0, h = 0; const run = me.run = (me.run || 0) + 1;
  const loop = (now) => {
    if (me !== PV || me.run !== run) return;
    if (!me.r.domElement.isConnected) { leave(partOf().slot); put = setTimeout(() => { if (PV === me && !me.r.domElement.isConnected) { disposeTree(me.scene); me.r.dispose(); me.r.forceContextLoss?.(); PV = null; } }, 20000); return; }   // closed: free the phone's memory a little later
    const dt = Math.min(.05, (now - last) / 1000), k = 1 - Math.exp(-dt * 9); last = now;
    if (host.clientWidth !== w || host.clientHeight !== h) { w = host.clientWidth; h = host.clientHeight; me.r.setSize(w, h, false); me.cam.aspect = w / Math.max(1, h); me.cam.setViewOffset(w, h, -w * C.aside, 0, w, h); }
    const [y, d] = frame(me.view, me.cam.aspect, topOf(me.model)); me.at = me.at ? [me.at[0] + (y - me.at[0]) * k, me.at[1] + (d - me.at[1]) * k] : [y, d]; if (!drag) me.yaw += (me.want - me.yaw) * k;
    me.cam.position.set(0, me.at[0] + me.at[1] * .06, me.at[1]); me.cam.lookAt(0, me.at[0], 0); me.model.rotation.y = me.yaw; me.r.render(me.scene, me.cam); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
let moved = 0;
function preview(cheer) {
  const host = $('czStage'); if (!host) return; $('czIcon').innerHTML = A.avatar(look(), A.faction(), 46); if (host.dataset.flat) { host.querySelector('.czFlat').innerHTML = A.avatar(look(), A.faction(), 190); return; }
  if (!PV?.model) return; dressPlayer(PV.model, PV.colour, look());
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, clip = cheer === 'all' ? 'Cheer' : ['top', 'bottoms', 'shoes'].includes(cheer) ? 'Twirl' : null;
  if (clip && C.react && !still && performance.now() - moved > 1500) { moved = performance.now(); setTimeout(() => PV?.model && playAnim(PV.model, clip, { once: true }), 60); }
}

/* =============================== styles =============================== */
let styled = false;
function css() {
  if (styled) return; styled = true; const st = document.createElement('style'); st.id = 'czCss'; st.textContent = CSS; document.head.appendChild(st);
}
export const CSS = `
#sheet:has(.czRoom) .box{height:min(calc(var(--vh,1vh)*100 - env(safe-area-inset-top) - 6px),1000px);max-height:none;max-width:560px;position:relative}
#sheet:has(.czRoom) header{position:absolute;right:0;top:0;z-index:4;border:0;padding:10px 12px;pointer-events:none}#sheet:has(.czRoom) header h2{display:none}#sheet:has(.czRoom) header .close{pointer-events:auto;box-shadow:0 2px 0 var(--line)}
#sheet:has(.czRoom) .body{padding:0;overflow:hidden;flex:1;min-height:0;display:flex;border-radius:19px 19px 0 0}
.czRoom{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
.czRoom button{font:inherit;color:inherit;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent}
.czRoom button:focus-visible,.czRoom label:focus-within{outline:3px solid #ffb020;outline-offset:2px}
.czStage{position:relative;flex:0 0 39%;min-height:170px;transition:flex-basis .22s ease-out;overflow:hidden;touch-action:none;cursor:grab;border-bottom:3px solid var(--line);color:#1e1a24;
  background:radial-gradient(ellipse 62% 74% at 50% 46%,#fffdf5 0,color-mix(in srgb,var(--fc) 24%,#fff6e4) 55%,color-mix(in srgb,var(--fc) 62%,#fff) 100%)}
.czStage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.czEmb{position:absolute;left:50%;top:46%;width:min(74%,300px);transform:translate(-50%,-50%);opacity:.13}.czFlat{position:relative;height:100%;display:grid;place-items:center}
.czHead{position:absolute;left:8px;top:8px;padding:3px 12px 3px 4px;border-radius:26px;background:rgba(255,250,240,.8);display:grid;grid-template-columns:auto auto;column-gap:9px;align-content:center;line-height:1.15;pointer-events:none}.czHead i{grid-row:1/3;line-height:0}.czHead b{align-self:end}.czHead b{font-size:20px}.czHead span{font-size:13px;font-weight:600;opacity:.75}
.czTools{position:absolute;left:10px;bottom:10px;display:flex;flex-direction:column;gap:7px}.czTools button{width:42px;height:42px;border-radius:50%;border:2.5px solid #1e1a24;background:#fffaf0;box-shadow:0 2px 0 #1e1a24;display:grid;place-items:center;padding:0;color:#1e1a24}.czTools button:active{transform:translateY(2px);box-shadow:none}
.czTry{position:absolute;right:10px;bottom:10px;max-width:calc(100% - 112px);display:flex;align-items:center;gap:8px;background:#fffaf0;border:2.5px solid #1e1a24;border-radius:999px;padding:3px 4px 3px 12px;font-weight:600;font-size:13.5px}.czTry[hidden]{display:none}.czTry span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.czTry button{flex:none;border:0;border-radius:999px;background:#1e1a24;color:#fff;min-height:34px;padding:0 12px;font-weight:600}
.czWork{flex:1;min-height:0;display:flex;flex-direction:column}
.czTabs{display:flex;flex:none;padding:6px 6px 0;gap:2px}.czTabs button{position:relative;flex:1 1 0;min-width:0;min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:0;border-radius:14px;background:none;padding:3px 0;font-size:12.5px;font-weight:600;color:var(--mute)}
.czTabs button[aria-selected=true]{background:var(--fc);color:var(--ft);box-shadow:inset 0 0 0 2px var(--line)}
.czTabs i,.czParts i{position:absolute;top:1px;right:calc(50% - 25px);min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#d8321c;color:#fff;font-size:11px;font-weight:700;line-height:18px;font-style:normal;text-align:center}
.czParts,.czGroups{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;flex:none;padding:8px 12px 4px}.czParts[hidden]{display:none}.czParts::-webkit-scrollbar,.czGroups::-webkit-scrollbar,.czSw.line::-webkit-scrollbar,.czBar .v::-webkit-scrollbar{display:none}
.czParts button{position:relative;flex:1 0 auto;min-height:38px;padding:0 13px;border-radius:999px;border:2px solid color-mix(in srgb,var(--txt) 22%,transparent);background:var(--panel2);font-weight:600;font-size:14.5px}.czParts button[aria-pressed=true]{background:var(--txt);color:var(--panel);border-color:var(--txt)}.czParts i{top:-5px;right:-3px}
.czGroups{padding:0 0 8px;margin:0 -12px;padding-left:12px;padding-right:12px}.czGroups button{flex:none;min-height:34px;padding:0 12px;border-radius:10px;border:0;background:color-mix(in srgb,var(--txt) 9%,transparent);font-weight:600;font-size:13.5px}.czGroups button[aria-pressed=true]{background:color-mix(in srgb,var(--fc) 80%,#000);color:#fff}
.czList{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:6px 12px 18px;scrollbar-width:none}.czList::-webkit-scrollbar{display:none}
.czList h4{margin:12px 0 6px;font-size:15px;display:flex;align-items:center;gap:6px}.czList h4:first-child{margin-top:0}.czList h4 span{color:var(--mute);font-weight:600}.czHint{margin:0 0 8px;color:var(--mute);font-size:13.5px}
.czGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
.czTile{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;padding:5px 3px 7px;border-radius:15px;border:2px solid color-mix(in srgb,var(--txt) 14%,transparent);border-bottom:4px solid var(--rc,#9aa4ad);background:var(--panel2);line-height:1.15;content-visibility:auto;contain-intrinsic-size:84px 112px}.czTile .czIconWrap{transform:scale(var(--z,1))}
@media (max-height:900px) and (max-width:559px){.czRoom.low .czStage{flex-basis:25%;min-height:140px}.czRoom.low .czTools{bottom:7px;left:8px;gap:5px;flex-wrap:wrap;height:84px;align-content:flex-start}.czRoom.low .czTools button{width:38px;height:38px}.czRoom.low .czFlat{transform:translateY(8%) scale(.72)}.czRoom.low .czHead span{display:none}}
@media (prefers-reduced-motion:reduce){.czStage{transition:none}}
.czTile.free,.czTile.none{border-bottom:2px solid color-mix(in srgb,var(--txt) 14%,transparent)}.czTile b{font-size:13px;font-weight:600;overflow-wrap:anywhere;margin-top:2px}.czTile.none{justify-content:center;gap:6px;color:var(--mute)}
.czTile[aria-pressed=true]{border-color:var(--fc);background:color-mix(in srgb,var(--fc) 20%,var(--panel2));box-shadow:0 0 0 2px var(--fc)}.czTile[aria-pressed=true]::after{content:'✓';position:absolute;top:3px;right:3px;width:22px;height:22px;border-radius:50%;background:var(--fc);color:var(--ft);font:700 13px/22px system-ui;box-shadow:0 0 0 2px var(--panel2)}
.czTile.no{background:color-mix(in srgb,var(--txt) 5%,var(--panel));border-style:dashed;border-bottom-style:solid}.czTile.no .czIconWrap{opacity:.55;filter:saturate(.55)}.czTile.no[aria-pressed=true] .czIconWrap{opacity:1;filter:none}.czTile small{display:flex;align-items:center;gap:3px;margin-top:3px;font-size:11.5px;font-weight:600;color:var(--mute);max-width:100%;text-align:left}.czTile small svg{flex:none}
.czRoom u{display:block;text-decoration:none;height:7px;border-radius:4px;background:color-mix(in srgb,var(--txt) 16%,transparent);overflow:hidden}.czRoom u i{display:block;height:100%;border-radius:4px;background:#e0a010}.czTile u{width:82%;height:5px;margin-top:4px}
.czTile em{position:absolute;top:4px;left:4px;background:#d8321c;color:#fff;font-size:11px;font-weight:700;line-height:1;font-style:normal;padding:4px 6px;border-radius:8px}
.czSw{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:10px;justify-items:center;padding:4px 0 8px}.czSw.line{display:flex;overflow-x:auto;scrollbar-width:none;margin:-4px -12px 0;padding:8px 12px 10px;gap:9px}
.czSw button,.czSw .mix{position:relative;flex:none;width:44px;height:44px;box-sizing:border-box;border-radius:50%;border:2.5px solid var(--line);background:var(--c,var(--panel2));box-shadow:0 0 0 1.5px color-mix(in srgb,var(--txt) 22%,transparent);padding:0;display:grid;place-items:center}.czSw.line button,.czSw.line .mix{width:38px;height:38px}
.czSw [aria-pressed=true],.czSw .mix[data-on]{box-shadow:0 0 0 3px var(--panel),0 0 0 6px var(--fc)}.czSw .mix{background:conic-gradient(#e8402a,#ffd84a,#5cbf4a,#3d8ef0,#a956f0,#ff8ac0,#e8402a);color:#1e1a24;cursor:pointer}.czSw .mix[data-on]{background:var(--c)}.czSw .mix svg{background:#fffaf0;border-radius:50%;padding:2px}.czSw .mix[data-on] svg{padding:0;width:16px;height:16px;position:absolute;right:-5px;bottom:-5px;border:2px solid var(--line)}.czSw input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
.czBar{flex:none;border-top:2.5px solid var(--line);background:var(--panel);padding:8px 12px calc(env(safe-area-inset-bottom) + 9px);box-shadow:0 -6px 14px rgba(10,6,16,.10)}.czBar[hidden]{display:none}.czBar small{display:block;color:var(--mute);font-size:13.5px;line-height:1.25}.czBar .how{color:var(--txt);font-weight:500}.czBar .how svg{vertical-align:-2px}.czBar .set{margin-top:2px}
.czBar .t{display:flex;align-items:center;gap:8px;min-height:30px}.czBar .t b{font-size:16.5px}.czBar .rar{font-size:12px;font-weight:700;border-radius:999px;padding:2px 8px;background:color-mix(in srgb,var(--rc) 30%,var(--panel));box-shadow:inset 0 0 0 1.5px var(--rc)}.czBar .off{margin-left:auto;min-height:34px;border-radius:10px;border:2px solid color-mix(in srgb,var(--txt) 22%,transparent);background:var(--panel2);font-weight:600;font-size:13.5px;padding:0 10px}
.czBar .p{display:flex;align-items:center;gap:8px;margin-top:4px}.czBar .p u{flex:1}.czBar .v{display:flex;gap:9px;overflow-x:auto;scrollbar-width:none;padding:6px 6px 4px;margin:0 -6px}.czBar .v button{flex:none;width:38px;height:38px;border-radius:50%;border:2.5px solid var(--line);background:linear-gradient(135deg,var(--a) 0 58%,var(--b) 58%);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--txt) 22%,transparent);padding:0}.czBar .v [aria-pressed=true]{box-shadow:0 0 0 2.5px var(--panel),0 0 0 5px var(--fc)}
.czLooks{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:10px;margin-bottom:8px}.czLook{position:relative;display:grid;place-items:center;min-height:112px;border-radius:18px;border:2.5px solid color-mix(in srgb,var(--txt) 16%,transparent);background:var(--panel2)}.czLook[data-on]{border-color:var(--fc);box-shadow:0 0 0 2px var(--fc)}.czLook>button[data-wear]{border:0;background:none;padding:6px;width:100%;height:100%}.czLook .x{position:absolute;top:-6px;right:-4px;width:32px;height:32px;border-radius:50%;border:2px solid var(--line);background:var(--panel);font-size:18px;line-height:1;padding:0}.czLook.add{border-style:dashed;align-content:center;gap:4px;font-size:13.5px}
.czSet{border-radius:16px;border:2px solid color-mix(in srgb,var(--txt) 14%,transparent);border-left:7px solid var(--lc);background:var(--panel2);padding:9px 10px;margin-bottom:9px}.czSet .top{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap}.czSet .top b{font-size:16px}.czSet .top small{color:var(--mute);flex:1}.czSet .top span{font-weight:700}.czSet .fits{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 8px}.czSet .fits button{border:0;border-radius:11px;background:color-mix(in srgb,var(--txt) 7%,transparent);padding:2px}.czSet .fits .no .czIconWrap{opacity:.4;filter:saturate(.4)}.czSet .btns{justify-content:flex-start}.czSet .btn{min-height:42px;font-size:14.5px}.czSet .btn:disabled{opacity:.6}
.czGoal{display:flex;align-items:center;gap:10px;border-radius:16px;border:2px solid color-mix(in srgb,var(--txt) 14%,transparent);background:var(--panel2);padding:7px 9px;margin-bottom:8px}.czGoal>div{flex:1;min-width:0}.czGoal>button[data-jump]{border:0;border-radius:12px;background:color-mix(in srgb,var(--txt) 7%,transparent);padding:2px;flex:none}.czGoal small{display:block;color:var(--mute);font-size:13px}.czGoal u{margin:5px 0 3px}.czGoal.done{opacity:.72}.czGoal.done u{display:none}
@media (max-height:640px){.czStage{flex-basis:37%;min-height:150px}.czTools{bottom:7px;gap:5px;left:8px}.czTools button{width:38px;height:38px}.czTools{flex-wrap:wrap;height:84px;align-content:flex-start}.czTabs button{min-height:44px}.czParts{padding-top:6px}.czParts button{min-height:34px}.czBar{padding-top:5px}.czBar .t{min-height:26px}}
@media (max-height:640px) and (max-width:559px){.czRoom.low #czIcon{display:none}.czRoom.low .czHead{padding-left:12px}.czRoom.low .czTools{height:auto;bottom:6px;flex-direction:row;flex-wrap:nowrap}.czRoom.low .czTools button{width:34px;height:34px}.czRoom.low .czTools [data-tool=save]{display:none}.czRoom.low .czTry{max-width:calc(100% - 138px)}}
@media (max-width:340px){.czTabs button{font-size:11.5px}.czGrid{grid-template-columns:repeat(3,1fr)}}
@media (min-width:760px),(max-height:500px) and (min-width:560px){#sheet:has(.czRoom) .box{max-width:1000px}.czRoom{flex-direction:row}.czStage{flex:0 0 43%;border-bottom:0;border-right:3px solid var(--line)}.czWork{padding-top:4px}.czTabs{padding-right:62px}}
`;
