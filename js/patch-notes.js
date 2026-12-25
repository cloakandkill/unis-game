/* =====================================================================
   Uni-mons: PATCH NOTES (Menu > News, and the "What's new" pop-up after an update)

   TO ADD A NOTE: copy this line, paste it right under "NEWEST NOTES GO HERE", change the words:

patchNote({ id: "shorter_eggs", day: "2026-12-26", kind: "better", title: "Eggs hatch sooner", text: "Small eggs now hatch after half a kilometre of walking." });

   id     any short name nobody has used yet. Players see each id once, so never change or reuse one.
   day    the day it goes live, year-month-day.
   kind   "new", "better" or "fix" (the coloured label; see NEWS_SETTINGS.kinds).
   title  a few words (up to 60 letters).
   text   one or two plain sentences for players (up to 260 letters).

   Rules that keep this file safe when several people edit it at once:
     - One note = one line. Never split a note over several lines.
     - Inside the words use ' or \" instead of a plain ".
     - Write for players: no developer tools, passwords, friend codes, player names or links.
   Then run  node tools/check_news.mjs  (tools/stamp_build.mjs runs it too, and stops if a note is broken).
   Guide: docs/NEWS.md. Code: js/news.js.
   ===================================================================== */
const NEWS_SETTINGS = {
  on: true,                 // false hides the News section and the pop-up
  popup: {
    on: true,               // false: no pop-up after updates, News stays in the Menu
    title: "What's new in {game}",   // {game} becomes the game's name (GAME.name in js/data.js)
    sub: "{n} since you last played",     // {n} becomes "1 change" or "4 changes"
    firstSub: "The latest changes",       // for players whose game is from before News existed
    firstShows: 6,          // how many of the newest notes those players get in their first pop-up
    settleSeconds: 1.5,     // the map must have been quiet this long (no battle, catch, tutorial, menu) before it shows
    button: "Got it",
    allButton: "All patch notes",
  },
  quietText: "You're on the newest version of {game}.",   // short message after an update that has nothing unread ("" = say nothing)
  section: { title: "News", sub: "Patch notes: what changed in each update", daysOpen: 2 },   // daysOpen: how many days start unfolded
  kinds: {
    new:    { label: "New",    colour: "#2f8f4e" },
    better: { label: "Better", colour: "#2f6fd0" },
    fix:    { label: "Fixed",  colour: "#b4532a" },
  },
};
const PATCH_NOTES = [];
const patchNote = (n) => { PATCH_NOTES.push(n); };

/* ---------- NEWEST NOTES GO HERE (one line each, newest at the top) ---------- */
patchNote({ id: "move_info", day: "2026-12-25", kind: "better", title: "See what every move does", text: "When a Uni can learn a new move, the screen now shows what it does next to the four moves it knows: power, how often it hits and any extra effect. Tap the one to forget, then confirm." });
patchNote({ id: "tap_walk_friends", day: "2026-12-25", kind: "fix", title: "Friends show up where they walked to", text: "When a friend moves by tapping the map, you now see their explorer where they walked to, not where their phone is. The Nearby and exact spot switches in Social still decide who sees whom." });
patchNote({ id: "notifications_closed", day: "2026-12-25", kind: "better", title: "Notifications reach closed phones", text: "Friends, trades and landmarks can now reach you with the game closed. iPhones can get them too: add Uni-mons to your Home Screen, open it there, then switch them on in Menu > Settings > Notifications." });
patchNote({ id: "icon_coin", day: "2026-12-25", kind: "better", title: "The gold coin icon is back", text: "The home screen icon is the gold spiral coin again, now with Uni under it. Android phones swap it by themselves within about a day." });
patchNote({ id: "renamed_unimons", day: "2026-12-25", kind: "new", title: "EPIC is now Uni-mons", text: "The game has a new name and a new icon. Your Unis, saves and friends are all still here. On an iPhone, sign in first, then add it to your Home Screen again to see the new icon." });
patchNote({ id: "friend_profiles", day: "2026-12-25", kind: "new", title: "Visit your friends' profiles", text: "Tap a friend in Social to see their explorer and buddy in 3D. Turn them, tap them to say hi, and see the buddy's hearts, your friendship and their stats." });
patchNote({ id: "notifications", day: "2026-12-25", kind: "new", title: "Notifications", text: "Switch them on in Menu > Settings to hear about friends, trades, landmarks, eggs, your buddy, rewards and events. You pick the kinds, how many a day and quiet hours. iPhones can't get them yet, but that's being worked on." });
patchNote({ id: "five_guards", day: "2026-12-25", kind: "new", title: "Five guards for every flag", text: "Walk to a landmark your faction holds and add your own Uni as a guard. Up to five players can stand guard together, wild Unis fill the empty places, and you can see whose guard each one is." });
patchNote({ id: "landmarks_open", day: "2026-12-25", kind: "new", title: "Landmarks and ranked are open", text: "Beat a landmark's guards and your faction's flag goes up on everyone's map. Ranked battles now count for points, and new faction missions send you after landmarks. See Menu > Landmarks and Menu > Ranked battles." });
patchNote({ id: "buddy_petting_fix", day: "2026-12-25", kind: "fix", title: "Petting your buddy works now", text: "Petting didn't count at all, sorry! Rub your buddy or rest a finger on it: a heart above your finger fills up, and when it's full you've earned a heart." });
patchNote({ id: "ranked_battles", day: "2026-12-25", kind: "new", title: "Ranked battles and a weekly ladder", text: "Pick three Unis and climb from Bronze to Legend. Everyone fights at level 50, so new players can win too. Eight arena outfit pieces can only be earned here. Find it in the Menu and on the map. Points open soon; practice battles work now." });
patchNote({ id: "buddy_bond", day: "2026-12-25", kind: "new", title: "Get closer to your buddy", text: "Tap the round button with your buddy's face to feed it, pet it and play. You earn hearts together, and good friends learn tricks, help you out and find you a gift every day. There's a bag of treats waiting for you." });
patchNote({ id: "takeovers_soon", day: "2026-12-25", kind: "new", title: "Coming soon: battle for landmarks", text: "Soon you can beat a landmark's guards, fly your faction's flag on everyone's map and leave a copy of a Uni on guard, in the park and near home. Read how it works in Menu > Landmarks. It opens by itself." });
patchNote({ id: "line_mode", day: "2026-12-25", kind: "new", title: "Line Mode: play while you wait", text: "Tap Line on the map for five one-minute games, one per land. Stars move your team up today's line, past prizes and five new Unis that only turn up there. It pauses when you walk, and in the park the line is longer." });
patchNote({ id: "trade_finder", day: "2026-12-24", kind: "better", title: "Search and sort when you trade", text: "Picking a Uni to trade now has a search bar, every sort and filters. Search by name, type, land, rarity or shiny. Each card shows power, types and rarity, and you confirm before it goes. The Unibox has the same slim bar." });
patchNote({ id: "team_swap", day: "2026-12-24", kind: "better", title: "Swap your team in two taps", text: "Your team now sits at the top of the Unibox: tap one of them, then tap who takes its place, or another team Uni to trade places. The Team page has Swap buttons too, and you can undo a swap. Fainted Unis no longer go missing from the Unibox list." });
patchNote({ id: "dressing_room", day: "2026-12-24", kind: "new", title: "A new Customize screen", text: "Turn your explorer around, tap a piece to wear it, try on pieces you have not earned yet, mix any color, save 12 looks, undo, or roll the dice. Scroll down and more of your wardrobe fits on the screen." });
patchNote({ id: "wardrobe_check", day: "2026-12-24", kind: "fix", title: "Every outfit piece looked over", text: "All 421 pieces were checked from every side and in every color. Glasses, masks and face paint fit the face again, shoes, trousers and hair ties are rebuilt, and patterns on hats and shirts are crisp." });
patchNote({ id: "drawn_players", day: "2026-12-24", kind: "better", title: "Drawn player icons are back", text: "The little drawn explorers are back in your name chip, friends, chats and leaderboards, now with every hairstyle, hat, beard, face and pair of wings you can wear." });
patchNote({ id: "hair_pictures", day: "2026-12-24", kind: "fix", title: "Missing hairstyle pictures", text: "Hairstyles and beards showed an empty circle instead of a picture when you earned them and in Customize. Every outfit piece now shows its picture right away." });
patchNote({ id: "item_rarity", day: "2026-12-25", kind: "new", title: "Item rarities", text: "Every item in your Bag now shows how rare it is, from Common to Legendary, with its own color and symbol. Chests show it too, and the Bag lists common items first." });
patchNote({ id: "hair_54", day: "2026-12-24", kind: "new", title: "54 hairstyles", text: "Locs, box braids, cornrows, afros, fades, twists, buns, bobs, long waves and more in Customize. Most are free, and seven special ones come from new challenges." });
patchNote({ id: "face_shapes", day: "2026-12-24", kind: "new", title: "Choose your face", text: "New tabs in Customize for eyes, brows, mouths, marks and beards, and twice as many skin, hair and eye colors." });
patchNote({ id: "explorer_remade", day: "2026-12-24", kind: "better", title: "Explorers look better everywhere", text: "A new head, hands and softer shading, hair that swings, and hats that sit on your hair instead of hiding it. Portraits now show what you really wear." });
patchNote({ id: "dex_tidy_rows", day: "2026-12-24", kind: "better", title: "A tidier Unidex", text: "Each land is now one clean list that ends with its Mythical. Leader Unis and group bosses share the row just above it." });
patchNote({ id: "claim_rewards", day: "2026-12-24", kind: "new", title: "Claim your rewards", text: "Finished daily quests, faction missions, ranks, event tasks and outfit challenges now wait for you. A notification shows you where, and Claim all opens everything in one big reveal. Nothing expires." });
patchNote({ id: "mythical_cards", day: "2026-12-24", kind: "better", title: "Mythicals shine again", text: "Each Mythical has its own glowing card in the Unidex, even before you meet it, and a new Mythicals button takes you there. They shine in the Unibox and on their pages too, and shiny ones most of all." });
patchNote({ id: "open_battle_boxes", day: "2026-12-24", kind: "new", title: "Tap a battle box to open it", text: "Tap your box or your opponent's in a battle to see everything in full: type names, rarity, Uni Power, HP and XP. Tap it again to make it small. Works in friend battles too." });
patchNote({ id: "tidy_unis", day: "2026-12-24", kind: "fix", title: "Tidier Unis", text: "Scarves, collars, helmets, veils and curls now fit about 300 Uni forms properly, clouds and lanterns no longer sink into the ground, chests lost their black bands, and the Unidex pictures match." });
patchNote({ id: "whole_land_name", day: "2026-12-24", kind: "fix", title: "Full land names", text: "The name of the land you're in always shows in full at the top of the map, even on small phones with a long explorer name." });
patchNote({ id: "neat_layers", day: "2026-12-24", kind: "fix", title: "Outfits fit together", text: "Trousers stay under coats and in boots, hair stays under hats, and wings, banners and packs lean clear of hoods. Glasses, goggles and masks have proper straps, and the fur hood has its ears on top." });
patchNote({ id: "classic_colours", day: "2026-12-24", kind: "fix", title: "Cleaner Unis and outfits", text: "Tails, horns and scarves of the classic first forms show their own colors instead of black, and smiles, badges and seams no longer have a thin extra line around them." });
patchNote({ id: "true_colours", day: "2026-12-24", kind: "fix", title: "Outfits show their real colours", text: "The Christmas hat is red again. Sleeves, straps, horns, fur trims and many other outfit parts that showed up black now have their proper colors, on you and on your friends." });
patchNote({ id: "faction_button", day: "2026-12-24", kind: "new", title: "Factions on the map", text: "Your faction's icon is now a button on the map, with the leaderboards right under it. A red mark tells you when you've finished a mission or won something." });
patchNote({ id: "dark_buttons", day: "2026-12-24", kind: "fix", title: "Clearer buttons in dark mode", text: "The Menu icon and the other map buttons are easy to see again in dark mode, on every map." });
patchNote({ id: "photo_floor", day: "2026-12-25", kind: "better", title: "AR photos on the real floor", text: "On Android phones with AR, your Unis now stand on the real floor and stay put as you move. On other phones, tilt to look around and use the Floor slider so their feet touch the ground." });
patchNote({ id: "slim_battle_boxes", day: "2026-12-24", kind: "better", title: "Slimmer battle boxes", text: "The info boxes are much smaller and stay out of the way, so you can see every opponent, small ones too. Each box shows Uni Power in a yellow tag, and the small line under the text has rarity, types and who moves first." });
patchNote({ id: "holiday_year", day: "2026-12-24", kind: "new", title: "A whole year of holidays", text: "Ten more holiday events are on the way, each with five event-only Unis and new outfits. See the dates in Menu > Events. First up: the Countdown Carnival on December 31." });
patchNote({ id: "monster_bat", day: "2026-12-24", kind: "better", title: "A bat for the Monsters", text: "The Monster faction has a new icon: a bat. It's on the Monster medal and champion banner too." });
patchNote({ id: "series_1", day: "2026-12-24", kind: "new", title: "Epic Universe Series 1", text: "The Unis of the five lands are now a set with its own name: Epic Universe Series 1. The title is in the Unidex, and the Unibox has a new Set sort. Nothing you've caught changes." });
patchNote({ id: "factions", day: "2026-12-24", kind: "new", title: "Faction points and missions", text: "Almost everything you do now scores points for your faction. Do 3 daily and 3 weekly missions too, and raise your faction rank for outfits, stickers and more that only your faction can get. Look in Menu > Faction." });
patchNote({ id: "best_faction", day: "2026-12-24", kind: "new", title: "The best faction wins", text: "Every day and every week the faction with the best score is crowned. Its players get prizes and more Unis of their own land, and the week's winners get a banner to wear." });
patchNote({ id: "leaderboards", day: "2026-12-24", kind: "new", title: "Leaderboards", text: "See who's on top in Menu > Leaderboards: everyone, your faction, or just this week." });
patchNote({ id: "coin_guide", day: "2026-12-24", kind: "better", title: "Know your best coin", text: "While catching, a tick on the coin button means it's your best coin for this Uni, and an arrow means a better one is in your bag. Tap it to see all your coins ranked." });
patchNote({ id: "winterlight", day: "2026-12-24", kind: "new", title: "Winterlight Festival", text: "Until December 30: five winter Unis that only appear now, Festive Gifts on the map, and 17 winter outfit pieces from gifts and tasks. It works anywhere, not just in the park. Tap the event button for details." });
patchNote({ id: "left_park_msg", day: "2026-12-24", kind: "fix", title: "No more park message every time you open the game", text: "The 'left the park' message now shows only when you walk out of the park, not each time you open the game somewhere else." });
patchNote({ id: "amulets", day: "2026-12-24", kind: "new", title: "Amulets that call Unis", text: "Use an amulet and extra Unis of one land or one type come to you for 30 to 45 minutes, wherever you play. Everyone gets one free. Find more in chests, daily quests and boss fights." });
patchNote({ id: "news", day: "2026-12-24", kind: "new", title: "News and patch notes", text: "Menu > News lists what changed in every update. After you reload for an update, a pop-up shows everything that's new since you last played." });
patchNote({ id: "map_top", day: "2026-12-24", kind: "better", title: "Clearer map and catch screens", text: "The full land name shows at the top right, the compass sits just under your name, and the catch circle is always in front of the Uni." });
patchNote({ id: "forms_count", day: "2026-12-24", kind: "better", title: "Every form counts", text: "Each evolution now counts as its own Uni in challenges, daily quests and event tasks." });
patchNote({ id: "unidex_forms", day: "2026-12-24", kind: "better", title: "A Unidex entry for every form", text: "Every evolution has its own entry and its own name, in evolution order in the Unidex and the Unibox. A Uni's stats page shows its whole evolution chain." });
patchNote({ id: "classics", day: "2026-12-24", kind: "new", title: "Classic Unis are back", text: "The first Uni designs return as a new first form, so most Unis now have five forms. Young wild Unis, new starters and hatched eggs begin as classics." });
patchNote({ id: "uni_icons", day: "2026-12-24", kind: "new", title: "Uni icons", text: "Every Uni has its own drawn icon in your lists, and shinies have an icon in their shiny colors." });
patchNote({ id: "ar_uni_back", day: "2026-12-24", kind: "fix", title: "The Uni stays after AR", text: "Switching between AR and normal catching no longer makes the Uni disappear." });
patchNote({ id: "iphone_panels", day: "2026-12-24", kind: "fix", title: "Panels fit on iPhone", text: "The close button at the top of long panels stays on the screen in Safari." });
patchNote({ id: "facing", day: "2026-12-24", kind: "better", title: "Face to face battles", text: "Your Uni now faces its opponent, and wide Unis make room so you can see both." });
patchNote({ id: "battle_scenes", day: "2026-12-24", kind: "new", title: "Painted battle scenes", text: "Battles and catches have a moving, painted background for each of the five lands, with special ones for land leaders and group bosses." });
patchNote({ id: "new_looks", day: "2026-12-24", kind: "better", title: "New Uni looks", text: "Every Uni and evolution got a new 3D body, face, details and way of moving." });
patchNote({ id: "tutorial", day: "2026-12-24", kind: "new", title: "Tutorial with Pip", text: "New players get a short walk-through of a first catch and a first win. Play it again any time in Menu > Settings." });
patchNote({ id: "ar_photo", day: "2026-12-24", kind: "new", title: "AR photo mode", text: "Pose your team and your explorer in the real world, then save or share the picture. It's in Menu, under Today, and on every Uni's page." });
patchNote({ id: "daily_quests", day: "2026-12-24", kind: "new", title: "Daily quests", text: "Three quests a day with rewards and a streak, wherever you play. You can swap one a day. Find them in Menu, under Today." });
patchNote({ id: "sound", day: "2026-12-24", kind: "new", title: "Sound and music", text: "Music for each land and for battles, a cry for every Uni, and sound effects. Set the volume in Menu > Settings." });
patchNote({ id: "battle_effects", day: "2026-12-23", kind: "new", title: "Battle effects", text: "Moves can now burn, poison, paralyse, freeze or put a Uni to sleep, in every kind of battle." });
patchNote({ id: "outside_park", day: "2026-12-23", kind: "new", title: "The whole game outside the park", text: "Healing springs and group boss platforms now appear on the real map near you. Mythicals, land leaders and one Legendary per land are still found only in the park." });
patchNote({ id: "monster_outfits", day: "2026-12-23", kind: "new", title: "Eight monster outfits", text: "Dress up as the count, the monster hunter, the stitched creature, the bride, the phantom, the lab assistant, the werewolf or the swamp monster. Look for pieces in Dark Universe." });
patchNote({ id: "auto_battle", day: "2026-12-23", kind: "new", title: "Auto battle", text: "Tap the crossed swords and your buddy runs over to fight wild Unis near you while you walk. It leaves shinies, Mythicals and Unis you've never caught for you." });
patchNote({ id: "land_sets", day: "2026-12-23", kind: "new", title: "An outfit set for each land", text: "Six matching pieces per land, from that land's chests, leader and challenges. The Customize screen shows how far along each set is." });
patchNote({ id: "friends_on_map", day: "2026-12-23", kind: "new", title: "Friends on the map", text: "Friends who are nearby stand on the map in their outfit with their buddy, when you both have Nearby on. You can also choose to share your exact spot for a while." });
patchNote({ id: "eggs_faster", day: "2026-12-23", kind: "better", title: "Easier eggs", text: "Small, Big and Giant eggs hatch after 1, 2.5 or 5 km of walking, or 6, 12 or 24 hours in an incubator. Unis no longer need a rest after breeding." });
patchNote({ id: "bigger_lands", day: "2026-12-23", kind: "better", title: "Bigger lands, more chests", text: "All five park lands reach further, so walking near an edge no longer puts you off the paths. Chests show up more often and stay longer." });
patchNote({ id: "no_overlap", day: "2026-12-23", kind: "fix", title: "A tidier screen", text: "Buttons, bars and long names on the map, in lists and in battles no longer cover each other on narrow phones." });
patchNote({ id: "group_bosses", day: "2026-12-23", kind: "new", title: "Group bosses", text: "Walk to a glowing platform and fight a boss together. Everyone's hits count on one HP bar, and winners get a try at catching the boss's Uni." });
patchNote({ id: "healing", day: "2026-12-23", kind: "better", title: "Healing made easier", text: "The carousel heals your team any time and from twice as far. If your whole team faints, half of them can get back up after 30 seconds, wherever you are." });
patchNote({ id: "land_leaders", day: "2026-12-23", kind: "new", title: "Five land leaders", text: "Challenge the leader of each land in the park for a badge, outfit pieces and a chance at a Uni only they have. Win four badges to face the last one." });
patchNote({ id: "smoother_map", day: "2026-12-23", kind: "fix", title: "Smoother map", text: "Your explorer glides as you walk instead of jumping about, and wild Unis no longer snap back to where they started." });
patchNote({ id: "shared_world", day: "2026-12-23", kind: "new", title: "One shared world", text: "Everyone sees the same wild Unis and chests in the same places, and they're still there after a reload. Shinies and Mythicals are different for each player." });
patchNote({ id: "battle_info", day: "2026-12-23", kind: "better", title: "Know before you hit", text: "Battles show each Uni's types, and every move shows roughly how much damage it will do." });
patchNote({ id: "trade_popups", day: "2026-12-23", kind: "new", title: "Trade offers pop up", text: "When a friend offers a trade you see it right away, or as soon as your battle is over." });
patchNote({ id: "unibox", day: "2026-12-23", kind: "new", title: "The Unibox", text: "See every Uni you own in one place: sort, search, and open a stats page with its moves and Uni Power. In battle, the Uni with more Agility now goes first." });
patchNote({ id: "mythicals", day: "2026-12-23", kind: "new", title: "Mythical Unis", text: "Five very rare, very strong Unis, one for each land. They only appear in the park." });
patchNote({ id: "real_map", day: "2026-12-23", kind: "new", title: "Play on real streets", text: "Away from the park, the game uses a 3D map of the real world around you, drawn in your faction's style. Different kinds of places attract Unis from different lands." });
patchNote({ id: "social", day: "2026-12-23", kind: "new", title: "Friends, chat, trades and battles", text: "Sign in to find friends, chat, send daily gifts, and trade or battle from anywhere. Your game is saved online too." });
patchNote({ id: "evolutions", day: "2026-12-23", kind: "new", title: "Evolutions", text: "Unis evolve as they level up. Some also need a special item, the right time of day or a walk together as buddies." });
patchNote({ id: "land_events", day: "2026-12-23", kind: "new", title: "Land events", text: "A few times a day, one land holds an event with more of certain Unis, special chests and tasks. It's the same for everyone at the same moment." });
patchNote({ id: "first_version", day: "2026-12-23", kind: "new", title: "The game begins", text: "Five lands to explore, Unis to battle and catch in 3D or AR, eggs to hatch by walking, and outfits for your explorer." });
