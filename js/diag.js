/* =====================================================================
   Uni-mons — DIAGNOSTICS (dev tools > "AR, camera and GPS check")
   Collects what the phone's browser can do and what went wrong last time,
   so a screenshot of the panel tells us why AR or GPS didn't work.
   logEvent(area, text) is called by the game; report() builds the rows.
   ===================================================================== */
const LOG = [];
export function logEvent(area, text) {
  const t = new Date().toTimeString().slice(0, 8);
  LOG.push(`${t} ${area}: ${text}`); if (LOG.length > 40) LOG.shift();
  try { sessionStorage.setItem('epic-diag', JSON.stringify(LOG)); } catch (e) { }
}
try { LOG.push(...(JSON.parse(sessionStorage.getItem('epic-diag')) || [])); } catch (e) { }
export const errText = (e) => e ? `${e.name || 'Error'}${e.message ? ': ' + e.message : ''}` : 'unknown error';

/* Is this a browser that can't do AR, like an app's built-in web view? */
export function browserNote() {
  const ua = navigator.userAgent || '';
  if (/; wv\)/.test(ua) || /FBAN|FBAV|Instagram|Line\/|Snapchat/i.test(ua)) return "This looks like an app's built-in browser. Open the game in Chrome for the camera and AR.";
  if (!/Chrome\//.test(ua) || /EdgA|SamsungBrowser|OPR\//.test(ua)) return 'AR+ works best in Chrome on Android.';
  return '';
}

async function permission(name) {
  try { const p = await navigator.permissions.query({ name }); return p.state; } catch (e) { return 'unknown'; }
}

/* rows of [label, value] */
export async function report(extra = {}) {
  const rows = [];
  const ua = navigator.userAgent || '';
  rows.push(['Address', location.href.split('?')[0]]);
  rows.push(['Secure (https)', String(window.isSecureContext)]);
  rows.push(['Browser', (ua.match(/(Chrome|Firefox|SamsungBrowser|EdgA|OPR)\/[\d.]+/) || ['unknown'])[0] + (/; wv\)/.test(ua) ? ' (built-in web view)' : '')]);
  rows.push(['Android', (ua.match(/Android [\d.]+/) || ['no'])[0]]);
  rows.push(['In fullscreen', String(!!document.fullscreenElement)]);
  rows.push(['WebXR present', String(!!navigator.xr)]);
  let xr = 'no WebXR';
  if (navigator.xr) { try { xr = String(await navigator.xr.isSessionSupported('immersive-ar')); } catch (e) { xr = errText(e); } }
  rows.push(['AR+ supported', xr]);
  rows.push(['Camera API', String(!!navigator.mediaDevices?.getUserMedia)]);
  let cams = '?';
  try { const d = await navigator.mediaDevices.enumerateDevices(); cams = String(d.filter((x) => x.kind === 'videoinput').length); } catch (e) { cams = errText(e); }
  rows.push(['Cameras found', cams]);
  rows.push(['Camera permission', await permission('camera')]);
  rows.push(['Location permission', await permission('geolocation')]);
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    rows.push(['3D graphics', gl ? (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'yes') : 'not available']);
  } catch (e) { rows.push(['3D graphics', errText(e)]); }
  for (const [k, v] of Object.entries(extra)) rows.push([k, String(v)]);
  const note = browserNote(); if (note) rows.push(['Note', note]);
  return rows;
}
export const recent = () => LOG.slice(-15);
