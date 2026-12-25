# The game's name and icon

The game is called **Uni-mons** (it was called Uni-mons until Dec 25, 2026). The creatures are still **Unis**,
and the first set is still **Epic Universe Series 1**, because that name is about the park.

## Change the name

1. Open `js/data.js` and find, near the top:

   ```js
   const GAME = { name: "Uni-mons", iconText: "Uni" };
   ```

   `name` is what players see everywhere inside the game: the title screen, the sign-in screen, the loading
   screen, the "new version" bar, the "What's new" pop-up, prompts like "Open Uni-mons in your phone's browser",
   the friend code share, the photo corner and photo file names, and the build line in the Menu.

2. Run, from the repo root:

   ```
   node tools/rename_game.mjs --from "Uni-mons"
   ```

   (`--from` is the old name.) A few files can't read the setting, and this copies the new name into them:
   the home screen file (`manifest.webmanifest`), the page titles, the notification words (`js/notify-data.js`),
   the phone's notification worker (`push-worker.js`), the guides in `docs/`, and the header comments.
   `node tools/rename_game.mjs --check` changes nothing and only tells you what is out of date.

3. Add a News line in `js/patch-notes.js`, then `node tools/stamp_build.mjs` as usual.

**Never change** when renaming: storage keys (`epic.something`), database paths, the Firebase settings and rules,
the notification sender's name (`epic-notify`, `wrangler.jsonc`, `sender/`), code names like `EPIC_BUILD`,
the repo, or the web address. Players would lose their saves or sign-ins. The tool leaves all of these alone.

## The icon

The icon is the word `GAME.iconText` ("Uni") in gold, in the game's own font (Fredoka), on the purple night.

1. Change `iconText` in `js/data.js` (keep it short: 2 to 4 letters reads best at small sizes).
2. Run `python3 tools/make_icons.py` (needs `pip install fonttools` and `rsvg-convert`).
3. Look at `icons/preview.png`: every size side by side, in a square, a circle and an iPhone-style shape.

The script writes every size the site uses:

| File | Used for |
|---|---|
| `icons/icon-192.png`, `icons/icon-512.png` | Home screen icon, rounded corners (manifest, `purpose: any`) |
| `icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` | Android home screen: full square, Android cuts its own shape (manifest, `purpose: maskable`) |
| `icons/icon-180.png` | iPhone home screen (the iPhone rounds it) |
| `icons/favicon-32.png` | The browser tab |
| `icons/badge-96.png` | The small white mark in Android's notification bar |
| `icons/icon.svg`, `icons/icon-maskable.svg`, `icons/badge.svg` | The sources, if you'd rather edit them by hand |

Colours, the font weight and how big the word is are at the top of `tools/make_icons.py` (`COLOURS`, `WEIGHT`, `SAFE`).
`SAFE` keeps the word inside the circle that Android never cuts, so a round icon shows the whole word.
To use your own picture instead, save PNGs with the same names and sizes over these files.

## Phones that already have the game on the home screen

- **Android (Chrome):** Chrome checks the home screen file now and then when the app is opened (about once a day)
  and updates the name and icon by itself. It may ask once to confirm the new icon. Saves stay, because the
  web address and start page didn't change.
- **iPhone:** the iPhone keeps the name and icon from when it was added. To see the new ones, remove it from the
  Home Screen and add it again from Safari (Share > Add to Home Screen). **Sign in first (Menu > Account):** an
  iPhone keeps a Home Screen app's save with its icon, so removing the icon deletes a guest save. A signed-in
  player gets everything back by signing in again on the new icon.
