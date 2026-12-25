# Uni-mons designer guide

Most changes are edits to **`js/data.js`**. It's a plain list of tables; each has notes above it. Edit on GitHub (open the file, tap the pencil, change, Commit changes) and the website updates within a minute or two.

## The game's name and icon

The name players see is `GAME.name` in `js/data.js` ("Uni-mons"); the word on the icon is `GAME.iconText` ("Uni").
After changing the name run `node tools/rename_game.mjs --from "old name"`; after changing the icon word run
`python3 tools/make_icons.py`. Full guide, and what phones that already have the game do: docs/GAME-NAME.md.

## Common changes
| I want to... | Where |
|---|---|
| Add a Uni | `UNIS` (full entry) or a one-line row in `MORE_UNIS`. Give it a land, rarity, types, colours and body parts. Then design its 3D shape in `js/uni-shapes.js` and run `python3 tools/unis/make_unis.py --lines <id>` (docs/MODELS.md; a simple stand-in shows until you do). |
| Change how often Unis appear | `RARITY[...].weight`, `TUNING.spawnEvery`, `TUNING.maxWild` (see docs/BALANCE.md) |
| Change shiny odds | `SHINY.odds` (4096 = 1 in 4096) |
| Make catching easier or harder | `RARITY[...].catch`, `TUNING.lowHpCatchBonus`, coin items' `mult` |
| Add or change a move | `MOVES`, then list it in a Uni's `learnset` (docs/MOVES.md) |
| What a move says on the new move screen | `MOVE_INFO` (docs/MOVES.md), then `node tools/check_moves.mjs`; preview page `moves.html` |
| Add an item | `ITEMS`, then add it to a land's `chest.loot` |
| Change type matchups | `TYPE_CHART` |
| Tune eggs and breeding | `EGGS` (docs/EGGS.md) |
| Evolutions: names, levels, items, time of day | `EVOLUTIONS` at the end of `js/data.js` (docs/EVOLUTIONS.md) |
| Uni Power (the strength number): weights for level, stats, best move, Agility, rarity | `UNIBOX.power` (docs/UNIBOX.md; check with `node tools/balance-sim.mjs`, section 9) |
| Does evolving count as a new Uni, or as a catch? | `UNI_COUNTS` (docs/UNIDEX.md) |
| Patch notes: Menu > News and the "What's new" pop-up | `js/patch-notes.js` (docs/NEWS.md) |
| Notifications: kinds, words, limits a day, quiet hours, reminder times | `js/notify-data.js` (docs/NOTIFICATIONS.md), then `node tools/check_notify.mjs`; preview page `notifications.html` |
| The search, sort and filter bar in the Unibox and in trades | `UNIBOX.finder` (docs/UNIBOX.md, "Finding a Uni"; preview `mythicals.html?view=trade&many=300`) |
| Swapping team Unis: words and how long Undo stays | `UNIBOX.team` (docs/UNIBOX.md, "Your team"; preview `mythicals.html?view=swap`) |
| Sets of Unis in the Unidex: titles, order, adding one | `UNIDEX.sets` (docs/UNIDEX.md, "Sets of Unis") |
| How Mythicals and Legendaries look in the Unidex, Unibox and on their pages | `TIER_LOOK` (docs/MYTHICALS.md, "How they look in menus"; preview page `mythicals.html`) |
| Unidex: numbers and words | `UNIDEX` (docs/UNIDEX.md) |
| Names of every form | `EVOLUTIONS.classic.names`, `EVOLUTIONS.lines`, then `node tools/check_names.mjs` |
| Unibox: sort buttons and their first direction, Unis per page, hold time | `UNIBOX.sorts`, `pageSize`, `longPressMs`, `defaultSort` |
| What releasing a Uni gives back | `UNIBOX.release` |
| Turn-order messages and the FIRST tag in battles; the "can evolve" prompt after battles | `UNIBOX.turnOrder`, `UNIBOX.evolvePrompt` |
| Faction points, missions, ranks, best faction and leaderboards | `js/factions-data.js` (docs/FACTIONS.md), then `node tools/check_factions.mjs` |
| Ranked battles: ranks, points, the weekly reset, matching, prizes, the arena crew, every word | `js/ranked-data.js` (docs/RANKED.md), then `node tools/check_ranked.mjs`; preview page `ranked.html` |
| Add clothing or a challenge | `OUTFITS` and `CHALLENGES` (docs/OUTFITS.md) |
| Check that a new outfit piece or Uni looks right | open `outfits.html` or `viewer.html`, and run `node tools/check_models.mjs` (docs/OUTFITS.md, docs/MODELS.md) |
| Move a landmark on the map | `LANDMARK_MODELS` (docs/LANDMARKS.md) |
| Faction takeovers: which landmarks, how long a flag lasts, guards, rewards, words | `js/takeovers-data.js` (docs/TAKEOVERS.md), then `node tools/check_takeovers.mjs`; see it in `takeovers.html` |
| Map camera zoom and tilt limits | `TUNING.camera` |
| AR Uni size and distance | `TUNING.ar` |
| How the Uni jumps around in the catch screen | `TUNING.catchJump` |
| Chest frequency, lifetime and spacing | `TUNING.maxChests`, `chestEvery`, `chestLife`, `chestSpacing`, `chestAlways`, `chestRolls` |
| Amulets that call Unis of a land or type: which Unis, how long, how many, where they're found, pictures | `AMULETS` (docs/AMULETS.md) |
| Line Mode: its games, stars, prizes, visitors, words | js/line-data.js (docs/LINE-MODE.md, preview page line.html) |
| Friend profiles: parts and their order, stat tiles, the 3D picture, words | `js/profile-data.js` (docs/PROFILES.md, preview profile.html) |
| Buddy bond: hearts, levels and perks, treats and who likes them, daily gifts, games, tricks, reactions, words | `js/buddy-data.js` (docs/BUDDY.md, preview buddy.html) |
| Coins after winning a battle | `TUNING.winCoins` |
| Carousel free healing (any time, or only when all fainted; `reach` = how close you can tap it, 140 m; `walkOnto` = how close walking heals by itself, 60 m), resting away from the park, and the heal sign above it (height, size, colours, stars) | `TUNING.carousel` (and `TUNING.carousel.effect`) |
| Where each land starts and ends ("Off the paths" outside them): the ovals in `LANDS[id].area`, the portal paths' `walkWidth` in `PORTALS`, and `TUNING.gpsMargin` (GPS drift allowance at land edges, 25 m) | js/data.js |
| Emergency revive after a wipe: wait `waitSeconds` (30), then a button at the top of the map brings back `share` (half, rounded up, at least 1) of your team in team order at `hp` (25%) of max HP, from anywhere. The wait is saved, so it survives a reload; any other heal clears it | `TUNING.emergencyRevive` |
| How the GPS lines up with the real park | `GEO` (anchor point, rotation, units per metre; `maxAccuracyMetres` ignores vague fixes) |
| Sharper or faster 3D on phones | `TUNING.graphics.maxPixelRatio` (lower = faster) |
| Map look per faction (park map and real streets: paper, ink, patterns, decorations, fonts, light, fog, outlines) | `MAP_STYLES[id].theme` and `WORLD_MAP.palette[id]` (docs/MAP-THEMES.md) |
| Battle and catch backgrounds: sky, moon, clouds, mist, light, particles, pictures, leader and boss versions | `js/battle-scenes-data.js` (docs/BATTLE-SCENES.md) |
| The real-world map away from the park: which land's Unis live where (water, parks, shops...), spawn density, colours, building heights, draw distance | `WORLD_MAP` (docs/WORLDMAP.md) |

## Battle screen: types and rough damage
- Both info boxes show each Uni's types as coloured chips. So do the swap lists: the Switch Uni sheet in wild battles (with the opponent's types on top) and the Switch / next Uni buttons in friend battles.
- Each move button shows its type, "strong" or "weak" against the opponent, and a rough damage range such as `~12-15 dmg`. It adds "may KO" when the top of the range can knock the opponent out and "KO" when even the bottom can. Status moves say "status move".
- The range comes from the same formula as real hits (`damageOf` in js/pvp.js, used by wild battles in js/game.js and friend battles). It includes level, Attack and Defense with their current boosts, the type matchup and the same-type bonus. It leaves out critical hits (+50%, 1 in 16), so a real hit can land above it on a critical, and a miss does nothing.
- It refreshes every time the move list opens, so it follows switches, boosts and the opponent's HP.
- Change the wording in `damageLabel` and the chip look in `typeChips` (js/pvp.js); type colours and names are `TYPES` in js/data.js. CSS: `.bb.mv small.dmg`, `.btypes` in index.html.

## Map screen: buttons, places and colours
Settings: `TUNING.hud` in js/data.js. Code: js/hud.js (places and colours), `dock()` in js/factions.js (the faction button). **Preview: open `map.html`** next to the game: every land's map in light and dark mode, on three phone sizes, with "Everything at once" to check for crowding.
- **Colours:** `TUNING.hud.colours.light` and `.dark`. `fill` is the button, `text` its words, `line` its edge, `drop` the thick bottom edge, `halo` a thin ring outside that keeps it clear on any map, `ico` the outlines of the icons. Keep `line` and `ico` strongly different from `fill`. Light or dark follows the phone's own setting.
- **A new icon in the bottom row** (`#nav` in index.html): outlines take the `ico` colour by themselves. Add `class="in"` to a line drawn on top of a coloured shape so it stays dark.
- **The faction button:** `factionSide` puts it on the right (above auto battle) or left (above the Line button and the amulet). It never covers another piece: with no room it changes side, then drops the trophy half, then waits until there's room. Its words and red mark are `mapButton` in js/factions-data.js (docs/FACTIONS.md).
- **Any other round button:** give it the same look by adding its id to the three `--mb-` lines at the top of the map styles in index.html, and its id to `watchHud()` in js/hud.js.
- The land's name uses the land's colour, made darker or lighter so it reads in both modes.

## Top of the map (name, land, compass)
- Your name chip is top left; the land you're in is top right and is always shown whole. When both don't fit, the land's text gets a little smaller (down to `TUNING.hud.landNameMinPx`, 12 px), then the player's name is shortened with "..." (down to `playerNameMinPx`, 36 px wide), and only then does the land name take two lines. A new land with a long name needs nothing extra. Check it in `map.html` with **Name** set to "Longest".
- The compass (themed maps) sits just under your name, `TUNING.hud.gap` (6 px) below it. It moves further down only when the update bar or heal bar is showing, or something on the right reaches over it. Code: `layoutHud()` and `fitLandName()` in js/hud.js.
- The catch circle in the catch screen is drawn on top of the Uni, so it's never hidden behind its body (js/scenes.js, CatchView).

## Settings menu
Menu > ⚙ Settings opens a sheet built from the `SETTINGS` list near `showSettings` in js/game.js. Each entry is one section: `{ title, html(), wire(body) }`. Add an entry to add a setting, and save choices in `S.settings` so they're kept with the game. It holds the map credits for now (see docs/WORLDMAP.md, Credit).

## Player perks (tap to walk for named players)
`PLAYER_PERKS` in js/data.js gives extras to named players by their 6-letter friend code (Social > Find shows a player's own code).
- `tapToWalk: ["A2N5UN"]`: these players can tap the map to walk without dev mode. They turn it on in Menu > Location > Tap to walk, the chip at the top says "Tap to walk", and "📍 My GPS" takes them back to live GPS. It stays on after a reload until they switch it off. It starts them at their real GPS spot, on the real map when they're away from the park (docs/WORLDMAP.md, Tap to walk starts where you are). Friends see them where their explorer is (`SOCIAL.nearby.tap`, docs/SOCIAL.md). They get none of the other dev tools.
- To add someone, add their code to the list (in quotes, comma between codes) and push. They reload the game to get it.
- Codes are made on each phone and saved with the game. If the player starts a new game they get a new code, so update the list.
- Everything is on the player's phone, so no database rules change is needed. It's a convenience switch, not security.

## Shared world (same Unis and chests for everyone)
Settings: `SHARED_WORLD` in js/data.js. Code: the SHARED WORLD block in js/game.js (`cellRoll`, `worldGridTick`).
- The world is split into squares (`cellMetres`). Every `slotMinutes` each square rolls whether it holds a wild Uni or a chest, which one, where and for how long. The roll comes from `seed`, the square and the time, so every phone works out the same answer with no server, and a reload brings back the same Unis with the same time left.
- Each player catches their own copy. A Uni you battled (caught or ran from) and a chest you opened go on your gone list (`S.gone`, saved with your game) until they would have ended anyway.
- The same for everyone: which Uni, where, when it leaves, chests, land events (already a shared schedule). Day and night use the sun's time at that spot, and your own faction no longer adds a bonus, so everyone at a spot gets the same odds.
- Per player: shininess (each player rolls their own), the level (it follows your team), and whether a high-level one shows as its evolved form. Mythicals, lanterns and dev-tool spawns also stay on your phone only.
- What's shared is which Unis are out, how many, where each one spawns and when it leaves. After that each phone moves them by itself: they wander up to about 30 m (10-60 map units) around their spawn spot, so friends find the same Uni in the same rough area, and a reload starts it again from its spawn spot.
- Faction boost (`SHARED_WORLD.factionBoost`): a few extra Unis from your own faction's land, only around you (`radiusMetres`, 110 m) and only on your phone, on top of the shared ones. They're seeded with your friend code, so a reload brings back the same ones. `chance` sets how many (0.12 is about 1-2 at a time); `on: false` turns it off.
- More or fewer Unis: change `chance` (park) or `realChance` (real map). Roughly, Unis you see = squares in `radiusMetres` x chance x average `life`.
- Change `seed` to reshuffle the world for everyone. Changing any number also reshuffles it.
- A phone whose clock is wrong by more than 20 seconds is corrected from the sign-in server's clock (signed-in players only). Players on an older cached copy of the game can see a different world until they reload.
- `on: false` brings back the old way (each phone spawns its own).

## Publishing a new version (build numbers)
**First, tell players what changed:** add one line at the top of the notes in `js/patch-notes.js` (docs/NEWS.md). It shows in Menu > News and in the pop-up players get after they update.

Before each push run `node tools/stamp_build.mjs` from the repo root. It gives the push a new build number (Menu shows it as "Uni-mons web build ..."; tapping that line 7 times still opens dev tools) and adds it to every file address, so a phone loads one consistent new version instead of mixing old and new files from its cache. It also writes `version.json`: the game reads it every few minutes, and when a newer build is out a small bar offers "Reload" (it waits while you're in a battle, a catch or a menu). `js/config.js` is never edited by it.

## Frame readout (dev tools)
Dev tools > Show FPS shows frames per second, the slowest frame in the last 2 seconds and how many frames took over 50 ms. Frames over 100 ms are also written to the check log (dev tools > AR, camera and GPS check), with how many Unis and chests were on the map.

## GPS smoothing
`TUNING.gpsSmooth` in js/data.js: while you stand still, GPS wobbles smaller than a dead zone (60% of the fix's accuracy, 2-10 m) are ignored; when you walk, the explorer glides toward each new fix (`follow`), turns gently, and only switches between Walk and Idle when the speed clearly changes.
## Ritual bosses (multiplayer boss fights)

Outside the park, boss platforms also appear on the real map around players (REAL_PLACES.raids, see docs/WORLDMAP.md, "Healing spots and bosses outside the park"). They use the same bosses and schedule.
Settings: `RAIDS` in js/data.js. The bosses' Unis: `RAID_UNIS`. Their outfit pieces: `OUTFITS.items` with `unlock: { raid: true }`. Code: js/raids.js, the battle parts in js/game.js (`startRaid`, `raidSync`, `raidWin`, `B.raid`), and the platforms on the map in js/scenes.js with the stones from js/leader-figures.js (`ritualPlatform`).

Five ritual platforms stand on the park map, one per land (the stone circles with glowing runes):

| Platform | Land | Boss (exclusive Uni) |
|---|---|---|
| Moonlit altar | Dark Universe | Wraithmaw |
| Glitch pedestal | Super Nintendo World | Voidbyte |
| Storm stones | Isle of Berk | Tempestor |
| Rune circle | Wizarding World | Hexarch |
| Star altar | Celestial Park | Cosmagon |

How it plays:
- When: every `everyMinutes` (30) each platform rolls for a boss with `chance` (60%). If one comes, it stays for `activeMinutes` (15) somewhere inside that half hour, then leaves. Every phone works this out from the shared clock, so everyone sees the same boss at the same time. The boss floats over its platform with a beam and a label showing how many players are in the group; a quiet platform's card says roughly when the next boss is due.
- All-day boss days: `RAIDS.allDay` lists time windows (`from`, `to`, with the time zone, like `2026-12-23T00:00:00-05:00`) when every platform always has a boss, a fresh one every `everyMinutes` (12), for everyone at once. After a group beats a boss, the next one rises at the start of the next 12-minute window. When the window ends, the normal schedule comes back by itself. Add a line for another day.
- Joining: walk within `reach` (70 m), tap the platform, then **Join the group and fight**. The card shows the shared HP bar and who's in.
- Shared HP: the boss has `hpShare.base` (3) full HP bars, plus `hpShare.perPlayer` (1.5) more for each extra player. Each hit takes off the share of a bar it would take off the boss at your own level, so players of any level add up fairly. Everyone sees the same bar, and other players' hits come in while you fight.
- The boss is `level.over` (5) levels above your best Uni (between `level.min` and `level.max`), and its hits are `bossDamage` (60%) of normal, because it's fighting the whole group. It can't heal or drain, you can't throw coins or run (only **Leave**), and leaving keeps your damage, so you can come back while the boss is still there.
- If your team faints, your damage stays with the group; heal up and rejoin.
- Win (once per boss, only if you hit it): XP (`xp` + 8 per boss level), items from `items`, a `pieceChance` (35%) chance at a ritual outfit piece you don't have yet, then the boss's Uni with `catchTries` (5) Summit Coins to catch it.
- If nobody beats it before its time runs out, it sinks back into the stones and there's no reward.

Finishing blow: when your hit takes the last HP off, the win only counts once every hit of yours is saved for the group (the rules take one write a second, up to 3000 a write, so a very big total goes up in steps). Meanwhile the battle shows "A finishing blow!" and a sending line, usually 1 to 6 seconds. If they still haven't gone through after `confirmSeconds` (25 s, for example no signal), the battle ends without the win; the hits keep sending (also after a reload), and the platform's card then offers **Collect rewards**. Solo (no database) wins at once.

Many phones at once: each player writes only their own running total to the database (`raids/{boss}/p/{player}`), so nobody overwrites anyone. The boss's HP is worked out from everyone's totals, so a player who drops out mid-fight keeps their damage and still counts as one of the group. Without the database (offline, or before the rules are published), you fight the boss alone with the same rules.

Add a platform: add an entry to `RAIDS.platforms` (an id starting `rit_` with only letters after it, a name, a land, a spot on the park map in `at`, and a boss Uni id), add its boss to `RAID_UNIS` (then design it in `js/uni-shapes.js` and build it: `python3 tools/unis/make_unis.py --only <id>`). Add ritual outfit pieces with `unlock: { raid: true }`.

Dev tools > Ritual bosses: raise any boss at its platform right now and fight it from anywhere (this phone only; it doesn't use the shared group).

Database rules: ritual bosses need the `raids` part of firestore.rules. After any change to firestore.rules, run `node tools/short_rules.mjs` to remake **firestore.short.rules**, the same rules without comments, which is the version to paste into Firebase on a phone.

## Land leaders (badges, exclusive Unis, leader outfits)

Land leaders are only in the park (on the park map), not on the real-world map (Jaden, Dec 24), so their badges, Unis and outfit pieces are park-only. Nothing else (evolutions, levels, other challenges) needs a badge.
Settings and leaders: `LEADERS` in js/data.js. Their Unis: `LEADER_UNIS`. Their outfit pieces: `OUTFITS.items` with `unlock: { leader: "<id>" }`. Code: js/leaders.js, plus the battle parts in js/game.js (`startLeader`, `B.boss`, `startBonusCatch`) and the floating figures in js/scenes.js (`makeLeader`).

The five leaders (original characters; Count Dracula comes from Stoker's 1897 novel, which is public domain, not from any film):

| Leader | Land | Floats above | Team | Badge | Exclusive Uni |
|---|---|---|---|---|---|
| Count Dracula (id `vesper`, from Bram Stoker's novel) | Dark Universe | Frankenstein Manor | 4 | Crescent Badge | Nocturna |
| King Brows (id `brickhart`) | Super Nintendo World | Castle mountain | 4 | Golden Shell Badge | Megabyte |
| Jarl Sigrun Stormborn | Isle of Berk | Great Mead Hall | 4 | Longship Badge | Skaldrake |
| Archmage Odile | Wizarding World | The Ministry | 4 | Rune Badge | Grimoireth |
| Commodore Comet (id `astra`, final) | Celestial Park | Chronos | 6 | Constellation Badge | Solarion |

How it plays:
- Leaders float above their landmark on the park map (at the park, or anywhere with dev tools > World GPS > Park around me). Tap one when you're within `reach` to see their team and rewards, then Challenge.
- Team battles: they send out their Unis one by one. Their Unis pick their strongest move `smartMoves` of the time. You can't throw coins or run, only Give up.
- Each leader's own exclusive Uni is the last one on their team (put it last in `team`), so it goes out last as their ace. You can't catch it in that fight; it's only catchable in the Summit Coin catch after a win. It fights `exclusiveLevel` (-6) levels below the team level, because it's much stronger than the others; Archmage Odile sets her own (-10). Simulated fights at level 25-60 (an ordinary team, no items) gave win rates close to the old teams, Odile still the hardest.
- Team level: your best Uni's level + `teamLevel.over`, between `teamLevel.min` and `teamLevel.max` (12-65). Each base Uni battles in the highest form its level allows; the last one is 2 levels higher. The final leader is always `finalLevel` (100) and opens only once you hold the other four badges.
- First win: the badge (once only). Every win: items (`winCoins`) and a chance at their exclusive Uni (`exclusiveFirstWin` 100%, `exclusiveRematch` 25%). It appears with 30% HP and you get `summitCoins` (3) Summit Coins, only for that catch. Every fight, win or lose: a chance at one of their 3 outfit pieces (`pieceOnWin` 50%, `pieceOnLoss` 20%).
- Rematches are unlimited. Wins are saved in your own game (`S.leaders`), so only you see that you beat them (🏅 over their head, badges in Menu).
- While anyone fights a leader, other players see a pulsing beam, rings and sparks at that leader for `fightSignalSeconds`. This uses the database collection `fights` (see firestore.rules); without the rules published, fights still work and only these effects for others are missing.

Add a leader: add an entry to `LEADERS.list` (an id, land, landmark id from `LANDMARK_MODELS`, colours, team of base Uni ids ending with their exclusive Uni, exclusive Uni id, look made of outfit item ids, and their lines), add their Uni to `LEADER_UNIS` (then design it in `js/uni-shapes.js` and build it: `python3 tools/unis/make_unis.py --only <id>`), and add outfit pieces with `unlock: { leader: "<id>" }`.

Dev tools > Land leaders: fight any leader from anywhere, give all badges, clear badges.

What a leader looks like over their landmark:
- By default they're a big explorer wearing the outfit in `look` (outfit item ids).
- Give them `figure` instead to draw a creature from js/leader-figures.js. King Brows is `figure: { kind: "turtle", ... }` and Commodore Comet is `figure: { kind: "octopus", ... }`. Every colour in a figure is optional; leave one out and it uses the default listed at the top of that kind in js/leader-figures.js.
  - Turtle colours: `skin`, `belly`, `shell`, `shellDark`, `moss`, `cracks` (the glowing gold lines), `carvings`, `brows`, `crown`, `gems`, `cape` (his sash), `capeTrim`, `eyes`, `cheeks`, `staff`.
  - Octopus colours: `body`, `belly` (suckers), `spots` (the glowing stars), `hat`, `hatTrim`, `star`, `feather`, `eyes`, `patch`, `blade`, `guard`, `grip`, `cheeks`.
  - A new kind: write a function in js/leader-figures.js that returns `{ root, tick(t) }`, about 6 units tall with its feet at 0, and add it to `KINDS` there.
- Changing a leader keeps players' progress as long as the `id` stays the same: badges, wins and outfit pieces are saved by id. That's why King Brows still has the id `brickhart` and Commodore Comet `astra`.

## Auto battle (the ⚔ button)

A round ⚔ button sits on the map's bottom right, above any card at the bottom. Tapping it turns auto battle on (gold, "On"); tapping again turns it off.

- While on, the nearest wild Uni within `AUTO_BATTLE.rangeMetres` (40 m) is fought in the background, one at a time, with no battle screen. It leaves shinies (`skipShiny`), mythicals (`skipRarities`) and forms you have never had (`skipNew`), so nothing special is lost.
- The fight uses the real damage formula: your first standing Uni uses its strongest move, the wild one a random attack, the faster one goes first, and the next team Uni steps in if one faints. The result is decided when the fight starts and shows when it ends, `turns x secondsPerTurn` later but never under `minFightSeconds` (10 s), then a `restSeconds` (6 s) pause. That keeps it no faster than playing by hand.
- On a win, **every team Uni that is still standing** gets the bench share of the XP (`TUNING.teamXpShare`, 0.5, of a normal win); there is no full-XP lead. Level-ups and new moves still pop up. Coins drop with the usual chance (`winCoins`). HP losses are real.
- The beaten Uni disappears for you only (other players still see it), the same as after a normal battle.
- It **pauses and stays on** during your own battles, catches, leader and group boss fights, friend battles and trades (a fight in progress just ends with no effect), and while your whole team is fainted. The button stays gold and "On" the whole time (it reads "Waiting" while the team is fainted). Back on the map, or once the team is healed or revived, it carries on by itself after `resumeSeconds` (0 = at once). A Uni you tap is always yours: your battle starts and any auto fight with it simply ends. Only the button turns it off, and it is off each time the game opens (it isn't saved). It only runs while the game is open and on the map; a Uni that runs out of time or wanders off mid-fight just ends that fight.
- **On the map:** your buddy (or, if your buddy isn't a healthy member of the team, your first healthy Uni, which pops out next to you) runs to the wild Uni. They leap at each other once per clash and meet in the air with a flash and sparks in the winner-of-that-clash's type colour, a little dust, damage numbers and small HP bars. The numbers, the bars, who faints and who wins all come from the real result (`clashList` groups the real hits into at most `show.maxClashes` clashes). The loser shrinks away in a puff, then your Uni runs back. If your Uni faints mid-fight, the next team Uni takes over. Bigger Unis leap higher and meet farther apart.
- Timings and looks are in `AUTO_BATTLE.show` (run speed, leaps, jump height, `lunge`, finish and return times, damage numbers, HP bars, sparks). With the phone's reduced-motion setting, or when frames get slow, the leaps are lower and there are fewer sparks and no dust. All effects reuse a few sprites (4 damage numbers, 2 bars, one flash), so nothing piles up.
- Code for the look: `clashState()` in `js/game.js` feeds `WorldView.clashFighter / clashFoe / clashFx` in `js/scenes.js`. Pictures: `/mnt/project-files/epic-screens/auto-battle/`.
- Settings: `AUTO_BATTLE` at the end of `js/data.js` (`on: false` removes the button). Code: the "auto battle" section of `js/game.js` (`simAuto` works out the fight, `finishAuto` applies it). Save stat: `stats.autoBattles`.

## Battle status effects (burn, poison, sleep, paralysis, freeze)
- One set of rules for every kind of battle (wild, leaders, group bosses, friend and auto battles). Numbers and messages: `STATUS` and `STATUS_MOVES` in `js/data.js`; code: `js/status.js`. Full guide: `docs/BATTLE-EFFECTS.md`.
- Four status moves (Lullaby, Toxic Spores, Cinder Spit, Static Fuzz) come from scrolls in land chests.

## Sound (music, Uni cries, effects)
- All made in code by `js/audio.js`; settings, themes, cries and effects in `SOUND` at the end of `js/data.js`. Players set volumes in Menu > Settings > Sound. Full guide: `docs/SOUND.md`.

## Daily quests
- Three a day, rewards and a streak, anywhere. Quests and rewards: `QUESTS` at the end of `js/data.js`; code: `js/quests.js`; guide: `docs/DAILY-QUESTS.md`. Players find them in Menu > Today.

## Rewards you claim (notification, Claim all, reward splash)
- Finished quests, missions, ranks, best faction prizes, event tasks and outfit challenges wait until the player claims them. Words, icons, timing, colours and sounds: `js/rewards-data.js`. Full guide, with how to make something new claimable: `docs/REWARDS.md`.
- **Preview: open `rewards.html`** next to the game: the notification, the menus and the splash, light and dark, on three phone sizes, with working buttons.
- To pay one kind straight away again, set `auto: true` on its line in `sources`.

## Ranked battles
- Menu > Ranked battles, Social > Battle & Trade, or the Ranked button on the map. Every rank, point, prize, time and word is in `js/ranked-data.js`; code: `js/ranked.js`, `js/ranked-ai.js`. Full guide: `docs/RANKED.md`.
- **Preview: open `ranked.html`** next to the game: every screen, light and dark, on three phone sizes. You can play whole battles there.

## Item rarity
- Every item has a rarity, shown as a badge in its rarity's colour with a symbol and a word: ● Common, ◆ Uncommon, ★ Rare, ✦ Epic, ♛ Legendary. It shows in the Bag (each group sorted common first), in the catch screen's coin list (symbol only, for coins without a land) and in the list of what a chest gave you.
- **Set an item's rarity:** `rarity: "rare"` on the item in `ITEMS` (js/data.js). Evolution items set it in `EVOLUTIONS.items`, amulets in `AMULETS.list`, the spare incubator in `EGGS.incubatorItem`. Missing means common.
- **Colours, symbols and words** are the tiers in `RARITY` (`colour`, `symbol`, `label`), the same tiers the Unis use.
- It's only a label: how often an item drops is set by the loot tables (chests, leaders, bosses, events), not by its rarity.
- **Show it somewhere new:** `import * as RM from './rarity-mark.js'`, then `RM.itemMark(id)` for the badge, `RM.itemMark(id, { word: false })` for the symbol only, `RM.sortByRarity(ids)` to sort. Code: js/rarity-mark.js.

## Coins in the catch screen
- **Coin button** (bottom right): the coin's colour, short name, how many you have, and one mark: ✓ your best coin for this Uni, = a commoner coin does just as well (save this one), ↑ a better coin is in your bag. No mark when you only have one kind.
- **Coin list** (tap the button): one row per coin, best chance first. Each row shows what the coin is good at as a symbol (a land coin shows that land's faction emblem, the same picture as the Faction pages, so it changes when the emblem does; other coins show their rarity badge, the same one as in the Bag), the coin and count, and its chance for this Uni as a bar. The best row has a green edge and a ✓. Tap a row to hold that coin.
- The chances come from the game's own catch math (`catchChance()` in js/game.js): land coins, the Uni's health, sleep or freeze, berries, events and holiday Unis all count.
- **Words:** what a coin is good at, in words, is the `good` text on each coin in `ITEMS` (js/data.js). It shows in the Bag, and screen readers read it in the list.
- **Settings:** `TUNING.coinMenu.tieWithin` (0.01): coins this close to the best chance count as just as good, and the most common of them gets the ✓. `bars: false` shows Easy/Medium/Hard words instead of bars.
- **Preview:** open `coins.html` on the website (for example `coins.html?land=gloom`) to see the button and list with the game's real code and styles, without a battle. Drawing code: js/coin-menu.js.

## AR catching (the catch screen)
- Three modes: **AR+** (Android Chrome with Google's AR services: the Uni stands on your real floor), **AR** (the camera picture behind the Uni: iPhones and other phones) and **off** (the land's painted scene). The AR button switches; the choice is remembered (`S.arPref`).
- One function, `catchSetup()` in js/game.js, puts the scene right every time: when the catch screen opens, after every AR switch (on, off, refused, failed), when the phone ends AR+ by itself, and when the game comes back from the background (it restarts a camera the phone stopped). It shows the Uni again, puts the stage back, and resets the 3D camera (`CatchView.resetView()` in js/scenes.js), because AR+ moves that camera to the phone's position. Change catch setup there, not in each switch.

## AR photo mode
- Menu > Today > AR photo, or 📷 Photo on a Uni's page. Settings: `PHOTO` at the end of `js/data.js`; code: `js/photo.js`; guide: `docs/AR-PHOTO.md`.

## Tutorial (new players)
- Pip shows a first catch and a first win, then tips and a reward. Words and settings: `TUTORIAL` at the end of `js/data.js`; code: `js/tutorial.js`; guide: `docs/TUTORIAL.md`. Players who already played never get it.

## Unibox and stats
Team → Unibox lists every Uni you own; sort by Recent, Power, Level, Name, Species, Type, Rarity or Land caught in (tap a sort again to flip it), search and filter, tap a Uni for its stats page (stats, moves, Uni Power, evolution needs with Evolve / Use item buttons, team, buddy, favourite, rename, release). In battle, higher Agility moves first. Details: docs/UNIBOX.md.

## Developer tools
Tap your name (top left) 7 times quickly, or hold it for about 2–3 seconds (`DEV.holdToOpenMs` in `js/config.js`), or tap the version line in Menu 7 times, and enter the password. From there you can switch faction and map style live (the "Map style (look only)" buttons redraw both the park map and the real-world map; use World GPS with a fixed land to see the real map), teleport to any land, fake or use real GPS, spawn any Uni (shiny or not, any level), place chests, give items, level the team, force the next spawn shiny, walk egg distance, unlock all outfits, change odds and show FPS. Add your own buttons in `js/dev-tools.js` (each is a label and a function; the notes at the top list what it can do).

- **Tap to walk** is the first button in the panel. Turning it on closes the panel at once; tap the map where you want to go. "My GPS" at the top of the map turns it off. Every panel also has **Close** at the top and bottom, and tapping the dark area above a panel closes it.
- Panels are sized to the part of the screen you can really see (`--vh` and `--kb`, set in js/game.js), so on iPhone Safari their top and the × stay on screen even while Safari's toolbars show or the keyboard is open.

## Saves
Progress saves on the phone (and in Firebase when it's set up). New fields are filled in automatically when an older save loads, so you can add content without wiping players.
