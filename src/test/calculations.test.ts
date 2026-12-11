import { describe, expect, it } from 'vitest';
import type { CategoryItem, ExpenseFormInput, ExpenseRecord } from '../types/expense';
import {
  buildDailyTrendSeries,
  buildReportSummary,
  computeDashboardKPIs,
} from '../utils/calculations';
import { formatDisplayDate, formatExcelDate, formatINR } from '../utils/format';
import { findDuplicateExpense, validateExpenseInput } from '../utils/validation';

const CATEGORIES: CategoryItem[] = [
  { id: 'c1', name: 'Fuel', color: '#2563EB', isActive: true, createdAt: '', updatedAt: '' },
  { id: 'c2', name: 'Materials', color: '#EF4444', isActive: true, createdAt: '', updatedAt: '' },
];

const SAMPLE_RECORDS: ExpenseRecord[] = [
  {
    id: '1',
    expenseDate: '2026-12-08',
    siteId: 's1',
    siteName: 'Site A',
    categoryId: 'c1',
    categoryName: 'Fuel',
    description: 'Diesel',
    amount: 5000,
    paidById: 'e1',
    paidByName: 'Ramesh',
    paidTo: 'HP Pump',
    paymentModeId: 'p1',
    paymentModeName: 'UPI',
    billReceived: true,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: '',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-12-08T08:00:00Z',
    updatedAt: '2026-12-08T08:00:00Z',
  },
  {
    id: '2',
    expenseDate: '2026-12-03', // within 7 days of 2026-12-08 (Dec 2..Dec 8)
    siteId: 's2',
    siteName: 'Site B',
    categoryId: 'c2',
    categoryName: 'Materials',
    description: 'Cement',
    amount: 12000,
    paidById: 'e2',
    paidByName: 'Suresh',
    paidTo: 'Balaji Traders',
    paymentModeId: 'p2',
    paymentModeName: 'Cash',
    billReceived: false,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: '',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-12-03T08:00:00Z',
    updatedAt: '2026-12-03T08:00:00Z',
  },
  {
    id: '3',
    expenseDate: '2026-11-26', // within 15 days of 2026-12-08 (Nov 24..Dec 8)
    siteId: 's1',
    siteName: 'Site A',
    categoryId: 'c1',
    categoryName: 'Fuel',
    description: 'Generator Diesel',
    amount: 3000,
    paidById: 'e1',
    paidByName: 'Ramesh',
    paidTo: 'IOCL Bunk',
    paymentModeId: 'p1',
    paymentModeName: 'UPI',
    billReceived: true,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: '',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-11-26T08:00:00Z',
    updatedAt: '2026-11-26T08:00:00Z',
  },
  {
    id: '4',
    expenseDate: '2026-11-12', // within 30 days (Nov 9..Dec 8)
    siteId: 's2',
    siteName: 'Site B',
    categoryId: 'c2',
    categoryName: 'Materials',
    description: 'Steel Rods',
    amount: 20000,
    paidById: 'e2',
    paidByName: 'Suresh',
    paidTo: 'Sri Sai Steels',
    paymentModeId: 'p3',
    paymentModeName: 'Bank Transfer',
    billReceived: false,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: '',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-11-12T08:00:00Z',
    updatedAt: '2026-11-12T08:00:00Z',
  },
  {
    id: '5',
    expenseDate: '2026-10-15', // older than 30 days
    siteId: 's1',
    siteName: 'Site A',
    categoryId: 'c1',
    categoryName: 'Fuel',
    description: 'Old Fuel',
    amount: 9000,
    paidById: 'e1',
    paidByName: 'Ramesh',
    paidTo: 'Pump',
    paymentModeId: 'p2',
    paymentModeName: 'Cash',
    billReceived: true,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: '',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-10-15T08:00:00Z',
    updatedAt: '2026-10-15T08:00:00Z',
  },
];

describe('Formatters & Dashboard Calculations', () => {
  it('formats Indian Rupees and dates accurately', () => {
    expect(formatINR(124500)).toBe('₹1,24,500.00');
    expect(formatExcelDate('2026-12-08')).toBe('08/12/2026');
    expect(formatDisplayDate('2026-12-08')).toContain('2026');
  });

  it('computes Today, 7d, 15d, and 30d KPIs accurately', () => {
    const kpis = computeDashboardKPIs(SAMPLE_RECORDS, '2026-12-08');
    expect(kpis.todayTotal).toBe(5000);
    expect(kpis.todayCount).toBe(1);
    expect(kpis.last7Total).toBe(17000);
    expect(kpis.last7Count).toBe(2);
    expect(kpis.last15Total).toBe(20000);
    expect(kpis.last15Count).toBe(3);
    expect(kpis.last30Total).toBe(40000);
    expect(kpis.last30Count).toBe(4);
  });

  it('builds complete report summaries with category, site, paidBy, and bill status', () => {
    const summary = buildReportSummary(
      SAMPLE_RECORDS,
      '30d',
      CATEGORIES,
      undefined,
      undefined,
      '2026-12-08',
    );
    expect(summary.totalExpenses).toBe(40000);
    expect(summary.totalTransactions).toBe(4);
    expect(summary.receivedBillsCount).toBe(2);
    expect(summary.receivedBillsTotal).toBe(8000);
    expect(summary.pendingBillsCount).toBe(2);
    expect(summary.pendingBillsTotal).toBe(32000);
    expect(summary.categoryBreakdown[0]).toMatchObject({ label: 'Materials', total: 32000 });
    expect(summary.siteBreakdown[0]).toMatchObject({ label: 'Site B', total: 32000 });
    expect(summary.paidByBreakdown[0]).toMatchObject({ label: 'Suresh', total: 32000 });
  });

  it('builds continuous daily trend series', () => {
    const series = buildDailyTrendSeries(SAMPLE_RECORDS, '2026-12-02', '2026-12-08');
    expect(series).toHaveLength(7);
    expect(series.find((p) => p.date === '2026-12-08')?.amount).toBe(5000);
    expect(series.find((p) => p.date === '2026-12-03')?.amount).toBe(12000);
    expect(series.find((p) => p.date === '2026-12-04')?.amount).toBe(0);
  });
});

describe('Validation & Duplicate Prevention', () => {
  it('rejects missing fields and non-positive amounts', () => {
    const invalid: ExpenseFormInput = {
      expenseDate: '',
      siteId: '',
      siteName: '',
      categoryId: '',
      categoryName: '',
      description: '',
      amount: 0,
      paidById: '',
      paidByName: '',
      paidTo: '',
      paymentModeId: '',
      paymentModeName: '',
      billReceived: false,
      remarks: '',
    };
    const res = validateExpenseInput(invalid);
    expect(res.valid).toBe(false);
    expect(Object.keys(res.errors)).toEqual(
      expect.arrayContaining([
        'expenseDate',
        'siteName',
        'categoryName',
        'description',
        'amount',
        'paidByName',
        'paidTo',
        'paymentModeName',
      ]),
    );
  });

  it('detects duplicate expense entries', () => {
    const dupInput: ExpenseFormInput = {
      expenseDate: '2026-12-08',
      siteId: 's1',
      siteName: ' site a ',
      categoryId: 'c1',
      categoryName: 'Fuel',
      description: ' diesel ',
      amount: 5000,
      paidById: 'e1',
      paidByName: 'Ramesh',
      paidTo: 'HP Pump',
      paymentModeId: 'p1',
      paymentModeName: 'UPI',
      billReceived: true,
      remarks: '',
    };
    expect(findDuplicateExpense(dupInput, SAMPLE_RECORDS)?.id).toBe('1');
    expect(findDuplicateExpense(dupInput, SAMPLE_RECORDS, '1')).toBeUndefined();
  });
});
