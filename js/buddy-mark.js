/* Uni-mons: what your buddy shows on the map (settings: BUDDY.map in js/buddy-data.js, guide: docs/BUDDY.md).
   A bubble with a present floats over it while it has something for you, and a Forever friend leaves little
   golden hearts behind as it follows you. js/scenes.js calls buddyMark once a frame. */
import * as THREE from 'three';
const M = () => (typeof BUDDY !== 'undefined' && BUDDY.on !== false && BUDDY.map) || null;
/* how close a tap has to be to your buddy (map units of the 3D view); 0: tapping it does nothing */
export const buddyReach = () => M()?.tapReach || 0;
let GIFT = null, HEART = null;
function texture(draw) { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; return t; }
const giftTex = () => GIFT || (GIFT = texture((x) => {
  x.lineWidth = 6; x.strokeStyle = '#1e1a24'; x.lineJoin = 'round'; x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(64, 54, 46, .62 * Math.PI, 2.38 * Math.PI); x.lineTo(64, 122); x.closePath(); x.fill(); x.stroke();
  const box = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); x.lineWidth = 4; x.strokeRect(a, b, w, h); }; box('#ff7ab8', 41, 48, 46, 32); box('#ff9acb', 37, 38, 54, 13); x.fillStyle = '#ffe14a'; x.fillRect(59, 40, 10, 39);
  x.lineWidth = 5; x.strokeStyle = '#1e1a24'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(64 + s * 10, 30, 10, 6.5, s * .5, 0, 7); x.fill(); x.stroke(); }
}));
const heartTex = () => HEART || (HEART = texture((x) => { x.translate(64, 60); x.scale(4.4, 4.4); x.beginPath(); x.moveTo(0, 10); x.bezierCurveTo(-16, 0, -9, -11, 0, -5); x.bezierCurveTo(9, -11, 16, 0, 0, 10); x.fillStyle = BUDDY.room?.heartGold || '#ffc93a'; x.fill(); x.lineWidth = 1.6; x.strokeStyle = '#1e1a24'; x.stroke(); }));
const sprite = (map) => new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));

/* view: the map (js/scenes.js WorldView); Bd: the buddy's model there; b: { mark, golden } from js/buddy.js; t: seconds */
export function buddyMark(view, Bd, b, t, moving) {
  const S = M(); if (!S) return; let g = Bd.gift;
  if (b.mark && !g) { g = Bd.gift = sprite(giftTex()); g.center.set(.5, 0); g.renderOrder = 30; Bd.root.add(g); } if (g) { g.visible = !!b.mark; const k = 1.75 + Math.sin(t * 4) * .06; g.scale.set(k, k, 1); g.position.set(0, 2.15 * (Bd.size || 1) * .8 + .25 + Math.abs(Math.sin(t * 2.6)) * .3, 0); }
  let P = view.buddyTrail; if (!P) { if (!b.golden) return; P = view.buddyTrail = Array.from({ length: 6 }, () => { const s = sprite(heartTex()); s.visible = false; s.userData.t = 9; s.renderOrder = 12; view.scene.add(s); return s; }); P.at = 0; P.last = t; }
  const dt = Math.min(.1, Math.max(0, t - P.last)); P.last = t; for (const s of P) { if (!s.visible) continue; const u = (s.userData.t += dt) / 1.5; if (u >= 1) { s.visible = false; continue; } s.position.y += dt * .8; const k = .62 * Math.min(1, u * 6) * (1 - u * .4); s.scale.set(k, k, 1); s.material.opacity = 1 - u * u; }
  if (b.golden && moving && S.trailEvery > 0 && t - P.at > S.trailEvery) { const s = P.find((x) => !x.visible); if (s) { P.at = t; s.visible = true; s.userData.t = 0; s.position.copy(Bd.root.position); s.position.y = .7; s.position.x += (Math.random() - .5) * .6; } }
}
