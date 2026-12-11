import React, { useState } from 'react';
import {
  Building2,
  Users,
  Tags,
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Database,
  AlertCircle,
} from 'lucide-react';
import { portalService } from '../services/expenseService';
import type { ManagementUser, SettingsBundle } from '../types/expense';

interface SettingsViewProps {
  settings: SettingsBundle;
  currentUser: ManagementUser;
  onRefreshSettings: () => Promise<void>;
}

type SettingsTab = 'sites' | 'employees' | 'categories' | 'payment-modes';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  currentUser,
  onRefreshSettings,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('sites');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  // Site form state
  const [siteName, setSiteName] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);

  // Employee form state
  const [empName, setEmpName] = useState('');
  const [empDesignation, setEmpDesignation] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#2563EB');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Payment mode form state
  const [pmName, setPmName] = useState('');
  const [editingPmId, setEditingPmId] = useState<string | null>(null);

  const notify = (msg: string) => {
    setError('');
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const existing = editingSiteId
        ? settings.sites.find((s) => s.id === editingSiteId)
        : undefined;
      await portalService.saveSite({
        id: editingSiteId || undefined,
        name: siteName,
        location: siteLocation,
        isActive: existing ? existing.isActive : true,
      });
      setSiteName('');
      setSiteLocation('');
      setEditingSiteId(null);
      await onRefreshSettings();
      notify(editingSiteId ? 'Site updated successfully.' : 'Site added successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save site.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const existing = editingEmpId
        ? settings.employees.find((emp) => emp.id === editingEmpId)
        : undefined;
      await portalService.saveEmployee({
        id: editingEmpId || undefined,
        name: empName,
        designation: empDesignation,
        phone: empPhone,
        isActive: existing ? existing.isActive : true,
      });
      setEmpName('');
      setEmpDesignation('');
      setEmpPhone('');
      setEditingEmpId(null);
      await onRefreshSettings();
      notify(editingEmpId ? 'Employee updated successfully.' : 'Employee added successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save employee.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const existing = editingCatId
        ? settings.categories.find((c) => c.id === editingCatId)
        : undefined;
      await portalService.saveCategory({
        id: editingCatId || undefined,
        name: catName,
        color: catColor,
        isActive: existing ? existing.isActive : true,
      });
      setCatName('');
      setCatColor('#2563EB');
      setEditingCatId(null);
      await onRefreshSettings();
      notify(editingCatId ? 'Category updated successfully.' : 'Category added successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePaymentMode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const existing = editingPmId
        ? settings.paymentModes.find((p) => p.id === editingPmId)
        : undefined;
      await portalService.savePaymentMode({
        id: editingPmId || undefined,
        name: pmName,
        isActive: existing ? existing.isActive : true,
      });
      setPmName('');
      setEditingPmId(null);
      await onRefreshSettings();
      notify(editingPmId ? 'Payment mode updated.' : 'Payment mode added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save payment mode.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode; count: number }> = [
    { id: 'sites', label: 'Site Names', icon: <Building2 className="h-4 w-4" />, count: settings.sites.length },
    { id: 'employees', label: 'Employee Names', icon: <Users className="h-4 w-4" />, count: settings.employees.length },
    { id: 'categories', label: 'Expense Categories', icon: <Tags className="h-4 w-4" />, count: settings.categories.length },
    { id: 'payment-modes', label: 'Payment Modes', icon: <CreditCard className="h-4 w-4" />, count: settings.paymentModes.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Connection Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-lg font-semibold text-slate-900">Portal Master Settings</h2>
          <p className="mt-1 text-sm text-slate-500">
            Configure site names, employee names, expense categories, and payment modes. Changes reflect immediately in the Add Expense form and filters.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex items-start gap-3">
          <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
            <Database className="h-5 w-5" />
          </div>
          <div className="min-w-0 text-xs space-y-1">
            <div className="font-semibold text-slate-900 text-sm">
              {portalService.isUsingFirebase() ? 'Firebase Cloud Firestore' : 'Local Browser Storage'}
            </div>
            <div className="text-slate-600 truncate">
              Signed in: <span className="font-medium text-slate-800">{currentUser.fullName}</span> ({currentUser.role})
            </div>
            <div className="text-slate-500 truncate">{currentUser.email}</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setError('');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === tab.id ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <Check className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* SITES TAB */}
      {activeTab === 'sites' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveSite}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 h-fit"
          >
            <h3 className="font-semibold text-slate-900">
              {editingSiteId ? 'Edit Site' : 'Add New Site'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Site / Venture Name *
              </label>
              <input
                type="text"
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="e.g., Highway Phase III Venture"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location (Optional)
              </label>
              <input
                type="text"
                value={siteLocation}
                onChange={(e) => setSiteLocation(e.target.value)}
                placeholder="e.g., Shamshabad"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingSiteId ? 'Update Site' : 'Add Site'}
              </button>
              {editingSiteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSiteId(null);
                    setSiteName('');
                    setSiteLocation('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Site Name</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.sites.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No sites added yet. Use the form on the left to add your first site.
                    </td>
                  </tr>
                ) : (
                  settings.sites.map((site) => (
                    <tr key={site.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{site.name}</td>
                      <td className="px-4 py-3 text-slate-600">{site.location || '—'}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await portalService.saveSite({
                              id: site.id,
                              name: site.name,
                              location: site.location,
                              isActive: !site.isActive,
                            });
                            await onRefreshSettings();
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                            site.isActive
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {site.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSiteId(site.id);
                            setSiteName(site.name);
                            setSiteLocation(site.location);
                          }}
                          title="Edit Site"
                          className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await portalService.deleteSite(site.id);
                            await onRefreshSettings();
                            notify('Site removed.');
                          }}
                          title="Delete Site"
                          className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEES TAB */}
      {activeTab === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveEmployee}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 h-fit"
          >
            <h3 className="font-semibold text-slate-900">
              {editingEmpId ? 'Edit Employee' : 'Add Employee (Paid By)'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employee Full Name *
              </label>
              <input
                type="text"
                required
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="e.g., Kiran Rao"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Designation (Optional)
              </label>
              <input
                type="text"
                value={empDesignation}
                onChange={(e) => setEmpDesignation(e.target.value)}
                placeholder="e.g., Site Supervisor"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingEmpId ? 'Update Employee' : 'Add Employee'}
              </button>
              {editingEmpId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEmpId(null);
                    setEmpName('');
                    setEmpDesignation('');
                    setEmpPhone('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Employee Name</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.employees.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No employees added yet. Add employees here to populate the Paid By dropdown.
                    </td>
                  </tr>
                ) : (
                  settings.employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{emp.name}</td>
                      <td className="px-4 py-3 text-slate-600">{emp.designation || '—'}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await portalService.saveEmployee({
                              id: emp.id,
                              name: emp.name,
                              designation: emp.designation,
                              phone: emp.phone,
                              isActive: !emp.isActive,
                            });
                            await onRefreshSettings();
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                            emp.isActive
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {emp.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmpId(emp.id);
                            setEmpName(emp.name);
                            setEmpDesignation(emp.designation);
                            setEmpPhone(emp.phone);
                          }}
                          title="Edit Employee"
                          className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await portalService.deleteEmployee(emp.id);
                            await onRefreshSettings();
                            notify('Employee removed.');
                          }}
                          title="Delete Employee"
                          className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 h-fit"
          >
            <h3 className="font-semibold text-slate-900">
              {editingCatId ? 'Edit Category' : 'Add Expense Category'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category Name *
              </label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., Equipment Rental"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chart Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  className="h-9 w-14 rounded border border-slate-300 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-600">{catColor}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingCatId ? 'Update Category' : 'Add Category'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                    setCatColor('#2563EB');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Color</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{cat.name}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-xs font-mono text-slate-600">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-slate-200"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.color}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await portalService.saveCategory({
                            id: cat.id,
                            name: cat.name,
                            color: cat.color,
                            isActive: !cat.isActive,
                          });
                          await onRefreshSettings();
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          cat.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setCatName(cat.name);
                          setCatColor(cat.color);
                        }}
                        title="Edit Category"
                        className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await portalService.deleteCategory(cat.id);
                          await onRefreshSettings();
                          notify('Category removed.');
                        }}
                        title="Delete Category"
                        className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYMENT MODES TAB */}
      {activeTab === 'payment-modes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSavePaymentMode}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 h-fit"
          >
            <h3 className="font-semibold text-slate-900">
              {editingPmId ? 'Edit Payment Mode' : 'Add Payment Mode'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mode Name *
              </label>
              <input
                type="text"
                required
                value={pmName}
                onChange={(e) => setPmName(e.target.value)}
                placeholder="e.g., NEFT / RTGS"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingPmId ? 'Update Mode' : 'Add Mode'}
              </button>
              {editingPmId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPmId(null);
                    setPmName('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Payment Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.paymentModes.map((pm) => (
                  <tr key={pm.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{pm.name}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await portalService.savePaymentMode({
                            id: pm.id,
                            name: pm.name,
                            isActive: !pm.isActive,
                          });
                          await onRefreshSettings();
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          pm.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {pm.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPmId(pm.id);
                          setPmName(pm.name);
                        }}
                        title="Edit Mode"
                        className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await portalService.deletePaymentMode(pm.id);
                          await onRefreshSettings();
                          notify('Payment mode removed.');
                        }}
                        title="Delete Mode"
                        className="inline-flex rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
