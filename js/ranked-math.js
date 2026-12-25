/* =====================================================================
   Uni-mons — RANKED BATTLES: THE SUMS
   Ranks, points and the evened-out strength, worked out from
   js/ranked-data.js. Pure code (no page), shared by js/ranked.js and
   tools/check_ranked.mjs.
   ===================================================================== */
import { RANKED as D } from './ranked-data.js?v=20261225.0651';
let SP = null; export const SPECIES = () => SP || (SP = Object.fromEntries((typeof ALL_UNIS !== 'undefined' ? ALL_UNIS : UNIS).map((u) => [u.id, u])));
export const lineOf = (sid) => SPECIES()[sid]?.evo?.line || sid;
const F = D.fair, last = D.tiers.length - 1, STEP = ['III', 'II', 'I'], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const tierIx = (p) => { let k = 0; D.tiers.forEach((t, i) => { if (p >= t.at) k = i; }); return k; };
export const stepOf = (p) => { const k = tierIx(p); if (k === last) return -1; const a = D.tiers[k].at, b = D.tiers[k + 1].at; return Math.min(2, Math.floor((p - a) / ((b - a) / 3))); };   // 0, 1, 2 = III, II, I
export const rankName = (p) => { const s = stepOf(p); return D.tiers[tierIx(p)].name + (s < 0 ? '' : ' ' + STEP[s]); };
export const carry = (p) => Math.max(0, Math.min(p, D.week.top) - D.week.drop);                    // the start of a new week
export function gainFor(p, foe, live, mult = 1) { const G = D.win; return Math.min(G.most, Math.round((clamp(G.base + (foe - p) / G.per, G.min, G.max) + (live ? G.live : 0)) * mult)); }
export function lossFor(p, mult = 1) { const t = D.tiers[tierIx(p)]; return Math.min(p - t.at, Math.round(t.loss * mult)); }

/* the moves a Uni brings: its own, and below the ranked level the ones it would know there */
export const rankedMoves = (u) => {
  if (!F.learnUp || u.lvl >= F.level) return u.moves.slice(0, 4);
  const ls = SPECIES()[u.sid].learnset, own = u.moves.filter((m) => !ls.some(([, x]) => x === m)), up = [...new Set(ls.filter(([l]) => l <= F.level).map(([, m]) => m))].filter((m) => !own.includes(m));
  return [...own, ...up.slice(-Math.max(0, 4 - own.length))].slice(0, 4);
};
/* everyone's strength evened out: the same kind of Uni, but closer to the same total */
export function rankedStats(u) {
  const b = SPECIES()[u.sid].base, t = b.hp + b.atk + b.def + b.spd, k = (t + (F.total - t) * F.evenOut) / t, L = u.lvl, v = (x, add) => Math.floor(x * k * 2 * L / 100) + add;
  return { hp: v(b.hp, L + 10), atk: v(b.atk, 5), def: v(b.def, 5), spd: v(b.spd, 5) };
}
