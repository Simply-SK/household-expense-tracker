import type { Expense, ExpenseType, Shop } from '../types.ts';

export type ExpenseTypeFilter = 'regular' | 'credit_card' | 'all';

const CREDIT_CARD_KEYWORDS = ['credit card', 'creditcard', 'card bill'];

const normalizeShopName = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const inferCreditCardShop = (shopName: string): boolean => {
  const normalized = normalizeShopName(shopName);
  const compact = normalized.replace(/\s/g, '');
  const standaloneCc = new RegExp('(^| )cc( |$)').test(normalized);
  const ccBillOrBank =
    compact.includes('cc') && (
      compact.includes('bill')
      || compact.includes('bank')
      || compact.includes('card')
    );
  return standaloneCc
    || ccBillOrBank
    || CREDIT_CARD_KEYWORDS.some((keyword) => normalized.includes(keyword));
};

export const getExpenseType = (expense: Expense, shops: Shop[]): ExpenseType => {
  if (expense.expenseType === 'regular' || expense.expenseType === 'credit_card') {
    return expense.expenseType;
  }
  if (!expense.shopId) return 'regular';
  const shop = shops.find((candidate) => candidate.id === expense.shopId);
  return shop && inferCreditCardShop(shop.name) ? 'credit_card' : 'regular';
};

export const isCreditCardExpense = (expense: Expense, shops: Shop[]): boolean =>
  getExpenseType(expense, shops) === 'credit_card';
