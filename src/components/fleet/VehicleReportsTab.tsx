import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Truck, Calendar } from 'lucide-react';
import type { FleetBundle, FleetExpenseCategory } from '../../types/fleet';
import {
  buildFleetReportSummary,
  buildVehicleWiseSummary,
  FLEET_EXPENSE_CATEGORIES,
  getCurrentMonthRange,
  getMonthRange,
} from '../../utils/fleetCalculations';
import { downloadFleetExcel } from '../../utils/fleetExport';
import { downloadFleetPdf } from '../../utils/fleetExport';
import { formatDisplayDate, formatINR } from '../../utils/format';

interface VehicleReportsTabProps {
  bundle: FleetBundle;
}

export const VehicleReportsTab: React.FC<VehicleReportsTabProps> = ({ bundle }) => {
  const currentMonth = getCurrentMonthRange();
  const [reportMode, setReportMode] = useState<'monthly' | 'custom'>('monthly');
  const [monthKey, setMonthKey] = useState(currentMonth.monthKey);
  const [customFrom, setCustomFrom] = useState(currentMonth.fromDate);
  const [customTo, setCustomTo] = useState(currentMonth.toDate);

  // Vehicle-wise filters
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FleetExpenseCategory>('ALL');
  const [driverFilter, setDriverFilter] = useState('ALL');
  const [exportingExcel, setExportingExcel] = useState(false);

  const { fromDate, toDate, title } = useMemo(() => {
    if (reportMode === 'monthly') {
      const range = getMonthRange(monthKey);
      return {
        fromDate: range.fromDate,
        toDate: range.toDate,
        title: `Monthly Fleet Expense Report (${monthKey})`,
      };
    }
    return {
      fromDate: customFrom,
      toDate: customTo,
      title: 'Custom Date-Range Fleet Expense Report',
    };
  }, [reportMode, monthKey, customFrom, customTo]);

  const reportSummary = useMemo(
    () => buildFleetReportSummary(bundle, fromDate, toDate, title),
    [bundle, fromDate, toDate, title],
  );

  const vehicleWiseRows = useMemo(
    () =>
      buildVehicleWiseSummary({
        vehicles: bundle.vehicles,
        expenses: bundle.expenses,
        fuelRecords: bundle.fuelRecords,
        advances: bundle.advances,
        fromDate,
        toDate,
        vehicleId: vehicleFilter,
        category: categoryFilter,
        driverId: driverFilter,
      }),
    [bundle, fromDate, toDate, vehicleFilter, categoryFilter, driverFilter],
  );

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await downloadFleetExcel(reportSummary);
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Report Controls & Exports */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{reportSummary.title}</h3>
            <p className="text-xs text-slate-500">
              Period: <strong>{formatDisplayDate(fromDate)}</strong> to{' '}
              <strong>{formatDisplayDate(toDate)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => void handleExportExcel()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exportingExcel ? 'Generating...' : 'Download Excel (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={() => downloadFleetPdf(reportSummary)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              Export PDF (.pdf)
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 border-t border-slate-100 pt-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Report Period
            </label>
            <div className="flex rounded-lg border border-slate-300 overflow-hidden">
              <button
                type="button"
                onClick={() => setReportMode('monthly')}
                className={`flex-1 py-1.5 text-xs font-medium cursor-pointer ${
                  reportMode === 'monthly' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setReportMode('custom')}
                className={`flex-1 py-1.5 text-xs font-medium cursor-pointer ${
                  reportMode === 'custom' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {reportMode === 'monthly' ? (
            <div>
              <label htmlFor="rep-month" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Select Month
              </label>
              <input
                id="rep-month"
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Vehicle</label>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Vehicles</option>
              {bundle.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | FleetExpenseCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Categories</option>
              {FLEET_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Driver</label>
            <select
              value={driverFilter}
              onChange={(e) => setDriverFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Drivers</option>
              {bundle.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Net Fleet Expenses</div>
          <div className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
            {formatINR(reportSummary.totalVehicleExpenses)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Fuel Consumption</div>
          <div className="mt-1.5 text-xl font-bold text-blue-700 tabular-nums">
            {reportSummary.totalFuelLitres.toFixed(1)} L / {reportSummary.totalElectricKwh.toFixed(1)} kWh
          </div>
          <div className="text-xs text-slate-500">
            Avg: {reportSummary.overallAverageMileage} km/unit
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Maintenance Spend</div>
          <div className="mt-1.5 text-xl font-bold text-orange-700 tabular-nums">
            {formatINR(reportSummary.totalMaintenanceExpenses)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Advances (Given / Adj)</div>
          <div className="mt-1.5 text-base font-bold text-purple-700 tabular-nums">
            {formatINR(reportSummary.totalGrossAdvances)} / {formatINR(reportSummary.totalAdjustedAdvances)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Outstanding Advances</div>
          <div className="mt-1.5 text-xl font-bold text-amber-700 tabular-nums">
            {formatINR(reportSummary.totalOutstandingAdvances)}
          </div>
        </div>
      </div>

      {/* Vehicle-Wise Detailed Expense Breakdown Cards */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-blue-600" />
          <h4 className="text-sm font-semibold text-slate-900">
            Vehicle-Wise Expense Breakdown ({vehicleWiseRows.length})
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {vehicleWiseRows.map((vs) => (
            <div
              key={vs.vehicleId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="font-bold text-slate-900">{vs.vehicleNumber}</div>
                  <div className="text-xs text-slate-500">
                    {vs.vehicleName} · Driver: {vs.driverName}
                  </div>
                </div>
                <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 tabular-nums">
                  {formatINR(vs.totalExpenditure)}
                </span>
              </div>

              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Fuel Expenses</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.fuelExpenses)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">
                    Driver Advances (Net Unadjusted)
                    {vs.adjustedAdvances > 0 && (
                      <span className="text-emerald-600"> · Adj {formatINR(vs.adjustedAdvances)}</span>
                    )}
                  </dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.netDriverAdvances)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Driver Salary</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.driverSalary)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Maintenance / Repairs / Service</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.maintenanceExpenses)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Tolls &amp; Parking</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.tollsAndParking)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Insurance &amp; Other Expenses</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(vs.insuranceExpenses + vs.otherExpenses)}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Distance: {vs.distanceTravelled} km · Mileage: {vs.averageMileage || '—'}
                </span>
                <span className="font-bold text-blue-700 tabular-nums">
                  Total: {formatINR(vs.totalExpenditure)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category Breakdown Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-blue-600" />
          <h4 className="text-sm font-semibold text-slate-900">
            Period Category-wise Summary
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-xs sm:text-sm">
            <thead className="bg-white text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-2.5 text-left">Category</th>
                <th className="px-4 py-2.5 text-right">Transactions</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportSummary.categoryBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                    No expenses recorded for this period.
                  </td>
                </tr>
              ) : (
                reportSummary.categoryBreakdown.map((c) => (
                  <tr key={c.category}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.category}</td>
                    <td className="px-4 py-2.5 text-right">{c.count}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      {formatINR(c.total)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">
                      {c.percentage.toFixed(1)}%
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
