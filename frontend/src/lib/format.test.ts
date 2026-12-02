import { describe, expect, it } from 'vitest';
import { addDays, fromLocalInputValue, parseLocalDate, toDateString, todayString, toLocalInputValue } from './dates';
import {
  displayWebsite,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatMoney,
  formatMoneyShort,
  formatMonth,
  formatMonthYear,
  formatPercent,
  plural,
} from './format';

describe('money', () => {
  it('shows whole dollars with a $ sign and commas', () => {
    expect(formatMoney(12500)).toBe('$12,500');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(1030500)).toBe('$1,030,500');
  });

  it('shows the short form on chart axes', () => {
    expect(formatMoneyShort(50000)).toBe('$50K');
    expect(formatMoneyShort(31500)).toBe('$31.5K');
    expect(formatMoneyShort(1200000)).toBe('$1.2M');
    expect(formatMoneyShort(0)).toBe('$0');
  });
});

describe('dates', () => {
  it('runs in a US time zone, so a slip would show', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Los_Angeles');
    // Read as UTC, this string is the evening before in Los Angeles.
    expect(new Date('2026-11-29').getDate()).toBe(28);
  });

  it('shows dates like Nov 29, 2026, and keeps date-only strings on the right day', () => {
    expect(formatDate('2026-11-29')).toBe('Nov 29, 2026');
    expect(formatDate('2027-01-01')).toBe('Jan 1, 2027');
    expect(formatDate(new Date(2028, 1, 29))).toBe('Feb 29, 2028');
    expect(parseLocalDate('2026-11-29').getDate()).toBe(29);
  });

  it('shows date-times like Nov 29, 2026, 2:30 PM in local time', () => {
    expect(formatDateTime('2026-11-29T22:30:00Z')).toBe('Nov 29, 2026, 2:30 PM');
    expect(formatDateTime('2026-11-30T07:05:00Z')).toBe('Nov 29, 2026, 11:05 PM');
    expect(formatDateTime(new Date(2026, 10, 29, 9, 0))).toBe('Nov 29, 2026, 9:00 AM');
  });

  it('shows the long date in the accent line', () => {
    expect(formatLongDate('2026-11-29')).toBe('Sunday, November 29, 2026');
  });

  it('shows months on chart axes and in tooltips', () => {
    expect(formatMonth('2026-11-01')).toBe('Nov');
    expect(formatMonthYear('2026-11-01')).toBe('November 2026');
    expect(formatLongDate(new Date(2027, 0, 1))).toBe('Friday, January 1, 2027');
  });

  it("gives today's local date, even late in the evening", () => {
    expect(todayString(new Date(2026, 10, 29, 23, 30))).toBe('2026-11-29');
    expect(todayString()).toBe(toDateString(new Date()));
  });

  it('adds days and converts to and from local date-time inputs', () => {
    expect(addDays('2026-11-29', 30)).toBe('2026-12-29');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(toDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toLocalInputValue('2026-11-29T22:30:00Z')).toBe('2026-11-29T14:30');
    expect(fromLocalInputValue('2026-11-29T14:30')).toBe('2026-11-29T22:30:00.000Z');
    expect(toLocalInputValue(new Date(2026, 10, 29, 9, 5))).toBe('2026-11-29T09:05');
    expect(fromLocalInputValue('2026-11-29')).toBe('2026-11-29T08:00:00.000Z');
  });
});

describe('words', () => {
  it('pluralizes counts', () => {
    expect(plural(1, 'deal')).toBe('1 deal');
    expect(plural(3, 'deal')).toBe('3 deals');
    expect(plural(2341, 'activity', 'activities')).toBe('2,341 activities');
  });

  it('shows percentages', () => {
    expect(formatPercent(25)).toBe('25%');
  });

  it('shows a website without its scheme or trailing slash', () => {
    expect(displayWebsite('https://brightpath-logistics.example/')).toBe('brightpath-logistics.example');
    expect(displayWebsite('http://northwind.example/about')).toBe('northwind.example/about');
    expect(displayWebsite('northwind.example')).toBe('northwind.example');
  });
});
