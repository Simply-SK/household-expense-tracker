/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CategoryName } from './types.ts';

export const STORAGE_KEYS = {
  ACCOUNTS: 'exp_tracker:accounts',
  SESSION: 'exp_tracker:session',
  EXPENSES: 'exp_tracker:expenses',
} as const;

export interface FixedItemDefinition {
  name: string;
  category: CategoryName;
  suggestedUnit: string;
}

export const FIXED_ITEMS: FixedItemDefinition[] = [
  { name: 'Milk', category: 'Dairy', suggestedUnit: 'ltr' },
  { name: 'Curd', category: 'Dairy', suggestedUnit: 'pkt' },
  { name: 'Sugar', category: 'Grocery', suggestedUnit: 'kg' },
  { name: 'Tea Powder', category: 'Beverages', suggestedUnit: 'pkt' },
  { name: 'Coffee Powder', category: 'Beverages', suggestedUnit: 'pkt' },
  { name: 'Oil', category: 'Grocery', suggestedUnit: 'ltr' },
  { name: 'Maggi Packet', category: 'Snacks', suggestedUnit: 'pkt' },
  { name: 'Cooldrink', category: 'Beverages', suggestedUnit: 'btl' },
  { name: 'Surf', category: 'Cleaning', suggestedUnit: 'pkt' },
  { name: 'Rin Soap', category: 'Cleaning', suggestedUnit: 'bar' },
  { name: 'Comfort', category: 'Cleaning', suggestedUnit: 'btl' },
  { name: 'Bath Soap', category: 'Personal Care', suggestedUnit: 'bar' },
  { name: 'Shampoo', category: 'Personal Care', suggestedUnit: 'btl' },
  { name: 'Agarbatti', category: 'Household', suggestedUnit: 'pkt' },
  { name: 'Match Box', category: 'Household', suggestedUnit: 'box' },
  { name: 'Coconut', category: 'Grocery', suggestedUnit: 'pcs' },
  { name: 'Disposals', category: 'Household', suggestedUnit: 'pkt' },
  { name: 'Onions', category: 'Vegetables', suggestedUnit: 'kg' },
  { name: 'Peanuts', category: 'Snacks', suggestedUnit: 'kg' },
  { name: 'Chips', category: 'Snacks', suggestedUnit: 'pkt' },
  { name: 'Biscuits', category: 'Snacks', suggestedUnit: 'pkt' },
  { name: 'Chocolates', category: 'Snacks', suggestedUnit: 'pcs' },
  { name: 'Other', category: 'Custom', suggestedUnit: 'unit' },
];

export const CATEGORIES: CategoryName[] = [
  'Dairy',
  'Grocery',
  'Beverages',
  'Snacks',
  'Cleaning',
  'Personal Care',
  'Household',
  'Vegetables',
  'Transport (Fuel)',
  'Clothing',
  'Medical',
  'Custom',
];

export const DROPDOWN_CATEGORY_ORDER: CategoryName[] = [
  'Dairy',
  'Grocery',
  'Vegetables',
  'Snacks',
  'Beverages',
  'Cleaning',
  'Personal Care',
  'Household',
  'Transport (Fuel)',
  'Medical',
  'Clothing',
  'Custom',
];

export const getCategoryDisplayName = (category: CategoryName): string =>
  category === 'Transport (Fuel)' ? 'Transport' : category;

export const CATEGORY_COLORS: Record<
  CategoryName,
  { bg: string; text: string; border: string; accent: string }
> = {
  Dairy: {
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-900',
    accent: '#0284c7',
  },
  Grocery: {
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-900',
    accent: '#d97706',
  },
  Beverages: {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-900',
    accent: '#e11d48',
  },
  Snacks: {
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    text: 'text-orange-800 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-900',
    accent: '#ea580c',
  },
  Cleaning: {
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-900',
    accent: '#0d9488',
  },
  'Personal Care': {
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-900',
    accent: '#9333ea',
  },
  Household: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-900',
    accent: '#4f46e5',
  },
  Vegetables: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-900',
    accent: '#059669',
  },
  'Transport (Fuel)': {
    bg: 'bg-cyan-50 dark:bg-cyan-950/40',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-900',
    accent: '#0891b2',
  },
  Clothing: {
    bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/40',
    text: 'text-fuchsia-700 dark:text-fuchsia-300',
    border: 'border-fuchsia-200 dark:border-fuchsia-900',
    accent: '#c026d3',
  },
  Medical: {
    bg: 'bg-red-50 dark:bg-red-950/40',
    text: 'text-red-700 dark:text-red-300',
    border: 'border-red-200 dark:border-red-900',
    accent: '#dc2626',
  },
  Custom: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
    accent: '#64748b',
  },
};
