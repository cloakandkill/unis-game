/* =====================================================================
   Uni-mons: the rarity mark for items (Bag, coin list, chests, rewards)

   One small badge in the rarity's colour, with its symbol and, where there's
   room, its word: ● Common  ◆ Uncommon  ★ Rare  ✦ Epic  ♛ Legendary.
   Colour, symbol and word come from RARITY in js/data.js; an item's rarity is
   ITEMS[id].rarity (missing = common). Showing rarity only: drop odds are set
   by the loot tables.

   Use it anywhere items are shown:
     import * as RM from './rarity-mark.js?v=20261225.0641';
     RM.itemMark('coin_relic')              -> badge with symbol and word
     RM.itemMark('coin_relic', { word: false })   -> symbol only (tight rows)
     RM.mark('epic')                        -> the same for a rarity name
     RM.itemRarity(id), RM.rank(rarity)     -> 'rare', 0..4 (for sorting: common first)
     RM.sortByRarity(ids)                   -> a copy, common first, then as given
   The styles are added to the page the first time a mark is drawn.
   Guide: docs/DESIGNER-GUIDE.md "Item rarity".
   ===================================================================== */
const ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const R = () => (typeof RARITY !== 'undefined' ? RARITY : {});
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const itemRarity = (id) => { const r = (typeof ITEMS !== 'undefined' && ITEMS[id]?.rarity) || 'common'; return R()[r] ? r : 'common'; };
export const rank = (r) => { const i = ORDER.indexOf(r); return i < 0 ? 0 : i; };
export const sortByRarity = (ids) => ids.map((id, i) => [id, i]).sort((a, b) => rank(itemRarity(a[0])) - rank(itemRarity(b[0])) || a[1] - b[1]).map((x) => x[0]);

let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return; styled = true;
  const s = document.createElement('style'); s.id = 'rarityMarkCss';
  // a solid badge in the rarity's colour with dark or white text chosen for contrast, so it reads in light and dark mode
  s.textContent = `.rMark{display:inline-flex;align-items:center;gap:3px;padding:1px 7px 1px 5px;border-radius:999px;background:var(--rc);color:var(--rt);font-size:11px;font-weight:800;line-height:1.5;white-space:nowrap;vertical-align:2px;border:1.5px solid rgba(0,0,0,.28)}
.rMark i{font-style:normal;font-size:11px;line-height:1}.rMark.only{padding:0;width:18px;height:18px;justify-content:center;gap:0}.rMark.only i{font-size:10px}`;
  document.head.appendChild(s);
}
const textOn = (hex) => { const n = parseInt(String(hex).slice(1, 7), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1e1a24' : '#fff'; };

/* the badge for a rarity name */
export function mark(r, { word = true } = {}) {
  style(); const t = R()[r] || R().common || { label: 'Common', colour: '#9aa4ad' }, c = t.colour || '#9aa4ad', sym = t.symbol || '●';
  return `<span class="rMark r-${esc(r)}${word ? '' : ' only'}" style="--rc:${c};--rt:${textOn(c)}" title="${esc(t.label)}" aria-label="${esc(t.label)}"><i aria-hidden="true">${sym}</i>${word ? esc(t.label) : ''}</span>`;
}
/* the badge for an item */
export const itemMark = (id, o) => mark(itemRarity(id), o);
