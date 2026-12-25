/* =====================================================================
   Uni-mons — ONLINE (Firebase)
   Accounts, friends, chat, trading, friend battles and cloud saves use a
   free Firebase project. Fill in js/config.js (see SETUP.md). Until then
   the game runs in local mode: everything saves in this browser and the
   social features are off.

   connect(cfg) loads the SDK and returns
     { db, A, auth, user, redirectError }   (or null in local mode)
   It does NOT sign anyone in: js/auth.js shows the sign-in screen
   (Google, email, or guest) when nobody is signed in on this phone.

   db is a tiny wrapper the game uses:
     db.doc(path).get() / set(obj, merge?) / update(obj) / delete() / onSnapshot(fn)
     db.collection(path).doc(id?)         (a new id when id is left out)
     db.query(path, field, op, value).onSnapshot(fn)       (simple filter)
     db.q(path, { where: [[f, op, v]...], orderBy: [[f, 'asc'|'desc']], limit, startAfter })
        .get() / .onSnapshot(fn)            (f '__id__' means the document id)
     db.batch(): .set(path, obj, merge?) .update(path, obj) .delete(path) .commit()
     db.now()   server time (rules can check it)   db.inc(n)   db.del()   db.ts(ms) a timestamp
   Timestamps come back as numbers (milliseconds) so game code never sees
   Firestore types.
   ===================================================================== */
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function connect(cfg) {
  if (!cfg || !cfg.apiKey || cfg.apiKey.startsWith('PASTE')) return null;
  const [{ initializeApp }, A, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  // coming back from a sign-in redirect (only used when a popup was blocked): pick up the result or the error
  let redirectError = null;
  try { await A.getRedirectResult(auth); } catch (e) { redirectError = e; }
  if (auth.authStateReady) await auth.authStateReady();
  else await new Promise((res) => { const stop = A.onAuthStateChanged(auth, () => { stop(); res(); }); });
  const fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache?.() });
  return { db: wrap(F, fs), A, auth, user: auth.currentUser, redirectError };
}

/* the wrapper, separate so test harnesses can build it over a fake Firestore module */
export function wrap(F, fs) {
  /* Firestore Timestamps -> milliseconds, all the way down (small docs only) */
  const plain = (v) => {
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (Array.isArray(v)) return v.map(plain);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; }
    return v;
  };
  const wrapDoc = (s) => ({ id: s.id, exists: s.exists(), data: () => plain(s.data({ serverTimestamps: 'estimate' })), metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } });
  const wrapQ = (r) => ({ docs: r.docs.map(wrapDoc), size: r.size, empty: r.empty, metadata: { fromCache: r.metadata.fromCache } });
  const docRef = (ref) => ({
    id: ref.id, path: ref.path,
    get: async () => wrapDoc(await F.getDoc(ref)),
    set: (d, merge) => F.setDoc(ref, d, merge ? { merge: true } : {}),
    update: (d) => F.updateDoc(ref, d),
    delete: () => F.deleteDoc(ref),
    onSnapshot: (next, err) => F.onSnapshot(ref, { includeMetadataChanges: true }, (s) => next(wrapDoc(s)), err || (() => {})),
  });
  const fieldOf = (f) => (f === '__id__' ? F.documentId() : f);
  const buildQ = (path, o = {}) => {
    const parts = [];
    for (const [f, op, v] of o.where || []) parts.push(F.where(fieldOf(f), op, v));
    for (const [f, dir] of o.orderBy || []) parts.push(F.orderBy(fieldOf(f), dir || 'asc'));
    if (o.startAfter !== undefined) parts.push(Array.isArray(o.startAfter) ? F.startAfter(...o.startAfter) : F.startAfter(o.startAfter));   // a list: one value per orderBy
    if (o.limit) parts.push(F.limit(o.limit));
    return F.query(F.collection(fs, path), ...parts);
  };
  return {
    doc: (path) => docRef(F.doc(fs, path)),
    /* db.query('trades', 'from', '==', uid).onSnapshot(fn): only the documents that match */
    query: (path, field, op, value) => ({ onSnapshot: (next, err) => F.onSnapshot(buildQ(path, { where: [[field, op, value]] }), { includeMetadataChanges: true }, (r) => next(wrapQ(r)), err || (() => {})) }),
    q: (path, o = {}) => {
      const q = buildQ(path, o);
      return { get: async () => wrapQ(await F.getDocs(q)), onSnapshot: (next, err) => F.onSnapshot(q, { includeMetadataChanges: !!o.meta }, (r) => next(wrapQ(r)), err || (() => {})) };
    },
    collection: (path) => {
      const c = F.collection(fs, path);
      return { doc: (id) => docRef(id ? F.doc(c, id) : F.doc(c)), onSnapshot: (next, err) => F.onSnapshot(c, (r) => next(wrapQ(r)), err || (() => {})) };
    },
    batch: () => {
      const b = F.writeBatch(fs);
      const w = {
        set: (path, d, merge) => { b.set(F.doc(fs, path), d, merge ? { merge: true } : {}); return w; },
        update: (path, d) => { b.update(F.doc(fs, path), d); return w; },
        delete: (path) => { b.delete(F.doc(fs, path)); return w; },
        commit: () => b.commit(),
      };
      return w;
    },
    newId: (path) => F.doc(F.collection(fs, path)).id,
    now: () => F.serverTimestamp(),
    inc: (n) => F.increment(n),
    del: () => F.deleteField(),
    ts: (ms) => F.Timestamp.fromMillis(ms),
  };
}
