import { parseLocalDate } from './dates';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const moneyShort = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const longDateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short' });
const monthYearFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

// Newer ICU data puts a narrow no-break space (U+202F) or a no-break space (U+00A0) before AM and PM. Plain
// spaces read the same and match in tests.
const plainSpaces = (text: string) => text.replace(/[\u202F\u00A0]/g, ' ');

/** $12,500, in whole dollars (UI-2). */
export function formatMoney(amount: number): string {
  return money.format(amount);
}

/** $50K, for chart axes (UI-2). */
export function formatMoneyShort(amount: number): string {
  return moneyShort.format(amount);
}

/** Nov 29, 2026. Takes a date-only string such as 2026-11-29, or a Date. */
export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseLocalDate(value) : value;
  return dateFormat.format(date);
}

/** Nov 29, 2026, 2:30 PM, in local time. Takes an ISO date-time string or a Date. */
export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${dateFormat.format(date)}, ${plainSpaces(timeFormat.format(date))}`;
}

/** Sunday, November 29, 2026, for the dashboard's accent line. */
export function formatLongDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseLocalDate(value) : value;
  return longDateFormat.format(date);
}

/** Nov, for chart axes. Takes the first day of the month as YYYY-MM-DD. */
export function formatMonth(value: string): string {
  return monthFormat.format(parseLocalDate(value));
}

/** November 2026, for chart tooltips. */
export function formatMonthYear(value: string): string {
  return monthYearFormat.format(parseLocalDate(value));
}

export function formatPercent(value: number): string {
  return `${value}%`;
}

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

/** "1 deal", "3 deals". */
export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${formatCount(count)} ${count === 1 ? word : pluralWord}`;
}

/** "4 contacts, 3 deals and 27 activities", leaving out zero counts. Empty when every count is zero. */
export function listCounts(items: [count: number, word: string, pluralWord?: string][]): string {
  const parts = items
    .filter(([count]) => count > 0)
    .map(([count, word, pluralWord]) => plural(count, word, pluralWord));
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "brightpath-logistics.example" from "https://brightpath-logistics.example/". */
export function displayWebsite(url: string): string {
  return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\/$/, '');
}
