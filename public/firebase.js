// חיבור ל-Firebase: כניסה אנונימית, שמירת תוצאות ולוח מובילים.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore, collection, addDoc, doc, setDoc, getDocs,
  query, orderBy, limit, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

// ההגדרות של פרויקט ה-Firebase (מ-Project settings ← Your apps).
// הערכים האלה לא סודיים: האבטחה נעשית ב-firestore.rules.
const firebaseConfig = {
  apiKey: 'AIzaSyAxeotRjuhb0RZvYBA2YrrRcqlXhQogdEU',
  authDomain: 'memory-game-60062.firebaseapp.com',
  projectId: 'memory-game-60062',
  storageBucket: 'memory-game-60062.firebasestorage.app',
  messagingSenderId: '657134289401',
  appId: '1:657134289401:web:84c8ba1d8586a504d17d28',
};

export const isConfigured = !firebaseConfig.apiKey.startsWith('PASTE');

let auth = null;
let db = null;
let readyPromise = Promise.resolve(null);

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  // מחכים שהמשתמש יהיה מחובר (אנונימית) לפני כל קריאה/כתיבה.
  readyPromise = new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, user => {
      if (user) { stop(); resolve(user); }
    });
    signInAnonymously(auth).catch(err => { stop(); reject(err); });
  });
}

/** מחזיר את המשתמש המחובר (או null אם Firebase לא מוגדר). */
export function ready() {
  return readyPromise;
}

/** שומר את הכינוי של המשתמש בפרופיל שלו. */
export async function saveProfile(nickname) {
  const user = await ready();
  if (!user) return;
  await setDoc(doc(db, 'users', user.uid), {
    nickname,
    createdAt: serverTimestamp(),
  });
}

/** שומר תוצאה של משחק. */
export async function saveScore({ nickname, score, letter, correct }) {
  const user = await ready();
  if (!user) throw new Error('not-configured');
  await addDoc(collection(db, 'scores'), {
    uid: user.uid,
    nickname,
    score,
    letter,
    correct,
    createdAt: serverTimestamp(),
  });
}

/** מחזיר את 10 התוצאות הגבוהות ביותר. */
export async function getTopScores() {
  const user = await ready();
  if (!user) throw new Error('not-configured');
  const q = query(collection(db, 'scores'), orderBy('score', 'desc'), limit(10));
  const snap = await getDocs(q);
  return { uid: user.uid, rows: snap.docs.map(d => d.data()) };
}
