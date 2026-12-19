import { ArrowLeft, BarChart3 } from 'lucide-react';
import type { Expense, Shop } from '../types.ts';
import { formatINR } from '../utils/formatters.ts';
import { Card, EmptyState } from './ui/index.ts';
import { getExpenseType } from '../utils/expenseType.ts';

interface ComparisonViewProps {
  currentMonthExpenses: Expense[];
  previousMonthExpenses: Expense[];
  shops: Shop[];
  selectedYear: number;
  selectedMonthIndex: number;
  onBack: () => void;
}

interface ShopComparison {
  name: string;
  currentTotal: number;
  previousTotal: number;
}

const GENERAL_SHOP_NAME = 'General / Unassigned';

export function ComparisonView({
  currentMonthExpenses,
  previousMonthExpenses,
  shops,
  selectedYear,
  selectedMonthIndex,
  onBack,
}: ComparisonViewProps) {
  const regularCurrentMonthExpenses = currentMonthExpenses.filter((expense) => getExpenseType(expense, shops) === 'regular');
  const regularPreviousMonthExpenses = previousMonthExpenses.filter((expense) => getExpenseType(expense, shops) === 'regular');
  const currentTotal = regularCurrentMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );
  const previousTotal = regularPreviousMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );

  const previousDate = new Date(selectedYear, selectedMonthIndex - 1, 1);
  const currentMonthName = new Date(selectedYear, selectedMonthIndex, 1).toLocaleDateString(
    'en-IN',
    { month: 'long' }
  );
  const previousMonthName = previousDate.toLocaleDateString('en-IN', { month: 'long' });
  const subtitle = `${currentMonthName} ${selectedYear} vs ${previousMonthName} ${previousDate.getFullYear()}`;

  const percentChange =
    previousTotal === 0 ? null : Math.round(((currentTotal - previousTotal) / previousTotal) * 100);
  const percentText =
    percentChange === null ? '—' : `${percentChange > 0 ? '+' : ''}${percentChange}%`;
  const percentClass =
    percentChange === null || percentChange === 0
      ? 'bg-slate-100 text-slate-600'
      : percentChange > 0
        ? 'bg-rose-50 text-rose-700'
        : 'bg-emerald-50 text-emerald-700';

  const totalScale = Math.max(currentTotal, previousTotal, 1);
  const currentWidth = `${Math.max(0, (currentTotal / totalScale) * 100)}%`;
  const previousWidth = `${Math.max(0, (previousTotal / totalScale) * 100)}%`;

  const shopNames = new Map(shops.map((shop) => [shop.id, shop.name]));
  const shopComparisons = new Map<string, ShopComparison>();

  const addExpenses = (expenses: Expense[], month: 'current' | 'previous') => {
    expenses.forEach((expense) => {
      const shopName =
        expense.shopId && shopNames.has(expense.shopId)
          ? shopNames.get(expense.shopId)!
          : GENERAL_SHOP_NAME;
      const comparison = shopComparisons.get(shopName) || {
        name: shopName,
        currentTotal: 0,
        previousTotal: 0,
      };
      const cost = Number(expense.cost) || 0;

      if (month === 'current') {
        comparison.currentTotal += cost;
      } else {
        comparison.previousTotal += cost;
      }

      shopComparisons.set(shopName, comparison);
    });
  };

  addExpenses(regularCurrentMonthExpenses, 'current');
  addExpenses(regularPreviousMonthExpenses, 'previous');

  const rows = [...shopComparisons.values()].sort(
    (a, b) =>
      b.currentTotal + b.previousTotal - (a.currentTotal + a.previousTotal)
  );
  const maxShopSpend = Math.max(
    1,
    ...rows.map((row) => Math.max(row.currentTotal, row.previousTotal))
  );

  return (
    <div className="mx-auto max-w-md space-y-5 overflow-x-hidden px-4 py-6 pb-28">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-700 transition hover:bg-slate-100"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-slate-900">Month Comparison</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
      </header>

      <Card className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold tabular-nums ${percentClass}`}>
            {percentText}
          </span>
          <span className="flex-1 text-right text-xs text-slate-500">Change vs last month</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">This Month</p>
            <p className="mt-1 truncate text-xl font-extrabold tabular-nums text-slate-900">
              {formatINR(currentTotal)}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-xs font-semibold text-slate-500">Last Month</p>
            <p className="mt-1 truncate text-xl font-extrabold tabular-nums text-slate-700">
              {formatINR(previousTotal)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-500">This Month</span>
              <span className="font-semibold tabular-nums text-slate-900">{formatINR(currentTotal)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-slate-900" style={{ width: currentWidth }} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-slate-500">Last Month</span>
              <span className="font-semibold tabular-nums text-slate-700">{formatINR(previousTotal)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-amber-400" style={{ width: previousWidth }} />
            </div>
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-4">
        <h2 className="text-sm font-bold text-slate-900">Full Breakdown by Shop</h2>
        {rows.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No expenses to compare"
            description="Shop comparisons will appear here when expenses are available."
          />
        ) : (
          <div className="space-y-4">
            {rows.map((row) => {
              const currentShopWidth = `${Math.max(
                0,
                Math.min(100, (row.currentTotal / maxShopSpend) * 100)
              )}%`;
              const previousShopWidth = `${Math.max(
                0,
                Math.min(100, (row.previousTotal / maxShopSpend) * 100)
              )}%`;

              return (
                <div key={row.name} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-slate-900">
                      {row.name}
                    </span>
                    <span className="shrink-0 text-right text-xs tabular-nums text-slate-600">
                      {formatINR(row.currentTotal)} / {formatINR(row.previousTotal)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-900"
                        style={{ width: currentShopWidth }}
                      />
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: previousShopWidth }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
