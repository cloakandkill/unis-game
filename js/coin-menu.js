/* =====================================================================
   Uni-mons: the coin button and coin list in the catch screen (bottom right)

   The game (js/game.js) works out each coin's real chance with catchChance()
   and hands this file a ranked list; this file only draws it. coins.html
   uses the same file to preview the menu in any browser.

   What you can change without code:
     ITEMS[id].good    (js/data.js) what the coin is good at, in words. Shown in
                       the Bag and read out by screen readers; not on the catch screen.
     ITEMS[id].land    a land coin shows that land's faction emblem (the same
                       picture as the Faction pages: FACTIONS.lands[id].emblem in js/factions-data.js).
     ITEMS[id].rarity  coins without a land show their rarity badge (the same as in the Bag).
     TUNING.coinMenu   tieWithin (coins this close to the best count as just as
                       good; the most common of them gets the tick), bars.
   Guide: docs/DESIGNER-GUIDE.md "Coins in the catch screen".
   ===================================================================== */
import { FACTIONS } from './factions-data.js?v=20261225.2244';   // the land emblems (the same pictures the Faction pages draw), data only
import { itemMark } from './rarity-mark.js?v=20261225.2244';   // the same rarity badge as the Bag

/* a land's faction emblem, small, from js/factions-data.js (lands[id].emblem), so it changes when the emblem does */
function emblem(land, size = 24) {
  const l = FACTIONS?.lands?.[land]; if (!l?.emblem) return '';
  return `<span class="facEmb" style="--c:${LANDS[land]?.colour || '#888'};width:${size}px;height:${size}px"><svg viewBox="0 0 64 64" width="${size * .74}" height="${size * .74}" aria-hidden="true"><g stroke="#1e1a24" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${l.emblem}</g></svg></span>`;
}
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const chanceWord = (p) => p > .5 ? 'Easy' : p > .3 ? 'Medium' : p > .15 ? 'Hard' : 'Very hard';
const short = (name) => String(name || '').replace(/ Coin$/, '');   // "Moonsilver Coin" -> "Moonsilver": the coin picture says the rest

/* what a coin is good at, in words (the Bag, and screen readers) */
export function coinGood(k) {
  const it = ITEMS[k]; if (!it) return '';
  if (it.good) return it.good;
  if (it.land) return `Best on ${LANDS[it.land]?.name || it.land} Unis`;
  return it.mult > 1 ? 'Stronger pull on any Uni' : 'Everyday coin';
}

/* what a coin is good at, as a symbol: a land coin shows that land's faction emblem, others their rarity badge */
export function coinSymbol(k) {
  const it = ITEMS[k]; if (!it) return '';
  if (it.land) { const e = emblem(it.land, 24); if (e) return e; }
  return itemMark(k, { word: false });
}

/* rank = { list: [{ k, p, mult }], top, best, ties: Set } from the game (or the preview) */
export function rankCoins(list, tieWithin = .01) {
  const top = Math.max(...list.map((c) => c.p));
  const good = list.filter((c) => c.p >= top - tieWithin).sort((a, b) => a.mult - b.mult);
  return { list, top, best: good[0]?.k, ties: new Set(good.map((c) => c.k)) };
}

/* the one mark on the button. Shape, not just colour: ✓ best here, = a commoner coin does as well, ↑ a better coin is in your bag */
export function coinMark(k, r) {
  if (k === r.best) return { cls: 'ok', sym: '✓', say: 'Best coin you have for this Uni' };
  if (r.ties.has(k)) return { cls: 'save', sym: '=', say: `${ITEMS[r.best].name} does just as well` };
  return { cls: 'warn', sym: '↑', say: `${ITEMS[r.best].name} works better here` };
}

/* the button: coin colour, short name, count, and the mark (no mark when there's only one kind of coin) */
export function buttonHtml(k, count, r) {
  const it = ITEMS[k];
  if (!it) return { html: '<span class="ccName">No coins</span>', label: 'No coins' };
  const mk = r && r.list.length > 1 ? coinMark(k, r) : null;
  return {
    html: `<span class="ccDot" style="background:${it.colour || '#c9a04a'}"></span><span class="ccName">${esc(short(it.name))}</span><span class="ccN">×${count}</span>`
      + (mk ? `<span class="ccMark ${mk.cls}" title="${esc(mk.say)}">${mk.sym}</span>` : ''),
    label: `${it.name}, ${count} left${mk ? '. ' + mk.say : ''}. Tap to pick a coin`,
  };
}

/* the list: one short row per coin, best chance first; the best one has a green edge and a tick */
export function rowsHtml(r, sel, counts, bars = true) {
  const order = [...r.list].sort((a, b) => b.p - a.p || a.mult - b.mult);
  return order.map((c) => {
    const it = ITEMS[c.k], best = c.k === r.best, n = counts[c.k] || 0;
    return `<button class="cpRow${c.k === sel ? ' on' : ''}${best ? ' best' : ''}" data-coin="${c.k}" title="${esc(coinGood(c.k))}" aria-label="${esc(`${it.name}, ${n}. ${coinGood(c.k)}. ${chanceWord(c.p)}${best ? '. Best' : ''}`)}">`
      + `<span class="cpSym">${coinSymbol(c.k)}</span><span class="cpName">${esc(short(it.name))} <small>×${n}</small></span>`
      + (bars ? `<span class="cpBar"><i style="width:${Math.round(Math.max(.04, c.p) * 100)}%"></i></span>` : `<span class="cpWord">${chanceWord(c.p)}</span>`)
      + `<span class="cpMark">${best ? '✓' : ''}</span></button>`;
  }).join('');
}
