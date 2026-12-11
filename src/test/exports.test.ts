import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { CategoryItem, ExpenseRecord } from '../types/expense';
import { buildReportSummary } from '../utils/calculations';
import { buildExpenseExcelBuffer } from '../utils/exportExcel';
import { buildExpensePdfDoc, formatINRForPdf } from '../utils/exportPdf';

const CATEGORIES: CategoryItem[] = [
  { id: 'c1', name: 'Fuel', color: '#2563EB', isActive: true, createdAt: '', updatedAt: '' },
  { id: 'c2', name: 'Food', color: '#F59E0B', isActive: true, createdAt: '', updatedAt: '' },
];

const RECORDS: ExpenseRecord[] = [
  {
    id: 'e-1',
    expenseDate: '2026-12-08',
    siteId: 's1',
    siteName: 'Highway Phase II',
    categoryId: 'c1',
    categoryName: 'Fuel',
    description: 'JCB Diesel 100L',
    amount: 9500.5,
    paidById: 'emp1',
    paidByName: 'Ramesh Kumar',
    paidTo: 'HP Bunk',
    paymentModeId: 'pm1',
    paymentModeName: 'UPI',
    billReceived: true,
    billFilePath: null,
    billFileName: null,
    billFileType: null,
    billFileSize: null,
    remarks: 'Morning shift',
    createdBy: null,
    createdByName: null,
    updatedBy: null,
    createdAt: '2026-12-08T09:00:00Z',
    updatedAt: '2026-12-08T09:00:00Z',
  },
  {
    id: 'e-2',
    expenseDate: '2026-12-08',
    siteId: 's2',
    siteName: 'Head Office',
    categoryId: 'c2',
    categoryName: 'Food',
    description: 'Team Lunch',
    amount: 1499.5,
    paidById: 'emp2',
    paidByName: 'Anil Sharma',
    paidTo: 'Annapurna Mess',
    paymentModeId: 'pm2',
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
    createdAt: '2026-12-08T13:00:00Z',
    updatedAt: '2026-12-08T13:00:00Z',
  },
];

describe('Excel and PDF Export Generators', () => {
  it('generates a valid .xlsx workbook with title, data rows, SUM total, and Breakdown Summary sheet', async () => {
    const summary = buildReportSummary(
      RECORDS,
      'today',
      CATEGORIES,
      undefined,
      undefined,
      '2026-12-08',
    );
    const buffer = await buildExpenseExcelBuffer(summary);
    expect(buffer.byteLength).toBeGreaterThan(1000);

    const parsed = new ExcelJS.Workbook();
    await parsed.xlsx.load(buffer);

    const reportSheet = parsed.getWorksheet('Expense Report');
    const breakdownSheet = parsed.getWorksheet('Breakdown Summary');
    expect(reportSheet).toBeDefined();
    expect(breakdownSheet).toBeDefined();

    expect(String(reportSheet!.getCell('A1').value)).toContain('SV INFRA DEVELOPERS');
    expect(reportSheet!.getCell('A5').value).toBe('Date');
    expect(reportSheet!.getCell('E5').value).toBe('Amount (₹)');
    expect(reportSheet!.getCell('A6').value).toBe('08/12/2026');
    expect(reportSheet!.getCell('E6').value).toBe(9500.5);
    expect(reportSheet!.getCell('E7').value).toBe(1499.5);
    expect(reportSheet!.getCell('A8').value).toBe('TOTAL');
    expect(reportSheet!.getCell('E8').value).toMatchObject({
      formula: 'SUM(E6:E7)',
      result: 11000,
    });
  });

  it('generates a multi-page landscape PDF with clean Rs. currency formatting', () => {
    expect(formatINRForPdf(11000)).toBe('Rs. 11,000.00');
    const summary = buildReportSummary(
      RECORDS,
      'today',
      CATEGORIES,
      undefined,
      undefined,
      '2026-12-08',
    );
    const doc = buildExpensePdfDoc(summary);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    const pdfBytes = doc.output('arraybuffer');
    expect(pdfBytes.byteLength).toBeGreaterThan(1500);
  });
});
