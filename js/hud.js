/* =====================================================================
   Uni-mons: THE MAP SCREEN'S BUTTONS (where they sit, and their colours)
   Settings: TUNING.hud in js/data.js. Guide: docs/DESIGNER-GUIDE.md, "Map screen".
   Preview every map, phone size, light and dark: open map.html.
   ===================================================================== */
const $ = (s) => document.querySelector(s);
/* the land name at the top right is never cut. When it and your name don't fit side by side: the land's
   text gets a little smaller (down to TUNING.hud.landNameMinPx), then your name gives way with "..."
   (down to TUNING.hud.playerNameMinPx wide), and as a last resort the land name takes two lines */
export function fitLandName(force) {
  const el = $('#landname'), chip = $('#landchip'), me = $('#mename'), right = $('#hud .right'); if (!el || !chip || !me || !right) return;
  const H = TUNING.hud || {}, key = [el.textContent, me.textContent, innerWidth].join('|'); if (!force && el.dataset.fit === key) return;
  el.style.fontSize = me.style.maxWidth = ''; chip.classList.remove('wrap');
  const over = () => chip.getBoundingClientRect().width - right.getBoundingClientRect().width;   // more than 0: the land chip would reach under your name
  let px = parseFloat(getComputedStyle(el).fontSize) || 14; const min = H.landNameMinPx ?? 12;
  while (over() > 0 && px > min) { px = Math.max(min, px - .5); el.style.fontSize = px + 'px'; }
  if (over() > 0) me.style.maxWidth = `${Math.max(H.playerNameMinPx ?? 36, Math.floor(me.getBoundingClientRect().width - over()))}px`;
  if (over() > 0) chip.classList.add('wrap');
  el.dataset.fit = key;
}
/* ---------- keep the map's floating pieces from overlapping ----------
   Top, under the name / land chips (whose height changes with the land name, text size and
   screen width): the new-version bar, then the heal bar, then the compass (left) and the
   "My GPS" button (right); messages (toasts) start under all of them. Bottom, above the menu
   buttons: the camera/location cards, then the hint line, then the round buttons (Line Mode and
   above it the amulet left, auto battle right) with the faction button above. Re-run whenever any of them changes size
   or shows / hides. */
export function layoutHud() {
  const app = $('#app'); if (!app) return; fitLandName();
  const top0 = app.getBoundingClientRect().top, vis = (el) => el && !el.classList.contains('hidden') && el.style.display !== 'none' && el.offsetParent !== null;
  const bottomOf = (el) => el.getBoundingClientRect().bottom - top0, set = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };   // only write a change, so the watchers below don't loop
  let y = bottomOf($('#hud')) - 4;
  const place = (el) => { if (!vis(el)) return; set(el, 'top', `${Math.round(y + 6)}px`); y = bottomOf(el); };
  place($('#updBar')); place($('#healGuide'));
  const comp = document.querySelector('.thCompass'), gps = $('#syncGps'), H = TUNING.hud || {}, gap = H.gap ?? 6; let row = y;
  if (vis(gps)) { set(gps, 'top', `${Math.round(y + gap)}px`); row = Math.max(row, bottomOf(gps)); }
  if (vis(comp)) {
    // the compass sits just under your name (left); with the update or heal bar showing it goes under those.
    // It moves further down only if something on the right reaches over it.
    let t = (vis($('#updBar')) || vis($('#healGuide'))) ? y + gap : bottomOf($('#mechip')) + gap;
    const cl = comp.getBoundingClientRect().left, cr = cl + (comp.getBoundingClientRect().width || 64);
    for (const el of [$('#landchip'), document.querySelector('#hud .row2'), $('#exactchip')]) if (vis(el)) { const r = el.getBoundingClientRect(); if (r.left < cr + gap && r.right > cl - gap && r.bottom - top0 > t) t = r.bottom - top0 + gap; }
    set(comp, 'top', `${Math.round(t)}px`); row = Math.max(row, t + (comp.getBoundingClientRect().height || 64));
  }
  set($('#toasts'), 'top', `${Math.round(row + 6)}px`);
  // bottom: above the menu buttons
  const nav = $('#nav'), appH = app.getBoundingClientRect().height; if (!nav) return;
  let b = appH - (nav.getBoundingClientRect().top - top0);
  const lift = (el) => { if (!vis(el)) return; set(el, 'bottom', `${Math.round(b + 6)}px`); b += el.getBoundingClientRect().height + 6; };
  lift($('#permCard')); lift($('#locHelp')); lift($('#hint'));
  // the ⚔ button (right) sits above whatever is at the bottom; on the left your buddy, then the Line button, then the amulet
  if (vis($('#autoBtn'))) set($('#autoBtn'), 'bottom', `${Math.round(b + 6)}px`);
  let left = b + 6; for (const el of [$('#budBtn'), $('#lineBtn'), $('#amuBtn')]) if (vis(el)) { set(el, 'bottom', `${Math.round(left)}px`); left += el.offsetHeight + (H.buttonGap ?? 12); }
  placeDock(appH, b + 6, y, gps, comp, vis, bottomOf);
}
/* the faction button (with the leaderboards under it): above the round button on its side. No room there
   (a small phone with a card open)? It tries the other side, then drops the trophy half, then waits. */
let dockFull = 0;
function placeDock(appH, base, barsBottom, gps, comp, vis, bottomOf) {
  const d = $('#facDock'); if (!vis(d)) return;
  const H = TUNING.hud || {}, gap = H.gap ?? 6, set = (k, v) => { if (d.dataset[k] !== v) d.dataset[k] = v; };
  if (d.dataset.compact !== '1') dockFull = d.offsetHeight; else dockFull = dockFull || d.offsetHeight + 50;
  const half = ($('#facBtn')?.offsetHeight || 58) + 5, bars = vis($('#updBar')) || vis($('#healGuide'));
  const room = { right: [vis(gps) ? bottomOf(gps) : Math.max(barsBottom, bottomOf($('#hud .right'))), [$('#autoBtn')]], left: [Math.max(bars ? barsBottom : bottomOf($('#mechip')), vis(comp) ? bottomOf(comp) : 0), [$('#budBtn'), $('#lineBtn'), $('#amuBtn')]] };
  const first = H.factionSide === 'left' ? 'left' : 'right', other = first === 'left' ? 'right' : 'left'; let spot = null;
  for (const small of [false, true]) for (const side of [first, other]) {
    if (spot) break; const [top, under] = room[side], bottom = base + under.reduce((n, el) => n + (vis(el) ? el.offsetHeight + (H.buttonGap ?? 12) : 0), 0);
    if (appH - bottom - (small ? half : dockFull) >= top + gap) spot = { side, small, bottom };
  }
  set('room', spot ? '1' : '0'); if (!spot) return;
  set('side', spot.side); set('compact', spot.small ? '1' : '0');
  const px = `${Math.round(spot.bottom)}px`; if (d.style.bottom !== px) d.style.bottom = px;
}
/* the colours of the map's buttons, light and dark (TUNING.hud.colours in js/data.js) */
export function paintHud() {
  const C = TUNING.hud?.colours; if (!C?.light || !C?.dark || document.getElementById('hudColours')) return;
  const st = document.createElement('style'); st.id = 'hudColours';
  st.textContent = `:root{${Object.keys(C.light).map((k) => `--mb-${k}:light-dark(${C.light[k]},${C.dark[k] ?? C.light[k]})`).join(';')}}`;
  document.head.appendChild(st);
}
export function watchHud() {
  paintHud(); let queued = false; const go = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; layoutHud(); }); };
  const ids = ['#hud', '#updBar', '#healGuide', '#syncGps', '#permCard', '#locHelp', '#hint', '#nav', '#autoBtn', '#lineBtn', '#amuBtn', '#budBtn', '#facDock'];
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(go); for (const id of ids) if ($(id)) ro.observe($(id)); }
  if (typeof MutationObserver !== 'undefined') { const mo = new MutationObserver(go); for (const id of ids) if ($(id)) mo.observe($(id), { attributes: true, attributeFilter: ['class'], childList: true, subtree: id === '#hud' }); const c = document.querySelector('.thCompass'); if (c) mo.observe(c, { attributes: true, attributeFilter: ['style'] }); }
  document.fonts?.ready?.then(() => { fitLandName(true); go(); });   // measure again once the game's own lettering has loaded
  addEventListener('resize', go); setInterval(go, 2000);   // and now and then, for anything missed (the compass is made later)
  go();
}
