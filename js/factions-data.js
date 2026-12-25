/* =====================================================================
   EPIC — FACTIONS & LEADERBOARDS: SETTINGS
   ---------------------------------------------------------------------
   Everything you'd usually change about faction points, missions, ranks,
   the best faction and the leaderboards is in this file. Edit it on
   GitHub like js/data.js. The code is js/factions.js, the guide is
   docs/FACTIONS.md, and the faction outfit pieces themselves are in
   js/data.js (OUTFITS.items, search "faction pieces").

   A faction is named by its land id everywhere:
     gloom = Monster (Dark Universe)        arcane = Wizard (Wizarding World)
     dragon = Dragon Tamer (Isle of Berk)   pixel = Gamer (Super Nintendo World)
     hub = World Hopper (Celestial Park)

   Lines marked RULES are also checked by firestore.rules. If you change
   one of those here, change it there too and publish the rules again,
   or the server refuses the bigger numbers.
   ===================================================================== */
export const FACTIONS = {
  on: true,                    // false hides faction points, ranks and leaderboards everywhere

  /* ---------- when a day and a week start ----------
     The same moment for every player, so the race is fair. */
  startHourUTC: 5,             // RULES: 5 = midnight Eastern in winter (1 AM in summer), 11 PM Central
                               // the week always starts on Monday at that hour

  /* =====================================================================
     POINTS FROM PLAYING
     ---------------------------------------------------------------------
     Each line watches a counter the game already keeps (the same names as
     daily quests and outfit challenges, docs/DAILY-QUESTS.md).
       id      any unique name
       text    what players read ({land} = your faction's land)
       stat    the counter ({faction} = your faction's land id)
       points  points each time it goes up by `per` (per is 1 if left out)
       cap     most points a day from this line, so no single thing can be farmed
     Every line works in the park and outside it, except leaders (park only).
     ===================================================================== */
  points: {
    dayCap: 300,               // most points a day from all the lines below together (missions come on top)
    actions: [
      { id: "catch",   icon: "🪙", text: "Catch a Uni",                       stat: "caught",               points: 5,  cap: 60 },
      { id: "own",     icon: "⚑",  text: "Extra when it's from {land}",                    stat: "caughtLand:{faction}", points: 5,  cap: 40 },
      { id: "new",     icon: "📖", text: "Add a new form to your Unidex",     stat: "dex",                  points: 5,  cap: 40 },
      { id: "win",     icon: "⚔",  text: "Win a battle",                      stat: "wins",                 points: 4,  cap: 48 },
      { id: "walk",    icon: "👟", text: "Walk half a km",                    stat: "km", per: 0.5,         points: 10, cap: 80 },
      { id: "chest",   icon: "📦", text: "Open a chest",                      stat: "chests",               points: 5,  cap: 40 },
      { id: "throw",   icon: "🎯", text: "Great or Excellent throw",          stat: "goodThrows",           points: 2,  cap: 20 },
      { id: "quest",   icon: "📜", text: "Finish a daily quest",              stat: "questsDone",           points: 15, cap: 45 },
      { id: "boss",    icon: "👹", text: "Beat a group boss",                 stat: "raidWins",             points: 25, cap: 75 },
      { id: "leader",  icon: "🏅", text: "Beat a land leader (in the park)",  stat: "leaderWins",           points: 25, cap: 50 },
      { id: "flag",    icon: "🚩", text: "Take over a landmark",              stat: "flagsWon",             points: 20, cap: 60 },   // js/takeovers-data.js
      { id: "guard",   icon: "🛡", text: "An hour your guard holds a landmark", stat: "flagHours",          points: 2,  cap: 24 },
      { id: "friend",  icon: "🤝", text: "Battle a friend",                   stat: "friendBattles",        points: 15, cap: 30 },
      { id: "trade",   icon: "🔄", text: "Trade with a friend",               stat: "trades",               points: 15, cap: 30 },
      { id: "gift",    icon: "🎁", text: "Send a gift",                       stat: "giftsSent",            points: 5,  cap: 15 },
      { id: "hatch",   icon: "🥚", text: "Hatch an egg",                      stat: "hatched",              points: 10, cap: 30 },
      { id: "evolve",  icon: "✨", text: "Evolve a Uni",                      stat: "evolved",              points: 8,  cap: 24 },
    ],
  },

  /* =====================================================================
     FACTION MISSIONS
     ---------------------------------------------------------------------
     Everyone in a faction gets the same missions, so you can do them
     together. They change every day / every Monday.
       text   {n} = the number, {land} = your faction's land
       stat   the counter; done when it has gone up by n since the mission appeared
       n      [lowest, highest], step for halves
       only   ["gloom", ...] gives a mission to those factions only
       weight how often it comes up (1 if left out)
     Keep them doable outside the park.
     A finished mission's points count at once; the player claims its reward (docs/REWARDS.md).
     ===================================================================== */
  missions: {
    daily: {
      count: 3, points: 30, reward: { coin_ancient: 3 },
      pool: [
        { id: "d_own",    text: "Catch {n} Unis from {land}",              stat: "caughtLand:{faction}", n: [2, 4], weight: 2 },
        { id: "d_catch",  text: "Catch {n} Unis",                          stat: "caught",       n: [6, 10] },
        { id: "d_wins",   text: "Win {n} battles",                         stat: "wins",         n: [5, 9] },
        { id: "d_walk",   text: "Walk {n} km",                             stat: "km",           n: [1, 2], step: 0.5 },
        { id: "d_chests", text: "Open {n} chests",                         stat: "chests",       n: [3, 5] },
        { id: "d_throws", text: "Make {n} Great or Excellent throws",      stat: "goodThrows",   n: [3, 6] },
        { id: "d_new",    text: "Add {n} new forms to your Unidex",        stat: "dex",          n: [2, 3] },
        { id: "d_flag",   text: "Take over a landmark for your faction", stat: "flagsWon", n: [1, 1], on: false },   // docs/TAKEOVERS.md: set on: true once the Firebase rules are in
        { id: "d_boss",   text: "Join a group boss fight",                 stat: "raidBattles",  n: [1, 1], weight: 0.6 },
        // one flavour for each faction
        { id: "d_gloom",  text: "Give them a fright: land {n} status effects in battle", stat: "statusLanded", n: [2, 4], only: ["gloom"], weight: 2 },
        { id: "d_arcane", text: "Study the arts: catch {n} Arcane or Fire Unis", stat: "caughtTypes:arcane|fire", n: [2, 3], only: ["arcane"], weight: 2 },
        { id: "d_dragon", text: "Ride the storm: catch {n} Wind or Water Unis",  stat: "caughtTypes:wind|water",  n: [2, 3], only: ["dragon"], weight: 2 },
        { id: "d_pixel",  text: "Combo time: finish {n} auto battles",     stat: "autoBattles",  n: [8, 14], only: ["pixel"], weight: 2 },
        { id: "d_hub",    text: "See the stars: catch {n} Divine or Nature Unis", stat: "caughtTypes:divine|nature", n: [2, 3], only: ["hub"], weight: 2 },
      ],
    },
    weekly: {
      count: 3, points: 100, reward: { coin_gilded: 4, stardust: 3 },
      pool: [
        { id: "w_own",    text: "Catch {n} Unis from {land}",              stat: "caughtLand:{faction}", n: [15, 20], weight: 2 },
        { id: "w_wins",   text: "Win {n} battles",                         stat: "wins",         n: [40, 60] },
        { id: "w_walk",   text: "Walk {n} km",                             stat: "km",           n: [8, 12] },
        { id: "w_quests", text: "Finish {n} daily quests",                 stat: "questsDone",   n: [8, 12] },
        { id: "w_boss",   text: "Beat {n} group bosses",                   stat: "raidWins",     n: [2, 4] },
        { id: "w_flag",   text: "Take over {n} landmarks",                 stat: "flagsWon",     n: [4, 8], on: false },   // same
        { id: "w_new",    text: "Add {n} new forms to your Unidex",        stat: "dex",          n: [12, 18] },
        { id: "w_hatch",  text: "Hatch {n} eggs",                          stat: "hatched",      n: [3, 5] },
        { id: "w_evolve", text: "Evolve {n} Unis",                         stat: "evolved",      n: [3, 5] },
        { id: "w_friend", text: "Battle or trade with friends {n} times",  stat: "friendPlay",   n: [2, 4], weight: 0.6 },
      ],
    },
  },

  /* the two buttons on the map screen: your faction's icon, and the trophy for the leaderboards.
     Where they sit and their colours: TUNING.hud in js/data.js. */
  mapButton: {
    on: true,                 // false: only in the Menu
    faction: "Faction",       // the words under the icons (keep them under 8 letters)
    boards: "Scores",         // "" hides the trophy half
    mark: true,               // the red mark: how many missions, ranks and prizes are waiting to be claimed
    firstMark: "New",         // shown until a player opens it for the first time ("" for none)
  },

  /* =====================================================================
     THE BEST FACTION
     ---------------------------------------------------------------------
     A faction's score adds up its players' points for the day (or week),
     but the best player counts in full and the next ones count less. That
     keeps it fair when one faction has five players and another has one,
     and an extra player always helps, never hurts.
     ===================================================================== */
  best: {
    weights: [1, 0.4, 0.2, 0.1, 0.1],   // best player 100%, second 40%, third 20%, fourth and fifth 10%; the rest don't add
    minScore: 50,                       // a faction needs at least this score to be crowned
    day: {
      join: 50,                         // points you need that day to get a prize
      win:    { coin_gilded: 3, stardust: 2, tonic: 2 },     // for players of the best faction
      played: { coin_ancient: 4 },                            // for everyone else who took part
      boost: 1.25,                      // the winners' faction boost the next day (extra Unis of their land, only around them)
    },
    week: {
      join: 200,
      win:    { coin_relic: 1, coin_gilded: 6, stardust: 5, incubator: 1 },
      played: { coin_gilded: 3, stardust: 2 },
      boost: 1.25,                      // for the whole next week (multiplies with the day's)
      banner: true,                     // winners also get their faction's Champion banner (js/data.js, unlock: { champion })
    },
  },

  /* =====================================================================
     RANKS: what faction points unlock
     ---------------------------------------------------------------------
     points   all-time points in that faction to reach the rank
     items    given once
     boost    how much stronger your faction boost is from this rank on (1.25 = 25% more extra Unis)
     sticker  chat stickers that open (SOCIAL.stickers in js/data.js with this faction rank)
     trail    a trail in your faction's colours behind your explorer
     Outfit pieces name their rank themselves: unlock: { faction: "gloom", rank: 4 }.
     The rank names are in `lands` below, one per rank.
     ===================================================================== */
  ranks: [
    { points: 0 },
    { points: 100,  items: { coin_gilded: 3 } },
    { points: 250,  items: { stardust: 3, tonic: 3 }, boost: 1.25 },
    { points: 500,  items: { coin_gilded: 5 } },
    { points: 900,  items: { incubator: 1, stardust: 4 }, boost: 1.5 },
    { points: 1400, items: { coin_relic: 1 } },
    { points: 2200, items: { coin_relic: 1, stardust: 6 }, trail: true },
    { points: 3200, items: { coin_relic: 3, ambrosia: 2 }, boost: 1.75 },
  ],
  maxBoost: 2.75,              // the faction boost never gets stronger than this, whatever adds up

  /* rank names and emblems. emblem: SVG drawn in a 64 x 64 box */
  lands: {
    gloom:  { ranks: ["Shade", "Creeper", "Howler", "Nightstalker", "Crypt Captain", "Crypt Keeper", "Dread Lord", "Monster Monarch"],
      trail: ["#8fe07a", "#9b7bd0"],
      emblem: '<path d="M27 30C23 27 20 22 19 13 9 14 1 24 1 44c4-5 9-5 12-1 2-5 7-6 10-2l6 3z" fill="#c6b0f0"/><path d="M19 13L13 41M19 13l4 27" fill="none" stroke-width="1.600"/><g transform="matrix(-1 0 0 1 64 0)"><path d="M27 30C23 27 20 22 19 13 9 14 1 24 1 44c4-5 9-5 12-1 2-5 7-6 10-2l6 3z" fill="#c6b0f0"/><path d="M19 13L13 41M19 13l4 27" fill="none" stroke-width="1.600"/></g><path d="M25 38c-1 9 3 16 7 16s8-7 7-16z" fill="#f4eefc"/><path d="M22 10l6 8h8l6-8 1 14c1 2 1 4 1 6 0 7-5 12-12 12s-12-5-12-12c0-2 0-4 1-6z" fill="#f4eefc"/><path d="M24.500 16l2.500 4-2.500 2.500zM39.500 16L37 20l2.500 2.500z" fill="#8fe07a" stroke="none"/><circle cx="27" cy="28" r="3.4" fill="#2b2233" stroke="none"/><circle cx="37" cy="28" r="3.4" fill="#2b2233" stroke="none"/><path d="M27 34.500c3 2.500 7 2.500 10 0" fill="none" stroke-width="2"/><path d="M28 36l1.500 3.800L31 36.500zM36 36l-1.500 3.800L33 36.500z" fill="#fff" stroke-width="1"/>' },
    arcane: { ranks: ["Apprentice", "Spark Caster", "Charmsmith", "Spellblade", "Hexbreaker", "Rune Warden", "Grand Sorcerer", "Archwizard"],
      trail: ["#f2a8ff", "#e2c262"],
      emblem: '<path d="M14 48L30 10l6 5 1 14 9 19z" fill="#5a2f6e"/><path d="M8 48c12-6 36-6 48 0-12 7-36 7-48 0z" fill="#7a4a92"/><path d="M19 38c7-3 17-3 23 0" stroke="#e2c262" fill="none"/><path d="M47 12l2.4 5.6L55 20l-5.600 2.400L47 28l-2.400-5.600L39 20l5.600-2.400z" fill="#e2c262"/>' },
    dragon: { ranks: ["Egg Watcher", "Hatchling Hand", "Wing Scout", "Saddle Smith", "Sky Rider", "Storm Rider", "Dragon Captain", "High Tamer"],
      trail: ["#ffb070", "#7fd8ff"],
      emblem: '<path d="M32 50C20 48 8 36 6 16c8 2 13 5 17 9 1-6 4-10 9-13 5 3 8 7 9 13 4-4 9-7 17-9-2 20-14 32-26 34z" fill="#f4e4c8"/><path d="M32 20v24M22 27l10 14M42 27L32 41" fill="none"/>' },
    pixel:  { ranks: ["Player One", "Button Masher", "Combo Kid", "Speedrunner", "Boss Beater", "Secret Finder", "High Scorer", "Final Boss"],
      trail: ["#3ad0f6", "#ffd84a"],
      emblem: '<path d="M18 20h28c8 0 12 8 12 17 0 11-9 14-14 6H20c-5 8-14 5-14-6 0-9 4-17 12-17z" fill="#f4efe6"/><path d="M20 26v10M15 31h10" fill="none"/><circle cx="42" cy="28" r="3.500" fill="#3ad0f6"/><circle cx="48" cy="34" r="3.500" fill="#ffd84a"/>' },
    hub:    { ranks: ["Stargazer", "Gatewalker", "Moonstrider", "Comet Chaser", "Star Pilot", "Ring Keeper", "Galaxy Guide", "World Walker"],
      trail: ["#fff2b0", "#9ad8ff"],
      emblem: '<circle cx="32" cy="32" r="13" fill="#2b2f6e"/><ellipse cx="32" cy="32" rx="26" ry="8" fill="none" transform="rotate(-22 32 32)"/><path d="M49 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff2b0"/><circle cx="28" cy="28" r="3" fill="#9ad8ff"/>' },
  },

  /* =====================================================================
     LEADERBOARDS
     ===================================================================== */
  boards: {
    size: 25,                  // players shown (RULES: at most 30 are read at once)
    cacheSeconds: 120,         // an open board is read again at most this often
    sendSeconds: 90,           // your own points are sent at most this often while you play (RULES: 20 at least)
    pages: 4,                  // the best faction counts up to this many x 30 of the day's (or week's) top players
    /* the Global tab's buttons. from "scores": faction points; from "players": the cards players already share */
    global: [
      { id: "points", label: "Faction points", from: "scores",  field: "t",      unit: "pts" },
      { id: "dex",    label: "Unidex",         from: "players", field: "dex",    unit: "forms" },
      { id: "caught", label: "Unis caught",    from: "players", field: "caught", unit: "caught" },
      { id: "level",  label: "Best Uni level", from: "players", field: "level",  unit: "level" },
      { id: "pvp",    label: "Friend battles", from: "players", field: "pvp",    unit: "wins" },
    ],
  },

  /* RULES: the same limits as scores/ in firestore.rules */
  rules: { maxPerDay: 700, firstTotal: 4900, writeSeconds: 20 },
};
