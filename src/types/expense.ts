export type NavTab = 'dashboard' | 'add-expense' | 'records' | 'reports' | 'fleet' | 'settings';

export type UserRole = 'admin' | 'manager';

export interface ManagementUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface SiteItem {
  id: string;
  name: string;
  location: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeItem {
  id: string;
  name: string;
  designation: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  color: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentModeItem {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  expenseDate: string; // YYYY-MM-DD
  siteId: string | null;
  siteName: string;
  categoryId: string | null;
  categoryName: string;
  description: string;
  amount: number;
  paidById: string | null;
  paidByName: string;
  paidTo: string;
  paymentModeId: string | null;
  paymentModeName: string;
  billReceived: boolean;
  billFilePath: string | null;
  billFileName: string | null;
  billFileType: string | null;
  billFileSize: number | null;
  remarks: string;
  createdBy: string | null;
  createdByName: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseFormInput {
  expenseDate: string;
  siteId: string;
  siteName: string;
  categoryId: string;
  categoryName: string;
  description: string;
  amount: number;
  paidById: string;
  paidByName: string;
  paidTo: string;
  paymentModeId: string;
  paymentModeName: string;
  billReceived: boolean;
  remarks: string;
  billFile?: File | null;
  removeExistingBill?: boolean;
}

export interface SettingsBundle {
  sites: SiteItem[];
  employees: EmployeeItem[];
  categories: CategoryItem[];
  paymentModes: PaymentModeItem[];
}

export type ReportRangeKey = 'today' | '7d' | '15d' | '30d' | 'custom';

export interface BreakdownItem {
  label: string;
  count: number;
  total: number;
  percentage: number;
  color?: string;
}

export interface ReportSummary {
  rangeKey: ReportRangeKey;
  title: string;
  fromDate: string;
  toDate: string;
  totalExpenses: number;
  totalTransactions: number;
  receivedBillsCount: number;
  receivedBillsTotal: number;
  pendingBillsCount: number;
  pendingBillsTotal: number;
  categoryBreakdown: BreakdownItem[];
  siteBreakdown: BreakdownItem[];
  paidByBreakdown: BreakdownItem[];
  records: ExpenseRecord[];
}
