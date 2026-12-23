# Unis balance guide

Every number in this guide lives in `js/data.js`. Change it there, save, and reload. You never need to touch `js/game.js` to rebalance.

To check a change, run the simulator from the project folder:

```
node tools/balance-sim.mjs                 # 20 simulated hours
node tools/balance-sim.mjs js/data.js 50   # longer run, steadier numbers
```

It reads the live tables and prints:

- the spawn mix
- Unis on screen, encounters and chests per hour
- the catch odds table
- battle win rates
- levelling speed
- the coin and heal economy
- evolutions: evolved leads vs wild Unis, wild evolved forms, levels needed

It copies the formulas from `game.js`. If you change `spawnWild`, `catchChance`, `fleeChance`, `doMove`, `openChest` or `spawnChest` in `game.js`, change the matching `MIRROR` function in the simulator too.

Distances are in map units: 2 map units = 1 metre. At the default zoom the map view shows about 250 units around the player.

---

## 1. Wild spawns

### Rarity mix (`RARITY[tier].weight`)

| Tier      | Weight | Share of spawns | About 1 in |
|-----------|-------:|----------------:|-----------:|
| Common    | 62     | 62%             | 1.6        |
| Uncommon  | 26     | 26%             | 4          |
| Rare      | 9      | 9%              | 11         |
| Epic      | 2.5    | 2.5%            | 40         |
| Legendary | 0.5    | 0.5%            | 200        |

**How it works:** the game first picks a tier using these weights, then picks a Uni of that tier from the land you are standing in. The weights are true percentages, whatever the number of Unis in each tier or land.

*Bug fixed:* the old code weighted each Uni separately. Every land has 12 commons but only 2 legendaries, so the listed 60/25/10/4/1 really came out as 73/20/5/1.2/0.2.

To make one Uni rarer than others of its tier, give it `spawnWeight` (default 1).

**Why these numbers:**

- With GPS walking, about 125 wild Unis spawn per hour.
- 0.5% legendary works out to about one legendary every 1½ hours of GPS play: about one or two per park visit. It's rare, but a player who visits will usually see one.
- Epic is about 3 an hour, and rare is a regular treat at about 11 an hour.

### Land-exclusive spawns

A Uni only spawns inside its own land's zone. The simulator checks this on 1,000,000 spawns and finds 0 wrong-land spawns.

### Density and timing (`TUNING`)

| Knob | Value | Was | What it does |
|---|---|---|---|
| `maxWild` | 10 | 9 | Wild Unis on the map at once. |
| `spawnEvery` | 3 s | 3.5 | Time between spawn attempts while under `maxWild`. |
| `spawnRing` | 80–360 | 170–480 | How far from you a new Uni appears, spread evenly over the ring's area. The old ring put most spawns off-screen. |
| `spawnSpacing` | 60 | — | No two wild Unis closer than this, so they don't clump. |
| `wildLife` | 300 s | 120 | How long a Uni stays if left alone. At 120 s you often couldn't walk to it before it vanished in GPS mode. |
| `wildLifeJitter` | 0.25 | — | Each Uni lives `wildLife` ± 25%, so they don't all vanish together. |
| `despawnDist` | 700 | 1000 | A Uni this far behind you vanishes and frees a slot for new ones ahead. |
| `lureRing` | 60–200 | 60–220 | Where Lantern Lure Unis appear. |

**Result (simulated GPS walk):**

- About 4.7 Unis are on screen at the default zoom, and about 8 are within 180 m.
- The player battles about 39 an hour if they chase 3 in 5 of what they see.
- In tap-to-walk Explore mode you move very fast, so about 2 are on screen at a time.

### Shinies (`SHINY.odds = 4096`)

- 1 in 4096 wild Unis is shiny. That's about 1 shiny per 30–40 hours of play.
- Every shiny roll goes through one function, `rollShiny()` in `game.js`. It covers wild spawns and lures. The starter roll also uses `SHINY.odds`.
- **Dev mode:** the "Shiny 1 in" field changes the odds until reload. The "Force next spawn shiny" tool spawns a shiny next to you right away. If it can't find room there, the next wild spawn is shiny instead.

### Wild levels

- `TUNING.wildLevelOffset = -2` (was 0) and `wildLevelSpread = 2`: wild Unis are your team's average level −2, then ±2 at random.
- `RARITY[tier].lvlBump` adds levels for rarer tiers: rare +1, epic +2, legendary +3. The old code had epic +2 and legendary +3.

**Why:** at equal levels a 1-on-1 wild battle was close to a coin flip. The lead won 65% and lost about 60% of its HP every fight. With −2:

- The lead wins about 84% of the time and loses about 40% HP per fight.
- That drops to about 75% and 51% around level 30, where foes know their big moves.

Legendaries still arrive about 1 level above your team.

---

## 2. Catching

### Catch chance per throw

```
catch = RARITY.catch × HP bonus × coin × land-coin bonus × ring × berry   (capped 1%–97%)
HP bonus = 1 + (lowHpCatchBonus − 1) × (HP lost) ^ lowHpCatchCurve
```

- `lowHpCatchBonus = 4`: a Uni at 1 HP is 4× easier to catch than at full HP.
- `lowHpCatchCurve = 1.3`: most of the bonus comes from the bottom half of the HP bar. 50% HP gives ×2.2, 10% HP gives ×3.6.

The old formula was a fixed ×1 to ×3. For commons it hit the 97% cap at half HP, so lowering HP further did nothing.

### Flee chance after a breakout

```
flee = RARITY.flee × (1 − lowHpFleeCut × (HP lost) ^ lowHpFleeCurve) × berry
```

`lowHpFleeCut = 0.6`: a Uni at 1 HP flees 60% less often than at full HP.

### Base rates

| Tier | catch (was) | flee (was) |
|---|---|---|
| Common | 0.36 (0.55) | 0.07 (0.08) |
| Uncommon | 0.26 (0.40) | 0.10 (0.14) |
| Rare | 0.17 (0.27) | 0.15 (0.22) |
| Epic | 0.09 (0.15) | 0.22 (0.32) |
| Legendary | 0.045 (0.07) | 0.30 (0.42) |

Full-HP throws are harder than before, weakened throws are as good or better, and fleeing is rarer. Weakening a Uni is now clearly worth it at every tier.

### Odds with a plain Ancient Coin

No ring, no berry. "Caught before it flees" is the chance you catch it with unlimited coins.

| Tier | HP | Per throw | Flee per breakout | Caught before it flees | Old per throw / caught |
|---|---|---|---|---|---|
| Common | 100% | 36% | 7% | 89% | 55% / 94% |
| Common | 50% | 78% | 5% | 99% | 97% / 100% |
| Common | 10% | 97% | 3% | 100% | 97% / 100% |
| Rare | 100% | 17% | 15% | 58% | 27% / 63% |
| Rare | 50% | 38% | 11% | 84% | 54% / 84% |
| Rare | 10% | 62% | 7% | 96% | 76% / 93% |
| Legendary | 100% | 4.5% | 30% | 14% | 7% / 15% |
| Legendary | 50% | 10% | 23% | 33% | 14% / 28% |
| Legendary | 10% | 16% | 14% | 57% | 20% / 37% |

With a Gilded Coin, a Great ring and a Calm Berry, a legendary at 10% HP has a 58% chance per throw and a 95% chance overall.

### Other catch knobs (unchanged)

- `ringBonus` (nice 1.15, great 1.5, excellent 1.85)
- the coin `mult` values in ITEMS: Ancient 1, land coins 1.2 (×3 in total on their own land, from `landBonus` 2.5), Gilded 1.6, Relic 2.6
- the Calm Berry (×1.5 catch, ×0.5 flee)

---

## 3. Battles

### Type chart (`TYPE_CHART`)

Each type hits exactly 2 types for double damage and takes double damage from exactly 2. Before, Beast was weak to 4 types (Fire, Wind, Arcane, Shadow) and hit only 1. Water, Wind, Shadow and Divine were weak to only 1.

| Attacker | Super effective against |
|---|---|
| Fire | Nature, Beast |
| Water | Fire, Earth |
| Nature | Water, Earth |
| Wind | Nature, **Shadow** (was Beast) |
| Earth | Fire, Pixel |
| Arcane | Pixel, Beast |
| Shadow | Arcane, **Water** (was Beast) |
| Divine | Shadow, Arcane |
| Pixel | Divine, Wind |
| Beast | **Wind, Divine** (was Arcane only) |

The 0.5 resistances were not changed. Beast resists nothing, like a "normal" type.

### Moves (`MOVES`)

| Tier | Power | Accuracy |
|---|---|---|
| Starter | 40–45 | 100 |
| Middle | 55–70 | 90–100 |
| Big | 90–95 | 85–90 |

Outliers changed:

| Move | Change | Why |
|---|---|---|
| Halo Beam | power 50 → 45 | Strongest starter move by a lot. |
| Hex Ray | power 70 → 55 | Its defence drop always lands. |
| Tide Crash | power 70 → 65 | Other 100%-accurate middle moves are 65. |
| Thunder Verdict | power 80 → 75 | — |
| Fang Frenzy | power 75 → 70 | Anyone can learn it, and new players start with its scroll. |
| Cyclone, Quake Stomp | accuracy 85 → 90 | They were the weakest big moves. |
| **Stampede** (new) | Beast, 90 power / 90 acc | Beast had no big move: its auto-learnset listed Fang Frenzy twice. Beast-first Unis from the compact roster now learn Stampede at level 26. |

### Damage formula

The damage formula is unchanged and kept as is: it's the familiar DS-era formula.

- Damage = ((2·L/5 + 2) × power × atk/def / 50 + 2) × same-type 1.25 × type × crit 1.5 (1 in 16) × random 0.85–1.
- Fights last about 2.5–3 turns.

### Running away (`RARITY[tier].run`)

The run chance per tier moved from `game.js` into the table. The values are unchanged: 0.90 / 0.80 / 0.70 / 0.55 / 0.45, scaled by the speed ratio.

---

## 4. Levelling

- **XP curve:** `xpBase + xpSquare·L² + xpCube·L³` = 10 + 1.6·L² + 0.06·L³.
  - XP for the next level: L5 58 · L10 230 · L20 1130 · L30 3070 · L40 6410.
  - Was 12 + 2·L² (L20 812, L30 1812, L40 3212). That made level 30 only about 3 hours in, and every later level took about the same number of battles.
- **Team XP share:** `teamXpShare = 0.5` is new, like the DS-era Exp. Share. After a battle win, every other team Uni that hasn't fainted gets 50% of the winner's XP. Level-ups and new moves are still announced. Catch XP still goes only to the active Uni.
- **Stardust:** 60 → 100 XP, so it stays worth using mid-game.

Simulated at a busy 39 encounters an hour, half caught and half beaten:

| | Level 20 | Level 30 | Level 40 |
|---|---|---|---|
| Same lead all the time | 2.2 h | 6.2 h | 12.7 h |
| Rotating the lead (team average) | 4.8 h | 12.6 h | about 25 h |

So level 20 takes a few hours of play, and 30+ is a long-term goal. A relaxed player who battles about 25 Unis an hour takes about 1.5× as long.

---

## 5. Chests and the item economy

| Knob | Value | Was | What it does |
|---|---|---|---|
| `chestNear` | 180–600 | 260–700 | Where 60% of chests appear. The rest appear anywhere on the map. |
| `chestRecycleDist` | 700 | — | **Bug fix.** Chests never despawned, so the 12 slots filled with far-away chests and chests stopped appearing near you. Now, when the map is full, the farthest chest is removed if it's over 700 away. |
| `chestAlways` | 1–2 Ancient Coins | — | Every chest gives these on top of its rolls, so a chest is never a dud. |
| `chestRolls` | 1–2 | 2–3 | Rolls on the land's loot table. |

**Land loot tables** all follow one pattern (weights add to about 90):

- Ancient Coin 22 (2–3)
- the land's own coin 12
- a better coin about 7
- the land's 55-HP food 12
- Mend Tonic 8
- Rally Feather 5 (it used to be only in Celestial Park chests)
- Calm Berry 9
- then stardust, lures and scrolls

Each chest averages about 2.8 coins and 0.5 heal items.

**Starting items:** 40 Ancient Coins (was 15).

**Simulated 4-hour GPS sessions** (about 20 chests and 39 encounters an hour):

| Player | Coins | After 4 h |
|---|---|---|
| Careful: weakens Unis first, lands 85% of throws | +56/h found, −27/h thrown | about 160 coins. Never runs out. |
| Casual: throws at 75% HP, lands 65% | +56/h found, −55/h thrown | Roughly break-even, about 45 coins. About 1 in 4 hits zero at some point and has to open a few chests. |

Heal items come in at about 9 an hour and players use 2–5 an hour, so healing is affordable.

---

## 6. Healing

- **Constellation Carousel:** unchanged. Walk within `healRadius` (90) to fully heal the team.
- **`regenPerMinute = 0.03`** is new. Out of battle, team Unis that haven't fainted heal 3% of their max HP a minute, so they're full again in about 30 minutes. This keeps GPS play moving without making items pointless. Fainted Unis still need a Rally Feather or the carousel.
- **Result:** a player who fights everything walks to the carousel about once every 70 minutes. Casual players almost never have to.

---

## 7. Where each knob is read in `game.js`

| Knob | Read in |
|---|---|
| RARITY weight, lvlBump; `spawnRing`, `spawnSpacing`, `wildLife*`, `wildLevel*` | `spawnWild()` |
| `despawnDist`, `regenPerMinute` | `update()` and `regen()` |
| `chestNear`, `chestRecycleDist` | `spawnChest()` |
| `chestAlways`, `chestRolls` | `openChest()` |
| `lowHpCatch*` | `catchChance()` |
| `lowHpFlee*` | `fleeChance()`, called from `breakOut()` |
| `teamXpShare` | `shareXP()`, called from `checkFaint()` on a win |
| `xpCurve` | `giveXP()` |
| RARITY.run | `tryRun()` |
| SHINY.odds | `rollShiny()` |


## Dec 23 change: rarer chests that come and go
Jaden asked for chests at random spots, less often, appearing and disappearing over time.
- `maxChests` 12 -> 4; `chestEvery` 3 s attempts -> one new chest every 70-150 s; each lives 300-600 s (`chestLife`); spacing 220.
- Chests and the chest timer are saved, so reloading neither rerolls nor refills them.
- One new chest every ~110 s on average is about 33 an hour, but most appear out of reach and vanish; plan on 6-10 opened per hour of walking.
- To keep progress moving: `chestAlways` coins 1-2 -> 3-5, `chestRolls` 1-2 -> 2-3, `winCoins` (60% chance of 1-2 Ancient Coins after a wild win), `EGGS.chestEggChance` 6% -> 12%, `OUTFITS.chestFindChance` 5% -> 10%, `chestPity` 45 -> 20, and the "Treasure hunter" challenge needs 25 chests instead of 50.
---

## 7. Evolutions

Knobs live in `EVOLUTIONS` (end of `js/data.js`, guide: docs/EVOLUTIONS.md).
Simulator section 7 (4-hour run):

| Level | Unevolved lead wins | Evolved lead wins (stage) |
|---|---|---|
| 16 | 83% (loses 42% HP) | 90% (stage 1, loses 31%) |
| 32 | 73% (53%) | 92% (stage 2, 28%) |
| 48 | 71% (55%) | 95% (final, 21%) |

- Evolving is the reward for levelling: it undoes the slow slide in win
  rate at higher levels (wild Unis get their big moves).
- A wild stage 1-2 form (6% / 1.5% of spawns once their level allows) two
  levels below an unevolved lead wins about half its fights: worth a Gilded
  Coin.
- Levels: commons evolve at 16/32/48, legendaries at about 30/48/66. One Uni
  needs about 40 wins for level 16, 210 for 32, 580 for 48 (less with team
  XP sharing and Stardust): stage 1 in the first sessions, final forms are a
  long-term goal. Lower a line's levels in its row to make it faster.
- Stat growth per stage (`statGrowth`): commons +14%, legendaries +8%, so a
  common final form (x1.42) is about as strong as an epic base Uni and a
  legendary final form (x1.24) stays on top.

---

## 8. Mythicals

The five mythical Unis are covered in full in docs/MYTHICALS.md. Their numbers are in the `RARITY.mythical` row, `MYTHIC` and `MYTHICALS` at the end of `js/data.js`. Simulator section 8 checks them (`node tools/balance-sim.mjs`).

### Rarity

| | Weight | Per park spawn | GPS play (~125 spawns/h) |
|---|---:|---:|---:|
| Legendary | 0.5 | 1 in 200 | every 1.6 h |
| **Mythical** | **0.1** | **1 in ~1,000** | **every ~10 h** |
| Shiny | — | 1 in 4,096 | every ~33 h |
| Shiny mythical | — | 1 in ~4.1 million | — |

- **Tier weights.** The tier weights now add up to 100.1. Every other tier keeps its share to within 0.1 %.
- **Where they spawn.** Mythicals only enter a land's spawn pool on the park map (never on the street map or in World GPS).
- **One at a time.** Only one can be on the map at once.
- **Cooldown.** After one appears, the player's 2-hour cooldown starts.
- **Measured spawns.**
  - Simulator section 1: 0.10-0.12 % per land.
  - In-game test (80,000 spawns): 0.1 %.
  - With the cooldown: about 1 every 9.8 hours of park play.
- **Events.** Event tier boosts never apply to the mythical tier (`RARITY.mythical.events = false`).

### Battles (a team of 6 against a mythical at team level −2 ±2 +5)

| Team level | Unevolved team wins | Evolved team wins (Unis that faint) | Evolved rare/epic/legendary team |
|---|---|---|---|
| 15 | 22 % | 24 % (5.4 of 6) | 48 % |
| 25 | 31 % | 45 % (4.6) | 73 % |
| 35 | 36 % | 71 % (3.6) | 86 % |
| 45 | 33 % | 74 % (3.5) | 90 % |
| 55 | 34 % | 92 % (2.4) | 97 % |

- **Per mythical, against an evolved level-35 team:**

  | Mythical | Team wins |
  |---|---|
  | Nyxmoor | 68 % |
  | Tempestrix | 66 % |
  | Pyrelume | 79 % |
  | Bitnova | 75 % |
  | Astraeon | 68 % |

- **What a fight looks like.** A good evolved team usually wins, but most of the team faints doing it. That's why a mythical goes back to its spot, healed, when you run or lose: you can heal at the carousel and come back.
- **Tuning changes.**
  - Astraeon's Blessing (heal 50 %) was swapped for Mirror Charm. With Blessing, teams won only 16 %.
  - Nyxmoor's Stone Skin (+2 defence) became Hide (+1). The foe keeps its stat stages through your switches, so +2 stacked too fast.
  - Tempestrix got Sky Dive instead of Tailwind, and more HP and defence (teams won 92 %).

### Catching (weakened to 20 % HP, team level 35)

| Coins | Caught | Fled | Throws (avg) |
|---|---|---|---|
| Ancient Coin only | 53 % | 47 % | 9.8 |
| Gilded Coin + Calm Berry | 87 % | 13 % | 6.7 |
| Land coin + Calm Berry | 95 % | 5 % | 4.1 |
| Relic Coin + Calm Berry | 94 % | 6 % | 4.5 |

- **Per throw at full HP, Ancient Coin:** 1.5 %.
- **The best kit still takes several good throws.**
- **Flee grace.** It never flees on its first 2 breakouts (`MYTHIC.fleeGrace`). After that, the flee chance is 15 %, lowered by low HP and by a berry.
- **Getting it to 20 %.** An evolved team weakens it to 20 % without knocking it out in about 6 fights out of 10.

## 9. Uni Power

Uni Power (`UNIBOX.power` in `js/data.js`, formula and tuning in docs/UNIBOX.md) is one number for how strong a Uni is. Simulator section 9 fights about 11,000 random 1-on-1 battles (every species, evolved form and mythical, levels 5-70, real battle maths and turn order) and checks that the higher Power wins: 82% overall, 74% at the same level, 89% when levels are up to 20 apart; equal Power wins 51%, 1.41x the Power 82%, 2x 95%. Keep the overall line at 75% or more if you change the weights or the battle maths.

- Later the same day (Jaden): chests last longer and come a bit more often: `chestEvery` 70-150 s -> 60-120 s, `chestLife` 5-10 min -> 10-20 min, `maxChests` 4 -> 5.

## Carousel healing
The Constellation Carousel heals the whole team for free at any time (`TUNING.carousel.onlyWhenAllFainted: false`): tap it, or walk onto it. A floating heal sign with circling stars marks it across the map (`TUNING.carousel.effect`).
