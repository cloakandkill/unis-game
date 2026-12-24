# Eggs and breeding

This guide explains how Uni eggs work and how to change them. Every number
mentioned here lives in the `EGGS` table at the very end of `js/data.js`.
You never need to touch `game.js` to tune eggs.

## What the player sees

- **Eggs & breeding** button at the top of the **Team** sheet and in the
  **Menu**. It opens the Eggs screen. Each Uni's own page also has a
  **Breed** button.
- The Eggs screen shows the total distance walked, every incubator with its
  egg and a progress bar with what is left (for example `3 h 20 m or
  0.6 km left`), the eggs that are waiting for an incubator, and a
  **Breed two Unis** button.
- An egg in an incubator hatches **over time** (even while the game is
  closed), and **walking makes it faster**. See "How an egg fills up" below.
- When an egg's bar is full it hatches by itself the next time
  the player is on the map with nothing else open. They can also press
  **Hatch!** on the Eggs screen. The egg wobbles, cracks and bursts in a
  flash of sparkles, then the usual "new Uni" card shows the baby.

## Breeding

1. Pick the first parent, then a partner. Unis that can't breed yet are
   listed under "Not ready" with the reason (level too low, resting, or
   held in a trade).
2. A preview shows the egg size, its hours and walking distance, the hatch level, and
   every possible baby with its chance: which species, and which mix of
   types.
3. Confirm. The cost is paid, both parents start resting, and the egg drops
   into an empty incubator if there is one.

### Who the baby is

- **Species:** the first parent's species `firstParentChance` of the time
  (0.5 = a coin flip), otherwise the second parent's. An evolved parent
  counts as the **first form of its line** (its classic, docs/EVOLUTIONS.md): two final forms make a classic
  Uni egg (see docs/EVOLUTIONS.md).
- **Types:** the baby takes one type from each parent, picked at random from
  that parent's own types. A Fire/Shadow parent and a Water parent can make
  Fire/Water or Shadow/Water. If both picks are the same type, the baby has
  only that one type.
- The baby's first type always comes from the parent whose species it is.
- **Bonus move** (`inheritMove: true`): if the type the baby took from the
  other parent isn't one of its species' types, and that parent knows a move
  of that type, the baby learns that move (it replaces the oldest move if it
  already knows four).
- Bred Unis keep their own types for battle: type matchups, the same-type
  damage bonus, and which scrolls they can learn all use the baby's own
  types. Their page and the hatch card show those types. Types also travel
  with the Uni in a trade.

### Limits so it can't be spammed

| Setting | Default | What it does |
|---|---|---|
| `minBreedLevel` | 8 | Both parents must be at least this level |
| `breedCooldownHours` | 0 | Each parent rests this long after breeding (counted from when it bred). 0 = no rest: parents can breed again right away |
| `breedCost` | `{ coin_ancient: 5 }` | Items spent per breeding. Use `{}` for free, or any item ids from `ITEMS` |
| `maxEggs` | 9 | Most eggs a player can hold at once (incubating or not) |

## Egg sizes (tiers)

`EGGS.tiers` has one entry per egg size:

| Field | Meaning |
|---|---|
| `label` | Name shown to players: "Small egg", "Big egg", "Giant egg" |
| `km` | Walking that fills the whole bar on its own |
| `hours` | Time in an incubator that fills the whole bar on its own |
| `colour`, `spots` | The egg's shell and spot colours |
| `hatchLevel` | Level of the baby |
| `reward` | Extra items given on hatching, for example `{ stardust: 2, tonic: 1 }` |

`EGGS.tierByRarity` decides which size a rarity makes. A **bred** egg uses
the rarer of the two parents. A **chest** egg uses the baby's own rarity.

Current sizes: Small egg 1 km or 6 h, Big egg 2.5 km or 12 h, Giant egg
5 km or 24 h. The ids (`"2km"`, `"5km"`, `"10km"`) are older names kept so
saves keep working; players never see them. Don't rename an id, change its
`label` instead.

To add a new size, add an entry to `tiers` (for example `"huge": {...}`) and
point one or more rarities at it in `tierByRarity`.

## How an egg fills up

Each egg has one bar. Time and walking both fill it, as shares:

- an hour in an incubator fills `1 / hours` of the bar,
- a km of walking fills `1 / km` of it (times the incubator's `speed`).

Example: a Small egg (1 km or 6 h) after 3 hours is half full, and 500 m
of walking then finishes it.

- Only eggs **in an incubator** fill up, by time or walking. Eggs waiting
  outside don't move. Players can run up to `maxIncubators` (4) at once:
  the Forever Incubator plus Spare Incubators.
- Time keeps counting while the game is closed: each incubator remembers
  when it last counted, and the time in between is added when the game
  opens again.
- Bars never go backwards. If the phone's clock is set back, that stretch
  simply doesn't count. (A clock set forward would hatch eggs early; that
  isn't guarded against.)
- If you change a size's `km` later, eggs already in progress keep the same
  share of their bar.
- `hatchOverTime: false` turns the time part off: eggs then hatch by walking
  only, and the screens stop mentioning hours.

## Wild eggs from chests

Each chest has a `chestEggChance` (default 0.12, so about 1 chest in 8)
of also holding an egg. The egg's rarity is picked with
`chestRarityWeights`, then a random Uni of that rarity from the chest's
land is inside. No egg drops if the player already holds `maxEggs`.

## Incubators

- Everyone has one **Forever Incubator** that never breaks.
- The **Spare Incubator** is a bag item, defined in `EGGS.incubatorItem`:
  - `uses`: how many eggs it hatches before it breaks (default 3)
  - `speed`: walking counts this many times over for its egg (1.5 would
    make walking 50% stronger; time is not affected)
  - It is added to every land's chest loot with weight
    `incubatorChestWeight` (0 removes it from chests). Players use it by
    tapping a waiting egg on the Eggs screen, or from the bag.
- `maxIncubators` caps how many incubators run at once (the free one
  included).

## What counts as walking

Only eggs that are inside an incubator move forward. Total distance is kept
in the save as `stats.km`.

| Setting | Default | What it does |
|---|---|---|
| `countGpsWalking` | true | Real walking from the phone's GPS counts |
| `countGpsOutsidePark` | true | GPS walking counts away from the park too |
| `gpsMinStepMetres` | 8 | Moves smaller than this are GPS wobble and wait until they add up |
| `gpsMaxJumpMetres` | 50 | A jump bigger than this in one update isn't walking |
| `gpsMaxAccuracyMetres` | 40 | Fixes less accurate than this are skipped |
| `maxSpeedKmh` | 10.5 | Faster than this (driving, trains) doesn't count |
| `countExploreWalking` | true | Tap-to-walk in explore mode also counts, so eggs can be tested away from the park. Set to `false` for release if you want real walking only |
| `exploreWalkingScale` | 0.04 | Tap-walking is far faster than feet, so it counts at this fraction (0.04 means a Small egg's 1 km takes about 5 minutes of tapping) |

## Shiny eggs

Egg shiny chance is `shinyOddsMultiplier / SHINY.odds`. With the default
multiplier of 2, eggs are twice as likely to be shiny as wild Unis but
still very rare (1 in 2048 when `SHINY.odds` is 4096). Each shiny parent
multiplies the chance again by `shinyParentBonus` (1 means no bonus).
Change `SHINY.odds` in its own table, not here.

## Testing with developer tools

The developer panel (see the dev tools notes) has these extra buttons:
**Eggs: walk 1 km**, **Eggs: skip 1 hour** (lets an hour pass for every
incubator) and **Eggs: give a random egg**. Scripts in `js/dev-tools.js`
can also call `api.walkKm(km)`, `api.eggHours(h)` and
`api.giveEgg('5km', 'gloom')`.

## Save data

Old saves keep working: when a save loads, any missing egg fields are filled
in with safe defaults (no eggs, one Forever Incubator, 0 km walked). Eggs
whose Uni or size no longer exists in `data.js` are removed, and an egg's
progress keeps its share of the bar if the size's distance changed.

- `eggs`: `{ id, sid, types, tier, km, walked, shiny, from, parents, move }`
  (`walked` is the egg's progress in km of its size: time adds to it too)
- `incubators`: `{ id, uses, speed, egg, t }` (`uses: null` = never breaks;
  `t` = when it last counted time)
- On a Uni: `types` (only when it differs from its species), `bredAt`
  (when it last bred), `hatchedAt`
