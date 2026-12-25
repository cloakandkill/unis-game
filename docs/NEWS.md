# News: patch notes and the "What's new" pop-up

Players read what changed in **Menu > News**. After an update, a pop-up shows them everything that's new since they last played.

All the notes and settings are in **`js/patch-notes.js`**.

## Add a note

1. Open `js/patch-notes.js` and find **NEWEST NOTES GO HERE**.
2. Paste one line right under it and change the words:

   ```js
   patchNote({ id: "shorter_eggs", day: "2026-12-26", kind: "better", title: "Eggs hatch sooner", text: "Small eggs now hatch after half a kilometre of walking." });
   ```

3. Run `node tools/stamp_build.mjs` as for every push. It checks the notes first and says in plain words what to fix. Then commit and push.

Editing on GitHub from a phone works too: add the line, commit, and the website updates in a minute or two. The game leaves out a note with a missing title or a wrong day. A typo in the line itself (a lost quote or comma) hides News until it's fixed, and the rest of the game keeps working.

| Part | What it is |
|---|---|
| `id` | A short name nobody has used yet (letters, numbers, `_`). Players see each id once. |
| `day` | The day it goes live, like `2026-12-26`. Notes are grouped by day, newest first. |
| `kind` | `new`, `better` or `fix`: the coloured label. |
| `title` | A few words, up to 60 letters. |
| `text` | One or two plain sentences, up to 260 letters. |

**Good to know**
- One note is one line. Never split it, because that is what keeps the file safe when several people add notes at once (see below).
- Inside the words, use `'` or `\"` instead of a plain `"`.
- Write for players: say what they can do now and where to find it. Leave out developer tools, passwords, friend codes, player names and links.
- To fix a typo in a note that's already live, change the words and keep the `id`: players who read it don't get it again. To show it to everyone again, give it a new `id`.
- Only a change nobody would notice? Skip the note. After such an update players see "You're on the newest version of Uni-mons" instead (`quietText`).

## How the pop-up behaves

- Each player's save remembers the note ids they have seen (`S.news.seen`). The pop-up shows every note that isn't on that list, so someone who skipped five updates gets the notes of all five, grouped by day.
- It doesn't depend on the Reload button. Closing the game and opening it again, as iPhones sometimes need, brings the same pop-up.
- It waits until the map has been quiet for `settleSeconds`: no battle, catch, tutorial, hatching, AR photo, menu or other message.
- A note counts as read when the pop-up is closed or News is opened. If the game is closed with the pop-up still open, it comes back next time.
- New players start with everything marked as read, so they don't get a pop-up about updates they never missed.
- Players from before News existed get the newest `firstShows` notes the first time, because the game never recorded which build they had.
- The save goes with the player's account, so a note read on one phone is read on the others.
- The × and the buttons stay on screen. The pop-up is sized to the part of the screen you can really see (`--vh`), and only the notes in the middle scroll.

## Settings (`NEWS_SETTINGS` at the top of `js/patch-notes.js`)

| Setting | What it does |
|---|---|
| `on` | `false` hides News and the pop-up |
| `popup.on` | `false` keeps News in the Menu without the pop-up |
| `popup.title`, `sub`, `firstSub`, `button`, `allButton` | The pop-up's words; `{n}` becomes "4 changes" |
| `popup.firstShows` | How many of the newest notes players from before News get |
| `popup.settleSeconds` | How long the map must be quiet first |
| `quietText` | The short message after an update with nothing unread (`""` for none) |
| `section.title`, `section.sub` | The words of the Menu row |
| `section.daysOpen` | How many days start unfolded in News |
| `kinds` | The labels and their colours. Add one here, then use its name as a note's `kind` |

Looks: the block marked "News" in `index.html`. Code: `js/news.js`.

## Several people adding notes at once

`.gitattributes` tells git to keep both sides' lines when two people add notes in the same place, so `git pull` or `git rebase` doesn't stop on this file. Afterwards `node tools/check_news.mjs` finds a repeated id or anything else left over. (`node tools/stamp_build.mjs` runs it for you.)
