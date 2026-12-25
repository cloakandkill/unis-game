# Daily quests

Added Dec 24. Every player gets three quests a day, a reward for each, and a streak reward for finishing
all three. They work anywhere: in the park and on the real map at home. Settings are in `QUESTS` at the
end of `js/data.js`; the code is `js/quests.js`.

## For players

- **Menu > Today > Daily quests** shows the three quests with progress bars.
- A quest is done the moment its count is reached. A notification says so, and its reward waits in this menu
  until the player taps **Claim** (or **Claim all**). Unclaimed rewards never expire. See docs/REWARDS.md.
- Finish all three in a day and the streak goes up by one, with that day's streak reward
  to claim (day 3 and day 5 give the new status move scrolls, day 7 a bigger bundle). Miss a day and it starts again.
  The streak counts the day the quests were finished, even if they're claimed later.
- One unfinished quest a day can be swapped for another.
- New quests arrive at midnight on the phone's own clock.

## How a quest counts

When the quests appear, each remembers a counter from the save (`S.stats`), and it's done when that
counter has gone up by `n`. So anything the game already counts can be a quest, without extra code.
The counters are the same ones outfit challenges use, plus some added for quests:

| Counter | Goes up when |
|---|---|
| `caught`, `caughtType:fire`, `caughtRarity:rare` | a Uni is caught (of that type or rarity) |
| `wins`, `battles`, `autoBattles` | a battle is won, any battle, an auto battle finishes |
| `km` | the player walks (GPS walking, same as eggs) |
| `chests`, `hatched`, `evolved`, `bred` | a chest is opened, an egg hatches, a Uni evolves, an egg is made |
| `goodThrows` | a Great or Excellent throw |
| `statusLanded` | the player's Uni burns, poisons, freezes, paralyses or sends to sleep a foe |
| `healed` | the team heals at the carousel or a healing spot |
| `friendBattles` | a friend battle ends |
| `rankedBattles`, `rankedWins` | a ranked battle that counts ends, or is won (docs/RANKED.md) |
| `raidBattles` | the player joins a group boss fight |
| `photos` | the player takes an AR photo |

## Add or change a quest

Add a line to `QUESTS.pool`:

```js
{ id: "shinyhunt", text: "Catch {n} Rare Unis", stat: "caughtRarity:rare", n: [1, 2], weight: 0.5, reward: { coin_gilded: 3 } },
```

- `id` must be new. `text` is what players read: `{n}` is the number, `{type}` the type.
- `n: [low, high]` picks a number in that range each day (`step: 0.5` for half steps, as walking does).
- `types` picks one type for `{type}` (and `caughtType:{type}`).
- `easy: true` lets it be the first quest of the day (`firstAlwaysEasy`).
- `weight` makes it come up more (2) or less (0.5) often. `on: false` turns it off without deleting it.
- `reward` is item ids from `ITEMS` and how many. The quest is claimable by itself; nothing else to set up.

Keep quests doable outside the park. A quest about a leader or the carousel would be impossible at home.

## Change the streak rewards

`QUESTS.streak` is a list of days. Finishing all three quests gives the reward for that streak day; after
the last day it starts again at the first. `label` is shown before the items.

## Other settings

`perDay` (3), `resetHour` (0 = midnight), `swapsPerDay` (1), `on` (false turns quests off and hides the menu row).

## Save

`S.quests` holds today's quests (`day`, `list`, `swaps`) and the streak (`streak`, `lastDay`, `best`, `total`).
Old saves get it the first time quests load. The quests are made from the date and the player's friend
code, so the same player sees the same quests all day, even after a reload.

## Amulets as rewards

In a quest's `reward` or a streak's `items`, `"amulet:any": 1` gives a random amulet and `"amulet:gloom": 1` a random one
from that land. The game picks it when the quest appears, so the player sees which one they're playing for. See docs/AMULETS.md.
