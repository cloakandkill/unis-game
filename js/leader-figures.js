/* =====================================================================
   EPIC — leader figures that aren't explorers (a turtle king, a star
   pirate octopus). Built from simple shapes, coloured from data.
   =====================================================================
   A leader in LEADERS (js/data.js) normally floats above their landmark
   as a big explorer in their outfit ("look"). Give them a "figure"
   instead and they are drawn by this file:
     figure: { kind: "turtle", ...colours }   King Brows
     figure: { kind: "octopus", ...colours }  Commodore Comet
   Every colour has a default below, so only list the ones you change.
   To add a new kind: write a function like turtle(F) that returns
   { root, tick(t) } about 6 units tall with its feet at y = 0, and add
   it to KINDS at the bottom.
   ===================================================================== */
import * as THREE from 'three';
import { toonMat, outlineMat } from './models.js?v=20261223.2345';

const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
/* a toon-shaded part with an ink outline */
function part(geo, colour, ink = .035, extra = {}) {
  const m = new THREE.Mesh(geo, toonMat({ color: colour, ...extra }));
  if (ink) m.add(new THREE.Mesh(geo, outlineMat(ink)));
  return m;
}
/* a part that glows (ignores light) */
const glowPart = (geo, colour) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour }));
/* a five-pointed star shape, extruded */
function starGeo(r = .3, depth = .08, inner = .45) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * inner : r; (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * rr, Math.sin(a) * rr); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1 }); g.center(); return g;
}
/* a seeded random, so a figure looks the same every time */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* a rounded fluffy tuft from a few spheres (eyebrows, beards) */
function tuft(colour, n, len, r, droop, R) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), b = part(sph(r * (1 - k * .35) * (.9 + R() * .2), 14, 10), colour, .025);
    b.position.set(k * len, -k * k * droop + (R() - .5) * r * .4, (R() - .5) * r * .3); g.add(b);
  }
  return g;
}

/* ------------------------------------------------------------------ turtle
   King Brows: a kind old sea turtle standing upright, with huge fluffy
   white eyebrows, a small round-tipped gold crown, a royal cape, and an
   ancient stone shell: weathered, chipped and mossy, with glowing gold
   cracks and worn gold carvings. No spikes, horns or claws on purpose. */
const TURTLE = {
  skin: '#7fc4a8', belly: '#f2e2b0', shell: '#4a4640', shellDark: '#34312c', moss: '#6f8f3c',
  cracks: '#ffcc3a', carvings: '#b89640', brows: '#ffffff', crown: '#ffd24a', gems: '#5ad0ff',
  cape: '#5a3a8a', capeTrim: '#ffd24a', eyes: '#1e1a24', cheeks: '#ff9a9a', staff: '#8a5a32',
};
function turtle(F0) {
  const F = { ...TURTLE, ...F0 }, R = rng(7), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // legs and feet: short, round and sturdy
  for (const s of [-1, 1]) {
    const leg = part(new THREE.CapsuleGeometry(.38, .35, 6, 12), F.skin); leg.position.set(s * .55, .6, 0); body.add(leg);
    const foot = part(sph(.45), F.skin); foot.scale.set(1, .55, 1.25); foot.position.set(s * .58, .22, .12); body.add(foot);
  }
  // round body with a cream belly plate
  const torso = part(sph(1.25, 26, 18), F.skin); torso.scale.set(1, 1.15, .9); torso.position.y = 2.1; body.add(torso);
  const plate = part(sph(1.05, 24, 16), F.belly, .025); plate.scale.set(.85, 1.05, .45); plate.position.set(0, 2.05, .72); body.add(plate);
  for (const y of [1.55, 2.05, 2.55]) { const line = part(new THREE.TorusGeometry(.62 - Math.abs(y - 2.05) * .35, .025, 6, 24, Math.PI), '#d8c48a', 0); line.rotation.z = Math.PI; line.position.set(0, y + .12, 1.05 - Math.abs(y - 2.05) * .25); line.scale.set(1, .35, 1); body.add(line); }
  // the shell: chipped stone (rough, flat-shaded), moss on top, gold cracks and carvings
  const shell = new THREE.Group(); shell.position.set(0, 2.25, -.55); body.add(shell);
  const sg = new THREE.IcosahedronGeometry(1.55, 2), pos = sg.attributes.position;
  const bump = new Map();   // the same corner gets the same chip, so the stone has no gaps
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i), key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!bump.has(key)) bump.set(key, 1 + (R() - .5) * .1 - (R() < .1 ? .08 : 0));
    v.multiplyScalar(bump.get(key)); pos.setXYZ(i, v.x, v.y, v.z);
  }
  sg.computeVertexNormals();
  // a point on the back of the shell: (u, v) from -1 to 1 across it, lifted a little off the stone
  const onBack = (u, v, lift = 1.06) => { const x = u * .8, y = v * .8, z = -Math.sqrt(Math.max(0, 1 - x * x - y * y)); return new THREE.Vector3(x * 1.55 * 1.05 * lift, y * 1.55 * 1.2 * lift, z * 1.55 * .8 * lift); };
  const stone = part(sg, F.shell, .05, { flatShading: true }); stone.scale.set(1.05, 1.2, .8); shell.add(stone);
  const rim = part(new THREE.TorusGeometry(1.48, .16, 8, 28), F.shellDark, .03, { flatShading: true }); rim.scale.set(1.08, 1.22, 1); rim.position.z = .25; shell.add(rim);
  const band = part(new THREE.TorusGeometry(1.5, .055, 6, 40), F.carvings, 0); band.scale.set(1.08, 1.22, 1); band.position.z = .38; shell.add(band);   // worn gold band
  for (let i = 0; i < 7; i++) {   // moss patches, mostly on top
    const at = onBack((R() - .5) * 1.4, .55 + R() * .4, 1.0), m = part(sph(.22 + R() * .16, 9, 7), F.moss, .02, { flatShading: true });
    m.position.copy(at); m.lookAt(at.clone().multiplyScalar(2)); m.scale.set(1, 1, .3); shell.add(m);
  }
  // glowing gold cracks: jagged lines that split and branch over the back of the shell
  const crackMat = new THREE.MeshBasicMaterial({ color: F.cracks });
  const crack = (u, v, dir, steps, w) => {
    const pts = [onBack(u, v)];
    for (let k = 0; k < steps; k++) {
      dir += (k % 2 ? 1 : -1) * (.4 + R() * .6); u += Math.cos(dir) * .16; v += Math.sin(dir) * .16;
      if (u * u + v * v > .95) break;
      pts.push(onBack(u, v));
      if (k === 2 && w > .03 && R() < .7) crack(u, v, dir + (R() < .5 ? 1.2 : -1.2), 3, w * .6);   // a smaller branch
    }
    for (let k = 1; k < pts.length; k++) shell.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pts[k - 1], pts[k]), 1, w * (1 - k / (pts.length + 1) * .5), 5), crackMat));
  };
  for (let c = 0; c < 5; c++) { const a = c / 5 * Math.PI * 2 + R() * .5; crack(Math.cos(a) * .15, Math.sin(a) * .15 + .1, a, 6, .05); }
  // carved gold circles (old runes, worn smooth) on the shell's back, each with a glowing heart
  for (const [u, v] of [[0, .5], [-.55, -.35], [.55, -.35]]) {
    const at = onBack(u, v, 1.02), rune = part(new THREE.TorusGeometry(.24, .04, 6, 20), F.carvings, 0); rune.position.copy(at); rune.lookAt(at.clone().multiplyScalar(2)); shell.add(rune);
    const dot = glowPart(sph(.07, 8, 6), F.cracks); dot.position.copy(at); shell.add(dot);
  }
  // royal sash across the belly, with a gold medal
  const sash = part(new THREE.TorusGeometry(1.28, .13, 8, 30, Math.PI * .9), F.cape, .025); sash.scale.set(1, 1.15, .78); sash.rotation.set(0, 0, -2.25); sash.position.set(0, 2.15, .3); body.add(sash);
  const medal = part(new THREE.CylinderGeometry(.18, .18, .06, 16), F.capeTrim, .02); medal.rotation.x = Math.PI / 2; medal.position.set(.45, 2.5, 1.0); body.add(medal);
  const collar = part(new THREE.TorusGeometry(.78, .14, 8, 26), F.capeTrim); collar.rotation.x = Math.PI / 2; collar.position.y = 3.35; body.add(collar);
  // flipper arms (one waves hello)
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 1.15, 2.85, .1);
    const fl = part(new THREE.CapsuleGeometry(.24, .85, 6, 10), F.skin); fl.scale.set(1.5, 1, .55); fl.position.y = -.55; pivot.add(fl);
    pivot.rotation.z = s * .55; body.add(pivot); arms.push(pivot);
  }
  // staff in the right flipper, with a glowing gold orb
  const staffG = new THREE.Group(); staffG.position.set(0, -1.05, .2); staffG.rotation.z = .55; arms[0].add(staffG);
  const staff = part(new THREE.CylinderGeometry(.07, .08, 4.2, 8), F.staff); staff.position.y = .4; staffG.add(staff);
  const orb = glowPart(sph(.24, 14, 10), F.cracks); orb.position.y = 2.6; staffG.add(orb);
  const cradle = part(new THREE.TorusGeometry(.26, .04, 6, 16), F.carvings, .015); cradle.position.y = 2.55; cradle.rotation.x = Math.PI / 2; staffG.add(cradle);
  // head: round and smooth, big kind eyes, rosy cheeks, a smile
  const head = new THREE.Group(); head.position.set(0, 4.05, .35); body.add(head);
  const neck = part(new THREE.CylinderGeometry(.45, .55, .6, 14), F.skin); neck.position.set(0, -.55, -.15); head.add(neck);
  const skull = part(sph(.85, 26, 18), F.skin); skull.scale.set(1.05, .95, 1); head.add(skull);
  const snout = part(sph(.5, 18, 12), F.skin); snout.scale.set(1.1, .7, .8); snout.position.set(0, -.25, .62); head.add(snout);
  for (const s of [-1, 1]) {
    const eye = part(sph(.17, 14, 10), F.eyes, .02); eye.scale.set(1, 1.25, .6); eye.position.set(s * .33, .1, .74); head.add(eye);
    const hi = glowPart(sph(.055, 8, 6), '#ffffff'); hi.position.set(s * .33 + .05, .17, .84); head.add(hi);
    const cheek = new THREE.Mesh(sph(.13, 10, 8), toonMat({ color: F.cheeks, transparent: true, opacity: .7 })); cheek.scale.set(1.3, .7, .4); cheek.position.set(s * .58, -.22, .64); head.add(cheek);
  }
  const smile = part(new THREE.TorusGeometry(.2, .035, 6, 16, Math.PI), F.eyes, 0); smile.rotation.z = Math.PI; smile.position.set(0, -.3, 1.0); head.add(smile);
  // the famous eyebrows: huge, white and fluffy, sweeping out past the head
  const brows = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Group(), b1 = tuft(F.brows, 7, 1.35, .22, .55, R), b2 = tuft(F.brows, 6, 1.1, .17, .45, R); b2.position.set(.05, .14, -.08); b.add(b1, b2); b.position.set(s * .18, .42, .7); b.scale.x = s; b.rotation.y = s * -.35; head.add(b); brows.push(b);
  }
  // a small round-tipped gold crown (balls on the tips, no points)
  const crown = new THREE.Group(); crown.position.set(0, .78, -.05); crown.rotation.x = -.12; head.add(crown);
  crown.add(part(new THREE.CylinderGeometry(.42, .46, .32, 20, 1, true), F.crown, .025, { side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, t = part(sph(.09, 10, 8), F.crown, .02); t.position.set(Math.sin(a) * .42, .26, Math.cos(a) * .42); crown.add(t); }
  const gem = glowPart(sph(.08, 10, 8), F.gems); gem.position.set(0, 0, .45); crown.add(gem);
  return {
    root,
    tick(t) {   // a friendly wave, a gentle sway, eyebrows that bounce
      arms[1].rotation.z = .55 + (1.9 + Math.sin(t * 5) * .35) * (Math.sin(t * .6) > .2 ? 1 : 0);
      body.rotation.z = Math.sin(t * 1.1) * .04;
      for (const [i, b] of brows.entries()) b.position.y = .42 + Math.max(0, Math.sin(t * 2.3 + i * .4)) * .06;
      orb.scale.setScalar(1 + Math.sin(t * 3) * .12);
    },
  };
}

/* ----------------------------------------------------------------- octopus
   Commodore Comet: a star pirate octopus with a tricorn hat, an eye
   patch, glowing star spots, and a cutlass in every one of eight arms. */
const OCTOPUS = {
  body: '#3e45a8', belly: '#8a92e8', spots: '#ffe680', hat: '#1e1a2a', hatTrim: '#ffd24a', star: '#ffd24a',
  feather: '#9ad8ff', eyes: '#1e1a24', patch: '#1e1a24', blade: '#e8eef6', guard: '#ffd24a', grip: '#6a3a22', cheeks: '#ff8ac8',
};
function octopus(F0) {
  const F = { ...OCTOPUS, ...F0 }, R = rng(11), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the head (an octopus's mantle): big, round, speckled with glowing stars
  const head = new THREE.Group(); head.position.y = 3.7; body.add(head);
  const mantle = part(sph(1.45, 28, 20), F.body, .05); mantle.scale.set(1, 1.15, .95); head.add(mantle);
  for (let i = 0; i < 14; i++) {
    const th = R() * Math.PI * 2, ph = .35 + R() * 1.3, s = glowPart(i % 3 ? sph(.06, 6, 5) : starGeo(.12, .03), F.spots);
    s.position.set(Math.cos(th) * Math.sin(ph) * 1.47, Math.cos(ph) * 1.68, Math.sin(th) * Math.sin(ph) * 1.4);
    s.lookAt(s.position.clone().multiplyScalar(2)); if (s.position.z > .9 && Math.abs(s.position.y) < .5) continue; head.add(s);
  }
  // face: one big friendly eye with a star in it, an eye patch, a grin
  const eye = part(sph(.33, 18, 14), '#ffffff', .03); eye.scale.set(1, 1.15, .5); eye.position.set(-.48, -.25, 1.22); head.add(eye);
  const pupil = part(sph(.17, 14, 10), F.eyes, 0); pupil.scale.set(1, 1.2, .5); pupil.position.set(-.45, -.25, 1.36); head.add(pupil);
  const twinkle = glowPart(starGeo(.08, .02), F.spots); twinkle.position.set(-.42, -.2, 1.43); head.add(twinkle);
  const patch = part(sph(.33, 14, 10), F.patch, .02); patch.scale.set(1.15, .85, .3); patch.position.set(.48, -.22, 1.24); head.add(patch);
  const strap = part(new THREE.TorusGeometry(1.43, .04, 6, 40), F.patch, 0); strap.rotation.set(Math.PI / 2 - .25, -.35, .55); strap.position.set(0, -.05, 0); strap.scale.set(1, .95, 1); head.add(strap);
  const grin = part(new THREE.TorusGeometry(.32, .045, 6, 18, Math.PI), F.eyes, 0); grin.rotation.z = Math.PI; grin.position.set(0, -.78, 1.08); grin.rotation.x = -.3; head.add(grin);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(sph(.14, 10, 8), toonMat({ color: F.cheeks, transparent: true, opacity: .6 })); c.scale.set(1.3, .7, .4); c.position.set(s * .85, -.6, 1.0); head.add(c); }
  // tricorn hat: a crown with three upturned brim flaps, gold trim, a star and a plume
  const hat = new THREE.Group(); hat.position.set(0, 1.45, -.05); hat.rotation.x = -.1; head.add(hat);
  const top = part(sph(.82, 20, 12), F.hat); top.scale.set(1.05, .6, 1); top.position.y = .12; hat.add(top);
  // the brim: a ring turned up all round, pulled out into three corners (one at the front)
  const brimGeo = new THREE.RingGeometry(.75, 1.4, 60, 4), bp = brimGeo.attributes.position, edge = [];
  const corner = (th) => 1 + .42 * Math.pow(Math.max(0, Math.cos(3 * th)), 2);
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), r = Math.hypot(x, y), th = Math.atan2(x, y), k = (r - .75) / .65, R2 = .75 + (r - .75) * corner(th);
    bp.setXYZ(i, Math.sin(th) * R2, k * k * (.5 - .3 * Math.max(0, Math.cos(3 * th))) + .02, Math.cos(th) * R2);
  }
  brimGeo.computeVertexNormals();
  hat.add(part(brimGeo, F.hat, .03, { side: THREE.DoubleSide }));
  for (let i = 0; i <= 60; i++) { const th = i / 60 * Math.PI * 2, R2 = .75 + .65 * corner(th); edge.push(new THREE.Vector3(Math.sin(th) * R2, .52 - .3 * Math.max(0, Math.cos(3 * th)), Math.cos(th) * R2)); }
  hat.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 90, .045, 6, true), F.hatTrim, 0));
  const badge = glowPart(starGeo(.24, .06), F.star); badge.position.set(0, .62, .72); badge.rotation.x = -.5; hat.add(badge);
  const plume = new THREE.Group(); plume.position.set(.5, .45, -.35); plume.rotation.set(-.5, 0, -.7); hat.add(plume);
  const feather = part(sph(.5, 14, 10), F.feather, .02); feather.scale.set(.32, 1, .1); feather.position.y = .45; plume.add(feather);
  // gold-buttoned collar where the arms start
  const collar = part(new THREE.TorusGeometry(1.0, .16, 8, 28), F.hatTrim); collar.rotation.x = Math.PI / 2; collar.position.y = 2.3; body.add(collar);
  const under = part(sph(1.05, 22, 14), F.body, .03); under.scale.set(1.1, .5, 1.05); under.position.y = 2.25; body.add(under);
  // eight arms, each a tapering chain that curls up holding a cutlass
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * Math.PI * 2, arm = new THREE.Group(); arm.position.set(Math.sin(a) * .8, 2.1, Math.cos(a) * .8); arm.rotation.y = a; body.add(arm);
    const segs = [], N = 9;
    let parent = arm;
    for (let k = 0; k < N; k++) {
      const r = .3 * (1 - k / N * .7), seg = new THREE.Group(); seg.position.z = k ? .34 * (1 - k / N * .4) : 0;
      const ball = part(sph(r, 12, 9), k % 2 ? F.body : F.body, .025); seg.add(ball);
      if (k % 2 === 0) { const sucker = new THREE.Mesh(sph(r * .45, 8, 6), toonMat({ color: F.belly })); sucker.position.y = -r * .75; sucker.scale.y = .4; seg.add(sucker); }
      parent.add(seg); segs.push(seg); parent = seg;
    }
    // the cutlass, held at the arm's tip, blade pointing up
    const cut = new THREE.Group(); cut.position.z = .15; parent.add(cut);
    const bladeShape = new THREE.Shape(); bladeShape.moveTo(-.1, 0); bladeShape.quadraticCurveTo(-.06, .9, .32, 1.5); bladeShape.quadraticCurveTo(.22, .85, .16, 0); bladeShape.lineTo(-.1, 0);
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: .04, bevelEnabled: false }); bladeGeo.translate(0, 0, -.02);
    const blade = part(bladeGeo, F.blade, .02, { emissive: '#2a3a50' }); blade.position.y = .14; blade.rotation.y = Math.PI / 2; cut.add(blade);
    const guard = part(new THREE.TorusGeometry(.17, .04, 6, 12, Math.PI), F.guard, .015); guard.rotation.set(0, Math.PI / 2, Math.PI); guard.position.y = .1; cut.add(guard);
    const grip = part(new THREE.CylinderGeometry(.05, .05, .26, 6), F.grip, .015); grip.position.y = -.05; cut.add(grip);
    arms.push({ arm, segs, cut, ph: i * .8 });
  }
  return {
    root,
    tick(t) {   // arms sway and wave their cutlasses, the head bobs
      for (const A of arms) {
        for (const [k, s] of A.segs.entries()) s.rotation.x = (k < 4 ? .2 : -.26) + Math.sin(t * 2 + A.ph - k * .4) * .08;
        A.cut.rotation.x = .5 + Math.sin(t * 2.6 + A.ph) * .3;
      }
      head.position.y = 3.7 + Math.sin(t * 1.7) * .08; head.rotation.z = Math.sin(t * .9) * .05;
      badge.rotation.z = Math.sin(t * 2) * .2;
    },
  };
}

const KINDS = { turtle, octopus };
/* a leader's figure from its "figure" data, or null if the kind is unknown */
export function leaderFigure(fig) { const f = fig && KINDS[fig.kind]; return f ? f(fig) : null; }
export const figureKinds = () => Object.keys(KINDS);

/* ------------------------------------------------------------ ritual platform
   Where ritual bosses rise (RAIDS in data.js; js/raids.js): a round stone dais
   with a ring of standing stones and runes that glow in the land's colour,
   brighter while a boss is there. tick(t, active) animates it. */
export function ritualPlatform(colour = '#7af0a0', stoneColour = '#8a8a92') {
  const root = new THREE.Group(), R = rng(3);
  const dais = part(new THREE.CylinderGeometry(4, 4.4, .6, 10), stoneColour, .04, { flatShading: true }); dais.position.y = .3; root.add(dais);
  const top = part(new THREE.CylinderGeometry(3.1, 3.3, .3, 10), '#6a6a74', .03, { flatShading: true }); top.position.y = .75; root.add(top);
  const runeMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: .8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .09, 6, 40), runeMat); ring.rotation.x = Math.PI / 2; ring.position.y = .93; root.add(ring);
  const star = new THREE.Mesh(starGeo(1.4, .04, .42), runeMat); star.rotation.x = -Math.PI / 2; star.position.y = .92; root.add(star);
  const runes = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .3, h = 2 + R() * 1.1;
    const st = part(new THREE.BoxGeometry(.8, h, .5), stoneColour, .035, { flatShading: true });
    st.position.set(Math.sin(a) * 4.9, h / 2, Math.cos(a) * 4.9); st.rotation.set((R() - .5) * .12, a, (R() - .5) * .15); root.add(st);
    const rune = new THREE.Mesh(new THREE.TorusGeometry(.18, .04, 5, 12), runeMat); rune.position.set(0, h * .2, .27); st.add(rune); runes.push(rune);
  }
  return {
    root,
    tick(t, active) {
      runeMat.opacity = active ? .75 + Math.sin(t * 6) * .25 : .35 + Math.sin(t * 1.5) * .1;
      star.rotation.z = t * (active ? .8 : .15);
    },
  };
}
