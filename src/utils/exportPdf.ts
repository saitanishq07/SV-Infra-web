import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BreakdownItem, ReportSummary } from '../types/expense';
import { formatDisplayDate, formatExcelDate } from './format';

/**
 * Formats currency using "Rs." because default PDF Helvetica font lacks Unicode ₹ (U+20B9).
 */
export function formatINRForPdf(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `Rs. ${formatted}`;
}

export function buildExpensePdfDoc(summary: ReportSummary): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Corporate Navy Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('SV INFRA DEVELOPERS', 14, 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Expense Management Portal  |  https://svinfradeveloper.com/`, 14, 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(summary.title.toUpperCase(), pageWidth - 14, 10.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Period: ${formatDisplayDate(summary.fromDate)} to ${formatDisplayDate(summary.toDate)}`,
    pageWidth - 14,
    17,
    { align: 'right' },
  );

  // KPI Summary Strip
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, 28, pageWidth - 28, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  const kpiParts = [
    `Total Expenses: ${formatINRForPdf(summary.totalExpenses)}`,
    `Transactions: ${summary.totalTransactions}`,
    `Bills Received: ${summary.receivedBillsCount} (${formatINRForPdf(summary.receivedBillsTotal)})`,
    `Bills Pending: ${summary.pendingBillsCount} (${formatINRForPdf(summary.pendingBillsTotal)})`,
  ];
  doc.text(kpiParts.join('     |     '), 18, 37.5);

  // Itemized Expense Table
  const rows = summary.records.map((rec) => [
    formatExcelDate(rec.expenseDate),
    rec.siteName,
    rec.categoryName,
    rec.description,
    formatINRForPdf(rec.amount),
    rec.paidByName,
    rec.paidTo,
    rec.paymentModeName,
    rec.billReceived ? 'Received' : 'Pending',
    rec.remarks || '-',
  ]);

  autoTable(doc, {
    startY: 48,
    head: [
      [
        'Date',
        'Site Name',
        'Category',
        'Description',
        'Amount',
        'Paid By',
        'Paid To',
        'Mode',
        'Bill Status',
        'Remarks',
      ],
    ],
    body: rows,
    foot: [
      [
        'TOTAL',
        `${summary.totalTransactions} Txns`,
        '',
        '',
        formatINRForPdf(summary.totalExpenses),
        '',
        '',
        '',
        '',
        '',
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [219, 234, 254],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 20 },
      4: { halign: 'right', cellWidth: 28 },
      8: { halign: 'center', cellWidth: 20 },
    },
  });

  // Breakdown Tables on next page
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Expense Breakdown Summary', 14, 16);

  const renderBreakdown = (title: string, colTitle: string, items: BreakdownItem[], startY: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 138);
    doc.text(title, 14, startY);

    autoTable(doc, {
      startY: startY + 2.5,
      head: [[colTitle, 'Transactions', 'Total Amount', 'Share (%)']],
      body: items.map((i) => [
        i.label,
        String(i.count),
        formatINRForPdf(i.total),
        `${i.percentage.toFixed(1)}%`,
      ]),
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      columnStyles: {
        1: { halign: 'right', cellWidth: 28 },
        2: { halign: 'right', cellWidth: 42 },
        3: { halign: 'right', cellWidth: 26 },
      },
    });

    return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  };

  let yPos = 24;
  yPos = renderBreakdown('Category-wise Breakdown', 'Category', summary.categoryBreakdown, yPos);
  yPos = renderBreakdown('Site-wise Breakdown', 'Site Name', summary.siteBreakdown, yPos);
  renderBreakdown('Paid By Breakdown', 'Employee', summary.paidByBreakdown, yPos);

  return doc;
}

export function downloadExpensePdf(summary: ReportSummary): void {
  const doc = buildExpensePdfDoc(summary);
  const safeRange = summary.rangeKey.toUpperCase();
  doc.save(`SV_Infra_Expenses_${safeRange}_${summary.fromDate}_to_${summary.toDate}.pdf`);
}
