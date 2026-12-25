/* Line Mode minigame: SPELL TRACER (Wizarding World). A rune glows on the page: follow it with a finger to cast the spell.
   Five spells light the five candles for a bonus. Settings and the runes themselves: LINE.games "runes" in js/line-data.js.
   How minigames work: docs/LINE-MODE.md.
   tune: near       how far off the line a finger may be      base   points for a spell      fast   the most extra points for a quick one
         clean      extra points for one smooth stroke        fadeAfter   from this many spells on, the far end of the rune stays hidden
         candles    points for lighting all five
   shapes: [name, points]: one stroke, x and y from -1 to 1 (y goes down), easiest first */
import { W, INK, TAU, clamp, lerp, rand, pick, ease, dark, light, rr, ink, circle, poly, starPath, text, grad, layer } from './line-kit.js?v=20261225.0702';

/* a smooth path through the points, cut into steps of the same length. A point written [x, y, 1] is a sharp corner */
export function trace(pts, R, step = 6) {
  const P = []; const seg = (a, b, c_, d) => { for (let i = 0; i < 24; i++) { const t = i / 24, t2 = t * t, t3 = t2 * t, f = (q) => .5 * (2 * b[q] + (c_[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c_[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c_[q] + d[q]) * t3); P.push([f(0) * R, f(1) * R]); } };
  for (let i = 0; i < pts.length - 1; i++) { const b = pts[i], c = pts[i + 1], a = b[2] || !pts[i - 1] ? b : pts[i - 1], d = c[2] || !pts[i + 2] ? c : pts[i + 2]; seg(a, b, c, d); } P.push([pts[pts.length - 1][0] * R, pts[pts.length - 1][1] * R]);
  const out = [P[0]]; let left = step; for (let i = 1; i < P.length; i++) { let [x0, y0] = P[i - 1]; const [x1, y1] = P[i]; let d = Math.hypot(x1 - x0, y1 - y0); while (d >= left) { x0 += (x1 - x0) * left / d; y0 += (y1 - y0) * left / d; out.push([x0, y0]); d = Math.hypot(x1 - x0, y1 - y0); left = step; } left -= d; } return out;
}
export function create(k) {
  const T = k.tune, small = k.H < 660, cy0 = small ? 96 : 104, cy = small ? 338 : 206 + (k.H - 330) * .44, R = Math.min(128, (k.H - cy0 - 250) / 2 + 20), shapes = k.def.shapes, cols = ['#8af0ff', '#ffb0f0', '#ffe27a', '#a8ffb0', '#c8a8ff'];
  let n = 0, last = [], rune = null, down = false, casts = [], candles = 0, candleT = 0, smooth = 0;
  const back = layer(k.px, W, k.H, (c) => study(c, k.H, cy, R));
  const next = () => { const most = clamp(3 + Math.floor(n * .8), 3, shapes.length), from = Math.max(0, Math.min(most - 5, Math.floor(n / 4))); let i, g = 0; do { i = Math.floor(rand(from, most)); } while (last.includes(i) && g++ < 20); last = [i, ...last].slice(0, 2); const flip = Math.random() < .5 ? -1 : 1; rune = { name: shapes[i][0], P: trace(shapes[i][1].map(([x, y, s]) => [x * flip, y, s]), R * .82), at: 0, t: 0, held: 0, clean: true, col: cols[n % cols.length], off: 0 }; };
  next();
  const cast = () => {
    const r = rune, need = 1.1 + r.P.length * .0135, fast = clamp(1 - (r.held - need * .55) / need, 0, 1), pts = T.base + T.fast * fast + (r.clean ? T.clean ?? 30 : 0); n++; smooth = r.clean ? smooth + 1 : 0;
    k.add(pts, W / 2, cy - 10, r.clean ? (fast > .75 ? 'Perfect!' : 'Smooth!') : ''); for (let i = 0; i < r.P.length; i += 5) k.burst(W / 2 + r.P[i][0], cy + r.P[i][1], [r.col, '#fff'], 2, 120, { g: 120 }); k.sfx('caught'); k.buzz(25); casts.push({ P: r.P, col: r.col, t: 0 });
    candles++; if (candles >= 5) { candles = 5; candleT = 1.3; k.add(T.candles ?? 80, W / 2, cy0 + 46, 'All lit!'); k.sfx('levelUp'); for (let i = 0; i < 5; i++) k.burst(candleX(i), cy0 + 10, ['#ffe27a', '#ffb03a', '#fff'], 8, 150); }
    rune = null; down = false; setNext = .32;
  }; let setNext = 0;
  const follow = (x, y) => {
    const r = rune; if (!r || !down) return; const X = x - W / 2, Y = y - cy, near = T.near; let best = -1, bd = 1e9;
    for (let i = r.at; i < Math.min(r.P.length, r.at + 11); i++) { const d = Math.hypot(r.P[i][0] - X, r.P[i][1] - Y); if (d < near && d <= bd + 1.5) { bd = d; best = i; } }
    if (best >= r.at) { if (best > r.at) k.burst(W / 2 + r.P[best][0], cy + r.P[best][1], r.col, 1, 60, { g: 60, size: .8 }); r.at = best; r.off = 0; if (r.at >= r.P.length - 3) cast(); }
    else { r.off++; if (r.off === 6) { r.clean = false; k.pop('Back to the glow!', W / 2, cy + R + 14, '#ffd0ec', 18); } }
  };
  return {
    step(dt) { if (setNext > 0 && (setNext -= dt) <= 0) next(); if (rune) { rune.t += dt; if (down || rune.at) rune.held += dt; } if (candleT > 0 && (candleT -= dt) <= 0) candles = 0; for (const q of casts) q.t += dt; casts = casts.filter((q) => q.t < .7); },
    draw(c) {
      back.draw(c, 0, 0); const t = k.t;
      // candles
      for (let i = 0; i < 5; i++) { const x = candleX(i), y = cy0 + 16 + Math.sin(t * 1.4 + i * 1.3) * 5, lit = i < candles; if (lit) { const g = c.createRadialGradient(x, y - 14, 2, x, y - 14, 46); g.addColorStop(0, 'rgba(255,214,110,.75)'); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.fillRect(x - 46, y - 60, 92, 92); } rr(c, x - 7, y, 14, small ? 26 : 32, 3); ink(c, '#fff4dc', 2.8); c.fillStyle = 'rgba(200,160,120,.5)'; c.fillRect(x + 1, y + 4, 4, 18); c.strokeStyle = lit ? INK : '#b8a4c8'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 6); c.stroke(); if (lit) { const f = 1 + Math.sin(t * 17 + i * 2) * .12; c.save(); c.translate(x, y - 5); c.scale(1 / f, f); c.beginPath(); c.moveTo(0, -22); c.quadraticCurveTo(9, -8, 6, -2); c.quadraticCurveTo(0, 5, -6, -2); c.quadraticCurveTo(-9, -8, 0, -22); ink(c, '#ffb02a', 2.4); c.beginPath(); c.ellipse(0, -5, 3, 6, 0, 0, TAU); c.fillStyle = '#fff6c8'; c.fill(); c.restore(); } }
      // the magic circle turns slowly
      c.save(); c.translate(W / 2, cy); c.rotate(t * .12); c.strokeStyle = 'rgba(200,160,255,.5)'; c.lineWidth = 2; circle(c, 0, 0, R + 18); c.stroke(); circle(c, 0, 0, R + 30); c.stroke(); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillStyle = i % 3 ? 'rgba(200,160,255,.55)' : 'rgba(255,226,122,.8)'; starPath(c, 0, -R - 24, i % 3 ? 4 : 7, 4, .4); c.fill(); } c.restore();
      for (const q of casts) { const e = ease.out(q.t / .7); c.save(); c.translate(W / 2, cy); c.scale(1 + e * .5, 1 + e * .5); c.globalAlpha = 1 - e; line(c, q.P, 0, q.P.length - 1); c.lineWidth = 16; c.strokeStyle = q.col; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.restore(); }
      const r = rune; if (r) {
        const e = ease.back(clamp(r.t / .25, 0, 1)), end = r.P.length - 1, seen = n >= T.fadeAfter && r.at < end * .62 && r.t > 1 ? Math.min(end, r.at + Math.round(end * .42)) : end; c.save(); c.translate(W / 2, cy); c.scale(e, e);
        line(c, r.P, 0, seen); c.lineWidth = 27; c.strokeStyle = 'rgba(20,8,48,.62)'; c.stroke(); c.lineWidth = 17; c.strokeStyle = 'rgba(214,190,255,.42)'; c.stroke(); c.save(); c.setLineDash([.1, 15]); c.lineDashOffset = -t * 26; c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
        if (r.at > 0) { line(c, r.P, 0, r.at); c.lineWidth = 19; c.strokeStyle = r.col; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.stroke(); }
        const [x, y] = r.P[r.at], b = 1 + Math.sin(t * 7) * .14; if (seen === end) { const [ex, ey] = r.P[end]; starPath(c, ex, ey, 14, 5, .5, t); ink(c, '#ffe27a', 2.6); }
        circle(c, x, y, 21 * b); c.fillStyle = r.col; c.globalAlpha = .35; c.fill(); c.globalAlpha = 1; circle(c, x, y, 13); ink(c, r.col, 3); circle(c, x, y, 5); c.fillStyle = '#fff'; c.fill();
        if (!r.at && !down) { const [ax, ay] = r.P[Math.min(9, end)], a = Math.atan2(ay - y, ax - x), q = 26 + (t * 26) % 16; c.save(); c.translate(x + Math.cos(a) * q, y + Math.sin(a) * q); c.rotate(a); poly(c, [[-7, -9], [9, 0], [-7, 9]]); ink(c, '#fff', 2.6); c.restore(); }
        c.restore();
      }
      const hop = casts.length ? Math.sin(Math.min(1, casts[casts.length - 1].t / .45) * Math.PI) * 22 : 0, hs = small ? 84 : Math.min(130, k.H - cy - R - 60); k.hero.draw(c, 72, k.H - 26 - hop, hs, { flip: true, shadow: 1, rot: Math.sin(t * 2) * .03 });
      if (smooth > 1) text(c, `${smooth} smooth in a row`, W - 118, k.H - 46, 19, '#ffe27a');
    },
    down(x, y) { if (!rune) return; const [px, py] = rune.P[rune.at]; if (Math.hypot(px + W / 2 - x, py + cy - y) < T.near * 1.5) { if (rune.at > 2) rune.clean = false; down = true; k.sfx('tap'); follow(x, y); } else k.pop('Start at the glowing dot', W / 2, cy + R + 14, '#ffd0ec', 18); },
    move: follow, up() { down = false; },
    bot: () => { if (!rune) return null; const p = rune.P[Math.min(rune.P.length - 1, rune.at + 2)]; return [p[0] + W / 2, p[1] + cy, !down]; },
  };
}
const candleX = (i) => 63 + i * 66;
function line(c, P, a, b) { c.beginPath(); c.lineCap = c.lineJoin = 'round'; c.moveTo(P[a][0], P[a][1]); for (let i = a + 1; i <= b; i++) c.lineTo(P[i][0], P[i][1]); }
function study(c, H, cy, R) {
  c.fillStyle = grad(c, 0, H, '#1e1246', '#3a2070', '#2a1450'); c.fillRect(0, 0, W, H);
  // book shelves on both sides, far off
  const books = ['#7a3a8a', '#3a5a9a', '#a8483a', '#4a8a6a', '#c89a3a', '#5a4aa8']; for (let s = 0; s < Math.ceil(H / 92); s++) { const y = 70 + s * 92; for (const sd of [0, 1]) { let x = sd ? W - 58 : -6; const end = x + 64; for (let i = 0; x < end - 6; i++) { const w = 9 + (i * 7 + s * 5) % 7, h = 46 + (i * 13 + s * 17 + sd * 9) % 22; rr(c, x, y - h, w, h, 2); ink(c, books[(i * 5 + s * 3 + sd) % 6], 2); c.fillStyle = 'rgba(255,226,140,.55)'; c.fillRect(x + 2, y - h + 8, w - 4, 3); x += w + 1; } c.fillStyle = '#4a2c50'; c.fillRect(sd ? W - 64 : 0, y, 64, 9); c.fillStyle = INK; c.fillRect(sd ? W - 64 : 0, y + 9, 64, 2.4); } }
  c.fillStyle = 'rgba(24,12,58,.55)'; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W / 2, cy, 20, W / 2, cy, R * 2.1); g.addColorStop(0, 'rgba(150,90,230,.75)'); g.addColorStop(1, 'rgba(60,20,120,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // the page, like an old slate
  circle(c, W / 2, cy, R + 12); c.fillStyle = 'rgba(22,10,54,.72)'; c.fill(); c.strokeStyle = 'rgba(255,226,140,.5)'; c.lineWidth = 3; c.stroke(); c.strokeStyle = 'rgba(200,160,255,.12)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 2) / 6 * TAU; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(W / 2 + Math.cos(b) * R, cy + Math.sin(b) * R); c.stroke(); }
  // the desk
  c.fillStyle = grad(c, H - 52, H, '#6a3f4e', '#3a2038'); c.fillRect(0, H - 52, W, 52); c.fillStyle = INK; c.fillRect(0, H - 54, W, 3.4); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, H - 40 + i * 12); c.bezierCurveTo(120, H - 46 + i * 12, 240, H - 34 + i * 12, W, H - 41 + i * 12); c.stroke(); }
}
export function icon(c) { c.fillStyle = '#4a2a8a'; c.fillRect(0, 0, 64, 64); c.save(); c.translate(32, 33); const P = trace([[-.8, .5], [-.35, -.65, 1], [0, .45, 1], [.35, -.65, 1], [.8, .5]], 24, 3); line(c, P, 0, P.length - 1); c.lineWidth = 13; c.strokeStyle = INK; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#8af0ff'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); starPath(c, 19, 12, 10); ink(c, '#ffe27a', 3); c.restore(); starPath(c, 13, 13, 5, 4, .4); c.fillStyle = '#ffd0f4'; c.fill(); starPath(c, 50, 14, 4, 4, .4); c.fill(); }
