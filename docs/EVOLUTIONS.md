# Evolutions

Every Uni has five forms, so it evolves four times: **classic** (the first
design of each Uni) → **base** → **stage 1** → **stage 2** → **final form**
(stage 3). That makes 151 lines of 5 = 755 species. Each form has its own
name, model, icon, stats and dex text. Mythicals, the land leaders' own Unis
and the group bosses don't evolve and have no classic.

All of it comes from `EVOLUTIONS` at the end of `js/data.js`: one row per line.
The other forms are built from the base Uni by code in the same section, so
adding or changing a line is a one-line edit.

## Names

Every form's name builds off the base Uni's: Vampip, **Vamplet**, Vampdusk, Vampwraith, Vampnoctis. Classic names are in
`EVOLUTIONS.classic.names`, evolution names in `EVOLUTIONS.lines`, base names in `UNIS` and `MORE_UNIS`. After a change run
`node tools/check_names.mjs`: it finds doubles and names that stray, and rewrites the full list, docs/UNI-NAMES.md.
Change names only, never ids: saves and trades use the ids.

## The classic first form

All of it is `EVOLUTIONS.classic` in `js/data.js`:

| setting | now | what it does |
| --- | --- | --- |
| `on` | `true` | `false`: no new classics appear. The ones players own stay and still evolve |
| `names` | 151 names | each classic's name, by base id: `vamplet: "Vampip"` |
| `prefix` | `"Classic"` | only for a classic missing from `names`: "Classic Vamplet" |
| `stats` | 0.88 | base stats, compared with the base Uni |
| `size` | 0.85 | height, compared with the base Uni |
| `level`, `minLevel`, `levels` | 0.5, 6 | evolves at half the level the base Uni evolves at (Lv 14 to 32 gives Lv 7 to 16), or an exact one: `levels: { vamplet: 10 }` |
| `wild` | 0.4 | below that level every wild Uni is a classic; from that level on, 40% are |
| `eggs`, `starters` | `true` | eggs hatch classics; new players start with one |
| `catchMult` | 1 | catch chance |
| `forms` | 3 entries | a different look or shiny for one classic: `{ howlpup: { look: { ears: "bat" }, shiny: { body_c: "#5ad8a0" } } }` (the words are in the PARTS LIST at the top of `data.js`) |

Ids are `<baseId>_0`. In a save, a trade and a player card a classic is stored as its base id
plus `cl: 1`, so a phone that still has an older build open shows the base Uni and never loses it
(`pack` / `unpack` in `js/evolve.js`).

**Unidex:** a classic has its own entry (docs/UNIDEX.md). It also counts for its line in land, type and "different Unis" challenges. **Auto battle** fights classics of any line you've caught.

After changing a classic's look: `python3 tools/blender/make_models.py --only howlpup` and `node tools/blender/fit_classics.mjs` (docs/MODELS.md), then its icons (docs/ICONS.md).

## How it plays

- **When:** each form has a level (always), and some also need one extra
  thing:
  - an **evolution item** (used up when it evolves): Moonshard (Dark
    Universe), Dragon Ember (Isle of Berk), Elder Rune (Wizarding World),
    Turbo Chip (Super Nintendo World), Star Prism (Celestial Park), and the
    rare **Apex Relic** that every Epic and Legendary final form needs.
    They come from chests (the land's own item, weight 2.5 ≈ 1 chest in 25;
    Apex Relic weight 0.5 in every land ≈ 1 chest in 120) and can be handed
    out by events.
  - a **time of day**, in the phone's local time: dawn 5–8, day 8–17, dusk
    17–20, night 20–5 (`EVOLUTIONS.times`).
  - **walking with it as your buddy** (e.g. 3 km). Any walking that counts
    for eggs counts here (GPS walking, scaled tap-walking in explore mode).
- **Prompt:** when a Uni levels up and can evolve, an "X can evolve!"
  card appears as soon as nothing else is on screen (never in the middle of
  a battle or catch, and only after the "New Uni caught!" card is closed).
  After every battle you win and every catch, each team Uni that is ready
  is checked again (`UNIBOX.evolvePrompt`, docs/UNIBOX.md). Evolve now or
  Later. Later waits until its next level (or you evolve it from its stats
  page, which keeps an Evolve button). The same card appears when a chest
  brings the item a team Uni was waiting for, when the time of day it needs
  begins (checked every minute for your team), and when your buddy has
  walked far enough.
- **Uni page:** (the stats page, js/unibox.js) an Evolution block shows the
  whole line (unseen forms are silhouettes named ???), what the next form
  needs with ✔/✘ for each need (and which chests hold a missing item), and
  an Evolve button, labelled "Use <item> to evolve" when the form needs an
  item (it uses one). The team list marks "Can evolve!".
- **Bag:** evolution items have their own group. Use → pick a Uni whose next
  form needs that item.
- **Animation:** the screen dims, the Uni turns into a glowing silhouette and
  flickers between its old and new shape faster and faster, then flashes
  into the new form. **Stop** cancels (nothing is used up). Then it may offer
  the new form's move.
- **What carries over:** level, XP, moves, nickname, OT, shiny, bred types,
  HP (damage taken stays). The new form's stats apply at once.
- **Unidex:** every form has its own entry, next to the rest of its line, and the stats page shows the whole
  chain (docs/UNIDEX.md).

## Wild evolved forms

Classics: see above. For the rest, `EVOLUTIONS.wild = [1, 0.06, 0.015, 0]`: when a wild Uni's level is at or above
a stage's evolution level, it shows up as that stage 6% (stage 1) or 1.5%
(stage 2) of the time. Final forms never spawn: you raise them. Evolved forms
are harder to catch (`catchMult`: x0.8, x0.6, x0.45). The simulator
(`node tools/balance-sim.mjs`, section 7) shows a wild stage 1–2 form two
levels below your unevolved lead wins about half its fights.

## Breeding, trades, saves

- **Eggs** always hatch the **first form** of a line (its classic), whichever forms the
  parents are (`EVO.firstForm` in `rollChild`/`breedOutcomes`). Types still
  come one from each parent, so a final form's extra type can pass down.
- **Trades** send the species id (`vamplet_2`), so evolved forms trade like
  any Uni. Both players need this version of the game.
- **Saves:** an evolved Uni just has an evolved `sid`. New optional fields:
  `u.buddyKm` (km walked as buddy since its last evolution), `u.evoSnooze`
  (the level at which the player said Later), `S.stats.evolved`,
  `S.stats.finalForms`. Old saves load unchanged.
- **Challenges:** "Growing up" (evolve once), "Evolution expert" (10
  evolutions) and "Final form" (raise a Uni to a final form) give three new
  outfit pieces. New challenge stats: `evolved`, `finalForms`.

## How a form is made from its base Uni

| | stage 1 | stage 2 | final form |
| --- | --- | --- | --- |
| stats (`statGrowth`) | +14% (common) … +8% (legendary) per stage | | final x1.42 (common) … x1.24 (legendary) |
| size (`size`) | x1.08 | x1.16 | x1.25 (max 3.6 units tall) |
| body | taller, smaller eyes, eyebrows (fierce for Shadow/Fire/Beast/Earth and Isle of Berk, soft otherwise), bigger feet/arms, bigger ears/horns/wings/tail | | |
| added parts | claws (fierce) or a forehead gem | a pattern if it had none, a tail if it had none, small horns (fierce), back spikes (fierce) or a mane | wings if it had none (by type), horns become dragon horns (fierce), a crown (Epic/Legendary) or halo (Divine) if it had no hat, shoulder guards + belt (or a cape for Shadow/Arcane without wings), a glowing aura ring (Epic/Legendary) |
| colours | body drifts a little toward the accent colour and deepens each stage; the shiny palette does the same | | |
| types | same | same | a one-type line gains its land's type (`finalType`), or `finalTypeAlt` when that would clash |
| moves | learns one new move (offered when it evolves, also in its learnset at that level) | its type's big move | its type's **ultimate move** (105 power, 85% accuracy) |
| catch | x0.8 | x0.6 | x0.45 |
| dex text | made from templates per stage + a line per type | | |

Ultimate moves (one per type, in `EVOLUTIONS.ultimateMoves`): Total Eclipse,
Supernova, Tsunami, World Root, Sky Splitter, Tectonic Slam, Astral Rift,
Game Over, Judgement Ray, Primal Rampage.

## Changing or adding an evolution

A line is one row in `EVOLUTIONS.lines`:

```js
["vamplet", "Vampdusk", "Vampwraith", "Vampnoctis", "16 32 48"],
```

- Names: edit freely. The forms' ids stay `vamplet_1`, `vamplet_2`,
  `vamplet_3`, so renaming never breaks saves. **Never change the base id**.
- Conditions: one per stage, separated by spaces. `32` = level 32.
  `30+night` = level 30 at night (`dawn`, `day`, `dusk`, `night`).
  `28+evo_moon` = level 28 and one Moonshard (any id in `EVOLUTIONS.items`).
  `15+walk:3` = level 15 after walking 3 km as buddy. Keep the levels going up.
- Overrides: a 6th field replaces anything generated for a stage, e.g.
  `{ 3: { types: ["shadow", "divine"], dex: "My own text", look: { ... } } }`.
  (`look` replaces the whole look, so copy the generated one from the dev
  console: `ALL_UNIS.find(u => u.id === "vamplet_3").look`.)
- New Uni: add it to `UNIS`/`MORE_UNIS` as usual, then add its row here. A
  Uni without a row simply doesn't evolve.
- New evolution item: add it to `EVOLUTIONS.items` (`land` = whose chests
  hold it, `chestWeight`), then use its id in a row.
- Global knobs: `statGrowth`, `size`, `wild`, `catchMult`, `times`,
  `ultimateMoves`, `finalType`. The look rules are in `evolveLook()` just
  below the table.

After changing names or looks, regenerate the models (next section). Names,
levels, items and times need no new models.

## Models

Each form has its own `models/unis/<id>.glb`. What an evolution **adds** (horns, armour, a lighthouse)
is the `grow` list of its line in `js/uni-shapes.js`; its colours and size come from the table above.
The full guide is docs/MODELS.md.

```sh
python3 tools/unis/make_unis.py --lines vamplet          # one line (base and 3 forms)
xvfb-run -a node tools/unis/look.mjs --lines=vamplet --icons     # its icons, normal and shiny
```

A phone only downloads the forms it shows. If a file is missing, the game draws a simple stand-in.

## Dev tools

In the developer panel: **Evolution: make my lead ready to evolve** (raises
the lead to the level, gives the item, sets the clock, fills the buddy km,
then shows the prompt), **give 3 of each evolution item**, and **cycle time
of day** (dawn → day → dusk → night → real clock). The panel's Uni list
also has every evolved form, so you can spawn, battle or give any form.

## The lines

### Dark Universe

| Base | Stage 1 | Stage 2 | Final form | Final types |
| --- | --- | --- | --- | --- |
| Vamplet (Common) | Vampdusk — Lv 16 | Vampwraith — Lv 32 | Vampnoctis — Lv 48 | Shadow/Arcane |
| Stitchkin (Common) | Stitchbolt — Lv 16 | Stitchcrag — Lv 32 | Stitchgolem — Lv 48 | Earth/Shadow |
| Howlpup (Common) | Howlhound — Lv 16 | Howlfang — Lv 32 | Howlalpha — Lv 48 | Beast/Shadow |
| Wrapsy (Uncommon) | Wrapmurk — Lv 19 | Wrapdread — Lv 35 | Wrapsovereign — Lv 51 + night | Shadow/Earth |
| Wailwisp (Rare) | Wailshade — Lv 20 | Wailwraith — Lv 36 | Wailnoctis — Lv 52 | Shadow/Arcane |
| Count Grimdusk (Legendary) | Duke Grimdusk — Lv 29 | Prince Grimdusk — Lv 47 | King Grimdusk — Lv 61 + Apex Relic | Shadow/Divine |
| Batling (Common) | Batdusk — Lv 18 | Batwraith — Lv 30 + Moonshard | Bateclipse — Lv 50 | Shadow/Wind |
| Gargoylet (Common) | Gargstone — Lv 15 + walk 3 km as buddy | Gargcrag — Lv 31 | Gargolith — Lv 47 | Earth/Shadow |
| Ghoulie (Common) | Ghoulish — Lv 17 | Ghoulgrave — Lv 33 | Ghoulreign — Lv 49 | Shadow/Arcane |
| Pumpkid (Common) | Pumpjack — Lv 16 | Pumpvine — Lv 32 | Pumpking — Lv 48 + daytime | Nature/Fire |
| Ravenwick (Common) | Ravenflit — Lv 18 | Ravengale — Lv 34 + dawn | Ravenstorm — Lv 50 | Wind/Shadow |
| Cryptmouse (Common) | Cryptrat — Lv 15 | Cryptclaw — Lv 31 | Cryptrex — Lv 47 | Beast/Shadow |
| Lanternling (Common) | Lanternglow — Lv 15 | Lanternblaze — Lv 31 | Lanternpyre — Lv 47 | Fire/Shadow |
| Cobwebber (Common) | Cobweaver — Lv 16 | Cobfang — Lv 32 | Cobtyrant — Lv 48 | Beast/Shadow |
| Candlewick (Common) | Candleflick — Lv 18 + walk 3 km as buddy | Candleblaze — Lv 34 | Candlepyre — Lv 50 | Fire/Shadow |
| Bonebun (Uncommon) | Bonehare — Lv 17 | Bonejack — Lv 33 | Bonereaper — Lv 49 + night | Shadow/Beast |
| Bogling (Uncommon) | Bogslosh — Lv 18 | Bogsurge — Lv 30 + Moonshard | Boghemoth — Lv 50 | Water/Shadow |
| Hollowcloak (Uncommon) | Hollowshade — Lv 19 | Hollowshroud — Lv 35 | Hollowumbra — Lv 47 + Moonshard | Shadow/Arcane |
| Stitchbelle (Uncommon) | Stitchbellise — Lv 17 | Stitchbellora — Lv 29 + Moonshard | Stitchbellune — Lv 49 | Earth/Shadow |
| Hunchling (Uncommon) | Hunchbell — Lv 18 + walk 3 km as buddy | Hunchbelfry — Lv 34 | Hunchtitan — Lv 50 | Earth/Beast |
| Banshling (Uncommon) | Banshee — Lv 16 | Banshriek — Lv 32 | Banshnoctis — Lv 48 | Shadow/Wind |
| Mothmire (Uncommon) | Mothglow — Lv 19 | Mothsquall — Lv 35 | Mothtempest — Lv 51 | Wind/Shadow |
| Igorlet (Uncommon) | Igorclod — Lv 16 | Igorcrag — Lv 32 | Igormonolith — Lv 44 + Moonshard | Earth/Shadow |
| Phantomime (Rare) | Phantenor — Lv 22 | Phantaria — Lv 38 | Phantopera — Lv 54 + night | Shadow/Arcane |
| Jekkle (Rare) | Jekhyde — Lv 21 | Jekfang — Lv 33 + Moonshard | Jeklord — Lv 53 | Shadow/Beast |
| Mummikin (Rare) | Mummidust — Lv 20 | Mummitomb — Lv 36 | Mummiregent — Lv 52 | Earth/Shadow |
| Wolfmoor (Rare) | Wolfprowl — Lv 19 | Wolfstalker — Lv 35 | Wolflycan — Lv 51 + night | Beast/Shadow |
| Moonhowl (Epic) | Moonmane — Lv 23 | Moonfang — Lv 35 + Moonshard | Moonrex — Lv 51 + Apex Relic | Beast/Divine |
| Pharaun (Epic) | Pharadune — Lv 25 | Pharascarab — Lv 37 + Moonshard | Pharasolis — Lv 53 + Apex Relic | Earth/Divine |
| Phantasm (Epic) | Phantasmist — Lv 25 | Phantasmora — Lv 37 + Moonshard | Phantasmeclipse — Lv 53 + Apex Relic | Shadow/Arcane |
| Titanstitch (Legendary) | Titanbolt — Lv 29 + walk 3 km as buddy | Titanquake — Lv 47 | Titanmount — Lv 61 + Apex Relic | Earth/Shadow |

### Isle of Berk

| Base | Stage 1 | Stage 2 | Final form | Final types |
| --- | --- | --- | --- | --- |
| Emberwing (Common) | Emberscale — Lv 16 | Emberdrake — Lv 32 | Emberwyrm — Lv 48 | Fire/Earth |
| Tidefang (Common) | Tidesnap — Lv 16 | Tidecrest — Lv 32 | Tideabyss — Lv 48 | Water/Wind |
| Gustail (Common) | Gustwhip — Lv 16 | Gustsquall — Lv 32 | Gusttempest — Lv 48 | Wind/Fire |
| Boulderback (Uncommon) | Boulderhorn — Lv 17 | Bouldertusk — Lv 29 + Dragon Ember | Bouldermount — Lv 49 | Earth/Beast |
| Voltwing (Epic) | Voltglider — Lv 24 | Voltstrike — Lv 36 + Dragon Ember | Voltstorm — Lv 52 + Apex Relic | Wind/Fire |
| Frostcrown (Legendary) | Frostspire — Lv 31 | Frostregent — Lv 49 | Frostsovereign — Lv 63 + Apex Relic | Water/Wind |
| Sparkwhelp (Common) | Sparkclaw — Lv 16 | Sparkfury — Lv 32 | Sparkinferno — Lv 48 | Fire/Earth |
| Mudsnout (Common) | Mudwallow — Lv 14 | Mudslide — Lv 30 + daytime | Mudbehemoth — Lv 46 | Earth/Beast |
| Fjordfin (Common) | Fjordskip — Lv 14 | Fjordsurge — Lv 30 | Fjordtyphoon — Lv 46 | Water/Wind |
| Puffsnap (Common) | Puffdrift — Lv 17 + walk 3 km as buddy | Puffsquall — Lv 33 | Pufftempest — Lv 49 | Wind/Fire |
| Woolhorn (Common) | Woolram — Lv 15 | Woolcharge — Lv 31 | Woolmammoth — Lv 47 | Beast/Earth |
| Yakbun (Common) | Yakshag — Lv 16 | Yakhorn — Lv 32 | Yakcolossus — Lv 48 + night | Beast/Earth |
| Thornscale (Common) | Thornback — Lv 15 | Thornbriar — Lv 31 | Thornwarden — Lv 43 + Dragon Ember | Nature/Earth |
| Pinewhisk (Common) | Pinebough — Lv 14 | Pinesquall — Lv 30 | Pinegrove — Lv 46 + daytime | Nature/Wind |
| Hearthling (Common) | Hearthglow — Lv 18 | Hearthflame — Lv 30 + Dragon Ember | Hearthforge — Lv 50 | Fire/Earth |
| Cinderhorn (Uncommon) | Cinderbrand — Lv 17 | Cinderblaze — Lv 29 + Dragon Ember | Cindernova — Lv 49 | Fire/Earth |
| Reefrunner (Uncommon) | Reefdash — Lv 18 + walk 3 km as buddy | Reefsurge — Lv 34 | Reeftyphoon — Lv 50 | Water/Wind |
| Cliffclaw (Uncommon) | Cliffdiver — Lv 18 | Cliffsoar — Lv 30 + Dragon Ember | Cliffpeak — Lv 50 | Earth/Wind |
| Smokesnout (Uncommon) | Smokering — Lv 18 | Smokestack — Lv 34 | Smokecaldera — Lv 50 + daytime | Fire/Shadow |
| Runeshield (Uncommon) | Runebuckler — Lv 20 + walk 3 km as buddy | Runebulwark — Lv 36 | Runebastion — Lv 52 | Earth/Beast |
| Mossmaw (Uncommon) | Mossjaw — Lv 19 + walk 3 km as buddy | Mossbrute — Lv 35 | Mossgrove — Lv 51 | Nature/Earth |
| Shellwing (Uncommon) | Shellcove — Lv 18 | Shellfort — Lv 34 | Shellcitadel — Lv 50 + night | Water/Earth |
| Gemscale (Rare) | Gemshard — Lv 18 | Gemprism — Lv 34 | Gemdiadem — Lv 50 + daytime | Earth/Arcane |
| Stormtalon (Rare) | Stormrake — Lv 22 | Stormrend — Lv 34 + Dragon Ember | Stormwrath — Lv 54 | Wind/Fire |
| Lavaback (Rare) | Lavacrust — Lv 19 + walk 3 km as buddy | Lavaflow — Lv 35 | Lavamagnus — Lv 51 | Fire/Earth |
| Bogwing (Rare) | Bogwhir — Lv 19 + walk 3 km as buddy | Bogwyvern — Lv 35 | Bogwyrm — Lv 51 | Water/Nature |
| Seastack (Rare) | Seastone — Lv 19 | Seastorm — Lv 35 + night | Seastitan — Lv 51 | Water/Earth |
| Skyreaver (Epic) | Skyrender — Lv 25 | Skyravager — Lv 41 | Skyreign — Lv 53 + Apex Relic | Wind/Fire |
| Tidewyrm (Epic) | Tidewyrl — Lv 26 | Tidewyrath — Lv 42 | Tidewyrlord — Lv 54 + Apex Relic | Water/Shadow |
| Volcanorr (Legendary) | Volcanoth — Lv 30 | Volcanorage — Lv 48 | Volcanotitan — Lv 62 + Apex Relic | Fire/Earth |

### Wizarding World

| Base | Stage 1 | Stage 2 | Final form | Final types |
| --- | --- | --- | --- | --- |
| Hootome (Common) | Hootscroll — Lv 16 | Hootlibram — Lv 32 | Hootgrimoire — Lv 48 | Arcane/Wind |
| Mandrook (Common) | Mandroot — Lv 16 | Mandrashriek — Lv 32 | Mandragora — Lv 48 | Nature/Arcane |
| Griffling (Common) | Griffclaw — Lv 16 | Griffsoar — Lv 32 | Griffempyre — Lv 48 | Beast/Wind |
| Glimmerhoof (Rare) | Glimmermane — Lv 18 | Glimmerhorn — Lv 34 | Glimmerzenith — Lv 50 | Arcane/Divine |
| Flarefeather (Epic) | Flareplume — Lv 24 + walk 3 km as buddy | Flarecrest — Lv 40 | Flarephoenix — Lv 52 + Apex Relic | Fire/Divine |
| Basiliss (Legendary) | Basilisk — Lv 29 | Basilgaze — Lv 43 + Elder Rune | Basilemperor — Lv 61 + Apex Relic | Shadow/Nature |
| Gnomish (Common) | Gnomebeard — Lv 14 | Gnomesmith — Lv 30 | Gnomekeeper — Lv 46 | Earth/Arcane |
| Pixwick (Common) | Pixglint — Lv 16 | Pixprank — Lv 32 | Pixarchon — Lv 48 | Arcane/Wind |
| Sprigsprite (Common) | Sprigbloom — Lv 17 | Sprigsylph — Lv 33 | Sprigelder — Lv 49 | Nature/Arcane |
| Boggle (Common) | Boggart — Lv 17 | Bogglurk — Lv 33 + night | Boggloom — Lv 49 | Shadow/Arcane |
| Leprechling (Common) | Leprechaun — Lv 17 | Lepregold — Lv 33 | Leprefortune — Lv 45 + Elder Rune | Arcane/Earth |
| Cauldrabbit (Common) | Cauldhare — Lv 14 | Cauldbubble — Lv 30 | Cauldmagus — Lv 46 + dusk | Arcane/Divine |
| Spellcat (Common) | Spellpaw — Lv 17 | Spellcoven — Lv 33 | Spellwarlock — Lv 49 + night | Shadow/Arcane |
| Broomkin (Common) | Broomsweep — Lv 16 | Broomgale — Lv 32 + dawn | Broomtempest — Lv 48 | Wind/Arcane |
| Inkimp (Common) | Inkblot — Lv 15 | Inkscrawl — Lv 27 + Elder Rune | Inkcodex — Lv 47 | Shadow/Arcane |
| Kelplet (Uncommon) | Kelpie — Lv 18 | Kelpmane — Lv 34 | Kelpstallion — Lv 50 | Water/Arcane |
| Salamandle (Uncommon) | Salamander — Lv 18 | Salamagma — Lv 34 | Salamancer — Lv 50 | Fire/Arcane |
| Cockatrix (Uncommon) | Cockatrice — Lv 19 | Cockatreign — Lv 35 | Cockatyrant — Lv 51 | Shadow/Wind |
| Dryadling (Uncommon) | Dryad — Lv 19 | Dryadbloom — Lv 35 | Dryadelder — Lv 51 | Nature/Divine |
| Mermidge (Uncommon) | Mermist — Lv 16 + walk 3 km as buddy | Mermelody — Lv 32 | Mermajesty — Lv 48 | Water/Arcane |
| Hobgob (Uncommon) | Hobgoblin — Lv 18 | Hobbrute — Lv 34 + daytime | Hobwarlord — Lv 50 | Earth/Shadow |
| Quillfox (Uncommon) | Quilltail — Lv 20 | Quillscribe — Lv 36 | Quillsage — Lv 52 | Beast/Arcane |
| Moonmoth (Uncommon) | Moonwing — Lv 19 | Moonveil — Lv 35 | Moonmonarch — Lv 51 | Arcane/Wind |
| Hipkin (Rare) | Hipwing — Lv 21 | Hippogriff — Lv 37 + dawn | Hipaurora — Lv 53 | Wind/Beast |
| Crystowl (Rare) | Crystglint — Lv 19 | Crystseer — Lv 35 | Crystoracle — Lv 47 + Elder Rune | Arcane/Earth |
| Hydrakin (Rare) | Hydratwin — Lv 19 + walk 3 km as buddy | Hydratrio — Lv 35 | Hydralegion — Lv 51 | Water/Shadow |
| Manticub (Rare) | Manticore — Lv 22 | Mantistinger — Lv 38 | Mantiprime — Lv 54 | Beast/Shadow |
| Wyvernette (Epic) | Wyvern — Lv 24 | Wyvernblaze — Lv 40 | Wyvernpyre — Lv 52 + Apex Relic | Fire/Wind |
| Stormowl (Epic) | Stormhoot — Lv 26 | Stormstrix — Lv 42 + dawn | Stormstrigon — Lv 54 + Apex Relic | Wind/Arcane |
| Sphynxa (Legendary) | Sphynx — Lv 30 + walk 3 km as buddy | Sphynxsage — Lv 48 | Sphynxzenith — Lv 62 + Apex Relic | Divine/Arcane |

### Super Nintendo World

| Base | Stage 1 | Stage 2 | Final form | Final types |
| --- | --- | --- | --- | --- |
| Hopspring (Common) | Hopleaf — Lv 16 | Hopbloom — Lv 32 | Hopgrove — Lv 48 | Nature/Pixel |
| Bitknight (Common) | Bitlancer — Lv 16 | Bitpaladin — Lv 32 | Bitchampion — Lv 48 | Pixel/Earth |
| Jumpjelly (Common) | Jumpjellop — Lv 16 | Jumpjellurge — Lv 32 | Jumpjellion — Lv 48 | Water/Pixel |
| Cloudrush (Uncommon) | Clouddash — Lv 17 | Cloudblitz — Lv 29 + Turbo Chip | Cloudturbo — Lv 49 | Wind/Pixel |
| Blockbo (Rare) | Blockstack — Lv 18 | Blocktower — Lv 34 + daytime | Blockcastle — Lv 50 | Earth/Pixel |
| Champion Blip (Legendary) | Master Blip — Lv 31 | Legend Blip — Lv 49 | Ultimate Blip — Lv 63 + Apex Relic | Pixel/Divine |
| Shroomkin (Common) | Shroomcap — Lv 14 | Shroomspore — Lv 30 | Shroomsage — Lv 42 + Turbo Chip | Nature/Pixel |
| Shellbo (Common) | Shellspin — Lv 14 | Shelltank — Lv 26 + Turbo Chip | Shellmegaton — Lv 46 | Water/Pixel |
| Spinyball (Common) | Spinyroll — Lv 15 | Spinywheel — Lv 31 + daytime | Spinycrusher — Lv 47 | Earth/Pixel |
| Coinbug (Common) | Coinbeetle — Lv 18 | Coinhoard — Lv 34 + night | Coinjackpot — Lv 50 | Pixel/Divine |
| Blazebloom (Common) | Blazepetal — Lv 17 | Blazeblossom — Lv 33 | Blazeflora — Lv 49 | Fire/Nature |
| Jumpfrog (Common) | Jumptoad — Lv 18 | Jumpbullfrog — Lv 34 | Jumpgoliath — Lv 50 + night | Water/Pixel |
| Brickbird (Common) | Brickfinch — Lv 18 + walk 3 km as buddy | Brickhawk — Lv 34 | Brickcondor — Lv 50 | Wind/Earth |
| Pixelpup (Common) | Pixelmutt — Lv 18 | Pixelwolf — Lv 34 | Pixeldire — Lv 50 + night | Beast/Pixel |
| Joybit (Common) | Joystick — Lv 16 | Joypad — Lv 32 | Joyarcade — Lv 48 | Pixel/Divine |
| Glitchling (Uncommon) | Glitchbyte — Lv 16 | Glitchwarp — Lv 32 | Glitchvoid — Lv 48 + night | Pixel/Shadow |
| Kartlet (Uncommon) | Kartdrift — Lv 16 | Kartboost — Lv 32 + night | Kartnitro — Lv 48 | Pixel/Earth |
| Bubblop (Uncommon) | Bubblepop — Lv 19 | Bubblefoam — Lv 35 + night | Bubbleflood — Lv 51 | Water/Pixel |
| Gearling (Uncommon) | Gearspring — Lv 19 | Gearclock — Lv 31 + Turbo Chip | Gearcolossus — Lv 51 | Earth/Pixel |
| Lavablob (Uncommon) | Lavaglob — Lv 20 | Lavabloop — Lv 36 | Lavablobius — Lv 48 + Turbo Chip | Fire/Pixel |
| Iceblock (Uncommon) | Icefloe — Lv 17 | Iceberg — Lv 33 | Iceglacier — Lv 49 | Water/Earth |
| Rocketbolt (Uncommon) | Rocketjet — Lv 20 | Rocketcomet — Lv 36 | Rocketnova — Lv 52 | Fire/Pixel |
| Tilebug (Rare) | Tilebeetle — Lv 20 | Tilemosaic — Lv 36 | Tilearchitect — Lv 48 + Turbo Chip | Earth/Pixel |
| Cartrikin (Rare) | Cartridge — Lv 19 | Cartrimega — Lv 35 | Cartrigiga — Lv 51 | Pixel/Arcane |
| Boomerling (Rare) | Boomerang — Lv 20 | Boomerwhirl — Lv 36 + dawn | Boomercyclone — Lv 52 | Wind/Beast |
| Bitechomp (Rare) | Bitecrunch — Lv 20 | Bitegnash — Lv 36 | Bitegorge — Lv 52 | Beast/Shadow |
| Turbolt (Epic) | Turbomach — Lv 24 | Turbohype — Lv 40 | Turbowarp — Lv 52 + Apex Relic | Pixel/Wind |
| Bosskin (Epic) | Bossbrute — Lv 22 | Bosstitan — Lv 38 + daytime | Bosslord — Lv 50 + Apex Relic | Fire/Earth |
| Neonix (Epic) | Neonflash — Lv 22 + walk 3 km as buddy | Neonprism — Lv 38 | Neonzenith — Lv 50 + Apex Relic | Pixel/Divine |
| Grand Glitch (Legendary) | Prime Glitch — Lv 32 | Omega Glitch — Lv 46 + Turbo Chip | Null Glitch — Lv 64 + Apex Relic | Pixel/Shadow |

### Celestial Park

| Base | Stage 1 | Stage 2 | Final form | Final types |
| --- | --- | --- | --- | --- |
| Anubun (Common) | Anuhare — Lv 16 | Anujackal — Lv 32 | Anuguardian — Lv 48 | Shadow/Divine |
| Ra-kit (Common) | Ra-lynx — Lv 16 | Ra-lion — Lv 32 | Ra-solaris — Lv 48 | Fire/Divine |
| Boltlet (Common) | Boltflash — Lv 16 | Boltthunder — Lv 32 | Boltjove — Lv 48 | Divine/Wind |
| Kitsuko (Uncommon) | Kitsune — Lv 18 + walk 3 km as buddy | Kitsuflare — Lv 34 | Kitsunine — Lv 50 | Arcane/Fire |
| Gorgie (Rare) | Gorgon — Lv 20 | Gorgpetra — Lv 36 + daytime | Gorgmedusa — Lv 52 | Earth/Shadow |
| Quetzi (Epic) | Quetzal — Lv 25 | Quetzplume — Lv 41 | Quetzcoatl — Lv 53 + Apex Relic | Wind/Divine |
| Fenrikin (Legendary) | Fenrir — Lv 31 | Fenrimaw — Lv 45 + Star Prism | Fenrieclipse — Lv 63 + Apex Relic | Beast/Divine |
| Bastykit (Common) | Bastpaw — Lv 15 | Bastet — Lv 31 | Bastradiant — Lv 47 | Beast/Divine |
| Horlet (Common) | Horhawk — Lv 15 | Horus — Lv 31 | Horuseye — Lv 43 + Star Prism | Wind/Divine |
| Thothy (Common) | Thoth — Lv 15 | Thothscribe — Lv 31 + dusk | Thotharchive — Lv 47 | Arcane/Wind |
| Pegasi (Common) | Pegasus — Lv 16 + walk 3 km as buddy | Pegaswift — Lv 32 | Pegastellar — Lv 48 | Wind/Divine |
| Minotot (Common) | Minotaur — Lv 18 | Minomaze — Lv 34 | Minolabyrinth — Lv 50 + night | Beast/Earth |
| Cyclopip (Common) | Cyclops — Lv 16 | Cyclosmith — Lv 32 | Cyclotitan — Lv 48 | Earth/Divine |
| Muninn (Common) | Muninwing — Lv 18 + walk 3 km as buddy | Muninlore — Lv 34 | Muninomen — Lv 50 | Wind/Shadow |
| Goatling (Common) | Goathorn — Lv 16 | Goatchariot — Lv 28 + Star Prism | Goatthunder — Lv 48 | Beast/Wind |
| Yggling (Common) | Yggsapling — Lv 16 + walk 3 km as buddy | Yggbranch — Lv 32 | Yggdrasil — Lv 48 | Nature/Divine |
| Hermey (Uncommon) | Hermes — Lv 17 + walk 3 km as buddy | Hermdash — Lv 33 | Hermcaduceus — Lv 49 | Wind/Divine |
| Athenowl (Uncommon) | Athenscholar — Lv 19 | Athenvalor — Lv 31 + Star Prism | Athenaegis — Lv 51 | Arcane/Divine |
| Selenette (Uncommon) | Selene — Lv 20 | Selecrescent — Lv 36 | Seleclipse — Lv 48 + Star Prism | Divine/Shadow |
| Cerbipup (Uncommon) | Cerbihound — Lv 20 | Cerbiguard — Lv 36 | Cerberus — Lv 48 + Star Prism | Beast/Fire |
| Tengulet (Uncommon) | Tengu — Lv 20 + walk 3 km as buddy | Tengublade — Lv 36 | Tengusensei — Lv 52 | Wind/Arcane |
| Chimerkit (Uncommon) | Chimerclaw — Lv 19 | Chimerbeast — Lv 35 + daytime | Chimera — Lv 51 | Fire/Beast |
| Hadeskid (Uncommon) | Hadesflame — Lv 18 | Hadesgate — Lv 34 + night | Hadesthrone — Lv 50 | Shadow/Divine |
| Valkyrlet (Rare) | Valkyrie — Lv 22 + walk 3 km as buddy | Valkyrspear — Lv 38 | Valkyrsaga — Lv 54 | Divine/Wind |
| Tridento (Rare) | Trident — Lv 18 | Tridentide — Lv 34 + night | Tridentitan — Lv 50 | Water/Divine |
| Sleipkin (Rare) | Sleipstride — Lv 22 + walk 3 km as buddy | Sleipgallop — Lv 38 | Sleipnir — Lv 54 | Wind/Beast |
| Krakenkin (Rare) | Kraken — Lv 21 | Krakengrip — Lv 37 + night | Krakentitan — Lv 53 | Water/Shadow |
| Jormy (Epic) | Jormcoil — Lv 22 + walk 3 km as buddy | Jormserpent — Lv 38 | Jormungandr — Lv 50 + Apex Relic | Water/Earth |
| Sekhmara (Epic) | Sekhmane — Lv 22 | Sekhroar — Lv 38 | Sekhmet — Lv 50 + Apex Relic | Fire/Divine |
| Olympa (Legendary) | Olympian — Lv 30 | Olympstorm — Lv 48 | Olympus — Lv 62 + Apex Relic | Divine/Wind |
