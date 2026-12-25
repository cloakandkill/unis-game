/* =====================================================================
   Uni-mons: FRIEND PROFILES, ALL THE SETTINGS
   =====================================================================
   What you see when you tap a friend in Social (or on the map): their
   explorer and buddy in 3D, how close you two are, and their stats.
   Change the order, the words and the look here; no other file needed.
   Guide: docs/PROFILES.md   Preview: profile.html
   Check your changes: node tools/check_profile.mjs
   Code: js/profile.js (the page and the 3D), js/social.js (the facts)
   ===================================================================== */
export const PROFILE = {
  /* 1. the parts of the page, from top to bottom. Take one out to hide it, move it to change the order.
        stage       the 3D explorer and buddy          name     name, faction rank, friend code, last seen
        actions     Chat, Battle, Trade, Gift          buddy    their buddy: level, power, types, hearts, stats
        friendship  your level together and its perks  stats    the tiles below
        manage      Remove friend, Block                                                                     */
  parts: ['stage', 'name', 'actions', 'buddy', 'friendship', 'stats', 'manage'],

  /* 2. the stat tiles, in this order. A tile hides itself when the friend's game hasn't shared that yet.
        id: level, caught, dex, pvp, points, ranked, rankedWins, vs     icon: any emoji     label: the words under it */
  stats: [
    { id: 'level',      icon: '⭐', label: 'Best Uni level' },
    { id: 'dex',        icon: '📖', label: 'Unidex' },
    { id: 'caught',     icon: '🪙', label: 'Unis caught' },
    { id: 'pvp',        icon: '⚔️', label: 'Friend battles won' },
    { id: 'points',     icon: '🚩', label: 'Faction points' },
    { id: 'ranked',     icon: '🏆', label: 'Ranked this week' },
    { id: 'rankedWins', icon: '🔥', label: 'Ranked wins this week' },
    { id: 'vs',         icon: '🤝', label: 'You vs {name}' },
  ],
  buddyStats: [['hp', 'HP', '#4fbf6a'], ['atk', 'Attack', '#e8604a'], ['def', 'Defence', '#3d8ef0'], ['spd', 'Agility', '#f0a020']],   // which bars show, their names and colours
  keepMinutes: 10,             // faction points and ranked are looked up again after this long (2 database reads each time)

  /* 3. the 3D picture on top */
  stage: {
    on: true,                  // false: the drawn pictures instead of 3D
    height: [230, 0.42, 350],   // [at least, share of the screen's height, at most], in pixels
    ground: 0.22,              // where their feet are: 0 = bottom of the picture, 1 = top
    air: 0.07,                 // free space above the taller one
    margin: 0.9,               // how much of the width they may fill
    buddySize: 0.92,           // the buddy next to the explorer (1 = as big as in a catch)
    tallest: 4.2,              // very big buddies are made this tall at most (an explorer is about 2.6)
    smallest: 0.8,             // and very small ones at least this tall
    gap: 0.1,                  // space between the two
    face: 0.22,                // how far they turn towards each other
    turnSpeed: 0.012,          // how far a finger turns them, per pixel
    views: ['both', 'player', 'buddy'],   // the buttons on the picture; [] = none
    closer: 1.12,              // how much the background grows when you look at one of them
    scenery: true,             // the painted place behind them: their faction's catch scene (false: only a sky)
    scenerySize: 1.28,         // how big it is (1 = as high as the picture)
    circle: 0.64,              // where the circle on the ground is in those paintings, from the top: it goes under their feet
    light: { sky: '#ffffff', ground: '#8890a0', soft: 1.75, sun: 1.6, from: [3, 6, 5], rim: 0.7 },
    tap: { player: ['Cheer', 'Twirl'], buddy: ['Happy'] },   // a tap plays one of these animations
    maxPixels: 1.75,           // sharpness; slow phones go down to 1 by themselves
  },

  /* 4. words. {name} = the friend, {buddy} = their buddy */
  words: {
    back: 'Friends', both: 'Both', player: '{name}', buddy: '{buddy}', turn: 'Drag to turn, tap to say hi',
    chat: 'Chat', battle: 'Battle', trade: 'Trade', gift: 'Gift', giftSent: 'Sent', openGift: 'Open their gift',
    buddyTitle: "{name}'s buddy", noBuddy: '{name} has no buddy right now.', oldCard: "{buddy}'s hearts and power show up once {name} plays the newest version.", unknownBuddy: "{name}'s buddy is new here. Reload Uni-mons to see it.",
    bond: '{level} of {name}',                    // under the buddy's hearts; {level} = the bond level, like Great friend
    friendTitle: 'You and {name}', since: 'Friends since {date}', toNext: '{n} points to {next}', top: 'The highest level!', how: 'Chat, send gifts, trade, battle and meet up to get closer.',
    perks: 'Trades cost {cost} · battle XP +{xp}% · {stickers} stickers', perkGift: ' · +{n} gift loot',
    statsTitle: 'Stats', remove: 'Remove friend', cancel: 'Cancel request', block: 'Block', waiting: 'Waiting for them to accept your request.',
  },
};
