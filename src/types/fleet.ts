export type VehicleType = 'Car' | 'Bike' | 'SUV' | 'Pickup' | 'Truck' | 'Other';
export type VehicleOwnership = 'Company Owned' | 'Rental';
export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric';
export type VehicleStatus = 'Active' | 'Inactive' | 'Under Maintenance';

export type FleetExpenseCategory =
  | 'Fuel'
  | 'Driver Advance'
  | 'Driver Salary'
  | 'Vehicle Maintenance'
  | 'Repairs'
  | 'Insurance'
  | 'Vehicle Servicing'
  | 'Tolls'
  | 'Parking'
  | 'Other Expenses';

export type FleetPaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type AdvanceStatus = 'Pending' | 'Partially Settled' | 'Settled';
export type VehicleDocumentType =
  | 'Insurance'
  | 'PUC'
  | 'Registration Certificate'
  | 'Service Schedule'
  | 'Permit / Fitness'
  | 'Other';

export interface DriverRecord {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string; // YYYY-MM-DD or ''
  status: 'Active' | 'Inactive';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleRecord {
  id: string;
  registrationNumber: string;
  modelName: string;
  vehicleType: VehicleType;
  ownership: VehicleOwnership;
  purchaseDate: string; // YYYY-MM-DD
  assignedDriverId: string | null;
  assignedDriverName: string;
  fuelType: FuelType;
  insuranceExpiry: string;
  pucExpiry: string;
  rcExpiry: string;
  nextServiceDate: string;
  status: VehicleStatus;
  imageFilePath: string | null;
  imageFileName: string | null;
  notes: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleExpenseRecord {
  id: string;
  vehicleId: string;
  vehicleNumber: string;
  vehicleName: string;
  category: FleetExpenseCategory;
  expenseDate: string; // YYYY-MM-DD
  amount: number;
  paymentMode: FleetPaymentMode;
  paidBy: string;
  driverId: string | null;
  driverName: string;
  description: string;
  billFilePath: string | null;
  billFileName: string | null;
  billFileType: string | null;
  billFileSize: number | null;
  remarks: string;
  approvalStatus: ApprovalStatus;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  fuelRecordId: string | null;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FuelRecord {
  id: string;
  vehicleId: string;
  vehicleNumber: string;
  vehicleName: string;
  fillingDate: string; // YYYY-MM-DD
  fuelType: FuelType;
  currentOdometer: number;
  previousOdometer: number;
  distanceTravelled: number;
  quantity: number; // Litres or kWh for Electric
  ratePerUnit: number;
  totalCost: number;
  mileage: number; // km/L or km/kWh
  stationName: string;
  paymentMode: FleetPaymentMode;
  paidBy: string;
  billFilePath: string | null;
  billFileName: string | null;
  billFileType: string | null;
  billFileSize: number | null;
  linkedExpenseId: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DriverAdvanceRecord {
  id: string;
  driverId: string;
  driverName: string;
  vehicleId: string | null;
  vehicleNumber: string;
  advanceDate: string; // YYYY-MM-DD
  advanceAmount: number;
  recoveredAmount: number;
  outstandingBalance: number;
  paymentMode: FleetPaymentMode;
  purpose: string;
  proofFilePath: string | null;
  proofFileName: string | null;
  proofFileType: string | null;
  proofFileSize: number | null;
  status: AdvanceStatus;
  adjustedExpenseId: string | null;
  adjustmentNotes: string;
  remarks: string;
  createdBy: string;
  createdByName: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleDocumentRecord {
  id: string;
  vehicleId: string;
  vehicleNumber: string;
  documentType: VehicleDocumentType;
  documentNumber: string;
  issueDate: string;
  expiryDate: string;
  filePath: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  remarks: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseApprovalRecord {
  id: string;
  expenseId: string;
  vehicleId: string;
  vehicleNumber: string;
  status: ApprovalStatus;
  reviewedBy: string;
  reviewedByName: string;
  comment: string;
  reviewedAt: string;
}

export interface FleetBundle {
  vehicles: VehicleRecord[];
  drivers: DriverRecord[];
  expenses: VehicleExpenseRecord[];
  fuelRecords: FuelRecord[];
  advances: DriverAdvanceRecord[];
  documents: VehicleDocumentRecord[];
  approvals: ExpenseApprovalRecord[];
}

export interface ExpiryReminderItem {
  id: string;
  vehicleId: string;
  vehicleNumber: string;
  vehicleName: string;
  reminderType: 'Insurance' | 'PUC' | 'Registration Certificate' | 'Scheduled Servicing' | string;
  expiryDate: string;
  daysRemaining: number;
  severity: 'expired' | 'expiring-soon' | 'valid';
  source: 'vehicle' | 'document';
}

export interface VehicleWiseSummary {
  vehicleId: string;
  vehicleNumber: string;
  vehicleName: string;
  vehicleType: string;
  driverName: string;
  fuelExpenses: number;
  grossAdvances: number;
  adjustedAdvances: number;
  netDriverAdvances: number;
  driverSalary: number;
  maintenanceExpenses: number;
  insuranceExpenses: number;
  tollsAndParking: number;
  otherExpenses: number;
  totalExpenditure: number;
  fuelLitres: number;
  electricKwh: number;
  distanceTravelled: number;
  averageMileage: number;
  transactionCount: number;
}

export interface FleetReportSummary {
  title: string;
  fromDate: string;
  toDate: string;
  totalVehicleExpenses: number;
  totalFuelExpenses: number;
  totalGrossAdvances: number;
  totalAdjustedAdvances: number;
  totalOutstandingAdvances: number;
  totalMaintenanceExpenses: number;
  totalOtherExpenses: number;
  totalFuelLitres: number;
  totalElectricKwh: number;
  totalDistanceKm: number;
  overallAverageMileage: number;
  vehicleSummaries: VehicleWiseSummary[];
  categoryBreakdown: Array<{ category: string; count: number; total: number; percentage: number }>;
  expenses: VehicleExpenseRecord[];
  fuelRecords: FuelRecord[];
  advances: DriverAdvanceRecord[];
}
