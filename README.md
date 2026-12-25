# Uni-mons

A GPS creature-collecting game for phones, played in the browser. Walk the five lands of the park, battle chibi **Unis**, weaken them, and catch them with an ancient coin, in 3D and in AR.

**Play:** https://cloakandkill.github.io/unis-game/ (open it in Chrome on your phone).

## What's in it
- 151 Unis across five lands, each land with its own exclusive Unis, rarity tiers and very rare shinies (1 in 4096).
- Five **Mythical** Unis (one per land): bigger, glowing and very strong; about 1 in 1,000 park spawns, park only. A shiny mythical is the rarest thing in the game.
- The **Unibox**: every Uni you own, sorted by name, type, rarity, species, land caught in, Uni Power or level, with a stats page for each (stats, moves, **Uni Power**, evolution needs and an Evolve button). In battle the Uni with the higher Agility moves first.
- Each faction draws the map its own way (Viking chart, gothic ink, Marauder-style parchment, game world map, starry Celestial), on the park map and on the real streets.
- Real GPS at the park (each land spawns its own Unis). Away from the park you play on a real-world 3D map built from OpenStreetMap data (roads, water, parks, simple 3D buildings), and each place spawns the land that suits it (water: Isle of Berk, parks: Celestial Park, shops: Super Nintendo World, schools and churches: Wizarding World, graveyards and woods: Dark Universe). Everyone plays with live GPS; tap-to-walk is a developer tool.
- 3D map with landmarks placed where the real ones stand; pinch to zoom, twist to turn, two-finger slide to tilt.
- Turn-based battles, a flick-to-throw coin catch, and **AR+** catching where the Uni stands on your real floor (Android Chrome with Google Play Services for AR), with a plain camera mode and a no-camera mode as fallbacks.
- Eggs and breeding: two Unis make an egg, the baby takes one type from each parent, and you hatch it by walking.
- Evolutions: every Uni evolves four times, starting from its classic first design (604 more forms, each with its own name, 3D model and moves), at set levels; some also need an evolution item, a time of day or walking together as buddies.
- **Amulets**: use one and Unis of one land or one type come to you for a while, at the park or at home. Fifteen to find.
- Trainer customization with outfits unlocked by challenges and rare chest finds.
- Limited-time events a few times a day, each themed to one land (Full Moon Howl, Dragon Races, Coin Rush, Spell Surge, Star Shower...), the same for every player at the same moment.
- Accounts (Google, email, or guest) and a full social side: find friends by name or friend code, friend requests, chat with stickers, daily gifts, friendship levels with perks, nearby-friend bonuses, and trades and turn-based battles with friends at any distance. Cloud saves too. All of it runs on your own free Firebase project (optional; the game plays in local mode without it).
- Hidden developer tools (password protected).

## Setting it up
See **[SETUP.md](SETUP.md)**: Firebase, the developer password, GPS and AR.

## Changing the game (no coding needed for most things)
Nearly everything a designer would tune lives in **`js/data.js`**, with notes beside each table: Unis, moves, items, types, lands, chest loot, spawn and catch tuning, eggs, outfits and challenges, landmarks. Guides:

| Guide | Covers |
|---|---|
| [docs/DESIGNER-GUIDE.md](docs/DESIGNER-GUIDE.md) | Where everything lives and the common changes |
| [docs/NEWS.md](docs/NEWS.md) | Patch notes: the News section and the pop-up after an update. **Add a line with every change players will notice** |
| [docs/BALANCE.md](docs/BALANCE.md) | Spawn rates, rarity, catch and flee odds, XP, item economy |
| [docs/MOVES.md](docs/MOVES.md) | Moves: adding one, and what it says when a Uni learns it (preview: moves.html) |
| [docs/EGGS.md](docs/EGGS.md) | Breeding, egg sizes, incubators, walking |
| [docs/EVOLUTIONS.md](docs/EVOLUTIONS.md) | Evolution lines, levels, items, time of day, the full table |
| [docs/AMULETS.md](docs/AMULETS.md) | Amulets that call Unis of a land or type: adding one, how long and how strong, where they're found, their pictures, seasonal ones |
| [docs/PROFILES.md](docs/PROFILES.md) | Friend profiles: what shows when you tap a friend, in which order, the 3D picture and the words (js/profile-data.js, preview: profile.html) |
| [docs/BUDDY.md](docs/BUDDY.md) | Buddy bond: heart levels, perks, treats, gifts, tricks and how a buddy moves (js/buddy-data.js, preview: buddy.html) |
| [docs/OUTFITS.md](docs/OUTFITS.md) | Adding clothes, accessories and challenges |
| [docs/UNIDEX.md](docs/UNIDEX.md) | The Unidex: every form's entry, order and what counts as caught |
| [docs/UNI-NAMES.md](docs/UNI-NAMES.md) | Every line's names in one list |
| [docs/ICONS.md](docs/ICONS.md) | The 2D icons, using your own drawings, and shiny colours |
| [docs/MODELS.md](docs/MODELS.md) | How every Uni looks (`js/uni-shapes.js`), building the 3D models, or using your own .glb |
| [docs/LANDMARKS.md](docs/LANDMARKS.md) | Moving or adding park landmarks |
| [docs/WORLDMAP.md](docs/WORLDMAP.md) | The real-world map: map data and its licence, biomes (which Unis live where), colours, performance |
| [docs/EVENTS.md](docs/EVENTS.md) | Limited-time land events: the schedule, adding an event, tuning |
| [docs/HOLIDAYS.md](docs/HOLIDAYS.md) | Holiday events: dates, seasonal Unis, gifts, tasks and outfits, and how to preview one |
| [docs/MYTHICALS.md](docs/MYTHICALS.md) | The five mythical Unis: odds, where they appear, adding one |
| [docs/UNIBOX.md](docs/UNIBOX.md) | The Unibox, stats pages, Uni Power, turn order, evolve prompts |
| [docs/MAP-THEMES.md](docs/MAP-THEMES.md) | Each faction's map look on the park map and the real streets |
| [docs/SOCIAL.md](docs/SOCIAL.md) | Accounts, friends, chat, gifts, nearby, friendship levels, trades, friend battles, the security rules |

## Pushing a change
1. Will players notice it? Add one line at the top of the notes in `js/patch-notes.js` ([docs/NEWS.md](docs/NEWS.md)).
2. Pull the newest `main`, then run `node tools/stamp_build.mjs` (it checks the notes and gives the push a build number).
3. Commit and push. Phones offer players the update within a few minutes, and a pop-up tells them what's new.

## Files
- `index.html` page and styles · `js/game.js` engine · `js/scenes.js` 3D views (map, battle, catch, AR) · `js/models.js` model loading and toon look · `js/outfits.js` and `js/landmarks.js` features · `js/auth.js` sign-in · `js/social.js` friends, chat, gifts, trades · `js/pvp.js` friend battles · `js/net.js` Firebase · `firestore.rules` the server's security rules · `js/config.js` settings you fill in · `models/` generated 3D models · `tools/` model generators and the balance simulator.
