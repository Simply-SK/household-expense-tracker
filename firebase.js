// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyC6_MRIvqlx-8cgEwiMpVmx-ngmr6Lulss",
  authDomain: "expense-tracker-c4c4d.firebaseapp.com",
  projectId: "expense-tracker-c4c4d",
  storageBucket: "expense-tracker-c4c4d.firebasestorage.app",
  messagingSenderId: "780217160871",
  appId: "1:780217160871:web:c0965d08cd7a57eded7782"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Initialize Authentication and Firestore (Database)
export const auth = getAuth(app);
export const db = getFirestore(app);