import { allocate, lineTotal, sumCents } from '@/core/domain';

describe('lineTotal', () => {
  it('multiplies a unit price in cents by a whole quantity', () => {
    expect(lineTotal(35000, 3)).toEqual({ ok: true, value: 105000 });
  });

  it('rejects fractions of cents and quantities that are not whole and positive', () => {
    expect(lineTotal(350.5, 1)).toEqual({ ok: false, error: 'invalid-amount' });
    expect(lineTotal(-100, 1)).toEqual({ ok: false, error: 'invalid-amount' });
    expect(lineTotal(35000, 0)).toEqual({ ok: false, error: 'invalid-quantity' });
    expect(lineTotal(35000, 1.5)).toEqual({ ok: false, error: 'invalid-quantity' });
  });
});

describe('sumCents', () => {
  it('adds amounts', () => {
    expect(sumCents([100, 250, 0])).toBe(350);
    expect(sumCents([])).toBe(0);
  });
});

describe('allocate', () => {
  it('splits a total in proportion to the weights without losing a cent', () => {
    // L 100 paid on a sale of L 200 + L 100: two thirds and one third.
    expect(allocate(10000, [20000, 10000])).toEqual([6667, 3333]);
    expect(allocate(1, [1, 1, 1])).toEqual([1, 0, 0]);
  });

  it('gives every weight its exact share when it divides evenly', () => {
    expect(allocate(20000, [40000, 40000])).toEqual([10000, 10000]);
  });

  it('gives nothing when every weight is zero', () => {
    expect(allocate(500, [0, 0])).toEqual([0, 0]);
  });
});
