# Park landmarks

Each land on the 3D map has big set pieces standing where their real
counterparts are, so you can tell where you are at a glance:

| land | landmarks |
| --- | --- |
| Celestial Park (hub) | constellation carousel, twin racing coaster, sun-crowned hotel at the back, Chronos tower by the entrance, cosmos fountain, planet splash pad |
| Dark Universe | Frankenstein's manor on its crag (with the lightning-rod lab tower), Darkmoor village, graveyard, burnt windmill, werewolf coaster through a dead forest, gothic gateway |
| Isle of Berk | Great Mead Hall on its rocky plateau, harbour with longboat, huts on stilts and a beacon tower, Viking guardian statues in the surf, wooden-trestle coaster, dragon-wing ride, chain-domed arena, carved Viking gate |
| Wizarding World | the Ministry (stone façade, mansard roof, green dome), a Paris street, a London street with a red phone box, the square with its fountain, the big top, an art-nouveau Métro entrance |
| Super Nintendo World | castle on a stepped green mountain, volcano fortress, jungle cliff with a mine-cart track, floating gold and brick blocks, a warp-pipe tunnel |

They're **our own chunky low-poly evocations**, built from boxes, cylinders
and tubes by a script: not replicas of the park's buildings, and no logos,
characters or franchise designs (Super Nintendo World uses only generic
platformer shapes: plain gold blocks with no symbols, bricks, pipes, a
fairytale castle with blue roofs, a dark fortress).

## Files

| file | what |
| --- | --- |
| `js/data.js` → `LANDMARK_MODELS` | **the placement table**: id, land, position, facing, size, what it replaces, source of the position |
| `js/landmarks.js` | resolves the table to map positions, lazy-loads each `.glb`, applies the game's toon material + ink outline, fades a landmark while you stand inside it, falls back to procedural props if a file fails |
| `models/landmarks/<id>.glb` | one file per landmark (vertex colours, flat shaded, a `<id>_glow` mesh for lit windows / fire / lava) |
| `tools/blender/make_landmarks.py` | the generator (Blender as a Python module), one function per landmark |
| `tools/blender/dump_landmarks.mjs` | prints the resolved positions + land ovals as JSON (for the overview render) |
| `tools/blender/test_landmarks.mjs` | loads every landmark through `js/landmarks.js` in Node and checks meshes and fading |

`buildMap()` in `js/game.js` adds the landmarks to the scenery list (and keeps
random trees and decor out of each one's `clear` circle); `WorldView.setStyle()`
in `js/scenes.js` hands them to `buildLandmarks()`.

## Move a landmark

Edit its line in `LANDMARK_MODELS` (js/data.js):

```js
{ id: "gloom_manor", land: "gloom", name: "Frankenstein Manor", lat: 28.440751, lon: -81.450971,
  face: "hub", scale: 1, clear: 70, fallback: ["castle", 2.2], label: "Frankenstein Manor", labelY: 15.5,
  src: "OSM way 930971910 ..." },
```

* **Real position**: set `lat` / `lon`. Google Maps: right-click the spot, click
  the numbers to copy them. They're turned into map units with `GEO`, the same
  maths as the GPS, so the landmark sits where a player standing there appears.
* **By eye on the map**: use `at: [x, y]` (map units, 2000 x 2000; 2 units = 1 m)
  instead of lat/lon.
* **On a portal**: `portal: "pixel"` puts it on that land's portal path start
  (from `PORTALS`) and turns it so you walk through it.
* **Facing**: `face: "hub"` turns its front toward the carousel; `rot` adds
  degrees on top (with no `face`, 0 = front points down the map).
* **Size**: `scale` (1 = as modelled; 1 unit = 5 m, the explorer is ~2 units).
* `clear`: map units around it kept free of random trees/decor, and (x 0.8) the
  radius inside which it fades so it never hides you.
* `replaces: ["coaster"]` hides procedural props with that key (from `LANDMARKS`
  or the portals) within `replaceRadius` (default 120); they come back if the
  file can't load. `fallback: ["castle", 2.2]` draws a prop instead when nothing
  is replaced.
* Always update `src` with where the position came from.

Check it: `node tools/blender/dump_landmarks.mjs > /tmp/spots.json`, then the
overview render below, or just open the game (dev tools can teleport).

## Add a landmark

1. Add a function to `tools/blender/make_landmarks.py`, decorated with
   `@landmark`; its name is the id. Build it from the helpers (`L.box`, `L.cyl`,
   `L.cone`, `L.sph`, `L.roof`, `L.pyramid`, `L.tube`, `track(...)`, `g_rock`,
   `g_polyprism`, local frames with `with L.at((x, y, z), ry=deg):`). Front faces
   +z, base at y = 0, 1 unit = 5 m. Pass `glow=True` for parts that should light
   up (windows, fire, lava, stars).
2. `python3 tools/blender/make_landmarks.py --only my_id --previews /tmp/prev`
   and look at `/tmp/prev/my_id.png`.
   Then shrink the file (optional, about 4x smaller; the game reads both):
   `node tools/blender/squash_glb.mjs models/landmarks/my_id.glb`.
3. Add a line to `LANDMARK_MODELS` with the same `id` (the file defaults to
   `models/landmarks/<id>.glb`; set `file:` to use another, e.g. a hand-made one).

A hand-made model works too: export a `.glb` with +Y up, front facing +Z, base
at y = 0, vertex colours (or a base colour), sized in 5 m units. Name a mesh
`<something>_glow` (or give it the custom property `unis_glow`) to make it unlit.

## Regenerate

Needs Blender's Python module (`pip install bpy`, Python 3.13 for bpy 5.x) and Node.

```sh
python3 tools/blender/make_landmarks.py                       # all landmarks (~3 s)
python3 tools/blender/make_landmarks.py --only gloom_manor,berk_hall
python3 tools/blender/make_landmarks.py --no-export --previews /tmp/prev       # preview PNGs only
node tools/blender/dump_landmarks.mjs > /tmp/spots.json
python3 tools/blender/make_landmarks.py --no-export --only none --overview /tmp/spots.json --previews /tmp/prev
                                                              # overview_top.png + overview_oblique.png of the whole park
node tools/blender/check_glb.mjs models/landmarks/*.glb       # parse check
node tools/blender/test_landmarks.mjs                         # load through js/landmarks.js
```

## Budget

Mid-range phones must stay smooth. The whole set is about 34k triangles in
30 files (2.4 MB, each under 220 KB); the ink outline draws each landmark's hull
once more. Only the landmarks in view and inside the fog are drawn. Keep a
new landmark under ~3k triangles and its file under 400 KB; the generator
prints both.

## Where the positions come from

"OSM" = an OpenStreetMap object (© OpenStreetMap contributors, ODbL), read
through Mapcarta on Dec 23 2026 for the Unity version of this game; ride
points also from Coasterpedia / Wikipedia. "estimate" = placed by eye from
the official park map; check those on site and update them.

| id | position | source |
| --- | --- | --- |
| hub_carousel | GEO anchor (1000, 990) | OSM way 931026584 is 9 m away |
| hub_stardust | 28.441555, -81.446542 | OSM way 931026572 (Wikipedia 28.441446, -81.446672) |
| hub_hotel | map (980, 410) | estimate: back of Celestial Park, end of the entrance-carousel axis |
| hub_chronos | map (1050, 1600) | estimate: by the entrance plaza |
| hub_fountain | 28.441162, -81.448434 | OSM way 932096590 |
| hub_astronomica | 28.440776, -81.447943 | OSM way 1368857238 |
| gloom_manor | 28.440751, -81.450971 | OSM way 930971910 (Monsters Unchained / the manor) |
| gloom_village | 28.440570, -81.450100 | OSM node 12695695831 (a village shop) |
| gloom_werewolf | 28.439719, -81.449711 | Coasterpedia (OSM way 1258038470 nearby) |
| gloom_windmill | 28.439800, -81.450500 | estimate |
| gloom_graveyard | map (720, 545) | estimate |
| gloom_portal | the game's gothic portal | real portal: OSM way 1258038468, ~30 m north |
| berk_hall | 28.440900, -81.444800 | estimate beside OSM node 12697787461 |
| berk_harbour | 28.440374, -81.445271 | OSM way 1368855256 (on the lagoon) |
| berk_gliders | 28.441251, -81.444485 | Coasterpedia (OSM way 931026578) |
| berk_rally | 28.441452, -81.445338 | Coasterpedia / OSM node 11772447034 |
| berk_stones | map (1400, 1450) | estimate |
| berk_arena | 28.439581, -81.444646 | OSM way 931026593 |
| berk_gate | the game's Viking portal | |
| arcane_ministry | 28.443753, -81.448174 | OSM way 1286946961 (Coasterpedia 28.443783, -81.448060) |
| arcane_cirque | 28.443348, -81.447754 | OSM way 1286947372 |
| arcane_paris_row | 28.443100, -81.448550 | estimate |
| arcane_london_row | map (1610, 470) | estimate |
| arcane_place | map (1385, 565) | estimate |
| arcane_metro | the game's Paris portal | real Métro portal: OSM way 1294624440 |
| pixel_castle | 28.438872, -81.448267 | Coasterpedia (the ride round the mountain; OSM node 11922801231) |
| pixel_fortress | 28.438288, -81.447950 | OSM way 1285255355 (the kart ride's building) |
| pixel_jungle | 28.437843, -81.449055 | Coasterpedia (OSM way 931026607) |
| pixel_blocks | map (570, 1270) | estimate |
| pixel_pipe | the game's pipe portal | |

The game's land ovals are smaller than the real lands, so a few real
positions (the coaster east of the hub, the arena, the jungle cliff) sit just
outside their oval. That's where they really are; move them with `at` if you'd
rather keep everything inside.
