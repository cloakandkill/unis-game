/* =====================================================================
   Uni-mons — CAMERA AND LOCATION PERMISSIONS
   Browsers only show a permission prompt while it is still "ask". Once a
   player blocks it, no page can show the prompt again: they have to allow
   it in the browser's site settings (steps below, per phone and browser).
   ask() requests the camera and then location straight from a tap (the
   prompts need a tap on some phones), and reports what happened to each.
   ===================================================================== */
import * as DIAG from './diag.js?v=20261225.2244';
const gameName = () => (typeof GAME !== 'undefined' && GAME.name) || 'Uni-mons';   // the game's name: GAME.name in js/data.js

/* which browser is this? (for the right steps) */
export function platform() {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // a Home Screen app (added from the browser) is the real browser, whatever its user agent says
  const standalone = navigator.standalone === true || (typeof matchMedia === 'function' && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  // only apps we know open links inside themselves; a guess here hides the location prompt, so stay strict
  // (the Google app is left out on purpose: its browser can use location and the camera)
  const inApp = !standalone && (/; wv\)/.test(ua) || /FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|Discord\/| Line\//.test(ua));
  if (inApp) return 'inapp';
  if (ios) return /CriOS/.test(ua) ? 'ios-chrome' : 'ios-safari';
  if (/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'android-firefox' : 'android-chrome';
  return 'desktop';
}

export async function state(name) { try { return (await navigator.permissions.query({ name })).state; } catch (e) { return 'unknown'; } }

/* ask for the camera, then location. Must be called straight from a tap. */
export async function ask({ camera = true, location = true } = {}) {
  const out = {};
  if (camera) {
    if (!navigator.mediaDevices?.getUserMedia) out.camera = { ok: false, name: window.isSecureContext ? 'NoCameraAPI' : 'NotHttps' };
    else {
      try { const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); st.getTracks().forEach((t) => t.stop()); out.camera = { ok: true }; }
      catch (e) { out.camera = { ok: false, name: e?.name || 'Error', msg: e?.message || '' }; }
    }
    DIAG.logEvent('permissions', 'camera ' + (out.camera.ok ? 'allowed' : out.camera.name));
  }
  if (location) {
    out.location = await new Promise((res) => {
      if (!navigator.geolocation) return res({ ok: false, name: 'NoGeolocationAPI' });
      navigator.geolocation.getCurrentPosition(() => res({ ok: true }), (e) => res({ ok: false, name: ['', 'PERMISSION_DENIED', 'POSITION_UNAVAILABLE', 'TIMEOUT'][e.code] || 'ERROR', msg: e.message || '' }), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
    DIAG.logEvent('permissions', 'location ' + (out.location.ok ? 'allowed' : out.location.name));
  }
  out.cameraState = await state('camera'); out.locationState = await state('geolocation');
  return out;
}

/* plain steps to turn a blocked permission back on, for this phone and browser */
export function stepsHtml(what) {   // what: 'camera' | 'location'
  const P = platform(), W = what === 'camera' ? 'Camera' : 'Location';
  const steps = {
    inapp: [`You opened ${gameName()} inside another app (a chat or social app). Those built-in browsers often can't use the ${what}.`, 'Tap the app\'s menu (⋮ or …) and choose "Open in browser", or copy the link below and paste it into Chrome (Android) or Safari (iPhone).'],
    'android-chrome': [`In Chrome, tap the icon left of the web address (a lock or two sliders), then Permissions (or Site settings), then turn ${W} on (Allow).`, `If it's already allowed: open the phone's Settings > Apps > Chrome > Permissions > ${W} > Allow${what === 'location' ? ', and make sure Location is on in the quick settings' : ''}.`, 'Then come back and tap Try again.'],
    samsung: [`In Samsung Internet, tap ☰ > Settings > Sites and downloads > Site permissions > ${W}, and allow this site (or open ${gameName()} in Chrome).`, `Also check the phone's Settings > Apps > Samsung Internet > Permissions > ${W}.`],
    'android-firefox': [`In Firefox, tap the lock left of the address > ${W} > Allow (or open ${gameName()} in Chrome, which also supports AR+).`],
    'ios-safari': [`On iPhone, tap "aA" in Safari's address bar > Website Settings > ${W} > Allow.`, what === 'location' ? 'Also check Settings > Privacy & Security > Location Services is on, and Safari Websites is set to "While Using".' : 'Also check Settings > Safari > Camera is set to Ask or Allow.', 'Then reload the page.'],
    'ios-chrome': [`On iPhone, open Settings > Chrome > ${W} and allow it${what === 'location' ? ' ("While Using"), and check Settings > Privacy & Security > Location Services is on' : ''}.`, 'Then reload the page.'],
    desktop: [`Click the icon left of the address bar and allow ${what}.`],
  }[P];
  return `<ol class="permSteps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>${P === 'inapp' ? `<div class="btns"><button class="btn" data-copylink>Copy link</button></div>` : ''}`;
}
export function wireCopy(root) {
  root.querySelectorAll('[data-copylink]').forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(location.href.split('#')[0]); b.textContent = 'Link copied'; } catch (e) { b.textContent = location.href.split('#')[0]; } });
}
const nice = (r, st) => r?.ok ? 'Allowed' : st === 'denied' || r?.name === 'NotAllowedError' || r?.name === 'PERMISSION_DENIED' ? 'Blocked' : r?.name === 'NotHttps' ? 'Needs the https address' : r?.name === 'NotFoundError' || r?.name === 'OverconstrainedError' ? 'No camera found' : r?.name === 'NotReadableError' ? 'Camera busy in another app' : r?.name === 'POSITION_UNAVAILABLE' ? 'Location is off on the phone' : r?.name === 'TIMEOUT' ? 'No GPS signal yet' : r ? `Not available (${r.name})` : '-';
/* the result, as html for a sheet or modal */
export function resultHtml(r) {
  const rows = [['Camera', nice(r.camera, r.cameraState), r.camera?.ok], ['Location', nice(r.location, r.locationState), r.location?.ok]];
  let html = `<div class="permRes">${rows.map(([k, v, ok]) => `<div class="${ok ? 'ok' : 'bad'}"><b>${k}</b><span>${ok ? '✔' : '✘'} ${v}</span></div>`).join('')}</div>`;
  if (r.camera && !r.camera.ok) html += `<h4>Turn the camera on</h4>${stepsHtml('camera')}`;
  if (r.location && !r.location.ok && r.location.name !== 'TIMEOUT') html += `<h4>Turn location on</h4>${stepsHtml('location')}`;
  return html;
}
