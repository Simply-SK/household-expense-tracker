/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Check } from 'lucide-react';
import { Expense } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';

interface CalendarViewProps {
  currentYear: number;
  currentMonthIndex: number; // 0-indexed (0 = Jan, 11 = Dec)
  todayStr: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToToday?: () => void;
  expenses: Expense[];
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
  selectedDayFilter,
  onSelectDayFilter,
  onClearDayFilter,
}) => {
  // Days of week header (Sun - Sat)
  const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Calculate days in the current month
  const firstDayOfMonth = new Date(currentYear, currentMonthIndex, 1);
  const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 for Sunday
  const totalDaysInMonth = new Date(currentYear, currentMonthIndex + 1, 0).getDate();

  // Aggregate expenses by day string YYYY-MM-DD
  const dayStats: Record<string, { count: number; totalCost: number; items: Expense[] }> = {};

  expenses.forEach((item) => {
    if (!dayStats[item.date]) {
      dayStats[item.date] = { count: 0, totalCost: 0, items: [] };
    }
    dayStats[item.date].count += 1;
    dayStats[item.date].totalCost += Number(item.cost) || 0;
    dayStats[item.date].items.push(item);
  });

  // Calculate month totals
  const monthGrandTotal = expenses.reduce((sum, e) => sum + (Number(e.cost) || 0), 0);
  const totalItemsCount = expenses.length;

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
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
      {/* Calendar Header with Navigation */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-slate-800" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            {formatMonthName(currentYear, currentMonthIndex)}
          </h2>
        </div>

        <div className="flex items-center gap-1">
          {(!isViewingCurrentMonth || selectedDayFilter) && onJumpToToday && (
            <button
              type="button"
              onClick={onJumpToToday}
              className="min-h-[38px] px-2.5 py-1 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors mr-1"
              title="Jump to today's date"
            >
              Today
            </button>
          )}

          <button
            type="button"
            onClick={onPrevMonth}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            aria-label="Previous month on calendar"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            aria-label="Next month on calendar"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1.5" role="row">
        {DAYS_OF_WEEK.map((weekday, idx) => (
          <div
            key={weekday}
            role="columnheader"
            className={`text-xs font-semibold py-1.5 ${
              idx === 0 || idx === 6 ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            {weekday}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid">
        {calendarCells.map((cell, idx) => {
          if (!cell.isCurrentMonth || !cell.dateStr || !cell.dayNumber) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-[64px] sm:min-h-[76px] rounded-xl bg-slate-50/50 border border-transparent"
                aria-hidden="true"
              />
            );
          }

          const stats = dayStats[cell.dateStr];
          const hasExpenses = stats && stats.count > 0;
          const isToday = cell.dateStr === todayStr;
          const isSelected = cell.dateStr === selectedDayFilter;

          return (
            <button
              key={cell.dateStr}
              type="button"
              role="gridcell"
              onClick={() => {
                if (isSelected) {
                  onClearDayFilter();
                } else if (cell.dateStr) {
                  onSelectDayFilter(cell.dateStr);
                }
              }}
              className={`min-h-[64px] sm:min-h-[76px] p-1.5 rounded-xl border text-left transition-all flex flex-col justify-between relative group ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 ring-2 ring-slate-900 shadow-sm'
                  : isToday
                  ? 'bg-amber-50/70 border-slate-900 ring-2 ring-slate-900/40 text-slate-900 font-bold'
                  : hasExpenses
                  ? 'bg-amber-50/30 hover:bg-amber-100/50 border-amber-200/90 text-slate-900'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
              aria-label={`${cell.dayNumber} ${formatMonthName(currentYear, currentMonthIndex)}${
                isToday ? ' (Today)' : ''
              }${hasExpenses ? `, ${stats.count} items, Total ${formatINR(stats.totalCost)}` : ', No expenses'}`}
            >
              {/* Day Number and Today Marker */}
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs font-bold leading-none ${
                    isSelected
                      ? 'text-white'
                      : isToday
                      ? 'text-slate-900 bg-amber-200/90 px-1.5 py-0.5 rounded-md'
                      : 'text-slate-800'
                  }`}
                >
                  {cell.dayNumber}
                </span>

                {isToday && !isSelected && (
                  <span className="text-[9px] uppercase font-bold text-slate-900 bg-amber-200/80 px-1 py-0.5 rounded">
                    Today
                  </span>
                )}

                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
              </div>

              {/* Expense Data in Day Cell */}
              {hasExpenses ? (
                <div className="mt-1 flex flex-col">
                  <span
                    className={`text-[10px] sm:text-xs font-bold tabular-nums leading-tight ${
                      isSelected ? 'text-emerald-300' : 'text-slate-900'
                    }`}
                  >
                    ₹{Math.round(stats.totalCost).toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`text-[9px] sm:text-[10px] leading-tight ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {stats.count} {stats.count === 1 ? 'item' : 'items'}
                  </span>
                </div>
              ) : (
                <div className="text-[10px] text-transparent select-none">-</div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Status Bar */}
      {selectedDayFilter && (
        <div className="mt-4 p-3 bg-slate-100 rounded-xl flex items-center justify-between text-xs">
          <span className="text-slate-700 font-medium">
            Filtering list to: <strong>{selectedDayFilter}</strong>
            {selectedDayFilter === todayStr && ' (Today)'}
          </span>
          <button
            type="button"
            onClick={onClearDayFilter}
            className="text-xs font-semibold text-slate-900 hover:underline"
          >
            Show full month
          </button>
        </div>
      )}

      {/* Bottom of calendar: Month grand total and total item count */}
      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <span className="text-slate-600 font-medium">
          Month Total: <strong className="text-slate-900">{totalItemsCount} items</strong> recorded
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-600 font-medium">Month Grand Total:</span>
          <span className="text-base font-extrabold text-slate-900 tabular-nums">
            {formatINR(monthGrandTotal)}
          </span>
        </div>
      </div>
    </div>
  );
};
