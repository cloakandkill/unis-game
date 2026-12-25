# Ranked battles and the weekly ladder

Added Dec 25. Players battle for **points**, climb six **ranks**, and see everyone on a **ladder** that starts again every Monday. Ranks and wins unlock arena outfit pieces nobody can get any other way.

- **Settings:** `js/ranked-data.js` (ranks, points, week, prizes, matching, the arena crew, every word). Edit it on GitHub like `js/data.js`.
- **Arena outfit pieces:** `js/data.js` (`OUTFITS.items`, search "arena").
- **Preview: open `ranked.html`** next to the game. Every screen, light and dark, on three phone sizes, and you can play whole battles there. Nothing is saved. Add `?show=up&points=1190` to see one screen (the list is at the top of the page's file).
- **After a change:** run `node tools/check_ranked.mjs`. It says in plain words what's wrong, and plays a few hundred battles to show how fair they are. Then `node tools/stamp_build.mjs`, commit and push.
- **Code:** `js/ranked.js` (screens, matching, online), `js/ranked-math.js` (ranks, points, evened-out strength), `js/ranked-ai.js` (how the game plays a team), `js/pvp.js` (the battle itself, shared with friend battles). **Database rules:** `ranked/`, `rankq/` and `battles/` in `firestore.rules`.

## For players

Menu > **Ranked battles**, the **Ranked** button on the map, or Social > Battle & Trade.

1. Pick three Unis from different families. Everyone fights at **level 50 with evened-out strength**, so a new player can beat a level 60 team.
2. **Find a battle.** The game looks for someone who's online for 12 seconds. If nobody is, you choose one of three teams: other players' saved teams, or the arena crew. **The game plays those, and says so** on the list, on the versus screen and in the battle.
3. Win and your points go up. Lose and some go down, but never below a rank you've reached this week. You can't lose Unis, items or outfits.

Friend battles are unchanged and don't count.

## Points

| | Points |
|---|---|
| Win against someone as strong as you | +25 (`win.base`) |
| Against someone stronger or weaker | 15 to 35 (`win.min`, `win.max`; 1 point for every `win.per` points between you) |
| Against a live player | 8 more (`win.live`) |
| Loss | 5 in Bronze, up to 25 as a Legend (`loss` on each rank) |
| The same opponent a second time that day | half, and after that nothing (`again`) |
| More than 15 battles in a day | nothing, just for fun (`perDay`) |

Ranks: Bronze 0, Silver 300, Gold 600, Platinum 900, Diamond 1200, Legend 1500. Every rank but the last has three steps (III, II, I).

**Every Monday, midnight Eastern (winter time)** everyone starts 300 points lower (`week.drop`), and more than 1500 doesn't carry over (`week.top`). Weeks you don't play cost nothing. Prizes for the best rank of the week need 3 battles (`week.minBattles`); the top three of the ladder get extra ones (`week.top3`). They wait under Rewards and never expire (docs/REWARDS.md, source `ranked`).

## Leaving, losing signal

Starting a battle puts the points for a loss aside. Finishing it gives them back, plus the win. So closing the game never helps.

- **Against a team run by the game:** the battle is saved after every move. Come back any time that day and tap "Finish your battle".
- **Against a live player:** 60 seconds for each move (`live.turnSeconds`). Out of time and still there, the game picks a move for you. Gone, and the other player wins.
- **No signal at the end:** the result is kept on the phone and sent later.

## Change or add things

**A rank:** a line in `tiers`. The badge draws itself from `colours` and `gem` (wings from the third rank, a crown on the last; the shapes are in `badge` in js/ranked.js). The points between two ranks have to divide by three.

```js
{ id: "mythic", name: "Mythic", at: 1800, loss: 28, colours: ["#fff", "#ff7ab8", "#8a1c5a"], gem: "#7fe8ff", weekly: { coin_relic: 3 } },
```

**An outfit piece from ranked:** any item in `OUTFITS.items` with one of these (docs/OUTFITS.md):

```js
unlock: { ranked: "gold" }      // reach that rank
unlock: { rankedWins: 50 }      // win that many ranked battles
unlock: { ladder: 1 }           // finish a week first on the ladder
```

**Someone in the arena crew:** a line in `crew`. `team` holds first-form Uni ids (three play, different ones each day), `form` how far they've evolved, `points` how strong they count, `look` outfit pieces.

**How well the game plays:** `ai`. 0 is random, 1 always takes the best move it sees. It never knows what you're about to pick.

**Quests and missions about ranked:** use the counters `rankedBattles` and `rankedWins` (docs/DAILY-QUESTS.md).

**Switch it off:** `on: false`. Only the map button: `mapButton.on`.

## The database rules

Lines marked `RULES` in js/ranked-data.js are checked by the server too: change them in `firestore.rules`, run `node tools/short_rules.mjs`, and publish the rules again. `tools/check_ranked.mjs` tells you when the two don't match. Until the rules are published, players see "Ranked opens soon" and can play practice battles.

What the server holds everyone to: you only write your own rank; a battle has to be started before it can be won, and starting one can't raise your points; at most 15 a day, 2 against the same opponent and 45 points a win; a live win only counts when the other phone agrees, left, ran out of time, or said nothing for 10 minutes; last week can't be changed.

**What a cheater could still do.** The game runs in the browser, so someone who edits the page could:
- claim wins against teams run by the game without playing them (at most 15 a day, and it takes 20 seconds each)
- use Unis they don't own, as long as the team is one the game allows
- skip the points of their own losses, or call a lost live battle "no result"

They can't touch anyone else's points, take a win from someone, or go past those limits. Stopping the rest needs a server that plays the battles itself, which the free plan doesn't include.

**How much it uses:** a ranked battle against a saved team is 2 writes, a live one about 30 for each player, the ladder at most 30 reads each time it's opened (kept for 2 minutes).
