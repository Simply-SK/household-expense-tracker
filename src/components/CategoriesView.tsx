import { ArrowLeft, Layers } from 'lucide-react';
import type { CategoryName, Expense, Shop } from '../types.ts';
import { getExpenseType } from '../utils/expenseType.ts';
import { CATEGORY_COLORS } from '../constants.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { Card, EmptyState } from './ui/index.ts';

interface CategoriesViewProps {
  currentMonthExpenses: Expense[];
  shops: Shop[];
  selectedYear: number;
  selectedMonthIndex: number;
  onBack: () => void;
  onSelectCategory: (category: CategoryName) => void;
}

interface CategoryStats {
  total: number;
  count: number;
}

export function CategoriesView({
  currentMonthExpenses,
  shops,
  selectedYear,
  selectedMonthIndex,
  onBack,
  onSelectCategory,
}: CategoriesViewProps) {
  const currentMonthTotal = currentMonthExpenses.reduce(
    (total, expense) => total + (Number(expense.cost) || 0),
    0
  );
  const categoryStats = new Map<CategoryName, CategoryStats>();

  currentMonthExpenses.filter((expense) => getExpenseType(expense, shops) === 'regular').forEach((expense) => {
    const stats = categoryStats.get(expense.category) || { total: 0, count: 0 };
    stats.total += Number(expense.cost) || 0;
    stats.count += 1;
    categoryStats.set(expense.category, stats);
  });

  const categories = [...categoryStats.entries()].sort((a, b) => b[1].total - a[1].total);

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
          <h1 className="text-xl font-extrabold text-slate-900">Spending by Category</h1>
          <p className="text-sm text-slate-500">{formatMonthName(selectedYear, selectedMonthIndex)}</p>
        </div>
      </header>

      <Card className="p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total this month</p>
        <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
          {formatINR(currentMonthTotal)}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          <span className="tabular-nums">{currentMonthExpenses.length}</span> items
        </p>
      </Card>

      {categories.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon={Layers}
            title="No expenses this month"
            description="Category totals will appear after you add expenses."
          />
        </Card>
      ) : (
        <section aria-label="Category spending">
          {categories.map(([category, stats]) => {
            const colors = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Custom;
            const percentage =
              currentMonthTotal > 0
                ? Math.min(100, Math.max(0, (stats.total / currentMonthTotal) * 100))
                : 0;

            return (
              <Card key={category} className="mb-2.5 p-4">
                <button
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  aria-label={`Filter expenses by ${category}`}
                  className="min-h-[48px] w-full rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: colors.accent }}
                      />
                      <span className="truncate font-bold text-slate-900">{category}</span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {stats.count} {stats.count === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <span className="shrink-0 text-right font-extrabold tabular-nums text-slate-900">
                      {formatINR(stats.total)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <div
                      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                      aria-label={`${category} share of monthly spending`}
                      aria-valuenow={Math.round(percentage)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${percentage}%`, backgroundColor: colors.accent }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right text-xs tabular-nums text-slate-500">
                      {Math.round(percentage)}%
                    </span>
                  </div>
                </button>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}
