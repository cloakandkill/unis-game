# Faction takeovers

Landmarks fly the flag of the faction that holds them, and every player sees the same flags. Beat a landmark's guards and your faction's flag goes up, with a copy of one of your Unis on guard.

- **Settings, times, rewards and words:** `js/takeovers-data.js`. Edit it on GitHub like `js/data.js`.
- **See it without playing:** open **`takeovers.html`** (cards, list, the card after a win, the 3D flags; light, dark, three phone sizes, all factions).
- **After a change:** `node tools/check_takeovers.mjs` (says in plain words what's wrong), then `node tools/stamp_build.mjs`, commit and push.
- **Code:** `js/takeovers.js` (rules of the game, online part, menus), `js/takeover-view.js` (the 3D flag). **Database rules:** `flags/` and `flagby/` in `firestore.rules`.

## For players

1. **Find a landmark.** Grey flag: open, guarded by wild Unis. Coloured flag: a faction holds it.
2. **Walk up and tap it, then Battle for it.** You fight its guards one after the other with your team.
3. **Win and your flag goes up** for everyone. The Uni that won stands guard, or pick another. It's a copy: your own Uni stays with you.
4. **Come back.** At your faction's flag you can refresh it (once a day, with a few supplies) and leave a guard next to your friends'.

Menu > Landmarks (also in Faction > My faction) shows who holds what around you, your guards and what happened to them.

## How it stays fair, even with two players

| Worry | What the game does | Setting |
|---|---|---|
| One faction owns everything | A flag comes down 24 hours after it was last refreshed, and after 72 hours whatever happens | `flagHours`, `maxHours` |
| | A faction holding more than 3 landmarks around here is spread thin: its guards start battles with less HP | `guards.thinAfter`, `thinEach` |
| Nobody else is playing | Open landmarks have wild guards, new ones every day, so there is always something to battle for | `wild` |
| A strong player's guard can't be beaten | A guard fights at its own level, but never more than 2 above (or 4 below) the attacker's best Uni | `guards.level` |
| Two players take it back and forth | A shield for 10 minutes after every takeover | `shieldMinutes` |
| Someone plays all day | At most 10 flags a day, and faction points stop at each line's cap and the usual 300 a day | `maxPerDay`, `js/factions-data.js` |
| Unis stuck on guard | Guards are copies. The real Uni can battle, evolve, be traded or let go | |
| A single guard is too easy | Every landmark fields at least 2: wild helpers fill the empty places | `guards.team` |

Guards get tired: full HP when placed, half after a day, never below 30% (`energyLow`, `energyMin`).

## Where the landmarks are

**In the park:** ten, two per land, in `park.list`. Each line names a landmark from `LANDMARK_MODELS` (js/data.js). The flag stands in front of it, on the first spot you can walk to. The five land leaders' landmarks, the carousel and the boss platforms keep their own jobs, and the checker complains if a flag gets in their way.

```js
{ landmark: "berk_harbour" },                              // add one
{ landmark: "berk_harbour", name: "The harbour", at: [1450, 1010] },   // with its own name and place
```

**Outside the park:** about one every 480 m on the real map, in parks, on footpaths or on open grass where there are any, picked from the map data the same way as healing springs (docs/WORLDMAP.md), so every phone has the same ones. `outside.cellMetres` sets how many, `names` what they're called, `maxTier: 3` keeps them off small streets (some neighbourhoods would then have none).

**Names outside the park** are only shown to that player's friends (`showNames: "friends"`), and the name isn't stored with the flag. A flag near somebody's home should not tell strangers who lives there.

## Rewards and points

| What | Where |
|---|---|
| Items for a takeover, a bonus for the day's first | `win`, `firstWin` |
| You won, but somebody else's flag went up first | `tooLate` |
| Refreshing your faction's flag | `supplies` (`perDay` landmarks a day) |
| Every 8 hours a guard stands | `duty`, claimed like other rewards (docs/REWARDS.md) |
| Faction points: 20 a takeover (60 a day), 2 an hour on guard (24 a day) | lines `flag` and `guard` in `points.actions`, js/factions-data.js |

The counters are `flagsWon` and `flagHours`. They work in daily quests, faction missions and outfit challenges like any other counter.

**Two faction missions** ("Take over a landmark", "Take over n landmarks") are lines `d_flag` and `w_flag` in js/factions-data.js. They came in when the Firebase rules were published on Dec 25, 2026. `on: false` takes one out of the draw.

## The look of the flags

`look` in js/takeovers-data.js: height of the pole, size of the cloth, colours of an open landmark, how close you have to be to see the guard. The emblem and colour of a faction's flag come from `lands.<land>.emblem` (js/factions-data.js) and `LANDS.<land>.colour` (js/data.js), so a new emblem changes the flags too. See them in `takeovers.html?show=flags`.

## The online part

One small doc per landmark that has been taken, `flags/{id}` (`lm_...` in the park, `w_...` outside):

| Field | What it is |
|---|---|
| `a` | the area the map listens to: `park`, or a square of about 2 km |
| `f`, `by`, `n` | faction, player id, name (no name outside the park) |
| `t`, `u` | when it was taken, when it was last refreshed |
| `g` | the guards, one per player: Uni, level, moves, shiny, since when |

`flagby/{uid}` is each player's own counter: where and when their battle began, and today's wins.

Nothing takes a flag down on a server. Every phone works out from `t` and `u` whether it's still up, and the next takeover writes over the old doc, so the data never grows beyond one doc per landmark.

**What `firestore.rules` holds everyone to:** you can only raise the flag of your own faction and only with your own Uni on guard; a battle has to have begun there at least 20 seconds before; 10 wins a day; the shield; no changes to a rival's flag other than taking it; at most 3 guards, and you can't touch somebody else's. The server can't see the battle itself, so someone who edits the page could still claim wins inside those limits, as with everything in a browser game.

**Must match in both files** (marked RULES in js/takeovers-data.js; the checker compares them): `flagHours`, `maxHours`, `shieldMinutes`, `maxPerDay`, `minFightSeconds`, `guards.max`.

**Before the rules are published** nothing shows on the map, and Menu > Landmarks says "Landmark takeovers open soon". The game tries again every 10 minutes and switches itself on.

**Reads and writes** (free plan: 50,000 reads and 20,000 writes a day): the map listens to the park, or to the squares around you, so a phone reads each nearby flag once and then only what changes. A takeover is 3 writes, a guard or a refresh 1. Ten players on a busy day use a few hundred of each.

**No signal at the moment you win?** The flag is sent as soon as the phone is back online, within 2 hours of the battle.

## Try it with the dev tools

"Takeovers: try them on this phone only" switches the whole feature on without the database (nobody else sees it, a reload ends it). "A rival flag at the nearest landmark" gives you something to take back.

## The save

`S.tko`: flags put up today, landmarks refreshed today, my guards, the last 12 things that happened. Old saves get it by themselves.

## What was tested

- The rules in the Firestore emulator: 51 allowed and refused cases, on both rules files.
- Three copies of the whole game on those rules: taking a landmark, everyone seeing it, a friend joining, the shield, a rival taking it back, two rivals winning at the same moment.
- Not tested: a real phone, the live database, real street maps.
