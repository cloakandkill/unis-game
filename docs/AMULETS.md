# Amulets

Added Dec 24. A player uses an amulet from their bag, and for a while extra wild Unis of one kind come to them.
There are fifteen: one for each land and one for each type. They work in the park and on the real map.
Settings are in `AMULETS` in `js/data.js`. The code is `js/amulets.js`, the pictures are `js/amulet-art.js`.

After any change, run `node tools/check_amulets.mjs`. It finds typos and prints what every amulet calls.

## For players

- **Using one:** Bag > Amulets > Use. "All amulets" at the bottom of the bag shows all of them, with where to find the rest.
- **While it works:** a round button at the bottom left of the map shows the amulet and the time left. Tap it for the
  Amulets page. The player glows in the amulet's colour, and each Uni it called has a second ring in that colour.
- **One at a time:** using another one asks first, because the old one's time is lost. Using the same one again adds
  its time, up to two hours.
- **Time:** it keeps running while the game is closed, and it survives a reload.
- **Finding them:** chests, land leaders, group bosses, daily quests and streaks. Every player gets one free, once.

## What stays the same

- Only the player who used it sees the Unis it calls. The shared world, the faction boost and other players don't change.
- The usual rarity odds hold. An amulet brings more Unis of its kind, not rarer ones.
- No Mythicals. Park-only Unis (`PARK_EXCLUSIVE`) come only in the park, and outside the park an amulet
  calls no Legendaries at all (`AMULETS.notOutside`): there they come from group bosses.
- Limited-time land events don't change what an amulet calls.

These rules live in one place: `wildOk(u)` in `js/game.js`. The shared world, lanterns, the faction boost and amulets
all ask it, so a new rule there (a season, for example) holds for all of them.

## Change one

Each amulet is one entry in `AMULETS.list`:

```js
{ id: "amu_fire", name: "Emberheart Amulet", land: "dragon", colour: "#ff6a2a",
  attracts: { types: ["fire"] },
  minutes: 30, strength: 1,
  art: { frame: "norse", motif: "flame", metal: "#d8a04a", gem: "#7a1f10" },
  from: { chest: { dragon: 2 }, any: 1 },
  desc: "A coal that never went out. Fire Unis gather round it to get warm." },
```

| Line | What it does |
|---|---|
| `id` | Its name in saves. Never change it once players own it |
| `attracts` | Which Unis come: `lands`, `types`, `rarities`. A Uni has to fit every line you give. `unis: ["vamplet"]` always come too, or only those when it's the only line |
| `minutes` | How long it lasts. Leave it out for `AMULETS.minutes` (30) |
| `strength` | How many come: 1 normal, 1.5 half as many again. Leave it out for 1 |
| `colour` | The glow, the rings and the button |
| `art` | The picture (below) |
| `from.chest` | Which lands' chests, leaders and bosses give it, and how often compared with the others there |
| `from.any` | How often it comes up as a random amulet in quests |
| `season` | Optional dates when it can be found (below) |
| `calls` | Optional: your own words for what it calls, when the game's own ("Fire Unis") don't fit |

Game-wide numbers at the top of `AMULETS`:

| Setting | Now | What it does |
|---|---|---|
| `spawn.chance`, `realChance` | 0.35, 0.45 | How many Unis come, in the park and on the real map. About 5 around you at a time |
| `spawn.radiusMetres` | 120 | How close they appear |
| `spawn.slotMinutes` | 5 | How often new ones come |
| `maxMinutes` | 120 | The most time one amulet can hold |
| `chestChance` | 0.12 | Chance of an amulet in a chest |
| `leaderChance`, `bossChance` | 0.5, 0.4 | Chance after beating a land leader or a group boss |
| `welcome` | one from the faction's land | The free one every player gets once |
| `show` | all on | The glow, the rings, and when the button starts to blink |
| `on` | true | `false` turns amulets off. Those in bags are kept |

## Add one

1. Copy an entry in `AMULETS.list`, give it a new `id` and `name`, and set `attracts`.
2. Pick its `art` and `colour`.
3. Say where it's found in `from`.
4. Run `node tools/check_amulets.mjs`, then `node tools/stamp_build.mjs`, and push.

It then shows up in the bag, on the Amulets page, in chests and in quests by itself.

### One for a season

Add `season`, and it can only be found between those days, every year. An amulet that's already in a bag can always be used.

```js
{ id: "amu_frost", name: "First Snow Amulet", land: "hub", colour: "#bfe8ff",
  attracts: { types: ["water", "wind"] }, minutes: 45,
  season: { from: "12-15", to: "01-03" },
  art: { frame: "sun", motif: "wind", metal: "#dff4ff", gem: "#2b6a9a" },
  from: { chest: { hub: 3, gloom: 1, dragon: 1, arcane: 1, pixel: 1 }, any: 3 },
  desc: "It never melts. Neither does the good mood." },
```

To call certain Unis, use `attracts: { unis: ["id1", "id2"] }`. Unis that can't be in the wild at that moment still won't come.

## Give one as a reward

Any amulet's id works wherever an item id does: chest loot, event chests, quests, streaks. In daily quests, streaks
and the welcome gift you can also write:

- `"amulet:any"`: a random amulet
- `"amulet:gloom"`: a random one from that land (any land id)
- `"amulet:faction"`: one from the player's own faction's land

## The picture

A picture is a **frame** (the metal setting) with a **motif** in the middle, in your colours for `metal` and `gem`.

- Frames: `gothic` (Dark Universe), `norse` (Isle of Berk), `wizard` (Wizarding World), `block` (Super Nintendo World), `sun` (Celestial Park)
- Motifs: `bat`, `eye`, `paw`, `longship`, `flame`, `wave`, `book`, `runestar`, `leaf`, `joystick`, `pixelgem`, `mountain`, `planet`, `sunface`, `wind`

Any frame goes with any motif. To add a part, write one small drawing in `FRAMES` or `MOTIFS` in `js/amulet-art.js`;
the notes at the top of that file say how big to draw it. To use your own picture instead, put a square one with a
see-through background in `icons/amulets/` and write `art: { pic: "icons/amulets/my_amulet.png" }`.

The two sounds are `SOUND.sfx.amulet` and `SOUND.sfx.amuletEnd`, right under `AMULETS`.

## Test it

Developer tools > More tools: "Amulets: one of each" fills your bag, and "Amulets: 20 seconds left" lets you see one end.

## How it's saved

`S.amulet = { id, at, until }` is the one that's working, `S.amuletGift` says the free one was given, and the bag is the
usual `S.items`. Saves from before amulets load as they are. Nothing here needs a change to the Firebase rules.
