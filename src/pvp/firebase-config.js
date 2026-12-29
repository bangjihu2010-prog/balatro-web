/**
 * ROYAL FLUSH — Firebase Public Client Config (GitHub Pages Static Compatible)
 * Free Spark plan project: balatro-web-pvp (asia-southeast1).
 * Security is enforced by database.rules.json and server-authoritative Cloud Functions.
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDKdHzqsxVnkbkxaBe4YohfUmX54NUoIfw",
  authDomain: "balatro-web-pvp.firebaseapp.com",
  databaseURL: "https://balatro-web-pvp-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "balatro-web-pvp",
  storageBucket: "balatro-web-pvp.firebasestorage.app",
  messagingSenderId: "230390394092",
  appId: "1:230390394092:web:70eaa62ab108b04c9ec9c9"
};

export function isFirebaseConfigured(cfg = FIREBASE_CONFIG) {
  if (!cfg || typeof cfg !== 'object') return false;
  const required = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'];
  return required.every(k => typeof cfg[k] === 'string' && cfg[k].trim().length > 0 && !cfg[k].includes('YOUR_'));
}
