/* Line Mode minigame: BLOCK HOPPER (Super Nintendo World). Your Uni runs by itself: tap to jump, hold to jump higher.
   Settings: LINE.games "hopper" in js/line-data.js. How minigames work: docs/LINE-MODE.md.
   tune: speed   how fast it runs (start, end)      gravity, jump   how it jumps      hold   seconds holding on still lifts it
         gap     seconds between two things to jump over (start, end) */
import { W, INK, TAU, clamp, lerp, rand, pick, ease, ramp, light, dark, rr, ink, circle, poly, coin, cloud, text, grad, layer, starPath } from './line-kit.js?v=20261225.0532';

const COL = ['#ff5a4a', '#ffc53a', '#3ac06a', '#4a90ff', '#b06af0'];
export function create(k) {
  const T = k.tune, gy = Math.round(k.H * .7), hx = 104, S = 66, me = { y: gy, v: 0, air: false, hold: 0, pressed: false, blink: 0, land: 1, coyote: 0, buffer: 0, bubble: 0 };
  let cam = 0, front = 560, combo = 0, things = [], pits = [], bits = [];
  const far = layer(k.px, 520, k.H, (c) => hills(c, k.H, gy)), sky = layer(k.px, W, k.H, (c) => { c.fillStyle = grad(c, 0, gy, '#3aa4f4', '#8ad8ff', '#e2f8ff'); c.fillRect(0, 0, W, k.H); });
  const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 110 + 20, y: 110 + (i * 67) % (gy * .34), w: 70 + i * 23 % 50, v: .1 + i % 3 * .05 }));
  const add = (o) => { things.push(o); return o; }, row = (x, y, n, gap = 34) => { for (let i = 0; i < n; i++) add({ k: 'coin', x: x + i * gap, y, r: 13 }); };
  const arc = (x, w, h, n) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); add({ k: 'coin', x: x + w * t, y: gy - 30 - Math.sin(t * Math.PI) * h, r: 13 }); } };
  const build = () => {   // the next piece of the level
    const sp = ramp(T.speed, k.far), gap = ramp(T.gap, k.far) * sp * rand(.92, 1.15), kinds = k.far < .15 ? ['one', 'coins', 'one'] : k.far < .4 ? ['one', 'two', 'pit', 'row', 'gift'] : ['one', 'two', 'pit', 'row', 'gift', 'stairs', 'pair'], q = pick(kinds), x = front;
    let w = 46; const box = (dx, n, c = pick(COL)) => { for (let i = 0; i < n; i++) add({ k: 'box', x: x + dx, y: gy - 44 * (i + 1), w: 44, h: 44, col: i ? pick(COL) : c, base: i === 0, top: i === n - 1 }); };
    if (q === 'one') { box(0, 1); arc(x - 62, 168, 104, 5); } else if (q === 'two') { box(0, 2); arc(x - 66, 176, 142, 5); } else if (q === 'coins') row(x, gy - 34, 5);
    else if (q === 'pair') { box(0, 1); box(44, 1); w = 90; arc(x - 54, 196, 116, 6); } else if (q === 'stairs') { box(0, 1); box(44, 2); w = 90; row(x + 4, gy - 138, 3, 32); }
    else if (q === 'pit') { w = clamp(sp * .36, 78, 122); pits.push({ x, w }); arc(x - 26, w + 52, 112, 5); }
    else if (q === 'row') { const n = 3 + Math.floor(rand(0, 2)); for (let i = 0; i < n; i++) add({ k: 'plat', x: x + 30 + i * 42, y: gy - 128, w: 42, h: 26, col: COL[(i + 1) % 5] }); row(x + 51, gy - 156, n, 42); box(8 + n * 21, 1); w = n * 42 + 50; }
    else if (q === 'gift') { add({ k: 'gift', x, y: gy - 158, w: 46, h: 46 }); row(x - 68, gy - 34, 2); row(x + 80, gy - 34, 2); }
    front = x + w + gap;
  };
  const crash = (o) => { me.blink = 1.1; combo = 0; k.add(-30, hx + 10, me.y - 80, 'Bonk!'); k.shake(8); k.sfx('hit'); k.buzz(45); for (const b of things) if (b.k === 'box' && Math.abs(b.x - o.x) < 60) { b.dead = 1; k.burst(b.x + 22 - cam, b.y + 22, [b.col, light(b.col), '#fff'], 9, 250, { star: false, size: 1.5 }); } };
  const jump = () => { me.v = -T.jump; me.air = true; me.hold = 0; me.land = 0; me.coyote = me.buffer = 0; k.sfx('tap'); k.burst(hx, me.y, ['#fff', '#e8dcc0'], 5, 70); };
  while (front < 900) build();
  return {
    step(dt) {
      const sp = ramp(T.speed, k.far) * (me.bubble > 0 ? 1.15 : 1); cam += sp * dt; while (front - cam < W + 420) build(); if (me.blink > 0) me.blink -= dt; me.land = Math.min(1, me.land + dt * 5); if (me.buffer > 0) me.buffer -= dt; if (me.coyote > 0) me.coyote -= dt;
      const wx = cam + hx, pit = pits.find((p) => wx > p.x + 6 && wx < p.x + p.w - 6);
      if (me.bubble > 0) { me.y = lerp(me.y, gy - 150, dt * 6); me.v = 0; if (!pits.some((p) => wx > p.x - 20 && wx < p.x + p.w + 30)) { me.bubble = 0; me.air = true; k.burst(hx, me.y - 30, ['#d8f4ff', '#fff'], 14, 150); } }
      else {
        if (me.air) { const up = me.pressed && me.v < 0 && me.hold < T.hold; if (up) me.hold += dt; const y0 = me.y; me.v += T.gravity * (up ? .25 : me.v < 0 && !me.pressed ? 1.5 : 1) * dt; me.y += me.v * dt;
          if (me.v > 0) { let fl = pit ? 1e9 : gy; for (const o of things) if ((o.k === 'box' || o.k === 'plat') && !o.dead && wx + 15 > o.x && wx - 15 < o.x + o.w && y0 <= o.y + 12) fl = Math.min(fl, o.y); if (me.y >= fl) { me.y = fl; me.v = 0; me.air = false; me.land = 0; k.burst(hx, fl, ['#fff', '#e8dcc0'], 4, 60); if (me.buffer > 0) jump(); } } }
        else { let fl = pit ? 1e9 : gy; for (const o of things) if ((o.k === 'box' || o.k === 'plat') && !o.dead && wx + 14 > o.x && wx - 14 < o.x + o.w && Math.abs(o.y - me.y) < 4) fl = o.y; if (fl > me.y + 2) { me.air = true; me.v = 0; me.coyote = .09; } }
        if (me.y > gy + 90) { me.bubble = 1; me.blink = .6; combo = 0; me.y = gy + 90; k.add(-30, hx + 10, gy - 40, 'Whoops!'); k.sfx('lose'); k.buzz(45); }
      }
      for (const o of things) {
        if (o.dead || o.got) continue; if (o.k === 'coin') { if (Math.abs(o.x - wx) < 34 && Math.abs(o.y - (me.y - 32)) < 42) { o.got = 1; combo++; k.add(10, hx + 30, me.y - 74); k.burst(o.x - cam, o.y, ['#ffe27a', '#fff'], 6, 120); k.sfx('item'); k.buzz(7); if (combo % 15 === 0) k.add(25, W / 2, gy - 220, `${combo} in a row!`); } else if (o.x < wx - 60 && !o.miss) o.miss = 1; }
        else if (o.k === 'box') { if (me.blink <= 0 && !me.bubble && wx + 17 > o.x + 3 && wx - 17 < o.x + o.w - 3 && me.y > o.y + 13 && me.y - 52 < o.y + o.h) crash(o); else if (!o.past && o.base && o.x + o.w < wx - 20) { o.past = 1; k.add(5); } }
        else if (o.k === 'gift') { if (!o.open && Math.abs(o.x + 23 - wx) < 36 && me.v < 0 && me.y - 60 < o.y + o.h && me.y > o.y + 40) { o.open = .001; me.v = 60; k.add(30, hx, o.y - 16, 'Gift!'); k.burst(o.x + 23 - cam, o.y, COL, 22, 260); k.sfx('chest'); k.buzz(20); k.shake(3, .12); } else if (o.open) o.open += dt; }
      }
      things = things.filter((o) => o.x > cam - 90 && !o.got); pits = pits.filter((p) => p.x + p.w > cam - 40); for (const q of clouds) { q.x -= sp * q.v * dt; if (q.x < -90) q.x = W + 90; }
    },
    draw(c) {
      sky.draw(c, 0, 0); circle(c, 320, 150, 34); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); circle(c, 320, 150, 25); c.fillStyle = '#fff6c0'; c.fill(); for (const q of clouds) cloud(c, q.x, q.y, q.w, '#ffffff');
      const o0 = -(cam * .28) % 520; far.draw(c, o0, 0); far.draw(c, o0 + 520, 0);
      // ground, with holes where the pits are
      const seg = []; let a = cam - 30; for (const p of pits.slice().sort((x, y) => x.x - y.x)) { seg.push([a, p.x]); a = p.x + p.w; } seg.push([a, cam + W + 30]);
      for (const p of pits) { const x = p.x - cam; c.fillStyle = grad(c, gy, k.H, '#2a5a8a', '#1a2a5a'); c.fillRect(x - 2, gy + 6, p.w + 4, k.H - gy); }
      for (const [s, e] of seg) { const x = s - cam, w = e - s; if (w <= 0) continue; c.save(); c.beginPath(); c.rect(x, gy - 4, w, k.H - gy + 8); c.clip(); c.fillStyle = '#c98a4a'; c.fillRect(x, gy, w, k.H - gy); for (let gx = Math.floor(s / 52) * 52; gx < e; gx += 52) for (let r = 0, y = gy + 26; y < k.H; r++, y += 46) { const q = (gx / 52 + r) % 2; rr(c, gx - cam + 3, y + 3, 46, 40, 5); c.fillStyle = q ? '#d89a58' : '#b87a3e'; c.fill(); } c.fillStyle = '#5ac84a'; c.fillRect(x, gy, w, 22); c.fillStyle = '#7ae060'; c.fillRect(x, gy, w, 8); for (let gx = Math.floor(s / 26) * 26; gx < e; gx += 26) { rr(c, gx - cam, gy + 12, 24, 17, 6); c.fillStyle = '#5ac84a'; c.fill(); } c.restore(); c.fillStyle = INK; c.fillRect(x, gy - 2, w, 3.4); c.fillRect(x - 1.5, gy, 3, k.H - gy); c.fillRect(x + w - 1.5, gy, 3, k.H - gy); }
      for (const o of things) { if (o.dead) continue; const x = o.x - cam; if (x > W + 60) continue; if (o.k === 'coin') coin(c, x, o.y + Math.sin(k.t * 4 + o.x * .02) * 2, o.r, k.t * 4 + o.x * .01); else if (o.k === 'box') block(c, x, o.y, o.w, o.h, o.col, o.top); else if (o.k === 'plat') { rr(c, x + 1, o.y, o.w - 2, o.h, 7); ink(c, o.col, 3); c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, x + 6, o.y + 4, o.w - 12, 6, 3); c.fill(); } else gift(c, x, o.y, o.w, o.open || 0, k.t); }
      const run = me.air ? 0 : Math.abs(Math.sin(k.t * 11)) * 6, sq = me.land < 1 ? 1 - .22 * Math.sin(me.land * Math.PI) : 1, st = me.air ? clamp(1 + -me.v / 4200, .9, 1.16) : 1;
      if (!me.bubble) { c.fillStyle = 'rgba(10,20,20,.25)'; c.beginPath(); c.ellipse(hx, gy + 3, 22 * clamp(1 - (gy - me.y) / 400, .4, 1), 5, 0, 0, TAU); c.fill(); }
      if (!(me.blink > 0 && !me.bubble && Math.floor(k.t * 14) % 2)) k.hero.draw(c, hx, me.y + 3 - run, S, { flip: true, rot: me.air ? clamp(me.v / 2600, -.2, .26) : Math.sin(k.t * 11) * .07, sx: (2 - sq) / st, sy: sq * st });
      if (me.bubble) { circle(c, hx, me.y - 28, 46 + Math.sin(k.t * 6) * 2); c.fillStyle = 'rgba(200,240,255,.35)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.stroke(); c.beginPath(); c.arc(hx, me.y - 28, 36, 3.6, 4.5); c.stroke(); }
    },
    down() { me.pressed = true; if (me.bubble) return; if (!me.air || me.coyote > 0) jump(); else me.buffer = .13; }, up() { me.pressed = false; },
    bot: () => { const wx = cam + hx, v = ramp(T.speed, k.far), o = things.find((o) => o.k === 'box' && !o.dead && o.base && o.x + o.w > wx - 10 && o.x - wx < v * .2 + 14) || pits.find((p) => p.x - wx < v * .07 + 10 && p.x + p.w > wx); if (!me.air && o) return [0, 0, true, .16]; const g = things.find((o) => o.k === 'gift' && !o.open && Math.abs(o.x + 23 - wx - v * .16) < 12); return !me.air && g ? [0, 0, true, .1] : null; },
  };
}
function block(c, x, y, w, h, col, top) { rr(c, x + 1, y + 1, w - 2, h - 2, 6); ink(c, col, 3.2); c.fillStyle = 'rgba(0,0,0,.16)'; rr(c, x + 4, y + h - 13, w - 8, 9, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.38)'; rr(c, x + 5, y + 5, w - 10, 7, 3); c.fill(); circle(c, x + w / 2, y + h / 2 + 1, 8); c.fillStyle = light(col, .55); c.fill(); circle(c, x + w / 2, y + h / 2 + 1, 4); c.fillStyle = dark(col, .25); c.fill(); }
function gift(c, x, y, w, open, t) { const b = open && open < .25 ? -Math.sin(open / .25 * Math.PI) * 14 : 0, y1 = y + b + (open ? 0 : Math.sin(t * 3) * 3); rr(c, x, y1, w, w, 8); ink(c, open ? '#b8a890' : '#ff8ac0', 3.4); c.fillStyle = open ? '#d0c2aa' : '#fff2b0'; c.fillRect(x + w / 2 - 5, y1 + 2, 10, w - 4); c.fillRect(x + 2, y1 + w / 2 - 5, w - 4, 10); if (!open) { starPath(c, x + w / 2, y1 + w / 2, 14); ink(c, '#ffd23a', 2.6); } }
function hills(c, H, gy) {
  const hill = (x, w, h, col) => { for (let i = 0; i < 4; i++) { const ww = w * (1 - i * .2), y = gy - h * (i + 1) / 4; rr(c, x - ww / 2, y, ww, h / 4 + 30, 8); c.fillStyle = mixc(col, i); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; rr(c, x - ww / 2 + 4, y + 3, ww - 8, 7, 4); c.fill(); } }, mixc = (col, i) => light(col, i * .07);
  for (const [x, h, i] of [[60, 240, 0], [230, 330, 1], [410, 270, 2]]) for (let r = 0, y = gy - 34; y > gy - h; r++, y -= 34) { rr(c, x - 21, y, 42, 34, 4); c.fillStyle = r % 2 ? '#f4fbff' : light(COL[i], .35); c.fill(); if (r % 2) { circle(c, x, y + 17, 6); c.fillStyle = '#9ad0ee'; c.fill(); } }
  for (const [x, h, i] of [[60, 240, 0], [230, 330, 1], [410, 270, 2]]) { const y = gy - Math.ceil((h - 34) / 34) * 34; poly(c, [[x, y - 4], [x, y - 40], [x + 32, y - 28], [x, y - 17]]); c.fillStyle = light(COL[(i + 1) % 5], .2); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 2, y - 42, 4, 42); }
  hill(-10, 200, 120, '#6ad070'); hill(510, 200, 120, '#6ad070'); hill(150, 170, 84, '#5ac46a'); hill(330, 210, 132, '#5ec86a');
}
export function icon(c) { c.fillStyle = '#7accff'; c.fillRect(0, 0, 64, 64); cloud(c, 48, 14, 28, '#fff'); c.fillStyle = '#5ac84a'; c.fillRect(0, 50, 64, 14); c.fillStyle = INK; c.fillRect(0, 48, 64, 3); block(c, 32, 24, 26, 26, '#ff5a4a'); coin(c, 17, 34, 10, .3); coin(c, 34, 12, 8, .5); }
