/* =====================================================================
   Uni-mons — BATTLE INFO BOXES
   The two slim boxes in every battle (name, type marks, level, Uni Power,
   HP) and the small line at the bottom of the text bar (rarity and types in
   words, who moves first). Used by wild, leader and boss battles (game.js)
   and friend battles (pvp.js). Preview: battle.html
   Looks: "Battle info boxes" in index.html. Guide: docs/BATTLE-SCENES.md
   ===================================================================== */

/* ---------- edit here ---------- */
export const BATTLE_BOXES = {
  rarityGem: true,      // a small gem in the rarity's colour before the opponent's name
  typeMarks: true,      // small round type marks beside the level
  power: true,          // Uni Power in a yellow tag, in both boxes
  hpNumbers: true,      // your own HP in numbers, inside the bar
  xpLine: true,         // the thin XP line in your box
  infoLine: { rarity: true, types: true, first: { me: 'You move first', foe: 'Opponent moves first' } },   // the small line in the text bar (first: false = leave that out); infoLine: false = no line
  tapToOpen: true,      // tap a box to see its full look, tap again to shrink it (false = always slim)
  openWidth: .58,       // how wide an open box is, as a part of the scene
};
/* One drawing per type, on a 16 x 16 grid (an SVG path). A type that isn't listed shows its first letter.
   A path that starts with "~" is drawn as lines instead of a filled shape. */
export const TYPE_MARKS = {
  shadow: 'M10.6 2a6.2 6.2 0 1 0 3.2 9.6A5.2 5.2 0 0 1 10.600 2z',
  fire: 'M8.600 1c.4 3 3.900 4.200 3.900 8.300a4.500 4.500 0 0 1-9 0c0-1.900.9-3 1.900-4 .2 1.100.6 1.700 1.300 2C6.500 5 7 2.800 8.600 1z',
  water: 'M8 1.200c2.300 3.200 4.500 5.500 4.500 8.400a4.500 4.500 0 0 1-9 0C3.500 6.700 5.700 4.400 8 1.200z',
  nature: 'M13.800 2.200C7 1.700 2.700 4.500 3.200 10l-1.700 3.400 1.500.8 1.600-2.700c5.700.9 9.200-3 9.200-9.300z',
  wind: '~M1.800 6h7.400a2.100 2.100 0 1 0-2.100-2.100M1.800 9.400h10.300a2.100 2.100 0 1 1-2.100 2.100',
  earth: 'M1 13.300 5.800 4l2.700 4.500L10.200 6 15 13.300z',
  arcane: 'M8 .8l1.900 5.300 5.300 1.900-5.300 1.900L8 15.200 6.100 9.900.8 8l5.300-1.900z',
  pixel: 'M2.500 2.500h5v5h5.500v6h-5.500v-6h-5z',
  divine: 'M8 .8l1.500 3.200 3.500-1.300-1.300 3.500L15.200 8l-3.500 1.700 1.300 3.500-3.500-1.300L8 15.200l-1.500-3.300L3 13.200l1.300-3.500L.8 8l3.500-1.800L3 2.700l3.500 1.300z',
  beast: 'M4 4.200a1.500 1.900 0 1 1 0 3.800 1.500 1.900 0 0 1 0-3.800zM12 4.200a1.500 1.900 0 1 1 0 3.800 1.500 1.900 0 0 1 0-3.800zM6.500 1.500a1.500 1.900 0 1 1 0 3.800 1.500 1.900 0 0 1 0-3.800zM9.500 1.500a1.500 1.900 0 1 1 0 3.800 1.500 1.900 0 0 1 0-3.800zM8 7.500c2.400 0 4.300 2.300 4.300 4.200 0 2.200-2 2.300-4.300 2.300s-4.300-.1-4.300-2.300c0-1.900 1.900-4.200 4.300-4.200z',
};

const BOLT = '<svg viewBox="0 0 10 14" aria-hidden="true"><path d="M6.200 0 .8 8h3.300L3 14l6.200-8.600H5.600z" fill="#d9480f"/></svg>';   // drawn, because the emoji is yellow too
const B = BATTLE_BOXES, num = (n) => Number(n).toLocaleString('en-US');
export function typeMark(t) {
  const T = TYPES[t] || { label: t, colour: '#888' }, p = TYPE_MARKS[t], line = p?.[0] === '~';
  return `<i class="tMark" role="img" aria-label="${T.label}" title="${T.label}" style="background:${T.colour}">${p ? `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${line ? p.slice(1) : p}" ${line ? 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"' : 'fill="#fff"'}/></svg>` : T.label[0]}</i>`;
}
/* one box: the slim look, and the full look that shows while the box is open. name: ready-made html. power, rarity, xp (0 to 100), chip (status) and extra (friend battle dots) are optional */
const ARROW = (up) => `<svg class="arw" viewBox="0 0 12 8" aria-hidden="true"><path d="${up ? 'M1.500 6.500 6 2l4.500 4.500' : 'M1.500 1.500 6 6l4.500-4.500'}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function boxHtml({ name, lvl, types = [], rarity, power, hp, max, chip = '', xp, extra = '', mine }) {
  const pct = Math.max(0, Math.min(100, hp / max * 100)), col = pct > 50 ? '#3fc85a' : pct > 20 ? '#f0b400' : '#e8402a', R = rarity && RARITY[rarity], left = Math.max(0, hp), tap = B.tapToOpen;
  const bar = `<div class="bar" role="img" aria-label="${mine ? `HP ${left} of ${max}` : `HP ${Math.ceil(pct)} percent`}"><i style="width:${pct}%;background:${col}"></i>${mine && B.hpNumbers ? `<span class="hpn">${left}/${max}</span>` : ''}</div>`;
  const pow = power && B.power ? `<b class="pow" title="Uni Power" aria-label="Uni Power ${num(power)}">${BOLT}${num(power)}</b>` : '', XP = mine && xp != null, xpBar = `<div class="xpl"><i style="width:${Math.max(0, Math.min(100, xp || 0))}%"></i></div>`;
  const slim = `<div class="slim"><div class="nm">${R && B.rarityGem ? `<i class="gem" role="img" aria-label="${R.label}" title="${R.label}" data-r="${rarity}" style="background:${R.colour}"></i>` : ''}<span class="n">${name}</span>${B.typeMarks ? types.map(typeMark).join('') : ''}<span class="lv">Lv${lvl}</span></div>
    <div class="hpl">${pow}${chip}${bar}${tap ? ARROW(false) : ''}</div>${XP && B.xpLine ? xpBar : ''}${extra}</div>`;
  if (!tap) return slim;
  return `${slim}<div class="full"><div class="nm"><span class="n">${name}</span><span class="lv">Lv${lvl}</span>${ARROW(true)}</div>
    <div class="fg"><div class="ft">${types.map((t) => `<span class="tag" style="background:${TYPES[t]?.colour || '#888'}">${TYPES[t]?.label || t}</span>`).join('')}</div><div class="fp">${power ? `<b class="pow">${BOLT}${num(power)}</b><span class="pw">Uni Power</span>` : ''}${R ? `<span class="fr"><i class="gem" style="background:${R.colour}"></i>${R.label}</span>` : ''}</div></div>
    <div class="hpl">${chip}<span aria-hidden="true">HP</span>${bar}</div>${mine ? `<div class="fn" aria-hidden="true">${left} / ${max}</div>` : ''}${XP ? `<div class="hpl fx">XP${xpBar}</div>` : ''}${extra}</div>`;
}
/* Tap a box to open it, tap again to shrink it. Call once with the two box elements; the game redraws what's inside as often as it likes.
   The slim box keeps its place under the open one, so the Unis (placed around the slim boxes) never move. */
export function tapBoxes(foe, me) {
  if (!B.tapToOpen) return;
  const both = [foe, me], seen = (b) => (b.classList.contains('open') && b.querySelector('.full') || b).getBoundingClientRect(), clash = () => seen(foe).bottom + 4 > seen(me).top;
  const fit = () => {   // keeps the boxes off each other on short screens: first fewer lines, then side by side
    for (const b of both) { b.classList.remove('tight', 'half', 'pop'); b.style.setProperty('--fw', Math.round((b.parentNode?.clientWidth || 360) * B.openWidth) + 'px'); }
    const open = both.filter((b) => b.classList.contains('open')); if (!open.length || !clash()) return;
    for (const b of open) b.classList.add('tight'); if (open.length < 2 || !clash()) return;
    for (const b of open) { b.classList.remove('tight'); b.classList.add('half'); b.style.setProperty('--fw', Math.floor(b.parentNode.clientWidth * .46) + 'px'); }
  };
  const flip = (b) => { b.setAttribute('aria-expanded', b.classList.toggle('open')); fit(); b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 160); };
  for (const b of both) {
    b.classList.add('tap', b === foe ? 'atTop' : 'atEnd'); b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('pointerdown', (e) => e.stopPropagation());   // a tap here doesn't also skip the battle text
    b.addEventListener('click', (e) => { e.stopPropagation(); flip(b); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) flip(b); } });
    if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { if (both.some((x) => x.classList.contains('open'))) fit(); }).observe(b, { childList: true });
  }
  addEventListener('resize', fit); document.fonts?.ready?.then(fit);
}
/* a new battle starts with both boxes slim */
export function shrinkBoxes(...boxes) { for (const b of boxes) if (b.classList.contains('open')) { b.classList.remove('open', 'tight', 'half'); b.setAttribute('aria-expanded', 'false'); } }
/* the small line in the text bar. foe: { types, rarity }, first: 'me', 'foe' or '' (nobody knows yet) */
export function infoLine(foe, first = '') {
  const I = B.infoLine; if (!I) return ''; const R = foe.rarity && RARITY[foe.rarity];
  const a = [I.rarity && R ? `<span class="rar" data-r="${foe.rarity}" style="color:${R.colour}">${R.label}</span>` : '', I.types && foe.types ? foe.types.map((t) => TYPES[t]?.label || t).join(' ') : ''].filter(Boolean).join(' · ');
  return `<span>${a}</span>${I.first && I.first[first] ? `<b class="first">${I.first[first]}</b>` : ''}`;
}
