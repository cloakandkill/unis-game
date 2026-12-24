/* The short tutorial for new players: a first catch, then a first battle win, then a few tips.
   A guide (TUTORIAL.guide) talks in a bubble; a friendly wild Uni appears right next to the player for
   each step, so it works anywhere (park or real map). Players can skip at any time, and replay it from
   Menu > Settings. Players who already caught or battled before it existed never see it.
   Settings and all the words: TUTORIAL in js/data.js. Guide: docs/TUTORIAL.md.

   Save: S.tutorial = 'done', or { step: 'welcome' | 'catch' | 'win' | 'tips', broke, justCaught, justWon }
   Steps:  welcome (Next) -> catch (a weak Uni nearby; Fight, then Catch, then throw) -> win (beat one in battle)
           -> tips (Done: the reward) -> 'done'                                                           */
let X = null;   // { S(), save(), view(), B(), idle(), ensureTut(kind), give(items), nameOf(sid), sfx() }
const T = () => (typeof TUTORIAL !== 'undefined' ? TUTORIAL : { on: false });
let el = null, shownKey = '', lastPulse = null;

export function init(ctx) { X = ctx; }
/* old saves: anyone who has already played skips it */
export function repair(s) {
  if (s.tutorial === undefined) s.tutorial = ((s.stats?.caught || 0) > 1 || (s.stats?.battles || 0) > 0) ? 'done' : { step: 'welcome' };
}
export function startNew(s) { s.tutorial = { step: 'welcome' }; }
export function active() { const t = X?.S()?.tutorial; return T().on !== false && !!t && t !== 'done'; }
export const step = () => (active() ? X.S().tutorial.step : null);
const fill = (s, d = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (d[k] ?? m));

/* ---------- the bubble ---------- */
function bubble(key, text, buttons = [], where = 'bottom') {
  if (!el) {
    el = document.createElement('div'); el.id = 'tutBubble';
    document.body.appendChild(el);
  }
  el.className = 'tut-' + where;
  if (shownKey === key && !el.classList.contains('hidden')) return;
  shownKey = key;
  const g = T().guide || {};
  el.innerHTML = `<div class="tutWho">${g.icon || '⭐'} ${esc(g.name || 'Guide')}</div><div class="tutText">${esc(text)}</div>
    <div class="tutBtns">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-b="${i}">${esc(b.label)}</button>`).join('')}<button class="tutSkip" data-skip="1">Skip tutorial</button></div>`;
  el.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => buttons[+b.dataset.b].go());
  el.querySelector('[data-skip]').onclick = skip;
}
function hide() { if (el) el.classList.add('hidden'); shownKey = ''; pulse(null); }
function pulse(sel) {
  if (lastPulse && lastPulse !== sel) document.querySelectorAll('.tutPulse').forEach((e) => e.classList.remove('tutPulse'));
  lastPulse = sel; if (sel) document.querySelector(sel)?.classList.add('tutPulse');
}
function go(stepId, extra = {}) { const s = X.S(); s.tutorial = { step: stepId, ...extra }; X.save(); shownKey = ''; }
export function skip() { const s = X.S(); s.tutorial = 'done'; X.save(); hide(); }
function finish() {
  const s = X.S(); X.give(T().reward || {}); s.tutorial = 'done'; X.save(); hide();
  X.sfx?.('levelUp');
}

/* ---------- every half second: show the right words for where the player is ---------- */
export function tick() {
  if (!active()) { if (el && !el.classList.contains('hidden')) hide(); return; }
  const s = X.S(), t = s.tutorial, txt = T().text || {}, view = X.view(), B = X.B();
  el?.classList.remove('hidden');
  if (view === 'map' && !X.idle()) { if (el) el.classList.add('hidden'); shownKey = ''; return; }   // a menu or card is open
  const tutBattle = B && B.tut && !B.over;
  if (t.step === 'welcome') {
    if (view !== 'map') return;
    return bubble('welcome', fill(txt.welcome, { name: s.name }), [{ label: "Let's go", primary: true, go: () => go('catch') }]);
  }
  if (t.step === 'catch' || t.step === 'win') {
    if (view === 'map') {
      const w = X.ensureTut(t.step); if (!w) return bubble('nowild', txt.noSpot || 'Walk a little way and a Uni will appear.', []);
      const name = X.nameOf(w.sid), first = t.step === 'win' && t.justCaught ? txt.caught : null;
      pulse(null);
      return bubble(`${t.step}-map-${w.sid}-${!!first}`, fill(first || (X.tapMode() ? txt.find : txt.findWalk), { uni: name }), []);
    }
    if (view === 'battle' && tutBattle) {
      if (t.step === 'catch') { const low = X.foeFrac() <= .5; pulse(low ? '#mCatch' : '#mFight'); return bubble(`battle-${low}`, low ? txt.battleLow : txt.battle, [], 'top'); }
      pulse('#mFight'); return bubble('fight', txt.fight, [], 'top');
    }
    if (view === 'catch' && tutBattle) { pulse(null); return bubble(`throw-${!!t.broke}`, t.broke ? txt.broke : txt.throw, [], 'top'); }
    if (el) el.classList.add('hidden'); shownKey = ''; return;   // a battle that isn't the tutorial's: stay out of the way
  }
  if (t.step === 'tips') {
    if (view !== 'map') return hide();
    return bubble('tips', `${t.justWon ? (txt.won || '') + ' ' : ''}${txt.tips || ''}`.trim(), [{ label: T().doneLabel || 'Done', primary: true, go: finish }]);
  }
}

/* ---------- what happens in the game ---------- */
export function on(ev, data = {}) {
  if (!active()) return;
  const t = X.S().tutorial;
  if (ev === 'broke' && data.tut) { t.broke = true; shownKey = ''; }
  if (ev === 'caught' && data.tut) {
    if (t.step === 'catch') go('win', { justCaught: true });
    else if (t.step === 'win') go('tips', { justWon: true });
  }
  if (ev === 'won' && data.tut && t.step === 'win') go('tips', { justWon: true });
  if (ev === 'won' && data.tut && t.step === 'catch') { /* beat it instead of catching it: a new one comes */ shownKey = ''; }
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
