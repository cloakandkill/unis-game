/* =====================================================================
   Uni-mons: LINE MODE, the drawing kit every minigame uses
   ---------------------------------------------------------------------
   A minigame draws on one canvas that is always W = 390 wide and k.H high
   (about 600 to 860), whatever the phone. The kit gives it:
     sprites   k.uni(id)  k.hero  k.cast(land, n)     Unis, drawn with draw(c, x, y, size, { flip, rot, sx, sy, alpha })
     juice     k.burst  k.pop  k.shake  k.flash       sparks, floating words, a bump
     score     k.add(points, x, y, word)              adds points, with the little "+10"
     drawing   ink  blob  star  coin  roundRect  ...  shapes in the game's look: flat colours, dark outline
   Everything here is plain 2D canvas: no 3D, no downloads apart from the Unis' icons.
   ===================================================================== */
export const W = 390, INK = '#1e1a24', TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const ease = { out: (t) => 1 - (1 - t) ** 3, inOut: (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1) };
/* a number that goes from tune[0] at the start of a round to tune[1] at the end */
export const ramp = (pair, t) => (Array.isArray(pair) ? lerp(pair[0], pair[1], clamp(t, 0, 1)) : pair);
export function mix(a, b, t) { const p = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); }
export const dark = (c, t = .3) => mix(c, '#000000', t), light = (c, t = .3) => mix(c, '#ffffff', t);
export const FONT = "'Fredoka',system-ui,sans-serif";

/* ---------- shapes ---------- */
export function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
/* fill the current path, then draw the dark outline round it */
export function ink(c, fill, lw = 3, line = INK) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = line; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
export function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
export function starPath(c, x, y, r, n = 5, inner = .48, rot = -Math.PI / 2) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * inner : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
export function poly(c, pts, close = true) { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); if (close) c.closePath(); }
export function coin(c, x, y, r, spin = 0, col = '#ffd23a') {
  const s = Math.abs(Math.cos(spin)), w = Math.max(.12, s); c.save(); c.translate(x, y); c.scale(w, 1);
  circle(c, 0, 0, r); ink(c, col, 2.6 / Math.max(.4, w)); circle(c, 0, 0, r * .68); c.fillStyle = dark(col, .14); c.fill();
  if (s > .35) { starPath(c, 0, 0, r * .5); c.fillStyle = light(col, .45); c.fill(); }
  c.restore(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - r * .38 * w, y - r * .45, r * .16 * w, r * .26, .6, 0, TAU); c.fill();
}
export function cloud(c, x, y, w, col, line = 0) {
  const h = w * .34; c.beginPath(); c.moveTo(x - w * .42, y + h * .5); c.bezierCurveTo(x - w * .62, y + h * .5, x - w * .6, y - h * .25, x - w * .36, y - h * .2); c.bezierCurveTo(x - w * .34, y - h * .85, x - w * .02, y - h * 1.05, x + w * .06, y - h * .55);
  c.bezierCurveTo(x + w * .2, y - h * .95, x + w * .42, y - h * .6, x + w * .37, y - h * .18); c.bezierCurveTo(x + w * .6, y - h * .2, x + w * .6, y + h * .5, x + w * .42, y + h * .5); c.closePath(); ink(c, col, line);
}
export function text(c, s, x, y, size, col = '#fff', o = {}) {
  c.font = `${o.weight || 700} ${size}px ${FONT}`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  if (o.line !== 0) { c.lineWidth = o.line || size * .22; c.strokeStyle = o.stroke || INK; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y);
}
export function grad(c, y0, y1, ...cols) { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((q, i) => (Array.isArray(q) ? g.addColorStop(q[0], q[1]) : g.addColorStop(i / Math.max(1, cols.length - 1), q))); return g; }
/* draw something once and keep the picture (backgrounds, tiles): layer(k, w, h, (c) => {...}) */
export function layer(px, w, h, draw) { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * px)); cv.height = Math.max(1, Math.round(h * px)); const c = cv.getContext('2d'); c.scale(px, px); draw(c); return { cv, w, h, draw: (to, x, y, W_ = w, H_ = h) => to.drawImage(cv, x, y, W_, H_) }; }

/* ---------- pictures ----------
   A Uni's icon. Until it has loaded (slow signal) a simple round Uni in its colours stands in, so a game never waits. */
const PICS = new Map();
export function sprite(id, shiny = false) {
  const key = id + (shiny ? '*' : ''); if (PICS.has(key)) return PICS.get(key);
  const all = typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : [], sp = all.find((u) => u.id === id) || { id, look: { body_c: '#9a7ae0', belly: '#fff' } }, L = { ...sp.look, ...(shiny ? sp.shiny : {}) };
  const s = { id, sp, ready: false, im: null }; let tries = 0;
  const load = () => {
    let url = null; try { url = ART.picUrl(sp, shiny); } catch (e) { } if (!url || typeof Image === 'undefined') return;
    const im = new Image(); im.decoding = 'async'; im.onload = () => { s.im = im; s.ready = true; }; im.onerror = () => { if (tries++ < 5) setTimeout(load, 1500 * tries); }; im.src = url;
  };
  let sil = null; const shade = () => sil || (sil = layer(2, 96, 96, (c) => { c.drawImage(s.im, 0, 0, 96, 96); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#17102a'; c.fillRect(0, 0, 96, 96); }).cv);   // for `dark`: only its shape
  load();
  /* x, y: the middle of the feet. size: height. flip: look the other way. rot: lean. sx, sy: squash. dark: a shadow of it */
  s.draw = (c, x, y, size, o = {}) => {
    c.save(); c.translate(x, y); if (o.rot) { c.translate(0, -size * .45); c.rotate(o.rot); c.translate(0, size * .45); } c.scale((o.flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1); if (o.alpha != null) c.globalAlpha *= o.alpha;
    if (o.shadow) { c.fillStyle = 'rgba(10,6,20,.28)'; c.beginPath(); c.ellipse(0, 0, size * .32, size * .07, 0, 0, TAU); c.fill(); }
    if (s.im) c.drawImage(o.dark ? shade() : s.im, -size / 2, -size * .97, size, size);
    else { c.beginPath(); c.ellipse(0, -size * .42, size * .36, size * .4, 0, 0, TAU); ink(c, o.dark ? '#17102a' : L.body_c || '#9a7ae0', size * .035); c.beginPath(); c.ellipse(0, -size * .28, size * .2, size * .2, 0, 0, TAU); c.fillStyle = L.belly || '#fff'; c.fill(); c.fillStyle = INK; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * size * .13, -size * .5, size * .05, size * .075, 0, 0, TAU); c.fill(); } }
    if (o.white && s.im) { c.globalAlpha *= o.white; c.globalCompositeOperation = 'lighter'; c.drawImage(s.im, -size / 2, -size * .97, size, size); }
    c.restore();
  };
  PICS.set(key, s); return s;
}
/* n different everyday Unis of a land */
export function castOf(land, n, first = []) {
  const list = (typeof UNIS !== 'undefined' ? UNIS : []).filter((u) => u.land === land && (u.rarity === 'common' || u.rarity === 'uncommon') && !first.includes(u.id)), out = [...first];
  while (out.length < n && list.length) out.push(list.splice(Math.floor(Math.random() * list.length), 1)[0].id); return out.slice(0, n).map((id) => sprite(id));
}
/* a painted scene of the game (scenes/<land>_catch.webp), drawn to cover a box, its ground at the bottom */
const SCENES = new Map();
export function scene(land) {
  if (!SCENES.has(land)) { const s = { ready: false, im: null }; if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { s.im = im; s.ready = true; }; im.src = `scenes/${land}_catch.webp`; } SCENES.set(land, s); }
  return SCENES.get(land);
}
export const SKY = { gloom: ['#1b1440', '#3a2a78', '#7a5ab8'], dragon: ['#3a8fd0', '#8accec', '#e8f4e0'], arcane: ['#2a1a5a', '#6a3a9a', '#e08ab8'], pixel: ['#3aa0f0', '#7accff', '#d8f4ff'], hub: ['#3a3a8a', '#c878b0', '#ffd0a0'] };

/* =============================== one round =============================== */
/* what a minigame gets. The stage (js/line-play.js) makes one for every round and calls step and draw. */
export function makeKit(o) {
  const parts = [], words = []; let shakeT = 0, shakeP = 0, flashT = 0, flashC = '#fff';
  const k = {
    W, H: o.H, px: o.px || 1, tune: o.def.tune || {}, def: o.def, land: o.def.land, calm: !!o.calm, L: o.L || { colour: '#8a6ad8' },
    t: 0, left: o.def.seconds || 0, score: 0, over: false, hits: 0,
    /* 0 at the start of the round, 1 at the end: use it with ramp() so a round gets faster */
    get far() { return k.def.seconds ? clamp(1 - k.left / k.def.seconds, 0, 1) : 0; },
    uni: (id, shiny) => sprite(id, shiny), hero: o.hero, team: o.team, cast: (n) => castOf(o.def.land, n),
    sfx: (n) => o.sfx?.(n), buzz: (ms = 12) => o.buzz?.(ms),
    /* add points (they can be negative; the score never goes under 0). With x and y a "+10" floats up; word: text above it */
    add(n, x, y, word) { n = Math.round(n); const was = k.score; k.score = Math.max(0, k.score + n); if (x != null) { const l = [...words].reverse().find((w) => w.n > 0 && w.t < .32 && Math.hypot(w.x - x, w.y - y) < 70); if (n > 0 && n < 50 && l) { l.n += n; l.s = '+' + l.n; l.t = Math.min(l.t, .19); l.x = clamp(x, 40, W - 40); l.y = y; l.size = Math.min(30, l.size + 1.5); } else { k.pop(n < 0 ? String(n) : '+' + n, x, y, n < 0 ? '#ff7a6a' : n >= 50 ? '#ffd84a' : '#ffffff', n >= 50 ? 30 : 22); words[words.length - 1].n = n; } } if (word) k.pop(word, x ?? W / 2, (y ?? k.H / 2) - 30, '#ffd84a', 24); if (k.score !== was) o.onScore?.(k.score, n); },
    pop(s, x, y, col = '#fff', size = 24) { words.push({ s, x: clamp(x, 40, W - 40), y, col, size, t: 0 }); if (words.length > 14) words.shift(); },
    burst(x, y, col, n = 10, sp = 170, o2 = {}) { if (k.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(.35, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * (o2.up ?? .35), r: rand(2.5, 6) * (o2.size || 1), col: Array.isArray(col) ? pick(col) : col, t: 0, life: rand(.35, .75) * (o2.life || 1), g: o2.g ?? 420, star: o2.star ?? i % 3 === 0, rot: rand(0, 6) }); } if (parts.length > 220) parts.splice(0, parts.length - 220); },
    shake(p = 6, t = .22) { if (!k.calm) { shakeP = p; shakeT = t; } }, flash(col = '#fff', t = .16) { if (!k.calm) { flashC = col; flashT = t; } },
    finish(word) { if (!k.over) { k.over = true; o.onOver?.(word); } },
    /* used by the stage */
    tick(dt) {
      k.t += dt; if (shakeT > 0) shakeT -= dt; if (flashT > 0) flashT -= dt;
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      for (let i = words.length - 1; i >= 0; i--) { words[i].t += dt; if (words[i].t > .95) words.splice(i, 1); }
    },
    before(c) { if (shakeT > 0) c.translate(rand(-1, 1) * shakeP, rand(-1, 1) * shakeP); },
    after(c) {
      for (const p of parts) { const a = 1 - p.t / p.life; c.globalAlpha = Math.min(1, a * 1.8); c.fillStyle = p.col; if (p.star) { starPath(c, p.x, p.y, p.r * 1.7 * (0.4 + a * .6), 4, .4, p.rot + p.t * 5); c.fill(); } else { circle(c, p.x, p.y, p.r * (0.3 + a * .7)); c.fill(); } } c.globalAlpha = 1;
      for (const w of words) { const t = w.t / .95, s = t < .18 ? ease.back(t / .18) : 1; c.globalAlpha = t > .65 ? 1 - (t - .65) / .35 : 1; text(c, w.s, w.x, w.y - 44 * ease.out(t), w.size * Math.max(.1, s), w.col); } c.globalAlpha = 1;
      if (flashT > 0) { c.globalAlpha = flashT * 2.2; c.fillStyle = flashC; c.fillRect(-20, -20, W + 40, k.H + 40); c.globalAlpha = 1; }
    },
  };
  return k;
}
