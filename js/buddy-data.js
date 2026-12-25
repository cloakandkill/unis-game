/* =====================================================================
   Uni-mons: BUDDY BOND, ALL THE SETTINGS
   =====================================================================
   Players feed, pet and play with their buddy Uni. That earns hearts,
   hearts raise the bond level, and each level brings a perk, a trick and
   a reward. A buddy that knows you also finds you a gift each day.

   This one file holds: 1 the levels, 2 what gives hearts, 3 the perks,
   4 food, 5 who likes what, 6 gifts, 7 games and tricks, 8 how a buddy
   moves, 9 the words, 10 the look of the screen, 11 the sounds.
   Guide: docs/BUDDY.md   Preview: buddy.html
   Check your changes: node tools/check_buddy.mjs
   Code: js/buddy.js (rules), js/buddy-room.js (the screen), js/buddy-mark.js (the bubble on the map)

   Good to know
     · Hearts belong to one Uni (saved on it as `bond`). They stay when it evolves, when you pick another
       buddy and when you trade it. Nothing ever takes hearts away.
     · A day off costs nothing. The Uni even saves up a few extra hearts for you (away).
     · Lower a level's `hearts` and players who already have that many get the level the next time they earn one.
     · In the words, {name} is the Uni's name. Items are ids from ITEMS in js/data.js or from `treats` below;
       "amulet:any" is a random amulet.
   ===================================================================== */
const BUDDY = {
  on: true,                    // false: no buddy screen, no hearts, no gifts (hearts already earned stay saved)
  mapButton: true,             // the round button with your buddy's face on the map
  resetHour: 0,                // the hour (player's own time) a new buddy day starts; 0 = midnight

  /* 1. ---------- bond levels ----------
       hearts   how many hearts in all to reach it (always going up)
       perk     an id from `perks` below (each one works from this level on)
       reward   items for reaching it, once for each Uni                                    */
  levels: [
    { name: "New buddy",      hearts: 0 },
    { name: "Friend",         hearts: 5,   perk: "gifts",  reward: { treat_honey: 2, coin_ancient: 5 } },
    { name: "Good friend",    hearts: 25,  perk: "nose",   reward: { treat_mochi: 1, stardust: 2 } },
    { name: "Great friend",   hearts: 60,  perk: "rest",   reward: { coin_gilded: 5, stardust: 3 } },
    { name: "Best friend",    hearts: 120, perk: "hangon", reward: { treat_cake: 1, "amulet:any": 1, stardust: 4 } },
    { name: "Forever friend", hearts: 220, perk: "golden", reward: { coin_relic: 3, treat_cake: 2, ambrosia: 1 } },
  ],

  /* 2. ---------- what gives hearts ----------
       hearts   hearts each time (feeding: from the food, see 4)
       times    how many times a day it counts, for each Uni. After that you can still do it, just for fun
       km       walk this far together for one time      every: this many wins for one time
       icon, name: the little chips on the buddy screen      tip: what a tap on the chip says    */
  care: {
    hello: { icon: "👋", name: "Hello",  hearts: 1, times: 1,            tip: "Visit {name} once a day for a heart." },
    feed:  { icon: "🍪", name: "Food",   times: 3,                       tip: "Feed {name} up to 3 times a day. Food it loves gives an extra heart." },
    pet:   { icon: "🖐️", name: "Petting", hearts: 1, times: 2,            tip: "Rub {name} with your finger until it's happy." },
    play:  { icon: "🎾", name: "Play",   hearts: 1, times: 2,            tip: "Play a game or do a trick together." },
    walk:  { icon: "👟", name: "Walk",   hearts: 1, times: 4, km: 0.5,   tip: "Every 500 m you walk together is a heart." },
    win:   { icon: "⚔️", name: "Battles", hearts: 1, times: 2, every: 2,  tip: "Every 2 battles you win while it's your buddy is a heart. Auto battles count." },
    photo: { icon: "📷", name: "Photo",  hearts: 1, times: 1,            tip: "Take an AR photo while it's your buddy." },
  },
  /* days you didn't play: extra hearts on your next hello, never fewer. perDay: 0 turns it off */
  away: { perDay: 1, max: 5 },

  /* 3. ---------- perks ----------
     They only work for your current buddy. None of them does anything in friend battles, against land
     leaders or against group bosses, so those stay fair. `text` is what players read.          */
  perks: {
    gifts:  { icon: "🎁", name: "Finds gifts",  text: "Once a day, after 3 hearts together, it finds you a gift." },
    nose:   { icon: "👃", name: "Treat nose",   text: "Sometimes it sniffs out a treat after you win a battle.", chance: 0.12 },
    rest:   { icon: "💤", name: "Quick rest",   text: "It gets its HP back twice as fast while you explore.", speed: 2 },
    hangon: { icon: "💪", name: "Hangs on",     text: "Once a day, a hit that would knock it out in a wild battle leaves it with 1 HP.", perDay: 1 },
    golden: { icon: "💛", name: "Golden heart", text: "A golden heart by its name, little hearts as it follows you, and bigger gifts." },
  },

  /* 4. ---------- food ----------
     treats: new items (they join ITEMS, so chests, quests and rewards can use their ids).
       rarity    common, uncommon, rare, epic, legendary
       model     its 3D shape: cookie, pepper, strips, melon, drops, bun, mochi, cake, berry, fish, tart, cup
       svg       its picture, drawn on a 40 x 40 grid
       chest     how often it turns up when a chest holds a treat (0: never)      land: only in that land's chests   */
  treats: {
    treat_crunch: { name: "Trail Crunch", rarity: "common", colour: "#d89a4a", model: "cookie", chest: 40, desc: "A crunchy snack for your buddy. Every Uni eats these.",
      svg: `<circle cx="20" cy="21" r="14" fill="#d89a4a" stroke="#1e1a24" stroke-width="2"/><path d="M9 17A13 13 0 0 1 20 9.500" stroke="#f4c884" stroke-width="2.600" fill="none" stroke-linecap="round"/><g fill="#6a3f24"><circle cx="16" cy="18" r="2.300"/><circle cx="25" cy="17" r="2"/><circle cx="20" cy="26" r="2.400"/><circle cx="27" cy="25" r="1.600"/><circle cx="12.500" cy="25" r="1.600"/></g>` },
    treat_honey: { name: "Honey Bun", rarity: "uncommon", colour: "#f0b03a", model: "bun", chest: 12, desc: "Soft, sticky and sweet. Arcane and Divine Unis love it.",
      svg: `<path d="M5 27C5 15 35 15 35 27C35 34 5 34 5 27Z" fill="#c9803a" stroke="#1e1a24" stroke-width="2"/><path d="M8 22C10 13 30 13 32 22C32 27 28 25 27 28C26 31 23 30 22 26C20 24 17 25 16 28C15 30 12 29 12 26C11 24 8 25 8 22Z" fill="#ffc94a" stroke="#1e1a24" stroke-width="1.600"/><path d="M14 18Q17 16 21 16" stroke="#fff3c0" stroke-width="2.200" fill="none" stroke-linecap="round"/>` },
    treat_pepper: { name: "Pepper Puffs", rarity: "uncommon", colour: "#f0482e", model: "pepper", chest: 12, desc: "They tingle, then they sparkle. Fire Unis love them.",
      svg: `<path d="M22 11C32 12 35 22 29 30C25 35 14 36 7 33C15 32 16 28 15 22C14 15 17 11 22 11Z" fill="#f0482e" stroke="#1e1a24" stroke-width="2"/><path d="M22 12C20 8 23 5 27 4" stroke="#3a8a3a" stroke-width="3.400" fill="none" stroke-linecap="round"/><path d="M16 12C19 9 26 9 29 14C25 13 20 13 16 12Z" fill="#4aa84a" stroke="#1e1a24" stroke-width="1.500"/><path d="M27 18Q29 23 26 27" stroke="#ffb09a" stroke-width="2.200" fill="none" stroke-linecap="round"/>` },
    treat_strips: { name: "Smoky Strips", rarity: "uncommon", colour: "#a85a3a", model: "strips", chest: 12, desc: "Chewy and savoury. Water, Earth and Beast Unis love them.",
      svg: `<g stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"><path d="M7 30C11 25 8 19 13 14C16 10 19 9 22 7L26 12C21 15 21 18 18 22C15 27 17 31 12 34Z" fill="#a85a3a"/><path d="M17 33C22 28 20 23 25 18C28 15 31 14 33 12L37 17C32 20 32 24 28 28C25 31 26 34 22 36Z" fill="#c4724a"/></g><path d="M13 27Q14 21 20 13M23 30Q24 25 31 18" stroke="#f0c0a0" stroke-width="1.800" fill="none" stroke-linecap="round"/>` },
    treat_melon: { name: "Dew Melon", rarity: "uncommon", colour: "#5ac86a", model: "melon", chest: 12, desc: "Cool and juicy. Nature and Wind Unis love it.",
      svg: `<path d="M4 17A16 16 0 0 0 36 17Z" fill="#3a9a4a" stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"/><path d="M7.500 17.500A12.500 12.500 0 0 0 32.500 17.500Z" fill="#d8f4b0"/><path d="M10 17.500A10 10 0 0 0 30 17.500Z" fill="#ff8a9a"/><g fill="#1e1a24"><ellipse cx="16" cy="21" rx="1" ry="1.600"/><ellipse cx="20" cy="24" rx="1" ry="1.600"/><ellipse cx="24" cy="21" rx="1" ry="1.600"/></g>` },
    treat_fizz: { name: "Fizzy Drops", rarity: "uncommon", colour: "#a06af0", model: "drops", chest: 12, desc: "Pop, zing, wow. Shadow and Pixel Unis love them.",
      svg: `<g stroke="#1e1a24" stroke-width="2"><circle cx="14" cy="16" r="8" fill="#a06af0"/><circle cx="27" cy="18" r="6.500" fill="#5ad0e8"/><circle cx="20" cy="28" r="7.500" fill="#ff7ab8"/></g><g fill="#fff" opacity=".85"><circle cx="11.500" cy="13.500" r="2"/><circle cx="25" cy="16" r="1.600"/><circle cx="17.500" cy="25.500" r="1.900"/></g><circle cx="33" cy="9" r="1.800" fill="#ffe14a"/><circle cx="6" cy="29" r="1.600" fill="#ffe14a"/>` },
    treat_mochi: { name: "Moon Mochi", rarity: "rare", colour: "#e8dcff", model: "mochi", chest: 4, desc: "Squishy little moons. Every Uni loves them.",
      svg: `<g stroke="#1e1a24" stroke-width="2"><path d="M4 27C4 18 20 18 20 27C20 33 4 33 4 27Z" fill="#f8d0e0"/><path d="M20 27C20 18 36 18 36 27C36 33 20 33 20 27Z" fill="#cfe8c0"/><path d="M11 19C11 9 29 9 29 19C29 26 11 26 11 19Z" fill="#f4eeff"/></g><path d="M16 16.500Q17.500 13.500 21 13.500" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M22 16.500a2.600 2.600 0 1 0 2.400 3.600a2 2 0 0 1 -2.400 -3.600" fill="#f0c84a"/>` },
    treat_cake: { name: "Rainbow Cake", rarity: "epic", colour: "#ff9ad0", model: "cake", chest: 1, desc: "A party in seven layers. The best treat there is.",
      svg: `<path d="M6 17L30 10L35 17V32H6Z" fill="#fff6ea" stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"/><g stroke-width="2.600"><path d="M7 21H34" stroke="#ff6a7a"/><path d="M7 23.800H34" stroke="#ffb04a"/><path d="M7 26.500H34" stroke="#ffe14a"/><path d="M7 29H34" stroke="#5ac86a"/></g><path d="M6 17L30 10L35 17Z" fill="#ff9ad0" stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"/><path d="M35 17V32H6V17" fill="none" stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"/><circle cx="22" cy="9.500" r="3.600" fill="#e8402a" stroke="#1e1a24" stroke-width="1.600"/>` },
  },
  /* everything a buddy eats, from the first card to the last.
       taste    sweet, spicy, savoury, fresh, zingy, plain (nobody's favourite) or any (everyone's favourite)
       hearts   hearts for eating it; a Uni that loves the taste gives `lovedBonus` more           */
  foods: {
    treat_crunch: { taste: "plain",   hearts: 1 },
    berry:        { taste: "sweet",   hearts: 1, model: "berry" },
    treat_honey:  { taste: "sweet",   hearts: 1 },
    treat_pepper: { taste: "spicy",   hearts: 1 },
    treat_strips: { taste: "savoury", hearts: 1 },
    treat_melon:  { taste: "fresh",   hearts: 1 },
    treat_fizz:   { taste: "zingy",   hearts: 1 },
    bouncyberry:  { taste: "zingy",   hearts: 1, model: "berry" },
    fish:         { taste: "savoury", hearts: 1, model: "fish" },
    tart:         { taste: "sweet",   hearts: 1, model: "tart" },
    tea:          { taste: "fresh",   hearts: 1, model: "cup" },
    treat_mochi:  { taste: "any",     hearts: 2 },
    ambrosia:     { taste: "any",     hearts: 3, model: "tart" },
    treat_cake:   { taste: "any",     hearts: 4 },
  },
  lovedBonus: 1,
  chest: { chance: 0.45, n: [1, 2] },                       // how often a chest also holds treats, and how many
  firstVisit: { treat_crunch: 5, treat_honey: 1, treat_pepper: 1, treat_strips: 1, treat_melon: 1, treat_fizz: 1 },   // one time, for every player
  emptyBag: { treat_crunch: 2 },                            // once a day, for a player with nothing to feed their buddy

  /* 5. ---------- who likes what ---------- */
  /* the taste a Uni loves comes from its first type */
  tastes: { fire: "spicy", water: "savoury", earth: "savoury", beast: "savoury", nature: "fresh", wind: "fresh", arcane: "sweet", divine: "sweet", shadow: "zingy", pixel: "zingy" },
  tasteNames: { sweet: "sweet", spicy: "spicy", savoury: "savoury", fresh: "fresh", zingy: "zingy" },
  /* each Uni has one favourite spot to be petted (picked for good when you get it, only from parts its body has).
     Rubbing it there counts double, and the words change once you've found it */
  spots: { head: "the top of its head", ears: "its ears", chin: "its chin", belly: "its belly", back: "its back", tail: "its tail", wings: "its wings", feet: "its feet" },

  /* 6. ---------- the daily gift ----------
       needHearts   hearts together today before it goes looking
       picks        how many things are in it, by bond level (0 to 5)
       finds        what it can hold: item, [fewest, most], weight (higher = more often), from this bond level on
       treasure     now and then, on top of the rest: chance by bond level, and one of these
       places       where it found it, by the land you're in (any: everywhere)                      */
  gift: {
    needHearts: 3,
    picks: [0, 1, 1, 2, 2, 3],
    finds: [
      { item: "coin_ancient", n: [2, 4], weight: 24, level: 1 },
      { item: "treat_crunch", n: [2, 3], weight: 14, level: 1 },
      { item: "berry",        n: [1, 2], weight: 10, level: 1 },
      { item: "tonic",        n: [1, 2], weight: 10, level: 1 },
      { item: "treat_honey",  n: [1, 2], weight: 5,  level: 1 },
      { item: "treat_pepper", n: [1, 2], weight: 5,  level: 1 },
      { item: "treat_strips", n: [1, 2], weight: 5,  level: 1 },
      { item: "treat_melon",  n: [1, 2], weight: 5,  level: 1 },
      { item: "treat_fizz",   n: [1, 2], weight: 5,  level: 1 },
      { item: "stardust",     n: [1, 2], weight: 12, level: 2 },
      { item: "coin_gilded",  n: [1, 2], weight: 10, level: 2 },
      { item: "feather",      n: [1, 1], weight: 6,  level: 2 },
      { item: "lure",         n: [1, 1], weight: 5,  level: 3 },
      { item: "treat_mochi",  n: [1, 1], weight: 6,  level: 3 },
      { item: "elixir",       n: [1, 1], weight: 4,  level: 4 },
    ],
    treasure: { chance: [0, 0.02, 0.04, 0.06, 0.08, 0.12], items: [{ coin_relic: 1 }, { treat_cake: 1 }, { "amulet:any": 1 }, { ambrosia: 1 }] },
    title: "{name} found this {place}",
    places: {
      any:    ["behind a bench", "under a pile of leaves", "in a puddle", "next to a lamp post", "in its favourite hiding place", "right behind you"],
      gloom:  ["under a crooked gravestone", "in a cobweb", "at the foot of the manor"],
      dragon: ["under a longship", "in a warm dragon nest", "washed up on the rocks"],
      arcane: ["inside a dusty cauldron", "between two spell books", "behind a crooked chimney"],
      pixel:  ["on top of a very high block", "behind a green pipe", "one jump away"],
      hub:    ["in the carousel's shadow", "where a star fell", "under a glowing fountain"],
    },
  },

  /* 7. ---------- games and tricks ---------- */
  games: {
    ball:    { icon: "🎾", name: "Catch",   text: "Flick the ball up. Can {name} catch it in the air?", throws: 3 },
    bubbles: { icon: "🫧", name: "Bubbles", text: "Tap a bubble and {name} jumps for it.", seconds: 20, every: 0.62, goldEvery: 9, goldWorth: 3 },
  },
  /* tricks a buddy learns: from this bond level on; `icon` an emoji for its card; `moves` is a list of moves (see 8) */
  tricks: [
    { id: "wave", icon: "👋",  name: "Say hi", level: 0, moves: [{ do: "clip", clip: "Happy", s: 1, sound: "cry" }, { do: "nod", s: 0.5, times: 2 }] },
    { id: "spin", icon: "🌀",  name: "Spin",   level: 1, moves: [{ do: "squash", s: 0.18, by: 0.2 }, { do: "spin", s: 0.75, turns: 2, up: 0.5, sound: "whoosh" }, { do: "squash", s: 0.16, by: 0.16, stars: 6 }] },
    { id: "roll", icon: "🛞",  name: "Roll",   level: 2, moves: [{ do: "squash", s: 0.16, by: 0.25 }, { do: "roll", s: 0.9, turns: 1, sound: "whoosh" }, { do: "clip", clip: "Happy", s: 0.7, stars: 6 }] },
    { id: "flip", icon: "🤸",  name: "Backflip", level: 3, moves: [{ do: "squash", s: 0.24, by: 0.3 }, { do: "flip", s: 0.8, turns: 1, up: 1.5, sound: "boing" }, { do: "squash", s: 0.2, by: 0.24, stars: 10 }] },
    { id: "dance", icon: "🎶", name: "Dance",  level: 4, moves: [{ do: "step", s: 0.4, x: 0.5, up: 0.25, sound: "note1" }, { do: "step", s: 0.4, x: -0.5, up: 0.25, sound: "note2" }, { do: "sway", s: 0.8, by: 0.3, times: 2, sound: "note3" }, { do: "spin", s: 0.55, turns: 1, up: 0.35, sound: "note4" }, { do: "sway", s: 0.6, by: 0.3, times: 2, sound: "note1" }, { do: "jump", s: 0.5, up: 0.8, stars: 12, sound: "note5" }] },
    { id: "heart", icon: "💖", name: "Heart show", level: 5, moves: [{ do: "squash", s: 0.2, by: 0.25 }, { do: "spin", s: 0.8, turns: 2, up: 1.3, sound: "note3", hearts: 10 }, { do: "flip", s: 0.7, turns: -1, up: 1.1, sound: "boing", hearts: 10 }, { do: "nuzzle", s: 1.3, eyes: 0, hearts: 14, sound: "cry" }] },
  ],

  /* 8. ---------- how a buddy moves ----------
     Reactions are lists of moves, played one after the other. A move:
       do      jump (up, times) · spin (turns, up) · flip (turns, up) · roll (turns) · step (x, z, up) · sway (by, times)
               nod (times) · shake (times) · tilt (by) · squash (by) · nuzzle (it comes close) · clip (clip: Happy, Walk, Attack, Hit, Idle) · wait
       s       how many seconds        up: how high        eyes: 0 closed, 1 open
       hearts, stars, crumbs   how many fly off        sound: a name from `sounds` or from SOUND.sfx, or "cry" for its own voice  */
  reactions: {
    hello:  [{ do: "jump", s: 0.7, up: 0.7, times: 2, sound: "cry", hearts: 5 }, { do: "clip", clip: "Happy", s: 0.9 }],
    again:  [{ do: "jump", s: 0.4, up: 0.35, sound: "cry" }],
    away:   [{ do: "jump", s: 1, up: 0.9, times: 3, sound: "cry", hearts: 8 }, { do: "nuzzle", s: 1.1, eyes: 0, hearts: 8 }],
    ate:    [{ do: "clip", clip: "Happy", s: 0.9, hearts: 3, sound: "heart" }],
    loved:  [{ do: "shake", s: 0.35, times: 3, sound: "cry" }, { do: "jump", s: 0.9, up: 0.8, times: 2, hearts: 10, sound: "heart" }, { do: "spin", s: 0.5, turns: 1, up: 0.3, stars: 5 }],
    pet:    [{ do: "nuzzle", s: 1.1, eyes: 0, hearts: 8, sound: "heart" }],
    spot:   [{ do: "sway", s: 0.7, by: 0.22, times: 3, eyes: 0, hearts: 6, sound: "purr" }, { do: "jump", s: 0.8, up: 0.6, times: 2, hearts: 10, sound: "cry" }],
    full:   [{ do: "shake", s: 0.5, times: 2 }],
    caught: [{ do: "jump", s: 0.5, up: 0.4, stars: 8, sound: "cry" }],
    fetch:  [{ do: "nod", s: 0.35, times: 1, sound: "cry" }],
    won:    [{ do: "clip", clip: "Happy", s: 0.9, stars: 10, hearts: 4, sound: "cry" }],
    gift:   [{ do: "nod", s: 0.5, times: 2, sound: "cry" }],
    opened: [{ do: "jump", s: 0.8, up: 0.6, times: 2, stars: 14 }],
    level:  [{ do: "spin", s: 0.7, turns: 2, up: 0.9, hearts: 14, sound: "cry" }, { do: "clip", clip: "Happy", s: 1.1, hearts: 10 }],
    /* a quick poke, by the part you touch */
    poke: {
      head:  [{ do: "tilt", s: 0.6, by: 0.35 }],
      ears:  [{ do: "shake", s: 0.45, times: 3 }],
      chin:  [{ do: "nod", s: 0.5, times: 1, eyes: 0 }],
      belly: [{ do: "squash", s: 0.4, by: 0.14, times: 2, sound: "giggle" }],
      back:  [{ do: "sway", s: 0.5, by: 0.14, times: 2 }],
      tail:  [{ do: "spin", s: 0.55, turns: 1, up: 0.15, sound: "whoosh" }],
      wings: [{ do: "jump", s: 0.55, up: 0.6 }],
      feet:  [{ do: "jump", s: 0.55, up: 0.25, times: 3, sound: "giggle" }],
    },
    /* now and then, when nothing happens: one of these every so many seconds */
    idle: { every: [5, 10], list: [
      [{ do: "tilt", s: 1.1, by: 0.28 }], [{ do: "tilt", s: 1.1, by: -0.28 }], [{ do: "jump", s: 0.45, up: 0.25 }],
      [{ do: "squash", s: 1, by: -0.07, eyes: 0 }], [{ do: "shake", s: 0.5, times: 3 }], [{ do: "sway", s: 1.4, by: 0.08, times: 2 }],
    ] },
  },
  petting: {
    rub: 240,          // pixels of rubbing for one "pet" (a slow stroke across a Uni is about 100)
    tick: 60,          // a little heart and a purr every so many pixels...
    first: 48,         // ...and the first one this much sooner, so the very first stroke shows
    hold: 80,          // a finger that only rests on the Uni counts as this many pixels a second (0: it has to move)
    spotBoost: 2,      // the favourite spot counts this many times as much
    reach: 18,         // a thumb is wide: a touch this many pixels beside the Uni still counts
    meter: true,       // the heart above your finger that fills up
    vibrate: true,     // a tiny buzz with each purr, on phones that can
  },

  /* 9. ---------- words ---------- */
  words: {
    title: "Buddy", feed: "Feed", play: "Play", friendship: "Friendship", done: "Done", open: "Open the gift", openShort: "Open", newLevel: "New!", photo: "AR photo", close: "Back to the map",
    menu: "Feed, pet and play with {name}", menuGift: "{name} has something for you", noBuddy: "Catch a Uni first, then it can be your buddy.",
    playWith: "Play with {name}", bondWith: "Your bond",
    toNext: "{have} / {need}", max: "{have} hearts",
    hello: ["{name} came running!", "{name} is so happy to see you!", "Hello, {name}!"],
    away: "{name} saved up {n} extra hearts for you!",
    first: "This is {name}. Rub it with your finger, or give it something to eat.",
    hints: ["Rub {name} with your finger to pet it.", "{name} loves {taste} food.", "Every Uni has a favourite spot. Can you find it?", "Walking together gives hearts too.", "Drag next to {name} to turn it around."],
    spotHint: "{name} loves {spot} being petted.",
    ate: ["Yum! {name} liked that.", "Munch, munch. All gone!"], loved: ["{name} loves it!", "That's {name}'s favourite!"],
    full: "{name} is full for today, and very happy about it.",
    pet: ["{name} melts under your hand.", "{name} wants you to never stop."], spot: "You found it! {name} loves {spot} being petted.",
    petDone: "{name} has had all its petting hearts today, but it still loves it.", playDone: "No more play hearts today, but {name} would go again!",
    noFood: "Your bag has no food. Treats come from chests and from your buddy's gifts.", freeFood: "{name} had a snack hidden away. Here, share it!",
    firstFood: "A bag of treats for you and {name}. You'll find more in chests.",
    ball: ["Flick the ball up!", "Caught in the air!", "{name} brought it back.", "{n} of {of} caught in the air!"],
    bubbles: ["Tap a bubble!", "{n} bubbles!", "{n} bubbles, your best yet!"],
    gift: "{name} found something for you!", learned: "New trick: {trick}", levelUp: "{name} is your {level}!", claim: "Claim",
    today: "Today", perHeart: "1 heart", hearts: "{n} hearts", locked: "At {level}",
    perksTitle: "What your bond brings", tricksTitle: "Tricks", dayTitle: "Hearts today", aboutTitle: "About {name}",
    loves: "Loves {taste} food", spotKnown: "Favourite spot: {spot}", spotUnknown: "Favourite spot: not found yet",
    keep: "Hearts stay for good, also when {name} evolves, when you choose another buddy and when you trade it. A day off never costs any.",
    change: "Choose another buddy", changeTitle: "Who's your buddy?", hangon: "{name} hung on so you wouldn't have to worry!", nose: "{name} sniffed out {item}!",
    release: "You have {n} hearts together.", ar: "Pet", arPet: ["{name} loves being petted.", "+{n} heart"],
  },

  /* 10. ---------- the look of the buddy screen ---------- */
  room: {
    scene: "here",             // "here": the painted scene of the land you're in, "home": always the Uni's own land
    distance: 4.4,             // how far away your buddy stands (smaller = bigger on the screen)
    height: [1.85, 2.8],       // the smallest and tallest a Uni is shown (small ones are made a little bigger, giants smaller)
    widest: 0.86,              // how much of the screen's width a Uni may fill, wings and all
    heart: "#ff5a8a", heartGold: "#ffc93a", bits: 1,   // colours; bits: 0.5 = half as many hearts and stars, 0 = none
  },
  map: { mark: true, tapReach: 1.7, trailEvery: 0.55 },   // mark: a gift bubble over your buddy on the map; tapReach: how close a tap has to be; trailEvery: seconds between the golden friend's hearts

  /* quests that join the daily quests (same fields as QUESTS.pool in js/data.js) */
  quests: [
    { id: "buddyHearts", text: "Earn {n} hearts with your buddy", stat: "buddyHearts", n: [3, 6], easy: true, reward: { treat_crunch: 2, treat_mochi: 1 } },
    { id: "buddyFeed",   text: "Feed your buddy {n} times",       stat: "buddyFed",    n: [2, 3], easy: true, weight: 0.7, reward: { treat_honey: 1, coin_ancient: 3 } },
  ],

  /* 11. ---------- sounds (same recipes as SOUND.sfx in js/data.js, docs/SOUND.md) ---------- */
  sounds: {
    purr:   [{ wave: "triangle", from: 74, to: 66, dur: 0.1, vol: 0.34 }, { at: 0.11, wave: "triangle", from: 72, to: 62, dur: 0.1, vol: 0.3 }, { at: 0.22, wave: "triangle", from: 76, to: 66, dur: 0.1, vol: 0.32 }],
    munch:  [{ wave: "noise", filter: ["bandpass", 1500, 1.4], dur: 0.07, vol: 0.4 }, { at: 0.07, wave: "noise", filter: ["bandpass", 900, 1.4], dur: 0.06, vol: 0.32 }],
    heart:  [{ instr: "celesta", note: 88, dur: 0.12, vol: 0.32 }, { at: 0.09, instr: "celesta", note: 93, dur: 0.3, vol: 0.34 }],
    pop:    [{ wave: "sine", from: 520, to: 1300, dur: 0.07, vol: 0.34 }, { at: 0.03, wave: "noise", filter: ["highpass", 3200], dur: 0.05, vol: 0.16 }],
    boing:  [{ wave: "sine", from: 190, to: 620, dur: 0.22, vol: 0.34 }],
    whoosh: [{ wave: "noise", filter: ["bandpass", 1100, 0.9], dur: 0.32, vol: 0.2, attack: 0.1 }],
    giggle: [{ wave: "sine", from: 900, to: 1150, dur: 0.07, vol: 0.2 }, { at: 0.1, wave: "sine", from: 980, to: 1240, dur: 0.07, vol: 0.2 }, { at: 0.2, wave: "sine", from: 1060, to: 1320, dur: 0.09, vol: 0.2 }],
    bounce: [{ wave: "sine", from: 260, to: 120, dur: 0.1, vol: 0.3 }],
    note1:  [{ instr: "pluck", note: 72, dur: 0.25, vol: 0.4 }], note2: [{ instr: "pluck", note: 76, dur: 0.25, vol: 0.4 }], note3: [{ instr: "pluck", note: 79, dur: 0.25, vol: 0.4 }, { at: 0.2, instr: "pluck", note: 76, dur: 0.25, vol: 0.36 }],
    note4:  [{ instr: "pluck", note: 81, dur: 0.25, vol: 0.4 }], note5: [{ instr: "bell", note: 84, dur: 0.6, vol: 0.4 }],
  },
};

/* ---- nothing to edit below: the treats, sounds and quests join the game's own lists ---- */
if (typeof ITEMS !== "undefined") for (const [id, t] of Object.entries(BUDDY.treats)) if (!ITEMS[id]) ITEMS[id] = { kind: "treat", icon: "treat", ...t };
if (typeof SOUND !== "undefined") for (const [id, s] of Object.entries(BUDDY.sounds)) if (SOUND.sfx && !SOUND.sfx[id]) SOUND.sfx[id] = s;
if (typeof QUESTS !== "undefined" && BUDDY.on) for (const q of BUDDY.quests) if (!QUESTS.pool.some((x) => x.id === q.id)) QUESTS.pool.push(q);
