/* =====================================================================
   UNIS — GAME DATA  (the only file a designer needs to touch)
   =====================================================================

   Everything that makes up the game's content lives in this file as
   plain tables. Change a number, save, republish: the game picks it up.
   You never need to edit game.js or art.js to add content.

   QUICK GUIDE
   -----------
   Add a Uni ........ copy any entry in UNIS, give it a new unique `id`,
                      set `land`, `types`, `rarity`, `base` stats, a
                      `learnset`, and a `look` built from the parts in
                      art.js (see PARTS LIST below). Add `starter:true`
                      to make it a possible starter for its land.
   Add a move ....... add an entry to MOVES. Unis learn it through their
                      `learnset` ([level, moveId]) or from a scroll item.
                      What it does is written on the new move screen by itself
                      (words: MOVE_INFO, docs/MOVES.md).
   Add an item ...... add an entry to ITEMS. `kind` decides what it does
                      (see ITEM KINDS). Put it in a chest's `loot` table
                      or in START_ITEMS so players can get it.
   Add a land ....... add an entry to LANDS with a map position, then add
                      Unis with that land id. Spawns are land-exclusive:
                      a Uni only appears inside its own land's zone.
   Rarity / shinies . edit RARITY (spawn share, catch rate, flee chance,
                      run chance, level bump) and SHINY (odds, colour).
   Amulets .......... AMULETS: use one and Unis of a kind come to you
                      for a while (docs/AMULETS.md).
   Mythicals ........ the five rarest Unis: MYTHICALS, MYTHIC and
                      RARITY.mythical at the end of this file
                      (docs/MYTHICALS.md).
   Balance .......... spawn, catch, XP and chest numbers live in TUNING.
                      docs/BALANCE.md explains every knob; run
                      node tools/balance-sim.mjs to check a change.
   Type matchups .... edit TYPE_CHART (2 = strong, 0.5 = weak).
   Map look ......... edit MAP_STYLES (one per faction).

   PARTS LIST for a Uni's `look` (all optional except body + colours)
     body:    round | egg | blob | square | tall
     ears:    cat | bat | wolf | round | long | jackal | fin | leaf | none
     horns:   small | dragon | uni | antler | ram | none
     wings:   bat | dragon | feather | fairy | none
     tail:    dragon | fluffy | fox | bolt | serpent | flame | none
     top:     wizard | crown | halo | sundisc | viking | cap | flame |
              sprout | mushroom | laurel | flattop | slick | cloud |
              crest | snakes | nightcap | none
     pattern: stitches | bandages | scales | stars | spots | pixels |
              stripes | none
     mouth:   smile | fang | beak | grin | cat | o
     eyes:    normal | sleepy | glow | pixel | star
     extras:  list of any of: collar, bolts, scarf, gem, mane, whiskers,
              cape, bowtie, glasses
     colours: body, belly, accent, (optional) eye, extra
   `shiny` holds the alternate colours used when a Uni is shiny.
   ===================================================================== */

/* ---------- The game's name and icon -----------------------------------
   name     : what players see everywhere in the game (title screen, menus, News,
              prompts, share text, photo corner). Change it here.
   iconText : the word on the home screen icon (icons/icon.svg).
   iconStyle: how the icon looks: "medallion", "plain", "blend", "portal",
              "coin" or "creature"
              (docs/GAME-NAME.md has a picture of each). After changing
              iconText or iconStyle run  python3 tools/make_icons.py
   A few files can't read this setting (the home screen file, the page title,
   the notification words, the guides). After changing `name`, run
       node tools/rename_game.mjs
   and it copies the new name into them and lists anything it missed.
   Guide: docs/GAME-NAME.md. Never change storage keys, database paths or the
   web address when renaming: players would lose their saves. */
const GAME = { name: "Uni-mons", iconText: "Uni", iconStyle: "medallion" };

/* ---------- Rarity tiers ----------------------------------------------
   weight  : share of wild spawns that roll this tier. The game picks a
             tier first, then a Uni of that tier from the land you're in,
             so these are true percentages however many Unis each land has
             (62 + 26 + 9 + 2.5 + 0.5 = 100). See docs/BALANCE.md.
   catch   : base catch chance with a plain Ancient Coin at full HP (0-1).
             Lower HP, better coins, ring bonuses and berries multiply it.
   flee    : chance the Uni runs away each time it breaks out of a coin
             (0-1), at full HP. Weakened Unis flee less (TUNING.lowHpFleeCut).
   run     : base chance that you get away when you press Run
   lvlBump : extra levels on top of your team's average level
   xp      : multiplier on XP earned from battling / catching it
   colour  : ring colour on the map and label colour in menus
   Roughly: 1 in 200 wild Unis is legendary, 1 in 40 epic, 1 in 11 rare. */
const RARITY = {
  common:    { label: "Common", symbol: "●",    weight: 62,  catch: 0.36,  flee: 0.07, run: 0.90, lvlBump: 0, xp: 1.0, colour: "#9aa4ad" },
  uncommon:  { label: "Uncommon", symbol: "◆",  weight: 26,  catch: 0.26,  flee: 0.10, run: 0.80, lvlBump: 0, xp: 1.2, colour: "#4fbf6a" },
  rare:      { label: "Rare", symbol: "★",      weight: 9,   catch: 0.17,  flee: 0.15, run: 0.70, lvlBump: 1, xp: 1.5, colour: "#3d8ef0" },
  epic:      { label: "Epic", symbol: "✦",      weight: 2.5, catch: 0.09,  flee: 0.22, run: 0.55, lvlBump: 2, xp: 2.0, colour: "#a956f0" },
  legendary: { label: "Legendary", symbol: "♛", weight: 0.5, catch: 0.045, flee: 0.30, run: 0.45, lvlBump: 3, xp: 3.0, colour: "#f0a020" },
};

/* ---------- Shiny Unis ------------------------------------------------
   odds   : 1 in N Unis is shiny. 4096 = extremely rare: a player who
            meets ~100 wild Unis an hour sees one about every 40 hours.
            Every shiny roll in the game (wild spawns, lures, starters)
            uses this one number. The dev panel can change it until
            reload, and has a "Force next spawn shiny" tool for testing.
   marker : colour of the sparkle badge shown everywhere a shiny is drawn
   greyTint : how colourful the automatic shiny of a grey, white or
            black Uni is (0-1), so it never looks like the normal one
   Each Uni's `shiny` block below sets its alternate colours.
   `icon` and `shinyIcon` (any Uni) point to 2D icons of your own:
   docs/ICONS.md.                                                      */
const SHINY = { odds: 4096, marker: "#ffd84a", label: "Shiny", greyTint: 0.5 };

/* ---------- Types & matchups ------------------------------------------
   TYPE_CHART[attacker][defender] = multiplier. Missing pairs are 1.
   2 = super effective, 0.5 = not very effective. There are no immunities.
   Balance rule: every type hits exactly 2 types super effectively and is
   hit super effectively by exactly 2 types, so no type is a free win or a
   dead weight. Beast is the plain "normal" type: it resists nothing.
     Fire   > Nature, Beast     Water  > Fire, Earth
     Nature > Water, Earth      Wind   > Nature, Shadow (clears the fog)
     Earth  > Fire, Pixel       Arcane > Pixel, Beast
     Shadow > Arcane, Water     Divine > Shadow, Arcane
     Pixel  > Divine, Wind      Beast  > Wind, Divine (the wolf that eats the sun)  */
const TYPES = {
  shadow: { label: "Shadow", colour: "#5b3a8c" },
  fire:   { label: "Fire",   colour: "#e8562a" },
  water:  { label: "Water",  colour: "#2b82d9" },
  nature: { label: "Nature", colour: "#3fa34d" },
  wind:   { label: "Wind",   colour: "#7fc8c8" },
  earth:  { label: "Earth",  colour: "#a07440" },
  arcane: { label: "Arcane", colour: "#c24fc8" },
  pixel:  { label: "Pixel",  colour: "#f0b400" },
  divine: { label: "Divine", colour: "#e8c35a" },
  beast:  { label: "Beast",  colour: "#a3826a" },
};
const TYPE_CHART = {
  fire:   { nature: 2, beast: 2, water: 0.5, earth: 0.5, fire: 0.5 },
  water:  { fire: 2, earth: 2, nature: 0.5, water: 0.5 },
  nature: { water: 2, earth: 2, fire: 0.5, wind: 0.5, nature: 0.5 },
  wind:   { nature: 2, shadow: 2, earth: 0.5, pixel: 0.5 },
  earth:  { fire: 2, pixel: 2, nature: 0.5, wind: 0.5 },
  arcane: { pixel: 2, beast: 2, shadow: 0.5, arcane: 0.5 },
  shadow: { arcane: 2, water: 2, divine: 0.5, shadow: 0.5 },
  divine: { shadow: 2, arcane: 2, divine: 0.5, pixel: 0.5 },
  pixel:  { divine: 2, wind: 2, earth: 0.5, pixel: 0.5 },
  beast:  { wind: 2, divine: 2, earth: 0.5, shadow: 0.5 },
};

/* ---------- Lands & factions ------------------------------------------
   Each land is one zone of the park map and one starting faction.
   x, y    : centre of the land on the 2000 x 2000 map
   area    : the walkable oval of the land { x, y, rx, ry } (map units, 2 per metre).
             Where two ovals overlap, the land whose centre is closer wins.
             Dec 23 they were widened so every landmark and the paths around it
             count as in the land (players were "Off the paths" inside the real
             Wizarding World). With live GPS at the park, TUNING.gpsMargin (25 m)
             past an oval or portal path still counts too. Portal paths (PORTALS)
             are drawn `width` wide but walkable `walkWidth` wide.
   decor   : map decorations scattered in the land (drawn in art.js)
   chest   : chest name, colours and loot table [itemId, weight, min, max].
             Each chest also gives TUNING.chestAlways, then rolls this table
             TUNING.chestRolls times (1-2). Weights are relative within one
             land. Every land's table is built the same way (weights add to
             ~90): Ancient Coins 22, the land's own coin 12, a better coin
             ~7, the land's food (55 HP) 12, Mend Tonic 8, Rally Feather 5,
             Calm Berry 9, plus stardust / lures / scrolls. That's ~2.8 coins
             and ~0.5 heal items per chest on average.
   battleBg: two colours for the battle backdrop                       */
const LANDS = {
  hub: {
    name: "Celestial Park", faction: "World Hopper", motto: "Gods and myths of the ancient world",
    x: 1000, y: 990, area: { x: 1000, y: 990, rx: 380, ry: 560 }, colour: "#e8c35a", ground: "#cfe3b6",
    decor: ["column", "column", "hedge", "constellation", "hedge"],
    battleBg: ["#1d2a5a", "#e8c35a"],
    chest: { name: "Starlit Urn", body: "#f2efe6", trim: "#d4a520", glow: "#fff2b0",
      loot: [["coin_ancient", 22, 2, 3], ["coin_gilded", 12, 1, 2], ["coin_sun", 10, 1, 2], ["tonic", 14, 1, 2],
             ["ambrosia", 4, 1, 1], ["feather", 8, 1, 1], ["stardust", 12, 1, 2], ["scroll_sunflare", 3, 1, 1], ["scroll_blessing", 4, 1, 1], ["scroll_cinder", 3, 1, 1]] },
  },
  gloom: {
    name: "Dark Universe", faction: "Monster", motto: "Classic monsters after dark",
    x: 600, y: 660, area: { x: 610, y: 660, rx: 260, ry: 250 }, colour: "#6b4a9b", ground: "#4a4458",
    decor: ["deadtree", "tomb", "tomb", "lamp", "deadtree"],   // the castle is now the Frankenstein Manor landmark
    battleBg: ["#120c1e", "#4a3570"],
    chest: { name: "Coffin Chest", body: "#2b2233", trim: "#9b7bd0", glow: "#c9a8ff",
      loot: [["coin_ancient", 22, 2, 3], ["coin_moon", 12, 1, 2], ["coin_gilded", 7, 1, 1], ["tea", 12, 1, 2],
             ["tonic", 8, 1, 2], ["feather", 5, 1, 1], ["smoke", 6, 1, 1], ["berry", 9, 1, 2], ["stardust", 6, 1, 1], ["scroll_dread", 4, 1, 1], ["scroll_lullaby", 3, 1, 1]] },
  },
  dragon: {
    name: "Isle of Berk", faction: "Dragon Tamer", motto: "Viking cliffs and wild dragons",
    x: 1520, y: 1300, area: { x: 1500, y: 1330, rx: 300, ry: 300 }, colour: "#d5672b", ground: "#7da36a",
    decor: ["pine", "rock", "longhouse", "pine", "sea", "rock"],
    battleBg: ["#3c6d8f", "#c9a066"],
    chest: { name: "Longship Chest", body: "#8a5a32", trim: "#c9c9c9", glow: "#ffb070",
      loot: [["coin_ancient", 22, 2, 3], ["coin_scale", 12, 1, 2], ["coin_gilded", 7, 1, 1], ["fish", 12, 1, 2],
             ["tonic", 8, 1, 2], ["feather", 5, 1, 1], ["berry", 9, 1, 2], ["lure", 5, 1, 1], ["stardust", 6, 1, 1], ["scroll_inferno", 3, 1, 1], ["scroll_cyclone", 3, 1, 1], ["scroll_spores", 3, 1, 1]] },
  },
  arcane: {
    name: "Wizarding World", faction: "Wizard", motto: "Magical beasts of folklore",
    x: 1500, y: 430, area: { x: 1490, y: 450, rx: 290, ry: 240 }, colour: "#b04fc8", ground: "#8f8a72",
    decor: ["crookedhouse", "lamp", "cauldron", "crookedhouse", "owltree"],
    battleBg: ["#2c1f45", "#b08ad8"],
    chest: { name: "Spellbook Trunk", body: "#5a2f6e", trim: "#e2c262", glow: "#f2a8ff",
      loot: [["coin_ancient", 22, 2, 3], ["coin_rune", 12, 1, 2], ["coin_gilded", 5, 1, 1], ["coin_relic", 2, 1, 1], ["tart", 12, 1, 2],
             ["tonic", 8, 1, 2], ["feather", 5, 1, 1], ["stardust", 8, 1, 2], ["berry", 9, 1, 2], ["scroll_rune", 4, 1, 1], ["scroll_bloom", 3, 1, 1], ["scroll_lullaby", 3, 1, 1]] },
  },
  pixel: {
    name: "Super Nintendo World", faction: "Gamer", motto: "Bouncy heroes from a bright game world",
    x: 590, y: 1260, area: { x: 590, y: 1260, rx: 260, ry: 250 }, colour: "#e8402a", ground: "#5ccb4c",
    decor: ["block", "hill", "flowerpix", "towerpix", "block", "cloudpix"],
    battleBg: ["#5fb8ff", "#5ccb4c"],
    chest: { name: "Loot Cube", body: "#3ad0f6", trim: "#1a4aa8", glow: "#b0f4ff",
      loot: [["coin_ancient", 22, 2, 3], ["coin_pixel", 12, 1, 2], ["coin_gilded", 7, 1, 1], ["bouncyberry", 12, 1, 2],
             ["tonic", 8, 1, 2], ["feather", 5, 1, 1], ["berry", 9, 1, 2], ["stardust", 8, 1, 2], ["lure", 5, 1, 1], ["scroll_glitch", 4, 1, 1], ["scroll_static", 3, 1, 1]] },
  },
};
/* Order the lands appear in the faction picker */
const LAND_ORDER = ["gloom", "dragon", "arcane", "pixel", "hub"];

/* ---------- Park layout -------------------------------------------------
   Positions come from the real park: each world sits where its rides are
   (ride coordinates from Coasterpedia), turned 45 degrees so the entrance
   is at the bottom like the official guest map. Real compass directions
   from the hub: Super Nintendo World south, Dark Universe west, Wizarding
   World north, Isle of Berk east, entrance south-east.
   Worlds never connect to each other; each is reached only by its portal
   path from the hub. The map is 2000 x 2000; 2 map units = 1 metre.     */
const PARK = {
  start: [1050, 1560],          // where new players appear (entrance plaza)
  heal: [1000, 990],            // walk here to heal your team (the carousel)
  plaza: { x: 1044, y: 1565, rx: 160, ry: 130 },   // walkable entrance plaza
  promenade: [[1055, 1660], [1020, 1400], [1000, 990], [1000, 560]],   // main walk, gate to hotel
  ring: 140,                    // radius of the path circling the heal spot
};
/* Portal paths from the hub (from) into each world (to). width = path width */
const PORTALS = [
  { land: "pixel",  from: [830, 1200], to: [700, 1240], width: 70, walkWidth: 140, name: "Pipe portal" },
  { land: "gloom",  from: [850, 770],  to: [720, 700],  width: 70, walkWidth: 140, name: "Gothic portal" },
  { land: "arcane", from: [1120, 620], to: [1380, 500], width: 70, walkWidth: 140, name: "Paris portal" },
  { land: "dragon", from: [1180, 1150], to: [1350, 1240], width: 70, walkWidth: 140, name: "Viking portal" },
];
/* Hub landmarks (drawn in art.js / models.js). label is shown on the map. */
const LANDMARKS = [
  { k: "gate",       x: 1060, y: 1680, s: 1.1 },
  { k: "clockspire", x: 1050, y: 1600, s: 1.1, label: "Chronos" },
  { k: "overlook",   x: 1020, y: 1400, s: 1,   label: "Luna Overlook" },
  { k: "carousel",   x: 1000, y: 990,  s: 1,   label: "Constellation Carousel" },
  { k: "pool",       x: 1000, y: 640,  s: 1.1, label: "Oculus Fountain" },
  { k: "hotel",      x: 980,  y: 420,  s: 1.2, label: "Helios Grand Hotel" },
  { k: "coaster",    x: 1330, y: 990,  s: 1,   label: "Stardust Racers" },
  { k: "pool",       x: 900,  y: 1180, s: 0.7 },
  { k: "pool",       x: 1100, y: 800,  s: 0.6 },
];
/* Real-world placement for the GPS version: the carousel's coordinates sit
   at the heal spot; 2 map units per metre; the map is turned 45 degrees.  */
const GEO = {
  anchorLat: 28.440373, anchorLon: -81.447799,   // Constellation Carousel
  anchorMap: [1000, 990],
  unitsPerMetre: 2,
  rotation: 45,                 // degrees: map "up" points north-west
  parkRadiusMetres: 700,        // farther than this from the anchor = not at the park
  maxAccuracyMetres: 60,        // GPS fixes vaguer than this don't move you if a good fix came in the last 20 s (stops indoor jumps)
};

/* ---------- 3D landmarks (models/landmarks/*.glb) ------------------------
   Big stylized set pieces that make each land look like its real
   counterpart: Frankenstein's manor on its crag, the Viking mead hall and
   harbour, the Ministry and its Paris / London streets, the castle
   mountain and volcano fortress, the carousel, twin coaster and hotel.
   They're our own low-poly evocations (tools/blender/make_landmarks.py),
   not replicas. docs/LANDMARKS.md explains how to move, add or remake one.

   WHERE (give one of these):
     lat, lon : real position (GPS). Turned into map units with GEO above,
                so it lines up with where players really stand.
     at       : [x, y] map position, for spots chosen by eye
     portal   : a land id: sits on that land's portal (PORTALS) and faces
                the hub, so you walk through it
   FACING:  face: "hub" turns the front toward the carousel; rot: degrees
            added on top (0 with no face = front points down the map).
   scale    : 1 = the size it was modelled at (1 unit = 5 m; players ~2)
   clear    : map units around it kept free of random trees and decor
   replaces : procedural props (PROPS keys in models.js, as used by
              LANDMARKS / PORTALS) within `replaceRadius` (default 120)
              that this model stands in for; they come back if the file
              can't load
   fallback : [propKey, size] drawn if the file can't load and nothing is
              replaced (optional)
   label    : optional floating name sign; labelY = its height (default 12)
   src      : where the position came from (keep it updated!). "OSM ..."
              = an OpenStreetMap object (© OpenStreetMap contributors,
              ODbL), read through Mapcarta on Dec 23 2026. "estimate" =
              placed from the official park map; check it on site.     */
const LANDMARK_MODELS = [
  /* ----- Celestial Park (hub) ----- */
  { id: "hub_carousel",    land: "hub", name: "Constellation Carousel", at: [1000, 990], scale: 1, clear: 60, replaces: ["carousel"],
    src: "GEO anchor (OSM way 931026584 is 28.440293,-81.447783, 9 m away)" },
  { id: "hub_stardust",    land: "hub", name: "Stardust Racers", lat: 28.441555, lon: -81.446542, face: "hub", scale: 1, clear: 140, replaces: ["coaster"],
    src: "OSM way 931026572 (Wikipedia: 28.441446,-81.446672). The real ride sprawls further than the model" },
  { id: "hub_hotel",       land: "hub", name: "Helios Grand Hotel", at: [980, 410], face: "hub", scale: 1, clear: 170, replaces: ["hotel"],
    src: "estimate: back of Celestial Park, at the end of the entrance-carousel axis (official park map)" },
  { id: "hub_chronos",     land: "hub", name: "Chronos", at: [1050, 1600], face: "hub", scale: 1, clear: 30, replaces: ["clockspire"],
    src: "estimate: by the entrance plaza (official park map)" },
  { id: "hub_fountain",    land: "hub", name: "Cosmos Fountain", lat: 28.441162, lon: -81.448434, scale: 1, clear: 40, replaces: ["pool"], replaceRadius: 90,
    src: "OSM way 932096590" },
  { id: "hub_astronomica", land: "hub", name: "Astronomica", lat: 28.440776, lon: -81.447943, face: "hub", scale: 0.8, clear: 35,
    src: "OSM way 1368857238" },

  /* ----- Dark Universe ----- */
  { id: "gloom_manor",     land: "gloom", name: "Frankenstein Manor", lat: 28.440751, lon: -81.450971, face: "hub", scale: 1, clear: 70, fallback: ["castle", 2.2], label: "Frankenstein Manor", labelY: 15.5,
    src: "OSM way 930971910 (Monsters Unchained, queued through the manor)" },
  { id: "gloom_village",   land: "gloom", name: "Darkmoor Village", lat: 28.440570, lon: -81.450100, face: "hub", scale: 1, clear: 55, fallback: ["crookedhouse", 1.5],
    src: "OSM node 12695695831 (a village shop)" },
  { id: "gloom_werewolf",  land: "gloom", name: "Curse of the Werewolf", lat: 28.439719, lon: -81.449711, face: "hub", scale: 0.8, clear: 60, fallback: ["deadtree", 1.6],
    src: "Coasterpedia 28.439719,-81.449711 (OSM way 1258038470: 28.439683,-81.449637)" },
  { id: "gloom_windmill",  land: "gloom", name: "Burning Windmill", lat: 28.439800, lon: -81.450500, face: "hub", scale: 1, clear: 30,
    src: "estimate (the land's burnt-windmill tavern)" },
  { id: "gloom_graveyard", land: "gloom", name: "Darkmoor Graveyard", at: [720, 545], face: "hub", scale: 1, clear: 40, fallback: ["tomb", 1.4],
    src: "estimate (atmosphere piece near the manor)" },
  { id: "gloom_portal",    land: "gloom", name: "Gothic gateway", portal: "gloom", scale: 1, clear: 30, replaces: ["portal"], replaceRadius: 10,
    src: "game portal (OSM way 1258038468, the real portal, is 28.440785,-81.449335, ~30 m north)" },

  /* ----- Isle of Berk ----- */
  { id: "berk_hall",       land: "dragon", name: "Great Mead Hall", lat: 28.440900, lon: -81.444800, face: "hub", scale: 1, clear: 60, fallback: ["longhouse", 2.4], label: "Great Hall", labelY: 10,
    src: "estimate: beside OSM node 12697787461 (Hiccup's Work Shop); the hall has no OSM position of its own" },
  { id: "berk_harbour",    land: "dragon", name: "Berk harbour", lat: 28.440374, lon: -81.445271, face: "hub", scale: 1, clear: 60, fallback: ["sea", 1.6],
    src: "OSM way 1368855256 (Fyre Drill, on the lagoon)" },
  { id: "berk_gliders",    land: "dragon", name: "Wing Gliders coaster", lat: 28.441251, lon: -81.444485, face: "hub", rot: 90, scale: 0.85, clear: 50,
    src: "Coasterpedia 28.441251,-81.444485 (OSM way 931026578)" },
  { id: "berk_rally",      land: "dragon", name: "Dragon Racer's Rally", lat: 28.441452, lon: -81.445338, face: "hub", scale: 1, clear: 35,
    src: "OSM node 11772447034 / Coasterpedia" },
  { id: "berk_stones",     land: "dragon", name: "Viking guardians", at: [1400, 1450], face: "hub", scale: 1, clear: 45,
    src: "estimate (the land's giant carved Vikings by the water)" },
  { id: "berk_arena",      land: "dragon", name: "Dragon arena", lat: 28.439581, lon: -81.444646, face: "hub", scale: 1, clear: 50,
    src: "OSM way 931026593 (The Untrainable Dragon show building)" },
  { id: "berk_gate",       land: "dragon", name: "Viking gate", portal: "dragon", scale: 1, clear: 30, replaces: ["portal"], replaceRadius: 10,
    src: "game portal" },

  /* ----- Wizarding World (Ministry) ----- */
  { id: "arcane_ministry", land: "arcane", name: "The Ministry", lat: 28.443753, lon: -81.448174, face: "hub", scale: 1, clear: 75, fallback: ["crookedhouse", 2.5], label: "The Ministry", labelY: 13,
    src: "OSM way 1286946961 (Battle at the Ministry); Coasterpedia 28.443783,-81.448060" },
  { id: "arcane_cirque",   land: "arcane", name: "Le Cirque", lat: 28.443348, lon: -81.447754, face: "hub", scale: 1, clear: 50,
    src: "OSM way 1286947372 (Le Cirque Arcanus)" },
  { id: "arcane_paris_row", land: "arcane", name: "Paris street", lat: 28.443100, lon: -81.448550, face: "hub", scale: 1, clear: 55, fallback: ["crookedhouse", 1.6],
    src: "estimate (the 1920s Paris street west of the Ministry)" },
  { id: "arcane_london_row", land: "arcane", name: "London street", at: [1610, 470], face: "hub", scale: 1, clear: 45, fallback: ["crookedhouse", 1.4],
    src: "estimate (the London side of the Ministry)" },
  { id: "arcane_place",    land: "arcane", name: "Place Cachée", at: [1385, 565], scale: 1, clear: 40,
    src: "estimate (the square between the portal and the Ministry)" },
  { id: "arcane_metro",    land: "arcane", name: "Métro entrance", portal: "arcane", scale: 1, clear: 25, replaces: ["portal"], replaceRadius: 10,
    src: "game portal (OSM way 1294624440, the real Métro-Floo portal, is 28.442028,-81.447702)" },

  /* ----- Super Nintendo World (generic platformer shapes only) ----- */
  { id: "pixel_castle",    land: "pixel", name: "Castle mountain", lat: 28.438872, lon: -81.448267, face: "hub", scale: 1, clear: 65, fallback: ["towerpix", 2],
    src: "Coasterpedia 28.438872,-81.448267 / OSM node 11922801231 (the ride that circles the mountain)" },
  { id: "pixel_fortress",  land: "pixel", name: "Volcano fortress", lat: 28.438288, lon: -81.447950, face: "hub", scale: 1, clear: 65, fallback: ["towerpix", 1.6],
    src: "OSM way 1285255355 (the kart ride's castle building; Coasterpedia's ride point is 28.438567,-81.447919)" },
  { id: "pixel_jungle",    land: "pixel", name: "Jungle cliff", lat: 28.437843, lon: -81.449055, face: "hub", scale: 0.85, clear: 60, fallback: ["hill", 1.6],
    src: "Coasterpedia 28.437843,-81.449055 (Mine-Cart Madness; OSM way 931026607)" },
  { id: "pixel_blocks",    land: "pixel", name: "Floating blocks", at: [570, 1270], face: "hub", scale: 1, clear: 30, fallback: ["block", 1.2],
    src: "estimate (atmosphere piece over the land's centre)" },
  { id: "pixel_pipe",      land: "pixel", name: "Warp pipe", portal: "pixel", scale: 1, clear: 30, replaces: ["portal"], replaceRadius: 10,
    src: "game portal" },
];


/* ---------- Map styles (one per faction) --------------------------------
   The whole map is redrawn in the look of your faction's land: the park
   map AND the real-world street map (colours for the street map are in
   WORLD_MAP.palette further down, under the same ids). The trainer, Unis,
   chests, landmarks and buildings always stay 3D; a style only tints and
   outlines them. Full guide: docs/MAP-THEMES.md.

   Basic fields (every style):
   sky     : [top, horizon] colours behind the map
   paper   : main ground colour         line : outline colour
   path    : walkway fill               wobble : hand-drawn line wobble (0 = ruler)
   pixel   : render resolution divider (1 = full detail, 2 = chunky pixels)
   tint    : how strongly each land keeps its own colour (0-1)
   night   : stars + night lights       font / labelInk : floating label font + colour
   sea     : water colour of the little sea props

   theme: { ... } turns on the hand-drawn look (js/themes.js). A style
   without it (hub) keeps the classic look. Theme fields:
   look     : which painter draws the park: "gloom" | "dragon" | "arcane" | "pixel"
              (a new style can reuse one with its own colours)
   ink / accent : main pen colour, second ink (trail dashes, runes, stains)
   land / lands : land fill on the park map (lands: { landId: colour } overrides one land)
   outside  : ground between the lands; also the street map's ground
   greenInk / waterInk : ink for the marks on parks + woods and on water (street map);
              water : the painted sea on the park map (Viking chart)
   grain    : paper / texture strength (0-1)       decor : decoration density (0 = none, 1 = normal)
   wobble   : how shaky hand-drawn edges are (map units)
   pathWidth / pathEdge : walkway width and ink edge (map units; 1 metre = 2)
   labelFont + label {fg, bg} : floating land/landmark signs; groundLabels: write land names on the ground
   light    : { sky, ground, hemi, sun, sunI } light colours/strengths: this is what tints the 3D models
   fog      : { colour, near, far } (near/far multiply the usual distances; smaller = foggier)
   outline  : ink outline colour on 3D models (Unis, trainer, props)
   modelTint: colour multiplied into the park's props and landmarks (not Unis or you); white = none
   vignette : { colour, strength } dark/brown screen edges (0 = off)
   compass  : draw a themed compass in the corner of the map screen
   world    : street-map texture settings: scale / decoScale (3D units per
              repeat of the pattern / sketch textures; 1 unit = 5 m; bigger =
              larger, sparser marks), grain [ground, water, green, road],
              waterInk / greenInk / decoInk / accentInk (0-1 strength of
              each drawn layer), roadInk (hatching on roads 0-1),
              roadScale (road width x), casing (road
              ink edge, metres), dots (trail marks along roads: every,
              size, colour, ring, kinds), bldInk (sketch hatching on walls 0-1)
   arcane-only: reveal {radius, soft, paper} ink draws itself in around
              you (3D units); footprints {colour, life, walkers}
   pixel-only : clouds (number of floating 3D clouds)                    */
const MAP_STYLES = {
  gloom: { sky: ['#1b1720', '#6b6556'], name: "Gothic ink sketch", paper: "#c9b994", line: "#1a1410", path: "#e2d6b8", wobble: 2.4, hatch: true, pixel: 1, tint: 0.12, night: false, labelInk: "#e8dcc0", font: "'IM Fell English', serif",
    theme: {
      look: "gloom", ink: "#1a1410", accent: "#9a1f24", outside: "#7d715f", land: "#b3a483",
      greenInk: "#1f2418", water: "#4a5a4a", waterInk: "#a8c47a",
      grain: 0.6, decor: 1, wobble: 5, pathWidth: 44, pathEdge: 6,
      labelFont: "'IM Fell English', serif", label: { fg: "#efe4c8", bg: "rgba(26,20,16,.86)" }, groundLabels: true,
      light: { sky: "#d9d6e6", ground: "#3a3242", hemi: 1.35, sun: "#efe6d2", sunI: 1.35 },
      fog: { colour: "#5d5d50", near: 0.7, far: 0.85 },
      outline: "#120e0c", modelTint: "#b4aca0", vignette: { colour: "#0d0a0a", strength: 0.55 }, compass: true,
      world: { scale: 100, decoScale: 170, grain: [0.55, 0.4, 0.45, 0.35], waterInk: 0.75, greenInk: 0.8, decoInk: 0.75, accentInk: 0.7, roadInk: 0.3, roadScale: 1, casing: 1.6,
        dots: null, bldInk: 0.45 },
    } },
  dragon: { sky: ['#6f9fbf', '#e2d2a8'], name: "Viking chart", paper: "#e3cfa0", line: "#3b2a1a", path: "#f3e6c3", wobble: 1.4, hatch: false, pixel: 1, tint: 0.3, night: false, labelInk: "#3b2a1a", font: "'Pirata One', serif", sea: "#8fb3ad",
    theme: {
      look: "dragon", ink: "#3b2a1a", accent: "#a33a22", outside: "#cdb784", land: "#e6d4a8",
      greenInk: "#4a5328", water: "#86aea7", waterInk: "#24434a",
      grain: 0.55, decor: 1, wobble: 4, pathWidth: 40, pathEdge: 6,
      labelFont: "'Pirata One', serif", label: { fg: "#3b2a1a", bg: "rgba(240,226,192,.93)" }, groundLabels: true,
      light: { sky: "#fff1d6", ground: "#8a6a48", hemi: 1.55, sun: "#ffe0b0", sunI: 1.6 },
      fog: { colour: "#d6c7a2", near: 1, far: 1 },
      outline: "#3b2a1a", modelTint: "#f2e0bc", vignette: { colour: "#4a2c12", strength: 0.32 }, compass: true,
      world: { scale: 100, decoScale: 160, grain: [0.55, 0.3, 0.45, 0.35], waterInk: 0.85, greenInk: 0.8, decoInk: 0.7, accentInk: 0.75, roadInk: 0, roadScale: 1, casing: 1.2,
        dots: { every: 9, size: 1.1, colour: "#a33a22", kinds: ["path", "track", "service", "minor"] }, bldInk: 0.2 },
    } },
  arcane: { sky: ['#3c2f52', '#e9dbb8'], name: "Living ink", paper: "#efe1bf", line: "#3a2418", path: "#f7edd5", wobble: 1.8, hatch: false, pixel: 1, tint: 0.16, night: false, labelInk: "#3a2418", font: "'IM Fell English', serif",
    theme: {
      look: "arcane", ink: "#3a2418", accent: "#7a2a3a", outside: "#e4d3ab", land: "#f1e4c4",
      greenInk: "#3a2418", water: "#c6cfc0", waterInk: "#3a2418",
      grain: 0.5, decor: 1, wobble: 2, pathWidth: 38, pathEdge: 3,
      labelFont: "italic 'IM Fell English', serif", label: { fg: "#3a2418", bg: "rgba(244,234,208,.93)" }, groundLabels: true,
      light: { sky: "#fff4e2", ground: "#7a6450", hemi: 1.6, sun: "#fff0d8", sunI: 1.5 },
      fog: { colour: "#e6d6b2", near: 1, far: 1 },
      outline: "#3a2418", modelTint: "#f4e4c4", vignette: { colour: "#5a3a1e", strength: 0.28 }, compass: true,
      reveal: { radius: 52, soft: 18, paper: "#eadbb6" },
      footprints: { colour: "#3a2418", life: 9, walkers: 3 },
      world: { scale: 100, decoScale: 150, grain: [0.5, 0.35, 0.4, 0.3], waterInk: 0.7, greenInk: 0.65, decoInk: 0.55, accentInk: 0.4, roadInk: 0.15, roadScale: 0.9, casing: 0.7,
        dots: { every: 6, size: 0.55, colour: "#3a2418", kinds: ["path", "track"] }, bldInk: 0.3 },
    } },
  pixel: { sky: ['#3fa9ff', '#c4ecff'], name: "Platform overworld", paper: "#5ccf4a", line: "#141414", path: "#f6d68a", wobble: 0, hatch: false, pixel: 2, tint: 1, night: false, labelInk: "#ffffff", font: "'Press Start 2P', monospace",
    theme: {
      look: "pixel", ink: "#141414", accent: "#ffffff", outside: "#4fc23e", land: "#7ad85e",
      lands: { hub: "#a6e678", gloom: "#8f78c8", dragon: "#f2a65a", arcane: "#d08ae6", pixel: "#ff7a5e" },   // each land's own bright colour
      greenInk: "#14601e", water: "#2f8ff0", waterInk: "#ffffff",
      grain: 0.5, decor: 1, wobble: 0, pathWidth: 48, pathEdge: 9,
      labelFont: "'Press Start 2P', monospace", label: { fg: "#ffffff", bg: "rgba(20,20,20,.9)" }, groundLabels: true,
      light: { sky: "#ffffff", ground: "#8aa0c0", hemi: 1.75, sun: "#ffffff", sunI: 1.7 },
      fog: { colour: "#c4ecff", near: 1.2, far: 1.2 },
      outline: "#141414", vignette: null, compass: true, clouds: 7,
      world: { scale: 60, decoScale: 120, grain: [0.6, 0.5, 0.55, 0.25], waterInk: 0.8, greenInk: 0.7, decoInk: 0.9, accentInk: 0.95, roadInk: 0.12, roadScale: 1.25, casing: 2.2,
        dots: { every: 14, size: 1.6, colour: "#ffffff", ring: "#141414", kinds: ["path", "track", "service", "minor", "tertiary", "secondary", "primary"] }, bldInk: 0 },
    } },
  hub: { name: "Star chart", paper: "#0f1838", line: "#e8c35a", path: "#2a3766", wobble: 0.6, hatch: false, pixel: 1, tint: 0.35, night: true, labelInk: "#f6e3a1", font: "'Cinzel', serif" },
};

/* ---------- Moves ------------------------------------------------------
   power  : 0 for a status move         acc : hit chance in %
   effect : optional. { heal: 0.5 } heals half max HP,
            { drain: 0.5 } heals half the damage dealt,
            { buff: "atk"|"def"|"spd", stages: 1 } raises your stat,
            { debuff: "atk"|"def"|"spd", stages: 1 } lowers the foe's,
            { priority: 1 } always goes first
   anyone : true lets a scroll teach it to any Uni (otherwise the Uni
            must share the move's type)
   POWER TIERS (keep new moves inside these so no move is a must-have)
     starter : 40-45 power, 100 acc
     middle  : 55-70 power (drain/debuff moves at the low end), 90-100 acc
     big     : 90-95 power, 85-90 acc (about 80 expected damage)
   A move's same-type bonus is x1.25, so a starter move of your own type
   (40 x 1.25 = 50) roughly matches an off-type middle move.            */
const MOVES = {
  bonk:        { name: "Bonk",            type: "beast",  power: 40, acc: 100 },
  pounce:      { name: "Quick Pounce",    type: "beast",  power: 40, acc: 100, effect: { priority: 1 } },
  fangfrenzy:  { name: "Fang Frenzy",     type: "beast",  power: 70, acc: 95, anyone: true },   // 75 -> 70: anyone can learn it and new players start with the scroll
  stampede:    { name: "Stampede",        type: "beast",  power: 90, acc: 90 },                 // new: Beast's big move (it had none)
  howl:        { name: "Big Howl",        type: "beast",  power: 0,  acc: 100, effect: { buff: "atk", stages: 1 } },
  hide:        { name: "Hide",            type: "beast",  power: 0,  acc: 100, effect: { buff: "def", stages: 1 } },

  nightnip:    { name: "Night Nip",       type: "shadow", power: 45, acc: 100 },
  shadebite:   { name: "Shade Bite",      type: "shadow", power: 65, acc: 100 },
  frightmask:  { name: "Fright Mask",     type: "shadow", power: 0,  acc: 100, effect: { debuff: "atk", stages: 1 } },
  drainkiss:   { name: "Drain Kiss",      type: "shadow", power: 55, acc: 100, effect: { drain: 0.5 } },
  dreadpulse:  { name: "Dread Pulse",     type: "shadow", power: 90, acc: 90 },

  ember:       { name: "Ember Puff",      type: "fire",   power: 40, acc: 100 },
  flamedash:   { name: "Flame Dash",      type: "fire",   power: 65, acc: 100 },
  inferno:     { name: "Inferno Roar",    type: "fire",   power: 95, acc: 85 },

  splash:      { name: "Splash Jet",      type: "water",  power: 40, acc: 100 },
  tidecrash:   { name: "Tide Crash",      type: "water",  power: 65, acc: 100 },   // 70 -> 65: other 100%-accurate middle moves are 65
  maelstrom:   { name: "Maelstrom",       type: "water",  power: 95, acc: 85 },

  leafflick:   { name: "Leaf Flick",      type: "nature", power: 40, acc: 100 },
  rootgrab:    { name: "Root Grab",       type: "nature", power: 55, acc: 100, effect: { drain: 0.5 } },
  shriek:      { name: "Root Shriek",     type: "nature", power: 0,  acc: 90,  effect: { debuff: "spd", stages: 2 } },
  bloomburst:  { name: "Bloom Burst",     type: "nature", power: 90, acc: 90 },

  gust:        { name: "Gust",            type: "wind",   power: 40, acc: 100 },
  skydive:     { name: "Sky Dive",        type: "wind",   power: 70, acc: 95 },
  tailwind:    { name: "Tailwind",        type: "wind",   power: 0,  acc: 100, effect: { buff: "spd", stages: 2 } },
  cyclone:     { name: "Cyclone",         type: "wind",   power: 90, acc: 90 },    // acc 85 -> 90: was the weakest big move

  pebble:      { name: "Pebble Toss",     type: "earth",  power: 40, acc: 100 },
  rockslam:    { name: "Rock Slam",       type: "earth",  power: 70, acc: 90 },
  stoneskin:   { name: "Stone Skin",      type: "earth",  power: 0,  acc: 100, effect: { buff: "def", stages: 2 } },
  quake:       { name: "Quake Stomp",     type: "earth",  power: 90, acc: 90 },    // acc 85 -> 90: was the weakest big move

  sparkle:     { name: "Sparkle Bolt",    type: "arcane", power: 45, acc: 100 },
  hexray:      { name: "Hex Ray",         type: "arcane", power: 55, acc: 100, effect: { debuff: "def", stages: 1 } },   // 70 -> 55: the defence drop always lands
  mirrorcharm: { name: "Mirror Charm",    type: "arcane", power: 0,  acc: 100, effect: { buff: "def", stages: 1 } },
  runestorm:   { name: "Rune Storm",      type: "arcane", power: 90, acc: 90 },

  bitblast:    { name: "Bit Blast",       type: "pixel",  power: 40, acc: 100 },
  combojump:   { name: "Combo Jump",      type: "pixel",  power: 65, acc: 100 },
  powerup:     { name: "Power-Up",        type: "pixel",  power: 0,  acc: 100, effect: { buff: "atk", stages: 2 } },
  megaglitch:  { name: "Mega Glitch",     type: "pixel",  power: 95, acc: 85 },

  halobeam:    { name: "Halo Beam",       type: "divine", power: 45, acc: 100 },   // 50 -> 45: starter moves are 40-45
  verdict:     { name: "Thunder Verdict", type: "divine", power: 75, acc: 90 },    // 80 -> 75: top of the middle tier
  blessing:    { name: "Blessing",        type: "divine", power: 0,  acc: 100, effect: { heal: 0.5 }, anyone: true },
  sunflare:    { name: "Sun Flare",       type: "divine", power: 95, acc: 85 },

  // status moves (Dec 24): any Uni can learn them from a scroll (chests, daily quest streaks)
  lullaby:     { name: "Lullaby",         type: "arcane", power: 0,  acc: 75,  effect: { status: "sleep" },     anyone: true },
  toxicspores: { name: "Toxic Spores",    type: "nature", power: 0,  acc: 90,  effect: { status: "poison" },    anyone: true },
  cinderspit:  { name: "Cinder Spit",     type: "fire",   power: 0,  acc: 85,  effect: { status: "burn" },      anyone: true },
  staticfuzz:  { name: "Static Fuzz",     type: "pixel",  power: 0,  acc: 90,  effect: { status: "paralysis" }, anyone: true },
};

/* ---------- Battle status effects (Dec 24; js/status.js, guide: docs/BATTLE-EFFECTS.md) ----------
   One status at a time per Uni. Every battle uses them: wild, leaders, group bosses, friend
   battles and auto battles. Messages: {u} becomes the Uni's name.
   tick       : share of max HP lost at the end of each turn (burn, poison)
   damageMult : the Uni's own hits do this much damage (burn)
   speedMult  : its Agility is multiplied by this (paralysis)
   skip       : chance it can't move on a turn (paralysis)
   turns      : [min, max] turns it sleeps, then wakes by itself
   thaw       : chance each turn to thaw; thawTypes: a move of these types thaws it at once
   immune     : Unis of these types can't get it
   catchMult  : a wild Uni with this status is this much easier to catch                                                */
const STATUS = {
  clearAfterBattle: true,          // statuses end with the battle (nothing carries onto the map)
  bossImmune: ["sleep", "freeze"], // group bosses fight the whole group: they can't be put to sleep or frozen
  list: {
    burn:      { label: "Burned",    short: "BRN", icon: "🔥", colour: "#e8642a", tick: 1 / 16, damageMult: 0.75, catchMult: 1.1, immune: ["fire"],
                 get: "{u} was burned!", hurt: "{u} is hurt by its burn!" },
    poison:    { label: "Poisoned",  short: "PSN", icon: "☠", colour: "#9a4fd0", tick: 1 / 8, catchMult: 1.1, immune: ["pixel"],
                 get: "{u} was poisoned!", hurt: "{u} is hurt by poison!" },
    sleep:     { label: "Asleep",    short: "SLP", icon: "💤", colour: "#6a7ab0", catchMult: 1.6, turns: [1, 3],
                 get: "{u} fell asleep!", still: "{u} is fast asleep.", end: "{u} woke up!" },
    paralysis: { label: "Paralysed", short: "PAR", icon: "⚡", colour: "#d4b020", speedMult: 0.5, skip: 0.25, catchMult: 1.3, immune: ["earth"],
                 get: "{u} is paralysed! It may not be able to move.", still: "{u} is paralysed! It can't move!" },
    freeze:    { label: "Frozen",    short: "FRZ", icon: "❄", colour: "#5ab8e0", thaw: 0.25, thawTypes: ["fire"], catchMult: 1.6, immune: ["water", "fire"],
                 get: "{u} was frozen solid!", still: "{u} is frozen solid!", end: "{u} thawed out!" },
  },
};
/* chances for existing moves to cause a status when they hit (move id -> { status, chance }).
   Add a line to give any move a status side effect. */
const STATUS_MOVES = {
  ember:      { status: "burn",      chance: 0.1 },
  flamedash:  { status: "burn",      chance: 0.2 },
  inferno:    { status: "burn",      chance: 0.3 },
  leafflick:  { status: "poison",    chance: 0.1 },
  rootgrab:   { status: "poison",    chance: 0.2 },
  bloomburst: { status: "poison",    chance: 0.2 },
  tidecrash:  { status: "freeze",    chance: 0.1 },
  maelstrom:  { status: "freeze",    chance: 0.15 },
  sparkle:    { status: "sleep",     chance: 0.1 },
  runestorm:  { status: "sleep",     chance: 0.1 },
  dreadpulse: { status: "sleep",     chance: 0.1 },
  bitblast:   { status: "paralysis", chance: 0.1 },
  combojump:  { status: "paralysis", chance: 0.15 },
  megaglitch: { status: "paralysis", chance: 0.25 },
  verdict:    { status: "paralysis", chance: 0.2 },
};

/* ---------- What a move does, in words (the "new move" screen; js/move-info.js, guide: docs/MOVES.md) ----------
   The game writes each line by itself from MOVES, STATUS_MOVES and STATUS above, so a changed number is
   right on the screen at once. Change the words here. {curly} parts are filled in for you: keep the ones you use.
   Check after an edit: node tools/check_moves.mjs (prints every move's line). Preview page: moves.html
   (Nothing here touches battles. Words belong here and not in MOVES: a change in MOVES stops friend battles
   between players until both have reloaded.)                                                                      */
const MOVE_INFO = {
  // your own line for one move, in place of the written one:  moveId: "A few plain words",
  custom: {},
  screen: {
    title: "New move for {uni}",
    pick: "Tap the move to forget",
    skip: "Don't learn",
    wait: "Pick a move",          // the right button until a move is tapped
    forget: "Forget {move}",      // ... and after
    power: "Power", hits: "Hits", // the two numbers; "Hits" = how often it lands
    noPower: "–",                 // shown as power for moves that do no damage
    bonus: "+25%",                // after the type when the Uni shares it (the bonus itself is in js/pvp.js)
    bonusHint: "+25% = same type as {uni}",   // what that means, shown once
    learned: "{uni} learned {move}! {what}",   // a Uni with a free place learns it by itself
    learnedMs: 4200,              // how long that line stays (a tap moves on in battle)
  },
  stats: { atk: "Attack", def: "Defence", spd: "Agility" },
  effects: {
    none: "No extra effect",
    priority: "Goes before normal moves",
    heal: "Heals {pct} of its full HP",
    drain: "Heals itself for {pct} of the damage",
    buff: "Raises its {stat} by {pct}",
    debuff: "Lowers the foe's {stat} by {pct}",
  },
  // sure = it always happens on a hit, maybe = only sometimes, means = what that does to the foe, shown in brackets (numbers from STATUS)
  status: {
    burn:      { sure: "Burns the foe",         maybe: "{chance} chance to burn",         means: "loses {tick} HP a turn, hits {weaker} weaker" },
    poison:    { sure: "Poisons the foe",       maybe: "{chance} chance to poison",       means: "loses {tick} HP a turn" },
    sleep:     { sure: "Puts the foe to sleep", maybe: "{chance} chance to cause sleep", means: "{turns} turns" },
    paralysis: { sure: "Paralyses the foe",     maybe: "{chance} chance to paralyse",     means: "{slower} less Agility, loses {skip} of its turns" },
    freeze:    { sure: "Freezes the foe",       maybe: "{chance} chance to freeze",       means: "can't move until it thaws" },
  },
};

/* ---------- Items ------------------------------------------------------
   ITEM KINDS
   catch   : a coin. `mult` multiplies the catch chance. `landBonus`
             multiplies again when the target's land matches `land`.
             Strength ladder: Ancient x1, a land coin x1.2 (x3 on its own
             land's Unis), Gilded x1.6, Relic x2.6.
   heal    : restores `amount` HP (999 = full) to one Uni
   revive  : brings a fainted Uni back with `amount` (0-1) of max HP
   teach   : a scroll that teaches the move `move`
   xp      : gives `amount` XP to one Uni
   lure    : calls `amount` extra wild Unis around you
   escape  : guaranteed escape from a battle
   berry   : feed during a catch: catch chance x`mult`, flee chance x`flee`
   rarity  : common | uncommon | rare | epic | legendary (RARITY above: its colour, symbol and word).
             Shown in the Bag, the coin list and chests. Only a label: drop odds are set by the loot tables.
             Missing = common. Evolution items and amulets set theirs in EVOLUTIONS.items and AMULETS.list.
   good    : (coins) what this coin is good at, in a few words. Shown in the Bag (the catch screen shows a
             symbol instead: the land's faction emblem for land coins, stars for the rest). Leave it out and
             the game writes one from mult and land.
   icon    : coin | potion | feather | scroll | dust | lantern | smoke |
             berry | food | cake  (drawn in art.js)                    */
const ITEMS = {
  coin_ancient: { name: "Ancient Coin",    kind: "catch", rarity: "common", mult: 1.0, good: "Everyday coin: fine for common Unis and weak ones", icon: "coin", colour: "#c9a04a", desc: "An old gold coin with a spiral sigil. Throw it at a weakened Uni and it pulls them inside." },
  coin_gilded:  { name: "Gilded Coin",     kind: "catch", rarity: "uncommon", mult: 1.6, good: "Stronger pull on any Uni", icon: "coin", colour: "#f0c94a", desc: "A brighter, stronger pull. Better for rare Unis." },
  coin_summit:  { name: "Summit Coin",     kind: "catch", rarity: "legendary", mult: 2.0, good: "Only for the leader or boss Uni you just beat", icon: "coin", colour: "#9ad8ff", bonusOnly: true, desc: "Given to you after beating a leader or a boss, only to catch its exclusive Uni. Unused ones fade away." },
  coin_relic:   { name: "Relic Coin",      kind: "catch", rarity: "epic", mult: 2.6, good: "Strongest pull on any Uni", icon: "coin", colour: "#7fe0d0", desc: "A coin older than the park itself. Very strong pull." },
  coin_moon:    { name: "Moonsilver Coin", kind: "catch", rarity: "uncommon", mult: 1.2, land: "gloom",  landBonus: 2.5, good: "Best on Dark Universe Unis", icon: "coin", colour: "#c8c8e0", desc: "Silver works best on creatures of the night." },
  coin_scale:   { name: "Scale Coin",      kind: "catch", rarity: "uncommon", mult: 1.2, land: "dragon", landBonus: 2.5, good: "Best on Isle of Berk Unis", icon: "coin", colour: "#d5672b", desc: "Pressed from a shed dragon scale. Strong on dragons." },
  coin_rune:    { name: "Rune Coin",       kind: "catch", rarity: "uncommon", mult: 1.2, land: "arcane", landBonus: 2.5, good: "Best on Wizarding World Unis", icon: "coin", colour: "#c24fc8", desc: "Etched with binding runes. Strong on magical beasts." },
  coin_pixel:   { name: "Pixel Coin",      kind: "catch", rarity: "uncommon", mult: 1.2, land: "pixel",  landBonus: 2.5, good: "Best on Super Nintendo World Unis", icon: "coin", colour: "#f6b31b", desc: "Goes 'bling'. Strong on Pixel Peaks Unis." },
  coin_sun:     { name: "Sun Coin",        kind: "catch", rarity: "uncommon", mult: 1.2, land: "hub",    landBonus: 2.5, good: "Best on Celestial Park Unis", icon: "coin", colour: "#ffde6b", desc: "Warm as morning. Strong on mythic Unis." },

  tonic:        { name: "Mend Tonic",      kind: "heal", rarity: "common", amount: 30,  icon: "potion", colour: "#ff6f7d", desc: "Restores 30 HP." },
  elixir:       { name: "Grand Elixir",    kind: "heal", rarity: "rare", amount: 999, icon: "potion", colour: "#ffd84a", desc: "Fully restores HP." },
  tea:          { name: "Nightshade Tea",  kind: "heal", rarity: "uncommon", amount: 55,  icon: "potion", colour: "#7b5bb0", desc: "A Nightfall brew. Restores 55 HP." },
  fish:         { name: "Smoked Fish",     kind: "heal", rarity: "uncommon", amount: 55,  icon: "food",   colour: "#c98a4a", desc: "Dragons and Unis alike love it. Restores 55 HP." },
  tart:         { name: "Starberry Tart",  kind: "heal", rarity: "uncommon", amount: 55,  icon: "cake",   colour: "#e37ad6", desc: "Fizzes on the tongue. Restores 55 HP." },
  bouncyberry:  { name: "Bouncy Berry",    kind: "heal", rarity: "uncommon", amount: 55,  icon: "berry",  colour: "#ff4f6a", desc: "Boing! Restores 55 HP." },
  ambrosia:     { name: "Ambrosia",        kind: "heal", rarity: "rare", amount: 999, icon: "cake",   colour: "#fff2b0", desc: "Food of the gods. Fully restores HP." },
  feather:      { name: "Rally Feather",   kind: "revive", rarity: "uncommon", amount: 0.5, icon: "feather", colour: "#ff9a3c", desc: "Revives a fainted Uni with half HP." },

  stardust:     { name: "Stardust",        kind: "xp", rarity: "uncommon", amount: 100, icon: "dust",    colour: "#bfe3ff", desc: "Gives a Uni 100 XP." },   // 60 -> 100: about half a level at level 10, a tenth at level 20
  lure:         { name: "Lantern Lure",    kind: "lure", rarity: "uncommon", amount: 3, icon: "lantern", colour: "#ffb347", desc: "Calls 3 wild Unis from the land you're standing in." },
  smoke:        { name: "Fog Bomb",        kind: "escape", rarity: "common", icon: "smoke",  colour: "#9aa4ad", desc: "Escape any wild battle." },
  berry:        { name: "Calm Berry",      kind: "berry", rarity: "common", mult: 1.5, flee: 0.5, icon: "berry", colour: "#6fd06f", desc: "Feed it during a catch: easier to catch, less likely to flee." },

  scroll_dread:    { name: "Scroll: Dread Pulse",  kind: "teach", rarity: "rare", move: "dreadpulse", icon: "scroll", colour: "#5b3a8c", desc: "Teaches Dread Pulse to a Shadow Uni." },
  scroll_inferno:  { name: "Scroll: Inferno Roar", kind: "teach", rarity: "rare", move: "inferno",    icon: "scroll", colour: "#e8562a", desc: "Teaches Inferno Roar to a Fire Uni." },
  scroll_lullaby:  { name: "Scroll: Lullaby",      kind: "teach", rarity: "rare", move: "lullaby",     icon: "scroll", colour: "#6a7ab0", desc: "Teaches Lullaby (puts the foe to sleep) to any Uni." },
  scroll_spores:   { name: "Scroll: Toxic Spores", kind: "teach", rarity: "rare", move: "toxicspores", icon: "scroll", colour: "#9a4fd0", desc: "Teaches Toxic Spores (poisons the foe) to any Uni." },
  scroll_cinder:   { name: "Scroll: Cinder Spit",  kind: "teach", rarity: "rare", move: "cinderspit",  icon: "scroll", colour: "#e8642a", desc: "Teaches Cinder Spit (burns the foe) to any Uni." },
  scroll_static:   { name: "Scroll: Static Fuzz",  kind: "teach", rarity: "rare", move: "staticfuzz",  icon: "scroll", colour: "#d4b020", desc: "Teaches Static Fuzz (paralyses the foe) to any Uni." },
  scroll_cyclone:  { name: "Scroll: Cyclone",      kind: "teach", rarity: "rare", move: "cyclone",    icon: "scroll", colour: "#7fc8c8", desc: "Teaches Cyclone to a Wind Uni." },
  scroll_rune:     { name: "Scroll: Rune Storm",   kind: "teach", rarity: "rare", move: "runestorm",  icon: "scroll", colour: "#c24fc8", desc: "Teaches Rune Storm to an Arcane Uni." },
  scroll_bloom:    { name: "Scroll: Bloom Burst",  kind: "teach", rarity: "rare", move: "bloomburst", icon: "scroll", colour: "#3fa34d", desc: "Teaches Bloom Burst to a Nature Uni." },
  scroll_glitch:   { name: "Scroll: Mega Glitch",  kind: "teach", rarity: "rare", move: "megaglitch", icon: "scroll", colour: "#f0b400", desc: "Teaches Mega Glitch to a Pixel Uni." },
  scroll_sunflare: { name: "Scroll: Sun Flare",    kind: "teach", rarity: "rare", move: "sunflare",   icon: "scroll", colour: "#e8c35a", desc: "Teaches Sun Flare to a Divine Uni." },
  scroll_blessing: { name: "Scroll: Blessing",     kind: "teach", rarity: "rare", move: "blessing",   icon: "scroll", colour: "#fff2b0", desc: "Teaches Blessing to any Uni." },
  scroll_fang:     { name: "Scroll: Fang Frenzy",  kind: "teach", rarity: "uncommon", move: "fangfrenzy", icon: "scroll", colour: "#a3826a", desc: "Teaches Fang Frenzy to any Uni." },
};

/* Items every new player starts with. 40 coins (was 15) carry a new player
   through the first hour even if they throw at healthy Unis and miss a lot. */
const START_ITEMS = { coin_ancient: 40, tonic: 5, berry: 2, feather: 1, smoke: 1, scroll_fang: 1 };

/* ---------- Unis -------------------------------------------------------
   base : hp / atk / def / spd at the core of the stat formula
   learnset : [level, moveId] — a Uni knows its newest 4 moves
   catch / flee : optional per-Uni overrides of the rarity values
   spawnWeight : optional. How often this Uni spawns compared with other
                 Unis of the same rarity in its land (default 1)      */
const UNIS = [
  /* ---------------- Nightfall Hollow (classic monsters) --------------- */
  { id: "vamplet", name: "Vamplet", land: "gloom", types: ["shadow"], rarity: "common", starter: true,
    dex: "A tiny count who bows before every bite. Sleeps upside down in coat pockets.",
    base: { hp: 48, atk: 55, def: 42, spd: 62 },
    learnset: [[1, "nightnip"], [1, "bonk"], [6, "drainkiss"], [11, "frightmask"], [16, "shadebite"], [24, "dreadpulse"]],
    look: { body: "round", ears: "bat", wings: "bat", top: "slick", mouth: "fang", eyes: "normal", extras: ["collar"],
      body_c: "#e9e1f2", belly: "#2b2233", accent: "#b0203c", extra: "#2b2233" },
    shiny: { body_c: "#c9f0e2", belly: "#1f3a5a", accent: "#ffd84a", extra: "#1f3a5a" } },
  { id: "stitchkin", name: "Stitchkin", land: "gloom", types: ["earth", "shadow"], rarity: "common", starter: true,
    dex: "Sewn together from spare toys on a stormy night. Lightning makes it giggle.",
    base: { hp: 62, atk: 52, def: 58, spd: 32 },
    learnset: [[1, "bonk"], [1, "pebble"], [6, "stoneskin"], [11, "nightnip"], [16, "rockslam"], [24, "quake"]],
    look: { body: "square", top: "flattop", pattern: "stitches", mouth: "grin", eyes: "sleepy", extras: ["bolts"],
      body_c: "#8fc07a", belly: "#7aa866", accent: "#2b2b2b", extra: "#9aa4ad" },
    shiny: { body_c: "#7fb0e0", belly: "#6a98c8", accent: "#3a2050", extra: "#ffd84a" } },
  { id: "howlpup", name: "Howlpup", land: "gloom", types: ["beast", "shadow"], rarity: "common", starter: true,
    dex: "Fluffs up to twice its size when the moon is full. Very good at hugs.",
    base: { hp: 52, atk: 60, def: 44, spd: 58 },
    learnset: [[1, "bonk"], [1, "nightnip"], [6, "howl"], [11, "pounce"], [16, "shadebite"], [24, "fangfrenzy"]],
    look: { body: "round", ears: "wolf", tail: "fluffy", mouth: "fang", eyes: "normal", extras: ["mane"],
      body_c: "#7a6a62", belly: "#cdbfae", accent: "#4a3c36" },
    shiny: { body_c: "#c9d4e8", belly: "#ffffff", accent: "#6f7fa8" } },
  { id: "wrapsy", name: "Wrapsy", land: "gloom", types: ["shadow", "earth"], rarity: "uncommon",
    dex: "Unwraps one bandage per century. It has a lot of centuries left.",
    base: { hp: 58, atk: 48, def: 64, spd: 38 },
    learnset: [[1, "pebble"], [1, "nightnip"], [8, "hide"], [13, "drainkiss"], [18, "rockslam"], [26, "dreadpulse"]],
    look: { body: "egg", pattern: "bandages", mouth: "o", eyes: "glow", extras: ["gem"],
      body_c: "#efe4c6", belly: "#efe4c6", accent: "#3a2a1a", eye: "#3fd0c9", extra: "#3fd0c9" },
    shiny: { body_c: "#3a3550", belly: "#3a3550", accent: "#ffd84a", eye: "#ff7ac0", extra: "#ff7ac0" } },
  { id: "wailwisp", name: "Wailwisp", land: "gloom", types: ["shadow"], rarity: "rare",
    dex: "Its wail sounds terrifying until you realise it is humming a lullaby.",
    base: { hp: 50, atk: 66, def: 40, spd: 72 },
    learnset: [[1, "nightnip"], [1, "frightmask"], [10, "drainkiss"], [15, "shadebite"], [22, "dreadpulse"]],
    look: { body: "tall", top: "nightcap", mouth: "o", eyes: "glow", tail: "serpent",
      body_c: "#cfe8ff", belly: "#eaf5ff", accent: "#6f8fbf", eye: "#2b3b6a", extra: "#6f8fbf" },
    shiny: { body_c: "#ffd0ea", belly: "#fff0f8", accent: "#c0508f", eye: "#5a1f40", extra: "#c0508f" } },
  { id: "grimlord", name: "Count Grimdusk", land: "gloom", types: ["shadow", "divine"], rarity: "legendary",
    dex: "The oldest Uni in the Hollow. Throws a ball every midnight and nobody ever leaves early.",
    base: { hp: 78, atk: 84, def: 70, spd: 76 },
    learnset: [[1, "drainkiss"], [1, "frightmask"], [1, "shadebite"], [20, "dreadpulse"], [28, "verdict"]],
    look: { body: "round", ears: "bat", wings: "bat", top: "crown", mouth: "fang", eyes: "glow", extras: ["collar", "cape"],
      body_c: "#d8cde8", belly: "#1a1222", accent: "#8a0f2a", eye: "#ff3b5c", extra: "#1a1222" },
    shiny: { body_c: "#f2e6c0", belly: "#0f2a3a", accent: "#ffd84a", eye: "#4fe0ff", extra: "#0f2a3a" } },

  /* ---------------- Emberreach Isles (dragons) ------------------------ */
  { id: "emberwing", name: "Emberwing", land: "dragon", types: ["fire"], rarity: "common", starter: true,
    dex: "Sneezes sparks when excited. Keep it away from paper maps.",
    base: { hp: 50, atk: 62, def: 44, spd: 56 },
    learnset: [[1, "ember"], [1, "bonk"], [6, "howl"], [11, "flamedash"], [16, "skydive"], [24, "inferno"]],
    look: { body: "round", horns: "dragon", wings: "dragon", tail: "dragon", pattern: "scales", mouth: "smile", eyes: "normal",
      body_c: "#e8562a", belly: "#ffcf7a", accent: "#8a2a10" },
    shiny: { body_c: "#3a3a46", belly: "#ff8a3a", accent: "#1a1a22" } },
  { id: "tidefang", name: "Tidefang", land: "dragon", types: ["water"], rarity: "common", starter: true,
    dex: "Surfs the waves on its own tail. Collects shiny shells.",
    base: { hp: 56, atk: 54, def: 52, spd: 50 },
    learnset: [[1, "splash"], [1, "bonk"], [6, "hide"], [11, "tidecrash"], [16, "rootgrab"], [24, "maelstrom"]],
    look: { body: "egg", ears: "fin", tail: "serpent", pattern: "scales", mouth: "fang", eyes: "normal",
      body_c: "#2b82d9", belly: "#a8e0ff", accent: "#14508f" },
    shiny: { body_c: "#e86aa8", belly: "#ffd6ea", accent: "#9a2a64" } },
  { id: "gustail", name: "Gustail", land: "dragon", types: ["wind"], rarity: "common", starter: true,
    dex: "So light that a sneeze sends it across the island. Loves kites.",
    base: { hp: 46, atk: 52, def: 40, spd: 78 },
    learnset: [[1, "gust"], [1, "pounce"], [6, "tailwind"], [11, "skydive"], [16, "flamedash"], [24, "cyclone"]],
    look: { body: "round", horns: "small", wings: "feather", tail: "bolt", mouth: "smile", eyes: "normal", extras: ["scarf"],
      body_c: "#9be0d8", belly: "#ffffff", accent: "#e85a5a" },
    shiny: { body_c: "#ffe27a", belly: "#ffffff", accent: "#5a6ae8" } },
  { id: "boulderback", name: "Boulderback", land: "dragon", types: ["earth"], rarity: "uncommon",
    dex: "Naps so long that moss grows on its back. Wakes up for snacks only.",
    base: { hp: 72, atk: 60, def: 76, spd: 22 },
    learnset: [[1, "pebble"], [1, "bonk"], [8, "stoneskin"], [13, "rockslam"], [20, "quake"]],
    look: { body: "blob", horns: "ram", tail: "dragon", pattern: "spots", mouth: "smile", eyes: "sleepy", top: "sprout",
      body_c: "#9a8a76", belly: "#d8cbb4", accent: "#5c8a3a" },
    shiny: { body_c: "#6a7a9a", belly: "#c8d4e8", accent: "#e8a03a" } },
  { id: "voltwing", name: "Voltwing", land: "dragon", types: ["wind", "fire"], rarity: "epic",
    dex: "Only shows up during thunderstorms. Its wingbeats crackle.",
    base: { hp: 58, atk: 78, def: 52, spd: 90 },
    learnset: [[1, "gust"], [1, "ember"], [10, "tailwind"], [16, "skydive"], [22, "cyclone"], [28, "inferno"]],
    look: { body: "egg", horns: "dragon", wings: "dragon", tail: "bolt", pattern: "stripes", mouth: "fang", eyes: "glow",
      body_c: "#2a2f4a", belly: "#5a6aa8", accent: "#ffe14a", eye: "#ffe14a" },
    shiny: { body_c: "#f2f2f2", belly: "#c8e8ff", accent: "#3a8aff", eye: "#3a8aff" } },
  { id: "skyking", name: "Frostcrown", land: "dragon", types: ["water", "wind"], rarity: "legendary",
    dex: "The great dragon of the northern sea. Every flake of snow is one of its sighs.",
    base: { hp: 86, atk: 80, def: 78, spd: 70 },
    learnset: [[1, "tidecrash"], [1, "skydive"], [1, "hide"], [20, "maelstrom"], [28, "cyclone"]],
    look: { body: "round", horns: "antler", wings: "dragon", tail: "dragon", pattern: "scales", top: "crown", mouth: "smile", eyes: "glow",
      body_c: "#dff4ff", belly: "#ffffff", accent: "#4fa8e0", eye: "#4fa8e0" },
    shiny: { body_c: "#1f2240", belly: "#3a3f70", accent: "#ffd84a", eye: "#ffd84a" } },

  /* ---------------- Spellstone Village (magical beasts) --------------- */
  { id: "hootome", name: "Hootome", land: "arcane", types: ["arcane", "wind"], rarity: "common", starter: true,
    dex: "A bookish owl who delivers letters to the wrong house on purpose, for the gossip.",
    base: { hp: 50, atk: 52, def: 46, spd: 64 },
    learnset: [[1, "sparkle"], [1, "gust"], [6, "mirrorcharm"], [11, "skydive"], [16, "hexray"], [24, "runestorm"]],
    look: { body: "round", ears: "cat", wings: "feather", mouth: "beak", eyes: "normal", top: "wizard", extras: ["glasses"],
      body_c: "#a88a6a", belly: "#f2e6cf", accent: "#3d2a5a", extra: "#3d2a5a" },
    shiny: { body_c: "#f2f2f2", belly: "#ffffff", accent: "#1f5a8a", extra: "#1f5a8a" } },
  { id: "mandrook", name: "Mandrook", land: "arcane", types: ["nature", "arcane"], rarity: "common", starter: true,
    dex: "Pulled up from a pot, it screams. Tucked back in, it snores.",
    base: { hp: 54, atk: 50, def: 54, spd: 46 },
    learnset: [[1, "leafflick"], [1, "sparkle"], [6, "shriek"], [11, "rootgrab"], [16, "hexray"], [24, "bloomburst"]],
    look: { body: "egg", top: "sprout", mouth: "o", eyes: "sleepy", pattern: "spots",
      body_c: "#d9b08a", belly: "#efd2b0", accent: "#3fa34d" },
    shiny: { body_c: "#b0a8e8", belly: "#dcd8ff", accent: "#e85aa0" } },
  { id: "griffling", name: "Griffling", land: "arcane", types: ["beast", "wind"], rarity: "common", starter: true,
    dex: "Half kitten, half eagle, all mischief. Guards anything shiny.",
    base: { hp: 52, atk: 60, def: 48, spd: 58 },
    learnset: [[1, "bonk"], [1, "gust"], [6, "pounce"], [11, "skydive"], [16, "fangfrenzy"], [24, "cyclone"]],
    look: { body: "round", ears: "cat", wings: "feather", tail: "fluffy", mouth: "beak", eyes: "normal",
      body_c: "#e8c07a", belly: "#ffffff", accent: "#a8702a" },
    shiny: { body_c: "#5a5a6a", belly: "#d8d8e8", accent: "#ff6a8a" } },
  { id: "glimmerhoof", name: "Glimmerhoof", land: "arcane", types: ["arcane", "divine"], rarity: "rare",
    dex: "Leaves glittering hoofprints that last until sunrise.",
    base: { hp: 58, atk: 58, def: 54, spd: 66 },
    learnset: [[1, "sparkle"], [1, "halobeam"], [10, "mirrorcharm"], [15, "hexray"], [20, "blessing"], [26, "runestorm"]],
    look: { body: "egg", horns: "uni", ears: "round", tail: "fluffy", mouth: "smile", eyes: "star", extras: ["mane"],
      body_c: "#ffffff", belly: "#f2eaff", accent: "#c48af2", eye: "#7a3fb0" },
    shiny: { body_c: "#2a2440", belly: "#3a3460", accent: "#ffd84a", eye: "#ffd84a" } },
  { id: "flarefeather", name: "Flarefeather", land: "arcane", types: ["fire", "divine"], rarity: "epic",
    dex: "When it grows tired it bursts into sparks and hatches again, a little sleepier.",
    base: { hp: 62, atk: 76, def: 54, spd: 78 },
    learnset: [[1, "ember"], [1, "halobeam"], [12, "flamedash"], [18, "blessing"], [24, "inferno"], [30, "sunflare"]],
    look: { body: "round", wings: "feather", tail: "flame", top: "crest", mouth: "beak", eyes: "glow",
      body_c: "#ff7a2a", belly: "#ffd86a", accent: "#c8281a", eye: "#fff2a0" },
    shiny: { body_c: "#3ac8ff", belly: "#c8f2ff", accent: "#1a5ac8", eye: "#ffffff" } },
  { id: "basiliss", name: "Basiliss", land: "arcane", types: ["shadow", "nature"], rarity: "legendary",
    dex: "King of serpents. It wears sunglasses so nobody turns to stone by accident.",
    base: { hp: 80, atk: 86, def: 72, spd: 68 },
    learnset: [[1, "rootgrab"], [1, "shadebite"], [1, "frightmask"], [20, "bloomburst"], [28, "dreadpulse"]],
    look: { body: "tall", tail: "serpent", top: "crown", pattern: "scales", mouth: "fang", eyes: "glow", extras: ["glasses"],
      body_c: "#3fa34d", belly: "#c8e89a", accent: "#1f5a2a", eye: "#ffe14a", extra: "#1a1a1a" },
    shiny: { body_c: "#c8a83a", belly: "#fff2b0", accent: "#6a4a10", eye: "#ff3a3a", extra: "#1a1a1a" } },

  /* ---------------- Pixel Peaks (platformer heroes) ------------------- */
  { id: "hopspring", name: "Hopspring", land: "pixel", types: ["nature", "pixel"], rarity: "common", starter: true,
    dex: "Its ears are springs. One good hop and it can clear a whole level.",
    base: { hp: 54, atk: 52, def: 50, spd: 56 },
    learnset: [[1, "leafflick"], [1, "bitblast"], [6, "powerup"], [11, "combojump"], [16, "rootgrab"], [24, "bloomburst"]],
    look: { body: "blob", ears: "long", mouth: "cat", eyes: "pixel", pattern: "spots",
      body_c: "#ff9ccc", belly: "#ffe0ef", accent: "#3fae5a" },
    shiny: { body_c: "#9cf0ff", belly: "#e0fbff", accent: "#f0a020" } },
  { id: "bitknight", name: "Bitknight", land: "pixel", types: ["pixel", "earth"], rarity: "common", starter: true,
    dex: "A tiny hero made of exactly 64 pixels. Saves the day twice before lunch.",
    base: { hp: 56, atk: 60, def: 56, spd: 44 },
    learnset: [[1, "bitblast"], [1, "pebble"], [6, "stoneskin"], [11, "combojump"], [16, "rockslam"], [24, "megaglitch"]],
    look: { body: "square", top: "viking", mouth: "smile", eyes: "pixel", extras: ["scarf"],
      body_c: "#5a8aff", belly: "#a8c4ff", accent: "#c8c8c8", extra: "#e8402a" },
    shiny: { body_c: "#2a2a2a", belly: "#6a6a6a", accent: "#ffd84a", extra: "#ffd84a" } },
  { id: "jumpjelly", name: "Jumpjelly", land: "pixel", types: ["water", "pixel"], rarity: "common", starter: true,
    dex: "Wobbles to the beat of any song. Tastes like grape (do not check).",
    base: { hp: 60, atk: 48, def: 46, spd: 60 },
    learnset: [[1, "splash"], [1, "bitblast"], [6, "hide"], [11, "combojump"], [16, "tidecrash"], [24, "megaglitch"]],
    look: { body: "blob", ears: "round", mouth: "cat", eyes: "pixel", pattern: "pixels",
      body_c: "#9a5af0", belly: "#c8a8ff", accent: "#5a2ab0" },
    shiny: { body_c: "#5af0a0", belly: "#c8ffe0", accent: "#1a8a50" } },
  { id: "cloudrush", name: "Cloudrush", land: "pixel", types: ["wind", "pixel"], rarity: "uncommon",
    dex: "Races the other clouds every afternoon and always claims it won.",
    base: { hp: 50, atk: 54, def: 46, spd: 80 },
    learnset: [[1, "gust"], [1, "bitblast"], [8, "tailwind"], [13, "combojump"], [18, "skydive"], [26, "megaglitch"]],
    look: { body: "blob", top: "cloud", mouth: "grin", eyes: "pixel", extras: ["glasses"],
      body_c: "#ffffff", belly: "#e8f2ff", accent: "#5fb8ff", extra: "#1a1a1a" },
    shiny: { body_c: "#ffd0e8", belly: "#fff0f8", accent: "#ff6ab0", extra: "#1a1a1a" } },
  { id: "blockbo", name: "Blockbo", land: "pixel", types: ["earth", "pixel"], rarity: "rare",
    dex: "Stacks itself into towers to see over the hills. Usually topples over.",
    base: { hp: 70, atk: 58, def: 74, spd: 30 },
    learnset: [[1, "pebble"], [1, "bitblast"], [10, "stoneskin"], [15, "rockslam"], [20, "powerup"], [26, "quake"]],
    look: { body: "square", pattern: "pixels", mouth: "grin", eyes: "pixel", ears: "none",
      body_c: "#ff8a3a", belly: "#ffc89a", accent: "#a8420c" },
    shiny: { body_c: "#3ad0f6", belly: "#a8f0ff", accent: "#0c5aa8" } },
  { id: "hiscore", name: "Champion Blip", land: "pixel", types: ["pixel", "divine"], rarity: "legendary",
    dex: "The high-score champion of Pixel Peaks. Nobody has ever seen it lose a life.",
    base: { hp: 76, atk: 88, def: 66, spd: 86 },
    learnset: [[1, "combojump"], [1, "powerup"], [1, "halobeam"], [20, "megaglitch"], [28, "sunflare"]],
    look: { body: "square", top: "crown", mouth: "grin", eyes: "star", extras: ["scarf"], pattern: "pixels",
      body_c: "#ff7ac0", belly: "#ffd0ea", accent: "#7a3af0", eye: "#1a1a1a", extra: "#3ad0f6" },
    shiny: { body_c: "#2a2a3a", belly: "#4a4a6a", accent: "#ffd84a", eye: "#ffd84a", extra: "#ffd84a" } },

  /* ---------------- Celestial Gardens (gods & myths) ------------------ */
  { id: "anubun", name: "Anubun", land: "hub", types: ["shadow", "divine"], rarity: "common", starter: true,
    dex: "Weighs everyone's heart against a feather. Everyone passes. It just likes the ceremony.",
    base: { hp: 52, atk: 58, def: 50, spd: 56 },
    learnset: [[1, "halobeam"], [1, "nightnip"], [6, "frightmask"], [11, "shadebite"], [16, "verdict"], [24, "dreadpulse"]],
    look: { body: "egg", ears: "jackal", mouth: "smile", eyes: "normal", extras: ["collar", "gem"],
      body_c: "#2a2a34", belly: "#3a3a46", accent: "#e8c35a", extra: "#2b8ad9" },
    shiny: { body_c: "#f2ead8", belly: "#ffffff", accent: "#2b8ad9", extra: "#e8c35a" } },
  { id: "rakit", name: "Ra-kit", land: "hub", types: ["fire", "divine"], rarity: "common", starter: true,
    dex: "Rides the sun across the sky every day and naps through every sunset.",
    base: { hp: 50, atk: 60, def: 46, spd: 60 },
    learnset: [[1, "ember"], [1, "halobeam"], [6, "howl"], [11, "flamedash"], [16, "blessing"], [24, "sunflare"]],
    look: { body: "round", top: "sundisc", mouth: "beak", eyes: "normal", wings: "feather",
      body_c: "#ffb84a", belly: "#ffe8b0", accent: "#e8402a" },
    shiny: { body_c: "#c8b8ff", belly: "#f2ecff", accent: "#5a3ae8" } },
  { id: "boltlet", name: "Boltlet", land: "hub", types: ["divine", "wind"], rarity: "common", starter: true,
    dex: "Throws tiny lightning bolts when it's grumpy. Calm it down with grapes.",
    base: { hp: 54, atk: 62, def: 46, spd: 56 },
    learnset: [[1, "halobeam"], [1, "gust"], [6, "powerup"], [11, "skydive"], [16, "verdict"], [24, "cyclone"]],
    look: { body: "round", top: "laurel", mouth: "grin", eyes: "normal", extras: ["mane"], tail: "bolt",
      body_c: "#f2f2f8", belly: "#ffffff", accent: "#5a9ae8", extra: "#e8c35a" },
    shiny: { body_c: "#3a3448", belly: "#5a5070", accent: "#ffe14a", extra: "#ffe14a" } },
  { id: "kitsuko", name: "Kitsuko", land: "hub", types: ["arcane", "fire"], rarity: "uncommon",
    dex: "A fox spirit that grows a new tail for every prank that lands.",
    base: { hp: 50, atk: 60, def: 46, spd: 72 },
    learnset: [[1, "ember"], [1, "sparkle"], [8, "mirrorcharm"], [13, "flamedash"], [18, "hexray"], [26, "runestorm"]],
    look: { body: "egg", ears: "cat", tail: "fox", mouth: "cat", eyes: "sleepy", extras: ["whiskers"],
      body_c: "#ffffff", belly: "#ffffff", accent: "#e8562a", extra: "#e8562a" },
    shiny: { body_c: "#1f2040", belly: "#2a2c58", accent: "#5ae0ff", extra: "#5ae0ff" } },
  { id: "gorgie", name: "Gorgie", land: "hub", types: ["earth", "shadow"], rarity: "rare",
    dex: "Its hair snakes all want to be the one who says hello first.",
    base: { hp: 60, atk: 64, def: 62, spd: 50 },
    learnset: [[1, "pebble"], [1, "nightnip"], [10, "frightmask"], [15, "rockslam"], [20, "shadebite"], [26, "quake"]],
    look: { body: "round", top: "snakes", mouth: "smile", eyes: "glow", pattern: "scales",
      body_c: "#a8d8a0", belly: "#e0f2d8", accent: "#3a8a4a", eye: "#e8402a" },
    shiny: { body_c: "#f0b0d0", belly: "#ffe0f0", accent: "#a83a7a", eye: "#2a8ad9" } },
  { id: "quetzi", name: "Quetzi", land: "hub", types: ["wind", "divine"], rarity: "epic",
    dex: "A feathered serpent who loops through rainbows to keep them bright.",
    base: { hp: 64, atk: 74, def: 58, spd: 80 },
    learnset: [[1, "gust"], [1, "halobeam"], [12, "tailwind"], [18, "skydive"], [24, "verdict"], [30, "cyclone"]],
    look: { body: "tall", wings: "feather", tail: "serpent", top: "crest", pattern: "scales", mouth: "smile", eyes: "normal",
      body_c: "#3ac89a", belly: "#c8f2e0", accent: "#e8402a" },
    shiny: { body_c: "#e85ab0", belly: "#ffd8ee", accent: "#3a6ae8" } },
  { id: "fenrikin", name: "Fenrikin", land: "hub", types: ["beast", "divine"], rarity: "legendary",
    dex: "A wolf so big in the old tales that it could swallow the moon. This one prefers snacks.",
    base: { hp: 84, atk: 90, def: 66, spd: 74 },
    learnset: [[1, "fangfrenzy"], [1, "howl"], [1, "halobeam"], [20, "verdict"], [28, "sunflare"]],
    look: { body: "round", ears: "wolf", tail: "fluffy", top: "halo", mouth: "fang", eyes: "glow", extras: ["mane"], pattern: "stars",
      body_c: "#3a4a7a", belly: "#c8d4ff", accent: "#e8c35a", eye: "#ffe14a" },
    shiny: { body_c: "#f2f2f2", belly: "#ffffff", accent: "#ff7a3a", eye: "#3a8aff" } },
];

/* ---------- The bigger roster (compact rows) ------------------------------
   Same Unis, written one per line so the list stays easy to scan and edit:
   [ id, name, land, "types", rarity, "hp atk def spd",
     "body ears horns wings tail top pattern mouth eyes extras",
     "body belly accent eye extra", dex ]
   Use - for "none" in the look. extras can list several with commas
   (scarf,gem). Colours after the first three are optional.
   Shiny colours are made automatically by shifting the hue; add an
   optional 10th field "body belly accent" to pick them yourself.
   Moves are filled in automatically from the Uni's types (see AUTO_MOVES),
   or add an 11th field like [[1,"bonk"],[12,"shadebite"]].              */
const MORE_UNIS = [
  /* ---------------- Dark Universe (24 more) ---------------- */
  ["batling", "Batling", "gloom", "shadow wind", "common", "44 50 38 74", "round bat - bat - - - fang normal -", "#5a4a7a #c8b8e8 #ff6a8a", "Hangs upside down from gas lamps and squeaks hello."],
  ["gargoylet", "Gargoylet", "gloom", "earth shadow", "common", "56 50 62 28", "square - small bat - - spots grin glow -", "#8a8a96 #b8b8c4 #4a4a56 #ff8a3a", "Sits perfectly still on rooftops all day, then dances at night."],
  ["ghoulie", "Ghoulie", "gloom", "shadow", "common", "48 54 42 52", "egg - - - - - - o glow -", "#a8d8a0 #d8f2d0 #3a6a3a #ff3a5a", "Wanders cemeteries looking for anyone who wants a hug."],
  ["pumpkid", "Pumpkid", "gloom", "nature fire", "common", "52 50 48 46", "round - - - - pumpkin - grin glow -", "#f08a2a #ffc87a #8a3a10 #ffe14a", "Glows brighter the more you compliment it."],
  ["ravenwick", "Ravenwick", "gloom", "wind shadow", "common", "44 54 38 70", "round - - feather - - - beak normal -", "#2a2a3a #4a4a5a #8a6ab0", "Collects lost buttons and gives them back on Tuesdays."],
  ["cryptmouse", "Cryptmouse", "gloom", "beast shadow", "common", "42 48 40 72", "round round - - serpent - - cat normal whiskers", "#8a8a9a #d8d8e0 #5a5a6a", "Lives in old crypts and knows every secret passage."],
  ["lanternling", "Lanternling", "gloom", "fire shadow", "common", "46 56 40 56", "tall - - - flame flame - smile glow -", "#3a3a4a #ffd86a #ff8a2a #ffe14a", "A will-o'-wisp that leads lost travellers home, the long way round."],
  ["cobwebber", "Cobwebber", "gloom", "beast shadow", "common", "48 52 46 54", "round antenna - - - - spots fang glow -", "#3a2a4a #6a5a7a #c8c8e0 #ff3a5a", "Spins webs shaped like doilies. Very proud of them."],
  ["candlewick", "Candlewick", "gloom", "fire", "common", "44 58 38 58", "tall - - - - flame - o sleepy -", "#f6efe0 #ffffff #ff8a2a", "A living candle. Tries very hard not to melt."],
  ["bonebun", "Bonebun", "gloom", "shadow beast", "uncommon", "50 58 48 62", "round long - - fluffy - stripes grin glow -", "#f2f0e8 #ffffff #2a2a34 #3a3a4a", "A skeleton bunny. Rattles happily when it hops."],
  ["bogling", "Bogling", "gloom", "water shadow", "uncommon", "62 56 58 40", "blob fin - - - - scales smile normal -", "#4a7a5a #8ab88a #2a4a3a", "Lives at the bottom of foggy swamps and sings to the frogs."],
  ["hollowcloak", "Hollowcloak", "gloom", "shadow", "uncommon", "48 62 44 66", "tall - - - - hood - o glow glasses", "#2a2a3a #2a2a3a #3a3a5a #ffe14a #1a1a1a", "Nobody has ever seen what is under the cloak. Probably more cloak."],
  ["stitchbelle", "Stitchbelle", "gloom", "earth shadow", "uncommon", "58 56 56 46", "square - - - - - stitches smile normal bolts,bowtie", "#a8d0a0 #c8e8c0 #3a3a3a #1e1a24 #e86aa8", "Sewn from velvet and lightning. Waltzes during thunderstorms."],
  ["hunchling", "Hunchling", "gloom", "earth beast", "uncommon", "66 60 62 30", "blob - - - - nightcap - smile normal scarf", "#c8a888 #e8d4bc #6a4a8a #1e1a24 #a83a3a", "Rings the old bell tower every hour, exactly on time."],
  ["banshling", "Banshling", "gloom", "shadow wind", "uncommon", "46 60 40 72", "tall - - fairy serpent - - o glow -", "#d8e8f8 #ffffff #8ab0d8 #3a5a8a", "Its wail can be heard three valleys away. It is saying goodnight."],
  ["mothmire", "Mothmire", "gloom", "wind shadow", "uncommon", "50 56 44 68", "round antenna - fairy - - spots smile normal mane", "#a8987a #e8dcc0 #5a4a3a", "Drawn to porch lights and anyone telling a ghost story."],
  ["igorlet", "Igorlet", "gloom", "earth", "uncommon", "62 58 60 36", "blob - - - - - stitches grin sleepy glasses", "#b8a898 #d8ccc0 #5a4a3a #1e1a24 #c8a84a", "A loyal lab assistant. Hands you the wrong tool every time."],
  ["phantomime", "Phantomime", "gloom", "shadow arcane", "rare", "54 70 50 70", "round - - - - slick - smile normal mask,cape", "#e8e0f0 #2a2233 #2a1a3a #1e1a24 #2a2233", "Plays the organ beneath the old opera house. Takes requests."],
  ["jekkle", "Jekkle", "gloom", "shadow beast", "rare", "60 72 50 62", "round wolf - - - - stripes fang glow bowtie", "#7a9a6a #b8c8a8 #3a2a4a #ff3a5a #3a2a4a", "Polite and tidy by day. Do not offer it sugar after dark."],
  ["mummikin", "Mummikin", "gloom", "earth shadow", "rare", "64 60 66 46", "tall jackal - - - - bandages o glow gem", "#efe4c6 #efe4c6 #d4a520 #3fd0c9 #3fd0c9", "A royal mummy who still expects everyone to bow."],
  ["wolfmoor", "Wolfmoor", "gloom", "beast shadow", "rare", "64 72 54 60", "round wolf - - fluffy - - fang glow mane", "#5a4a42 #a8988a #3a2a24 #ffe14a", "Howlpup all grown up. Still scared of baths."],
  ["moonhowl", "Moonhowl", "gloom", "beast divine", "epic", "70 82 60 72", "round wolf - - fluffy halo stars fang glow mane", "#3a3a5a #c8c8e8 #e8c35a #ffe14a", "Only appears under a full moon. Its howl makes the fog glow."],
  ["pharaun", "Pharaun", "gloom", "earth divine", "epic", "74 76 72 54", "tall jackal - - - crown bandages smile glow collar", "#efe4c6 #efe4c6 #2b8ad9 #3fd0c9", "A mummy king who woke up early and refuses to go back to sleep."],
  ["phantasm", "Phantasm", "gloom", "shadow arcane", "epic", "62 84 54 80", "tall - - bat serpent hood stars o glow -", "#2a2a46 #4a4a7a #a83ad8 #ff7af2", "A storm of shadows with one very bright smile."],
  ["titanstitch", "Titanstitch", "gloom", "earth shadow", "legendary", "92 84 84 48", "square - - - - flattop stitches grin glow bolts", "#7ab06a #6a9a5a #1e1a24 #ffe14a #9aa4ad", "The biggest of the stitched giants. Gentle, but its hugs bend lampposts."],

  /* ---------------- Isle of Berk (24 more) ---------------- */
  ["sparkwhelp", "Sparkwhelp", "dragon", "fire", "common", "46 58 42 62", "round - small dragon dragon - scales smile normal -", "#ff9a3a #ffe0a8 #c84a1a", "A baby dragon that hiccups sparks."],
  ["mudsnout", "Mudsnout", "dragon", "earth", "common", "62 52 60 30", "blob - small - dragon - spots smile sleepy -", "#8a6a4a #c8a888 #5a3a20", "Rolls in mud to keep cool. Smells fine, honest."],
  ["fjordfin", "Fjordfin", "dragon", "water", "common", "52 50 50 56", "egg fin - - serpent - scales smile normal -", "#3a9ab0 #b0e8f0 #1a5a7a", "Races the longships out of the fjord every morning."],
  ["puffsnap", "Puffsnap", "dragon", "wind", "common", "44 50 42 70", "round - small feather fluffy - - beak normal -", "#f0f0f8 #ffffff #8ab0e8", "Puffs up like a cloud when startled, then floats away."],
  ["woolhorn", "Woolhorn", "dragon", "beast", "common", "60 48 58 36", "blob round ram - fluffy - - smile sleepy -", "#f4f0e6 #ffffff #6a5a4a", "A Viking sheep. Dragons keep trying to borrow it."],
  ["yakbun", "Yakbun", "dragon", "beast earth", "common", "64 52 60 30", "blob round ram - fluffy - - smile normal mane", "#7a5a3a #c8a888 #3a2a1a", "Shaggy, sleepy and very warm to lean on."],
  ["thornscale", "Thornscale", "dragon", "nature", "common", "52 56 50 46", "egg - spikes dragon dragon - scales fang normal -", "#5a9a3a #c8e8a0 #2a5a1a", "Its back spikes grow a little flower each spring."],
  ["pinewhisk", "Pinewhisk", "dragon", "nature wind", "common", "46 52 42 66", "round leaf - feather fluffy sprout - smile normal -", "#3a8a5a #b8e8c8 #2a5a3a", "Nests in the tallest pines and drops cones on visitors."],
  ["hearthling", "Hearthling", "dragon", "fire earth", "common", "54 56 50 44", "round - small - dragon viking scales smile normal -", "#c84a2a #ffc88a #8a8a8a", "Curls up in Viking fireplaces and keeps the house toasty."],
  ["cinderhorn", "Cinderhorn", "dragon", "fire", "uncommon", "54 64 48 56", "egg - dragon dragon dragon - stripes fang glow -", "#3a2a2a #ff8a3a #ff5a1a #ffe14a", "Its horns glow like coals when it's thinking hard."],
  ["reefrunner", "Reefrunner", "dragon", "water", "uncommon", "56 58 52 64", "egg fin small - serpent - scales fang normal -", "#2a6ad8 #a8d8ff #ffb83a", "Skims along coral reefs faster than any boat."],
  ["cliffclaw", "Cliffclaw", "dragon", "earth wind", "uncommon", "58 62 56 54", "round - dragon dragon dragon - spots fang normal -", "#8a8a7a #d8d4c4 #5a5a4a", "Nests on sea cliffs and dives for fish at sunrise."],
  ["smokesnout", "Smokesnout", "dragon", "fire shadow", "uncommon", "56 62 52 52", "blob - small bat dragon - - grin sleepy -", "#4a4a52 #8a8a92 #ff8a3a", "Breathes smoke rings and is very smug about it."],
  ["runeshield", "Runeshield", "dragon", "earth beast", "uncommon", "66 52 72 28", "square - - - - viking - smile normal scarf", "#a87a4a #d8b88a #c8c8c8 #1e1a24 #c84a2a", "A round Viking shield that grew legs and a sense of duty."],
  ["mossmaw", "Mossmaw", "dragon", "nature earth", "uncommon", "68 58 64 30", "blob - ram - dragon sprout spots smile sleepy -", "#6a8a4a #b8c89a #3a5a2a", "So mossy that birds nest on it. It doesn't mind."],
  ["shellwing", "Shellwing", "dragon", "water earth", "uncommon", "64 54 70 34", "round - small shell dragon - - smile normal -", "#5ab0a0 #c8f0e8 #3a7a8a", "Carries its own shell house and invites crabs to stay."],
  ["gemscale", "Gemscale", "dragon", "earth arcane", "rare", "60 62 68 50", "egg - dragon dragon dragon - scales smile star gem", "#8a5ad8 #d8c8ff #5a2aa8 #1e1a24 #5af0d0", "Eats crystals and sparkles brighter after every meal."],
  ["stormtalon", "Stormtalon", "dragon", "wind", "rare", "54 70 48 82", "egg - dragon dragon bolt - stripes fang glow -", "#3a4a7a #8aa8d8 #ffe14a #ffe14a", "Rides lightning bolts for fun."],
  ["lavaback", "Lavaback", "dragon", "fire earth", "rare", "70 70 66 38", "blob - spikes - dragon - spots fang glow -", "#3a2a2a #ff6a2a #ff3a1a #ffe14a", "Sleeps inside volcanoes. Wakes up grumpy and hot."],
  ["bogwing", "Bogwing", "dragon", "water nature", "rare", "60 64 58 56", "egg fin small dragon serpent - spots smile normal -", "#3a7a5a #a8d8a8 #8a5a2a", "Hides in marsh reeds with only its eyes showing."],
  ["seastack", "Seastack", "dragon", "water earth", "rare", "74 60 72 36", "blob fin dragon - dragon - scales smile sleepy -", "#4a6a8a #a8c8d8 #2a3a5a", "Mistaken for a small island at least once a week."],
  ["skyreaver", "Skyreaver", "dragon", "wind fire", "epic", "66 84 58 82", "egg - dragon dragon dragon - stripes fang glow -", "#c83a2a #ffd86a #2a1a1a #ffe14a", "The fastest dragon over Berk. Leaves a trail of warm wind."],
  ["tidewyrm", "Tidewyrm", "dragon", "water shadow", "epic", "76 78 64 64", "tall fin dragon - serpent - scales fang glow -", "#1a3a6a #4a7ab8 #5af0f0 #5af0f0", "Sleeps deep under the sea. Its snores make the tides."],
  ["volcanorr", "Volcanorr", "dragon", "fire earth", "legendary", "90 92 80 56", "round - dragon dragon dragon crown spikes fang glow -", "#2a1a1a #ff6a2a #ffb83a #ffe14a", "Ancient king of the fire mountains. Every eruption is a yawn."],

  /* ---------------- Wizarding World (24 more) ---------------- */
  ["gnomish", "Gnomish", "arcane", "earth", "common", "56 50 56 40", "round round - - - wizard - grin normal mane", "#e8b89a #f8e0d0 #c83a3a", "A garden gnome who throws tiny tantrums when uprooted."],
  ["pixwick", "Pixwick", "arcane", "arcane wind", "common", "42 52 38 76", "egg cat - fairy - - stars grin normal -", "#7ab0ff #c8e0ff #3a5ab0", "A pixie who swaps everyone's socks for fun."],
  ["sprigsprite", "Sprigsprite", "arcane", "nature arcane", "common", "48 50 48 58", "egg leaf - fairy - sprout - smile normal -", "#8ad87a #d8f8c8 #3a8a3a", "A house sprite that tidies kitchens when nobody is looking."],
  ["boggle", "Boggle", "arcane", "shadow", "common", "48 56 42 58", "blob round - - - - - o glow -", "#6a5a8a #a898c8 #3a2a5a #ffe14a", "Hides in wardrobes and turns into whatever makes you giggle."],
  ["leprechling", "Leprechling", "arcane", "arcane earth", "common", "48 52 50 56", "round round - - - wizard - grin normal bowtie", "#f2d0b0 #ffffff #2a8a3a #1e1a24 #d4a520", "Hides gold coins and forgets where. Follow it for treasure."],
  ["cauldrabbit", "Cauldrabbit", "arcane", "arcane", "common", "50 50 46 60", "round long - - fluffy - - cat normal -", "#f2f0f8 #ffffff #a86ad8", "Pops out of potion cauldrons. Smells faintly of mint."],
  ["spellcat", "Spellcat", "arcane", "shadow arcane", "common", "46 56 40 66", "round cat - - fluffy wizard - cat glow -", "#2a2a3a #4a4a5a #5a3ab0 #7af0a0", "A witch's familiar that purrs in rhyme."],
  ["broomkin", "Broomkin", "arcane", "wind", "common", "44 52 40 72", "tall - - - fluffy - stripes smile normal scarf", "#c8a86a #e8d8b0 #8a6a3a #1e1a24 #c83a3a", "A runaway broom that sweeps the sky clean of clouds."],
  ["inkimp", "Inkimp", "arcane", "shadow arcane", "common", "44 58 40 64", "egg cat small - serpent - - grin glow -", "#2a2a4a #4a4a7a #3a3ab0 #7ab0ff", "Lives in inkwells and doodles on homework."],
  ["kelplet", "Kelplet", "arcane", "water", "uncommon", "54 58 50 60", "egg fin - - fluffy - - smile normal mane", "#3a8a8a #a8e0d8 #1a5a5a", "A water horse foal that leaves wet hoofprints on the pier."],
  ["salamandle", "Salamandle", "arcane", "fire", "uncommon", "50 62 46 62", "egg - - - flame - spots smile normal -", "#ff6a3a #ffd0a0 #c83a1a", "Born in a magic fire. Lives as long as the fire burns."],
  ["cockatrix", "Cockatrix", "arcane", "shadow wind", "uncommon", "52 62 46 60", "round - - feather serpent crest - beak glow -", "#e8c84a #fff2b0 #c83a2a #3a2a1a", "Half rooster, half snake. Crows at sunset just to be different."],
  ["dryadling", "Dryadling", "arcane", "nature divine", "uncommon", "56 54 56 50", "tall leaf - - - laurel spots smile normal -", "#9ac87a #e0f2c8 #5a8a3a", "A tree spirit. Hums when the wind blows through its leaves."],
  ["mermidge", "Mermidge", "arcane", "water arcane", "uncommon", "54 56 50 58", "egg fin - - serpent crown scales smile normal -", "#5ab0d8 #c8f0ff #d8a84a", "A merfolk child who trades shiny pebbles for stories."],
  ["hobgob", "Hobgob", "arcane", "earth shadow", "uncommon", "58 62 54 44", "round bat - - - - spots grin normal -", "#8aa86a #c8d8a8 #4a5a2a", "Messy, noisy and very good at finding lost keys."],
  ["quillfox", "Quillfox", "arcane", "beast arcane", "uncommon", "50 60 44 68", "egg cat - - fox - - cat normal whiskers", "#e8a84a #fff2d8 #3a2a8a", "Its tail feathers double as quill pens."],
  ["moonmoth", "Moonmoth", "arcane", "arcane wind", "uncommon", "50 58 46 66", "round antenna - fairy - - stars smile star -", "#c8d8ff #ffffff #7a8ad8 #3a3a8a", "Its wings glow with moonlight it saved up all day."],
  ["hipkin", "Hipkin", "arcane", "wind beast", "rare", "60 68 54 66", "round cat - feather fluffy - - beak normal -", "#a8a8b8 #e8e8f0 #8a6a4a", "Half eagle, half horse. Bow politely before saying hello."],
  ["crystowl", "Crystowl", "arcane", "arcane earth", "rare", "58 64 62 56", "round cat - feather - - - beak star gem", "#b8e8f8 #ffffff #5ab0d8 #3a5ab0 #ff7ab0", "An owl carved from living crystal. Sees the future, but only Tuesdays."],
  ["hydrakin", "Hydrakin", "arcane", "water shadow", "rare", "66 68 60 52", "tall - spikes - serpent - scales fang glow -", "#3a8a7a #a8e0c8 #1a4a3a #ffe14a", "Grows an extra bow tie every time it gets a compliment."],
  ["manticub", "Manticub", "arcane", "beast shadow", "rare", "62 72 54 60", "round wolf - bat dragon - - fang normal mane", "#e8a85a #fff0d0 #8a3a2a", "A lion cub with bat wings and a very unbothered attitude."],
  ["wyvernette", "Wyvernette", "arcane", "fire wind", "epic", "64 80 56 76", "egg - dragon dragon dragon - scales fang glow -", "#356450 #d8d8a8 #ff7a3a #ffe14a", "A two-legged dragon that guards the old castle library."],
  ["thunderowl", "Stormowl", "arcane", "wind arcane", "epic", "62 82 56 80", "round cat - feather bolt - stripes beak glow -", "#2a3a6a #8aa8e8 #ffe14a #ffe14a", "Its feathers crackle before every storm."],
  ["sphynxa", "Sphynxa", "arcane", "divine arcane", "legendary", "88 84 80 70", "round cat - feather - sundisc - cat glow collar", "#e8c88a #fff0d0 #2b8ad9 #2b8ad9", "Asks a riddle to everyone who passes. Gives the answer if you look sad."],

  /* ---------------- Super Nintendo World (24 more) ---------------- */
  ["shroomkin", "Shroomkin", "pixel", "nature pixel", "common", "54 50 52 50", "round - - - - mushroom stripes smile pixel -", "#ffe8c8 #fff6e8 #7a3ad8 #1e1a24 #ffd84a", "Mushroom folk from the meadows. Waves at everyone twice."],
  ["shellbo", "Shellbo", "pixel", "water pixel", "common", "56 50 62 40", "round - - shell - - - smile pixel -", "#f8d88a #fff2c8 #3ab07a", "Hides in its shell to think. Thinks a lot."],
  ["spinyball", "Spinyball", "pixel", "earth pixel", "common", "50 56 58 44", "round - spikes - - - - fang pixel -", "#e8702a #ffd0a8 #f8f0d8", "Rolls into a ball and bounces off walls on purpose."],
  ["coinbug", "Coinbug", "pixel", "pixel", "common", "44 50 46 70", "round antenna - fairy - - - smile pixel -", "#f6c83a #fff2a8 #c8862a", "Goes 'bling' when it lands. Collects itself."],
  ["blazebloom", "Blazebloom", "pixel", "fire nature", "common", "48 60 42 56", "egg leaf - - - flame - smile pixel -", "#5ac84a #c8f0b8 #ff8a2a", "A tulip that sneezes little fireballs."],
  ["jumpfrog", "Jumpfrog", "pixel", "water pixel", "common", "50 54 44 64", "blob round - - - - spots cat pixel -", "#5ad86a #c8ffc8 #2a8a3a", "Can jump the height of ten blocks. Lands with a squeak."],
  ["brickbird", "Brickbird", "pixel", "wind earth", "common", "46 54 52 62", "square - - feather - - pixels beak pixel -", "#c86a3a #e8a87a #8a3a1a", "Builds its nest one brick at a time."],
  ["pixelpup", "Pixelpup", "pixel", "beast pixel", "common", "52 56 46 60", "square cat - - fluffy - pixels cat pixel -", "#ffb85a #fff0d0 #c85a2a", "Wags its blocky tail at 8 frames per second."],
  ["joybit", "Joybit", "pixel", "pixel", "common", "48 56 44 62", "square antenna - - - - - grin pixel -", "#5a8aff #c8d8ff #e8402a", "Shaped like a game controller. Presses its own buttons."],
  ["glitchling", "Glitchling", "pixel", "pixel shadow", "uncommon", "48 64 42 70", "square - - - - - pixels o pixel -", "#7a3ad8 #c8a8ff #3af0a0", "Flickers in and out of the level. Sometimes it's in two places."],
  ["kartlet", "Kartlet", "pixel", "pixel earth", "uncommon", "54 58 52 72", "square round - - - cap - grin pixel scarf", "#e8402a #ffc8c0 #1a1a1a #1e1a24 #ffd84a", "A tiny go-kart with feelings. Always wants one more lap."],
  ["bubblop", "Bubblop", "pixel", "water", "uncommon", "56 56 50 56", "blob - - - - cloud - o pixel -", "#7ad8ff #e0f8ff #3a8ad8", "Blows bubbles you can ride across gaps."],
  ["gearling", "Gearling", "pixel", "earth pixel", "uncommon", "60 58 66 40", "round antenna - - - - pixels grin pixel bolts", "#9aa4ad #d8dce0 #f0b400 #1e1a24 #f0b400", "A wind-up toy that never runs down."],
  ["lavablob", "Lavablob", "pixel", "fire", "uncommon", "54 64 50 50", "blob - - - - flame - grin pixel -", "#ff5a2a #ffb87a #c82a1a", "Jumps out of lava pits in a perfect arc, every time."],
  ["iceblock", "Iceblock", "pixel", "water earth", "uncommon", "64 52 68 34", "square - - - - - - smile pixel scarf", "#b8e8ff #ffffff #5ab0e8 #1e1a24 #e8402a", "Slides around frozen levels and can't stop."],
  ["rocketbolt", "Rocketbolt", "pixel", "fire pixel", "uncommon", "48 64 42 76", "tall antenna - - flame - stripes grin pixel -", "#f2f2f8 #ffffff #e8402a", "Launches itself between platforms. Forgets to brake."],
  ["tilebug", "Tilebug", "pixel", "earth pixel", "rare", "62 62 64 52", "square antenna - fairy - - pixels smile pixel -", "#3ab07a #a8f0c8 #1a6a4a", "Swaps level tiles around when nobody's looking."],
  ["cartrikin", "Cartrikin", "pixel", "pixel arcane", "rare", "58 66 56 62", "square - - - - - stripes grin star gem", "#8a8a9a #c8c8d8 #e8402a #1e1a24 #ffd84a", "A living game cartridge. Blow on it for good luck."],
  ["boomerling", "Boomerling", "pixel", "wind beast", "rare", "56 68 50 70", "round cat - - bolt viking - grin pixel -", "#5ab0ff #c8e8ff #f2f2f2", "Throws a little boomerang that always comes back with a snack."],
  ["chompling", "Bitechomp", "pixel", "beast shadow", "rare", "64 72 58 50", "round - - - - - - grin glow collar", "#3a3a4a #6a6a7a #c8c8c8 #ff3a3a", "Snaps at anything that sparkles, then apologizes."],
  ["turbolt", "Turbolt", "pixel", "pixel wind", "epic", "62 80 56 88", "egg - small feather bolt cap stripes grin star -", "#ffe14a #fff6c8 #3a6ae8 #1e1a24", "The fastest racer in the park. Has never seen a red light."],
  ["bosskin", "Bosskin", "pixel", "fire earth", "epic", "80 84 72 46", "round - spikes - dragon crown scales fang glow -", "#5a8a3a #f8d88a #e8402a #ff3a3a", "The final boss of every level. Secretly loves tea parties."],
  ["neonix", "Neonix", "pixel", "pixel divine", "epic", "64 82 58 80", "tall antenna - fairy - halo pixels smile star -", "#ff5ab0 #ffd0ea #3af0ff #1e1a24", "Glows in all the colours of an arcade at night."],
  ["grandglitch", "Grand Glitch", "pixel", "pixel shadow", "legendary", "86 92 74 76", "square - - bat - crown pixels grin glow cape", "#2a1a4a #5a3a8a #3af0a0 #3af0a0", "The oldest secret in the game. Some say it wrote the levels."],

  /* ---------------- Celestial Park (23 more) ---------------- */
  ["bastykit", "Bastykit", "hub", "beast divine", "common", "48 56 44 66", "egg cat - - fluffy - - cat normal collar,gem", "#2a2a34 #3a3a46 #e8c35a #2a8ad9 #2a8ad9", "A guardian cat of the old temples. Naps in sunbeams on purpose."],
  ["horlet", "Horlet", "hub", "wind divine", "common", "46 56 42 70", "round - - feather - - - beak normal collar", "#a87a4a #f2e0c8 #2b8ad9", "A sky falcon that watches the park with its sharp eyes."],
  ["thothy", "Thothy", "hub", "arcane wind", "common", "46 54 44 64", "tall - - feather - - - beak sleepy glasses", "#f2f2f2 #ffffff #2a2a34 #1e1a24 #2a2a34", "A wise ibis that writes down everything you say."],
  ["pegasi", "Pegasi", "hub", "wind divine", "common", "50 54 46 66", "egg round - feather fluffy - - smile normal mane", "#f2f2ff #ffffff #a8c8ff", "A winged foal that trips over clouds."],
  ["minotot", "Minotot", "hub", "beast earth", "common", "62 60 56 34", "round round ram - - - - smile normal -", "#8a5a3a #d8a888 #f2e0c8", "Lives in a hedge maze and gives directions to everyone."],
  ["cyclopip", "Cyclopip", "hub", "earth", "common", "64 58 58 30", "round round small - - - - grin one -", "#a8b8d8 #d8e0f0 #5a6a8a", "One big eye, one big heart. Builds walls for fun."],
  ["muninn", "Muninn", "hub", "wind shadow", "common", "44 54 40 72", "round - - feather - - - beak normal -", "#2a2a3a #4a4a5a #5a8ad8", "A raven that flies around the world each day and remembers everything."],
  ["goatling", "Goatling", "hub", "beast wind", "common", "54 58 48 54", "round round ram - fluffy - - smile normal -", "#d8d0c0 #f8f4ec #8a7a6a", "Pulls a tiny thunder chariot. Bleats at lightning."],
  ["yggling", "Yggling", "hub", "nature divine", "common", "56 50 56 44", "tall leaf - - - laurel - smile sleepy -", "#8a6a4a #c8e8a0 #3a8a3a", "A sprout from the great world tree. Wants a hug and some sun."],
  ["hermey", "Hermey", "hub", "wind", "uncommon", "48 58 42 80", "round - - feather - helmet - grin normal -", "#f2e0c8 #fff6e8 #5a8ad8", "Delivers messages faster than thought. Sometimes before you send them."],
  ["athenowl", "Athenowl", "hub", "arcane divine", "uncommon", "54 58 54 58", "round cat - feather - helmet - beak normal -", "#a8a8b8 #f2f2f8 #3a5ab0", "An owl of wisdom. Very good at board games."],
  ["selenette", "Selenette", "hub", "divine shadow", "uncommon", "52 60 48 62", "egg - - fairy - halo stars smile sleepy -", "#c8d0f8 #f2f4ff #5a6ab0", "Pulls the moon across the sky and hums while doing it."],
  ["cerbipup", "Cerbipup", "hub", "beast fire", "uncommon", "58 64 50 56", "round wolf - - fluffy - - fang normal collar", "#3a2a2a #6a4a4a #ff6a3a", "A guard pup of the underworld. Wags three times as hard."],
  ["tengulet", "Tengulet", "hub", "wind arcane", "uncommon", "50 60 44 68", "round - - feather - - - beak glow scarf", "#c83a3a #f2c8c0 #2a2a3a #1e1a24 #2a2a3a", "A mountain spirit from old tales. Teaches swordplay to squirrels."],
  ["chimerkit", "Chimerkit", "hub", "fire beast", "uncommon", "56 64 50 58", "round cat ram dragon serpent - - fang normal mane", "#e8a85a #fff0d0 #5a8a3a", "Part lion, part goat, part snake, all mischief."],
  ["hadeskid", "Hadeskid", "hub", "shadow divine", "uncommon", "54 64 50 56", "round - - - - flame - grin glow cape", "#5a6ab0 #8a9ad8 #2a2a3a #ffe14a", "Rules a very small underworld under the bandstand."],
  ["valkyrlet", "Valkyrlet", "hub", "divine wind", "rare", "58 70 56 66", "round - - feather - viking - smile normal scarf", "#f2e0c8 #fff6e8 #c8c8c8 #1e1a24 #5a8ad8", "Chooses the bravest Unis to ride with it across the sky."],
  ["tridento", "Tridento", "hub", "water divine", "rare", "64 68 60 56", "round fin - - serpent crown - smile normal mane", "#3a8ad8 #c8e8ff #e8c35a", "Small ruler of the sea. Makes waves when it's in a good mood."],
  ["sleipkin", "Sleipkin", "hub", "wind beast", "rare", "60 66 54 76", "egg round - - fluffy - stripes smile normal mane", "#d8d8e0 #f2f2f8 #3a3a4a", "A grey foal with eight legs. Never trips, never loses a race."],
  ["krakenkin", "Krakenkin", "hub", "water shadow", "rare", "72 66 62 46", "blob - - - serpent - spots o normal -", "#c84a6a #f8c8d8 #6a1a3a", "Sank a ship once. It was a toy boat, but still."],
  ["jormy", "Jormy", "hub", "water earth", "epic", "80 78 72 54", "tall - small - serpent - scales smile glow -", "#3a7a6a #a8d8c8 #1a3a3a #ffe14a", "A world serpent so long it can bite its own tail. It's a hobby."],
  ["sekhmara", "Sekhmara", "hub", "fire divine", "epic", "70 84 60 70", "round cat - - fluffy sundisc - fang glow collar", "#e8a84a #fff0d0 #c83a2a #ff3a1a", "A lioness of the sun. Roars, then purrs, then roars again."],
  ["olympa", "Olympa", "hub", "divine wind", "legendary", "90 88 76 72", "round - - feather bolt laurel stars grin glow mane", "#f2f2f8 #ffffff #e8c35a #5ab0ff", "Ruler of the sky in the old myths. Throws bolts when the band plays off-key."],
];

/* Moves each type teaches automatically: [first, middle, support, big] */
const AUTO_MOVES = {
  shadow: ["nightnip", "shadebite", "frightmask", "dreadpulse"],
  fire:   ["ember", "flamedash", "howl", "inferno"],
  water:  ["splash", "tidecrash", "hide", "maelstrom"],
  nature: ["leafflick", "rootgrab", "shriek", "bloomburst"],
  wind:   ["gust", "skydive", "tailwind", "cyclone"],
  earth:  ["pebble", "rockslam", "stoneskin", "quake"],
  arcane: ["sparkle", "hexray", "mirrorcharm", "runestorm"],
  pixel:  ["bitblast", "combojump", "powerup", "megaglitch"],
  divine: ["halobeam", "verdict", "blessing", "sunflare"],
  beast:  ["bonk", "fangfrenzy", "howl", "stampede"],
};

(() => {
  const hx = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const shift = (c, deg, body) => {   // hue-shift a colour for automatic shinies; a grey, white or black body also gets real colour (SHINY.greyTint), or its shiny would look the same
    let [r, g, b] = hx(c).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    if (body && mx - mn < .16) { s = Math.max(s, SHINY.greyTint ?? .5); l = Math.max(.3, Math.min(.8, l)); }
    h = (h + deg / 360) % 1; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  };
  const autoLearn = (types) => {
    const a = AUTO_MOVES[types[0]], b = AUTO_MOVES[types[1] || types[0]];
    return [[1, a[0]], [1, types[1] ? b[0] : "bonk"], [7, a[2]], [12, a[1]], [18, b[1]], [26, a[3]]];
  };
  for (const row of MORE_UNIS) {
    const [id, name, land, types, rarity, st, look, cols, dex, shinyCols, learn] = row;
    const [hp, atk, def, spd] = st.split(' ').map(Number);
    const [body, ears, horns, wings, tail, top, pattern, mouth, eyes, extras] = look.split(' ').map((v) => v === '-' ? undefined : v);
    const [body_c, belly, accent, eye, extra] = cols.split(' ');
    const ts = types.split(' ');
    const sc = shinyCols ? shinyCols.split(' ') : null, deg = 140 + (id.length * 37) % 120;
    UNIS.push({ id, name, land, types: ts, rarity, dex, base: { hp, atk, def, spd }, learnset: learn || autoLearn(ts),
      look: { body, ears, horns, wings, tail, top, pattern, mouth, eyes, extras: extras ? extras.split(',') : [], body_c, belly, accent, eye, extra },
      shiny: sc ? { body_c: sc[0], belly: sc[1], accent: sc[2] } : { body_c: shift(body_c, deg, true), belly: shift(belly, deg), accent: shift(accent, deg), extra: extra ? shift(extra, deg) : undefined } });
  }
})();

/* ---------- Extra shiny colours ------------------------------------------
   A shiny swaps the Uni's own colours (body_c, belly, accent, extra). Unis
   that wear a lot, or are mostly hair and cloth, hardly change that way, so
   this swaps their FIXED colours too: the "#hex" from js/uni-shapes.js on
   the left, its shiny colour on the right. It works for the whole line and
   for the 3D model and the icon (then redo the icons: docs/ICONS.md).    */
const SHINY_PAINT = {
  phantomime:  { "#1a1420": "#2f4f9a", "#15101c": "#e9e2ff", "#a81a34": "#1f8fd0", "#0c0a10": "#1c2f5c", "#d81a3a": "#3ab8f0" },
  stitchbelle: { "#c8407a": "#2f9fc8", "#fff8f4": "#cfe0ff", "#e8a0c8": "#ffd84a", "#ead8ee": "#d8e8f6", "#f4eef8": "#bfe8ff" },
  boltlet:     { "#fdfdff": "#ffd977", "#d8a63a": "#6a5ad8", "#ffe14a": "#7fe0ff", "#e8c35a": "#6a5ad8" },
  olympa:      { "#fdfdff": "#ffe3a0", "#ffe9a0": "#c8b8ff", "#ffe14a": "#8ae8ff", "#d8a63a": "#7a5ad8" },
  hermey:      { "#a8642a": "#2f3a5a", "#fdfdff": "#ffe08a", "#8a5a32": "#3a6a8a", "#e8c35a": "#58c8e0" },
  valkyrlet:   { "#ffd86a": "#e8627a", "#fdfdff": "#ffe6b0", "#8a94a4": "#c89a4a" },
  hadeskid:    { "#1d1830": "#e8e4f8", "#d4d6f2": "#f2d8dc", "#8af0c0": "#ff8a5a" },
  igorlet:     { "#f2f0ea": "#9fd4ea", "#8a5a3a": "#5c3f8a", "#e8e4dc": "#ff9a4a", "#4a4458": "#2f4a4a" },
  jekkle:      { "#4a3a5a": "#9a2f3f", "#3a2a24": "#cfd6e4", "#2a2433": "#4a1f2a", "#c85aff": "#5affc8" },
  hearthling:  { "#ff9a2a": "#8ab4ff", "#6a5a4a": "#3f5a8a", "#6a4a32": "#d8dcea", "#4a3a32": "#2a3a5a", "#ff8a2a": "#5ac8ff", "#a9b2bf": "#d8b45a" },
  tengulet:    { "#f4f0e4": "#2f4a6a", "#2a2a4a": "#e8c35a", "#2a2a3a": "#e8f0ff", "#1a1a24": "#e8e8f8", "#3a3a5a": "#4a8ab0" },
  pharaun:     { "#2b5ad9": "#c83a6a", "#e8c35a": "#dfe6f2", "#2b8ad9": "#ff8ab0", "#cdbb8e": "#8fb0c4", "#3fd0c9": "#ffb03a", "#fff8e6": "#e4f2ff" },
  bonebun:     { "#c8c0ae": "#8fb8d8", "#2a2a3a": "#d8e8ff", "#6a3a8a": "#e8a02a", "#e8e0d0": "#a8d0ee", "#6af0d8": "#ff9ad0" },
  puffsnap:    { "#3a4a6a": "#a83a5a", "#e8402a": "#2a9ae8", "#ffb02a": "#6af0d8", "#a9b2bf": "#e8c35a", "#ff9a3a": "#ffd84a" },
  cryptmouse:  { "#6a4a8a": "#2f9a7a", "#9aa4ad": "#e0b84a", "#e8a8b8": "#ffd0a0", "#d8a0a8": "#e8b890" },
  athenowl:    { "#d8a63a": "#d8e4f4", "#7a7a90": "#5a8a6a" },
  thothy:      { "#d8a63a": "#4ac8d8", "#e8c35a": "#4ac8d8" },
  minotot:     { "#a83a2a": "#2f6ad0", "#5a3420": "#e8e0d0", "#c89a5a": "#c8d4e4", "#e8c35a": "#dfe8f4" },
  ghoulie:     { "#5a4a5a": "#a85a3a", "#7aa87a": "#a88ac8", "#6a8a6a": "#7a5a9a", "#c8d8c0": "#ffb070", "#3a2f45": "#8a3a2a", "#5a4a6a": "#c8703a" },
  bogwing:     { "#d8f4e0": "#ffe0f0", "#5a8a6a": "#a84a8a" },
  mermidge:    { "#ff9ad0": "#5ae0c8", "#a8f0ff": "#ffd0e8" },
  lavablob:    { "#ffb02a": "#7af0ff", "#5a2a1a": "#1f3a6a", "#4a2a22": "#23345a", "#ffd84a": "#c0f6ff" },
  leprechling: { "#e8702a": "#e8e0f4", "#1f6a2a": "#5a1f6a" },
  thunderowl:  { "#4a5a9a": "#a8623a", "#ffe14a": "#8ae8ff" },
};
for (const u of UNIS) if (SHINY_PAINT[u.id] && u.shiny) Object.assign(u.shiny, SHINY_PAINT[u.id]);

/* ---------- Tuning ------------------------------------------------------
   Gameplay numbers that aren't tied to one Uni or item. Distances are in
   map units: 2 map units = 1 metre, and the map view shows roughly 250
   units around you at the default zoom. docs/BALANCE.md explains each one
   and has a simulator (tools/balance-sim.mjs) to check changes.       */
const TUNING = {
  worldSize: 2000,        // map is worldSize x worldSize
  walkSpeed: 170,         // map pixels per second (tap-to-walk Explore mode; GPS follows your feet)
  reach: 110,             // how close you must be to tap a Uni or chest
  tapStart: { atGps: true },
  parkLeave: { show: true, edgeMetres: 100 },   // "You've left the park" shows once when your GPS goes from inside the park (GEO.parkRadiusMetres) to outside it, never when you open the game away from it. edgeMetres: a band around the edge where nothing changes, so GPS wobble can't repeat it (a vaguer fix uses its own accuracy). show:false turns it off
  coinMenu: { tieWithin: 0.01, bars: true },   // catch screen coin button and list (js/coin-menu.js): coins within tieWithin of the best chance count as just as good, and the most common of them gets the tick so rarer coins aren't wasted; bars: false shows Easy/Hard words instead of bars
  /* the map screen's buttons (js/hud.js; preview: map.html; docs/DESIGNER-GUIDE.md, "Map screen") */
  hud: {
    gap: 6,                 // space between pieces at the top (the compass sits this far under your name)
    landNameMinPx: 12,      // the smallest text a long land name may shrink to. The land name is never cut: after this your own name gives way
    playerNameMinPx: 36,    // the narrowest your name may get ("Nig...") before the land name takes two lines instead
    factionSide: "right",   // the faction and leaderboard button: "right" (above auto battle) or "left" (above the amulet). With no room there it moves to the other side by itself
    buttonGap: 12,          // space between that button and the round one under it
    colours: {              // light = phones in light mode, dark = phones in dark mode. Keep `line` and `ico` strongly different from `fill`
      light: { fill: "#fffaf0", text: "#1e1a24", line: "#1e1a24", drop: "#1e1a24", halo: "rgba(255,250,240,.45)", ico: "#1e1a24" },
      dark:  { fill: "#3a3050", text: "#ffffff", line: "#e9defc", drop: "#a594c9", halo: "rgba(12,8,18,.85)",   ico: "#f4eefc" },
    },                      // fill: the button, text: its words, line: its edge, drop: the thick bottom edge, halo: a thin ring outside it that keeps it clear on any map, ico: icon outlines
  },
  // tap to walk (dev tools, PLAYER_PERKS.tapToWalk) starts at the player's real GPS spot, on the real map when away from the park; false: it starts where the explorer already is

  /* --- wild spawns --- */
  maxWild: 10,            // wild Unis on the map at once (was 9)
  spawnEvery: 3,          // seconds between spawn attempts while under maxWild (was 3.5)
  spawnRing: [80, 360],   // new wild Unis appear this far from you (was 170-480: most landed off-screen)
  lureRing: [60, 200],    // Lantern Lure Unis appear this close
  spawnSpacing: 60,       // never two wild Unis closer than this (stops clumps)
  gpsSmooth: {            // how your explorer follows GPS (it arrives about once a second and wobbles)
    deadZone: 0.6,        // while standing, ignore moves smaller than this share of the fix's accuracy...
    minMetres: 2,         // ...but at least this many metres
    maxMetres: 10,        // ...and at most this many
    follow: 2.2,          // how quickly you glide to a new fix (higher = snappier, lower = smoother)
    walkSpeed: 0.6,       // metres per second that count as walking (Walk animation, follows every fix)
  },
  wildLife: 300,          // seconds a wild Uni stays if left alone (was 120: too short to walk to one with GPS)
  wildLifeJitter: 0.25,   // each Uni lives wildLife +/- this share, so they don't all vanish together
  despawnDist: 700,       // a wild Uni this far behind you disappears and makes room for new ones (was 1000)
  wildLevelOffset: -2,    // wild Unis are this many levels below your team's average (was 0: fights were coin flips)
  wildLevelSpread: 2,     // ... then +/- this many levels at random (plus RARITY.lvlBump for rarer tiers)

  /* --- chests --- */
  // Chests appear at random spots now and then, stay a while, then vanish.
  // Reloading the page keeps the same chests and timer (they're saved).
  maxChests: 10,          // chests on the map at once (was 5)
  chestEvery: [30, 60],   // seconds between new chests (random in this range; was 60-120)
  chestLife: [600, 1200], // each chest disappears after this many seconds (random in this range; 10-20 minutes, was 5-10)
  chestNear: [180, 600],  // 60% of chests appear this far from you, the rest anywhere on the map
  chestSpacing: 220,      // chests never appear closer than this to each other
  chestRecycleDist: 700,  // when the map is full, a chest farther than this is removed to make room
  chestAlways: [["coin_ancient", 3, 5]],   // every chest also holds these [itemId, min, max], on top of its loot rolls (was 1-2: chests are rarer now)
  chestRolls: [2, 3],     // loot-table rolls per chest (chests are rarer, so each holds more)
  winCoins: [0.6, 1, 2],  // after winning a wild battle: chance, min, max Ancient Coins (keeps coins flowing now chests are rarer)

  /* --- team & levels --- */
  partySize: 6,           // Unis in your team
  startLevel: 5,          // starter level
  healRadius: 90,         // walk this close to the Constellation Carousel to heal
  regenPerMinute: 0.03,   // out of battle, team Unis that haven't fainted heal this share of max HP a minute (full in ~30 min)
  teamXpShare: 0.5,       // after a battle win, the rest of your team gets this share of the XP (0 = off)
  // XP needed to go from lvl to lvl+1. Early levels take 1-2 battles, level 20 takes ~10,
  // level 30 ~20, level 40 ~33. Saves keep working if you change these.
  xpBase: 10, xpSquare: 1.6, xpCube: 0.06,
  xpCurve: (lvl) => Math.round(TUNING.xpBase + TUNING.xpSquare * lvl * lvl + TUNING.xpCube * lvl * lvl * lvl),

  /* --- catching --- */
  // HP bonus: catch chance x1 at full HP rising to x lowHpCatchBonus at 1 HP.
  // The curve > 1 means most of the bonus comes from the last half of the HP bar.
  lowHpCatchBonus: 4,     // (was a fixed x3 that capped out at half HP for commons)
  lowHpCatchCurve: 1.3,
  // Flee cut: a Uni at 1 HP flees (1 - lowHpFleeCut) as often as at full HP.
  lowHpFleeCut: 0.6,
  lowHpFleeCurve: 1.3,
  ringBonus: { nice: 1.15, great: 1.5, excellent: 1.85 },
  shakes: 3,              // coin wobbles before a catch is confirmed
  aimAssist: 0.3,         // 0 = none, 1 = every throw flies straight at the Uni
  throwWindow: [0.5, 3.4],// flick speed range that reaches the Uni (x the 'just right' speed)
  uniSway: 0.12,          // how far the Uni drifts side to side in the catch view
  // How the Uni moves in the catch screen (AR and normal). It stands still with its
  // idle animation and now and then jumps toward or away from you. Before each
  // jump it crouches for `tell` seconds, so you can see it coming.
  catchJump: {
    every: [3.5, 7],      // seconds between jumps (random in this range)
    tell: 0.45,           // crouch before the jump (seconds)
    air: 0.55,            // time in the air (seconds)
    height: 1.2,          // jump height (catch-screen units; the Uni is about 3 tall)
    distance: [1, 2.2],   // how far it jumps toward/away (units); it stays 4.5-9.5 units away
    sideways: 0.8,        // a little sideways drift per jump (units)
    rarityRate: { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 1.9, mythical: 2.2 },   // rarer Unis jump more often
  },
  // The Constellation Carousel (Celestial Park) heals your team for free.
  // emergency revive: once your whole team has fainted, wait this long and you can bring back part of it
  // from anywhere (a button in the bar at the top of the map). share is rounded up, at least 1, in team order.
  emergencyRevive: { on: true, waitSeconds: 30, share: 0.5, hp: 0.25 },
  gpsMargin: 25,   // metres: with live GPS at the park, a spot this close to a land still counts as in it (GPS drifts)
  carousel: {
    onlyWhenAllFainted: false,  // false: it heals your team any time (tap it, or walk onto it). true: only when every team Uni has fainted.
    reach: 280,                 // how close you must be to tap it and heal (map units; 2 per metre, so 140 m). Was 140 (70 m).
    walkOnto: 120,              // walking this close heals your team without a tap (60 m). Was 60 (30 m).
    restMinutes: 5,             // away from the park map (World GPS one-land mode, real-world map) your team rests instead:
    restHp: 0.5,                // after this many minutes they get back up with this share of their HP
    // the heal sign floating above the carousel (seen from far across the map)
    effect: {
      height: 13,               // how high above the ground (3D units; the carousel is about 8 tall)
      size: 5,                  // size of the heal sign
      colour: "#5df0a0",        // the sign's colour
      glow: "#bfe8ff",          // the soft glow behind it
      stars: 48,                // little stars circling it (fewer = lighter on phones)
      starColours: ["#ffffff", "#ffe9a0", "#9ad0ff", "#ff9ad6"],
      spin: 0.35,               // how fast the stars circle (turns a second)
    },
  },
  // AR+ catching (WebXR on Android Chrome). Distances are metres.
  ar: {
    scale: 0.28,          // size of the Uni in AR (0.28 makes most Unis knee to waist high)
    minDistance: 1.3,     // the Uni never stands closer than this to you
    maxDistance: 4.5,     // ...or farther than this
    settleTime: 0.7,      // seconds the floor must be found before the Uni appears
    giveUpAfter: 7,       // no floor found after this many seconds: the Uni appears 2 m ahead anyway
  },
  // Map camera. Pinch (or mouse wheel) zooms, one-finger drag turns,
  // two fingers twist to turn and slide up/down to tilt.
  camera: {
    zoom: 30, zoomMin: 12, zoomMax: 75,   // distance from you (3D units); smaller = closer
    tilt: 0.95, tiltMin: 0.35, tiltMax: 1.4,   // radians above the ground; bigger = more top-down
    ease: 10,                             // how quickly the camera glides to where you moved it
  },
  // Graphics. Phones draw at up to this many pixels per CSS pixel. Lower it
  // (1.25 or 1) if the map stutters on a slower phone; raise it (2) for
  // sharper edges on a fast one.
  graphics: {
    maxPixelRatio: 1.75,
  },
};

/* ---------- Eggs & breeding ---------------------------------------------
   How it works (full guide: docs/EGGS.md)
   - Breed two Unis you own (Eggs button in the Team sheet or the Menu).
     You get an egg. When it hatches, the baby is one of the two parents'
     species (firstParentChance) and takes ONE type from EACH parent, so
     a Fire parent + a Water parent can make a Fire/Water baby. If both
     picks are the same type, the baby has just that one type.
   - Eggs hatch by walking. Put an egg in an incubator and walk: real
     walking at the park (GPS) counts, and so does tap-walking in explore
     mode (countExploreWalking) so you can test it anywhere.
   - Chests sometimes hold a wild egg of a Uni from that chest's land.

   tiers           : one entry per egg size. km = distance to hatch,
                     colour/spots = egg colours, hatchLevel = baby's level,
                     reward = items you also get when it hatches.
   tierByRarity    : which egg size a rarity makes. A bred egg uses the
                     rarer parent; a chest egg uses the baby's own rarity.
   chestRarityWeights : how often each rarity is inside a chest egg.   */
const EGGS = {
  tiers: {
    /* ids ("2km"...) are kept from older builds so saves keep working; only labels and numbers changed.
       km    = walking that hatches it on its own
       hours = time in an incubator that hatches it on its own (counts while the game is closed)
       Both add up as shares of one bar: walking half the km takes half the hours off.  (Dec 24: was 2/5/10 km, walking only) */
    "2km":  { label: "Small egg", km: 1,   hours: 6,  colour: "#bfe8b0", spots: "#4fae5a", hatchLevel: 5,  reward: { stardust: 1 } },
    "5km":  { label: "Big egg",   km: 2.5, hours: 12, colour: "#ffe2a0", spots: "#e8902a", hatchLevel: 8,  reward: { stardust: 2, tonic: 1 } },
    "10km": { label: "Giant egg", km: 5,   hours: 24, colour: "#e2ccff", spots: "#9a5ae0", hatchLevel: 12, reward: { stardust: 3, coin_gilded: 2 } },
  },
  hatchOverTime: true,      // false = eggs hatch by walking only (the hours above are then ignored)
  tierByRarity: { common: "2km", uncommon: "2km", rare: "5km", epic: "10km", legendary: "10km" },

  /* ----- breeding rules ----- */
  firstParentChance: 0.5,   // chance the baby is the FIRST parent's species (the rest: the second's)
  minBreedLevel: 8,         // both parents must be at least this level
  breedCooldownHours: 0,    // each parent rests this long after breeding; 0 = no rest (Dec 23, Jaden's ask; was 1, before that 24)
  breedCost: { coin_ancient: 5 },   // items spent per breeding ({} = free)
  inheritMove: true,        // baby also learns one move of the type it took from the other parent (if that parent knows one)

  /* ----- shinies -----
     Egg shiny chance = shinyOddsMultiplier / SHINY.odds
     (e.g. 2 with odds 4096 = 1 in 2048). Each shiny parent multiplies it
     again by shinyParentBonus (1 = no bonus).                          */
  shinyOddsMultiplier: 2,
  shinyParentBonus: 1,

  /* ----- storage & incubators ----- */
  maxEggs: 9,               // eggs you can hold (incubating or not)
  maxIncubators: 4,         // the free one + spares in use at once
  incubatorItem: {          // the "spare incubator" item (added to ITEMS below)
    id: "incubator", name: "Spare Incubator", kind: "incubator", rarity: "rare", icon: "incubator", colour: "#4fc0e8",
    uses: 3,                // eggs it hatches before it breaks
    speed: 1,               // walking counts x this much for its egg (1.5 = hatches 50% faster)
    desc: "Holds one more egg while it hatches. Breaks after 3 eggs.",
  },
  incubatorChestWeight: 2,  // loot weight of a spare incubator in every land's chest (0 = never)

  /* ----- wild eggs from chests ----- */
  chestEggChance: 0.12,     // chance a chest also holds an egg (0-1)
  chestRarityWeights: { common: 40, uncommon: 30, rare: 18, epic: 9, legendary: 3 },

  /* ----- what counts as walking ----- */
  countGpsWalking: true,        // real walking from the phone's GPS
  countGpsOutsidePark: true,    // also count GPS walking away from the park
  gpsMinStepMetres: 8,          // ignore GPS wobble smaller than this
  gpsMaxJumpMetres: 50,         // a jump bigger than this in one update isn't walking
  gpsMaxAccuracyMetres: 40,     // ignore fixes less accurate than this
  maxSpeedKmh: 10.5,            // faster than this (driving, trains) doesn't count
  countExploreWalking: true,    // tap-to-walk in explore mode also counts (for testing away from the park)
  exploreWalkingScale: 0.04,    // explore walking counts at this fraction (tap-walk is far faster than feet)
};
/* registers the spare incubator as an item and puts it in chest loot (no need to edit) */
ITEMS[EGGS.incubatorItem.id] = EGGS.incubatorItem;
if (EGGS.incubatorChestWeight > 0) for (const L of Object.values(LANDS)) if (L.chest && !L.chest.loot.some((r) => r[0] === EGGS.incubatorItem.id)) L.chest.loot.push([EGGS.incubatorItem.id, EGGS.incubatorChestWeight, 1, 1]);

/* =====================================================================
   TRAINER OUTFITS & CHALLENGES            (guide: docs/OUTFITS.md)
   ---------------------------------------------------------------------
   The explorer can change skin tone, hair style + colour, eye colour and
   one item per clothing SLOT. Items unlock from the start, from
   CHALLENGES, or as rare finds in a land's chests.

   OUTFITS.slots   the slots, in the order the customize screen shows them.
                   none: true = the slot can be left empty.
   OUTFITS.parts   3D shapes. Each part is one piece of the trainer model,
                   built by tools/blender/make_outfits.py from its id: one
                   function each, there or in tools/explorer (docs/OUTFITS.md). base: true parts
                   are inside models/explorer/base.glb; the rest load on demand
                   from models/explorer/<part>.glb. Hats say what happens to
                   the hair under them: hair "cap" (trimmed under the hat),
                   "keep" (all hair shows) or "hide" (no hair).
                   covers / hairLies / floats: how it layers over other
                   pieces, see "Layers" in docs/OUTFITS.md.
   OUTFITS.items   what the player owns and wears:
     id        unique id (saved in the player's save, so don't rename)
     name      shown in the game
     slot      one of OUTFITS.slots
     part      which 3D part it uses (several items can share one part
               in different colours)
     colours   { main, trim, detail } for the part ("faction" = the
               player's faction colour). Hair items use { detail } for
               ties/beads; the hair itself uses the hair colour.
     variants  optional extra colour sets the player can switch between
               once the item is owned: [{ name, main, trim, detail }]
     rarity    common | uncommon | rare | epic | legendary (RARITY colours)
     unlock    "start"                  owned from the beginning
               { challenge: "walk_5" }  reward of that challenge
               { chest: "gloom", weight: 3 }  rare find in that land's
                                        chests ("any" = every land);
                                        weight is relative to the other
                                        finds of that land
     desc      one line for the item card
   OUTFITS.chestFindChance  chance (0-1) that a chest also holds an outfit
               piece, if any piece of that land is still locked
   OUTFITS.chestPity        guaranteed find after this many chests in a row
               without one (0 = off)
   CHALLENGES      { id, name, desc, stat, goal, reward? }
     stat  what is counted (see docs/OUTFITS.md for the full list):
           caught · km · hatched · bred · shinies · wins · battles ·
           chests · dex (different Unis, each form is one) · level (best Uni level) ·
           lands (lands visited) · caughtType:<type> ·
           caughtRarity:<rarity> · dexLand:<land> · chestsLand:<land>
     goal  number to reach, or "all" with dexLand (every form in the land, about 155)
     The item(s) a challenge gives are the items whose unlock names it.
   ===================================================================== */
/* colours for hair ties, beads and flowers: used by the hairstyles that have them (variants: HAIR_TIES) */
const HAIR_TIES = [{ name: "Red", detail: "#e8402a" }, { name: "Gold", detail: "#ffd84a" }, { name: "Blue", detail: "#3d8ef0" }, { name: "Pink", detail: "#ff8ac0" }, { name: "Mint", detail: "#6fd0c8" },
  { name: "Purple", detail: "#a956f0" }, { name: "Green", detail: "#5cbf4a" }, { name: "Silver", detail: "#cfd8e8" }, { name: "White", detail: "#f8f4ea" }, { name: "Black", detail: "#2a2630" }];
const HAIR_BEADS = [{ name: "Gold", main: "#ffd84a", trim: "#e8b83a", detail: "#fff0a8" }, { name: "Silver", main: "#cfd8e8", trim: "#a8b4c8", detail: "#f4f8ff" }, { name: "Wood", main: "#c98a4a", trim: "#8a5a32", detail: "#e8c89a" },
  { name: "Ocean", main: "#3d8ef0", trim: "#6fd0c8", detail: "#c8f0ff" }, { name: "Berry", main: "#e8407a", trim: "#a956f0", detail: "#ffc0dc" }, { name: "Clear", main: "#f4f8ff", trim: "#dfeaf4", detail: "#ffffff" }];
const HAIR_FLOWERS = [{ name: "White", main: "#ffffff", detail: "#ffd84a" }, { name: "Red", main: "#e8402a", detail: "#ffd84a" }, { name: "Blue", main: "#6fa8ff", detail: "#ffffff" }, { name: "Yellow", main: "#ffd84a", detail: "#c9782a" }, { name: "Lilac", main: "#b58cf0", detail: "#fff0a8" }];

const OUTFITS = {
  slots: [
    { id: "hair",    label: "Hair" },
    { id: "hat",     label: "Hats",    none: true },
    { id: "face",    label: "Face",    none: true },
    { id: "top",     label: "Tops" },
    { id: "bottoms", label: "Bottoms" },
    { id: "shoes",   label: "Shoes" },
    { id: "back",    label: "Back",    none: true },
    { id: "neck",    label: "Neck",    none: true },
    // the face: free for everyone, not counted as outfit pieces (free: true)
    { id: "eyeShape", label: "Eyes",   free: true },
    { id: "brows",    label: "Brows",  free: true },
    { id: "mouth",    label: "Mouth",  free: true },
    { id: "marks",    label: "Marks",  free: true, none: true },
    { id: "beard",    label: "Beard",  free: true, none: true },
  ],
  /* the swatches in the Look tab. Players can also mix their own ("+"), and any #rrggbb colour works, so a
     colour can be moved or taken out here without changing anyone who already uses it */
  skinTones:   ["#ffe8d8", "#ffe0c8", "#ffd9bd", "#f6cfa8", "#f1c29a", "#e8b48c", "#e0a878", "#d49a66", "#c68a5c", "#b57848", "#a46c44", "#925b38", "#7d5032", "#6a422a", "#5a3a26", "#432a1e"],
  hairColours: ["#1a1416", "#2a1d18", "#3e2a22", "#5a3a2a", "#6e4630", "#8a5a32", "#a87040", "#c98a4a", "#e8c070", "#f4e4b0", "#d87838", "#b8442a", "#8a2a2a", "#7a7f8a", "#b8bcc4", "#e8e4dc",
                "#e8402a", "#ff8ac0", "#e04fa8", "#a956f0", "#5a4ad0", "#3d8ef0", "#6fc8ff", "#6fd0c8", "#2a9a8a", "#5cbf4a", "#c8e04a", "#ffd84a"],
  eyeColours:  ["#2a2a2a", "#4a3020", "#7a5232", "#a87838", "#c08a20", "#6a7a3a", "#4a7a4a", "#3a8a8a", "#3a5a8a", "#5a9ad8", "#7a8a9a", "#5a4a7a", "#a956f0", "#d05a90", "#a0402a"],
  defaultLook: { skin: "#ffd9bd", hairColour: "#5a3a2a", eyes: "#5a4a7a",
                 hair: "hair_short", hat: "hat_explorer", face: null, top: "top_jacket",
                 bottoms: "bottoms_trousers", shoes: "shoes_boots", back: "back_pack", neck: "neck_scarf",
                 eyeShape: "eyes_round", brows: "brows_soft", mouth: "mouth_smile", marks: "marks_blush", beard: null },
  /* themed land sets: id -> name + land (items name their set with set: "<id>"; the Customize
     screen shows how many pieces of a set you own) */
  sets: {
    starfarer: { name: "Starfarer", land: "hub" },
    nightwatch: { name: "Nightwatch", land: "gloom" },
    arcadehero: { name: "Arcade hero", land: "pixel" },
    spellwright: { name: "Spellwright", land: "arcane" },
    dragonrider: { name: "Dragonrider", land: "dragon" },
    count: { name: "The Count", land: "gloom" },
    hunter: { name: "Monster hunter", land: "gloom" },
    creature: { name: "Stitched creature", land: "gloom" },
    bride: { name: "The bride", land: "gloom" },
    phantom: { name: "The opera ghost", land: "gloom" },
    assistant: { name: "Lab assistant", land: "gloom" },
    werewolf: { name: "Werewolf", land: "gloom" },
    swamp: { name: "Swamp monster", land: "gloom" },
    arena: { name: "Arena" },   // only from ranked battles (docs/RANKED.md)
  },
  chestFindChance: 0.10,
  chestPity: 20,

  parts: {
    hair_short:    { slot: "hair", base: true }, hair_bob: { slot: "hair" }, hair_long: { slot: "hair" },
    hair_ponytail: { slot: "hair" }, hair_buzz: { slot: "hair" }, hair_curly: { slot: "hair" },
    hair_spiky:    { slot: "hair" }, hair_bun: { slot: "hair" }, hair_braids: { slot: "hair" },
    hat_explorer:  { slot: "hat", base: true, hair: "cap" }, hat_beanie: { slot: "hat", hair: "cap" },
    hat_wizard:    { slot: "hat", hair: "cap" }, hat_tophat: { slot: "hat", hair: "cap" },
    hat_viking:    { slot: "hat", hair: "cap" }, hat_crown: { slot: "hat", hair: "keep", sits: true },
    hat_laurel:    { slot: "hat", hair: "keep" }, hat_halo: { slot: "hat", hair: "keep", sits: "over" },
    hat_propeller: { slot: "hat", hair: "cap" }, hat_furhood: { slot: "hat", hair: "hood" },
    hat_headphones:{ slot: "hat", hair: "keep" }, hat_batears: { slot: "hat", hair: "keep" },
    face_glasses:  { slot: "face" }, face_shades: { slot: "face" }, face_starshades: { slot: "face" },
    face_pixelshades: { slot: "face" }, face_monocle: { slot: "face" }, face_eyepatch: { slot: "face" },
    face_stickers: { slot: "face" },
    top_jacket:    { slot: "top", covers: { above: .79 }, base: true }, top_hoodie: { slot: "top", covers: { above: .78 } }, top_tee: { slot: "top", covers: { above: .8 } },
    top_sweater:   { slot: "top", covers: { above: .8 } }, top_puffer: { slot: "top", covers: { above: .8 } }, top_robe: { slot: "top", covers: { above: .36 } },
    top_tunic:     { slot: "top", covers: { above: .54 } }, top_tailcoat: { slot: "top", covers: { above: .84 } }, top_toga: { slot: "top", covers: { above: .63 } },
    top_pixeltee:  { slot: "top", covers: { above: .8 } },
    bottoms_trousers: { slot: "bottoms", base: true }, bottoms_shorts: { slot: "bottoms" },
    bottoms_skirt: { slot: "bottoms" }, bottoms_stripes: { slot: "bottoms" }, bottoms_furpants: { slot: "bottoms" },
    shoes_boots:   { slot: "shoes", covers: { below: .3 }, base: true }, shoes_sneakers: { slot: "shoes" }, shoes_sandals: { slot: "shoes" },
    shoes_furboots:{ slot: "shoes", covers: { below: .33 } }, shoes_pointy: { slot: "shoes" }, shoes_pixel: { slot: "shoes" },
    back_pack:     { slot: "back", base: true }, back_cape: { slot: "back", hairLies: .56 }, back_featherwings: { slot: "back" },
    back_dragonwings: { slot: "back" }, back_batwings: { slot: "back" }, back_shield: { slot: "back" },
    back_jetpack:  { slot: "back" }, back_broom: { slot: "back" },
    neck_scarf:    { slot: "neck", base: true }, neck_bowtie: { slot: "neck" }, neck_amulet: { slot: "neck" },
    neck_furcollar:{ slot: "neck" },
    hair_bald: { slot: "hair", bare: true }, hair_crew: { slot: "hair" }, hair_sidepart: { slot: "hair" }, hair_quiff: { slot: "hair" }, hair_slick: { slot: "hair" }, hair_curtains: { slot: "hair" }, hair_moptop: { slot: "hair" }, hair_pixie: { slot: "hair" }, hair_undercut: { slot: "hair" }, hair_fauxhawk: { slot: "hair" }, hair_mohawk: { slot: "hair" }, hair_flame: { slot: "hair" }, hair_afro: { slot: "hair" }, hair_bigafro: { slot: "hair" }, hair_puffs: { slot: "hair" }, hair_hightop: { slot: "hair" }, hair_curlfade: { slot: "hair" }, hair_waves: { slot: "hair" }, hair_twists: { slot: "hair" }, hair_locs: { slot: "hair" }, hair_shortlocs: { slot: "hair" }, hair_locbun: { slot: "hair" }, hair_cornrows: { slot: "hair" }, hair_boxbraids: { slot: "hair" }, hair_bantu: { slot: "hair" }, hair_coily: { slot: "hair" }, hair_wavybob: { slot: "hair" }, hair_hime: { slot: "hair" }, hair_wavy: { slot: "hair" }, hair_shag: { slot: "hair" }, hair_halfup: { slot: "hair" }, hair_highpony: { slot: "hair" }, hair_sidebraid: { slot: "hair" }, hair_plait: { slot: "hair" }, hair_spacebuns: { slot: "hair" }, hair_lowbun: { slot: "hair" }, hair_pigtails: { slot: "hair" }, hair_crown: { slot: "hair" }, hair_ringlets: { slot: "hair" }, hair_cloud: { slot: "hair" }, hair_raider: { slot: "hair" }, hair_pixel: { slot: "hair" }, hair_nightwing: { slot: "hair" }, hair_swirl: { slot: "hair" }, hair_comet: { slot: "hair" },
    // the face (shapes in tools/explorer/face.py)
    eyes_round: { slot: "eyeShape", base: true }, eyes_button: { slot: "eyeShape" }, eyes_almond: { slot: "eyeShape" }, eyes_sleepy: { slot: "eyeShape" }, eyes_lashes: { slot: "eyeShape" }, eyes_cat: { slot: "eyeShape" }, eyes_sparkle: { slot: "eyeShape" }, eyes_keen: { slot: "eyeShape" }, eyes_wide: { slot: "eyeShape" }, eyes_happy: { slot: "eyeShape" }, eyes_wink: { slot: "eyeShape" },
    brows_soft: { slot: "brows", base: true }, brows_straight: { slot: "brows" }, brows_bold: { slot: "brows" }, brows_arched: { slot: "brows" }, brows_thin: { slot: "brows" }, brows_fierce: { slot: "brows" }, brows_worried: { slot: "brows" }, brows_slit: { slot: "brows" },
    mouth_smile: { slot: "mouth", base: true }, mouth_grin: { slot: "mouth" }, mouth_laugh: { slot: "mouth" }, mouth_smirk: { slot: "mouth" }, mouth_neutral: { slot: "mouth" }, mouth_cat: { slot: "mouth" }, mouth_tongue: { slot: "mouth" }, mouth_fang: { slot: "mouth" }, mouth_lips: { slot: "mouth" }, mouth_oh: { slot: "mouth" }, mouth_frown: { slot: "mouth" },
    marks_blush: { slot: "marks", base: true }, marks_rosy: { slot: "marks" }, marks_freckles: { slot: "marks" }, marks_beauty: { slot: "marks" }, marks_scar: { slot: "marks" }, marks_plaster: { slot: "marks" }, marks_vitiligo: { slot: "marks" }, marks_warpaint: { slot: "marks" }, marks_whiskers: { slot: "marks" }, marks_shadow: { slot: "marks" }, marks_stars: { slot: "marks" },
    beard_stubble: { slot: "beard" }, beard_short: { slot: "beard" }, beard_full: { slot: "beard" }, beard_moustache: { slot: "beard" }, beard_handlebar: { slot: "beard" }, beard_goatee: { slot: "beard" }, beard_chops: { slot: "beard" }, beard_long: { slot: "beard" }, beard_braided: { slot: "beard" },
    // land sets (Dec 24): new shapes, built by tools/blender/make_outfits.py like the rest
    hat_startiara: { slot: "hat", hair: "keep" }, hat_dragonhood: { slot: "hat", hair: "hood" },
    neck_highcollar: { slot: "neck", covers: { hair: 1.74 } },
    back_orbit: { slot: "back", floats: true }, back_lantern: { slot: "back" }, back_pixelsword: { slot: "back" }, back_spellbook: { slot: "back", floats: true },
    // classic monsters (Dec 24, Dark Universe)
    back_highcape: { slot: "back", covers: { hair: 1.74 } }, hat_widebrim: { slot: "hat", hair: "cap" }, top_longcoat: { slot: "top", covers: { above: .36 } }, back_crossbow: { slot: "back" },
    top_patchcoat: { slot: "top", covers: { above: .33 } }, face_stitches: { slot: "face" }, top_gown: { slot: "top", covers: { above: .34 } }, hat_veil: { slot: "hat", hair: "keep" },
    face_operamask: { slot: "face" }, back_operacloak: { slot: "back", hairLies: .56 }, top_labcoat: { slot: "top", covers: { above: .38 } }, face_goggles: { slot: "face" }, back_sparkjar: { slot: "back" },
    hat_wolfears: { slot: "hat", hair: "keep", sits: true }, face_wolfmuzzle: { slot: "face" }, top_tornshirt: { slot: "top", covers: { above: .84 } }, back_wolftail: { slot: "back" }, shoes_wolfpaws: { slot: "shoes" },
    // faction pieces (Dec 24): docs/FACTIONS.md
    neck_facmedal: { slot: "neck" }, top_varsity: { slot: "top", covers: { above: .8 } }, back_facbanner: { slot: "back" }, neck_batmedal: { slot: "neck" }, back_batbanner: { slot: "back" },
    hat_candlecrown: { slot: "hat", hair: "keep", sits: true }, back_coffinpack: { slot: "back" }, hat_cauldron: { slot: "hat", hair: "cap" }, back_wandquiver: { slot: "back" },
    hat_dragonet: { slot: "hat", hair: "keep", sits: true }, back_eggsling: { slot: "back" }, hat_joystick: { slot: "hat", hair: "cap" }, back_arcade: { slot: "back" },
    hat_armillary: { slot: "hat", hair: "keep", sits: true }, back_portal: { slot: "back", floats: true },
    // arena pieces (Dec 25): docs/RANKED.md
    shoes_ring: { slot: "shoes", covers: { below: .5 } }, top_ringrobe: { slot: "top", covers: { above: .5 } }, face_visor: { slot: "face" }, hat_crest: { slot: "hat", hair: "cap" }, back_laurelwings: { slot: "back" }, back_trophy: { slot: "back" },
    hat_swampcrown: { slot: "hat", hair: "cap" }, face_gills: { slot: "face" }, top_mossy: { slot: "top", covers: { above: .62 } }, shoes_webbed: { slot: "shoes" },
  },

  items: [
    /* ---------- arena pieces (Dec 25): only from ranked battles. unlock { ranked: "gold" } = reaching that rank
       (js/ranked-data.js); { rankedWins: 10 } = that many ranked wins; { ladder: 1 } = first on a week's ladder. docs/RANKED.md ---------- */
    { id: "rk_neck", name: "Contender's medal", slot: "neck", part: "neck_facmedal", rarity: "uncommon", set: "arena", unlock: { rankedWins: 5 }, desc: "Five ranked wins, and every one of them counted.", colours: { main: "#b83227", trim: "#d98a4a", detail: "#ffe9b0" }, variants: [{ name: "Steel", main: "#2f4a7a", trim: "#c8d2de", detail: "#ffffff" }] },
    { id: "rk_shoes", name: "Ringside boots", slot: "shoes", part: "shoes_ring", rarity: "rare", set: "arena", unlock: { ranked: "silver" }, desc: "Laced to the top, light on the turn.", colours: { main: "#c22f2a", trim: "#f6f1e6", detail: "#ffd24a" }, variants: [{ name: "Midnight", main: "#20263e", trim: "#e8ecf4", detail: "#7fd8ff" }, { name: "Snow", main: "#f1efe9", trim: "#c22f2a", detail: "#ffd24a" }] },
    { id: "rk_bottoms", name: "Ring shorts", slot: "bottoms", part: "bottoms_shorts", rarity: "rare", set: "arena", unlock: { rankedWins: 25 }, desc: "Roomy enough for a victory dance.", colours: { main: "#f6f1e6", trim: "#c22f2a", detail: "#ffd24a" }, variants: [{ name: "Midnight", main: "#20263e", trim: "#7fd8ff", detail: "#e8ecf4" }, { name: "Red", main: "#c22f2a", trim: "#f6f1e6", detail: "#ffd24a" }] },
    { id: "rk_top", name: "Golden corner robe", slot: "top", part: "top_ringrobe", rarity: "epic", set: "arena", unlock: { ranked: "gold" }, desc: "Satin, a star on the back, and a very good entrance.", colours: { main: "#c22f2a", trim: "#ffd24a", detail: "#fff3cf" }, variants: [{ name: "Midnight", main: "#20263e", trim: "#7fd8ff", detail: "#e8ecf4" }, { name: "Royal", main: "#5a2f96", trim: "#f0c860", detail: "#fff3cf" }, { name: "Snow", main: "#f3f0ea", trim: "#c22f2a", detail: "#ffd24a" }] },
    { id: "rk_face", name: "Focus visor", slot: "face", part: "face_visor", rarity: "epic", set: "arena", unlock: { ranked: "platinum" }, desc: "Shows you the next three moves. Or your own reflection.", colours: { main: "#dfe6ee", trim: "#6ff0e0", detail: "#38c8d8" }, variants: [{ name: "Ember", main: "#3a2a2a", trim: "#ffb347", detail: "#ff7a3a" }, { name: "Violet", main: "#2e2748", trim: "#e0a8ff", detail: "#a060f0" }] },
    { id: "rk_hat", name: "Crested helm", slot: "hat", part: "hat_crest", rarity: "legendary", set: "arena", unlock: { ranked: "diamond" }, desc: "The crest stands up all by itself when the bell rings.", colours: { main: "#cfd8e4", trim: "#ffd24a", detail: "#d8322a" }, variants: [{ name: "Midnight", main: "#39435e", trim: "#b8c8e0", detail: "#48b8ff" }, { name: "Bronze", main: "#c88a4a", trim: "#7a4a22", detail: "#f6f1e6" }] },
    { id: "rk_back", name: "Laurel wings", slot: "back", part: "back_laurelwings", rarity: "legendary", set: "arena", unlock: { ranked: "legend" }, desc: "One golden leaf for every battle it took to get here.", colours: { main: "#ffcf48", trim: "#c8902a", detail: "#ff6a5a" }, variants: [{ name: "Silver", main: "#dfe8f2", trim: "#93a4b8", detail: "#6fd0ff" }, { name: "Evergreen", main: "#4fae62", trim: "#c8902a", detail: "#ffe27a" }] },
    { id: "rk_cup", name: "The ladder cup", slot: "back", part: "back_trophy", rarity: "legendary", set: "arena", unlock: { ladder: 1 }, desc: "For finishing a week at the very top of the ladder. Heavy, and worth it.", colours: { main: "#ffcf48", trim: "#6a4226", detail: "#7fe8ff" }, variants: [{ name: "Silver", main: "#dfe6ee", trim: "#3a3f52", detail: "#ff8ac0" }] },
    /* ---------- faction pieces (Dec 24): unlocked with faction points. unlock { faction, rank } = that
       faction's rank (js/factions-data.js); { champion } = being in the best faction of a week. docs/FACTIONS.md ---------- */
    { id: "fac_gloom_neck", name: "Bone medal", slot: "neck", part: "neck_batmedal", rarity: "uncommon", unlock: { faction: "gloom", rank: 2 }, desc: "A little bat on a ribbon. It looks proud when you win.", colours: { main: "#4a2f78", trim: "#8fe07a", detail: "#d8c8ff" } },
    { id: "fac_gloom_top", name: "Midnight howlers jacket", slot: "top", part: "top_varsity", rarity: "rare", unlock: { faction: "gloom", rank: 4 }, desc: "Monster colors, for the team that plays after dark.", colours: { main: "#4a2f78", trim: "#8fe07a", detail: "#d8c8ff" } },
    { id: "fac_gloom_hat", name: "Candle crown", slot: "hat", part: "hat_candlecrown", rarity: "epic", unlock: { faction: "gloom", rank: 6 }, desc: "Six candles that never burn down and never drip on the carpet.", colours: { main: "#e8e0cc", trim: "#5a4a3a", detail: "#8fe07a" } },
    { id: "fac_gloom_back", name: "Coffin pack", slot: "back", part: "back_coffinpack", rarity: "legendary", unlock: { faction: "gloom", rank: 8 }, desc: "Roomy, velvet lined, and something inside is looking back.", colours: { main: "#3a2a22", trim: "#9b7bd0", detail: "#8fe07a" } },
    { id: "fac_gloom_banner", name: "Monster champion banner", slot: "back", part: "back_batbanner", rarity: "legendary", unlock: { champion: "gloom" }, desc: "Carried by the best faction of the week.", colours: { main: "#4a2f78", trim: "#8fe07a", detail: "#d8c8ff" } },
    { id: "fac_arcane_neck", name: "Rune medal", slot: "neck", part: "neck_facmedal", rarity: "uncommon", unlock: { faction: "arcane", rank: 2 }, desc: "Warm to the touch when magic is near.", colours: { main: "#7a3a92", trim: "#e2c262", detail: "#f2a8ff" } },
    { id: "fac_arcane_top", name: "Spell team jacket", slot: "top", part: "top_varsity", rarity: "rare", unlock: { faction: "arcane", rank: 4 }, desc: "Wizard colors, with a sleeve for each kind of magic.", colours: { main: "#7a3a92", trim: "#e2c262", detail: "#f2a8ff" } },
    { id: "fac_arcane_hat", name: "Bubbling cauldron", slot: "hat", part: "hat_cauldron", rarity: "epic", unlock: { faction: "arcane", rank: 6 }, desc: "Tonight's potion is simmering. Do not tip your head.", colours: { main: "#3a3a46", trim: "#e2c262", detail: "#9fffd0" } },
    { id: "fac_arcane_back", name: "Wand quiver", slot: "back", part: "back_wandquiver", rarity: "legendary", unlock: { faction: "arcane", rank: 8 }, desc: "Seven wands, one for every day of the week.", colours: { main: "#5a2f3e", trim: "#e2c262", detail: "#f2a8ff" } },
    { id: "fac_arcane_banner", name: "Wizard champion banner", slot: "back", part: "back_facbanner", rarity: "legendary", unlock: { champion: "arcane" }, desc: "Carried by the best faction of the week.", colours: { main: "#7a3a92", trim: "#e2c262", detail: "#f2a8ff" } },
    { id: "fac_dragon_neck", name: "Dragon-scale medal", slot: "neck", part: "neck_facmedal", rarity: "uncommon", unlock: { faction: "dragon", rank: 2 }, desc: "A shed scale, polished every morning.", colours: { main: "#a8431c", trim: "#f4e4c8", detail: "#7fd8ff" } },
    { id: "fac_dragon_top", name: "Sky riders jacket", slot: "top", part: "top_varsity", rarity: "rare", unlock: { faction: "dragon", rank: 4 }, desc: "Dragon Tamer colors, tested in a real headwind.", colours: { main: "#a8431c", trim: "#f4e4c8", detail: "#7fd8ff" } },
    { id: "fac_dragon_hat", name: "Sleepy hatchling", slot: "hat", part: "hat_dragonet", rarity: "epic", unlock: { faction: "dragon", rank: 6 }, desc: "It fell asleep up there and nobody dares to move it.", colours: { main: "#2f9a8a", trim: "#f4e4c8", detail: "#ffb347" } },
    { id: "fac_dragon_back", name: "Egg sling", slot: "back", part: "back_eggsling", rarity: "legendary", unlock: { faction: "dragon", rank: 8 }, desc: "Keep it warm. It is nearly time.", colours: { main: "#7a4a2a", trim: "#d8c8a8", detail: "#ff8a3a" } },
    { id: "fac_dragon_banner", name: "Dragon Tamer champion banner", slot: "back", part: "back_facbanner", rarity: "legendary", unlock: { champion: "dragon" }, desc: "Carried by the best faction of the week.", colours: { main: "#a8431c", trim: "#f4e4c8", detail: "#7fd8ff" } },
    { id: "fac_pixel_neck", name: "Coin-op medal", slot: "neck", part: "neck_facmedal", rarity: "uncommon", unlock: { faction: "pixel", rank: 2 }, desc: "Good for one more try.", colours: { main: "#d83a26", trim: "#ffd84a", detail: "#3ad0f6" } },
    { id: "fac_pixel_top", name: "Player one jacket", slot: "top", part: "top_varsity", rarity: "rare", unlock: { faction: "pixel", rank: 4 }, desc: "Gamer colors. Tag your high score on the back.", colours: { main: "#d83a26", trim: "#ffd84a", detail: "#3ad0f6" } },
    { id: "fac_pixel_hat", name: "Joystick cap", slot: "hat", part: "hat_joystick", rarity: "epic", unlock: { faction: "pixel", rank: 6 }, desc: "Up, up, down, down. You know the rest.", colours: { main: "#2a2f45", trim: "#e8402a", detail: "#ffd84a" } },
    { id: "fac_pixel_back", name: "Arcade backpack", slot: "back", part: "back_arcade", rarity: "legendary", unlock: { faction: "pixel", rank: 8 }, desc: "A whole arcade cabinet, still humming.", colours: { main: "#e8402a", trim: "#ffd84a", detail: "#3ad0f6" } },
    { id: "fac_pixel_banner", name: "Gamer champion banner", slot: "back", part: "back_facbanner", rarity: "legendary", unlock: { champion: "pixel" }, desc: "Carried by the best faction of the week.", colours: { main: "#d83a26", trim: "#ffd84a", detail: "#3ad0f6" } },
    { id: "fac_hub_neck", name: "Compass-star medal", slot: "neck", part: "neck_facmedal", rarity: "uncommon", unlock: { faction: "hub", rank: 2 }, desc: "Always points to the next world.", colours: { main: "#2b2f6e", trim: "#e8c35a", detail: "#9ad8ff" } },
    { id: "fac_hub_top", name: "Star travellers jacket", slot: "top", part: "top_varsity", rarity: "rare", unlock: { faction: "hub", rank: 4 }, desc: "World Hopper colors, stamped at every gate.", colours: { main: "#2b2f6e", trim: "#e8c35a", detail: "#9ad8ff" } },
    { id: "fac_hub_hat", name: "Armillary crown", slot: "hat", part: "hat_armillary", rarity: "epic", unlock: { faction: "hub", rank: 6 }, desc: "Three rings, one tiny sun, all of them spinning.", colours: { main: "#e8c35a", trim: "#9ad8ff", detail: "#fff2b0" } },
    { id: "fac_hub_back", name: "Pocket portal", slot: "back", part: "back_portal", rarity: "legendary", unlock: { faction: "hub", rank: 8 }, desc: "Step through and you are already there.", colours: { main: "#e8c35a", trim: "#2b2f6e", detail: "#9ad8ff" } },
    { id: "fac_hub_banner", name: "World Hopper champion banner", slot: "back", part: "back_facbanner", rarity: "legendary", unlock: { champion: "hub" }, desc: "Carried by the best faction of the week.", colours: { main: "#2b2f6e", trim: "#e8c35a", detail: "#9ad8ff" } },
    /* ---------- classic monsters (Dec 24): Dark Universe outfits from the public-domain novels and
       folklore, our own designs. set: names OUTFITS.sets. Earned from Dark Universe chests, Count Dracula
       (leader vesper) and the mon_* challenges; the rarest pieces make the strongest looks. ---------- */
    { id: "mon_count_back", name: "Count's high-collared cape", slot: "back", part: "back_highcape", rarity: "legendary", set: "count", unlock: { leader: "vesper" }, desc: "Floor-length, lined in red, with a collar that stands up on its own.", colours: { main: "#16121c", trim: "#9b1a2a", detail: "#d4a520" } },
    { id: "mon_count_top", name: "Count's evening coat", slot: "top", part: "top_tailcoat", rarity: "epic", set: "count", unlock: { chest: "gloom", weight: 2 }, desc: "Black velvet tails for a very late dinner.", colours: { main: "#1e1a24", trim: "#2b2233", detail: "#f4efe6" } },
    { id: "mon_count_neck", name: "Count's medallion", slot: "neck", part: "neck_amulet", rarity: "rare", set: "count", unlock: { challenge: "mon_count" }, desc: "An old family crest with a deep red stone.", colours: { main: "#d4a520", trim: "#d4a520", detail: "#c8102e" } },
    { id: "mon_count_bottoms", name: "Evening trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "count", unlock: { chest: "gloom", weight: 4 }, desc: "Pressed sharp enough to cut a cobweb.", colours: { main: "#16121c", trim: "#2b2233", detail: "#d4a520" } },
    { id: "mon_count_shoes", name: "Polished shoes", slot: "shoes", part: "shoes_pointy", rarity: "uncommon", set: "count", unlock: { chest: "gloom", weight: 4 }, desc: "Silent on the castle stairs.", colours: { main: "#16121c", trim: "#9aa0a8", detail: "#c8102e" } },
    { id: "mon_hunter_hat", name: "Hunter's wide hat", slot: "hat", part: "hat_widebrim", rarity: "rare", set: "hunter", unlock: { chest: "gloom", weight: 3 }, desc: "Keeps off the rain and anything dripping from the rafters.", colours: { main: "#3a2a1e", trim: "#1e1a18", detail: "#c9a24a" } },
    { id: "mon_hunter_top", name: "Hunter's long coat", slot: "top", part: "top_longcoat", rarity: "epic", set: "hunter", unlock: { challenge: "mon_hunter_coat" }, desc: "Scuffed leather, deep pockets, a belt for every tool.", colours: { main: "#5a3a24", trim: "#2a1d18", detail: "#c9a24a" } },
    { id: "mon_hunter_back", name: "Crossbow and stakes", slot: "back", part: "back_crossbow", rarity: "epic", set: "hunter", unlock: { challenge: "mon_hunter" }, desc: "A trusty crossbow and a quiver of sharpened stakes.", colours: { main: "#6a4a2a", trim: "#8a5a32", detail: "#c9a24a" } },
    { id: "mon_hunter_bottoms", name: "Riding trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "hunter", unlock: { chest: "gloom", weight: 4 }, desc: "Patched at the knees from kneeling at crypt doors.", colours: { main: "#4a3a2a", trim: "#2a1d18", detail: "#c9a24a" } },
    { id: "mon_hunter_shoes", name: "Hunter's tall boots", slot: "shoes", part: "shoes_boots", rarity: "uncommon", set: "hunter", unlock: { chest: "gloom", weight: 4 }, desc: "Laced tight for long nights.", colours: { main: "#2a1d18", trim: "#4a3a2a", detail: "#c9a24a" } },
    { id: "mon_creature_top", name: "Patched greatcoat", slot: "top", part: "top_patchcoat", rarity: "epic", set: "creature", unlock: { chest: "gloom", weight: 2 }, desc: "Too big, sewn from a dozen coats, and somehow very warm.", colours: { main: "#4a5244", trim: "#6a5a4a", detail: "#3a4a5a" } },
    { id: "mon_creature_face", name: "Stitches", slot: "face", part: "face_stitches", rarity: "rare", set: "creature", unlock: { challenge: "mon_creature" }, desc: "Neat stitches across the brow and one cheek. Painted on, promise.", colours: { main: "#2a1d18", trim: "#3a2a22", detail: "#3a2a22" } },
    { id: "mon_creature_bottoms", name: "Ragged trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "creature", unlock: { chest: "gloom", weight: 4 }, desc: "A little short in the leg.", colours: { main: "#3a4038", trim: "#2a2a22", detail: "#6a5a4a" } },
    { id: "mon_creature_shoes", name: "Heavy boots", slot: "shoes", part: "shoes_furboots", rarity: "uncommon", set: "creature", unlock: { chest: "gloom", weight: 4 }, desc: "Big, clumpy and very sure-footed.", colours: { main: "#2a2420", trim: "#3a3430", detail: "#1e1a18" } },
    { id: "mon_bride_top", name: "Tattered wedding gown", slot: "top", part: "top_gown", rarity: "legendary", set: "bride", unlock: { challenge: "mon_bride" }, desc: "Lace, ribbon, and a hem torn on the way out of the laboratory.", colours: { main: "#efe8dc", trim: "#cfc4b0", detail: "#f4efe6" } },
    { id: "mon_bride_hat", name: "Torn veil", slot: "hat", part: "hat_veil", rarity: "epic", set: "bride", unlock: { chest: "gloom", weight: 1 }, desc: "A long veil and a crown of pale flowers.", colours: { main: "#f4f1ea", trim: "#e8e0d0", detail: "#c9a8d8" } },
    { id: "mon_bride_shoes", name: "Bride's slippers", slot: "shoes", part: "shoes_pointy", rarity: "uncommon", set: "bride", unlock: { chest: "gloom", weight: 4 }, desc: "Satin, a little scuffed.", colours: { main: "#f4efe6", trim: "#cfc4b0", detail: "#c9a8d8" } },
    // the opera ghost (from Leroux's novel; our own mask, not the stage musical's)
    { id: "mon_phantom_face", name: "Opera ghost's mask", slot: "face", part: "face_operamask", rarity: "legendary", set: "phantom", unlock: { challenge: "mon_phantom" }, desc: "Midnight silk edged in gold, swept up at the temples.", colours: { main: "#283070", trim: "#d4a520", detail: "#d4a520" } },
    { id: "mon_phantom_back", name: "Opera cloak", slot: "back", part: "back_operacloak", rarity: "epic", set: "phantom", unlock: { chest: "gloom", weight: 1 }, desc: "A long cloak and a short shoulder cape, lined in deep red.", colours: { main: "#141218", trim: "#6a1020", detail: "#d4a520" } },
    { id: "mon_phantom_top", name: "Box seat tailcoat", slot: "top", part: "top_tailcoat", rarity: "rare", set: "phantom", unlock: { chest: "gloom", weight: 3 }, desc: "For watching from Box Five.", colours: { main: "#1a1820", trim: "#2a2630", detail: "#f4f1ea" } },
    { id: "mon_phantom_hat", name: "Opera hat", slot: "hat", part: "hat_tophat", rarity: "rare", set: "phantom", unlock: { chest: "gloom", weight: 3 }, desc: "Tall, black, and banded in red.", colours: { main: "#16141a", trim: "#6a1020", detail: "#d4a520" } },
    { id: "mon_phantom_neck", name: "White tie", slot: "neck", part: "neck_bowtie", rarity: "uncommon", set: "phantom", unlock: { chest: "gloom", weight: 4 }, desc: "Crisp enough for opening night.", colours: { main: "#f4f1ea", trim: "#d8d2c4", detail: "#d4a520" } },
    { id: "mon_phantom_bottoms", name: "Evening trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "phantom", unlock: { chest: "gloom", weight: 4 }, desc: "With a silk stripe down the side.", colours: { main: "#16141a", trim: "#2a2630", detail: "#d4a520" } },
    { id: "mon_phantom_shoes", name: "Patent shoes", slot: "shoes", part: "shoes_pointy", rarity: "uncommon", set: "phantom", unlock: { chest: "gloom", weight: 4 }, desc: "Quiet in the cellars under the stage.", colours: { main: "#121016", trim: "#3a3640", detail: "#d4a520" } },
    // the lab assistant
    { id: "mon_assistant_face", name: "Mad science goggles", slot: "face", part: "face_goggles", rarity: "legendary", set: "assistant", unlock: { challenge: "mon_assistant" }, desc: "Mismatched glowing lenses, brass rims, dials that do something. Probably.", colours: { main: "#c9a24a", trim: "#5a3a24", detail: "#5cff9a" } },
    { id: "mon_assistant_top", name: "Lab coat and apron", slot: "top", part: "top_labcoat", rarity: "epic", set: "assistant", unlock: { challenge: "mon_assistant_coat" }, desc: "Starched white coat, brown leather apron, a wrench in the pocket.", colours: { main: "#f4f4f0", trim: "#7a4a2a", detail: "#c9a24a" } },
    { id: "mon_assistant_back", name: "Spark jar", slot: "back", part: "back_sparkjar", rarity: "rare", set: "assistant", unlock: { chest: "gloom", weight: 2 }, desc: "A jar of bottled lightning. Do not shake.", colours: { main: "#c9a24a", trim: "#5a3a24", detail: "#7fdcff" } },
    { id: "mon_assistant_bottoms", name: "Workshop trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "assistant", unlock: { chest: "gloom", weight: 4 }, desc: "Singed at the cuffs.", colours: { main: "#5a5a62", trim: "#3a3a40", detail: "#c9a24a" } },
    { id: "mon_assistant_shoes", name: "Workshop boots", slot: "shoes", part: "shoes_boots", rarity: "uncommon", set: "assistant", unlock: { chest: "gloom", weight: 4 }, desc: "Rubber soles, just in case.", colours: { main: "#4a3022", trim: "#2a1d18", detail: "#c9a24a" } },
    // the werewolf
    { id: "mon_werewolf_face", name: "Wolf snout", slot: "face", part: "face_wolfmuzzle", rarity: "legendary", set: "werewolf", unlock: { challenge: "mon_werewolf" }, desc: "A furry snout, a cold nose and two little fangs.", colours: { main: "#7a6250", trim: "#b8a088", detail: "#1e1a18" } },
    { id: "mon_werewolf_back", name: "Bushy tail", slot: "back", part: "back_wolftail", rarity: "epic", set: "werewolf", unlock: { chest: "gloom", weight: 1 }, desc: "It wags when you find a chest.", colours: { main: "#6a5444", trim: "#d8c8b0", detail: "#3a2a22" } },
    { id: "mon_werewolf_top", name: "Torn shirt", slot: "top", part: "top_tornshirt", rarity: "epic", set: "werewolf", unlock: { challenge: "mon_werewolf_shirt" }, desc: "Split at every seam, with furry arms and clawed hands.", colours: { main: "#8a3a2a", trim: "#5a2a22", detail: "#6a5444" } },
    { id: "mon_werewolf_hat", name: "Wolf ears", slot: "hat", part: "hat_wolfears", rarity: "rare", set: "werewolf", unlock: { chest: "gloom", weight: 3 }, desc: "They twitch at every rustle.", colours: { main: "#6a5444", trim: "#d8a8a0", detail: "#3a2a22" } },
    { id: "mon_werewolf_shoes", name: "Wolf paws", slot: "shoes", part: "shoes_wolfpaws", rarity: "rare", set: "werewolf", unlock: { chest: "gloom", weight: 3 }, desc: "Big furry feet with claws.", colours: { main: "#6a5444", trim: "#f0e8d8", detail: "#3a2a22" } },
    { id: "mon_werewolf_bottoms", name: "Torn trousers", slot: "bottoms", part: "bottoms_shorts", rarity: "uncommon", set: "werewolf", unlock: { chest: "gloom", weight: 4 }, desc: "They used to reach the ankles.", colours: { main: "#3a4a6a", trim: "#2a3450", detail: "#c9a24a" } },
    // the swamp monster (our own creature)
    { id: "mon_swamp_hat", name: "Bog crown", slot: "hat", part: "hat_swampcrown", rarity: "legendary", set: "swamp", unlock: { challenge: "mon_swamp" }, desc: "Dripping moss, a few reeds and a lily pad with a flower on top.", colours: { main: "#4a6a2a", trim: "#7a7a3a", detail: "#3a8a4a" } },
    { id: "mon_swamp_top", name: "Mossy body", slot: "top", part: "top_mossy", rarity: "epic", set: "swamp", unlock: { challenge: "mon_swamp_top" }, desc: "Weed, vines and the odd mushroom.", colours: { main: "#3f5f2a", trim: "#2f4a22", detail: "#c0562a" } },
    { id: "mon_swamp_face", name: "Gills", slot: "face", part: "face_gills", rarity: "rare", set: "swamp", unlock: { chest: "gloom", weight: 3 }, desc: "For breathing at the bottom of the bog.", colours: { main: "#c2585a", trim: "#5a8a6a", detail: "#5a8a6a" } },
    { id: "mon_swamp_shoes", name: "Webbed feet", slot: "shoes", part: "shoes_webbed", rarity: "rare", set: "swamp", unlock: { chest: "gloom", weight: 3 }, desc: "Three toes and a lot of splash.", colours: { main: "#4a7a4a", trim: "#5a8a5a", detail: "#3a5a3a" } },
    { id: "mon_swamp_bottoms", name: "Muddy trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "swamp", unlock: { chest: "gloom", weight: 4 }, desc: "Never quite dry.", colours: { main: "#3a3a2a", trim: "#2a2a1e", detail: "#6a6a4a" } },
    /* ---------- land sets (Dec 24): six themed pieces per land, set: names OUTFITS.sets.
       Earned from that land: chests (chest + weight), its leader (leader), and two land
       challenges (CHALLENGES "set_<land>_chests" / "set_<land>_dex"). docs/OUTFITS.md "Land sets". ---------- */
    { id: "set_hub_hat", name: "Star tiara", slot: "hat", part: "hat_startiara", rarity: "epic", set: "starfarer", unlock: { chest: "hub", weight: 2 }, desc: "The star at the front glows a little brighter at night.", colours: { main: "#e8c35a", trim: "#fff2b0", detail: "#9ad8ff" } },
    { id: "set_hub_neck", name: "Comet pendant", slot: "neck", part: "neck_amulet", rarity: "rare", set: "starfarer", unlock: { challenge: "set_hub_dex" }, desc: "A sliver of comet tail in a gold frame.", colours: { main: "#2b2f6e", trim: "#e8c35a", detail: "#9ad8ff" } },
    { id: "set_hub_top", name: "Starfarer coat", slot: "top", part: "top_tailcoat", rarity: "rare", set: "starfarer", unlock: { chest: "hub", weight: 3 }, desc: "Navy and gold, cut for long trips between stars.", colours: { main: "#2b2f6e", trim: "#e8c35a", detail: "#f4efe6" } },
    { id: "set_hub_bottoms", name: "Nebula trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "starfarer", unlock: { chest: "hub", weight: 4 }, desc: "Dyed the purple of a far-off nebula.", colours: { main: "#3a2f7a", trim: "#c49aff", detail: "#e8c35a" } },
    { id: "set_hub_shoes", name: "Moonwalk slippers", slot: "shoes", part: "shoes_pointy", rarity: "rare", set: "starfarer", unlock: { challenge: "set_hub_chests" }, desc: "Light enough to bounce.", colours: { main: "#cfd6f0", trim: "#e8c35a", detail: "#9ad8ff" } },
    { id: "set_hub_back", name: "Little planet", slot: "back", part: "back_orbit", rarity: "epic", set: "starfarer", unlock: { leader: "astra" }, desc: "Your own tiny world, ring and moons included.", colours: { main: "#6a7ae8", trim: "#ffd24a", detail: "#9ad8ff" } },
    { id: "set_gloom_hat", name: "Nightwatch cap", slot: "hat", part: "hat_explorer", rarity: "uncommon", set: "nightwatch", unlock: { chest: "gloom", weight: 4 }, desc: "For walking the village after dark.", colours: { main: "#2b2233", trim: "#3a4a2a", detail: "#8fe07a" } },
    { id: "set_gloom_neck", name: "Count's high collar", slot: "neck", part: "neck_highcollar", rarity: "epic", set: "nightwatch", unlock: { leader: "vesper" }, desc: "Stands up by itself, very dramatically.", colours: { main: "#1e1a24", trim: "#9b2a3a", detail: "#ff4a5a" } },
    { id: "set_gloom_top", name: "Stitched hoodie", slot: "top", part: "top_hoodie", rarity: "rare", set: "nightwatch", unlock: { chest: "gloom", weight: 3 }, desc: "Patched together from three other hoodies. It works.", colours: { main: "#4a3a5a", trim: "#8fe07a", detail: "#2b2233" } },
    { id: "set_gloom_bottoms", name: "Patchwork trousers", slot: "bottoms", part: "bottoms_stripes", rarity: "uncommon", set: "nightwatch", unlock: { chest: "gloom", weight: 4 }, desc: "Sewn by lamplight.", colours: { main: "#3a3344", trim: "#6a5a7a", detail: "#8fe07a" } },
    { id: "set_gloom_shoes", name: "Graveyard boots", slot: "shoes", part: "shoes_boots", rarity: "rare", set: "nightwatch", unlock: { challenge: "set_gloom_chests" }, desc: "A little muddy. Best not to ask.", colours: { main: "#2b2233", trim: "#5a4a3a", detail: "#8fe07a" } },
    { id: "set_gloom_back", name: "Will-o'-wisp lantern", slot: "back", part: "back_lantern", rarity: "epic", set: "nightwatch", unlock: { challenge: "set_gloom_dex" }, desc: "The light inside follows its own way home.", colours: { main: "#3a2a22", trim: "#5a5a66", detail: "#8fe07a" } },
    { id: "set_pixel_hat", name: "Respawn beanie", slot: "hat", part: "hat_beanie", rarity: "uncommon", set: "arcadehero", unlock: { chest: "pixel", weight: 4 }, desc: "Comes with one extra life (not really).", colours: { main: "#e8402a", trim: "#ffd84a", detail: "#3ad0f6" } },
    { id: "set_pixel_face", name: "Power-up shades", slot: "face", part: "face_starshades", rarity: "rare", set: "arcadehero", unlock: { challenge: "set_pixel_dex" }, desc: "Everything looks like a bonus round.", colours: { main: "#ffd84a", trim: "#e8402a", detail: "#3ad0f6" } },
    { id: "set_pixel_top", name: "Arcade hero tee", slot: "top", part: "top_pixeltee", rarity: "uncommon", set: "arcadehero", unlock: { chest: "pixel", weight: 3 }, desc: "High score: you.", colours: { main: "#3ad0f6", trim: "#1e1a24", detail: "#ffd84a" } },
    { id: "set_pixel_bottoms", name: "Speedrun shorts", slot: "bottoms", part: "bottoms_shorts", rarity: "uncommon", set: "arcadehero", unlock: { chest: "pixel", weight: 4 }, desc: "Shaved a whole second off your walk.", colours: { main: "#1e3a8a", trim: "#ffd84a", detail: "#e8402a" } },
    { id: "set_pixel_shoes", name: "Double-jump sneakers", slot: "shoes", part: "shoes_pixel", rarity: "rare", set: "arcadehero", unlock: { challenge: "set_pixel_chests" }, desc: "The second jump is in your head.", colours: { main: "#e8402a", trim: "#f4efe6", detail: "#ffd84a" } },
    { id: "set_pixel_back", name: "Pixel blade", slot: "back", part: "back_pixelsword", rarity: "epic", set: "arcadehero", unlock: { leader: "brickhart" }, desc: "Eight bits sharp. A gift from King Brows.", colours: { main: "#bfe6ff", trim: "#8a5a32", detail: "#ffffff" } },
    { id: "set_arcane_hat", name: "Spellwright hat", slot: "hat", part: "hat_wizard", rarity: "rare", set: "spellwright", unlock: { chest: "arcane", weight: 3 }, desc: "Green felt, gold band, one bent tip.", colours: { main: "#2a4a3a", trim: "#c9a24a", detail: "#9fffd0" } },
    { id: "set_arcane_face", name: "Rune lens", slot: "face", part: "face_monocle", rarity: "rare", set: "spellwright", unlock: { challenge: "set_arcane_dex" }, desc: "Shows the runes nobody else can see.", colours: { main: "#c9a24a", trim: "#c9a24a", detail: "#9fffd0" } },
    { id: "set_arcane_top", name: "Spellwright robe", slot: "top", part: "top_robe", rarity: "rare", set: "spellwright", unlock: { chest: "arcane", weight: 3 }, desc: "Pockets for a wand, a quill and three snacks.", colours: { main: "#2a4a3a", trim: "#c9a24a", detail: "#9fffd0" } },
    { id: "set_arcane_bottoms", name: "Ink-stained trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "uncommon", set: "spellwright", unlock: { chest: "arcane", weight: 4 }, desc: "Every spot is a spell that almost worked.", colours: { main: "#2a2a3a", trim: "#4a3a6a", detail: "#c9a24a" } },
    { id: "set_arcane_shoes", name: "Silent-step shoes", slot: "shoes", part: "shoes_pointy", rarity: "uncommon", set: "spellwright", unlock: { challenge: "set_arcane_chests" }, desc: "For sneaking past sleeping beasts.", colours: { main: "#3a2a22", trim: "#c9a24a", detail: "#9fffd0" } },
    { id: "set_arcane_back", name: "Floating spellbook", slot: "back", part: "back_spellbook", rarity: "epic", set: "spellwright", unlock: { leader: "odile" }, desc: "It turns its own pages. Archmage Odile insisted.", colours: { main: "#6a2a3a", trim: "#c9a24a", detail: "#9fffd0" } },
    { id: "set_dragon_hat", name: "Dragon hood", slot: "hat", part: "hat_dragonhood", rarity: "epic", set: "dragonrider", unlock: { leader: "sigrun" }, desc: "Horns, spines and a very friendly snout.", colours: { main: "#3f7a4a", trim: "#c9b07a", detail: "#e8dcc4" } },
    { id: "set_dragon_neck", name: "Ember mantle", slot: "neck", part: "neck_furcollar", rarity: "rare", set: "dragonrider", unlock: { challenge: "set_dragon_dex" }, desc: "Warm as a dragon that just yawned.", colours: { main: "#8a3a22", trim: "#5a3a22", detail: "#ffb347" } },
    { id: "set_dragon_top", name: "Rider's tunic", slot: "top", part: "top_tunic", rarity: "uncommon", set: "dragonrider", unlock: { chest: "dragon", weight: 3 }, desc: "Reinforced where the saddle rubs.", colours: { main: "#5a6a3a", trim: "#8a5a32", detail: "#c9b07a" } },
    { id: "set_dragon_bottoms", name: "Saddle trousers", slot: "bottoms", part: "bottoms_furpants", rarity: "uncommon", set: "dragonrider", unlock: { chest: "dragon", weight: 4 }, desc: "Fur-lined for cold sky rides.", colours: { main: "#6a4a2a", trim: "#c9b07a", detail: "#3a2a1a" } },
    { id: "set_dragon_shoes", name: "Stirrup boots", slot: "shoes", part: "shoes_furboots", rarity: "rare", set: "dragonrider", unlock: { challenge: "set_dragon_chests" }, desc: "They grip the stirrups in a dive.", colours: { main: "#5a3a22", trim: "#c9b07a", detail: "#2a1d18" } },
    { id: "set_dragon_back", name: "Rider's cloak", slot: "back", part: "back_cape", rarity: "rare", set: "dragonrider", unlock: { chest: "dragon", weight: 3 }, desc: "Flaps nicely in a tailwind.", colours: { main: "#3f5a4a", trim: "#c9b07a", detail: "#ffb347" } },
    /* ---------- ritual bosses' pieces (RAIDS in data.js): a chance after beating any ritual boss ---------- */
    { id: "ritual_crown",   name: "Ritual crown",   slot: "hat",   part: "hat_crown",    rarity: "epic", unlock: { raid: true }, desc: "Still warm from the altar.", colours: { main: "#3a3a46", trim: "#7af0a0", detail: "#c8ffd8" } },
    { id: "ritual_robe",    name: "Ritual robe",    slot: "top",   part: "top_robe",     rarity: "epic", unlock: { raid: true }, desc: "Worn by the ones who answered the summoning.", colours: { main: "#1e1a2a", trim: "#7af0a0", detail: "#ffd24a" } },
    { id: "ritual_mantle",  name: "Ritual mantle",  slot: "back",  part: "back_cape",    rarity: "epic", unlock: { raid: true }, desc: "Glowing runes along the hem.", colours: { main: "#2a1e3a", trim: "#9ad8ff", detail: "#7af0a0" } },
    { id: "ritual_amulet",  name: "Ritual amulet",  slot: "neck",  part: "neck_amulet",  rarity: "epic", unlock: { raid: true }, desc: "A sliver of a boss's power, kept safe.", colours: { main: "#c8a040", trim: "#7af0a0", detail: "#ffffff" } },
    { id: "ritual_slippers", name: "Ritual slippers", slot: "shoes", part: "shoes_pointy", rarity: "epic", unlock: { raid: true }, desc: "Quiet steps around the stones.", colours: { main: "#1e1a2a", trim: "#7af0a0", detail: "#ffd24a" } },
    /* ---------- land leaders' pieces (LEADERS in data.js): a chance after every fight with that leader ---------- */
    { id: "vesper_tiara",   name: "Count's coronet",     slot: "hat",   part: "hat_crown",        rarity: "epic", unlock: { leader: "vesper" },    desc: "The old coronet of a Transylvanian count.", colours: { main: "#c8c8d8", trim: "#2b2233", detail: "#b48cff" } },
    { id: "vesper_coat",    name: "Count's coat",      slot: "top",   part: "top_tailcoat",     rarity: "epic", unlock: { leader: "vesper" },    desc: "Velvet tails with a blood-red lining.", colours: { main: "#2b2233", trim: "#9b2a3a", detail: "#c8c8d8" } },
    { id: "vesper_cape",    name: "Night-wing cape",   slot: "back",  part: "back_batwings",    rarity: "epic", unlock: { leader: "vesper" },    desc: "Unfolds by itself when the moon rises.", colours: { main: "#2b2233", trim: "#8a5cff", detail: "#b48cff" } },
    { id: "brick_cap",      name: "Turtle King's crown", slot: "hat", part: "hat_crown",     rarity: "epic", unlock: { leader: "brickhart" }, desc: "A little copy of King Brows's round-tipped crown.", colours: { main: "#ffd24a", trim: "#5ad0ff", detail: "#ffffff" } },
    { id: "brick_jacket",   name: "Royal shell robe",  slot: "top",   part: "top_robe",       rarity: "epic", unlock: { leader: "brickhart" }, desc: "Stone grey, with gold cracks that glow like his shell.", colours: { main: "#4a4640", trim: "#ffcc3a", detail: "#6f8f3c" } },
    { id: "brick_sneakers", name: "Slow-and-steady slippers", slot: "shoes", part: "shoes_pointy",      rarity: "epic", unlock: { leader: "brickhart" }, desc: "Comfy, sea-green, and fit for a king.", colours: { main: "#7fc4a8", trim: "#ffd24a", detail: "#5a3a8a" } },
    { id: "sigrun_helm",    name: "Stormborn helm",    slot: "hat",   part: "hat_viking",       rarity: "epic", unlock: { leader: "sigrun" },    desc: "Jarl Sigrun's helmet, dented by three dragons.", colours: { main: "#c8ccd4", trim: "#c98a4a", detail: "#f4efe6" } },
    { id: "sigrun_tunic",   name: "Jarl's tunic",      slot: "top",   part: "top_tunic",        rarity: "epic", unlock: { leader: "sigrun" },    desc: "Woven with the colors of the longship sails.", colours: { main: "#3d6fb0", trim: "#c98a4a", detail: "#e8dcc4" } },
    { id: "sigrun_shield",  name: "Longship shield",   slot: "back",  part: "back_shield",      rarity: "epic", unlock: { leader: "sigrun" },    desc: "Painted with a storm cloud and a dragon.", colours: { main: "#3d8ef0", trim: "#8a5a32", detail: "#ffe680" } },
    { id: "odile_hat",      name: "Archmage's hat",    slot: "hat",   part: "hat_wizard",       rarity: "epic", unlock: { leader: "odile" },     desc: "Odile's hat. It hums when spells are near.", colours: { main: "#1e2a5a", trim: "#e2c262", detail: "#9ad8ff" } },
    { id: "odile_robe",     name: "Runeweave robe",    slot: "top",   part: "top_robe",         rarity: "epic", unlock: { leader: "odile" },     desc: "The runes on it rearrange themselves while you sleep.", colours: { main: "#1e2a5a", trim: "#e2c262", detail: "#b48cff" } },
    { id: "odile_cape",     name: "Starlit cape",      slot: "back",  part: "back_cape",        rarity: "epic", unlock: { leader: "odile" },     desc: "Cut from a Paris night sky.", colours: { main: "#2a1f4a", trim: "#e2c262", detail: "#9ad8ff" } },
    { id: "astra_halo",     name: "Commodore's hat",   slot: "hat",  part: "hat_tophat",         rarity: "legendary", unlock: { leader: "astra" }, desc: "Navy and gold, with a star on the front.", colours: { main: "#1e1a2a", trim: "#ffd24a", detail: "#9ad8ff" } },
    { id: "astra_toga",     name: "Star-captain's coat",   slot: "top",   part: "top_toga",         rarity: "legendary", unlock: { leader: "astra" }, desc: "Worn by every Champion of Celestial Park. Smells faintly of comet.", colours: { main: "#3e45a8", trim: "#ffd24a", detail: "#ffe680" } },
    { id: "astra_wings",    name: "Comet-tail wings", slot: "back", part: "back_featherwings", rarity: "legendary", unlock: { leader: "astra" }, desc: "Each feather is a star the Commodore has sailed past.", colours: { main: "#3e45a8", trim: "#9ad8ff", detail: "#ffd24a" } },
    /* ---------- hair (styles; colour is picked separately) ---------- */
    // hair: short
    { id: "hair_short", name: "Tousled", slot: "hair", group: "short", part: "hair_short", rarity: "common", unlock: "start", desc: "Messy in a good way." },
    { id: "hair_crew", name: "Crew cut", slot: "hair", group: "short", part: "hair_crew", rarity: "common", unlock: "start", desc: "Short, neat and ready to go." },
    { id: "hair_buzz", name: "Buzz cut", slot: "hair", group: "short", part: "hair_buzz", rarity: "common", unlock: "start", desc: "Low maintenance." },
    { id: "hair_bald", name: "Bald", slot: "hair", group: "short", part: "hair_bald", rarity: "common", unlock: "start", desc: "Smooth. Hats love it." },
    { id: "hair_sidepart", name: "Side part", slot: "hair", group: "short", part: "hair_sidepart", rarity: "common", unlock: "start", desc: "Combed over, just so." },
    { id: "hair_quiff", name: "Quiff", slot: "hair", group: "short", part: "hair_quiff", rarity: "common", unlock: "start", desc: "Swept up at the front with short sides." },
    { id: "hair_slick", name: "Slicked back", slot: "hair", group: "short", part: "hair_slick", rarity: "common", unlock: "start", desc: "Not a hair out of place." },
    { id: "hair_curtains", name: "Curtains", slot: "hair", group: "short", part: "hair_curtains", rarity: "common", unlock: "start", desc: "Parted in the middle and tucked aside." },
    { id: "hair_moptop", name: "Mop top", slot: "hair", group: "short", part: "hair_moptop", rarity: "common", unlock: "start", desc: "A round, shaggy bowl of hair." },
    { id: "hair_pixie", name: "Pixie cut", slot: "hair", group: "short", part: "hair_pixie", rarity: "common", unlock: "start", desc: "Short, wispy and light." },
    { id: "hair_undercut", name: "Undercut", slot: "hair", group: "short", part: "hair_undercut", rarity: "common", unlock: "start", desc: "Long on top, shaved at the sides." },
    { id: "hair_fauxhawk", name: "Faux hawk", slot: "hair", group: "short", part: "hair_fauxhawk", rarity: "common", unlock: "start", desc: "A soft ridge down the middle." },
    // hair: curls, coils, locs and braids
    { id: "hair_curly", name: "Curls", slot: "hair", group: "curls", part: "hair_curly", rarity: "common", unlock: "start", desc: "Big, bouncy curls." },
    { id: "hair_afro", name: "Afro", slot: "hair", group: "curls", part: "hair_afro", rarity: "common", unlock: "start", desc: "Round, soft and full of tiny coils." },
    { id: "hair_bigafro", name: "Big afro", slot: "hair", group: "curls", part: "hair_bigafro", rarity: "common", unlock: "start", desc: "The bigger, the better." },
    { id: "hair_puffs", name: "Afro puffs", slot: "hair", group: "curls", part: "hair_puffs", rarity: "common", unlock: "start", desc: "Two proud puffs.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_curlfade", name: "Curly fade", slot: "hair", group: "curls", part: "hair_curlfade", rarity: "common", unlock: "start", desc: "Coils on top, faded at the sides." },
    { id: "hair_hightop", name: "High-top fade", slot: "hair", group: "curls", part: "hair_hightop", rarity: "common", unlock: "start", desc: "Tall, flat and razor sharp." },
    { id: "hair_waves", name: "Waves", slot: "hair", group: "curls", part: "hair_waves", rarity: "common", unlock: "start", desc: "Brushed close until it ripples." },
    { id: "hair_twists", name: "Two-strand twists", slot: "hair", group: "curls", part: "hair_twists", rarity: "common", unlock: "start", desc: "Springy twists that point every way." },
    { id: "hair_shortlocs", name: "Short locs", slot: "hair", group: "curls", part: "hair_shortlocs", rarity: "common", unlock: "start", desc: "Locs on top with faded sides." },
    { id: "hair_locs", name: "Long locs", slot: "hair", group: "curls", part: "hair_locs", rarity: "common", unlock: "start", desc: "Shoulder-length locs with a golden ring.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_locbun", name: "Half-up locs", slot: "hair", group: "curls", part: "hair_locbun", rarity: "common", unlock: "start", desc: "Locs with the top tied in a knot.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_cornrows", name: "Cornrows", slot: "hair", group: "curls", part: "hair_cornrows", rarity: "common", unlock: "start", desc: "Neat rows from front to back, with beads.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_boxbraids", name: "Box braids", slot: "hair", group: "curls", part: "hair_boxbraids", rarity: "common", unlock: "start", desc: "Long braids with colorful beads at the ends.", colours: { main: "#ff8ac0", trim: "#6fd0c8", detail: "#ffd84a" }, variants: HAIR_BEADS },
    { id: "hair_bantu", name: "Bantu knots", slot: "hair", group: "curls", part: "hair_bantu", rarity: "common", unlock: "start", desc: "Little coiled knots, neatly parted." },
    { id: "hair_coily", name: "Long coils", slot: "hair", group: "curls", part: "hair_coily", rarity: "common", unlock: "start", desc: "Loose spiral coils down to the shoulders." },
    // hair: loose
    { id: "hair_bob", name: "Bob", slot: "hair", group: "long", part: "hair_bob", rarity: "common", unlock: "start", desc: "A tidy rounded cut with a fringe." },
    { id: "hair_wavybob", name: "Wavy bob", slot: "hair", group: "long", part: "hair_wavybob", rarity: "common", unlock: "start", desc: "Beach hair, ten minutes from the beach." },
    { id: "hair_shag", name: "Shag", slot: "hair", group: "long", part: "hair_shag", rarity: "common", unlock: "start", desc: "Choppy layers with plenty of attitude." },
    { id: "hair_long", name: "Long", slot: "hair", group: "long", part: "hair_long", rarity: "common", unlock: "start", desc: "Long and loose past the shoulders." },
    { id: "hair_hime", name: "Straight and even", slot: "hair", group: "long", part: "hair_hime", rarity: "common", unlock: "start", desc: "A straight fringe, cheek-length sides and a long back." },
    { id: "hair_wavy", name: "Long waves", slot: "hair", group: "long", part: "hair_wavy", rarity: "common", unlock: "start", desc: "Soft waves that move when you do." },
    { id: "hair_halfup", name: "Half-up", slot: "hair", group: "long", part: "hair_halfup", rarity: "common", unlock: "start", desc: "The top tied back, the rest left loose.", colours: { detail: "#e8402a" }, variants: HAIR_TIES },
    // hair: tied up and braided
    { id: "hair_ponytail", name: "Ponytail", slot: "hair", group: "up", part: "hair_ponytail", rarity: "common", unlock: "start", desc: "Out of the way for long walks.", colours: { detail: "#e8402a" }, variants: HAIR_TIES },
    { id: "hair_highpony", name: "High ponytail", slot: "hair", group: "up", part: "hair_highpony", rarity: "common", unlock: "start", desc: "It swings with every step.", colours: { detail: "#3d8ef0" }, variants: HAIR_TIES },
    { id: "hair_pigtails", name: "Pigtails", slot: "hair", group: "up", part: "hair_pigtails", rarity: "common", unlock: "start", desc: "One on each side, twice the bounce.", colours: { detail: "#ff8ac0" }, variants: HAIR_TIES },
    { id: "hair_sidebraid", name: "Side braid", slot: "hair", group: "up", part: "hair_sidebraid", rarity: "common", unlock: "start", desc: "A thick braid over one shoulder.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_plait", name: "Long plait", slot: "hair", group: "up", part: "hair_plait", rarity: "common", unlock: "start", desc: "One long braid down the back.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_bun", name: "Top bun", slot: "hair", group: "up", part: "hair_bun", rarity: "uncommon", unlock: { challenge: "hatch_1" }, desc: "Wrapped up like an egg about to hatch.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_lowbun", name: "Low bun", slot: "hair", group: "up", part: "hair_lowbun", rarity: "common", unlock: "start", desc: "Rolled up at the neck.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_spacebuns", name: "Space buns", slot: "hair", group: "up", part: "hair_spacebuns", rarity: "common", unlock: "start", desc: "Two buns, zero gravity.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_crown", name: "Braided crown", slot: "hair", group: "up", part: "hair_crown", rarity: "common", unlock: "start", desc: "A braid all the way round, with small flowers.", colours: { main: "#ff8ac0", detail: "#ffd84a" }, variants: HAIR_FLOWERS },
    { id: "hair_ringlets", name: "Ringlets", slot: "hair", group: "up", part: "hair_ringlets", rarity: "common", unlock: "start", desc: "Bouncy spirals tied at the sides.", colours: { detail: "#e8402a" }, variants: HAIR_TIES },
    { id: "hair_braids", name: "Shieldmaiden braids", slot: "hair", group: "up", part: "hair_braids", rarity: "rare", unlock: { chest: "dragon", weight: 3 }, desc: "Two long braids with bronze beads.", colours: { detail: "#c98a4a" }, variants: HAIR_TIES },
    // hair: playful and special
    { id: "hair_mohawk", name: "Mohawk", slot: "hair", group: "wild", part: "hair_mohawk", rarity: "common", unlock: "start", desc: "Tall, spiky and loud." },
    { id: "hair_spiky", name: "Spikes", slot: "hair", group: "wild", part: "hair_spiky", rarity: "uncommon", unlock: { challenge: "catch_10" }, desc: "Gravity is optional." },
    { id: "hair_flame", name: "Flame", slot: "hair", group: "wild", part: "hair_flame", rarity: "uncommon", unlock: { challenge: "hair_flame" }, desc: "It flickers upward, but it won't burn your hat." },
    { id: "hair_cloud", name: "Cotton cloud", slot: "hair", group: "wild", part: "hair_cloud", rarity: "uncommon", unlock: { challenge: "hair_cloud" }, desc: "Light, puffy and a bit damp." },
    { id: "hair_nightwing", name: "Bat-wing sweep", slot: "hair", group: "wild", part: "hair_nightwing", rarity: "rare", unlock: { challenge: "hair_gloom" }, desc: "Two sharp wings and a pointed fringe, for creatures of the night." },
    { id: "hair_raider", name: "Raider's crest", slot: "hair", group: "wild", part: "hair_raider", rarity: "rare", unlock: { challenge: "hair_dragon" }, desc: "Shaved sides and a long warrior's braid with bronze rings.", colours: { detail: "#c98a4a" }, variants: HAIR_TIES },
    { id: "hair_swirl", name: "Spellbound swirl", slot: "hair", group: "wild", part: "hair_swirl", rarity: "rare", unlock: { challenge: "hair_arcane" }, desc: "Whipped into a curl by a slightly wrong spell.", colours: { detail: "#ffd84a" }, variants: HAIR_TIES },
    { id: "hair_pixel", name: "8-bit blocks", slot: "hair", group: "wild", part: "hair_pixel", rarity: "rare", unlock: { challenge: "hair_pixel" }, desc: "Every strand is a perfect cube." },
    { id: "hair_comet", name: "Comet tail", slot: "hair", group: "wild", part: "hair_comet", rarity: "epic", unlock: { challenge: "hair_hub" }, desc: "It streams behind you like you're falling through space.", colours: { detail: "#ffe9a0" }, variants: HAIR_TIES },


    /* ---------- faces: free for everyone. main is the colour of the paint where a mark has one ---------- */
    { id: "eyes_round", name: "Bright", slot: "eyeShape", part: "eyes_round", rarity: "common", unlock: "start" },
    { id: "eyes_button", name: "Button", slot: "eyeShape", part: "eyes_button", rarity: "common", unlock: "start" },
    { id: "eyes_almond", name: "Almond", slot: "eyeShape", part: "eyes_almond", rarity: "common", unlock: "start" },
    { id: "eyes_lashes", name: "Long lashes", slot: "eyeShape", part: "eyes_lashes", rarity: "common", unlock: "start" },
    { id: "eyes_cat", name: "Cat eyes", slot: "eyeShape", part: "eyes_cat", rarity: "common", unlock: "start" },
    { id: "eyes_sparkle", name: "Sparkle", slot: "eyeShape", part: "eyes_sparkle", rarity: "common", unlock: "start" },
    { id: "eyes_sleepy", name: "Sleepy", slot: "eyeShape", part: "eyes_sleepy", rarity: "common", unlock: "start" },
    { id: "eyes_keen", name: "Determined", slot: "eyeShape", part: "eyes_keen", rarity: "common", unlock: "start" },
    { id: "eyes_wide", name: "Wide awake", slot: "eyeShape", part: "eyes_wide", rarity: "common", unlock: "start" },
    { id: "eyes_happy", name: "Smiling", slot: "eyeShape", part: "eyes_happy", rarity: "common", unlock: "start" },
    { id: "eyes_wink", name: "Wink", slot: "eyeShape", part: "eyes_wink", rarity: "common", unlock: "start" },
    { id: "brows_soft", name: "Soft", slot: "brows", part: "brows_soft", rarity: "common", unlock: "start" },
    { id: "brows_straight", name: "Straight", slot: "brows", part: "brows_straight", rarity: "common", unlock: "start" },
    { id: "brows_arched", name: "Arched", slot: "brows", part: "brows_arched", rarity: "common", unlock: "start" },
    { id: "brows_bold", name: "Bold", slot: "brows", part: "brows_bold", rarity: "common", unlock: "start" },
    { id: "brows_thin", name: "Thin", slot: "brows", part: "brows_thin", rarity: "common", unlock: "start" },
    { id: "brows_fierce", name: "Fierce", slot: "brows", part: "brows_fierce", rarity: "common", unlock: "start" },
    { id: "brows_worried", name: "Worried", slot: "brows", part: "brows_worried", rarity: "common", unlock: "start" },
    { id: "brows_slit", name: "Eyebrow slit", slot: "brows", part: "brows_slit", rarity: "common", unlock: "start" },
    { id: "mouth_smile", name: "Smile", slot: "mouth", part: "mouth_smile", rarity: "common", unlock: "start" },
    { id: "mouth_grin", name: "Grin", slot: "mouth", part: "mouth_grin", rarity: "common", unlock: "start" },
    { id: "mouth_laugh", name: "Laugh", slot: "mouth", part: "mouth_laugh", rarity: "common", unlock: "start" },
    { id: "mouth_smirk", name: "Smirk", slot: "mouth", part: "mouth_smirk", rarity: "common", unlock: "start" },
    { id: "mouth_neutral", name: "Calm", slot: "mouth", part: "mouth_neutral", rarity: "common", unlock: "start" },
    { id: "mouth_lips", name: "Full lips", slot: "mouth", part: "mouth_lips", rarity: "common", unlock: "start" },
    { id: "mouth_cat", name: "Kitty", slot: "mouth", part: "mouth_cat", rarity: "common", unlock: "start" },
    { id: "mouth_tongue", name: "Tongue out", slot: "mouth", part: "mouth_tongue", rarity: "common", unlock: "start" },
    { id: "mouth_fang", name: "Little fang", slot: "mouth", part: "mouth_fang", rarity: "common", unlock: "start" },
    { id: "mouth_oh", name: "Ooh", slot: "mouth", part: "mouth_oh", rarity: "common", unlock: "start" },
    { id: "mouth_frown", name: "Unimpressed", slot: "mouth", part: "mouth_frown", rarity: "common", unlock: "start" },
    { id: "marks_blush", name: "Blush", slot: "marks", part: "marks_blush", rarity: "common", unlock: "start" },
    { id: "marks_freckles", name: "Freckles", slot: "marks", part: "marks_freckles", rarity: "common", unlock: "start" },
    { id: "marks_rosy", name: "Rosy", slot: "marks", part: "marks_rosy", rarity: "common", unlock: "start" },
    { id: "marks_beauty", name: "Beauty mark", slot: "marks", part: "marks_beauty", rarity: "common", unlock: "start" },
    { id: "marks_vitiligo", name: "Vitiligo", slot: "marks", part: "marks_vitiligo", rarity: "common", unlock: "start" },
    { id: "marks_scar", name: "Scar", slot: "marks", part: "marks_scar", rarity: "common", unlock: "start" },
    { id: "marks_plaster", name: "Plaster", slot: "marks", part: "marks_plaster", rarity: "common", unlock: "start" },
    { id: "marks_shadow", name: "Eye shadow", slot: "marks", part: "marks_shadow", rarity: "common", unlock: "start", colours: { main: "#9b5ad0" }, variants: [{ name: "Rose", main: "#e87aa0" }, { name: "Gold", main: "#d8a83a" }, { name: "Sea", main: "#3aa8b8" }, { name: "Smoky", main: "#4a4458" }, { name: "Ember", main: "#d8602a" }] },
    { id: "marks_warpaint", name: "Face paint", slot: "marks", part: "marks_warpaint", rarity: "common", unlock: "start", colours: { main: "#3d8ef0" }, variants: [{ name: "Red", main: "#d8402a" }, { name: "White", main: "#f4f1ea" }, { name: "Black", main: "#2a2630" }, { name: "Gold", main: "#e8b83a" }, { name: "Green", main: "#3fa34d" }] },
    { id: "marks_whiskers", name: "Cat whiskers", slot: "marks", part: "marks_whiskers", rarity: "common", unlock: "start", colours: { main: "#2a2630" }, variants: [{ name: "Brown", main: "#7a4a2a" }, { name: "Pink", main: "#e87aa0" }, { name: "White", main: "#f4f1ea" }] },
    { id: "marks_stars", name: "Star freckles", slot: "marks", part: "marks_stars", rarity: "common", unlock: "start", colours: { main: "#ffd84a" }, variants: [{ name: "Silver", main: "#cfd8e8" }, { name: "Pink", main: "#ff8ac0" }, { name: "Sky", main: "#6fc8ff" }] },
    { id: "beard_stubble", name: "Stubble", slot: "beard", part: "beard_stubble", rarity: "common", unlock: "start" },
    { id: "beard_short", name: "Short beard", slot: "beard", part: "beard_short", rarity: "common", unlock: "start" },
    { id: "beard_full", name: "Full beard", slot: "beard", part: "beard_full", rarity: "common", unlock: "start" },
    { id: "beard_moustache", name: "Moustache", slot: "beard", part: "beard_moustache", rarity: "common", unlock: "start" },
    { id: "beard_handlebar", name: "Handlebar", slot: "beard", part: "beard_handlebar", rarity: "common", unlock: "start" },
    { id: "beard_goatee", name: "Goatee", slot: "beard", part: "beard_goatee", rarity: "common", unlock: "start" },
    { id: "beard_chops", name: "Mutton chops", slot: "beard", part: "beard_chops", rarity: "common", unlock: "start" },
    { id: "beard_long", name: "Long beard", slot: "beard", part: "beard_long", rarity: "common", unlock: "start" },
    { id: "beard_braided", name: "Braided beard", slot: "beard", part: "beard_braided", rarity: "common", unlock: "start", colours: { detail: "#c98a4a" } },

    /* ---------- hats ---------- */
    { id: "hat_explorer",  name: "Explorer cap", slot: "hat", part: "hat_explorer", rarity: "common", unlock: "start", desc: "In your faction's color.", colours: { main: "faction", trim: "faction", detail: "#ffd84a" } },
    { id: "hat_beanie",    name: "Beanie",     slot: "hat", part: "hat_beanie", rarity: "common", unlock: "start", desc: "Warm and comfy.",
      colours: { main: "#e8402a", trim: "#f4efe6", detail: "#f4efe6" },
      variants: [{ name: "Forest", main: "#3fa34d", trim: "#f4efe6", detail: "#ffd84a" }, { name: "Midnight", main: "#2b3a6a", trim: "#8ab4f8", detail: "#ffffff" }, { name: "Sunny", main: "#ffd84a", trim: "#e8402a", detail: "#e8402a" }] },
    { id: "hat_eggshell",  name: "Eggshell beanie", slot: "hat", part: "hat_beanie", rarity: "uncommon", unlock: { challenge: "hatch_3" }, desc: "Speckled like a small egg.", colours: { main: "#f4f1e4", trim: "#9fd88a", detail: "#4fae5a" } },
    { id: "hat_collector", name: "Collector cap", slot: "hat", part: "hat_explorer", rarity: "uncommon", unlock: { challenge: "catch_50" }, desc: "Fifty Unis and counting.", colours: { main: "#1e1a24", trim: "#ffd84a", detail: "#ffd84a" } },
    { id: "hat_tophat",    name: "Gentleman's top hat", slot: "hat", part: "hat_tophat", rarity: "rare", unlock: { chest: "gloom", weight: 3 }, desc: "Very proper, very spooky.", colours: { main: "#2b2233", trim: "#9b2a3a", detail: "#9b7bd0" } },
    { id: "hat_batears",   name: "Bat-ear headband", slot: "hat", part: "hat_batears", rarity: "uncommon", unlock: { chest: "gloom", weight: 5 }, desc: "Hear things that go bump in the night.", colours: { main: "#2b2233", trim: "#c9a8ff", detail: "#2b2233" } },
    { id: "hat_viking",    name: "Horned helmet", slot: "hat", part: "hat_viking", rarity: "rare", unlock: { chest: "dragon", weight: 3 }, desc: "Polished for the dragon races.", colours: { main: "#a8b0b8", trim: "#8a5a32", detail: "#fff6e0" } },
    { id: "hat_furhood",   name: "Fur hood",   slot: "hat", part: "hat_furhood", rarity: "uncommon", unlock: { chest: "dragon", weight: 5 }, desc: "For cold cliff-top mornings.", colours: { main: "#8a5a32", trim: "#e8dcc4", detail: "#5a3a22" } },
    { id: "hat_wizard",    name: "Wizard hat", slot: "hat", part: "hat_wizard", rarity: "rare", unlock: { chest: "arcane", weight: 4 }, desc: "A little bent from all the spells.", colours: { main: "#5a2f6e", trim: "#e2c262", detail: "#ffe14a" } },
    { id: "hat_archmage",  name: "Archmage hat", slot: "hat", part: "hat_wizard", rarity: "epic", unlock: { challenge: "dex_arcane" }, desc: "For whoever caught sixty beasts of the Wizarding World.", colours: { main: "#1d2a5a", trim: "#ffd84a", detail: "#9ff0ff" } },
    { id: "hat_propeller", name: "Propeller cap", slot: "hat", part: "hat_propeller", rarity: "uncommon", unlock: { chest: "pixel", weight: 5 }, desc: "Spins when you run. Doesn't fly. Yet.", colours: { main: "#3ad0f6", trim: "#ffd84a", detail: "#e8402a" } },
    { id: "hat_headphones",name: "Big headphones", slot: "hat", part: "hat_headphones", rarity: "uncommon", unlock: { chest: "pixel", weight: 5 }, desc: "Chiptune on repeat.", colours: { main: "#1e1a24", trim: "#e8402a", detail: "#ffd84a" } },
    { id: "hat_laurel",    name: "Laurel wreath", slot: "hat", part: "hat_laurel", rarity: "uncommon", unlock: { chest: "hub", weight: 5 }, desc: "Worn by heroes of old.", colours: { main: "#6cc84a", trim: "#d4a520", detail: "#d4a520" } },
    { id: "hat_halo",      name: "Halo",       slot: "hat", part: "hat_halo", rarity: "epic", unlock: { chest: "hub", weight: 1 }, desc: "It floats. Nobody knows how.", colours: { main: "#ffd84a", trim: "#fff2b0", detail: "#ffffff" } },
    { id: "hat_crown",     name: "Champion crown", slot: "hat", part: "hat_crown", rarity: "legendary", unlock: { challenge: "wins_100" }, desc: "A hundred battles won.", colours: { main: "#ffcf3a", trim: "#e8402a", detail: "#3d8ef0" } },

    /* ---------- face ---------- */
    { id: "face_glasses",  name: "Round glasses", slot: "face", part: "face_glasses", rarity: "common", unlock: "start", desc: "Better for reading Unidex entries.", colours: { main: "#3a2a22", trim: "#3a2a22", detail: "#3a2a22" },
      variants: [{ name: "Gold", main: "#d4a520", trim: "#d4a520", detail: "#d4a520" }, { name: "Red", main: "#e8402a", trim: "#e8402a", detail: "#e8402a" }] },
    { id: "face_shades",   name: "Night shades", slot: "face", part: "face_shades", rarity: "uncommon", unlock: { challenge: "catch_shadow_10" }, desc: "For Shadow-type hunters.", colours: { main: "#1e1a24", trim: "#5b3a8c", detail: "#3a2a5a" } },
    { id: "face_starshades", name: "Star shades", slot: "face", part: "face_starshades", rarity: "epic", unlock: { challenge: "shiny_1" }, desc: "You found a shiny. Now you sparkle too.", colours: { main: "#ffd84a", trim: "#ff8ac0", detail: "#ff5aa8" } },
    { id: "face_pixelshades", name: "Pixel shades", slot: "face", part: "face_pixelshades", rarity: "rare", unlock: { chest: "pixel", weight: 3 }, desc: "Eight bits of cool.", colours: { main: "#1e1a24", trim: "#1e1a24", detail: "#ffffff" } },
    { id: "face_monocle",  name: "Scholar's monocle", slot: "face", part: "face_monocle", rarity: "rare", unlock: { challenge: "dex_50" }, desc: "For someone who has studied fifty different Unis.", colours: { main: "#d4a520", trim: "#d4a520", detail: "#d4a520" } },
    { id: "face_eyepatch", name: "Eye patch",  slot: "face", part: "face_eyepatch", rarity: "uncommon", unlock: { chest: "dragon", weight: 4 }, desc: "A souvenir from a dragon with opinions.", colours: { main: "#2a1d18", trim: "#5a3a22", detail: "#2a1d18" } },
    { id: "face_stickers", name: "Star stickers", slot: "face", part: "face_stickers", rarity: "uncommon", unlock: { chest: "hub", weight: 5 }, desc: "Constellations on your cheeks.", colours: { main: "#ffd84a", trim: "#ffd84a", detail: "#9ff0ff" } },

    /* ---------- tops ---------- */
    { id: "top_jacket",    name: "Explorer jacket", slot: "top", part: "top_jacket", rarity: "common", unlock: "start", desc: "In your faction's color.", colours: { main: "faction", trim: "faction", detail: "#ffd84a" } },
    { id: "top_champion",  name: "Champion jacket", slot: "top", part: "top_jacket", rarity: "rare", unlock: { challenge: "wins_25" }, desc: "Twenty-five battles won.", colours: { main: "#1e1a24", trim: "#ffd84a", detail: "#ffd84a" } },
    { id: "top_hoodie",    name: "Hoodie",     slot: "top", part: "top_hoodie", rarity: "common", unlock: "start", desc: "Pocket for snacks included.", colours: { main: "#7a7f8a", trim: "#f4efe6", detail: "#f4efe6" },
      variants: [{ name: "Berry", main: "#c24f88", trim: "#ffd0e4", detail: "#ffffff" }, { name: "Moss", main: "#4f7a4a", trim: "#d8ecc8", detail: "#ffffff" }, { name: "Sky", main: "#4fa8f0", trim: "#e0f2ff", detail: "#ffffff" }] },
    { id: "top_tidehoodie",name: "Tide hoodie", slot: "top", part: "top_hoodie", rarity: "uncommon", unlock: { challenge: "catch_water_10" }, desc: "For Water-type fans.", colours: { main: "#2b82d9", trim: "#9fe0ff", detail: "#ffffff" } },
    { id: "top_tee",       name: "T-shirt",    slot: "top", part: "top_tee", rarity: "common", unlock: "start", desc: "Plain and comfy.", colours: { main: "#f4efe6", trim: "faction", detail: "faction" },
      variants: [{ name: "Black", main: "#2a2630", trim: "#e8402a", detail: "#e8402a" }, { name: "Sunshine", main: "#ffd84a", trim: "#e88a2a", detail: "#e88a2a" }, { name: "Mint", main: "#a8e8c8", trim: "#2a8a6a", detail: "#2a8a6a" }] },
    { id: "top_sweater",   name: "Ember sweater", slot: "top", part: "top_sweater", rarity: "uncommon", unlock: { challenge: "catch_fire_10" }, desc: "Knitted for Fire-type fans.", colours: { main: "#c8402a", trim: "#ffd84a", detail: "#ff8a2a" } },
    { id: "top_puffer",    name: "Puffer jacket", slot: "top", part: "top_puffer", rarity: "rare", unlock: { challenge: "walk_25" }, desc: "Twenty-five kilometres of fresh air.", colours: { main: "#3ab0a0", trim: "#1e1a24", detail: "#ffd84a" } },
    { id: "top_robe",      name: "Wizard robe", slot: "top", part: "top_robe", rarity: "rare", unlock: { chest: "arcane", weight: 4 }, desc: "Pockets for wands, scrolls and snacks.", colours: { main: "#3a2a6a", trim: "#e2c262", detail: "#e2c262" } },
    { id: "top_tunic",     name: "Viking tunic", slot: "top", part: "top_tunic", rarity: "uncommon", unlock: { chest: "dragon", weight: 5 }, desc: "Belted and ready to ride.", colours: { main: "#4a6a8a", trim: "#8a5a32", detail: "#e8dcc4" } },
    { id: "top_tailcoat",  name: "Midnight tailcoat", slot: "top", part: "top_tailcoat", rarity: "rare", unlock: { chest: "gloom", weight: 4 }, desc: "Fashionable since the 1800s.", colours: { main: "#2b2233", trim: "#9b2a3a", detail: "#f4efe6" } },
    { id: "top_toga",      name: "Star-woven toga", slot: "top", part: "top_toga", rarity: "rare", unlock: { chest: "hub", weight: 4 }, desc: "Light as a cloud on Mount Olympus.", colours: { main: "#f4efe6", trim: "#d4a520", detail: "#d4a520" } },
    { id: "top_pixeltee",  name: "Pixel tee",  slot: "top", part: "top_pixeltee", rarity: "uncommon", unlock: { chest: "pixel", weight: 5 }, desc: "Blocky in the best way.", colours: { main: "#3ad0f6", trim: "#1a4aa8", detail: "#ffd84a" } },

    /* ---------- bottoms ---------- */
    { id: "bottoms_trousers", name: "Trail trousers", slot: "bottoms", part: "bottoms_trousers", rarity: "common", unlock: "start", desc: "Plenty of pockets.", colours: { main: "#3a3a52", trim: "#2a2a3a", detail: "#c98a4a" },
      variants: [{ name: "Khaki", main: "#b89a6a", trim: "#8a7048", detail: "#5a3a22" }, { name: "Denim", main: "#3a5a8a", trim: "#2a3a5a", detail: "#e8c070" }] },
    { id: "bottoms_shorts", name: "Shorts",     slot: "bottoms", part: "bottoms_shorts", rarity: "common", unlock: "start", desc: "Sunny-day shorts.", colours: { main: "#b89a6a", trim: "#8a7048", detail: "#5a3a22" },
      variants: [{ name: "Denim", main: "#3a5a8a", trim: "#2a3a5a", detail: "#e8c070" }, { name: "Coral", main: "#ff8a7a", trim: "#c85a4a", detail: "#ffffff" }] },
    { id: "bottoms_skirt", name: "Skirt",       slot: "bottoms", part: "bottoms_skirt", rarity: "common", unlock: "start", desc: "Twirls nicely.", colours: { main: "#c24f88", trim: "#ffd0e4", detail: "#ffffff" },
      variants: [{ name: "Plaid", main: "#b8442a", trim: "#2a1d18", detail: "#ffd84a" }, { name: "Navy", main: "#2b3a6a", trim: "#f4efe6", detail: "#f4efe6" }] },
    { id: "bottoms_stripes", name: "Striped stockings", slot: "bottoms", part: "bottoms_stripes", rarity: "uncommon", unlock: { chest: "gloom", weight: 5 }, desc: "Stitched together from the finest stripes.", colours: { main: "#2b2233", trim: "#9b7bd0", detail: "#2b2233" } },
    { id: "bottoms_furpants", name: "Fur-wrapped trousers", slot: "bottoms", part: "bottoms_furpants", rarity: "uncommon", unlock: { chest: "dragon", weight: 5 }, desc: "Wrapped for a windy island.", colours: { main: "#5a4a3a", trim: "#e8dcc4", detail: "#8a5a32" } },

    /* ---------- shoes ---------- */
    { id: "shoes_boots",   name: "Trail boots", slot: "shoes", part: "shoes_boots", rarity: "common", unlock: "start", desc: "Broken in.", colours: { main: "#5a4032", trim: "#3a2a22", detail: "#e8c070" } },
    { id: "shoes_sneakers",name: "Sneakers",    slot: "shoes", part: "shoes_sneakers", rarity: "common", unlock: "start", desc: "Fast and light.", colours: { main: "#f4efe6", trim: "#ffffff", detail: "faction" },
      variants: [{ name: "Neon", main: "#2a2630", trim: "#f4efe6", detail: "#9cff3a" }, { name: "Cherry", main: "#e8402a", trim: "#ffffff", detail: "#1e1a24" }] },
    { id: "shoes_runners", name: "Trail runners", slot: "shoes", part: "shoes_sneakers", rarity: "uncommon", unlock: { challenge: "walk_5" }, desc: "Five kilometres in, still comfy.", colours: { main: "#ff8a2a", trim: "#ffffff", detail: "#2a2630" } },
    { id: "shoes_sandals", name: "Hero sandals", slot: "shoes", part: "shoes_sandals", rarity: "uncommon", unlock: { chest: "hub", weight: 5 }, desc: "Laced up to the ankle.", colours: { main: "#c98a4a", trim: "#d4a520", detail: "#8a5a32" } },
    { id: "shoes_furboots",name: "Fur boots",   slot: "shoes", part: "shoes_furboots", rarity: "uncommon", unlock: { chest: "dragon", weight: 4 }, desc: "Warm toes on dragonback.", colours: { main: "#6a4a32", trim: "#e8dcc4", detail: "#3a2a22" } },
    { id: "shoes_pointy",  name: "Curly-toe shoes", slot: "shoes", part: "shoes_pointy", rarity: "uncommon", unlock: { chest: "arcane", weight: 5 }, desc: "The curl is for luck.", colours: { main: "#5a2f6e", trim: "#e2c262", detail: "#e2c262" } },
    { id: "shoes_pixel",   name: "Block kicks", slot: "shoes", part: "shoes_pixel", rarity: "uncommon", unlock: { chest: "pixel", weight: 5 }, desc: "Square shoes for a square world.", colours: { main: "#e8402a", trim: "#ffffff", detail: "#1a4aa8" } },

    /* ---------- back ---------- */
    { id: "back_pack",     name: "Explorer pack", slot: "back", part: "back_pack", rarity: "common", unlock: "start", desc: "Holds every coin you find.", colours: { main: "#c98a4a", trim: "#8a5a2a", detail: "#e8c070" } },
    { id: "back_treasure", name: "Treasure hunter pack", slot: "back", part: "back_pack", rarity: "rare", unlock: { challenge: "chests_50" }, desc: "Twenty-five chests opened.", colours: { main: "#d4a520", trim: "#8a5a2a", detail: "#e8402a" } },
    { id: "back_cape",     name: "Traveller's cape", slot: "back", part: "back_cape", rarity: "uncommon", unlock: { challenge: "lands_all" }, desc: "You've set foot in every land.", colours: { main: "#3a6a4a", trim: "#d4a520", detail: "#d4a520" } },
    { id: "back_countcape",name: "Count's cape", slot: "back", part: "back_cape", rarity: "epic", unlock: { challenge: "dex_gloom" }, desc: "Sixty monsters of the Dark Universe, caught.", colours: { main: "#1e1a24", trim: "#b8202a", detail: "#c9a8ff" } },
    { id: "back_batwings", name: "Bat wings",   slot: "back", part: "back_batwings", rarity: "rare", unlock: { chest: "gloom", weight: 3 }, desc: "Flap, flap.", colours: { main: "#3a2a4a", trim: "#9b7bd0", detail: "#1e1a24" } },
    { id: "back_dragonwings", name: "Dragon wings", slot: "back", part: "back_dragonwings", rarity: "epic", unlock: { challenge: "dex_dragon" }, desc: "Sixty dragons of Berk, befriended.", colours: { main: "#d5672b", trim: "#ffd84a", detail: "#7a2a1a" } },
    { id: "back_shield",   name: "Round shield", slot: "back", part: "back_shield", rarity: "uncommon", unlock: { chest: "dragon", weight: 5 }, desc: "Painted with your clan's swirl.", colours: { main: "#b8442a", trim: "#a8b0b8", detail: "#f4e4b0" } },
    { id: "back_broom",    name: "Flying broom", slot: "back", part: "back_broom", rarity: "rare", unlock: { chest: "arcane", weight: 3 }, desc: "Strictly for decoration (it says).", colours: { main: "#8a5a32", trim: "#e8c070", detail: "#b8442a" } },
    { id: "back_jetpack",  name: "Jetpack",     slot: "back", part: "back_jetpack", rarity: "epic", unlock: { challenge: "dex_pixel" }, desc: "Sixty critters of the game world, collected.", colours: { main: "#d8dde4", trim: "#e8402a", detail: "#ffb02a" } },
    { id: "back_featherwings", name: "Celestial wings", slot: "back", part: "back_featherwings", rarity: "epic", unlock: { challenge: "dex_hub" }, desc: "Sixty myths of Celestial Park, met.", colours: { main: "#ffffff", trim: "#ffe8a0", detail: "#ffd84a" } },

    /* ---------- neck ---------- */
    { id: "neck_scarf",    name: "Explorer scarf", slot: "neck", part: "neck_scarf", rarity: "common", unlock: "start", desc: "Cosy.", colours: { main: "#ffd84a", trim: "#e8a82a", detail: "#e8a82a" },
      variants: [{ name: "Red", main: "#e8402a", trim: "#a82a1a", detail: "#a82a1a" }, { name: "Blue", main: "#4fa8f0", trim: "#2a6ab0", detail: "#2a6ab0" }] },
    { id: "neck_emberscarf", name: "Ember scarf", slot: "neck", part: "neck_scarf", rarity: "uncommon", unlock: { challenge: "walk_1" }, desc: "Your first kilometre, done.", colours: { main: "#ff6a2a", trim: "#ffd84a", detail: "#ffd84a" } },
    { id: "neck_bowtie",   name: "Bow tie",     slot: "neck", part: "neck_bowtie", rarity: "uncommon", unlock: { chest: "gloom", weight: 5 }, desc: "Dapper.", colours: { main: "#9b2a3a", trim: "#6a1a2a", detail: "#6a1a2a" } },
    { id: "neck_amulet",   name: "Compass amulet", slot: "neck", part: "neck_amulet", rarity: "rare", unlock: { challenge: "level_30" }, desc: "Glows when your team is strong.", colours: { main: "#d4a520", trim: "#d4a520", detail: "#9ff0ff" } },
    { id: "neck_runeamulet", name: "Rune amulet", slot: "neck", part: "neck_amulet", rarity: "uncommon", unlock: { chest: "arcane", weight: 5 }, desc: "Hums very quietly.", colours: { main: "#a8b0b8", trim: "#a8b0b8", detail: "#f2a8ff" } },
    { id: "neck_furcollar",name: "Fur mantle",  slot: "neck", part: "neck_furcollar", rarity: "uncommon", unlock: { chest: "dragon", weight: 4 }, desc: "Like hugging a sheep.", colours: { main: "#e8dcc4", trim: "#c8b89a", detail: "#8a5a32" } },
  ],
};

/* ---------- UNI_COUNTS: every form counts as its own Uni ----------
   In challenges, quests, event tasks, the Unidex, auto battle and player cards, Howlpip, Howlpup and Howlhound are
   three different Unis. */
const UNI_COUNTS = {
  evolvingCountsAsNew: true,     // evolving into a form counts for "Catch 12 different Unis" goals and the like
  evolvingCountsAsCatch: false,  // true: evolving also counts for "Catch 10 Fire Unis" (each Uni you catch, hatch or trade in counts once)
};

const CHALLENGES = [
  { id: "walk_1",          name: "First steps",       desc: "Walk 1 km.",                          stat: "km",               goal: 1 },
  { id: "walk_5",          name: "Trailblazer",       desc: "Walk 5 km.",                          stat: "km",               goal: 5 },
  { id: "walk_25",         name: "Marathon explorer", desc: "Walk 25 km.",                         stat: "km",               goal: 25 },
  { id: "catch_10",        name: "Getting started",   desc: "Catch 10 Unis.",                      stat: "caught",           goal: 10 },
  { id: "catch_50",        name: "Collector",         desc: "Catch 50 Unis.",                      stat: "caught",           goal: 50 },
  { id: "catch_fire_10",   name: "Feel the heat",     desc: "Catch 10 Fire-type Unis.",            stat: "caughtType:fire",  goal: 10 },
  { id: "catch_water_10",  name: "Making waves",      desc: "Catch 10 Water-type Unis.",           stat: "caughtType:water", goal: 10 },
  { id: "catch_shadow_10", name: "Creature of the night", desc: "Catch 10 Shadow-type Unis.",      stat: "caughtType:shadow", goal: 10 },
  { id: "shiny_1",         name: "Something sparkly", desc: "Catch or hatch a shiny Uni.",         stat: "shinies",          goal: 1 },
  { id: "hatch_1",         name: "Egg-cellent",       desc: "Hatch an egg.",                       stat: "hatched",          goal: 1 },
  { id: "hatch_3",         name: "Egg whisperer",     desc: "Hatch 3 eggs.",                       stat: "hatched",          goal: 3 },
  { id: "wins_25",         name: "Battle tested",     desc: "Win 25 battles.",                     stat: "wins",             goal: 25 },
  { id: "wins_100",        name: "Champion",          desc: "Win 100 battles.",                    stat: "wins",             goal: 100 },
  { id: "chests_50",       name: "Treasure hunter",   desc: "Open 25 chests.",                     stat: "chests",           goal: 25 },   // id kept from when it was 50 (saves use it)
  { id: "lands_all",       name: "World hopper",      desc: "Visit all five lands.",               stat: "lands",            goal: 5 },
  { id: "dex_50",          name: "Scholar",           desc: "Catch 50 different Unis. Every form counts.",    stat: "dex",              goal: 50 },
  { id: "level_30",        name: "Strong bond",       desc: "Raise a Uni to level 30.",            stat: "level",            goal: 30 },
  { id: "dex_gloom",       name: "Monster hunter",    desc: "Catch 60 different Unis from Dark Universe. Every form counts.",   stat: "dexLand:gloom",    goal: 60 },
  { id: "dex_dragon",      name: "Dragon master",     desc: "Catch 60 different Unis from the Isle of Berk. Every form counts.", stat: "dexLand:dragon",  goal: 60 },
  { id: "dex_arcane",      name: "Archmage",          desc: "Catch 60 different Unis from the Wizarding World. Every form counts.", stat: "dexLand:arcane", goal: 60 },
  { id: "dex_pixel",       name: "Completionist",     desc: "Catch 60 different Unis from Super Nintendo World. Every form counts.", stat: "dexLand:pixel", goal: 60 },
  { id: "dex_hub",         name: "Myth keeper",       desc: "Catch 60 different Unis from Celestial Park. Every form counts.",  stat: "dexLand:hub",      goal: 60 },
  // special hairstyles
  { id: "hair_flame",      name: "Playing with fire", desc: "Catch 15 Fire-type Unis.",            stat: "caughtType:fire",  goal: 15 },
  { id: "hair_cloud",      name: "Head in the clouds", desc: "Walk 3 km.",                         stat: "km",               goal: 3 },
  { id: "hair_gloom",      name: "Night owl",         desc: "Catch 25 Unis from Dark Universe.",   stat: "caughtLand:gloom", goal: 25 },
  { id: "hair_dragon",     name: "Longship crew",     desc: "Catch 25 Unis from the Isle of Berk.", stat: "caughtLand:dragon", goal: 25 },
  { id: "hair_arcane",     name: "Bad hair spell",    desc: "Catch 25 Unis from the Wizarding World.", stat: "caughtLand:arcane", goal: 25 },
  { id: "hair_pixel",      name: "High resolution",   desc: "Catch 25 Unis from Super Nintendo World.", stat: "caughtLand:pixel", goal: 25 },
  { id: "hair_hub",        name: "Stargazer",         desc: "Catch 25 Unis from Celestial Park.",  stat: "caughtLand:hub",   goal: 25 },
  { id: "set_hub_chests", name: "Starfarer hunter", desc: "Open 8 chests in Celestial Park.", stat: "chestsLand:hub", goal: 8 },
  { id: "set_hub_dex", name: "Starfarer scholar", desc: "Catch 12 different Unis from Celestial Park. Every form counts.", stat: "dexLand:hub", goal: 12 },
  { id: "set_gloom_chests", name: "Nightwatch hunter", desc: "Open 8 chests in Dark Universe.", stat: "chestsLand:gloom", goal: 8 },
  { id: "set_gloom_dex", name: "Nightwatch scholar", desc: "Catch 12 different Unis from Dark Universe. Every form counts.", stat: "dexLand:gloom", goal: 12 },
  { id: "set_pixel_chests", name: "Arcade hero hunter", desc: "Open 8 chests in Super Nintendo World.", stat: "chestsLand:pixel", goal: 8 },
  { id: "set_pixel_dex", name: "Arcade hero scholar", desc: "Catch 12 different Unis from Super Nintendo World. Every form counts.", stat: "dexLand:pixel", goal: 12 },
  { id: "set_arcane_chests", name: "Spellwright hunter", desc: "Open 8 chests in Wizarding World.", stat: "chestsLand:arcane", goal: 8 },
  { id: "set_arcane_dex", name: "Spellwright scholar", desc: "Catch 12 different Unis from Wizarding World. Every form counts.", stat: "dexLand:arcane", goal: 12 },
  { id: "mon_count",       name: "Night at the castle", desc: "Catch 15 different Unis from Dark Universe. Every form counts.", stat: "dexLand:gloom", goal: 15 },
  { id: "mon_hunter",      name: "Monster hunter",    desc: "Catch 25 Shadow-type Unis.",              stat: "caughtType:shadow", goal: 25 },
  { id: "mon_hunter_coat", name: "Night patrol",      desc: "Open 15 chests in Dark Universe.",        stat: "chestsLand:gloom", goal: 15 },
  { id: "mon_creature",    name: "It's alive!",       desc: "Catch 20 different Unis from Dark Universe. Every form counts.", stat: "dexLand:gloom", goal: 20 },
  { id: "mon_bride",       name: "The bride",         desc: "Open 25 chests in Dark Universe.",        stat: "chestsLand:gloom", goal: 25 },
  { id: "mon_phantom",     name: "The opera ghost",   desc: "Catch 40 Unis in Dark Universe.",         stat: "caughtLand:gloom", goal: 40 },
  { id: "mon_assistant",   name: "Mad science",       desc: "Evolve Unis 15 times.",                   stat: "evolved",          goal: 15 },
  { id: "mon_assistant_coat", name: "Lab hours",      desc: "Hatch 5 eggs.",                           stat: "hatched",          goal: 5 },
  { id: "mon_werewolf",    name: "The long prowl",    desc: "Walk 30 km.",                             stat: "km",               goal: 30 },
  { id: "mon_werewolf_shirt", name: "Howl",           desc: "Win 40 battles.",                         stat: "wins",             goal: 40 },
  { id: "mon_swamp",       name: "Out of the bog",    desc: "Catch 30 Water-type Unis.",               stat: "caughtType:water", goal: 30 },
  { id: "mon_swamp_top",   name: "Deep in the marsh", desc: "Open 35 chests in Dark Universe.",        stat: "chestsLand:gloom", goal: 35 },
  { id: "set_dragon_chests", name: "Dragonrider hunter", desc: "Open 8 chests in the Isle of Berk.", stat: "chestsLand:dragon", goal: 8 },
  { id: "set_dragon_dex", name: "Dragonrider scholar", desc: "Catch 12 different Unis from the Isle of Berk. Every form counts.", stat: "dexLand:dragon", goal: 12 },
];

/* ---------- WORLD_MAP: the real-world map outside the park -----------------
   Away from the park the map is drawn from real OpenStreetMap data around
   you (free vector tiles from OpenFreeMap), with simple 3D buildings, and
   wild Unis come from the land that suits the place ("biomes": water ->
   Isle of Berk, parks -> Celestial Park ...). Inside the park you still get
   the hand-made park map, with the real streets drawn around it.
   Full guide: docs/WORLDMAP.md. Code: js/worldmap.js, js/worldtile.js.
   Distances in metres unless they say otherwise.                       */
const WORLD_MAP = {
  /* where the map data comes from. Keep the attribution: OpenStreetMap's licence (ODbL)
     and OpenMapTiles' licence (CC-BY) both require a visible credit. The full credits with
     their links live in Menu > Settings > Map credits, and one line shows on the loading
     screen. OpenMapTiles also asks for it in the corner of a browsable map, so a small
     credit still shows there when the real map opens and fades out (see credits below). */
  source: {
    tilejson: "https://tiles.openfreemap.org/planet",   // lists the current weekly tile set
    tiles: null,          // or a fixed "https://host/{z}/{x}/{y}.pbf" to skip the TileJSON step
    zoom: 14,             // OpenFreeMap's most detailed zoom (each tile ~2.4 km wide at the equator)
    attribution: [
      ["OpenFreeMap", "https://openfreemap.org"],
      ["© OpenMapTiles", "https://www.openmaptiles.org/"],
      ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright"],
    ],
  },
  credits: {
    onMapSeconds: 8,      // the small corner credit fades out this many seconds after the real map opens (null = always shown)
    fadeSeconds: 1.2,     // how long the fade takes
  },
  playAnywhere: true,     // true: away from the park, GPS play happens on the real map. false: old explore mode (tap to walk on the park map)
  surroundPark: true,     // draw the real streets around the park map too (also while exploring the park from home)
  parkFrameMetres: 3000,  // within this distance of the park the real map lines up with the park map
  rebaseMetres: 1500,     // the floating origin moves to you after you walk this far (keeps numbers small anywhere on Earth)
  roamOrigin: [-20000, -20000],   // map units where the real map sits when you're away from the park (kept clear of the park's 0..2000 square)

  /* performance (see "Performance knobs" in docs/WORLDMAP.md) */
  loadRadiusMetres: 850,  // map drawn this far around you (fog hides the edge). 600 for slow phones
  lodNearMetres: 450,     // closer than this: trees and ink edges; farther: plainer, small sheds skipped
  chunksPerTile: 4,       // each tile is cut into 4 x 4 squares, built one at a time and culled separately
  buildBudgetMs: 8,       // most milliseconds per frame spent building map squares
  unloadFactor: 1.3,      // squares farther than loadRadius x this are freed
  maxConcurrentFetches: 2,
  useWorker: true,        // read tiles in a background thread
  cache: { name: "epic-map-v1", maxAgeDays: 7, maxTiles: 150, memoryTiles: 8 },   // tiles kept on the phone (Cache Storage) and in memory

  buildings: {
    heightPerMetre: 0.25, // 3D units per real metre of height (players are about 2 units tall: houses come up to their shoulders)
    softCapMetres: 18,    // above this, extra height counts only `aboveCap` as much (no towers blocking the view)
    aboveCap: 0.2,
    minHeight: 0.6, maxHeight: 9,    // 3D units
    defaultMetres: 6,     // height when the map has none
    hipRoofMaxArea: 320,  // m²: small rectangular buildings get a pitched roof
    roofPitch: 0.45,      // roof height as a share of the building's width
    farMinArea: 60,       // m²: smaller buildings are skipped in far squares
    edges: true,          // ink lines on roof edges and corners
  },
  roads: {
    widths: { river: 10, stream: 3.5, rail: 2.2, path: 2.6, track: 3.5, service: 5, minor: 8, tertiary: 10, secondary: 12, primary: 13, trunk: 15, motorway: 17 },   // metres, wider than real so they read at a glance
    casing: 1.4,          // dark edge on each side of a road
    bridgeCasing: 2,
  },
  trees: { park: 3, wood: 9, cemetery: 2, maxPerChunk: 90, scale: 1 },   // trees per hectare

  /* ---------- biomes: which land's Unis live where ----------
     Each rule: [OpenMapTiles layer, classes or subclasses ("*" = all), weight].
     Weight counts per hectare for areas, per 100 m for lines (rivers, rails)
     and per feature for points (shops, schools...). Layer/class names:
     https://openmaptiles.org/schema/ . A spot's land is the one with the most
     points nearby; below biomeMinScore it's your faction's land. Spawns are
     mostly that land, sometimes your faction's (factionWeight) or any land
     (anyLandWeight), so every place has some variety. */
  biomeLands: ["hub", "gloom", "dragon", "arcane", "pixel"],
  biomes: {
    dragon: [["water", "*", 10], ["waterway", ["river", "canal"], 2], ["waterway", ["stream", "drain", "ditch"], 0.8], ["landcover", ["wetland", "beach", "marsh", "swamp"], 4], ["poi", ["harbor", "marina", "ferry_terminal"], 3]],
    gloom: [["landuse", ["cemetery"], 10], ["landcover", ["wood", "forest"], 1.5], ["poi", ["cemetery", "grave_yard", "castle", "monument", "memorial", "ruins", "archaeological_site", "wayside_shrine", "fort"], 3]],
    hub: [["park", "*", 3], ["landcover", ["park", "garden", "village_green", "recreation_ground", "golf_course", "meadow", "grass"], 2], ["landuse", ["pitch", "playground", "stadium", "zoo"], 2], ["poi", ["park", "garden", "playground", "golf", "pitch", "zoo", "fountain"], 1.5]],
    pixel: [["landuse", ["commercial", "retail"], 3], ["poi", ["shop", "grocery", "clothing_store", "restaurant", "fast_food", "cafe", "bar", "pub", "ice_cream", "cinema", "railway", "bus", "stadium", "car", "fuel", "mall", "department_store", "toys", "electronics"], 1], ["transportation", ["rail", "transit"], 0.4]],
    arcane: [["landuse", ["school", "university", "college", "kindergarten", "library"], 5], ["poi", ["school", "college", "university", "library", "museum", "place_of_worship", "town_hall", "art_gallery", "theatre", "kindergarten"], 3]],
  },
  biomeCells: 16,         // biome grid per tile (16 x 16 cells of ~150 m)
  biomeMinScore: 1.0,
  biomeHysteresis: 1.3,   // the land shown for you changes only when another one beats it by this factor (no flicker at edges)
  factionWeight: 1.5,
  anyLandWeight: 0.3,
  /* ---------- who spawns outside the park (normal play on the real map) ----------
     Any land's Unis can appear (mythicals never do outside the park). Each
     spawn picks a land by weight:
       weight = landWeight[land] + biomeBoost x (that land's biome score nearby)
                + factionWeight (your own faction's land)
     then each matching rule multiplies it. A rule can need a time ("day" or
     "night", the phone's own clock) and/or a place ("water" or "city"):
       water = Isle of Berk features nearby (rivers, lakes, coast) >= waterMinScore
       city  = shops/stations/schools nearby (cityLands scores added) >= cityMinScore
     Dev tools > "Pretend" can force day/night and water/city to test this.  */
  outsideSpawns: {
    landWeight: { hub: 3, gloom: 1, dragon: 1, arcane: 1, pixel: 1 },   // Celestial Park Unis are the most common anywhere
    biomeBoost: 0.15,
    factionWeight: 0.3,
    nightHours: [20, 6],      // night is 8 pm to 6 am, phone's local time
    waterMinScore: 2,
    cityMinScore: 3,
    cityLands: ["pixel", "arcane"],
    rules: [
      { land: "gloom",  when: "night",               mult: 3 },   // Dark Universe Unis come out at night
      { land: "dragon", near: "water",               mult: 4 },   // dragons near water
      { land: "pixel",  near: "city",  when: "day",  mult: 3 },   // Super Nintendo World in busy city areas by day
      { land: "arcane", near: "city",  when: "night", mult: 3 },  // Wizarding World in city areas at night
    ],
    noTiers: ["mythical"],    // these rarity tiers never spawn outside the park
  },
  waterLands: ["dragon"], // only these lands' Unis appear on water
  parkPad: 30,            // map units: real buildings this close to the park square are hidden under the park map

  /* spawns and chests on the real map (instead of the TUNING numbers) */
  spawns: { maxWild: 8, spawnEvery: 4, spawnRing: [70, 380], maxChests: 10, chestEvery: [30, 60], chestLife: [600, 1200], chestNear: [140, 520], chestFar: [520, 900] },   // chests: rarer, random, come and go (like the park; see TUNING)
  biomeCountsAsVisit: true,    // true: walking into a biome counts for "Visit all five lands" (Dec 24: on, so it can be done outside the park too)

  /* ---------- colours, per map style (MAP_STYLES ids) ----------
     "auto" ground = the colour the park map uses outside its paths, so the
     park's edge blends into the real map. "ground+0.1" = ground, lighter
     by 10% ("ground-0.1" darker). roofs: buildings pick one at random;
     walls are the roof colour darkened by wallShade. road = every road's
     fill; road_<kind> for one kind (path, minor, primary, motorway...). A
     style that sets road drops the base road_<kind> shades (except rail). */
  palette: {
    base: {
      ground: "auto", residential: "ground+0.08", commercial: "#efd9c0", industrial: "#d6d0d8", institution: "#efe2b4", paved: "#ddd6c8",
      farm: "#d9d79a", sport: "#9fd68a", grass: "#acd98c", park: "#8fd07a", cemetery: "#a9c2a0", wood: "#71b466", wetland: "#94cbb8",
      sand: "#f1e3b4", rock: "#c9c3b8", ice: "#f4f8fc", water: "#74c6ec", river: "#74c6ec", waterEdge: "#3e86b0", parkEdge: "#4f8f48",
      road: "#fbf7ec", road_path: "#f3ead6", road_rail: "#8d8696", road_track: "#efe4c8", road_service: "#fbf7ec", road_primary: "#ffeeb4", road_secondary: "#ffeeb4", road_trunk: "#ffd98a", road_motorway: "#ffcd7a",
      casing: "#8f8376", bridgeCasing: "#5e5448", ink: "#3d3530", tree: "#5fae5a", pine: "#4a9a56", trunk: "#8a5a3a",
      roofs: ["#f4efe6", "#ece5f2", "#f6e6d6", "#e4eef4", "#f2ead2"], tallRoofs: ["#e2e6f4", "#e8e2f2"], wallShade: -0.17,
    },
    /* hand-drawn styles (MAP_STYLES[id].theme): "auto" ground = theme.outside. Patterns,
       ink strokes and trail dots on top of these colours come from js/themes.js
       (strengths in MAP_STYLES[id].theme.world). */
    gloom:  { residential: "ground+0.06", commercial: "#8d8270", industrial: "#77706a", institution: "#8f8574", paved: "#857b6c", farm: "#837a5c", sport: "#6f7656",
              grass: "#737a5a", park: "#6c7152", cemetery: "#62645a", wood: "#545a44", wetland: "#56624f", sand: "#a59a7c", rock: "#7a746a",
              water: "#4a5a4a", river: "#4a5a4a", waterEdge: "#10140e", parkEdge: "#1a1410",
              road: "#e2d6b8", road_path: "#d6c9a8", road_rail: "#3a332c", road_secondary: "#ebdfc0", road_primary: "#efe3c4", road_trunk: "#f0e2bc", road_motorway: "#f2e0b4",
              casing: "#1a1410", bridgeCasing: "#0c0a08", ink: "#140f0c", tree: "#4f5a3c", pine: "#3c4632", trunk: "#2e2620",
              roofs: ["#5a5560", "#4c4654", "#625a58", "#54504c", "#6a5c5a"], tallRoofs: ["#4a4452", "#3e3a48"], wallShade: -0.3 },
    dragon: { residential: "ground+0.05", commercial: "#d8c08c", industrial: "#c4b48e", institution: "#dcc79a", paved: "#d2c096", farm: "#c9bd7c", sport: "#b4b070",
              grass: "#b3b073", park: "#a9a66a", cemetery: "#a7a27c", wood: "#8f9558", wetland: "#94ab94", sand: "#e6d39c", rock: "#b8aa8a",
              water: "#86aea7", river: "#86aea7", waterEdge: "#24434a", parkEdge: "#4a5328",
              road: "#f3e6c3", road_path: "#efdfb6", road_rail: "#5a4630", road_secondary: "#f6e7c0", road_primary: "#f8e8bc", road_trunk: "#f6dfaa", road_motorway: "#f3d698",
              casing: "#3b2a1a", bridgeCasing: "#2a1c10", ink: "#3b2a1a", tree: "#6e8248", pine: "#4f6a3c", trunk: "#6a4a2a",
              roofs: ["#9a6a42", "#b07a4a", "#8a5a36", "#c8a070", "#7a6a5a", "#a85a3a"], tallRoofs: ["#9a8a72", "#8a7a64"], wallShade: -0.22 },
    arcane: { residential: "ground+0.04", commercial: "#e2cfa4", industrial: "#d9c9a6", institution: "#e8d7ae", paved: "#e0cfa8", farm: "#ddd2a0", sport: "#d8d2a6",
              grass: "#dcd5a8", park: "#d8d2a6", cemetery: "#d4ccaa", wood: "#cfc89a", wetland: "#c9cfb6", sand: "#eadcb0", rock: "#d6caac",
              water: "#c6cfc0", river: "#c6cfc0", waterEdge: "#3a2418", parkEdge: "#3a2418",
              road: "#f7edd5", road_path: "#f2e6c8", road_rail: "#5a4030", road_secondary: "#f9efd8", road_primary: "#faf0da", road_trunk: "#f9ecd0", road_motorway: "#f8e8c8",
              casing: "#3a2418", bridgeCasing: "#2a160e", ink: "#3a2418", tree: "#9a9a6a", pine: "#7e845a", trunk: "#5a4030",
              roofs: ["#efe1bf", "#e8d8b2", "#f2e6c8", "#e4d2a8"], tallRoofs: ["#eadcb8", "#e2d0a6"], wallShade: -0.12 },
    pixel:  { residential: "ground+0.05", commercial: "#f6d08a", industrial: "#c8c0d8", institution: "#ffd86a", paved: "#d8d2c0", farm: "#a8e05a", sport: "#46c84a",
              grass: "#3fbf3a", park: "#2fae3a", cemetery: "#5aa86a", wood: "#1f8a36", wetland: "#3aa8a0", sand: "#ffe08a", rock: "#b8b0a0",
              water: "#2f8ff0", river: "#2f8ff0", waterEdge: "#141414", parkEdge: "#141414",
              road: "#f6d68a", road_path: "#f8e2a8", road_rail: "#6a5a7a", road_secondary: "#ffd860", road_primary: "#ffd860", road_trunk: "#ffc040", road_motorway: "#ffb030",
              casing: "#141414", bridgeCasing: "#141414", ink: "#141414", tree: "#2fb84a", pine: "#1f8a3a", trunk: "#8a5a2a",
              roofs: ["#e8402a", "#3ad0f6", "#f0b400", "#ffffff", "#f07ab0", "#8a5ae8"], tallRoofs: ["#3ad0f6", "#ffffff", "#f0b400"], wallShade: -0.28 },
    hub:    { residential: "#111c46", commercial: "#1a2450", industrial: "#16204a", institution: "#1c2656", paved: "#1a2350", farm: "#142048", sport: "#163a5a", grass: "#14325a", park: "#163c60", cemetery: "#1a3050", wood: "#12304e", wetland: "#163a5c", sand: "#2a2c58", water: "#1d3f86", river: "#1d3f86", waterEdge: "#5a8ae0", parkEdge: "#3a6aa0",
              road: "#2a3766", road_path: "#26325e", road_secondary: "#3a4778", road_primary: "#3a4778", road_trunk: "#46528a", road_motorway: "#4a5690", casing: "#e8c35a", bridgeCasing: "#f6e3a1", ink: "#e8c35a", tree: "#2a5a8a", pine: "#24507e", trunk: "#3a3a6a",
              roofs: ["#3a4a8a", "#34427c", "#46508e", "#2e3c74"], tallRoofs: ["#4a5aa0"], wallShade: -0.3 },
  },
};
/* =====================================================================
   LIMITED-TIME EVENTS                       (guide: docs/EVENTS.md)
   ---------------------------------------------------------------------
   A few times a day a land holds an event for 30-90 minutes: more of
   some Unis, special chests, better odds, a couple of event tasks.
   There is no server: every phone works out the same schedule from the
   date (in UTC) and EVENT_SETTINGS.seed, so everyone sees the same event
   at the same moment. Change the seed to get a whole new schedule.

   EVENT_SETTINGS
     seed          any text. Changing it reshuffles every day's events
                   (all players must have the same game version).
     windowUTC     [start hour, end hour] in UTC when events can run. If
                   end <= start the window runs past midnight UTC.
                   [12, 4] = 12:00-04:00 UTC = 8 am-midnight at the park
                   in summer (EDT) and 7 am-11 pm in winter (EST). Players
                   always see start times in their own phone's time.
     perDay        [min, max] events a day
     minGapMinutes quiet time between two events
     stepMinutes   start times and lengths are whole multiples of this
     enabled       false = no scheduled events (the dev button still works)

   EVENTS  one entry per event type. Each day's events are picked from
   this list (each land at most once a day while lands are left).
     id, name, land, desc   id is saved in players' progress: don't rename
     colour, tint           banner colour; tint colours the map and fog
     icon                   moon | flame | flag | wave | rune | feather |
                            coin | crown | star | laurel
     particles              { kind: fall | rise | drift, colour, count }
                            light 3D particles on the map in the land
     minutes                [min, max] length
     weight                 how often it's picked compared with others
     scope                  "land" (default): boosts only in its land.
                            "park": boosts everywhere.
     effects (all optional, 1 = no change):
       spawnRate   wild Unis appear this many times as often
       extraWild   extra wild Unis allowed on the map at once
       types       { type: x }   species of that type x more likely
       species     { uniId: x }  featured Unis x more likely
       rarity      { tier: x }   rarity tier x more likely
       shiny       shiny odds x (4 turns 1 in 4096 into 1 in 1024)
       catch       catch chance x
       xp          battle and catch XP x
       chestRate   chests appear this many times as often
       coinMult    coins found in chests x (rounded up)
       chestExtra  [[itemId, min, max]] added to every chest in the land
       lootWeights { itemId or "kind:<kind>": x } loot table weights x
       chest       an event chest: { name, share (0-1 of new chests in
                   the land), body, trim, glow, rolls: [min, max],
                   loot: [[itemId, weight, min, max]] }
     tasks  [{ id, desc, stat, goal, reward: { itemId: n } }] counted
            only while that event runs. stat is one of: caught, wins,
            chests, km, shinies, hatched, evChests (event chests opened),
            caughtLand:<land>, chestsLand:<land>, caughtType:<t>|<t2>
   ===================================================================== */
const EVENT_SETTINGS = {
  seed: "epic-events-1",
  windowUTC: [12, 4],
  perDay: [3, 5],
  minGapMinutes: 20,
  stepMinutes: 5,
  enabled: true,
};

/* Fixed events on a date you choose, on top of the random ones, e.g.
   { type: "star_shower", startUTC: "2026-12-31T23:30:00Z", minutes: 90 } */
const EVENT_FIXED = [];

const EVENTS = [
  /* ----- Dark Universe ----- */
  { id: "full_moon_howl", name: "Full Moon Howl", land: "gloom", icon: "moon", colour: "#7d6ee0", tint: "#3b3270",
    desc: "The moon is full over the village. Wolf-kin and night fliers come out to howl, and moonlit coffins wash up between the graves.",
    minutes: [45, 75], weight: 1, particles: { kind: "drift", colour: "#dfe2ff", count: 90 },
    effects: { spawnRate: 1.4, extraWild: 2, types: { beast: 1.6, wind: 1.4 },
      species: { howlpup: 3, wolfmoor: 3, moonhowl: 3, batling: 2, ravenwick: 2, mothmire: 2 },
      chest: { name: "Moonlit Coffin", share: 0.35, body: "#2a2f55", trim: "#d8dcff", glow: "#e6e8ff", rolls: [2, 3],
        loot: [["coin_moon", 30, 2, 3], ["coin_gilded", 12, 1, 2], ["tea", 16, 1, 2], ["elixir", 4, 1, 1], ["feather", 8, 1, 1], ["stardust", 12, 1, 2], ["scroll_dread", 8, 1, 1]] } },
    tasks: [
      { id: "catch", desc: "Catch 5 Unis in Dark Universe", stat: "caughtLand:gloom", goal: 5, reward: { coin_moon: 5 } },
      { id: "coffins", desc: "Open 2 Moonlit Coffins", stat: "evChests", goal: 2, reward: { stardust: 2 } },
    ] },
  { id: "lantern_vigil", name: "Lantern Vigil", land: "gloom", icon: "flame", colour: "#e8862a", tint: "#5a2e12",
    desc: "Every lamp in the village is lit for the vigil. Candle and lantern Unis gather at the flames, and the battles run hot.",
    minutes: [30, 60], weight: 1, particles: { kind: "rise", colour: "#ffb04a", count: 70 },
    effects: { spawnRate: 1.25, types: { fire: 2.5 }, species: { lanternling: 3, candlewick: 3, pumpkid: 2 }, xp: 1.25,
      chestExtra: [["lure", 1, 1]] },
    tasks: [
      { id: "fire", desc: "Catch 3 Fire Unis", stat: "caughtType:fire", goal: 3, reward: { tea: 2, coin_moon: 2 } },
      { id: "wins", desc: "Win 5 battles", stat: "wins", goal: 5, reward: { stardust: 2 } },
    ] },

  /* ----- Isle of Berk ----- */
  { id: "dragon_races", name: "Dragon Races", land: "dragon", icon: "flag", colour: "#e0602a", tint: "#6a2a10",
    desc: "The racing season opens over the cliffs. Fast fliers fill the sky, and racers who cover the most ground win the trophy chests.",
    minutes: [45, 90], weight: 1, particles: { kind: "rise", colour: "#ff7a3a", count: 80 },
    effects: { spawnRate: 1.5, extraWild: 2, types: { wind: 2.2, fire: 1.8 },
      species: { stormtalon: 3, skyreaver: 3, voltwing: 3, gustail: 2, emberwing: 2, cliffclaw: 2 }, xp: 1.25,
      chest: { name: "Race Trophy Chest", share: 0.3, body: "#c98a2a", trim: "#fff0c0", glow: "#ffcf70", rolls: [2, 3],
        loot: [["coin_scale", 28, 2, 3], ["coin_gilded", 12, 1, 2], ["fish", 14, 1, 2], ["feather", 8, 1, 1], ["stardust", 12, 1, 2], ["scroll_inferno", 6, 1, 1], ["scroll_cyclone", 6, 1, 1]] } },
    tasks: [
      { id: "race", desc: "Race: walk 1 km while the races are on", stat: "km", goal: 1, reward: { coin_scale: 5, stardust: 2 } },
      { id: "fliers", desc: "Catch 3 Wind or Fire Unis", stat: "caughtType:wind|fire", goal: 3, reward: { fish: 3 } },
    ] },
  { id: "serpent_tide", name: "Serpent Tide", land: "dragon", icon: "wave", colour: "#2b9ad9", tint: "#123c5a",
    desc: "A high tide floods the harbour. Sea dragons and reef dwellers come in close to shore.",
    minutes: [30, 60], weight: 1, particles: { kind: "rise", colour: "#bfefff", count: 60 },
    effects: { spawnRate: 1.3, types: { water: 2.5 }, species: { tidefang: 2, fjordfin: 2, reefrunner: 3, tidewyrm: 3, seastack: 2 }, catch: 1.15 },
    tasks: [
      { id: "water", desc: "Catch 4 Water Unis", stat: "caughtType:water", goal: 4, reward: { coin_scale: 4 } },
    ] },

  /* ----- Wizarding World ----- */
  { id: "spell_surge", name: "Spell Surge", land: "arcane", icon: "rune", colour: "#b45ae0", tint: "#3a1a5a",
    desc: "Raw magic spills out of the castle. Arcane Unis are drawn to it, and spellbooks fall open on every doorstep.",
    minutes: [40, 75], weight: 1, particles: { kind: "drift", colour: "#c99aff", count: 90 },
    effects: { spawnRate: 1.3, types: { arcane: 2.5 }, lootWeights: { "kind:teach": 3 },
      chest: { name: "Overflowing Grimoire", share: 0.3, body: "#3a1f5e", trim: "#7fe0ff", glow: "#b0f0ff", rolls: [2, 3],
        loot: [["scroll_rune", 14, 1, 1], ["scroll_bloom", 10, 1, 1], ["scroll_blessing", 8, 1, 1], ["scroll_dread", 6, 1, 1], ["scroll_glitch", 6, 1, 1], ["coin_rune", 22, 2, 3], ["tart", 12, 1, 2], ["stardust", 10, 1, 2]] } },
    tasks: [
      { id: "arcane", desc: "Catch 4 Arcane Unis", stat: "caughtType:arcane", goal: 4, reward: { coin_rune: 3, scroll_rune: 1 } },
      { id: "books", desc: "Open 2 Overflowing Grimoires", stat: "evChests", goal: 2, reward: { stardust: 2 } },
    ] },
  { id: "owl_post", name: "Night Owl Post", land: "arcane", icon: "feather", colour: "#d8b86a", tint: "#3a3020",
    desc: "The owls are carrying the evening post. Winged Unis swoop over the rooftops and parcels land in odd places.",
    minutes: [30, 60], weight: 1, particles: { kind: "fall", colour: "#fff6e0", count: 50 },
    effects: { spawnRate: 1.25, species: { hootome: 3, crystowl: 3, thunderowl: 3, moonmoth: 2, griffling: 2, hipkin: 2, pixwick: 2 }, chestRate: 1.5,
      chestExtra: [["stardust", 1, 1]] },
    tasks: [
      { id: "post", desc: "Open 3 chests in the Wizarding World", stat: "chestsLand:arcane", goal: 3, reward: { lure: 2 } },
    ] },

  /* ----- Super Nintendo World ----- */
  { id: "coin_rush", name: "Coin Rush", land: "pixel", icon: "coin", colour: "#f0b400", tint: "#5a4200",
    desc: "Bonus stage! Coins rain from the blocks, every chest is stuffed with them, and Coinbugs are everywhere.",
    minutes: [30, 60], weight: 1, particles: { kind: "fall", colour: "#ffd84a", count: 80 },
    effects: { chestRate: 1.6, coinMult: 2, species: { coinbug: 4, joybit: 2 },
      chest: { name: "Golden Loot Cube", share: 0.25, body: "#f0c020", trim: "#8a5a00", glow: "#fff0a0", rolls: [2, 3],
        loot: [["coin_ancient", 20, 3, 5], ["coin_pixel", 20, 2, 4], ["coin_gilded", 12, 1, 3], ["coin_relic", 3, 1, 1], ["bouncyberry", 8, 1, 2]] } },
    tasks: [
      { id: "chests", desc: "Open 5 chests in Super Nintendo World", stat: "chestsLand:pixel", goal: 5, reward: { coin_gilded: 3 } },
    ] },
  { id: "boss_rush", name: "Boss Rush", land: "pixel", icon: "crown", colour: "#e8402a", tint: "#5a1410",
    desc: "The castle gates are open. Tougher Unis come out to play, and every win is worth more.",
    minutes: [30, 60], weight: 1, particles: { kind: "rise", colour: "#ff6a4a", count: 60 },
    effects: { rarity: { rare: 2, epic: 2, legendary: 1.5 }, species: { bosskin: 3, chompling: 2 }, xp: 1.5 },
    tasks: [
      { id: "wins", desc: "Win 5 battles", stat: "wins", goal: 5, reward: { stardust: 3 } },
    ] },

  /* ----- Celestial Park ----- */
  { id: "star_shower", name: "Star Shower", land: "hub", icon: "star", colour: "#f2d36a", tint: "#1a2350",
    desc: "Stars are falling over the gardens. Shiny Unis are four times as likely, and stardust collects in every urn.",
    minutes: [30, 60], weight: 1, particles: { kind: "fall", colour: "#fff2b0", count: 100 },
    effects: { spawnRate: 1.25, shiny: 4, chestExtra: [["stardust", 1, 2]],
      chest: { name: "Fallen Star Urn", share: 0.3, body: "#1a2350", trim: "#ffe9a0", glow: "#fff6c8", rolls: [2, 3],
        loot: [["stardust", 30, 1, 3], ["coin_sun", 16, 1, 2], ["coin_gilded", 12, 1, 2], ["ambrosia", 5, 1, 1], ["scroll_sunflare", 5, 1, 1], ["scroll_blessing", 5, 1, 1]] } },
    tasks: [
      { id: "catch", desc: "Catch 5 Unis in Celestial Park", stat: "caughtLand:hub", goal: 5, reward: { stardust: 3 } },
    ] },
  { id: "myth_parade", name: "Parade of Myths", land: "hub", icon: "laurel", colour: "#4fb8c8", tint: "#123a40",
    desc: "The old gods are on parade around the carousel. Divine Unis are out and in a generous mood.",
    minutes: [30, 60], weight: 1, particles: { kind: "fall", colour: "#ffffff", count: 60 },
    effects: { types: { divine: 2 }, species: { pegasi: 2, valkyrlet: 3, quetzi: 3, sleipkin: 3 }, catch: 1.25 },
    tasks: [
      { id: "divine", desc: "Catch 3 Divine Unis", stat: "caughtType:divine", goal: 3, reward: { coin_sun: 4 } },
    ] },
];
/* =====================================================================
   EVOLUTIONS                                  (guide: docs/EVOLUTIONS.md)
   ---------------------------------------------------------------------
   Every Uni in UNIS has a line of five forms, so it evolves four times:
     classic  ->  base  ->  stage 1  ->  stage 2  ->  stage 3 (final form)
   The classic form is the first design of each Uni (see `classic` below).
   The evolved forms are made from the base Uni by the code below (look,
   stats, moves and types grow with each stage), so a line only needs one
   row in EVOLUTIONS.lines:

     [ baseId, "Stage 1 name", "Stage 2 name", "Stage 3 name", "when" ]

   "when" holds one condition per stage, separated by spaces. Each is a
   level, optionally followed by + and ONE extra need:
     32            reach level 32
     30+night      level 30, and it's night where the player is (local
                   time). Times: dawn, day, dusk, night (see `times`)
     28+evo_moon   level 28, and use one Moonshard (an evolution item,
                   see `items`; it is used up)
     15+walk:3     level 15, and walk 3 km with it as your buddy
   Evolved forms have stable ids: <baseId>_1, <baseId>_2, <baseId>_3
   (e.g. vamplet_2). They are saved in players' saves, so never change a
   line's baseId. Renaming a form is safe (the id stays the same).

   Optional per-form overrides: add an object as the 6th field, keyed by
   stage, with any fields of a Uni entry to replace the generated ones:
     ["vamplet", ..., "16 32 48", { 3: { dex: "My own text", types: ["shadow", "divine"] } }]
   ===================================================================== */
const EVOLUTIONS = {
  /* how much the base stats grow per stage (0.14 = +14% per stage, so a
     final form has base stats x1.42). Rarer lines start stronger, so
     they grow a little less. */
  statGrowth: { common: 0.14, uncommon: 0.13, rare: 0.12, epic: 0.10, legendary: 0.08 },
  /* model size per stage (1 = the base Uni's size) */
  size: [1, 1.08, 1.16, 1.25],
  /* wild spawns: when a wild Uni's level is at or above a stage's
     evolution level, it shows up as that stage with this chance (checked
     from the highest stage down). 0 = never in the wild. Final forms
     never spawn: you have to raise them. */
  wild: [1, 0.06, 0.015, 0],
  /* THE CLASSIC FORM: the first tier of every line, in the Uni's first
     design. Its id is <baseId>_0 and its model models/classic/<baseId>.glb.
     Everything here is optional to change; docs/EVOLUTIONS.md explains it. */
  classic: {
    on: true,             // false = no new classic Unis appear (the ones players own stay)
    prefix: "Classic",    // the name of a classic that isn't in the list below: "Classic Vamplet"
    /* their names, by base id. Build them off the base Uni's name (Vamplet -> Vampip), then run
       node tools/check_names.mjs: it finds doubles and names that stray, and writes docs/UNI-NAMES.md */
    names: {
      // Dark Universe
      vamplet: "Vampip", stitchkin: "Stitchit", howlpup: "Howlpip", wrapsy: "Wrapling", wailwisp: "Wailet", grimlord: "Squire Grimdusk",
      batling: "Batbit", gargoylet: "Gargnub", ghoulie: "Ghoulet", pumpkid: "Pumpseed", ravenwick: "Ravenpip", cryptmouse: "Cryptsqueak",
      lanternling: "Lanternwick", cobwebber: "Cobweblet", candlewick: "Candlestub", bonebun: "Bonebit", bogling: "Boglet", hollowcloak: "Hollowboo",
      stitchbelle: "Stitchbell", hunchling: "Hunchlet", banshling: "Banshpeep", mothmire: "Mothpuff", igorlet: "Igorb", phantomime: "Phantomini",
      jekkle: "Jekklet", mummikin: "Mummibean", wolfmoor: "Wolfpuff", moonhowl: "Moonpup", pharaun: "Pharabun", phantasm: "Phantaswee",
      titanstitch: "Titanbutton",
      // Isle of Berk
      emberwing: "Emberbit", tidefang: "Tidebub", gustail: "Gustpuff", boulderback: "Bouldernub", voltwing: "Voltpip", skyking: "Frostbud",
      sparkwhelp: "Sparkwink", mudsnout: "Mudpie", fjordfin: "Fjordfry", puffsnap: "Puffpeep", woolhorn: "Wooltuft", yakbun: "Yakbean",
      thornscale: "Thornbud", pinewhisk: "Pinekit", hearthling: "Hearthcoal", cinderhorn: "Cinderspeck", reefrunner: "Reefbub",
      cliffclaw: "Cliffchick", smokesnout: "Smokepuff", runeshield: "Runepebble", mossmaw: "Mosstuft", shellwing: "Shellegg", gemscale: "Gemspeck",
      stormtalon: "Stormchick", lavaback: "Lavadrop", bogwing: "Bogmite", seastack: "Seastump", skyreaver: "Skyrunt", tidewyrm: "Tidewiggle",
      volcanorr: "Volcanub",
      // Wizarding World
      hootome: "Hootlet", mandrook: "Mandsprout", griffling: "Griffluff", glimmerhoof: "Glimmerfoal", flarefeather: "Flarechick",
      basiliss: "Basilbean", gnomish: "Gnomebud", pixwick: "Pixmote", sprigsprite: "Sprigseed", boggle: "Boggleboo", leprechling: "Leprebean",
      cauldrabbit: "Cauldbun", spellcat: "Spellkit", broomkin: "Broomtwig", inkimp: "Inkdrop", kelplet: "Kelpbud", salamandle: "Salamini",
      cockatrix: "Cockatwee", dryadling: "Dryadseed", mermidge: "Mermite", hobgob: "Hobnub", quillfox: "Quillkit", moonmoth: "Moonmote",
      hipkin: "Hipfoal", crystowl: "Crystchick", hydrakin: "Hydralet", manticub: "Mantikit", wyvernette: "Wyvernub", thunderowl: "Stormowlet",
      sphynxa: "Sphynxkit",
      // Super Nintendo World
      hopspring: "Hopseed", bitknight: "Bitsquire", jumpjelly: "Jumpjellet", cloudrush: "Cloudpuff", blockbo: "Blockbit", hiscore: "Rookie Blip",
      shroomkin: "Shroombutton", shellbo: "Shellbean", spinyball: "Spinybean", coinbug: "Coinmite", blazebloom: "Blazebud", jumpfrog: "Jumptad",
      brickbird: "Brickchick", pixelpup: "Pixelpip", joybit: "Joybutton", glitchling: "Glitchdot", kartlet: "Kartpedal", bubblop: "Bubblet",
      gearling: "Gearcog", lavablob: "Lavablip", iceblock: "Icecube", rocketbolt: "Rocketspark", tilebug: "Tilechip", cartrikin: "Cartrichip",
      boomerling: "Boomertwig", chompling: "Bitenibble", turbolt: "Turbobit", bosskin: "Bosslet", neonix: "Neonwink", grandglitch: "Mini Glitch",
      // Celestial Park
      anubun: "Anupup", rakit: "Ra-cub", boltlet: "Boltspark", kitsuko: "Kitsubi", gorgie: "Gorglet", quetzi: "Quetzip", fenrikin: "Fenripup",
      bastykit: "Bastypurr", horlet: "Horpeep", thothy: "Thothlet", pegasi: "Pegapony", minotot: "Minocalf", cyclopip: "Cyclodot", muninn: "Munini",
      goatling: "Goatkid", yggling: "Yggseed", hermey: "Hermlet", athenowl: "Athenpeep", selenette: "Seleglow", cerbipup: "Cerbitot",
      tengulet: "Tenguchick", chimerkit: "Chimercub", hadeskid: "Hadestot", valkyrlet: "Valkyrpip", tridento: "Tridentot", sleipkin: "Sleipfoal",
      krakenkin: "Krakenink", jormy: "Jormlet", sekhmara: "Sekhcub", olympa: "Olympip",
    },
    stats: 0.88,          // base stats, compared with the base Uni
    size: 0.85,           // height, compared with the base Uni
    level: 0.5,           // it evolves at this share of the level the base Uni evolves at (Lv 16 -> Lv 8) ...
    minLevel: 6,          // ... but never below this level
    levels: {},           // or an exact level for one line: { vamplet: 10 }
    wild: 0.4,            // below that level every wild Uni is a classic; at or above it, this share are
    eggs: true,           // eggs hatch classics
    starters: true,       // new players start with a classic
    catchMult: 1,         // catch chance x this
    dex: ["This is how {name} looked when the park first opened. It is small, round and very sure of itself.", "The first {name} anyone ever drew in a field book looked just like this.", "Every {name} starts out this shape. The rest comes with practice."],
    /* a different look or shiny for one classic: { look: { ... }, shiny: { ... } } replaces only the fields you give.
       These three were redrawn, so they no longer look like the famous film monster. */
    forms: {
      stitchkin:   { look: { body: "round", top: "sprout", ears: "round", pattern: "stitches", extras: ["scarf"], extra: "#c86a8a", mouth: "smile" }, shiny: { extra: "#ffd84a" } },
      stitchbelle: { look: { body: "egg", ears: "long", pattern: "stitches", extras: ["bowtie"], mouth: "smile", body_c: "#d8a8c0", belly: "#f4dce4", accent: "#7a3a5a" }, shiny: { body_c: "#8ac4e4", belly: "#dcf0fa", accent: "#2f5a7a" } },
      titanstitch: { look: { body: "square", top: null, horns: "ram", ears: "round", pattern: "stitches", extras: ["collar"], eyes: "sleepy" } },
    },
  },
  /* evolved forms are harder to catch: catch chance x this per stage */
  catchMult: [1, 0.8, 0.6, 0.45],
  /* local-time windows for time-of-day evolutions (24 h clock, from <= hour < to;
     a window can wrap past midnight) */
  times: {
    dawn:  { label: "dawn",      from: 5,  to: 8,  icon: "🌅" },
    day:   { label: "daytime",   from: 8,  to: 17, icon: "☀️" },
    dusk:  { label: "dusk",      from: 17, to: 20, icon: "🌇" },
    night: { label: "night",     from: 20, to: 5,  icon: "🌙" },
  },
  /* evolution items: added to ITEMS (kind "evolve") and to chest loot.
     land = whose chests hold it ("any" = every land); chestWeight is the
     loot-table weight (a land's table adds up to ~92, ~1.5 rolls a chest) */
  items: {
    evo_moon:  { name: "Moonshard", rarity: "rare",    land: "gloom",  chestWeight: 2.5, icon: "stone", colour: "#b8c0ff", desc: "A sliver of the midnight moon. Some Dark Universe Unis need one to evolve." },
    evo_ember: { name: "Dragon Ember", rarity: "rare", land: "dragon", chestWeight: 2.5, icon: "stone", colour: "#ff7a2a", desc: "Still warm from a dragon's hearth. Some Isle of Berk Unis need one to evolve." },
    evo_rune:  { name: "Elder Rune", rarity: "rare",   land: "arcane", chestWeight: 2.5, icon: "stone", colour: "#d86af0", desc: "Carved before the castle was built. Some Wizarding World Unis need one to evolve." },
    evo_chip:  { name: "Turbo Chip", rarity: "rare",   land: "pixel",  chestWeight: 2.5, icon: "stone", colour: "#3af0a0", desc: "Blinks like a high score. Some Super Nintendo World Unis need one to evolve." },
    evo_star:  { name: "Star Prism", rarity: "rare",   land: "hub",    chestWeight: 2.5, icon: "stone", colour: "#ffe14a", desc: "Holds a little starlight. Some Celestial Park Unis need one to evolve." },
    evo_relic: { name: "Apex Relic", rarity: "legendary",   land: "any",    chestWeight: 0.5, icon: "relic", colour: "#7fe0d0", desc: "Very rare. The final form of every Epic and Legendary Uni needs one." },
  },
  /* the strongest move of each type, learned by final forms */
  ultimateMoves: {
    shadow: { id: "eclipse",    name: "Total Eclipse",  power: 105, acc: 85 },
    fire:   { id: "supernova",  name: "Supernova",      power: 105, acc: 85 },
    water:  { id: "tsunami",    name: "Tsunami",        power: 105, acc: 85 },
    nature: { id: "worldroot",  name: "World Root",     power: 105, acc: 85 },
    wind:   { id: "skysplit",   name: "Sky Splitter",   power: 105, acc: 85 },
    earth:  { id: "tectonic",   name: "Tectonic Slam",  power: 105, acc: 85 },
    arcane: { id: "astralrift", name: "Astral Rift",    power: 105, acc: 85 },
    pixel:  { id: "gameover",   name: "Game Over",      power: 105, acc: 85 },
    divine: { id: "judgement",  name: "Judgement Ray",  power: 105, acc: 85 },
    beast:  { id: "rampage",    name: "Primal Rampage", power: 105, acc: 85 },
  },
  /* a final form of a one-type line gains its land's type (or the type
     in finalTypeAlt when it already has that one) */
  finalType: { gloom: "shadow", dragon: "fire", arcane: "arcane", pixel: "pixel", hub: "divine" },
  finalTypeAlt: { shadow: "arcane", fire: "earth", arcane: "divine", pixel: "divine", divine: "arcane", water: "wind", earth: "beast", wind: "divine", nature: "earth", beast: "earth" },

  lines: [
  /* ---------------- Dark Universe ---------------- */
  ["vamplet",      "Vampdusk",        "Vampwraith",      "Vampnoctis", "16 32 48"],
  ["stitchkin",    "Stitchbolt",      "Stitchcrag",      "Stitchgolem", "16 32 48"],
  ["howlpup",      "Howlhound",       "Howlfang",        "Howlalpha", "16 32 48"],
  ["wrapsy",       "Wrapmurk",        "Wrapdread",       "Wrapsovereign", "19 35 51+night"],
  ["wailwisp",     "Wailshade",       "Wailwraith",      "Wailnoctis", "20 36 52"],
  ["grimlord",     "Duke Grimdusk",   "Prince Grimdusk", "King Grimdusk", "29 47 61+evo_relic"],
  ["batling",      "Batdusk",         "Batwraith",       "Bateclipse", "18 30+evo_moon 50"],
  ["gargoylet",    "Gargstone",       "Gargcrag",        "Gargolith", "15+walk:3 31 47"],
  ["ghoulie",      "Ghoulish",        "Ghoulgrave",      "Ghoulreign", "17 33 49"],
  ["pumpkid",      "Pumpjack",        "Pumpvine",        "Pumpking", "16 32 48+day"],
  ["ravenwick",    "Ravenflit",       "Ravengale",       "Ravenstorm", "18 34+dawn 50"],
  ["cryptmouse",   "Cryptrat",        "Cryptclaw",       "Cryptrex", "15 31 47"],
  ["lanternling",  "Lanternglow",     "Lanternblaze",    "Lanternpyre", "15 31 47"],
  ["cobwebber",     "Cobweaver",       "Cobfang",         "Cobtyrant", "16 32 48"],
  ["candlewick",   "Candleflick",     "Candleblaze",     "Candlepyre", "18+walk:3 34 50"],
  ["bonebun",      "Bonehare",        "Bonejack",        "Bonereaper", "17 33 49+night"],
  ["bogling",      "Bogslosh",        "Bogsurge",        "Boghemoth", "18 30+evo_moon 50"],
  ["hollowcloak",  "Hollowshade",     "Hollowshroud",    "Hollowumbra", "19 35 47+evo_moon"],
  ["stitchbelle",   "Stitchbellise",   "Stitchbellora",   "Stitchbellune", "17 29+evo_moon 49"],
  ["hunchling",    "Hunchbell",       "Hunchbelfry",     "Hunchtitan", "18+walk:3 34 50"],
  ["banshling",    "Banshee",         "Banshriek",       "Banshnoctis", "16 32 48"],
  ["mothmire",     "Mothglow",        "Mothsquall",      "Mothtempest", "19 35 51"],
  ["igorlet",      "Igorclod",        "Igorcrag",        "Igormonolith", "16 32 44+evo_moon"],
  ["phantomime",   "Phantenor",       "Phantaria",       "Phantopera", "22 38 54+night"],
  ["jekkle",        "Jekhyde",         "Jekfang",         "Jeklord", "21 33+evo_moon 53"],
  ["mummikin",     "Mummidust",       "Mummitomb",       "Mummiregent", "20 36 52"],
  ["wolfmoor",      "Wolfprowl",       "Wolfstalker",     "Wolflycan", "19 35 51+night"],
  ["moonhowl",     "Moonmane",        "Moonfang",        "Moonrex", "23 35+evo_moon 51+evo_relic"],
  ["pharaun",      "Pharadune",       "Pharascarab",     "Pharasolis", "25 37+evo_moon 53+evo_relic"],
  ["phantasm",      "Phantasmist",     "Phantasmora",     "Phantasmeclipse", "25 37+evo_moon 53+evo_relic"],
  ["titanstitch",  "Titanbolt",       "Titanquake",      "Titanmount", "29+walk:3 47 61+evo_relic"],
  /* ---------------- Isle of Berk ---------------- */
  ["emberwing",    "Emberscale",      "Emberdrake",      "Emberwyrm", "16 32 48"],
  ["tidefang",     "Tidesnap",        "Tidecrest",       "Tideabyss", "16 32 48"],
  ["gustail",      "Gustwhip",        "Gustsquall",      "Gusttempest", "16 32 48"],
  ["boulderback",  "Boulderhorn",     "Bouldertusk",     "Bouldermount", "17 29+evo_ember 49"],
  ["voltwing",     "Voltglider",      "Voltstrike",      "Voltstorm", "24 36+evo_ember 52+evo_relic"],
  ["skyking",      "Frostspire",      "Frostregent",     "Frostsovereign", "31 49 63+evo_relic"],
  ["sparkwhelp",   "Sparkclaw",       "Sparkfury",       "Sparkinferno", "16 32 48"],
  ["mudsnout",     "Mudwallow",       "Mudslide",        "Mudbehemoth", "14 30+day 46"],
  ["fjordfin",     "Fjordskip",       "Fjordsurge",      "Fjordtyphoon", "14 30 46"],
  ["puffsnap",     "Puffdrift",       "Puffsquall",      "Pufftempest", "17+walk:3 33 49"],
  ["woolhorn",     "Woolram",         "Woolcharge",      "Woolmammoth", "15 31 47"],
  ["yakbun",       "Yakshag",         "Yakhorn",         "Yakcolossus", "16 32 48+night"],
  ["thornscale",   "Thornback",       "Thornbriar",      "Thornwarden", "15 31 43+evo_ember"],
  ["pinewhisk",    "Pinebough",       "Pinesquall",      "Pinegrove", "14 30 46+day"],
  ["hearthling",   "Hearthglow",      "Hearthflame",     "Hearthforge", "18 30+evo_ember 50"],
  ["cinderhorn",   "Cinderbrand",     "Cinderblaze",     "Cindernova", "17 29+evo_ember 49"],
  ["reefrunner",   "Reefdash",        "Reefsurge",       "Reeftyphoon", "18+walk:3 34 50"],
  ["cliffclaw",    "Cliffdiver",      "Cliffsoar",       "Cliffpeak", "18 30+evo_ember 50"],
  ["smokesnout",   "Smokering",       "Smokestack",      "Smokecaldera", "18 34 50+day"],
  ["runeshield",   "Runebuckler",     "Runebulwark",     "Runebastion", "20+walk:3 36 52"],
  ["mossmaw",      "Mossjaw",         "Mossbrute",       "Mossgrove", "19+walk:3 35 51"],
  ["shellwing",    "Shellcove",       "Shellfort",       "Shellcitadel", "18 34 50+night"],
  ["gemscale",     "Gemshard",        "Gemprism",        "Gemdiadem", "18 34 50+day"],
  ["stormtalon",   "Stormrake",       "Stormrend",       "Stormwrath", "22 34+evo_ember 54"],
  ["lavaback",     "Lavacrust",       "Lavaflow",        "Lavamagnus", "19+walk:3 35 51"],
  ["bogwing",       "Bogwhir",         "Bogwyvern",       "Bogwyrm", "19+walk:3 35 51"],
  ["seastack",      "Seastone",        "Seastorm",        "Seastitan", "19 35+night 51"],
  ["skyreaver",     "Skyrender",       "Skyravager",      "Skyreign", "25 41 53+evo_relic"],
  ["tidewyrm",      "Tidewyrl",        "Tidewyrath",      "Tidewyrlord", "26 42 54+evo_relic"],
  ["volcanorr",     "Volcanoth",       "Volcanorage",     "Volcanotitan", "30 48 62+evo_relic"],
  /* ---------------- Wizarding World ---------------- */
  ["hootome",      "Hootscroll",      "Hootlibram",      "Hootgrimoire", "16 32 48"],
  ["mandrook",     "Mandroot",        "Mandrashriek",    "Mandragora", "16 32 48"],
  ["griffling",    "Griffclaw",       "Griffsoar",       "Griffempyre", "16 32 48"],
  ["glimmerhoof",  "Glimmermane",     "Glimmerhorn",     "Glimmerzenith", "18 34 50"],
  ["flarefeather", "Flareplume",      "Flarecrest",      "Flarephoenix", "24+walk:3 40 52+evo_relic"],
  ["basiliss",     "Basilisk",        "Basilgaze",       "Basilemperor", "29 43+evo_rune 61+evo_relic"],
  ["gnomish",      "Gnomebeard",      "Gnomesmith",      "Gnomekeeper", "14 30 46"],
  ["pixwick",      "Pixglint",        "Pixprank",        "Pixarchon", "16 32 48"],
  ["sprigsprite",  "Sprigbloom",      "Sprigsylph",      "Sprigelder", "17 33 49"],
  ["boggle",        "Boggart",         "Bogglurk",        "Boggloom", "17 33+night 49"],
  ["leprechling",  "Leprechaun",      "Lepregold",       "Leprefortune", "17 33 45+evo_rune"],
  ["cauldrabbit",  "Cauldhare",       "Cauldbubble",     "Cauldmagus", "14 30 46+dusk"],
  ["spellcat",     "Spellpaw",        "Spellcoven",      "Spellwarlock", "17 33 49+night"],
  ["broomkin",     "Broomsweep",      "Broomgale",       "Broomtempest", "16 32+dawn 48"],
  ["inkimp",       "Inkblot",         "Inkscrawl",       "Inkcodex", "15 27+evo_rune 47"],
  ["kelplet",      "Kelpie",          "Kelpmane",        "Kelpstallion", "18 34 50"],
  ["salamandle",   "Salamander",      "Salamagma",       "Salamancer", "18 34 50"],
  ["cockatrix",     "Cockatrice",      "Cockatreign",     "Cockatyrant", "19 35 51"],
  ["dryadling",    "Dryad",           "Dryadbloom",      "Dryadelder", "19 35 51"],
  ["mermidge",      "Mermist",         "Mermelody",       "Mermajesty", "16+walk:3 32 48"],
  ["hobgob",       "Hobgoblin",       "Hobbrute",        "Hobwarlord", "18 34+day 50"],
  ["quillfox",     "Quilltail",       "Quillscribe",     "Quillsage", "20 36 52"],
  ["moonmoth",     "Moonwing",        "Moonveil",        "Moonmonarch", "19 35 51"],
  ["hipkin",       "Hipwing",         "Hippogriff",      "Hipaurora", "21 37+dawn 53"],
  ["crystowl",     "Crystglint",      "Crystseer",       "Crystoracle", "19 35 47+evo_rune"],
  ["hydrakin",     "Hydratwin",       "Hydratrio",       "Hydralegion", "19+walk:3 35 51"],
  ["manticub",     "Manticore",       "Mantistinger",    "Mantiprime", "22 38 54"],
  ["wyvernette",   "Wyvern",          "Wyvernblaze",     "Wyvernpyre", "24 40 52+evo_relic"],
  ["thunderowl",    "Stormhoot",       "Stormstrix",      "Stormstrigon", "26 42+dawn 54+evo_relic"],
  ["sphynxa",       "Sphynx",          "Sphynxsage",      "Sphynxzenith", "30+walk:3 48 62+evo_relic"],
  /* ---------------- Super Nintendo World ---------------- */
  ["hopspring",    "Hopleaf",         "Hopbloom",        "Hopgrove", "16 32 48"],
  ["bitknight",     "Bitlancer",       "Bitpaladin",      "Bitchampion", "16 32 48"],
  ["jumpjelly",     "Jumpjellop",      "Jumpjellurge",    "Jumpjellion", "16 32 48"],
  ["cloudrush",    "Clouddash",       "Cloudblitz",      "Cloudturbo", "17 29+evo_chip 49"],
  ["blockbo",      "Blockstack",      "Blocktower",      "Blockcastle", "18 34+day 50"],
  ["hiscore",      "Master Blip",     "Legend Blip",     "Ultimate Blip", "31 49 63+evo_relic"],
  ["shroomkin",    "Shroomcap",       "Shroomspore",     "Shroomsage", "14 30 42+evo_chip"],
  ["shellbo",      "Shellspin",       "Shelltank",       "Shellmegaton", "14 26+evo_chip 46"],
  ["spinyball",     "Spinyroll",       "Spinywheel",      "Spinycrusher", "15 31+day 47"],
  ["coinbug",      "Coinbeetle",      "Coinhoard",       "Coinjackpot", "18 34+night 50"],
  ["blazebloom",   "Blazepetal",      "Blazeblossom",    "Blazeflora", "17 33 49"],
  ["jumpfrog",     "Jumptoad",        "Jumpbullfrog",    "Jumpgoliath", "18 34 50+night"],
  ["brickbird",    "Brickfinch",      "Brickhawk",       "Brickcondor", "18+walk:3 34 50"],
  ["pixelpup",     "Pixelmutt",       "Pixelwolf",       "Pixeldire", "18 34 50+night"],
  ["joybit",       "Joystick",        "Joypad",          "Joyarcade", "16 32 48"],
  ["glitchling",   "Glitchbyte",      "Glitchwarp",      "Glitchvoid", "16 32 48+night"],
  ["kartlet",      "Kartdrift",       "Kartboost",       "Kartnitro", "16 32+night 48"],
  ["bubblop",      "Bubblepop",       "Bubblefoam",      "Bubbleflood", "19 35+night 51"],
  ["gearling",     "Gearspring",      "Gearclock",       "Gearcolossus", "19 31+evo_chip 51"],
  ["lavablob",      "Lavaglob",        "Lavabloop",       "Lavablobius", "20 36 48+evo_chip"],
  ["iceblock",     "Icefloe",         "Iceberg",         "Iceglacier", "17 33 49"],
  ["rocketbolt",   "Rocketjet",       "Rocketcomet",     "Rocketnova", "20 36 52"],
  ["tilebug",      "Tilebeetle",      "Tilemosaic",      "Tilearchitect", "20 36 48+evo_chip"],
  ["cartrikin",    "Cartridge",       "Cartrimega",      "Cartrigiga", "19 35 51"],
  ["boomerling",   "Boomerang",       "Boomerwhirl",     "Boomercyclone", "20 36+dawn 52"],
  ["chompling",    "Bitecrunch",      "Bitegnash",       "Bitegorge", "20 36 52"],
  ["turbolt",       "Turbomach",       "Turbohype",       "Turbowarp", "24 40 52+evo_relic"],
  ["bosskin",       "Bossbrute",       "Bosstitan",       "Bosslord", "22 38+day 50+evo_relic"],
  ["neonix",       "Neonflash",       "Neonprism",       "Neonzenith", "22+walk:3 38 50+evo_relic"],
  ["grandglitch",  "Prime Glitch",    "Omega Glitch",    "Null Glitch", "32 46+evo_chip 64+evo_relic"],
  /* ---------------- Celestial Park ---------------- */
  ["anubun",       "Anuhare",         "Anujackal",       "Anuguardian", "16 32 48"],
  ["rakit",        "Ra-lynx",         "Ra-lion",         "Ra-solaris", "16 32 48"],
  ["boltlet",      "Boltflash",       "Boltthunder",     "Boltjove", "16 32 48"],
  ["kitsuko",      "Kitsune",         "Kitsuflare",      "Kitsunine", "18+walk:3 34 50"],
  ["gorgie",       "Gorgon",          "Gorgpetra",       "Gorgmedusa", "20 36+day 52"],
  ["quetzi",       "Quetzal",         "Quetzplume",      "Quetzcoatl", "25 41 53+evo_relic"],
  ["fenrikin",     "Fenrir",          "Fenrimaw",        "Fenrieclipse", "31 45+evo_star 63+evo_relic"],
  ["bastykit",     "Bastpaw",         "Bastet",          "Bastradiant", "15 31 47"],
  ["horlet",       "Horhawk",         "Horus",           "Horuseye", "15 31 43+evo_star"],
  ["thothy",       "Thoth",           "Thothscribe",     "Thotharchive", "15 31+dusk 47"],
  ["pegasi",       "Pegasus",         "Pegaswift",       "Pegastellar", "16+walk:3 32 48"],
  ["minotot",      "Minotaur",        "Minomaze",        "Minolabyrinth", "18 34 50+night"],
  ["cyclopip",     "Cyclops",         "Cyclosmith",      "Cyclotitan", "16 32 48"],
  ["muninn",       "Muninwing",       "Muninlore",       "Muninomen", "18+walk:3 34 50"],
  ["goatling",     "Goathorn",        "Goatchariot",     "Goatthunder", "16 28+evo_star 48"],
  ["yggling",      "Yggsapling",      "Yggbranch",       "Yggdrasil", "16+walk:3 32 48"],
  ["hermey",       "Hermes",          "Hermdash",        "Hermcaduceus", "17+walk:3 33 49"],
  ["athenowl",     "Athenscholar",    "Athenvalor",      "Athenaegis", "19 31+evo_star 51"],
  ["selenette",    "Selene",          "Selecrescent",    "Seleclipse", "20 36 48+evo_star"],
  ["cerbipup",     "Cerbihound",      "Cerbiguard",      "Cerberus", "20 36 48+evo_star"],
  ["tengulet",     "Tengu",           "Tengublade",      "Tengusensei", "20+walk:3 36 52"],
  ["chimerkit",    "Chimerclaw",      "Chimerbeast",     "Chimera", "19 35+day 51"],
  ["hadeskid",     "Hadesflame",      "Hadesgate",       "Hadesthrone", "18 34+night 50"],
  ["valkyrlet",    "Valkyrie",        "Valkyrspear",     "Valkyrsaga", "22+walk:3 38 54"],
  ["tridento",      "Trident",         "Tridentide",      "Tridentitan", "18 34+night 50"],
  ["sleipkin",     "Sleipstride",     "Sleipgallop",     "Sleipnir", "22+walk:3 38 54"],
  ["krakenkin",    "Kraken",          "Krakengrip",      "Krakentitan", "21 37+night 53"],
  ["jormy",        "Jormcoil",        "Jormserpent",     "Jormungandr", "22+walk:3 38 50+evo_relic"],
  ["sekhmara",     "Sekhmane",        "Sekhroar",        "Sekhmet", "22 38 50+evo_relic"],
  ["olympa",       "Olympian",        "Olympstorm",      "Olympus", "30 48 62+evo_relic"],
  ],
};

/* Evolution challenges + their outfit rewards (see CHALLENGES above).
   evolved = evolutions done · finalForms = Unis raised to a final form */
CHALLENGES.push(
  { id: "evolve_1",     name: "Growing up",         desc: "Evolve a Uni.",                       stat: "evolved",    goal: 1 },
  { id: "evolve_10",    name: "Evolution expert",   desc: "Evolve Unis 10 times.",               stat: "evolved",    goal: 10 },
  { id: "evolve_final", name: "Final form",         desc: "Raise a Uni to its final form.",      stat: "finalForms", goal: 1 },
);
OUTFITS.items.push(
  { id: "neck_evoamulet", name: "Evolver's amulet", slot: "neck", part: "neck_amulet", rarity: "rare", unlock: { challenge: "evolve_1" }, desc: "Your first evolution. It glows a little brighter every level.", colours: { main: "#7fe0d0", trim: "#3a8a8a", detail: "#ffe14a" } },
  { id: "neck_evoscarf",  name: "Prism scarf",      slot: "neck", part: "neck_scarf",  rarity: "epic", unlock: { challenge: "evolve_10" }, desc: "Ten evolutions, every color of them.", colours: { main: "#b8c0ff", trim: "#7fe0d0", detail: "#7fe0d0" } },
  { id: "hat_apexcrown",  name: "Apex circlet",     slot: "hat",  part: "hat_crown",   rarity: "legendary", unlock: { challenge: "evolve_final" }, desc: "Worn by trainers who raised a Uni all the way.", colours: { main: "#7fe0d0", trim: "#3a5ab0", detail: "#ffe14a" } },
);

/* ---------- builds the evolved forms (no need to edit) ----------------
   EVO_FORMS  every evolved form, in the same shape as a UNIS entry, plus
              evo: { line, stage, prev, next } and evolve: { level, item,
              time, walk } (what it takes to evolve INTO this form)
   CLASSIC_FORMS  the classic first form of each line (evo.classic is true, evo.stage is 0)
   ALL_UNIS   UNIS + EVO_FORMS + CLASSIC_FORMS (use this to look up any species id)
   Base Unis get evo: { line, stage: 0, next } too.                      */
const EVO_FORMS = [];
const CLASSIC_FORMS = [];   // the first tier: <baseId>_0
const ALL_UNIS = [];
/* list: base Unis; lines: rows like EVOLUTIONS.lines; classic: EVOLUTIONS.classic, or null for Unis without a classic first form
   (the holiday Unis: js/holidays-data.js) */
function buildEvolutions(list, lines, classic) {
  const E = EVOLUTIONS;
  const hx = (c) => { const n = parseInt(String(c).slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* items + chest loot */
  for (const [id, it] of Object.entries(E.items)) {
    ITEMS[id] = { name: it.name, kind: "evolve", rarity: it.rarity || "rare", icon: it.icon || "stone", colour: it.colour, desc: it.desc };
    for (const [lid, L] of Object.entries(LANDS)) if (L.chest && (it.land === "any" || it.land === lid) && it.chestWeight > 0 && !L.chest.loot.some((r) => r[0] === id)) L.chest.loot.push([id, it.chestWeight, 1, 1]);
  }
  /* ultimate moves */
  for (const [type, m] of Object.entries(E.ultimateMoves)) if (!MOVES[m.id]) MOVES[m.id] = { name: m.name, type, power: m.power, acc: m.acc };

  /* ---- how each stage changes the look (see docs/EVOLUTIONS.md) ---- */
  const FIERCE = ["shadow", "fire", "beast", "earth"];
  const PATTERN = { beast: "stripes", wind: "stripes", water: "scales", fire: "scales", nature: "spots", earth: "spots", arcane: "stars", divine: "stars", pixel: "pixels", shadow: null };
  const TAIL = { fire: "flame", water: "serpent", beast: "fluffy", wind: "fox", earth: "dragon", nature: "fox", arcane: "fox", pixel: "bolt", divine: "fluffy", shadow: "serpent" };
  const WINGS = { wind: "feather", divine: "feather", shadow: "bat", fire: "dragon", arcane: "fairy", nature: "fairy" };
  const HORNED = ["beast", "earth", "fire", "shadow"];
  const tintCols = (c, s) => {   // a little deeper and richer each stage
    if (!c) return c; const o = { ...c };
    if (o.body_c && (o.tint || o.accent)) o.body_c = mix(o.body_c, o.tint || o.accent, 0.07 * s);   // tint: a Uni's own direction for its grown-up colour (optional, in `look`)
    if (o.body_c) o.body_c = mix(o.body_c, "#000000", 0.035 * s);
    if (o.accent) o.accent = mix(o.accent, "#ffffff", 0.04 * s);
    return o;
  };
  function evolveLook(sp, s) {
    const t0 = sp.types[0], b = sp.look, dragonLand = sp.land === "dragon";
    const L = { ...tintCols(b, s), extras: [...(b.extras || [])], stage: s, size: E.size[s] || 1 };
    const add = (x) => { if (!L.extras.includes(x)) L.extras.push(x); };
    if (L.eyes !== "sleepy") L.brows = FIERCE.includes(t0) || dragonLand ? "fierce" : "soft";
    if (s >= 1) add(FIERCE.includes(t0) || dragonLand ? "claws" : "gem");
    if (s >= 2 && !L.pattern && PATTERN[t0] && L.top !== "hood") L.pattern = PATTERN[t0];
    if (s >= 2 && !L.tail) L.tail = dragonLand ? "dragon" : TAIL[t0];
    if (s >= 2 && !L.horns && (HORNED.includes(t0) || dragonLand) && L.top !== "viking") L.horns = "small";
    if (s >= 2) add(FIERCE.includes(t0) || dragonLand ? "dorsal" : "mane");
    if (s >= 3) {
      if (L.horns === "small" && (dragonLand || t0 === "fire" || t0 === "shadow")) L.horns = "dragon";
      if (!L.wings && (dragonLand || WINGS[t0])) L.wings = dragonLand ? "dragon" : WINGS[t0];
      if (!L.top) L.top = sp.rarity === "legendary" || sp.rarity === "epic" ? "crown" : (t0 === "divine" ? "halo" : undefined);
      add(L.wings || ["shadow", "arcane"].indexOf(t0) < 0 ? "armor" : "cape");
      if (sp.rarity === "legendary" || sp.rarity === "epic") add("aura");
    }
    return L;
  }

  /* ---- dex text ---- */
  const STAGE_TXT = [null,
    ["When {prev} grows up a little it becomes {name}: braver, louder and twice as curious.", "{name} is what a {prev} turns into after a lot of adventures and even more snacks.", "Older than {prev} and very proud of it. It still loves a head pat."],
    ["A fully grown {name}. It looks after any young {base} it meets on the path.", "{name} has grown strong enough to guard its whole corner of the park.", "Few trainers raise a {base} this far. {name} remembers every one of them."],
    ["The final form of {base}. The ground hums when {name} walks past.", "{name} is the legend every {base} dreams of becoming.", "A {name} appears in the oldest stories of the park. It is real, and it is yours."],
  ];
  const TYPE_TXT = {
    shadow: ["Its shadow sometimes wanders off for a walk on its own.", "Street lamps flicker politely as it passes.", "It hums old lullabies when the fog rolls in."],
    fire:   ["Its breath keeps a whole campsite warm.", "Sparks fly when it laughs.", "It toasts marshmallows perfectly, every time."],
    water:  ["It leaves little rain clouds wherever it naps.", "It can hold its breath for a whole afternoon.", "Puddles ripple when it is happy."],
    nature: ["Flowers open early when it walks by.", "Birds build nests in its leaves.", "It knows every tree in the park by name."],
    wind:   ["It rides the breeze above the rooftops.", "It can whistle in three directions at once.", "Kites follow it around like ducklings."],
    earth:  ["It can sleep standing up, like a statue.", "Little pebbles orbit it when it concentrates.", "It is very hard to push over. Many have tried."],
    arcane: ["Its spells smell faintly of peppermint.", "It reads books by glowing at them.", "Runes appear on its skin when it's thinking."],
    pixel:  ["It goes 'bloop' when it jumps.", "It has found every secret warp in the park.", "Its high score has never been beaten."],
    divine: ["A soft glow follows it, even at noon.", "It hums with the music of the stars.", "Lost travellers find their way when it is near."],
    beast:  ["Its roar is mostly a very loud purr.", "It sniffs out snacks from across the park.", "It never loses a game of tag."],
  };

  const KEYS = ["hp", "atk", "def", "spd"];
  const byId = Object.fromEntries(list.map((u) => [u.id, u]));
  for (const row of lines) {
    const [baseId, n1, n2, n3, when, over] = row, sp = byId[baseId];
    if (!sp || sp.evo) continue;
    const names = [sp.name, n1, n2, n3];
    const conds = String(when || "").trim().split(/\s+/).map((c) => {
      const [lv, extra] = c.split("+"), o = { level: Math.max(1, +lv || 1) };
      if (extra && E.times[extra]) o.time = extra;
      else if (extra && /^walk:/.test(extra)) o.walk = +extra.slice(5) || 1;
      else if (extra && E.items[extra]) o.item = extra;
      return o;
    });
    while (conds.length < 3) conds.push({ level: (conds[conds.length - 1]?.level || 16) + 16 });
    const g = E.statGrowth[sp.rarity] ?? 0.12, h = hash(sp.id);
    const t0 = sp.types[0], t1 = sp.types[1];
    const AM = AUTO_MOVES;
    // the move each stage teaches (offered when it evolves, and kept in the learnset)
    const known = new Set(sp.learnset.map(([, m]) => m));
    const pickNew = (...list) => list.find((m) => m && MOVES[m] && !known.has(m)) || null;
    const clash = (x) => !x || x === t0 || (TYPE_CHART[x] || {})[t0] === 2 || (TYPE_CHART[t0] || {})[x] === 2;   // no type that beats (or is beaten by) its own
    const finalTypes = t1 ? [...sp.types] : (() => { let x = E.finalType[sp.land]; if (clash(x)) x = E.finalTypeAlt[t0]; return x && TYPES[x] ? [t0, x] : [t0]; })();
    const spare = [...AM[t0], ...(AM[finalTypes[1]] || []), ...(t1 ? AM[t1] : []), "stampede", "fangfrenzy", "skydive", "rockslam", "blessing"];
    const mv1 = pickNew(t1 && AM[t1][1], AM[t0][2], AM[t0][1], finalTypes[1] && AM[finalTypes[1]][0], ...spare); if (mv1) known.add(mv1);
    const mv2 = pickNew(AM[t0][3], t1 && AM[t1][3], finalTypes[1] && AM[finalTypes[1]][1], ...spare); if (mv2) known.add(mv2);
    const mv3 = pickNew(E.ultimateMoves[t0]?.id);
    const stageMoves = [null, mv1, mv2, mv3];
    sp.evo = { line: sp.id, stage: 0, prev: null, next: sp.id + "_1" };
    let prev = sp, learn = sp.learnset.map((x) => [...x]);
    for (let s = 1; s <= 3; s++) {
      const id = sp.id + "_" + s, c = conds[s - 1];
      if (stageMoves[s]) learn = learn.concat([[c.level, stageMoves[s]]]);
      const base = Object.fromEntries(KEYS.map((k) => [k, Math.round(sp.base[k] * (1 + g * s))]));
      const look = evolveLook(sp, s), shiny = sp.shiny ? tintCols({ ...sp.shiny }, s) : undefined;
      const rc = (sp.catch ?? RARITY[sp.rarity].catch) * (E.catchMult[s] ?? 1);
      const dex = STAGE_TXT[s][(h + s) % 3].replace(/\{prev\}/g, prev.name).replace(/\{name\}/g, names[s]).replace(/\{base\}/g, sp.name) + " " + TYPE_TXT[t0][((h >>> 4) + s) % 3];
      const f = { id, name: names[s] || (sp.name + " " + s), land: sp.land, types: s === 3 ? finalTypes : [...sp.types], rarity: sp.rarity, dex, base, learnset: learn.map((x) => [...x]),
        look, shiny, catch: Math.round(rc * 10000) / 10000, evo: { line: sp.id, stage: s, prev: prev.id, next: s < 3 ? sp.id + "_" + (s + 1) : null },
        evolve: { level: c.level, item: c.item || null, time: c.time || null, walk: c.walk || 0, move: stageMoves[s] } };
      if (sp.flee != null) f.flee = sp.flee;
      if (over && over[s]) Object.assign(f, over[s]);
      EVO_FORMS.push(f); prev = f;
    }
    /* the classic first form */
    const C = classic; if (!C) continue;
    const own = C.forms?.[sp.id] || {}, fill = (o, x) => { const r = { ...o, ...(x || {}) }; for (const k in r) if (r[k] == null) delete r[k]; return r; }, cap = conds[0].level - 1;
    sp.evo.prev = sp.id + "_0";
    sp.evolve = { level: Math.max(2, Math.min(cap, C.levels?.[sp.id] ?? Math.max(C.minLevel ?? 1, Math.round(conds[0].level * (C.level ?? .5))))), item: null, time: null, walk: 0, move: null };
    const cf = { id: sp.id + "_0", name: C.names?.[sp.id] || (C.prefix + " " + sp.name), land: sp.land, types: [...sp.types], rarity: sp.rarity,
      dex: C.dex[h % C.dex.length].replace(/\{name\}/g, sp.name), base: Object.fromEntries(KEYS.map((k) => [k, Math.max(1, Math.round(sp.base[k] * (C.stats ?? .88)))])), learnset: sp.learnset.map((x) => [...x]),
      look: fill(sp.look, own.look), shiny: sp.shiny ? fill(sp.shiny, own.shiny) : undefined, catch: Math.round((sp.catch ?? RARITY[sp.rarity].catch) * (C.catchMult ?? 1) * 10000) / 10000,
      evo: { line: sp.id, stage: 0, classic: true, prev: null, next: sp.id } };
    if (sp.flee != null) cf.flee = sp.flee;
    CLASSIC_FORMS.push(cf);
  }
}
buildEvolutions(UNIS, EVOLUTIONS.lines, EVOLUTIONS.classic);
ALL_UNIS.push(...UNIS, ...EVO_FORMS, ...CLASSIC_FORMS);
/* =====================================================================
   SOCIAL — friends, friendship levels, chat, gifts, nearby, trades and
   friend battles (js/social.js, js/pvp.js; guide: docs/SOCIAL.md)

   Friendship points (pts) are shared by the two friends: both earn them
   together. Levels unlock perks. Numbers marked RULES are also checked by
   firestore.rules: if you raise them here, raise them there too (the file
   says where), or the server refuses the bigger numbers.
   ===================================================================== */
/* ============================================================
   PLAYER PERKS: extras for named players, by their 6-letter friend code
   (Social > Find shows your own code). Add or remove a code in a list,
   then push: the player gets it the next time they reload.
   - tapToWalk: these players can tap the map to walk (like dev mode, but
     nothing else from the dev tools). They turn it on in Menu > Location,
     and "My GPS" at the top takes them back to live GPS.
   Friend codes are made on each phone and saved with the game, so a player
   who starts a new game gets a new code: update the list if that happens.
   ============================================================ */
/* ============================================================
   SHARED WORLD: everyone sees the same wild Unis and chests
   ============================================================
   The world is split into squares. Every few minutes each square rolls
   whether it holds a wild Uni (or a chest), which one, where in the square
   and for how long. The roll comes from the square, the time and the seed
   below, so every phone works out the same answer without asking a server,
   and a reload brings back exactly the same Unis with the same time left.
   Like Pokemon GO, each player catches their own copy: a Uni you caught or
   ran from (and a chest you opened) stays gone for you only.
   Per player: shininess (each player rolls their own), the Uni's level
   (it matches your team) and whether a high-level one shows as an evolved form.
   Mythicals, lanterns and dev-tool spawns stay on your phone only.
   Change any number and push: everyone gets the same new world.
   Guide: docs/DESIGNER-GUIDE.md (Shared world).                              */
const SHARED_WORLD = {
  on: true,               // false: the old way (each phone spawns its own Unis and chests)
  seed: "epic-1",         // change it to reshuffle the whole world for everyone
  unis: {
    cellMetres: 45,       // squares this big; each holds at most one wild Uni at a time
    slotMinutes: 6,       // each square rolls again this often
    chance: 0.24,         // chance that a square has a Uni in a roll (in the park): about 10 around you, like before
    realChance: 0.22,     // the same away from the park (spots in buildings or water are skipped)
    life: [0.6, 1.0],     // how long it stays, as a share of slotMinutes (so 3.6-6 minutes)
    radiusMetres: 190,    // you see the ones this far around you
  },
  // your faction boost: a few extra Unis of your own faction's land, only around you and only on your
  // phone (on top of the shared ones, so the shared world stays the same for everyone). Seeded with your
  // friend code, so a reload brings back the same ones too.
  factionBoost: {
    on: true,
    cellMetres: 60,
    slotMinutes: 6,
    chance: 0.12,         // about 1-2 extra Unis around you at a time
    realChance: 0.12,
    life: [0.6, 1.0],
    radiusMetres: 110,    // only this close to you
  },
  chests: {
    cellMetres: 90,       // was 140: smaller squares spread more chests around (Dec 23, Jaden: more chests)
    slotMinutes: 30,
    chance: 0.5,          // with these numbers you see about 4-8 chests around you in the park (was about 1-2 with 140 m squares)
    realChance: 0.5,
    life: [0.45, 0.75],   // share of slotMinutes (so about 13-22 minutes; was 10-20)
    radiusMetres: 300,
  },
};

/* ---------------- outside the park: healing springs and group boss platforms on the real map ----------------
   (js/places.js; guide: docs/WORLDMAP.md, "Healing spots and bosses outside the park")
   The world is cut into squares, one grid per kind. Each square gets at most one place, put on the
   safest spot the map data shows in it (in a park near a footpath first, then a park, a footpath,
   open grass away from roads, and last the pavement beside a small street; never on a road, rail,
   in water, a building, a yard, farm, school ground or cemetery). Every phone works it out the
   same way from the same map, so everyone nearby sees the same places and a reload keeps them.
   Land leaders stay in the park (Jaden, Dec 24). Inside the park nothing changes: the carousel
   and the five platforms are where they always were. */
const REAL_PLACES = {
  on: true,
  reachMetres: 45,          // tap a spring or platform from this far (generous, so nobody has to cross a road)
  stayAware: "Healing springs and boss platforms are now on your map. Keep an eye on traffic and your surroundings, and stay on paths and public places.",
  heal: {
    on: true,
    name: "Healing spring",
    colour: "#7dffd0",
    cellMetres: 320,        // one spring per square this big (usually 100-250 m from you)
    radiusMetres: 900,      // springs shown this far around you
    tryPoints: 40,          // spots tried in each square (more = a better spot, a little more work)
    maxTier: 4,             // 0 park + footpath, 1 park, 2 footpath, 3 open grass, 4 beside a small street
    walkOnto: true,         // walking right up to one heals without a tap (a tap from reachMetres also works)
    look: { stone: "#c9c3b6", signHeight: 4.2 },
  },
  raids: {
    on: true,
    cellMetres: 650,        // one platform per square this big; each square's land follows a pattern,
                            // so every 3 x 3 block of squares (about 2 km) has all five lands' bosses
    radiusMetres: 1300,
    tryPoints: 48,
    maxTier: 4,
    lands: ["gloom", "pixel", "dragon", "arcane", "hub"],   // the boss, name and look come from that land's park platform (RAIDS.platforms)
  },
  safe: {                   // what counts as a safe spot (metres; road = distance from the road's middle)
    roadMetres: 12,         // parks: at least this far from any street
    pathRoadMetres: 10,     // footpaths: at least this far from any street
    openRoadMetres: 25,     // open grass or woods: at least this far from any street
    vergeMin: 9, vergeMax: 16,   // last choice: on the pavement or verge beside a small street, never on it
    bigRoadMetres: 25,      // never closer than this to a main road or motorway
    railMetres: 20,         // or a railway
    edgeMetres: 30,         // keep off map tile edges (a road just over the edge isn't seen)
    parkPathMetres: 20, onPathMetres: 5,
    parkAreas: ["park"], openAreas: ["grass", "wood"],
    never: ["industrial", "farm", "institution", "cemetery"],
  },
  fallback: { on: true, afterSeconds: 25, metres: 12 },   // the map can't load: a spring and a platform appear right beside you
  keepSquares: 400,         // decided squares remembered on the phone
};

/* ---------------- park exclusives ----------------
   These Unis are only caught at Epic Universe (the park map): never in the wild, from chest eggs or
   from breeding outside it. The Unidex marks them "Only at Epic". Anyone who already has one keeps
   it, and they can still be traded. Mythicals are always park-only (MYTHICAL.parkOnly). Each land's
   wild Legendary is listed (its whole evolution line counts). Land leaders' and their Unis and
   outfit pieces are park-only too, because the leaders are only in the park. */
const PARK_EXCLUSIVE = {
  unis: ["grimlord", "skyking", "basiliss", "hiscore", "fenrikin"],   // Count Grimdusk, Frostcrown, Basiliss, Champion Blip, Fenrikin
  label: "Only at Epic",
};

const PLAYER_PERKS = {
  tapToWalk: ["A2N5UN"],
};

const SOCIAL = {
  /* friendship levels: pts needed, hearts shown, and perks.
     tradeCost  : coins each side pays to trade at any distance
     battleXp   : extra XP share after a friend battle (0.2 = +20%)
     stickers   : sticker sets unlocked for chat (see stickers below)
     giftBonus  : extra loot rolls when you open this friend's gifts */
  levels: [
    { name: "New friend",   pts: 0,    hearts: 0, colour: "#9aa4ad", perks: { tradeCost: 4, battleXp: 0,    stickers: ["basic"], giftBonus: 0 } },
    { name: "Good friend",  pts: 60,   hearts: 1, colour: "#4fbf6a", perks: { tradeCost: 3, battleXp: 0.1,  stickers: ["basic", "lands"], giftBonus: 0 } },
    { name: "Great friend", pts: 250,  hearts: 2, colour: "#3d8ef0", perks: { tradeCost: 2, battleXp: 0.2,  stickers: ["basic", "lands"], giftBonus: 1 } },
    { name: "Ultra friend", pts: 800,  hearts: 3, colour: "#a956f0", perks: { tradeCost: 1, battleXp: 0.35, stickers: ["basic", "lands", "legend"], giftBonus: 1 } },
    { name: "Best friend",  pts: 2000, hearts: 4, colour: "#f0a020", perks: { tradeCost: 0, battleXp: 0.5,  stickers: ["basic", "lands", "legend"], giftBonus: 2 } },
  ],
  /* points for doing things together, and how many of each one friend pair can earn a day (UTC day) */
  points:   { chat: 2, gift: 12, giftOpen: 4, trade: 30, battle: 20, battleWin: 5, together: 15 },
  dailyCap: { chat: 20, gift: 12, giftOpen: 8, trade: 60, battle: 75, battleWin: 15, together: 60 },
  maxPointsPerWrite: 60,     // RULES: one write never adds more than this
  maxPointsPerDay: 300,      // RULES: a pair never earns more than this a day (both players together)
  pointsEverySeconds: 12,    // points are sent in batches at most this often (RULES: 10 s minimum)

  chat: {
    maxLength: 300,          // RULES: characters per message
    minGapSeconds: 1.5,      // RULES (1 s): one message per this many seconds per person
    pageSize: 30,            // messages loaded at a time (scroll up for more)
    keep: 200,               // older messages beyond this many are deleted (keeps the free plan small)
    emotes: ["😀", "😂", "😍", "😮", "😢", "😡", "👍", "👋", "🎉", "🔥", "✨", "💪", "🙏", "❤️", "🌙", "🐉"],
  },
  /* stickers: drawn by js/social.js (original art). set = which friendship perk unlocks it */
  stickers: [
    { id: "hi",      set: "basic",  label: "Hi!",         face: "happy", colour: "#ffb347", prop: "wave" },
    { id: "gg",      set: "basic",  label: "GG!",         face: "grin",  colour: "#4fbf6a", prop: "star" },
    { id: "thanks",  set: "basic",  label: "Thanks!",     face: "happy", colour: "#ff8ab0", prop: "heart" },
    { id: "wow",     set: "basic",  label: "Wow!",        face: "wow",   colour: "#4fa8f0", prop: "spark" },
    { id: "sleepy",  set: "basic",  label: "Zzz",         face: "sleep", colour: "#9b7bd0", prop: "zzz" },
    { id: "trade",   set: "basic",  label: "Trade?",      face: "wink",  colour: "#ffd84a", prop: "swap" },
    { id: "battle",  set: "basic",  label: "Battle me!",  face: "fierce",colour: "#e8402a", prop: "bolt" },
    { id: "shiny",   set: "lands",  label: "SHINY!!",     face: "wow",   colour: "#ffe066", prop: "spark" },
    { id: "gloom",   set: "lands",  label: "Spooky",      face: "fang",  colour: "#5b3a8c", prop: "moon" },
    { id: "dragon",  set: "lands",  label: "Fly with me", face: "grin",  colour: "#d5672b", prop: "wing" },
    { id: "arcane",  set: "lands",  label: "Magic!",      face: "wink",  colour: "#c24fc8", prop: "wand" },
    { id: "pixel",   set: "lands",  label: "Level up!",   face: "grin",  colour: "#f0b400", prop: "block" },
    { id: "hub",     set: "lands",  label: "Stellar",     face: "happy", colour: "#2a3766", prop: "star" },
    { id: "crown",   set: "legend", label: "Champion",    face: "proud", colour: "#f0a020", prop: "crown" },
    { id: "bff",     set: "legend", label: "Best friends",face: "happy", colour: "#ff6f9a", prop: "hearts" },
    // faction stickers: open at that faction rank instead of a friendship level (js/factions-data.js, docs/FACTIONS.md)
    { id: "f_gloom",   faction: "gloom",  rank: 2, label: "Boo crew",     face: "fang",   colour: "#8fe07a", prop: "moon" },
    { id: "f_gloom2",  faction: "gloom",  rank: 5, label: "Fear us!",     face: "fierce", colour: "#6b4a9b", prop: "bolt" },
    { id: "f_arcane",  faction: "arcane", rank: 2, label: "Abraca-yes!",  face: "wink",   colour: "#b04fc8", prop: "wand" },
    { id: "f_arcane2", faction: "arcane", rank: 5, label: "Spellbound",   face: "wow",    colour: "#e2c262", prop: "spark" },
    { id: "f_dragon",  faction: "dragon", rank: 2, label: "Saddle up!",   face: "grin",   colour: "#d5672b", prop: "wing" },
    { id: "f_dragon2", faction: "dragon", rank: 5, label: "Hear us roar", face: "fierce", colour: "#7fd8ff", prop: "bolt" },
    { id: "f_pixel",   faction: "pixel",  rank: 2, label: "Ready, go!",   face: "happy",  colour: "#3ad0f6", prop: "block" },
    { id: "f_pixel2",  faction: "pixel",  rank: 5, label: "New record!",  face: "proud",  colour: "#ffd84a", prop: "star" },
    { id: "f_hub",     faction: "hub",    rank: 2, label: "To the stars", face: "happy",  colour: "#2b2f6e", prop: "star" },
    { id: "f_hub2",    faction: "hub",    rank: 5, label: "World tour",   face: "proud",  colour: "#e8c35a", prop: "spark" },
  ],

  /* nearby: opt-in. Only a coarse map square (a geohash cell) is shared, and only with mutual
     friends, for ttlMinutes. Precision 7 = squares about 150 m wide; 6 = about 1 km. */
  nearby: { precision: 7, ttlMinutes: 10, refreshMinutes: 4, adjacentCounts: true, everyMinutes: 10,   // RULES: precision 5-7, ttl at most 20
    /* friends on the map: a nearby friend (both have Nearby on, same or touching square) stands on your
       map in their outfit with their buddy, at a steady made-up spot inside THEIR square (the real spot
       is never known). Tapping them opens their friend card. */
    showOnMap: true,        // false = no friends on the map (the Nearby badge in Social still works)
    mapMax: 8,              // most friends drawn at once (closest squares first)
    mapGapMetres: 30,       // a friend is never drawn closer than this to your own explorer
    mapRefreshSeconds: 2,   // how often the list is checked (cheap; drawing is every frame)
    /* exact spot: a second, separate switch under Nearby (off every time the game starts; asks first).
       Shares a 9-letter square (about 5 m) instead of the rough one, with friends only, while the game
       is open. Each write replaces the last one (no history) and runs out after ttlMinutes.
       RULES: the database takes 9 letters for at most 5 minutes (older rules refuse it: the game
       then falls back to the rough square and says so). */
    exact: { on: true, precision: 9, ttlMinutes: 3, refreshSeconds: 30, gapMetres: 4 },
    /* tap to walk: friends see your explorer where you tapped to, not where your phone is. The two switches
       above still decide who sees it and how closely. refreshSeconds: a new spot goes out at most this often
       (at least 3; each update is one small write per friend). note: the line under the Nearby switch while
       tap to walk is on ("" = none). on: false goes back to sharing the phone's spot. */
    tap: { on: true, refreshSeconds: 10, note: "You're on tap to walk: friends see where your explorer is, not where your phone is." },
  },

  /* gifts: one free gift a day, plus gift boxes found in chests. Each friend can get one gift
     from you a day; opening one rolls the loot table (w = weight, n = [min, max]) */
  gifts: {
    freePerDay: 1, perFriendPerDay: 1, openPerDay: 20, chestChance: 0.25, maxBoxes: 30,
    loot: [
      { item: "coin_ancient", n: [3, 6], w: 40 }, { item: "coin_gilded", n: [1, 2], w: 14 }, { item: "tonic", n: [2, 3], w: 18 },
      { item: "berry", n: [1, 3], w: 12 }, { item: "stardust", n: [1, 2], w: 10 }, { item: "feather", n: [1, 1], w: 5 },
      { item: "elixir", n: [1, 1], w: 2 }, { item: "coin_relic", n: [1, 1], w: 1 },
    ],
  },

  trade: { costItem: "coin_ancient", historyKeep: 40 },   // tradeCost per level is in levels[].perks

  /* friend battles (turn-based, any distance). Everyone fights at full HP; items are off. */
  battle: {
    teamSize: 3,
    turnSeconds: 120,        // RULES (120): after this long without a move, the waiting player can claim the win
    inviteMinutes: 30,       // RULES (30): an invite can be accepted for this long
    xp: { win: 120, lose: 50 },   // XP each Uni in your battle team gets (x level perk)
    historyKeep: 40,
  },

  /* online / last seen on friend cards. Cards only store 10-minute blocks, so "online" means
     played in about the last onlineMinutes */
  onlineMinutes: 15, heartbeatMinutes: 4,
  /* finding people */
  search: { minChars: 2, results: 12 },
};

/* =====================================================================
   MYTHICALS — the rarest Unis            (guide: docs/MYTHICALS.md)
   ---------------------------------------------------------------------
   One mythical per land. Rarer than any other tier, but more common than
   a shiny; a shiny mythical is the rarest thing in the game:
     legendary  1 in ~200 park spawns       (RARITY.legendary.weight 0.5)
     mythical   1 in ~1,000 park spawns     (RARITY.mythical.weight 0.1)
     shiny      1 in 4,096 spawns           (SHINY.odds)
     shiny mythical  1 in ~4,100,000
   They only appear inside the park (never on the real-world street map:
   WORLD_MAP.outsideSpawns.noTiers), at most one at a time, and after one
   appears no other comes for MYTHIC.cooldownHours. They are much bigger
   on the map (RARITY.mythical.scale), glow, stay a while, and announce
   themselves with a banner. Very strong in battle, hard to catch.
   They never come from eggs or breeding and never evolve.

   Add a mythical: copy an entry in MYTHICALS below (new unique id; land;
   types; base stats around 100-125; a learnset with a signature move you
   add to MYTHIC_MOVES; a look; shiny colours; aura colours), then run
   python3 tools/unis/make_unis.py --only <id> to make its model.
   ===================================================================== */
RARITY.mythical = {
  label: "Mythical", weight: 0.1, catch: 0.015, flee: 0.15, run: 0.30, lvlBump: 5, xp: 6.0, colour: "#ff4fd8",
  scale: { map: 1.7, battle: 1.3, catch: 1.25 },   // model size x this in each view (any species or tier can have `scale`)
  events: false,                                    // limited-time events can't make this tier more common
};
/* how rare tiers look in the Unidex, the Unibox and on a Uni's own page (js/tier-look.js; guide: docs/MYTHICALS.md,
   "How they look in menus"; preview page: mythicals.html). Any RARITY tier can have a row.
     style   "foil": a dark, glowing card with a shimmering frame, a ring of light behind the Uni and stars
             "tint": the normal tile with a soft colour behind the Uni
     colours [main, second] of the glow. Left out: each Uni's own `aura` colours, else the tier's colour
     card    [top, bottom] colours of the card      foil     colours of the frame, first to last
     unknown glow colours while you haven't met it, so its own colours stay a surprise
     shiny   the same settings for a shiny one, a step above        motion   false: nothing moves
     mark    the little sign beside its name       plural   the word on the button at the top of the Unidex (left out: no button)
     mystery what the card of one you haven't met says ({land}: the land's name) */
const TIER_LOOK = {
  mythical: {
    style: "foil", mark: "✦", plural: "Mythicals", motion: true,
    card: ["#34195c", "#120a2a"], foil: ["#ff4fd8", "#ffb84a", "#7fd8ff", "#b48cff", "#ff4fd8"],
    unknown: ["#a99bff", "#6fd0ff"],
    mystery: "Something ancient hides in {land}...",
    shiny: { mark: "✧", card: ["#5a1f86", "#123a78"], foil: ["#fff3b0", "#ff9ad8", "#fff3b0", "#8affe0", "#9ac8ff", "#fff3b0"] },
  },
  legendary: { style: "tint", colours: ["#f0a020", "#ffd84a"] },
};
/* how mythicals behave (js/mythic.js reads these) */
const MYTHIC = {
  parkOnly: true,          // only spawn on the park map (never on the real-world street map or in World GPS modes)
  maxOnMap: 1,             // mythicals on the map at once
  cooldownHours: 2,        // after one appears, no other appears for this long (per player, saved)
  life: [900, 1200],       // seconds it stays on the map (15-20 min: long enough to walk to it, heal and come back)
  fleeGrace: 2,            // it never flees on its first this-many breakouts from a coin, then RARITY.mythical.flee applies
  staysAfterRun: true,     // run away, use a Fog Bomb or lose: it goes back to its spot, fully healed, until its time runs out
  banner: "A mythical Uni has appeared nearby!",
  bannerSeconds: 5,
  vibrate: [90, 50, 160],  // phone buzz pattern when one appears ([] = none)
};
/* signature moves (above the "big" tier on purpose: only mythicals know them) */
const MYTHIC_MOVES = {
  requiem:   { name: "Midnight Requiem", type: "shadow", power: 110, acc: 90, effect: { debuff: "atk", stages: 1 } },
  stormbreak:{ name: "Stormbreak",       type: "wind",   power: 110, acc: 90, effect: { buff: "spd", stages: 1 } },
  phoenixrune:{ name: "Phoenix Rune",    type: "arcane", power: 110, acc: 90, effect: { drain: 0.3 } },
  warpnova:  { name: "Warp Nova",        type: "pixel",  power: 110, acc: 90, effect: { buff: "atk", stages: 1 } },
  starfall:  { name: "Starfall Verdict", type: "divine", power: 110, acc: 90, effect: { debuff: "def", stages: 1 } },
};
/* look: the usual parts (see the PARTS LIST at the top) plus `mythic: true`, which
   gives majestic proportions and these extra parts (art.js + the model generator):
     top:    crescent (floating moon crown) | starcrown (star-tipped glowing crown)
     tail:   plume (three long phoenix feathers with glowing tips)
     extras: crystals (floating glowing crystals) | starmane (radiant mane) |
             storm (lightning bolts) | runes (orbiting rune tiles)
   wing: optional colour of the feathers of feather wings (else a lighter body colour)
   Every mythical also gets a glowing ring of light behind its head and a sigil on its chest.
   aura: [main, second] colours of the glow, beam and sparkles on the map and in battle */
const MYTHICALS = [
  { id: "nyxmoor", name: "Nyxmoor", land: "gloom", types: ["shadow", "earth"], rarity: "mythical",
    dex: "A stone titan that wakes when the moon is new. It guards sleeping villages, and every gargoyle on every roof bows as it passes.",
    base: { hp: 120, atk: 116, def: 104, spd: 82 },
    learnset: [[1, "shadebite"], [1, "hide"], [1, "quake"], [1, "requiem"], [40, "eclipse"]],
    look: { mythic: true, brows: "fierce", body: "square", ears: "bat", horns: null, wings: "bat", tail: "dragon", top: "crescent", pattern: null, mouth: "fang", eyes: "glow",
      extras: ["claws", "crystals", "gem"], body_c: "#5a5674", belly: "#a39dc4", accent: "#8a5cff", eye: "#d8b8ff", extra: "#c9a8ff" },
    shiny: { body_c: "#d8d2c4", belly: "#f6f0e2", accent: "#ff5a7a", eye: "#ffd0dc", extra: "#ffb0c4" },
    aura: ["#b48cff", "#e8dcff"] },
  { id: "tempestrix", name: "Tempestrix", land: "dragon", types: ["wind", "water"], rarity: "mythical",
    dex: "The oldest dragon of the isle. It sleeps inside thunderclouds, and the Viking sailors say every storm is just it turning over in bed.",
    base: { hp: 120, atk: 122, def: 104, spd: 108 },
    learnset: [[1, "tidecrash"], [1, "skydive"], [1, "maelstrom"], [1, "stormbreak"], [40, "skysplit"]],
    look: { mythic: true, brows: "fierce", body: "egg", horns: "dragon", wings: "dragon", tail: "dragon", top: "cloud", pattern: "scales", mouth: "fang", eyes: "glow",
      extras: ["claws", "storm", "dorsal"], body_c: "#3f6fb0", belly: "#cfe6ff", accent: "#ffd84a", eye: "#9af2ff", extra: "#ffe680" },
    shiny: { body_c: "#3a3a46", belly: "#ffb8a8", accent: "#ff6a3a", eye: "#ffd0a0", extra: "#ff9a5a" },
    aura: ["#7fd8ff", "#ffe680"] },
  { id: "pyrelume", name: "Pyrelume", land: "arcane", types: ["arcane", "fire"], rarity: "mythical",
    dex: "A phoenix written into the oldest spellbook. Each time it is reborn from its ashes, a new rune appears on its feathers.",
    base: { hp: 110, atk: 122, def: 96, spd: 114 },
    learnset: [[1, "hexray"], [1, "mirrorcharm"], [1, "inferno"], [1, "phoenixrune"], [40, "astralrift"]],
    look: { mythic: true, brows: "soft", body: "round", wings: "feather", tail: "plume", top: "crest", pattern: "stars", mouth: "beak", eyes: "star",
      extras: ["runes", "gem", "claws"], body_c: "#b44fd8", belly: "#ffe0b0", accent: "#ff9a3a", eye: "#3a1a6a", extra: "#7fe8ff" },
    shiny: { body_c: "#3fb8a8", belly: "#f2fff0", accent: "#ffd24a", eye: "#1a3a4a", extra: "#ff8ad8" },
    aura: ["#e08aff", "#ffb050"] },
  { id: "bitnova", name: "Bitnova", land: "pixel", types: ["pixel", "divine"], rarity: "mythical",
    dex: "A spirit from a game world beyond the stars. It hops from planet to planet, and every time it lands somewhere a new high score appears.",
    base: { hp: 108, atk: 118, def: 98, spd: 124 },
    learnset: [[1, "combojump"], [1, "powerup"], [1, "sunflare"], [1, "warpnova"], [40, "gameover"]],
    look: { mythic: true, body: "round", ears: "long", wings: null, tail: "bolt", top: "starcrown", pattern: "stars", mouth: "grin", eyes: "star",
      extras: ["runes", "crystals"], body_c: "#6a7cff", belly: "#fff4c8", accent: "#ff5ab4", eye: "#1e1a4a", extra: "#ffe14a" },
    shiny: { body_c: "#ff8ac8", belly: "#fff4fa", accent: "#5a7aff", eye: "#3a1a4a", extra: "#7fffd4" },
    aura: ["#ffe14a", "#ff8ad0"] },
  { id: "astraeon", name: "Astraeon", land: "hub", types: ["divine", "arcane"], rarity: "mythical",
    dex: "The guardian who pinned the first stars to the sky. Its mane holds every constellation, and it still checks on them every night.",
    base: { hp: 116, atk: 114, def: 102, spd: 96 },
    learnset: [[1, "verdict"], [1, "mirrorcharm"], [1, "runestorm"], [1, "starfall"], [40, "judgement"]],
    look: { mythic: true, brows: "soft", body: "round", ears: "cat", wings: "feather", tail: "fox", top: "halo", pattern: "stars", mouth: "cat", eyes: "glow",
      extras: ["starmane", "crystals", "claws"], body_c: "#2f3f8a", belly: "#e2e8ff", accent: "#ffd24a", eye: "#ffe680", extra: "#9ad8ff", wing: "#f4f2ff" },
    shiny: { body_c: "#f2ead8", belly: "#ffffff", accent: "#ff7a5a", eye: "#ffb08a", extra: "#ffc8e8", wing: "#fff2d8" },
    aura: ["#ffd24a", "#9ad8ff"] },
];
/* registers the mythicals (no need to edit) */
(() => {
  for (const [id, m] of Object.entries(MYTHIC_MOVES)) if (!MOVES[id]) MOVES[id] = m;
  for (const sp of MYTHICALS) {
    sp.rarity = "mythical"; delete sp.evo; sp.noBreed = true;     // no eggs, no breeding, no evolutions
    sp.learnset = sp.learnset.filter(([, m]) => MOVES[m]);
    if (!ALL_UNIS.some((u) => u.id === sp.id)) ALL_UNIS.push(sp);   // known everywhere (SPECIES), but not in UNIS (eggs, land dex goals and normal spawns use UNIS)
  }
})();

/* =====================================================================
   LAND LEADERS — one boss trainer per land (js/leaders.js; guide:
   docs/DESIGNER-GUIDE.md, "Land leaders")
   =====================================================================
   Each leader floats above an iconic landmark of their land (landmark: an
   id from LANDMARK_MODELS). Tap them when you're close to see their team
   and challenge them. Solo fights: a win counts for you only.
   - First win: their badge (once). Every win: a chance at their exclusive
     Uni, with Summit Coins to catch it.
   - Every fight (win or lose): a chance at one of their outfit pieces.
   - The final leader (final: true) opens once you hold every other badge.
   To add a leader: add an entry to list (and its exclusive Uni to
   LEADER_UNIS and its outfit pieces to OUTFITS.items with unlock: { leader: id }).
   Team: base Uni ids; each one battles in the highest form its level allows. */
const LEADERS = {
  teamLevel: { over: 3, min: 12, max: 65 },   // land leaders: your best Uni's level + over, kept between min and max
  finalLevel: 100,          // the final leader's team is always this level (the max)
  exclusiveLevel: -6,     // each leader's own exclusive Uni (last on their team) fights this many levels below the team level, since it is much stronger than the rest. A leader can set their own exclusiveLevel.
  hover: 16,                // how high the leaders float above their landmark (3D units are map units / 10)
  reach: 120,               // how close you must be to challenge one (map units; 2 = 1 metre)
  exclusiveFirstWin: 1,     // chance their exclusive Uni appears after your first win (1 = always)
  exclusiveRematch: 0.25,   // ... after any later win
  summitCoins: 3,           // tries you get to catch it (Summit Coins, only for that catch)
  pieceOnWin: 0.5,          // chance of one of their outfit pieces after a win (each piece once)
  pieceOnLoss: 0.2,         // ... after a loss
  xpMult: 1.5,              // XP from their Unis compared to wild ones
  winCoins: [["coin_ancient", 3, 6], ["coin_gilded", 1, 2]],   // items after every win: [item, min, max]
  smartMoves: 0.7,          // how often their Unis pick their strongest move (the rest is random)
  fightSignalSeconds: 90,   // other players see effects at a leader for this long after a fight move
  list: [
    // Count Dracula, from Bram Stoker's novel (1897, public domain): the old Transylvanian nobleman who
    // commands wolves, bats and mist. id stays "vesper" (the first leader here) so saved badges carry over.
    { id: "vesper", land: "gloom", name: "Count Dracula", title: "Leader of the Dark Universe", landmark: "gloom_manor",
      colour: "#9b2a3a", team: ["vamplet", "wolfmoor", "grimlord", "nocturna"], exclusive: "nocturna",
      badge: { name: "Crescent Badge", colour: "#b48cff" },
      look: { skin: "#eee4dc", hairColour: "#e8e4dc", hair: "hair_short", hat: "vesper_tiara", top: "vesper_coat", bottoms: "bottoms_trousers", shoes: "shoes_boots", back: "vesper_cape", neck: "neck_amulet" },
      intro: "Welcome to my house! Enter freely and of your own will, and let us see what your Unis are made of.",
      winLine: "You have a will of iron, young one. The Crescent Badge is yours. Go now, before the wolves wake.",
      loseLine: "Listen to them, the children of the night. They sing for my victory. Return when the sun has made you stronger." },
    // King Brows: a kind old sea turtle king (an original character). His stone shell and colours are
    // set in "figure" (see js/leader-figures.js). id stays "brickhart" so saved badges carry over.
    { id: "brickhart", land: "pixel", name: "King Brows", title: "King of Super Nintendo World", landmark: "pixel_castle",
      colour: "#4ab88a", team: ["tilebug", "cartrikin", "turbolt", "megabyte"], exclusive: "megabyte",
      badge: { name: "Golden Shell Badge", colour: "#ffcc3a" },
      figure: { kind: "turtle", skin: "#7fc4a8", shell: "#4a4640", cracks: "#ffcc3a", moss: "#6f8f3c", brows: "#ffffff", crown: "#ffd24a", cape: "#5a3a8a" },
      look: { skin: "#f1c29a", hairColour: "#e8e4dc", hair: "hair_short", hat: "brick_cap", top: "brick_jacket", bottoms: "bottoms_trousers", shoes: "brick_sneakers" },
      intro: "Oh ho! A visitor! Welcome, welcome. Shall we have a friendly battle? Do your very best, and so will I!",
      winLine: "Wonderful, simply wonderful! The Golden Shell Badge is yours. My whole kingdom will hear about this.",
      loseLine: "Oh, don't be sad, that was a lovely battle! Have a rest and come back any time. My door is always open." },
    { id: "sigrun", land: "dragon", name: "Jarl Sigrun Stormborn", title: "Leader of the Isle of Berk", landmark: "berk_hall",
      colour: "#3d8ef0", team: ["stormtalon", "tidewyrm", "skyking", "skaldrake"], exclusive: "skaldrake",
      badge: { name: "Longship Badge", colour: "#c98a4a" },
      look: { skin: "#ffe0c8", hairColour: "#e8c070", hair: "hair_braids", hat: "sigrun_helm", top: "sigrun_tunic", bottoms: "bottoms_furpants", shoes: "shoes_furboots", back: "sigrun_shield", neck: "neck_furcollar" },
      intro: "The dragons sing of storms today. Let's see if you can ride one!",
      winLine: "Skål! You fight like a true Viking. Take the Longship Badge.",
      loseLine: "The sea has no mercy, and neither do I. Come back stronger." },
    { id: "odile", land: "arcane", name: "Archmage Odile", title: "Leader of the Wizarding World", landmark: "arcane_ministry",
      colour: "#5a2f6e", team: ["crystowl", "thunderowl", "sphynxa", "grimoireth"], exclusive: "grimoireth", exclusiveLevel: -10,
      badge: { name: "Rune Badge", colour: "#e2c262" },
      look: { skin: "#ffd9bd", hairColour: "#e8e4dc", hair: "hair_bun", hat: "odile_hat", face: "face_monocle", top: "odile_robe", bottoms: "bottoms_skirt", shoes: "shoes_pointy", back: "odile_cape" },
      intro: "Every duel is a spell with two casters. Let us write ours.",
      winLine: "Magnifique! The Rune Badge has chosen you.",
      loseLine: "Your spell fizzled, I'm afraid. Practise, and return." },
    // Commodore Comet: a star pirate octopus with a cutlass in every arm (an original character).
    // Colours in "figure" (js/leader-figures.js). id stays "astra" so saved badges carry over.
    { id: "astra", land: "hub", name: "Commodore Comet", title: "Champion of Celestial Park", landmark: "hub_chronos", final: true,
      colour: "#3e45a8", team: ["valkyrlet", "sekhmara", "jormy", "quetzi", "olympa", "solarion"], exclusive: "solarion",
      badge: { name: "Constellation Badge", colour: "#9ad8ff" },
      figure: { kind: "octopus", body: "#3e45a8", spots: "#ffe680", hat: "#1e1a2a", hatTrim: "#ffd24a", blade: "#e8eef6" },
      look: { skin: "#c68a5c", hairColour: "#1e1a2a", hair: "hair_short", hat: "astra_halo", face: "face_eyepatch", top: "astra_toga", bottoms: "bottoms_trousers", shoes: "shoes_boots", back: "astra_wings" },
      intro: "Ahoy, star sailor! Four badges in yer hold, eh? Then draw yer Unis, and we'll see who rules these skies!",
      winLine: "Shiver me stars! Ye out-sailed the Commodore. You are a Champion of Celestial Park!",
      loseLine: "Har! My comet's tail swept ye clean. Patch yer sails and come back, champion-to-be." },
  ],
};

/* the leaders' exclusive Unis: only caught after beating their leader (never in the wild, eggs or breeding) */
const LEADER_UNIS = [
  { id: "nocturna", name: "Nocturna", land: "gloom", types: ["shadow", "divine"], rarity: "legendary", leader: "vesper",
    dex: "Count Dracula's oldest companion. It wraps itself in the night sky, and the stars you see through its wings are not the ones above.",
    base: { hp: 104, atk: 112, def: 92, spd: 112 },
    learnset: [[1, "shadebite"], [1, "dreadpulse"], [1, "verdict"], [1, "eclipse"], [40, "requiem"]],
    look: { mythic: true, brows: "fierce", body: "round", ears: "bat", wings: "bat", tail: "plume", top: "crescent", pattern: "stars", mouth: "fang", eyes: "glow",
      extras: ["gem", "claws"], body_c: "#2a2240", belly: "#c8b8ff", accent: "#b48cff", eye: "#ffd0ff", extra: "#e8dcff" },
    shiny: { body_c: "#f0e8ff", belly: "#ffffff", accent: "#ff6aa0", eye: "#ff2a6a", extra: "#ffd0e0" } },
  { id: "megabyte", name: "Megabyte", land: "pixel", types: ["pixel", "fire"], rarity: "legendary", leader: "brickhart",
    dex: "King Brows found it humming inside an old arcade cabinet in his castle and gave it a home. When it gets excited, its edges turn into little glowing squares.",
    base: { hp: 100, atk: 118, def: 98, spd: 106 },
    learnset: [[1, "megaglitch"], [1, "inferno"], [1, "rockslam"], [1, "gameover"], [40, "warpnova"]],
    look: { mythic: true, brows: "fierce", body: "square", ears: "cat", tail: "dragon", top: "crest", pattern: null, mouth: "fang", eyes: "star",
      extras: ["crystals", "claws"], body_c: "#e8402a", belly: "#ffe0a0", accent: "#ffd84a", eye: "#1e1a24", extra: "#5ad0ff" },
    shiny: { body_c: "#3a3a46", belly: "#9af2ff", accent: "#5aff9a", eye: "#ffffff", extra: "#ff5ad0" } },
  { id: "skaldrake", name: "Skaldrake", land: "dragon", types: ["wind", "earth"], rarity: "legendary", leader: "sigrun",
    dex: "Sigrun found it as an egg inside a thundercloud. It sings sagas as it flies, and Vikings set their oars to its rhythm.",
    base: { hp: 112, atk: 116, def: 104, spd: 96 },
    learnset: [[1, "skydive"], [1, "rockslam"], [1, "cyclone"], [1, "tectonic"], [40, "stormbreak"]],
    look: { mythic: true, brows: "fierce", body: "egg", horns: "dragon", wings: "dragon", tail: "dragon", top: "cloud", pattern: "scales", mouth: "fang", eyes: "glow",
      extras: ["storm", "dorsal", "claws"], body_c: "#5a7088", belly: "#e8dcc4", accent: "#c98a4a", eye: "#9af2ff", extra: "#ffe680" },
    shiny: { body_c: "#c8a040", belly: "#fff0c8", accent: "#8a2a2a", eye: "#ffd0a0", extra: "#ff9a5a" } },
  { id: "grimoireth", name: "Grimoireth", land: "arcane", types: ["arcane", "shadow"], rarity: "legendary", leader: "odile",
    dex: "A spellbook that grew feathers. Odile says it once rewrote a whole library overnight because it disliked the endings.",
    base: { hp: 100, atk: 120, def: 96, spd: 106 },
    learnset: [[1, "hexray"], [1, "mirrorcharm"], [1, "runestorm"], [1, "dreadpulse"], [40, "astralrift"]],
    look: { mythic: true, brows: "soft", body: "round", wings: "feather", tail: "plume", top: "crest", pattern: "stars", mouth: "beak", eyes: "star",
      extras: ["runes", "gem"], body_c: "#3a2f6e", belly: "#f4ecd8", accent: "#e2c262", eye: "#7fe8ff", extra: "#b48cff" },
    shiny: { body_c: "#e8e0c8", belly: "#ffffff", accent: "#5a2f6e", eye: "#ff6a3a", extra: "#3a9a6a" } },
  { id: "solarion", name: "Solarion", land: "hub", types: ["divine", "fire"], rarity: "legendary", leader: "astra",
    dex: "Commodore Comet's first mate, born the night two stars collided over the park. Its mane is hot enough to light the carousel.",
    base: { hp: 116, atk: 122, def: 104, spd: 110 },
    learnset: [[1, "verdict"], [1, "inferno"], [1, "sunflare"], [1, "supernova"], [40, "starfall"]],
    look: { mythic: true, brows: "fierce", body: "round", ears: "cat", wings: "feather", tail: "fox", top: "halo", pattern: "stars", mouth: "cat", eyes: "glow",
      extras: ["starmane", "crystals", "claws"], body_c: "#ffb84a", belly: "#fff4d8", accent: "#ff6a3a", eye: "#3a1a6a", extra: "#9ad8ff", wing: "#fff2d8" },
    shiny: { body_c: "#2f3f8a", belly: "#e2e8ff", accent: "#9ad8ff", eye: "#ffe680", extra: "#ffd24a", wing: "#e2e8ff" } },
];
/* registers the leaders' Unis (no need to edit) */
(() => {
  for (const sp of LEADER_UNIS) {
    delete sp.evo; sp.noBreed = true; sp.exclusive = true; sp.catch = sp.catch ?? 0.2;
    sp.learnset = sp.learnset.filter(([, m]) => MOVES[m]);
    if (!ALL_UNIS.some((u) => u.id === sp.id)) ALL_UNIS.push(sp);   // known everywhere (SPECIES), never in UNIS (spawns, eggs)
  }
})();

/* =====================================================================
   RITUAL BOSSES — multiplayer boss fights at ritual platforms
   (js/raids.js; guide: docs/DESIGNER-GUIDE.md, "Ritual bosses")
   =====================================================================
   One stone platform in each land. Now and then a boss rises over a
   platform for a while. Players nearby join its group, and everyone
   fights the same boss: each player battles it with their own team, and
   every hit takes HP off one shared health bar. Beat it before it leaves
   and everyone who did damage gets rewards and 5 Summit Coins to catch
   the boss's exclusive Uni.
   When a boss appears is worked out from the clock (like the shared
   world), so every phone agrees without a server. The shared health is
   kept in the database: each player writes only their own damage
   (raids/{raid}/p/{uid}), and the boss's HP left is the total minus
   everyone's damage, so many phones can hit at once and someone dropping
   out changes nothing. Without the database (offline, or rules not
   published yet) you fight the boss on your own.                     */
const RAIDS = {
  everyMinutes: 30,       // each platform rolls a boss every this many minutes...
  chance: 0.6,            // ...with this chance...
  activeMinutes: 15,      // ...and the boss stays this long (if nobody beats it, it leaves)
  // all-day boss days: between from and to (with the time zone), every platform always has a boss,
  // a fresh one every everyMinutes, for everyone at once. Add a line for another day; old lines do nothing.
  allDay: [
    { from: "2026-12-23T00:00:00-05:00", to: "2026-12-24T00:00:00-05:00", everyMinutes: 12 },   // Dec 23 (Eastern), on Jaden's ask
  ],
  reach: 140,             // how close you must be to join (map units; 2 = 1 metre)
  hover: 9,               // how high the boss floats over its platform (3D units)
  level: { over: 5, min: 10, max: 80 },   // boss level: the best level in the group + over, between min and max
  hpShare: { base: 3, perPlayer: 1.5 },   // boss HP = its normal max HP (at your level) x (base + perPlayer x (players - 1))
  bossDamage: 0.6,        // the boss's hits on your Unis are this share of a normal hit (it fights everyone at once)
  maxGroup: 20,           // at most this many players in one group
  catchTries: 5,          // Summit Coins to catch the boss's exclusive Uni after a win
  confirmSeconds: 25,     // after the last hit, wait up to this long for all your hits to be saved for the group before the win counts
  xp: 400,                // XP for your lead Uni after a win (team shares as usual), + 8 per boss level
  items: [["coin_gilded", 2, 4], ["coin_relic", 0, 1], ["tonic", 1, 3], ["stardust", 1, 2]],   // [item, min, max] after a win
  pieceChance: 0.35,      // chance of a ritual outfit piece after a win (each piece once)
  platforms: [            // at: a spot on the park map; boss: the platform's boss Uni (RAID_UNIS)
    { id: "rit_gloom",  land: "gloom",  name: "Moonlit altar",     at: [640, 640],   boss: "wraithmaw" },
    { id: "rit_pixel",  land: "pixel",  name: "Glitch pedestal",   at: [560, 1180],  boss: "voidbyte" },
    { id: "rit_dragon", land: "dragon", name: "Storm stones",      at: [1400, 1240], boss: "tempestor" },
    { id: "rit_arcane", land: "arcane", name: "Rune circle",       at: [1480, 520],  boss: "hexarch" },
    { id: "rit_hub",    land: "hub",    name: "Star altar",        at: [880, 1120],  boss: "cosmagon" },
  ],
};

/* the ritual bosses' Unis: only caught after beating that boss (never in the wild, eggs or breeding) */
const RAID_UNIS = [
  { id: "wraithmaw", name: "Wraithmaw", land: "gloom", types: ["shadow", "beast"], rarity: "legendary", raid: true,
    dex: "Summoned when the altar's candles burn green. It eats moonlight, and the moon is a little thinner every time it appears.",
    base: { hp: 120, atk: 118, def: 96, spd: 92 },
    learnset: [[1, "shadebite"], [1, "fangfrenzy"], [1, "dreadpulse"], [1, "rampage"], [40, "requiem"]],
    look: { mythic: true, brows: "fierce", body: "egg", ears: "bat", horns: "dragon", tail: "dragon", top: "crescent", pattern: null, mouth: "fang", eyes: "glow",
      extras: ["claws", "crystals"], body_c: "#1e2a1e", belly: "#7af0a0", accent: "#3aff8a", eye: "#c8ffd8", extra: "#9affc0" },
    shiny: { body_c: "#3a1e2a", belly: "#ff9ad0", accent: "#ff3a8a", eye: "#ffd0e8", extra: "#ffa0d0" } },
  { id: "voidbyte", name: "Voidbyte", land: "pixel", types: ["pixel", "shadow"], rarity: "legendary", raid: true,
    dex: "A glitch that escaped the end of a level. Where it walks, the ground turns into checkerboard for a second.",
    base: { hp: 112, atk: 120, def: 100, spd: 104 },
    learnset: [[1, "megaglitch"], [1, "dreadpulse"], [1, "rockslam"], [1, "gameover"], [40, "warpnova"]],
    look: { mythic: true, brows: "fierce", body: "square", ears: "cat", tail: "dragon", top: "crest", pattern: null, mouth: "fang", eyes: "star",
      extras: ["crystals", "gem"], body_c: "#1a1430", belly: "#5ad0ff", accent: "#ff5ad0", eye: "#ffffff", extra: "#5aff9a" },
    shiny: { body_c: "#f4f0e8", belly: "#ff9a3a", accent: "#3a6aff", eye: "#1e1a24", extra: "#ffd84a" } },
  { id: "tempestor", name: "Tempestor", land: "dragon", types: ["wind", "water"], rarity: "legendary", raid: true,
    dex: "The storm the Vikings fear most has a face. When the standing stones hum, it is already overhead.",
    base: { hp: 124, atk: 116, def: 100, spd: 98 },
    learnset: [[1, "skydive"], [1, "tidecrash"], [1, "cyclone"], [1, "tsunami"], [40, "stormbreak"]],
    look: { mythic: true, brows: "fierce", body: "egg", horns: "dragon", wings: "dragon", tail: "dragon", top: "cloud", pattern: "scales", mouth: "fang", eyes: "glow",
      extras: ["storm", "dorsal", "claws"], body_c: "#2a3a5a", belly: "#c8e8ff", accent: "#7fd8ff", eye: "#ffffff", extra: "#ffe680" },
    shiny: { body_c: "#5a2a2a", belly: "#ffd0a0", accent: "#ff6a3a", eye: "#ffe0c0", extra: "#ffb04a" } },
  { id: "hexarch", name: "Hexarch", land: "arcane", types: ["arcane", "fire"], rarity: "legendary", raid: true,
    dex: "A spell that learned to cast itself. Every rune it draws in the air lingers for a full minute.",
    base: { hp: 112, atk: 124, def: 96, spd: 108 },
    learnset: [[1, "hexray"], [1, "inferno"], [1, "runestorm"], [1, "supernova"], [40, "astralrift"]],
    look: { mythic: true, brows: "soft", body: "round", wings: "feather", tail: "plume", top: "crest", pattern: "stars", mouth: "beak", eyes: "star",
      extras: ["runes", "gem", "claws"], body_c: "#5a1e3a", belly: "#ffe0b0", accent: "#ff7a3a", eye: "#7fe8ff", extra: "#e2c262" },
    shiny: { body_c: "#1e3a5a", belly: "#e8f4ff", accent: "#7fffd0", eye: "#ff7a3a", extra: "#c8a0ff" } },
  { id: "cosmagon", name: "Cosmagon", land: "hub", types: ["divine", "earth"], rarity: "legendary", raid: true,
    dex: "When the star altar opens, a piece of the night sky climbs out. The park's clocks all stop until it leaves.",
    base: { hp: 128, atk: 118, def: 108, spd: 90 },
    learnset: [[1, "verdict"], [1, "rockslam"], [1, "sunflare"], [1, "tectonic"], [40, "starfall"]],
    look: { mythic: true, brows: "fierce", body: "round", ears: "cat", wings: "feather", tail: "fox", top: "halo", pattern: "stars", mouth: "cat", eyes: "glow",
      extras: ["starmane", "crystals"], body_c: "#1e1a4a", belly: "#e2e8ff", accent: "#ffd24a", eye: "#ffe680", extra: "#9ad8ff", wing: "#d8e0ff" },
    shiny: { body_c: "#4a3a1e", belly: "#fff4d8", accent: "#ff7ad0", eye: "#ffd0f0", extra: "#ffb0e0", wing: "#fff0d8" } },
];
/* registers the ritual bosses' Unis (no need to edit) */
(() => {
  for (const sp of RAID_UNIS) {
    delete sp.evo; sp.noBreed = true; sp.exclusive = true; sp.catch = sp.catch ?? 0.2;
    sp.learnset = sp.learnset.filter(([, m]) => MOVES[m]);
    if (!ALL_UNIS.some((u) => u.id === sp.id)) ALL_UNIS.push(sp);
  }
})();

/* ---------- UNIDEX: every form of every Uni, in order (js/unidex.js, docs/UNIDEX.md) ---------- */
const UNIDEX = {
  /* the sets of Unis, in the order the Unidex shows them. id: a short word, never shown. title: what players read.
     unis: the base ids of the Unis in the set (their evolutions and first form come along, Mythicals, leader and boss
     Unis can be listed too). The one set WITHOUT a unis list holds every Uni that no other set lists.
     How to add a set: docs/UNIDEX.md. Holiday Unis are in no set; they have their own Seasonal section. */
  sets: [
    { id: "series1", title: "Epic Universe Series 1" },
  ],
  numbers: true,             // show each form's number
  unknown: "???",            // the name of a form you haven't met
  seasonal: "Seasonal Unis",  // the heading above the holiday Unis (here and in the Unibox's Set sort)
};

/* =====================================================================
   UNIBOX — the list of every Uni you own, each Uni's stats page,
   Uni Power and battle turn order (js/unibox.js; guide: docs/UNIBOX.md)
   ===================================================================== */
const UNIBOX = {
  /* ---------- Uni Power: one number for "how strong is this Uni?" ----------
     Power = scale
             x (HP x Defence) ^ bulk                        how long it lasts
             x (Attack x (2 x level / 5 + 2) x bestMove) ^ offence   how hard it hits
             x Agility ^ agility                            going first
             x rarity[tier]
     bestMove = its strongest damaging move: power x accuracy/100, x stab if the
                move matches one of its types (no damaging move counts as minMove).
     HP, Attack, Defence and Agility are its stats at its level (the stats page),
     so level, species, evolution and rarity all count through them.
     Calibrated with tools/balance-sim.mjs (section 9, "Uni Power check"): in
     ~11,000 simulated 1-on-1 fights (every species, form and mythical) the Uni
     with the higher Power won 82% of the time (89% when levels are far apart,
     74% at the same level, where type matchups decide the rest). Same Power = 50/50, 1.4x the Power = about 80%
     wins, 2x = about 95%. Rarity is already in the base stats, and the fit found
     no extra edge for rarer tiers, so every rarity is 1 (raise one to make that
     tier read stronger than its stats say; a tier missing here counts as 1).
     Mythicals need no bonus: their big base stats already put a Lv 50 one
     around 4,400 (a Lv 50 final-form common is around 1,500-2,000).
     If you change these, run the simulator and check the accuracy line.  */
  power: {
    scale: 0.1,          // only changes the size of the numbers (a starter: Lv 5 ~ 40, Lv 50 ~ 1,500; a final legend at Lv 100 ~ 14,000)
    bulk: 0.5,
    offence: 0.4,
    agility: 0.15,
    stab: 1.25,          // same as the battle's same-type bonus
    minMove: 20,
    rarity: { common: 1, uncommon: 1, rare: 1, epic: 1, legendary: 1, mythical: 1 },
  },

  /* ---------- turn order (wild battles and friend battles use the same rule) ----------
     1. a move with a higher effect.priority goes first (Quick Pounce has 1);
        switching Unis and using an item always go before any move
     2. otherwise the higher Agility goes first (Agility x its stage change from
        moves like Tailwind or Root Shriek)
     3. a tie is a coin flip (in friend battles the flip comes from the battle's
        shared seed, so both phones agree)
     It is checked every turn, so a Uni sent in after a faint or a switch uses its
     own Agility straight away.
     announceOrder : say who is faster when a battle starts and when a new Uni comes in
     showFirst     : mark the side that will move first in the battle info boxes  */
  turnOrder: { announceOrder: true, showFirst: true },

  /* ---------- the Unibox list ----------
     pageSize     : Unis drawn at a time (more load as you scroll; keeps big boxes fast)
     longPressMs  : hold a Uni this long for the quick menu (team, buddy, favourite, release)
     defaultSort  : name | type | rarity | species | set | land | power | level | recent
     sorts        : the sort buttons, in order. dir: the first direction when tapped
                    ("asc" = A-Z / low first, "desc" = high first). Tap again to flip. */
  pageSize: 60,
  longPressMs: 500,
  defaultSort: "species",
  sorts: [
    { id: "species", label: "Unidex",  dir: "asc" },   // evolution lines together, first form to final form
    { id: "set",     label: "Set",     dir: "asc" },   // the sets of UNIDEX.sets under their titles, holiday Unis last; Unidex order inside
    { id: "recent",  label: "Recent",  dir: "desc" },
    { id: "power",   label: "Power",   dir: "desc" },
    { id: "level",   label: "Level",   dir: "desc" },
    { id: "name",    label: "Name",    dir: "asc" },
    { id: "type",    label: "Type",    dir: "asc" },
    { id: "rarity",  label: "Rarity",  dir: "desc" },
    { id: "land",    label: "Land",    dir: "asc" },
  ],

  /* ---------- finding a Uni (js/finder.js; guide: docs/UNIBOX.md, "Finding a Uni") ----------
     The slim search bar of the Unibox and of trading. The sort buttons are `sorts` above.
     filters   : the switches behind the filter button, in order, for each place ("box" = the Unibox, "trade" = picking a Uni to trade).
                 team = on your team, spare = not on your team, extra = you have more than one of that form,
                 fav, shiny, evo = can evolve. Types, rarities and lands follow by themselves.
     tradeSort : the first sort in trading (then the player's last choice is remembered)
     labels    : the switches' names
     words     : everything else the player reads there */
  finder: {
    filters: { box: ["team", "fav", "shiny", "evo", "extra"], trade: ["spare", "extra", "shiny", "fav"] },
    tradeSort: "species",
    labels: { team: "On my team", spare: "Not on my team", extra: "Extras", fav: "★ Favourites", shiny: "✦ Shiny", evo: "Can evolve" },
    words: {
      search: "Search", sort: "Sort", filters: "Filters", show: "Show", type: "Type", rarity: "Rarity", land: "Land", clear: "Clear",
      none: "No Unis match.", count: "{n} Unis", some: "{n} of {all}",
      get: "You get", hint: "Tap the Uni you want to trade.", offer: "Offer", send: "Trade",
      locked: "In a trade", blocked: "This Uni can't be traded right now.",      // why a Uni can't go
      // said beside the button about the Uni you picked, so nothing special goes by mistake
      team: "on your team", lead: "leads your team", buddy: "your buddy", fav: "a favourite", shiny: "shiny", last: "your only one of this form",
    },
  },

  /* ---------- changing your team (js/team.js; guide: docs/UNIBOX.md, "Your team") ----------
     The team strip at the top of the Unibox, Swap on the Team page, and "Swap into team" on a Uni's page.
     undoSeconds : how long Undo stays after a change
     words       : everything the player reads there. {name} is the Uni you tapped, {out} the one it replaces.
     (The team's size is TUNING.partySize.) */
  team: {
    undoSeconds: 60,
    words: {
      hint: "Tap a team Uni to swap it.",                         // above the list, when nothing is picked
      pick: "Tap who takes {name}'s place.",               // a team Uni is picked ({name})
      pickEmpty: "Tap a Uni to add it to your team.",             // an empty place is picked
      add: "Add to team", swapIn: "Swap into team", swap: "Swap", stats: "Stats", out: "Take out", cancel: "Cancel", undo: "Undo",
      addSlot: "Add a Uni", lead: "Lead",
      whoLeaves: "Who makes room for {name}?",                    // full team, from a Uni's page or its hold menu
      swapped: "{name} is in for {out}.", moved: "{name} and {out} traded places.", added: "{name} joined your team.",
      removed: "{name} left the team.", leads: "{name} leads the team now.", undone: "Your team is back as it was.",
      busy: "Finish your battle first.",
    },
  },

  /* ---------- releasing ----------
     Releasing a Uni sends it home and gives you item x n by its rarity (a shiny
     gives shinyMultiplier times as much). Kept below what catching that tier costs
     in coins, so catching to release never pays. Favourites, your buddy, Unis in a
     trade and your last Uni can't be released. */
  release: {
    item: "coin_ancient",
    byRarity: { common: 1, uncommon: 1, rare: 2, epic: 3, legendary: 5, mythical: 8 },
    shinyMultiplier: 3,
  },

  /* ---------- evolution prompt after battles ----------
     After a battle you win or a catch, every Uni in your team that is ready to
     evolve gets an "X can evolve!" prompt (Evolve now / Later). It waits until the
     map is free (after the "New Uni caught!" card is closed), checked
     every 0.4 s; settleMs adds a pause first (0 = show it straight away;
     e.g. 600 gives the player a moment after closing a card).
     "Later" leaves the Evolve button on its stats page and doesn't ask again
     until it levels up. */
  evolvePrompt: { afterBattle: true, settleMs: 0 },
};

/* =====================================================================
   AUTO_BATTLE — the ⚔ button on the map (js/game.js, "auto battle").
   While it's on, your team quietly fights wild Unis near you, one at a
   time, with no battle screen. Every team Uni that is still standing gets
   the bench share of the XP (TUNING.teamXpShare of a normal win), HP
   losses are real, and a beaten Uni disappears for you only (others still
   see it). It pauses (and stays on) during your own battles, catches,
   trades, leader and boss fights, and while your team is fainted, then
   carries on by itself. Only the button turns it off, and it starts off
   each time the game opens. It only runs while the game is open and on the map. Guide: docs/DESIGNER-GUIDE.md "Auto battle".
   ===================================================================== */
const AUTO_BATTLE = {
  on: true,                 // false = no ⚔ button
  rangeMetres: 40,          // fights wild Unis within this distance of you
  secondsPerTurn: 2.5,      // a fight takes (turns x this) seconds ...
  minFightSeconds: 10,      // ... but never less than this, so it's no faster than playing by hand
  restSeconds: 6,           // pause between fights
  resumeSeconds: 0,         // after a battle, catch, trade or heal: wait this long before the next fight (0 = carry on at once; Jaden's ask Dec 23)
  maxTurns: 40,             // a fight that goes on longer ends with the wild Uni running off
  skipShiny: true,          // never fights shinies (catch those yourself)
  skipRarities: ["mythical"],   // rarities it leaves alone
  skipNew: true,            // leaves forms you haven't had yet, also of Unis you know (so new ones aren't lost)
  winCoins: true,           // the usual chance of Ancient Coins after a win (TUNING.winCoins)
  /* how a fight looks on the map: your buddy (or, without a healthy buddy in the team, your first
     healthy Uni) runs over, both leap at each other and clash mid-air with sparks in their types'
     colours, dust and damage numbers; the loser fades in a puff, then the fighter runs back.
     The numbers and the order of hits come from the real result, so the look matches it. */
  show: {
    runSpeedMetres: 9,      // how fast the fighter runs to the wild Uni (metres a second) ...
    maxRunSeconds: 1.6,     // ... but never longer than this
    maxClashes: 5,          // leaps shown per fight (long fights are grouped into this many)
    jumpHeight: 2.6,        // how high they leap (scaled by each Uni's size)
    lunge: 0.5,             // how far toward each other they leap: 0.5 = they meet in the middle, less = they stop short
    finishSeconds: 1.1,     // the loser shrinks and fades over this long
    returnSeconds: 1.2,     // the run back afterwards
    damageNumbers: true,    // little damage numbers at each clash
    hpBars: true,           // small HP bars over both while they fight
    sparks: 16,             // sparks per side at each clash (fewer with reduced motion or a slow phone)
  },
};

/* ===================== SOUND (music, Uni cries, sound effects) =====================
   Everything is made in code by js/audio.js (no sound files). Guide: docs/SOUND.md.
   Players turn sound on or off and set the volumes in Menu > Settings (kept on their phone). */
const SOUND = {
  on: true,              // false: no sound at all and no Sound section in Settings
  musicOn: true,         // false: effects and cries only
  musicVolume: 0.5,      // starting volumes for a new phone (0 to 1); players change them in Settings
  sfxVolume: 0.8,
  musicMix: 0.55,        // how loud music sits under the effects
  masterVolume: 0.9,

  /* Music themes. A theme is played by a small step sequencer.
       root: lowest note (MIDI number, 60 = middle C)   scale: the notes it uses (semitones above root)
       bpm: speed   steps: 16 per bar (4/4) or 12 (3/4, a waltz)   bars: how long before the melody repeats
       chords: one per bar, as a step of the scale (0 = home chord)
       lead / pad / bass: instrument names: bell, celesta, pluck, chip, chipbass, organ, horn, flute, pad, strings, bass, sub
       leadOctave: move the melody up (1) or down (-1)   density: how many steps have a note (0 to 1)
       bassPattern / drums: one letter per step, x = play. Drums: kick, snare, hat, tom, shaker
       seed: change it to get a different melody with the same instruments
     A land's theme plays while you walk in that land. "roam" plays outside the lands.
     battle / leader / raid say from: "land": they take the land's notes and instruments and change the rest. */
  music: {
    hub:    { name: "Celestial Park", root: 62, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 88, steps: 16, bars: 8, chords: [0, 4, 1, 4],
              lead: "bell", leadOctave: 1, leadLen: 3, leadVol: 0.5, density: 0.5, pad: "pad", padVol: 0.5, bass: "sub", bassPattern: "x.......x.......", bassLen: 6,
              drums: { kick: "x.........x.....", hat: "..x...x...x...x." }, drumVol: 0.35, seed: "stars" },
    gloom:  { name: "Dark Universe", root: 50, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 72, steps: 12, bars: 8, chords: [0, 3, 4, 0],
              lead: "organ", leadOctave: 1, leadLen: 3, leadVol: 0.45, density: 0.6, pad: "strings", padVol: 0.45, bass: "bass", bassPattern: "x...........", bassLen: 8,
              drums: { tom: "x...........", hat: "....x...x..." }, drumVol: 0.4, seed: "moonlit waltz" },
    dragon: { name: "Isle of Berk", root: 57, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 104, steps: 16, bars: 8, chords: [0, 6, 3, 0],
              lead: "flute", leadOctave: 1, leadLen: 3, leadVol: 0.5, density: 0.6, pad: "horn", padVol: 0.3, bass: "sub", bassPattern: "x.......x...x...", bassLen: 4,
              drums: { tom: "x.....x.x.......", shaker: "..x...x...x...x." }, drumVol: 0.5, seed: "sea wind" },
    arcane: { name: "Wizarding World", root: 64, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 112, steps: 12, bars: 8, chords: [0, 5, 3, 4],
              lead: "celesta", leadOctave: 1, leadLen: 2, leadVol: 0.5, density: 0.65, pad: "strings", padVol: 0.35, bass: "sub", bassPattern: "x...x...x...", bassLen: 2,
              drums: { hat: "..x...x...x." }, drumVol: 0.3, seed: "spellbook" },
    pixel:  { name: "Super Nintendo World", root: 60, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 138, steps: 16, bars: 8, chords: [0, 3, 4, 0],
              lead: "chip", leadOctave: 1, leadLen: 1, leadVol: 0.7, density: 0.75, bass: "chipbass", bassPattern: "x.x.x.x.x.x.x.x.", bassLen: 1, bassVol: 0.6,
              drums: { kick: "x.......x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, drumVol: 0.4, swing: 0.25, seed: "jump jump" },
    roam:   { name: "Out and about", root: 65, scale: [0, 2, 4, 7, 9], bpm: 84, steps: 16, bars: 8, chords: [0, 3, 1, 4],
              lead: "pluck", leadOctave: 0, leadLen: 2, leadVol: 0.45, density: 0.5, pad: "pad", padVol: 0.4, bass: "sub", bassPattern: "x.......x.......", bassLen: 6,
              drums: { shaker: "..x...x...x...x." }, drumVol: 0.4, seed: "a walk" },
    battle: { from: "land", bpm: 150, steps: 16, density: 0.85, leadLen: 1, pad: null, bass: "bass", bassPattern: "x.x.x.x.x.x.x.x.", bassLen: 1, bassVol: 0.6,
              drums: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, drumVol: 0.55, swing: 0, seed: "fight" },
    leader: { from: "land", bpm: 132, steps: 16, density: 0.8, leadLen: 2, pad: "strings", padVol: 0.4, bass: "bass", bassPattern: "x..x..x.x..x..x.", bassLen: 1,
              drums: { tom: "x..x..x.x..x..x.", snare: "....x.......x..x" }, drumVol: 0.55, swing: 0, seed: "the leader" },
    raid:   { from: "land", volume: 0.8, bpm: 160, steps: 16, density: 0.9, leadOctave: 0, leadLen: 1, pad: "strings", padVol: 0.35, bass: "bass", bassPattern: "xxx.xxx.xxx.x.x.", bassLen: 1,
              drums: { kick: "x..x..x...x..x..", snare: "....x.......x...", hat: "xxxxxxxxxxxxxxxx" }, drumVol: 0.6, swing: 0, seed: "the boss" },
  },

  /* Uni cries: each evolution line gets its own voice (pitch, syllables, shape), and later forms sound deeper.
     types: the first type of a Uni changes the voice (wave: sine, triangle, square, sawtooth;
     formant: brightness; wobble: vibrato depth; breath: a little air in the voice). */
  cries: {
    lowHz: 260, highHz: 900, stageDrop: 0.82, maxSyllables: 3, length: 0.22, volume: 0.55,
    types: {
      shadow: { wave: "sawtooth", formant: 1.6, wobble: 0.06, breath: 0.1 },
      fire:   { wave: "sawtooth", formant: 2.2, wobble: 0.03, breath: 0.15 },
      water:  { wave: "sine",     formant: 2.8, wobble: 0.08 },
      nature: { wave: "triangle", formant: 2.4, wobble: 0.03 },
      wind:   { wave: "sine",     formant: 3.2, wobble: 0.05, breath: 0.2 },
      earth:  { wave: "square",   formant: 1.4, wobble: 0.02 },
      arcane: { wave: "triangle", formant: 3.0, wobble: 0.1 },
      pixel:  { wave: "square",   formant: 2.6, wobble: 0.0 },
      divine: { wave: "sine",     formant: 3.4, wobble: 0.04 },
      beast:  { wave: "sawtooth", formant: 1.8, wobble: 0.05, breath: 0.08 },
    },
  },

  /* Sound effects. Each is a list of parts played together.
       wave: sine, triangle, square, sawtooth or noise   from / to: start and end pitch in Hz
       instr + note: play an instrument note instead (MIDI number)   at: start time (s)   dur: length (s)
       vol: 0 to 1   attack: fade-in time   filter: [type, Hz, Q] with type lowpass, highpass or bandpass */
  sfx: {
    throw:     [{ wave: "noise", filter: ["bandpass", 1200, 1.2], dur: 0.35, vol: 0.35, attack: 0.1 }, { wave: "sine", from: 500, to: 900, dur: 0.25, vol: 0.12 }],
    suck:      [{ wave: "sine", from: 300, to: 1400, dur: 0.5, vol: 0.3 }, { wave: "noise", filter: ["highpass", 3000], dur: 0.4, vol: 0.12 }],
    wobble:    [{ wave: "triangle", from: 220, to: 180, dur: 0.12, vol: 0.4 }, { at: 0.15, wave: "triangle", from: 200, to: 160, dur: 0.12, vol: 0.35 }],
    caught:    [{ instr: "bell", note: 72, dur: 0.25, vol: 0.4 }, { at: 0.1, instr: "bell", note: 76, dur: 0.25, vol: 0.4 }, { at: 0.2, instr: "bell", note: 79, dur: 0.25, vol: 0.4 }, { at: 0.32, instr: "bell", note: 84, dur: 0.6, vol: 0.45 }],
    breakFree: [{ wave: "square", from: 600, to: 150, dur: 0.3, vol: 0.2 }, { wave: "noise", filter: ["lowpass", 2000], dur: 0.25, vol: 0.3 }],
    hit:       [{ wave: "noise", filter: ["lowpass", 1800], dur: 0.15, vol: 0.5 }, { wave: "sine", from: 180, to: 60, dur: 0.15, vol: 0.5 }],
    hitSuper:  [{ wave: "noise", filter: ["bandpass", 2500, 1], dur: 0.2, vol: 0.55 }, { wave: "square", from: 400, to: 90, dur: 0.2, vol: 0.2 }, { wave: "sine", from: 200, to: 50, dur: 0.25, vol: 0.6 }],
    hitWeak:   [{ wave: "noise", filter: ["lowpass", 800], dur: 0.1, vol: 0.35 }],
    crit:      [{ instr: "bell", note: 91, dur: 0.2, vol: 0.25 }, { wave: "noise", filter: ["bandpass", 3000, 1], dur: 0.2, vol: 0.45 }, { wave: "sine", from: 220, to: 50, dur: 0.25, vol: 0.6 }],
    miss:      [{ wave: "noise", filter: ["highpass", 2500], dur: 0.25, vol: 0.2, attack: 0.08 }],
    status:    [{ wave: "sine", from: 300, to: 900, dur: 0.3, vol: 0.22 }, { at: 0.1, wave: "triangle", from: 900, to: 400, dur: 0.3, vol: 0.18 }],
    faint:     [{ wave: "sawtooth", from: 500, to: 80, dur: 0.7, vol: 0.22, filter: ["lowpass", 1500] }],
    win:       [{ instr: "chip", note: 67, dur: 0.12, vol: 0.4 }, { at: 0.12, instr: "chip", note: 72, dur: 0.12, vol: 0.4 }, { at: 0.24, instr: "chip", note: 76, dur: 0.12, vol: 0.4 }, { at: 0.36, instr: "chip", note: 79, dur: 0.5, vol: 0.45 }],
    lose:      [{ instr: "pluck", note: 64, dur: 0.3, vol: 0.4 }, { at: 0.3, instr: "pluck", note: 62, dur: 0.3, vol: 0.4 }, { at: 0.6, instr: "pluck", note: 59, dur: 0.3, vol: 0.4 }, { at: 0.9, instr: "pluck", note: 55, dur: 0.8, vol: 0.4 }],
    levelUp:   [{ instr: "chip", note: 72, dur: 0.07, vol: 0.35 }, { at: 0.07, instr: "chip", note: 76, dur: 0.07, vol: 0.35 }, { at: 0.14, instr: "chip", note: 79, dur: 0.07, vol: 0.35 }, { at: 0.21, instr: "chip", note: 84, dur: 0.3, vol: 0.4 }],
    heal:      [{ instr: "bell", note: 76, dur: 0.4, vol: 0.3 }, { at: 0.15, instr: "bell", note: 79, dur: 0.4, vol: 0.3 }, { at: 0.3, instr: "bell", note: 83, dur: 0.4, vol: 0.3 }, { at: 0.45, instr: "bell", note: 88, dur: 0.8, vol: 0.3 }],
    chest:     [{ wave: "noise", filter: ["bandpass", 800, 2], dur: 0.2, vol: 0.3 }, { at: 0.15, instr: "celesta", note: 84, dur: 0.2, vol: 0.35 }, { at: 0.25, instr: "celesta", note: 88, dur: 0.2, vol: 0.35 }, { at: 0.35, instr: "celesta", note: 91, dur: 0.5, vol: 0.35 }],
    evolve:    [{ wave: "sine", from: 200, to: 1600, dur: 1.2, vol: 0.25, attack: 0.3 }, { at: 1.1, instr: "bell", note: 79, dur: 0.8, vol: 0.35 }, { at: 1.1, instr: "bell", note: 83, dur: 0.8, vol: 0.3 }, { at: 1.1, instr: "bell", note: 86, dur: 0.8, vol: 0.3 }],
    hatch:     [{ wave: "noise", filter: ["highpass", 1500], dur: 0.08, vol: 0.4 }, { at: 0.12, wave: "noise", filter: ["highpass", 1500], dur: 0.08, vol: 0.4 }, { at: 0.3, instr: "celesta", note: 79, dur: 0.2, vol: 0.35 }, { at: 0.42, instr: "celesta", note: 84, dur: 0.5, vol: 0.35 }],
    item:      [{ instr: "chip", note: 88, dur: 0.06, vol: 0.3 }, { at: 0.06, instr: "chip", note: 93, dur: 0.15, vol: 0.3 }],
    tap:       [{ wave: "sine", from: 900, to: 1200, dur: 0.05, vol: 0.15 }],
    shutter:   [{ wave: "noise", filter: ["bandpass", 3000, 1.5], dur: 0.05, vol: 0.5 }, { at: 0.07, wave: "noise", filter: ["bandpass", 2200, 1.5], dur: 0.06, vol: 0.4 }],
  },
};

/* ===================== AMULETS (use one up, and Unis of a kind come to you for a while) =====================
   Code: js/amulets.js. Pictures: js/amulet-art.js. Guide: docs/AMULETS.md (how to add or change one).
   Check your changes with: node tools/check_amulets.mjs

   While an amulet works, extra wild Unis that fit it appear around the player, on their phone only, on top
   of the shared ones, so nobody else's world changes (the same idea as SHARED_WORLD.factionBoost). It works
   in the park and on the real map, keeps counting down while the game is closed, and survives a reload.
   The normal rules still hold for what it calls: the usual rarity odds, no Mythicals, and park-only Unis
   only in the park (PARK_EXCLUSIVE). Limited-time events don't change what an amulet calls.

   Each entry in list:
     id        never change it once players own it (their bags store it)
     name, desc   what players read. The game adds "Attracts ... for ... minutes" by itself
     attracts  which Unis come. A Uni has to fit every line you give:
                 lands: ["gloom"]           from one of these lands
                 types: ["fire", "water"]   with one of these types
                 rarities: ["rare", "epic"] of one of these rarities
               and  unis: ["vamplet"]       these Unis always come too (or only these, when it's the only line)
     minutes   how long it lasts (leave out: AMULETS.minutes)
     strength  how many Unis come: 1 = normal, 1.5 = half as many again, 0.5 = half (leave out: 1)
     land      the land it belongs to: its colours in lists, and which leader and boss can give it
     colour    the glow around the player and under the Unis it calls, and the button on the map
     art       the picture: { frame, motif, metal, gem } from the parts in js/amulet-art.js,
               or your own picture: { pic: "icons/amulets/my_amulet.png" }
     from      where players find it: { chest: { gloom: 3 }, any: 1 }
                 chest: how often that land's chests hold it, compared with the other amulets there
                 any: how often it comes up as a random amulet (quests, "amulet:any"), compared with the others
     season    optional: { from: "12-15", to: "01-03" } (month-day, every year). It can only be found then;
               one that's already in the bag can always be used                                                */
const AMULETS = {
  on: true,                 // false: no amulets anywhere (the ones in bags are kept for when it's on again)
  minutes: 30,              // how long an amulet lasts, unless it has its own `minutes`
  maxMinutes: 120,          // using the same amulet again adds its time, up to this
  notOutside: ["legendary"],   // rarities an amulet never calls outside the park (there, Legendaries come from group bosses)
  /* how the Unis appear (same meaning as SHARED_WORLD.factionBoost). With these numbers about 5 are around
     you at a time, and new ones keep coming as others leave. */
  spawn: {
    cellMetres: 50,         // squares this big; each holds at most one called Uni at a time (smaller = more)
    slotMinutes: 5,         // each square rolls again this often
    chance: 0.35,           // chance that a square has one, in the park
    realChance: 0.45,       // the same on the real map (higher, because spots in buildings and water are skipped)
    life: [0.6, 1.0],       // how long each stays, as a share of slotMinutes (3-5 minutes)
    radiusMetres: 120,      // they appear this close to you
  },
  /* where players get them, besides each amulet's own `from` */
  chestChance: 0.12,        // chance that a chest also holds an amulet (about 1 chest in 8)
  leaderChance: 0.5,        // chance of one of that land's amulets after beating a land leader
  bossChance: 0.4,          // ... after beating a group boss
  welcome: { "amulet:faction": 1 },   // every player gets this once, new or not (one of their own land's three). null: nothing
  /* In any reward list (daily quests, streaks, this welcome gift) you can write these instead of an item id:
       "amulet:any"      a random amulet          "amulet:gloom"   a random one from that land
       "amulet:faction"  one from the player's own faction's land                                              */
  show: { aura: true, underUnis: true, soonMinutes: 2 },   // glow around the player, ring under called Unis, and when the button starts to blink

  list: [
    /* ----- one per land: everything that lives there ----- */
    { id: "amu_gloom",  name: "Midnight Manor Amulet",  land: "gloom",  colour: "#9b7bd0", rarity: "epic", minutes: 45, attracts: { lands: ["gloom"] },
      art: { frame: "gothic", motif: "bat", metal: "#b9b4cf", gem: "#4a2f7a" }, from: { chest: { gloom: 3 }, any: 1 },
      desc: "Cold to the touch, even in July. The monsters of the Dark Universe take it for an invitation." },
    { id: "amu_dragon", name: "Longship Amulet",        land: "dragon", colour: "#ff8a3a", rarity: "epic", minutes: 45, attracts: { lands: ["dragon"] },
      art: { frame: "norse", motif: "longship", metal: "#c98a4a", gem: "#2b6a9a" }, from: { chest: { dragon: 3 }, any: 1 },
      desc: "Cast from an old ship's nail. Hold it to the wind and the Unis of the Isle of Berk come to look." },
    { id: "amu_arcane", name: "Open Spellbook Amulet",  land: "arcane", colour: "#e07af0", rarity: "epic", minutes: 45, attracts: { lands: ["arcane"] },
      art: { frame: "wizard", motif: "book", metal: "#e2c262", gem: "#5a2f8e" }, from: { chest: { arcane: 3 }, any: 1 },
      desc: "The tiny book inside turns its own pages. Unis of the Wizarding World lean in to read along." },
    { id: "amu_pixel",  name: "Bonus Round Amulet",     land: "pixel",  colour: "#3ad0f6", rarity: "epic", minutes: 45, attracts: { lands: ["pixel"] },
      art: { frame: "block", motif: "joystick", metal: "#f0b400", gem: "#1a6ad8" }, from: { chest: { pixel: 3 }, any: 1 },
      desc: "Press the button and somewhere a jingle plays. Unis of Super Nintendo World never miss a bonus round." },
    { id: "amu_hub",    name: "Star Atlas Amulet",      land: "hub",    colour: "#ffe07a", rarity: "epic", minutes: 45, attracts: { lands: ["hub"] },
      art: { frame: "sun", motif: "planet", metal: "#f0d27a", gem: "#1d2a6a" }, from: { chest: { hub: 3 }, any: 1 },
      desc: "A whole night sky on a chain. The gods and heroes of Celestial Park follow it home." },

    /* ----- one per type: that type from every land. Each is found in the land that suits it ----- */
    { id: "amu_shadow", name: "Raven's Eye Amulet",     land: "gloom",  colour: "#8a5ae0", rarity: "rare", attracts: { types: ["shadow"] },
      art: { frame: "gothic", motif: "eye", metal: "#8f8aa8", gem: "#2a1840" }, from: { chest: { gloom: 2 }, any: 1 },
      desc: "It only blinks when you're not looking. Shadow Unis blink back." },
    { id: "amu_beast",  name: "Moonfang Amulet",        land: "gloom",  colour: "#c9a27a", rarity: "rare", attracts: { types: ["beast"] },
      art: { frame: "gothic", motif: "paw", metal: "#c9a27a", gem: "#5a3a2a" }, from: { chest: { gloom: 2 }, any: 1 },
      desc: "Smells faintly of wet fur. One whiff and Beast Unis come bounding over." },
    { id: "amu_fire",   name: "Emberheart Amulet",      land: "dragon", colour: "#ff6a2a", rarity: "rare", attracts: { types: ["fire"] },
      art: { frame: "norse", motif: "flame", metal: "#d8a04a", gem: "#7a1f10" }, from: { chest: { dragon: 2 }, any: 1 },
      desc: "A coal that never went out. Fire Unis gather round it to get warm." },
    { id: "amu_water",  name: "Tidecaller Amulet",      land: "dragon", colour: "#3aa0ff", rarity: "rare", attracts: { types: ["water"] },
      art: { frame: "norse", motif: "wave", metal: "#a8c4d0", gem: "#0f4a8a" }, from: { chest: { dragon: 2 }, any: 1 },
      desc: "Hold it to your ear and you hear the harbour. Water Unis hear it from much farther away." },
    { id: "amu_arcana", name: "Runestar Amulet",        land: "arcane", colour: "#d86af0", rarity: "rare", attracts: { types: ["arcane"] },
      art: { frame: "wizard", motif: "runestar", metal: "#d8c0f0", gem: "#7a1f9a" }, from: { chest: { arcane: 2 }, any: 1 },
      desc: "The star turns by itself when magic is near. With this on, magic is always near." },
    { id: "amu_nature", name: "Greenwood Amulet",       land: "arcane", colour: "#5fd06a", rarity: "rare", attracts: { types: ["nature"] },
      art: { frame: "wizard", motif: "leaf", metal: "#c8b070", gem: "#1f5a34" }, from: { chest: { arcane: 2 }, any: 1 },
      desc: "The sprout inside grows a new leaf every spring. Nature Unis come to help it along." },
    { id: "amu_bits",   name: "Eight-Bit Amulet",       land: "pixel",  colour: "#ffd23a", rarity: "rare", attracts: { types: ["pixel"] },
      art: { frame: "block", motif: "pixelgem", metal: "#5a6ae0", gem: "#1e1a3a" }, from: { chest: { pixel: 2 }, any: 1 },
      desc: "Up close it's only squares. Pixel Unis think it's the most lifelike thing they've ever seen." },
    { id: "amu_earth",  name: "Bedrock Amulet",         land: "pixel",  colour: "#c08a4a", rarity: "rare", attracts: { types: ["earth"] },
      art: { frame: "block", motif: "mountain", metal: "#b08a5a", gem: "#5a4030" }, from: { chest: { pixel: 2 }, any: 1 },
      desc: "Heavier than it looks. Earth Unis feel it through the ground and come to see." },
    { id: "amu_divine", name: "Daybreak Amulet",        land: "hub",    colour: "#ffd84a", rarity: "rare", attracts: { types: ["divine"] },
      art: { frame: "sun", motif: "sunface", metal: "#ffd35a", gem: "#a85a10" }, from: { chest: { hub: 2 }, any: 1 },
      desc: "Always a little warm, as if it had just been in the sun. Divine Unis bow to it, politely." },
    { id: "amu_wind",   name: "Zephyr Amulet",          land: "hub",    colour: "#7fe0d8", rarity: "rare", attracts: { types: ["wind"] },
      art: { frame: "sun", motif: "wind", metal: "#d0e8e8", gem: "#1f6a78" }, from: { chest: { hub: 2 }, any: 1 },
      desc: "It hums when the breeze picks up. Wind Unis ride that hum all the way to you." },
  ],
};
/* amulets are items too: they live in the bag like everything else (kind "amulet") */
for (const a of AMULETS.list) ITEMS[a.id] = { name: a.name, kind: "amulet", rarity: a.rarity || "rare", icon: "amulet", colour: a.colour, art: a.art, desc: a.desc };
SOUND.sfx.amulet = [{ instr: "celesta", note: 76, dur: 0.4, vol: 0.35 }, { at: 0.12, instr: "celesta", note: 83, dur: 0.4, vol: 0.35 }, { at: 0.24, instr: "bell", note: 88, dur: 0.9, vol: 0.35 }, { wave: "sine", from: 220, to: 880, dur: 0.9, vol: 0.12, attack: 0.3 }];
SOUND.sfx.amuletEnd = [{ instr: "celesta", note: 83, dur: 0.3, vol: 0.25 }, { at: 0.15, instr: "celesta", note: 76, dur: 0.6, vol: 0.25 }];

/* ===================== DAILY QUESTS =====================
   Three quests a day, the same all day for a player, doable anywhere (inside or outside the park).
   Code: js/quests.js. Guide: docs/DAILY-QUESTS.md.
   A quest watches a counter and is done when the counter has gone up by n since the quest appeared.
   stat: the counter (the same names as outfit challenges: caught, wins, km, chests, autoBattles, evolved,
     hatched, battles, caughtType:<type>, caughtRarity:<rarity>, plus goodThrows, statusLanded,
     friendBattles, raidBattles, healed, lineStars and lineRounds from Line Mode)
   text: what the player reads ({n} is the number, {type} the type)   n: [lowest, highest]   step: for km
   types: pick one of these for {type}   easy: can be the first quest of the day   weight: how often it comes up
   reward: items the player claims when it's done (docs/REWARDS.md) (item ids from ITEMS, or "amulet:any" for a random amulet: see AMULETS)   on: false leaves it out */
const QUESTS = {
  on: true,
  perDay: 3,
  resetHour: 0,            // the hour (player's own time) when new quests arrive; 0 = midnight
  swapsPerDay: 1,          // how many unfinished quests a player can swap for another each day
  firstAlwaysEasy: true,   // the first quest is always one marked easy
  pool: [
    { id: "catch",     text: "Catch {n} Unis",                          stat: "caught",            n: [4, 7], easy: true, reward: { coin_ancient: 4, stardust: 1 } },
    { id: "catchType", text: "Catch {n} {type} Unis",                   stat: "caughtType:{type}", n: [2, 3], types: ["shadow", "fire", "water", "nature", "wind", "earth", "arcane", "pixel", "beast"], reward: { coin_gilded: 2, stardust: 1 } },
    { id: "wins",      text: "Win {n} battles",                         stat: "wins",              n: [3, 6], easy: true, reward: { tonic: 2, stardust: 1 } },
    { id: "walk",      text: "Walk {n} km",                             stat: "km",                n: [1, 2], step: 0.5, reward: { lure: 1, stardust: 2, "amulet:any": 1 } },
    { id: "chests",    text: "Open {n} chests",                         stat: "chests",            n: [2, 4], easy: true, reward: { berry: 3, coin_ancient: 2 } },
    { id: "auto",      text: "Finish {n} auto battles",                 stat: "autoBattles",       n: [5, 10], reward: { stardust: 2 } },
    { id: "throws",    text: "Make {n} Great or Excellent throws",      stat: "goodThrows",        n: [3, 5], reward: { coin_gilded: 2, berry: 2 } },
    { id: "status",    text: "Burn, poison, freeze, paralyse or put to sleep {n} Unis in battle", stat: "statusLanded", n: [2, 4], reward: { elixir: 1, stardust: 1 } },
    { id: "heal",      text: "Heal your team at a healing spot",        stat: "healed",            n: [1, 1], weight: 0.6, reward: { tonic: 2 } },
    { id: "evolve",    text: "Evolve a Uni",                            stat: "evolved",           n: [1, 1], weight: 0.5, reward: { stardust: 3 } },
    { id: "friend",    text: "Have a battle with a friend",             stat: "friendBattles",     n: [1, 1], weight: 0.5, reward: { coin_gilded: 3 } },
    { id: "photo",     text: "Take an AR photo of your Unis",            stat: "photos",            n: [1, 1], weight: 0.6, reward: { berry: 2, stardust: 1 } },
    { id: "line",      text: "Earn {n} stars in Line Mode",             stat: "lineStars",         n: [4, 7], weight: 0.8, reward: { coin_ancient: 4, berry: 1 } },   // js/line-data.js
    { id: "boss",      text: "Fight a group boss",                      stat: "raidBattles",       n: [1, 1], weight: 0.5, reward: { feather: 1, stardust: 2, "amulet:any": 1 } },
  ],
  /* the reward for finishing all three in a day, by streak day; after the last it starts again at the first */
  streak: [
    { label: "Day 1:", items: { coin_ancient: 5 } },
    { label: "Day 2:", items: { stardust: 3 } },
    { label: "Day 3:", items: { scroll_lullaby: 1, "amulet:any": 1 } },
    { label: "Day 4:", items: { coin_gilded: 4 } },
    { label: "Day 5:", items: { scroll_static: 1, stardust: 2 } },
    { label: "Day 6:", items: { incubator: 1 } },
    { label: "Day 7, a full week:", items: { coin_relic: 2, scroll_cinder: 1, ambrosia: 1, "amulet:any": 1 } },
  ],
};

/* ===================== AR PHOTO MODE =====================
   Menu > Today > AR photo, or 📷 Photo on a Uni's page. Code: js/photo.js. Guide: docs/AR-PHOTO.md. */
const PHOTO = {
  on: true,
  maxInShot: 4,          // Unis (and the explorer) in one picture
  explorer: true,        // offer "Me" to put your explorer, in your outfit, in the picture
  uniScale: 0.45,        // starting size of a Uni (times its normal size in the catch view)
  explorerScale: 0.9,
  minScale: 0.35, maxScale: 3,   // how small and big players can make them
  distance: 3.6,         // how far in front of the camera they start (metres in the scene)
  farthest: 9,           // how far away they can be dragged
  cameraHeight: 1.4, fov: 68,
  watermark: true, watermarkText: GAME.name,   // the small line in the corner with the Unis' names
  quality: 0.92,         // JPEG quality of the saved picture (0 to 1)
  shareText: "My Unis in " + GAME.name,
  // AR+ (WebXR, Chrome on Android): the phone finds the real floor and the Unis stand on it, at real size (metres)
  ar: {
    on: true,              // false: never use AR+ for photos (the normal camera with tilt sensors instead)
    autoStart: true,       // open the photo mode straight in AR+ on phones that can do it (the AR+ button switches)
    settleTime: 0.6,       // seconds the phone must see the floor steadily before the Unis appear on it
    giveUpAfter: 8,        // seconds of looking before they're stood where the floor probably is (⌖ Find floor looks again)
    guessHeight: 1.3,      // that guess: this many metres below the phone
    distance: 1.6,         // how far in front of you they appear (metres)
    spread: 0.45,          // how far apart several Unis stand (times the spots used in the normal camera)
    farthest: 6,           // how far away they can be dragged (metres)
    scale: 1,              // size in AR+ compared with the normal camera (1 = the same numbers, read as metres)
    cameraAccess: true,    // ask the phone for the AR camera picture, so the photo is taken in AR+ itself
    cameraImageUpright: false,   // set true if AR+ photos come out upside down on some phone
    settleMs: 250,         // phones that don't share the AR camera picture: wait this long for the normal camera before the shot
  },
  // normal camera (iPhone, phones without AR+): the tilt sensors keep the floor level as you tilt and turn the phone
  tilt: {
    on: true,              // false: a fixed camera, as before
    slider: true,          // show the Floor slider (how far below the phone the floor is)
    minHeight: 0.3, maxHeight: 2.2,   // the slider's range in metres; it starts at cameraHeight
  },
};

/* ===================== TUTORIAL (new players only) =====================
   A guide shows a first catch and a first battle win, with a friendly wild Uni right next to the player,
   then a few tips and a small reward. Players can skip it, and replay it from Menu > Settings.
   Players who had already caught or battled before it existed don't get it. Code: js/tutorial.js.
   Guide: docs/TUTORIAL.md. {name} is the player's name, {uni} the wild Uni's name. */
const TUTORIAL = {
  on: true,
  guide: { name: "Pip", icon: "⭐" },   // who talks (an original star sprite, not a park character)
  wildLevel: 3,          // level of the tutorial's wild Unis
  spawnMetres: 22,       // how far away they appear (inside tap reach)
  catchChance: 0.9,      // the first catch nearly always works
  reward: { coin_ancient: 10, tonic: 3, berry: 3 },   // given when the player taps Done at the end
  doneLabel: "Done",
  text: {
    welcome: "Hi {name}, I'm Pip! I'll show you how to catch and battle Unis. It takes about a minute.",
    find: "A wild {uni} is close by. Tap it on the map to start a battle.",
    findWalk: "A wild {uni} is close by. Tap it on the map to start a battle (walk closer if it says it's too far).",
    noSpot: "Walk a little way and a wild Uni will appear near you.",
    battle: "First weaken it: tap Fight and pick a move.",
    battleLow: "Its HP is low. Tap Catch to throw a coin!",
    throw: "Hold the coin, swipe up at the Uni and let go. Let go while the coloured ring is small for a better throw.",
    broke: "It broke free! Throw another coin.",
    caught: "You caught your first Uni! Now win a battle: another wild {uni} is close by. Tap it.",
    fight: "Tap Fight and use your moves until the wild Uni faints. Moves of a strong type do more damage.",
    won: "You won! Your Unis got XP and will grow stronger.",
    tips: "Heal your team at the carousel or at healing spots. Menu has daily quests and AR photos. Have fun!",
  },
};
