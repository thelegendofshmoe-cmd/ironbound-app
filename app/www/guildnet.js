// Ironbound online features for the Android app: Firebase (sign-in + Firestore).
// Guild: guilds/<code>/members/<player id>; guilds/<code>/members/_meta holds the name, leader and removed players.
// Online save: users/<account id>/heroes/<hero id> holds one hero's whole save, readable only by that account.
// Every phone starts with an anonymous account. Creating an account with an email and password keeps the
// same account id (so guild cards and leadership carry over); signing in on another phone switches to it.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged, EmailAuthProvider, linkWithCredential,
  signInWithEmailAndPassword, sendPasswordResetEmail, GoogleAuthProvider, signInWithCredential } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, getDocs, deleteDoc, collection, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// Plain-words messages for the sign-in errors people actually hit.
function why(e) {
  const c = String((e && e.code) || '');
  if (c.includes('email-already-in-use') || c.includes('credential-already-in-use')) return 'That email already has an account. Use "I already have an account" instead.';
  if (c.includes('invalid-email')) return 'That email doesn’t look right.';
  if (c.includes('weak-password')) return 'Use a password of at least 8 characters.';
  if (c.includes('wrong-password') || c.includes('invalid-credential') || c.includes('user-not-found') || c.includes('invalid-login')) return 'That email and password don’t match an account.';
  if (c.includes('too-many-requests')) return 'Too many tries. Wait a few minutes and try again.';
  if (c.includes('network')) return 'No internet connection right now.';
  if (c.includes('operation-not-allowed')) return 'That way of signing in isn’t switched on for this app yet.';
  return 'That didn’t work. Try again in a moment.';
}

export async function connect(cfg) {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  await new Promise((resolve, reject) => {
    const off = onAuthStateChanged(auth, u => {
      if (u) { off(); resolve(); }
      else signInAnonymously(auth).catch(e => { off(); reject(e); });
    });
  });
  const fs = getFirestore(app);
  const me = () => auth.currentUser;
  const heroes = () => collection(fs, 'users', me().uid, 'heroes');
  const api = {
    get uid() { return me().uid; },
    account() { const u = me(); return { id: u.uid, email: u.isAnonymous ? '' : (u.email || ''), anon: u.isAnonymous }; },
    // Turn this phone's anonymous account into an email account: same account id, nothing is lost.
    async create(email, password) {
      try { await linkWithCredential(me(), EmailAuthProvider.credential(email, password)); await me().getIdToken(true); return { ok: true }; }
      catch (e) { return { ok: false, msg: why(e) }; }
    },
    // Sign in to an account made on another phone. The account id changes to that account's.
    async signIn(email, password) {
      try { await signInWithEmailAndPassword(auth, email, password); return { ok: true }; }
      catch (e) { return { ok: false, msg: why(e) }; }
    },
    // Sign in with the Google account on the phone (the app passes Google's id token).
    // A new Google account keeps this phone's account id; one used before switches to that account.
    async google(idToken) {
      const cred = GoogleAuthProvider.credential(idToken);
      try {
        if (me().isAnonymous) {
          try { await linkWithCredential(me(), cred); await me().getIdToken(true); return { ok: true, switched: false }; }
          catch (e) {
            const c = String((e && e.code) || '');
            if (!c.includes('credential-already-in-use') && !c.includes('email-already-in-use')) throw e;
            await signInWithCredential(auth, GoogleAuthProvider.credentialFromError(e) || cred);
            return { ok: true, switched: true };
          }
        }
        await signInWithCredential(auth, cred); return { ok: true, switched: true };
      } catch (e) { return { ok: false, msg: why(e) }; }
    },
    async reset(email) {
      try { await sendPasswordResetEmail(auth, email); return { ok: true }; }
      catch (e) { return { ok: false, msg: why(e) }; }
    },
    // Online save, one document per hero. Only for an email account: an anonymous one is lost with the phone.
    async saveHero(id, body) { if (me().isAnonymous) return false; await setDoc(doc(heroes(), id), body); return true; },
    async loadHero(id) { if (me().isAnonymous) return null; const s = await getDoc(doc(heroes(), id)); return s.exists() ? s.data() : null; },
    async listHeroes() {
      if (me().isAnonymous) return [];
      const q = await getDocs(heroes());
      return q.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    async removeHero(id) { if (!me().isAnonymous) await deleteDoc(doc(heroes(), id)); },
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
  return api;
}
