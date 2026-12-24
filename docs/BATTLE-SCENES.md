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
| Which way the Unis face, or how much room a wide Uni of yours may take | `meTurn`, `foeTurn` and `meRoom` in `SCENE_VIEWS.battle`. A wide Uni is moved left, then drawn a little smaller, so it covers at most `overlap` (18%) of the opponent |
| Switch it all off | `SCENE_SETTINGS.on: false` brings back the old plain backdrop |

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
