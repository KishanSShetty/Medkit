import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// TODO: Replace the following with your app's Firebase project configuration
// See: https://firebase.google.com/docs/web/learn-more#config-object
const firebaseConfig = {
  apiKey: "AIzaSyDUgjgEaRErezcw8qknKcl9dpJaAf0gzx4",
  authDomain: "medikit-dispenser.firebaseapp.com",
  databaseURL: "https://medikit-dispenser-default-rtdb.firebaseio.com",
  projectId: "medikit-dispenser",
  storageBucket: "medikit-dispenser.firebasestorage.app",
  messagingSenderId: "401406026510",
  appId: "1:401406026510:web:57e2e8e6e4d17faf346d5f"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Realtime Database and get a reference to the service
export const database = getDatabase(app);
