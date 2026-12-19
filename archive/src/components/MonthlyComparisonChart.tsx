/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Minus, Store } from 'lucide-react';
import { Expense, Shop } from '../types.ts';
import { formatINR } from '../utils/formatters.ts';

interface MonthlyComparisonChartProps {
    expenses: Expense[];
    shops: Shop[];
    selectedYear: number;
    selectedMonthIndex: number; // 0-indexed
}

export const MonthlyComparisonChart: React.FC<MonthlyComparisonChartProps> = ({
    expenses,
    shops,
    selectedYear,
    selectedMonthIndex,
}) => {
    const {
        thisMonthLabel,
        lastMonthLabel,
        thisMonthTotal,
        lastMonthTotal,
        shopComparisons,
        maxShopSpend,
        percentChange,
    } = useMemo(() => {
        const thisPrefix = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, '0')}`;
        const prevDate = new Date(selectedYear, selectedMonthIndex - 1, 1);
        const prevYear = prevDate.getFullYear();
        const prevMonthIdx = prevDate.getMonth();
        const lastPrefix = `${prevYear}-${String(prevMonthIdx + 1).padStart(2, '0')}`;

        const thisLabel = new Date(selectedYear, selectedMonthIndex, 1).toLocaleDateString('en-IN', {
            month: 'short',
            year: 'numeric',
        });
        const lastLabel = prevDate.toLocaleDateString('en-IN', {
            month: 'short',
            year: 'numeric',
        });

        const knownShopIds = new Set(shops.map((s) => s.id));
        const map: Record<string, { id: string; name: string; thisMonth: number; lastMonth: number }> = {};

        shops.forEach((s) => {
            map[s.id] = { id: s.id, name: s.name, thisMonth: 0, lastMonth: 0 };
        });
        map['__general__'] = {
            id: '__general__',
            name: 'General / Unassigned',
            thisMonth: 0,
            lastMonth: 0,
        };

        let tTotal = 0;
        let lTotal = 0;

        expenses.forEach((exp) => {
            const cost = Number(exp.cost) || 0;
            const bucketKey = exp.shopId && knownShopIds.has(exp.shopId) ? exp.shopId : '__general__';

            if (exp.date.startsWith(thisPrefix)) {
                tTotal += cost;
                map[bucketKey].thisMonth += cost;
            } else if (exp.date.startsWith(lastPrefix)) {
                lTotal += cost;
                map[bucketKey].lastMonth += cost;
            }
        });

        const rows = Object.values(map).filter(
            (r) => r.id !== '__general__' || r.thisMonth > 0 || r.lastMonth > 0 || shops.length === 0
        );

        rows.sort((a, b) => b.thisMonth + b.lastMonth - (a.thisMonth + a.lastMonth));

        const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.thisMonth, r.lastMonth)));
        const pct =
            lTotal > 0 ? Math.round(((tTotal - lTotal) / lTotal) * 100) : tTotal > 0 ? 100 : 0;

        return {
            thisMonthLabel: thisLabel,
            lastMonthLabel: lastLabel,
            thisMonthTotal: tTotal,
            lastMonthTotal: lTotal,
            shopComparisons: rows,
            maxShopSpend: maxVal,
            percentChange: pct,
        };
    }, [expenses, shops, selectedYear, selectedMonthIndex]);

    const maxOverall = Math.max(1, thisMonthTotal, lastMonthTotal);

    return (
        <section
            aria-labelledby="comparison-heading"
            className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4"
        >
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-slate-100 text-slate-800">
                        <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <h2 id="comparison-heading" className="text-sm sm:text-base font-bold text-slate-900">
                            This Month vs Last Month
                        </h2>
                        <p className="text-[11px] text-slate-500">
                            Comparing {thisMonthLabel} against {lastMonthLabel} across all shops
                        </p>
                    </div>
                </div>

                <div
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${percentChange > 0
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : percentChange < 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                >
                    {percentChange > 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : percentChange < 0 ? (
                        <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                        {percentChange > 0 ? `+${percentChange}%` : `${percentChange}%`} vs last month
                    </span>
                </div>
            </div>

            {/* Overall Total Comparison Bars */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5">
                <div className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-900">This Month ({thisMonthLabel})</span>
                        <span className="text-slate-900 font-extrabold tabular-nums">
                            {formatINR(thisMonthTotal)}
                        </span>
                    </div>
                    <div className="w-full h-3 bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-slate-900 rounded-full transition-all duration-500"
                            style={{
                                width: `${thisMonthTotal > 0 ? Math.max(4, (thisMonthTotal / maxOverall) * 100) : 0}%`,
                            }}
                            role="progressbar"
                            aria-valuenow={thisMonthTotal}
                            aria-valuemax={maxOverall}
                            aria-label={`This month total ${formatINR(thisMonthTotal)}`}
                        />
                    </div>
                </div>

                <div className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                        <span className="text-slate-600">Last Month ({lastMonthLabel})</span>
                        <span className="text-slate-700 font-bold tabular-nums">
                            {formatINR(lastMonthTotal)}
                        </span>
                    </div>
                    <div className="w-full h-3 bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-amber-500 rounded-full transition-all duration-500"
                            style={{
                                width: `${lastMonthTotal > 0 ? Math.max(4, (lastMonthTotal / maxOverall) * 100) : 0}%`,
                            }}
                            role="progressbar"
                            aria-valuenow={lastMonthTotal}
                            aria-valuemax={maxOverall}
                            aria-label={`Last month total ${formatINR(lastMonthTotal)}`}
                        />
                    </div>
                </div>
            </div>

            {/* Per-Shop Breakdown Bars */}
            {shopComparisons.length > 0 && (
                <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                        <span>Breakdown by Shop</span>
                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" />
                                This Month
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                                Last Month
                            </span>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {shopComparisons.map((row) => (
                            <div key={row.id} className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-slate-800 flex items-center gap-1.5 truncate">
                                        <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{row.name}</span>
                                    </span>
                                    <span className="text-[11px] text-slate-600 tabular-nums shrink-0">
                                        <strong className="text-slate-900">{formatINR(row.thisMonth)}</strong>
                                        <span className="mx-1 text-slate-300">/</span>
                                        <span>{formatINR(row.lastMonth)}</span>
                                    </span>
                                </div>

                                <div className="space-y-1">
                                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-slate-900 rounded-full transition-all duration-500"
                                            style={{
                                                width: `${row.thisMonth > 0 ? Math.max(3, (row.thisMonth / maxShopSpend) * 100) : 0}%`,
                                            }}
                                        />
                                    </div>
                                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-amber-500 rounded-full transition-all duration-500"
                                            style={{
                                                width: `${row.lastMonth > 0 ? Math.max(3, (row.lastMonth / maxShopSpend) * 100) : 0}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
};