import ExcelJS from 'exceljs';
import type { BreakdownItem, ReportSummary } from '../types/expense';
import { formatDisplayDate, formatExcelDate, formatINR } from './format';

function applyBorder(cell: ExcelJS.Cell, color = 'CBD5E1') {
  cell.border = {
    top: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function addBreakdownSection(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  sectionTitle: string,
  columnLabel: string,
  items: BreakdownItem[],
  grandTotal: number,
): number {
  let rowIdx = startRow;

  const titleRow = sheet.getRow(rowIdx);
  sheet.mergeCells(`A${rowIdx}:D${rowIdx}`);
  titleRow.getCell(1).value = sectionTitle;
  titleRow.getCell(1).font = { bold: true, size: 11, color: { argb: 'FFFFFF' } };
  titleRow.getCell(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '0F172A' },
  };
  titleRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  titleRow.height = 24;
  rowIdx++;

  const headerRow = sheet.getRow(rowIdx);
  const headers = [columnLabel, 'Transactions', 'Total Amount (₹)', 'Share (%)'];
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { bold: true, size: 10, color: { argb: '1E293B' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'E2E8F0' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: idx === 0 ? 'left' : 'right',
    };
    applyBorder(cell);
  });
  headerRow.height = 20;
  rowIdx++;

  let totalCount = 0;
  for (const item of items) {
    totalCount += item.count;
    const row = sheet.getRow(rowIdx);
    row.getCell(1).value = item.label;
    row.getCell(2).value = item.count;
    row.getCell(3).value = Number(item.total.toFixed(2));
    row.getCell(3).numFmt = '₹#,##0.00';
    row.getCell(4).value = Number((item.percentage / 100).toFixed(4));
    row.getCell(4).numFmt = '0.0%';

    for (let c = 1; c <= 4; c++) {
      const cell = row.getCell(c);
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
      applyBorder(cell);
    }
    row.height = 19;
    rowIdx++;
  }

  const totalRow = sheet.getRow(rowIdx);
  totalRow.getCell(1).value = 'Total';
  totalRow.getCell(2).value = totalCount;
  totalRow.getCell(3).value = Number(grandTotal.toFixed(2));
  totalRow.getCell(3).numFmt = '₹#,##0.00';
  totalRow.getCell(4).value = grandTotal > 0 ? 1 : 0;
  totalRow.getCell(4).numFmt = '0.0%';
  for (let c = 1; c <= 4; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { bold: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'DBEAFE' },
    };
    cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
    applyBorder(cell, '93C5FD');
  }
  totalRow.height = 21;

  return rowIdx + 2;
}

export async function buildExpenseExcelWorkbook(summary: ReportSummary): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SV Infra Developers Expense Portal';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Expense Report', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  // Title Row
  sheet.mergeCells('A1:J1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `SV INFRA DEVELOPERS — ${summary.title.toUpperCase()}`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '0F172A' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  // Subtitle / Metadata Row
  sheet.mergeCells('A2:J2');
  const metaCell = sheet.getCell('A2');
  metaCell.value = `Website: https://svinfradeveloper.com/   |   Period: ${formatDisplayDate(summary.fromDate)} to ${formatDisplayDate(summary.toDate)}   |   Generated: ${new Date().toLocaleString('en-IN')}`;
  metaCell.font = { size: 10, color: { argb: '334155' } };
  metaCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'F1F5F9' },
  };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  // KPI Strip Row
  sheet.mergeCells('A3:J3');
  const kpiCell = sheet.getCell('A3');
  kpiCell.value = `Total Expenses: ${formatINR(summary.totalExpenses)}   |   Transactions: ${summary.totalTransactions}   |   Bills Received: ${summary.receivedBillsCount} (${formatINR(summary.receivedBillsTotal)})   |   Bills Pending: ${summary.pendingBillsCount} (${formatINR(summary.pendingBillsTotal)})`;
  kpiCell.font = { bold: true, size: 10, color: { argb: '1E3A8A' } };
  kpiCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'EFF6FF' },
  };
  kpiCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(3).height = 24;

  sheet.getRow(4).height = 8;

  // Column Headers (Row 5)
  const headers = [
    'Date',
    'Site Name',
    'Category',
    'Description',
    'Amount (₹)',
    'Paid By',
    'Paid To',
    'Payment Mode',
    'Bill Status',
    'Remarks',
  ];

  const headerRow = sheet.getRow(5);
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '1D4ED8' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: idx === 4 ? 'right' : idx === 8 ? 'center' : 'left',
    };
    applyBorder(cell, '1E40AF');
  });
  headerRow.height = 24;

  // Data Rows
  const startDataRow = 6;
  summary.records.forEach((rec, index) => {
    const rowNum = startDataRow + index;
    const row = sheet.getRow(rowNum);
    const isEven = index % 2 === 1;

    row.getCell(1).value = formatExcelDate(rec.expenseDate);
    row.getCell(2).value = rec.siteName;
    row.getCell(3).value = rec.categoryName;
    row.getCell(4).value = rec.description;
    row.getCell(5).value = Number(Number(rec.amount).toFixed(2));
    row.getCell(5).numFmt = '₹#,##0.00';
    row.getCell(6).value = rec.paidByName;
    row.getCell(7).value = rec.paidTo;
    row.getCell(8).value = rec.paymentModeName;
    row.getCell(9).value = rec.billReceived ? 'Received' : 'Pending';
    row.getCell(10).value = rec.remarks || '';

    for (let c = 1; c <= 10; c++) {
      const cell = row.getCell(c);
      cell.font = { size: 10, color: { argb: '0F172A' } };
      if (isEven) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'F8FAFC' },
        };
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: c === 5 ? 'right' : c === 9 ? 'center' : 'left',
        wrapText: c === 4 || c === 10,
      };
      if (c === 9) {
        cell.font = {
          size: 10,
          bold: true,
          color: { argb: rec.billReceived ? '047857' : 'B45309' },
        };
      }
      applyBorder(cell);
    }
    row.height = 21;
  });

  // Total Row
  const totalRowNum = startDataRow + summary.records.length;
  const totalRow = sheet.getRow(totalRowNum);
  totalRow.getCell(1).value = 'TOTAL';
  totalRow.getCell(2).value = `${summary.totalTransactions} Record(s)`;
  totalRow.getCell(5).value =
    summary.records.length > 0
      ? {
          formula: `SUM(E${startDataRow}:E${totalRowNum - 1})`,
          result: Number(summary.totalExpenses.toFixed(2)),
        }
      : 0;
  totalRow.getCell(5).numFmt = '₹#,##0.00';

  for (let c = 1; c <= 10; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { bold: true, size: 11, color: { argb: '0F172A' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'DBEAFE' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: c === 5 ? 'right' : 'left',
    };
    applyBorder(cell, '93C5FD');
  }
  totalRow.height = 24;

  // Column widths
  const widths = [14, 22, 18, 32, 16, 20, 22, 16, 14, 26];
  widths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  // Sheet 2: Breakdown Summary
  const summarySheet = workbook.addWorksheet('Breakdown Summary');
  summarySheet.getColumn(1).width = 28;
  summarySheet.getColumn(2).width = 16;
  summarySheet.getColumn(3).width = 22;
  summarySheet.getColumn(4).width = 14;

  let nextRow = 1;
  nextRow = addBreakdownSection(
    summarySheet,
    nextRow,
    'Category-wise Expense Breakdown',
    'Category',
    summary.categoryBreakdown,
    summary.totalExpenses,
  );
  nextRow = addBreakdownSection(
    summarySheet,
    nextRow,
    'Site-wise Expense Breakdown',
    'Site Name',
    summary.siteBreakdown,
    summary.totalExpenses,
  );
  nextRow = addBreakdownSection(
    summarySheet,
    nextRow,
    'Paid By (Employee) Breakdown',
    'Paid By',
    summary.paidByBreakdown,
    summary.totalExpenses,
  );

  addBreakdownSection(
    summarySheet,
    nextRow,
    'Bill Status Summary',
    'Status',
    [
      {
        label: 'Bill Received',
        count: summary.receivedBillsCount,
        total: summary.receivedBillsTotal,
        percentage:
          summary.totalExpenses > 0
            ? (summary.receivedBillsTotal / summary.totalExpenses) * 100
            : 0,
      },
      {
        label: 'Bill Pending',
        count: summary.pendingBillsCount,
        total: summary.pendingBillsTotal,
        percentage:
          summary.totalExpenses > 0
            ? (summary.pendingBillsTotal / summary.totalExpenses) * 100
            : 0,
      },
    ],
    summary.totalExpenses,
  );

  return workbook;
}

export async function buildExpenseExcelBuffer(summary: ReportSummary): Promise<ArrayBuffer> {
  const workbook = await buildExpenseExcelWorkbook(summary);
  return workbook.xlsx.writeBuffer();
}

export async function downloadExpenseExcel(summary: ReportSummary): Promise<void> {
  const buffer = await buildExpenseExcelBuffer(summary);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeRange = summary.rangeKey.toUpperCase();
  anchor.href = url;
  anchor.download = `SV_Infra_Expenses_${safeRange}_${summary.fromDate}_to_${summary.toDate}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
