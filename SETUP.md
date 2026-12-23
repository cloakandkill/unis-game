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
7. **Set the security rules.** In Firebase, open Firestore Database > **Rules**, delete what's there, paste the whole contents of `firestore.rules` from this repo, and tap **Publish**.
8. **Allow the website's address.** In Firebase, open Authentication > Settings > **Authorized domains** > Add domain, and add `cloakandkill.github.io`.

When it works, the chip at the top right of the game says **Online** instead of **Local**.

## 2. Developer tools

- Open them by pressing and holding your name (top left) for about 3 seconds, or by tapping the version line at the bottom of Menu 7 times.
- The password is **epic**. Only a scrambled version (a SHA-256 hash) is stored in `js/config.js`.
- To change it: open dev tools, tap **Make a new password**, then paste the code it gives you into `passwordHash` in `js/config.js`.
- This keeps casual players out. It isn't real security, because anyone can read a website's code.
