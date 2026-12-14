import React, { useState } from 'react';
import { Plus, Pencil, Trash2, X, AlertTriangle } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { ManagementUser } from '../../types/expense';
import type { DriverRecord, VehicleRecord } from '../../types/fleet';
import { formatDisplayDate } from '../../utils/format';

interface DriversTabProps {
  drivers: DriverRecord[];
  vehicles: VehicleRecord[];
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const DriversTab: React.FC<DriversTabProps> = ({
  drivers,
  vehicles,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [editing, setEditing] = useState<DriverRecord | null>(null);
  const [deleting, setDeleting] = useState<DriverRecord | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setLicenseNumber('');
    setLicenseExpiry('');
    setStatus('Active');
    setNotes('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await fleetService.saveDriver({
        id: editing?.id,
        name,
        phone,
        licenseNumber,
        licenseExpiry,
        status,
        notes,
      });
      await onRefresh();
      onNotify(editing ? 'Driver updated.' : 'Driver added.');
      reset();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save driver.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await fleetService.deleteDriver(deleting.id);
      await onRefresh();
      onNotify(`Driver ${deleting.name} deleted.`);
      setDeleting(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete driver.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {isAdmin && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 h-fit"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {editing ? 'Edit Driver' : 'Add Driver'}
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Driver Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ramesh Yadav"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Driving License Number
            </label>
            <input
              type="text"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="e.g., TS09-2020-001234"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                License Expiry
              </label>
              <input
                type="date"
                value={licenseExpiry}
                onChange={(e) => setLicenseExpiry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {editing ? 'Update Driver' : 'Add Driver'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      <div
        className={`${
          isAdmin ? 'lg:col-span-2' : 'lg:col-span-3'
        } rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden`}
      >
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Drivers Directory ({drivers.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-4 py-3">Driver Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">License</th>
                <th className="px-4 py-3">Assigned Vehicle(s)</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No drivers added yet.
                  </td>
                </tr>
              ) : (
                drivers.map((d) => {
                  const assigned = vehicles
                    .filter((v) => v.assignedDriverId === d.id)
                    .map((v) => v.registrationNumber)
                    .join(', ');
                  return (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                      <td className="px-4 py-3 text-slate-600">{d.phone || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{d.licenseNumber || '—'}</div>
                        {d.licenseExpiry && (
                          <div className="text-xs text-slate-400">
                            Exp: {formatDisplayDate(d.licenseExpiry)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{assigned || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            d.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(d);
                              setName(d.name);
                              setPhone(d.phone);
                              setLicenseNumber(d.licenseNumber);
                              setLicenseExpiry(d.licenseExpiry);
                              setStatus(d.status);
                              setNotes(d.notes);
                            }}
                            className="inline-flex rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(d)}
                            className="inline-flex rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-red-100 p-2 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Delete Driver?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Remove <strong>{deleting.name}</strong> from the drivers directory?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                Delete Driver
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
