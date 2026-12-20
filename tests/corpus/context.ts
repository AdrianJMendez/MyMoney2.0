import type { Account } from '@/core/domain';
import type { ParseContext } from '@/core/nlu';

// Sample business for the corpus: a small bakery with Christmas open on Sunday 2026-12-20.
const account = (id: string, name: string, type: Account['type']): Account => ({
  id,
  name,
  type,
  archived: false,
});

export const corpusContext: ParseContext = {
  today: '2026-12-20',
  accounts: [account('cash', 'Efectivo', 'cash'), account('bac', 'BAC', 'bank')],
  aliases: [
    { alias: 'efectivo', accountId: 'cash', hits: 0 },
    { alias: 'cash', accountId: 'cash', hits: 0 },
    { alias: 'bac', accountId: 'bac', hits: 0 },
  ],
  products: [
    {
      id: 'cake',
      name: 'Pastel',
      price: 35000,
      avgUnitCost: 18000,
      active: true,
      variants: [
        { id: 'vanilla', productId: 'cake', name: 'Vainilla' },
        { id: 'tres', productId: 'cake', name: 'Tres leches', price: 42000 },
      ],
    },
    { id: 'rice', name: 'Plato de arroz', price: 8000, active: true, variants: [] },
    { id: 'quesadilla', name: 'Quesadilla', price: 6000, active: true, variants: [] },
  ],
  productAliases: [{ alias: 'arroz', productId: 'rice' }],
  events: [
    {
      id: 'xmas',
      name: 'Navidad 2026',
      startsOn: '2026-12-01',
      endsOn: '2026-12-31',
      status: 'active',
    },
    {
      id: 'xmas25',
      name: 'Navidad 2025',
      startsOn: '2025-12-01',
      endsOn: '2025-12-31',
      status: 'closed',
    },
  ],
  eventPrices: [
    { eventId: 'xmas', productId: 'cake', price: 40000 },
    { eventId: 'xmas', productId: 'quesadilla', price: 7500 },
  ],
  customers: [
    { id: 'isaac', name: 'Isaac' },
    { id: 'marta', name: 'Doña Marta' },
    { id: 'karla', name: 'Karla' },
    { id: 'luis', name: 'Luis' },
  ],
  suppliers: [{ id: 'chepe', name: 'Don Chepe' }],
  places: [{ name: 'La Colonia' }, { name: 'Pricesmart' }],
  categories: [
    { id: 'insumos', name: 'Insumos' },
    { id: 'transporte', name: 'Transporte', eventDefault: 'general' },
    { id: 'gas', name: 'Gas' },
    { id: 'servicios', name: 'Servicios' },
    { id: 'renta', name: 'Renta', eventDefault: 'outside' },
  ],
  keywords: [
    ...['verduras', 'harina', 'azucar', 'arroz', 'huevos'].map((keyword) => ({
      keyword,
      categoryId: 'insumos',
    })),
    { keyword: 'transporte', categoryId: 'transporte' },
    { keyword: 'gas', categoryId: 'gas' },
    { keyword: 'luz', categoryId: 'servicios' },
    { keyword: 'agua', categoryId: 'servicios' },
    { keyword: 'renta', categoryId: 'renta' },
    { keyword: 'alquiler', categoryId: 'renta' },
  ],
  pendingSales: [
    {
      id: 's-isaac',
      customerId: 'isaac',
      eventId: 'xmas',
      soldOn: '2026-12-17',
      lines: [{ productId: 'cake', variantId: 'vanilla', quantity: 1 }],
      total: 40000,
      due: 40000,
      deliverOn: '2026-12-24',
      delivered: false,
    },
    {
      id: 's-marta',
      customerId: 'marta',
      eventId: 'xmas',
      soldOn: '2026-12-15',
      lines: [{ productId: 'cake', quantity: 3 }],
      total: 120000,
      due: 120000,
      deliverOn: '2026-12-19',
      delivered: false,
    },
    {
      id: 's-karla',
      customerId: 'karla',
      eventId: 'xmas',
      soldOn: '2026-12-18',
      lines: [{ productId: 'rice', quantity: 10 }],
      total: 90000,
      due: 90000,
      deliverOn: '2026-12-23',
      delivered: false,
    },
    {
      id: 's-luis',
      customerId: 'luis',
      soldOn: '2026-12-10',
      lines: [{ productId: 'cake', quantity: 2 }],
      total: 150000,
      due: 150000,
      delivered: true,
    },
  ],
  defaults: { incomeAccountId: 'cash', expenseAccountId: 'cash' },
};
