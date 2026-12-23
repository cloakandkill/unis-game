# Map themes

Your faction decides how the map is drawn, both the hand-made park map and the
real-world street map. The trainer, Unis, chests, landmarks and buildings
always stay 3D; a theme only changes the drawn ground, paths, roads, water,
land areas, labels and 2D decorations, and gently tints and outlines the 3D
models.

| faction | land | style id | look |
| --- | --- | --- | --- |
| Dragon Tamer | Isle of Berk | `dragon` | **Viking chart**: weathered parchment/hide, ink coastlines with ripple lines, a painted sea with wave strokes, sea-serpent and longship doodles, chart conifers and hills, rune stones, red dotted trails, a knotwork border and a carved compass |
| Monster | Dark Universe | `gloom` | **Gothic ink sketch**: dark sepia/charcoal paper, smudged ink washes, tide-mark stains, cross-hatched shadows, sketched dead trees, graves, spires, bats and crows, ink blots with drips (some crimson), murky water with sickly green strokes, dark slate buildings with hatched walls, fog and a dark vignette |
| Wizard | Wizarding World | `arcane` | **Living ink**: aged parchment with fold creases, fine double pen lines, engraved hatching around the lands, calligraphic labels on ribbon banners, engraved water lines, and a map that is alive: the ink draws itself in around you and fades to bare parchment farther away, and footprints appear behind you (and behind a few unseen walkers) and fade |
| Gamer | Super Nintendo World | `pixel` | **Platform overworld**: saturated checkered grass, chunky rounded paths with bold black outlines and white node markers, big coloured level nodes, round hills with highlights, bushes and flowers, wave pixels on bright water, toy-coloured blocks for buildings, puffy 3D clouds bobbing on the horizon, a chunky compass |
| World Hopper | Celestial Park | `hub` | **Star chart**: the classic look, unchanged |

The dev tools' **Map style (look only)** buttons switch the look live on both
maps. To see the real-world map in a style, use **World GPS** with a fixed
land (the real map is drawn at your real position in that land's style).

## Where things live

| file | what |
| --- | --- |
| `js/data.js` → `MAP_STYLES[id]` and its `theme: {...}` | **every setting you'd tune** (colours, strengths, sizes, fonts, light, fog, outline, vignette, compass, the street-map pattern strengths). Notes above the table list every field. |
| `js/data.js` → `WORLD_MAP.palette[id]` | the street map's colours per style (ground, land use, water, parks, roads, road edges, roofs, ink, trees) |
| `js/themes.js` | the painters and the shader additions (all the drawing code) |
| `js/game.js` → `buildMap()` | calls `paintParkMap()`; places the 3D trees and props as before |
| `js/scenes.js` → `WorldView` | applies the theme's sky, fog, lights, labels, overlays; `themeFrame()` every frame |
| `js/worldmap.js` | road widths, road edge, trail marks and the pattern id of each flat triangle (`pat`) come from the theme |
| `js/models.js` | `setInkColour()` (outline colour) and `setModelTint()` (prop/landmark tint) |

## How each part is made

**Park map.** One canvas (2000 × 2000, or 1000 × 1000 for `pixel: 2`) is
painted once whenever the style changes (`paintParkMap` in `js/themes.js`):

1. the ground between the lands (`theme.outside`) with the paper grain;
   style-specific washes, hatching, stipple, or the Viking sea and coast;
2. the lands: ink edges (dotted border, sketchy triple stroke, double pen
   line or a bold black outline), the land colours (`theme.land` mixed with
   each land's own colour by `tint`, or `theme.lands[id]`), texture inside the
   lands (washes, hatching, rhumb lines, stipple, checkers) and a soft inner
   shadow along their edges;
3. decorations between the lands, never on a walkway (`theme.decor` scales
   how many);
4. the walkways (`pathWidth`, `pathEdge`, red trail dashes, double pen lines,
   node markers ...);
5. land names written on the ground (`groundLabels`), compass roses and the
   border.

Celestial Park (`hub`, no `theme`) uses the original painter unchanged.

**Street map.** The street map is still built from vertex-coloured triangles
(`WORLD_MAP.palette`), and the theme adds, in the shader, two tiling textures
painted once per style in world space:

| texture | R | G | B |
| --- | --- | --- | --- |
| pattern (repeats every `world.scale` 3D units) | paper grain (0.5 = no change) | water strokes (waves, serpents, ripples, engraved lines, wave pixels) | park/wood marks (chart trees, cross-hatching, stipple and pen trees, checkers and bushes) |
| deco (repeats every `world.decoScale`) | ink sketches on plain ground (hills, runes, dead trees, graves, spires, blots, flourishes, grass tufts) | accent ink (red X marks, crimson blots, stars, flowers) | hatching on roads (`world.roadInk`) and walls (`world.bldInk`) |

Each flat triangle carries a pattern id (`pat`: 0 ground, 1 water, 2 green
areas, 3 road, 4 road edge, 5 trail marks), so water gets the water strokes,
parks get the park marks, and so on. Trail dashes or node dots
(`world.dots`) are extra triangles in the road mesh: no extra draw calls.

**3D models** stay as they are. The theme sets the light colours
(`theme.light`: this is what warms or cools everything), the ink outline
colour on Unis, the trainer and props (`theme.outline`; only while the map is
drawn, battles keep the default), a tint multiplied into park props and
landmarks (`theme.modelTint`; Unis and the explorer are never tinted), the
fog and the sky.

**Extras.** `vignette` and `compass` are a tiny overlay on the map screen (no
3D cost). `reveal` (arcane) fades the map to bare parchment beyond
`radius` 3D units from you with a wavy, moving edge. `footprints` (arcane) is
one instanced mesh of 96 prints. `clouds` (pixel) is one instanced mesh.

## Tuning a theme

All in `MAP_STYLES[id].theme` (`js/data.js`):

- Colours: `ink`, `accent`, `outside`, `land`, `lands`, `green`, `greenInk`,
  `water`, `waterInk`, and the street colours in `WORLD_MAP.palette[id]`.
- Busier or calmer: `decor` (0 = no decorations between lands, 1 = normal,
  2 = twice as many), `grain`, and on the street map `world.waterInk`,
  `world.greenInk`, `world.decoInk`, `world.accentInk` (0-1 each).
- Finer or bolder patterns on the street map: `world.scale` / `world.decoScale`
  (bigger = larger, sparser marks).
- Roads: `world.roadScale` (width), `world.casing` (ink edge in metres),
  `world.dots` (`{ every, size, colour, ring, kinds }`; `ring` makes round
  nodes, without it you get dashes; `kinds` lists road kinds such as `path`,
  `minor`, `primary`).
- Walkways on the park map: `pathWidth`, `pathEdge`, `path` (fill, on the
  style itself) and `wobble` (how shaky hand-drawn edges are).
- Mood: `light`, `fog` (`near`/`far` multiply the usual distances; smaller =
  foggier), `vignette`, `sky` (on the style itself).
- 3D: `outline`, `modelTint`.
- Arcane: `reveal.radius` (how far the ink is drawn; keep it above about 40 so
  Unis you can see are always on drawn map), `reveal.soft`, `reveal.paper`,
  `footprints.life` (seconds), `footprints.walkers`.
- Labels: `labelFont` (one of the fonts index.html loads: Fredoka, IM Fell
  English, Pirata One, Press Start 2P, Cinzel; start it with `italic ` for
  italic), `label: { fg, bg }`, `groundLabels`.

Keep it readable in sunlight: paths and roads should stay clearly lighter (or,
for `pixel`, outlined) against the ground, and the ground should stay a mid
tone so bright Unis and chests stand out.

## Adding a theme

1. Add a style to `MAP_STYLES` with a new id and a `theme` block. Set
   `theme.look` to the painter to reuse (`gloom`, `dragon`, `arcane` or
   `pixel`) and give it your own colours, fonts, light and strengths.
2. Add its street colours to `WORLD_MAP.palette` under the same id (copy one
   of the existing entries).
3. Point a land at it: the map style follows the player's faction, which is a
   land id, so a new land (`LANDS`) with the same id uses it automatically. The
   dev **Map style** buttons list every land.
4. A brand-new kind of look needs code in `js/themes.js`: a branch in
   `paintThemed()` (park), a case in `worldDraws()` (street textures), and
   optionally `drawCompass()`, `groundLabel()` and `drawBorder()`. Add the
   name to `LOOKS` at the top of the file.

## Performance

- Park map: painting takes about 0.4-1 s once per style change (measured on a
  laptop with a software canvas; the phone's GPU canvas is usually similar or
  faster). Nothing is painted per frame.
- Street map: two 1024 × 1024 textures (about 11 MB of video memory with
  mipmaps) painted in 10-70 ms per style change; two texture reads and a few
  mixes per pixel on the flat layers and buildings. No extra draw calls,
  except one for footprints (arcane) and one for clouds (pixel).
- Old textures, the footprint and cloud meshes and the big scratch canvases
  are freed when the style changes.
- If a phone struggles: `world.bldInk: 0` drops the wall hatching texture
  read, `decor: 0.5` paints less, and `TUNING.graphics.maxPixelRatio` is still
  the biggest lever.

## Checking a look without a phone

The previews in the change that added these themes were rendered with a small
software renderer and a synthetic street fixture (not in the repo). In a
browser, the dev tools' Map style buttons are the quickest check.
