// Date-only strings such as 2026-11-29 are read as local dates. new Date('2026-11-29') would read
// them as UTC midnight, which shows as the day before anywhere in the US.

const pad = (n: number) => String(n).padStart(2, '0');

/** 2026-11-29 as a local Date at midnight. */
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** A Date as a local YYYY-MM-DD string. */
export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's local date as YYYY-MM-DD. */
export function todayString(now: Date = new Date()): string {
  return toDateString(now);
}

/** Adds days to a YYYY-MM-DD string, in local time. */
export function addDays(value: string, days: number): string {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

/** An ISO date-time as the value of a datetime-local input, in local time. */
export function toLocalInputValue(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${toDateString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A datetime-local input's value, read as local time, as an ISO string in UTC. */
export function fromLocalInputValue(value: string): string {
  const [datePart, timePart = '00:00'] = value.split('T');
  const [hours, minutes] = timePart.split(':').map(Number);
  const date = parseLocalDate(datePart);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}
