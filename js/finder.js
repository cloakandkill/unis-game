/* =====================================================================
   Uni-mons — FINDING A UNI
   One slim bar to search, sort and filter your Unis, and the page where you
   pick one for a trade. The Unibox and trading use the same bar, the same
   sorts and filters (js/unibox.js) and the same cards.
     bar(el, st, o)   : draws the bar. st = { sort, dir, f } is the caller's own
                        memory; o.change() runs after every change.
     hit(text, query) : does a Uni's search text match what was typed?
     pick(o)          : a full page to pick one Uni (trading), resolves to it or null.
   Settings and words: UNIBOX.finder in data.js. Guide: docs/UNIBOX.md, "Finding
   a Uni". Preview: mythicals.html?view=trade (also view=box).
   ===================================================================== */
const DEF = { filters: { box: ['team', 'fav', 'shiny', 'evo'], trade: ['shiny', 'spare', 'extra', 'fav'] }, labels: {}, words: { search: 'Search', sort: 'Sort', filters: 'Filters', show: 'Show', type: 'Type', rarity: 'Rarity', land: 'Land', clear: 'Clear', none: 'No Unis match.', count: '{n} Unis', some: '{n} of {all}', get: 'You get', hint: 'Tap the Uni you want to trade.', offer: 'Offer', send: 'Trade', locked: 'In a trade', blocked: "This Uni can't be traded right now.", team: 'on your team', lead: 'leads your team', buddy: 'your buddy', fav: 'a favourite', shiny: 'shiny', last: 'your only one of this form' } };
const C = () => (typeof UNIBOX !== 'undefined' && UNIBOX.finder) || {};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const word = (k, v = {}) => (C().words?.[k] ?? DEF.words[k] ?? '').replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
const label = (id) => C().labels?.[id] ?? id;
export const tradeSort = () => C().tradeSort;
let X = null;

const CSS = `
.ufBar{display:flex;align-items:center;height:44px;padding:0 4px 0 12px;border:2px solid var(--line);border-radius:999px;background:var(--panel2)}
.ufBar:focus-within{box-shadow:0 0 0 2.5px color-mix(in srgb,#ffb300 70%,transparent)}
.ufBar>svg{flex:none;width:17px;height:17px;opacity:.6}
.ufBar input{flex:1;min-width:0;height:100%;margin:0;padding:0 4px 0 8px;border:0;outline:0;background:none;color:var(--txt);font:inherit;font-size:16px;-webkit-appearance:none;appearance:none}
.ufBar input::-webkit-search-cancel-button{display:none}.ufBar input::placeholder{color:var(--mute);opacity:1}
.ufBar button{flex:none;height:34px;border:0;border-radius:999px;background:none;color:var(--txt);font-size:13.5px;font-weight:700;touch-action:manipulation}
.ufX{width:32px;font-size:15px!important;opacity:.7}.ufX.hidden{display:none}
.ufSort{padding:0 10px;white-space:nowrap}.ufBar .on{background:var(--fc);color:#fff}
.ufSort,.ufFil{margin-left:3px;box-shadow:0 0 0 1.5px color-mix(in srgb,var(--txt) 22%,transparent) inset}.ufFil{position:relative;width:38px;display:grid;place-items:center}.ufFil svg{width:18px;height:18px}
.ufFil b{position:absolute;top:-5px;right:-3px;min-width:17px;padding:0 3px;border-radius:9px;background:#e8402a;color:#fff;font-size:11px;line-height:17px}
.ufPanel{display:grid;gap:7px;padding-top:9px}.ufPanel:empty{display:none}
.ufRow{display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:1px 16px}.ufRow::-webkit-scrollbar{display:none}.ufRow.wrap{flex-wrap:wrap}
.ufRow small{flex:none;min-width:42px;color:var(--mute);font-size:12px;font-weight:700}
.ufChip{flex:none;min-height:34px;padding:3px 12px;border-radius:999px;border:2px solid color-mix(in srgb,var(--c,var(--txt)) 45%,transparent);background:var(--panel2);color:var(--txt);font-size:13px;font-weight:700;white-space:nowrap;touch-action:manipulation}
.ufChip.on{background:var(--c,#ffd84a);border-color:var(--line);color:#1e1a24}.ufChip.on.dk{color:#fff}
.ufCount{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-height:22px;margin:6px 2px;font-size:13px;color:var(--mute)}
.ufCount button{min-height:26px;padding:0 9px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--txt) 30%,transparent);background:none;color:var(--txt);font-size:12.5px;font-weight:700}
.ufTop{position:sticky;top:-12px;z-index:3;margin:-8px -16px 8px;padding:8px 16px 2px;background:var(--panel)}
.ufGet{display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:6px 12px;border:2px dashed color-mix(in srgb,var(--txt) 25%,transparent);border-radius:14px;font-size:13px;line-height:1.35;text-align:left}.ufGet img{width:52px;height:52px;flex:none}.ufGet b{font-size:15px}.ufGet>div{min-width:0}
.ufNote{margin:0 0 10px;font-size:14px;color:var(--mute)}
.ubGrid.tr .pk{display:block}.ubGrid.tr .pk .tmHp,.ubGrid.tr .pips,.ubGrid.tr .ce{display:none}
.ubCard .rl{display:none}.ubGrid.tr .rl{display:block;font-weight:700;font-size:11px;color:color-mix(in srgb,var(--rc) 62%,var(--txt))}.ubGrid.tr .tlFoil .rl{color:#fff}
.ubCard .why{position:absolute;left:4px;right:4px;top:34px;padding:2px 4px;border-radius:8px;background:rgba(20,14,28,.86);color:#fff;font-size:11px;font-weight:700}
.ubCard.no img{filter:grayscale(1) opacity(.45)}.ubCard.no .n,.ubCard.no .s,.ubCard.no .pk,.ubCard.no .rl{opacity:.55}
.ubCard.sel{border-color:#ffb300!important;box-shadow:0 0 0 3px #ffb300!important}
.ubCard .hb{color:#f0a020;font-size:12px;line-height:14px}
.ufGo{position:sticky;bottom:calc(-1*(env(safe-area-inset-bottom) + 20px));z-index:3;display:flex;align-items:center;gap:10px;margin:12px -16px calc(-1*(env(safe-area-inset-bottom) + 20px));padding:8px 16px calc(env(safe-area-inset-bottom) + 10px);background:var(--panel);border-top:2px solid var(--line);font-size:13px;line-height:1.3}
.ufGo img{width:46px;height:46px;flex:none}.ufGo>div{flex:1;min-width:0;overflow-wrap:anywhere}.ufGo b{font-size:15px}.ufGo .btn{flex:none}.ufGo .warn{display:block;font-weight:700;color:light-dark(#a8480c,#ffc26a)}
#sheet:has(.ufBar input:focus) .ufGo.none{display:none}#sheet:has(.ufBar input:focus) .tmStrip{position:static}
.ufGo.none{justify-content:center;color:var(--mute);padding-top:12px}`;
function ensureCss() { if (typeof document === 'undefined' || document.getElementById('ufCss')) return; const st = document.createElement('style'); st.id = 'ufCss'; st.textContent = CSS; document.head.appendChild(st); }

/* ------------------------------ searching ------------------------------
   Every word typed has to fit: the start of any word below, or any part of the name. A number is a level. */
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function textOf(u) {
  const S = X.S(), sp = X.SPECIES[u.sid], name = plain(`${X.nameOf(u)} ${sp.name}`), land = LANDS[u.caughtLand || sp.land]?.name || '';
  const more = [...X.typesOf(u).map((t) => TYPES[t]?.label), land, RARITY[sp.rarity]?.label, u.shiny ? 'shiny' : '', u.fav ? 'favourite favorite' : '', S.party.includes(u.uid) ? 'team' : '', S.buddy === u.uid ? 'buddy' : ''];
  return { name, words: `${name} ${plain(more.filter(Boolean).join(' '))}`.split(/[^a-z0-9]+/), lvl: String(u.lvl) };
}
export const tokens = (q) => plain(q || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const hit = (t, toks) => toks.every((k) => t.name.includes(k) || (/^\d+$/.test(k) ? t.lvl === k : t.words.some((w) => w.startsWith(k))));

/* ------------------------------ the bar ------------------------------ */
const ICON = { find: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5"/></svg>',
  fil: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 5.5h15M5.5 10h9M8.5 14.5h3"/></svg>' };
const onFlags = (st, place) => flags(place).filter((id) => st.f[id]);
const flags = (place) => C().filters?.[place] ?? DEF.filters[place] ?? [];
const KINDS = { type: () => TYPES, rarity: () => RARITY, land: () => LANDS };
const active = (st, place) => [...onFlags(st, place), ...Object.keys(KINDS).filter((k) => st.f[k])];
const nameFor = (st, k) => (KINDS[k] ? (KINDS[k]()[st.f[k]]?.label || KINDS[k]()[st.f[k]]?.name || '') : label(k));
/* o.focus(): the player starts typing (the page moves the bar to the top, so the Unis show above the keyboard)
   o: { place: 'box' | 'trade' (which filters), sorts: () => list, tap(id): a sort was tapped, change(), count: element for "12 of 300" } */
export function bar(el, st, o) {
  ensureCss(); let open = '';   // '', 'sort' or 'fil'
  el.innerHTML = `<div class="ufBar" role="search">${ICON.find}<input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(word('search'))}" aria-label="${esc(word('search'))}" value="${esc(st.f.q || '')}"><button class="ufX" data-uf="x" aria-label="${esc(word('clear'))}">✕</button><button class="ufSort" data-uf="sort"></button><button class="ufFil" data-uf="fil" aria-label="${esc(word('filters'))}"></button></div><div class="ufPanel"></div>`;
  const q = el.querySelector('input'), $ = (s) => el.querySelector(s);
  const chip = (attr, id, text, on, colour) => `<button class="ufChip${on ? ' on' : ''}${colour && dark(colour) ? ' dk' : ''}" data-${attr}="${esc(id)}" aria-pressed="${on}"${colour ? ` style="--c:${colour}"` : ''}>${esc(text)}</button>`;
  const row = (k, kids) => `<div class="ufRow"><small>${esc(word(k))}</small>${kids}</div>`;
  const draw = () => {
    const n = active(st, o.place).length, s = o.sorts().find((x) => x.id === st.sort), arrow = st.dir === 'asc' ? '▲' : '▼';
    $('.ufX').classList.toggle('hidden', !q.value); $('.ufSort').textContent = `${s?.label || word('sort')} ${arrow}`; $('.ufSort').setAttribute('aria-label', `${word('sort')}: ${s?.label || ''}`);
    for (const [c, k] of [['.ufSort', 'sort'], ['.ufFil', 'fil']]) { $(c).classList.toggle('on', open === k); $(c).setAttribute('aria-expanded', open === k); }
    $('.ufFil').innerHTML = ICON.fil + (n ? `<b>${n}</b>` : '');
    const P = $('.ufPanel'), was = [...P.querySelectorAll('.ufRow')].map((r) => r.scrollLeft);
    P.innerHTML = open === 'sort' ? `<div class="ufRow wrap">${o.sorts().map((x) => chip('sort', x.id, x.label + (x.id === st.sort ? ' ' + arrow : ''), x.id === st.sort)).join('')}</div>`
      : open === 'fil' ? row('show', flags(o.place).map((id) => chip('tog', id, label(id), !!st.f[id])).join('')) + Object.keys(KINDS).map((k) => row(k, (k === 'land' && typeof LAND_ORDER !== 'undefined' ? LAND_ORDER : Object.keys(KINDS[k]())).map((id) => { const v = KINDS[k]()[id]; return chip(k, id, v.label || v.name, st.f[k] === id, v.colour); }).join(''))).join('') : '';
    P.querySelectorAll('.ufRow').forEach((r, i) => { r.scrollLeft = was[i] || 0; });
  };
  const changed = () => { draw(); o.change(); };
  let wait = null; const typed = () => { clearTimeout(wait); wait = null; st.f.q = q.value; changed(); };
  q.oninput = () => { $('.ufX').classList.toggle('hidden', !q.value); clearTimeout(wait); wait = setTimeout(typed, 120); };
  q.onfocus = () => { if (open) { open = ''; draw(); } o.focus?.(); };
  q.onkeydown = (e) => { if (e.key === 'Enter') { if (wait) typed(); q.blur(); } };
  const clear = () => { clearTimeout(wait); q.value = ''; st.f = {}; changed(); };
  el.onclick = (e) => {
    const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
    if (d.uf === 'x') { q.value = ''; typed(); q.focus(); } else if (d.uf) { open = open === d.uf ? '' : d.uf; if (open) q.blur(); draw(); }
    else if (d.sort) { const same = d.sort === st.sort; o.tap(d.sort); if (!same) open = ''; changed(); }   // a new sort closes the row; the same one flips and stays
    else if (d.tog) { st.f[d.tog] = !st.f[d.tog]; changed(); } else for (const k of Object.keys(KINDS)) if (d[k]) { st.f[k] = st.f[k] === d[k] ? undefined : d[k]; changed(); }
  };
  if (o.count) o.count.onclick = (e) => { const b = e.target.closest('[data-off]'); if (!b) return; if (b.dataset.off === '*') return clear(); st.f[b.dataset.off] = undefined; changed(); };
  draw();
  /* "12 of 300", then each filter that is on (tap one to take it off) */
  return { draw, clear, close: () => { if (open) { open = ''; draw(); } }, count(n, all, extra = '') { const a = active(st, o.place); o.count.innerHTML = `<span>${esc(n === all ? word('count', { n: all }) + extra : word('some', { n, all }))}</span>${a.map((k) => `<button data-off="${k}">${esc(nameFor(st, k))} ✕</button>`).join('')}${a.length > 1 || (a.length && st.f.q) ? `<button data-off="*">${esc(word('clear'))}</button>` : ''}`; } };
}
const dark = (hex) => { const m = /^#(..)(..)(..)$/.exec(hex); if (!m) return false; const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16)); return r * .299 + g * .587 + b * .114 < 140; };

/* ------------------------------ picking a Uni for a trade ------------------------------
   o: { title, note, who: whose trade it is (your search stays while you go back and forth with the same friend),
        get: the Uni you would receive (optional), go: the button's word, block(u): '' or why it can't go,
        hint: the line before a Uni is tapped, plain: true leaves out the trade warnings (ranked teams, js/ranked.js) } */
export function pick(o) {
  return new Promise((res) => {
    ensureCss(); const S = X.S(), st = X.tradeState(o.who); let sel = null;
    const line = (u) => `<b>${X.nameHtml(u)}</b> Lv ${u.lvl} · ${X.powerHtml(u)}`;
    const body = X.openSheet(o.title, `${o.note ? `<p class="ufNote">${esc(o.note)}</p>` : ''}${o.get ? `<div class="ufGet"><img alt="" src="${X.thumb(o.get.sid, o.get.shiny)}"><div>${esc(word('get'))}: ${line(o.get)}<br>${X.typeTags(o.get)} ${X.rarityTag(X.SPECIES[o.get.sid])}</div></div>` : ''}
      <div class="ufTop"><div id="ufBar"></div><div class="ufCount" id="ufCount"></div></div><div class="ubGrid tr" id="ufGrid"></div><button class="btn ubMore hidden" id="ufMore">Show more</button><div class="ufGo none" id="ufGo"></div>`);
    const why = (u) => (o.block ? o.block(u) : ''), forms = {}; for (const u of S.unis) forms[u.sid] = (forms[u.sid] || 0) + 1;
    const list = X.lister(body, { grid: '#ufGrid', more: '#ufMore' }, st, (u) => X.cardHtml(u, S, { why: why(u), sel: sel === u, buddy: S.buddy === u.uid }));
    const go = body.querySelector('#ufGo'), grid = body.querySelector('#ufGrid');
    const drawGo = () => {
      go.classList.toggle('none', !sel); if (!sel) { go.textContent = o.hint || word('hint'); return; }
      const w = o.plain ? '' : [S.party[0] === sel.uid ? 'lead' : S.party.includes(sel.uid) ? 'team' : '', S.buddy === sel.uid ? 'buddy' : '', sel.fav ? 'fav' : '', sel.shiny ? 'shiny' : '', forms[sel.sid] === 1 ? 'last' : ''].filter(Boolean).map((k) => word(k)).join(', ');
      go.innerHTML = `<img alt="" src="${X.thumb(sel.sid, sel.shiny)}"><div>${line(sel)}${w ? `<span class="warn">${esc(w[0].toUpperCase() + w.slice(1))}</span>` : ''}</div><button class="btn gold">${esc(o.go || word('offer'))}</button>`;
      go.querySelector('.btn').onclick = () => { const u = sel; if (X.byUid(u.uid) !== u || why(u)) { X.toast(why(u) || word('blocked')); sel = null; drawGo(); return fill(); } list.stop(); X.setSheetCancel(null); X.closeSheet(); X.tradeDone(); res(u); };
    };
    const fill = () => { const l = X.sortUnis(X.filterUnis(S.unis, st.f), st.sort, st.dir); if (sel && !l.includes(sel)) { sel = null; drawGo(); } list.fill(l, word('none')); b.count(l.length, S.unis.length); X.saveTrade(); };
    const at = () => Math.max(0, grid.offsetTop - body.querySelector('.ufTop').offsetHeight - body.offsetTop - 8);   // scrolled so the bar has just reached the top
    const b = bar(body.querySelector('#ufBar'), st, { place: 'trade', sorts: X.sorts, tap: (id) => X.tapSort(id, st), focus: () => { list.scroller.scrollTop = at(); }, change: () => { const top = at(); fill(); if (list.scroller.scrollTop > top) list.scroller.scrollTop = top; }, count: body.querySelector('#ufCount') });
    grid.addEventListener('contextmenu', (e) => e.preventDefault());
    grid.onclick = (e) => {
      const c = e.target.closest('.ubCard'), u = c && X.byUid(c.dataset.uid); if (!u) return; document.activeElement?.blur?.();
      if (why(u)) return X.toast(why(u)); grid.querySelector('.sel')?.classList.remove('sel'); sel = sel === u ? null : u; c.classList.toggle('sel', sel === u); drawGo();
    };
    X.setSheetCancel(() => { list.stop(); res(null); });
    fill(); drawGo();
  });
}
export function init(ctx) { X = ctx; ensureCss(); }
