import { db } from '../db/client';
import {
  addDays, addMonths, DateRange, daysInRange, monthRange, monthShort, parseISODate, weekdayShort, weekRange,
} from '../lib/dates';
import { PAYMENT_METHODS, PaymentMethod } from '../lib/types';
import { getTotals, Totals } from './transactions';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface CategorySlice {
  categoryId: number;
  name: string;
  color: string;
  icon: string;
  amount: number;
  share: number; // 0..1
}

export interface TrendPoint {
  label: string;
  income: number;
  expense: number;
}

export interface Report {
  range: DateRange;
  totals: Totals;
  net: number;
  breakdown: CategorySlice[];
  trend: TrendPoint[];
  trendTitle: string;
  avgDailyExpense: number;
  transactionCount: number;
  /** Expense split by payment method (only methods that were used). */
  paymentBreakdown: PaymentSlice[];
  /** Totals for the period just before this one (previous day / week / month). */
  previous: Totals;
  previousRange: DateRange;
}

export interface PaymentSlice {
  method: PaymentMethod;
  amount: number;
  share: number; // 0..1
}

export interface SpendingComparison {
  direction: 'more' | 'less' | 'same' | 'no-previous';
  /** Absolute change in paise. */
  difference: number;
  /** Relative change (0.12 = 12%); null when there is nothing to compare against. */
  ratio: number | null;
}

/** Compares this period's spending with the previous period's. */
export function compareSpending(current: number, previous: number): SpendingComparison {
  if (previous <= 0) return { direction: current > 0 ? 'no-previous' : 'same', difference: current, ratio: null };
  const difference = current - previous;
  const ratio = Math.abs(difference) / previous;
  if (Math.round(ratio * 100) === 0) return { direction: 'same', difference: Math.abs(difference), ratio: 0 };
  return { direction: difference > 0 ? 'more' : 'less', difference: Math.abs(difference), ratio };
}

export async function getPaymentBreakdown(range: DateRange): Promise<PaymentSlice[]> {
  const rows = await db().all<{ method: PaymentMethod; amount: number }>(
    `SELECT payment_method AS method, SUM(amount) AS amount FROM transactions
     WHERE type = 'expense' AND date BETWEEN ? AND ? GROUP BY payment_method`,
    [range.start, range.end],
  );
  const total = rows.reduce((s, r) => s + r.amount, 0);
  // Only known methods with spending, largest first.
  return PAYMENT_METHODS.map((m) => rows.find((r) => r.method === m))
    .filter((r): r is { method: PaymentMethod; amount: number } => !!r && r.amount > 0)
    .map((r) => ({ method: r.method, amount: r.amount, share: total ? r.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** The date range a report covers for a given anchor date. */
export function periodRange(period: ReportPeriod, anchor: string): DateRange {
  if (period === 'daily') return { start: anchor, end: anchor };
  if (period === 'weekly') return weekRange(anchor);
  return monthRange(anchor);
}

export function shiftAnchor(period: ReportPeriod, anchor: string, dir: 1 | -1): string {
  if (period === 'daily') return addDays(anchor, dir);
  if (period === 'weekly') return addDays(anchor, 7 * dir);
  return addMonths(anchor, dir);
}

export async function getCategoryBreakdown(range: DateRange): Promise<CategorySlice[]> {
  const rows = await db().all<{ id: number; name: string; color: string; icon: string; amount: number }>(
    `SELECT c.id, c.name, c.color, c.icon, SUM(t.amount) AS amount
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'expense' AND t.date BETWEEN ? AND ?
     GROUP BY c.id ORDER BY amount DESC`,
    [range.start, range.end],
  );
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return rows.map((r) => ({
    categoryId: r.id,
    name: r.name,
    color: r.color,
    icon: r.icon,
    amount: r.amount,
    share: total ? r.amount / total : 0,
  }));
}

/** Income/expense per day within a range (zero-filled). */
export async function getDailySeries(range: DateRange): Promise<{ date: string; income: number; expense: number }[]> {
  const rows = await db().all<{ date: string; income: number; expense: number }>(
    `SELECT date,
       SUM(CASE WHEN type='income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS expense
     FROM transactions WHERE date BETWEEN ? AND ? GROUP BY date`,
    [range.start, range.end],
  );
  const map = new Map(rows.map((r) => [r.date, r]));
  return daysInRange(range).map((date) => ({
    date,
    income: map.get(date)?.income ?? 0,
    expense: map.get(date)?.expense ?? 0,
  }));
}

/** Income/expense per month for the `count` months ending at the month of `anchor`. */
export async function getMonthlySeries(anchor: string, count: number): Promise<TrendPoint[]> {
  const first = monthRange(addMonths(anchor, -(count - 1))).start;
  const last = monthRange(anchor).end;
  const rows = await db().all<{ m: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 7) AS m,
       SUM(CASE WHEN type='income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS expense
     FROM transactions WHERE date BETWEEN ? AND ? GROUP BY m`,
    [first, last],
  );
  const map = new Map(rows.map((r) => [r.m, r]));
  const out: TrendPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = addMonths(anchor, -i);
    const key = d.slice(0, 7);
    out.push({ label: monthShort(d), income: map.get(key)?.income ?? 0, expense: map.get(key)?.expense ?? 0 });
  }
  return out;
}

export async function getReport(period: ReportPeriod, anchor: string): Promise<Report> {
  const range = periodRange(period, anchor);
  const previousRange = periodRange(period, shiftAnchor(period, anchor, -1));
  const [totals, breakdown, countRow, paymentBreakdown, previous] = await Promise.all([
    getTotals(range),
    getCategoryBreakdown(range),
    db().first<{ n: number }>('SELECT COUNT(*) AS n FROM transactions WHERE date BETWEEN ? AND ?', [
      range.start,
      range.end,
    ]),
    getPaymentBreakdown(range),
    getTotals(previousRange),
  ]);

  let trend: TrendPoint[];
  let trendTitle: string;
  if (period === 'daily') {
    // Context for a single day: the 7 days ending on it.
    const series = await getDailySeries({ start: addDays(anchor, -6), end: anchor });
    trend = series.map((s) => ({ label: weekdayShort(s.date), income: s.income, expense: s.expense }));
    trendTitle = 'Last 7 days';
  } else if (period === 'weekly') {
    const series = await getDailySeries(range);
    trend = series.map((s) => ({ label: weekdayShort(s.date), income: s.income, expense: s.expense }));
    trendTitle = 'Day by day';
  } else {
    const series = await getDailySeries(range);
    trend = series.map((s) => ({ label: String(parseISODate(s.date).getDate()), income: s.income, expense: s.expense }));
    trendTitle = 'Day by day';
  }

  const days = daysInRange(range).length;
  return {
    range,
    totals,
    net: totals.income - totals.expense,
    breakdown,
    trend,
    trendTitle,
    avgDailyExpense: Math.round(totals.expense / days),
    transactionCount: countRow?.n ?? 0,
    paymentBreakdown,
    previous,
    previousRange,
  };
}
