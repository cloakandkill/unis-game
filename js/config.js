/* =====================================================================
   UNIS — SETTINGS YOU FILL IN
   ===================================================================== */

/* 1) Firebase (friends, trading, cloud saves). Paste the config object
      Firebase shows you when you add a web app (see SETUP.md). Leave as
      is to play in local mode. These values are meant to be public: your
      Firestore security rules (firestore.rules) are what protect data. */
export const FIREBASE = {
   // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  apiKey: "AIzaSyAXEf52hKXw47UA7WIKse0E1oxDf_QrXbU",
  authDomain: "epic-349a7.firebaseapp.com",
  projectId: "epic-349a7",
  storageBucket: "epic-349a7.firebasestorage.app",
  messagingSenderId: "15782266927",
  appId: "1:15782266927:web:5c9096e02a32633ceb9eda",
  measurementId: "G-JE2J6E5P8C"
};

/* 2) Developer tools. Only the SHA-256 hash of the password is stored.
      To change the password, open dev tools, use "Make a new password",
      and paste the hash it gives you here.
      This keeps casual players out; it is not real security, because
      anyone can read a website's code.                                  */
export const DEV = {
  passwordHash: "49a70bd1e731c8cd1f77a9b75803bad6453ea9c6bc1cbc5e32a1dd19aa5d31db",
  holdToOpenMs: 2500,   // press and hold your name in the top-left this long
};
