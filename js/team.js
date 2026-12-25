/* =====================================================================
   Uni-mons — CHANGING YOUR TEAM
   Three ways, all a couple of taps, none needs a removal first:
     - the team strip at the top of the Unibox: tap a team Uni, then tap
       who takes its place (a Uni in the list, or another team Uni to trade
       places with it). The first Uni leads.
     - Swap beside each Uni on the Team page: opens the strip with it picked.
     - Swap into team on a Uni's own page or its hold menu: pick who leaves.
   The new Uni takes over the old one's place in the order. Every change can
   be undone for a while.
   Words and settings: UNIBOX.team in data.js. Guide: docs/UNIBOX.md, "Your
   team". Preview: mythicals.html?view=team (also box and stats).

   Only S.party changes here (Uni ids in order, first = lead), so buddy, eggs,
   trades and running auto battles are left alone. Nothing changes during a
   battle (ctx.teamBusy).
   ===================================================================== */
const DEF = { undoSeconds: 60, words: { hint: 'Tap a team Uni to swap it.', pick: 'Tap who takes {name}\'s place.', pickEmpty: 'Tap a Uni to add it to your team.', add: 'Add to team', swapIn: 'Swap into team', swap: 'Swap', stats: 'Stats', out: 'Take out', cancel: 'Cancel', undo: 'Undo', addSlot: 'Add a Uni', lead: 'Lead', whoLeaves: 'Who makes room for {name}?', swapped: '{name} is in for {out}.', moved: '{name} and {out} traded places.', added: '{name} joined your team.', removed: '{name} left the team.', leads: '{name} leads the team now.', undone: 'Your team is back as it was.', busy: 'Finish your battle first.' } };
const C = () => (typeof UNIBOX !== 'undefined' && UNIBOX.team) || {};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* the player's words for a thing, plain text (escape it before it goes into html) */
export const word = (k, v = {}) => (C().words?.[k] ?? DEF.words[k] ?? '').replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
let X = null;
let PICK = null;   // the team place being swapped: 0 = lead ... (null: none)
let LAST = null;   // the last change: { before, after, text, at }

const CSS = `
.tmStrip{position:sticky;top:-12px;z-index:3;margin:-12px -16px 10px;padding:10px 12px 8px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 20%,transparent)}
.tmSlots{display:grid;grid-template-columns:repeat(var(--n,6),minmax(0,1fr));gap:5px}
.tmSlot{position:relative;min-width:0;padding:2px 2px 5px;border:2px solid var(--fc);border-radius:12px;background:var(--panel2);color:var(--txt);font-size:10.5px;font-weight:700;line-height:1.15;text-align:center;touch-action:manipulation}
.tmSlot img{display:block;width:100%;max-width:46px;aspect-ratio:1;margin:0 auto;pointer-events:none}.tmSlot.tired img{filter:grayscale(1) opacity(.6)}
.tmSlot .ld{position:absolute;left:-3px;top:-6px;padding:0 5px;border-radius:7px;background:var(--fc);color:#fff;font-size:9.5px;line-height:14px}
.tmSlot.sel{border-color:#ffb300;box-shadow:0 0 0 2.5px #ffb300;background:color-mix(in srgb,#ffb300 26%,var(--panel2))}
.tmSlot.free{border-style:dashed;border-color:color-mix(in srgb,var(--txt) 35%,transparent);font-size:22px;color:var(--mute);min-height:60px}
.tmSlot.new{animation:tmIn .45s ease-out}@keyframes tmIn{0%{transform:scale(.6)}60%{transform:scale(1.12)}100%{transform:none}}
.tmHp{display:block;height:4px;margin:3px 3px 0;border-radius:3px;overflow:hidden;background:color-mix(in srgb,var(--txt) 20%,transparent)}.tmHp i{display:block;height:100%;border-radius:3px}
.tmBar{display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;min-height:32px;margin-top:6px;font-size:13.5px;font-weight:600;line-height:1.2}.tmBar .x{padding:2px 0;width:34px}.tmBar span{flex:1 1 84px;min-width:0;overflow-wrap:anywhere}
.tmBar button{min-height:34px;padding:2px 9px;border-radius:999px;border:2px solid var(--line);background:var(--panel2);color:var(--txt);font-size:13px;font-weight:700}.tmBar .undo{background:#ffd84a;color:#1e1a24}
.ubCard .pk{display:none}.ubGrid.pick .pk{display:block}.ubCard .pk .tag{font-size:9.5px;padding:0 5px}.ubGrid.pick .pips{display:none}.ubGrid.pick .ubCard{border-color:#ffb300}
.tmRow{display:flex;gap:6px;align-items:stretch;margin-bottom:8px}.tmRow>.row{flex:1;min-width:0;margin:0}.tmRow>.btn{flex:none;padding:4px 11px;font-size:14px;line-height:1.1}.tmRow small{display:block;margin-bottom:3px;font-size:11px;color:light-dark(var(--fc),var(--mute))}
.tmNote{padding:6px 10px;margin:0 0 8px;border-radius:12px;background:var(--panel2)}
#modal.tmCard h3{margin:4px 0 10px;font-size:19px;line-height:1.2}
.tmIn1{display:flex;align-items:center;justify-content:center;gap:10px;text-align:left;font-size:13px;line-height:1.35}.tmIn1 img{width:72px;height:72px}
.tmOut{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-bottom:12px}
.tmOut button{position:relative;min-width:0;padding:4px 3px 7px;border:2px solid var(--line);border-radius:14px;background:var(--panel2);color:var(--txt);font-size:12px;line-height:1.25;touch-action:manipulation}
.tmOut img{display:block;width:58px;height:58px;margin:0 auto}.tmOut b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tmOut .tag{font-size:9.5px;padding:0 5px}.tmOut .ld{position:absolute;left:-2px;top:-7px;padding:0 6px;border-radius:8px;background:var(--fc);color:#fff;font-size:10px;font-weight:700;line-height:16px}
.tmOut .tired img{filter:grayscale(1) opacity(.6)}`;
function ensureCss() { if (typeof document === 'undefined' || document.getElementById('tmCss')) return; const st = document.createElement('style'); st.id = 'tmCss'; st.textContent = CSS; document.head.appendChild(st); }

/* ------------------------------ the team itself ------------------------------ */
const size = () => X.TUNING.partySize;
export const full = () => X.S().party.length >= size();
export const picked = () => PICK;
export const pickSlot = (i) => { PICK = i == null || i < 0 ? null : i; };
/* every team change goes through here. next: the new list of ids; text: what the player reads */
export function change(next, text) {
  const S = X.S(), own = new Set(S.unis.map((u) => u.uid));
  if (X.teamBusy?.()) { X.toast(word('busy')); return false; }
  next = [...new Set(next)].filter((id) => own.has(id)).slice(0, size()); if (!next.length || next.join() === S.party.join()) return false;
  LAST = { before: S.party.slice(), after: next, text, at: Date.now() }; S.party = next.slice(); X.save(); return true;
}
/* put Uni u in place i. In the team already: the two trade places. */
export function place(i, u) {
  const S = X.S(), was = X.byUid(S.party[i]), next = S.party.slice(), j = next.indexOf(u.uid); if (was === u) return false;
  if (!was) { if (j >= 0) return false; next.push(u.uid); return change(next, word('added', { name: X.nameOf(u) })); }
  if (j >= 0) next[j] = was.uid; next[i] = u.uid;
  return change(next, word(j >= 0 ? 'moved' : 'swapped', { name: X.nameOf(u), out: X.nameOf(was) }));
}
export const add = (u) => !full() && !X.S().party.includes(u.uid) && change([...X.S().party, u.uid], word('added', { name: X.nameOf(u) }));
export const remove = (u) => X.S().party.length > 1 && change(X.S().party.filter((x) => x !== u.uid), word('removed', { name: X.nameOf(u) }));
export const lead = (u) => change([u.uid, ...X.S().party.filter((x) => x !== u.uid)], word('leads', { name: X.nameOf(u) }));
/* undo works until the team changes some other way, a Uni in it is gone, or the time is up */
const fresh = () => LAST && X.S().party.join() === LAST.after.join() && LAST.before.every((id) => X.byUid(id)) && Date.now() - LAST.at < (C().undoSeconds ?? DEF.undoSeconds) * 1000;
export function undo() {
  if (!fresh()) { LAST = null; return false; } if (X.teamBusy?.()) { X.toast(word('busy')); return false; }
  X.S().party = LAST.before.slice(); LAST = null; X.save(); X.toast(word('undone')); return true;
}
/* "X is in for Y. Undo" (or nothing); wireUndo(root, redraw) makes the button work */
export const undoHtml = () => (fresh() ? `<div class="tmBar tmNote"><span>${esc(LAST.text)}</span><button data-tm="undo" class="undo">${esc(word('undo'))}</button></div>` : '');
export function wireUndo(root, redraw) { const b = root.querySelector('.tmNote [data-tm=undo]'); if (b) b.onclick = () => { undo(); redraw(); }; }

/* ------------------------------ pieces ------------------------------ */
export function hpBar(u) {
  const max = X.stats(u).hp, p = Math.max(0, Math.min(100, u.hp / max * 100));
  return `<span class="tmHp"><i style="width:${p}%;background:${p > 50 ? '#3fc85a' : p > 20 ? '#f0b400' : '#e8402a'}"></i></span>`;
}
const img = (u) => `<img alt="" decoding="async" src="${X.thumb(u.sid, u.shiny)}">`;

/* ------------------------------ the strip in the Unibox ------------------------------ */
export function stripHtml(justIn) {
  const S = X.S(), n = size(), w = (k, v) => esc(word(k, v)), team = S.party.map(X.byUid);
  const slots = Array.from({ length: n }, (_, i) => { const u = team[i]; if (!u) return i === team.length ? `<button class="tmSlot free${PICK === i ? ' sel' : ''}" data-slot="${i}" aria-label="${w('addSlot')}">+</button>` : '<span></span>';
    return `<button class="tmSlot${PICK === i ? ' sel' : ''}${u.hp <= 0 ? ' tired' : ''}${justIn?.includes(u.uid) ? ' new' : ''}" data-slot="${i}" aria-pressed="${PICK === i}" aria-label="${esc(X.nameOf(u))}, level ${u.lvl}">${i ? '' : `<span class="ld">${w('lead')}</span>`}${img(u)}Lv ${u.lvl}${hpBar(u)}</button>`; }).join('');
  const u = PICK == null ? null : team[PICK], btn = (k, id, c = '') => `<button data-tm="${id}" class="${c}">${w(k)}</button>`;
  const bar = PICK != null ? `<span>${u ? w('pick', { name: X.nameOf(u) }) : w('pickEmpty')}</span>${u ? btn('stats', 'stats') + (team.length > 1 ? btn('out', 'out') : '') : ''}<button data-tm="cancel" class="x" aria-label="${w('cancel')}">✕</button>`
    : fresh() ? `<span>${esc(LAST.text)}</span>${btn('undo', 'undo', 'undo')}` : `<span>${w('hint')}</span>`;
  return `<div class="tmSlots" style="--n:${n}">${slots}</div><div class="tmBar" aria-live="polite">${bar}</div>`;
}
/* el: the .tmStrip. on.changed(before, after) after any team change, on.mode() when picking starts or stops, on.stats(u) */
export function wireStrip(el, on) {
  ensureCss(); const S = X.S;
  const draw = (justIn) => { el.innerHTML = stripHtml(justIn); on.mode(PICK != null); };
  const run = (f) => { const before = S().party.slice(); if (!f()) { draw(); return false; } PICK = null; const after = S().party; draw(after.filter((id, i) => before[i] !== id)); on.changed(before, after); return true; };
  el.onclick = (e) => {
    const s = e.target.closest('[data-slot]'), b = e.target.closest('[data-tm]');
    if (s) { const i = +s.dataset.slot, u = X.byUid(S().party[i]); if (PICK == null || PICK === i || !u || !X.byUid(S().party[PICK])) { PICK = PICK === i ? null : i; return draw(); } return run(() => place(PICK, u)); }
    if (!b) return; const u = X.byUid(S().party[PICK]);
    if (b.dataset.tm === 'undo') run(undo); else if (b.dataset.tm === 'cancel') { PICK = null; draw(); } else if (b.dataset.tm === 'out') run(() => remove(u)); else if (b.dataset.tm === 'stats') { PICK = null; on.stats(u); }
  };
  draw();
  return { draw, choose: (u) => run(() => place(PICK, u)) };
}

/* ------------------------------ "who makes room?" (from a Uni's page or its hold menu) ------------------------------ */
/* resolves true when u is in the team */
export async function swapIn(u) {
  ensureCss(); const S = X.S(); if (S.party.includes(u.uid)) return false; if (!full()) return add(u); if (X.teamBusy?.()) { X.toast(word('busy')); return false; }
  const facts = (x) => `Lv ${x.lvl} · ${X.powerHtml(x)}<div>${X.typeTags(x)}</div>`;
  const v = await X.card(`<div class="tmIn1">${img(u)}<div>${facts(u)}</div></div><h3>${esc(word('whoLeaves', { name: X.nameOf(u) }))}</h3>
    <div class="tmOut">${S.party.map((id, i) => { const x = X.byUid(id); return `<button data-v="${esc(id)}" class="${x.hp <= 0 ? 'tired' : ''}">${i ? '' : `<span class="ld">${esc(word('lead'))}</span>`}${img(x)}<b>${esc(X.nameOf(x))}</b>${facts(x)}${hpBar(x)}</button>`; }).join('')}</div>
    <div class="btns"><button class="btn" data-v="">${esc(word('cancel'))}</button></div>`, 'tmCard');
  const i = v ? X.S().party.indexOf(v) : -1; return i >= 0 && X.byUid(u.uid) === u && place(i, u);
}

/* ------------------------------ the Team page ------------------------------ */
export function showTeam() {
  ensureCss(); const S = X.S(), team = S.party.map(X.byUid).filter(Boolean), n = S.unis.length, w = (k) => esc(word(k)), swap = n > 1;
  const body = X.openSheet(`Team (${team.length}/${size()})`, `${X.eggsButton()}${undoHtml()}${team.map((u, i) => `<div class="tmRow">${X.unisRow(u)}${swap ? `<button class="btn" data-swap="${i}" aria-label="${w('swap')} ${esc(X.nameOf(u))}">${i ? '' : `<small>${w('lead')}</small>`}${w('swap')}</button>` : ''}</div>`).join('')}
    ${!full() && n > team.length ? `<button class="row" data-swap="${team.length}" style="justify-content:center;font-weight:700">+ ${w('addSlot')}</button>` : ''}
    <button class="row" id="goBox" style="justify-content:space-between"><div class="info"><div class="name">Unibox</div><div class="sub">All ${n} Uni${n === 1 ? '' : 's'} you own: sort, search, stats, team</div></div><span class="btn primary" style="display:inline-flex;align-items:center">Open</span></button>`);
  body.querySelectorAll('.row[data-uid]').forEach((el) => el.onclick = () => X.showUni(X.byUid(el.dataset.uid), 'team'));
  body.querySelectorAll('[data-swap]').forEach((b) => b.onclick = () => X.showUnibox(false, +b.dataset.swap));
  wireUndo(body, showTeam); const eggs = body.querySelector('#goEggs'); if (eggs) eggs.onclick = X.showEggs; body.querySelector('#goBox').onclick = () => X.showUnibox();
  X.setSheetRefresh(showTeam); return body;
}
export function init(ctx) { X = ctx; PICK = null; LAST = null; ensureCss(); }
