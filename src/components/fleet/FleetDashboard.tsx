import React, { useMemo } from 'react';
import {
  Truck,
  CheckCircle2,
  Wrench,
  IndianRupee,
  Fuel,
  Wallet,
  Hammer,
  Receipt,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import type { FleetBundle } from '../../types/fleet';
import {
  buildVehicleWiseSummary,
  computeExpiryReminders,
  computeFleetDashboardKPIs,
  FLEET_CATEGORY_COLORS,
} from '../../utils/fleetCalculations';
import { formatDisplayDate, formatINR, formatINRCompact } from '../../utils/format';

interface FleetDashboardProps {
  bundle: FleetBundle;
  onOpenReminders: () => void;
}

export const FleetDashboard: React.FC<FleetDashboardProps> = ({
  bundle,
  onOpenReminders,
}) => {
  const kpis = useMemo(() => computeFleetDashboardKPIs(bundle), [bundle]);

  const vehicleComparisonData = useMemo(() => {
    return buildVehicleWiseSummary({
      vehicles: bundle.vehicles,
      expenses: bundle.expenses,
      fuelRecords: bundle.fuelRecords,
      advances: bundle.advances,
    })
      .map((v) => ({
        vehicle: v.vehicleNumber,
        total: v.totalExpenditure,
        fuel: v.fuelExpenses,
        maintenance: v.maintenanceExpenses,
      }))
      .sort((a, b) => b.total - a.total);
  }, [bundle]);

  const monthlyExpenditureData = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of bundle.expenses) {
      if (exp.approvalStatus === 'Rejected' || exp.category === 'Driver Advance') continue;
      const month = exp.expenseDate.slice(0, 7);
      map.set(month, (map.get(month) || 0) + exp.amount);
    }
    for (const adv of bundle.advances) {
      const month = adv.advanceDate.slice(0, 7);
      map.set(month, (map.get(month) || 0) + Math.max(0, adv.outstandingBalance));
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, total]) => ({ month, total }));
  }, [bundle]);

  const fuelTrendData = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of bundle.fuelRecords) {
      map.set(f.fillingDate, (map.get(f.fillingDate) || 0) + f.totalCost);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, cost]) => ({
        date,
        label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
        cost,
      }));
  }, [bundle.fuelRecords]);

  const categoryPieData = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of bundle.expenses) {
      if (exp.approvalStatus === 'Rejected' || exp.category === 'Driver Advance') continue;
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    if (kpis.totalOutstandingAdvances > 0) {
      map.set('Driver Advance', kpis.totalOutstandingAdvances);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        color:
          FLEET_CATEGORY_COLORS[name as keyof typeof FLEET_CATEGORY_COLORS] || '#64748B',
      }))
      .sort((a, b) => b.value - a.value);
  }, [bundle.expenses, kpis.totalOutstandingAdvances]);

  const urgentReminders = useMemo(() => {
    return computeExpiryReminders(bundle).filter(
      (r) => r.severity === 'expired' || r.severity === 'expiring-soon',
    );
  }, [bundle]);

  const cards = [
    {
      title: 'Total Vehicles',
      value: String(kpis.totalVehicles),
      sub: 'Registered fleet units',
      icon: <Truck className="h-5 w-5 text-blue-600" />,
      border: 'border-l-blue-600',
      bg: 'bg-blue-50',
    },
    {
      title: 'Active Vehicles',
      value: String(kpis.activeVehicles),
      sub: 'Ready / on site duty',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
      border: 'border-l-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      title: 'Under Maintenance',
      value: String(kpis.maintenanceVehicles),
      sub: 'In workshop / servicing',
      icon: <Wrench className="h-5 w-5 text-amber-600" />,
      border: 'border-l-amber-500',
      bg: 'bg-amber-50',
    },
    {
      title: 'Monthly Vehicle Expenses',
      value: formatINR(kpis.monthlyTotalExpenses),
      sub: 'Net spend (current month)',
      icon: <IndianRupee className="h-5 w-5 text-slate-800" />,
      border: 'border-l-slate-900',
      bg: 'bg-slate-100',
    },
    {
      title: 'Total Fuel Expenses',
      value: formatINR(kpis.monthlyFuelExpenses),
      sub: 'Current month fuel & EV',
      icon: <Fuel className="h-5 w-5 text-indigo-600" />,
      border: 'border-l-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      title: 'Driver Advances (Net)',
      value: formatINR(kpis.totalOutstandingAdvances),
      sub: `Month gross: ${formatINRCompact(kpis.monthlyGrossAdvances)}`,
      icon: <Wallet className="h-5 w-5 text-purple-600" />,
      border: 'border-l-purple-600',
      bg: 'bg-purple-50',
    },
    {
      title: 'Maintenance Expenses',
      value: formatINR(kpis.monthlyMaintenanceExpenses),
      sub: 'Maintenance, repairs & service',
      icon: <Hammer className="h-5 w-5 text-orange-600" />,
      border: 'border-l-orange-500',
      bg: 'bg-orange-50',
    },
    {
      title: 'Other Fleet Expenses',
      value: formatINR(kpis.monthlyOtherExpenses),
      sub: 'Salary, insurance, tolls, parking',
      icon: <Receipt className="h-5 w-5 text-cyan-600" />,
      border: 'border-l-cyan-600',
      bg: 'bg-cyan-50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 8 Fleet KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.title}
            className={`rounded-xl border border-slate-200 border-l-4 ${c.border} bg-white p-4 shadow-xs`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {c.title}
              </span>
              <span className={`rounded-lg p-2 ${c.bg}`}>{c.icon}</span>
            </div>
            <div className="mt-2.5 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {c.value}
            </div>
            <div className="mt-1 text-xs text-slate-500">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Upcoming Expiry & Servicing Alerts */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Upcoming Document &amp; Servicing Reminders ({urgentReminders.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenReminders}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            Manage Documents &amp; Reminders
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {urgentReminders.length === 0 ? (
          <div className="px-5 py-5 text-xs text-emerald-700 bg-emerald-50/40">
            All registered vehicles are up to date — no expired or 30-day expiring documents/services.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {urgentReminders.slice(0, 6).map((rem) => (
              <div
                key={rem.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-900">{rem.vehicleNumber}</span>
                  {rem.vehicleName && (
                    <span className="text-slate-500"> · {rem.vehicleName}</span>
                  )}
                  <span className="ml-2 text-slate-700 font-medium">{rem.reminderType}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">
                    Due: {formatDisplayDate(rem.expiryDate)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rem.severity === 'expired'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rem.daysRemaining < 0
                      ? `Expired ${Math.abs(rem.daysRemaining)}d ago`
                      : rem.daysRemaining === 0
                        ? 'Due Today'
                        : `Due in ${rem.daysRemaining}d`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4 Interactive Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">
            Vehicle-wise Expense Comparison
          </h4>
          <p className="text-xs text-slate-500 mb-4">Net expenditure across fleet vehicles</p>
          <div className="h-72 w-full">
            {vehicleComparisonData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No vehicle expenses recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart data={vehicleComparisonData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="vehicle" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip formatter={(v: number) => [formatINR(Number(v)), 'Net Spend']} />
                  <Bar dataKey="total" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">Monthly Vehicle Expenditure</h4>
          <p className="text-xs text-slate-500 mb-4">Month-by-month total fleet spending</p>
          <div className="h-72 w-full">
            {monthlyExpenditureData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No monthly expenditure data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart data={monthlyExpenditureData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip formatter={(v: number) => [formatINR(Number(v)), 'Total']} />
                  <Bar dataKey="total" fill="#0F172A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">Fuel Expenditure Trends</h4>
          <p className="text-xs text-slate-500 mb-4">Fuel &amp; EV charging spend over time</p>
          <div className="h-72 w-full">
            {fuelTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No fuel records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <AreaChart data={fuelTrendData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                  <defs>
                    <linearGradient id="fuelGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatINRCompact(Number(v))}
                    width={72}
                  />
                  <Tooltip formatter={(v: number) => [formatINR(Number(v)), 'Fuel Cost']} />
                  <Area
                    type="monotone"
                    dataKey="cost"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#fuelGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">Expense Category Breakdown</h4>
          <p className="text-xs text-slate-500 mb-4">Distribution across fleet expense categories</p>
          <div className="h-72 w-full">
            {categoryPieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No category data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <PieChart>
                  <Pie
                    data={categoryPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={92}
                    paddingAngle={2}
                  >
                    {categoryPieData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatINR(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
