// Ironbound guild for the Android app: Firebase (anonymous sign-in + Firestore).
// Shape matches what the game's guild code already uses in the Claude version:
//   collection.doc(id).set/get/delete, collection.onSnapshot(next, error)
// Data lives at guilds/<code>/members/<player id>; guilds/<code>/members/_meta holds the name and leader.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, deleteDoc, collection, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export async function connect(cfg) {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const uid = await new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, u => { if (u) { off(); resolve(u.uid); } });
    signInAnonymously(auth).catch(e => { off(); reject(e); });
  });
  const fs = getFirestore(app);
  return {
    uid,
    guild(code) {
      const base = collection(fs, 'guilds', code, 'members');
      return {
        doc: id => ({
          set: data => setDoc(doc(base, id), data),
          delete: () => deleteDoc(doc(base, id)),
          get: async () => { const s = await getDoc(doc(base, id)); return { exists: s.exists(), data: () => s.data() }; }
        }),
        onSnapshot: (next, error) => onSnapshot(base,
          snap => next({ metadata: { fromCache: snap.metadata.fromCache }, docs: snap.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })) }),
          e => error && error({ code: 'unavailable', message: String(e && e.message || e) }))
      };
    }
  };
}
