import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Truck,
  Users,
  Receipt,
  Fuel,
  Wallet,
  BarChart3,
  BellRing,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { EmployeeItem, ManagementUser } from '../../types/expense';
import type { FleetBundle } from '../../types/fleet';
import { DriverAdvancesTab } from './DriverAdvancesTab';
import { DriversTab } from './DriversTab';
import { FleetDashboard } from './FleetDashboard';
import { FuelManagementTab } from './FuelManagementTab';
import { VehicleDocumentsTab } from './VehicleDocumentsTab';
import { VehicleExpensesTab } from './VehicleExpensesTab';
import { VehicleReportsTab } from './VehicleReportsTab';
import { VehiclesTab } from './VehiclesTab';

interface FleetModuleProps {
  currentUser: ManagementUser;
  employees: EmployeeItem[];
}

type FleetSubTab =
  | 'dashboard'
  | 'vehicles'
  | 'drivers'
  | 'expenses'
  | 'fuel'
  | 'advances'
  | 'reports'
  | 'documents';

const EMPTY_BUNDLE: FleetBundle = {
  vehicles: [],
  drivers: [],
  expenses: [],
  fuelRecords: [],
  advances: [],
  documents: [],
  approvals: [],
};

const SUB_TABS: Array<{ id: FleetSubTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Fleet Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'vehicles', label: 'Vehicles', icon: <Truck className="h-4 w-4" /> },
  { id: 'drivers', label: 'Drivers', icon: <Users className="h-4 w-4" /> },
  { id: 'expenses', label: 'Vehicle Expenses', icon: <Receipt className="h-4 w-4" /> },
  { id: 'fuel', label: 'Fuel Management', icon: <Fuel className="h-4 w-4" /> },
  { id: 'advances', label: 'Driver Advances', icon: <Wallet className="h-4 w-4" /> },
  { id: 'reports', label: 'Vehicle Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'documents', label: 'Reminders & Docs', icon: <BellRing className="h-4 w-4" /> },
];

export const FleetModule: React.FC<FleetModuleProps> = ({ currentUser, employees }) => {
  const [subTab, setSubTab] = useState<FleetSubTab>('dashboard');
  const [bundle, setBundle] = useState<FleetBundle>(EMPTY_BUNDLE);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4000);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fleetService.fetchFleetBundle();
      setBundle(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load fleet data.', true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className="space-y-5">
      {/* Module Header & Role Badge */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Vehicle &amp; Fleet Management
          </h2>
          <p className="text-xs text-slate-500">
            Track company vehicles, drivers, fuel &amp; mileage, advances, approvals, documents, and monthly fleet reports.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            currentUser.role === 'admin'
              ? 'bg-slate-900 text-white'
              : 'bg-blue-50 text-blue-700 border border-blue-200'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {currentUser.role === 'admin' ? 'Admin (Full Fleet Access)' : 'Authorized Staff'}
        </span>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              subTab === t.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Toast Notification */}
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

      {loading && bundle.vehicles.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading Vehicle &amp; Fleet data...
        </div>
      ) : (
        <>
          {subTab === 'dashboard' && (
            <FleetDashboard bundle={bundle} onOpenReminders={() => setSubTab('documents')} />
          )}
          {subTab === 'vehicles' && (
            <VehiclesTab
              vehicles={bundle.vehicles}
              drivers={bundle.drivers}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
          {subTab === 'drivers' && (
            <DriversTab
              drivers={bundle.drivers}
              vehicles={bundle.vehicles}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
          {subTab === 'expenses' && (
            <VehicleExpensesTab
              vehicles={bundle.vehicles}
              expenses={bundle.expenses}
              employees={employees}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
          {subTab === 'fuel' && (
            <FuelManagementTab
              vehicles={bundle.vehicles}
              fuelRecords={bundle.fuelRecords}
              employees={employees}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
          {subTab === 'advances' && (
            <DriverAdvancesTab
              drivers={bundle.drivers}
              vehicles={bundle.vehicles}
              advances={bundle.advances}
              expenses={bundle.expenses}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
          {subTab === 'reports' && <VehicleReportsTab bundle={bundle} />}
          {subTab === 'documents' && (
            <VehicleDocumentsTab
              bundle={bundle}
              currentUser={currentUser}
              onRefresh={refresh}
              onNotify={notify}
            />
          )}
        </>
      )}
    </div>
  );
};
