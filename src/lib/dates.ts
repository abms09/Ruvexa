/** Date helpers working with local calendar dates encoded as 'YYYY-MM-DD'. */

export interface DateRange {
  start: string; // inclusive YYYY-MM-DD
  end: string; // inclusive YYYY-MM-DD
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses 'YYYY-MM-DD' as a local date (never UTC, avoiding off-by-one issues). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

export function today(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addMonths(iso: string, n: number): string {
  const d = parseISODate(iso);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return toISODate(target);
}

export function monthRange(iso: string): DateRange {
  const d = parseISODate(iso);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { start: toISODate(start), end: toISODate(end) };
}

/** Week runs Monday → Sunday. */
export function weekRange(iso: string): DateRange {
  const d = parseISODate(iso);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  const start = addDays(iso, -offset);
  return { start, end: addDays(start, 6) };
}

export function daysInRange(range: DateRange): string[] {
  const out: string[] = [];
  for (let cur = range.start; cur <= range.end; cur = addDays(cur, 1)) out.push(cur);
  return out;
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function formatDate(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatMonth(iso: string): string {
  const d = parseISODate(iso);
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthShort(iso: string): string {
  return MONTHS[parseISODate(iso).getMonth()];
}

export function weekdayShort(iso: string): string {
  return DAYS[parseISODate(iso).getDay()];
}

/** "Today", "Yesterday" or "Mon, 3 Mar 2025" */
export function formatRelativeDay(iso: string): string {
  const t = today();
  if (iso === t) return 'Today';
  if (iso === addDays(t, -1)) return 'Yesterday';
  return `${weekdayShort(iso)}, ${formatDate(iso)}`;
}

export function formatRange(range: DateRange): string {
  if (range.start === range.end) return formatDate(range.start);
  const s = parseISODate(range.start);
  const e = parseISODate(range.end);
  if (s.getFullYear() === e.getFullYear()) {
    return `${formatDateShort(range.start)} – ${formatDate(range.end)}`;
  }
  return `${formatDate(range.start)} – ${formatDate(range.end)}`;
}

export function nowTimestamp(): string {
  return new Date().toISOString();
}

/** First day of the month containing `iso`. */
export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

/**
 * The 42 dates (6 weeks, Monday first) shown in a month calendar for the month containing `iso`.
 * Includes trailing/leading days of neighbouring months so every row is a full week.
 */
export function monthGrid(iso: string): string[] {
  const first = weekRange(monthStart(iso)).start;
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export const WEEKDAY_LABELS_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTH_LABELS_SHORT = MONTHS;
