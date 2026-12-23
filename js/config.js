/* =====================================================================
   UNIS — SETTINGS YOU FILL IN
   ===================================================================== */

/* 1) Firebase (friends, trading, cloud saves). Paste the config object
      Firebase shows you when you add a web app (see SETUP.md). Leave as
      is to play in local mode. These values are meant to be public: your
      Firestore security rules (firestore.rules) are what protect data. */
export const FIREBASE = {
  apiKey: "PASTE_YOUR_API_KEY",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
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
