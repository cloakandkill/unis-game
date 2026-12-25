/* =====================================================================
   Uni-mons — THE NOTIFICATION SENDER (a Cloudflare Worker, free plan)
   =====================================================================
   Reaches players' phones while the game is closed. Guide, how to switch
   it on and what it costs: docs/NOTIFICATIONS.md. Words, limits and quiet
   hours come from js/notify-data.js, the same file the game uses.

   No secret is typed, stored in this repo or seen by anyone: the sender
   makes its own signing key the first time it runs and keeps it in its
   own storage (class Keys). It has no key to the game's database either.
   It reads one document at a time with the pass of the player who asks,
   so firestore.rules decide what it can see, exactly as for the game.

   GET  /key                       the public half of the signing key (every phone needs it)
   POST /me    { token, id, sub?, prefs, plan, off }   this phone's address, choices and reminders
   POST /off   { token, id }       forget this phone (and everything, when it was the last one)
   POST /test  { token, id }       a test notification to this phone
   POST /tell  { token, say, to?, id?, flag?, name }   "I just did this": checked, then sent to the friend

   One Player per account holds: phones' push addresses, choices, reminder
   times and today's counts. Never: messages, places, save data.
   ===================================================================== */
import { DurableObject } from 'cloudflare:workers';
import { NOTIFY as D } from '../js/notify-data.js';
import { FIREBASE } from '../js/config.js';
import '../js/notify-rules.js';
import { seal } from './seal.js';

const R = globalThis.NotifyRules, MIN = 6e4, enc = new TextEncoder();
const PUSH_HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];   // the browsers' own push services, nothing else
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const err = (status, message) => Object.assign(new Error(message), { status });
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/* =============================== who is asking =============================== */
/* the pass Firebase gives a signed-in player: signed by Google, for this project, not run out */
let certs = { keys: {}, till: 0 };
async function whoIs(token, env) {
  const [h, p, s] = String(token || '').split('.'); if (!s) throw err(401, 'sign in'); let head, body;
  try { head = JSON.parse(new TextDecoder().decode(unb64(h))); body = JSON.parse(new TextDecoder().decode(unb64(p))); } catch (e) { throw err(401, 'sign in'); }
  if (head.alg !== 'RS256') throw err(401, 'sign in');
  if (!certs.keys[head.kid] || Date.now() > certs.till) {
    if (Date.now() < (certs.tried || 0) + 10e3 && Date.now() < certs.till) throw err(401, 'sign in');     // made-up key names can't make us ask Google again and again
    const r = await fetch(env.TEST_CERTS || 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'); if (!r.ok) throw err(503, 'try again');
    const keys = {}; for (const k of (await r.json()).keys || []) keys[k.kid] = await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    certs = { keys, tried: Date.now(), till: Date.now() + 1000 * Math.min(21600, +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '') || [])[1] || 3600) };
  }
  const k = certs.keys[head.kid], now = Date.now() / 1000, project = FIREBASE.projectId;
  if (!k || !(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, unb64(s), enc.encode(`${h}.${p}`)))) throw err(401, 'sign in');
  if (body.aud !== project || body.iss !== `https://securetoken.google.com/${project}` || !(body.exp > now) || !(body.iat <= now + 300) || !body.sub || typeof body.sub !== 'string') throw err(401, 'sign in');
  return body.sub;
}
/* one document of the game's database, read as that player */
const plain = (v) => { const [t, x] = Object.entries(v || {})[0] || []; return t === 'mapValue' ? fields(x.fields) : t === 'arrayValue' ? (x.values || []).map(plain) : t === 'integerValue' ? +x : t === 'timestampValue' ? Date.parse(x) : t === 'nullValue' ? null : x; };
const fields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, plain(v)]));
async function read(path, token, env) {
  const r = await fetch(`${env.TEST_DB || 'https://firestore.googleapis.com'}/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/${path}`, { headers: { Authorization: 'Bearer ' + token } });
  return r.ok ? fields((await r.json()).fields) : null;
}

/* =============================== did it really happen? ===============================
   Each check reads the one document that proves it, and says who should hear.
   Add one here for a new notification that a player causes for somebody else. */
const OK_ID = /^[A-Za-z0-9_-]{1,128}$/, fresh = (t, min = 5) => Math.abs(Date.now() - t) < min * MIN;
const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
const friendDoc = (test) => async (me, o, get) => { const f = await get('friends/' + pair(me, o.to)); return f && f.users?.includes(me) && f.users.includes(o.to) && test(f, me, o.to) ? [{ to: o.to, who: me, vars: { name: o.name, text: test.text?.(f) } }] : []; };
const wrote = (f, me) => f.st === 'friends' && f.lm?.by === me && fresh(f.lm.at); wrote.text = (f) => (f.lm.k === 's' ? '' : f.lm.t);
const CHECKS = {
  message: friendDoc(wrote),
  request: friendDoc((f, me) => f.st === 'pending' && f.by === me && fresh(f.at)),
  accepted: friendDoc((f, me, to) => f.st === 'friends' && f.by === to && fresh(f.since)),
  gift: friendDoc((f, me, to) => f.st === 'friends' && fresh(f.gift?.[to]?.at)),
  trade: async (me, o, get) => { const t = await get('trades/' + o.id); return t?.from === me && t.to === o.to && t.status === 'offered' && fresh(t.at, 15) ? [{ to: t.to, who: me, vars: { name: o.name } }] : []; },
  traded: async (me, o, get) => { const t = await get('trades/' + o.id); return t?.to === me && t.from === o.to && t.status === 'accepted' ? [{ to: t.from, who: me, vars: { name: o.name } }] : []; },
  battle: async (me, o, get) => { const b = await get('battles/' + o.id); return b?.a === me && b.b === o.to && b.st === 'invite' && !b.rk && fresh(b.at) ? [{ to: b.b, who: me, vars: { name: o.name } }] : []; },
  battleOn: async (me, o, get) => { const b = await get('battles/' + o.id); return b?.b === me && b.a === o.to && b.st === 'on' && !b.rk && fresh(b.at) ? [{ to: b.a, who: me, vars: { name: o.name } }] : []; },
  /* a battle for a flag began: tell its guards, and remember them, because a win takes their names off the flag */
  attack: async (me, o, get, my) => {
    const by = await get('flagby/' + me), f = by?.s === o.flag && fresh(by.sa) ? await get('flags/' + o.flag) : null; if (!f?.g) return [];
    const l = Object.keys(f.g).filter((u) => u !== me).slice(0, 5); await my.siege(await short(o.flag), l); return l.map((to) => ({ to, who: o.flag, spot: o.flag }));
  },
  lost: async (me, o, get, my) => {
    const f = await get('flags/' + o.flag); if (f?.by !== me || !fresh(f.t)) return []; const l = await my.siege(await short(o.flag)), faction = FACTIONS[f.f] || '';
    return l.map((to) => ({ to, who: o.flag, spot: o.flag, vars: { faction } }));
  },
};
const FACTIONS = { gloom: 'Monster', arcane: 'Wizard', dragon: 'Dragon Tamer', pixel: 'Gamer', hub: 'World Hopper' };   // like LANDS[id].faction in js/data.js (tools/check_notify.mjs compares them)
const short = async (s) => b64(await crypto.subtle.digest('SHA-256', enc.encode(s))).slice(0, 32);

/* =============================== the address =============================== */
export default {
  async fetch(req, env) {
    const site = req.headers.get('Origin') || '', sites = env.TEST_SITE ? [...D.sender.sites, env.TEST_SITE] : D.sender.sites;
    const head = { 'Access-Control-Allow-Origin': sites.includes(site) ? site : sites[0], 'Vary': 'Origin', 'Cache-Control': 'no-store' }, say = (o, status = 200) => Response.json(o, { status, headers: head });
    try {
      const path = new URL(req.url).pathname.slice(1);
      if (req.method === 'OPTIONS') return new Response(null, { headers: { ...head, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
      const keys = () => env.KEYS.get(env.KEYS.idFromName('vapid'));
      if (req.method === 'GET') return path === 'key' ? say({ key: await keys().open() }) : say({ epic: 'notification sender', on: D.on });
      if (req.method !== 'POST') throw err(405, 'no'); const text = await req.text(); if (text.length > 24000) throw err(413, 'too big');
      let o; try { o = JSON.parse(text); } catch (e) { throw err(400, 'not json'); }
      const me = await whoIs(o.token, env), my = env.PLAYER.get(env.PLAYER.idFromName(me));
      if (path === 'me') { const r = await my.sync({ id: str(o.id, 40), sub: o.sub ? address(o.sub, env) : null, prefs: o.prefs, plan: o.plan, off: o.off }); if (!r) throw err(410, 'send the address again'); return say({ ok: 1 }); }
      if (path === 'off') { await my.forget(str(o.id, 40)); return say({ ok: 1 }); }
      if (path === 'test') return say({ ok: await my.test(str(o.id, 40)) });
      if (path === 'tell') {
        const f = Object.prototype.hasOwnProperty.call(CHECKS, o.say) ? CHECKS[o.say] : null; if (!f || !D.on) throw err(400, 'unknown');
        for (const k of ['to', 'id', 'flag']) if (o[k] !== undefined && !(typeof o[k] === 'string' && OK_ID.test(o[k]))) throw err(400, 'bad ' + k);
        if (!(await my.mayTell())) throw err(429, 'enough for today');
        const l = await f(me, { to: o.to || '-', id: o.id || '-', flag: o.flag || '-', name: str(o.name, 14) }, (p) => read(p, o.token, env), my);
        await Promise.all(l.map((e) => env.PLAYER.get(env.PLAYER.idFromName(e.to)).hear({ say: o.say, who: e.who, spot: e.spot || null, vars: e.vars || {} }).catch((x) => console.warn('hear', x?.message))));
        return say({ ok: 1 });                                  // never says whether the friend has notifications on
      }
      throw err(404, 'no');
    } catch (e) { if (!e.status) console.error(e?.stack || e); return say({ error: e.status ? e.message : 'something went wrong' }, e.status || 500); }
  },
};
function address(s, env) {
  let u; try { u = new URL(s.endpoint); } catch (e) { throw err(400, 'bad address'); }
  if (!env.TEST_PUSH && (u.protocol !== 'https:' || !PUSH_HOSTS.some((h) => h.test(u.hostname)))) throw err(400, 'bad address');
  const p = str(s.keys?.p256dh, 200), a = str(s.keys?.auth, 60); if (unb64(p).length !== 65 || unb64(a).length !== 16 || u.href.length > 1000) throw err(400, 'bad address'); return { u: u.href, p, a };
}

/* =============================== one player =============================== */
export class Player extends DurableObject {
  async load() { return (await this.ctx.storage.get('me')) || null; }
  async save(m) {
    const next = Math.min(...(m.plan || []).filter((p) => !m.done?.[p.key]).map((p) => R.afterQuiet(R.prefs(D, m.prefs).quiet, p.at, m.off)), m.held?.length ? R.afterQuiet(R.prefs(D, m.prefs).quiet, Date.now(), m.off) : Infinity);
    await this.ctx.storage.put('me', m); if (Number.isFinite(next)) await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 1000)); else await this.ctx.storage.deleteAlarm();
  }
  /* the game is open on one of this player's phones */
  async sync({ id, sub, prefs, plan, off }) {
    const m = (await this.load()) || { phones: {}, done: {}, held: [] }; if (!id || (!sub && !m.phones[id])) return false;
    if (sub) { m.phones[id] = { ...sub, at: Date.now() }; for (const k of Object.keys(m.phones)) if (k !== id && m.phones[k].u === sub.u) delete m.phones[k]; const l = Object.entries(m.phones).sort((a, b) => b[1].at - a[1].at); m.phones = Object.fromEntries(l.slice(0, 6)); }
    m.prefs = R.prefs(D, prefs); m.off = Number.isFinite(off) && Math.abs(off) <= 900 ? Math.round(off) : 0; m.held = [];      // they're here: nothing left to catch up on
    m.plan = (Array.isArray(plan) ? plan : []).slice(0, 20).map((p) => ({ key: str(p?.key, 80), at: +p?.at || 0, n: { say: str(p?.n?.say, 20), kind: str(p?.n?.kind, 20), title: str(p?.n?.title, 80), body: str(p?.n?.body, 160), tag: str(p?.n?.tag, 60), open: str(p?.n?.open, 60) } })).filter((p) => p.key && p.at > Date.now() - 864e5 && p.at < Date.now() + 40 * 864e5 && R.find(D, p.n.say));
    await this.save(m); return true;
  }
  async forget(id) { const m = await this.load(); if (!m) return; delete m.phones[id]; if (Object.keys(m.phones).length) return this.save(m); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async test(id) { const m = await this.load(), p = m?.phones[id]; if (!p) return 0; const t = Date.now(); if (t - (this.tested || 0) < 2500) return 1; this.tested = t; return this.push(m, { n: { title: D.words.testTitle, body: D.words.testBody, tag: 'test', open: 'home' }, force: 1 }, 5, true, [id]); }
  /* how much one player may set off in a day, so nobody can use the sender to pester or to use up the free plan */
  async mayTell() { const d = Math.floor(Date.now() / 864e5); if (this.told?.d !== d) this.told = { d, n: 0, at: 0 }; return ++this.told.n <= 400; }
  /* the guards of a flag this player is battling for: kept while the battle lasts (at most two hours), under a scrambled name */
  async siege(flag, guards) {
    if (guards) { await this.ctx.storage.put('siege', { flag, guards, at: Date.now() }); return guards; }
    const s = await this.ctx.storage.get('siege'); if (s) await this.ctx.storage.delete('siege'); return s?.flag === flag && Date.now() - s.at < 2 * 36e5 ? s.guards : [];
  }
  /* something happened to this player */
  async hear({ say, who, spot, vars }) {
    const m = await this.load(); if (!m || !Object.keys(m.phones).length) return; const P = R.prefs(D, m.prefs), n = R.make(D, P, say, vars, who), t = Date.now(), f = R.find(D, say); if (!n) return;
    const why = R.check(D, P, m.book, n, t, m.off);
    if (why === 'quiet') { if (f.say.hold !== false && !m.held.some((h) => h.n.tag === n.tag && h.n.say === n.say) && m.held.length < 30) { m.held.push({ n, spot, vars: spot ? vars : undefined }); await this.save(m); } return; }
    if (why !== 'ok') return; m.book = R.count(D, m.book, n, t, m.off); await this.save(m); await this.push(m, { n, spot, vars: spot ? vars : undefined }, f.say.liveMinutes, true);
  }
  /* reminders whose time has come, and what waited for the end of quiet hours */
  async alarm() {
    const m = await this.load(); if (!m) return; const P = R.prefs(D, m.prefs), t = Date.now() + 2000; let out = [];
    const r = R.due(D, P, m.plan, m.done, m.book, t, m.off, 3); m.done = r.done; m.book = r.book; out = r.show.map((n) => ({ n, key: m.plan.find((p) => p.n === n)?.key }));
    if (m.held.length && !R.inQuiet(P.quiet, t, m.off)) { const l = m.held, n = R.summary(D, l.map((h) => h.n)); if (R.check(D, P, m.book, n, t, m.off) !== 'many') { m.book = R.count(D, m.book, n, t, m.off); out.push(l.length === 1 ? l[0] : { n }); } m.held = []; }
    await this.save(m); for (const o of out) await this.push(m, o, R.find(D, o.n.say)?.say.liveMinutes || 720, false);
  }
  /* to every phone of this player. An address that's gone is forgotten */
  async push(m, o, minutes, now, only) {
    const text = enc.encode(JSON.stringify(o)), topic = await short(o.n.tag || 'epic'); let sent = 0, gone = false;
    for (const [id, p] of Object.entries(m.phones)) {
      if (only && !only.includes(id)) continue;
      try {
        const auth = await this.env.KEYS.get(this.env.KEYS.idFromName('vapid')).sign(new URL(p.u).origin), body = await seal(text, unb64(p.p), unb64(p.a));
        const r = await fetch(p.u, { method: 'POST', body, headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(minutes * 60), Urgency: now ? 'high' : 'normal', Topic: topic, Authorization: auth } });
        if (r.ok) sent++; else { console.warn('push', new URL(p.u).hostname, r.status); if (r.status === 404 || r.status === 410) { delete m.phones[id]; gone = true; } } await r.body?.cancel();
      } catch (e) { console.warn('push', e?.message); }
    }
    if (gone) { const k = await this.load(); if (k) { for (const id of Object.keys(k.phones)) if (!m.phones[id]) delete k.phones[id]; if (Object.keys(k.phones).length) await this.save(k); else { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); } } }
    return sent;
  }
}

/* =============================== the signing key ===============================
   Push services only take notifications signed by the key a phone subscribed with (RFC 8292).
   Made here, on the first run. The private half never leaves this class: there is no call that returns it. */
export class Keys extends DurableObject {
  async pair() {
    if (this.k) return this.k; let s = await this.ctx.storage.get('key');
    if (!s) { const g = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); s = { priv: await crypto.subtle.exportKey('jwk', g.privateKey), pub: b64(await crypto.subtle.exportKey('raw', g.publicKey)) }; await this.ctx.storage.put('key', s); }
    return this.k = { pub: s.pub, priv: await crypto.subtle.importKey('jwk', s.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  }
  async open() { return this.ctx.blockConcurrencyWhile(async () => (await this.pair()).pub); }
  async sign(aud) {
    const c = (this.cache ||= {}), now = Math.floor(Date.now() / 1000); if (c[aud]?.till > now) return c[aud].v; const k = await this.ctx.blockConcurrencyWhile(() => this.pair());
    const t = `${b64(enc.encode('{"typ":"JWT","alg":"ES256"}'))}.${b64(enc.encode(JSON.stringify({ aud, exp: now + 12 * 3600, sub: D.sender.contact })))}`, s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.priv, enc.encode(t));
    c[aud] = { v: `vapid t=${t}.${b64(s)}, k=${k.pub}`, till: now + 6 * 3600 }; return c[aud].v;
  }
}
