/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CATEGORIES, CATEGORY_COLORS } from '../constants.ts';
import { CategoryName, Expense } from '../types.ts';
import { formatINR } from '../utils/formatters.ts';

interface CategoryPieChartProps {
  expenses: Expense[];
}

interface CategoryTotal {
  category: CategoryName;
  amount: number;
}

export const CategoryPieChart: React.FC<CategoryPieChartProps> = ({ expenses }) => {
  const totals = new Map<CategoryName, number>();
  expenses.forEach((expense) => {
    totals.set(
      expense.category,
      (totals.get(expense.category) || 0) + (Number(expense.cost) || 0)
    );
  });

  const data: CategoryTotal[] = CATEGORIES
    .map((category) => ({ category, amount: totals.get(category) || 0 }))
    .filter((entry) => entry.amount > 0);

  return (
    <section aria-labelledby="category-chart-heading" className="mt-5 border-t border-slate-100 pt-4">
      <h3 id="category-chart-heading" className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
        Monthly Spending Breakdown
      </h3>
      {data.length === 0 ? (
        <p className="py-3 text-center text-xs text-slate-500">
          No category spending to chart this month.
        </p>
      ) : (
        <div className="h-72 w-full" role="img" aria-label="Pie chart of monthly spending by category">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amount"
                nameKey="category"
                cx="50%"
                cy="45%"
                innerRadius={48}
                outerRadius={88}
                paddingAngle={2}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.category}
                    fill={CATEGORY_COLORS[entry.category].accent}
                  />
                ))}
              </Pie>
              <Tooltip formatter={(value) => formatINR(Number(value) || 0)} />
              <Legend verticalAlign="bottom" height={44} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
