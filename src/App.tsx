import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Table2,
  BarChart3,
  Truck,
  Settings,
  LogOut,
  Menu,
  X,
  RefreshCw,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { AddExpenseWorkspace } from './components/AddExpenseWorkspace';
import { BrandLogo } from './components/BrandLogo';
import { DashboardView } from './components/DashboardView';
import { ExpenseRecordsTable } from './components/ExpenseRecordsTable';
import { FleetModule } from './components/fleet/FleetModule';
import { LoginPage } from './components/LoginPage';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { portalService } from './services/expenseService';
import type {
  ExpenseFormInput,
  ExpenseRecord,
  ManagementUser,
  NavTab,
  SettingsBundle,
} from './types/expense';

const EMPTY_SETTINGS: SettingsBundle = {
  sites: [],
  employees: [],
  categories: [],
  paymentModes: [],
};

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'add-expense', label: 'Add Expense', icon: <PlusCircle className="h-4 w-4" /> },
  { id: 'records', label: 'Expense Records', icon: <Table2 className="h-4 w-4" /> },
  { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'fleet', label: 'Vehicle & Fleet', icon: <Truck className="h-4 w-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

export const App: React.FC = () => {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<ManagementUser | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [settings, setSettings] = useState<SettingsBundle>(EMPTY_SETTINGS);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const loadPortalData = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const [expRows, settingsData] = await Promise.all([
        portalService.fetchExpenses(),
        portalService.fetchSettings(),
      ]);
      setExpenses(expRows);
      setSettings(settingsData);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to load portal data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    portalService
      .getCurrentSession()
      .then((sessionUser) => {
        setUser(sessionUser);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  useEffect(() => {
    if (user) {
      void loadPortalData();
    }
  }, [user, loadPortalData]);

  const handleRefreshSettings = async () => {
    const updated = await portalService.fetchSettings();
    setSettings(updated);
  };

  const handleCreateExpense = async (input: ExpenseFormInput) => {
    if (!user) return;
    const created = await portalService.createExpense(input, user);
    setExpenses((prev) =>
      [created, ...prev].sort((a, b) => {
        const cmp = b.expenseDate.localeCompare(a.expenseDate);
        return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
      }),
    );
  };

  const handleUpdateExpense = async (
    id: string,
    input: ExpenseFormInput,
    existing: ExpenseRecord,
  ) => {
    if (!user) return;
    const updated = await portalService.updateExpense(id, input, existing, user);
    setExpenses((prev) =>
      prev
        .map((r) => (r.id === id ? updated : r))
        .sort((a, b) => {
          const cmp = b.expenseDate.localeCompare(a.expenseDate);
          return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
        }),
    );
  };

  const handleDeleteExpense = async (record: ExpenseRecord) => {
    await portalService.deleteExpense(record);
    setExpenses((prev) => prev.filter((r) => r.id !== record.id));
  };

  const handleSignOut = async () => {
    await portalService.signOut();
    setUser(null);
    setExpenses([]);
    setSettings(EMPTY_SETTINGS);
    setActiveTab('dashboard');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600 text-sm">
        Loading SV Infra Expense Portal...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(loggedIn) => setUser(loggedIn)} />;
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
          <BrandLogo dark />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <a
            href="https://svinfradeveloper.com/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg bg-slate-800/70 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <span>svinfradeveloper.com</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/50 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
              <div className="truncate text-[11px] text-slate-400">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold text-slate-900">
                {activeNavLabel}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500">
                SV Infra Developers · Expense Workbook &amp; Reporting Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                portalService.isUsingFirebase()
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  portalService.isUsingFirebase() ? 'bg-emerald-500' : 'bg-blue-500'
                }`}
              />
              {portalService.isUsingFirebase() ? 'Firebase Connected' : 'Local Preview Mode'}
            </span>

            <button
              type="button"
              onClick={() => void loadPortalData()}
              disabled={loadingData}
              title="Refresh Data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {dataError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              expenses={expenses}
              categories={settings.categories}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'add-expense' && (
            <AddExpenseWorkspace
              settings={settings}
              expenses={expenses}
              currentUser={user}
              onCreateExpense={handleCreateExpense}
              onUpdateExpense={handleUpdateExpense}
              onDeleteExpense={handleDeleteExpense}
              onNavigateSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'records' && (
            <ExpenseRecordsTable
              title="All Expense Records"
              expenses={expenses}
              settings={settings}
              onUpdateExpense={handleUpdateExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView expenses={expenses} categories={settings.categories} />
          )}

          {activeTab === 'fleet' && (
            <FleetModule currentUser={user} employees={settings.employees} />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              currentUser={user}
              onRefreshSettings={handleRefreshSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
