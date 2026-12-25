# Accounts and the social side

Everything here needs the Firebase setup in [SETUP.md](../SETUP.md) (sign-in methods, the rules in `firestore.rules`, the authorized domain). Without it the game runs in local mode and the Social button explains that it needs an account.

Code: `js/auth.js` (sign-in), `js/social.js` (friends, search, chat, gifts, nearby, friendship, trades), `js/pvp.js` (friend battles), `js/net.js` (the Firestore wrapper). Tuning: the `SOCIAL` table at the end of `js/data.js`. Server rules: `firestore.rules`.

## What players get

- **Sign in** with Google, with an email and password (sign up, sign in, "Forgot password" sends a reset email), or **play as guest**. A guest can add Google or an email later from Menu > Account and keeps the same explorer. If that Google account or email already has a game, the game switches to it and asks which save to keep.
- **Social** (the old Friends button) has five tabs:
  - **Friends**: your card and friend code (Share button), the Nearby switch, gifts left to send, and your friends sorted by online / nearby / friendship. Each card shows the trainer portrait, hearts and level bar, last seen, the last message, unread count and any gift waiting. Tap a friend for their profile: their explorer and buddy in 3D, the buddy's level, power and hearts, your friendship, their stats, and Chat / Battle / Trade / Gift / Remove / Block ([PROFILES.md](PROFILES.md)).
  - **Requests**: people who asked to be your friend (Accept, Decline, Block) and the requests you sent (Cancel).
  - **Chats**: conversations, newest first, with unread counts. A chat has day separators, timestamps, original stickers, emotes, "Load earlier messages", and quick Battle / Trade / Gift buttons.
  - **Battle & Trade**: challenges for you, your challenges, the battle you're in, trade offers both ways, and the battle and trade history.
  - **Find**: search by explorer name (starts-with, any case) or by 6-letter friend code. Names can repeat, so results show the portrait, faction, friend code, level, catches and last seen. Blocked players are listed here with Unblock.
- The Social button shows a red badge with everything waiting for you (requests, unread messages, gifts, trade offers, challenges, your move in a battle). New things also pop up as toasts.

## Friendship levels

Both friends share one points total. Points come from: chatting, sending and opening gifts, trading, battling (and winning), and being nearby. Each action has a daily cap per friend (`SOCIAL.dailyCap`), and the server caps a pair at 300 points a day.

| Level | Points | Perks (defaults) |
|---|---|---|
| New friend | 0 | trades cost 4 Ancient Coins, basic stickers |
| Good friend | 60 | trades cost 3, +10% battle XP, land stickers |
| Great friend | 250 | trades cost 2, +20% battle XP, +1 gift loot roll |
| Ultra friend | 800 | trades cost 1, +35% battle XP, legend stickers |
| Best friend | 2000 | free trades, +50% battle XP, +2 gift loot rolls |

Change the names, thresholds, colours and perks in `SOCIAL.levels`. Points per action are in `SOCIAL.points`.

## Gifts

Everyone gets one free gift a day, plus gift boxes that turn up in chests (`gifts.chestChance`, 25% by default, at most `maxBoxes` kept). You can send one gift a day to each friend, and a friend can have only one unopened gift from you at a time. Opening a gift rolls `gifts.loot` (2 rolls plus the level's `giftBonus`); you can open `openPerDay` gifts a day.

## Nearby (opt-in)

Off until the player turns it on in Social > Friends. When on, and only while the game is open with GPS:
- the phone works out a **geohash square** (`nearby.precision`: 7 letters = about 150 m across; 6 = about 1 km) and throws the coordinates away,
- writes only that square and an expiry time (`ttlMinutes`, 10) into the friendship document of each friend. Only the two friends can read that document. The server refuses anything but a 5-7 letter square and an expiry up to 20 minutes ahead,
- refreshes every `refreshMinutes` (4) or when you move to a new square.

When both friends' squares are fresh and the same (or touching, `adjacentCounts`), both see a green **Nearby** badge and earn `points.together` every `everyMinutes` (10). Turning Nearby off removes your square from every friendship. Exact coordinates are never stored or shown.

### Friends on the map

A nearby friend (both have Nearby on, squares the same or touching) also **stands on your map**, on the park map and on the real-world map: their explorer in their outfit, their buddy Uni beside them, a soft ring in their land's colour and `≈ Name` above them. The `≈` means the spot is approximate.

- Only their square is known, so the game picks a **made-up spot inside their square** from their id and the square. It stays put while they stay in that square, and it is never closer to your own explorer than `mapGapMetres` (30 m); if you walk up to it, they glide aside.
- **Tap them** to open their profile in Social ([PROFILES.md](PROFILES.md)).
- They disappear when their square expires (`ttlMinutes`), when either of you turns Nearby off, or when you unfriend or block them. The list is checked every `mapRefreshSeconds` (2 s).
- Settings, all in `SOCIAL.nearby` in `js/data.js`: `showOnMap` (false hides them; the Nearby badge still works), `mapMax` (most friends drawn at once, 8; same-square friends first), `mapGapMetres`, `mapRefreshSeconds`.
- Code: `nearbyFriends()` and `openFriend()` in `js/social.js`; `friendsOnMap()` in `js/game.js` picks the spots; the 3D figure is drawn in `WorldView.sync` (`js/scenes.js`, "nearby friends"). Their look comes from their public card and is cleaned (`OUT.cleanLook`) before it's drawn.
- No rules change was needed: it only reads what Nearby already shares.

### Exact spot (a second switch)

Under the Nearby switch there is **📍 Share my exact spot**. It only shows while Nearby is on.

- **Off by default and off again every time the game starts.** Turning it on asks first, with a plain explanation.
- While on, the phone shares a 9-letter square (about 5 m) instead of the rough one, with **friends only**, while the game is open. It is the same `near` entry as the rough square, so each update **replaces** the last one: no trail is kept. Each update runs out after `exact.ttlMinutes` (3; the database refuses more than 5) and is refreshed every `exact.refreshSeconds` (30) when you move.
- Friends see you at that spot on their map with `📍 Name` (instead of `≈ Name`), never closer than `exact.gapMetres` (4 m) to their own explorer.
- While you share it, your map shows a pulsing **📍 Exact spot shared** chip under your mode chips; tapping it opens Social > Friends.
- Turning it off (or turning Nearby off) deletes your entry from every friendship at once; the next GPS fix shares the rough square again.
- **Rules:** needs the version of `firestore.rules` that accepts a 9-letter square for up to 5 minutes (`validNear`). With older rules the write is refused: the game turns the switch off, says the new rules are needed, and keeps sharing the rough square.
- Settings: `SOCIAL.nearby.exact` in `js/data.js` (`on: false` removes the switch).

### While tapping to walk

A player on tap to walk (`PLAYER_PERKS.tapToWalk`, or the dev tools) is shown to friends **where their explorer is**, not where their phone is. Their own map uses the same spot, so the two of them see each other when their explorers meet.

- **Who sees it doesn't change.** Nearby still has to be on for both, friends still get only the rough square, and Exact spot is still its own switch. While tap to walk is on, a line under the Nearby switch says what friends see.
- A new spot goes out when it changed, at most every `tap.refreshSeconds` (10). Standing still, it is only renewed before it runs out, like a GPS spot.
- Nothing is sent until the game knows where the player is, or they tap somewhere, so nobody flashes up at the park entrance first. "My GPS" puts them back at their real spot at once.
- The **Nearby** badge and `points.together` follow the explorer too: tapping over to a friend counts as being near them, up to `dailyCap.together` points a day.
- Settings: `SOCIAL.nearby.tap` in `js/data.js`. `on: false` goes back to sharing the phone's spot, `refreshSeconds` (at least 3) is how fast friends see you move (each update is one small write per friend), `note` is the line under the switch (`""` for none).
- Code: `shareTapSpot()` in `js/game.js` sends the explorer's spot to `onSpot()` in `js/social.js`; live GPS sends the phone's spot from `gpsFix()`. No rules change: it is the same `near` entry.

## Chat

Mutual friends only. Messages are up to 300 characters, one a second per person (the game asks for 1.5 s). Each message is written together with a small summary on the friendship (last message, unread count), so the friends list shows previews and badges without reading any messages. An open chat listens to its newest 30 messages; older ones load 30 at a time. Once a conversation passes `chat.keep` (200) messages, the sender's game deletes the oldest. Removing or blocking a friend deletes the chat. Links are not clickable (no phishing).

## Trades at any distance

Picking the Uni to offer or send back has the Unibox's search, sorts and filters (docs/UNIBOX.md, "Finding a Uni").

The trade flow from before, now open to any friend wherever they are, with a small cost in coins set by friendship level (`levels[].perks.tradeCost`, item `trade.costItem`). The sender pays when offering (refunded if declined or cancelled); the receiver pays when accepting. Both games add the trade to their history (`trade.historyKeep`). Trading earns friendship points.

## Friend battles at any distance

Ranked battles use the same battle, with `rk: true` in `battles/{id}`: see docs/RANKED.md.

Turn-based, 1-3 Unis a side, everyone at full HP, no items, the same damage formula, types, STAB, crits, accuracy, stat stages, drain, heal and priority as wild battles. Your Unis don't get hurt. Winners get `battle.xp.win` XP per Uni (losers `lose`), times the level's `battleXp` perk.

**How the two phones stay in step** (`battles/{id}`):
1. The challenger picks a secret seed and sends only its SHA-256 hash (`ka`) with its team (`ta`) and a hash of the game data (`va`).
2. The friend accepts within 30 minutes with their team (`tb`), their own seed in the clear (`kb`) and their data hash. Different data hashes (one phone has an older page) = no battle.
3. The challenger reveals its seed (`sa`). Both check it against `ka`. The battle's seed is `sha256(sa|kb)`: neither side could pick a lucky one.
4. Every turn, each player first writes a **commit** (`ca`/`cb`: the turn number and `sha256(battle|turn|choice|salt)`), then, once both commits for that turn are in, a **reveal**: their choice is added to the end of their history (`ha`/`hb`) with the salt (`ra`/`rb`). Nobody can see the other's move before locking their own. The rules enforce the order (no commit for turn n+1 until both revealed turn n; histories can only grow by one).
5. Both games replay the whole battle from the two teams, the seed and the two histories, so they agree on every hit and every faint. Each game checks the other's reveal against the commit; a mismatch ends the battle with **no result**.
6. When a side has no Unis left, the battle ends (`why: 'ko'`). Each game records the result **it worked out itself**, whatever the other wrote.

Each player's choice and salt are kept in `localStorage` until revealed, so a reload mid-battle carries on.

**Timeouts and leaving**: if you made your move and the other player hasn't for `battle.turnSeconds` (120 s, checked by the server), a "claim the win" button appears. "Give up" ends it as a loss. A battle nobody has touched for a day can be called off. "Hide" keeps the battle running in the background (a chip at the top brings it back). Finished battles show Rematch; both games keep a history (`battle.historyKeep`).

**Checks on the other player's team** (each game does them itself): known species, whole-number level 1-100, 1-4 different moves that the species (or its evolution family) learns by that level or can learn from a scroll, bred types that follow breeding rules, team size. Stats are never sent: both games compute them from species and level.

## What the server enforces (`firestore.rules`)

- Identity: every write is checked against `request.auth.uid`.
- Trainer cards: you write only your own, only known small fields, the lowercase name must match the name, and "last seen" is only a 10-minute block near the server's time (cards are public, so nothing finer is stored). Anyone signed in can read a card, but lists are capped at 30 (no dumping every player).
- Friendships (`friends/{a_b}`, one doc per pair, ids in order): only the two players can read it. A request is created by its sender; only the other player can accept; either can decline, remove or block (which deletes it). A blocked player can't send a request. Old two-way friendships (from `links/`) can move over once.
- Friendship points: 1-60 at a time, at least 10 s apart, server-counted daily total of 300 per pair.
- Nearby: only your own entry, only a 5-7 letter square with an expiry at most 20 minutes ahead, or a 9-letter exact square with an expiry at most 5 minutes ahead.
- Chat: only while friends; a message must be written in one batch with the summary update, which holds the one-per-second limit; at most 300 characters; nobody else can read the messages; you can't post as someone else or bump the other's unread count by more than one.
- Gifts: one waiting gift per direction; only the receiver can open it.
- Blocks: private to the blocker.
- Trades: only to friends; only the two players can read; answered once; only the sender clears it.
- Battles: only friends; only the two players; the turn order above; timeouts only by the waiting player after 120 s; forfeits only in the other player's favour; an invite expires after 30 minutes.
- Saves: only your own, under 900 KB.

## What a player who edits the page can still do

The game runs on the phone, so a modified page can:
- give itself items, coins, gift boxes or Unis, skip trade costs, open more gifts, or offer a Uni it doesn't really own (the receiving game checks the Uni against `data.js`, but can't know whether it was caught);
- battle with a team that passes the checks but isn't really theirs (for example a level-100 Uni it gave itself);
- write `why: 'ko'` naming itself the winner; the other player's game ignores it (it uses its own replay), but the cheater's own history will say they won, and their public `pvp` win count can be inflated;
- refuse to reveal a move after seeing it lose (it then loses on timeout), or stall until the timeout;
- inflate friendship points up to the server caps (60 a write, 300 a pair a day), or set a fake nearby square to earn "together" points;
- change its own name, level and catch numbers on its public card (within the allowed ranges);
- send gifts without having any left (the receiving game rolls what's inside, so the contents can't be forced).

None of this lets anyone read or change another player's save, chats, trades or battles, see a non-friend's area, or message someone who blocked them. For a friends-and-family game that's the right trade-off; anything with real prizes would need server code (Cloud Functions), which the free plan doesn't include.

## Free-plan budget (Spark: 50k reads, 20k writes a day)

Listeners: one on your friendships, two on trades, one on battles, one on an open chat. Friend cards are fetched 30 at a time and cached 2 minutes. Rough costs: opening the game ~2 reads per friend + a few; each message, nearby refresh, points update or battle move costs about 1 read for each of the two players; a search 12-17 reads; opening a chat 30 reads. Writes: a heartbeat every 4 minutes while the game is open, 1 per message, 1 per friend per nearby refresh (only with Nearby on), ~4 per battle turn.

## Adding stickers

Add an entry to `SOCIAL.stickers`: `id`, `label`, `set` (which friendship level's `perks.stickers` unlocks it), `face` (happy, grin, wow, sleep, wink, fierce, fang, proud), `colour`, `prop` (wave, star, heart, hearts, spark, zzz, swap, bolt, moon, wing, wand, block, crown). The art is drawn by `stickerSvg` in `js/social.js`.

## Tested, and what still needs a real test

Tested here: the full rules file against the Firestore emulator (114 checks, allowed and refused cases), the battle engine (300 random battles replay identically; damage matches the wild-battle formula; team checks), and two simulated phones playing through the real Firebase SDK against the Auth and Firestore emulators: email sign-up and its error messages, guest, search by name and code, request and accept, chat with stickers and the rate limit, unread badges, gifts, nearby, a trade with costs, a full battle where both phones agree on the winner, a forfeit, a guest adding an email (same account), blocking, a guest adding a Google account that already had a game (switch, then the which-save prompt), and local mode with no Firebase.

Needs a real phone and the real project: the Google pop-up (and the redirect fallback), the authorized-domain message, the reset email arriving, real GPS for Nearby, how the screens feel on a small phone, and the free-plan usage over a day of play.

## Trade offer pop-ups
When a friend sends you a trade offer, a pop-up shows who sent it and the Uni they offer, with **Pick a Uni to trade**, **Decline** and **Later**.
- It waits until you're back on the map with nothing open: not during a battle, a catch, a hatch, or while a menu or another pop-up is open.
- Several offers queue up and show one at a time.
- Offers that arrived while the game was closed pop up the next time you open it.
- An offer that was cancelled or answered while it waited is skipped. Offers from blocked players never pop up.
- **Later** leaves it in Social > Play > Trade offers for you; it pops up again next time you open the game.
Code: `notifyTrades` and `pumpTrades` in js/social.js. No database rules change was needed.
