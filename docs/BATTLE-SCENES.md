# Battle and catch scenes

What stands behind the Unis in a battle, and in the catch screen when AR is off. Each land has its own scene, plus special versions for its land leader and for group boss fights.

| Land | Normal | Land leader | Group boss |
|---|---|---|---|
| Celestial Park | marble terrace above the clouds at dusk | blue and gold star banners, fire bowls | violet night, burning rune stones |
| Dark Universe | moonlit graveyard under a mountain castle | crimson banners, fire bowls | blood-red sky, burning rune stones |
| Isle of Berk | clifftop meadow over the sea, Viking halls | sea-blue banners, sunset | storm, blue lightning runes |
| Wizarding World | crooked village lane, glowing mushrooms, a great tree | violet banners and flames | green night, golden runes |
| Super Nintendo World | toy-bright world of rounded cubes | red banners, sunset | neon night, pink runes |

On the real-world map a battle uses the land the wild Uni belongs to, so the surroundings pick the scene there too. With AR on, your camera is the background and none of this is drawn. Friend battles show the same picture without the moving parts.

## What to edit

Everything you'd usually change is in **`js/battle-scenes-data.js`**. Edit it on GitHub like `js/data.js`.

| I want to... | Change |
|---|---|
| Another sky | `sky.top`, `middle`, `horizon` |
| More or fewer clouds, stars, northern lights | `sky.clouds`, `sky.stars`, `sky.aurora` (0 to about 1), `cloudSpeed`, `auroraColour` |
| Move or resize the moon or sun | `sky.disc.at` (battle) and `atCatch`: `[side, up]`, side -1 = left edge of a phone, 1 = right edge; up 0 = horizon, 1 = top. `size`, `colour`, `glow`, `glowSize`. `kind: ''` = none |
| Fog drifting over the ground | `mist.amount`, `mist.colour` |
| Brighter or steadier lamps and fire | `glow.strength`, `glow.flicker` |
| Windier grass and trees | `wind` |
| How the Unis are lit | `light` (`sky` and `ground` fill, `key` main light, `rim` edge light) |
| Shadows | `shadow.colour`, `shadow.strength` |
| What floats in the air | `particles`: `kind` (dot, spark, star, petal, leaf, ember, square, bubble, snow), `colours`, `count`, `size`, `speed` (sideways), `rise` (up; minus = falling) |
| Birds, bats, far-off wyverns | `birds`: `kind` (bird, bat, wyvern), `count`, `size`, `colour` |
| Tint the whole picture | `grade: '#ffd8c0'` (white = no change) |
| Lightning | `lightning` (0 = none, 1 = often) |
| Only change it for leaders or bosses | put the setting inside that land's `leader` or `boss` block; anything not listed there stays as the land has it |
| How big the opponent is and where both Unis stand | `foeFit`, `meFit` and `moveUp` in `SCENE_VIEWS.battle`, see below |
| Which way the Unis face | `meTurn`, `foeTurn` in `SCENE_VIEWS.battle` |
| Switch it all off | `SCENE_SETTINGS.on: false` brings back the old plain backdrop |

## How the Unis are framed in a battle

The info boxes are slim and sit in two corners, so the Unis have the middle of the screen to themselves. Opponents keep their own size: a small one looks small next to a big one.

There is no list of Unis to keep up. When a battle starts, the game measures each Uni's own model and the info boxes on that phone's screen, then:

1. stands the opponent on the picture's far circle at its own size. If a box would reach its feet, the whole view moves up a little first,
2. makes it smaller only if it is too tall or too wide for the screen, and a little bigger only if it would be tiny on a small phone (`smallest`),
3. stands your Uni on the left and makes it smaller only if it wouldn't fit or would cover the opponent.

It measures again when a box grows, after a swap and when the phone is turned. A new Uni needs nothing extra. A Uni's own `scale` (js/data.js) still counts.

| I want... | Change in `SCENE_VIEWS.battle` |
|---|---|
| All opponents bigger or smaller | `foeFit.size` (1.22 now) |
| Tiny opponents bigger on small phones | `foeFit.smallest` (pixels) |
| Very big opponents smaller | `foeFit.tallest`, `foeFit.widest` |
| Your own Uni bigger | `meFit.behindBox` (more of its head may go behind the box) or `meFit.overlap` (it may cover more of the opponent) |
| Your own Uni lower on the screen | `meFit.feet` nearer to 1 |

### The info boxes

Settings and drawing: `js/battle-boxes.js`. Wild, leader, boss and friend battles all use it.

| Where | What it shows |
|---|---|
| Opponent's box | a gem in the rarity's colour, name, type marks, level, Uni Power in a yellow tag, status, HP bar |
| Your box | name, type marks, level, Uni Power, status, HP bar with the numbers in it, thin XP line |
| Small line in the text bar | the opponent's rarity and types in words, and who moves first |

**Tap to open.** Tap a box (or press Enter or Space on it) and it shows its full look: type names, rarity, Uni Power with its label, HP and XP bars on their own lines. Tap again and it shrinks. The small arrow is the hint.

- Each box opens on its own, stays open through HP changes and swaps, and starts slim in every new battle.
- The open look lies over the slim one, which keeps its place, so the Unis never move.
- On a short screen `tapBoxes` keeps the boxes apart by itself: first with fewer lines (`.tight`), then side by side (`.half`).
- Switch it off with `tapToOpen: false`, change the width with `openWidth`. To add a line to the full look, edit the `full` part of `boxHtml`; its styles start at "the full look" in `index.html`.
- Try it: `battle.html?open=foe,me` (add `&kind=friend`, `&status=poison`, `&w=375&h=553`).

- Turn parts on or off in `BATTLE_BOXES` (for example `power: false`, `hpNumbers: false`, or `infoLine: false` for no small line).
- A new type needs a mark: add one line to `TYPE_MARKS` (an SVG path on a 16 x 16 grid). Without one it shows the type's first letter.
- Sizes, colours and corners: "Battle info boxes" in `index.html` (`.ibox`, `#foeBox`, `#meBox`, `.bInfo`); friend battles place theirs in `js/pvp.js`. The game measures the boxes, so the Unis move out of the way by themselves.
- A long name ends in "..." before it pushes the level out of the box.

### See a change without playing

Open **`battle.html`** on the website: pick the opponent, your Uni, the scene, the kind of battle and a status. `battle.html?w=375&h=553` shows it at a small iPhone's size.

## Use your own painting

1. Make two pictures: battle **1600 x 1000** and catch **1500 x 1200** pixels, saved as `.webp`. Leave the sky see-through if you want the live sky, or paint your own.
2. The Unis stand on fixed spots, so put level ground there. Easiest: open the current picture from `scenes/` as a layer underneath and paint over it. A phone shows roughly the middle third of the width.
3. Put them in `scenes/`, for example `lagoon_battle.webp` and `lagoon_catch.webp`, and set `pictures: { battle: 'lagoon_battle', catch: 'lagoon_catch' }`.

That's all that's needed. Two optional extras per picture: `lagoon_battle_glow.webp` (only the lamps' light on black, half size; it flickers) and `lagoon_battle_data.webp` (small; red = how near, green = sways in the wind, blue = water). Without them the picture just stays still.

## Change or add a 3D scene (Blender)

The pictures are painted from real 3D scenes, built by code in `tools/blender/backdrops/`. One file per land: `land_hub.py`, `land_gloom.py`, `land_dragon.py`, `land_arcane.py`, `land_pixel.py`.

    pip install bpy pillow
    python3 tools/blender/make_backdrops.py --land gloom --view battle --variant normal --quick --out /tmp/try   # rough draft, under a minute
    python3 tools/blender/make_backdrops.py --land gloom      # the land's four finished pictures, about 15 minutes
    python3 tools/blender/make_backdrops.py                   # everything, over an hour

- Props are placed with `S.at(distance, side)`: how far from the camera, and side -1 to 1 = the left to right edge of a phone. So `S.at(24, .9)` is "24 away, near the right edge" in both the battle and the catch view. `S.sky * distance` is the tallest thing that still fits on the screen at that distance.
- Most props are one line in a list, like `(17.2, .98)` for a lamp or `(d, s, kind, size)` for a grave. Add, move or delete lines.
- Colours are the `S.mat(...)` lines at the top of each file. `emit=` makes something glow, and `S.lamp(...)` adds a light; both go into the flickering glow picture.
- Light and mood: `S.light_sky`, `S.light_sun` (colour, strength, direction, height) at the bottom, `S.haze` at the top.
- `kit.py` has the basic shapes, plants and materials. `pieces.py` has things several lands share: stone platforms, mountains, rune stones, banners, fire bowls.
- **Keep the ground at height 0 on the platforms** (`S.pads`), because that's where the Unis' feet are.

Add a land: copy a `land_*.py` file, add its id to `LANDS` in `make_backdrops.py`, paint it, and add an entry to `BATTLE_SCENES`.

Moving the camera: `SCENE_VIEWS` in `js/battle-scenes-data.js` and `VIEWS` in `kit.py` must match, and every picture has to be painted again.

Keep designs our own: no characters, logos, buildings or artwork from films, games or the real park.

## Speed

The whole background is three draw calls: one full-screen shape for sky, picture, lamps, wind, water and mist, one for the particles and one for the birds. Pictures are fetched per land when a wild Uni of that land is within `preloadMetres` (120 m), and leader and boss pictures only when that fight starts. `keepLands` (3) lands stay in memory.

- **Light version:** if a phone runs under `autoLight.belowFps` (27) for `forSeconds` (2.5 s), the game switches to the light version and remembers it on that phone: no wind, mist, flicker, camera drift or real shadows, fewer particles, and a slightly softer picture. `quality: 'full'` or `'light'` forces one for everyone.
- Phones set to "reduce motion" get a still scene.

## Code

`js/battle-scenes.js`: `SceneBackdrop` (picture, sky, particles, birds, camera) and `SceneLight` (lights and shadows). Used by `BattleView` and `CatchView` in `js/scenes.js`. `js/game.js` passes `'leader'` or `'boss'` to `VIEWS.battle.set`. Friend battles use `sceneCss` in `js/pvp.js`.
