import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import type { CategoryItem, ExpenseRecord } from '../types/expense';
import {
  buildDailyTrendSeries,
  filterExpensesByDateRange,
  sumExpenseAmounts,
} from '../utils/calculations';
import { formatINR, formatINRCompact, getTodayISO, shiftISODate } from '../utils/format';

interface ExpenseChartsProps {
  expenses: ExpenseRecord[];
  categories: CategoryItem[];
}

type ChartDatePreset = '7d' | '15d' | '30d' | 'all' | 'custom';

const FALLBACK_COLORS = [
  '#2563EB',
  '#F59E0B',
  '#7C3AED',
  '#0EA5E9',
  '#10B981',
  '#EF4444',
  '#64748B',
  '#EC4899',
];

export const ExpenseCharts: React.FC<ExpenseChartsProps> = ({
  expenses,
  categories,
}) => {
  const today = getTodayISO();
  const [preset, setPreset] = useState<ChartDatePreset>('30d');
  const [customFrom, setCustomFrom] = useState(shiftISODate(today, -29));
  const [customTo, setCustomTo] = useState(today);

  const { fromDate, toDate } = useMemo(() => {
    switch (preset) {
      case '7d':
        return { fromDate: shiftISODate(today, -6), toDate: today };
      case '15d':
        return { fromDate: shiftISODate(today, -14), toDate: today };
      case '30d':
        return { fromDate: shiftISODate(today, -29), toDate: today };
      case 'custom':
        return { fromDate: customFrom, toDate: customTo };
      case 'all':
      default:
        return { fromDate: '', toDate: '' };
    }
  }, [preset, customFrom, customTo, today]);

  const filteredExpenses = useMemo(
    () => filterExpensesByDateRange(expenses, fromDate, toDate),
    [expenses, fromDate, toDate],
  );

  // Graph 1: Daily Expense Trend
  const dailyTrendData = useMemo(
    () => buildDailyTrendSeries(filteredExpenses, fromDate, toDate),
    [filteredExpenses, fromDate, toDate],
  );

  // Graph 2: Category-wise Doughnut
  const categoryData = useMemo(() => {
    const colorMap = new Map<string, string>();
    categories.forEach((c) => colorMap.set(c.name, c.color));

    const map = new Map<string, number>();
    filteredExpenses.forEach((r) => {
      map.set(r.categoryName, (map.get(r.categoryName) || 0) + Number(r.amount));
    });
    return Array.from(map.entries())
      .map(([name, value], idx) => ({
        name,
        value,
        color: colorMap.get(name) || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredExpenses, categories]);

  // Graph 3: Site-wise Bar Chart
  const siteData = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    filteredExpenses.forEach((r) => {
      const cur = map.get(r.siteName) || { total: 0, count: 0 };
      cur.total += Number(r.amount);
      cur.count += 1;
      map.set(r.siteName, cur);
    });
    return Array.from(map.entries())
      .map(([site, stats]) => ({
        site,
        total: stats.total,
        count: stats.count,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  // Graph 4: Bill Status (Received vs Pending)
  const billStatusData = useMemo(() => {
    const received = filteredExpenses.filter((r) => r.billReceived);
    const pending = filteredExpenses.filter((r) => !r.billReceived);
    return [
      {
        name: 'Bills Received',
        count: received.length,
        amount: sumExpenseAmounts(received),
        color: '#10B981',
      },
      {
        name: 'Bills Pending',
        count: pending.length,
        amount: sumExpenseAmounts(pending),
        color: '#F59E0B',
      },
    ];
  }, [filteredExpenses]);

  // Graph 5: Paid By Analysis
  const paidByData = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    filteredExpenses.forEach((r) => {
      const cur = map.get(r.paidByName) || { total: 0, count: 0 };
      cur.total += Number(r.amount);
      cur.count += 1;
      map.set(r.paidByName, cur);
    });
    return Array.from(map.entries())
      .map(([employee, stats]) => ({
        employee,
        total: stats.total,
        count: stats.count,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  return (
    <div className="space-y-5">
      {/* Chart Date Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Analytics &amp; Expense Charts
          </h3>
          <p className="text-xs text-slate-500">
            {filteredExpenses.length} transaction(s) · Total{' '}
            <span className="font-semibold text-slate-800">
              {formatINR(sumExpenseAmounts(filteredExpenses))}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: '7d', label: 'Last 7 Days' },
              { id: '15d', label: 'Last 15 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom' },
            ] as Array<{ id: ChartDatePreset; label: string }>
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setPreset(btn.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                preset === btn.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {btn.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex items-center gap-1.5 pl-1">
              <input
                type="date"
                aria-label="Chart from date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                aria-label="Chart to date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Graph 1: Daily Expense Trend */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-1">
            1. Daily Expense Trend
          </h4>
          <p className="text-xs text-slate-500 mb-4">Day-by-day expenditure in ₹</p>
          <div className="h-72 w-full">
            {dailyTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No expenses recorded for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <AreaChart data={dailyTrendData} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="svExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatINR(Number(value)), 'Expenses']}
                    labelFormatter={(label, payload) =>
                      payload?.[0]?.payload?.date ? `Date: ${payload[0].payload.date}` : label
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fill="url(#svExpenseGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 2: Category-wise Expense Doughnut */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-1">
            2. Category-wise Expense
          </h4>
          <p className="text-xs text-slate-500 mb-4">
            Share across Fuel, Food, Advance, Travel, Materials &amp; more
          </p>
          <div className="h-72 w-full">
            {categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No category data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={94}
                    paddingAngle={2}
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatINR(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 3: Site-wise Expense Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-1">
            3. Site-wise Expense
          </h4>
          <p className="text-xs text-slate-500 mb-4">Comparison across project sites</p>
          <div className="h-72 w-full">
            {siteData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No site data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart data={siteData} margin={{ top: 10, right: 16, left: 4, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="site"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    interval={0}
                    angle={siteData.length > 3 ? -12 : 0}
                    textAnchor={siteData.length > 3 ? 'end' : 'middle'}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip formatter={(value: number) => [formatINR(Number(value)), 'Total']} />
                  <Bar dataKey="total" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 4: Bill Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-1">
            4. Bill Status (Received vs Pending)
          </h4>
          <p className="text-xs text-slate-500 mb-4">
            Bills received vs bills pending by value &amp; count
          </p>
          <div className="h-72 w-full">
            {filteredExpenses.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No bill data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart data={billStatusData} margin={{ top: 10, right: 20, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip
                    formatter={(value: number, _name, props) => [
                      `${formatINR(Number(value))} (${props?.payload?.count ?? 0} bills)`,
                      'Amount',
                    ]}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                    {billStatusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Graph 5: Paid By Analysis */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900 mb-1">
            5. Paid By Analysis
          </h4>
          <p className="text-xs text-slate-500 mb-4">Total spend paid by each employee</p>
          <div className="h-72 w-full">
            {paidByData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No employee payment data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart
                  data={paidByData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 16, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                  />
                  <YAxis
                    type="category"
                    dataKey="employee"
                    tick={{ fontSize: 11, fill: '#334155' }}
                    width={110}
                  />
                  <Tooltip formatter={(value: number) => [formatINR(Number(value)), 'Paid']} />
                  <Bar dataKey="total" fill="#0F172A" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
