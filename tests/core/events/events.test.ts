import type { EventPrice, Product, SalesEvent } from '@/core/domain';
import { expenseDestinations, openEvents, suggestEvent } from '@/core/events';

const xmas: SalesEvent = {
  id: 'xmas',
  name: 'Navidad 2026',
  startsOn: '2026-12-01',
  endsOn: '2026-12-31',
  status: 'active',
};
const wedding: SalesEvent = {
  id: 'wedding',
  name: 'Boda Pérez',
  startsOn: '2026-12-18',
  status: 'active',
};
const old: SalesEvent = {
  id: 'xmas25',
  name: 'Navidad 2025',
  startsOn: '2025-12-01',
  endsOn: '2025-12-31',
  status: 'closed',
};
const planned: SalesEvent = {
  id: 'easter',
  name: 'Semana Santa',
  startsOn: '2027-03-21',
  status: 'planned',
};

const prices: EventPrice[] = [
  { eventId: 'xmas', productId: 'cake', price: 40000 },
  { eventId: 'xmas', productId: 'rice', price: 9000 },
  { eventId: 'wedding', productId: 'rice', price: 13000 },
];

describe('openEvents', () => {
  it('lists only active events, the most recently started first (RF-36)', () => {
    expect(openEvents([old, xmas, planned, wedding]).map((e) => e.id)).toEqual(['wedding', 'xmas']);
  });
});

describe('suggestEvent (RF-32, RF-36)', () => {
  const open = [wedding, xmas];

  it('is undefined with no open event: the sale is outside events', () => {
    expect(suggestEvent({ open: [], productIds: ['cake'], eventPrices: prices })).toBeUndefined();
  });

  it('marks the only open event that has the product', () => {
    expect(suggestEvent({ open, productIds: ['cake'], eventPrices: prices })).toBe('xmas');
  });

  it('breaks ties with the last event used', () => {
    expect(
      suggestEvent({ open, productIds: ['rice'], eventPrices: prices, lastUsedEventId: 'xmas' }),
    ).toBe('xmas');
    expect(suggestEvent({ open, productIds: ['rice'], eventPrices: prices })).toBe('wedding');
  });

  it('falls back to the last used event, then to the newest one', () => {
    expect(
      suggestEvent({
        open,
        productIds: ['quesadilla'],
        eventPrices: prices,
        lastUsedEventId: 'xmas',
      }),
    ).toBe('xmas');
    expect(suggestEvent({ open, productIds: [], eventPrices: prices })).toBe('wedding');
  });

  it('does not suggest a last used event that is closed', () => {
    expect(
      suggestEvent({ open, productIds: [], eventPrices: prices, lastUsedEventId: 'xmas25' }),
    ).toBe('wedding');
  });
});

describe('expenseDestinations (RF-25b)', () => {
  const products: Product[] = [
    { id: 'cake', name: 'Pastel', price: 35000, active: true, variants: [] },
    { id: 'rice', name: 'Plato de arroz', price: 8000, active: true, variants: [] },
    { id: 'old', name: 'Tamal', price: 2500, active: false, variants: [] },
  ];

  it('offers nothing when no event is open: the expense belongs to the business', () => {
    expect(
      expenseDestinations({ open: [], eventId: undefined, products, eventPrices: prices }),
    ).toEqual([]);
  });

  it('offers the products of the event, its general expenses, other open events and outside', () => {
    expect(
      expenseDestinations({
        open: [wedding, xmas],
        eventId: 'xmas',
        products,
        eventPrices: prices,
      }),
    ).toEqual([
      { kind: 'product', eventId: 'xmas', productId: 'cake' },
      { kind: 'product', eventId: 'xmas', productId: 'rice' },
      { kind: 'event-general', eventId: 'xmas' },
      { kind: 'event', eventId: 'wedding' },
      { kind: 'outside' },
    ]);
  });

  it('offers every active catalog product when the event has no own prices', () => {
    const fair: SalesEvent = {
      id: 'fair',
      name: 'Feria',
      startsOn: '2026-12-19',
      status: 'active',
    };
    expect(
      expenseDestinations({ open: [fair], eventId: 'fair', products, eventPrices: prices }),
    ).toEqual([
      { kind: 'product', eventId: 'fair', productId: 'cake' },
      { kind: 'product', eventId: 'fair', productId: 'rice' },
      { kind: 'event-general', eventId: 'fair' },
      { kind: 'outside' },
    ]);
  });
});
