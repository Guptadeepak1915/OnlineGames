import { firebaseConfig, firebaseConfigured } from "./firebase-config.js";

const sdk = firebaseConfigured
  ? await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js"),
    ])
  : null;
const [appSdk, authSdk, databaseSdk] = sdk || [];
const app = firebaseConfigured
  ? appSdk.getApps()[0] || appSdk.initializeApp(firebaseConfig)
  : null;

export const auth = app ? authSdk.getAuth(app) : null;
export const db = app ? databaseSdk.getDatabase(app) : null;
export const backendReady = firebaseConfigured;
const unavailable = () => { throw new Error("Firebase is not configured."); };
export const onAuthStateChanged = sdk ? authSdk.onAuthStateChanged : unavailable;
export const signInAnonymously = sdk ? authSdk.signInAnonymously : unavailable;
export const ref = sdk ? databaseSdk.ref : unavailable;
export const get = sdk ? databaseSdk.get : unavailable;
export const set = sdk ? databaseSdk.set : unavailable;
export const update = sdk ? databaseSdk.update : unavailable;
export const push = sdk ? databaseSdk.push : unavailable;
export const remove = sdk ? databaseSdk.remove : unavailable;
export const onValue = sdk ? databaseSdk.onValue : unavailable;
export const onDisconnect = sdk ? databaseSdk.onDisconnect : unavailable;
export const runTransaction = sdk ? databaseSdk.runTransaction : unavailable;
export const serverTimestamp = sdk ? databaseSdk.serverTimestamp : unavailable;
