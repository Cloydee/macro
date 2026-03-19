import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, getDocFromServer, collection, query, where, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase
let app;
try {
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes('TODO')) {
    throw new Error("Firebase API Key is missing or invalid in firebase-applet-config.json");
  }
  app = initializeApp(firebaseConfig);
  console.log("Firebase initialized successfully");
} catch (error: any) {
  console.error("Firebase initialization failed:", error.message);
  // Create a dummy app to prevent crashes, but it won't work
  app = initializeApp({
    apiKey: "dummy",
    authDomain: "dummy",
    projectId: "dummy",
    appId: "dummy"
  });
}

export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Validate Connection to Firestore
async function testConnection() {
  try {
    console.log("Testing Firestore connection...");
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore connection successful");
  } catch (error: any) {
    if (error.message?.includes('net::ERR_BLOCKED_BY_CLIENT') || error.message?.includes('Failed to fetch')) {
      console.error("CRITICAL: Connection to Firestore is being blocked by the browser or network.");
    } else if (error.code === 'permission-denied') {
      console.info("Firestore connection reached successfully (Access denied as expected for test path).");
    } else {
      console.error("Firestore connection test failed:", error.code, error.message);
    }
  }
}
testConnection();

export { doc, getDoc, collection, query, where, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot };
