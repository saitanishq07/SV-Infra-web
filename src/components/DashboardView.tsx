import React, { useMemo } from 'react';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  TrendingUp,
  PlusCircle,
  FileSpreadsheet,
  ArrowRight,
} from 'lucide-react';
import type { CategoryItem, ExpenseRecord, NavTab } from '../types/expense';
import { buildReportSummary, computeDashboardKPIs } from '../utils/calculations';
import { formatDisplayDate, formatINR } from '../utils/format';
import { downloadExpenseExcel } from '../utils/exportExcel';
import { ExpenseCharts } from './ExpenseCharts';

interface DashboardViewProps {
  expenses: ExpenseRecord[];
  categories: CategoryItem[];
  onNavigate: (tab: NavTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  expenses,
  categories,
  onNavigate,
}) => {
  const kpis = useMemo(() => computeDashboardKPIs(expenses), [expenses]);
  const recentRecords = useMemo(() => expenses.slice(0, 5), [expenses]);

  const handleQuickTodayExcel = async () => {
    const summary = buildReportSummary(expenses, 'today', categories);
    await downloadExpenseExcel(summary);
  };

  const cards = [
    {
      title: "Today's Total Expenses",
      amount: kpis.todayTotal,
      count: kpis.todayCount,
      subtitle: formatDisplayDate(kpis.todayDate),
      icon: <Calendar className="h-5 w-5 text-blue-600" />,
      accent: 'border-l-blue-600',
      badgeBg: 'bg-blue-50',
    },
    {
      title: 'Last 7 Days Expenses',
      amount: kpis.last7Total,
      count: kpis.last7Count,
      subtitle: `${formatDisplayDate(kpis.last7From)} – Today`,
      icon: <CalendarDays className="h-5 w-5 text-indigo-600" />,
      accent: 'border-l-indigo-600',
      badgeBg: 'bg-indigo-50',
    },
    {
      title: 'Last 15 Days Expenses',
      amount: kpis.last15Total,
      count: kpis.last15Count,
      subtitle: `${formatDisplayDate(kpis.last15From)} – Today`,
      icon: <CalendarRange className="h-5 w-5 text-emerald-600" />,
      accent: 'border-l-emerald-600',
      badgeBg: 'bg-emerald-50',
    },
    {
      title: 'Last 30 Days Expenses',
      amount: kpis.last30Total,
      count: kpis.last30Count,
      subtitle: `${formatDisplayDate(kpis.last30From)} – Today`,
      icon: <TrendingUp className="h-5 w-5 text-slate-700" />,
      accent: 'border-l-slate-800',
      badgeBg: 'bg-slate-100',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Executive Expense Overview</h2>
          <p className="text-xs text-slate-500">
            Live totals automatically calculated from all recorded site and office expenses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleQuickTodayExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Today&apos;s Excel
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add-expense')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* 4 Main KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div
            key={card.title}
            className={`rounded-xl border border-slate-200 border-l-4 ${card.accent} bg-white p-5 shadow-xs`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.title}
              </div>
              <div className={`rounded-lg p-2 ${card.badgeBg}`}>{card.icon}</div>
            </div>
            <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
              {formatINR(card.amount)}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>{card.subtitle}</span>
              <span className="font-medium text-slate-700">{card.count} txns</span>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Recharts Graphs */}
      <ExpenseCharts expenses={expenses} categories={categories} />

      {/* Recent Entries Preview */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Recent Expense Entries</h3>
          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            View All Records
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-xs sm:text-sm">
            <thead className="bg-white text-left text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Site</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5">Paid By</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-center">Bill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No expenses recorded yet. Click &ldquo;Add Expense&rdquo; to begin.
                  </td>
                </tr>
              ) : (
                recentRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                      {formatDisplayDate(rec.expenseDate)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{rec.siteName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{rec.categoryName}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{rec.description}</td>
                    <td className="px-4 py-2.5 text-slate-600">{rec.paidByName}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatINR(rec.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          rec.billReceived
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {rec.billReceived ? 'Received' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
