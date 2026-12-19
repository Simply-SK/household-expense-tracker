/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { STORAGE_KEYS } from '../constants.ts';
import { Account, Expense, Session } from '../types.ts';

export function getAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load accounts from localStorage', err);
    return [];
  }
}

export function saveAccounts(accounts: Account[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
  } catch (err) {
    console.error('Failed to save accounts to localStorage', err);
  }
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.accountId === 'string' && typeof parsed.username === 'string') {
      return parsed as Session;
    }
    return null;
  } catch (err) {
    console.error('Failed to load session from localStorage', err);
    return null;
  }
}

export function saveSession(session: Session | null): void {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
  } catch (err) {
    console.error('Failed to update session in localStorage', err);
  }
}

export function getExpenses(): Expense[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load expenses from localStorage', err);
    return [];
  }
}

export function saveExpenses(expenses: Expense[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  } catch (err) {
    console.error('Failed to save expenses to localStorage', err);
  }
}

export function exportBackupData(): string {
  const data = {
    accounts: getAccounts(),
    session: getSession(),
    expenses: getExpenses(),
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
  };
  return JSON.stringify(data, null, 2);
}

export function importBackupData(jsonString: string): { success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.expenses)) {
      return { success: false, error: 'Invalid backup file structure.' };
    }
    saveAccounts(parsed.accounts);
    saveExpenses(parsed.expenses);
    if (parsed.session) {
      saveSession(parsed.session);
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: 'Could not parse backup file. Please ensure it is valid JSON.' };
  }
}
