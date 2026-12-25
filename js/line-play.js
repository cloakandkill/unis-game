/* =====================================================================
   Uni-mons: LINE MODE, the screen (fetched when it's first needed)
   ---------------------------------------------------------------------
   Three views in one full-screen layer over the map (#line):
     hub      your team in today's line, the prizes along it, the five games
     round    one minigame on a canvas, with pause, clock and score on top
     result   stars, the team moving up, what you reached, Again
   A round pauses by itself when you walk, look away, open something else
   or leave the page, and it always waits for you.
   Settings and words: LINE in js/line-data.js. Progress: js/line.js.
   Drawing helpers: js/line-kit.js. Minigames: js/line-<id>.js.
   Guide: docs/LINE-MODE.md. Preview: line.html
   ===================================================================== */
import * as K from './line-kit.js?v=20261225.0651';

let A = null, X = null, D = null, T = null, root = null, view = null, sel = null, raf = 0, last = 0, GM = null, R = null, Q = null, rounds = 0, note = '';
const $ = (s) => root.querySelector(s), esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const def = (id) => D.games.find((g) => g.id === id), col = (l) => LANDS[l]?.colour || '#8a6ad8';
export const isOpen = () => !!root && !root.classList.contains('hidden');
export function init(api) { A = api; X = api.X(); D = api.D; T = api.T; }

/* =============================== looks =============================== */
const STAR = (on, px = 18) => `<svg class="lnStar${on ? ' on' : ''}" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true"><path d="M12 2.2l3 6.4 7 .9-5.2 4.8 1.4 6.9L12 17.8l-6.2 3.4 1.4-6.9L2 9.5l7-.9z" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const CSS = `
#line{position:fixed;inset:0;z-index:46;background:#151020;color:var(--txt);display:flex;justify-content:center;user-select:none;-webkit-user-select:none;overscroll-behavior:none}
#line .lnCol{position:relative;width:100%;max-width:560px;height:100%;background:var(--panel);overflow:hidden;display:flex;flex-direction:column}
.lnTop{position:absolute;left:0;right:0;top:0;z-index:2;display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 12px 0;pointer-events:none}.lnTop>*{pointer-events:auto}
.lnX{flex:none;width:46px;height:46px;border-radius:50%;border:2.5px solid var(--line);background:var(--panel);color:var(--txt);display:grid;place-items:center;box-shadow:0 3px 0 var(--line)}.lnX svg{width:20px;height:20px}
.lnPill{background:var(--panel);border:2.5px solid var(--line);border-radius:999px;box-shadow:0 3px 0 var(--line);padding:5px 13px;font-weight:700;display:flex;align-items:center;gap:6px;white-space:nowrap}
.lnStar path{fill:color-mix(in srgb,var(--txt) 14%,var(--panel2));stroke:color-mix(in srgb,var(--txt) 45%,transparent)}.lnStar.on path{fill:#ffd23a;stroke:#1e1a24}
.lnScene{position:relative;flex:1 1 34%;min-height:134px;max-height:60%;border-bottom:3px solid var(--line);background:#5a4a8a;overflow:hidden}.lnScene canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.lnBody{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 14px 8px;scrollbar-width:none}.lnBody::-webkit-scrollbar{display:none}
.lnTrack{position:relative;display:flex;margin:4px 0 0;padding-bottom:17px}.lnBar{position:absolute;left:0;right:0;top:13px;height:12px;border-radius:9px;border:2px solid var(--line);background:color-mix(in srgb,var(--txt) 12%,var(--panel2));overflow:hidden}.lnBar i{display:block;height:100%;background:linear-gradient(#ffe48a,#ffc22a);border-radius:9px;transition:width .9s cubic-bezier(.3,.8,.3,1)}
.lnNode{position:relative;flex:1 1 0;display:flex;justify-content:flex-end;padding:0;height:38px}.lnNode>span{position:relative;width:38px;height:38px;border-radius:50%;border:2.5px solid var(--line);background:var(--panel2);display:grid;place-items:center;margin-right:-1px}.lnTrack.many .lnNode>span{width:31px;height:31px;margin-top:3.5px}
.lnNode>span>svg,.lnNode img{width:26px;height:26px}.lnTrack.many .lnNode>span>svg,.lnTrack.many .lnNode img{width:21px;height:21px}.lnNode img{filter:brightness(0) opacity(.62)}:root[data-theme=dark] .lnNode img{filter:brightness(0) invert(1) opacity(.75)}@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .lnNode img{filter:brightness(0) invert(1) opacity(.75)}}
.lnNode small{position:absolute;left:50%;transform:translateX(-50%);bottom:-19px;font-size:11px;font-weight:700;color:var(--mute);line-height:1}.lnTrack.many .lnNode small{bottom:-16px}
.lnNode.got>span{background:#ffd23a}.lnNode.got>span::after{content:"";position:absolute;right:-5px;bottom:-4px;width:17px;height:17px;border-radius:50%;border:2px solid var(--line);background:#2fa84a url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 6.2l2.2 2.3L9.2 3.8' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/11px no-repeat;box-sizing:border-box}.lnNode.next>span{box-shadow:0 0 0 3px #ffd23a}.lnNode.pop>span{animation:lnPop .6s ease-out}
@keyframes lnPop{0%{transform:scale(1)}40%{transform:scale(1.4)}100%{transform:scale(1)}}
.lnNext{text-align:center;font-size:14px;font-weight:600;color:var(--mute);margin:4px 0 0;min-height:20px;line-height:1.3}
.lnVisit{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:2.5px solid var(--line);border-radius:16px;padding:7px 9px;margin:8px 0 0;background:color-mix(in srgb,var(--lc,#8a6ad8) 26%,var(--panel2));font-weight:600;line-height:1.25}.lnVisit img{flex:none;width:48px;height:48px;filter:brightness(0) opacity(.8);animation:lnBob 1.6s ease-in-out infinite}:root[data-theme=dark] .lnVisit img{filter:brightness(0) invert(1) opacity(.85)}@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .lnVisit img{filter:brightness(0) invert(1) opacity(.85)}}.lnVisit div{flex:1}.lnVisit .btn{flex:none;min-height:44px}@keyframes lnBob{50%{transform:translateY(-3px) rotate(3deg)}}
.lnTabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:7px;margin:12px 0 8px}.lnTab{position:relative;aspect-ratio:1;max-height:74px;border-radius:17px;border:3px solid var(--line);overflow:hidden;padding:0;opacity:.72;background:var(--tc);justify-self:center;width:100%;max-width:74px;transition:transform .15s}.lnTab canvas{display:block;width:100%;height:100%}.lnTab[aria-selected=true]{opacity:1;transform:translateY(-3px);box-shadow:0 0 0 3px #ffd23a}
.lnGame{text-align:center}.lnGame h3{margin:0;font-size:22px;line-height:1.15}.lnGame p{margin:3px 0 6px;font-size:15px;line-height:1.3;text-wrap:balance}
.lnNeed{display:flex;justify-content:center;flex-wrap:wrap;gap:4px 14px;font-size:14px;font-weight:700}.lnNeed span{display:flex;align-items:center;gap:4px}
.lnFoot{flex:none;padding:4px 14px calc(env(safe-area-inset-bottom) + 14px)}.lnGo{width:100%;min-height:58px;font-size:22px;font-weight:700;border-radius:18px}
.lnStage{position:absolute;inset:0;background:#151020;z-index:1}.lnStage canvas{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);touch-action:none;display:block}
.lnHud{position:absolute;z-index:3;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;padding:calc(env(safe-area-inset-top) + 8px) 10px 0;pointer-events:none}.lnHud .lnX{pointer-events:auto}
.lnScore{flex:1;background:var(--panel);border:2.5px solid var(--line);border-radius:16px;box-shadow:0 3px 0 var(--line);padding:3px 12px 7px;text-align:center;font-weight:700;font-size:20px;line-height:1.2;font-variant-numeric:tabular-nums}.lnMeter{position:relative;height:8px;border-radius:6px;background:color-mix(in srgb,var(--txt) 16%,var(--panel2));margin:1px 9px 0 2px}.lnMeter i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:#ffc22a;transition:width .2s}.lnMeter svg{position:absolute;top:-7px;transform:translateX(-50%)}
.lnClock{flex:none;width:50px;height:50px;border-radius:50%;border:2.5px solid var(--line);background:conic-gradient(var(--cc,#ffc22a) var(--p,100%),color-mix(in srgb,var(--txt) 14%,var(--panel2)) 0);display:grid;place-items:center;box-shadow:0 3px 0 var(--line)}.lnClock b{width:36px;height:36px;border-radius:50%;background:var(--panel);display:grid;place-items:center;font-size:16px;line-height:1;font-variant-numeric:tabular-nums}.lnClock small{display:block;font-size:8.5px;font-weight:700;line-height:1}.lnClock b.lnMv{align-content:center;text-align:center}
.lnOver{position:absolute;inset:0;z-index:4;background:rgba(16,10,28,.62);display:grid;place-items:center;padding:16px}.lnCard{width:100%;max-width:372px;max-height:100%;overflow-y:auto;background:var(--panel);border:3px solid var(--line);border-radius:22px;box-shadow:0 6px 0 var(--line);padding:16px;text-align:center;animation:pop .2s ease-out}.lnCard h2{margin:0 0 4px;font-size:26px;line-height:1.15}.lnCard p{margin:4px 0;line-height:1.35}.lnCard>.btn{width:100%;margin-top:10px;min-height:50px}.lnCard .note{font-size:13.5px;color:var(--mute)}.lnCard>.btn.gold{min-height:56px;font-size:19px;font-weight:700}
.lnHow{width:96px;height:96px;border-radius:24px;border:3px solid var(--line);overflow:hidden;margin:0 auto 8px}.lnHow canvas{width:100%;height:100%;display:block}
.lnRes{padding:0;overflow:hidden;display:flex;flex-direction:column}.lnRes .lnScene{height:min(150px,24vh);min-height:96px;max-height:none;flex:none}.lnRes .in{padding:0 16px 4px;overflow-y:auto;min-height:0;scrollbar-width:none}.lnRes .in::-webkit-scrollbar{display:none}.lnBtns{flex:none;display:grid;grid-template-columns:1fr 1.35fr;gap:10px;padding:10px 16px 16px}.lnBtns .btn{min-height:54px;padding:6px 8px;line-height:1.15}.lnBtns .gold{font-size:20px;font-weight:700}.lnBig{flex:none;display:flex;justify-content:center;align-items:flex-end;gap:4px;margin-top:-30px;position:relative;z-index:2}.lnBig svg{filter:drop-shadow(0 3px 0 #1e1a24)}.lnBig svg:nth-child(2){margin-bottom:10px}.lnBig .on{animation:lnIn .5s cubic-bezier(.2,1.6,.4,1) backwards}.lnBig .on:nth-child(2){animation-delay:.22s}.lnBig .on:nth-child(3){animation-delay:.44s}@keyframes lnIn{from{transform:scale(0) rotate(-60deg)}}.lnBig .lnStar path{stroke:#1e1a24;stroke-width:1.5}.lnBig .lnStar:not(.on) path{fill:#cfc6da}
.lnPts{font-size:38px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}.lnTag{display:inline-block;background:#e8402a;color:#fff;border-radius:999px;padding:1px 12px;font-weight:700;font-size:14px}
.lnLook{background:color-mix(in srgb,#3a9af0 20%,var(--panel2));border-radius:14px;padding:8px 10px;font-weight:600;font-size:14.5px;margin-top:10px!important}
.lnLoad{padding:26px 10px;text-align:center;font-weight:600}.lnGift{animation:lnPop .6s ease-out .9s}
@media(max-height:619px){.lnScene{min-height:120px}.lnTabs{margin:8px 0 6px}.lnTab{max-width:56px}.lnGo{min-height:52px;font-size:20px}.lnBody{padding-top:8px}.lnGame h3{font-size:19px}.lnGame p{font-size:14px;margin:2px 0 4px}.lnFoot{padding-bottom:calc(env(safe-area-inset-bottom) + 9px)}}
@media(max-height:460px){#line .lnCol{overflow-y:auto}.lnScene{flex:none;height:130px}.lnBody{flex:none;overflow:visible}}
@media(prefers-reduced-motion:reduce){.lnVisit img,.lnBig .on,.lnNode.pop>span,.lnGift{animation:none}}`;
const CROSS = '<svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>', PAUSE = '<svg viewBox="0 0 20 20"><path d="M6 3.5v13M14 3.5v13" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
export function styles() { if (document.getElementById('lineCss')) return; const st = document.createElement('style'); st.id = 'lineCss'; st.textContent = CSS; document.head.appendChild(st); }

/* =============================== opening and closing =============================== */
export function open(o = {}) {
  styles();
  if (!root) {
    root = document.createElement('div'); root.id = 'line'; root.className = 'hidden'; document.body.appendChild(root);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause('away'); }); addEventListener('blur', () => pause('away')); addEventListener('resize', () => { if (view === 'round') fit(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  root.classList.remove('hidden'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', D.name);
  const l = A.state(), list = A.games(); sel = list.find((g) => g.id === (o.game || l.last)) ? (o.game || l.last) : [...list].sort((a, b) => (l.best[a.id] ? 1 : 0) - (l.best[b.id] ? 1 : 0))[0].id;
  Q = { pos: l.stars, to: l.stars, t: 0, front: null }; rounds = 0; note = '';
  hub(); loop(); if (!GM) fetchGames();
}
export function close() { if (!isOpen()) return; if (R) R.dead = true; R = null; view = null; root.classList.add('hidden'); root.innerHTML = ''; cancelAnimationFrame(raf); raf = 0; A.button(); }
/* something changed outside (a prize was claimed, dev tools) */
export function refresh() { if (!isOpen()) return; const l = A.state(); if (Q.to !== l.stars) Q.to = l.stars; if (view === 'hub') hub(); else if (view === 'result') $('#lnGot') && ($('#lnGot').innerHTML = got()); wire(); }
let failed = false;
async function fetchGames() { failed = false; try { GM = await A.loadGames(); } catch (e) { failed = true; } if (isOpen() && view === 'hub') hub(); }

/* =============================== the hub =============================== */
const team = () => { const s = A.S(), by = (id) => s.unis.find((u) => u.uid === id), b = by(s.buddy), l = [b, ...s.party.map(by).filter((u) => u && u !== b)].filter(Boolean); return l.slice(0, 5).map((u) => K.sprite(u.sid, u.shiny)); };
const pic = (sid) => { try { return ART.picUrl(A.SP(sid), false) || ''; } catch (e) { return ''; } };
const guestOf = (land) => LINE_UNIS.find((u) => u.land === land) || LINE_UNIS[0];
/* how far along the bar n stars are: the stops stand at equal distances */
const along = (n, all) => { let a = 0; for (let i = 0; i < all.length; i++) { if (n < all[i].at) return (i + (n - a) / (all[i].at - a)) / all.length; a = all[i].at; } return 1; };
function track(l, now, pop = []) {
  const all = A.stops(l), next = all.find((p) => p.at > now), who = guestOf(def(sel).land);
  return `<div class="lnTrack${all.length > 6 ? ' many' : ''}"><div class="lnBar"><i style="width:${(along(now, all) * 100).toFixed(1)}%"></i></div>${all.map((p) => {
    const k = p.gift && Object.keys(p.gift)[0]; return `<button type="button" class="lnNode${p.at <= now ? ' got' : ''}${p === next ? ' next' : ''}${pop.includes(p.at) ? ' pop' : ''}" data-stop="${p.at}" aria-label="${esc(stopText(p))}"><span>${p.visit ? `<img alt="" src="${pic(who.id)}">` : ITEMS[k] && k !== 'amulet:any' ? ART.item(ITEMS[k], 26) : '🎁'}<small>${p.at}</small></span></button>`; }).join('')}</div>`;
}
const giftText = (g) => [A.itemsText(g), g['amulet:any'] ? T.anyAmulet : ''].filter(Boolean).join(', ');
const stopText = (p) => A.fill(p.visit ? T.stopVisit : T.stopGift, { n: p.at, gift: p.gift ? giftText(p.gift) : '', land: LANDS[def(sel).land].name });
function nextText(l) { const n = A.stops(l).find((p) => p.at > l.stars); return n ? A.fill(n.visit ? T.nextVisit : T.nextGift, { n: n.at - l.stars }) : l.park ? T.done : T.doneHome; }
function visitCard(l) {
  const v = l.visits[0]; if (!v) return ''; const sp = A.SP(v.sid);
  return `<div class="lnVisit" style="--lc:${col(v.land)}"><img alt="" src="${pic(v.sid)}"><div>${esc(T.visitor)}${l.visits.length > 1 ? ` <span class="lnTag">${l.visits.length}</span>` : ''}</div><button type="button" class="btn gold" data-meet="${esc(v.id)}">${esc(T.meet)}</button></div>`;
}
const claimBar = () => X.claimBar?.() || '';
function hub() {
  const l = A.state(), g = def(sel), y = $('.lnBody')?.scrollTop || 0, kept = view === 'hub' ? $('.lnScene canvas') : null; view = 'hub'; R = null; const best = l.best[sel] || 0, who = guestOf(g.land), known = A.S().seen?.[who.id];
  root.innerHTML = `<div class="lnCol" style="--lc:${col(g.land)}">
    <div class="lnTop"><button type="button" class="lnX" data-close aria-label="Close">${CROSS}</button><div class="lnPill" style="margin:0 auto">${esc(D.name)}</div><div class="lnPill" aria-label="${esc(A.fill(T.stars, { n: l.stars, all: A.goal(l) }))}">${STAR(1, 19)}${l.stars}<span style="color:var(--mute)">/${A.goal(l)}</span></div></div>
    <div class="lnScene"></div>
    <div class="lnBody">${track(l, l.stars)}<p class="lnNext">${esc(note || nextText(l))}${l.park && !note && l.stars < 1 ? `<br>${esc(T.park)}` : ''}</p>${claimBar()}${visitCard(l)}
      <div class="lnTabs" role="tablist">${A.games().map((q) => `<button type="button" role="tab" class="lnTab" style="--tc:${col(q.land)}" data-game="${q.id}" aria-selected="${q.id === sel}" aria-label="${esc(q.name)}"><canvas></canvas></button>`).join('')}</div>
      <div class="lnGame"><h3>${esc(g.name)}</h3><p>${esc(g.how)}</p><div class="lnNeed">${g.stars.map((n, i) => `<span>${STAR(best >= n, 17)}${n}</span>`).join('')}${best ? `<span style="color:var(--mute)">${esc(A.fill(T.best, { n: best }))}</span>` : ''}</div>
      ${D.look.showGuest === false ? '' : `<p style="font-size:13.5px;color:var(--mute);margin:5px 0 0">${esc(A.fill(T.guest, { name: known ? who.name : UNIDEX?.unknown || '???' }))}</p>`}</div></div>
    <div class="lnFoot"><button type="button" class="btn gold lnGo" ${GM ? 'data-play' : failed ? 'data-retry' : 'disabled'}>${esc(GM ? T.play : failed ? T.retry : T.loading)}</button>${failed ? `<p class="lnNext">${esc(T.failed)}</p>` : ''}</div></div>`;
  const cv = kept || document.createElement('canvas'); $('.lnScene').append(cv); Q.cv = cv; Q.land = g.land; Q.team = team(); Q.visits = l.visits; Q.goal = A.goal(l);
  if (GM) { icons(); if (!hub.again) hub.again = [700, 2500, 8000].map((ms) => setTimeout(icons, ms)); }   // again once the Unis on them have loaded
  $('.lnBody').scrollTop = y; wire();
}
const icons = () => { if (view === 'hub' && GM) root.querySelectorAll('.lnTab').forEach((b) => icon(b.querySelector('canvas'), b.dataset.game)); };
function icon(cv, id) { const px = Math.min(3, devicePixelRatio || 1) * 1.6; cv.width = cv.height = Math.round(64 * px); const c = cv.getContext('2d'); c.scale(px, px); try { GM[id].icon(c); } catch (e) { console.warn('[line icon]', id, e); } }
function wire() {
  const on = (s, f) => root.querySelectorAll(s).forEach((b) => { b.onclick = () => f(b); });
  on('[data-close]', () => { X.sfx('tap'); close(); }); on('[data-game]', (b) => { sel = b.dataset.game; note = ''; X.sfx('tap'); hub(); }); on('[data-stop]', (b) => { note = stopText(A.stops().find((p) => p.at === +b.dataset.stop)); const n = $('.lnNext'); if (n) n.textContent = note; });
  on('[data-meet]', (b) => A.meet(b.dataset.meet)); on('[data-retry]', () => { failed = false; hub(); fetchGames(); }); on('[data-play]', () => play()); on('[data-hub]', () => { note = ''; Q.pos = Q.to = A.state().stars; hub(); });
}

/* ---------- the painted line: your team, the Unis in front of you, the way in ---------- */
const FRONT = ['vamplet', 'howlpup'], STEP = 24;
function drawQueue(dt) {
  const cv = Q.cv; if (!cv?.isConnected) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  const px = Math.min(2.5, devicePixelRatio || 1), W = Math.round(w * px), H = Math.round(h * px); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext('2d'); c.setTransform(px, 0, 0, px, 0, 0); Q.t += dt; const mv = Q.to - Q.pos, walk = Math.abs(mv) > .02; Q.pos += Math.sign(mv) * Math.min(Math.abs(mv), dt * 2.2);
  const gy = h - Math.max(20, h * .1), s = Math.min(104, h * .22 + 32), gap = s * .68, sc = K.scene(Q.land), still = calm();
  c.fillStyle = K.grad(c, 0, h, ...(K.SKY[Q.land] || K.SKY.hub)); c.fillRect(0, 0, w, h);
  if (sc.im) { const q = Math.max((w + 60) / sc.im.width, h * 1.25 / sc.im.height), iw = sc.im.width * q, ih = sc.im.height * q, sh = K.clamp((w - iw) / 2 - 20 + (Q.pos / Math.max(1, Q.goal)) * 40, w - iw, 0); c.drawImage(sc.im, sh, h - ih * .985, iw, ih); }
  c.fillStyle = K.grad(c, gy - 16, h, 'rgba(20,12,36,0)', 'rgba(20,12,36,.5)'); c.fillRect(0, gy - 16, w, h);
  const x0 = Math.min(w * .5, 210), gate = x0 + s * .95 + (Q.goal - Q.pos) * STEP, hop = (i) => (still ? 0 : walk ? Math.abs(Math.sin(Q.t * 9 + i * 1.3)) * s * .16 : Math.max(0, Math.sin(Q.t * 1.7 + i * 2.1) - .72) * s * .22);
  if (gate < w + 90) entrance(c, gate, gy, s);
  Q.front = Q.front || K.castOf(['gloom', 'dragon', 'arcane', 'pixel', 'hub'][Math.floor(Math.random() * 5)], 6);
  for (let i = 8; i >= 0; i--) { const x = x0 + s * .85 + i * gap; if (x > w + s || x > gate - s * .2) continue; Q.front[i % Q.front.length].draw(c, x, gy - hop(i + 6), s * .8, { flip: true, shadow: true }); }
  const n = Q.visits?.length ? Math.max(1, Math.min(Q.team.length, Math.floor((x0 - s * .5) / gap))) : Q.team.length;
  if (Q.visits?.length) { const v = Q.visits[0], x = x0 - n * gap - s * .12; K.sprite(v.sid, v.shiny).draw(c, x, gy - hop(20), s, { flip: true, shadow: true, dark: 1 }); const b = still ? 0 : Math.sin(Q.t * 3) * 3; K.text(c, '?', x, gy - s * .44 + b, s * .46, '#ffd84a'); }
  for (let i = n - 1; i >= 0; i--) Q.team[i].draw(c, x0 - i * gap, gy - hop(i), i ? s * .86 : s, { flip: true, shadow: true });
  ropes(c, w, gy + Math.min(14, (h - gy) * .55), gate - s * .1, s);
}
function entrance(c, x, gy, s) {
  const w = s * 1.5, h = s * 1.75, col2 = col(Q.land); c.save(); c.translate(x, gy);
  c.fillStyle = 'rgba(20,10,40,.75)'; c.beginPath(); c.moveTo(4, 0); c.lineTo(4, -h * .62); c.quadraticCurveTo(w / 2, -h * .98, w - 4, -h * .62); c.lineTo(w - 4, 0); c.fill();
  for (const q of [0, w - 12]) { K.rr(c, q, -h * .66, 14, h * .66, 4); K.ink(c, '#fff4d8', 3); for (let i = 0; i < 4; i++) { c.fillStyle = col2; c.fillRect(q + 2, -h * .6 + i * h * .16, 10, h * .07); } }
  c.beginPath(); c.moveTo(-8, -h * .6); c.quadraticCurveTo(w / 2, -h * 1.12, w + 10, -h * .6); c.lineTo(w + 10, -h * .74); c.quadraticCurveTo(w / 2, -h * 1.3, -8, -h * .74); c.closePath(); K.ink(c, col2, 3);
  K.starPath(c, w / 2, -h * 1.0, s * .2); K.ink(c, '#ffd23a', 3); c.restore();
}
function ropes(c, w, y, end, s) {
  const d = s * 1.25, ph = s * .62; let x = end - Math.ceil((end + d) / d) * d; const xs = []; for (; x <= Math.min(end, w + d); x += d) xs.push(x);
  for (let i = 1; i < xs.length; i++) for (const [lw, q] of [[8, K.INK], [4.4, '#e8483a']]) { c.beginPath(); c.moveTo(xs[i - 1], y - ph * .82); c.quadraticCurveTo((xs[i - 1] + xs[i]) / 2, y - ph * .3, xs[i], y - ph * .82); c.lineWidth = lw; c.strokeStyle = q; c.lineCap = 'round'; c.stroke(); }
  for (const p of xs) { K.rr(c, p - 11, y - 4, 22, 7, 3); K.ink(c, '#d8a02a', 2.6); K.rr(c, p - 3.6, y - ph, 7.2, ph - 3, 3); K.ink(c, '#ffd23a', 2.6); K.circle(c, p, y - ph - 3, 6); K.ink(c, '#ffe27a', 2.6); }
}

/* =============================== a round =============================== */
export function play(id = sel) {
  const g = def(id); sel = id; const l = A.state(); view = 'round'; X.sfx('tap');
  const max = g.stars[2] * 1.08;
  root.innerHTML = `<div class="lnCol" style="max-width:none;background:#151020"><div class="lnStage"><canvas role="img" aria-label="${esc(g.name)}"></canvas></div>
    <div class="lnHud"><button type="button" class="lnX" data-pause aria-label="${esc(T.pause)}">${PAUSE}</button><div class="lnScore"><span id="lnN">0</span><div class="lnMeter"><i></i>${g.stars.map((n) => `<span style="position:absolute;left:${n / max * 100}%">${STAR(0, 21)}</span>`).join('')}</div></div>
      <div class="lnClock"><b class="${g.seconds ? '' : 'lnMv'}"></b></div></div></div>`;
  const cv = $('.lnStage canvas'); R = { g, cv, c: cv.getContext('2d'), wait: 2.2, touch: 0, state: 'ready', shown: {}, max }; fit();
  const buddy = team()[0] || K.sprite('howlpup');
  const k = R.k = K.makeKit({ def: g, H: R.H, px: R.px, hero: buddy, team: team(), calm: calm(), sfx: (n) => X.sfx(n), buzz: (ms) => { if (D.look.buzz !== false) try { navigator.vibrate?.(ms); } catch (e) { } }, onOver: () => { if (R?.state === 'on') over(); }, L: LANDS[g.land] });
  R.game = GM[id].create(k); hands(cv); $('[data-pause]').onclick = () => pause('button');
  if (!l.how[id]) { R.state = 'how'; how(g, () => { l.how[id] = 1; X.save(); R.state = 'ready'; }); }
  hudNow();
}
/* the canvas: W = 390 wide and as high as the phone allows. A wide screen (a phone on its side, a tablet) gets a column in the middle */
function fit() {
  if (!R) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, first = !R.H, H = first ? K.clamp(h / w * 390, 600, 860) : R.H, s = Math.min(w / 390, h / H); R.s = s;
  R.H = H; R.px = Math.min(3, (devicePixelRatio || 1)) * s; if (R.px > 2.4) R.px = 2.4; const cv = R.cv; cv.style.width = `${390 * s}px`; cv.style.height = `${H * s}px`; cv.width = Math.round(390 * R.px); cv.height = Math.round(H * R.px);
  const hud = $('.lnHud'); hud.style.width = `${Math.max(300, Math.min(w, 390 * s))}px`; hud.style.top = `${Math.max(0, (h - H * s) / 2)}px`;
}
function hands(cv) {
  let main = null; const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 390, (e.clientY - r.top) / r.height * R.H]; }, live = () => R && R.cv === cv && R.state === 'on';
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!R) return; R.touch = 0; if (!live()) return; if (main === null) { main = e.pointerId; try { cv.setPointerCapture(main); } catch (x) { } } R.game.down?.(...at(e)); });
  cv.addEventListener('pointermove', (e) => { if (!R) return; if (e.pointerId === main) { R.touch = 0; if (live()) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) R.game.move?.(...at(q)); } });
  const up = (e) => { if (e.pointerId !== main) return; main = null; if (live()) R.game.up?.(...at(e)); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function overlay(html, cls = '') { $('.lnOver')?.remove(); const o = document.createElement('div'); o.className = 'lnOver'; o.innerHTML = `<div class="lnCard ${cls}">${html}</div>`; root.firstElementChild.append(o); return o; }
function how(g, go) {
  const o = overlay(`<div class="lnHow"><canvas></canvas></div><h2>${esc(g.name)}</h2><p style="font-size:17px">${esc(g.how)}</p><button type="button" class="btn gold" data-ok>${esc(T.play)}</button>`); icon(o.querySelector('canvas'), g.id);
  o.querySelector('[data-ok]').onclick = () => { X.sfx('tap'); o.remove(); go(); };
}
/* why: button, away (another app, the screen went off), idle (no touch for a while), walk */
export function pause(why) {
  if (!R || view !== 'round' || !['on', 'ready'].includes(R.state)) return; const was = R.state; R.state = 'paused'; if (was === 'on') R.game.up?.(0, 0);
  const walk = why === 'walk', o = overlay(`<h2>${esc(walk ? T.walking : T.paused)}</h2><p>${esc(walk ? T.walkingNote : T.pausedNote)}</p><button type="button" class="btn gold" data-ok>${esc(T.resume)}</button><button type="button" class="btn" data-stop-round>${esc(T.stop)}</button><p class="note">${esc(T.stopNote)}</p>`);
  o.querySelector('[data-ok]').onclick = () => { X.sfx('tap'); o.remove(); if (walk) R.walkOk = true; R.state = 'ready'; R.wait = 1.4; R.touch = 0; };
  o.querySelector('[data-stop-round]').onclick = () => { o.remove(); done(); };
}
function over() { R.state = 'over'; R.wait = 1; X.sfx('win'); }
function hudNow() {
  const k = R.k, sh = R.shown, n = Math.round(k.score); if (sh.n !== n) { sh.n = n; $('#lnN').textContent = n; $('.lnMeter i').style.width = `${Math.min(100, n / R.max * 100)}%`; const st = A.starsFor(R.g, n); if (sh.st !== st) { root.querySelectorAll('.lnMeter .lnStar').forEach((e, i) => e.classList.toggle('on', i < st)); if (sh.st != null && st > sh.st) { X.sfx('item'); k.pop('★', 195, 120, '#ffd23a', 46); } sh.st = st; } }
  const g = R.g, left = g.seconds ? Math.ceil(k.left) : R.game.moves ?? 0, el = $('.lnClock'); if (g.seconds) { const p = (k.left / g.seconds * 100).toFixed(1); el.style.setProperty('--p', p + '%'); el.style.setProperty('--cc', k.left < 8 ? '#e8402a' : '#ffc22a'); } else el.style.setProperty('--p', `${left / (g.tune?.moves || 14) * 100}%`);
  if (sh.left !== left) { sh.left = left; el.firstElementChild.innerHTML = g.seconds ? left : `${left}<small>${esc(T.moves)}</small>`; }
}
function step(dt) {
  const k = R.k;
  if (R.state === 'on') {
    R.touch += dt; const idle = R.g.idle ?? D.look.idle ?? 6; if (idle > 0 && R.touch > idle) return pause('idle');
    if (!A.walking()) R.walkOk = false; else if (!R.walkOk) return pause('walk'); if (X.covered?.()) return pause('away');
    if (R.g.seconds) k.left = Math.max(0, k.left - dt); R.game.step(dt); k.tick(dt); if (R?.state === 'on' && R.g.seconds && k.left <= 0) over();
  } else if (R.state === 'ready') { const a = Math.ceil(R.wait); R.wait -= dt; if (R.wait <= 0) { R.state = 'on'; R.touch = 0; X.sfx('item'); } else if (Math.ceil(R.wait) !== a) X.sfx('tap'); }
  else if (R.state === 'over') { R.wait -= dt; k.tick(dt); if (R.wait <= 0) { done(); } }
}
function paint() {
  const { c, k, px, H } = R; c.setTransform(px, 0, 0, px, 0, 0); c.save(); k.before(c); R.game.draw(c); k.after(c); c.restore();
  if (R.state === 'ready' && R.wait > 0) { const n = Math.ceil(R.wait), f = n - R.wait; c.fillStyle = 'rgba(16,10,28,.34)'; c.fillRect(0, 0, 390, H); K.text(c, n > 1 ? T.ready : T.go, 195, H * .44, (n > 1 ? 46 : 76) * (calm() ? 1 : .7 + .3 * K.ease.back(Math.min(1, f * 4))), '#ffe27a'); }
  if (R.state === 'over') K.text(c, R.g.seconds ? T.timeUp : T.finished, 195, H * .42, 58 * (calm() ? 1 : K.ease.back(Math.min(1, (1 - R.wait) * 4))), '#ffe27a');
}
function loop() { cancelAnimationFrame(raf); last = performance.now(); const go = (now) => { if (!isOpen()) return; raf = requestAnimationFrame(go); const dt = Math.min(.05, (now - last) / 1000); if (view !== 'round' && dt < .028) return; last = now; try { if (view === 'round' && R) { step(dt); if (view === 'round' && R) { paint(); hudNow(); } } else drawQueue(dt); } catch (e) { console.error('[line]', e); if (view === 'round') { R = null; hub(); } } }; raf = requestAnimationFrame(go); }

/* =============================== the result =============================== */
let RES = null;
function got() {
  const l = A.state(), r = RES; return `${track(l, r.after, r.reached.map((p) => p.at))}<p class="lnNext">${esc(nextText(l))}</p>${claimBar()}${visitCard(l)}`;
}
function done() {
  const g = R.g, n = Math.round(R.k.score); R = null; const r = RES = A.finish(g.id, n), l = A.state(); view = 'result'; rounds++; const next = g.stars[r.stars];
  if (r.stars) setTimeout(() => X.sfx(r.reached.length ? 'chest' : 'levelUp'), 350);
  const look = D.look.breakEvery > 0 && rounds % D.look.breakEvery === 0;
  const o = overlay(`<div class="lnScene"><canvas></canvas></div><div class="lnBig">${[0, 1, 2].map((i) => STAR(i < r.stars, i === 1 ? 70 : 54)).join('')}</div><div class="in"><div class="lnPts">${n}</div>
    ${r.newBest ? `<span class="lnTag">${esc(T.newBest)}</span>` : `<p class="note">${esc(!r.stars && next - n <= next * .4 ? A.fill(T.noStar, { n: next - n }) : A.fill(T.best, { n: r.best }))}</p>`}
    <div id="lnGot">${track(l, r.before)}</div>${look ? `<p class="lnLook">${esc(T.lookUp)}</p>` : ''}
    </div><div class="lnBtns"><button type="button" class="btn" data-hub>${esc(T.other)}</button><button type="button" class="btn gold" data-play>${esc(T.again)}</button></div>`, 'lnRes');
  Q = { ...Q, cv: o.querySelector('canvas'), land: g.land, team: team(), visits: r.reached.some((p) => p.visit) ? l.visits.slice(0, -1) : l.visits, goal: A.goal(l), pos: r.before, to: r.before }; $('.lnHud')?.remove(); wire();
  const mine = r; setTimeout(() => { if (view !== 'result' || RES !== mine) return; Q.to = r.after; Q.visits = l.visits; const b = o.querySelector('.lnBar i'); if (b) b.style.width = `${(along(r.after, A.stops(l)) * 100).toFixed(1)}%`; setTimeout(() => { if (view === 'result' && RES === mine) { $('#lnGot').innerHTML = got(); wire(); } }, r.gained ? 950 : 250); }, 700);
}
/* line.html (the preview) and tools */
export const _test = { now: () => ({ view, R, Q, sel, RES }), done: () => done(), hub: () => hub(), select: (id) => { sel = id; }, stage: (s) => { if (R) R.state = s; } };
