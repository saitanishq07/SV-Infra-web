import React, { useMemo, useState } from 'react';
import { BellRing, FileText, Upload, Eye, Download, Trash2, Save } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { ManagementUser } from '../../types/expense';
import type {
  FleetBundle,
  VehicleDocumentType,
} from '../../types/fleet';
import { computeExpiryReminders } from '../../utils/fleetCalculations';
import { formatDisplayDate } from '../../utils/format';
import { FleetFileModal } from './FleetFileModal';

interface VehicleDocumentsTabProps {
  bundle: FleetBundle;
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const DOC_TYPES: VehicleDocumentType[] = [
  'Insurance',
  'PUC',
  'Registration Certificate',
  'Service Schedule',
  'Permit / Fitness',
  'Other',
];

export const VehicleDocumentsTab: React.FC<VehicleDocumentsTabProps> = ({
  bundle,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [vehicleId, setVehicleId] = useState(bundle.vehicles[0]?.id || '');
  const [docType, setDocType] = useState<VehicleDocumentType>('Insurance');
  const [docNumber, setDocNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'expired' | 'expiring-soon' | 'valid'>('ALL');
  const [previewFile, setPreviewFile] = useState<{
    filePath: string;
    fileName: string;
    fileType?: string | null;
    subtitle?: string;
  } | null>(null);

  const selectedVehicle =
    bundle.vehicles.find((v) => v.id === vehicleId) || bundle.vehicles[0];

  const reminders = useMemo(() => {
    const all = computeExpiryReminders(bundle);
    return all.filter((r) => severityFilter === 'ALL' || r.severity === severityFilter);
  }, [bundle, severityFilter]);

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) {
      onNotify('Register a vehicle first.', true);
      return;
    }
    if (!expiryDate) {
      onNotify('Expiry / Due Date is required.', true);
      return;
    }
    setSaving(true);
    try {
      await fleetService.createVehicleDocument(
        {
          vehicle: selectedVehicle,
          documentType: docType,
          documentNumber: docNumber,
          issueDate,
          expiryDate,
          remarks,
          file,
        },
        currentUser,
      );
      setDocNumber('');
      setIssueDate('');
      setExpiryDate('');
      setRemarks('');
      setFile(null);
      await onRefresh();
      onNotify('Vehicle document & reminder saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save document.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Reminders Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Insurance, PUC, RC &amp; Servicing Expiry Reminders ({reminders.length})
            </h3>
          </div>
          <select
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as 'ALL' | 'expired' | 'expiring-soon' | 'valid')
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="expired">Expired</option>
            <option value="expiring-soon">Expiring Within 30 Days</option>
            <option value="valid">Valid</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Document / Reminder</th>
                <th className="px-4 py-3">Expiry / Due Date</th>
                <th className="px-4 py-3 text-right">Days Remaining</th>
                <th className="px-4 py-3 text-center">Alert Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reminders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No expiry reminders match the selected filter.
                  </td>
                </tr>
              ) : (
                reminders.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.vehicleNumber}
                      {r.vehicleName && (
                        <span className="text-xs text-slate-500"> · {r.vehicleName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{r.reminderType}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDisplayDate(r.expiryDate)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {r.daysRemaining < 0
                        ? `${Math.abs(r.daysRemaining)}d overdue`
                        : `${r.daysRemaining} days`}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          r.severity === 'expired'
                            ? 'bg-red-100 text-red-700'
                            : r.severity === 'expiring-soon'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {r.severity === 'expired'
                          ? 'Expired'
                          : r.severity === 'expiring-soon'
                            ? 'Expiring Soon'
                            : 'Valid'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Document Form */}
      <form
        onSubmit={handleSaveDoc}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Upload Vehicle Document / Certificate
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vehicle *
            </label>
            <select
              value={selectedVehicle?.id || ''}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {bundle.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} — {v.modelName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Document Type *
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as VehicleDocumentType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Policy / Certificate Number
            </label>
            <input
              type="text"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder="e.g., POL-992831"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Date</label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expiry / Renewal Date *
            </label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Upload Document File
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 cursor-pointer">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>{file ? file.name : 'Choose Image / PDF'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Insurer name, renewal notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || bundle.vehicles.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Document'}
          </button>
        </div>
      </form>

      {/* Uploaded Documents List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Uploaded Vehicle Documents ({bundle.documents.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Document Type</th>
                <th className="px-4 py-3">Doc Number</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundle.documents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    No separate vehicle documents uploaded yet.
                  </td>
                </tr>
              ) : (
                bundle.documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{doc.vehicleNumber}</td>
                    <td className="px-4 py-3">{doc.documentType}</td>
                    <td className="px-4 py-3">{doc.documentNumber || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDisplayDate(doc.expiryDate)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {doc.filePath && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFile({
                                filePath: doc.filePath!,
                                fileName: doc.fileName || doc.documentType,
                                fileType: doc.fileType,
                                subtitle: `${doc.vehicleNumber} · ${doc.documentType}`,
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
                                doc.filePath!,
                                doc.fileName || `${doc.vehicleNumber}_${doc.documentType}`,
                              )
                            }
                            className="inline-flex rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await fleetService.deleteVehicleDocument(doc, currentUser);
                              await onRefresh();
                              onNotify('Document deleted.');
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

      <FleetFileModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
};
