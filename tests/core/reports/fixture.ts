import type { Ledger } from '@/core/reports';

// A small December 2026 with Christmas (xmas) open, plus business sales outside events.
export const ledger: Ledger = {
  products: [
    { id: 'cake', name: 'Pastel', price: 35000, avgUnitCost: 18000, active: true, variants: [] },
    { id: 'rice', name: 'Plato de arroz', price: 8000, active: true, variants: [] },
    {
      id: 'quesadilla',
      name: 'Quesadilla',
      price: 6000,
      avgUnitCost: 3000,
      active: true,
      variants: [],
    },
  ],
  sales: [
    { id: 's1', eventId: 'xmas', soldOn: '2026-12-05' },
    {
      id: 's2',
      eventId: 'xmas',
      customerId: 'isaac',
      soldOn: '2026-12-17',
      deliverOn: '2026-12-24',
    },
    { id: 's3', eventId: 'xmas', soldOn: '2026-12-10' },
    { id: 's4', eventId: 'xmas', soldOn: '2026-12-12' },
    { id: 's5', soldOn: '2026-12-03' },
    { id: 's6', soldOn: '2026-11-20' },
    { id: 'gone', eventId: 'xmas', soldOn: '2026-12-11', deletedAt: '2026-12-11T15:00:00Z' },
  ],
  lines: [
    { id: 'l1', saleId: 's1', productId: 'cake', quantity: 2, unitPrice: 40000 },
    { id: 'l2', saleId: 's1', productId: 'rice', quantity: 5, unitPrice: 9000 },
    { id: 'l3', saleId: 's2', productId: 'cake', quantity: 1, unitPrice: 40000 },
    { id: 'l4', saleId: 's3', productId: 'rice', quantity: 2, unitPrice: 9000 },
    { id: 'l5', saleId: 's4', productId: 'quesadilla', quantity: 4, unitPrice: 7500 },
    { id: 'l6', saleId: 's5', productId: 'rice', quantity: 10, unitPrice: 8000 },
    { id: 'l7', saleId: 's6', productId: 'cake', quantity: 1, unitPrice: 35000 },
    { id: 'l8', saleId: 'gone', productId: 'cake', quantity: 9, unitPrice: 40000 },
  ],
  payments: [
    { id: 'p1', saleId: 's1', accountId: 'cash', amount: 125000, paidOn: '2026-12-05' },
    { id: 'p2', saleId: 's2', accountId: 'cash', amount: 20000, paidOn: '2026-12-17' },
    { id: 'p3', saleId: 's3', accountId: 'cash', amount: 10000, paidOn: '2026-12-10' },
    { id: 'p4', saleId: 's4', accountId: 'bac', amount: 30000, paidOn: '2026-12-12' },
    { id: 'p5', saleId: 's5', accountId: 'cash', amount: 80000, paidOn: '2026-12-03' },
    { id: 'p6', saleId: 's6', accountId: 'cash', amount: 35000, paidOn: '2026-12-02' },
  ],
  writeOffs: [
    { id: 'w1', saleId: 's3', amount: 8000, on: '2026-12-15', reason: 'era su cumpleaños' },
  ],
  expenses: [
    {
      id: 'e1',
      amount: 45000,
      spentOn: '2026-12-02',
      accountId: 'bac',
      eventId: 'xmas',
      productId: 'cake',
    },
    {
      id: 'e2',
      amount: 12000,
      spentOn: '2026-12-04',
      accountId: 'cash',
      eventId: 'xmas',
      productId: 'rice',
    },
    { id: 'e3', amount: 6000, spentOn: '2026-12-06', accountId: 'cash', eventId: 'xmas' },
    { id: 'e4', amount: 250000, spentOn: '2026-12-01', accountId: 'bac' },
    { id: 'e5', amount: 12000, spentOn: '2026-11-25', accountId: 'bac' },
  ],
};
