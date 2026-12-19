/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { Expense, Shop } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { Card } from './ui/index.ts';
import { ExpenseTypeFilter, getExpenseType } from '../utils/expenseType.ts';

interface CalendarViewProps {
  currentYear: number;
  currentMonthIndex: number; // 0-indexed (0 = Jan, 11 = Dec)
  todayStr: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToToday?: () => void;
  expenses: Expense[];
  shops: Shop[];
  selectedDayFilter: string | null;
  onSelectDayFilter: (dateStr: string) => void;
  onClearDayFilter: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  currentYear,
  currentMonthIndex,
  todayStr,
  onPrevMonth,
  onNextMonth,
  onJumpToToday,
  expenses,
  shops,
  selectedDayFilter,
  onSelectDayFilter,
  onClearDayFilter,
}) => {
  const [expenseTypeFilter, setExpenseTypeFilter] = React.useState<ExpenseTypeFilter>('regular');
  const filteredExpenses = expenses.filter((expense) =>
    expenseTypeFilter === 'all' || getExpenseType(expense, shops) === expenseTypeFilter
  );
  const DAYS_OF_WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  // Calculate days in the current month
  const firstDayOfMonth = new Date(currentYear, currentMonthIndex, 1);
  const startingDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7;
  const totalDaysInMonth = new Date(currentYear, currentMonthIndex + 1, 0).getDate();

  // Aggregate expenses by day string YYYY-MM-DD
  const dayStats: Record<string, { count: number; totalCost: number; items: Expense[] }> = {};

  filteredExpenses.forEach((item) => {
    if (!dayStats[item.date]) {
      dayStats[item.date] = { count: 0, totalCost: 0, items: [] };
    }
    dayStats[item.date].count += 1;
    dayStats[item.date].totalCost += Number(item.cost) || 0;
    dayStats[item.date].items.push(item);
  });

  // Calculate month totals
  const monthGrandTotal = filteredExpenses.reduce((sum, e) => sum + (Number(e.cost) || 0), 0);
  const totalItemsCount = filteredExpenses.length;

  // Build grid cells
  const calendarCells: {
    dayNumber?: number;
    dateStr?: string;
    isCurrentMonth: boolean;
  }[] = [];

  // 1. Leading empty cells
  for (let i = 0; i < startingDayOfWeek; i++) {
    calendarCells.push({ isCurrentMonth: false });
  }

  // 2. Days of month
  for (let day = 1; day <= totalDaysInMonth; day++) {
    const formattedMonth = String(currentMonthIndex + 1).padStart(2, '0');
    const formattedDay = String(day).padStart(2, '0');
    const dateStr = `${currentYear}-${formattedMonth}-${formattedDay}`;

    calendarCells.push({
      dayNumber: day,
      dateStr,
      isCurrentMonth: true,
    });
  }

  // Check if viewing current real month
  const [todayY, todayM] = todayStr.split('-').map(Number);
  const isViewingCurrentMonth = currentYear === todayY && currentMonthIndex === (todayM - 1);

  return (
    <Card className="p-4">
      <div className="mb-3 grid grid-cols-3 gap-2">
        {([
          ['regular', 'Regular'],
          ['credit_card', 'Credit Card'],
          ['all', 'All'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setExpenseTypeFilter(value)}
            className={`min-h-[44px] rounded-xl border text-xs font-semibold ${expenseTypeFilter === value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarIcon className="h-5 w-5 shrink-0 text-slate-700" aria-hidden="true" strokeWidth={2} />
          <h2 className="truncate text-base font-extrabold text-slate-900">
            {formatMonthName(currentYear, currentMonthIndex)}
          </h2>
        </div>

        <div className="flex items-center gap-1">
          {(!isViewingCurrentMonth || selectedDayFilter) && onJumpToToday && (
            <button
              type="button"
              onClick={onJumpToToday}
              className="min-h-[44px] rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              title="Jump to today's date"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={onPrevMonth}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            aria-label="Previous month on calendar"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-slate-50 text-slate-700 transition hover:bg-slate-100"
            aria-label="Next month on calendar"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center" role="row">
        {DAYS_OF_WEEK.map((weekday) => (
          <div
            key={weekday}
            role="columnheader"
            className="py-1.5 text-[11px] font-semibold text-slate-400"
          >
            {weekday}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center" role="grid">
        {calendarCells.map((cell, idx) => {
          const dateStr = cell.dateStr;
          if (!cell.isCurrentMonth || !dateStr || !cell.dayNumber) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-[44px] rounded-xl"
                aria-hidden="true"
              />
            );
          }

          const stats = dayStats[dateStr];
          const hasExpenses = stats && stats.count > 0;
          const hasSpend = Boolean(stats && stats.totalCost > 0);
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedDayFilter;

          return (
            <button
              key={dateStr}
              type="button"
              role="gridcell"
              onClick={() => {
                if (isSelected) {
                  onClearDayFilter();
                } else {
                  onSelectDayFilter(dateStr);
                }
              }}
              className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                isSelected
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              } ${isToday ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-white' : ''}`}
              aria-label={`${cell.dayNumber} ${formatMonthName(currentYear, currentMonthIndex)}${
                isToday ? ' (Today)' : ''
              }${
                hasExpenses ? `, ${stats.count} items, Total ${formatINR(stats.totalCost)}` : ', No expenses'
              }`}
              aria-pressed={isSelected}
            >
              <span
                className={`text-xs font-semibold tabular-nums ${
                  isSelected ? 'text-white' : isToday ? 'text-slate-900' : 'text-slate-700'
                }`}
              >
                {cell.dayNumber}
              </span>
              {hasSpend && (
                <span
                  aria-hidden="true"
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    isSelected ? 'bg-amber-300' : 'bg-amber-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {selectedDayFilter && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs">
          <span className="text-slate-600">
            Filtering list to: <strong className="text-slate-900">{selectedDayFilter}</strong>
            {selectedDayFilter === todayStr && ' (Today)'}
          </span>
          <button
            type="button"
            onClick={onClearDayFilter}
            className="min-h-[44px] rounded-lg px-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
          >
            Show full month
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs">
        <span className="text-slate-500">
          Month total: <strong className="tabular-nums text-slate-900">{totalItemsCount} items</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Grand total:</span>
          <span className="text-sm font-extrabold tabular-nums text-slate-900">
            {formatINR(monthGrandTotal)}
          </span>
        </div>
      </div>
    </Card>
  );
};
