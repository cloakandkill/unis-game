/* =====================================================================
   Uni-mons: what a move does, in words, and the "new move" screen
   =====================================================================
   Words: MOVE_INFO in js/data.js. Guide: docs/MOVES.md. Preview: moves.html.
   Check: node tools/check_moves.mjs

   Every line is written from the numbers the battles use (MOVES,
   STATUS_MOVES, STATUS), so it can't say something else than what happens.

     effects(id)                    ["30% chance to burn (loses 1/16 HP a turn, hits 25% weaker)"]
     learnHtml(name, types, moves, id)  the screen: the new move on top, the moves it knows below
     wire(box)                      the taps on that screen. Its right button gives back the move to
                                    forget, the left one "" (game.js card() and learnMove())
     learnedText(name, id)          one line for a Uni that still had a free place
   The first part needs no page, so node tools can import it.
   ===================================================================== */
import { moveStatus } from './status.js?v=20261225.2244';
const I = () => MOVE_INFO;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, o) => String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
const pct = (x) => Math.round(x * 100) + '%';
/* one use of a stat move, from normal: up 1 step = +50%, 2 = +100%; down 1 = -33%, 2 = -50% (STAGE in game.js and pvp.js) */
const up = (n) => pct(n / 2), down = (n) => pct(1 - 2 / (2 + n));

/* the status a move can cause: { act: "30% chance to burn", means: "loses 1/16 HP a turn, ..." } or null */
function statusWords(id) {
  const s = moveStatus(MOVES[id], id); if (!s) return null;
  const S = STATUS.list[s.k]; if (!S) return null;
  const w = I().status[s.k] || { sure: S.label, maybe: '{chance}: ' + S.label.toLowerCase() }, t = S.turns;
  return { act: fill(s.chance >= 1 ? w.sure : w.maybe, { chance: pct(s.chance) }),
    means: fill(w.means, { tick: S.tick ? '1/' + Math.round(1 / S.tick) : '', weaker: pct(1 - (S.damageMult ?? 1)), slower: pct(1 - (S.speedMult ?? 1)), skip: pct(S.skip || 0), thaw: pct(S.thaw || 0), turns: t ? (t[0] === t[1] ? t[0] : `${t[0]} to ${t[1]}`) : '' }) };
}
/* everything a move does besides its damage, one short line each. brief: without what a status means */
export function effects(id, brief = false) {
  const mv = MOVES[id]; if (!mv) return []; if (I().custom[id]) return [I().custom[id]];
  const e = mv.effect || {}, W = I().effects, st = I().stats, out = [];
  if (e.priority) out.push(W.priority);
  if (e.heal) out.push(fill(W.heal, { pct: pct(e.heal) }));
  if (e.drain) out.push(fill(W.drain, { pct: pct(e.drain) }));
  if (e.buff) out.push(fill(W.buff, { stat: st[e.buff], pct: up(e.stages) }));
  if (e.debuff) out.push(fill(W.debuff, { stat: st[e.debuff], pct: down(e.stages) }));
  const s = statusWords(id); if (s) out.push(s.act + (s.means && !brief ? ` (${s.means})` : ''));
  return out;
}
export function learnedText(name, id) {
  const mv = MOVES[id], what = [TYPES[mv.type].label + (mv.power ? `, ${I().screen.power.toLowerCase()} ${mv.power}` : ''), ...effects(id, true)].map((x) => x.replace(/\.$/, '') + '.').join(' ');
  return fill(I().screen.learned, { uni: name, move: mv.name, what });
}

/* =============================== the screen =============================== */
const CSS = `
#modal.learn{height:100%;height:calc(var(--vh,1vh) * 100);bottom:auto;overflow:hidden;padding:calc(env(safe-area-inset-top) + 10px) 12px calc(env(safe-area-inset-bottom) + 10px)}
#modal.learn .box{display:flex;flex-direction:column;max-height:100%;padding:0;text-align:left;overflow:hidden}
#modal.learn .mvTop{flex:none;padding:12px 12px 8px;border-bottom:2px dashed color-mix(in srgb,var(--txt) 20%,transparent)}
#modal.learn h3{margin:0 0 8px;font-size:19px;line-height:1.2;text-align:center;overflow-wrap:anywhere}
#modal.learn .mvList{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:8px 12px}
#modal.learn .mvPick{margin:0 0 6px;font-size:13px;font-weight:600;color:var(--mute);text-align:center}
#modal.learn .btns{flex:none;flex-wrap:nowrap;padding:8px 12px 12px;border-top:2px dashed color-mix(in srgb,var(--txt) 20%,transparent)}
#modal.learn .btns .btn{flex:1 1 0;min-width:0;padding:6px 8px;line-height:1.15}
#modal.learn .mvPick small{display:block;font-size:11.5px;font-weight:500}
.mvCard{display:block;width:100%;text-align:left;border:2.5px solid color-mix(in srgb,var(--txt) 22%,transparent);border-left:7px solid var(--c);border-radius:12px;background:var(--panel2);color:var(--txt);padding:5px 9px 6px;margin:0 0 6px}
.mvList .mvCard:last-child{margin-bottom:0}
.mvCard.new{border-color:#f0a800;border-left-color:var(--c);margin:0}
.mvCard .mvRow{display:flex;align-items:center;gap:8px}
.mvCard .mvName{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:1.15}
.mvCard .mvNum{flex:none;min-width:42px;text-align:center;font-size:16px;font-weight:700;line-height:1.05}.mvCard .mvNum small{display:block;font-size:10px;font-weight:600;color:var(--mute)}
.mvCard .mvDoes{font-size:13px;line-height:1.35;margin-top:2px}
.mvCard .tag{line-height:15px;padding:0 6px;margin-right:4px;vertical-align:1px}
.mvCard[aria-checked=true]{border-color:#e8402a;background:color-mix(in srgb,#e8402a 16%,var(--panel2))}.mvCard[aria-checked=true] .mvName{text-decoration:line-through;text-decoration-thickness:2px}
@media (max-height:430px){#modal.learn .box{display:block;overflow-y:auto}#modal.learn .mvList{overflow:visible}}`;
function ensureCss() { if (document.getElementById('mvCss')) return; const st = document.createElement('style'); st.id = 'mvCss'; st.textContent = CSS; document.head.appendChild(st); }

const boosted = (id, types) => MOVES[id].power > 0 && types.includes(MOVES[id].type);   // a damage move of the Uni's own type
function cardHtml(id, types, isNew) {
  const mv = MOVES[id], S = I().screen, T = TYPES[mv.type], fx = effects(id), el = isNew ? 'div' : 'button';
  return `<${el} class="mvCard${isNew ? ' new' : ''}" style="--c:${T.colour}"${isNew ? '' : ` type="button" role="radio" aria-checked="false" data-m="${esc(id)}"`}>
    <div class="mvRow"><div class="mvName">${esc(mv.name)}</div><div class="mvNum"><small>${esc(S.power)}</small>${mv.power || esc(S.noPower)}</div><div class="mvNum"><small>${esc(S.hits)}</small>${mv.acc}%</div></div>
    <div class="mvDoes"><span class="tag" style="background:${T.colour}">${esc(T.label)}${boosted(id, types) ? ' ' + esc(S.bonus) : ''}</span>${esc((fx.length ? fx : [I().effects.none]).join('. '))}</div></${el}>`;
}
export function learnHtml(name, types, moves, id) {
  const S = I().screen;
  return `<div class="mvTop"><h3 id="mvTitle">${esc(fill(S.title, { uni: name, move: MOVES[id].name }))}</h3>${cardHtml(id, types, true)}</div>
    <div class="mvList" role="radiogroup" aria-label="${esc(S.pick)}"><p class="mvPick">${esc(S.pick)}${S.bonusHint && [id, ...moves].some((m) => boosted(m, types)) ? `<small>${esc(fill(S.bonusHint, { uni: name }))}</small>` : ''}</p>${moves.map((m) => cardHtml(m, types, false)).join('')}</div>
    <div class="btns"><button class="btn" data-v="">${esc(S.skip)}</button><button class="btn" id="mvGo" data-v="" disabled>${esc(S.wait)}</button></div>`;
}
/* first tap picks a move, the button then says which one goes: a forgotten move doesn't come back */
export function wire(box) {
  ensureCss(); const go = box.querySelector('#mvGo'), all = [...box.querySelectorAll('.mvCard[data-m]')];
  all.forEach((c) => c.onclick = () => { all.forEach((x) => x.setAttribute('aria-checked', String(x === c))); go.dataset.v = c.dataset.m; go.disabled = false; go.classList.add('danger'); go.textContent = fill(I().screen.forget, { move: MOVES[c.dataset.m].name }); });
}
