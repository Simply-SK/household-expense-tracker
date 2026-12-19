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

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Icons | lucide-react |
| Backend | Firebase Modular Web SDK (Auth + Cloud Firestore) |
| AI | Google Gemini (`@google/genai`, `gemini-2.5-flash`) |
| PWA | Web App Manifest + custom service worker |
| Charts | Pure Tailwind progress bars (no charting library) |

## Project Structure

```text
/
├── index.html
├── firestore.rules
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── manifest.json
│   ├── sw.js
│   └── icons...
├── archive/                  # Unused legacy files from earlier iterations
└── src/
    ├── App.tsx
    ├── firebase.ts
    ├── types.ts
    ├── theme.ts
    ├── constants.ts
    ├── hooks/
    │   ├── useCustomItems.ts
    │   └── usePWAInstall.ts
    ├── utils/
    │   ├── formatters.ts
    │   ├── expenseType.ts
    │   └── aiCategorizer.ts
    └── components/
        ├── AuthScreen.tsx
        ├── FamilyView.tsx
        ├── HomeView.tsx
        ├── ShopsView.tsx
        ├── CategoriesView.tsx
        ├── ComparisonView.tsx
        ├── CalendarView.tsx
        ├── ExpenseList.tsx
        ├── QuickAddForm.tsx
        ├── ShopDetails.tsx
        ├── ExpensioChat.tsx
        ├── PWAInstallPrompt.tsx
        ├── Toast.tsx
        └── ui/