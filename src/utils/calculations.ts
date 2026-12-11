import type {
  BreakdownItem,
  CategoryItem,
  ExpenseRecord,
  ReportRangeKey,
  ReportSummary,
} from '../types/expense';
import { getTodayISO, shiftISODate } from './format';

export interface DashboardKPIs {
  todayTotal: number;
  todayCount: number;
  last7Total: number;
  last7Count: number;
  last15Total: number;
  last15Count: number;
  last30Total: number;
  last30Count: number;
  todayDate: string;
  last7From: string;
  last15From: string;
  last30From: string;
}

export function filterExpensesByDateRange(
  records: ExpenseRecord[],
  fromDate: string,
  toDate: string,
): ExpenseRecord[] {
  return records.filter((r) => {
    if (fromDate && r.expenseDate < fromDate) return false;
    if (toDate && r.expenseDate > toDate) return false;
    return true;
  });
}

export function sumExpenseAmounts(records: ExpenseRecord[]): number {
  return records.reduce((acc, item) => acc + Number(item.amount || 0), 0);
}

/**
 * Computes Today, Last 7 Days, Last 15 Days, and Last 30 Days totals.
 * Inclusive ranges: Today = [today, today]; Last 7 Days = [today - 6d, today], etc.
 */
export function computeDashboardKPIs(
  records: ExpenseRecord[],
  referenceDateISO: string = getTodayISO(),
): DashboardKPIs {
  const last7From = shiftISODate(referenceDateISO, -6);
  const last15From = shiftISODate(referenceDateISO, -14);
  const last30From = shiftISODate(referenceDateISO, -29);

  const todayRecs = filterExpensesByDateRange(records, referenceDateISO, referenceDateISO);
  const last7Recs = filterExpensesByDateRange(records, last7From, referenceDateISO);
  const last15Recs = filterExpensesByDateRange(records, last15From, referenceDateISO);
  const last30Recs = filterExpensesByDateRange(records, last30From, referenceDateISO);

  return {
    todayTotal: sumExpenseAmounts(todayRecs),
    todayCount: todayRecs.length,
    last7Total: sumExpenseAmounts(last7Recs),
    last7Count: last7Recs.length,
    last15Total: sumExpenseAmounts(last15Recs),
    last15Count: last15Recs.length,
    last30Total: sumExpenseAmounts(last30Recs),
    last30Count: last30Recs.length,
    todayDate: referenceDateISO,
    last7From,
    last15From,
    last30From,
  };
}

export function getDateRangeForReport(
  rangeKey: ReportRangeKey,
  customFrom?: string,
  customTo?: string,
  referenceDateISO: string = getTodayISO(),
): { fromDate: string; toDate: string; title: string } {
  switch (rangeKey) {
    case 'today':
      return {
        fromDate: referenceDateISO,
        toDate: referenceDateISO,
        title: "Today's Expense Report",
      };
    case '7d':
      return {
        fromDate: shiftISODate(referenceDateISO, -6),
        toDate: referenceDateISO,
        title: 'Last 7 Days Expense Report',
      };
    case '15d':
      return {
        fromDate: shiftISODate(referenceDateISO, -14),
        toDate: referenceDateISO,
        title: 'Last 15 Days Expense Report',
      };
    case '30d':
      return {
        fromDate: shiftISODate(referenceDateISO, -29),
        toDate: referenceDateISO,
        title: 'Last 30 Days Expense Report',
      };
    case 'custom':
    default:
      return {
        fromDate: customFrom || shiftISODate(referenceDateISO, -29),
        toDate: customTo || referenceDateISO,
        title: 'Custom Date Expense Report',
      };
  }
}

function buildBreakdown(
  records: ExpenseRecord[],
  keyExtractor: (r: ExpenseRecord) => string,
  totalAmount: number,
  colorLookup?: Map<string, string>,
): BreakdownItem[] {
  const map = new Map<string, { count: number; total: number }>();

  for (const rec of records) {
    const key = keyExtractor(rec) || 'Unspecified';
    const current = map.get(key) || { count: 0, total: 0 };
    current.count += 1;
    current.total += Number(rec.amount || 0);
    map.set(key, current);
  }

  return Array.from(map.entries())
    .map(([label, stats]) => ({
      label,
      count: stats.count,
      total: stats.total,
      percentage: totalAmount > 0 ? (stats.total / totalAmount) * 100 : 0,
      color: colorLookup?.get(label),
    }))
    .sort((a, b) => b.total - a.total);
}

export function buildReportSummary(
  records: ExpenseRecord[],
  rangeKey: ReportRangeKey,
  categories: CategoryItem[],
  customFrom?: string,
  customTo?: string,
  referenceDateISO: string = getTodayISO(),
): ReportSummary {
  const { fromDate, toDate, title } = getDateRangeForReport(
    rangeKey,
    customFrom,
    customTo,
    referenceDateISO,
  );

  const filtered = filterExpensesByDateRange(records, fromDate, toDate).sort((a, b) =>
    b.expenseDate.localeCompare(a.expenseDate),
  );

  const totalExpenses = sumExpenseAmounts(filtered);
  const receivedRecords = filtered.filter((r) => r.billReceived);
  const pendingRecords = filtered.filter((r) => !r.billReceived);

  const colorMap = new Map<string, string>();
  for (const c of categories) {
    colorMap.set(c.name, c.color);
  }

  return {
    rangeKey,
    title,
    fromDate,
    toDate,
    totalExpenses,
    totalTransactions: filtered.length,
    receivedBillsCount: receivedRecords.length,
    receivedBillsTotal: sumExpenseAmounts(receivedRecords),
    pendingBillsCount: pendingRecords.length,
    pendingBillsTotal: sumExpenseAmounts(pendingRecords),
    categoryBreakdown: buildBreakdown(filtered, (r) => r.categoryName, totalExpenses, colorMap),
    siteBreakdown: buildBreakdown(filtered, (r) => r.siteName, totalExpenses),
    paidByBreakdown: buildBreakdown(filtered, (r) => r.paidByName, totalExpenses),
    records: filtered,
  };
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  amount: number;
  count: number;
}

export function buildDailyTrendSeries(
  records: ExpenseRecord[],
  fromDate: string,
  toDate: string,
): DailyTrendPoint[] {
  const map = new Map<string, { amount: number; count: number }>();
  for (const rec of records) {
    if (fromDate && rec.expenseDate < fromDate) continue;
    if (toDate && rec.expenseDate > toDate) continue;
    const prev = map.get(rec.expenseDate) || { amount: 0, count: 0 };
    prev.amount += Number(rec.amount || 0);
    prev.count += 1;
    map.set(rec.expenseDate, prev);
  }

  // If date bounds are finite and <= 62 days, fill continuous calendar days for smooth trend line
  const points: DailyTrendPoint[] = [];
  if (fromDate && toDate && fromDate <= toDate) {
    const [fy, fm, fd] = fromDate.split('-').map(Number);
    const [ty, tm, td] = toDate.split('-').map(Number);
    const start = new Date(fy, fm - 1, fd);
    const end = new Date(ty, tm - 1, td);
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays >= 0 && diffDays <= 90) {
      for (let i = 0; i <= diffDays; i++) {
        const d = shiftISODate(fromDate, i);
        const val = map.get(d) || { amount: 0, count: 0 };
        const [, mm, dd] = d.split('-');
        points.push({
          date: d,
          label: `${dd}/${mm}`,
          amount: val.amount,
          count: val.count,
        });
      }
      return points;
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => {
      const [, mm, dd] = date.split('-');
      return {
        date,
        label: `${dd}/${mm}`,
        amount: val.amount,
        count: val.count,
      };
    });
}
