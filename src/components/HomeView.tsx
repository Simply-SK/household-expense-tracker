import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Layers,
  LogOut,
  Plus,
  Sparkles,
  Store,
} from 'lucide-react';
import type { Expense, Shop } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { getExpenseType } from '../utils/expenseType.ts';
import { BUTTON_PRIMARY, CARD } from '../theme.ts';
import { Card } from './ui/index.ts';

export type HomeSubPage = 'home' | 'shops' | 'categories' | 'comparison' | 'credit-card';

interface HomeViewProps {
  onSetHomeSubPage: (page: HomeSubPage) => void;
  currentYear: number;
  currentMonthIndex: number;
  currentMonthExpenses: Expense[];
  previousMonthExpenses: Expense[];
  shops: Shop[];
  dataLoaded: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onLogout: () => void;
  onOpenChat: () => void;
  onQuickAdd: () => void;
}

export function HomeView({
  onSetHomeSubPage,
  currentYear,
  currentMonthIndex,
  currentMonthExpenses,
  previousMonthExpenses,
  shops,
  dataLoaded,
  onPrevMonth,
  onNextMonth,
  onLogout,
  onOpenChat,
  onQuickAdd,
}: HomeViewProps) {
  const regularMonthExpenses = currentMonthExpenses.filter(
    (expense) => getExpenseType(expense, shops) === 'regular'
  );
  const creditCardMonthExpenses = currentMonthExpenses.filter(
    (expense) => getExpenseType(expense, shops) === 'credit_card'
  );
  const previousRegularMonthExpenses = previousMonthExpenses.filter(
    (expense) => getExpenseType(expense, shops) === 'regular'
  );
  const currentMonthTotal = regularMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );
  const previousMonthTotal = previousRegularMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );
  const creditCardTotal = creditCardMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );
  const creditCardCount = creditCardMonthExpenses.length;
  const categoriesUsedCount = new Set(regularMonthExpenses.map((expense) => expense.category)).size;
  const percentChange =
    previousMonthTotal > 0
      ? Math.round(((currentMonthTotal - previousMonthTotal) / previousMonthTotal) * 100)
      : null;
  const deltaText =
    percentChange === null
      ? '—'
      : `${percentChange > 0 ? '+' : ''}${percentChange}%`;
  const deltaColor =
    percentChange === null || percentChange === 0
      ? 'text-slate-500'
      : percentChange > 0
        ? 'text-rose-600'
        : 'text-emerald-600';
  const comparisonBadgeColor =
    percentChange === null || percentChange === 0
      ? 'bg-slate-100 text-slate-600'
      : percentChange > 0
        ? 'bg-rose-50 text-rose-600'
        : 'bg-emerald-50 text-emerald-600';
  const maxMonthlyTotal = Math.max(currentMonthTotal, previousMonthTotal);
  const currentMonthBarWidth =
    maxMonthlyTotal > 0 ? `${(currentMonthTotal / maxMonthlyTotal) * 100}%` : '0%';
  const previousMonthBarWidth =
    maxMonthlyTotal > 0 ? `${(previousMonthTotal / maxMonthlyTotal) * 100}%` : '0%';

  return (
    <div className="mx-auto max-w-md space-y-5 overflow-x-hidden px-4 py-6 pb-28">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold text-slate-900">Household Expenses</h1>
          <p className="text-sm text-slate-500">{formatMonthName(currentYear, currentMonthIndex)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
          >
            <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
          >
            <ChevronRight aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Open Expensio chat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
          >
            <Sparkles aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
      </header>

      {!dataLoaded ? (
        <>
          <Card className="p-6">
            <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
            <div className="mt-4 h-10 w-48 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-3 w-56 animate-pulse rounded bg-slate-200" />
          </Card>
          <Card className="p-4">
            <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-6 w-32 animate-pulse rounded bg-slate-200" />
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Card className="min-h-[110px] p-4">
              <div className="h-5 w-5 animate-pulse rounded bg-slate-200" />
              <div className="mt-8 h-4 w-16 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-3 w-20 animate-pulse rounded bg-slate-200" />
            </Card>
            <Card className="min-h-[110px] p-4">
              <div className="h-5 w-5 animate-pulse rounded bg-slate-200" />
              <div className="mt-8 h-4 w-20 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-3 w-16 animate-pulse rounded bg-slate-200" />
            </Card>
          </div>
          <Card className="space-y-3 p-4">
            <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
            <div className="h-2 w-full animate-pulse rounded-full bg-slate-200" />
            <div className="h-2 w-3/4 animate-pulse rounded-full bg-slate-200" />
          </Card>
        </>
      ) : (
        <>
      <Card className="p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Total spent this month
        </p>
        <p className="mt-2 text-4xl font-extrabold tabular-nums text-slate-900">
          {formatINR(currentMonthTotal)}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          <span className="tabular-nums">{regularMonthExpenses.length}</span> regular items ·{' '}
          <span className={`font-semibold ${deltaColor} tabular-nums`}>{deltaText}</span> regular vs last month
        </p>
      </Card>

      <Card className="p-4">
        <button
          type="button"
          onClick={() => onSetHomeSubPage('credit-card')}
          className="flex min-h-[44px] w-full items-center gap-3 text-left"
        >
          <CreditCard aria-hidden="true" className="h-5 w-5 text-slate-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900">Credit Card Bills</p>
            <p className="tabular-nums text-lg font-extrabold text-slate-900">{formatINR(creditCardTotal)}</p>
            <p className="text-xs text-slate-500">{creditCardCount} item(s) this month</p>
          </div>
          <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">View <ChevronRight className="h-4 w-4" /></span>
        </button>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onSetHomeSubPage('shops')}
          className={`${CARD} flex min-h-[110px] cursor-pointer flex-col justify-between p-4 text-left transition active:scale-[0.98]`}
        >
          <Store aria-hidden="true" className="h-5 w-5 text-slate-700" strokeWidth={2} />
          <div>
            <span className="block font-bold text-slate-900">Shops</span>
            <span className="mt-1 block text-xs tabular-nums text-slate-500">
              {shops.length} {shops.length === 1 ? 'store' : 'stores'}
            </span>
            <span className="mt-1 block text-xs font-semibold text-slate-700">View all →</span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onSetHomeSubPage('categories')}
          className={`${CARD} flex min-h-[110px] cursor-pointer flex-col justify-between p-4 text-left transition active:scale-[0.98]`}
        >
          <Layers aria-hidden="true" className="h-5 w-5 text-slate-700" strokeWidth={2} />
          <div>
            <span className="block font-bold text-slate-900">Categories</span>
            <span className="mt-1 block text-xs tabular-nums text-slate-500">
              {categoriesUsedCount} used
            </span>
            <span className="mt-1 block text-xs font-semibold text-slate-700">View all →</span>
          </div>
        </button>
      </div>

      <button
        type="button"
        onClick={onQuickAdd}
        className={`${BUTTON_PRIMARY} min-h-[56px] w-full px-5`}
      >
        <Plus aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
        <span>Quick add an expense</span>
        <ChevronRight aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
      </button>

      <Card className="space-y-1.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">This vs last month</h2>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${comparisonBadgeColor}`}
          >
            {deltaText}
          </span>
        </div>

        <div className="space-y-1">
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] leading-3">
              <span className="text-slate-500">This Month</span>
              <span className="tabular-nums font-semibold text-slate-900">
                {formatINR(currentMonthTotal)}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-slate-900" style={{ width: currentMonthBarWidth }} />
            </div>
          </div>
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] leading-3">
              <span className="text-slate-500">Last Month</span>
              <span className="tabular-nums font-semibold text-slate-700">
                {formatINR(previousMonthTotal)}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-400"
                style={{ width: previousMonthBarWidth }}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onSetHomeSubPage('comparison')}
            className="min-h-[44px] text-right text-xs font-semibold text-slate-700 transition hover:text-slate-900"
          >
            See full breakdown →
          </button>
        </div>
      </Card>
        </>
      )}
    </div>
  );
}
