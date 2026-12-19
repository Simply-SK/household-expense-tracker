/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronLeft, ChevronRight, Calendar, ShoppingBag, Layers } from 'lucide-react';
import { CATEGORIES } from '../constants.ts';
import { CategoryName, Expense } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { CategoryPieChart } from './CategoryPieChart.tsx';

interface SummaryCardProps {
  currentYear: number;
  currentMonthIndex: number; // 0-indexed
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onResetToCurrentMonth: () => void;
  isCurrentRealMonth: boolean;
  expenses: Expense[];
  activeCategoryFilter: CategoryName | null;
  onSelectCategoryFilter: (category: CategoryName | null) => void;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  currentYear,
  currentMonthIndex,
  onPrevMonth,
  onNextMonth,
  onResetToCurrentMonth,
  isCurrentRealMonth,
  expenses,
  activeCategoryFilter,
  onSelectCategoryFilter,
}) => {
  // Compute monthly grand total and total items count
  const monthGrandTotal = expenses.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const totalItemCount = expenses.length;

  // Compute category breakdown
  const categoryStats: Record<CategoryName, { count: number; totalCost: number }> =
    CATEGORIES.reduce((acc, cat) => {
      acc[cat] = { count: 0, totalCost: 0 };
      return acc;
    }, {} as Record<CategoryName, { count: number; totalCost: number }>);

  expenses.forEach((item) => {
    if (categoryStats[item.category]) {
      categoryStats[item.category].count += 1;
      categoryStats[item.category].totalCost += Number(item.cost) || 0;
    }
  });

  const activeCategories = CATEGORIES.filter((cat) => categoryStats[cat].count > 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
      {/* Month Navigation Header */}
      <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-slate-100 text-slate-800">
            <Calendar className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight leading-none">
              {formatMonthName(currentYear, currentMonthIndex)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Household Monthly Overview</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {!isCurrentRealMonth && (
            <button
              type="button"
              onClick={onResetToCurrentMonth}
              className="min-h-[38px] px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors mr-1"
            >
              Current Month
            </button>
          )}
          <button
            type="button"
            onClick={onPrevMonth}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        {/* Grand Total */}
        <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-300 uppercase tracking-wider">
            Month Grand Total
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              {formatINR(monthGrandTotal)}
            </span>
          </div>
        </div>

        {/* Total Items & Active Days */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Total Items Logged
          </span>
          <div className="mt-2 flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-slate-700 shrink-0" aria-hidden="true" />
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {totalItemCount}
            </span>
            <span className="text-xs text-slate-500 font-medium">purchases</span>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>Spending by Category</span>
          </div>
          {activeCategoryFilter && (
            <button
              type="button"
              onClick={() => onSelectCategoryFilter(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
            >
              Reset category filter
            </button>
          )}
        </div>

        {activeCategories.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center bg-slate-50 rounded-xl">
            No expenses logged yet for {formatMonthName(currentYear, currentMonthIndex)}.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {activeCategories.map((cat) => {
              const stats = categoryStats[cat];
              const isSelected = activeCategoryFilter === cat;
              const percentage =
                monthGrandTotal > 0 ? Math.round((stats.totalCost / monthGrandTotal) * 100) : 0;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategoryFilter(isSelected ? null : cat)}
                  aria-pressed={isSelected}
                  className={`min-h-[40px] px-3 py-1.5 text-xs rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-semibold leading-tight">{cat}</span>
                    <span
                      className={`text-[10px] leading-tight ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {stats.count} {stats.count === 1 ? 'item' : 'items'} ({percentage}%)
                    </span>
                  </div>
                  <span
                    className={`font-bold tabular-nums pl-1 border-l ${
                      isSelected
                        ? 'border-slate-700 text-emerald-300'
                        : 'border-slate-200 text-slate-900'
                    }`}
                  >
                    {formatINR(stats.totalCost)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <CategoryPieChart expenses={expenses} />
      </div>
    </div>
  );
};
