/* Uni-mons — NOTIFICATIONS: the little wire between the game and js/notify.js.
   Any part of the game can use it without knowing how notifications work (docs/NOTIFICATIONS.md, "Add a notification"):
     tell('message', { to })          I just did something a friend should hear about: the sender tells their phone
     live('trade', { who, name })     something just happened to me: shows if the game is open but not on screen
   The first word is the name of a notification in js/notify-data.js. Until notifications start, both do nothing. */
const F = { tell() { }, live() { } };
export const connect = (f) => Object.assign(F, f);
export const tell = (say, o = {}) => { try { F.tell(say, o); } catch (e) { console.warn('[notify] tell', e); } };
export const live = (say, o = {}) => { try { F.live(say, o); } catch (e) { console.warn('[notify] live', e); } };
