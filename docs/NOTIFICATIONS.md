# Notifications

Players switch them on in **Menu > Settings > Notifications**. Nothing is asked before that.

- Every kind, word, limit and time: **`js/notify-data.js`**
- **Preview: open `notifications.html`** next to the game: every notification as it looks on a phone, and the page in each situation
- After a change: `node tools/check_notify.mjs`, then a News note and `node tools/stamp_build.mjs` as for every push

| I want to... | Where in js/notify-data.js |
|---|---|
| Change words | `kinds[...].says` (the notifications), `words` (the page) |
| Fewer or more a day | `perDay` (everything together, and the choices players get), `perDay` on a kind, `gapMinutes` on one notification |
| Other quiet hours to start with | `quiet` |
| Move a reminder to another hour | `reminders` |
| Switch a kind off for new players | `on: false` on the kind |
| Take a kind away | delete its entry (and its lines in the game, see below) |
| Switch everything off | `on: false` at the top: phones that had it on stop getting them the next time they open the game |

## The kinds

| Kind | When | Needs the sender while the game is closed |
|---|---|---|
| Friends | a message, a friend request or an answer to yours, a gift | yes |
| Trades and battles | a friend offers a trade, says yes to yours, challenges you, accepts your challenge | yes |
| Landmarks | someone battles the guards of a flag your Uni stands at, or takes it | yes |
| Eggs | an egg finishes in an incubator. Eggs that finish close together share one | no, but late without it |
| Buddy | the daily gift, once a day at most | no, but late without it |
| Rewards | one reminder when rewards were left unclaimed | no, but late without it |
| Events | the morning a holiday event starts | no, but late without it |

**No nagging:** 8 a day to start with (players choose 4, 8 or 15), a limit per kind, one per friend every 10 minutes, and each reminder comes once: someone who stops playing for a month gets the egg, the buddy, the rewards and the events they left behind, one time each. In quiet hours (10 PM to 8 AM to start with) nothing comes. What waited becomes one notification at the end ("2 messages, 1 gift"). A battle challenge isn't kept, because it runs out after 30 minutes.

**Private:** nothing about where a player is. A message's words show only if the player turns on "Show message text". Landmark names are looked up on the player's own phone.

## What works where

| | Android, Chrome | iPhone (iOS 16.4 or newer) |
|---|---|---|
| Game open in the background | yes, until the phone puts the page to sleep (usually a few minutes) | hardly: iPhones stop it almost at once |
| Game closed, no sender | reminders only, and only with Uni-mons on the Home screen. Chrome wakes it when it wants, about once or twice a day | nothing |
| Game closed, with the sender | everything, within seconds | everything, within seconds, but only from the Home Screen app |

The sender is on since Dec 25, 2026. If it is ever off, iPhones see a short note instead of the switch.

On an iPhone, Uni-mons on the Home Screen starts empty: it doesn't share its save with Safari. The page tells guests to add Google or an email first, so signing in there brings the game back.

## How it's built

| File | Job |
|---|---|
| `js/notify-data.js` | everything you can change |
| `js/notify.js` | the page, permission, working out the reminders, talking to the sender |
| `js/notify-rules.js` | quiet hours, limits, filling in words. One copy, used by the game, the phone's worker and the sender |
| `js/notify-bus.js` | `tell` and `live`, which the rest of the game calls |
| `push-worker.js` | shows notifications while the game is closed, and opens the right page on a tap |
| `sender/worker.js`, `sender/seal.js`, `wrangler.jsonc` | the sender |

**`push-worker.js` must never handle or store the game's files.** The Reload bar and the build numbers need fresh files, and a worker that answered for them could lock players on an old version. It has no `fetch` listener and no cache, it is installed only on phones that switched notifications on, and switching them off removes it. `tools/check_notify.mjs` refuses anything else.

Saved: `S.settings.notify` holds the choices (they go with the account). Whether they're on is remembered per phone, because every phone asks for itself. Old saves need nothing.

## Add a notification

Say you want one when a friend beats your Line Mode record.

1. **Name it** in `js/notify-data.js`, in the `says` of a kind (or add a kind, with its own switch):

   ```js
   record: { title: "{name} beat your record", body: "Tap to win it back.", open: "friends", gapMinutes: 60, liveMinutes: 1440, count: ["beaten record", "beaten records"] },
   ```

   `open` is the page a tap opens: chat, friends, requests, play, landmarks, eggs, buddy, rewards, events or home. A new page: add it to `open:` in `NT.init` (js/game.js) and to `PAGES` in tools/check_notify.mjs.

2. **While the game is in the background:** where the game learns about it, call

   ```js
   import * as NB from './notify-bus.js?v=...';
   NB.live('record', { who: friendId, name: friendName });
   ```

3. **While the game is closed:** on the phone of the friend who did it, call `NB.tell('record', { to: friendId })`, and add a check with the same name to `CHECKS` in `sender/worker.js`. The check reads the one document that proves it happened and says who should hear. Without a check the sender refuses it, so nobody can send made-up notifications.

4. **A reminder at a set time instead** needs no sender check: add it to `makePlan` in `js/notify.js` with a `key` that is different every time it should come.

5. Open `notifications.html` and run `node tools/check_notify.mjs`.

## The sender

A phone gets a notification for a closed game only if something on the internet sends it. Ours is a small program for a free Cloudflare account (`sender/worker.js`).

### Why this one (checked Dec 25, 2026)

| | Speed | Payment card | Limits | Key |
|---|---|---|---|---|
| **Cloudflare Worker, free plan** (chosen) | seconds | no | 100,000 requests a day | makes its own, nobody ever sees it |
| GitHub Actions on a schedule | 5 minutes at best, often later, and GitHub may skip runs | no | has to search the whole database every time (288 times a day), out of the free 50,000 reads | a full database key stored in a public repo's settings |
| Firebase Cloud Functions | seconds | yes, needs the paid Blaze plan | free up to a point | none to keep |

The sender never searches the database. The phone that does something tells it ("I just wrote to this friend"), the sender reads that one document with that player's own sign-in, and only then sends. So `firestore.rules` stay as they are, the sender has no key to the database, and one notification costs one read.

### What it costs

Nothing. When a day's free amount is used up it stops until midnight UTC, and it can't charge without a payment card. Rough use for ten players: a few hundred of the 100,000 requests and a few hundred of the 50,000 database reads a day.

### What the sender knows

For each player with notifications on: their phones' push addresses, which kinds are on, quiet hours, the times and words of their next reminders, and how many they got today. It passes messages on without keeping them; what waits for the end of quiet hours is kept until then. Never a location, never the save. Switching notifications off on the last phone erases it all.

What a cheating player could do: set off a notification to a friend only for something they really did, at most as often as the friend's limits allow. They can call themselves anything, as in the game.

### Switch the sender on

From a phone, no code:

1. Make a free account at Cloudflare (dash.cloudflare.com). No payment card is needed.
2. Open **Workers & Pages**, tap **Create application**, then **GitHub**.
3. Sign in to GitHub when it asks, and give Cloudflare access to **only** the `unis-game` repository.
4. Pick `unis-game`. Leave every setting as it is (the name is `epic-notify`) and tap **Save and Deploy**.
5. After a minute it shows an address that ends in `.workers.dev`. Put it in `sender.url` in `js/notify-data.js`, without a slash at the end, then push as usual.

From then on every push also updates the sender, so its words and limits always match the game's. If Cloudflare offers **Build watch paths**, `sender/*`, `js/notify-*` and `wrangler.jsonc` save it from rebuilding for other changes.

To check: open the address in a browser. It should say `{"epic":"notification sender","on":true}`. Then use **Send a test** on the Notifications page.

**To switch it off:** empty `sender.url` and push, or delete the worker at Cloudflare. The game falls back to what phones can do by themselves.

**Don't delete and remake the worker for fun:** its signing key goes with it. Phones notice by themselves the next time the game opens and sign up again, but until then they get nothing.

### If something goes wrong

| What you see | What to do |
|---|---|
| "Send a test" does nothing | the phone may block notifications for Chrome itself: phone Settings > Apps > Chrome > Notifications |
| It works on Android, not on an iPhone | the game has to be opened from the Home Screen icon, on iOS 16.4 or newer |
| Friends' news doesn't come | both have to be signed in and on the newest version (the friend's phone tells the sender) |
| Nothing for anyone | open the sender's address (see above); in Cloudflare, the worker's **Logs** say what failed |

## Tested

Simulated phones only: the whole game with a pretend browser (switching on, saying no, iPhone steps, taps, limits, quiet hours, signing out, odd saves), the phone's worker, and the real sender code in Cloudflare's own runtime against a pretend Firebase and push service, with every notification unlocked as a phone would. Still to see on real phones: the permission question, how the notifications look, how long Android lets the page run in the background, and a push from the real services.
