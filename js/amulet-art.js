/* =====================================================================
   Uni-mons: amulet pictures, drawn in code (AMULETS[...].art in js/data.js;
   guide: docs/AMULETS.md, "The picture")
   =====================================================================
   An amulet's picture is a cord, a FRAME (the metal setting, one style
   per land) and a MOTIF (what's in the middle), in the colours
   { metal, gem } from data.js. Every part is drawn on a 64 x 64 square;
   frames sit around the point (32, 38), motifs around (0, 0) and about
   11 units to each side.
     Add a frame: a function (m) => svg text in FRAMES. m has the shades of
       the metal: m.c normal, m.l light, m.d dark, m.fill a shiny gradient.
     Add a motif: a function (g) => svg text in MOTIFS. g has the gem's
       shades: g.c, g.l light, g.d dark, g.h nearly white, plus g.glow (the
       amulet's glow colour).
   Your own picture instead: art: { pic: "icons/amulets/my_amulet.png" }
   (square, see-through background, 128 px or more).
   All shapes here are original.                                          */
const INK = '#1e1a24';
const hex = (c) => { const n = parseInt(String(c).replace('#', '').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (B[i] - v) * t))).toString(16).padStart(2, '0')).join(''); };
const O = (w = 1.6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const around = (n, r, f, a0 = -90) => Array.from({ length: n }, (_, i) => { const a = (a0 + i * 360 / n) * Math.PI / 180; return f(32 + Math.cos(a) * r, 38 + Math.sin(a) * r, a0 + i * 360 / n, i); }).join('');
const star = (n, R, r, cx = 0, cy = 0, a0 = -90) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (a0 + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; return `${(cx + Math.cos(a) * q).toFixed(2)},${(cy + Math.sin(a) * q).toFixed(2)}`; }).join(' L') + 'Z';

/* the metal settings. Each returns { back, front }: back is drawn under the gem, front over its edge */
export const FRAMES = {
  /* Dark Universe: a pointed, wrought-iron setting with little spikes and a drop */
  gothic: (m) => ({
    hole: 14.5,
    back: `<path d="M32,13 L37,20 L47,20 L48,29 L56,38 L48,47 L47,56 L37,56 L32,63 L27,56 L17,56 L16,47 L8,38 L16,29 L17,20 L27,20Z" fill="${m.fill}" ${O()}/>
      <path d="M32,17.5 L35.6,22.4 L44.6,22.4 L45.6,30 L52,38" fill="none" stroke="${m.l}" stroke-width="1.3" opacity=".9"/>
      ${[[17, 23], [47, 23], [17, 53], [47, 53]].map(([x, y]) => `<circle cx="${x + (x < 32 ? 3.4 : -3.4)}" cy="${y}" r="1.5" fill="${m.d}"/>`).join('')}`,
    front: `<circle cx="32" cy="38" r="15.6" fill="none" stroke="${INK}" stroke-width="3.6"/><circle cx="32" cy="38" r="15.6" fill="none" stroke="${m.c}" stroke-width="1.8" stroke-dasharray="3.1 1.8"/>` }),
  /* Isle of Berk: a round shield boss with rivets and a carved band */
  norse: (m) => ({
    hole: 13.6,
    back: `<circle cx="32" cy="38" r="23" fill="${m.fill}" ${O()}/><circle cx="32" cy="38" r="18.6" fill="none" stroke="${m.d}" stroke-width="5" stroke-dasharray="5.2 2.1"/><circle cx="32" cy="38" r="18.6" fill="none" stroke="${m.l}" stroke-width="1.1" stroke-dasharray="3.4 3.9" stroke-dashoffset="-1"/>
      ${around(4, 21, (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.9" fill="${m.l}" ${O(1.2)}/>`, -45)}`,
    front: `<circle cx="32" cy="38" r="14.6" fill="none" stroke="${INK}" stroke-width="3.2"/><circle cx="32" cy="38" r="14.6" fill="none" stroke="${m.l}" stroke-width="1.5"/>` }),
  /* Wizarding World: a fine gold rim on a turning eight-point star, with four seed gems */
  wizard: (m, g) => ({
    hole: 14.2,
    back: `<path d="${star(8, 25, 19, 32, 38)}" fill="${m.fill}" ${O()}/><path d="${star(8, 22.4, 18.4, 32, 38)}" fill="none" stroke="${m.l}" stroke-width="1"/>
      ${around(4, 20.4, (x, y, a, i) => i === 3 ? '' : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.3" fill="${g.l}" ${O(1.1)}/><circle cx="${(x - .7).toFixed(1)}" cy="${(y - .7).toFixed(1)}" r=".7" fill="#fff"/>`, 0)}`,
    front: `<circle cx="32" cy="38" r="15.4" fill="none" stroke="${INK}" stroke-width="3.6"/><circle cx="32" cy="38" r="15.4" fill="none" stroke="${m.c}" stroke-width="2"/><circle cx="32" cy="38" r="15.4" fill="none" stroke="${m.l}" stroke-width="1" stroke-dasharray="1.2 3"/>` }),
  /* Super Nintendo World: a chunky stepped block with corner studs */
  block: (m) => ({
    hole: 14, square: true,
    back: `<path d="M16,17 H48 V21 H52 V25 H54 V51 H52 V55 H48 V59 H16 V55 H12 V51 H10 V25 H12 V21 H16Z" fill="${m.fill}" ${O()}/><path d="M17.5,20 H46 M13,26 V49" stroke="${m.l}" stroke-width="1.8" fill="none"/><path d="M18,57 H47 M52,27 V50" stroke="${m.d}" stroke-width="1.8" fill="none"/>
      ${[[15, 23.5], [46, 23.5], [15, 49.5], [46, 49.5]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3" fill="${m.d}"/>`).join('')}`,
    front: `<rect x="18.4" y="24.4" width="27.2" height="27.2" fill="none" stroke="${INK}" stroke-width="3.4"/><rect x="18.4" y="24.4" width="27.2" height="27.2" fill="none" stroke="${m.l}" stroke-width="1.4"/>` }),
  /* Celestial Park: sun rays, long and short, around a smooth ring */
  sun: (m) => ({
    hole: 14.6,
    back: `<path d="${star(8, 26, 17, 32, 38)}" fill="${m.d}" ${O()}/><path d="${star(8, 23.4, 17, 32, 38, -67.5)}" fill="${m.fill}" ${O(1.3)}/>`,
    front: `<circle cx="32" cy="38" r="16.4" fill="none" stroke="${INK}" stroke-width="4.4"/><circle cx="32" cy="38" r="16.4" fill="none" stroke="${m.c}" stroke-width="2.7"/><path d="M19.6,30 A15,15 0 0,1 38,22.8" fill="none" stroke="${m.l}" stroke-width="1.3" stroke-linecap="round"/>` }),
};

/* the pictures in the middle, drawn around (0, 0) */
const px = (rows, pal, s = 2) => rows.map((r, y) => [...r].map((ch, x) => pal[ch] ? `<rect x="${(x - r.length / 2) * s}" y="${(y - rows.length / 2) * s}" width="${s + .06}" height="${s + .06}" fill="${pal[ch]}"/>` : '').join('')).join('');
export const MOTIFS = {
  bat: (g) => `<circle cx="0" cy="-1" r="8.4" fill="#fff0b8"/><circle cx="-2.6" cy="-3.6" r="1.6" fill="#e6d08a"/><circle cx="3.6" cy="2" r="1.1" fill="#e6d08a"/>
    <path d="M0,1.8 C1.2,.2 2,-1 2.6,-2.6 L3.4,-.2 C6,-2.8 9,-3 12,-1.4 C9.8,-.4 9.4,1.6 9.6,3.8 C7.8,2.6 6.4,2.9 5.4,4.4 C4,3.6 2,4.2 0,7.4 C-2,4.2 -4,3.6 -5.4,4.4 C-6.4,2.9 -7.8,2.6 -9.6,3.8 C-9.4,1.6 -9.8,-.4 -12,-1.4 C-9,-3 -6,-2.8 -3.4,-.2 L-2.6,-2.6 C-2,-1 -1.2,.2 0,1.8Z" fill="#241634" ${O(1)}/><circle cx="-1.2" cy="2.6" r=".7" fill="${g.glow}"/><circle cx="1.2" cy="2.6" r=".7" fill="${g.glow}"/>`,
  eye: (g) => `<path d="M-11.5,0 C-7,-7.6 7,-7.6 11.5,0 C7,7.6 -7,7.6 -11.5,0Z" fill="#efe6ff" ${O(1.3)}/><circle r="6" fill="${g.glow}" ${O(1.1)}/><circle r="6" fill="none" stroke="${mix(g.glow, '#ffffff', .5)}" stroke-width="1" stroke-dasharray="1 1.8"/><path d="M0,-5.2 C2.4,-1.8 2.4,1.8 0,5.2 C-2.4,1.8 -2.4,-1.8 0,-5.2Z" fill="${INK}"/><circle cx="-2.4" cy="-2.6" r="1.4" fill="#fff"/><path d="M-8,-7.4 L-9.6,-10 M0,-8.8 V-12 M8,-7.4 L9.6,-10" stroke="${g.h}" stroke-width="1.5" stroke-linecap="round"/>`,
  paw: (g) => `<g fill="${g.h}" ${O(1.2)}><path d="M0,-.8 C4.6,-.8 7,3.4 6.4,6.2 C5.7,9.2 2.4,8 0,8 C-2.4,8 -5.7,9.2 -6.4,6.2 C-7,3.4 -4.6,-.8 0,-.8Z"/><ellipse cx="-7.6" cy="-1.4" rx="2.2" ry="3" transform="rotate(-24 -7.6 -1.4)"/><ellipse cx="-2.9" cy="-5.2" rx="2.3" ry="3.2" transform="rotate(-8 -2.9 -5.2)"/><ellipse cx="2.9" cy="-5.2" rx="2.3" ry="3.2" transform="rotate(8 2.9 -5.2)"/><ellipse cx="7.6" cy="-1.4" rx="2.2" ry="3" transform="rotate(24 7.6 -1.4)"/></g>
    <path d="M-9.4,-4.8 L-10.4,-7.6 M-3.4,-8.8 L-3.8,-11.6 M3.4,-8.8 L3.8,-11.6 M9.4,-4.8 L10.4,-7.6" stroke="${g.glow}" stroke-width="1.7" stroke-linecap="round"/>`,
  longship: (g) => `<path d="M-1,-11 V3" stroke="#5a3a20" stroke-width="1.8"/><path d="M-8,-9.4 C-3,-10.6 3,-10.6 7,-9.4 C8.6,-5.6 8,-2 6.4,1 C2,-.4 -4,-.4 -8,1 C-6.4,-2 -6.4,-6 -8,-9.4Z" fill="#f4ead2" ${O(1.1)}/><path d="M-3.6,-10.1 C-2.4,-6 -2.4,-3 -3.6,-.1 M1.6,-10.2 C2.8,-6 2.8,-3 1.8,-.1" stroke="${g.glow}" stroke-width="2.4" fill="none"/>
    <path d="M-11.6,-1.4 C-11.6,2 -10,4 -8,4 H8 C10.4,4 11.6,1 10.4,-2.4 C12.8,-1 12.9,3.4 10.8,6.6 C9.4,8.8 7,9.4 4,9.4 H-4.6 C-9.4,9.4 -12.4,4 -11.6,-1.4Z" fill="#8a5a32" ${O(1.2)}/><g ${O(.8)}><circle cx="-5" cy="5.6" r="1.9" fill="#e8c35a"/><circle cx="0" cy="5.6" r="1.9" fill="${g.glow}"/><circle cx="5" cy="5.6" r="1.9" fill="#e8c35a"/></g>`,
  flame: (g) => `<path d="M.6,-12 C2,-7 8.6,-4 8.2,3.4 C8,8 4.4,10.6 0,10.6 C-4.6,10.6 -8.2,8 -8.2,3.2 C-8.2,-.6 -5.6,-2.4 -4.6,-5.2 C-3.4,-3.8 -3,-2.8 -2.8,-1.4 C-.8,-4 .6,-7.4 .6,-12Z" fill="#ff5a1f" ${O(1.2)}/><path d="M.8,-5 C1.8,-1.8 5.4,0 5,4.4 C4.7,7.6 2.4,9.2 0,9.2 C-2.8,9.2 -5,7.4 -5,4.4 C-5,2 -3.6,1 -2.8,-.4 C-1.8,.6 -1.4,1.4 -1.2,2.2 C0,.2 .8,-1.8 .8,-5Z" fill="#ffb02a"/><path d="M.2,1.6 C1,3.2 2.6,4 2.4,6 C2.2,7.8 1.2,8.6 0,8.6 C-1.4,8.6 -2.4,7.6 -2.4,6 C-2.4,4.4 -.4,3.6 .2,1.6Z" fill="#fff3b0"/>`,
  wave: (g) => `<path d="M-12,7.6 C-12.4,-3 -5.4,-9.6 1.6,-9 C7.6,-8.6 10.8,-3.6 9.4,.4 C8.4,3 5,3.4 3.6,1.4 C6,1.2 6.4,-1.6 4.4,-2.8 C1,-4.6 -2.4,-1.4 -1.8,2.8 C-1.2,6.2 4,7.8 12,5 C10.6,9 6,11.4 0,11.4 C-5,11.4 -9.6,10.4 -12,7.6Z" fill="#48b4ff" ${O(1.2)}/><path d="M-9.4,5.6 C-9.4,-2 -4.8,-6.8 .8,-6.6" stroke="#dff4ff" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M-6.4,7.4 C-3,9.6 3,9.8 7.4,8" stroke="#1f78c8" stroke-width="1.5" fill="none" stroke-linecap="round"/><g fill="#fff"><circle cx="8.8" cy="-7.4" r="1.4"/><circle cx="11.2" cy="-3.6" r="1"/><circle cx="4.4" cy="-11" r="1"/></g>`,
  book: (g) => `<path d="M0,-2 C-3.4,-5 -8.4,-5 -11.6,-3.6 V7 C-8.4,5.8 -3.4,5.8 0,8.8 C3.4,5.8 8.4,5.8 11.6,7 V-3.6 C8.4,-5 3.4,-5 0,-2Z" fill="#fff6dc" ${O(1.3)}/><path d="M0,-2 V8.8" stroke="${INK}" stroke-width="1.2"/><path d="M-9.4,-1.2 C-7,-1.8 -4.6,-1.4 -2.4,0 M-9.4,1.8 C-7,1.2 -4.6,1.6 -2.4,3 M9.4,1.8 C7,1.2 4.6,1.6 2.4,3" stroke="#b08ad8" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="${star(5, 5, 2.1, 0, -7.4)}" fill="#ffe14a" ${O(1)}/><path d="${star(4, 2.4, .8, -7, -8.4)}" fill="${g.glow}"/><path d="${star(4, 2.4, .8, 7.2, -8.8)}" fill="${g.glow}"/>`,
  runestar: (g) => `<path d="${star(4, 12, 4.6)}" fill="${g.glow}" ${O(1.2)}/><path d="${star(4, 9.4, 3.8, 0, 0, -45)}" fill="${g.h}" ${O(1.1)}/><circle r="4.2" fill="${g.d}" ${O(1)}/><path d="M0,-2.8 V2.8 M0,-1 L2,-2.6 M0,1.2 L-2,-.4" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`,
  leaf: (g) => `<path d="M0,11 C-.6,6 -.2,2 0,-1" stroke="#7a5a30" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M0,3.6 C-1.6,-3.4 -7,-5.6 -11.4,-4.8 C-11.4,1.4 -6.4,5.4 0,3.6Z" fill="#6fdc6a" ${O(1.2)}/><path d="M0,1 C-.8,-6.4 3.4,-11.4 9.8,-12 C12,-5 7.4,.8 0,1Z" fill="#a8f07a" ${O(1.2)}/><path d="M-1,2.8 C-3.6,-.4 -6,-2 -8.8,-3 M.8,-.4 C2.4,-4.4 4.6,-7 7.8,-9.4" stroke="#2f8a3a" stroke-width="1.1" fill="none" stroke-linecap="round"/><circle cx="4.6" cy="7" r="1.7" fill="#ff8ab0" ${O(.9)}/>`,
  joystick: (g) => `<path d="M-9.6,4.2 H9.6 L11,10.6 H-11Z" fill="#2a3a8a" ${O(1.2)}/><path d="M-7.8,6 H4" stroke="#6a86f0" stroke-width="1.4"/><circle cx="7" cy="7.4" r="1.7" fill="#ffd23a" ${O(.8)}/><path d="M0,4 L2.6,-5" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><path d="M0,4 L2.6,-5" stroke="#d8dcec" stroke-width="2.2" stroke-linecap="round"/><circle cx="3" cy="-7" r="4.8" fill="#ff4a4a" ${O(1.2)}/><circle cx="1.6" cy="-8.6" r="1.4" fill="#fff"/><path d="M-9,-4.4 H-5 M-7,-6.4 V-2.4" stroke="${g.h}" stroke-width="1.7"/>`,
  pixelgem: () => px(['..kkkkkk..', '.kwaabbck.', 'kwaabbbcck', 'kaaabbbcck', '.kaabbcck.', '..kabbck..', '...kbck...', '....kk....'], { k: '#fff6d8', w: '#ffffff', a: '#ffe98a', b: '#ffc21a', c: '#d87a10' }, 2.5),
  mountain: (g) => `<path d="M-12,9.4 L-5,-3.6 L-1.4,2 L3.4,-9.4 L12,9.4Z" fill="#a8764a" ${O(1.3)}/><path d="M3.4,-9.4 L7.4,-.6 L4.6,1.2 L3,-1.2 L.6,.8 L-.4,-.2Z" fill="#fff8ea"/><path d="M-5,-3.6 L-3.4,-1 L-5,.4 L-7,.2Z" fill="#fff8ea"/><path d="M4.6,1.2 L8,9.4 H2Z" fill="#7a5030"/><path d="M-5,.4 L-3,9.4 H-8Z" fill="#7a5030"/><path d="M-9,9 L-6.6,5.6 L-4,9Z M3.6,9 L6,6 L8.4,9Z" fill="${g.glow}" ${O(.8)}/>`,
  planet: (g) => `<circle r="6.4" fill="#ff9ad0" ${O(1.2)}/><path d="M-6,-1.6 C-2,.2 2,.2 6,-1.8 M-5,3.4 C-2,4.8 2,4.8 5,3.2" stroke="#c85a9a" stroke-width="1.5" fill="none"/><circle cx="-2" cy="-3.4" r="1.4" fill="#fff" opacity=".85"/><path d="M-5.6,3.4 C-10.6,6.4 -12.6,6.8 -12,4.8 C-11.4,3 -8.6,.9 -6.3,-.6 M5.6,-3.4 C10.6,-6.4 12.6,-6.8 12,-4.8 C11.2,-2 2,4.4 -5.6,3.4" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M-5.6,3.4 C-10.6,6.4 -12.6,6.8 -12,4.8 C-11.4,3 -8.6,.9 -6.3,-.6 M5.6,-3.4 C10.6,-6.4 12.6,-6.8 12,-4.8 C11.2,-2 2,4.4 -5.6,3.4" fill="none" stroke="#ffe14a" stroke-width="1.7" stroke-linecap="round"/>
    <path d="${star(4, 2.6, .8, -7.4, -7.8)}" fill="#fff"/><path d="${star(4, 2, .6, 7.6, 8)}" fill="#fff"/><circle cx="2" cy="-10.6" r=".8" fill="#fff"/><circle cx="-3" cy="10.6" r=".8" fill="#fff"/>`,
  sunface: (g) => `<path d="${star(12, 12, 7.4)}" fill="#ff9a1f" ${O(1)}/><circle r="7.4" fill="#ffe14a" ${O(1.2)}/><circle cx="-2.6" cy="-1" r="1.1" fill="${INK}"/><circle cx="2.6" cy="-1" r="1.1" fill="${INK}"/><path d="M-2.8,2 C-1.4,4 1.4,4 2.8,2" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="-4.6" cy="1.6" r="1.1" fill="#ff9a6a"/><circle cx="4.6" cy="1.6" r="1.1" fill="#ff9a6a"/><path d="M-4.6,-4 C-3.4,-5.4 -2,-6 -.4,-6" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  wind: (g) => { const p = 'M-11,-3.4 H2.4 C6.4,-3.4 6.8,-9.4 2.8,-9.6 C.6,-9.7 -.4,-7.8 .6,-6.4 M-9,.8 H7 C12,.8 12.4,7.6 7.6,7.8 C5,7.9 4,5.6 5.2,4.2 M-11,5 H-1.4 C2,5 2,10.4 -1.4,10.4 C-3,10.4 -3.8,9 -3.2,7.8'; return `<path d="${p}" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#e8fffb" stroke-width="2.1" stroke-linecap="round"/>`; },
};

let N = 0;
/* the whole picture. it: { art, colour }; size in px */
export function amuletSvg(it, size = 40, opts = {}) {
  const A = it.art || {}, head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 66" width="${size}" height="${size}" class="amuPic">`;
  if (A.pic) return `${head}<image href="${A.pic}" width="64" height="64"/></svg>`;
  const metal = A.metal || '#d4a520', gem = A.gem || it.colour || '#5a2f8e', id = 'am' + (N++), glow = it.colour || gem;
  const m = { c: metal, l: mix(metal, '#ffffff', .55), d: mix(metal, '#000000', .38), fill: `url(#${id}m)` };
  const g = { c: gem, l: mix(gem, '#ffffff', .45), d: mix(gem, '#000000', .35), h: mix(gem, '#ffffff', .82), glow };
  const F = (FRAMES[A.frame] || FRAMES.sun)(m, g), M = MOTIFS[A.motif];
  const gemShape = F.square ? `<rect x="18" y="24" width="28" height="28" fill="url(#${id}g)"/>` : `<circle cx="32" cy="38" r="${F.hole + 1.2}" fill="url(#${id}g)"/>`;
  return `${head}<defs><linearGradient id="${id}m" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${m.l}"/><stop offset=".45" stop-color="${m.c}"/><stop offset="1" stop-color="${m.d}"/></linearGradient>
    <radialGradient id="${id}g" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${mix(gem, glow, .55)}"/><stop offset=".55" stop-color="${g.c}"/><stop offset="1" stop-color="${g.d}"/></radialGradient></defs>
    <path d="M12,1 C16,9 24,12 32,13 C40,12 48,9 52,1" fill="none" stroke="${INK}" stroke-width="4"/><path d="M12,1 C16,9 24,12 32,13 C40,12 48,9 52,1" fill="none" stroke="${mix(metal, '#6a4a30', .5)}" stroke-width="2" stroke-dasharray="${opts.plain ? '0' : '2.4 1.2'}"/>
    ${F.back}<circle cx="32" cy="13.4" r="3.4" fill="${m.fill}" ${O(1.4)}/><circle cx="32" cy="13.4" r="1.1" fill="${INK}"/>
    ${gemShape}<g transform="translate(32 38)${F.square ? '' : ' scale(1.03)'}">${M ? M(g) : ''}</g>${F.front}
    <path d="M${F.square ? '21,33 V27 H29' : '21.6,33.4 C22.6,30 25,27.4 28.6,26.2'}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" opacity=".55"/></svg>`;
}
/* the game's own ART.item draws amulets with this (icon: "amulet") */
if (typeof ART !== 'undefined' && ART.item && !ART.item.amulets) {
  const base = ART.item;
  ART.item = (it, size = 40) => (it && it.icon === 'amulet' ? amuletSvg(it, size) : base(it, size));
  ART.item.amulets = true;
}
