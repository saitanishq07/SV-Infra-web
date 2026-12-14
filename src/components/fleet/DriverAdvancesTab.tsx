import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Save,
  Upload,
  Eye,
  Download,
  CheckCircle2,
  Trash2,
  X,
  Info,
} from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { ManagementUser } from '../../types/expense';
import type {
  DriverAdvanceRecord,
  DriverRecord,
  FleetPaymentMode,
  VehicleExpenseRecord,
  VehicleRecord,
} from '../../types/fleet';
import { formatDisplayDate, formatINR, getTodayISO } from '../../utils/format';
import { FleetFileModal } from './FleetFileModal';

interface DriverAdvancesTabProps {
  drivers: DriverRecord[];
  vehicles: VehicleRecord[];
  advances: DriverAdvanceRecord[];
  expenses: VehicleExpenseRecord[];
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const MODES: FleetPaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

export const DriverAdvancesTab: React.FC<DriverAdvancesTabProps> = ({
  drivers,
  vehicles,
  advances,
  expenses,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [driverId, setDriverId] = useState(drivers[0]?.id || '');
  const [vehicleId, setVehicleId] = useState('');
  const [advanceDate, setAdvanceDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<FleetPaymentMode>('UPI');
  const [purpose, setPurpose] = useState('');
  const [remarks, setRemarks] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [driverFilter, setDriverFilter] = useState('ALL');
  const [adjusting, setAdjusting] = useState<DriverAdvanceRecord | null>(null);
  const [recoverAmount, setRecoverAmount] = useState('');
  const [linkedExpenseId, setLinkedExpenseId] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [previewFile, setPreviewFile] = useState<{
    filePath: string;
    fileName: string;
    fileType?: string | null;
    subtitle?: string;
  } | null>(null);

  const selectedDriver = drivers.find((d) => d.id === driverId) || drivers[0];

  useEffect(() => {
    if (!selectedDriver) return;
    const assigned = vehicles.find((v) => v.assignedDriverId === selectedDriver.id);
    setVehicleId(assigned?.id || '');
  }, [selectedDriver?.id, vehicles]);

  const totals = useMemo(() => {
    const given = advances.reduce((s, a) => s + a.advanceAmount, 0);
    const recovered = advances.reduce((s, a) => s + a.recoveredAmount, 0);
    const outstanding = advances.reduce((s, a) => s + a.outstandingBalance, 0);
    const pendingCount = advances.filter((a) => a.outstandingBalance > 0).length;
    return { given, recovered, outstanding, pendingCount };
  }, [advances]);

  const driverSummaries = useMemo(() => {
    const map = new Map<
      string,
      { driverName: string; given: number; recovered: number; outstanding: number; count: number }
    >();
    for (const a of advances) {
      const cur = map.get(a.driverId) || {
        driverName: a.driverName,
        given: 0,
        recovered: 0,
        outstanding: 0,
        count: 0,
      };
      cur.given += a.advanceAmount;
      cur.recovered += a.recoveredAmount;
      cur.outstanding += a.outstandingBalance;
      cur.count += 1;
      map.set(a.driverId, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.outstanding - a.outstanding);
  }, [advances]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDriver) {
      onNotify('Add a driver in the Drivers tab first.', true);
      return;
    }
    setSaving(true);
    try {
      const veh = vehicles.find((v) => v.id === vehicleId) || null;
      await fleetService.createDriverAdvance(
        {
          driver: selectedDriver,
          vehicle: veh,
          advanceDate,
          advanceAmount: Number(amount),
          paymentMode,
          purpose,
          remarks,
          proofFile,
        },
        currentUser,
      );
      setAmount('');
      setPurpose('');
      setRemarks('');
      setProofFile(null);
      await onRefresh();
      onNotify('Driver advance recorded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save advance.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    setSaving(true);
    try {
      await fleetService.adjustDriverAdvance(
        adjusting,
        {
          recoverAmount: Number(recoverAmount),
          adjustedExpenseId: linkedExpenseId || null,
          adjustmentNotes: adjustNotes,
        },
        currentUser,
      );
      setAdjusting(null);
      await onRefresh();
      onNotify('Advance settlement / adjustment recorded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Adjustment failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const filtered = advances.filter(
    (a) => driverFilter === 'ALL' || a.driverId === driverFilter,
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-purple-600 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Advances Given</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(totals.given)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Recovered / Adjusted
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatINR(totals.recovered)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Outstanding Balance
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {formatINR(totals.outstanding)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-slate-900 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Pending Settlements
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {totals.pendingCount}
          </div>
        </div>
      </div>

      {/* Double-Counting Prevention Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 mt-0.5 shrink-0 text-blue-600" />
        <span>
          <strong>Double-Counting Protection Active:</strong> When you adjust/recover an advance against an already-recorded fuel or maintenance expense, only the remaining <strong>Outstanding Balance</strong> counts toward net fleet expenditure.
        </span>
      </div>

      {/* Record Advance Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-purple-600" />
          <h3 className="text-base font-semibold text-slate-900">Record Driver Advance</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="adv-driver" className="block text-xs font-semibold text-slate-700 mb-1">
              Driver Name *
            </label>
            <select
              id="adv-driver"
              value={selectedDriver?.id || ''}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {drivers.length === 0 && <option value="">No drivers added</option>}
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adv-vehicle" className="block text-xs font-semibold text-slate-700 mb-1">
              Assigned Vehicle
            </label>
            <select
              id="adv-vehicle"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">None / General</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} — {v.modelName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adv-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Advance Date *
            </label>
            <input
              id="adv-date"
              type="date"
              required
              value={advanceDate}
              onChange={(e) => setAdvanceDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adv-amount" className="block text-xs font-semibold text-slate-700 mb-1">
              Advance Amount (₹) *
            </label>
            <input
              id="adv-amount"
              type="number"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="adv-mode" className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Mode *
            </label>
            <select
              id="adv-mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as FleetPaymentMode)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adv-purpose" className="block text-xs font-semibold text-slate-700 mb-1">
              Purpose *
            </label>
            <input
              id="adv-purpose"
              type="text"
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g., Outstation trip fuel & food"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Proof
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 cursor-pointer">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>{proofFile ? proofFile.name : 'Upload Proof'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
          <div>
            <label htmlFor="adv-remarks" className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              id="adv-remarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional notes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || drivers.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Advance'}
          </button>
        </div>
      </form>

      {/* Driver-wise Balance Summary */}
      {driverSummaries.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h4 className="text-sm font-semibold text-slate-900">Driver-wise Advance Balances</h4>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs sm:text-sm">
              <thead className="bg-white text-slate-500 font-semibold">
                <tr>
                  <th className="px-4 py-2.5 text-left">Driver</th>
                  <th className="px-4 py-2.5 text-right">Advances</th>
                  <th className="px-4 py-2.5 text-right">Given</th>
                  <th className="px-4 py-2.5 text-right">Recovered / Adjusted</th>
                  <th className="px-4 py-2.5 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {driverSummaries.map((ds) => (
                  <tr key={ds.driverName}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{ds.driverName}</td>
                    <td className="px-4 py-2.5 text-right">{ds.count}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatINR(ds.given)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-700 tabular-nums">
                      {formatINR(ds.recovered)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-amber-700 tabular-nums">
                      {formatINR(ds.outstanding)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Advance History Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Driver Advance History ({filtered.length})
          </h3>
          <select
            value={driverFilter}
            onChange={(e) => setDriverFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-3.5 py-3">Date</th>
                <th className="px-3.5 py-3">Driver</th>
                <th className="px-3.5 py-3">Vehicle</th>
                <th className="px-3.5 py-3">Purpose</th>
                <th className="px-3.5 py-3 text-right">Given</th>
                <th className="px-3.5 py-3 text-right">Recovered</th>
                <th className="px-3.5 py-3 text-right">Outstanding</th>
                <th className="px-3.5 py-3 text-center">Status</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No driver advances recorded.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      {formatDisplayDate(a.advanceDate)}
                    </td>
                    <td className="px-3.5 py-3 font-medium text-slate-900">{a.driverName}</td>
                    <td className="px-3.5 py-3 text-slate-600">{a.vehicleNumber || '—'}</td>
                    <td className="px-3.5 py-3">
                      <div>{a.purpose}</div>
                      {a.adjustmentNotes && (
                        <div className="text-xs text-emerald-700">{a.adjustmentNotes}</div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {formatINR(a.advanceAmount)}
                    </td>
                    <td className="px-3.5 py-3 text-right text-emerald-700 tabular-nums">
                      {formatINR(a.recoveredAmount)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold text-amber-700 tabular-nums">
                      {formatINR(a.outstandingBalance)}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          a.status === 'Settled'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'Partially Settled'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap space-x-1">
                      {a.proofFilePath && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFile({
                                filePath: a.proofFilePath!,
                                fileName: a.proofFileName || 'advance_proof',
                                fileType: a.proofFileType,
                                subtitle: `${a.driverName} · ${formatINR(a.advanceAmount)}`,
                              })
                            }
                            className="inline-flex rounded p-1 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void fleetService.downloadFile(
                                a.proofFilePath!,
                                a.proofFileName || `advance_${a.advanceDate}`,
                              )
                            }
                            className="inline-flex rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {isAdmin && a.outstandingBalance > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdjusting(a);
                            setRecoverAmount(String(a.outstandingBalance));
                            setLinkedExpenseId('');
                            setAdjustNotes('');
                          }}
                          title="Recover / Adjust Advance"
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Adjust
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await fleetService.deleteDriverAdvance(a, currentUser);
                              await onRefresh();
                              onNotify('Driver advance deleted.');
                            } catch (err) {
                              onNotify(
                                err instanceof Error ? err.message : 'Delete failed.',
                                true,
                              );
                            }
                          }}
                          className="inline-flex rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust / Recover Modal */}
      {adjusting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Adjust / Recover Advance ({adjusting.driverName})
              </h3>
              <button type="button" onClick={() => setAdjusting(null)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Outstanding Balance: <strong>{formatINR(adjusting.outstandingBalance)}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Amount Recovered / Adjusted (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={adjusting.outstandingBalance}
                required
                value={recoverAmount}
                onChange={(e) => setRecoverAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Link to Recorded Vehicle Expense (Prevents Double Counting)
              </label>
              <select
                value={linkedExpenseId}
                onChange={(e) => setLinkedExpenseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Cash return / General adjustment</option>
                {expenses
                  .filter(
                    (e) =>
                      e.approvalStatus !== 'Rejected' &&
                      (!adjusting.vehicleId || e.vehicleId === adjusting.vehicleId),
                  )
                  .slice(0, 30)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.expenseDate} · {e.vehicleNumber} · {e.category} ({formatINR(e.amount)})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Adjustment Notes</label>
              <input
                type="text"
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
                placeholder="e.g., Settled against fuel receipt #104"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

      <FleetFileModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
};
