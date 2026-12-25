# The Unidex

Every form of every Uni has its own entry: 770 of them. Code: `js/unidex.js`. Settings: `UNIDEX` in `js/data.js`.

- **Sets:** the Unis are grouped in sets, each under its title with its own count. Now there is one: **Epic Universe Series 1**.
- **Order:** set by set, then land by land (`LAND_ORDER`), one row per evolution line, first form to final form. The land's leader Uni and group
  boss share its last row, and its Mythical closes the land on a card of its own. The number is the place in this order, so it moves when you add a Uni.
- **An entry is** caught (in colour, with how many you've had), seen (grey, with its name) or not met (a dark shape and ???).
  Tapping one you haven't met says how to get it. A row with every form gets a gold frame.
- **Mythicals** have a glowing card in every state, and a button at the top that jumps from one to the next. Legendaries have a soft gold tint.
  Settings: `TIER_LOOK` in `js/data.js`; guide: docs/MYTHICALS.md, "How they look in menus"; preview: `mythicals.html`.
- **Tap an entry** for its page: dex text, types, where it lives, shiny colours and its evolution chain. Tap another form in the chain to open that one.
- **The same chain** is on a Uni's stats page (`EVO.lineHtml`).

## Sets of Unis

A set is one line in `UNIDEX.sets` in `js/data.js`: `id` (a short word players never see), `title` and `unis`.

**Rename a set:** change its `title`. **Reorder sets:** move the lines.

**Add a set:**

1. Add the new Unis as usual (docs/EVOLUTIONS.md, docs/MODELS.md, docs/ICONS.md).
2. Add a line under the first one, with the base ids of its Unis:

   ```js
   sets: [
     { id: "series1", title: "Epic Universe Series 1" },
     { id: "series2", title: "Your next title", unis: ["newuni_one", "newuni_two"] },
   ],
   ```

3. Run `node tools/check_names.mjs`. It finds a mistyped id, a Uni in two sets and a missing title.
4. Add a player note (docs/NEWS.md), then stamp and push.

Good to know:
- List base ids only. Evolutions and the first form come along. Mythicals, leader Unis and group bosses can be listed too.
- The one set without `unis` holds every Uni that no other set lists, so Series 1 needs no list.
- The Unibox's **Set** sort groups Unis under the same titles, holiday Unis last (`UNIDEX.seasonal` is their heading).
- With two or more sets, each also gets its own button at the top of the Unidex. The number in the Unidex title covers all sets.
- Sets only change how the Unidex looks. Saves, challenges, spawns and trades don't use them. New Unis do count in challenges, like any Uni.
- Line Mode Unis are in no set either. They have their own section and their own numbers, L1, L2 and so on (docs/LINE-MODE.md).
- Holiday Unis are in no set. They stay in the Seasonal section and are counted apart (docs/HOLIDAYS.md).

## Change things

| you want | change |
| --- | --- |
| a set's title, or which Unis are in it | `UNIDEX.sets` in `js/data.js` (above) |
| hide the numbers, or other words for ??? | `UNIDEX` in `js/data.js` |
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
