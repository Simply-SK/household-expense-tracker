/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const DEFAULT_FAMILY_ID = import.meta.env.VITE_DEFAULT_FAMILY_ID || 'qcHGgIhyQ49mHBeVDtBx';

/**
 * Firebase Configuration Object.
 * Replace these placeholder strings with your actual Firebase Project credentials
 * from Firebase Console > Project Settings > General > Your Apps > Web App,
 * OR set them in your .env file with VITE_ prefixes.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyC6_MRIvqlx-8cgEwiMpVmx-ngmr6Lulss",
  authDomain: "expense-tracker-c4c4d.firebaseapp.com",
  projectId: "expense-tracker-c4c4d",
  storageBucket: "expense-tracker-c4c4d.firebasestorage.app",
  messagingSenderId: "780217160871",
  appId: "1:780217160871:web:c0965d08cd7a57eded7782"
};

/**
 * Checks if Firebase has been configured with real credentials instead of placeholders.
 */
export function isFirebaseConfigured(): boolean {
  const key = firebaseConfig.apiKey;
  const project = firebaseConfig.projectId;
  return (
    Boolean(key) &&
    !key.includes('YOUR_API_KEY') &&
    Boolean(project) &&
    project !== 'your-family-expenses' &&
    project !== 'your-project-id'
  );
}

// Initialize Firebase App
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Auth with browserLocalPersistence for persistent mobile sessions
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Could not set browserLocalPersistence for Firebase Auth:', err);
});

// Initialize Cloud Firestore
export const db = getFirestore(app);

// Error logging helper conforming to Firebase integration standards
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
