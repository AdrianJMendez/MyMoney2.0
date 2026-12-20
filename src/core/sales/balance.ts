import {
  err,
  ok,
  sumCents,
  type Cents,
  type Payment,
  type Result,
  type SaleLine,
  type WriteOff,
} from '../domain';

export type BalanceState = 'unpaid' | 'partial' | 'paid' | 'written-off';

/** The voucher of one sale: what it is worth, what came in, what was lost and what is left. */
export interface SaleBalance {
  total: Cents;
  paid: Cents;
  writtenOff: Cents;
  due: Cents;
  state: BalanceState;
}

export function saleTotal(lines: readonly SaleLine[]): Cents {
  return sumCents(lines.filter((l) => !l.deletedAt).map((l) => l.unitPrice * l.quantity));
}

export function saleBalance(
  lines: readonly SaleLine[],
  payments: readonly Payment[],
  writeOffs: readonly WriteOff[],
): Result<SaleBalance, 'overpaid'> {
  const total = saleTotal(lines);
  const paid = sumCents(payments.filter((p) => !p.deletedAt).map((p) => p.amount));
  const writtenOff = sumCents(writeOffs.filter((w) => !w.deletedAt).map((w) => w.amount));
  const due = total - paid - writtenOff;
  if (due < 0) return err('overpaid');

  let state: BalanceState;
  if (due > 0) state = paid > 0 ? 'partial' : 'unpaid';
  else state = writtenOff > 0 ? 'written-off' : 'paid';
  return ok({ total, paid, writtenOff, due, state });
}
