# Household Expense Tracker (Expensio)

A mobile-first Progressive Web App (PWA) for family household expense tracking in Indian Rupees (₹). Multiple family members log in with their own Firebase accounts, log purchases with real-time cloud sync across devices, track spending across multiple shops, view daily totals on an interactive calendar, compare monthly spending, and chat with an AI assistant (Expensio) grounded in their own family data.

## Features

- **Multi-family support** — Create multiple families (household, friends group, etc.), join via an 8-character invite code, and switch between families. Data is isolated per family using Firestore Security Rules.
- **Real-time cloud sync** — Expenses and shops sync instantly across devices via Firestore `onSnapshot` listeners.
- **Regular vs Credit Card split** — Expenses have an explicit `expenseType` (`regular` | `credit_card`). Credit Card bills are shown in a separate compact card on Home and excluded from the regular monthly total, with backward-compatible fallback for legacy records.
- **Shop selector in Quick Add** — Choose a shop explicitly when adding an expense, or leave it as "General / Unassigned". Inside a shop detail view, the shop is locked automatically.
- **Dedicated views** — Clean Home summary, Shops & Stores grid, Categories breakdown, Month Comparison, Calendar with spend intensity, and a date-grouped Expense List.
- **Owner-only edit/delete** — Only the user who created an expense can edit or delete it; other family members see a lock icon.
- **Custom items** — Items typed under "Other" are remembered across the family via `custom_items`.
- **AI assistant (Expensio)** — Answers questions using precomputed aggregates from the current family's monthly data (per-spender, per-shop, per-category, daily/weekly breakdowns) so responses are grounded and accurate.
- **PWA** — Installable on Android and iOS with offline shell caching and an in-app install prompt.
- **INR formatting** — Amounts formatted with `formatINR()` (e.g. ₹1,46,614.00) and tabular numerals.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons:** lucide-react
- **Backend:** Firebase Modular Web SDK (Auth + Cloud Firestore)
- **AI:** Google Gemini (`@google/genai`, `gemini-2.5-flash`)
- **PWA:** Web App Manifest + custom service worker
- **Charts:** Pure Tailwind progress bars (no charting library)

## Project Structure

- `index.html`
- `firestore.rules`
- `package.json`
- `tsconfig.json`
- `vite.config.ts`
- `public/` — `manifest.json`, `sw.js`, icons
- `archive/` — Unused legacy files from earlier iterations
- `src/`
  - `App.tsx`
  - `firebase.ts`
  - `types.ts`
  - `theme.ts`
  - `constants.ts`
  - `hooks/` — `useCustomItems.ts`, `usePWAInstall.ts`
  - `utils/` — `formatters.ts`, `expenseType.ts`, `aiCategorizer.ts`
  - `components/` — `AuthScreen.tsx`, `FamilyView.tsx`, `HomeView.tsx`, `ShopsView.tsx`, `CategoriesView.tsx`, `ComparisonView.tsx`, `CalendarView.tsx`, `ExpenseList.tsx`, `QuickAddForm.tsx`, `ShopDetails.tsx`, `ExpensioChat.tsx`, `PWAInstallPrompt.tsx`, `Toast.tsx`, `ui/`

## Firestore Data Model

- `users/{uid}` — User profile: `uid`, `displayName`, `email`, `activeFamilyId`, `createdAt`
- `families/{familyId}` — Family metadata: `name`, `inviteCode`, `createdBy`, `createdAt`, `status`
- `families/{familyId}/members/{uid}` — Family membership: `uid`, `familyId`, `role`, `status`, `displayName`, `email`, `joinedAt`
- `userFamilies/{uid}/families/{familyId}` — Per-user family index: `familyId`, `name`, `role`, `joinedAt`
- `expenses/{expenseId}` — Expense records: `uid`, `purchasedBy`, `itemName`, `category`, `quantity`, `unit`, `cost`, `date`, `shopId`, `expenseType`, `familyId`, `createdAt`
- `shops/{shopId}` — Shops / stores: `name`, `familyId`, `createdAt`, `createdBy`
- `custom_items/{itemId}` — Remembered custom items: `name`, `category`, `familyId`, `createdAt`, `createdBy`

Deleting a shop does not delete its expenses — missing or unrecognized `shopId` values automatically fall back to **General / Unassigned**.

## Security Model

Firestore Security Rules enforce family isolation:

- Every `expense`, `shop`, and `custom_item` carries a `familyId`.
- Reads and writes require the signed-in user to be an active member of that family.
- Expense updates and deletes are restricted to the document owner (`resource.data.uid == request.auth.uid`).
- `userFamilies` mirror writes are restricted to the user's own UID.
- A user can add themselves to a family only through the invite-code join flow; existing members can manage others.

See [`firestore.rules`](./firestore.rules) for the full ruleset.

## Local Setup

1. Clone the repository and install dependencies:

   npm install

2. Create `.env` in the project root (see `.env.example`):

   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_GEMINI_API_KEY=your_gemini_key
   VITE_DEFAULT_FAMILY_ID=your_default_family_id

3. In the Firebase Console:
   - Enable **Email/Password** under Authentication → Sign-in method.
   - Add `localhost` (and your production domain) under Authentication → Settings → Authorized domains.
   - Publish the rules from `firestore.rules` under Firestore → Rules.

4. Start the dev server:

   npm run dev

   Open `http://localhost:3000`.

## Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Production build
- `npm run lint` — TypeScript check (`tsc --noEmit`)

## Notes

- **Gemini API key** — The app calls Gemini from the browser using `VITE_GEMINI_API_KEY`. For public deployments, restrict the key in Google Cloud Console (API restrictions, HTTP referrer restrictions, and quota) or use your own key.
- **Legacy files** — Unused files from earlier iterations are kept under `archive/` and excluded from TypeScript checking.
- **Backfill script** — `scripts/backfill-family.mjs` was a one-time utility to attach `familyId` to pre-multi-family documents. It is not required for normal app operation.

## License

Personal project. Feel free to fork and adapt for your own use.