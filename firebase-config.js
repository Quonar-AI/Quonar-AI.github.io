// Quonar AI Firebase browser configuration (public client config).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBh67AESiPh0yvq08yrrubQ9exnh6Iu_kg',
  authDomain: 'quonarai-386a3.firebaseapp.com',
  projectId: 'quonarai-386a3',
  storageBucket: 'quonarai-386a3.firebasestorage.app',
  messagingSenderId: '935496136362',
  appId: '1:935496136362:web:ecdac8643be3bd289802d3',
  measurementId: 'G-TXDHF9KLWL'
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
await setPersistence(auth, browserLocalPersistence);
