# The Unidex

Every form of every Uni has its own entry: 770 of them. Code: `js/unidex.js`. Settings: `UNIDEX` in `js/data.js`.

- **Order:** land by land (`LAND_ORDER`), one row per evolution line, first form to final form. The land's Unis that don't evolve
  (its Mythical, leader Uni and group boss) come last. The number is the place in this order, so it moves when you add a Uni.
- **An entry is** caught (in colour, with how many you've had), seen (grey, with its name) or not met (a dark shape and ???).
  Tapping one you haven't met says how to get it. A row with every form gets a gold frame.
- **Tap an entry** for its page: dex text, types, where it lives, shiny colours and its evolution chain. Tap another form in the chain to open that one.
- **The same chain** is on a Uni's stats page (`EVO.lineHtml`).

## Change things

| you want | change |
| --- | --- |
| hide the numbers, or other words for ??? and "Don't evolve" | `UNIDEX` in `js/data.js` |
| a name | docs/EVOLUTIONS.md, "Names". The full list is docs/UNI-NAMES.md |
| an entry's text | `dex` on the Uni; evolutions and classics have shared texts (`STAGE_TXT`, `EVOLUTIONS.classic.dex`), or give one form its own with `{ 3: { dex: "..." } }` in its row in `EVOLUTIONS.lines` |
| a picture | docs/ICONS.md |
| a new Uni or evolution | add it as docs/EVOLUTIONS.md says; it gets its entries by itself |
| sizes and colours | the `CSS` at the top of `js/unidex.js` |

## What counts as caught

The save holds `S.dex = { formId: how many }`. Catching, hatching, trading in, starting with or evolving into a form adds one.
Older saves are filled in when they load (`repairDex` in `js/evolve.js`): every form already counted as caught, every form in the Unibox,
and the forms those evolved through where the save shows it.

## Every form counts as its own Uni

Howlpip, Howlpup and Howlhound are three different Unis everywhere something is counted: challenges, land goals, daily quests,
event tasks, the number on a player's card, and what auto battle leaves alone as new. Two switches, `UNI_COUNTS` in `js/data.js`:

| setting | now | what it does |
| --- | --- | --- |
| `evolvingCountsAsNew` | `true` | evolving into a form counts for "Catch 12 different Unis" goals |
| `evolvingCountsAsCatch` | `false` | evolving also counts for "Catch 10 Fire Unis" goals |

A form counts by its own land, types and rarity. Goals are in `CHALLENGES` (docs/OUTFITS.md). A challenge someone has finished stays finished, even if you change its goal.

Things that need the whole line still use it: the evolution chain, breeding, eggs, wild spawns, park-only Unis and move checks in friend battles.

For coders: `EVO.differentForms(save, filter)` and `EVO.caughtTotal(save, filter)`.
