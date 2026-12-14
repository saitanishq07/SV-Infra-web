import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { FleetBundle } from '../types/fleet';
import {
  buildFleetReportSummary,
  buildVehicleWiseSummary,
  calculateFuelMetrics,
  computeExpiryReminders,
  computeFleetDashboardKPIs,
} from '../utils/fleetCalculations';
import { buildFleetExcelBuffer, buildFleetPdfDoc } from '../utils/fleetExport';

const TEST_BUNDLE: FleetBundle = {
  drivers: [
    {
      id: 'd1',
      name: 'Kiran Reddy',
      phone: '9999999999',
      licenseNumber: 'TS09-123',
      licenseExpiry: '2028-01-01',
      status: 'Active',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
  ],
  vehicles: [
    {
      id: 'v1',
      registrationNumber: 'TS 10 AB 1234',
      modelName: 'Tata Tipper',
      vehicleType: 'Truck',
      ownership: 'Company Owned',
      purchaseDate: '2025-01-01',
      assignedDriverId: 'd1',
      assignedDriverName: 'Kiran Reddy',
      fuelType: 'Diesel',
      insuranceExpiry: '2026-12-20', // expiring in 6 days from 2026-12-14
      pucExpiry: '2026-12-01', // expired 13 days ago from 2026-12-14
      rcExpiry: '2030-01-01',
      nextServiceDate: '2027-02-01',
      status: 'Active',
      imageFilePath: null,
      imageFileName: null,
      notes: '',
      createdBy: 'u1',
      createdAt: '',
      updatedAt: '',
    },
  ],
  fuelRecords: [
    {
      id: 'f1',
      vehicleId: 'v1',
      vehicleNumber: 'TS 10 AB 1234',
      vehicleName: 'Tata Tipper',
      fillingDate: '2026-12-10',
      fuelType: 'Diesel',
      previousOdometer: 1000,
      currentOdometer: 1480,
      distanceTravelled: 480,
      quantity: 40,
      ratePerUnit: 95,
      totalCost: 3800,
      mileage: 12,
      stationName: 'HP Pump',
      paymentMode: 'UPI',
      paidBy: 'Kiran Reddy',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      linkedExpenseId: 'e1',
      createdBy: 'u1',
      createdByName: 'Admin',
      createdAt: '',
      updatedAt: '',
    },
  ],
  expenses: [
    {
      id: 'e1',
      vehicleId: 'v1',
      vehicleNumber: 'TS 10 AB 1234',
      vehicleName: 'Tata Tipper',
      category: 'Fuel',
      expenseDate: '2026-12-10',
      amount: 3800,
      paymentMode: 'UPI',
      paidBy: 'Kiran Reddy',
      driverId: 'd1',
      driverName: 'Kiran Reddy',
      description: 'Diesel 40L',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: '',
      approvalStatus: 'Approved',
      approvedBy: 'u1',
      approvedByName: 'Admin',
      approvedAt: '',
      fuelRecordId: 'f1',
      createdBy: 'u1',
      createdByName: 'Admin',
      updatedBy: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'e2',
      vehicleId: 'v1',
      vehicleNumber: 'TS 10 AB 1234',
      vehicleName: 'Tata Tipper',
      category: 'Vehicle Maintenance',
      expenseDate: '2026-12-12',
      amount: 2500,
      paymentMode: 'Cash',
      paidBy: 'Admin',
      driverId: 'd1',
      driverName: 'Kiran Reddy',
      description: 'Oil & Filter Service',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: '',
      approvalStatus: 'Approved',
      approvedBy: 'u1',
      approvedByName: 'Admin',
      approvedAt: '',
      fuelRecordId: null,
      createdBy: 'u1',
      createdByName: 'Admin',
      updatedBy: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'e3',
      vehicleId: 'v1',
      vehicleNumber: 'TS 10 AB 1234',
      vehicleName: 'Tata Tipper',
      category: 'Tolls',
      expenseDate: '2026-12-13',
      amount: 450,
      paymentMode: 'UPI',
      paidBy: 'Kiran Reddy',
      driverId: 'd1',
      driverName: 'Kiran Reddy',
      description: 'ORR Toll',
      billFilePath: null,
      billFileName: null,
      billFileType: null,
      billFileSize: null,
      remarks: '',
      approvalStatus: 'Approved',
      approvedBy: 'u1',
      approvedByName: 'Admin',
      approvedAt: '',
      fuelRecordId: null,
      createdBy: 'u1',
      createdByName: 'Admin',
      updatedBy: 'u1',
      createdAt: '',
      updatedAt: '',
    },
  ],
  advances: [
    {
      id: 'a1',
      driverId: 'd1',
      driverName: 'Kiran Reddy',
      vehicleId: 'v1',
      vehicleNumber: 'TS 10 AB 1234',
      advanceDate: '2026-12-09',
      advanceAmount: 5000,
      recoveredAmount: 3800, // Adjusted against ₹3,800 fuel expense e1
      outstandingBalance: 1200,
      paymentMode: 'UPI',
      purpose: 'Trip advance',
      proofFilePath: null,
      proofFileName: null,
      proofFileType: null,
      proofFileSize: null,
      status: 'Partially Settled',
      adjustedExpenseId: 'e1',
      adjustmentNotes: 'Adjusted against fuel bill',
      remarks: '',
      createdBy: 'u1',
      createdByName: 'Admin',
      updatedBy: 'u1',
      createdAt: '',
      updatedAt: '',
    },
  ],
  documents: [],
  approvals: [],
};

describe('Vehicle & Fleet Calculations and Exports', () => {
  it('computes fuel distance, total cost, and mileage for Petrol/Diesel and Electric kWh', () => {
    const diesel = calculateFuelMetrics({
      previousOdometer: 1000,
      currentOdometer: 1480,
      quantity: 40,
      ratePerUnit: 95,
    });
    expect(diesel.distanceTravelled).toBe(480);
    expect(diesel.totalCost).toBe(3800);
    expect(diesel.mileage).toBe(12);

    const ev = calculateFuelMetrics({
      previousOdometer: 5000,
      currentOdometer: 5210,
      quantity: 30,
      ratePerUnit: 15,
    });
    expect(ev.distanceTravelled).toBe(210);
    expect(ev.totalCost).toBe(450);
    expect(ev.mileage).toBe(7);
  });

  it('prevents double counting when driver advances are adjusted against recorded expenses', () => {
    const kpis = computeFleetDashboardKPIs(TEST_BUNDLE, '2026-12-14');
    // Fuel (3800) + Maintenance (2500) + Tolls (450) + Outstanding Advance (1200) = 7950
    // Must NOT include the 3800 adjusted advance twice!
    expect(kpis.monthlyFuelExpenses).toBe(3800);
    expect(kpis.monthlyMaintenanceExpenses).toBe(2500);
    expect(kpis.monthlyOtherExpenses).toBe(450);
    expect(kpis.monthlyDriverAdvancesNet).toBe(1200);
    expect(kpis.monthlyGrossAdvances).toBe(5000);
    expect(kpis.monthlyTotalExpenses).toBe(7950);

    const vehicleSummaries = buildVehicleWiseSummary({
      vehicles: TEST_BUNDLE.vehicles,
      expenses: TEST_BUNDLE.expenses,
      fuelRecords: TEST_BUNDLE.fuelRecords,
      advances: TEST_BUNDLE.advances,
      fromDate: '2026-12-01',
      toDate: '2026-12-31',
    });
    expect(vehicleSummaries).toHaveLength(1);
    expect(vehicleSummaries[0]).toMatchObject({
      vehicleNumber: 'TS 10 AB 1234',
      fuelExpenses: 3800,
      grossAdvances: 5000,
      adjustedAdvances: 3800,
      netDriverAdvances: 1200,
      maintenanceExpenses: 2500,
      tollsAndParking: 450,
      totalExpenditure: 7950,
      averageMileage: 12,
    });
  });

  it('computes document and servicing expiry alerts accurately', () => {
    const reminders = computeExpiryReminders(TEST_BUNDLE, '2026-12-14');
    const puc = reminders.find((r) => r.reminderType === 'PUC');
    const ins = reminders.find((r) => r.reminderType === 'Insurance');
    const rc = reminders.find((r) => r.reminderType === 'Registration Certificate');
    expect(puc?.severity).toBe('expired');
    expect(puc?.daysRemaining).toBe(-13);
    expect(ins?.severity).toBe('expiring-soon');
    expect(ins?.daysRemaining).toBe(6);
    expect(rc?.severity).toBe('valid');
  });

  it('generates multi-sheet Fleet Excel and PDF reports cleanly', async () => {
    const summary = buildFleetReportSummary(
      TEST_BUNDLE,
      '2026-12-01',
      '2026-12-31',
      'Monthly Fleet Expense Report (2026-12)',
    );
    expect(summary.totalVehicleExpenses).toBe(7950);

    const xlsxBuffer = await buildFleetExcelBuffer(summary);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuffer);
    expect(wb.getWorksheet('Vehicle Summary')).toBeDefined();
    expect(wb.getWorksheet('Fuel & Mileage')).toBeDefined();
    expect(wb.getWorksheet('Driver Advances')).toBeDefined();
    expect(wb.getWorksheet('Expense Ledger')).toBeDefined();

    const pdfDoc = buildFleetPdfDoc(summary);
    expect(pdfDoc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });
});
