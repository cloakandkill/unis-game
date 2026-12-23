# Unis 3D models

Every Uni, the player explorer and the five land chests have a real 3D model
in `models/*.glb`. They are **generated** from the game data by a Blender
script, so a new Uni added to `js/data.js` gets a model by re-running it.
If a file is missing or fails to load, the game falls back to the old
procedural model built in `js/models.js`, so nothing ever breaks.

| file | what |
| --- | --- |
| `tools/blender/make_models.py` | the generator (Blender as a Python module) |
| `tools/blender/dump_data.mjs` | reads `js/data.js` and prints the species/land data as JSON for the generator |
| `tools/blender/check_glb.mjs` | parses .glb files with three.js' GLTFLoader and prints size, triangles, clips |
| `tools/blender/test_runtime.mjs` | loads every model through `js/models.js` the way the game does (recolour, outline, clips) |
| `models/<id>.glb` | one per Uni (`<id>` = species id), `player.glb`, `chest_<land>.glb` |
| `tools/blender/make_outfits.py` | the explorer: `player.glb` (body + default outfit) and every outfit piece in `models/outfit/` — see docs/OUTFITS.md |
| `js/model-manifest.js` | generated list: key -> file + clip names (the game reads this) |

## Regenerating

You need Blender's Python module (`pip install bpy`, Python 3.13 for bpy 5.x)
or a Blender install, plus Node (to read `data.js`).

```sh
python3 tools/blender/make_models.py                      # everything (151 Unis + 453 evolved forms + player + 5 chests, ~4 min)
python3 tools/blender/make_models.py --base               # without the evolved forms (151 Unis + player + chests)
python3 tools/blender/make_models.py --evolved            # only the 453 evolved forms
python3 tools/blender/make_models.py --lines vamplet,emberwing   # those Unis and their evolved forms
python3 tools/blender/make_models.py --only vamplet,player  # just some
python3 tools/blender/make_models.py --starters           # 15 starters + player + chests
python3 tools/blender/make_models.py --only vamplet --previews /tmp/previews   # also render PNGs
# or inside Blender:
blender -b -P tools/blender/make_models.py -- --only vamplet
node tools/blender/check_glb.mjs models/*.glb
node tools/blender/test_runtime.mjs
```

Previews are rendered with EEVEE using a toon ramp + ink outline that mimics the
game's `MeshToonMaterial` (`--views 1-4`: three-quarter, back, front, side; ~10 s per view with software EEVEE). On a
headless Linux box EEVEE needs `libegl1` + Mesa (`apt install libegl1 libgl1-mesa-dri`).

`--only` keeps the other entries already in `js/model-manifest.js`.

### How the generator turns data into a model

Everything is built in three.js space (y up, facing +z, feet at y = 0) with the
same proportions as the procedural models, from the Uni's `look`:

* **body** (`round | egg | blob | square | tall`): a smooth cube-sphere (rounded
  box for `square`) with a flatter bottom and a slight pear shape.
* **decals** hug the body: eyes (`normal` glossy chibi eyes with highlights,
  `sleepy`, `pixel`, `star`, `glow`, `one`), cheeks, mouth (`smile fang grin cat o`;
  `beak` is a little cone), belly, and the patterns `spots stars scales stitches`.
  `stripes pixels bandages` are painted per vertex.
* **ears / horns / wings / tail / top / extras**: lofts, swept tubes and "pillow"
  shapes (soft inflated outlines) for every part in the PARTS LIST of `data.js`.
* **colours**: each vertex stores a palette *slot* (`_slot` attribute). The slot
  table (`unis_slots` in the mesh extras) says which colour of the look it uses,
  e.g. `["accent", -0.2, null]` = accent darkened by 20 %. The game rebuilds the
  vertex colours from `data.js` at load time, so shinies (and colour edits in
  `data.js`) need no new file. Glowing parts (glow eyes, flames, halos) are a
  second mesh with `unis_glow: true` and render unlit.
* **rig**: `root > move > body > (eye.L/R, ear.L/R, arm.L/R, wing.L/R, tail, top)`
  and `move > foot.L/R`. Each part is bound to one bone. All bones point up with
  no roll, so a bone's local axes are the model's axes.
* **clips** (30 fps, linear keys): Uni `Idle` (breathe + blink, loops), `Walk`
  (hop cycle), `Attack` (wind-up + lunge), `Hit` (recoil), `Happy` (jumps);
  player `Idle`, `Walk`, `Throw`; chest `Idle`, `Open` (lid swings open).

To change how a part looks, edit its block in `build_uni()` (search for the part
name, e.g. `topk == 'wizard'`). New part names in `data.js` simply produce nothing
until a block is added for them.

### Evolved forms and compressed files

Every evolved form (`<baseId>_1/_2/_3`, made from EVOLUTIONS in `data.js`) gets
its own file, built by the same generator from the form's `look`. A form's look
is the base look plus `stage` (1-3), `size`, `brows` and a few extra parts
(`claws`, `dorsal`, `armor`, `aura`, plus bigger/new horns, wings, tails,
patterns): see docs/EVOLUTIONS.md for the rules. In the generator, `stage`
makes the body taller, the eyes a little smaller, the feet and arms bigger, and
scales ears/horns/wings/tails up about where they attach (`grow_since`); `size`
scales the whole model, capped at `MAX_EVOLVED_H` (3.6) so the battle camera
still frames the tallest forms.

### Mythicals (look.mythic)

The five mythical Unis (MYTHICALS in `data.js`, docs/MYTHICALS.md) use a mythic mode of the same generator. It gives them:

- grown-up proportions, as at evolution stage 2
- bigger wings (×1.4), horns, ears, tails and hats
- grand five-feather wings
- a glowing nimbus behind the head and a chest sigil
- these extra parts: `crescent`, `starcrown`, `plume`, `crystals`, `starmane`, `storm` and `runes`

All mythicals are made `MYTHIC_H` (2.65) tall. The game makes them bigger per view with `RARITY.mythical.scale`. Build them with `--squash`, for example:

```sh
python3 tools/blender/make_models.py --only nyxmoor,tempestrix,pyrelume,bitnova,astraeon --squash
```

All Uni, chest and landmark files are **compressed** by `tools/blender/squash_glb.mjs`
(meshopt + quantized positions/normals): ~55-65 KB a Uni instead of ~200-250 KB
(the 162 base Unis, mythicals and chests went from 34 MB to 9 MB with the landmarks,
so a new player downloads about a quarter as much). `js/models.js` and
`js/landmarks.js` give GLTFLoader a `MeshoptDecoder`, so compressed and plain files
both load. `models/player.glb` and `models/outfit/` are kept plain. After you
regenerate a model, compress it again (the tool skips files that are already
compressed): `node tools/blender/squash_glb.mjs models/<id>.glb`. Check with
`node tools/blender/test_runtime.mjs` and `node tools/blender/test_landmarks.mjs`. It needs the glTF-Transform tools once:

```sh
npm install --prefix tools/blender          # @gltf-transform/* + meshoptimizer
python3 tools/blender/make_models.py --squash   # compress the base Unis and chests as they're written
```

Without them the generator still writes plain files (and says so). For a
faster full rebuild, run several processes on parts of the list with
`--only ... --no-manifest --entries-out part1.json`, then
`--merge-entries part1.json,part2.json` writes the manifest. Previews with
`--preview-height 2.9` use one camera for every model, so a line's growth shows.

## How the game uses the files

`js/models.js`:

* `uniModel(sp, { shiny })`, `playerModel(colour, look)`, `chestModel(land, L)` return a
  model at once. If the .glb is already cached it is used directly; otherwise the
  procedural model shows and is swapped for the file when it arrives. Files are
  fetched **lazily** the first time a model is needed (`preloadModels([...keys])`
  can warm the cache, e.g. for the player's party).
* Loaded meshes get the game's toon material and the ink outline (skinned outline
  meshes share the skeleton), and are recoloured from the palette slots.
* `playAnim(model, 'Walk')` loops a clip; `playAnim(model, 'Attack', { once: true })`
  plays once and returns to `Idle`. A shared ticker updates every mixer that is in a
  scene, so views need no per-frame code. The game's main loop drives it
  (`tickAnims(dt)` from `game.js`), which keeps clips playing inside an AR+ session.
* Freeing memory: when a model leaves for good (a wild Uni despawns, a battle
  ends, the map is rebuilt) the views call `disposeTree(root)`. It frees that
  model's own geometry, materials and textures and skips anything marked
  `userData.keep` (loaded .glb geometry, recoloured palettes, shared textures,
  outline materials), so shared data is never thrown away. If you add a shared
  resource, mark it with `userData.keep = true`. `hasAnims(model)` tells whether the file
  version is showing. The world view plays Idle/Walk for the player, buddy and wild
  Unis; the battle view plays Attack on lunges and Hit on hits.

## Using a hand-made model instead

Make the model in Blender (or any tool that exports glTF 2.0 binary) and either

* put `model: "models/my-vamplet.glb"` on the Uni in `data.js`, or
* add it to `MODEL_FILES` in `js/models.js` (`{ player: "models/me.glb", chest_gloom: "models/coffin.glb" }`).

Both win over the generated file. Requirements:

* **Scale / origin**: about 2 units tall for a Uni (the generated ones are 2.0-2.6
  including ears/hats), player about 2.6, chest about 1.6. Origin at the feet
  (y = 0), centred on x/z.
* **Facing**: the front looks down **+Z** in glTF (in Blender: the front faces **-Y**,
  which is Blender's *Front* view; the exporter's "+Y Up" option does the rest).
* **Animations** (Actions, exported with *Animation mode: Actions*): `Idle` and
  `Walk` (looping), `Attack`, `Hit`, `Happy` for Unis (played once); `Idle`, `Walk`
  for the player; `Idle`, `Open` for chests. Missing clips are simply skipped.
* **Materials**: anything works; the game swaps in its toon material keeping the
  base colour / texture / vertex colours. Without `_slot` data a shiny is shown
  with a hue-shifted material colour. To get exact shiny palettes, add a float
  point attribute `_slot` (export with *Include > Attributes*) and a custom
  property `unis_slots` (JSON list of `[source, shade, fallback]`) on the mesh
  object (export with *Include > Custom Properties*).
* An object with custom property `unis_glow = true` renders unlit (for glowing bits).

## File size tips (target < 300 KB, ~3-6k triangles)

* Generated files are 127-285 KB (average ~205 KB) at 2.5-6.9k triangles
  (average ~4.5k). All 157 together are ~32 MB on disk, but a phone only
  downloads the ones it actually shows. Most of the size is
  vertex data (position, normal, weights): fewer vertices is the main lever.
  In the generator: `RES` (body/feet/arm subdivision), `segs`/`rings` on decals,
  and `step` on pillow shapes.
* Smooth shading shares vertices; flat-shaded faces, UV seams and hard edges split
  them and grow the file.
* Use one or two meshes per model (one draw call each, plus the outline).
* Bake animations with linear keys every 2-4 frames and let the exporter drop
  constant channels (*Optimize Animation Size*). Cubic (Bezier) keys triple the
  animation data.
* Files are meshopt-compressed (see above); the page already has the decoder.
* Textures: avoid them for creatures (vertex colours are free); if you must, use a
  small (256-512 px) WebP/PNG atlas.
