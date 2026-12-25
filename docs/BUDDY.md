# Buddy bond

Added Dec 25. Players feed, pet and play with their buddy Uni. That earns hearts, and hearts bring levels, perks,
tricks and gifts. Everything you may want to change is in **`js/buddy-data.js`**: levels, limits, perks, food, gifts,
games, tricks, every movement, every sentence, the look and the sounds.

After any change:

1. `node tools/check_buddy.mjs` finds typos and prints how many days each level takes.
2. Open **`buddy.html`** (on the live site: add `buddy.html` to the game's address). It shows the real screen on
   several phone sizes, light and dark, with any Uni and any number of hearts. Everything works and nothing is saved.
   Handy: `buddy.html?uni=lavablob&hearts=120&show=gift&phone=small`. The comment at its top lists all options.

## For players

- **Open it:** the round button with your buddy's face at the bottom left of the map, a tap on your buddy on the map,
  Menu > Today, or "Play with ..." on its page.
- **Pet:** rub it with a finger. It leans in, closes its eyes and purrs. Every Uni has one favourite spot; finding it
  is a little surprise. Drag next to the Uni to turn it around.
- **Poke:** a quick tap gets a different reaction for each part: ears, chin, belly, tail, wings, feet ...
- **Feed:** tap a food. A Uni loves one taste, by its first type, and that gives an extra heart.
- **Play:** Catch (flick the ball), Bubbles (tap one and it leaps), and tricks it learns as you get closer.
- **Gift:** once you've had 3 hearts together in a day, it finds you a gift. It waits until you open it.
- Walking together, winning battles and AR photos give hearts too.

## Promises to keep

- **Hearts are never taken away.** They belong to that one Uni and stay when it evolves, when the player picks another
  buddy and when it's traded.
- **A day off costs nothing.** The Uni isn't sad: it has saved up extra hearts (`away`), up to 5.
- **Battles stay fair.** Perks only work for the current buddy and do nothing in friend battles, against land leaders
  or against group bosses. "Hangs on" works once a day, in wild battles only.

## Levels

`levels` is a list, from the first level to the last.

| Now | Hearts in all | Perk | New trick |
|---|---|---|---|
| New buddy | 0 | | Say hi |
| Friend | 5 | Finds gifts: one a day | Spin |
| Good friend | 25 | Treat nose: 12% chance of a treat after a win | Roll |
| Great friend | 60 | Quick rest: HP comes back twice as fast on the map | Backflip |
| Best friend | 120 | Hangs on: once a day, 1 HP instead of fainting | Dance |
| Forever friend | 220 | Golden heart, little hearts on the map, bigger gifts | Heart show |

A full day gives 18 hearts, a short visit about 8. So the last level takes about two weeks with everything done, or
about four weeks with a short visit a day.

- **Change a level:** its `name`, `hearts`, `perk` or `reward`. Rewards are claimed like all others (docs/REWARDS.md).
- **Add a level:** add a line, and one more number to `gift.picks` and `gift.treasure.chance`. The rows of hearts
  everywhere get longer by themselves.
- **Move a perk** to another level by moving its `perk: "..."`. Leave it out and nobody gets that perk.
- **Perk strength:** `perks` (`chance`, `speed`, `perDay`), with the words players read. A brand new perk also needs a
  line of code where it does its work: ask `BB.has("id", u)` in js/game.js.

## What gives hearts

`care`: `hearts` each time, and how many `times` a day it counts for each Uni. After that the player can go on, just
for fun. Walking counts every `km`, battles `every` so many wins. `resetHour` is when the day starts. `away` is for the
days a player missed. Set `times` to a small number rather than removing a line.

## Food

**A new treat** is one entry in `treats` and one in `foods`:

```js
// in treats: an item of its own
treat_plum: { name: "Frost Plum", rarity: "rare", colour: "#8a9af0", model: "berry", chest: 4, desc: "So cold it squeaks.",
  svg: `<circle cx="20" cy="22" r="13" fill="#8a9af0" stroke="#1e1a24" stroke-width="2"/>` },
// in foods: what it does
treat_plum: { taste: "zingy", hearts: 2 },
```

| Line | What it does |
|---|---|
| `svg` | Its picture, drawn on a 40 x 40 grid (the Bag, chests, the food cards) |
| `model` | Its 3D shape: cookie, bun, pepper, strips, melon, drops, mochi, cake, berry, fish, tart, cup. New shapes: `SHAPES` in js/buddy-room.js, a few balls and boxes each |
| `colour` | The colour of its shape and its crumbs |
| `chest` | How often it turns up when a chest holds treats (0 = never) |
| `land` | Only in that land's chests |
| `taste` | sweet, spicy, savoury, fresh, zingy, plain (nobody's favourite), any (everyone's) |

Any other item can be food too: add its id to `foods` with a `model`. Calm Berry, Bouncy Berry, Smoked Fish,
Starberry Tart, Nightshade Tea and Ambrosia already are. Never change a treat's id once players own it.

Treats come from chests (`chest.chance`, `chest.n`), gifts, the treat nose, level rewards and two daily quests
(`quests`). `firstVisit` is the bag every player gets once. `emptyBag` is a small snack, once a day, for players with
nothing to feed, so nobody is ever stuck.

**Who likes what:** `tastes`, by a Uni's first type.

## Gifts

`gift.needHearts` hearts in a day, then one gift. `picks` says how many things are in it at each level, `finds` what
they can be, `treasure` is the rare extra. `places` is where it says it found it, by land: just add lines.

## Movements

Every reaction and trick is a list of moves, played one after the other:

```js
{ id: "bow", icon: "🙇", name: "Bow", level: 2, moves: [{ do: "nod", s: 0.8, times: 1, eyes: 0 }, { do: "jump", s: 0.5, up: 0.5, stars: 6, sound: "cry" }] },
```

| `do` | What it does | Extra numbers |
|---|---|---|
| jump | hops | `up`, `times` |
| spin | turns round | `turns`, `up` |
| flip | somersault | `turns` (minus = the other way), `up` |
| roll | cartwheel | `turns` |
| step | dance step to a place | `x`, `z`, `up` |
| sway | rocks from side to side | `by`, `times` |
| nod, shake, tilt | only the head | `times`, `by` |
| squash | squeezes down (minus: stretches up) | `by`, `times` |
| nuzzle | comes close to you | |
| clip | one of the model's own animations | `clip`: Happy, Walk, Attack, Hit, Idle |
| wait | nothing | |

Each move also takes `s` (seconds), `eyes` (0 closed, 1 open), `hearts`, `stars`, `crumbs` (how many fly off) and
`sound` (from `sounds`, from `SOUND.sfx`, or "cry" for the Uni's own voice). The moves turn the whole Uni, so they work
for every shape and size. **A new Uni needs nothing:** its parts are found from the names of its bones (docs/MODELS.md).

- `reactions`: hello, food, petting, gifts, a poke on each part, and little idle moves.
- `petting`: how much rubbing one pet takes, how soon the first little heart shows, whether a resting finger counts, how
  far beside the Uni a thumb still counts, and the heart that fills up above the finger. Lower `rub` makes it quicker.
- `tricks`: add one with any `id`, a `name` and the `level` it needs.
- `games`: seconds, how many throws or bubbles, points. A new game needs code in js/buddy-room.js (copy Bubbles).

## Words and look

- `words`: every sentence. A list `[...]` is picked from at random, so add as many as you like. `{name}` is the Uni.
- `room.scene`: "here" for the painted scene of the land you're in, "home" for the Uni's own land.
- `room.height`: how small and how tall a Uni is shown. `room.widest`: how much of the screen its wings may fill.
- `room.bits`: fewer hearts and stars (0.5), or none (0).
- `map`: the gift bubble over your buddy and the golden hearts. `mapButton: false` hides the round button.
- `on: false` switches the whole feature off. Hearts already earned stay saved.

## Behind the scenes

| File | What it does |
|---|---|
| js/buddy-data.js | All settings (this guide) |
| js/buddy.js | Hearts, limits, gifts, perks, the map button, saves and trades |
| js/buddy-room.js | The buddy screen: 3D, touch, food, games |
| js/buddy-mark.js | The bubble and the hearts on the map |
| buddy.html, tools/check_buddy.mjs | Preview and check |

- **Saved:** `bond` (hearts) and `spot` (favourite spot found) on the Uni, and `S.bond` with today's counts, which
  starts afresh each day. That's under 20 letters for each Uni you've bonded with.
- **Trades:** the hearts travel as one extra field. A trade can hold 12 fields (firestore.rules) and a classic Uni with
  hearts uses all 12, so there's no room for another without new rules.
- **No new Firebase rules** were needed.
- **Phones without 3D** get the Uni's picture instead, with petting, food and tricks but without the two ball games.
- Players who asked their phone for less motion get fewer hearts and stars and no idle moves.
- **Dev tools** (hold your name at the top left): Buddy: +10 hearts, new day, clear its hearts, 5 of every food.
