# Rewards you claim

Added Dec 24. Finished daily quests, faction missions, faction ranks, best faction prizes, event tasks and outfit
challenges don't pay out by themselves any more. Each one waits until the player claims it.

- Words, icons, timing, colours, sounds: `js/rewards-data.js`
- Code: `js/rewards.js`
- **Preview: open `rewards.html`** next to the game. It shows the notification, the menus and the splash in light and
  dark mode on three phone sizes, with a made-up player. Buttons work and nothing is saved.
- What each reward *is* stays where it was: `QUESTS` in js/data.js, js/factions-data.js, js/events.js,
  js/holidays-data.js, `OUTFITS` in js/data.js.

## For players

1. Something is finished: a notification drops in at the top of the map. Several at once share one.
   It waits while a battle, a catch, a menu or the tutorial is on screen. Tapping it opens the right menu
   (or a list of everything, when there's more than one kind).
2. A red number stays on **Menu**, and on the map's **Faction** button for faction rewards, until they're claimed.
3. **Claim** takes one reward. **Claim all** takes everything in that menu. The first row of the Menu claims
   everything in the whole game.
4. The splash shows what they got: rank ups, outfit pieces (with Wear it), faction points, items.
   Tap to skip the show, tap Great! to close.

## The rules behind it

| Question | What happens |
|---|---|
| The day or week ends before they claim | Nothing is lost. Rewards from past days are packed into one line per kind ("Daily quests from earlier days") |
| Faction points | Count the moment a mission is finished, so a faction never loses a race over a forgotten claim. The splash shows them |
| The 300 and 700 points a day limits | Not touched: claiming late never pushes points into another day |
| The quest streak | Counts the day all three were finished, claimed or not |
| Ranks | The boost, trail and stickers open at once. The items and outfit pieces are claimed |
| A double tap, a reload in the middle, two phones | Taking the reward off the list and putting it in the bag are saved together, before the splash, so it pays once |
| Rewards from before this update | Already paid ones show a tick. They aren't paid again |

Chests, eggs, catches, land leaders and group bosses still give their loot on the spot, because the player is
right there doing it.

## Change how it looks and sounds

All in `js/rewards-data.js`:

- `alert`: the notification's words, how long it stays (`seconds`), its sound, and `remind` (one reminder when the
  game opens with something still waiting). `on: false` turns it off; the red marks stay.
- `marks.menu`: the number on the Menu button. The Faction button's mark is `mapButton.mark` in js/factions-data.js.
- `bar`: the words on the yellow bar and the buttons.
- `splash`: title, words, speed (`popMs` between two things, `maxMs` for all of it), confetti colours and amount,
  and a sound for each kind of thing. Sounds are names from `SOUND.sfx` in js/data.js.
- `sources`: one line per kind of reward, with its icon and names. **`auto: true` on a line brings back the old way
  for that kind: paid straight away with a short message, no claiming.**

## Add a claimable reward to something that has a menu

Most new content needs nothing: a new quest, mission, rank, event task or outfit challenge is claimable by itself.

## Add a new kind of reward

Say you make a "Photo contest" with its own menu.

1. **Name it** in `sources` in js/rewards-data.js:

```js
contest: { icon: "📷", one: "Photo contest prize", many: "{n} photo contest prizes", count: ["contest prize", "contest prizes"], earlier: "Prizes from earlier contests", auto: false },
```

2. **Say where its menu is** (once, in your module's `init`):

```js
import * as RW from './rewards.js';
RW.source('contest', { open: () => openContest(), redraw: () => { if (contestIsOpen()) openContest(); }, live: (p) => p === thisContest() });
```

   `live(p)` is only needed if the reward belongs to a day, week or event: when it says no, the reward moves into the
   "earlier" bundle.

3. **When something is finished**, mark it done in your part of the save, call `add`, then save. Don't give the items:

```js
RW.add({ id: `contest|${contest}|first`, src: 'contest', p: contest, title: 'First place', items: { coin_gilded: 5 }, outfits: ['hat_beret'] });
```

   `id` must be different for every single reward. `items` are ids from `ITEMS`, `outfits` ids from `OUTFITS.items`;
   both can be left out.

4. **Draw it**: put these in your menu's HTML. Taps work by themselves.

```js
RW.bar(['contest'])                       // "2 rewards to claim [Claim all]", empty when nothing is waiting
RW.rows('contest')                        // a ready-made row with Claim for each waiting reward
RW.waiting(id) ? RW.button(id) : '✅'     // or a Claim button in a row of your own
RW.tag(['contest'])                       // a red "2 to claim" for a Menu row
```

The notification, the marks, the Menu's Claim all and the splash pick it up on their own.

## Save

`S.claims = { v, list, got }`. `list` holds what's waiting, `got` the last claimed ids (so the same quest can't come
back). Old saves get it by themselves, and an older copy of the game leaves it alone. No database rules change was needed.
