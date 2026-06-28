import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDI2jcNNivgjvNzBnaSoMrmhh5P11BbAvY",
  authDomain: "apt-market-ss7sz.firebaseapp.com",
  projectId: "apt-market-ss7sz",
  storageBucket: "apt-market-ss7sz.firebasestorage.app",
  messagingSenderId: "633287376179",
  appId: "1:633287376179:web:719ef940c119f4839ad246"
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Use the specific custom firestore database ID
const db = getFirestore(app, "ai-studio-97661456-b0ae-4ab6-ad91-48c49a21724c");

export { db };
