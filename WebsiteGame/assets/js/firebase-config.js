// Copy the public Web App config from Firebase Console → Project settings → Apps.
// Keep these values empty until the Firebase project is ready.
export const firebaseConfig = {
  apiKey: "AIzaSyDT0wthmMjqGj83wrrpXtjCEry_dXZ-1D8",
  authDomain: "onlinewebsitegame-ba236.firebaseapp.com",
  // Add the URL shown under Firebase Console → Realtime Database.
  databaseURL: "https://onlinewebsitegame-ba236-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "onlinewebsitegame-ba236",
  appId: "1:180523842587:web:573c8bfee283754c284cbe",
  measurementId: "G-KZ18M38VE2",
};

export const firebaseConfigured = Object.values(firebaseConfig).every(Boolean);
