import type { SalesEvent } from '@/core/domain';
import { alignedCutoff, compareSummaries, lastMonths, periodSoFar } from '@/core/reports';

describe('periodSoFar (week, fortnight, month up to today, with the same stretch before)', () => {
  it('weeks start on Monday', () => {
    expect(periodSoFar('week', '2026-12-20')).toEqual({
      current: { start: '2026-12-14', end: '2026-12-20' },
      previous: { start: '2026-12-07', end: '2026-12-13' },
    });
  });

  it('fortnights are the 1st to the 15th and the 16th to the end of the month', () => {
    expect(periodSoFar('fortnight', '2026-12-20')).toEqual({
      current: { start: '2026-12-16', end: '2026-12-20' },
      previous: { start: '2026-12-01', end: '2026-12-05' },
    });
    expect(periodSoFar('fortnight', '2026-12-05')).toEqual({
      current: { start: '2026-12-01', end: '2026-12-05' },
      previous: { start: '2026-11-16', end: '2026-11-20' },
    });
    expect(periodSoFar('fortnight', '2026-03-15').previous).toEqual({
      start: '2026-02-16',
      end: '2026-02-28',
    });
  });

  it('months compare with the same days of the month before', () => {
    expect(periodSoFar('month', '2026-12-20')).toEqual({
      current: { start: '2026-12-01', end: '2026-12-20' },
      previous: { start: '2026-11-01', end: '2026-11-20' },
    });
    expect(periodSoFar('month', '2026-03-31').previous).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
    });
    expect(periodSoFar('month', '2027-01-10').previous).toEqual({
      start: '2026-12-01',
      end: '2026-12-10',
    });
  });
});

describe('lastMonths (6-month trend, RF-64)', () => {
  it('gives the months oldest first, the current one up to today', () => {
    const months = lastMonths('2026-12-20', 6);
    expect(months).toHaveLength(6);
    expect(months[0]).toEqual({
      key: '2026-07',
      range: { start: '2026-07-01', end: '2026-07-31' },
    });
    expect(months[5]).toEqual({
      key: '2026-12',
      range: { start: '2026-12-01', end: '2026-12-20' },
    });
  });

  it('crosses years', () => {
    expect(lastMonths('2027-02-03', 3).map((m) => m.key)).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });
});

describe('alignedCutoff (compare events at the same day, RF-63)', () => {
  const previous: SalesEvent = {
    id: 'a',
    name: 'Navidad 2025',
    startsOn: '2025-12-01',
    endsOn: '2025-12-31',
    status: 'closed',
  };
  const current: SalesEvent = {
    id: 'b',
    name: 'Navidad 2026',
    startsOn: '2026-12-01',
    status: 'active',
  };

  it('moves today to the same day of the earlier event', () => {
    expect(alignedCutoff(previous, current, '2026-12-20')).toBe('2025-12-20');
  });

  it('stops at the end of a shorter event', () => {
    const short = { ...previous, endsOn: '2025-12-10' };
    expect(alignedCutoff(short, current, '2026-12-20')).toBe('2025-12-10');
  });
});

describe('compareSummaries (event vs event, period vs period)', () => {
  const base = {
    sold: 0,
    collected: 0,
    receivable: 0,
    lost: 0,
    assignedExpenses: 0,
    generalExpenses: 0,
    expenses: 0,
    profit: 0,
  };

  it('gives the difference in cents and the change in tenths of a percent', () => {
    const result = compareSummaries(
      { ...base, sold: 3980000, lost: 80000 },
      { ...base, sold: 4860000, lost: 70000 },
    );
    expect(result.sold).toEqual({
      before: 3980000,
      after: 4860000,
      diff: 880000,
      changePermille: 221,
    });
    expect(result.lost).toEqual({
      before: 80000,
      after: 70000,
      diff: -10000,
      changePermille: -125,
    });
  });

  it('has no percent when there is nothing before', () => {
    expect(compareSummaries(base, { ...base, profit: 500 }).profit.changePermille).toBeUndefined();
  });
});
