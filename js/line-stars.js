/* Line Mode minigame: STAR LINKS (Celestial Park). Draw a line through 3 or more matching stars, in any direction.
   There is no clock, only moves, so it's the one to play when you have to look up all the time.
   Settings: LINE.games "stars" in js/line-data.js. How minigames work: docs/LINE-MODE.md.
   tune: cols, rows   the size of the sky     moves   moves in a round      kinds   how many different stars (3 to 5)
         comet        a line this long leaves a comet: it fits any line and clears its whole row and column */
import { W, INK, TAU, clamp, lerp, rand, pick, ease, light, dark, rr, ink, circle, starPath, poly, text, grad, layer } from './line-kit.js?v=20261225.0613';

const COL = ['#ffd23a', '#ff7ab0', '#5ab8ff', '#7ae08a', '#b98aff'];
export function create(k) {
  const T = k.tune, C = T.cols || 6, Rw = T.rows || 7, sz = Math.min(61, (W - 20) / C, (k.H - 210) / Rw), x0 = (W - sz * C) / 2, y0 = k.H - sz * Rw - 24, art = COL.map((_, i) => layer(Math.max(2, k.px), 60, 60, (c) => gem(c, 30, 30, 22, i)));
  let moves = T.moves, grid = [], chain = [], finger = null, wait = 0, flying = [], cheer = 0, sky = Array.from({ length: 60 }, () => [rand(0, W), rand(0, k.H * .5), rand(.6, 1.9), rand(0, 6)]);
  const kind = () => Math.floor(Math.random() * clamp(T.kinds, 3, 5)), at = (c, r) => grid.find((g) => g.c === c && g.r === r && !g.dead), X = (g) => x0 + sz * (g.c + .5), Y = (g) => y0 + sz * (g.r + .5) + g.dy;
  const fill = (drop) => { for (let c = 0; c < C; c++) { let r = Rw - 1; const col = grid.filter((g) => g.c === c && !g.dead).sort((a, b) => b.r - a.r); for (const g of col) { if (g.r !== r) { g.dy -= (r - g.r) * sz; g.r = r; } r--; } for (let i = 0; r >= 0; r--, i++) grid.push({ c, r, k: kind(), dy: drop ? -(r + 1) * sz - 40 - i * 12 - c * 9 : -(r + 1) * sz - 20 - i * 10, v: 0, pop: 0 }); } };
  const near = (a, b) => Math.abs(a.c - b.c) <= 1 && Math.abs(a.r - b.r) <= 1 && a !== b, same = (a, b) => a < 0 || b < 0 || a === b, any = () => { const seen = new Set(); for (const g of grid) { if (g.dead || seen.has(g)) continue; const q = [g]; seen.add(g); let n = 0; while (q.length) { const h = q.pop(); n++; for (const o of grid) if (!o.dead && !seen.has(o) && near(h, o) && o.k === g.k) { seen.add(o); q.push(o); } } if (n >= 3 || g.k < 0) return true; } return false; };
  fill(true); while (!any()) { grid = []; fill(true); }
  const hit = (x, y) => { const c = Math.floor((x - x0) / sz), r = Math.floor((y - y0) / sz), g = at(c, r); return g && Math.hypot(X(g) - x, Y(g) - y) < sz * .46 ? g : null; }, kindOf = () => chain.find((g) => g.k >= 0)?.k ?? -1, worth = (n) => 10 * n * (n - 1) / 2;
  const pop = (g, pts) => { g.dead = true; k.burst(X(g), Y(g), g.k < 0 ? ['#fff', '#8af0ff', '#ffe27a'] : [COL[g.k], '#fff'], 7, 150); flying.push({ x: X(g), y: Y(g), k: g.k, t: -flying.length * .03 }); if (pts) k.add(pts); };
  const clear = (list, end) => {
    const n = list.length, comets = list.filter((g) => g.k < 0), ex = X(end), ey = Y(end); list.forEach((g) => pop(g)); let extra = 0; for (const m of comets) for (const g of grid.slice()) if (!g.dead && (g.c === m.c || g.r === m.r)) { pop(g); extra++; }
    k.add(worth(n) + extra * 10, ex, ey - 12, n >= 8 ? 'Cosmic!' : n >= 6 ? 'Stellar!' : n >= 5 ? 'Lovely!' : ''); k.sfx(n >= 6 ? 'levelUp' : 'item'); k.buzz(8 + n * 3); cheer = .6; if (comets.length) { k.shake(7); k.flash('#dff4ff'); }
    if (n >= T.comet) { const g = { c: end.c, r: end.r, k: -1, dy: 0, v: 0, pop: .001 }; grid.push(g); }
    grid = grid.filter((g) => !g.dead); fill(); wait = .28; let q = 0; while (!any() && q++ < 30) { for (const g of grid) if (g.k >= 0) g.k = kind(); if (q === 1) k.pop('New stars!', W / 2, y0 + 80, '#8af0ff', 26); }
  };
  return {
    get moves() { return moves; },
    step(dt) {
      if (cheer > 0) cheer -= dt; for (const g of grid) { if (g.dy < 0) { g.v += 2300 * dt; g.dy += g.v * dt; if (g.dy >= 0) { g.dy = 0; g.v = 0; g.pop = .001; } } if (g.pop) { g.pop += dt; if (g.pop > .24) g.pop = 0; } }
      for (const f of flying) f.t += dt * 1.7; flying = flying.filter((f) => f.t < 1); if (wait > 0) wait -= dt;
      if (moves <= 0 && !k.over && !flying.length && grid.every((g) => !g.dy)) { const m = grid.find((g) => g.k < 0); if (m) { if (wait <= 0) { k.add(40, X(m), Y(m), 'Comet bonus!'); pop(m); grid = grid.filter((g) => !g.dead); wait = .3; } } else if (wait <= 0) k.finish('All linked!'); }
    },
    draw(c) {
      const t = k.t; c.fillStyle = grad(c, 0, k.H, '#181a4a', '#3a2f86', '#8a5ab0', '#e89aa8'); c.fillRect(0, 0, W, k.H); for (const [x, y, r, p] of sky) { c.globalAlpha = .45 + Math.sin(t * 2 + p) * .35; c.fillStyle = '#fff'; circle(c, x, y, r); c.fill(); } c.globalAlpha = 1;
      // your Uni on the moon, above the board
      const my = y0 - 18, room = y0 - 84, ms = clamp(room * .6, 40, 120); if (room > 40) { c.save(); c.translate(W / 2, my - ms * .62); c.fillStyle = 'rgba(255,240,190,.16)'; circle(c, 0, 0, ms * .95); c.fill(); c.beginPath(); c.arc(0, 0, ms * .66, -.25, Math.PI + .25); c.arc(0, -ms * .34, ms * .665, Math.PI - .28, .28, true); c.closePath(); ink(c, '#ffe9a8', 3.2); c.fillStyle = 'rgba(210,170,90,.35)'; for (const [q, r] of [[-.34, .05], [.05, .07], [.36, .045]]) { circle(c, q * ms, ms * .5 - Math.abs(q) * ms * .3, r * ms); c.fill(); } c.restore(); k.hero.draw(c, W / 2, my - ms * .2 - (cheer > 0 ? Math.sin(cheer / .6 * Math.PI) * 14 : Math.sin(t * 1.6) * 2), ms, { rot: Math.sin(t * 1.3) * .05 }); }
      rr(c, x0 - 7, y0 - 7, sz * C + 14, sz * Rw + 14, 22); c.fillStyle = 'rgba(16,14,54,.62)'; c.fill(); c.strokeStyle = 'rgba(255,226,140,.65)'; c.lineWidth = 2.6; c.stroke();
      const on = new Set(chain), ck = kindOf(); c.save(); rr(c, x0 - 7, y0 - 7, sz * C + 14, sz * Rw + 14, 22); c.clip();
      if (chain.length) { c.lineCap = c.lineJoin = 'round'; const col = ck < 0 ? '#ffffff' : COL[ck]; for (const [w, q] of [[17, 'rgba(255,255,255,.25)'], [8, col]]) { c.beginPath(); chain.forEach((g, i) => c[i ? 'lineTo' : 'moveTo'](X(g), Y(g))); if (finger) c.lineTo(finger[0], finger[1]); c.lineWidth = w; c.strokeStyle = q; c.stroke(); } }
      for (const g of grid) { const x = X(g), y = Y(g), sel = on.has(g), can = !chain.length || same(ck, g.k), sq = g.pop ? Math.sin(g.pop / .24 * Math.PI) * .16 : 0, s = sz / 60 * (sel ? 1.14 + Math.sin(t * 9) * .04 : 1); c.save(); c.translate(x, y); c.scale(s * (1 + sq), s * (1 - sq)); if (!can) c.globalAlpha = .38; if (sel) { c.fillStyle = 'rgba(255,255,255,.3)'; circle(c, 0, 0, 27); c.fill(); } if (g.k < 0) comet(c, t); else c.drawImage(art[g.k].cv, -30, -30, 60, 60); c.restore(); }
      c.restore(); if (chain.length > 2 && finger) { const e = chain[chain.length - 1]; text(c, '+' + worth(chain.length), clamp(X(e), 50, W - 50), Math.max(y0 - 4, Y(e) - 50), 27, chain.length >= T.comet ? '#8af0ff' : '#ffe27a'); }
      for (const f of flying) if (f.t > 0) { const e = ease.inOut(clamp(f.t, 0, 1)), x = lerp(f.x, W - 60, e), y = lerp(f.y, 40, e) - Math.sin(e * Math.PI) * 50; starPath(c, x, y, 7 * (1 - e * .5)); c.fillStyle = f.k < 0 ? '#fff' : COL[f.k]; c.fill(); }
    },
    down(x, y) { if (wait > 0 || moves <= 0) return; const g = hit(x, y); if (g) { chain = [g]; finger = [x, y]; k.sfx('tap'); k.buzz(6); } },
    move(x, y) { if (!chain.length) return; finger = [clamp(x, x0, x0 + sz * C), clamp(y, y0, y0 + sz * Rw)]; const g = hit(x, y); if (!g) return; const e = chain[chain.length - 1]; if (chain.length > 1 && g === chain[chain.length - 2]) { chain.pop(); return; } if (!chain.includes(g) && near(e, g) && same(kindOf(), g.k)) { chain.push(g); k.sfx('tap'); k.buzz(6); } },
    up() { const l = chain; chain = []; finger = null; if (l.length < 3) { if (l.length === 2) k.pop('3 or more!', X(l[1]), Y(l[1]) - 20, '#ffd0ec', 19); return; } moves--; clear(l, l[l.length - 1]); },
    bot: (len = 5) => { if (wait > 0 || moves <= 0 || grid.some((g) => g.dy)) return null; let best = []; for (const s of grid) { const go = (l) => { if (l.length > best.length) best = l; if (l.length >= len) return; const kd = l.find((g) => g.k >= 0)?.k ?? -1; for (const o of grid) if (!l.includes(o) && near(l[l.length - 1], o) && same(kd, o.k)) { go([...l, o]); if (best.length >= len) return; } }; go([s]); if (best.length >= len) break; } return best.map((g) => [X(g), Y(g)]); },
  };
}
/* five stars that differ in shape as well as colour */
function gem(c, x, y, r, i) {
  const col = COL[i]; c.save(); c.translate(x, y); if (i === 0) { for (let j = 0; j < 8; j++) { c.save(); c.rotate(j / 8 * TAU); poly(c, [[-6, -r * .72], [0, -r * 1.16], [6, -r * .72]]); ink(c, '#ffab2a', 2.6); c.restore(); } circle(c, 0, 0, r * .76); ink(c, col, 3); }
  else if (i === 1) { starPath(c, 0, 1, r * 1.1, 5, .56); ink(c, col, 3.4); } else if (i === 2) { circle(c, 0, 0, r * .74); ink(c, col, 3); c.save(); c.rotate(-.4); c.beginPath(); c.ellipse(0, 0, r * 1.14, r * .32, 0, -.42, Math.PI + .42); c.lineWidth = 7.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#e8f6ff'; c.stroke(); c.restore(); }
  else if (i === 3) { starPath(c, 0, 0, r * 1.2, 4, .42); ink(c, col, 3.2); } else { c.beginPath(); c.arc(0, 0, r * .98, -1.15, 1.95); c.arc(-r * .42, -r * .16, r * .74, 1.62, -.78, true); c.closePath(); c.save(); c.rotate(.35); ink(c, col, 3.2); c.restore(); }
  c.fillStyle = 'rgba(255,255,255,.65)'; const [hx, hy] = [[-7, -8], [-5, -7], [-6, -8], [-3, -8], [13, -8]][i]; c.beginPath(); c.ellipse(hx, hy, 4.4, 2.8, -.7, 0, TAU); c.fill();
  if (i === 0) { c.fillStyle = '#8a4a10'; for (const e of [-1, 1]) { circle(c, e * 5.5, 1, 2); c.fill(); } c.beginPath(); c.arc(0, 3, 4, .3, Math.PI - .3); c.lineWidth = 2; c.strokeStyle = '#8a4a10'; c.stroke(); } c.restore();
}
function comet(c, t) { for (let i = 5; i > 0; i--) { c.globalAlpha *= .86; starPath(c, -i * 3.4, i * 3.4, 15 - i * 1.6, 5, .5, t * 2); c.fillStyle = COL[i % 5]; c.fill(); } c.globalAlpha = 1; starPath(c, 3, -3, 19, 5, .52, Math.sin(t * 2) * .3 - Math.PI / 2); ink(c, '#ffffff', 3.2); starPath(c, 3, -3, 9, 5, .52, Math.sin(t * 2) * .3 - Math.PI / 2); c.fillStyle = `hsl(${t * 120 % 360} 90% 72%)`; c.fill(); }
export function icon(c) { c.fillStyle = '#3a2f86'; c.fillRect(0, 0, 64, 64); c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = COL[1]; c.beginPath(); c.moveTo(16, 47); c.lineTo(32, 26); c.lineTo(49, 41); c.stroke(); gem(c, 16, 47, 11, 1); gem(c, 32, 24, 13, 1); gem(c, 49, 42, 11, 1); gem(c, 53, 13, 8, 0); gem(c, 11, 14, 7, 3); }
