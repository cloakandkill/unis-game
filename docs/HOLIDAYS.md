# Holiday events

A holiday event runs for days instead of minutes. While it's on:

- its **five seasonal Unis** appear in the wild, one per land (the only time they can be caught)
- part of the chests on the map turn into the holiday's **gift**, which can hold outfit pieces
- **event tasks** give the rest of the outfit pieces and items
- something falls on the map (snow, petals, sparks), and holiday Unis wear a small badge

The short land events (docs/EVENTS.md) keep running next to it. What players catch and unlock is theirs for good.

**Everything you edit is in one file: `js/holidays-data.js`.** The only other place is `js/uni-shapes.js`, for the 3D design of a new Uni. After any change run `node tools/stamp_build.mjs`.

## Change a holiday

Find it in `HOLIDAYS` by name.

| To change | Edit |
|---|---|
| The dates | `from` and `to` as "MM-DD", both days included. Past New Year is fine: `from: "12-31", to: "01-05"` |
| A moving day | `around: "easter"`, `"thanksgiving"` or `"lunar"` with `before` and `after` in days (instead of from/to) |
| Lunar New Year dates | the `LUNAR_NEW_YEAR` table near the top, one date per year. It is filled in up to 2035 |
| The gift | `chest`: `name`, `body`, `trim`, `glow` colours, `rolls`, and `loot` rows `[item, weight, min, max]` |
| What falls on the map | `particles`: `kind` "fall", "rise" or "drift", `colour`, `count` (up to 240), `size`, and `soft: true` for round flakes |
| Boosts | `effects`, the same as a land event: `catch`, `xp`, `shiny`, `coinMult` ... |
| A task | `tasks`: `desc`, `stat`, `goal`, and a `reward` of items and/or an `outfit` |

Never change a holiday's `id`: saves use it. A holiday starts and ends at midnight in `HOLIDAY_SETTINGS.timeZone` (Epic's own time), at the same moment for every player. To turn one off, give it dates you like better or delete its entry from `HOLIDAYS`, but keep its Unis and outfits in the file so nobody loses theirs. `HOLIDAY_SETTINGS.on: false` turns all of them off.

How often seasonal Unis turn up is in `HOLIDAY_SETTINGS`: `parkShare` (by rarity, each in its own land), `outsideShare` and `outsideWeights` (anywhere else all five can appear). `giftShare`, `pieceChance` and `piecePity` do the same for gifts.

## Task stats

The ones from docs/EVENTS.md (`caught`, `wins`, `km`, `evChests`, `caughtLand:<land>`, `caughtType:<type>` ...) plus:

| stat | counts |
|---|---|
| `caughtHoliday` | this holiday's Unis caught since the event began, any form |
| `caughtLine:<uni id>` | one of them, any form |
| `linesHoliday` | how many of its five you've ever had (goal 5 = the whole set) |

## Add a seasonal Uni

1. Copy an entry in `HOLIDAY_UNIS` and change it: `id`, `name`, the three evolution `names` (each built off the first name), `evolve` levels, `holiday`, `land`, `types`, `rarity`, `stats`, `dex`, `colours`, `shiny`.
2. Give it a 3D design under the same id in `js/uni-shapes.js` ("HOLIDAY UNIS"; the parts are listed in docs/MODELS.md; festive parts are in `tools/unis/seasonal.py`).
3. Make the models and icons, then check:

```
python3 tools/unis/make_unis.py --lines <id>
node tools/unis/look.mjs --icons --lines=<id>
node tools/check_names.mjs
```

Seasonal Unis are not in the `UNIS` list on purpose. So they never hatch from chest eggs, are never starters, and no land or whole-Unidex goal needs them. They have their own section in the Unidex, numbered after all the others. They can be traded any time and breed only during their event (`breedOnlyDuring`).

## Add an outfit piece

Add a line to the holiday's `outfits`: `{ id, name, land, slot, part, rarity, from, desc, colours }`.

- `part` is the 3D shape: any part from `OUTFITS.parts` in data.js or `HOLIDAY_PARTS`. Recolouring an existing shape needs no new model, only its icon.
- `from: "gift"` puts it in the gifts. `from: "task"` needs a task with `outfit: "<its id>"`.
- `land: null` means it belongs to the whole holiday.
- A new shape is a function in `tools/blender/make_outfits.py` ("HOLIDAYS") plus a line in `HOLIDAY_PARTS`.

```
python3 tools/blender/make_outfits.py --only <part>            # only for a new shape
python3 tools/blender/make_outfits.py --icons-only --only <piece id>
```

## Add a holiday

Copy a whole entry in `HOLIDAYS`, change the `id`, name, dates, colours, gift, tasks and outfits, and add five Unis with that `holiday` in `HOLIDAY_UNIS`, one per land. It then shows up by itself in the events sheet, the Unidex, Customize and the dev tools. `icon` is one of the names in `ICON` in `js/events.js`.

A mistake (unknown item, missing Uni, a task without its outfit) is written to the browser console as `[holidays] ...`.

## Look at a holiday outside its dates

Dev tools > Holidays: pick one and tap **Preview this holiday**. It runs on your phone only, until you close the game or tap **Back to the calendar**. **Put its five Unis near me** and **Put a gift near me** save the walk, and **Show all dates** lists the next date of each. What you catch or unlock in a preview stays in your game.

## Saves

Seasonal Unis, eggs and outfits are written to a separate place in the save (`guests`, `guestEggs`, `guestWear`), because a phone that still runs an older build drops what it doesn't know. They return to the team and the Unibox when the save is read (`setAside` and `bringBack` in `js/evolve.js`). Task progress is in `S.holidays`.
