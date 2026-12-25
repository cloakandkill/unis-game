# Line Mode

Added Dec 25. Something to play while you stand in a ride line: five one-minute games, and five Unis that only turn up there.
All settings and words are in **`js/line-data.js`**. **Preview: open `line.html`** next to the game (every screen, light and dark,
five phone sizes, all buttons work, nothing is saved). After any change run `node tools/check_line.mjs`.

## For players

- **Opening it:** the round **Line** button at the bottom left of the map, or Menu > Today. In the park a small bubble offers it
  after standing still for 3 minutes.
- **The line:** your team stands in today's line. Every round gives 1 to 3 stars, and each star is one step forward. Stops along
  the way give prizes to claim, or a Uni that was waiting there too.
- **Visitors:** a visitor is always from the land of the game you just played, so you pick who you meet. "Say hi" starts a catch with
  5 Summit Coins that are only for that catch. "Later" keeps it waiting, with the throws you have left, for as many days as you like.
- **The end:** 18 stars at home (about 9 rounds, 2 visitors). In the park the line goes on to 40 stars (5 visitors in all). After that you can
  play on for best scores. A new line starts every day at midnight.
- **Safety:** one thumb, no sound needed, no tilting or swinging. A round pauses by itself when GPS says you're walking, when you
  don't touch the screen for 6 seconds, and when you leave the app. "Stop here" keeps the stars you have so far. Every third result says to look up.
- Line Mode never shows or guesses a ride's waiting time.

| Game | Land | How it plays |
|---|---|---|
| Peek-a-Boo Manor | Dark Universe | Tap Unis at the windows, not the garlic |
| Cloud Glide | Isle of Berk | Steer a glider with your thumb |
| Spell Tracer | Wizarding World | Draw glowing runes |
| Block Hopper | Super Nintendo World | Tap to jump, hold to jump higher |
| Star Links | Celestial Park | Join matching stars. No clock, so it's the easiest one to look away from |

## Change things (`js/line-data.js`)

| What | Where |
|---|---|
| Switch all of Line Mode off (Unis players own stay theirs) | `LINE.on` |
| Prizes, where they are in the line, how long a day's line is | `stops`, and `parkStops` for the extra part in the park |
| When a new line starts | `resetHour` |
| Throws, level and shiny odds of a visitor | `visits` |
| A game's name, one-line rules, length, star scores | `games` |
| How hard a game is | `tune` of that game (below) |
| Hide one game | `on: false` on it |
| The bubble in the park | `nudge` |
| When a round pauses by itself, vibration, the look-up reminder | `look` |
| The map button and its label | `button` |
| Every other word | `text` (`{n}`, `{name}`, `{land}` and `{gift}` are filled in by the game) |
| The daily quest "Earn stars in Line Mode" | `QUESTS.pool`, id `line`, in js/data.js |
| How prizes are called in the notification and the splash | `sources.line` in js/rewards-data.js |

A stop is one line: `{ at: 10, gift: { berry: 2, coin_gilded: 1 } }` or `{ at: 14, visit: true }`. Any item id from `ITEMS` works, and
`"amulet:any"` gives a random amulet. Keep `at` rising, and start `parkStops` after the last of `stops`.

### Difficulty (`tune`)

Two numbers in brackets go from the first at the start of a round to the second at the end, so a round gets faster.

| Game | Numbers |
|---|---|
| windows | `cols`, `rows` the windows · `show` seconds a Uni stays · `every` seconds between peeks · `bad` share of garlic · `gold` share of golden ones · `combo` good taps in a row for the next multiplier |
| glide | `speed` · `fishEvery`, `stormEvery` seconds between them · `ring` seconds between wind rings · `magnet` how near a fish has to be |
| runes | `near` how far off the line a finger may be · `base` points a spell · `fast` most extra points for speed · `clean` extra for one stroke · `fadeAfter` from this many spells on, the far end is hidden · `candles` points for five spells |
| hopper | `speed` · `gravity`, `jump` · `hold` seconds holding on still lifts it · `gap` seconds between obstacles |
| stars | `cols`, `rows` · `moves` · `kinds` 3 to 5 sorts of stars · `comet` how long a line leaves a comet |

`node tools/check_line.mjs glide` plays a game with a simple bot and prints its scores next to the star scores. The bot steers badly in Cloud
Glide and never tires in the others, so use it to compare before and after a change, and play a few rounds yourself for the final word.

**A new rune:** add `["name", [[x, y], [x, y], ...]]` to `shapes` of the runes game. It's one stroke, x and y go from -1 to 1 with y going down, and a third
number 1 makes that point a sharp corner. Easiest first.

## Add a minigame

1. Add an entry to `LINE.games`: `{ id: "bubbles", land: "arcane", name: "Bubble Pop", how: "Tap the bubbles before they float away.", seconds: 40, stars: [150, 350, 600], tune: { every: [0.8, 0.4] } }`.
   A land can have more than one game.
2. Make `js/line-bubbles.js` (the file is always `js/line-<id>.js`). This is a whole game, ready to change:

```js
/* Line Mode minigame: BUBBLE POP. tune: every  seconds between bubbles (start, end) */
import { W, INK, rand, ramp, ink, circle, grad } from './line-kit.js?v=1';

export function create(k) {
  const bubbles = [], cast = k.cast(4); let next = .3;
  return {
    step(dt) {                      // about 60 times a second. dt: seconds since the last time
      next -= dt; if (next <= 0) { next = ramp(k.tune.every, k.far); bubbles.push({ x: rand(50, W - 50), y: k.H + 40, r: rand(28, 42), who: cast[bubbles.length % 4] }); }
      for (const b of bubbles) b.y -= dt * 130;
    },
    draw(c) {                       // c: a canvas, always 390 wide (W) and k.H high (600 to 860)
      c.fillStyle = grad(c, 0, k.H, '#4a2a8a', '#c878b0'); c.fillRect(0, 0, W, k.H);
      for (const b of bubbles) { if (b.pop) continue; b.who.draw(c, b.x, b.y + b.r * .7, b.r * 1.3); circle(c, b.x, b.y, b.r); ink(c, 'rgba(160,230,255,.35)', 3, INK); }
    },
    down(x, y) {                    // a finger touches. Also move(x, y) and up(x, y) if you need them
      const b = bubbles.find((q) => !q.pop && Math.hypot(q.x - x, q.y - y) < q.r + 12); if (!b) return;
      b.pop = true; k.add(10, b.x, b.y); k.burst(b.x, b.y, '#8af0ff'); k.sfx('tap'); k.buzz(8);
    },
    bot() { const b = bubbles.find((q) => !q.pop && q.y < k.H - 40 && q.y > 120); return b ? [b.x, b.y] : null; },   // where a player would tap now (for tools/check_line.mjs and line.html)
  };
}
/* the picture on its button, 64 x 64 */
export function icon(c) { c.fillStyle = '#4a2a8a'; c.fillRect(0, 0, 64, 64); circle(c, 26, 36, 15); ink(c, '#8af0ff', 3); circle(c, 46, 20, 9); ink(c, '#c8f8ff', 3); }
```

3. Run `node tools/check_line.mjs bubbles` for its scores, set `stars`, and look at it with `line.html?show=bubbles`. Add `&auto=0` to play it yourself.
4. Add a News note, then `node tools/stamp_build.mjs` as usual.

**What `k` gives you** (js/line-kit.js, with notes at the top): `k.tune`, `k.t` (seconds played), `k.left`, `k.far` (0 at the start, 1 at the end), `k.score`; `k.hero` (the player's buddy), `k.team`,
`k.cast(n)` (Unis of the game's land), `k.uni(id)`: each has `draw(c, x, y of its feet, size, { flip, rot, sx, sy, alpha })`; `k.add(points, x, y, word)` (points can be negative), `k.pop(word, x, y, colour)`,
`k.burst`, `k.shake`, `k.flash`, `k.sfx(name from SOUND.sfx)`, `k.buzz(ms)`. A game without a clock (`seconds: 0`) has `get moves()` and calls `k.finish()` when it's over.

**What makes a good one:** you get it from one line of text; it works with one thumb in the lower two thirds of the screen; nothing important sits in the top 100 (the score is there) or
right at the edges; looking away for a second costs a little, not the round; it never needs sound; doing nothing scores nothing. Clock, pause, stars, results and safety are done for you.

## Add a line-only Uni

1. Copy an entry in `LINE_UNIS` (js/line-data.js) and change it. It works like a holiday Uni (docs/HOLIDAYS.md, "Add a seasonal Uni"): three evolution `names` and the levels in `evolve`.
   A second Uni for a land takes turns with the first.
2. Give it a 3D design under the same id in `js/uni-shapes.js` ("LINE UNIS"). Line parts (rope, hourglass, queue, ticket, cobweb) are in `tools/unis/line_parts.py`.
3. Make the models and icons, then check:

```
python3 tools/unis/make_unis.py --lines <id>
node tools/unis/look.mjs --icons --lines=<id>
node tools/check_names.mjs && node tools/check_models.mjs && node tools/check_line.mjs
```

Line Unis are not in `UNIS`, so they never appear on the map, in eggs or as starters, and no land or whole-Unidex goal needs them. They have their own section in the Unidex and
their own numbers (L1, L2...). They can be battled, evolved and traded, but not bred. Never change an `id` that players already own.

## How it works

- `js/line.js` is always loaded and small: today's line, the button, the bubble, walking and standing still. `js/line-play.js` and the games are fetched when they're first needed (or when the
  bubble shows, since signal in a line can be weak), and then keep working without a signal. If they can't load, the player gets a Try again button.
- The save is `S.line` (described at the top of js/line.js). Old saves get an empty one. Line Unis are saved the same safe way as holiday Unis, so a phone with an older build can't lose them.
- Prizes go into the shared list of rewards to claim (docs/REWARDS.md), under `line`.
- Counters for quests and outfit challenges: `lineStars`, `lineRounds`, `lineVisits` (visitors caught).
- Dev tools (More tools): +3 stars, a new line, the park line on or off, a visitor.
