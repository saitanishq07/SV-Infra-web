import type {
  DriverAdvanceRecord,
  ExpiryReminderItem,
  FleetBundle,
  FleetExpenseCategory,
  FleetReportSummary,
  FuelRecord,
  VehicleExpenseRecord,
  VehicleRecord,
  VehicleWiseSummary,
} from '../types/fleet';
import { getTodayISO } from './format';

export const FLEET_EXPENSE_CATEGORIES: FleetExpenseCategory[] = [
  'Fuel',
  'Driver Advance',
  'Driver Salary',
  'Vehicle Maintenance',
  'Repairs',
  'Insurance',
  'Vehicle Servicing',
  'Tolls',
  'Parking',
  'Other Expenses',
];

export const FLEET_CATEGORY_COLORS: Record<FleetExpenseCategory, string> = {
  Fuel: '#2563EB',
  'Driver Advance': '#7C3AED',
  'Driver Salary': '#0EA5E9',
  'Vehicle Maintenance': '#F59E0B',
  Repairs: '#EF4444',
  Insurance: '#10B981',
  'Vehicle Servicing': '#D97706',
  Tolls: '#6366F1',
  Parking: '#14B8A6',
  'Other Expenses': '#64748B',
};

export function getCurrentMonthRange(referenceDateISO: string = getTodayISO()): {
  monthKey: string;
  fromDate: string;
  toDate: string;
} {
  const [y, m] = referenceDateISO.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const monthStr = String(m).padStart(2, '0');
  return {
    monthKey: `${y}-${monthStr}`,
    fromDate: `${y}-${monthStr}-01`,
    toDate: `${y}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getMonthRange(monthKey: string): { fromDate: string; toDate: string } {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) {
    const cur = getCurrentMonthRange();
    return { fromDate: cur.fromDate, toDate: cur.toDate };
  }
  const lastDay = new Date(y, m, 0).getDate();
  return {
    fromDate: `${y}-${String(m).padStart(2, '0')}-01`,
    toDate: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function calculateFuelMetrics(params: {
  currentOdometer: number;
  previousOdometer: number;
  quantity: number;
  ratePerUnit: number;
  manualTotalCost?: number;
}): {
  distanceTravelled: number;
  totalCost: number;
  mileage: number;
} {
  const distanceTravelled = Math.max(
    0,
    Number((params.currentOdometer - params.previousOdometer).toFixed(2)),
  );
  const computedCost = Number((params.quantity * params.ratePerUnit).toFixed(2));
  const totalCost =
    params.manualTotalCost && params.manualTotalCost > 0
      ? Number(params.manualTotalCost.toFixed(2))
      : computedCost;
  const mileage =
    params.quantity > 0 && distanceTravelled > 0
      ? Number((distanceTravelled / params.quantity).toFixed(2))
      : 0;
  return { distanceTravelled, totalCost, mileage };
}

function isWithinRange(dateStr: string, fromDate: string, toDate: string): boolean {
  if (!dateStr) return false;
  if (fromDate && dateStr < fromDate) return false;
  if (toDate && dateStr > toDate) return false;
  return true;
}

function isMaintenanceCategory(cat: FleetExpenseCategory): boolean {
  return (
    cat === 'Vehicle Maintenance' ||
    cat === 'Repairs' ||
    cat === 'Vehicle Servicing'
  );
}

/**
 * Computes net vehicle expenditure preventing double counting:
 * - Approved/Pending operational expenses (excluding 'Driver Advance' ledger entries if tracked via driver_advances,
 *   or only counting non-rejected expenses).
 * - Specifically, Driver Advances from `driver_advances` only contribute their unadjusted `outstandingBalance`
 *   (advanceAmount - recoveredAmount), so any advance adjusted against an already recorded Fuel/Maintenance expense
 *   is never double-counted.
 */
export interface FleetDashboardKPIs {
  totalVehicles: number;
  activeVehicles: number;
  maintenanceVehicles: number;
  monthlyTotalExpenses: number;
  monthlyFuelExpenses: number;
  monthlyDriverAdvancesNet: number;
  monthlyGrossAdvances: number;
  monthlyMaintenanceExpenses: number;
  monthlyOtherExpenses: number;
  totalOutstandingAdvances: number;
}

export function computeFleetDashboardKPIs(
  bundle: FleetBundle,
  referenceDateISO: string = getTodayISO(),
): FleetDashboardKPIs {
  const { fromDate, toDate } = getCurrentMonthRange(referenceDateISO);

  const activeExpenses = bundle.expenses.filter(
    (e) => e.approvalStatus !== 'Rejected' && isWithinRange(e.expenseDate, fromDate, toDate),
  );
  const monthAdvances = bundle.advances.filter((a) =>
    isWithinRange(a.advanceDate, fromDate, toDate),
  );

  let monthlyFuelExpenses = 0;
  let monthlyMaintenanceExpenses = 0;
  let monthlyOtherExpenses = 0;
  let directAdvanceExpenses = 0;

  for (const exp of activeExpenses) {
    if (exp.category === 'Fuel') {
      monthlyFuelExpenses += exp.amount;
    } else if (isMaintenanceCategory(exp.category)) {
      monthlyMaintenanceExpenses += exp.amount;
    } else if (exp.category === 'Driver Advance') {
      directAdvanceExpenses += exp.amount;
    } else {
      monthlyOtherExpenses += exp.amount;
    }
  }

  const monthlyGrossAdvances =
    monthAdvances.reduce((sum, a) => sum + Number(a.advanceAmount || 0), 0) +
    directAdvanceExpenses;
  const monthlyOutstandingAdvances =
    monthAdvances.reduce((sum, a) => sum + Math.max(0, Number(a.outstandingBalance || 0)), 0) +
    directAdvanceExpenses;

  const totalOutstandingAdvances = bundle.advances.reduce(
    (sum, a) => sum + Math.max(0, Number(a.outstandingBalance || 0)),
    0,
  );

  const monthlyTotalExpenses =
    monthlyFuelExpenses +
    monthlyMaintenanceExpenses +
    monthlyOtherExpenses +
    monthlyOutstandingAdvances;

  return {
    totalVehicles: bundle.vehicles.length,
    activeVehicles: bundle.vehicles.filter((v) => v.status === 'Active').length,
    maintenanceVehicles: bundle.vehicles.filter((v) => v.status === 'Under Maintenance').length,
    monthlyTotalExpenses,
    monthlyFuelExpenses,
    monthlyDriverAdvancesNet: monthlyOutstandingAdvances,
    monthlyGrossAdvances,
    monthlyMaintenanceExpenses,
    monthlyOtherExpenses,
    totalOutstandingAdvances,
  };
}

export function buildVehicleWiseSummary(params: {
  vehicles: VehicleRecord[];
  expenses: VehicleExpenseRecord[];
  fuelRecords: FuelRecord[];
  advances: DriverAdvanceRecord[];
  fromDate?: string;
  toDate?: string;
  vehicleId?: string;
  category?: FleetExpenseCategory | 'ALL';
  driverId?: string;
}): VehicleWiseSummary[] {
  const from = params.fromDate || '';
  const to = params.toDate || '';

  const targetVehicles =
    params.vehicleId && params.vehicleId !== 'ALL'
      ? params.vehicles.filter((v) => v.id === params.vehicleId)
      : params.vehicles;

  const filteredVehicles =
    params.driverId && params.driverId !== 'ALL'
      ? targetVehicles.filter((v) => v.assignedDriverId === params.driverId)
      : targetVehicles;

  return filteredVehicles.map((v) => {
    const vExpenses = params.expenses.filter((e) => {
      if (e.vehicleId !== v.id) return false;
      if (e.approvalStatus === 'Rejected') return false;
      if (!isWithinRange(e.expenseDate, from, to)) return false;
      if (params.category && params.category !== 'ALL' && e.category !== params.category) return false;
      if (params.driverId && params.driverId !== 'ALL' && e.driverId && e.driverId !== params.driverId) {
        return false;
      }
      return true;
    });

    const vFuel = params.fuelRecords.filter(
      (f) => f.vehicleId === v.id && isWithinRange(f.fillingDate, from, to),
    );

    const includeAdvances =
      !params.category || params.category === 'ALL' || params.category === 'Driver Advance';

    const vAdvances = includeAdvances
      ? params.advances.filter((a) => {
          if (a.vehicleId !== v.id) return false;
          if (!isWithinRange(a.advanceDate, from, to)) return false;
          if (params.driverId && params.driverId !== 'ALL' && a.driverId !== params.driverId) {
            return false;
          }
          return true;
        })
      : [];

    let fuelExpenses = 0;
    let directAdvanceExpenses = 0;
    let driverSalary = 0;
    let maintenanceExpenses = 0;
    let insuranceExpenses = 0;
    let tollsAndParking = 0;
    let otherExpenses = 0;

    for (const exp of vExpenses) {
      switch (exp.category) {
        case 'Fuel':
          fuelExpenses += exp.amount;
          break;
        case 'Driver Advance':
          directAdvanceExpenses += exp.amount;
          break;
        case 'Driver Salary':
          driverSalary += exp.amount;
          break;
        case 'Vehicle Maintenance':
        case 'Repairs':
        case 'Vehicle Servicing':
          maintenanceExpenses += exp.amount;
          break;
        case 'Insurance':
          insuranceExpenses += exp.amount;
          break;
        case 'Tolls':
        case 'Parking':
          tollsAndParking += exp.amount;
          break;
        default:
          otherExpenses += exp.amount;
      }
    }

    const grossAdvancesFromLedger = vAdvances.reduce((s, a) => s + a.advanceAmount, 0);
    const adjustedAdvances = vAdvances.reduce((s, a) => s + a.recoveredAmount, 0);
    const netAdvanceFromLedger = vAdvances.reduce(
      (s, a) => s + Math.max(0, a.outstandingBalance),
      0,
    );

    const grossAdvances = grossAdvancesFromLedger + directAdvanceExpenses;
    const netDriverAdvances = netAdvanceFromLedger + directAdvanceExpenses;

    const totalExpenditure =
      fuelExpenses +
      netDriverAdvances +
      driverSalary +
      maintenanceExpenses +
      insuranceExpenses +
      tollsAndParking +
      otherExpenses;

    const fuelLitres = vFuel
      .filter((f) => f.fuelType !== 'Electric')
      .reduce((s, f) => s + f.quantity, 0);
    const electricKwh = vFuel
      .filter((f) => f.fuelType === 'Electric')
      .reduce((s, f) => s + f.quantity, 0);
    const distanceTravelled = vFuel.reduce((s, f) => s + f.distanceTravelled, 0);
    const totalEnergyQty = fuelLitres + electricKwh;
    const averageMileage =
      totalEnergyQty > 0 && distanceTravelled > 0
        ? Number((distanceTravelled / totalEnergyQty).toFixed(2))
        : 0;

    return {
      vehicleId: v.id,
      vehicleNumber: v.registrationNumber,
      vehicleName: v.modelName,
      vehicleType: v.vehicleType,
      driverName: v.assignedDriverName || 'Unassigned',
      fuelExpenses,
      grossAdvances,
      adjustedAdvances,
      netDriverAdvances,
      driverSalary,
      maintenanceExpenses,
      insuranceExpenses,
      tollsAndParking,
      otherExpenses,
      totalExpenditure,
      fuelLitres,
      electricKwh,
      distanceTravelled,
      averageMileage,
      transactionCount: vExpenses.length + vAdvances.length,
    };
  });
}

export function buildFleetReportSummary(
  bundle: FleetBundle,
  fromDate: string,
  toDate: string,
  title: string,
): FleetReportSummary {
  const expenses = bundle.expenses
    .filter((e) => e.approvalStatus !== 'Rejected' && isWithinRange(e.expenseDate, fromDate, toDate))
    .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));

  const fuelRecords = bundle.fuelRecords
    .filter((f) => isWithinRange(f.fillingDate, fromDate, toDate))
    .sort((a, b) => b.fillingDate.localeCompare(a.fillingDate));

  const advances = bundle.advances
    .filter((a) => isWithinRange(a.advanceDate, fromDate, toDate))
    .sort((a, b) => b.advanceDate.localeCompare(a.advanceDate));

  const vehicleSummaries = buildVehicleWiseSummary({
    vehicles: bundle.vehicles,
    expenses,
    fuelRecords,
    advances,
    fromDate,
    toDate,
  });

  const totalFuelExpenses = expenses
    .filter((e) => e.category === 'Fuel')
    .reduce((s, e) => s + e.amount, 0);
  const totalMaintenanceExpenses = expenses
    .filter((e) => isMaintenanceCategory(e.category))
    .reduce((s, e) => s + e.amount, 0);
  const directAdvanceExpenses = expenses
    .filter((e) => e.category === 'Driver Advance')
    .reduce((s, e) => s + e.amount, 0);
  const totalOtherExpenses = expenses
    .filter(
      (e) =>
        e.category !== 'Fuel' &&
        !isMaintenanceCategory(e.category) &&
        e.category !== 'Driver Advance',
    )
    .reduce((s, e) => s + e.amount, 0);

  const totalGrossAdvances =
    advances.reduce((s, a) => s + a.advanceAmount, 0) + directAdvanceExpenses;
  const totalAdjustedAdvances = advances.reduce((s, a) => s + a.recoveredAmount, 0);
  const totalOutstandingAdvances =
    advances.reduce((s, a) => s + Math.max(0, a.outstandingBalance), 0) +
    directAdvanceExpenses;

  const totalVehicleExpenses =
    totalFuelExpenses +
    totalMaintenanceExpenses +
    totalOtherExpenses +
    totalOutstandingAdvances;

  const totalFuelLitres = fuelRecords
    .filter((f) => f.fuelType !== 'Electric')
    .reduce((s, f) => s + f.quantity, 0);
  const totalElectricKwh = fuelRecords
    .filter((f) => f.fuelType === 'Electric')
    .reduce((s, f) => s + f.quantity, 0);
  const totalDistanceKm = fuelRecords.reduce((s, f) => s + f.distanceTravelled, 0);
  const totalEnergy = totalFuelLitres + totalElectricKwh;
  const overallAverageMileage =
    totalEnergy > 0 && totalDistanceKm > 0
      ? Number((totalDistanceKm / totalEnergy).toFixed(2))
      : 0;

  const catMap = new Map<string, { count: number; total: number }>();
  for (const e of expenses) {
    if (e.category === 'Driver Advance') continue;
    const cur = catMap.get(e.category) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += e.amount;
    catMap.set(e.category, cur);
  }
  if (totalOutstandingAdvances > 0) {
    catMap.set('Driver Advance (Net Outstanding)', {
      count: advances.filter((a) => a.outstandingBalance > 0).length,
      total: totalOutstandingAdvances,
    });
  }

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, stats]) => ({
      category,
      count: stats.count,
      total: stats.total,
      percentage: totalVehicleExpenses > 0 ? (stats.total / totalVehicleExpenses) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    title,
    fromDate,
    toDate,
    totalVehicleExpenses,
    totalFuelExpenses,
    totalGrossAdvances,
    totalAdjustedAdvances,
    totalOutstandingAdvances,
    totalMaintenanceExpenses,
    totalOtherExpenses,
    totalFuelLitres,
    totalElectricKwh,
    totalDistanceKm,
    overallAverageMileage,
    vehicleSummaries,
    categoryBreakdown,
    expenses,
    fuelRecords,
    advances,
  };
}

export function computeDaysRemaining(expiryDateISO: string, referenceISO: string = getTodayISO()): number {
  const [ey, em, ed] = expiryDateISO.split('-').map(Number);
  const [ry, rm, rd] = referenceISO.split('-').map(Number);
  const exp = new Date(ey, em - 1, ed);
  const ref = new Date(ry, rm - 1, rd);
  return Math.round((exp.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeExpiryReminders(
  bundle: FleetBundle,
  referenceDateISO: string = getTodayISO(),
  warningDaysThreshold: number = 30,
): ExpiryReminderItem[] {
  const reminders: ExpiryReminderItem[] = [];

  const classify = (days: number): 'expired' | 'expiring-soon' | 'valid' => {
    if (days < 0) return 'expired';
    if (days <= warningDaysThreshold) return 'expiring-soon';
    return 'valid';
  };

  for (const v of bundle.vehicles) {
    const checks: Array<{ label: ExpiryReminderItem['reminderType']; date: string }> = [
      { label: 'Insurance', date: v.insuranceExpiry },
      { label: 'PUC', date: v.pucExpiry },
      { label: 'Registration Certificate', date: v.rcExpiry },
      { label: 'Scheduled Servicing', date: v.nextServiceDate },
    ];
    for (const c of checks) {
      if (!c.date) continue;
      const days = computeDaysRemaining(c.date, referenceDateISO);
      reminders.push({
        id: `veh-${v.id}-${c.label}`,
        vehicleId: v.id,
        vehicleNumber: v.registrationNumber,
        vehicleName: v.modelName,
        reminderType: c.label,
        expiryDate: c.date,
        daysRemaining: days,
        severity: classify(days),
        source: 'vehicle',
      });
    }
  }

  for (const doc of bundle.documents) {
    if (!doc.expiryDate) continue;
    const veh = bundle.vehicles.find((v) => v.id === doc.vehicleId);
    const days = computeDaysRemaining(doc.expiryDate, referenceDateISO);
    reminders.push({
      id: `doc-${doc.id}`,
      vehicleId: doc.vehicleId,
      vehicleNumber: doc.vehicleNumber,
      vehicleName: veh?.modelName || '',
      reminderType: doc.documentType,
      expiryDate: doc.expiryDate,
      daysRemaining: days,
      severity: classify(days),
      source: 'document',
    });
  }

  return reminders.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function findDuplicateVehicleExpense(
  candidate: {
    vehicleId: string;
    expenseDate: string;
    category: FleetExpenseCategory;
    amount: number;
    description: string;
  },
  existing: VehicleExpenseRecord[],
  excludeId?: string,
): VehicleExpenseRecord | undefined {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const amt = Number(Number(candidate.amount).toFixed(2));
  return existing.find((r) => {
    if (excludeId && r.id === excludeId) return false;
    return (
      r.vehicleId === candidate.vehicleId &&
      r.expenseDate === candidate.expenseDate &&
      r.category === candidate.category &&
      Number(Number(r.amount).toFixed(2)) === amt &&
      norm(r.description) === norm(candidate.description)
    );
  });
}
