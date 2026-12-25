/* Line Mode minigame: PEEK-A-BOO MANOR (Dark Universe). Unis peek out of the manor's windows: tap them before they duck.
   Settings: LINE.games "windows" in js/line-data.js. How minigames work: docs/LINE-MODE.md.
   tune: cols, rows  the windows      show   seconds a Uni stays, at the start and at the end of a round
         every       seconds between two peeks (start, end)      bad  share that is garlic      gold  share that is golden (worth 5)
         combo       this many good taps in a row raise the multiplier (up to x4) */
import { W, INK, TAU, clamp, rand, pick, ease, ramp, dark, light, rr, ink, circle, poly, text, grad, layer, sprite } from './line-kit.js?v=20261225.0458';

export function create(k) {
  const T = k.tune, cols = T.cols || 3, rows = T.rows || 4, top = k.H < 660 ? 142 : 176, bot = k.H - 34, cw = (W - 28) / cols, ch = (bot - top) / rows;
  const ww = Math.min(cw * .74, 92), wh = Math.min(ch * .8, 118), wins = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) wins.push({ x: 14 + cw * (c + .5), y: top + ch * (r + .5), open: 0, who: null, last: -9 });
  const cast = [sprite('lingerling'), ...k.cast(4)]; let next = .3, combo = 0, mult = 1, multT = 0, bats = Array.from({ length: 4 }, (_, i) => ({ x: rand(0, W), y: rand(70, 150), v: rand(18, 34) * (i % 2 ? 1 : -1), p: rand(0, 6) }));
  const back = layer(k.px, W, k.H, (c) => manor(c, k.H, top, wins, ww, wh));
  const spawn = () => {
    const free = wins.filter((w) => !w.who && k.t - w.last > .35); if (!free.length) return; const w = pick(free), q = Math.random(), type = q < T.bad ? 'bad' : q < T.bad + T.gold ? 'gold' : 'uni';
    w.who = { type, s: type === 'gold' ? k.hero : pick(cast), t: 0, life: ramp(T.show, k.far) * (type === 'gold' ? .85 : type === 'bad' ? 1.1 : 1), hit: 0, lean: rand(-.12, .12), flip: Math.random() < .5 };
  };
  const tap = (x, y) => {
    const w = wins.find((w) => Math.abs(x - w.x) < cw * .5 && Math.abs(y - w.y) < ch * .5); if (!w) return;
    const h = w.who; if (!h || h.hit || h.t < .05) { if (!h) { combo = 0; mult = 1; k.burst(x, y, '#8a7ac0', 4, 60); } return; }
    h.hit = .001; h.hx = x; h.hy = y;
    if (h.type === 'bad') { combo = 0; mult = 1; k.add(-20, w.x, w.y - 20, 'Eww!'); k.shake(7); k.buzz(40); k.sfx('miss'); k.burst(w.x, w.y, ['#f4f0dc', '#c8d0a0'], 10, 130); return; }
    combo++; const was = mult; mult = clamp(1 + Math.floor(combo / (T.combo || 5)), 1, 4); if (mult > was) { multT = .6; k.sfx('levelUp'); }
    k.add((h.type === 'gold' ? 50 : 10) * mult, w.x, w.y - 24); k.buzz(h.type === 'gold' ? 25 : 10); k.sfx(h.type === 'gold' ? 'item' : 'tap'); k.burst(w.x, w.y, h.type === 'gold' ? ['#ffe27a', '#ffb42a', '#fff'] : ['#ffd86a', '#c9a4ff', '#ffffff'], h.type === 'gold' ? 22 : 12, 190);
  };
  return {
    step(dt) {
      next -= dt; if (next <= 0) { spawn(); if (k.far > .5 && Math.random() < .3) spawn(); next = ramp(T.every, k.far) * rand(.75, 1.25); }
      if (multT > 0) multT -= dt; for (const b of bats) { b.x += b.v * dt; b.p += dt * 9; if (b.x < -30) b.x = W + 30; if (b.x > W + 30) b.x = -30; }
      for (const w of wins) {
        const h = w.who; w.open = clamp(w.open + (h && !(h.hit > .25) && h.t < h.life + .12 ? 1 : -1) * dt / .13, 0, 1); if (!h) continue;
        h.t += dt; if (h.hit) { h.hit += dt; if (h.hit > .42) { w.who = null; w.last = k.t; } } else if (h.t > h.life + .3) { w.who = null; w.last = k.t; }
      }
    },
    draw(c) {
      back.draw(c, 0, 0);
      for (const b of bats) { const f = Math.sin(b.p); c.save(); c.translate(b.x, b.y + Math.sin(b.p * .3) * 6); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -8 * f - 4, -17, -3 * f); c.quadraticCurveTo(-9, 1, 0, 6); c.quadraticCurveTo(9, 1, 17, -3 * f); c.quadraticCurveTo(8, -8 * f - 4, 0, 0); c.fillStyle = '#120c24'; c.fill(); c.restore(); }
      for (const w of wins) {
        const o = ease.out(w.open), h = w.who, x0 = w.x - ww / 2, y0 = w.y - wh / 2;
        c.save(); arch(c, w.x, y0, ww, wh); c.clip();
        c.fillStyle = grad(c, y0, y0 + wh, '#1a1030', '#2c1c4c'); c.fillRect(x0, y0, ww, wh);
        if (o > 0) { const g = c.createRadialGradient(w.x, w.y + wh * .15, 4, w.x, w.y, wh * .7); const col = h?.type === 'gold' ? '#ffe89a' : h?.type === 'bad' ? '#cfe08a' : '#ffc86a'; g.addColorStop(0, col); g.addColorStop(1, h?.type === 'bad' ? '#5a6a2a' : '#b8541e'); c.globalAlpha = o; c.fillStyle = g; c.fillRect(x0, y0, ww, wh); c.globalAlpha = 1; }
        if (h) {
          const up = h.hit ? 1 : h.t < .16 ? ease.back(h.t / .16) : h.t > h.life ? 1 - (h.t - h.life) / .2 : 1, size = Math.min(ww * 1.02, wh * .92), q = h.hit ? h.hit / .42 : 0, y = y0 + wh + size * .12 + (1 - up) * size;
          if (h.type === 'bad') garlic(c, w.x, y - size * .5 + q * 30, size * .34 * (1 - q * .4), h.hit > 0, k.t);
          else { if (h.type === 'gold') { c.save(); c.translate(w.x, w.y); c.rotate(k.t * .8); c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); poly(c, [[0, 0], [-9, -70], [9, -70]]); c.fill(); } c.restore(); } h.s.draw(c, w.x, y - (h.hit ? Math.sin(Math.min(1, q * 1.3) * Math.PI) * 16 : Math.abs(Math.sin(h.t * 5)) * 3), size * (1 - q * .55), { flip: h.flip, rot: h.lean + q * 1.6, sx: h.hit ? 1 + .25 * (1 - q) : 1, sy: h.hit ? 1 - .2 * (1 - q) : 1, alpha: 1 - Math.max(0, q - .6) * 2.5, white: h.hit && q < .3 ? .7 : 0 }); }
        }
        // shutters
        if (o < 1) for (const s of [-1, 1]) { const wd = (ww / 2) * (1 - o); c.fillStyle = s < 0 ? '#5b4a8e' : '#54448a'; c.fillRect(s < 0 ? x0 : x0 + ww - wd, y0, wd, wh); c.fillStyle = 'rgba(20,10,40,.4)'; for (let y = y0 + 8; y < y0 + wh; y += 11) c.fillRect((s < 0 ? x0 : x0 + ww - wd) + wd * .14, y, wd * .72, 3.4); c.fillStyle = INK; c.fillRect(s < 0 ? x0 + wd - 1.5 : x0 + ww - wd, y0, 2, wh); }
        c.restore();
        arch(c, w.x, y0, ww, wh); ink(c, null, 5, INK); arch(c, w.x, y0 - 1, ww + 3, wh + 2); ink(c, null, 2, h?.type === 'gold' && o > .5 ? '#ffe27a' : o > .5 ? '#ffc86a' : '#8a7ac8');
        rr(c, x0 - 8, y0 + wh - 4, ww + 16, 11, 3); ink(c, '#7a6ab4', 2.6); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x0 - 4, y0 + wh - 1.5, ww + 8, 2.4);
      }
      if (mult > 1) { const s = 1 + Math.max(0, multT) * .8; text(c, `x${mult}`, W / 2, k.H < 660 ? 100 : 112, 34 * s, mult > 3 ? '#ff8ae0' : mult > 2 ? '#ffb03a' : '#ffd84a'); }
    },
    down: tap,
    bot: () => { const w = wins.find((w) => w.who && !w.who.hit && w.who.type !== 'bad' && w.who.t > .34); return w ? [w.x, w.y] : null; },   // tools/check_line.mjs plays with this
  };
}
function arch(c, x, y, w, h) { const r = w / 2; c.beginPath(); c.moveTo(x - r, y + h); c.lineTo(x - r, y + r * .8); c.quadraticCurveTo(x - r, y + r * .12, x, y); c.quadraticCurveTo(x + r, y + r * .12, x + r, y + r * .8); c.lineTo(x + r, y + h); c.closePath(); }
function garlic(c, x, y, r, sad, t) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 7) * .05); c.beginPath(); c.moveTo(-3, -r * 1.5); c.quadraticCurveTo(-2, -r * .9, -r * .9, -r * .45); c.bezierCurveTo(-r * 1.5, r * .4, -r * .8, r * 1.05, 0, r * .95); c.bezierCurveTo(r * .8, r * 1.05, r * 1.5, r * .4, r * .9, -r * .45); c.quadraticCurveTo(3, -r * .9, 5, -r * 1.55); c.closePath(); ink(c, '#f6f0de', 3.2);
  c.strokeStyle = '#cfc09a'; c.lineWidth = 2.4; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 2, -r * .9); c.quadraticCurveTo(s * r * .85, -r * .1, s * r * .45, r * .85); c.stroke(); }
  c.fillStyle = '#c0a0d0'; c.beginPath(); c.ellipse(0, r * .9, r * .3, r * .1, 0, 0, TAU); c.fill(); c.fillStyle = INK; for (const s of [-1, 1]) { circle(c, s * r * .36, r * .12, r * .13); c.fill(); c.save(); c.translate(s * r * .38, -r * .14); c.rotate(s * -.4); c.fillRect(-r * .22, -2, r * .44, 3.6); c.restore(); }
  c.beginPath(); c.arc(0, r * (sad ? .62 : .55), r * .2, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore();
}
function manor(c, H, top, wins, ww, wh) {
  c.fillStyle = grad(c, 0, H, '#120c30', '#2c1e62', '#4a3288'); c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,246,200,.16)'; circle(c, 318, 84, 58); c.fill(); circle(c, 318, 84, 38); c.fillStyle = '#fff2c2'; c.fill(); c.fillStyle = '#ecd9a0'; for (const [x, y, r] of [[306, 74, 7], [328, 94, 9], [330, 70, 4]]) { circle(c, x, y, r); c.fill(); }
  c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { c.globalAlpha = .25 + (i * 37 % 60) / 100; circle(c, (i * 97) % W, (i * 53) % 150, .7 + (i % 3) * .5); c.fill(); } c.globalAlpha = 1;
  // roof with towers
  const y = top - 14; for (const [x, w, h] of [[42, 62, 62], [W - 42, 62, 62], [W / 2, 116, 78]]) {
    rr(c, x - w / 2 + 6, y - h * .42, w - 12, h * .6, 2); ink(c, '#463878', 3.4); poly(c, [[x - w / 2 - 6, y - h * .4], [x, y - h * 1.28], [x + w / 2 + 6, y - h * .4]]); ink(c, '#2a2050', 3.6);
    c.strokeStyle = 'rgba(160,140,230,.3)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { const t = i / 4; c.beginPath(); c.moveTo(x - (w / 2 + 6) * t, y - h * 1.28 + h * .88 * t); c.lineTo(x + (w / 2 + 6) * t, y - h * 1.28 + h * .88 * t); c.stroke(); }
    c.fillStyle = '#ffc86a'; circle(c, x, y - h * .16, 7); ink(c, '#ffc86a', 3); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - h * 1.28); c.lineTo(x, y - h * 1.28 - 14); c.stroke(); circle(c, x, y - h * 1.28 - 15, 3.4); ink(c, '#e8c35a', 2);
  }
  poly(c, [[-10, y + 16], [14, y - 14], [W - 14, y - 14], [W + 10, y + 16]]); ink(c, '#362a64', 3.6);
  // the wall
  c.fillStyle = grad(c, top, H, '#6353a2', '#43357c'); c.fillRect(0, y + 14, W, H); c.fillStyle = INK; c.fillRect(0, y + 13, W, 3.4);
  for (let r = 0, yy = y + 20; yy < H; r++, yy += 17) for (let x = (r % 2) * -19 - 4; x < W; x += 38) { const q = (r * 31 + Math.floor(x) * 17) % 7; if (q > 2) continue; c.fillStyle = q ? 'rgba(20,10,50,.16)' : 'rgba(255,255,255,.07)'; rr(c, x + 2, yy, 34, 14, 3); c.fill(); }
  // ivy down the corners
  for (const s of [0, 1]) for (let i = 0; i < 26; i++) { const yy = y + 26 + i * (H - top) / 26, x = (s ? W - 6 : 6) + Math.sin(i * 1.7) * 9; c.save(); c.translate(x, yy); c.rotate(i * 1.3); c.beginPath(); c.ellipse(0, 0, 11, 7, 0, 0, TAU); ink(c, i % 3 ? '#3a7a5a' : '#2c6450', 2); c.restore(); }
  // a soft shadow round every window, and the ground
  for (const w of wins) { c.fillStyle = 'rgba(16,8,40,.3)'; rr(c, w.x - ww / 2 - 9, w.y - wh / 2 - 2, ww + 18, wh + 20, ww / 2); c.fill(); }
  c.fillStyle = '#1c1438'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 13) c.lineTo(x, H - 12 - (x * 7 % 15)); c.lineTo(W, H); c.closePath(); c.fill();
}
/* the round picture of the game in the menu, drawn in a 64 x 64 box */
export function icon(c) { c.fillStyle = '#3a2a72'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#fff2c2'; circle(c, 51, 12, 6); c.fill(); arch(c, 32, 10, 40, 52); ink(c, '#ffb84a', 4); c.save(); arch(c, 32, 10, 40, 52); c.clip(); sprite('lingerling').draw(c, 32, 68, 52); c.restore(); arch(c, 32, 10, 40, 52); ink(c, null, 3.4); }
