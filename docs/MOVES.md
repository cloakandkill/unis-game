# Moves and what they say

When a Uni that knows four moves can learn another one, a screen shows the new move on top and its four moves below.
Each has its type, power, how often it hits and one line on anything extra it does. The player taps the move to
forget, then the red **Forget ...** button, or **Don't learn**. Nothing changes on the first tap, because a forgotten
move doesn't come back.

The same screen opens for a level-up (in battle, from the bench share, auto battle or Stardust), after an evolution
and for a scroll from the Bag. A Uni with a free place learns the move by itself, and the message says what it does.

**You don't write the lines.** The game writes them from the numbers the battles use (`MOVES`, `STATUS_MOVES` and
`STATUS` in `js/data.js`), so they're right as soon as you change a number.

## Add or change a move

1. Add or edit its line in `MOVES` (`js/data.js`). The notes above it list every `effect` and the power tiers.
2. For a side effect such as a burn, add a line to `STATUS_MOVES` (docs/BATTLE-EFFECTS.md).
3. Put it in a Uni's `learnset` as `[level, "moveId"]`, or make a scroll in `ITEMS` (`kind: "teach"`).
4. Run `node tools/check_moves.mjs`. It prints what every move says, and stops on a missing word or a line too
   long for a small phone. `node tools/check_moves.mjs ember` shows one move.

A change in `MOVES`, `STATUS` or `STATUS_MOVES` stops friend battles between two players until both have reloaded.
A change in `MOVE_INFO` doesn't.

## Change the words: `MOVE_INFO` in `js/data.js`

| Part | What it is |
|---|---|
| `custom` | Your own line for one move, in place of the written one: `bonk: "A simple bump on the head"` |
| `screen` | Title, buttons and small labels. `learned` is the message when there was a free place, `learnedMs` how long it stays (1000 = 1 second) |
| `stats` | The names of Attack, Defence and Agility |
| `effects` | One line for each kind of `effect`, and `none` for a move that only does damage |
| `status` | For burn, poison, sleep, paralysis and freeze: `sure` (always), `maybe` (a chance), `means` (what that does to the foe, in brackets) |

Words in `{curly}` brackets are filled in by the game. You can move them or leave them out:

| Where | You can use |
|---|---|
| `screen.title`, `screen.learned` | `{uni}` `{move}`, and `{what}` in `learned` |
| `screen.bonusHint` | `{uni}` |
| `screen.forget` | `{move}` |
| `effects` | `{pct}`, and `{stat}` in `buff` and `debuff` |
| `status.*.maybe` | `{chance}` |
| `status.*.means` | `{tick}` HP lost a turn · `{weaker}` how much weaker its hits are · `{slower}` Agility lost · `{skip}` chance to lose a turn · `{turns}` how long · `{thaw}` chance to thaw each turn |

- The percentage for raising or lowering a stat is for one use from normal: 1 stage up is 50%, 2 are 100%; 1 down is
  33%, 2 are 50%.
- "+25%" after the type shows on a damage move of the Uni's own type. The bonus is in `damageRange` and `applyTurn`
  (`js/pvp.js`) and `doMove` (`js/game.js`); if you change it there, change `screen.bonus` and `screen.bonusHint` too.

## Look at it

Open `moves.html` on the website: pick a Uni, a move, light or dark and a phone size. **Every move** lists all the
lines. Links work too: `moves.html?uni=mandrook&move=toxicspores&theme=dark&w=320&h=454&pick=1`.

Code and styles: `js/move-info.js`; the choice itself is `learnMove()` in `js/game.js`.
