# EPIC: setup

Everything here can be done from a phone browser. The game works without any of it in **local mode** (your progress saves on that phone only, and friends and trading are off).

## 1. Firebase (friends, trading, cloud saves)

You've done these already:
1. Created a Firebase project.
2. Turned on **Authentication > Sign-in method > Anonymous**.
3. Created a **Firestore Database** in production mode.

Then:

4. **Add a web app.** In the Firebase console, open Project settings (the gear) > General > Your apps > the `</>` web button. Give it any name. Skip Firebase Hosting (the game is hosted on GitHub Pages).
5. Firebase then shows a block of code with `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Keep that page open.
6. **Paste the values into `js/config.js` in this repo.** On GitHub, open `js/config.js`, tap the pencil (Edit), and replace each empty value in the `FIREBASE` block with the matching value from Firebase. Keep the quotes and commas. Then tap **Commit changes**.
   - These values are safe to have in a public repo: Firebase web config is meant to be public. The rules in step 7 are what protect players' data.
7. **Set the security rules.** In Firebase, open Firestore Database > **Rules**, delete what's there, paste the whole contents of `firestore.rules` from this repo, and tap **Publish**. If you published rules from an older copy of this repo, paste them again: the game now asks only for the trades you're part of, and the old rules also refused every trainer-card write.
   - What the rules protect: only you can read or change your save; only the two players in a trade can see it; offers only go between friends (both added each other); an offer can be answered once; nobody can change someone else's card or friend list.
   - What they can't stop: the game runs on each phone, so a player who edits the page could still give themselves items or offer a made-up Uni. Fine for friends; not for prizes.
8. **Allow the website's address.** In Firebase, open Authentication > Settings > **Authorized domains** > Add domain, and add `cloakandkill.github.io`.

When it works, the chip at the top right of the game says **Online** instead of **Local**.

## 2. Developer tools

- Open them by tapping your name (top left) 7 times quickly, or holding it for about 2–3 seconds, or tapping the version line at the bottom of Menu 7 times.
- The password is **epic**. Only a scrambled version (a SHA-256 hash) is stored in `js/config.js`.
- To change it: open dev tools, tap **Make a new password**, then paste the code it gives you into `passwordHash` in `js/config.js`.
- This keeps casual players out. It isn't real security, because anyone can read a website's code.

## 3. Playing at the park (GPS)
- Allow location when the game asks. Inside the park the chip at the top says **GPS** and you move by walking; each land only spawns its own Unis.
- Away from the park the chip says **GPS · Real map**: the map is the real world around you (from OpenStreetMap, see docs/WORLDMAP.md), you move by walking, and each place spawns the land that suits it (water, parks, shops, schools, graveyards...). Set `WORLD_MAP.playAnywhere` to `false` in `js/data.js` to go back to tap-to-walk **Explore** on the park map away from the park.
- The real map needs the phone to reach `tiles.openfreemap.org` (free map tiles, no key). Tiles are kept on the phone for a week, so places you've been load offline. Keep the small map credit (bottom right of the map) visible: the map data's licence requires it.
- If the GPS position looks shifted from the real park, adjust `GEO` in `js/data.js` (anchor point, rotation).
- **Testing GPS away from the park:** open dev tools > **World GPS (play anywhere)**. "Park around me" lays the park out around the spot where you turn it on (you start at the entrance). "All Dark Universe" (or any land) shows the real map around you in that land's colours and makes that land cover everywhere: its Unis and chests spawn around you as you walk. Egg walking counts too. It stays on (on that phone) until you tap Turn off.
- If you turn location off for the site, the game switches to Explore (tap to walk). Turn it back on in Chrome (icon left of the address > Permissions > Location) and reload.

## 4. AR catching
- Open the game in **Chrome on Android** from its https address (GitHub Pages is https).
- **AR+** (the Uni stands on your real floor and stays put as you walk around it) needs **Google Play Services for AR** from the Play Store. Phones without it get plain **AR** (the camera picture behind the Uni).
- The first time, Chrome asks to use the camera: tap **Allow**. If you tapped Block, tap the icon left of the web address > Permissions > Camera > Allow, then tap **Try again** in the game.
- In AR+, point the phone at the floor and move it slowly; the Uni appears once the floor is found (or about 2 m ahead after a few seconds if it can't find one). If you decline the AR+ prompt, the game uses the plain camera instead.

## 5. Putting it on your home screen
In Chrome, open the menu (three dots) > **Add to Home screen**. It opens full screen as **EPIC**.
