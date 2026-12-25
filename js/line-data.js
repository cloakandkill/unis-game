/* =====================================================================
   Uni-mons: LINE MODE (something to play while you wait in a ride line)
   ---------------------------------------------------------------------
   Everything a designer changes is in this one file:
     1. LINE.stops, parkStops   what a day in line gives, and when it ends
     2. LINE.visits             the Unis that only turn up in line
     3. LINE.games              the minigames: words, stars, difficulty
     4. LINE.nudge, look        when the game offers it, and staying safe
     5. LINE.text               every other word players read
     6. LINE_UNIS               the line-only Unis themselves
   Code: js/line.js (progress, map button, visits), js/line-play.js (the
   screen), js/line-kit.js (drawing helpers) and one file per minigame,
   js/line-<id>.js. Guide, with how to add a minigame: docs/LINE-MODE.md.
   Preview: open line.html. Check your changes: node tools/check_line.mjs
   ===================================================================== */
const LINE = {
  on: true,                  // false: no button, no menu row, no nudge, no daily quest. Line Unis players own stay theirs
  name: "Line Mode",

  /* 1. ---------- today's line ----------
     Every round gives 1 to 3 stars. Each star moves your team one step up the line, and the stops
     along it give prizes. The line has an end, so nobody needs to play all day: after the last stop
     you can keep playing for best scores. A new line starts every day at resetHour.
       at     how many of today's stars
       gift   items to claim (ids from ITEMS; "amulet:any" gives a random amulet)
       visit  true: a line-only Uni comes along
     stops: for everyone, anywhere. parkStops: added for the whole day once you've been in the park that day. */
  resetHour: 0,
  stops: [
    { at: 3,  gift: { coin_ancient: 3, tonic: 1 } },
    { at: 6,  visit: true },
    { at: 10, gift: { berry: 2, coin_gilded: 1 } },
    { at: 14, visit: true },
    { at: 18, gift: { stardust: 1, coin_ancient: 4 } },
  ],
  parkStops: [
    { at: 22, visit: true },
    { at: 26, gift: { coin_gilded: 2, tonic: 1 } },
    { at: 30, visit: true },
    { at: 36, gift: { stardust: 2, "amulet:any": 1 } },
    { at: 40, visit: true },
  ],

  /* 2. ---------- line-only Unis (LINE_UNIS below) ----------
     The Uni that comes belongs to the land of the game that earned the star, so players choose who they meet.
     It waits for you, also after you close the game, until you catch it or run out of throws. */
  visits: {
    throws: 5,               // Summit Coins for each visit (only for this catch)
    levelOver: 0,            // its level: your team's average + this
    shinyBoost: 1,           // shiny odds x this
    minStage: 0,             // 0: usually the first form (a high-level team can meet evolved ones, like in the wild)
  },

  /* 3. ---------- the minigames ----------
       id       also the name of its file, js/line-<id>.js
       land     its theme, and which Uni visits after it
       name, how   what players read. Keep `how` to one short line
       seconds  how long a round is (0 = no clock: that game counts moves)
       idle     the game pauses by itself after this many seconds without a touch (leave out: look.idle; 0 = never)
       stars    the scores for 1, 2 and 3 stars
       tune     numbers of that game, explained in docs/LINE-MODE.md
       on       false hides it */
  games: [
    { id: "windows", land: "gloom", name: "Peek-a-Boo Manor", how: "Tap the Unis that peek out. Leave the garlic alone!", seconds: 40, stars: [450, 1200, 2000],
      tune: { cols: 3, rows: 4, show: [1.5, 0.75], every: [0.85, 0.38], bad: 0.22, gold: 0.08, combo: 5 } },
    { id: "glide", land: "dragon", name: "Cloud Glide", how: "Slide your thumb to steer. Grab fish, dodge storm clouds.", seconds: 45, stars: [130, 320, 520],
      tune: { speed: [230, 430], fishEvery: [0.55, 0.36], stormEvery: [1.9, 0.75], ring: 7, magnet: 34 } },
    { id: "runes", land: "arcane", name: "Spell Tracer", how: "Follow the glowing line with your finger to cast the spell.", seconds: 45, stars: [250, 700, 1200],
      tune: { near: 34, base: 20, fast: 20, clean: 10, fadeAfter: 6, candles: 40 },
      // the runes, easiest first: [name, points]. One stroke; x and y go from -1 to 1 (y down); a 1 after a point makes it a sharp corner
      shapes: [
        ["spark",    [[-.9, .1], [0, -.35], [.9, .1]]],
        ["wave",     [[-1, .1], [-.5, -.5], [0, .1], [.5, .7], [1, .1]]],
        ["peak",     [[-.85, .7], [0, -.85, 1], [.85, .7]]],
        ["moon",     [[.45, -.9], [-.5, -.6], [-.8, .1], [-.4, .8], [.5, .9]]],
        ["bolt",     [[.35, -1], [-.5, .1, 1], [.45, -.05, 1], [-.35, 1]]],
        ["crown",    [[-.9, .6], [-.7, -.6, 1], [-.3, .15, 1], [0, -.8, 1], [.3, .15, 1], [.7, -.6, 1], [.9, .6]]],
        ["hook",     [[-.5, -.95], [-.5, .3], [-.1, .9], [.5, .6], [.5, 0], [.05, -.1]]],
        ["heart",    [[0, .95, 1], [-.85, .05], [-.75, -.7], [-.25, -.75], [0, -.3, 1], [.25, -.75], [.75, -.7], [.85, .05], [.1, .85]]],
        ["spiral",   [[0, .05], [.25, -.1], [.1, -.4], [-.35, -.3], [-.45, .2], [0, .6], [.65, .4], [.8, -.25], [.4, -.85], [-.35, -.9]]],
        ["fish",     [[.95, -.5], [.3, .1], [-.45, .55], [-.95, .05], [-.45, -.5], [.3, 0], [.95, .55]]],
        ["star",     [[-.6, .85, 1], [0, -.95, 1], [.6, .85, 1], [-.95, -.25, 1], [.95, -.25, 1], [-.5, .75, 1]]],
        ["dragon",   [[-.95, .75], [-.55, .1], [-.75, -.55], [-.15, -.85], [.1, -.2], [-.2, .4], [.3, .85], [.8, .35], [.55, -.3], [.95, -.8]]],
      ] },
    { id: "hopper", land: "pixel", name: "Block Hopper", how: "Tap to jump, hold to jump higher. Don't bump into things!", seconds: 45, stars: [400, 900, 1350],
      tune: { speed: [190, 330], gravity: 2100, jump: 720, hold: 0.16, gap: [1.35, 0.95] } },
    { id: "stars", land: "hub", name: "Star Links", how: "Draw a line through 3 or more matching stars. No rush!", seconds: 0, idle: 0, stars: [300, 700, 1150],
      tune: { cols: 6, rows: 7, moves: 14, kinds: 5, comet: 6 } },
  ],

  /* 4. ---------- when to offer it, and staying safe ---------- */
  nudge: {
    on: true,                // in the park, after standing about still for a while, a small bubble next to the button
    parkOnly: true,
    minutes: 3,              // this long ...
    withinMetres: 45,        // ... without going farther than this
    everyMinutes: 25,        // and not again for this long
    seconds: 12,             // how long the bubble stays
  },
  look: {
    pauseWhenWalking: true,  // the game pauses by itself when GPS says you're walking
    walkSpeed: 0.8,          // metres per second that count as walking, for `walkSeconds` in a row
    walkSeconds: 4,
    idle: 6,                 // and after this many seconds without a touch, so you can just look away
    showGuest: true,         // under each game: which line-only Uni waits there (??? until you've met it)
    buzz: true,              // tiny vibrations in the games (Android only)
    breakEvery: 3,           // after this many rounds the result says to look up for a moment
  },
  button: { on: true, label: "Line" },   // the round button at the bottom left of the map

  /* 5. ---------- the words ---------- */
  text: {
    menu: "Quick games for ride lines, and Unis that only come when you wait.",
    sub: "Little games while you wait",
    stars: "{n} of {all} stars today",
    nextGift: "Next prize: {n} ★ to go", nextVisit: "A Uni joins you: {n} ★ to go",
    done: "You reached the front of today's line! Play on for best scores.",
    doneHome: "You reached the front of today's line! In the park it goes on, with more visitors.",
    play: "Play", again: "Again", other: "Back to the line", stop: "Stop here", stopNote: "You keep the stars you have so far.", resume: "Keep playing",
    moves: "moves", ready: "Ready?", go: "Go!", timeUp: "Time!", finished: "Done!",
    guest: "Waiting in this line: {name}", stopGift: "{n} stars: {gift}", stopVisit: "{n} stars: a line-only Uni from {land} joins in", anyAmulet: "a random amulet",
    pause: "Pause", paused: "Paused", pausedNote: "Take your time, your round waits here.",
    walking: "On the move!", walkingNote: "Looks like the line is moving. Eyes up, your round waits here.",
    lookUp: "Good moment to look up: is the line moving?",
    newBest: "New best!", best: "Best {n}", noStar: "So close! {n} more points for a star.",
    giftTitle: "{n} stars in today's line", busy: "Finish what you're doing first, then come back to the line.",
    prize: "Prize to claim!", visitor: "Someone is in line behind you...", meet: "Say hi", later: "Later (it waits for you)",
    intro: "{name} was waiting in line too!", away: "{name} went back to its place in line.",
    nudge: "Waiting in line? Play a quick game", park: "Longer line today: you're at Epic!",
    loading: "Getting the games ready...", failed: "The games couldn't load. Check your signal and try again.", retry: "Try again",
    dex: "Line Mode Unis", dexNote: "They only turn up while you wait in line: play {name} to meet them. They are counted apart, so your Unidex can be complete without them.",
    hint: "Only turns up in Line Mode, after a game from {land}",
    noBreed: "Line Unis don't lay eggs: they only join you in Line Mode",
  },
};

/* 6. ---------- the line-only Unis ----------
   Written like the holiday Unis (docs/HOLIDAYS.md, "Add a seasonal Uni"). They never appear on the map, in eggs
   or in chests, no land or Unidex goal needs them, and they can be traded. Their 3D designs are in
   js/uni-shapes.js under the same ids ("LINE UNIS"). One per land; a second one for a land takes turns with the first. */
const LINE_UNIS = [
  { id: "lingerling", name: "Lingerling", names: ["Lingerlurk", "Lingergeist", "Lingerlord"], evolve: "18 32 46", land: "gloom", types: "shadow", rarity: "rare", stats: "74 60 66 54",
    dex: "It has been in line since the manor opened. It is fairly sure that it is next.",
    colours: { body_c: "#c9d2f2", belly: "#f2f4ff", accent: "#7a5ac8", extra: "#ffc94a", eye: "#2a2140", tint: "#8a7ad8" }, shiny: { body_c: "#ffd6e6", belly: "#fff4f8", accent: "#2aa89a", extra: "#ff7a5a" },
    look: { body: "tall", mouth: "smile", eyes: "sleepy", top: "tophat", extras: ["blush"] } },
  { id: "lindle", name: "Lindle", names: ["Lindlong", "Lindwyrm", "Lindjarl"], evolve: "18 32 46", land: "dragon", types: "earth beast", rarity: "rare", stats: "80 68 62 46",
    dex: "A lindworm that grows a little longer every time someone joins the line behind it.",
    colours: { body_c: "#3fa88a", belly: "#f6e8b8", accent: "#e8683a", extra: "#ffc84a", eye: "#2a2030", tint: "#1f7a78" }, shiny: { body_c: "#e87a9a", belly: "#fff0d8", accent: "#5a6ae8", extra: "#8af0d8" },
    look: { body: "egg", horns: "dragon", tail: "serpent", mouth: "smile", extras: ["blush"], pattern: "scales" } },
  { id: "hourowl", name: "Hourowl", names: ["Hourhoot", "Hourstrix", "Hourarch"], evolve: "18 32 46", land: "arcane", types: "arcane wind", rarity: "rare", stats: "62 64 56 80",
    dex: "It knows to the minute how long you still have to wait. It will not tell you.",
    colours: { body_c: "#8a6ad8", belly: "#f6e8ff", accent: "#e8b83a", extra: "#6ae0e8", eye: "#e89a1a", tint: "#5a3ab0" }, shiny: { body_c: "#3a8a6a", belly: "#f0ffe8", accent: "#ff9ac0", extra: "#ffe14a" },
    look: { body: "round", ears: "cat", wings: "feather", mouth: "beak", eyes: "sparkle", top: "wizard", extras: ["gem"] } },
  { id: "queubit", name: "Queubit", names: ["Queubyte", "Queumega", "Queugiga"], evolve: "18 32 46", land: "pixel", types: "pixel nature", rarity: "rare", stats: "66 58 58 72",
    dex: "Each block in its tail is a friend who asked to stand behind it. It has never once said no.",
    colours: { body_c: "#58c84a", belly: "#f4ffd8", accent: "#ff5a4a", extra: "#ffd83a", eye: "#1e1a24", tint: "#1aa87a" }, shiny: { body_c: "#5a9aff", belly: "#eaf6ff", accent: "#ffb02a", extra: "#ff8ae0" },
    look: { body: "square", ears: "antenna", mouth: "smile", eyes: "pixel", extras: ["blush"], pattern: "pixels" } },
  { id: "dawdle", name: "Dawdle", names: ["Dawdlestar", "Dawdlenova", "Dawdlecosm"], evolve: "22 36 50", land: "hub", types: "divine earth", rarity: "epic", stats: "96 62 88 30",
    dex: "A tortoise that carries the night sky on its back. It is always last in line and always arrives on time.",
    colours: { body_c: "#6a8ad8", belly: "#f2ecd8", accent: "#2a3a8a", extra: "#ffd86a", eye: "#2a2030", tint: "#8a6ad8" }, shiny: { body_c: "#e8a8c8", belly: "#fff6e8", accent: "#8a2a6a", extra: "#8af0e0" },
    look: { body: "blob", mouth: "smile", eyes: "sleepy", top: "halo", extras: ["blush"], pattern: "stars" } },
];

/* ---------- registers the line Unis with the game (no need to edit) ---------- */
(() => {
  const learn = (ts) => { const a = AUTO_MOVES[ts[0]], b = AUTO_MOVES[ts[1] || ts[0]]; return [[1, a[0]], [1, ts[1] ? b[0] : "bonk"], [7, a[2]], [12, a[1]], [18, b[1]], [26, a[3]]]; };
  const rows = [];
  for (const u of LINE_UNIS) {
    const [hp, atk, def, spd] = u.stats.split(" ").map(Number); u.types = u.types.split(" "); u.only = "line";
    u.base = { hp, atk, def, spd }; u.learnset = u.learnset || learn(u.types); u.look = { extras: [], ...u.look, ...u.colours }; u.shiny = { ...u.shiny, ...(u.paint || {}) };
    rows.push([u.id, ...u.names, u.evolve, u.forms]);
  }
  const from = EVO_FORMS.length; buildEvolutions(LINE_UNIS, rows, null);
  for (const f of EVO_FORMS.slice(from)) f.only = "line";
  if (!LINE.on) for (const q of QUESTS.pool) if (/^line/.test(q.stat)) q.on = false;
  ALL_UNIS.push(...LINE_UNIS, ...EVO_FORMS.slice(from));   // known everywhere (saves, trades, Unidex), but not in UNIS, so spawns, eggs, starters and land goals never use them
})();
