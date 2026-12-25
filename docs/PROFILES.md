# Friend profiles

Added Dec 25. Tap a friend in Social > Friends (or on the map) and their profile opens: their explorer in their own
outfit and their buddy, both in 3D, then the buddy's facts, your friendship and their stats.

- Settings, order and words: **`js/profile-data.js`** (the only file you normally touch)
- See it without a friend: **`profile.html`** (choose the friend, Uni, outfit number, faction, phone, light or dark)
- Check your changes: `node tools/check_profile.mjs`
- Code: `js/profile.js` (the page and the 3D), `js/social.js` (`friendView` collects the facts)

## What players can do there

- **Drag** sideways over the explorer or the buddy to turn that one. Up and down still scrolls the page.
- **Tap** one: the explorer cheers, the buddy hops and calls.
- **Both / their name / the buddy's name**: a closer look at one of them.
- **Chat, Battle, Trade, Gift** sit right under the picture.

## Change it

| I want to | Change |
|---|---|
| Move a part up or down, or hide it | the order of `parts`; leave one out to hide it |
| Other stat tiles, icons or labels | `stats` (order, `icon`, `label`; leave one out to hide it) |
| Other names or colours for the buddy's bars | `buddyStats` |
| A higher picture | `stage.height`: at least, share of the screen, at most |
| A bigger buddy next to the explorer | `stage.buddySize`; `tallest` and `smallest` keep giants and tiny ones in the picture |
| Other animations when tapped | `stage.tap` (explorer: Walk, Throw, Cheer, Twirl; Unis: Walk, Attack, Hit, Happy) |
| No buttons on the picture | `stage.views: []` |
| No painted place behind them | `stage.scenery: false` |
| No 3D at all | `stage.on: false` (the drawn pictures show, as on phones without 3D) |
| Any sentence | `words`. `{name}` is the friend, `{buddy}` their buddy |

**A new stat tile** needs a number that friends already share. Add a line to `VALUE` in `js/profile.js`
(`myStat: (v) => v.p?.something`), then `{ id: 'myStat', icon: '🎯', label: 'My stat' }` to `stats`. A tile without a value hides
itself. **A new part** is a function in `PART` in the same file that gives back HTML, and its name in `parts`.
New Unis, outfits and lands need nothing: every model is measured when it loads and the camera fits itself.

## Where the facts come from

| Fact | From |
|---|---|
| Name, faction, code, outfit, best level, caught, Unidex, friend battles won, last seen | the player card, `players/{id}`, as before |
| Buddy: form, shiny, level | the player card, as before |
| Buddy: hearts, Uni Power, own types, and the player's faction rank | new: one small extra on the card's `buddy` (`packBuddy` in `js/profile.js`) |
| Buddy: HP, Attack, Defence, Agility | worked out from the Uni and its level |
| Faction points, ranked rank and wins | the leaderboards, `scores/{id}` and `ranked/{id}` |
| Friendship level, since when, you vs them | your friendship and your own save |

- **No new Firebase rules.** The rules allow four things in `buddy`: `sid`, `shiny`, `lvl` and one more. The extras travel together
  in that one: `x: { h: hearts, p: power, t: types, r: rank }`. A classic form already uses the fourth place for its mark `cl`, so there the
  extras are the mark. Older versions of the game keep working. **There is no room for a fifth thing.**
- **Who sees it:** the page opens only for friends. Like the rest of the card, the extras can be read by any signed-in player's game.
  Nothing about where someone is appears here apart from the Nearby badge, which both of you switched on yourselves. A buddy's nickname is not shared.
- **Friends with an older version** still get a full page: their 3D, stats and friendship. Hearts, power and faction rank appear once they've
  played the newest version.
- **Database reads:** opening a friend reads their card once, and their two leaderboard entries at most every `keepMinutes`.

## Slow phones

The page has its own small 3D window. While it's open the map behind it rests, it stops as soon as the page closes, and it gives its memory back
four seconds later. If a phone can't keep up, the picture gets a little softer by itself. Phones without 3D see the drawn pictures.
