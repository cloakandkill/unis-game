/* Uni-mons sound: music, Uni cries and sound effects, all made in code with the Web Audio API.
   No sound files: every note is synthesised, so nothing here comes from a park, film or game.
   Settings and recipes: SOUND in js/data.js. Guide: docs/SOUND.md.

   Use from the game:
     AU.unlock()              on the first tap (browsers only allow sound after a tap)
     AU.music('hub')          play a theme: a land id, or 'roam', 'battle', 'leader', 'raid', or null for silence
     AU.sfx('hit')            play one of SOUND.sfx
     AU.cry(sid)              play a Uni's cry (made from its evolution line, form and types)
*/
const D = () => (typeof SOUND !== 'undefined' ? SOUND : { on: false });
const PREF_KEY = 'epic-sound-v1';
let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
let prefs = null, cur = null, wantKey = null, wantLand = null, timer = null, offline = false;
const live = () => !!ctx && (offline || ctx.state === 'running') && getPrefs().on;

/* ---------- player settings (kept on this phone) ---------- */
export function getPrefs() {
  if (!prefs) {
    const d = D();
    prefs = { on: d.on !== false, music: d.musicVolume ?? .5, sfx: d.sfxVolume ?? .8 };
    try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) { /* keep the defaults */ }
  }
  return prefs;
}
export function setPrefs(p) {
  Object.assign(getPrefs(), p);
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  applyVolumes();
  if (!prefs.on || !(prefs.music > 0)) stopMusic(); else if (wantKey !== undefined) music(wantKey, wantLand, true);
}
function applyVolumes() {
  if (!ctx) return;
  const d = D(), p = getPrefs(), t = ctx.currentTime;
  master.gain.setTargetAtTime(p.on ? (d.masterVolume ?? .9) : 0, t, .05);
  musicBus.gain.setTargetAtTime(p.music * (d.musicMix ?? .55), t, .1);
  sfxBus.gain.setTargetAtTime(p.sfx, t, .05);
}

/* ---------- start-up: browsers only allow sound after the player taps ---------- */
export function unlock() {
  if (!D().on && D().on !== undefined) return;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      applyVolumes();
      document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    if (wantKey && !cur) music(wantKey, wantLand, true);
  } catch (e) { console.warn('[sound]', e); }
}
export const ready = () => !!ctx && ctx.state === 'running';

/* ---------- note helpers ---------- */
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
function env(g, t, a, peak, dec, sus, rel, end) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(peak * sus, t + a, dec / 3);
  g.gain.setTargetAtTime(0.0001, end, rel / 3);
}
function osc(type, f, t, end, out, detune = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  o.connect(out); o.start(t); o.stop(end + .05); return o;
}
function noise(t, end, out) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(out); s.start(t, Math.random() * .5); s.stop(end + .05); return s; }
function filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

/* instruments: each plays one note. The names are what SOUND.music themes pick from. */
const INSTR = {
  bell(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .005, v, 1.2, .0, .8, t + d);
    osc('sine', f, t, t + d + .8, g); const g2 = ctx.createGain(); g2.gain.value = .35; g2.connect(g); osc('sine', f * 2.76, t, t + d + .4, g2); },
  celesta(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .003, v, .5, .15, .4, t + d);
    osc('triangle', f, t, t + d + .4, g); const g2 = ctx.createGain(); g2.gain.value = .25; g2.connect(g); osc('sine', f * 4, t, t + d + .2, g2); },
  pluck(t, f, d, v, out) { const lp = filt('lowpass', f * 6, 2); const g = ctx.createGain(); lp.connect(g); g.connect(out);
    env(g, t, .004, v, .25, .2, .15, t + d); lp.frequency.setValueAtTime(f * 8, t); lp.frequency.setTargetAtTime(f * 1.5, t, .08); osc('sawtooth', f, t, t + d + .2, lp); },
  chip(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .002, v * .55, .08, .7, .04, t + d * .9); osc('square', f, t, t + d, g); },
  chipbass(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .002, v * .7, .1, .8, .03, t + d * .85); osc('triangle', f, t, t + d, g); },
  organ(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .03, v * .5, .2, .8, .25, t + d);
    for (const [m, a] of [[1, 1], [2, .5], [3, .25], [.5, .35]]) { const ga = ctx.createGain(); ga.gain.value = a; ga.connect(g); osc('sine', f * m, t, t + d + .3, ga); } },
  horn(t, f, d, v, out) { const lp = filt('lowpass', f * 3, 1); const g = ctx.createGain(); lp.connect(g); g.connect(out);
    env(g, t, .06, v * .6, .3, .7, .2, t + d); lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(f * 4, t + .12);
    osc('sawtooth', f, t, t + d + .3, lp, -6); osc('sawtooth', f, t, t + d + .3, lp, 6); },
  flute(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .05, v * .6, .2, .8, .15, t + d);
    const o = osc('sine', f, t, t + d + .2, g); const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = f * .006; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + .15); lfo.stop(t + d + .2);
    const bp = filt('bandpass', f * 2, 2); const ng = ctx.createGain(); ng.gain.value = v * .05; bp.connect(ng); ng.connect(out); noise(t, t + d * .3, bp); },
  pad(t, f, d, v, out) { const lp = filt('lowpass', 1400, .7); const g = ctx.createGain(); lp.connect(g); g.connect(out);
    env(g, t, Math.min(.6, d * .3), v * .35, .5, .9, .8, t + d); osc('sawtooth', f, t, t + d + .9, lp, -9); osc('sawtooth', f, t, t + d + .9, lp, 9); },
  strings(t, f, d, v, out) { const lp = filt('lowpass', 2200, .7); const g = ctx.createGain(); lp.connect(g); g.connect(out);
    env(g, t, Math.min(.35, d * .3), v * .3, .4, .85, .5, t + d); for (const dt of [-12, 0, 11]) osc('sawtooth', f, t, t + d + .6, lp, dt); },
  bass(t, f, d, v, out) { const lp = filt('lowpass', 500, 1); const g = ctx.createGain(); lp.connect(g); g.connect(out); env(g, t, .01, v * .8, .2, .6, .08, t + d * .9); osc('sawtooth', f, t, t + d, lp); osc('sine', f, t, t + d, g); },
  sub(t, f, d, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .01, v, .3, .7, .1, t + d * .9); osc('sine', f, t, t + d, g); },
};
const DRUM = {
  kick(t, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .002, v, .18, 0, .05, t + .2); const o = osc('sine', 140, t, t + .3, g); o.frequency.exponentialRampToValueAtTime(42, t + .15); },
  snare(t, v, out) { const bp = filt('bandpass', 1800, .8); const g = ctx.createGain(); bp.connect(g); g.connect(out); env(g, t, .001, v * .6, .1, 0, .05, t + .12); noise(t, t + .2, bp);
    const g2 = ctx.createGain(); g2.connect(out); env(g2, t, .001, v * .3, .06, 0, .03, t + .06); osc('triangle', 190, t, t + .1, g2); },
  hat(t, v, out) { const hp = filt('highpass', 7000, .7); const g = ctx.createGain(); hp.connect(g); g.connect(out); env(g, t, .001, v * .25, .03, 0, .02, t + .03); noise(t, t + .08, hp); },
  tom(t, v, out) { const g = ctx.createGain(); g.connect(out); env(g, t, .002, v * .8, .25, 0, .1, t + .3); const o = osc('sine', 110, t, t + .4, g); o.frequency.exponentialRampToValueAtTime(65, t + .3); },
  shaker(t, v, out) { const bp = filt('bandpass', 5000, 1.5); const g = ctx.createGain(); bp.connect(g); g.connect(out); env(g, t, .01, v * .15, .05, 0, .03, t + .06); noise(t, t + .1, bp); },
};

/* ---------- music: a small step sequencer playing a melody made from the theme's settings ---------- */
function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; s = s || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function buildTheme(th) {
  // the melody repeats every th.bars bars, so the theme is recognisable; it is the same every time (from th.seed)
  const r = rng(th.seed || th.name), steps = th.steps || 16, sc = th.scale, bars = th.bars || 8;
  const deg = (d) => th.root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * Math.floor(d / sc.length);
  const motif = []; let d = 4;
  for (let i = 0; i < steps * 2; i++) {   // a two-bar motif, then varied
    const play = i % (th.noteEvery || 2) === 0 && r() < (th.density ?? .7);
    if (play) { d += Math.round((r() - .5) * 4); d = Math.max(0, Math.min(sc.length + 4, d)); motif.push(d); } else motif.push(null);
  }
  const mel = [];
  for (let b = 0; b < bars; b++) {
    const ch = th.chords[b % th.chords.length], shift = b % 4 === 3 ? 0 : (b % 2 ? ch : 0);
    for (let s = 0; s < steps; s++) { const m = motif[(b % 2) * steps + s]; mel.push(m == null ? null : deg(m + (b >= bars / 2 ? shift : 0))); }
    if (b === bars - 1) mel[mel.length - steps] = deg(0);   // land on the home note at the end of the loop
  }
  return { th, mel, deg, steps, bars };
}
function scheduleStep(m, step, t) {
  const th = m.th, steps = m.steps, bar = Math.floor(step / steps) % m.bars, s = step % steps, sd = 60 / th.bpm / 4;
  const out = m.bus, v = th.volume ?? 1;
  const swing = th.swing && s % 2 ? sd * th.swing : 0; t += swing;
  const chord = th.chords[bar % th.chords.length];
  if (s === 0 && th.pad) for (const k of [0, 2, 4]) INSTR[th.pad](t, hz(m.deg(chord + k) - 12), sd * steps, v * (th.padVol ?? .5) / 2, out);
  if (th.bass && th.bassPattern[s % th.bassPattern.length] === 'x') INSTR[th.bass](t, hz(m.deg(chord) - 24), sd * (th.bassLen || 2), v * (th.bassVol ?? .7), out);
  const n = m.mel[(bar * steps + s) % m.mel.length];
  if (n != null && th.lead) INSTR[th.lead](t, hz(n + (th.leadOctave || 0) * 12), sd * (th.leadLen || 2), v * (th.leadVol ?? .6), out);
  for (const [k, pat] of Object.entries(th.drums || {})) if (DRUM[k] && pat[s % pat.length] === 'x') DRUM[k](t, v * (th.drumVol ?? .6), out);
}
function themeFor(key, land) {
  const M = D().music || {}, base = M[land] || M.roam || M.hub;
  if (!key) return null;
  if (M[key] && !M[key].from) return M[key];
  if (M[key]?.from === 'land') return { ...base, ...M[key], name: key + ':' + (land || 'roam'), seed: (base.seed || '') + key, chords: M[key].chords || base.chords };
  return base;
}
export function music(key, land = null, force = false) {
  const changed = key !== wantKey || land !== wantLand; wantKey = key; wantLand = land;
  if (!ctx || (!changed && !force && cur)) return;
  const th = themeFor(key, land), p = getPrefs();
  if (cur && th && cur.th.name === th.name && !force) return;
  stopMusic();
  if (!th || !p.on || !(p.music > 0) || D().musicOn === false) return;
  const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(musicBus); bus.gain.setTargetAtTime(1, ctx.currentTime, .4);
  const m = { ...buildTheme(th), bus, step: 0, next: ctx.currentTime + .1 };
  cur = m;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const sd = 60 / th.bpm / 4;
    if (m.next < ctx.currentTime - 1) m.next = ctx.currentTime + .05;   // came back from the background: don't play a backlog
    while (m.next < ctx.currentTime + .15) { scheduleStep(m, m.step, m.next); m.step++; m.next += sd; }
  }, 40);
}
export function stopMusic() {
  if (timer) { clearInterval(timer); timer = null; }
  if (cur && ctx) { const b = cur.bus; b.gain.setTargetAtTime(0.0001, ctx.currentTime, .3); setTimeout(() => b.disconnect(), 1500); }
  cur = null;
}

/* ---------- sound effects: SOUND.sfx recipes, each a list of parts ---------- */
export function sfx(name, opts = {}) {
  if (!live()) return;
  const rec = D().sfx?.[name]; if (!rec) return;
  const t0 = ctx.currentTime + .01 + (opts.at || 0), pitch = opts.pitch || 1;
  try {
    for (const p of rec) {
      const t = t0 + (p.at || 0), d = p.dur || .2, g = ctx.createGain(); let into = g;
      if (p.filter) { const f = filt(p.filter[0], p.filter[1], p.filter[2] || 1); f.connect(g); into = f; }
      g.connect(sfxBus); env(g, t, p.attack ?? .005, (p.vol ?? .5), d * .6, p.sustain ?? .3, d * .4, t + d);
      if (p.wave === 'noise') noise(t, t + d + .1, into);
      else if (p.instr && INSTR[p.instr]) INSTR[p.instr](t, hz(p.note) * pitch, d, (p.vol ?? .5), sfxBus);
      else { const o = osc(p.wave || 'sine', (p.from || 440) * pitch, t, t + d + .1, into); if (p.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, p.to * pitch), t + d); }
    }
  } catch (e) { /* a sound never stops the game */ }
}

/* ---------- Uni cries: one voice per evolution line, deeper for later forms ---------- */
export function cry(sid, opts = {}) {
  if (!live()) return;
  const C = D().cries || {}, sp = (typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).find((u) => u.id === sid); if (!sp) return;
  const line = sp.evo?.line || sid, stage = sp.evo?.stage || 0, r = rng('cry' + line);
  const type = sp.types?.[0], tv = C.types?.[type] || {};
  const base = (C.lowHz ?? 260) * Math.pow((C.highHz ?? 900) / (C.lowHz ?? 260), r()) * Math.pow(C.stageDrop ?? .82, stage) * (opts.shiny ? 1.06 : 1);
  const syl = 1 + Math.floor(r() * (C.maxSyllables ?? 3)), shape = Math.floor(r() * 4), vib = 4 + r() * 18, wave = tv.wave || ['triangle', 'square', 'sawtooth', 'sine'][Math.floor(r() * 4)];
  const len = (C.length ?? .22) * (1 + stage * .15), v = (C.volume ?? .55);
  let t = ctx.currentTime + .02 + (opts.at || 0);
  try {
    for (let i = 0; i < syl; i++) {
      const d = len * (.7 + r() * .6), f0 = base * (1 + (i % 2) * .08), up = [1.35, .72, 1.2, .9][shape], f1 = f0 * up;
      const bp = filt('bandpass', f0 * (tv.formant ?? 2.4), tv.q ?? 1.6), g = ctx.createGain(); bp.connect(g); g.connect(sfxBus);
      env(g, t, .015, v, d * .5, .55, d * .3, t + d);
      const o = osc(wave, f0, t, t + d + .1, bp); o.frequency.linearRampToValueAtTime(f1, t + d * .6); o.frequency.linearRampToValueAtTime(f0 * (shape === 2 ? .8 : 1), t + d);
      const lfo = ctx.createOscillator(); lfo.frequency.value = vib; const lg = ctx.createGain(); lg.gain.value = f0 * (tv.wobble ?? .04); lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + d + .1);
      const dry = ctx.createGain(); dry.gain.value = .35; o.connect(dry); dry.connect(g);
      if (tv.breath) { const nb = filt('highpass', 2000, .7), ng = ctx.createGain(); ng.gain.value = tv.breath; nb.connect(ng); ng.connect(g); noise(t, t + d, nb); }
      t += d * (.85 + r() * .4);
    }
  } catch (e) { /* never stop the game */ }
}

/* tests and previews only: play sounds into an OfflineAudioContext (see docs/SOUND.md, Hearing a theme) */
export function renderInto(off, job) {
  const keep = [ctx, master, musicBus, sfxBus, noiseBuf, offline];
  ctx = off; offline = true;
  master = off.createGain(); master.gain.value = D().masterVolume ?? .9;
  const comp = off.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master.connect(comp); comp.connect(off.destination);
  musicBus = off.createGain(); musicBus.gain.value = (D().musicMix ?? .55) * (D().musicVolume ?? .5); musicBus.connect(master);
  sfxBus = off.createGain(); sfxBus.gain.value = D().sfxVolume ?? .8; sfxBus.connect(master);
  noiseBuf = off.createBuffer(1, off.sampleRate, off.sampleRate);
  const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  try {
    job({ sfx, cry, theme(key, land, secs, at = 0) {
      const th = themeFor(key, land), m = { ...buildTheme(th), bus: musicBus }, sd = 60 / th.bpm / 4;
      for (let step = 0, t = at + .02; t < at + secs; step++, t += sd) scheduleStep(m, step, t);
    } });
  } finally { [ctx, master, musicBus, sfxBus, noiseBuf, offline] = keep; }
}
