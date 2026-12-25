/* =====================================================================
   EPIC — UNIDEX
   Unis come in sets (UNIDEX.sets in data.js), each under its title. Every
   form of every Uni has its own entry: one row per evolution line,
   first form to final form, land by land, then the land's Unis that don't
   evolve (its Mythical, leader Uni and group boss).
   Settings: UNIDEX in data.js. Names: docs/UNI-NAMES.md. Guide: docs/UNIDEX.md.

   An entry is: caught (picture, name, how many), seen (greyed, with its
   name) or unknown (a dark shape and ???).
   What was caught is S.dex: { formId: how many }, kept by js/evolve.js
   (gained, evolve, repair). Challenges count forms the same way (UNI_COUNTS).
   game.js calls: init(ctx), show(); anything drawn by EVO.lineHtml becomes
   tappable with bindLine(element).
   ===================================================================== */
import * as EVO from './evolve.js?v=20261225.0057';
import * as HOL from './holidays.js?v=20261225.0057';
import * as UB from './unibox.js?v=20261225.0057';

const D = typeof UNIDEX !== 'undefined' ? UNIDEX : {};
let X = null;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
.dxTop{position:sticky;top:-12px;z-index:3;display:flex;gap:6px;overflow-x:auto;margin:-12px -16px 4px;padding:10px 12px 8px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 20%,transparent);scrollbar-width:none}.dxTop::-webkit-scrollbar{display:none}
.dxTop button{flex:none;min-height:40px;padding:3px 11px;border-radius:12px;border:2px solid var(--line);background:var(--panel2);font-size:12px;font-weight:700;line-height:1.15;color:var(--txt);white-space:nowrap}.dxTop small{display:block;font-weight:600;color:var(--mute)}
.dxSet{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:12px 2px 2px;font-size:20px;line-height:1.15}.dxSet small{flex:none;font-size:14px;color:var(--mute)}.dxTop .set{background:var(--fc);color:#fff}.dxTop .set small{color:inherit}
.dxLand h4{display:flex;justify-content:space-between;gap:8px;margin:14px 2px 8px}
.dxLines{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:8px}
.dxLine{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1px;padding:3px;border:2px solid color-mix(in srgb,var(--txt) 15%,transparent);border-radius:14px;background:var(--panel2);content-visibility:auto;contain-intrinsic-size:auto 112px}
.s4 .dxLine{grid-template-columns:repeat(4,minmax(0,1fr))}.dxLine.all{border-color:#e0a81a;box-shadow:0 0 0 1px #e0a81a inset}
.dxCell{position:relative;min-width:0;padding:12px 1px 4px;border:0;border-radius:10px;background:none;color:var(--txt);text-align:center;font-size:11px;line-height:1.15;touch-action:manipulation}
.dxCell img{display:block;width:100%;max-width:64px;aspect-ratio:1;margin:0 auto 2px;pointer-events:none}
.dxCell b{display:block;font-weight:700;overflow-wrap:anywhere}
.dxCell .no,.dxCell .ct{position:absolute;top:1px;font-size:9.5px;font-weight:700;color:var(--mute)}.dxCell .no{left:4px}.dxCell .ct{right:4px;color:var(--txt)}
.dxCell .sh{position:absolute;right:2px;top:13px}
.dxCell.seen img{filter:grayscale(1) opacity(.55)}.dxCell.seen b{color:var(--mute)}
.dxCell.un img{filter:brightness(0) opacity(.35)}.dxCell.un b{color:var(--mute)}`;
function ensureCss() { if (document.getElementById('dexCss')) return; const st = document.createElement('style'); st.id = 'dexCss'; st.textContent = CSS; document.head.appendChild(st); }

const cell = (S, sp) => {
  const n = EVO.owned(S, sp.id), st = n ? 'got' : EVO.known(S, sp.id) ? 'seen' : 'un', sh = !!S.shinies?.[sp.id];
  return `<button class="dxCell ${st}" data-sid="${sp.id}" aria-label="${st === 'un' ? 'Not found yet' : esc(sp.name)}">${D.numbers === false ? '' : `<span class="no">${EVO.dexNo(sp.id)}</span>`}${n > 1 ? `<span class="ct">×${n}</span>` : ''}${sh ? `<span class="sh">${ART.shinyBadge(12)}</span>` : ''}<img alt="" loading="lazy" decoding="async" src="${UB.thumb(sp.id, sh)}"><b>${st === 'un' ? esc(D.unknown || '???') : EVO.nameHtml(sp)}</b></button>`;
};
export function show() {
  ensureCss(); const S = X.S(), sets = EVO.dexSets(), lands = EVO.dexLands(), got = (l) => l.reduce((n, sp) => n + (EVO.owned(S, sp.id) ? 1 : 0), 0), row = (l, one) => `<div class="dxLine${got(l) === l.length ? ' all' : ''}${one ? ' one' : ''}">${l.map((sp) => cell(S, sp)).join('')}</div>`;
  const all = lands.flatMap((L) => [...L.lines.flat(), ...L.singles]);
  const count = (L) => { const l = [...L.lines.flat(), ...L.singles]; return `${got(l)}/${l.length}`; };
  const sum = (d) => { const l = d.lands.flatMap((L) => [...L.lines.flat(), ...L.singles]); return `${got(l)}/${l.length}`; };
  const t = X.now(), seasons = EVO.dexSeasons().filter((L) => L.lines.length && (HOL.revealed(L.id, t) || L.lines.flat().some((sp) => EVO.known(S, sp.id)))), on = (L) => HOL.isOn(L.id, t); seasons.sort((a, b) => on(b) - on(a));   // a holiday that's on comes first
  const sAll = seasons.flatMap((L) => L.lines.flat());
  const body = X.openSheet(`Unidex · ${got(all)}/${all.length}`, `<div class="dxTop">${sets.map((d) => (sets.length > 1 && d.title ? `<button data-land="${d.id}" class="set">${esc(d.title)}<small>${sum(d)}</small></button>` : '') + d.lands.map((L) => `<button data-land="${d.id}_${L.id}" style="border-color:${LANDS[L.id].colour}">${esc(LANDS[L.id].name)}<small>${count(L)}</small></button>`).join('')).join('')}${seasons.length ? `<button data-land="season" style="border-color:${seasons[0].holiday.colour}">Seasonal<small>${got(sAll)}/${sAll.length}</small></button>` : ''}</div>
    <div id="dxAll">${sets.map((d) => (d.title ? `<h3 class="dxSet" id="dx_${d.id}"><span>${esc(d.title)}</span><small>${sum(d)}</small></h3>` : '') + d.lands.map((L) => `<section class="dxLand" id="dx_${d.id}_${L.id}"><h4 style="color:${LANDS[L.id].colour}"><span>${esc(LANDS[L.id].name)}</span><span>${count(L)}</span></h4><div class="dxLines">${L.lines.map((l) => row(l)).join('')}</div>${L.singles.length ? `<h4><span>${esc(D.singles || "Don't evolve")}</span></h4><div class="dxLines">${row(L.singles, true)}</div>` : ''}</section>`).join('')).join('')}
    ${seasons.length ? `<section class="dxLand" id="dx_season"><h4><span>${esc(D.seasonal || 'Seasonal Unis')}</span><span>${got(sAll)}/${sAll.length}</span></h4><p class="note" style="margin-top:0">They come only during their holiday event and are counted apart, so your Unidex can be complete without them. New ones appear here when their holiday starts.</p>${seasons.map((L) => `<h4 style="color:${L.holiday.colour}"><span>${esc(L.holiday.name)}<small style="display:block;font-weight:600;color:var(--mute)">${esc(HOL.whenText(L.id, t))}</small></span><span>${count(L)}</span></h4><div class="dxLines s4">${L.lines.map((l) => row(l)).join('')}</div>`).join('')}</section>` : ''}</div>
    <p class="note">Each row is one evolution line, first form to final form. Grey: seen, not caught yet. Gold frame: you've had every form. ${ART.shinyBadge(14)} You've had a shiny one.</p>`);
  body.querySelectorAll('[data-land]').forEach((b) => b.onclick = () => { const sc = body.closest('.body') || body, el = body.querySelector('#dx_' + b.dataset.land); if (el) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - (body.querySelector('.dxTop')?.offsetHeight || 0); });
  body.querySelector('#dxAll').onclick = (e) => { const c = e.target.closest?.('[data-sid]'); if (c) entry(c.dataset.sid); };
}

/* how to get a form you haven't met */
export function hint(sp) {
  const S = X.S(), land = LANDS[sp.land].name, line = EVO.lineOf(sp.id), i = line.findIndex((f) => f.id === sp.id), prev = line[i - 1], park = X.parkOnly(sp.id) ? ', only at Epic Universe' : '';
  if (sp.holiday && !(prev && EVO.known(S, prev.id))) return HOL.hintText(sp, X.now());
  if (sp.rarity === 'mythical') return `A Mythical of ${land}. It appears very rarely, and only inside the park`;
  if (sp.leader) return `Win against the land leader of ${land}${park}`;
  if (sp.raid) return `A group boss of ${land}: beat it with friends`;
  if (sp.evo?.classic) return `A first form: look for low-level Unis in ${land}${park}, or hatch an egg`;
  if (prev && EVO.known(S, prev.id)) return `${prev.name} evolves into it (${EVO.ruleText(sp)})`;
  if (prev && sp.evo?.stage > 0) return 'It evolves from the form before it';
  return `Find it in ${land}${park}`;
}
/* one entry; tapping another form in its chain opens that one */
export function entry(sid) {
  const S = X.S(), sp = X.SPECIES[sid]; if (!sp) return;
  if (!EVO.known(S, sid)) return X.toast(hint(sp), 3200);
  const n = EVO.owned(S, sid), line = EVO.lineOf(sid), i = line.findIndex((f) => f.id === sid), park = X.parkOnly(sid);
  X.modal(sp.name, sp.dex, [{ label: 'Close', value: 0 }], `<div>${ART.uni(sp, { size: 130 })}</div><div>${X.typeTags(sp)} ${X.rarityTag(sp)}</div>
    ${EVO.setTitle(sid) ? `<div class="sub" style="font-weight:700">${esc(EVO.setTitle(sid))}</div>` : ''}<div class="sub">No. ${EVO.dexNo(sid)}${line.length > 1 ? ` · form ${i + 1} of ${line.length}` : " · doesn't evolve"} · ${n ? `you've had ${n}` : 'seen, not caught yet'}</div>
    ${sp.holiday ? `<div class="sub">${esc(HOL.hintText(sp, X.now()))}</div>` : ''}<div class="sub">Lives in ${esc(LANDS[sp.land].name)}${park ? ` · ${esc((typeof PARK_EXCLUSIVE !== 'undefined' && PARK_EXCLUSIVE.label) || 'Only at Epic')}: caught only in the park` : ''}</div>${EVO.lineHtml(sp, { current: sid })}<div style="margin:8px 0">${ART.uni(sp, { shiny: true, size: 70 })}<div class="sub">Shiny colours</div></div>`);
  setTimeout(() => { const box = document.querySelector('#modalBox'); if (box) bindLine(box, sid, () => box.querySelector('.btns .btn')?.click()); }, 0);
}
/* make the forms in an evolution chain tappable */
export function bindLine(root, cur, before) { root.querySelectorAll('[data-form]').forEach((el) => { el.onclick = () => { const id = el.dataset.form; if (id === cur && before) return; if (before && EVO.known(X.S(), id)) before(); entry(id); }; }); }
export function init(ctx) { X = ctx; }
