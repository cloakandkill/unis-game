/* =====================================================================
   Uni-mons — MAP THEMES
   Each faction's land has its own map look, on the hand-made park map
   AND on the real-world street map:
     gloom  (Dark Universe)        gothic ink-stained sketch map
     dragon (Isle of Berk)         hand-drawn Viking chart on hide
     arcane (Wizarding World)      living enchanted ink on parchment
     pixel  (Super Nintendo World) bright platformer overworld
     hub    (Celestial Park)       the classic star chart (unchanged)
   All settings are data: MAP_STYLES[id].theme in data.js (colours,
   strengths, fonts, light, fog, outline ...), and the street-map colours
   in WORLD_MAP.palette[id]. Guide: docs/MAP-THEMES.md.

   HOW IT IS MADE (cheap on a phone)
   - Park map: one canvas painted once per style (paintParkMap), drawn
     on the ground plane. Paper grain, ink edges, hatching, sketches,
     sea serpents, runes, compass roses, labels ... are all baked in.
   - Street map: the flat layers (ground, water, parks, roads) keep
     their vertex colours, and a small shader addition (themeWorld) mixes
     in two tiling textures painted once per style in world space:
       pattern  R = paper grain   G = water strokes   B = park/wood marks
       deco     R = ink sketches  G = accent ink      B = road/wall hatching
     plus trail dots/dashes along roads (extra triangles in the same
     mesh: no extra draw calls).
   - 3D models stay 3D: the style sets the light colours (tint), the ink
     outline colour, fog and sky. Arcane adds ink that draws itself in
     around you (a shader fade) and footprints (one instanced mesh); pixel
     adds a few floating clouds (one instanced mesh).
   - Switching style disposes the old textures (see setWorldStyle).
   ===================================================================== */
import * as THREE from 'three';
import { mixHex, shadeHex, setInkColour, setModelTint } from './models.js?v=20261225.1750';

const TAU = Math.PI * 2;
const K = 0.1;                                   // map units -> 3D units
const STYLES = () => (typeof MAP_STYLES !== 'undefined' ? MAP_STYLES : {});
const LOOKS = ['gloom', 'dragon', 'arcane', 'pixel'];

/* ---------- settings ---------- */
const DEF = {
  look: 'classic', ink: '#2a1d14', accent: '#9a1f24', outside: '#d8c8a0', land: '#e9dcc0', greenInk: '#2a3a1a', water: '#8cb0c0', waterInk: '#223040',
  grain: 0.5, decor: 1, wobble: 3, pathWidth: 44, pathEdge: 5, labelFont: "'IM Fell English', serif", label: null, groundLabels: true,
  light: null, fog: null, outline: null, vignette: null, compass: false, reveal: null, footprints: null, clouds: 0,
  world: { scale: 100, decoScale: 160, grain: [0.5, 0.3, 0.4, 0.3], waterInk: 0.7, greenInk: 0.7, decoInk: 0.6, accentInk: 0.5, roadInk: 0.25, roadScale: 1, casing: null, dots: null, bldInk: 0 },
};
/* the resolved theme for a map style id ({ themed:false } for the classic look) */
export function themeOf(id) {
  const st = STYLES()[id] || STYLES().hub || {}, t = st.theme;
  if (!t || !LOOKS.includes(t.look)) return { id, st, themed: false, look: 'classic' };
  return { ...DEF, ...t, id, st, themed: true, world: { ...DEF.world, ...(t.world || {}) } };
}
/* street-map ground colour for "auto" (matches the park map's outside, so the park edge blends in) */
export function themeGround(id) { const T = themeOf(id); return T.themed ? T.outside : null; }
/* floating sign style (textSprite options) */
export function labelStyle(id, big) {
  const T = themeOf(id); if (!T.themed || !T.label) return null;
  const fam = T.labelFont.replace(/^italic\s+/, ''), ital = /^italic/.test(T.labelFont) ? 'italic ' : '';
  const font = T.look === 'pixel' ? `${big ? 28 : 24}px ${fam}` : `${ital}bold 44px ${fam}`;
  return { font, fg: T.label.fg, bg: T.label.bg };
}

/* ---------- small helpers ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function rgbOf(hex) { const h = String(hex).replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgba(hex, a) { const [r, g, b] = rgbOf(hex); return `rgba(${r},${g},${b},${a})`; }
function pip(pts, x, y) { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function path(c, pts, close) { c.beginPath(); for (let i = 0; i < pts.length; i++) i ? c.lineTo(pts[i][0], pts[i][1]) : c.moveTo(pts[i][0], pts[i][1]); if (close) c.closePath(); }
/* closed wobbly ellipse */
function blobPts(x, y, rx, ry, R, wob, step = 14) {
  const n = Math.max(18, Math.round(TAU * Math.max(rx, ry) / step)), ph = [R() * TAU, R() * TAU, R() * TAU];
  return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = wob * (Math.sin(a * 3 + ph[0]) * .5 + Math.sin(a * 7 + ph[1]) * .3 + Math.sin(a * 13 + ph[2]) * .2); return [x + Math.cos(a) * (rx + k), y + Math.sin(a) * (ry + k)]; });
}
/* open polyline, subdivided with a smooth sideways wobble */
function wobLine(pts, R, wob, step = 18) {
  const out = []; const ph = R() * TAU, ph2 = R() * TAU;
  let along = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step)), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
    for (let k = 0; k < n; k++) { const t = k / n, s = along + L * t, o = wob * (Math.sin(s / 37 + ph) * .65 + Math.sin(s / 13 + ph2) * .35); out.push([ax + (bx - ax) * t + nx * o, ay + (by - ay) * t + ny * o]); }
    along += L;
  }
  out.push(pts[pts.length - 1]); return out;
}
/* points every `step` along a polyline: [x, y, angle] */
function along(pts, step, offset = 0, close = false) {
  const P = close ? [...pts, pts[0]] : pts, out = []; let carry = offset;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    let s = carry; while (s < L) { const t = s / L; out.push([ax + (bx - ax) * t, ay + (by - ay) * t, a]); s += step; }
    carry = s - L;
  }
  return out;
}
/* offset a polyline sideways by d */
function offsetLine(pts, d) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d]; });
}
/* draw fn(x, y) and, for tileable textures, its copies across the edges */
function tiled(S, x, y, r, fn) { fn(x, y); if (!S) return; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X > -r && Y > -r && X < S + r && Y < S + r) fn(X, Y); } }

/* =====================================================================
   GLYPHS — little hand-drawn marks shared by the park painter and the
   street-map textures. All drawn with the canvas's current colours.
   (c, x, y, s = size in px, R = random)
   ===================================================================== */
const G = {
  /* --- Viking chart --- */
  tree(c, x, y, s, R) {       // a chart conifer: two inked tiers on a stem
    c.beginPath(); c.moveTo(x, y + s * .5); c.lineTo(x, y); c.stroke();
    c.beginPath(); c.moveTo(x, y - s * .62); c.lineTo(x + s * .26, y - s * .12); c.lineTo(x + s * .12, y - s * .14); c.lineTo(x + s * .34, y + s * .2); c.lineTo(x - s * .34, y + s * .2); c.lineTo(x - s * .12, y - s * .14); c.lineTo(x - s * .26, y - s * .12); c.closePath(); c.fill();
  },
  hill(c, x, y, s, R) {       // a chart hill: an arch with shading strokes on one side
    c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s * .2, y - s * 1.3, x + s, y); c.stroke();
    c.beginPath(); for (let i = 0; i < 4; i++) { const t = .15 + i * .17, px = x + s * (t * 1.4 - .1), py = y - s * (1 - Math.pow(t * 1.4 - .55, 2) * 2.2) * .55; c.moveTo(px, py); c.lineTo(px + s * .12, y - s * .05); } c.stroke();
  },
  wave(c, x, y, s) {          // a small wave crest
    c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s * .5, y - s * .55, x, y); c.quadraticCurveTo(x + s * .5, y - s * .55, x + s, y); c.stroke();
  },
  serpent(c, x, y, s, R, dir = 1) {   // a sea serpent: humps, a finned head and a curled tail (original doodle)
    c.save(); c.translate(x, y); c.scale(dir, 1);
    const lw = c.lineWidth; c.lineJoin = 'round'; c.lineCap = 'round';
    // humps
    for (let i = 0; i < 3; i++) { const hx = -s * 1.1 + i * s * .78, r = s * (.36 - i * .05); c.beginPath(); c.arc(hx, 0, r, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(hx, 0, r * .62, Math.PI, 0); c.globalAlpha *= .6; c.stroke(); c.globalAlpha /= .6; for (let k = 0; k < 3; k++) { const a = Math.PI + (k + 1) / 4 * Math.PI; c.beginPath(); c.moveTo(hx + Math.cos(a) * r * .62, Math.sin(a) * r * .62); c.lineTo(hx + Math.cos(a) * r, Math.sin(a) * r); c.stroke(); } }
    // neck + head
    c.beginPath(); c.moveTo(s * 1.15, 0); c.bezierCurveTo(s * 1.2, -s * .7, s * 1.5, -s * .95, s * 1.85, -s * .82); c.lineTo(s * 2.25, -s * .7); c.quadraticCurveTo(s * 2.0, -s * .55, s * 1.62, -s * .52); c.quadraticCurveTo(s * 1.42, -s * .4, s * 1.42, 0); c.stroke();
    c.beginPath(); c.arc(s * 1.86, -s * .76, lw * .9, 0, TAU); c.fill();
    // fin crest
    c.beginPath(); for (let k = 0; k < 4; k++) { const t = k / 4, bx = s * (1.2 + t * .55), by = -s * (.35 + t * .5); c.moveTo(bx, by); c.lineTo(bx - s * .18, by - s * .2); c.lineTo(bx + s * .08, by - s * .05); } c.stroke();
    // tail curl
    c.beginPath(); c.moveTo(-s * 1.55, 0); c.quadraticCurveTo(-s * 1.75, -s * .55, -s * 1.45, -s * .62); c.quadraticCurveTo(-s * 1.22, -s * .6, -s * 1.32, -s * .4); c.stroke();
    // water lines
    c.globalAlpha *= .7; for (const [a, b] of [[-1.9, -1.45], [-.7, -.55], [.1, .25], [.9, 1.1], [1.5, 2.2]]) { c.beginPath(); c.moveTo(s * a, s * .06); c.lineTo(s * b, s * .06); c.stroke(); } c.globalAlpha /= .7;
    c.restore();
  },
  ship(c, x, y, s) {          // a little longship doodle
    c.save(); c.translate(x, y); c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-s, -s * .1); c.quadraticCurveTo(-s * .2, s * .35, s, -s * .1); c.quadraticCurveTo(s * 1.1, -s * .45, s * 1.25, -s * .55); c.moveTo(-s, -s * .1); c.quadraticCurveTo(-s * 1.1, -s * .45, -s * 1.25, -s * .55); c.stroke();
    c.beginPath(); c.moveTo(0, s * .05); c.lineTo(0, -s * 1.2); c.stroke();
    c.beginPath(); c.moveTo(-s * .55, -s * 1.05); c.quadraticCurveTo(0, -s * .85, s * .55, -s * 1.05); c.lineTo(s * .5, -s * .3); c.quadraticCurveTo(0, -s * .15, -s * .5, -s * .3); c.closePath(); c.globalAlpha *= .25; c.fill(); c.globalAlpha /= .25; c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * s * .3 + s * .06, s * .02); c.lineTo(i * s * .3 - s * .02, s * .2); c.stroke(); }
    c.restore();
  },
  rune(c, x, y, s, R) {       // rune-like mark: a stave with 1-3 straight branches (made up, not a real alphabet)
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x, y + s);
    const n = 1 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) { const yy = y - s + (i + .5) * (2 * s / (n + .5)), d = R() < .5 ? -1 : 1, kind = R(); c.moveTo(x, yy); if (kind < .4) c.lineTo(x + d * s * .6, yy + s * .45); else if (kind < .75) c.lineTo(x + d * s * .6, yy - s * .4); else { c.lineTo(x + s * .55, yy + s * .35); c.moveTo(x, yy); c.lineTo(x - s * .55, yy + s * .35); } }
    c.stroke();
  },
  stone(c, x, y, s, R) {      // a standing stone with a rune
    c.beginPath(); c.moveTo(x - s * .45, y + s); c.lineTo(x - s * .5, y - s * .6); c.quadraticCurveTo(x, y - s * 1.2, x + s * .45, y - s * .6); c.lineTo(x + s * .5, y + s); c.closePath(); c.stroke();
    const lw = c.lineWidth; c.lineWidth = lw * .7; G.rune(c, x, y - s * .05, s * .38, R); c.lineWidth = lw;
  },
  cross(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke(); },
  /* --- gothic sketch --- */
  deadTree(c, x, y, s, R) {   // scribbly bare tree with forked branches
    const br = (x0, y0, a, L, d) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (R() - .5) * L * .4, (y0 + y1) / 2 + (R() - .5) * L * .3, x1, y1); c.stroke(); if (d > 0) { const n = 2 + (R() < .35 ? 1 : 0); for (let i = 0; i < n; i++) br(x1, y1, a + (R() - .5) * 1.3 + (i - (n - 1) / 2) * .55, L * (.55 + R() * .2), d - 1); } };
    const lw = c.lineWidth; c.lineWidth = lw * 1.8; c.beginPath(); c.moveTo(x - s * .08, y); c.lineTo(x - s * .02, y - s * .45); c.moveTo(x + s * .08, y); c.lineTo(x + s * .03, y - s * .45); c.stroke(); c.lineWidth = lw;
    br(x, y - s * .4, -Math.PI / 2 + (R() - .5) * .3, s * .35, 3);
    c.beginPath(); c.moveTo(x - s * .35, y + s * .02); c.lineTo(x + s * .35, y + s * .02); c.stroke();
  },
  grave(c, x, y, s, R) {      // headstone with hatched side and a cross
    c.beginPath(); c.moveTo(x - s * .4, y); c.lineTo(x - s * .4, y - s * .7); c.quadraticCurveTo(x, y - s * 1.15, x + s * .4, y - s * .7); c.lineTo(x + s * .4, y); c.stroke();
    c.beginPath(); for (let i = 0; i < 4; i++) { const xx = x + s * (.12 + i * .08); c.moveTo(xx, y - s * .05); c.lineTo(xx + s * .05, y - s * .7 + i * s * .03); } c.globalAlpha *= .6; c.stroke(); c.globalAlpha /= .6;
    c.beginPath(); c.moveTo(x - s * .08, y - s * .55); c.lineTo(x - s * .08, y - s * .25); c.moveTo(x - s * .2, y - s * .45); c.lineTo(x + s * .04, y - s * .45); c.stroke();
    c.beginPath(); c.moveTo(x - s * .6, y + s * .03); c.lineTo(x + s * .6, y + s * .03); c.stroke();
  },
  spire(c, x, y, s, R) {      // a tall gothic spire / chapel sketched with hatching
    c.beginPath(); c.moveTo(x - s * .35, y); c.lineTo(x - s * .35, y - s * .9); c.lineTo(x, y - s * 2); c.lineTo(x + s * .35, y - s * .9); c.lineTo(x + s * .35, y);
    c.moveTo(x - s * .75, y); c.lineTo(x - s * .75, y - s * .55); c.lineTo(x - s * .35, y - s * .85); c.moveTo(x + s * .75, y); c.lineTo(x + s * .75, y - s * .55); c.lineTo(x + s * .35, y - s * .85); c.stroke();
    c.beginPath(); c.moveTo(x, y - s * .2); c.lineTo(x, y - s * .55); c.arc(x, y - s * .55, s * .1, Math.PI, 0); c.lineTo(x + s * .1, y - s * .2); c.stroke();
    c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x, y - s * 2.25); c.moveTo(x - s * .08, y - s * 2.15); c.lineTo(x + s * .08, y - s * 2.15); c.stroke();
    c.globalAlpha *= .55; c.beginPath(); for (let i = 0; i < 7; i++) { const yy = y - s * (.05 + i * .12); c.moveTo(x + s * .12, yy); c.lineTo(x + s * .35, yy - s * .1); } for (let i = 0; i < 4; i++) { const yy = y - s * (.05 + i * .12); c.moveTo(x + s * .45, yy); c.lineTo(x + s * .75, yy - s * .12); } c.stroke(); c.globalAlpha /= .55;
  },
  bat(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y - s * .2); c.quadraticCurveTo(x - s * .7, y - s * .5, x - s * .45, y - s * .1); c.quadraticCurveTo(x - s * .3, y - s * .35, x - s * .1, y); c.lineTo(x, y - s * .15); c.lineTo(x + s * .1, y); c.quadraticCurveTo(x + s * .3, y - s * .35, x + s * .45, y - s * .1); c.quadraticCurveTo(x + s * .7, y - s * .5, x + s, y - s * .2); c.quadraticCurveTo(x + s * .5, y + s * .05, x, y + s * .18); c.quadraticCurveTo(x - s * .5, y + s * .05, x - s, y - s * .2); c.fill(); },
  splotch(c, x, y, s, R) {    // an ink blot with drips and spatter
    const n = 14, pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = s * (.6 + R() * .5); return [x + Math.cos(a) * r, y + Math.sin(a) * r * .85]; });
    c.beginPath(); c.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } c.fill();
    for (let i = 0; i < 2 + R() * 3; i++) { const dx = x + (R() - .5) * s, L = s * (.6 + R() * 1.2), w = s * (.07 + R() * .08); c.beginPath(); c.moveTo(dx - w, y); c.lineTo(dx - w * .7, y + L); c.arc(dx, y + L, w * 1.3, Math.PI, 0, true); c.lineTo(dx + w, y); c.fill(); }
    for (let i = 0; i < 6 + R() * 10; i++) { const a = R() * TAU, r = s * (1.1 + R() * 1.4); c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, s * (.03 + R() * .08), 0, TAU); c.fill(); }
  },
  ringStain(c, x, y, s, R) {  // a cup/tide-mark ring
    c.beginPath(); c.ellipse(x, y, s, s * (.9 + R() * .15), R() * 3, 0, TAU * (.8 + R() * .2)); c.stroke();
  },
  crow(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s * .5, y - s * .45, x, y); c.quadraticCurveTo(x + s * .5, y - s * .45, x + s, y); c.stroke(); },
  /* --- enchanted ink --- */
  penTree(c, x, y, s) { c.beginPath(); c.arc(x, y - s * .55, s * .42, 0, TAU); c.moveTo(x, y - s * .13); c.lineTo(x, y + s * .3); c.stroke(); },
  star(c, x, y, s) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? s * .32 : s; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + r, y); } c.closePath(); c.fill(); },
  curl(c, x, y, s, R) {       // a pen flourish
    const d = R() < .5 ? -1 : 1; c.beginPath(); c.moveTo(x - s, y + s * .2); c.bezierCurveTo(x - s * .4, y - s * .6, x + s * .2, y + s * .6, x + s * .6 * d, y - s * .1); c.arc(x + s * .45 * d, y - s * .25, s * .2, 0, TAU * .8); c.stroke();
  },
  footprint(c, x, y, s, a, left) {   // a shoe print pointing along angle a
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.scale(left ? -1 : 1, 1);
    c.beginPath(); c.ellipse(0, -s * .28, s * .26, s * .42, .12, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-s * .02, s * .42, s * .2, s * .22, 0, 0, TAU); c.fill(); c.restore();
  },
  /* --- platform overworld --- */
  pixHill(c, x, y, s, fill, ink, hi) {  // rounded hill with a bold outline and a highlight
    c.beginPath(); c.moveTo(x - s, y); c.bezierCurveTo(x - s, y - s * 1.5, x + s, y - s * 1.5, x + s, y); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = Math.max(3, s * .12); c.strokeStyle = ink; c.stroke();
    c.beginPath(); c.ellipse(x - s * .38, y - s * .72, s * .16, s * .3, -.5, 0, TAU); c.fillStyle = hi; c.fill();
    c.beginPath(); c.arc(x + s * .25, y - s * .35, s * .07, 0, TAU); c.arc(x + s * .5, y - s * .2, s * .05, 0, TAU); c.fillStyle = ink; c.fill();
  },
  bush(c, x, y, s, fill, ink) { c.lineWidth = Math.max(2.5, s * .14); c.strokeStyle = ink; c.fillStyle = fill; c.beginPath(); c.arc(x - s * .55, y, s * .5, Math.PI, 0); c.arc(x, y - s * .25, s * .6, Math.PI, 0); c.arc(x + s * .55, y, s * .5, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); },
  flower(c, x, y, s, petal, ink) { c.fillStyle = petal; c.strokeStyle = ink; c.lineWidth = Math.max(1.5, s * .18); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * s * .5, y + Math.sin(a) * s * .5, s * .42, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.arc(x, y, s * .32, 0, TAU); c.fillStyle = '#ffd84a'; c.fill(); c.stroke(); },
  node(c, x, y, r, fill, ink) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = Math.max(3, r * .28); c.strokeStyle = ink; c.stroke(); c.beginPath(); c.arc(x - r * .3, y - r * .3, r * .28, 0, TAU); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); },
};

/* ---------- compass roses ---------- */
export function drawCompass(c, x, y, r, T, R = rng(7)) {
  const ink = T.ink, acc = T.accent; c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round';
  const star = (n, R1, R2, fillA, fillB, rot = 0) => { for (let i = 0; i < n; i++) { const a = rot + i / n * TAU - Math.PI / 2, b1 = a - Math.PI / n, b2 = a + Math.PI / n; for (const [side, f] of [[b1, fillA], [b2, fillB]]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R1, Math.sin(a) * R1); c.lineTo(Math.cos(side) * R2, Math.sin(side) * R2); c.closePath(); c.fillStyle = f; c.fill(); c.stroke(); } } };
  if (T.look === 'pixel') {
    c.lineWidth = r * .09; c.strokeStyle = ink;
    c.beginPath(); c.arc(0, 0, r * .72, 0, TAU); c.fillStyle = '#ffffff'; c.fill(); c.stroke();
    star(4, r * .95, r * .2, '#e8402a', '#ffd84a');
    c.beginPath(); c.arc(0, 0, r * .12, 0, TAU); c.fillStyle = ink; c.fill();
    c.fillStyle = ink; c.font = `${Math.round(r * .34)}px 'Press Start 2P', monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, -r * 1.18);
  } else if (T.look === 'dragon') {   // carved wooden compass: a ring of rune ticks, an 8-point star
    c.lineWidth = r * .03; c.strokeStyle = ink;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = rgba('#e8d2a0', .9); c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, r * .86, 0, TAU); c.stroke();
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * .86, Math.sin(a) * r * .86); c.lineTo(Math.cos(a) * r * (i % 4 ? .92 : .98), Math.sin(a) * r * (i % 4 ? .92 : .98)); c.stroke(); }
    c.lineWidth = r * .025; star(8, r * .55, r * .14, rgba(ink, .75), rgba('#f2e2b8', .95), Math.PI / 8);
    c.lineWidth = r * .03; star(4, r * .84, r * .18, acc, rgba('#f2e2b8', .95));
    c.beginPath(); c.arc(0, 0, r * .07, 0, TAU); c.fillStyle = ink; c.fill();
    c.lineWidth = r * .035; G.rune(c, 0, -r * 1.16, r * .1, rng(3));
  } else if (T.look === 'gloom') {   // thin pen compass, crimson north, sketched ring
    c.lineWidth = r * .02; c.strokeStyle = ink;
    for (let k = 0; k < 2; k++) { c.beginPath(); c.arc((R() - .5) * r * .03, (R() - .5) * r * .03, r * (.9 + k * .04), 0, TAU); c.stroke(); }
    star(8, r * .5, r * .1, rgba(ink, .85), 'rgba(0,0,0,0)', Math.PI / 8);
    star(4, r * .95, r * .14, rgba(ink, .9), 'rgba(0,0,0,0)');
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * .95); c.lineTo(r * .14, -r * .14); c.closePath(); c.fillStyle = acc; c.fill(); c.stroke();
    c.fillStyle = ink; c.font = `${Math.round(r * .3)}px 'IM Fell English', serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, -r * 1.15);
  } else {   // arcane: fine engraved 16-point rose
    c.lineWidth = r * .015; c.strokeStyle = ink;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, r * .93, 0, TAU); c.stroke();
    for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * .93, Math.sin(a) * r * .93); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
    star(16, r * .45, r * .08, rgba(ink, .55), 'rgba(0,0,0,0)', Math.PI / 16);
    star(8, r * .7, r * .1, rgba(ink, .85), 'rgba(0,0,0,0)', Math.PI / 8);
    star(4, r * .9, r * .13, rgba(ink, .95), rgba('#f4e8c8', .9));
    c.beginPath(); c.arc(0, 0, r * .05, 0, TAU); c.fillStyle = acc; c.fill();
    c.fillStyle = ink; c.font = `italic ${Math.round(r * .26)}px 'IM Fell English', serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, -r * 1.14);
  }
  c.restore();
}

/* =====================================================================
   STREET-MAP TEXTURES (tiling, painted once per style)
   pattern: R grain (0.5 = no change)  G water marks   B park/wood marks
   deco:    R ink sketches             G accent ink    B road/wall hatching
   ===================================================================== */
const TEX_SIZE = 1024;
/* draws: [fn(ctx) for R, G, B]. Each channel is painted straight into its own colour channel (no pixel
   read-back, which is slow on phones): R first with normal blending (grey base for grain, black for ink),
   then G and B added with 'lighter' in pure green / blue, which leaves the other channels alone. */
function channels(S, draws, greyR) {
  const out = canvas(S), c = out.getContext('2d');
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.fillStyle = greyR ? 'rgb(128,0,0)' : '#000'; c.fillRect(0, 0, S, S);
  const cols = ['rgb(255,0,0)', 'rgb(0,255,0)', 'rgb(0,0,255)'];
  for (let ch = 0; ch < 3; ch++) {
    if (!draws[ch]) continue;
    c.save(); c.globalCompositeOperation = ch === 0 && greyR ? 'source-over' : 'lighter';
    c.strokeStyle = c.fillStyle = cols[ch]; draws[ch](c, cols[ch]); c.restore();
  }
  return out;
}
/* paper grain (R of the pattern), drawn with white (lighter) and black (darker) */
function grainDraw(look, S, R, lightRGB = '255,255,255') {
  return (c) => {
    const dark = (a) => rgba('#000000', a), light = (a) => `rgba(${lightRGB},${a})`;
    // large soft mottling
    const blobs = look === 'pixel' ? 0 : look === 'gloom' ? 60 : 40;
    for (let i = 0; i < blobs; i++) { const x = R() * S, y = R() * S, r = 40 + R() * 160, d = R() < (look === 'gloom' ? .7 : .5); tiled(S, x, y, r, (X, Y) => { const g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, d ? dark(look === 'gloom' ? .35 : .16) : light(.14)); g.addColorStop(1, d ? dark(0) : light(0)); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }); }
    if (look === 'pixel') {   // checkerboard tiles + a soft bevel on each
      const n = 16, q = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { c.fillStyle = (i + j) % 2 ? light(.16) : dark(.12); c.fillRect(i * q, j * q, q, q); c.fillStyle = light(.1); c.fillRect(i * q, j * q, q, 3); c.fillStyle = dark(.08); c.fillRect(i * q, j * q + q - 3, q, 3); }
      return;
    }
    // fibres / pen grain
    const fib = look === 'dragon' ? 2600 : look === 'gloom' ? 1800 : 1400;
    c.lineWidth = 1.2;
    for (let i = 0; i < fib; i++) { const x = R() * S, y = R() * S, a = (look === 'dragon' ? .4 : R() * TAU) + (R() - .5) * .8, L = 4 + R() * (look === 'dragon' ? 22 : 10); c.strokeStyle = R() < .5 ? dark(.18) : light(.2); tiled(S, x, y, L, (X, Y) => { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L); c.stroke(); }); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = R() < .5 ? dark(.2) : light(.2); c.fillRect(R() * S, R() * S, 1.5, 1.5); }
    if (look === 'gloom') {   // ink washes with darker tide edges
      for (let i = 0; i < 4; i++) { const x = R() * S, y = R() * S, r = 20 + R() * 50; c.lineWidth = 2 + R() * 2; c.strokeStyle = dark(.22); tiled(S, x, y, r, (X, Y) => G.ringStain(c, X, Y, r, R)); }
    }
    if (look === 'arcane') {  // fold creases: a dark line with a light line beside it
      for (const f of [.25, .5, .75]) { c.lineWidth = 2; c.strokeStyle = dark(.35); c.beginPath(); c.moveTo(f * S, 0); c.lineTo(f * S, S); c.moveTo(0, f * S); c.lineTo(S, f * S); c.stroke(); c.strokeStyle = light(.4); c.beginPath(); c.moveTo(f * S + 3, 0); c.lineTo(f * S + 3, S); c.moveTo(0, f * S + 3); c.lineTo(S, f * S + 3); c.stroke(); }
    }
  };
}
function worldDraws(T) {
  const look = T.look, S = TEX_SIZE;
  const pat = [grainDraw(look, S, rng(11), '255,0,0'), null, null], deco = [null, null, null];
  if (look === 'dragon') {
    pat[1] = (c) => { const R = rng(21); c.lineWidth = 3; for (let y = 20; y < S; y += 46) for (let x = (y / 46 % 2) * 40; x < S; x += 80) { const X = x + (R() - .5) * 24, Y = y + (R() - .5) * 10; if (R() < .82) tiled(S, X, Y, 20, (a, b) => G.wave(c, a, b, 12 + R() * 6)); } c.lineWidth = 4; tiled(S, S * .3, S * .62, 160, (a, b) => G.serpent(c, a, b, 70, R, 1)); c.lineWidth = 3.5; tiled(S, S * .78, S * .22, 80, (a, b) => G.ship(c, a, b, 34)); };
    pat[2] = (c) => { const R = rng(31); c.lineWidth = 2.5; for (let i = 0; i < 260; i++) { const cx = R() * S, cy = R() * S, n = 2 + R() * 5; for (let k = 0; k < n; k++) { const x = cx + (R() - .5) * 50, y = cy + (R() - .5) * 34; tiled(S, x, y, 16, (a, b) => G.tree(c, a, b, 13 + R() * 6, R)); } } };
    deco[0] = (c) => { const R = rng(41); c.lineWidth = 3; for (let i = 0; i < 16; i++) { const x = R() * S, y = R() * S, k = R(); tiled(S, x, y, 40, (a, b) => k < .45 ? G.hill(c, a, b, 26 + R() * 10, R) : k < .75 ? G.stone(c, a, b, 16, R) : G.cross(c, a, b, 9)); } c.lineWidth = 2.5; for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 20, (a, b) => G.rune(c, a, b, 9, R)); } };
    deco[1] = (c) => { const R = rng(51); c.lineWidth = 3; for (let i = 0; i < 4; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 20, (a, b) => G.cross(c, a, b, 7)); } };
  } else if (look === 'gloom') {
    pat[1] = (c) => { const R = rng(22); c.lineWidth = 2.2; for (let i = 0; i < 700; i++) { const x = R() * S, y = R() * S, L = 10 + R() * 26; tiled(S, x, y, L, (a, b) => { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + L / 2, b - 3, a + L, b + (R() - .5) * 3); c.stroke(); }); } };
    pat[2] = (c) => { const R = rng(32); c.lineWidth = 1.5; c.globalAlpha = .55; c.beginPath(); for (let i = -S; i < S * 2; i += 7) { c.moveTo(i + (R() - .5) * 3, S); c.lineTo(i + S + (R() - .5) * 3, 0); } c.stroke(); c.globalAlpha = .9;
      for (let i = 0; i < 90; i++) { const x = R() * S, y = R() * S, r = 26 + R() * 50, a = .5 + R() * .9; tiled(S, x, y, r * 1.5, (X, Y) => { c.save(); path(c, blobPts(X, Y, r, r * .7, R, r * .35), true); c.clip(); c.beginPath(); const ca = Math.cos(a), sa = Math.sin(a); for (let m = -r * 1.5; m < r * 1.5; m += 5) { c.moveTo(X + ca * m - sa * r * 1.5, Y + sa * m + ca * r * 1.5); c.lineTo(X + ca * m + sa * r * 1.5, Y + sa * m - ca * r * 1.5); } c.stroke(); c.restore(); }); }
      c.globalAlpha = 1; c.lineWidth = 2.5; for (let i = 0; i < 60; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 40, (a, b) => G.deadTree(c, a, b, 30 + R() * 14, R)); } };
    deco[0] = (c) => { const R = rng(42); c.lineWidth = 2.5; for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S, k = R(); tiled(S, x, y, 70, (a, b) => k < .35 ? G.deadTree(c, a, b, 40 + R() * 16, R) : k < .7 ? G.grave(c, a, b, 20, R) : k < .8 ? G.spire(c, a, b, 26, R) : G.crow(c, a, b - 20, 10)); } for (let i = 0; i < 9; i++) { const x = R() * S, y = R() * S, s = 7 + R() * 12; tiled(S, x, y, s * 3.5, (a, b) => G.splotch(c, a, b, s, R)); } c.lineWidth = 1.4; for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S, r = 30 + R() * 50; c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.beginPath(); for (let k = -r; k < r; k += 6) { c.moveTo(x + k - r, y - r); c.lineTo(x + k + r, y + r); } c.stroke(); c.restore(); } };
    deco[1] = (c) => { const R = rng(52); for (let i = 0; i < 6; i++) { const x = R() * S, y = R() * S, s = 8 + R() * 12; tiled(S, x, y, s * 3, (a, b) => G.splotch(c, a, b, s, R)); } };
    deco[2] = (c) => { const R = rng(62); c.lineWidth = 1.5; c.beginPath(); for (let i = -S; i < S * 2; i += 7) { c.moveTo(i, S); c.lineTo(i + S, 0); } c.stroke(); };
  } else if (look === 'arcane') {
    pat[1] = (c) => { const R = rng(23); c.lineWidth = 1.5; for (let y = 5; y < S; y += 11) { let x = R() * 30; while (x < S) { const L = 14 + R() * 60; c.globalAlpha = .45 + R() * .45; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + L / 2, y + (R() - .5) * 4, x + L, y); c.stroke(); x += L + 6 + R() * 26; } } c.globalAlpha = 1; };
    pat[2] = (c) => { const R = rng(33); for (let i = 0; i < 5000; i++) c.fillRect(R() * S, R() * S, 2, 2); c.lineWidth = 2; for (let i = 0; i < 160; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 16, (a, b) => G.penTree(c, a, b, 14 + R() * 6)); } };
    deco[0] = (c) => { const R = rng(43); c.lineWidth = 1.8; for (let i = 0; i < 30; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 30, (a, b) => R() < .5 ? G.curl(c, a, b, 18, R) : G.star(c, a, b, 7)); } for (let i = 0; i < 2600; i++) c.fillRect(R() * S, R() * S, 1.6, 1.6); };
    deco[1] = (c) => { const R = rng(53); for (let i = 0; i < 7; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 12, (a, b) => G.star(c, a, b, 9)); } };
    deco[2] = (c) => { c.lineWidth = 1.2; c.beginPath(); for (let i = -S; i < S * 2; i += 9) { c.moveTo(i, S); c.lineTo(i + S, 0); } c.stroke(); };
  } else if (look === 'pixel') {
    pat[1] = (c) => { const R = rng(24); c.lineWidth = 5; c.lineCap = 'square'; for (let y = 30; y < S; y += 64) for (let x = (y / 64 % 2) * 32; x < S; x += 64) { if (R() < .7) tiled(S, x, y, 20, (a, b) => { c.beginPath(); c.moveTo(a - 12, b); c.lineTo(a - 6, b - 6); c.lineTo(a, b); c.lineTo(a + 6, b - 6); c.lineTo(a + 12, b); c.stroke(); }); } };
    pat[2] = (c) => { const n = 16, q = S / n; c.globalAlpha = .55; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if ((i + j) % 2) c.fillRect(i * q, j * q, q, q); c.globalAlpha = 1; const R = rng(34); for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 26, (a, b) => { c.beginPath(); c.arc(a - 12, b, 12, Math.PI, 0); c.arc(a, b - 6, 15, Math.PI, 0); c.arc(a + 12, b, 12, Math.PI, 0); c.closePath(); c.fill(); }); } };
    deco[0] = (c) => { const R = rng(44); for (let i = 0; i < 220; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 8, (a, b) => { c.fillRect(a - 4, b - 6, 3, 6); c.fillRect(a + 1, b - 8, 3, 8); }); } };
    deco[1] = (c) => { const R = rng(54); for (let i = 0; i < 70; i++) { const x = R() * S, y = R() * S; tiled(S, x, y, 10, (a, b) => { for (let k = 0; k < 4; k++) { const an = k / 4 * TAU; c.beginPath(); c.arc(a + Math.cos(an) * 4.5, b + Math.sin(an) * 4.5, 4, 0, TAU); c.fill(); } }); } };
    deco[2] = (c) => { c.lineWidth = 3; const q = 32; c.beginPath(); for (let y = 0; y < S; y += q) { c.moveTo(0, y); c.lineTo(S, y); for (let x = (y / q % 2) * q / 2; x < S; x += q) { c.moveTo(x, y); c.lineTo(x, y + q); } } c.stroke(); };
  }
  return { pat, deco };
}

/* =====================================================================
   PARK MAP PAINTER
   P = { W, st, styleId, R, landAt, walkable, segInfo, LANDS, PARK, PORTALS, loops, pixel }
   Draws onto c (already scaled for pixel styles). Returns { outside, treeColour, sceneryOk }.
   ===================================================================== */
export function paintParkMap(c, P) {
  const T = themeOf(P.styleId);
  if (!T.themed) return paintClassic(c, P);
  return paintThemed(c, P, T);
}

/* the original look (kept exactly for styles without a theme: Celestial Park's star chart) */
function paintClassic(c, P) {
  const { W, st, R, landAt, LANDS, loops } = P, pixel = st.pixel > 1;
  const outside = pixel ? '#3a7ad8' : st.night ? '#0a1230' : (typeof ART !== 'undefined' ? ART.mix(st.paper, '#4a6a3a', .32) : mixHex(st.paper, '#4a6a3a', .32));
  c.fillStyle = st.paper; c.fillRect(0, 0, W, W);
  const N = 125, cell = W / N, grid = canvas(N), gc = grid.getContext('2d'), zone = [];
  const mix = (a, b, t) => (typeof ART !== 'undefined' ? ART.mix(a, b, t) : mixHex(a, b, t));
  const fillOf = (id) => pixel ? LANDS[id].ground : mix(st.paper, LANDS[id].ground, st.tint);
  for (let j = 0; j < N; j++) { zone[j] = []; for (let i = 0; i < N; i++) { const z = landAt((i + .5) * cell, (j + .5) * cell); zone[j][i] = z; gc.fillStyle = z ? fillOf(z) : outside; gc.fillRect(i, j, 1, 1); } }
  c.imageSmoothingEnabled = !pixel; c.drawImage(grid, 0, 0, W, W); c.imageSmoothingEnabled = true;
  for (let i = 0; i < 2600; i++) { const x = R() * W, y = R() * W; c.fillStyle = st.night ? `rgba(255,240,200,${R() * .7})` : `rgba(60,40,20,${R() * .09})`; c.fillRect(x, y, st.night ? 2 : 3, st.night ? 2 : 3); }
  c.strokeStyle = st.line; c.lineWidth = pixel ? 8 : 3; c.globalAlpha = .8;
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = zone[j][i], r = zone[j][i + 1], d = zone[j + 1][i];
    if ((a === null) !== (r === null)) { c.beginPath(); c.moveTo((i + 1) * cell + (R() - .5) * st.wobble, j * cell); c.lineTo((i + 1) * cell + (R() - .5) * st.wobble, (j + 1) * cell); c.stroke(); }
    if ((a === null) !== (d === null)) { c.beginPath(); c.moveTo(i * cell, (j + 1) * cell + (R() - .5) * st.wobble); c.lineTo((i + 1) * cell, (j + 1) * cell + (R() - .5) * st.wobble); c.stroke(); }
  }
  c.globalAlpha = 1;
  const strokePath = (pts, w, col, close = false) => { path(c, pts, close); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  loops.forEach((l) => strokePath(l.pts, 50, st.line, l.close)); loops.forEach((l) => strokePath(l.pts, 44, st.path, l.close));
  const treeColour = pixel ? '#2a8a3a' : st.night ? '#1a2a50' : mix(st.paper, '#3a6a3a', .55);
  // the border is drawn by the caller after the scenery is placed (as before)
  return { outside, treeColour, sceneryOk: () => true, border: (cc) => { cc.strokeStyle = st.line; cc.lineWidth = 10; cc.strokeRect(5, 5, W - 10, W - 10); } };
}

/* the walkable areas as drawable shapes (wobbly), in landAt's order: plaza + portals first, lands on top */
function parkShapes(P, R, wob) {
  const { PARK, PORTALS, LANDS } = P, out = [];
  const pl = PARK.plaza; out.push({ land: 'hub', poly: blobPts(pl.x, pl.y, pl.rx, pl.ry, R, wob) });
  for (const p of PORTALS) { const mid = [(p.from[0] + p.to[0]) / 2, (p.from[1] + p.to[1]) / 2]; out.push({ land: 'hub', line: wobLine([p.from, mid], R, wob * .5), w: p.width }, { land: p.land, line: wobLine([mid, p.to], R, wob * .5), w: p.width }); }
  for (const [id, L] of Object.entries(LANDS)) if (L.area) out.push({ land: id, poly: blobPts(L.area.x, L.area.y, L.area.rx, L.area.ry, R, wob) });
  return out;
}
/* fill (grow = 0) or grow the union of shapes by g */
function unionPath(c, shapes, g, colour) {
  c.fillStyle = c.strokeStyle = colour; c.lineCap = c.lineJoin = 'round';
  for (const s of shapes) {
    if (s.poly) { path(c, s.poly, true); c.fill(); if (g > 0) { c.lineWidth = 2 * g; c.stroke(); } }
    else { path(c, s.line, false); c.lineWidth = s.w + 2 * Math.max(0, g); c.stroke(); }
  }
}
let LAYER = null;
function layer(W) { if (!LAYER || LAYER.width !== W) LAYER = canvas(W); const l = LAYER.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.setLineDash?.([]); l.clearRect(0, 0, W, W); return { cv: LAYER, l }; }
/* a line of width lw following the union's outline, g outside it (optionally dashed or filled by fn) */
function ring(c, P, shapes, g, lw, colour, { alpha = 1, dash = null, fill = null, op = 'source-over' } = {}) {
  const W = P.W * P.res, { cv, l } = layer(W); l.scale(P.res, P.res);
  if (dash) l.setLineDash(dash);
  unionPath(l, shapes, g + lw / 2, colour);
  l.setLineDash?.([]);
  l.globalCompositeOperation = 'destination-out';
  unionPath(l, shapes, Math.max(0, g - lw / 2), '#000');
  if (fill) { l.globalCompositeOperation = 'source-atop'; fill(l); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha; c.globalCompositeOperation = op; c.drawImage(cv, 0, 0); c.restore();
}
/* shade the inside of the lands along their edges (a soft inner shadow / rim) */
function innerEdge(c, P, shapes, width, colour, alpha) {
  const W = P.W * P.res, { cv, l } = layer(W); l.scale(P.res, P.res);
  l.lineCap = l.lineJoin = 'round'; l.strokeStyle = colour;
  for (let i = 0; i < 8; i++) { const k = 1 - i / 8; l.globalAlpha = alpha / 8; l.lineWidth = width * 2 * k; for (const s of shapes) { if (s.poly) { path(l, s.poly, true); l.stroke(); } } }
  keepInside(l, P, shapes);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0); c.restore();
}
function inShapes(P, x, y, pad = 0) {
  const { LANDS, PARK, PORTALS, segInfo } = P;
  const ov = (a) => { const dx = (x - a.x) / (a.rx + pad), dy = (y - a.y) / (a.ry + pad); return dx * dx + dy * dy <= 1; };
  if (ov(PARK.plaza)) return true;
  for (const L of Object.values(LANDS)) if (L.area && ov(L.area)) return true;
  for (const p of PORTALS) if (segInfo(x, y, p.from, p.to).d <= p.width / 2 + pad) return true;
  return false;
}
/* keep only what lies inside the lands (one mask canvas per paint: composite ops work per draw call) */
function keepInside(l, P, shapes) {
  if (!P.mask) { P.mask = canvas(P.W * P.res); const m = P.mask.getContext('2d'); m.scale(P.res, P.res); unionPath(m, shapes, 0, '#000'); }
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 1; l.globalCompositeOperation = 'destination-in'; l.drawImage(P.mask, 0, 0); l.globalCompositeOperation = 'source-over';
}
function hatchFill(l, W, gap, lw, colour, angle = 1) { l.strokeStyle = colour; l.lineWidth = lw; l.beginPath(); for (let i = -W; i < W * 2; i += gap) { l.moveTo(i, angle > 0 ? W : 0); l.lineTo(i + W, angle > 0 ? 0 : W); } l.stroke(); }

function paintThemed(c, P, T) {
  const { W, LANDS, loops, PARK } = P, R = rng(4242), look = T.look, wob = T.wobble, dec = T.decor ?? 1;
  P.res = 1 / (P.st.pixel || 1);
  const shapes = parkShapes(P, R, wob);
  const landFill = (id) => (T.lands && T.lands[id]) || mixHex(T.land, LANDS[id].ground, P.st.tint);
  const free = (x, y, pad) => !inShapes(P, x, y, pad) && x > 70 && y > 70 && x < W - 70 && y < W - 70;
  c.lineCap = 'round'; c.lineJoin = 'round';

  // ---------- 1. ground between the lands (+ the paper texture) ----------
  c.fillStyle = T.outside; c.fillRect(0, 0, W, W);
  const grainTile = channelTile(look);
  if (grainTile && grainTile.grain) { c.save(); c.globalAlpha = Math.min(1, T.grain * 1.4); c.globalCompositeOperation = 'overlay'; for (let y = 0; y < W; y += 1000) for (let x = 0; x < W; x += 1000) c.drawImage(grainTile.grain, x, y, 1000, 1000); c.restore(); }

  let sea = null, sceneryOk = () => true;
  if (look === 'dragon') {
    // the lands sit on a coast; a painted sea lies between it and the mainland around the map's edge
    const coast = 110, inset = 115, cy = W / 2 + 10;
    const rim = blobPts(W / 2, cy, W / 2 - inset, W / 2 - inset, R, 26, 30).map(([x, y]) => { const dx = x - W / 2, dy = y - cy, k = Math.max(Math.abs(dx), Math.abs(dy)) / Math.hypot(dx, dy); return [W / 2 + dx / k * .93 + dx * .07, cy + dy / k * .93 + dy * .07]; });   // squarish
    const seaCv = canvas(W * P.res), sc = seaCv.getContext('2d'); sc.scale(P.res, P.res);
    path(sc, rim, true); sc.fillStyle = T.water; sc.fill();
    sc.globalCompositeOperation = 'destination-out'; unionPath(sc, shapes, coast, '#000');
    // ripple lines following the coast, kept on the water
    for (let k = 1; k <= 3; k++) ring(sc, P, shapes, coast + k * 16, 2.4, T.waterInk, { alpha: .8 - k * .18, op: 'source-atop' });
    sc.setTransform(P.res, 0, 0, P.res, 0, 0); sc.globalCompositeOperation = 'source-atop';
    for (let k = 1; k <= 3; k++) { sc.globalAlpha = .8 - k * .18; sc.lineWidth = 2.4; sc.strokeStyle = T.waterInk; const f = 1 + k * 16 / (W / 2 - inset); path(sc, rim.map(([x, y]) => [W / 2 + (x - W / 2) * f, cy + (y - cy) * f]), true); sc.stroke(); }
    sc.globalAlpha = 1;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(seaCv, 0, 0); c.restore();
    const inRim = (x, y) => pip(rim, x, y);
    sea = (x, y, pad = 0) => !inShapes(P, x, y, coast + pad) && inRim(x, y) && !(pad > 0 && rim.some(([a, b]) => Math.hypot(a - x, b - y) < pad));
    // coastlines: the island coast and the mainland shore
    ring(c, P, shapes, coast, 5, T.ink);
    c.strokeStyle = T.ink; c.lineWidth = 5; path(c, rim, true); c.stroke();
    // waves, serpents, longships
    c.strokeStyle = T.waterInk; c.lineWidth = 3;
    for (let y = 40; y < W; y += 44) for (let x = (Math.round(y / 44) % 2) * 38; x < W; x += 76) { const X = x + (R() - .5) * 26, Y = y + (R() - .5) * 10; if (R() < .8 * dec && sea(X, Y, 22)) G.wave(c, X, Y, 12 + R() * 6); }
    c.fillStyle = T.waterInk; c.lineWidth = 4.5; let placed = 0;
    for (let i = 0; i < 600 && placed < 4 * dec; i++) { const x = 160 + R() * (W - 320), y = 160 + R() * (W - 320); if (sea(x, y, 120)) { G.serpent(c, x, y, 58 + R() * 16, R, R() < .5 ? -1 : 1); placed++; } }
    c.strokeStyle = T.ink; c.fillStyle = T.ink; c.lineWidth = 3.5; placed = 0;
    for (let i = 0; i < 600 && placed < 2 * dec; i++) { const x = 160 + R() * (W - 320), y = 160 + R() * (W - 320); if (sea(x, y, 70)) { G.ship(c, x, y, 34); placed++; } }
    sceneryOk = (x, y) => !sea(x, y, 10);
  }
  if (look === 'gloom') {
    // smudged ink washes, tide-mark stains and hatched shadows
    for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * W, r = 120 + R() * 260, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(T.ink, .32)); g.addColorStop(.7, rgba(T.ink, .12)); g.addColorStop(1, rgba(T.ink, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.lineWidth = 1.6;
    for (let i = 0; i < 46 * dec; i++) {   // sketchy hatched shadows: each stroke a little off, in one or two directions
      const x = R() * W, y = R() * W, r = 50 + R() * 110, a0 = .65 + (R() - .5) * .5, two = R() < .45; c.save(); path(c, blobPts(x, y, r, r * .8, R, r * .25), true); c.clip();
      for (const a of two ? [a0, a0 + 1.45] : [a0]) { const ca = Math.cos(a), sa = Math.sin(a); for (let k = -r * 1.4; k < r * 1.4; k += 6 + R() * 4) { const j = (R() - .5) * .12; c.strokeStyle = rgba(T.ink, .22 + R() * .25); c.beginPath(); c.moveTo(x + ca * k - (sa + j) * r * 1.4, y + sa * k + (ca - j) * r * 1.4); c.lineTo(x + ca * k + (sa - j) * r * 1.4, y + sa * k - (ca + j) * r * 1.4); c.stroke(); } }
      c.restore(); }
    c.lineWidth = 3; c.strokeStyle = rgba(T.ink, .3); for (let i = 0; i < 7; i++) G.ringStain(c, R() * W, R() * W, 30 + R() * 50, R);
  }
  if (look === 'arcane') {
    c.fillStyle = rgba(T.ink, .25); for (let i = 0; i < 26000; i++) { const x = R() * W, y = R() * W; if (!inShapes(P, x, y, 4)) c.fillRect(x, y, 2, 2); }
    // engraved shadow band around every land (fine hatching)
    ring(c, P, shapes, 4, 46, T.ink, { alpha: .55, fill: (l) => { l.setTransform(1, 0, 0, 1, 0, 0); hatchFill(l, W * P.res, 6, 1.2, T.ink); } });
  }
  if (look === 'pixel') {
    // grass tiles with a darker checker
    const q = 40; c.fillStyle = rgba('#000000', .07); for (let j = 0; j < W / q; j++) for (let i = 0; i < W / q; i++) if ((i + j) % 2) c.fillRect(i * q, j * q, q, q);
  }

  // ---------- 2. the lands: edges, then fills ----------
  if (look === 'pixel') {
    ring(c, P, shapes, 0, 26, '#1a6a2a', { alpha: .55 });            // a drop shadow lip
    unionPath(c, shapes, 9, T.ink);                                  // bold outline
  } else if (look === 'dragon') {
    ring(c, P, shapes, 16, 3, T.accent, { dash: [14, 12], alpha: .9 });   // dotted border
    unionPath(c, shapes, 3.5, T.ink);
  } else if (look === 'gloom') {
    for (let k = 0; k < 3; k++) { c.save(); c.translate((R() - .5) * 5, (R() - .5) * 5); unionPath(c, shapes, 4 - k, rgba(T.ink, .7)); c.restore(); }
  } else if (look === 'arcane') {
    ring(c, P, shapes, 10, 1.6, T.ink); unionPath(c, shapes, 2.2, T.ink);
  }
  for (const s of shapes) unionPath(c, [s], 0, landFill(s.land));
  // texture inside the lands (where you walk most): clipped to the land shapes
  {
    const { cv, l } = layer(W * P.res);
    const S = W * P.res, r2 = P.res;
    if (look === 'pixel') { const q = 40 * r2; l.fillStyle = 'rgba(0,0,0,.09)'; for (let j = 0; j < S / q; j++) for (let i = 0; i < S / q; i++) if ((i + j) % 2) l.fillRect(i * q, j * q, q, q); }
    else {
      l.fillStyle = 'rgba(0,0,0,0)';
      // soft ink washes / hide mottling
      for (let k = 0; k < (look === 'gloom' ? 80 : 40); k++) { const x = R() * S, y = R() * S, r = 40 + R() * 140, g = l.createRadialGradient(x, y, 0, x, y, r), a = look === 'gloom' ? .3 : look === 'dragon' ? .13 : .07; g.addColorStop(0, rgba(T.ink, a)); g.addColorStop(1, rgba(T.ink, 0)); l.fillStyle = g; l.fillRect(x - r, y - r, r * 2, r * 2); }
      if (look === 'gloom') {   // cross-hatched shadows, tide marks, spatter
        l.strokeStyle = rgba(T.ink, .3); l.lineWidth = 1.3;
        for (let k = 0; k < 70; k++) { const x = R() * S, y = R() * S, r = 30 + R() * 60; l.save(); path(l, blobPts(x, y, r, r * .7, R, r * .3), true); l.clip(); l.beginPath(); for (let m = -r * 2; m < r * 2; m += 6) { l.moveTo(x + m - r, y - r); l.lineTo(x + m + r, y + r); } if (R() < .5) for (let m = -r * 2; m < r * 2; m += 8) { l.moveTo(x + m + r, y - r); l.lineTo(x + m - r, y + r); } l.stroke(); l.restore(); }
        l.lineWidth = 2.4; l.strokeStyle = rgba(T.ink, .22); for (let k = 0; k < 14; k++) G.ringStain(l, R() * S, R() * S, 18 + R() * 40, R);
        l.fillStyle = rgba(T.ink, .5); for (let k = 0; k < 10; k++) G.splotch(l, R() * S, R() * S, 3 + R() * 6, R);
      }
      if (look === 'dragon') {  // rhumb lines from the compass roses, and hide fibres
        l.strokeStyle = rgba(T.ink, .2); l.lineWidth = 1.4;
        for (const [cx, cy] of [[300, 1720], [1720, 300]]) { l.beginPath(); for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; l.moveTo(cx * r2, cy * r2); l.lineTo((cx + Math.cos(a) * 3000) * r2, (cy + Math.sin(a) * 3000) * r2); } l.stroke(); }
        l.strokeStyle = rgba(T.ink, .1); l.lineWidth = 1.2; l.beginPath(); for (let k = 0; k < 4000; k++) { const x = R() * S, y = R() * S, L = 4 + R() * 16; l.moveTo(x, y); l.lineTo(x + L, y + L * .3); } l.stroke();
      }
      if (look === 'arcane') {  // fine stipple and a few faint pen trees/stars
        l.fillStyle = rgba(T.ink, .12); for (let k = 0; k < 9000; k++) l.fillRect(R() * S, R() * S, 1.6, 1.6);
        l.strokeStyle = rgba(T.ink, .25); l.fillStyle = rgba(T.ink, .3); l.lineWidth = 1.5; for (let k = 0; k < 40; k++) G.curl(l, R() * S, R() * S, 14, R); for (let k = 0; k < 30; k++) G.star(l, R() * S, R() * S, 4);
      }
    }
    keepInside(l, P, shapes);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0); c.restore();
  }
  if (look === 'gloom') innerEdge(c, P, shapes, 36, T.ink, .55);
  if (look === 'dragon') innerEdge(c, P, shapes, 26, '#5a3a1a', .35);
  if (look === 'arcane') innerEdge(c, P, shapes, 20, T.ink, .14);
  if (look === 'pixel') { innerEdge(c, P, shapes, 14, '#ffffff', .5); }

  // ---------- 3. decorations between the lands ----------
  const scatter = (n, pad, fn, tries = 30) => { for (let i = 0; i < n; i++) for (let t = 0; t < tries; t++) { const x = 80 + R() * (W - 160), y = 80 + R() * (W - 160); if (!free(x, y, pad) || (sea && sea(x, y, 0))) continue; fn(x, y); break; } };
  if (look === 'dragon') {
    c.strokeStyle = c.fillStyle = T.greenInk; c.lineWidth = 3;
    scatter(70 * dec, 40, (x, y) => { const n = 4 + R() * 7; for (let k = 0; k < n; k++) { const X = x + (R() - .5) * 90, Y = y + (R() - .5) * 60; if (free(X, Y, 25) && !(sea && sea(X, Y, -10))) G.tree(c, X, Y, 18 + R() * 8, R); } });
    c.strokeStyle = T.ink; c.lineWidth = 3;
    scatter(22 * dec, 50, (x, y) => { G.hill(c, x, y, 30 + R() * 14, R); G.hill(c, x + 40, y + 8, 22 + R() * 8, R); });
    scatter(10 * dec, 40, (x, y) => G.stone(c, x, y, 18, R));
    c.strokeStyle = T.accent; c.lineWidth = 4; scatter(4 * dec, 40, (x, y) => G.cross(c, x, y, 12));
    c.strokeStyle = T.ink; c.lineWidth = 3; scatter(24 * dec, 25, (x, y) => G.rune(c, x, y, 10, R));
  } else if (look === 'gloom') {
    c.strokeStyle = T.ink; c.fillStyle = T.ink; c.lineWidth = 2.6;
    scatter(60 * dec, 45, (x, y) => G.deadTree(c, x, y, 44 + R() * 22, R));
    scatter(26 * dec, 30, (x, y) => { const n = 2 + R() * 4; for (let k = 0; k < n; k++) G.grave(c, x + k * 26 + (R() - .5) * 8, y + (R() - .5) * 14, 20 + R() * 5, R); });
    scatter(7 * dec, 70, (x, y) => G.spire(c, x, y, 34 + R() * 12, R));
    scatter(14 * dec, 20, (x, y) => G.bat(c, x, y, 12 + R() * 6));
    c.lineWidth = 2.2; scatter(16 * dec, 20, (x, y) => G.crow(c, x, y, 9));
    scatter(18 * dec, 35, (x, y) => { c.fillStyle = R() < .35 ? rgba(T.accent, .85) : rgba(T.ink, .9); G.splotch(c, x, y, 10 + R() * 16, R); });
  } else if (look === 'arcane') {
    c.strokeStyle = T.ink; c.fillStyle = T.ink; c.lineWidth = 2;
    scatter(90 * dec, 30, (x, y) => { const n = 3 + R() * 6; for (let k = 0; k < n; k++) { const X = x + (R() - .5) * 70, Y = y + (R() - .5) * 50; if (free(X, Y, 18)) G.penTree(c, X, Y, 16 + R() * 6); } });
    c.lineWidth = 1.8; scatter(30 * dec, 30, (x, y) => G.curl(c, x, y, 22, R));
    scatter(20 * dec, 20, (x, y) => G.star(c, x, y, 7 + R() * 4));
  } else if (look === 'pixel') {
    scatter(34 * dec, 60, (x, y) => G.pixHill(c, x, y, 34 + R() * 22, '#3fbf3a', T.ink, '#9df08a'));
    scatter(40 * dec, 35, (x, y) => G.bush(c, x, y, 18 + R() * 8, '#2fae3a', T.ink));
    scatter(90 * dec, 18, (x, y) => G.flower(c, x, y, 7, ['#ffffff', '#ff5a6a', '#ffd84a'][Math.floor(R() * 3)], T.ink));
  }

  // ---------- 4. the walkways ----------
  const L2 = loops.map((l) => ({ ...l, pts: l.close ? l.pts : wobLine(l.pts, R, wob * .4, 24) }));
  const stroke = (l, w, col, dash) => { path(c, l.pts, l.close); c.lineWidth = w; c.strokeStyle = col; c.setLineDash?.(dash || []); c.stroke(); c.setLineDash?.([]); };
  const pw = T.pathWidth, pe = T.pathEdge;
  if (look === 'pixel') {
    L2.forEach((l) => { c.save(); c.translate(0, 8); stroke(l, pw + pe * 2, rgba('#000000', .25)); c.restore(); });
    L2.forEach((l) => stroke(l, pw + pe * 2, T.ink)); L2.forEach((l) => stroke(l, pw, P.st.path)); L2.forEach((l) => stroke(l, pw * .45, shadeHex(P.st.path, .25)));
    for (const l of L2) for (const [x, y] of along(l.pts, 70, 35, l.close)) G.node(c, x, y, 8, '#ffffff', T.ink);
    const big = [[PARK.heal[0], PARK.heal[1]], ...Object.values(LANDS).filter((L) => L !== LANDS.hub).map((L) => [L.x, L.y]), PARK.promenade[0], PARK.promenade[PARK.promenade.length - 1]];
    big.forEach(([x, y], i) => G.node(c, x, y, 24, ['#e8402a', '#ffd84a', '#3ad0f6', '#f07ab0', '#8a5ae8', '#ffffff'][i % 6], T.ink));
  } else if (look === 'dragon') {
    L2.forEach((l) => stroke(l, pw + pe * 2, T.ink)); L2.forEach((l) => stroke(l, pw, P.st.path));
    c.lineCap = 'butt'; L2.forEach((l) => stroke(l, 5, T.accent, [16, 14])); c.lineCap = 'round';
  } else if (look === 'gloom') {
    L2.forEach((l) => stroke(l, pw + pe * 2, rgba(T.ink, .95))); L2.forEach((l) => stroke(l, pw, P.st.path));
    c.lineWidth = 1.4; c.strokeStyle = rgba(T.ink, .55);
    for (const l of L2) for (const d of [-pw * .36, pw * .36]) { const o = offsetLine(l.pts, d + (R() - .5) * 3); path(c, o, l.close); c.stroke(); }
  } else if (look === 'arcane') {
    L2.forEach((l) => stroke(l, pw + 12, T.ink)); L2.forEach((l) => stroke(l, pw + 8, T.land)); L2.forEach((l) => stroke(l, pw + 3, T.ink)); L2.forEach((l) => stroke(l, pw, P.st.path));
  }

  // ---------- 5. land names, compass roses ----------
  if (T.groundLabels) for (const [id, L] of Object.entries(LANDS)) {
    const x = L.x, y = id === 'hub' ? L.y + L.area.ry * .74 : L.y - L.area.ry * .74;
    groundLabel(c, L.name, x, y, T, id === 'hub' ? 46 : 54);
  }
  const roses = look === 'dragon' ? [[300, 1720, 120]] : look === 'pixel' ? [[260, 1760, 80]] : [[300, 1730, 110], [1760, 260, 80]];
  for (const [x, y, r] of roses) if (!inShapes(P, x, y, r + 30)) drawCompass(c, x, y, r, T, R);

  LAYER = null; P.mask = null;   // free the big scratch canvases
  const treeColour = look === 'pixel' ? '#2fae3a' : look === 'gloom' ? '#4a5038' : look === 'dragon' ? '#6e8248' : '#8f9268';
  return { outside: T.outside, treeColour, sceneryOk, border: (cc) => drawBorder(cc, W, T) };
}
/* a land name written on the ground in the style's own lettering */
function groundLabel(c, text, x, y, T, size) {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  const f = T.labelFont;
  if (T.look === 'pixel') {
    c.font = `${Math.round(size * .62)}px ${f}`; c.lineJoin = 'miter'; c.lineWidth = 12; c.strokeStyle = T.ink; c.strokeText(text, x, y); c.fillStyle = '#ffffff'; c.fillText(text, x, y);
  } else if (T.look === 'arcane') {   // a ribbon banner with italic lettering
    c.font = `italic ${size}px ${f.replace(/^italic /, '')}`; const w = (c.measureText(text).width || text.length * size * .5) / 2 + 30, h = size * .62;
    c.fillStyle = shadeHex(T.land, -.08); c.strokeStyle = T.ink; c.lineWidth = 2;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * (w - 10), y - h * .55); c.lineTo(x + d * (w + 36), y - h * .55); c.lineTo(x + d * (w + 20), y); c.lineTo(x + d * (w + 36), y + h * .95); c.lineTo(x + d * (w - 10), y + h * .95); c.closePath(); c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(x - w, y - h); c.quadraticCurveTo(x, y - h - 14, x + w, y - h); c.lineTo(x + w, y + h * .7); c.quadraticCurveTo(x, y + h * .7 - 14, x - w, y + h * .7); c.closePath(); c.fillStyle = T.land; c.fill(); c.stroke();
    c.fillStyle = T.ink; c.fillText(text, x, y - 6);
  } else {
    c.font = `${size}px ${f}`; c.lineJoin = 'round'; c.lineWidth = 10; c.strokeStyle = rgba(T.look === 'gloom' ? '#e2d6b8' : T.land, .85); c.strokeText(text, x, y); c.fillStyle = T.look === 'gloom' ? T.ink : T.ink; c.fillText(text, x, y);
    if (T.look === 'gloom') { c.fillStyle = rgba(T.accent, .9); c.fillText(text.charAt(0), x - ((c.measureText(text).width || 0) - (c.measureText(text.charAt(0)).width || 0)) / 2, y); }
  }
  c.restore();
}
function drawBorder(c, W, T) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (T.look === 'pixel') { c.strokeStyle = T.ink; c.lineWidth = 24; c.strokeRect(12, 12, W - 24, W - 24); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(30, 30, W - 60, W - 60); c.restore(); return; }
  if (T.look === 'dragon') {   // a knotwork band: two interlaced waves between rules, rune stones at the corners
    const a = 22, b = 66, mid = (a + b) / 2, amp = (b - a) / 2 - 8, per = 64;
    c.strokeStyle = T.ink; c.lineWidth = 4; c.strokeRect(a, a, W - 2 * a, W - 2 * a); c.strokeRect(b, b, W - 2 * b, W - 2 * b);
    c.lineWidth = 3.5;
    const side = (fn) => { for (let k = 0; k < 2; k++) { c.beginPath(); for (let s = b; s <= W - b; s += 4) { const v = mid + Math.sin((s / per) * TAU + k * Math.PI) * amp; const [x, y] = fn(s, v); s === b ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); } };
    side((s, v) => [s, v]); side((s, v) => [s, W - v]); side((s, v) => [v, s]); side((s, v) => [W - v, s]);
    const R = rng(9); c.lineWidth = 3;
    for (const [x, y] of [[mid, mid], [W - mid, mid], [mid, W - mid], [W - mid, W - mid]]) { c.fillStyle = '#e8d2a0'; c.beginPath(); c.arc(x, y, 24, 0, TAU); c.fill(); c.stroke(); G.rune(c, x, y, 12, R); }
    c.restore(); return;
  }
  if (T.look === 'gloom') {
    c.strokeStyle = T.ink; c.lineWidth = 8; c.strokeRect(18, 18, W - 36, W - 36); c.lineWidth = 2; c.strokeRect(34, 34, W - 68, W - 68);
    const R = rng(5); c.fillStyle = T.ink; for (const [x, y] of [[34, 34], [W - 34, 34], [34, W - 34], [W - 34, W - 34]]) G.splotch(c, x, y, 14, R);
    c.restore(); return;
  }
  // arcane: fine double rule with corner flourishes
  c.strokeStyle = T.ink; c.lineWidth = 3; c.strokeRect(20, 20, W - 40, W - 40); c.lineWidth = 1.4; c.strokeRect(30, 30, W - 60, W - 60);
  const R = rng(6); c.lineWidth = 2; for (const [x, y] of [[60, 60], [W - 60, 60], [60, W - 60], [W - 60, W - 60]]) G.curl(c, x, y, 26, R);
  c.restore();
}

/* the grain tile used on the park canvas (same as the street map's R channel, as greys) */
const GRAIN = {};
function channelTile(look) {
  if (GRAIN[look]) return GRAIN[look];
  const S = 512, t = canvas(S), c = t.getContext('2d'); c.fillStyle = 'rgb(128,128,128)'; c.fillRect(0, 0, S, S);
  if (look !== 'pixel') grainDraw(look, S, rng(77))(c);
  return (GRAIN[look] = { grain: look === 'pixel' ? null : t });
}

/* =====================================================================
   3D: WORLD MATERIALS (street map), PARK GROUND, LIGHTS, FOG, OUTLINES
   ===================================================================== */
export const TH_U = {
  uThPat: { value: null }, uThDeco: { value: null }, uThScale: { value: .01 }, uThDecoScale: { value: .006 },
  uThGrain: { value: new THREE.Vector4() }, uThInk: { value: new THREE.Vector4() }, uThBld: { value: new THREE.Vector4() },
  uThCInk: { value: new THREE.Color() }, uThCWater: { value: new THREE.Color() }, uThCGreen: { value: new THREE.Color() }, uThCAccent: { value: new THREE.Color() },
  uThPaper: { value: new THREE.Color() }, uThPlayer: { value: new THREE.Vector3() }, uThReveal: { value: new THREE.Vector4(1e6, 1, 0, 0) },
};
const STATE = { id: null, T: null, tex: null, mats: new Set(), ground: null };
const VERT_HEAD = 'varying vec3 vThW; varying float vThPat; varying float vThNy;\n';
const FRAG_HEAD = `varying vec3 vThW; varying float vThPat; varying float vThNy;
uniform sampler2D uThPat; uniform sampler2D uThDeco; uniform float uThScale; uniform float uThDecoScale;
uniform vec4 uThGrain; uniform vec4 uThInk; uniform vec4 uThBld; uniform vec3 uThCInk; uniform vec3 uThCWater; uniform vec3 uThCGreen; uniform vec3 uThCAccent;
uniform vec3 uThPaper; uniform vec3 uThPlayer; uniform vec4 uThReveal;
`;
/* the ink "drawing itself in" around you (arcane): far away only a ghost of the map shows */
const REVEAL = `
#ifdef TH_REVEAL
{ vec2 dv = vThW.xz - uThPlayer.xz; float dd = length(dv);
  float wv = sin(atan(dv.y, dv.x) * 5.0 + uThReveal.w * 0.6) * 0.35 + sin(atan(dv.y, dv.x) * 11.0 - uThReveal.w * 0.9) * 0.2;
  float edge = uThReveal.x + wv * uThReveal.y;
  float rv = 1.0 - smoothstep(edge - uThReveal.y, edge, dd);
  diffuseColor.rgb = mix(mix(uThPaper, diffuseColor.rgb, 0.16), diffuseColor.rgb, rv); }
#endif`;
const FLAT_FRAG = `
#ifdef TH_ON
{ vec3 thP = texture2D(uThPat, vThW.xz * uThScale).rgb; vec3 thD = texture2D(uThDeco, vThW.xz * uThDecoScale).rgb;
  float k = vThPat;
  float wGr = 1.0 - step(0.5, k), wWa = step(0.5, k) * (1.0 - step(1.5, k)), wGn = step(1.5, k) * (1.0 - step(2.5, k)), wRd = step(2.5, k) * (1.0 - step(3.5, k));
  float g = wGr * uThGrain.x + wWa * uThGrain.y + wGn * uThGrain.z + wRd * uThGrain.w + (1.0 - wGr - wWa - wGn - wRd) * 0.2 * uThGrain.w;
  diffuseColor.rgb *= 1.0 + (thP.r - 0.5) * 2.0 * g;
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCWater, thP.g * uThInk.x * wWa);
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCGreen, thP.b * uThInk.y * wGn);
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCInk, thD.r * uThInk.z * wGr);
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCAccent, thD.g * uThInk.w * wGr);
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCInk, thD.b * uThBld.z * wRd); }
${REVEAL}
#endif`;
const BLD_FRAG = `
#ifdef TH_ON
{ vec3 thP = texture2D(uThPat, (vThW.xz + vec2(vThW.y * 0.7)) * uThScale).rgb; vec3 thD = texture2D(uThDeco, (vThW.xz + vec2(vThW.y)) * uThDecoScale * 2.0).rgb;
  float wall = 1.0 - abs(vThNy);
  diffuseColor.rgb *= 1.0 + (thP.r - 0.5) * 1.4 * uThGrain.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, uThCInk, thD.b * uThBld.x * wall); }
${REVEAL}
#endif`;
const LINE_FRAG = `
#ifdef TH_ON
${REVEAL}
#endif`;
/* add the theme to a material (kind: 'flat' | 'bld' | 'line' | 'ground'); keeps any onBeforeCompile it already has */
export function themeMaterial(m, kind) {
  if (m.userData.thKind || STATE.off) return m;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey && m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  m.userData.thKind = kind; m.defines = m.defines || {};
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, TH_U);
    const pat = kind === 'flat' ? 'attribute float pat;\n' : '';
    sh.vertexShader = pat + VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vThW = (modelMatrix * vec4(transformed, 1.0)).xyz; vThPat = ${kind === 'flat' ? 'pat' : '0.0'};
  ${kind === 'bld' ? 'vThNy = normalize(mat3(modelMatrix) * objectNormal).y;' : 'vThNy = 1.0;'}`);
    const body = kind === 'flat' ? FLAT_FRAG : kind === 'bld' ? BLD_FRAG : LINE_FRAG;
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + body);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|epic-th-' + kind + (m.defines.TH_ON ? 'on' : 'off') + (m.defines.TH_REVEAL ? 'rv' : '');
  STATE.mats.add(m); m.addEventListener('dispose', () => STATE.mats.delete(m)); applyDefines(m);
  return m;
}
function applyDefines(m) {
  if (STATE.off) return;
  const T = STATE.T, on = !!(T && T.themed), rv = !!(on && T.reveal);
  const k = m.userData.thKind, want = { TH_ON: on && (k !== 'line' && k !== 'ground' || rv), TH_REVEAL: rv };
  let changed = false;
  for (const [d, v] of Object.entries(want)) { if (!!m.defines[d] !== v) { if (v) m.defines[d] = ''; else delete m.defines[d]; changed = true; } }
  if (changed) m.needsUpdate = true;
}
/* call when the map style changes: textures, uniforms, defines */
export function setWorldStyle(id) {
  const T = themeOf(id); if (STATE.id === id && STATE.T) return T;
  STATE.id = id; STATE.T = T;
  if (STATE.tex) { STATE.tex.pat.dispose(); STATE.tex.deco.dispose(); STATE.tex = null; TH_U.uThPat.value = TH_U.uThDeco.value = null; }
  if (T.themed) {
    const d = worldDraws(T), mk = (draws, greyR) => { const t = new THREE.CanvasTexture(channels(TEX_SIZE, draws, greyR)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.userData.keep = true; return t; };
    STATE.tex = { pat: mk(d.pat, true), deco: mk(d.deco, false) };
    TH_U.uThPat.value = STATE.tex.pat; TH_U.uThDeco.value = STATE.tex.deco;
    const w = T.world, lin = (h, v) => v.set(h);
    TH_U.uThScale.value = 1 / (w.scale || 100); TH_U.uThDecoScale.value = 1 / (w.decoScale || 160);
    TH_U.uThGrain.value.set(...(w.grain || [.5, .3, .4, .3]).map((g) => g * (T.grain ?? .5) * 2 * .5));
    TH_U.uThInk.value.set(w.waterInk, w.greenInk, w.decoInk, w.accentInk);
    TH_U.uThBld.value.set(w.bldInk || 0, 0, w.roadInk ?? 0, 0);
    lin(T.ink, TH_U.uThCInk.value); lin(T.waterInk, TH_U.uThCWater.value); lin(T.greenInk, TH_U.uThCGreen.value); lin(T.accent, TH_U.uThCAccent.value);
    lin(T.reveal?.paper || T.land, TH_U.uThPaper.value);
    TH_U.uThReveal.value.set(T.reveal?.radius ?? 1e6, T.reveal?.soft ?? 1, T.reveal ? 1 : 0, 0);
  }
  for (const m of STATE.mats) applyDefines(m);
  return T;
}
export const currentTheme = () => STATE.T || themeOf(null);
/* safety net: if a phone's GPU driver can't compile the map's shader additions (theme layers,
   the street map's x-ray), drop them and draw the plain colours instead of nothing.
   scenes.js calls this from the renderer's onShaderError. */
export function disableThemeShaders() {
  if (STATE.off) return false; STATE.off = true;
  for (const m of STATE.mats) {
    m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'epic-plain';
    if (m.defines) { delete m.defines.TH_ON; delete m.defines.TH_REVEAL; }
    m.needsUpdate = true;
  }
  return true;
}
/* road widths and trail marks for the street map (worldmap.js) */
export function roadLook() {
  const T = STATE.T; if (!T || !T.themed) return null;
  const w = T.world; return { scale: w.roadScale || 1, casing: w.casing, dots: w.dots || null };
}

/* ---------- scene: sky, fog, light tint, ink outlines, overlays ---------- */
const DEFAULT_INK = 0x1e1a24;
export function applySceneTheme(view, st) {
  const id = st.styleId || Object.keys(STYLES()).find((k) => STYLES()[k] === st) || 'hub';
  const T = setWorldStyle(id);
  view.theme = T;
  const sky = T.themed && st.sky ? st.sky : st.night ? ['#0b1030', '#26346a'] : st.pixel > 1 ? ['#5fb8ff', '#bfe6ff'] : st.sky || ['#bfd8f0', '#f4ead8'];
  view.scene.fog = new THREE.Fog(T.themed && T.fog?.colour ? T.fog.colour : sky[1], 60, 170);
  view.fogMul = T.themed && T.fog ? { near: T.fog.near ?? 1, far: T.fog.far ?? 1 } : { near: 1, far: 1 };
  view.skyCss = `linear-gradient(${sky[0]}, ${sky[1]})`;
  if (T.themed && T.light) {
    view.hemi.color.set(T.light.sky); view.hemi.groundColor.set(T.light.ground); view.hemi.intensity = T.light.hemi;
    view.sun.color.set(T.light.sun); view.sun.intensity = T.light.sunI;
  } else {
    view.hemi.color.set(0xffffff); view.hemi.groundColor.set(0x8890a0); view.sun.color.set(0xffffff);
    view.hemi.intensity = st.night ? 1.0 : 1.6; view.sun.intensity = st.night ? .7 : 1.6;
  }
  // ink outlines in the style's colour while the map draws (battle/catch keep the default)
  const ink = T.themed && T.outline ? new THREE.Color(T.outline).getHex() : DEFAULT_INK;
  const tint = T.themed && T.modelTint ? new THREE.Color(T.modelTint).getHex() : 0xffffff;
  view.scene.onBeforeRender = () => { setInkColour(ink); setModelTint(tint); };
  view.scene.onAfterRender = () => { setInkColour(DEFAULT_INK); setModelTint(0xffffff); };
  setModelTint(tint);
  // park ground: the reveal fade (arcane) is the only shader change; the painting is in the canvas
  if (view.ground) themeMaterial(view.ground.material, 'ground');
  buildExtras(view, T);
  styleOverlay(view, T);
}
export function fogMul(view) { return view?.fogMul || { near: 1, far: 1 }; }

/* ---------- per frame ---------- */
export function themeFrame(view, dt) {
  const s = view.state; if (!s) return;
  TH_U.uThPlayer.value.set(s.px * K, 0, s.py * K); TH_U.uThReveal.value.w += dt;
  const T = view.theme; if (!T || !T.themed) return;
  if (view.thFeet) stepFootprints(view, dt, s, T);
  if (view.thClouds) stepClouds(view, dt, s);
  if (view.thCompass) { const g = typeof GEO !== 'undefined' ? GEO.rotation || 0 : 0, a = g * Math.PI / 180, nx = Math.sin(a), nz = -Math.cos(a), fx = -Math.sin(view.yaw), fz = -Math.cos(view.yaw), up = nx * fx + nz * fz, right = nx * -fz + nz * fx, ang = Math.round(Math.atan2(right, up) * 200) / 200; if (ang !== view.thAng) { view.thAng = ang; view.thCompass.style.transform = `rotate(${ang}rad)`; } }
}

/* ---------- footprints (arcane): yours and a few unseen walkers' ---------- */
function footTexture(colour) {
  const cv = canvas(64), c = cv.getContext('2d'); c.fillStyle = colour; G.footprint(c, 32, 32, 40, -Math.PI / 2, false);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildExtras(view, T) {
  for (const k of ['thFeet', 'thClouds']) if (view[k]) { view.scene.remove(view[k].mesh); view[k].mesh.geometry.dispose(); view[k].mesh.material.map?.dispose(); view[k].mesh.material.dispose(); view[k] = null; }
  if (T.themed && T.footprints) {
    const N = 96, g = new THREE.PlaneGeometry(.8, .8); g.rotateX(-Math.PI / 2);
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('aFade', fade);
    const m = new THREE.MeshBasicMaterial({ map: footTexture(T.footprints.colour || T.ink), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aFade; varying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = aFade;'); sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vFade;'); };
    m.customProgramCacheKey = () => 'epic-feet';
    const mesh = new THREE.InstancedMesh(g, m, N); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.count = N;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) mesh.setMatrixAt(i, zero);
    view.scene.add(mesh);
    const walkers = Array.from({ length: T.footprints.walkers || 0 }, (_, i) => ({ a: i * 2.1, r: 8 + i * 5, x: null, z: null, h: Math.random() * TAU, dist: 0, left: false }));
    view.thFeet = { mesh, fade, N, life: T.footprints.life || 9, prints: [], next: 0, me: { x: null, z: null, dist: 0, left: false }, walkers };
  }
  if (T.themed && T.clouds) {
    const parts = [], sph = (r, x, y, z) => { const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z); parts.push(s); };
    sph(1.6, 0, 0, 0); sph(1.2, 1.6, -.2, .2); sph(1.1, -1.5, -.3, -.1); sph(.9, .6, .7, -.4);
    const g = mergeSimple(parts); g.scale(1, .8, 1);
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#d8eeff', emissiveIntensity: .35 });
    const mesh = new THREE.InstancedMesh(g, m, T.clouds); mesh.frustumCulled = false; view.scene.add(mesh);
    view.thClouds = { mesh, n: T.clouds, c: Array.from({ length: T.clouds }, (_, i) => ({ a: i / T.clouds * TAU + Math.random() * .5, r: 75 + Math.random() * 35, y: 9 + Math.random() * 6, s: 1.6 + Math.random() * 1.2, ph: Math.random() * TAU })) };
  }
}
function mergeSimple(list) {
  const geos = list.map((g) => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return out;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function stepFootprints(view, dt, s, T) {
  const F = view.thFeet, x = s.px * K, z = s.py * K, stepLen = .9, put = (px, pz, a, left) => {
    const side = (left ? -1 : 1) * .22; F.prints[F.next] = { x: px + Math.cos(a + Math.PI / 2) * side, z: pz + Math.sin(a + Math.PI / 2) * side, a, t: 0, left }; F.next = (F.next + 1) % F.N;
  };
  const walk = (w, nx, nz) => { if (w.x == null) { w.x = nx; w.z = nz; return; } const dx = nx - w.x, dz = nz - w.z, d = Math.hypot(dx, dz); if (d > 6) { w.x = nx; w.z = nz; return; } w.dist += d; if (w.dist > stepLen) { w.dist = 0; w.left = !w.left; put(nx, nz, Math.atan2(dz, dx), w.left); } w.x = nx; w.z = nz; };
  walk(F.me, x, z);
  for (const w of F.walkers) {   // unseen walkers wander near you
    w.h += (Math.random() - .5) * dt * 1.4; w.a += dt * .05;
    if (w.x == null) { w.x = x + Math.cos(w.a) * w.r; w.z = z + Math.sin(w.a) * w.r; }
    let nx = w.x + Math.cos(w.h) * dt * 1.1, nz = w.z + Math.sin(w.h) * dt * 1.1;
    if (Math.hypot(nx - x, nz - z) > 26) { w.h = Math.atan2(z - nz, x - nx) + (Math.random() - .5); }
    const px = w.x, pz = w.z; w.x = px; w.z = pz; walk(w, nx, nz);
  }
  for (let i = 0; i < F.N; i++) {
    const p = F.prints[i]; if (!p) { F.fade.array[i] = 0; continue; }
    p.t += dt; const f = Math.max(0, 1 - p.t / F.life); F.fade.array[i] = Math.min(1, p.t * 6) * f * .85;
    _q.setFromAxisAngle(_up, -p.a - Math.PI / 2); _v.set(p.x, .04, p.z); _s.set(p.left ? -1 : 1, 1, 1); _m.compose(_v, _q, _s); F.mesh.setMatrixAt(i, _m);
  }
  F.fade.needsUpdate = true; F.mesh.instanceMatrix.needsUpdate = true;
}
function stepClouds(view, dt, s) {
  const C = view.thClouds, x = s.px * K, z = s.py * K, t = view.t || 0;
  C.c.forEach((c, i) => {   // a slow ring of clouds out near the horizon, bobbing
    c.a += dt * .012;
    _v.set(x + Math.cos(c.a) * c.r, c.y + Math.sin(t * 1.3 + c.ph) * .6, z + Math.sin(c.a) * c.r); _q.setFromAxisAngle(_up, c.ph); _s.setScalar(c.s * (1 + Math.sin(t * 2.2 + c.ph) * .04)); _m.compose(_v, _q, _s); C.mesh.setMatrixAt(i, _m);
  });
  C.mesh.instanceMatrix.needsUpdate = true;
}

/* ---------- screen overlays: vignette + a themed compass (map screen only) ---------- */
export function attachOverlay(view, host) {
  if (!host || view.thHost === host) return; view.thHost = host;
  const v = document.createElement('div'); v.className = 'thVignette'; v.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;display:none';
  const k = document.createElement('canvas'); k.className = 'thCompass'; k.width = k.height = 160; k.style.cssText = 'position:absolute;left:12px;top:calc(env(safe-area-inset-top) + 66px);width:64px;height:64px;pointer-events:none;z-index:2;display:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))';
  k.setAttribute('aria-hidden', 'true'); v.setAttribute('aria-hidden', 'true');
  host.append(v, k); view.thVig = v; view.thCompassEl = k;
  styleOverlay(view, view.theme || themeOf(null));
}
function styleOverlay(view, T) {
  const v = view.thVig, k = view.thCompassEl; if (!v || !k) return;
  if (T.themed && T.vignette && T.vignette.strength > 0) { const c = rgbOf(T.vignette.colour); v.style.background = `radial-gradient(ellipse at 50% 46%, rgba(${c},0) 55%, rgba(${c},${T.vignette.strength}) 100%)`; v.style.display = ''; } else v.style.display = 'none';
  if (T.themed && T.compass) {
    const c = k.getContext('2d'); c.clearRect(0, 0, 160, 160);
    if (T.look !== 'pixel') { c.beginPath(); c.arc(80, 86, 64, 0, TAU); c.fillStyle = rgba(T.look === 'gloom' ? '#d8ccb0' : T.land, .92); c.fill(); c.lineWidth = 3; c.strokeStyle = rgba(T.ink, .8); c.stroke(); }   // a paper disc keeps it readable on any ground
    drawCompass(c, 80, 86, 56, T); k.style.display = ''; view.thCompass = k;
  } else { k.style.display = 'none'; view.thCompass = null; }
}
export function vignetteFor(id) { const T = themeOf(id); return T.themed && T.vignette ? { color: T.vignette.colour, strength: T.vignette.strength, inner: .55 * 1.05, outer: 1.0 / .72 } : null; }
export const Themes = { themeOf, vignetteFor, TH_U, STATE };
