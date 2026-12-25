/* =====================================================================
   Uni-mons — NOTIFICATIONS: everything you can change, in one place
   =====================================================================
   Which notifications exist, their words, how many a day, quiet hours and
   reminder times. Edit it on GitHub like js/data.js.
   Guide, with how to add one: docs/NOTIFICATIONS.md
   See it without playing: notifications.html
   After a change: node tools/check_notify.mjs
   Code: js/notify.js (the page and the phone), js/notify-rules.js (quiet
   hours and limits), push-worker.js (shows them), sender/worker.js (sends
   them when the game is closed; it reads this file too).
   ===================================================================== */
export const NOTIFY = {
  on: true,                    // false: no Notifications page, and phones that had them on stop getting them

  /* =====================================================================
     1. THE SENDER: reaches phones while the game is closed
     =====================================================================
     A small free program that Jaden runs (sender/worker.js, docs/NOTIFICATIONS.md "Switch the sender on").
     Without its address here, players only get what the phone can do by itself. */
  sender: {
    url: "https://epic-notify.cloakdev.workers.dev",       // the sender's address, no slash at the end. "" switches it off
    contact: "https://cloakandkill.github.io/unis-game/",       // push services want a page to go with every notification
    sites: ["https://cloakandkill.github.io"],                  // the only sites the sender answers
  },

  /* =====================================================================
     2. HOW MANY, AND WHEN NOT
     ===================================================================== */
  perDay: { start: 8, choices: [4, 8, 15] },   // most a day, all kinds together; players pick one of the choices
  quiet: { on: true, from: 22, to: 8 },        // quiet hours to start with (24-hour clock, the player's own time). What comes in then waits for the end, as one notification
  maxLateHours: 20,                            // a reminder that couldn't show for this long is dropped (old news)

  /* =====================================================================
     3. THE KINDS: one switch each on the Notifications page
     =====================================================================
       id, icon, name, sub   the switch and what players read under it
       on                    switched on for new players
       perDay                most of this kind a day
       says                  the notifications of this kind (section 4 has the timed ones' hours):
         title, body   the words. {name} the friend, {uni} your buddy, {n} a number, {place} your landmark,
                       {faction} a faction, {event} an event
         text          used instead of body when the player turned on "Show message text" ({text} the message)
         open          the page a tap opens: chat, friends, requests, play, landmarks, eggs, buddy, rewards, events
         gapMinutes    the same one (same friend, same landmark) comes at most this often
         hold          false: not worth keeping until quiet hours end
         liveMinutes   a phone that is switched off gets it only if it comes back within this time
         count         how the quiet-hours summary counts it: [one, many] */
  kinds: [
    { id: "friends", icon: "💬", name: "Friends", sub: "Messages, friend requests and gifts", on: true, perDay: 6, says: {
      message:  { title: "{name} sent you a message", body: "Tap to read it.", text: "{text}", open: "chat", gapMinutes: 10, liveMinutes: 1440, count: ["message", "messages"] },
      request:  { title: "{name} wants to be friends", body: "Tap to answer.", open: "requests", gapMinutes: 60, liveMinutes: 1440, count: ["friend request", "friend requests"] },
      accepted: { title: "You and {name} are friends now", body: "Say hi, trade or battle.", open: "friends", gapMinutes: 60, liveMinutes: 1440, count: ["new friend", "new friends"] },
      gift:     { title: "{name} sent you a gift", body: "Tap to open it.", open: "friends", gapMinutes: 60, liveMinutes: 1440, count: ["gift", "gifts"] },
    } },
    { id: "offers", icon: "⚔️", name: "Trades and battles", sub: "When a friend offers a trade or challenges you", on: true, perDay: 6, says: {
      trade:    { title: "{name} offers you a trade", body: "Tap to see the Uni.", open: "play", gapMinutes: 5, liveMinutes: 1440, count: ["trade offer", "trade offers"] },
      traded:   { title: "{name} said yes to your trade", body: "Your new Uni is waiting.", open: "play", gapMinutes: 1, liveMinutes: 1440, count: ["finished trade", "finished trades"] },
      battle:   { title: "{name} challenges you to a battle", body: "You have 30 minutes to answer.", open: "play", gapMinutes: 5, hold: false, liveMinutes: 25, count: ["challenge", "challenges"] },
      battleOn: { title: "{name} accepted your challenge", body: "The battle has started. Your move!", open: "play", gapMinutes: 1, hold: false, liveMinutes: 25, count: ["battle", "battles"] },
    } },
    { id: "landmarks", icon: "🚩", name: "Landmarks", sub: "When someone battles a flag your Uni guards", on: true, perDay: 3, says: {
      attack:   { title: "{place} is under attack", body: "Someone is battling the guards right now.", open: "landmarks", gapMinutes: 60, hold: false, liveMinutes: 15, count: ["attack", "attacks"] },
      lost:     { title: "{place} was taken", body: "The {faction} flag flies there now. Win it back!", open: "landmarks", gapMinutes: 10, liveMinutes: 720, count: ["lost landmark", "lost landmarks"] },
    } },
    { id: "eggs", icon: "🥚", name: "Eggs", sub: "When an egg is ready to hatch", on: true, perDay: 2, says: {
      egg:      { title: "Your egg is ready to hatch", body: "Open Uni-mons to see who's inside.", open: "eggs", gapMinutes: 30, liveMinutes: 720, count: ["egg ready to hatch", "eggs ready to hatch"] },
      eggs:     { title: "{n} eggs are ready to hatch", body: "Open Uni-mons to see who's inside.", open: "eggs", gapMinutes: 30, liveMinutes: 720, count: ["batch of eggs", "batches of eggs"] },
    } },
    { id: "buddy", icon: "💛", name: "Buddy", sub: "Your buddy's daily gift, once a day at most", on: true, perDay: 1, says: {
      gift_wait: { title: "{uni} found something for you", body: "Your buddy's gift is still wrapped.", open: "buddy", gapMinutes: 600, liveMinutes: 360, count: ["buddy gift", "buddy gifts"] },
      gift_play: { title: "{uni} is ready to play", body: "Three hearts together and it goes looking for a gift.", open: "buddy", gapMinutes: 600, liveMinutes: 360, count: ["buddy waiting", "buddies waiting"] },
    } },
    { id: "rewards", icon: "🎁", name: "Rewards", sub: "One reminder when you left rewards unclaimed", on: true, perDay: 1, says: {
      reward:   { title: "A reward is waiting for you", body: "Claim it any time. It doesn't run out.", open: "rewards", gapMinutes: 600, liveMinutes: 360, count: ["reward reminder", "reward reminders"] },
      rewards:  { title: "{n} rewards are waiting for you", body: "Claim them any time. They don't run out.", open: "rewards", gapMinutes: 600, liveMinutes: 360, count: ["reward reminder", "reward reminders"] },
    } },
    { id: "events", icon: "🎉", name: "Events", sub: "When a holiday event starts", on: true, perDay: 1, says: {
      event:    { title: "{event} starts today", body: "New Unis and outfits, for a few days only.", open: "events", gapMinutes: 600, liveMinutes: 720, count: ["event", "events"] },
    } },
  ],

  /* =====================================================================
     4. REMINDERS: the phone works out their times when you leave the game
     =====================================================================
     Each comes once. If you don't open the game, it isn't repeated. Hours: the player's own time, 24-hour clock. */
  reminders: {
    eggs: { groupMinutes: 45 },          // eggs that finish this close together share one notification
    buddy: { hour: 17, notBeforeHours: 3 },     // today at this hour, or tomorrow when that is less than notBeforeHours away
    rewards: { hour: 18, notBeforeHours: 12 },
    events: { hour: 10, daysAhead: 30 }, // on the morning an event starts
  },

  /* =====================================================================
     5. WORDS on the Notifications page and in the summary
     ===================================================================== */
  words: {
    title: "Notifications",
    settingsSub: { on: "On for this phone", off: "Off", blocked: "Blocked on this phone", home: "Needs the Home Screen app", later: "Not on iPhones yet" },
    main: "Notifications on this phone",
    why: "Know when a friend writes, a trade comes in or an egg is ready. Only a few a day, never at night, and you pick the kinds. When you switch this on, your phone asks if Uni-mons may do that.",
    onNote: "You can switch this off at any time.",
    kinds: "What to tell you about",
    quiet: "Quiet hours", quietSub: "Nothing comes in. What you missed waits as one notification for the end.", from: "From", to: "to",
    perDay: "At most each day", perDayChoice: "{n} a day",
    showText: "Show message text", showTextSub: "Off: your lock screen only says who wrote.",
    test: "Send a test", testSub: "Didn't see it? Check that your phone lets {browser} show notifications.",
    testTitle: "It works!", testBody: "This is how Uni-mons reaches you.",
    asking: "Your phone is asking now...",
    turnedOn: "Notifications are on", turnedOff: "Notifications are off", saidNo: "No problem. You can change your mind here.",
    failed: "That didn't work this time. Try again in a moment.",
    blockedTitle: "Your phone blocks them", blocked: { android: "Tap the icon left of the web address, then Permissions, then Notifications, and allow them. Then come back here.", ios: "Open the iPhone's Settings, then Notifications, then Uni-mons, and allow them. Then come back here.", other: "Allow notifications for this site in your browser's settings. Then come back here." },
    none: "This browser can't show notifications. On Android, open Uni-mons in Chrome.",
    /* what a phone can do before the sender is switched on (sender.url is empty) */
    soonTitle: "Good to know",
    soon: "For now, news from friends only comes through while Uni-mons is still open in the background.",
    soonInstall: "Put Uni-mons on your Home screen to also get egg, buddy, reward and event reminders after you close it. They can be up to half a day late.",
    soonInstalled: "Egg, buddy, reward and event reminders also come after you close Uni-mons, but they can be up to half a day late.",
    soonIos: "iPhones can't get notifications from Uni-mons yet. This page will show you how to switch them on when they can. You can already pick what you'd like.",
    signIn: "Sign in (Menu > Account) to hear from friends while Uni-mons is closed.",
    install: { title: "Put Uni-mons on your Home screen", android: "Uni-mons opens like an app, full screen.", button: "Add it" },
    iosHome: {
      title: "iPhone: first put Uni-mons on your Home Screen", why: "An iPhone only lets apps on the Home Screen send notifications.",
      steps: ["Open Uni-mons in Safari and tap the Share button (a square with an arrow up).", "Scroll down and tap Add to Home Screen, then Add.", "Open Uni-mons from its new icon and sign in with the same account.", "Come back to this page there and switch notifications on."],
      guest: "You're playing as a guest. Add Google or an email first (Menu > Account), because the Home Screen app starts empty and gets your game back when you sign in.",
      local: "Sign in first (Menu > Account), because the Home Screen app starts empty and gets your game back when you sign in.",
    },
    summaryTitle: "While you were away",       // after quiet hours, when more than one thing waited
    someone: "A friend", place: "Your landmark", buddyName: "Your buddy",
    generic: ["Uni-mons", "Something is waiting for you."],   // shown if a notification can't be read
  },
};
