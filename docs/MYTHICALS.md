# Mythical Unis

Mythicals are the rarest Unis in EPIC. There are five, one for each land. They
are very strong, hard to catch and much bigger than other Unis.

Where things are:

| What | Where |
|---|---|
| Numbers and creatures | the end of `js/data.js`: `RARITY.mythical`, `MYTHIC`, `MYTHIC_MOVES`, `MYTHICALS` |
| Game logic | `js/mythic.js`: spawning, cooldown, saving, banner, aura, battle and dex hooks, dev tools |
| Hooks in other files | `js/game.js` (calls to `MY.*`), `js/scenes.js` (`sizeOf`, `aura`), `js/dev-tools.js` |
| 3D models | `models/<id>.glb`, made by `tools/blender/make_models.py` (mythic mode, see below) |
| Menu pictures | `js/art.js` (`look.mythic` parts) |
| Balance | `node tools/balance-sim.mjs` section 8 |

## The five

| Uni | Land | Types | Signature move | Other moves (level 40: ultimate) | Look |
|---|---|---|---|---|---|
| **Nyxmoor** | Dark Universe | Shadow / Earth | Midnight Requiem: Shadow, 110 power, 90 accuracy, lowers your attack | Shade Bite, Hide, Quake Stomp; Total Eclipse | A stone gargoyle titan with huge bat ears and bat wings, a floating crescent-moon crown, violet glowing eyes and floating crystals |
| **Tempestrix** | Isle of Berk | Wind / Water | Stormbreak: Wind, 110 / 90, raises its speed | Tide Crash, Sky Dive, Maelstrom; Sky Splitter | An ancient storm dragon: a storm-cloud crown, golden dragon wings, back spikes and crackling lightning bolts at its sides |
| **Pyrelume** | Wizarding World | Arcane / Fire | Phoenix Rune: Arcane, 110 / 90, heals 30% of the damage | Hex Ray, Mirror Charm, Inferno Roar; Astral Rift | An arcane phoenix with grand five-feather fire wings, three long tail plumes with glowing tips, a crest and a ring of runes |
| **Bitnova** | Super Nintendo World | Pixel / Divine | Warp Nova: Pixel, 110 / 90, raises its attack | Combo Jump, Power-Up, Sun Flare; Game Over | A cosmic bunny spirit with a crown of stars, star eyes, an orbiting ring of light and floating crystals |
| **Astraeon** | Celestial Park | Divine / Arcane | Starfall Verdict: Divine, 110 / 90, lowers your defence | Thunder Verdict, Mirror Charm, Rune Storm; Judgement Ray | A celestial lion guardian with a golden mane, starry fur, a halo, white-and-gold wings and a three-plume tail |

All five are original designs. No franchise characters or names are used.

Every mythical also has:

- a glowing ring of light (a nimbus) behind its head
- a glowing sigil on its chest
- a coloured aura on the map, in battle and in the catch screen (`aura` colours)

The base stats are about 108-122 each. Legendaries are 66-92 and final-form legendaries reach about 115.

## How rare

| | Per park spawn | On a GPS walk (~125 spawns an hour) |
|---|---|---|
| Legendary | 1 in 200 (`RARITY.legendary.weight` 0.5) | about 1 every 1.6 hours |
| **Mythical** | **1 in about 1,000** (`RARITY.mythical.weight` 0.1) | **about 1 every 10 hours** |
| Shiny | 1 in 4,096 (`SHINY.odds`) | about 1 every 33 hours |
| Shiny mythical | 1 in about 4.1 million | the rarest thing in the game |

**How the game picks a spawn:**

1. It picks a tier using the `RARITY` weights.
2. Only tiers that the land's pool contains can be picked.
3. The land's mythical joins the pool only when all of these are true:
   - **You are on the park map.** Mythicals never appear on the real-world street map or in the World GPS dev modes. `WORLD_MAP.outsideSpawns.noTiers` still lists `"mythical"`.
   - **No mythical is on the map.** At most one at a time (`MYTHIC.maxOnMap`).
   - **The cooldown is over.** After one appears, no other comes for `MYTHIC.cooldownHours` (2 hours). The cooldown is per player and saved.

**Events can't make mythicals more common.** `RARITY.mythical.events = false`, so event rarity and type boosts are ignored for this tier. An event's shiny boost still applies to the shiny roll.

## How they behave

- **Arrival.** When one appears:
  - a banner slides in: "A mythical Uni has appeared nearby!"
  - the phone buzzes (`MYTHIC.vibrate`)
  - three bursts of light go off where it stands
  - a tall column of light rises there and settles into a soft beam you can see from across the land
- **Size.** `RARITY.mythical.scale` makes it bigger in each view:
  - map: ×1.7
  - battle: ×1.3
  - catch screen: ×1.25

  The battle and catch sizes are chosen so the model still fits those cameras. In the catch screen a big Uni stands a little farther back and doesn't jump right up to the camera. Any species or tier can have `scale`, either a single number or `{ map, battle, catch }`.
- **How long it stays.** It stays 15-20 minutes (`MYTHIC.life`), wherever you walk. It is saved in `S.mythic.cur`, so if the page reloads it is still there. When you come back to the park map from the street map, it is back too.
- **Running away.** If you run, use a Fog Bomb or your whole team faints, it goes back to its spot fully healed, until its time runs out (`MYTHIC.staysAfterRun`). Beating it, catching it, or it fleeing ends it.
- **Fleeing: why it works this way.** Finding one takes about 10 hours of play, so losing it to one unlucky breakout would feel awful. But if it never fled, a big enough coin pile would make the catch certain, with no tension. So:
  - it never flees on its first 2 breakouts (`MYTHIC.fleeGrace`)
  - after that, each breakout has the usual flee chance: 15% at full HP, lower when it's weak or calmed with a berry
- **Never from eggs, breeding or evolution.**
  - Mythicals are not in `UNIS`, so chest eggs, the land-dex challenges and normal spawn lists never include them. They are in `ALL_UNIS` and `SPECIES`, so everything else knows them.
  - An owned mythical can't breed (`breedBlock`).
  - Mythicals have no `evo` and no `EVOLUTIONS` line. The registration code removes `evo` even if someone adds one.
- **Trading and friend battles** work like any other Uni. They are not blocked.
- **Unidex.** A "✦ Mythicals ✦" section sits after the five lands, with glowing cards. They don't count toward a land's "catch them all" goal. The rarity label "Mythical" shows as a shimmering rainbow everywhere (`.rar[data-r="mythical"]`).
- **Rewards.** Beating or catching one gives ×6 XP (`RARITY.mythical.xp`).

## Dev tools

- **Spawn a mythical here.** Spawns your land's mythical next to you (a random one off the paths). It doesn't start the cooldown and replaces any mythical already on the map.
- **Mythicals: reset cooldown.** A mythical can appear again with the next spawns (still about 1 in 1,000).
- **Spawn a Uni.** The picker lists the five as "(Mythical)".
- **Clear wild Unis and chests.** Also removes the current mythical for good.

## Adding a mythical

1. Add a signature move to `MYTHIC_MOVES`: 110 power and 90 accuracy, with at most one effect.
2. Copy an entry in `MYTHICALS` and give it:
   - a new `id`
   - `land` and `types`
   - `base` stats of about 105-125
   - a `learnset` with four level-1 moves (including the signature) and a level-40 move
   - a `look` with `mythic: true`
   - `shiny` colours
   - `aura` colours: `[main, second]`
3. Mythical look parts (on top of the normal parts list):
   - `top`: `crescent` or `starcrown`
   - `tail`: `plume`
   - `extras`: `crystals`, `starmane`, `storm`, `runes`
   - `wing`: a colour for feather wings
   - `nimbus: false` turns off the ring of light
4. Make its model:
   - `python3 tools/blender/make_models.py --only <id> --squash --previews /tmp/previews`
   - look at the previews
   - the manifest is updated for you
5. Run `node tools/balance-sim.mjs` and read section 8. With two mythicals in one land, they share the mythical tier.

**Mythic mode in the generator** (`look.mythic`):

- grown-up proportions, like an evolution stage 2
- wings ×1.4, horns ×1.25, ears ×1.12, tail ×1.25
- hats ×1.35
- five-feather wings
- the nimbus and the sigil
- every mythical is made `MYTHIC_H` (2.65) tall, and the game scales it per view

## Tuning

The numbers live in the `RARITY.mythical` row and the `MYTHIC` table:

| Knob | Value | Effect |
|---|---|---|
| `RARITY.mythical.weight` | 0.1 | Share of park spawns. 0.05 means 1 in 2,000. |
| `catch` / `flee` | 0.015 / 0.15 | Catch chance per throw at full HP with an Ancient Coin; flee chance after the grace breakouts. |
| `lvlBump` | 5 | It appears at your team's average level +3 (±2). |
| `run` | 0.30 | Hard to run from (but it waits for you). |
| `xp` | 6 | XP multiplier. |
| `scale` | map 1.7 · battle 1.3 · catch 1.25 | Keep battle at 1.3 or below and catch at 1.25 or below so they still fit the cameras. |
| `MYTHIC.cooldownHours` | 2 | Minimum time between two mythicals for one player. |
| `MYTHIC.life` | 900-1200 s | How long it stays. |
| `MYTHIC.fleeGrace` | 2 | Breakouts before it can flee. |
| `MYTHIC.staysAfterRun` | true | Whether it goes back to its spot after you run or lose. |

Simulator results are in docs/BALANCE.md, section 8.
