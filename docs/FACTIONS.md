# Factions, best faction and leaderboards

Added Dec 24. Players earn **faction points** by playing, their points decide the **best faction** of each day and week, and points raise their **faction rank**, which unlocks outfits, chat stickers and other things only that faction gets.

- **Settings:** `js/factions-data.js` (points, missions, ranks, prizes, times, boards). Edit it on GitHub like `js/data.js`.
- **Faction outfit pieces and stickers:** `js/data.js` (`OUTFITS.items`, search "faction pieces"; `SOCIAL.stickers`, search "faction stickers").
- **Code:** `js/factions.js`. **Database rules:** `scores/` in `firestore.rules`.
- **After a change:** run `node tools/check_factions.mjs` (it says in plain words what's wrong), then `node tools/stamp_build.mjs`, commit and push.

A faction is named by its land id everywhere: `gloom` Monster, `arcane` Wizard, `dragon` Dragon Tamer, `pixel` Gamer, `hub` World Hopper.

## For players

**Menu > Faction** opens four tabs: My faction (rank, missions, what scores), Best faction (today's and this week's race, who won last), Leaderboards, and Rewards. **Menu > Leaderboards** goes straight to the boards.

## How points are scored

| | Points | Most in a day |
|---|---|---|
| Playing (`points.actions`: catches, wins, walking, chests, quests, bosses, friends...) | 2 to 25 each | 300 together (`points.dayCap`), and each line has its own `cap` |
| Daily missions (3) | 30 each | 90 |
| Weekly missions (3) | 100 each | 300, once a week |

Two limits keep it fair. Each action has its own daily cap, so nobody can farm one thing, and all of them together stop at 300. Someone who plays all day (or a bot) ends up level with someone who played a good hour or two, not ten times ahead.

Everything works outside the park. Only land leaders are in the park, and the other lines fill the day without them.

### Change or add a line that scores

```js
{ id: "photo", icon: "📷", text: "Take an AR photo", stat: "photos", points: 5, cap: 5 },
```

`stat` is any counter the game keeps (the list is in docs/DAILY-QUESTS.md), plus these:

| Counter | Goes up when |
|---|---|
| `questsDone` | a daily quest is finished |
| `flagsWon`, `flagHours` | a landmark is taken over, a guard stands another hour |
| `raidWins`, `leaderWins` | a group boss or a land leader is beaten |
| `trades`, `giftsSent` | a trade finishes, a gift is sent |
| `friendPlay` | a friend battle or a trade |
| `caughtTypes:fire\|water` | a Uni of any of those types is caught |
| `caughtLand:{faction}` | a Uni of the player's own land is caught (`{faction}` fills itself in) |

`per: 0.5` gives the points for every half (km). A new line starts counting from now, so nobody gets points for what they did before.

Takeovers (docs/TAKEOVERS.md) score with the lines `flag` and `guard`. They're hidden from players until takeovers are open.

### Change or add a mission

Add a line to `missions.daily.pool` or `missions.weekly.pool`. Everyone in a faction gets the same missions, picked from the date.

```js
{ id: "d_photo", text: "Take {n} AR photos", stat: "photos", n: [1, 2], only: ["hub"], weight: 2 },
```

`n` is [lowest, highest], `step` allows halves, `only` limits it to some factions, `weight` makes it come up more or less. `count`, `points` and `reward` are at the top of each group.

A finished mission's points count at once. Its items wait until the player taps **Claim** (My faction tab), and so do rank rewards
(Rewards tab) and best faction prizes (Best faction tab). Unclaimed rewards never expire. How it works and how to change it: docs/REWARDS.md.

## The best faction

A faction's score is its players' points for that day or week, but the best player counts 100%, the second 40%, the third 20%, the fourth and fifth 10% (`best.weights`). So:

- a faction with one busy player can beat a faction with five casual ones,
- an extra player always adds something and never pulls the score down,
- one very strong player lifts only their own faction, and only up to the daily limit.

A faction needs `best.minScore` (50) to be crowned. A tie crowns both. A faction with nobody in it shows 0 and "Nobody yet".

**Prizes** go to players who scored at least `join` points in that day or week. They arrive the next time the player opens the game, during the day (or week) after. `win` is for the best faction, `played` for everyone else. The winners also get a stronger faction boost (`boost`) and, for the week, a crown on the boards and their Champion banner.

**When a day ends:** `startHourUTC: 5`, midnight Eastern in winter, the same moment for everyone. Weeks start on Monday. This hour is also in `firestore.rules`, so change both.

You play for one faction for a whole week. If a player's faction changes, their points count for the new one from Monday.

## Ranks and what they unlock

| Rank | Points | Unlocks |
|---|---|---|
| 1 | 0 | |
| 2 | 100 | Faction medal, a chat sticker, 3 Gilded Coins |
| 3 | 250 | Faction boost 25% stronger, items |
| 4 | 500 | Faction team jacket, items |
| 5 | 900 | Second chat sticker, boost 50% stronger, Spare Incubator |
| 6 | 1400 | The faction's own hat, Relic Coin |
| 7 | 2200 | A trail in the faction's colours behind the explorer, items |
| 8 | 3200 | The faction's own back piece, boost 75% stronger, items |
| Week winners | | Champion banner |

An active player earns about 200 to 300 points a day, so rank 4 takes two or three days and rank 8 about two weeks.

| Faction | Hat | Back piece |
|---|---|---|
| Monster | Candle crown | Coffin pack |
| Wizard | Bubbling cauldron | Wand quiver |
| Dragon Tamer | Sleepy hatchling | Egg sling |
| Gamer | Joystick cap | Arcade backpack |
| World Hopper | Armillary crown (it spins) | Pocket portal |

- **Points for a rank, items, boost, trail:** `ranks`. **Rank names, emblem, trail colours:** `lands`.
- **The button on the map:** `mapButton`. The top half (your faction's icon) opens My faction, the trophy opens the leaderboards. `on: false` takes it off the map, `boards: ""` hides the trophy, `faction` and `boards` are the words under the icons. The red mark counts missions, ranks and prizes that are waiting to be claimed (`mark`), and says `firstMark` until they open it once. Its place and colours are in `TUNING.hud` (docs/DESIGNER-GUIDE.md, Map screen); see it on every map in `map.html`.
- **A faction's icon:** `lands.<land>.emblem`, an SVG drawn in a 64 x 64 box. Change it there and it changes everywhere the icon shows (Menu, Faction screen, boards, pop-ups). The dark outline and the round background are added for you. Check it still reads at 21 pixels.
- **The icon on 3D pieces:** the Monster medal and banner carry their bat (`neck_batmedal`, `back_batbanner`, shape `_bat` in `tools/blender/make_outfits.py`). The other factions share the star versions.
- **Add a faction outfit piece:** add an item to `OUTFITS.items` with `unlock: { faction: "gloom", rank: 5 }`. Players already past that rank get it the next time they play. `unlock: { champion: "gloom" }` makes it a prize for week winners.
- **Add a sticker:** add one to `SOCIAL.stickers` with `faction: "gloom", rank: 5` instead of `set`.
- **New shapes** are at "FACTION PIECES" in `tools/blender/make_outfits.py`. Build with `--only <part ids>`, icons with `--icons-only --only <item ids>`, pictures with `--no-models --previews <folder> --looks fac_gloom,fac_arcane,fac_dragon,fac_pixel,fac_hub,fac_banner`.
- The **faction boost** is the extra Unis of your land that appear only around you (`SHARED_WORLD.factionBoost` in `js/data.js`). Ranks and wins multiply how often they come, up to `maxBoost`.

## Leaderboards

| Tab | Shows | Read from |
|---|---|---|
| Global | Faction points of all time, Unidex forms, Unis caught, best Uni level, friend battle wins | `scores/`, `players/` |
| Faction | One faction's players, this week or all time | `scores/` |
| This week | Everyone, today, this week or last week | `scores/` |

`boards.global` is the list of buttons on the Global tab. `size` is how many players show (30 at most).

A board shows the name, look and faction that players already share on their card. Never an email or a location. Guests are on the boards like everyone else, under the name they picked. Someone who plays on their phone only (not signed in) still earns points and ranks, and joins the boards when they sign in.

## The online part

One small public doc per player, `scores/{uid}`:

| Field | What it is |
|---|---|
| `n`, `f`, `look`, `at` | name, faction, outfit, time of the write |
| `dk` / `wk` | day x 10000 + points today / week x 100000 + points this week |
| `dp` / `wp` | the same for the last day / week they played before this one |
| `t` | all-time points |
| `by` | the same numbers under the faction's id, so one faction's board needs no hand-made index |

There is no server code. Each phone reads the top players and works out the same result. Yesterday's and last week's results are final, because the rules never let anyone write to a day that's over.

**What `firestore.rules` holds everyone to:** you write only your own doc, at most 700 points a day, at most one write per 20 seconds, points never go down, today, this week and all time move together, a finished day or week can't be edited, and the faction stays the same all week. Someone who edits the page can still claim up to those limits, as with everything in a browser game.

**Must match in both files** (marked RULES in `js/factions-data.js`): `startHourUTC`, `rules.maxPerDay`, `rules.firstTotal`, `rules.writeSeconds`.

**Before the rules are published** the game works as before. Points, missions and ranks count on the phone, the boards made from player cards work, and the others say "This board opens soon". The game tries again every 10 minutes, and earned points go online by themselves.

**Reads and writes** (free plan: 50,000 reads and 20,000 writes a day): your score is sent at most every 90 seconds while you earn points, about 40 writes an hour. Opening the boards reads one doc per player shown, and a board is kept for 2 minutes. Yesterday's result is read once a day and last week's once a week. With 10 players that's a few hundred reads a day.

## The save

`S.fac` (described at the top of `js/factions.js`). Old saves get it the first time they load and start at 0 points, so everyone starts the race together. Nothing else in the save changes, and unlocked pieces stay unlocked.

## What was tested

- The rules in the Firestore emulator: 38 allowed and refused cases, on both rules files.
- Five pretend players on those rules: scoring, prizes once, all boards, two phones on one account, signed out, new game, rules not published.
- The whole game in a simulated page with a save from before factions.
- Not tested: a real phone, and the live database with the new rules.
