import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Search,
  Upload,
  X,
  AlertTriangle,
  Truck,
} from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { ManagementUser } from '../../types/expense';
import type {
  DriverRecord,
  FuelType,
  VehicleOwnership,
  VehicleRecord,
  VehicleStatus,
  VehicleType,
} from '../../types/fleet';
import { formatDisplayDate, getTodayISO } from '../../utils/format';
import { FleetFileModal } from './FleetFileModal';

interface VehiclesTabProps {
  vehicles: VehicleRecord[];
  drivers: DriverRecord[];
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const VEHICLE_TYPES: VehicleType[] = ['Car', 'Bike', 'SUV', 'Pickup', 'Truck', 'Other'];
const OWNERSHIP_TYPES: VehicleOwnership[] = ['Company Owned', 'Rental'];
const FUEL_TYPES: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric'];
const STATUS_TYPES: VehicleStatus[] = ['Active', 'Inactive', 'Under Maintenance'];

export const VehiclesTab: React.FC<VehiclesTabProps> = ({
  vehicles,
  drivers,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<VehicleRecord | null>(null);
  const [viewing, setViewing] = useState<VehicleRecord | null>(null);
  const [deleting, setDeleting] = useState<VehicleRecord | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    filePath: string;
    fileName: string;
    subtitle?: string;
  } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VehicleStatus>('ALL');
  const [saving, setSaving] = useState(false);

  // Form state
  const [regNo, setRegNo] = useState('');
  const [modelName, setModelName] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('SUV');
  const [ownership, setOwnership] = useState<VehicleOwnership>('Company Owned');
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO());
  const [driverId, setDriverId] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('Diesel');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [pucExpiry, setPucExpiry] = useState('');
  const [rcExpiry, setRcExpiry] = useState('');
  const [nextServiceDate, setNextServiceDate] = useState('');
  const [status, setStatus] = useState<VehicleStatus>('Active');
  const [notes, setNotes] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setRegNo('');
    setModelName('');
    setVehicleType('SUV');
    setOwnership('Company Owned');
    setPurchaseDate(getTodayISO());
    setDriverId('');
    setFuelType('Diesel');
    setInsuranceExpiry('');
    setPucExpiry('');
    setRcExpiry('');
    setNextServiceDate('');
    setStatus('Active');
    setNotes('');
    setImageFile(null);
    setRemoveImage(false);
    setShowForm(false);
  };

  const openEdit = (v: VehicleRecord) => {
    setEditing(v);
    setRegNo(v.registrationNumber);
    setModelName(v.modelName);
    setVehicleType(v.vehicleType);
    setOwnership(v.ownership);
    setPurchaseDate(v.purchaseDate || '');
    setDriverId(v.assignedDriverId || '');
    setFuelType(v.fuelType);
    setInsuranceExpiry(v.insuranceExpiry || '');
    setPucExpiry(v.pucExpiry || '');
    setRcExpiry(v.rcExpiry || '');
    setNextServiceDate(v.nextServiceDate || '');
    setStatus(v.status);
    setNotes(v.notes || '');
    setImageFile(null);
    setRemoveImage(false);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const drv = drivers.find((d) => d.id === driverId);
      await fleetService.saveVehicle(
        {
          id: editing?.id,
          registrationNumber: regNo,
          modelName,
          vehicleType,
          ownership,
          purchaseDate,
          assignedDriverId: drv?.id || null,
          assignedDriverName: drv?.name || '',
          fuelType,
          insuranceExpiry,
          pucExpiry,
          rcExpiry,
          nextServiceDate,
          status,
          imageFilePath: editing?.imageFilePath || null,
          imageFileName: editing?.imageFileName || null,
          existingImagePath: editing?.imageFilePath || null,
          imageFile,
          removeImage,
          notes,
        },
        currentUser,
      );
      await onRefresh();
      onNotify(editing ? 'Vehicle updated successfully.' : 'Vehicle registered successfully.');
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save vehicle.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await fleetService.deleteVehicle(deleting);
      await onRefresh();
      onNotify(`Vehicle ${deleting.registrationNumber} deleted.`);
      setDeleting(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete vehicle.', true);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!q) return true;
      return [v.registrationNumber, v.modelName, v.assignedDriverName, v.vehicleType, v.fuelType]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [vehicles, search, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Vehicle Registration &amp; Fleet List</h3>
          <p className="text-xs text-slate-500">
            Manage company and rental vehicles, driver assignments, and document validity dates.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? 'Close Form' : 'Register Vehicle'}
          </button>
        )}
      </div>

      {showForm && isAdmin && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h4 className="text-sm font-semibold text-slate-900">
            {editing ? `Edit Vehicle (${editing.registrationNumber})` : 'Register New Vehicle'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Number *
              </label>
              <input
                type="text"
                required
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                placeholder="e.g., TS 09 UB 4521"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Name / Model *
              </label>
              <input
                type="text"
                required
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="e.g., Mahindra Scorpio-N"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Type *
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ownership *
              </label>
              <select
                value={ownership}
                onChange={(e) => setOwnership(e.target.value as VehicleOwnership)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {OWNERSHIP_TYPES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Driver
              </label>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {drivers
                  .filter((d) => d.status === 'Active' || d.id === driverId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fuel Type *
              </label>
              <select
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as FuelType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as VehicleStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {STATUS_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Insurance Expiry Date
              </label>
              <input
                type="date"
                value={insuranceExpiry}
                onChange={(e) => setInsuranceExpiry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                PUC Expiry Date
              </label>
              <input
                type="date"
                value={pucExpiry}
                onChange={(e) => setPucExpiry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                RC Expiry Date
              </label>
              <input
                type="date"
                value={rcExpiry}
                onChange={(e) => setRcExpiry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Next Servicing Date
              </label>
              <input
                type="date"
                value={nextServiceDate}
                onChange={(e) => setNextServiceDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vehicle Image
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 cursor-pointer">
                  <Upload className="h-4 w-4 text-blue-600" />
                  <span>{imageFile ? imageFile.name : 'Upload Vehicle Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setImageFile(f);
                      setRemoveImage(false);
                    }}
                    className="sr-only"
                  />
                </label>
                {editing?.imageFilePath && !imageFile && !removeImage && (
                  <button
                    type="button"
                    onClick={() => setRemoveImage(true)}
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove existing photo
                  </button>
                )}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Site assignment, chassis notes, rental vendor..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Update Vehicle' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      )}

      {/* Vehicles Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search registration, model, driver..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | VehicleStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {STATUS_TYPES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-4 py-3">Reg. Number</th>
                <th className="px-4 py-3">Model / Type</th>
                <th className="px-4 py-3">Ownership</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">Fuel</th>
                <th className="px-4 py-3">Insurance Exp.</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No vehicles match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {v.registrationNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{v.modelName}</div>
                      <div className="text-xs text-slate-500">{v.vehicleType}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{v.ownership}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {v.assignedDriverName || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{v.fuelType}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {v.insuranceExpiry ? formatDisplayDate(v.insuranceExpiry) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          v.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : v.status === 'Under Maintenance'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setViewing(v)}
                        title="View Details"
                        className="inline-flex rounded p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            title="Edit Vehicle"
                            className="inline-flex rounded p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(v)}
                            title="Delete Vehicle"
                            className="inline-flex rounded p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600 cursor-pointer"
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
      </div>

      {/* View Vehicle Modal */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {viewing.registrationNumber}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {viewing.modelName} · {viewing.vehicleType} · {viewing.ownership}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-slate-500">Assigned Driver:</span> <strong>{viewing.assignedDriverName || 'Unassigned'}</strong></div>
              <div><span className="text-slate-500">Fuel Type:</span> <strong>{viewing.fuelType}</strong></div>
              <div><span className="text-slate-500">Status:</span> <strong>{viewing.status}</strong></div>
              <div><span className="text-slate-500">Purchase Date:</span> <strong>{viewing.purchaseDate ? formatDisplayDate(viewing.purchaseDate) : '—'}</strong></div>
              <div><span className="text-slate-500">Insurance Expiry:</span> <strong>{viewing.insuranceExpiry ? formatDisplayDate(viewing.insuranceExpiry) : '—'}</strong></div>
              <div><span className="text-slate-500">PUC Expiry:</span> <strong>{viewing.pucExpiry ? formatDisplayDate(viewing.pucExpiry) : '—'}</strong></div>
              <div><span className="text-slate-500">RC Expiry:</span> <strong>{viewing.rcExpiry ? formatDisplayDate(viewing.rcExpiry) : '—'}</strong></div>
              <div><span className="text-slate-500">Next Service:</span> <strong>{viewing.nextServiceDate ? formatDisplayDate(viewing.nextServiceDate) : '—'}</strong></div>
              {viewing.notes && (
                <div className="col-span-2"><span className="text-slate-500">Notes:</span> {viewing.notes}</div>
              )}
            </div>
            <div className="flex justify-between items-center pt-1">
              {viewing.imageFilePath ? (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewFile({
                      filePath: viewing.imageFilePath!,
                      fileName: viewing.imageFileName || viewing.registrationNumber,
                      subtitle: viewing.modelName,
                    })
                  }
                  className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  View Vehicle Image
                </button>
              ) : (
                <span className="text-xs text-slate-400">No vehicle image uploaded</span>
              )}
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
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
                <h3 className="text-base font-semibold text-slate-900">Delete Vehicle?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Are you sure you want to delete <strong>{deleting.registrationNumber}</strong> ({deleting.modelName})?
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
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                Delete Vehicle
              </button>
            </div>
          </div>
        </div>
      )}

      <FleetFileModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
};
