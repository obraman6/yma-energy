import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const defaultFirebaseConfig = {
  apiKey: 'AIzaSyAjgzSlUk3zFOX9uPtSo52Fzki58JguVlU',
  authDomain: 'yma-energy-prod.firebaseapp.com',
  projectId: 'yma-energy-prod',
  storageBucket: 'yma-energy-prod.firebasestorage.app',
  messagingSenderId: '182969380999',
  appId: '1:182969380999:web:38c0c3f4c31eea84958822',
  measurementId: 'G-DYR3L5F30J',
};

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId,
  measurementId: defaultFirebaseConfig.measurementId,
};

export const activeProjectId = config.projectId;
export const activeDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)';

const app = initializeApp(config);

export const auth = getAuth(app);
export const db =
  activeDatabaseId === '(default)' ? getFirestore(app) : getFirestore(app, activeDatabaseId);
export const googleProvider = new GoogleAuthProvider();

export default app;
