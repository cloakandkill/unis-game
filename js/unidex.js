/* =====================================================================
   Uni-mons — UNIDEX
   Unis come in sets (UNIDEX.sets in data.js), each under its title. Every
   form of every Uni has its own entry: one row per evolution line,
   first form to final form, land by land. The land's leader Uni and group
   boss share its last row, and its Mythical closes the land on its own card.
   Settings: UNIDEX in data.js. Names: docs/UNI-NAMES.md. Guide: docs/UNIDEX.md.

   An entry is: caught (picture, name, how many), seen (greyed, with its
   name) or unknown (a dark shape and ???).
   What was caught is S.dex: { formId: how many }, kept by js/evolve.js
   (gained, evolve, repair). Challenges count forms the same way (UNI_COUNTS).
   game.js calls: init(ctx), show(); anything drawn by EVO.lineHtml becomes
   tappable with bindLine(element).
   ===================================================================== */
import * as EVO from './evolve.js?v=20261225.0702';
import * as HOL from './holidays.js?v=20261225.0702';
import * as UB from './unibox.js?v=20261225.0702';
import * as TL from './tier-look.js?v=20261225.0702';   // the Mythical card and the Legendary tint (TIER_LOOK in data.js)

const D = typeof UNIDEX !== 'undefined' ? UNIDEX : {};
let X = null;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
.dxTop{position:sticky;top:-12px;z-index:3;display:flex;gap:6px;overflow-x:auto;margin:-12px -16px 4px;padding:10px 12px 8px;background:var(--panel);border-bottom:2px dashed color-mix(in srgb,var(--txt) 20%,transparent);scrollbar-width:none}.dxTop::-webkit-scrollbar{display:none}
.dxTop button{flex:none;white-space:nowrap}.dxTop button:not(.tier){min-height:40px;padding:3px 11px;border-radius:12px;border:2px solid var(--line);background:var(--panel2);font-size:12px;font-weight:700;line-height:1.15;color:var(--txt);white-space:nowrap}.dxTop small{display:block;font-weight:600;color:var(--mute)}
.dxSet{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:12px 2px 2px;font-size:20px;line-height:1.15}.dxSet small{flex:none;font-size:14px;color:var(--mute)}.dxTop .set{background:var(--fc);color:#fff}.dxTop .set small{color:inherit}
.dxLand h4{display:flex;justify-content:space-between;gap:8px;margin:14px 2px 8px}
.dxLines{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:8px}
.dxLine{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1px;padding:3px;border:2px solid color-mix(in srgb,var(--txt) 15%,transparent);border-radius:14px;background:var(--panel2);content-visibility:auto;contain-intrinsic-size:auto 112px}
.dxLine.one{grid-template-columns:repeat(auto-fit,20%);justify-content:center}.s4 .dxLine{grid-template-columns:repeat(4,minmax(0,1fr))}.dxLine.all{border-color:#e0a81a;box-shadow:0 0 0 1px #e0a81a inset}
.dxCell{position:relative;min-width:0;padding:12px 1px 4px;border:0;border-radius:10px;background:none;color:var(--txt);text-align:center;font-size:11px;line-height:1.15;touch-action:manipulation}
.dxCell img{display:block;width:100%;max-width:64px;aspect-ratio:1;margin:0 auto 2px;pointer-events:none}
.dxCell b{display:block;font-weight:700;overflow-wrap:anywhere}
.dxCell .no,.dxCell .ct{position:absolute;top:1px;font-size:9.5px;font-weight:700;color:var(--mute)}.dxCell .no{left:4px}.dxCell .ct{right:4px;color:var(--txt)}
.dxCell .sh{position:absolute;right:2px;top:13px}
.dxCell.seen img{filter:grayscale(1) opacity(.55)}.dxCell.seen b{color:var(--mute)}
.dxCell.un img{filter:brightness(0) opacity(.35)}.dxCell.un b{color:var(--mute)}
.dxHero{--gx:24%;display:grid;grid-template-columns:minmax(96px,38%) 1fr;align-items:center;gap:8px;width:100%;padding:8px 10px;border-radius:18px;font-size:12.5px;line-height:1.3;text-align:left}
.dxHero img{max-width:118px;margin:0 auto}.dxHero .no,.dxHero .ct{position:static;font-size:12px}.dxHero b{font-size:21px;line-height:1.15}.dxHero.un b{color:#fff;letter-spacing:3px}.dxHero small{display:block;font-size:12.5px;color:var(--mute)}
.dxHero.un img{filter:brightness(0) drop-shadow(0 0 1px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 0 9px var(--ta))}.dxHero.seen img{filter:grayscale(.85) brightness(.9)}
.dxTop .tier{--gx:50%;min-height:40px;padding:3px 13px;border-radius:12px;font-size:12px;font-weight:700;line-height:1.15}.dxTop .tier small{color:#fff}`;
function ensureCss() { if (document.getElementById('dexCss')) return; const st = document.createElement('style'); st.id = 'dexCss'; st.textContent = CSS; document.head.appendChild(st); }

const cell = (S, sp) => {
  const n = EVO.owned(S, sp.id), st = n ? 'got' : EVO.known(S, sp.id) ? 'seen' : 'un', sh = !!S.shinies?.[sp.id];
  return `<button class="dxCell ${st}${TL.cls(sp, { shiny: sh, unknown: st === 'un' })}" style="${TL.vars(sp)}" data-sid="${sp.id}" aria-label="${st === 'un' ? 'Not found yet' : esc(sp.name)}">${D.numbers === false ? '' : `<span class="no">${EVO.dexNo(sp.id)}</span>`}${n > 1 ? `<span class="ct">×${n}</span>` : ''}${sh ? `<span class="sh">${ART.shinyBadge(12)}</span>` : ''}<img alt="" loading="lazy" decoding="async" src="${UB.thumb(sp.id, sh)}"><b>${st === 'un' ? esc(D.unknown || '???') : EVO.nameHtml(sp)}</b></button>`;
};
/* a Mythical's own card (any tier whose TIER_LOOK style is "foil") */
const hero = (S, sp) => {
  const n = EVO.owned(S, sp.id), st = n ? 'got' : EVO.known(S, sp.id) ? 'seen' : 'un', o = { shiny: !!S.shinies?.[sp.id], unknown: st === 'un' }, L = TL.look(sp), land = LANDS[sp.land].name, m = TL.mark(sp, o);
  return `<button class="dxCell dxHero ${st}${TL.cls(sp, o)}" style="${TL.vars(sp, o)}" data-sid="${sp.id}" aria-label="${st === 'un' ? `${esc(RARITY[sp.rarity].label)}, not found yet` : esc(sp.name)}">${TL.pic(sp, `<img alt="" loading="lazy" decoding="async" src="${UB.thumb(sp.id, o.shiny)}">`)}
    <span>${D.numbers === false ? '' : `<span class="no">No. ${EVO.dexNo(sp.id)}</span>`}<b>${st === 'un' ? esc(D.unknown || '???') : EVO.nameHtml(sp)}</b><span>${m} ${X.rarityTag(sp)} ${m}</span><small>${st === 'un' ? esc((L.mystery || '').replace('{land}', land)) : n ? `Caught${n > 1 ? ` ×${n}` : ''}${o.shiny ? ` · ${ART.shinyBadge(13)} Shiny` : ''}` : 'Seen, not caught yet'}</small></span></button>`;
};
export function show() {
  ensureCss(); const S = X.S(), sets = EVO.dexSets(), lands = EVO.dexLands(), got = (l) => l.reduce((n, sp) => n + (EVO.owned(S, sp.id) ? 1 : 0), 0), row = (l, one) => `<div class="dxLine${got(l) === l.length ? ' all' : ''}${one ? ' one' : ''}">${l.map((sp) => cell(S, sp)).join('')}</div>`;
  const all = lands.flatMap((L) => [...L.lines.flat(), ...L.singles]);
  const count = (L) => { const l = [...L.lines.flat(), ...L.singles]; return `${got(l)}/${l.length}`; };
  const sum = (d) => { const l = d.lands.flatMap((L) => [...L.lines.flat(), ...L.singles]); return `${got(l)}/${l.length}`; };
  const heroes = (L) => L.singles.filter(TL.isFoil), plain = (L) => L.singles.filter((sp) => !TL.isFoil(sp)), tiers = Object.entries(typeof TIER_LOOK !== 'undefined' ? TIER_LOOK : {}).map(([r, c]) => [r, c.plural ? all.filter((sp) => sp.rarity === r) : []]).filter(([, l]) => l.length); TL.ensureCss();
  const t = X.now(), seasons = EVO.dexSeasons().filter((L) => L.lines.length && (HOL.revealed(L.id, t) || L.lines.flat().some((sp) => EVO.known(S, sp.id)))), on = (L) => HOL.isOn(L.id, t); seasons.sort((a, b) => on(b) - on(a));   // a holiday that's on comes first
  const sAll = seasons.flatMap((L) => L.lines.flat()), LN = typeof LINE !== 'undefined' && (LINE.on !== false || EVO.dexLine().flat().some((sp) => EVO.known(S, sp.id))) ? EVO.dexLine() : [], lAll = LN.flat();   // Line Mode Unis (js/line-data.js)
  const body = X.openSheet(`Unidex · ${got(all)}/${all.length}`, `<div class="dxTop">${tiers.map(([r, l]) => `<button data-tier="${r}" class="tier${TL.cls(l[0])}" style="${TL.vars(l[0], { unknown: true })}">${esc(TIER_LOOK[r].mark || '')} ${esc(TIER_LOOK[r].plural)}<small>${got(l)}/${l.length}</small></button>`).join('')}${sets.map((d) => (sets.length > 1 && d.title ? `<button data-land="${d.id}" class="set">${esc(d.title)}<small>${sum(d)}</small></button>` : '') + d.lands.map((L) => `<button data-land="${d.id}_${L.id}" style="border-color:${LANDS[L.id].colour}">${esc(LANDS[L.id].name)}<small>${count(L)}</small></button>`).join('')).join('')}${seasons.length ? `<button data-land="season" style="border-color:${seasons[0].holiday.colour}">Seasonal<small>${got(sAll)}/${sAll.length}</small></button>` : ''}${LN.length ? `<button data-land="line">${esc(LINE.name)}<small>${got(lAll)}/${lAll.length}</small></button>` : ''}</div>
    <div id="dxAll">${sets.map((d) => (d.title ? `<h3 class="dxSet" id="dx_${d.id}"><span>${esc(d.title)}</span><small>${sum(d)}</small></h3>` : '') + d.lands.map((L) => `<section class="dxLand" id="dx_${d.id}_${L.id}"><h4 style="color:${LANDS[L.id].colour}"><span>${esc(LANDS[L.id].name)}</span><span>${count(L)}</span></h4><div class="dxLines">${L.lines.map((l) => row(l)).join('')}${plain(L).length ? row(plain(L), true) : ''}</div>${heroes(L).map((sp) => `<h4 class="tlH"><span>${esc(TL.mark(sp))} ${esc(RARITY[sp.rarity].label)} of ${esc(LANDS[L.id].name)} ${esc(TL.mark(sp))}</span></h4>${hero(S, sp)}`).join('')}</section>`).join('')).join('')}
    ${seasons.length ? `<section class="dxLand" id="dx_season"><h4><span>${esc(D.seasonal || 'Seasonal Unis')}</span><span>${got(sAll)}/${sAll.length}</span></h4><p class="note" style="margin-top:0">They come only during their holiday event and are counted apart, so your Unidex can be complete without them. New ones appear here when their holiday starts.</p>${seasons.map((L) => `<h4 style="color:${L.holiday.colour}"><span>${esc(L.holiday.name)}<small style="display:block;font-weight:600;color:var(--mute)">${esc(HOL.whenText(L.id, t))}</small></span><span>${count(L)}</span></h4><div class="dxLines s4">${L.lines.map((l) => row(l)).join('')}</div>`).join('')}</section>` : ''}
    ${LN.length ? `<section class="dxLand" id="dx_line"><h4><span>${esc(LINE.text.dex)}</span><span>${got(lAll)}/${lAll.length}</span></h4><p class="note" style="margin-top:0">${esc(LINE.text.dexNote.replace('{name}', LINE.name))}</p><div class="dxLines s4">${LN.map((l) => row(l)).join('')}</div></section>` : ''}</div>
    <p class="note">Each row is one evolution line, first form to final form. Grey: seen, not caught yet. Gold frame: you've had every form. ${ART.shinyBadge(14)} You've had a shiny one.</p>`);
  const go = (el, up = 0) => { const sc = body.closest('.body') || body, jump = () => { sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - (body.querySelector('.dxTop')?.offsetHeight || 0) - up; }; if (el) { jump(); requestAnimationFrame(jump); } };   // twice: rows get their real height once they are on screen
  body.querySelectorAll('[data-land]').forEach((b) => b.onclick = () => go(body.querySelector('#dx_' + b.dataset.land)));
  body.querySelectorAll('[data-tier]').forEach((b) => { let i = 0; b.onclick = () => { const l = tiers.find(([r]) => r === b.dataset.tier)[1]; go(body.querySelector(`#dxAll [data-sid="${l[i++ % l.length].id}"]`), 44); }; });   // each tap goes to the next one
  body.querySelector('#dxAll').onclick = (e) => { const c = e.target.closest?.('[data-sid]'); if (c) entry(c.dataset.sid); };
}

/* how to get a form you haven't met */
export function hint(sp) {
  const S = X.S(), land = LANDS[sp.land].name, line = EVO.lineOf(sp.id), i = line.findIndex((f) => f.id === sp.id), prev = line[i - 1], park = X.parkOnly(sp.id) ? ', only at Epic Universe' : '';
  if (sp.holiday && !(prev && EVO.known(S, prev.id))) return HOL.hintText(sp, X.now());
  if (sp.only === 'line' && !(prev && EVO.known(S, prev.id))) return LINE.text.hint.replace('{land}', land);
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
  X.modal(sp.name, sp.dex, [{ label: 'Close', value: 0 }], `${TL.stage(sp, `${TL.pic(sp, ART.uni(sp, { size: TL.isFoil(sp) ? 160 : 130 }))}<div>${X.typeTags(sp)} ${TL.mark(sp)} ${X.rarityTag(sp)}</div>`)}
    ${EVO.setTitle(sid) ? `<div class="sub" style="font-weight:700">${esc(EVO.setTitle(sid))}</div>` : ''}<div class="sub">No. ${EVO.dexNo(sid)}${line.length > 1 ? ` · form ${i + 1} of ${line.length}` : " · doesn't evolve"} · ${n ? `you've had ${n}` : 'seen, not caught yet'}</div>
    ${sp.holiday ? `<div class="sub">${esc(HOL.hintText(sp, X.now()))}</div>` : sp.only === 'line' ? `<div class="sub">${esc(LINE.text.hint.replace('{land}', LANDS[sp.land].name))}</div>` : ''}<div class="sub">Lives in ${esc(LANDS[sp.land].name)}${park ? ` · ${esc((typeof PARK_EXCLUSIVE !== 'undefined' && PARK_EXCLUSIVE.label) || 'Only at Epic')}: caught only in the park` : ''}</div>${EVO.lineHtml(sp, { current: sid })}${TL.isFoil(sp) ? TL.stage(sp, `${TL.pic(sp, ART.uni(sp, { shiny: true, size: 104, noMarker: true }))}<div class="sub" style="color:#fff">${S.shinies?.[sid] ? `${ART.shinyBadge(14)} You've had a shiny one` : 'Shiny colours'}</div>`, { shiny: true }) : `<div style="margin:8px 0">${ART.uni(sp, { shiny: true, size: 70 })}<div class="sub">Shiny colours</div></div>`}`);
  setTimeout(() => { const box = document.querySelector('#modalBox'); if (box) bindLine(box, sid, () => box.querySelector('.btns .btn')?.click()); }, 0);
}
/* make the forms in an evolution chain tappable */
export function bindLine(root, cur, before) { root.querySelectorAll('[data-form]').forEach((el) => { el.onclick = () => { const id = el.dataset.form; if (id === cur && before) return; if (before && EVO.known(X.S(), id)) before(); entry(id); }; }); }
export function init(ctx) { X = ctx; }
