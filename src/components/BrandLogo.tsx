import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  dark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, dark = false }) => {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 shadow-sm ring-1 ring-blue-400/30">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className="h-6 w-6 text-white"
          aria-hidden="true"
        >
          <path
            d="M5 26V13L13 7L21 13V26"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 17L27 13V26H5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 26V18H16V26"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 11V14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={`truncate text-sm font-bold tracking-wide ${
              dark ? 'text-white' : 'text-slate-900'
            }`}
          >
            SV INFRA DEVELOPERS
          </div>
          <div
            className={`truncate text-xs ${
              dark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Expense Management Portal
          </div>
        </div>
      )}
    </div>
  );
};
