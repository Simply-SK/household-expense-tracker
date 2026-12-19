/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Account {
  id: string;
  username: string;
  passwordHash?: string;
  salt?: string;
  createdAt: number;
}

export type ExpenseType = 'regular' | 'credit_card';

export interface Session {
  accountId: string;
  username: string;
  loggedInAt: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt?: any;
}

export type CategoryName =
  | 'Dairy'
  | 'Grocery'
  | 'Beverages'
  | 'Snacks'
  | 'Cleaning'
  | 'Personal Care'
  | 'Household'
  | 'Vegetables'
  | 'Transport (Fuel)'
  | 'Clothing'
  | 'Medical'
  | 'Custom';

/**
 * Firestore Expense Document Model
 */
export interface Expense {
  id: string; // Firestore document ID
  uid: string; // Firebase Auth user ID who logged / purchased
  purchasedBy: string; // Display name (e.g. "Dad", "Mom", "Mani")
  itemName: string; // Item name (or custom item name)
  itemKey?: string; // Original key from FIXED_ITEMS or "Other"
  customItemName?: string; // Optional custom name if Other
  category: CategoryName; // Derived category
  quantity: number; // Decimal allowed (step 0.01)
  unit?: string; // Optional short unit (e.g. "pkt", "kg", "ltr")
  cost: number; // Cost in INR (step 0.01)
  date: string; // Purchase date (YYYY-MM-DD)
  shopId?: string; // Optional shop ID (undefined = General / Unassigned)
  expenseType?: ExpenseType;
  createdAt: any; // Firestore serverTimestamp or Date
}

export interface CustomItem {
  id: string;
  name: string;
  category: CategoryName;
  suggestedUnit?: string;
  createdBy?: string;
  createdAt?: any;
}

export interface Shop {
  id: string;
  name: string;
  createdAt: any;
  createdBy?: string;
}