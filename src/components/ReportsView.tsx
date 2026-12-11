import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Receipt,
  CheckCircle2,
  Clock,
  IndianRupee,
  Hash,
  Eye,
  Download,
} from 'lucide-react';
import { portalService } from '../services/expenseService';
import type {
  BreakdownItem,
  CategoryItem,
  ExpenseRecord,
  ReportRangeKey,
} from '../types/expense';
import { buildReportSummary } from '../utils/calculations';
import { downloadExpenseExcel } from '../utils/exportExcel';
import { downloadExpensePdf } from '../utils/exportPdf';
import { formatDisplayDate, formatINR, getTodayISO, shiftISODate } from '../utils/format';
import { BillPreviewModal } from './BillPreviewModal';

interface ReportsViewProps {
  expenses: ExpenseRecord[];
  categories: CategoryItem[];
}

const REPORT_TABS: Array<{ id: ReportRangeKey; label: string }> = [
  { id: 'today', label: 'Today Report' },
  { id: '7d', label: 'Last 7 Days Report' },
  { id: '15d', label: 'Last 15 Days Report' },
  { id: '30d', label: 'Last 30 Days Report' },
  { id: 'custom', label: 'Custom Date Report' },
];

const BreakdownCard: React.FC<{
  title: string;
  columnLabel: string;
  items: BreakdownItem[];
}> = ({ title, columnLabel, items }) => (
  <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
    </div>
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100 text-xs">
        <thead className="bg-white text-slate-500 font-semibold">
          <tr>
            <th className="px-4 py-2.5 text-left">{columnLabel}</th>
            <th className="px-3 py-2.5 text-right">Txns</th>
            <th className="px-3 py-2.5 text-right">Amount</th>
            <th className="px-4 py-2.5 text-right">Share</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                No records in this period.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.label} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-800">
                  <span className="inline-flex items-center gap-2">
                    {item.color && (
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                    )}
                    {item.label}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right text-slate-600 tabular-nums">
                  {item.count}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                  {formatINR(item.total)}
                </td>
                <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">
                  {item.percentage.toFixed(1)}%
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

export const ReportsView: React.FC<ReportsViewProps> = ({
  expenses,
  categories,
}) => {
  const today = getTodayISO();
  const [activeRange, setActiveRange] = useState<ReportRangeKey>('today');
  const [customFrom, setCustomFrom] = useState(shiftISODate(today, -29));
  const [customTo, setCustomTo] = useState(today);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [billFilterTab, setBillFilterTab] = useState<'all' | 'received' | 'pending'>('all');
  const [previewRecord, setPreviewRecord] = useState<ExpenseRecord | null>(null);

  const summary = useMemo(
    () => buildReportSummary(expenses, activeRange, categories, customFrom, customTo),
    [expenses, activeRange, categories, customFrom, customTo],
  );

  const visibleRecords = useMemo(() => {
    if (billFilterTab === 'received') return summary.records.filter((r) => r.billReceived);
    if (billFilterTab === 'pending') return summary.records.filter((r) => !r.billReceived);
    return summary.records;
  }, [summary.records, billFilterTab]);

  const handleExcelDownload = async () => {
    setExportingExcel(true);
    try {
      await downloadExpenseExcel(summary);
    } finally {
      setExportingExcel(false);
    }
  };

  const handlePdfDownload = () => {
    downloadExpensePdf(summary);
  };

  return (
    <div className="space-y-6">
      {/* Report Selector Tabs & Export Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{summary.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Period: <span className="font-medium text-slate-700">{formatDisplayDate(summary.fromDate)}</span> to{' '}
              <span className="font-medium text-slate-700">{formatDisplayDate(summary.toDate)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={handleExcelDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exportingExcel ? 'Generating Excel...' : 'Download Excel (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={handlePdfDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 transition cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              Export PDF (.pdf)
            </button>
          </div>
        </div>

        {/* Report Type Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveRange(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                activeRange === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Custom Date Controls */}
        {activeRange === 'custom' && (
          <div className="flex flex-wrap items-end gap-4 rounded-lg bg-slate-50 border border-slate-200 p-3.5">
            <div>
              <label htmlFor="rep-from" className="block text-xs font-semibold text-slate-700 mb-1">
                From Date
              </label>
              <input
                id="rep-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rep-to" className="block text-xs font-semibold text-slate-700 mb-1">
                To Date
              </label>
              <input
                id="rep-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Report KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Total Expenses</span>
            <IndianRupee className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(summary.totalExpenses)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Transactions</span>
            <Hash className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalTransactions}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 uppercase">
            <span>Received Bills</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-emerald-700 tabular-nums">
            {summary.receivedBillsCount} · {formatINR(summary.receivedBillsTotal)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 uppercase">
            <span>Pending Bills</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-amber-700 tabular-nums">
            {summary.pendingBillsCount} · {formatINR(summary.pendingBillsTotal)}
          </div>
        </div>
      </div>

      {/* Breakdowns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <BreakdownCard
          title="Category-wise Breakdown"
          columnLabel="Category"
          items={summary.categoryBreakdown}
        />
        <BreakdownCard
          title="Site-wise Breakdown"
          columnLabel="Site Name"
          items={summary.siteBreakdown}
        />
        <BreakdownCard
          title="Paid By Breakdown"
          columnLabel="Employee"
          items={summary.paidByBreakdown}
        />
      </div>

      {/* Itemized Records in Report */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Report Expense Details ({visibleRecords.length})
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${summary.totalTransactions})` },
                { id: 'received', label: `Received Bills (${summary.receivedBillsCount})` },
                { id: 'pending', label: `Pending Bills (${summary.pendingBillsCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBillFilterTab(t.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  billFilterTab === t.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-slate-700 font-semibold">
              <tr>
                <th className="px-3.5 py-2.5 text-left">Date</th>
                <th className="px-3.5 py-2.5 text-left">Site Name</th>
                <th className="px-3.5 py-2.5 text-left">Category</th>
                <th className="px-3.5 py-2.5 text-left">Description</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5 text-left">Paid By</th>
                <th className="px-3.5 py-2.5 text-left">Paid To</th>
                <th className="px-3.5 py-2.5 text-left">Mode</th>
                <th className="px-3.5 py-2.5 text-center">Bill Status</th>
                <th className="px-3.5 py-2.5 text-right">Bill File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No expenses match this report view.
                  </td>
                </tr>
              ) : (
                visibleRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {formatDisplayDate(rec.expenseDate)}
                    </td>
                    <td className="px-3.5 py-2.5">{rec.siteName}</td>
                    <td className="px-3.5 py-2.5">{rec.categoryName}</td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">
                      {rec.description}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums">
                      {formatINR(rec.amount)}
                    </td>
                    <td className="px-3.5 py-2.5">{rec.paidByName}</td>
                    <td className="px-3.5 py-2.5">{rec.paidTo}</td>
                    <td className="px-3.5 py-2.5">{rec.paymentModeName}</td>
                    <td className="px-3.5 py-2.5 text-center">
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
                    <td className="px-3.5 py-2.5 text-right">
                      {rec.billFilePath ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(rec)}
                            title="View Bill"
                            className="rounded p-1 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => portalService.downloadBill(rec)}
                            title="Download Bill"
                            className="rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BillPreviewModal record={previewRecord} onClose={() => setPreviewRecord(null)} />
    </div>
  );
};
