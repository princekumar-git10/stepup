import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyB9ijRZAeiCbkMPbAHWEHvvW7pVpXQsqzw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'stepup-32de8.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'stepup-32de8',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'stepup-32de8.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '159849697416',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:159849697416:web:a5d4dada1d9bbbcc3a0f3d',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-9XENH2SYB3',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics unavailable (e.g., blocked by browser privacy settings)
    });
}
