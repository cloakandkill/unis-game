# Battle status effects (burn, poison, sleep, paralysis, freeze)

Added Dec 24. Every kind of battle uses the same rules: wild battles, land leaders, group bosses,
friend battles and auto battles. The rules live in `js/status.js`; all the numbers and messages are in
`js/data.js` (`STATUS`, `STATUS_MOVES` and the four new moves at the end of `MOVES`).

## The five statuses

| Status | What it does | Who can't get it |
|---|---|---|
| Burned 🔥 | loses 1/16 of max HP at the end of each turn; its own hits do 75% damage | Fire |
| Poisoned ☠ | loses 1/8 of max HP at the end of each turn | Pixel |
| Asleep 💤 | can't move for 1 to 3 turns, then wakes up | — |
| Paralysed ⚡ | Agility halved (so it often moves second); 25% chance each turn it can't move | Earth |
| Frozen ❄ | can't move; 25% chance each turn to thaw; a Fire hit thaws it at once | Water, Fire |

- A Uni has one status at a time. The battle info box shows it as a small coloured chip.
- Statuses end when the battle ends (`STATUS.clearAfterBattle`), so nothing carries onto the map.
- Group bosses can't be put to sleep or frozen (`STATUS.bossImmune`), because they fight the whole
  group. Burn and poison on a boss add to the shared HP bar like any other hit.
- A wild Uni with a status is easier to catch (`catchMult`: asleep or frozen x1.6, paralysed x1.3,
  burned or poisoned x1.1).

## Where statuses come from

- **Side effects of existing moves** (`STATUS_MOVES`): for example Ember Puff burns 10% of the time,
  Inferno Roar 30%, Mega Glitch paralyses 25%, Maelstrom freezes 15%.
- **Four status moves** any Uni can learn from a scroll: Lullaby (sleep, 75% accurate), Toxic Spores
  (poison), Cinder Spit (burn), Static Fuzz (paralysis). Their scrolls drop from land chests
  (one per land, weight 3).

## Change or add

- **Make a status stronger or weaker:** edit its numbers in `STATUS.list` (`tick`, `damageMult`,
  `speedMult`, `skip`, `turns`, `thaw`, `catchMult`, `immune`). Messages use `{u}` for the Uni's name.
- **Give a move a status side effect:** add a line to `STATUS_MOVES`:
  `skydive: { status: "paralysis", chance: 0.1 },`
- **A new status move:** add it to `MOVES` with `effect: { status: "sleep" }` (power 0), and a scroll
  to `ITEMS` (`kind: "teach"`). `anyone: true` lets any Uni learn it.
- **A new status:** add an entry to `STATUS.list` with the same fields, and its words to `MOVE_INFO.status` (docs/MOVES.md). `js/status.js` handles the
  fields generically: `tick` (damage at turn end), `damageMult`, `speedMult`, `skip` (chance to lose a
  turn), `turns` (sleeps that long), `thaw`/`thawTypes` (freeze-style).

## Friend battles

Friend battles replay the whole fight on both phones from a shared seed, so every status roll comes
from that seed. `STATUS` and `STATUS_MOVES` are part of the data check (`dataVersion` in `js/pvp.js`):
two phones on different builds can't start a battle together, so a reload fixes a "different
versions" message.
