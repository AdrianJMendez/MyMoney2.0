// Dates are plain calendar days (yyyy-MM-dd). UTC arithmetic keeps time zones and
// daylight saving out of every calculation.

export interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/** Honduras stays at UTC-6 all year: it has no daylight saving time. */
export const HONDURAS_UTC_OFFSET_MINUTES = -360;

export function parseIsoDate(iso: string): CalendarDay {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

export function toIsoDate({ year, month, day }: CalendarDay): string {
  const pad = (value: number, size: number) => String(value).padStart(size, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** The calendar day at `nowMs` for a place at a fixed offset from UTC. */
export function localDate(nowMs: number, offsetMinutes: number): string {
  return new Date(nowMs + offsetMinutes * MINUTE_MS).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const { year, month, day } = parseIsoDate(iso);
  const moved = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return toIsoDate({
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    day: moved.getUTCDate(),
  });
}

/** 0 for Sunday through 6 for Saturday. */
export function weekdayOf(iso: string): number {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Whole days from `from` to `to`; negative when `to` comes first. */
export function daysBetween(from: string, to: string): number {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  return (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS;
}
