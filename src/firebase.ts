import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const env = import.meta.env;
const useEmulators = env.VITE_USE_EMULATORS === "true";

// Offentlig web-konfigurasjon for planner-bilgarasjen (ikke hemmelig). Kan overstyres med VITE_FIREBASE_*.
const defaults = {
  apiKey: "AIzaSyDDw4DuBAw-MC7HvxJ1d3tIumhA2kcSimo",
  authDomain: "planner-bilgarasjen.firebaseapp.com",
  projectId: "planner-bilgarasjen",
  storageBucket: "planner-bilgarasjen.firebasestorage.app",
  messagingSenderId: "896362355348",
  appId: "1:896362355348:web:16258938e3cd51fde0b281",
};

const app = initializeApp(
  useEmulators
    ? { apiKey: "demo-key", projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-bilgarasjen" }
    : {
        apiKey: env.VITE_FIREBASE_API_KEY || defaults.apiKey,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || defaults.authDomain,
        projectId: env.VITE_FIREBASE_PROJECT_ID || defaults.projectId,
        storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || defaults.storageBucket,
        messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaults.messagingSenderId,
        appId: env.VITE_FIREBASE_APP_ID || defaults.appId,
      },
);

export const auth = getAuth(app);
export const db = getFirestore(app);

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
