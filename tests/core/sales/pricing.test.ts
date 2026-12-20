import type { EventPrice, Product } from '@/core/domain';
import { priceLine } from '@/core/sales';

const rice: Product = {
  id: 'rice',
  name: 'Plato de arroz',
  price: 8000,
  active: true,
  variants: [],
};
const cake: Product = {
  id: 'cake',
  name: 'Pastel',
  price: 35000,
  avgUnitCost: 18000,
  active: true,
  variants: [
    { id: 'choco', productId: 'cake', name: 'Chocolate', price: 38000 },
    { id: 'vanilla', productId: 'cake', name: 'Vainilla' },
  ],
};
const christmas: EventPrice[] = [
  { eventId: 'xmas', productId: 'cake', price: 40000 },
  { eventId: 'xmas', productId: 'cake', variantId: 'choco', price: 42000 },
  { eventId: 'xmas', productId: 'rice', price: 9000 },
];

describe('priceLine', () => {
  it('uses the catalog price times the quantity (RF-21)', () => {
    expect(priceLine({ product: rice, quantity: 5, eventPrices: [] })).toEqual({
      ok: true,
      value: { unitPrice: 8000, total: 40000, source: 'catalog' },
    });
  });

  it('uses the spoken price for this sale only (RF-22)', () => {
    const result = priceLine({
      product: rice,
      quantity: 3,
      spokenUnitPrice: 7500,
      eventPrices: [],
    });
    expect(result).toEqual({
      ok: true,
      value: { unitPrice: 7500, total: 22500, source: 'spoken' },
    });
  });

  it('uses the variant price, or the product price when the variant has none (RF-20a)', () => {
    expect(priceLine({ product: cake, variantId: 'choco', quantity: 1, eventPrices: [] })).toEqual({
      ok: true,
      value: { unitPrice: 38000, total: 38000, source: 'variant' },
    });
    expect(
      priceLine({ product: cake, variantId: 'vanilla', quantity: 2, eventPrices: [] }),
    ).toEqual({
      ok: true,
      value: { unitPrice: 35000, total: 70000, source: 'catalog' },
    });
  });

  it('asks for the variant when the product has variants and none was said', () => {
    expect(priceLine({ product: cake, quantity: 1, eventPrices: [] })).toEqual({
      ok: false,
      error: 'variant-required',
    });
    expect(priceLine({ product: cake, variantId: 'lemon', quantity: 1, eventPrices: [] })).toEqual({
      ok: false,
      error: 'unknown-variant',
    });
  });

  it('picks the variant whose price matches the spoken price', () => {
    expect(
      priceLine({ product: cake, quantity: 1, spokenUnitPrice: 38000, eventPrices: [] }),
    ).toEqual({
      ok: true,
      value: { unitPrice: 38000, total: 38000, source: 'spoken', variantId: 'choco' },
    });
  });

  it('prefers the event price of the variant, then of the product (RF-31)', () => {
    const base = { product: cake, quantity: 3, eventId: 'xmas', eventPrices: christmas };
    expect(priceLine({ ...base, variantId: 'choco' })).toEqual({
      ok: true,
      value: { unitPrice: 42000, total: 126000, source: 'event' },
    });
    expect(priceLine({ ...base, variantId: 'vanilla' })).toEqual({
      ok: true,
      value: { unitPrice: 40000, total: 120000, source: 'event' },
    });
  });

  it('ignores the prices of other events', () => {
    const result = priceLine({
      product: rice,
      quantity: 1,
      eventId: 'wedding',
      eventPrices: christmas,
    });
    expect(result).toEqual({
      ok: true,
      value: { unitPrice: 8000, total: 8000, source: 'catalog' },
    });
  });

  it('rejects a bad quantity', () => {
    expect(priceLine({ product: rice, quantity: 0, eventPrices: [] })).toEqual({
      ok: false,
      error: 'invalid-quantity',
    });
  });
});
