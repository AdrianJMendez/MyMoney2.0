import {
  addDays,
  daysBetween,
  daysInMonth,
  parseIsoDate,
  toIsoDate,
  weekdayOf,
  type DateRange,
  type SalesEvent,
} from '../domain';

export type PeriodKind = 'week' | 'fortnight' | 'month';

function clampedDay(year: number, month: number, day: number): string {
  const y = year + Math.floor((month - 1) / 12);
  const m = ((((month - 1) % 12) + 12) % 12) + 1;
  return toIsoDate({ year: y, month: m, day: Math.min(day, daysInMonth(y, m)) });
}

/**
 * The period that holds `today`, up to today, and the same stretch of the period before:
 * "this fortnight so far" against "the last one up to the same day" (RF-60).
 */
export function periodSoFar(
  kind: PeriodKind,
  today: string,
): { current: DateRange; previous: DateRange } {
  const { year, month, day } = parseIsoDate(today);
  switch (kind) {
    case 'week': {
      // Weeks start on Monday in Honduras.
      const start = addDays(today, -((weekdayOf(today) + 6) % 7));
      return {
        current: { start, end: today },
        previous: { start: addDays(start, -7), end: addDays(today, -7) },
      };
    }
    case 'fortnight': {
      if (day <= 15) {
        return {
          current: { start: clampedDay(year, month, 1), end: today },
          previous: {
            start: clampedDay(year, month - 1, 16),
            end: clampedDay(year, month - 1, 15 + day),
          },
        };
      }
      return {
        current: { start: clampedDay(year, month, 16), end: today },
        previous: { start: clampedDay(year, month, 1), end: clampedDay(year, month, day - 15) },
      };
    }
    case 'month':
      return {
        current: { start: clampedDay(year, month, 1), end: today },
        previous: { start: clampedDay(year, month - 1, 1), end: clampedDay(year, month - 1, day) },
      };
  }
}

/** The last `count` calendar months, oldest first; the current one ends today (RF-64). */
export function lastMonths(today: string, count: number): { key: string; range: DateRange }[] {
  const { year, month } = parseIsoDate(today);
  return Array.from({ length: count }, (_, index) => {
    const m = month + index - count + 1;
    const start = clampedDay(year, m, 1);
    const isCurrent = index === count - 1;
    return {
      key: start.slice(0, 7),
      range: { start, end: isCurrent ? today : clampedDay(year, m, 31) },
    };
  });
}

/** The day of an earlier event that matches `today` in the current one, to compare like with like. */
export function alignedCutoff(previous: SalesEvent, current: SalesEvent, today: string): string {
  const day = addDays(previous.startsOn, daysBetween(current.startsOn, today));
  return previous.endsOn !== undefined && previous.endsOn < day ? previous.endsOn : day;
}
