import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  Download,
  Pencil,
  Trash2,
  FilterX,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
} from 'lucide-react';
import { portalService } from '../services/expenseService';
import type {
  ExpenseFormInput,
  ExpenseRecord,
  SettingsBundle,
} from '../types/expense';
import { formatDisplayDate, formatINR } from '../utils/format';
import { sumExpenseAmounts } from '../utils/calculations';
import { BillPreviewModal } from './BillPreviewModal';
import { ExpenseForm } from './ExpenseForm';

interface ExpenseRecordsTableProps {
  expenses: ExpenseRecord[];
  settings: SettingsBundle;
  onUpdateExpense: (
    id: string,
    input: ExpenseFormInput,
    existing: ExpenseRecord,
  ) => Promise<void>;
  onDeleteExpense: (record: ExpenseRecord) => Promise<void>;
  title?: string;
}

type SortField = 'date' | 'amount';
type SortDir = 'asc' | 'desc';

export const ExpenseRecordsTable: React.FC<ExpenseRecordsTableProps> = ({
  expenses,
  settings,
  onUpdateExpense,
  onDeleteExpense,
  title = 'Expense Records',
}) => {
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [billFilter, setBillFilter] = useState<'ALL' | 'RECEIVED' | 'PENDING'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [previewRecord, setPreviewRecord] = useState<ExpenseRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<ExpenseRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<ExpenseRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const uniqueSites = useMemo(() => {
    const set = new Set<string>();
    settings.sites.forEach((s) => set.add(s.name));
    expenses.forEach((e) => set.add(e.siteName));
    return Array.from(set).sort();
  }, [settings.sites, expenses]);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    settings.categories.forEach((c) => set.add(c.name));
    expenses.forEach((e) => set.add(e.categoryName));
    return Array.from(set).sort();
  }, [settings.categories, expenses]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = expenses.filter((rec) => {
      if (siteFilter !== 'ALL' && rec.siteName !== siteFilter) return false;
      if (categoryFilter !== 'ALL' && rec.categoryName !== categoryFilter) return false;
      if (billFilter === 'RECEIVED' && !rec.billReceived) return false;
      if (billFilter === 'PENDING' && rec.billReceived) return false;
      if (dateFrom && rec.expenseDate < dateFrom) return false;
      if (dateTo && rec.expenseDate > dateTo) return false;

      if (q) {
        const hay = [
          rec.siteName,
          rec.categoryName,
          rec.description,
          rec.paidByName,
          rec.paidTo,
          rec.paymentModeName,
          rec.remarks,
          String(rec.amount),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortField === 'date') {
        const cmp = a.expenseDate.localeCompare(b.expenseDate);
        if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
        return sortDir === 'asc'
          ? a.createdAt.localeCompare(b.createdAt)
          : b.createdAt.localeCompare(a.createdAt);
      }
      const amtCmp = Number(a.amount) - Number(b.amount);
      return sortDir === 'asc' ? amtCmp : -amtCmp;
    });
  }, [
    expenses,
    search,
    siteFilter,
    categoryFilter,
    billFilter,
    dateFrom,
    dateTo,
    sortField,
    sortDir,
  ]);

  const filteredTotal = useMemo(
    () => sumExpenseAmounts(filteredAndSorted),
    [filteredAndSorted],
  );

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setSiteFilter('ALL');
    setCategoryFilter('ALL');
    setBillFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(search) ||
    siteFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    billFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
    );
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecord) return;
    setDeletingBusy(true);
    try {
      await onDeleteExpense(deletingRecord);
      setDeletingRecord(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Header & Summary */}
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Showing <span className="font-semibold text-slate-700">{filteredAndSorted.length}</span>{' '}
            record(s) · Total:{' '}
            <span className="font-semibold text-blue-700 tabular-nums">
              {formatINR(filteredTotal)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="border-b border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            aria-label="Search expenses"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search description, vendor, site, paid by..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <select
          aria-label="Filter by site"
          value={siteFilter}
          onChange={(e) => {
            setSiteFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Sites</option>
          {uniqueSites.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {uniqueCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Filter from date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-blue-600 focus:outline-none"
            title="From Date"
          />
          <span className="text-xs text-slate-400">–</span>
          <input
            type="date"
            aria-label="Filter to date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-blue-600 focus:outline-none"
            title="To Date"
          />
        </div>

        <select
          aria-label="Filter by bill status"
          value={billFilter}
          onChange={(e) => {
            setBillFilter(e.target.value as 'ALL' | 'RECEIVED' | 'PENDING');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Bill Status</option>
          <option value="RECEIVED">Bill Received</option>
          <option value="PENDING">Bill Pending</option>
        </select>
      </div>

      {/* Excel-style Data Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                <button
                  type="button"
                  onClick={() => toggleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-blue-700 cursor-pointer"
                >
                  Date {renderSortIcon('date')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                Site Name
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                Category
              </th>
              <th className="min-w-[180px] px-3.5 py-3 text-left font-semibold">
                Description
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-right font-semibold">
                <button
                  type="button"
                  onClick={() => toggleSort('amount')}
                  className="inline-flex items-center gap-1 hover:text-blue-700 cursor-pointer"
                >
                  Amount {renderSortIcon('amount')}
                </button>
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                Paid By
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                Paid To
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-left font-semibold">
                Payment Mode
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-center font-semibold">
                Bill Status
              </th>
              <th className="whitespace-nowrap px-3.5 py-3 text-right font-semibold">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 bg-white">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                  No expense records match the selected filters.
                </td>
              </tr>
            ) : (
              paginatedRows.map((rec) => (
                <tr key={rec.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="whitespace-nowrap px-3.5 py-3 font-medium text-slate-800">
                    {formatDisplayDate(rec.expenseDate)}
                  </td>
                  <td className="px-3.5 py-3 text-slate-700">{rec.siteName}</td>
                  <td className="whitespace-nowrap px-3.5 py-3">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {rec.categoryName}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 text-slate-700">
                    <div className="font-medium text-slate-900">{rec.description}</div>
                    {rec.remarks && (
                      <div className="text-xs text-slate-400 truncate max-w-[240px]">
                        {rec.remarks}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                    {formatINR(rec.amount)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">
                    {rec.paidByName}
                  </td>
                  <td className="px-3.5 py-3 text-slate-700">{rec.paidTo}</td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                    {rec.paymentModeName}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-center">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        rec.billReceived
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.billReceived ? 'Received' : 'Pending'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {rec.billFilePath && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(rec)}
                            title="View Bill"
                            aria-label={`View bill for ${rec.description}`}
                            className="rounded-md p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => portalService.downloadBill(rec)}
                            title="Download Bill"
                            aria-label={`Download bill for ${rec.description}`}
                            className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingRecord(rec)}
                        title="Edit Expense"
                        aria-label={`Edit ${rec.description}`}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingRecord(rec)}
                        title="Delete Expense"
                        aria-label={`Delete ${rec.description}`}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {filteredAndSorted.length > 0 && (
            <tfoot className="bg-blue-50/70 border-t-2 border-blue-200">
              <tr>
                <td colSpan={4} className="px-3.5 py-2.5 text-xs font-bold text-slate-800">
                  FILTERED TOTAL ({filteredAndSorted.length} records)
                </td>
                <td className="px-3.5 py-2.5 text-right text-sm font-bold text-blue-800 tabular-nums whitespace-nowrap">
                  {formatINR(filteredTotal)}
                </td>
                <td colSpan={5} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>
            Page {safePage} of {totalPages}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bill Preview Modal */}
      <BillPreviewModal record={previewRecord} onClose={() => setPreviewRecord(null)} />

      {/* Edit Expense Modal */}
      {editingRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Expense Modal"
        >
          <div className="w-full max-w-4xl my-8 relative">
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              aria-label="Close edit modal"
              className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <ExpenseForm
              settings={settings}
              existingExpenses={expenses}
              initialRecord={editingRecord}
              onCancel={() => setEditingRecord(null)}
              onSubmit={async (input) => {
                await onUpdateExpense(editingRecord.id, input, editingRecord);
                setEditingRecord(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Expense Confirmation"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-100 p-2 text-red-600 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Delete Expense Record?
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Are you sure you want to delete{' '}
                  <strong>{deletingRecord.description}</strong> (
                  {formatINR(deletingRecord.amount)}) on{' '}
                  {formatDisplayDate(deletingRecord.expenseDate)}? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingBusy ? 'Deleting...' : 'Delete Expense'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
