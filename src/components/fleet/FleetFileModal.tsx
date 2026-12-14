import React, { useEffect, useState } from 'react';
import { X, Download, Loader2, AlertCircle, FileText } from 'lucide-react';
import { fleetService } from '../../services/fleetService';

interface FleetFileModalProps {
  file: {
    filePath: string;
    fileName: string;
    fileType?: string | null;
    subtitle?: string;
  } | null;
  onClose: () => void;
}

export const FleetFileModal: React.FC<FleetFileModalProps> = ({ file, onClose }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [revoke, setRevoke] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;
    let shouldRevoke = false;

    if (!file) {
      setUrl(null);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    fleetService
      .getFilePreviewUrl(file.filePath)
      .then((res) => {
        if (!active) {
          if (res.revoke) URL.revokeObjectURL(res.url);
          return;
        }
        currentUrl = res.url;
        shouldRevoke = res.revoke;
        setUrl(res.url);
        setRevoke(res.revoke);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load attachment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (shouldRevoke && currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      if (revoke && url) URL.revokeObjectURL(url);
    };
  }, [revoke, url]);

  if (!file) return null;

  const isPdf =
    file.fileType === 'application/pdf' || file.fileName.toLowerCase().endsWith('.pdf');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Fleet Attachment Preview"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-slate-900">{file.fileName}</h3>
            {file.subtitle && <p className="text-xs text-slate-500 mt-0.5">{file.subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fleetService.downloadFile(file.filePath, file.fileName)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[340px]">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <span className="text-sm">Loading attachment...</span>
            </div>
          )}
          {!loading && error && (
            <div className="flex flex-col items-center gap-2 text-red-600 text-sm">
              <AlertCircle className="h-7 w-7" />
              <span>{error}</span>
            </div>
          )}
          {!loading && !error && url && isPdf && (
            <iframe
              src={url}
              title={file.fileName}
              className="h-[68vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          )}
          {!loading && !error && url && !isPdf && (
            <img
              src={url}
              alt={file.fileName}
              className="max-h-[70vh] w-auto rounded-lg border border-slate-200 bg-white shadow-sm object-contain"
            />
          )}
          {!loading && !error && !url && (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <FileText className="h-10 w-10" />
              <span className="text-sm">No preview available.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
