/* =====================================================================
   UNIS — ONLINE (Firebase)
   Friends, trading and cloud saves use a free Firebase project.
   Fill in js/config.js (see SETUP.md). Until then the game runs
   in local mode: everything saves in this browser and friends are off.

   This file wraps Firestore in a tiny interface the game uses:
     db.doc(path).get() / set(obj) / update(obj) / delete() / onSnapshot(fn)
     db.collection(path).onSnapshot(fn) / .doc() (new id)
     db.query(path, field, op, value).onSnapshot(fn)   (e.g. trades sent to you)
   ===================================================================== */
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function connect(cfg) {
  if (!cfg || !cfg.apiKey || cfg.apiKey.startsWith('PASTE')) return null;
  const [{ initializeApp }, A, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  const user = await new Promise((res, rej) => {
    const stop = A.onAuthStateChanged(auth, (u) => { if (u) { stop(); res(u); } });
    A.signInAnonymously(auth).catch(rej);
  });
  const fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache?.() });
  const wrapDoc = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } });
  const docRef = (ref) => ({
    id: ref.id, path: ref.path,
    get: async () => wrapDoc(await F.getDoc(ref)),
    set: (d) => F.setDoc(ref, d),
    update: (d) => F.updateDoc(ref, d),
    delete: () => F.deleteDoc(ref),
    onSnapshot: (next, err) => F.onSnapshot(ref, { includeMetadataChanges: true }, (s) => next(wrapDoc(s)), err || (() => {})),
  });
  const wrapQuery = (q, meta = false) => (next, err) => F.onSnapshot(q, { includeMetadataChanges: meta }, (r) => next({ docs: r.docs.map(wrapDoc), size: r.size, empty: r.empty, metadata: { fromCache: r.metadata.fromCache } }), err || (() => {}));
  const db = {
    doc: (path) => docRef(F.doc(fs, path)),
    /* db.query('trades', 'from', '==', uid).onSnapshot(fn): only the documents that match */
    query: (path, field, op, value) => ({ onSnapshot: wrapQuery(F.query(F.collection(fs, path), F.where(field, op, value)), true) }),
    collection: (path) => {
      const c = F.collection(fs, path);
      return {
        doc: (id) => docRef(id ? F.doc(c, id) : F.doc(c)),
        onSnapshot: wrapQuery(c),
      };
    },
  };
  return { db, uid: user.uid };
}
