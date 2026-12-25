/* =====================================================================
   Uni-mons — THE 3D FLAGS of faction takeovers (js/takeovers.js)
   Settings: `look` in js/takeovers-data.js. Guide: docs/TAKEOVERS.md
   =====================================================================
   makeFlag(kit) builds one flag: a stone step, a pole with a golden ball,
   the waving cloth, a ring and a soft glow in the holder's colour.
   update(p, t) is called every frame with the landmark (see dress() in
   js/takeovers.js: f, colour, shield, ours, busy, guard). When the holder
   changes, the cloth sinks, changes colour and goes up again.
   kit: { textSprite, ringMesh, glowSprite, disposeTree, makeUni, animUni, burst }
   ===================================================================== */
import * as THREE from 'three';
import { TAKEOVERS as T } from './takeovers-data.js?v=20261225.0702';
import { FACTIONS } from './factions-data.js?v=20261225.0702';
import { toonMat, outlineMat, blobShadow } from './models.js?v=20261225.0702';

const C = T.look, NX = 12, NY = 5;
const TEX = new Map(), GEO = {};
const keep = (g) => { g.userData.keep = true; return g; };
const shared = (k, make) => GEO[k] || (GEO[k] = keep(make()));
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };

/* the cloth's picture: the colour, a stripe along the edge and the faction's emblem on a pale disc. One per faction, shared. */
function clothTexture(f, colour) {
  const key = f || 'open'; if (TEX.has(key)) return TEX.get(key);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 162; const x = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.keep = true; TEX.set(key, tex);
  const paint = (img) => {
    x.fillStyle = colour; x.fillRect(0, 0, 256, 162);
    x.fillStyle = f ? (lum(colour) > .6 ? 'rgba(30,26,36,.8)' : 'rgba(255,250,240,.9)') : C.open.trim; x.fillRect(0, 0, 256, 11); x.fillRect(0, 151, 256, 11); x.fillRect(245, 0, 11, 162);
    x.beginPath(); x.arc(122, 81, 56, 0, 7); x.fillStyle = '#fffaf0'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#1e1a24'; x.stroke();
    if (img) x.drawImage(img, 78, 37, 88, 88);
    else if (!f) { x.lineWidth = 13; x.lineCap = 'round'; x.strokeStyle = '#3a3350'; x.beginPath(); x.moveTo(92, 48); x.lineTo(150, 113); x.moveTo(152, 48); x.lineTo(94, 113); x.stroke(); x.lineWidth = 10; x.beginPath(); x.moveTo(84, 97); x.lineTo(112, 122); x.moveTo(160, 97); x.lineTo(132, 122); x.stroke(); }
    tex.needsUpdate = true;
  };
  paint(null);
  const em = f && FACTIONS.lands[f]?.emblem;
  if (em) { const im = new Image(); im.onload = () => paint(im); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="176" height="176"><g stroke="#1e1a24" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${em}</g></svg>`); }
  return tex;
}
function part(geo, colour, ink = .05) { const m = new THREE.Mesh(geo, toonMat({ color: colour })); if (ink) m.add(new THREE.Mesh(geo, outlineMat(ink))); return m; }

export function makeFlag(kit) {
  const root = new THREE.Group(), H = C.pole, [w, h] = C.cloth;
  const step = part(shared('step', () => new THREE.CylinderGeometry(1.7, 2, .5, 8)), '#a9a3b4'); step.position.y = .25;
  const top = part(shared('top', () => new THREE.CylinderGeometry(1.05, 1.25, .45, 8)), '#c9c4d2'); top.position.y = .7;
  const pole = part(shared('pole', () => new THREE.CylinderGeometry(.13, .17, H, 8)), '#8a5a32', .04); pole.position.y = .8 + H / 2;
  const ball = part(shared('ball', () => new THREE.SphereGeometry(.36, 12, 10)), '#ffd24a', .04); ball.position.y = .95 + H;
  // the cloth: hangs from the pole's top on its left edge and waves toward the right
  const geo = new THREE.PlaneGeometry(w, h, NX, NY), pos = geo.attributes.position, mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(geo, mat), edge = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x1e1a24 }));
  // the cloth's outline (its border vertices), so it keeps the game's ink look from both sides
  const rim = []; for (let i = 0; i < NX; i++) rim.push(i, i + 1, NY * (NX + 1) + i, NY * (NX + 1) + i + 1); for (let j = 0; j < NY; j++) rim.push(j * (NX + 1) + NX, (j + 1) * (NX + 1) + NX);
  edge.geometry.setAttribute('position', pos); edge.geometry.setIndex(rim); cloth.add(edge);
  const flag = new THREE.Group(); flag.add(cloth); root.add(blobShadow(2.6), step, top, pole, ball, flag);
  const ring = kit.ringMesh('#ffffff', 3.1, .22), glow = kit.glowSprite('#ffffff', 8); glow.position.y = H - .6; root.add(ring, glow);
  const M = { root, size: 2, pickY: 4, pickR: 5.2, f: undefined, swapAt: -9, up: 1, label: null, tag: '', guard: null, gkey: '' };

  M.wave = (t) => {
    for (let i = 0; i < pos.count; i++) { const gx = i % (NX + 1) / NX, gy = Math.floor(i / (NX + 1)) / NY; pos.setXYZ(i, .12 + gx * w * (1 - .03 * Math.sin(t * 2.2)), -gy * h - gx * .22 + Math.sin(t * 2.4 - gx * 3.4) * .12 * gx, Math.sin(t * 3.6 - gx * 5.2 + gy * .6) * .42 * gx); }
    pos.needsUpdate = true;
  };
  M.update = (p, t, yaw = 0) => {
    const f = p.f || null;
    if (M.f === undefined) { M.f = f; dye(p); } else if (M.f !== f && t - M.swapAt > C.raiseSeconds) { M.swapAt = t; M.to = f; M.dyed = false; }   // a new holder: down, change, up
    const k = (t - M.swapAt) / C.raiseSeconds; if (k < 1) { if (k > .45 && !M.dyed) { M.dyed = true; M.f = M.to; dye(p); } M.up = k < .45 ? 1 - k / .45 : (k - .45) / .55; } else M.up = 1;
    const lift = 1 - Math.pow(1 - M.up, 2); flag.position.y = 1.2 + h + (H - h - .5) * lift; flag.rotation.y = yaw + Math.sin(t * .5 + p.x) * .12;   // the cloth turns so you see it from the side you look from
    M.wave(t + p.x);
    ring.scale.setScalar(p.busy ? 1 + (t * 1.5 % 1) * 1.4 : 1 + Math.sin(t * 1.7 + p.y) * .04); ring.material.opacity = p.busy ? 1 - t * 1.5 % 1 : p.up ? .85 : .5;
    glow.material.opacity = (p.up ? .3 : .12) + Math.sin(t * 2) * .06;
    if (p.busy && t - (M.sparkAt || 0) > .4) { M.sparkAt = t; kit.burst(p, 5, '#ffd84a', 12); }
    dome(p, t); stand(p, t);
    const tag = `${p.busy ? '⚔ ' : p.shield ? '🛡 ' : p.ours ? '★ ' : ''}${p.name}`;
    if (tag !== M.tag) { M.tag = tag; if (M.label) { root.remove(M.label); kit.disposeTree(M.label); } M.label = kit.textSprite(tag, { scale: .8 }); M.label.position.y = H + 2.5; root.add(M.label); }
  };
  function dye(p) { mat.map = clothTexture(M.f, p.colour); mat.needsUpdate = true; ring.material.color.set(p.colour); glow.material.color.set(p.colour); }
  /* the shield after a takeover: a clear bubble */
  function dome(p, t) {
    if (!p.shield) { if (M.dome) { root.remove(M.dome); kit.disposeTree(M.dome); M.dome = null; } return; }
    if (!M.dome) { M.dome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.shield, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide })); M.dome.scale.y = 1.5; root.add(M.dome); }
    M.dome.material.opacity = .17 + Math.sin(t * 2.2) * .05;
  }
  /* the guard under the flag (only when you're close, so far flags cost next to nothing) */
  function stand(p, t) {
    const key = p.guard ? p.guard.sid + (p.guard.shiny ? '*' : '') : '';
    if (key !== M.gkey) { M.gkey = key; if (M.guard) { root.remove(M.guard.root); kit.disposeTree(M.guard.root); M.guard = null; } if (key) { M.guard = kit.makeUni(p.guard.sid, p.guard.shiny, C.guardSize); M.guard.root.position.set(1.6, 0, 2.9); root.add(M.guard.root); } }
    if (M.guard) { M.guard.hop = 0; kit.animUni(M.guard); M.guard.root.position.y = 0; M.guard.root.rotation.y = yawTo; }
  }
  let yawTo = 0; M.face = (a) => { yawTo = a; };
  return M;
}
export const _test = { clothTexture, TEX };
