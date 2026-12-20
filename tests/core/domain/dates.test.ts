import { addDays, HONDURAS_UTC_OFFSET_MINUTES, localDate, weekdayOf } from '@/core/domain';

describe('localDate', () => {
  it('gives the calendar day in Honduras, six hours behind UTC', () => {
    // 2026-11-17 03:00 UTC is still the 16th at 21:00 in Tegucigalpa.
    expect(localDate(Date.UTC(2026, 10, 17, 3, 0), HONDURAS_UTC_OFFSET_MINUTES)).toBe('2026-11-16');
    expect(localDate(Date.UTC(2026, 10, 17, 6, 0), HONDURAS_UTC_OFFSET_MINUTES)).toBe('2026-11-17');
  });

  it('crosses year boundaries', () => {
    expect(localDate(Date.UTC(2027, 0, 1, 5, 59), HONDURAS_UTC_OFFSET_MINUTES)).toBe('2026-12-31');
  });
});

describe('addDays', () => {
  it('moves across months, years and leap days', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-11-17', 0)).toBe('2026-11-17');
  });
});

describe('weekdayOf', () => {
  it('returns 0 for Sunday through 6 for Saturday', () => {
    expect(weekdayOf('2026-11-15')).toBe(0);
    expect(weekdayOf('2026-11-13')).toBe(5);
  });
});
