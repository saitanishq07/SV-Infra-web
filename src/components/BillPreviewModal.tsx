import React, { useEffect, useState } from 'react';
import { X, Download, FileText, Loader2, AlertCircle } from 'lucide-react';
import { portalService } from '../services/expenseService';
import type { ExpenseRecord } from '../types/expense';
import { formatDisplayDate, formatFileSize, formatINR } from '../utils/format';

interface BillPreviewModalProps {
  record: ExpenseRecord | null;
  onClose: () => void;
}

export const BillPreviewModal: React.FC<BillPreviewModalProps> = ({ record, onClose }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [shouldRevoke, setShouldRevoke] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;
    let revokeFlag = false;

    if (!record || !record.billFilePath) {
      setPreviewUrl(null);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    portalService
      .getBillPreviewUrl(record)
      .then((res) => {
        if (!active) {
          if (res.revoke) URL.revokeObjectURL(res.url);
          return;
        }
        currentUrl = res.url;
        revokeFlag = res.revoke;
        setPreviewUrl(res.url);
        setShouldRevoke(res.revoke);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to preview bill.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (revokeFlag && currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [record]);

  useEffect(() => {
    return () => {
      if (shouldRevoke && previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [shouldRevoke, previewUrl]);

  if (!record) return null;

  const isPdf = record.billFileType === 'application/pdf' ||
    record.billFileName?.toLowerCase().endsWith('.pdf');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bill Preview"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-slate-900">
              {record.billFileName || 'Bill / Receipt Preview'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatDisplayDate(record.expenseDate)} · {record.siteName} · {formatINR(record.amount)} · Paid to {record.paidTo}
              {record.billFileSize ? ` · ${formatFileSize(record.billFileSize)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => portalService.downloadBill(record)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Bill
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[360px]">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <span className="text-sm">Loading bill attachment...</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center gap-2 text-center max-w-md text-red-600">
              <AlertCircle className="h-8 w-8" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          {!loading && !error && previewUrl && isPdf && (
            <iframe
              src={previewUrl}
              title={record.billFileName || 'PDF Bill'}
              className="h-[68vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          )}

          {!loading && !error && previewUrl && !isPdf && (
            <img
              src={previewUrl}
              alt={record.billFileName || 'Uploaded receipt'}
              className="max-h-[70vh] w-auto rounded-lg border border-slate-200 bg-white shadow-sm object-contain"
            />
          )}

          {!loading && !error && !previewUrl && (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <FileText className="h-10 w-10" />
              <p className="text-sm">No preview available.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
