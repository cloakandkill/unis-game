# Unis 3D models

Every Uni, every evolution, the explorer and the five land chests have a real 3D model.

| what | made by | files |
| --- | --- | --- |
| **Unis and evolutions** (619) | `tools/unis/make_unis.py` from **`js/uni-shapes.js`** | `models/unis/<id>.glb` |
| the 151 classic first forms | `tools/blender/make_models.py` from `look` in `js/data.js` | `models/classic/<baseId>.glb` |
| 2D icons | `tools/unis/look.mjs --icons` | `icons/unis/<id>.webp`, `<id>-s.webp` (shiny): docs/ICONS.md |
| the five chests | `tools/blender/make_models.py` | `models/chest_<land>.glb` |
| the explorer and outfits | `tools/blender/make_outfits.py` and `tools/explorer/` | `models/explorer/` (docs/OUTFITS.md) |

`js/model-manifest.js` lists every file (written by the tools; don't edit it). If a file is
missing or fails to load, the game draws a simple stand-in, so nothing breaks.
The five land leaders' own figures are separate: `js/leader-figures.js`.

**Look at any Uni in the real game renderer:** open `viewer.html` next to the game, for
example `viewer.html?ids=howlpup,howlpup_3&clip=Walk&shiny=1`. Add `&fps=1` to see speed.
**Look at any outfit piece:** `outfits.html?wear=hat_santa` (docs/OUTFITS.md, "Check a new piece").

## Change how a Uni looks

1. Open `js/uni-shapes.js` and find the Uni by id. One entry is the whole design.
2. Change a word or a number.
3. Build just that Uni and its evolutions, and look at it:

```sh
python3 tools/unis/make_unis.py --lines howlpup --out /tmp/try      # a try-out, the game is untouched
xvfb-run -a node tools/unis/look.mjs --lines=howlpup --models=/tmp/try --views=0.4,1.6,3.1 --out=/tmp/howlpup.png
```

4. Happy with it? Build it for real, then redo its icons:

```sh
python3 tools/unis/make_unis.py --lines howlpup
xvfb-run -a node tools/unis/look.mjs --lines=howlpup --icons
```

Colours are **not** in this file: they are the Uni's `look` and `shiny` in `js/data.js`
(and `SHINY_PAINT` there, which gives fixed `#hex` colours a shiny version).
Changing a colour there needs no new model, only new icons.

One-time setup: Python 3 with `numpy` and `scikit-image`, Node, then
`npm install --prefix tools/unis` and `npm install --prefix tools/blender`.
Pictures on Linux also need `xvfb`. Blender is not needed for Unis.

Build everything: `python3 tools/unis/make_unis.py` (about 3 minutes on 4 cores), then
`xvfb-run -a node tools/unis/look.mjs --icons`. Other filters: `--only id,id_3`, `--land gloom`, `--stage 0`.

## Add a new Uni

1. Add it to `js/data.js` (docs/DESIGNER-GUIDE.md).
2. Add an entry with the same id to `js/uni-shapes.js`. Copying the closest one is the quickest start.
3. Give it `grow` with three lists, one for each evolution (leave it out for Unis that don't evolve).
4. Build it and its pictures as above, run `node tools/blender/test_runtime.mjs <id>`.

**The outline test:** cover the colours in your mind. If the outline alone could be another
Uni, change its `plan`, its proportions, or give it one big part nobody else has.

## What goes in an entry

```js
howlpup: { plan: "quad", skin: "fur",
  body: { head: [.44, .4, .4], leg: .36 },
  eyes: { style: "open", w: .12, iris: "#ffb02a" }, nose: "tri", mouth: "open+fangs",
  parts: ["ears:wolf*1.2", "tail:bushy", "ruff@body_c"], marks: ["belly", "socks@belly"],
  grow: [["claws"], ["ruff*1.3@body_c"], ["horns:crownlet@#e8e0d0", "aura@accent"]] },
```

**How to write a part:** `kind:type*size@colour@second colour`. Everything after the first word
is optional: `"horns:ram*1.3@#c8b8e8"`. Marks are written the same way.

**Colours:** `body_c`, `belly`, `accent`, `extra`, `eye` follow the Uni's look (and its shiny);
`#hex` stays fixed; `"body_c>accent:0.4"` mixes 40 % accent in.

### plan: the body

| plan | what it is | useful `body` numbers |
| --- | --- | --- |
| `quad` | four legs | `len r leg legr neck nang` (neck angle) `head snout foot legs hump` |
| `drake` | dragon on two legs | `h r neck lean leg arm head snout foot` |
| `biped` | little people and upright beasts | `head headShape h w leg arm hand foot pose stance shoulders hunch robe belly` |
| `bird` | bird | `r leg neck head lean owl toe` |
| `serpent` | coiled snake | `r coil rise turns heads hood arms` |
| `ghost` | floating sheet or wisp | `head body style hem arms` |
| `blob` | slime, cloud, puff | `r drips feet arms puddle flat lump` |
| `spider`, `bug` | eight legs / flying insect | `r abd legs reach knee` / `th abd up hover shell` |
| `octo`, `fish`, `mer` | octopus, fish, fish-tailed person | `arms reach` / `r tail hover finr` / `w h tail arm pose` |
| `tree` | trunk with roots | `w h shape roots arms face` |
| `block` | living objects | `size rnd shape legs arms wheels hover face taper` |
| `frog` | frog | `r head eyeb` (eye bulges) `legr foot` |

Every number has a default at the top of its plan in `tools/unis/plans.py` (the line starting
`o = O(u.rec, ...)`), so write only the ones you want to change. Sizes are in game units: a Uni is about 2 tall.

Other settings: `size` (height, normally 2.15), `maxWide` and `maxDeep` (how far it may stretch),
`skinCol`, `tailCol`, `mouthP` (mouth height), `earTip`.

### skin: what it feels like

`skin fur scales feather stone wood metal gloss pixel cloth leaf bone`. Any clothing colour can take
one too: `wear: { top: "accent cloth", shoes: "#3a3444 gloss" }` with `top bottom shoes sleeves gloves`.

### eyes, nose, mouth

- `eyes.style`: `cute open slit glow hollow pixel star button closed bead none`, with `w h yaw` (apart) `pitch` (up)
  `iris lid` (0 to 1) `tilt one` (a single eye) `brow lash`.
- `nose`: `button tri holes big pig long tengu`.
- `mouth`: `smile wide fangs frown stitched cat open grin o jagged`, plus teeth: `"open+fangs"`, `"grin+one"`.

### parts

- **ears** `cat wolf fox bat jackal horse goat cow tuft elf round mouse long floppy fin frill leaf feathercollar`
- **horns** `small imp crownlet dragon goat bull ram curl antler uni nose crystal bolt rhino cubes antlerneon`
- **wings** `bat dragon bone feather angel small fairy bug moth butterfly leaf luna fin crystal pixel brick pages`
- **tail** `bushy fluff fox cat lion cow rat devil dragon lizard croc club fluke flame bolt horse fan plume snake stub scorpion quill pig stinger cloudtail pixeltail brickfan featherfan` and `tails:x3` (that many fox tails)
- **hat** `wizard witch crown halo saturn sundisc viking helm spartan winged knight cap tophat flame sprout flower laurel cloud nightcap crest mohawk mushroom snakes crescent starcrown antenna feelers bulb propeller hood cowl nemes gnome lantern shellcrown` and more (`hat_...` in `special.py`)
- **hair** `slick bob mop spikyhair bun longhair beehive wild braids curls leafhair`
- **clothes and bits** `scarf cape collar:egypt bowtie gem:brow glasses:goggles beard:full armour mane ruff claws cheeks whiskers mask`
- **held** `hold:...` and `hold2:...` (other hand): the list is in `p_hold` in `tools/unis/props.py`
- **around it** `aura sparkles orbits runes snow bubbles notes coins wispflames stormbolts constellation windrings`

There are about 250 more special ones (a kart, a throne, a volcano, a nest with an owl).
List them all with `grep -o "def p_[a-z0-9]*" tools/unis/*.py`.

### marks

`belly bib stripes bands spots freckles patches socks gloves mask bandit muzzle face blaze eyepatch cap saddle half lower cracks rows checks eyering chestplate shirt apron sash starsdress halfface`

### grow: the evolutions

Each list says what that evolution **adds**; everything before it stays.

- Same kind of part again: it replaces the earlier one (`"horns:goat"` replaces `"horns:small"`).
- `"-hat"` takes a part off. `"+hat:crown"` adds a second one.
- A list entry can also be an object, `{ parts: [...], eyes: {...}, body: {...} }`, to change the face or body.

On its own, every evolution also gets longer limbs, a smaller head and a sterner look, and it is
bigger (`size` in EVOLUTIONS, `js/data.js`). Wings never dwarf the body: `wing_size()` in `parts.py`.

## Make a brand new part, mark or body

- **Part:** add `def p_mything(u, kind, s, col, col2):` to `tools/unis/growths.py` and write `"mything"` in an entry. `s` is the size, `col` the colours. `u` knows the body: `u.head_c` and `u.hr` (head middle and size), `u.chest`, `u.handL`, `u.back`. Short ones to copy: `p_jellycap`, `p_bunnyhat`.
- **Mark:** add a function to `tools/unis/marks.py` and its name to `MARKS`.
- **Body:** add a class of numbers and shapes to `tools/unis/plans.py`, copying the closest plan.
- **Movement:** `tools/unis/anim.py` makes `Idle Walk Attack Hit Happy` from the body's `gait`, so new Unis move by themselves.

The clay kit is `tools/unis/sculpt.py`: `ball`, `limb` and `cyl` melt together like clay; `m.mesh(...)` adds
a hard piece such as a crown.

## The surface look

`UNI_LOOK` at the top of `js/models.js` changes every Uni at once, with no rebuild: shadow and light
tints, how soft the steps are, dark creases, light edges, strength of fur and scale lines, outline thickness and tint.
`UNI_LOOK.fit` makes Unis with long tails or wide wings a little smaller on the battle and catch screens, so they never hide the other Uni.

## How the game uses the files

`js/models.js`:

* `uniModel(sp, { shiny })`, `playerModel(colour, look)`, `chestModel(land, L)` return a
  model at once. If the .glb is already cached it is used directly; otherwise the
  procedural model shows and is swapped for the file when it arrives. Files are
  fetched **lazily** the first time a model is needed (`preloadModels([...keys])`
  can warm the cache, e.g. for the player's party).
* Loaded meshes get the Uni surface shader (`uniMat()`: soft shading, fur, scales,
  feathers and so on drawn in the shader, light edges, dark creases) and an ink outline
  tinted with the Uni's own colour. Colours come from the palette slots, so shinies and
  colour edits in `data.js` need no new file. All the look numbers are in `UNI_LOOK`.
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

## Check your models

```sh
npm install --prefix tools/unis                    # once
node tools/check_models.mjs                        # every Uni, outfit piece, chest and icon, about half a minute
node tools/check_models.mjs howlpup howlpup_3      # just these
```

`PROBLEM` lines need fixing before a push: a part that is inside out (it would show up solid black), light and shadow
swapped, a color name that doesn't exist, a missing file. `look` lines are worth a look in `viewer.html`: a Uni that hangs
high above the ground or sinks deep into it. How strict it is, is in `LIMITS` at the top of the script. Outfit pieces: docs/OUTFITS.md, "Check a new piece".

What the builder already does by itself, so parts don't run into each other:

- **Things worn round the neck** (scarves, collars, bibs, manes) follow the real outline of the body, and skip arms, tails and coils.
- **Helmets** take the shape of the head (round, or a flat round box on coin bodies). The list is `HELMETS` in `tools/unis/parts.py`. Curls only show below the rim.
- **Moss, rocks and flowers** keep off the eyes, nose and mouth.
- **Things held in a low hand** (lantern, bucket, shovel, staff) end at the ground or stand beside the hand.
- **Clouds and tree roots** rest on the ground. How deep they go in is `SINK` in `tools/unis/make_unis.py`.
- **A fluffy tail** is left out when the Uni wears a cape.

Two big things on the same spot (a wide hat on a helmet, a jetpack under wings) are up to you: leave one out in that form's `grow` step.

## Size and speed

- A Uni is about 95 KB and 9,500 triangles, with one or two meshes and an outline. A phone only downloads the Unis it shows.
- Icons are about 10 KB each and load as they scroll into view.
- Heavier than 200 KB? Use fewer hard pieces, or a smaller number of repeated bits.
- Every file has a code after its name in the manifest (`?v=...`). It changes with the file, so phones never show an old model.

## Classic first forms and chests

The classics are the first, round designs. They are built from the Uni's `look` (body, ears, horns ... the PARTS LIST at the
top of `js/data.js`), so changing one is a word in `EVOLUTIONS.classic.forms` (docs/EVOLUTIONS.md):

```sh
python3 -m pip install bpy                                  # once: Blender as a Python module (Python 3.13)
python3 tools/blender/make_models.py --only howlpup         # one classic
node tools/blender/fit_classics.mjs                         # then measure it, so it stays shorter than the base Uni
python3 tools/blender/make_models.py --only chest_gloom --squash    # one chest
```

The dark outline is drawn a touch behind the model, so flat markings and small bits don't get a black smear around them.
How far behind is `INK_SINK` near the top of `js/models.js`: raise it if dark rings show around markings, lower it if outlines get thin.

This tool only makes classics, chests and the explorer; every other form is made by `tools/unis`.
`node tools/blender/test_runtime.mjs` checks that every model loads, recolours and moves.
