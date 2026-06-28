import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: "optical-sentry-kpnh2.firebasestorage.app",
  messagingSenderId: "264132453574",
  appId: "1:264132453574:web:3b6be545c0d73f731a23c7"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, "ai-studio-7250c51b-a12f-427d-8ba0-2b3eee983d7b");
const googleProvider = new GoogleAuthProvider();

export { app, auth, db, googleProvider };
