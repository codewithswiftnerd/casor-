const firebaseConfig = {
  apiKey: "AIzaSyAiACEdrFknfxa43WNubTV8A96YaNKgeyc",
  authDomain: "casorwebsite.firebaseapp.com",
  projectId: "casorwebsite",
  storageBucket: "casorwebsite.appspot.com",
  messagingSenderId: "408409784355",
  appId: "1:408409784355:web:9080641fc27a2e5ecc7196",
  measurementId: "G-Q0KLLN365P"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
// Note: Storage is no longer used — file sharing now works via Google
// Drive links stored in Firestore (see dashboard.html), so there's no
// firebase.storage() init here. If you bring file uploads back, add
// `const storage = firebase.storage();` here AND load
// firebase-storage-compat.js on every page that uses it.