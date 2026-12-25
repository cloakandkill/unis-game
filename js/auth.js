/* =====================================================================
   Uni-mons — ACCOUNTS (Firebase Authentication)
   Sign in with Google, with an email and password, or play as a guest.
   A guest can later add Google or email and keep the same account (and
   its online save). If that Google account or email already has its own
   Uni-mons account, the game switches to it and asks which save to keep.

   game.js calls:
     init(net, ctx)    once Firebase is loaded (net from net.js connect())
     ensureUser()      -> the signed-in user, or null if the player chose
                          to play on this phone only. Shows the sign-in
                          screen when nobody is signed in.
     menuHtml(), wireMenu(body)   the Account part of the Menu
   Passwords are only ever passed straight to Firebase: never stored,
   logged or shown.
   ===================================================================== */
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js
let N = null, X = null;            // N: { A, auth, db, user, redirectError }   X: { toast, modal, hasSave, offline }
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LATER = 'epic-auth-later';   // the player picked "play on this phone only"
export const ASK_SAVE = 'epic-ask-save';   // after switching accounts: always ask which save to keep

export function init(net, ctx) { N = net; X = ctx; injectCss(); }
export const user = () => N?.auth?.currentUser || null;
export const ready = () => !!N;

/* ---------- friendly messages for Firebase error codes ---------- */
const PROV = { google: 'Google', email: 'Email', guest: 'Guest' };
export function explain(e, how = '') {
  const code = String(e?.code || '');
  const host = location.hostname || 'this website';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return `${PROV[how] || 'This kind of'} sign-in is turned off for this game. Whoever runs it can turn it on in Firebase: Authentication > Sign-in method.`;
    case 'auth/unauthorized-domain':
      return `This website's address isn't allowed to sign in yet. Whoever runs the game needs to add ${host} in Firebase: Authentication > Settings > Authorized domains.`;
    case 'auth/popup-closed-by-user': case 'auth/cancelled-popup-request': case 'auth/user-cancelled':
      return 'The sign-in window was closed before it finished. Try again when you\'re ready.';
    case 'auth/wrong-password': case 'auth/invalid-credential': case 'auth/invalid-login-credentials': case 'auth/user-not-found':
      return "That email and password don't match an account. Check them, or tap Forgot password.";
    case 'auth/weak-password': return 'That password is too easy to guess. Use at least 6 characters.';
    case 'auth/email-already-in-use': return 'An account already uses that email. Sign in with it instead.';
    case 'auth/invalid-email': return "That email address doesn't look right.";
    case 'auth/missing-password': return 'Type a password.';
    case 'auth/missing-email': return 'Type your email address.';
    case 'auth/network-request-failed': return 'No connection right now. Check your signal and try again.';
    case 'auth/too-many-requests': return 'Too many tries. Wait a few minutes, then try again.';
    case 'auth/user-disabled': return 'This account has been turned off.';
    case 'auth/popup-blocked': return 'The browser blocked the sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/web-storage-unsupported': case 'auth/operation-not-supported-in-this-environment':
      return 'This browser is blocking what sign-in needs (storage or pop-ups). Try Chrome, outside private browsing.';
    case 'auth/requires-recent-login': return 'For safety, sign in again first, then try that again.';
    case 'auth/provider-already-linked': return 'That sign-in is already part of your account.';
    case 'auth/internal-error': return 'Sign-in hit a problem on the server. Try again in a moment.';
    default: return `Sign-in didn't work${code ? ` (${code.replace('auth/', '')})` : ''}. Try again.`;
  }
}
const logErr = (what, e) => console.warn('[auth]', what, e?.code || e?.name || 'error');   // codes only, never what was typed

/* ---------- describing the current account ---------- */
export function describe(u = user()) {
  if (!u) return { kind: 'none', label: 'Not signed in' };
  if (u.isAnonymous) return { kind: 'guest', label: 'Guest' };
  const p = (u.providerData || []).map((x) => x.providerId);
  if (p.includes('google.com')) return { kind: 'google', label: 'Google', email: u.email || '' };
  return { kind: 'email', label: 'Email', email: u.email || '' };
}

/* ---------- the sign-in screen ---------- */
let screenEl = null, done = null;
/* resolves with the signed-in user, or null to play on this phone only */
export function ensureUser() {
  if (!N) return Promise.resolve(null);
  if (N.redirectError) { const e = N.redirectError; N.redirectError = null; handleRedirectError(e); }
  if (user()) return Promise.resolve(user());
  try { if (localStorage.getItem(LATER) === '1' && X?.hasSave?.()) return Promise.resolve(null); } catch (e) { }
  return new Promise((res) => { done = res; showScreen('start'); });
}
/* from the Menu: sign in (local mode) or add Google/email to a guest */
export function openFromMenu() { showScreen(user()?.isAnonymous ? 'link' : 'start', true); }

let startUid = null;   // who was signed in when the screen opened
function finish(u) {
  try { localStorage.removeItem(LATER); if (X?.hasSave?.() && !u.isAnonymous && u.uid !== startUid) sessionStorage.setItem(ASK_SAVE, '1'); } catch (e) { }
  hideScreen();
  if (done) { const d = done; done = null; d(u); return; }
  // a guest added Google or an email: same account, same save, nothing to reload
  if (startUid && u.uid === startUid) { X?.toast?.(`Saved! You can now sign in with ${describe(u).label}${describe(u).email ? ` (${describe(u).email})` : ''} on any phone.`, 4200); X?.refreshMenu?.(); return; }
  // opened from the menu while playing locally: start over signed in
  try { sessionStorage.setItem(ASK_SAVE, '1'); } catch (e) { }
  location.reload();
}
function hideScreen() { screenEl?.remove(); screenEl = null; }

const GOOGLE_G = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M19.6 12.2c0-.6-.1-1.1-.2-1.6H12v3.1h4.3a3.7 3.7 0 0 1-1.6 2.4v2h2.6c1.5-1.4 2.3-3.4 2.3-5.9z" fill="#4285f4"/><path d="M12 20c2.2 0 4-.7 5.3-2l-2.6-2c-.7.5-1.6.8-2.7.8a4.7 4.7 0 0 1-4.4-3.2H4.9v2A8 8 0 0 0 12 20z" fill="#34a853"/><path d="M7.6 13.6a4.8 4.8 0 0 1 0-3.1v-2H4.9a8 8 0 0 0 0 7.2z" fill="#fbbc05"/><path d="M12 7.2c1.2 0 2.3.4 3.2 1.2l2.3-2.3A8 8 0 0 0 4.9 8.5l2.7 2A4.7 4.7 0 0 1 12 7.2z" fill="#ea4335"/></svg>';

function showScreen(mode, fromMenu = false) {
  hideScreen(); startUid = user()?.uid || null;
  const linking = mode === 'link';
  screenEl = document.createElement('div'); screenEl.id = 'authScreen'; screenEl.setAttribute('role', 'dialog'); screenEl.setAttribute('aria-label', 'Sign in');
  screenEl.innerHTML = `<div class="auInner">
    <div class="logo">${gameName()}</div>
    <p class="lede">${linking ? 'Keep your guest progress safe: add Google or an email. Same explorer, same Unis, on any phone.' : 'Sign in to keep your Unis safe online, add friends, chat, trade and battle.'}</p>
    <div id="auMain">
      <button class="btn auBtn auGoogle" id="auGoogle">${GOOGLE_G}<span>${linking ? 'Add Google' : 'Continue with Google'}</span></button>
      <button class="btn auBtn" id="auEmailGo"><span class="auIco">@</span><span>${linking ? 'Add an email and password' : 'Use email and password'}</span></button>
      ${linking ? '' : '<button class="btn auBtn auGuest" id="auGuest"><span class="auIco">?</span><span>Play as guest</span></button><p class="auSmall">Guests can add Google or an email later and keep everything.</p>'}
    </div>
    <form id="auEmail" class="hidden" autocomplete="on" novalidate>
      ${linking ? '' : '<div class="auTabs"><button type="button" class="auTab sel" data-m="in">Sign in</button><button type="button" class="auTab" data-m="up">Create account</button></div>'}
      <label for="auMail">Email</label><input id="auMail" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required>
      <label for="auPass">Password</label><input id="auPass" type="password" autocomplete="${linking ? 'new-password' : 'current-password'}" minlength="6" required>
      <button class="btn gold auBtn" id="auSubmit" type="submit">${linking ? 'Add email to my account' : 'Sign in'}</button>
      <div class="auRow"><button type="button" class="auLink" id="auForgot">Forgot password?</button><button type="button" class="auLink" id="auBack">Back</button></div>
    </form>
    <div id="auMsg" class="auMsg hidden" role="alert" aria-live="polite"></div>
    <div id="auBusy" class="auBusy hidden"><span class="auSpin"></span> One moment...</div>
    ${fromMenu || linking ? '<button class="auLink auLater" id="auClose">Close</button>' : `<button class="auLink auLater" id="auLater">Not now: play on this phone only</button>`}
  </div>`;
  document.body.appendChild(screenEl);
  let emailMode = linking ? 'link' : 'in';
  const msg = (t, good = false) => { const m = $('#auMsg', screenEl); m.textContent = t || ''; m.classList.toggle('hidden', !t); m.classList.toggle('good', good); };
  const busy = (on) => { $('#auBusy', screenEl).classList.toggle('hidden', !on); screenEl.querySelectorAll('button,input').forEach((b) => { b.disabled = on; }); };
  const run = async (how, fn) => { msg(''); busy(true); try { const u = await fn(); busy(false); if (u) finish(u); } catch (e) { busy(false); if (e?.code !== 'epic/handled') { logErr(how, e); msg(explain(e, how)); } } };
  const on = (id, f) => { const el = $('#' + id, screenEl); if (el) el.onclick = f; };
  on('auGoogle', () => run('google', () => linking ? linkGoogle() : google()));
  on('auGuest', () => run('guest', async () => (await N.A.signInAnonymously(N.auth)).user));
  on('auEmailGo', () => { $('#auMain', screenEl).classList.add('hidden'); $('#auEmail', screenEl).classList.remove('hidden'); $('#auMail', screenEl).focus(); msg(''); });
  on('auBack', () => { $('#auEmail', screenEl).classList.add('hidden'); $('#auMain', screenEl).classList.remove('hidden'); $('#auPass', screenEl).value = ''; msg(''); });
  on('auLater', () => { try { localStorage.setItem(LATER, '1'); } catch (e) { } hideScreen(); if (done) { const d = done; done = null; d(null); } });
  on('auClose', () => hideScreen());
  screenEl.querySelectorAll('.auTab').forEach((t) => t.onclick = () => {
    emailMode = t.dataset.m; screenEl.querySelectorAll('.auTab').forEach((x) => x.classList.toggle('sel', x === t));
    $('#auSubmit', screenEl).textContent = emailMode === 'up' ? 'Create account' : 'Sign in';
    $('#auPass', screenEl).setAttribute('autocomplete', emailMode === 'up' ? 'new-password' : 'current-password'); msg('');
  });
  on('auForgot', () => run('email', async () => {
    const email = $('#auMail', screenEl).value.trim(); if (!email) throw { code: 'auth/missing-email' };
    // the same answer whether or not the email has an account (nobody can use this to check who plays)
    try { await N.A.sendPasswordResetEmail(N.auth, email); } catch (e) { if (e?.code !== 'auth/user-not-found') throw e; }
    msg(`If an account uses ${email}, a link to reset its password is on its way. Check your inbox (and spam).`, true); return null;
  }));
  $('#auEmail', screenEl).onsubmit = (ev) => {
    ev.preventDefault();
    const email = $('#auMail', screenEl).value.trim(), pass = $('#auPass', screenEl).value;
    if (!email) return msg(explain({ code: 'auth/missing-email' }));
    if (!pass) return msg(explain({ code: 'auth/missing-password' }));
    run('email', async () => {
      try {
        if (emailMode === 'link') return await linkEmail(email, pass);
        if (emailMode === 'up') return (await N.A.createUserWithEmailAndPassword(N.auth, email, pass)).user;
        return (await N.A.signInWithEmailAndPassword(N.auth, email, pass)).user;
      } finally { const p = $('#auPass', screenEl); if (p) p.value = ''; }   // never keep a typed password around
    });
  };
}

/* ---------- Google ---------- */
const provider = () => { const p = new N.A.GoogleAuthProvider(); p.setCustomParameters?.({ prompt: 'select_account' }); return p; };
async function google() {
  try { return (await N.A.signInWithPopup(N.auth, provider())).user; }
  catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') { await N.A.signInWithRedirect(N.auth, provider()); return null; }   // the page reloads after
    throw e;
  }
}
async function linkGoogle() {
  const u = user(); if (!u) return google();
  try { return (await N.A.linkWithPopup(u, provider())).user; }
  catch (e) {
    if (e?.code === 'auth/popup-blocked') { await N.A.linkWithRedirect(u, provider()); return null; }
    // that Google account already has its own game: switch to it (a second window if Firebase didn't hand back the sign-in)
    if (e?.code === 'auth/credential-already-in-use') return switchTo(N.A.GoogleAuthProvider.credentialFromError?.(e), 'That Google account', () => N.A.signInWithPopup(N.auth, provider()));
    throw e;
  }
}
/* coming back from a redirect: a guest who tried to add a Google account that already has a game */
function handleRedirectError(e) {
  logErr('redirect', e);
  if (e?.code === 'auth/credential-already-in-use') {
    const cred = N.A.GoogleAuthProvider.credentialFromError?.(e);
    if (cred) { setTimeout(() => switchTo(cred, 'That Google account').then((u) => u && finish(u)).catch((er) => X?.toast?.(explain(er, 'google'), 5000)), 300); return; }
  }
  setTimeout(() => X?.toast?.(explain(e, 'google'), 5000), 800);
}

/* ---------- email ---------- */
async function linkEmail(email, pass) {
  const u = user(); const cred = N.A.EmailAuthProvider.credential(email, pass);
  if (!u) return (await N.A.createUserWithEmailAndPassword(N.auth, email, pass)).user;
  try { return (await N.A.linkWithCredential(u, cred)).user; }
  catch (e) {
    if (e?.code === 'auth/email-already-in-use' || e?.code === 'auth/credential-already-in-use') {
      const ok = await ask(`${email} already has a ${gameName()} account`, 'Switch to that account? You\'ll then choose which save to keep: this guest game or that account\'s.', 'Switch account');
      if (!ok) throw { code: 'epic/handled' };
      const r = await N.A.signInWithEmailAndPassword(N.auth, email, pass);
      try { sessionStorage.setItem(ASK_SAVE, '1'); } catch (er) { }
      return r.user;
    }
    throw e;
  }
}

/* the Google account / email already has its own game: sign into it, then ask which save to keep */
async function switchTo(cred, what, again = null) {
  if (!cred && !again) throw { code: 'auth/credential-already-in-use' };
  const ok = await ask(`${what} already has a ${gameName()} account`, 'Switch to that account? You\'ll then choose which save to keep: this guest game or that account\'s.', 'Switch account');
  if (!ok) throw { code: 'epic/handled' };
  const r = cred ? await N.A.signInWithCredential(N.auth, cred) : await again();
  try { sessionStorage.setItem(ASK_SAVE, '1'); } catch (e) { }
  return r.user;
}
async function ask(title, text, yes) {
  if (!X?.modal) return true;
  // the modal sits above the sign-in screen
  return !!(await X.modal(title, text, [{ label: yes, value: true, cls: 'gold' }, { label: 'Cancel', value: false }]));
}

/* ---------- account switches reload the page so nothing from the old account lingers ---------- */
export async function signOut() {
  const d = describe();
  const text = d.kind === 'guest'
    ? "You're playing as a guest. If you sign out, you can't get back into this guest account or its online save. Add Google or an email first to keep it. The game stays on this phone."
    : 'Your game is saved online. Sign in again any time to get it back. The game also stays on this phone.';
  const btns = d.kind === 'guest'
    ? [{ label: 'Add Google or email', value: 'link', cls: 'gold' }, { label: 'Sign out anyway', value: 'out', cls: 'danger' }, { label: 'Cancel', value: null }]
    : [{ label: 'Sign out', value: 'out', cls: 'danger' }, { label: 'Cancel', value: null }];
  const pick = await X.modal('Sign out?', text, btns);
  if (pick === 'link') return showScreen('link', true);
  if (pick !== 'out') return;
  try { await X.beforeSignOut?.(); } catch (e) { }
  try { await N.A.signOut(N.auth); } catch (e) { logErr('signout', e); return X.toast(explain(e)); }
  try { localStorage.removeItem(LATER); } catch (e) { }
  location.reload();
}

/* ---------- Menu: Account ---------- */
export function menuHtml() {
  if (!N) {
    const why = X?.offline?.() ? "You're offline or the online service couldn't be reached, so the game saves on this phone." : 'Online play isn\'t set up for this site yet (see SETUP.md), so the game saves on this phone.';
    return `<h4>Account</h4><p class="note">${why}</p>${X?.offline?.() ? '<div class="btns"><button class="btn" id="auRetry">Try again</button></div>' : ''}`;
  }
  const d = describe();
  if (d.kind === 'none') return `<h4>Account</h4><p class="note">Playing on this phone only. Sign in to save online and play with friends.</p><div class="btns"><button class="btn gold" id="auSignIn">Sign in</button></div>`;
  return `<h4>Account</h4><div class="row auAcct"><span class="auIco ${d.kind}">${d.kind === 'google' ? GOOGLE_G : d.kind === 'email' ? '@' : '?'}</span><div class="info"><div class="name">${d.kind === 'guest' ? 'Guest' : esc(d.email || d.label)}</div><div class="sub">${d.kind === 'guest' ? 'Add Google or an email to keep this game if you lose this phone.' : `Signed in with ${d.label}`}</div></div></div>
    <div class="btns">${d.kind === 'guest' ? '<button class="btn gold" id="auLink">Add Google or email</button>' : ''}<button class="btn" id="auOut">Sign out</button></div>`;
}
export function wireMenu(body) {
  const on = (id, f) => { const el = body.querySelector('#' + id); if (el) el.onclick = f; };
  on('auSignIn', () => showScreen('start', true));
  on('auLink', () => showScreen('link', true));
  on('auOut', () => signOut());
  on('auRetry', () => location.reload());
}

/* ---------- styles (kept here so index.html stays small) ---------- */
function injectCss() {
  if (document.getElementById('authCss')) return;
  const st = document.createElement('style'); st.id = 'authCss';
  st.textContent = `
#authScreen{position:fixed;inset:0;z-index:70;overflow-y:auto;background:radial-gradient(circle at 50% 0%,#3a2a6a,#120c1e 70%);color:#fff;padding:calc(env(safe-area-inset-top) + 28px) 18px 40px;animation:pop .25s}
#authScreen .auInner{max-width:420px;margin:0 auto;display:flex;flex-direction:column;gap:10px}
#authScreen .lede{opacity:.88;margin:0 0 8px}
#authScreen .auBtn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;font-size:17px;background:#fffaf0;color:#1e1a24;border-color:#000;box-shadow:0 4px 0 #000;margin-bottom:10px}
#authScreen .auBtn.gold{background:#ffd84a}
#authScreen .auGuest{background:#2d2638;color:#fff}
#authScreen .auIco{width:22px;height:22px;border-radius:50%;display:inline-grid;place-items:center;background:#4fa8f0;color:#fff;font-weight:700;font-size:14px;border:2px solid #000}
#authScreen .auGuest .auIco{background:#9b7bd0}
#authScreen label{font-weight:600;display:block;margin:6px 0 2px}
#authScreen input{width:100%;min-height:50px;border-radius:14px;border:3px solid #000;padding:0 14px;background:#fffaf0;color:#1e1a24;margin-bottom:6px}
#authScreen .auTabs{display:flex;gap:6px;margin-bottom:6px}
#authScreen .auTab{flex:1;min-height:42px;border-radius:12px;border:2.5px solid #000;background:#2d2638;color:#fff;font-weight:600}
#authScreen .auTab.sel{background:#ffd84a;color:#1e1a24}
#authScreen .auRow{display:flex;justify-content:space-between}
#authScreen .auLink{color:#ffd84a;text-decoration:underline;font-weight:600;padding:8px 0;min-height:40px}
#authScreen .auLater{align-self:center;margin-top:8px;color:#d8cef0}
#authScreen .auSmall{font-size:13px;opacity:.75;margin:-4px 0 0;text-align:center}
#authScreen .auMsg{background:#a8281e;border:2.5px solid #000;border-radius:12px;padding:10px 12px;font-weight:600}
#authScreen .auMsg.good{background:#2f7a3c}
#authScreen .auBusy{text-align:center;opacity:.9}
.auSpin{display:inline-block;width:16px;height:16px;border-radius:50%;border:3px solid currentColor;border-right-color:transparent;animation:auSpin .8s linear infinite;vertical-align:-3px}
@keyframes auSpin{to{transform:rotate(360deg)}}
.auAcct .auIco{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#fff;background:#4fa8f0;border:2.5px solid var(--line)}
.auAcct .auIco.guest{background:#9b7bd0}.auAcct .auIco.google{background:#fff}
.auAcct .auIco svg{width:26px;height:26px}`;
  document.head.appendChild(st);
}
