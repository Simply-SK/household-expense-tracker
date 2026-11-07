# Household Expense Tracker (PWA with Real-Time Firebase Cloud Sync)

A mobile-first Progressive Web App (PWA) for family household budgeting with real-time multi-device cloud synchronization powered by Google Firebase (v9+ Modular SDK) and Cloud Firestore.

---

## 1. Firebase Project Setup Guide

### Step 1: Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Add project** (or select an existing project).
3. Name your project (e.g., `family-expense-tracker`) and finish creation.

### Step 2: Enable Email/Password Authentication
1. In the Firebase console sidebar, navigate to **Build > Authentication**.
2. Click **Get Started** (if opening for the first time).
3. Under the **Sign-in method** tab, click **Email/Password**.
4. Enable the **Email/Password** toggle and click **Save**.

### Step 3: Create Cloud Firestore Database
1. In the sidebar, navigate to **Build > Firestore Database**.
2. Click **Create database**.
3. Select your preferred Cloud Firestore location (e.g. `asia-south1`, `us-central1`, etc.).
4. Start in **Production mode** (we will apply security rules in the next step).

### Step 4: Apply Firestore Security Rules
1. In the Firestore Database section, open the **Rules** tab.
2. Replace the editor contents with the rules from `firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isValidExpense(data) {
      return data.keys().hasAll(['uid', 'purchasedBy', 'itemName', 'category', 'quantity', 'cost', 'date'])
        && data.uid is string
        && data.purchasedBy is string && data.purchasedBy.size() <= 50
        && data.itemName is string && data.itemName.size() <= 100
        && data.category is string && data.category.size() <= 30
        && data.quantity is number && data.quantity > 0
        && data.cost is number && data.cost > 0
        && data.date is string && data.date.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
    }

    match /{document=**} {
      allow read, write: if false;
    }

    match /users/{userId} {
      allow read: if isSignedIn();
      allow create: if isOwner(userId)
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.displayName is string
        && request.resource.data.displayName.size() <= 50;
      allow update: if isOwner(userId)
        && request.resource.data.uid == resource.data.uid;
      allow delete: if false;
    }

    match /expenses/{expenseId} {
      allow read: if isSignedIn();
      
      allow create: if isSignedIn()
        && request.resource.data.uid == request.auth.uid
        && isValidExpense(request.resource.data);

      allow update: if isSignedIn()
        && (resource.data.uid == request.auth.uid)
        && request.resource.data.uid == resource.data.uid
        && isValidExpense(request.resource.data);

      allow delete: if isSignedIn()
        && (resource.data.uid == request.auth.uid);
    }
  }
}
```
3. Click **Publish**.

---

## 2. Connecting Your Firebase Credentials

1. In Firebase Console, click the **Gear icon (⚙️) > Project settings**.
2. Scroll down to **Your apps**, click the **Web icon (</>)**, and register a web app.
3. Copy the `firebaseConfig` object and update **`src/firebase.ts`** (or create a `.env` file):

```typescript
export const firebaseConfig = {
  apiKey: "YOUR_ACTUAL_API_KEY",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};
```

---

## 3. How Real-Time Family Sync Works

- **Live Multi-Device Updates:** The app uses Cloud Firestore `onSnapshot`. When Dad logs Milk on his Android phone, it immediately appears on Mom's iPhone without refreshing.
- **Persistent Mobile Login:** `browserLocalPersistence` keeps users signed in across app closures until they tap Logout.
- **Display Name Mapping:** When family members sign up, their chosen name (e.g. "Dad", "Mom") is saved in the `users` collection and stamped on each purchase (`purchasedBy`).

---

## 4. Installing the PWA on Mobile Devices

The app includes a Web App Manifest (`manifest.json`), service worker (`sw.js`), and compliant touch icons.

### On Android (Chrome / Edge / Samsung Internet):
1. Open the app URL in Chrome.
2. Tap the in-app **Install as Mobile App** banner (or Chrome menu `⋮ > Install app` / `Add to Home screen`).
3. The app icon will be added to your home screen and open in standalone full-screen mode.

### On iPhone & iPad (Safari):
1. Open the app URL in **Safari**.
2. Tap the **Share** button (box with an upward arrow) in the bottom toolbar.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add** in the top right.
