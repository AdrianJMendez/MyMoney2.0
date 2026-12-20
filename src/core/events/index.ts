import type { EventPrice, Product, SalesEvent } from '../domain';

/** Active events, the most recently started first. Several can be open at once (RF-36). */
export function openEvents(events: readonly SalesEvent[]): SalesEvent[] {
  return events
    .filter((e) => e.status === 'active')
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn) || a.id.localeCompare(b.id));
}

export interface EventSuggestionInput {
  /** As openEvents returns them: newest first. */
  open: readonly SalesEvent[];
  productIds: readonly string[];
  eventPrices: readonly EventPrice[];
  lastUsedEventId?: string;
}

/**
 * The event the save card marks beforehand (RF-32, RF-36): the open event that sells the
 * products, else the last one used, else the newest. Undefined means outside events.
 */
export function suggestEvent({
  open,
  productIds,
  eventPrices,
  lastUsedEventId,
}: EventSuggestionInput): string | undefined {
  const sells = (eventId: string) =>
    productIds.length > 0 &&
    productIds.every((id) => eventPrices.some((p) => p.eventId === eventId && p.productId === id));
  const withProducts = open.filter((e) => sells(e.id));
  const candidates = withProducts.length > 0 ? withProducts : open;
  return (candidates.find((e) => e.id === lastUsedEventId) ?? candidates[0])?.id;
}

export type ExpenseDestination =
  | { kind: 'product'; eventId: string; productId: string }
  | { kind: 'event-general'; eventId: string }
  | { kind: 'event'; eventId: string }
  | { kind: 'outside' };

/** The products an event sells: its own price list, or the whole active catalog if it has none. */
export function eventProducts(
  eventId: string,
  products: readonly Product[],
  eventPrices: readonly EventPrice[],
): Product[] {
  const listed = new Set(eventPrices.filter((p) => p.eventId === eventId).map((p) => p.productId));
  return products.filter((p) => p.active && (listed.size === 0 || listed.has(p.id)));
}

/**
 * The options of the one-tap question "¿Para qué fue este gasto?" (RF-25b): the products of
 * the marked event, its general expenses, the other open events and outside. Empty when no
 * event is open, because then the expense simply belongs to the business.
 */
export function expenseDestinations(input: {
  open: readonly SalesEvent[];
  eventId: string | undefined;
  products: readonly Product[];
  eventPrices: readonly EventPrice[];
}): ExpenseDestination[] {
  const { open, products, eventPrices } = input;
  if (open.length === 0) return [];
  const eventId = input.eventId ?? open[0].id;

  return [
    ...eventProducts(eventId, products, eventPrices).map((p): ExpenseDestination => ({
      kind: 'product',
      eventId,
      productId: p.id,
    })),
    { kind: 'event-general', eventId },
    ...open
      .filter((e) => e.id !== eventId)
      .map((e): ExpenseDestination => ({ kind: 'event', eventId: e.id })),
    { kind: 'outside' },
  ];
}
