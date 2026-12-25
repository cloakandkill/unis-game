# The real-world map

Away from the park, Uni-mons is played on the real world around you, like other
GPS creature games: a 3D map built from OpenStreetMap data with roads and
paths, water, parks and woods, and simple 3D buildings, drawn in the colours
of your map style. Each place spawns the land that suits it: lakes and rivers
bring Isle of Berk Unis, parks bring Celestial Park, shops bring Super
Nintendo World, schools and churches bring Wizarding World, graveyards and
woods bring Dark Universe. Anywhere plain counts as your faction's land.

Inside the park nothing changes: you get the hand-made park map and its
landmarks. The real streets are drawn around it, so walking out of the gate
(or exploring the park from home) shows the park sitting in its real
surroundings.

| file | what |
| --- | --- |
| `js/data.js` → `WORLD_MAP` | **everything you'd tune**: data source and credit, biomes, spawn density, colours per map style, building heights, draw distance |
| `js/worldmap.js` | loading, caching, placing and drawing the map; biomes and spawn spots; the floating origin |
| `js/worldtile.js` | turns one vector tile into compact arrays + the biome grid (runs in a background Web Worker) |
| `js/mvt.js` | a small vector tile decoder (no libraries) |
| `js/game.js` | small hooks: `mapFromGeo`, `shiftWorld`, `realSwitch`, `landHere` / `spawnLandAt`, `tune()` |

## Where the map data comes from

- **OpenStreetMap** data (© OpenStreetMap contributors, licensed under the
  [ODbL](https://www.openstreetmap.org/copyright)), packaged as vector tiles in
  the **OpenMapTiles** schema by **[OpenFreeMap](https://openfreemap.org)**, a
  free public tile service: no account, no API key, no cookies.
- No Google (or any other proprietary) map data is used.
- The game reads `https://tiles.openfreemap.org/planet` (a TileJSON file that
  names the current weekly tile set) and then the tiles it lists, at zoom 14
  only (`WORLD_MAP.source.zoom`). Zoom 14 is the most detailed zoom
  OpenFreeMap has; one tile covers about 2.4 km at the equator (2.1 km in
  Austin, 1.5 km in London).

### Credit (required)

The map data's licences ask for a visible credit: OpenStreetMap (ODbL) and OpenMapTiles
(CC-BY, which also asks for it in the corner of a browsable map). OpenFreeMap's own credit
is optional. Uni-mons shows it in three places:

- **Menu > Settings > Map credits:** all three credits with their links, any time.
- **Loading screen:** one line at the bottom.
- **On the map:** a small "© OpenMapTiles · © OpenStreetMap contributors" in the bottom-right
  corner each time the real map opens, fading out after `WORLD_MAP.credits.onMapSeconds`
  (8 s; `null` keeps it on). Don't remove it completely: that would break OpenMapTiles' terms
  unless MapTiler grants a written exception.

The text and links are in `WORLD_MAP.source.attribution`.

### Usage policy: how the game stays a polite user

OpenFreeMap is free to use for maps in websites and apps, with no request
limits for normal use, but it is run on donations, and bulk downloading or
scraping isn't allowed. **Read its terms at https://openfreemap.org before
launch** (this was written without network access, from memory of those
terms). The game:

- only asks for the few tiles around the player: everything within
  `loadRadiusMetres` (850 m), which is 1 to 4 tiles, never a whole area in
  advance, and never zooms other than 14;
- asks for at most 2 tiles at once (`maxConcurrentFetches`);
- keeps every tile it fetched on the phone in Cache Storage for 7 days
  (`cache.maxAgeDays`; OpenFreeMap publishes a new tile set about weekly),
  at most 150 tiles (`cache.maxTiles`, oldest dropped first), and keeps the
  decoded tiles near you in memory (`cache.memoryTiles`). A place you've
  played in this week loads with no network at all;
- reads the TileJSON at most once a day (saved in `localStorage`); if a tile
  comes back 404 because the weekly set moved on, it re-reads the TileJSON
  once and tries again;
- sends plain requests: no cookies (`credentials: 'omit'`), no made-up
  headers, nothing about the player;
- backs off after a failed tile (5 s, 10 s, 20 s ... up to 2 minutes).

If the game grows big, consider **hosting your own tiles** (OpenFreeMap's
software is open source, or use any OpenMapTiles-schema tiles you're allowed
to use) and set `WORLD_MAP.source.tiles` to your own
`https://.../{z}/{x}/{y}.pbf` template (then the TileJSON step is skipped).
Change the credit to match your provider. Never put an API key in this repo:
the whole website is public.

## How it works

### Which map you see

| where you are | map | Unis | moving |
| --- | --- | --- | --- |
| in the park (within `GEO.parkRadiusMetres`, 700 m) | park map + real streets around it | each land's own | GPS |
| near the park (parking lot, hotels, within `parkFrameMetres`, 3 km) | park map + real map, lined up | park lands inside the park; biomes outside | GPS |
| anywhere else | real map only | biomes | GPS |
| tap to walk (dev tools, or a `PLAYER_PERKS.tapToWalk` player) | the same map live GPS would show: real map when away, park map at the park | as for GPS | taps; starts at the GPS spot |
| GPS off or location blocked, with tap to walk | park map + real streets around the park | park lands | taps, from where the explorer is |
| dev "Go to <land>" | park map, in that land | park lands | taps |
| dev "World GPS: Park around me" | the park laid out around you (as before) | park lands | GPS |
| dev "World GPS: All Dark Universe" (any land) | real map at your real spot, in that land's colours | only that land | GPS |

`WORLD_MAP.playAnywhere: false` brings back the old behaviour (tap-to-walk on
the park map away from the park). `surroundPark: false` stops drawing the real
streets around the park map.

### Coordinates and the floating origin

The game works in map units (2 per metre, `GEO.unitsPerMetre`). Far from the
park, real positions would be huge numbers (Austin is 1,700 km from Orlando),
so the map uses two "frames":

- the **park frame** is exactly the park's own GPS conversion (`geoToMap` in
  `js/game.js`), used within `parkFrameMetres` of the park, so the park map and
  the real streets line up;
- elsewhere a **roaming frame** is anchored where you are and placed at
  `roamOrigin` (map units -20000, -20000, well clear of the park's 0..2000
  square). When you've walked `rebaseMetres` (1.5 km) from its anchor it is
  re-anchored on you, and the player, buddy, wild Unis, chests, the camera and
  the map tiles are all moved by the same amount (`shiftWorld` in game.js,
  `setFrame` in worldmap.js). Numbers stay small anywhere on Earth.

Tile geometry is built in metres from each tile's own corner, so a re-base
only moves one group per tile. Egg walking uses the raw GPS distance, so it
isn't affected by any of this.

### Drawing

Each tile is cut into 4 × 4 squares ("chunks", about 530 m), built one at a
time, nearest first, within `buildBudgetMs` per frame. Each chunk is 5 draw
calls at most:

1. **areas**: the ground, land use (homes, shops, schools...), grass, parks,
   woods, cemeteries, sand, water, rivers;
2. **road edges**: a dark casing under every road (the ink look);
3. **roads**: path, track, service, minor ... motorway, widest on top; bridges
   get their own edge and sit on top of everything;
4. **buildings and trees**: walls and roofs, toon shaded; small rectangular
   buildings get a hipped or gabled roof; low-poly trees in parks and woods;
5. **ink lines**: roof edges, sharp corners, shorelines and park edges.

The three flat layers don't write depth and are painted in order (render
order), so roads and water never flicker. Buildings between the camera and
your explorer are drawn see-through (every other pixel), so you never lose
yourself behind a block of flats. Chunks beyond `lodNearMetres` are plainer
(no trees, no ink lines, no tiny sheds), and chunks beyond
`loadRadiusMetres × unloadFactor` are freed. Fog hides the edge of the
loaded area. Inside the park square, real buildings, trees and roads are left
out or covered by the park map.

## Biomes: which Unis live where

Every tile gets a 16 × 16 grid of scores, one per land, from the rules in
`WORLD_MAP.biomes`. A rule is `[layer, classes, weight]`:

- `layer` and `classes` are OpenMapTiles names (https://openmaptiles.org/schema/):
  layers `water`, `waterway`, `landcover`, `landuse`, `park`, `transportation`,
  `poi`. `classes` is a list of class or subclass names, or `"*"` for all;
- `weight` counts per hectare for areas, per 100 m for lines (rivers, rails)
  and per feature for points (a shop, a school).

| land | default rules (weight) |
| --- | --- |
| Isle of Berk (`dragon`) | any water (10 per ha), rivers and canals (2 per 100 m), streams (0.8), wetlands and beaches (4), harbours and marinas (3 each) |
| Dark Universe (`gloom`) | cemeteries (10 per ha), woods and forests (1.5), graves, castles, monuments, memorials, ruins (3 each) |
| Celestial Park (`hub`) | parks (3), park-like grass, gardens, golf (2), pitches, playgrounds, zoos (2), park/garden/playground points (1.5) |
| Super Nintendo World (`pixel`) | commercial and retail areas (3), shops, cafés, restaurants, cinemas, stations (1 each), railways (0.4) |
| Wizarding World (`arcane`) | schools, universities, libraries (5 per ha), schools, libraries, museums, places of worship, town halls, galleries, theatres (3 each) |

A spot's scores are its own cell plus half of each neighbour. Then:

- **the land you're in** (the chip at the top, battle backgrounds) is the land
  with the highest score; below `biomeMinScore` it's your faction's land. It
  changes only when another land beats it by `biomeHysteresis` (1.3×), so it
  doesn't flicker as you walk along an edge;
- **each spawn** (wild Unis and chests) picks a land at random, weighted by the
  scores plus `factionWeight` for your faction's land and `anyLandWeight` for
  every land, so every place has a bit of variety. Tested on the fixture town:
  next to a river 87% Isle of Berk; in a cemetery 93% Dark Universe; by a
  school 92% Wizarding World; among shops 85-89% Super Nintendo World; a plain
  street of houses 60% your faction's land and about 10% each other land.
- A spawn is never placed inside a building, and only the lands in
  `waterLands` (Isle of Berk) spawn on water.
- Dev "All <land>" overrides all of this: everywhere is that land.
- `biomeCountsAsVisit: false` keeps the "Visit all five lands" challenge for
  the park's lands (set it to `true` to let biomes count).

Add a rule by adding a line, e.g. golf courses as dragon country:
`dragon: [..., ["landcover", ["golf_course"], 2]]`.

### Spawn and chest density

`WORLD_MAP.spawns` replaces the `TUNING` numbers on the real map: `maxWild`
(8 at once), `spawnEvery` (seconds), `spawnRing` (map units from you: 70-380 =
35-190 m), `maxChests` (7), `chestEvery`, `chestNear` and `chestFar` rings.
They are a little lower than in the park so streets feel alive but not
cluttered. The fountain heal is only in the park; away from it the team heals
slowly (`TUNING.regenPerMinute`) and with items.

## Colours

The hand-drawn look of each style (paper grain, ink strokes on water and
parks, sketches, trail dashes, hatching on walls, the arcane ink reveal) is
added on top of these colours by `js/themes.js`; see docs/MAP-THEMES.md.

`WORLD_MAP.palette.base` holds every colour; each map style
(`gloom`, `dragon`, `arcane`, `pixel`, `hub` from `MAP_STYLES`) overrides some
of them. The real map uses your map style (or the land picked in dev "All
<land>", or the dev "Map style" buttons).

- `ground: "auto"` uses the same colour the park map uses outside its paths,
  so the park's edge blends into the real map (for a themed style that is
  `MAP_STYLES[id].theme.outside`). `"ground+0.08"` means the
  ground colour 8% lighter (`-` for darker).
- Areas: `residential`, `commercial`, `industrial`, `institution`, `paved`,
  `farm`, `sport`, `grass`, `park`, `cemetery`, `wood`, `wetland`, `sand`,
  `rock`, `ice`, `water`, `river`; edges: `waterEdge`, `parkEdge`.
- Roads: `road` (all roads), `road_<kind>` for one kind (`path`, `rail`,
  `track`, `service`, `minor`, `tertiary`, `secondary`, `primary`, `trunk`,
  `motorway`), `casing` (the dark edge), `bridgeCasing`. A style that sets
  `road` drops the base's `road_<kind>` shades (except rail), so give it its
  own.
- Buildings: `roofs` (each building picks one), `tallRoofs` (20 m and up),
  `wallShade` (walls = roof darkened by this), `ink` (edge lines).
- Trees: `tree`, `pine`, `trunk`.

Road widths (metres, drawn wider than real so streets read at a glance) are in
`WORLD_MAP.roads.widths`; building heights in `WORLD_MAP.buildings`
(`heightPerMetre` 0.25: a 6 m house is 1.5 units, below your explorer's 2;
tall buildings are softened above `softCapMetres` and capped at `maxHeight`).

## Performance

Measured on a synthetic test town (4 tiles, 14,400 buildings, houses on every
street) with the game camera on a 390 × 780 phone screen:

| | |
| --- | --- |
| loaded around you | 16 chunks, ~70k triangles, 72 draw calls in all |
| in view at the default zoom | 20 draw calls, ~18k triangles |
| in view zoomed out / tilted | 25-30 draw calls, 18-28k triangles |
| reading one tile (decode + biomes) | 15-45 ms on a laptop, in a background worker |
| building one chunk | 2-9 ms on a laptop (worst 25-30 ms in the densest town centre); expect 3-4× on a mid-range phone, spread one chunk per frame |

The map's draw calls and triangles are far below the 150 / 150k budget; the
Unis, chests and park props add their own.

Knobs, from biggest effect:

- `loadRadiusMetres` (850): how far the map is drawn. 600 halves the work.
- `lodNearMetres` (450): trees and ink lines only this close.
- `buildings.edges: false`: no ink lines at all.
- `trees.maxPerChunk`, tree densities.
- `buildings.farMinArea`: skip more small buildings in far chunks.
- `buildBudgetMs`: lower for smoother frames while the map fills in.
- `chunksPerTile`: more, smaller chunks cull better but cost more draw calls.
- `TUNING.graphics.maxPixelRatio`: the biggest lever for fill rate.

The dev tools' **AR, camera and GPS check** shows a "Real map" line: frame
(park or roaming), tiles loaded / loading / failed, draw calls and triangles
in view, and the last error.

## Healing spots and bosses outside the park

Outside the park the whole game works on the real map (Dec 24). Settings: `REAL_PLACES` and
`PARK_EXCLUSIVE` in `js/data.js`; code: `js/places.js` (where the places go), drawn by
`js/scenes.js` (`makeSpring`) and used by `js/game.js` and `js/raids.js`.

**What's where**

| | In the park (park map) | Outside (real map) |
|---|---|---|
| Healing | the Constellation Carousel | **healing springs** about every 320 m (`REAL_PLACES.heal`), plus resting and the emergency revive |
| Group bosses | the five ritual platforms | **boss platforms** about every 650 m (`REAL_PLACES.raids`); every 3 x 3 block of squares (about 2 km) has all five lands' bosses |
| Landmarks for faction takeovers | ten, two per land | one about every 480 m (`js/takeovers-data.js`, docs/TAKEOVERS.md) |
| Land leaders | yes | no: leaders, their badges, Unis and outfit pieces are park-only (Jaden, Dec 24) |
| Mythicals, the five signature Legendaries (`PARK_EXCLUSIVE.unis`) | yes | no (not wild, not from chest eggs, can't breed there; trades still work; marked "Only at Epic") |
| Everything else (wild Unis, chests, eggs, events, challenges, auto battle, friends, trades, AR) | yes | yes; walking into a biome counts for "Visit all five lands" (`WORLD_MAP.biomeCountsAsVisit`) |

**How a place is chosen.** The world is cut into squares (`cellMetres`, one grid per kind, on
latitude/longitude so every phone uses the same squares). In each square `tryPoints` spots are drawn
in a fixed order from the square's seed (`SHARED_WORLD.seed`), each is read from the map data
(`WM.probeGeo`), and the first spot of the best tier wins:

0. in a park, near its footpath · 1. in a park · 2. on a footpath, away from traffic ·
3. open grass or woods well away from roads (not gardens) · 4. the pavement or verge beside a small street.

Never: in a building or water, on or near a road (`safe.roadMetres` etc., measured from the road's
middle), near a main road or railway, in an industrial yard, farm, school ground or cemetery
(`safe.never`), or near a map tile's edge. A square is only decided once all its spots' map tiles
have loaded, and the answer is kept on the phone, so places never move and everyone sees the same
ones. Squares with no safe spot simply have no place. The tap reach is generous
(`REAL_PLACES.reachMetres`, 45 m) so nobody has to cross a road; walking right up to a spring heals
without a tap. The first time places show each day, a short "stay aware" line appears
(`REAL_PLACES.stayAware`).

**Raid ids** look like `rit_w<land><square code>-<window>` (letters, a dash, digits), which fits the
published Firebase rules, so no rules change is needed.

**No map data?** If the map can't load for `fallback.afterSeconds`, a spring and a platform appear
12 m beside you (`REAL_PLACES.fallback`).

**To change things:** more springs = smaller `heal.cellMetres`; only parks = `heal.maxTier: 1`;
rename the spring = `heal.name`; add a park-only Uni = add its id to `PARK_EXCLUSIVE.unis` (its whole
evolution line counts). Typical walks measured on stand-in maps: nearest spring about 130-200 m,
nearest platform about 270 m, each land's nearest boss about 500-850 m. In open farmland with no
woods, parks or footpaths there may be no springs nearby; resting and the revive still work.

## "You've left the park" message
- It shows once, when your GPS goes from inside the park (closer than `GEO.parkRadiusMetres`, 700 m) to outside it. Opening or reloading the game away from the park shows nothing.
- The phone remembers which side you were last on. A fix vaguer than `GEO.maxAccuracyMetres`, or one inside the edge band (`TUNING.parkLeave.edgeMetres`, 100 m, or the fix's own accuracy if bigger), changes nothing, so GPS wobble at the edge can't repeat it.
- Tap to walk has its own start note instead. `TUNING.parkLeave.show: false` turns the message off. Code: `parkLeft()` in js/game.js.

## Known limits

- Needs a network connection the first time in each area (then a week offline).
- Roof shapes come from the footprint, not from OpenStreetMap roof tags.
- No street or place name labels yet.
- Tunnels are left out; bridges are drawn on top.
- Near the date line (180° longitude) tiles on the far side aren't placed.
- If OpenFreeMap is down, the map shows plain ground and everything else keeps
  working (biomes fall back to your faction's land).

## Tap to walk starts where you are

Tap to walk (dev tools, or a player on `PLAYER_PERKS.tapToWalk`) starts the explorer at the player's real
GPS spot, on the same map live GPS would show: the real map with its springs, boss platforms and Unis when
they're away from the park, the park map when they're at it. After that, taps move the explorer and GPS
doesn't. Setting: `TUNING.tapStart.atGps` (false: start where the explorer already is).

- **No location yet** (just opened, or an iPhone still asking): the explorer stays put, the game says it's
  finding them, and the first location moves them there ("Found you").
- **Location refused:** it starts where the explorer is (the park entrance on a new game) and says
  location is off.
- **Switching it off** ("📍 My GPS"): back on live GPS from the real spot.
- **Friends** who can see them see the explorer where they tapped to (docs/SOCIAL.md, While tapping to walk).
- **Reload with it on** (perk players keep it on): it starts at the GPS spot again once the phone finds it.
- **Dev "Go to <land>"** jumps into that land on the park map instead.
- **Walking:** the real map has no paths, so a tap anywhere there (streets, parks, buildings, water) is walked to in a straight line, as walking with GPS would. Inside the park's own square on the real map, and on the park map, the park's paths still decide where you can go (`walkable()` / `route()` in js/game.js).
