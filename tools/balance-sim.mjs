/* =====================================================================
   UNIS — BALANCE SIMULATOR (Monte Carlo)
   Run:   node tools/balance-sim.mjs            (uses js/data.js)
          node tools/balance-sim.mjs path/to/data.js [hours] [seed]
   Reads the live tables from data.js and plays thousands of simulated
   minutes. It mirrors the formulas in js/game.js (spawnWild, catchChance,
   fleeChance, doMove, giveXP, openChest). If you change one of those
   functions in game.js, change its copy here too (search "MIRROR").
   Prints: spawn tier mix, Unis on screen, encounters/hour, catch odds,
   battle difficulty, levelling speed and the coin/heal economy.
   ===================================================================== */
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataPath = process.argv[2] || path.join(here, '../js/data.js');
const HOURS = +process.argv[3] || 20;
let seed = +process.argv[4] || 12345;
const D = vm.runInNewContext(fs.readFileSync(dataPath, 'utf8') +
  ";({RARITY,SHINY,TYPES,TYPE_CHART,MOVES,ITEMS,START_ITEMS,LANDS,PARK,PORTALS,UNIS,TUNING,EVO_FORMS:typeof EVO_FORMS!=='undefined'?EVO_FORMS:[],EVOLUTIONS:typeof EVOLUTIONS!=='undefined'?EVOLUTIONS:null,MYTHICALS:typeof MYTHICALS!=='undefined'?MYTHICALS:[],MYTHIC:typeof MYTHIC!=='undefined'?MYTHIC:{},ALL_UNIS:typeof ALL_UNIS!=='undefined'?ALL_UNIS:UNIS,UNIBOX:typeof UNIBOX!=='undefined'?UNIBOX:null})", {});
const { RARITY, SHINY, TYPE_CHART, MOVES, ITEMS, START_ITEMS, LANDS, PARK, PORTALS, UNIS, TUNING, EVO_FORMS, EVOLUTIONS, MYTHICALS, MYTHIC, ALL_UNIS, UNIBOX } = D;
const { powerCalc, firstMover } = await import('../js/unibox.js');   // the game's own Uni Power + turn-order code (no copy to keep in step)
const SPECIES = Object.fromEntries([...UNIS, ...EVO_FORMS, ...MYTHICALS].map((u) => [u.id, u]));   // base Unis + evolved forms + mythicals

/* ---------- helpers (MIRROR game.js) ---------- */
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rand = (a, b) => a + random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const pickWeighted = (list, w) => { const tot = list.reduce((s, x) => s + w(x), 0); let r = random() * tot; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; };
const W = TUNING.worldSize;
function inOval(x, y, a) { const dx = (x - a.x) / a.rx, dy = (y - a.y) / a.ry; return dx * dx + dy * dy <= 1; }
function segInfo(x, y, [ax, ay], [bx, by]) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy; const t = clamp(((x - ax) * vx + (y - ay) * vy) / L, 0, 1); return { d: dist(x, y, ax + vx * t, ay + vy * t), t }; }
function landAt(x, y) {
  for (const [id, L] of Object.entries(LANDS)) if (L.area && inOval(x, y, L.area)) return id;
  if (inOval(x, y, PARK.plaza)) return 'hub';
  for (const p of PORTALS) { const s = segInfo(x, y, p.from, p.to); if (s.d <= p.width / 2) return s.t < .5 ? 'hub' : p.land; }
  return null;
}
function stats(u) {
  const b = SPECIES[u.sid].base, L = u.lvl;
  return { hp: Math.floor(b.hp * 2 * L / 100 + L + 10), atk: Math.floor(b.atk * 2 * L / 100 + 5), def: Math.floor(b.def * 2 * L / 100 + 5), spd: Math.floor(b.spd * 2 * L / 100 + 5) };
}
const movesAt = (sid, lvl) => [...new Set(SPECIES[sid].learnset.filter(([l]) => l <= lvl).map(([, m]) => m))].slice(-4);
const makeUni = (sid, lvl) => { const u = { sid, lvl, xp: 0, moves: movesAt(sid, lvl), hp: 0 }; u.hp = stats(u).hp; return u; };
const hpLoss = (u) => 1 - clamp(u.hp / stats(u).hp, 0, 1);
const effOf = (type, def) => SPECIES[def.sid].types.reduce((m, t) => m * ((TYPE_CHART[type] || {})[t] ?? 1), 1);
const STAGE = (s) => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
const line = (t) => console.log('\n=== ' + t + ' ' + '='.repeat(Math.max(0, 66 - t.length)));

/* MIRROR the wild level line in spawnWild */
const wildLevel = (avg, tier) => clamp(avg + (TUNING.wildLevelOffset || 0) + randi(-TUNING.wildLevelSpread, TUNING.wildLevelSpread) + (RARITY[tier].lvlBump || 0), 2, 100);
/* MIRROR spawnWild: tier first, then a Uni of that tier in the land under the spawn point */
function spawnWild(G, avgLvl, near = true, landOnly = null) {
  const [r0, r1] = near ? TUNING.spawnRing : TUNING.lureRing;
  for (let tries = 0; tries < 30; tries++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(r0 * r0, r1 * r1));
    const x = clamp(G.px + Math.cos(a) * d, 40, W - 40), y = clamp(G.py + Math.sin(a) * d, 60, W - 40);
    const land = landAt(x, y); if (!land || (landOnly && land !== landOnly)) continue;
    if (G.wild.some((w) => dist(w.x, w.y, x, y) < TUNING.spawnSpacing)) continue;
    let pool = UNIS.filter((u) => u.land === land); if (!pool.length) continue;
    // MIRROR js/mythic.js pool(): the land's mythical joins the pool when none is on the map and the cooldown is over
    if (!G.wild.some((w) => SPECIES[w.sid].rarity === 'mythical') && G.t >= (G.mythNext || 0)) pool = pool.concat(MYTHICALS.filter((m) => m.land === land));
    const tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => RARITY[r].weight);
    const sp = pickWeighted(pool.filter((u) => u.rarity === tier), (u) => u.spawnWeight ?? 1);
    const lvl = wildLevel(avgLvl, tier);
    const life = TUNING.wildLife * rand(1 - TUNING.wildLifeJitter, 1 + TUNING.wildLifeJitter);
    const w = { x, y, sid: sp.id, land, lvl, shiny: random() < 1 / SHINY.odds, born: G.t, life };
    if (tier === 'mythical') { w.life = rand(...(MYTHIC.life || [900, 1200])); G.mythNext = G.t + (MYTHIC.cooldownHours ?? 2) * 3600; }
    G.wild.push(w); return w;
  }
  return null;
}
/* MIRROR spawnChest */
function spawnChest(G) {
  if (G.chests.length >= TUNING.maxChests) {
    const far = G.chests.reduce((a, c) => dist(c.x, c.y, G.px, G.py) > dist(a.x, a.y, G.px, G.py) ? c : a);
    if (dist(far.x, far.y, G.px, G.py) < TUNING.chestRecycleDist) return;
    G.chests = G.chests.filter((c) => c !== far);
  }
  for (let tries = 0; tries < 30; tries++) {
    const nearby = random() < .6, a = rand(0, 7), d = rand(TUNING.chestNear[0], TUNING.chestNear[1]);
    const x = nearby ? clamp(G.px + Math.cos(a) * d, 50, W - 50) : rand(60, W - 60), y = nearby ? clamp(G.py + Math.sin(a) * d, 70, W - 50) : rand(80, W - 60);
    const land = landAt(x, y); if (!land || G.chests.some((c) => dist(c.x, c.y, x, y) < 120)) continue;
    G.chests.push({ x, y, land }); return;
  }
}
/* MIRROR openChest */
function openChest(land, items) {
  const L = LANDS[land], got = {};
  for (const [id, mn, mx] of TUNING.chestAlways || []) got[id] = (got[id] || 0) + randi(mn, mx);
  const rolls = randi(TUNING.chestRolls[0], TUNING.chestRolls[1]);
  for (let i = 0; i < rolls; i++) { const [id, , mn, mx] = pickWeighted(L.chest.loot, (r) => r[1]); got[id] = (got[id] || 0) + randi(mn, mx); }
  for (const [id, n] of Object.entries(got)) items[id] = (items[id] || 0) + n;
  return got;
}
/* MIRROR catchChance / fleeChance */
function catchChance(foe, coin, ring = 1, berry = null) {
  const sp = SPECIES[foe.sid], R = RARITY[sp.rarity], it = ITEMS[coin];
  const hpF = 1 + (TUNING.lowHpCatchBonus - 1) * Math.pow(hpLoss(foe), TUNING.lowHpCatchCurve);
  const landF = it.land && it.land === sp.land ? (it.landBonus || 1) : 1;
  return clamp((sp.catch ?? R.catch) * hpF * it.mult * landF * ring * (berry ? berry.mult : 1), .01, .97);
}
function fleeChance(foe, berry = null) {
  const sp = SPECIES[foe.sid], base = sp.flee ?? RARITY[sp.rarity].flee;
  const weak = 1 - TUNING.lowHpFleeCut * Math.pow(hpLoss(foe), TUNING.lowHpFleeCurve);
  return clamp(base * weak * (berry ? berry.flee : 1), 0, 1);
}
/* MIRROR doMove (damage, accuracy, crits, drain/heal/buffs) */
function doMove(A, D, aSt, dSt, mId) {
  const mv = MOVES[mId];
  if (random() * 100 >= mv.acc) return;
  if (mv.power > 0) {
    const as = stats(A), ds = stats(D), L = A.lvl;
    const atk = as.atk * STAGE(aSt.atk), def = ds.def * STAGE(dSt.def);
    const stab = SPECIES[A.sid].types.includes(mv.type) ? 1.25 : 1, eff = effOf(mv.type, D), crit = random() < 1 / 16 ? 1.5 : 1;
    const dmg = Math.max(1, Math.floor((Math.floor(Math.floor(2 * L / 5 + 2) * mv.power * atk / def / 50) + 2) * stab * eff * crit * rand(.85, 1)));
    D.hp = Math.max(0, D.hp - dmg);
    if (mv.effect?.drain) A.hp = Math.min(stats(A).hp, A.hp + Math.max(1, Math.floor(dmg * mv.effect.drain)));
  }
  const ef = mv.effect || {};
  if (ef.heal) A.hp = Math.min(stats(A).hp, A.hp + Math.floor(stats(A).hp * ef.heal));
  if (ef.buff) aSt[ef.buff] = clamp(aSt[ef.buff] + ef.stages, -4, 4);
  if (ef.debuff) dSt[ef.debuff] = clamp(dSt[ef.debuff] - ef.stages, -4, 4);
}
/* MIRROR foeChoice */
function foeChoice(foe) {
  const ms = foe.moves, hp = foe.hp / stats(foe).hp;
  const heal = ms.find((m) => MOVES[m].effect?.heal); if (heal && hp < .4 && random() < .6) return heal;
  return ms[randi(0, ms.length - 1)];
}
/* a sensible player: best expected damage, but holds back when trying to catch */
function myChoice(me, foe, gentle) {
  let best = null, bv = -1;
  for (const m of me.moves) {
    const mv = MOVES[m]; if (!mv.power) continue;
    let v = mv.power * mv.acc / 100 * (SPECIES[me.sid].types.includes(mv.type) ? 1.25 : 1) * effOf(mv.type, foe);
    if (gentle) v = -Math.abs(v - 45);           // pick a mid-strength hit so it doesn't faint
    if (v > bv) { bv = v; best = m; }
  }
  return best || me.moves[0];
}
/* one wild battle. mode 'ko' = fight to the end, 'catch' = weaken below catchAt then return */
function battle(me, foe, mode, catchAt = .5) {
  const st = { me: { atk: 0, def: 0, spd: 0 }, foe: { atk: 0, def: 0, spd: 0 } }; let turns = 0;
  while (me.hp > 0 && foe.hp > 0 && turns < 40) {
    if (mode === 'catch' && foe.hp / stats(foe).hp <= catchAt) return { result: 'weak', turns };
    turns++;
    const my = myChoice(me, foe, mode === 'catch' && foe.hp / stats(foe).hp < .8), fm = foeChoice(foe);
    const mySpd = stats(me).spd * STAGE(st.me.spd), foeSpd = stats(foe).spd * STAGE(st.foe.spd);
    const myPri = MOVES[my].effect?.priority || 0, foePri = MOVES[fm].effect?.priority || 0;
    const meFirst = myPri !== foePri ? myPri > foePri : mySpd === foeSpd ? random() < .5 : mySpd > foeSpd;
    if (meFirst) { doMove(me, foe, st.me, st.foe, my); if (foe.hp > 0) doMove(foe, me, st.foe, st.me, fm); }
    else { doMove(foe, me, st.foe, st.me, fm); if (me.hp > 0) doMove(me, foe, st.me, st.foe, my); }
  }
  return { result: foe.hp <= 0 ? 'win' : me.hp <= 0 ? 'lose' : 'stall', turns };
}
/* a throw: 85% of throws land; ring results 40% none, 35% nice, 20% great, 5% excellent */
const throwRing = () => { const r = random(); return r < .4 ? 1 : r < .75 ? TUNING.ringBonus.nice : r < .95 ? TUNING.ringBonus.great : TUNING.ringBonus.excellent; };

/* ======================= 1. spawn tier mix ======================= */
line('1. Spawn tier mix (200,000 spawns per land, any spot in the land)');
{
  const tiers = Object.keys(RARITY), rows = [];
  for (const land of Object.keys(LANDS)) {
    const c = Object.fromEntries(tiers.map((t) => [t, 0])); let bad = 0;
    const G = { px: LANDS[land].x, py: LANDS[land].y, wild: [], t: 0 };
    for (let i = 0; i < 200000; i++) {
      G.wild.length = 0; G.mythNext = 0;   // raw odds per spawn (the cooldown is measured in section 8)
      const w = spawnWild(G, 15); if (!w) continue;
      c[SPECIES[w.sid].rarity]++; if (SPECIES[w.sid].land !== landAt(w.x, w.y)) bad++;
    }
    const n = Object.values(c).reduce((a, b) => a + b, 0);
    rows.push(land.padEnd(7) + tiers.map((t) => `${t.slice(0, 4)} ${pct(c[t] / n, 2).padStart(6)}`).join('  ') + `   wrong-land spawns: ${bad}`);
  }
  console.log(rows.join('\n'));
  const tot = tiers.reduce((s, t) => s + RARITY[t].weight, 0);
  console.log('target  ' + tiers.map((t) => `${t.slice(0, 4)} ${pct(RARITY[t].weight / tot, 2).padStart(6)}`).join('  '));
}

/* ======================= 2. a walking session ======================= */
/* The player wanders the park. Wild Unis within 300 units are walked to
   and battled (60 s each); chests within 300 are opened (5 s). */
function session(speed, hours, label) {
  const G = { px: PARK.start[0], py: PARK.start[1], wild: [], chests: [], t: 0 }, dt = 1;
  let lastSpawn = 0, lastChest = 0, busy = 0, goal = null, wander = null;
  const tally = { spawns: 0, tiers: {}, onScreen: 0, onScreen360: 0, samples: 0, enc: 0, encT: {}, chests: 0, shiny: 0, legSeen: 0, legEnc: 0, lands: {} };
  const randomPoint = () => { for (;;) { const x = rand(200, 1800), y = rand(200, 1800); if (landAt(x, y)) return [x, y]; } };
  const end = hours * 3600;
  while (G.t < end) {
    G.t += dt;
    if (busy > 0) { busy -= dt; continue; }
    // spawns (MIRROR update)
    if (G.t - lastSpawn > TUNING.spawnEvery) { lastSpawn = G.t; if (G.wild.length < TUNING.maxWild) { const w = spawnWild(G, 15); if (w) { tally.spawns++; const r = SPECIES[w.sid].rarity; tally.tiers[r] = (tally.tiers[r] || 0) + 1; if (w.shiny) tally.shiny++; if (r === 'legendary') tally.legSeen++; } } }
    if (G.t - lastChest > TUNING.chestEvery) { lastChest = G.t; spawnChest(G); }
    G.wild = G.wild.filter((w) => G.t - w.born < (w.life || TUNING.wildLife) && dist(w.x, w.y, G.px, G.py) < TUNING.despawnDist);
    if (G.t % 5 === 0) { tally.samples++; for (const w of G.wild) { const d = dist(w.x, w.y, G.px, G.py); if (d < 250) tally.onScreen++; if (d < 360) tally.onScreen360++; } }
    const ld = landAt(G.px, G.py) || 'off'; tally.lands[ld] = (tally.lands[ld] || 0) + 1;
    // pick a goal: nearest wild, else nearest chest, else wander
    if (!goal || (goal.kind === 'w' && !G.wild.includes(goal.o)) || (goal.kind === 'c' && !G.chests.includes(goal.o))) {
      goal = null;   // walk to the nearest thing worth tapping: a wild Uni you want (3 in 5) or a chest
      for (const w of G.wild) if (w.skip === undefined) w.skip = random() < .4;
      const cands = [...G.wild.filter((o) => !o.skip).map((o) => ({ kind: 'w', o })), ...G.chests.map((o) => ({ kind: 'c', o }))]
        .filter((c) => dist(c.o.x, c.o.y, G.px, G.py) < 300).sort((a, b) => dist(a.o.x, a.o.y, G.px, G.py) - dist(b.o.x, b.o.y, G.px, G.py));
      goal = cands[0] || null;
    }
    const [tx, ty] = goal ? [goal.o.x, goal.o.y] : (wander = wander && dist(wander[0], wander[1], G.px, G.py) > 5 ? wander : randomPoint());
    const d = dist(G.px, G.py, tx, ty);
    if (goal && d <= TUNING.reach) {
      if (goal.kind === 'w') { G.wild = G.wild.filter((x) => x !== goal.o); tally.enc++; const r = SPECIES[goal.o.sid].rarity; tally.encT[r] = (tally.encT[r] || 0) + 1; if (r === 'legendary') tally.legEnc++; busy = 60; }
      else { G.chests = G.chests.filter((x) => x !== goal.o); tally.chests++; busy = 5; }
      goal = null; continue;
    }
    const s = Math.min(d, speed * dt); G.px += (tx - G.px) / d * s; G.py += (ty - G.py) / d * s;   // straight walking (paths ignored)
  }
  const h = hours;
  console.log(`\n${label}: walking ${speed} map units/s for ${h} h`);
  console.log(`  wild Unis spawned ${(tally.spawns / h).toFixed(0)}/h · on screen (within 250) avg ${(tally.onScreen / tally.samples).toFixed(1)} · within 360 avg ${(tally.onScreen360 / tally.samples).toFixed(1)}`);
  console.log(`  encounters ${(tally.enc / h).toFixed(1)}/h · chests opened ${(tally.chests / h).toFixed(1)}/h · legendaries spawned ${(tally.legSeen / h).toFixed(2)}/h, battled ${(tally.legEnc / h).toFixed(2)}/h · shinies: ${tally.shiny} seen, expected 1 per ${(SHINY.odds / (tally.spawns / h)).toFixed(0)} h at 1 in ${SHINY.odds}`);
  const tn = Object.values(tally.tiers).reduce((a, b) => a + b, 0);
  console.log('  spawn mix: ' + Object.keys(RARITY).map((t) => `${t} ${pct((tally.tiers[t] || 0) / tn, 2)}`).join(', '));
  return { encPerH: tally.enc / h, chestsPerH: tally.chests / h, encT: tally.encT, enc: tally.enc };
}
line('2. Walking sessions (spawn density, encounters, chests)');
const gps = session(2.6, HOURS, 'GPS mode (1.3 m/s walk)');
const exp = session(TUNING.walkSpeed, Math.max(2, HOURS / 4), 'Explore mode (tap to walk)');

/* ======================= 3. catch odds ======================= */
line('3. Catch odds, plain Ancient Coin, no ring, no berry');
{
  const rows = [['tier', 'HP', 'per throw', 'flee/breakout', 'caught before it flees', 'coins (avg)']];
  for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary']) for (const hp of [1, .5, .1]) {
    const sp = UNIS.find((u) => u.rarity === r && u.catch == null && u.flee == null);
    const foe = makeUni(sp.id, 15); foe.hp = Math.max(1, Math.round(stats(foe).hp * hp));
    const p = catchChance(foe, 'coin_ancient'), f = fleeChance(foe);
    const win = p / (p + (1 - p) * f), coins = 1 / (p + (1 - p) * f);
    rows.push([r, pct(hp, 0), pct(p), pct(f), pct(win), coins.toFixed(1)]);
  }
  for (const row of rows) console.log('  ' + row.map((c, i) => String(c).padEnd([10, 6, 11, 15, 24, 8][i])).join(''));
  const foe = makeUni(UNIS.find((u) => u.rarity === 'legendary').id, 15); foe.hp = Math.max(1, Math.round(stats(foe).hp * .1));
  const p = catchChance(foe, 'coin_gilded', TUNING.ringBonus.great, ITEMS.berry), f = fleeChance(foe, ITEMS.berry);
  console.log(`  legendary at 10% HP, Gilded Coin + Great ring + Calm Berry: ${pct(p)} per throw, flee ${pct(f)}, caught before it flees ${pct(p / (p + (1 - p) * f))}`);
}

/* ======================= 4. battles ======================= */
line('4. Wild battles (lead = a random starter, wild = a normal spawn for that level)');
{
  const starters = UNIS.filter((u) => u.starter);
  for (const L of [5, 12, 20, 30]) {
    let wins = 0, lost = 0, turns = 0; const N = 4000;
    for (let i = 0; i < N; i++) {
      const me = makeUni(starters[randi(0, starters.length - 1)].id, L);
      const land = Object.keys(LANDS)[randi(0, 4)], pool = UNIS.filter((u) => u.land === land);
      const tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => RARITY[r].weight), sp = pickWeighted(pool.filter((u) => u.rarity === tier), () => 1);
      const foe = makeUni(sp.id, wildLevel(L, tier));
      const r = battle(me, foe, 'ko'); if (r.result === 'win') wins++; turns += r.turns; lost += hpLoss(me);
    }
    console.log(`  level ${String(L).padEnd(3)} win ${pct(wins / N)} · lead loses ${pct(lost / N, 0)} of its HP per battle · ${(turns / N).toFixed(1)} turns`);
  }
}

/* ======================= 5. levelling ======================= */
line('5. Levelling (team of 6, GPS-mode encounter rate)');
{
  console.log('  XP to next level: ' + [5, 10, 15, 20, 25, 30, 40, 50].map((l) => `L${l} ${TUNING.xpCurve(l)}`).join(' · '));
  const encPerH = gps.encPerH, tiers = Object.keys(RARITY);
  // the player either rotates the lead every 10 encounters, or keeps one favourite lead.
  // The lead gets the winner's XP; the rest of the team get TUNING.teamXpShare of battle wins.
  for (const swap of [true, false]) {
    const team = Array.from({ length: 6 }, () => ({ lvl: 5, xp: 0 }));
    const give = (u, amt) => { u.xp += amt; while (u.xp >= TUNING.xpCurve(u.lvl) && u.lvl < 100) { u.xp -= TUNING.xpCurve(u.lvl); u.lvl++; } };
    const marks = {}; let t = 0, lead = 0;
    for (let e = 0; t < 60; e++) {
      t = e / encPerH;
      const avg = Math.round(team.reduce((s, u) => s + u.lvl, 0) / 6), tier = pickWeighted(tiers, (r) => RARITY[r].weight), foeLvl = wildLevel(avg, tier);
      const catchIt = random() < .5, xp = Math.round(((catchIt ? 14 : 10) + foeLvl * 6) * RARITY[tier].xp);
      give(team[lead], xp); if (!catchIt) for (const u of team) if (u !== team[lead]) give(u, Math.round(xp * TUNING.teamXpShare));
      if (swap && e % 10 === 9) lead = (lead + 1) % 6;
      const top = Math.max(...team.map((u) => u.lvl));
      for (const L of [10, 15, 20, 25, 30, 35, 40]) if (top >= L && !marks[L]) marks[L] = t;
      for (const L of [10, 15, 20, 25, 30]) if (avg >= L && !marks['avg' + L]) marks['avg' + L] = t;
    }
    console.log(swap ? `  rotating the lead (${encPerH.toFixed(0)} encounters/h, half caught, half beaten):` : '  always the same lead:');
    console.log('    best Uni reaches: ' + [10, 15, 20, 25, 30, 35, 40].map((L) => `L${L} ${marks[L] ? marks[L].toFixed(1) + ' h' : '60+ h'}`).join(' · '));
    console.log('    team average:     ' + [10, 15, 20, 25, 30].map((L) => `L${L} ${marks['avg' + L] ? marks['avg' + L].toFixed(1) + ' h' : '60+ h'}`).join(' · '));
  }
}

/* ======================= 6. economy ======================= */
/* Each simulated player has a team of 6 at level 12 and plays 4 hours at
   the GPS-mode rates above. 65% of encounters are catch attempts (weaken
   to <45% HP, then throw), the rest are fought to the end. The healthiest
   Uni leads. Between encounters the team regens (TUNING.regenPerMinute).
   Heal items are used when the healthiest Uni is under 50%, feathers when
   fewer than 3 are standing; when the whole team is under 30% (or fainted)
   the player walks to the carousel. */
line('6. Coin & heal economy (GPS mode, 4-hour sessions, 300 players each)');
for (const [who, hitRate, catchAt, catchShare] of [['careful player', .85, .45, .65], ['casual player', .65, .75, .8]]) {
  const H = 4, P = 300, coinIds = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'catch');
  const starters = UNIS.filter((u) => u.starter), lands = Object.keys(LANDS);
  const gap = 60 / (gps.encPerH + gps.chestsPerH);   // minutes between events
  let revives = 0, ranOut = 0, endCoins = 0, endHeals = 0, caughtN = 0, triedN = 0, fled = 0, thrown = 0, gained = 0, healsUsed = 0, trips = 0, healsGot = 0, lowCoins = 0;
  for (let p = 0; p < P; p++) {
    const items = { ...START_ITEMS }; let dry = false;
    const team = Array.from({ length: 6 }, () => makeUni(starters[randi(0, starters.length - 1)].id, 12));
    const encs = Math.round(gps.encPerH * H), chests = Math.round(gps.chestsPerH * H);
    const order = shuffle([...Array(encs).fill('e'), ...Array(chests).fill('c')]);
    let minCoins = 99;
    for (const ev of order) {
      for (const u of team) if (u.hp > 0) u.hp = Math.min(stats(u).hp, u.hp + Math.floor(stats(u).hp * (TUNING.regenPerMinute || 0) * gap));
      if (ev === 'c') {
        const before = coinIds.reduce((s, k) => s + (items[k] || 0), 0), hb = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'heal').reduce((s, k) => s + (items[k] || 0), 0);
        openChest(lands[randi(0, 4)], items);
        gained += coinIds.reduce((s, k) => s + (items[k] || 0), 0) - before; healsGot += Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'heal').reduce((s, k) => s + (items[k] || 0), 0) - hb; continue;
      }
      const land = lands[randi(0, 4)], pool = UNIS.filter((u) => u.land === land);
      const tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => RARITY[r].weight), sp = pickWeighted(pool.filter((u) => u.rarity === tier), () => 1);
      const foe = makeUni(sp.id, wildLevel(12, tier));
      const wantCatch = random() < catchShare;
      // fight with the healthiest Uni, switching in the next one if it faints
      let b = null;
      for (;;) {
        const me = team.filter((u) => u.hp > 0).sort((a, c) => c.hp / stats(c).hp - a.hp / stats(a).hp)[0]; if (!me) break;
        b = battle(me, foe, wantCatch ? 'catch' : 'ko', catchAt); if (b.result !== 'lose') break;
      }
      if (b && b.result === 'weak') {
        triedN++;
        let berry = null; if (tier !== 'common' && items.berry > 0) { items.berry--; berry = ITEMS.berry; }
        for (;;) {
          const have = coinIds.filter((k) => items[k] > 0); if (!have.length) { dry = true; break; }
          const val = (k) => ITEMS[k].mult * (ITEMS[k].land === land ? ITEMS[k].landBonus : 1);
          const coin = tier === 'common' || tier === 'uncommon' ? (items.coin_ancient > 0 ? 'coin_ancient' : have.sort((a, c) => val(a) - val(c))[0]) : have.sort((a, c) => val(c) - val(a))[0];
          items[coin]--; thrown++;
          if (random() > hitRate) continue;                  // missed throw
          if (random() < catchChance(foe, coin, throwRing(), berry)) { caughtN++; break; }
          if (random() < fleeChance(foe, berry)) { fled++; break; }
          berry = null;
        }
      }
      minCoins = Math.min(minCoins, coinIds.reduce((s, k) => s + (items[k] || 0), 0));
      // heal: items when even the best Uni is under 50%, carousel when the whole team is under 30%
      const frac = (u) => u.hp / stats(u).hp, best = () => Math.max(...team.map(frac));
      while (best() < .5) {
        const heal = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'heal' && items[k] > 0).sort((a, c) => ITEMS[a].amount - ITEMS[c].amount)[0];
        const target = team.filter((u) => u.hp > 0).sort((a, c) => frac(c) - frac(a))[0];
        if (!heal || !target) break;
        items[heal]--; healsUsed++; target.hp = Math.min(stats(target).hp, target.hp + ITEMS[heal].amount);
      }
      while (team.filter((u) => u.hp > 0).length < 3 && items.feather > 0) { const f = team.find((u) => u.hp <= 0); items.feather--; revives++; f.hp = Math.max(1, Math.floor(stats(f).hp * ITEMS.feather.amount)); }
      if (best() < .3) { trips++; for (const u of team) u.hp = stats(u).hp; }
    }
    if (dry) ranOut++; if (minCoins < 5) lowCoins++;
    endCoins += coinIds.reduce((s, k) => s + (items[k] || 0), 0);
    endHeals += Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'heal').reduce((s, k) => s + (items[k] || 0), 0);
  }
  console.log(`  ${who} (lands ${pct(hitRate, 0)} of throws, throws below ${pct(catchAt, 0)} HP, tries to catch ${pct(catchShare, 0)} of encounters):`);
  console.log(`  per hour: ${(gained / P / H).toFixed(1)} coins found, ${(thrown / P / H).toFixed(1)} thrown · ${(healsGot / P / H).toFixed(1)} heal items found, ${(healsUsed / P / H).toFixed(1)} used · ${(revives / P / H).toFixed(1)} feathers used · forced carousel trips ${(trips / P / H).toFixed(2)}/h`);
  console.log(`  catch attempts ${(triedN / P / H).toFixed(1)}/h: caught ${pct(caughtN / triedN, 0)}, fled ${pct(fled / triedN, 0)}`);
  console.log(`  after ${H} h: ${(endCoins / P).toFixed(0)} coins and ${(endHeals / P).toFixed(0)} heal items left on average · dropped under 5 coins: ${pct(lowCoins / P, 0)} of players · ran out completely: ${pct(ranOut / P, 0)}`);
}

/* ======================= 7. evolutions ======================= */
line('7. Evolutions (EVOLUTIONS in data.js: evolved lead vs normal wild spawns)');
if (EVO_FORMS.length) {
  /* the form of a line a player has at level L if it evolved as soon as it could (levels only) */
  const formAt = (sid, L) => { let f = SPECIES[sid]; while (f.evo?.next && SPECIES[f.evo.next].evolve.level <= L) f = SPECIES[f.evo.next]; return f.id; };
  const starters = UNIS.filter((u) => u.starter);
  for (const L of [16, 24, 32, 40, 48, 60]) {
    const res = { base: [0, 0], evo: [0, 0] }; const N = 3000;
    for (let i = 0; i < N; i++) {
      const st = starters[randi(0, starters.length - 1)].id;
      const land = Object.keys(LANDS)[randi(0, 4)], pool = UNIS.filter((u) => u.land === land);
      const tier = pickWeighted(Object.keys(RARITY).filter((r) => pool.some((u) => u.rarity === r)), (r) => RARITY[r].weight), sp = pickWeighted(pool.filter((u) => u.rarity === tier), () => 1);
      const lvl = wildLevel(L, tier);
      for (const k of ['base', 'evo']) {
        const me = makeUni(k === 'base' ? st : formAt(st, L), L), foe = makeUni(sp.id, lvl);
        const r = battle(me, foe, 'ko'); if (r.result === 'win') res[k][0]++; res[k][1] += hpLoss(me);
      }
    }
    const f = SPECIES[formAt(starters[0].id, L)];
    console.log(`  level ${String(L).padEnd(3)} unevolved lead: win ${pct(res.base[0] / N)}, loses ${pct(res.base[1] / N, 0)} HP · evolved (stage ${f.evo?.stage || 0}): win ${pct(res.evo[0] / N)}, loses ${pct(res.evo[1] / N, 0)} HP`);
  }
  // a wild evolved form against an unevolved lead of the same level
  for (const L of [36, 52]) {
    let wins = 0; const N = 3000;
    for (let i = 0; i < N; i++) {
      const me = makeUni(starters[randi(0, starters.length - 1)].id, L), pool = EVO_FORMS.filter((f) => f.evo.stage < 3 && f.evolve.level <= L);
      const foe = makeUni(pool[randi(0, pool.length - 1)].id, L - 2); if (battle(me, foe, 'ko').result === 'win') wins++;
    }
    console.log(`  a wild stage 1-2 form at level ${L - 2} vs an unevolved level-${L} lead: lead wins ${pct(wins / N)}`);
  }
  const share = [1, 2, 3].map((s) => EVO_FORMS.filter((f) => f.evo.stage === s));
  console.log(`  wild chance when the level allows: stage 1 ${pct(EVOLUTIONS.wild[1])}, stage 2 ${pct(EVOLUTIONS.wild[2])}, final ${pct(EVOLUTIONS.wild[3] || 0)}`);
  console.log(`  evolution levels: stage 1 ${Math.min(...share[0].map((f) => f.evolve.level))}-${Math.max(...share[0].map((f) => f.evolve.level))}, stage 2 ${Math.min(...share[1].map((f) => f.evolve.level))}-${Math.max(...share[1].map((f) => f.evolve.level))}, final ${Math.min(...share[2].map((f) => f.evolve.level))}-${Math.max(...share[2].map((f) => f.evolve.level))}`);
  /* MIRROR the win XP in game.js: (10 + foe level x 6) x rarity xp; the foe is ~2 levels below, rarity bonus ~x1.15 on average */
  let lv = 5, xp = 0, battles = 0; const need = (to) => { let n = 0; while (lv < to) { const gain = Math.round((10 + Math.max(2, lv - 2) * 6) * 1.15); xp += gain; n++; while (xp >= TUNING.xpCurve(lv)) { xp -= TUNING.xpCurve(lv); lv++; } } return n; };
  for (const L of [16, 32, 48, 66]) { battles += need(L); console.log(`  about ${battles} won battles for one Uni to reach level ${L} (no XP sharing or Stardust)`); }
}

/* ======================= 8. mythicals ======================= */
line('8. Mythicals (MYTHICALS, MYTHIC and RARITY.mythical in data.js)');
if (MYTHICALS.length) {
  const tot = Object.values(RARITY).reduce((a, r) => a + r.weight, 0), H = 125;   // ~125 wild spawns an hour on a GPS walk (section 2)
  console.log(`  per park spawn: legendary 1 in ${Math.round(tot / RARITY.legendary.weight)} · mythical 1 in ${Math.round(tot / RARITY.mythical.weight)} · shiny 1 in ${SHINY.odds} · shiny mythical 1 in ${Math.round(tot / RARITY.mythical.weight * SHINY.odds).toLocaleString('en')}`);
  // how often one appears on a long walk: one spawn roll at a time, cooldown + one-at-a-time (MIRROR js/mythic.js)
  { let t = 0, next = 0, n = 0; const hours = 20000, p = RARITY.mythical.weight / tot, step = 3600 / H;
    while (t < hours * 3600) { t += step; if (t >= next && random() < p) { n++; next = t + Math.max((MYTHIC.cooldownHours ?? 2) * 3600, rand(...(MYTHIC.life || [900, 1200]))); } }
    console.log(`  on a GPS walk (~${H} spawns/h): one mythical every ${(hours / n).toFixed(1)} h of park play (legendary every ${(tot / RARITY.legendary.weight / H).toFixed(1)} h, shiny every ${(SHINY.odds / H).toFixed(0)} h)`); }
  /* the team: six Unis of level L, each the form it would have if it evolved as soon as it could (or unevolved) */
  const formAt = (sid, L) => { let f = SPECIES[sid]; while (f.evo?.next && SPECIES[f.evo.next].evolve.level <= L) f = SPECIES[f.evo.next]; return f.id; };
  const bases = UNIS.filter((u) => u.rarity !== 'legendary'), strong = UNIS.filter((u) => ['rare', 'epic', 'legendary'].includes(u.rarity));
  const team = (L, evolved, rare) => Array.from({ length: 6 }, () => { const pool = rare ? strong : bases; const b = pool[randi(0, pool.length - 1)].id; return makeUni(evolved ? formAt(b, L) : b, L); });
  /* MIRROR game.js: the foe keeps its stat stages; each new Uni of yours starts fresh. heals: 55-HP items used when the active Uni drops under 35% (uses the turn) */
  function teamFight(me, foe, mode, catchAt = .25, heals = 0) {
    const fst = { atk: 0, def: 0, spd: 0 }; let turns = 0;
    for (const u of me) {
      if (u.hp <= 0) continue;
      const st = { me: { atk: 0, def: 0, spd: 0 }, foe: fst };
      while (u.hp > 0 && foe.hp > 0 && turns < 200) {
        if (mode === 'catch' && foe.hp / stats(foe).hp <= catchAt) return 'weak';
        turns++;
        if (heals > 0 && u.hp / stats(u).hp < .35) { heals--; u.hp = Math.min(stats(u).hp, u.hp + 55); doMove(foe, u, st.foe, st.me, foeChoice(foe)); continue; }
        const my = myChoice(u, foe, mode === 'catch' && foe.hp / stats(foe).hp < .6), fm = foeChoice(foe);
        const mySpd = stats(u).spd * STAGE(st.me.spd), foeSpd = stats(foe).spd * STAGE(st.foe.spd);
        const myPri = MOVES[my].effect?.priority || 0, foePri = MOVES[fm].effect?.priority || 0;
        const meFirst = myPri !== foePri ? myPri > foePri : mySpd === foeSpd ? random() < .5 : mySpd > foeSpd;
        if (meFirst) { doMove(u, foe, st.me, st.foe, my); if (foe.hp > 0) doMove(foe, u, st.foe, st.me, fm); }
        else { doMove(foe, u, st.foe, st.me, fm); if (u.hp > 0) doMove(u, foe, st.me, st.foe, my); }
      }
      if (foe.hp <= 0) return mode === 'catch' ? 'ko' : 'win';
    }
    return 'lose';
  }
  console.log('  battles: a full team of 6 (no items unless noted) against a mythical at its wild level (team level -2 +/-2 + lvlBump ' + RARITY.mythical.lvlBump + ')');
  for (const L of [15, 25, 35, 45, 55]) {
    const N = 1500, res = { un: 0, ev: 0, evItems: 0, rare: 0, lost: 0, leg: 0 };
    for (let i = 0; i < N; i++) {
      const m = MYTHICALS[randi(0, MYTHICALS.length - 1)], lv = wildLevel(L, 'mythical');
      if (teamFight(team(L, false), makeUni(m.id, lv), 'ko') === 'win') res.un++;
      const tm = team(L, true); if (teamFight(tm, makeUni(m.id, lv), 'ko') === 'win') res.ev++; res.lost += tm.filter((u) => u.hp <= 0).length;
      if (teamFight(team(L, true), makeUni(m.id, lv), 'ko', .25, 4) === 'win') res.evItems++;
      if (teamFight(team(L, true, true), makeUni(m.id, lv), 'ko') === 'win') res.rare++;
      const lg = UNIS.filter((u) => u.rarity === 'legendary'); if (teamFight([makeUni(formAt(bases[randi(0, bases.length - 1)].id, L), L)], makeUni(lg[randi(0, lg.length - 1)].id, wildLevel(L, 'legendary')), 'ko') === 'win') res.leg++;
    }
    console.log(`  level ${String(L).padEnd(3)} unevolved team wins ${pct(res.un / N).padStart(6)} · evolved team ${pct(res.ev / N).padStart(6)} (${(res.lost / N).toFixed(1)} of 6 faint) · evolved + 4 heals ${pct(res.evItems / N).padStart(6)} · evolved rare-or-better team ${pct(res.rare / N).padStart(6)}  | one evolved Uni vs a legendary ${pct(res.leg / N)}`);
  }
  for (const m of MYTHICALS) {
    const L = 35, N = 1500; let w = 0; for (let i = 0; i < N; i++) if (teamFight(team(L, true), makeUni(m.id, wildLevel(L, 'mythical')), 'ko') === 'win') w++;
    console.log(`    ${m.name.padEnd(11)} (${m.types.join('/')}) vs an evolved level-${L} team: team wins ${pct(w / N)}`);
  }
  /* catching: weaken it (catch mode) with an evolved team, then throw until caught or it flees (MIRROR breakOut + js/mythic.js fleeAdjust) */
  const kits = [['Ancient Coin', 'coin_ancient', false], ['Gilded Coin + Calm Berry', 'coin_gilded', true], ['land coin + Calm Berry', 'land', true], ['Relic Coin + Calm Berry', 'coin_relic', true]];
  console.log(`  catching at 20% HP (no flee on the first ${MYTHIC.fleeGrace ?? 0} breakouts, then ${pct(RARITY.mythical.flee, 0)} x low-HP cut x berry; 85% of throws land, rings as section 6):`);
  for (const [label, coin, berry] of kits) {
    const N = 4000; let weak = 0, caught = 0, throws = 0, fled = 0;
    for (let i = 0; i < N; i++) {
      const m = MYTHICALS[randi(0, MYTHICALS.length - 1)], foe = makeUni(m.id, wildLevel(35, 'mythical'));
      if (teamFight(team(35, true), foe, 'catch', .2, 4) !== 'weak') continue; weak++;
      const c = coin === 'land' ? Object.keys(ITEMS).find((k) => ITEMS[k].land === m.land) : coin;
      let breaks = 0, t = 0;
      for (; t < 80; t++) {
        if (random() > .85) continue;
        const b = berry ? ITEMS.berry : null;
        if (random() < catchChance(foe, c, throwRing(), b)) { caught++; break; }
        breaks++; if (breaks > (MYTHIC.fleeGrace ?? 0) && random() < fleeChance(foe, b)) { fled++; break; }
      }
      throws += t + 1;
    }
    console.log(`    ${label.padEnd(26)} weakened to 20% in ${pct(weak / N, 0)} of fights · then caught ${pct(caught / weak)} · fled ${pct(fled / weak)} · ${(throws / weak).toFixed(1)} throws on average`);
  }
}

/* ======================= 9. Uni Power check ======================= */
line('9. Uni Power check (UNIBOX.power: does the higher Power win 1-on-1?)');
if (!UNIBOX) console.log('  no UNIBOX table in data.js');
else {
  const P = UNIBOX.power, pw = (u) => powerCalc(stats(u), u.lvl, u.moves, SPECIES[u.sid].types, SPECIES[u.sid].rarity, MOVES, P);
  const ids = ALL_UNIS.map((u) => u.id), pickAt = (lvl) => { for (;;) { const s = ids[randi(0, ids.length - 1)]; if (lvl >= (SPECIES[s].evolve?.level || 1)) return s; } };
  const smart = (me, foe) => myChoice(me, foe, false), wild = (me) => me.moves[randi(0, me.moves.length - 1)];
  /* one fight to the end, both sides choosing the same way (MIRROR turn in game.js; order from firstMover) */
  const duel = (a, b, choose) => {
    a.hp = stats(a).hp; b.hp = stats(b).hp; const st = { a: { atk: 0, def: 0, spd: 0 }, b: { atk: 0, def: 0, spd: 0 } };
    for (let t = 0; t < 60 && a.hp > 0 && b.hp > 0; t++) {
      const ma = choose(a, b), mb = choose(b, a);
      const first = firstMover({ pri: MOVES[ma].effect?.priority || 0, agi: stats(a).spd * STAGE(st.a.spd) }, { pri: MOVES[mb].effect?.priority || 0, agi: stats(b).spd * STAGE(st.b.spd) }, random);
      if (first === 'a') { doMove(a, b, st.a, st.b, ma); if (b.hp > 0) doMove(b, a, st.b, st.a, mb); } else { doMove(b, a, st.b, st.a, mb); if (a.hp > 0) doMove(a, b, st.a, st.b, ma); }
    }
    return a.hp > 0 && b.hp <= 0 ? 1 : b.hp > 0 && a.hp <= 0 ? 0 : 0.5;
  };
  const groups = { 'same level': [0, 0], 'within 6 levels': [0, 0], 'up to 20 levels apart': [0, 0] }, buckets = {}; let all = [0, 0];
  const N = 12000;
  for (let i = 0; i < N; i++) {
    const L = randi(5, 70), g = Object.keys(groups)[i % 3], L2 = clamp(g === 'same level' ? L : g === 'within 6 levels' ? L + randi(-6, 6) : L + randi(-20, 20), 2, 100);
    const a = makeUni(pickAt(L), L), b = makeUni(pickAt(L2), L2);
    let w = 0; for (let r = 0; r < 4; r++) w += duel(a, b, r % 2 ? smart : wild); w /= 4;
    const pa = pw(a), pb = pw(b); if (w === 0.5 || pa === pb) continue;
    const right = (pa > pb) === (w > 0.5) ? 1 : 0; groups[g][0] += right; groups[g][1]++; all[0] += right; all[1]++;
    const k = Math.round(Math.log2(pa / pb) * 2) / 2; if (Math.abs(k) <= 1.5) (buckets[k] = buckets[k] || []).push(w);
  }
  console.log(`  higher Power won: ${pct(all[0] / all[1])} of ${all[1]} fights` + Object.entries(groups).map(([k, v]) => ` · ${k} ${pct(v[0] / v[1])}`).join(''));
  console.log('  win rate by Power ratio: ' + Object.keys(buckets).map(Number).sort((x, y) => x - y).map((k) => `${(2 ** k).toFixed(2)}x ${pct(buckets[k].reduce((s, x) => s + x, 0) / buckets[k].length, 0)}`).join(' · '));
  const ex = [['vamplet', 5], ['vamplet', 25], ['vamplet', 50], [ALL_UNIS.filter((u) => u.rarity === 'legendary' && !u.evo?.next).pop().id, 100]].concat(MYTHICALS.length ? [[MYTHICALS[0].id, 50]] : []);
  console.log('  examples: ' + ex.map(([s, l]) => `${SPECIES[s].name} Lv ${l} = ${pw(makeUni(s, l))}`).join(' · '));
  console.log('  aim: 75%+ overall (type matchups decide most of the rest) and 50% at 1.00x');
}

