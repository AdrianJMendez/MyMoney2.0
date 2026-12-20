import type { Payment, SaleLine, WriteOff } from '@/core/domain';
import { saleBalance } from '@/core/sales';

const lines: SaleLine[] = [
  { id: 'l1', saleId: 's1', productId: 'cake', quantity: 1, unitPrice: 40000 },
];
const pay = (amount: number, id = 'p1'): Payment => ({
  id,
  saleId: 's1',
  accountId: 'cash',
  amount,
  paidOn: '2026-12-17',
});
const writeOff = (amount: number): WriteOff => ({
  id: 'w1',
  saleId: 's1',
  amount,
  on: '2026-12-20',
});

describe('saleBalance (vouchers, RF-43)', () => {
  it('is unpaid with no payments', () => {
    expect(saleBalance(lines, [], [])).toEqual({
      ok: true,
      value: { total: 40000, paid: 0, writtenOff: 0, due: 40000, state: 'unpaid' },
    });
  });

  it('is partial after an advance: "Isaac solo pagó la mitad"', () => {
    expect(saleBalance(lines, [pay(20000)], [])).toEqual({
      ok: true,
      value: { total: 40000, paid: 20000, writtenOff: 0, due: 20000, state: 'partial' },
    });
  });

  it('is paid when the payments cover the total (RF-43a)', () => {
    const result = saleBalance(lines, [pay(20000), pay(20000, 'p2')], []);
    expect(result.ok && result.value.state).toBe('paid');
    expect(result.ok && result.value.due).toBe(0);
  });

  it('closes the rest as a loss when written off (RF-43b)', () => {
    expect(saleBalance(lines, [pay(20000)], [writeOff(20000)])).toEqual({
      ok: true,
      value: { total: 40000, paid: 20000, writtenOff: 20000, due: 0, state: 'written-off' },
    });
  });

  it('refuses more money than the sale is worth', () => {
    expect(saleBalance(lines, [pay(50000)], [])).toEqual({ ok: false, error: 'overpaid' });
    expect(saleBalance(lines, [pay(30000)], [writeOff(20000)])).toEqual({
      ok: false,
      error: 'overpaid',
    });
  });

  it('ignores deleted payments', () => {
    const deleted = { ...pay(20000), deletedAt: '2026-12-18T10:00:00Z' };
    const result = saleBalance(lines, [deleted], []);
    expect(result.ok && result.value.paid).toBe(0);
  });
});
