import React, { useEffect, useMemo, useState } from 'react';
import { Fuel, Save, Upload, Eye, Download, Trash2, Zap } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import type { EmployeeItem, ManagementUser } from '../../types/expense';
import type {
  FleetPaymentMode,
  FuelRecord,
  FuelType,
  VehicleRecord,
} from '../../types/fleet';
import { calculateFuelMetrics, getCurrentMonthRange } from '../../utils/fleetCalculations';
import { formatDisplayDate, formatINR, getTodayISO } from '../../utils/format';
import { FleetFileModal } from './FleetFileModal';

interface FuelManagementTabProps {
  vehicles: VehicleRecord[];
  fuelRecords: FuelRecord[];
  employees: EmployeeItem[];
  currentUser: ManagementUser;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const FUEL_TYPES: FuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric'];
const MODES: FleetPaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

export const FuelManagementTab: React.FC<FuelManagementTabProps> = ({
  vehicles,
  fuelRecords,
  employees,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || '');
  const [fillingDate, setFillingDate] = useState(getTodayISO());
  const [fuelType, setFuelType] = useState<FuelType>(vehicles[0]?.fuelType || 'Diesel');
  const [prevOdo, setPrevOdo] = useState('0');
  const [currOdo, setCurrOdo] = useState('');
  const [quantity, setQuantity] = useState('');
  const [ratePerUnit, setRatePerUnit] = useState('');
  const [stationName, setStationName] = useState('');
  const [paymentMode, setPaymentMode] = useState<FleetPaymentMode>('UPI');
  const [paidBy, setPaidBy] = useState(currentUser.fullName || employees[0]?.name || '');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [previewFile, setPreviewFile] = useState<{
    filePath: string;
    fileName: string;
    fileType?: string | null;
    subtitle?: string;
  } | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) || vehicles[0];

  // Auto-sync fuel type and latest odometer reading when vehicle changes
  useEffect(() => {
    if (!selectedVehicle) return;
    setFuelType(selectedVehicle.fuelType);
    const latest = fuelRecords
      .filter((f) => f.vehicleId === selectedVehicle.id)
      .sort((a, b) => b.currentOdometer - a.currentOdometer)[0];
    setPrevOdo(latest ? String(latest.currentOdometer) : '0');
  }, [selectedVehicle?.id, selectedVehicle?.fuelType, fuelRecords]);

  const liveMetrics = useMemo(() => {
    return calculateFuelMetrics({
      currentOdometer: Number(currOdo || 0),
      previousOdometer: Number(prevOdo || 0),
      quantity: Number(quantity || 0),
      ratePerUnit: Number(ratePerUnit || 0),
    });
  }, [currOdo, prevOdo, quantity, ratePerUnit]);

  const monthlyStats = useMemo(() => {
    const { fromDate, toDate } = getCurrentMonthRange();
    const monthRows = fuelRecords.filter(
      (f) => f.fillingDate >= fromDate && f.fillingDate <= toDate,
    );
    const litres = monthRows
      .filter((f) => f.fuelType !== 'Electric')
      .reduce((s, f) => s + f.quantity, 0);
    const kwh = monthRows
      .filter((f) => f.fuelType === 'Electric')
      .reduce((s, f) => s + f.quantity, 0);
    const cost = monthRows.reduce((s, f) => s + f.totalCost, 0);
    const dist = monthRows.reduce((s, f) => s + f.distanceTravelled, 0);
    const totalQty = litres + kwh;
    return {
      litres: Number(litres.toFixed(2)),
      kwh: Number(kwh.toFixed(2)),
      cost,
      avgMileage: totalQty > 0 && dist > 0 ? Number((dist / totalQty).toFixed(2)) : 0,
    };
  }, [fuelRecords]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) {
      onNotify('Please register a vehicle first.', true);
      return;
    }
    const duplicate = fuelRecords.find(
      (f) =>
        f.vehicleId === selectedVehicle.id &&
        f.fillingDate === fillingDate &&
        f.currentOdometer === Number(currOdo),
    );
    if (duplicate) {
      onNotify('A fuel log with the same vehicle, date, and odometer already exists.', true);
      return;
    }

    setSaving(true);
    try {
      await fleetService.createFuelRecord(
        {
          vehicle: selectedVehicle,
          fillingDate,
          fuelType,
          currentOdometer: Number(currOdo),
          previousOdometer: Number(prevOdo),
          quantity: Number(quantity),
          ratePerUnit: Number(ratePerUnit),
          stationName,
          paymentMode,
          paidBy,
          billFile,
        },
        currentUser,
      );
      setCurrOdo('');
      setQuantity('');
      setRatePerUnit('');
      setStationName('');
      setBillFile(null);
      await onRefresh();
      onNotify('Fuel record saved & synced to Vehicle Expenses.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save fuel log.', true);
    } finally {
      setSaving(false);
    }
  };

  const isElectric = fuelType === 'Electric';
  const unitLabel = isElectric ? 'kWh' : 'Litres';
  const filtered = fuelRecords.filter(
    (f) => vehicleFilter === 'ALL' || f.vehicleId === vehicleFilter,
  );

  return (
    <div className="space-y-6">
      {/* Monthly Fuel Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-blue-600 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Monthly Fuel Consumption
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {monthlyStats.litres} L
          </div>
          <div className="text-xs text-slate-500">Petrol / Diesel / CNG</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-emerald-600" /> Monthly EV Consumption
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {monthlyStats.kwh} kWh
          </div>
          <div className="text-xs text-slate-500">Electric vehicle charging</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Monthly Fuel Expenditure
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(monthlyStats.cost)}
          </div>
          <div className="text-xs text-slate-500">Current calendar month</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-slate-900 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Monthly Avg Mileage
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {monthlyStats.avgMileage} km/unit
          </div>
          <div className="text-xs text-slate-500">KM/L or KM/kWh</div>
        </div>
      </div>

      {/* Fuel Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <Fuel className="h-5 w-5 text-blue-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">Record Fuel / EV Charging</h3>
            <p className="text-xs text-slate-500">
              Automatically calculates Distance, Total Fuel Cost, Mileage, and syncs a Fuel expense entry.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="fuel-vehicle" className="block text-xs font-semibold text-slate-700 mb-1">
              Select Vehicle *
            </label>
            <select
              id="fuel-vehicle"
              value={selectedVehicle?.id || ''}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber} — {v.modelName} ({v.fuelType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fuel-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Filling Date *
            </label>
            <input
              id="fuel-date"
              type="date"
              required
              value={fillingDate}
              onChange={(e) => setFillingDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="fuel-type" className="block text-xs font-semibold text-slate-700 mb-1">
              Fuel Type *
            </label>
            <select
              id="fuel-type"
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {FUEL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fuel-station" className="block text-xs font-semibold text-slate-700 mb-1">
              {isElectric ? 'Charging Station' : 'Fuel Station Name'}
            </label>
            <input
              id="fuel-station"
              type="text"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              placeholder={isElectric ? 'e.g., Tata Power EV Hub' : 'e.g., HP Petrol Bunk'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="fuel-prev-odo" className="block text-xs font-semibold text-slate-700 mb-1">
              Previous Odometer (km) *
            </label>
            <input
              id="fuel-prev-odo"
              type="number"
              min="0"
              required
              value={prevOdo}
              onChange={(e) => setPrevOdo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="fuel-curr-odo" className="block text-xs font-semibold text-slate-700 mb-1">
              Current Odometer (km) *
            </label>
            <input
              id="fuel-curr-odo"
              type="number"
              min="0"
              required
              value={currOdo}
              onChange={(e) => setCurrOdo(e.target.value)}
              placeholder="e.g., 25000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="fuel-qty" className="block text-xs font-semibold text-slate-700 mb-1">
              Quantity ({unitLabel}) *
            </label>
            <input
              id="fuel-qty"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={isElectric ? 'e.g., 28 kWh' : 'e.g., 35 L'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="fuel-rate" className="block text-xs font-semibold text-slate-700 mb-1">
              Rate per {isElectric ? 'kWh' : 'Litre'} (₹) *
            </label>
            <input
              id="fuel-rate"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={ratePerUnit}
              onChange={(e) => setRatePerUnit(e.target.value)}
              placeholder={isElectric ? 'e.g., 16' : 'e.g., 95'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Mode
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as FleetPaymentMode)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Paid By</label>
            <input
              type="text"
              required
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Upload Fuel Bill
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 cursor-pointer">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>{billFile ? billFile.name : 'Choose Fuel Receipt'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Live Auto-Calculation Strip */}
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-blue-700">Distance Travelled:</span>{' '}
            <strong className="text-blue-950 tabular-nums">
              {liveMetrics.distanceTravelled} km
            </strong>
          </div>
          <div>
            <span className="text-blue-700">Calculated Mileage:</span>{' '}
            <strong className="text-blue-950 tabular-nums">
              {liveMetrics.mileage} {isElectric ? 'km/kWh' : 'km/L'}
            </strong>
          </div>
          <div>
            <span className="text-blue-700">Total Fuel Cost:</span>{' '}
            <strong className="text-blue-950 tabular-nums">
              {formatINR(liveMetrics.totalCost)}
            </strong>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || vehicles.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Fuel Record'}
          </button>
        </div>
      </form>

      {/* Fuel Logs Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Fuel &amp; Charging Logs ({filtered.length})
          </h3>
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registrationNumber}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-100 text-left text-slate-700 font-semibold">
              <tr>
                <th className="px-3.5 py-3">Date</th>
                <th className="px-3.5 py-3">Vehicle</th>
                <th className="px-3.5 py-3">Fuel</th>
                <th className="px-3.5 py-3 text-right">Odometer</th>
                <th className="px-3.5 py-3 text-right">Distance</th>
                <th className="px-3.5 py-3 text-right">Qty</th>
                <th className="px-3.5 py-3 text-right">Mileage</th>
                <th className="px-3.5 py-3 text-right">Total Cost</th>
                <th className="px-3.5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No fuel logs recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((f) => {
                  const unit = f.fuelType === 'Electric' ? 'kWh' : 'L';
                  return (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {formatDisplayDate(f.fillingDate)}
                      </td>
                      <td className="px-3.5 py-3 font-medium text-slate-900">
                        {f.vehicleNumber}
                      </td>
                      <td className="px-3.5 py-3">{f.fuelType}</td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-xs text-slate-600">
                        {f.previousOdometer} → {f.currentOdometer}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {f.distanceTravelled} km
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {f.quantity} {unit}
                      </td>
                      <td className="px-3.5 py-3 text-right font-medium text-emerald-700 tabular-nums">
                        {f.mileage} km/{unit}
                      </td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums">
                        {formatINR(f.totalCost)}
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap space-x-1">
                        {f.billFilePath && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewFile({
                                  filePath: f.billFilePath!,
                                  fileName: f.billFileName || 'fuel_bill',
                                  fileType: f.billFileType,
                                  subtitle: `${f.vehicleNumber} · ${formatINR(f.totalCost)}`,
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
                                  f.billFilePath!,
                                  f.billFileName || `fuel_${f.fillingDate}`,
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
                                await fleetService.deleteFuelRecord(f, currentUser);
                                await onRefresh();
                                onNotify('Fuel record deleted.');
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FleetFileModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
};
