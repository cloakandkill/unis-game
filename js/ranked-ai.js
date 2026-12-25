/* =====================================================================
   Uni-mons — HOW THE GAME PLAYS A RANKED TEAM
   Used when nobody is online: the game runs another player's saved team
   or the arena crew. It only looks at what both sides can see right now,
   never at the choice you're about to make.
   How clever it plays: RANKED.ai in js/ranked-data.js. Pure code (no page),
   so tools/check_ranked.mjs can play thousands of battles with it.
   ===================================================================== */
const other = (s) => (s === 'a' ? 'b' : 'a');
export const skillAt = (points, C) => C.from + (C.to - C.from) * Math.max(0, Math.min(1, points / C.atPoints));

/* how good is move m right now? about 1 = takes all of the opponent's HP */
function value(R, dmg, me, foe, mySt, foeSt, m) {
  const mv = R.moves[m]; if (!mv) return 0;
  const hit = (mv.acc ?? 100) / 100, ef = mv.effect || {}, r = dmg(R, me, foe, m, mySt.atk, foeSt.def), hp = me.hp / me.max; let v = 0;
  if (r) { const d = (r.min + r.max) / 2; v = Math.min(1.15, d / foe.hp) * hit; if (r.min >= foe.hp) v += .35 * hit + (ef.priority > 0 ? .2 : 0); }
  if (ef.heal) v += hp < .5 ? (.62 - hp) * ef.heal * 1.6 : 0;
  if (ef.drain) v += (1 - hp) * .08;
  if (ef.buff && (mySt[ef.buff] || 0) < 2) v += (hp > .7 ? .2 : .04) * (ef.stages || 1) / ((mySt[ef.buff] || 0) + 1);
  if (ef.debuff && (foeSt[ef.debuff] || 0) > -2) v += .1 * (ef.stages || 1) * hit;
  if (ef.status && !foe.status) v += .24 * (ef.chance ?? 1) * hit;
  return v;
}
const best = (R, dmg, me, foe, mySt, foeSt) => { let k = 0, b = -1; me.moves.forEach((m, i) => { const v = value(R, dmg, me, foe, mySt, foeSt, m); if (v > b) { b = v; k = i; } }); return [k, b]; };
const FLAT = { atk: 0, def: 0, spd: 0 };
/* st: the battle (js/pvp.js), s: the side the game plays, rng: 0..1, skill: 0..1. Returns 'm0'..'m3', 's0'..'s2' or 'w' */
export function choose(st, s, R, dmg, rng, skill, C = {}) {
  const need = st.need[s], me = st[s], foe = st[other(s)], A = me.team[me.act], F = foe.team[foe.act];
  if (need === 'wait') return 'w';
  const bench = me.team.map((u, i) => ({ u, i })).filter(({ u, i }) => u.hp > 0 && i !== me.act);
  const worth = (u) => best(R, dmg, u, F, FLAT, foe.st)[1] - best(R, dmg, F, u, foe.st, FLAT)[1] * .8;
  if (need === 'replace') {
    if (!bench.length) return 's0';
    const l = bench.map((b) => ({ ...b, v: rng() < skill ? worth(b.u) : rng() - 1 })).sort((a, b) => b.v - a.v); return 's' + l[0].i;
  }
  if (rng() > skill) return 'm' + Math.floor(rng() * A.moves.length);      // a slip
  if (skill >= (C.switches ?? 2) && bench.length && A.hp / A.max > .35 && rng() < .55) {
    const now = best(R, dmg, A, F, me.st, foe.st)[1] - best(R, dmg, F, A, foe.st, me.st)[1] * .8, l = bench.map((b) => ({ ...b, v: worth(b.u) })).sort((a, b) => b.v - a.v);
    if (now < -.2 && l[0].v > now + .45) return 's' + l[0].i;                // a bad matchup, and someone better is waiting
  }
  return 'm' + best(R, dmg, A, F, me.st, foe.st)[0];
}
