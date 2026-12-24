# Tutorial (new players only)

Added Dec 24. A new player meets Pip, a small star guide, right after picking a starter. Pip shows a
first catch and a first battle win, then gives a few tips and a small reward. It takes about a minute and
works anywhere, in the park or on the real map, because Pip's wild Unis appear right next to the player.

Code: `js/tutorial.js`. Settings and every word Pip says: `TUTORIAL` at the end of `js/data.js`.
Styles: the "tutorial" block in `index.html`.

## The steps

1. **Welcome:** Pip says hello. "Let's go" starts it.
2. **First catch:** a common Uni from the player's own land appears about 22 m away (inside tap reach).
   In the battle Pip points at Fight, then at Catch once its HP is under half. In the catch view Pip
   explains the throw. This catch works 90% of the time (`catchChance`), so it rarely fails.
3. **First win:** a second friendly Uni appears; Pip explains fighting until it faints.
   Catching it instead also counts.
4. **Tips:** healing, daily quests and AR photos. "Done" gives the reward (`reward`) and ends it.

- **Skip tutorial** is on every bubble. Menu > Settings > Tutorial skips it, or plays it again later.
- If the player runs from or beats the first Uni instead of catching it, a new one appears.
- Auto battle never fights Pip's Unis, and they don't wander off or vanish.
- Pip waits while a menu or card is open, and stays quiet in battles that aren't the tutorial's.

## Who gets it

New saves start with it. Saves from before it existed get it only if they have never battled and have
caught at most their starter, so the players who have been playing never see it (`repair()` in
`js/tutorial.js`). The save keeps `S.tutorial`: `'done'`, or the step the player is on, so a reload
carries on where they were.

## Change it

- **Words:** `TUTORIAL.text`. `{name}` is the player's name and `{uni}` the wild Uni's name.
- **The guide:** `TUTORIAL.guide` (name and icon).
- **The Unis:** `wildLevel`, `spawnMetres`. They are commons from the player's land that they don't own yet.
- **Reward:** `TUTORIAL.reward` (item ids from `ITEMS`).
- **Turn it off:** `on: false`.
- **A new step:** add a case to `tick()` in `js/tutorial.js` (what Pip says on the map, in battle and in
  the catch view) and a way to move on in `on()` (the game calls `TU.on('caught' | 'won' | 'broke')`).
