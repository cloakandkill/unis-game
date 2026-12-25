/* =====================================================================
   EPIC — FACTION TAKEOVERS: SETTINGS
   ---------------------------------------------------------------------
   Everything you'd usually change about landmarks, flags, guards, times,
   rewards and words is in this file. Edit it on GitHub like js/data.js.
   Guide: docs/TAKEOVERS.md · code: js/takeovers.js · the 3D flags:
   js/takeover-view.js · see it without playing: takeovers.html
   After a change: node tools/check_takeovers.mjs

   In short: a landmark is open or flies a faction's flag. Beat its guards
   and your faction's flag goes up on everyone's map, with a copy of one
   of your Unis on guard. A flag lasts a day and has to be refreshed, so
   nobody owns the map for good.

   Lines marked RULES are also checked by firestore.rules (the flags and
   flagby blocks). Change them in both places and publish the rules again.
   ===================================================================== */
export const TAKEOVERS = {
  on: true,                    // false hides takeovers everywhere

  /* =====================================================================
     1. THE LANDMARKS
     ===================================================================== */
  /* at Epic Universe: these landmarks (ids and places from LANDMARK_MODELS in js/data.js).
     Not used here: the five land leaders' landmarks, the carousel (healing) and the boss platforms.
       name   what players read (leave out: the landmark's own name)
       at     [x, y] on the park map, to put the flag somewhere else than in front of the landmark */
  park: {
    reach: 140,                // how close you must be (map units; 2 = 1 metre)
    list: [
      { landmark: "gloom_windmill" },
      { landmark: "gloom_village", at: [756, 694] },
      { landmark: "berk_rally" },
      { landmark: "berk_arena" },
      { landmark: "arcane_paris_row" },
      { landmark: "arcane_place" },
      { landmark: "pixel_fortress" },
      { landmark: "pixel_jungle", at: [430, 1230] },
      { landmark: "hub_fountain" },
      { landmark: "hub_stardust" },
    ],
  },
  /* outside the park: flag posts on the real map, in safe public spots picked from the map data the
     same way as healing springs (REAL_PLACES.safe in js/data.js), the same ones for every player */
  outside: {
    on: true,
    cellMetres: 480,           // one per square this big (usually 150-350 m from you)
    radiusMetres: 900,         // shown this far around you
    tryPoints: 40,
    maxTier: 4,                // 0 park + footpath, 1 park, 2 footpath, 3 open grass, 4 beside a small street (3 keeps flags off streets, but some neighbourhoods would have none)
    awayFrom: ["heal", "raids"], awayMetres: 45,   // never this close to a healing spring or a boss platform
    reachMetres: 45,
    lands: ["hub", "arcane", "gloom", "pixel", "dragon"],   // each square's land follows a pattern: its wild guards, its battle scene
    /* the names: one word from each list, always the same for the same place */
    names: { first: ["Copper", "Windy", "Lantern", "Echo", "Falcon", "Maple", "Silver", "Thunder", "Juniper", "Comet", "Willow", "Marble", "Ember", "Clover", "Harbor", "Meadow"], second: ["Hill", "Lookout", "Corner", "Green", "Crossing", "Rise", "Hollow", "Post"] },
    showNames: "friends",      // whose names players see on flags outside the park: "friends" (only their friends'), "all" or "none"
  },

  /* =====================================================================
     2. HOW LONG A FLAG LASTS
     ===================================================================== */
  flagHours: 24,               // RULES: a flag comes down this long after it went up or was last refreshed
  maxHours: 72,                // RULES: ...and after this long whatever happens, so every landmark opens up again
  shieldMinutes: 10,           // RULES: nobody can take a landmark this long after it changed hands
  maxPerDay: 10,               // RULES: flags one player can put up in a day
  minFightSeconds: 20,         // RULES: a win needs at least this long after the battle began

  /* =====================================================================
     3. THE GUARDS
     ---------------------------------------------------------------------
     A guard is a copy. The player's own Uni stays with them, so it can
     still battle, be traded or evolve.
     ===================================================================== */
  guards: {
    max: 3,                    // RULES: guards at one landmark, one for each player of the faction
    team: 2,                   // a landmark always fields at least this many: wild helpers fill the empty places
    level: { under: 4, over: 2 },   // a guard fights at its own level, but never further than this from your best Uni, so anyone can take on any flag
    energyLow: 0.5,            // a guard starts with full HP; after flagHours on duty it starts battles with this share of it
    thinAfter: 3,              // a faction that holds more landmarks than this around here is spread thin...
    thinEach: 0.08,            // ...and its guards lose this share of their HP for every landmark more
    energyMin: 0.3,            // never less than this
  },
  /* an open landmark is guarded by wild Unis of its land, new ones every day, the same for everyone */
  wild: { count: 2, level: -1, rarities: { common: 5, uncommon: 4, rare: 2 } },   // level: compared with your best Uni

  /* =====================================================================
     4. REWARDS
     ---------------------------------------------------------------------
     Faction points: the "flag" and "guard" lines in js/factions-data.js
     (points.actions), inside the usual 300 points a day.
     ===================================================================== */
  win: [["coin_ancient", 3, 5], ["coin_gilded", 1, 2]],   // after every takeover: [item, fewest, most]
  firstWin: { coin_gilded: 3, stardust: 2 },              // on top, for the first one of the day
  tooLate: { coin_ancient: 3 },                           // you won, but somebody else's flag went up first
  supplies: { items: [["coin_ancient", 2, 3], ["berry", 0, 1], ["tonic", 0, 1]], perDay: 8 },   // refreshing your faction's flag: once a day at each landmark, this many landmarks a day
  duty: { everyHours: 8, items: { coin_gilded: 1 } },     // for every so many hours your guard stands (to claim, docs/REWARDS.md)

  /* =====================================================================
     5. THE FLAG ON THE MAP (3D units; the explorer is 2 tall)
     ===================================================================== */
  look: {
    pole: 7.8, cloth: [4.6, 2.9],     // height of the pole, size of the flag
    open: { colour: "#b9b4c6", trim: "#5b5470" },   // a landmark without a faction's flag
    guardMetres: 130,               // the first guard stands under the flag once you're this close (0 = never)
    guardSize: 1.25,
    shield: "#8fe3ff",
    raiseSeconds: 1.6,              // the flag comes down and the new one goes up
  },

  /* =====================================================================
     6. WORDS ({name} landmark, {faction} the holder, {player}, {n}, {time})
     ===================================================================== */
  words: {
    title: "Landmarks",
    sub: "Take them over for your faction",
    soonTitle: "Landmark takeovers open soon",
    soon: "Soon you can battle for landmarks and fly your faction's flag on everyone's map. It switches on by itself, and there's nothing you need to do.",
    local: "Sign in to battle for landmarks. A guest account works too.",
    offline: "Can't reach the other players right now. Flags come back with your signal.",
    open: "Open", openLong: "No flag is flying here. Wild Unis guard it.",
    challenge: "Battle for it", walk: "Walk closer to battle", walkMine: "Walk closer to refresh it",
    howOpen: "Beat the guards and your faction's flag goes up on everyone's map.",
    howFlag: "Beat all its guards and your flag replaces theirs on everyone's map.",
    refresh: "Refresh the flag", refreshed: "Refreshed for today",
    guard: "Leave a guard", change: "Change my guard",
    guardNote: "A copy stands guard. Your own Uni stays with you.",
    full: "All {n} guard places are taken.",
    intro: "This landmark is ours!", introWild: "The wild guards won't give it up without a fight!",
    raising: "Raising your flag...",
    queued: "No signal here. Your flag goes up as soon as you're back online.",
    lost: "{player} took {name} from your faction",
    fell: "Your flag at {name} came down",
    dayDone: "You've put up {n} flags today. That's the most for one day. New ones from tomorrow!",
    how: [
      ["⚔", "Walk up to a landmark and beat its guards."],
      ["⚑", "Your faction's flag goes up on everyone's map, and a copy of your Uni stands guard."],
      ["⏳", "A flag lasts {h} hours. Refresh it when you pass by, at most {m} hours in all."],
      ["💪", "Friends in your faction can add guards, up to {g}. Guards get tired over the day, and more so when their faction holds a lot."],
      ["⭐", "Takeovers and hours on guard earn faction points."],
    ],
  },
};
