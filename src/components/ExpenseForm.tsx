import React, { useEffect, useRef, useState } from 'react';
import {
  Save,
  Upload,
  FileCheck2,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  ExpenseFormInput,
  ExpenseRecord,
  SettingsBundle,
} from '../types/expense';
import { formatFileSize, formatINR, getTodayISO } from '../utils/format';
import {
  ALLOWED_BILL_MIME_TYPES,
  findDuplicateExpense,
  validateExpenseInput,
} from '../utils/validation';

interface ExpenseFormProps {
  settings: SettingsBundle;
  existingExpenses: ExpenseRecord[];
  initialRecord?: ExpenseRecord | null;
  onSubmit: (input: ExpenseFormInput) => Promise<void>;
  onCancel?: () => void;
  onNavigateSettings?: () => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  settings,
  existingExpenses,
  initialRecord,
  onSubmit,
  onCancel,
  onNavigateSettings,
}) => {
  const isEditing = Boolean(initialRecord);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSites = settings.sites.filter((s) => s.isActive);
  const activeEmployees = settings.employees.filter((e) => e.isActive);
  const activeCategories = settings.categories.filter((c) => c.isActive);
  const activePaymentModes = settings.paymentModes.filter((p) => p.isActive);

  const [expenseDate, setExpenseDate] = useState(
    initialRecord?.expenseDate || getTodayISO(),
  );
  const [siteId, setSiteId] = useState(initialRecord?.siteId || '');
  const [siteName, setSiteName] = useState(
    initialRecord?.siteName || activeSites[0]?.name || '',
  );
  const [categoryId, setCategoryId] = useState(initialRecord?.categoryId || '');
  const [categoryName, setCategoryName] = useState(
    initialRecord?.categoryName || activeCategories[0]?.name || '',
  );
  const [description, setDescription] = useState(initialRecord?.description || '');
  const [amount, setAmount] = useState(
    initialRecord ? String(initialRecord.amount) : '',
  );
  const [paidById, setPaidById] = useState(initialRecord?.paidById || '');
  const [paidByName, setPaidByName] = useState(
    initialRecord?.paidByName || activeEmployees[0]?.name || '',
  );
  const [paidTo, setPaidTo] = useState(initialRecord?.paidTo || '');
  const [paymentModeId, setPaymentModeId] = useState(
    initialRecord?.paymentModeId || '',
  );
  const [paymentModeName, setPaymentModeName] = useState(
    initialRecord?.paymentModeName || activePaymentModes[0]?.name || '',
  );
  const [billReceived, setBillReceived] = useState<boolean>(
    initialRecord?.billReceived ?? false,
  );
  const [remarks, setRemarks] = useState(initialRecord?.remarks || '');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [removeExistingBill, setRemoveExistingBill] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [duplicateCandidate, setDuplicateCandidate] = useState<ExpenseRecord | null>(
    null,
  );

  // Sync defaults when settings finish loading on fresh form
  useEffect(() => {
    if (isEditing) return;
    if (!siteName && activeSites.length > 0) {
      setSiteId(activeSites[0].id);
      setSiteName(activeSites[0].name);
    }
    if (!categoryName && activeCategories.length > 0) {
      setCategoryId(activeCategories[0].id);
      setCategoryName(activeCategories[0].name);
    }
    if (!paidByName && activeEmployees.length > 0) {
      setPaidById(activeEmployees[0].id);
      setPaidByName(activeEmployees[0].name);
    }
    if (!paymentModeName && activePaymentModes.length > 0) {
      setPaymentModeId(activePaymentModes[0].id);
      setPaymentModeName(activePaymentModes[0].name);
    }
  }, [
    isEditing,
    activeSites,
    activeCategories,
    activeEmployees,
    activePaymentModes,
    siteName,
    categoryName,
    paidByName,
    paymentModeName,
  ]);

  const buildPayload = (): ExpenseFormInput => ({
    expenseDate,
    siteId,
    siteName,
    categoryId,
    categoryName,
    description,
    amount: Number(amount),
    paidById,
    paidByName,
    paidTo,
    paymentModeId,
    paymentModeName,
    billReceived,
    remarks,
    billFile,
    removeExistingBill,
  });

  const executeSave = async (payload: ExpenseFormInput) => {
    setSaving(true);
    setSubmitError('');
    setSuccessMsg('');
    try {
      await onSubmit(payload);
      if (!isEditing) {
        setDescription('');
        setAmount('');
        setPaidTo('');
        setRemarks('');
        setBillReceived(false);
        setBillFile(null);
        setRemoveExistingBill(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setSuccessMsg('Expense saved successfully.');
        setTimeout(() => setSuccessMsg(''), 3500);
      }
      setDuplicateCandidate(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMsg('');

    const payload = buildPayload();
    const validation = validateExpenseInput(payload);
    setErrors(validation.errors);
    if (!validation.valid) return;

    const dup = findDuplicateExpense(payload, existingExpenses, initialRecord?.id);
    if (dup) {
      setDuplicateCandidate(dup);
      return;
    }

    await executeSave(payload);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    setBillFile(file);
    setRemoveExistingBill(false);
    setBillReceived(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.billFile;
      return next;
    });
  };

  const needsMasterData = activeSites.length === 0 || activeEmployees.length === 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isEditing ? 'Edit Expense Record' : 'Add New Expense'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enter daily site or office expenditure details in Indian Rupees (₹).
          </p>
        </div>
        {needsMasterData && onNavigateSettings && (
          <button
            type="button"
            onClick={onNavigateSettings}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer"
          >
            Add Sites / Employees in Settings →
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-5" noValidate>
        {submitError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {duplicateCandidate && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Possible Duplicate Expense Detected</div>
                <p className="mt-0.5 text-xs text-amber-800">
                  A matching entry already exists for <strong>{duplicateCandidate.expenseDate}</strong> at{' '}
                  <strong>{duplicateCandidate.siteName}</strong> ({duplicateCandidate.categoryName}) —{' '}
                  <strong>{formatINR(duplicateCandidate.amount)}</strong> paid to{' '}
                  <strong>{duplicateCandidate.paidTo}</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDuplicateCandidate(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel &amp; Review
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => executeSave(buildPayload())}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                Save Anyway (Not a Duplicate)
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Date */}
          <div>
            <label htmlFor="exp-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Date *
            </label>
            <input
              id="exp-date"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {errors.expenseDate && (
              <p className="mt-1 text-xs text-red-600">{errors.expenseDate}</p>
            )}
          </div>

          {/* 2. Site Name */}
          <div>
            <label htmlFor="exp-site" className="block text-xs font-semibold text-slate-700 mb-1">
              Site Name *
            </label>
            <select
              id="exp-site"
              value={siteName}
              onChange={(e) => {
                const chosen = activeSites.find((s) => s.name === e.target.value);
                setSiteName(e.target.value);
                setSiteId(chosen?.id || '');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {activeSites.length === 0 && <option value="">No sites configured</option>}
              {isEditing && siteName && !activeSites.some((s) => s.name === siteName) && (
                <option value={siteName}>{siteName} (Archived)</option>
              )}
              {activeSites.map((site) => (
                <option key={site.id} value={site.name}>
                  {site.name}
                </option>
              ))}
            </select>
            {errors.siteName && <p className="mt-1 text-xs text-red-600">{errors.siteName}</p>}
          </div>

          {/* 3. Expense Category */}
          <div>
            <label htmlFor="exp-category" className="block text-xs font-semibold text-slate-700 mb-1">
              Expense Category *
            </label>
            <select
              id="exp-category"
              value={categoryName}
              onChange={(e) => {
                const chosen = activeCategories.find((c) => c.name === e.target.value);
                setCategoryName(e.target.value);
                setCategoryId(chosen?.id || '');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {isEditing &&
                categoryName &&
                !activeCategories.some((c) => c.name === categoryName) && (
                  <option value={categoryName}>{categoryName}</option>
                )}
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.categoryName && (
              <p className="mt-1 text-xs text-red-600">{errors.categoryName}</p>
            )}
          </div>

          {/* 5. Amount (₹) */}
          <div>
            <label htmlFor="exp-amount" className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹) *
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                ₹
              </span>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 pl-7 pr-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
          </div>

          {/* 4. Description */}
          <div className="sm:col-span-2">
            <label htmlFor="exp-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Diesel for excavator / 40 cement bags"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description}</p>
            )}
          </div>

          {/* 6. Paid By */}
          <div>
            <label htmlFor="exp-paidby" className="block text-xs font-semibold text-slate-700 mb-1">
              Paid By *
            </label>
            <select
              id="exp-paidby"
              value={paidByName}
              onChange={(e) => {
                const chosen = activeEmployees.find((emp) => emp.name === e.target.value);
                setPaidByName(e.target.value);
                setPaidById(chosen?.id || '');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {activeEmployees.length === 0 && (
                <option value="">No employees configured</option>
              )}
              {isEditing &&
                paidByName &&
                !activeEmployees.some((emp) => emp.name === paidByName) && (
                  <option value={paidByName}>{paidByName} (Archived)</option>
                )}
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.name}>
                  {emp.name}
                </option>
              ))}
            </select>
            {errors.paidByName && (
              <p className="mt-1 text-xs text-red-600">{errors.paidByName}</p>
            )}
          </div>

          {/* 7. Paid To */}
          <div>
            <label htmlFor="exp-paidto" className="block text-xs font-semibold text-slate-700 mb-1">
              Paid To *
            </label>
            <input
              id="exp-paidto"
              type="text"
              value={paidTo}
              onChange={(e) => setPaidTo(e.target.value)}
              placeholder="Vendor / Supplier / Person name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {errors.paidTo && <p className="mt-1 text-xs text-red-600">{errors.paidTo}</p>}
          </div>

          {/* 8. Payment Mode */}
          <div>
            <label htmlFor="exp-mode" className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Mode *
            </label>
            <select
              id="exp-mode"
              value={paymentModeName}
              onChange={(e) => {
                const chosen = activePaymentModes.find((m) => m.name === e.target.value);
                setPaymentModeName(e.target.value);
                setPaymentModeId(chosen?.id || '');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {isEditing &&
                paymentModeName &&
                !activePaymentModes.some((m) => m.name === paymentModeName) && (
                  <option value={paymentModeName}>{paymentModeName}</option>
                )}
              {activePaymentModes.map((mode) => (
                <option key={mode.id} value={mode.name}>
                  {mode.name}
                </option>
              ))}
            </select>
            {errors.paymentModeName && (
              <p className="mt-1 text-xs text-red-600">{errors.paymentModeName}</p>
            )}
          </div>

          {/* 9. Bill Received (Yes / No) */}
          <div>
            <label htmlFor="exp-bill-received" className="block text-xs font-semibold text-slate-700 mb-1">
              Bill Received *
            </label>
            <select
              id="exp-bill-received"
              value={billReceived ? 'yes' : 'no'}
              onChange={(e) => setBillReceived(e.target.value === 'yes')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="yes">Yes — Bill Received</option>
              <option value="no">No — Bill Pending</option>
            </select>
          </div>

          {/* 10. Upload Bill / Receipt */}
          <div className="sm:col-span-2">
            <label htmlFor="exp-bill-file" className="block text-xs font-semibold text-slate-700 mb-1">
              Upload Bill / Receipt (JPG, PNG, WEBP, PDF · Max 10 MB)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="exp-bill-file"
                className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50 transition cursor-pointer"
              >
                <Upload className="h-4 w-4 text-blue-600" />
                <span>{billFile ? 'Change File' : 'Choose Bill / Receipt'}</span>
              </label>
              <input
                ref={fileInputRef}
                id="exp-bill-file"
                type="file"
                accept={ALLOWED_BILL_MIME_TYPES.join(',')}
                onChange={handleFileChange}
                className="sr-only"
              />

              {billFile && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs text-blue-800">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span className="max-w-[200px] truncate">{billFile.name}</span>
                  <span className="text-blue-600">({formatFileSize(billFile.size)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBillFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="ml-1 text-blue-600 hover:text-blue-900"
                    aria-label="Clear selected file"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}

              {!billFile && initialRecord?.billFileName && !removeExistingBill && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs text-emerald-800">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span className="max-w-[200px] truncate">{initialRecord.billFileName}</span>
                  <button
                    type="button"
                    onClick={() => setRemoveExistingBill(true)}
                    className="ml-1 text-emerald-700 hover:text-red-600"
                    title="Remove existing attachment"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
            {errors.billFile && <p className="mt-1 text-xs text-red-600">{errors.billFile}</p>}
          </div>

          {/* 11. Remarks */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="exp-remarks" className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks (Optional)
            </label>
            <input
              id="exp-remarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Any voucher number, invoice reference, or notes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : isEditing ? 'UPDATE EXPENSE' : 'SAVE EXPENSE'}
          </button>
        </div>
      </form>
    </div>
  );
};
