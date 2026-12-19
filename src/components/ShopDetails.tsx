/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
    ArrowLeft,
    Store,
    ChevronLeft,
    ChevronRight,
    ShoppingBag,
    Calendar as CalendarIcon,
    ListFilter,
} from 'lucide-react';
import { CategoryName, Expense, Shop } from '../types.ts';
import { formatINR, formatMonthName } from '../utils/formatters.ts';
import { QuickAddForm } from './QuickAddForm.tsx';
import { ExpenseList } from './ExpenseList.tsx';
import { CalendarView } from './CalendarView.tsx';
import { getExpenseType } from '../utils/expenseType.ts';

interface ShopDetailsProps {
    shop: Shop | null;
    isGeneralView?: boolean;
    allShops: Shop[];
    expenses: Expense[];
    currentUser: User;
    currentYear: number;
    currentMonthIndex: number;
    todayStr: string;
    isCurrentRealMonth: boolean;
    onPrevMonth: () => void;
    onNextMonth: () => void;
    onResetToCurrentMonth: () => void;
    onBack: () => void;
    onToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
    familyId: string;
}

export const ShopDetails: React.FC<ShopDetailsProps> = ({
    shop,
    isGeneralView = false,
    allShops,
    expenses,
    currentUser,
    currentYear,
    currentMonthIndex,
    todayStr,
    isCurrentRealMonth,
    onPrevMonth,
    onNextMonth,
    onResetToCurrentMonth,
    onBack,
    onToast,
    familyId,
}) => {
    const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<CategoryName | null>(null);
    const [mobileSection, setMobileSection] = useState<'list' | 'calendar'>('list');

    const shopDisplayName = isGeneralView || !shop ? 'General / Unassigned' : shop.name;

    // Filter expenses to the selected month and ONLY this shop (or unassigned if General view)
    const shopExpenses = useMemo(() => {
        const monthPrefix = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}`;
        const knownShopIds = new Set(allShops.map((s) => s.id));
        const monthExpenses = expenses.filter((e) => e.date.startsWith(monthPrefix));

        if (isGeneralView || !shop) {
            return monthExpenses
                .filter((e) => !e.shopId || !knownShopIds.has(e.shopId))
                .filter((e) => getExpenseType(e, allShops) === 'regular');
        }
        return monthExpenses
            .filter((e) => e.shopId === shop.id)
            .filter((e) => getExpenseType(e, allShops) === 'regular');
    }, [expenses, shop, isGeneralView, allShops, currentYear, currentMonthIndex]);

    // Running total for this shop for the selected month
    const shopMonthTotal = useMemo(
        () => shopExpenses.reduce((sum, e) => sum + (Number(e.cost) || 0), 0),
        [shopExpenses]
    );

    return (
        <div className="space-y-5">
            {/* Top Bar: Back Button + Shop Banner + Running Total */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={onBack}
                        className="min-h-[44px] px-3 py-2 -ml-1 text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                    >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back to All Shops</span>
                    </button>

                    {/* Month Controls */}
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
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
                            aria-label="Previous month"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-xs sm:text-sm font-bold text-slate-800 px-1">
                            {formatMonthName(currentYear, currentMonthIndex)}
                        </span>
                        <button
                            type="button"
                            onClick={onNextMonth}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
                            aria-label="Next month"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Shop Title & Running Monthly Total KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
                    <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col justify-between">
                        <div className="flex items-center gap-2 text-slate-300 text-xs font-medium uppercase tracking-wider">
                            <Store className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                            <span className="truncate">{shopDisplayName} · Month Total</span>
                        </div>
                        <div className="mt-2">
                            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
                                {formatINR(shopMonthTotal)}
                            </span>
                        </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Items at {shopDisplayName}
                        </span>
                        <div className="mt-2 flex items-center gap-2">
                            <ShoppingBag className="w-6 h-6 text-slate-700 shrink-0" aria-hidden="true" />
                            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                                {shopExpenses.length}
                            </span>
                            <span className="text-xs text-slate-500 font-medium">
                                {shopExpenses.length === 1 ? 'purchase' : 'purchases'} in{' '}
                                {formatMonthName(currentYear, currentMonthIndex)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Quick Add Form locked to this shopId */}
            <QuickAddForm
                currentUser={currentUser}
                familyId={familyId}
                selectedDate={selectedDayFilter || todayStr}
                fixedShopId={isGeneralView || !shop ? '' : shop.id}
                fixedShopName={shopDisplayName}
                shops={allShops}
                onSuccessToast={(msg) => onToast(msg, 'success')}
            />

            {/* Mobile Toggle between List & Calendar inside Shop Details */}
            <div className="md:hidden flex gap-2 bg-white p-1.5 rounded-xl border border-slate-200/90">
                <button
                    type="button"
                    onClick={() => setMobileSection('list')}
                    className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${mobileSection === 'list'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                >
                    <ListFilter className="w-4 h-4" aria-hidden="true" />
                    <span>Shop Expenses ({shopExpenses.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileSection('calendar')}
                    className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${mobileSection === 'calendar'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                >
                    <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                    <span>Shop Calendar</span>
                </button>
            </div>

            {/* Split View (Desktop) / Switchable View (Mobile) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div
                    className={`md:col-span-7 ${mobileSection === 'list' ? 'block' : 'hidden md:block'
                        }`}
                >
                    <ExpenseList
                        expenses={shopExpenses}
                        currentUser={currentUser}
                        familyId={familyId}
                        shops={allShops}
                        onToast={onToast}
                        selectedDayFilter={selectedDayFilter}
                        onClearDayFilter={() => setSelectedDayFilter(null)}
                        selectedCategoryFilter={selectedCategoryFilter}
                        onClearCategoryFilter={() => setSelectedCategoryFilter(null)}
                    />
                </div>

                <div
                    className={`md:col-span-5 md:sticky md:top-20 ${mobileSection === 'calendar' ? 'block' : 'hidden md:block'
                        }`}
                >
                    <CalendarView
                        currentYear={currentYear}
                        currentMonthIndex={currentMonthIndex}
                        todayStr={todayStr}
                        onPrevMonth={onPrevMonth}
                        onNextMonth={onNextMonth}
                        expenses={shopExpenses}
                        shops={allShops}
                        selectedDayFilter={selectedDayFilter}
                        onSelectDayFilter={(dateStr) => {
                            setSelectedDayFilter(dateStr);
                            setMobileSection('list');
                        }}
                        onClearDayFilter={() => setSelectedDayFilter(null)}
                    />
                </div>
            </div>
        </div>
    );
};