import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

/**
 * Firebase config is read from Vite env vars at build time, so nothing is
 * hardcoded in the source. Copy .env.example to .env.local and fill it in.
 * (A Firebase web config is public by design - the real protection is the
 * Firestore security rules in firestore.rules.)
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain,
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (firebaseReady) {
  app = initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);
  // Persistent sessions across refreshes and tabs.
  void setPersistence(authInstance, browserLocalPersistence);
}

export const auth = authInstance as Auth;
export const db = dbInstance as Firestore;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const missingFirebaseKeys = (
  [
    ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
    ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
    ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
    ['VITE_FIREBASE_STORAGE_BUCKET', firebaseConfig.storageBucket],
    ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseConfig.messagingSenderId],
    ['VITE_FIREBASE_APP_ID', firebaseConfig.appId],
    ['VITE_OWNER_EMAIL', import.meta.env.VITE_OWNER_EMAIL],
  ] as const
)
  .filter(([, value]) => !value)
  .map(([key]) => key);

/**
 * This dashboard is single-user: the sign-in screen asks only for a password.
 * The address below is the Firebase Auth identifier the password belongs to and
 * the mailbox reset links go to. It is configured, never typed by the user.
 */
export const ownerEmail = (import.meta.env.VITE_OWNER_EMAIL ?? '').trim();
export const ownerConfigured = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ownerEmail);

export function maskEmail(value: string): string {
  const [local, domain] = value.split('@');
  if (!domain) return value;
  const head = local.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(local.length - 2, 1))}@${domain}`;
}
