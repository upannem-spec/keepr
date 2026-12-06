/**
 * Firebase configuration.
 *
 * 1. Create a project at https://console.firebase.google.com
 * 2. Project settings -> Your apps -> Web app (</>) -> copy the config object
 * 3. Replace the PASTE_* values below with your own
 * 4. Enable Authentication (Email/Password + Google) and Cloud Firestore
 *
 * Note: the Firebase web config is not a secret. It is safe to commit.
 * Access to data is controlled by Firestore security rules (firestore.rules).
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_AUTH_DOMAIN",
  projectId: "PASTE_PROJECT_ID",
  storageBucket: "PASTE_STORAGE_BUCKET",
  messagingSenderId: "PASTE_MESSAGING_SENDER_ID",
  appId: "PASTE_APP_ID",
};

/** True once the placeholders above have been replaced. */
export const isConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.length > 0 && !value.startsWith("PASTE_")
);

let app = null;
let auth = null;
let db = null;

if (isConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);

  // Offline support: notes are cached in IndexedDB, so the app keeps working
  // without a network connection and syncs when it comes back.
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }),
    });
  } catch (error) {
    console.warn("Offline cache unavailable, falling back to memory cache.", error);
    db = getFirestore(app);
  }
}

export { app, auth, db };
