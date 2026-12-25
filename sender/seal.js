/* Uni-mons — the notification sender: locks a notification so that only the phone it's for can open it.
   The push services (Google, Apple, Mozilla) only see a locked box. RFC 8291 and RFC 8188; tools/check_notify.mjs
   tries it on the worked example of RFC 8291. */
const enc = new TextEncoder(), cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
/* text, phoneKey (65 bytes), auth (16 bytes) -> the body to send. fixed: a known key pair and salt, for the test */
export async function seal(text, phoneKey, auth, fixed) {
  const own = fixed?.pair || (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])), pub = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey)), salt = fixed?.salt || crypto.getRandomValues(new Uint8Array(16));
  const theirs = await crypto.subtle.importKey('raw', phoneKey, { name: 'ECDH', namedCurve: 'P-256' }, false, []), shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, own.privateKey, 256));
  const hkdf = async (ikm, s, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const ikm = await hkdf(shared, auth, cat(enc.encode('WebPush: info\0'), phoneKey, pub), 32), cek = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(text, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, box);
}
