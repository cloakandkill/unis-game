/* =====================================================================
   Uni-mons — battle status effects: burn, poison, sleep, paralysis, freeze
   (STATUS and STATUS_MOVES in js/data.js; guide: docs/BATTLE-EFFECTS.md)
   =====================================================================
   One small set of rules used by every battle: wild battles, leaders and
   group bosses (game.js), friend battles (pvp.js, where every random
   number comes from the shared seed so both phones agree) and auto
   battles (game.js simAuto). Nothing here touches the page.

   A Uni's status lives on the Uni object while it battles:
     u.status = { k: 'sleep', t: 2 }   (k = STATUS.list key, t = turns left, for sleep)
   Only one status at a time. STATUS.clearAfterBattle wipes it when the
   battle ends (game.js), so nothing carries over onto the map.
   ===================================================================== */
const S = () => (typeof STATUS !== 'undefined' ? STATUS : { list: {} });
export const info = (k) => S().list[k] || null;
const types = (u, typesOf) => (typesOf ? typesOf(u) : u.types || []);

/* can kind k be put on u? (no status yet, not immune by type, not a boss that shrugs it off) */
export function canInflict(u, k, typesOf, boss = false) {
  const I = info(k); if (!I || !u || u.hp <= 0 || u.status) return false;
  if (boss && (S().bossImmune || []).includes(k)) return false;
  return !types(u, typesOf).some((t) => (I.immune || []).includes(t));
}
/* put kind k on u; returns the message to show (or null) */
export function inflict(u, k, rng, typesOf, boss = false) {
  if (!canInflict(u, k, typesOf, boss)) return null;
  const I = info(k), t = I.turns ? I.turns[0] + Math.floor(rng() * (I.turns[1] - I.turns[0] + 1)) : 0;
  u.status = { k, t };
  return I.get || null;
}
/* the move's status side effect: { k, chance } or null (from MOVES[m].effect.status or STATUS_MOVES) */
export function moveStatus(mv, mId) {
  const e = mv?.effect; if (e?.status) return { k: e.status, chance: e.chance ?? 1 };
  const x = typeof STATUS_MOVES !== 'undefined' ? STATUS_MOVES[mId] : null;
  return x ? { k: x.status, chance: x.chance ?? 1 } : null;
}
/* before u moves: { skip, msg, cleared } — asleep, frozen or too paralysed to move this turn? */
export function beforeMove(u, rng, mv) {
  const st = u.status; if (!st) return { skip: false };
  const I = info(st.k); if (!I) { u.status = null; return { skip: false }; }
  if (st.k === 'sleep' || I.turns) {
    if (st.t > 0) { st.t--; return { skip: true, msg: I.still }; }
    u.status = null; return { skip: false, msg: I.end, cleared: true };
  }
  if (I.thaw != null) {   // frozen: a chance to thaw each turn, or at once with a move of a thawing type
    if ((I.thawTypes || []).includes(mv?.type) || rng() < I.thaw) { u.status = null; return { skip: false, msg: I.end, cleared: true }; }
    return { skip: true, msg: I.still };
  }
  if (I.skip && rng() < I.skip) return { skip: true, msg: I.still };
  return { skip: false };
}
/* damage this Uni deals is multiplied by this (burn weakens hits) */
export const damageMult = (u) => (u?.status && info(u.status.k)?.damageMult) || 1;
/* its Agility is multiplied by this (paralysis slows) */
export const speedMult = (u) => (u?.status && info(u.status.k)?.speedMult) || 1;
/* end of the turn: HP lost to burn or poison (0 for none) and the message */
export function endTurn(u, maxHp) {
  const st = u?.status; if (!st || u.hp <= 0) return { dmg: 0 };
  const I = info(st.k); if (!I?.tick) return { dmg: 0 };
  return { dmg: Math.max(1, Math.floor(maxHp * I.tick)), msg: I.hurt };
}
/* a hit of a thawing type unfreezes the target */
export function onHit(u, mv) {
  const I = u?.status && info(u.status.k);
  if (I && I.thaw != null && (I.thawTypes || []).includes(mv?.type)) { u.status = null; return I.end; }
  return null;
}
/* fill in a message: {u} = the Uni's name */
export const fill = (msg, name) => (msg ? msg.replace(/\{u\}/g, name) : '');
/* the small chip shown in the battle info boxes */
export function chip(u) {
  const I = u?.status && info(u.status.k); if (!I) return '';
  return `<span class="stChip" style="background:${I.colour}" title="${I.label}">${I.icon || ''} ${I.short || I.label}</span>`;
}
