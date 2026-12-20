import { compareSummaries, eventSummary, periodSummary, productBreakdown } from '@/core/reports';

import { ledger } from './fixture';

describe('eventSummary (event dashboard, RF-61)', () => {
  const summary = eventSummary(ledger, 'xmas');

  it('splits what was sold into collected, receivable and lost', () => {
    expect(summary.sold).toBe(213000);
    expect(summary.collected).toBe(185000);
    expect(summary.receivable).toBe(20000);
    expect(summary.lost).toBe(8000);
  });

  it('computes profit with what was collected (P-11)', () => {
    expect(summary.assignedExpenses).toBe(57000);
    expect(summary.generalExpenses).toBe(6000);
    expect(summary.expenses).toBe(63000);
    expect(summary.profit).toBe(185000 - 63000);
  });

  it('charges each product only its assigned expenses, never the general ones (RF-25a)', () => {
    expect(summary.products).toEqual([
      {
        productId: 'cake',
        units: 3,
        sold: 120000,
        collected: 100000,
        cost: 45000,
        costSource: 'assigned',
        profit: 55000,
      },
      {
        productId: 'rice',
        units: 7,
        sold: 63000,
        collected: 55000,
        cost: 12000,
        costSource: 'assigned',
        profit: 43000,
      },
      // No assigned expenses, so the average unit cost stands in for them.
      {
        productId: 'quesadilla',
        units: 4,
        sold: 30000,
        collected: 30000,
        cost: 12000,
        costSource: 'average',
        profit: 18000,
      },
    ]);
  });

  it('can stop at a cutoff day to compare events at the same point', () => {
    const early = eventSummary(ledger, 'xmas', '2026-12-10');
    expect(early.sold).toBe(143000);
    expect(early.collected).toBe(135000);
    expect(early.receivable).toBe(8000);
    expect(early.lost).toBe(0);
    expect(early.expenses).toBe(63000);
    expect(early.profit).toBe(72000);
  });
});

describe('periodSummary (business dashboard, RF-60, RF-62)', () => {
  const december = { start: '2026-12-01', end: '2026-12-20' };

  it('counts only the business outside events by default', () => {
    expect(periodSummary(ledger, december, { kind: 'business', includeEvents: false })).toEqual({
      sold: 80000,
      collected: 115000,
      receivable: 0,
      lost: 0,
      assignedExpenses: 0,
      generalExpenses: 250000,
      expenses: 250000,
      profit: -135000,
    });
  });

  it('adds the events when asked', () => {
    const all = periodSummary(ledger, december, { kind: 'business', includeEvents: true });
    expect(all.sold).toBe(293000);
    expect(all.collected).toBe(300000);
    expect(all.receivable).toBe(20000);
    expect(all.lost).toBe(8000);
    expect(all.expenses).toBe(313000);
    expect(all.profit).toBe(-13000);
  });

  it('filters one event by period, with payments counted when they came in', () => {
    const week = periodSummary(
      ledger,
      { start: '2026-12-14', end: '2026-12-20' },
      { kind: 'event', eventId: 'xmas' },
    );
    expect(week).toEqual({
      sold: 40000,
      collected: 20000,
      receivable: 20000,
      lost: 8000,
      assignedExpenses: 0,
      generalExpenses: 0,
      expenses: 0,
      profit: 20000,
    });
  });
});

describe('invariants', () => {
  it('splits collected among products without losing a cent', () => {
    const { collected, products } = eventSummary(ledger, 'xmas');
    expect(products.reduce((sum, p) => sum + p.collected, 0)).toBe(collected);
  });

  it('uses the average unit cost outside events (RF-25)', () => {
    const products = productBreakdown(
      ledger,
      { start: '2026-11-01', end: '2026-11-30' },
      { kind: 'business', includeEvents: false },
    );
    expect(products).toEqual([
      {
        productId: 'cake',
        units: 1,
        sold: 35000,
        collected: 0,
        cost: 18000,
        costSource: 'average',
        profit: -18000,
      },
    ]);
  });
});

describe('compareSummaries with whole event summaries', () => {
  it('compares only the money figures, not the product list', () => {
    const result = compareSummaries(
      eventSummary(ledger, 'xmas', '2026-12-10'),
      eventSummary(ledger, 'xmas'),
    );
    expect(Object.keys(result)).not.toContain('products');
    expect(result.profit).toEqual({
      before: 72000,
      after: 122000,
      diff: 50000,
      changePermille: 694,
    });
  });
});
