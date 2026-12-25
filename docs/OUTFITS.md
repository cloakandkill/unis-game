# Explorer customization, outfits & challenges

Players can change their explorer's **skin tone, eye colour, hair style and
hair colour**, and wear one item in each clothing **slot**:

| slot | can be empty | examples |
| --- | --- | --- |
| `hair` | no | Tousled, Bob, Long, Ponytail, Buzz cut, Curls, Spikes, Top bun, Braids |
| `hat` | yes | Explorer cap, Beanie, Wizard hat, Top hat, Horned helmet, Crown, Halo… |
| `face` | yes | Round glasses, Night shades, Star shades, Pixel shades, Monocle, Eye patch, Star stickers |
| `top` | no | Explorer jacket, Hoodie, T-shirt, Sweater, Puffer, Wizard robe, Viking tunic, Tailcoat, Toga, Pixel tee |
| `bottoms` | no | Trousers, Shorts, Skirt, Striped stockings, Fur-wrapped trousers |
| `shoes` | no | Boots, Sneakers, Sandals, Fur boots, Curly-toe shoes, Block kicks |
| `back` | yes | Explorer pack, Capes, Feather / dragon / bat wings, Shield, Jetpack, Broom |
| `neck` | yes | Scarves, Bow tie, Amulets, Fur mantle |

Items unlock three ways: **from the start**, as the reward of a **challenge**
(walk 5 km, catch 10 Fire-type Unis, catch 60 different Unis in a land…), or as a
**rare find in a land's chests** (each land has its own themed set). The
explorer jacket and cap are in the player's faction colour.

Where it shows: the 3D explorer on the map, the customize screen's rotating 3D
preview, the name chip (top left), the Menu, unlock pop-ups and friends' cards
(a small drawn portrait).

How to open it: **tap your name chip** (holding it still opens the developer
tools), or **Menu → Customize explorer**.

Everything is data in **`js/data.js`** (the `OUTFITS` and `CHALLENGES`
tables at the end). The code is in `js/outfits.js`; the 3D pieces are made
by `tools/blender/make_outfits.py`.

---

## Add an item (new colours of an existing shape) — data only

Copy a line in `OUTFITS.items` and change it:

```js
{ id: "hat_frost", name: "Frost beanie", slot: "hat", part: "hat_beanie", rarity: "rare",
  unlock: { chest: "hub", weight: 2 }, desc: "Cold to the touch.",
  colours: { main: "#bfe8ff", trim: "#ffffff", detail: "#7fc8ff" },
  variants: [{ name: "Night", main: "#1d2a5a", trim: "#8ab4f8", detail: "#ffffff" }] },
```

* `id` is saved in players' saves: never rename or reuse one.
* `part` is the 3D shape (any key of `OUTFITS.parts`). Several items can share a
  part with different colours — no new model needed.
* `colours`: `main`, `trim`, `detail` (what each colours depends on the part:
  e.g. a beanie's cuff is `trim` and its pompom is `detail`). `"faction"` means
  the player's faction colour. Hair items only use `detail` (ties/beads); the
  hair itself uses the player's hair colour.
* `variants`: extra colour sets the player can switch between once they own the
  item (shown as colour dots under the item).
* `rarity`: `common uncommon rare epic legendary` (colours from `RARITY`).
* `unlock`:
  * `"start"` — everyone owns it.
  * `{ challenge: "walk_5" }` — reward of that challenge (see below).
  * `{ chest: "gloom", weight: 3 }` — rare find in that land's chests
    (`"any"` = every land). `weight` is relative to the other finds of the same land.
  * `{ faction: "gloom", rank: 4 }` — unlocked by that faction's players at that rank;
  * `{ ranked: "gold" }`, `{ rankedWins: 25 }`, `{ ladder: 1 }` — earned in ranked battles: reaching a rank, winning that many, finishing a week first (docs/RANKED.md);
    `{ champion: "gloom" }` — for players of the week's best faction (docs/FACTIONS.md).

Reload the page — done. A new item shows a drawn icon until you render icons
(`--icons`, below).

## Add a challenge — data only

Add a line to `CHALLENGES`, then point one or more items at it with
`unlock: { challenge: "<id>" }`:

```js
{ id: "catch_wind_10", name: "Breezy", desc: "Catch 10 Wind-type Unis.", stat: "caughtType:wind", goal: 10 },
```

`stat` can be (`dex`, `dexLand`, `caughtType` and `caughtRarity` count base Unis only; evolved forms caught in the wild or evolved don't change them):

| stat | counts |
| --- | --- |
| `caught` | Unis caught |
| `km` | km walked (GPS, and scaled tap-walking) |
| `hatched` / `bred` | eggs hatched / bred |
| `shinies` | shiny Unis caught or hatched |
| `wins` | battles won (the wild Uni fainted) |
| `battles` | battles started |
| `chests` | chests opened |
| `dex` | different Unis; every form is its own Uni (`UNI_COUNTS` in `js/data.js`) |
| `level` | the level of your best Uni |
| `lands` | lands visited (out of 5) |
| `caughtType:<type>` | Unis of that type caught (e.g. `caughtType:fire`) |
| `caughtRarity:<rarity>` | Unis of that rarity caught |
| `caughtLand:<land>` | Unis of that land caught |
| `dexLand:<land>` | different Unis of that land, every form counted; `goal: "all"` means every form in the land (about 155) |
| `chestsLand:<land>` | chests of that land opened |
| `evolved` | evolutions done (see docs/EVOLUTIONS.md) |
| `finalForms` | Unis raised to a final form |

Challenges are checked every time the game saves, so progress made before a
challenge existed counts straight away. The player claims the pieces of a finished
challenge in Customize > Challenges (docs/REWARDS.md). A challenge with no reward
item still shows (and toasts when done).

## Chest finds — data only

`OUTFITS.chestFindChance` (default 0.05) is the chance that a chest also holds
a locked outfit piece of its land; `OUTFITS.chestPity` (default 45) guarantees
one after that many chests in a row without a find. When a land's pieces are
all owned its chests stop rolling for them.

## Add a new shape (a new part) — data + generator

1. Add it to `OUTFITS.parts` in `js/data.js`: `hat_cowboy: { slot: "hat", hair: "cap" }`.
   For hats, `hair` says what the hair does under it: `"cap"` (trimmed under
   the hat), `"keep"` (all hair shows: crowns, halos, headphones) or
   `"hide"` (hoods).
2. Add a function with the same name in the file for its kind. Copy the closest one and change the numbers:

   | What | File | See |
   |---|---|---|
   | hairstyles | `tools/explorer/hair.py` | "Add a hairstyle" below |
   | eyes, brows, mouths, marks, beards | `tools/explorer/face.py` | "Faces" below |
   | glasses, masks, shoes, trousers and anything soft | `tools/explorer/pieces.py` | the list of tools at the top of the file |
   | hats, coats, capes, wings, things on the back | `tools/blender/make_outfits.py` | copy a similar one, e.g. `hat_tophat` |

   All of them build in the same space: y up, facing +z, feet at y = 0, the middle of the head at `HC`.
   Colors are `main`, `trim` and `detail` (each item picks its own in `js/data.js`), or a fixed `#hex`.
   Every shape hangs on a bone: `head`, `spine`, `hips`, `arm.L/R`, `leg.L/R`,
   `back` (sways when walking: capes, wings) or `prop` (spins: propellers).
   Patterns: `paint=[('trim', fn)]` in `pieces.py` and `P.add_split(...)` in `make_outfits.py` cut a clean border
   between two colors (stripes, checks), however large the triangles are.
3. Add items that use it, build it and take its picture ("Regenerating the 3D models"), then "Check a new piece".

New parts appear in the game automatically: the generator writes
`models/explorer/<part>.glb` and lists it in `js/outfit-manifest.js`.

### Add a hairstyle

A hairstyle is a pile of soft shapes that melt into one skin. Open `tools/explorer/hair.py`, copy the closest one and
give it a new name:

```python
@style
def hair_bob(P):
    h = Hair(P)
    h.cap(line(), .05)                                        # hair lying on the head, down to the hairline
    for a in range(60, 301, 20): h.hang(FRONT + D(a), 1.5)    # long locks round the back, down to height 1.5
    h.on([(.4, FRONT, .06), (1.1, FRONT, .1)], .1)            # one lock combed over the forehead
    h.tie(center, axis, .1)                                   # an elastic: it grows until it lies on top of the hair
    return h.tips(1.4)                                        # below this height the second hair color starts
```

All the tools (`cap`, `on`, `hang`, `lock`, `ball`, `braid`, `fade`, `tie`, `bead`) and the two angles are explained at
the top of `tools/explorer/hairkit.py`. `onto(place)` gives the spot on top of the hair, for stars and clips that must not sink in.

Then in `js/data.js`:

- the part: `hair_bob: { slot: "hair" }` in `OUTFITS.parts`
- the item: `{ id: "hair_bob", name: "Bob", slot: "hair", group: "long", part: "hair_bob", rarity: "common", unlock: "start", desc: "..." }`.
  `group` is the row of buttons above the tiles (`short`, `curls`, `long`, `up`, `wild`). With an elastic or beads add
  `colours: { detail: "#ffd84a" }, variants: HAIR_TIES` so players can pick its color.
- the 2D drawing: "Drawn player icons" below.

### Faces

`tools/explorer/face.py`: eyes, brows, mouths, marks and beards, one short function each. They are drawn flat, looking
straight at the face, and laid on the skin by the tool. `f.stroke(points, width, color)` is a line with a changing
width, `f.fill(outline, color)` a filled shape. Eye colors use `'eyes'`, brows and beards `'hair'`, so they follow what
the player picked. They cost nothing and are never locked: `unlock: "start"`.

## Check a new piece

Three steps, a few minutes in all. Do both before a new piece goes live.

**1. Look at it.** Open `outfits.html` next to the game (it works on a phone too):

| Address | Shows |
|---|---|
| `outfits.html?wear=hat_santa` | one piece on the everyday outfit. Use the item's `id`, or the part's name |
| `outfits.html?wear=hat_santa&many=1` | the piece on 12 different outfits, hair styles and skin tones. **More outfits** shows the next 12 |
| `outfits.html?wear=hat_santa:1,neck_scarf` | several pieces. `:1` is the first other color |

Every slot has a menu, **Other color** goes through the colors, the move menu makes the explorer walk or throw, and
**See front / side / back** and **Turn** turn it (or drag; pinch or scroll to zoom). The address changes with what you see, so you can send it to someone.
What to look for: black or bright pink spots, hair or trousers poking through, gaps, parts that float, and anything
that only shows from behind or while walking. The page's own settings are in `PAGE` at the top of `outfits.html`.

**2. Let the game look it over.** This wears the piece in the game's own code, from four sides, in every color, standing and
walking, and also puts it on, saves it, reopens the save and sends it to a friend:

```sh
npm install --prefix tools/explorer                                  # once; Linux also needs xvfb
xvfb-run -a node tools/explorer/look.mjs hat_santa                   # one piece, or a whole slot: hat, hair, back ...
xvfb-run -a node tools/explorer/look.mjs --part 1/4 --pictures /tmp/pieces   # everything in four parts, with picture sheets
```

| It says | Do this |
|---|---|
| `hidden` | the piece is buried in the head, the body or the hair: move it out |
| `same` | two of its colors look alike in the game: the colored bit is hidden or too small |
| `dark` | nearly black although its colors aren't: a wrong material or an inside-out shape |
| `walking` | it sinks into the body while walking: hang it on another bone |
| `not worn`, `not saved`, `not sent` | the `slot` or `part` on its line in `js/data.js` is wrong |
| `no way` | nobody can get it: its `unlock` names a challenge, leader or land that doesn't exist |

**3. Run the model check.**

```sh
npm install --prefix tools/unis            # once
node tools/check_models.mjs hat_santa      # one piece (or several names)
node tools/check_models.mjs                # every outfit piece and every Uni, about half a minute
```

It finds what is easy to miss by eye. A line that starts with `PROBLEM` needs fixing, `look` is worth a look:

| It says | Do this |
|---|---|
| `parts are inside out and would look black` | the corners of that shape run the wrong way round. If you wrote the faces yourself, or mirrored a shape for the other side, turn them: `[tuple(reversed(f)) for f in faces]`. `pillow`, `sweep`, `lathe` and `strap` already come out right |
| `unknown colour` | a typo in a color name. Parts use `main`, `trim`, `detail`, `skin`, `hair` |
| `has no model yet` | run the generator for it (below) |
| `the file changed but its address did not` | phones could keep the old model: run the generator for it again |
| `no picture yet` | take its picture: `tools/explorer/icons.mjs` (below) |
| `boots this tall need covers` | add the `covers` word it prints (see Layers below) |

## Layers: how pieces fit over each other

Any hat goes with any hair, any coat with any trousers. The game keeps them from poking through each other;
a new part only needs a few words on its line in `OUTFITS.parts` (`js/data.js`, or `HOLIDAY_PARTS` in
`js/holidays-data.js`). Leave a word out and nothing special happens.

| On the part | Means | Example |
|---|---|---|
| `covers: { above: .79 }` on a **top** or cape | from this height up it hides the trousers or skirt. Use the height of its hem | `top_jacket`, long coats about `.36` |
| `covers: { below: .36 }` on **shoes** | trousers are tucked in below this height: the top edge of the boot | `shoes_boots` |
| `covers: { above: 2.4 }` on a **hat** | curls, spikes and buns that reach higher are left out. Hats with `hair: "cap"` already use 2.2 | `hat_party`, `hat_mushroom` |
| `covers: { hair: 1.74 }` on a **high collar** | long hair below this height is inside the collar and left out. Under a hood the collar itself folds away | `neck_highcollar` |
| `hairLies: .56` on a flat **cape** | long hair falls over it, this far back | `back_cape` |
| `floats: true` on a **back** piece | it isn't held by anything (a portal, a rainbow), so behind a big hat all of it moves back. Other back pieces lean back from the hips up | `back_portal` |

Heights are in the model's own units: feet 0, belt about .8, shoulders 1.5, middle of the head 2, top of the head 2.6.
How far a hat sticks out behind the head is measured by the generator (`reach` in `js/outfit-manifest.js`), so there is
nothing to fill in. The fine tuning (how far cloth is pulled in, how close hair lies, how far a banner may lean) is in
one line each at the top of `js/wear.js`: `TUCK`, `CAP_ABOVE`, `LONG_HAIR`, `BEHIND_HAT`, `UNDER_HOOD`.

Straps, cords and glasses arms: use `strap(P, points, thickness, colour)` in `make_outfits.py`. It follows the head, so
the band never sinks into the skin.

## Land sets (themed full sets)

Each land has a six-piece set, listed in `OUTFITS.sets` and marked on its items with `set: "<id>"`. The Customize screen shows "✨ Part of the Starfarer set (Celestial Park): 3 of 6" on each piece.

| Set | Land | Pieces (new shapes in bold) | How each is earned |
|---|---|---|---|
| Starfarer | Celestial Park | **Star tiara**, Comet pendant, Starfarer coat, Nebula trousers, Moonwalk slippers, **Little planet** (back) | tiara, coat, trousers: Celestial Park chests · pendant: catch 12 kinds of Uni there · slippers: open 8 chests there · planet: a chance after each fight with Commodore Comet |
| Nightwatch | Dark Universe | Nightwatch cap, **Count's high collar**, Stitched hoodie, Patchwork trousers, Graveyard boots, **Will-o'-wisp lantern** (back) | cap, hoodie, trousers: Dark Universe chests · collar: a chance after each fight with Count Dracula · boots: open 8 chests there · lantern: catch 12 kinds there |
| Arcade hero | Super Nintendo World | Respawn beanie, Power-up shades, Arcade hero tee, Speedrun shorts, Double-jump sneakers, **Pixel blade** (back) | beanie, tee, shorts: its chests · shades: catch 12 kinds there · sneakers: open 8 chests there · blade: a chance after each fight with King Brows |
| Spellwright | Wizarding World | Spellwright hat, Rune lens, Spellwright robe, Ink-stained trousers, Silent-step shoes, **Floating spellbook** (back) | hat, robe, trousers: its chests · lens: catch 12 kinds there · shoes: open 8 chests there · spellbook: a chance after each fight with Archmage Odile |
| Dragonrider | Isle of Berk | **Dragon hood**, Ember mantle, Rider's tunic, Saddle trousers, Stirrup boots, Rider's cloak | tunic, trousers, cloak: its chests · mantle: catch 12 kinds there · boots: open 8 chests there · hood: a chance after each fight with Jarl Sigrun |

The two challenges per land are `set_<land>_chests` (stat `chestsLand:<land>`) and `set_<land>_dex` (stat `dexLand:<land>`) in `CHALLENGES`. A set piece with `unlock: { leader }` joins that leader's own outfit pieces: one unowned piece can drop after each fight with them (see `LEADERS` in data.js).

**Add a piece to a set:** add an item with `set: "<set id>"` (any slot, any unlock). **Add a new set:** add an entry to `OUTFITS.sets` (`{ name, land }`), then items that name it. New shapes for sets live with the other parts in `tools/blender/make_outfits.py` (search "LAND SETS"); build them with `python3 tools/blender/make_outfits.py --only <part ids>` and thumbnails with `--icons-only --only <item ids>`. Pictures of every set: `python3 tools/blender/make_outfits.py --no-models --previews <folder> --looks set_hub,set_gloom,set_pixel,set_arcane,set_dragon` (the sample looks are in `SAMPLE_LOOKS`).

Saves are untouched: new items start locked, nothing owned is removed, and a look still has the same fields.

## Classic monsters (Dark Universe)

Eight monster outfits for Dark Universe, our own designs from the public-domain novels and folklore (not from films or comics). Item ids start with `mon_<set>_`, each names its set (`OUTFITS.sets`, land `gloom`), and pieces mix with everything else. All are earned in Dark Universe: its chests, Count Dracula (leader `vesper`), and the `mon_*` challenges. The rarest pieces make the strongest looks.

| Outfit | Pieces (new shapes in bold) | How each is earned |
|---|---|---|
| The Count | **High-collared cape** (legendary), evening coat (epic), medallion, evening trousers, polished shoes | cape: a chance after each fight with Count Dracula · coat, trousers, shoes: Dark Universe chests · medallion: catch 15 different Unis from Dark Universe |
| Monster hunter | **Wide hat**, **long coat** (epic), **crossbow and stakes** (epic), riding trousers, tall boots | hat, trousers, boots: chests · coat: open 15 chests in Dark Universe · crossbow: catch 25 Shadow-type Unis |
| Stitched creature | **Patched greatcoat** (epic), **stitches** (face), ragged trousers, heavy boots | coat, trousers, boots: chests · stitches: catch 20 different Unis from Dark Universe. Pair with long dark hair, as in the book |
| The bride | **Tattered wedding gown** with bandaged arms (legendary), **torn veil** with a flower crown (epic), slippers | gown: open 25 chests in Dark Universe · veil, slippers: chests |
| Opera ghost | **Opera mask** (legendary, our own design: a midnight domino edged in gold, not the stage musical's white half mask), **opera cloak** lined in red (epic), tailcoat, opera hat, white tie, evening trousers, patent shoes | mask: catch 40 Unis in Dark Universe · everything else: chests (cloak is the rarest) |
| Lab assistant | **Mad science goggles** (legendary: mismatched glowing lenses you can see the eyes through, brass rims, dials, a flip-out loupe), **lab coat and apron** (epic), **spark jar** (rare), workshop trousers, workshop boots | goggles: evolve Unis 15 times · coat: hatch 5 eggs · jar, trousers, boots: chests |
| Werewolf | **Wolf snout** with fangs (legendary), **torn shirt** with furry arms and clawed hands (epic), **bushy tail** (epic), **wolf ears**, **wolf paws**, torn trousers | snout: walk 30 km · shirt: win 40 battles · tail, ears, paws, trousers: chests |
| Swamp monster | **Bog crown** of moss, reeds and a lily pad (legendary), **mossy body** (epic), **gills** (face), **webbed feet**, muddy trousers | crown: catch 30 Water-type Unis · body: open 35 chests in Dark Universe · gills, feet, trousers: chests. Our own creature, not a comic or film one |

The shapes are in `tools/blender/make_outfits.py` under "CLASSIC MONSTERS"; sample looks `mon_count`, `mon_hunter`, `mon_creature`, `mon_bride`, `mon_phantom`, `mon_assistant`, `mon_werewolf`, `mon_swamp` render with `--previews` (`0-all-outfits.png` is the overview). Pictures: `/mnt/project-files/epic-screens/dark-universe-outfits/`. The Nightwatch set and everything players own are unchanged.

### Long garments and see-through cloth (for new shapes)

- **Long coats, robes, gowns and cloaks** pass `skirt=<height>` to `torso()` (or call `skirt_bones(verts)` for any extra piece on the skirt). Below that height the cloth partly follows the leg on its side, so the hem swings with each step instead of the legs poking through the front. `.7` in `skirt_bones` is how far the hem follows the leg; lower it for a stiffer coat.
- **See-through cloth** (the veil, goggle lenses, the spark jar's glass): `P.add(..., glow='sheer')`. The game draws it at 62% opacity from both sides with no outline (`js/models.js`, look for `sheer`). Give a sheer shape a thin solid edge, as the veil's lace, so it still reads from far away.
- **Two-sided capes:** colour the lining by the side of the cloth before it is bent (`c.z + k * c.x * c.x < 0` for `bend_x(v, k)`), so the outside stays one colour from behind.
- Tiny raised details vanish inside the ink outline: make them at least about 0.05 wide (see the gills).

## Add a slot

1. Add it to `OUTFITS.slots` (`{ id: "hand", label: "Hand", none: true }`) and
   give it a default in `OUTFITS.defaultLook` (`hand: null`).
2. Add parts/items with `slot: "hand"`. The customize screen gets a tab, saves
   pick it up and the model shows it with no code changes.
3. Optional: a drawn fallback icon for the slot in `iconHtml()` in `js/outfits.js`.

## The Customize screen

What it shows and how it looks is in one file: **`js/customize-data.js`**. Open `customize.html` next to the game to
see a change at once, on four phone sizes, light and dark, for each faction (`customize.html?phone=small&tab=hair&theme=dark`).
Every button works there and nothing is saved.

| You want to | Change |
|---|---|
| move, rename or add a tab, or a button under a tab | `tabs`: move or copy a line. `slot` lists the pieces of that slot, `colours` a row of colors |
| change where the camera looks for a tab | `views`: the height it looks at, how much fits in, which way the explorer faces |
| add a filter button for hairstyles | `groups`, with the same word as `group:` on the hairstyles in `js/data.js` |
| draw the pictures in the wardrobe larger or smaller | `zoom`: per slot, per group of hairstyles, or for one piece by its id |
| let players save more looks, or undo further back | `savedLooks`, `undoSteps` |
| change what the dice changes | `random`. It never touches skin, eyes or the rest of the face |
| change the light, the words or the small drawings | `light`, `words`, `icons` |

New pieces, colors, sets and challenges show up by themselves from `js/data.js` and `js/holidays-data.js`. A color that
a piece already has is shown once, even when its list of colors names it again. Pieces of an event that hasn't started
stay hidden. The screen itself is `js/customize.js`; what is worn, owned and saved is kept by `js/outfits.js`.

## Drawn player icons

The little cartoon portraits (name chip, menu, friends, chat, trades,
leaderboards, saved looks) are all drawn from one file: **`js/player-icons.js`**.
See every drawing in `players.html` (pick a kind, a size, light or dark;
`players.html?show=hair&with=hat_wizard` puts a hat on all of them).

**Add the drawing for a new hairstyle**

1. Open `js/player-icons.js` and find `export const HAIR`.
2. Copy the line of the closest hairstyle and give it your part's id:

   ```js
   hair_wave: { back: ['h:M12 28c-2 12-2 22 0 30h40c2-8 2-18 0-30z'],      // behind the head (long hair, buns)
                front: ['h:M14 30c0-12 8-19 18-19s18 7 18 19z'],            // on the head
                up: 2 },                                                    // crowns and ears sit 2 higher on it
   ```
3. Each line is `"<color><kind>:<shape>"`. `h` is the hair color, `m` `r` `d` the
   piece's main, trim and detail color, `k` ink. A plain shape gets the ink
   outline by itself; the other kinds (dots, curls, ropes for locs and braids,
   thin lines) are explained at the top of the file.
4. The shape is an SVG path on a 64 x 64 picture: the head goes from 14 to 50
   across and 13 to 47 down. You can draw it in any program that saves SVG.
5. Look at it in `players.html?show=hair`, also with `&with=hat_wizard` and
   `&with=hat_furhood`: hats cut the hair by themselves.

Hats are in `HATS`, glasses and masks in `WEAR`, and so on, written the same way.
Colors and variants are never drawn: they come from `js/data.js`. A hairstyle or
hat without a drawing shows a simple shape in its own colors, never an empty
circle, and `node tools/check_models.mjs` lists it.

## Skin tones, hair and eye colours

`OUTFITS.skinTones`, `OUTFITS.hairColours`, `OUTFITS.eyeColours` are the
swatches; `OUTFITS.defaultLook` is what a new explorer wears.

## Regenerating the 3D models

Needs Python 3.13 with `pip install bpy numpy scipy scikit-image fast-simplification`, and Node.

```sh
python3 tools/blender/make_outfits.py --only hat_wizard        # one piece (or several, comma separated; hair_* works too)
python3 tools/blender/make_outfits.py                          # everything (about a minute)
xvfb-run -a node tools/explorer/icons.mjs hat_wizard           # its picture (item ids)
xvfb-run -a node tools/explorer/icons.mjs --missing            # only pieces without a picture
```

**Pictures** are taken by the game's own code (`js/portraits.js`). How each kind is framed is in `PICTURES.shots`; a
piece that needs its own view gets a line in `PICTURES.pieces` (the halo is seen from above, long capes from the side).
Never start a file name with an underscore: GitHub Pages leaves those files out of the site.

### How the files work

* **`models/explorer/base.glb`** = the body plus the pieces a new explorer wears, all on one rig
  (`root move hips spine head back prop arm.L/R leg.L/R` and more for the face and long hair) with its moves.
* **`models/explorer/<part>.glb`** = the other pieces, on the same rig. They are only downloaded when someone wears them
  (5 to 110 KB each) and move with the explorer's own skeleton.
* **Colors** are not baked in: every point knows its color slot (`skin`, `hair`, `eyes`, `<slot>.main|trim|detail`) and
  how far it is from the border to the next color, so borders stay crisp up close. One model serves every color.
* Hair under hats, sleeves over trousers and so on is worked out when a look is put together: `js/wear.js`.

## Saves

`S.look` (what's worn), `S.wardrobe` (`owned`, `done` challenges, `fresh` = not
yet seen, `pity`), and `S.stats.wins / lands / chestsBy`. Old saves get the
defaults on load; unknown or locked item ids fall back to the default for that
slot. The public trainer card (`players/{uid}`) carries `look` so friends see
your portrait.

## Developer tools

Dev panel → **More tools → Outfits: unlock all** (`api.unlockAllOutfits()`
in `js/dev-tools.js`). `api.outfits` exposes the module for quick tests.
