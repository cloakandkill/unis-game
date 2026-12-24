/* =====================================================================
   EPIC — HOLIDAY EVENTS: dates, seasonal Unis, outfits, gifts and tasks
   (the only file you need to add or change a holiday; guide: docs/HOLIDAYS.md)

   Loaded right after data.js. The code that runs it is js/holidays.js and
   js/events.js. The 3D designs of the Unis are in js/uni-shapes.js.
   ===================================================================== */

/* ---------- settings for every holiday ---------- */
const HOLIDAY_SETTINGS = {
  on: true,                          // false: no holidays at all (everything players own stays)
  timeZone: "America/New_York",      // a holiday starts and ends at midnight here (Epic's own time), at the same moment for everyone
  /* how often a wild Uni is a holiday Uni while its event runs, by the holiday Uni's rarity.
     In the park a land's own holiday Uni appears in that land. */
  parkShare:   { common: .26, uncommon: .22, rare: .16, epic: .11, legendary: .06 },
  /* outside the park all five can appear anywhere, so nobody has to travel; the land you're standing in is likelier */
  outsideShare: .2,
  outsideWeights: { common: 5, uncommon: 4, rare: 3, epic: 2, legendary: 1 },
  outsideOwnLand: 2,
  keepTiers: ["epic", "legendary"],  // a wild Uni of these tiers is never swapped for a holiday Uni, so nobody misses a rare find
  /* gifts: part of the chests on the map turn into the holiday's gift */
  giftShare: .4,                     // share of chests that are gifts
  pieceChance: .5,                   // chance that a gift also holds an outfit piece you don't have (pieces with from: "gift")
  piecePity: 2,                      // after this many gifts in a row without one, the next one has it
  sameLandPiece: 3,                  // pieces of the land the gift stood in are this many times likelier
  breedOnlyDuring: true,             // holiday Unis breed only while their event runs, so they stay special
  marker: true,                      // the little holiday badge that floats over a holiday Uni on the map
};

/* Lunar New Year moves with the moon: the first day of the year, per year. Add more years here. */
const LUNAR_NEW_YEAR = { 2027: "02-06", 2028: "01-26", 2029: "02-13", 2030: "02-03", 2031: "01-23", 2032: "02-11", 2033: "01-31", 2034: "02-19", 2035: "02-08" };

/* ---------- new outfit shapes (made by tools/blender/make_outfits.py) ---------- */
const HOLIDAY_PARTS = {
  hat_krampus: { slot: "hat", hair: "hide" }, hat_yulehelm: { slot: "hat", hair: "cap" }, hat_treehat: { slot: "hat", hair: "cap" },
  hat_santa: { slot: "hat", hair: "cap" }, hat_auroracrown: { slot: "hat", hair: "keep" },
  top_yulecoat: { slot: "top" }, top_yulesweater: { slot: "top" },
  back_giftsack: { slot: "back" }, back_yulelog: { slot: "back" }, back_snowglobe: { slot: "back" }, back_giftbox: { slot: "back" }, back_snowwings: { slot: "back" },
};

/* =====================================================================
   HOLIDAYS
   id       never change it (saves use it)
   from/to  "MM-DD", both days included. Past New Year's Eve is fine (from "12-31" to "01-05").
            Or a moving day: around: "easter" | "thanksgiving" | "lunar", with before / after days.
   chest    the gift: name, colours, rolls [min, max] and a loot table [item, weight, min, max]
   effects  anything a land event can do (docs/EVENTS.md): catch, xp, shiny, coinMult ...
   tasks    count over the whole holiday. stat: see docs/EVENTS.md, plus
            caughtHoliday (its Unis caught) · caughtLine:<uni id> · linesHoliday (how many of its five you've ever had)
            reward: items · outfit: a piece from `outfits`
   outfits  { id, name, land, slot, part, rarity, from: "gift" or "task", desc, colours }
            A piece with from: "task" must be named by a task's outfit. `land: null` = the whole holiday's.
   ===================================================================== */
const HOLIDAYS = [
  {
    id: "winter", name: "Winterlight Festival", icon: "snow", colour: "#2a7fc8", colour2: "#d8303a",
    from: "12-15", to: "12-30",
    desc: "Snow falls on all five lands and every one of them celebrates its own way. Five winter Unis are out, and gifts are waiting on the paths.",
    particles: { kind: "fall", colour: "#ffffff", count: 220, size: .6, soft: true },
    chest: { name: "Festive Gift", body: "#d8303a", trim: "#ffe08a", glow: "#fff0c0", rolls: [2, 3],
      loot: [["coin_gilded", 22, 1, 3], ["coin_ancient", 20, 3, 5], ["stardust", 18, 1, 3], ["berry", 12, 1, 2], ["elixir", 6, 1, 1], ["lure", 8, 1, 1], ["feather", 8, 1, 1], ["coin_relic", 3, 1, 1]] },
    tasks: [
      { id: "first",  desc: "Catch 3 Winterlight Unis", stat: "caughtHoliday", goal: 3, reward: { coin_gilded: 5, lure: 1 } },
      { id: "gloom",  desc: "Catch a Krampling", stat: "caughtLine:krampling", goal: 1, outfit: "win_gloom_hat" },
      { id: "dragon", desc: "Catch a Yulewhelp", stat: "caughtLine:yulewhelp", goal: 1, outfit: "win_dragon_hat" },
      { id: "arcane", desc: "Catch a Gingerhut", stat: "caughtLine:gingerhut", goal: 1, outfit: "win_arcane_hat" },
      { id: "pixel",  desc: "Catch a Frostbit", stat: "caughtLine:frostbit", goal: 1, outfit: "win_pixel_hat" },
      { id: "hub",    desc: "Catch a Solstag", stat: "caughtLine:solstag", goal: 1, outfit: "win_hub_hat" },
      { id: "gifts",  desc: "Open 5 Festive Gifts", stat: "evChests", goal: 5, outfit: "win_shoes", reward: { stardust: 3 } },
      { id: "walk",   desc: "Walk 3 km in the snow", stat: "km", goal: 3, outfit: "win_bottoms", reward: { berry: 3 } },
      { id: "wins",   desc: "Win 15 battles", stat: "wins", goal: 15, reward: { elixir: 2, stardust: 5 } },
      { id: "all",    desc: "Have all five Winterlight Unis", stat: "linesHoliday", goal: 5, outfit: "win_hub_back", reward: { coin_relic: 3 } },
    ],
    outfits: [
      { id: "win_gloom_hat", name: "Krampus hood", land: "gloom", slot: "hat", part: "hat_krampus", rarity: "epic", from: "task", desc: "Curly horns and a warm red hood. The naughty list is in the pocket.", colours: { main: "#8a1626", trim: "#f4efe6", detail: "#3a2c26" } },
      { id: "win_gloom_top", name: "Midnight carol coat", land: "gloom", slot: "top", part: "top_yulecoat", rarity: "rare", from: "gift", desc: "Black velvet, blood red buttons, very festive for a vampire.", colours: { main: "#221a2c", trim: "#b8b0c8", detail: "#c8203a" } },
      { id: "win_gloom_back", name: "Sack of coal", land: "gloom", slot: "back", part: "back_giftsack", rarity: "rare", from: "gift", desc: "Some of these gifts are coal. Most of them are coal.", colours: { main: "#4a3a34", trim: "#8a1626", detail: "#6a5ab0" } },
      { id: "win_dragon_hat", name: "Longest Night helmet", land: "dragon", slot: "hat", part: "hat_yulehelm", rarity: "epic", from: "task", desc: "A Viking helmet with lights strung from horn to horn.", colours: { main: "#a9b2bf", trim: "#2f7a3a", detail: "#f4ead2" } },
      { id: "win_dragon_top", name: "Dragon knit sweater", land: "dragon", slot: "top", part: "top_yulesweater", rarity: "uncommon", from: "gift", desc: "Knitted by a very patient Viking. Fireproof, mostly.", colours: { main: "#1f5a4a", trim: "#f4efe6", detail: "#d8482a" } },
      { id: "win_dragon_back", name: "Yule log", land: "dragon", slot: "back", part: "back_yulelog", rarity: "rare", from: "gift", desc: "Burns for twelve nights. Please don't sit down.", colours: { main: "#6a4428", trim: "#2f7a3a", detail: "#ffb04a" } },
      { id: "win_arcane_hat", name: "Evergreen wizard hat", land: "arcane", slot: "hat", part: "hat_treehat", rarity: "epic", from: "task", desc: "A wizard hat that really wanted to be a tree. The star casts a small light spell.", colours: { main: "#2a7a42", trim: "#ffe08a", detail: "#ffd84a" } },
      { id: "win_arcane_top", name: "Snowfall robe", land: "arcane", slot: "top", part: "top_robe", rarity: "rare", from: "gift", desc: "It snows a little inside the sleeves.", colours: { main: "#33407a", trim: "#dfe8ff", detail: "#9ad8ff" } },
      { id: "win_arcane_back", name: "Enchanted snow globe", land: "arcane", slot: "back", part: "back_snowglobe", rarity: "epic", from: "gift", desc: "There is a tiny village inside, and it's always the night before.", colours: { main: "#6a3a8a", trim: "#e2c262", detail: "#bfe8ff" } },
      { id: "win_pixel_hat", name: "Power-up santa hat", land: "pixel", slot: "hat", part: "hat_santa", rarity: "rare", from: "task", desc: "Grants one extra life and unlimited cookies.", colours: { main: "#e02a2a", trim: "#ffffff", detail: "#ffffff" },
        variants: [{ name: "Player two", main: "#2aa84a", trim: "#ffffff", detail: "#ffffff" }, { name: "Ice level", main: "#3a8af0", trim: "#ffffff", detail: "#ffffff" }] },
      { id: "win_pixel_top", name: "8-bit holiday sweater", land: "pixel", slot: "top", part: "top_yulesweater", rarity: "uncommon", from: "gift", desc: "Only sixteen colours, all of them loud.", colours: { main: "#d8262a", trim: "#ffffff", detail: "#2aa84a" } },
      { id: "win_pixel_back", name: "Bonus gift pack", land: "pixel", slot: "back", part: "back_giftbox", rarity: "rare", from: "gift", desc: "A backpack? A present? Press start to find out.", colours: { main: "#3ad0f6", trim: "#ffd84a", detail: "#e8402a" } },
      { id: "win_hub_hat", name: "Aurora crown", land: "hub", slot: "hat", part: "hat_auroracrown", rarity: "epic", from: "task", desc: "Glowing antlers from the reindeer that pulls the dawn.", colours: { main: "#d8ecff", trim: "#e8c35a", detail: "#6affd0" } },
      { id: "win_hub_top", name: "Solstice coat", land: "hub", slot: "top", part: "top_yulecoat", rarity: "rare", from: "gift", desc: "White and gold, for the longest night and the first sunrise after it.", colours: { main: "#dfe9f8", trim: "#ffffff", detail: "#e8c35a" } },
      { id: "win_hub_back", name: "Snowflake wings", land: "hub", slot: "back", part: "back_snowwings", rarity: "legendary", from: "task", desc: "Two perfect snowflakes that never melt.", colours: { main: "#d8f4ff", trim: "#8ad0ff", detail: "#ffffff" } },
      { id: "win_bottoms", name: "Candy cane trousers", land: null, slot: "bottoms", part: "bottoms_stripes", rarity: "uncommon", from: "task", desc: "Peppermint from ankle to hip.", colours: { main: "#d8242e", trim: "#ffffff", detail: "#ffffff" } },
      { id: "win_shoes", name: "Jingle boots", land: null, slot: "shoes", part: "shoes_furboots", rarity: "uncommon", from: "task", desc: "You can hear them coming two lands away.", colours: { main: "#b81e2a", trim: "#ffffff", detail: "#ffd84a" } },
    ],
  },
];

/* =====================================================================
   HOLIDAY UNIS: one per land and holiday, each with three evolutions.
   names    the three evolutions; evolve: like EVOLUTIONS.lines ("16 32 48", "30+night" ...)
   stats    hp atk def spd
   colours  the Uni's look; shiny: its shiny colours; paint: fixed "#hex" colours of the 3D design -> their shiny colour
   look     the simple drawing used only if a picture is missing (PARTS LIST in data.js)
   Moves are given automatically by type. The 3D design goes in js/uni-shapes.js under the same id.
   ===================================================================== */
const HOLIDAY_UNIS = [
  /* ---------- Winterlight Festival ---------- */
  { id: "krampling", name: "Krampling", names: ["Kramphorn", "Krampfrost", "Krampnacht"], evolve: "18 32 46+night", holiday: "winter", land: "gloom", types: "shadow beast", rarity: "rare", stats: "60 74 52 60",
    dex: "It checks the naughty list twice, then forgets who is on it and hands out coal to everybody.",
    colours: { body_c: "#6a4c46", belly: "#a88c7c", accent: "#c8202e", extra: "#e8d8b8", eye: "#ffd84a" }, shiny: { body_c: "#e8ecf4", belly: "#ffffff", accent: "#2a7fd8", extra: "#ffd84a" }, paint: { "#a8743a": "#5a6a9a" },
    look: { body: "round", ears: "long", horns: "ram", mouth: "fang", eyes: "glow", extras: ["scarf"] } },
  { id: "yulewhelp", name: "Yulewhelp", names: ["Yulehorn", "Yulefyre", "Yuledrakkar"], evolve: "16 32 48", holiday: "winter", land: "dragon", types: "nature fire", rarity: "uncommon", stats: "60 60 56 50",
    dex: "A pine-green hatchling that decorates itself. Its breath smells of cinnamon and lights every candle in the hall.",
    colours: { body_c: "#2f7a4a", belly: "#f4e8c8", accent: "#d8303a", extra: "#ffd84a", eye: "#ffb02a", tint: "#0a6a3a" }, shiny: { body_c: "#c83a4a", belly: "#fff0e0", accent: "#2fa86a", extra: "#bfe8ff" }, paint: { "#2f7a3a": "#f4f8ff" },
    look: { body: "egg", horns: "small", wings: "dragon", tail: "dragon", mouth: "smile", eyes: "normal", extras: ["scarf"], pattern: "scales" } },
  { id: "gingerhut", name: "Gingerhut", names: ["Gingercot", "Gingermanor", "Gingerspire"], evolve: "18 34 48", holiday: "winter", land: "arcane", types: "arcane earth", rarity: "rare", stats: "70 60 72 40",
    dex: "A witch baked it, forgot it in the oven, and it walked out on its own two legs. Nibbling the roof is considered rude.",
    colours: { body_c: "#b8703a", belly: "#f0c890", accent: "#e8304a", extra: "#7fe0ff", eye: "#5a2a1a" }, shiny: { body_c: "#5a3a5a", belly: "#c8a0d8", accent: "#3ad0a0", extra: "#ffd84a" }, paint: { "#8a4a22": "#3a2450", "#ffb02a": "#7ae0ff" },
    look: { body: "square", top: "wizard", mouth: "smile", eyes: "normal", extras: ["gem"] } },
  { id: "frostbit", name: "Frostbit", names: ["Frostbyte", "Frostmega", "Frostgiga"], evolve: "16 32 48", holiday: "winter", land: "pixel", types: "pixel water", rarity: "uncommon", stats: "62 56 60 46",
    dex: "Built from exactly three snow blocks. If it melts, it simply loads the last save.",
    colours: { body_c: "#f0f6ff", belly: "#c8dcf8", accent: "#e8402a", extra: "#3ad0f6", eye: "#1e1a24", tint: "#5ab8ff" }, shiny: { body_c: "#ffe08a", belly: "#fff4c8", accent: "#7a4ae8", extra: "#ff8ac0" }, paint: { "#ff8a2a": "#4ad06a", "#23202a": "#5a2a8a" },
    look: { body: "blob", top: "cap", mouth: "smile", eyes: "pixel", extras: ["scarf"], pattern: "pixels" } },
  { id: "solstag", name: "Solstag", names: ["Solstrider", "Solstellar", "Solstheon"], evolve: "22 36 50", holiday: "winter", land: "hub", types: "divine wind", rarity: "epic", stats: "72 72 62 82",
    dex: "On the longest night it carries the sun across the sky on its antlers, so morning never gets lost.",
    colours: { body_c: "#6f9fe6", belly: "#f4faff", accent: "#ffd86a", extra: "#6affd0", eye: "#7fe8ff", tint: "#2a4ae0" }, shiny: { body_c: "#3a2f6a", belly: "#d8c8ff", accent: "#ff9ad0", extra: "#ffd84a" }, paint: { "#5affc8": "#ff8ae0", "#b07aff": "#ffc85a" },
    look: { body: "round", ears: "long", horns: "antler", tail: "fluffy", top: "halo", mouth: "smile", eyes: "star", extras: ["mane"], pattern: "stars" } },
];

/* ---------- registers everything above with the game (no need to edit) ---------- */
(() => {
  const learn = (ts) => { const a = AUTO_MOVES[ts[0]], b = AUTO_MOVES[ts[1] || ts[0]]; return [[1, a[0]], [1, ts[1] ? b[0] : "bonk"], [7, a[2]], [12, a[1]], [18, b[1]], [26, a[3]]]; };
  const rows = [];
  for (const u of HOLIDAY_UNIS) {
    const [hp, atk, def, spd] = u.stats.split(" ").map(Number); u.types = u.types.split(" ");
    u.base = { hp, atk, def, spd }; u.learnset = u.learnset || learn(u.types); u.look = { extras: [], ...u.look, ...u.colours }; u.shiny = { ...u.shiny, ...(u.paint || {}) };
    rows.push([u.id, ...u.names, u.evolve, u.forms]);
  }
  const from = EVO_FORMS.length; buildEvolutions(HOLIDAY_UNIS, rows, null);
  const line = Object.fromEntries(HOLIDAY_UNIS.map((u) => [u.id, u.holiday]));
  for (const f of EVO_FORMS.slice(from)) f.holiday = line[f.evo.line];
  ALL_UNIS.push(...HOLIDAY_UNIS, ...EVO_FORMS.slice(from));   // known everywhere (saves, trades, Unidex), but not in UNIS, so everyday spawns, eggs, starters and land goals never use them
  Object.assign(OUTFITS.parts, HOLIDAY_PARTS);
  for (const H of HOLIDAYS) for (const o of H.outfits || []) {
    const set = H.id + (o.land ? "_" + o.land : "");
    OUTFITS.sets[set] = OUTFITS.sets[set] || { name: H.name, land: o.land, holiday: H.id };
    OUTFITS.items.push({ ...o, set, holiday: H.id, unlock: { holiday: H.id, how: o.from, task: (H.tasks.find((t) => t.outfit === o.id) || {}).desc } });
  }
})();
