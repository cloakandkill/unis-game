/* =====================================================================
   EPIC — RANKED BATTLES: SETTINGS
   ---------------------------------------------------------------------
   Everything you'd usually change about ranked battles is in this file:
   the ranks, points, weekly reset, matching, rewards, the arena crew and
   every word on the screens. Edit it on GitHub like js/data.js.
   Code: js/ranked.js (screens and online), js/ranked-ai.js (how the game
   plays a team), js/pvp.js (the battle itself).
   Guide: docs/RANKED.md · preview: ranked.html · check your changes:
   node tools/check_ranked.mjs

   Lines marked RULES are also checked by firestore.rules (ranked/ and
   rankq/). Change one here and you have to change it there too and
   publish the rules again, or the server refuses the result.
   ===================================================================== */
export const RANKED = {
  on: false,                  // false hides ranked battles everywhere (off while it is being checked)

  /* =====================================================================
     A FAIR FIGHT
     ---------------------------------------------------------------------
     Every Uni fights at the same level, and their strength is evened out.
     So a new player can beat someone with a level 60 team: types, moves
     and choices decide. Nothing here changes a player's own Unis.
     ===================================================================== */
  fair: {
    level: 50,                // everyone's Unis fight at this level
    evenOut: 0.9,             // 0 = full difference between a common and a legendary Uni, 1 = all exactly as strong
    total: 300,               // the total of the four base stats everyone is pulled towards
    team: 3,                  // Unis in a ranked team
    oneOfALine: true,         // no two Unis from the same evolution line in one team
    learnUp: true,            // a Uni below that level gets the moves it would know at that level (its own scroll moves stay)
  },

  /* =====================================================================
     THE RANKS
     ---------------------------------------------------------------------
     at       points where the rank starts. Every rank but the last has three steps (III, II, I) of 100 points
     loss     points a lost battle costs in this rank
     colours  light, main and dark color of the badge; gem = the stone in it
     weekly   what a player gets on Monday if this was their best rank of the week (items from ITEMS in js/data.js)
     You can't fall out of a rank you reached this week, so nobody is afraid to play one more.
     The outfit piece of a rank names it itself, in js/data.js: unlock: { ranked: "gold" }.
     ===================================================================== */
  tiers: [
    { id: "bronze",   name: "Bronze",   at: 0,    loss: 5,  colours: ["#f0b98a", "#b9713a", "#6e3d1c"], gem: "#ffd9a8", weekly: { coin_ancient: 6, tonic: 2 } },
    { id: "silver",   name: "Silver",   at: 300,  loss: 10, colours: ["#ffffff", "#aab8c8", "#5b6a7e"], gem: "#d8f0ff", weekly: { coin_gilded: 3, stardust: 2 } },
    { id: "gold",     name: "Gold",     at: 600,  loss: 14, colours: ["#fff2ae", "#f0b622", "#94600a"], gem: "#ff6a4a", weekly: { coin_gilded: 5, stardust: 4, tonic: 3 } },
    { id: "platinum", name: "Platinum", at: 900,  loss: 18, colours: ["#d8fff6", "#3fc4b4", "#176a68"], gem: "#eafffb", weekly: { coin_relic: 1, coin_gilded: 4, stardust: 5 } },
    { id: "diamond",  name: "Diamond",  at: 1200, loss: 22, colours: ["#e2f0ff", "#5a9cf6", "#2546a4"], gem: "#ffffff", weekly: { coin_relic: 1, coin_gilded: 6, stardust: 6, incubator: 1 } },
    { id: "legend",   name: "Legend",   at: 1500, loss: 25, colours: ["#ffe0fb", "#b455f0", "#5a1c96"], gem: "#ffd84a", weekly: { coin_relic: 2, coin_gilded: 8, ambrosia: 1, incubator: 1 } },
  ],

  /* =====================================================================
     POINTS FOR A WIN
     ---------------------------------------------------------------------
     An opponent as strong as you gives `base`. Each `per` points they are above you add 1,
     each `per` points below take 1 off, never outside min and max. A live opponent adds `live`.
     ===================================================================== */
  win: { base: 25, per: 20, min: 15, max: 35, live: 8, most: 45 },     // RULES: most = the largest win the server accepts

  /* the same opponent again on the same day: full points, then half, then nothing (wins and losses both).
     So two friends can't lift each other up the ladder. */
  again: [1, 0.5],            // RULES
  perDay: 15,                 // RULES: ranked battles that count per day. After that you can still play, for fun
  firstWin: { coin_gilded: 2, stardust: 1 },      // the first ranked win of each day
  xp: { win: 120, lose: 60 }, // XP for each Uni of your team, only from battles that count. Losing never costs Unis or items

  /* =====================================================================
     THE WEEK (starts on Monday, the same moment as FACTIONS: startHourUTC in js/factions-data.js)
     ---------------------------------------------------------------------
     A new week starts one whole rank lower than you finished, so most of your climb stays.
     Weeks you don't play don't cost anything.
     ===================================================================== */
  week: {
    drop: 300,                // RULES: points off when a new week starts
    top: 1500,                // RULES: more points than this don't carry over (a Legend starts the new week in Diamond)
    minBattles: 3,            // ranked battles you need in a week for its prizes
    minPlayers: 2,            // players a week's ladder needs before it has a winner
    /* prizes for the top of last week's ladder, on top of the rank prize. The winner also gets the pieces with unlock: { ladder: 1 } */
    top3: [{ coin_relic: 2, incubator: 1 }, { coin_relic: 1, coin_gilded: 3 }, { coin_gilded: 5, stardust: 3 }],
  },

  /* =====================================================================
     FINDING AN OPPONENT
     ===================================================================== */
  search: {
    liveFirst: 12,            // seconds the game looks for someone who is online before it also shows teams run by the game
    maxGap: 900,              // live opponents may be this many points apart (points for a win even it out)
    choices: 3,               // how many teams to choose from
    refresh: 40,              // seconds between "I'm still looking" messages. RULES: someone counts as looking for 90 seconds
    call: true,               // tell online players who play ranked that someone is looking right now
    callEvery: 10,            // minutes before the same person is announced again
  },
  live: { turnSeconds: 60 },  // RULES: time for one move against a live opponent. Out of time = the game picks for you; gone for good = you lose
  minSeconds: 20,             // RULES: a battle against a team run by the game takes at least this long

  /* how well the game plays a team: 0 = picks at random, 1 = always the strongest move. Between the two numbers by points */
  ai: { from: 0.35, to: 0.95, atPoints: 1500, switches: 0.6 },   // switches: from this skill on it also swaps out of a bad matchup

  /* =====================================================================
     THE ARENA CREW: opponents for when there aren't enough players yet
     ---------------------------------------------------------------------
     Always marked as run by the game. points = how strong they count, team = base Uni ids (js/data.js);
     three of them play, different ones each day. look = ids from OUTFITS (left out = the default outfit).
     ===================================================================== */
  crew: [
    { id: "pip",   name: "Pip",      land: "hub",    points: 60,   form: 0, team: ["boltlet", "goatling", "hermey", "bastykit"], look: { hair: "hair_curly", hairColour: "#b8442a", skin: "#ffe0c8", hat: null, top: "top_tee" } },
    { id: "marrow", name: "Marrow",  land: "gloom",  points: 220,  form: 1, team: ["vamplet", "bonebun", "pumpkid", "igorlet"], look: { hair: "hair_bob", hairColour: "#2a1d18", skin: "#e8b48c", hat: "hat_beanie", top: "top_hoodie" } },
    { id: "tilde", name: "Tilde",    land: "pixel",  points: 420,  form: 1, team: ["bitknight", "pixelpup", "bubblop", "tilebug", "lavablob"], look: { hair: "hair_spacebuns", hairColour: "#3d8ef0", skin: "#a46c44", hat: null, top: "top_tee", face: "face_glasses" } },
    { id: "bramble", name: "Bramble", land: "arcane", points: 640, form: 2, team: ["mandrook", "salamandle", "hobgob", "kelplet", "quillfox"], look: { hair: "hair_long", hairColour: "#6e4630", skin: "#7d5032", hat: "hat_wizard", top: "top_robe" } },
    { id: "torvi", name: "Torvi",    land: "dragon", points: 860,  form: 2, team: ["emberwing", "fjordfin", "yakbun", "thornscale", "stormtalon"], look: { hair: "hair_braids", hairColour: "#e8c070", skin: "#ffd9bd", hat: "hat_viking", top: "top_tunic" } },
    { id: "orrin", name: "Orrin",    land: "hub",    points: 1080, form: 3, team: ["athenowl", "cerbipup", "tridento", "yggling", "gorgie"], look: { hair: "hair_waves", hairColour: "#1a1416", skin: "#5a3a26", hat: "hat_laurel", top: "top_toga" } },
    { id: "sable", name: "Sable",    land: "gloom",  points: 1300, form: 3, team: ["wolfmoor", "phantasm", "candlewick", "bogling", "mummikin"], look: { hair: "hair_undercut", hairColour: "#e8e4dc", skin: "#c68a5c", hat: "hat_tophat", top: "top_tailcoat" } },
    { id: "vex",   name: "Vex",      land: "pixel",  points: 1550, form: 3, team: ["hiscore", "rocketbolt", "iceblock", "turbolt", "shroomkin"], look: { hair: "hair_mohawk", hairColour: "#a956f0", skin: "#e0a878", hat: null, face: "face_shades", top: "top_pixeltee" } },
  ],

  /* the button on the map (between Faction and Scores). on: false = only in the Menu and in Social */
  mapButton: { on: true, label: "Ranked" },
  ladder: { size: 25, cacheSeconds: 120 },      // players shown (at most 30), seconds before an open ladder is read again

  /* =====================================================================
     THE WORDS. {n}, {name}, {rank} and so on fill themselves in
     ===================================================================== */
  words: {
    title: "Ranked battles",
    menuSub: "{rank} · {n} points · {left} left today",
    menuNew: "Climb the weekly ladder and earn arena outfits",
    tabs: { arena: "Arena", ladder: "Ladder", rewards: "Rewards", how: "How it works" },
    find: "Find a battle", practise: "Practice battle",
    resume: "Finish your battle", resumeSub: "against {name}",
    left: "{n} of {of} ranked battles left today",
    leftNone: "That's all {of} for today. You can still play for fun; ranked counts again in {time}.",
    team: "Your ranked team", change: "Change", needTeam: "You need {n} different Unis to play ranked. Catch a few more first!",
    fair: "Everyone fights at level {level} with evened-out strength.",
    toNext: "{n} points to {rank}", top: "The highest rank. Keep climbing the ladder!", safe: "You can't fall out of {rank} this week.",
    record: "{w} won, {l} lost this week", streak: "{n} wins in a row",
    soon: "Ranked opens soon", soonSub: "The arena is being switched on. You can already pick your team and play practice battles against the arena crew.",
    local: "Play online to join", localSub: "Sign in from Menu > Account. A guest account works too. Practice battles work without one.",
    offline: "No signal", offlineSub: "Ranked battles need a connection to start. Try again in a moment.",
    // looking for someone
    looking: "Looking for an opponent...", lookingSub: "Someone who's online right now", lookers: "{n} other players looking", lookerOne: "1 other player looking",
    nobody: "Nobody's looking right now", nobodySub: "Pick a team to battle. The game plays it, not the player. If someone comes online, you'll be matched with them first.",
    byGame: "Their team, played by the game", crew: "Arena crew, played by the game", live: "Live player", again: "Second time today: half points", none: "No points: you've battled them twice today",
    winLose: "Win {win} · Lose {lose}", easier: "Easier", even: "Even", harder: "Harder",
    found: "Opponent found!", vs: "VS", starting: "Starting...",
    call: "{name} is looking for a ranked battle", join: "Join", notNow: "Not now",
    // after the battle
    win: "Victory!", loss: "Defeat", draw: "Draw", noResult: "No result", practiceWin: "You won!", practiceLoss: "You lost",
    up: "Rank up!", step: "{rank}!", kept: "You kept your place in {rank}.", unpaid: "Just for fun: this one didn't count.",
    drawSub: "Nobody won, so your points are back where they were.", mismatch: "The two games didn't agree, so this battle doesn't count. Your points are back where they were.",
    forfeitWin: "{name} left the battle.", timeoutWin: "{name} ran out of time.", gaveUp: "You gave up.", timeoutLoss: "You ran out of time.",
    confirming: "Waiting for {name}'s phone to confirm...", saving: "Saving your result...", sending: "Your result is saved here and goes online when you have signal.",
    missedWin: "You won your ranked battle against {name}!", missedLoss: "{name} won your ranked battle.", missedNone: "Your ranked battle against {name} ended without a result.",
    stillWait: "One moment: your last battle is still being confirmed.",
    unisFine: "Your Unis are fine: ranked battles never cost Unis or items.", xp: "+{n} XP for your team", first: "First win of the day!",
    next: "Next battle", back: "Back to the arena",
    giveUp: "Give up this ranked battle?", giveUpSub: "It counts as a loss ({lose} points).", giveUpFun: "This one is just for fun.",
    // ladder and rewards
    week: "This week", last: "Last week", ends: "Starts again in {time}. Everyone then begins one rank lower.", final: "The final ladder.",
    empty: "Nobody has battled yet this week. Be the first on the ladder!",
    youKeep: "You keep every piece you earn.", weekly: "Every Monday", weeklySub: "For your best rank of the week, after {n} ranked battles or more.",
    top1: "First on the ladder", top2: "Second", top3: "Third", topSub: "Finish the week at the top",
    wins: "{n} ranked wins", reach: "Reach {rank}", have: "Yours", wear: "Wear",
    lastBattles: "Your last battles", short: { win: "Won", loss: "Lost", draw: "Draw", none: "No result", fun: "for fun" },
    pickHint: "Tap the Uni that should fight here.", pick: "Pick", worn: "Looking good!",
    invites: "Tell me when someone is looking for a battle",
    how: [
      ["⚖️", "A fair fight", "Every Uni fights at level {level} and their strength is evened out. Types, moves and good choices win, not the highest level."],
      ["🌍", "Who you battle", "First the game looks for someone who's online. If nobody is, you battle another player's saved team or the arena crew. The game plays those, and it always says so."],
      ["📈", "Points", "A win gives about {base} points, more against a stronger opponent and {live} extra against a live one. A loss costs {lossMin} to {lossMax}, depending on your rank."],
      ["🔁", "The same opponent", "The second battle against someone on the same day counts half, and after that it's just for fun."],
      ["🚪", "Leaving or losing signal", "A battle starts by putting your points for a loss aside. Finish it and win, and you get them back with your win. Against a saved team you can close the game and go on later. A live opponent waits {turn} seconds for each move."],
      ["🗓️", "Every Monday", "The ladder starts again and everyone begins one rank lower than they finished. Prizes for the week wait here for you."],
      ["🛡️", "Nothing to lose", "You can't lose Unis, items or outfits here, and you can't fall out of a rank you reached this week."],
    ],
  },
};
