/* =====================================================================
   Uni-mons — REWARDS YOU CLAIM: SETTINGS
   ---------------------------------------------------------------------
   Everything that earns a reward (daily quests, faction missions, ranks,
   best faction prizes, event tasks, outfit challenges) puts it in one
   list, where it waits until the player claims it. This file holds the
   words, icons, timing, colours and sounds of
     1. the notification on the map       (alert)
     2. the red marks and the Claim bar   (marks, bar)
     3. the reward splash                 (splash)
     4. each kind of reward               (sources)
   What each reward IS stays where it was: QUESTS in js/data.js,
   js/factions-data.js, js/events.js, js/holidays-data.js, OUTFITS.
   Code: js/rewards.js · guide: docs/REWARDS.md · preview: rewards.html
   In the words below {n} is a number and {name} a name.
   ===================================================================== */
export const REWARDS = {
  /* 1. ---------- the notification at the top of the map ----------
     Waits while anything else is on screen (a battle, a catch, a menu, the tutorial).
     Several rewards share one notification. */
  alert: {
    on: true,
    seconds: 9,                // how long it stays (the red marks stay until you claim)
    quietSeconds: 1.2,         // the map has to be free this long first
    remind: true,              // once each time the game opens, if something is still waiting
    button: "Claim",           // opens the right menu
    many: "{n} rewards to claim",
    remindOne: "A reward is waiting for you",
    remindMany: "{n} rewards are waiting for you",
    sound: "chest",            // a sound from SOUND.sfx in js/data.js ("" for none)
  },

  /* 2. ---------- red marks and the bar with Claim all ---------- */
  marks: { menu: true, max: 99 },   // menu: the number on the Menu button. The Faction button's mark: mapButton.mark in js/factions-data.js
  bar: { one: "1 reward to claim", many: "{n} rewards to claim", all: "Claim all", claim: "Claim", claimed: "Claimed" },
  secret: "A surprise inside",       // shown instead of the items for rewards that are wrapped (your buddy's gift)
  menu: { name: "{n} to claim", title: "Rewards to claim", empty: "Nothing to claim right now. Finish quests, missions and event tasks to fill this up." },

  /* 3. ---------- the reward splash ---------- */
  splash: {
    title: "Rewards!",
    titleOne: "Reward!",
    from: "From",              // "From 2 daily quests and 1 faction mission"
    points: "+{n} faction points",
    pointsNote: "Already counted for {name}",
    skip: "Tap to skip",
    done: "Great!",
    wear: "Wear it", worn: "Wearing it",
    popMs: 150,                // time between two things popping in
    maxMs: 2200,               // never longer than this altogether, however much there is
    colours: ["#ffd84a", "#ff7ab8", "#7fd8ff", "#8fe07a", "#c6a0ff"],   // confetti
    confetti: 26,              // pieces (0 = none; none for players who asked their phone for less motion)
    sounds: { open: "win", item: "tap", outfit: "caught", rank: "levelUp", points: "item" },
  },

  /* 4. ---------- the kinds of reward ----------
       one, many   what the notification and the splash call them ({n} = how many)
       icon        an emoji for lists and the notification
       short       one word for it, when several kinds are listed together
       earlier     the name of the bundle that keeps unclaimed rewards from past days or events
       auto        true: no claiming, it's paid straight away with a short message
     A new kind: add a line here, then follow "Add a new kind of reward" in docs/REWARDS.md. */
  sources: {
    quests:     { icon: "📜", short: "quests", one: "Daily quest done",        many: "{n} daily quests done",       count: ["daily quest", "daily quests"],             earlier: "Daily quests from earlier days", auto: false },
    streak:     { icon: "🔥", short: "streak", one: "Quest streak reward",     many: "{n} quest streak rewards",    count: ["streak reward", "streak rewards"],         earlier: "Streak rewards from earlier days", auto: false },
    missions:   { icon: "🚩", short: "missions", one: "Faction mission done",    many: "{n} faction missions done",   count: ["faction mission", "faction missions"],     earlier: "Missions from earlier days", auto: false },
    ranks:      { icon: "⭐", short: "ranks", one: "New faction rank",        many: "{n} new faction ranks",       count: ["faction rank", "faction ranks"],           earlier: "Earlier ranks", auto: false },
    best:       { icon: "👑", short: "prizes", one: "Best faction prize",      many: "{n} best faction prizes",     count: ["best faction prize", "best faction prizes"], earlier: "Prizes from earlier days", auto: false },
    guards:     { icon: "🛡", short: "guard duty", one: "Your guard brought something", many: "{n} rewards from your guards", count: ["guard duty", "guard duties"], earlier: "Guard duty on earlier days", auto: false },
    events:     { icon: "🎉", short: "events", one: "Event task done",         many: "{n} event tasks done",        count: ["event task", "event tasks"],               earlier: "Tasks from past events", auto: false },
    line:       { icon: "🎟️", short: "line prizes", one: "A prize from today's line", many: "{n} prizes from today's line", count: ["line prize", "line prizes"], earlier: "Prizes from earlier lines", auto: false },   // Line Mode, js/line-data.js
    buddy:      { icon: "🎁", short: "buddy gifts", one: "Your buddy found a gift",  many: "{n} gifts from your buddy",  count: ["buddy gift", "buddy gifts"],               earlier: "Buddy gifts from earlier days", auto: false },
    bond:       { icon: "💗", short: "bond levels", one: "You and your buddy grew closer", many: "{n} new bond levels", count: ["bond level", "bond levels"],               earlier: "Earlier bond levels", auto: false },
    challenges: { icon: "👕", short: "outfits", one: "Outfit challenge done",   many: "{n} outfit challenges done",  count: ["outfit challenge", "outfit challenges"],   earlier: "Earlier challenges", auto: false },
    ranked:     { icon: "⚔️", short: "ranked", one: "Ranked reward",           many: "{n} ranked rewards",          count: ["ranked reward", "ranked rewards"],         earlier: "Earlier ranked rewards", auto: false },
  },
};
