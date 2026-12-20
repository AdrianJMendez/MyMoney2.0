import { err, ok, type Result } from './result';
import type { Cents } from './types';

export type MoneyError = 'invalid-amount' | 'invalid-quantity';

export function isCents(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function lineTotal(unitPrice: Cents, quantity: number): Result<Cents, MoneyError> {
  if (!isCents(unitPrice)) return err('invalid-amount');
  if (!Number.isSafeInteger(quantity) || quantity <= 0) return err('invalid-quantity');
  return ok(unitPrice * quantity);
}

export function sumCents(amounts: readonly Cents[]): Cents {
  return amounts.reduce((total, amount) => total + amount, 0);
}

/**
 * Splits `total` in proportion to `weights`. Largest remainder: the leftover cents go to the
 * biggest fractions (first one on ties), so the parts always add up to the total.
 */
export function allocate(total: Cents, weights: readonly Cents[]): Cents[] {
  const sum = sumCents(weights);
  if (sum === 0) return weights.map(() => 0);

  const parts = weights.map((weight) => Math.floor((total * weight) / sum));
  const order = weights
    .map((weight, index) => ({ index, remainder: (total * weight) % sum }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  let left = total - sumCents(parts);
  for (const { index } of order) {
    if (left === 0) break;
    parts[index] += 1;
    left -= 1;
  }
  return parts;
}
