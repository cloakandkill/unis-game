# Unibox, stats pages, Uni Power and turn order

Code: `js/unibox.js`. Numbers: `UNIBOX` at the end of `js/data.js`. Everything below can be changed there without touching code.

## The Unibox
Open it from **Team → Unibox**. It lists every Uni you own, team included.

- Each card has a dot in its rarity's colour (`RARITY[tier].colour`), and small bars under the level that show which form of its line it is (2 of 5 lit = the base Uni).
- **Team Unis** have a coloured border and a TEAM tag (LEAD for the first one). Favourites show ★, shinies show the sparkle.
- **Sorts:** Unidex, Set, Recent, Power, Level, Name, Type, Rarity, Land. Tap the sort in the search bar to see them all. Tap one to sort by it; tap it again to flip the direction (▲ low/A first, ▼ high/Z first). Each button's first direction is in `UNIBOX.sorts` (`dir`). The choice is remembered on the phone.
  - *Unidex* (id `species`, the default) = Unidex order: a line's forms sit together, first form to final form. Flipping it turns the lines around, not the forms inside them.
  - *Set* = the sets of `UNIDEX.sets` (docs/UNIDEX.md), each under its title, in Unidex order inside. Holiday Unis are in no set, so they come last, under "Seasonal Unis". A new set shows up here by itself.
  - *Type* = first type in the order of `TYPES`, then second type.
  - *Rarity* = the order of `RARITY` (so a new tier sorts where it sits in that table; Mythical is added last, so it is the top tier: first when sorting high-first).
  - *Land* = the land it was caught in, in `LAND_ORDER`.
  - Ties always fall back to Unidex order, then level (high first), then the order you got them, so the list never jumps around.
- **Search, sort and filters** are one slim bar. See "Finding a Uni" below.
- **Fast with big boxes:** only `UNIBOX.pageSize` Unis are drawn at first (60); more load as you scroll (or tap Show more). Pictures are plain images made once per species (and once for its shiny) and reused, so there is no 3D in the list. Sorting 500 Unis takes a few milliseconds.
- **Tap** a Uni for its stats page. **Hold** one (`UNIBOX.longPressMs`) for a quick menu: Stats, Swap into team (or Add to team, or Swap and Remove from team), Make buddy, Favourite, Release.
- **Your team** stays at the top while you scroll. See the next part.

## Finding a Uni

Code: `js/finder.js`. Words and settings: `UNIBOX.finder` in `js/data.js`. Try it: `mythicals.html?view=trade&many=300` and `mythicals.html?view=box&many=300` (add `find=shiny wind` to type for you, or `open=sort` / `open=fil`).

The Unibox and trading share one bar, one set of sorts and filters, and one card.

- **Search** finds as you type. Every word has to fit: any part of the name or nickname, or the start of a type, land, rarity, `shiny`, `favourite`, `team` or `buddy`. A number is a level. So `shiny wind` or `berk rare 30` work. The ✕ clears it.
- **Sort** (the button that names the current sort) opens all the sorts. Picking one closes them again.
- **Filters** (the button with three lines) opens switches, types, rarities and lands, each on a line you can swipe. The red number says how many are on. They also stand under the bar; tap one there to take it off.

**Picking a Uni to trade** (offering one, or sending one back) uses the same bar, stuck to the top. Cards show level, Uni Power, types and rarity, TEAM or LEAD, ★ for a favourite and ♥ for your buddy. A Uni that can't go is grey and says why. Tap a Uni to pick it, then **Offer** (or **Trade**) at the bottom, which also warns when it's on your team, your buddy, a favourite, shiny, or your only one of that form. When you send one back, the Uni you would get stays at the top of the page. The trade sort is remembered on the phone, apart from the Unibox's. The search and filters stay while you go back and forth with the same friend, and clear after a trade.

| You want | Change |
|---|---|
| other switches, or another order | `UNIBOX.finder.filters.box` / `.trade` (the ids are listed above them) |
| another first sort in trading | `UNIBOX.finder.tradeSort` |
| other words | `UNIBOX.finder.labels` and `.words` |
| new sorts | `UNIBOX.sorts`; both places follow |

**For coders:** a new switch is one line in `filterUnis` (`js/unibox.js`) plus its id and label in `UNIBOX.finder`. `FN.bar(...)` puts the bar on any page, and `UB.pickForTrade({ title, note, who, get, go, block })` opens the picking page and gives back the Uni, or null.

## Your team

Code: `js/team.js`. Words and settings: `UNIBOX.team` in `js/data.js`. Try it: `mythicals.html?view=swap` (also `view=team` and `view=room`; it really works there, on a made-up collection).

**Swapping never needs a removal first.** Three ways lead to it:

| Where | What the player does |
|---|---|
| **The strip at the top of the Unibox** | Tap a team Uni (it turns gold), then tap any Uni in the list. Sorting, search and filters work as usual, and each card also shows types and health while you choose. Tap another **team** Uni instead and the two trade places. Tap the dashed + to fill a free place. |
| **The Team page** | **Swap** beside a Uni opens the Unibox with that Uni picked. |
| **A Uni's own page, or its hold menu** | **Swap into team** shows the team; tap who makes room. A team Uni has **Swap** there. |

- The new Uni takes over the old one's place in the order. The first place leads.
- **Undo** shows after every change (swap, trade places, add, take out, lead) for `undoSeconds`, on the strip, the Team page and the Uni's page. It goes away early if the team changes some other way, such as a trade.
- Nothing changes in the middle of a battle: the player reads the `busy` words. Your buddy, eggs, trades and auto battle are not touched. An auto battle that is already running finishes with the Unis it started with.
- Fainted Unis can be swapped in and out. They show grey.

| You want | Change |
|---|---|
| other words | `UNIBOX.team.words` (`{name}` is the Uni tapped, `{out}` the one it replaces) |
| Undo to stay longer or shorter | `UNIBOX.team.undoSeconds` |
| a bigger or smaller team | `TUNING.partySize`; the strip and the pages follow |

**For coders:** make every team change through `change(ids, text)` in `js/team.js` (or `place`, `add`, `remove`, `lead`), so undo and the battle check work for it.

## The stats page
Opened from the Unibox or the Team list. It shows:
- the portrait, name (and species if nicknamed), level and XP bar, types, rarity, shiny marker, team/buddy tags;
- **Uni Power**, big, with its rank in your Unibox (#3 of 120);
- **HP, Attack, Defence, Agility** with bars (Agility is the old "speed" stat; there is still only one such stat, `spd` in code);
- every move with its type, power, accuracy and what it does (goes first, heals, drains, raises or lowers a stat);
- **Evolution:** (mythicals say they don't evolve, and have no Breed button) the whole chain in order, first form to final form (caught in colour, seen in grey, not met as a dark shape and ???; tap one for its Unidex entry), what the next form needs with ✔/✘ (level, item, time of day, km walked as buddy, from `EVOLUTIONS`), where a missing item is found, and the button:
  - **Evolve** when everything is met;
  - **Use <item> to evolve** when the next form needs an item and you have it (it uses one);
  - otherwise a greyed Evolve button and a "Still needed" line;
- where and when it was caught (or hatched, or "Your starter"), who met it first and whether it came in a trade;
- team management: Swap into team (Add to team when there is a free place) / Swap and Remove from team, Lead the team, Make buddy, ☆ Favourite, Rename, Breed, **Release**.

### Releasing
Releasing sends a Uni home for good and gives `UNIBOX.release.item` (Ancient Coins) × `byRarity[tier]` (× `shinyMultiplier` for a shiny). The amounts are below what it costs in coins to catch that tier, so catching just to release never pays. Favourites, your buddy, a Uni in a trade and your last Uni can't be released (the page says why).

### Land caught in (`u.caughtLand`)
| How you got it | caughtLand |
|---|---|
| Caught | the battle's land (the land the wild Uni stood in, or the real-world map's land for that spot) |
| Hatched from a chest egg | the land of the chest the egg came from (`egg.land`) |
| Hatched from a bred egg | the land where it hatched |
| Starter | its home land |
| Traded | the original catcher's value travels with the Uni (`tradeSnap` → `fromSnap`, 10 keys, inside the 12 that `firestore.rules` allows, so no rules change); an unknown land, or an older snapshot without it, becomes the species' home land |
| Anything else (dev tools, gifts) | the land you're standing in |
| Old saves | filled in from the species' home land when the save loads (`UB.repair`) |

## Uni Power
One number that says at a glance how strong a Uni is. It's shown in the Unibox, on the stats page, in **both info boxes in wild battles** and in **friend battles** (view only; it never changes a fight).

```
Power = scale
      × (HP × Defence) ^ bulk                                  how long it lasts
      × (Attack × (2 × level / 5 + 2) × bestMove) ^ offence    how hard it hits
      × Agility ^ agility                                      going first
      × rarity[tier]
bestMove = its strongest damaging move: power × accuracy / 100, × stab if the move
           matches one of its types (minMove if it has no damaging move)
```
Stats are the Uni's real stats at its level, so level, species, evolution and rarity all count through them. Why this shape: in the battle maths the side that wins is (roughly) the one whose bulk × hitting power is bigger, so the square-root-like product of the two is the natural "strength" number; Agility adds a little for striking first.

Weights now (`UNIBOX.power`): scale 0.1, bulk 0.5, offence 0.4, agility 0.15, stab 1.25, minMove 20, every rarity 1. A starter is about 40 at level 5 and 1,500 at level 50; a mythical at level 50 is about 4,400; a final-form legend at level 100 is about 14,000.

### Calibration
`node tools/balance-sim.mjs`, section 9, fights thousands of random 1-on-1 battles (any species or form, levels 5-70, with the real battle maths and turn order) and checks whether the higher Power won:

| | higher Power wins |
|---|---|
| all fights | 82% |
| same level | 74% |
| within 6 levels | 81% |
| up to 20 levels apart | 89% |

| Power ratio | 0.5× | 0.71× | 1.0× | 1.41× | 2× |
|---|---|---|---|---|---|
| win rate | 4% | 17% | 51% | 82% | 95% |

(Latest run: 10,970 decided fights, every species, evolved form and mythical, levels 5-70.)

The weights were picked by a grid search over bulk, offence and agility (30,000 fights, half held back to check), which found 0.5 / 0.4 / 0.15 best; the plain square-root version without Agility scored 80.0% vs 80.3%. Per-rarity multipliers didn't help (rarity is already in the base stats), so they are all 1. What Power can't see is the type matchup of a particular fight, which decides most of the remaining 20%. If you change the weights or the battle maths, run the simulator and keep the "higher Power won" line at 75% or more and the 1.00× bucket near 50%.

## Turn order (Agility)
Every turn, in wild battles and friend battles alike (`UB.firstMover`; `js/pvp.js` runs the same rule inside its engine):
1. **Priority first.** Switching Unis or using an item always goes before any move. Between two moves, the one with the higher `effect.priority` goes first (Quick Pounce has priority 1).
2. **Then Agility.** The higher Agility moves first, counting stat stages (Tailwind +2, Root Shriek −2 on the foe, ...).
3. **Then a coin flip** on an exact tie. In wild battles it's random; in friend battles it comes from the battle's shared seed (the turn's seeded rng), so both phones get the same answer. The coin is only flipped on a tie, so friend-battle replays are exactly as before (500 random replays compared with the previous engine: identical).

The order is worked out again at the start of every turn, so when a Uni faints or is switched out, the one that comes in uses its own Agility straight away. The battle says who is quicker when the battle starts and whenever a new Uni comes in (`UNIBOX.turnOrder.announceOrder`), and the info box of the side that will move first carries a FIRST tag (`showFirst`). Run chance still uses the Agility ratio, as before.

## Evolution prompt after battles
After a battle you win, and after every catch, each team Uni that is ready to evolve gets an "X can evolve!" card with **Evolve now / Later** (`UNIBOX.evolvePrompt.afterBattle`). It never shows during a battle or the catch, and it waits until the "New Uni caught!" card is closed and the map is free (checked every 0.4 s; `settleMs` adds an extra pause, 0 by default). Later remembers the level and doesn't ask again until the Uni levels up; its stats page keeps the Evolve button. (The card itself is js/evolve.js's prompt; Unibox only queues it.)

## Saves
New optional fields on a Uni: `caughtLand`, `fav`, `starter`. Older saves load as before and get `caughtLand` filled in. The sort and filter choice is kept on the phone (`localStorage` key `epic-unibox-ui`), not in the save.

## For coders
`js/unibox.js` exports: `power(u)`, `powerCalc(...)` (pure, used by the simulator), `firstMover(a, b, rnd)`, `orderText`, `fasterSide`, `sortUnis(list, id, dir)`, `filterUnis`, `sortKey`, `showUnibox()`, `showUni(u, back)`, `evoState(u)`, `canRelease(u)`, `releaseReward(u)`, `afterBattle()`, `settled(cond)`, `repair(save)`, `init(ctx)`. It imports only `js/tier-look.js`, `js/team.js` and `js/finder.js`, which need no browser to load, so node tools can import it. To add a sort: add a case to `sortKey` and a row to `UNIBOX.sorts`.
