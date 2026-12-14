import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FleetReportSummary } from '../types/fleet';
import { formatDisplayDate, formatExcelDate, formatINR } from './format';
import { formatINRForPdf } from './exportPdf';

function styleHeaderRow(row: ExcelJS.Row, colCount: number, fillArgb: string) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'CBD5E1' } },
      left: { style: 'thin', color: { argb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
      right: { style: 'thin', color: { argb: 'CBD5E1' } },
    };
  }
}

export async function buildFleetExcelBuffer(summary: FleetReportSummary): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SV Infra Developers Fleet Portal';
  wb.created = new Date();

  // Sheet 1: Vehicle Breakdown Summary
  const vehSheet = wb.addWorksheet('Vehicle Summary');
  vehSheet.mergeCells('A1:J1');
  const title = vehSheet.getCell('A1');
  title.value = `SV INFRA DEVELOPERS — ${summary.title.toUpperCase()}`;
  title.font = { bold: true, size: 13, color: { argb: 'FFFFFF' } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
  vehSheet.getRow(1).height = 28;

  vehSheet.mergeCells('A2:J2');
  const sub = vehSheet.getCell('A2');
  sub.value = `Period: ${formatDisplayDate(summary.fromDate)} to ${formatDisplayDate(summary.toDate)}  |  Net Fleet Spend: ${formatINR(summary.totalVehicleExpenses)}  |  Gross Advances: ${formatINR(summary.totalGrossAdvances)}  |  Adjusted: ${formatINR(summary.totalAdjustedAdvances)}  |  Outstanding: ${formatINR(summary.totalOutstandingAdvances)}`;
  sub.font = { bold: true, size: 10, color: { argb: '1E3A8A' } };
  sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
  vehSheet.getRow(2).height = 22;

  const vHeaders = [
    'Vehicle No.',
    'Model',
    'Driver',
    'Fuel (₹)',
    'Net Advances (₹)',
    'Driver Salary (₹)',
    'Maintenance (₹)',
    'Insurance / Tolls / Other (₹)',
    'Total Spend (₹)',
    'Avg Mileage',
  ];
  const vhRow = vehSheet.getRow(4);
  vHeaders.forEach((h, i) => {
    vhRow.getCell(i + 1).value = h;
  });
  styleHeaderRow(vhRow, 10, '1D4ED8');

  summary.vehicleSummaries.forEach((vs, idx) => {
    const r = vehSheet.getRow(5 + idx);
    r.getCell(1).value = vs.vehicleNumber;
    r.getCell(2).value = vs.vehicleName;
    r.getCell(3).value = vs.driverName;
    r.getCell(4).value = Number(vs.fuelExpenses.toFixed(2));
    r.getCell(5).value = Number(vs.netDriverAdvances.toFixed(2));
    r.getCell(6).value = Number(vs.driverSalary.toFixed(2));
    r.getCell(7).value = Number(vs.maintenanceExpenses.toFixed(2));
    r.getCell(8).value = Number(
      (vs.insuranceExpenses + vs.tollsAndParking + vs.otherExpenses).toFixed(2),
    );
    r.getCell(9).value = Number(vs.totalExpenditure.toFixed(2));
    r.getCell(10).value = vs.averageMileage > 0 ? `${vs.averageMileage}` : '—';
    for (let c = 4; c <= 9; c++) {
      r.getCell(c).numFmt = '₹#,##0.00';
    }
  });

  const totRowNum = 5 + summary.vehicleSummaries.length;
  const totRow = vehSheet.getRow(totRowNum);
  totRow.getCell(1).value = 'TOTAL';
  totRow.getCell(9).value = Number(summary.totalVehicleExpenses.toFixed(2));
  totRow.getCell(9).numFmt = '₹#,##0.00';
  totRow.font = { bold: true };
  vehSheet.columns.forEach((col, i) => {
    col.width = i < 3 ? 20 : 18;
  });

  // Sheet 2: Fuel & Mileage
  const fuelSheet = wb.addWorksheet('Fuel & Mileage');
  const fHeaders = [
    'Date',
    'Vehicle No.',
    'Fuel Type',
    'Prev Odo',
    'Curr Odo',
    'Distance (km)',
    'Quantity (L / kWh)',
    'Rate (₹)',
    'Total Cost (₹)',
    'Mileage',
    'Station',
  ];
  const fhRow = fuelSheet.getRow(1);
  fHeaders.forEach((h, i) => {
    fhRow.getCell(i + 1).value = h;
  });
  styleHeaderRow(fhRow, 11, '0F172A');
  summary.fuelRecords.forEach((f, idx) => {
    const r = fuelSheet.getRow(2 + idx);
    r.getCell(1).value = formatExcelDate(f.fillingDate);
    r.getCell(2).value = f.vehicleNumber;
    r.getCell(3).value = f.fuelType;
    r.getCell(4).value = f.previousOdometer;
    r.getCell(5).value = f.currentOdometer;
    r.getCell(6).value = f.distanceTravelled;
    r.getCell(7).value = f.quantity;
    r.getCell(8).value = f.ratePerUnit;
    r.getCell(9).value = f.totalCost;
    r.getCell(9).numFmt = '₹#,##0.00';
    r.getCell(10).value = f.mileage > 0 ? `${f.mileage} ${f.fuelType === 'Electric' ? 'km/kWh' : 'km/L'}` : '—';
    r.getCell(11).value = f.stationName;
  });
  fuelSheet.columns.forEach((col) => {
    col.width = 16;
  });

  // Sheet 3: Driver Advances
  const advSheet = wb.addWorksheet('Driver Advances');
  const aHeaders = [
    'Date',
    'Driver',
    'Vehicle',
    'Advance (₹)',
    'Recovered/Adjusted (₹)',
    'Outstanding (₹)',
    'Status',
    'Purpose',
  ];
  const ahRow = advSheet.getRow(1);
  aHeaders.forEach((h, i) => {
    ahRow.getCell(i + 1).value = h;
  });
  styleHeaderRow(ahRow, 8, '7C3AED');
  summary.advances.forEach((a, idx) => {
    const r = advSheet.getRow(2 + idx);
    r.getCell(1).value = formatExcelDate(a.advanceDate);
    r.getCell(2).value = a.driverName;
    r.getCell(3).value = a.vehicleNumber || '—';
    r.getCell(4).value = a.advanceAmount;
    r.getCell(5).value = a.recoveredAmount;
    r.getCell(6).value = a.outstandingBalance;
    r.getCell(7).value = a.status;
    r.getCell(8).value = a.purpose;
    for (let c = 4; c <= 6; c++) {
      r.getCell(c).numFmt = '₹#,##0.00';
    }
  });
  advSheet.columns.forEach((col) => {
    col.width = 18;
  });

  // Sheet 4: Expense Ledger
  const expSheet = wb.addWorksheet('Expense Ledger');
  const eHeaders = [
    'Date',
    'Vehicle No.',
    'Category',
    'Description',
    'Amount (₹)',
    'Payment Mode',
    'Paid By',
    'Approval',
    'Remarks',
  ];
  const ehRow = expSheet.getRow(1);
  eHeaders.forEach((h, i) => {
    ehRow.getCell(i + 1).value = h;
  });
  styleHeaderRow(ehRow, 9, '1D4ED8');
  summary.expenses.forEach((e, idx) => {
    const r = expSheet.getRow(2 + idx);
    r.getCell(1).value = formatExcelDate(e.expenseDate);
    r.getCell(2).value = e.vehicleNumber;
    r.getCell(3).value = e.category;
    r.getCell(4).value = e.description;
    r.getCell(5).value = e.amount;
    r.getCell(5).numFmt = '₹#,##0.00';
    r.getCell(6).value = e.paymentMode;
    r.getCell(7).value = e.paidBy;
    r.getCell(8).value = e.approvalStatus;
    r.getCell(9).value = e.remarks;
  });
  expSheet.columns.forEach((col) => {
    col.width = 18;
  });

  return wb.xlsx.writeBuffer();
}

export async function downloadFleetExcel(summary: FleetReportSummary): Promise<void> {
  const buffer = await buildFleetExcelBuffer(summary);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SV_Infra_Fleet_Report_${summary.fromDate}_to_${summary.toDate}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildFleetPdfDoc(summary: FleetReportSummary): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SV INFRA DEVELOPERS — VEHICLE & FLEET REPORT', 14, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(summary.title, 14, 17);
  doc.text(
    `Period: ${formatDisplayDate(summary.fromDate)} to ${formatDisplayDate(summary.toDate)}`,
    pageWidth - 14,
    17,
    { align: 'right' },
  );

  doc.setFillColor(239, 246, 255);
  doc.roundedRect(14, 28, pageWidth - 28, 15, 2, 2, 'F');
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    [
      `Total Fleet Spend: ${formatINRForPdf(summary.totalVehicleExpenses)}`,
      `Fuel: ${formatINRForPdf(summary.totalFuelExpenses)}`,
      `Maintenance: ${formatINRForPdf(summary.totalMaintenanceExpenses)}`,
      `Outstanding Advances: ${formatINRForPdf(summary.totalOutstandingAdvances)}`,
    ].join('   |   '),
    18,
    37,
  );

  autoTable(doc, {
    startY: 47,
    head: [
      [
        'Vehicle',
        'Driver',
        'Fuel',
        'Net Advances',
        'Salary',
        'Maintenance',
        'Ins/Tolls/Other',
        'Total Spend',
        'Avg Mileage',
      ],
    ],
    body: summary.vehicleSummaries.map((vs) => [
      `${vs.vehicleNumber} (${vs.vehicleName})`,
      vs.driverName,
      formatINRForPdf(vs.fuelExpenses),
      formatINRForPdf(vs.netDriverAdvances),
      formatINRForPdf(vs.driverSalary),
      formatINRForPdf(vs.maintenanceExpenses),
      formatINRForPdf(vs.insuranceExpenses + vs.tollsAndParking + vs.otherExpenses),
      formatINRForPdf(vs.totalExpenditure),
      vs.averageMileage > 0 ? String(vs.averageMileage) : '-',
    ]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
  });

  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Itemized Vehicle Expenses & Driver Advance Summary', 14, 15);

  autoTable(doc, {
    startY: 20,
    head: [['Date', 'Vehicle', 'Category', 'Description', 'Amount', 'Mode', 'Paid By', 'Approval']],
    body: summary.expenses.map((e) => [
      formatExcelDate(e.expenseDate),
      e.vehicleNumber,
      e.category,
      e.description,
      formatINRForPdf(e.amount),
      e.paymentMode,
      e.paidBy,
      e.approvalStatus,
    ]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
  });

  return doc;
}

export function downloadFleetPdf(summary: FleetReportSummary): void {
  const doc = buildFleetPdfDoc(summary);
  doc.save(`SV_Infra_Fleet_Report_${summary.fromDate}_to_${summary.toDate}.pdf`);
}
