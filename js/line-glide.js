/* Line Mode minigame: CLOUD GLIDE (Isle of Berk). Your Uni flies a glider over the sea: slide a thumb to steer, grab fish,
   fly through wind rings, keep out of the storm clouds.
   Settings: LINE.games "glide" in js/line-data.js. How minigames work: docs/LINE-MODE.md.
   tune: speed      how fast the world comes at you (start, end)     fishEvery   seconds between two fish (start, end)
         stormEvery seconds between two storm clouds (start, end)    ring        seconds between two wind rings
         magnet     how near a fish has to be */
import { W, INK, TAU, clamp, lerp, rand, pick, ease, ramp, light, dark, rr, ink, circle, poly, cloud, text, grad, layer } from './line-kit.js?v=20261225.0616';

export function create(k) {
  const T = k.tune, hy = k.H * .66, me = { x: W / 2, to: W / 2, v: 0, blink: 0, boost: 0 }; let things = [], fishT = .2, stormT = 2.6, ringT = T.ring * .6, scroll = 0, streak = 0, path = { x: W / 2, amp: 70, f: 1.6, p: 0, n: 0 }, trail = [];
  const sea = layer(k.px, W, 420, (c) => { c.fillStyle = grad(c, 0, 420, '#2a8fb8', '#2a8fb8'); c.fillRect(0, 0, W, 420); for (let i = 0; i < 46; i++) { const x = (i * 83) % W, y = (i * 59 + 13) % 400 + 8, w = 12 + i * 7 % 16; c.strokeStyle = i % 3 ? 'rgba(255,255,255,.28)' : 'rgba(10,60,110,.28)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w / 2, y - 6, x, y); c.quadraticCurveTo(x + w / 2, y + 6, x + w, y); c.stroke(); } });
  const isle = [0, 1, 2].map((n) => layer(k.px, 190, 170, (c) => island(c, n))); const isles = [{ n: 0, x: 40, y: 80 }, { n: 1, x: 330, y: 380 }, { n: 2, x: 60, y: 690 }];
  const puffs = Array.from({ length: 5 }, (_, i) => ({ x: i % 2 ? rand(-10, 30) : rand(W - 30, W + 10), y: i * k.H / 4, w: rand(110, 170), v: rand(1.15, 1.45) }));
  const gone = (n, word) => { streak = 0; };
  return {
    step(dt) {
      const sp = ramp(T.speed, k.far) * (1 + me.boost * .5); scroll += sp * dt; if (me.boost > 0) me.boost = Math.max(0, me.boost - dt * .7); if (me.blink > 0) me.blink -= dt;
      const was = me.x; me.x += (me.to - me.x) * Math.min(1, dt * 13); me.v = lerp(me.v, (me.x - was) / Math.max(dt, .001), .2);
      if ((fishT -= dt * (1 + me.boost)) <= 0) { fishT = ramp(T.fishEvery, k.far); if (path.n-- <= 0) path = { x: rand(110, W - 110), amp: rand(25, 85), f: rand(1.1, 2.4), p: rand(0, 6), n: Math.floor(rand(6, 13)) }; path.p += fishT * path.f * 2; things.push({ k: 'fish', x: clamp(path.x + Math.sin(path.p) * path.amp, 34, W - 34), y: -40, r: 17, gold: Math.random() < .07, p: rand(0, 6) }); }
      if ((stormT -= dt) <= 0) { stormT = ramp(T.stormEvery, k.far) * rand(.8, 1.2); const lane = clamp(path.x + Math.sin(path.p) * path.amp, 34, W - 34), x = Math.random() < .45 ? me.x + rand(-20, 20) : Math.random() < .6 ? (lane > W / 2 ? rand(50, lane - 95) : rand(lane + 95, W - 50)) : rand(50, W - 50); things.push({ k: 'storm', x: clamp(x, 44, W - 44), y: -70, r: 33, w: rand(92, 112), drift: k.far > .45 ? rand(-26, 26) : 0, p: rand(0, 6) }); }
      if ((ringT -= dt) <= 0) { ringT = T.ring; things.push({ k: 'ring', x: rand(80, W - 80), y: -60, r: 44 }); }
      for (const o of things) {
        o.y += sp * dt; if (o.drift) o.x = clamp(o.x + o.drift * dt, 40, W - 40); if (o.got) { o.got += dt; continue; }
        const dx = o.x - me.x, dy = o.y - (hy - 14), d = Math.hypot(dx, dy);
        if (o.k === 'fish') { if (d < T.magnet + 34) { o.x -= dx * Math.min(1, dt * 12); o.y -= dy * Math.min(1, dt * 9); } if (d < 34) { o.got = .001; streak++; k.add(o.gold ? 30 : 5, o.x, o.y - 26); k.burst(o.x, o.y, o.gold ? ['#ffe27a', '#fff'] : ['#d8f4ff', '#8ad8f0', '#fff'], o.gold ? 14 : 6, 130); k.sfx(o.gold ? 'item' : 'tap'); k.buzz(8); if (streak % 10 === 0) k.add(20, W / 2, hy - 120, `${streak} in a row!`); } else if (!o.past && o.y > hy + 46) { o.past = 1; streak = 0; } }
        else if (o.k === 'storm') { if (me.blink <= 0 && Math.abs(dx) < o.w * .36 + 13 && Math.abs(dy) < 36) { me.blink = 1.4; streak = 0; k.add(-40, me.x, hy - 60, 'Zap!'); k.shake(9, .3); k.flash('#fff6b0'); k.sfx('hit'); k.buzz(60); k.burst(me.x, hy - 20, ['#ffe14a', '#fff', '#8ad8f0'], 16, 230); } }
        else if (Math.abs(dy) < 22 && Math.abs(dx) < 46) { o.got = .001; me.boost = 1; k.add(30, o.x, o.y - 40, 'Whoosh!'); k.burst(o.x, o.y, ['#fff', '#bff4e8', '#ffe9a0'], 22, 260); k.sfx('levelUp'); k.buzz(20); }
      }
      things = things.filter((o) => o.y < k.H + 80 && !(o.got > .3)); trail.unshift([me.x, me.v]); if (trail.length > 16) trail.pop();
      for (const p of puffs) { p.y += sp * p.v * dt; if (p.y > k.H + 60) { p.y = -70; p.w = rand(110, 170); } } for (const i of isles) { i.y += sp * .45 * dt; if (i.y > k.H + 10) { i.y = -200 - rand(0, 120); i.x = Math.random() < .5 ? rand(-30, 60) : rand(W - 160, W - 80); i.n = Math.floor(rand(0, 3)); } }
    },
    draw(c) {
      const o0 = (scroll * .3) % 420; for (let y = o0 - 420; y < k.H; y += 420) sea.draw(c, 0, y); for (const i of isles) isle[i.n].draw(c, i.x, i.y);
      c.fillStyle = grad(c, 0, k.H * .35, 'rgba(232,246,255,.55)', 'rgba(232,246,255,0)'); c.fillRect(0, 0, W, k.H * .35);
      for (const p of puffs) { c.globalAlpha = .18; cloud(c, p.x + 18, p.y + 46, p.w, '#0a3a5a'); c.globalAlpha = 1; }
      // the shadow on the water, then rings, fish and storms
      c.fillStyle = 'rgba(8,40,70,.22)'; c.beginPath(); c.ellipse(me.x + 26, hy + 70, 40, 14, 0, 0, TAU); c.fill();
      for (const o of things) if (o.k === 'ring') ring(c, o, k.t, 0); for (const o of things) if (o.k === 'fish') fish(c, o, k.t);
      // wind lines behind the glider
      c.lineCap = 'round'; for (const s of [-1, 1]) { c.strokeStyle = `rgba(255,255,255,${.35 + me.boost * .5})`; c.lineWidth = 3 + me.boost * 4; c.beginPath(); trail.forEach(([x], i) => c[i ? 'lineTo' : 'moveTo'](x + s * (54 - i * 1.6), hy - 34 + i * 9)); c.stroke(); }
      if (!(me.blink > 0 && Math.floor(k.t * 14) % 2)) glider(c, me.x, hy, clamp(me.v / 900, -.42, .42), k);
      for (const o of things) if (o.k === 'ring') ring(c, o, k.t, 1); for (const o of things) if (o.k === 'storm') storm(c, o, k.t);
      for (const p of puffs) { c.globalAlpha = .82; cloud(c, p.x, p.y, p.w, '#ffffff'); c.globalAlpha = 1; }
      if (me.boost > .05) { c.globalAlpha = me.boost * .6; c.strokeStyle = '#fff'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = (i * 53 + 20) % W, y = (k.t * 1500 + i * 190) % (k.H + 200) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 80); c.stroke(); } c.globalAlpha = 1; }
    },
    down(x) { me.to = clamp(x, 34, W - 34); }, move(x) { me.to = clamp(x, 34, W - 34); },
    bot: () => { const s = things.filter((o) => o.k === 'storm' && o.y < hy + 40 && o.y > hy - 230).find((o) => Math.abs(o.x - me.x) < o.w * .36 + 34); if (s) return [s.x > me.x ? s.x - s.w * .36 - 60 : s.x + s.w * .36 + 60, 0]; const f = things.filter((o) => o.k !== 'storm' && !o.got && o.y < hy - 10).sort((a, b) => b.y - a.y)[0]; return f ? [f.x, 0] : null; },
  };
}
function glider(c, x, y, a, k) {
  c.save(); c.translate(x, y); c.rotate(a); const s = Math.sin(k.t * 3) * 2; c.translate(0, s);
  // the sail: a striped delta wing
  const P = [[0, -86], [66, -26], [30, -34], [0, -22], [-30, -34], [-66, -26]]; c.beginPath(); c.moveTo(0, -88); c.quadraticCurveTo(44, -68, 70, -24); c.quadraticCurveTo(48, -36, 32, -28); c.quadraticCurveTo(16, -34, 0, -22); c.quadraticCurveTo(-16, -34, -32, -28); c.quadraticCurveTo(-48, -36, -70, -24); c.quadraticCurveTo(-44, -68, 0, -88); c.closePath(); c.save(); c.clip();
  c.fillStyle = '#f6ecd2'; c.fillRect(-80, -100, 160, 90); c.fillStyle = '#d8432e'; for (const i of [-2, 0, 2]) { c.beginPath(); c.moveTo(0, -92); c.lineTo(i * 17 - 9, -10); c.lineTo(i * 17 + 9, -10); c.closePath(); c.fill(); } c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-80, -100, 80, 90); c.restore();
  c.beginPath(); c.moveTo(0, -88); c.quadraticCurveTo(44, -68, 70, -24); c.quadraticCurveTo(48, -36, 32, -28); c.quadraticCurveTo(16, -34, 0, -22); c.quadraticCurveTo(-16, -34, -32, -28); c.quadraticCurveTo(-48, -36, -70, -24); c.quadraticCurveTo(-44, -68, 0, -88); c.closePath(); ink(c, null, 3.4);
  c.strokeStyle = '#7a4a24'; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, -30); c.lineTo(-20, 6); c.lineTo(20, 6); c.lineTo(34, -30); c.stroke(); circle(c, 0, -62, 8); ink(c, '#ffd23a', 2.6);
  k.hero.draw(c, 0, 44, 74, { rot: -a * .5 }); c.restore();
}
function fish(c, o, t) {
  const g = o.got ? 1 - o.got / .3 : 1, w = Math.sin(t * 9 + o.p); c.save(); c.translate(o.x, o.y); c.scale(g, g); c.rotate(-.5 + w * .12); const col = o.gold ? '#ffd23a' : '#7ad0e8';
  poly(c, [[14, 0], [27, -9 + w * 3], [24, 0], [27, 9 + w * 3]]); ink(c, dark(col, .12), 2.6); c.beginPath(); c.ellipse(0, 0, 18, 10.5, 0, 0, TAU); ink(c, col, 2.8); c.beginPath(); c.ellipse(-2, 4, 12, 4.5, 0, 0, TAU); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
  c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(6, -17, 11, -8); c.closePath(); ink(c, dark(col, .12), 2.2); circle(c, -9, -2, 3.2); c.fillStyle = '#fff'; c.fill(); circle(c, -9.6, -2, 1.9); c.fillStyle = INK; c.fill(); c.restore();
}
function storm(c, o, t) {
  const y = o.y + Math.sin(t * 3 + o.p) * 4, z = Math.sin(t * 5 + o.p) > .72; if (z || Math.sin(t * 5 + o.p) < -.8) { c.save(); c.translate(o.x + (z ? -14 : 16), y + 16); poly(c, [[-5, 0], [7, 0], [1, 12], [10, 12], [-6, 36], [-1, 18], [-10, 18]]); ink(c, '#ffe14a', 2.6); c.restore(); }
  cloud(c, o.x, y, o.w * 1.14, '#4a5474', 3.4); c.save(); c.globalAlpha = .5; cloud(c, o.x - 5, y - 6, o.w * .8, '#69749a'); c.restore();
  c.fillStyle = '#fff'; for (const s of [-1, 1]) { circle(c, o.x + s * 14, y + 2, 6.4); c.fill(); } c.fillStyle = INK; for (const s of [-1, 1]) { circle(c, o.x + s * 12.6, y + 3.5, 3); c.fill(); c.save(); c.translate(o.x + s * 14, y - 6); c.rotate(s * -.42); c.fillRect(-9, -2.2, 18, 4.4); c.restore(); } c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(o.x, y + 17, 5, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
}
function ring(c, o, t, front) {
  const g = o.got ? 1 + o.got * 2.4 : 1; c.save(); c.translate(o.x, o.y); c.scale(g, g * .42); c.globalAlpha = o.got ? 1 - o.got / .3 : 1; for (const [w, col] of [[15, INK], [9.5, '#bff4e8'], [3.4, '#ffffff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, o.r, front ? 0 : Math.PI, front ? Math.PI : TAU); c.stroke(); } c.restore();
}
function island(c, n) {
  const g = ['#6ab04a', '#7abf58', '#5a9e52'][n]; c.translate(95, 85); const blob = (r, q, dy = 0) => { c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, d = r * (1 + .16 * Math.sin(a * 3 + n * 2) + .07 * Math.sin(a * 5 + n)); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d * q + dy); } c.closePath(); };
  c.globalAlpha = .4; blob(80, .8, 8); c.fillStyle = '#9ae0e8'; c.fill(); c.globalAlpha = 1; blob(64, .74, 12); ink(c, '#8a7a68', 3); blob(64, .74); ink(c, g, 3); blob(42, .7, -4); c.fillStyle = light(g, .18); c.fill();
  for (let i = 0; i < 5; i++) { const a = i * 2.4 + n, x = Math.cos(a) * 34, y = Math.sin(a) * 22 - 4; poly(c, [[x - 9, y + 6], [x, y - 17], [x + 9, y + 6]]); ink(c, i % 2 ? '#2f7a4a' : '#3a8a52', 2.4); }
  if (n !== 1) { rr(c, -13, -6, 26, 14, 2); ink(c, '#9a6a3a', 2.6); poly(c, [[-18, -5], [0, -20], [18, -5]]); ink(c, '#d8432e', 2.6); } else { c.beginPath(); c.moveTo(-20, 62); c.quadraticCurveTo(0, 74, 20, 62); c.lineTo(15, 70); c.quadraticCurveTo(0, 78, -15, 70); c.closePath(); ink(c, '#8a5a30', 2.4); poly(c, [[-9, 62], [-9, 44], [11, 46], [9, 62]]); ink(c, '#f6ecd2', 2.2); }
}
export function icon(c) { c.fillStyle = '#4ab0d8'; c.fillRect(0, 0, 64, 64); cloud(c, 14, 52, 50, '#fff'); cloud(c, 58, 18, 36, '#ffffff'); c.save(); c.translate(32, 48); c.scale(.42, .42); c.rotate(-.18); c.beginPath(); c.moveTo(0, -88); c.quadraticCurveTo(44, -68, 70, -24); c.quadraticCurveTo(48, -36, 32, -28); c.quadraticCurveTo(16, -34, 0, -22); c.quadraticCurveTo(-16, -34, -32, -28); c.quadraticCurveTo(-48, -36, -70, -24); c.quadraticCurveTo(-44, -68, 0, -88); c.closePath(); ink(c, '#e0472f', 8); poly(c, [[0, -84], [-9, -26], [9, -26]]); c.fillStyle = '#f6ecd2'; c.fill(); c.restore(); fish(c, { x: 34, y: 46, p: 0 }, 0); }
