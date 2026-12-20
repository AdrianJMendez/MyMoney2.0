import {
  err,
  lineTotal,
  ok,
  type Cents,
  type EventPrice,
  type Product,
  type Result,
} from '../domain';

export type PriceSource = 'spoken' | 'event' | 'variant' | 'catalog';
export type PriceError =
  'variant-required' | 'unknown-variant' | 'invalid-amount' | 'invalid-quantity';

export interface PriceQuery {
  product: Product;
  quantity: number;
  variantId?: string;
  eventId?: string;
  eventPrices: readonly EventPrice[];
  /** A price per unit said in the phrase ("un pastel de 350"): it applies to this sale only. */
  spokenUnitPrice?: Cents;
}

export interface PricedLine {
  unitPrice: Cents;
  total: Cents;
  source: PriceSource;
  /** Set when the variant was recognized from the spoken price. */
  variantId?: string;
}

/** The price of one sale line: spoken, else the event's, else the variant's, else the catalog's. */
export function priceLine(query: PriceQuery): Result<PricedLine, PriceError> {
  const { product, quantity, spokenUnitPrice } = query;
  let variantId = query.variantId;
  let recognized: string | undefined;

  if (variantId !== undefined && !product.variants.some((v) => v.id === variantId)) {
    return err('unknown-variant');
  }
  if (variantId === undefined && product.variants.length > 0) {
    const matches = product.variants.filter((v) => (v.price ?? product.price) === spokenUnitPrice);
    if (spokenUnitPrice === undefined || matches.length !== 1) return err('variant-required');
    variantId = recognized = matches[0].id;
  }

  const { unitPrice, source } = resolveUnitPrice(query, variantId);
  const total = lineTotal(unitPrice, quantity);
  if (!total.ok) return total;
  const priced: PricedLine = { unitPrice, total: total.value, source };
  return ok(recognized === undefined ? priced : { ...priced, variantId: recognized });
}

function resolveUnitPrice(
  { product, eventId, eventPrices, spokenUnitPrice }: PriceQuery,
  variantId: string | undefined,
): { unitPrice: Cents; source: PriceSource } {
  if (spokenUnitPrice !== undefined) return { unitPrice: spokenUnitPrice, source: 'spoken' };

  if (eventId !== undefined) {
    const own = eventPrices.filter((p) => p.eventId === eventId && p.productId === product.id);
    const forVariant = own.find((p) => variantId !== undefined && p.variantId === variantId);
    const forProduct = own.find((p) => p.variantId === undefined);
    const eventPrice = forVariant ?? forProduct;
    if (eventPrice) return { unitPrice: eventPrice.price, source: 'event' };
  }

  const variantPrice = product.variants.find((v) => v.id === variantId)?.price;
  if (variantPrice !== undefined) return { unitPrice: variantPrice, source: 'variant' };
  return { unitPrice: product.price, source: 'catalog' };
}
