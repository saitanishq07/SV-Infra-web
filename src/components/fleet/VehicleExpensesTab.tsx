import React, { useMemo, useState } from 'react';
import {
  Save,
  Upload,
  Search,
  Eye,
  Download,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { EmployeeItem, ManagementUser } from '../../types/expense';
import type {
  ApprovalStatus,
  FleetExpenseCategory,
  FleetPaymentMode,
  VehicleExpenseRecord,
  VehicleRecord,
} from '../../types/fleet';
import {
  findDuplicateVehicleExpense,
  FLEET_EXPENSE_CATEGORIES,
} from '../../utils/fleetCalculations';
import { formatDisplayDate, formatINR, getTodayISO } from '../../utils/format';
import { FleetFileModal } from './FleetFileModal';

interface VehicleExpensesTabProps {
  vehicles: VehicleRecord[];
  expenses: VehicleExpenseRecord[];
  employees: EmployeeItem[];
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const PAYMENT_MODES: FleetPaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

export const VehicleExpensesTab: React.FC<VehicleExpensesTabProps> = ({
  vehicles,
  expenses,
  employees,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';

  // Form state
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || '');
  const [category, setCategory] = useState<FleetExpenseCategory>('Vehicle Maintenance');
  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<FleetPaymentMode>('UPI');
  const [paidBy, setPaidBy] = useState(
    currentUser.fullName || employees[0]?.name || '',
  );
  const [description, setDescription] = useState('');
  const [remarks, setRemarks] = useState('');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<VehicleExpenseRecord | null>(null);

  // Filters & table state
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [previewFile, setPreviewFile] = useState<{
    filePath: string;
    fileName: string;
    fileType?: string | null;
    subtitle?: string;
  } | null>(null);
  const [editing, setEditing] = useState<VehicleExpenseRecord | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [editCategory, setEditCategory] = useState<FleetExpenseCategory>('Vehicle Maintenance');
  const [editDate, setEditDate] = useState('');
  const [editMode, setEditMode] = useState<FleetPaymentMode>('UPI');
  const [deleting, setDeleting] = useState<VehicleExpenseRecord | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) || vehicles[0];

  const executeCreate = async () => {
    if (!selectedVehicle) {
      onNotify('Please register a vehicle first.', true);
      return;
    }
    setSaving(true);
    try {
      await fleetService.createVehicleExpense(
        {
          vehicle: selectedVehicle,
          category,
          expenseDate,
          amount: Number(amount),
          paymentMode,
          paidBy,
          description,
          remarks,
          billFile,
        },
        currentUser,
      );
      setAmount('');
      setDescription('');
      setRemarks('');
      setBillFile(null);
      setDuplicateMatch(null);
      await onRefresh();
      onNotify(
        isAdmin
          ? 'Vehicle expense recorded & approved.'
          : 'Vehicle expense submitted for Admin approval.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save vehicle expense.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) {
      onNotify('Register a vehicle before submitting an expense.', true);
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onNotify('Enter a valid amount greater than ₹0.', true);
      return;
    }
    if (!description.trim()) {
      onNotify('Description is required.', true);
      return;
    }
    const dup = findDuplicateVehicleExpense(
      {
        vehicleId: selectedVehicle.id,
        expenseDate,
        category,
        amount: amt,
        description,
      },
      expenses,
    );
    if (dup) {
      setDuplicateMatch(dup);
      return;
    }
    await executeCreate();
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !isAdmin) return;
    const veh = vehicles.find((v) => v.id === editing.vehicleId) || selectedVehicle;
    if (!veh) return;
    setSaving(true);
    try {
      await fleetService.updateVehicleExpense(
        editing,
        {
          vehicle: veh,
          category: editCategory,
          expenseDate: editDate,
          amount: Number(editAmount),
          paymentMode: editMode,
          paidBy: editing.paidBy,
          description: editDesc,
          remarks: editRemarks,
        },
        currentUser,
      );
      setEditing(null);
      await onRefresh();
      onNotify('Vehicle expense updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (rec: VehicleExpenseRecord, status: ApprovalStatus) => {
    try {
      await fleetService.reviewVehicleExpense(rec, status, `${status} by ${currentUser.fullName}`, currentUser);
      await onRefresh();
      onNotify(`Expense marked as ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval update failed.', true);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((r) => {
      if (vehicleFilter !== 'ALL' && r.vehicleId !== vehicleFilter) return false;
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (approvalFilter !== 'ALL' && r.approvalStatus !== approvalFilter) return false;
      if (!q) return true;
      return [r.vehicleNumber, r.vehicleName, r.category, r.description, r.paidBy, r.remarks]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [expenses, search, vehicleFilter, categoryFilter, approvalFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      {/* Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Submit Vehicle Expense</h3>
            <p className="text-xs text-slate-500">
              Every expense is linked to a registered vehicle. Staff submissions require Admin approval.
            </p>
          </div>
        </div>

        {duplicateMatch && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
            <div className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Duplicate Vehicle Expense Detected ({duplicateMatch.vehicleNumber} ·{' '}
              {formatINR(duplicateMatch.amount)} on {formatDisplayDate(duplicateMatch.expenseDate)})
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDuplicateMatch(null)}
                className="rounded border border-slate-300 bg-white px-3 py-1 font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeCreate()}
                className="rounded bg-amber-600 px-3 py-1 font-semibold text-white cursor-pointer"
              >
                Save Anyway
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="vexp-vehicle" className="block text-xs font-semibold text-slate-700 mb-1">
              Select Vehicle *
            </label>
            <select
              id="vexp-vehicle"
              value={selectedVehicle?.id || ''}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {vehicles.length === 0 && <option value="">No vehicles registered</option>}
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} — {v.modelName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="vexp-cat" className="block text-xs font-semibold text-slate-700 mb-1">
              Expense Category *
            </label>
            <select
              id="vexp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as FleetExpenseCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {FLEET_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="vexp-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Expense Date *
            </label>
            <input
              id="vexp-date"
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="vexp-amount" className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹) *
            </label>
            <input
              id="vexp-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="vexp-mode" className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Mode *
            </label>
            <select
              id="vexp-mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as FleetPaymentMode)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="vexp-paidby" className="block text-xs font-semibold text-slate-700 mb-1">
              Paid By *
            </label>
            <input
              id="vexp-paidby"
              type="text"
              required
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              list="fleet-paidby-suggestions"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <datalist id="fleet-paidby-suggestions">
              {employees.map((emp) => (
                <option key={emp.id} value={emp.name} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="vexp-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <input
              id="vexp-desc"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Tire puncture repair / 10,000 km servicing"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Upload Bill / Payment Screenshot
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 cursor-pointer">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>{billFile ? billFile.name : 'Choose Bill / Screenshot'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="vexp-remarks" className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              id="vexp-remarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional invoice no. or notes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || vehicles.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Vehicle Expense'}
          </button>
        </div>
      </form>

      {/* Expenses Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search vehicle, description..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            value={vehicleFilter}
            onChange={(e) => {
              setVehicleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registrationNumber}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Categories</option>
            {FLEET_EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value as 'ALL' | ApprovalStatus);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Approvals</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-3.5 py-3">Date</th>
                <th className="px-3.5 py-3">Vehicle</th>
                <th className="px-3.5 py-3">Category</th>
                <th className="px-3.5 py-3">Description</th>
                <th className="px-3.5 py-3 text-right">Amount</th>
                <th className="px-3.5 py-3">Paid By / Mode</th>
                <th className="px-3.5 py-3 text-center">Approval</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No vehicle expense records found.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      {formatDisplayDate(r.expenseDate)}
                    </td>
                    <td className="px-3.5 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {r.vehicleNumber}
                    </td>
                    <td className="px-3.5 py-3">{r.category}</td>
                    <td className="px-3.5 py-3">
                      <div className="text-slate-900 font-medium">{r.description}</div>
                      {r.remarks && <div className="text-xs text-slate-400">{r.remarks}</div>}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatINR(r.amount)}
                    </td>
                    <td className="px-3.5 py-3 text-xs text-slate-600">
                      <div>{r.paidBy}</div>
                      <div>{r.paymentMode}</div>
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.approvalStatus === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.approvalStatus === 'Rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.approvalStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap space-x-1">
                      {r.billFilePath && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFile({
                                filePath: r.billFilePath!,
                                fileName: r.billFileName || 'bill',
                                fileType: r.billFileType,
                                subtitle: `${r.vehicleNumber} · ${formatINR(r.amount)}`,
                              })
                            }
                            title="View Bill"
                            className="inline-flex rounded p-1 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void fleetService.downloadFile(
                                r.billFilePath!,
                                r.billFileName || `bill_${r.expenseDate}`,
                              )
                            }
                            title="Download Bill"
                            className="inline-flex rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {isAdmin && r.approvalStatus === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleReview(r, 'Approved')}
                            title="Approve"
                            className="inline-flex rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReview(r, 'Rejected')}
                            title="Reject"
                            className="inline-flex rounded p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(r);
                              setEditCategory(r.category);
                              setEditDate(r.expenseDate);
                              setEditAmount(String(r.amount));
                              setEditMode(r.paymentMode);
                              setEditDesc(r.description);
                              setEditRemarks(r.remarks);
                            }}
                            title="Edit"
                            className="inline-flex rounded p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(r)}
                            title="Delete"
                            className="inline-flex rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {safePage} of {totalPages} ({filtered.length} records)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditSave}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Edit Expense ({editing.vehicleNumber})
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as FleetExpenseCategory)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  {FLEET_EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mode</label>
                <select
                  value={editMode}
                  onChange={(e) => setEditMode(e.target.value as FleetPaymentMode)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Remarks</label>
                <input
                  type="text"
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Update Expense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Delete Vehicle Expense?</h3>
            <p className="text-xs text-slate-600">
              Delete <strong>{deleting.description}</strong> ({formatINR(deleting.amount)}) for{' '}
              <strong>{deleting.vehicleNumber}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await fleetService.deleteVehicleExpense(deleting, currentUser);
                    await onRefresh();
                    onNotify('Vehicle expense deleted.');
                    setDeleting(null);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Delete failed.', true);
                  }
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <FleetFileModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
};
