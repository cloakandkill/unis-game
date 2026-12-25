/* =====================================================================
   Uni-mons — FRIEND BATTLES (any distance, turn-based)
   Uses the same battle rules as wild battles (damage formula, types,
   moves, stat stages), with everyone at full HP and no items.

   How two phones stay in step (docs/SOCIAL.md has the full story):
     · the challenger picks a secret seed and sends only its hash (ka);
       the friend accepts with its own seed (kb); the challenger then
       reveals its seed (sa). The shared seed is sha256(sa|kb), so
       neither player could pick a lucky one.
     · each turn both players first write a commit: sha256 of their
       choice + a secret salt. Once both commits are in, both reveal
       (the choice goes on the end of their history list, ha / hb).
       Nobody can see the other's choice before locking their own.
     · both games replay the whole battle from the two teams, the seed
       and the two histories, so they agree on every hit. A reveal that
       doesn't match its commit, or a team that breaks data.js rules,
       ends the battle with no result.
   Ranked battles (js/ranked.js) use this same screen and engine. A doc with rk: true is a ranked one, and one
   with loc: true is played on this phone alone against a team run by the game. RK holds ranked.js's hooks.
   Everything a battle needs from data.js: UNIS, MOVES, TYPE_CHART, ITEMS
   (scrolls), SOCIAL.battle.
   ===================================================================== */
import { boxHtml, infoLine, tapBoxes, shrinkBoxes } from './battle-boxes.js?v=20261225.2244';
import { sceneCss } from './battle-scenes-data.js?v=20261225.2244';   // the scenery behind a friend battle
import * as STA from './status.js?v=20261225.2244';   // burn, poison, sleep, paralysis, freeze (pure; every roll comes from the shared seed)
import * as NB from './notify-bus.js?v=20261225.2244';   // notifications (js/notify.js)
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BD = () => (typeof SOCIAL !== 'undefined' && SOCIAL.battle) || { teamSize: 3, turnSeconds: 120, inviteMinutes: 30, xp: { win: 120, lose: 50 }, historyKeep: 40 };
let SP = null;
const SPECIES = () => SP || (SP = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u])));

/* =============================== the engine (pure, deterministic) =============================== */
export function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
export function makeRng(seed) {   // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const turnRng = (seedHex, n) => makeRng(fnv(seedHex + ':' + n));
const STAGE = (s) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
/* R = { stats(u), typesOf(u), moves: MOVES, chart: TYPE_CHART } */
export function rulesFrom(stats, typesOf) { return { stats, typesOf, moves: MOVES, chart: TYPE_CHART }; }
const effOf = (R, type, def) => R.typesOf(def).reduce((m, t) => m * ((R.chart[type] || {})[t] ?? 1), 1);
/* THE damage formula. Wild battles (game.js doMove) and friend battles (applyTurn below) both call it,
   and so does the rough estimate on the move buttons (damageRange), so the three can never disagree.
   L = attacker level, stab 1.25 when the move's type is one of the attacker's types, eff = type matchup,
   crit 1.5 on a critical hit, roll = random 0.85-1. */
export function damageOf(L, power, atk, def, stab, eff, crit, roll) {
  return Math.max(1, Math.floor((Math.floor(Math.floor(2 * L / 5 + 2) * power * atk / def / 50) + 2) * stab * eff * crit * roll));
}
/* Rough damage of move m from A on D, shown on the move buttons ("about 12-15"): the lowest and highest
   normal hit (no critical hit, which adds 50%), with stat stages, type matchup and same-type bonus.
   null for status moves. Not exact on purpose: every real hit rolls 85-100%. */
export function damageRange(R, A, D, m, aStage = 0, dStage = 0) {
  const mv = R.moves[m]; if (!mv || !(mv.power > 0) || !A || !D) return null;
  const atk = R.stats(A).atk * STAGE(aStage), def = R.stats(D).def * STAGE(dStage);
  const stab = R.typesOf(A).includes(mv.type) ? 1.25 : 1, eff = effOf(R, mv.type, D);
  return { min: damageOf(A.lvl, mv.power, atk, def, stab, eff, 1, 0.85), max: damageOf(A.lvl, mv.power, atk, def, stab, eff, 1, 1), eff };
}
/* the second line of a move button: "~12-15 dmg", plus a knock-out hint against the foe's HP now */
export function damageLabel(r, foeHp) {
  if (!r) return 'status move';
  const ko = r.min >= foeHp ? ' · KO' : r.max >= foeHp ? ' · may KO' : '';
  return `~${r.min === r.max ? r.min : `${r.min}-${r.max}`} dmg${ko}`;
}
/* type chips for a Uni (battle info boxes and the swap lists) */
export function typeChips(types) {
  return `<span class="btypes">${types.map((t) => `<span class="tag" style="background:${TYPES[t]?.colour || '#888'}">${TYPES[t]?.label || t}</span>`).join('')}</span>`;
}

export function newState(ta, tb, R) {
  const side = (t) => ({ team: t.map((u) => { const mx = R.stats(u).hp; return { ...u, hp: mx, max: mx, status: null }; }), act: 0, st: { atk: 0, def: 0, spd: 0 } });
  return { a: side(ta), b: side(tb), turn: 0, need: { a: 'pick', b: 'pick' }, over: false, winner: null };
}
const other = (s) => (s === 'a' ? 'b' : 'a');
const cur = (st, s) => st[s].team[st[s].act];
const aliveIdx = (sd) => sd.team.map((u, i) => (u.hp > 0 ? i : -1)).filter((i) => i >= 0);
/* turn a revealed choice string into an action; anything invalid becomes a safe default, the same on both phones */
export function normalize(st, s, c) {
  const sd = st[s], need = st.need[s];
  if (need === 'wait') return { k: 'wait' };
  const sw = /^s([0-2])$/.exec(c || '');
  if (sw) { const i = +sw[1]; if (i < sd.team.length && sd.team[i].hp > 0 && i !== sd.act) return { k: 'switch', i }; }
  if (need === 'replace') return { k: 'switch', i: aliveIdx(sd).find((i) => i !== sd.act) ?? sd.act };
  const mv = /^m([0-3])$/.exec(c || ''), moves = cur(st, s).moves;
  if (mv && +mv[1] < moves.length) return { k: 'move', m: moves[+mv[1]] };
  return { k: 'move', m: moves[0] };
}
/* resolve one turn in place; returns the events to show */
export function applyTurn(st, ca, cb, rng, R) {
  const ev = []; st.turn++;
  const act = { a: normalize(st, 'a', ca), b: normalize(st, 'b', cb) };
  const doSwitch = (s, i) => { st[s].act = i; st[s].st = { atk: 0, def: 0, spd: 0 }; ev.push({ t: 'switch', s, i }); };
  const doMove = (s, m) => {
    const o = other(s), A = cur(st, s), D = cur(st, o), mv = R.moves[m];
    const pre = STA.beforeMove(A, rng, mv);   // asleep, frozen or too paralysed to move?
    if (pre.msg) ev.push({ t: 'st', s, msg: pre.msg, end: !!pre.cleared });
    if (pre.skip) return;
    ev.push({ t: 'use', s, m });
    if (!mv) { ev.push({ t: 'miss', s }); return; }
    if (rng() * 100 >= mv.acc) { ev.push({ t: 'miss', s }); return; }
    if (mv.power > 0) {
      const as = R.stats(A), ds = R.stats(D), L = A.lvl;
      const atk = as.atk * STAGE(st[s].st.atk), def = ds.def * STAGE(st[o].st.def);
      const stab = R.typesOf(A).includes(mv.type) ? 1.25 : 1, eff = effOf(R, mv.type, D), crit = rng() < 1 / 16 ? 1.5 : 1;
      const roll = 0.85 + rng() * 0.15;
      const dmg = Math.max(1, Math.round(damageOf(L, mv.power, atk, def, stab, eff, crit, roll) * STA.damageMult(A)));
      D.hp = Math.max(0, D.hp - dmg); ev.push({ t: 'dmg', s: o, hp: D.hp, dmg, crit: crit > 1, eff, type: mv.type });
      const thaw = STA.onHit(D, mv); if (thaw && D.hp > 0) ev.push({ t: 'st', s: o, msg: thaw, end: true });
      if (mv.effect?.drain) { const h = Math.max(1, Math.floor(dmg * mv.effect.drain)); A.hp = Math.min(A.max, A.hp + h); ev.push({ t: 'drain', s, hp: A.hp }); }
      if (D.hp <= 0) ev.push({ t: 'faint', s: o });
    }
    const ef = mv.effect || {};
    if (ef.heal && A.hp > 0) { A.hp = Math.min(A.max, A.hp + Math.floor(A.max * ef.heal)); ev.push({ t: 'heal', s, hp: A.hp }); }
    if (ef.buff) { st[s].st[ef.buff] = Math.max(-4, Math.min(4, st[s].st[ef.buff] + ef.stages)); ev.push({ t: 'stat', s, stat: ef.buff, d: ef.stages }); }
    if (ef.debuff && D.hp > 0) { st[o].st[ef.debuff] = Math.max(-4, Math.min(4, st[o].st[ef.debuff] - ef.stages)); ev.push({ t: 'stat', s: o, stat: ef.debuff, d: -ef.stages }); }
    const ms = STA.moveStatus(mv, m);   // a status side effect (or a status move)
    if (ms && D.hp > 0) { if (rng() < ms.chance) { const msg = STA.inflict(D, ms.k, rng, R.typesOf); if (msg) ev.push({ t: 'st', s: o, msg, k: ms.k }); else if (!(mv.power > 0)) ev.push({ t: 'st', s: o, msg: "{u} wasn't affected." }); } }
  };
  const tick = (s) => {   // end of the turn: burn and poison
    const U = cur(st, s), r = STA.endTurn(U, U.max); if (!r.dmg) return;
    U.hp = Math.max(0, U.hp - r.dmg); ev.push({ t: 'st', s, msg: r.msg, hp: U.hp }); if (U.hp <= 0) ev.push({ t: 'faint', s });
  };
  if (st.need.a === 'pick' && st.need.b === 'pick') {
    const pri = (a) => (a.k === 'switch' ? 9 : R.moves[a.m]?.effect?.priority || 0);
    const spd = (s) => R.stats(cur(st, s)).spd * STAGE(st[s].st.spd) * STA.speedMult(cur(st, s));
    let first; const pa = pri(act.a), pb = pri(act.b);
    if (pa !== pb) first = pa > pb ? 'a' : 'b';
    else { const sa = spd('a'), sb = spd('b'); first = sa === sb ? (rng() < 0.5 ? 'a' : 'b') : sa > sb ? 'a' : 'b'; }
    // ^ the same rule as unibox.js firstMover (priority, then Agility x stage, then a seeded coin flip on a tie).
    //   Kept inline so this engine has no imports and replays exactly the same on both phones.
    for (const s of [first, other(first)]) {
      if (cur(st, s).hp <= 0) continue;
      if (act[s].k === 'switch') doSwitch(s, act[s].i);
      else if (act[s].k === 'move' && cur(st, other(s)).hp > 0) doMove(s, act[s].m);
    }
    for (const s of [first, other(first)]) if (cur(st, s).hp > 0) tick(s);
  } else {
    for (const s of ['a', 'b']) if (st.need[s] === 'replace' && act[s].k === 'switch') doSwitch(s, act[s].i);
  }
  st.need = { a: 'pick', b: 'pick' };
  const lost = {};
  for (const s of ['a', 'b']) if (cur(st, s).hp <= 0) { if (!aliveIdx(st[s]).length) lost[s] = true; else st.need[s] = 'replace'; }
  if (lost.a || lost.b) { st.over = true; st.winner = lost.a && lost.b ? null : lost.a ? 'b' : 'a'; ev.push({ t: 'over', w: st.winner }); return ev; }
  if (st.need.a === 'replace' || st.need.b === 'replace') for (const s of ['a', 'b']) if (st.need[s] !== 'replace') st.need[s] = 'wait';
  return ev;
}
/* the whole battle from the start: both phones get the same state from the same doc */
export function replay(ta, tb, ha, hb, seedHex, R) {
  const st = newState(ta, tb, R), log = [];
  const n = Math.min(ha.length, hb.length);
  for (let i = 0; i < n && !st.over; i++) log.push(applyTurn(st, ha[i], hb[i], turnRng(seedHex, i + 1), R));
  return { st, log };
}

/* ---------- checks on a team the other player sent ---------- */
let VER = null;
/* a short hash of everything battles depend on: two phones on different data.js can't battle */
export function dataVersion() {
  if (VER) return VER;
  const u = (typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((x) => [x.id, x.base, x.types, x.learnset]);
  VER = fnv(JSON.stringify([u, MOVES, TYPE_CHART, typeof STATUS !== 'undefined' ? STATUS : null, typeof STATUS_MOVES !== 'undefined' ? STATUS_MOVES : null])).toString(16).padStart(8, '0');
  return VER;
}
/* species in the same evolution family (if data.js has EVOLUTIONS, whatever its shape) */
let FAM = null;
function family(sid) {
  if (!FAM) {
    FAM = {}; const SPx = SPECIES();
    const ids = (v, out, depth = 0) => { if (depth > 4 || v == null) return; if (typeof v === 'string') { if (SPx[v]) out.add(v); return; } if (Array.isArray(v)) v.forEach((x) => ids(x, out, depth + 1)); else if (typeof v === 'object') Object.entries(v).forEach(([k, x]) => { if (SPx[k]) out.add(k); ids(x, out, depth + 1); }); };
    const ev = typeof EVOLUTIONS !== 'undefined' ? EVOLUTIONS : null;
    const groups = [];
    if (Array.isArray(ev)) ev.forEach((e) => { const s = new Set(); ids(e, s); groups.push(s); });
    else if (ev && typeof ev === 'object') Object.entries(ev).forEach(([k, e]) => { const s = new Set(); if (SPx[k]) s.add(k); ids(e, s); groups.push(s); });
    UNIS.forEach((x) => { for (const k of ['evolvesFrom', 'from', 'prev']) if (SPx[x[k]]) groups.push(new Set([x.id, x[k]])); });
    // evolution lines from EVOLUTIONS: a form's id is <baseId>_1/_2/_3, so a whole line is one family
    const lines = {}; for (const x of Object.values(SPx)) { const ln = x.evo?.line; if (ln && SPx[ln]) (lines[ln] = lines[ln] || new Set([ln])).add(x.id); }
    groups.push(...Object.values(lines));
    for (const g of groups) for (const id of g) FAM[id] = new Set([...(FAM[id] || []), ...g]);
  }
  return FAM[sid] || new Set([sid]);
}
export function legalMoves(sid, lvl, types) {
  const SPx = SPECIES(), ok = new Set();
  for (const f of family(sid)) for (const [l, m] of SPx[f]?.learnset || []) if (l <= lvl) ok.add(m);
  for (const it of Object.values(ITEMS)) if (it.kind === 'teach' && MOVES[it.move] && (MOVES[it.move].anyone || types.includes(MOVES[it.move].type))) ok.add(it.move);
  return ok;
}
/* '' when the team is fine, otherwise why not */
export function checkTeam(t, cleanTypes) {
  const SPx = SPECIES();
  if (!Array.isArray(t) || t.length < 1 || t.length > BD().teamSize) return 'team size';
  for (const u of t) {
    if (!u || typeof u !== 'object' || !SPx[u.sid]) return 'unknown Uni';
    if (!Number.isInteger(u.lvl) || u.lvl < 1 || u.lvl > 100) return 'level';
    const ty = u.types == null ? null : cleanTypes(u.types, u.sid);
    if (u.types != null && (!ty || JSON.stringify(ty) !== JSON.stringify(u.types))) return 'types';
    const types = u.types || SPx[u.sid].types;
    if (!Array.isArray(u.moves) || u.moves.length < 1 || u.moves.length > 4 || new Set(u.moves).size !== u.moves.length) return 'moves';
    const legal = legalMoves(u.sid, u.lvl, types);
    if (u.moves.some((m) => !MOVES[m] || !legal.has(m))) return 'moves';
    if (typeof u.shiny !== 'boolean' || (u.nick != null && (typeof u.nick !== 'string' || u.nick.length > 14))) return 'details';
  }
  return '';
}
export const snapFor = (u) => ({ sid: u.sid, lvl: u.lvl, moves: [...u.moves], types: u.types || null, shiny: !!u.shiny, nick: (u.nick || '').slice(0, 14) });

/* ---------- small crypto helpers ---------- */
export async function sha(text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export const randHex = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');

/* =============================== the online part =============================== */
let H = null;   // hub from social.js: { db(), uid(), X, card(fid), name(fid), award(fid, action), perks(fid), soc(), refresh(), toast }
const P = { docs: {}, local: {}, keep: {}, L: {}, showing: null, min: false, timer: null, queue: Promise.resolve(), say: null, notified: {} };
const store = {   // reload-safe secrets: my seed, my turn choice + salt, the other player's commits
  key: (id) => `epic-pvp-${H?.uid?.() || ''}-${id}`,
  get(id) { try { return JSON.parse(localStorage.getItem(store.key(id)) || '{}'); } catch (e) { return {}; } },
  set(id, v) { try { localStorage.setItem(store.key(id), JSON.stringify(v)); } catch (e) { } },
  del(id) { try { localStorage.removeItem(store.key(id)); } catch (e) { } },
};
export function init(hub) { H = hub; injectCss(); }
let RK = null; export const setRanked = (hooks) => { RK = hooks; };
const R = (d) => (d?.rk && RK ? RK.rules() : rulesFrom(H.X.stats, H.X.typesOf));   // ranked: every Uni at the same level, strength evened out
const mySide = (d) => (d.loc || d.a === H.uid() ? 'a' : 'b');
const foeUid = (d) => (mySide(d) === 'a' ? d.b : d.a);
const foeName = (d) => (d.nm || H.name(foeUid(d)));
const versionFor = (d) => (d.rk && RK ? RK.version() : dataVersion()), checkFor = (d, t) => (d.rk && RK ? RK.checkTeam(t) : checkTeam(t, H.X.cleanTypes));
const turnSecs = (d) => (d.rk && RK ? RK.turnSeconds() : BD().turnSeconds), clock = (d) => (d.rk && RK ? RK.now() : Date.now());
const ref = (id) => H.db().doc('battles/' + id);
const upd = (id, o) => ref(id).update({ ...o, at: H.db().now() });
export const activeId = () => Object.entries({ ...P.docs, ...P.local }).find(([, d]) => d.st === 'on')?.[0] || null;
export const isActive = () => !!activeId();
export const showing = () => !!P.showing && !P.min;
/* things that need you, for the Social badge */
export function needsMe() {
  let n = 0; const me = H?.uid?.();
  for (const [id, d] of Object.entries(P.docs)) {
    if (d.st === 'invite' && d.b === me && !d.rk && !expired(d)) n++;
    if (d.st === 'on' && P.L[id]?.myTurn) n++;
  }
  return n;
}
const expired = (d) => d.st === 'invite' && Date.now() - (d.at || 0) > BD().inviteMinutes * 60000;
const L = (id) => P.L[id] || (P.L[id] = { resolved: 0, shown: 0, busy: {}, myTurn: false, foeC: store.get(id).foeC || {}, verified: {} });
const once = async (id, key, fn) => { const l = L(id); if (l.busy[key]) return; l.busy[key] = true; try { await fn(); } catch (e) { console.warn('[pvp]', key, e?.code || e); l.busy[key] = false; } };

/* every snapshot of my battles lands here */
const docOf = (id) => P.local[id] || P.docs[id] || P.keep[id];   // a finished battle can be deleted while its result is still on screen
export function sync(docs) {
  P.docs = docs; P.synced = true; Object.assign(P.keep, docs);
  for (const [id, d] of Object.entries(docs)) {
    try {
      if (d.rk && !RK) continue;
      if (d.rk && d.st === 'invite') RK.invite(id, d);
      else if (d.st === 'invite') {
        if (d.b === H.uid() && !P.notified[id] && !expired(d)) { P.notified[id] = 1; H.toast(`${H.name(d.a)} challenged you to a battle!`); NB.live('battle', { who: d.a, name: H.name(d.a) }); }
        if (d.a === H.uid() && Date.now() - (d.at || 0) > (BD().inviteMinutes + 5) * 60000) once(id, 'exp', () => upd(id, { st: 'no', why: 'stale' }));   // nobody answered: tidy up
      }
      else if (d.st === 'on') handleOn(id, d).catch((e) => console.warn('[pvp] battle', e?.code || e));
      else if (d.st === 'done' || d.st === 'no') handleEnd(id, d);
    } catch (e) { console.warn('[pvp] sync', e); }
  }
  for (const id of Object.keys(P.keep)) if (!docs[id] && id !== P.showing) delete P.keep[id];
  if (P.showing && !docs[P.showing] && docOf(P.showing)?.st === 'on') closeView();
  updateChip();
}

async function handleOn(id, d) {
  const side = mySide(d), foe = other(side), l = L(id), sec = store.get(id);
  // 1) teams and versions (checked once)
  if (!l.checked) {
    if (d.rk && clock(d) - (d.at || 0) > 26 * 36e5) return once(id, 'old', () => upd(id, { st: 'no', why: 'stale' }));   // nobody touched it for a day
    const why = d.va !== d.vb ? 'version' : checkFor(d, d.ta) || checkFor(d, d.tb);
    if (why) return once(id, 'bad', () => upd(id, { st: 'done', win: '', why: 'mismatch' }).then(() => H.toast(why === 'version' ? `You and ${d.rk ? 'your opponent' : 'your friend'} have different game versions: both reload the page.` : "That battle couldn't be checked, so it ended with no result.", 4000)));
    l.checked = true;
  }
  // 2) the seed: the challenger reveals its half, both check it against the hash sent with the invite
  if (!d.sa) {
    if (side === 'a') {
      if (!sec.seed) return once(id, 'noseed', () => upd(id, { st: 'done', win: d.b, why: 'forfeit' }).then(() => H.toast('That battle was started on another phone, so it was called off.')));
      once(id, 'sa', () => upd(id, { sa: sec.seed }));
    }
  } else if (!l.seed) {
    if (l.seedChecking) return; l.seedChecking = true;
    const ok = (await sha(d.sa)) === d.ka;
    if (!ok) return once(id, 'mis', () => upd(id, { st: 'done', win: '', why: 'mismatch' }));
    l.seed = await sha(d.sa + '|' + d.kb); l.seedChecking = false;
    return handleOn(id, P.docs[id] || d);
  }
  // 3) the other player's latest reveal must match their commit
  const myH = d['h' + side] || [], foeH = d['h' + foe] || [];
  const k = foeH.length;
  if (k && l.foeC[k] && !l.verified[k] && d['r' + foe]) {
    const h = await sha(`${id}|${k}|${foeH[k - 1]}|${d['r' + foe]}`);
    if (h !== l.foeC[k]) return once(id, 'mis', () => upd(id, { st: 'done', win: '', why: 'mismatch' }).then(() => H.toast(`${foeName(d)}'s move didn't match what they locked in, so the battle ended with no result.`, 4000)));
    l.verified[k] = true;
  }
  // 4) replay to the latest turn both revealed
  const resolved = Math.min(myH.length, foeH.length);
  if (l.seed && (resolved > l.resolved || !l.state)) {
    const { st, log } = replay(d.ta, d.tb, d.ha || [], d.hb || [], l.seed, R(d));
    l.state = st; l.log = log; l.resolved = resolved;
  }
  if (!l.state) l.state = newState(d.ta, d.tb, R(d));
  const st = l.state;
  if (!l.seed) { l.myTurn = false; if (P.showing === id) render(); return; }   // wait for the shared seed
  if (st.over) { l.myTurn = false; return once(id, 'ko', () => upd(id, { st: 'done', win: st.winner ? d[st.winner] : '', why: 'ko' })); }
  // 5) my part of turn n
  const n = resolved + 1, myC = d['c' + side]?.n || 0, foeC = d['c' + foe]?.n || 0;
  if (foeC === n && !l.foeC[n]) { l.foeC[n] = d['c' + foe].h; store.set(id, { ...store.get(id), foeC: l.foeC }); }
  l.myTurn = false;
  if (myC < n && myH.length === n - 1 && foeH.length >= n - 1) {
    if (st.need[side] === 'wait') once(id, 'c' + n, () => commitChoice(id, n, 'w'));
    else l.myTurn = true;
  } else if (myC === n && foeC === n && myH.length === n - 1) {
    const pend = store.get(id).pend;
    if (pend?.n === n) once(id, 'r' + n, () => upd(id, { ['h' + side]: [...myH, pend.c], ['r' + side]: pend.salt }));
    else once(id, 'lost' + n, () => upd(id, { st: 'done', win: d[foe], why: 'forfeit' }).then(() => H.toast('Your move for that battle was made on another phone, so it was called off.')));
  }
  if (d.rk) { if (!RK.on(id, d)) return; }   // ranked.js shows "Opponent found" first, then opens it
  // first time we see it running: show it (unless the player is busy elsewhere)
  if (!P.showing && !P.seenOn?.[id]) { P.seenOn = { ...(P.seenOn || {}), [id]: 1 }; if (H.X.canShowBattle()) openView(id); else H.toast(`Battle with ${H.name(foeUid(d))} is ready: open Social to play.`); }
  if (P.showing === id) render();
}

async function commitChoice(id, n, c) {
  const salt = randHex(16), h = await sha(`${id}|${n}|${c}|${salt}`);
  const d = P.docs[id]; if (!d) return;
  store.set(id, { ...store.get(id), pend: { n, c, salt } });
  await upd(id, { ['c' + mySide(d)]: { n, h } });
}

/* ---------- results ---------- */
function handleEnd(id, d) {
  const so = H.soc(), side = mySide(d), l = L(id);
  so.pvpDone = so.pvpDone || {};
  if (!so.pvpDone[id]) {
    so.pvpDone[id] = 1;
    const fid = foeUid(d), who = H.name(fid);
    let res = 'none';
    if (d.rk) l.rkRes = resultOf(id, d);
    else if (d.st === 'no') { if (d.why === 'declined' && d.a === H.uid()) H.toast(`${who} can't battle right now.`); }
    else {
      if (d.why === 'forfeit' || d.why === 'timeout') res = d.win === H.uid() ? 'win' : 'loss';
      else if (d.why === 'ko') {
        // trust only what this phone worked out
        if (l.state?.over) res = l.state.winner === side ? 'win' : l.state.winner ? 'loss' : 'draw';
        else if (l.seed) { const { st } = replay(d.ta, d.tb, d.ha || [], d.hb || [], l.seed, R(d)); res = st.over ? (st.winner === side ? 'win' : st.winner ? 'loss' : 'draw') : 'none'; }
      }
      reward(id, d, res);
    }
    trimDone(so);
    H.X.save(); H.refresh();
  }
  if (d.rk) {   // ranked: my phone only agrees (g) with a result it worked out too, and only once my points are safe
    const res = l.rkRes = l.rkRes || resultOf(id, d);
    if (d.why === 'ko' && d.win && res !== 'none' && !d['g' + side] && d.win !== (res === 'win' ? H.uid() : res === 'loss' ? foeUid(d) : '')) return once(id, 'dis', () => upd(id, { win: '', why: 'mismatch' }));
    if (!RK.ended(id, d, d.why === 'mismatch' ? 'none' : res)) { if (P.showing === id) render(); return; }
  }
  if (!d['g' + side]) once(id, 'g', () => upd(id, { ['g' + side]: true }));
  // the challenger clears a battle once both games recorded it (or once a refused invite is seen)
  else if (side === 'a' && (d.rk && d.tb ? d.gb || clock(d) - (d.at || 0) > 48 * 36e5 : d.st === 'no' || d.gb)) once(id, 'del', () => ref(id).delete().then(() => store.del(id)));
  if (side === 'b' && d.st === 'done' && d.gb) store.del(id);
  if (P.showing === id) render();
}
/* what this phone says about a finished ranked battle: 'win', 'loss', 'draw' or 'none' */
function resultOf(id, d) {
  const l = L(id), side = mySide(d); if (d.st === 'no' || d.why === 'mismatch') return 'none';
  if (d.why === 'forfeit' || d.why === 'timeout') return d.win === (d.loc ? d.a : H.uid()) ? 'win' : 'loss';
  const st = l.state?.over ? l.state : l.seed ? replay(d.ta, d.tb, d.ha || [], d.hb || [], l.seed, R(d)).st : null;
  if (st) return st.over ? (st.winner === side ? 'win' : st.winner ? 'loss' : 'draw') : 'none';
  return !d.win ? 'draw' : d.win === H.uid() ? 'none' : 'loss';   // the seed is gone (another phone): only believe a loss
}
function trimDone(so) { const ks = Object.keys(so.pvpDone); if (ks.length > 80) ks.slice(0, ks.length - 80).forEach((k) => delete so.pvpDone[k]); }
function reward(id, d, res) {
  const so = H.soc(), fid = foeUid(d), mine = store.get(id).team || [];
  const perk = H.perks(fid).battleXp || 0, xpBase = res === 'win' ? BD().xp.win : res === 'loss' || res === 'draw' ? BD().xp.lose : 0;
  const xp = Math.round(xpBase * (1 + perk));
  const s = H.X.S();
  if (xp && s) for (const uid of mine) { const u = s.unis.find((x) => x.uid === uid); if (u) H.X.giveXP(u, xp); }
  if (res !== 'none' && s) { s.stats = s.stats || {}; s.stats.friendBattles = (s.stats.friendBattles || 0) + 1; }   // daily quests count these
  if (res !== 'none') { H.award(fid, 'battle'); if (res === 'win') H.award(fid, 'battleWin'); }
  so.rec = so.rec || {}; const r = so.rec[fid] = so.rec[fid] || { w: 0, l: 0 };
  if (res === 'win') { r.w++; so.pvpWins = (so.pvpWins || 0) + 1; } else if (res === 'loss') r.l++;
  so.battleLog = [{ id, fid, who: H.name(fid), res, why: d.why, at: Date.now(), xp }, ...(so.battleLog || [])].slice(0, BD().historyKeep);
  const l = L(id); l.result = { res, xp, why: d.why };
  if (P.showing !== id) H.toast(res === 'win' ? `You beat ${H.name(fid)}!` : res === 'loss' ? `${H.name(fid)} won your battle.` : res === 'draw' ? 'Your battle ended in a draw.' : 'Your battle ended with no result.');
}

/* ---------- starting, answering ---------- */
async function pickTeam(title) {
  const s = H.X.S(); const party = s.party.map((id) => s.unis.find((u) => u.uid === id)).filter(Boolean);
  if (!party.length) { H.toast('You need a Uni in your team'); return null; }
  return new Promise((res) => {
    const max = BD().teamSize, bad = (u) => !!checkTeam([snapFor(u)], H.X.cleanTypes); const sel = new Set(party.filter((u) => !bad(u)).slice(0, max).map((u) => u.uid));
    const body = H.X.openSheet(title, `<p class="note">Pick up to ${max} Unis. Everyone battles at full HP and no items are used. Your Unis don't get hurt.</p>
      <div id="pvPick">${party.map((u) => `<button class="row pvPickRow" data-uid="${esc(u.uid)}" ${bad(u) ? 'disabled style="opacity:.5"' : ''}><div class="sprite">${ART.uni(SPECIES()[u.sid], { shiny: u.shiny })}</div><div class="info"><div class="name">${esc(u.nick || SPECIES()[u.sid].name)} <span class="sub">Lv ${u.lvl}</span></div><div class="sub">${bad(u) ? "Can't battle friends: it knows a move this version doesn't allow" : u.moves.map((m) => esc(MOVES[m]?.name || m)).join(' · ')}</div></div><span class="pvTick"></span></button>`).join('')}</div>
      <div class="btns"><button class="btn gold" id="pvGo">Ready</button><button class="btn" id="pvNo">Cancel</button></div>`);
    let answered = false; const answer = (v) => { if (answered) return; answered = true; res(v); };
    H.X.setSheetCancel(() => answer(null));
    const draw = () => body.querySelectorAll('.pvPickRow').forEach((r) => r.classList.toggle('sel', sel.has(r.dataset.uid)));
    body.querySelectorAll('.pvPickRow:not([disabled])').forEach((r) => r.onclick = () => { const k = r.dataset.uid; if (sel.has(k)) sel.delete(k); else if (sel.size < max) sel.add(k); else H.toast(`Up to ${max}`); draw(); });
    draw();
    body.querySelector('#pvGo').onclick = () => { if (!sel.size) return H.toast('Pick at least one Uni'); const team = party.filter((u) => sel.has(u.uid)); answer(team); H.X.closeSheet(); };
    body.querySelector('#pvNo').onclick = () => { answer(null); H.X.closeSheet(); };
  });
}
export async function challenge(fid) {
  if (isActive()) return H.toast('Finish your current battle first');
  if (Object.values(P.docs).some((d) => d.st === 'invite' && d.a === H.uid() && d.b === fid && !expired(d))) return H.toast('You already challenged them: waiting for an answer');
  if (H.X.inBattle()) return H.toast('Finish your wild battle first');
  const team = await pickTeam(`Battle ${H.name(fid)}`); if (!team) return;
  const db = H.db(), id = db.newId('battles'), seed = randHex(16);
  store.set(id, { seed, team: team.map((u) => u.uid) });
  try {
    await db.doc('battles/' + id).set({ a: H.uid(), b: fid, users: [H.uid(), fid], st: 'invite', at: db.now(), ka: await sha(seed), ta: team.map(snapFor), va: dataVersion() }); NB.tell('battle', { to: fid, id });
    H.toast(`Challenge sent to ${H.name(fid)}. They have ${BD().inviteMinutes} minutes to answer.`); H.refresh();
  } catch (e) { store.del(id); console.warn('[pvp] challenge', e?.code); H.toast(e?.code === 'permission-denied' ? 'You can only battle friends' : "Couldn't send the challenge right now"); }
}
export async function accept(id) {
  const d = P.docs[id]; if (!d || d.st !== 'invite' || d.b !== H.uid()) return;
  if (expired(d)) return H.toast('That challenge has run out');
  if (isActive()) return H.toast('Finish your current battle first');
  if (H.X.inBattle()) return H.toast('Finish your wild battle first');
  if (d.va !== dataVersion()) { upd(id, { st: 'no', why: 'version' }).catch(() => {}); return H.toast('You and your friend have different game versions. Both reload the page, then try again.', 4500); }
  const bad = checkTeam(d.ta, H.X.cleanTypes);
  if (bad) { upd(id, { st: 'no', why: 'invalid' }).catch(() => {}); return H.toast("That challenge's team isn't valid in this version of the game."); }
  const team = await pickTeam(`Battle ${H.name(d.a)}`); if (!team) return;
  store.set(id, { team: team.map((u) => u.uid) });
  try { await upd(id, { st: 'on', kb: randHex(16), tb: team.map(snapFor), vb: dataVersion() }); NB.tell('battleOn', { to: d.a, id }); }
  catch (e) { console.warn('[pvp] accept', e?.code); H.toast("Couldn't join that battle (it may have run out)"); }
}
/* ---------- ranked battles (js/ranked.js) ---------- */
export async function rankedInvite(fid, ta, uids, extra) {   // an online opponent found by the search: they accept by themselves
  const db = H.db(), id = db.newId('battles'), seed = randHex(16); store.set(id, { seed, team: uids });
  try { await db.doc('battles/' + id).set({ a: H.uid(), b: fid, users: [H.uid(), fid], st: 'invite', at: db.now(), ka: await sha(seed), ta, va: RK.version(), rk: true, ...extra }); return id; }
  catch (e) { store.del(id); throw e; }
}
export async function rankedAccept(id, tb, uids, extra) { store.set(id, { team: uids }); await upd(id, { st: 'on', kb: randHex(16), tb, vb: RK.version(), ...extra }); }
/* a battle on this phone alone. d: { a, b, ta, tb, ha, hb, seed, nm, st: 'on', rk: true, loc: true, points, land } (ranked.js keeps it in the save) */
export function openLocal(id, d) { P.local = { [id]: d }; delete P.L[id]; localStep(id); openView(id); }
export const onScreen = (id) => P.showing === id;
export const recheck = () => sync(P.docs);
export const gone = (id) => !!P.synced && !P.docs[id];
export const dropLocal = (id) => { if (P.showing === id) closeView(); delete P.local[id]; delete P.L[id]; updateChip(); };
function localStep(id) {
  const d = P.local[id], l = L(id); l.seed = d.seed; l.checked = true;
  for (;;) {
    const { st, log } = replay(d.ta, d.tb, d.ha, d.hb, d.seed, R(d)); l.state = st; l.log = log; l.resolved = d.ha.length;
    if (st.over || st.need.a !== 'wait') break;
    d.hb.push(RK.pick(d, st)); d.ha.push('w');                    // my Uni still stands: only the opponent sends in the next one
  }
  l.myTurn = !l.state.over && d.st === 'on';
  if (l.state.over && d.st === 'on') { d.st = 'done'; d.why = 'ko'; d.win = l.state.winner ? d[l.state.winner] : ''; }
}
function localPick(id, c) { const d = P.local[id], ai = RK.pick(d, L(id).state); d.ha.push(c); d.hb.push(ai); localStep(id); RK.saved(id, d); if (d.st === 'done') RK.ended(id, d, resultOf(id, d)); render(); }   // the game chooses without seeing my choice
export const decline = (id) => upd(id, { st: 'no', why: 'declined' }).catch(() => H.toast("Couldn't answer right now"));
export const cancel = (id) => upd(id, { st: 'no', why: 'cancelled' }).catch(() => H.toast("Couldn't cancel right now"));
export function forfeit(id) {
  const d = P.docs[id]; if (!d) return;
  return H.X.modal(d.rk ? RK.giveUp()[0] : 'Give up this battle?', d.rk ? RK.giveUp()[1] : `${H.name(foeUid(d))} wins.`, [{ label: 'Give up', value: 1, cls: 'danger' }, { label: 'Keep fighting', value: 0 }])
    .then((ok) => { if (!ok || !d.loc) return ok; d.st = 'done'; d.why = 'forfeit'; d.win = d.b; L(id).myTurn = false; RK.ended(id, d, 'loss'); render(); })
    .then((ok) => ok && upd(id, { st: 'done', win: d[other(mySide(d))], why: 'forfeit' }).catch(() => H.toast("Couldn't do that right now")));
}
const canClaim = (d) => { const s = mySide(d), f = other(s); return clock(d) - (d.at || 0) > turnSecs(d) * 1000 + 2000 && ((d['c' + s]?.n || 0) > (d['c' + f]?.n || 0) || (d['h' + s] || []).length > (d['h' + f] || []).length); };
function claim(id) { upd(id, { st: 'done', win: H.uid(), why: 'timeout' }).catch((e) => H.toast(e?.code === 'permission-denied' ? 'Not yet: they still have time' : "Couldn't do that right now")); }

/* ---------- the list in Social > Battle & Trade ---------- */
const agoText = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
export function panelHtml() {
  const me = H.uid(), so = H.soc(), docs = Object.entries(P.docs);
  const inv = docs.filter(([, d]) => d.st === 'invite' && d.b === me && !d.rk && !expired(d));
  const mine = docs.filter(([, d]) => d.st === 'invite' && d.a === me && !d.rk);
  const on = docs.filter(([, d]) => d.st === 'on');
  const row = (fid, inner, btns) => `<div class="row socRow">${H.portrait(fid, 48)}<div class="info"><div class="name">${esc(H.name(fid))}</div><div class="sub">${inner}</div></div><div class="socActs">${btns}</div></div>`;
  let h = RK?.panelRow?.() || '';
  if (on.length) h += `<h4>Battling now</h4>` + on.map(([id, d]) => row(foeUid(d), P.L[id]?.myTurn ? '<b class="socHot">Your move!</b>' : 'Waiting for their move', `<button class="btn gold" data-pv-open="${esc(id)}">Open</button>`)).join('');
  if (inv.length) h += `<h4>Challenges for you</h4>` + inv.map(([id, d]) => row(d.a, `Team of ${d.ta.length} · best Lv ${Math.max(...d.ta.map((u) => u.lvl))}`, `<button class="btn gold" data-pv-acc="${esc(id)}">Battle!</button><button class="btn" data-pv-dec="${esc(id)}">Not now</button>`)).join('');
  if (mine.length) h += `<h4>Your challenges</h4>` + mine.map(([id, d]) => row(d.b, expired(d) ? 'No answer in time' : `Sent ${agoText(d.at)}`, `<button class="btn" data-pv-can="${esc(id)}">${expired(d) ? 'Clear' : 'Cancel'}</button>`)).join('');
  const log = so.battleLog || [];
  h += `<h4>Battle history</h4>` + (log.length ? `<div class="socHist">${log.slice(0, 12).map((b) => `<div class="socHistRow"><span class="socRes ${b.res}">${{ win: 'Won', loss: 'Lost', draw: 'Draw', none: 'No result' }[b.res] || ''}</span><span>vs ${esc(b.who)}</span><span class="sub">${b.why === 'forfeit' ? 'forfeit · ' : b.why === 'timeout' ? 'timed out · ' : ''}${agoText(b.at)}</span></div>`).join('')}</div>` : '<p class="note">No friend battles yet. Challenge a friend: it works at any distance.</p>');
  return h;
}
export function wirePanel(root) {
  const on = (sel, f) => root.querySelectorAll(sel).forEach((b) => b.onclick = () => f(Object.values(b.dataset)[0]));
  on('[data-pv-open]', (id) => { H.X.closeSheet(); openView(id); });
  on('[data-pv-ranked]', () => RK?.open());
  on('[data-pv-acc]', (id) => accept(id));
  on('[data-pv-dec]', (id) => decline(id));
  on('[data-pv-can]', (id) => { const d = P.docs[id]; if (d && expired(d)) ref(id).update({ st: 'no', why: 'cancelled', at: H.db().now() }).catch(() => ref(id).delete().catch(() => {})); else cancel(id); });
}

/* =============================== the battle screen =============================== */
let el = null;
function build() {
  if (el) return el;
  el = document.createElement('div'); el.id = 'pvp'; el.className = 'hidden';
  el.innerHTML = `<div class="screen" id="pvTop"><div class="pvBar"><span id="pvVs"></span><span id="pvTimer"></span><button class="btn" id="pvMin" aria-label="Hide the battle">Hide</button></div>
    <div class="bsprite" id="pvFoeSpr"></div><div class="bsprite" id="pvMeSpr"></div>
    <div class="ibox" id="pvFoeBox"></div><div class="ibox" id="pvMeBox"></div><div id="pvText"></div><div class="bInfo" id="pvInfo"></div></div>
    <div class="screen" id="pvBot"></div>`;
  document.body.appendChild(el);
  $('#pvMin', el).onclick = () => { P.min = true; el.classList.add('hidden'); updateChip(); };
  tapBoxes($('#pvFoeBox', el), $('#pvMeBox', el));   // tap a box: full look and back
  $('#pvTop', el).addEventListener('pointerdown', (e) => { if (e.target.id !== 'pvMin' && P.say) P.say(); });
  return el;
}
function updateChip() {
  let chip = document.getElementById('pvChip');
  const id = activeId(); const need = id && P.L[id]?.myTurn;
  if (!id || (P.showing === id && !P.min)) { chip?.remove(); return; }
  if (!chip) { chip = document.createElement('button'); chip.id = 'pvChip'; chip.className = 'chip'; document.body.appendChild(chip); }
  chip.textContent = need ? `Battle vs ${foeName(docOf(id))}: your move!` : `Battle vs ${foeName(docOf(id))}`;
  chip.classList.toggle('hot', !!need);
  chip.onclick = () => openView(id);
}
export function openView(id) {
  const d = docOf(id); if (!d) return;
  if (H.X.inBattle()) return H.toast('Finish your wild battle first');
  if (!document.getElementById('sheet')?.classList.contains('hidden')) H.X.closeSheet();
  build(); if (P.showing !== id) shrinkBoxes($('#pvFoeBox', el), $('#pvMeBox', el)); P.showing = id; P.min = false; el.classList.remove('hidden');
  const l = L(id); l.shown = Math.min(l.shown, l.resolved);   // show the latest turns again from where this phone left off
  if (l.resolved - l.shown > 2) l.shown = l.resolved;         // far behind (or opening mid-way): jump to now
  l.view = null;
  clearInterval(P.timer); P.timer = setInterval(tick, 1000);
  updateChip(); render();
}
export function closeBattle(id) { if (P.showing === id) closeView(); }
function closeView() { if (el) el.classList.add('hidden'); P.showing = null; clearInterval(P.timer); updateChip(); H.refresh(); }
function tick() {
  const id = P.showing; const d = docOf(id); if (!d || d.st !== 'on') return; drawTimer(d);
  if (d.rk && !d.loc) {   // ranked keeps going by itself: out of time, the game picks for you; when the other player is gone, you win
    if (canClaim(d)) once(id, 'claim' + L(id).resolved, () => upd(id, { st: 'done', win: H.uid(), why: 'timeout' }));
    else if (L(id).myTurn && !L(id).playing && clock(d) - (d.at || 0) > (turnSecs(d) - 4) * 1000) { const n = L(id).resolved + 1, c = RK.pick(d, L(id).state, mySide(d)); L(id).myTurn = false; once(id, 'c' + n, () => commitChoice(id, n, c)).then(() => render()); }
  }
}

/* a picture of each side at a given point (view = shown state, not necessarily the latest) */
function viewState(id) {
  const l = L(id), d = docOf(id);
  if (!l.view) { l.view = l.seed ? replay(d.ta, d.tb, (d.ha || []).slice(0, l.shown), (d.hb || []).slice(0, l.shown), l.seed, R(d)).st : newState(d.ta, d.tb, R(d)); }
  return l.view;
}
const uName = (u) => u.nick || SPECIES()[u.sid]?.name || '?';
const uPower = (u) => H?.X?.power ? H.X.power(u) : 0;   // Uni Power (view only: never part of the battle maths)
function infoBox(u, mine, sd, d) {   // js/battle-boxes.js
  const dots = sd.team.map((x, i) => `<i class="pvDot ${x.hp > 0 ? '' : 'out'} ${i === sd.act ? 'on' : ''}"></i>`).join('');
  return boxHtml({ name: esc(uName(u)) + (u.shiny ? ART.shinyBadge(14) : ''), lvl: u.lvl, types: R(d).typesOf(u), chip: STA.chip(u), power: d.rk ? 0 : uPower(u), hp: u.hp, max: u.max, mine, extra: `<div class="pvDots">${dots}</div>` });
}
function drawSides(id, vs) {
  const d = docOf(id), s = mySide(d), f = other(s);
  const me = cur(vs, s), foe = cur(vs, f);
  $('#pvFoeBox', el).innerHTML = infoBox(foe, false, vs[f], d); $('#pvMeBox', el).innerHTML = infoBox(me, true, vs[s], d);
  $('#pvInfo', el).innerHTML = infoLine({ types: R(d).typesOf(foe) });
  const fk = foe.sid + foe.shiny + vs[f].act, mk = me.sid + me.shiny + vs[s].act;
  if ($('#pvFoeSpr', el).dataset.k !== fk) { $('#pvFoeSpr', el).dataset.k = fk; $('#pvFoeSpr', el).innerHTML = ART.uni(SPECIES()[foe.sid], { shiny: foe.shiny }); }
  if ($('#pvMeSpr', el).dataset.k !== mk) { $('#pvMeSpr', el).dataset.k = mk; $('#pvMeSpr', el).innerHTML = ART.uni(SPECIES()[me.sid], { shiny: me.shiny, back: true }); }
  $('#pvFoeSpr', el).classList.toggle('faint', foe.hp <= 0); $('#pvMeSpr', el).classList.toggle('faint', me.hp <= 0);
  const land = d.land || H.X.S()?.faction;
  const [b1, b2] = LANDS[land]?.battleBg || ['#6a8ac8', '#cfe0f0'];
  $('#pvTop', el).style.setProperty('--b1', b1); $('#pvTop', el).style.setProperty('--b2', b2);
  const bg = sceneCss(land), top = $('#pvTop', el); if (bg && top.dataset.bg !== bg.background) { top.dataset.bg = bg.background; Object.assign(top.style, bg); }
}
function drawTimer(d) {
  const t = $('#pvTimer', el); if (!t) return; if (d.loc) { t.textContent = ''; return; }
  const left = Math.max(0, Math.ceil(turnSecs(d) - (clock(d) - (d.at || 0)) / 1000));
  const id = P.showing, waitingOnFoe = !L(id).myTurn;
  t.textContent = waitingOnFoe ? `${foeName(d)}: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `You: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  t.classList.toggle('low', left < 20);
  const cl = $('#pvClaim', el); if (cl) cl.classList.toggle('hidden', !canClaim(d));
}
function say(text) {
  return new Promise((res) => {
    const t = $('#pvText', el); t.textContent = text; t.style.setProperty('--more', 1);
    const done = () => { clearTimeout(tm); t.style.setProperty('--more', 0); P.say = null; res(); };
    const tm = setTimeout(done, 900 + text.length * 14); P.say = done;
  });
}
const STAT = { atk: 'attack', def: 'defence', spd: 'agility' };
async function playTurns(id) {
  const l = L(id), d = docOf(id); if (!l.log || l.playing) return;
  l.playing = true;
  try {
    while (l.shown < l.resolved && P.showing === id) {
      const evs = l.log[l.shown] || []; const vs = viewState(id); const s = mySide(d);
      const who = (side) => (side === s ? '' : `${foeName(d)}'s `);
      // advance the shown state with the real engine so HP bars match exactly
      const next = replay(d.ta, d.tb, (d.ha || []).slice(0, l.shown + 1), (d.hb || []).slice(0, l.shown + 1), l.seed, R(d)).st;
      const tmp = JSON.parse(JSON.stringify(vs));
      for (const e of evs) {
        if (P.showing !== id) break;
        if (e.t === 'switch') { tmp[e.s].act = e.i; tmp[e.s].st = { atk: 0, def: 0, spd: 0 }; drawSides(id, tmp); await say(e.s === s ? `Go, ${uName(cur(tmp, e.s))}!` : `${foeName(d)} sent out ${uName(cur(tmp, e.s))}!`); }
        else if (e.t === 'use') { const spr = $(e.s === s ? '#pvMeSpr' : '#pvFoeSpr', el); spr.classList.add(e.s === s ? 'lungeR' : 'lungeL'); setTimeout(() => spr.classList.remove('lungeR', 'lungeL'), 220); await say(`${who(e.s)}${uName(cur(tmp, e.s))} used ${MOVES[e.m]?.name || e.m}!`); }
        else if (e.t === 'miss') await say('It missed!');
        else if (e.t === 'st') { const U = cur(tmp, e.s); if (e.k) U.status = { k: e.k, t: 0 }; else if (e.end) U.status = null; if (e.hp != null) U.hp = e.hp; drawSides(id, tmp); await say(`${who(e.s)}${STA.fill(e.msg, uName(cur(tmp, e.s)))}`); }
        else if (e.t === 'dmg') {
          cur(tmp, e.s).hp = e.hp; drawSides(id, tmp); const spr = $(e.s === s ? '#pvMeSpr' : '#pvFoeSpr', el); spr.classList.add('shake'); setTimeout(() => spr.classList.remove('shake'), 400);
          await sleep(350);
          if (e.crit) await say('A critical hit!');
          if (e.eff > 1) await say("It's super effective!"); else if (e.eff < 1) await say("It's not very effective...");
        }
        else if (e.t === 'drain') { cur(tmp, e.s).hp = e.hp; drawSides(id, tmp); await say(`${who(e.s)}${uName(cur(tmp, e.s))} drained some energy!`); }
        else if (e.t === 'heal') { cur(tmp, e.s).hp = e.hp; drawSides(id, tmp); await say(`${who(e.s)}${uName(cur(tmp, e.s))} feels refreshed!`); }
        else if (e.t === 'stat') { tmp[e.s].st[e.stat] += e.d; await say(`${who(e.s)}${uName(cur(tmp, e.s))}'s ${STAT[e.stat]} ${e.d > 0 ? 'rose' : 'fell'}${Math.abs(e.d) > 1 ? ' sharply' : ''}!`); }
        else if (e.t === 'faint') { cur(tmp, e.s).hp = 0; drawSides(id, tmp); await say(`${who(e.s)}${uName(cur(tmp, e.s))} fainted!`); }
        else if (e.t === 'over') await say(e.w === s ? 'You won the battle!' : e.w ? `${foeName(d)} won the battle!` : "It's a draw!");
      }
      l.shown++; l.view = next; drawSides(id, next);
    }
  } finally { l.playing = false; }
  if (P.showing === id) render();
}
function render() {
  const id = P.showing, d = docOf(id); if (!d || !el) return;
  const l = L(id), s = mySide(d);
  $('#pvVs', el).innerHTML = d.rk ? RK.title(d) : esc(`vs ${foeName(d)}`);
  const vs = viewState(id); drawSides(id, vs);
  if (l.shown < l.resolved && l.seed) { $('#pvBot', el).innerHTML = '<div class="pvWait">...</div>'; playTurns(id); return; }
  const bot = $('#pvBot', el);
  if (d.rk && (d.st === 'done' || d.st === 'no')) { $('#pvTimer', el).textContent = ''; bot.innerHTML = ''; return RK.show(id); }   // the ranked result screen
  if (d.st === 'done' || d.st === 'no') {
    const r = l.result || {};
    const title = { win: 'You won!', loss: 'You lost', draw: 'Draw', none: 'No result' }[r.res] || 'Battle over';
    const why = d.why === 'forfeit' ? (d.win === H.uid() ? `${H.name(foeUid(d))} gave up.` : 'You gave up.') : d.why === 'timeout' ? (d.win === H.uid() ? `${H.name(foeUid(d))} ran out of time.` : 'You ran out of time.') : d.why === 'mismatch' ? "The two games didn't agree, so this battle doesn't count." : '';
    $('#pvText', el).textContent = title;
    bot.innerHTML = `<div class="pvEnd"><h3>${esc(title)}</h3><p>${esc(why)}${r.xp ? ` Your team got ${r.xp} XP each.` : ''}</p><div class="btns"><button class="btn gold" id="pvRe">Rematch</button><button class="btn" id="pvClose">Close</button></div></div>`;
    $('#pvRe', bot).onclick = () => { const f = foeUid(d); closeView(); challenge(f); };
    $('#pvClose', bot).onclick = closeView;
    $('#pvTimer', el).textContent = '';
    return;
  }
  drawTimer(d);
  const need = l.state?.need?.[s] || 'pick';
  if (!l.myTurn) {
    bot.innerHTML = `<div class="pvWait"><span class="auSpin"></span> Waiting for ${esc(foeName(d))}...<div class="btns"><button class="btn gold hidden" id="pvClaim">They ran out of time: claim the win</button><button class="btn danger" id="pvFf">Give up</button></div></div>`;
    $('#pvClaim', bot).onclick = () => claim(id); $('#pvFf', bot).onclick = () => forfeit(id);
    if (!$('#pvText', el).textContent) $('#pvText', el).textContent = `Battle with ${foeName(d)}`;
    drawTimer(d); return;
  }
  const me = cur(vs, s), foe = cur(vs, other(s));
  const n = l.resolved + 1;
  const pick = (c) => { l.myTurn = false; if (d.loc) return localPick(id, c); bot.innerHTML = '<div class="pvWait"><span class="auSpin"></span> Locking in...</div>'; once(id, 'c' + n, () => commitChoice(id, n, c)).then(() => render()); };
  const switches = vs[s].team.map((u, i) => ({ u, i })).filter(({ u, i }) => u.hp > 0 && i !== vs[s].act);
  if (need === 'replace') {
    $('#pvText', el).textContent = 'Choose your next Uni!';
    bot.innerHTML = `<div class="bmenu">${switches.map(({ u, i }) => `<button class="bb unis sw" data-c="s${i}"><span>${esc(uName(u))} <small>Lv${u.lvl}</small></span>${typeChips(R(d).typesOf(u))}</button>`).join('')}</div>`;
  } else if (P.menu === 'switch') {
    bot.innerHTML = `<div class="bmenu">${switches.map(({ u, i }) => `<button class="bb unis sw" data-c="s${i}"><span>${esc(uName(u))} <small>${u.hp}/${u.max}</small></span>${typeChips(R(d).typesOf(u))}</button>`).join('')}<button class="bb back" id="pvBack">Back</button></div>`;
    $('#pvBack', bot).onclick = () => { P.menu = null; render(); };
  } else {
    $('#pvText', el).textContent = `What will ${uName(me)} do?`;
    bot.innerHTML = `<div class="bmenu">${me.moves.map((m, i) => { const mv = MOVES[m]; const eff = mv?.power ? effOf(R(d), mv.type, foe) : 1, r = damageRange(R(d), me, foe, m, vs[s].st.atk, vs[other(s)].st.def); return `<button class="bb mv" style="background:${TYPES[mv?.type]?.colour || '#888'}" data-c="m${i}">${esc(mv?.name || m)}<small>${TYPES[mv?.type]?.label || ''}${eff > 1 ? ' · strong' : eff < 1 ? ' · weak' : ''}</small><small class="dmg">${damageLabel(r, foe.hp)}</small></button>`; }).join('')}
      <button class="bb unis" id="pvSw" ${switches.length ? '' : 'disabled'}>Switch</button><button class="bb run" id="pvFf">Give up</button></div>`;
    $('#pvSw', bot).onclick = () => { P.menu = 'switch'; render(); };
    $('#pvFf', bot).onclick = () => forfeit(id);
  }
  bot.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { P.menu = null; pick(b.dataset.c); });
}

function injectCss() {
  if (document.getElementById('pvpCss')) return;
  const st = document.createElement('style'); st.id = 'pvpCss';
  st.textContent = `
#pvp{position:fixed;inset:0;z-index:33;display:flex;flex-direction:column;background:#1a1426;padding:calc(env(safe-area-inset-top) + 6px) 8px calc(env(safe-area-inset-bottom) + 8px);gap:8px}
#pvTop{flex:1.25;min-height:280px;max-height:62vh;background:linear-gradient(var(--b1,#6a8ac8),var(--b2,#cfe0f0))}
#pvTop .pvBar{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:8px;padding:6px 8px;z-index:3}
#pvVs{background:#2a2238;color:#fff;border:2.5px solid #0c0a10;border-radius:10px;padding:2px 10px;font-weight:700;font-size:14px}
#pvTimer{margin-left:auto;background:#fffaf0;color:#1e1a24;border:2.5px solid #0c0a10;border-radius:10px;padding:2px 8px;font-weight:700;font-size:13px;font-variant-numeric:tabular-nums}
#pvTimer:empty{display:none}#pvTimer.low{background:#e8402a;color:#fff}
#pvMin{min-height:32px;padding:2px 10px;font-size:13px}
#pvFoeSpr{right:8%;top:16%;width:min(34%,180px);aspect-ratio:1;max-height:calc(84% - 150px)}   /* stays above your info box on a short screen */
#pvMeSpr{left:6%;bottom:22%;width:min(40%,210px);aspect-ratio:1;max-height:calc(78% - 114px)}   /* stays below the opponent's box on a short screen */
#pvFoeBox{left:3%;top:max(14%,48px)}#pvMeBox{right:3%;bottom:calc(max(20%,68px) + 6px)}
.pvDots{display:flex;gap:4px;margin-top:3px}.pvDot{width:10px;height:10px;border-radius:50%;background:#e8402a;border:2px solid #0c0a10}.pvDot.out{background:#6a6070}.pvDot.on{outline:2px solid #ffd84a}
#pvText{position:absolute;left:0;right:0;bottom:0;background:#2a2238;color:#fff;border-top:4px solid #0c0a10;padding:6px 14px 20px;min-height:20%;font-size:17px;font-weight:500;line-height:1.3;display:flex;align-items:center;z-index:2}
@media (max-height:720px){#pvText{font-size:15px;line-height:1.25}}
#pvText:after{content:'';position:absolute;right:12px;bottom:8px;border:7px solid transparent;border-top-color:#ffd84a;opacity:var(--more,0)}
#pvBot{flex:1;background:repeating-linear-gradient(45deg,#2f2742 0 10px,#2a2238 10px 20px);display:grid;padding:10px;gap:10px;color:#fff}
.pvWait,.pvEnd{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;font-weight:600}
.pvEnd h3{margin:0;font-size:28px;color:#ffd84a}.pvEnd p{margin:0;opacity:.9}
#pvChip{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 58px);z-index:41;padding:8px 14px}
#pvChip.hot{background:#ffd84a;animation:pvPulse 1.2s ease-in-out infinite}
@keyframes pvPulse{50%{transform:translateX(-50%) scale(1.06)}}
.pvPickRow.sel{border-color:#ffd84a;background:color-mix(in srgb,#ffd84a 22%,var(--panel2))}
.pvTick{width:26px;height:26px;border-radius:8px;border:2.5px solid var(--line);flex:none}
.pvPickRow.sel .pvTick{background:#ffd84a;box-shadow:inset 0 0 0 4px var(--panel2)}`;
  document.head.appendChild(st);
}
export const _test = { L, P };
