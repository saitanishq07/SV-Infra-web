import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Truck, CheckCircle2, AlertCircle } from 'lucide-react';
import { fleetService } from '../services/fleetService';
import type {
  ExpenseFormInput,
  ExpenseRecord,
  ManagementUser,
  SettingsBundle,
} from '../types/expense';
import type { FleetBundle } from '../types/fleet';
import { ExpenseForm } from './ExpenseForm';
import { ExpenseRecordsTable } from './ExpenseRecordsTable';
import { VehicleExpensesTab } from './fleet/VehicleExpensesTab';

interface AddExpenseWorkspaceProps {
  settings: SettingsBundle;
  expenses: ExpenseRecord[];
  currentUser: ManagementUser;
  onCreateExpense: (input: ExpenseFormInput) => Promise<void>;
  onUpdateExpense: (
    id: string,
    input: ExpenseFormInput,
    existing: ExpenseRecord,
  ) => Promise<void>;
  onDeleteExpense: (record: ExpenseRecord) => Promise<void>;
  onNavigateSettings: () => void;
}

export const AddExpenseWorkspace: React.FC<AddExpenseWorkspaceProps> = ({
  settings,
  expenses,
  currentUser,
  onCreateExpense,
  onUpdateExpense,
  onDeleteExpense,
  onNavigateSettings,
}) => {
  const [entryMode, setEntryMode] = useState<'site' | 'vehicle'>('site');
  const [fleetBundle, setFleetBundle] = useState<FleetBundle | null>(null);
  const [loadingFleet, setLoadingFleet] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4000);
  }, []);

  const refreshFleet = useCallback(async () => {
    setLoadingFleet(true);
    try {
      const data = await fleetService.fetchFleetBundle();
      setFleetBundle(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load vehicles.', true);
    } finally {
      setLoadingFleet(false);
    }
  }, [notify]);

  useEffect(() => {
    if (entryMode === 'vehicle' && !fleetBundle) {
      void refreshFleet();
    }
  }, [entryMode, fleetBundle, refreshFleet]);

  return (
    <div className="space-y-6">
      {/* Mode Switcher: Site / Office Expense vs Vehicle Expense */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-600 px-1">
          Choose expense type to record:
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setEntryMode('site')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              entryMode === 'site'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Site / Office Expense
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('vehicle')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              entryMode === 'vehicle'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Truck className="h-4 w-4" />
            Vehicle Expense
          </button>
        </div>
      </div>

      {toast && (
        <div
          role={toast.isError ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            toast.isError
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {entryMode === 'site' ? (
        <>
          <ExpenseForm
            settings={settings}
            existingExpenses={expenses}
            onSubmit={onCreateExpense}
            onNavigateSettings={onNavigateSettings}
          />
          <ExpenseRecordsTable
            title="All Expense Records"
            expenses={expenses}
            settings={settings}
            onUpdateExpense={onUpdateExpense}
            onDeleteExpense={onDeleteExpense}
          />
        </>
      ) : loadingFleet && !fleetBundle ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading vehicles &amp; fleet expenses...
        </div>
      ) : (
        <VehicleExpensesTab
          vehicles={fleetBundle?.vehicles || []}
          expenses={fleetBundle?.expenses || []}
          employees={settings.employees}
          currentUser={currentUser}
          onRefresh={refreshFleet}
          onNotify={notify}
        />
      )}
    </div>
  );
};
