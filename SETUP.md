# Uni-mons: setup

Everything here can be done from a phone browser. The game works without any of it in **local mode** (your progress saves on that phone only, and friends and trading are off).

## 1. Firebase (accounts, friends, chat, trading, battles, cloud saves)

You've done these already:
1. Created a Firebase project.
2. Created a **Firestore Database** in production mode.

Then:

3. **Turn on the three ways to sign in.** In the Firebase console open **Authentication > Sign-in method** and enable:
   - **Google**: tap it, turn on Enable, pick a support email, Save.
   - **Email/Password**: tap it, turn on the first switch (Email/Password). Leave "Email link" off. Save.
   - **Anonymous**: tap it, turn it on, Save. (This is "Play as guest".)
   If one of these is off, the game tells the player "...sign-in is turned off for this game" when they pick it.
   - Recommended: Authentication > Settings > **User account management > Email enumeration protection** on (it's on by default for new projects). The game already gives the same answer to "Forgot password" whether or not an email has an account.
4. **Add a web app** (skip if you already did). Project settings (the gear) > General > Your apps > the `</>` web button. Any name. Skip Firebase Hosting (the game is hosted on GitHub Pages).
5. Firebase shows a block of code with `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Keep that page open.
6. **Paste the values into `js/config.js` in this repo.** On GitHub, open `js/config.js`, tap the pencil (Edit), and replace each empty value in the `FIREBASE` block with the matching value from Firebase. Keep the quotes and commas. Then tap **Commit changes**.
   - These values are safe to have in a public repo: Firebase web config is meant to be public. The rules in step 7 are what protect players' data.
7. **Publish the security rules.** In Firebase, open Firestore Database > **Rules**, delete everything there, paste the whole contents of `firestore.rules` from this repo, and tap **Publish**.
   - **Do this again now** even if you published rules before: this version adds friend requests, chat, gifts, nearby, friendship points and friend battles, and the old rules don't allow any of them (the game would show "Couldn't ..." messages).
   - **Dec 24:** the faction leaderboards need the newest rules too (the `scores` part). Until then those boards say "This board opens soon" and everything else works.
   - What the rules protect, in short: only you can read your save and your block list; nobody can download the whole player list (search returns at most 30 cards); only the two people in a friendship can see it, chat in it, trade or battle; chat messages are limited to 300 characters and one a second; friendship points have a daily cap; the nearby feature only ever stores a rough square (about 150 m) that only that friend can read, and it expires within 20 minutes; battle moves follow a fixed turn order. `docs/SOCIAL.md` has the details and what a player who edits the page could still do.
8. **Allow the website's address for sign-in.** In Firebase, open **Authentication > Settings > Authorized domains** > **Add domain**, and add `cloakandkill.github.io`. (Without it, Google sign-in shows "This website's address isn't allowed to sign in yet".) `localhost` is there by default for testing on a computer.
9. **Indexes: nothing to do.** Every query the game makes works with Firestore's automatic indexes. (If Firebase ever shows an error with a link to "create an index", open the link and tap Create.)

When it works, a new phone first asks how to sign in (a returning player gets their online game back straight away), then asks for a name and faction; the chip at the top right of the game says **Online** instead of **Local**.

**Players and accounts**
- **Play as guest** works straight away. A guest can later open **Menu > Account > Add Google or email** and keep the same explorer and Unis.
- If that Google account or email already has its own game, the game offers to switch to it and then asks which save to keep (this phone's or the account's).
- **Sign out** is in Menu > Account. A guest who signs out can't get back into that guest account, so the game warns them first and offers to add Google or email instead.
- "Not now: play on this phone only" skips signing in; Menu > Account > Sign in brings the screen back.
- Players who were on an older version of the game were guests already: they carry on as guests, and the friends they had added each other with move over to the new friends list the first time they open the new version.

**Google sign-in notes**
- The game opens Google sign-in in a pop-up. If the browser blocks pop-ups, it switches to a full-page redirect instead. On GitHub Pages the redirect can fail in browsers that block third-party storage; Chrome on Android normally uses the pop-up, so this rarely matters. If someone can't sign in with Google, email or guest still works.

**Staying on the free plan (Spark)**: about 50,000 reads and 20,000 writes a day. A player with 10 friends uses roughly 30 reads to open the game, 1 read for each chat message, trade or battle move from a friend, 12-17 reads per search, and 30 reads to open a chat. Your group of friends will be far below the limit. The Usage tab in Firestore shows how much you use.

## 2. Developer tools

- Open them by tapping your name (top left) 7 times quickly, or holding it for about 2–3 seconds, or tapping the version line at the bottom of Menu 7 times.
- The password is **epic**. Only a scrambled version (a SHA-256 hash) is stored in `js/config.js`.
- To change it: open dev tools, tap **Make a new password**, then paste the code it gives you into `passwordHash` in `js/config.js`.
- This keeps casual players out. It isn't real security, because anyone can read a website's code.

## 3. Playing at the park (GPS)
- Allow location when the game asks. Inside the park the chip at the top says **GPS** and you move by walking; each land only spawns its own Unis.
- Away from the park the chip says **GPS · Real map**: the map is the real world around you (from OpenStreetMap, see docs/WORLDMAP.md), you move by walking, and each place spawns the land that suits it (water, parks, shops, schools, graveyards...). Set `WORLD_MAP.playAnywhere` to `false` in `js/data.js` to make GPS play work only at the park (away from it the game then just says so).
- The real map needs the phone to reach `tiles.openfreemap.org` (free map tiles, no key). Tiles are kept on the phone for a week, so places you've been load offline. Keep the small map credit (bottom right of the map) visible: the map data's licence requires it.
- If the GPS position looks shifted from the real park, adjust `GEO` in `js/data.js` (anchor point, rotation).
- **Testing GPS away from the park:** open dev tools > **World GPS (play anywhere)**. "Park around me" lays the park out around the spot where you turn it on (you start at the entrance). "All Dark Universe" (or any land) shows the real map around you in that land's colours and makes that land cover everywhere: its Unis and chests spawn around you as you walk. Egg walking counts too. It stays on (on that phone) until you tap Turn off.
- Everyone plays with live GPS. Without a location the map shows a panel that explains how to turn it on (with a **Try again** button), and no wild Unis or chests appear until the phone knows where you are. Tap-to-walk is a developer tool only (dev tools > Location > **Tap to walk (dev)**; the **My GPS** button at the top goes back to live GPS).

## 4. AR catching
- Open the game in **Chrome on Android** from its https address (GitHub Pages is https).
- **AR+** (the Uni stands on your real floor and stays put as you walk around it) needs **Google Play Services for AR** from the Play Store. Phones without it get plain **AR** (the camera picture behind the Uni).
- The first time, Chrome asks to use the camera: tap **Allow**. If you tapped Block, tap the icon left of the web address > Permissions > Camera > Allow, then tap **Try again** in the game.
- In AR+, point the phone at the floor and move it slowly; the Uni appears once the floor is found (or about 2 m ahead after a few seconds if it can't find one). If you decline the AR+ prompt, the game uses the plain camera instead.

## Camera or location not working for a player
- The first time, Uni-mons shows a panel at the bottom of the map: **Allow location and camera**. Tapping it asks for both (some phones only show the prompts after a tap).
- Anyone can tap **Menu > Check camera and location** to ask again and see what's blocked, with steps for their phone. Dev tools have the same button (**Ask for camera and location again**).
- A browser only shows a prompt while it hasn't been blocked. Once someone taps Block, no website can ask again: they have to allow it in the browser's site settings (the check shows the steps for Android Chrome, Samsung Internet, iPhone Safari and Chrome).
- Links opened inside chat or social apps use that app's own browser, which often can't use GPS or the camera: open the link in Chrome or Safari instead.

## 5. Putting it on your home screen
In Chrome, open the menu (three dots) > **Add to Home screen**. It opens full screen as **Uni-mons**.
